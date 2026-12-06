'use client';

import { useState, useEffect } from 'react';
import { Percent, Calendar, Clock, Trash2, Save, Sparkles, Tag } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  saveStoreDiscountAction,
  clearStoreDiscountAction,
} from '../../../app/actions/adminDiscounts';
import {
  combineLagosDateTime,
  splitLagosDateTime,
  formatLagosDateTime,
  getDiscountStatus,
} from '../../lib/discounts';
import { broadcastProductChange } from '../../utils/productSync';

const STATUS_BADGE_STYLES = {
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  scheduled: 'bg-amber-50 text-amber-700 border-amber-200',
  expired: 'bg-gray-100 text-gray-600 border-gray-200',
  off: 'bg-gray-100 text-gray-500 border-gray-200',
};

const STATUS_LABELS = {
  active: 'Active Now',
  scheduled: 'Scheduled',
  expired: 'Expired',
  off: 'Off',
};

function getPresetRange(hours) {
  const start = new Date();
  const end = new Date(start.getTime() + hours * 60 * 60 * 1000);
  return {
    start: splitLagosDateTime(start.toISOString()),
    end: splitLagosDateTime(end.toISOString()),
  };
}

export function StoreDiscountPanel({ storeDiscount, onUpdated }) {
  const [active, setActive] = useState(Boolean(storeDiscount?.active));
  const [type, setType] = useState(storeDiscount?.type || 'percent');
  const [value, setValue] = useState(storeDiscount?.value ?? 15);
  const [bannerText, setBannerText] = useState(storeDiscount?.bannerText || '');
  const [startDate, setStartDate] = useState(() => splitLagosDateTime(storeDiscount?.startsAt).date);
  const [startTime, setStartTime] = useState(() => splitLagosDateTime(storeDiscount?.startsAt).time || '09:00');
  const [endDate, setEndDate] = useState(() => splitLagosDateTime(storeDiscount?.endsAt).date);
  const [endTime, setEndTime] = useState(() => splitLagosDateTime(storeDiscount?.endsAt).time || '23:59');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setActive(Boolean(storeDiscount?.active));
    setType(storeDiscount?.type || 'percent');
    setValue(storeDiscount?.value ?? 15);
    setBannerText(storeDiscount?.bannerText || '');
    const s = splitLagosDateTime(storeDiscount?.startsAt);
    const e = splitLagosDateTime(storeDiscount?.endsAt);
    setStartDate(s.date);
    setStartTime(s.time || '09:00');
    setEndDate(e.date);
    setEndTime(e.time || '23:59');
  }, [storeDiscount]);

  const status = getDiscountStatus(storeDiscount);

  const applyPreset = (hours) => {
    const range = getPresetRange(hours);
    setStartDate(range.start.date);
    setStartTime(range.start.time);
    setEndDate(range.end.date);
    setEndTime(range.end.time);
    setActive(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const startsAt = combineLagosDateTime(startDate, startTime);
    const endsAt = combineLagosDateTime(endDate, endTime);

    if (!startsAt || !endsAt) {
      toast.error('Please pick both start and end date & time.');
      return;
    }

    setSaving(true);
    try {
      const res = await saveStoreDiscountAction({
        active,
        type,
        value: Number(value),
        startsAt,
        endsAt,
        bannerText,
      });

      if (!res?.success) {
        toast.error(res?.error || 'Failed to save storewide discount');
        return;
      }

      onUpdated?.(res.storeDiscount);
      broadcastProductChange(null, 'store_discount_updated', { storeDiscount: res.storeDiscount });
      toast.success('All-Products discount schedule saved!');
    } catch (err) {
      toast.error(err.message || 'Error saving storewide discount');
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    setSaving(true);
    try {
      const res = await clearStoreDiscountAction();
      if (!res?.success) {
        toast.error(res?.error || 'Failed to clear storewide discount');
        return;
      }
      onUpdated?.(null);
      broadcastProductChange(null, 'store_discount_updated', { storeDiscount: null });
      toast.success('All-Products discount cleared.');
    } catch (err) {
      toast.error(err.message || 'Error clearing storewide discount');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-[24px] p-5 sm:p-8 border border-black/[0.04] shadow-[0_8px_24px_rgba(17,17,17,0.06)] space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-black/[0.06]">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-[#EDE9FE] text-[#7C3AED] flex items-center justify-center">
              <Percent className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-[#111111]">All-Products Catalog Discount</h2>
              <p className="text-xs text-gray-500">
                Applies across every product unless a product has its own active discount.
              </p>
            </div>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border w-fit ${
            STATUS_BADGE_STYLES[status] || STATUS_BADGE_STYLES.off
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-current" />
          {STATUS_LABELS[status] || 'Off'}
        </span>
      </div>

      {storeDiscount?.startsAt && storeDiscount?.endsAt && (
        <div className="bg-[#F7F7F8] rounded-2xl p-3.5 text-xs text-gray-700 flex flex-wrap items-center justify-between gap-2 border border-black/[0.04]">
          <span>
            <strong>Current Schedule:</strong> {formatLagosDateTime(storeDiscount.startsAt)} &rarr;{' '}
            {formatLagosDateTime(storeDiscount.endsAt)}
          </span>
          <span className="font-bold text-[#7C3AED]">
            {storeDiscount.type === 'fixed'
              ? `₦${Number(storeDiscount.value).toLocaleString()} OFF`
              : `${storeDiscount.value}% OFF`}
          </span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-5">
        {/* Enable Toggle & Quick Presets */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="w-4 h-4 accent-[#7C3AED] rounded cursor-pointer"
            />
            <span className="text-xs font-bold text-[#111111]">
              Enable All-Products Scheduled Discount
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-gray-500 mr-1">Quick Duration:</span>
            {[
              { label: '24 Hours', hours: 24 },
              { label: 'Weekend (48h)', hours: 48 },
              { label: '7 Days', hours: 168 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset.hours)}
                className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#EDE9FE] text-[#6D28D9] hover:bg-[#DDD6FE] transition-colors cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Type, Value, Banner */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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

          <div>
            <label className="text-xs font-bold text-gray-700 block mb-1.5">
              Sale Banner Headline (Optional)
            </label>
            <div className="relative">
              <Tag className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                maxLength={140}
                placeholder="e.g. Weekend Flash Sale"
                value={bannerText}
                onChange={(e) => setBannerText(e.target.value)}
                className="w-full bg-[#EDEDEF] focus:bg-white border border-transparent focus:border-[#7C3AED] rounded-xl pl-8 pr-3 py-2.5 text-xs text-[#111111] outline-none"
              />
            </div>
          </div>
        </div>

        {/* Start & End Date + Time (WAT / Africa/Lagos) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[#F7F7F8] p-4 rounded-2xl border border-black/[0.04] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#111111] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#7C3AED]" />
                Starts On
              </span>
              <span className="text-[10px] font-mono font-bold text-gray-500">WAT (Africa/Lagos)</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full bg-white border border-black/10 rounded-xl px-3 py-2 text-xs font-medium text-[#111111] outline-none focus:border-[#7C3AED]"
              />
              <div className="relative">
                <Clock className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full bg-white border border-black/10 rounded-xl pl-8 pr-2.5 py-2 text-xs font-medium text-[#111111] outline-none focus:border-[#7C3AED]"
                />
              </div>
            </div>
          </div>

          <div className="bg-[#F7F7F8] p-4 rounded-2xl border border-black/[0.04] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#111111] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#7C3AED]" />
                Ends On
              </span>
              <span className="text-[10px] font-mono font-bold text-gray-500">WAT (Africa/Lagos)</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full bg-white border border-black/10 rounded-xl px-3 py-2 text-xs font-medium text-[#111111] outline-none focus:border-[#7C3AED]"
              />
              <div className="relative">
                <Clock className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full bg-white border border-black/10 rounded-xl pl-8 pr-2.5 py-2 text-xs font-medium text-[#111111] outline-none focus:border-[#7C3AED]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {storeDiscount ? (
            <button
              type="button"
              disabled={saving}
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Storewide Discount</span>
            </button>
          ) : (
            <span className="text-[11px] text-gray-400 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-[#7C3AED]" />
              Changes reflect across storefront &amp; checkout immediately.
            </span>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold shadow-md transition-all cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Catalog Discount'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
