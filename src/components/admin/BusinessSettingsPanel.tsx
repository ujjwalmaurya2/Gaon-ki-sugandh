import { useEffect, useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { emptyBusiness, fetchBusinessSettings, saveBusinessSettings, type BusinessSettings } from '../../services/business';

export function BusinessSettingsPanel() {
  const { showToast } = useStore();
  const [form, setForm] = useState<BusinessSettings>(emptyBusiness);
  const [loaded, setLoaded] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const load = async () => { try { setForm(await fetchBusinessSettings()); setLoaded(true); setError(''); } catch { setError('Business settings are unavailable. Apply migration 17, then retry.'); } };
  useEffect(() => { void load(); }, []);
  return <section className="bg-white p-5 rounded-2xl border border-brand-border space-y-3 text-xs">
    <h3 className="font-black text-base">Legal identity, receipts & policies</h3>
    <p className="text-brand-muted">These details are public. Enter owner-approved information only. Never enter PAN, bank details, passwords or API secrets.</p>
    {error && <p role="alert">{error} <button onClick={load} className="underline">Retry</button></p>}
    {loaded && <form onSubmit={async e => { e.preventDefault(); if (busy) return; setBusy(true); try { await saveBusinessSettings(form); showToast('Business details and policies saved', 'success'); } catch (e) { showToast((e as Error).message, 'error'); } finally { setBusy(false); } }} className="space-y-3">
      <label className="block font-bold">Legal business name<input maxLength={160} value={form.legal_name} onChange={e => setForm({ ...form, legal_name: e.target.value })} className="block w-full border rounded-xl p-2 mt-1" /></label>
      <label className="block font-bold">Website URL<input type="url" placeholder="https://gaon-ki-sugandh.vercel.app" value={form.website_url} onChange={e => setForm({ ...form, website_url: e.target.value })} className="block w-full border rounded-xl p-2 mt-1" /></label>
      <label className="flex gap-2 items-start"><input type="checkbox" checked={form.identity_confirmed} onChange={e => setForm({ ...form, identity_confirmed: e.target.checked })} />I confirm this legal identity and its relationship to the brand and merchant account.</label>
      {!form.identity_confirmed && <p className="p-3 rounded-xl bg-amber-50 text-amber-900">Legal identity has not been confirmed by the owner. Confirm proprietor/business/bank ownership with Razorpay; the website does not verify KYC.</p>}
      <label className="block font-bold">Receipt footer message<input maxLength={300} value={form.receipt_note} onChange={e => setForm({ ...form, receipt_note: e.target.value })} className="block w-full border rounded-xl p-2 mt-1" /></label>
      {([['terms', 'Terms & conditions'], ['privacy', 'Privacy policy'], ['refunds', 'Returns, refunds & cancellation'], ['shipping', 'Shipping & delivery']] as const).map(([key, label]) => <label key={key} className="block font-bold">{label}<textarea maxLength={20000} rows={5} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} className="block w-full border rounded-xl p-2 mt-1 font-normal" /><span className="font-normal text-brand-muted">Plain text. Leave blank until approved; blank policies are not published.</span></label>)}
      <button disabled={busy} className="px-4 py-2 rounded-xl bg-brand-green text-white font-bold disabled:opacity-50">{busy ? 'Saving…' : 'Save business details & policies'}</button>
    </form>}
  </section>;
}
