import { TOTAL_BASIS_POINTS } from '@/shared/constants';
import type { Order } from '@/entities/order/types';
import type {
  AnalyticsSummary,
  AnalyticsTimeSeriesPoint,
  KpiDeltas,
  LedgerTransaction,
  StaffMemberBreakdown,
  StaffSharesConfig,
  UnallocatedReserve,
} from './types';

function computePctDelta(current: number, previous: number): number {
  if (previous === 0) {
    return current > 0 ? 100 : 0;
  }
  return Number((((current - previous) / Math.abs(previous)) * 100).toFixed(1));
}

function toDayKey(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  return parsed.toISOString().slice(0, 10);
}

function formatShortDate(dayKey: string): string {
  const date = new Date(`${dayKey}T00:00:00.000Z`);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function computeLiveStaffBreakdown(params: {
  netRevenueCents: number;
  ledgerTransactions: LedgerTransaction[];
  staffConfig: StaffSharesConfig;
}): {
  staffBreakdown: StaffMemberBreakdown[];
  unallocatedReserve: UnallocatedReserve;
  totalSettledPayoutsCents: number;
  totalPendingPayoutsCents: number;
} {
  const { netRevenueCents, ledgerTransactions, staffConfig } = params;
  const effectivePoolCents = Math.max(0, netRevenueCents);

  const settledByStaff = new Map<string, number>();
  let totalSettledPayoutsCents = 0;

  for (const tx of ledgerTransactions) {
    if (tx.type === 'payout' && tx.staffMemberId) {
      totalSettledPayoutsCents += tx.amountCents;
      settledByStaff.set(
        tx.staffMemberId,
        (settledByStaff.get(tx.staffMemberId) ?? 0) + tx.amountCents,
      );
    }
  }

  let allocatedBps = 0;
  let totalPendingPayoutsCents = 0;

  const staffBreakdown: StaffMemberBreakdown[] = staffConfig.members.map((member) => {
    const shareBps = member.active ? member.shareBps : 0;
    allocatedBps += shareBps;
    const earnedCents = Math.round((effectivePoolCents * shareBps) / TOTAL_BASIS_POINTS);
    const settledPayoutCents = settledByStaff.get(member.id) ?? 0;
    const pendingOwedCents = Math.max(0, earnedCents - settledPayoutCents);
    totalPendingPayoutsCents += pendingOwedCents;

    return {
      id: member.id,
      name: member.name,
      email: member.email,
      roleTitle: member.roleTitle,
      color: member.color,
      active: member.active,
      shareBps,
      sharePct: Number((shareBps / 100).toFixed(2)),
      earnedCents,
      settledPayoutCents,
      pendingOwedCents,
    };
  });

  const reserveBps = Math.max(0, TOTAL_BASIS_POINTS - allocatedBps);
  const totalEarnedByStaff = staffBreakdown.reduce((sum, item) => sum + item.earnedCents, 0);
  const reservedCents = Math.max(0, effectivePoolCents - totalEarnedByStaff);

  return {
    staffBreakdown,
    unallocatedReserve: {
      name: 'Unallocated / Store Reserve',
      shareBps: reserveBps,
      sharePct: Number((reserveBps / 100).toFixed(2)),
      reservedCents,
    },
    totalSettledPayoutsCents,
    totalPendingPayoutsCents,
  };
}

export function computeLiveKpiDeltas(
  ledgerTransactions: LedgerTransaction[],
  nowMs = Date.now(),
): KpiDeltas {
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const currentStart = nowMs - sevenDaysMs;
  const prevStart = nowMs - 2 * sevenDaysMs;

  let curSales = 0;
  let prevSales = 0;
  let curRefunds = 0;
  let prevRefunds = 0;
  let curOrders = 0;
  let prevOrders = 0;

  for (const tx of ledgerTransactions) {
    const ts = new Date(tx.createdAt).getTime();
    if (Number.isNaN(ts)) continue;
    if (ts >= currentStart) {
      if (tx.type === 'sale') {
        curSales += tx.amountCents;
        curOrders += 1;
      } else if (tx.type === 'refund') {
        curRefunds += tx.amountCents;
      }
    } else if (ts >= prevStart && ts < currentStart) {
      if (tx.type === 'sale') {
        prevSales += tx.amountCents;
        prevOrders += 1;
      } else if (tx.type === 'refund') {
        prevRefunds += tx.amountCents;
      }
    }
  }

  const curNet = curSales - curRefunds;
  const prevNet = prevSales - prevRefunds;
  const curAov = curOrders > 0 ? Math.round(curSales / curOrders) : 0;
  const prevAov = prevOrders > 0 ? Math.round(prevSales / prevOrders) : 0;

  return {
    salesDeltaPct: computePctDelta(curSales, prevSales),
    netRevenueDeltaPct: computePctDelta(curNet, prevNet),
    ordersDeltaPct: computePctDelta(curOrders, prevOrders),
    aovDeltaPct: computePctDelta(curAov, prevAov),
  };
}

export function computeLiveAnalyticsSummary(params: {
  orders: Order[];
  ledgerTransactions: LedgerTransaction[];
  staffConfig: StaffSharesConfig;
}): AnalyticsSummary {
  const { orders, ledgerTransactions, staffConfig } = params;

  let grossSalesCents = 0;
  let refundsCents = 0;
  let saleCostCents = 0;
  let refundCostCents = 0;

  const dailyBuckets = new Map<
    string,
    { salesCents: number; refundsCents: number; payoutsCents: number; orderCount: number }
  >();

  for (const tx of ledgerTransactions) {
    const dayKey = toDayKey(tx.createdAt);
    const bucket = dailyBuckets.get(dayKey) ?? {
      salesCents: 0,
      refundsCents: 0,
      payoutsCents: 0,
      orderCount: 0,
    };

    if (tx.type === 'sale') {
      grossSalesCents += tx.amountCents;
      saleCostCents += tx.costCents;
      bucket.salesCents += tx.amountCents;
      bucket.orderCount += 1;
    } else if (tx.type === 'refund') {
      refundsCents += tx.amountCents;
      refundCostCents += tx.costCents;
      bucket.refundsCents += tx.amountCents;
    } else if (tx.type === 'payout') {
      bucket.payoutsCents += tx.amountCents;
    }

    dailyBuckets.set(dayKey, bucket);
  }

  const netRevenueCents = grossSalesCents - refundsCents;
  const cogsCents = Math.max(0, saleCostCents - refundCostCents);
  const grossMarginCents = netRevenueCents - cogsCents;
  const grossMarginPct =
    netRevenueCents > 0 ? Number(((grossMarginCents / netRevenueCents) * 100).toFixed(1)) : 0;

  const orderCount = orders.length;
  const refundedOrderCount = orders.filter((o) => o.status === 'refunded').length;
  const averageOrderValueCents = orderCount > 0 ? Math.round(grossSalesCents / orderCount) : 0;

  const breakdown = computeLiveStaffBreakdown({
    netRevenueCents,
    ledgerTransactions,
    staffConfig,
  });

  const sortedDays = [...dailyBuckets.keys()].sort();
  const timeSeries: AnalyticsTimeSeriesPoint[] = sortedDays.map((date) => {
    const b = dailyBuckets.get(date)!;
    return {
      date,
      label: formatShortDate(date),
      salesCents: b.salesCents,
      refundsCents: b.refundsCents,
      payoutsCents: b.payoutsCents,
      netRevenueCents: b.salesCents - b.refundsCents,
      orderCount: b.orderCount,
    };
  });

  return {
    grossSalesCents,
    refundsCents,
    netRevenueCents,
    cogsCents,
    grossMarginCents,
    grossMarginPct,
    totalSettledPayoutsCents: breakdown.totalSettledPayoutsCents,
    totalPendingPayoutsCents: breakdown.totalPendingPayoutsCents,
    orderCount,
    refundedOrderCount,
    averageOrderValueCents,
    kpiDeltas: computeLiveKpiDeltas(ledgerTransactions),
    staffBreakdown: breakdown.staffBreakdown,
    unallocatedReserve: breakdown.unallocatedReserve,
    timeSeries,
  };
}
