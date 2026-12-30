import { Router, type Response, type NextFunction } from 'express';
import type { Firestore } from 'firebase-admin/firestore';
import { COLLECTIONS } from '../constants';
import { AppError, sendSuccess } from '../errors';
import {
  requireActiveAccount,
  requireAdmin,
  type AuthenticatedRequest,
} from '../middleware/auth';
import { ProductCreateSchema, ProductUpdateSchema } from '../schemas';
import type { ProductAdminRecord, ProductPublicRecord } from '../types';

export function createProductsRouter(params: {
  db: Firestore;
  optionalAuth: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>;
  requireAuth: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>;
}): Router {
  const { db, optionalAuth, requireAuth } = params;
  const router = Router();

  // GET /api/products - public sees active products (no COGS); admin sees all + costCents
  router.get('/', optionalAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const isAdmin = req.authContext?.effectiveRole === 'admin';
      const queryRef = isAdmin
        ? db.collection(COLLECTIONS.PRODUCTS)
        : db.collection(COLLECTIONS.PRODUCTS).where('active', '==', true);

      const snapshot = await queryRef.get();
      const products: ProductPublicRecord[] = snapshot.docs.map((doc) => doc.data() as ProductPublicRecord);
      products.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      if (!isAdmin) {
        sendSuccess(res, { products });
        return;
      }

      const costSnap = await db.collection(COLLECTIONS.PRODUCT_COSTS).get();
      const costMap = new Map<string, number>();
      for (const doc of costSnap.docs) {
        const data = doc.data();
        costMap.set(doc.id, Number(data['costCents'] ?? 0));
      }

      const adminProducts: ProductAdminRecord[] = products.map((product) => ({
        ...product,
        costCents: costMap.get(product.id) ?? 0,
      }));
      sendSuccess(res, { products: adminProducts });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/products - admin only
  router.post('/', requireAuth, requireActiveAccount, requireAdmin, async (req, res, next) => {
    try {
      const parsed = ProductCreateSchema.parse(req.body);
      const now = new Date().toISOString();

      // Check SKU uniqueness
      const skuCheck = await db
        .collection(COLLECTIONS.PRODUCTS)
        .where('sku', '==', parsed.sku)
        .limit(1)
        .get();
      if (!skuCheck.empty) {
        throw new AppError(409, 'DUPLICATE_SKU', `A product with SKU "${parsed.sku}" already exists`);
      }

      const docRef = db.collection(COLLECTIONS.PRODUCTS).doc();
      const costRef = db.collection(COLLECTIONS.PRODUCT_COSTS).doc(docRef.id);

      const publicProduct: ProductPublicRecord = {
        id: docRef.id,
        sku: parsed.sku,
        title: parsed.title,
        description: parsed.description,
        priceCents: parsed.priceCents,
        category: parsed.category,
        stock: parsed.stock,
        imageUrls: parsed.imageUrls,
        active: parsed.active,
        createdAt: now,
        updatedAt: now,
      };

      const batch = db.batch();
      batch.set(docRef, publicProduct);
      batch.set(costRef, {
        productId: docRef.id,
        costCents: parsed.costCents,
        updatedAt: now,
      });
      await batch.commit();

      const created: ProductAdminRecord = {
        ...publicProduct,
        costCents: parsed.costCents,
      };
      sendSuccess(res, { product: created }, 201);
    } catch (err) {
      next(err);
    }
  });

  // PATCH /api/products/:id - admin only
  router.patch('/:id', requireAuth, requireActiveAccount, requireAdmin, async (req, res, next) => {
    try {
      const productId = req.params['id'];
      if (!productId) {
        throw new AppError(400, 'INVALID_PRODUCT_ID', 'Product ID is required');
      }

      const parsed = ProductUpdateSchema.parse(req.body);
      const productRef = db.collection(COLLECTIONS.PRODUCTS).doc(productId);
      const costRef = db.collection(COLLECTIONS.PRODUCT_COSTS).doc(productId);

      const [productSnap, costSnap] = await Promise.all([productRef.get(), costRef.get()]);
      if (!productSnap.exists) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', `Product "${productId}" was not found`);
      }

      const existing = productSnap.data() as ProductPublicRecord;
      if (parsed.sku && parsed.sku !== existing.sku) {
        const skuCheck = await db
          .collection(COLLECTIONS.PRODUCTS)
          .where('sku', '==', parsed.sku)
          .limit(1)
          .get();
        if (!skuCheck.empty) {
          throw new AppError(409, 'DUPLICATE_SKU', `A product with SKU "${parsed.sku}" already exists`);
        }
      }

      const now = new Date().toISOString();
      const { costCents, ...publicUpdates } = parsed;

      const updatedPublic: ProductPublicRecord = {
        ...existing,
        ...publicUpdates,
        updatedAt: now,
      };

      const batch = db.batch();
      batch.set(productRef, updatedPublic);
      const resolvedCostCents =
        costCents !== undefined
          ? costCents
          : costSnap.exists
            ? Number(costSnap.data()?.['costCents'] ?? 0)
            : 0;

      if (costCents !== undefined) {
        batch.set(costRef, {
          productId,
          costCents: resolvedCostCents,
          updatedAt: now,
        });
      }
      await batch.commit();

      const updated: ProductAdminRecord = {
        ...updatedPublic,
        costCents: resolvedCostCents,
      };
      sendSuccess(res, { product: updated });
    } catch (err) {
      next(err);
    }
  });

  // DELETE /api/products/:id - admin only (archives product so order history stays intact)
  router.delete('/:id', requireAuth, requireActiveAccount, requireAdmin, async (req, res, next) => {
    try {
      const productId = req.params['id'];
      if (!productId) {
        throw new AppError(400, 'INVALID_PRODUCT_ID', 'Product ID is required');
      }

      const productRef = db.collection(COLLECTIONS.PRODUCTS).doc(productId);
      const snap = await productRef.get();
      if (!snap.exists) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', `Product "${productId}" was not found`);
      }

      const now = new Date().toISOString();
      await productRef.update({
        active: false,
        updatedAt: now,
      });

      sendSuccess(res, { id: productId, archived: true, updatedAt: now });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
