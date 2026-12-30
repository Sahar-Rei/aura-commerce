"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createProductsRouter = createProductsRouter;
const express_1 = require("express");
const constants_1 = require("../constants");
const errors_1 = require("../errors");
const auth_1 = require("../middleware/auth");
const schemas_1 = require("../schemas");
function createProductsRouter(params) {
    const { db, optionalAuth, requireAuth } = params;
    const router = (0, express_1.Router)();
    // GET /api/products - public sees active products (no COGS); admin sees all + costCents
    router.get('/', optionalAuth, async (req, res, next) => {
        try {
            const isAdmin = req.authContext?.effectiveRole === 'admin';
            const queryRef = isAdmin
                ? db.collection(constants_1.COLLECTIONS.PRODUCTS)
                : db.collection(constants_1.COLLECTIONS.PRODUCTS).where('active', '==', true);
            const snapshot = await queryRef.get();
            const products = snapshot.docs.map((doc) => doc.data());
            products.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            if (!isAdmin) {
                (0, errors_1.sendSuccess)(res, { products });
                return;
            }
            const costSnap = await db.collection(constants_1.COLLECTIONS.PRODUCT_COSTS).get();
            const costMap = new Map();
            for (const doc of costSnap.docs) {
                const data = doc.data();
                costMap.set(doc.id, Number(data['costCents'] ?? 0));
            }
            const adminProducts = products.map((product) => ({
                ...product,
                costCents: costMap.get(product.id) ?? 0,
            }));
            (0, errors_1.sendSuccess)(res, { products: adminProducts });
        }
        catch (err) {
            next(err);
        }
    });
    // POST /api/products - admin only
    router.post('/', requireAuth, auth_1.requireActiveAccount, auth_1.requireAdmin, async (req, res, next) => {
        try {
            const parsed = schemas_1.ProductCreateSchema.parse(req.body);
            const now = new Date().toISOString();
            // Check SKU uniqueness
            const skuCheck = await db
                .collection(constants_1.COLLECTIONS.PRODUCTS)
                .where('sku', '==', parsed.sku)
                .limit(1)
                .get();
            if (!skuCheck.empty) {
                throw new errors_1.AppError(409, 'DUPLICATE_SKU', `A product with SKU "${parsed.sku}" already exists`);
            }
            const docRef = db.collection(constants_1.COLLECTIONS.PRODUCTS).doc();
            const costRef = db.collection(constants_1.COLLECTIONS.PRODUCT_COSTS).doc(docRef.id);
            const publicProduct = {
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
            const created = {
                ...publicProduct,
                costCents: parsed.costCents,
            };
            (0, errors_1.sendSuccess)(res, { product: created }, 201);
        }
        catch (err) {
            next(err);
        }
    });
    // PATCH /api/products/:id - admin only
    router.patch('/:id', requireAuth, auth_1.requireActiveAccount, auth_1.requireAdmin, async (req, res, next) => {
        try {
            const productId = req.params['id'];
            if (!productId) {
                throw new errors_1.AppError(400, 'INVALID_PRODUCT_ID', 'Product ID is required');
            }
            const parsed = schemas_1.ProductUpdateSchema.parse(req.body);
            const productRef = db.collection(constants_1.COLLECTIONS.PRODUCTS).doc(productId);
            const costRef = db.collection(constants_1.COLLECTIONS.PRODUCT_COSTS).doc(productId);
            const [productSnap, costSnap] = await Promise.all([productRef.get(), costRef.get()]);
            if (!productSnap.exists) {
                throw new errors_1.AppError(404, 'PRODUCT_NOT_FOUND', `Product "${productId}" was not found`);
            }
            const existing = productSnap.data();
            if (parsed.sku && parsed.sku !== existing.sku) {
                const skuCheck = await db
                    .collection(constants_1.COLLECTIONS.PRODUCTS)
                    .where('sku', '==', parsed.sku)
                    .limit(1)
                    .get();
                if (!skuCheck.empty) {
                    throw new errors_1.AppError(409, 'DUPLICATE_SKU', `A product with SKU "${parsed.sku}" already exists`);
                }
            }
            const now = new Date().toISOString();
            const { costCents, ...publicUpdates } = parsed;
            const updatedPublic = {
                ...existing,
                ...publicUpdates,
                updatedAt: now,
            };
            const batch = db.batch();
            batch.set(productRef, updatedPublic);
            const resolvedCostCents = costCents !== undefined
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
            const updated = {
                ...updatedPublic,
                costCents: resolvedCostCents,
            };
            (0, errors_1.sendSuccess)(res, { product: updated });
        }
        catch (err) {
            next(err);
        }
    });
    // DELETE /api/products/:id - admin only (archives product so order history stays intact)
    router.delete('/:id', requireAuth, auth_1.requireActiveAccount, auth_1.requireAdmin, async (req, res, next) => {
        try {
            const productId = req.params['id'];
            if (!productId) {
                throw new errors_1.AppError(400, 'INVALID_PRODUCT_ID', 'Product ID is required');
            }
            const productRef = db.collection(constants_1.COLLECTIONS.PRODUCTS).doc(productId);
            const snap = await productRef.get();
            if (!snap.exists) {
                throw new errors_1.AppError(404, 'PRODUCT_NOT_FOUND', `Product "${productId}" was not found`);
            }
            const now = new Date().toISOString();
            await productRef.update({
                active: false,
                updatedAt: now,
            });
            (0, errors_1.sendSuccess)(res, { id: productId, archived: true, updatedAt: now });
        }
        catch (err) {
            next(err);
        }
    });
    return router;
}
//# sourceMappingURL=products.js.map