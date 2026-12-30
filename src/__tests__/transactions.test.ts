import { describe, expect, it } from 'vitest';
import { COLLECTIONS, STAFF_SHARES_CONFIG_DOC_ID } from '../constants';
import { UpdateStaffSharesSchema } from '../schemas';
import { computeAnalyticsSummary } from '../services/analyticsService';
import {
  executeOrderCheckout,
  executeOrderRefund,
  executeStaffPayout,
} from '../services/transactionService';
import type { LedgerTransactionRecord, OrderRecord, StaffSharesConfig } from '../types';
import { createInMemoryFirestore } from './inMemoryFirestore';

async function seedProductsForTransactionTests(db: ReturnType<typeof createInMemoryFirestore>) {
  const now = '2026-12-10T10:00:00.000Z';
  await db.collection(COLLECTIONS.PRODUCTS).doc('prod_a').set({
    id: 'prod_a',
    sku: 'SKU-A',
    title: 'DAC Unit',
    description: 'Studio DAC',
    priceCents: 20000,
    category: 'Audio',
    stock: 3,
    imageUrls: ['https://example.com/a.jpg'],
    active: true,
    createdAt: now,
    updatedAt: now,
  });
  await db.collection(COLLECTIONS.PRODUCT_COSTS).doc('prod_a').set({
    productId: 'prod_a',
    costCents: 9000,
    updatedAt: now,
  });

  await db.collection(COLLECTIONS.PRODUCTS).doc('prod_b').set({
    id: 'prod_b',
    sku: 'SKU-B',
    title: 'Headphone Stand',
    description: 'CNC Aluminum Stand',
    priceCents: 5000,
    category: 'Accessories',
    stock: 1,
    imageUrls: ['https://example.com/b.jpg'],
    active: true,
    createdAt: now,
    updatedAt: now,
  });
  await db.collection(COLLECTIONS.PRODUCT_COSTS).doc('prod_b').set({
    productId: 'prod_b',
    costCents: 1500,
    updatedAt: now,
  });
}

