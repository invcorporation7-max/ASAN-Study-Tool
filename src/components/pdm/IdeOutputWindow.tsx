import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  CornerDownLeft,
  FolderInput,
  Play,
  RotateCcw,
  Terminal,
  Trash2,
} from 'lucide-react';
import type {
  ExecutedOutputRecord,
  IdeOutputFormat,
  ProgrammingLanguage,
} from '../../types/pdm';

interface IdeOutputWindowProps {
  language: ProgrammingLanguage;
  format: IdeOutputFormat;
  onChangeFormat: (fmt: IdeOutputFormat) => void;
  executedOutput: ExecutedOutputRecord | null | undefined;
  terminalUsername: string;
  onChangeTerminalUsername: (val: string) => void;
  terminalProjectName: string;
  onChangeTerminalProjectName: (val: string) => void;
  skipPrefilledInput: boolean;
  onToggleSkipPrefilledInput: (val: boolean) => void;
  isRunning: boolean;
  onRunProgram: () => void;
  onClearOutput: () => void;
  onSubmitInteractiveInput: (line: string, isReplCmd?: boolean) => void;
  onCopyToManualOutput?: (text: string) => void;
}

const FORMAT_OPTIONS: { id: IdeOutputFormat; label: string; langs: ProgrammingLanguage[] }[] = [
  { id: 'bluej', label: 'BlueJ Terminal', langs: ['java'] },
  { id: 'eclipse', label: 'Eclipse Console', langs: ['java'] },
  { id: 'vscode', label: 'VS Code Terminal', langs: ['java', 'python', 'qbasic'] },
  { id: 'idle', label: 'Python IDLE Shell', langs: ['python'] },
  { id: 'python-interactive', label: 'Python >>> REPL', langs: ['python'] },
  { id: 'qb64', label: 'QB64 Console', langs: ['qbasic'] },
];

