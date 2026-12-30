import { Router, type Response, type NextFunction } from 'express';
import type { Firestore } from 'firebase-admin/firestore';
import { COLLECTIONS, STAFF_SHARES_CONFIG_DOC_ID } from '../constants';
import { AppError, sendSuccess } from '../errors';
import {
  requireActiveAccount,
  requireAdmin,
  type AuthenticatedRequest,
} from '../middleware/auth';
import { CreatePayoutSchema, UpdateStaffSharesSchema } from '../schemas';
import { computeStaffBreakdown } from '../services/analyticsService';
import { executeStaffPayout } from '../services/transactionService';
import type { LedgerTransactionRecord, StaffSharesConfig } from '../types';

export function getDefaultStaffSharesConfig(): StaffSharesConfig {
  return {
    id: STAFF_SHARES_CONFIG_DOC_ID,
    members: [],
    updatedAt: new Date(0).toISOString(),
    updatedBy: 'system',
  };
}

export function createStaffSharesRouter(params: {
  db: Firestore;
  requireAuth: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>;
}): Router {
  const { db, requireAuth } = params;
  const router = Router();

  // GET /api/staff-shares - admin only
  router.get('/', requireAuth, requireActiveAccount, requireAdmin, async (_req, res, next) => {
    try {
      const [configSnap, ledgerSnap] = await Promise.all([
        db.collection(COLLECTIONS.STAFF_SHARES).doc(STAFF_SHARES_CONFIG_DOC_ID).get(),
        db.collection(COLLECTIONS.LEDGER_TRANSACTIONS).get(),
      ]);

      const staffConfig = configSnap.exists
        ? (configSnap.data() as StaffSharesConfig)
        : getDefaultStaffSharesConfig();

      const ledgerTransactions = ledgerSnap.docs.map((doc) => doc.data() as LedgerTransactionRecord);
      ledgerTransactions.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      let grossSalesCents = 0;
      let refundsCents = 0;
      for (const tx of ledgerTransactions) {
        if (tx.type === 'sale') grossSalesCents += tx.amountCents;
        if (tx.type === 'refund') refundsCents += tx.amountCents;
      }

      const breakdown = computeStaffBreakdown({
        netRevenueCents: grossSalesCents - refundsCents,
        ledgerTransactions,
        staffConfig,
      });

      const payouts = ledgerTransactions.filter((tx) => tx.type === 'payout');

      sendSuccess(res, {
        config: staffConfig,
        ...breakdown,
        payouts,
      });
    } catch (err) {
      next(err);
    }
  });

  // PUT /api/staff-shares - admin only, validates sum <= 10000 bps
  router.put('/', requireAuth, requireActiveAccount, requireAdmin, async (req: AuthenticatedRequest, res, next) => {
    try {
      const ctx = req.authContext!;
      const parsed = UpdateStaffSharesSchema.parse(req.body);
      const now = new Date().toISOString();

      const config: StaffSharesConfig = {
        id: STAFF_SHARES_CONFIG_DOC_ID,
        members: parsed.members,
        updatedAt: now,
        updatedBy: ctx.emailNormalized,
      };

      await db.collection(COLLECTIONS.STAFF_SHARES).doc(STAFF_SHARES_CONFIG_DOC_ID).set(config);
      sendSuccess(res, { config });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/staff-shares/payouts - admin only, idempotent deterministic payout
  router.post(
    '/payouts',
    requireAuth,
    requireActiveAccount,
    requireAdmin,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const ctx = req.authContext!;
        const parsed = CreatePayoutSchema.parse(req.body);
        const idempotencyKey = (req.header('Idempotency-Key') ?? parsed.idempotencyKey ?? '').trim();

        if (idempotencyKey.length < 8) {
          throw new AppError(
            400,
            'MISSING_IDEMPOTENCY_KEY',
            'An Idempotency-Key header (minimum 8 characters) is required for payouts',
          );
        }

        const result = await executeStaffPayout({
          db,
          adminUid: ctx.uid,
          adminEmail: ctx.emailNormalized,
          idempotencyKey,
          input: {
            staffMemberId: parsed.staffMemberId,
            amountCents: parsed.amountCents,
            note: parsed.note,
          },
        });

        sendSuccess(res, result, result.idempotentReplay ? 200 : 201);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
