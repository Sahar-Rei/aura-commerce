import { useEffect, useState } from 'react';
import { Minus, Plus, ShoppingCart } from 'lucide-react';
import type { ProductItem } from '@/entities/product/types';
import { formatCurrency } from '@/shared/format';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Modal';
import { StockBadge } from './ProductCard';

interface ProductDetailModalProps {
  product: ProductItem | null;
  onClose: () => void;
  onAddToCart: (product: ProductItem, quantity: number) => void;
}

export function ProductDetailModal({ product, onClose, onAddToCart }: ProductDetailModalProps) {
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setSelectedImageIdx(0);
    setQuantity(1);
  }, [product?.id]);

  if (!product) return null;

  const activeImage = product.imageUrls[selectedImageIdx] ?? product.imageUrls[0];
  const outOfStock = product.stock <= 0;

  return (
    <Modal
      open={Boolean(product)}
      onClose={onClose}
      title={product.title}
      subtitle={`SKU ${product.sku} · ${product.category}`}
      maxWidthClass="max-w-2xl"
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="space-y-3">
          <div className="aspect-square overflow-hidden rounded-xl border border-white/10 bg-slate-950">
            <img
              src={activeImage}
              alt={product.title}
              className="h-full w-full object-cover"
            />
          </div>
          {product.imageUrls.length > 1 ? (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {product.imageUrls.map((url, idx) => (
                <button
                  key={`${url}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border cursor-pointer ${
                    idx === selectedImageIdx
                      ? 'border-indigo-400 ring-2 ring-indigo-400/30'
                      : 'border-white/10 opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="indigo">{product.category}</Badge>
              <StockBadge stock={product.stock} />
            </div>

            <div className="font-mono text-2xl font-bold text-white tabular-nums">
              {formatCurrency(product.priceCents)}
            </div>

            <p className="text-sm leading-relaxed text-slate-300">{product.description}</p>
          </div>

          <div className="space-y-4 border-t border-white/10 pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">Quantity</span>
              <div className="inline-flex items-center rounded-xl border border-white/10 bg-slate-950">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={outOfStock || quantity <= 1}
                  className="p-2 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-10 text-center font-mono text-sm text-white">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                  disabled={outOfStock || quantity >= product.stock}
                  className="p-2 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <Button
              size="lg"
              className="w-full"
              disabled={outOfStock}
              onClick={() => {
                onAddToCart(product, quantity);
                onClose();
              }}
            >
              <ShoppingCart className="h-4 w-4" />
              {outOfStock
                ? 'Currently Out of Stock'
                : `Add to Cart · ${formatCurrency(product.priceCents * quantity)}`}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
