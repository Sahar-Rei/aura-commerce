import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Plus, Save, Trash2, Wallet } from 'lucide-react';
import type {
  AnalyticsSummary,
  LedgerTransaction,
  StaffMemberConfig,
  StaffSharesConfig,
} from '@/entities/staff-share/types';
import { TOTAL_BASIS_POINTS } from '@/shared/constants';
import { formatCurrency, formatDateTime } from '@/shared/format';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { useToast } from '@/shared/ui/ToastContext';

interface AdminStaffSharesPageProps {
  staffConfig: StaffSharesConfig;
  summary: AnalyticsSummary;
  ledgerTransactions: LedgerTransaction[];
  onSaveShares: (members: StaffMemberConfig[]) => Promise<StaffSharesConfig>;
  onRecordPayout: (params: {
    staffMemberId: string;
    amountCents?: number;
    note: string;
  }) => Promise<LedgerTransaction>;
}

const DEFAULT_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#a855f7'];

export function AdminStaffSharesPage({
  staffConfig,
  summary,
  ledgerTransactions,
  onSaveShares,
  onRecordPayout,
}: AdminStaffSharesPageProps) {
  const { pushToast } = useToast();
  const [draftMembers, setDraftMembers] = useState<StaffMemberConfig[]>(staffConfig.members);
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [customPayoutDollars, setCustomPayoutDollars] = useState<Record<string, string>>({});

  useEffect(() => {
    setDraftMembers(staffConfig.members);
  }, [staffConfig]);

  const totalAllocatedBps = draftMembers.reduce(
    (sum, m) => sum + (m.active ? m.shareBps : 0),
    0,
  );
  const reserveBps = TOTAL_BASIS_POINTS - totalAllocatedBps;
  const exceedsLimit = totalAllocatedBps > TOTAL_BASIS_POINTS;

  const payouts = ledgerTransactions.filter((tx) => tx.type === 'payout');

  const handleAddMember = () => {
    const idx = draftMembers.length + 1;
    const color = DEFAULT_COLORS[draftMembers.length % DEFAULT_COLORS.length] ?? '#6366f1';
    setDraftMembers((prev) => [
      ...prev,
      {
        id: `staff_${Date.now().toString(36)}`,
        name: `Partner ${idx}`,
        email: `partner${idx}@aura-commerce.io`,
        roleTitle: 'Operations Lead',
        shareBps: 500,
        color,
        active: true,
      },
    ]);
  };

  const handleUpdateMember = (
    index: number,
    patch: Partial<StaffMemberConfig>,
  ) => {
    setDraftMembers((prev) =>
      prev.map((member, idx) => (idx === index ? { ...member, ...patch } : member)),
    );
  };

  const handleRemoveMember = (index: number) => {
    setDraftMembers((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (exceedsLimit) {
      setValidationError(
        `Total active staff allocation (${(totalAllocatedBps / 100).toFixed(2)}%) cannot exceed 100.00%.`,
      );
      return;
    }

    setSaving(true);
    try {
      await onSaveShares(draftMembers);
      pushToast({
        tone: 'success',
        title: 'Staff share split saved',
        description: `Unallocated Store Reserve is ${(reserveBps / 100).toFixed(2)}%.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save staff shares';
      setValidationError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handlePayout = async (staffMemberId: string, staffName: string, pendingOwedCents: number) => {
    const rawCustom = customPayoutDollars[staffMemberId]?.trim();
    const amountCents = rawCustom ? Math.round(Number(rawCustom) * 100) : pendingOwedCents;

    if (!Number.isFinite(amountCents) || amountCents <= 0 || amountCents > pendingOwedCents) {
      pushToast({
        tone: 'error',
        title: 'Invalid payout amount',
        description: `Enter an amount between $0.01 and ${formatCurrency(pendingOwedCents)}.`,
      });
      return;
    }

    setPayingId(staffMemberId);
    try {
      await onRecordPayout({
        staffMemberId,
        amountCents,
        note: `Settled commission payout for ${staffName}`,
      });
      setCustomPayoutDollars((prev) => ({ ...prev, [staffMemberId]: '' }));
      pushToast({
        tone: 'success',
        title: 'Payout settled',
        description: `${formatCurrency(amountCents)} recorded for ${staffName}.`,
      });
    } catch {
      // Error toast handled by hook
    } finally {
      setPayingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Staff Split Configuration */}
      <Card className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">Staff Percentage Split</h2>
            <p className="text-xs text-slate-400">
              Total active splits must be &le; 100.00%. Unallocated remainder goes to Store Reserve.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={handleAddMember}>
            <Plus className="h-3.5 w-3.5" />
            Add Staff Member
          </Button>
        </div>

        {/* Allocation visual bar */}
        <div className="space-y-2">
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-800 border border-white/10">
            {draftMembers
              .filter((m) => m.active && m.shareBps > 0)
              .map((m) => (
                <div
                  key={m.id}
                  style={{
                    width: `${Math.min(100, m.shareBps / 100)}%`,
                    backgroundColor: m.color,
                  }}
                  title={`${m.name}: ${(m.shareBps / 100).toFixed(2)}%`}
                />
              ))}
          </div>
          <div className="flex flex-wrap items-center justify-between text-xs">
            <span className={exceedsLimit ? 'text-rose-400 font-medium' : 'text-slate-300'}>
              Allocated: <span className="font-mono">{(totalAllocatedBps / 100).toFixed(2)}%</span>
            </span>
            <span className="text-slate-400">
              Unallocated / Store Reserve:{' '}
              <span className="font-mono text-white">
                {(Math.max(0, reserveBps) / 100).toFixed(2)}%
              </span>
            </span>
          </div>
        </div>

        {validationError ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
            {validationError}
          </div>
        ) : null}

        <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
          {draftMembers.map((member, idx) => (
            <div
              key={member.id}
              className="grid grid-cols-1 gap-3 rounded-xl border border-white/10 bg-slate-950/50 p-3.5 md:grid-cols-12 md:items-center"
            >
              <div className="md:col-span-3">
                <label className="block text-[11px] text-slate-500 mb-1">Name</label>
                <input
                  type="text"
                  required
                  value={member.name}
                  onChange={(e) => handleUpdateMember(idx, { name: e.target.value })}
                  className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-sm text-white focus:border-indigo-400 focus:outline-none"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] text-slate-500 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={member.email}
                  onChange={(e) => handleUpdateMember(idx, { email: e.target.value })}
                  className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 font-mono text-xs text-white focus:border-indigo-400 focus:outline-none"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] text-slate-500 mb-1">Role Title</label>
                <input
                  type="text"
                  required
                  value={member.roleTitle}
                  onChange={(e) => handleUpdateMember(idx, { roleTitle: e.target.value })}
                  className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-sm text-white focus:border-indigo-400 focus:outline-none"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] text-slate-500 mb-1">Share (%)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="100"
                  required
                  value={(member.shareBps / 100).toString()}
                  onChange={(e) => {
                    const pct = Number(e.target.value);
                    const bps = Number.isFinite(pct) ? Math.round(pct * 100) : 0;
                    handleUpdateMember(idx, { shareBps: Math.max(0, Math.min(10000, bps)) });
                  }}
                  className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 font-mono text-sm text-white focus:border-indigo-400 focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-between gap-2 md:col-span-2 md:pt-4">
                <input
                  type="color"
                  value={member.color}
                  onChange={(e) => handleUpdateMember(idx, { color: e.target.value })}
                  aria-label="Slice color"
                  className="h-8 w-8 rounded border border-white/10 bg-transparent cursor-pointer"
                />
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={member.active}
                    onChange={(e) => handleUpdateMember(idx, { active: e.target.checked })}
                  />
                  Active
                </label>
                <button
                  type="button"
                  onClick={() => handleRemoveMember(idx)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                  aria-label={`Remove ${member.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}

          <div className="flex justify-end pt-2">
            <Button type="submit" loading={saving} disabled={exceedsLimit}>
              <Save className="h-4 w-4" />
              Save Split Configuration
            </Button>
          </div>
        </form>
      </Card>

      {/* Deterministic Payout Settlement */}
      <Card className="overflow-hidden">
        <div className="border-b border-white/10 px-6 py-4">
          <h2 className="text-base font-semibold text-white">
            Deterministic Payout Balances
          </h2>
          <p className="text-xs text-slate-400">
            Computed from Net Revenue ({formatCurrency(summary.netRevenueCents)}) minus settled
            payout ledger entries.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 bg-slate-950/60 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">Staff Member</th>
                <th className="px-5 py-3 font-medium text-right">Split %</th>
                <th className="px-5 py-3 font-medium text-right">Earned</th>
                <th className="px-5 py-3 font-medium text-right">Settled</th>
                <th className="px-5 py-3 font-medium text-right">Pending Owed</th>
                <th className="px-5 py-3 font-medium text-right">Settle Payout</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {summary.staffBreakdown.map((member) => (
                <tr key={member.id} className="hover:bg-white/[0.02]">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: member.color }}
                      />
                      <div>
                        <p className="font-medium text-white">{member.name}</p>
                        <p className="text-xs text-slate-400">{member.roleTitle}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-slate-200">
                    {member.sharePct.toFixed(2)}%
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-white tabular-nums">
                    {formatCurrency(member.earnedCents)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-emerald-300 tabular-nums">
                    {formatCurrency(member.settledPayoutCents)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-amber-300 tabular-nums">
                    {formatCurrency(member.pendingOwedCents)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {member.pendingOwedCents <= 0 ? (
                      <Badge tone="emerald">
                        <CheckCircle2 className="h-3 w-3" />
                        Settled
                      </Badge>
                    ) : (
                      <div className="inline-flex items-center gap-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          max={(member.pendingOwedCents / 100).toFixed(2)}
                          placeholder={(member.pendingOwedCents / 100).toFixed(2)}
                          value={customPayoutDollars[member.id] ?? ''}
                          onChange={(e) =>
                            setCustomPayoutDollars((prev) => ({
                              ...prev,
                              [member.id]: e.target.value,
                            }))
                          }
                          className="h-8 w-24 rounded-lg border border-white/10 bg-slate-950 px-2 text-right font-mono text-xs text-white"
                        />
                        <Button
                          size="sm"
                          loading={payingId === member.id}
                          onClick={() =>
                            void handlePayout(member.id, member.name, member.pendingOwedCents)
                          }
                        >
                          <Wallet className="h-3.5 w-3.5" />
                          Pay
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-950/40">
                <td className="px-5 py-3.5 font-medium text-slate-300">
                  {summary.unallocatedReserve.name}
                </td>
                <td className="px-5 py-3.5 text-right font-mono text-slate-300">
                  {summary.unallocatedReserve.sharePct.toFixed(2)}%
                </td>
                <td className="px-5 py-3.5 text-right font-mono text-slate-200 tabular-nums">
                  {formatCurrency(summary.unallocatedReserve.reservedCents)}
                </td>
                <td className="px-5 py-3.5 text-right text-xs text-slate-500" colSpan={3}>
                  Retained Store Reserve
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      {/* Payout Audit History */}
      <Card className="overflow-hidden">
        <div className="border-b border-white/10 px-6 py-4">
          <h2 className="text-base font-semibold text-white">Settled Payout Audit Log</h2>
        </div>
        {payouts.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">No payouts settled yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 bg-slate-950/60 uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Timestamp</th>
                  <th className="px-5 py-3 font-medium">Recipient</th>
                  <th className="px-5 py-3 font-medium text-right">Amount</th>
                  <th className="px-5 py-3 font-medium">Settled By</th>
                  <th className="px-5 py-3 font-medium">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {payouts.map((tx) => (
                  <tr key={tx.id}>
                    <td className="px-5 py-3 text-slate-300">{formatDateTime(tx.createdAt)}</td>
                    <td className="px-5 py-3 font-medium text-white">{tx.staffMemberName}</td>
                    <td className="px-5 py-3 text-right font-mono text-emerald-300 tabular-nums">
                      {formatCurrency(tx.amountCents)}
                    </td>
                    <td className="px-5 py-3 font-mono text-slate-400">{tx.actorEmail}</td>
                    <td className="px-5 py-3 text-slate-300">{tx.note}</td>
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
