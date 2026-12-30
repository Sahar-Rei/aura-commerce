import { useCallback, useState } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router-dom';
import {
  Cpu,
  LogIn,
  LogOut,
  Package,
  ShieldCheck,
  ShoppingBag,
  Users,
  BarChart3,
} from 'lucide-react';
import { useOrdersRealtime } from '@/entities/order/useOrdersRealtime';
import { useProductsRealtime } from '@/entities/product/useProductsRealtime';
import { useAdminAnalyticsRealtime } from '@/entities/staff-share/useAdminAnalyticsRealtime';
import { useMembersRealtime } from '@/entities/user/useMembersRealtime';
import { AdminLayout } from '@/features/admin/AdminLayout';
import { AdminOrdersLedgerPage } from '@/features/admin/AdminOrdersLedgerPage';
import { AdminOverviewPage } from '@/features/admin/AdminOverviewPage';
import { AdminProductsPage } from '@/features/admin/AdminProductsPage';
import { AdminStaffSharesPage } from '@/features/admin/AdminStaffSharesPage';
import { AdminGuard } from '@/features/auth/AdminGuard';
import { useAuth } from '@/features/auth/AuthContext';
import { AuthGuard } from '@/features/auth/AuthGuard';
import { CartDrawer } from '@/features/cart-checkout/CartDrawer';
import { useCart } from '@/features/cart-checkout/CartContext';
import { CheckoutModal } from '@/features/cart-checkout/CheckoutModal';
import { StorefrontPage } from '@/features/catalog/StorefrontPage';
import { MembersDirectoryPage } from '@/features/members-directory/MembersDirectoryPage';
import { OrdersPage } from '@/features/orders/OrdersPage';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { useToast } from '@/shared/ui/ToastContext';

