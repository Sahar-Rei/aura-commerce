import { describe, expect, it } from 'vitest';
import { buildCsvString } from '@/shared/csv';
import { computeLiveAnalyticsSummary } from '../analyticsCalc';

describe('Frontend Analytics & CSV Export', () => {
  it('computes net revenue, margin, unallocated reserve, and escapes CSV cells cleanly', () => {
    const summary = computeLiveAnalyticsSummary({
      orders: [
        {
          id: 'o1',
          orderNumber: 'AUR-1',
          userId: 'u1',
          userEmail: 'u@example.com',
          userName: 'User',
          status: 'completed',
          items: [],
          subtotalCents: 50000,
          totalCents: 50000,
          totalCostCents: 20000,
          shippingAddress: {
            fullName: 'User',
            line1: '1 St',
            city: 'NYC',
            postalCode: '10001',
            country: 'US',
          },
          notes: '',
          idempotencyKey: 'k1',
          createdAt: '2026-12-18T10:00:00.000Z',
          updatedAt: '2026-12-18T10:00:00.000Z',
        },
      ],
      ledgerTransactions: [
        {
          id: 't1',
          type: 'sale',
          amountCents: 50000,
          costCents: 20000,
          actorUid: 'u1',
          actorEmail: 'u@example.com',
          note: 'Order AUR-1',
          createdAt: '2026-12-18T10:00:00.000Z',
        },
      ],
      staffConfig: {
        id: 'config',
        members: [
          {
            id: 's1',
            name: 'Lead',
            email: 'lead@aura.io',
            roleTitle: 'Lead',
            shareBps: 4000,
            color: '#6366f1',
            active: true,
          },
        ],
        updatedAt: '2026-12-18T00:00:00.000Z',
        updatedBy: 'mrsahargames0@gmail.com',
      },
    });

    expect(summary.netRevenueCents).toBe(50000);
    expect(summary.grossMarginCents).toBe(30000);
    expect(summary.grossMarginPct).toBe(60);
    expect(summary.staffBreakdown[0]?.earnedCents).toBe(20000);
    expect(summary.unallocatedReserve.sharePct).toBe(60);
    expect(summary.unallocatedReserve.reservedCents).toBe(30000);

    const csv = buildCsvString(
      ['Name', 'Note'],
      [['Alice, Bob', 'Said "Hello"']],
    );
    expect(csv).toBe('Name,Note\r\n"Alice, Bob","Said ""Hello"""');
  });
});
