import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../../context/StoreContext';
import { Product, ProductVariant, OfflineSale, OfflineSaleItem, StoreSettings } from '../../types';
import { CATEGORIES } from '../../data/mockData';
import {
  createPosSale,
  quotePosSale,
  recoverPosSale,
  newKey,
  type PosMethod,
  type PosQuote,
} from '../../services/orders';
import { lookupPosBarcode } from '../../services/barcodes';
import { addPosItem, changePosQty, posSubtotal } from '../../pos/cart';
import { readPendingBill, savePendingBill, clearPendingBill } from '../../pos/pendingBill';
import { PosScanner } from './PosScanner';
import './PosReceipt.css';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  Receipt,
  CheckCircle2,
  Printer,
  ArrowRight,
  User,
  Phone,
  IndianRupee,
  ShoppingBag,
  X,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';

export const PosTab: React.FC<{ active?: boolean; onAssignBarcode?: (code: string) => void }> = ({
  active = true,
  onAssignBarcode,
}) => {
  const {
    products,
    offlineSales,
    settings,
    showToast,
    refreshOrders,
    refreshCatalogue,
    cancelOrder,
  } = useStore();

  // Active view: terminal or history
  const [activeSubTab, setActiveSubTab] = useState<'terminal' | 'history'>('terminal');

  // Search & category filter for product catalog
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Current POS Cart
  const [posCart, setPosCart] = useState<OfflineSaleItem[]>([]);
  const cartRef = useRef<OfflineSaleItem[]>([]);
  const [pending, setPending] = useState(readPendingBill);
  const [quote, setQuote] = useState<PosQuote | null>(null);
  const [isQuoting, setIsQuoting] = useState(false);
  const quotingRef = useRef(false),
    recordingRef = useRef(false);
  const [online, setOnline] = useState(navigator.onLine);
  const searchInput = useRef<HTMLInputElement>(null);
  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  // Customer details
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');

  // Payment recording modal state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isPaymentSuccess, setIsPaymentSuccess] = useState(false);
  const [completedSale, setCompletedSale] = useState<OfflineSale | null>(null);
  const [payMethod, setPayMethod] = useState<PosMethod>(pending?.method ?? 'cash');
  const [payReference, setPayReference] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  // One idempotency key per bill: a retried "Record sale" can never deduct stock twice.
  const [billKey, setBillKey] = useState(() => pending?.key ?? newKey());

  // Receipt Modal State (for viewing historical or just completed receipt)
  const [receiptToView, setReceiptToView] = useState<OfflineSale | null>(null);
  const paymentOpenRef = useRef(false);
  useEffect(() => {
    paymentOpenRef.current = isPaymentModalOpen || !!receiptToView || !!pending;
  }, [isPaymentModalOpen, receiptToView, pending]);

  // Filter products for POS terminal
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCat = selectedCategory === 'all' || p.category === selectedCategory;
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.hindiName && p.hindiName.toLowerCase().includes(q)) ||
        p.category.toLowerCase().includes(q) ||
        p.variants.some(
          (v) =>
            v.sku.toLowerCase().includes(q) || (v.barcodeValue || '').toLowerCase().includes(q),
        );
      return matchCat && matchSearch && p.isAvailable;
    });
  }, [products, selectedCategory, searchQuery]);

  // POS Cart Calculations
  const cartSubtotal = useMemo(() => {
    return posSubtotal(posCart);
  }, [posCart]);

  const cartItemsCount = useMemo(() => {
    return posCart.reduce((sum, item) => sum + item.quantity, 0);
  }, [posCart]);

  const commitCart = (items: OfflineSaleItem[]) => {
    cartRef.current = items;
    setPosCart(items);
    setQuote(null);
  };
  const canEdit = () => {
    if (recordingRef.current || quotingRef.current || pending) {
      showToast(
        'Resolve the pending bill before changing its items. Retry uses the same bill key.',
        'warning',
      );
      return false;
    }
    return true;
  };
  const addToPosCart = (product: Product, variant: ProductVariant) => {
    if (!canEdit()) return;
    try {
      commitCart(addPosItem(cartRef.current, product, variant));
      showToast(`Added ${product.name} (${variant.name})`, 'info');
    } catch (e) {
      showToast((e as Error).message, 'warning');
    }
  };
  const updatePosQty = (_productId: string, variantId: string, delta: number) => {
    if (!canEdit()) return;
    try {
      commitCart(changePosQty(cartRef.current, variantId, delta, products));
    } catch (e) {
      showToast((e as Error).message, 'warning');
    }
  };
  const removePosItem = (_productId: string, variantId: string) => {
    if (canEdit()) commitCart(cartRef.current.filter((i) => i.variantId !== variantId));
  };
  const clearPosCart = (force = false) => {
    if (!force && !canEdit()) return;
    commitCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerNotes('');
  };
  const finishSale = (sale: OfflineSale) => {
    paymentOpenRef.current = true;
    setCompletedSale(sale);
    setIsPaymentSuccess(true);
    setIsPaymentModalOpen(true);
    try {
      clearPendingBill();
    } catch {
      /* A confirmed receipt is still valid if storage is unavailable. */
    }
    setPending(null);
    clearPosCart(true);
    setPayReference('');
    setBillKey(newKey());
    showToast(`Bill #${sale.id} recorded`, 'success');
    void refreshOrders();
    void refreshCatalogue();
  };
  useEffect(() => {
    if (!pending || cartRef.current.length) return;
    const restored = pending.items.map((item) => {
      const p = products.find((p) => p.variants.some((v) => v.id === item.variant_id)),
        v = p?.variants.find((v) => v.id === item.variant_id);
      return {
        productId: p?.id || '',
        variantId: item.variant_id,
        productName: p?.name || 'Saved pack — check server receipt',
        variantName: v?.name || '',
        sku: v?.sku,
        unitPrice: v?.sellingPrice || 0,
        sellingPrice: v?.sellingPrice || 0,
        mrp: v?.mrp || 0,
        quantity: item.quantity,
        totalPrice: (v?.sellingPrice || 0) * item.quantity,
        image: p?.image,
      };
    });
    cartRef.current = restored;
    setPosCart(restored);
  }, [pending, products]);
  const handleScan = async (code: string) => {
    if (
      recordingRef.current ||
      quotingRef.current ||
      pending ||
      isPaymentModalOpen ||
      receiptToView
    )
      throw new Error('Finish the current payment before scanning.');
    const { product, variant } = await lookupPosBarcode(code, products);
    if (!activeRef.current || recordingRef.current || quotingRef.current || paymentOpenRef.current)
      throw new Error('POS is paused. Scan this pack again after returning to the bill.');
    commitCart(addPosItem(cartRef.current, product, variant));
    showToast(`Added ${product.name} · ${variant.name}`, 'success');
  };
  const handleProceedToPayment = async () => {
    if (quotingRef.current || recordingRef.current) return;
    if (!navigator.onLine) {
      showToast(
        'Reconnect to validate prices and stock before checkout. No sale has been recorded.',
        'warning',
      );
      return;
    }
    quotingRef.current = true;
    setIsQuoting(true);
    try {
      if (pending) {
        const saved = await recoverPosSale(pending.key);
        if (saved) {
          finishSale(saved);
          return;
        }
      }
      if (!cartRef.current.length) {
        showToast('Add items to the bill first', 'warning');
        return;
      }
      const priced = await quotePosSale(
        cartRef.current.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
      );
      const items = priced.lines.map((line) => ({
        productId: line.product_id,
        variantId: line.variant_id,
        productName: line.product_name,
        variantName: line.variant_name,
        sku: line.sku,
        unitPrice: line.unit_price_paise / 100,
        sellingPrice: line.unit_price_paise / 100,
        mrp: line.unit_mrp_paise / 100,
        quantity: line.quantity,
        totalPrice: line.line_total_paise / 100,
        image: products.find((p) => p.id === line.product_id)?.image,
      }));
      cartRef.current = items;
      setPosCart(items);
      setQuote(priced);
      setIsPaymentSuccess(false);
      setCompletedSale(null);
      paymentOpenRef.current = true;
      setIsPaymentModalOpen(true);
    } catch (e) {
      showToast((e as Error).message, 'error');
    } finally {
      quotingRef.current = false;
      setIsQuoting(false);
    }
  };
  const handleRecordSale = async () => {
    if (recordingRef.current || isPaymentSuccess) return;
    if (!navigator.onLine) {
      showToast('Reconnect before recording the sale. No offline submission is queued.', 'warning');
      return;
    }
    if (!quote) {
      showToast('Review current server prices before recording.', 'warning');
      return;
    }
    if (payMethod !== 'cash' && !payReference.trim()) {
      showToast('Enter the UPI / card reference', 'warning');
      return;
    }
    recordingRef.current = true;
    setIsRecording(true);
    try {
      const savedPending = {
        key: billKey,
        items: cartRef.current.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
        expectedTotalPaise: quote.total_paise,
        method: payMethod,
      };
      // Only non-sensitive bill identifiers/items are kept, never customer or payment references.
      savePendingBill(savedPending);
      setPending(savedPending);
      const sale = await createPosSale({
        items: savedPending.items,
        method: payMethod,
        reference: payReference.trim(),
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        note: customerNotes.trim(),
        idempotencyKey: billKey,
        expectedTotalPaise: quote.total_paise,
      });
      finishSale(sale);
    } catch (e) {
      showToast((e as Error).message, 'error');
      const code = (e as { code?: string }).code;
      if (code && ['P0001', 'P0002', '22023', '42501', '23514'].includes(code)) {
        try {
          clearPendingBill();
        } catch {
          /* optional */
        }
        setPending(null);
        setQuote(null);
        setIsPaymentModalOpen(false);
      }
      // Ambiguous transport failures retain the same key for safe retry/recovery.
      void refreshCatalogue();
    } finally {
      recordingRef.current = false;
      setIsRecording(false);
    }
  };

  const handleReverseSale = (sale: OfflineSale) => {
    const reason = prompt(
      `Reverse bill #${sale.id}? Stock goes back and the payment is marked refunded (hand the money back to the customer).\n\nReason:`,
      'Customer return',
    );
    if (reason !== null) cancelOrder(sale.id, reason || 'POS sale reversed');
  };

  // Metrics for offline sales
  const todayOfflineSales = useMemo(() => {
    const todayStr = new Date().toDateString();
    return offlineSales.filter(
      (s) => s.paymentStatus === 'Paid' && new Date(s.createdAt).toDateString() === todayStr,
    );
  }, [offlineSales]);

  const totalOfflineRevenue = useMemo(() => {
    return offlineSales
      .filter((s) => s.paymentStatus === 'Paid')
      .reduce((sum, s) => sum + s.totalAmount, 0);
  }, [offlineSales]);

  const avgTicketSize = useMemo(() => {
    const paid = offlineSales.filter((s) => s.paymentStatus === 'Paid').length;
    return paid === 0 ? 0 : Math.round(totalOfflineRevenue / paid);
  }, [offlineSales, totalOfflineRevenue]);

  return (
    <div className="space-y-6">
      {/* Header and Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-black text-brand-dark tracking-tight">
              Offline Sales & Quick POS Terminal
            </h2>
            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-black rounded uppercase tracking-wider">
              Farm Storefront Mode
            </span>
          </div>
          <p className="text-xs text-brand-muted mt-0.5">
            Bill walk-in customers, record cash, UPI or card payments, and print receipts.
          </p>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex items-center bg-white p-1 rounded-2xl border border-brand-border shadow-xs">
          <button
            onClick={() => setActiveSubTab('terminal')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 ${
              activeSubTab === 'terminal'
                ? 'bg-brand-green text-white shadow-xs'
                : 'text-brand-dark hover:bg-brand-bg'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>New POS Bill ({cartItemsCount})</span>
          </button>
          <button
            onClick={() => setActiveSubTab('history')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 ${
              activeSubTab === 'history'
                ? 'bg-brand-green text-white shadow-xs'
                : 'text-brand-dark hover:bg-brand-bg'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Sales History ({offlineSales.length})</span>
          </button>
        </div>
      </div>

      {/* Metric Cards Banner */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-brand-border shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-brand-muted uppercase">
            <span>Today's POS Sales</span>
            <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2">
            <h3 className="text-xl font-black text-brand-dark">
              ₹{todayOfflineSales.reduce((sum, s) => sum + s.totalAmount, 0)}
            </h3>
            <p className="text-[11px] text-brand-green font-bold mt-0.5">
              {todayOfflineSales.length} bills completed today
            </p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-brand-border shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-brand-muted uppercase">
            <span>Total POS Revenue</span>
            <span className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2">
            <h3 className="text-xl font-black text-brand-dark">₹{totalOfflineRevenue}</h3>
            <p className="text-[11px] text-brand-muted font-medium mt-0.5">
              {offlineSales.length} total offline transactions
            </p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-brand-border shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-brand-muted uppercase">
            <span>Avg Ticket Size</span>
            <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2">
            <h3 className="text-xl font-black text-brand-dark">₹{avgTicketSize}</h3>
            <p className="text-[11px] text-brand-muted font-medium mt-0.5">Per offline customer</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-brand-border shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-brand-muted uppercase">
            <span>POS Status</span>
            <span className="w-7 h-7 rounded-lg bg-brand-yellowPale text-brand-dark flex items-center justify-center font-black text-xs">
              ⚡
            </span>
          </div>
          <div className="mt-2">
            <h3 className="text-sm font-black text-brand-dark flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>{online ? 'Connected' : 'Offline — draft only'}</span>
            </h3>
            <p className="text-[11px] text-brand-muted font-medium mt-0.5">
              {online
                ? 'Stock updates only after server confirmation'
                : 'Reconnect before recording any sale'}
            </p>
          </div>
        </div>
      </div>

      {/* Main Terminal View */}
      {!online && (
        <p role="status" className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs">
          Offline: cached barcode lookup and cart drafts only. Stock and prices may be stale.
          Payments and sales cannot be recorded.
        </p>
      )}
      {pending && (
        <p role="alert" className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs">
          A bill may already have been recorded. Items are locked to prevent a duplicate charge.{' '}
          <button onClick={() => void handleProceedToPayment()} className="font-bold underline">
            Check or retry the saved bill
          </button>
        </p>
      )}
      {activeSubTab === 'terminal' && (
        <PosScanner
          active={
            active &&
            !isPaymentModalOpen &&
            !receiptToView &&
            !isQuoting &&
            !isRecording &&
            !pending
          }
          onScan={handleScan}
          onManual={() => searchInput.current?.focus()}
          onAssign={onAssignBarcode}
        />
      )}
      {activeSubTab === 'terminal' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Product Catalog & Search (7 Cols) */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white p-4 rounded-2xl border border-brand-border shadow-xs space-y-3">
              {/* Search & Category Pills */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-brand-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    ref={searchInput}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search product by name, Hindi, or SKU..."
                    className="w-full pl-9 pr-3 py-2 bg-brand-bg border border-brand-border rounded-xl text-xs font-semibold outline-none focus:border-brand-green"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-brand-muted hover:text-brand-dark"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="px-3 py-2 bg-brand-bg border border-brand-border rounded-xl text-xs font-bold text-brand-dark outline-none focus:border-brand-green cursor-pointer"
                >
                  <option value="all">All Farm Categories</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Category Quick Chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
                <button
                  onClick={() => setSelectedCategory('all')}
                  className={`px-3 py-1 rounded-lg font-bold text-[11px] shrink-0 transition-colors ${
                    selectedCategory === 'all'
                      ? 'bg-brand-green text-white'
                      : 'bg-brand-bg hover:bg-gray-200 text-brand-dark'
                  }`}
                >
                  All Items ({products.length})
                </button>
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3 py-1 rounded-lg font-bold text-[11px] shrink-0 transition-colors ${
                      selectedCategory === cat.id
                        ? 'bg-brand-green text-white'
                        : 'bg-brand-bg hover:bg-gray-200 text-brand-dark'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Products Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[640px] overflow-y-auto pr-1">
              {filteredProducts.map((product) => (
                <div
                  key={product.id}
                  className="bg-white p-3 rounded-2xl border border-brand-border hover:border-brand-green/50 transition-all shadow-xs flex flex-col justify-between"
                >
                  <div className="flex gap-3 items-center">
                    <div className="w-16 h-16 rounded-xl bg-brand-bg p-1.5 border border-brand-border/60 shrink-0 flex items-center justify-center">
                      <img
                        src={product.image}
                        alt={product.name}
                        className="w-full h-full object-contain"
                        loading="lazy"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="text-xs font-black text-brand-dark truncate leading-tight">
                        {product.name}
                      </h4>
                      {product.hindiName && (
                        <p className="text-[10px] font-semibold text-brand-green truncate">
                          {product.hindiName}
                        </p>
                      )}
                      <p className="text-[10px] text-brand-muted truncate mt-0.5">
                        {product.origin}
                      </p>
                    </div>
                  </div>

                  {/* Variants List & Add Buttons */}
                  <div className="mt-3 pt-2 border-t border-brand-border/60 space-y-1.5">
                    {product.variants.map((v) => {
                      const isOutOfStock = v.stock <= 0;
                      const inCart = posCart.find(
                        (item) => item.productId === product.id && item.variantId === v.id,
                      );

                      return (
                        <div
                          key={v.id}
                          className="flex items-center justify-between text-xs bg-brand-bg p-2 rounded-xl"
                        >
                          <div>
                            <span className="font-bold text-brand-dark text-[11px]">{v.name}</span>
                            <div className="flex items-baseline gap-1 mt-0.5">
                              <span className="font-black text-brand-green">₹{v.sellingPrice}</span>
                              {v.mrp > v.sellingPrice && (
                                <span className="text-[10px] line-through text-brand-lightMuted">
                                  ₹{v.mrp}
                                </span>
                              )}
                              <span
                                className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${
                                  v.stock <= 5
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {v.stock > 0 ? `${v.stock} in stock` : 'Out of Stock'}
                              </span>
                            </div>
                          </div>

                          <div>
                            {isOutOfStock ? (
                              <span className="px-2 py-1 text-[10px] font-bold text-gray-400 bg-gray-100 rounded-lg">
                                Sold Out
                              </span>
                            ) : (
                              <button
                                onClick={() => addToPosCart(product, v)}
                                className={`px-2.5 py-1 text-xs font-black rounded-lg transition-all flex items-center gap-1 ${
                                  inCart
                                    ? 'bg-brand-yellow text-brand-dark hover:bg-yellow-400'
                                    : 'bg-brand-green hover:bg-brand-greenDark text-white shadow-xs'
                                }`}
                              >
                                <Plus className="w-3 h-3" />
                                <span>{inCart ? `Add (${inCart.quantity})` : 'Add'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Active Bill & Payment Panel (5 Cols) */}
          <div className="lg:col-span-5 space-y-4 sticky top-16">
            <div className="bg-white rounded-2xl border border-brand-border p-4 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-brand-border pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-brand-green text-white flex items-center justify-center font-black">
                    <Receipt className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-brand-dark">Active POS Bill</h3>
                    <p className="text-[10px] text-brand-muted">
                      Walk-in Customer / Offline Counter
                    </p>
                  </div>
                </div>

                {posCart.length > 0 && (
                  <button
                    onClick={() => clearPosCart()}
                    className="text-[11px] font-bold text-red-600 hover:text-red-700 flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              {/* Customer Details Form (Optional) */}
              <div className="p-3 bg-brand-bg rounded-xl border border-brand-border space-y-2">
                <div className="text-[10px] font-black uppercase text-brand-muted tracking-wider">
                  Customer Information (Optional)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="relative">
                    <User className="w-3 h-3 text-brand-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Customer Name"
                      className="w-full pl-7 pr-2 py-1.5 bg-white border border-brand-border rounded-lg text-xs font-semibold outline-none focus:border-brand-green"
                    />
                  </div>
                  <div className="relative">
                    <Phone className="w-3 h-3 text-brand-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Mobile Number"
                      className="w-full pl-7 pr-2 py-1.5 bg-white border border-brand-border rounded-lg text-xs font-semibold outline-none focus:border-brand-green"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="Notes, Bag count, or Reference..."
                  className="w-full px-2.5 py-1.5 bg-white border border-brand-border rounded-lg text-xs outline-none focus:border-brand-green"
                />
              </div>

              {/* Cart Items List */}
              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {posCart.length === 0 ? (
                  <div className="text-center py-10 text-brand-muted space-y-2">
                    <ShoppingBag className="w-9 h-9 mx-auto opacity-30 text-brand-green" />
                    <p className="text-xs font-bold text-brand-dark">No items in POS bill</p>
                    <p className="text-[11px]">Select items from the catalog on the left to add.</p>
                  </div>
                ) : (
                  posCart.map((item) => (
                    <div
                      key={`${item.productId}-${item.variantId}`}
                      className="flex items-center justify-between p-2.5 rounded-xl border border-brand-border bg-white text-xs"
                    >
                      {item.image && (
                        <img
                          src={item.image}
                          alt=""
                          className="w-9 h-11 object-contain rounded-lg mr-2 shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1 pr-2">
                        <h5 className="font-black text-brand-dark truncate">{item.productName}</h5>
                        <p className="text-[10px] text-brand-muted">
                          {item.variantName} × ₹{item.unitPrice} · {item.sku}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        {/* Qty Stepper */}
                        <div className="flex items-center border border-brand-border rounded-lg overflow-hidden bg-brand-bg">
                          <button
                            onClick={() => updatePosQty(item.productId, item.variantId, -1)}
                            className="p-1 hover:bg-white text-brand-dark"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-black text-brand-green">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updatePosQty(item.productId, item.variantId, 1)}
                            className="p-1 hover:bg-white text-brand-dark"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Price */}
                        <span className="font-black text-brand-dark w-14 text-right">
                          ₹{item.totalPrice}
                        </span>

                        {/* Remove */}
                        <button
                          onClick={() => removePosItem(item.productId, item.variantId)}
                          className="text-red-400 hover:text-red-600 p-0.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Bill Totals & Checkout Button */}
              {posCart.length > 0 && (
                <div className="border-t border-brand-border pt-3 space-y-3">
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between text-brand-muted font-medium">
                      <span>Total Items:</span>
                      <span className="font-bold text-brand-dark">{cartItemsCount} units</span>
                    </div>
                    <div className="flex justify-between text-base font-black text-brand-dark pt-1 border-t border-dashed border-brand-border">
                      <span>Grand Total:</span>
                      <span className="text-xl text-brand-green">₹{cartSubtotal}</span>
                    </div>
                  </div>

                  <button
                    onClick={handleProceedToPayment}
                    disabled={isQuoting || isRecording || !online}
                    className="w-full py-3 bg-brand-green hover:bg-brand-greenDark text-white font-black text-sm rounded-xl shadow-blinkit flex items-center justify-center gap-2 transition-all active:scale-98 cursor-pointer"
                  >
                    <IndianRupee className="w-4 h-4 text-brand-yellow shrink-0" />
                    <span>Collect ₹{cartSubtotal} & record payment</span>
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sales History SubTab */}
      {activeSubTab === 'history' && (
        <div className="bg-white rounded-2xl border border-brand-border overflow-hidden shadow-xs">
          <div className="p-4 border-b border-brand-border flex items-center justify-between">
            <div>
              <h3 className="text-sm font-black text-brand-dark">
                Offline & POS Invoices ({offlineSales.length})
              </h3>
              <p className="text-xs text-brand-muted">
                Complete record of in-store counter bills with printable receipts.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-brand-bg text-brand-muted font-bold uppercase tracking-wider text-[10px] border-b border-brand-border">
                <tr>
                  <th className="py-3 px-4">Bill No</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Items Summary</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4 text-right">Receipt Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {offlineSales.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-12 text-brand-muted">
                      No offline sales recorded yet.
                    </td>
                  </tr>
                ) : (
                  offlineSales.map((sale) => (
                    <tr key={sale.id} className="hover:bg-brand-bg/50 transition-colors">
                      <td className="py-3 px-4 font-black text-brand-green">{sale.id}</td>
                      <td className="py-3 px-4 text-brand-dark">
                        <div className="font-semibold">
                          {new Date(sale.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </div>
                        <div className="text-[10px] text-brand-muted">
                          {new Date(sale.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-brand-dark">
                          {sale.customerName || 'Walk-in Guest'}
                        </div>
                        {sale.customerPhone && (
                          <div className="text-[10px] text-brand-muted">{sale.customerPhone}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <span className="text-[11px] text-brand-dark font-medium line-clamp-1">
                          {sale.items.map((i) => `${i.productName} (${i.quantity})`).join(', ')}
                        </span>
                        <span className="text-[10px] text-brand-muted">
                          {sale.items.reduce((sum, i) => sum + i.quantity, 0)} total units
                        </span>
                      </td>
                      <td className="py-3 px-4 font-black text-brand-dark">₹{sale.totalAmount}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black ${
                            sale.paymentStatus === 'Paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>
                            {sale.paymentStatus} · {sale.paymentMethod}
                          </span>
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-brand-yellowPale text-brand-dark text-[10px] font-black">
                          {sale.orderSource}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => setReceiptToView(sale)}
                          className="px-3 py-1.5 bg-brand-bg hover:bg-brand-green hover:text-white border border-brand-border rounded-xl text-xs font-bold text-brand-dark transition-colors inline-flex items-center gap-1.5"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print Receipt</span>
                        </button>
                        {sale.paymentStatus === 'Paid' && (
                          <button
                            onClick={() => handleReverseSale(sale)}
                            className="ml-1.5 px-3 py-1.5 bg-white hover:bg-red-50 border border-red-200 rounded-xl text-xs font-bold text-red-600 inline-flex items-center gap-1.5"
                            title="Audited reversal: restocks items and records an offline refund"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Reverse</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Record counter payment */}
      {isPaymentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div
            className="bg-white w-full max-w-md rounded-3xl border border-brand-border shadow-2xl overflow-hidden p-6 space-y-5"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pos-pay-title"
          >
            {!isPaymentSuccess ? (
              <>
                <div className="flex items-center justify-between border-b border-brand-border pb-3">
                  <div>
                    <h4 id="pos-pay-title" className="font-black text-brand-dark text-base">
                      Record counter payment
                    </h4>
                    <p className="text-[11px] text-brand-muted">
                      Collect the money first, then record how it was paid.
                    </p>
                  </div>
                  <button
                    onClick={() => setIsPaymentModalOpen(false)}
                    disabled={isRecording}
                    aria-label="Close"
                    className="p-1 rounded-lg text-brand-muted hover:text-brand-dark hover:bg-brand-bg"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="text-center bg-gradient-to-br from-emerald-50 via-brand-yellowPale to-emerald-50 p-4 rounded-2xl border border-brand-green/30">
                  <span className="text-xs font-bold text-brand-muted uppercase">
                    Amount to Collect
                  </span>
                  <div className="text-3xl font-black text-brand-dark tracking-tight mt-0.5">
                    ₹{(quote?.total_paise ?? 0) / 100}
                  </div>
                  <div className="text-[11px] text-brand-green font-bold mt-1">
                    {cartItemsCount} items · server-confirmed review; price changes require a new
                    review
                  </div>
                </div>

                <fieldset disabled={isRecording || !!pending} className="space-y-2">
                  <legend className="text-[10px] font-bold text-brand-muted uppercase mb-1">
                    Payment received by
                  </legend>
                  {(['cash', 'offline_upi', 'offline_card'] as PosMethod[]).map((m) => (
                    <label
                      key={m}
                      className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer text-xs font-bold ${
                        payMethod === m
                          ? 'border-brand-green bg-brand-greenLight/50'
                          : 'border-brand-border'
                      }`}
                    >
                      <span>
                        {m === 'cash'
                          ? 'Cash'
                          : m === 'offline_upi'
                            ? "UPI to the store's own QR / VPA"
                            : 'Card on the store terminal'}
                      </span>
                      <input
                        type="radio"
                        name="pos-method"
                        checked={payMethod === m}
                        onChange={() => setPayMethod(m)}
                        className="accent-brand-green"
                      />
                    </label>
                  ))}
                </fieldset>

                {payMethod !== 'cash' && (
                  <label className="block text-[10px] font-bold text-brand-muted uppercase">
                    {payMethod === 'offline_upi'
                      ? 'UPI transaction ID (UTR)'
                      : 'Card terminal approval / reference no.'}{' '}
                    *
                    <input
                      type="text"
                      value={payReference}
                      disabled={isRecording}
                      onChange={(e) => setPayReference(e.target.value)}
                      maxLength={100}
                      className="mt-1 w-full px-3 py-2 border border-brand-border rounded-xl text-xs font-mono text-brand-dark normal-case"
                    />
                  </label>
                )}

                <div className="pt-1">
                  <button
                    onClick={handleRecordSale}
                    disabled={isRecording || !quote || !online}
                    className="w-full py-3 bg-brand-green hover:bg-brand-greenDark text-white font-black text-sm rounded-2xl shadow-blinkit flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    <ShieldCheck className="w-4 h-4 text-brand-yellow" />
                    <span>{isRecording ? 'Recording…' : 'Payment received — record sale'}</span>
                  </button>
                  <p className="text-[10px] text-center text-brand-muted mt-2">
                    Stock is deducted and the sale is attributed to you. Mistakes can be reversed
                    from Sales History.
                  </p>
                </div>
              </>
            ) : (
              /* Success State */
              <div className="text-center py-4 space-y-4">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-brand-green flex items-center justify-center mx-auto shadow-inner">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <div>
                  <h4 className="text-xl font-black text-brand-dark">Sale Recorded</h4>
                  <p className="text-xs text-brand-green font-bold mt-1">
                    Bill #{completedSale?.id} · {completedSale?.paymentMethod}
                  </p>
                  {completedSale?.referenceId && (
                    <p className="text-[11px] text-brand-muted mt-0.5">
                      Ref: {completedSale.referenceId}
                    </p>
                  )}
                </div>

                <div className="bg-brand-bg p-3 rounded-2xl border border-brand-border text-xs text-left space-y-1">
                  <div className="flex justify-between">
                    <span className="text-brand-muted">Amount Received:</span>
                    <span className="font-black text-brand-dark">
                      ₹{completedSale?.totalAmount}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-brand-muted">Customer:</span>
                    <span className="font-bold text-brand-dark">
                      {completedSale?.customerName || 'Walk-in Guest'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-brand-muted">Items Sold:</span>
                    <span className="font-bold text-brand-dark">
                      {completedSale?.items.reduce((s, i) => s + i.quantity, 0)} units
                    </span>
                  </div>
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button
                    onClick={() => {
                      setIsPaymentModalOpen(false);
                      if (completedSale) setReceiptToView(completedSale);
                    }}
                    className="flex-1 py-2.5 bg-brand-green text-white text-xs font-black rounded-xl shadow-xs flex items-center justify-center gap-1.5 hover:bg-brand-greenDark"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print Invoice</span>
                  </button>
                  <button
                    onClick={() => {
                      setIsPaymentModalOpen(false);
                    }}
                    className="flex-1 py-2.5 bg-brand-bg text-brand-dark hover:bg-gray-200 text-xs font-black rounded-xl border border-brand-border"
                  >
                    <span>Start New Bill</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receiptToView && (
        <PrintableReceiptModal
          sale={receiptToView}
          storeSettings={settings}
          onClose={() => setReceiptToView(null)}
        />
      )}
    </div>
  );
};

// Thermal / POS Invoice Modal
const PrintableReceiptModal: React.FC<{
  sale: OfflineSale;
  storeSettings: StoreSettings;
  onClose: () => void;
}> = ({ sale, storeSettings, onClose }) => {
  const handlePrint = () => {
    window.print();
  };

  return createPortal(
    <div className="gks-pos-receipt-modal fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white w-full max-w-sm rounded-3xl border border-brand-border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Top Bar (Hidden in Print) */}
        <div className="p-3 bg-brand-bg border-b border-brand-border flex items-center justify-between print:hidden">
          <span className="text-xs font-black text-brand-dark flex items-center gap-1.5">
            <Printer className="w-3.5 h-3.5 text-brand-green" />
            <span>Customer Invoice / POS Receipt</span>
          </span>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-brand-muted hover:text-brand-dark hover:bg-gray-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Printable Receipt Paper Container */}
        <div
          id="pos-receipt-print-area"
          className="p-6 bg-white overflow-y-auto space-y-4 text-xs font-mono text-gray-800"
        >
          {/* Header */}
          <div className="text-center space-y-0.5 border-b border-dashed border-gray-400 pb-3">
            <h3 className="text-base font-black tracking-tight text-gray-900 uppercase">
              {storeSettings.storeName || 'GAON KI SUGANDH'}
            </h3>
            {storeSettings.storeAddress && (
              <p className="text-[9px] text-gray-500 font-sans">{storeSettings.storeAddress}</p>
            )}
            {storeSettings.contactNumber && (
              <p className="text-[9px] text-gray-500 font-sans">
                Phone: {storeSettings.contactNumber}
              </p>
            )}
          </div>

          {/* Bill Meta */}
          <div className="text-[11px] space-y-1 border-b border-dashed border-gray-400 pb-2.5">
            <div className="flex justify-between">
              <span>INVOICE NO:</span>
              <span className="font-bold">{sale.id}</span>
            </div>
            <div className="flex justify-between">
              <span>DATE & TIME:</span>
              <span>
                {new Date(sale.createdAt).toLocaleDateString('en-IN')}{' '}
                {new Date(sale.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
            <div className="flex justify-between">
              <span>CUSTOMER:</span>
              <span className="font-bold">{sale.customerName || 'Walk-in Guest'}</span>
            </div>
            {sale.customerPhone && (
              <div className="flex justify-between">
                <span>MOBILE:</span>
                <span>{sale.customerPhone}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>COUNTER / SOURCE:</span>
              <span>{sale.orderSource}</span>
            </div>
          </div>

          {/* Itemized Table */}
          <div className="space-y-1.5 border-b border-dashed border-gray-400 pb-3">
            <div className="flex justify-between text-[10px] font-bold text-gray-600 border-b border-gray-300 pb-1">
              <span className="w-1/2">ITEM</span>
              <span className="w-1/6 text-center">QTY</span>
              <span className="w-1/6 text-right">RATE</span>
              <span className="w-1/6 text-right">TOTAL</span>
            </div>
            {sale.items.map((it, idx) => (
              <div key={idx} className="flex justify-between text-[11px] items-start">
                <div className="w-1/2 pr-1">
                  <div className="font-bold text-gray-900 leading-tight">{it.productName}</div>
                  <div className="text-[9px] text-gray-500">
                    {it.variantName} {it.sku && `· ${it.sku}`}
                  </div>
                </div>
                <div className="w-1/6 text-center">{it.quantity}</div>
                <div className="w-1/6 text-right">₹{it.unitPrice}</div>
                <div className="w-1/6 text-right font-bold">₹{it.totalPrice}</div>
              </div>
            ))}
          </div>

          {/* Total Breakdown */}
          <div className="space-y-1 text-[11px] border-b border-dashed border-gray-400 pb-3">
            <div className="flex justify-between">
              <span>SUBTOTAL:</span>
              <span className="font-bold">₹{sale.subtotal}</span>
            </div>
            <div className="text-[10px] text-gray-500">Prices inclusive of applicable taxes.</div>
            <div className="flex justify-between text-sm font-black text-gray-900 pt-1 border-t border-gray-300">
              <span>NET PAYABLE:</span>
              <span>₹{sale.totalAmount}</span>
            </div>
          </div>

          {/* Payment Mode Note */}
          <div className="text-[10px] text-gray-600 space-y-0.5 text-center">
            <div>MODE: {sale.paymentMethod}</div>
            {sale.referenceId && <div>REF: {sale.referenceId}</div>}
            <div
              className={`font-bold uppercase mt-1 ${sale.paymentStatus === 'Paid' ? 'text-emerald-800' : 'text-red-700'}`}
            >
              {sale.paymentStatus === 'Paid' ? '✓ PAYMENT RECEIVED IN FULL' : 'REVERSED / REFUNDED'}
            </div>
          </div>

          {/* Footer Note */}
          <div className="text-center text-[9px] text-gray-500 pt-2 border-t border-dashed border-gray-400 font-sans leading-tight">
            <p>Thank you for shopping with us!</p>
            <p className="mt-1 font-mono text-[8px]">--- Gaon Ki Sugandh POS ---</p>
          </div>
        </div>

        {/* Modal Bottom Print Button */}
        <div className="p-3 bg-brand-bg border-t border-brand-border flex items-center justify-between print:hidden">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-white hover:bg-gray-100 border border-brand-border rounded-xl text-xs font-bold text-brand-dark"
          >
            Close
          </button>
          <button
            onClick={handlePrint}
            className="px-5 py-2 bg-brand-green hover:bg-brand-greenDark text-white rounded-xl text-xs font-black shadow-xs flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Invoice</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
