"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDefaultStaffSharesConfig = getDefaultStaffSharesConfig;
exports.createStaffSharesRouter = createStaffSharesRouter;
const express_1 = require("express");
const constants_1 = require("../constants");
const errors_1 = require("../errors");
const auth_1 = require("../middleware/auth");
const schemas_1 = require("../schemas");
const analyticsService_1 = require("../services/analyticsService");
const transactionService_1 = require("../services/transactionService");
function getDefaultStaffSharesConfig() {
    return {
        id: constants_1.STAFF_SHARES_CONFIG_DOC_ID,
        members: [],
        updatedAt: new Date(0).toISOString(),
        updatedBy: 'system',
    };
}
function createStaffSharesRouter(params) {
    const { db, requireAuth } = params;
    const router = (0, express_1.Router)();
    // GET /api/staff-shares - admin only
    router.get('/', requireAuth, auth_1.requireActiveAccount, auth_1.requireAdmin, async (_req, res, next) => {
        try {
            const [configSnap, ledgerSnap] = await Promise.all([
                db.collection(constants_1.COLLECTIONS.STAFF_SHARES).doc(constants_1.STAFF_SHARES_CONFIG_DOC_ID).get(),
                db.collection(constants_1.COLLECTIONS.LEDGER_TRANSACTIONS).get(),
            ]);
            const staffConfig = configSnap.exists
                ? configSnap.data()
                : getDefaultStaffSharesConfig();
            const ledgerTransactions = ledgerSnap.docs.map((doc) => doc.data());
            ledgerTransactions.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            let grossSalesCents = 0;
            let refundsCents = 0;
            for (const tx of ledgerTransactions) {
                if (tx.type === 'sale')
                    grossSalesCents += tx.amountCents;
                if (tx.type === 'refund')
                    refundsCents += tx.amountCents;
            }
            const breakdown = (0, analyticsService_1.computeStaffBreakdown)({
                netRevenueCents: grossSalesCents - refundsCents,
                ledgerTransactions,
                staffConfig,
            });
            const payouts = ledgerTransactions.filter((tx) => tx.type === 'payout');
            (0, errors_1.sendSuccess)(res, {
                config: staffConfig,
                ...breakdown,
                payouts,
            });
        }
        catch (err) {
            next(err);
        }
    });
    // PUT /api/staff-shares - admin only, validates sum <= 10000 bps
    router.put('/', requireAuth, auth_1.requireActiveAccount, auth_1.requireAdmin, async (req, res, next) => {
        try {
            const ctx = req.authContext;
            const parsed = schemas_1.UpdateStaffSharesSchema.parse(req.body);
            const now = new Date().toISOString();
            const config = {
                id: constants_1.STAFF_SHARES_CONFIG_DOC_ID,
                members: parsed.members,
                updatedAt: now,
                updatedBy: ctx.emailNormalized,
            };
            await db.collection(constants_1.COLLECTIONS.STAFF_SHARES).doc(constants_1.STAFF_SHARES_CONFIG_DOC_ID).set(config);
            (0, errors_1.sendSuccess)(res, { config });
        }
        catch (err) {
            next(err);
        }
    });
    // POST /api/staff-shares/payouts - admin only, idempotent deterministic payout
    router.post('/payouts', requireAuth, auth_1.requireActiveAccount, auth_1.requireAdmin, async (req, res, next) => {
        try {
            const ctx = req.authContext;
            const parsed = schemas_1.CreatePayoutSchema.parse(req.body);
            const idempotencyKey = (req.header('Idempotency-Key') ?? parsed.idempotencyKey ?? '').trim();
            if (idempotencyKey.length < 8) {
                throw new errors_1.AppError(400, 'MISSING_IDEMPOTENCY_KEY', 'An Idempotency-Key header (minimum 8 characters) is required for payouts');
            }
            const result = await (0, transactionService_1.executeStaffPayout)({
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
            (0, errors_1.sendSuccess)(res, result, result.idempotentReplay ? 200 : 201);
        }
        catch (err) {
            next(err);
        }
    });
    return router;
}
//# sourceMappingURL=staffShares.js.map