export function AppShell() {
  const { firebaseUser, profile, isAdmin, authError, signInWithGoogle, signOut } = useAuth();
  const { totalItemCount, setDrawerOpen } = useCart();
  const { pushToast } = useToast();

  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const handleRealtimeError = useCallback(
    (msg: string) => {
      pushToast({
        tone: 'error',
        title: 'Action reverted',
        description: msg,
      });
    },
    [pushToast],
  );

  const {
    products,
    loading: productsLoading,
    createProduct,
    updateProduct,
    archiveProduct,
  } = useProductsRealtime({
    isAdmin,
    onError: handleRealtimeError,
  });

  const {
    orders,
    loading: ordersLoading,
    refundOrder,
  } = useOrdersRealtime({
    userId: firebaseUser?.uid ?? null,
    isAdmin,
    onError: handleRealtimeError,
  });

  const {
    members,
    loading: membersLoading,
    updateMemberStatus,
  } = useMembersRealtime({
    enabled: Boolean(firebaseUser),
    isAdmin,
    onError: handleRealtimeError,
  });

  const {
    ledgerTransactions,
    staffConfig,
    summary,
    loading: analyticsLoading,
    saveStaffShares,
    recordStaffPayout,
  } = useAdminAnalyticsRealtime({
    enabled: isAdmin,
    orders,
    onError: handleRealtimeError,
  });

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 group-hover:bg-indigo-500/30 transition-colors">
                <Cpu className="h-5 w-5" />
              </div>
              <div className="leading-none">
                <span className="text-sm font-bold tracking-wide text-white">AURA</span>
                <span className="block text-[10px] font-mono uppercase tracking-widest text-slate-400">
                  Commerce
                </span>
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-1" aria-label="Primary navigation">
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    isActive ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
                  }`
                }
              >
                Storefront
              </NavLink>
              <NavLink
                to="/orders"
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    isActive ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
                  }`
                }
              >
                <Package className="h-3.5 w-3.5" />
                Orders
              </NavLink>
              <NavLink
                to="/members"
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    isActive ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
                  }`
                }
              >
                <Users className="h-3.5 w-3.5" />
                Members
              </NavLink>
              {isAdmin ? (
                <NavLink
                  to="/admin"
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/30'
                        : 'text-indigo-300 hover:bg-indigo-500/10'
                    }`
                  }
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  Admin
                </NavLink>
              ) : null}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="relative inline-flex h-9 items-center gap-2 rounded-xl border border-white/10 bg-slate-900 px-3 text-xs font-medium text-slate-200 hover:border-indigo-400/40 hover:text-white transition-colors cursor-pointer"
              aria-label="Open cart"
            >
              <ShoppingBag className="h-4 w-4 text-indigo-300" />
              <span className="hidden sm:inline">Cart</span>
              <span className="rounded-full bg-indigo-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                {totalItemCount}
              </span>
            </button>

            {firebaseUser ? (
              <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-slate-900/80 pl-2 pr-1.5 py-1">
                {firebaseUser.photoURL ? (
                  <img
                    src={firebaseUser.photoURL}
                    alt={profile?.displayName ?? 'User'}
                    className="h-7 w-7 rounded-lg object-cover"
                  />
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/20 text-xs font-semibold text-indigo-300">
                    {(profile?.displayName ?? firebaseUser.email ?? 'U').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="hidden sm:block leading-tight">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-medium text-white max-w-[120px] truncate">
                      {profile?.displayName ?? firebaseUser.displayName ?? 'Member'}
                    </span>
                    {isAdmin ? (
                      <Badge tone="indigo" className="px-1.5 py-0 text-[10px]">
                        <ShieldCheck className="h-2.5 w-2.5" />
                        ADMIN
                      </Badge>
                    ) : (
                      <Badge tone="neutral" className="px-1.5 py-0 text-[10px]">
                        CLIENT
                      </Badge>
                    )}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void signOut()}
                  aria-label="Sign out"
                  className="h-7 px-2"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </Button>
              </div>
            ) : (
              <Button size="sm" onClick={() => void signInWithGoogle()}>
                <LogIn className="h-3.5 w-3.5" />
                Sign in with Google
              </Button>
            )}
          </div>
        </div>

        {/* Mobile navigation strip */}
        <div className="flex md:hidden items-center gap-2 overflow-x-auto border-t border-white/5 px-4 py-2 text-xs">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `rounded-lg px-2.5 py-1 font-medium ${
                isActive ? 'bg-white/10 text-white' : 'text-slate-400'
              }`
            }
          >
            Storefront
          </NavLink>
          <NavLink
            to="/orders"
            className={({ isActive }) =>
              `rounded-lg px-2.5 py-1 font-medium ${
                isActive ? 'bg-white/10 text-white' : 'text-slate-400'
              }`
            }
          >
            Orders
          </NavLink>
          <NavLink
            to="/members"
            className={({ isActive }) =>
              `rounded-lg px-2.5 py-1 font-medium ${
                isActive ? 'bg-white/10 text-white' : 'text-slate-400'
              }`
            }
          >
            Members
          </NavLink>
          {isAdmin ? (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `rounded-lg px-2.5 py-1 font-medium ${
                  isActive ? 'bg-indigo-500/20 text-indigo-200' : 'text-indigo-300'
                }`
              }
            >
              Admin
            </NavLink>
          ) : null}
        </div>
      </header>

      {authError ? (
        <div className="mx-auto mt-4 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            Session sync notice: {authError}
          </div>
        </div>
      ) : null}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <Routes>
          <Route
            path="/"
            element={<StorefrontPage products={products} loading={productsLoading} />}
          />
          <Route
            path="/orders"
            element={
              <AuthGuard>
                <OrdersPage orders={orders} loading={ordersLoading} />
              </AuthGuard>
            }
          />
          <Route
            path="/members"
            element={
              <AuthGuard>
                <MembersDirectoryPage
                  members={members}
                  loading={membersLoading}
                  isAdmin={isAdmin}
                  onToggleStatus={updateMemberStatus}
                />
              </AuthGuard>
            }
          />
          <Route
            path="/admin"
            element={
              <AdminGuard>
                <AdminLayout />
              </AdminGuard>
            }
          >
            <Route
              index
              element={
                <AdminOverviewPage
                  summary={summary}
                  ledgerTransactions={ledgerTransactions}
                  loading={analyticsLoading}
                />
              }
            />
            <Route
              path="products"
              element={
                <AdminProductsPage
                  products={products}
                  loading={productsLoading}
                  onCreateProduct={createProduct}
                  onUpdateProduct={updateProduct}
                  onArchiveProduct={archiveProduct}
                />
              }
            />
            <Route
              path="staff-shares"
              element={
                <AdminStaffSharesPage
                  staffConfig={staffConfig}
                  summary={summary}
                  ledgerTransactions={ledgerTransactions}
                  onSaveShares={saveStaffShares}
                  onRecordPayout={recordStaffPayout}
                />
              }
            />
            <Route
              path="ledger"
              element={
                <AdminOrdersLedgerPage
                  orders={orders}
                  ledgerTransactions={ledgerTransactions}
                  onRefundOrder={refundOrder}
                />
              }
            />
          </Route>
          <Route
            path="*"
            element={
              <div className="py-20 text-center">
                <p className="font-mono text-xs text-slate-500">404</p>
                <h1 className="mt-2 text-xl font-semibold text-white">Page not found</h1>
                <Link to="/" className="mt-4 inline-block text-sm text-indigo-400 hover:underline">
                  Return to storefront
                </Link>
              </div>
            }
          />
        </Routes>
      </main>

      <footer className="border-t border-white/10 py-6 text-center text-xs text-slate-500">
        AURA Commerce · Firebase Hosting, Cloud Functions v2, Firestore Real-Time Ledger
      </footer>

      <CartDrawer
        products={products}
        onProceedToCheckout={() => setCheckoutOpen(true)}
      />
      <CheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        products={products}
      />
    </div>
  );
}
