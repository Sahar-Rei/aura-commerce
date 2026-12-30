import type { ReactNode } from 'react';
import { Lock, LogIn } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { useAuth } from './AuthContext';

export function AuthGuard({ children }: { children: ReactNode }) {
  const { firebaseUser, loading, syncing, signInWithGoogle } = useAuth();

  if (loading || syncing) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
        <p className="mt-4 text-sm text-slate-400">Verifying session…</p>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-md py-16">
        <Card className="p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-400 border border-indigo-500/25">
            <Lock className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-white">Sign in required</h2>
          <p className="mt-2 text-sm text-slate-400">
            Authenticate with Google to view your orders, member directory, and account status.
          </p>
          <Button className="mt-6 w-full" onClick={() => void signInWithGoogle()}>
            <LogIn className="h-4 w-4" />
            Continue with Google
          </Button>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
