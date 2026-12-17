import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Blocks, Compass, Pause, Play, Plus, RotateCcw, Send, Sparkles, Trash2 } from 'lucide-react';
import { astToString } from '../engine/ast';
import { analyzePhysicsStatementForFbd } from '../engine/fbdAnalyzer';
import { analyzePhysicalScene } from '../engine/physicalSceneAnalyzer';
import { compileProgramToSolver, parseQuestionToBlocks } from '../engine/questionBlocks';
import { solveSystem } from '../engine/solver';
import type { SavedSymbolPreferences, StoredFormula } from '../engine/types';
import { AiFallbackConsent, type AiSolvedPayload } from './AiFallbackConsent';
import { FbdCanvas } from './FbdCanvas';
import { PhysicalSceneCanvas } from './PhysicalSceneCanvas';
import { StepDerivation } from './StepDerivation';
import { VisualizationFrame } from './VisualizationFrame';

export type DiagramTemplateId =
  | 'vertical-throw'
  | 'free-fall'
  | 'projectile'
  | 'incline'
  | 'pulley'
  | 'charges'
  | 'circuit'
  | 'triangle'
  | 'understood-schematic';

interface DiagramParamEntry {
  id: string;
  symbol: string;
  label: string;
  value: string;
  unit: string;
  mode: 'value' | 'variable' | 'target';
}

interface DiagramTemplate {
  id: DiagramTemplateId;
  title: string;
  category: string;
  contexts: string[];
  question: string;
  defaultParams: Array<Omit<DiagramParamEntry, 'id'>>;
}