describe('Atomic Inventory, Idempotency & Staff Share Invariants', () => {
  it('decrements inventory atomically, prevents negative stock, and honors idempotency keys', async () => {
    const db = createInMemoryFirestore();
    await seedProductsForTransactionTests(db);

    const shippingAddress = {
      fullName: 'Test Buyer',
      line1: '100 Market St',
      city: 'SF',
      postalCode: '94105',
      country: 'USA',
    };

    // Attempt ordering 2 of prod_a and 2 of prod_b (prod_b only has 1 in stock)
    await expect(
      executeOrderCheckout({
        db,
        userId: 'user_1',
        userEmail: 'buyer@example.com',
        userName: 'Test Buyer',
        idempotencyKey: 'idem_fail_001',
        input: {
          items: [
            { productId: 'prod_a', quantity: 2 },
            { productId: 'prod_b', quantity: 2 },
          ],
          shippingAddress,
          notes: '',
        },
      }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'INSUFFICIENT_STOCK' });

    // Crucial invariant: prod_a stock must STILL be 3 (atomic rollback of entire transaction!)
    const prodASnapAfterFail = await db.collection(COLLECTIONS.PRODUCTS).doc('prod_a').get();
    expect(prodASnapAfterFail.data()?.['stock']).toBe(3);

    // Valid checkout for 2 × prod_a and 1 × prod_b
    const firstCheckout = await executeOrderCheckout({
      db,
      userId: 'user_1',
      userEmail: 'buyer@example.com',
      userName: 'Test Buyer',
      idempotencyKey: 'idem_success_001',
      input: {
        items: [
          { productId: 'prod_a', quantity: 2 },
          { productId: 'prod_b', quantity: 1 },
        ],
        shippingAddress,
        notes: 'Leave at reception',
      },
      nowIso: '2026-12-15T12:00:00.000Z',
    });

    expect(firstCheckout.idempotentReplay).toBe(false);
    expect(firstCheckout.order.totalCents).toBe(45000);
    expect(firstCheckout.order.totalCostCents).toBe(19500);

    // Verify stock decremented accurately
    expect((await db.collection(COLLECTIONS.PRODUCTS).doc('prod_a').get()).data()?.['stock']).toBe(1);
    expect((await db.collection(COLLECTIONS.PRODUCTS).doc('prod_b').get()).data()?.['stock']).toBe(0);

    // Replay with the SAME idempotencyKey: must return same order & NOT decrement prod_a again
    const replay = await executeOrderCheckout({
      db,
      userId: 'user_1',
      userEmail: 'buyer@example.com',
      userName: 'Test Buyer',
      idempotencyKey: 'idem_success_001',
      input: {
        items: [
          { productId: 'prod_a', quantity: 2 },
          { productId: 'prod_b', quantity: 1 },
        ],
        shippingAddress,
        notes: 'Leave at reception',
      },
    });
    expect(replay.idempotentReplay).toBe(true);
    expect(replay.order.id).toBe(firstCheckout.order.id);
    expect((await db.collection(COLLECTIONS.PRODUCTS).doc('prod_a').get()).data()?.['stock']).toBe(1);

    // Refund order atomically restocks inventory and rejects double refund
    const refunded = await executeOrderRefund({
      db,
      orderId: firstCheckout.order.id,
      adminUid: 'admin_1',
      adminEmail: 'mrsahargames0@gmail.com',
      idempotencyKey: 'idem_refund_001',
      input: { reason: 'Changed mind', restock: true },
      nowIso: '2026-12-16T12:00:00.000Z',
    });
    expect(refunded.order.status).toBe('refunded');
    expect((await db.collection(COLLECTIONS.PRODUCTS).doc('prod_a').get()).data()?.['stock']).toBe(3);
    expect((await db.collection(COLLECTIONS.PRODUCTS).doc('prod_b').get()).data()?.['stock']).toBe(1);

    await expect(
      executeOrderRefund({
        db,
        orderId: firstCheckout.order.id,
        adminUid: 'admin_1',
        adminEmail: 'mrsahargames0@gmail.com',
        idempotencyKey: 'idem_refund_002',
        input: { reason: 'Double refund attempt', restock: true },
      }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'ALREADY_REFUNDED' });
  });

  it('validates staff splits <= 100%, computes Unallocated Reserve, and enforces deterministic payouts', async () => {
    // Reject > 100% (10000 bps)
    const invalidSplit = UpdateStaffSharesSchema.safeParse({
      members: [
        {
          id: 's1',
          name: 'Alice',
          email: 'alice@aura.io',
          roleTitle: 'Lead',
          shareBps: 6000,
          color: '#6366f1',
          active: true,
        },
        {
          id: 's2',
          name: 'Bob',
          email: 'bob@aura.io',
          roleTitle: 'Ops',
          shareBps: 4500,
          color: '#10b981',
          active: true,
        },
      ],
    });
    expect(invalidSplit.success).toBe(false);

    const db = createInMemoryFirestore();
    await seedProductsForTransactionTests(db);

    const staffConfig: StaffSharesConfig = {
      id: STAFF_SHARES_CONFIG_DOC_ID,
      members: [
        {
          id: 'staff_alice',
          name: 'Alice',
          email: 'alice@aura.io',
          roleTitle: 'Product',
          shareBps: 3000, // 30%
          color: '#6366f1',
          active: true,
        },
        {
          id: 'staff_bob',
          name: 'Bob',
          email: 'bob@aura.io',
          roleTitle: 'Ops',
          shareBps: 2000, // 20%
          color: '#10b981',
          active: true,
        },
      ],
      updatedAt: '2026-12-15T00:00:00.000Z',
      updatedBy: 'mrsahargames0@gmail.com',
    };
    await db
      .collection(COLLECTIONS.STAFF_SHARES)
      .doc(STAFF_SHARES_CONFIG_DOC_ID)
      .set(staffConfig as unknown as Record<string, unknown>);

    // Place a $400.00 (40000 cents) order -> Alice earns 30% ($120), Bob earns 20% ($80), Reserve 50% ($200)
    await executeOrderCheckout({
      db,
      userId: 'user_1',
      userEmail: 'buyer@example.com',
      userName: 'Test Buyer',
      idempotencyKey: 'idem_staff_sale_1',
      input: {
        items: [{ productId: 'prod_a', quantity: 2 }],
        shippingAddress: {
          fullName: 'Test Buyer',
          line1: '100 Market St',
          city: 'SF',
          postalCode: '94105',
          country: 'USA',
        },
        notes: '',
      },
      nowIso: '2026-12-17T10:00:00.000Z',
    });

    // Attempting to pay Alice $150 (15000 cents) when only $120 (12000 cents) is owed fails
    await expect(
      executeStaffPayout({
        db,
        adminUid: 'admin_1',
        adminEmail: 'mrsahargames0@gmail.com',
        idempotencyKey: 'payout_excess_1',
        input: { staffMemberId: 'staff_alice', amountCents: 15000, note: 'Overpay test' },
      }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'EXCEEDS_PENDING_PAYOUT' });

    // Pay Alice $70 (7000 cents), leaving $50 (5000 cents) pending
    const payout1 = await executeStaffPayout({
      db,
      adminUid: 'admin_1',
      adminEmail: 'mrsahargames0@gmail.com',
      idempotencyKey: 'payout_alice_1',
      input: { staffMemberId: 'staff_alice', amountCents: 7000, note: 'Partial payout' },
      nowIso: '2026-12-18T10:00:00.000Z',
    });
    expect(payout1.idempotentReplay).toBe(false);
    expect(payout1.payout.amountCents).toBe(7000);

    // Replay with same idempotency key does NOT create duplicate payout
    const payoutReplay = await executeStaffPayout({
      db,
      adminUid: 'admin_1',
      adminEmail: 'mrsahargames0@gmail.com',
      idempotencyKey: 'payout_alice_1',
      input: { staffMemberId: 'staff_alice', amountCents: 7000, note: 'Partial payout' },
    });
    expect(payoutReplay.idempotentReplay).toBe(true);

    const orders = (await db.collection(COLLECTIONS.ORDERS).get()).docs.map(
      (d) => d.data() as OrderRecord,
    );
    const ledger = (await db.collection(COLLECTIONS.LEDGER_TRANSACTIONS).get()).docs.map(
      (d) => d.data() as LedgerTransactionRecord,
    );
    const summary = computeAnalyticsSummary({
      orders,
      ledgerTransactions: ledger,
      staffConfig,
      nowMs: new Date('2026-12-19T12:00:00.000Z').getTime(),
    });

    expect(summary.grossSalesCents).toBe(40000);
    expect(summary.netRevenueCents).toBe(40000);
    expect(summary.cogsCents).toBe(18000);
    expect(summary.grossMarginCents).toBe(22000);
    expect(summary.unallocatedReserve.sharePct).toBe(50);
    expect(summary.unallocatedReserve.reservedCents).toBe(20000);

    const alice = summary.staffBreakdown.find((m) => m.id === 'staff_alice');
    expect(alice?.earnedCents).toBe(12000);
    expect(alice?.settledPayoutCents).toBe(7000);
    expect(alice?.pendingOwedCents).toBe(5000);
  });
});
