"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createFirebaseAuthDependencies = createFirebaseAuthDependencies;
exports.computeEffectiveRole = computeEffectiveRole;
exports.extractBearerToken = extractBearerToken;
exports.createOptionalAuthMiddleware = createOptionalAuthMiddleware;
exports.resolveAuthContext = resolveAuthContext;
exports.createRequireAuth = createRequireAuth;
exports.requireActiveAccount = requireActiveAccount;
exports.requireAdmin = requireAdmin;
const constants_1 = require("../constants");
const errors_1 = require("../errors");
function createFirebaseAuthDependencies(auth, db) {
    return {
        verifyIdToken: async (idToken) => {
            const decoded = await auth.verifyIdToken(idToken);
            return {
                uid: decoded.uid,
                email: decoded.email,
                email_verified: decoded.email_verified,
                name: typeof decoded.name === 'string' ? decoded.name : undefined,
                picture: typeof decoded.picture === 'string' ? decoded.picture : undefined,
                role: decoded['role'],
            };
        },
        getUserDoc: async (uid) => {
            const snap = await db.collection(constants_1.COLLECTIONS.USERS).doc(uid).get();
            if (!snap.exists) {
                return null;
            }
            const data = snap.data();
            if (!data) {
                return null;
            }
            return {
                role: data['role'] === 'admin' || data['role'] === 'client' ? data['role'] : undefined,
                status: data['status'] === 'active' || data['status'] === 'suspended' ? data['status'] : undefined,
            };
        },
    };
}
function computeEffectiveRole(params) {
    if (!(0, constants_1.isAllowlistedAdminEmail)(params.emailNormalized, params.emailVerified)) {
        return 'client';
    }
    if (params.claimRole === 'admin' || params.firestoreRole === 'admin') {
        return 'admin';
    }
    return 'client';
}
function extractBearerToken(authorizationHeader) {
    if (!authorizationHeader) {
        return null;
    }
    const match = /^Bearer\s+(.+)$/i.exec(authorizationHeader.trim());
    return match?.[1]?.trim() ?? null;
}
function createOptionalAuthMiddleware(deps) {
    return async (req, _res, next) => {
        const token = extractBearerToken(req.headers.authorization);
        if (!token) {
            next();
            return;
        }
        try {
            req.authContext = await resolveAuthContext(token, deps);
            next();
        }
        catch {
            // Optional auth leaves authContext undefined on invalid tokens when route is public
            next();
        }
    };
}
async function resolveAuthContext(token, deps) {
    let decoded;
    try {
        decoded = await deps.verifyIdToken(token);
    }
    catch {
        throw new errors_1.AppError(401, 'INVALID_TOKEN', 'Authentication token is invalid or expired');
    }
    const email = decoded.email ?? '';
    const emailNormalized = (0, constants_1.normalizeEmail)(email);
    const emailVerified = decoded.email_verified === true;
    const claimRole = decoded.role === 'admin' || decoded.role === 'client' ? decoded.role : null;
    const userDoc = await deps.getUserDoc(decoded.uid);
    const firestoreRole = userDoc?.role ?? null;
    const status = userDoc?.status ?? 'active';
    const effectiveRole = computeEffectiveRole({
        emailNormalized,
        emailVerified,
        claimRole,
        firestoreRole,
    });
    return {
        uid: decoded.uid,
        email,
        emailNormalized,
        emailVerified,
        displayName: decoded.name?.trim() || emailNormalized.split('@')[0] || 'Member',
        photoURL: decoded.picture ?? null,
        claimRole,
        firestoreRole,
        effectiveRole,
        status,
    };
}
function createRequireAuth(deps) {
    return async (req, _res, next) => {
        try {
            const token = extractBearerToken(req.headers.authorization);
            if (!token) {
                throw new errors_1.AppError(401, 'UNAUTHORIZED', 'Missing Authorization Bearer token');
            }
            const ctx = await resolveAuthContext(token, deps);
            req.authContext = ctx;
            next();
        }
        catch (err) {
            next(err);
        }
    };
}
function requireActiveAccount(req, _res, next) {
    if (!req.authContext) {
        next(new errors_1.AppError(401, 'UNAUTHORIZED', 'Authentication required'));
        return;
    }
    if (req.authContext.status === 'suspended') {
        next(new errors_1.AppError(403, 'ACCOUNT_SUSPENDED', 'Your account is suspended. Contact an administrator.'));
        return;
    }
    next();
}
function requireAdmin(req, _res, next) {
    const ctx = req.authContext;
    if (!ctx) {
        next(new errors_1.AppError(401, 'UNAUTHORIZED', 'Authentication required'));
        return;
    }
    const allowlisted = (0, constants_1.isAllowlistedAdminEmail)(ctx.emailNormalized, ctx.emailVerified);
    const verifiedRole = ctx.claimRole === 'admin' || ctx.firestoreRole === 'admin';
    if (!allowlisted || !verifiedRole || ctx.effectiveRole !== 'admin') {
        next(new errors_1.AppError(403, 'FORBIDDEN', 'Administrator privileges are required for this action'));
        return;
    }
    next();
}
//# sourceMappingURL=auth.js.map