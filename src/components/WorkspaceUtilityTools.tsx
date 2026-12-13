import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  Calculator,
  Flag,
  Gauge,
  GripHorizontal,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Timer as TimerIcon,
  X,
} from 'lucide-react';
import { CasioFx82MsView } from './CasioFx82MsView';

export interface FloatingToolWindowProps {
  title: string;
  icon: React.ReactNode;
  initialPos: { x: number; y: number };
  initialSize: { w: number; h: number };
  minSize: { w: number; h: number };
  maxSize: { w: number; h: number };
  onClose: () => void;
  children: React.ReactNode;
}

export const FloatingToolWindow: React.FC<FloatingToolWindowProps> = ({
  title,
  icon,
  initialPos,
  initialSize,
  minSize,
  maxSize,
  onClose,
  children,
}) => {
  const [pos, setPos] = useState(() => {
    if (typeof window === 'undefined') return initialPos;
    return {
      x: Math.max(8, Math.min(window.innerWidth - Math.min(initialSize.w, 260), initialPos.x)),
      y: Math.max(8, Math.min(window.innerHeight - 120, initialPos.y)),
    };
  });
  const [size, setSize] = useState(initialSize);
  const [minimized, setMinimized] = useState(false);

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...pos };

    const onMove = (ev: PointerEvent) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setPos({
        x: Math.max(8, Math.min(vw - 180, orig.x + (ev.clientX - startX))),
        y: Math.max(8, Math.min(vh - 64, orig.y + (ev.clientY - startY))),
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...size };

    const onMove = (ev: PointerEvent) => {
      setSize({
        w: Math.max(minSize.w, Math.min(maxSize.w, orig.w + (ev.clientX - startX))),
        h: Math.max(minSize.h, Math.min(maxSize.h, orig.h + (ev.clientY - startY))),
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  return (
    <div
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        width: `${Math.min(size.w, typeof window !== 'undefined' ? window.innerWidth - 16 : size.w)}px`,
        height: minimized ? 'auto' : `${size.h}px`,
      }}
      className="fixed z-[75] flex flex-col rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden select-text"
    >
      <div
        onPointerDown={startDrag}
        className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 cursor-move select-none"
      >
        <div className="flex items-center gap-2 min-w-0 text-xs font-semibold text-slate-800 dark:text-slate-100">
          {icon}
          <span className="truncate font-mono">{title}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setMinimized((m) => !m)}
            title={minimized ? 'Restore window' : 'Minimize window'}
            className="rounded p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
          >
            {minimized ? <Maximize2 className="h-3.5 w-3.5" /> : <Minimize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close popup"
            className="rounded p-1 text-slate-500 hover:bg-rose-100 dark:hover:bg-rose-950/60 hover:text-rose-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {!minimized && (
        <div className="relative flex-1 min-h-0 overflow-auto p-2.5 bg-slate-50 dark:bg-slate-950/70">
          {children}
          <div
            onPointerDown={startResize}
            title="Drag corner to resize popup"
            className="sticky bottom-0 left-full ml-auto -mr-1 -mb-1 flex h-5 w-5 cursor-nwse-resize items-end justify-end p-0.5 text-slate-400 hover:text-blue-600 dark:hover:text-cyan-400"
          >
            <GripHorizontal className="h-3.5 w-3.5 -rotate-45" />
          </div>
        </div>
      )}
    </div>
  );
};

