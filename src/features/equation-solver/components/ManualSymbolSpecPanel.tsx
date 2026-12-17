import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import { normalizeMathUnicode } from '../engine/ast';
import type { QuerySymbolInfo } from '../engine/types';
import { MathSymbol } from './MathText';

interface ManualSymbolSpecPanelProps {
  querySymbols: QuerySymbolInfo[];
  allVaultSymbols: string[];
  onBindAlias: (rawSym: string, canonicalSym: string) => void;
  onRemoveAlias: (rawSym: string) => void;
  onSelectContext: (canonicalSym: string, context: string) => void;
  onSetCustomMeaning: (sym: string, meaning: string) => void;
}

export const ManualSymbolSpecPanel: React.FC<ManualSymbolSpecPanelProps> = ({
  querySymbols,
  allVaultSymbols,
  onBindAlias,
  onRemoveAlias,
  onSelectContext,
  onSetCustomMeaning,
}) => {
  const unrecognizedCount = querySymbols.filter((s) => s.status === 'unrecognized').length;
  const ambiguousCount = querySymbols.filter((s) => s.status === 'ambiguous').length;
  const overriddenCount = querySymbols.filter((s) => s.isOverridden).length;

  const [expanded, setExpanded] = useState(false);
  const [quickSym, setQuickSym] = useState('');
  const [quickTarget, setQuickTarget] = useState(allVaultSymbols[0] || '');
  const [quickLabel, setQuickLabel] = useState('');
  const [draftLabels, setDraftLabels] = useState<Record<string, string>>({});

  useEffect(() => {
    if (unrecognizedCount > 0 || ambiguousCount > 0) {
      setExpanded(true);
    }
  }, [unrecognizedCount, ambiguousCount]);

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeMathUnicode(quickSym).replace(/[^a-zA-Z0-9_]/g, '').trim();
    if (!cleaned) return;
    if (quickTarget && quickTarget !== cleaned) {
      onBindAlias(cleaned, quickTarget);
    }
    if (quickLabel.trim()) {
      onSetCustomMeaning(quickTarget || cleaned, quickLabel.trim());
    }
    setQuickSym('');
    setQuickLabel('');
  };

  return (
    <div className="rounded-lg border border-slate-800 bg-[#0D1320] overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-[#111827] transition-colors"
      >
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {expanded ? (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronRight className="w-4 h-4 text-slate-400" />
          )}
          <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400" />
          <span className="font-semibold text-slate-200">Specify / Override Any Symbol</span>
          {unrecognizedCount > 0 && (
            <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300 font-medium">
              {unrecognizedCount} unrecognized
            </span>
          )}
          {ambiguousCount > 0 && (
            <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 font-medium">
              {ambiguousCount} multi-meaning
            </span>
          )}
          {overriddenCount > 0 && (
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-medium">
              {overriddenCount} manual
            </span>
          )}
        </div>
        <span className="text-[11px] text-slate-400">
          {expanded ? 'Hide inspector' : `${querySymbols.length} symbol(s) in query`}
        </span>
      </button>

      {expanded && (
        <div className="p-3.5 border-t border-slate-800 space-y-3 bg-[#090D16]">
          {querySymbols.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {querySymbols.map((info) => {
                const statusBadge = info.isOverridden
                  ? { txt: 'Manual', cls: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10' }
                  : info.status === 'unrecognized'
                    ? { txt: 'Unrecognized', cls: 'text-amber-300 border-amber-500/40 bg-amber-500/10' }
                    : info.status === 'ambiguous'
                      ? { txt: 'Multi-meaning', cls: 'text-cyan-300 border-cyan-500/40 bg-cyan-500/10' }
                      : { txt: 'Identified', cls: 'text-slate-300 border-slate-700 bg-slate-800/70' };

                const labelDraft =
                  draftLabels[info.canonicalSymbol] ?? info.customMeaning ?? '';

                return (
                  <div
                    key={info.rawSymbol}
                    className="rounded-md border border-slate-800 bg-[#0D1320] p-2.5 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <MathSymbol symbol={info.rawSymbol} className="text-sm font-bold text-cyan-300" />
                        {info.isAliasMapped && (
                          <span className="text-emerald-300 font-mono text-[11px]">
                            → <MathSymbol symbol={info.canonicalSymbol} />
                          </span>
                        )}
                        <span className="text-slate-400 truncate">{info.detectedMeaning}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className={`px-1.5 py-0.5 rounded border text-[10px] font-medium ${statusBadge.cls}`}>
                          {statusBadge.txt}
                        </span>
                        {info.isOverridden && (
                          <button
                            type="button"
                            onClick={() => {
                              onRemoveAlias(info.rawSymbol);
                              onSetCustomMeaning(info.canonicalSymbol, '');
                            }}
                            title="Reset symbol specification"
                            className="p-1 rounded border border-slate-700 text-slate-400 hover:text-rose-300"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-1.5">
                      <label className="flex items-center gap-2 text-[11px] text-slate-400">
                        <span className="w-16 shrink-0">Map to:</span>
                        <select
                          value={info.isAliasMapped ? info.canonicalSymbol : info.rawSymbol}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === info.rawSymbol) onRemoveAlias(info.rawSymbol);
                            else onBindAlias(info.rawSymbol, val);
                          }}
                          className="flex-1 rounded border border-slate-700 bg-[#090D16] px-2 py-1 text-xs text-slate-100"
                        >
                          <option value={info.rawSymbol}>Keep as {info.rawSymbol}</option>
                          {allVaultSymbols.map((sym) => (
                            <option key={sym} value={sym}>
                              {sym}
                            </option>
                          ))}
                        </select>
                      </label>

                      {info.options.length > 0 && (
                        <label className="flex items-center gap-2 text-[11px] text-slate-400">
                          <span className="w-16 shrink-0">Chapter:</span>
                          <select
                            value={info.detectedContext || info.options[0]?.context || ''}
                            onChange={(e) => onSelectContext(info.canonicalSymbol, e.target.value)}
                            className="flex-1 rounded border border-slate-700 bg-[#090D16] px-2 py-1 text-xs text-slate-100"
                          >
                            {info.options.map((opt) => (
                              <option key={`${opt.context}-${opt.meaning}`} value={opt.context}>
                                {opt.meaning} ({opt.context})
                              </option>
                            ))}
                          </select>
                        </label>
                      )}

                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                        <span className="w-16 shrink-0">Label:</span>
                        <input
                          type="text"
                          value={labelDraft}
                          onChange={(e) =>
                            setDraftLabels((prev) => ({
                              ...prev,
                              [info.canonicalSymbol]: e.target.value,
                            }))
                          }
                          onBlur={() => onSetCustomMeaning(info.canonicalSymbol, labelDraft.trim())}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              onSetCustomMeaning(info.canonicalSymbol, labelDraft.trim());
                            }
                          }}
                          placeholder="Optional custom meaning..."
                          className="flex-1 rounded border border-slate-700 bg-[#090D16] px-2 py-1 text-xs text-slate-100"
                        />
                        <button
                          type="button"
                          onClick={() => onSetCustomMeaning(info.canonicalSymbol, labelDraft.trim())}
                          className="p-1 rounded border border-slate-700 bg-[#111827] text-emerald-300 hover:bg-slate-800"
                          title="Save custom label"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Quick Add Custom Symbol Form */}
          <form
            onSubmit={handleQuickSubmit}
            className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80 text-xs"
          >
            <span className="inline-flex items-center gap-1 text-slate-300 font-medium">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> Specify Any Symbol:
            </span>
            <input
              type="text"
              value={quickSym}
              onChange={(e) => setQuickSym(e.target.value)}
              placeholder="Symbol (e.g. Area1)"
              className="w-32 rounded border border-slate-700 bg-[#0D1320] px-2.5 py-1 text-xs text-slate-100 font-mono"
            />
            <select
              value={quickTarget}
              onChange={(e) => setQuickTarget(e.target.value)}
              className="w-36 rounded border border-slate-700 bg-[#0D1320] px-2 py-1 text-xs text-slate-100 font-mono"
            >
              <option value="">No alias (keep name)</option>
              {allVaultSymbols.map((sym) => (
                <option key={sym} value={sym}>
                  Map → {sym}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={quickLabel}
              onChange={(e) => setQuickLabel(e.target.value)}
              placeholder="Custom meaning"
              className="flex-1 min-w-[140px] rounded border border-slate-700 bg-[#0D1320] px-2.5 py-1 text-xs text-slate-100"
            />
            <button
              type="submit"
              className="px-3 py-1 rounded bg-cyan-500/20 border border-cyan-500/50 text-cyan-200 font-semibold hover:bg-cyan-500/30 whitespace-nowrap"
            >
              Specify
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
