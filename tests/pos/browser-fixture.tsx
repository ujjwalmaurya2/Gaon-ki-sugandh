import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import { PosTab } from '../../src/components/admin/PosTab';
import { BarcodesTab } from '../../src/components/admin/BarcodesTab';
import '../../src/index.css';
export function Fixture() {
  const [tab, setTab] = useState('pos'),
    [toast, setToast] = useState(''),
    [candidate, setCandidate] = useState('');
  useEffect(() => {
    const listener = (e: any) => setToast(e.detail);
    window.addEventListener('fixture-toast', listener);
    return () => window.removeEventListener('fixture-toast', listener);
  }, []);
  return (
    <main className="p-5">
      <p className="bg-amber-50 p-2 mb-3">
        LOCAL ACCEPTANCE FIXTURE — simulated backend, no live payments or stock.
      </p>
      <nav className="flex gap-5 mb-4">
        <button onClick={() => setTab('pos')}>Open POS</button>
        <button onClick={() => setTab('labels')}>Open barcode labels</button>
        <button onClick={() => fetch('/fixture/drop-next')}>Drop next checkout response</button>
      </nav>
      <p role="alert">{toast}</p>
      <div hidden={tab !== 'pos'}>
        <PosTab
          active={tab === 'pos'}
          onAssignBarcode={(code) => {
            setCandidate(code);
            setTab('labels');
          }}
        />
      </div>
      {tab === 'labels' && <BarcodesTab candidate={candidate} />}
    </main>
  );
}
createRoot(document.getElementById('root')!).render(<Fixture />);
