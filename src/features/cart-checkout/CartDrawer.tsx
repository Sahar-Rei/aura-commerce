import { useEffect } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X, AlertTriangle, ArrowRight } from 'lucide-react';
import type { ProductItem } from '@/entities/product/types';
import { formatCurrency } from '@/shared/format';
import { Button } from '@/shared/ui/Button';
import { useCart } from './CartContext';

interface CartDrawerProps {
  products: ProductItem[];
  onProceedToCheckout: () => void;
}

export function CartDrawer({ products, onProceedToCheckout }: CartDrawerProps) {
  const { drawerOpen, setDrawerOpen, hydrateItems, setItemQuantity, removeItem } = useCart();

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, setDrawerOpen]);

  if (!drawerOpen) return null;

  const { lines, subtotalCents, hasStockIssues } = hydrateItems(products);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping cart">
      <div
        className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
        onClick={() => setDrawerOpen(false)}
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-indigo-400" />
            <h2 className="text-base font-semibold text-white">Your Cart</h2>
            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs font-mono text-slate-300">
              {lines.reduce((s, l) => s + l.quantity, 0)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white cursor-pointer"
            aria-label="Close cart"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {lines.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-800/80 text-slate-400 border border-white/10">
                <ShoppingBag className="h-6 w-6" />
              </div>
              <p className="mt-4 text-sm font-medium text-slate-200">Your cart is empty</p>
              <p className="mt-1 text-xs text-slate-400">
                Browse the catalog to add precision gear to your order.
              </p>
            </div>
          ) : (
            <ul className="space-y-4">
              {lines.map(({ product, quantity, lineTotalCents, exceedsStock }) => (
                <li
                  key={product.id}
                  className="flex gap-3.5 rounded-xl border border-white/10 bg-slate-950/50 p-3"
                >
                  <img
                    src={product.imageUrls[0]}
                    alt={product.title}
                    className="h-18 w-18 shrink-0 rounded-lg object-cover bg-slate-800 border border-white/5"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">{product.title}</p>
                        <p className="font-mono text-[11px] text-slate-400">{product.sku}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(product.id)}
                        className="rounded p-1 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400 cursor-pointer"
                        aria-label={`Remove ${product.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {exceedsStock ? (
                      <p className="mt-1.5 flex items-center gap-1 text-xs text-rose-400">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        Only {product.stock} in stock
                      </p>
                    ) : null}

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-lg border border-white/10 bg-slate-900">
                        <button
                          type="button"
                          onClick={() => setItemQuantity(product.id, quantity - 1)}
                          className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-8 text-center font-mono text-xs text-white">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => setItemQuantity(product.id, quantity + 1)}
                          disabled={quantity >= product.stock}
                          className="p-1.5 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="font-mono text-sm font-semibold text-white tabular-nums">
                        {formatCurrency(lineTotalCents)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {lines.length > 0 ? (
          <div className="border-t border-white/10 bg-slate-950/60 p-6 space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-400">Subtotal</span>
              <span className="font-mono text-lg font-semibold text-white tabular-nums">
                {formatCurrency(subtotalCents)}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Inventory is atomically reserved upon checkout via idempotent Firestore transactions.
            </p>
            <Button
              className="w-full"
              size="lg"
              disabled={hasStockIssues}
              onClick={() => {
                setDrawerOpen(false);
                onProceedToCheckout();
              }}
            >
              Proceed to Checkout
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
