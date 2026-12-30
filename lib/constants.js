"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.STAFF_SHARES_CONFIG_DOC_ID = exports.COLLECTIONS = exports.TOTAL_BASIS_POINTS = exports.ADMIN_EMAIL = void 0;
exports.normalizeEmail = normalizeEmail;
exports.isAllowlistedAdminEmail = isAllowlistedAdminEmail;
exports.maskEmail = maskEmail;
exports.ADMIN_EMAIL = 'mrsahargames0@gmail.com';
exports.TOTAL_BASIS_POINTS = 10000;
exports.COLLECTIONS = {
    PRODUCTS: 'products',
    PRODUCT_COSTS: 'productCosts',
    USERS: 'users',
    MEMBER_DIRECTORY: 'memberDirectory',
    ORDERS: 'orders',
    LEDGER_TRANSACTIONS: 'ledgerTransactions',
    STAFF_SHARES: 'staffShares',
    IDEMPOTENCY_KEYS: 'idempotencyKeys',
};
exports.STAFF_SHARES_CONFIG_DOC_ID = 'config';
function normalizeEmail(email) {
    return (email ?? '').trim().toLowerCase();
}
function isAllowlistedAdminEmail(email, emailVerified) {
    return normalizeEmail(email) === exports.ADMIN_EMAIL && emailVerified === true;
}
function maskEmail(email) {
    const normalized = normalizeEmail(email);
    const atIndex = normalized.indexOf('@');
    if (atIndex <= 0) {
        return '***';
    }
    const local = normalized.slice(0, atIndex);
    const domain = normalized.slice(atIndex + 1);
    if (local.length <= 2) {
        return `${local[0] ?? '*'}***@${domain}`;
    }
    return `${local[0] ?? '*'}${'*'.repeat(Math.min(4, local.length - 2))}${local[local.length - 1] ?? ''}@${domain}`;
}
//# sourceMappingURL=constants.js.map