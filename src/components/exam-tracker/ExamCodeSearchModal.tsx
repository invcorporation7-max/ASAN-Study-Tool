import React, { useMemo, useState } from 'react';
import { Search, Sparkles, X, FileStack, Calendar, Check, ArrowRight } from 'lucide-react';
import { decodeExamCode } from './examCode';
import type { ExamRecord } from './types';

export const ExamCodeSearchModal: React.FC<{
  open: boolean;
  exams: ExamRecord[];
  onClose: () => void;
  onOpenExam: (exam: ExamRecord) => void;
}> = ({ open, exams, onClose, onOpenExam }) => {
  const [queryCode, setQueryCode] = useState('');

  const decoded = useMemo(() => decodeExamCode(queryCode), [queryCode]);

  const matchingExams = useMemo(() => {
    const clean = queryCode.trim().toUpperCase();
    if (!clean) return [];
    return exams.filter((ex) => ex.code.toUpperCase().includes(clean) || clean.includes(ex.code.toUpperCase()));
  }, [exams, queryCode]);

  const similarExams = useMemo(() => {
    if (!decoded.valid) return [];
    return exams.filter((ex) => {
      const matchSubj = decoded.subjects.some((s) => ex.subject.includes(s));
      const matchDate = ex.date === decoded.dateFormatted || ex.date.includes(decoded.dateFormatted.slice(0, 5));
      return matchSubj || matchDate;
    });
  }, [exams, decoded]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/70 p-3 sm:p-5">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xl">
        <div className="h-14 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-slate-100">
            <Search className="w-4 h-4 text-blue-600" />
            <span>Search &amp; Decode Deterministic Exam Code</span>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Enter Deterministic Code (e.g. IS83-26LG-0AF1)
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                autoFocus
                value={queryCode}
                onChange={(e) => setQueryCode(e.target.value.toUpperCase())}
                placeholder="Type code like IS83-26LG-0AF1..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm uppercase tracking-wider"
              />
            </div>
          </div>

          {queryCode.trim() && (
            <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/30 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-900 dark:text-blue-200 uppercase tracking-wider">
                  Decoded Exam Metadata
                </span>
                <span className="font-mono text-xs text-blue-600 dark:text-blue-400">
                  {decoded.valid ? 'Valid Alphanumeric Code' : 'Partial / Legacy Code'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs font-mono">
                <div>
                  <span className="text-slate-500 font-sans block">Board / Type</span>
                  <strong className="text-slate-800 dark:text-slate-200">{decoded.board}</strong>
                </div>
                <div>
                  <span className="text-slate-500 font-sans block">Class Level</span>
                  <strong className="text-slate-800 dark:text-slate-200">{decoded.classes}</strong>
                </div>
                <div>
                  <span className="text-slate-500 font-sans block">Subject</span>
                  <strong className="text-slate-800 dark:text-slate-200">{decoded.subjects.join(', ')}</strong>
                </div>
                <div>
                  <span className="text-slate-500 font-sans block">Scheduled Date</span>
                  <strong className="text-slate-800 dark:text-slate-200">{decoded.dateFormatted}</strong>
                </div>
                <div>
                  <span className="text-slate-500 font-sans block">Writing Duration</span>
                  <strong className="text-slate-800 dark:text-slate-200">{decoded.writingDurationMins} minutes</strong>
                </div>
                <div>
                  <span className="text-slate-500 font-sans block">Chapters Selected</span>
                  <strong className="text-slate-800 dark:text-slate-200">{decoded.chaptersCount} chapters</strong>
                </div>
                <div>
                  <span className="text-slate-500 font-sans block">Delivery Mode</span>
                  <strong className="text-slate-800 dark:text-slate-200">{decoded.mode}</strong>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500 font-sans block">Seating Window</span>
                  <strong className="text-slate-800 dark:text-slate-200">{decoded.seatingDesc}</strong>
                </div>
              </div>
            </div>
          )}

          {matchingExams.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Matching Saved Exam ({matchingExams.length})
              </h4>
              <div className="space-y-2">
                {matchingExams.map((ex) => (
                  <div
                    key={ex.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">{ex.name}</div>
                      <div className="font-mono text-slate-500">
                        {ex.code} · {ex.date} · {ex.subject.join('/')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenExam(ex);
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium inline-flex items-center gap-1"
                    >
                      Open Exam <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {similarExams.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Similar Exams (Same Date / Subject) ({similarExams.length})
              </h4>
              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {similarExams.map((ex) => (
                  <div
                    key={ex.id}
                    className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-medium">{ex.name}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {ex.code} · {ex.date}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenExam(ex);
                        onClose();
                      }}
                      className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 font-medium"
                    >
                      View
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