const DIAGRAM_TEMPLATES: DiagramTemplate[] = [
  {
    id: 'vertical-throw',
    title: 'Vertical Ball Throw',
    category: 'Physics',
    contexts: ['Kinematics'],
    question:
      'A ball is thrown vertically upwards with initial velocity 40 m/s. Take g = 9.8 m/s^2. Find maximum height, ascent time, and total flight time.',
    defaultParams: [
      { symbol: 'u', label: 'Initial speed u', value: '40', unit: 'm/s', mode: 'value' },
      { symbol: 'theta', label: 'Launch angle', value: '90', unit: 'deg', mode: 'value' },
      { symbol: 'g', label: 'Gravity g', value: '9.8', unit: 'm/s^2', mode: 'value' },
      { symbol: 'H_proj', label: 'Max height H', value: '', unit: 'm', mode: 'target' },
      { symbol: 't_asc', label: 'Time to apex', value: '', unit: 's', mode: 'target' },
      { symbol: 'T_proj', label: 'Total time T', value: '', unit: 's', mode: 'target' },
    ],
  },
  {
    id: 'free-fall',
    title: 'Free Fall / Drop',
    category: 'Physics',
    contexts: ['Kinematics'],
    question:
      'A stone is dropped from a height of 60 m with u = 0 m/s under g = 9.8 m/s^2. Find fall time t and impact speed v.',
    defaultParams: [
      { symbol: 'u', label: 'Initial velocity u', value: '0', unit: 'm/s', mode: 'value' },
      { symbol: 'a', label: 'Acceleration a = g', value: '9.8', unit: 'm/s^2', mode: 'value' },
      { symbol: 's', label: 'Drop height s', value: '60', unit: 'm', mode: 'value' },
      { symbol: 't', label: 'Fall time t', value: '', unit: 's', mode: 'target' },
      { symbol: 'v', label: 'Impact velocity v', value: '', unit: 'm/s', mode: 'target' },
    ],
  },
  {
    id: 'projectile',
    title: 'Projectile Launch',
    category: 'Physics',
    contexts: ['Projectile Motion'],
    question:
      'A projectile is fired at 25 m/s at an angle of 37 degrees above horizontal. Find horizontal range, maximum height, and time of flight.',
    defaultParams: [
      { symbol: 'u', label: 'Launch speed u', value: '25', unit: 'm/s', mode: 'value' },
      { symbol: 'theta', label: 'Launch angle θ', value: '37', unit: 'deg', mode: 'value' },
      { symbol: 'g', label: 'Gravity g', value: '9.8', unit: 'm/s^2', mode: 'value' },
      { symbol: 'R_proj', label: 'Range R', value: '', unit: 'm', mode: 'target' },
      { symbol: 'H_proj', label: 'Max height H', value: '', unit: 'm', mode: 'target' },
      { symbol: 'T_proj', label: 'Flight time T', value: '', unit: 's', mode: 'target' },
    ],
  },
  {
    id: 'incline',
    title: 'Block on Inclined Plane',
    category: 'Physics',
    contexts: ['Laws of Motion'],
    question:
      'A 5 kg block rests on a rough 30 degree incline with friction coefficient mu = 0.2. Find normal force, friction force, and acceleration down the slope.',
    defaultParams: [
      { symbol: 'm', label: 'Block mass m', value: '5', unit: 'kg', mode: 'value' },
      { symbol: 'theta', label: 'Incline angle θ', value: '30', unit: 'deg', mode: 'value' },
      { symbol: 'mu', label: 'Friction coeff μ', value: '0.2', unit: '', mode: 'value' },
      { symbol: 'g', label: 'Gravity g', value: '9.8', unit: 'm/s^2', mode: 'value' },
      { symbol: 'N_inc', label: 'Normal reaction N', value: '', unit: 'N', mode: 'target' },
      { symbol: 'f_inc', label: 'Friction force f', value: '', unit: 'N', mode: 'target' },
      { symbol: 'a_inc', label: 'Net accel down a', value: '', unit: 'm/s^2', mode: 'target' },
    ],
  },
  {
    id: 'pulley',
    title: 'Atwood Pulley System',
    category: 'Physics',
    contexts: ['Laws of Motion'],
    question:
      'Two masses m1 = 3 kg and m2 = 5 kg hang over a light frictionless pulley. Find the acceleration of the system and string tension.',
    defaultParams: [
      { symbol: 'm1', label: 'Left mass m1', value: '3', unit: 'kg', mode: 'value' },
      { symbol: 'm2', label: 'Right mass m2', value: '5', unit: 'kg', mode: 'value' },
      { symbol: 'g', label: 'Gravity g', value: '9.8', unit: 'm/s^2', mode: 'value' },
      { symbol: 'a_atw', label: 'System accel a', value: '', unit: 'm/s^2', mode: 'target' },
      { symbol: 'T_atw', label: 'Rope tension T', value: '', unit: 'N', mode: 'target' },
    ],
  },
  {
    id: 'charges',
    title: 'Two Point Charges',
    category: 'Physics',
    contexts: ['Electrostatics'],
    question:
      'Two charges q1 = q and q2 = 2q are separated by distance r. Find the electrostatic force F between them.',
    defaultParams: [
      { symbol: 'q1', label: 'Charge 1', value: 'q', unit: 'C', mode: 'variable' },
      { symbol: 'q2', label: 'Charge 2', value: '2*q', unit: 'C', mode: 'variable' },
      { symbol: 'r', label: 'Separation r', value: 'r', unit: 'm', mode: 'variable' },
      { symbol: 'k_e', label: 'Coulomb const', value: 'k_e', unit: 'N*m^2/C^2', mode: 'variable' },
      { symbol: 'F', label: 'Electrostatic force F', value: '', unit: 'N', mode: 'target' },
    ],
  },
  {
    id: 'circuit',
    title: 'Series DC Circuit',
    category: 'Physics',
    contexts: ['Current Electricity'],
    question: 'A 12 V battery drives a 4 ohm resistor. Find circuit current I and power dissipated P.',
    defaultParams: [
      { symbol: 'V', label: 'Source voltage V', value: '12', unit: 'V', mode: 'value' },
      { symbol: 'R', label: 'Resistance R', value: '4', unit: 'ohm', mode: 'value' },
      { symbol: 'I', label: 'Current I', value: '', unit: 'A', mode: 'target' },
      { symbol: 'P', label: 'Power P', value: '', unit: 'W', mode: 'target' },
    ],
  },
  {
    id: 'triangle',
    title: 'Triangle & Trigonometry',
    category: 'Math',
    contexts: ['Trigonometry'],
    question:
      'In triangle ABC, side a = 6, side b = 8, included angle C = 60 degrees, and angle theta = 30 degrees. Find third side c, area Delta, sin(2*theta), and cos(2*theta).',
    defaultParams: [
      { symbol: 'a_side', label: 'Side a', value: '6', unit: '', mode: 'value' },
      { symbol: 'b_side', label: 'Side b', value: '8', unit: '', mode: 'value' },
      { symbol: 'C_ang', label: 'Included angle C', value: '60', unit: 'deg', mode: 'value' },
      { symbol: 'theta_tr', label: 'Angle θ', value: '30', unit: 'deg', mode: 'value' },
      { symbol: 'c_side', label: 'Side c', value: '', unit: '', mode: 'target' },
      { symbol: 'Delta_tri', label: 'Triangle Area Δ', value: '', unit: '', mode: 'target' },
      { symbol: 'sin_2t', label: 'sin(2θ)', value: '', unit: '', mode: 'target' },
      { symbol: 'cos_2t', label: 'cos(2θ)', value: '', unit: '', mode: 'target' },
    ],
  },
  {
    id: 'understood-schematic',
    title: 'Understood Question Condition',
    category: 'Physics',
    contexts: ['Ray Optics'],
    question:
      'An object is placed 30 cm in front of a convex lens of focal length 15 cm. Find the image distance and magnification.',
    defaultParams: [
      { symbol: 'u_obj', label: 'Object distance u', value: '-0.3', unit: 'm', mode: 'value' },
      { symbol: 'f_lens', label: 'Focal length f', value: '0.15', unit: 'm', mode: 'value' },
      { symbol: 'v_img', label: 'Image distance v', value: '', unit: 'm', mode: 'target' },
    ],
  },
];

