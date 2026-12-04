import { useEffect, useRef, useState } from 'react';
import { ScanBarcode } from 'lucide-react';
import { HidScanBuffer, isEditingTarget, normalizeBarcode } from '../../pos/scanner';
export function PosScanner({
  active,
  onScan,
  onManual,
  onAssign,
}: {
  active: boolean;
  onScan: (code: string) => Promise<void>;
  onManual: () => void;
  onAssign?: (code: string) => void;
}) {
  const [value, setValue] = useState(''),
    [status, setStatus] = useState('Ready to scan'),
    [unknown, setUnknown] = useState(''),
    [suffix, setSuffix] = useState<'Enter' | 'Tab'>('Enter');
  const input = useRef<HTMLInputElement>(null),
    queue = useRef(Promise.resolve()),
    scan = useRef(onScan),
    mounted = useRef(true),
    activeRef = useRef(active);
  useEffect(() => {
    scan.current = onScan;
    activeRef.current = active;
  }, [onScan, active]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const enqueue = (raw: string) => {
    let code: string;
    try {
      code = normalizeBarcode(raw);
    } catch (e) {
      setStatus((e as Error).message);
      return;
    }
    setValue('');
    setStatus('Scan received — looking up pack…');
    setUnknown('');
    queue.current = queue.current.then(async () => {
      if (!mounted.current || !activeRef.current) return;
      try {
        await scan.current(code);
        if (mounted.current) setStatus('Product added successfully · Ready to scan');
      } catch (e) {
        if (mounted.current) {
          const message = e instanceof Error ? e.message : 'Scan failed';
          setStatus(message);
          if (/Barcode not found/i.test(message)) setUnknown(code);
        }
      }
    });
  };
  const enqueueRef = useRef(enqueue);
  useEffect(() => {
    enqueueRef.current = enqueue;
  });
  useEffect(() => {
    if (!active) return;
    const buffer = new HidScanBuffer();
    const key = (event: KeyboardEvent) => {
      const code = buffer.accept(event, isEditingTarget(event.target), suffix);
      if (code) {
        event.preventDefault();
        enqueueRef.current(code);
      }
    };
    window.addEventListener('keydown', key);
    // Only claim initial focus when no intentional input is being edited.
    if (document.activeElement === document.body) input.current?.focus();
    return () => window.removeEventListener('keydown', key);
  }, [active, suffix]);
  return (
    <section
      className="rounded-2xl border border-brand-green/30 bg-emerald-50/70 p-4 space-y-3"
      aria-label="POS barcode scanner"
    >
      <div className="flex items-center gap-2">
        <ScanBarcode className="text-brand-green" size={20} />
        <h3 className="font-black text-sm">Scan a pack. Build the bill.</h3>
      </div>
      <p className="text-[11px] text-brand-muted">
        USB/Bluetooth keyboard-mode scanners supported. Physical connection cannot be detected;
        status reflects input activity.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (active) enqueue(value);
        }}
        className="flex flex-wrap gap-2"
      >
        <input
          ref={input}
          value={value}
          disabled={!active}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.repeat && (e.key === 'Enter' || e.key === 'Tab')) {
              e.preventDefault();
              return;
            }
            if (e.key === suffix) {
              e.preventDefault();
              if (value && active) enqueue(value);
            }
          }}
          aria-label="Scan or enter barcode"
          placeholder="Scan or enter exact barcode"
          maxLength={66}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className="min-w-0 flex-1 border border-brand-green/30 bg-white rounded-xl px-3 py-3 text-sm font-mono"
        />
        <button
          disabled={!active || !value}
          type="submit"
          className="bg-brand-green text-white rounded-xl px-4 text-xs font-bold disabled:opacity-40"
        >
          Add pack
        </button>
        <label className="text-[10px]">
          Scanner suffix
          <select
            value={suffix}
            onChange={(e) => setSuffix(e.target.value as 'Enter' | 'Tab')}
            className="block p-2 rounded-lg border bg-white"
          >
            <option>Enter</option>
            <option>Tab</option>
          </select>
        </label>
        <button
          type="button"
          disabled={!active}
          onClick={() => input.current?.focus()}
          className="border bg-white rounded-xl px-3 text-xs"
        >
          Focus scanner
        </button>
      </form>
      <p
        role="status"
        aria-live="polite"
        className={`text-xs font-semibold ${unknown ? 'text-amber-900' : 'text-brand-green'}`}
      >
        {active ? status : 'Scanner paused while reviewing or recording payment'}
      </p>
      {unknown && (
        <div className="flex flex-wrap gap-3 text-xs">
          <button className="underline font-bold" onClick={onManual}>
            Search catalogue manually
          </button>
          {onAssign && (
            <button className="underline font-bold" onClick={() => onAssign(unknown)}>
              Assign this code to a pack
            </button>
          )}
        </div>
      )}
    </section>
  );
}
