import { useMemo, useState } from 'react';
import { Archive, Edit3, Plus, Search } from 'lucide-react';
import type { ProductAdmin, ProductItem, ProductUpsertPayload } from '@/entities/product/types';
import { formatCurrency } from '@/shared/format';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { useToast } from '@/shared/ui/ToastContext';
import { ProductFormModal } from './ProductFormModal';

interface AdminProductsPageProps {
  products: ProductItem[];
  loading: boolean;
  onCreateProduct: (payload: ProductUpsertPayload) => Promise<ProductAdmin>;
  onUpdateProduct: (id: string, payload: Partial<ProductUpsertPayload>) => Promise<ProductAdmin>;
  onArchiveProduct: (id: string) => Promise<void>;
}

export function AdminProductsPage({
  products,
  loading,
  onCreateProduct,
  onUpdateProduct,
  onArchiveProduct,
}: AdminProductsPageProps) {
  const { pushToast } = useToast();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q),
    );
  }, [products, search]);

  const handleSave = async (payload: ProductUpsertPayload, existingId?: string) => {
    if (existingId) {
      await onUpdateProduct(existingId, payload);
      pushToast({
        tone: 'success',
        title: 'Product updated',
        description: `${payload.title} synced across storefront.`,
      });
    } else {
      await onCreateProduct(payload);
      pushToast({
        tone: 'success',
        title: 'Product created',
        description: `${payload.title} is now live in the catalog.`,
      });
    }
  };

  const handleArchive = async (product: ProductItem) => {
    try {
      await onArchiveProduct(product.id);
      pushToast({
        tone: 'info',
        title: 'Product archived',
        description: `${product.title} hidden from public storefront.`,
      });
    } catch {
      // Rollback & error toast handled by hook
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by SKU or title…"
            className="h-10 w-full rounded-xl border border-white/10 bg-slate-900 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
        </div>

        <Button
          onClick={() => {
            setEditingProduct(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Product
        </Button>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">Loading catalog…</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 bg-slate-950/60 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Product</th>
                  <th className="px-5 py-3.5 font-medium">Category</th>
                  <th className="px-5 py-3.5 font-medium text-right">Price</th>
                  <th className="px-5 py-3.5 font-medium text-right">COGS</th>
                  <th className="px-5 py-3.5 font-medium text-right">Margin</th>
                  <th className="px-5 py-3.5 font-medium text-right">Stock</th>
                  <th className="px-5 py-3.5 font-medium">Status</th>
                  <th className="px-5 py-3.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map((product) => {
                  const costCents = product.costCents ?? 0;
                  const marginPct =
                    product.priceCents > 0
                      ? ((product.priceCents - costCents) / product.priceCents) * 100
                      : 0;

                  return (
                    <tr key={product.id} className="hover:bg-white/[0.02]">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <img
                            src={product.imageUrls[0]}
                            alt={product.title}
                            className="h-10 w-10 rounded-lg object-cover border border-white/10 bg-slate-800"
                          />
                          <div>
                            <p className="font-medium text-white">{product.title}</p>
                            <p className="font-mono text-xs text-slate-400">{product.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-300">{product.category}</td>
                      <td className="px-5 py-3.5 text-right font-mono text-white tabular-nums">
                        {formatCurrency(product.priceCents)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-slate-400 tabular-nums">
                        {formatCurrency(costCents)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-emerald-300 tabular-nums">
                        {marginPct.toFixed(1)}%
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-slate-200 tabular-nums">
                        {product.stock}
                      </td>
                      <td className="px-5 py-3.5">
                        {product.active ? (
                          <Badge tone="emerald">Active</Badge>
                        ) : (
                          <Badge tone="neutral">Archived</Badge>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingProduct(product);
                              setModalOpen(true);
                            }}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                          {product.active ? (
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => void handleArchive(product)}
                            >
                              <Archive className="h-3.5 w-3.5" />
                              Archive
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ProductFormModal
        open={modalOpen}
        editingProduct={editingProduct}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSave}
      />
    </div>
  );
}
