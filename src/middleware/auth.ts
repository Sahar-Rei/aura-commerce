import type { NextFunction, Request, Response } from 'express';
import type { Firestore } from 'firebase-admin/firestore';
import type { Auth } from 'firebase-admin/auth';
import { COLLECTIONS, isAllowlistedAdminEmail, normalizeEmail } from '../constants';
import { AppError } from '../errors';
import type { UserRole, UserStatus } from '../types';

export interface VerifiedTokenPayload {
  uid: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  role?: unknown;
}

export interface AuthContext {
  uid: string;
  email: string;
  emailNormalized: string;
  emailVerified: boolean;
  displayName: string;
  photoURL: string | null;
  claimRole: UserRole | null;
  firestoreRole: UserRole | null;
  effectiveRole: UserRole;
  status: UserStatus;
}

export interface AuthenticatedRequest extends Request {
  authContext?: AuthContext;
  requestId?: string;
}

export interface AuthDependencies {
  verifyIdToken: (idToken: string) => Promise<VerifiedTokenPayload>;
  getUserDoc: (uid: string) => Promise<{ role?: UserRole; status?: UserStatus } | null>;
}

export function createFirebaseAuthDependencies(auth: Auth, db: Firestore): AuthDependencies {
  return {
    verifyIdToken: async (idToken: string) => {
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
    getUserDoc: async (uid: string) => {
      const snap = await db.collection(COLLECTIONS.USERS).doc(uid).get();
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

export function computeEffectiveRole(params: {
  emailNormalized: string;
  emailVerified: boolean;
  claimRole: UserRole | null;
  firestoreRole: UserRole | null;
}): UserRole {
  if (!isAllowlistedAdminEmail(params.emailNormalized, params.emailVerified)) {
    return 'client';
  }
  if (params.claimRole === 'admin' || params.firestoreRole === 'admin') {
    return 'admin';
  }
  return 'client';
}

export function extractBearerToken(authorizationHeader: string | undefined): string | null {
  if (!authorizationHeader) {
    return null;
  }
  const match = /^Bearer\s+(.+)$/i.exec(authorizationHeader.trim());
  return match?.[1]?.trim() ?? null;
}

export function createOptionalAuthMiddleware(deps: AuthDependencies) {
  return async (req: AuthenticatedRequest, _res: Response, next: NextFunction): Promise<void> => {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      next();
      return;
    }
    try {
      req.authContext = await resolveAuthContext(token, deps);
      next();
    } catch {
      // Optional auth leaves authContext undefined on invalid tokens when route is public
      next();
    }
  };
}

export async function resolveAuthContext(token: string, deps: AuthDependencies): Promise<AuthContext> {
  let decoded: VerifiedTokenPayload;
  try {
    decoded = await deps.verifyIdToken(token);
  } catch {
    throw new AppError(401, 'INVALID_TOKEN', 'Authentication token is invalid or expired');
  }

  const email = decoded.email ?? '';
  const emailNormalized = normalizeEmail(email);
  const emailVerified = decoded.email_verified === true;
  const claimRole: UserRole | null =
    decoded.role === 'admin' || decoded.role === 'client' ? decoded.role : null;

  const userDoc = await deps.getUserDoc(decoded.uid);
  const firestoreRole: UserRole | null = userDoc?.role ?? null;
  const status: UserStatus = userDoc?.status ?? 'active';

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

export function createRequireAuth(deps: AuthDependencies) {
  return async (req: AuthenticatedRequest, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractBearerToken(req.headers.authorization);
      if (!token) {
        throw new AppError(401, 'UNAUTHORIZED', 'Missing Authorization Bearer token');
      }
      const ctx = await resolveAuthContext(token, deps);
      req.authContext = ctx;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireActiveAccount(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.authContext) {
    next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    return;
  }
  if (req.authContext.status === 'suspended') {
    next(new AppError(403, 'ACCOUNT_SUSPENDED', 'Your account is suspended. Contact an administrator.'));
    return;
  }
  next();
}

export function requireAdmin(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): void {
  const ctx = req.authContext;
  if (!ctx) {
    next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    return;
  }

  const allowlisted = isAllowlistedAdminEmail(ctx.emailNormalized, ctx.emailVerified);
  const verifiedRole = ctx.claimRole === 'admin' || ctx.firestoreRole === 'admin';

  if (!allowlisted || !verifiedRole || ctx.effectiveRole !== 'admin') {
    next(
      new AppError(
        403,
        'FORBIDDEN',
        'Administrator privileges are required for this action',
      ),
    );
    return;
  }

  next();
}
