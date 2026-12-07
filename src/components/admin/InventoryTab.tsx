import React, { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { adjustInventory, newKey, setInventoryCount, type ManualMovement } from '../../services/store';
import { downloadCsv } from '../../utils/csv';
import { 
  Package, 
  Plus, 
  Minus, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  ArrowUpRight, 
  ArrowDownRight, 
  RefreshCw, 
  Search,
  Sliders,
  History
} from 'lucide-react';

export const InventoryTab: React.FC = () => {
  const { 
    products, 
    adjustStock, 
    refreshCatalogue,
    refreshInventoryLog,
    inventoryLogs, 
    showToast 
  } = useStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'inventory' | 'history'>('inventory');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [movementExpanded, setMovementExpanded] = useState(false);
  const [editingStockItem, setEditingStockItem] = useState<{
    productId: string;
    variantId: string;
    name: string;
    currentStock: number;
  } | null>(null);

  const [exactStockInput, setExactStockInput] = useState<number>(0);
  const [countReason, setCountReason] = useState(''), [countKey, setCountKey] = useState(newKey), [countBusy, setCountBusy] = useState(false);
  const [movementVariant, setMovementVariant] = useState(''), [movementType, setMovementType] = useState<ManualMovement>('purchase'), [movementQuantity, setMovementQuantity] = useState('1'), [movementReason, setMovementReason] = useState(''), [movementBusy, setMovementBusy] = useState(false), [movementKey, setMovementKey] = useState(newKey);

  // Flatten products into variant rows
  const allInventoryRows = products.flatMap((product) =>
    product.variants.map((v) => ({
      productId: product.id,
      productName: product.name,
      category: product.category,
      variantId: v.id,
      variantName: v.name,
      sku: v.sku,
      stock: v.stock,
      onHand: v.onHand ?? v.stock,
      reserved: v.reserved ?? 0,
      lowStockThreshold: product.lowStockThreshold,
      sellingPrice: v.sellingPrice,
      image: product.image,
    }))
  );

  const filteredRows = allInventoryRows.filter(
    (row) =>
      (stockFilter === 'all' || (stockFilter === 'low' ? row.stock <= row.lowStockThreshold : row.stock <= 0)) && (
      row.productName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      row.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      row.variantName.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const lowStockRows = allInventoryRows.filter(
    (row) => row.stock <= row.lowStockThreshold
  );

  const handleOpenSetExact = (row: typeof allInventoryRows[0]) => {
    setEditingStockItem({
      productId: row.productId,
      variantId: row.variantId,
      name: `${row.productName} (${row.variantName})`,
      currentStock: row.onHand,
    });
    setExactStockInput(row.onHand);
    setCountReason(''); setCountKey(newKey());
  };

  const handleSaveExact = async () => {
    if (!editingStockItem) return;
    if (countReason.trim().length < 3) { showToast('Enter a count correction reason (at least 3 characters).', 'warning'); return; }
    setCountBusy(true);
    try { await setInventoryCount(editingStockItem.variantId, editingStockItem.currentStock, exactStockInput, countReason.trim(), countKey); setEditingStockItem(null); showToast('Physical count recorded', 'success'); await Promise.all([refreshCatalogue(), refreshInventoryLog()]); }
    catch (e) { showToast((e as Error).message, 'error'); }
    finally { setCountBusy(false); }
  };

  const quickAdjust = (row: typeof allInventoryRows[0], change: number) => {
    const reason = prompt(`Reason for ${change > 0 ? '+' : ''}${change} units: ${row.productName} (${row.variantName})`);
    if (!reason || reason.trim().length < 3) return;
    void adjustStock(row.productId, row.variantId, change, reason.trim(), 'adjustment');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="hidden md:block">
          <h2 className="text-xl sm:text-2xl font-black text-brand-dark tracking-tight">
            Inventory & Stock Engine
          </h2>
          <p className="text-xs text-brand-muted">
            Live stock movements synchronized with customer orders and immediate storefront updates.
          </p>
        </div>

        {/* View Toggle */}
        <div className="flex flex-wrap items-center gap-2 bg-brand-bg p-1 rounded-xl border border-brand-border">
          <button
            onClick={() => setActiveTab('inventory')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'inventory'
                ? 'bg-brand-green text-white shadow-xs'
                : 'text-brand-muted hover:text-brand-dark'
            }`}
          >
            Active Stock ({allInventoryRows.length})
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'history'
                ? 'bg-brand-green text-white shadow-xs'
                : 'text-brand-muted hover:text-brand-dark'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Movement Logs ({inventoryLogs.length})</span>
          </button>
        </div>
      </div>

      {/* Low Stock Warning Banner if any */}
      {lowStockRows.length > 0 && activeTab === 'inventory' && (
        <div className="hidden md:flex p-4 bg-amber-50 border border-amber-300 rounded-2xl gap-3 items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-black text-amber-900">
                {lowStockRows.length} Product Variants Reached Low-Stock Threshold!
              </h4>
              <p className="text-[11px] text-amber-800">
                Replenish units below to avoid customer stock-outs on the storefront.
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              // Quick bulk restock all low stock items by +20
              lowStockRows.forEach((r) => {
                adjustStock(r.productId, r.variantId, 20, 'Bulk restock', 'purchase');
              });
              showToast('Restocked all low items with +20 units', 'success');
            }}
            className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black shadow-xs shrink-0"
          >
            Restock All (+20)
          </button>
        </div>
      )}
      {lowStockRows.length > 0 && activeTab === 'inventory' && <div className="md:hidden flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"><span className="flex items-center gap-2 font-bold"><AlertTriangle className="w-4 h-4 shrink-0"/>{lowStockRows.length} packs need restocking</span><button onClick={() => setStockFilter('low')} className="font-bold underline shrink-0 px-2">Review stock</button></div>}

      {/* Main Content: Inventory Table OR History Log */}
      {activeTab === 'inventory' && <form onSubmit={async e => {
        e.preventDefault(); if (movementBusy) return;
        const quantity = Number(movementQuantity);
        if (!Number.isInteger(quantity) || !quantity || Math.abs(quantity) > 100000 || (movementType !== 'adjustment' && quantity < 0)) { showToast('Enter a valid whole-unit quantity.', 'warning'); return; }
        setMovementBusy(true);
        try { await adjustInventory(movementVariant, movementType, quantity, movementReason.trim(), movementKey); setMovementKey(newKey()); setMovementReason(''); showToast('Stock movement recorded', 'success'); await Promise.all([refreshCatalogue(), refreshInventoryLog()]); }
        catch (e) { showToast((e as Error).message, 'error'); }
        finally { setMovementBusy(false); }
      }} data-expanded={movementExpanded} className="admin-stock-movement bg-white border rounded-2xl p-4 space-y-3 text-xs">
        <h3 className="font-black hidden md:block">Record stock receipt, damage, expiry or return</h3>
        <button type="button" onClick={() => setMovementExpanded(value => !value)} aria-expanded={movementExpanded} className="md:hidden flex items-center justify-between gap-2 w-full text-left font-bold text-brand-green"><span>Record stock movement</span><span>{movementExpanded ? '− Close' : '+ Open'}</span></button>
        <fieldset disabled={movementBusy} className="flex flex-wrap gap-3 items-end">
          <label>Pack<select required value={movementVariant} onChange={e => { setMovementVariant(e.target.value); setMovementKey(newKey()); }} className="block max-w-64 border p-2 rounded-lg"><option value="">Choose pack</option>{allInventoryRows.map(r => <option key={r.variantId} value={r.variantId}>{r.productName} · {r.variantName}</option>)}</select></label>
          <label>Movement<select value={movementType} onChange={e => { setMovementType(e.target.value as ManualMovement); setMovementKey(newKey()); }} className="block border p-2 rounded-lg"><option value="purchase">Purchase / stock in</option><option value="damage">Damaged / expired / loss (stock out)</option><option value="return">Physical customer return (stock in)</option><option value="adjustment">Count correction (+ or −)</option></select></label>
          <label>Whole units<input required type="number" step="1" min={movementType === 'adjustment' ? -100000 : 1} max={100000} value={movementQuantity} onChange={e => { setMovementQuantity(e.target.value); setMovementKey(newKey()); }} className="block w-28 border p-2 rounded-lg" /></label>
          <label className="flex-1 min-w-48">Reason / supplier / return reference<input required minLength={3} maxLength={500} value={movementReason} onChange={e => setMovementReason(e.target.value)} className="block w-full border p-2 rounded-lg" /></label>
          <button className="px-4 py-2 rounded-xl bg-brand-green text-white font-bold">{movementBusy ? 'Saving…' : 'Record movement'}</button>
          {lowStockRows.length > 0 && <button type="button" className="md:hidden px-4 py-2 border border-amber-300 rounded-xl text-amber-900 font-bold" onClick={() => {
            if (!confirm(`Add 20 units to each of ${lowStockRows.length} low-stock packs? Record only stock physically received.`)) return;
            lowStockRows.forEach(row => { void adjustStock(row.productId, row.variantId, 20, 'Bulk restock', 'purchase'); });
          }}>Restock all low packs (+20)</button>}
        </fieldset>
        <p className="text-brand-muted">Damage/expiry removes physical stock. Returns here record goods only, without issuing a refund. Do not restock the same return again through order reversal.</p>
      </form>}
      {activeTab === 'inventory' ? (
        <div className="space-y-4">
          {/* Search bar */}
          <div className="relative max-w-sm">
            <Search className="w-3.5 h-3.5 text-brand-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by product, variant, or SKU..."
              className="w-full pl-8 pr-3 py-2 bg-white border border-brand-border rounded-xl text-xs outline-none focus:border-brand-green"
            />
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Stock filters">
            {(['all', 'low', 'out'] as const).map(filter => <button key={filter} onClick={() => setStockFilter(filter)} aria-pressed={stockFilter === filter} className={`px-3 py-2 rounded-full border text-xs font-bold ${stockFilter === filter ? 'bg-brand-green border-brand-green text-white' : 'bg-white text-brand-muted'}`}>
              {filter === 'all' ? `All packs (${allInventoryRows.length})` : filter === 'low' ? `Low stock (${lowStockRows.length})` : `Out of stock (${allInventoryRows.filter(row => row.stock <= 0).length})`}
            </button>)}
          </div>

          <div className="md:hidden space-y-3" data-admin-stock-cards>
            {filteredRows.map(row => <article key={row.variantId} className="bg-white rounded-2xl border border-brand-border p-4 space-y-3">
              <div className="flex items-start gap-3"><img src={row.image || '/brand/logo.png'} alt="" className="w-12 h-12 rounded-xl border object-contain shrink-0"/><div className="min-w-0 flex-1"><h3 className="text-sm font-black break-words">{row.productName}</h3><p className="text-xs text-brand-muted mt-1">{row.variantName} · ₹{row.sellingPrice}</p><p className="text-[10px] font-mono text-brand-muted break-all mt-1">{row.sku}</p></div></div>
              <div className="flex items-center justify-between gap-2 text-xs"><span className={`font-bold px-2 py-1 rounded-full ${row.stock <= 0 ? 'bg-red-50 text-red-700' : row.stock <= row.lowStockThreshold ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-brand-green'}`}>{row.stock <= 0 ? 'Out of stock' : row.stock <= row.lowStockThreshold ? 'Low stock' : 'In stock'}</span><span className="text-brand-muted">Alert at {row.lowStockThreshold} units</span></div>
              <dl className="grid grid-cols-3 gap-2 rounded-xl bg-brand-bg p-3 text-center"><div><dt className="text-[10px] text-brand-muted">Available</dt><dd className="font-black text-lg">{row.stock}</dd></div><div><dt className="text-[10px] text-brand-muted">Reserved</dt><dd className="font-black text-lg">{row.reserved}</dd></div><div><dt className="text-[10px] text-brand-muted">On hand</dt><dd className="font-black text-lg">{row.onHand}</dd></div></dl>
              <div className="flex flex-wrap gap-2"><button aria-label={`Remove one unit of ${row.productName} ${row.variantName}`} disabled={row.stock <= 0} onClick={() => quickAdjust(row, -1)} className="flex-1 rounded-xl border px-3 text-xs font-bold disabled:opacity-40">−1</button>{[1,5,10].map(change => <button key={change} aria-label={`Add ${change} units of ${row.productName} ${row.variantName}`} onClick={() => quickAdjust(row, change)} className="flex-1 rounded-xl border border-brand-green/25 bg-emerald-50 text-brand-green px-3 text-xs font-bold">+{change}</button>)}</div>
              <button onClick={() => handleOpenSetExact(row)} className="w-full border rounded-xl text-xs font-bold text-brand-green">Set physical count</button>
            </article>)}
            {!filteredRows.length && <p className="text-sm text-brand-muted bg-white border rounded-2xl p-5">No packs match this search and stock filter.</p>}
          </div>

          {/* Table */}
          <div className="hidden md:block bg-white rounded-2xl border border-brand-border overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-brand-bg text-brand-muted font-bold uppercase tracking-wider text-[10px] border-b border-brand-border">
                  <tr>
                    <th className="py-3 px-4">Item & Variant</th>
                    <th className="py-3 px-4">SKU</th>
                    <th className="py-3 px-4">Current Stock</th>
                    <th className="py-3 px-4">Threshold</th>
                    <th className="py-3 px-4">Stock Status</th>
                    <th className="py-3 px-4 text-center">Quick Adjust</th>
                    <th className="py-3 px-4 text-right">Set Exact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border">
                  {filteredRows.map((row) => {
                    const isOut = row.stock <= 0;
                    const isLow = row.stock > 0 && row.stock <= row.lowStockThreshold;

                    return (
                      <tr key={`${row.productId}-${row.variantId}`} className="hover:bg-brand-bg/40 transition-colors">
                        {/* Name */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <img src={row.image} alt={row.productName} className="w-9 h-9 rounded-lg object-cover bg-brand-bg shrink-0" />
                            <div>
                              <p className="font-bold text-brand-dark leading-tight">{row.productName}</p>
                              <span className="inline-block text-[10px] font-semibold text-brand-green bg-brand-greenLight px-1.5 py-0.2 rounded mt-0.5">
                                {row.variantName} • ₹{row.sellingPrice}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* SKU */}
                        <td className="py-3 px-4 font-mono text-[11px] text-brand-muted">
                          {row.sku}
                        </td>

                        {/* Current Stock */}
                        <td className="py-3 px-4">
                          <span className={`text-sm font-black ${
                            isOut ? 'text-red-600' : isLow ? 'text-amber-600' : 'text-brand-dark'
                          }`}>
                            {row.stock} units
                          </span>
                        </td>

                        {/* Threshold */}
                        <td className="py-3 px-4 text-brand-muted font-medium">
                          {row.lowStockThreshold} units
                        </td>

                        {/* Badge */}
                        <td className="py-3 px-4">
                          {isOut ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-red-100 text-red-700">
                              Out of Stock
                            </span>
                          ) : isLow ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800">
                              Low Stock
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">
                              In Stock
                            </span>
                          )}
                        </td>

                        {/* Quick Adjust Buttons */}
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => quickAdjust(row, -1)}
                              disabled={row.stock <= 0}
                              className="px-2 py-1 bg-brand-bg hover:bg-gray-200 disabled:opacity-30 rounded-lg text-xs font-black transition-colors"
                              title="Decrease 1"
                            >
                              -1
                            </button>
                            <button
                              onClick={() => quickAdjust(row, 1)}
                              className="px-2 py-1 bg-brand-greenLight hover:bg-emerald-100 text-brand-green rounded-lg text-xs font-black transition-colors"
                              title="Add 1"
                            >
                              +1
                            </button>
                            <button
                              onClick={() => quickAdjust(row, 5)}
                              className="px-2 py-1 bg-brand-greenLight hover:bg-emerald-100 text-brand-green rounded-lg text-xs font-black transition-colors"
                              title="Add 5"
                            >
                              +5
                            </button>
                            <button
                              onClick={() => quickAdjust(row, 10)}
                              className="px-2 py-1 bg-brand-green hover:bg-brand-greenDark text-white rounded-lg text-xs font-black transition-colors"
                              title="Add 10"
                            >
                              +10
                            </button>
                          </div>
                        </td>

                        {/* Set Exact Button */}
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleOpenSetExact(row)}
                            className="px-2.5 py-1 text-xs font-bold text-brand-muted hover:text-brand-dark bg-brand-bg hover:bg-gray-200 border border-brand-border rounded-lg transition-colors"
                          >
                            Set Exact
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* HISTORY TAB */
        <div className="bg-white rounded-2xl border border-brand-border overflow-hidden shadow-xs">
          <div className="p-4 border-b border-brand-border flex items-center justify-between">
            <h3 className="text-sm font-black text-brand-dark">Stock Movement Audit Trail</h3>
            <button className="text-xs underline" onClick={() => downloadCsv('inventory-movements.csv', [['Time (IST)', 'Product', 'Pack', 'SKU', 'Type', 'Actor ID', 'Physical before', 'Physical change', 'Physical after', 'Reserved change', 'Reserved after', 'Reason', 'Order'], ...inventoryLogs.map(l => [new Date(l.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }), l.productName, l.variantName, l.sku, l.movementType, l.actorId, l.previousStock, l.physicalChange, l.resultingStock, l.reservedChange, l.reservedAfter, l.reason, l.referenceId])])}>Export loaded movements CSV (latest 300)</button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-brand-bg text-brand-muted font-bold uppercase tracking-wider text-[10px] border-b border-brand-border">
                <tr>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Item & Variant</th>
                  <th className="py-3 px-4">Reason / Order Ref</th>
                  <th className="py-3 px-4">Availability change</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Physical before → after</th>
                  <th className="py-3 px-4">Reserved change / after</th>
                  <th className="py-3 px-4 text-right">Resulting Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {inventoryLogs.map((log) => {
                  const isPositive = log.change > 0;
                  return (
                    <tr key={log.id} className="hover:bg-brand-bg/40 transition-colors">
                      <td className="py-3 px-4 text-brand-muted text-[11px]">
                        {new Date(log.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold text-brand-dark block">{log.productName}</span>
                        <span className="text-[10px] text-brand-muted">{log.variantName} ({log.sku})</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-brand-dark block">{log.reason}</span>
                        {log.referenceId && (
                          <span className="text-[10px] text-brand-green font-bold block">
                            Order #{log.referenceId}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center gap-1 font-black ${
                          isPositive ? 'text-emerald-600' : 'text-red-600'
                        }`}>
                          {isPositive ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                          <span>{isPositive ? `+${log.change}` : log.change}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[10px]" title={log.actorId}>{log.actorId?.slice(0, 8) || 'System'}</td>
                      <td className="py-3 px-4">{log.previousStock} → {log.resultingStock} ({(log.physicalChange ?? 0) > 0 ? '+' : ''}{log.physicalChange ?? 0})</td>
                      <td className="py-3 px-4">{log.reservedChange ?? 0} / {log.reservedAfter ?? 0}</td>
                      <td className="py-3 px-4 text-right font-black text-brand-dark">
                        {log.resultingStock} units
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Set Exact Stock Modal */}
      {editingStockItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl border border-brand-border">
            <h3 className="text-sm font-black text-brand-dark">Set physical stock count (on hand)</h3>
            <p className="text-xs text-brand-muted">{editingStockItem.name}</p>

            <div>
              <label className="block text-xs font-bold text-brand-dark mb-1">
                Enter New Quantity
              </label>
              <input
                type="number"
                min={0}
                value={exactStockInput}
                onChange={(e) => setExactStockInput(parseInt(e.target.value) || 0)}
                className="w-full px-3 py-2 border border-brand-border rounded-xl text-base font-black text-brand-green outline-none focus:border-brand-green"
              />
              <span className="text-[10px] text-brand-muted block mt-1">
                Currently on hand: {editingStockItem.currentStock} units (includes units reserved for unpaid online orders). The difference is recorded as a correction in the stock ledger.
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingStockItem(null)}
                className="px-3.5 py-1.5 border border-brand-border rounded-xl text-xs font-bold text-brand-muted hover:bg-gray-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveExact}
                disabled={countBusy || countReason.trim().length < 3}
                className="px-4 py-1.5 bg-brand-green hover:bg-brand-greenDark text-white rounded-xl text-xs font-bold"
              >
                Update Stock
              </button>
            </div>
            <label className="block text-xs font-bold">Count correction reason<input required minLength={3} maxLength={500} value={countReason} onChange={e => setCountReason(e.target.value)} className="block border rounded-xl p-2 mt-1 w-full" /></label>
          </div>
        </div>
      )}
    </div>
  );
};
