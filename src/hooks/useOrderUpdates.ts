import { useEffect, useRef, useState } from 'react';

// Poll only while visible, refresh on reconnect/focus, and discard responses from old accounts/pages.
export function useOrderUpdates<T>(key: string | null, load: () => Promise<T>) {
  const loader = useRef(load);
  loader.current = load;
  const [revision, setRevision] = useState(0);
  const [record, setRecord] = useState<{ key: string; data?: T; error: string; loading: boolean; updatedAt?: number } | null>(null);
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    let pending = false;
    const run = async () => {
      if (cancelled || pending) return;
      pending = true;
      setRecord(old => ({ ...(old?.key === key ? old : {}), key, loading: true, error: '' }));
      try {
        const data = await loader.current();
        if (!cancelled) setRecord({ key, data, error: '', loading: false, updatedAt: Date.now() });
      } catch (error) {
        if (!cancelled) setRecord(old => ({ ...(old?.key === key ? old : {}), key, loading: false,
          error: error instanceof Error ? error.message : 'Could not load orders' }));
      } finally { pending = false; }
    };
    const refreshVisible = () => { if (document.visibilityState === 'visible') void run(); };
    void run();
    const timer = window.setInterval(refreshVisible, 20000);
    window.addEventListener('focus', refreshVisible);
    window.addEventListener('online', refreshVisible);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshVisible);
      window.removeEventListener('online', refreshVisible);
      document.removeEventListener('visibilitychange', refreshVisible);
    };
  }, [key, revision]);
  const current = key && record?.key === key ? record : null;
  return { data: current?.data, loading: current?.loading ?? Boolean(key), error: current?.error ?? '',
    updatedAt: current?.updatedAt, refresh: () => setRevision(n => n + 1) };
}
