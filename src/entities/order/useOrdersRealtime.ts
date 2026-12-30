import { useCallback, useEffect, useRef, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { apiRequest, createIdempotencyKey } from '@/shared/apiClient';
import { COLLECTIONS } from '@/shared/constants';
import { firestoreDb } from '@/shared/firebase';
import type { Order } from './types';

interface UseOrdersRealtimeOptions {
  userId: string | null;
  isAdmin: boolean;
  onError?: (message: string) => void;
}

export function useOrdersRealtime({ userId, isAdmin, onError }: UseOrdersRealtimeOptions) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState<boolean>(Boolean(userId));
  const [error, setError] = useState<string | null>(null);
  const snapshotRef = useRef<Order[]>([]);

  useEffect(() => {
    if (!userId) {
      setOrders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const ordersQuery = isAdmin
      ? collection(firestoreDb, COLLECTIONS.ORDERS)
      : query(collection(firestoreDb, COLLECTIONS.ORDERS), where('userId', '==', userId));

    const unsubscribe = onSnapshot(
      ordersQuery,
      (snap) => {
        const next = snap.docs.map((doc) => doc.data() as Order);
        next.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        snapshotRef.current = next;
        setOrders(next);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );

    return () => unsubscribe();
  }, [userId, isAdmin]);

  const refundOrder = useCallback(
    async (orderId: string, reason: string, restock = true): Promise<Order> => {
      const previous = snapshotRef.current;
      const now = new Date().toISOString();

      // Optimistic update
      setOrders((prev) =>
        prev.map((order) =>
          order.id === orderId
            ? {
                ...order,
                status: 'refunded',
                refundReason: reason,
                refundedAt: now,
                updatedAt: now,
              }
            : order,
        ),
      );

      try {
        const res = await apiRequest<{ order: Order }>(`/orders/${orderId}/refund`, {
          method: 'POST',
          idempotencyKey: createIdempotencyKey(`refund_${orderId}`),
          body: { reason, restock },
        });
        return res.order;
      } catch (err) {
        // Explicit rollback
        setOrders(previous);
        const msg = err instanceof Error ? err.message : 'Refund failed';
        onError?.(msg);
        throw err;
      }
    },
    [onError],
  );

  return {
    orders,
    loading,
    error,
    refundOrder,
  };
}
