import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { ProductItem } from '@/entities/product/types';
import { useAuth } from '@/features/auth/AuthContext';

export interface CartLineItem {
  productId: string;
  quantity: number;
}

export interface HydratedCartItem {
  product: ProductItem;
  quantity: number;
  lineTotalCents: number;
  exceedsStock: boolean;
}

interface CartContextValue {
  items: CartLineItem[];
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  addItem: (productId: string, quantity?: number) => void;
  setItemQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  totalItemCount: number;
  hydrateItems: (products: ProductItem[]) => {
    lines: HydratedCartItem[];
    subtotalCents: number;
    hasStockIssues: boolean;
  };
}

const CartContext = createContext<CartContextValue | null>(null);

function getStorageKey(uid: string | undefined): string {
  return `aura_commerce_cart_${uid ?? 'guest'}`;
}

function readStoredCart(key: string): CartLineItem[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartLineItem =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as CartLineItem).productId === 'string' &&
        typeof (item as CartLineItem).quantity === 'number' &&
        (item as CartLineItem).quantity > 0,
    );
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { firebaseUser } = useAuth();
  const storageKey = getStorageKey(firebaseUser?.uid);

  const [items, setItems] = useState<CartLineItem[]>(() => readStoredCart(storageKey));
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Sync cart when user switches/logs in
  useEffect(() => {
    const userCart = readStoredCart(storageKey);
    if (firebaseUser?.uid) {
      const guestCart = readStoredCart(getStorageKey(undefined));
      if (guestCart.length > 0) {
        const merged = new Map<string, number>();
        for (const item of userCart) merged.set(item.productId, item.quantity);
        for (const item of guestCart) {
          merged.set(item.productId, (merged.get(item.productId) ?? 0) + item.quantity);
        }
        const combined = [...merged.entries()].map(([productId, quantity]) => ({
          productId,
          quantity,
        }));
        setItems(combined);
        window.localStorage.removeItem(getStorageKey(undefined));
        window.localStorage.setItem(storageKey, JSON.stringify(combined));
        return;
      }
    }
    setItems(userCart);
  }, [firebaseUser?.uid, storageKey]);

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(items));
    } catch {
      // Ignore quota errors
    }
  }, [items, storageKey]);

  const addItem = useCallback((productId: string, quantity = 1) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === productId);
      if (existing) {
        return prev.map((i) =>
          i.productId === productId ? { ...i, quantity: i.quantity + quantity } : i,
        );
      }
      return [...prev, { productId, quantity }];
    });
  }, []);

  const setItemQuantity = useCallback((productId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i.productId === productId ? { ...i, quantity } : i)),
    );
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totalItemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );

  const hydrateItems = useCallback(
    (products: ProductItem[]) => {
      const productMap = new Map(products.map((p) => [p.id, p]));
      const lines: HydratedCartItem[] = [];
      let subtotalCents = 0;
      let hasStockIssues = false;

      for (const item of items) {
        const product = productMap.get(item.productId);
        if (!product) continue;
        const lineTotalCents = product.priceCents * item.quantity;
        const exceedsStock = !product.active || item.quantity > product.stock;
        if (exceedsStock) hasStockIssues = true;
        subtotalCents += lineTotalCents;
        lines.push({
          product,
          quantity: item.quantity,
          lineTotalCents,
          exceedsStock,
        });
      }

      return { lines, subtotalCents, hasStockIssues };
    },
    [items],
  );

  return (
    <CartContext.Provider
      value={{
        items,
        drawerOpen,
        setDrawerOpen,
        addItem,
        setItemQuantity,
        removeItem,
        clearCart,
        totalItemCount,
        hydrateItems,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}
