import React, { useEffect, useState } from 'react';
import { Activity, BookOpen, Camera, CheckCircle2, ChevronRight, Download, Droplets, Eye, FileText, FlaskConical, HelpCircle, Info, Microscope, Play, RefreshCw, Sliders, Timer, Trash2 } from 'lucide-react';
import { InlineAppDocsPanel } from './AppGuideModal';
import { useAuth } from '../context/AuthContext';
import { matchesScopedStudioShortcut } from '../lib/workspacePrefs';
import { useDevicePairSync } from '../lib/devicePairSync';
import { DualDeviceSplitShell } from './DualDeviceSplitShell';
import { LabNotebookPanel } from './LabNotebookPanel';

export type BioLabMode = 'learning' | 'practice' | 'exam';
export type BioExperimentId = 'microscope' | 'mitosis' | 'osmosis' | 'transpiration' | 'photosynthesis' | 'biomolecules';

export const BiologyLabView: React.FC = () => {
  const { dbUser, isGuest } = useAuth();
  const userKey = isGuest ? 'guest' : dbUser?.uid || String(dbUser?.id || 'guest');
  const [activeExp, setActiveExp] = useState<BioExperimentId>('microscope');
  const [mode, setMode] = useState<BioLabMode>('learning');
  const [sample, setSample] = useState<'onion' | 'cheek' | 'stomata' | 'anaphase'>('onion');
  const [magnification, setMagnification] = useState<number>(450); // 100x, 450x, 1000x oil immersion
  const [focusDial, setFocusDial] = useState<number>(50);
  const [tableRows, setTableRows] = useState<{ trial: string; param1: string; param2: string; result: string }[]>([
    { trial: '1', param1: 'Field Diameter (µm)', param2: 'Cell Count', result: '42 cells / field' },
    { trial: '2', param1: 'Field Diameter (µm)', param2: 'Cell Count', result: '38 cells / field' },
  ]);
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizScore, setQuizScore] = useState<number | null>(null);
  const [labNotebookOpen, setLabNotebookOpen] = useState(false);

  const pairController = useDevicePairSync({
    appKey: 'biology-lab',
    getSnapshot: () => ({
      activeExp,
      mode,
      sample,
      magnification,
      focusDial,
      tableRows,
    }),
    applySnapshot: (snap) => {
      if (!snap || typeof snap !== 'object') return;
      if (snap.activeExp) setActiveExp(snap.activeExp);
      if (snap.mode) setMode(snap.mode);
      if (snap.sample) setSample(snap.sample);
      if (typeof snap.magnification === 'number') setMagnification(snap.magnification);
      if (typeof snap.focusDial === 'number') setFocusDial(snap.focusDial);
      if (Array.isArray(snap.tableRows)) setTableRows(snap.tableRows);
    },
    stateDeps: [activeExp, mode, sample, magnification, focusDial, tableRows],
  });

  const addTableRow = () => {
    setTableRows((prev) => [
      ...prev,
      { trial: String(prev.length + 1), param1: 'Sample A', param2: 'Observation', result: 'Positive reaction' },
    ]);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (matchesScopedStudioShortcut(e, 'labModeLearning', userKey)) {
        e.preventDefault();
        setMode('learning');
      } else if (matchesScopedStudioShortcut(e, 'labModePractice', userKey)) {
        e.preventDefault();
        setMode('practice');
      } else if (matchesScopedStudioShortcut(e, 'labModeExam', userKey)) {
        e.preventDefault();
        setMode('exam');
      } else if (matchesScopedStudioShortcut(e, 'labResetBench', userKey)) {
        e.preventDefault();
        setMagnification(450);
        setFocusDial(50);
        setQuizSubmitted(false);
        setQuizScore(null);
      } else if (matchesScopedStudioShortcut(e, 'labToggleNotebook', userKey)) {
        e.preventDefault();
        addTableRow();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [userKey]);

  const showLeftHalf = pairController.half !== 'right';
  const showRightHalf = pairController.half !== 'left';

  return (
    <div className="min-h-[640px] lg:h-[calc(100vh-5.5rem)] flex flex-col bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-x-hidden lg:overflow-hidden">
      {/* Top Header Bar */}
      <header className="px-3 sm:px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 shrink-0 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
            <Microscope className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-sm font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
              ASAN Biology Virtual Lab
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-semibold">
                Classes 9–12 ISC &amp; CBSE
              </span>
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Compound microscope slides, root tip mitosis, osmosis, transpiration &amp; biochemistry tests.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-100 dark:bg-slate-900 text-xs font-medium">
            {(['learning', 'practice', 'exam'] as BioLabMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`asan-mobile-touch-target px-3 py-1 rounded-md capitalize transition-colors ${
                  mode === m ? 'bg-emerald-600 text-white shadow-xs font-semibold' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setLabNotebookOpen(true)}
            className="asan-mobile-touch-target px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> Lab Notebook
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="asan-mobile-touch-target px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export Report
          </button>
        </div>
      </header>

      <div className="px-3 sm:px-4 py-2 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <DualDeviceSplitShell
          controller={pairController}
          labTitle="Biology Virtual Lab"
          leftHalfLabel="Experiments Syllabus & Slides"
          rightHalfLabel="Microscope & Data Workbench"
        />
      </div>

      {/* Main Workspace Layout */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-visible lg:overflow-hidden">
        {/* Left Sidebar: Experiment Navigation */}
        {showLeftHalf && (
        <div className={`${pairController.half === 'left' ? 'w-full flex-1' : 'w-full lg:w-64 shrink-0'} bg-white dark:bg-slate-900 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 p-3 space-y-1 overflow-y-auto`}>
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 mb-2">
            Experiments Syllabus
          </div>
          {([
            ['microscope', 'Compound Microscope (Slides)', Microscope],
            ['mitosis', 'Onion Root Tip Mitosis (Stages)', Activity],
            ['osmosis', 'Potato Osmoscope & Plasmolysis', Droplets],
            ['transpiration', "Ganong's Potometer", Timer],
            ['photosynthesis', 'Photosynthesis Rate (Hydrilla)', FlaskConical],
            ['biomolecules', 'Food Biomolecule Tests', CheckCircle2],
          ] as Array<[BioExperimentId, string, React.ComponentType<{ className?: string }>]>).map(([id, title, Icon]) => {
            const active = activeExp === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveExp(id as BioExperimentId)}
                className={`asan-mobile-touch-target w-full text-left px-3 py-2.5 rounded-xl text-xs font-medium flex items-center gap-2.5 transition-colors ${
                  active
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-emerald-600' : 'text-slate-400'}`} />
                <span className="flex-1 truncate">{title}</span>
              </button>
            );
          })}

          {pairController.half === 'left' && activeExp === 'microscope' && (
            <div className="pt-4 mt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                Slide Selection &amp; Optics
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  ['onion', 'Onion Peel Cells (Plant Epidermis)'],
                  ['cheek', 'Human Cheek Epithelial Cells'],
                  ['stomata', 'Dicot Leaf Stomata & Guard Cells'],
                  ['anaphase', 'Root Tip Mitosis (Anaphase Stage)'],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSample(id as any)}
                    className={`asan-mobile-touch-target w-full text-left px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                      sample === id
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 font-semibold'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>Magnification</span>
                  <div className="flex gap-1">
                    {[100, 450, 1000].map((mag) => (
                      <button
                        key={mag}
                        type="button"
                        onClick={() => setMagnification(mag)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold ${
                          magnification === mag ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {mag}x
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Focus:</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={focusDial}
                    onChange={(e) => setFocusDial(Number(e.target.value))}
                    className="flex-1 accent-emerald-600 cursor-pointer"
                  />
                  <span className="font-mono text-xs text-slate-500">{focusDial}%</span>
                </div>
              </div>
            </div>
          )}
        </div>
        )}

        {/* Center Canvas & Controls */}
        {showRightHalf && (
        <div className="flex-1 flex flex-col overflow-y-auto p-3 sm:p-6 space-y-5 bg-[#F1F4F8] dark:bg-slate-950">
          {activeExp === 'microscope' && (
            <div className={`grid grid-cols-1 ${pairController.half === 'right' ? '' : 'lg:grid-cols-3'} gap-5`}>
              {/* Microscope Viewport */}
              <div className={`${pairController.half === 'right' ? '' : 'lg:col-span-2'} rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col items-center justify-center space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                  <div className="font-semibold text-xs text-slate-700 dark:text-slate-200">
                    Eyepiece View · {magnification}x Magnification
                  </div>
                  <div className="flex gap-1">
                    {[100, 450, 1000].map((mag) => (
                      <button
                        key={mag}
                        type="button"
                        onClick={() => setMagnification(mag)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold ${
                          magnification === mag ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {mag}x
                      </button>
                    ))}
                  </div>
                </div>

                {/* Circular Microscope Lens Viewport */}
                <div className="relative w-64 h-64 sm:w-80 sm:h-80 rounded-full border-8 border-slate-900 bg-slate-950 shadow-2xl flex items-center justify-center overflow-hidden">
                  <div
                    className="absolute inset-0 transition-all duration-300 flex items-center justify-center"
                    style={{
                      filter: `blur(${Math.abs(focusDial - 50) * 0.08}px)`,
                      transform: `scale(${magnification / 250})`,
                    }}
                  >
                    {sample === 'onion' && (
                      <div className="w-full h-full bg-amber-100/90 border border-amber-300 grid grid-cols-4 grid-rows-4 gap-1 p-4 opacity-90">
                        {Array.from({ length: 16 }).map((_, i) => (
                          <div key={i} className="border border-amber-600/60 rounded-md bg-amber-200/40 flex items-center justify-center relative">
                            <span className="w-2.5 h-2.5 rounded-full bg-amber-900/80 absolute" />
                          </div>
                        ))}
                      </div>
                    )}
                    {sample === 'cheek' && (
                      <div className="w-full h-full bg-pink-100/90 border border-pink-300 flex flex-wrap items-center justify-center gap-3 p-6">
                        {Array.from({ length: 8 }).map((_, i) => (
                          <div key={i} className="w-14 h-10 rounded-full bg-pink-300/60 border border-pink-500 flex items-center justify-center">
                            <span className="w-3 h-3 rounded-full bg-blue-900" />
                          </div>
                        ))}
                      </div>
                    )}
                    {sample === 'stomata' && (
                      <div className="w-full h-full bg-emerald-100/95 border border-emerald-300 flex items-center justify-center">
                        <div className="relative w-28 h-20 rounded-full border-4 border-emerald-800 bg-emerald-200 flex items-center justify-center shadow-inner">
                          <span className="w-3 h-6 rounded-full bg-slate-950" />
                          <div className="absolute -left-3 w-10 h-16 rounded-full bg-emerald-400 border border-emerald-700" />
                          <div className="absolute -right-3 w-10 h-16 rounded-full bg-emerald-400 border border-emerald-700" />
                        </div>
                      </div>
                    )}
                    {sample === 'anaphase' && (
                      <div className="w-full h-full bg-purple-100 border border-purple-300 flex items-center justify-center">
                        <div className="flex gap-6 items-center">
                          <div className="w-8 h-12 rounded-lg bg-purple-700 animate-pulse" />
                          <div className="w-1 h-16 bg-dashed border-r border-purple-400" />
                          <div className="w-8 h-12 rounded-lg bg-purple-700 animate-pulse" />
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="absolute inset-0 pointer-events-none rounded-full ring-inset ring-black/40 shadow-inner" />
                </div>

                <div className="w-full flex items-center gap-3">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Coarse / Fine Focus:</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={focusDial}
                    onChange={(e) => setFocusDial(Number(e.target.value))}
                    className="flex-1 accent-emerald-600 cursor-pointer"
                  />
                  <span className="font-mono text-xs text-slate-500">{focusDial}%</span>
                </div>
              </div>

              {/* Sample Selector & Details */}
              {pairController.half !== 'right' && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="font-semibold text-sm text-slate-900 dark:text-white">
                  Stained Slide Selection
                </div>
                <div className="space-y-2">
                  {[
                    ['onion', 'Onion Peel Cells (Plant Epidermis)'],
                    ['cheek', 'Human Cheek Epithelial Cells'],
                    ['stomata', 'Dicot Leaf Stomata & Guard Cells'],
                    ['anaphase', 'Root Tip Mitosis (Anaphase Stage)'],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSample(id as any)}
                      className={`asan-mobile-touch-target w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-medium border transition-colors ${
                        sample === id
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 font-semibold'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3.5 text-xs space-y-1.5 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">Observation Note</div>
                  <p>
                    Adjust fine focus dial until cell wall boundaries and nuclear membranes are clearly resolved. Count cells across 3 random fields to compute average density.
                  </p>
                </div>
              </div>
              )}
            </div>
          )}

          {activeExp !== 'microscope' && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white capitalize">
                  {activeExp.replace('-', ' ')} Lab Workbench
                </h3>
                <button
                  type="button"
                  onClick={addTableRow}
                  className="asan-mobile-touch-target px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500"
                >
                  + Add Trial Row
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Record observation data points in the table below according to ISC/CBSE practical manual guidelines.
              </p>

              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
                <table className="w-full min-w-[460px] text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-200">
                    <tr>
                      <th className="p-3">Trial / No.</th>
                      <th className="p-3">Parameter / Condition</th>
                      <th className="p-3">Observation</th>
                      <th className="p-3">Result / Inference</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {tableRows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-900/50">
                        <td className="p-3 font-mono font-semibold">{row.trial}</td>
                        <td className="p-3">
                          <input
                            value={row.param1}
                            onChange={(e) =>
                              setTableRows((prev) =>
                                prev.map((r, rIdx) => (rIdx === idx ? { ...r, param1: e.target.value } : r))
                              )
                            }
                            className="w-full bg-transparent border border-slate-200/70 dark:border-slate-700/70 rounded px-2 py-1"
                          />
                        </td>
                        <td className="p-3">
                          <input
                            value={row.param2}
                            onChange={(e) =>
                              setTableRows((prev) =>
                                prev.map((r, rIdx) => (rIdx === idx ? { ...r, param2: e.target.value } : r))
                              )
                            }
                            className="w-full bg-transparent border border-slate-200/70 dark:border-slate-700/70 rounded px-2 py-1"
                          />
                        </td>
                        <td className="p-3 font-medium text-emerald-600 dark:text-emerald-400">
                          <input
                            value={row.result}
                            onChange={(e) =>
                              setTableRows((prev) =>
                                prev.map((r, rIdx) => (rIdx === idx ? { ...r, result: e.target.value } : r))
                              )
                            }
                            className="w-full bg-transparent border border-slate-200/70 dark:border-slate-700/70 rounded px-2 py-1"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
        )}
      </div>

      {labNotebookOpen && (
        <LabNotebookPanel
          modal
          labId="biology"
          userKey={userKey}
          supportsObservationArrow={false}
          onClose={() => setLabNotebookOpen(false)}
          onOpenInAsanPaper={() => setLabNotebookOpen(false)}
        />
      )}
    </div>
  );
};
