import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Layers } from 'lucide-react';
import type { DerivationStep, StepCategory } from '../engine/types';
import { MathExpr } from './MathText';

const CATEGORY_META: Record<StepCategory, { label: string; colorClass: string; borderClass: string }> = {
  setup: { label: 'Setup', colorClass: 'text-slate-400', borderClass: 'border-slate-700/70' },
  algebra: { label: 'Algebraic', colorClass: 'text-emerald-400', borderClass: 'border-emerald-500/30' },
  geometry: { label: 'Coordinate Geo', colorClass: 'text-amber-400', borderClass: 'border-amber-500/30' },
  differentiation: { label: 'Differentiation', colorClass: 'text-cyan-400', borderClass: 'border-cyan-500/30' },
  integration: { label: 'Integration', colorClass: 'text-indigo-400', borderClass: 'border-indigo-500/30' },
  root: { label: 'Root Finding', colorClass: 'text-sky-400', borderClass: 'border-sky-500/30' },
  evaluation: { label: 'Evaluation', colorClass: 'text-teal-400', borderClass: 'border-teal-500/30' },
  rk4: { label: 'RK4 Numerical ODE', colorClass: 'text-violet-400', borderClass: 'border-violet-500/30' },
  complex: { label: 'Complex Analysis', colorClass: 'text-pink-400', borderClass: 'border-pink-500/30' },
};

export const StepDerivation: React.FC<{ steps: DerivationStep[]; title?: string }> = ({
  steps,
  title = 'Step-by-Step Derivation',
}) => {
  const [expandAll, setExpandAll] = useState(true);
  const [openStepIds, setOpenStepIds] = useState<Record<number, boolean>>({});

  if (!steps || steps.length === 0) return null;

  const hasAnySub = steps.some((s) => s.subSteps && s.subSteps.length > 0);
  const isSubOpen = (id: number) => (openStepIds[id] !== undefined ? openStepIds[id] : expandAll);

  const toggleAll = () => {
    const next = !expandAll;
    setExpandAll(next);
    setOpenStepIds({});
  };

  return (
    <div className="rounded-lg border border-slate-800 bg-[#0D1320] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-cyan-400" />
          <h4 className="text-sm font-semibold text-slate-100">
            {title} ({steps.length})
          </h4>
        </div>
        {hasAnySub && (
          <button
            type="button"
            onClick={toggleAll}
            className="text-xs font-medium text-cyan-300 hover:text-cyan-200 px-2.5 py-1 rounded border border-slate-700 bg-[#090D16] whitespace-nowrap"
          >
            {expandAll ? 'Collapse Rule Details' : 'Expand All Rule Details'}
          </button>
        )}
      </div>

      <div className="space-y-2.5">
        {steps.map((st) => {
          const meta = CATEGORY_META[st.category] || CATEGORY_META.algebra;
          const hasSub = Boolean(st.subSteps && st.subSteps.length > 0);
          const opened = isSubOpen(st.id);

          return (
            <div
              key={`${st.id}-${st.title}`}
              className={`rounded-md border ${meta.borderClass} bg-[#090D16] p-3 space-y-1.5`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className={`font-mono font-semibold uppercase ${meta.colorClass}`}>
                    Step {st.id} · {meta.label}
                  </span>
                  {st.context && (
                    <span className="text-[11px] text-slate-400 font-medium">· {st.context}</span>
                  )}
                </div>
                {hasSub && (
                  <button
                    type="button"
                    onClick={() =>
                      setOpenStepIds((prev) => ({ ...prev, [st.id]: !isSubOpen(st.id) }))
                    }
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200"
                  >
                    {opened ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    {st.subSteps!.length} rule{st.subSteps!.length > 1 ? 's' : ''}
                  </button>
                )}
              </div>

              <div className="text-xs font-semibold text-slate-100">{st.title}</div>

              <div className="rounded bg-[#060A12] border border-slate-800/80 px-2.5 py-1.5 text-xs text-cyan-200 overflow-x-auto">
                <MathExpr text={st.formula} />
                {st.result && (
                  <>
                    <span className="text-slate-500 mx-2">⇒</span>
                    <span className="text-emerald-300 font-semibold">
                      <MathExpr text={st.result} />
                    </span>
                  </>
                )}
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">{st.explanation}</p>

              {hasSub && opened && (
                <div className="mt-2 pl-3 border-l-2 border-slate-700 space-y-1.5">
                  {st.subSteps!.map((sub, i) => (
                    <div
                      key={`${st.id}-sub-${i}`}
                      className="rounded bg-[#0B101B] border border-slate-800/80 px-2.5 py-1.5 text-[11px] space-y-0.5"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-cyan-400 font-semibold">
                          {i + 1}. {sub.rule}
                        </span>
                      </div>
                      <div className="text-slate-200">
                        <MathExpr text={sub.expression} />
                      </div>
                      <div className="text-slate-400">{sub.explanation}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
