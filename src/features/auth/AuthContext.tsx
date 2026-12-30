import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { apiRequest } from '@/shared/apiClient';
import { ADMIN_EMAIL, COLLECTIONS, normalizeEmail } from '@/shared/constants';
import { firebaseAuth, firestoreDb, googleProvider } from '@/shared/firebase';
import type { UserProfile } from '@/entities/user/types';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  loading: boolean;
  syncing: boolean;
  authError: string | null;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let unsubUserDoc: (() => void) | undefined;

    const unsubAuth = onAuthStateChanged(firebaseAuth, async (user) => {
      unsubUserDoc?.();
      unsubUserDoc = undefined;
      setFirebaseUser(user);

      if (!user) {
        setProfile(null);
        setLoading(false);
        setSyncing(false);
        return;
      }

      setSyncing(true);
      setAuthError(null);

      try {
        const synced = await apiRequest<{ user: UserProfile; isAdmin: boolean }>('/users/sync', {
          method: 'POST',
        });
        // Refresh ID token so updated custom claims are present for Firestore Security Rules
        await user.getIdToken(true);
        setProfile(synced.user);

        unsubUserDoc = onSnapshot(
          doc(firestoreDb, COLLECTIONS.USERS, user.uid),
          (snap) => {
            if (snap.exists()) {
              setProfile(snap.data() as UserProfile);
            }
          },
          () => {
            // Keep synced profile if snapshot transiently errors
          },
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to verify user session with backend';
        setAuthError(message);
      } finally {
        setSyncing(false);
        setLoading(false);
      }
    });

    return () => {
      unsubAuth();
      unsubUserDoc?.();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    await signInWithPopup(firebaseAuth, googleProvider);
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    await firebaseSignOut(firebaseAuth);
    setProfile(null);
  }, []);

  const isAdmin =
    Boolean(profile) &&
    profile?.role === 'admin' &&
    normalizeEmail(profile?.email) === ADMIN_EMAIL &&
    firebaseUser?.emailVerified === true;

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        syncing,
        authError,
        isAdmin,
        signInWithGoogle,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
