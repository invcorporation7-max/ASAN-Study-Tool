import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Compass,
  Cpu,
  Eye,
  FolderOpen,
  Gauge,
  Home,
  Layers,
  Minus,
  Pause,
  Play,
  Plus,
  RefreshCcw,
  RotateCw,
  Save,
  Sliders,
  Sparkles,
  Target,
  Trash2,
  Volume2,
  ZoomIn,
} from 'lucide-react';
import { InlineAppDocsPanel } from './AppGuideModal';
import { LabNotebookPanel } from './LabNotebookPanel';
import { ConfirmActionModal } from './ConfirmActionModal';
import { useAuth } from '../context/AuthContext';
import { useSuperNav } from '../context/SuperNavContext';
import {
  DEFAULT_MEASUREMENT_LEAST_COUNTS,
  loadMeasurementLeastCounts,
  matchesScopedStudioShortcut,
  MEASUREMENT_LEAST_COUNTS_UPDATED_EVENT,
  type MeasurementLeastCounts,
} from '../lib/workspacePrefs';
import {
  WORKSPACE_STATES_HYDRATED_EVENT,
  getHydratedWorkspaceState,
  saveWorkspaceStateToDb,
} from '../lib/workspaceStateSync';
import {
  INITIAL_PHYSICS_BLOCKS,
  LabBlockNode,
  LabBlockWorkspace,
  LabExecutionResult,
  nextLabBlockId,
} from './studio/LabBlockWorkspace';
import {
  CONTRIBUTOR_MODULES_UPDATED_EVENT,
  fetchPublicContributorModules,
  type ContributorModulesBundle,
  type ContributorPhysicsExperiment,
  type ContributorPracticePrompt,
} from '../lib/contributorModules';
import {
  useWorkspaceUtilityTools,
  WorkspaceUtilityBar,
  WorkspaceUtilityPopups,
} from './WorkspaceUtilityTools';
import {
  AnswerBookletNotebook,
  AsanQuestionPaperCard,
  buildPhysicsExamPaperForSet,
  ExamProctorOverlay,
  FullMarksSetupModal,
  LabModeSwitcherBar,
  PhysicsSetGridPicker,
  PracticeModeRunner,
  type LabExamQuestion,
  type LabMode,
} from './LabExamFramework';
import { useDevicePairSync } from '../lib/devicePairSync';
import { DualDeviceSplitShell } from './DualDeviceSplitShell';

type PhysicsExpId =
  | 'pendulum'
  | 'vernier'
  | 'screw_gauge'
  | 'spherometer'
  | 'hookes_law'
  | 'stokes_law'
  | 'resonance_tube';

