import { Receipt, PackageCheck, RotateCcw, MapPin } from 'lucide-react';
import type { Order } from '@/entities/order/types';
import { formatCurrency, formatDateTime } from '@/shared/format';
import { Badge } from '@/shared/ui/Badge';
import { Card } from '@/shared/ui/Card';

interface OrdersPageProps {
  orders: Order[];
  loading: boolean;
}

export function OrdersPage({ orders, loading }: OrdersPageProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Order History</h1>
        <p className="mt-1 text-sm text-slate-400">
          Real-time receipts and fulfillment status synced directly from Firestore.
        </p>
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Card key={idx} className="h-36 animate-pulse bg-slate-900/40">
              <div className="h-full" />
            </Card>
          ))}
        </div>
      ) : orders.length === 0 ? (
        <Card className="p-12 text-center">
          <Receipt className="mx-auto h-10 w-10 text-slate-500" />
          <h3 className="mt-3 text-base font-semibold text-white">No orders yet</h3>
          <p className="mt-1 text-sm text-slate-400">
            Completed checkouts will appear here immediately with itemized receipts.
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <Card key={order.id} className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-sm font-semibold text-white">
                      {order.orderNumber}
                    </span>
                    {order.status === 'completed' ? (
                      <Badge tone="emerald">
                        <PackageCheck className="h-3 w-3" />
                        Completed
                      </Badge>
                    ) : (
                      <Badge tone="rose">
                        <RotateCcw className="h-3 w-3" />
                        Refunded
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">{formatDateTime(order.createdAt)}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-400">Total</p>
                  <p className="font-mono text-lg font-bold text-white tabular-nums">
                    {formatCurrency(order.totalCents)}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                {order.items.map((item) => (
                  <div
                    key={item.productId}
                    className="flex items-center justify-between text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="h-10 w-10 rounded-lg object-cover border border-white/10 bg-slate-800"
                        />
                      ) : null}
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-100">{item.title}</p>
                        <p className="font-mono text-xs text-slate-400">
                          {item.sku} · {item.quantity} × {formatCurrency(item.unitPriceCents)}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-sm text-slate-200 tabular-nums">
                      {formatCurrency(item.lineTotalCents)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-500" />
                  {order.shippingAddress.fullName}, {order.shippingAddress.line1},{' '}
                  {order.shippingAddress.city}, {order.shippingAddress.country}
                </span>
                {order.refundReason ? (
                  <span className="text-rose-300">Refund note: {order.refundReason}</span>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
