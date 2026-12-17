import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Sparkles } from 'lucide-react';
import { apiPublicFetch } from '../../../lib/api';

export interface AiSolvedPayload {
  subject: string;
  topic: string;
  understoodSummary: string;
  diagramScene: string;
  suggestedContexts: string[];
  extractedInputs: Array<{
    symbol: string;
    label: string;
    value: string;
    unit: string;
    isSymbolic: boolean;
  }>;
  extractedOutputs: Array<{
    symbol: string;
    label: string;
  }>;
  finalAnswers: Array<{
    symbol: string;
    label: string;
    value: string;
    unit: string;
  }>;
  steps: Array<{
    title: string;
    formula: string;
    explanation: string;
  }>;
}

interface AiFallbackConsentProps {
  question?: string;
  inputParams?: string;
  outputParams?: string;
  missingSymbols?: string[];
  needsFallback: boolean;
  onApplyAiResult: (payload: AiSolvedPayload) => void;
}

export const AiFallbackConsent: React.FC<AiFallbackConsentProps> = ({
  question = '',
  inputParams = '',
  outputParams = '',
  missingSymbols = [],
  needsFallback,
  onApplyAiResult,
}) => {
  const [state, setState] = useState<'ask' | 'declined' | 'loading' | 'resolved' | 'error'>('ask');
  const [aiResult, setAiResult] = useState<AiSolvedPayload | null>(null);
  const [errorText, setErrorText] = useState<string>('');
  const [showSteps, setShowSteps] = useState(true);

  const queryKey = `${question.trim()}||${inputParams.trim()}||${outputParams.trim()}||${missingSymbols.join(',')}`;

  useEffect(() => {
    setState('ask');
    setAiResult(null);
    setErrorText('');
  }, [queryKey, needsFallback]);

  if (!needsFallback && state !== 'resolved') return null;

  const handleAskAi = async () => {
    setState('loading');
    setErrorText('');
    try {
      const data = await apiPublicFetch<AiSolvedPayload & { error?: string }>('/api/ai/solve', {
        method: 'POST',
        body: JSON.stringify({
          question: question.trim(),
          inputParams: inputParams.trim(),
          outputParams: outputParams.trim(),
          missingSymbols,
        }),
      });
      if (!data || !data.understoodSummary) {
        throw new Error(data?.error || 'AI solver returned an incomplete payload.');
      }
      setAiResult(data);
      setState('resolved');
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to reach AI solver endpoint.');
      setState('error');
    }
  };

  if (state === 'declined') {
    return (
      <div className="rounded-lg border border-slate-800 bg-[#0D1320] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>Offline deterministic engine kept active (AI fallback skipped).</span>
        <button
          type="button"
          onClick={() => setState('ask')}
          className="text-cyan-300 hover:underline font-medium"
        >
          Ask AI instead
        </button>
      </div>
    );
  }

  if (state === 'ask' || state === 'loading' || state === 'error') {
    return (
      <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 space-y-3 text-xs">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold text-amber-200">
              Deterministic Solver Needs Clarification or Additional Equations
            </div>
            <p className="text-slate-300 leading-relaxed">
              {missingSymbols.length > 0
                ? `Unresolved target symbol(s): ${missingSymbols.join(', ')}. `
                : 'The offline equation graph could not uniquely isolate all requested outputs. '}
              With your permission, this query can be interpreted using the server-side Gemini solver.
            </p>
          </div>
        </div>

        {state === 'error' && (
          <div className="rounded border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-200">
            {errorText}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={state === 'loading'}
            onClick={() => void handleAskAi()}
            className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500/20 border border-cyan-500/55 px-3 py-1.5 font-semibold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {state === 'loading' ? 'Solving with AI...' : 'Yes, Ask AI Solver'}
          </button>
          <button
            type="button"
            disabled={state === 'loading'}
            onClick={() => setState('declined')}
            className="rounded-md border border-slate-700 bg-[#090D16] px-3 py-1.5 text-slate-300 hover:text-white"
          >
            No, Keep Offline
          </button>
        </div>
      </div>
    );
  }

  if (!aiResult) return null;

  return (
    <div className="rounded-lg border border-cyan-500/40 bg-[#0D1320] p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-cyan-400" />
          <span className="font-semibold text-cyan-200">
            AI Solver Analysis · {aiResult.subject} · {aiResult.topic}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onApplyAiResult(aiResult)}
          className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/20 border border-emerald-500/50 px-3 py-1 font-semibold text-emerald-200 hover:bg-emerald-500/30"
        >
          <CheckCircle2 className="w-3.5 h-3.5" /> Apply AI Understanding to Workspace
        </button>
      </div>

      <p className="text-slate-200 leading-relaxed">{aiResult.understoodSummary}</p>

      {aiResult.finalAnswers.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {aiResult.finalAnswers.map((ans, idx) => (
            <div
              key={`${ans.symbol}-${idx}`}
              className="rounded border border-slate-800 bg-[#090D16] p-2.5"
            >
              <div className="text-[11px] font-mono text-cyan-300 font-bold">
                {ans.symbol} — {ans.label}
              </div>
              <div className="text-sm font-bold text-slate-100 font-mono mt-0.5">
                {ans.value} {ans.unit}
              </div>
            </div>
          ))}
        </div>
      )}

      {aiResult.extractedInputs.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <span className="text-slate-400 py-0.5">Extracted Inputs:</span>
          {aiResult.extractedInputs.map((inp, idx) => (
            <span
              key={`${inp.symbol}-${idx}`}
              className={`px-2 py-0.5 rounded border font-mono text-[11px] ${
                inp.isSymbolic
                  ? 'border-purple-500/40 bg-purple-500/10 text-purple-200'
                  : 'border-slate-700 bg-[#090D16] text-slate-200'
              }`}
            >
              {inp.symbol} = {inp.value} {inp.unit}
            </span>
          ))}
        </div>
      )}

      {aiResult.steps.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <button
            type="button"
            onClick={() => setShowSteps((v) => !v)}
            className="inline-flex items-center gap-1 text-slate-300 hover:text-cyan-300 font-medium"
          >
            {showSteps ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            AI Step-by-Step Derivation ({aiResult.steps.length})
          </button>
          {showSteps && (
            <div className="space-y-1.5">
              {aiResult.steps.map((st, idx) => (
                <div
                  key={`${st.title}-${idx}`}
                  className="rounded border border-slate-800 bg-[#090D16] p-2.5 space-y-1"
                >
                  <div className="font-semibold text-slate-100">
                    {idx + 1}. {st.title}
                  </div>
                  <div className="font-mono text-cyan-300">{st.formula}</div>
                  <div className="text-slate-400">{st.explanation}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
