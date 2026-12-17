import React, { useMemo, useState } from 'react';
import { BookOpen, Plus, Search, Trash2, Wand2 } from 'lucide-react';
import { classifyFormulaType, parseStoredFormula } from '../engine/solver';
import type {
  CustomConstantDef,
  FormulaType,
  StoredFormula,
  Subject,
} from '../engine/types';
import { PHYSICAL_CONSTANTS } from '../storage/formulaStore';
import { AssumedConstantsPanel } from './AssumedConstantsPanel';
import { MathExpr, MathSymbol } from './MathText';

interface FormulaVaultPanelProps {
  formulas: StoredFormula[];
  activeContexts: Set<string>;
  subTab: 'catalog' | 'constants';
  onChangeSubTab: (t: 'catalog' | 'constants') => void;
  onToggleFormula: (id: number) => void;
  onAddFormula: (f: Omit<StoredFormula, 'id'>) => void;
  onDeleteFormula: (id: number) => void;
  constantOverrides: Record<string, number | 'symbolic'>;
  customConstants: Record<string, CustomConstantDef>;
  onSetConstantOverride: (sym: string, val: number | 'symbolic' | undefined) => void;
  onAddCustomConstant: (sym: string, def: CustomConstantDef) => void;
  onDeleteCustomConstant: (sym: string) => void;
  onResetAllConstantOverrides: () => void;
  compact?: boolean;
}

const TYPE_BADGE: Record<FormulaType, string> = {
  ALG: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
  GEO: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  DIFF: 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300',
  INT: 'border-indigo-500/35 bg-indigo-500/10 text-indigo-300',
};

