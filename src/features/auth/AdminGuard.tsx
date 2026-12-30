import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, LogIn } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { useAuth } from './AuthContext';

export function AdminGuard({ children }: { children: ReactNode }) {
  const { firebaseUser, profile, isAdmin, loading, syncing, signInWithGoogle } = useAuth();

  if (loading || syncing) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
        <p className="mt-4 text-sm text-slate-400">Verifying administrator credentials…</p>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-md py-16">
        <Card className="p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-400 border border-indigo-500/25">
            <LogIn className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-white">Administrator Sign-In Required</h2>
          <p className="mt-2 text-sm text-slate-400">
            Access to `/admin` is strictly restricted to the allowlisted store administrator.
          </p>
          <Button className="mt-6 w-full" onClick={() => void signInWithGoogle()}>
            <LogIn className="h-4 w-4" />
            Sign in with Google
          </Button>
        </Card>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg py-16">
        <Card className="border-rose-500/30 bg-rose-950/15 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400 border border-rose-500/30">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <p className="mt-4 font-mono text-xs uppercase tracking-widest text-rose-400">
            403 Forbidden
          </p>
          <h2 className="mt-1 text-xl font-semibold text-white">Administrator Access Denied</h2>
          <p className="mt-2 text-sm text-slate-300">
            Signed in as <span className="font-mono text-slate-100">{profile?.email ?? firebaseUser.email}</span>{' '}
            (role: <span className="font-mono text-indigo-300">{profile?.role ?? 'client'}</span>).
            This portal requires verified administrator privileges.
          </p>
          <div className="mt-6 flex justify-center">
            <Link to="/">
              <Button variant="secondary">
                <ArrowLeft className="h-4 w-4" />
                Return to Storefront
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
