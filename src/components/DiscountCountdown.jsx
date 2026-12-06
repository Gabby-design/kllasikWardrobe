'use client';

import { useState, useEffect, useRef } from 'react';
import { Clock } from 'lucide-react';

function computeRemaining(endsAt) {
  if (!endsAt) return 0;
  const target = new Date(endsAt).getTime();
  if (Number.isNaN(target)) return 0;
  return Math.max(0, target - Date.now());
}

function formatRemaining(ms, compact) {
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, '0');

  if (days > 0) {
    return compact ? `${days}d ${pad(hours)}h` : `${days}d ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
  }
  return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}

/**
 * Live countdown badge that ticks every second until endsAt and notifies onExpire once.
 */
export function DiscountCountdown({ endsAt, compact = false, onExpire, className = '' }) {
  // Keep initial render deterministic across SSR and hydration; populate live timer post-mount.
  const [remainingMs, setRemainingMs] = useState(null);
  const expiredFiredRef = useRef(false);

  useEffect(() => {
    expiredFiredRef.current = false;
    const initial = computeRemaining(endsAt);
    setRemainingMs(initial);
    if (initial <= 0) return;

    const timer = setInterval(() => {
      const next = computeRemaining(endsAt);
      setRemainingMs(next);
      if (next <= 0) {
        clearInterval(timer);
        if (!expiredFiredRef.current) {
          expiredFiredRef.current = true;
          onExpire?.();
        }
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [endsAt, onExpire]);

  if (!endsAt || remainingMs === null || remainingMs <= 0) return null;

  return (
    <span
      className={`inline-flex items-center gap-1 font-mono font-bold tabular-nums ${
        compact ? 'text-[10px]' : 'text-[11px]'
      } ${className}`}
    >
      <Clock className={compact ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'} />
      <span>Ends in {formatRemaining(remainingMs, compact)}</span>
    </span>
  );
}
