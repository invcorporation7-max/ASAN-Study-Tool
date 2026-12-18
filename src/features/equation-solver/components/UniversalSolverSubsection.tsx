import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Atom,
  Blocks,
  BookOpen,
  Calculator,
  Compass,
  Copy,
  Download,
  FileText,
  FlaskConical,
  HelpCircle,
  Layers,
  Pencil,
  RotateCcw,
  Share2,
  Sliders,
  Sparkles,
  Star,
  TrendingUp,
  Wand2,
  X,
} from 'lucide-react';
import { extractJeeDomainEntities } from '../engine/jeeNlu';
import {
  autoDetectContexts,
  getAllQuerySymbolsInfo,
  getAmbiguousSymbolsForQuery,
  solveSystem,
} from '../engine/solver';
import type {
  AppTab,
  CustomConstantDef,
  JeePatternTool,
  SavedSymbolPreferences,
  StoredFormula,
} from '../engine/types';
import { generateCalculatorQuestion, parseWordProblem } from '../engine/unitParser';
import {
  DEFAULT_ACTIVE_CONTEXTS,
  DEFAULT_FORMULAS,
  PHYSICAL_CONSTANTS,
  SOLVER_PRESETS,
  loadActiveContexts,
  loadFormulas,
  loadSymbolPreferences,
  saveActiveContexts,
  saveFormulas,
  saveSymbolPreferences,
} from '../storage/formulaStore';
import {
  copySolverWorkingPngToClipboard,
  renderSolverWorkingToBlob,
  shareSolverWorkingAsPdf,
} from '../utils/exportWorkingPng';
import { AiFallbackConsent, type AiSolvedPayload } from './AiFallbackConsent';
import { AssumedConstantsPanel } from './AssumedConstantsPanel';
import { DiagramSolver } from './DiagramSolver';
import { FormulaDocs } from './FormulaDocs';
import { FormulaVaultPanel } from './FormulaVaultPanel';
import { GraphLab } from './GraphLab';
import { IupacQuizHub } from './IupacQuizHub';
import { JeePatternLab } from './JeePatternLab';
import { ManualSymbolSpecPanel } from './ManualSymbolSpecPanel';
import { MathExpr, MathSymbol } from './MathText';
import { MultiStepGeneratorPanel } from './MultiStepGeneratorPanel';
import { ScratchBlockBuilder } from './ScratchBlockBuilder';
import { StepDerivation } from './StepDerivation';
import { VectorLab } from './VectorLab';
import { VirtualKeyboard } from './VirtualKeyboard';
import { useAuth } from '../../../context/AuthContext';
import { matchesScopedStudioShortcut } from '../../../lib/workspacePrefs';

export interface UniversalSolverSubsectionProps {
  embedded?: boolean;
  initialTab?: AppTab;
  externalTab?: AppTab;
  onTabChange?: (tab: AppTab) => void;
  onExitSubsection?: () => void;
  userId?: string;
  isAdmin?: boolean;
}

const APP_TABS: Array<{ id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'solver', label: 'Main Solver', icon: Calculator },
  { id: 'multistep', label: 'Multi-Step Gen', icon: Layers },
  { id: 'diagram', label: 'Diagram & FBD', icon: Compass },
  { id: 'blocks', label: 'Scratch Blocks', icon: Blocks },
  { id: 'graph-vectors', label: 'Graphs & Vectors', icon: TrendingUp },
  { id: 'iupac-quiz', label: 'IUPAC & 3D Lab', icon: Atom },
  { id: 'jee-patterns', label: 'JEE Patterns', icon: FlaskConical },
  { id: 'vault', label: 'Formula Vault', icon: BookOpen },
  { id: 'docs', label: 'Docs & Root Book', icon: HelpCircle },
];

function looksLikeChemicalEquation(text: string): boolean {
  const s = text.trim();
  if (!s) return false;
  if (!/(<=>|->|=>|⇌|⟶|=)/.test(s)) return false;
  if (/(?:u=|v=|s=|a=|t=|m=|find|calculate|derivative|integral)/i.test(s)) return false;
  return /\b[A-Z][a-z]?\d*(?:\([a-z]+\))?\s*\+\s*[A-Z][a-z]?/.test(s) || /(->|<=>|⇌|⟶)/.test(s);
}

