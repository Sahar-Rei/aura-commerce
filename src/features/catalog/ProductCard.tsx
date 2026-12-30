import { ShoppingCart, PackageCheck, AlertCircle, PackageX } from 'lucide-react';
import type { ProductItem } from '@/entities/product/types';
import { formatCurrency } from '@/shared/format';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';

interface ProductCardProps {
  product: ProductItem;
  onSelect: (product: ProductItem) => void;
  onAddToCart: (product: ProductItem) => void;
}

export function StockBadge({ stock }: { stock: number }) {
  if (stock <= 0) {
    return (
      <Badge tone="rose">
        <PackageX className="h-3 w-3" />
        Out of Stock
      </Badge>
    );
  }
  if (stock <= 5) {
    return (
      <Badge tone="amber">
        <AlertCircle className="h-3 w-3" />
        Low Stock · {stock}
      </Badge>
    );
  }
  return (
    <Badge tone="emerald">
      <PackageCheck className="h-3 w-3" />
      In Stock · {stock}
    </Badge>
  );
}

export function ProductCard({ product, onSelect, onAddToCart }: ProductCardProps) {
  const outOfStock = product.stock <= 0;

  return (
    <Card className="group flex flex-col overflow-hidden transition-all duration-200 hover:border-indigo-400/40 hover:bg-slate-900">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-slate-950 text-left cursor-pointer"
      >
        <img
          src={product.imageUrls[0]}
          alt={product.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
        <div className="absolute left-3 top-3">
          <Badge tone="neutral" className="bg-slate-950/80 backdrop-blur-sm">
            {product.category}
          </Badge>
        </div>
        <div className="absolute bottom-3 left-3">
          <StockBadge stock={product.stock} />
        </div>
      </button>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelect(product)}
            className="text-left cursor-pointer"
          >
            <h3 className="text-sm font-semibold text-white group-hover:text-indigo-300 transition-colors line-clamp-1">
              {product.title}
            </h3>
            <p className="mt-0.5 font-mono text-[11px] text-slate-500">{product.sku}</p>
          </button>
          <span className="font-mono text-sm font-semibold text-white tabular-nums shrink-0">
            {formatCurrency(product.priceCents)}
          </span>
        </div>

        <p className="mt-2 text-xs text-slate-400 line-clamp-2 flex-1">{product.description}</p>

        <div className="mt-4 flex items-center gap-2 pt-2 border-t border-white/5">
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => onSelect(product)}
          >
            Details
          </Button>
          <Button
            size="sm"
            className="flex-1"
            disabled={outOfStock}
            onClick={() => onAddToCart(product)}
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            {outOfStock ? 'Sold Out' : 'Add'}
          </Button>
        </div>
      </div>
    </Card>
  );
}
