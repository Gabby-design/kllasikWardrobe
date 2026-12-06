'use client';

import { useState, useMemo } from 'react';
import {
  Search,
  Check,
  Calendar,
  Clock,
  Save,
  Trash2,
  Edit3,
  Pause,
  Play,
  Tag,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  applyProductDiscountsAction,
  updateProductDiscountAction,
} from '../../../app/actions/adminDiscounts';
import {
  combineLagosDateTime,
  splitLagosDateTime,
  formatLagosDateTime,
  getDiscountStatus,
  getEffectivePrice,
} from '../../lib/discounts';
import { broadcastProductChange } from '../../utils/productSync';

const STATUS_STYLES = {
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  scheduled: 'bg-amber-50 text-amber-700 border-amber-200',
  expired: 'bg-gray-100 text-gray-600 border-gray-200',
  off: 'bg-gray-100 text-gray-500 border-gray-200',
};

function getPresetRange(hours) {
  const start = new Date();
  const end = new Date(start.getTime() + hours * 60 * 60 * 1000);
  return {
    start: splitLagosDateTime(start.toISOString()),
    end: splitLagosDateTime(end.toISOString()),
  };
}

export function ProductDiscountManager({ products = [], onProductsUpdated }) {
  const [selectedIds, setSelectedIds] = useState([]);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'discounted' | 'none'

  const [active, setActive] = useState(true);
  const [type, setType] = useState('percent');
  const [value, setValue] = useState(15);
  const [startDate, setStartDate] = useState(() => splitLagosDateTime(new Date().toISOString()).date);
  const [startTime, setStartTime] = useState(() => splitLagosDateTime(new Date().toISOString()).time || '09:00');
  const [endDate, setEndDate] = useState(() => splitLagosDateTime(new Date(Date.now() + 48 * 3600 * 1000).toISOString()).date);
  const [endTime, setEndTime] = useState('23:59');
  const [saving, setSaving] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (products || []).filter((p) => {
      const hasDiscount = Boolean(p.discount);
      if (filterMode === 'discounted' && !hasDiscount) return false;
      if (filterMode === 'none' && hasDiscount) return false;
      if (!q) return true;
      return (
        p.title?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q) ||
        p.id?.toLowerCase().includes(q)
      );
    });
  }, [products, search, filterMode]);

  const productsWithDiscount = useMemo(
    () => (products || []).filter((p) => Boolean(p.discount)),
    [products]
  );

  const selectedProducts = useMemo(
    () => (products || []).filter((p) => selectedIds.includes(p.id)),
    [products, selectedIds]
  );

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const loadSingleProductIntoEditor = (prod) => {
    setSelectedIds([prod.id]);
    if (prod.discount) {
      setActive(Boolean(prod.discount.active));
      setType(prod.discount.type || 'percent');
      setValue(prod.discount.value ?? 15);
      const s = splitLagosDateTime(prod.discount.startsAt);
      const e = splitLagosDateTime(prod.discount.endsAt);
      if (s.date) setStartDate(s.date);
      if (s.time) setStartTime(s.time);
      if (e.date) setEndDate(e.date);
      if (e.time) setEndTime(e.time);
    } else {
      setActive(true);
    }
    toast.success(`Loaded "${prod.title}" into editor`);
  };

  const applyPreset = (hours) => {
    const range = getPresetRange(hours);
    setStartDate(range.start.date);
    setStartTime(range.start.time);
    setEndDate(range.end.date);
    setEndTime(range.end.time);
    setActive(true);
  };

  const mergeUpdatedProducts = (updatedList) => {
    if (!Array.isArray(updatedList) || updatedList.length === 0) return;
    const map = new Map(updatedList.map((p) => [p.id, p]));
    const nextAll = (products || []).map((p) => map.get(p.id) || p);
    onProductsUpdated?.(nextAll);
    broadcastProductChange(updatedList[0], 'product_discounts_updated', { products: nextAll });
  };

  const handleApplyToSelected = async (e) => {
    e.preventDefault();
    if (selectedIds.length === 0) {
      toast.error('Select at least 1 product first.');
      return;
    }
    const startsAt = combineLagosDateTime(startDate, startTime);
    const endsAt = combineLagosDateTime(endDate, endTime);
    if (!startsAt || !endsAt) {
      toast.error('Pick both start and end date & time.');
      return;
    }

    setSaving(true);
    try {
      const res = await applyProductDiscountsAction(selectedIds, {
        active,
        type,
        value: Number(value),
        startsAt,
        endsAt,
      });
      if (!res?.success) {
        toast.error(res?.error || 'Failed to apply discount');
        return;
      }
      mergeUpdatedProducts(res.products);
      toast.success(
        `Discount applied to ${res.products.length} product${res.products.length > 1 ? 's' : ''}!`
      );
    } catch (err) {
      toast.error(err.message || 'Error applying discount');
    } finally {
      setSaving(false);
    }
  };

  const handleClearSelected = async () => {
    if (selectedIds.length === 0) return;
    setSaving(true);
    try {
      const res = await applyProductDiscountsAction(selectedIds, null);
      if (!res?.success) {
        toast.error(res?.error || 'Failed to clear selected discounts');
        return;
      }
      mergeUpdatedProducts(res.products);
      toast.success(`Cleared discount from ${res.products.length} product(s).`);
    } catch (err) {
      toast.error(err.message || 'Error clearing discounts');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleProductDiscount = async (prod) => {
    if (!prod?.discount) return;
    setSaving(true);
    try {
      const res = await updateProductDiscountAction(prod.id, {
        ...prod.discount,
        active: !prod.discount.active,
      });
      if (!res?.success || !res?.product) {
        toast.error(res?.error || 'Failed to update discount');
        return;
      }
      mergeUpdatedProducts([res.product]);
      toast.success(res.product.discount?.active ? 'Discount resumed' : 'Discount paused');
    } catch (err) {
      toast.error(err.message || 'Error toggling discount');
    } finally {
      setSaving(false);
    }
  };

  const handleClearSingle = async (prod) => {
    setSaving(true);
    try {
      const res = await updateProductDiscountAction(prod.id, null);
      if (!res?.success || !res?.product) {
        toast.error(res?.error || 'Failed to remove discount');
        return;
      }
      mergeUpdatedProducts([res.product]);
      toast.success(`Removed discount from "${prod.title}"`);
    } catch (err) {
      toast.error(err.message || 'Error removing discount');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-[24px] p-5 sm:p-8 border border-black/[0.04] shadow-[0_8px_24px_rgba(17,17,17,0.06)] space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-black/[0.06]">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-full bg-[#EDE9FE] text-[#7C3AED] flex items-center justify-center">
              <Tag className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-[#111111]">
                Single or Multi-Product Discount Editor
              </h2>
              <p className="text-xs text-gray-500">
                Pick one particular product or check a few products, set the discount and schedule, and apply.
              </p>
            </div>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#EDE9FE] text-[#6D28D9] w-fit">
            {selectedIds.length} Selected
          </span>
        </div>

        {/* Step 1: Product Picker */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search products by name or category..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-[#EDEDEF] focus:bg-white border border-transparent focus:border-[#7C3AED] rounded-full pl-9 pr-4 py-2 text-xs text-[#111111] outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: `All (${products.length})` },
                { id: 'discounted', label: `Discounted (${productsWithDiscount.length})` },
                { id: 'none', label: 'No Discount' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterMode(f.id)}
                  className={`text-[11px] font-bold px-3 py-1.5 rounded-full cursor-pointer transition-colors ${
                    filterMode === f.id
                      ? 'bg-[#111111] text-white'
                      : 'bg-[#EDEDEF] text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSelectedIds(filteredProducts.map((p) => p.id))}
                className="text-[11px] font-bold px-3 py-1.5 rounded-full bg-[#EDE9FE] text-[#6D28D9] hover:bg-[#DDD6FE] cursor-pointer"
              >
                Select Shown
              </button>
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-[11px] font-bold px-3 py-1.5 rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 cursor-pointer"
                >
                  Clear Pick
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
            {filteredProducts.map((prod) => {
              const isSelected = selectedIds.includes(prod.id);
              const prodStatus = getDiscountStatus(prod.discount);
              return (
                <div
                  key={prod.id}
                  onClick={() => toggleSelect(prod.id)}
                  className={`flex items-center gap-3 p-2.5 rounded-2xl border cursor-pointer transition-all select-none ${
                    isSelected
                      ? 'bg-[#EDE9FE]/40 border-[#7C3AED] ring-1 ring-[#7C3AED]'
                      : 'bg-[#F7F7F8] border-black/[0.04] hover:border-black/15'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
                      isSelected
                        ? 'bg-[#7C3AED] border-[#7C3AED] text-white'
                        : 'bg-white border-gray-300'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                  </div>
                  <img
                    src={prod.image}
                    alt={prod.title}
                    className="w-10 h-10 rounded-xl object-cover bg-[#EDEDEF] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#111111] truncate">{prod.title}</div>
                    <div className="flex items-center gap-1.5 text-[10px] text-gray-500 mt-0.5">
                      <span className="font-semibold text-[#7C3AED]">
                        ₦{Number(prod.price || 0).toLocaleString()}
                      </span>
                      <span>&bull;</span>
                      <span className="truncate">{prod.category}</span>
                      {prod.discount && (
                        <span
                          className={`px-1.5 py-0.2 rounded-full border text-[9px] font-bold uppercase ${
                            STATUS_STYLES[prodStatus] || STATUS_STYLES.off
                          }`}
                        >
                          {prod.discount.type === 'fixed'
                            ? `-₦${Number(prod.discount.value).toLocaleString()}`
                            : `-${prod.discount.value}%`}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Step 2: Discount Schedule Form */}
        <form onSubmit={handleApplyToSelected} className="space-y-4 pt-4 border-t border-black/[0.06]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="w-4 h-4 accent-[#7C3AED] rounded cursor-pointer"
              />
              <span className="text-xs font-bold text-[#111111]">
                Active during scheduled window
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-gray-500">Quick Duration:</span>
              {[
                { label: '24 Hours', hours: 24 },
                { label: 'Weekend (48h)', hours: 48 },
                { label: '7 Days', hours: 168 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyPreset(preset.hours)}
                  className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#EDE9FE] text-[#6D28D9] hover:bg-[#DDD6FE] cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-gray-700 block mb-1.5">Discount Type</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'percent', label: '% Percentage' },
                  { id: 'fixed', label: '₦ Fixed Off' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setType(opt.id)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      type === opt.id
                        ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
                        : 'bg-[#EDEDEF] text-gray-700 border-transparent hover:bg-gray-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-gray-700 block mb-1.5">
                {type === 'percent' ? 'Discount Percentage (1–99%)' : 'Discount Amount (₦)'}
              </label>
              <input
                type="number"
                min="1"
                max={type === 'percent' ? 99 : undefined}
                required
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="w-full bg-[#EDEDEF] focus:bg-white border border-transparent focus:border-[#7C3AED] rounded-xl px-3.5 py-2.5 text-xs font-bold text-[#111111] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#F7F7F8] p-4 rounded-2xl border border-black/[0.04] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#111111] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#7C3AED]" />
                  Starts On
                </span>
                <span className="text-[10px] font-mono font-bold text-gray-500">WAT (Africa/Lagos)</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full bg-white border border-black/10 rounded-xl px-3 py-2 text-xs text-[#111111] outline-none focus:border-[#7C3AED]"
                />
                <div className="relative">
                  <Clock className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full bg-white border border-black/10 rounded-xl pl-8 pr-2.5 py-2 text-xs text-[#111111] outline-none focus:border-[#7C3AED]"
                  />
                </div>
              </div>
            </div>

            <div className="bg-[#F7F7F8] p-4 rounded-2xl border border-black/[0.04] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#111111] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#7C3AED]" />
                  Ends On
                </span>
                <span className="text-[10px] font-mono font-bold text-gray-500">WAT (Africa/Lagos)</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full bg-white border border-black/10 rounded-xl px-3 py-2 text-xs text-[#111111] outline-none focus:border-[#7C3AED]"
                />
                <div className="relative">
                  <Clock className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full bg-white border border-black/10 rounded-xl pl-8 pr-2.5 py-2 text-xs text-[#111111] outline-none focus:border-[#7C3AED]"
                  />
                </div>
              </div>
            </div>
          </div>

          {selectedProducts.length > 0 && (
            <div className="bg-[#F7F7F8] rounded-2xl p-3 border border-black/[0.04] text-xs space-y-1">
              <span className="font-bold text-gray-600 block">Preview on Selected:</span>
              <div className="flex flex-wrap gap-2">
                {selectedProducts.slice(0, 4).map((p) => {
                  const base = Number(p.price || 0);
                  const off =
                    type === 'fixed' ? Math.round(Number(value || 0)) : Math.round((base * Number(value || 0)) / 100);
                  const next = Math.max(0, base - off);
                  return (
                    <span key={p.id} className="bg-white px-2.5 py-1 rounded-full border border-black/[0.06]">
                      <strong className="text-[#111111]">{p.title}:</strong>{' '}
                      <span className="line-through decoration-red-500 decoration-[1.5px] text-gray-500 text-xs sm:text-sm">₦{base.toLocaleString()}</span>{' '}
                      <span className="font-bold text-[#7C3AED]">₦{next.toLocaleString()}</span>
                    </span>
                  );
                })}
                {selectedProducts.length > 4 && (
                  <span className="text-gray-500 self-center">
                    +{selectedProducts.length - 4} more
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {selectedIds.length > 0 ? (
              <button
                type="button"
                disabled={saving}
                onClick={handleClearSelected}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Selected Discounts</span>
              </button>
            ) : (
              <span className="text-[11px] text-gray-400">
                Select 1 or more products above to apply or clear discounts.
              </span>
            )}

            <button
              type="submit"
              disabled={saving || selectedIds.length === 0}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold shadow-md transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {saving
                  ? 'Saving...'
                  : `Apply to ${selectedIds.length || 0} Product${selectedIds.length === 1 ? '' : 's'}`}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Step 3: Manage Individual Product Discounts */}
      <div className="bg-white rounded-[24px] p-5 sm:p-7 border border-black/[0.04] shadow-[0_8px_24px_rgba(17,17,17,0.06)] space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#111111]">
              Products with Individual Discounts ({productsWithDiscount.length})
            </h3>
            <p className="text-xs text-gray-500">
              Edit, pause/resume, or remove any single product&apos;s discount directly.
            </p>
          </div>
        </div>

        {productsWithDiscount.length === 0 ? (
          <div className="text-xs text-gray-500 bg-[#F7F7F8] rounded-2xl p-4 border border-black/[0.04]">
            No product-specific discounts configured yet. Pick a product above to create one.
          </div>
        ) : (
          <div className="divide-y divide-black/[0.05]">
            {productsWithDiscount.map((prod) => {
              const status = getDiscountStatus(prod.discount);
              const eff = getEffectivePrice(prod, null);
              const offLabel =
                prod.discount?.type === 'fixed'
                  ? `-₦${Number(prod.discount.value || 0).toLocaleString()}`
                  : `-${prod.discount?.value || 0}%`;

              return (
                <div
                  key={prod.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={prod.image}
                      alt={prod.title}
                      className="w-11 h-11 rounded-xl object-cover bg-[#EDEDEF] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs sm:text-sm font-bold text-[#111111] truncate">
                          {prod.title}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase ${
                            STATUS_STYLES[status] || STATUS_STYLES.off
                          }`}
                        >
                          {status}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EDE9FE] text-[#6D28D9]">
                          {offLabel}
                        </span>
                      </div>
                      <div className="text-[11px] text-gray-500 mt-0.5 flex flex-wrap items-center gap-2">
                        <span>
                          ₦{Number(prod.price || 0).toLocaleString()} &rarr;{' '}
                          <strong className="text-[#7C3AED]">
                            ₦{eff.finalPrice.toLocaleString()}
                          </strong>
                        </span>
                        <span>&bull;</span>
                        <span>
                          {formatLagosDateTime(prod.discount?.startsAt)} &rarr;{' '}
                          {formatLagosDateTime(prod.discount?.endsAt)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => loadSingleProductIntoEditor(prod)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#EDE9FE] text-[#6D28D9] hover:bg-[#DDD6FE] text-xs font-bold cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleToggleProductDiscount(prod)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#EDEDEF] text-gray-700 hover:bg-gray-200 text-xs font-bold cursor-pointer"
                    >
                      {prod.discount?.active ? (
                        <>
                          <Pause className="w-3 h-3" />
                          Pause
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3" />
                          Resume
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleClearSingle(prod)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-red-50 text-red-600 hover:bg-red-100 text-xs font-bold cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
