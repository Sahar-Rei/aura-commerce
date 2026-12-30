import { Router, type Response, type NextFunction } from 'express';
import type { Firestore } from 'firebase-admin/firestore';
import { COLLECTIONS, STAFF_SHARES_CONFIG_DOC_ID } from '../constants';
import { sendSuccess } from '../errors';
import {
  requireActiveAccount,
  requireAdmin,
  type AuthenticatedRequest,
} from '../middleware/auth';
import { computeAnalyticsSummary } from '../services/analyticsService';
import type { LedgerTransactionRecord, OrderRecord, StaffSharesConfig } from '../types';
import { getDefaultStaffSharesConfig } from './staffShares';

export function createAnalyticsRouter(params: {
  db: Firestore;
  requireAuth: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>;
}): Router {
  const { db, requireAuth } = params;
  const router = Router();

  // GET /api/analytics - admin only full revenue ledger & analytics summary
  router.get('/', requireAuth, requireActiveAccount, requireAdmin, async (_req, res, next) => {
    try {
      const [ordersSnap, ledgerSnap, staffSnap] = await Promise.all([
        db.collection(COLLECTIONS.ORDERS).get(),
        db.collection(COLLECTIONS.LEDGER_TRANSACTIONS).get(),
        db.collection(COLLECTIONS.STAFF_SHARES).doc(STAFF_SHARES_CONFIG_DOC_ID).get(),
      ]);

      const orders = ordersSnap.docs.map((doc) => doc.data() as OrderRecord);
      const ledgerTransactions = ledgerSnap.docs.map((doc) => doc.data() as LedgerTransactionRecord);
      ledgerTransactions.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      const staffConfig = staffSnap.exists
        ? (staffSnap.data() as StaffSharesConfig)
        : getDefaultStaffSharesConfig();

      const summary = computeAnalyticsSummary({
        orders,
        ledgerTransactions,
        staffConfig,
      });

      sendSuccess(res, {
        summary,
        recentTransactions: ledgerTransactions.slice(0, 50),
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