export function formatStopwatchReadout(ms: number): string {
  const safe = Math.max(0, Math.floor(ms));
  const hours = Math.floor(safe / 3_600_000);
  const mins = Math.floor((safe % 3_600_000) / 60_000);
  const secs = Math.floor((safe % 60_000) / 1000);
  const cs = Math.floor((safe % 1000) / 10);
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  const cc = String(cs).padStart(2, '0');
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${mm}:${ss}.${cc}`;
  }
  return `${mm}:${ss}.${cc}`;
}

export function formatCountdownReadout(ms: number): string {
  const safeSec = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(safeSec / 3600);
  const mins = Math.floor((safeSec % 3600) / 60);
  const secs = safeSec % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

function playUtilityChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1200);
  } catch {
    // ignore Web Audio autoplay restrictions
  }
}

export interface StopwatchLap {
  id: number;
  totalMs: number;
  splitMs: number;
}

export interface WorkspaceUtilityController {
  calcOpen: boolean;
  setCalcOpen: React.Dispatch<React.SetStateAction<boolean>>;
  stopwatchOpen: boolean;
  setStopwatchOpen: React.Dispatch<React.SetStateAction<boolean>>;
  stopwatchRunning: boolean;
  stopwatchElapsedMs: number;
  stopwatchLaps: StopwatchLap[];
  toggleStopwatch: () => void;
  recordLap: () => void;
  resetStopwatch: () => void;
  timerOpen: boolean;
  setTimerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  timerRunning: boolean;
  timerTargetMs: number;
  timerRemainingMs: number;
  timerFinished: boolean;
  timerSoundEnabled: boolean;
  setTimerSoundEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  toggleTimer: () => void;
  resetTimer: () => void;
  setTimerDurationMs: (ms: number) => void;
  dismissTimerFinished: () => void;
}

export function useWorkspaceUtilityTools(defaultTimerMs = 120_000): WorkspaceUtilityController {
  const [calcOpen, setCalcOpen] = useState(false);

  // Precision Stopwatch
  const [stopwatchOpen, setStopwatchOpen] = useState(false);
  const [stopwatchRunning, setStopwatchRunning] = useState(false);
  const [stopwatchElapsedMs, setStopwatchElapsedMs] = useState(0);
  const [stopwatchLaps, setStopwatchLaps] = useState<StopwatchLap[]>([]);
  const swAccumulatedRef = useRef(0);
  const swStartedAtRef = useRef(0);

  // Countdown Timer
  const [timerOpen, setTimerOpen] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerTargetMs, setTimerTargetMs] = useState(defaultTimerMs);
  const [timerRemainingMs, setTimerRemainingMs] = useState(defaultTimerMs);
  const [timerFinished, setTimerFinished] = useState(false);
  const [timerSoundEnabled, setTimerSoundEnabled] = useState(true);
  const tmEndAtRef = useRef(0);

  useEffect(() => {
    if (!stopwatchRunning) return;
    swStartedAtRef.current = performance.now();
    const id = window.setInterval(() => {
      setStopwatchElapsedMs(swAccumulatedRef.current + (performance.now() - swStartedAtRef.current));
    }, 50);
    return () => {
      swAccumulatedRef.current += performance.now() - swStartedAtRef.current;
      window.clearInterval(id);
    };
  }, [stopwatchRunning]);

  useEffect(() => {
    if (!timerRunning) return;
    tmEndAtRef.current = performance.now() + timerRemainingMs;
    const id = window.setInterval(() => {
      const rem = Math.max(0, tmEndAtRef.current - performance.now());
      setTimerRemainingMs(rem);
      if (rem <= 0) {
        setTimerRunning(false);
        setTimerFinished(true);
        if (timerSoundEnabled) {
          playUtilityChime();
        }
      }
    }, 80);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timerRunning, timerSoundEnabled]);

  const toggleStopwatch = useCallback(() => {
    setStopwatchRunning((running) => {
      if (running) {
        const latest = swAccumulatedRef.current + (performance.now() - swStartedAtRef.current);
        setStopwatchElapsedMs(latest);
        return false;
      }
      return true;
    });
  }, []);

  const recordLap = useCallback(() => {
    const current = stopwatchRunning
      ? swAccumulatedRef.current + (performance.now() - swStartedAtRef.current)
      : stopwatchElapsedMs;
    if (current <= 0) return;
    setStopwatchLaps((prev) => {
      const lastTotal = prev[0]?.totalMs ?? 0;
      return [
        {
          id: prev.length + 1,
          totalMs: current,
          splitMs: Math.max(0, current - lastTotal),
        },
        ...prev,
      ];
    });
  }, [stopwatchRunning, stopwatchElapsedMs]);

  const resetStopwatch = useCallback(() => {
    setStopwatchRunning(false);
    swAccumulatedRef.current = 0;
    setStopwatchElapsedMs(0);
    setStopwatchLaps([]);
  }, []);

  const setTimerDurationMs = useCallback((ms: number) => {
    const clamped = Math.max(1000, Math.min(180 * 60_000, Math.round(ms)));
    setTimerRunning(false);
    setTimerFinished(false);
    setTimerTargetMs(clamped);
    setTimerRemainingMs(clamped);
  }, []);

  const toggleTimer = useCallback(() => {
    if (timerRemainingMs <= 0) {
      setTimerFinished(false);
      setTimerRemainingMs(timerTargetMs);
      setTimerRunning(true);
      return;
    }
    setTimerFinished(false);
    setTimerRunning((r) => !r);
  }, [timerRemainingMs, timerTargetMs]);

  const resetTimer = useCallback(() => {
    setTimerRunning(false);
    setTimerFinished(false);
    setTimerRemainingMs(timerTargetMs);
  }, [timerTargetMs]);

  const dismissTimerFinished = useCallback(() => {
    setTimerFinished(false);
    setTimerRemainingMs(timerTargetMs);
  }, [timerTargetMs]);

  return {
    calcOpen,
    setCalcOpen,
    stopwatchOpen,
    setStopwatchOpen,
    stopwatchRunning,
    stopwatchElapsedMs,
    stopwatchLaps,
    toggleStopwatch,
    recordLap,
    resetStopwatch,
    timerOpen,
    setTimerOpen,
    timerRunning,
    timerTargetMs,
    timerRemainingMs,
    timerFinished,
    timerSoundEnabled,
    setTimerSoundEnabled,
    toggleTimer,
    resetTimer,
    setTimerDurationMs,
    dismissTimerFinished,
  };
}

interface WorkspaceUtilityBarProps {
  tools: WorkspaceUtilityController;
  compact?: boolean;
}

export const WorkspaceUtilityBar: React.FC<WorkspaceUtilityBarProps> = ({
  tools,
  compact = false,
}) => {
  const showSwTime = tools.stopwatchRunning || tools.stopwatchElapsedMs > 0;
  const showTmTime =
    tools.timerRunning || tools.timerFinished || tools.timerRemainingMs !== tools.timerTargetMs;

  const btnPad = compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs';

  return (
    <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/70 p-0.5 shrink-0">
      <button
        type="button"
        onClick={() => tools.setCalcOpen((v) => !v)}
        title="Open Scientific Calculator (Casio fx-82MS)"
        className={`inline-flex items-center gap-1.5 rounded-md font-semibold whitespace-nowrap transition-colors ${btnPad} ${
          tools.calcOpen
            ? 'bg-blue-600 text-white shadow-xs'
            : 'text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700'
        }`}
      >
        <Calculator className="h-3.5 w-3.5 shrink-0" />
        <span>Calculator</span>
      </button>

      <button
        type="button"
        onClick={() => tools.setStopwatchOpen((v) => !v)}
        title="Open Precision Stopwatch"
        className={`inline-flex items-center gap-1.5 rounded-md font-semibold whitespace-nowrap transition-colors ${btnPad} ${
          tools.stopwatchOpen || tools.stopwatchRunning
            ? 'bg-emerald-600 text-white shadow-xs'
            : 'text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700'
        }`}
      >
        <Gauge className="h-3.5 w-3.5 shrink-0" />
        <span>Stopwatch</span>
        {showSwTime && (
          <span className="font-mono text-[10px] tabular-nums opacity-95">
            {formatStopwatchReadout(tools.stopwatchElapsedMs)}
          </span>
        )}
      </button>

      <button
        type="button"
        onClick={() => tools.setTimerOpen((v) => !v)}
        title="Open Countdown Timer"
        className={`inline-flex items-center gap-1.5 rounded-md font-semibold whitespace-nowrap transition-colors ${btnPad} ${
          tools.timerFinished
            ? 'bg-rose-600 text-white shadow-xs'
            : tools.timerOpen || tools.timerRunning
              ? 'bg-amber-600 text-white shadow-xs'
              : 'text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700'
        }`}
      >
        <TimerIcon className="h-3.5 w-3.5 shrink-0" />
        <span>Timer</span>
        {showTmTime && (
          <span className="font-mono text-[10px] tabular-nums opacity-95">
            {tools.timerFinished ? 'Done' : formatCountdownReadout(tools.timerRemainingMs)}
          </span>
        )}
      </button>
    </div>
  );
};

interface WorkspaceUtilityPopupsProps {
  tools: WorkspaceUtilityController;
  scopeLabel: string;
}

const TIMER_PRESETS_MIN = [1, 2, 5, 10, 15, 30];

export const WorkspaceUtilityPopups: React.FC<WorkspaceUtilityPopupsProps> = ({
  tools,
  scopeLabel,
}) => {
  const [customMin, setCustomMin] = useState('5');
  const [customSec, setCustomSec] = useState('0');

  const applyCustomTimer = (e: React.FormEvent) => {
    e.preventDefault();
    const m = Math.max(0, Math.min(180, Number(customMin) || 0));
    const s = Math.max(0, Math.min(59, Number(customSec) || 0));
    const totalMs = (m * 60 + s) * 1000;
    if (totalMs > 0) {
      tools.setTimerDurationMs(totalMs);
    }
  };

  return (
    <>
      {tools.calcOpen && (
        <FloatingToolWindow
          title={`${scopeLabel} · Casio fx-82MS Calculator`}
          icon={<Calculator className="h-4 w-4 text-blue-600 dark:text-cyan-400" />}
          initialPos={{ x: 84, y: 82 }}
          initialSize={{ w: 390, h: 590 }}
          minSize={{ w: 320, h: 420 }}
          maxSize={{ w: 540, h: 740 }}
          onClose={() => tools.setCalcOpen(false)}
        >
          <CasioFx82MsView compactPopup />
        </FloatingToolWindow>
      )}

      {tools.stopwatchOpen && (
        <FloatingToolWindow
          title={`${scopeLabel} · Stopwatch`}
          icon={<Gauge className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
          initialPos={{ x: 495, y: 82 }}
          initialSize={{ w: 320, h: 310 }}
          minSize={{ w: 270, h: 240 }}
          maxSize={{ w: 480, h: 500 }}
          onClose={() => tools.setStopwatchOpen(false)}
        >
          <div className="space-y-3 text-slate-900 dark:text-white">
            <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-900 text-emerald-400 py-3.5 px-3 text-center font-mono text-3xl font-bold tracking-wider tabular-nums">
              {formatStopwatchReadout(tools.stopwatchElapsedMs)}
            </div>

            <div className="flex items-center gap-2 font-mono text-xs">
              <button
                type="button"
                onClick={tools.toggleStopwatch}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 font-bold text-white transition-colors ${
                  tools.stopwatchRunning
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {tools.stopwatchRunning ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                {tools.stopwatchRunning ? 'Pause' : 'Start'}
              </button>
              <button
                type="button"
                onClick={tools.recordLap}
                disabled={tools.stopwatchElapsedMs <= 0}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45"
              >
                <Flag className="h-3.5 w-3.5" />
                Lap
              </button>
              <button
                type="button"
                onClick={tools.resetStopwatch}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>

            {tools.stopwatchLaps.length > 0 && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="grid grid-cols-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <span>Lap</span>
                  <span className="text-right">Split</span>
                  <span className="text-right">Total</span>
                </div>
                <div className="max-h-32 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px] tabular-nums">
                  {tools.stopwatchLaps.map((lap) => (
                    <div key={lap.id} className="grid grid-cols-3 px-2.5 py-1.5">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        #{lap.id}
                      </span>
                      <span className="text-right text-slate-500 dark:text-slate-400">
                        +{formatStopwatchReadout(lap.splitMs)}
                      </span>
                      <span className="text-right font-bold text-slate-900 dark:text-white">
                        {formatStopwatchReadout(lap.totalMs)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </FloatingToolWindow>
      )}

      {tools.timerOpen && (
        <FloatingToolWindow
          title={`${scopeLabel} · Countdown Timer`}
          icon={<TimerIcon className="h-4 w-4 text-amber-600 dark:text-amber-400" />}
          initialPos={{ x: 525, y: 410 }}
          initialSize={{ w: 330, h: 320 }}
          minSize={{ w: 280, h: 255 }}
          maxSize={{ w: 480, h: 480 }}
          onClose={() => tools.setTimerOpen(false)}
        >
          <div className="space-y-3 text-slate-900 dark:text-white">
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>Target: {formatCountdownReadout(tools.timerTargetMs)}</span>
              <button
                type="button"
                onClick={() => tools.setTimerSoundEnabled((v) => !v)}
                className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {tools.timerSoundEnabled ? (
                  <>
                    <Bell className="h-3 w-3 text-amber-600" />
                    Sound On
                  </>
                ) : (
                  <>
                    <BellOff className="h-3 w-3 text-slate-400" />
                    Muted
                  </>
                )}
              </button>
            </div>

            <div
              className={`rounded-xl border py-3.5 px-3 text-center font-mono text-3xl font-bold tracking-wider tabular-nums ${
                tools.timerFinished
                  ? 'border-rose-500 bg-rose-950 text-rose-300'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-900 text-amber-300'
              }`}
            >
              {formatCountdownReadout(tools.timerRemainingMs)}
            </div>

            {tools.timerFinished && (
              <div className="flex items-center justify-between rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                <span>Time is up!</span>
                <button
                  type="button"
                  onClick={tools.dismissTimerFinished}
                  className="rounded bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white hover:bg-rose-700"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="grid grid-cols-6 gap-1 font-mono text-[10px]">
              {TIMER_PRESETS_MIN.map((min) => {
                const ms = min * 60_000;
                const active = tools.timerTargetMs === ms;
                return (
                  <button
                    key={min}
                    type="button"
                    onClick={() => {
                      tools.setTimerDurationMs(ms);
                      setCustomMin(String(min));
                      setCustomSec('0');
                    }}
                    className={`rounded border py-1 font-bold transition-colors ${
                      active
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {min}m
                  </button>
                );
              })}
            </div>

            <form onSubmit={applyCustomTimer} className="flex items-center gap-1.5 text-xs">
              <label className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-400">
                Min
                <input
                  type="number"
                  min={0}
                  max={180}
                  value={customMin}
                  onChange={(e) => setCustomMin(e.target.value)}
                  className="w-14 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-400">
                Sec
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={customSec}
                  onChange={(e) => setCustomSec(e.target.value)}
                  className="w-14 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100"
                />
              </label>
              <button
                type="submit"
                className="ml-auto rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Set
              </button>
            </form>

            <div className="flex items-center gap-2 font-mono text-xs">
              <button
                type="button"
                onClick={tools.toggleTimer}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 font-bold text-white transition-colors ${
                  tools.timerRunning
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {tools.timerRunning ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                {tools.timerRunning ? 'Pause' : tools.timerFinished ? 'Restart' : 'Start'}
              </button>
              <button
                type="button"
                onClick={tools.resetTimer}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          </div>
        </FloatingToolWindow>
      )}
    </>
  );
};
