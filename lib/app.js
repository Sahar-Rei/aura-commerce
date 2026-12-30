"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApiApp = createApiApp;
const node_crypto_1 = __importDefault(require("node:crypto"));
const cors_1 = __importDefault(require("cors"));
const express_1 = __importStar(require("express"));
const errors_1 = require("./errors");
const auth_1 = require("./middleware/auth");
const analytics_1 = require("./routes/analytics");
const orders_1 = require("./routes/orders");
const products_1 = require("./routes/products");
const staffShares_1 = require("./routes/staffShares");
const users_1 = require("./routes/users");
function createApiApp(options) {
    const { db, auth } = options;
    const authDeps = options.authDeps ??
        (auth
            ? (0, auth_1.createFirebaseAuthDependencies)(auth, db)
            : (() => {
                throw new Error('Either auth or authDeps must be provided to createApiApp');
            })());
    const app = (0, express_1.default)();
    app.use((0, cors_1.default)({ origin: true }));
    app.use(express_1.default.json({ limit: '1mb' }));
    app.use((req, _res, next) => {
        req.requestId = node_crypto_1.default.randomUUID();
        next();
    });
    const optionalAuth = (0, auth_1.createOptionalAuthMiddleware)(authDeps);
    const requireAuth = (0, auth_1.createRequireAuth)(authDeps);
    const apiRouter = (0, express_1.Router)();
    apiRouter.get('/health', (_req, res) => {
        (0, errors_1.sendSuccess)(res, {
            status: 'healthy',
            service: 'aura-commerce-api',
            timestamp: new Date().toISOString(),
        });
    });
    apiRouter.use('/products', (0, products_1.createProductsRouter)({ db, optionalAuth, requireAuth }));
    apiRouter.use('/orders', (0, orders_1.createOrdersRouter)({ db, requireAuth }));
    apiRouter.use('/users', (0, users_1.createUsersRouter)({ db, auth, requireAuth }));
    apiRouter.use('/staff-shares', (0, staffShares_1.createStaffSharesRouter)({ db, requireAuth }));
    apiRouter.use('/analytics', (0, analytics_1.createAnalyticsRouter)({ db, requireAuth }));
    // Support both Firebase Hosting /api/** rewrites and direct Cloud Function root paths
    app.use('/api', apiRouter);
    app.use('/', apiRouter);
    app.use((_req, _res, next) => {
        next(new errors_1.AppError(404, 'NOT_FOUND', 'The requested API endpoint does not exist'));
    });
    app.use((err, req, res, _next) => {
        (0, errors_1.sendError)(res, err, req.requestId);
    });
    return app;
}
//# sourceMappingURL=app.js.map