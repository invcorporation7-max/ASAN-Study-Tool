import React, { useEffect, useMemo, useState } from 'react';
import { Blocks, Compass, Play, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import {
  COMMON_UNITS,
  EXAMPLE_WORD_QUESTIONS,
  SCRATCH_PALETTE,
  compileProgramToSolver,
  generateClarifyingQuestions,
  parseQuestionToBlocks,
  type BlockCategory,
  type ScratchBlock,
  type ClarifyingAction,
} from '../engine/questionBlocks';
import { solveSystem } from '../engine/solver';
import type { SavedSymbolPreferences, StoredFormula } from '../engine/types';
import { AiFallbackConsent, type AiSolvedPayload } from './AiFallbackConsent';
import { PhysicalSceneCanvas } from './PhysicalSceneCanvas';
import { analyzePhysicalScene } from '../engine/physicalSceneAnalyzer';
import { StepDerivation } from './StepDerivation';

interface ScratchBlockBuilderProps {
  formulas: StoredFormula[];
  symbolPrefs: SavedSymbolPreferences;
  routedQuestion?: string;
  onSendToMainSolver: (payload: {
    question: string;
    inputs: string;
    outputs: string;
    contexts: string[];
  }) => void;
  onSendToDiagram: (question: string) => void;
}

const CAT_STYLE: Record<BlockCategory, { title: string; border: string; bg: string; badge: string }> = {
  input: {
    title: 'Given Numerical Value',
    border: 'border-cyan-500/45',
    bg: 'bg-cyan-500/10',
    badge: 'text-cyan-300',
  },
  variable: {
    title: 'Symbolic Variable / Constant',
    border: 'border-purple-500/45',
    bg: 'bg-purple-500/10',
    badge: 'text-purple-300',
  },
  condition: {
    title: 'Physical Condition',
    border: 'border-amber-500/45',
    bg: 'bg-amber-500/10',
    badge: 'text-amber-300',
  },
  output: {
    title: 'Find Target Unknown',
    border: 'border-emerald-500/45',
    bg: 'bg-emerald-500/10',
    badge: 'text-emerald-300',
  },
};

export const ScratchBlockBuilder: React.FC<ScratchBlockBuilderProps> = ({
  formulas,
  symbolPrefs,
  routedQuestion,
  onSendToMainSolver,
  onSendToDiagram,
}) => {
  const [questionText, setQuestionText] = useState(EXAMPLE_WORD_QUESTIONS[0].question);
  const [program, setProgram] = useState(() => parseQuestionToBlocks(EXAMPLE_WORD_QUESTIONS[0].question));

  useEffect(() => {
    if (routedQuestion && routedQuestion.trim()) {
      setQuestionText(routedQuestion.trim());
      setProgram(parseQuestionToBlocks(routedQuestion.trim()));
    }
  }, [routedQuestion]);

  const handleParse = (q: string) => {
    setQuestionText(q);
    setProgram(parseQuestionToBlocks(q));
  };

  const compiled = useMemo(() => compileProgramToSolver(program), [program]);
  const clarifying = useMemo(() => generateClarifyingQuestions(program, formulas, null), [program, formulas]);

  const solveResult = useMemo(() => {
    if (!compiled.outputParams.trim()) return null;
    try {
      return solveSystem(
        formulas,
        compiled.inputParams,
        compiled.outputParams,
        compiled.contexts || [],
        symbolPrefs
      );
    } catch {
      return null;
    }
  }, [compiled, formulas, symbolPrefs]);

  const scene = useMemo(
    () =>
      analyzePhysicalScene(
        questionText,
        program.blocks.map((b) => ({
          symbol: b.symbol,
          label: b.label,
          value: b.valueExpr || b.value,
          unit: b.unit,
          mode: b.category === 'output' ? 'target' : b.valueMode === 'variable' ? 'variable' : 'value',
        })),
        compiled.contexts || []
      ),
    [questionText, program.blocks, compiled.contexts]
  );

  const missingTargets = useMemo(() => {
    if (!solveResult) return program.blocks.filter((b) => b.category === 'output').map((b) => b.symbol);
    return solveResult.items.filter((i) => i.valueText === 'Unknown').map((i) => i.symbol);
  }, [solveResult, program.blocks]);

  const addBlock = (tpl: (typeof SCRATCH_PALETTE)[number]) => {
    const val = tpl.defaultExpr || tpl.value || '0';
    const newB: ScratchBlock = {
      id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      category: tpl.category,
      symbol: tpl.symbol,
      label: tpl.label,
      valueMode: tpl.valueMode,
      value: val,
      valueExpr: val,
      unit: tpl.defaultUnit || tpl.unit || '',
      contextHint: tpl.contextHint,
    };
    setProgram((p) => ({ ...p, blocks: [...p.blocks, newB] }));
  };

  const applyClarifyingAction = (act: ClarifyingAction | any) => {
    setProgram((prev) => {
      let nextBlocks = [...prev.blocks];
      const actionType = act.type;
      const targetSymbol = act.symbol || act.newSymbol;
      const val = act.value ?? act.valueExpr;

      if ((actionType === 'set-block' || actionType === 'upsert-block') && targetSymbol) {
        const idx = nextBlocks.findIndex((b) => b.symbol === targetSymbol || b.symbol === act.symbol);
        if (idx >= 0) {
          nextBlocks[idx] = {
            ...nextBlocks[idx],
            symbol: act.newSymbol || nextBlocks[idx].symbol,
            label: act.label || nextBlocks[idx].label,
            value: val ?? nextBlocks[idx].value,
            valueExpr: val ?? nextBlocks[idx].valueExpr,
            valueMode: act.valueMode ?? nextBlocks[idx].valueMode,
            unit: act.unit ?? nextBlocks[idx].unit,
          };
        } else {
          nextBlocks.push({
            id: `clar-${Date.now()}`,
            category: act.category || 'input',
            symbol: targetSymbol,
            label: act.label || targetSymbol,
            valueMode: act.valueMode || 'number',
            value: val || '0',
            valueExpr: val || '0',
            unit: act.unit || '',
          });
        }
      } else if (actionType === 'add-block' || actionType === 'add-output') {
        const cat: BlockCategory = actionType === 'add-output' ? 'output' : (act.category || 'input');
        if (!nextBlocks.some((b) => b.symbol === targetSymbol)) {
          nextBlocks.push({
            id: `clar-${Date.now()}`,
            category: cat,
            symbol: targetSymbol,
            label: act.label || targetSymbol,
            valueMode: act.valueMode || (cat === 'output' ? 'variable' : 'number'),
            value: val || '',
            valueExpr: val || '',
            unit: act.unit || '',
          });
        }
      } else if (actionType === 'remap-symbol' && act.symbol && act.newSymbol) {
        const idx = nextBlocks.findIndex((b) => b.symbol === act.symbol);
        if (idx >= 0) {
          nextBlocks[idx] = { ...nextBlocks[idx], symbol: act.newSymbol, label: act.label || act.newSymbol };
        }
      }
      const ctxToAdd = act.context || act.contextHint;
      const prevCtx = prev.contexts || prev.suggestedContexts || [];
      const nextCtx = ctxToAdd ? Array.from(new Set([...prevCtx, ctxToAdd])) : prevCtx;
      return { ...prev, blocks: nextBlocks, contexts: nextCtx };
    });
  };

  const handleApplyAiResult = (ai: AiSolvedPayload) => {
    const blocks: ScratchBlock[] = [
      ...ai.extractedInputs.map((inp, i) => ({
        id: `ai-b-${i}`,
        category: (inp.isSymbolic ? 'variable' : 'input') as BlockCategory,
        symbol: inp.symbol,
        label: inp.label,
        valueMode: (inp.isSymbolic ? 'variable' : 'number') as 'variable' | 'number',
        value: inp.value,
        valueExpr: inp.value,
        unit: inp.unit,
      })),
      ...ai.extractedOutputs.map((out, i) => ({
        id: `ai-o-${i}`,
        category: 'output' as const,
        symbol: out.symbol,
        label: out.label,
        valueMode: 'variable' as const,
        value: '',
        valueExpr: '',
        unit: '',
      })),
    ];
    if (blocks.length > 0) {
      setProgram((p) => ({
        ...p,
        blocks,
        contexts: ai.suggestedContexts.length ? ai.suggestedContexts : (p.contexts || p.suggestedContexts || []),
      }));
    }
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Header + Question Analyzer */}
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Blocks className="w-4 h-4 text-purple-400" />
            <h3 className="text-sm font-bold text-slate-100">
              Visual Scratch Question Stack &amp; Interactive Q&amp;A
            </h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onSendToDiagram(questionText)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-500/45 bg-emerald-500/15 text-emerald-200"
            >
              <Compass className="w-3.5 h-3.5" /> Open in Diagram Studio
            </button>
            <button
              type="button"
              onClick={() =>
                onSendToMainSolver({
                  question: questionText,
                  inputs: compiled.inputParams,
                  outputs: Array.isArray(compiled.outputs)
                    ? compiled.outputs.join(', ')
                    : (compiled.outputs || compiled.outputParams || ''),
                  contexts: compiled.contexts || compiled.contextTags || [],
                })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-cyan-500/50 bg-cyan-500/20 text-cyan-200 font-semibold"
            >
              <Play className="w-3.5 h-3.5" /> Solve in Main Solver
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {EXAMPLE_WORD_QUESTIONS.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => handleParse(ex.question)}
              className="px-2 py-1 rounded border border-slate-800 bg-[#090D16] text-[11px] text-slate-300 hover:border-purple-500/50"
            >
              {ex.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <textarea
            rows={2}
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            placeholder="Paste any word problem..."
            className="flex-1 min-w-[260px] rounded border border-slate-700 bg-[#090D16] px-3 py-2 text-xs text-slate-100"
          />
          <button
            type="button"
            onClick={() => handleParse(questionText)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-purple-500/20 border border-purple-500/50 text-purple-200 font-semibold hover:bg-purple-500/30 self-start"
          >
            <Sparkles className="w-3.5 h-3.5" /> Parse into Blocks
          </button>
        </div>

        {/* Token Highlighting Strip */}
        {((program.highlightedTokens && program.highlightedTokens.length > 0) || (program.highlights && program.highlights.length > 0)) && (
          <div className="rounded border border-slate-800 bg-[#090D16] p-2.5 flex flex-wrap gap-1.5 items-center">
            <span className="text-slate-500 mr-1">Understood tokens:</span>
            {(program.highlightedTokens || program.highlights || []).map((h: any, i: number) => (
              <span
                key={i}
                className={`px-2 py-0.5 rounded text-[11px] font-mono ${
                  h.kind === 'output' || h.role === 'target'
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : h.kind === 'variable' || h.role === 'variable'
                      ? 'bg-purple-500/15 text-purple-300 border border-purple-500/30'
                      : h.kind === 'implicit' || h.role === 'assumption'
                        ? 'bg-teal-500/15 text-teal-300 border border-teal-500/30'
                        : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                }`}
              >
                {h.text || h.phrase} {h.tag ? `[${h.tag}]` : h.symbol ? `→ ${h.symbol}` : ''}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Clarifying Interactive Cards */}
      {clarifying.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {clarifying.map((cq) => (
            <div
              key={cq.id}
              className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 space-y-2"
            >
              <div className="font-semibold text-amber-200">{cq.title || (cq as any).question}</div>
              <div className="text-[11px] text-slate-300">{cq.subtitle || (cq as any).reason}</div>
              <div className="flex flex-wrap gap-1.5">
                {cq.options.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      if (opt.actions && opt.actions.length > 0) {
                        opt.actions.forEach((a) => applyClarifyingAction(a as any));
                      } else if (opt.action) {
                        applyClarifyingAction(opt.action);
                      }
                    }}
                    className="px-2.5 py-1 rounded border border-amber-500/45 bg-[#090D16] text-amber-200 hover:bg-amber-500/20"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 3-Column Studio: Palette (3) + Stack (5) + Live Compiler & Scene (4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Col 1: Palette */}
        <div className="lg:col-span-3 rounded-lg border border-slate-800 bg-[#111827] p-3 space-y-2">
          <div className="font-semibold text-slate-200 flex items-center justify-between">
            <span>Scratch Block Palette</span>
            <button
              type="button"
              onClick={() => handleParse(questionText)}
              className="text-[11px] text-slate-400 hover:text-cyan-300"
              title="Reset stack"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-1 max-h-[420px] overflow-y-auto pr-1">
            {SCRATCH_PALETTE.map((tpl) => (
              <button
                key={`${tpl.symbol}-${tpl.category}`}
                type="button"
                onClick={() => addBlock(tpl)}
                className="w-full text-left px-2.5 py-1.5 rounded border border-slate-800 bg-[#090D16] hover:border-cyan-500/40 flex items-center justify-between gap-2"
              >
                <span className="truncate">
                  <strong className="font-mono text-cyan-300">{tpl.symbol}</strong>{' '}
                  <span className="text-slate-400">{tpl.label}</span>
                </span>
                <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        </div>

        {/* Col 2: Block Stack */}
        <div className="lg:col-span-5 rounded-lg border border-slate-800 bg-[#111827] p-3 space-y-2.5">
          <div className="font-semibold text-slate-200">
            Active Block Program ({program.blocks.length} blocks)
          </div>
          <div className="space-y-2">
            {program.blocks.map((blk) => {
              const st = CAT_STYLE[blk.category];
              return (
                <div
                  key={blk.id}
                  className={`rounded-md border-l-4 border ${st.border} ${st.bg} p-2.5 space-y-2`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-semibold text-[11px] ${st.badge}`}>{st.title}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setProgram((p) => ({
                          ...p,
                          blocks: p.blocks.filter((x) => x.id !== blk.id),
                        }))
                      }
                      className="text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-12 gap-1.5 items-center">
                    <input
                      type="text"
                      value={blk.symbol}
                      onChange={(e) =>
                        setProgram((p) => ({
                          ...p,
                          blocks: p.blocks.map((x) =>
                            x.id === blk.id ? { ...x, symbol: e.target.value } : x
                          ),
                        }))
                      }
                      className="col-span-3 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono text-cyan-200"
                    />
                    <input
                      type="text"
                      disabled={blk.category === 'output'}
                      value={blk.category === 'output' ? '?' : (blk.valueExpr || blk.value)}
                      onChange={(e) =>
                        setProgram((p) => ({
                          ...p,
                          blocks: p.blocks.map((x) =>
                            x.id === blk.id ? { ...x, value: e.target.value, valueExpr: e.target.value } : x
                          ),
                        }))
                      }
                      className="col-span-5 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono text-slate-100 disabled:opacity-50"
                    />
                    <input
                      type="text"
                      list="ues-common-units"
                      value={blk.unit}
                      onChange={(e) =>
                        setProgram((p) => ({
                          ...p,
                          blocks: p.blocks.map((x) =>
                            x.id === blk.id ? { ...x, unit: e.target.value } : x
                          ),
                        }))
                      }
                      placeholder="unit"
                      className="col-span-4 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono text-slate-300"
                    />
                  </div>
                </div>
              );
            })}
            <datalist id="ues-common-units">
              {COMMON_UNITS.map((u) => (
                <option key={u} value={u} />
              ))}
            </datalist>
          </div>
        </div>

        {/* Col 3: Compiler Output + Live Physical Scene */}
        <div className="lg:col-span-4 space-y-3">
          <div className="rounded-lg border border-slate-800 bg-[#111827] p-3 space-y-2">
            <div className="font-semibold text-cyan-300">Live Compiled Solver Query</div>
            <div className="rounded bg-[#090D16] border border-slate-800 p-2 font-mono text-[11px] space-y-1">
              <div>
                <span className="text-slate-500">Inputs: </span>
                <span className="text-slate-200">{compiled.inputParams || '—'}</span>
              </div>
              <div>
                <span className="text-slate-500">Outputs: </span>
                <span className="text-emerald-300">{compiled.outputs || compiled.outputParams || '—'}</span>
              </div>
              <div>
                <span className="text-slate-500">Contexts: </span>
                <span className="text-cyan-300">{(compiled.contexts || []).join(', ') || 'Auto'}</span>
              </div>
            </div>

            {solveResult && solveResult.items.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {solveResult.items.map((item) => (
                  <div
                    key={item.symbol}
                    className="flex items-center justify-between rounded border border-slate-800 bg-[#0D1320] px-2.5 py-1.5"
                  >
                    <span className="font-mono font-bold text-cyan-300">{item.symbol}</span>
                    <span className="font-mono font-semibold text-slate-100">{item.valueText}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <PhysicalSceneCanvas scene={scene} />
        </div>
      </div>

      <AiFallbackConsent
        question={questionText}
        inputParams={compiled.inputParams}
        outputParams={
          Array.isArray(compiled.outputs)
            ? compiled.outputs.join(', ')
            : compiled.outputs || compiled.outputParams
        }
        missingSymbols={missingTargets}
        needsFallback={missingTargets.length > 0}
        onApplyAiResult={handleApplyAiResult}
      />

      {solveResult && solveResult.steps.length > 0 && (
        <StepDerivation steps={solveResult.steps} title="Block Program Derivation" />
      )}
    </div>
  );
};
