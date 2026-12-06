import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import { PosTab } from '../../src/components/admin/PosTab';
import { BarcodesTab } from '../../src/components/admin/BarcodesTab';
import { BusinessReportsPanel } from '../../src/components/admin/BusinessReportsPanel';
import { BusinessSettingsPanel } from '../../src/components/admin/BusinessSettingsPanel';
import { PolicyLinks } from '../../src/components/store/PolicyLinks';
import { InventoryTab } from '../../src/components/admin/InventoryTab';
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
        <button onClick={() => setTab('reports')}>Open detailed reports</button>
        <button onClick={() => setTab('business')}>Open business settings</button>
        <button onClick={() => setTab('inventory')}>Open inventory</button>
        <button onClick={() => fetch('/fixture/drop-next')}>Drop next checkout response</button>
        <button onClick={() => fetch('/fixture/qr-paid')}>Simulate QR payment captured</button>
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
      {tab === 'reports' && <BusinessReportsPanel />}
      {tab === 'business' && <><BusinessSettingsPanel /><PolicyLinks /></>}
      {tab === 'inventory' && <InventoryTab />}
    </main>
  );
}
createRoot(document.getElementById('root')!).render(<Fixture />);
