import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, Sparkles, Package } from 'lucide-react';
import type { ProductItem } from '@/entities/product/types';
import { useCart } from '@/features/cart-checkout/CartContext';
import { Badge } from '@/shared/ui/Badge';
import { Card } from '@/shared/ui/Card';
import { useToast } from '@/shared/ui/ToastContext';
import { ProductCard } from './ProductCard';
import { ProductDetailModal } from './ProductDetailModal';

type SortOption = 'newest' | 'price-asc' | 'price-desc' | 'stock-desc';

interface StorefrontPageProps {
  products: ProductItem[];
  loading: boolean;
}

export function StorefrontPage({ products, loading }: StorefrontPageProps) {
  const { addItem, setDrawerOpen } = useCart();
  const { pushToast } = useToast();

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);

  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

  const categories = useMemo(() => {
    const unique = new Set(activeProducts.map((p) => p.category));
    return ['All', ...Array.from(unique).sort()];
  }, [activeProducts]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = activeProducts.filter((product) => {
      if (category !== 'All' && product.category !== category) {
        return false;
      }
      if (!q) return true;
      return (
        product.title.toLowerCase().includes(q) ||
        product.sku.toLowerCase().includes(q) ||
        product.description.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    switch (sortBy) {
      case 'price-asc':
        sorted.sort((a, b) => a.priceCents - b.priceCents);
        break;
      case 'price-desc':
        sorted.sort((a, b) => b.priceCents - a.priceCents);
        break;
      case 'stock-desc':
        sorted.sort((a, b) => b.stock - a.stock);
        break;
      case 'newest':
      default:
        sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        break;
    }
    return sorted;
  }, [activeProducts, category, search, sortBy]);

  const handleAddToCart = (product: ProductItem, quantity = 1) => {
    addItem(product.id, quantity);
    pushToast({
      tone: 'success',
      title: `Added ${product.title}`,
      description: `${quantity} × added to your cart.`,
    });
    setDrawerOpen(true);
  };

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/60 p-6 sm:p-10">
        <div className="relative z-10 max-w-2xl space-y-3">
          <Badge tone="indigo">
            <Sparkles className="h-3 w-3" />
            Real-Time Firestore Catalog
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Precision Studio Hardware &amp; Desk Architecture
          </h1>
          <p className="text-sm text-slate-300 sm:text-base">
            Curated mechanical keyboards, reference monitors, acoustic gear, and modular desk
            instruments. Stock levels and catalog updates stream live via Firestore.
          </p>
        </div>
        <div className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full bg-indigo-500/15 blur-3xl" />
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products, SKU, or specs…"
              className="h-10 w-full rounded-xl border border-white/10 bg-slate-900 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-4 w-4 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort products"
              className="h-10 rounded-xl border border-white/10 bg-slate-900 px-3 text-sm text-slate-200 focus:border-indigo-400 focus:outline-none cursor-pointer"
            >
              <option value="newest">Sort: Newest</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="stock-desc">Availability: Highest Stock</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-200'
                    : 'border-white/10 bg-slate-900/60 text-slate-400 hover:border-white/20 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <Card key={idx} className="h-80 animate-pulse bg-slate-900/40" >
              <div className="h-full w-full" />
            </Card>
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <Card className="p-12 text-center">
          <Package className="mx-auto h-10 w-10 text-slate-500" />
          <h3 className="mt-3 text-base font-semibold text-white">No matching products</h3>
          <p className="mt-1 text-sm text-slate-400">
            Try clearing your search query or switching category filters.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onSelect={setSelectedProduct}
              onAddToCart={(p) => handleAddToCart(p, 1)}
            />
          ))}
        </div>
      )}

      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
      />
    </div>
  );
}
