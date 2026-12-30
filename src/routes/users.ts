import { Router, type Response, type NextFunction } from 'express';
import type { Auth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import { COLLECTIONS, isAllowlistedAdminEmail, maskEmail } from '../constants';
import { AppError, sendSuccess } from '../errors';
import {
  requireActiveAccount,
  requireAdmin,
  type AuthenticatedRequest,
} from '../middleware/auth';
import { UpdateUserStatusSchema } from '../schemas';
import type { MemberDirectoryRecord, UserRecord, UserRole } from '../types';

export function createUsersRouter(params: {
  db: Firestore;
  auth?: Auth;
  requireAuth: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>;
}): Router {
  const { db, auth, requireAuth } = params;
  const router = Router();

  // POST /api/users/sync - authoritatively provisions role from server-side allowlist
  router.post('/sync', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const ctx = req.authContext!;
      const role: UserRole = isAllowlistedAdminEmail(ctx.emailNormalized, ctx.emailVerified)
        ? 'admin'
        : 'client';

      if (auth && ctx.claimRole !== role) {
        await auth.setCustomUserClaims(ctx.uid, { role });
      }

      const now = new Date().toISOString();
      const userRef = db.collection(COLLECTIONS.USERS).doc(ctx.uid);
      const memberDirRef = db.collection(COLLECTIONS.MEMBER_DIRECTORY).doc(ctx.uid);

      const syncedUser = await db.runTransaction(async (tx) => {
        const snap = await tx.get(userRef);
        const existing = snap.exists ? (snap.data() as Partial<UserRecord>) : undefined;
        const masked = maskEmail(ctx.emailNormalized || ctx.uid);

        const nextUser: UserRecord = {
          uid: ctx.uid,
          email: ctx.emailNormalized,
          maskedEmail: masked,
          displayName: ctx.displayName,
          photoURL: ctx.photoURL,
          role,
          status: existing?.status === 'suspended' && role !== 'admin' ? 'suspended' : 'active',
          orderCount: typeof existing?.orderCount === 'number' ? existing.orderCount : 0,
          totalSpentCents:
            typeof existing?.totalSpentCents === 'number' ? existing.totalSpentCents : 0,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
          lastLoginAt: now,
        };

        const directoryEntry: MemberDirectoryRecord = {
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

      sendSuccess(res, {
        user: syncedUser,
        isAdmin: syncedUser.role === 'admin',
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/users - members directory (masked for non-admin, full details for admin)
  router.get('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const ctx = req.authContext!;
      const isAdmin = ctx.effectiveRole === 'admin';

      if (isAdmin) {
        const snap = await db.collection(COLLECTIONS.USERS).get();
        const users = snap.docs.map((doc) => doc.data() as UserRecord);
        users.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        sendSuccess(res, { members: users, view: 'admin' });
        return;
      }

      const dirSnap = await db.collection(COLLECTIONS.MEMBER_DIRECTORY).get();
      const members = dirSnap.docs.map((doc) => doc.data() as MemberDirectoryRecord);
      members.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      sendSuccess(res, { members, view: 'directory' });
    } catch (err) {
      next(err);
    }
  });

  // PATCH /api/users/:uid/status - admin only account status control
  router.patch(
    '/:uid/status',
    requireAuth,
    requireActiveAccount,
    requireAdmin,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const targetUid = req.params['uid'];
        if (!targetUid) {
          throw new AppError(400, 'INVALID_UID', 'User UID is required');
        }

        const parsed = UpdateUserStatusSchema.parse(req.body);
        const userRef = db.collection(COLLECTIONS.USERS).doc(targetUid);
        const memberDirRef = db.collection(COLLECTIONS.MEMBER_DIRECTORY).doc(targetUid);

        const updatedUser = await db.runTransaction(async (tx) => {
          const snap = await tx.get(userRef);
          if (!snap.exists) {
            throw new AppError(404, 'USER_NOT_FOUND', `User "${targetUid}" was not found`);
          }

          const existing = snap.data() as UserRecord;
          if (existing.role === 'admin') {
            throw new AppError(409, 'CANNOT_SUSPEND_ADMIN', 'Administrator account cannot be suspended');
          }

          const now = new Date().toISOString();
          const nextUser: UserRecord = {
            ...existing,
            status: parsed.status,
            updatedAt: now,
          };

          tx.update(userRef, { status: parsed.status, updatedAt: now });
          tx.set(
            memberDirRef,
            {
              uid: nextUser.uid,
              displayName: nextUser.displayName,
              photoURL: nextUser.photoURL,
              maskedEmail: nextUser.maskedEmail,
              role: nextUser.role,
              status: parsed.status,
              orderCount: nextUser.orderCount,
              createdAt: nextUser.createdAt,
              updatedAt: now,
            },
            { merge: true },
          );

          return nextUser;
        });

        sendSuccess(res, { user: updatedUser });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
