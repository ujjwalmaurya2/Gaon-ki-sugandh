import React, { useEffect, useState } from 'react';
import { Users, ScrollText, Search } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { fetchAudit, fetchTeam, type AuditEvent, type TeamMember } from '../../services/orders';
import { setUserActive, setUserRole, type AppRole } from '../../services/account';

// Owner-only: grant/revoke staff access and review the audit trail. The database refuses
// these calls for anyone but an active owner and protects the last owner.
export const TeamTab: React.FC = () => {
  const { showToast, profile } = useStore();
  const [search, setSearch] = useState('');
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [audit, setAudit] = useState<AuditEvent[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  const load = async (q = search) => {
    try {
      const [t, a] = await Promise.all([fetchTeam(q), fetchAudit()]);
      setTeam(t);
      setAudit(a);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not load team', 'error');
    }
  };
  useEffect(() => { load(''); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (id: string, fn: () => Promise<void>, ok: string) => {
    setBusy(id);
    try {
      await fn();
      showToast(ok, 'success');
      await load();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Action failed', 'error');
    } finally {
      setBusy(null);
    }
  };

  const nameOf = (id: string | null) => (id ? team.find((m) => m.id === id)?.email ?? id.slice(0, 8) : 'system');

  return (
    <div className="space-y-5">
      <div className="bg-white p-4 rounded-2xl border border-brand-border space-y-3">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-brand-green" />
          <div>
            <h2 className="text-base font-black text-brand-dark">Team access</h2>
            <p className="text-[11px] text-brand-muted">
              To add staff: ask them to sign in once with their email, then search for it here and make them Staff.
            </p>
          </div>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); load(); }} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-brand-muted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search accounts by email (blank = current team)"
              aria-label="Search accounts by email" className="w-full pl-9 pr-3 py-2 border border-brand-border rounded-xl text-xs" />
          </div>
          <button className="px-3 py-2 bg-brand-green text-white rounded-xl text-xs font-black">Search</button>
        </form>
        <table className="w-full text-xs">
          <thead className="text-[10px] uppercase text-brand-muted text-left">
            <tr><th className="py-2">Account</th><th>Role</th><th>Status</th><th className="text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {team.map((m) => {
              const self = m.id === profile?.id;
              return (
                <tr key={m.id}>
                  <td className="py-2">
                    <div className="font-bold text-brand-dark">{m.email ?? '(no email)'}{self && ' (you)'}</div>
                    <div className="text-[10px] text-brand-muted">{m.full_name}</div>
                  </td>
                  <td>
                    <select
                      value={m.role}
                      disabled={busy === m.id}
                      aria-label={`Role for ${m.email}`}
                      onChange={(e) => {
                        const role = e.target.value as AppRole;
                        if (role === 'owner' && !confirm(`Give ${m.email} full owner access (prices, refunds, staff, settings)?`)) return;
                        act(m.id, () => setUserRole(m.id, role), `${m.email} is now ${role}`);
                      }}
                      className="px-2 py-1 border border-brand-border rounded-lg text-xs font-bold"
                    >
                      <option value="customer">Customer</option>
                      <option value="staff">Staff</option>
                      <option value="owner">Owner</option>
                    </select>
                  </td>
                  <td className={m.is_active ? 'text-emerald-700 font-bold' : 'text-red-600 font-bold'}>{m.is_active ? 'Active' : 'Deactivated'}</td>
                  <td className="text-right">
                    <button
                      disabled={busy === m.id}
                      onClick={() => act(m.id, () => setUserActive(m.id, !m.is_active), m.is_active ? 'Access revoked' : 'Access restored')}
                      className="px-2.5 py-1 border border-brand-border rounded-lg text-[11px] font-bold"
                    >
                      {m.is_active ? 'Deactivate' : 'Reactivate'}
                    </button>
                  </td>
                </tr>
              );
            })}
            {team.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-brand-muted">No matching accounts.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-brand-border space-y-3">
        <div className="flex items-center gap-2">
          <ScrollText className="w-5 h-5 text-brand-green" />
          <h2 className="text-base font-black text-brand-dark">Audit log (latest 200)</h2>
        </div>
        <ul className="divide-y divide-brand-border text-xs max-h-[420px] overflow-y-auto">
          {audit.map((a) => (
            <li key={a.id} className="py-2 flex flex-wrap justify-between gap-2">
              <span>
                <strong>{a.action}</strong> on {a.entity_type} {a.details?.order_number ?? a.entity_id?.slice(0, 8) ?? ''}
                <span className="text-brand-muted"> by {nameOf(a.actor_id)}</span>
              </span>
              <span className="text-brand-muted">{new Date(a.created_at).toLocaleString('en-IN')}</span>
            </li>
          ))}
          {audit.length === 0 && <li className="py-6 text-center text-brand-muted">No audit events yet.</li>}
        </ul>
      </div>
    </div>
  );
};
