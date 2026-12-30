import { useCallback, useEffect, useRef, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { apiRequest } from '@/shared/apiClient';
import { COLLECTIONS } from '@/shared/constants';
import { firestoreDb } from '@/shared/firebase';
import type { MemberDirectoryEntry, UserStatus } from './types';

interface UseMembersRealtimeOptions {
  enabled: boolean;
  isAdmin: boolean;
  onError?: (message: string) => void;
}

export function useMembersRealtime({ enabled, isAdmin, onError }: UseMembersRealtimeOptions) {
  const [members, setMembers] = useState<MemberDirectoryEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [error, setError] = useState<string | null>(null);
  const snapshotRef = useRef<MemberDirectoryEntry[]>([]);

  useEffect(() => {
    if (!enabled) {
      setMembers([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const targetCollection = isAdmin ? COLLECTIONS.USERS : COLLECTIONS.MEMBER_DIRECTORY;
    const colRef = collection(firestoreDb, targetCollection);

    const unsubscribe = onSnapshot(
      colRef,
      (snap) => {
        const next = snap.docs.map((doc) => doc.data() as MemberDirectoryEntry);
        next.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        snapshotRef.current = next;
        setMembers(next);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );

    return () => unsubscribe();
  }, [enabled, isAdmin]);

  const updateMemberStatus = useCallback(
    async (uid: string, nextStatus: UserStatus): Promise<void> => {
      const previous = snapshotRef.current;
      // Optimistic update
      setMembers((prev) =>
        prev.map((member) => (member.uid === uid ? { ...member, status: nextStatus } : member)),
      );

      try {
        await apiRequest<{ user: MemberDirectoryEntry }>(`/users/${uid}/status`, {
          method: 'PATCH',
          body: { status: nextStatus },
        });
      } catch (err) {
        // Explicit rollback on failure
        setMembers(previous);
        const msg = err instanceof Error ? err.message : 'Failed to update account status';
        onError?.(msg);
        throw err;
      }
    },
    [onError],
  );

  return {
    members,
    loading,
    error,
    updateMemberStatus,
  };
}