const PHYSICAL_CONDITION_PRESETS = [
  { label: 'Car Accelerating', question: 'A car starts from rest with uniform acceleration 3 m/s^2 for 6 s. Find final velocity and displacement.' },
  { label: 'Braking Train', question: 'A train moving at 25 m/s applies brakes and retards uniformly at 2 m/s^2 until it stops. Find stopping distance and time.' },
  { label: 'Convex Lens Ray', question: 'An object is placed 30 cm in front of a convex lens of focal length 15 cm. Find image position.' },
  { label: 'Spring-Mass SHM', question: 'A block of mass 2 kg attached to a spring of force constant k = 50 N/m oscillates with amplitude 0.2 m. Find angular frequency omega and time period T.' },
  { label: 'Satellite Orbit', question: 'A satellite of mass 500 kg orbits Earth at radius 7000 km. Find orbital velocity.' },
  { label: 'Gas in Piston', question: '2 moles of an ideal monatomic gas at 300 K expand isothermally in a piston-cylinder from 2 L to 6 L. Find work done.' },
];

const FBD_QUICK_PRESETS = [
  { label: 'Angled Pull (Rough Floor)', question: 'A 10 kg block on a rough horizontal floor (mu = 0.25) is pulled by a force of 60 N at 30 deg above the horizontal. Take g = 10 m/s^2. Find normal reaction, friction force, and acceleration.' },
  { label: 'Connected Blocks', question: 'Two blocks of masses m1 = 4 kg and m2 = 6 kg connected by a light string are pulled on a rough surface (mu = 0.2) by a horizontal force F = 40 N. Take g = 10 m/s^2. Find acceleration and string tension.' },
  { label: 'Two-Rope Equilibrium', question: 'A 12 kg lamp hangs in equilibrium supported by two ceiling ropes angled at 30 deg and 60 deg with the horizontal. Take g = 10 m/s^2. Find tensions T1 and T2.' },
  { label: 'Elevator Apparent Weight', question: 'A 60 kg person stands on a weighing scale inside an elevator accelerating upwards at 2 m/s^2. Take g = 9.8 m/s^2. Find apparent weight.' },
  { label: 'Banked Road Curve', question: 'A 1200 kg car rounds a banked circular curve inclined at 37 deg. Take g = 10 m/s^2. Find normal reaction and design speed.' },
];

