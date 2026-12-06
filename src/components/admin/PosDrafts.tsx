import { useCallback, useEffect, useRef, useState } from 'react';
import type { OfflineSaleItem, Product } from '../../types';
import { draftKey, makeDraft, parseDraftBook, restoreDraft, type DraftBook } from '../../pos/drafts';
export function PosDrafts({ account, items, products, locked, onRestore, onError }: { account: string; items: OfflineSaleItem[]; products: Product[]; locked: boolean; onRestore: (items: OfflineSaleItem[]) => void; onError: (message: string) => void }) {
  const [book, setBook] = useState<DraftBook>({ active: null, held: [] }), [ready, setReady] = useState(false), [storageError, setStorageError] = useState('');
  const initialized = useRef(false);
  const held = useRef<DraftBook['held']>([]);
  const [blockedRestore, setBlockedRestore] = useState(false);
  const write = useCallback((b: DraftBook) => { localStorage.setItem(draftKey(account), JSON.stringify(b)); held.current = b.held; setBook(b); setStorageError(''); }, [account]);
  useEffect(() => {
    if (initialized.current || !products.length) return;
    initialized.current = true;
    try {
      const b = parseDraftBook(localStorage.getItem(draftKey(account))); held.current = b.held; setBook(b);
      if (!locked) {
        try { onRestore(b.active ? restoreDraft(b.active, products) : []); }
        catch (e) { setBlockedRestore(true); setStorageError((e as Error).message); }
      }
    } catch { setStorageError('Draft storage is unavailable in this browser.'); }
    setReady(true);
  }, [account, products, locked, onRestore]);
  useEffect(() => {
    if (!ready || locked || blockedRestore) return;
    try { write({ held: held.current, active: items.length ? makeDraft(items) : null }); }
    catch { setStorageError('Draft could not be saved. Keep this tab open until the bill is resolved.'); }
  }, [items, ready, locked, blockedRestore, write]);
  const hold = () => {
    if (locked || !items.length) return;
    if (book.held.length >= 10) return onError('Up to 10 held bills can be saved. Resume or delete one first.');
    try { write({ active: null, held: [...book.held, makeDraft(items)] }); setBlockedRestore(false); onRestore([]); }
    catch { onError('Could not save the bill. The current cart has been kept.'); }
  };
  return <section className="rounded-xl border border-brand-border bg-white p-3 text-xs space-y-2">
    <div className="flex flex-wrap justify-between gap-2 items-center"><span className="font-bold">Saved drafts · {book.held.length} held</span><button disabled={locked || !ready || !items.length} onClick={hold} className="border rounded-lg px-3 py-2 disabled:opacity-40">Hold current bill</button></div>
    <p className="text-brand-muted">Saved on this browser for your account for 7 days. Drafts reserve no stock; prices and stock are checked again before payment.</p>
    {storageError && <p role="alert" className="text-amber-800">{storageError}</p>}
    {blockedRestore && <button disabled={locked} className="underline" onClick={() => { try { write({ ...book, active: null }); setBlockedRestore(false); onRestore([]); } catch { onError('Could not discard the saved draft.'); } }}>Discard unavailable active draft</button>}
    {book.held.map((d, index) => <div key={d.id} className="border-t pt-2 flex flex-wrap gap-3 items-center">
      <span className="mr-auto">Held {index + 1} · {d.items.reduce((n, i) => n + i.quantity, 0)} units · {new Date(d.savedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</span>
      <button disabled={locked || !!items.length || blockedRestore} className="text-brand-green font-bold disabled:opacity-40" onClick={() => {
        try { const restored = restoreDraft(d, products); write({ active: d, held: book.held.filter(x => x.id !== d.id) }); onRestore(restored); }
        catch (e) { onError((e as Error).message); }
      }}>Resume</button>
      <button disabled={locked} className="text-red-700 disabled:opacity-40" onClick={() => { if (confirm('Delete this unpaid draft? No sale or stock movement has been recorded.')) { try { write({ ...book, held: book.held.filter(x => x.id !== d.id) }); } catch { onError('Could not delete draft.'); } } }}>Delete</button>
    </div>)}
  </section>;
}
