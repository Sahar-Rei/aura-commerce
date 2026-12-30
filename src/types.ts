export type UserRole = 'admin' | 'client';
export type UserStatus = 'active' | 'suspended';
export type OrderStatus = 'completed' | 'refunded';
export type LedgerTransactionType = 'sale' | 'refund' | 'payout';

export interface ProductPublicRecord {
  id: string;
  sku: string;
  title: string;
  description: string;
  priceCents: number;
  category: string;
  stock: number;
  imageUrls: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductAdminRecord extends ProductPublicRecord {
  costCents: number;
}

export interface ProductCostRecord {
  productId: string;
  costCents: number;
  updatedAt: string;
}

export interface UserRecord {
  uid: string;
  email: string;
  maskedEmail: string;
  displayName: string;
  photoURL: string | null;
  role: UserRole;
  status: UserStatus;
  orderCount: number;
  totalSpentCents: number;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

export interface MemberDirectoryRecord {
  uid: string;
  displayName: string;
  photoURL: string | null;
  maskedEmail: string;
  role: UserRole;
  status: UserStatus;
  orderCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItemSnapshot {
  productId: string;
  sku: string;
  title: string;
  imageUrl: string | null;
  quantity: number;
  unitPriceCents: number;
  unitCostCents: number;
  lineTotalCents: number;
  lineCostCents: number;
}

export interface ShippingAddress {
  fullName: string;
  line1: string;
  city: string;
  postalCode: string;
  country: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string;
  userEmail: string;
  userName: string;
  status: OrderStatus;
  items: OrderItemSnapshot[];
  subtotalCents: number;
  totalCents: number;
  totalCostCents: number;
  shippingAddress: ShippingAddress;
  notes: string;
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
  refundedAt?: string;
  refundReason?: string;
}

export interface LedgerTransactionRecord {
  id: string;
  type: LedgerTransactionType;
  amountCents: number;
  costCents: number;
  orderId?: string;
  orderNumber?: string;
  userId?: string;
  staffMemberId?: string;
  staffMemberName?: string;
  actorUid: string;
  actorEmail: string;
  note: string;
  createdAt: string;
}

export interface StaffMemberConfig {
  id: string;
  name: string;
  email: string;
  roleTitle: string;
  shareBps: number;
  color: string;
  active: boolean;
}

export interface StaffSharesConfig {
  id: string;
  members: StaffMemberConfig[];
  updatedAt: string;
  updatedBy: string;
}

export interface StaffMemberBreakdown {
  id: string;
  name: string;
  email: string;
  roleTitle: string;
  color: string;
  active: boolean;
  shareBps: number;
  sharePct: number;
  earnedCents: number;
  settledPayoutCents: number;
  pendingOwedCents: number;
}

export interface UnallocatedReserve {
  name: string;
  shareBps: number;
  sharePct: number;
  reservedCents: number;
}

export interface AnalyticsTimeSeriesPoint {
  date: string;
  label: string;
  salesCents: number;
  refundsCents: number;
  payoutsCents: number;
  netRevenueCents: number;
  orderCount: number;
}

export interface KpiDeltas {
  salesDeltaPct: number;
  netRevenueDeltaPct: number;
  ordersDeltaPct: number;
  aovDeltaPct: number;
}

export interface AnalyticsSummary {
  grossSalesCents: number;
  refundsCents: number;
  netRevenueCents: number;
  cogsCents: number;
  grossMarginCents: number;
  grossMarginPct: number;
  totalSettledPayoutsCents: number;
  totalPendingPayoutsCents: number;
  orderCount: number;
  refundedOrderCount: number;
  averageOrderValueCents: number;
  kpiDeltas: KpiDeltas;
  staffBreakdown: StaffMemberBreakdown[];
  unallocatedReserve: UnallocatedReserve;
  timeSeries: AnalyticsTimeSeriesPoint[];
}

export interface ApiSuccessEnvelope<T> {
  ok: true;
  data: T;
}

export interface ApiErrorEnvelope {
  ok: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId: string;
  };
}
