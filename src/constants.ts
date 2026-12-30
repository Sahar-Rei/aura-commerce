export const ADMIN_EMAIL = 'mrsahargames0@gmail.com';
export const TOTAL_BASIS_POINTS = 10000;

export const COLLECTIONS = {
  PRODUCTS: 'products',
  PRODUCT_COSTS: 'productCosts',
  USERS: 'users',
  MEMBER_DIRECTORY: 'memberDirectory',
  ORDERS: 'orders',
  LEDGER_TRANSACTIONS: 'ledgerTransactions',
  STAFF_SHARES: 'staffShares',
  IDEMPOTENCY_KEYS: 'idempotencyKeys',
} as const;

export const STAFF_SHARES_CONFIG_DOC_ID = 'config';

export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? '').trim().toLowerCase();
}

export function isAllowlistedAdminEmail(
  email: string | null | undefined,
  emailVerified: boolean | undefined,
): boolean {
  return normalizeEmail(email) === ADMIN_EMAIL && emailVerified === true;
}

export function maskEmail(email: string): string {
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
