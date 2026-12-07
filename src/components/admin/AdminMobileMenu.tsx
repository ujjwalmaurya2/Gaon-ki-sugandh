import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Search, X, Store } from 'lucide-react';

export interface AdminNavItem { id: string; label: string; icon: ReactNode; badge?: string; badgeColor?: string }

export function AdminMobileMenu({ items, active, onSelect, onClose, onStore }: {
  items: AdminNavItem[]; active: string; onSelect: (id: string) => void; onClose: () => void; onStore: () => void;
}) {
  const [search, setSearch] = useState('');
  const dialog = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current();
      if (event.key !== 'Tab') return;
      const fields = [...(dialog.current?.querySelectorAll<HTMLElement>('button,input') ?? [])].filter(field => field.getClientRects().length && !field.hasAttribute('disabled'));
      const first = fields[0], last = fields.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    window.addEventListener('keydown', key);
    const mobile = window.matchMedia('(max-width: 767px)');
    const resize = () => { if (!mobile.matches) close.current(); };
    mobile.addEventListener('change', resize);
    return () => { document.body.style.overflow = overflow; window.removeEventListener('keydown', key); mobile.removeEventListener('change', resize); previous?.focus(); };
  }, []);
  return <div className="fixed inset-0 z-50 md:hidden bg-black/50 backdrop-blur-sm flex" onClick={onClose}>
    <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="admin-menu-title" onClick={event => event.stopPropagation()} className="admin-mobile-menu bg-white w-[min(360px,92vw)] h-[100dvh] flex flex-col shadow-2xl">
      <div className="p-4 border-b space-y-3 shrink-0"><div className="flex justify-between items-center"><div><h2 id="admin-menu-title" className="font-black">Manage your store</h2><p className="text-xs text-brand-muted mt-1">Choose a section</p></div><button aria-label="Close admin menu" onClick={onClose} className="p-3 rounded-xl border"><X className="w-5 h-5"/></button></div>
        <label className="flex items-center gap-2 border rounded-xl px-3"><Search className="w-4 h-4 text-brand-muted"/><input aria-label="Find admin section" placeholder="Find a section…" value={search} onChange={event => setSearch(event.target.value)} className="w-full min-w-0 py-3 text-base outline-none"/></label>
      </div>
      <nav aria-label="All admin sections" className="flex-1 min-h-0 overflow-y-auto p-3 grid grid-cols-2 content-start gap-2">
        {items.filter(item => item.label.toLowerCase().includes(search.toLowerCase())).map(item => <button key={item.id} aria-current={active === item.id ? 'page' : undefined} onClick={() => onSelect(item.id)} className={`min-h-[76px] p-3 rounded-2xl border flex flex-col items-start gap-2 text-left text-xs font-bold ${active === item.id ? 'bg-brand-green text-white border-brand-green' : 'bg-white text-brand-dark border-brand-border'}`}>
          <span className="flex items-center justify-between w-full gap-2">{item.icon}{item.badge && <span className={`rounded-full px-2 py-1 text-[10px] ${item.badgeColor || 'bg-brand-yellow text-brand-dark'}`}>{item.badge}</span>}</span><span>{item.label}</span>
        </button>)}
        {!items.some(item => item.label.toLowerCase().includes(search.toLowerCase())) && <p className="col-span-2 text-sm p-4 text-brand-muted">No matching sections. Try another name.</p>}
      </nav>
      <div className="p-3 border-t shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]"><button onClick={onStore} className="w-full flex items-center justify-center gap-2 min-h-12 rounded-xl bg-brand-yellow font-bold text-sm"><Store className="w-4 h-4"/>View customer store</button></div>
    </div>
  </div>;
}
