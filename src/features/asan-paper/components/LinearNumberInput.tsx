import React, { useEffect, useState } from 'react';

export interface LinearNumberInputProps {
  label?: string;
  unit?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (val: number) => void;
  disabled?: boolean;
  compact?: boolean;
  accentClass?: string;
  className?: string;
}

/**
 * Dual parameter control pairing a linear range slider with a synchronized numerical input field.
 * Allows smooth dragging for exploration and exact keyboard entry for precision values.
 */
export const LinearNumberInput: React.FC<LinearNumberInputProps> = ({
  label,
  unit = '',
  value,
  min,
  max,
  step = 1,
  onChange,
  disabled = false,
  compact = false,
  accentClass = 'accent-blue-600',
  className = '',
}) => {
  const safeVal = Number.isFinite(value) ? value : min;
  const [draft, setDraft] = useState<string>(() => formatNum(safeVal, step));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(formatNum(safeVal, step));
    }
  }, [safeVal, step, focused]);

  const clampAndRound = (raw: number) => {
    const clamped = Math.max(min, Math.min(max, raw));
    const precision = step < 0.1 ? 3 : step < 1 ? 2 : 1;
    return Number(clamped.toFixed(precision));
  };

  const commitDraft = (rawStr: string) => {
    const parsed = parseFloat(rawStr);
    if (Number.isFinite(parsed)) {
      const next = clampAndRound(parsed);
      onChange(next);
      setDraft(formatNum(next, step));
    } else {
      setDraft(formatNum(safeVal, step));
    }
  };

  const sliderVal = Math.max(min, Math.min(max, safeVal));

  return (
    <div className={`space-y-1 ${className}`}>
      {(label || unit) && (
        <div className="flex items-center justify-between gap-2 text-[11px] leading-tight">
          <span className="font-medium text-slate-700 truncate">{label}</span>
          {unit && (
            <span className="text-[10px] font-mono text-slate-400 shrink-0">{unit}</span>
          )}
        </div>
      )}
      <div className="flex items-center gap-2">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={sliderVal}
          disabled={disabled}
          onChange={(e) => {
            const next = Number(e.target.value);
            onChange(next);
            setDraft(formatNum(next, step));
          }}
          className={`flex-1 min-w-0 h-1.5 rounded-lg bg-slate-200 cursor-pointer disabled:opacity-40 ${accentClass}`}
        />
        <div className="flex items-center shrink-0">
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={draft}
            disabled={disabled}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              setFocused(false);
              commitDraft(draft);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                (e.currentTarget as HTMLInputElement).blur();
              } else if (e.key === 'Escape') {
                setDraft(formatNum(safeVal, step));
                (e.currentTarget as HTMLInputElement).blur();
              }
            }}
            onChange={(e) => {
              const s = e.target.value;
              setDraft(s);
              const parsed = parseFloat(s);
              if (Number.isFinite(parsed) && parsed >= min && parsed <= max) {
                onChange(clampAndRound(parsed));
              }
            }}
            className={`border border-slate-300 bg-white rounded-md font-mono text-right text-slate-900 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30 disabled:opacity-40 ${
              compact ? 'w-14 px-1 py-0.5 text-[10.5px]' : 'w-[66px] px-1.5 py-0.5 text-[11px]'
            }`}
          />
        </div>
      </div>
    </div>
  );
};

function formatNum(val: number, step: number): string {
  if (step >= 1 && Number.isInteger(val)) return String(val);
  if (step >= 0.1) return Number(val.toFixed(2)).toString();
  return Number(val.toFixed(3)).toString();
}
