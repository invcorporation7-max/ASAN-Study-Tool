import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Eraser,
  FileSpreadsheet,
  GraduationCap,
  Grid3X3,
  Highlighter,
  Lock,
  PenTool,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Timer as TimerIcon,
  Trash2,
  Undo2,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ContributorChemPractical,
  ContributorComputerLabProblem,
  ContributorPhysicsExperiment,
  ContributorPracticePrompt,
  PhysicsApparatusTarget,
  PhysicsExpectedReading,
} from '../lib/contributorModules';
import { setGlobalExamLock } from '../lib/examLock';
import { FloatingToolWindow, formatCountdownReadout } from './WorkspaceUtilityTools';

export type LabMode = 'learning' | 'practice' | 'exam';

export interface LabExamQuestion {
  id: string;
  title: string;
  marks: number;
  aim: string;
  steps: string[];
  kind?: string;
  apparatusId?: PhysicsApparatusTarget;
  specimenValue?: number;
  zeroErrorMm?: number;
  concordantTitreMl?: number;
  expectedSaltId?: string;
  expectedRadicals?: string;
  expectedReadings: PhysicsExpectedReading[];
  computerProblem?: ContributorComputerLabProblem;
}

export interface ObservationTableData {
  id: string;
  title: string;
  headers: string[];
  rows: string[][];
}

export interface ExamEvaluationResult {
  totalMarks: number;
  maxMarks: number;
  concordancePenalty: number;
  hasConsecutiveConcordant: boolean;
  keyBreakdown: {
    questionTitle: string;
    label: string;
    expected: number;
    unit: string;
    matchedActual: number | null;
    passed: boolean;
    awarded: number;
    max: number;
  }[];
  notes: string[];
}

export function scaleQuestionsToFullMarks(
  questions: LabExamQuestion[],
  fullMarks: number
): LabExamQuestion[] {
  if (questions.length === 0) return [];
  const safeTarget = Math.max(1, Math.round(fullMarks));
  const rawSum = questions.reduce((acc, q) => acc + Math.max(1, q.marks || 1), 0);
  const scaled = questions.map((q) => ({
    ...q,
    marks: Math.max(1, Math.round(((q.marks || 1) / rawSum) * safeTarget)),
  }));
  let diff = safeTarget - scaled.reduce((acc, q) => acc + q.marks, 0);
  let idx = scaled.length - 1;
  while (diff !== 0 && scaled.length > 0) {
    if (diff > 0) {
      scaled[idx].marks += 1;
      diff -= 1;
    } else if (scaled[idx].marks > 1) {
      scaled[idx].marks -= 1;
      diff += 1;
    } else {
      const candidate = scaled.findIndex((item) => item.marks > 1);
      if (candidate < 0) break;
      scaled[candidate].marks -= 1;
      diff += 1;
    }
    idx = (idx - 1 + scaled.length) % scaled.length;
  }
  return scaled;
}

export function evaluateExamAnswerBooklet(
  questions: LabExamQuestion[],
  tables: ObservationTableData[],
  reportedValues: Record<string, string>,
  isChemistryWithTitration: boolean
): ExamEvaluationResult {
  const numericValuesPool: number[] = [];
  for (const val of Object.values(reportedValues)) {
    const num = Number(String(val || '').replace(/[^0-9.\-+]/g, ''));
    if (String(val || '').trim() !== '' && Number.isFinite(num)) {
      numericValuesPool.push(num);
    }
  }
  for (const tbl of tables) {
    for (const row of tbl.rows) {
      for (const cell of row) {
        const cleaned = String(cell || '').trim();
        if (!cleaned) continue;
        const num = Number(cleaned.replace(/[^0-9.\-+]/g, ''));
        if (Number.isFinite(num)) numericValuesPool.push(num);
      }
    }
  }

  // Titration consecutive concordance check:
  // Any two consecutive titre values in a titration/burette table must be identical (within 0.01 mL), otherwise -1 mark.
  let hasConsecutiveConcordant = true;
  let concordancePenalty = 0;
  if (isChemistryWithTitration) {
    hasConsecutiveConcordant = false;
    for (const tbl of tables) {
      const titreColIdx = tbl.headers.findIndex((h) =>
        /titre|vol|used|diff|reading/i.test(h)
      );
      const colToInspect = titreColIdx >= 0 ? titreColIdx : Math.max(0, tbl.headers.length - 1);
      const colNums = tbl.rows
        .map((r) => {
          const raw = String(r[colToInspect] || '').trim();
          if (!raw) return NaN;
          return Number(raw.replace(/[^0-9.\-+]/g, ''));
        })
        .filter((n) => Number.isFinite(n) && n > 0);
      for (let i = 0; i < colNums.length - 1; i += 1) {
        if (Math.abs(colNums[i] - colNums[i + 1]) <= 0.015) {
          hasConsecutiveConcordant = true;
          break;
        }
      }
      if (hasConsecutiveConcordant) break;
    }
    if (!hasConsecutiveConcordant) {
      concordancePenalty = 1;
    }
  }

  const keyBreakdown: ExamEvaluationResult['keyBreakdown'] = [];
  let maxMarks = 0;
  let earned = 0;

  for (const q of questions) {
    maxMarks += q.marks;
    const keys = q.expectedReadings || [];
    if (keys.length === 0) {
      // Qualitative/non-numeric question checked via reported notes/table completeness
      const hasEntries =
        tables.some((t) => t.rows.some((r) => r.some((c) => c.trim().length > 0))) ||
        Object.values(reportedValues).some((v) => v.trim().length > 0);
      const pts = hasEntries ? q.marks : 0;
      earned += pts;
      keyBreakdown.push({
        questionTitle: q.title,
        label: q.expectedRadicals ? `Expected: ${q.expectedRadicals}` : 'Observation Record',
        expected: q.marks,
        unit: 'pts',
        matchedActual: pts,
        passed: hasEntries,
        awarded: pts,
        max: q.marks,
      });
      continue;
    }

    const perKeyMax = q.marks / keys.length;
    keys.forEach((k, idx) => {
      const explicitRaw = reportedValues[`${q.id}::${idx}`];
      let matchedActual: number | null = null;
      let passed = false;

      if (explicitRaw !== undefined && explicitRaw.trim() !== '') {
        const num = Number(explicitRaw.replace(/[^0-9.\-+]/g, ''));
        if (Number.isFinite(num)) {
          matchedActual = num;
          const tol = Math.abs(k.value) * 0.02 + 1e-6;
          if (Math.abs(num - k.value) <= tol) {
            passed = true;
          }
        }
      }

      if (!passed) {
        const tol = Math.abs(k.value) * 0.02 + 1e-6;
        const found = numericValuesPool.find((val) => Math.abs(val - k.value) <= tol);
        if (found !== undefined) {
          matchedActual = found;
          passed = true;
        }
      }

      const awarded = passed ? Number(perKeyMax.toFixed(2)) : 0;
      earned += awarded;
      keyBreakdown.push({
        questionTitle: q.title,
        label: k.label,
        expected: k.value,
        unit: k.unit,
        matchedActual,
        passed,
        awarded,
        max: Number(perKeyMax.toFixed(2)),
      });
    });
  }

  const finalMarks = Math.max(0, Number((earned - concordancePenalty).toFixed(2)));
  const notes: string[] = [];
  notes.push('±2% numerical error tolerance applied across all Answer Key values.');
  if (isChemistryWithTitration) {
    notes.push(
      hasConsecutiveConcordant
        ? 'Titration concordance verified: two consecutive titre readings match.'
        : 'Titration penalty (-1 mark): no two consecutive titre readings are identical.'
    );
  }

  return {
    totalMarks: finalMarks,
    maxMarks,
    concordancePenalty,
    hasConsecutiveConcordant,
    keyBreakdown,
    notes,
  };
}

/* -------------------------------------------------------------------------- */
/* 1. Lab Mode Switcher Bar (Learning / Practice / Exam)                      */
/* -------------------------------------------------------------------------- */

interface LabModeSwitcherBarProps {
  mode: LabMode;
  onSelectMode: (next: LabMode) => void;
  examActive?: boolean;
  accent?: 'amber' | 'cyan' | 'violet';
}

