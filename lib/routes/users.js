"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createUsersRouter = createUsersRouter;
const express_1 = require("express");
const constants_1 = require("../constants");
const errors_1 = require("../errors");
const auth_1 = require("../middleware/auth");
const schemas_1 = require("../schemas");
function createUsersRouter(params) {
    const { db, auth, requireAuth } = params;
    const router = (0, express_1.Router)();
    // POST /api/users/sync - authoritatively provisions role from server-side allowlist
    router.post('/sync', requireAuth, async (req, res, next) => {
        try {
            const ctx = req.authContext;
            const role = (0, constants_1.isAllowlistedAdminEmail)(ctx.emailNormalized, ctx.emailVerified)
                ? 'admin'
                : 'client';
            if (auth && ctx.claimRole !== role) {
                await auth.setCustomUserClaims(ctx.uid, { role });
            }
            const now = new Date().toISOString();
            const userRef = db.collection(constants_1.COLLECTIONS.USERS).doc(ctx.uid);
            const memberDirRef = db.collection(constants_1.COLLECTIONS.MEMBER_DIRECTORY).doc(ctx.uid);
            const syncedUser = await db.runTransaction(async (tx) => {
                const snap = await tx.get(userRef);
                const existing = snap.exists ? snap.data() : undefined;
                const masked = (0, constants_1.maskEmail)(ctx.emailNormalized || ctx.uid);
                const nextUser = {
                    uid: ctx.uid,
                    email: ctx.emailNormalized,
                    maskedEmail: masked,
                    displayName: ctx.displayName,
                    photoURL: ctx.photoURL,
                    role,
                    status: existing?.status === 'suspended' && role !== 'admin' ? 'suspended' : 'active',
                    orderCount: typeof existing?.orderCount === 'number' ? existing.orderCount : 0,
                    totalSpentCents: typeof existing?.totalSpentCents === 'number' ? existing.totalSpentCents : 0,
                    createdAt: existing?.createdAt ?? now,
                    updatedAt: now,
                    lastLoginAt: now,
                };
                const directoryEntry = {
                    uid: nextUser.uid,
                    displayName: nextUser.displayName,
                    photoURL: nextUser.photoURL,
                    maskedEmail: nextUser.maskedEmail,
                    role: nextUser.role,
                    status: nextUser.status,
                    orderCount: nextUser.orderCount,
                    createdAt: nextUser.createdAt,
                    updatedAt: now,
                };
                tx.set(userRef, nextUser);
                tx.set(memberDirRef, directoryEntry);
                return nextUser;
            });
            (0, errors_1.sendSuccess)(res, {
                user: syncedUser,
                isAdmin: syncedUser.role === 'admin',
            });
        }
        catch (err) {
            next(err);
        }
    });
    // GET /api/users - members directory (masked for non-admin, full details for admin)
    router.get('/', requireAuth, async (req, res, next) => {
        try {
            const ctx = req.authContext;
            const isAdmin = ctx.effectiveRole === 'admin';
            if (isAdmin) {
                const snap = await db.collection(constants_1.COLLECTIONS.USERS).get();
                const users = snap.docs.map((doc) => doc.data());
                users.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
                (0, errors_1.sendSuccess)(res, { members: users, view: 'admin' });
                return;
            }
            const dirSnap = await db.collection(constants_1.COLLECTIONS.MEMBER_DIRECTORY).get();
            const members = dirSnap.docs.map((doc) => doc.data());
            members.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            (0, errors_1.sendSuccess)(res, { members, view: 'directory' });
        }
        catch (err) {
            next(err);
        }
    });
    // PATCH /api/users/:uid/status - admin only account status control
    router.patch('/:uid/status', requireAuth, auth_1.requireActiveAccount, auth_1.requireAdmin, async (req, res, next) => {
        try {
            const targetUid = req.params['uid'];
            if (!targetUid) {
                throw new errors_1.AppError(400, 'INVALID_UID', 'User UID is required');
            }
            const parsed = schemas_1.UpdateUserStatusSchema.parse(req.body);
            const userRef = db.collection(constants_1.COLLECTIONS.USERS).doc(targetUid);
            const memberDirRef = db.collection(constants_1.COLLECTIONS.MEMBER_DIRECTORY).doc(targetUid);
            const updatedUser = await db.runTransaction(async (tx) => {
                const snap = await tx.get(userRef);
                if (!snap.exists) {
                    throw new errors_1.AppError(404, 'USER_NOT_FOUND', `User "${targetUid}" was not found`);
                }
                const existing = snap.data();
                if (existing.role === 'admin') {
                    throw new errors_1.AppError(409, 'CANNOT_SUSPEND_ADMIN', 'Administrator account cannot be suspended');
                }
                const now = new Date().toISOString();
                const nextUser = {
                    ...existing,
                    status: parsed.status,
                    updatedAt: now,
                };
                tx.update(userRef, { status: parsed.status, updatedAt: now });
                tx.set(memberDirRef, {
                    uid: nextUser.uid,
                    displayName: nextUser.displayName,
                    photoURL: nextUser.photoURL,
                    maskedEmail: nextUser.maskedEmail,
                    role: nextUser.role,
                    status: parsed.status,
                    orderCount: nextUser.orderCount,
                    createdAt: nextUser.createdAt,
                    updatedAt: now,
                }, { merge: true });
                return nextUser;
            });
            (0, errors_1.sendSuccess)(res, { user: updatedUser });
        }
        catch (err) {
            next(err);
        }
    });
    return router;
}
//# sourceMappingURL=users.js.map