function detectSceneFromQuestion(q: string): DiagramTemplateId {
  const s = q.toLowerCase();
  if (/pulley|atwood|hanging mass/.test(s)) return 'pulley';
  if (/incline|ramp|wedge|slope/.test(s)) return 'incline';
  if (/dropped|free fall/.test(s)) return 'free-fall';
  if (/thrown vertically|vertical/.test(s)) return 'vertical-throw';
  if (/projectile|range|trajectory/.test(s)) return 'projectile';
  if (/charge|coulomb|electrostatic/.test(s)) return 'charges';
  if (/circuit|resistor|battery|ohm|current|voltage/.test(s)) return 'circuit';
  if (/triangle|sine|cosine|trigonometry/.test(s)) return 'triangle';
  return 'understood-schematic';
}

interface DiagramSolverProps {
  formulas: StoredFormula[];
  symbolPrefs: SavedSymbolPreferences;
  routedQuestion?: string;
  onOpenInMainSolver: (payload: {
    question?: string;
    inputs: string;
    outputs: string;
    contexts: string[];
    useG10?: boolean;
  }) => void;
  onEditInBlocks?: (question: string) => void;
}

export const DiagramSolver: React.FC<DiagramSolverProps> = ({
  formulas,
  symbolPrefs,
  routedQuestion,
  onOpenInMainSolver,
  onEditInBlocks,
}) => {
  const [templateId, setTemplateId] = useState<DiagramTemplateId>('projectile');
  const [questionText, setQuestionText] = useState(DIAGRAM_TEMPLATES[2].question);
  const [params, setParams] = useState<DiagramParamEntry[]>(() =>
    DIAGRAM_TEMPLATES[2].defaultParams.map((p, i) => ({ ...p, id: `p-${i}` }))
  );
  const [contexts, setContexts] = useState<string[]>(DIAGRAM_TEMPLATES[2].contexts);
  const [viewMode, setViewMode] = useState<'scene' | 'fbd' | 'both'>('scene');
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [simProgress, setSimProgress] = useState(0.55);
  const [playing, setPlaying] = useState(false);

  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number>(0);

  useEffect(() => {
    if (!playing) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    const tick = (ts: number) => {
      if (!lastTsRef.current) lastTsRef.current = ts;
      const dt = (ts - lastTsRef.current) / 1000;
      lastTsRef.current = ts;
      setSimProgress((p) => (p + dt * 0.35) % 1);
      rafRef.current = requestAnimationFrame(tick);
    };
    lastTsRef.current = 0;
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing]);

  const hydrateFromQuestion = (qText: string, forceFbd = false) => {
    setQuestionText(qText);
    const tpl = detectSceneFromQuestion(qText);
    setTemplateId(tpl);
    const prog = parseQuestionToBlocks(qText);
    const comp = compileProgramToSolver(prog);

    const nextParams: DiagramParamEntry[] = [];
    prog.blocks.forEach((b, idx) => {
      if (b.category === 'output') {
        nextParams.push({
          id: `b-${idx}`,
          symbol: b.symbol,
          label: b.label,
          value: '',
          unit: b.unit || '',
          mode: 'target',
        });
      } else {
        nextParams.push({
          id: `b-${idx}`,
          symbol: b.symbol,
          label: b.label,
          value: b.valueExpr || (b.valueMode === 'variable' ? b.symbol : ''),
          unit: b.unit || '',
          mode: b.valueMode === 'variable' ? 'variable' : 'value',
        });
      }
    });

    if (nextParams.length > 0) {
      setParams(nextParams);
    }
    if (comp.contexts.length > 0) {
      setContexts(comp.contexts);
    }
    setSimProgress(0.55);
    if (forceFbd) setViewMode('fbd');
  };

  useEffect(() => {
    if (routedQuestion && routedQuestion.trim()) {
      hydrateFromQuestion(routedQuestion.trim());
    }
  }, [routedQuestion]);

  const loadTemplate = (t: DiagramTemplate) => {
    setTemplateId(t.id);
    setQuestionText(t.question);
    setParams(t.defaultParams.map((p, i) => ({ ...p, id: `${t.id}-${i}` })));
    setContexts(t.contexts);
    setViewMode(t.id === 'incline' || t.id === 'pulley' ? 'both' : 'scene');
    setSimProgress(0.55);
  };

  const applyGravityChoice = (mode: '9.8' | '10' | 'symbolic') => {
    setParams((prev) => {
      const idx = prev.findIndex((p) => p.symbol === 'g');
      if (idx === -1) {
        return [
          ...prev,
          {
            id: `g-${Date.now()}`,
            symbol: 'g',
            label: 'Gravity g',
            value: mode === 'symbolic' ? 'g' : mode,
            unit: 'm/s^2',
            mode: mode === 'symbolic' ? 'variable' : 'value',
          },
        ];
      }
      return prev.map((p, i) =>
        i === idx
          ? { ...p, value: mode === 'symbolic' ? 'g' : mode, mode: mode === 'symbolic' ? 'variable' : 'value' }
          : p
      );
    });
  };

  const compiledQuery = useMemo(() => {
    const inputs = params
      .filter((p) => p.mode !== 'target' && p.symbol.trim())
      .map((p) => {
        const val = p.mode === 'variable' ? p.value.trim() || p.symbol : p.value.trim() || '0';
        return `${p.symbol}=${val}${p.unit ? ` ${p.unit}` : ''}`;
      })
      .join(', ');
    const outputs = params
      .filter((p) => p.mode === 'target' && p.symbol.trim())
      .map((p) => (p.unit ? `[${p.symbol} in ${p.unit}]` : p.symbol))
      .join(', ');
    return { inputs, outputs: outputs || 'v, s, F' };
  }, [params]);

  const fbdAnalysis = useMemo(() => {
    const hasFbdCue =
      templateId === 'incline' ||
      templateId === 'pulley' ||
      viewMode !== 'scene' ||
      /force|pull|push|incline|pulley|tension|normal|friction|elevator|banked|rope/.test(
        questionText.toLowerCase()
      );
    if (!hasFbdCue) return null;
    return analyzePhysicsStatementForFbd(questionText);
  }, [questionText, templateId, viewMode]);

  const physicalScene = useMemo(
    () => analyzePhysicalScene(questionText, params, contexts, fbdAnalysis),
    [questionText, params, contexts, fbdAnalysis]
  );

  const solveResult = useMemo(() => {
    try {
      return solveSystem(
        compiledQuery.inputs,
        compiledQuery.outputs,
        formulas,
        contexts,
        true,
        symbolPrefs
      );
    } catch {
      return null;
    }
  }, [compiledQuery, formulas, contexts, symbolPrefs]);

  const missingTargets = useMemo(() => {
    if (!solveResult) return params.filter((p) => p.mode === 'target').map((p) => p.symbol);
    return solveResult.items
      .filter((i) => i.valueText === 'Unknown')
      .map((i) => i.symbol);
  }, [solveResult, params]);

  const handleApplyAiResult = (ai: AiSolvedPayload) => {
    const next: DiagramParamEntry[] = [
      ...ai.extractedInputs.map((inp, idx) => ({
        id: `ai-in-${idx}`,
        symbol: inp.symbol,
        label: inp.label,
        value: inp.value,
        unit: inp.unit,
        mode: (inp.isSymbolic ? 'variable' : 'value') as 'variable' | 'value',
      })),
      ...ai.extractedOutputs.map((out, idx) => ({
        id: `ai-out-${idx}`,
        symbol: out.symbol,
        label: out.label,
        value: '',
        unit: '',
        mode: 'target' as const,
      })),
    ];
    if (next.length > 0) setParams(next);
    if (ai.suggestedContexts.length > 0) setContexts(ai.suggestedContexts);
  };

  return (
    <div className="space-y-5">
      {/* Top Bar: Presets & Question Input */}
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-100">Interactive Diagram &amp; FBD Studio</h3>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => applyGravityChoice('9.8')}
              className="px-2 py-1 rounded border border-slate-700 bg-[#090D16] text-slate-300 hover:border-cyan-500/40"
            >
              g = 9.8 m/s²
            </button>
            <button
              type="button"
              onClick={() => applyGravityChoice('10')}
              className="px-2 py-1 rounded border border-slate-700 bg-[#090D16] text-slate-300 hover:border-cyan-500/40"
            >
              10 m/s² (JEE)
            </button>
            <button
              type="button"
              onClick={() => applyGravityChoice('symbolic')}
              className="px-2 py-1 rounded border border-slate-700 bg-[#090D16] text-purple-300 hover:border-purple-500/40"
            >
              Symbolic g
            </button>
            {onEditInBlocks && (
              <button
                type="button"
                onClick={() => onEditInBlocks(questionText)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-purple-500/40 bg-purple-500/10 text-purple-200 hover:bg-purple-500/20"
              >
                <Blocks className="w-3.5 h-3.5" /> Edit as Scratch Blocks
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                onOpenInMainSolver({
                  question: questionText,
                  inputs: compiledQuery.inputs,
                  outputs: compiledQuery.outputs,
                  contexts,
                })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-cyan-500/50 bg-cyan-500/20 text-cyan-200 font-semibold hover:bg-cyan-500/30"
            >
              <Send className="w-3.5 h-3.5" /> Open in Full Solver
            </button>
          </div>
        </div>

        {/* Classic Templates Strip */}
        <div className="flex flex-wrap gap-1.5 text-xs">
          {DIAGRAM_TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => loadTemplate(t)}
              className={`px-2.5 py-1 rounded border ${
                templateId === t.id
                  ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200 font-medium'
                  : 'border-slate-800 bg-[#090D16] text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.title}
            </button>
          ))}
        </div>

        {/* Physical Condition & FBD Quick Presets */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1 bg-[#090D16] border border-slate-800 rounded p-2">
            <span className="text-slate-400 font-semibold mr-1">Scenes:</span>
            {PHYSICAL_CONDITION_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  hydrateFromQuestion(p.question, false);
                  setViewMode('scene');
                }}
                className="px-2 py-0.5 rounded bg-slate-800/80 hover:bg-slate-700 text-cyan-200"
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1 bg-[#090D16] border border-slate-800 rounded p-2">
            <span className="text-slate-400 font-semibold mr-1">FBDs:</span>
            {FBD_QUICK_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => hydrateFromQuestion(p.question, true)}
                className="px-2 py-0.5 rounded bg-slate-800/80 hover:bg-slate-700 text-emerald-200"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            placeholder="Describe any physics/math situation to draw..."
            className="flex-1 min-w-[240px] rounded-md border border-slate-700 bg-[#090D16] px-3 py-2 text-xs text-slate-100"
          />
          <button
            type="button"
            onClick={() => hydrateFromQuestion(questionText)}
            className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500/20 border border-cyan-500/50 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30"
          >
            <Sparkles className="w-3.5 h-3.5" /> Understand &amp; Draw Diagram
          </button>
        </div>
      </div>

      {/* Mode Switch + Playback */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0D1320] px-3.5 py-2 text-xs">
        <div className="flex items-center gap-1.5">
          {(['scene', 'fbd', 'both'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              className={`px-2.5 py-1 rounded border font-medium ${
                viewMode === m
                  ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-[#090D16] text-slate-400'
              }`}
            >
              {m === 'scene' ? 'Physical Scene' : m === 'fbd' ? 'Free Body Diagram' : 'Split Both'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPlaying((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-700 bg-[#090D16] text-cyan-300"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setSimProgress(0);
            }}
            className="p-1 rounded border border-slate-700 bg-[#090D16] text-slate-300"
            title="Reset animation"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(simProgress * 100)}
            onChange={(e) => {
              setPlaying(false);
              setSimProgress(Number(e.target.value) / 100);
            }}
            className="w-28 accent-cyan-400"
          />
          <span className="font-mono text-[11px] text-slate-400 w-9 text-right">
            {Math.round(simProgress * 100)}%
          </span>
        </div>
      </div>

      {/* Main Grid: 7 Cols Canvas / 5 Cols Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-4">
          {templateId === 'projectile' && viewMode === 'scene' ? (
            <VisualizationFrame title="Projectile Launch Schematic" subtitle={questionText}>
              <svg viewBox="0 0 600 320" className="w-full h-auto max-h-[360px]">
                <line x1="40" y1="270" x2="560" y2="270" stroke="#475569" strokeWidth="2" />
                <path
                  d="M 70 270 Q 300 40 530 270"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                />
                {(() => {
                  const t = simProgress;
                  const bx = (1 - t) * (1 - t) * 70 + 2 * (1 - t) * t * 300 + t * t * 530;
                  const by = (1 - t) * (1 - t) * 270 + 2 * (1 - t) * t * 40 + t * t * 270;
                  return <circle cx={bx} cy={by} r="10" fill="#22d3ee" stroke="#f8fafc" strokeWidth="2" />;
                })()}
                <line x1="300" y1="155" x2="300" y2="270" stroke="#34d399" strokeDasharray="4 4" />
                <text x="308" y="215" fill="#34d399" fontSize="11" fontFamily="monospace">
                  H = u²sin²θ / 2g
                </text>
                <text x="300" y="292" textAnchor="middle" fill="#fbbf24" fontSize="11" fontFamily="monospace">
                  Range R
                </text>
              </svg>
            </VisualizationFrame>
          ) : (
            <>
              {(viewMode === 'scene' || viewMode === 'both') && (
                <PhysicalSceneCanvas
                  scene={physicalScene}
                  simProgress={simProgress}
                  selectedSymbol={selectedSymbol}
                  onSelectSymbol={(sym) => setSelectedSymbol(sym)}
                />
              )}
              {(viewMode === 'fbd' || viewMode === 'both') && (
                <FbdCanvas fbd={fbdAnalysis || analyzePhysicsStatementForFbd(questionText)} />
              )}
            </>
          )}
        </div>

        {/* Right 5 Cols Inspector */}
        <div className="lg:col-span-5 rounded-lg border border-slate-800 bg-[#111827] p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-100">Diagram Parameter Inspector</span>
            <button
              type="button"
              onClick={() =>
                setParams((prev) => [
                  ...prev,
                  { id: `p-${Date.now()}`, symbol: 'x', label: 'Custom', value: '1', unit: '', mode: 'value' },
                ])
              }
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-700 bg-[#090D16] text-cyan-300"
            >
              <Plus className="w-3.5 h-3.5" /> Add Param
            </button>
          </div>

          <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
            {params.map((p) => {
              const isSel = selectedSymbol === p.symbol;
              return (
                <div
                  key={p.id}
                  onClick={() => setSelectedSymbol(p.symbol)}
                  className={`rounded-md border p-2.5 space-y-2 ${
                    isSel
                      ? 'border-purple-400 bg-purple-500/10'
                      : 'border-slate-800 bg-[#090D16]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-300 font-medium truncate">{p.label}</span>
                    <div className="inline-flex rounded border border-slate-700 overflow-hidden shrink-0">
                      {(['value', 'variable', 'target'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() =>
                            setParams((prev) =>
                              prev.map((x) => (x.id === p.id ? { ...x, mode: m } : x))
                            )
                          }
                          className={`px-2 py-0.5 text-[10px] font-semibold ${
                            p.mode === m
                              ? m === 'target'
                                ? 'bg-emerald-500/25 text-emerald-200'
                                : m === 'variable'
                                  ? 'bg-purple-500/25 text-purple-200'
                                  : 'bg-cyan-500/25 text-cyan-200'
                              : 'text-slate-400'
                          }`}
                        >
                          {m === 'value' ? 'Value' : m === 'variable' ? 'Var' : 'Solve ?'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-12 gap-1.5 items-center">
                    <input
                      type="text"
                      value={p.symbol}
                      onChange={(e) =>
                        setParams((prev) =>
                          prev.map((x) => (x.id === p.id ? { ...x, symbol: e.target.value } : x))
                        )
                      }
                      className="col-span-3 rounded border border-slate-700 bg-[#0D1320] px-2 py-1 font-mono text-cyan-300"
                    />
                    <input
                      type="text"
                      disabled={p.mode === 'target'}
                      value={p.mode === 'target' ? '?' : p.value}
                      onChange={(e) =>
                        setParams((prev) =>
                          prev.map((x) => (x.id === p.id ? { ...x, value: e.target.value } : x))
                        )
                      }
                      placeholder={p.mode === 'variable' ? 'symbolic' : 'value'}
                      className="col-span-5 rounded border border-slate-700 bg-[#0D1320] px-2 py-1 font-mono text-slate-100 disabled:opacity-50"
                    />
                    <input
                      type="text"
                      value={p.unit}
                      onChange={(e) =>
                        setParams((prev) =>
                          prev.map((x) => (x.id === p.id ? { ...x, unit: e.target.value } : x))
                        )
                      }
                      placeholder="unit"
                      className="col-span-3 rounded border border-slate-700 bg-[#0D1320] px-2 py-1 font-mono text-slate-300"
                    />
                    <button
                      type="button"
                      onClick={() => setParams((prev) => prev.filter((x) => x.id !== p.id))}
                      className="col-span-1 text-slate-500 hover:text-rose-400 flex justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded border border-slate-800 bg-[#090D16] p-2.5 text-[11px] font-mono space-y-1">
            <div className="text-slate-400">
              Inputs: <span className="text-slate-200">{compiledQuery.inputs || '—'}</span>
            </div>
            <div className="text-slate-400">
              Targets: <span className="text-cyan-300">{compiledQuery.outputs}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Solved Results */}
      {solveResult && solveResult.items.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {solveResult.items.map((item) => (
            <div
              key={item.symbol}
              className="rounded-lg border border-slate-800 bg-[#111827] p-3 space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-cyan-300">{item.symbol}</span>
                <span className="text-[11px] text-slate-500">{item.context}</span>
              </div>
              <div className="text-base font-bold font-mono text-slate-100">{item.valueText}</div>
              {item.expression && (
                <div className="text-[11px] font-mono text-purple-300">
                  {astToString(solveResult.funcs[item.symbol] || { type: 'sym', name: item.expression })}
                </div>
              )}
              <div className="text-[11px] text-slate-400">{item.meaning}</div>
            </div>
          ))}
        </div>
      )}

      <AiFallbackConsent
        question={questionText}
        inputParams={compiledQuery.inputs}
        outputParams={compiledQuery.outputs}
        missingSymbols={missingTargets}
        needsFallback={missingTargets.length > 0}
        onApplyAiResult={handleApplyAiResult}
      />

      {solveResult && solveResult.steps.length > 0 && (
        <StepDerivation steps={solveResult.steps} title="Diagram Solution Steps" />
      )}
    </div>
  );
};
