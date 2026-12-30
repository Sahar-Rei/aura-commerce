import { useCallback, useEffect, useRef, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { apiRequest } from '@/shared/apiClient';
import { COLLECTIONS } from '@/shared/constants';
import { firestoreDb } from '@/shared/firebase';
import type { ProductAdmin, ProductItem, ProductPublic, ProductUpsertPayload } from './types';

interface UseProductsRealtimeOptions {
  isAdmin: boolean;
  onError?: (message: string) => void;
}

export function useProductsRealtime({ isAdmin, onError }: UseProductsRealtimeOptions) {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const publicDocsRef = useRef<ProductPublic[]>([]);
  const costMapRef = useRef<Map<string, number>>(new Map());
  const mergedSnapshotRef = useRef<ProductItem[]>([]);

  const recomputeMerged = useCallback(() => {
    const merged: ProductItem[] = publicDocsRef.current.map((prod) => ({
      ...prod,
      costCents: isAdmin ? (costMapRef.current.get(prod.id) ?? 0) : undefined,
    }));
    merged.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    mergedSnapshotRef.current = merged;
    setProducts(merged);
  }, [isAdmin]);

  useEffect(() => {
    setLoading(true);
    const productsQuery = isAdmin
      ? collection(firestoreDb, COLLECTIONS.PRODUCTS)
      : query(collection(firestoreDb, COLLECTIONS.PRODUCTS), where('active', '==', true));

    const unsubProducts = onSnapshot(
      productsQuery,
      (snap) => {
        publicDocsRef.current = snap.docs.map((doc) => doc.data() as ProductPublic);
        recomputeMerged();
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );

    let unsubCosts: (() => void) | undefined;
    if (isAdmin) {
      unsubCosts = onSnapshot(
        collection(firestoreDb, COLLECTIONS.PRODUCT_COSTS),
        (snap) => {
          const nextMap = new Map<string, number>();
          for (const doc of snap.docs) {
            const val = doc.data()['costCents'];
            nextMap.set(doc.id, typeof val === 'number' ? val : 0);
          }
          costMapRef.current = nextMap;
          recomputeMerged();
        },
        () => {
          // Cost listener is best-effort alongside API responses
        },
      );
    } else {
      costMapRef.current = new Map();
    }

    return () => {
      unsubProducts();
      unsubCosts?.();
    };
  }, [isAdmin, recomputeMerged]);

  const createProduct = useCallback(
    async (payload: ProductUpsertPayload): Promise<ProductAdmin> => {
      const previous = mergedSnapshotRef.current;
      const tempId = `optimistic_${Date.now()}`;
      const now = new Date().toISOString();

      const optimisticProduct: ProductAdmin = {
        id: tempId,
        ...payload,
        createdAt: now,
        updatedAt: now,
      };

      setProducts((prev) => [optimisticProduct, ...prev]);

      try {
        const res = await apiRequest<{ product: ProductAdmin }>('/products', {
          method: 'POST',
          body: payload,
        });
        // Replace optimistic entry until onSnapshot catches up
        setProducts((prev) =>
          prev.map((item) => (item.id === tempId ? res.product : item)),
        );
        return res.product;
      } catch (err) {
        // Explicit rollback
        setProducts(previous);
        const msg = err instanceof Error ? err.message : 'Failed to create product';
        onError?.(msg);
        throw err;
      }
    },
    [onError],
  );

  const updateProduct = useCallback(
    async (id: string, payload: Partial<ProductUpsertPayload>): Promise<ProductAdmin> => {
      const previous = mergedSnapshotRef.current;
      const now = new Date().toISOString();

      setProducts((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, ...payload, updatedAt: now } : item,
        ),
      );

      try {
        const res = await apiRequest<{ product: ProductAdmin }>(`/products/${id}`, {
          method: 'PATCH',
          body: payload,
        });
        setProducts((prev) =>
          prev.map((item) => (item.id === id ? res.product : item)),
        );
        return res.product;
      } catch (err) {
        // Explicit rollback
        setProducts(previous);
        const msg = err instanceof Error ? err.message : 'Failed to update product';
        onError?.(msg);
        throw err;
      }
    },
    [onError],
  );

  const archiveProduct = useCallback(
    async (id: string): Promise<void> => {
      const previous = mergedSnapshotRef.current;
      const now = new Date().toISOString();

      setProducts((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, active: false, updatedAt: now } : item,
        ),
      );

      try {
        await apiRequest<{ id: string; archived: boolean }>(`/products/${id}`, {
          method: 'DELETE',
        });
      } catch (err) {
        // Explicit rollback
        setProducts(previous);
        const msg = err instanceof Error ? err.message : 'Failed to archive product';
        onError?.(msg);
        throw err;
      }
    },
    [onError],
  );

  return {
    products,
    loading,
    error,
    createProduct,
    updateProduct,
    archiveProduct,
  };
}
