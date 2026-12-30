import crypto from 'node:crypto';
import cors from 'cors';
import express, { type Express, type NextFunction, type Request, type Response, Router } from 'express';
import type { Auth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import { AppError, sendError, sendSuccess } from './errors';
import {
  createFirebaseAuthDependencies,
  createOptionalAuthMiddleware,
  createRequireAuth,
  type AuthDependencies,
  type AuthenticatedRequest,
} from './middleware/auth';
import { createAnalyticsRouter } from './routes/analytics';
import { createOrdersRouter } from './routes/orders';
import { createProductsRouter } from './routes/products';
import { createStaffSharesRouter } from './routes/staffShares';
import { createUsersRouter } from './routes/users';

export interface CreateApiAppOptions {
  db: Firestore;
  auth?: Auth;
  authDeps?: AuthDependencies;
}

export function createApiApp(options: CreateApiAppOptions): Express {
  const { db, auth } = options;
  const authDeps =
    options.authDeps ??
    (auth
      ? createFirebaseAuthDependencies(auth, db)
      : (() => {
          throw new Error('Either auth or authDeps must be provided to createApiApp');
        })());

  const app = express();
  app.use(cors({ origin: true }));
  app.use(express.json({ limit: '1mb' }));

  app.use((req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    req.requestId = crypto.randomUUID();
    next();
  });

  const optionalAuth = createOptionalAuthMiddleware(authDeps);
  const requireAuth = createRequireAuth(authDeps);

  const apiRouter = Router();

  apiRouter.get('/health', (_req: Request, res: Response) => {
    sendSuccess(res, {
      status: 'healthy',
      service: 'aura-commerce-api',
      timestamp: new Date().toISOString(),
    });
  });

  apiRouter.use('/products', createProductsRouter({ db, optionalAuth, requireAuth }));
  apiRouter.use('/orders', createOrdersRouter({ db, requireAuth }));
  apiRouter.use('/users', createUsersRouter({ db, auth, requireAuth }));
  apiRouter.use('/staff-shares', createStaffSharesRouter({ db, requireAuth }));
  apiRouter.use('/analytics', createAnalyticsRouter({ db, requireAuth }));

  // Support both Firebase Hosting /api/** rewrites and direct Cloud Function root paths
  app.use('/api', apiRouter);
  app.use('/', apiRouter);

  app.use((_req: Request, _res: Response, next: NextFunction) => {
    next(new AppError(404, 'NOT_FOUND', 'The requested API endpoint does not exist'));
  });

  app.use((err: unknown, req: AuthenticatedRequest, res: Response, _next: NextFunction) => {
    sendError(res, err, req.requestId);
  });

  return app;
}
