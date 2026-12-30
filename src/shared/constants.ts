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
} as const;

export const STAFF_SHARES_CONFIG_DOC_ID = 'config';

export const PRODUCT_CATEGORIES = [
  'Audio',
  'Workstation',
  'Keyboards',
  'Lighting',
  'Accessories',
  'Wearables',
] as const;

export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? '').trim().toLowerCase();
}
