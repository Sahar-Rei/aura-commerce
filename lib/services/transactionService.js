"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.executeOrderCheckout = executeOrderCheckout;
exports.executeOrderRefund = executeOrderRefund;
exports.executeStaffPayout = executeStaffPayout;
const node_crypto_1 = __importDefault(require("node:crypto"));
const constants_1 = require("../constants");
const errors_1 = require("../errors");
const analyticsService_1 = require("./analyticsService");
function generateOrderNumber() {
    const suffix = node_crypto_1.default.randomBytes(3).toString('hex').toUpperCase();
    const datePart = new Date().toISOString().slice(2, 10).replaceAll('-', '');
    return `AUR-${datePart}-${suffix}`;
}
async function executeOrderCheckout(params) {
    const { db, userId, userEmail, userName, idempotencyKey, input } = params;
    const now = params.nowIso ?? new Date().toISOString();
    const idempDocId = `order_${userId}_${idempotencyKey}`;
    const idempRef = db.collection(constants_1.COLLECTIONS.IDEMPOTENCY_KEYS).doc(idempDocId);
    // Merge duplicate productIds if the cart submitted duplicates
    const quantityByProduct = new Map();
    for (const item of input.items) {
        quantityByProduct.set(item.productId, (quantityByProduct.get(item.productId) ?? 0) + item.quantity);
    }
    const mergedItems = [...quantityByProduct.entries()].map(([productId, quantity]) => ({
        productId,
        quantity,
    }));
    return db.runTransaction(async (tx) => {
        const existingIdempSnap = await tx.get(idempRef);
        if (existingIdempSnap.exists) {
            const stored = existingIdempSnap.data();
            return { order: stored.response.order, idempotentReplay: true };
        }
        const userRef = db.collection(constants_1.COLLECTIONS.USERS).doc(userId);
        const memberDirRef = db.collection(constants_1.COLLECTIONS.MEMBER_DIRECTORY).doc(userId);
        const userSnap = await tx.get(userRef);
        const memberDirSnap = await tx.get(memberDirRef);
        if (userSnap.exists && userSnap.data()?.['status'] === 'suspended') {
            throw new errors_1.AppError(403, 'ACCOUNT_SUSPENDED', 'Suspended accounts cannot place orders');
        }
        // Read all product + productCost documents before any writes
        const productRefs = mergedItems.map((i) => db.collection(constants_1.COLLECTIONS.PRODUCTS).doc(i.productId));
        const costRefs = mergedItems.map((i) => db.collection(constants_1.COLLECTIONS.PRODUCT_COSTS).doc(i.productId));
        const productSnaps = await Promise.all(productRefs.map((ref) => tx.get(ref)));
        const costSnaps = await Promise.all(costRefs.map((ref) => tx.get(ref)));
        const orderItems = [];
        const stockUpdates = [];
        let subtotalCents = 0;
        let totalCostCents = 0;
        for (let idx = 0; idx < mergedItems.length; idx += 1) {
            const requested = mergedItems[idx];
            const productSnap = productSnaps[idx];
            const costSnap = costSnaps[idx];
            if (!productSnap.exists) {
                throw new errors_1.AppError(404, 'PRODUCT_NOT_FOUND', `Product ${requested.productId} does not exist`);
            }
            const productData = productSnap.data();
            const isActive = productData['active'] === true;
            const title = String(productData['title'] ?? 'Product');
            const sku = String(productData['sku'] ?? '');
            const currentStock = Number(productData['stock'] ?? 0);
            const unitPriceCents = Number(productData['priceCents'] ?? 0);
            const imageUrls = Array.isArray(productData['imageUrls'])
                ? productData['imageUrls']
                : [];
            if (!isActive) {
                throw new errors_1.AppError(409, 'PRODUCT_INACTIVE', `Product "${title}" is no longer available`);
            }
            if (!Number.isInteger(currentStock) || currentStock < requested.quantity) {
                throw new errors_1.AppError(409, 'INSUFFICIENT_STOCK', `Insufficient stock for "${title}". Available: ${currentStock}, requested: ${requested.quantity}`, {
                    productId: requested.productId,
                    availableStock: currentStock,
                    requestedQuantity: requested.quantity,
                });
            }
            const nextStock = currentStock - requested.quantity;
            if (nextStock < 0) {
                throw new errors_1.AppError(409, 'NEGATIVE_STOCK_PREVENTED', `Stock cannot become negative for "${title}"`);
            }
            const unitCostCents = costSnap.exists ? Number(costSnap.data()?.['costCents'] ?? 0) : 0;
            const lineTotalCents = unitPriceCents * requested.quantity;
            const lineCostCents = unitCostCents * requested.quantity;
            subtotalCents += lineTotalCents;
            totalCostCents += lineCostCents;
            orderItems.push({
                productId: requested.productId,
                sku,
                title,
                imageUrl: imageUrls[0] ?? null,
                quantity: requested.quantity,
                unitPriceCents,
                unitCostCents,
                lineTotalCents,
                lineCostCents,
            });
            stockUpdates.push({ ref: productRefs[idx], nextStock });
        }
        const orderRef = db.collection(constants_1.COLLECTIONS.ORDERS).doc();
        const orderNumber = generateOrderNumber();
        const order = {
            id: orderRef.id,
            orderNumber,
            userId,
            userEmail,
            userName,
            status: 'completed',
            items: orderItems,
            subtotalCents,
            totalCents: subtotalCents,
            totalCostCents,
            shippingAddress: input.shippingAddress,
            notes: input.notes,
            idempotencyKey,
            createdAt: now,
            updatedAt: now,
        };
        const ledgerRef = db.collection(constants_1.COLLECTIONS.LEDGER_TRANSACTIONS).doc();
        const ledgerEntry = {
            id: ledgerRef.id,
            type: 'sale',
            amountCents: order.totalCents,
            costCents: order.totalCostCents,
            orderId: order.id,
            orderNumber: order.orderNumber,
            userId,
            actorUid: userId,
            actorEmail: userEmail,
            note: `Order ${order.orderNumber} (${orderItems.length} SKU${orderItems.length === 1 ? '' : 's'})`,
            createdAt: now,
        };
        for (const upd of stockUpdates) {
            tx.update(upd.ref, {
                stock: upd.nextStock,
                updatedAt: now,
            });
        }
        tx.set(orderRef, order);
        tx.set(ledgerRef, ledgerEntry);
        if (userSnap.exists) {
            const prevOrders = Number(userSnap.data()?.['orderCount'] ?? 0);
            const prevSpent = Number(userSnap.data()?.['totalSpentCents'] ?? 0);
            tx.update(userRef, {
                orderCount: prevOrders + 1,
                totalSpentCents: prevSpent + order.totalCents,
                updatedAt: now,
            });
        }
        if (memberDirSnap.exists) {
            const prevDirOrders = Number(memberDirSnap.data()?.['orderCount'] ?? 0);
            tx.update(memberDirRef, {
                orderCount: prevDirOrders + 1,
                updatedAt: now,
            });
        }
        const idempRecord = {
            key: idempDocId,
            operation: 'order_checkout',
            actorUid: userId,
            response: { order },
            createdAt: now,
        };
        tx.set(idempRef, idempRecord);
        return { order, idempotentReplay: false };
    });
}
async function executeOrderRefund(params) {
    const { db, orderId, adminUid, adminEmail, idempotencyKey, input } = params;
    const now = params.nowIso ?? new Date().toISOString();
    const idempDocId = `refund_${orderId}_${idempotencyKey}`;
    const idempRef = db.collection(constants_1.COLLECTIONS.IDEMPOTENCY_KEYS).doc(idempDocId);
    const orderRef = db.collection(constants_1.COLLECTIONS.ORDERS).doc(orderId);
    return db.runTransaction(async (tx) => {
        const existingIdempSnap = await tx.get(idempRef);
        if (existingIdempSnap.exists) {
            const stored = existingIdempSnap.data();
            return { order: stored.response.order, idempotentReplay: true };
        }
        const orderSnap = await tx.get(orderRef);
        if (!orderSnap.exists) {
            throw new errors_1.AppError(404, 'ORDER_NOT_FOUND', `Order ${orderId} was not found`);
        }
        const existingOrder = orderSnap.data();
        if (existingOrder.status === 'refunded') {
            throw new errors_1.AppError(409, 'ALREADY_REFUNDED', `Order ${existingOrder.orderNumber} is already refunded`);
        }
        const productRestocks = [];
        if (input.restock) {
            const productRefs = existingOrder.items.map((item) => db.collection(constants_1.COLLECTIONS.PRODUCTS).doc(item.productId));
            const productSnaps = await Promise.all(productRefs.map((ref) => tx.get(ref)));
            for (let i = 0; i < existingOrder.items.length; i += 1) {
                const snap = productSnaps[i];
                const item = existingOrder.items[i];
                if (snap.exists) {
                    const currentStock = Number(snap.data()?.['stock'] ?? 0);
                    productRestocks.push({
                        ref: productRefs[i],
                        nextStock: currentStock + item.quantity,
                    });
                }
            }
        }
        const updatedOrder = {
            ...existingOrder,
            status: 'refunded',
            refundedAt: now,
            refundReason: input.reason,
            updatedAt: now,
        };
        const ledgerRef = db.collection(constants_1.COLLECTIONS.LEDGER_TRANSACTIONS).doc();
        const refundLedger = {
            id: ledgerRef.id,
            type: 'refund',
            amountCents: existingOrder.totalCents,
            costCents: existingOrder.totalCostCents,
            orderId: existingOrder.id,
            orderNumber: existingOrder.orderNumber,
            userId: existingOrder.userId,
            actorUid: adminUid,
            actorEmail: adminEmail,
            note: `Refund for ${existingOrder.orderNumber}: ${input.reason}`,
            createdAt: now,
        };
        for (const restockItem of productRestocks) {
            tx.update(restockItem.ref, {
                stock: restockItem.nextStock,
                updatedAt: now,
            });
        }
        tx.update(orderRef, {
            status: 'refunded',
            refundedAt: now,
            refundReason: input.reason,
            updatedAt: now,
        });
        tx.set(ledgerRef, refundLedger);
        const idempRecord = {
            key: idempDocId,
            operation: 'order_refund',
            actorUid: adminUid,
            response: { order: updatedOrder },
            createdAt: now,
        };
        tx.set(idempRef, idempRecord);
        return { order: updatedOrder, idempotentReplay: false };
    });
}
async function executeStaffPayout(params) {
    const { db, adminUid, adminEmail, idempotencyKey, input } = params;
    const now = params.nowIso ?? new Date().toISOString();
    const idempDocId = `payout_${idempotencyKey}`;
    const idempRef = db.collection(constants_1.COLLECTIONS.IDEMPOTENCY_KEYS).doc(idempDocId);
    const configRef = db.collection(constants_1.COLLECTIONS.STAFF_SHARES).doc(constants_1.STAFF_SHARES_CONFIG_DOC_ID);
    const ledgerQuery = db.collection(constants_1.COLLECTIONS.LEDGER_TRANSACTIONS);
    return db.runTransaction(async (tx) => {
        const existingIdempSnap = await tx.get(idempRef);
        if (existingIdempSnap.exists) {
            const stored = existingIdempSnap.data();
            return { payout: stored.response.payout, idempotentReplay: true };
        }
        const configSnap = await tx.get(configRef);
        if (!configSnap.exists) {
            throw new errors_1.AppError(404, 'STAFF_CONFIG_NOT_FOUND', 'Staff share configuration has not been initialized');
        }
        const staffConfig = configSnap.data();
        const targetMember = staffConfig.members.find((m) => m.id === input.staffMemberId);
        if (!targetMember) {
            throw new errors_1.AppError(404, 'STAFF_MEMBER_NOT_FOUND', `Staff member "${input.staffMemberId}" does not exist`);
        }
        const ledgerSnap = await tx.get(ledgerQuery);
        const ledgerTransactions = ledgerSnap.docs.map((doc) => doc.data());
        let grossSalesCents = 0;
        let refundsCents = 0;
        for (const entry of ledgerTransactions) {
            if (entry.type === 'sale')
                grossSalesCents += entry.amountCents;
            if (entry.type === 'refund')
                refundsCents += entry.amountCents;
        }
        const netRevenueCents = grossSalesCents - refundsCents;
        const { staffBreakdown } = (0, analyticsService_1.computeStaffBreakdown)({
            netRevenueCents,
            ledgerTransactions,
            staffConfig,
        });
        const memberAnalytics = staffBreakdown.find((m) => m.id === input.staffMemberId);
        const pendingOwedCents = memberAnalytics?.pendingOwedCents ?? 0;
        if (pendingOwedCents <= 0) {
            throw new errors_1.AppError(409, 'NO_PENDING_PAYOUT', `${targetMember.name} currently has $0.00 pending payout balance`);
        }
        const payoutAmountCents = input.amountCents ?? pendingOwedCents;
        if (payoutAmountCents <= 0 || payoutAmountCents > pendingOwedCents) {
            throw new errors_1.AppError(409, 'EXCEEDS_PENDING_PAYOUT', `Requested payout (${payoutAmountCents} cents) exceeds pending balance (${pendingOwedCents} cents)`);
        }
        const ledgerRef = db.collection(constants_1.COLLECTIONS.LEDGER_TRANSACTIONS).doc();
        const payout = {
            id: ledgerRef.id,
            type: 'payout',
            amountCents: payoutAmountCents,
            costCents: 0,
            staffMemberId: targetMember.id,
            staffMemberName: targetMember.name,
            actorUid: adminUid,
            actorEmail: adminEmail,
            note: input.note,
            createdAt: now,
        };
        tx.set(ledgerRef, payout);
        const idempRecord = {
            key: idempDocId,
            operation: 'staff_payout',
            actorUid: adminUid,
            response: { payout },
            createdAt: now,
        };
        tx.set(idempRef, idempRecord);
        return { payout, idempotentReplay: false };
    });
}
//# sourceMappingURL=transactionService.js.map