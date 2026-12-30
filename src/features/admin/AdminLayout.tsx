import { NavLink, Outlet } from 'react-router-dom';
import { BarChart3, Box, PieChart, ReceiptText, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { Badge } from '@/shared/ui/Badge';
import { Card } from '@/shared/ui/Card';

const ADMIN_TABS = [
  { to: '/admin', label: 'Analytics & KPIs', icon: BarChart3, end: true },
  { to: '/admin/products', label: 'Products & Inventory', icon: Box, end: false },
  { to: '/admin/staff-shares', label: 'Staff Shares & Payouts', icon: PieChart, end: false },
  { to: '/admin/ledger', label: 'Orders & Ledger', icon: ReceiptText, end: false },
] as const;

export function AdminLayout() {
  const { isAdmin, profile } = useAuth();

  // Defense-in-depth layout-level RBAC check (alongside router AdminGuard and API 403)
  if (!isAdmin) {
    return (
      <Card className="p-8 text-center border-rose-500/30 bg-rose-950/20">
        <p className="font-mono text-xs uppercase tracking-widest text-rose-400">403 Forbidden</p>
        <p className="mt-2 text-sm text-slate-300">
          Layout guard blocked unauthorized access to administrator console.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-white">Executive Console</h1>
            <Badge tone="indigo">
              <ShieldCheck className="h-3 w-3" />
              Verified Admin
            </Badge>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Authenticated as <span className="font-mono text-slate-200">{profile?.email}</span> ·
            Real-time Firestore ledger &amp; inventory control
          </p>
        </div>

        <nav className="flex flex-wrap gap-1.5" aria-label="Admin sections">
          {ADMIN_TABS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                  isActive
                    ? 'border-indigo-400/40 bg-indigo-500/20 text-indigo-200'
                    : 'border-white/10 bg-slate-900/70 text-slate-400 hover:border-white/20 hover:text-white'
                }`
              }
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </NavLink>
          ))}
        </nav>
      </div>

      <Outlet />
    </div>
  );
}
