import { useMemo, useState } from 'react';
import { Users, ShieldCheck, Search, UserCheck, UserX } from 'lucide-react';
import type { MemberDirectoryEntry } from '@/entities/user/types';
import { formatCurrency, formatDateOnly } from '@/shared/format';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { useToast } from '@/shared/ui/ToastContext';

interface MembersDirectoryPageProps {
  members: MemberDirectoryEntry[];
  loading: boolean;
  isAdmin: boolean;
  onToggleStatus: (uid: string, nextStatus: 'active' | 'suspended') => Promise<void>;
}

export function MembersDirectoryPage({
  members,
  loading,
  isAdmin,
  onToggleStatus,
}: MembersDirectoryPageProps) {
  const { pushToast } = useToast();
  const [search, setSearch] = useState('');
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.displayName.toLowerCase().includes(q) ||
        m.maskedEmail.toLowerCase().includes(q) ||
        (m.email?.toLowerCase().includes(q) ?? false) ||
        m.role.toLowerCase().includes(q),
    );
  }, [members, search]);

  const handleToggle = async (member: MemberDirectoryEntry) => {
    const nextStatus = member.status === 'active' ? 'suspended' : 'active';
    setBusyUid(member.uid);
    try {
      await onToggleStatus(member.uid, nextStatus);
      pushToast({
        tone: 'success',
        title: `Account ${nextStatus}`,
        description: `${member.displayName} is now ${nextStatus}.`,
      });
    } catch {
      // Rollback & error toast handled by caller/hook
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Members Directory</h1>
          <p className="mt-1 text-sm text-slate-400">
            {isAdmin
              ? 'Full administrative view with verified account status controls.'
              : 'Privacy-masked community roster of registered AURA members.'}
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter members…"
            className="h-10 w-full rounded-xl border border-white/10 bg-slate-900 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
        </div>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">Loading member directory…</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="mx-auto h-10 w-10 text-slate-500" />
            <p className="mt-3 text-sm font-medium text-white">No members found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 bg-slate-950/60 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Member</th>
                  <th className="px-5 py-3.5 font-medium">Role</th>
                  <th className="px-5 py-3.5 font-medium">Joined</th>
                  <th className="px-5 py-3.5 font-medium text-right">Orders</th>
                  {isAdmin ? <th className="px-5 py-3.5 font-medium text-right">Spent</th> : null}
                  <th className="px-5 py-3.5 font-medium">Status</th>
                  {isAdmin ? <th className="px-5 py-3.5 font-medium text-right">Control</th> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map((member) => (
                  <tr key={member.uid} className="hover:bg-white/[0.02] transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        {member.photoURL ? (
                          <img
                            src={member.photoURL}
                            alt={member.displayName}
                            className="h-9 w-9 rounded-full object-cover border border-white/10"
                          />
                        ) : (
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-500/20 font-semibold text-xs text-indigo-300 border border-indigo-400/30">
                            {member.displayName.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <p className="font-medium text-white">{member.displayName}</p>
                          <p className="font-mono text-xs text-slate-400">
                            {isAdmin && member.email ? member.email : member.maskedEmail}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      {member.role === 'admin' ? (
                        <Badge tone="indigo">
                          <ShieldCheck className="h-3 w-3" />
                          Admin
                        </Badge>
                      ) : (
                        <Badge tone="neutral">Client</Badge>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-300">
                      {formatDateOnly(member.createdAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-slate-200 tabular-nums">
                      {member.orderCount}
                    </td>
                    {isAdmin ? (
                      <td className="px-5 py-3.5 text-right font-mono text-slate-200 tabular-nums">
                        {formatCurrency(member.totalSpentCents ?? 0)}
                      </td>
                    ) : null}
                    <td className="px-5 py-3.5">
                      {member.status === 'active' ? (
                        <Badge tone="emerald">Active</Badge>
                      ) : (
                        <Badge tone="rose">Suspended</Badge>
                      )}
                    </td>
                    {isAdmin ? (
                      <td className="px-5 py-3.5 text-right">
                        {member.role === 'admin' ? (
                          <span className="text-xs text-slate-500">Protected</span>
                        ) : (
                          <Button
                            variant={member.status === 'active' ? 'danger' : 'outline'}
                            size="sm"
                            loading={busyUid === member.uid}
                            onClick={() => void handleToggle(member)}
                          >
                            {member.status === 'active' ? (
                              <>
                                <UserX className="h-3.5 w-3.5" />
                                Suspend
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3.5 w-3.5" />
                                Reactivate
                              </>
                            )}
                          </Button>
                        )}
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