export const IdeOutputWindow: React.FC<IdeOutputWindowProps> = ({
  language,
  format,
  onChangeFormat,
  executedOutput,
  terminalUsername,
  onChangeTerminalUsername,
  terminalProjectName,
  onChangeTerminalProjectName,
  skipPrefilledInput,
  onToggleSkipPrefilledInput,
  isRunning,
  onRunProgram,
  onClearOutput,
  onSubmitInteractiveInput,
  onCopyToManualOutput,
}) => {
  const [liveLine, setLiveLine] = useState('');
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const awaitingInput = Boolean(executedOutput?.awaitingInput);
  const isReplMode = format === 'python-interactive' && language === 'python';
  const canTypeInline = awaitingInput || (isReplMode && executedOutput && !isRunning);

  useEffect(() => {
    if (canTypeInline) {
      inputRef.current?.focus();
    }
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [canTypeInline, executedOutput?.segments?.length, isRunning]);

  const userHandle = terminalUsername.trim() || 'Student';
  const projHandle = terminalProjectName.trim() || 'PracticalLab';
  const entryName = executedOutput?.entryClassName || projHandle;

  const fullPlainTranscript = (executedOutput?.segments || [])
    .map((s) => s.text)
    .join('');

  const handleCopy = () => {
    if (!fullPlainTranscript) return;
    navigator.clipboard?.writeText(fullPlainTranscript).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleSubmitLine = (e: React.FormEvent) => {
    e.preventDefault();
    const val = liveLine;
    setLiveLine('');
    onSubmitInteractiveInput(val, !awaitingInput && isReplMode);
  };

  const availableFormats = FORMAT_OPTIONS.filter((f) => f.langs.includes(language));

  // Theme tokens per authentic IDE window
  const chromeStyle = (() => {
    switch (format) {
      case 'bluej':
        return {
          outer: 'border-slate-300 dark:border-slate-700 bg-white',
          titlebar: 'bg-gradient-to-b from-slate-100 to-slate-200 border-b border-slate-300 text-slate-800',
          title: `BlueJ: Terminal Window - ${projHandle}`,
          banner: null,
          body: 'bg-white text-slate-900',
          stdout: 'text-slate-900',
          prompt: 'text-slate-900',
          stdin: 'text-emerald-700 font-semibold',
          stderr: 'text-red-600 font-medium',
          caret: 'text-emerald-700',
        };
      case 'eclipse':
        return {
          outer: 'border-slate-300 dark:border-slate-700 bg-white',
          titlebar: 'bg-slate-100 border-b border-slate-300 text-slate-800',
          title: `Console — ${entryName} [Java Application]`,
          banner: `<terminated> ${entryName} [Java Application] C:\\Program Files\\Java\\jdk-21\\bin\\javaw.exe`,
          body: 'bg-white text-slate-900',
          stdout: 'text-slate-900',
          prompt: 'text-slate-900',
          stdin: 'text-emerald-600 font-semibold',
          stderr: 'text-red-600',
          caret: 'text-emerald-600',
        };
      case 'idle':
        return {
          outer: 'border-slate-300 dark:border-slate-700 bg-white',
          titlebar: 'bg-slate-100 border-b border-slate-300 text-slate-800',
          title: `IDLE Shell 3.12 — ${projHandle}.py`,
          banner: `Python 3.12.4 (main) on win32\n=== RESTART: C:/Users/${userHandle}/Documents/${projHandle}/${entryName}.py ===`,
          body: 'bg-white text-blue-800',
          stdout: 'text-blue-800',
          prompt: 'text-blue-800',
          stdin: 'text-slate-900 font-medium',
          stderr: 'text-red-600',
          caret: 'text-slate-900',
        };
      case 'python-interactive':
        return {
          outer: 'border-slate-300 dark:border-slate-700 bg-white',
          titlebar: 'bg-slate-100 border-b border-slate-300 text-slate-800',
          title: `Python 3.12 Interactive REPL — ${projHandle}`,
          banner: `Python 3.12.4 — Interactive Shell (type Python expressions below after run)`,
          body: 'bg-white text-blue-800',
          stdout: 'text-blue-800',
          prompt: 'text-rose-700 font-semibold',
          stdin: 'text-slate-900 font-medium',
          stderr: 'text-red-600',
          caret: 'text-slate-900',
        };
      case 'qb64':
        return {
          outer: 'border-blue-900 bg-[#040d3a]',
          titlebar: 'bg-[#1a2b6d] border-b border-blue-700 text-amber-100',
          title: `QB64 Execution Console — ${projHandle}.bas`,
          banner: null,
          body: 'bg-[#040d3a] text-slate-100',
          stdout: 'text-slate-100',
          prompt: 'text-amber-300',
          stdin: 'text-cyan-300 font-semibold',
          stderr: 'text-rose-300 font-semibold',
          caret: 'text-cyan-300',
        };
      case 'vscode':
      default:
        return {
          outer: 'border-slate-800 bg-[#0d1117]',
          titlebar: 'bg-[#161b22] border-b border-slate-800 text-slate-200',
          title: `TERMINAL — bash / pwsh (${projHandle})`,
          banner: `PS C:\\Users\\${userHandle}\\${projHandle}> run ${entryName}`,
          body: 'bg-[#0d1117] text-slate-100',
          stdout: 'text-slate-100',
          prompt: 'text-cyan-300',
          stdin: 'text-emerald-300 font-semibold',
          stderr: 'text-rose-400',
          caret: 'text-emerald-300',
        };
    }
  })();

  return (
    <div className="space-y-2.5">
      {/* Terminal Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <Terminal className="h-3.5 w-3.5" /> IDE Style
          </span>
          <div className="flex flex-wrap gap-1">
            {availableFormats.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeFormat(opt.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  format === opt.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-blue-400'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
            <span className="font-medium">User:</span>
            <input
              type="text"
              value={terminalUsername}
              onChange={(e) => onChangeTerminalUsername(e.target.value)}
              placeholder="Student"
              className="w-24 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </label>
          <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
            <span className="font-medium">Project:</span>
            <input
              type="text"
              value={terminalProjectName}
              onChange={(e) => onChangeTerminalProjectName(e.target.value)}
              placeholder="PracticalLab"
              className="w-28 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </label>
        </div>
      </div>

      {/* Live Execution Modes Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <label className="inline-flex items-center gap-2 cursor-pointer select-none text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={skipPrefilledInput}
            onChange={(e) => onToggleSkipPrefilledInput(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <span className="text-[11px] font-medium">
            Input while executing (skip pre-filled input &amp; type directly in console)
          </span>
        </label>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onRunProgram}
            disabled={isRunning}
            className="inline-flex items-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 px-2.5 py-1 text-[11px] font-semibold text-white"
          >
            {isRunning ? <RotateCcw className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
            {isRunning ? 'Running...' : 'Re-run'}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            disabled={!fullPlainTranscript}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-400 disabled:opacity-40"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
            {copied ? 'Copied' : 'Copy Console'}
          </button>
          {onCopyToManualOutput && (
            <button
              type="button"
              onClick={() => onCopyToManualOutput(fullPlainTranscript)}
              disabled={!fullPlainTranscript}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-400 disabled:opacity-40"
            >
              Use as Manual Output
            </button>
          )}
          <button
            type="button"
            onClick={onClearOutput}
            disabled={!executedOutput}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-40"
            title="Clear Console Output"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Authentic IDE Terminal Window */}
      <div
        onClick={() => canTypeInline && inputRef.current?.focus()}
        className={`overflow-hidden rounded-lg border shadow-sm ${chromeStyle.outer}`}
      >
        {/* Window Titlebar */}
        <div className={`flex items-center justify-between px-3 py-1.5 text-[11px] font-semibold ${chromeStyle.titlebar}`}>
          <div className="flex items-center gap-2 truncate">
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80 inline-block" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80 inline-block" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80 inline-block" />
            </span>
            <span className="truncate font-mono">{chromeStyle.title}</span>
          </div>
          {executedOutput && (
            <div className="flex items-center gap-2 font-mono text-[10px] shrink-0">
              <span>{executedOutput.engineLabel}</span>
              <span className="opacity-70">{executedOutput.durationMs} ms</span>
              <span
                className={`rounded px-1.5 py-0.5 font-bold ${
                  awaitingInput
                    ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                    : executedOutput.exitCode === 0
                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                }`}
              >
                {awaitingInput ? 'AWAITING INPUT' : `EXIT ${executedOutput.exitCode}`}
              </span>
            </div>
          )}
        </div>

        {/* Sub-menu bar for BlueJ authenticity */}
        {format === 'bluej' && (
          <div className="flex items-center gap-4 border-b border-slate-200 bg-slate-50 px-3 py-0.5 text-[11px] text-slate-700">
            <span>Options</span>
            <span className="text-slate-400">Clear</span>
            <span className="text-slate-400">Unlimited buffering</span>
          </div>
        )}

        {/* Console Content Area */}
        <div
          ref={bodyRef}
          className={`min-h-[210px] max-h-[420px] overflow-y-auto p-3.5 font-mono text-[13px] leading-relaxed whitespace-pre-wrap break-words cursor-text ${chromeStyle.body}`}
        >
          {chromeStyle.banner && (
            <div className="mb-2 text-[11px] opacity-70 select-none border-b border-current/15 pb-1.5">
              {chromeStyle.banner}
            </div>
          )}

          {!executedOutput ? (
            <div className="py-8 text-center text-xs opacity-60">
              Click <strong>Run Program</strong> (or press Ctrl/Cmd + Enter) to execute and capture output in this {availableFormats.find((f) => f.id === format)?.label || 'IDE'} console.
            </div>
          ) : (
            <div>
              {executedOutput.segments.map((seg, idx) => (
                <span
                  key={idx}
                  className={
                    seg.kind === 'stdin'
                      ? chromeStyle.stdin
                      : seg.kind === 'stderr'
                        ? chromeStyle.stderr
                        : seg.kind === 'prompt'
                          ? chromeStyle.prompt
                          : chromeStyle.stdout
                  }
                >
                  {seg.text}
                </span>
              ))}

              {/* Inline cursor form when awaiting input or REPL prompt */}
              {canTypeInline && (
                <form onSubmit={handleSubmitLine} className="inline-flex items-center gap-1 max-w-full">
                  {!awaitingInput && isReplMode && (
                    <span className={chromeStyle.prompt}>{'>>> '}</span>
                  )}
                  <input
                    ref={inputRef}
                    type="text"
                    value={liveLine}
                    onChange={(e) => setLiveLine(e.target.value)}
                    placeholder={awaitingInput ? `type ${executedOutput?.inputHint || 'input'} & press Enter` : 'enter python expression...'}
                    className={`min-w-[190px] bg-transparent border-b border-dashed border-current/40 focus:border-current focus:outline-none font-mono text-[13px] ${chromeStyle.caret}`}
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded bg-blue-600/90 hover:bg-blue-700 px-2 py-0.5 text-[10px] font-sans font-semibold text-white"
                    title="Send line to running console"
                  >
                    <CornerDownLeft className="h-3 w-3" /> Send
                  </button>
                </form>
              )}

              {executedOutput.touchedFiles && executedOutput.touchedFiles.length > 0 && (
                <div className="mt-3 flex items-center gap-2 rounded border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px]">
                  <FolderInput className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Updated virtual workspace files: {executedOutput.touchedFiles.join(', ')}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
