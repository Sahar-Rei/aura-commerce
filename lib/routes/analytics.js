"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAnalyticsRouter = createAnalyticsRouter;
const express_1 = require("express");
const constants_1 = require("../constants");
const errors_1 = require("../errors");
const auth_1 = require("../middleware/auth");
const analyticsService_1 = require("../services/analyticsService");
const staffShares_1 = require("./staffShares");
function createAnalyticsRouter(params) {
    const { db, requireAuth } = params;
    const router = (0, express_1.Router)();
    // GET /api/analytics - admin only full revenue ledger & analytics summary
    router.get('/', requireAuth, auth_1.requireActiveAccount, auth_1.requireAdmin, async (_req, res, next) => {
        try {
            const [ordersSnap, ledgerSnap, staffSnap] = await Promise.all([
                db.collection(constants_1.COLLECTIONS.ORDERS).get(),
                db.collection(constants_1.COLLECTIONS.LEDGER_TRANSACTIONS).get(),
                db.collection(constants_1.COLLECTIONS.STAFF_SHARES).doc(constants_1.STAFF_SHARES_CONFIG_DOC_ID).get(),
            ]);
            const orders = ordersSnap.docs.map((doc) => doc.data());
            const ledgerTransactions = ledgerSnap.docs.map((doc) => doc.data());
            ledgerTransactions.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            const staffConfig = staffSnap.exists
                ? staffSnap.data()
                : (0, staffShares_1.getDefaultStaffSharesConfig)();
            const summary = (0, analyticsService_1.computeAnalyticsSummary)({
                orders,
                ledgerTransactions,
                staffConfig,
            });
            (0, errors_1.sendSuccess)(res, {
                summary,
                recentTransactions: ledgerTransactions.slice(0, 50),
            });
        }
        catch (err) {
            next(err);
        }
    });
    return router;
}
//# sourceMappingURL=analytics.js.map