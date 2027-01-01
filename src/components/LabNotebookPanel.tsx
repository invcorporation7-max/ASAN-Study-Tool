import React, { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, Lock, Plus, Trash2, X } from 'lucide-react';
import { ConfirmActionModal } from './ConfirmActionModal';
import {
  createEmptyObservationArrow,
  ObservationArrowDiagram,
  ObservationArrowEditor,
  type StructuredObservationArrow,
} from './ObservationArrowBuilder';

export type LabNotebookId = 'physics' | 'chemistry' | 'biology' | 'computer';

export const LAB_NOTEBOOK_LOCKED_NAMES: Record<LabNotebookId, string> = {
  physics: 'Physics Lab Notebook',
  chemistry: 'Chemistry Lab Notebook',
  biology: 'Biology Lab Notebook',
  computer: 'Computer Lab Notebook',
};

export interface LabNotebookEntry {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  observationArrow?: StructuredObservationArrow;
}

const STORAGE_PREFIX = 'asan_lab_notebook_v1_';
export const PENDING_LINKED_PAPER_KEY = 'asan_pending_linked_lab_notebook';

function loadEntries(labId: LabNotebookId, userKey: string): LabNotebookEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${labId}_${userKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveEntries(labId: LabNotebookId, userKey: string, entries: LabNotebookEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${labId}_${userKey}`, JSON.stringify(entries));
  } catch {
    // ignore quota errors
  }
}

interface LabNotebookPanelProps {
  labId: LabNotebookId;
  userKey?: string;
  supportsObservationArrow?: boolean;
  onClose?: () => void;
  onOpenInAsanPaper?: () => void;
  modal?: boolean;
}

export const LabNotebookPanel: React.FC<LabNotebookPanelProps> = ({
  labId,
  userKey = 'guest',
  supportsObservationArrow = labId !== 'computer',
  onClose,
  onOpenInAsanPaper,
  modal = false,
}) => {
  const lockedName = LAB_NOTEBOOK_LOCKED_NAMES[labId];
  const [entries, setEntries] = useState<LabNotebookEntry[]>(() => loadEntries(labId, userKey));
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [includeArrow, setIncludeArrow] = useState(supportsObservationArrow);
  const [arrowDraft, setArrowDraft] = useState<StructuredObservationArrow>(createEmptyObservationArrow);
  const [pendingDeleteEntry, setPendingDeleteEntry] = useState<LabNotebookEntry | null>(null);

  useEffect(() => {
    setEntries(loadEntries(labId, userKey));
  }, [labId, userKey]);

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const hasArrow = includeArrow && (arrowDraft.inputLabel.trim() || arrowDraft.outputName.trim());
    if (!title.trim() && !body.trim() && !hasArrow) return;
    const next: LabNotebookEntry = {
      id: `note-${Date.now().toString(36)}`,
      title: title.trim() || (hasArrow ? `${arrowDraft.inputLabel || 'Observation'} → ${arrowDraft.outputName || 'Result'}` : 'Untitled Lab Observation'),
      body: body.trim(),
      createdAt: new Date().toLocaleString(),
      ...(hasArrow ? { observationArrow: { ...arrowDraft, id: `obs-${Date.now().toString(36)}` } } : {}),
    };
    const updated = [next, ...entries];
    setEntries(updated);
    saveEntries(labId, userKey, updated);
    setTitle('');
    setBody('');
    setArrowDraft(createEmptyObservationArrow());
  };

  const handleDelete = (id: string) => {
    const updated = entries.filter((x) => x.id !== id);
    setEntries(updated);
    saveEntries(labId, userKey, updated);
  };

  const handleOpenPaper = () => {
    try {
      window.localStorage.setItem(
        PENDING_LINKED_PAPER_KEY,
        JSON.stringify({
          labId,
          lockedName,
          roomId: `lab-notebook-${labId}`,
          requestedAt: Date.now(),
        })
      );
      window.dispatchEvent(
        new CustomEvent('asan:open-linked-lab-notebook', {
          detail: { labId, lockedName, roomId: `lab-notebook-${labId}` },
        })
      );
    } catch {
      // ignore
    }
    if (onOpenInAsanPaper) onOpenInAsanPaper();
  };

  const content = (
    <div
      className={`flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden ${
        modal ? 'w-full max-w-4xl max-h-[88vh]' : 'w-full'
      }`}
    >
      {/* Header with locked non-editable ASAN Paper name */}
      <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-950/60 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <BookOpen className="w-4 h-4 text-blue-600 dark:text-cyan-400 shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={lockedName}
                aria-label="Locked ASAN Paper Notebook Name"
                title="Linked with ASAN Paper — name cannot be changed"
                className="font-display font-bold text-sm text-slate-900 dark:text-white bg-transparent border-0 p-0 focus:outline-none cursor-default truncate"
              />
              <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-label="Name locked" />
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Linked with ASAN Paper · Name locked · {entries.length} recorded entr{entries.length === 1 ? 'y' : 'ies'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleOpenPaper}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open in ASAN Paper
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500"
              aria-label="Close Lab Notebook"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        <form onSubmit={handleAddEntry} className="space-y-3 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Experiment / Practical title..."
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
            {supportsObservationArrow && (
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeArrow}
                  onChange={(e) => setIncludeArrow(e.target.checked)}
                />
                Include Input → Output Observation Arrow
              </label>
            )}
          </div>

          {supportsObservationArrow && includeArrow && (
            <ObservationArrowEditor value={arrowDraft} onChange={setArrowDraft} />
          )}

          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={2}
            placeholder="Procedure notes, readings, inference, precautions..."
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Record in {lockedName}
            </button>
          </div>
        </form>

        {/* Recorded entries */}
        {entries.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-500 dark:text-slate-400">
            No notebook entries recorded yet. Add your first observation above or open {lockedName} in ASAN Paper to sketch diagrams.
          </div>
        ) : (
          <div className="space-y-3">
            {entries.map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                      {entry.title}
                    </h4>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {entry.createdAt} · {lockedName}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingDeleteEntry(entry)}
                    className="p-1 text-slate-400 hover:text-rose-500"
                    title="Delete entry"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {entry.observationArrow && <ObservationArrowDiagram data={entry.observationArrow} compact />}
                {entry.body && (
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {entry.body}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  const confirmModal = (
    <ConfirmActionModal
      open={Boolean(pendingDeleteEntry)}
      title="Delete Lab Notebook Entry"
      message={`Are you sure you want to delete "${pendingDeleteEntry?.title || 'this entry'}" from ${lockedName}? This cannot be undone.`}
      confirmLabel="Delete Entry"
      danger
      onCancel={() => setPendingDeleteEntry(null)}
      onConfirm={() => {
        if (pendingDeleteEntry) handleDelete(pendingDeleteEntry.id);
        setPendingDeleteEntry(null);
      }}
    />
  );

  if (modal) {
    return (
      <>
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/65 p-3 sm:p-5">
          {content}
        </div>
        {confirmModal}
      </>
    );
  }
  return (
    <>
      {content}
      {confirmModal}
    </>
  );
};
