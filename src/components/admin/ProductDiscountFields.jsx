'use client';

import { useState } from 'react';
import { Percent, Calendar, Clock, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import {
  combineLagosDateTime,
  splitLagosDateTime,
  getDiscountStatus,
} from '../../lib/discounts';

/**
 * Build initial form state from an existing product discount object.
 */
export function createDiscountFormState(discount = null) {
  const start = splitLagosDateTime(discount?.startsAt);
  const end = splitLagosDateTime(discount?.endsAt);
  return {
    enabled: Boolean(discount && (discount.active || discount.startsAt || discount.value)),
    active: discount ? Boolean(discount.active) : true,
    type: discount?.type || 'percent',
    value: discount?.value ?? 15,
    startDate: start.date,
    startTime: start.time || '09:00',
    endDate: end.date,
    endTime: end.time || '23:59',
  };
}

/**
 * Convert ProductDiscountFields form state into validated payload (or null when cleared/disabled).
 */
export function serializeDiscountFormState(formState, productPrice) {
  if (!formState || !formState.enabled) {
    return null;
  }
  const startsAt = combineLagosDateTime(formState.startDate, formState.startTime);
  const endsAt = combineLagosDateTime(formState.endDate, formState.endTime);

  if (!startsAt || !endsAt) {
    throw new Error('Product discount requires both start and end date & time.');
  }

  const numericValue = Number(formState.value);
  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    throw new Error('Product discount value must be greater than 0.');
  }
  if (formState.type === 'percent' && (numericValue < 1 || numericValue >= 100)) {
    throw new Error('Product percentage discount must be between 1% and 99%.');
  }
  if (formState.type === 'fixed' && numericValue >= Number(productPrice || 0)) {
    throw new Error('Fixed product discount must be less than the product price.');
  }
  if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
    throw new Error('Product discount end date/time must be after start date/time.');
  }

  return {
    active: Boolean(formState.active),
    type: formState.type === 'fixed' ? 'fixed' : 'percent',
    value: Math.round(numericValue),
    startsAt,
    endsAt,
  };
}

/**
 * Collapsible scheduled discount form section shared by New Product and Edit Product modals.
 */
export function ProductDiscountFields({ value, onChange, productPrice = 0 }) {
  const [expanded, setExpanded] = useState(Boolean(value?.enabled));
  const state = value || createDiscountFormState(null);

  const patch = (updates) => {
    onChange?.({ ...state, ...updates });
  };

  const basePrice = Math.max(0, Number(productPrice || 0));
  const numVal = Math.max(0, Number(state.value || 0));
  const previewOff =
    state.type === 'fixed' ? Math.round(numVal) : Math.round((basePrice * numVal) / 100);
  const previewFinal = Math.max(0, basePrice - previewOff);

  const currentStartsAt = combineLagosDateTime(state.startDate, state.startTime);
  const currentEndsAt = combineLagosDateTime(state.endDate, state.endTime);
  const liveStatus = state.enabled
    ? getDiscountStatus({
        active: state.active,
        startsAt: currentStartsAt,
        endsAt: currentEndsAt,
      })
    : 'off';

  return (
    <div className="bg-[#F7F7F8] rounded-2xl border border-black/[0.06] overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-black/[0.02] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-[#EDE9FE] text-[#7C3AED] flex items-center justify-center">
            <Percent className="w-3.5 h-3.5" />
          </span>
          <div>
            <span className="text-xs font-bold text-[#111111] block">
              Scheduled Product Discount (Optional)
            </span>
            <span className="text-[10px] text-gray-500">
              {state.enabled
                ? `${state.type === 'fixed' ? `₦${numVal.toLocaleString()}` : `${numVal}%`} off • Status: ${liveStatus.toUpperCase()}`
                : 'Overrides any storewide discount when active'}
            </span>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-gray-500" />
        ) : (
          <ChevronDown className="w-4 h-4 text-gray-500" />
        )}
      </button>

      {expanded && (
        <div className="px-4 pb-4 pt-2 border-t border-black/[0.05] space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={state.enabled}
                onChange={(e) => patch({ enabled: e.target.checked, active: true })}
                className="w-4 h-4 accent-[#7C3AED] rounded cursor-pointer"
              />
              <span className="text-xs font-bold text-[#111111]">
                Schedule discount on this product
              </span>
            </label>

            {state.enabled && (
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gray-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={state.active}
                    onChange={(e) => patch({ active: e.target.checked })}
                    className="w-3.5 h-3.5 accent-[#7C3AED] rounded cursor-pointer"
                  />
                  Active
                </label>
                <button
                  type="button"
                  onClick={() => onChange?.(createDiscountFormState(null))}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 hover:text-red-700 px-2 py-1 rounded-full bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  Clear
                </button>
              </div>
            )}
          </div>

          {state.enabled && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-600 block mb-1">Type</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: 'percent', label: '% Off' },
                      { id: 'fixed', label: '₦ Off' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => patch({ type: opt.id })}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                          state.type === opt.id
                            ? 'bg-[#7C3AED] text-white'
                            : 'bg-white text-gray-700 border border-black/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-gray-600 block mb-1">
                    {state.type === 'percent' ? 'Percentage (1–99%)' : 'Amount Off (₦)'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={state.type === 'percent' ? 99 : undefined}
                    value={state.value}
                    onChange={(e) => patch({ value: e.target.value })}
                    className="w-full bg-white border border-black/10 rounded-xl px-3 py-2 text-xs font-bold text-[#111111] outline-none focus:border-[#7C3AED]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-gray-600 flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-[#7C3AED]" />
                    Start (WAT / Lagos)
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="date"
                      value={state.startDate}
                      onChange={(e) => patch({ startDate: e.target.value })}
                      className="w-full bg-white border border-black/10 rounded-xl px-2.5 py-1.5 text-xs text-[#111111] outline-none focus:border-[#7C3AED]"
                    />
                    <div className="relative">
                      <Clock className="w-3 h-3 text-gray-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="time"
                        value={state.startTime}
                        onChange={(e) => patch({ startTime: e.target.value })}
                        className="w-full bg-white border border-black/10 rounded-xl pl-6 pr-2 py-1.5 text-xs text-[#111111] outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-gray-600 flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-[#7C3AED]" />
                    End (WAT / Lagos)
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="date"
                      value={state.endDate}
                      onChange={(e) => patch({ endDate: e.target.value })}
                      className="w-full bg-white border border-black/10 rounded-xl px-2.5 py-1.5 text-xs text-[#111111] outline-none focus:border-[#7C3AED]"
                    />
                    <div className="relative">
                      <Clock className="w-3 h-3 text-gray-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="time"
                        value={state.endTime}
                        onChange={(e) => patch({ endTime: e.target.value })}
                        className="w-full bg-white border border-black/10 rounded-xl pl-6 pr-2 py-1.5 text-xs text-[#111111] outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {basePrice > 0 && (
                <div className="bg-white rounded-xl px-3 py-2 border border-black/[0.06] flex items-center justify-between text-xs">
                  <span className="text-gray-500 font-medium">Preview Sale Price:</span>
                  <span className="font-bold text-[#111111]">
                    <span className="line-through decoration-red-500 decoration-[1.5px] text-gray-500 text-xs sm:text-sm mr-2">
                      ₦{basePrice.toLocaleString()}
                    </span>
                    <span className="text-[#7C3AED]">₦{previewFinal.toLocaleString()}</span>
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
