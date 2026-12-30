import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  DollarSign,
  TrendingUp,
  Users,
  Wallet,
  ShoppingBag,
} from 'lucide-react';
import type { AnalyticsSummary, LedgerTransaction } from '@/entities/staff-share/types';
import { downloadCsv } from '@/shared/csv';
import { formatCurrency, formatPct } from '@/shared/format';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';

interface AdminOverviewPageProps {
  summary: AnalyticsSummary;
  ledgerTransactions: LedgerTransaction[];
  loading: boolean;
}

function DeltaPill({ value }: { value: number }) {
  const positive = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-[11px] font-medium ${
        positive ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
      }`}
    >
      {positive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {formatPct(value)} 7d
    </span>
  );
}

export function AdminOverviewPage({
  summary,
  ledgerTransactions,
  loading,
}: AdminOverviewPageProps) {
  const pieData = [
    ...summary.staffBreakdown
      .filter((m) => m.active && m.shareBps > 0)
      .map((m) => ({
        name: m.name,
        value: m.sharePct,
        amountCents: m.earnedCents,
        color: m.color,
      })),
    ...(summary.unallocatedReserve.shareBps > 0
      ? [
          {
            name: summary.unallocatedReserve.name,
            value: summary.unallocatedReserve.sharePct,
            amountCents: summary.unallocatedReserve.reservedCents,
            color: '#475569',
          },
        ]
      : []),
  ];

  const barData = summary.staffBreakdown.map((m) => ({
    name: m.name,
    sharePct: m.sharePct,
    earnedDollars: Number((m.earnedCents / 100).toFixed(2)),
    settledDollars: Number((m.settledPayoutCents / 100).toFixed(2)),
    pendingDollars: Number((m.pendingOwedCents / 100).toFixed(2)),
    color: m.color,
  }));

  const chartSeries = summary.timeSeries.map((pt) => ({
    ...pt,
    salesDollars: Number((pt.salesCents / 100).toFixed(2)),
    refundsDollars: Number((pt.refundsCents / 100).toFixed(2)),
    payoutsDollars: Number((pt.payoutsCents / 100).toFixed(2)),
    netDollars: Number((pt.netRevenueCents / 100).toFixed(2)),
  }));

  const handleExportTimeSeriesCsv = () => {
    downloadCsv(
      `aura-analytics-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Date', 'Gross Sales ($)', 'Refunds ($)', 'Net Revenue ($)', 'Staff Payouts ($)', 'Orders'],
      summary.timeSeries.map((row) => [
        row.date,
        (row.salesCents / 100).toFixed(2),
        (row.refundsCents / 100).toFixed(2),
        (row.netRevenueCents / 100).toFixed(2),
        (row.payoutsCents / 100).toFixed(2),
        row.orderCount,
      ]),
    );
  };

  const handleExportLedgerCsv = () => {
    downloadCsv(
      `aura-ledger-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Transaction ID', 'Type', 'Amount ($)', 'COGS ($)', 'Order #', 'Staff Member', 'Actor', 'Timestamp', 'Note'],
      ledgerTransactions.map((tx) => [
        tx.id,
        tx.type,
        (tx.amountCents / 100).toFixed(2),
        (tx.costCents / 100).toFixed(2),
        tx.orderNumber ?? '',
        tx.staffMemberName ?? '',
        tx.actorEmail,
        tx.createdAt,
        tx.note,
      ]),
    );
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Card key={i} className="h-28 animate-pulse bg-slate-900/40">
            <div className="h-full" />
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Badge tone="emerald">Live Ledger Sync</Badge>
          <span className="text-xs text-slate-400">
            {summary.orderCount} total orders · {summary.refundedOrderCount} refunded
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleExportTimeSeriesCsv}>
            <Download className="h-3.5 w-3.5" />
            Export Analytics CSV
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportLedgerCsv}>
            <Download className="h-3.5 w-3.5" />
            Export Ledger CSV
          </Button>
        </div>
      </div>

      {/* Revenue & Margin KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Gross Sales</span>
            <DollarSign className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
            {formatCurrency(summary.grossSalesCents)}
          </p>
          <div className="mt-2 flex items-center justify-between">
            <DeltaPill value={summary.kpiDeltas.salesDeltaPct} />
            <span className="text-[11px] text-slate-500">
              Refunds: {formatCurrency(summary.refundsCents)}
            </span>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Net Revenue</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
            {formatCurrency(summary.netRevenueCents)}
          </p>
          <div className="mt-2 flex items-center justify-between">
            <DeltaPill value={summary.kpiDeltas.netRevenueDeltaPct} />
            <span className="text-[11px] text-slate-500">Commission base</span>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>COGS &amp; Gross Margin</span>
            <ShoppingBag className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
            {formatCurrency(summary.grossMarginCents)}
          </p>
          <div className="mt-2 flex items-center justify-between text-[11px]">
            <Badge tone="emerald">{summary.grossMarginPct.toFixed(1)}% margin</Badge>
            <span className="font-mono text-slate-400">
              COGS {formatCurrency(summary.cogsCents)}
            </span>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Staff Payouts</span>
            <Wallet className="h-4 w-4 text-violet-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
            {formatCurrency(summary.totalSettledPayoutsCents)}
          </p>
          <div className="mt-2 flex items-center justify-between text-[11px]">
            <span className="text-amber-300 font-mono">
              Pending: {formatCurrency(summary.totalPendingPayoutsCents)}
            </span>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Avg Order Value</span>
            <Users className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
            {formatCurrency(summary.averageOrderValueCents)}
          </p>
          <div className="mt-2 flex items-center justify-between">
            <DeltaPill value={summary.kpiDeltas.aovDeltaPct} />
            <span className="text-[11px] text-slate-500">
              Orders: {formatPct(summary.kpiDeltas.ordersDeltaPct)}
            </span>
          </div>
        </Card>
      </div>

      {/* Time-Series Chart: Live Sales vs Refunds / Payouts */}
      <Card className="p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">
              Live Sales vs. Refunds &amp; Staff Payouts
            </h2>
            <p className="text-xs text-slate-400">
              Daily ledger cashflow aggregated from atomic Firestore transactions
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-indigo-400" /> Sales
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" /> Refunds
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Payouts
            </span>
          </div>
        </div>

        <div className="h-72 w-full">
          {chartSeries.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-500">
              No ledger activity recorded yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartSeries} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#818cf8" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#818cf8" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradRefunds" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#fb7185" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#fb7185" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradPayouts" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#34d399" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#34d399" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis
                  dataKey="label"
                  stroke="#94a3b8"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: number) => `$${v}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                  formatter={(value: number, name: string) => [`$${value.toFixed(2)}`, name]}
                />
                <Area
                  type="monotone"
                  dataKey="salesDollars"
                  name="Gross Sales"
                  stroke="#818cf8"
                  strokeWidth={2}
                  fill="url(#gradSales)"
                />
                <Area
                  type="monotone"
                  dataKey="refundsDollars"
                  name="Refunds"
                  stroke="#fb7185"
                  strokeWidth={2}
                  fill="url(#gradRefunds)"
                />
                <Area
                  type="monotone"
                  dataKey="payoutsDollars"
                  name="Staff Payouts"
                  stroke="#34d399"
                  strokeWidth={2}
                  fill="url(#gradPayouts)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      {/* Staff Share Breakdown: Donut + Horizontal Bar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-white">Staff Share Allocation (Donut)</h2>
            <p className="text-xs text-slate-400">
              Percentage split across active staff members &amp; Unallocated Store Reserve
            </p>
          </div>
          <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
            <div className="h-64 w-full">
              {pieData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-500">
                  No staff shares configured
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={3}
                    >
                      {pieData.map((entry, idx) => (
                        <Cell key={`${entry.name}-${idx}`} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#f8fafc',
                      }}
                      formatter={(value: number, _name: string, props: { payload?: { amountCents?: number } }) => [
                        `${value.toFixed(2)}% (${formatCurrency(props.payload?.amountCents ?? 0)})`,
                        'Allocation',
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="space-y-2.5">
              {pieData.map((slice) => (
                <div
                  key={slice.name}
                  className="flex items-center justify-between rounded-xl border border-white/5 bg-slate-950/50 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="truncate text-slate-200">{slice.name}</span>
                  </div>
                  <div className="text-right font-mono shrink-0 ml-2">
                    <span className="text-white">{slice.value.toFixed(1)}%</span>
                    <span className="ml-2 text-slate-400">
                      {formatCurrency(slice.amountCents)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-white">
              Staff Commission Earned vs. Settled
            </h2>
            <p className="text-xs text-slate-400">
              Deterministic earnings vs. settled payouts from the transaction ledger
            </p>
          </div>
          <div className="h-64 w-full">
            {barData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-500">
                Add staff members to visualize payouts.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={barData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis
                    type="number"
                    stroke="#94a3b8"
                    fontSize={12}
                    tickFormatter={(v: number) => `$${v}`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={100}
                    stroke="#cbd5e1"
                    fontSize={12}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                    formatter={(value: number, name: string) => [`$${value.toFixed(2)}`, name]}
                  />
                  <Bar dataKey="settledDollars" name="Settled Payouts" stackId="a" fill="#34d399" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="pendingDollars" name="Pending Owed" stackId="a" fill="#f59e0b" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
