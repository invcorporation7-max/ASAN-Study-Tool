import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  BarChart3,
  Copy,
  Eye,
  EyeOff,
  Layers,
  Link2,
  Palette,
  Plus,
  RefreshCw,
  Settings2,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import {
  EXAM_LEDGER_UPDATED_EVENT,
  fetchCanonicalLedgerExams,
  readCachedExamLedgerRecords,
  type SyncedExamLedgerItem,
} from '../lib/examLedgerSync';
import {
  evaluateMarksCellFormatting,
  resolveMarksTableDesign,
} from '../lib/marksConditionalFormat';
import {
  MarksDesignAndRulesPanel,
  MarksExamLinkerModal,
} from './MarksTableDesignAndLinks';
import {
  computeMarksSheetAnalytics,
  createBlankMarksSheet,
  createTerm1Cl11PairedPreset,
  createUniformCompactPreset,
  getScoreTierColor,
  type MarksAssessmentColumn,
  type MarksCalcMethod,
  type MarksCellKind,
  type MarksCellValue,
  type MarksSheet,
  type MarksSubjectRow,
} from '../types/mySchedules';

interface MarksHybridCalculatorProps {
  sheets: MarksSheet[];
  activeSheetId: string;
  onSelectSheet: (id: string) => void;
  onChangeSheets: (updater: (prev: MarksSheet[]) => MarksSheet[]) => void;
}

const COMP_COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#14b8a6'];