// Random specimen & zero-error generators for experimental calibration
function quantizeStep(value: number, step: number): number {
  const safeStep = step > 0 ? step : 0.01;
  const decimals = Math.max(0, Math.min(4, Math.ceil(-Math.log10(safeStep)) + 1));
  return Number((Math.round(value / safeStep) * safeStep).toFixed(decimals));
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function decimalsForLc(lc: number): number {
  if (lc >= 1) return 1;
  if (lc >= 0.1) return 2;
  if (lc >= 0.01) return 2;
  return 3;
}

function rollRandomSpecimenMm(minMm: number, maxMm: number, stepMm: number): number {
  const raw = minMm + Math.random() * Math.max(stepMm, maxMm - minMm);
  return quantizeStep(clamp(raw, minMm, maxMm), Math.max(stepMm, 0.01));
}

function rollRandomZeroErrorMm(lc: number, maxSteps: number): number {
  const safeLc = lc > 0 ? lc : 0.01;
  const stepsBound = Math.max(2, maxSteps);
  const magSteps = 1 + Math.floor(Math.random() * stepsBound);
  const sign = Math.random() < 0.5 ? -1 : 1;
  return quantizeStep(sign * magSteps * safeLc, safeLc);
}

function rollNearZeroGapMm(lc: number): number {
  const safeLc = lc > 0 ? lc : 0.1;
  // Partially closed just above 0 lock (0.15 mm to 0.55 mm)
  const raw = 0.15 + Math.random() * 0.4;
  return quantizeStep(clamp(raw, safeLc, 0.65), safeLc);
}

interface ObsColumnDef {
  key: string;
  heading: string;
  placeholder?: string;
  isSummary?: boolean;
}

const EXPERIMENT_OBS_COLUMNS: Record<PhysicsExpId, ObsColumnDef[]> = {
  vernier: [
    { key: 'msr', heading: 'MSR (mm)', placeholder: 'e.g. 8.0' },
    { key: 'vsd', heading: 'Coinciding VSD', placeholder: 'e.g. 4' },
    { key: 'ze', heading: 'Zero Error (mm)', placeholder: 'e.g. -0.30' },
    { key: 'obs', heading: 'Observed (mm)', placeholder: 'MSR + VSD·LC' },
    { key: 'corr', heading: 'Corrected Dia (mm)', placeholder: 'Obs − ZE', isSummary: true },
  ],
  screw_gauge: [
    { key: 'psr', heading: 'PSR (mm)', placeholder: 'e.g. 6.0' },
    { key: 'csr', heading: 'Circular Div (CSR)', placeholder: 'e.g. 42' },
    { key: 'ze', heading: 'Zero Error (mm)', placeholder: 'e.g. +0.05' },
    { key: 'obs', heading: 'Observed (mm)', placeholder: 'PSR + CSR·LC' },
    { key: 'corr', heading: 'Corrected Dia (mm)', placeholder: 'Obs − ZE', isSummary: true },
  ],
  spherometer: [
    { key: 'psr', heading: 'Pitch Scale (mm)', placeholder: 'e.g. 2.0' },
    { key: 'csr', heading: 'Disc Div', placeholder: 'e.g. 64' },
    { key: 'ze', heading: 'Zero Error (mm)', placeholder: 'e.g. +0.04' },
    { key: 'h', heading: 'Sagitta h (mm)', placeholder: 'h = Obs − ZE' },
    { key: 'radius', heading: 'Radius R (cm)', placeholder: 'l²/6h + h/2', isSummary: true },
  ],
  pendulum: [
    { key: 'length', heading: 'Length L (m)', placeholder: 'e.g. 1.20' },
    { key: 't20', heading: 'Time 20 Osc (s)', placeholder: 'e.g. 43.9' },
    { key: 'period', heading: 'Period T = t/20 (s)', placeholder: 'e.g. 2.195' },
    { key: 'g', heading: 'Computed g (m/s²)', placeholder: '4π²L / T²', isSummary: true },
  ],
  hookes_law: [
    { key: 'mass', heading: 'Load Mass m (kg)', placeholder: 'e.g. 0.60' },
    { key: 'force', heading: 'Force F = mg (N)', placeholder: 'e.g. 5.89' },
    { key: 'ext', heading: 'Extension Δx (cm)', placeholder: 'e.g. 19.6' },
    { key: 'k', heading: 'Constant k (N/m)', placeholder: 'F / Δx(m)', isSummary: true },
  ],
  stokes_law: [
    { key: 'radius', heading: 'Ball Radius r (mm)', placeholder: 'e.g. 2.5' },
    { key: 'dist', heading: 'Distance d (cm)', placeholder: 'e.g. 40.0' },
    { key: 'time', heading: 'Fall Time t (s)', placeholder: 'e.g. 4.20' },
    { key: 'vel', heading: 'Terminal v (cm/s)', placeholder: 'd / t', isSummary: true },
  ],
  resonance_tube: [
    { key: 'freq', heading: 'Fork Freq f (Hz)', placeholder: 'e.g. 512' },
    { key: 'l1', heading: '1st Res L₁ (cm)', placeholder: 'e.g. 16.7' },
    { key: 'l2', heading: '2nd Res L₂ (cm)', placeholder: 'e.g. 50.2' },
    { key: 'speed', heading: 'Speed v (m/s)', placeholder: '2f(L₂−L₁)', isSummary: true },
  ],
};

type ObservationRow = Record<string, string>;
type ObservationTableStore = Record<PhysicsExpId, [ObservationRow, ObservationRow, ObservationRow]>;

interface PhysicsProjectEntry {
  id: string;
  title: string;
  apparatusId: PhysicsExpId;
  viewMode: 'apparatus' | 'codeblocks';
  specimenValue?: number;
  zeroErrorMm?: number;
  updatedAt: string;
}

const PHYSICS_APPARATUS_CARDS: Array<{
  id: PhysicsExpId;
  title: string;
  desc: string;
  icon: typeof Sliders;
}> = [
  { id: 'vernier', title: 'Vernier Callipers', desc: 'Fixed wire specimen, rotary wheel & loupe', icon: Sliders },
  { id: 'screw_gauge', title: 'Screw Gauge (Micrometer)', desc: 'Fixed sphere, ratchet dial & datum loupe', icon: Gauge },
  { id: 'spherometer', title: 'Spherometer', desc: 'Curved lens sagitta & circular disc dial', icon: Target },
  { id: 'pendulum', title: 'Simple Pendulum', desc: 'Oscillating bob & gravity verification', icon: Compass },
  { id: 'hookes_law', title: 'Hooke’s Law Apparatus', desc: 'Retort stand, coil spring & ruler loupe', icon: Activity },
  { id: 'stokes_law', title: 'Stokes’ Law & Viscosity', desc: 'Glass cylinder, glycerine & falling ball', icon: Layers },
  { id: 'resonance_tube', title: 'Acoustic Resonance Tube', desc: 'Water column, scale loupe & tuning fork', icon: Cpu },
];

function loadPhysicsProjects(userKey: string): PhysicsProjectEntry[] {
  try {
    const raw = localStorage.getItem(`asan_physics_projects_v1_${userKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function createEmptyObsStore(): ObservationTableStore {
  return {
    vernier: [{}, {}, {}],
    screw_gauge: [{}, {}, {}],
    spherometer: [{}, {}, {}],
    pendulum: [{}, {}, {}],
    hookes_law: [{}, {}, {}],
    stokes_law: [{}, {}, {}],
    resonance_tube: [{}, {}, {}],
  };
}

function loadObsStore(userKey: string): ObservationTableStore {
  const base = createEmptyObsStore();
  try {
    const raw = localStorage.getItem(`asan_physics_obs_rows_v1_${userKey}`);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<ObservationTableStore>;
    (Object.keys(base) as PhysicsExpId[]).forEach((expId) => {
      const savedRows = parsed?.[expId];
      if (Array.isArray(savedRows)) {
        base[expId] = [
          { ...(savedRows[0] || {}) },
          { ...(savedRows[1] || {}) },
          { ...(savedRows[2] || {}) },
        ];
      }
    });
  } catch {
    // ignore corrupted local storage
  }
  return base;
}

interface ExperimentObservationTableProps {
  expId: PhysicsExpId;
  rows: [ObservationRow, ObservationRow, ObservationRow];
  onUpdateCell: (rowIdx: 0 | 1 | 2, key: string, value: string) => void;
  onClearRows: () => void;
}

const ExperimentObservationTable: React.FC<ExperimentObservationTableProps> = ({
  expId,
  rows,
  onUpdateCell,
  onClearRows,
}) => {
  const columns = EXPERIMENT_OBS_COLUMNS[expId];
  const summaryCol = columns.find((c) => c.isSummary) || columns[columns.length - 1];

  const numericSummaries = rows
    .map((r) => {
      const raw = (r[summaryCol.key] || '').trim().replace(',', '.');
      if (!raw) return NaN;
      return Number(raw);
    })
    .filter((n) => Number.isFinite(n));

  const meanValue =
    numericSummaries.length > 0
      ? numericSummaries.reduce((acc, n) => acc + n, 0) / numericSummaries.length
      : null;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
            Experimental Observation Table (3 Manual Trials)
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Record your scale readings and calculated values directly into the 3 rows under each column heading.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs tabular-nums">
          {meanValue !== null && (
            <span className="font-mono font-semibold text-blue-700 dark:text-cyan-300">
              Mean ({summaryCol.heading}): {meanValue.toFixed(3)}
            </span>
          )}
          <button
            type="button"
            onClick={onClearRows}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <RefreshCcw className="h-3 w-3" />
            Clear 3 Rows
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[540px] border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <th className="py-2 pr-2 w-16">Trial #</th>
              {columns.map((col) => (
                <th key={col.key} className="py-2 px-1.5 whitespace-nowrap">
                  {col.heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
            {([0, 1, 2] as const).map((rowIdx) => (
              <tr key={rowIdx}>
                <td className="py-2 pr-2 font-mono font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                  Obs {rowIdx + 1}
                </td>
                {columns.map((col) => (
                  <td key={col.key} className="py-1.5 px-1.5">
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label={`Trial ${rowIdx + 1} ${col.heading}`}
                      value={rows[rowIdx]?.[col.key] || ''}
                      onChange={(e) => onUpdateCell(rowIdx, col.key, e.target.value)}
                      placeholder={col.placeholder || 'Enter value'}
                      className="w-full min-w-[84px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 tabular-nums"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

interface RotaryKnobProps {
  label: string;
  subtitle: string;
  value: number;
  min: number;
  max: number;
  step: number;
  mmPerTurn: number;
  accentColor?: string;
  touchingStop?: boolean;
  onChange: (nextVal: number) => void;
}

const RotaryKnobControl: React.FC<RotaryKnobProps> = ({
  label,
  subtitle,
  value,
  min,
  max,
  step,
  mmPerTurn,
  accentColor = '#0ea5e9',
  touchingStop = false,
  onChange,
}) => {
  const knobRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);
  const lastAngleRef = useRef<number | null>(null);
  const accumDeltaRef = useRef(0);
  const latestValueRef = useRef(value);
  latestValueRef.current = value;

  const angleFromPointer = useCallback((clientX: number, clientY: number): number | null => {
    const el = knobRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return Math.atan2(clientY - cy, clientX - cx);
  }, []);

  const applyDelta = useCallback(
    (deltaVal: number) => {
      const next = quantizeStep(clamp(latestValueRef.current + deltaVal, min, max), step);
      if (Math.abs(next - latestValueRef.current) >= step * 0.25) {
        onChange(next);
      }
    },
    [max, min, onChange, step]
  );

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      if (!draggingRef.current) return;
      const curAngle = angleFromPointer(e.clientX, e.clientY);
      if (curAngle === null || lastAngleRef.current === null) return;
      let diff = curAngle - lastAngleRef.current;
      if (diff > Math.PI) diff -= 2 * Math.PI;
      if (diff < -Math.PI) diff += 2 * Math.PI;
      lastAngleRef.current = curAngle;

      accumDeltaRef.current += (diff / (2 * Math.PI)) * mmPerTurn;
      const stepsCount = Math.trunc(accumDeltaRef.current / step);
      if (stepsCount !== 0) {
        const applied = stepsCount * step;
        accumDeltaRef.current -= applied;
        applyDelta(applied);
      }
    };

    const handleUp = () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      lastAngleRef.current = null;
      accumDeltaRef.current = 0;
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [angleFromPointer, applyDelta, mmPerTurn, step]);

  const rotationDeg = ((value % mmPerTurn) / mmPerTurn) * 360;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 p-3.5 flex flex-col sm:flex-row items-center gap-4">
      <div className="relative shrink-0 flex flex-col items-center">
        <svg
          ref={knobRef}
          viewBox="0 0 120 120"
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          onPointerDown={(e) => {
            e.preventDefault();
            draggingRef.current = true;
            lastAngleRef.current = angleFromPointer(e.clientX, e.clientY);
            accumDeltaRef.current = 0;
          }}
          onWheel={(e) => {
            e.preventDefault();
            applyDelta(e.deltaY < 0 ? step : -step);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
              e.preventDefault();
              applyDelta(step);
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
              e.preventDefault();
              applyDelta(-step);
            }
          }}
          className="w-28 h-28 cursor-grab active:cursor-grabbing select-none touch-none focus:outline-none"
        >
          <defs>
            <radialGradient id="knobMetal" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#e2e8f0" />
              <stop offset="55%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#334155" />
            </radialGradient>
            <radialGradient id="knobInner" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#090d16" />
            </radialGradient>
          </defs>

          {/* Outer graduated fixed bezel */}
          <circle cx="60" cy="60" r="56" fill="#0f172a" stroke="#334155" strokeWidth="2" />
          {Array.from({ length: 24 }).map((_, idx) => {
            const ang = (idx / 24) * 2 * Math.PI;
            const x1 = 60 + Math.cos(ang) * 51;
            const y1 = 60 + Math.sin(ang) * 51;
            const x2 = 60 + Math.cos(ang) * (idx % 2 === 0 ? 45 : 48);
            const y2 = 60 + Math.sin(ang) * (idx % 2 === 0 ? 45 : 48);
            return (
              <line
                key={idx}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={idx === 18 ? accentColor : '#64748b'}
                strokeWidth={idx % 2 === 0 ? 1.5 : 1}
              />
            );
          })}

          {/* Rotatable Knurled Wheel */}
          <g transform={`rotate(${rotationDeg.toFixed(2)} 60 60)`}>
            <circle cx="60" cy="60" r="42" fill="url(#knobMetal)" stroke="#cbd5e1" strokeWidth="1.2" />
            {Array.from({ length: 36 }).map((_, k) => {
              const ang = (k / 36) * 2 * Math.PI;
              const x1 = 60 + Math.cos(ang) * 37;
              const y1 = 60 + Math.sin(ang) * 37;
              const x2 = 60 + Math.cos(ang) * 42;
              const y2 = 60 + Math.sin(ang) * 42;
              return (
                <line
                  key={k}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#1e293b"
                  strokeWidth="1.4"
                />
              );
            })}
            <circle cx="60" cy="60" r="29" fill="url(#knobInner)" stroke="#475569" strokeWidth="1.5" />
            {/* Index pointer arm */}
            <line x1="60" y1="60" x2="60" y2="23" stroke={accentColor} strokeWidth="3" strokeLinecap="round" />
            <circle cx="60" cy="27" r="3" fill={accentColor} />
            <circle cx="60" cy="60" r="7" fill="#cbd5e1" />
          </g>
        </svg>
        <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
          <RotateCw className="h-3 w-3" />
          <span>Click &amp; drag circular dial</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="font-semibold text-slate-900 dark:text-slate-100">{label}</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</div>
          </div>
          <div className="text-right font-mono tabular-nums">
            <div className="font-bold text-slate-900 dark:text-white">
              {value.toFixed(decimalsForLc(step))} mm
            </div>
            {touchingStop && (
              <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                Jaw/Spindle Contact
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => applyDelta(-step * 10)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Minus className="h-3 w-3" />
            {(step * 10).toFixed(decimalsForLc(step))}
          </button>
          <button
            type="button"
            onClick={() => applyDelta(-step)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Minus className="h-3 w-3" />
            {step}
          </button>
          <button
            type="button"
            onClick={() => applyDelta(step)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Plus className="h-3 w-3" />
            {step}
          </button>
          <button
            type="button"
            onClick={() => applyDelta(step * 10)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Plus className="h-3 w-3" />
            {(step * 10).toFixed(decimalsForLc(step))}
          </button>
          <button
            type="button"
            onClick={() => onChange(min)}
            className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCcw className="h-3 w-3" />
            Close to Stop
          </button>
        </div>
      </div>
    </div>
  );
};

export const PhysicsLabView: React.FC = () => {
  const { dbUser } = useAuth();
  const userKey = dbUser?.email || 'guest';

  const [leastCounts, setLeastCounts] = useState<MeasurementLeastCounts>(() =>
    loadMeasurementLeastCounts(userKey)
  );

  useEffect(() => {
    setLeastCounts(loadMeasurementLeastCounts(userKey));
    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<{ userKey?: string; counts?: MeasurementLeastCounts }>).detail;
      if (detail?.counts && (!detail.userKey || detail.userKey === userKey)) {
        setLeastCounts(detail.counts);
      } else {
        setLeastCounts(loadMeasurementLeastCounts(userKey));
      }
    };
    window.addEventListener(MEASUREMENT_LEAST_COUNTS_UPDATED_EVENT, onUpdate);
    return () => window.removeEventListener(MEASUREMENT_LEAST_COUNTS_UPDATED_EVENT, onUpdate);
  }, [userKey]);

  const { subViewByApp, setAppSubView } = useSuperNav();
  const [physicsSection, setPhysicsSection] = useState<'home' | 'bench' | 'docs'>(() => {
    const sv = subViewByApp['physics-lab'];
    if (sv === 'docs') return 'docs';
    if (!sv || sv === 'home') return 'home';
    return 'bench';
  });
  const [activeExp, setActiveExp] = useState<PhysicsExpId>(() => {
    const sv = subViewByApp['physics-lab'];
    if (
      sv &&
      ['pendulum', 'vernier', 'screw_gauge', 'spherometer', 'hookes_law', 'stokes_law', 'resonance_tube'].includes(sv)
    ) {
      return sv as PhysicsExpId;
    }
    return 'vernier';
  });
  const [viewMode, setViewMode] = useState<'apparatus' | 'codeblocks'>(() =>
    subViewByApp['physics-lab:mode'] === 'codeblocks' ? 'codeblocks' : 'apparatus'
  );

  // Floating popups (Casio fx-82MS Calculator, Stopwatch, Timer) + 3-Mode Lab Suite
  const utilityTools = useWorkspaceUtilityTools(180 * 60_000);
  const [labMode, setLabMode] = useState<LabMode>('learning');
  const [fullMarksPromptOpen, setFullMarksPromptOpen] = useState(false);
  const [examConfig, setExamConfig] = useState<{ fullMarks: number; durationMin: number } | null>(null);
  const [selectedSetNumber, setSelectedSetNumber] = useState<number | null>(null);
  const [examPaper, setExamPaper] = useState<LabExamQuestion[]>([]);
  const [examSubTab, setExamSubTab] = useState<'paper' | 'bench' | 'booklet'>('paper');
  const [labNotebookOpen, setLabNotebookOpen] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    action: () => void;
  } | null>(null);
  const revealAnswers = labMode === 'learning';

  const superExpSub = subViewByApp['physics-lab'];
  const superModeSub = subViewByApp['physics-lab:mode'];
  useEffect(() => {
    if (superExpSub === 'home') {
      setPhysicsSection('home');
    } else if (superExpSub === 'docs') {
      setPhysicsSection('docs');
    } else if (
      superExpSub &&
      ['pendulum', 'vernier', 'screw_gauge', 'spherometer', 'hookes_law', 'stokes_law', 'resonance_tube'].includes(
        superExpSub
      )
    ) {
      setActiveExp(superExpSub as PhysicsExpId);
      setPhysicsSection('bench');
    } else if (superExpSub === 'bench' || superExpSub?.startsWith('mode:')) {
      setPhysicsSection('bench');
    }
  }, [superExpSub]);
  useEffect(() => {
    if (superModeSub === 'apparatus' || superModeSub === 'codeblocks') {
      setViewMode(superModeSub);
    }
  }, [superModeSub]);

  // Animation clocks
  const [animTime, setAnimTime] = useState<number>(0);
  const [isSimRunning, setIsSimRunning] = useState<boolean>(true);

  // Visual Scratch-Style Physics Blocks + JSON Script State
  const [physicsBlocks, setPhysicsBlocks] = useState<LabBlockNode[]>(INITIAL_PHYSICS_BLOCKS);
  const [codeScript, setCodeScript] = useState<string>(() =>
    JSON.stringify(
      {
        experiment: 'pendulum',
        parameters: {
          pendulumLength: 1.2,
          pendulumGravity: 9.81,
          pendulumAmplitudeDeg: 18,
        },
      },
      null,
      2
    )
  );
  const [codeStatus, setCodeStatus] = useState<string | null>(null);

  // 1. Simple Pendulum State
  const [pendulumLength, setPendulumLength] = useState<number>(1.2);
  const [pendulumGravity, setPendulumGravity] = useState<number>(9.81);
  const [pendulumAmplitudeDeg, setPendulumAmplitudeDeg] = useState<number>(18);
  const timePeriod = 2 * Math.PI * Math.sqrt(pendulumLength / Math.max(0.1, pendulumGravity));

  const dbUserKey = dbUser?.uid || 'guest';

  // Saved Physics Lab Project Sessions (localStorage + DB)
  const [savedPhysicsProjects, setSavedPhysicsProjects] = useState<PhysicsProjectEntry[]>(() => {
    const hydrated = getHydratedWorkspaceState<PhysicsProjectEntry[]>(dbUserKey, 'physics_projects');
    return Array.isArray(hydrated) ? hydrated : loadPhysicsProjects(userKey);
  });

  // 3-Row Manual Observation Log persisted per user (localStorage + DB)
  const [obsStore, setObsStore] = useState<ObservationTableStore>(() => {
    const hydrated = getHydratedWorkspaceState<ObservationTableStore>(dbUserKey, 'physics_obs_rows');
    return hydrated ? { ...createEmptyObsStore(), ...hydrated } : loadObsStore(userKey);
  });

  useEffect(() => {
    const refreshFromStore = () => {
      const hydrated = getHydratedWorkspaceState<ObservationTableStore>(dbUserKey, 'physics_obs_rows');
      if (hydrated) {
        setObsStore({ ...createEmptyObsStore(), ...hydrated });
      } else {
        setObsStore(loadObsStore(userKey));
      }
      const hydratedProjects = getHydratedWorkspaceState<PhysicsProjectEntry[]>(dbUserKey, 'physics_projects');
      if (Array.isArray(hydratedProjects)) {
        setSavedPhysicsProjects(hydratedProjects);
      } else {
        setSavedPhysicsProjects(loadPhysicsProjects(userKey));
      }
    };
    refreshFromStore();
    window.addEventListener(WORKSPACE_STATES_HYDRATED_EVENT, refreshFromStore);
    return () => window.removeEventListener(WORKSPACE_STATES_HYDRATED_EVENT, refreshFromStore);
  }, [userKey, dbUserKey]);

  const persistPhysicsProjects = useCallback(
    (next: PhysicsProjectEntry[]) => {
      setSavedPhysicsProjects(next);
      try {
        localStorage.setItem(`asan_physics_projects_v1_${userKey}`, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      saveWorkspaceStateToDb(dbUserKey, 'physics_projects', next, { isGuest: dbUserKey === 'guest' });
    },
    [userKey, dbUserKey]
  );

  const handleUpdateObsCell = useCallback(
    (expId: PhysicsExpId, rowIdx: 0 | 1 | 2, key: string, value: string) => {
      setObsStore((prev) => {
        const nextRows: [ObservationRow, ObservationRow, ObservationRow] = [
          { ...prev[expId][0] },
          { ...prev[expId][1] },
          { ...prev[expId][2] },
        ];
        nextRows[rowIdx][key] = value;
        const next = { ...prev, [expId]: nextRows };
        try {
          localStorage.setItem(`asan_physics_obs_rows_v1_${userKey}`, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        saveWorkspaceStateToDb(dbUserKey, 'physics_obs_rows', next, { isGuest: dbUserKey === 'guest' });
        return next;
      });
    },
    [userKey, dbUserKey]
  );

  const handleClearObsRows = useCallback(
    (expId: PhysicsExpId) => {
      setPendingConfirm({
        title: 'Clear Observation Table Rows',
        message: 'Are you sure you want to clear all recorded observation rows for this Physics practical?',
        confirmLabel: 'Clear Rows',
        action: () => {
          setObsStore((prev) => {
            const next = {
              ...prev,
              [expId]: [{}, {}, {}] as [ObservationRow, ObservationRow, ObservationRow],
            };
            try {
              localStorage.setItem(`asan_physics_obs_rows_v1_${userKey}`, JSON.stringify(next));
            } catch {
              // ignore
            }
            saveWorkspaceStateToDb(dbUserKey, 'physics_obs_rows', next, { isGuest: dbUserKey === 'guest' });
            return next;
          });
        },
      });
    },
    [userKey, dbUserKey]
  );

  // 2. Vernier Callipers State (Randomized Specimen + Partially Closed Reset Near 0 Lock + Random Zero Error + Scrollable Loupe)
  const vernierLc = leastCounts.vernierMm || DEFAULT_MEASUREMENT_LEAST_COUNTS.vernierMm;
  const [vernierObjectTrueMm, setVernierObjectTrueMm] = useState<number>(() =>
    rollRandomSpecimenMm(4.4, 15.2, Math.max(vernierLc, 0.1))
  );
  const [vernierObjectPlaced, setVernierObjectPlaced] = useState<boolean>(false);
  const [vernierSampleMode, setVernierSampleMode] = useState<'normal' | 'experiment_sample'>('experiment_sample');
  const [vernierRandomZeMm, setVernierRandomZeMm] = useState<number>(() =>
    rollRandomZeroErrorMm(vernierLc, 9)
  );
  const [vernierJawGapMm, setVernierJawGapMm] = useState<number>(() => rollNearZeroGapMm(vernierLc));
  // Horizontal position along the scale (mm) currently under the Vernier optical magnifying glass
  const [vernierLoupePanMm, setVernierLoupePanMm] = useState<number>(0.4);
  const vernierLoupeDragRef = useRef<{ active: boolean; startX: number; startPan: number }>({
    active: false,
    startX: 0,
    startPan: 0.4,
  });

  const vernierZeroErrorMm = vernierSampleMode === 'normal' ? 0 : vernierRandomZeMm;

  const vernierEffectiveGapMm = vernierObjectPlaced
    ? Math.max(vernierObjectTrueMm, vernierJawGapMm)
    : Math.max(0, vernierJawGapMm);

  const vernierObservedMm = quantizeStep(vernierEffectiveGapMm + vernierZeroErrorMm, vernierLc);
  const vernierCorrectedMm = quantizeStep(vernierObservedMm - vernierZeroErrorMm, vernierLc);
  const vernierDivCount = Math.max(5, Math.min(50, Math.round(1 / vernierLc)));
  const vernierMsrMm = Math.floor(vernierObservedMm + 1e-9);
  const vernierCoincideDiv = Math.max(
    0,
    Math.min(
      vernierDivCount - 1,
      Math.round((vernierObservedMm - vernierMsrMm) / vernierLc)
    )
  );
  const vernierTouchingObject =
    vernierObjectPlaced && Math.abs(vernierEffectiveGapMm - vernierObjectTrueMm) < vernierLc * 0.6;
  const wireRadiusMm = Math.max(0, vernierCorrectedMm / 2);

  // 3. Screw Gauge State (Randomized Metallic Bob + Partially Closed Reset + Random Zero Error + Scrollable Loupe)
  const screwLc = leastCounts.screwGaugeMm || DEFAULT_MEASUREMENT_LEAST_COUNTS.screwGaugeMm;
  const [screwObjectTrueMm, setScrewObjectTrueMm] = useState<number>(() =>
    rollRandomSpecimenMm(3.4, 11.8, Math.max(screwLc, 0.02))
  );
  const [screwObjectPlaced, setScrewObjectPlaced] = useState<boolean>(false);
  const [screwSampleMode, setScrewSampleMode] = useState<'normal' | 'experiment_sample'>('experiment_sample');
  const [screwRandomZeMm, setScrewRandomZeMm] = useState<number>(() =>
    rollRandomZeroErrorMm(screwLc, 14)
  );
  const [screwGapMm, setScrewGapMm] = useState<number>(() =>
    quantizeStep(0.15 + Math.random() * 0.35, screwLc)
  );
  const [screwLoupeDivOffset, setScrewLoupeDivOffset] = useState<number>(0);

  const screwZeroErrorMm = screwSampleMode === 'normal' ? 0 : screwRandomZeMm;

  const screwEffectiveGapMm = screwObjectPlaced
    ? Math.max(screwObjectTrueMm, screwGapMm)
    : Math.max(0, screwGapMm);

  const screwObservedMm = quantizeStep(screwEffectiveGapMm + screwZeroErrorMm, screwLc);
  const screwCorrectedMm = quantizeStep(screwObservedMm - screwZeroErrorMm, screwLc);
  const screwPitchMm = screwLc <= 0.005 ? 0.5 : 1.0;
  const screwCircularCount = Math.max(20, Math.min(200, Math.round(screwPitchMm / screwLc)));
  const screwPsrMm = Math.floor((screwObservedMm + 1e-9) / screwPitchMm) * screwPitchMm;
  const screwCircularDiv =
    ((Math.round((screwObservedMm - screwPsrMm) / screwLc) % screwCircularCount) +
      screwCircularCount) %
    screwCircularCount;
  const screwTouchingObject =
    screwObjectPlaced && Math.abs(screwEffectiveGapMm - screwObjectTrueMm) < screwLc * 0.6;

  // 4. Spherometer State (Randomized Convex Lens Sagitta + Place/Remove + Random Zero Error + Scrollable Loupe)
  const spheroLcMm = leastCounts.spherometerMm || DEFAULT_MEASUREMENT_LEAST_COUNTS.spherometerMm;
  const [spheroTrueSagittaMm, setSpheroTrueSagittaMm] = useState<number>(() =>
    rollRandomSpecimenMm(1.6, 4.4, Math.max(spheroLcMm, 0.02))
  );
  const [spheroLensPlaced, setSpheroLensPlaced] = useState<boolean>(false);
  const [spheroSampleMode, setSpheroSampleMode] = useState<'normal' | 'experiment_sample'>('experiment_sample');
  const [spheroRandomZeMm, setSpheroRandomZeMm] = useState<number>(() =>
    rollRandomZeroErrorMm(spheroLcMm, 12)
  );
  const [spherometerLegDist, setSpherometerLegDist] = useState<number>(5.0); // cm
  const [spheroScrewTipMm, setSpheroScrewTipMm] = useState<number>(() =>
    quantizeStep(0.15 + Math.random() * 0.35, spheroLcMm)
  );
  const [spheroLoupeScrollOffset, setSpheroLoupeScrollOffset] = useState<number>(0);

  const spheroZeroErrorMm = spheroSampleMode === 'normal' ? 0 : spheroRandomZeMm;

  const spheroEffectiveTipMm = spheroLensPlaced
    ? Math.max(spheroTrueSagittaMm, spheroScrewTipMm)
    : Math.max(0, spheroScrewTipMm);

  const spheroObservedMm = quantizeStep(spheroEffectiveTipMm + spheroZeroErrorMm, spheroLcMm);
  const spheroCorrectedMm = quantizeStep(spheroObservedMm - spheroZeroErrorMm, spheroLcMm);
  const spherometerShedHeightCm = Math.max(0.01, spheroCorrectedMm / 10);
  const spheroTouchingLens =
    spheroLensPlaced && Math.abs(spheroEffectiveTipMm - spheroTrueSagittaMm) < spheroLcMm * 0.6;
  const radiusOfCurvature =
    (spherometerLegDist * spherometerLegDist) / (6 * spherometerShedHeightCm) +
    spherometerShedHeightCm / 2;
  const estimatedFocalLength = radiusOfCurvature / 2;

  // 5. Hooke's Law State (Scale least count synced + Damped Harmonic Oscillator + Scrollable Scale Loupe)
  const scaleLcMm = leastCounts.scaleMm || DEFAULT_MEASUREMENT_LEAST_COUNTS.scaleMm;
  const [springConstant, setSpringConstant] = useState<number>(30); // N/m
  const [appliedLoadKg, setAppliedLoadKg] = useState<number>(0.6); // kg
  const loadForce = appliedLoadKg * 9.81;
  const rawExtensionCm = (loadForce / springConstant) * 100;
  const springExtensionCm = quantizeStep(rawExtensionCm, scaleLcMm / 10);
  const springNaturalPeriodSec = 2 * Math.PI * Math.sqrt(Math.max(0.05, appliedLoadKg) / springConstant);
  const [springOscSustained, setSpringOscSustained] = useState<boolean>(false);
  const [hookesLoupePanOffsetCm, setHookesLoupePanOffsetCm] = useState<number>(0);
  const [liveSpringExtCm, setLiveSpringExtCm] = useState<number>(springExtensionCm);
  const springOscRef = useRef<{
    eqCm: number;
    ampCm: number;
    startedAt: number;
    active: boolean;
    omega: number;
  }>({
    eqCm: springExtensionCm,
    ampCm: 0,
    startedAt: 0,
    active: false,
    omega: Math.min(18, Math.sqrt(springConstant / Math.max(0.1, appliedLoadKg))),
  });
  const liveSpringExtRef = useRef<number>(liveSpringExtCm);
  liveSpringExtRef.current = liveSpringExtCm;
  const prevSpringEqRef = useRef<number>(springExtensionCm);
  const prevSpringExpActiveRef = useRef<boolean>(false);

  const triggerSpringOscillation = useCallback(
    (initialAmpCm: number, targetEqCm: number) => {
      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const omega = Math.min(18, Math.sqrt(springConstant / Math.max(0.1, appliedLoadKg)));
      if (reducedMotion || Math.abs(initialAmpCm) < 0.02) {
        springOscRef.current = {
          eqCm: targetEqCm,
          ampCm: 0,
          startedAt: performance.now(),
          active: false,
          omega,
        };
        setLiveSpringExtCm(targetEqCm);
        return;
      }
      springOscRef.current = {
        eqCm: targetEqCm,
        ampCm: initialAmpCm,
        startedAt: performance.now(),
        active: true,
        omega,
      };
    },
    [springConstant, appliedLoadKg]
  );

  // Trigger realistic damped spring bounce whenever equilibrium extension changes or Hooke's Law opens
  useEffect(() => {
    const openingHookes = activeExp === 'hookes_law' && !prevSpringExpActiveRef.current;
    prevSpringExpActiveRef.current = activeExp === 'hookes_law';

    if (openingHookes) {
      prevSpringEqRef.current = springExtensionCm;
      const dropAmp = -Math.max(2.5, Math.min(8, springExtensionCm * 0.25));
      triggerSpringOscillation(dropAmp, springExtensionCm);
      return;
    }

    if (Math.abs(springExtensionCm - prevSpringEqRef.current) > 0.001) {
      prevSpringEqRef.current = springExtensionCm;
      const currentPos = liveSpringExtRef.current;
      const amp = currentPos - springExtensionCm;
      triggerSpringOscillation(
        Math.abs(amp) < 0.5 ? -Math.max(1.8, Math.min(6, springExtensionCm * 0.15)) : amp,
        springExtensionCm
      );
    }
  }, [activeExp, springExtensionCm, triggerSpringOscillation]);

  // Restart gentle sustained oscillation if user enables Sustained SHM while at rest
  useEffect(() => {
    if (springOscSustained && !springOscRef.current.active) {
      const amp = Math.max(2.4, Math.min(8, springExtensionCm * 0.22));
      triggerSpringOscillation(amp, springExtensionCm);
    } else if (!springOscSustained && springOscRef.current.active) {
      springOscRef.current.startedAt = performance.now();
      springOscRef.current.ampCm = liveSpringExtRef.current - springExtensionCm;
    }
  }, [springOscSustained, springExtensionCm, triggerSpringOscillation]);

  // 6. Stokes' Law State
  const [ballRadiusMm, setBallRadiusMm] = useState<number>(2.5);
  const [ballDropProgress, setBallDropProgress] = useState<number>(0);
  const [ballDropActive] = useState<boolean>(true);
  const ballRadiusM = ballRadiusMm / 1000;
  const densityBall = 7800;
  const densityGlycerine = 1260;
  const viscosityGlycerine = 1.41;
  const terminalVelocity =
    (2 * ballRadiusM * ballRadiusM * (densityBall - densityGlycerine) * 9.81) /
    (9 * viscosityGlycerine);

  // 7. Resonance Tube State
  const [tuningFrequencyHz, setTuningFrequencyHz] = useState<number>(512);
  const speedOfSound = 343;
  const expectedWaveLength = speedOfSound / tuningFrequencyHz;
  const firstResonanceLengthCm = (expectedWaveLength / 4) * 100;
  const [waterLevelCm, setWaterLevelCm] = useState<number>(16.8);
  const [resonanceLoupeOffsetCm, setResonanceLoupeOffsetCm] = useState<number>(0);
  const quantizedWaterCm = quantizeStep(waterLevelCm, scaleLcMm / 10);
  const isResonating = Math.abs(quantizedWaterCm - firstResonanceLengthCm) < 1.5;

  const physicsPairController = useDevicePairSync({
    appKey: 'physics-lab',
    getSnapshot: () => ({
      physicsSection,
      viewMode,
      activeExp,
      isSimRunning,
      pendulumLength,
      pendulumGravity,
      pendulumAmplitudeDeg,
      vernierObjectPlaced,
      vernierJawGapMm,
      screwObjectPlaced,
      screwGapMm,
      spheroLensPlaced,
      spheroScrewTipMm,
      springConstant,
      appliedLoadKg,
      ballRadiusMm,
      tuningFrequencyHz,
      waterLevelCm,
      obsStore,
    }),
    applySnapshot: (snap) => {
      if (!snap || typeof snap !== 'object') return;
      if (snap.physicsSection) setPhysicsSection(snap.physicsSection);
      if (snap.viewMode) setViewMode(snap.viewMode);
      if (snap.activeExp) setActiveExp(snap.activeExp);
      if (typeof snap.isSimRunning === 'boolean') setIsSimRunning(snap.isSimRunning);
      if (typeof snap.pendulumLength === 'number') setPendulumLength(snap.pendulumLength);
      if (typeof snap.pendulumGravity === 'number') setPendulumGravity(snap.pendulumGravity);
      if (typeof snap.pendulumAmplitudeDeg === 'number') setPendulumAmplitudeDeg(snap.pendulumAmplitudeDeg);
      if (typeof snap.vernierObjectPlaced === 'boolean') setVernierObjectPlaced(snap.vernierObjectPlaced);
      if (typeof snap.vernierJawGapMm === 'number') setVernierJawGapMm(snap.vernierJawGapMm);
      if (typeof snap.screwObjectPlaced === 'boolean') setScrewObjectPlaced(snap.screwObjectPlaced);
      if (typeof snap.screwGapMm === 'number') setScrewGapMm(snap.screwGapMm);
      if (typeof snap.spheroLensPlaced === 'boolean') setSpheroLensPlaced(snap.spheroLensPlaced);
      if (typeof snap.spheroScrewTipMm === 'number') setSpheroScrewTipMm(snap.spheroScrewTipMm);
      if (typeof snap.springConstant === 'number') setSpringConstant(snap.springConstant);
      if (typeof snap.appliedLoadKg === 'number') setAppliedLoadKg(snap.appliedLoadKg);
      if (typeof snap.ballRadiusMm === 'number') setBallRadiusMm(snap.ballRadiusMm);
      if (typeof snap.tuningFrequencyHz === 'number') setTuningFrequencyHz(snap.tuningFrequencyHz);
      if (typeof snap.waterLevelCm === 'number') setWaterLevelCm(snap.waterLevelCm);
      if (snap.obsStore && typeof snap.obsStore === 'object') setObsStore(snap.obsStore);
    },
    stateDeps: [
      physicsSection,
      viewMode,
      activeExp,
      isSimRunning,
      pendulumLength,
      pendulumGravity,
      pendulumAmplitudeDeg,
      vernierObjectPlaced,
      vernierJawGapMm,
      screwObjectPlaced,
      screwGapMm,
      spheroLensPlaced,
      spheroScrewTipMm,
      springConstant,
      appliedLoadKg,
      ballRadiusMm,
      tuningFrequencyHz,
      waterLevelCm,
      obsStore,
    ],
  });

  // Enforce specimen collision when placing objects & provide partial-close near-0 reset
  const handleToggleVernierObject = (place: boolean) => {
    setVernierObjectPlaced(place);
    if (place) {
      const targetGap = clamp(
        Math.max(vernierJawGapMm, quantizeStep(vernierObjectTrueMm + 1.4, vernierLc)),
        vernierObjectTrueMm,
        22
      );
      setVernierJawGapMm(targetGap);
      setVernierLoupePanMm(clamp(vernierObjectTrueMm, -1, 24));
    }
  };

  const handleResetVernierNearZero = (randomizeSpecimenToo = false) => {
    const nextObjectSize = randomizeSpecimenToo
      ? rollRandomSpecimenMm(4.4, 15.2, Math.max(vernierLc, 0.1))
      : vernierObjectTrueMm;
    if (randomizeSpecimenToo) {
      setVernierObjectTrueMm(nextObjectSize);
    }
    const nextZe = rollRandomZeroErrorMm(vernierLc, 9);
    const nextNearZero = rollNearZeroGapMm(vernierLc);
    setVernierObjectPlaced(false);
    setVernierSampleMode('experiment_sample');
    setVernierRandomZeMm(nextZe);
    setVernierJawGapMm(nextNearZero);
    setVernierLoupePanMm(clamp(nextNearZero + nextZe, -1.2, 24));
  };

  const handleToggleScrewObject = (place: boolean) => {
    setScrewObjectPlaced(place);
    if (place) {
      setScrewGapMm(
        clamp(Math.max(screwGapMm, quantizeStep(screwObjectTrueMm + 0.8, screwLc)), screwObjectTrueMm, 20)
      );
      setScrewLoupeDivOffset(0);
    }
  };

  const handleResetScrewNearZero = (randomizeSpecimenToo = false) => {
    if (randomizeSpecimenToo) {
      setScrewObjectTrueMm(rollRandomSpecimenMm(3.4, 11.8, Math.max(screwLc, 0.02)));
    }
    setScrewObjectPlaced(false);
    setScrewSampleMode('experiment_sample');
    setScrewRandomZeMm(rollRandomZeroErrorMm(screwLc, 14));
    setScrewGapMm(quantizeStep(0.15 + Math.random() * 0.35, screwLc));
    setScrewLoupeDivOffset(0);
  };

  const handleToggleSpheroLens = (place: boolean) => {
    setSpheroLensPlaced(place);
    if (place) {
      setSpheroScrewTipMm(
        clamp(Math.max(spheroScrewTipMm, quantizeStep(spheroTrueSagittaMm + 0.6, spheroLcMm)), spheroTrueSagittaMm, 8)
      );
      setSpheroLoupeScrollOffset(0);
    }
  };

  const handleResetSpheroNearZero = (randomizeSpecimenToo = false) => {
    if (randomizeSpecimenToo) {
      setSpheroTrueSagittaMm(rollRandomSpecimenMm(1.6, 4.4, Math.max(spheroLcMm, 0.02)));
    }
    setSpheroLensPlaced(false);
    setSpheroSampleMode('experiment_sample');
    setSpheroRandomZeMm(rollRandomZeroErrorMm(spheroLcMm, 12));
    setSpheroScrewTipMm(quantizeStep(0.15 + Math.random() * 0.35, spheroLcMm));
    setSpheroLoupeScrollOffset(0);
  };

  // Contributed Physics practical specs & Practice prompts synced from Contributors' Console
  const [contribPhysicsExps, setContribPhysicsExps] = useState<ContributorPhysicsExperiment[]>([]);
  const [contribPracticePrompts, setContribPracticePrompts] = useState<ContributorPracticePrompt[]>([]);

  useEffect(() => {
    let active = true;
    void fetchPublicContributorModules().then((bundle) => {
      if (active) {
        setContribPhysicsExps(bundle.physicsExps || []);
        setContribPracticePrompts(bundle.practicePrompts || []);
      }
    });
    const onUpdated = (evt: Event) => {
      const detail = (evt as CustomEvent<ContributorModulesBundle>).detail;
      if (detail) {
        if (Array.isArray(detail.physicsExps)) setContribPhysicsExps(detail.physicsExps);
        if (Array.isArray(detail.practicePrompts)) setContribPracticePrompts(detail.practicePrompts);
      }
    };
    window.addEventListener(CONTRIBUTOR_MODULES_UPDATED_EVENT, onUpdated);
    return () => {
      active = false;
      window.removeEventListener(CONTRIBUTOR_MODULES_UPDATED_EVENT, onUpdated);
    };
  }, []);

  const loadSpecimenOntoApparatus = (
    apparatusId: PhysicsExpId,
    specimenValue?: number,
    zeroErrorMm?: number
  ) => {
    setActiveExp(apparatusId);
    setViewMode('apparatus');
    setPhysicsSection('bench');
    setAppSubView('physics-lab', apparatusId, { triggerAction: false });
    const val = Number(specimenValue);
    if (apparatusId === 'vernier') {
      if (Number.isFinite(val) && specimenValue !== undefined) {
        setVernierObjectTrueMm(clamp(val, 2, 20));
        setVernierObjectPlaced(true);
        setVernierJawGapMm(clamp(val, 2, 22));
      }
      if (zeroErrorMm !== undefined && Number.isFinite(zeroErrorMm)) {
        setVernierSampleMode('experiment_sample');
        setVernierRandomZeMm(zeroErrorMm);
      } else {
        setVernierSampleMode('normal');
      }
    } else if (apparatusId === 'screw_gauge') {
      if (Number.isFinite(val) && specimenValue !== undefined) {
        setScrewObjectTrueMm(clamp(val, 0.5, 18));
        setScrewObjectPlaced(true);
        setScrewGapMm(clamp(val, 0.5, 20));
      }
      if (zeroErrorMm !== undefined && Number.isFinite(zeroErrorMm)) {
        setScrewSampleMode('experiment_sample');
        setScrewRandomZeMm(zeroErrorMm);
      } else {
        setScrewSampleMode('normal');
      }
    } else if (apparatusId === 'spherometer') {
      if (Number.isFinite(val) && specimenValue !== undefined) {
        setSpheroTrueSagittaMm(clamp(val, 0.5, 7));
        setSpheroLensPlaced(true);
        setSpheroScrewTipMm(clamp(val, 0.5, 8));
      }
      if (zeroErrorMm !== undefined && Number.isFinite(zeroErrorMm)) {
        setSpheroSampleMode('experiment_sample');
        setSpheroRandomZeMm(zeroErrorMm);
      } else {
        setSpheroSampleMode('normal');
      }
    } else if (apparatusId === 'pendulum' && Number.isFinite(val) && specimenValue !== undefined) {
      setPendulumLength(clamp(val, 0.3, 3.0));
    } else if (apparatusId === 'hookes_law' && Number.isFinite(val) && specimenValue !== undefined) {
      setSpringConstant(clamp(val, 10, 120));
    } else if (apparatusId === 'stokes_law' && Number.isFinite(val) && specimenValue !== undefined) {
      setBallRadiusMm(clamp(val, 1, 8));
    } else if (apparatusId === 'resonance_tube' && Number.isFinite(val) && specimenValue !== undefined) {
      setTuningFrequencyHz(clamp(val, 128, 1024));
    }
  };

  const applyContributedPhysicsExp = (exp: ContributorPhysicsExperiment) => {
    loadSpecimenOntoApparatus(exp.apparatusId as PhysicsExpId, exp.specimenValue, exp.zeroErrorMm);
    setCodeStatus(`Loaded contributed practical "${exp.title}" onto ${exp.apparatusId}.`);
    setTimeout(() => setCodeStatus(null), 4000);
  };

  const handleSelectLabMode = (next: LabMode) => {
    if (next === 'exam') {
      setFullMarksPromptOpen(true);
      return;
    }
    setLabMode(next);
    setExamConfig(null);
    setSelectedSetNumber(null);
    setExamPaper([]);
    if (next === 'practice') {
      setPhysicsSection('bench');
      setViewMode('apparatus');
    }
  };

  const handleConfirmExamSetup = (fullMarks: number, durationMin: number) => {
    setFullMarksPromptOpen(false);
    setLabMode('exam');
    setExamConfig({ fullMarks, durationMin });
    setSelectedSetNumber(null);
    setExamPaper([]);
    setExamSubTab('paper');
    setViewMode('apparatus');
    setPhysicsSection('bench');
  };

  const handleSelectBlindSet = (setNum: number) => {
    if (!examConfig) return;
    const generated = buildPhysicsExamPaperForSet(setNum, examConfig.fullMarks, contribPhysicsExps);
    setSelectedSetNumber(setNum);
    setExamPaper(generated);
    setExamSubTab('paper');
    const first = generated[0];
    if (first?.apparatusId) {
      loadSpecimenOntoApparatus(
        first.apparatusId as PhysicsExpId,
        first.specimenValue,
        first.zeroErrorMm
      );
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (matchesScopedStudioShortcut(e, 'labModeLearning', userKey)) {
        e.preventDefault();
        handleSelectLabMode('learning');
      } else if (matchesScopedStudioShortcut(e, 'labModePractice', userKey)) {
        e.preventDefault();
        handleSelectLabMode('practice');
      } else if (matchesScopedStudioShortcut(e, 'labModeExam', userKey)) {
        e.preventDefault();
        handleSelectLabMode('exam');
      } else if (matchesScopedStudioShortcut(e, 'labResetBench', userKey)) {
        e.preventDefault();
        if (activeExp === 'vernier') handleResetVernierNearZero(false);
        else if (activeExp === 'screw_gauge') handleResetScrewNearZero(false);
        else if (activeExp === 'spherometer') handleResetSpheroNearZero(false);
        else {
          setIsSimRunning(false);
          setAnimTime(0);
        }
      } else if (matchesScopedStudioShortcut(e, 'labToggleNotebook', userKey)) {
        e.preventDefault();
        if (labMode === 'exam') {
          setExamSubTab((prev) => (prev === 'booklet' ? 'bench' : 'booklet'));
        } else {
          setPhysicsSection((prev) => (prev === 'docs' ? 'bench' : 'docs'));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Continuous animation loop for pendulum + Hooke's law damped harmonic oscillator
  useEffect(() => {
    let frameId = 0;
    let lastTs = performance.now();
    const loop = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      if (isSimRunning) {
        setAnimTime((t) => t + dt);
        const osc = springOscRef.current;
        if (osc.active && activeExp === 'hookes_law') {
          const elapsedSec = Math.max(0, (now - osc.startedAt) / 1000);
          const damping = springOscSustained ? 0 : 0.78;
          const decay = Math.exp(-damping * elapsedSec);
          const disp = osc.ampCm * decay * Math.cos(osc.omega * elapsedSec);
          if (!springOscSustained && Math.abs(osc.ampCm * decay) < 0.018 && elapsedSec > 0.25) {
            osc.active = false;
            setLiveSpringExtCm(osc.eqCm);
          } else {
            setLiveSpringExtCm(Math.max(0, osc.eqCm + disp));
          }
        }
      } else {
        // Shift start timestamp smoothly while paused so resuming doesn't jump ahead
        if (springOscRef.current.active) {
          springOscRef.current.startedAt += dt * 1000;
        }
      }
      frameId = requestAnimationFrame(loop);
    };
    frameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frameId);
  }, [isSimRunning, activeExp, springOscSustained]);

  // Stokes law ball fall animation
  useEffect(() => {
    if (!ballDropActive || !isSimRunning) return;
    const interval = setInterval(() => {
      setBallDropProgress((p) => (p >= 1 ? 0 : p + 0.015));
    }, 40);
    return () => clearInterval(interval);
  }, [ballDropActive, isSimRunning]);

  const currentPendulumAngleRad =
    ((pendulumAmplitudeDeg * Math.PI) / 180) *
    Math.cos((2 * Math.PI * animTime) / timePeriod);

  const PHYSICS_APPARATUS_PRESETS = [
    {
      id: 'pendulum' as PhysicsExpId,
      name: 'Simple Pendulum Oscillations',
      signature: 'apparatus.pendulum.run({ pendulumLength, pendulumGravity, pendulumAmplitudeDeg })',
      payload: {
        apparatus: 'apparatus.pendulum',
        experiment: 'pendulum',
        parameters: {
          pendulumLength: 1.25,
          pendulumGravity: 9.81,
          pendulumAmplitudeDeg: 15,
        },
      },
    },
    {
      id: 'vernier' as PhysicsExpId,
      name: 'Vernier Callipers Thin Wire Radius',
      signature: 'apparatus.vernier.measureWire({ mainScaleMm, vernierCoincide })',
      payload: {
        apparatus: 'apparatus.vernier',
        experiment: 'vernier',
        parameters: { mainScaleMm: 6.0, vernierCoincide: 7 },
      },
    },
    {
      id: 'screw_gauge' as PhysicsExpId,
      name: 'Screw Gauge Micrometer Bob Diameter',
      signature: 'apparatus.screwGauge.measureBob({ pitchScaleMm, circularDiv })',
      payload: {
        apparatus: 'apparatus.screwGauge',
        experiment: 'screw_gauge',
        parameters: { pitchScaleMm: 6.0, circularDiv: 45 },
      },
    },
    {
      id: 'spherometer' as PhysicsExpId,
      name: 'Spherometer Lens Curvature & Focal Length',
      signature: 'apparatus.spherometer.computeCurvature({ spherometerLegDist, spherometerShedHeight })',
      payload: {
        apparatus: 'apparatus.spherometer',
        experiment: 'spherometer',
        parameters: { spherometerLegDist: 5.0, spherometerShedHeight: 0.28 },
      },
    },
    {
      id: 'hookes_law' as PhysicsExpId,
      name: 'Hooke’s Law Helical Spring Elasticity',
      signature: 'apparatus.hookesLaw.applyLoad({ springConstant, appliedLoadKg })',
      payload: {
        apparatus: 'apparatus.hookesLaw',
        experiment: 'hookes_law',
        parameters: { springConstant: 35, appliedLoadKg: 0.75 },
      },
    },
    {
      id: 'stokes_law' as PhysicsExpId,
      name: 'Stokes’ Law Viscosity of Glycerine',
      signature: 'apparatus.stokesLaw.dropBall({ ballRadiusMm })',
      payload: {
        apparatus: 'apparatus.stokesLaw',
        experiment: 'stokes_law',
        parameters: { ballRadiusMm: 3.0 },
      },
    },
    {
      id: 'resonance_tube' as PhysicsExpId,
      name: 'Resonance Tube Acoustic Standing Waves',
      signature: 'apparatus.resonanceTube.tuneAcoustics({ tuningFrequencyHz, waterLevelCm })',
      payload: {
        apparatus: 'apparatus.resonanceTube',
        experiment: 'resonance_tube',
        parameters: { tuningFrequencyHz: 512, waterLevelCm: 16.8 },
      },
    },
  ];

  const handleRunPhysicsCode = (overrideJson?: string) => {
    try {
      const parsed = JSON.parse(overrideJson ?? codeScript);
      const targetExp =
        parsed.experiment ||
        (parsed.apparatus ? parsed.apparatus.replace('apparatus.', '') : null);
      if (
        targetExp &&
        ['pendulum', 'vernier', 'screw_gauge', 'spherometer', 'hookes_law', 'stokes_law', 'resonance_tube'].includes(
          targetExp
        )
      ) {
        setActiveExp(targetExp as PhysicsExpId);
      }
      if (parsed.parameters) {
        const p = parsed.parameters;
        if (p.pendulumLength !== undefined) setPendulumLength(Number(p.pendulumLength));
        if (p.pendulumGravity !== undefined) setPendulumGravity(Number(p.pendulumGravity));
        if (p.pendulumAmplitudeDeg !== undefined) setPendulumAmplitudeDeg(Number(p.pendulumAmplitudeDeg));
        if (p.mainScaleMm !== undefined || p.vernierCoincide !== undefined) {
          const msr = Number(p.mainScaleMm ?? 6);
          const vsd = Number(p.vernierCoincide ?? 7);
          const target = msr + vsd * vernierLc;
          setVernierJawGapMm(clamp(target, vernierObjectPlaced ? vernierObjectTrueMm : 0, 22));
        }
        if (p.pitchScaleMm !== undefined || p.circularDiv !== undefined) {
          const psr = Number(p.pitchScaleMm ?? 6);
          const csr = Number(p.circularDiv ?? 45);
          const target = psr + csr * screwLc;
          setScrewGapMm(clamp(target, screwObjectPlaced ? screwObjectTrueMm : 0, 20));
        }
        if (p.spherometerLegDist !== undefined) setSpherometerLegDist(Number(p.spherometerLegDist));
        if (p.spherometerShedHeight !== undefined) {
          const mm = Number(p.spherometerShedHeight) * 10;
          setSpheroScrewTipMm(clamp(mm, spheroLensPlaced ? spheroTrueSagittaMm : 0, 8));
        }
        if (p.springConstant !== undefined) setSpringConstant(Number(p.springConstant));
        if (p.appliedLoadKg !== undefined) setAppliedLoadKg(Number(p.appliedLoadKg));
        if (p.ballRadiusMm !== undefined) setBallRadiusMm(Number(p.ballRadiusMm));
        if (p.tuningFrequencyHz !== undefined) setTuningFrequencyHz(Number(p.tuningFrequencyHz));
        if (p.waterLevelCm !== undefined) setWaterLevelCm(Number(p.waterLevelCm));
      }
      setCodeStatus('Apparatus JSON executed successfully! Visual instrument synchronized.');
      setTimeout(() => setCodeStatus(null), 4000);
    } catch (err) {
      setCodeStatus(`Syntax Error: ${(err as Error).message}`);
    }
  };

  const handleExecutePhysicsBlocks = (res: LabExecutionResult) => {
    const p = res.physicsPatch;
    if (p.activeExp) setActiveExp(p.activeExp);
    if (p.pendulumLength !== undefined) setPendulumLength(p.pendulumLength);
    if (p.pendulumGravity !== undefined) setPendulumGravity(p.pendulumGravity);
    if (p.pendulumAmplitudeDeg !== undefined) setPendulumAmplitudeDeg(p.pendulumAmplitudeDeg);
    if (p.mainScaleMm !== undefined || p.vernierCoincide !== undefined) {
      const target = (p.mainScaleMm ?? 6) + (p.vernierCoincide ?? 7) * vernierLc;
      setVernierJawGapMm(clamp(target, vernierObjectPlaced ? vernierObjectTrueMm : 0, 22));
    }
    if (p.pitchScaleMm !== undefined || p.circularDiv !== undefined) {
      const target = (p.pitchScaleMm ?? 6) + (p.circularDiv ?? 45) * screwLc;
      setScrewGapMm(clamp(target, screwObjectPlaced ? screwObjectTrueMm : 0, 20));
    }
    if (p.spherometerLegDist !== undefined) setSpherometerLegDist(p.spherometerLegDist);
    if (p.spherometerShedHeight !== undefined) {
      setSpheroScrewTipMm(clamp(p.spherometerShedHeight * 10, spheroLensPlaced ? spheroTrueSagittaMm : 0, 8));
    }
    if (p.springConstant !== undefined) setSpringConstant(p.springConstant);
    if (p.appliedLoadKg !== undefined) setAppliedLoadKg(p.appliedLoadKg);
    if (p.ballRadiusMm !== undefined) setBallRadiusMm(p.ballRadiusMm);
    if (p.tuningFrequencyHz !== undefined) setTuningFrequencyHz(p.tuningFrequencyHz);
    if (p.waterLevelCm !== undefined) setWaterLevelCm(p.waterLevelCm);
    setCodeStatus(`Executed ${res.logs.length} physics step(s)! Visual instrument synchronized.`);
    setTimeout(() => setCodeStatus(null), 4000);
  };

  const mapPhysicsPresetToBlocks = (presetId: PhysicsExpId): LabBlockNode[] => {
    switch (presetId) {
      case 'pendulum':
        return [{ id: nextLabBlockId('p'), type: 'phys_pendulum', enabled: true, param1: '1.25', param2: '9.81', param3: '15' }];
      case 'vernier':
        return [{ id: nextLabBlockId('p'), type: 'phys_vernier', enabled: true, param1: '6.0', param2: '7' }];
      case 'screw_gauge':
        return [{ id: nextLabBlockId('p'), type: 'phys_screw_gauge', enabled: true, param1: '6.0', param2: '45' }];
      case 'spherometer':
        return [{ id: nextLabBlockId('p'), type: 'phys_spherometer', enabled: true, param1: '5.0', param2: '0.28' }];
      case 'hookes_law':
        return [{ id: nextLabBlockId('p'), type: 'phys_hookes', enabled: true, param1: '35', param2: '0.75' }];
      case 'stokes_law':
        return [{ id: nextLabBlockId('p'), type: 'phys_stokes', enabled: true, param1: '3.0' }];
      case 'resonance_tube':
        return [{ id: nextLabBlockId('p'), type: 'phys_resonance', enabled: true, param1: '512', param2: '16.8' }];
    }
  };

  const handleSaveCurrentLabSession = () => {
    const meta = PHYSICS_APPARATUS_CARDS.find((c) => c.id === activeExp);
    let specimenVal: number | undefined;
    let zeMm: number | undefined;
    if (activeExp === 'vernier') {
      specimenVal = vernierObjectTrueMm;
      zeMm = vernierZeroErrorMm;
    } else if (activeExp === 'screw_gauge') {
      specimenVal = screwObjectTrueMm;
      zeMm = screwZeroErrorMm;
    } else if (activeExp === 'spherometer') {
      specimenVal = spheroTrueSagittaMm;
      zeMm = spheroZeroErrorMm;
    } else if (activeExp === 'pendulum') {
      specimenVal = pendulumLength;
    } else if (activeExp === 'hookes_law') {
      specimenVal = springConstant;
    } else if (activeExp === 'stokes_law') {
      specimenVal = ballRadiusMm;
    } else if (activeExp === 'resonance_tube') {
      specimenVal = tuningFrequencyHz;
    }
    const entry: PhysicsProjectEntry = {
      id: `phys-${Date.now()}`,
      title: `${meta?.title || activeExp} Session`,
      apparatusId: activeExp,
      viewMode,
      specimenValue: specimenVal,
      zeroErrorMm: zeMm,
      updatedAt: new Date().toISOString(),
    };
    persistPhysicsProjects([entry, ...savedPhysicsProjects].slice(0, 24));
    setCodeStatus(`Saved "${entry.title}" to Physics Lab Projects.`);
    setTimeout(() => setCodeStatus(null), 3500);
  };

  const handleOpenSavedPhysicsProject = (proj: PhysicsProjectEntry) => {
    setActiveExp(proj.apparatusId);
    setViewMode(proj.viewMode);
    if (proj.specimenValue !== undefined && Number.isFinite(proj.specimenValue)) {
      if (proj.apparatusId === 'vernier') {
        setVernierObjectTrueMm(proj.specimenValue);
        if (proj.zeroErrorMm !== undefined) setVernierRandomZeMm(proj.zeroErrorMm);
      } else if (proj.apparatusId === 'screw_gauge') {
        setScrewObjectTrueMm(proj.specimenValue);
        if (proj.zeroErrorMm !== undefined) setScrewRandomZeMm(proj.zeroErrorMm);
      } else if (proj.apparatusId === 'spherometer') {
        setSpheroTrueSagittaMm(proj.specimenValue);
        if (proj.zeroErrorMm !== undefined) setSpheroRandomZeMm(proj.zeroErrorMm);
      } else if (proj.apparatusId === 'pendulum') {
        setPendulumLength(proj.specimenValue);
      } else if (proj.apparatusId === 'hookes_law') {
        setSpringConstant(proj.specimenValue);
      } else if (proj.apparatusId === 'stokes_law') {
        setBallRadiusMm(proj.specimenValue);
      } else if (proj.apparatusId === 'resonance_tube') {
        setTuningFrequencyHz(proj.specimenValue);
      }
    }
    setPhysicsSection('bench');
    setAppSubView('physics-lab', proj.apparatusId, { triggerAction: false });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="asan-tool-top-card rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between bg-white dark:bg-slate-900">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-blue-700 dark:text-cyan-400">Physics Virtual Laboratory</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Calibrated LC: Vernier {vernierLc} mm · Screw Gauge {screwLc} mm · Spherometer {spheroLcMm} mm · Scale {scaleLcMm} mm
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Virtual Physics Lab &amp; Precision Instruments
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Interactive apparatus bench with fixed-size specimens, Place/Remove object mounting, zero-error sample calibration, rotatable circular dials, and live optical magnifying glasses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LabModeSwitcherBar
            mode={labMode}
            onSelectMode={handleSelectLabMode}
            examActive={labMode === 'exam' && Boolean(examConfig)}
          />
          <WorkspaceUtilityBar tools={utilityTools} />
          <button
            type="button"
            onClick={() => {
              setPhysicsSection('home');
              setAppSubView('physics-lab', 'home', { triggerAction: false });
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              physicsSection === 'home'
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500'
            }`}
          >
            <Home className="h-3.5 w-3.5" />
            Projects Home
          </button>

          <div className="flex rounded-xl border border-slate-200 dark:border-slate-800 p-1 bg-slate-50 dark:bg-slate-950 text-xs">
            <button
              type="button"
              onClick={() => {
                setViewMode('apparatus');
                setPhysicsSection('bench');
                setAppSubView('physics-lab', 'mode:apparatus', { triggerAction: false });
              }}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors whitespace-nowrap ${
                physicsSection === 'bench' && viewMode === 'apparatus'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Visual Bench
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('codeblocks');
                setPhysicsSection('bench');
                setAppSubView('physics-lab', 'mode:codeblocks', { triggerAction: false });
              }}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors whitespace-nowrap ${
                physicsSection === 'bench' && viewMode === 'codeblocks'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Apparatus Code Blocks
            </button>
          </div>

          <button
            type="button"
            onClick={() => setLabNotebookOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 shrink-0 whitespace-nowrap"
          >
            <BookOpen className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            Lab Notebook
          </button>

          <button
            type="button"
            onClick={handleSaveCurrentLabSession}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 shrink-0 whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
            Save Session
          </button>

          {physicsSection === 'bench' && (
            <button
              type="button"
              onClick={() => setIsSimRunning(!isSimRunning)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 shrink-0 whitespace-nowrap"
            >
              {isSimRunning ? <Pause className="h-4 w-4 text-amber-500" /> : <Play className="h-4 w-4 text-emerald-500" />}
              {isSimRunning ? 'Pause Dynamics' : 'Resume'}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setPhysicsSection('docs');
              setAppSubView('physics-lab', 'docs', { triggerAction: false });
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              physicsSection === 'docs'
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Docs
          </button>
        </div>
      </div>

      <DualDeviceSplitShell
        controller={physicsPairController}
        labTitle="Physics Virtual Lab"
        leftHalfLabel="Apparatus Selector & Dials"
        rightHalfLabel="Simulation Stage & Readings"
      />

      {codeStatus && physicsSection !== 'bench' && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200">
          {codeStatus}
        </div>
      )}

      {labMode === 'practice' && physicsSection === 'bench' && (
        <PracticeModeRunner
          lab="physics"
          contributorPrompts={contribPracticePrompts}
          onActivatePhysicsPrompt={(prompt) => {
            if (prompt.apparatusId) {
              loadSpecimenOntoApparatus(
                prompt.apparatusId as PhysicsExpId,
                prompt.specimenValue,
                prompt.zeroErrorMm
              );
            }
          }}
        />
      )}

      {labMode === 'exam' && examConfig && (
        <div className="space-y-4">
          {!selectedSetNumber ? (
            <PhysicsSetGridPicker
              selectedSetNumber={selectedSetNumber}
              onSelectSet={handleSelectBlindSet}
            />
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/25 px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded bg-rose-600 px-2 py-0.5 font-mono font-bold text-white">
                    SET-{selectedSetNumber}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    Full Marks: {examConfig.fullMarks}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    (Coinciding marks &amp; live answers hidden in Exam Mode)
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['paper', 'Question Paper'],
                      ['bench', 'Apparatus Bench'],
                      ['booklet', 'Answer Booklet'],
                    ] as const
                  ).map(([tabId, label]) => (
                    <button
                      key={tabId}
                      type="button"
                      onClick={() => {
                        setExamSubTab(tabId);
                        if (tabId === 'bench') setPhysicsSection('bench');
                      }}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                        examSubTab === tabId
                          ? 'bg-slate-900 dark:bg-blue-600 text-white'
                          : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                  {examPaper.map((q, idx) =>
                    q.apparatusId ? (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => {
                          loadSpecimenOntoApparatus(
                            q.apparatusId as PhysicsExpId,
                            q.specimenValue,
                            q.zeroErrorMm
                          );
                          setExamSubTab('bench');
                        }}
                        className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-100"
                      >
                        Load Q{idx + 1} Apparatus
                      </button>
                    ) : null
                  )}
                </div>
              </div>

              {examSubTab === 'paper' && (
                <AsanQuestionPaperCard
                  subjectTitle="PHYSICS (PRACTICAL)"
                  setCode={`SET - ${selectedSetNumber}`}
                  fullMarks={examConfig.fullMarks}
                  durationMinutes={examConfig.durationMin}
                  directive="Answer all questions"
                  subDirective="Record observations directly into your Answer Booklet tables (±2% error tolerance)."
                  questions={examPaper}
                />
              )}

              {examSubTab === 'booklet' && (
                <AnswerBookletNotebook
                  questions={examPaper}
                  isChemistryWithTitration={false}
                  defaultTablePreset="physics"
                />
              )}
            </div>
          )}
        </div>
      )}

      {physicsSection === 'home' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FolderOpen className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
                  Saved Lab Sessions ({savedPhysicsProjects.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Open a saved apparatus session directly in the workbench, or launch any precision instrument below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPhysicsSection('bench');
                  setAppSubView('physics-lab', activeExp, { triggerAction: false });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white"
              >
                Resume Active Instrument
              </button>
            </div>

            {savedPhysicsProjects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No saved instrument snapshots yet. Open any apparatus below and click &ldquo;Save Session&rdquo; to bookmark its specimen and zero-error calibration.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {savedPhysicsProjects.map((proj) => {
                  const meta = PHYSICS_APPARATUS_CARDS.find((c) => c.id === proj.apparatusId);
                  return (
                    <div
                      key={proj.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 flex flex-col justify-between gap-3 hover:border-blue-500 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenSavedPhysicsProject(proj)}
                        className="text-left space-y-1"
                      >
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          {proj.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {meta?.title || proj.apparatusId} · {proj.viewMode === 'codeblocks' ? 'Code Blocks' : 'Visual Bench'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {proj.specimenValue !== undefined ? `Specimen: ${proj.specimenValue} · ` : ''}
                          {new Date(proj.updatedAt).toLocaleDateString()}
                        </div>
                      </button>
                      <div className="flex items-center justify-between border-t border-slate-200/70 dark:border-slate-800 pt-2">
                        <button
                          type="button"
                          onClick={() => handleOpenSavedPhysicsProject(proj)}
                          className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                        >
                          Open Apparatus →
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingConfirm({
                              title: 'Delete Physics Lab Project',
                              message: `Are you sure you want to delete "${proj.title}"? This action cannot be undone.`,
                              confirmLabel: 'Delete Project',
                              action: () =>
                                persistPhysicsProjects(savedPhysicsProjects.filter((p) => p.id !== proj.id)),
                            })
                          }
                          aria-label={`Delete ${proj.title}`}
                          className="text-slate-400 hover:text-rose-600 p-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                7 Precision Apparatus Benchmarks
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select any laboratory apparatus to open directly into its interactive measurement bench and 3-trial observation log.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {PHYSICS_APPARATUS_CARDS.map((card) => {
                const Icon = card.icon;
                const filledTrials = (obsStore[card.id] || []).filter(
                  (row) => Object.values(row).some((val) => String(val || '').trim().length > 0)
                ).length;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => {
                      setActiveExp(card.id);
                      setViewMode('apparatus');
                      setPhysicsSection('bench');
                      setAppSubView('physics-lab', card.id, { triggerAction: false });
                    }}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-4 text-left hover:border-blue-500 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 transition-colors flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          {card.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {card.desc}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-200/70 dark:border-slate-800 pt-2 tabular-nums">
                      <span>{filledTrials}/3 trials logged</span>
                      <span className="font-semibold text-blue-600 dark:text-cyan-400">Open Bench →</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {contribPhysicsExps.length > 0 && (
              <div className="pt-2 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Community Contributed Practicals ({contribPhysicsExps.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {contribPhysicsExps.map((exp) => (
                    <button
                      key={exp.id}
                      type="button"
                      onClick={() => {
                        applyContributedPhysicsExp(exp);
                        setPhysicsSection('bench');
                      }}
                      className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 p-3.5 text-left hover:border-amber-500 transition-colors space-y-1"
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{exp.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {exp.apparatusId} · {exp.specimenParamLabel}: {exp.specimenValue} · @{exp.authorUsername}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {physicsSection === 'docs' && (
        <InlineAppDocsPanel
          appId="physics-lab"
          onBackToHome={() => {
            setPhysicsSection('home');
            setAppSubView('physics-lab', 'home', { triggerAction: false });
          }}
          onOpenEditor={() => {
            setPhysicsSection('bench');
            setAppSubView('physics-lab', activeExp, { triggerAction: false });
          }}
          editorButtonLabel="Open Apparatus Bench"
        />
      )}

      {physicsSection === 'bench' && viewMode === 'codeblocks' && (
        <div className="space-y-5">
          <LabBlockWorkspace
            mode="physics"
            blocks={physicsBlocks}
            onChangeBlocks={setPhysicsBlocks}
            onExecute={handleExecutePhysicsBlocks}
            presets={PHYSICS_APPARATUS_PRESETS.map((p) => ({
              id: p.id,
              name: p.name,
              signature: p.signature,
              onLoadBlocks: () => {
                setActiveExp(p.id);
                setCodeScript(JSON.stringify(p.payload, null, 2));
                return mapPhysicsPresetToBlocks(p.id);
              },
            }))}
            jsonPreview={codeScript}
            onImportJson={(raw) => {
              setCodeScript(raw);
              handleRunPhysicsCode(raw);
            }}
            statusMessage={codeStatus}
          />

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <Gauge className="h-4 w-4 text-emerald-500" />
                Live Apparatus Telemetry ({activeExp})
              </h4>
              <button
                type="button"
                onClick={() => setViewMode('apparatus')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                <Eye className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
                Open in Visual Bench
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs tabular-nums">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] text-slate-500">Vernier Corrected</div>
                <div className="font-mono font-bold text-blue-600 dark:text-cyan-400 text-sm mt-0.5">
                  {revealAnswers ? `${vernierCorrectedMm.toFixed(decimalsForLc(vernierLc))} mm` : 'Hidden'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-500">Screw Gauge Corrected</div>
                <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm mt-0.5">
                  {revealAnswers ? `${screwCorrectedMm.toFixed(decimalsForLc(screwLc))} mm` : 'Hidden'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-500">Spherometer Focal</div>
                <div className="font-mono font-bold text-slate-800 dark:text-slate-200 text-sm mt-0.5">
                  {revealAnswers ? `${estimatedFocalLength.toFixed(2)} cm` : 'Hidden'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-500">Pendulum Period</div>
                <div className="font-mono font-bold text-slate-800 dark:text-slate-200 text-sm mt-0.5">
                  {revealAnswers ? `${timePeriod.toFixed(3)} s` : 'Hidden'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {(labMode !== 'exam' || (Boolean(selectedSetNumber) && examSubTab === 'bench')) && physicsSection === 'bench' && viewMode === 'apparatus' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Navigation: Experiment Selector */}
          {physicsPairController.half !== 'right' && (
          <div className={`${physicsPairController.half === 'left' ? 'lg:col-span-12' : 'lg:col-span-4'} space-y-2`}>
            <div className="text-xs font-bold text-slate-700 dark:text-slate-300 px-1 mb-2">
              Select Physical Apparatus
            </div>
            {(
              [
                { id: 'vernier', title: 'Vernier Callipers', desc: 'Fixed wire specimen, rotary wheel & loupe', icon: Sliders },
                { id: 'screw_gauge', title: 'Screw Gauge (Micrometer)', desc: 'Fixed sphere, ratchet dial & datum loupe', icon: Gauge },
                { id: 'spherometer', title: 'Spherometer', desc: 'Curved lens sagitta & circular disc dial', icon: Target },
                { id: 'pendulum', title: 'Simple Pendulum', desc: 'Oscillating bob & gravity verification', icon: Compass },
                { id: 'hookes_law', title: 'Hooke’s Law Apparatus', desc: 'Retort stand, coil spring & ruler loupe', icon: Activity },
                { id: 'stokes_law', title: 'Stokes’ Law & Viscosity', desc: 'Glass cylinder, glycerine & falling ball', icon: Layers },
                { id: 'resonance_tube', title: 'Acoustic Resonance Tube', desc: 'Water column, scale loupe & tuning fork', icon: Cpu },
              ] as const
            ).map((exp) => {
              const Icon = exp.icon;
              const isSelected = activeExp === exp.id;
              return (
                <button
                  key={exp.id}
                  type="button"
                  onClick={() => {
                    setActiveExp(exp.id);
                    setAppSubView('physics-lab', exp.id, { triggerAction: false });
                  }}
                  className={`w-full flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-950 dark:text-cyan-200 shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      isSelected ? 'bg-blue-600 text-white shadow-xs' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold">{exp.title}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{exp.desc}</div>
                  </div>
                </button>
              );
            })}

            {contribPhysicsExps.length > 0 && (
              <div className="mt-4 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-100">
                  <span>Contributed Practicals ({contribPhysicsExps.length})</span>
                  <span className="text-[10px] font-medium text-amber-700 dark:text-amber-300">
                    Contributors&apos; Console
                  </span>
                </div>
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {contribPhysicsExps.map((exp) => (
                    <div
                      key={exp.id}
                      className={`rounded-xl border p-2.5 text-xs space-y-1.5 ${
                        exp.apparatusId === activeExp
                          ? 'border-amber-400 dark:border-amber-600 bg-white dark:bg-slate-900'
                          : 'border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-slate-100 truncate">{exp.title}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {exp.apparatusId} · {exp.specimenParamLabel}: {exp.specimenValue} · @{exp.authorUsername}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => applyContributedPhysicsExp(exp)}
                          className="rounded-lg bg-amber-600 hover:bg-amber-500 text-white px-2 py-1 text-[10px] font-semibold shrink-0"
                        >
                          Load Spec
                        </button>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">{exp.aim}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {physicsPairController.half === 'left' && (
              <div className="mt-4 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/30 p-4 space-y-3">
                <div className="text-xs font-bold text-indigo-800 dark:text-indigo-200">
                  Remote Control Bench ({activeExp.replace('_', ' ')})
                </div>
                {activeExp === 'pendulum' && (
                  <div className="space-y-2 text-xs">
                    <label className="flex justify-between">
                      <span>String Length</span>
                      <span className="font-mono font-bold">{pendulumLength.toFixed(2)} m</span>
                    </label>
                    <input
                      type="range"
                      min="0.4"
                      max="2.5"
                      step="0.05"
                      value={pendulumLength}
                      onChange={(e) => setPendulumLength(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                  </div>
                )}
                {activeExp === 'vernier' && (
                  <div className="space-y-2 text-xs">
                    <label className="flex justify-between">
                      <span>Jaw Separation</span>
                      <span className="font-mono font-bold">{vernierJawGapMm.toFixed(2)} mm</span>
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="22"
                      step={vernierLc}
                      value={vernierJawGapMm}
                      onChange={(e) => setVernierJawGapMm(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                    <button
                      type="button"
                      onClick={() => handleToggleVernierObject(!vernierObjectPlaced)}
                      className="w-full rounded-lg bg-indigo-600 text-white py-2 font-semibold"
                    >
                      {vernierObjectPlaced ? 'Remove Specimen' : 'Place Specimen Between Jaws'}
                    </button>
                  </div>
                )}
                {activeExp === 'screw_gauge' && (
                  <div className="space-y-2 text-xs">
                    <label className="flex justify-between">
                      <span>Spindle Gap</span>
                      <span className="font-mono font-bold">{screwGapMm.toFixed(2)} mm</span>
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="20"
                      step={screwLc}
                      value={screwGapMm}
                      onChange={(e) => setScrewGapMm(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                    <button
                      type="button"
                      onClick={() => handleToggleScrewObject(!screwObjectPlaced)}
                      className="w-full rounded-lg bg-indigo-600 text-white py-2 font-semibold"
                    >
                      {screwObjectPlaced ? 'Remove Bob Specimen' : 'Place Bob Between Studs'}
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setIsSimRunning((r) => !r)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 text-xs font-semibold"
                >
                  {isSimRunning ? 'Pause Simulation' : 'Resume Simulation'}
                </button>
              </div>
            )}
          </div>
          )}

          {/* Right Workspace: Visual Instrument Stage & Controls */}
          {physicsPairController.half !== 'left' && (
          <div className={`${physicsPairController.half === 'right' ? 'lg:col-span-12' : 'lg:col-span-8'} space-y-4`}>
            {/* 1. VERNIER CALLIPERS */}
            {activeExp === 'vernier' && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                      Vernier Callipers Apparatus
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      Calibrated LC = {vernierLc} mm ({vernierDivCount} Vernier div) · Copper Specimen
                      {revealAnswers
                        ? ` · Radius (corrected/2) = ${wireRadiusMm.toFixed(decimalsForLc(vernierLc))} mm`
                        : ' · Read MSR & coinciding VSD directly via optical loupe'}
                    </p>
                  </div>
                  <div className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {revealAnswers
                      ? `Observed ${vernierObservedMm.toFixed(decimalsForLc(vernierLc))} mm`
                      : 'Read Scale via Loupe'}
                  </div>
                </div>

                {/* Place/Remove Object + Near-0 Lock Reset + Normal vs Experiment Sample (Random ZE) */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                      <button
                        type="button"
                        onClick={() => handleToggleVernierObject(true)}
                        className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                          vernierObjectPlaced
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Place Object
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleVernierObject(false)}
                        className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                          !vernierObjectPlaced
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Remove Object
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleResetVernierNearZero(false)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      Reset Near 0 Lock
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResetVernierNearZero(true)}
                      className="rounded-lg border border-amber-300/70 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/30 px-2.5 py-1.5 font-medium text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950/50 whitespace-nowrap"
                    >
                      New Random Object
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                      <button
                        type="button"
                        onClick={() => setVernierSampleMode('normal')}
                        className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                          vernierSampleMode === 'normal'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Normal (0.00 ZE)
                      </button>
                      <button
                        type="button"
                        onClick={() => setVernierSampleMode('experiment_sample')}
                        className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                          vernierSampleMode === 'experiment_sample'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Experiment Sample (Random ZE)
                      </button>
                    </div>

                    {vernierSampleMode === 'experiment_sample' && (
                      <button
                        type="button"
                        onClick={() => setVernierRandomZeMm(rollRandomZeroErrorMm(vernierLc, 9))}
                        className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950/80 whitespace-nowrap tabular-nums"
                      >
                        Re-roll ZE ({vernierRandomZeMm >= 0 ? `+${vernierRandomZeMm.toFixed(2)}` : vernierRandomZeMm.toFixed(2)})
                      </button>
                    )}
                  </div>
                </div>

                {/* Instrument Stage + Scrollable Optical Magnifying Glass */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-center rounded-2xl border border-slate-800 bg-[#09101f] p-4 sm:p-5">
                  {/* Left: Full Physical Vernier Callipers SVG */}
                  <div className="xl:col-span-8">
                    <svg viewBox="0 0 560 225" className="w-full h-auto select-none">
                      <defs>
                        <linearGradient id="steelBar" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#e2e8f0" />
                          <stop offset="50%" stopColor="#cbd5e1" />
                          <stop offset="100%" stopColor="#94a3b8" />
                        </linearGradient>
                        <linearGradient id="copperWire" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#b45309" />
                          <stop offset="50%" stopColor="#f59e0b" />
                          <stop offset="100%" stopColor="#92400e" />
                        </linearGradient>
                      </defs>

                      {/* Main Scale Beam (15 px per mm; 0 mm starts at x=82) */}
                      <rect x="78" y="42" width="466" height="44" rx="2" fill="url(#steelBar)" stroke="#475569" strokeWidth="1.5" />
                      {/* Fixed External Jaw & Internal Upper Jaw */}
                      <path
                        d="M 52 14 L 82 14 L 82 42 L 78 86 L 82 184 L 62 158 L 52 86 Z"
                        fill="url(#steelBar)"
                        stroke="#475569"
                        strokeWidth="1.5"
                      />

                      {/* Main Scale millimeter ticks (0..26 mm) */}
                      {Array.from({ length: 27 }).map((_, mm) => {
                        const x = 82 + mm * 15;
                        const isCm = mm % 10 === 0;
                        const isHalf = mm % 5 === 0 && !isCm;
                        return (
                          <g key={mm}>
                            <line
                              x1={x}
                              y1="86"
                              x2={x}
                              y2={isCm ? 64 : isHalf ? 70 : 75}
                              stroke="#0f172a"
                              strokeWidth={isCm ? 1.5 : 1}
                            />
                            {isCm && (
                              <text x={x} y="59" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a" fontFamily="monospace">
                                {mm / 10}
                              </text>
                            )}
                          </g>
                        );
                      })}

                      {/* Randomized Test Object (Copper Specimen) clamped flush to Fixed Jaw x=82 */}
                      {vernierObjectPlaced && (
                        <g>
                          <rect
                            x="82"
                            y="108"
                            width={vernierObjectTrueMm * 15}
                            height="50"
                            rx="3"
                            fill="url(#copperWire)"
                            stroke="#fde68a"
                            strokeWidth="1"
                          />
                          <line
                            x1="82"
                            y1="103"
                            x2={82 + vernierObjectTrueMm * 15}
                            y2="103"
                            stroke="#fbbf24"
                            strokeWidth="1"
                            strokeDasharray="2 2"
                          />
                        </g>
                      )}

                      {/* Sliding Vernier Carriage (translates strictly with observed mm relative to x=82) */}
                      {(() => {
                        const jawLeftX = 82 + vernierEffectiveGapMm * 15;
                        const vernierZeroX = 82 + vernierObservedMm * 15;
                        const carriageWidth = 156;
                        const loupeBoxCenterX = 82 + vernierLoupePanMm * 15;
                        return (
                          <g>
                            {/* Depth Rod trailing right */}
                            <rect
                              x={vernierZeroX + carriageWidth}
                              y="60"
                              width={Math.max(8, 540 - (vernierZeroX + carriageWidth))}
                              height="8"
                              fill="#cbd5e1"
                              stroke="#64748b"
                              strokeWidth="1"
                            />
                            {/* Movable Lower Jaw — physically aligned to jawLeftX */}
                            <path
                              d={`M ${jawLeftX} 86 L ${jawLeftX + 26} 86 L ${jawLeftX + 26} 145 L ${jawLeftX + 12} 170 L ${jawLeftX} 184 Z`}
                              fill="url(#steelBar)"
                              stroke="#334155"
                              strokeWidth="1.5"
                            />
                            {/* Vernier Slider Window Body */}
                            <rect
                              x={vernierZeroX - 8}
                              y="76"
                              width={carriageWidth}
                              height="32"
                              rx="2"
                              fill="#e2e8f0"
                              fillOpacity="0.93"
                              stroke="#334155"
                              strokeWidth="1.5"
                            />
                            {/* Locking thumbscrew on top + thumbwheel indicator */}
                            <rect x={vernierZeroX + 42} y="34" width="12" height="8" rx="1" fill="#64748b" />
                            <circle cx={jawLeftX + 18} cy="116" r="7" fill="#475569" stroke="#cbd5e1" strokeWidth="1.5" />

                            {/* Vernier Graduations anchored at vernierZeroX */}
                            {Array.from({ length: vernierDivCount + 1 }).map((_, k) => {
                              const spacing = 15 * (1 - vernierLc);
                              const vx = vernierZeroX + k * spacing;
                              const isCoinciding = revealAnswers && k === vernierCoincideDiv;
                              return (
                                <line
                                  key={k}
                                  x1={vx}
                                  y1="76"
                                  x2={vx}
                                  y2={k % 5 === 0 ? 90 : 85}
                                  stroke={isCoinciding ? '#dc2626' : '#0f172a'}
                                  strokeWidth={isCoinciding ? 1.8 : 0.9}
                                />
                              );
                            })}

                            {/* Amber Optical Loupe Reticle Field Marker */}
                            <rect
                              x={clamp(loupeBoxCenterX - 38, 36, 480)}
                              y="38"
                              width="76"
                              height="112"
                              rx="6"
                              fill="#fbbf24"
                              fillOpacity="0.08"
                              stroke="#f59e0b"
                              strokeWidth="1.3"
                              strokeDasharray="3 2"
                            />
                          </g>
                        );
                      })()}
                    </svg>
                  </div>

                  {/* Right: Scrollable Optical Magnifying Glass (Drag or Scroll Horizontally Across Reading Values) */}
                  <div className="xl:col-span-4 flex flex-col items-center gap-2">
                    <div
                      onWheel={(e) => {
                        e.preventDefault();
                        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
                        setVernierLoupePanMm((prev) => clamp(Number((prev + delta * 0.015).toFixed(2)), -1.5, 25));
                      }}
                      onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        vernierLoupeDragRef.current = {
                          active: true,
                          startX: e.clientX,
                          startPan: vernierLoupePanMm,
                        };
                      }}
                      onPointerMove={(e) => {
                        if (!vernierLoupeDragRef.current.active) return;
                        const dx = e.clientX - vernierLoupeDragRef.current.startX;
                        setVernierLoupePanMm(
                          clamp(Number((vernierLoupeDragRef.current.startPan - dx / 34).toFixed(2)), -1.5, 25)
                        );
                      }}
                      onPointerUp={() => {
                        vernierLoupeDragRef.current.active = false;
                      }}
                      onPointerCancel={() => {
                        vernierLoupeDragRef.current.active = false;
                      }}
                      title="Drag left/right or scroll mouse wheel to inspect any Main Scale & Vernier division"
                      className="relative w-52 h-52 rounded-full border-4 border-amber-400/80 bg-[#050914] shadow-2xl overflow-hidden flex flex-col items-center justify-center cursor-grab active:cursor-grabbing touch-none"
                    >
                      <svg viewBox="0 0 180 180" className="w-full h-full select-none pointer-events-none">
                        <defs>
                          <clipPath id="vernierLensClip">
                            <circle cx="90" cy="90" r="88" />
                          </clipPath>
                        </defs>
                        <g clipPath="url(#vernierLensClip)">
                          <rect x="0" y="0" width="180" height="180" fill="#070d1a" />
                          {/* Zoomed Scale Window centered on vernierLoupePanMm (34 px per mm) */}
                          {(() => {
                            const pxPerMm = 34;
                            const viewCenterMm = vernierLoupePanMm;
                            const lensCenterX = 90;
                            const minTick = -3;
                            const maxTick = 28;
                            const vernierZeroScreenX = lensCenterX + (vernierObservedMm - viewCenterMm) * pxPerMm;
                            const jawScreenX = lensCenterX + (vernierEffectiveGapMm - viewCenterMm) * pxPerMm;
                            const fixedJawScreenX = lensCenterX + (0 - viewCenterMm) * pxPerMm;
                            return (
                              <>
                                {/* Magnified Main Scale Strip */}
                                <rect x="0" y="34" width="180" height="44" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
                                {Array.from({ length: maxTick - minTick + 1 }).map((_, idx) => {
                                  const mm = minTick + idx;
                                  const tx = lensCenterX + (mm - viewCenterMm) * pxPerMm;
                                  if (tx < -24 || tx > 204) return null;
                                  const isMajor = mm % 5 === 0;
                                  return (
                                    <g key={mm}>
                                      <line
                                        x1={tx}
                                        y1="78"
                                        x2={tx}
                                        y2={mm % 10 === 0 ? 48 : isMajor ? 56 : 63}
                                        stroke={mm < 0 ? '#64748b' : '#0f172a'}
                                        strokeWidth={isMajor ? 2 : 1.2}
                                      />
                                      <text
                                        x={tx}
                                        y="45"
                                        textAnchor="middle"
                                        fontSize="10"
                                        fontWeight="700"
                                        fill={mm === 0 ? '#b91c1c' : mm < 0 ? '#64748b' : '#0f172a'}
                                        fontFamily="monospace"
                                      >
                                        {mm}
                                      </text>
                                    </g>
                                  );
                                })}

                                {/* Magnified Vernier Scale Strip anchored at vernierZeroScreenX */}
                                <rect
                                  x={vernierZeroScreenX - 18}
                                  y="78"
                                  width={Math.max(160, vernierDivCount * pxPerMm * (1 - vernierLc) + 42)}
                                  height="36"
                                  fill="#e2e8f0"
                                  stroke="#334155"
                                  strokeWidth="1.5"
                                />
                                {Array.from({ length: vernierDivCount + 1 }).map((_, k) => {
                                  const vx = vernierZeroScreenX + k * pxPerMm * (1 - vernierLc);
                                  if (vx < -20 || vx > 200) return null;
                                  const isHit = revealAnswers && k === vernierCoincideDiv;
                                  const isZero = k === 0;
                                  return (
                                    <g key={k}>
                                      <line
                                        x1={vx}
                                        y1="78"
                                        x2={vx}
                                        y2={k % 5 === 0 ? 99 : 92}
                                        stroke={isHit ? '#dc2626' : isZero ? '#0284c7' : '#0f172a'}
                                        strokeWidth={isHit || isZero ? 2.4 : 1.2}
                                      />
                                      {(k % 2 === 0 || isHit) && (
                                        <text
                                          x={vx}
                                          y="110"
                                          textAnchor="middle"
                                          fontSize="8.5"
                                          fontWeight={isHit || isZero ? '700' : '500'}
                                          fill={isHit ? '#dc2626' : isZero ? '#0284c7' : '#0f172a'}
                                          fontFamily="monospace"
                                        >
                                          {k}
                                        </text>
                                      )}
                                    </g>
                                  );
                                })}

                                {/* Fixed Jaw Edge & Zoomed Specimen + End of Movable Jaw */}
                                {fixedJawScreenX > -40 && (
                                  <path
                                    d={`M ${fixedJawScreenX - 36} 114 L ${fixedJawScreenX} 114 L ${fixedJawScreenX} 156 L ${fixedJawScreenX - 14} 172 L ${fixedJawScreenX - 36} 172 Z`}
                                    fill="#94a3b8"
                                    stroke="#334155"
                                    strokeWidth="1.5"
                                  />
                                )}
                                {vernierObjectPlaced && (
                                  <rect
                                    x={fixedJawScreenX}
                                    y="122"
                                    width={Math.max(4, vernierObjectTrueMm * pxPerMm)}
                                    height="42"
                                    fill="url(#copperWire)"
                                    stroke="#fde68a"
                                    strokeWidth="1"
                                  />
                                )}
                                <path
                                  d={`M ${jawScreenX} 114 L ${jawScreenX + 26} 114 L ${jawScreenX + 26} 172 L ${jawScreenX + 6} 172 L ${jawScreenX} 152 Z`}
                                  fill="#cbd5e1"
                                  stroke="#334155"
                                  strokeWidth="1.5"
                                />
                                {/* Center Reticle Hairline */}
                                <line
                                  x1={lensCenterX}
                                  y1="26"
                                  x2={lensCenterX}
                                  y2="168"
                                  stroke="#38bdf8"
                                  strokeWidth="1"
                                  strokeDasharray="3 2"
                                />
                              </>
                            );
                          })()}
                          {/* Subtle Glass Specular Reflection */}
                          <path d="M 22 45 Q 60 12 125 26" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="6" fill="none" strokeLinecap="round" />
                        </g>
                      </svg>
                      <div className="absolute bottom-2 px-2.5 py-0.5 rounded bg-slate-950/90 border border-amber-400/50 font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                        Focus: {vernierLoupePanMm.toFixed(2)} mm
                      </div>
                    </div>

                    {/* Horizontal Loupe Scroll Bar + Quick Jump Targets */}
                    <div className="w-full max-w-[230px] space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-300 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <ZoomIn className="h-3 w-3 text-amber-400" />
                          Scroll Loupe
                        </span>
                        <span>{vernierLoupePanMm.toFixed(2)} mm</span>
                      </div>
                      <input
                        type="range"
                        min={-1.5}
                        max={25}
                        step={0.05}
                        value={vernierLoupePanMm}
                        onChange={(e) => setVernierLoupePanMm(Number(e.target.value))}
                        aria-label="Scroll Vernier magnifying glass horizontally"
                        className="w-full accent-amber-400"
                      />
                      <div className="grid grid-cols-4 gap-1 text-[10px] font-mono">
                        <button
                          type="button"
                          onClick={() => setVernierLoupePanMm(0)}
                          className="rounded bg-slate-800 hover:bg-slate-700 text-slate-200 py-1 px-1 text-center"
                        >
                          0 Mark
                        </button>
                        <button
                          type="button"
                          onClick={() => setVernierLoupePanMm(clamp(vernierEffectiveGapMm, -1, 25))}
                          className="rounded bg-slate-800 hover:bg-slate-700 text-slate-200 py-1 px-1 text-center"
                        >
                          Jaw
                        </button>
                        <button
                          type="button"
                          onClick={() => setVernierLoupePanMm(clamp(vernierObservedMm, -1, 25))}
                          className="rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 py-1 px-1 text-center"
                        >
                          V0
                        </button>
                        {revealAnswers && (
                          <button
                            type="button"
                            onClick={() =>
                              setVernierLoupePanMm(
                                clamp(vernierObservedMm + vernierCoincideDiv * (1 - vernierLc), -1, 25)
                              )
                            }
                            className="rounded bg-slate-800 hover:bg-slate-700 text-rose-300 py-1 px-1 text-center"
                          >
                            VSD
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Circular Rotatable Thumbwheel Control */}
                <RotaryKnobControl
                  label="Vernier Thumbwheel Roller"
                  subtitle={`Min stop: ${vernierObjectPlaced ? `${revealAnswers ? vernierObjectTrueMm.toFixed(2) : '??'} mm (object edge)` : '0.00 mm (closed)'}`}
                  value={vernierEffectiveGapMm}
                  min={vernierObjectPlaced ? vernierObjectTrueMm : 0}
                  max={22}
                  step={vernierLc}
                  mmPerTurn={2.0}
                  accentColor="#10b981"
                  touchingStop={vernierTouchingObject}
                  onChange={(v) => setVernierJawGapMm(v)}
                />

                {/* Clean 4-Metric Tabular Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                    <div className="text-[11px] text-slate-500">Observed Scale</div>
                    <div className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                      {revealAnswers ? `${vernierObservedMm.toFixed(decimalsForLc(vernierLc))} mm` : 'Hidden in Exam/Practice'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                    <div className="text-[11px] text-slate-500">Zero Error (ZE)</div>
                    <div className="font-mono font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                      {revealAnswers
                        ? `${vernierZeroErrorMm >= 0 ? `+${vernierZeroErrorMm.toFixed(2)}` : vernierZeroErrorMm.toFixed(2)} mm`
                        : 'Check Closed Jaws'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                    <div className="text-[11px] text-slate-500">Corrected (Obs - ZE)</div>
                    <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {revealAnswers ? `${vernierCorrectedMm.toFixed(decimalsForLc(vernierLc))} mm` : 'Compute Manually'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                    <div className="text-[11px] text-slate-500">MSR / Coinciding VSD</div>
                    <div className="font-mono font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                      {revealAnswers ? `${vernierMsrMm} mm · #${vernierCoincideDiv}` : 'Inspect Loupe'}
                    </div>
                  </div>
                </div>

                <ExperimentObservationTable
                  expId="vernier"
                  rows={obsStore.vernier}
                  onUpdateCell={(r, k, v) => handleUpdateObsCell('vernier', r, k, v)}
                  onClearRows={() => handleClearObsRows('vernier')}
                />
              </div>
            )}

            {/* 2. SCREW GAUGE (MICROMETER) */}
            {activeExp === 'screw_gauge' && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                      Screw Gauge (Micrometer)
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      Pitch = {screwPitchMm} mm · {screwCircularCount} divisions · Calibrated LC = {screwLc} mm · Metallic Bob
                    </p>
                  </div>
                  <div className="font-mono text-xs font-bold text-amber-600 dark:text-amber-300 tabular-nums">
                    {revealAnswers ? `Observed ${screwObservedMm.toFixed(decimalsForLc(screwLc))} mm` : 'Read Datum Loupe'}
                  </div>
                </div>

                {/* Place/Remove Object + Near-0 Reset + Normal vs Experiment Sample */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                      <button
                        type="button"
                        onClick={() => handleToggleScrewObject(true)}
                        className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                          screwObjectPlaced
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Place Object
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleScrewObject(false)}
                        className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                          !screwObjectPlaced
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Remove Object
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleResetScrewNearZero(false)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      Reset Near 0
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResetScrewNearZero(true)}
                      className="rounded-lg border border-amber-300/70 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/30 px-2.5 py-1.5 font-medium text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950/50 whitespace-nowrap"
                    >
                      New Random Bob
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                      <button
                        type="button"
                        onClick={() => setScrewSampleMode('normal')}
                        className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                          screwSampleMode === 'normal'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Normal (0.00 ZE)
                      </button>
                      <button
                        type="button"
                        onClick={() => setScrewSampleMode('experiment_sample')}
                        className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                          screwSampleMode === 'experiment_sample'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Experiment Sample (Random ZE)
                      </button>
                    </div>
                    {screwSampleMode === 'experiment_sample' && (
                      <button
                        type="button"
                        onClick={() => setScrewRandomZeMm(rollRandomZeroErrorMm(screwLc, 14))}
                        className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950/80 whitespace-nowrap tabular-nums"
                      >
                        Re-roll ZE ({screwRandomZeMm >= 0 ? `+${screwRandomZeMm.toFixed(2)}` : screwRandomZeMm.toFixed(2)})
                      </button>
                    )}
                  </div>
                </div>

                {/* Instrument Stage + Scrollable Magnifying Glass */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-center rounded-2xl border border-slate-800 bg-[#09101f] p-4 sm:p-5">
                  <div className="xl:col-span-8">
                    <svg viewBox="0 0 540 220" className="w-full h-auto select-none">
                      <defs>
                        <linearGradient id="sleeveMetal" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#f1f5f9" />
                          <stop offset="50%" stopColor="#cbd5e1" />
                          <stop offset="100%" stopColor="#64748b" />
                        </linearGradient>
                        <radialGradient id="bobGrad" cx="35%" cy="30%" r="68%">
                          <stop offset="0%" stopColor="#f8fafc" />
                          <stop offset="55%" stopColor="#94a3b8" />
                          <stop offset="100%" stopColor="#334155" />
                        </radialGradient>
                      </defs>

                      {/* U-Frame (Fixed Anvil face sits strictly at x = 92) */}
                      <path
                        d="M 86 92 C 30 92 26 205 142 205 C 235 205 256 140 256 125 L 236 125 C 236 136 218 184 142 184 C 55 184 56 112 86 112 Z"
                        fill="#475569"
                        stroke="#94a3b8"
                        strokeWidth="1.5"
                      />
                      {/* Fixed Anvil */}
                      <rect x="74" y="88" width="18" height="28" rx="1" fill="url(#sleeveMetal)" stroke="#475569" />

                      {/* Randomized Metallic Bob touching Fixed Anvil x = 92 */}
                      {screwObjectPlaced && (
                        <circle
                          cx={92 + (screwObjectTrueMm * 7.2) / 2}
                          cy="102"
                          r={(screwObjectTrueMm * 7.2) / 2}
                          fill="url(#bobGrad)"
                          stroke="#e2e8f0"
                          strokeWidth="1"
                        />
                      )}

                      {/* Movable Spindle face at 92 + screwEffectiveGapMm * 7.2 */}
                      {(() => {
                        const spindleTipX = 92 + screwEffectiveGapMm * 7.2;
                        const sleeveLeftX = 248;
                        const thimbleEdgeX = 258 + screwObservedMm * 7.2;
                        return (
                          <g>
                            <rect
                              x={spindleTipX}
                              y="91"
                              width={Math.max(4, sleeveLeftX - spindleTipX)}
                              height="22"
                              fill="url(#sleeveMetal)"
                              stroke="#475569"
                              strokeWidth="1"
                            />
                            {/* Pitch Reference Sleeve */}
                            <rect x={sleeveLeftX} y="82" width="150" height="40" fill="url(#sleeveMetal)" stroke="#475569" strokeWidth="1.2" />
                            <line x1={sleeveLeftX} y1="102" x2={sleeveLeftX + 148} y2="102" stroke="#dc2626" strokeWidth="1.5" />
                            {Array.from({ length: 18 }).map((_, mm) => {
                              const tx = sleeveLeftX + 10 + mm * 7.2;
                              return (
                                <line
                                  key={mm}
                                  x1={tx}
                                  y1="102"
                                  x2={tx}
                                  y2={mm % 5 === 0 ? 89 : 95}
                                  stroke="#0f172a"
                                  strokeWidth={mm % 5 === 0 ? 1.4 : 0.9}
                                />
                              );
                            })}
                            {/* Rotating Thimble + Knurled Ratchet */}
                            <polygon
                              points={`${thimbleEdgeX},76 ${thimbleEdgeX + 18},72 ${thimbleEdgeX + 18},132 ${thimbleEdgeX},128`}
                              fill="#e2e8f0"
                              stroke="#334155"
                              strokeWidth="1.2"
                            />
                            <rect
                              x={thimbleEdgeX + 18}
                              y="72"
                              width="78"
                              height="60"
                              fill="url(#sleeveMetal)"
                              stroke="#334155"
                              strokeWidth="1.2"
                            />
                            <rect
                              x={thimbleEdgeX + 96}
                              y="82"
                              width="28"
                              height="40"
                              rx="3"
                              fill="#334155"
                              stroke="#94a3b8"
                              strokeWidth="1"
                            />
                          </g>
                        );
                      })()}
                    </svg>
                  </div>

                  {/* Right: Scrollable Optical Magnifying Glass (Datum Line, Circular Scale & Movable Spindle Tip) */}
                  <div className="xl:col-span-4 flex flex-col items-center gap-2">
                    <div
                      onWheel={(e) => {
                        e.preventDefault();
                        setScrewLoupeDivOffset((prev) => clamp(Math.round(prev + Math.sign(e.deltaY)), -15, 15));
                      }}
                      className="relative w-52 h-52 rounded-full border-4 border-amber-400/80 bg-[#050914] shadow-2xl overflow-hidden flex flex-col items-center justify-center"
                    >
                      <svg viewBox="0 0 180 180" className="w-full h-full select-none">
                        <defs>
                          <clipPath id="screwLensClip">
                            <circle cx="90" cy="90" r="88" />
                          </clipPath>
                        </defs>
                        <g clipPath="url(#screwLensClip)">
                          <rect x="0" y="0" width="180" height="180" fill="#070d1a" />
                          {/* Upper half: Magnified Sleeve Datum + Circular Thimble edge */}
                          <rect x="0" y="28" width="112" height="66" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
                          <line x1="0" y1="61" x2="112" y2="61" stroke="#dc2626" strokeWidth="2" />
                          {Array.from({ length: 8 }).map((_, idx) => {
                            const mmBase = Math.max(0, Math.floor(screwObservedMm) - 3 + idx);
                            const tx = 14 + idx * 14;
                            return (
                              <g key={mmBase}>
                                <line
                                  x1={tx}
                                  y1="61"
                                  x2={tx}
                                  y2={mmBase % 5 === 0 ? 43 : 51}
                                  stroke="#0f172a"
                                  strokeWidth={mmBase % 5 === 0 ? 1.8 : 1.1}
                                />
                                {mmBase % 5 === 0 && (
                                  <text x={tx} y="39" textAnchor="middle" fontSize="9" fontWeight="700" fill="#0f172a" fontFamily="monospace">
                                    {mmBase}
                                  </text>
                                )}
                              </g>
                            );
                          })}

                          {/* Vertical Rotating Circular Scale scrolled by screwLoupeDivOffset */}
                          <rect x="112" y="22" width="68" height="78" fill="#e2e8f0" stroke="#334155" strokeWidth="1.5" />
                          {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((offset) => {
                            const shifted = offset + screwLoupeDivOffset;
                            const divNum =
                              ((screwCircularDiv + shifted) % screwCircularCount + screwCircularCount) %
                              screwCircularCount;
                            const ty = 61 - offset * 9;
                            const isDatum = revealAnswers && shifted === 0;
                            return (
                              <g key={offset}>
                                <line
                                  x1="112"
                                  y1={ty}
                                  x2={divNum % 5 === 0 ? 134 : 126}
                                  y2={ty}
                                  stroke={isDatum ? '#dc2626' : '#0f172a'}
                                  strokeWidth={isDatum ? 2.2 : 1.1}
                                />
                                {(divNum % 5 === 0 || isDatum) && (
                                  <text
                                    x="139"
                                    y={ty + 3}
                                    fontSize="9.5"
                                    fontWeight={isDatum ? '700' : '500'}
                                    fill={isDatum ? '#dc2626' : '#0f172a'}
                                    fontFamily="monospace"
                                  >
                                    {divNum}
                                  </text>
                                )}
                              </g>
                            );
                          })}

                          {/* Lower half: Magnified Spindle Face approaching Object Right Edge */}
                          {(() => {
                            const gapPx = (screwEffectiveGapMm - (screwObjectPlaced ? screwObjectTrueMm : 0)) * 28;
                            const spindleEdgeX = clamp(82 + gapPx, 82, 168);
                            return (
                              <>
                                {screwObjectPlaced && (
                                  <circle cx="34" cy="136" r="48" fill="url(#bobGrad)" stroke="#e2e8f0" strokeWidth="1.2" />
                                )}
                                <rect
                                  x={spindleEdgeX}
                                  y="114"
                                  width="110"
                                  height="44"
                                  fill="#cbd5e1"
                                  stroke="#334155"
                                  strokeWidth="1.5"
                                />
                              </>
                            );
                          })()}
                          <path d="M 22 45 Q 60 12 125 26" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="6" fill="none" strokeLinecap="round" />
                        </g>
                      </svg>
                      <div className="absolute bottom-2 px-2.5 py-0.5 rounded bg-slate-950/90 border border-amber-400/50 font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                        {revealAnswers ? `${screwObservedMm.toFixed(decimalsForLc(screwLc))} mm` : 'Loupe Active'}
                      </div>
                    </div>

                    <div className="w-full max-w-[220px] space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-300">
                        <span className="inline-flex items-center gap-1">
                          <ZoomIn className="h-3 w-3 text-amber-400" />
                          Scroll Thimble Div
                        </span>
                        <button
                          type="button"
                          onClick={() => setScrewLoupeDivOffset(0)}
                          className="text-amber-300 hover:underline"
                        >
                          Datum ({screwLoupeDivOffset >= 0 ? `+${screwLoupeDivOffset}` : screwLoupeDivOffset})
                        </button>
                      </div>
                      <input
                        type="range"
                        min={-15}
                        max={15}
                        step={1}
                        value={screwLoupeDivOffset}
                        onChange={(e) => setScrewLoupeDivOffset(Number(e.target.value))}
                        aria-label="Scroll circular scale inside screw gauge magnifying glass"
                        className="w-full accent-amber-400"
                      />
                    </div>
                  </div>
                </div>

                <RotaryKnobControl
                  label="Micrometer Ratchet Thimble"
                  subtitle={`1 rotation = ${screwPitchMm} mm (${screwCircularCount} div) · Min stop: ${screwObjectPlaced ? `${revealAnswers ? screwObjectTrueMm.toFixed(2) : '??'} mm` : '0.00 mm'}`}
                  value={screwEffectiveGapMm}
                  min={screwObjectPlaced ? screwObjectTrueMm : 0}
                  max={20}
                  step={screwLc}
                  mmPerTurn={screwPitchMm}
                  accentColor="#f59e0b"
                  touchingStop={screwTouchingObject}
                  onChange={(v) => setScrewGapMm(v)}
                />

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                    <div className="text-[11px] text-slate-500">Observed Reading</div>
                    <div className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                      {revealAnswers ? `${screwObservedMm.toFixed(decimalsForLc(screwLc))} mm` : 'Hidden'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                    <div className="text-[11px] text-slate-500">Zero Error (ZE)</div>
                    <div className="font-mono font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                      {revealAnswers
                        ? `${screwZeroErrorMm >= 0 ? `+${screwZeroErrorMm.toFixed(2)}` : screwZeroErrorMm.toFixed(2)} mm`
                        : 'Check Closed Spindle'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                    <div className="text-[11px] text-slate-500">Corrected (Obs - ZE)</div>
                    <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {revealAnswers ? `${screwCorrectedMm.toFixed(decimalsForLc(screwLc))} mm` : 'Compute Manually'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                    <div className="text-[11px] text-slate-500">PSR / Circular Div</div>
                    <div className="font-mono font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                      {revealAnswers ? `${screwPsrMm.toFixed(1)} mm · #${screwCircularDiv}` : 'Inspect Loupe'}
                    </div>
                  </div>
                </div>

                <ExperimentObservationTable
                  expId="screw_gauge"
                  rows={obsStore.screw_gauge}
                  onUpdateCell={(r, k, v) => handleUpdateObsCell('screw_gauge', r, k, v)}
                  onClearRows={() => handleClearObsRows('screw_gauge')}
                />
              </div>
            )}

            {/* 3. SPHEROMETER */}
            {activeExp === 'spherometer' && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                      Spherometer &amp; Convex Lens
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      Calibrated LC = {spheroLcMm} mm · R = (l² / 6h) + (h / 2)
                      {revealAnswers
                        ? ` = ${radiusOfCurvature.toFixed(2)} cm · Focal ≈ ${estimatedFocalLength.toFixed(2)} cm`
                        : ' · Record h on lens & flat glass plate'}
                    </p>
                  </div>
                  <div className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-300 tabular-nums">
                    {revealAnswers ? `h = ${spheroCorrectedMm.toFixed(decimalsForLc(spheroLcMm))} mm` : 'Read Circular Disc'}
                  </div>
                </div>

                {/* Place/Remove Curved Lens + Near-0 Reset + Normal vs Experiment Sample */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                      <button
                        type="button"
                        onClick={() => handleToggleSpheroLens(true)}
                        className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                          spheroLensPlaced
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Place Lens
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleSpheroLens(false)}
                        className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                          !spheroLensPlaced
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Flat Base (Remove Lens)
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleResetSpheroNearZero(false)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      Reset Near 0
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResetSpheroNearZero(true)}
                      className="rounded-lg border border-indigo-300/70 dark:border-indigo-700/60 bg-indigo-50/70 dark:bg-indigo-950/30 px-2.5 py-1.5 font-medium text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-950/50 whitespace-nowrap"
                    >
                      New Random Lens
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                      <button
                        type="button"
                        onClick={() => setSpheroSampleMode('normal')}
                        className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                          spheroSampleMode === 'normal'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Normal (0.00 ZE)
                      </button>
                      <button
                        type="button"
                        onClick={() => setSpheroSampleMode('experiment_sample')}
                        className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                          spheroSampleMode === 'experiment_sample'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Experiment Sample (Random ZE)
                      </button>
                    </div>
                    {spheroSampleMode === 'experiment_sample' && (
                      <button
                        type="button"
                        onClick={() => setSpheroRandomZeMm(rollRandomZeroErrorMm(spheroLcMm, 12))}
                        className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950/80 whitespace-nowrap tabular-nums"
                      >
                        Re-roll ZE ({spheroRandomZeMm >= 0 ? `+${spheroRandomZeMm.toFixed(2)}` : spheroRandomZeMm.toFixed(2)})
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-center rounded-2xl border border-slate-800 bg-[#09101f] p-4 sm:p-5">
                  <div className="xl:col-span-8 flex flex-col items-center">
                    <svg viewBox="0 0 420 220" className="w-full max-w-md h-auto select-none">
                      {/* Reference Flat Glass Plate y = 186 */}
                      <rect x="40" y="186" width="340" height="12" rx="2" fill="#1e293b" stroke="#475569" />
                      {/* Randomized Curved Lens when placed */}
                      {spheroLensPlaced && (
                        <path
                          d={`M 105 186 Q 210 ${186 - spheroTrueSagittaMm * 20} 315 186 Z`}
                          fill="#06b6d4"
                          fillOpacity="0.28"
                          stroke="#22d3ee"
                          strokeWidth="2.2"
                        />
                      )}
                      {/* 3 Fixed Outer Legs resting at y = 186 */}
                      <rect x="115" y="102" width="8" height="84" rx="2" fill="#94a3b8" />
                      <rect x="297" y="102" width="8" height="84" rx="2" fill="#94a3b8" />
                      {/* Circular Graduated Disc Frame */}
                      <rect x="108" y="92" width="204" height="12" rx="4" fill="#cbd5e1" stroke="#475569" />
                      {/* Central Screw Moving Vertically */}
                      {(() => {
                        const tipY = clamp(186 - spheroEffectiveTipMm * 10, 118, 186);
                        return (
                          <g>
                            <rect x="206" y={tipY - 122} width="8" height="122" fill="#fbbf24" stroke="#92400e" />
                            <ellipse cx="210" cy={tipY - 88} rx="52" ry="9" fill="#e2e8f0" stroke="#475569" strokeWidth="1.5" />
                            <rect x="198" y={tipY - 126} width="24" height="14" rx="2" fill="#64748b" />
                          </g>
                        );
                      })()}
                      {/* Vertical Pitch Scale Pillar */}
                      <rect x="266" y="42" width="12" height="60" fill="#e2e8f0" stroke="#475569" />
                    </svg>
                  </div>

                  {/* Spherometer Scrollable Optical Loupe */}
                  <div className="xl:col-span-4 flex flex-col items-center gap-2">
                    <div
                      onWheel={(e) => {
                        e.preventDefault();
                        setSpheroLoupeScrollOffset((prev) => clamp(Math.round(prev + Math.sign(e.deltaY)), -15, 15));
                      }}
                      className="relative w-52 h-52 rounded-full border-4 border-indigo-400/80 bg-[#050914] shadow-2xl overflow-hidden flex flex-col items-center justify-center"
                    >
                      <svg viewBox="0 0 180 180" className="w-full h-full select-none">
                        <defs>
                          <clipPath id="spheroLensClip">
                            <circle cx="90" cy="90" r="88" />
                          </clipPath>
                        </defs>
                        <g clipPath="url(#spheroLensClip)">
                          <rect x="0" y="0" width="180" height="180" fill="#070d1a" />
                          {/* Zoomed Disc Rim & Vertical Pitch Scale */}
                          <rect x="24" y="34" width="132" height="28" fill="#e2e8f0" stroke="#334155" strokeWidth="1.5" />
                          <line x1="90" y1="26" x2="90" y2="70" stroke="#dc2626" strokeWidth="2" />
                          {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((offset) => {
                            const shifted = offset + spheroLoupeScrollOffset;
                            const div = ((Math.round((spheroObservedMm * 100) + shifted) % 100) + 100) % 100;
                            const tx = 90 + offset * 14;
                            const isDatum = revealAnswers && shifted === 0;
                            return (
                              <g key={offset}>
                                <line x1={tx} y1="62" x2={tx} y2={isDatum ? 40 : 49} stroke={isDatum ? '#dc2626' : '#0f172a'} strokeWidth={isDatum ? 2 : 1.1} />
                                {(shifted % 2 === 0 || isDatum) && (
                                  <text x={tx} y="37" textAnchor="middle" fontSize="8.5" fill={isDatum ? '#dc2626' : '#0f172a'} fontFamily="monospace">
                                    {div}
                                  </text>
                                )}
                              </g>
                            );
                          })}

                          {/* Zoomed Central Screw Tip Approaching Lens Apex */}
                          {(() => {
                            const gapAboveApexPx =
                              (spheroEffectiveTipMm - (spheroLensPlaced ? spheroTrueSagittaMm : 0)) * 22;
                            const tipY = clamp(128 - gapAboveApexPx, 78, 128);
                            return (
                              <>
                                {spheroLensPlaced ? (
                                  <path d="M 10 156 Q 90 100 170 156 Z" fill="#06b6d4" fillOpacity="0.3" stroke="#22d3ee" strokeWidth="2" />
                                ) : (
                                  <rect x="0" y="128" width="180" height="16" fill="#334155" />
                                )}
                                <polygon
                                  points={`83,${tipY - 56} 97,${tipY - 56} 90,${tipY}`}
                                  fill="#fbbf24"
                                  stroke="#92400e"
                                  strokeWidth="1.2"
                                />
                              </>
                            );
                          })()}
                          <path d="M 22 45 Q 60 12 125 26" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="6" fill="none" strokeLinecap="round" />
                        </g>
                      </svg>
                      <div className="absolute bottom-2 px-2.5 py-0.5 rounded bg-slate-950/90 border border-indigo-400/50 font-mono text-[11px] font-bold text-indigo-300 tabular-nums">
                        {revealAnswers ? `${spheroObservedMm.toFixed(decimalsForLc(spheroLcMm))} mm` : 'Disc Loupe'}
                      </div>
                    </div>

                    <div className="w-full max-w-[220px] space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-300">
                        <span className="inline-flex items-center gap-1">
                          <ZoomIn className="h-3 w-3 text-indigo-400" />
                          Scroll Disc Scale
                        </span>
                        <button
                          type="button"
                          onClick={() => setSpheroLoupeScrollOffset(0)}
                          className="text-indigo-300 hover:underline"
                        >
                          Index ({spheroLoupeScrollOffset >= 0 ? `+${spheroLoupeScrollOffset}` : spheroLoupeScrollOffset})
                        </button>
                      </div>
                      <input
                        type="range"
                        min={-15}
                        max={15}
                        step={1}
                        value={spheroLoupeScrollOffset}
                        onChange={(e) => setSpheroLoupeScrollOffset(Number(e.target.value))}
                        aria-label="Scroll spherometer circular disc scale"
                        className="w-full accent-indigo-400"
                      />
                    </div>
                  </div>
                </div>

                <RotaryKnobControl
                  label="Spherometer Milled Screw Head"
                  subtitle={`Min stop: ${spheroLensPlaced ? `${spheroTrueSagittaMm.toFixed(2)} mm (lens apex)` : '0.00 mm (flat glass)'}`}
                  value={spheroEffectiveTipMm}
                  min={spheroLensPlaced ? spheroTrueSagittaMm : 0}
                  max={8}
                  step={spheroLcMm}
                  mmPerTurn={1.0}
                  accentColor="#6366f1"
                  touchingStop={spheroTouchingLens}
                  onChange={(v) => setSpheroScrewTipMm(v)}
                />

                <label className="block space-y-1 text-xs">
                  <div className="flex justify-between font-semibold">
                    <span>Outer Leg Spacing (l)</span>
                    <span className="font-mono tabular-nums">{spherometerLegDist.toFixed(1)} cm</span>
                  </div>
                  <input
                    type="range"
                    min={3.0}
                    max={8.0}
                    step={0.1}
                    value={spherometerLegDist}
                    onChange={(e) => setSpherometerLegDist(Number(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </label>

                <ExperimentObservationTable
                  expId="spherometer"
                  rows={obsStore.spherometer}
                  onUpdateCell={(r, k, v) => handleUpdateObsCell('spherometer', r, k, v)}
                  onClearRows={() => handleClearObsRows('spherometer')}
                />
              </div>
            )}

            {/* 4. SIMPLE PENDULUM */}
            {activeExp === 'pendulum' && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                      Simple Pendulum Visual Apparatus
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Oscillation period T = 2π√(L/g). Observe harmonic motion in real-time and record 3 timed trials.
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-blue-700 dark:text-cyan-300 tabular-nums">
                    {revealAnswers ? `T = ${timePeriod.toFixed(3)} s` : 'Use Stopwatch Popup'}
                  </span>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-[#09101f] p-4 flex flex-col items-center justify-center min-h-[300px] relative overflow-hidden">
                  <div className="w-36 h-4 bg-slate-700 rounded-b-md shadow-md z-10 flex items-center justify-center">
                    <div className="h-3 w-3 rounded-full bg-amber-400" />
                  </div>
                  <div
                    className="relative origin-top flex flex-col items-center"
                    style={{
                      height: `${Math.min(220, pendulumLength * 120)}px`,
                      transform: `rotate(${currentPendulumAngleRad}rad)`,
                    }}
                  >
                    <div className="w-0.5 h-full bg-gradient-to-b from-amber-200 via-slate-300 to-amber-300" />
                    <div className="relative -mt-1 w-9 h-9 rounded-full bg-gradient-to-br from-amber-300 via-amber-500 to-amber-800 border border-amber-200 flex items-center justify-center" />
                  </div>
                  <div className="absolute bottom-3 left-4 text-[11px] font-mono text-cyan-300 bg-slate-900/80 px-2.5 py-1 rounded-lg border border-slate-800 tabular-nums">
                    θ(t) = {((currentPendulumAngleRad * 180) / Math.PI).toFixed(1)}°
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <label className="space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span>Pendulum String Length (L)</span>
                      <span className="font-mono tabular-nums">{pendulumLength.toFixed(2)} m</span>
                    </div>
                    <input
                      type="range"
                      min={0.4}
                      max={2.5}
                      step={0.05}
                      value={pendulumLength}
                      onChange={(e) => setPendulumLength(Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span>Acceleration Due to Gravity (g)</span>
                      <span className="font-mono tabular-nums">{pendulumGravity.toFixed(2)} m/s²</span>
                    </div>
                    <input
                      type="range"
                      min={1.6}
                      max={20.0}
                      step={0.1}
                      value={pendulumGravity}
                      onChange={(e) => setPendulumGravity(Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </label>
                </div>

                <ExperimentObservationTable
                  expId="pendulum"
                  rows={obsStore.pendulum}
                  onUpdateCell={(r, k, v) => handleUpdateObsCell('pendulum', r, k, v)}
                  onClearRows={() => handleClearObsRows('pendulum')}
                />
              </div>
            )}

            {/* 5. HOOKE'S LAW (HELICAL DAMPED SPRING + SCROLLABLE OPTICAL RULER LOUPE) */}
            {activeExp === 'hookes_law' && (() => {
              const maxScaleCm = Math.max(30, Math.ceil((Math.max(springExtensionCm, liveSpringExtCm) * 1.35) / 10) * 10);
              const pxPerCm = 166 / maxScaleCm;
              const springTopY = 44;
              const springZeroY = 96;
              const hookY = clamp(springZeroY + liveSpringExtCm * pxPerCm, springTopY + 26, 266);
              const eqMarkY = clamp(springZeroY + springExtensionCm * pxPerCm, springTopY + 26, 266);

              const coilTurns = 12;
              const springHeight = hookY - springTopY - 12;
              const stepY = springHeight / coilTurns;
              const frontPaths: string[] = [];
              const backPaths: string[] = [];
              for (let c = 0; c < coilTurns; c++) {
                const y0 = springTopY + 6 + c * stepY;
                const yMid = y0 + stepY * 0.5;
                const y1 = y0 + stepY;
                backPaths.push(`M 134 ${y0.toFixed(1)} C 134 ${(y0 + stepY * 0.25).toFixed(1)}, 170 ${(yMid - stepY * 0.2).toFixed(1)}, 170 ${yMid.toFixed(1)}`);
                frontPaths.push(`M 170 ${yMid.toFixed(1)} C 170 ${(yMid + stepY * 0.25).toFixed(1)}, 134 ${(y1 - stepY * 0.2).toFixed(1)}, 134 ${y1.toFixed(1)}`);
              }

              const weightDiscCount = clamp(Math.round(appliedLoadKg / 0.25), 1, 8);
              const majorTickStep = maxScaleCm <= 40 ? 5 : maxScaleCm <= 90 ? 10 : 20;
              const rulerTicks: number[] = [];
              for (let cm = 0; cm <= maxScaleCm; cm += majorTickStep / 2) {
                rulerTicks.push(cm);
              }

              const loupeStepCm = maxScaleCm > 80 ? 1 : 0.5;
              const loupeCenterCm = Math.max(0, liveSpringExtCm + hookesLoupePanOffsetCm);
              const baseLoupeTick = Math.floor(loupeCenterCm / loupeStepCm) * loupeStepCm;
              const loupeTicks: number[] = [];
              for (let i = -5; i <= 5; i++) {
                const v = Number((baseLoupeTick + i * loupeStepCm).toFixed(2));
                if (v >= 0) loupeTicks.push(v);
              }

              return (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div>
                      <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                        Hooke&apos;s Law Helical Spring Stand
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        Scale LC = {scaleLcMm} mm · Restoring force F = kx · Period T = {springNaturalPeriodSec.toFixed(3)} s
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const pluckAmp = -Math.max(2.6, Math.min(10, springExtensionCm * 0.3 + 2.5));
                          triggerSpringOscillation(pluckAmp, springExtensionCm);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <Activity className="h-3.5 w-3.5" />
                        Pluck Mass
                      </button>
                      <button
                        type="button"
                        onClick={() => setSpringOscSustained((s) => !s)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          springOscSustained
                            ? 'border-purple-500 bg-purple-600/15 text-purple-600 dark:text-purple-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {springOscSustained ? 'Sustained SHM: ON' : 'Damped Settle'}
                      </button>
                      <span className="font-mono text-xs font-bold text-purple-600 dark:text-purple-300 tabular-nums">
                        {revealAnswers ? `Δx_eq = ${springExtensionCm.toFixed(2)} cm` : 'Read Scale Loupe'}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-center rounded-2xl border border-slate-800 bg-[#09101f] p-4 sm:p-5 min-h-[300px]">
                    <div className="xl:col-span-8 flex items-center justify-center">
                      <svg viewBox="0 0 360 320" className="w-full max-w-[440px] h-[270px] select-none">
                        <defs>
                          <linearGradient id="brassDiscGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#b45309" />
                            <stop offset="35%" stopColor="#fbbf24" />
                            <stop offset="68%" stopColor="#f59e0b" />
                            <stop offset="100%" stopColor="#78350f" />
                          </linearGradient>
                          <linearGradient id="retortRodGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#475569" />
                            <stop offset="50%" stopColor="#94a3b8" />
                            <stop offset="100%" stopColor="#334155" />
                          </linearGradient>
                        </defs>

                        {/* Heavy Retort Base & Bench */}
                        <rect x="20" y="298" width="320" height="12" rx="4" fill="#1e293b" stroke="#334155" strokeWidth="1.5" />
                        <rect x="34" y="286" width="36" height="14" rx="2" fill="#334155" />

                        {/* Vertical Steel Rod & Bosshead Clamp */}
                        <rect x="46" y="18" width="12" height="274" rx="3" fill="url(#retortRodGrad)" />
                        <rect x="42" y="24" width="128" height="11" rx="3" fill="#475569" stroke="#64748b" strokeWidth="1" />
                        <circle cx="52" cy="29.5" r="7" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />

                        {/* Top Suspension Loop */}
                        <line x1="152" y1="35" x2="152" y2={springTopY + 6} stroke="#cbd5e1" strokeWidth="2.6" strokeLinecap="round" />
                        <circle cx="152" cy="37" r="3.5" fill="#94a3b8" stroke="#e2e8f0" strokeWidth="1" />

                        {/* Vertical Calibrated Mirror/Meter Scale on Right */}
                        <rect x="228" y="34" width="44" height="260" rx="2" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5" />
                        <rect x="228" y="34" width="8" height="260" fill="#cbd5e1" />
                        {/* Equilibrium Ghost Marker */}
                        <line
                          x1="205"
                          y1={eqMarkY}
                          x2="236"
                          y2={eqMarkY}
                          stroke="#a855f7"
                          strokeWidth="1.3"
                          strokeDasharray="3 3"
                          opacity="0.7"
                        />
                        {rulerTicks.map((cm) => {
                          const y = springZeroY + cm * pxPerCm;
                          if (y > 286) return null;
                          const isMajor = cm % majorTickStep === 0;
                          return (
                            <g key={cm}>
                              <line
                                x1="228"
                                y1={y}
                                x2={isMajor ? 245 : 237}
                                y2={y}
                                stroke="#0f172a"
                                strokeWidth={isMajor ? 1.5 : 1}
                              />
                              {isMajor && (
                                <text
                                  x="248"
                                  y={y + 3}
                                  fontSize="8.5"
                                  fontWeight="700"
                                  fontFamily="monospace"
                                  fill="#0f172a"
                                >
                                  {cm}
                                </text>
                              )}
                            </g>
                          );
                        })}
                        <text x="234" y="47" fontSize="7.5" fontWeight="700" fontFamily="monospace" fill="#475569">
                          cm
                        </text>

                        {/* Helical Spring Coils */}
                        {backPaths.map((d, idx) => (
                          <path
                            key={`back-${idx}`}
                            d={d}
                            fill="none"
                            stroke="#475569"
                            strokeWidth="3.8"
                            strokeLinecap="round"
                          />
                        ))}
                        {frontPaths.map((d, idx) => (
                          <path
                            key={`front-${idx}`}
                            d={d}
                            fill="none"
                            stroke="#e2e8f0"
                            strokeWidth="3.8"
                            strokeLinecap="round"
                          />
                        ))}

                        {/* Bottom Suspension Stem, Red Knife-Edge Pointer & Stacked Brass Slotted Weights */}
                        <line x1="134" y1={springTopY + 6 + springHeight} x2="152" y2={hookY} stroke="#cbd5e1" strokeWidth="2.5" strokeLinecap="round" />
                        <circle cx="152" cy={hookY} r="3" fill="#e2e8f0" />

                        <line x1="152" y1={hookY} x2="218" y2={hookY} stroke="#ef4444" strokeWidth="2.4" strokeLinecap="round" />
                        <polygon points={`217,${hookY - 3.5} 227,${hookY} 217,${hookY + 3.5}`} fill="#ef4444" />

                        {/* Slotted Brass Weight Hanger */}
                        <line x1="152" y1={hookY} x2="152" y2={hookY + 8 + weightDiscCount * 4} stroke="#d97706" strokeWidth="3" />
                        {Array.from({ length: weightDiscCount }).map((_, idx) => {
                          const discY = hookY + 7 + idx * 4;
                          return (
                            <rect
                              key={idx}
                              x="134"
                              y={discY}
                              width="36"
                              height="3.4"
                              rx="1.2"
                              fill="url(#brassDiscGrad)"
                              stroke="#78350f"
                              strokeWidth="0.5"
                            />
                          );
                        })}
                        <rect
                          x="130"
                          y={hookY + 7 + weightDiscCount * 4}
                          width="44"
                          height="5"
                          rx="2"
                          fill="#92400e"
                          stroke="#fbbf24"
                          strokeWidth="0.7"
                        />
                        <text
                          x="152"
                          y={hookY + 23 + weightDiscCount * 4}
                          textAnchor="middle"
                          fontSize="9.5"
                          fontWeight="700"
                          fontFamily="monospace"
                          fill="#fbbf24"
                        >
                          {appliedLoadKg.toFixed(2)} kg
                        </text>
                      </svg>
                    </div>

                    {/* Scrollable Scale Knife-Edge Magnifier */}
                    <div className="xl:col-span-4 flex flex-col items-center gap-2">
                      <div
                        onWheel={(e) => {
                          e.preventDefault();
                          setHookesLoupePanOffsetCm((prev) => clamp(Number((prev + e.deltaY * 0.015).toFixed(2)), -12, 12));
                        }}
                        className="relative w-44 h-44 rounded-full border-4 border-purple-400/80 bg-[#050914] shadow-2xl overflow-hidden flex items-center justify-center"
                      >
                        <svg viewBox="0 0 160 160" className="w-full h-full">
                          <rect x="82" y="0" width="54" height="160" fill="#cbd5e1" stroke="#475569" />
                          {loupeTicks.map((tickCm) => {
                            const ty = 80 + (tickCm - loupeCenterCm) * 28;
                            if (ty < -10 || ty > 170) return null;
                            const isWholeCm = Math.abs(tickCm - Math.round(tickCm)) < 0.01;
                            return (
                              <g key={tickCm}>
                                <line
                                  x1="82"
                                  y1={ty}
                                  x2={isWholeCm ? 110 : 98}
                                  y2={ty}
                                  stroke="#0f172a"
                                  strokeWidth={isWholeCm ? 1.8 : 1.1}
                                />
                                {isWholeCm && (
                                  <text
                                    x="114"
                                    y={ty + 3.5}
                                    fontSize="10"
                                    fontWeight="700"
                                    fill="#0f172a"
                                    fontFamily="monospace"
                                  >
                                    {Math.round(tickCm)}
                                  </text>
                                )}
                              </g>
                            );
                          })}
                          {(() => {
                            const pointerY = clamp(80 + (liveSpringExtCm - loupeCenterCm) * 28, -12, 172);
                            return <polygon points={`22,${pointerY - 4} 78,${pointerY} 22,${pointerY + 4}`} fill="#ef4444" />;
                          })()}
                        </svg>
                        <div className="absolute bottom-2 px-2 py-0.5 rounded bg-slate-950/90 border border-purple-400/50 font-mono text-[11px] font-bold text-purple-300 tabular-nums">
                          {revealAnswers ? `${liveSpringExtCm.toFixed(2)} cm` : 'Scale Loupe'}
                        </div>
                      </div>
                      <div className="w-full max-w-[190px] space-y-1 text-[10px] font-mono text-slate-300">
                        <div className="flex items-center justify-between">
                          <span>Scroll Ruler</span>
                          <button
                            type="button"
                            onClick={() => setHookesLoupePanOffsetCm(0)}
                            className="text-purple-300 hover:underline"
                          >
                            Track Pointer
                          </button>
                        </div>
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={0.1}
                          value={hookesLoupePanOffsetCm}
                          onChange={(e) => setHookesLoupePanOffsetCm(Number(e.target.value))}
                          aria-label="Scroll Hooke's law ruler magnifier"
                          className="w-full accent-purple-400"
                        />
                        <div className="text-center text-slate-400 tabular-nums">
                          {revealAnswers ? `Live x(t) · F = ${loadForce.toFixed(2)} N` : 'Inspect Pointer vs Scale'}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <label className="space-y-1">
                      <div className="flex justify-between font-semibold">
                        <span>Spring Constant (k)</span>
                        <span className="font-mono tabular-nums">{springConstant} N/m</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={80}
                        step={5}
                        value={springConstant}
                        onChange={(e) => setSpringConstant(Number(e.target.value))}
                        className="w-full accent-purple-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <div className="flex justify-between font-semibold">
                        <span>Slotted Weights Load (m)</span>
                        <span className="font-mono tabular-nums">{appliedLoadKg.toFixed(2)} kg</span>
                      </div>
                      <input
                        type="range"
                        min={0.1}
                        max={2.0}
                        step={0.1}
                        value={appliedLoadKg}
                        onChange={(e) => setAppliedLoadKg(Number(e.target.value))}
                        className="w-full accent-purple-500"
                      />
                    </label>
                  </div>

                  <ExperimentObservationTable
                    expId="hookes_law"
                    rows={obsStore.hookes_law}
                    onUpdateCell={(r, k, v) => handleUpdateObsCell('hookes_law', r, k, v)}
                    onClearRows={() => handleClearObsRows('hookes_law')}
                  />
                </div>
              );
            })()}

            {/* 6. STOKES' LAW */}
            {activeExp === 'stokes_law' && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                      Stokes&apos; Law Viscous Fluid Cylinder
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Terminal velocity v = 2r²(ρ - σ)g / (9η) in glycerine.
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-teal-600 dark:text-teal-300 tabular-nums">
                    {revealAnswers ? `v = ${(terminalVelocity * 100).toFixed(2)} cm/s` : 'Time Fall A → B'}
                  </span>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-[#09101f] p-6 relative overflow-hidden min-h-[280px] flex items-center justify-center">
                  <div className="relative w-28 h-64 border-2 border-slate-400 bg-amber-400/20 rounded-b-2xl overflow-hidden flex flex-col justify-between">
                    <div className="w-full border-b border-dashed border-red-500 pt-8 px-1 text-[8px] font-mono text-red-400">
                      MARK A
                    </div>
                    <div
                      className="absolute left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-br from-slate-100 via-slate-400 to-slate-800 border border-slate-300"
                      style={{
                        width: `${Math.max(10, ballRadiusMm * 4.5)}px`,
                        height: `${Math.max(10, ballRadiusMm * 4.5)}px`,
                        top: `${Math.min(220, 15 + ballDropProgress * 200)}px`,
                      }}
                    />
                    <div className="w-full border-t border-dashed border-red-500 pb-8 px-1 text-[8px] font-mono text-red-400 text-right">
                      MARK B
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBallDropProgress(0)}
                    className="absolute right-6 bottom-6 rounded-lg bg-teal-600 hover:bg-teal-500 text-white px-3.5 py-2 text-xs font-semibold"
                  >
                    Drop New Ball
                  </button>
                </div>

                <label className="block space-y-1 text-xs">
                  <div className="flex justify-between font-semibold">
                    <span>Steel Ball Radius (r)</span>
                    <span className="font-mono tabular-nums">{ballRadiusMm.toFixed(1)} mm</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={5.0}
                    step={0.1}
                    value={ballRadiusMm}
                    onChange={(e) => setBallRadiusMm(Number(e.target.value))}
                    className="w-full accent-teal-500"
                  />
                </label>

                <ExperimentObservationTable
                  expId="stokes_law"
                  rows={obsStore.stokes_law}
                  onUpdateCell={(r, k, v) => handleUpdateObsCell('stokes_law', r, k, v)}
                  onClearRows={() => handleClearObsRows('stokes_law')}
                />
              </div>
            )}

            {/* 7. RESONANCE TUBE (WITH SCROLLABLE WATER MENISCUS LOUPE) */}
            {activeExp === 'resonance_tube' && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                      Acoustic Resonance Tube Apparatus
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      Scale LC = {scaleLcMm} mm
                      {revealAnswers
                        ? ` · First Resonance L₁ ≈ ${firstResonanceLengthCm.toFixed(1)} cm`
                        : ' · Adjust water level to hear/observe acoustic node'}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-cyan-600 dark:text-cyan-300 tabular-nums">
                    {revealAnswers ? `Level ${quantizedWaterCm.toFixed(2)} cm` : 'Read Meniscus Loupe'}
                  </span>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-center rounded-2xl border border-slate-800 bg-[#09101f] p-5 min-h-[280px]">
                  <div className="xl:col-span-8 flex flex-col items-center">
                    <div className={`text-xs font-mono font-bold flex items-center gap-1 mb-2 ${isResonating ? 'text-emerald-400' : 'text-slate-400'}`}>
                      <Volume2 className="h-4 w-4" />
                      {tuningFrequencyHz} Hz Tuning Fork
                    </div>
                    <div className="relative w-20 h-56 border-2 border-slate-300 bg-slate-900/60 rounded-b-lg overflow-hidden flex flex-col justify-end">
                      <div className="relative w-full flex-1 flex items-center justify-center">
                        {isResonating && (
                          <div className="w-12 h-full border-x-2 border-cyan-400/80 bg-cyan-400/20 rounded-full" />
                        )}
                      </div>
                      <div
                        className="w-full bg-gradient-to-t from-blue-700 to-cyan-500 transition-all"
                        style={{ height: `${Math.min(90, Math.max(10, quantizedWaterCm * 2.2))}%` }}
                      />
                    </div>
                    {revealAnswers && isResonating && (
                      <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                        <Sparkles className="h-4 w-4 text-emerald-400" />
                        Acoustic Resonance Detected (Node at Water Meniscus)
                      </div>
                    )}
                  </div>

                  {/* Scrollable Meniscus Optical Loupe */}
                  <div className="xl:col-span-4 flex flex-col items-center gap-2">
                    <div
                      onWheel={(e) => {
                        e.preventDefault();
                        setResonanceLoupeOffsetCm((prev) => clamp(Number((prev + e.deltaY * 0.015).toFixed(2)), -8, 8));
                      }}
                      className="relative w-44 h-44 rounded-full border-4 border-cyan-400/80 bg-[#050914] shadow-2xl overflow-hidden flex items-center justify-center"
                    >
                      <svg viewBox="0 0 160 160" className="w-full h-full">
                        <rect x="86" y="0" width="48" height="160" fill="#cbd5e1" stroke="#475569" />
                        {(() => {
                          const focusCm = Math.max(0, quantizedWaterCm + resonanceLoupeOffsetCm);
                          const baseCm = Math.round(focusCm);
                          const meniscusY = clamp(80 + (quantizedWaterCm - focusCm) * 22, -20, 180);
                          return (
                            <>
                              {[-3, -2, -1, 0, 1, 2, 3].map((off) => {
                                const cm = Math.max(0, baseCm + off);
                                const ty = 80 + (cm - focusCm) * 22;
                                return (
                                  <g key={`${off}-${cm}`}>
                                    <line x1="86" y1={ty} x2={cm % 5 === 0 ? 112 : 102} y2={ty} stroke="#0f172a" strokeWidth="1.6" />
                                    <text x="116" y={ty + 3} fontSize="10" fontWeight="700" fill="#0f172a" fontFamily="monospace">
                                      {cm}
                                    </text>
                                  </g>
                                );
                              })}
                              <path
                                d={`M 10 ${meniscusY} Q 48 ${meniscusY + 7} 86 ${meniscusY} L 86 170 L 10 170 Z`}
                                fill="#06b6d4"
                                fillOpacity="0.45"
                                stroke="#22d3ee"
                                strokeWidth="1.5"
                              />
                            </>
                          );
                        })()}
                      </svg>
                      <div className="absolute bottom-2 px-2 py-0.5 rounded bg-slate-950/90 border border-cyan-400/50 font-mono text-[11px] font-bold text-cyan-300 tabular-nums">
                        {revealAnswers ? `${quantizedWaterCm.toFixed(2)} cm` : 'Meniscus Loupe'}
                      </div>
                    </div>
                    <div className="w-full max-w-[190px] space-y-1 text-[10px] font-mono text-slate-300">
                      <div className="flex items-center justify-between">
                        <span>Scroll Scale</span>
                        <button
                          type="button"
                          onClick={() => setResonanceLoupeOffsetCm(0)}
                          className="text-cyan-300 hover:underline"
                        >
                          Track Meniscus
                        </button>
                      </div>
                      <input
                        type="range"
                        min={-8}
                        max={8}
                        step={0.1}
                        value={resonanceLoupeOffsetCm}
                        onChange={(e) => setResonanceLoupeOffsetCm(Number(e.target.value))}
                        aria-label="Scroll resonance tube meniscus magnifier"
                        className="w-full accent-cyan-400"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <label className="space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span>Tuning Fork Frequency</span>
                      <span className="font-mono tabular-nums">{tuningFrequencyHz} Hz</span>
                    </div>
                    <select
                      value={tuningFrequencyHz}
                      onChange={(e) => setTuningFrequencyHz(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
                    >
                      <option value={256}>256 Hz (C Tuning Fork)</option>
                      <option value={320}>320 Hz (E Tuning Fork)</option>
                      <option value={384}>384 Hz (G Tuning Fork)</option>
                      <option value={512}>512 Hz (High C₂ Tuning Fork)</option>
                    </select>
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span>Water Column Height</span>
                      <span className="font-mono tabular-nums">{quantizedWaterCm.toFixed(2)} cm</span>
                    </div>
                    <input
                      type="range"
                      min={5.0}
                      max={40.0}
                      step={Math.max(0.05, scaleLcMm / 10)}
                      value={waterLevelCm}
                      onChange={(e) => setWaterLevelCm(Number(e.target.value))}
                      className="w-full accent-cyan-500"
                    />
                  </label>
                </div>

                <ExperimentObservationTable
                  expId="resonance_tube"
                  rows={obsStore.resonance_tube}
                  onUpdateCell={(r, k, v) => handleUpdateObsCell('resonance_tube', r, k, v)}
                  onClearRows={() => handleClearObsRows('resonance_tube')}
                />
              </div>
            )}
          </div>
          )}
        </div>
      )}

      <FullMarksSetupModal
        open={fullMarksPromptOpen}
        labTitle="Physics Practical Lab"
        defaultMarks={15}
        defaultDurationMin={180}
        onConfirm={handleConfirmExamSetup}
        onCancel={() => setFullMarksPromptOpen(false)}
      />

      <ExamProctorOverlay
        active={labMode === 'exam' && Boolean(examConfig)}
        labName="Physics Practical"
        durationMinutes={examConfig?.durationMin || 180}
        onOpenCalculator={() => utilityTools.setCalcOpen(true)}
        onExitExam={() => {
          setLabMode('learning');
          setExamConfig(null);
          setSelectedSetNumber(null);
          setExamPaper([]);
        }}
      />

      <WorkspaceUtilityPopups tools={utilityTools} scopeLabel="Physics Lab" />

      {labNotebookOpen && (
        <LabNotebookPanel
          modal
          labId="physics"
          userKey={userKey}
          supportsObservationArrow={false}
          onClose={() => setLabNotebookOpen(false)}
          onOpenInAsanPaper={() => setLabNotebookOpen(false)}
        />
      )}

      <ConfirmActionModal
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title || 'Confirm Delete'}
        message={pendingConfirm?.message || ''}
        confirmLabel={pendingConfirm?.confirmLabel || 'Delete'}
        danger
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          pendingConfirm?.action();
          setPendingConfirm(null);
        }}
      />
    </div>
  );
};
