import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bug,
  CheckCircle2,
  CornerDownRight,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Terminal,
} from 'lucide-react';
import type { IpoDryRunReport } from '../../lib/pdm/ipoDryRunTracer';

interface IpoDebuggerPanelProps {
  report: IpoDryRunReport;
  activeStepIdx: number;
  onChangeStepIdx: (idx: number) => void;
  onRerunTrace: () => void;
  onFocusLine: (lineNo: number) => void;
}

export const IpoDebuggerPanel: React.FC<IpoDebuggerPanelProps> = ({
  report,
  activeStepIdx,
  onChangeStepIdx,
  onRerunTrace,
  onFocusLine,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeIpoStage, setActiveIpoStage] = useState<'ALL' | 'INPUT' | 'PROCESS' | 'OUTPUT'>('ALL');

  const totalSteps = report.steps.length;
  const clampedIdx = totalSteps === 0 ? 0 : Math.min(Math.max(activeStepIdx, 0), totalSteps - 1);
  const currentStep = report.steps[clampedIdx];

  useEffect(() => {
    if (!isPlaying) return;
    if (totalSteps === 0 || clampedIdx >= totalSteps - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      onChangeStepIdx(clampedIdx + 1);
    }, 520);
    return () => window.clearTimeout(timer);
  }, [isPlaying, clampedIdx, totalSteps, onChangeStepIdx]);

  const varsEntries = currentStep ? Object.entries(currentStep.varsSnapshot) : [];

  return (
    <div className="space-y-4">
      {/* Control & Playback Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRerunTrace}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Re-run Dry Trace
          </button>

          <div className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                onChangeStepIdx(0);
              }}
              disabled={clampedIdx <= 0}
              aria-label="First step"
              className="rounded-md p-1.5 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                onChangeStepIdx(Math.max(0, clampedIdx - 1));
              }}
              disabled={clampedIdx <= 0}
              className="rounded-md px-2 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying((v) => !v)}
              disabled={totalSteps <= 1}
              className="inline-flex items-center gap-1 rounded-md bg-slate-900 dark:bg-cyan-500 px-2.5 py-1 text-xs font-semibold text-white dark:text-slate-950 disabled:opacity-40 whitespace-nowrap"
            >
              {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                onChangeStepIdx(Math.min(totalSteps - 1, clampedIdx + 1));
              }}
              disabled={clampedIdx >= totalSteps - 1}
              className="rounded-md px-2 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40"
            >
              Next
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                onChangeStepIdx(Math.max(0, totalSteps - 1));
              }}
              disabled={clampedIdx >= totalSteps - 1}
              aria-label="Last step"
              className="rounded-md p-1.5 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
          <div className="font-mono text-slate-700 dark:text-slate-200">
            Step <strong>{totalSteps === 0 ? 0 : clampedIdx + 1}</strong> / {totalSteps}
            {currentStep && (
              <>
                <span className="mx-1.5 text-slate-400">·</span>
                <button
                  type="button"
                  onClick={() => onFocusLine(currentStep.lineNo)}
                  className="font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                >
                  Line {currentStep.lineNo} ({currentStep.methodName}())
                </button>
              </>
            )}
          </div>
          <div
            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
              report.hasError
                ? 'text-rose-700 dark:text-rose-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {report.hasError ? (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{report.hasError ? 'Error Detected' : 'Nominal Trace'}</span>
          </div>
        </div>

        {totalSteps > 1 && (
          <div className="w-full pt-1">
            <label className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
              <span>Dry-Run Timeline Position</span>
              <span className="font-mono tabular-nums">
                Step {clampedIdx + 1} of {totalSteps}
              </span>
            </label>
            <input
              type="range"
              min={0}
              max={totalSteps - 1}
              value={clampedIdx}
              onChange={(e) => {
                setIsPlaying(false);
                onChangeStepIdx(Number(e.target.value));
              }}
              className="w-full accent-blue-600 cursor-pointer"
            />
          </div>
        )}
      </div>

      {/* Interactive IPO Flow Pipeline (INPUT -> PROCESS + METHOD JUMPS -> OUTPUT) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              IPO Cycle Analysis &amp; Dry-Run Flow
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Inspect variables step-by-step across Input, Process (with Method Jumps), and Output stages.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            {(['ALL', 'INPUT', 'PROCESS', 'OUTPUT'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveIpoStage(tab)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  activeIpoStage === tab
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                {tab === 'ALL' ? 'All Stages' : tab}
              </button>
            ))}
          </div>
        </div>

        {/* 3-Node IPO Connected Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
          {/* STAGE 1: INPUT */}
          {(activeIpoStage === 'ALL' || activeIpoStage === 'INPUT') && (
            <div className="flex flex-col justify-between rounded-xl border border-amber-300/70 dark:border-amber-700/60 bg-amber-50/40 dark:bg-amber-950/20 p-4 space-y-3">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-amber-200 dark:border-amber-800/60 pb-2">
                  <span className="font-mono text-xs font-bold tracking-wide text-amber-800 dark:text-amber-300">
                    1. INPUT STAGE
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {report.inputs.length} read{report.inputs.length === 1 ? '' : 's'}
                  </span>
                </div>

                {report.inputs.length === 0 ? (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    No console input statements (Scanner / BufferedReader / input()) executed in this trace.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {report.inputs.map((inp) => {
                      const mismatch = inp.status !== 'matched';
                      return (
                        <button
                          key={inp.id}
                          type="button"
                          onClick={() => {
                            const idx = report.steps.findIndex((s) => s.stepIndex === inp.stepIndex);
                            if (idx >= 0) onChangeStepIdx(idx);
                            onFocusLine(inp.lineNo);
                          }}
                          className={`w-full text-left rounded-lg border p-2.5 text-xs transition ${
                            mismatch
                              ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/40'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-amber-500'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-mono">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {inp.varName}
                              <span className="ml-1.5 text-[11px] font-normal text-sky-600 dark:text-sky-400">
                                ({inp.declaredType})
                              </span>
                            </span>
                            <span className="text-[11px] text-slate-500 tabular-nums">
                              L{inp.lineNo} · stdin {inp.stdinLine}:{inp.stdinCol}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between font-mono text-[11px]">
                            <span className="text-emerald-700 dark:text-emerald-400">
                              Val: {inp.parsedValue}
                            </span>
                            <span className="text-slate-500 dark:text-slate-400">
                              Type: {inp.parsedType}
                            </span>
                          </div>
                          {mismatch && inp.reason && (
                            <div className="mt-1.5 flex items-start gap-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                              <span>{inp.reason}</span>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="hidden lg:flex items-center justify-end text-amber-700 dark:text-amber-400 text-[11px] font-semibold">
                <span>Passes bound values</span>
                <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </div>
            </div>
          )}

          {/* STAGE 2: PROCESS (+ METHOD JUMPS + TYPE CHECK + ERROR ASSIGNMENTS) */}
          {(activeIpoStage === 'ALL' || activeIpoStage === 'PROCESS') && (
            <div className="flex flex-col justify-between rounded-xl border border-blue-300/70 dark:border-blue-800/70 bg-blue-50/40 dark:bg-blue-950/20 p-4 space-y-3">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-blue-200 dark:border-blue-800/60 pb-2">
                  <span className="font-mono text-xs font-bold tracking-wide text-blue-800 dark:text-cyan-300">
                    2. PROCESS STAGE
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {report.methodJumps.length} method jump{report.methodJumps.length === 1 ? '' : 's'}
                  </span>
                </div>

                {/* Current Step Delta */}
                {currentStep ? (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 space-y-2 text-xs">
                    <div className="flex items-center justify-between font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Line {currentStep.lineNo} · {currentStep.methodName}()</span>
                      <span className="font-semibold text-blue-600 dark:text-cyan-400">{currentStep.stage}</span>
                    </div>
                    <div className="font-mono text-xs text-slate-900 dark:text-slate-100 break-words">
                      {currentStep.statement}
                    </div>
                    {currentStep.mutations.length > 0 && (
                      <div className="space-y-1 border-t border-slate-100 dark:border-slate-800 pt-1.5">
                        {currentStep.mutations.map((mut, i) => (
                          <div
                            key={i}
                            className={`flex flex-wrap items-center justify-between gap-1 font-mono text-[11px] ${
                              mut.isTypeError
                                ? 'text-rose-700 dark:text-rose-400 font-semibold'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <span>
                              {mut.varName} ({mut.declaredType}): {mut.prevValue} → {mut.nextValue}
                            </span>
                            <span>{mut.runtimeType}</span>
                            {mut.errorReason && (
                              <span className="w-full text-[10px] text-rose-600 dark:text-rose-400">
                                {mut.errorReason}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">No executable process steps recorded.</p>
                )}

                {/* Method Jumps Within Other Methods */}
                <div className="space-y-1.5">
                  <div className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    Method Jumps Call Chain
                  </div>
                  {report.methodJumps.length === 0 ? (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Single-method execution (no helper/method jumps recorded).
                    </p>
                  ) : (
                    <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                      {report.methodJumps.map((jmp) => (
                        <button
                          key={jmp.id}
                          type="button"
                          onClick={() => onFocusLine(jmp.fromLine)}
                          className="w-full flex items-center justify-between gap-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-left font-mono text-[11px] hover:border-blue-500"
                        >
                          <span className="flex items-center gap-1 min-w-0 truncate text-slate-800 dark:text-slate-200">
                            <CornerDownRight className="h-3 w-3 shrink-0 text-blue-600 dark:text-cyan-400" />
                            <span>
                              {jmp.fromMethod}@L{jmp.fromLine} →{' '}
                              <strong className="text-amber-600 dark:text-amber-300">
                                {jmp.toMethod}({jmp.argsText})
                              </strong>
                            </span>
                          </span>
                          <span className="shrink-0 text-emerald-700 dark:text-emerald-400">
                            {jmp.returnValue !== null ? `↩ ${jmp.returnValue} @L${jmp.returnLine}` : 'void'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Error-Creating Assignments */}
                {report.errorAssignments.length > 0 && (
                  <div className="space-y-1">
                    <div className="font-mono text-[11px] font-bold text-rose-700 dark:text-rose-400">
                      Error-Creating Assignments ({report.errorAssignments.length})
                    </div>
                    {report.errorAssignments.map((ea, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onFocusLine(ea.lineNo)}
                        className="w-full text-left rounded-md border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1.5 font-mono text-[11px] text-rose-800 dark:text-rose-200"
                      >
                        L{ea.lineNo} · {ea.varName} ({ea.declaredType}): {ea.reason}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="hidden lg:flex items-center justify-end text-blue-700 dark:text-cyan-400 text-[11px] font-semibold">
                <span>Produces result streams</span>
                <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </div>
            </div>
          )}

          {/* STAGE 3: OUTPUT */}
          {(activeIpoStage === 'ALL' || activeIpoStage === 'OUTPUT') && (
            <div className="flex flex-col justify-between rounded-xl border border-emerald-300/70 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 space-y-3">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-emerald-200 dark:border-emerald-800/60 pb-2">
                  <span className="font-mono text-xs font-bold tracking-wide text-emerald-800 dark:text-emerald-300">
                    3. OUTPUT STAGE
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {report.outputLineNumbers.length} output line{report.outputLineNumbers.length === 1 ? '' : 's'}
                  </span>
                </div>

                {report.hasError && (
                  <div className="rounded-lg border border-rose-400 bg-rose-50 dark:bg-rose-950/40 p-2.5 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                    <div>
                      <div className="font-bold">Execution / Dry-Run Error Indication</div>
                      <div className="text-[11px]">{report.errorSummary}</div>
                    </div>
                  </div>
                )}

                {report.outputs.length === 0 ? (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    No output lines produced yet. Ensure input values and loop/branch conditions reach a print statement.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                    {report.outputs.map((out) => (
                      <button
                        key={out.id}
                        type="button"
                        onClick={() => {
                          const idx = report.steps.findIndex((s) => s.stepIndex === out.stepIndex);
                          if (idx >= 0) onChangeStepIdx(idx);
                          onFocusLine(out.lineNo);
                        }}
                        className="w-full text-left rounded-lg border border-emerald-300/80 dark:border-emerald-700/70 bg-white dark:bg-slate-900 p-2.5 text-xs hover:border-emerald-500 transition"
                      >
                        <div className="flex items-center justify-between font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400">
                            <Terminal className="h-3 w-3" /> Output Line {out.lineNo}
                          </span>
                          <span className="text-sky-600 dark:text-sky-400">
                            Type: {out.inferredType}
                          </span>
                        </div>
                        <div className="mt-1 font-mono text-xs text-slate-900 dark:text-slate-100 break-words">
                          {out.text || '(blank line)'}
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {report.outputLineNumbers.length > 0 && (
                  <div className="pt-1">
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Emphasized Output-Producing Lines (click to jump):
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {report.outputLineNumbers.map((ln) => (
                        <button
                          key={ln}
                          type="button"
                          onClick={() => onFocusLine(ln)}
                          className="rounded-md border border-emerald-400/70 bg-emerald-100/80 dark:bg-emerald-950/60 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-200 dark:hover:bg-emerald-900"
                        >
                          Line {ln}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Split: Variable State & Data Type Verification + Logical Error Analyzer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Live Variable Watch & Data Type Verification */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Step Variable State &amp; Data Type Verification
            </h3>
            <span className="font-mono text-[11px] tabular-nums text-slate-500">
              {varsEntries.length} variable{varsEntries.length === 1 ? '' : 's'}
            </span>
          </div>

          {varsEntries.length === 0 && report.typeVerifications.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Step forward or run dry trace to inspect live variable values and data type checks.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-1.5 pr-2">Variable</th>
                    <th className="py-1.5 px-2">Value</th>
                    <th className="py-1.5 px-2">Declared</th>
                    <th className="py-1.5 px-2">Runtime</th>
                    <th className="py-1.5 pl-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px]">
                  {varsEntries.map(([name, info]) => {
                    const tv = report.typeVerifications.find((t) => t.varName === name);
                    const valid = tv ? tv.valid : true;
                    return (
                      <tr key={name}>
                        <td className="py-1.5 pr-2 font-bold text-slate-900 dark:text-white">{name}</td>
                        <td className="py-1.5 px-2 text-emerald-700 dark:text-emerald-400">{info.value}</td>
                        <td className="py-1.5 px-2 text-sky-700 dark:text-sky-400">{info.declaredType}</td>
                        <td className="py-1.5 px-2 text-slate-600 dark:text-slate-300">{info.runtimeType}</td>
                        <td className="py-1.5 pl-2">
                          <span
                            className={`inline-flex items-center gap-1 font-sans font-semibold ${
                              valid
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-700 dark:text-rose-400'
                            }`}
                          >
                            {valid ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                            {valid ? 'Verified' : 'Mismatch'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Logical Error & Dry-Run Diagnostics */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Bug className="h-4 w-4 text-rose-500" />
              Logical Error &amp; Dry-Run Diagnostics
            </h3>
            <span className="font-mono text-[11px] tabular-nums text-slate-500">
              {report.diagnostics.length} finding{report.diagnostics.length === 1 ? '' : 's'}
            </span>
          </div>

          {report.diagnostics.length === 0 ? (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              No logical pitfalls, input mismatches, or error assignments detected in this trace.
            </div>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {report.diagnostics.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onFocusLine(d.lineNo)}
                  className={`w-full text-left rounded-lg border p-2.5 text-xs transition ${
                    d.severity === 'error'
                      ? 'border-rose-300 dark:border-rose-700 bg-rose-50/70 dark:bg-rose-950/30'
                      : 'border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                    <span
                      className={`inline-flex items-center gap-1 font-bold ${
                        d.severity === 'error'
                          ? 'text-rose-700 dark:text-rose-300'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {d.category}
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">
                      Line {d.lineNo} · {d.methodName}()
                    </span>
                  </div>
                  <div className="mt-1 text-slate-800 dark:text-slate-100">{d.message}</div>
                  <div className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                    Fix hint: {d.hint}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Line-by-Line Execution Trace Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Line-by-Line Variable Value Execution Trace
          </h3>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Click any row to highlight that line in the editor
          </span>
        </div>
        {report.steps.length === 0 ? (
          <p className="text-xs text-slate-500">No steps executed.</p>
        ) : (
          <div className="max-h-64 overflow-y-auto overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-1.5 pr-2">Step</th>
                  <th className="py-1.5 px-2">Line</th>
                  <th className="py-1.5 px-2">Method</th>
                  <th className="py-1.5 px-2">Stage</th>
                  <th className="py-1.5 px-2">Statement</th>
                  <th className="py-1.5 pl-2">Variable Changes / Output</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px]">
                {report.steps.map((st, idx) => {
                  const isCurrent = idx === clampedIdx;
                  return (
                    <tr
                      key={st.stepIndex}
                      onClick={() => {
                        setIsPlaying(false);
                        onChangeStepIdx(idx);
                        onFocusLine(st.lineNo);
                      }}
                      className={`cursor-pointer transition ${
                        isCurrent
                          ? 'bg-cyan-50 dark:bg-cyan-950/40'
                          : st.isOutputLine
                            ? 'bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-50 dark:hover:bg-emerald-950/35'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-1.5 pr-2 font-bold text-slate-500">{st.stepIndex}</td>
                      <td className="py-1.5 px-2 font-bold text-blue-700 dark:text-cyan-400">
                        L{st.lineNo}
                      </td>
                      <td className="py-1.5 px-2 text-amber-700 dark:text-amber-300">
                        {'· '.repeat(st.depth)}
                        {st.methodName}()
                      </td>
                      <td className="py-1.5 px-2 font-semibold">{st.stage}</td>
                      <td className="py-1.5 px-2 max-w-[260px] truncate text-slate-800 dark:text-slate-200">
                        {st.statement}
                      </td>
                      <td className="py-1.5 pl-2">
                        {st.errorMessage ? (
                          <span className="text-rose-600 dark:text-rose-400 font-semibold">
                            {st.errorMessage}
                          </span>
                        ) : st.isOutputLine ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            OUT: {st.outputText}
                          </span>
                        ) : st.mutations.length > 0 ? (
                          st.mutations
                            .map((m) => `${m.varName}: ${m.prevValue} → ${m.nextValue}`)
                            .join('; ')
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
