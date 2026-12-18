import React, { useMemo, useState } from 'react';
import {
  Camera,
  Check,
  CheckSquare,
  Cpu,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { apiFetch } from '../../../lib/api';
import {
  AiArrangementBlueprint,
  buildPlanFromAiBlueprint,
  commitInterpretedArrangement,
  CONTEXT_PROMPT_SUGGESTIONS,
  getLiveSuggestionsForInput,
  interpretContextPrompt,
  InterpretedArrangementPlan,
  recomputePlan,
} from '../engine/contextInterpreter';
import { CustomReferenceFrame, SceneObjectSpec, BlockNode } from '../types/studio';

interface ContextInterpreterPanelProps {
  onCommitArrangement: (bundle: {
    objects: SceneObjectSpec[];
    objectScripts: Record<string, BlockNode[]>;
    frames: CustomReferenceFrame[];
    activeFrameId: string | null;
    cameraFrameId: string | null;
  }) => void;
}

export const ContextInterpreterPanel: React.FC<ContextInterpreterPanelProps> = ({
  onCommitArrangement,
}) => {
  const [prompt, setPrompt] = useState(CONTEXT_PROMPT_SUGGESTIONS[0]?.prompt || '');
  const [plan, setPlan] = useState<InterpretedArrangementPlan>(() =>
    interpretContextPrompt(CONTEXT_PROMPT_SUGGESTIONS[0]?.prompt || 'projectile motion from cliff')
  );
  const [confirmAiOpen, setConfirmAiOpen] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [committedBanner, setCommittedBanner] = useState<string | null>(null);

  const liveSuggestions = useMemo(() => getLiveSuggestionsForInput(prompt), [prompt]);

  const handleAnalyzeLocal = (text = prompt) => {
    setAiError(null);
    setPlan(interpretContextPrompt(text));
  };

  const handleRunAiConfirm = async () => {
    setConfirmAiOpen(false);
    setAiBusy(true);
    setAiError(null);
    try {
      const res = await apiFetch<{ blueprint?: AiArrangementBlueprint; error?: string }>('/api/ai/interpret', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      if (!res?.blueprint) {
        throw new Error(res?.error || 'AI service returned no blueprint.');
      }
      setPlan(buildPlanFromAiBlueprint(prompt, res.blueprint));
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI request failed. Local rule engine remains ready.');
    } finally {
      setAiBusy(false);
    }
  };

  const updateParamValue = (key: string, val: number) => {
    setPlan((prev) => {
      const nextParams = prev.params.map((p) =>
        p.key === key ? { ...p, value: val, provided: true } : p
      );
      return recomputePlan({ ...prev, params: nextParams });
    });
  };

  const togglePartEnabled = (partId: string) => {
    setPlan((prev) => ({
      ...prev,
      parts: prev.parts.map((pt) => (pt.id === partId ? { ...pt, enabled: !pt.enabled } : pt)),
    }));
  };

  const selectObsFrame = (fid: string, mountCamera: boolean) => {
    setPlan((prev) => ({
      ...prev,
      observationFrames: prev.observationFrames.map((of) => ({
        ...of,
        selectedAsActive: of.id === fid,
        mountCamera: of.id === fid ? mountCamera : false,
      })),
    }));
  };

  const handleCommit = () => {
    const bundle = commitInterpretedArrangement(plan);
    onCommitArrangement(bundle);
    setCommittedBanner(`Built ${bundle.objects.length} parts & ${bundle.frames.length} reference frames in 3D Viewport!`);
    window.setTimeout(() => setCommittedBanner(null), 3200);
  };

  const missingParams = plan.params.filter((p) => p.required && !p.provided);

  return (
    <div className="space-y-3 text-xs text-slate-200">
      {/* Prompt Input & Suggestions */}
      <div className="rounded-xl border border-violet-400/25 bg-[#080d1b] p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="font-bold text-violet-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            AI Context &amp; Physics Interpreter
          </div>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-200 border border-violet-400/30">
            {plan.sourceMode === 'ai' ? 'Gemini AI' : 'Instant Physics Engine'}
          </span>
        </div>

        <textarea
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe any physical system, train/elevator frame, orbit, pendulum, or optical rig..."
          className="w-full rounded-lg bg-[#050912] border border-slate-700 focus:border-violet-400 px-2.5 py-2 text-xs text-slate-100 outline-none resize-y"
        />

        {/* Starter / Live Chips */}
        <div className="flex flex-wrap gap-1">
          {(liveSuggestions.length > 0 ? liveSuggestions : CONTEXT_PROMPT_SUGGESTIONS.slice(0, 4)).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                const txt = (s as any).prompt || (s as any).text || '';
                setPrompt(txt);
                handleAnalyzeLocal(txt);
              }}
              className="px-2 py-0.5 rounded-full bg-slate-900 hover:bg-violet-500/20 border border-slate-700 hover:border-violet-400/50 text-[10px] text-slate-300 flex items-center gap-1"
            >
              <Plus className="w-2.5 h-2.5 text-violet-400" />
              {s.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleAnalyzeLocal(prompt)}
            className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Analyze &amp; Split
          </button>
          <button
            type="button"
            disabled={aiBusy || !prompt.trim()}
            onClick={() => setConfirmAiOpen(true)}
            className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-45 text-white font-semibold flex items-center gap-1.5"
          >
            <Cpu className="w-3.5 h-3.5" />
            {aiBusy ? 'Interpreting...' : 'Interpret with AI'}
          </button>
        </div>

        {aiError && (
          <div className="p-2 rounded-lg bg-rose-500/15 border border-rose-400/30 text-[11px] text-rose-200">
            {aiError}
          </div>
        )}
      </div>

      {/* Explicit Confirmation Modal for Gemini Call */}
      {confirmAiOpen && (
        <div className="rounded-xl border border-amber-400/40 bg-amber-950/30 p-3 space-y-2">
          <div className="text-xs font-bold text-amber-200">
            Confirm AI Dynamic Interpretation
          </div>
          <p className="text-[11px] text-amber-100/80">
            This sends your scene description to the server Gemini model to synthesize 3D parts, motion equations, and moving reference frames.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRunAiConfirm}
              className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] flex items-center gap-1"
            >
              <Check className="w-3 h-3" /> Proceed with AI
            </button>
            <button
              type="button"
              onClick={() => setConfirmAiOpen(false)}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] flex items-center gap-1"
            >
              <X className="w-3 h-3" /> Cancel
            </button>
          </div>
        </div>
      )}

      {/* Missing / Extracted Parameters */}
      <div className="rounded-xl border border-slate-800 bg-[#080d1b] p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="font-bold text-slate-200">{plan.title}</div>
          {missingParams.length > 0 && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30">
              {missingParams.length} assumed default{missingParams.length > 1 ? 's' : ''}
            </span>
          )}
        </div>
        <p className="text-[11px] text-slate-400">{plan.summary}</p>

        <div className="space-y-2">
          {plan.params.map((p) => (
            <div key={p.key} className="p-2 rounded-lg bg-slate-900/70 border border-slate-800 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[11px]">
                  {p.label} {p.unit ? `(${p.unit})` : ''}
                </span>
                <input
                  type="number"
                  step={p.step}
                  min={p.min}
                  max={p.max}
                  value={p.value}
                  onChange={(e) => updateParamValue(p.key, Number(e.target.value) || 0)}
                  className="w-20 rounded bg-slate-950 border border-slate-700 px-2 py-0.5 text-right font-mono text-[11px]"
                />
              </div>
              {p.quickOptions && p.quickOptions.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {p.quickOptions.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => updateParamValue(p.key, opt)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                        Math.abs(p.value - opt) < 0.001
                          ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Equations & Derived Metrics */}
      {(plan.equations.length > 0 || plan.metrics.length > 0) && (
        <div className="rounded-xl border border-slate-800 bg-[#080d1b] p-3 space-y-2">
          <div className="font-bold text-cyan-300 text-[11px] uppercase tracking-wider">Equations &amp; Metrics</div>
          {plan.equations.map((eq, i) => (
            <div key={i} className="font-mono text-[11px] px-2 py-1 rounded bg-slate-950 border border-slate-800 text-cyan-200">
              {eq}
            </div>
          ))}
          <div className="grid grid-cols-2 gap-1.5">
            {plan.metrics.map((m, i) => (
              <div key={i} className="p-2 rounded bg-slate-900/80 border border-slate-800">
                <div className="text-[10px] text-slate-400">{m.label}</div>
                <div className="font-mono font-bold text-emerald-300">{m.value}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Observation Frame Selector */}
      {plan.observationFrames.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-[#080d1b] p-3 space-y-2">
          <div className="font-bold text-amber-300 text-[11px] uppercase tracking-wider">Observation Frames</div>
          {plan.observationFrames.map((of) => (
            <div
              key={of.id}
              className={`p-2 rounded-lg border flex items-center justify-between gap-2 ${
                of.selectedAsActive ? 'bg-amber-500/15 border-amber-400/50' : 'bg-slate-900/60 border-slate-800'
              }`}
            >
              <button
                type="button"
                onClick={() => selectObsFrame(of.id, of.mountCamera)}
                className="text-left min-w-0 flex-1"
              >
                <div className="font-semibold text-[11px] truncate">{of.name}</div>
                <div className="text-[10px] text-slate-400 truncate">{of.description}</div>
              </button>
              <button
                type="button"
                onClick={() => selectObsFrame(of.id, !of.mountCamera)}
                className={`px-2 py-1 rounded text-[10px] font-semibold flex items-center gap-1 border ${
                  of.mountCamera
                    ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                    : 'bg-slate-950 border-slate-700 text-slate-400'
                }`}
              >
                <Camera className="w-3 h-3" />
                {of.mountCamera ? 'Mounted' : 'Mount'}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Parts Checklist */}
      <div className="rounded-xl border border-slate-800 bg-[#080d1b] p-3 space-y-2">
        <div className="font-bold text-slate-200 text-[11px] uppercase tracking-wider">
          Decomposed 3D Parts ({plan.parts.filter((p) => p.enabled).length}/{plan.parts.length})
        </div>
        <div className="space-y-1.5">
          {plan.parts.map((pt) => (
            <button
              key={pt.id}
              type="button"
              onClick={() => togglePartEnabled(pt.id)}
              className="w-full text-left p-2 rounded-lg bg-slate-900/70 hover:bg-slate-900 border border-slate-800 flex items-start gap-2"
            >
              {pt.enabled ? (
                <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <Square className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: pt.color }} />
                  <span className="font-semibold text-[11px] truncate">{pt.name}</span>
                  <span className="text-[9.5px] font-mono text-slate-400 ml-auto">{pt.shapeKind}</span>
                </div>
                <div className="text-[10px] text-slate-400 truncate">{pt.scriptSummary}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {committedBanner && (
        <div className="p-2.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] font-semibold">
          {committedBanner}
        </div>
      )}

      <button
        type="button"
        onClick={handleCommit}
        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:brightness-110 text-white font-bold text-xs shadow-lg"
      >
        Build &amp; Animate Scene in 3D Viewport
      </button>
    </div>
  );
};
