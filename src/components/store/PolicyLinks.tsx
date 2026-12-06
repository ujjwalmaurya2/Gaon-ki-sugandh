import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fetchBusinessSettings, type BusinessSettings } from '../../services/business';
const policies = [['terms', 'Terms & conditions'], ['privacy', 'Privacy policy'], ['refunds', 'Returns & refunds'], ['shipping', 'Shipping & delivery']] as const;
type Policy = typeof policies[number][0];
export function PolicyLinks() {
  const [settings, setSettings] = useState<BusinessSettings | null>(null), [open, setOpen] = useState<Policy | null>(null);
  useEffect(() => { let active = true; fetchBusinessSettings().then(s => { if (active) setSettings(s); }).catch(() => {}); return () => { active = false; }; }, []);
  return <>
    <nav aria-label="Store policies" className="flex flex-wrap gap-x-5 gap-y-2 text-xs py-4">
      {policies.filter(([key]) => settings?.[key].trim()).map(([key, title]) => <button key={key} onClick={() => setOpen(key)} className="text-brand-muted hover:text-brand-green underline">{title}</button>)}
    </nav>
    {open && settings && <PolicyDialog title={policies.find(([key]) => key === open)![1]} text={settings[open]} onClose={() => setOpen(null)} />}
  </>;
}
function PolicyDialog({ title, text, onClose }: { title: string; text: string; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector('button')?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); if (e.key === 'Tab') { e.preventDefault(); ref.current?.querySelector('button')?.focus(); } };
    const overflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', key);
    return () => { document.body.style.overflow = overflow; window.removeEventListener('keydown', key); previous?.focus(); };
  }, [onClose]);
  return createPortal(<div className="fixed inset-0 z-[100] bg-black/50 p-4 flex items-center justify-center">
    <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="policy-title" className="w-full max-w-2xl max-h-[85dvh] overflow-y-auto rounded-2xl bg-white p-5">
      <div className="flex items-center justify-between gap-3"><h2 id="policy-title" className="font-black text-lg">{title}</h2><button onClick={onClose} className="border rounded-xl px-3 py-2">Close</button></div>
      <p className="whitespace-pre-wrap break-words mt-4 text-sm leading-relaxed">{text}</p>
    </div>
  </div>, document.body);
}
