import { useState } from 'react';
import { RotateCcw, Download } from 'lucide-react';
import type { Order } from '@/entities/order/types';
import type { LedgerTransaction } from '@/entities/staff-share/types';
import { downloadCsv } from '@/shared/csv';
import { formatCurrency, formatDateTime } from '@/shared/format';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/ToastContext';

interface AdminOrdersLedgerPageProps {
  orders: Order[];
  ledgerTransactions: LedgerTransaction[];
  onRefundOrder: (orderId: string, reason: string, restock: boolean) => Promise<Order>;
}

export function AdminOrdersLedgerPage({
  orders,
  ledgerTransactions,
  onRefundOrder,
}: AdminOrdersLedgerPageProps) {
  const { pushToast } = useToast();
  const [refundTarget, setRefundTarget] = useState<Order | null>(null);
  const [reason, setReason] = useState('Customer requested cancellation');
  const [restock, setRestock] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const handleConfirmRefund = async () => {
    if (!refundTarget) return;
    setSubmitting(true);
    try {
      await onRefundOrder(refundTarget.id, reason, restock);
      pushToast({
        tone: 'success',
        title: `Refunded ${refundTarget.orderNumber}`,
        description: restock ? 'Inventory has been restocked atomically.' : 'Refund recorded.',
      });
      setRefundTarget(null);
    } catch {
      // Rollback & error toast handled by hook
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Orders Table */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-white">All Customer Orders</h2>
            <p className="text-xs text-slate-400">
              Refunds execute atomically via Firestore transactions and restock inventory
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadCsv(
                `aura-orders-${new Date().toISOString().slice(0, 10)}.csv`,
                ['Order #', 'Customer', 'Email', 'Status', 'Total ($)', 'COGS ($)', 'Created At'],
                orders.map((o) => [
                  o.orderNumber,
                  o.userName,
                  o.userEmail,
                  o.status,
                  (o.totalCents / 100).toFixed(2),
                  (o.totalCostCents / 100).toFixed(2),
                  o.createdAt,
                ]),
              )
            }
          >
            <Download className="h-3.5 w-3.5" />
            Export Orders CSV
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 bg-slate-950/60 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">Order</th>
                <th className="px-5 py-3 font-medium">Customer</th>
                <th className="px-5 py-3 font-medium">Items</th>
                <th className="px-5 py-3 font-medium text-right">Total</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-white/[0.02]">
                  <td className="px-5 py-3.5">
                    <p className="font-mono text-xs font-semibold text-white">
                      {order.orderNumber}
                    </p>
                    <p className="text-[11px] text-slate-400">{formatDateTime(order.createdAt)}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <p className="text-slate-100">{order.userName}</p>
                    <p className="font-mono text-xs text-slate-400">{order.userEmail}</p>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-300">
                    {order.items.map((i) => `${i.title} ×${i.quantity}`).join(', ')}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-white tabular-nums">
                    {formatCurrency(order.totalCents)}
                  </td>
                  <td className="px-5 py-3.5">
                    {order.status === 'completed' ? (
                      <Badge tone="emerald">Completed</Badge>
                    ) : (
                      <Badge tone="rose">Refunded</Badge>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {order.status === 'completed' ? (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          setReason('Customer requested refund');
                          setRestock(true);
                          setRefundTarget(order);
                        }}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Refund
                      </Button>
                    ) : (
                      <span className="text-xs text-slate-500">Settled</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Full Revenue Ledger */}
      <Card className="overflow-hidden">
        <div className="border-b border-white/10 px-6 py-4">
          <h2 className="text-base font-semibold text-white">Immutable Financial Ledger</h2>
          <p className="text-xs text-slate-400">
            All sales, refunds, and staff payouts in chronological order
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-slate-950/60 uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">Time</th>
                <th className="px-5 py-3 font-medium">Type</th>
                <th className="px-5 py-3 font-medium text-right">Amount</th>
                <th className="px-5 py-3 font-medium text-right">COGS</th>
                <th className="px-5 py-3 font-medium">Reference / Note</th>
                <th className="px-5 py-3 font-medium">Actor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {ledgerTransactions.map((tx) => (
                <tr key={tx.id}>
                  <td className="px-5 py-3 text-slate-400">{formatDateTime(tx.createdAt)}</td>
                  <td className="px-5 py-3">
                    {tx.type === 'sale' && <Badge tone="emerald">Sale</Badge>}
                    {tx.type === 'refund' && <Badge tone="rose">Refund</Badge>}
                    {tx.type === 'payout' && <Badge tone="indigo">Payout</Badge>}
                  </td>
                  <td
                    className={`px-5 py-3 text-right font-mono tabular-nums ${
                      tx.type === 'sale' ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {tx.type === 'sale' ? '+' : '-'}
                    {formatCurrency(tx.amountCents)}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-slate-400 tabular-nums">
                    {formatCurrency(tx.costCents)}
                  </td>
                  <td className="px-5 py-3 text-slate-200">{tx.note}</td>
                  <td className="px-5 py-3 font-mono text-slate-400">{tx.actorEmail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={Boolean(refundTarget)}
        onClose={() => setRefundTarget(null)}
        title={`Refund ${refundTarget?.orderNumber ?? ''}`}
        subtitle="Creates a refund ledger event and updates staff commission pools"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Refund Reason</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <label className="inline-flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={restock}
              onChange={(e) => setRestock(e.target.checked)}
            />
            Restock returned items back into inventory
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setRefundTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={submitting} onClick={() => void handleConfirmRefund()}>
              Confirm Refund ({formatCurrency(refundTarget?.totalCents ?? 0)})
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
