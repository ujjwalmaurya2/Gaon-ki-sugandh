import { useMemo, useState } from 'react';
import { Barcode, Printer, Search } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { generateMissingBarcodes, assignBarcode } from '../../services/barcodes';
import { BarcodeLabels } from './BarcodeLabels';
import { BarcodeGraphic } from './BarcodeGraphic';
export function BarcodesTab({ candidate = '' }: { candidate?: string }) {
  const { adminProducts: products, isOwner, refreshCatalogue, showToast } = useStore();
  const [query, setQuery] = useState(''),
    [selected, setSelected] = useState<Set<string>>(new Set()),
    [busy, setBusy] = useState(false),
    [progress, setProgress] = useState(''),
    [preview, setPreview] = useState(false);
  const [width, setWidth] = useState(70),
    [height, setHeight] = useState(40),
    [copies, setCopies] = useState(1);
  const [editId, setEditId] = useState(''),
    [external, setExternal] = useState(candidate),
    [reason, setReason] = useState('');
  const all = useMemo(
    () => products.flatMap((product) => product.variants.map((variant) => ({ product, variant }))),
    [products],
  );
  const visible = all.filter(({ product: p, variant: v }) =>
    [p.name, p.hindiName, p.category, v.name, v.sku, v.barcodeValue || ''].some((t) =>
      t.toLowerCase().includes(query.toLowerCase()),
    ),
  );
  const eligible = all.filter((x) => x.product.isAvailable && x.variant.isActive !== false);
  const missing = eligible.filter((x) => !x.variant.barcodeValue);
  const chosen = eligible.filter((x) => selected.has(x.variant.id) && x.variant.barcodeValue);
  if (!isOwner) return null;
  const generate = async (ids: string[] | null) => {
    const count = missing.filter((x) => !ids || ids.includes(x.variant.id)).length;
    if (!count) {
      setProgress('No missing barcodes in this selection. Existing codes stay unchanged.');
      return;
    }
    if (
      !window.confirm(
        `Generate ${count} missing pack barcodes? Existing assignments will be preserved.`,
      )
    )
      return;
    setBusy(true);
    let generated = 0;
    try {
      for (;;) {
        const data = await generateMissingBarcodes(ids);
        generated += data.generated;
        setProgress(`${generated} generated · ${data.remaining} remaining`);
        if (!data.remaining || !data.generated) break;
      }
      await refreshCatalogue();
      showToast(`${generated} barcodes generated`, 'success');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not generate barcodes', 'error');
    } finally {
      setBusy(false);
    }
  };
  const assign = async (regenerate: boolean) => {
    if (!editId || reason.trim().length < 5) {
      showToast('Select a pack and enter a reason of at least 5 characters.', 'warning');
      return;
    }
    if (
      !window.confirm(
        'Replace this pack’s barcode? Old labels will stop matching. This identifier cannot be reused.',
      )
    )
      return;
    setBusy(true);
    try {
      await assignBarcode(editId, regenerate ? null : external, reason);
      await refreshCatalogue();
      setEditId('');
      setReason('');
      showToast('Barcode assigned. Print new labels for this pack.', 'success');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Assignment failed', 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-black flex gap-2 items-center">
          <Barcode className="text-brand-green" /> Barcode Management
        </h2>
        <p className="text-xs text-brand-muted mt-2">
          One internal CODE128 per pack/SKU. These are not GS1-issued retail numbers.
        </p>
      </div>
      <div className="bg-white border rounded-2xl p-4 space-y-3">
        <div className="flex gap-3 flex-wrap items-center">
          <span className="text-sm font-bold">
            {eligible.length} eligible packs · {missing.length} missing
          </span>
          <button
            disabled={busy || !missing.length}
            onClick={() => void generate(null)}
            className="px-4 py-2 bg-brand-green text-white rounded-xl text-xs font-bold disabled:opacity-40"
          >
            Preview & generate missing
          </button>
          <button
            disabled={busy || !selected.size}
            onClick={() => void generate([...selected])}
            className="border rounded-xl px-4 py-2 text-xs font-bold"
          >
            Generate missing in selection
          </button>
        </div>
        <p role="status" className="text-xs text-brand-green">
          {busy ? 'Working… ' : ''}
          {progress}
        </p>
        <progress aria-label="Barcode generation progress" hidden={!busy} className="w-full" />
      </div>
      <div className="bg-white p-4 border rounded-2xl space-y-3">
        <label className="flex items-center gap-2 text-sm">
          <Search size={16} />
          <input
            aria-label="Search barcode catalogue"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name, SKU, category or exact barcode"
            className="w-full p-2 border rounded-lg"
          />
        </label>
        <div className="flex flex-wrap gap-3 items-end text-xs">
          <label>
            Width (mm)
            <input
              type="number"
              min="50"
              max="90"
              value={width}
              onChange={(e) => setWidth(Number(e.target.value))}
              className="block w-20 border p-2 rounded-lg"
            />
          </label>
          <label>
            Height (mm)
            <input
              type="number"
              min="35"
              max="65"
              value={height}
              onChange={(e) => setHeight(Number(e.target.value))}
              className="block w-20 border p-2 rounded-lg"
            />
          </label>
          <label>
            Copies per pack
            <input
              type="number"
              min="1"
              max="20"
              value={copies}
              onChange={(e) =>
                setCopies(Math.max(1, Math.min(20, Math.floor(Number(e.target.value) || 1))))
              }
              className="block w-20 border p-2 rounded-lg"
            />
          </label>
          <button
            onClick={() =>
              setSelected(
                new Set(eligible.filter((x) => x.variant.barcodeValue).map((x) => x.variant.id)),
              )
            }
            className="border p-2 rounded-lg"
          >
            Select all eligible
          </button>
          <button onClick={() => setSelected(new Set())} className="border p-2 rounded-lg">
            Clear selection
          </button>
          <button
            disabled={
              !chosen.length ||
              chosen.length * copies > 1000 ||
              width < 50 ||
              width > 90 ||
              height < 35 ||
              height > 65
            }
            onClick={() => setPreview(true)}
            className="flex gap-2 bg-brand-green text-white p-3 rounded-xl font-bold disabled:opacity-40"
          >
            <Printer size={15} />
            Preview {chosen.length * copies} labels
          </button>
        </div>
        <p className="text-[11px] text-brand-muted">
          Maximum 1,000 labels per preview. Print dialog supports Save as PDF; cancelling it does
          not mark labels as physically printed.
        </p>
      </div>
      <div className="overflow-auto bg-white border rounded-2xl">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-brand-bg text-left">
              <th className="p-3">Select</th>
              <th>Product / Pack</th>
              <th>SKU</th>
              <th>CODE128</th>
              <th>Status / Action</th>
            </tr>
          </thead>
          <tbody>
            {visible.map(({ product: p, variant: v }) => (
              <tr key={v.id} className="border-t">
                <td className="p-3">
                  <input
                    type="checkbox"
                    aria-label={`Select ${p.name} ${v.name}`}
                    checked={selected.has(v.id)}
                    disabled={!p.isAvailable || v.isActive === false}
                    onChange={(e) =>
                      setSelected((s) => {
                        const n = new Set(s);
                        if (e.target.checked) n.add(v.id);
                        else n.delete(v.id);
                        return n;
                      })
                    }
                  />
                </td>
                <td className="p-3">
                  <strong>{p.name}</strong>
                  <br />
                  {v.name}
                  <br />
                  {p.category}
                </td>
                <td className="p-3">{v.sku}</td>
                <td className="p-3 min-w-44">
                  {v.barcodeValue ? (
                    <>
                      <div className="w-40 h-10">
                        <BarcodeGraphic value={v.barcodeValue} />
                      </div>
                      <code className="block mt-2">{v.barcodeValue}</code>
                    </>
                  ) : (
                    <span>Missing</span>
                  )}
                </td>
                <td className="p-3">
                  <span>{p.isAvailable && v.isActive !== false ? 'Active' : 'Inactive'}</span>
                  <button
                    disabled={busy}
                    className="block text-brand-green underline mt-2"
                    onClick={() => {
                      setEditId(v.id);
                      setExternal(candidate);
                    }}
                  >
                    Manage
                  </button>
                  {!v.barcodeValue && (
                    <button
                      disabled={busy}
                      onClick={() => void generate([v.id])}
                      className="block underline mt-2"
                    >
                      Generate
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section className="bg-white border rounded-2xl p-4 space-y-3">
        <h3 className="font-bold">Assign an existing code or regenerate</h3>
        <p className="text-xs text-brand-muted">
          Use existing external packaging codes only if assigned legitimately to this pack. GKS is
          reserved for generated internal identifiers. Changes are audited.
        </p>
        <label className="block text-xs">
          Pack
          <select
            value={editId}
            onChange={(e) => setEditId(e.target.value)}
            className="block border rounded-xl p-2 w-full mt-1"
          >
            <option value="">Choose pack</option>
            {all.map((x) => (
              <option value={x.variant.id} key={x.variant.id}>
                {x.product.name} · {x.variant.name} · {x.variant.sku}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs">
          Existing external barcode
          <input
            value={external}
            onChange={(e) => setExternal(e.target.value)}
            maxLength={64}
            className="block border rounded-xl p-2 w-full mt-1"
          />
        </label>
        <label className="block text-xs">
          Reason
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            minLength={5}
            maxLength={200}
            className="block border rounded-xl p-2 w-full mt-1"
          />
        </label>
        <div className="flex gap-3 text-xs font-bold">
          <button
            disabled={busy || !editId || !external}
            onClick={() => void assign(false)}
            className="border rounded-xl p-3"
          >
            Assign external code
          </button>
          <button
            disabled={busy || !editId}
            onClick={() => void assign(true)}
            className="border rounded-xl p-3"
          >
            Generate replacement internal code
          </button>
        </div>
      </section>
      {preview && (
        <BarcodeLabels
          items={chosen}
          width={width}
          height={height}
          copies={copies}
          onClose={() => setPreview(false)}
        />
      )}
    </div>
  );
}