export const UniversalSolverSubsection: React.FC<UniversalSolverSubsectionProps> = ({
  embedded = false,
  initialTab = 'solver',
  externalTab,
  onTabChange,
  onExitSubsection,
}) => {
  const { dbUser, isGuest } = useAuth();
  const userKey = isGuest ? 'guest' : dbUser?.uid || String(dbUser?.id || 'guest');
  const [internalTab, setInternalTab] = useState<AppTab>(initialTab);
  const activeTab = externalTab ?? internalTab;

  const setTab = (next: AppTab) => {
    setInternalTab(next);
    onTabChange?.(next);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (matchesScopedStudioShortcut(e, 'eqSolverMain', userKey)) {
        e.preventDefault();
        setTab('solver');
      } else if (matchesScopedStudioShortcut(e, 'eqSolverBlocks', userKey)) {
        e.preventDefault();
        setTab('blocks');
      } else if (matchesScopedStudioShortcut(e, 'eqSolverDiagram', userKey)) {
        e.preventDefault();
        setTab('diagram');
      } else if (matchesScopedStudioShortcut(e, 'eqSolverGraphs', userKey)) {
        e.preventDefault();
        setTab('graph-vectors');
      } else if (matchesScopedStudioShortcut(e, 'eqSolverDocs', userKey)) {
        e.preventDefault();
        setTab('docs');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Vault, Active Contexts & Symbol Preferences
  const [formulas, setFormulas] = useState<StoredFormula[]>(() => loadFormulas());
  const [activeContexts, setActiveContexts] = useState<string[]>(() => loadActiveContexts());
  const [manualContexts, setManualContexts] = useState<string[] | null>(null);
  const [symbolPrefs, setSymbolPrefs] = useState<SavedSymbolPreferences>(() => loadSymbolPreferences());

  // Main Solver State
  const [wordProblem, setWordProblem] = useState(
    'A particle starts with initial velocity 18 km/h and accelerates uniformly at 2 m/s^2 for 5 s. Find displacement s and final velocity v.'
  );
  const [inputParams, setInputParams] = useState('u=5 m/s, a=2 m/s^2, t=5 s');
  const [outputParams, setOutputParams] = useState('s, v');
  const [wordConversions, setWordConversions] = useState<Array<{ symbol: string; explanation: string }>>([]);

  // Routing & Subtab State
  const [routedQuestion, setRoutedQuestion] = useState<string | undefined>(undefined);
  const [routedChemEq, setRoutedChemEq] = useState<string | undefined>(undefined);
  const [preferredPatternTool, setPreferredPatternTool] = useState<JeePatternTool>('chem-eq');
  const [vaultSubTab, setVaultSubTab] = useState<'catalog' | 'constants'>('catalog');
  const [graphComplexInit, setGraphComplexInit] = useState<string | undefined>(undefined);

  // Modals & Feedback State
  const [presetModalOpen, setPresetModalOpen] = useState(false);
  const [constantsModalOpen, setConstantsModalOpen] = useState(false);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [aiSolvedSummary, setAiSolvedSummary] = useState<AiSolvedPayload | null>(null);

  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
    };
  }, [pdfPreviewUrl]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 3600);
  };

  const updateSymbolPrefs = (updater: (prev: SavedSymbolPreferences) => SavedSymbolPreferences) => {
    setSymbolPrefs((prev) => {
      const next = updater(prev);
      saveSymbolPreferences(next, false);
      return next;
    });
  };

  // All contexts & symbols in vault
  const allContexts = useMemo(
    () => Array.from(new Set(formulas.filter((f) => f.enabled).map((f) => f.context))).sort(),
    [formulas]
  );

  const allVaultSymbols = useMemo(() => {
    const syms = new Set<string>();
    for (const f of formulas) {
      Object.keys(f.varDefs || {}).forEach((k) => syms.add(k));
    }
    Object.keys(PHYSICAL_CONSTANTS).forEach((k) => syms.add(k));
    return Array.from(syms).sort();
  }, [formulas]);

  const autoDetect = useMemo(
    () => autoDetectContexts(formulas, inputParams, outputParams, symbolPrefs),
    [formulas, inputParams, outputParams, symbolPrefs]
  );

  const effectiveContexts = useMemo(() => {
    if (manualContexts && manualContexts.length > 0) return manualContexts;
    const merged = Array.from(new Set([...autoDetect.contexts, ...activeContexts]));
    return merged.length > 0 ? merged : DEFAULT_ACTIVE_CONTEXTS;
  }, [manualContexts, autoDetect.contexts, activeContexts]);

  const solveResult = useMemo(
    () => solveSystem(formulas, inputParams, outputParams, effectiveContexts, symbolPrefs),
    [formulas, inputParams, outputParams, effectiveContexts, symbolPrefs]
  );

  const querySymbols = useMemo(
    () => getAllQuerySymbolsInfo(formulas, inputParams, outputParams, symbolPrefs, effectiveContexts),
    [formulas, inputParams, outputParams, symbolPrefs, effectiveContexts]
  );

  const ambiguousSymbols = useMemo(
    () => getAmbiguousSymbolsForQuery(formulas, inputParams, outputParams, symbolPrefs, effectiveContexts),
    [formulas, inputParams, outputParams, symbolPrefs, effectiveContexts]
  );

  const chemEqDetected = useMemo(() => looksLikeChemicalEquation(wordProblem), [wordProblem]);
  const unitSystem = symbolPrefs.preferredUnitSystem || 'SI';

  const handleExtractWordProblem = (textOverride?: string) => {
    const text = (textOverride ?? wordProblem).trim();
    if (!text) return;
    setAiSolvedSummary(null);

    if (looksLikeChemicalEquation(text)) {
      setRoutedChemEq(text);
      setPreferredPatternTool('chem-eq');
      showToast('Chemical equation detected — click "Open in Chem Balancer" or switch to JEE Patterns.');
      return;
    }

    const baseParsed = parseWordProblem(text);
    const jeeNlu = extractJeeDomainEntities(text, text, text);

    const existingParts = baseParsed.inputParams
      ? baseParsed.inputParams.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    const seenSyms = new Set(existingParts.map((p) => p.split('=')[0].trim()));

    for (const g of jeeNlu.givens) {
      if (!seenSyms.has(g.symbol)) {
        existingParts.push(`${g.symbol}=${g.value}${g.unit ? ` ${g.unit}` : ''}`);
        seenSyms.add(g.symbol);
      }
    }

    const outSyms = new Set(
      (baseParsed.outputParams || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    );
    jeeNlu.outputs.forEach((o) => outSyms.add(o.symbol));

    if (existingParts.length > 0) setInputParams(existingParts.join(', '));
    if (outSyms.size > 0) setOutputParams(Array.from(outSyms).join(', '));
    setWordConversions(baseParsed.conversions);

    if (jeeNlu.extraContexts.length > 0) {
      const nextCtx = Array.from(new Set([...jeeNlu.extraContexts, ...DEFAULT_ACTIVE_CONTEXTS]));
      setActiveContexts(nextCtx);
      saveActiveContexts(nextCtx);
      setManualContexts(null);
    }
    showToast('Extracted quantities, SI units & contexts from word problem.');
  };

  const handleTryExample = () => {
    const q = generateCalculatorQuestion();
    setWordProblem(q);
    handleExtractWordProblem(q);
  };

  const handleResetDefaults = () => {
    setFormulas(DEFAULT_FORMULAS);
    saveFormulas(DEFAULT_FORMULAS);
    setActiveContexts(DEFAULT_ACTIVE_CONTEXTS);
    saveActiveContexts(DEFAULT_ACTIVE_CONTEXTS);
    setManualContexts(null);
    const resetPrefs: SavedSymbolPreferences = {
      contextBySymbol: {},
      aliasToCanonical: {},
      customMeaningBySymbol: {},
      constantOverrides: {},
      customConstants: {},
      preferredUnitSystem: 'SI',
      outputUnitsBySymbol: {},
      dismissOverlapBanner: false,
    };
    setSymbolPrefs(resetPrefs);
    saveSymbolPreferences(resetPrefs);
    setInputParams('u=5 m/s, a=2 m/s^2, t=5 s');
    setOutputParams('s, v');
    setWordConversions([]);
    setAiSolvedSummary(null);
    showToast('Reset Formula Vault (488 equations), contexts & symbol preferences to defaults.');
  };

  const handleApplyPreset = (presetId: string) => {
    const p = SOLVER_PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    setInputParams(p.input);
    setOutputParams(p.output);
    setWordProblem(p.description || p.label);
    setManualContexts(p.contexts);
    setActiveContexts(p.contexts);
    saveActiveContexts(p.contexts);
    if (p.complexPlotExpr) setGraphComplexInit(p.complexPlotExpr);
    setPresetModalOpen(false);
    setTab('solver');
    showToast(`Loaded preset: ${p.label}`);
  };

  const handleBindAlias = (rawSym: string, canonicalSym: string) => {
    updateSymbolPrefs((p) => ({
      ...p,
      aliasToCanonical: { ...p.aliasToCanonical, [rawSym]: canonicalSym },
    }));
  };

  const handleRemoveAlias = (rawSym: string) => {
    updateSymbolPrefs((p) => {
      const nextAlias = { ...p.aliasToCanonical };
      delete nextAlias[rawSym];
      return { ...p, aliasToCanonical: nextAlias };
    });
  };

  const handleSelectContextForSymbol = (sym: string, ctx: string) => {
    updateSymbolPrefs((p) => ({
      ...p,
      contextBySymbol: { ...p.contextBySymbol, [sym]: ctx },
    }));
  };

  const handleSetCustomMeaning = (sym: string, meaning: string) => {
    updateSymbolPrefs((p) => {
      const next = { ...(p.customMeaningBySymbol || {}) };
      if (!meaning.trim()) delete next[sym];
      else next[sym] = meaning.trim();
      return { ...p, customMeaningBySymbol: next };
    });
  };

  const handleSetConstantOverride = (sym: string, val: number | 'symbolic' | undefined) => {
    updateSymbolPrefs((p) => {
      const next = { ...(p.constantOverrides || {}) };
      if (val === undefined) delete next[sym];
      else next[sym] = val;
      return { ...p, constantOverrides: next };
    });
  };

  const handleAddCustomConstant = (sym: string, def: CustomConstantDef) => {
    updateSymbolPrefs((p) => ({
      ...p,
      customConstants: { ...(p.customConstants || {}), [sym]: def },
    }));
  };

  const handleDeleteCustomConstant = (sym: string) => {
    updateSymbolPrefs((p) => {
      const next = { ...(p.customConstants || {}) };
      delete next[sym];
      return { ...p, customConstants: next };
    });
  };

  const handleCopyPng = async () => {
    try {
      const res = await copySolverWorkingPngToClipboard({
        wordProblem,
        wordConversions,
        inputParams,
        outputParams,
        solveResult,
      });
      showToast(res.message);
    } catch {
      showToast('Unable to export PNG working sheet.');
    }
  };

  const handleSavePng = async () => {
    try {
      const blob = await renderSolverWorkingToBlob(
        { wordProblem, wordConversions, inputParams, outputParams, solveResult },
        3.5
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ues-solution-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast('Downloaded Ultra-HD PNG solution sheet.');
    } catch {
      showToast('Failed to render PNG.');
    }
  };

  const handleSharePdf = async () => {
    try {
      const res = await shareSolverWorkingAsPdf({
        wordProblem,
        wordConversions,
        inputParams,
        outputParams,
        solveResult,
      });
      if (res.pdfBlobUrl) {
        if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
        setPdfPreviewUrl(res.pdfBlobUrl);
      }
      showToast(res.message);
    } catch {
      showToast('Unable to build PDF working sheet.');
    }
  };

  const setOutputUnitForSymbol = (sym: string, unit: string) => {
    updateSymbolPrefs((p) => {
      const next = { ...(p.outputUnitsBySymbol || {}) };
      if (!unit) delete next[sym];
      else next[sym] = unit;
      return { ...p, outputUnitsBySymbol: next };
    });
  };

  const savedPrefsCount =
    Object.keys(symbolPrefs.contextBySymbol).length +
    Object.keys(symbolPrefs.aliasToCanonical).length +
    Object.keys(symbolPrefs.customMeaningBySymbol || {}).length +
    Object.keys(symbolPrefs.constantOverrides || {}).length;

  return (
    <div className="ues-subsection-root rounded-2xl border border-slate-800 bg-[#070B12] text-slate-100 p-4 sm:p-5 space-y-4 relative overflow-x-clip">
      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 pb-3.5">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-500/30 to-indigo-600/30 border border-cyan-500/40 flex items-center justify-center text-cyan-300">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                Universal Equation Solver
              </h2>
              <span className="rounded bg-cyan-500/15 border border-cyan-500/30 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                {formulas.length} Formulas · CAS · JEE/NEET
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Deterministic symbolic CAS, Calculus, Units (SI/CGS/FPS), Diagrams/FBD, IUPAC 3D &amp; Multi-Step Generator
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPresetModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50"
          >
            <Pencil className="w-3.5 h-3.5 text-cyan-400" />
            Presets &amp; Contexts
          </button>
          <button
            type="button"
            onClick={() => setConstantsModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-amber-500/50"
          >
            <Sliders className="w-3.5 h-3.5 text-amber-400" />
            Constants
          </button>
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-rose-300 hover:border-rose-500/40"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
          {!embedded && onExitSubsection && (
            <button
              type="button"
              onClick={onExitSubsection}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Exit
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Studio Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-800/80 pb-3">
        {APP_TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition border ${
                active
                  ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200 shadow-sm'
                  : 'bg-[#0D1320] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {toastMsg && (
        <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs text-cyan-200 flex items-center justify-between gap-2">
          <span>{toastMsg}</span>
          <button type="button" onClick={() => setToastMsg(null)} className="text-cyan-300 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* TAB 1: MAIN SOLVER */}
      {activeTab === 'solver' && (
        <div className="space-y-4">
          {/* Region A: Word Problem + Inputs/Outputs */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="xl:col-span-6 rounded-xl border border-slate-800 bg-[#0D1320] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="ues-word-problem-input" className="text-xs font-semibold text-slate-200">
                  Word-Problem / Chemical Equation Auto-Detector
                </label>
                <button
                  type="button"
                  onClick={handleTryExample}
                  className="text-[11px] font-medium text-cyan-300 hover:text-cyan-200"
                >
                  Try Mixed-Unit Example
                </button>
              </div>
              <textarea
                id="ues-word-problem-input"
                rows={3}
                value={wordProblem}
                onChange={(e) => setWordProblem(e.target.value)}
                placeholder="Paste any Physics/Chemistry/Math word problem or chemical equation (e.g., Fe2+ + MnO4- -> Fe3+ + Mn2+)"
                className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleExtractWordProblem()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  Auto-Extract &amp; Solve
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRoutedQuestion(wordProblem);
                    setTab('diagram');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-cyan-500/40"
                >
                  <Compass className="w-3.5 h-3.5 text-cyan-400" />
                  Visualize Diagram
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRoutedQuestion(wordProblem);
                    setTab('blocks');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-indigo-500/40"
                >
                  <Blocks className="w-3.5 h-3.5 text-indigo-400" />
                  Scratch Blocks
                </button>
                <button
                  type="button"
                  onClick={() => setTab('multistep')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-emerald-500/40"
                >
                  <Layers className="w-3.5 h-3.5 text-emerald-400" />
                  Multi-Step Gen
                </button>
              </div>

              {chemEqDetected && (
                <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <span className="text-emerald-200">
                    Chemical equation pattern detected. Balance stoichiometrically &amp; compute ΔG° / K_c / K_p?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setRoutedChemEq(wordProblem);
                      setPreferredPatternTool('chem-eq');
                      setTab('jee-patterns');
                    }}
                    className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 shrink-0"
                  >
                    Open Chem Balancer
                  </button>
                </div>
              )}
            </div>

            <div className="xl:col-span-6 rounded-xl border border-slate-800 bg-[#0D1320] p-4 space-y-3">
              <div>
                <label htmlFor="ues-input-params" className="block text-xs font-semibold text-slate-200 mb-1">
                  Input Parameters &amp; Symbolic Equations
                </label>
                <input
                  id="ues-input-params"
                  type="text"
                  value={inputParams}
                  onChange={(e) => setInputParams(e.target.value)}
                  placeholder="e.g. u=18 km/h, a=2 m/s^2, t=5 s  OR  y=x^3*sin(x)"
                  className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="ues-output-params" className="block text-xs font-semibold text-slate-200 mb-1">
                  Requested Output Symbols (supports &ldquo;sym in unit&rdquo;)
                </label>
                <input
                  id="ues-output-params"
                  type="text"
                  value={outputParams}
                  onChange={(e) => setOutputParams(e.target.value)}
                  placeholder="e.g. s, v in km/h, KE in eV, dy/dx"
                  className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="text-[11px] text-slate-400">
                  Active Contexts:{' '}
                  <span className="text-cyan-300 font-medium">{effectiveContexts.join(', ')}</span>
                  {manualContexts ? ' (Manual)' : ' (Auto-Detected)'}
                </div>
                {manualContexts && (
                  <button
                    type="button"
                    onClick={() => setManualContexts(null)}
                    className="text-[11px] text-amber-300 hover:underline"
                  >
                    Restore Auto-Detect
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Saved Specifications Strip */}
          {savedPrefsCount > 0 && (
            <div className="rounded-lg border border-slate-800 bg-[#0B101B] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-cyan-300">Saved Specifications:</span>
                {Object.entries(symbolPrefs.contextBySymbol).map(([sym, ctx]) => (
                  <span key={`ctx-${sym}`} className="inline-flex items-center gap-1 rounded bg-slate-900 border border-slate-700 px-2 py-0.5">
                    <Star className="w-2.5 h-2.5 text-amber-400" />
                    <span className="font-mono">{sym}</span> → {ctx}
                  </span>
                ))}
                {Object.entries(symbolPrefs.aliasToCanonical).map(([raw, can]) => (
                  <span key={`al-${raw}`} className="rounded bg-slate-900 border border-slate-700 px-2 py-0.5 font-mono">
                    {raw} ⇒ {can}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  updateSymbolPrefs((p) => ({
                    ...p,
                    contextBySymbol: {},
                    aliasToCanonical: {},
                    customMeaningBySymbol: {},
                    constantOverrides: {},
                  }))
                }
                className="text-rose-300 hover:underline"
              >
                Clear Specs
              </button>
            </div>
          )}

          {/* Dismissible Symbol Overlap Resolution Banner */}
          {!symbolPrefs.dismissOverlapBanner && ambiguousSymbols.length > 0 && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  <span>
                    Shared Symbols Detected ({ambiguousSymbols.length}) — Lock preferred physics/chemistry context if needed
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => updateSymbolPrefs((p) => ({ ...p, dismissOverlapBanner: true }))}
                  className="text-[11px] text-amber-300 hover:underline"
                >
                  Dismiss
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {ambiguousSymbols.slice(0, 6).map((amb) => (
                  <div
                    key={amb.symbol}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-[#0B101B] px-2.5 py-1 text-[11px]"
                  >
                    <Star className={`w-3 h-3 ${amb.isOverridden ? 'text-amber-400 fill-amber-400' : 'text-slate-500'}`} />
                    <span className="font-mono font-bold text-white">{amb.symbol}</span>
                    <select
                      value={symbolPrefs.contextBySymbol[amb.symbol] || amb.detectedContext}
                      onChange={(e) => handleSelectContextForSymbol(amb.symbol, e.target.value)}
                      className="bg-transparent text-amber-200 focus:outline-none"
                    >
                      {amb.options.map((o) => (
                        <option key={`${o.context}-${o.meaning}`} value={o.context} className="bg-slate-900">
                          {o.context} ({o.meaning})
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Manual Symbol Specification Panel */}
          <ManualSymbolSpecPanel
            querySymbols={querySymbols}
            allVaultSymbols={allVaultSymbols}
            onBindAlias={handleBindAlias}
            onRemoveAlias={handleRemoveAlias}
            onSelectContext={handleSelectContextForSymbol}
            onSetCustomMeaning={handleSetCustomMeaning}
          />

          {/* Region B: Toolbar, Results Grid, Steps, AI Fallback */}
          <div className="rounded-xl border border-slate-800 bg-[#0D1320] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-300">Unit System:</span>
                <div className="inline-flex rounded-lg border border-slate-700 bg-[#070B12] p-0.5">
                  {(['SI', 'CGS', 'FPS'] as const).map((sys) => (
                    <button
                      key={sys}
                      type="button"
                      onClick={() => updateSymbolPrefs((p) => ({ ...p, preferredUnitSystem: sys }))}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                        unitSystem === sys
                          ? 'bg-cyan-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {sys}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyPng()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-cyan-500/50"
                >
                  <Copy className="w-3.5 h-3.5 text-cyan-400" />
                  Copy HD PNG
                </button>
                <button
                  type="button"
                  onClick={() => void handleSavePng()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-cyan-500/50"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  Save PNG
                </button>
                <button
                  type="button"
                  onClick={() => void handleSharePdf()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-indigo-500/50"
                >
                  <Share2 className="w-3.5 h-3.5 text-indigo-400" />
                  Share PDF
                </button>
              </div>
            </div>

            {/* 3-Column Results Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {solveResult.items.map((item) => (
                <div
                  key={item.symbol}
                  className={`rounded-xl border p-3.5 space-y-2 ${
                    item.valueText === 'Unknown'
                      ? 'border-amber-500/35 bg-amber-500/5'
                      : 'border-slate-800 bg-[#070B12]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-cyan-300 font-mono">
                        <MathSymbol symbol={item.symbol} />
                      </div>
                      {item.meaning && (
                        <div className="text-[11px] text-slate-400">{item.meaning}</div>
                      )}
                    </div>
                    {item.context && (
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                        {item.context}
                      </span>
                    )}
                  </div>

                  <div className="font-mono text-base font-bold text-emerald-300 break-words tabular-nums">
                    <MathExpr text={item.valueText} />
                  </div>

                  {item.fundamentalUnitExpr && item.fundamentalValue !== undefined && unitSystem !== 'SI' && (
                    <div className="text-[11px] font-mono text-indigo-300">
                      {unitSystem}: {Number(item.fundamentalValue.toPrecision(6))} {item.fundamentalUnitExpr}
                    </div>
                  )}

                  {item.unitOptions && item.unitOptions.length > 0 && (
                    <div className="flex items-center gap-1.5 pt-1">
                      <span className="text-[10px] text-slate-500">Output Unit:</span>
                      <select
                        value={symbolPrefs.outputUnitsBySymbol?.[item.symbol] || item.unitSymbol || ''}
                        onChange={(e) => setOutputUnitForSymbol(item.symbol, e.target.value)}
                        className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[11px] font-mono text-slate-200"
                      >
                        <option value="">Default ({item.siUnitSymbol || 'SI'})</option>
                        {item.unitOptions.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {item.unitWarning && (
                    <div className="text-[10px] text-amber-300">{item.unitWarning}</div>
                  )}
                </div>
              ))}
            </div>

            {/* Used Constants Panel */}
            {solveResult.usedConstants && solveResult.usedConstants.length > 0 && (
              <AssumedConstantsPanel
                mode="used-only"
                usedConstants={solveResult.usedConstants}
                constantOverrides={symbolPrefs.constantOverrides || {}}
                customConstants={symbolPrefs.customConstants || {}}
                onSetOverride={handleSetConstantOverride}
                onAddCustomConstant={handleAddCustomConstant}
                onDeleteCustomConstant={handleDeleteCustomConstant}
                onResetAllOverrides={() =>
                  updateSymbolPrefs((p) => ({ ...p, constantOverrides: {} }))
                }
                onOpenVaultConstants={() => {
                  setVaultSubTab('constants');
                  setTab('vault');
                }}
              />
            )}

            {/* Step-by-Step Derivation */}
            <StepDerivation steps={solveResult.steps} title="Step-by-Step Algebraic, Calculus & Numerical Working" />

            {/* Explicit Opt-In AI Solver Fallback */}
            <AiFallbackConsent
              question={wordProblem}
              inputParams={inputParams}
              outputParams={outputParams}
              missingSymbols={solveResult.unmatchedSymbols || []}
              needsFallback={(solveResult.unmatchedSymbols?.length || 0) > 0}
              onApplyAiResult={(payload) => {
                setAiSolvedSummary(payload);
                const ins = payload.extractedInputs
                  .filter((x) => !x.isSymbolic && x.value)
                  .map((x) => `${x.symbol}=${x.value}${x.unit ? ` ${x.unit}` : ''}`);
                if (ins.length > 0) setInputParams(ins.join(', '));
                if (payload.extractedOutputs.length > 0) {
                  setOutputParams(payload.extractedOutputs.map((o) => o.symbol).join(', '));
                }
                if (payload.suggestedContexts.length > 0) {
                  setActiveContexts(payload.suggestedContexts);
                  saveActiveContexts(payload.suggestedContexts);
                  setManualContexts(null);
                }
              }}
            />

            {aiSolvedSummary && (
              <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3.5 text-xs space-y-1">
                <div className="font-semibold text-cyan-200">
                  AI Breakdown Applied ({aiSolvedSummary.subject} · {aiSolvedSummary.topic})
                </div>
                <div className="text-slate-300">{aiSolvedSummary.understoodSummary}</div>
              </div>
            )}
          </div>

          {/* Region C: Compact GraphLab */}
          <GraphLab
            solveResult={solveResult}
            compact
            initialComplexExpr={graphComplexInit}
            onExpand={() => setTab('graph-vectors')}
          />
        </div>
      )}

      {/* TAB 2: MULTI-STEP QUESTION GENERATOR */}
      {activeTab === 'multistep' && (
        <MultiStepGeneratorPanel
          onSendToSolver={(payload) => {
            setWordProblem(payload.question);
            setInputParams(payload.inputs);
            setOutputParams(payload.outputs);
            setManualContexts(payload.contexts);
            setActiveContexts(payload.contexts);
            saveActiveContexts(payload.contexts);
            setTab('solver');
            showToast('Loaded multi-step problem into Main Solver.');
          }}
        />
      )}

      {/* TAB 3: DIAGRAM & FBD */}
      {activeTab === 'diagram' && (
        <DiagramSolver
          formulas={formulas}
          symbolPrefs={symbolPrefs}
          routedQuestion={routedQuestion}
          onEditInBlocks={(q) => {
            setRoutedQuestion(q);
            setTab('blocks');
          }}
          onOpenInMainSolver={(payload) => {
            if (payload.question) setWordProblem(payload.question);
            setInputParams(payload.inputs);
            setOutputParams(payload.outputs);
            setManualContexts(payload.contexts);
            if (payload.useG10) handleSetConstantOverride('g', 10);
            setTab('solver');
          }}
        />
      )}

      {/* TAB 4: SCRATCH BLOCKS */}
      {activeTab === 'blocks' && (
        <ScratchBlockBuilder
          formulas={formulas}
          symbolPrefs={symbolPrefs}
          routedQuestion={routedQuestion}
          onSendToMainSolver={(payload) => {
            setWordProblem(payload.question);
            setInputParams(payload.inputs);
            setOutputParams(payload.outputs);
            setManualContexts(payload.contexts);
            setTab('solver');
          }}
          onSendToDiagram={(q) => {
            setRoutedQuestion(q);
            setTab('diagram');
          }}
        />
      )}

      {/* TAB 5: GRAPHS & VECTORS */}
      {activeTab === 'graph-vectors' && (
        <div className="space-y-5">
          <GraphLab solveResult={solveResult} initialComplexExpr={graphComplexInit} />
          <VectorLab />
        </div>
      )}

      {/* TAB 6: IUPAC & 3D LAB */}
      {activeTab === 'iupac-quiz' && <IupacQuizHub />}

      {/* TAB 7: JEE PATTERNS */}
      {activeTab === 'jee-patterns' && (
        <JeePatternLab routedChemEq={routedChemEq} preferredTool={preferredPatternTool} />
      )}

      {/* TAB 8: FORMULA VAULT */}
      {activeTab === 'vault' && (
        <FormulaVaultPanel
          formulas={formulas}
          activeContexts={new Set(effectiveContexts)}
          subTab={vaultSubTab}
          onChangeSubTab={setVaultSubTab}
          onToggleFormula={(id) => {
            const next = formulas.map((f) => (f.id === id ? { ...f, enabled: !f.enabled } : f));
            setFormulas(next);
            saveFormulas(next);
          }}
          onAddFormula={(f) => {
            const nextId = formulas.reduce((mx, x) => Math.max(mx, x.id), 0) + 1;
            const next = [{ ...f, id: nextId }, ...formulas];
            setFormulas(next);
            saveFormulas(next);
          }}
          onDeleteFormula={(id) => {
            const next = formulas.filter((f) => f.id !== id);
            setFormulas(next);
            saveFormulas(next);
          }}
          constantOverrides={symbolPrefs.constantOverrides || {}}
          customConstants={symbolPrefs.customConstants || {}}
          onSetConstantOverride={handleSetConstantOverride}
          onAddCustomConstant={handleAddCustomConstant}
          onDeleteCustomConstant={handleDeleteCustomConstant}
          onResetAllConstantOverrides={() =>
            updateSymbolPrefs((p) => ({ ...p, constantOverrides: {} }))
          }
        />
      )}

      {/* TAB 9: DOCS & ROOT BOOK */}
      {activeTab === 'docs' && (
        <FormulaDocs
          onTryExample={(ex) => {
            setInputParams(ex.inputs);
            setOutputParams(ex.outputs);
            setManualContexts(ex.contexts);
            setTab('solver');
          }}
          onSaveToVault={(newF) => {
            const nextId = formulas.reduce((mx, x) => Math.max(mx, x.id), 0) + 1;
            const next = [{ ...newF, id: nextId }, ...formulas];
            setFormulas(next);
            saveFormulas(next);
            showToast('Saved formula from Docs to Vault.');
          }}
          onOpenComplexGraph={(expr?: string) => {
            setGraphComplexInit(expr || '');
            setTab('graph-vectors');
          }}
        />
      )}

      {/* Floating Bottom-Right Virtual Scientific Keyboard */}
      <VirtualKeyboard defaultTargetId="ues-input-params" />

      {/* Presets & Contexts Modal */}
      {presetModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-700 bg-[#0D1320] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white">Solver Presets &amp; Context Filters</h3>
              <button type="button" onClick={() => setPresetModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              <div className="text-xs font-semibold text-cyan-300">Curated JEE/NEET/Calculus Presets ({SOLVER_PRESETS.length})</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SOLVER_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleApplyPreset(p.id)}
                    className="text-left rounded-xl border border-slate-800 bg-[#070B12] p-3 hover:border-cyan-500/50 space-y-1"
                  >
                    <div className="text-xs font-bold text-white">{p.label}</div>
                    <div className="text-[11px] text-slate-400">{p.description}</div>
                    <div className="font-mono text-[10px] text-emerald-300 truncate">{p.input} → {p.output}</div>
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="text-xs font-semibold text-amber-300">Active Contexts ({allContexts.length})</div>
              <div className="flex flex-wrap gap-1.5">
                {allContexts.map((c) => {
                  const selected = effectiveContexts.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        const cur = new Set(effectiveContexts);
                        if (cur.has(c)) cur.delete(c);
                        else cur.add(c);
                        const arr = Array.from(cur);
                        setManualContexts(arr);
                        setActiveContexts(arr);
                        saveActiveContexts(arr);
                      }}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium border ${
                        selected
                          ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400'
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Assumed Constants Modal */}
      {constantsModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-700 bg-[#0D1320] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white">Physical Constants &amp; Symbolic Overrides</h3>
              <button type="button" onClick={() => setConstantsModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <AssumedConstantsPanel
              mode="vault-all"
              constantOverrides={symbolPrefs.constantOverrides || {}}
              customConstants={symbolPrefs.customConstants || {}}
              onSetOverride={handleSetConstantOverride}
              onAddCustomConstant={handleAddCustomConstant}
              onDeleteCustomConstant={handleDeleteCustomConstant}
              onResetAllOverrides={() =>
                updateSymbolPrefs((p) => ({ ...p, constantOverrides: {} }))
              }
            />
          </div>
        </div>
      )}

      {/* Direct PDF Preview Modal */}
      {pdfPreviewUrl && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-4xl h-[85vh] rounded-2xl border border-slate-700 bg-[#0D1320] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <FileText className="w-4 h-4 text-cyan-400" />
                Worked Solution PDF Preview &amp; Download
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={pdfPreviewUrl}
                  download={`ues-solution-${Date.now()}.pdf`}
                  className="inline-flex items-center gap-1 rounded bg-cyan-600 px-3 py-1 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PDF
                </a>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(pdfPreviewUrl);
                    setPdfPreviewUrl(null);
                  }}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <iframe
              src={pdfPreviewUrl}
              title="UES Solution PDF"
              className="w-full flex-1 bg-slate-950"
            />
          </div>
        </div>
      )}
    </div>
  );
};
