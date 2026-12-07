import React, { useEffect, useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { Coupon } from '../../types';
import {
  fetchCustomerAccountsByIds,
  searchCustomerAccounts,
  type CustomerAccountOption,
} from '../../services/store';
import {
  Plus,
  X,
  Trash2,
  Edit3,
  UserCheck,
  Users,
  Search,
  Loader2,
  Check,
} from 'lucide-react';

const EMPTY_COUPON: Coupon = {
  code: '',
  discountType: 'flat',
  discountValue: 50,
  minOrderValue: 399,
  maxDiscount: undefined,
  description: '',
  isActive: true,
  isPublic: true,
  assignedUserId: null,
};

function formatCustomerLabel(u: CustomerAccountOption): string {
  return u.fullName?.trim() || u.email?.trim() || u.phone?.trim() || `${u.id.slice(0, 8)}...`;
}

export const CouponsTab: React.FC = () => {
  const { coupons, addCoupon, updateCoupon, deleteCoupon, toggleCouponActive, showToast } = useStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [formState, setFormState] = useState<Coupon>(EMPTY_COUPON);
  const [isSaving, setIsSaving] = useState(false);

  // User lookup state for assigned coupons (card display + modal selector)
  const [assigneeMap, setAssigneeMap] = useState<Record<string, CustomerAccountOption>>({});
  const [assignMode, setAssignMode] = useState<'all' | 'user'>('all');
  const [userSearch, setUserSearch] = useState('');
  const [userOptions, setUserOptions] = useState<CustomerAccountOption[]>([]);
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);
  const [selectedAssignee, setSelectedAssignee] = useState<CustomerAccountOption | null>(null);

  // Inline confirmation state for Delete so accidental taps don't erase a coupon
  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(null);
  const [deletingCode, setDeletingCode] = useState<string | null>(null);

  // Resolve assignee names/emails for any user-assigned coupons shown on cards
  useEffect(() => {
    const ids = coupons.map((c) => c.assignedUserId).filter((id): id is string => Boolean(id));
    if (ids.length === 0) return;
    let active = true;
    fetchCustomerAccountsByIds(ids)
      .then((map) => {
        if (active) setAssigneeMap((prev) => ({ ...prev, ...map }));
      })
      .catch(() => {
        // Non-fatal fallback: card displays short UUID if profile lookup fails
      });
    return () => {
      active = false;
    };
  }, [coupons]);

  // Search accounts whenever the modal is in "user" mode
  useEffect(() => {
    if (!isModalOpen || assignMode !== 'user') return;
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      setIsSearchingUsers(true);
      searchCustomerAccounts(userSearch)
        .then((rows) => {
          if (active) setUserOptions(rows);
        })
        .catch(() => {
          if (active) setUserOptions([]);
        })
        .finally(() => {
          if (active) setIsSearchingUsers(false);
        });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [isModalOpen, assignMode, userSearch]);

  const openCreateModal = () => {
    setEditingCoupon(null);
    setFormState(EMPTY_COUPON);
    setAssignMode('all');
    setSelectedAssignee(null);
    setUserSearch('');
    setIsModalOpen(true);
  };

  const openEditModal = (coupon: Coupon) => {
    setEditingCoupon(coupon);
    setFormState({
      ...coupon,
      maxDiscount: coupon.maxDiscount ?? undefined,
      assignedUserId: coupon.assignedUserId ?? null,
    });
    if (coupon.assignedUserId) {
      setAssignMode('user');
      setSelectedAssignee(assigneeMap[coupon.assignedUserId] ?? null);
    } else {
      setAssignMode('all');
      setSelectedAssignee(null);
    }
    setUserSearch('');
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = formState.code.trim().toUpperCase();
    if (!/^[A-Z0-9]{3,30}$/.test(cleanCode)) {
      showToast('Coupon code must be 3-30 uppercase letters or numbers (no spaces)', 'warning');
      return;
    }
    if (!formState.discountValue || formState.discountValue <= 0) {
      showToast('Discount value must be greater than 0', 'warning');
      return;
    }
    if (formState.discountType === 'percentage' && formState.discountValue > 100) {
      showToast('Percentage discount cannot exceed 100%', 'warning');
      return;
    }
    if (assignMode === 'user' && !formState.assignedUserId) {
      showToast('Please select a customer account or switch to All Customers', 'warning');
      return;
    }

    const assignedId = assignMode === 'user' ? (formState.assignedUserId ?? null) : null;
    const payload: Coupon = {
      ...formState,
      code: cleanCode,
      maxDiscount:
        formState.discountType === 'percentage' && formState.maxDiscount && formState.maxDiscount > 0
          ? formState.maxDiscount
          : undefined,
      assignedUserId: assignedId,
      isPublic: assignedId ? false : true,
      description:
        formState.description.trim() ||
        `${formState.discountType === 'flat' ? `Flat ₹${formState.discountValue}` : `${formState.discountValue}%`} OFF on orders above ₹${formState.minOrderValue}`,
    };

    setIsSaving(true);
    try {
      const ok = editingCoupon
        ? await updateCoupon(editingCoupon.id ?? '', payload)
        : await addCoupon(payload);
      if (ok) {
        if (assignedId && selectedAssignee) {
          setAssigneeMap((prev) => ({ ...prev, [assignedId]: selectedAssignee }));
        }
        setIsModalOpen(false);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async (coupon: Coupon) => {
    setDeletingCode(coupon.code);
    try {
      const ok = await deleteCoupon(coupon.id, coupon.code);
      if (ok) {
        setConfirmDeleteCode(null);
      }
    } finally {
      setDeletingCode(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-brand-dark tracking-tight">
            Promotional Coupons & Offers
          </h2>
          <p className="text-xs text-brand-muted">
            Create, edit, delete, or assign exclusive discount codes to specific customers ({coupons.length} configured).
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="px-4 py-2 bg-brand-green hover:bg-brand-greenDark text-white text-xs font-black rounded-xl shadow-blinkit flex items-center gap-1.5 transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Create Coupon</span>
        </button>
      </div>

      {/* Coupons Grid */}
      {coupons.length === 0 ? (
        <div className="p-8 bg-white rounded-2xl border border-brand-border text-center text-xs text-brand-muted">
          No coupons configured yet. Click <strong>Create Coupon</strong> to add your first discount code.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {coupons.map((c) => {
            const assignedUser = c.assignedUserId ? assigneeMap[c.assignedUserId] : undefined;
            const isConfirmingDelete = confirmDeleteCode === c.code;
            const isDeleting = deletingCode === c.code;

            return (
              <div
                key={c.id ?? c.code}
                className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                  c.isActive
                    ? 'bg-white border-brand-green/40 shadow-xs'
                    : 'bg-gray-50 border-gray-200 opacity-75'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono text-sm font-black text-brand-green bg-brand-greenLight px-2.5 py-1 rounded-lg border border-brand-green/30 truncate">
                      {c.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleCouponActive(c.code)}
                      title={c.isActive ? 'Click to deactivate coupon' : 'Click to activate coupon'}
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border transition-colors shrink-0 ${
                        c.isActive
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                          : 'bg-gray-200 text-gray-700 border-gray-300 hover:bg-gray-300'
                      }`}
                    >
                      {c.isActive ? 'Active' : 'Disabled'}
                    </button>
                  </div>

                  {/* Scope / Assigned user badge */}
                  <div className="mt-1.5">
                    {c.assignedUserId ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10px] font-bold max-w-full truncate">
                        <UserCheck className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          User Only: {assignedUser ? formatCustomerLabel(assignedUser) : c.assignedUserId.slice(0, 8)}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brand-bg text-brand-muted border border-brand-border text-[10px] font-semibold">
                        <Users className="w-3 h-3 shrink-0" />
                        <span>All Customers (Public)</span>
                      </span>
                    )}
                  </div>

                  <p className="text-xs font-bold text-brand-dark mt-2 leading-snug">{c.description}</p>
                </div>

                <div className="space-y-2.5">
                  <div className="pt-2.5 border-t border-brand-border/60 text-[11px] text-brand-muted flex flex-wrap justify-between gap-2">
                    <span>
                      Min Order: <strong>₹{c.minOrderValue}</strong>
                    </span>
                    <span>
                      Discount:{' '}
                      <strong>
                        {c.discountType === 'flat' ? `₹${c.discountValue}` : `${c.discountValue}%`}
                      </strong>
                      {c.discountType === 'percentage' && c.maxDiscount ? (
                        <span className="text-[10px] font-normal"> (max ₹{c.maxDiscount})</span>
                      ) : null}
                    </span>
                  </div>

                  {/* Edit & Delete Actions */}
                  {isConfirmingDelete ? (
                    <div className="p-2 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-red-800">Delete {c.code}?</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => setConfirmDeleteCode(null)}
                          className="px-2 py-1 rounded-lg bg-white border border-gray-300 text-[10px] font-bold text-gray-700 hover:bg-gray-100"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => handleConfirmDelete(c)}
                          className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[10px] font-black inline-flex items-center gap-1 disabled:opacity-60"
                        >
                          {isDeleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(c)}
                        className="flex-1 py-1.5 px-2.5 rounded-xl border border-brand-border bg-brand-bg hover:bg-white hover:border-brand-green/50 text-[11px] font-bold text-brand-dark inline-flex items-center justify-center gap-1 transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-brand-green" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCode(c.code)}
                        className="py-1.5 px-3 rounded-xl border border-red-200 bg-red-50/70 hover:bg-red-100 text-[11px] font-bold text-red-700 inline-flex items-center justify-center gap-1 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-2xl border border-brand-border">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-black text-brand-dark">
                {editingCoupon ? `Edit Coupon (${editingCoupon.code})` : 'Create New Coupon Code'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-brand-muted hover:text-black"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-brand-dark mb-1">Coupon Code *</label>
                <input
                  type="text"
                  required
                  value={formState.code}
                  onChange={(e) =>
                    setFormState({ ...formState, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })
                  }
                  placeholder="e.g. FESTIVE15"
                  maxLength={30}
                  className="w-full px-3 py-2 border border-brand-border rounded-xl font-bold uppercase outline-none focus:border-brand-green"
                />
                <p className="text-[10px] text-brand-muted mt-0.5">3-30 uppercase letters & numbers (no spaces)</p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-brand-dark mb-1">Discount Type</label>
                  <select
                    value={formState.discountType}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        discountType: e.target.value as 'flat' | 'percentage',
                        maxDiscount: e.target.value === 'flat' ? undefined : formState.maxDiscount,
                      })
                    }
                    className="w-full px-3 py-2 border border-brand-border rounded-xl font-semibold outline-none focus:border-brand-green"
                  >
                    <option value="flat">Flat ₹</option>
                    <option value="percentage">Percentage %</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-brand-dark mb-1">
                    {formState.discountType === 'flat' ? 'Amount Off (₹) *' : 'Percent Off (%) *'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={formState.discountType === 'percentage' ? 100 : undefined}
                    required
                    value={formState.discountValue || ''}
                    onChange={(e) =>
                      setFormState({ ...formState, discountValue: parseInt(e.target.value, 10) || 0 })
                    }
                    className="w-full px-3 py-2 border border-brand-border rounded-xl font-bold text-brand-green outline-none focus:border-brand-green"
                  />
                </div>
              </div>

              <div className={`grid ${formState.discountType === 'percentage' ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}>
                <div>
                  <label className="block font-bold text-brand-dark mb-1">Minimum Cart Value (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={formState.minOrderValue}
                    onChange={(e) =>
                      setFormState({ ...formState, minOrderValue: parseInt(e.target.value, 10) || 0 })
                    }
                    className="w-full px-3 py-2 border border-brand-border rounded-xl font-semibold outline-none focus:border-brand-green"
                  />
                </div>
                {formState.discountType === 'percentage' && (
                  <div>
                    <label className="block font-bold text-brand-dark mb-1">Max Discount Cap (₹)</label>
                    <input
                      type="number"
                      min={0}
                      placeholder="No cap"
                      value={formState.maxDiscount ?? ''}
                      onChange={(e) => {
                        const v = parseInt(e.target.value, 10);
                        setFormState({ ...formState, maxDiscount: Number.isFinite(v) && v > 0 ? v : undefined });
                      }}
                      className="w-full px-3 py-2 border border-brand-border rounded-xl font-semibold outline-none focus:border-brand-green"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-brand-dark mb-1">Description</label>
                <input
                  type="text"
                  value={formState.description}
                  onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                  placeholder="e.g. ₹50 off on traditional pantry staples"
                  className="w-full px-3 py-2 border border-brand-border rounded-xl font-medium outline-none focus:border-brand-green"
                />
              </div>

              {/* Assign to All vs Specific Customer */}
              <div className="p-3 rounded-xl bg-brand-bg border border-brand-border space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-brand-dark">Who can use this coupon?</span>
                  <div className="inline-flex rounded-lg border border-brand-border bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAssignMode('all');
                        setSelectedAssignee(null);
                        setFormState((prev) => ({ ...prev, assignedUserId: null }));
                      }}
                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-colors ${
                        assignMode === 'all' ? 'bg-brand-green text-white' : 'text-brand-muted hover:text-brand-dark'
                      }`}
                    >
                      All Users
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssignMode('user')}
                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-colors ${
                        assignMode === 'user' ? 'bg-indigo-600 text-white' : 'text-brand-muted hover:text-brand-dark'
                      }`}
                    >
                      Specific User
                    </button>
                  </div>
                </div>

                {assignMode === 'user' && (
                  <div className="space-y-2">
                    {formState.assignedUserId && (
                      <div className="p-2 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] font-black text-indigo-900 truncate">
                            {selectedAssignee ? formatCustomerLabel(selectedAssignee) : formState.assignedUserId}
                          </p>
                          {selectedAssignee && (
                            <p className="text-[10px] text-indigo-700 truncate">
                              {[selectedAssignee.email, selectedAssignee.phone].filter(Boolean).join(' • ') ||
                                selectedAssignee.id}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAssignee(null);
                            setFormState((prev) => ({ ...prev, assignedUserId: null }));
                          }}
                          className="text-[10px] font-bold text-red-600 hover:underline shrink-0"
                        >
                          Change
                        </button>
                      </div>
                    )}

                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-brand-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Search user by name, email, or phone..."
                        className="w-full pl-8 pr-3 py-1.5 bg-white border border-brand-border rounded-lg text-[11px] outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div className="max-h-36 overflow-y-auto rounded-lg border border-brand-border bg-white divide-y divide-brand-border/60">
                      {isSearchingUsers ? (
                        <div className="p-3 text-center text-[11px] text-brand-muted flex items-center justify-center gap-1.5">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Searching accounts...</span>
                        </div>
                      ) : userOptions.length === 0 ? (
                        <div className="p-3 text-center text-[11px] text-brand-muted">
                          No signed-in user accounts found.
                        </div>
                      ) : (
                        userOptions.map((u) => {
                          const isSelected = formState.assignedUserId === u.id;
                          return (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => {
                                setSelectedAssignee(u);
                                setFormState((prev) => ({ ...prev, assignedUserId: u.id }));
                              }}
                              className={`w-full px-2.5 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                                isSelected ? 'bg-indigo-50' : 'hover:bg-brand-bg'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="text-[11px] font-bold text-brand-dark truncate">
                                  {formatCustomerLabel(u)}
                                </p>
                                <p className="text-[10px] text-brand-muted truncate">
                                  {[u.email, u.phone, u.role].filter(Boolean).join(' • ')}
                                </p>
                              </div>
                              {isSelected && <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" />}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 pt-0.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={formState.isActive}
                  onChange={(e) => setFormState({ ...formState, isActive: e.target.checked })}
                  className="rounded border-brand-border text-brand-green focus:ring-brand-green"
                />
                <span className="font-bold text-brand-dark">Active (customers can apply immediately)</span>
              </label>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-1.5 border border-brand-border rounded-xl text-brand-muted hover:bg-gray-100 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-1.5 bg-brand-green hover:bg-brand-greenDark text-white rounded-xl font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingCoupon ? 'Save Changes' : 'Save Coupon'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
