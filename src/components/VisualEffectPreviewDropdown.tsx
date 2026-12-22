import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface VisualPreviewDropdownOption {
  id: string;
  name: string;
  tagline?: string;
  description?: string;
  statusLabel?: string;
  active?: boolean;
  preview: React.ReactNode;
}

interface VisualEffectPreviewDropdownProps {
  label: string;
  selectedId: string;
  options: VisualPreviewDropdownOption[];
  onSelect: (id: string) => void;
  disabled?: boolean;
  compact?: boolean;
  actionButton?: React.ReactNode;
  secondaryNote?: string;
}

export const VisualEffectPreviewDropdown: React.FC<VisualEffectPreviewDropdownProps> = ({
  label,
  selectedId,
  options,
  onSelect,
  disabled = false,
  compact = false,
  actionButton,
  secondaryNote,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.id === selectedId) || options[0];

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  if (!selected) return null;

  return (
    <div ref={rootRef} className="relative space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {label}
        </span>
        {secondaryNote && (
          <span className="text-[10.5px] text-slate-500 dark:text-slate-400">{secondaryNote}</span>
        )}
      </div>

      {/* Selected Option Trigger Card */}
      <div
        className={`rounded-xl border transition-colors ${
          open
            ? 'border-blue-600 dark:border-cyan-400 bg-blue-50/40 dark:bg-cyan-950/20'
            : selected.active
              ? 'border-blue-600/80 dark:border-cyan-400/80 bg-blue-50/70 dark:bg-cyan-950/35'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 p-2.5">
          <button
            type="button"
            disabled={disabled}
            onClick={() => setOpen((v) => !v)}
            className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer disabled:opacity-55"
            aria-haspopup="listbox"
            aria-expanded={open}
          >
            <div
              className={`shrink-0 overflow-hidden rounded-lg border border-slate-200/90 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 flex items-center justify-center ${
                compact ? 'w-20 h-11' : 'w-24 h-12'
              }`}
            >
              {selected.preview}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {selected.name}
                </span>
                {selected.tagline && (
                  <>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span className="text-[11px] text-blue-700 dark:text-cyan-400 truncate">
                      {selected.tagline}
                    </span>
                  </>
                )}
                {selected.statusLabel && (
                  <>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span className="text-[10.5px] font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                      {selected.statusLabel}
                    </span>
                  </>
                )}
              </div>
              {selected.description && (
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                  {selected.description}
                </p>
              )}
            </div>
            <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-[10.5px] font-semibold text-slate-700 dark:text-slate-200 shrink-0 whitespace-nowrap">
              Browse
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
            </span>
          </button>
          {actionButton && <div className="shrink-0 flex items-center gap-1.5">{actionButton}</div>}
        </div>
      </div>

      {/* Dropdown Panel of Animated / Visual Preview Cards */}
      {open && (
        <div
          role="listbox"
          aria-label={`${label} options`}
          className="absolute left-0 right-0 z-40 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 shadow-xl"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {options.map((opt) => {
              const isSelected = opt.id === selected.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onSelect(opt.id);
                    setOpen(false);
                  }}
                  className={`group text-left rounded-lg border p-2 transition-colors flex items-center gap-2.5 cursor-pointer ${
                    isSelected
                      ? 'border-blue-600 dark:border-cyan-400 bg-blue-50/70 dark:bg-cyan-950/35'
                      : opt.active
                        ? 'border-emerald-500/70 bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/35'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40 hover:border-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="w-20 h-12 shrink-0 overflow-hidden rounded-md border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-950 flex items-center justify-center">
                    {opt.preview}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11.5px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {opt.name}
                      </span>
                      {opt.active && <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                    </div>
                    <div className="flex flex-wrap items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                      {opt.tagline && <span className="truncate">{opt.tagline}</span>}
                      {opt.statusLabel && (
                        <>
                          {opt.tagline && <span aria-hidden="true">·</span>}
                          <span className="font-semibold tabular-nums text-blue-700 dark:text-cyan-400">
                            {opt.statusLabel}
                          </span>
                        </>
                      )}
                    </div>
                    {opt.description && (
                      <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1">
                        {opt.description}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export const MiniLoadingStyleSwatch: React.FC<{ styleId: string; primary?: string; secondary?: string }> = ({
  styleId,
  primary = '#0284c7',
  secondary = '#6366f1',
}) => {
  if (styleId === 'minimal-pulse') {
    return (
      <div className="relative flex items-center justify-center w-full h-full bg-slate-950">
        <span
          className="h-5 w-5 rounded-full animate-ping absolute opacity-60"
          style={{ backgroundColor: primary }}
        />
        <span className="h-3 w-3 rounded-full relative" style={{ backgroundColor: primary }} />
      </div>
    );
  }
  if (styleId === 'matrix-grid' || styleId === 'cyber-grid') {
    return (
      <div
        className="w-full h-full relative bg-slate-950 overflow-hidden"
        style={{
          backgroundImage: `linear-gradient(${primary}44 1px, transparent 1px), linear-gradient(90deg, ${primary}44 1px, transparent 1px)`,
          backgroundSize: '10px 10px',
        }}
      >
        <div
          className="absolute inset-0 animate-pulse"
          style={{ background: `radial-gradient(circle, ${secondary}55 0%, transparent 65%)` }}
        />
        <span className="absolute inset-0 flex items-center justify-center font-mono text-[9px] font-bold text-cyan-300">
          ASAN
        </span>
      </div>
    );
  }
  if (styleId === 'aurora-wave' || styleId === 'solar-flare' || styleId === 'prism-glow') {
    return (
      <div
        className="w-full h-full relative overflow-hidden bg-slate-950 flex items-center justify-center"
        style={{
          background: `linear-gradient(125deg, ${primary}aa, ${secondary}aa, #0f172a)`,
        }}
      >
        <div className="h-6 w-12 rounded-full blur-md opacity-70 animate-pulse" style={{ backgroundColor: primary }} />
        <img
          src="/icon.svg"
          alt="App logo"
          draggable={false}
          className="absolute h-5 w-5 rounded-full object-cover ring-1 ring-white/40"
        />
      </div>
    );
  }
  // Default / tech-circles / orbital / radar
  return (
    <div className="relative flex items-center justify-center w-full h-full bg-slate-950 overflow-hidden">
      <div
        className="absolute h-8 w-8 rounded-full border border-dashed animate-spin"
        style={{ borderColor: primary, animationDuration: '5s' }}
      />
      <div
        className="absolute h-5 w-5 rounded-full border-2 border-t-transparent animate-spin"
        style={{ borderColor: secondary, borderTopColor: 'transparent', animationDuration: '2.2s', animationDirection: 'reverse' }}
      />
      <img
        src="/icon.svg"
        alt="App logo"
        draggable={false}
        className="relative h-4 w-4 rounded-full object-cover ring-1 ring-cyan-300/60"
      />
    </div>
  );
};

export const MiniTransitionSwatch: React.FC<{ effectId: string }> = ({ effectId }) => {
  if (effectId === 'none') {
    return (
      <div className="w-full h-full flex items-center justify-center text-[9px] font-mono text-slate-400 bg-slate-100 dark:bg-slate-900">
        Direct
      </div>
    );
  }
  if (effectId === 'iris-warp') {
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-950 overflow-hidden">
        <div className="h-7 w-7 rounded-full border-2 border-cyan-400/90 animate-ping" style={{ animationDuration: '2.4s' }} />
      </div>
    );
  }
  if (effectId === 'depth-slide') {
    return (
      <div className="w-full h-full relative bg-slate-950 overflow-hidden flex items-center justify-center gap-1">
        <div className="h-6 w-5 rounded-sm bg-blue-500/70 -translate-x-1 animate-pulse" />
        <div className="h-7 w-6 rounded-sm bg-cyan-400/90 shadow" />
      </div>
    );
  }
  if (effectId === 'optical-focus') {
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-950">
        <div className="h-6 w-12 rounded border border-sky-400/80 bg-sky-400/20 blur-[0.6px] animate-pulse flex items-center justify-center">
          <div className="h-2.5 w-2.5 rounded-full bg-white/90" />
        </div>
      </div>
    );
  }
  // gateway-zoom / default
  return (
    <div className="w-full h-full relative flex items-center justify-center bg-slate-950 overflow-hidden">
      <div className="h-8 w-12 rounded border border-blue-400/60 scale-90 animate-pulse" />
      <div className="absolute h-4 w-7 rounded border border-cyan-300" />
    </div>
  );
};

export const MiniCardEffectSwatch: React.FC<{ effectId: string }> = ({ effectId }) => {
  if (!effectId) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-100 dark:bg-slate-900 text-[9px] font-mono text-slate-400">
        None
      </div>
    );
  }
  return (
    <div className="w-full h-full flex items-center justify-center bg-slate-100/80 dark:bg-slate-950 p-1.5 overflow-hidden">
      <div
        className={`asan-card-fx-${effectId} w-full h-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 flex flex-col justify-center px-1.5 gap-0.5 shadow-xs`}
      >
        <div className="h-1.5 w-2/3 rounded-sm bg-blue-500/80 dark:bg-cyan-400/80" />
        <div className="h-1 w-full rounded-sm bg-slate-300 dark:bg-slate-600" />
      </div>
    </div>
  );
};

export const MiniFlipCardModeSwatch: React.FC<{ modeId: string }> = ({ modeId }) => {
  const sample: Record<string, { content: string; bg: string }> = {
    colors: { content: '', bg: 'linear-gradient(135deg, #38bdf8, #a78bfa)' },
    emojis: { content: '🚀', bg: 'rgba(15, 23, 42, 0.9)' },
    numbers: { content: '42', bg: 'rgba(14, 165, 233, 0.25)' },
    chars: { content: '#$', bg: 'rgba(16, 185, 129, 0.25)' },
    binary: { content: '01', bg: 'rgba(6, 182, 212, 0.2)' },
    letters: { content: 'AZ', bg: 'rgba(99, 102, 241, 0.25)' },
    alphanumeric: { content: 'A9', bg: 'rgba(245, 158, 11, 0.25)' },
    'playing-cards': { content: 'A♠', bg: 'rgba(244, 63, 94, 0.22)' },
  };
  const info = sample[modeId] || sample.colors;
  return (
    <div className="w-full h-full flex items-center justify-center gap-1 bg-slate-950 p-1">
      <div className="h-7 w-7 rounded border border-slate-600 bg-slate-900" />
      <div
        className="h-7 w-7 rounded border border-white/30 flex items-center justify-center font-mono text-[10px] font-bold text-white shadow-sm"
        style={{ background: info.bg }}
      >
        {info.content}
      </div>
    </div>
  );
};
