import React, { useEffect, useState } from 'react';
import { Sparkles, Tag } from 'lucide-react';
import { apiPublicFetch } from '../lib/api';
import {
  type CouponLike,
  type PricingTargetScope,
  formatCouponConditionLabel,
} from '../lib/pricing';

interface CouponSuggestionsBarProps {
  targetScope: PricingTargetScope;
  subtotal?: number;
  units?: number;
  selectedCode?: string;
  onSelectCoupon: (code: string, coupon?: CouponLike) => void;
  compact?: boolean;
  className?: string;
}

export const CouponSuggestionsBar: React.FC<CouponSuggestionsBarProps> = ({
  targetScope,
  subtotal,
  units,
  selectedCode,
  onSelectCoupon,
  compact = false,
  className = '',
}) => {
  const [coupons, setCoupons] = useState<CouponLike[]>([]);
  const [totalAvailable, setTotalAvailable] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    params.set('scope', targetScope);
    if (typeof subtotal === 'number' && Number.isFinite(subtotal)) {
      params.set('subtotal', String(Math.max(0, Math.round(subtotal))));
    }
    if (typeof units === 'number' && Number.isFinite(units)) {
      params.set('units', String(Math.max(1, Math.round(units))));
    }

    apiPublicFetch<{ coupons?: CouponLike[]; totalAvailable?: number }>(
      `/api/coupons/available?${params.toString()}`
    )
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res?.coupons) ? res.coupons : [];
        const count =
          typeof res?.totalAvailable === 'number' ? res.totalAvailable : list.length;
        setCoupons(list);
        setTotalAvailable(Math.max(0, count));
      })
      .catch(() => {
        if (!active) return;
        setCoupons([]);
        setTotalAvailable(0);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [targetScope, subtotal, units]);

  const normalizedSelected = (selectedCode || '').trim().toUpperCase();

  return (
    <div
      className={`rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/50 ${
        compact ? 'px-2.5 py-2' : 'px-3 py-2.5'
      } space-y-1.5 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
          <Tag className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400 shrink-0" />
          <span className="tabular-nums">
            {loading
              ? 'Checking broadcasted coupons...'
              : `${totalAvailable} coupon${totalAvailable === 1 ? '' : 's'} available`}
          </span>
        </div>
        {totalAvailable > 0 && (
          <span className="text-[10px] text-slate-500 dark:text-slate-400">
            Click a suggestion to apply
          </span>
        )}
      </div>

      {!loading && coupons.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {coupons.map((c) => {
            const code = String(c.code || '').trim().toUpperCase();
            const isSelected = Boolean(normalizedSelected && normalizedSelected === code);
            const condLabel = formatCouponConditionLabel(c);
            const discountText =
              c.discountType === 'percent'
                ? `${Math.round(Number(c.discountValue || 0))}% OFF`
                : `${Math.round(Number(c.discountValue || 0))} pts OFF`;

            return (
              <button
                key={code}
                type="button"
                onClick={() => onSelectCoupon(code, c)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] font-medium transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'border-blue-600 dark:border-cyan-400 bg-blue-50 dark:bg-cyan-950/60 text-blue-800 dark:text-cyan-200'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-400 dark:hover:border-cyan-500'
                }`}
              >
                {c.conditionType === 'bogo' && (
                  <Sparkles className="h-2.5 w-2.5 text-amber-600 dark:text-amber-400 shrink-0" />
                )}
                <span className="font-mono font-bold tracking-wide">{code}</span>
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
                  {discountText}
                </span>
                {condLabel && (
                  <span className="text-amber-700 dark:text-amber-300 border-l border-slate-200 dark:border-slate-700 pl-1.5">
                    {condLabel}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
