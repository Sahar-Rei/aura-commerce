import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import { apiRequest, createIdempotencyKey } from '@/shared/apiClient';
import { COLLECTIONS, STAFF_SHARES_CONFIG_DOC_ID } from '@/shared/constants';
import { firestoreDb } from '@/shared/firebase';
import type { Order } from '@/entities/order/types';
import { computeLiveAnalyticsSummary } from './analyticsCalc';
import type { LedgerTransaction, StaffMemberConfig, StaffSharesConfig } from './types';

const DEFAULT_STAFF_CONFIG: StaffSharesConfig = {
  id: STAFF_SHARES_CONFIG_DOC_ID,
  members: [],
  updatedAt: new Date(0).toISOString(),
  updatedBy: 'system',
};

interface UseAdminAnalyticsRealtimeOptions {
  enabled: boolean;
  orders: Order[];
  onError?: (message: string) => void;
}

export function useAdminAnalyticsRealtime({
  enabled,
  orders,
  onError,
}: UseAdminAnalyticsRealtimeOptions) {
  const [ledgerTransactions, setLedgerTransactions] = useState<LedgerTransaction[]>([]);
  const [staffConfig, setStaffConfig] = useState<StaffSharesConfig>(DEFAULT_STAFF_CONFIG);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [error, setError] = useState<string | null>(null);

  const ledgerSnapshotRef = useRef<LedgerTransaction[]>([]);
  const staffConfigSnapshotRef = useRef<StaffSharesConfig>(DEFAULT_STAFF_CONFIG);

  useEffect(() => {
    if (!enabled) {
      setLedgerTransactions([]);
      setStaffConfig(DEFAULT_STAFF_CONFIG);
      setLoading(false);
      return;
    }

    setLoading(true);

    const unsubLedger = onSnapshot(
      collection(firestoreDb, COLLECTIONS.LEDGER_TRANSACTIONS),
      (snap) => {
        const next = snap.docs.map((d) => d.data() as LedgerTransaction);
        next.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        ledgerSnapshotRef.current = next;
        setLedgerTransactions(next);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );

    const configDocRef = doc(firestoreDb, COLLECTIONS.STAFF_SHARES, STAFF_SHARES_CONFIG_DOC_ID);
    const unsubConfig = onSnapshot(
      configDocRef,
      (snap) => {
        const next = snap.exists() ? (snap.data() as StaffSharesConfig) : DEFAULT_STAFF_CONFIG;
        staffConfigSnapshotRef.current = next;
        setStaffConfig(next);
      },
      (err) => {
        setError(err.message);
      },
    );

    return () => {
      unsubLedger();
      unsubConfig();
    };
  }, [enabled]);

  const summary = useMemo(
    () =>
      computeLiveAnalyticsSummary({
        orders,
        ledgerTransactions,
        staffConfig,
      }),
    [orders, ledgerTransactions, staffConfig],
  );

  const saveStaffShares = useCallback(
    async (members: StaffMemberConfig[]): Promise<StaffSharesConfig> => {
      const previous = staffConfigSnapshotRef.current;
      const optimisticConfig: StaffSharesConfig = {
        ...previous,
        members,
        updatedAt: new Date().toISOString(),
      };
      setStaffConfig(optimisticConfig);

      try {
        const res = await apiRequest<{ config: StaffSharesConfig }>('/staff-shares', {
          method: 'PUT',
          body: { members },
        });
        setStaffConfig(res.config);
        return res.config;
      } catch (err) {
        // Explicit rollback on failure
        setStaffConfig(previous);
        const msg = err instanceof Error ? err.message : 'Failed to save staff share split';
        onError?.(msg);
        throw err;
      }
    },
    [onError],
  );

  const recordStaffPayout = useCallback(
    async (params: {
      staffMemberId: string;
      amountCents?: number;
      note: string;
    }): Promise<LedgerTransaction> => {
      const previousLedger = ledgerSnapshotRef.current;

      try {
        const res = await apiRequest<{ payout: LedgerTransaction; idempotentReplay: boolean }>(
          '/staff-shares/payouts',
          {
            method: 'POST',
            idempotencyKey: createIdempotencyKey(`payout_${params.staffMemberId}`),
            body: params,
          },
        );
        return res.payout;
      } catch (err) {
        setLedgerTransactions(previousLedger);
        const msg = err instanceof Error ? err.message : 'Failed to record staff payout';
        onError?.(msg);
        throw err;
      }
    },
    [onError],
  );

  return {
    ledgerTransactions,
    staffConfig,
    summary,
    loading,
    error,
    saveStaffShares,
    recordStaffPayout,
  };
}