export const FormulaVaultPanel: React.FC<FormulaVaultPanelProps> = ({
  formulas,
  activeContexts,
  subTab,
  onChangeSubTab,
  onToggleFormula,
  onAddFormula,
  onDeleteFormula,
  constantOverrides,
  customConstants,
  onSetConstantOverride,
  onAddCustomConstant,
  onDeleteCustomConstant,
  onResetAllConstantOverrides,
  compact = false,
}) => {
  const [subjectFilter, setSubjectFilter] = useState<'ALL' | Subject>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | FormulaType>('ALL');
  const [contextFilter, setContextFilter] = useState('ALL');
  const [showAllContexts, setShowAllContexts] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // Composer state
  const [newSubject, setNewSubject] = useState<Subject>('Physics');
  const [newType, setNewType] = useState<'AUTO' | FormulaType>('AUTO');
  const [newExpr, setNewExpr] = useState('');
  const [newContext, setNewContext] = useState('Kinematics');
  const [newVarDefsStr, setNewVarDefsStr] = useState('');
  const [newNotes, setNewNotes] = useState('');

  const allContexts = useMemo(
    () => Array.from(new Set(formulas.map((f) => f.context))).sort(),
    [formulas]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return formulas.filter((f) => {
      if (!showAllContexts && !activeContexts.has(f.context)) return false;
      if (subjectFilter !== 'ALL' && f.subject !== subjectFilter) return false;
      const ft = f.type || classifyFormulaType(f.expr, f.context);
      if (typeFilter !== 'ALL' && ft !== typeFilter) return false;
      if (contextFilter !== 'ALL' && f.context !== contextFilter) return false;
      if (!q) return true;
      const defs = Object.entries(f.varDefs || {})
        .map(([k, v]) => `${k} ${v}`)
        .join(' ');
      return (
        f.expr.toLowerCase().includes(q) ||
        f.context.toLowerCase().includes(q) ||
        (f.notes || '').toLowerCase().includes(q) ||
        defs.toLowerCase().includes(q)
      );
    });
  }, [formulas, showAllContexts, activeContexts, subjectFilter, typeFilter, contextFilter, search]);

  const pageSize = compact ? 6 : 16;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const previewInfo = useMemo(() => {
    if (!newExpr.trim()) return null;
    try {
      const fType = classifyFormulaType(
        newExpr,
        newContext || 'General',
        newType === 'AUTO' ? undefined : newType
      );
      const parsed = parseStoredFormula({
        id: 0,
        subject: newSubject,
        context: newContext || 'General',
        expr: newExpr,
        type: fType,
        varDefs: {},
        enabled: true,
      });
      return {
        valid: Boolean(parsed),
        type: fType,
        vars: parsed ? parsed.vars : [],
      };
    } catch {
      return { valid: false, type: 'ALG' as FormulaType, vars: [] as string[] };
    }
  }, [newExpr, newContext, newType, newSubject]);

  const handleAutoFillVars = () => {
    if (!previewInfo?.vars.length) return;
    setNewVarDefsStr(previewInfo.vars.map((v) => `${v}=Parameter ${v}`).join(', '));
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExpr.trim() || !previewInfo?.valid) return;
    const varDefs: Record<string, string> = {};
    newVarDefsStr
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((pair) => {
        const idx = pair.indexOf('=');
        if (idx > 0) {
          varDefs[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim();
        }
      });
    onAddFormula({
      subject: newSubject,
      context: newContext.trim() || 'General',
      expr: newExpr.trim(),
      type: previewInfo.type,
      varDefs,
      enabled: true,
      notes: newNotes.trim() || undefined,
    });
    setNewExpr('');
    setNewVarDefsStr('');
    setNewNotes('');
  };

  const totalConstantsCount =
    Object.keys(PHYSICAL_CONSTANTS).length + Object.keys(customConstants).length;
  const modifiedCount =
    Object.keys(constantOverrides).length + Object.keys(customConstants).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-cyan-400" />
          <h3 className="text-base font-bold text-slate-100">Formula &amp; Constants Vault</h3>
        </div>
        <div className="flex items-center gap-1 border border-slate-800 bg-[#090D16] rounded-md p-1">
          <button
            type="button"
            onClick={() => onChangeSubTab('catalog')}
            className={`px-3 py-1 text-xs font-medium rounded ${
              subTab === 'catalog'
                ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Formula Catalog ({formulas.length})
          </button>
          <button
            type="button"
            onClick={() => onChangeSubTab('constants')}
            className={`px-3 py-1 text-xs font-medium rounded ${
              subTab === 'constants'
                ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Physical &amp; Assumed Constants ({totalConstantsCount}
            {modifiedCount > 0 ? ` · ${modifiedCount} edited` : ''})
          </button>
        </div>
      </div>

      {subTab === 'constants' ? (
        <AssumedConstantsPanel
          mode="vault-all"
          constantOverrides={constantOverrides}
          customConstants={customConstants}
          onSetOverride={onSetConstantOverride}
          onAddCustomConstant={onAddCustomConstant}
          onDeleteCustomConstant={onDeleteCustomConstant}
          onResetAllOverrides={onResetAllConstantOverrides}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 8 Cols: Catalog */}
          <div className="lg:col-span-8 rounded-lg border border-slate-800 bg-[#111827] p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {(['ALL', 'Physics', 'Chemistry', 'Mathematics'] as const).map((subj) => (
                <button
                  key={subj}
                  type="button"
                  onClick={() => {
                    setSubjectFilter(subj);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 text-xs rounded border ${
                    subjectFilter === subj
                      ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-[#090D16] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {subj === 'ALL' ? 'All Subjects' : subj}
                </button>
              ))}
              <span className="h-4 w-px bg-slate-800 mx-1" />
              {(['ALL', 'ALG', 'GEO', 'DIFF', 'INT'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTypeFilter(t);
                    setPage(1);
                  }}
                  className={`px-2 py-1 text-[11px] font-mono rounded border ${
                    typeFilter === t
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                      : 'border-slate-800 bg-[#090D16] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search equations, symbols, chapters, or notes..."
                  className="w-full pl-8 pr-3 py-1.5 rounded border border-slate-700 bg-[#090D16] text-xs text-slate-100"
                />
              </div>
              <select
                value={contextFilter}
                onChange={(e) => {
                  setContextFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded border border-slate-700 bg-[#090D16] px-2.5 py-1.5 text-xs text-slate-100"
              >
                <option value="ALL">All Chapters ({allContexts.length})</option>
                {allContexts.map((ctx) => (
                  <option key={ctx} value={ctx}>
                    {ctx}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  setShowAllContexts((v) => !v);
                  setPage(1);
                }}
                className={`px-2.5 py-1.5 rounded border text-xs ${
                  !showAllContexts
                    ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-700 bg-[#090D16] text-slate-300'
                }`}
              >
                {showAllContexts ? 'Show All Contexts' : 'Active Contexts Only'}
              </button>
            </div>

            <div className="space-y-2">
              {pageItems.map((f) => {
                const ft = f.type || classifyFormulaType(f.expr, f.context);
                const isActiveCtx = activeContexts.has(f.context);
                return (
                  <div
                    key={f.id}
                    className={`rounded-md border p-3 space-y-1.5 ${
                      f.enabled
                        ? 'border-slate-800 bg-[#0D1320]'
                        : 'border-slate-800/50 bg-[#090D16] opacity-60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={f.enabled}
                          onChange={() => onToggleFormula(f.id)}
                          className="mt-1 rounded border-slate-600 bg-slate-900 text-cyan-400"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="text-sm font-semibold text-slate-100 break-words">
                            <MathExpr text={f.expr} />
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className={`px-1.5 py-0.5 rounded border font-mono ${TYPE_BADGE[ft]}`}>
                              {ft}
                            </span>
                            <span className="text-slate-300">{f.subject || 'Physics'}</span>
                            <span className="text-slate-600">·</span>
                            <span className="text-cyan-300">{f.context}</span>
                            {isActiveCtx && (
                              <span className="text-emerald-400 font-medium">· Active</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteFormula(f.id)}
                        title="Delete formula"
                        className="text-slate-500 hover:text-rose-400 p-1 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {Object.keys(f.varDefs || {}).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pl-6 text-[11px]">
                        {Object.entries(f.varDefs).map(([sym, meaning]) => (
                          <span
                            key={sym}
                            className="px-2 py-0.5 rounded bg-[#090D16] border border-slate-800 text-slate-300"
                          >
                            <MathSymbol symbol={sym} className="text-cyan-300 font-bold" /> ={' '}
                            {meaning}
                          </span>
                        ))}
                      </div>
                    )}
                    {f.notes && (
                      <div className="pl-6 text-[11px] italic text-slate-400">{f.notes}</div>
                    )}
                  </div>
                );
              })}
              {pageItems.length === 0 && (
                <div className="py-8 text-center text-xs text-slate-500">
                  No formulas match the current filters.
                </div>
              )}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs text-slate-400">
                <span>
                  Showing {(safePage - 1) * pageSize + 1}–
                  {Math.min(safePage * pageSize, filtered.length)} of {filtered.length}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1 rounded border border-slate-700 bg-[#090D16] disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <span className="font-mono px-2">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="px-2.5 py-1 rounded border border-slate-700 bg-[#090D16] disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right 4 Cols: Sticky Composer */}
          <form
            onSubmit={handleAddSubmit}
            className="lg:col-span-4 lg:sticky lg:top-16 rounded-lg border border-slate-800 bg-[#111827] p-4 space-y-3 text-xs"
          >
            <div className="font-semibold text-sm text-slate-100 flex items-center gap-2">
              <Plus className="w-4 h-4 text-cyan-400" /> Add New Formula
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Subject</label>
                <select
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value as Subject)}
                  className="w-full rounded border border-slate-700 bg-[#090D16] px-2.5 py-1.5 text-slate-100"
                >
                  <option value="Physics">Physics</option>
                  <option value="Chemistry">Chemistry</option>
                  <option value="Mathematics">Mathematics</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Type</label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as 'AUTO' | FormulaType)}
                  className="w-full rounded border border-slate-700 bg-[#090D16] px-2.5 py-1.5 text-slate-100 font-mono"
                >
                  <option value="AUTO">AUTO</option>
                  <option value="ALG">ALG</option>
                  <option value="GEO">GEO</option>
                  <option value="DIFF">DIFF</option>
                  <option value="INT">INT</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Equation Expression</label>
              <input
                type="text"
                required
                value={newExpr}
                onChange={(e) => setNewExpr(e.target.value)}
                placeholder="e.g. T = 2*pi*sqrt(L/g)"
                className="w-full rounded border border-slate-700 bg-[#090D16] px-2.5 py-1.5 font-mono text-slate-100"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Chapter / Context</label>
              <input
                type="text"
                list="ues-vault-contexts"
                value={newContext}
                onChange={(e) => setNewContext(e.target.value)}
                className="w-full rounded border border-slate-700 bg-[#090D16] px-2.5 py-1.5 text-slate-100"
              />
              <datalist id="ues-vault-contexts">
                {allContexts.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] text-slate-400">Variable Meanings (sym=label)</label>
                {previewInfo?.vars && previewInfo.vars.length > 0 && (
                  <button
                    type="button"
                    onClick={handleAutoFillVars}
                    className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:underline"
                  >
                    <Wand2 className="w-3 h-3" /> Auto-fill ({previewInfo.vars.join(', ')})
                  </button>
                )}
              </div>
              <input
                type="text"
                value={newVarDefsStr}
                onChange={(e) => setNewVarDefsStr(e.target.value)}
                placeholder="T=Time period, L=Length, g=Gravity"
                className="w-full rounded border border-slate-700 bg-[#090D16] px-2.5 py-1.5 text-slate-100"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Notes</label>
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Conditions or valid range..."
                className="w-full rounded border border-slate-700 bg-[#090D16] px-2.5 py-1.5 text-slate-100"
              />
            </div>

            {previewInfo && (
              <div
                className={`rounded border px-2.5 py-1.5 text-[11px] ${
                  previewInfo.valid
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                    : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                }`}
              >
                {previewInfo.valid
                  ? `Valid ${previewInfo.type} equation · Symbols: ${previewInfo.vars.join(', ') || 'none'}`
                  : 'Equation must have valid syntax with "="'}
              </div>
            )}

            <button
              type="submit"
              disabled={!previewInfo?.valid}
              className="w-full rounded-md bg-cyan-500/20 border border-cyan-500/50 py-2 font-semibold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-40"
            >
              Add Formula to Vault
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
