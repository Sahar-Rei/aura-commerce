import { useState, type FormEvent } from 'react';
import { CheckCircle2, Lock, ShieldCheck, LogIn } from 'lucide-react';
import { CheckoutFormSchema } from '@/entities/order/schema';
import type { Order } from '@/entities/order/types';
import type { ProductItem } from '@/entities/product/types';
import { useAuth } from '@/features/auth/AuthContext';
import { ApiClientError, apiRequest, createIdempotencyKey } from '@/shared/apiClient';
import { formatCurrency } from '@/shared/format';
import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/ToastContext';
import { useCart } from './CartContext';

interface CheckoutModalProps {
  open: boolean;
  onClose: () => void;
  products: ProductItem[];
}

export function CheckoutModal({ open, onClose, products }: CheckoutModalProps) {
  const { firebaseUser, profile, signInWithGoogle } = useAuth();
  const { hydrateItems, clearCart } = useCart();
  const { pushToast } = useToast();

  const [fullName, setFullName] = useState(profile?.displayName ?? '');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('United States');
  const [notes, setNotes] = useState('');

  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    createIdempotencyKey('checkout'),
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  const { lines, subtotalCents, hasStockIssues } = hydrateItems(products);

  const handleClose = () => {
    setCompletedOrder(null);
    setErrorMsg(null);
    setIdempotencyKey(createIdempotencyKey('checkout'));
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsed = CheckoutFormSchema.safeParse({
      fullName: fullName || profile?.displayName || '',
      line1,
      city,
      postalCode,
      country,
      notes,
    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setErrorMsg(firstIssue?.message ?? 'Please check your shipping information');
      return;
    }

    if (lines.length === 0) {
      setErrorMsg('Your cart is empty.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ order: Order; idempotentReplay: boolean }>('/orders', {
        method: 'POST',
        idempotencyKey,
        body: {
          items: lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
          shippingAddress: {
            fullName: parsed.data.fullName,
            line1: parsed.data.line1,
            city: parsed.data.city,
            postalCode: parsed.data.postalCode,
            country: parsed.data.country,
          },
          notes: parsed.data.notes,
        },
      });

      clearCart();
      setCompletedOrder(res.order);
      setIdempotencyKey(createIdempotencyKey('checkout'));
      pushToast({
        tone: 'success',
        title: `Order ${res.order.orderNumber} confirmed`,
        description: `Charged ${formatCurrency(res.order.totalCents)} and updated inventory.`,
      });
    } catch (err) {
      const message =
        err instanceof ApiClientError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Checkout failed';
      setErrorMsg(message);
      pushToast({
        tone: 'error',
        title: 'Checkout failed',
        description: message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={completedOrder ? 'Order Confirmed' : 'Atomic Checkout'}
      subtitle={
        completedOrder
          ? 'Receipt recorded in Firestore ledger'
          : 'Prices and stock are verified atomically server-side'
      }
      maxWidthClass="max-w-xl"
    >
      {completedOrder ? (
        <div className="space-y-5">
          <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
            <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-400" />
            <div>
              <p className="text-sm font-semibold text-white">
                Thank you! Order <span className="font-mono">{completedOrder.orderNumber}</span> is complete.
              </p>
              <p className="text-xs text-emerald-200/80">
                Total charged: {formatCurrency(completedOrder.totalCents)}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-slate-950/50 p-4 space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Items</p>
            {completedOrder.items.map((item) => (
              <div key={item.productId} className="flex justify-between text-sm">
                <span className="text-slate-200">
                  {item.title} × {item.quantity}
                </span>
                <span className="font-mono text-slate-100 tabular-nums">
                  {formatCurrency(item.lineTotalCents)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <Button onClick={handleClose}>Back to Storefront</Button>
          </div>
        </div>
      ) : !firebaseUser ? (
        <div className="py-6 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-400 border border-indigo-500/25">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-white">Sign in with Google to Checkout</h3>
            <p className="mt-1 text-sm text-slate-400">
              Your cart is preserved. Authenticate to place your order and track fulfillment.
            </p>
          </div>
          <Button onClick={() => void signInWithGoogle()}>
            <LogIn className="h-4 w-4" />
            Sign in with Google
          </Button>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Order Summary ({lines.length} SKU{lines.length === 1 ? '' : 's'})</span>
              <span className="font-mono text-[11px] text-indigo-300">
                Key: {idempotencyKey.slice(0, 18)}…
              </span>
            </div>
            {lines.map((line) => (
              <div key={line.product.id} className="flex justify-between text-sm">
                <span className="text-slate-200 truncate pr-4">
                  {line.product.title} × {line.quantity}
                </span>
                <span className="font-mono text-white tabular-nums">
                  {formatCurrency(line.lineTotalCents)}
                </span>
              </div>
            ))}
            <div className="border-t border-white/10 pt-2 flex justify-between font-semibold">
              <span className="text-slate-300">Total</span>
              <span className="font-mono text-white tabular-nums">
                {formatCurrency(subtotalCents)}
              </span>
            </div>
          </div>

          {errorMsg ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {errorMsg}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={profile?.displayName ?? 'Alex Mercer'}
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1">Street Address</label>
              <input
                type="text"
                required
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                placeholder="450 Mission St, Suite 400"
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">City</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="San Francisco"
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Postal Code</label>
              <input
                type="text"
                required
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="94105"
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1">Country</label>
              <input
                type="text"
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Delivery Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Leave with front desk"
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Atomic stock lock + idempotent
            </span>
            <Button type="submit" loading={submitting} disabled={hasStockIssues || lines.length === 0}>
              Complete Order · {formatCurrency(subtotalCents)}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
