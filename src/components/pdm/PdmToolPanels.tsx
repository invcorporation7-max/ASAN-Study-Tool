import React, { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import {
  Check,
  CheckCircle2,
  ClipboardCopy,
  Clock,
  Columns,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  FileSpreadsheet,
  FlaskConical,
  FolderPlus,
  HardDrive,
  Loader2,
  Pencil,
  Play,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Share2,
  Shuffle,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { blocksToAlgorithmText, blocksToFlowchartNodes } from '../../lib/pdm/blockEngine';
import { buildGeneratedMainDriver } from '../../lib/pdm/mainMethodGenerator';
import {
  DEFAULT_PRINT_EXPORT_SPECS,
  exportWorkspacesXml,
  importWorkspacesFromText,
} from '../../lib/pdm/pdmStorage';
import { generateRandomNumbers, generateRandomStrings } from '../../lib/pdm/randomInputGenerator';
import { generateTestCaseSuite } from '../../lib/pdm/testCaseGenerator';
import type {
  AutoDetectCompletionPrefs,
  GeneratedTestCase,
  MainMethodAnalysis,
  NumberRandomSpec,
  PDMWorkspace,
  PrintExportSpecs,
  ProgramQuestionItem,
  ProgrammingLanguage,
  StatusFieldKey,
  StringRandomSpec,
} from '../../types/pdm';

const STATUS_COLUMNS: { key: StatusFieldKey; label: string }[] = [
  { key: 'question', label: 'Question' },
  { key: 'algorithm', label: 'Algorithm' },
  { key: 'flowchart', label: 'Flowchart' },
  { key: 'sourceCode', label: 'Source Code' },
  { key: 'vdt', label: 'VDT' },
  { key: 'output', label: 'Output' },
  { key: 'comments', label: 'Comments' },
];

function langExt(lang: ProgrammingLanguage): string {
  if (lang === 'python') return '.py';
  if (lang === 'qbasic') return '.bas';
  return '.java';
}

// ============================================================================
// 1. Progress Tracker (PDM Matrix: Sl., Class Name, Language, 7 Statuses, Progress, Complete?, Actions)
// ============================================================================
interface ProgressTrackerViewProps {
  workspace: PDMWorkspace;
  autoDetectPrefs: AutoDetectCompletionPrefs;
  onChangeAutoDetectPrefs: (next: AutoDetectCompletionPrefs) => void;
  onToggleItemStatus: (itemId: string, field: StatusFieldKey) => void;
  onChangeItemLanguage: (itemId: string, lang: ProgrammingLanguage) => void;
  onSelectQuestion: (itemId: string, openSection?: '01' | '02') => void;
  onAddQuestion: (lang: ProgrammingLanguage) => void;
  onDeleteQuestion: (itemId: string) => void;
  onOpenNewWorkspace?: () => void;
}

export const ProgressTrackerView: React.FC<ProgressTrackerViewProps> = ({
  workspace,
  autoDetectPrefs,
  onChangeAutoDetectPrefs,
  onToggleItemStatus,
  onChangeItemLanguage,
  onSelectQuestion,
  onAddQuestion,
  onDeleteQuestion,
  onOpenNewWorkspace,
}) => {
  const [viewMode, setViewMode] = useState<'table' | 'raw'>('table');
  const [statusFilter, setStatusFilter] = useState<'all' | 'complete' | 'incomplete' | 'multi'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showAutoDetectSettings, setShowAutoDetectSettings] = useState(false);

  const isRowComplete = (item: ProgramQuestionItem) =>
    STATUS_COLUMNS.every((col) => item.statuses[col.key] === 'DONE');

  const rowProgressPct = (item: ProgramQuestionItem) => {
    const done = STATUS_COLUMNS.filter((c) => item.statuses[c.key] === 'DONE').length;
    return (done / STATUS_COLUMNS.length) * 100;
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workspace.items.filter((item) => {
      if (statusFilter === 'complete' && !isRowComplete(item)) return false;
      if (statusFilter === 'incomplete' && isRowComplete(item)) return false;
      if (statusFilter === 'multi' && item.classes.length <= 1 && item.architecture === 'single') {
        return false;
      }
      if (!q) return true;
      const clsNames = item.classes.map((c) => c.name.toLowerCase()).join(' ');
      return (
        String(item.slNo).includes(q) ||
        clsNames.includes(q) ||
        item.language.toLowerCase().includes(q) ||
        item.questionText.toLowerCase().includes(q)
      );
    });
  }, [workspace.items, searchQuery, statusFilter]);

  const completeItemsCount = workspace.items.filter(isRowComplete).length;
  const totalSlots = workspace.items.length * STATUS_COLUMNS.length;
  const doneSlots = workspace.items.reduce(
    (sum, item) =>
      sum + STATUS_COLUMNS.filter((c) => item.statuses[c.key] === 'DONE').length,
    0
  );
  const overallPct = totalSlots > 0 ? ((doneSlots / totalSlots) * 100).toFixed(1) : '0.0';

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-4">
      {/* Header row matching Screenshot 1 */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Workspace · Progress Tracker · {completeItemsCount} of {workspace.items.length} complete ({overallPct}%)
          </div>
          <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {workspace.name}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Click any stage pill to toggle DONE / PENDING, click a class file to open it in Workspace, or insert a new row.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
            <HardDrive className="h-3.5 w-3.5 text-emerald-500" />
            All Saved
          </span>
          <button
            type="button"
            onClick={() => onAddQuestion('java')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs"
          >
            <Plus className="h-3.5 w-3.5" /> Insert New Row
          </button>
          {onOpenNewWorkspace && (
            <button
              type="button"
              onClick={onOpenNewWorkspace}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
            >
              <FolderPlus className="h-3.5 w-3.5" /> New Workspace
            </button>
          )}
        </div>
      </div>

      {/* Filter & View Toolbar */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {/* Progress Table | Raw File View */}
            <div className="flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-semibold transition ${
                  viewMode === 'table'
                    ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Columns className="h-3.5 w-3.5" /> Progress Table
              </button>
              <button
                type="button"
                onClick={() => setViewMode('raw')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-semibold transition ${
                  viewMode === 'raw'
                    ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <FileCode2 className="h-3.5 w-3.5" /> Raw File View
              </button>
            </div>

            {/* Status Filter Pills */}
            <div className="flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5 text-xs">
              {(
                [
                  ['all', 'All'],
                  ['complete', 'Complete'],
                  ['incomplete', 'Incomplete'],
                  ['multi', 'Multi-Class'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setStatusFilter(id)}
                  className={`rounded-md px-2.5 py-1 font-semibold transition ${
                    statusFilter === id
                      ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectMode((v) => !v);
                setSelectedIds([]);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                selectMode
                  ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-cyan-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <Sliders className="h-3.5 w-3.5" /> Select Rows &amp; Columns
            </button>
          </div>

          <div className="relative min-w-[210px]">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter class or language..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowAutoDetectSettings((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              autoDetectPrefs.enabled
                ? 'border-emerald-500/70 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/45 dark:text-emerald-300'
                : 'border-emerald-500/40 bg-emerald-50/40 text-emerald-700 dark:bg-emerald-950/25 dark:text-emerald-300'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Auto-Detect: VDT, Output, Comments ({autoDetectPrefs.enabled ? 'ON' : 'Configure'})
          </button>

          {selectMode && selectedIds.length > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                {selectedIds.length} selected
              </span>
              <button
                type="button"
                onClick={() => {
                  selectedIds.forEach((id) => {
                    const it = workspace.items.find((x) => x.id === id);
                    if (!it) return;
                    STATUS_COLUMNS.forEach((col) => {
                      if (it.statuses[col.key] !== 'DONE') onToggleItemStatus(id, col.key);
                    });
                  });
                }}
                className="rounded-md bg-emerald-600 px-2.5 py-1 font-semibold text-white"
              >
                Mark Complete
              </button>
              <button
                type="button"
                onClick={() => {
                  selectedIds.forEach((id) => {
                    if (workspace.items.length > 1) onDeleteQuestion(id);
                  });
                  setSelectedIds([]);
                }}
                className="rounded-md bg-rose-600 px-2.5 py-1 font-semibold text-white"
              >
                Delete Selected
              </button>
            </div>
          )}
        </div>

        {showAutoDetectSettings && (
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/60 dark:bg-emerald-950/25 p-3 space-y-2 text-xs">
            <label className="inline-flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100 cursor-pointer">
              <input
                type="checkbox"
                checked={autoDetectPrefs.enabled}
                onChange={(e) =>
                  onChangeAutoDetectPrefs({ ...autoDetectPrefs, enabled: e.target.checked })
                }
                className="h-4 w-4 rounded text-emerald-600"
              />
              Enable Auto-Detect Completion for VDT, Output, and Comments
            </label>
            {autoDetectPrefs.enabled && (
              <div className="flex flex-wrap gap-4 pl-6 text-slate-700 dark:text-slate-300">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoDetectPrefs.vdt}
                    onChange={(e) =>
                      onChangeAutoDetectPrefs({ ...autoDetectPrefs, vdt: e.target.checked })
                    }
                  />
                  VDT (all detected variables have type &amp; description)
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoDetectPrefs.output}
                    onChange={(e) =>
                      onChangeAutoDetectPrefs({ ...autoDetectPrefs, output: e.target.checked })
                    }
                  />
                  Output (clean console run, manual output, or screenshot)
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoDetectPrefs.comments}
                    onChange={(e) =>
                      onChangeAutoDetectPrefs({ ...autoDetectPrefs, comments: e.target.checked })
                    }
                  />
                  Comments (documentation remarks or inline comments threshold)
                </label>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Content: Table View vs Raw File View */}
      {viewMode === 'table' ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {selectMode && <th className="py-3 pl-3 pr-1 w-8"></th>}
                <th className="py-3 px-3 w-12">Sl.</th>
                <th className="py-3 px-3 min-w-[165px]">Class Name</th>
                <th className="py-3 px-3 w-32">Language</th>
                {STATUS_COLUMNS.map((col) => (
                  <th key={col.key} className="py-3 px-2 text-center whitespace-nowrap">
                    {col.label}
                  </th>
                ))}
                <th className="py-3 px-2.5 text-right whitespace-nowrap">Progress</th>
                <th className="py-3 px-2.5 text-center whitespace-nowrap">Complete?</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredItems.map((item) => {
                const ext = langExt(item.language);
                const pct = rowProgressPct(item);
                const complete = isRowComplete(item);
                const classTitle = item.classes.map((c) => `${c.name}${ext}`).join(' \u2192 ');
                const isSelected = selectedIds.includes(item.id);
                return (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/35 transition-colors"
                  >
                    {selectMode && (
                      <td className="py-3 pl-3 pr-1">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectRow(item.id)}
                          aria-label={`Select row ${item.slNo}`}
                        />
                      </td>
                    )}
                    <td className="py-3 px-3 font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {item.slNo}
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => onSelectQuestion(item.id, '02')}
                        className="font-mono font-bold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-cyan-400 text-left block"
                      >
                        {classTitle}
                      </button>
                      {item.architecture !== 'single' && (
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {item.architecture === 'inheritance'
                            ? 'Superclass / Subclass'
                            : 'Multi-Class'}
                          {' · '}
                          {item.algorithmMode === 'separate' ? 'Separate Alg.' : 'Combined Alg.'}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-2.5">
                      <select
                        value={item.language}
                        onChange={(e) =>
                          onChangeItemLanguage(item.id, e.target.value as ProgrammingLanguage)
                        }
                        aria-label={`Language for ${classTitle}`}
                        className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-[11px] font-medium text-slate-800 dark:text-slate-200 focus:border-blue-500 focus:outline-none"
                      >
                        <option value="java">Java (.java)</option>
                        <option value="python">Python (.py)</option>
                        <option value="qbasic">QBasic (.bas)</option>
                      </select>
                    </td>
                    {STATUS_COLUMNS.map((col) => {
                      const isDone = item.statuses[col.key] === 'DONE';
                      return (
                        <td key={col.key} className="py-3 px-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => onToggleItemStatus(item.id, col.key)}
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold transition ${
                              isDone
                                ? 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
                                : 'text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50'
                            }`}
                          >
                            {isDone ? (
                              <Check className="h-3 w-3 shrink-0" />
                            ) : (
                              <Clock className="h-3 w-3 shrink-0" />
                            )}
                            {isDone ? 'DONE' : 'PEND'}
                          </button>
                        </td>
                      );
                    })}
                    <td className="py-3 px-2.5 text-right font-mono text-[11px] text-slate-700 dark:text-slate-300 tabular-nums">
                      {pct === 100 || pct === 0 ? `${pct.toFixed(1)}%` : `${pct.toFixed(3)}%`}
                    </td>
                    <td className="py-3 px-2.5 text-center">
                      <span
                        className={`text-[11px] font-semibold ${
                          complete
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {complete ? 'Complete' : 'Incomplete'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onSelectQuestion(item.id, '01')}
                          title="Open Question"
                          aria-label={`Open Question ${item.slNo}`}
                          className="rounded border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-cyan-400 hover:border-blue-400"
                        >
                          <Eye className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectQuestion(item.id, '02')}
                          title="Edit Program"
                          aria-label={`Edit Program ${item.slNo}`}
                          className="rounded border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-cyan-400 hover:border-blue-400"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        {workspace.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onDeleteQuestion(item.id)}
                            title="Delete row"
                            aria-label={`Delete row ${item.slNo}`}
                            className="rounded border border-slate-200 dark:border-slate-700 p-1.5 text-slate-400 hover:text-rose-500 hover:border-rose-400"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filteredItems.map((item) => {
            const ext = langExt(item.language);
            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                    #{item.slNo} · {item.classes.map((c) => `${c.name}${ext}`).join(', ')}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectQuestion(item.id, '02')}
                    className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                  >
                    Open in Editor
                  </button>
                </div>
                <pre className="max-h-36 overflow-auto rounded-lg bg-slate-950 p-2.5 font-mono text-[11px] text-slate-200">
                  {item.programsByClass[item.classes[0]?.id || ''] || '// Empty'}
                </pre>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 2. Feature B: Auto-Generate Main Method / Driver Panel
// ============================================================================
interface MainMethodGeneratorPanelProps {
  analysis: MainMethodAnalysis;
  code: string;
  onInsertMain: (updatedCode: string, andRun: boolean) => void;
}

export const MainMethodGeneratorPanel: React.FC<MainMethodGeneratorPanelProps> = ({
  analysis,
  code,
  onInsertMain,
}) => {
  const [open, setOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    analysis.methods.filter((m) => m.selected).map((m) => m.id)
  );
  const [inputMode, setInputMode] = useState<'interactive' | 'sample'>('interactive');
  const [wrapClassName, setWrapClassName] = useState(analysis.targetClassName || 'Solution');

  const previewUpdatedCode = useMemo(
    () =>
      buildGeneratedMainDriver({
        code,
        analysis: { ...analysis, targetClassName: wrapClassName || analysis.targetClassName },
        selectedMethodIds: selectedIds,
        inputStyle: inputMode,
        wrapRawSnippet: true,
        replaceExistingMain: true,
      }),
    [code, analysis, selectedIds, inputMode, wrapClassName]
  );

  if (analysis.codeShape === 'has-main' && !open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
      >
        <Sparkles className="h-3.5 w-3.5 text-blue-600" /> Auto-Generate Main Driver
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-semibold text-amber-900 dark:text-amber-200">
          <FileCode2 className="h-4 w-4 text-amber-600" />
          <span>
            {analysis.codeShape === 'raw-snippet'
              ? 'Raw code snippet detected (missing class wrapper & main entry).'
              : analysis.codeShape === 'missing-main'
                ? `Class "${analysis.targetClassName}" has no executable main() driver.`
                : 'Generate Custom Driver'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-md bg-amber-600 hover:bg-amber-700 px-2.5 py-1 text-[11px] font-semibold text-white"
        >
          {open ? 'Hide Builder' : 'Configure & Auto-Generate Main'}
        </button>
      </div>

      {open && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-900 p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-700 dark:text-slate-200">Input Style:</span>
              <button
                type="button"
                onClick={() => setInputMode('interactive')}
                className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                  inputMode === 'interactive'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Scanner / Input Interactive
              </button>
              <button
                type="button"
                onClick={() => setInputMode('sample')}
                className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                  inputMode === 'sample'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Smart Sample Values
              </button>
            </div>
            {analysis.codeShape === 'raw-snippet' && analysis.language === 'java' && (
              <label className="flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-300">
                Class Name:
                <input
                  type="text"
                  value={wrapClassName}
                  onChange={(e) => setWrapClassName(e.target.value)}
                  className="w-28 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-0.5 font-mono text-[11px]"
                />
              </label>
            )}
          </div>

          {analysis.methods.length > 0 && (
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Methods to Invoke in Generated Driver:
              </div>
              <div className="flex flex-wrap gap-2">
                {analysis.methods.map((fn) => {
                  const checked = selectedIds.includes(fn.id);
                  return (
                    <label
                      key={fn.id}
                      className="inline-flex items-center gap-1.5 rounded border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked ? [...prev, fn.id] : prev.filter((id) => id !== fn.id)
                          )
                        }
                      />
                      <span className="font-mono font-semibold">{fn.name}()</span>
                      {fn.isInternalHelper && (
                        <span className="rounded bg-slate-100 dark:bg-slate-800 px-1 text-[10px] text-slate-500">
                          Internal helper
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-2.5 font-mono text-[11px] text-slate-100">
            {previewUpdatedCode}
          </pre>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onInsertMain(previewUpdatedCode, false);
                setOpen(false);
              }}
              className="rounded-lg border border-blue-600 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-cyan-300 hover:bg-blue-50"
            >
              Insert into Program
            </button>
            <button
              type="button"
              onClick={() => {
                onInsertMain(previewUpdatedCode, true);
                setOpen(false);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Play className="h-3.5 w-3.5" /> Insert &amp; Run Now
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 3. Feature A: Auto Test Case Generator Panel
// ============================================================================
interface TestCaseGeneratorPanelProps {
  item: ProgramQuestionItem;
  code: string;
  onUseStdin: (stdin: string, andRun: boolean) => void;
  onExecuteSingleTest: (stdin: string) => Promise<{
    exitCode: number;
    stdout: string;
    stderr: string;
    durationMs: number;
  }>;
}

export const TestCaseGeneratorPanel: React.FC<TestCaseGeneratorPanelProps> = ({
  item,
  code,
  onUseStdin,
  onExecuteSingleTest,
}) => {
  const [seed, setSeed] = useState(101);
  const [cases, setCases] = useState<GeneratedTestCase[]>(() =>
    generateTestCaseSuite({ code, questionText: item.questionText, language: item.language, seed: 101 })
  );
  const [runningAll, setRunningAll] = useState(false);

  const regenerate = () => {
    const nextSeed = seed + 17;
    setSeed(nextSeed);
    setCases(generateTestCaseSuite({ code, questionText: item.questionText, language: item.language, seed: nextSeed }));
  };

  const runOne = async (tcId: string, stdin: string) => {
    const res = await onExecuteSingleTest(stdin);
    setCases((prev) =>
      prev.map((c) =>
        c.id === tcId
          ? {
              ...c,
              lastRunResult: {
                ...res,
                passedExpectation: res.exitCode === 0 && !res.stderr,
              },
            }
          : c
      )
    );
  };

  const runAll = async () => {
    setRunningAll(true);
    for (const tc of cases) {
      await runOne(tc.id, tc.stdin);
    }
    setRunningAll(false);
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-blue-600" />
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
            Smart Academic Test Case Suite (Offline Generator)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={regenerate}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-400"
          >
            <RefreshCw className="h-3 w-3" /> Regenerate Suite
          </button>
          <button
            type="button"
            onClick={runAll}
            disabled={runningAll}
            className="inline-flex items-center gap-1 rounded-md bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-2.5 py-1 text-[11px] font-semibold text-white"
          >
            {runningAll ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
            Run All Tests
          </button>
        </div>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {cases.map((tc) => (
          <div
            key={tc.id}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 space-y-2 text-xs flex flex-col justify-between"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-1">
                <span className="font-bold text-slate-900 dark:text-slate-100">{tc.title}</span>
                <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-600 dark:text-slate-300">
                  {tc.category}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{tc.rationale}</p>
              <textarea
                rows={3}
                value={tc.stdin}
                onChange={(e) => {
                  const val = e.target.value;
                  setCases((prev) => prev.map((x) => (x.id === tc.id ? { ...x, stdin: val } : x)));
                }}
                className="w-full rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-1.5 font-mono text-[11px] text-slate-900 dark:text-slate-100"
              />
              {tc.lastRunResult && (
                <div
                  className={`rounded border p-1.5 font-mono text-[10px] whitespace-pre-wrap max-h-20 overflow-auto ${
                    tc.lastRunResult.passedExpectation
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                      : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
                  }`}
                >
                  {tc.lastRunResult.stderr || tc.lastRunResult.stdout || `(exit ${tc.lastRunResult.exitCode})`}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => onUseStdin(tc.stdin, false)}
                className="flex-1 rounded border border-slate-200 dark:border-slate-700 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
              >
                Use Input
              </button>
              <button
                type="button"
                onClick={() => {
                  onUseStdin(tc.stdin, true);
                  void runOne(tc.id, tc.stdin);
                }}
                className="flex-1 rounded bg-emerald-600 hover:bg-emerald-700 py-1 text-[11px] font-semibold text-white"
              >
                Run Test
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// 4. Random Input Generator Panel (Number + String Modes)
// ============================================================================
interface RandomInputGeneratorPanelProps {
  onApplyInput: (text: string, mode: 'replace' | 'append') => void;
}

export const RandomInputGeneratorPanel: React.FC<RandomInputGeneratorPanelProps> = ({
  onApplyInput,
}) => {
  const [tab, setTab] = useState<'number' | 'string'>('number');
  const [numSpec, setNumSpec] = useState<NumberRandomSpec>({
    count: 6,
    numberKind: 'integer',
    decimalPlaces: 2,
    min: 1,
    max: 100,
    parity: 'any',
    primality: 'any',
    power: 'any',
    divisibleBy: null,
    commonDivisorOf: '',
    customCondition: '',
  });
  const [strSpec, setStrSpec] = useState<StringRandomSpec>({
    mode: 'words',
    count: 5,
    specifiedValues: 'MADAM\nRADAR\nLEVEL\nCOMPUTER',
    wordPool: '',
    minWords: 1,
    maxWords: 3,
    separator: ' ',
    caseMode: 'upper',
    charPool: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    minLength: 4,
    maxLength: 8,
  });
  const [preview, setPreview] = useState('');
  const [warn, setWarn] = useState('');

  const handleGenerate = () => {
    try {
      setWarn('');
      if (tab === 'number') {
        const vals = generateRandomNumbers(numSpec);
        setPreview(vals.join('\n'));
      } else {
        const vals = generateRandomStrings(strSpec);
        setPreview(vals.join('\n'));
      }
    } catch (err) {
      setPreview('');
      setWarn(err instanceof Error ? err.message : 'Could not satisfy constraints.');
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
          <Shuffle className="h-4 w-4 text-blue-600" /> Random Input Generator
        </span>
        <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-0.5">
          <button
            type="button"
            onClick={() => setTab('number')}
            className={`rounded-md px-2.5 py-1 font-semibold ${
              tab === 'number' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Numbers
          </button>
          <button
            type="button"
            onClick={() => setTab('string')}
            className={`rounded-md px-2.5 py-1 font-semibold ${
              tab === 'string' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Strings / Words
          </button>
        </div>
      </div>

      {tab === 'number' ? (
        <div className="grid gap-2 sm:grid-cols-4">
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">Count</span>
            <input
              type="number"
              min={1}
              max={100}
              value={numSpec.count}
              onChange={(e) => setNumSpec({ ...numSpec, count: Number(e.target.value) || 1 })}
              className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">Min</span>
            <input
              type="number"
              value={numSpec.min}
              onChange={(e) => setNumSpec({ ...numSpec, min: Number(e.target.value) })}
              className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">Max</span>
            <input
              type="number"
              value={numSpec.max}
              onChange={(e) => setNumSpec({ ...numSpec, max: Number(e.target.value) })}
              className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">Kind / Parity</span>
            <select
              value={`${numSpec.numberKind}:${numSpec.parity}`}
              onChange={(e) => {
                const [nk, pr] = e.target.value.split(':') as ['integer' | 'decimal', 'any' | 'even' | 'odd'];
                setNumSpec({ ...numSpec, numberKind: nk, parity: pr });
              }}
              className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1"
            >
              <option value="integer:any">Integer (Any)</option>
              <option value="integer:even">Integer (Even)</option>
              <option value="integer:odd">Integer (Odd)</option>
              <option value="decimal:any">Decimal (2 dp)</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">Primality</span>
            <select
              value={numSpec.primality}
              onChange={(e) => setNumSpec({ ...numSpec, primality: e.target.value as NumberRandomSpec['primality'] })}
              className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1"
            >
              <option value="any">Any</option>
              <option value="prime">Prime only</option>
              <option value="composite">Composite only</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">Power</span>
            <select
              value={numSpec.power}
              onChange={(e) => setNumSpec({ ...numSpec, power: e.target.value as NumberRandomSpec['power'] })}
              className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1"
            >
              <option value="any">Any</option>
              <option value="square">Perfect Square</option>
              <option value="cube">Perfect Cube</option>
            </select>
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
              Custom Condition (safe expr, e.g. x % 5 == 0 &amp;&amp; x &gt; 20)
            </span>
            <input
              type="text"
              value={numSpec.customCondition}
              onChange={(e) => setNumSpec({ ...numSpec, customCondition: e.target.value })}
              placeholder="e.g. x % 3 == 0 && x != 9"
              className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono"
            />
          </label>
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-4">
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">Mode</span>
            <select
              value={strSpec.mode}
              onChange={(e) => setStrSpec({ ...strSpec, mode: e.target.value as StringRandomSpec['mode'] })}
              className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1"
            >
              <option value="words">Random Academic Words</option>
              <option value="chars">Random Character Strings</option>
              <option value="specify">Pick From Custom List</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">Lines / Count</span>
            <input
              type="number"
              min={1}
              max={60}
              value={strSpec.count}
              onChange={(e) => setStrSpec({ ...strSpec, count: Number(e.target.value) || 1 })}
              className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">Case</span>
            <select
              value={strSpec.caseMode}
              onChange={(e) => setStrSpec({ ...strSpec, caseMode: e.target.value as StringRandomSpec['caseMode'] })}
              className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1"
            >
              <option value="upper">UPPERCASE</option>
              <option value="lower">lowercase</option>
              <option value="title">Title Case</option>
              <option value="as-is">As-Is</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
              {strSpec.mode === 'specify' ? 'Comma / Line Values' : 'Separator'}
            </span>
            <input
              type="text"
              value={strSpec.mode === 'specify' ? strSpec.specifiedValues : strSpec.separator}
              onChange={(e) =>
                setStrSpec(
                  strSpec.mode === 'specify'
                    ? { ...strSpec, specifiedValues: e.target.value }
                    : { ...strSpec, separator: e.target.value }
                )
              }
              className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono"
            />
          </label>
        </div>
      )}

      {warn && <p className="text-[11px] text-amber-700 dark:text-amber-300">{warn}</p>}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleGenerate}
          className="rounded-lg bg-slate-900 dark:bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
        >
          Generate Preview
        </button>
        {preview && (
          <>
            <button
              type="button"
              onClick={() => onApplyInput(preview, 'replace')}
              className="rounded-lg border border-blue-600 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-cyan-300 hover:bg-blue-50"
            >
              Replace Sample Input
            </button>
            <button
              type="button"
              onClick={() => onApplyInput(preview, 'append')}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Append to Input
            </button>
          </>
        )}
      </div>

      {preview && (
        <pre className="max-h-28 overflow-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-2 font-mono text-[11px] text-slate-800 dark:text-slate-200">
          {preview}
        </pre>
      )}
    </div>
  );
};

// ============================================================================
// 5. Share, Save, Print & Device Storage View (Matching Screenshot 8)
// ============================================================================
export type ShareExportTab = 'save' | 'share' | 'print' | 'device';

interface ShareExportViewProps {
  workspace: PDMWorkspace;
  allWorkspaces: PDMWorkspace[];
  printSpecs: PrintExportSpecs;
  creatorName?: string;
  activeTab?: ShareExportTab;
  onChangeTab?: (tab: ShareExportTab) => void;
  onRenameWorkspace?: (name: string) => void;
  onSelectWorkspace?: (wsId: string) => void;
  onChangePrintSpecs: (next: PrintExportSpecs) => void;
  onImportWorkspaces: (list: PDMWorkspace[]) => void;
  onSaveToLocalStorage?: () => void;
}

export const ShareExportView: React.FC<ShareExportViewProps> = ({
  workspace,
  allWorkspaces,
  printSpecs,
  creatorName = 'Student',
  activeTab = 'save',
  onChangeTab,
  onRenameWorkspace,
  onSelectWorkspace,
  onChangePrintSpecs,
  onImportWorkspaces,
  onSaveToLocalStorage,
}) => {
  const [localTab, setLocalTab] = useState<ShareExportTab>(activeTab);
  const [specsExpanded, setSpecsExpanded] = useState(true);
  const [busyMsg, setBusyMsg] = useState<string>('');
  const [shareLink, setShareLink] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setLocalTab(activeTab);
  }, [activeTab]);

  const setTab = (next: ShareExportTab) => {
    setLocalTab(next);
    onChangeTab?.(next);
  };

  const toggleSpec = (key: keyof Omit<PrintExportSpecs, 'excludedItemIds'>) => {
    onChangePrintSpecs({ ...printSpecs, [key]: !printSpecs[key] });
  };

  const toggleExcludeItem = (id: string) => {
    const exists = printSpecs.excludedItemIds.includes(id);
    onChangePrintSpecs({
      ...printSpecs,
      excludedItemIds: exists
        ? printSpecs.excludedItemIds.filter((x) => x !== id)
        : [...printSpecs.excludedItemIds, id],
    });
  };

  const includedCount = workspace.items.length - printSpecs.excludedItemIds.filter((id) =>
    workspace.items.some((it) => it.id === id)
  ).length;

  const buildPdfDoc = (): jsPDF => {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 42;
    const contentW = pageW - margin * 2;
    let y = margin;

    const ensureSpace = (needed = 22) => {
      if (y + needed > pageH - margin) {
        doc.addPage();
        y = margin;
      }
    };

    const writeWrapped = (
      text: string,
      fontSize = 10,
      fontStyle: 'normal' | 'bold' = 'normal',
      mono = false
    ) => {
      doc.setFont(mono ? 'courier' : 'helvetica', fontStyle);
      doc.setFontSize(fontSize);
      const lines = doc.splitTextToSize(text || '', contentW) as string[];
      for (const ln of lines) {
        ensureSpace(fontSize + 4);
        doc.text(ln, margin, y);
        y += fontSize + 4;
      }
    };

    writeWrapped(`${workspace.name} — Practical Record`, 16, 'bold');
    writeWrapped(`Generated by ASAN Computer Virtual Lab (v1.12) · ${new Date().toLocaleString()}`, 9, 'normal');
    y += 10;

    const includedItems = workspace.items.filter((i) => !printSpecs.excludedItemIds.includes(i.id));

    if (printSpecs.includeProgressIndex) {
      writeWrapped('INDEX SUMMARY', 12, 'bold');
      includedItems.forEach((it) => {
        writeWrapped(
          `#${it.slNo} [${it.language.toUpperCase()}] ${it.classes.map((c) => c.name).join(', ')} — ${STATUS_COLUMNS.filter((s) => it.statuses[s.key] === 'DONE').length}/${STATUS_COLUMNS.length} DONE`,
          9
        );
      });
      y += 10;
    }

    includedItems.forEach((it, idx) => {
      if (idx > 0) {
        doc.addPage();
        y = margin;
      }
      writeWrapped(
        `Practical #${it.slNo}: ${it.classes.map((c) => c.name).join(', ')} (${it.language.toUpperCase()})`,
        13,
        'bold'
      );
      y += 4;

      if (printSpecs.includeQuestionText && it.questionText) {
        writeWrapped('01. Question:', 11, 'bold');
        writeWrapped(it.questionText, 10);
        y += 6;
      }

      if (printSpecs.includeAlgorithm) {
        const algoTxt =
          it.algorithmMode === 'separate'
            ? it.classes.map((c) => `[${c.name}]\n${it.algorithmsByClass[c.id] || ''}`).join('\n\n')
            : it.sharedAlgorithm;
        if (algoTxt.trim()) {
          writeWrapped('02. Algorithm:', 11, 'bold');
          writeWrapped(algoTxt, 9);
          y += 6;
        }
      }

      if (printSpecs.includeProgram) {
        writeWrapped('03. Source Program:', 11, 'bold');
        it.classes.forEach((cls) => {
          if (it.classes.length > 1) writeWrapped(`Class: ${cls.name}`, 10, 'bold');
          writeWrapped(it.programsByClass[cls.id] || '', 8.5, 'normal', true);
          y += 4;
        });
      }

      if (printSpecs.includeVdt) {
        writeWrapped('04. Variable Description Table (VDT):', 11, 'bold');
        it.classes.forEach((cls) => {
          const rows = it.vdtByClass[cls.id] || [];
          if (rows.length > 0) {
            if (it.classes.length > 1) writeWrapped(`VDT — ${cls.name}:`, 9.5, 'bold');
            rows.forEach((r) => {
              writeWrapped(`• ${r.name} (${r.dataType} | ${r.scope}): ${r.description}`, 9, 'normal', true);
            });
          }
        });
        y += 6;
      }

      if (printSpecs.includeOutputExecuted && it.executedOutput) {
        writeWrapped(`05. Executed Console Output (${it.executedOutput.format}):`, 11, 'bold');
        const txt = (it.executedOutput.segments || []).map((s) => s.text).join('') || it.executedOutput.stdout;
        writeWrapped(txt, 8.5, 'normal', true);
        y += 6;
      }

      if (printSpecs.includeOutputManual && it.outputText.trim()) {
        writeWrapped('Manual Output Notes:', 10, 'bold');
        writeWrapped(it.outputText, 9, 'normal', true);
        y += 6;
      }

      if (printSpecs.includeComments && it.commentsText.trim()) {
        writeWrapped('06. Program Comments:', 11, 'bold');
        writeWrapped(it.commentsText, 9.5);
      }
    });

    return doc;
  };

  const handleDownloadPdf = () => {
    setBusyMsg('Building Practical Record PDF...');
    try {
      const doc = buildPdfDoc();
      doc.save(`${workspace.name.replace(/[^A-Za-z0-9_-]+/g, '_')}.pdf`);
      setBusyMsg('PDF downloaded.');
    } catch (err) {
      setBusyMsg(err instanceof Error ? err.message : 'PDF export failed.');
    }
  };

  const handleSharePdf = async () => {
    setBusyMsg('Preparing shareable PDF...');
    try {
      const doc = buildPdfDoc();
      const blob = doc.output('blob');
      const fileName = `${workspace.name.replace(/[^A-Za-z0-9_-]+/g, '_')}.pdf`;
      const file = new File([blob], fileName, { type: 'application/pdf' });

      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: workspace.name,
          text: `${workspace.name} — ASAN Computer Virtual Lab PDF`,
          files: [file],
        });
        setBusyMsg('Shared via system share sheet.');
        return;
      }

      const dataUri = doc.output('datauristring');
      const data = await apiFetch<{ shareUrl: string }>('/api/share-pdf', {
        method: 'POST',
        body: JSON.stringify({ pdfBase64: dataUri, filename: fileName }),
      });
      const absolute = `${window.location.origin}${data.shareUrl}`;
      setShareLink(absolute);
      setBusyMsg('Shareable 24-hour inline PDF link created.');
    } catch (err) {
      setBusyMsg(err instanceof Error ? err.message : 'Share failed.');
    }
  };

  const handleExportPngZip = async () => {
    setBusyMsg('Rendering PNG sheets bundle...');
    try {
      const zip = new JSZip();
      const includedItems = workspace.items.filter((i) => !printSpecs.excludedItemIds.includes(i.id));
      for (const it of includedItems) {
        const canvas = document.createElement('canvas');
        canvas.width = 1240;
        canvas.height = 1754;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText(`Practical #${it.slNo}: ${it.classes.map((c) => c.name).join(', ')} (${it.language.toUpperCase()})`, 60, 76);

        let cy = 130;
        const drawBlock = (heading: string, content: string, mono = false) => {
          if (!content.trim() || cy > 1660) return;
          ctx.fillStyle = '#1e3a8a';
          ctx.font = 'bold 18px sans-serif';
          ctx.fillText(heading, 60, cy);
          cy += 28;
          ctx.fillStyle = '#1e293b';
          ctx.font = mono ? '14px monospace' : '16px sans-serif';
          for (const rawLine of content.split('\n').slice(0, 42)) {
            if (cy > 1680) break;
            ctx.fillText(rawLine.slice(0, 110), 68, cy);
            cy += 21;
          }
          cy += 18;
        };

        if (printSpecs.includeQuestionText) drawBlock('01 Question', it.questionText);
        if (printSpecs.includeProgram) {
          drawBlock('02 Source Code', it.classes.map((c) => it.programsByClass[c.id] || '').join('\n\n'), true);
        }
        if (printSpecs.includeOutputExecuted && it.executedOutput) {
          drawBlock('03 Executed Output', (it.executedOutput.segments || []).map((s) => s.text).join('') || it.executedOutput.stdout, true);
        }

        const dataUrl = canvas.toDataURL('image/png');
        const b64 = dataUrl.split(',')[1];
        zip.file(`Q${it.slNo}_${it.classes[0]?.name || 'Program'}.png`, b64, { base64: true });
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${workspace.name.replace(/[^A-Za-z0-9_-]+/g, '_')}_PNG_Sheets.zip`;
      a.click();
      URL.revokeObjectURL(url);
      setBusyMsg('PNG ZIP bundle downloaded.');
    } catch (err) {
      setBusyMsg(err instanceof Error ? err.message : 'PNG ZIP export failed.');
    }
  };

  const handleDownloadXmlBackup = () => {
    const xml = exportWorkspacesXml(allWorkspaces);
    const blob = new Blob([xml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `asan-pdm-backup-v1.12.xml`;
    a.click();
    URL.revokeObjectURL(url);
    setBusyMsg('Exported full XML backup.');
  };

  const handleDownloadJsonBackup = () => {
    const blob = new Blob([JSON.stringify(allWorkspaces, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `asan-pdm-backup-v1.12.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBusyMsg('Exported full JSON backup.');
  };

  const handleSaveFormatToLocal = (fmtLabel: string) => {
    onSaveToLocalStorage?.();
    setBusyMsg(`Saved ${fmtLabel} snapshot & workspace to device localStorage.`);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = importWorkspacesFromText(String(reader.result || ''));
        onImportWorkspaces(imported);
        setBusyMsg(`Restored ${imported.length} workspace(s) from ${file.name}.`);
      } catch (err) {
        setBusyMsg(err instanceof Error ? err.message : 'Failed to parse backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const updatedLabel = workspace.updatedAt
    ? new Date(workspace.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : 'Just now';

  return (
    <div className="space-y-4">
      {/* Top Sub-Tabs matching Screenshot 8 */}
      <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5 text-xs">
        {(
          [
            ['save', 'Save'],
            ['share', 'Share'],
            ['print', 'Print'],
            ['device', 'Device Storage'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-md px-3.5 py-1.5 font-semibold transition ${
              localTab === id
                ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Active Workspace Title Card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex-1 min-w-[220px] space-y-1.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Active Workspace Title
          </div>
          <input
            type="text"
            value={workspace.name}
            onChange={(e) => onRenameWorkspace?.(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div className="text-right text-[11px] text-slate-500 dark:text-slate-400">
          <div>
            Creator: <span className="font-semibold text-blue-600 dark:text-cyan-400">{creatorName}</span>
          </div>
          <div className="mt-0.5 font-mono tabular-nums">
            {workspace.items.length} entries · Updated {updatedLabel}
          </div>
        </div>
      </div>

      {/* Collapsible Print & Export File Specifications Card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
            <Sliders className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
            <span>Print &amp; Export File Specifications</span>
            <span className="font-mono font-normal text-slate-500 dark:text-slate-400 tabular-nums">
              ({includedCount}/{workspace.items.length} questions)
            </span>
          </div>
          <div className="flex items-center gap-3 text-[11px]">
            <button
              type="button"
              onClick={() => onChangePrintSpecs({ ...DEFAULT_PRINT_EXPORT_SPECS })}
              className="inline-flex items-center gap-1 font-medium text-blue-600 dark:text-cyan-400 hover:underline"
            >
              <RefreshCw className="h-3 w-3" /> Reset Defaults
            </button>
            <button
              type="button"
              onClick={() => setSpecsExpanded((v) => !v)}
              className="font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            >
              {specsExpanded ? 'Collapse' : 'Expand'}
            </button>
          </div>
        </div>

        {specsExpanded && (
          <>
            <div className="grid gap-3 md:grid-cols-2">
              {/* Left: Output Types */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="bg-slate-100 dark:bg-slate-800/80 px-3.5 py-2.5 space-y-0.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Output Types (select one or more)
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Independently include or exclude Executed IDE Output Window, manual console output, or screenshots.
                  </div>
                </div>
                <div className="bg-slate-50/40 dark:bg-slate-950/50 p-3 space-y-2 text-xs">
                  {(
                    [
                      ['includeOutputExecuted', 'Executed IDE Output Window (BlueJ / Eclipse / VS Code / IDLE / QB64)'],
                      ['includeOutputManual', 'Manual Observed Console Output & Sample Input'],
                      ['includeOutputScreenshots', 'Uploaded / Pasted Output Screenshots'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center gap-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 cursor-pointer text-[11px] font-medium text-slate-800 dark:text-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={printSpecs[key]}
                        onChange={() => toggleSpec(key)}
                        className="rounded text-blue-600"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Right: Document Sections */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="bg-slate-100 dark:bg-slate-800/80 px-3.5 py-2.5 space-y-0.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Document Sections
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Include or omit any section across PDF, Print, ZIP of Images, XML, and JSON.
                  </div>
                </div>
                <div className="bg-slate-50/40 dark:bg-slate-950/50 p-3 grid grid-cols-2 gap-2 text-xs">
                  {(
                    [
                      ['includeProgressIndex', 'Progress Index'],
                      ['includeQuestionImages', 'Question Images'],
                      ['includeQuestionText', 'Question Text'],
                      ['includeProgram', 'Program Code'],
                      ['includeAlgorithm', 'Algorithm'],
                      ['includeFlowchart', 'Flowchart'],
                      ['includeVdt', 'VDT Table'],
                      ['includeComments', 'Comments'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-2 cursor-pointer text-[11px] font-medium text-slate-800 dark:text-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={printSpecs[key]}
                        onChange={() => toggleSpec(key)}
                        className="rounded text-blue-600"
                      />
                      <span className="truncate">{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Questions Included */}
            <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Questions Included ({includedCount} of {workspace.items.length})
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onChangePrintSpecs({ ...printSpecs, excludedItemIds: [] })}
                    className="font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangePrintSpecs({
                        ...printSpecs,
                        excludedItemIds: workspace.items.map((it) => it.id),
                      })
                    }
                    className="font-semibold text-slate-500 dark:text-slate-400 hover:underline"
                  >
                    Select None
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {workspace.items.map((it) => {
                  const included = !printSpecs.excludedItemIds.includes(it.id);
                  const ext = langExt(it.language);
                  const label = `Q${it.slNo}. ${it.classes.map((c) => `${c.name}${ext}`).join(' -> ')} (${ext})`;
                  return (
                    <label
                      key={it.id}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-mono cursor-pointer transition ${
                        included
                          ? 'border-blue-500/60 bg-blue-50 text-blue-800 dark:bg-blue-950/45 dark:text-blue-200'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={included}
                        onChange={() => toggleExcludeItem(it.id)}
                        className="rounded text-blue-600"
                      />
                      <span>{label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Tab Content */}
      {localTab === 'save' && (
        <div className="space-y-3">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Save Export Files
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Download your active Computer Lab workspace directly to disk as PDF, a ZIP archive of PNG page images, XML, or JSON — or store any format in device localStorage.
            </p>
          </div>

          {(
            [
              {
                title: 'PDF Document',
                ext: '.pdf',
                desc: 'Formatted document with Progress Tracker, imported Question/Output images, Source Code, Algorithm, Flowchart, and grouped VDT.',
                btnLabel: 'Save as PDF',
                onDownload: handleDownloadPdf,
              },
              {
                title: 'ZIP of Images',
                ext: '.zip',
                desc: 'Archive containing imported Question & Output images, SVG/PNG flowchart, and high-resolution plates for every section.',
                btnLabel: 'Save as ZIP of Images',
                onDownload: () => void handleExportPngZip(),
              },
              {
                title: 'XML File',
                ext: '.xml',
                desc: 'Structured XML markup encoding workspace metadata, tracker rows, blocks, source code, grouped VDTs, and media.',
                btnLabel: 'Save as XML',
                onDownload: handleDownloadXmlBackup,
              },
              {
                title: 'JSON File',
                ext: '.json',
                desc: 'Complete portable JSON schema representation of the workspace for backups and re-imports.',
                btnLabel: 'Save as JSON',
                onDownload: handleDownloadJsonBackup,
              },
            ] as const
          ).map((row) => (
            <div
              key={row.title}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-0.5 max-w-2xl">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {row.title}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {row.ext}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{row.desc}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={row.onDownload}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <Download className="h-3.5 w-3.5" /> {row.btnLabel}
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveFormatToLocal(row.title)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
                >
                  <HardDrive className="h-3.5 w-3.5" /> Save to localStorage
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {localTab === 'share' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Share Practical Record PDF &amp; Restore Backup
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Generate a temporary 24-hour inline PDF link or restore exported XML/JSON files.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSharePdf()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white"
              >
                <Share2 className="h-3.5 w-3.5" /> Create Shareable PDF Link
              </button>
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 cursor-pointer">
                <Upload className="h-3.5 w-3.5" /> Restore XML / JSON Backup
                <input
                  type="file"
                  accept=".xml,.json"
                  onChange={handleImportFile}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {shareLink && (
            <div className="rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 space-y-2 text-xs">
              <div className="font-semibold text-emerald-900 dark:text-emerald-200">
                24-Hour Inline Shareable PDF Link Ready:
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareLink}
                  className="flex-1 rounded border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 px-2.5 py-1 font-mono text-[11px]"
                />
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(shareLink).catch(() => {});
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 1500);
                  }}
                  className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                >
                  {copiedLink ? <CheckCircle2 className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
                  {copiedLink ? 'Copied' : 'Copy'}
                </button>
                <a
                  href={shareLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded border border-emerald-600 px-2.5 py-1 font-semibold text-emerald-800 dark:text-emerald-200"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Open
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {localTab === 'print' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Print Practical Record Sheet
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Builds and saves your clean A4 Practical Record PDF honoring your checked sections ({includedCount} practicals included).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-bold text-white"
            >
              <Printer className="h-4 w-4" /> Generate Printable PDF
            </button>
          </div>
        </div>
      )}

      {localTab === 'device' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Device Storage ({allWorkspaces.length} saved workspace{allWorkspaces.length === 1 ? '' : 's'})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Workspaces are automatically persisted to your browser&apos;s device localStorage.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleSaveFormatToLocal('Workspace')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <HardDrive className="h-3.5 w-3.5" /> Sync All Now
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
            {allWorkspaces.map((ws) => (
              <div
                key={ws.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {ws.name}
                    {ws.id === workspace.id && (
                      <span className="ml-2 rounded bg-emerald-100 dark:bg-emerald-950/60 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        ACTIVE
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {ws.items.length} practicals · Last updated {new Date(ws.updatedAt).toLocaleString()}
                  </div>
                </div>
                {ws.id !== workspace.id && onSelectWorkspace && (
                  <button
                    type="button"
                    onClick={() => onSelectWorkspace(ws.id)}
                    className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-blue-600 dark:text-cyan-400 hover:border-blue-500"
                  >
                    Switch Active
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {busyMsg && (
        <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-3 py-2 text-xs text-blue-800 dark:text-blue-200">
          {busyMsg}
        </div>
      )}
    </div>
  );
};
