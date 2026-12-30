import { useEffect, useState, type FormEvent } from 'react';
import { ProductFormSchema } from '@/entities/product/schema';
import type { ProductItem, ProductUpsertPayload } from '@/entities/product/types';
import { PRODUCT_CATEGORIES } from '@/shared/constants';
import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Modal';

interface ProductFormModalProps {
  open: boolean;
  editingProduct: ProductItem | null;
  onClose: () => void;
  onSubmit: (payload: ProductUpsertPayload, existingId?: string) => Promise<void>;
}

export function ProductFormModal({
  open,
  editingProduct,
  onClose,
  onSubmit,
}: ProductFormModalProps) {
  const [sku, setSku] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priceDollars, setPriceDollars] = useState('149.00');
  const [costDollars, setCostDollars] = useState('68.00');
  const [category, setCategory] = useState<string>(PRODUCT_CATEGORIES[0]);
  const [stock, setStock] = useState('25');
  const [imageUrlsText, setImageUrlsText] = useState('');
  const [active, setActive] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (editingProduct) {
      setSku(editingProduct.sku);
      setTitle(editingProduct.title);
      setDescription(editingProduct.description);
      setPriceDollars((editingProduct.priceCents / 100).toFixed(2));
      setCostDollars(((editingProduct.costCents ?? 0) / 100).toFixed(2));
      setCategory(editingProduct.category);
      setStock(String(editingProduct.stock));
      setImageUrlsText(editingProduct.imageUrls.join('\n'));
      setActive(editingProduct.active);
    } else {
      setSku('');
      setTitle('');
      setDescription('');
      setPriceDollars('149.00');
      setCostDollars('68.00');
      setCategory(PRODUCT_CATEGORIES[0]);
      setStock('25');
      setImageUrlsText(
        'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80',
      );
      setActive(true);
    }
  }, [editingProduct, open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsed = ProductFormSchema.safeParse({
      sku,
      title,
      description,
      priceDollars: Number(priceDollars),
      costDollars: Number(costDollars),
      category,
      stock: Number(stock),
      imageUrlsText,
      active,
    });

    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? 'Invalid product fields');
      return;
    }

    const imageUrls = parsed.data.imageUrlsText
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (imageUrls.length === 0) {
      setErrorMsg('Provide at least one valid image URL');
      return;
    }

    const payload: ProductUpsertPayload = {
      sku: parsed.data.sku,
      title: parsed.data.title,
      description: parsed.data.description,
      priceCents: Math.round(parsed.data.priceDollars * 100),
      costCents: Math.round(parsed.data.costDollars * 100),
      category: parsed.data.category,
      stock: parsed.data.stock,
      imageUrls,
      active: parsed.data.active,
    };

    setSubmitting(true);
    try {
      await onSubmit(payload, editingProduct?.id);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save product');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingProduct ? `Edit ${editingProduct.sku}` : 'Add New Product'}
      subtitle="Persists through Cloud Functions API and updates storefront in real time"
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {errorMsg ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
            {errorMsg}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">SKU</label>
            <input
              type="text"
              required
              value={sku}
              onChange={(e) => setSku(e.target.value.toUpperCase())}
              placeholder="AUR-KBD-01"
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2 font-mono text-sm text-white focus:border-indigo-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
            >
              {PRODUCT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-300 mb-1">Product Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Monolith 75% CNC Keyboard"
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Price (USD)</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={priceDollars}
              onChange={(e) => setPriceDollars(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2 font-mono text-sm text-white focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Cost / COGS (USD)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={costDollars}
              onChange={(e) => setCostDollars(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2 font-mono text-sm text-white focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Stock Quantity</label>
            <input
              type="number"
              min="0"
              step="1"
              required
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2 font-mono text-sm text-white focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <div className="flex items-end pb-1">
            <label className="inline-flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="h-4 w-4 rounded border-white/20 bg-slate-950 text-indigo-500"
              />
              Active on Storefront
            </label>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-300 mb-1">Description</label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Gasket-mounted anodized aluminum chassis with acoustic dampening…"
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Image URLs (one per line)
            </label>
            <textarea
              rows={2}
              required
              value={imageUrlsText}
              onChange={(e) => setImageUrlsText(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2 font-mono text-xs text-white focus:border-indigo-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {editingProduct ? 'Save Changes' : 'Create Product'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
