import React, { useMemo, useState } from 'react';
import {
  Check,
  Link2,
  Palette,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Unlink,
  X,
} from 'lucide-react';
import type { SyncedExamLedgerItem } from '../lib/examLedgerSync';
import {
  MARKS_TABLE_DESIGN_PRESETS,
  createConditionalRulePreset,
  resolveMarksTableDesign,
} from '../lib/marksConditionalFormat';
import type {
  MarksAssessmentColumn,
  MarksCondOp,
  MarksConditionalRule,
  MarksSheet,
  MarksSubjectRow,
  MarksTableColorDesign,
} from '../types/mySchedules';

interface MarksDesignPanelProps {
  sheet: MarksSheet;
  onUpdateSheet: (fn: (s: MarksSheet) => MarksSheet) => void;
}

export const MarksDesignAndRulesPanel: React.FC<MarksDesignPanelProps> = ({
  sheet,
  onUpdateSheet,
}) => {
  const design = resolveMarksTableDesign(sheet);
  const rules = sheet.conditionalRules || [];

  const applyDesignPreset = (presetDesign: MarksTableColorDesign) => {
    onUpdateSheet((s) => ({
      ...s,
      tableDesign: { ...presetDesign },
    }));
  };

  const updateDesignColor = (key: keyof Omit<MarksTableColorDesign, 'themeId'>, hex: string) => {
    onUpdateSheet((s) => ({
      ...s,
      tableDesign: {
        ...resolveMarksTableDesign(s),
        themeId: 'custom',
        [key]: hex,
      },
    }));
  };

  const addRule = (rule: MarksConditionalRule) => {
    onUpdateSheet((s) => ({
      ...s,
      conditionalRules: [...(s.conditionalRules || []), rule],
    }));
  };

  const addBlankCustomRule = (mode: 'scale' | 'discrete' | 'cross-cell') => {
    const uid = `cr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const firstColId = sheet.columns[0]?.id || 'all';
    const secondColId = sheet.columns[1]?.id || '__row_avg__';
    if (mode === 'scale') {
      addRule({
        id: uid,
        name: 'Custom Color Scale',
        enabled: true,
        targetColId: 'all',
        ruleMode: 'scale',
        metric: 'pct',
        scaleMin: 40,
        scaleMid: 75,
        scaleMax: 100,
        scaleMinColor: '#991b1b',
        scaleMidColor: '#a16207',
        scaleMaxColor: '#047857',
      });
    } else if (mode === 'discrete') {
      addRule({
        id: uid,
        name: 'Specific Mark / Range Color',
        enabled: true,
        targetColId: 'all',
        ruleMode: 'discrete',
        metric: 'pct',
        operator: '>=',
        value1: 90,
        value2: 100,
        bgHex: '#065f46',
        textHex: '#ecfdf5',
        borderHex: '#10b981',
      });
    } else {
      addRule({
        id: uid,
        name: 'Cross-Cell Dependency Rule',
        enabled: true,
        targetColId: firstColId,
        ruleMode: 'cross-cell',
        metric: 'pct',
        referenceTarget: secondColId,
        crossOperator: '>',
        crossOffset: 0,
        bgHex: '#1d4ed8',
        textHex: '#eff6ff',
        borderHex: '#38bdf8',
      });
    }
  };

  const updateRule = (ruleId: string, patch: Partial<MarksConditionalRule>) => {
    onUpdateSheet((s) => ({
      ...s,
      conditionalRules: (s.conditionalRules || []).map((r) =>
        r.id === ruleId ? { ...r, ...patch } : r
      ),
    }));
  };

  const deleteRule = (ruleId: string) => {
    onUpdateSheet((s) => ({
      ...s,
      conditionalRules: (s.conditionalRules || []).filter((r) => r.id !== ruleId),
    }));
  };

  const colorFields: Array<{ key: keyof Omit<MarksTableColorDesign, 'themeId'>; label: string }> = [
    { key: 'headerBg', label: 'Headers' },
    { key: 'subHeaderBg', label: 'Sub-Headers' },
    { key: 'subjectColBg', label: 'Subject Col' },
    { key: 'scoreCellBg', label: 'Obt Cells' },
    { key: 'maxCellBg', label: 'Max Cells' },
    { key: 'totalObtBg', label: 'Total Obt' },
    { key: 'totalMaxBg', label: 'Total Max' },
    { key: 'pctColBg', label: '% Column' },
    { key: 'footerBg', label: 'Summary Bar' },
    { key: 'footerAccentBg', label: 'Avg Highlight' },
  ];

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 dark:border-indigo-800/50 dark:bg-slate-900/80 space-y-4">
      {/* SECTION 1: TABLE COLOR DESIGN */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
            <Palette className="h-3.5 w-3.5 text-violet-600 dark:text-cyan-400" />
            <span>Table Color Design &amp; Theme</span>
          </div>
          <span className="text-[11px] text-slate-500">
            Active: <strong className="text-slate-700 dark:text-slate-200">{design.themeId}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {MARKS_TABLE_DESIGN_PRESETS.map((preset) => {
            const active = design.themeId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyDesignPreset(preset.design)}
                title={preset.description}
                className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                  active
                    ? 'border-violet-600 bg-violet-600 text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <span className="flex items-center gap-0.5">
                  <span
                    className="h-2.5 w-2.5 rounded-xs border border-white/30"
                    style={{ backgroundColor: preset.design.headerBg }}
                  />
                  <span
                    className="h-2.5 w-2.5 rounded-xs border border-white/30"
                    style={{ backgroundColor: preset.design.pctColBg }}
                  />
                  <span
                    className="h-2.5 w-2.5 rounded-xs border border-white/30"
                    style={{ backgroundColor: preset.design.footerBg }}
                  />
                </span>
                <span>{preset.name}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 lg:grid-cols-10">
          {colorFields.map((f) => (
            <label
              key={f.key}
              className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              <span className="truncate">{f.label}</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={design[f.key]}
                  onChange={(e) => updateDesignColor(f.key, e.target.value)}
                  className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span className="font-mono text-[9.5px] uppercase text-slate-400">
                  {design[f.key]}
                </span>
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* SECTION 2: CONDITIONAL CELL FORMATTING */}
      <div className="border-t border-slate-200 pt-3 dark:border-slate-800 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            <span>Conditional Formatting (Color Scales, Mark Ranges &amp; Cross-Cell Rules)</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => addBlankCustomRule('scale')}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 cursor-pointer"
            >
              <Plus className="h-3 w-3" /> Color Scale
            </button>
            <button
              type="button"
              onClick={() => addBlankCustomRule('discrete')}
              className="inline-flex items-center gap-1 rounded-lg bg-violet-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-violet-600 cursor-pointer"
            >
              <Plus className="h-3 w-3" /> Specific / Range Marks
            </button>
            <button
              type="button"
              onClick={() => addBlankCustomRule('cross-cell')}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-600 cursor-pointer"
            >
              <Plus className="h-3 w-3" /> Cross-Cell Rule
            </button>
          </div>
        </div>

        {/* Quick Presets */}
        <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
          <span className="text-slate-500 font-medium">Quick templates:</span>
          <button
            type="button"
            onClick={() => addRule(createConditionalRulePreset('heat-scale', sheet.columns))}
            className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            + Heat Scale (50%–98%)
          </button>
          <button
            type="button"
            onClick={() => addRule(createConditionalRulePreset('distinction-90', sheet.columns))}
            className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            + Distinction 90–100%
          </button>
          <button
            type="button"
            onClick={() => addRule(createConditionalRulePreset('col-improve-cross', sheet.columns))}
            className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            + Improved vs 1st Exam (+5%)
          </button>
          <button
            type="button"
            onClick={() => addRule(createConditionalRulePreset('below-target-cross', sheet.columns))}
            className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            + Below Target % Alert
          </button>
        </div>

        {rules.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white/60 px-3 py-2 text-[11px] text-slate-500 dark:border-slate-700 dark:bg-slate-800/40">
            No conditional formatting rules active — default grade tier shading is used. Add a Color Scale, Specific/Range rule, or Cross-Cell dependency above.
          </div>
        ) : (
          <div className="space-y-2">
            {rules.map((rule) => (
              <div
                key={rule.id}
                className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-800/80 space-y-2 text-[11px]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={(e) => updateRule(rule.id, { enabled: e.target.checked })}
                      title="Enable / Disable rule"
                    />
                    <input
                      value={rule.name}
                      onChange={(e) => updateRule(rule.id, { name: e.target.value })}
                      className="min-w-[180px] rounded border border-slate-200 bg-transparent px-1.5 py-0.5 font-semibold text-slate-900 dark:border-slate-600 dark:text-white"
                    />
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-600 dark:bg-slate-700 dark:text-slate-200">
                      {rule.ruleMode === 'scale'
                        ? 'Color Scale'
                        : rule.ruleMode === 'cross-cell'
                        ? 'Cross-Cell'
                        : 'Mark Range'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteRule(rule.id)}
                    className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    title="Delete rule"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Rule Parameters Row */}
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1">
                    <span className="text-slate-500">Target:</span>
                    <select
                      value={rule.targetColId}
                      onChange={(e) => updateRule(rule.id, { targetColId: e.target.value })}
                      className="rounded border border-slate-200 bg-white px-1.5 py-0.5 dark:border-slate-600 dark:bg-slate-900"
                    >
                      <option value="all">All Assessment Columns</option>
                      {sheet.columns.map((c) => (
                        <option key={c.id} value={c.id}>
                          Column: {c.name}
                        </option>
                      ))}
                      <option value="__total__">Total Obtained Column</option>
                      <option value="__percentage__">Percentage Column</option>
                    </select>
                  </label>

                  <label className="flex items-center gap-1">
                    <span className="text-slate-500">Based on:</span>
                    <select
                      value={rule.metric}
                      onChange={(e) =>
                        updateRule(rule.id, { metric: e.target.value as 'pct' | 'obt' })
                      }
                      className="rounded border border-slate-200 bg-white px-1.5 py-0.5 dark:border-slate-600 dark:bg-slate-900"
                    >
                      <option value="pct">Percentage (%)</option>
                      <option value="obt">Raw Marks</option>
                    </select>
                  </label>

                  {rule.ruleMode === 'scale' && (
                    <>
                      <label className="flex items-center gap-1">
                        <span className="text-slate-500">Min</span>
                        <input
                          type="number"
                          step="any"
                          value={rule.scaleMin ?? 0}
                          onChange={(e) =>
                            updateRule(rule.id, { scaleMin: Number(e.target.value) || 0 })
                          }
                          className="w-14 rounded border border-slate-200 bg-transparent px-1 py-0.5 font-mono dark:border-slate-600"
                        />
                        <input
                          type="color"
                          value={rule.scaleMinColor || '#7f1d1d'}
                          onChange={(e) => updateRule(rule.id, { scaleMinColor: e.target.value })}
                          className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                      </label>
                      <label className="flex items-center gap-1">
                        <span className="text-slate-500">Mid</span>
                        <input
                          type="number"
                          step="any"
                          value={rule.scaleMid ?? 75}
                          onChange={(e) =>
                            updateRule(rule.id, {
                              scaleMid: e.target.value === '' ? null : Number(e.target.value),
                            })
                          }
                          className="w-14 rounded border border-slate-200 bg-transparent px-1 py-0.5 font-mono dark:border-slate-600"
                        />
                        <input
                          type="color"
                          value={rule.scaleMidColor || '#92400e'}
                          onChange={(e) => updateRule(rule.id, { scaleMidColor: e.target.value })}
                          className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                      </label>
                      <label className="flex items-center gap-1">
                        <span className="text-slate-500">Max</span>
                        <input
                          type="number"
                          step="any"
                          value={rule.scaleMax ?? 100}
                          onChange={(e) =>
                            updateRule(rule.id, { scaleMax: Number(e.target.value) || 100 })
                          }
                          className="w-14 rounded border border-slate-200 bg-transparent px-1 py-0.5 font-mono dark:border-slate-600"
                        />
                        <input
                          type="color"
                          value={rule.scaleMaxColor || '#065f46'}
                          onChange={(e) => updateRule(rule.id, { scaleMaxColor: e.target.value })}
                          className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                      </label>
                    </>
                  )}

                  {rule.ruleMode === 'discrete' && (
                    <>
                      <select
                        value={rule.operator || '>='}
                        onChange={(e) =>
                          updateRule(rule.id, { operator: e.target.value as MarksCondOp })
                        }
                        className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono dark:border-slate-600 dark:bg-slate-900"
                      >
                        <option value=">=">&ge;</option>
                        <option value=">">&gt;</option>
                        <option value="<=">&le;</option>
                        <option value="<">&lt;</option>
                        <option value="==">= (Exact)</option>
                        <option value="!=">&ne;</option>
                        <option value="between">Between Range</option>
                      </select>
                      <input
                        type="number"
                        step="any"
                        value={rule.value1 ?? 90}
                        onChange={(e) =>
                          updateRule(rule.id, { value1: Number(e.target.value) || 0 })
                        }
                        className="w-16 rounded border border-slate-200 bg-transparent px-1.5 py-0.5 font-mono dark:border-slate-600"
                      />
                      {rule.operator === 'between' && (
                        <>
                          <span className="text-slate-400">to</span>
                          <input
                            type="number"
                            step="any"
                            value={rule.value2 ?? 100}
                            onChange={(e) =>
                              updateRule(rule.id, { value2: Number(e.target.value) || 100 })
                            }
                            className="w-16 rounded border border-slate-200 bg-transparent px-1.5 py-0.5 font-mono dark:border-slate-600"
                          />
                        </>
                      )}
                    </>
                  )}

                  {rule.ruleMode === 'cross-cell' && (
                    <>
                      <select
                        value={rule.crossOperator || '>'}
                        onChange={(e) =>
                          updateRule(rule.id, {
                            crossOperator: e.target.value as Exclude<MarksCondOp, 'between'>,
                          })
                        }
                        className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono dark:border-slate-600 dark:bg-slate-900"
                      >
                        <option value=">">&gt; other cell</option>
                        <option value=">=">&ge; other cell</option>
                        <option value="<">&lt; other cell</option>
                        <option value="<=">&le; other cell</option>
                        <option value="==">= other cell</option>
                        <option value="!=">&ne; other cell</option>
                      </select>
                      <select
                        value={rule.referenceTarget || '__row_avg__'}
                        onChange={(e) => updateRule(rule.id, { referenceTarget: e.target.value })}
                        className="rounded border border-slate-200 bg-white px-1.5 py-0.5 dark:border-slate-600 dark:bg-slate-900"
                      >
                        <option value="__row_avg__">Same Row Avg %</option>
                        <option value="__target_pct__">Sheet Target %</option>
                        {sheet.columns.map((c) => (
                          <option key={c.id} value={c.id}>
                            Cell: {c.name}
                          </option>
                        ))}
                      </select>
                      <label className="flex items-center gap-1">
                        <span className="text-slate-500">Offset:</span>
                        <input
                          type="number"
                          step="any"
                          value={rule.crossOffset ?? 0}
                          onChange={(e) =>
                            updateRule(rule.id, { crossOffset: Number(e.target.value) || 0 })
                          }
                          className="w-14 rounded border border-slate-200 bg-transparent px-1 py-0.5 font-mono dark:border-slate-600"
                          title="Added to reference cell before comparing (e.g. +5 or -5)"
                        />
                      </label>
                    </>
                  )}

                  {rule.ruleMode !== 'scale' && (
                    <div className="flex items-center gap-2 ml-auto">
                      <label className="flex items-center gap-1">
                        <span className="text-slate-500">Fill</span>
                        <input
                          type="color"
                          value={rule.bgHex || '#065f46'}
                          onChange={(e) => updateRule(rule.id, { bgHex: e.target.value })}
                          className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                      </label>
                      <label className="flex items-center gap-1">
                        <span className="text-slate-500">Text</span>
                        <input
                          type="color"
                          value={rule.textHex || '#ecfdf5'}
                          onChange={(e) => updateRule(rule.id, { textHex: e.target.value })}
                          className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                      </label>
                      <label className="flex items-center gap-1">
                        <span className="text-slate-500">Ring</span>
                        <input
                          type="color"
                          value={rule.borderHex || '#10b981'}
                          onChange={(e) => updateRule(rule.id, { borderHex: e.target.value })}
                          className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

interface ExamLinkerModalProps {
  exams: SyncedExamLedgerItem[];
  sheet: MarksSheet;
  targetCell: { rowId: string; colId: string } | null;
  onClose: () => void;
  onLinkExamToCell: (rowId: string, colId: string, exam: SyncedExamLedgerItem) => void;
  onUnlinkCell: (rowId: string, colId: string) => void;
  onSyncAllLinked: () => void;
  onCreateColumnAndLinkExam?: (exam: SyncedExamLedgerItem) => void;
}

export const MarksExamLinkerModal: React.FC<ExamLinkerModalProps> = ({
  exams,
  sheet,
  targetCell,
  onClose,
  onLinkExamToCell,
  onUnlinkCell,
  onSyncAllLinked,
  onCreateColumnAndLinkExam,
}) => {
  const coreRows = sheet.rows.filter((r) => !r.excludeFromCore);
  const [selectedRowId, setSelectedRowId] = useState<string>(
    targetCell?.rowId || coreRows[0]?.id || ''
  );
  const [selectedColId, setSelectedColId] = useState<string>(
    targetCell?.colId || sheet.columns[0]?.id || ''
  );
  const [query, setQuery] = useState('');

  const targetRow: MarksSubjectRow | undefined = sheet.rows.find((r) => r.id === selectedRowId);
  const targetCol: MarksAssessmentColumn | undefined = sheet.columns.find(
    (c) => c.id === selectedColId
  );
  const currentCell = targetRow?.cells[selectedColId];

  const filteredExams = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...exams].sort((a, b) => {
      // Prioritize exams matching the selected row's subject
      const subj = (targetRow?.subject || '').toLowerCase();
      const aMatch = subj && a.subject.some((s) => subj.includes(s.toLowerCase()) || s.toLowerCase().includes(subj));
      const bMatch = subj && b.subject.some((s) => subj.includes(s.toLowerCase()) || s.toLowerCase().includes(subj));
      if (aMatch !== bMatch) return aMatch ? -1 : 1;
      if (a.marksScored !== null && b.marksScored === null) return -1;
      if (a.marksScored === null && b.marksScored !== null) return 1;
      return 0;
    });
    if (!q) return sorted;
    return sorted.filter(
      (ex) =>
        ex.name.toLowerCase().includes(q) ||
        ex.code.toLowerCase().includes(q) ||
        ex.subject.some((s) => s.toLowerCase().includes(q)) ||
        ex.typeBoard.toLowerCase().includes(q)
    );
  }, [exams, query, targetRow?.subject]);

  const linkedCount = useMemo(() => {
    let count = 0;
    for (const r of sheet.rows) {
      for (const c of sheet.columns) {
        if (r.cells[c.id]?.linkedExamId) count += 1;
      }
    }
    return count;
  }, [sheet]);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-violet-600 dark:text-cyan-400" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Link Exam Records (Optional)
              </h3>
              <p className="text-[11px] text-slate-500">
                Pull test details &amp; marks directly from your Exam Records ledger
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {linkedCount > 0 && (
              <button
                type="button"
                onClick={onSyncAllLinked}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" /> Sync Linked ({linkedCount})
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-3">
          {/* Target Subject & Column Picker */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                Target Grouped Subject Row
              </span>
              <select
                value={selectedRowId}
                onChange={(e) => setSelectedRowId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
              >
                {coreRows.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.subject}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                Target Assessment Column
              </span>
              <select
                value={selectedColId}
                onChange={(e) => setSelectedColId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
              >
                {sheet.columns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (Max {c.defaultMax})
                  </option>
                ))}
              </select>
            </label>
          </div>

          {currentCell?.linkedExamId && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-violet-300/60 bg-violet-50 px-3 py-2 text-xs dark:border-violet-700/50 dark:bg-violet-950/30">
              <div>
                <span className="font-bold text-violet-800 dark:text-violet-200">
                  Currently Linked: {currentCell.linkedExamName}
                </span>
                {currentCell.linkedExamCode && (
                  <span className="ml-2 font-mono text-[10.5px] text-violet-600 dark:text-violet-300">
                    ({currentCell.linkedExamCode})
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => onUnlinkCell(selectedRowId, selectedColId)}
                className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-700 dark:bg-slate-900 dark:text-rose-300 cursor-pointer"
              >
                <Unlink className="h-3 w-3" /> Unlink
              </button>
            </div>
          )}

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Exam Records by name, code, subject, or board..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          {/* Exam list */}
          <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
            {filteredExams.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
                No Exam Records found in your Exam Ledger yet. Add tests in the Exam Records app or adjust your search.
              </div>
            ) : (
              filteredExams.map((exam) => {
                const isLinkedHere = currentCell?.linkedExamId === exam.id;
                const hasMarks =
                  typeof exam.marksScored === 'number' && typeof exam.fullMarks === 'number';
                return (
                  <div
                    key={exam.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2.5 text-xs transition ${
                      isLinkedHere
                        ? 'border-violet-500 bg-violet-50/70 dark:bg-violet-950/30'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-900 dark:text-white truncate">
                          {exam.name}
                        </span>
                        {exam.code && (
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                            {exam.code}
                          </span>
                        )}
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            exam.statusPhase === 'DONE'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : exam.statusPhase === 'MISSED'
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                          }`}
                        >
                          {exam.statusPhase}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{exam.subject.join(', ')}</span>
                        <span>·</span>
                        <span>{exam.date}</span>
                        <span>·</span>
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                          {hasMarks
                            ? `${exam.marksScored} / ${exam.fullMarks}`
                            : exam.fullMarks
                            ? `Max ${exam.fullMarks} (Pending score)`
                            : 'Marks pending'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {onCreateColumnAndLinkExam && (
                        <button
                          type="button"
                          onClick={() => {
                            onCreateColumnAndLinkExam(exam);
                            onClose();
                          }}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10.5px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                          title="Add a new grouped column for this exam and pull marks into matching subject rows"
                        >
                          + As Column
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={!selectedRowId || !selectedColId}
                        onClick={() => {
                          onLinkExamToCell(selectedRowId, selectedColId, exam);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-violet-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-violet-600 disabled:opacity-40 cursor-pointer"
                      >
                        {isLinkedHere ? <Check className="h-3 w-3" /> : <Link2 className="h-3 w-3" />}
                        {isLinkedHere ? 'Re-sync Cell' : 'Link to Cell'}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          {targetRow && targetCol && (
            <div className="text-[11px] text-slate-500">
              Linking updates cell <strong>{targetRow.subject}</strong> →{' '}
              <strong>{targetCol.name}</strong>
              {targetCol.linkedExamName ? ` (Col linked: ${targetCol.linkedExamName})` : ''}.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
