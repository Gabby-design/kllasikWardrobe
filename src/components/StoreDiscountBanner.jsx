'use client';

import { Sparkles } from 'lucide-react';
import { getDiscountStatus } from '../lib/discounts';
import { DiscountCountdown } from './DiscountCountdown';

/**
 * Storewide sale banner displayed when an All-Products discount is active.
 */
export function StoreDiscountBanner({ storeDiscount, onExpire }) {
  if (!storeDiscount || getDiscountStatus(storeDiscount) !== 'active') {
    return null;
  }

  const offText =
    storeDiscount.type === 'fixed'
      ? `₦${Number(storeDiscount.value || 0).toLocaleString()} OFF`
      : `${Math.round(Number(storeDiscount.value || 0))}% OFF`;

  const headline = storeDiscount.bannerText?.trim() || 'Limited-Time Storewide Sale';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-5">
      <div className="rounded-[20px] bg-gradient-to-r from-[#111111] via-[#2E1065] to-[#7C3AED] text-white px-4 py-3 sm:px-6 sm:py-3.5 shadow-[0_10px_28px_rgba(124,58,237,0.18)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-[#EDE9FE]" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs sm:text-sm font-bold truncate">{headline}</span>
              <span className="bg-white text-[#7C3AED] text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wide shrink-0">
                {offText} All Pieces
              </span>
            </div>
          </div>
        </div>

        <DiscountCountdown
          endsAt={storeDiscount.endsAt}
          onExpire={onExpire}
          className="bg-white/15 text-white px-3 py-1 rounded-full border border-white/20"
        />
      </div>
    </div>
  );
}
