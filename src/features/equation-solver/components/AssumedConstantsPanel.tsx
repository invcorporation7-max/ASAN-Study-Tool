import React, { useState } from 'react';
import { Atom, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { PHYSICAL_CONSTANTS, QUICK_ASSUME_CHOICES } from '../storage/formulaStore';
import type { CustomConstantDef, UsedConstantInfo } from '../engine/types';
import { MathSymbol } from './MathText';

interface AssumedConstantsPanelProps {
  mode: 'used-only' | 'vault-all';
  usedConstants?: UsedConstantInfo[];
  constantOverrides: Record<string, number | 'symbolic'>;
  customConstants: Record<string, CustomConstantDef>;
  onSetOverride: (sym: string, val: number | 'symbolic' | undefined) => void;
  onUpdateInputConstant?: (sym: string, val: number | 'symbolic' | 'remove') => void;
  onAddCustomConstant: (sym: string, def: CustomConstantDef) => void;
  onDeleteCustomConstant: (sym: string) => void;
  onResetAllOverrides: () => void;
  onOpenVaultConstants?: () => void;
}

export const AssumedConstantsPanel: React.FC<AssumedConstantsPanelProps> = ({
  mode,
  usedConstants = [],
  constantOverrides,
  customConstants,
  onSetOverride,
  onUpdateInputConstant,
  onAddCustomConstant,
  onDeleteCustomConstant,
  onResetAllOverrides,
  onOpenVaultConstants,
}) => {
  const [search, setSearch] = useState('');
  const [newSym, setNewSym] = useState('');
  const [newVal, setNewVal] = useState('');
  const [newUnit, setNewUnit] = useState('');
  const [newName, setNewName] = useState('');

  const modifiedCount =
    Object.keys(constantOverrides).length + Object.keys(customConstants).length;

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const sym = newSym.trim().replace(/[^a-zA-Z0-9_]/g, '');
    const v = parseFloat(newVal);
    if (!sym || !Number.isFinite(v)) return;
    onAddCustomConstant(sym, {
      value: v,
      unit: newUnit.trim() || '1',
      name: newName.trim() || `Custom constant ${sym}`,
    });
    setNewSym('');
    setNewVal('');
    setNewUnit('');
    setNewName('');
  };

  if (mode === 'used-only') {
    if (usedConstants.length === 0) {
      return (
        <div className="p-6 text-center space-y-3">
          <Atom className="w-8 h-8 text-indigo-400 mx-auto opacity-80" />
          <div className="text-sm font-medium text-slate-200">
            No built-in physical constants were needed for this calculation.
          </div>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            You can browse or pre-configure JEE approximations (g = 10, R = 8.3, F = 96500) in the full constants catalog.
          </p>
          {onOpenVaultConstants && (
            <button
              type="button"
              onClick={onOpenVaultConstants}
              className="px-3.5 py-2 rounded-md border border-indigo-500/45 bg-indigo-500/15 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25"
            >
              Open Full Constants Catalog in Formula Vault
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-2.5">
          {usedConstants.map((c) => {
            const choices = QUICK_ASSUME_CHOICES[c.symbol] || [];
            const activeStr = c.isSymbolic
              ? 'symbolic'
              : c.activeValue !== undefined
                ? String(c.activeValue)
                : String(c.defaultValue);

            return (
              <div
                key={c.symbol}
                className="rounded-lg border border-slate-800 bg-[#0D1320] p-3 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <MathSymbol symbol={c.symbol} className="text-sm font-bold text-indigo-300" />
                    <span className="ml-2 text-xs font-medium text-slate-200">{c.name}</span>
                    <span className="ml-2 text-[11px] text-slate-500 font-mono">({c.unit})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                      source: {c.source}
                    </span>
                    {c.source === 'input' && onUpdateInputConstant ? (
                      <button
                        type="button"
                        onClick={() => onUpdateInputConstant(c.symbol, 'remove')}
                        className="text-[11px] text-rose-300 hover:underline px-1.5"
                      >
                        Remove from Input
                      </button>
                    ) : constantOverrides[c.symbol] !== undefined ? (
                      <button
                        type="button"
                        onClick={() => onSetOverride(c.symbol, undefined)}
                        className="text-[11px] text-slate-400 hover:text-cyan-300 px-1.5"
                      >
                        Reset
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={activeStr}
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      if (raw.toLowerCase() === 'symbolic') {
                        if (c.source === 'input' && onUpdateInputConstant) {
                          onUpdateInputConstant(c.symbol, 'symbolic');
                        } else {
                          onSetOverride(c.symbol, 'symbolic');
                        }
                        return;
                      }
                      const num = Number(raw);
                      if (Number.isFinite(num)) {
                        if (c.source === 'input' && onUpdateInputConstant) {
                          onUpdateInputConstant(c.symbol, num);
                        } else {
                          onSetOverride(c.symbol, num);
                        }
                      }
                    }}
                    className="w-36 rounded border border-slate-700 bg-[#090D16] px-2.5 py-1 text-xs font-mono text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = c.isSymbolic ? c.defaultValue : 'symbolic';
                      if (c.source === 'input' && onUpdateInputConstant) {
                        onUpdateInputConstant(c.symbol, next);
                      } else {
                        onSetOverride(c.symbol, next);
                      }
                    }}
                    className={`px-2.5 py-1 rounded border text-xs font-medium ${
                      c.isSymbolic
                        ? 'border-purple-400 bg-purple-500/20 text-purple-200'
                        : 'border-slate-700 bg-[#090D16] text-slate-300 hover:text-purple-200'
                    }`}
                  >
                    Symbolic
                  </button>
                  {choices.map((ch) => (
                    <button
                      key={ch.label}
                      type="button"
                      onClick={() => {
                        if (c.source === 'input' && onUpdateInputConstant) {
                          onUpdateInputConstant(c.symbol, ch.val);
                        } else {
                          onSetOverride(c.symbol, ch.val);
                        }
                      }}
                      className="px-2 py-1 rounded border border-indigo-500/35 bg-indigo-500/10 hover:bg-indigo-500/20 text-[11px] font-mono text-indigo-200"
                    >
                      {ch.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        {onOpenVaultConstants && (
          <div className="pt-2 border-t border-slate-800 flex justify-end">
            <button
              type="button"
              onClick={onOpenVaultConstants}
              className="text-xs text-indigo-300 hover:text-indigo-200 underline"
            >
              Browse All 22+ Constants in Formula Vault →
            </button>
          </div>
        )}
      </div>
    );
  }

  const q = search.trim().toLowerCase();
  const entries = Object.values(PHYSICAL_CONSTANTS).filter(
    (c) =>
      !q ||
      c.symbol.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q) ||
      c.unit.toLowerCase().includes(q)
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSetOverride('g', 10)}
            className="px-2.5 py-1 rounded border border-indigo-500/40 bg-indigo-500/15 text-xs font-mono text-indigo-200 hover:bg-indigo-500/25"
          >
            g = 10 m/s² (JEE)
          </button>
          <button
            type="button"
            onClick={() => onSetOverride('g', 9.80665)}
            className="px-2.5 py-1 rounded border border-slate-700 bg-[#0D1320] text-xs font-mono text-slate-300 hover:border-cyan-500/40"
          >
            g = 9.80665 (SI)
          </button>
          <button
            type="button"
            onClick={() => onSetOverride('R_gas', 8.3)}
            className="px-2.5 py-1 rounded border border-indigo-500/40 bg-indigo-500/15 text-xs font-mono text-indigo-200 hover:bg-indigo-500/25"
          >
            R = 8.3
          </button>
          <button
            type="button"
            onClick={() => onSetOverride('F_faraday', 96500)}
            className="px-2.5 py-1 rounded border border-indigo-500/40 bg-indigo-500/15 text-xs font-mono text-indigo-200 hover:bg-indigo-500/25"
          >
            F = 96500
          </button>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search constant..."
              className="pl-8 pr-2.5 py-1 rounded border border-slate-700 bg-[#090D16] text-xs text-slate-100 w-44"
            />
          </div>
          {modifiedCount > 0 && (
            <button
              type="button"
              onClick={onResetAllOverrides}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-500/40 bg-rose-500/10 text-xs text-rose-300 hover:bg-rose-500/20"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset All ({modifiedCount})
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {entries.map((c) => {
          const ov = constantOverrides[c.symbol];
          const isSym = ov === 'symbolic';
          const dispVal = isSym ? 'symbolic' : String(ov !== undefined ? ov : c.value);
          const choices = QUICK_ASSUME_CHOICES[c.symbol] || [];

          return (
            <div
              key={c.symbol}
              className="rounded-lg border border-slate-800 bg-[#0D1320] p-3 space-y-2 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <MathSymbol symbol={c.symbol} className="text-sm font-bold text-indigo-300" />
                  <div className="font-medium text-slate-200">{c.name}</div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    Default: {c.value} ({c.unit})
                  </div>
                </div>
                {ov !== undefined && (
                  <button
                    type="button"
                    onClick={() => onSetOverride(c.symbol, undefined)}
                    className="text-[11px] text-cyan-400 hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={dispVal}
                  onChange={(e) => {
                    const txt = e.target.value.trim();
                    if (txt.toLowerCase() === 'symbolic') {
                      onSetOverride(c.symbol, 'symbolic');
                      return;
                    }
                    const n = Number(txt);
                    if (Number.isFinite(n)) onSetOverride(c.symbol, n);
                  }}
                  className="flex-1 min-w-0 rounded border border-slate-700 bg-[#090D16] px-2 py-1 text-xs font-mono text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => onSetOverride(c.symbol, isSym ? undefined : 'symbolic')}
                  className={`px-2 py-1 rounded border text-[11px] ${
                    isSym
                      ? 'border-purple-400 bg-purple-500/20 text-purple-200'
                      : 'border-slate-700 bg-[#090D16] text-slate-400 hover:text-purple-200'
                  }`}
                >
                  Sym
                </button>
              </div>

              {choices.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {choices.map((ch) => (
                    <button
                      key={ch.label}
                      type="button"
                      onClick={() => onSetOverride(c.symbol, ch.val)}
                      className="px-1.5 py-0.5 rounded border border-indigo-500/35 bg-indigo-500/10 text-[10px] font-mono text-indigo-200 hover:bg-indigo-500/20"
                    >
                      {ch.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Custom Assumed Constants */}
      <div className="rounded-lg border border-slate-800 bg-[#0D1320] p-3.5 space-y-3">
        <div className="text-xs font-semibold text-slate-200">Custom Assumed Constants</div>
        {Object.keys(customConstants).length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
            {Object.entries(customConstants).map(([sym, def]) => (
              <div
                key={sym}
                className="flex items-center justify-between gap-2 rounded border border-slate-800 bg-[#090D16] px-2.5 py-1.5 text-xs"
              >
                <div className="min-w-0">
                  <MathSymbol symbol={sym} className="font-bold text-emerald-300" />
                  <span className="ml-1.5 font-mono text-slate-200">= {def.value}</span>
                  <span className="ml-1 text-[11px] text-slate-500">({def.unit})</span>
                  <div className="text-[11px] text-slate-400 truncate">{def.name}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteCustomConstant(sym)}
                  className="text-slate-500 hover:text-rose-400 p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleAddCustom} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
          <input
            type="text"
            value={newSym}
            onChange={(e) => setNewSym(e.target.value)}
            placeholder="Symbol (e.g. k_custom)"
            className="rounded border border-slate-700 bg-[#090D16] px-2.5 py-1.5 text-xs font-mono text-slate-100"
          />
          <input
            type="text"
            value={newVal}
            onChange={(e) => setNewVal(e.target.value)}
            placeholder="Numeric Value"
            className="rounded border border-slate-700 bg-[#090D16] px-2.5 py-1.5 text-xs font-mono text-slate-100"
          />
          <input
            type="text"
            value={newUnit}
            onChange={(e) => setNewUnit(e.target.value)}
            placeholder="Unit (e.g. J/K)"
            className="rounded border border-slate-700 bg-[#090D16] px-2.5 py-1.5 text-xs text-slate-100"
          />
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Description"
            className="rounded border border-slate-700 bg-[#090D16] px-2.5 py-1.5 text-xs text-slate-100"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded bg-indigo-500/20 border border-indigo-500/50 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/30"
          >
            <Plus className="w-3.5 h-3.5" /> Add Custom Constant
          </button>
        </form>
      </div>
    </div>
  );
};
