import { useCallback, useEffect, useRef, useState } from 'react';
import { posQrRequest, confirmedQrSale, type PosQrView } from '../../services/posQr';
import type { OfflineSale } from '../../types';

export function PosQrPanel({
  billKey,
  start,
  onPaid,
  onCancelled,
}: {
  billKey: string;
  start?: Record<string, unknown>;
  onPaid: (sale: OfflineSale) => void;
  onCancelled: () => void;
}) {
  const [view, setView] = useState<PosQrView | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [now, setNow] = useState(Date.now),
    [imageFailed, setImageFailed] = useState(false);
  const running = useRef(false),
    alive = useRef(true),
    finished = useRef(false),
    startRef = useRef(start),
    paidRef = useRef(onPaid);
  useEffect(() => {
    paidRef.current = onPaid;
  }, [onPaid]);
  const request = useCallback(
    async (action: 'create' | 'status' | 'cancel') => {
      if (running.current || finished.current) return;
      running.current = true;
      if (alive.current) setBusy(true);
      try {
        const result = await posQrRequest({
          action,
          key: billKey,
          ...(action === 'create' ? startRef.current : {}),
        });
        if (!alive.current) return;
        setView(result);
        setError('');
        const sale = confirmedQrSale(result);
        if (sale) {
          finished.current = true;
          paidRef.current(sale);
        }
      } catch (e) {
        if (alive.current) setError(e instanceof Error ? e.message : 'Could not check payment.');
      } finally {
        running.current = false;
        if (alive.current) setBusy(false);
      }
    },
    [billKey],
  );
  useEffect(() => {
    alive.current = true;
    void request(startRef.current ? 'create' : 'status');
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) void request('status');
    }, 3000);
    const clock = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      alive.current = false;
      clearInterval(poll);
      clearInterval(clock);
    };
  }, [request]);
  const closed =
    view?.status === 'cancelled' && !['paid', 'partially_refunded'].includes(view.payment_status);
  const seconds = view?.close_by
    ? Math.max(0, Math.ceil((new Date(view.close_by).getTime() - now) / 1000))
    : null;
  return (
    <section
      className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3 text-center"
      aria-label="Razorpay QR payment"
    >
      <div>
        <h5 className="font-black text-brand-dark">
          {closed ? 'QR payment closed' : 'Scan & pay with any UPI app'}
        </h5>
        <p className="text-xs text-brand-muted mt-1">
          Razorpay securely confirms the payment. No UTR entry needed.
        </p>
      </div>
      {view?.order_number && (
        <p className="text-xs font-bold">
          Bill {view.order_number} · ₹{(view.total_paise / 100).toFixed(2)}
        </p>
      )}
      {view?.mode === 'test' && (
        <p className="rounded-lg bg-amber-100 p-2 text-xs font-bold text-amber-900">
          TEST MODE — not a real customer payment
        </p>
      )}
      {!closed && view?.image_url && !view.issue && seconds !== 0 && (
        <div className="mx-auto w-fit rounded-2xl border bg-white p-3 shadow-sm">
          <img
            src={view.image_url}
            alt={`Razorpay UPI QR for bill ${view.order_number}`}
            onError={() => setImageFailed(true)}
            referrerPolicy="no-referrer"
            className="h-52 w-52 object-contain"
          />
        </div>
      )}
      {imageFailed && view?.image_url && (
        <a
          href={view.image_url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-brand-green underline text-xs"
        >
          Open Razorpay QR image
        </a>
      )}
      {!view && !error && (
        <p role="status" className="py-6 text-sm">
          {start ? 'Creating a secure QR for this bill…' : 'Recovering your QR bill…'}
        </p>
      )}
      {view && !closed && !view.issue && (
        <p role="status" className="text-sm font-bold text-brand-green">
          {view.qr_id
            ? seconds === 0
              ? 'QR time ended. Checking final payment status…'
              : `Waiting for payment${seconds === null ? '' : ` · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`}`
            : 'Recovering QR creation. Please wait…'}
        </p>
      )}
      {(error || view?.issue) && (
        <p
          role="alert"
          className="rounded-xl bg-amber-100 p-3 text-xs font-semibold text-amber-950"
        >
          {error || view?.issue}
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        {!closed && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void request('status')}
            className="rounded-xl border bg-white px-3 py-2 text-xs font-bold disabled:opacity-50"
          >
            {busy ? 'Checking…' : 'Check payment now'}
          </button>
        )}
        {!closed && view?.payment_status !== 'paid' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void request('cancel')}
            className="rounded-xl border bg-white px-3 py-2 text-xs font-bold disabled:opacity-50"
          >
            Close QR & return to bill
          </button>
        )}
        {closed && (
          <button
            type="button"
            onClick={onCancelled}
            className="rounded-xl bg-brand-green px-4 py-2 text-xs font-bold text-white"
          >
            Return to bill
          </button>
        )}
      </div>
      <p className="text-[10px] text-brand-muted">
        Keep this bill open until confirmation. A pending payment must be checked before collecting
        money again.
      </p>
    </section>
  );
}
