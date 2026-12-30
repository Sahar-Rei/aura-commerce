export type LedgerTransactionType = 'sale' | 'refund' | 'payout';

export interface LedgerTransaction {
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
