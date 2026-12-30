import { Router, type Response, type NextFunction } from 'express';
import type { Firestore } from 'firebase-admin/firestore';
import { COLLECTIONS } from '../constants';
import { AppError, sendSuccess } from '../errors';
import {
  requireActiveAccount,
  requireAdmin,
  type AuthenticatedRequest,
} from '../middleware/auth';
import { CreateOrderSchema, RefundOrderSchema } from '../schemas';
import { executeOrderCheckout, executeOrderRefund } from '../services/transactionService';
import type { OrderRecord } from '../types';

export function createOrdersRouter(params: {
  db: Firestore;
  requireAuth: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>;
}): Router {
  const { db, requireAuth } = params;
  const router = Router();

  // GET /api/orders - admin gets all orders; client gets own orders
  router.get('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const ctx = req.authContext!;
      const queryRef =
        ctx.effectiveRole === 'admin'
          ? db.collection(COLLECTIONS.ORDERS)
          : db.collection(COLLECTIONS.ORDERS).where('userId', '==', ctx.uid);

      const snapshot = await queryRef.get();
      const orders = snapshot.docs.map((doc) => doc.data() as OrderRecord);
      orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      sendSuccess(res, { orders });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/orders - atomic checkout with idempotency key
  router.post('/', requireAuth, requireActiveAccount, async (req: AuthenticatedRequest, res, next) => {
    try {
      const ctx = req.authContext!;
      const parsed = CreateOrderSchema.parse(req.body);
      const idempotencyKey = (req.header('Idempotency-Key') ?? parsed.idempotencyKey ?? '').trim();

      if (idempotencyKey.length < 8) {
        throw new AppError(
          400,
          'MISSING_IDEMPOTENCY_KEY',
          'An Idempotency-Key header (minimum 8 characters) is required for checkout',
        );
      }

      const result = await executeOrderCheckout({
        db,
        userId: ctx.uid,
        userEmail: ctx.emailNormalized,
        userName: ctx.displayName,
        idempotencyKey,
        input: {
          items: parsed.items,
          shippingAddress: parsed.shippingAddress,
          notes: parsed.notes,
        },
      });

      sendSuccess(res, result, result.idempotentReplay ? 200 : 201);
    } catch (err) {
      next(err);
    }
  });

  // POST /api/orders/:id/refund - admin only, atomic refund + restock
  router.post(
    '/:id/refund',
    requireAuth,
    requireActiveAccount,
    requireAdmin,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const orderId = req.params['id'];
        if (!orderId) {
          throw new AppError(400, 'INVALID_ORDER_ID', 'Order ID is required');
        }

        const ctx = req.authContext!;
        const parsed = RefundOrderSchema.parse(req.body);
        const idempotencyKey = (
          req.header('Idempotency-Key') ??
          parsed.idempotencyKey ??
          `refund_${orderId}`
        ).trim();

        const result = await executeOrderRefund({
          db,
          orderId,
          adminUid: ctx.uid,
          adminEmail: ctx.emailNormalized,
          idempotencyKey,
          input: {
            reason: parsed.reason,
            restock: parsed.restock,
          },
        });

        sendSuccess(res, result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
