"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createOrdersRouter = createOrdersRouter;
const express_1 = require("express");
const constants_1 = require("../constants");
const errors_1 = require("../errors");
const auth_1 = require("../middleware/auth");
const schemas_1 = require("../schemas");
const transactionService_1 = require("../services/transactionService");
function createOrdersRouter(params) {
    const { db, requireAuth } = params;
    const router = (0, express_1.Router)();
    // GET /api/orders - admin gets all orders; client gets own orders
    router.get('/', requireAuth, async (req, res, next) => {
        try {
            const ctx = req.authContext;
            const queryRef = ctx.effectiveRole === 'admin'
                ? db.collection(constants_1.COLLECTIONS.ORDERS)
                : db.collection(constants_1.COLLECTIONS.ORDERS).where('userId', '==', ctx.uid);
            const snapshot = await queryRef.get();
            const orders = snapshot.docs.map((doc) => doc.data());
            orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            (0, errors_1.sendSuccess)(res, { orders });
        }
        catch (err) {
            next(err);
        }
    });
    // POST /api/orders - atomic checkout with idempotency key
    router.post('/', requireAuth, auth_1.requireActiveAccount, async (req, res, next) => {
        try {
            const ctx = req.authContext;
            const parsed = schemas_1.CreateOrderSchema.parse(req.body);
            const idempotencyKey = (req.header('Idempotency-Key') ?? parsed.idempotencyKey ?? '').trim();
            if (idempotencyKey.length < 8) {
                throw new errors_1.AppError(400, 'MISSING_IDEMPOTENCY_KEY', 'An Idempotency-Key header (minimum 8 characters) is required for checkout');
            }
            const result = await (0, transactionService_1.executeOrderCheckout)({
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
            (0, errors_1.sendSuccess)(res, result, result.idempotentReplay ? 200 : 201);
        }
        catch (err) {
            next(err);
        }
    });
    // POST /api/orders/:id/refund - admin only, atomic refund + restock
    router.post('/:id/refund', requireAuth, auth_1.requireActiveAccount, auth_1.requireAdmin, async (req, res, next) => {
        try {
            const orderId = req.params['id'];
            if (!orderId) {
                throw new errors_1.AppError(400, 'INVALID_ORDER_ID', 'Order ID is required');
            }
            const ctx = req.authContext;
            const parsed = schemas_1.RefundOrderSchema.parse(req.body);
            const idempotencyKey = (req.header('Idempotency-Key') ??
                parsed.idempotencyKey ??
                `refund_${orderId}`).trim();
            const result = await (0, transactionService_1.executeOrderRefund)({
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
            (0, errors_1.sendSuccess)(res, result);
        }
        catch (err) {
            next(err);
        }
    });
    return router;
}
//# sourceMappingURL=orders.js.map