export const MarksHybridCalculator: React.FC<MarksHybridCalculatorProps> = ({
  sheets,
  activeSheetId,
  onSelectSheet,
  onChangeSheets,
}) => {
  const activeSheet = useMemo(
    () => sheets.find((s) => s.id === activeSheetId) || sheets[0],
    [sheets, activeSheetId]
  );

  const [showColSettings, setShowColSettings] = useState(false);
  const [showDesignPanel, setShowDesignPanel] = useState(false);
  const [showComparePanel, setShowComparePanel] = useState(false);
  const [compareMode, setCompareMode] = useState<'sheets' | 'columns'>(
    sheets.length > 1 ? 'sheets' : 'columns'
  );
  const [compareSheetAId, setCompareSheetAId] = useState<string>(sheets[0]?.id || activeSheetId);
  const [compareSheetBId, setCompareSheetBId] = useState<string>(
    sheets[1]?.id || sheets[0]?.id || activeSheetId
  );
  const [compareColSetA, setCompareColSetA] = useState<string[]>(() =>
    activeSheet?.columns?.[0] ? [activeSheet.columns[0].id] : []
  );
  const [compareColSetB, setCompareColSetB] = useState<string[]>(() =>
    activeSheet?.columns?.[1] ? [activeSheet.columns[1].id] : []
  );
  const [showQuickAddCol, setShowQuickAddCol] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColMax, setNewColMax] = useState(40);
  const [newColWeight, setNewColWeight] = useState(20);
  const [targetPct, setTargetPct] = useState(92);
  const [nextExamMax, setNextExamMax] = useState(100);
  const [showCharts, setShowCharts] = useState(true);
  const [presetMenuOpen, setPresetMenuOpen] = useState(false);
  const [editingCellMenu, setEditingCellMenu] = useState<{ rowId: string; colId: string } | null>(null);
  const [examLedgerRecords, setExamLedgerRecords] = useState<SyncedExamLedgerItem[]>(() =>
    readCachedExamLedgerRecords()
  );
  const [examLinkerState, setExamLinkerState] = useState<{
    open: boolean;
    targetCell: { rowId: string; colId: string } | null;
  }>({ open: false, targetCell: null });

  useEffect(() => {
    let active = true;
    void fetchCanonicalLedgerExams().then((recs) => {
      if (active && recs) setExamLedgerRecords(recs);
    });
    const onLedgerUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<{ records?: SyncedExamLedgerItem[] }>)?.detail;
      if (detail?.records) {
        setExamLedgerRecords(detail.records);
      } else {
        setExamLedgerRecords(readCachedExamLedgerRecords());
      }
    };
    window.addEventListener(EXAM_LEDGER_UPDATED_EVENT, onLedgerUpdate);
    return () => {
      active = false;
      window.removeEventListener(EXAM_LEDGER_UPDATED_EVENT, onLedgerUpdate);
    };
  }, []);

  const analytics = useMemo(
    () => (activeSheet ? computeMarksSheetAnalytics(activeSheet) : null),
    [activeSheet]
  );

  if (!activeSheet || !analytics) return null;

  const tableDesign = resolveMarksTableDesign(activeSheet);

  const updateSheet = (fn: (s: MarksSheet) => MarksSheet) => {
    onChangeSheets((prev) => prev.map((s) => (s.id === activeSheet.id ? fn(s) : s)));
  };

  const handleAddSheet = (sheet: MarksSheet) => {
    onChangeSheets((prev) => [...prev, sheet]);
    onSelectSheet(sheet.id);
    setPresetMenuOpen(false);
  };

  const handleDuplicateSheet = () => {
    const clone: MarksSheet = {
      ...JSON.parse(JSON.stringify(activeSheet)),
      id: `ms_${Date.now().toString(36)}`,
      title: `${activeSheet.title} (Copy)`,
    };
    handleAddSheet(clone);
  };

  const handleDeleteSheet = (id: string) => {
    if (sheets.length <= 1) return;
    onChangeSheets((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (activeSheetId === id && next[0]) onSelectSheet(next[0].id);
      return next;
    });
  };

  const handleAddColumn = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newColName.trim();
    if (!name) return;
    const id = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${Date.now().toString(36).slice(-3)}`;
    const col: MarksAssessmentColumn = {
      id,
      name,
      defaultMax: Math.max(1, Number(newColMax) || 100),
      weightPct: Math.max(0, Number(newColWeight) || 0),
      includeInTotal: true,
    };
    // Only grouped/core subject rows receive editable marks cells; standalone rows remain clean standalone % strips
    updateSheet((s) => ({
      ...s,
      columns: [...s.columns, col],
      rows: s.rows.map((r) => ({
        ...r,
        cells: {
          ...r.cells,
          [id]: r.excludeFromCore
            ? { kind: 'na', obtained: null, max: null }
            : { kind: 'score', obtained: null, max: s.displayMode === 'paired' ? col.defaultMax : null },
        },
      })),
    }));
    setNewColName('');
    setShowQuickAddCol(false);
  };

  const handleUpdateColumn = (colId: string, patch: Partial<MarksAssessmentColumn>) => {
    updateSheet((s) => ({
      ...s,
      columns: s.columns.map((c) => (c.id === colId ? { ...c, ...patch } : c)),
    }));
  };

  const handleDeleteColumn = (colId: string) => {
    if (activeSheet.columns.length <= 1) return;
    updateSheet((s) => ({
      ...s,
      columns: s.columns.filter((c) => c.id !== colId),
    }));
  };

  const handleAddRow = (standalone = false) => {
    const newRow: MarksSubjectRow = {
      id: `sub_${Date.now().toString(36)}`,
      subject: standalone ? 'General Knowledge' : 'New Subject',
      excludeFromCore: standalone,
      standaloneLabel: standalone ? '< Percentage' : undefined,
      directPct: standalone ? 100 : undefined,
      cells: Object.fromEntries(
        activeSheet.columns.map((c) => [
          c.id,
          { kind: standalone ? 'na' : 'score', obtained: standalone ? null : 0, max: activeSheet.displayMode === 'paired' ? c.defaultMax : null },
        ])
      ),
    };
    updateSheet((s) => ({ ...s, rows: [...s.rows, newRow] }));
  };

  const updateCell = (rowId: string, colId: string, patch: Partial<MarksCellValue>) => {
    updateSheet((s) => ({
      ...s,
      rows: s.rows.map((r) => {
        if (r.id !== rowId) return r;
        const prevCell: MarksCellValue = r.cells[colId] || { kind: 'score', obtained: null, max: null };
        return { ...r, cells: { ...r.cells, [colId]: { ...prevCell, ...patch } } };
      }),
    }));
  };

  const handleLinkExamToCell = (rowId: string, colId: string, exam: SyncedExamLedgerItem) => {
    updateSheet((s) => ({
      ...s,
      rows: s.rows.map((r) => {
        if (r.id !== rowId) return r;
        const prevCell: MarksCellValue = r.cells[colId] || { kind: 'score', obtained: null, max: null };
        const col = s.columns.find((c) => c.id === colId);
        return {
          ...r,
          cells: {
            ...r.cells,
            [colId]: {
              ...prevCell,
              kind: exam.statusPhase === 'MISSED' ? 'absent' : 'score',
              obtained:
                typeof exam.marksScored === 'number'
                  ? exam.marksScored
                  : prevCell.obtained,
              max:
                typeof exam.fullMarks === 'number' && exam.fullMarks > 0
                  ? exam.fullMarks
                  : prevCell.max ?? (s.displayMode === 'paired' ? col?.defaultMax ?? null : null),
              linkedExamId: exam.id,
              linkedExamName: exam.name,
              linkedExamCode: exam.code,
              linkedExamDate: exam.date,
              linkedExamStatus: exam.statusPhase,
            },
          },
        };
      }),
    }));
  };

  const handleUnlinkCell = (rowId: string, colId: string) => {
    updateCell(rowId, colId, {
      linkedExamId: undefined,
      linkedExamName: undefined,
      linkedExamCode: undefined,
      linkedExamDate: undefined,
      linkedExamStatus: undefined,
    });
  };

  const handleCreateColumnAndLinkExam = (exam: SyncedExamLedgerItem) => {
    const colId = `ex_${Date.now().toString(36).slice(-4)}`;
    const maxMarks = Math.max(1, Number(exam.fullMarks) || 100);
    const col: MarksAssessmentColumn = {
      id: colId,
      name: exam.code ? `${exam.name} (${exam.code})` : exam.name,
      defaultMax: maxMarks,
      weightPct: 20,
      includeInTotal: true,
      linkedExamId: exam.id,
      linkedExamName: exam.name,
      linkedExamCode: exam.code,
    };
    const examSubjectsLower = exam.subject.map((x) => x.trim().toLowerCase()).filter(Boolean);
    updateSheet((s) => ({
      ...s,
      columns: [...s.columns, col],
      rows: s.rows.map((r) => {
        if (r.excludeFromCore) {
          return {
            ...r,
            cells: { ...r.cells, [colId]: { kind: 'na', obtained: null, max: null } },
          };
        }
        const rowSubjLower = r.subject.trim().toLowerCase();
        const isMatch = examSubjectsLower.some(
          (es) => rowSubjLower.includes(es) || es.includes(rowSubjLower)
        );
        return {
          ...r,
          cells: {
            ...r.cells,
            [colId]: isMatch
              ? {
                  kind: exam.statusPhase === 'MISSED' ? 'absent' : 'score',
                  obtained: typeof exam.marksScored === 'number' ? exam.marksScored : null,
                  max: maxMarks,
                  linkedExamId: exam.id,
                  linkedExamName: exam.name,
                  linkedExamCode: exam.code,
                  linkedExamDate: exam.date,
                  linkedExamStatus: exam.statusPhase,
                }
              : {
                  kind: 'score',
                  obtained: null,
                  max: s.displayMode === 'paired' ? maxMarks : null,
                },
          },
        };
      }),
    }));
  };

  const handleSyncAllLinkedCells = () => {
    const byId = new Map(examLedgerRecords.map((ex) => [ex.id, ex]));
    updateSheet((s) => ({
      ...s,
      rows: s.rows.map((r) => {
        const nextCells: Record<string, MarksCellValue> = { ...r.cells };
        let changed = false;
        for (const col of s.columns) {
          const cell = nextCells[col.id];
          if (!cell?.linkedExamId) continue;
          const exam = byId.get(cell.linkedExamId);
          if (!exam) continue;
          changed = true;
          nextCells[col.id] = {
            ...cell,
            kind: exam.statusPhase === 'MISSED' ? 'absent' : cell.kind === 'absent' ? 'score' : cell.kind,
            obtained: typeof exam.marksScored === 'number' ? exam.marksScored : cell.obtained,
            max:
              typeof exam.fullMarks === 'number' && exam.fullMarks > 0
                ? exam.fullMarks
                : cell.max,
            linkedExamName: exam.name,
            linkedExamCode: exam.code,
            linkedExamDate: exam.date,
            linkedExamStatus: exam.statusPhase,
          };
        }
        return changed ? { ...r, cells: nextCells } : r;
      }),
    }));
  };

  const linkedCellsCount = useMemo(() => {
    let total = 0;
    for (const r of activeSheet.rows) {
      for (const c of activeSheet.columns) {
        if (r.cells[c.id]?.linkedExamId) total += 1;
      }
    }
    return total;
  }, [activeSheet]);

  const isPaired = activeSheet.displayMode === 'paired';
  const weightSum = activeSheet.columns
    .filter((c) => c.includeInTotal)
    .reduce((s, c) => s + Math.max(0, c.weightPct || 0), 0);

  // What-if target solver (marks needed in next paper of max `nextExamMax`)
  const neededInNextPaper = Math.max(
    0,
    ((targetPct / 100) * (analytics.grandTotalMax + nextExamMax * Math.max(1, analytics.coreRows.length)) -
      analytics.grandTotalObt) /
      Math.max(1, analytics.coreRows.length)
  );
  const neededNextSingle = Math.max(
    0,
    (targetPct / 100) * (analytics.grandTotalMax + nextExamMax) - analytics.grandTotalObt
  );

  // Chart datasets
  const subjectBarData = analytics.coreRows.map((rs) => ({
    subject: rs.row.subject.length > 14 ? `${rs.row.subject.slice(0, 13)}…` : rs.row.subject,
    fullSubject: rs.row.subject,
    pct: Number((rs.effectivePct ?? 0).toFixed(1)),
    rawPct: Number((rs.rawPct ?? 0).toFixed(1)),
    obtained: rs.totalObtained,
    max: rs.totalMax,
    best: rs.includedInBestOfN,
  }));

  const componentBreakdownData = analytics.coreRows.map((rs) => {
    const entry: Record<string, string | number> = {
      subject: rs.row.subject.length > 12 ? `${rs.row.subject.slice(0, 11)}…` : rs.row.subject,
    };
    activeSheet.columns.forEach((col) => {
      const cell = rs.row.cells[col.id];
      const mx = Math.max(1, cell?.max ?? col.defaultMax ?? 100);
      if (!cell || cell.kind === 'na' || cell.kind === 'absent' || cell.obtained === null) {
        entry[col.name] = 0;
      } else if (cell.kind === 'percent') {
        entry[col.name] = Number(cell.obtained.toFixed(1));
      } else {
        entry[col.name] = Number(((cell.obtained / mx) * 100).toFixed(1));
      }
    });
    return entry;
  });

  const componentStatsChartData = analytics.colStats.map((cs) => ({
    name: cs.col.name.length > 14 ? `${cs.col.name.slice(0, 13)}…` : cs.col.name,
    avgPct: Number((cs.colPct ?? 0).toFixed(1)),
    maxPct: Number((cs.maxPct ?? 0).toFixed(1)),
    minPct: Number((cs.minPct ?? 0).toFixed(1)),
    weight: cs.col.weightPct,
  }));

  const radarData = analytics.coreRows.map((rs) => ({
    subject: rs.row.subject.length > 11 ? `${rs.row.subject.slice(0, 10)}…` : rs.row.subject,
    score: Number((rs.effectivePct ?? 0).toFixed(1)),
    average: Number(analytics.overallAvgPct.toFixed(1)),
  }));

  const tierPieData = analytics.tierCounts.filter((t) => t.count > 0);

  const termTrendData = sheets.map((s) => {
    const a = computeMarksSheetAnalytics(s);
    return {
      term: s.title.length > 14 ? `${s.title.slice(0, 13)}…` : s.title,
      overall: Number(a.overallRawPct.toFixed(1)),
      weighted: Number(a.overallWeightedPct.toFixed(1)),
      bestOfN: Number(a.bestOfNPct.toFixed(1)),
    };
  });

  const barFill = (pct: number) =>
    pct >= 90 ? '#0ea5e9' : pct >= 80 ? '#10b981' : pct >= 70 ? '#f59e0b' : '#f43f5e';

  return (
    <div className="space-y-4">
      {/* SHEET TABS & PRESETS */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {sheets.map((s) => {
              const a = computeMarksSheetAnalytics(s);
              const isAct = s.id === activeSheet.id;
              return (
                <div
                  key={s.id}
                  className={`flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                    isAct
                      ? 'border-violet-500/60 bg-violet-700 text-white shadow-sm'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectSheet(s.id)}
                    className="flex items-center gap-1.5"
                  >
                    <Layers className="h-3.5 w-3.5 opacity-80" />
                    <span>{s.title}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                        isAct ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {a.effectiveHeadlinePct.toFixed(1)}%
                    </span>
                  </button>
                  {sheets.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteSheet(s.id)}
                      className={`ml-0.5 rounded p-0.5 ${isAct ? 'hover:bg-white/20 text-white/80' : 'text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30'}`}
                      title="Delete sheet"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="relative flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleDuplicateSheet}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Copy className="h-3.5 w-3.5" /> Duplicate
            </button>
            <button
              type="button"
              onClick={() => setPresetMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg bg-violet-700 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-violet-600"
            >
              <Plus className="h-3.5 w-3.5" /> New Marks Sheet
            </button>
            {presetMenuOpen && (
              <div className="absolute right-0 top-9 z-30 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => handleAddSheet(createTerm1Cl11PairedPreset())}
                  className="w-full rounded-lg px-3 py-2 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <div className="font-bold text-slate-900 dark:text-white">TERM 1 CL 11 (Paired Obt | Max)</div>
                  <div className="text-[10px] text-slate-500">Variable max (20/80 vs 30/70)</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddSheet(createUniformCompactPreset())}
                  className="w-full rounded-lg px-3 py-2 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <div className="font-bold text-slate-900 dark:text-white">Uniform Compact + GK %</div>
                  <div className="text-[10px] text-slate-500">Single score column + standalone % row</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddSheet(createBlankMarksSheet('Custom Term Sheet'))}
                  className="w-full rounded-lg px-3 py-2 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <div className="font-bold text-slate-900 dark:text-white">Blank Custom Structure</div>
                  <div className="text-[10px] text-slate-500">Start clean with custom columns</div>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SHEET CONTROLS BAR */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={activeSheet.title}
              onChange={(e) => updateSheet((s) => ({ ...s, title: e.target.value }))}
              className="rounded-lg border border-transparent bg-slate-900 px-3 py-1.5 font-mono text-sm font-black italic tracking-wide text-white focus:border-violet-500 focus:outline-none dark:bg-black"
              aria-label="Marks sheet title"
            />
            <input
              value={activeSheet.subtitle || ''}
              onChange={(e) => updateSheet((s) => ({ ...s, subtitle: e.target.value }))}
              placeholder="Optional term subtitle..."
              className="min-w-[200px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Display mode toggle */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              {(
                [
                  { id: 'paired', label: 'Paired (Obt | Max)' },
                  { id: 'compact', label: 'Compact (Single)' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => updateSheet((s) => ({ ...s, displayMode: mode.id }))}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    activeSheet.displayMode === mode.id
                      ? 'bg-violet-700 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            {/* Calculation method */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              {(
                [
                  { id: 'raw', label: 'Raw %' },
                  { id: 'weighted', label: 'Weighted %' },
                  { id: 'bestOfN', label: 'Best-of-N' },
                ] as Array<{ id: MarksCalcMethod; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => updateSheet((s) => ({ ...s, calcMethod: m.id }))}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    activeSheet.calcMethod === m.id
                      ? 'bg-fuchsia-700 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowColSettings((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                showColSettings
                  ? 'border-violet-500 bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300'
                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <Settings2 className="h-3.5 w-3.5" /> Divisions ({activeSheet.columns.length})
            </button>

            <button
              type="button"
              onClick={() => setShowDesignPanel((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                showDesignPanel
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300'
                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              <span>Design &amp; Rules</span>
              {(activeSheet.conditionalRules?.length || 0) > 0 && (
                <span className="rounded bg-indigo-600 px-1 py-0 text-[9.5px] font-mono text-white">
                  {activeSheet.conditionalRules?.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setExamLinkerState({ open: true, targetCell: null })}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
              title="Optionally link tests & marks from Exam Records"
            >
              <Link2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Link Exam Records</span>
              {linkedCellsCount > 0 && (
                <span className="rounded bg-emerald-600 px-1 py-0 text-[9.5px] font-mono text-white">
                  {linkedCellsCount}
                </span>
              )}
            </button>

            {linkedCellsCount > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => updateSheet((s) => ({ ...s, showLinkedStatus: !s.showLinkedStatus }))}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold cursor-pointer ${
                    activeSheet.showLinkedStatus
                      ? 'border-sky-500 bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300'
                      : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                  title="Show Given / Not Given / Upcoming status on linked cells"
                >
                  Status
                </button>
                <button
                  type="button"
                  onClick={() => updateSheet((s) => ({ ...s, showLinkedDate: !s.showLinkedDate }))}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold cursor-pointer ${
                    activeSheet.showLinkedDate
                      ? 'border-sky-500 bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300'
                      : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                  title="Show exam date on linked cells"
                >
                  Date
                </button>
                <button
                  type="button"
                  onClick={handleSyncAllLinkedCells}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-700/60 dark:bg-emerald-950/30 dark:text-emerald-300 cursor-pointer"
                  title="Pull latest marks from Exam Records for all linked cells"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Sync
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowComparePanel((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                showComparePanel
                  ? 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
              title="Compare percentage records across terms/sheets or column sets (e.g. Unit Test vs Main Test)"
            >
              <BarChart3 className="h-3.5 w-3.5" /> Compare Terms
            </button>

            <button
              type="button"
              onClick={() => setShowCharts((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              {showCharts ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showCharts ? 'Hide Charts' : 'Show Charts'}
            </button>
          </div>
        </div>

        {/* Term / Exam-Set Percentage Comparison Panel */}
        {showComparePanel && (() => {
          const calcColSetPct = (row: MarksSheet['rows'][number], colIds: string[]): number | null => {
            let obt = 0;
            let max = 0;
            let pctSum = 0;
            let pctCnt = 0;
            for (const cId of colIds) {
              const col = activeSheet.columns.find((c) => c.id === cId);
              if (!col) continue;
              const cell = row.cells[cId];
              if (!cell || cell.kind === 'na' || cell.kind === 'absent' || cell.obtained === null) continue;
              if (cell.kind === 'percent') {
                pctSum += cell.obtained;
                pctCnt += 1;
              } else {
                const mx = Math.max(1, Number(cell.max ?? col.defaultMax ?? 100));
                obt += cell.obtained;
                max += mx;
              }
            }
            if (max > 0) return (obt / max) * 100;
            if (pctCnt > 0) return pctSum / pctCnt;
            return null;
          };

          const sheetA = sheets.find((s) => s.id === compareSheetAId) || activeSheet;
          const sheetB = sheets.find((s) => s.id === compareSheetBId) || sheets[1] || activeSheet;
          const analyticsA = computeMarksSheetAnalytics(sheetA);
          const analyticsB = computeMarksSheetAnalytics(sheetB);

          const comparisonRows: Array<{ subject: string; pctA: number | null; pctB: number | null; delta: number | null }> =
            compareMode === 'sheets'
              ? (() => {
                  const subjNames = Array.from(
                    new Set([
                      ...analyticsA.coreRows.map((r) => r.row.subject),
                      ...analyticsB.coreRows.map((r) => r.row.subject),
                    ])
                  );
                  return subjNames.map((subj) => {
                    const ra = analyticsA.coreRows.find((r) => r.row.subject.toLowerCase() === subj.toLowerCase());
                    const rb = analyticsB.coreRows.find((r) => r.row.subject.toLowerCase() === subj.toLowerCase());
                    const pctA = ra?.effectivePct ?? null;
                    const pctB = rb?.effectivePct ?? null;
                    const delta = pctA !== null && pctB !== null ? pctB - pctA : null;
                    return { subject: subj, pctA, pctB, delta };
                  });
                })()
              : activeSheet.rows
                  .filter((r) => !r.excludeFromCore)
                  .map((r) => {
                    const pctA = calcColSetPct(r, compareColSetA);
                    const pctB = calcColSetPct(r, compareColSetB);
                    const delta = pctA !== null && pctB !== null ? pctB - pctA : null;
                    return { subject: r.subject, pctA, pctB, delta };
                  });

          const valsA = comparisonRows.map((r) => r.pctA).filter((x): x is number => x !== null);
          const valsB = comparisonRows.map((r) => r.pctB).filter((x): x is number => x !== null);
          const avgA = valsA.length ? valsA.reduce((a, b) => a + b, 0) / valsA.length : null;
          const avgB = valsB.length ? valsB.reduce((a, b) => a + b, 0) / valsB.length : null;
          const overallDelta = avgA !== null && avgB !== null ? avgB - avgA : null;

          const labelA = compareMode === 'sheets' ? sheetA.title : 'Set A';
          const labelB = compareMode === 'sheets' ? sheetB.title : 'Set B';
          const chartData = comparisonRows.map((r) => ({
            subject: r.subject.length > 12 ? `${r.subject.slice(0, 11)}…` : r.subject,
            [labelA]: r.pctA !== null ? Number(r.pctA.toFixed(1)) : 0,
            [labelB]: r.pctB !== null ? Number(r.pctB.toFixed(1)) : 0,
          }));

          return (
            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3.5 dark:border-amber-800/50 dark:bg-amber-950/15 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Compare Terms / Exam Sets (%)
                  </span>
                  <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => setCompareMode('sheets')}
                      className={`rounded px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                        compareMode === 'sheets'
                          ? 'bg-amber-600 text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Sheet vs Sheet (e.g. Cl XI vs XII)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompareMode('columns')}
                      className={`rounded px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                        compareMode === 'columns'
                          ? 'bg-amber-600 text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Exam Set vs Set (e.g. Unit vs Main)
                    </button>
                  </div>
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  Avg A: <strong>{avgA !== null ? `${avgA.toFixed(1)}%` : '—'}</strong> · Avg B:{' '}
                  <strong>{avgB !== null ? `${avgB.toFixed(1)}%` : '—'}</strong>
                  {overallDelta !== null && (
                    <span
                      className={`ml-2 font-bold ${
                        overallDelta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      ({overallDelta >= 0 ? '+' : ''}
                      {overallDelta.toFixed(1)}%)
                    </span>
                  )}
                </div>
              </div>

              {compareMode === 'sheets' ? (
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label className="flex items-center gap-1.5">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">Set A:</span>
                    <select
                      value={sheetA.id}
                      onChange={(e) => setCompareSheetAId(e.target.value)}
                      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      {sheets.map((s) => (
                        <option key={`ca-${s.id}`} value={s.id}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">Set B:</span>
                    <select
                      value={sheetB.id}
                      onChange={(e) => setCompareSheetBId(e.target.value)}
                      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      {sheets.map((s) => (
                        <option key={`cb-${s.id}`} value={s.id}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-700 dark:text-slate-200">Set A Columns (Baseline)</div>
                    <div className="flex flex-wrap gap-1.5">
                      {activeSheet.columns.map((col) => {
                        const on = compareColSetA.includes(col.id);
                        return (
                          <button
                            key={`csa-${col.id}`}
                            type="button"
                            onClick={() =>
                              setCompareColSetA((prev) =>
                                on ? prev.filter((id) => id !== col.id) : [...prev, col.id]
                              )
                            }
                            className={`rounded border px-2 py-0.5 font-medium cursor-pointer ${
                              on
                                ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
                                : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {col.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-700 dark:text-slate-200">Set B Columns (Compared)</div>
                    <div className="flex flex-wrap gap-1.5">
                      {activeSheet.columns.map((col) => {
                        const on = compareColSetB.includes(col.id);
                        return (
                          <button
                            key={`csb-${col.id}`}
                            type="button"
                            onClick={() =>
                              setCompareColSetB((prev) =>
                                on ? prev.filter((id) => id !== col.id) : [...prev, col.id]
                              )
                            }
                            className={`rounded border px-2 py-0.5 font-medium cursor-pointer ${
                              on
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                                : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {col.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                <div className="lg:col-span-6 overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-1.5 px-2.5">Subject</th>
                        <th className="py-1.5 px-2 text-right">{labelA}</th>
                        <th className="py-1.5 px-2 text-right">{labelB}</th>
                        <th className="py-1.5 px-2.5 text-right">Δ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                      {comparisonRows.map((row) => (
                        <tr key={`cmpr-${row.subject}`}>
                          <td className="py-1.5 px-2.5 font-sans font-semibold text-slate-800 dark:text-slate-200">
                            {row.subject}
                          </td>
                          <td className="py-1.5 px-2 text-right">
                            {row.pctA !== null ? `${row.pctA.toFixed(1)}%` : '—'}
                          </td>
                          <td className="py-1.5 px-2 text-right">
                            {row.pctB !== null ? `${row.pctB.toFixed(1)}%` : '—'}
                          </td>
                          <td
                            className={`py-1.5 px-2.5 text-right font-bold ${
                              row.delta === null
                                ? 'text-slate-400'
                                : row.delta >= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {row.delta !== null ? `${row.delta >= 0 ? '+' : ''}${row.delta.toFixed(1)}%` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="lg:col-span-6 h-52 rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
                      <XAxis dataKey="subject" tick={{ fontSize: 10 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey={labelA} fill="#6366f1" radius={[3, 3, 0, 0]} />
                      <Bar dataKey={labelB} fill="#10b981" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Table Design & Conditional Formatting Panel */}
        {showDesignPanel && (
          <MarksDesignAndRulesPanel sheet={activeSheet} onUpdateSheet={updateSheet} />
        )}

        {/* Column / Marks Division Config Drawer */}
        {showColSettings && (
          <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-3 dark:border-violet-800/50 dark:bg-violet-950/20 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-violet-900 dark:text-violet-200">
                Hybrid Marks Divisions — Customize Default Max, Weightage % &amp; Total Inclusion
              </span>
              <span className="font-mono text-[11px] text-violet-700 dark:text-violet-300">
                Total Weight: {weightSum}%
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-4">
              {activeSheet.columns.map((col) => (
                <div
                  key={col.id}
                  className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900 space-y-1.5"
                >
                  <div className="flex items-center gap-1">
                    <input
                      value={col.name}
                      onChange={(e) => handleUpdateColumn(col.id, { name: e.target.value })}
                      className="flex-1 min-w-0 rounded border border-slate-200 bg-transparent px-1.5 py-0.5 text-xs font-bold dark:border-slate-700"
                    />
                    {activeSheet.columns.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteColumn(col.id)}
                        className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[10.5px]">
                    <label className="flex items-center gap-1">
                      <span className="text-slate-500">Max</span>
                      <input
                        type="number"
                        step="any"
                        min={1}
                        value={col.defaultMax}
                        onChange={(e) =>
                          handleUpdateColumn(col.id, { defaultMax: Math.max(1, Number(e.target.value) || 100) })
                        }
                        className="w-14 rounded border border-slate-200 bg-transparent px-1 py-0.5 font-mono dark:border-slate-700"
                      />
                    </label>
                    <label className="flex items-center gap-1">
                      <span className="text-slate-500">Wt%</span>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        value={col.weightPct}
                        onChange={(e) =>
                          handleUpdateColumn(col.id, { weightPct: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-14 rounded border border-slate-200 bg-transparent px-1 py-0.5 font-mono dark:border-slate-700"
                      />
                    </label>
                  </div>
                  <label className="flex items-center gap-1.5 text-[10.5px] text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={col.includeInTotal}
                      onChange={(e) => handleUpdateColumn(col.id, { includeInTotal: e.target.checked })}
                    />
                    Include in Total &amp; %
                  </label>
                </div>
              ))}
            </div>
            <form onSubmit={handleAddColumn} className="flex flex-wrap items-center gap-2 pt-1">
              <input
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                placeholder="New division (e.g. Practical / Viva)"
                className="min-w-[200px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="number"
                min={1}
                step="any"
                value={newColMax}
                onChange={(e) => setNewColMax(Number(e.target.value) || 20)}
                className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-mono dark:border-slate-700 dark:bg-slate-900"
                title="Default Max Marks"
              />
              <input
                type="number"
                min={0}
                step="any"
                value={newColWeight}
                onChange={(e) => setNewColWeight(Number(e.target.value) || 10)}
                className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-mono dark:border-slate-700 dark:bg-slate-900"
                title="Weight %"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-violet-700 px-3 py-1 text-xs font-semibold text-white hover:bg-violet-600"
              >
                <Plus className="h-3.5 w-3.5" /> Add Division
              </button>
            </form>
          </div>
        )}

        {/* HEADLINE KPI STRIP */}
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-5">
          <div className="rounded-xl border border-fuchsia-500/40 bg-gradient-to-br from-fuchsia-800 to-rose-900 p-3 text-white">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-fuchsia-200">
              {activeSheet.calcMethod === 'bestOfN'
                ? `Best of ${analytics.effectiveBestN}`
                : activeSheet.calcMethod === 'weighted'
                ? 'Weighted %'
                : 'Overall Aggregate'}
            </div>
            <div className="mt-0.5 font-mono text-2xl font-black tabular-nums">
              {analytics.effectiveHeadlinePct.toFixed(2)}%
            </div>
            <div className="font-mono text-[10px] text-fuchsia-200">
              {analytics.grandTotalObt} / {analytics.grandTotalMax} marks
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="text-[10px] font-semibold uppercase text-slate-500">Raw Aggregate</div>
            <div className="mt-0.5 font-mono text-xl font-bold text-blue-700 dark:text-cyan-300">
              {analytics.overallRawPct.toFixed(2)}%
            </div>
            <div className="text-[10px] text-slate-500">Mean {analytics.overallAvgPct.toFixed(1)}%</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase text-slate-500">
              <span>Best of {analytics.effectiveBestN}</span>
              <input
                type="number"
                min={1}
                max={Math.max(1, analytics.coreRows.length)}
                value={activeSheet.bestOfN}
                onChange={(e) => updateSheet((s) => ({ ...s, bestOfN: Math.max(1, Number(e.target.value) || 4) }))}
                className="w-10 rounded border border-slate-300 bg-white px-1 py-0 text-right font-mono text-[10px] dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div className="mt-0.5 font-mono text-xl font-bold text-emerald-700 dark:text-emerald-300">
              {analytics.bestOfNPct.toFixed(2)}%
            </div>
            <div className="text-[10px] text-slate-500">Respects compulsory flags</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="text-[10px] font-semibold uppercase text-slate-500">Weighted Division</div>
            <div className="mt-0.5 font-mono text-xl font-bold text-violet-700 dark:text-violet-300">
              {analytics.overallWeightedPct.toFixed(2)}%
            </div>
            <div className="text-[10px] text-slate-500">Scaled by Wt% ({weightSum}%)</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-500">
              <Award className="h-3 w-3 text-amber-500" /> Top / Focus
            </div>
            <div className="mt-0.5 truncate text-xs font-bold text-slate-900 dark:text-white">
              {analytics.highestRow ? `${analytics.highestRow.row.subject} (${(analytics.highestRow.effectivePct ?? 0).toFixed(1)}%)` : '—'}
            </div>
            <div className="truncate text-[10px] text-rose-600 dark:text-rose-400">
              Focus: {analytics.lowestRow ? `${analytics.lowestRow.row.subject} (${(analytics.lowestRow.effectivePct ?? 0).toFixed(1)}%)` : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* HYBRID MARKS MATRIX TABLE (with customizable colors, conditional rules, and optional Exam Ledger links) */}
      <div className="overflow-hidden rounded-2xl border border-violet-900/30 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-950">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="text-white" style={{ backgroundColor: tableDesign.headerBg }}>
                <th
                  rowSpan={2}
                  style={{ backgroundColor: tableDesign.cornerBg }}
                  className="sticky left-0 z-10 min-w-[175px] border border-white/15 px-3 py-2 text-left font-mono text-xs font-black italic tracking-wide"
                >
                  {activeSheet.title.toUpperCase()}
                </th>
                {activeSheet.columns.map((col) => (
                  <th
                    key={col.id}
                    colSpan={isPaired ? 2 : 1}
                    className={`border border-white/15 px-2 py-2 text-center font-bold ${
                      !col.includeInTotal ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="flex items-center justify-center gap-1 whitespace-nowrap">
                      <span>{col.name}</span>
                      {col.linkedExamId && (
                        <span
                          title={`Linked to Exam Record: ${col.linkedExamName || col.linkedExamCode}`}
                          className="inline-flex items-center rounded bg-white/20 px-1 py-0.2 text-[9px] font-mono"
                        >
                          <Link2 className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </div>
                    {!isPaired && (
                      <div className="font-mono text-[9.5px] font-normal text-white/80">
                        Max {col.defaultMax} · Wt {col.weightPct}%
                      </div>
                    )}
                  </th>
                ))}
                <th
                  colSpan={isPaired ? 2 : 1}
                  style={{ backgroundColor: tableDesign.totalObtBg }}
                  className="border border-white/15 px-2 py-2 text-center font-bold"
                >
                  Total
                </th>
                <th
                  rowSpan={2}
                  style={{ backgroundColor: tableDesign.pctColBg }}
                  className="min-w-[82px] border border-white/15 px-2 py-2 text-center font-bold"
                >
                  Percentage
                </th>
                <th
                  rowSpan={2}
                  style={{ backgroundColor: tableDesign.subHeaderBg }}
                  className="w-16 border border-white/15 px-1 py-2 text-center text-[10px]"
                >
                  Opts
                </th>
              </tr>
              {isPaired && (
                <tr
                  style={{ backgroundColor: tableDesign.subHeaderBg }}
                  className="text-[10px] uppercase tracking-wider text-white/90"
                >
                  {activeSheet.columns.map((col) => (
                    <React.Fragment key={`${col.id}-sub`}>
                      <th className="border border-white/15 px-1.5 py-1">Obt</th>
                      <th
                        style={{ backgroundColor: tableDesign.maxCellBg }}
                        className="border border-white/15 px-1.5 py-1"
                      >
                        Max
                      </th>
                    </React.Fragment>
                  ))}
                  <th
                    style={{ backgroundColor: tableDesign.totalObtBg }}
                    className="border border-white/15 px-1.5 py-1"
                  >
                    Obt
                  </th>
                  <th
                    style={{ backgroundColor: tableDesign.totalMaxBg }}
                    className="border border-white/15 px-1.5 py-1"
                  >
                    Max
                  </th>
                </tr>
              )}
            </thead>

            <tbody>
              {/* CORE GROUPED SUBJECT ROWS */}
              {analytics.coreRows.map((rs) => {
                const { row } = rs;
                const rowTier = getScoreTierColor(rs.effectivePct);
                const totalFmt = evaluateMarksCellFormatting({
                  sheet: activeSheet,
                  rowStats: rs,
                  targetId: '__total__',
                  targetPct,
                  baseBgHex: tableDesign.totalObtBg,
                });
                const pctFmt = evaluateMarksCellFormatting({
                  sheet: activeSheet,
                  rowStats: rs,
                  targetId: '__percentage__',
                  targetPct,
                  baseBgHex: tableDesign.pctColBg,
                });

                return (
                  <tr key={row.id} className="group border-b border-slate-200 dark:border-slate-800">
                    <td
                      style={{ backgroundColor: tableDesign.subjectColBg }}
                      className="sticky left-0 z-10 border border-white/15 px-2 py-1.5 text-white"
                    >
                      <div className="flex items-center gap-1">
                        <input
                          value={row.subject}
                          onChange={(e) =>
                            updateSheet((s) => ({
                              ...s,
                              rows: s.rows.map((r) => (r.id === row.id ? { ...r, subject: e.target.value } : r)),
                            }))
                          }
                          className="w-full min-w-[115px] bg-transparent text-xs font-semibold text-white focus:rounded focus:bg-white/15 focus:outline-none"
                        />
                        {row.compulsory && (
                          <span title="Compulsory in Best-of-N">
                            <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />
                          </span>
                        )}
                      </div>
                    </td>

                    {activeSheet.columns.map((col) => {
                      const cell: MarksCellValue = row.cells[col.id] || {
                        kind: 'score',
                        obtained: null,
                        max: isPaired ? col.defaultMax : null,
                      };
                      const effMax = Math.max(1, Number(cell.max ?? col.defaultMax ?? 100));
                      const cellPct =
                        cell.kind === 'percent' && cell.obtained !== null
                          ? cell.obtained
                          : cell.kind === 'score' && cell.obtained !== null
                          ? (cell.obtained / effMax) * 100
                          : null;
                      const tier = getScoreTierColor(cellPct);
                      const cellFmt = evaluateMarksCellFormatting({
                        sheet: activeSheet,
                        rowStats: rs,
                        targetId: col.id,
                        targetPct,
                      });
                      const hasCustomFmt = cellFmt.matchedRuleNames.length > 0;
                      const isMenuOpen = editingCellMenu?.rowId === row.id && editingCellMenu?.colId === col.id;

                      return (
                        <React.Fragment key={`${row.id}-${col.id}`}>
                          <td
                            style={{
                              backgroundColor: hasCustomFmt
                                ? cellFmt.style.backgroundColor
                                : tableDesign.scoreCellBg,
                              color: hasCustomFmt ? cellFmt.style.color : undefined,
                              boxShadow: cellFmt.style.boxShadow,
                            }}
                            title={
                              [
                                cell.linkedExamName
                                  ? `Linked Exam: ${cell.linkedExamName}${cell.linkedExamCode ? ` (${cell.linkedExamCode})` : ''}`
                                  : '',
                                cellFmt.matchedRuleNames.length > 0
                                  ? `Rules: ${cellFmt.matchedRuleNames.join(', ')}`
                                  : '',
                              ]
                                .filter(Boolean)
                                .join(' · ') || undefined
                            }
                            className={`relative border border-slate-700/60 p-0 text-center ${!hasCustomFmt ? tier.bg : ''}`}
                          >
                            <div className="flex items-center justify-center">
                              {cell.linkedExamId && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExamLinkerState({ open: true, targetCell: { rowId: row.id, colId: col.id } })
                                  }
                                  className="pl-1 text-emerald-400 hover:text-emerald-300 cursor-pointer"
                                  title={`Linked to ${cell.linkedExamName || 'Exam Record'}`}
                                >
                                  <Link2 className="h-2.5 w-2.5" />
                                </button>
                              )}
                              {cell.kind === 'absent' ? (
                                <button
                                  type="button"
                                  onClick={() => setEditingCellMenu(isMenuOpen ? null : { rowId: row.id, colId: col.id })}
                                  className="w-full py-1.5 font-mono text-[11px] font-bold text-rose-400 cursor-pointer"
                                >
                                  AB
                                </button>
                              ) : cell.kind === 'na' ? (
                                <button
                                  type="button"
                                  onClick={() => setEditingCellMenu(isMenuOpen ? null : { rowId: row.id, colId: col.id })}
                                  className="w-full py-1.5 font-mono text-[11px] text-slate-400 cursor-pointer"
                                >
                                  —
                                </button>
                              ) : (
                                <input
                                  type="number"
                                  step="any"
                                  value={cell.obtained ?? ''}
                                  onChange={(e) =>
                                    updateCell(row.id, col.id, {
                                      kind: cell.kind,
                                      obtained: e.target.value === '' ? null : Number(e.target.value),
                                    })
                                  }
                                  placeholder="-"
                                  style={hasCustomFmt && cellFmt.style.color ? { color: cellFmt.style.color } : undefined}
                                  className={`w-16 bg-transparent py-1.5 text-center font-mono text-xs font-bold tabular-nums focus:bg-black/25 focus:outline-none ${!hasCustomFmt ? tier.text : ''}`}
                                />
                              )}
                              {cell.kind === 'percent' && (
                                <span className="pr-1 font-mono text-[10px] font-bold text-fuchsia-400">%</span>
                              )}
                              <button
                                type="button"
                                onClick={() => setEditingCellMenu(isMenuOpen ? null : { rowId: row.id, colId: col.id })}
                                className="px-0.5 text-[9px] text-slate-400 opacity-0 hover:text-white group-hover:opacity-100 cursor-pointer"
                                title="Cell mode & Exam Record link"
                              >
                                ▾
                              </button>
                            </div>
                            {cell.linkedExamId && (activeSheet.showLinkedStatus || activeSheet.showLinkedDate) && (
                              <div className="flex flex-wrap items-center justify-center gap-x-1.5 px-1 pb-0.5 text-[9.5px] font-mono leading-tight text-slate-300/90">
                                {activeSheet.showLinkedStatus && cell.linkedExamStatus && (
                                  <span
                                    className={
                                      cell.linkedExamStatus === 'DONE'
                                        ? 'text-emerald-400'
                                        : cell.linkedExamStatus === 'MISSED'
                                          ? 'text-rose-400'
                                          : 'text-amber-300'
                                    }
                                  >
                                    {cell.linkedExamStatus === 'DONE'
                                      ? 'Given'
                                      : cell.linkedExamStatus === 'MISSED'
                                        ? 'Not Given'
                                        : 'Upcoming'}
                                  </span>
                                )}
                                {activeSheet.showLinkedDate && cell.linkedExamDate && (
                                  <span className="opacity-80">{cell.linkedExamDate}</span>
                                )}
                              </div>
                            )}

                            {isMenuOpen && (
                              <div className="absolute left-0 top-full z-30 w-40 rounded-lg border border-slate-200 bg-white p-1 text-left shadow-xl dark:border-slate-700 dark:bg-slate-900">
                                {(['score', 'percent', 'absent', 'na'] as MarksCellKind[]).map((kind) => (
                                  <button
                                    key={kind}
                                    type="button"
                                    onClick={() => {
                                      updateCell(row.id, col.id, { kind });
                                      setEditingCellMenu(null);
                                    }}
                                    className={`block w-full rounded px-2 py-1 text-[10.5px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${
                                      cell.kind === kind ? 'text-violet-600 dark:text-violet-300' : 'text-slate-700 dark:text-slate-200'
                                    }`}
                                  >
                                    {kind === 'score' ? 'Marks Score' : kind === 'percent' ? 'Direct %' : kind === 'absent' ? 'Absent (AB)' : 'Not Appl. (—)'}
                                  </button>
                                ))}
                                <div className="my-1 border-t border-slate-200 dark:border-slate-700" />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCellMenu(null);
                                    setExamLinkerState({ open: true, targetCell: { rowId: row.id, colId: col.id } });
                                  }}
                                  className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-[10.5px] font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/40 cursor-pointer"
                                >
                                  <Link2 className="h-3 w-3" />
                                  {cell.linkedExamId ? 'Change / Re-sync Exam' : 'Link Exam Record...'}
                                </button>
                                {cell.linkedExamId && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleUnlinkCell(row.id, col.id);
                                      setEditingCellMenu(null);
                                    }}
                                    className="block w-full rounded px-2 py-1 text-[10.5px] font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30 cursor-pointer"
                                  >
                                    Unlink Exam Record
                                  </button>
                                )}
                              </div>
                            )}
                          </td>

                          {isPaired && (
                            <td
                              style={{ backgroundColor: tableDesign.maxCellBg }}
                              className="border border-slate-700/60 p-0 text-center"
                            >
                              <input
                                type="number"
                                step="any"
                                min={1}
                                value={cell.max ?? col.defaultMax}
                                onChange={(e) =>
                                  updateCell(row.id, col.id, {
                                    max: e.target.value === '' ? null : Math.max(1, Number(e.target.value)),
                                  })
                                }
                                className="w-14 bg-transparent py-1.5 text-center font-mono text-[11px] font-semibold text-slate-200 focus:bg-slate-800 focus:outline-none"
                                title="Per-subject max marks override"
                              />
                            </td>
                          )}
                        </React.Fragment>
                      );
                    })}

                    {/* Total Obt & Max */}
                    <td
                      style={{
                        backgroundColor: totalFmt.style.backgroundColor || tableDesign.totalObtBg,
                        color: totalFmt.style.color || '#ffffff',
                        boxShadow: totalFmt.style.boxShadow,
                      }}
                      className="border border-white/15 px-2 py-1.5 text-center font-mono font-bold tabular-nums"
                    >
                      {rs.totalObtained.toFixed(1)}
                    </td>
                    {isPaired && (
                      <td
                        style={{ backgroundColor: tableDesign.totalMaxBg }}
                        className="border border-white/15 px-2 py-1.5 text-center font-mono font-bold text-white tabular-nums"
                      >
                        {rs.totalMax.toFixed(1)}
                      </td>
                    )}

                    {/* Percentage */}
                    <td
                      style={{
                        backgroundColor: pctFmt.style.backgroundColor || tableDesign.pctColBg,
                        color: pctFmt.style.color || '#ffffff',
                        boxShadow: pctFmt.style.boxShadow,
                      }}
                      title={
                        pctFmt.matchedRuleNames.length > 0
                          ? `Rules: ${pctFmt.matchedRuleNames.join(', ')}`
                          : undefined
                      }
                      className="border border-white/15 px-2 py-1.5 text-center font-mono font-extrabold tabular-nums"
                    >
                      <span className="inline-flex items-center gap-1">
                        {rs.effectivePct !== null ? `${rs.effectivePct.toFixed(1)}%` : '—'}
                        {activeSheet.calcMethod === 'bestOfN' && rs.includedInBestOfN && (
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" title="Counted in Best-of-N" />
                        )}
                      </span>
                    </td>

                    <td className="border border-slate-200 px-1 py-1 text-center dark:border-slate-800">
                      <div className="flex items-center justify-center gap-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateSheet((s) => ({
                              ...s,
                              rows: s.rows.map((r) => (r.id === row.id ? { ...r, compulsory: !r.compulsory } : r)),
                            }))
                          }
                          className={`rounded p-1 cursor-pointer ${row.compulsory ? 'text-amber-500' : 'text-slate-400 hover:text-amber-500'}`}
                          title="Toggle compulsory in Best-of-N"
                        >
                          <Star className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSheet((s) => ({ ...s, rows: s.rows.filter((r) => r.id !== row.id) }))
                          }
                          className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                          title={`Delete ${row.subject} (${rowTier.badge})`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {/* FOOTER: TOTAL */}
              <tr
                style={{ backgroundColor: tableDesign.footerBg }}
                className="font-mono text-xs font-bold text-slate-100"
              >
                <td
                  style={{ backgroundColor: tableDesign.footerBg }}
                  className="sticky left-0 z-10 border border-white/15 px-3 py-1.5 font-sans"
                >
                  Total
                </td>
                {analytics.colStats.map((cs) => (
                  <React.Fragment key={`${cs.col.id}-tot`}>
                    <td className="border border-white/15 px-1.5 py-1.5 text-center tabular-nums">
                      {cs.totalObt.toFixed(1)}
                    </td>
                    {isPaired && (
                      <td className="border border-white/15 bg-black/20 px-1.5 py-1.5 text-center tabular-nums">
                        {cs.totalMax.toFixed(1)}
                      </td>
                    )}
                  </React.Fragment>
                ))}
                <td className="border border-white/15 px-2 py-1.5 text-center tabular-nums">
                  {analytics.grandTotalObt.toFixed(1)}
                </td>
                {isPaired && (
                  <td className="border border-white/15 bg-black/20 px-2 py-1.5 text-center tabular-nums">
                    {analytics.grandTotalMax.toFixed(1)}
                  </td>
                )}
                <td className="border border-white/15 px-2 py-1.5 text-center tabular-nums">
                  {analytics.grandTotalObt.toFixed(1)}
                </td>
                <td className="border border-white/15" />
              </tr>

              {/* FOOTER: AVERAGE */}
              <tr
                style={{ backgroundColor: tableDesign.footerBg }}
                className="font-mono text-xs font-bold text-cyan-100"
              >
                <td
                  style={{ backgroundColor: tableDesign.footerBg }}
                  className="sticky left-0 z-10 border border-white/15 px-3 py-1.5 font-sans"
                >
                  Average
                </td>
                {analytics.colStats.map((cs) => (
                  <React.Fragment key={`${cs.col.id}-avg`}>
                    <td className="border border-white/15 px-1.5 py-1.5 text-center tabular-nums">
                      {cs.avgObt.toFixed(2)}
                    </td>
                    {isPaired && (
                      <td className="border border-white/15 bg-black/20 px-1.5 py-1.5 text-center tabular-nums">
                        {cs.avgMax.toFixed(1)}
                      </td>
                    )}
                  </React.Fragment>
                ))}
                <td className="border border-white/15 px-2 py-1.5 text-center tabular-nums">
                  {analytics.avgRowTotalObt.toFixed(2)}
                </td>
                {isPaired && (
                  <td className="border border-white/15 bg-black/20 px-2 py-1.5 text-center tabular-nums">
                    {analytics.avgRowTotalMax.toFixed(1)}
                  </td>
                )}
                <td
                  style={{ backgroundColor: tableDesign.footerAccentBg }}
                  className="border-2 border-fuchsia-300/80 px-2 py-1.5 text-center text-sm font-black text-white tabular-nums"
                >
                  {analytics.overallAvgPct.toFixed(1)}
                </td>
                <td className="border border-white/15" />
              </tr>

              {/* FOOTER: PERCENTAGE */}
              <tr
                style={{ backgroundColor: tableDesign.footerBg }}
                className="font-mono text-xs font-bold text-emerald-200"
              >
                <td
                  style={{ backgroundColor: tableDesign.footerBg }}
                  className="sticky left-0 z-10 border border-white/15 px-3 py-1.5 font-sans text-white"
                >
                  Percentage
                </td>
                {analytics.colStats.map((cs) => (
                  <React.Fragment key={`${cs.col.id}-pct`}>
                    <td className="border border-white/15 px-1.5 py-1.5 text-center tabular-nums">
                      {cs.colPct !== null ? `${cs.colPct.toFixed(2)}` : '—'}
                    </td>
                    {isPaired && (
                      <td className="border border-white/15 bg-black/20 px-1.5 py-1.5 text-center text-slate-300">
                        100.0
                      </td>
                    )}
                  </React.Fragment>
                ))}
                <td className="border border-white/15 px-2 py-1.5 text-center tabular-nums">
                  {analytics.overallRawPct.toFixed(2)}
                </td>
                {isPaired && (
                  <td className="border border-white/15 bg-black/20 px-2 py-1.5 text-center text-slate-300">
                    100.0
                  </td>
                )}
                <td className="border border-white/15 px-2 py-1.5 text-center text-slate-400">—</td>
                <td className="border border-white/15" />
              </tr>

              {/* STANDALONE / EXCLUDED ROWS (unaffected by grouped columns) */}
              {analytics.standaloneRows.map((rs) => (
                <tr key={rs.row.id} className="bg-slate-100/90 dark:bg-slate-900/90">
                  <td
                    style={{ backgroundColor: tableDesign.subjectColBg }}
                    className="sticky left-0 z-10 border border-white/15 px-2 py-1.5 text-white"
                  >
                    <input
                      value={rs.row.subject}
                      onChange={(e) =>
                        updateSheet((s) => ({
                          ...s,
                          rows: s.rows.map((r) => (r.id === rs.row.id ? { ...r, subject: e.target.value } : r)),
                        }))
                      }
                      className="w-full bg-transparent text-xs font-semibold text-white focus:outline-none"
                    />
                  </td>
                  <td
                    colSpan={activeSheet.columns.length * (isPaired ? 2 : 1) + (isPaired ? 2 : 1)}
                    className="border border-slate-200 px-3 py-1.5 text-xs text-slate-700 dark:border-slate-800 dark:text-slate-300"
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                        Standalone % · Unaffected by added columns
                      </span>
                      <label className="inline-flex items-center gap-1.5 font-mono">
                        <span>Percentage:</span>
                        <input
                          type="number"
                          step="any"
                          value={rs.row.directPct ?? ''}
                          onChange={(e) =>
                            updateSheet((s) => ({
                              ...s,
                              rows: s.rows.map((r) =>
                                r.id === rs.row.id
                                  ? { ...r, directPct: e.target.value === '' ? null : Number(e.target.value) }
                                  : r
                              ),
                            }))
                          }
                          className="w-16 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-center font-bold dark:border-slate-700 dark:bg-slate-800"
                        />
                        <span>%</span>
                      </label>
                      <span className="text-[11px] italic text-slate-500">
                        {rs.row.standaloneLabel || '< Percentage'}
                      </span>
                    </div>
                  </td>
                  <td className="border border-slate-200 px-2 py-1.5 text-center font-mono font-bold text-amber-700 dark:border-slate-800 dark:text-amber-300">
                    {rs.effectivePct !== null ? `${rs.effectivePct.toFixed(1)}%` : '—'}
                  </td>
                  <td className="border border-slate-200 px-1 text-center dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() =>
                        updateSheet((s) => ({ ...s, rows: s.rows.filter((r) => r.id !== rs.row.id) }))
                      }
                      className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* QUICK ADD COLUMN INLINE STRIP (Grouped Rows Only) */}
        {showQuickAddCol && (
          <form
            onSubmit={handleAddColumn}
            className="flex flex-wrap items-center gap-2 border-t border-slate-200 bg-violet-50/70 px-3 py-2.5 text-xs dark:border-slate-800 dark:bg-violet-950/25"
          >
            <span className="font-bold text-violet-800 dark:text-violet-200">
              Add Grouped Assessment Column:
            </span>
            <input
              value={newColName}
              onChange={(e) => setNewColName(e.target.value)}
              placeholder="e.g. Unit Test 2 / Practical"
              autoFocus
              className="min-w-[190px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300">
              <span>Max:</span>
              <input
                type="number"
                min={1}
                step="any"
                value={newColMax}
                onChange={(e) => setNewColMax(Number(e.target.value) || 20)}
                className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-mono dark:border-slate-700 dark:bg-slate-900"
              />
            </label>
            <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300">
              <span>Wt%:</span>
              <input
                type="number"
                min={0}
                step="any"
                value={newColWeight}
                onChange={(e) => setNewColWeight(Number(e.target.value) || 10)}
                className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-mono dark:border-slate-700 dark:bg-slate-900"
              />
            </label>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-violet-700 px-3 py-1 text-xs font-semibold text-white hover:bg-violet-600 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Insert Column
            </button>
            <button
              type="button"
              onClick={() => setShowQuickAddCol(false)}
              className="rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
          </form>
        )}

        {/* TABLE FOOTER ACTIONS */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleAddRow(false)}
              className="inline-flex items-center gap-1 rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-600 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Subject Row
            </button>
            <button
              type="button"
              onClick={() => setShowQuickAddCol((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-violet-300 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100 dark:border-violet-500/40 dark:bg-violet-500/15 dark:text-violet-200 cursor-pointer"
              title="Adds a new assessment column affecting grouped subject rows only (not standalone rows)"
            >
              <Plus className="h-3.5 w-3.5" /> Add Column (Grouped)
            </button>
            <button
              type="button"
              onClick={() => handleAddRow(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Standalone % Row (e.g. GK)
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            <span>Target</span>
            <input
              type="number"
              min={1}
              max={100}
              value={targetPct}
              onChange={(e) => setTargetPct(Number(e.target.value) || 90)}
              className="w-14 rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-center dark:border-slate-700 dark:bg-slate-800"
            />
            <span>% with next paper max</span>
            <input
              type="number"
              min={1}
              value={nextExamMax}
              onChange={(e) => setNextExamMax(Math.max(1, Number(e.target.value) || 100))}
              className="w-14 rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-center dark:border-slate-700 dark:bg-slate-800"
            />
            <span>: need</span>
            <strong className="font-mono text-fuchsia-700 dark:text-fuchsia-300">
              {neededNextSingle.toFixed(1)}/{nextExamMax}
            </strong>
            <span className="text-slate-400">
              ({neededInNextPaper.toFixed(1)} avg across all)
            </span>
          </div>
        </div>
      </div>

      {/* EXAM RECORDS LINKER MODAL */}
      {examLinkerState.open && (
        <MarksExamLinkerModal
          exams={examLedgerRecords}
          sheet={activeSheet}
          targetCell={examLinkerState.targetCell}
          onClose={() => setExamLinkerState({ open: false, targetCell: null })}
          onLinkExamToCell={handleLinkExamToCell}
          onUnlinkCell={handleUnlinkCell}
          onSyncAllLinked={handleSyncAllLinkedCells}
          onCreateColumnAndLinkExam={handleCreateColumnAndLinkExam}
        />
      )}

      {/* ANALYTICS CHARTS SUITE */}
      {showCharts && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-violet-600 dark:text-cyan-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Visual Marks Analytics — {activeSheet.title}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* CHART 1: Subject Percentage Bar */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                Subject Percentage Breakdown
              </h3>
              <p className="mb-2 text-[11px] text-slate-500">
                Color-coded by grade tier (90%+ Blue · 80%+ Green · 70%+ Amber · &lt;70% Rose)
              </p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={subjectBarData} margin={{ top: 10, right: 12, left: -16, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                    <XAxis dataKey="subject" tick={{ fontSize: 10.5, fill: '#94a3b8' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#020617', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '11px', color: '#f8fafc' }}
                      formatter={(val) => [`${val}%`, 'Score']}
                    />
                    <ReferenceLine
                      y={Number(analytics.effectiveHeadlinePct.toFixed(1))}
                      stroke="#d946ef"
                      strokeDasharray="4 4"
                      label={{ value: `Avg ${analytics.effectiveHeadlinePct.toFixed(1)}%`, fill: '#d946ef', fontSize: 10, position: 'insideTopRight' }}
                    />
                    <Bar dataKey="pct" radius={[6, 6, 0, 0]}>
                      {subjectBarData.map((d, i) => (
                        <Cell key={`${d.subject}-${i}`} fill={barFill(d.pct)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* CHART 2: Radar Subject Balance */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                Subject Balance Radar (vs. Cohort Avg)
              </h3>
              <p className="mb-2 text-[11px] text-slate-500">
                Spot strong subjects and subjects below your average
              </p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData} outerRadius="72%">
                    <PolarGrid stroke="rgba(148,163,184,0.28)" />
                    <PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fill: '#cbd5e1' }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9, fill: '#94a3b8' }} />
                    <Radar name="Average" dataKey="average" stroke="#94a3b8" fill="#64748b" fillOpacity={0.18} />
                    <Radar name="Score %" dataKey="score" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.38} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#020617', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '11px' }}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* CHART 3: Assessment Component Comparison per Subject */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                Component Performance by Subject (% per Assessment)
              </h3>
              <p className="mb-2 text-[11px] text-slate-500">
                Normalized percentage in each division (e.g., Monday Test vs. Project vs. Half Yearly)
              </p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={componentBreakdownData} margin={{ top: 10, right: 12, left: -16, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                    <XAxis dataKey="subject" tick={{ fontSize: 10.5, fill: '#94a3b8' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#020617', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '11px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    {activeSheet.columns.map((col, idx) => (
                      <Bar
                        key={col.id}
                        dataKey={col.name}
                        fill={COMP_COLORS[idx % COMP_COLORS.length]}
                        radius={[4, 4, 0, 0]}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* CHART 4: Score Tier Donut + Component Avg/Min/Max */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                Grade Tier Distribution
              </h3>
              <p className="mb-2 text-[11px] text-slate-500">
                Core subjects grouped by percentage band
              </p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={tierPieData}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={3}
                    >
                      {tierPieData.map((t, i) => (
                        <Cell key={`${t.name}-${i}`} fill={t.color} />
                      ))}
                    </Pie>
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#020617', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '11px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* CHART 5: Division High / Avg / Low Composed */}
            <div className={`rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 ${sheets.length > 1 ? 'lg:col-span-6' : 'lg:col-span-12'}`}>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                Assessment Division Spread (Avg vs. High / Low %)
              </h3>
              <p className="mb-2 text-[11px] text-slate-500">
                Identify which exam division scored strongest or had the widest spread
              </p>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={componentStatsChartData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                    <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: '#94a3b8' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#020617', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '11px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="avgPct" name="Avg %" fill="#0ea5e9" radius={[5, 5, 0, 0]} />
                    <Line type="monotone" dataKey="maxPct" name="Highest %" stroke="#10b981" strokeWidth={2} />
                    <Line type="monotone" dataKey="minPct" name="Lowest %" stroke="#f43f5e" strokeWidth={2} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* CHART 6: Multi-Term Comparison Trend */}
            {sheets.length > 1 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                  Term-to-Term Percentage Comparison
                </h3>
                <p className="mb-2 text-[11px] text-slate-500">
                  Compare Overall %, Weighted %, and Best-of-N % across all marks sheets
                </p>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={termTrendData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                      <XAxis dataKey="term" tick={{ fontSize: 10.5, fill: '#94a3b8' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#020617', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '11px' }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Line type="monotone" dataKey="overall" name="Overall %" stroke="#0ea5e9" strokeWidth={2.4} dot={{ r: 4 }} />
                      <Line type="monotone" dataKey="weighted" name="Weighted %" stroke="#a855f7" strokeWidth={2} dot={{ r: 3.5 }} />
                      <Line type="monotone" dataKey="bestOfN" name="Best-of-N %" stroke="#10b981" strokeWidth={2} dot={{ r: 3.5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