export const LabModeSwitcherBar: React.FC<LabModeSwitcherBarProps> = ({
  mode,
  onSelectMode,
  examActive = false,
}) => {
  const items: { id: LabMode; label: string; desc: string; icon: React.ReactNode }[] = [
    {
      id: 'learning',
      label: 'Learning Mode',
      desc: 'Shows coinciding marks, hints & auto-tools',
      icon: <BookOpen className="h-3.5 w-3.5" />,
    },
    {
      id: 'practice',
      label: 'Practice Mode',
      desc: 'Contributor objective prompts & drills',
      icon: <Sparkles className="h-3.5 w-3.5" />,
    },
    {
      id: 'exam',
      label: 'Exam Mode',
      desc: 'Timed ASAN practical paper + Answer Booklet',
      icon: <GraduationCap className="h-3.5 w-3.5" />,
    },
  ];

  return (
    <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/90 dark:bg-slate-800/80 p-1">
      {items.map((item) => {
        const active = mode === item.id;
        return (
          <button
            key={item.id}
            type="button"
            title={item.desc}
            onClick={() => onSelectMode(item.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
              active
                ? item.id === 'exam'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : item.id === 'practice'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-slate-900 dark:bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.id === 'exam' && examActive && (
              <Lock className="h-3 w-3 opacity-90" />
            )}
          </button>
        );
      })}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Full Marks Prompt Modal (Triggered on clicking Exam Mode)               */
/* -------------------------------------------------------------------------- */

interface FullMarksSetupModalProps {
  open: boolean;
  labTitle: string;
  defaultMarks: number;
  defaultDurationMin?: number;
  onConfirm: (fullMarks: number, durationMinutes: number) => void;
  onCancel: () => void;
}

export const FullMarksSetupModal: React.FC<FullMarksSetupModalProps> = ({
  open,
  labTitle,
  defaultMarks,
  defaultDurationMin = 180,
  onConfirm,
  onCancel,
}) => {
  const [marks, setMarks] = useState(String(defaultMarks));
  const [durationMin, setDurationMin] = useState(String(defaultDurationMin));

  useEffect(() => {
    if (open) {
      setMarks(String(defaultMarks));
      setDurationMin(String(defaultDurationMin));
    }
  }, [open, defaultMarks, defaultDurationMin]);

  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedMarks = Math.max(5, Math.min(100, Math.round(Number(marks) || defaultMarks)));
    const parsedDur = Math.max(10, Math.min(240, Math.round(Number(durationMin) || defaultDurationMin)));
    onConfirm(parsedMarks, parsedDur);
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {labTitle} · Exam Mode Setup
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configure Full Marks &amp; Examination Duration before paper generation.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Full Marks
            </label>
            <input
              type="number"
              min={5}
              max={100}
              required
              autoFocus
              value={marks}
              onChange={(e) => setMarks(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums focus:border-rose-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Duration (Minutes)
            </label>
            <input
              type="number"
              min={10}
              max={240}
              required
              value={durationMin}
              onChange={(e) => setDurationMin(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums focus:border-rose-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-800 dark:text-amber-200 space-y-1">
          <div className="font-semibold flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            Exam Integrity Rules Active
          </div>
          <p className="text-[11px] leading-relaxed">
            App notifications will be muted, answer highlights &amp; auto-generators locked, and switching tabs/apps triggers a proctoring warning.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-bold text-white"
          >
            Enter Exam Mode
          </button>
        </div>
      </form>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Physics 6x10 All-Black Set Grid Picker                                  */
/* -------------------------------------------------------------------------- */

interface PhysicsSetGridPickerProps {
  selectedSetNumber: number | null;
  onSelectSet: (setNumber: number) => void;
}

export const PhysicsSetGridPicker: React.FC<PhysicsSetGridPickerProps> = ({
  selectedSetNumber,
  onSelectSet,
}) => {
  const cells = useMemo(() => Array.from({ length: 60 }, (_, i) => i + 1), []);

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Grid3X3 className="h-4 w-4 text-rose-600 dark:text-rose-400" />
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Select Blind Practical Set (6 Rows × 10 Columns)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any black slot to draw your paper code (e.g., SET-9) and generate the question paper.
            </p>
          </div>
        </div>
        {selectedSetNumber !== null && (
          <span className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 px-3 py-1 font-mono text-xs font-bold text-rose-700 dark:text-rose-300">
            Drawn Paper: SET-{selectedSetNumber}
          </span>
        )}
      </div>

      <div className="rounded-xl bg-black p-3 border border-neutral-800 shadow-inner">
        <div className="grid grid-cols-10 gap-1.5">
          {cells.map((num) => {
            const isChosen = selectedSetNumber === num;
            return (
              <button
                key={num}
                type="button"
                onClick={() => onSelectSet(num)}
                title={`Draw Blind Paper Slot #${num}`}
                className={`h-10 sm:h-11 rounded-md border transition-all flex items-center justify-center font-mono text-[10px] font-bold ${
                  isChosen
                    ? 'bg-neutral-900 border-amber-400 text-amber-300 ring-1 ring-amber-400/60'
                    : 'bg-black border-neutral-900 text-black hover:border-neutral-600 hover:bg-neutral-950 hover:text-neutral-500'
                }`}
              >
                {isChosen ? `SET-${num}` : '■'}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. ASAN Formal Question Paper Sheet (Modeled on Reference Practical QP)    */
/* -------------------------------------------------------------------------- */

const ROMAN_NUMERALS = [
  'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x',
  'xi', 'xii', 'xiii', 'xiv', 'xv', 'xvi', 'xvii', 'xviii', 'xix', 'xx',
];

interface AsanQuestionPaperCardProps {
  subjectTitle: string;
  classLabel?: string;
  setCode?: string;
  fullMarks: number;
  durationMinutes: number;
  directive: string;
  subDirective?: string;
  questions: LabExamQuestion[];
  selectableChoice?: boolean;
  selectedQuestionId?: string | null;
  onSelectQuestion?: (id: string) => void;
  footerNotes?: string[];
}

export const AsanQuestionPaperCard: React.FC<AsanQuestionPaperCardProps> = ({
  subjectTitle,
  classLabel = 'CLASS XI / XII',
  setCode,
  fullMarks,
  durationMinutes,
  directive,
  subDirective,
  questions,
  selectableChoice = false,
  selectedQuestionId = null,
  onSelectQuestion,
  footerNotes,
}) => {
  const hoursStr =
    durationMinutes % 60 === 0
      ? `${durationMinutes / 60} HOURS`
      : `${Math.floor(durationMinutes / 60)}H ${durationMinutes % 60}M`;

  return (
    <div className="mx-auto max-w-4xl rounded-xl border-2 border-slate-800 dark:border-slate-600 bg-white text-slate-950 p-6 sm:p-8 shadow-md font-serif">
      {/* Header Crest & ASAN Title */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pb-3">
        <img
          src="/icon.svg"
          alt="ASAN Logo"
          className="h-14 w-14 rounded-xl border border-slate-300 bg-slate-950 p-1.5 object-contain shrink-0"
        />
        <div className="text-center space-y-0.5">
          <div className="text-lg sm:text-xl font-extrabold tracking-wide uppercase">
            ASAN ACADEMIC COUNCIL
          </div>
          <div className="text-xs sm:text-sm font-bold tracking-wider uppercase">
            SESSION 2026-27
          </div>
          <div className="text-xs sm:text-sm font-bold tracking-wider uppercase">
            PRACTICAL EXAMINATION
          </div>
        </div>
      </div>

      {/* Double Rule Metadata Header */}
      <div className="border-t-2 border-b-2 border-slate-900 py-2 my-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-wide font-sans">
        <div className="space-y-0.5">
          <div>{classLabel}</div>
          <div>
            SUBJECT: {subjectTitle}
            {setCode ? ` ${setCode}` : ''}
          </div>
        </div>
        <div className="text-right space-y-0.5 tabular-nums">
          <div>FULL MARKS: {fullMarks}</div>
          <div>TIME: {hoursStr}</div>
        </div>
      </div>

      {/* Italic Instructions Section */}
      <div className="border-b border-slate-800 py-2.5 text-center space-y-1 text-[11px] sm:text-xs leading-snug">
        <div className="font-bold italic text-sm">Instructions</div>
        <div className="font-bold uppercase tracking-wide">
          ALL ANSWERS MUST BE WRITTEN IN THE ANSWER BOOKLET PROVIDED SEPARATELY
        </div>
        <div className="italic">
          If squared paper / observation grid is used, it must be attached to the answer booklet.
        </div>
        <div className="italic">
          Marks are given for a clear record of observations actually made, for their suitability and accuracy, and for the use made of them.
        </div>
        <div className="italic">
          Candidates are advised to record their observations as soon as they have been made.
        </div>
        <div className="italic">
          All working, including rough work, should be done on the same sheet as, and adjacent to, the rest of the answer.
        </div>
        <div className="italic">
          The intended marks for questions or parts of questions are given in brackets [ ].
        </div>
      </div>

      {/* Attempt Directive */}
      <div className="py-2.5 text-center space-y-0.5">
        <div className="font-bold italic text-sm">{directive}</div>
        {subDirective && <div className="font-bold italic text-xs text-slate-700">{subDirective}</div>}
      </div>

      {/* Questions */}
      <div className="space-y-5 mt-2">
        {questions.map((q, qIdx) => {
          const isSelected = selectableChoice && selectedQuestionId === q.id;
          return (
            <div
              key={q.id}
              className={`rounded-lg transition-colors ${
                selectableChoice
                  ? isSelected
                    ? 'border-2 border-blue-700 bg-blue-50/60 p-3.5'
                    : 'border border-slate-200 p-3.5 hover:border-slate-400'
                  : 'py-1'
              }`}
            >
              <div className="flex items-start justify-between gap-4 font-sans text-xs sm:text-sm font-bold">
                <div className="flex items-center gap-2">
                  <span>Question {qIdx + 1}: {q.title}</span>
                  {selectableChoice && onSelectQuestion && (
                    <button
                      type="button"
                      onClick={() => onSelectQuestion(q.id)}
                      className={`rounded px-2.5 py-0.5 text-[11px] font-bold transition-colors ${
                        isSelected
                          ? 'bg-blue-700 text-white'
                          : 'bg-slate-900 text-white hover:bg-blue-700'
                      }`}
                    >
                      {isSelected ? 'Selected' : 'Choose This Question'}
                    </button>
                  )}
                </div>
                <span className="shrink-0 font-mono tabular-nums">[{q.marks}]</span>
              </div>

              <p className="mt-1 text-xs sm:text-[13px] font-sans text-slate-800 leading-relaxed whitespace-pre-wrap">
                {q.aim}
              </p>

              {q.steps.length > 0 && (
                <div className="mt-2 space-y-1 pl-2 font-sans text-xs text-slate-800">
                  {q.steps.map((st, sIdx) => (
                    <div key={sIdx} className="flex items-start gap-3">
                      <span className="w-7 shrink-0 font-mono text-[11px] font-semibold text-slate-700">
                        ({ROMAN_NUMERALS[sIdx] || sIdx + 1})
                      </span>
                      <span className="leading-relaxed">{st}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {footerNotes && footerNotes.length > 0 && (
        <div className="mt-6 pt-3 border-t border-slate-300 text-xs font-bold italic space-y-0.5">
          {footerNotes.map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. Answer Booklet Notebook (Whiteboard Canvas + Custom Data Tables + Key)  */
/* -------------------------------------------------------------------------- */

interface AnswerBookletNotebookProps {
  questions: LabExamQuestion[];
  isChemistryWithTitration: boolean;
  onExamGraded?: (result: ExamEvaluationResult) => void;
  defaultTablePreset?: 'titration' | 'physics' | 'computer' | 'general';
}

export const AnswerBookletNotebook: React.FC<AnswerBookletNotebookProps> = ({
  questions,
  isChemistryWithTitration,
  onExamGraded,
  defaultTablePreset = 'general',
}) => {
  const [tables, setTables] = useState<ObservationTableData[]>(() => {
    if (defaultTablePreset === 'titration') {
      return [
        {
          id: 'tbl-titration',
          title: 'Titration Burette Readings Table',
          headers: ['Trial No.', 'Initial Reading (mL)', 'Final Reading (mL)', 'Titre Volume (mL)'],
          rows: [
            ['1', '', '', ''],
            ['2', '', '', ''],
            ['3', '', '', ''],
          ],
        },
        {
          id: 'tbl-salt',
          title: 'Qualitative Analysis / Inference Table',
          headers: ['Experiment / Test', 'Observation', 'Inference'],
          rows: [
            ['Dry Heating / Flame', '', ''],
            ['Wet Confirmatory Test', '', ''],
          ],
        },
      ];
    }
    if (defaultTablePreset === 'physics') {
      return [
        {
          id: 'tbl-obs-1',
          title: 'Observation & Measurement Table',
          headers: ['Trial', 'MSR / PSR', 'VSD / CSR', 'Observed Reading', 'Corrected Reading'],
          rows: [
            ['1', '', '', '', ''],
            ['2', '', '', '', ''],
            ['3', '', '', '', ''],
          ],
        },
      ];
    }
    if (defaultTablePreset === 'computer') {
      return [
        {
          id: 'tbl-vdt-1',
          title: 'Variable Declaration Table (VDT)',
          headers: ['Variable Name', 'Data Type', 'Scope / Description'],
          rows: [
            ['', '', ''],
            ['', '', ''],
            ['', '', ''],
          ],
        },
        {
          id: 'tbl-dryrun-1',
          title: 'Dry-Run / Test Case Trace Table',
          headers: ['Test Case Input', 'Intermediate Trace', 'Expected / Actual Output'],
          rows: [
            ['', '', ''],
            ['', '', ''],
          ],
        },
      ];
    }
    return [
      {
        id: 'tbl-obs-1',
        title: 'Observation / Dry-Run Data Table',
        headers: ['Step / Variable', 'Input / Observation', 'Output / Value'],
        rows: [
          ['1', '', ''],
          ['2', '', ''],
        ],
      },
    ];
  });

  const [reportedValues, setReportedValues] = useState<Record<string, string>>({});
  const [roughNotes, setRoughNotes] = useState('');
  const [evalResult, setEvalResult] = useState<ExamEvaluationResult | null>(null);

  // Embedded Whiteboard Sketch Pad state
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<'pen' | 'highlighter' | 'eraser'>('pen');
  const [penColor, setPenColor] = useState('#0f172a');
  const [paperBg, setPaperBg] = useState<'grid' | 'ruled' | 'blank'>('grid');
  const [historySnapshots, setHistorySnapshots] = useState<string[]>([]);
  const isDrawingRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (historySnapshots.length === 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }, [historySnapshots.length]);

  const snapshotCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const url = canvas.toDataURL('image/png');
      setHistorySnapshots((prev) => [...prev.slice(-14), url]);
    } catch {
      // ignore
    }
  };

  const getCanvasPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const onCanvasDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    snapshotCanvas();
    isDrawingRef.current = true;
    const pt = getCanvasPt(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = 18;
      ctx.globalAlpha = 1;
    } else if (tool === 'highlighter') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = penColor;
      ctx.lineWidth = 12;
      ctx.globalAlpha = 0.28;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = penColor;
      ctx.lineWidth = 2.4;
      ctx.globalAlpha = 1;
    }
  };

  const onCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPt(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const onCanvasUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx) {
      ctx.closePath();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
  };

  const handleCanvasUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas || historySnapshots.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const last = historySnapshots[historySnapshots.length - 1];
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
    };
    img.src = last;
    setHistorySnapshots((prev) => prev.slice(0, -1));
  };

  const handleCanvasClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    snapshotCanvas();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const updateHeader = (tIdx: number, cIdx: number, val: string) => {
    setTables((prev) =>
      prev.map((t, i) =>
        i === tIdx
          ? { ...t, headers: t.headers.map((h, ci) => (ci === cIdx ? val : h)) }
          : t
      )
    );
  };

  const addColumn = (tIdx: number) => {
    setTables((prev) =>
      prev.map((t, i) =>
        i === tIdx
          ? {
              ...t,
              headers: [...t.headers, `Col ${t.headers.length + 1}`],
              rows: t.rows.map((r) => [...r, '']),
            }
          : t
      )
    );
  };

  const addRow = (tIdx: number) => {
    setTables((prev) =>
      prev.map((t, i) =>
        i === tIdx
          ? {
              ...t,
              rows: [...t.rows, Array.from({ length: t.headers.length }, (_, k) => (k === 0 ? String(t.rows.length + 1) : ''))],
            }
          : t
      )
    );
  };

  const updateCell = (tIdx: number, rIdx: number, cIdx: number, val: string) => {
    setTables((prev) =>
      prev.map((t, i) =>
        i === tIdx
          ? {
              ...t,
              rows: t.rows.map((row, ri) =>
                ri === rIdx ? row.map((cell, ci) => (ci === cIdx ? val : cell)) : row
              ),
            }
          : t
      )
    );
  };

  const removeRow = (tIdx: number, rIdx: number) => {
    setTables((prev) =>
      prev.map((t, i) =>
        i === tIdx && t.rows.length > 1
          ? { ...t, rows: t.rows.filter((_, ri) => ri !== rIdx) }
          : t
      )
    );
  };

  const addNewTable = () => {
    setTables((prev) => [
      ...prev,
      {
        id: `tbl-${Date.now()}`,
        title: `Observation Table ${prev.length + 1}`,
        headers: ['Heading 1', 'Heading 2', 'Heading 3'],
        rows: [['1', '', '']],
      },
    ]);
  };

  const runAnswerKeyCheck = () => {
    const res = evaluateExamAnswerBooklet(
      questions,
      tables,
      reportedValues,
      isChemistryWithTitration
    );
    setEvalResult(res);
    onExamGraded?.(res);
  };

  return (
    <div className="space-y-5">
      {/* Editable Observation Data Tables */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Answer Booklet · Observation Data Tables
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Edit column headings and record all observations. Numeric entries are checked within ±2% error against the Answer Key.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={addNewTable}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <Plus className="h-3.5 w-3.5" /> Add Data Table
          </button>
        </div>

        {tables.map((tbl, tIdx) => (
          <div
            key={tbl.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 border-b border-slate-200 dark:border-slate-800">
              <input
                type="text"
                value={tbl.title}
                onChange={(e) =>
                  setTables((prev) =>
                    prev.map((item, idx) => (idx === tIdx ? { ...item, title: e.target.value } : item))
                  )
                }
                className="bg-transparent text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none border-b border-transparent focus:border-blue-500"
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => addColumn(tIdx)}
                  className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                >
                  + Column
                </button>
                <button
                  type="button"
                  onClick={() => addRow(tIdx)}
                  className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                >
                  + Row
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-100/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                    {tbl.headers.map((h, cIdx) => (
                      <th key={cIdx} className="p-1.5 min-w-[115px]">
                        <input
                          type="text"
                          value={h}
                          onChange={(e) => updateHeader(tIdx, cIdx, e.target.value)}
                          placeholder={`Heading ${cIdx + 1}`}
                          className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-bold text-slate-800 dark:text-slate-100"
                        />
                      </th>
                    ))}
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {tbl.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="p-1.5">
                          <input
                            type="text"
                            value={cell}
                            onChange={(e) => updateCell(tIdx, rIdx, cIdx, e.target.value)}
                            placeholder="Enter reading"
                            className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100"
                          />
                        </td>
                      ))}
                      <td className="p-1 text-center">
                        <button
                          type="button"
                          onClick={() => removeRow(tIdx, rIdx)}
                          className="text-slate-400 hover:text-rose-600"
                          title="Delete row"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>

      {/* Final Computed Answers / Answer Key Slots */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Final Reported Results &amp; Calculations
          </h4>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            ±2% accuracy check
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {questions.flatMap((q, qIdx) =>
            q.expectedReadings.length > 0
              ? q.expectedReadings.map((kr, kIdx) => (
                  <div
                    key={`${q.id}-${kIdx}`}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3 space-y-1.5"
                  >
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      Q{qIdx + 1} · {kr.label} {kr.unit ? `(${kr.unit})` : ''}
                    </label>
                    <input
                      type="text"
                      value={reportedValues[`${q.id}::${kIdx}`] || ''}
                      onChange={(e) =>
                        setReportedValues((prev) => ({
                          ...prev,
                          [`${q.id}::${kIdx}`]: e.target.value,
                        }))
                      }
                      placeholder={`Enter measured ${kr.label.toLowerCase()}...`}
                      className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900 dark:text-white"
                    />
                  </div>
                ))
              : [
                  <div
                    key={q.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3 space-y-1.5"
                  >
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      Q{qIdx + 1} · Final Inference / Result
                    </label>
                    <input
                      type="text"
                      value={reportedValues[`${q.id}::text`] || ''}
                      onChange={(e) =>
                        setReportedValues((prev) => ({
                          ...prev,
                          [`${q.id}::text`]: e.target.value,
                        }))
                      }
                      placeholder="Write identified cation/anion or conclusion..."
                      className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                    />
                  </div>,
                ]
          )}
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
            Written Working, Formula Substitution &amp; Precautions
          </label>
          <textarea
            rows={3}
            value={roughNotes}
            onChange={(e) => setRoughNotes(e.target.value)}
            placeholder="Show least count, formula substitution, error correction, and conclusions..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Embedded Whiteboard Notebook Canvas */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <PenTool className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Notebook Sketch &amp; Graph Pad (Whiteboard Tool)
            </h4>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setTool('pen')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold ${
                tool === 'pen' ? 'bg-slate-900 text-white dark:bg-blue-600' : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              <PenTool className="h-3 w-3" /> Pen
            </button>
            <button
              type="button"
              onClick={() => setTool('highlighter')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold ${
                tool === 'highlighter' ? 'bg-amber-500 text-white' : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Highlighter className="h-3 w-3" /> Highlight
            </button>
            <button
              type="button"
              onClick={() => setTool('eraser')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold ${
                tool === 'eraser' ? 'bg-rose-600 text-white' : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Eraser className="h-3 w-3" /> Eraser
            </button>
            {['#0f172a', '#2563eb', '#dc2626', '#16a34a'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setPenColor(c)}
                className={`h-5 w-5 rounded-full border-2 ${penColor === c ? 'border-amber-400 scale-110' : 'border-slate-300'}`}
                style={{ backgroundColor: c }}
                title="Ink color"
              />
            ))}
            <select
              value={paperBg}
              onChange={(e) => setPaperBg(e.target.value as 'grid' | 'ruled' | 'blank')}
              className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
            >
              <option value="grid">Squared Graph</option>
              <option value="ruled">Ruled Sheet</option>
              <option value="blank">Plain Sheet</option>
            </select>
            <button
              type="button"
              onClick={handleCanvasUndo}
              disabled={historySnapshots.length === 0}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-semibold disabled:opacity-40"
            >
              <Undo2 className="h-3 w-3" /> Undo
            </button>
            <button
              type="button"
              onClick={handleCanvasClear}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-semibold text-rose-600"
            >
              <RotateCcw className="h-3 w-3" /> Clear
            </button>
          </div>
        </div>

        <div
          className="relative rounded-xl border border-slate-300 dark:border-slate-700 overflow-hidden bg-white"
          style={{
            backgroundImage:
              paperBg === 'grid'
                ? 'linear-gradient(to right, rgba(59,130,246,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(59,130,246,0.12) 1px, transparent 1px)'
                : paperBg === 'ruled'
                  ? 'linear-gradient(to bottom, rgba(148,163,184,0.28) 1px, transparent 1px)'
                  : undefined,
            backgroundSize: paperBg === 'grid' ? '20px 20px' : paperBg === 'ruled' ? '100% 28px' : undefined,
          }}
        >
          <canvas
            ref={canvasRef}
            width={920}
            height={320}
            onPointerDown={onCanvasDown}
            onPointerMove={onCanvasMove}
            onPointerUp={onCanvasUp}
            onPointerLeave={onCanvasUp}
            className="w-full h-64 touch-none cursor-crosshair block"
          />
        </div>
      </div>

      {/* Submit & Check Answer Key Action */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 p-4">
        <div className="text-xs text-slate-600 dark:text-slate-300">
          When ready, submit your Answer Booklet to evaluate against the Answer Key (±2% tolerance{isChemistryWithTitration ? ' + consecutive titration concordance' : ''}).
        </div>
        <button
          type="button"
          onClick={runAnswerKeyCheck}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-xs"
        >
          <Award className="h-4 w-4" />
          Submit Booklet &amp; Check Answer Key
        </button>
      </div>

      {evalResult && (
        <div className="rounded-xl border-2 border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Practical Evaluation Summary
              </div>
              <div className="font-display text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                Score: {evalResult.totalMarks} / {evalResult.maxMarks} Marks
              </div>
            </div>
            {evalResult.concordancePenalty > 0 && (
              <span className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 px-3 py-1 text-xs font-bold text-rose-700 dark:text-rose-300">
                -{evalResult.concordancePenalty} Mark (No consecutive identical titration values)
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            {evalResult.keyBreakdown.map((item, i) => (
              <div
                key={i}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {item.passed ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-rose-600 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {item.questionTitle} — {item.label}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      Expected: {item.expected} {item.unit} | Yours:{' '}
                      {item.matchedActual !== null ? `${item.matchedActual} ${item.unit}` : 'Not found'}
                    </div>
                  </div>
                </div>
                <span className="font-mono font-bold tabular-nums text-slate-800 dark:text-slate-200">
                  {item.awarded} / {item.max}
                </span>
              </div>
            ))}
          </div>

          <ul className="text-[11px] text-slate-600 dark:text-slate-400 list-disc pl-4 space-y-0.5">
            {evalResult.notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. Exam Guard Controller + Floating Resizable Exam Timer Popup             */
/* -------------------------------------------------------------------------- */

interface ExamProctorOverlayProps {
  active: boolean;
  labName: string;
  durationMinutes: number;
  onOpenCalculator?: () => void;
  onExitExam: () => void;
}

export const ExamProctorOverlay: React.FC<ExamProctorOverlayProps> = ({
  active,
  labName,
  durationMinutes,
  onOpenCalculator,
  onExitExam,
}) => {
  const [remainingMs, setRemainingMs] = useState(durationMinutes * 60_000);
  const [awayWarnings, setAwayWarnings] = useState(0);
  const [warningModalOpen, setWarningModalOpen] = useState(false);
  const [timerCorner, setTimerCorner] = useState<'top-right' | 'top-left' | 'bottom-right'>('top-right');
  const [timerMinimized, setTimerMinimized] = useState(false);

  useEffect(() => {
    setRemainingMs(durationMinutes * 60_000);
  }, [durationMinutes, active]);

  useEffect(() => {
    setGlobalExamLock(active, labName);
    return () => {
      setGlobalExamLock(false, '');
    };
  }, [active, labName]);

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      setRemainingMs((prev) => Math.max(0, prev - 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const handleVisibility = () => {
      if (document.hidden) {
        setAwayWarnings((c) => c + 1);
        setWarningModalOpen(true);
      }
    };
    const handleBlur = () => {
      setAwayWarnings((c) => c + 1);
      setWarningModalOpen(true);
    };
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [active]);

  if (!active) return null;

  const initPos =
    timerCorner === 'top-left'
      ? { x: 24, y: 84 }
      : timerCorner === 'bottom-right'
        ? { x: typeof window !== 'undefined' ? Math.max(24, window.innerWidth - 310) : 700, y: typeof window !== 'undefined' ? Math.max(90, window.innerHeight - 230) : 460 }
        : { x: typeof window !== 'undefined' ? Math.max(24, window.innerWidth - 310) : 700, y: 84 };

  return (
    <>
      {!timerMinimized ? (
        <FloatingToolWindow
          key={timerCorner}
          title={`${labName} · Exam Timer`}
          icon={<TimerIcon className="h-4 w-4 text-rose-500" />}
          initialPos={initPos}
          initialSize={{ w: 280, h: 195 }}
          minSize={{ w: 220, h: 145 }}
          maxSize={{ w: 460, h: 320 }}
          onClose={() => setTimerMinimized(true)}
        >
          <div className="space-y-2.5">
            <div
              className={`rounded-xl border px-3 py-2 text-center font-mono text-2xl font-extrabold tracking-wider tabular-nums ${
                remainingMs <= 300_000
                  ? 'border-rose-500 bg-rose-950 text-rose-300'
                  : 'border-slate-700 bg-slate-900 text-emerald-300'
              }`}
            >
              {formatCountdownReadout(remainingMs)}
            </div>

            <div className="flex items-center justify-between gap-1 text-[10px]">
              <span className="text-slate-500 dark:text-slate-400">Snap Position:</span>
              <div className="flex items-center gap-1">
                {(['top-left', 'top-right', 'bottom-right'] as const).map((posKey) => (
                  <button
                    key={posKey}
                    type="button"
                    onClick={() => setTimerCorner(posKey)}
                    className={`rounded px-1.5 py-0.5 font-semibold border ${
                      timerCorner === posKey
                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {posKey === 'top-left' ? 'TL' : posKey === 'top-right' ? 'TR' : 'BR'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-1.5">
              {onOpenCalculator && (
                <button
                  type="button"
                  onClick={onOpenCalculator}
                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100"
                >
                  <Calculator className="h-3.5 w-3.5 text-blue-600" /> Calculator
                </button>
              )}
              <button
                type="button"
                onClick={onExitExam}
                className="flex-1 rounded-lg bg-rose-600 hover:bg-rose-700 px-2 py-1.5 text-[11px] font-bold text-white"
              >
                End Exam
              </button>
            </div>
          </div>
        </FloatingToolWindow>
      ) : (
        <button
          type="button"
          onClick={() => setTimerMinimized(false)}
          className="fixed bottom-4 right-4 z-[75] inline-flex items-center gap-2 rounded-xl border border-rose-400 bg-slate-900 px-3 py-2 font-mono text-xs font-bold text-emerald-300 shadow-xl"
        >
          <TimerIcon className="h-4 w-4 text-rose-400" />
          {formatCountdownReadout(remainingMs)}
        </button>
      )}

      {warningModalOpen && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border-2 border-rose-500 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-100 dark:bg-rose-950 text-rose-600">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-rose-700 dark:text-rose-400">
                  Exam Integrity Warning #{awayWarnings}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Focus left the {labName} examination window.
                </p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Do not switch tabs, open other applications, or close the browser while your practical exam is running. Notifications remain muted until you finish or exit Exam Mode.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setWarningModalOpen(false)}
                className="rounded-lg bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-bold text-white"
              >
                Return to Practical Exam
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. Practice Mode Runner (With Built-in + Contributor Prompts)              */
/* -------------------------------------------------------------------------- */

const BUILTIN_PRACTICE_PROMPTS: ContributorPracticePrompt[] = [
  {
    id: 'builtin-pp-phys-1',
    lab: 'physics',
    promptType: 'numeric',
    topic: 'Vernier Callipers · MSR',
    marks: 2,
    questionText: 'Find the Main Scale Reading (MSR in mm) of the Vernier Callipers for the loaded specimen.',
    apparatusId: 'vernier',
    specimenValue: 14.6,
    zeroErrorMm: 0,
    correctAnswer: '14',
    tolerancePct: 0,
    explanation: 'The zero mark of the Vernier scale sits immediately past 14 mm on the main scale (14.6 mm total -> MSR = 14 mm).',
    authorUsername: 'ASAN',
    createdAt: '2026-01-01',
  },
  {
    id: 'builtin-pp-phys-2',
    lab: 'physics',
    promptType: 'numeric',
    topic: 'Screw Gauge · Total Reading',
    marks: 3,
    questionText: 'Measure the corrected diameter (mm) of the wire loaded on the Micrometer Screw Gauge (Zero Error = +0.02 mm).',
    apparatusId: 'screw_gauge',
    specimenValue: 2.34,
    zeroErrorMm: 0.02,
    correctAnswer: '2.34',
    tolerancePct: 2,
    explanation: 'Corrected Reading = Observed Reading − Zero Error (2.36 mm − 0.02 mm = 2.34 mm).',
    authorUsername: 'ASAN',
    createdAt: '2026-01-01',
  },
  {
    id: 'builtin-pp-chem-1',
    lab: 'chemistry',
    promptType: 'mcq',
    topic: 'Salt Analysis · Copper(II) Confirmation',
    marks: 2,
    questionText: 'Adding excess NH₄OH to an aqueous solution of Cu²⁺ produces which characteristic colour?',
    options: ['Chalky White Precipitate', 'Deep Prussian / Royal Blue Solution', 'Brick Red Precipitate', 'Pale Yellow Gas'],
    correctAnswer: 'Deep Prussian / Royal Blue Solution',
    explanation: 'Excess ammonia forms the soluble tetraamminecopper(II) complex [Cu(NH₃)₄]²⁺ with an intense royal blue colour.',
    authorUsername: 'ASAN',
    createdAt: '2026-01-01',
  },
  {
    id: 'builtin-pp-chem-2',
    lab: 'chemistry',
    promptType: 'numeric',
    topic: 'Titration · Manual Exp 1 (NaOH vs HCl)',
    marks: 2,
    questionText: 'In Manual Exp 1 (20 mL of 0.425 M NaOH vs Dil. HCl with Methyl Orange), what is the concordant HCl titre volume (mL)?',
    correctAnswer: '28.2',
    tolerancePct: 2,
    explanation: 'From the manual titration table (0.425 M NaOH × 20 mL), the Methyl Orange endpoint is at 28.20 mL (0.301 M HCl).',
    authorUsername: 'ASAN',
    createdAt: '2026-01-01',
  },
  {
    id: 'builtin-pp-chem-3',
    lab: 'chemistry',
    promptType: 'numeric',
    topic: 'Titration · Manual Exp 2 (Na₂CO₃ vs H₂SO₄)',
    marks: 2,
    questionText: 'In Manual Exp 2 (20 mL of 0.098 M Na₂CO₃ vs Dil. H₂SO₄ with Methyl Orange), what is the concordant H₂SO₄ titre volume (mL)?',
    correctAnswer: '21.1',
    tolerancePct: 2,
    explanation: 'The Methyl Orange endpoint for 20 mL of 0.098 M Na₂CO₃ occurs at 21.10 mL (0.093 M H₂SO₄, 87.6% purity).',
    authorUsername: 'ASAN',
    createdAt: '2026-01-01',
  },
  {
    id: 'builtin-pp-chem-4',
    lab: 'chemistry',
    promptType: 'mcq',
    topic: 'Anion · Nitrate Brown Ring Test',
    marks: 2,
    questionText: 'In the Brown Ring Test for Nitrate (NO₃⁻) using freshly prepared FeSO₄ and conc. H₂SO₄, which dark brown complex forms at the junction?',
    options: ['[Fe(H₂O)₅NO]SO₄', 'Fe₄[Fe(CN)₆]₃', 'PbCrO₄', 'Ag(NH₃)₂Cl'],
    correctAnswer: '[Fe(H₂O)₅NO]SO₄',
    explanation: 'Nitrosoferrous sulfate [Fe(H₂O)₅NO]SO₄ forms a dark brown ring at the acid-aqueous junction.',
    authorUsername: 'ASAN',
    createdAt: '2026-01-01',
  },
  {
    id: 'builtin-pp-chem-5',
    lab: 'chemistry',
    promptType: 'mcq',
    topic: 'Cation · Group 0 & Group III Confirmatory Tests',
    marks: 2,
    questionText: "Adding Nessler's reagent (K₂HgI₄) to alkaline NH₄⁺ produces what precipitate, and what does Al³⁺ yield with Blue Litmus + NH₄OH?",
    options: [
      'Reddish-brown ppt for NH₄⁺; Floating Blue Lake for Al³⁺',
      'Curdy white ppt for NH₄⁺; Canary yellow ppt for Al³⁺',
      'Chocolate brown ppt for NH₄⁺; Rose-red ppt for Al³⁺',
      'White crystalline ppt for NH₄⁺; Apple green ppt for Al³⁺',
    ],
    correctAnswer: 'Reddish-brown ppt for NH₄⁺; Floating Blue Lake for Al³⁺',
    explanation: "NH₄⁺ gives reddish-brown Millon's base iodide with Nessler's reagent; Al(OH)₃ adsorbs blue litmus forming a floating Blue Lake.",
    authorUsername: 'ASAN',
    createdAt: '2026-01-01',
  },
  {
    id: 'builtin-pp-chem-6',
    lab: 'chemistry',
    promptType: 'mcq',
    topic: 'Group V Flame Tests & Halide Solubility',
    marks: 2,
    questionText: 'Identify the flame test colours for Ba²⁺ and Sr²⁺, plus which silver halide dissolves completely in dilute NH₄OH:',
    options: [
      'Ba²⁺ Grassy Green, Sr²⁺ Crimson Red; AgCl dissolves in NH₄OH',
      'Ba²⁺ Brick Red, Sr²⁺ Golden Yellow; AgI dissolves in NH₄OH',
      'Ba²⁺ Bluish Green, Sr²⁺ Grassy Green; AgBr dissolves completely',
      'Ba²⁺ Crimson Red, Sr²⁺ Brick Red; None dissolve in NH₄OH',
    ],
    correctAnswer: 'Ba²⁺ Grassy Green, Sr²⁺ Crimson Red; AgCl dissolves in NH₄OH',
    explanation: 'Ba²⁺ burns Grassy Green, Sr²⁺ burns Crimson Red (Ca²⁺ is Brick Red), and curdy white AgCl dissolves completely in NH₄OH.',
    authorUsername: 'ASAN',
    createdAt: '2026-01-01',
  },
  {
    id: 'builtin-pp-comp-1',
    lab: 'computer',
    promptType: 'text',
    topic: 'ISC Java Loop Trace',
    marks: 2,
    questionText: 'What is printed by: int s = 0; for(int i = 1; i <= 4; i++) s += i * i; System.out.print(s);',
    correctAnswer: '30',
    explanation: '1² + 2² + 3² + 4² = 1 + 4 + 9 + 16 = 30.',
    authorUsername: 'ASAN',
    createdAt: '2026-01-01',
  },
];

interface PracticeModeRunnerProps {
  lab: 'physics' | 'chemistry' | 'computer';
  contributorPrompts: ContributorPracticePrompt[];
  onActivatePhysicsPrompt?: (prompt: ContributorPracticePrompt) => void;
}

export const PracticeModeRunner: React.FC<PracticeModeRunnerProps> = ({
  lab,
  contributorPrompts,
  onActivatePhysicsPrompt,
}) => {
  const prompts = useMemo(() => {
    const contrib = contributorPrompts.filter((p) => p.lab === lab);
    const builtin = BUILTIN_PRACTICE_PROMPTS.filter((p) => p.lab === lab);
    return [...contrib, ...builtin];
  }, [contributorPrompts, lab]);

  const [activeIdx, setActiveIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [checked, setChecked] = useState<{ correct: boolean; message: string } | null>(null);
  const [score, setScore] = useState({ solved: 0, total: 0 });

  const current = prompts[activeIdx] || prompts[0];

  useEffect(() => {
    setAnswer('');
    setChecked(null);
    if (current && lab === 'physics') {
      onActivatePhysicsPrompt?.(current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIdx, current?.id]);

  if (!current) return null;

  const checkAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!answer.trim()) return;
    let isRight = false;
    if (current.promptType === 'numeric') {
      const actual = Number(answer.replace(/[^0-9.\-+]/g, ''));
      const expected = Number(current.correctAnswer.replace(/[^0-9.\-+]/g, ''));
      const tolPct = current.tolerancePct ?? 2;
      if (Number.isFinite(actual) && Number.isFinite(expected)) {
        const tol = Math.abs(expected) * (tolPct / 100) + 1e-6;
        isRight = Math.abs(actual - expected) <= tol;
      }
    } else {
      isRight = answer.trim().toLowerCase() === current.correctAnswer.trim().toLowerCase();
    }
    setChecked({
      correct: isRight,
      message: isRight
        ? `Correct! (+${current.marks} pts)`
        : `Not quite. Expected answer: ${current.correctAnswer}`,
    });
    setScore((prev) => ({
      solved: prev.solved + (isRight ? current.marks : 0),
      total: prev.total + current.marks,
    }));
  };

  return (
    <div className="rounded-xl border border-sky-300 dark:border-sky-800/80 bg-sky-50/60 dark:bg-sky-950/30 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          <span className="text-xs font-bold text-slate-900 dark:text-white">
            Practice Mode Objective Prompt ({activeIdx + 1}/{prompts.length}) · {current.topic}
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono font-bold text-sky-700 dark:text-sky-300 tabular-nums">
            Score: {score.solved}/{score.total}
          </span>
          <button
            type="button"
            onClick={() => setActiveIdx((i) => (i - 1 + prompts.length) % prompts.length)}
            className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[11px] font-semibold"
          >
            Prev
          </button>
          <button
            type="button"
            onClick={() => setActiveIdx((i) => (i + 1) % prompts.length)}
            className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[11px] font-semibold"
          >
            Next Prompt
          </button>
        </div>
      </div>

      <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
        {current.questionText}
      </p>

      <form onSubmit={checkAnswer} className="flex flex-wrap items-center gap-2">
        {current.promptType === 'mcq' && current.options && current.options.length > 0 ? (
          <div className="flex flex-wrap gap-2 w-full">
            {current.options.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setAnswer(opt)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  answer === opt
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-sky-400'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        ) : (
          <input
            type="text"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder={
              current.promptType === 'numeric'
                ? 'Enter measured value...'
                : 'Enter exact answer...'
            }
            className="flex-1 min-w-[200px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-white"
          />
        )}
        <button
          type="submit"
          className="rounded-lg bg-sky-600 hover:bg-sky-700 px-4 py-1.5 text-xs font-bold text-white"
        >
          Check Answer
        </button>
      </form>

      {checked && (
        <div
          className={`rounded-lg border px-3 py-2 text-xs space-y-1 ${
            checked.correct
              ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
              : 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
          }`}
        >
          <div className="font-bold">{checked.message}</div>
          {current.explanation && <div className="text-[11px] opacity-90">{current.explanation}</div>}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 8. Exam Paper Builders (Built-in Fallbacks + Contributor Merged Pools)     */
/* -------------------------------------------------------------------------- */

export function buildPhysicsExamPaperForSet(
  setNumber: number,
  fullMarks: number,
  contribExps: ContributorPhysicsExperiment[]
): LabExamQuestion[] {
  const builtinPool: LabExamQuestion[] = [
    {
      id: 'phys-builtin-sphero',
      title: 'Radius of Curvature of Convex Surface using Spherometer',
      marks: 6,
      apparatusId: 'spherometer',
      specimenValue: 2.8,
      aim: 'Determine the radius of curvature R of the given curved glass surface using a spherometer.',
      steps: [
        'Find the pitch and least count of the Spherometer and record.',
        'Measure the mean distance between the legs of the spherometer (l = 40.0 mm) and record.',
        'Tabulate circular scale reading on convex surface and plane glass plate, number of complete rotations, and total reading.',
        'Find the mean value of sagitta h and calculate R using R = l²/(6h) + h/2.',
      ],
      expectedReadings: [
        { label: 'Sagitta h', value: 2.8, unit: 'mm' },
        { label: 'Radius of Curvature R', value: 96.64, unit: 'mm' },
      ],
    },
    {
      id: 'phys-builtin-hookes',
      title: "Force Constant of a Helical Spring (Hooke's Law)",
      marks: 9,
      apparatusId: 'hookes_law',
      specimenValue: 35,
      aim: 'Find the force constant k of the suspended helical spring using load–extension measurements.',
      steps: [
        'Suspend hanger from hook and record zero load pointer reading.',
        'Gently add 20 gf weights in steps up to 100 gf and record loading & unloading pointer positions.',
        'Calculate mean extension Δx for each load and plot force vs extension on squared paper.',
        'Find the spring constant k (N/m) up to one decimal place from the slope.',
      ],
      expectedReadings: [
        { label: 'Spring Constant k', value: 35, unit: 'N/m' },
      ],
    },
    {
      id: 'phys-builtin-vernier',
      title: 'Diameter of Cylinder with Zero Error (Vernier Callipers)',
      marks: 7,
      apparatusId: 'vernier',
      specimenValue: 18.4,
      zeroErrorMm: 0.2,
      aim: 'Measure the external diameter of the solid metallic cylinder and apply Vernier zero-error correction.',
      steps: [
        'Determine least count and zero error of the Vernier Callipers.',
        'Grip the cylinder gently between the lower jaws across 3 orthogonal trials.',
        'Tabulate MSR, VSD, observed diameter, and compute corrected mean diameter.',
      ],
      expectedReadings: [
        { label: 'Corrected Diameter D', value: 18.4, unit: 'mm' },
      ],
    },
    {
      id: 'phys-builtin-screw',
      title: 'Thickness of Resistance Wire (Micrometer Screw Gauge)',
      marks: 8,
      apparatusId: 'screw_gauge',
      specimenValue: 2.34,
      zeroErrorMm: -0.02,
      aim: 'Determine the corrected diameter of the given metallic wire using a screw gauge.',
      steps: [
        'Record pitch, least count, and zero error of the screw gauge.',
        'Record Pitch Scale Reading (PSR) and Circular Scale Reading (CSR) for 3 positions.',
        'Compute corrected mean diameter.',
      ],
      expectedReadings: [
        { label: 'Corrected Wire Diameter', value: 2.34, unit: 'mm' },
      ],
    },
  ];

  const contribMapped: LabExamQuestion[] = contribExps.map((e) => ({
    id: e.id,
    title: e.title,
    marks: e.marks || 8,
    apparatusId: e.apparatusId,
    specimenValue: e.specimenValue,
    zeroErrorMm: e.zeroErrorMm,
    aim: e.aim,
    steps: e.steps && e.steps.length > 0 ? e.steps : [
      `Set up the ${e.apparatusId.replace('_', ' ')} apparatus for ${e.specimenParamLabel}.`,
      'Record at least 3 trials in your Observation Table with headings and units.',
      e.expectedObservationNote || 'Compute final corrected result and state units.',
    ],
    expectedReadings:
      e.expectedReadings && e.expectedReadings.length > 0
        ? e.expectedReadings
        : [{ label: e.specimenParamLabel, value: e.specimenValue, unit: '' }],
  }));

  const pool = [...contribMapped, ...builtinPool];
  const idxA = (setNumber - 1) % pool.length;
  const idxB = (setNumber + 1) % pool.length;
  const chosen = idxA === idxB ? [pool[idxA]] : [pool[idxA], pool[idxB]];
  return scaleQuestionsToFullMarks(chosen, fullMarks);
}

export function buildChemExamPaper(
  fullMarks: number,
  contribChem: ContributorChemPractical[],
  variantIndex = 0
): LabExamQuestion[] {
  const contribTitrations = contribChem.filter((c) => c.kind === 'titration');
  const contribSalts = contribChem.filter((c) => c.kind === 'salt_analysis');

  const builtinTitrations: LabExamQuestion[] = [
    {
      id: 'chem-manual-titr-1',
      title: 'Volumetric Titration: Std NaOH (0.425 M, 17 g/L) vs Unknown HCl',
      marks: 15,
      kind: 'titration',
      aim: 'You are provided with 20.0 mL of Standard NaOH (17 g/L = 0.425 M, C-10) in the conical flask and Dilute HCl (C-11) in the burette. Titrate using Methyl Orange indicator until a permanent light pink endpoint appears; compute molarity and strength of HCl.',
      steps: [
        'Select Manual Exp 1 in Station PT and fill the 100 mL burette with Dil. HCl (C-11) to 0.00 mL.',
        'Pipette 20.0 mL of NaOH (0.425 M) into the conical flask and add 2 drops of Methyl Orange (turns yellow).',
        'Titrate dropwise until the colour changes permanently from yellow to light pink; record at least two consecutive identical concordant readings.',
        'Calculate Molarity M₂ = (0.425 × 20) / V₂ and Strength = M₂ × 36.5 g/L.',
      ],
      concordantTitreMl: 28.2,
      expectedReadings: [
        { label: 'Concordant Titre Volume', value: 28.2, unit: 'mL' },
        { label: 'Molarity of HCl', value: 0.301, unit: 'M' },
      ],
    },
    {
      id: 'chem-manual-titr-2',
      title: 'Volumetric Titration: Impure Na₂CO₃ (10.4 g/L) vs Dilute H₂SO₄',
      marks: 15,
      kind: 'titration',
      aim: 'Titrate 20.0 mL of impure Sodium Carbonate (10.4 g/L = 0.098 M, C-10) against Dilute H₂SO₄ (C-11) using Methyl Orange indicator. Determine concordant titre and molarity of H₂SO₄.',
      steps: [
        'Select Manual Exp 2 in Station PT and zero the 100 mL burette with Dil. H₂SO₄ (C-11).',
        'Add 2 drops of Methyl Orange to 20.0 mL Na₂CO₃ solution in the conical flask.',
        'Titrate slowly until permanent light pink endpoint and record two consecutive identical titre values.',
        'Calculate Molarity M₂ = (0.098 × 20) / V₂.',
      ],
      concordantTitreMl: 21.1,
      expectedReadings: [
        { label: 'Concordant Titre Volume', value: 21.1, unit: 'mL' },
        { label: 'Molarity of H₂SO₄', value: 0.093, unit: 'M' },
      ],
    },
  ];

  const builtinSalts: LabExamQuestion[] = [
    {
      id: 'chem-manual-salt-c11',
      title: 'Qualitative Inorganic Salt Analysis (Sample C-11)',
      marks: 15,
      kind: 'salt_analysis',
      aim: 'Perform systematic dry heating, flame test, and wet confirmatory reactions on Unknown Salt C-11 to identify one cation (basic radical) and one anion (acidic radical).',
      steps: [
        'Mount Sample C-11 from the Reagent Shelf into an active test tube and observe solubility in distilled water.',
        'Test for acidic radical (Dil. H₂SO₄ / Conc. H₂SO₄ / BaCl₂ / AgNO₃) and basic radical (NaOH / NH₄OH / K₄[Fe(CN)₆]).',
        'Record Experiment, Observation, and Inference in your Answer Booklet table and state the confirmed radicals.',
      ],
      expectedSaltId: 'c11',
      expectedRadicals: 'Cu²⁺, SO₄²⁻',
      expectedReadings: [],
    },
    {
      id: 'chem-manual-salt-c10',
      title: 'Qualitative Inorganic Salt Analysis (Sample C-10)',
      marks: 15,
      kind: 'salt_analysis',
      aim: "Perform dry sublimation heating, NaOH / Nessler's reagent, AgNO₃, and Chromyl Chloride tests on Unknown Salt C-10 to identify one basic radical and one acidic radical.",
      steps: [
        'Mount Sample C-10 and test dry heating sublimation on the Bunsen Burner.',
        "Perform Group 0 NaOH + Nessler's test for the cation and AgNO₃ (+ NH₄OH solubility) for the anion.",
        'Record all observations and report the identified cation and anion.',
      ],
      expectedSaltId: 'c10',
      expectedRadicals: 'NH₄⁺, Cl⁻',
      expectedReadings: [],
    },
    {
      id: 'chem-manual-salt-c13',
      title: 'Qualitative Inorganic Salt Analysis (Sample C-13)',
      marks: 15,
      kind: 'salt_analysis',
      aim: 'Analyze Unknown Salt C-13 using Brown Ring Test (fresh FeSO₄ + conc. H₂SO₄) and Group I/II reagents (KI / K₂CrO₄) to report one cation and one anion.',
      steps: [
        'Dissolve Sample C-13 in distilled water and perform Brown Ring / Cu turnings conc. H₂SO₄ test.',
        'Perform Golden Rain (KI) and K₂CrO₄ confirmatory tests for the basic radical.',
        'Tabulate every test, observation, and inference in the Answer Booklet.',
      ],
      expectedSaltId: 'c13',
      expectedRadicals: 'Pb²⁺, NO₃⁻',
      expectedReadings: [],
    },
    {
      id: 'chem-manual-salt-c17',
      title: 'Qualitative Inorganic Salt Analysis (Sample C-17)',
      marks: 15,
      kind: 'salt_analysis',
      aim: 'Identify the cation and anion in Unknown Salt C-17 using Flame Test, Group V carbonate/chromate reagents, and halide tests.',
      steps: [
        'Perform Flame Test in the Bunsen Burner station and record the flame colour.',
        'Carry out Group V (NH₄Cl + NH₄OH + (NH₄)₂CO₃ / K₂CrO₄) and AgNO₃ tests.',
        'Enter observations and confirmed radicals in the Answer Booklet.',
      ],
      expectedSaltId: 'c17',
      expectedRadicals: 'Ba²⁺, Cl⁻',
      expectedReadings: [],
    },
    {
      id: 'chem-manual-salt-c18',
      title: 'Qualitative Inorganic Salt Analysis (Sample C-18)',
      marks: 15,
      kind: 'salt_analysis',
      aim: 'Identify the basic and acidic radicals in Unknown Salt C-18 using Group III (Blue Lake) and BaCl₂ confirmatory tests.',
      steps: [
        'Dissolve Sample C-18 and perform Blue Litmus + NH₄OH (Blue Lake) and NaOH tests.',
        'Test aqueous extract with BaCl₂ and Lead Acetate for the acidic radical.',
        'Record complete inference table in the Answer Booklet.',
      ],
      expectedSaltId: 'c18',
      expectedRadicals: 'Al³⁺, SO₄²⁻',
      expectedReadings: [],
    },
    {
      id: 'chem-manual-salt-c19',
      title: 'Qualitative Inorganic Salt Analysis (Sample C-19)',
      marks: 15,
      kind: 'salt_analysis',
      aim: 'Identify one basic radical and one acidic radical in Unknown Salt C-19 using Group VI (Na₂HPO₄) and BaCl₂ tests.',
      steps: [
        'Prepare original solution of Sample C-19 and test with NH₄Cl + NH₄OH + Na₂HPO₄.',
        'Confirm the acidic radical using BaCl₂ (insoluble in conc. acids).',
        'Tabulate observations and final radicals in the Answer Booklet.',
      ],
      expectedSaltId: 'c19',
      expectedRadicals: 'Mg²⁺, SO₄²⁻',
      expectedReadings: [],
    },
  ];

  const titrSource = contribTitrations.length > 0
    ? contribTitrations[variantIndex % contribTitrations.length]
    : null;
  const saltSource = contribSalts.length > 0
    ? contribSalts[variantIndex % contribSalts.length]
    : null;

  const q1: LabExamQuestion = titrSource
    ? {
        id: titrSource.id,
        title: titrSource.title,
        marks: titrSource.marks || 15,
        kind: 'titration',
        aim: titrSource.aim,
        steps:
          titrSource.steps.length > 0
            ? titrSource.steps
            : [
                'Fill the burette with the standard titrant and note initial reading.',
                'Titrate conical flask solution until endpoint is reached; repeat until two consecutive concordant titre readings match.',
                'Calculate the concordant titre volume (mL).',
              ],
        concordantTitreMl: titrSource.concordantTitreMl ?? 28.2,
        expectedReadings:
          titrSource.expectedReadings.length > 0
            ? titrSource.expectedReadings
            : [
                {
                  label: 'Concordant Titre Volume',
                  value: titrSource.concordantTitreMl ?? 28.2,
                  unit: 'mL',
                },
              ],
      }
    : builtinTitrations[variantIndex % builtinTitrations.length];

  const q2: LabExamQuestion = saltSource
    ? {
        id: saltSource.id,
        title: saltSource.title,
        marks: saltSource.marks || 15,
        kind: 'salt_analysis',
        aim: saltSource.aim,
        steps:
          saltSource.steps.length > 0
            ? saltSource.steps
            : [
                'Perform preliminary dry heating and solubility tests on the allotted unknown salt.',
                'Add Dil. HCl / NaOH / NH₄OH / BaCl₂ / AgNO₃ systematically in test tubes.',
                'Record colour, precipitate, gas evolved, and report the identified basic & acidic radicals.',
              ],
        expectedSaltId: saltSource.expectedSaltId || 'c11',
        expectedRadicals: saltSource.expectedRadicals || 'Cu²⁺, SO₄²⁻',
        expectedReadings: saltSource.expectedReadings || [],
      }
    : builtinSalts[variantIndex % builtinSalts.length];

  return scaleQuestionsToFullMarks([q1, q2], fullMarks);
}

export function buildComputerIscExamOptions(
  fullMarks: number,
  contribProblems: ContributorComputerLabProblem[]
): LabExamQuestion[] {
  const builtinProblems: ContributorComputerLabProblem[] = [
    {
      id: 'comp-isc-builtin-1',
      title: 'Fascinating / Unique-Digit Number Checker',
      className: 'FascinatingNum',
      language: 'java',
      architecture: 'single',
      marks: fullMarks,
      questionText:
        'Accept a 3-digit positive integer N. Concatenate N, 2*N, and 3*N and check whether the resulting 9-digit sequence contains all digits from 1 to 9 exactly once (Fascinating Number).',
      questionNotes: 'Output "FASCINATING" or "NOT FASCINATING".',
      starterCode: '',
      sampleInputText: '192',
      expectedOutputSummary: 'FASCINATING',
      testCases: [
        { label: 'Case 1 (192)', input: '192', expectedOutput: 'FASCINATING' },
        { label: 'Case 2 (273)', input: '273', expectedOutput: 'FASCINATING' },
        { label: 'Case 3 (125)', input: '125', expectedOutput: 'NOT FASCINATING' },
      ],
      authorUsername: 'ASAN',
      createdAt: '2026-01-01',
    },
    {
      id: 'comp-isc-builtin-2',
      title: 'Circular Prime Verifier',
      className: 'CircularPrime',
      language: 'java',
      architecture: 'method_helper',
      marks: fullMarks,
      questionText:
        'Write a program to accept an integer N (> 0) and check if every cyclic rotation of its digits is a prime number.',
      questionNotes: 'Display all cyclic rotations or verdict "CIRCULAR PRIME" / "NOT A CIRCULAR PRIME".',
      starterCode: '',
      sampleInputText: '197',
      expectedOutputSummary: 'CIRCULAR PRIME',
      testCases: [
        { label: 'Case 1 (197)', input: '197', expectedOutput: 'CIRCULAR PRIME' },
        { label: 'Case 2 (1193)', input: '1193', expectedOutput: 'CIRCULAR PRIME' },
        { label: 'Case 3 (29)', input: '29', expectedOutput: 'NOT A CIRCULAR PRIME' },
      ],
      authorUsername: 'ASAN',
      createdAt: '2026-01-01',
    },
    {
      id: 'comp-isc-builtin-3',
      title: 'Symmetric Square Matrix Checker',
      className: 'SymmetricMatrix',
      language: 'java',
      architecture: 'single',
      marks: fullMarks,
      questionText:
        'Accept matrix order M (2 < M < 10) and M×M integer elements. Check whether the matrix is symmetric (A[i][j] == A[j][i]) and print the sum of left and right diagonal elements.',
      questionNotes: 'Reject invalid M outside (2, 10).',
      starterCode: '',
      sampleInputText: '3\n1 2 3\n2 4 5\n3 5 6',
      expectedOutputSummary: 'SYMMETRIC',
      testCases: [
        { label: 'Case 1 (3x3 Sym)', input: '3\n1 2 3\n2 4 5\n3 5 6', expectedOutput: 'SYMMETRIC' },
        { label: 'Case 2 (2x2 invalid)', input: '2', expectedOutput: 'INVALID' },
        { label: 'Case 3 (3x3 Non-Sym)', input: '3\n1 2 3\n4 5 6\n7 8 9', expectedOutput: 'NOT SYMMETRIC' },
      ],
      authorUsername: 'ASAN',
      createdAt: '2026-01-01',
    },
  ];

  const merged = [...contribProblems, ...builtinProblems].slice(0, 3);
  return merged.map((p) => ({
    id: p.id,
    title: p.title,
    marks: fullMarks,
    aim: p.questionText,
    steps: [
      `Design class / unit "${p.className}" (${p.language.toUpperCase()}).`,
      'Write the complete Algorithm and Variable Declaration Table (VDT) during Phase 1 (First Half).',
      'Implement clean source code and verify during Phase 2 execution (1 execution attempt across contributor + user test cases).',
    ],
    expectedReadings: [],
    computerProblem: {
      ...p,
      marks: fullMarks,
      testCases:
        p.testCases && p.testCases.length >= 3
          ? p.testCases.slice(0, 5)
          : [
              ...(p.testCases || []),
              {
                label: 'Sample Case',
                input: p.sampleInputText || '192',
                expectedOutput: p.expectedOutputSummary || '',
              },
              { label: 'Boundary Case A', input: '1', expectedOutput: '' },
              { label: 'Boundary Case B', input: '0', expectedOutput: '' },
            ].slice(0, 3),
    },
  }));
}
