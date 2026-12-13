import React, { useState } from 'react';
import { BookOpen, CheckCircle2, X } from 'lucide-react';
import { getAppDocById } from '../lib/appDocs';
import type { NavSection } from '../types';

interface AppGuideButtonProps {
  appId: NavSection;
  label?: string;
  onOpenExtendedDocs?: () => void;
  extendedLabel?: string;
  compact?: boolean;
}

export const AppGuideButton: React.FC<AppGuideButtonProps> = ({
  appId,
  label = 'App Docs',
  onOpenExtendedDocs,
  extendedLabel,
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const doc = getAppDocById(appId);

  if (!doc) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={`Open ${doc.title} documentation`}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-2.5 py-1.5 text-xs font-medium' : 'px-3 py-1.5 text-xs font-semibold'
        }`}
      >
        <BookOpen className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400 shrink-0" />
        <span>{label}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${doc.title} Documentation`}
        >
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4 bg-slate-50/70 dark:bg-slate-950/70">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <span className="text-blue-600 dark:text-cyan-400">{doc.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{doc.tier}</span>
                  <span aria-hidden="true">·</span>
                  <span>In-App Documentation</span>
                </div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {doc.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close documentation"
                className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {doc.summary}
              </p>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  How to Use
                </div>
                <ol className="list-decimal pl-4 space-y-1.5 text-slate-700 dark:text-slate-200 leading-relaxed">
                  {doc.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Key Capabilities
                </div>
                <ul className="space-y-1.5 text-slate-600 dark:text-slate-300">
                  {doc.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2 leading-relaxed">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 px-5 py-3 bg-slate-50/60 dark:bg-slate-950/60">
              {onOpenExtendedDocs ? (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenExtendedDocs();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>{extendedLabel || 'Open Full Documentation'}</span>
                </button>
              ) : (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Documentation embedded directly inside {doc.title}
                </span>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

interface InlineAppDocsCardProps {
  appId: NavSection;
  extraContent?: React.ReactNode;
  onBackToHome?: () => void;
  onOpenEditor?: () => void;
  editorButtonLabel?: string;
}

export const InlineAppDocsPanel: React.FC<InlineAppDocsCardProps> = ({
  appId,
  extraContent,
  onBackToHome,
  onOpenEditor,
  editorButtonLabel = 'Open Editor',
}) => {
  const doc = getAppDocById(appId);
  if (!doc) return null;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Documentation</span>
              <span aria-hidden="true">·</span>
              <span className="text-blue-600 dark:text-cyan-400 font-semibold">{doc.category}</span>
              <span aria-hidden="true">·</span>
              <span>{doc.tier}</span>
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {doc.title}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-3xl leading-relaxed">
              {doc.summary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onBackToHome && (
              <button
                type="button"
                onClick={onBackToHome}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
              >
                Projects Home
              </button>
            )}
            {onOpenEditor && (
              <button
                type="button"
                onClick={onOpenEditor}
                className="rounded-lg bg-blue-600 hover:bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white"
              >
                {editorButtonLabel}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Workflow Steps
            </h2>
            <ol className="list-decimal pl-4 space-y-1.5 text-slate-700 dark:text-slate-200 leading-relaxed">
              {doc.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Capabilities &amp; Controls
            </h2>
            <ul className="space-y-1.5 text-slate-700 dark:text-slate-200">
              {doc.features.map((f) => (
                <li key={f} className="flex items-start gap-2 leading-relaxed">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {extraContent}
    </div>
  );
};
