import React, { useMemo, useState } from 'react';
import { CheckCircle2, HelpCircle, Layers, Play, RefreshCw, Sparkles, XCircle } from 'lucide-react';
import type { Subject } from '../engine/types';

interface StepStage {
  stepNo: number;
  prompt: string;
  concept: string;
  formulaHint: string;
  expectedValue: number;
  unit: string;
  tolerancePct: number;
}

interface GeneratedMultiStepProblem {
  id: string;
  subject: Subject;
  chapter: string;
  title: string;
  difficulty: 'JEE Advanced' | 'Olympiad Grade';
  statement: string;
  solverInputs: string;
  solverOutputs: string;
  solverContexts: string[];
  stages: StepStage[];
}

function rSeed(seed: number, min: number, max: number, step = 1): number {
  const frac = Math.abs(Math.sin(seed * 12.9898 + 78.233) * 43758.5453) % 1;
  const raw = min + frac * (max - min);
  return Math.round(raw / step) * step;
}

function buildMultiStepProblem(
  subject: Subject,
  chapter: string,
  stepsCount: number,
  variantIdx: number
): GeneratedMultiStepProblem {
  const nSteps = Math.max(2, Math.min(8, stepsCount));
  const seed = variantIdx * 37 + chapter.length * 13 + nSteps * 7;

  if (subject === 'Physics') {
    if (chapter === 'Electrostatics & Capacitance') {
      const C1 = rSeed(seed + 1, 2, 12, 2); // uF
      const C2 = rSeed(seed + 2, 3, 15, 3);
      const V0 = rSeed(seed + 3, 12, 60, 6);
      const Ceq = (C1 * C2) / (C1 + C2);
      const qTotal = Ceq * V0; // uC
      const V1 = qTotal / C1;
      const V2 = qTotal / C2;
      const uSeries = 0.5 * Ceq * V0 * V0; // uJ
      const Vcommon = (2 * qTotal) / (C1 + C2);
      const uFinal = 0.5 * (C1 + C2) * Vcommon * Vcommon;
      const heatLoss = Math.max(0, uSeries - uFinal);

      const allStages: StepStage[] = [
        {
          stepNo: 1,
          prompt: `Find the equivalent capacitance C_eq of C₁ = ${C1} μF and C₂ = ${C2} μF connected in series.`,
          concept: 'Series Capacitor Combination',
          formulaHint: 'C_eq = (C₁ · C₂) / (C₁ + C₂)',
          expectedValue: Ceq,
          unit: 'μF',
          tolerancePct: 2,
        },
        {
          stepNo: 2,
          prompt: `Compute total charge Q drawn from the ${V0} V battery across the series pair.`,
          concept: 'Charge Conservation in Series',
          formulaHint: 'Q = C_eq · V₀',
          expectedValue: qTotal,
          unit: 'μC',
          tolerancePct: 2,
        },
        {
          stepNo: 3,
          prompt: `Determine potential difference V₁ across capacitor C₁.`,
          concept: 'Voltage Division',
          formulaHint: 'V₁ = Q / C₁',
          expectedValue: V1,
          unit: 'V',
          tolerancePct: 2,
        },
        {
          stepNo: 4,
          prompt: `Find initial electrostatic energy U_i stored in the charged series pair.`,
          concept: 'Capacitor Energy Storage',
          formulaHint: 'U_i = ½ · C_eq · V₀²',
          expectedValue: uSeries,
          unit: 'μJ',
          tolerancePct: 2,
        },
        {
          stepNo: 5,
          prompt: `Battery is disconnected and capacitors are reconnected in parallel (+ to +). Find common potential V_c.`,
          concept: 'Charge Redistribution on Parallel Reconnection',
          formulaHint: 'V_c = (Q₁ + Q₂) / (C₁ + C₂)',
          expectedValue: Vcommon,
          unit: 'V',
          tolerancePct: 2,
        },
        {
          stepNo: 6,
          prompt: `Calculate final stored energy U_f after equilibrium is reached.`,
          concept: 'Parallel System Energy',
          formulaHint: 'U_f = ½ · (C₁ + C₂) · V_c²',
          expectedValue: uFinal,
          unit: 'μJ',
          tolerancePct: 2,
        },
        {
          stepNo: 7,
          prompt: `Compute the thermal energy ΔH dissipated in the connecting wires during switching.`,
          concept: 'Energy Dissipation Balance',
          formulaHint: 'ΔH = U_i − U_f',
          expectedValue: heatLoss,
          unit: 'μJ',
          tolerancePct: 3,
        },
        {
          stepNo: 8,
          prompt: `Find remaining voltage V₂ across C₂ before reconnection for verification.`,
          concept: 'Kirchhoff Loop Check',
          formulaHint: 'V₂ = V₀ − V₁',
          expectedValue: V2,
          unit: 'V',
          tolerancePct: 2,
        },
      ];

      return {
        id: `phy-cap-${seed}`,
        subject,
        chapter,
        title: `Coupled Series-to-Parallel Capacitor Energy Redistribution (${nSteps} Stages)`,
        difficulty: nSteps >= 6 ? 'Olympiad Grade' : 'JEE Advanced',
        statement: `Two capacitors C₁ = ${C1} μF and C₂ = ${C2} μF are connected in series across a V₀ = ${V0} V battery until steady state. The battery is then disconnected, and both capacitors are isolated and reconnected in parallel (+ to +). Execute all ${nSteps} intermediate stages accurately.`,
        solverInputs: `C1=${C1}e-6, C2=${C2}e-6, V=${V0}`,
        solverOutputs: 'Q, U',
        solverContexts: ['Electrostatics', 'Capacitors'],
        stages: allStages.slice(0, nSteps),
      };
    }

    // Default Challenging Physics: Coupled Kinematics + Incline Work-Energy + Spring Compression
    const m = rSeed(seed + 1, 2, 8, 1);
    const theta = rSeed(seed + 2, 30, 37, 7);
    const mu = Number((0.15 + (seed % 3) * 0.05).toFixed(2));
    const d = rSeed(seed + 4, 4, 10, 1);
    const k = rSeed(seed + 5, 200, 800, 100);
    const g = 10;
    const rad = (theta * Math.PI) / 180;
    const N = m * g * Math.cos(rad);
    const fK = mu * N;
    const aNet = (m * g * Math.sin(rad) - fK) / m;
    const vSq = Math.max(0.5, 2 * aNet * d);
    const vImpact = Math.sqrt(vSq);
    const keImpact = 0.5 * m * vSq;
    const xComp = Math.sqrt((2 * keImpact) / k);
    const maxFspring = k * xComp;
    const timeDown = vImpact / Math.max(0.1, aNet);
    const workFric = fK * d;

    const stages: StepStage[] = [
      {
        stepNo: 1,
        prompt: `Compute Normal Reaction N exerted by the rough ${theta}° incline on the ${m} kg block (g = 10 m/s²).`,
        concept: 'Normal Equilibrium ⊥ Incline',
        formulaHint: 'N = m·g·cosθ',
        expectedValue: N,
        unit: 'N',
        tolerancePct: 2,
      },
      {
        stepNo: 2,
        prompt: `Find the kinetic friction force f_k opposing the downward slide (μ = ${mu}).`,
        concept: 'Coulomb Kinetic Friction',
        formulaHint: 'f_k = μ · N',
        expectedValue: fK,
        unit: 'N',
        tolerancePct: 2,
      },
      {
        stepNo: 3,
        prompt: `Calculate net downslope acceleration a_net along the incline.`,
        concept: "Newton's 2nd Law on Incline",
        formulaHint: 'a_net = g·sinθ − f_k / m',
        expectedValue: aNet,
        unit: 'm/s²',
        tolerancePct: 2,
      },
      {
        stepNo: 4,
        prompt: `Block slides d = ${d} m from rest before hitting a bottom buffer spring. Find impact speed v.`,
        concept: 'Accelerated Motion',
        formulaHint: 'v = √(2 · a_net · d)',
        expectedValue: vImpact,
        unit: 'm/s',
        tolerancePct: 2,
      },
      {
        stepNo: 5,
        prompt: `Determine kinetic energy K_i just before touching the spring.`,
        concept: 'Translational Kinetic Energy',
        formulaHint: 'K_i = ½ · m · v²',
        expectedValue: keImpact,
        unit: 'J',
        tolerancePct: 2,
      },
      {
        stepNo: 6,
        prompt: `Assuming spring (k = ${k} N/m) absorbs K_i locally at the flat base, find maximum spring compression x_m.`,
        concept: 'Work-Energy Spring Conservation',
        formulaHint: 'x_m = √(2·K_i / k)',
        expectedValue: xComp,
        unit: 'm',
        tolerancePct: 3,
      },
      {
        stepNo: 7,
        prompt: `Compute peak restoring force F_spring at maximum compression.`,
        concept: "Hooke's Law",
        formulaHint: 'F_max = k · x_m',
        expectedValue: maxFspring,
        unit: 'N',
        tolerancePct: 3,
      },
      {
        stepNo: 8,
        prompt: `Calculate total thermal energy lost to friction during the ${d} m descent.`,
        concept: 'Non-Conservative Work',
        formulaHint: 'W_f = f_k · d',
        expectedValue: workFric,
        unit: 'J',
        tolerancePct: 2,
      },
    ];
    void timeDown;

    return {
      id: `phy-mech-${seed}`,
      subject,
      chapter,
      title: `Non-Ideal Rough Incline → Spring Impact Chain (${nSteps} Stages)`,
      difficulty: nSteps >= 6 ? 'Olympiad Grade' : 'JEE Advanced',
      statement: `A block of mass m = ${m} kg is released from rest on a rough incline angled at θ = ${theta}° (μ = ${mu}, g = 10 m/s²). After sliding d = ${d} m down the slope, it enters a frictionless horizontal buffer containing a spring of stiffness k = ${k} N/m. Solve each coupled stage sequentially.`,
      solverInputs: `m=${m}, theta=${theta} deg, mu=${mu}, g=10, s=${d}`,
      solverOutputs: 'N_inc, f_inc, a_inc, v',
      solverContexts: ['Laws of Motion', 'Kinematics', 'Work Energy Power'],
      stages: stages.slice(0, nSteps),
    };
  }

  if (subject === 'Chemistry') {
    const Ka = Number(((1.2 + (seed % 5) * 0.4) * 1e-5).toExponential(1));
    const C = Number((0.02 + (seed % 4) * 0.02).toFixed(2));
    const vMl = rSeed(seed + 2, 100, 500, 100);
    const nAcid = C * (vMl / 1000);
    const hConc = (-Ka + Math.sqrt(Ka * Ka + 4 * Ka * C)) / 2;
    const alphaPct = (hConc / C) * 100;
    const pH0 = -Math.log10(hConc);
    const baseMoles = nAcid * 0.5;
    const bufferPh = -Math.log10(Ka); // half equivalence!
    const eCellShift = 0.0591 * (7 - bufferPh);
    const deltaG = -96500 * eCellShift / 1000;

    const stages: StepStage[] = [
      {
        stepNo: 1,
        prompt: `Calculate total millimoles of monoprotic weak acid HA (C = ${C} M, V = ${vMl} mL).`,
        concept: 'Molarity Stoichiometry',
        formulaHint: 'mmol = C · V(mL)',
        expectedValue: nAcid * 1000,
        unit: 'mmol',
        tolerancePct: 2,
      },
      {
        stepNo: 2,
        prompt: `Solve exact quadratic equilibrium [H⁺] for HA with Ka = ${Ka.toExponential(1)}.`,
        concept: 'Weak Acid Quadratic Dissociation',
        formulaHint: '[H⁺]² + Ka[H⁺] − Ka·C = 0',
        expectedValue: hConc,
        unit: 'M',
        tolerancePct: 3,
      },
      {
        stepNo: 3,
        prompt: `Determine percentage degree of ionization α (%).`,
        concept: 'Ostwald Dilution Law',
        formulaHint: 'α% = ([H⁺]/C) × 100',
        expectedValue: alphaPct,
        unit: '%',
        tolerancePct: 3,
      },
      {
        stepNo: 4,
        prompt: `Find the initial pH of the weak acid solution.`,
        concept: 'Logarithmic Acidity Scale',
        formulaHint: 'pH = −log₁₀([H⁺])',
        expectedValue: pH0,
        unit: 'pH',
        tolerancePct: 2,
      },
      {
        stepNo: 5,
        prompt: `Half-equivalent strong base (${(baseMoles * 1000).toFixed(1)} mmol OH⁻) is added. Find resulting Henderson buffer pH.`,
        concept: 'Half-Equivalence Buffer Point',
        formulaHint: 'pH = pKa + log₁₀(1) = −log₁₀(Ka)',
        expectedValue: bufferPh,
        unit: 'pH',
        tolerancePct: 2,
      },
      {
        stepNo: 6,
        prompt: `Compute concentration [OH⁻] at the half-equivalence buffer point (Kw = 10⁻¹⁴).`,
        concept: 'Water Auto-Ionization Product',
        formulaHint: '[OH⁻] = 10⁻¹⁴ / 10^(−pH)',
        expectedValue: 1e-14 / Math.pow(10, -bufferPh),
        unit: 'M',
        tolerancePct: 4,
      },
      {
        stepNo: 7,
        prompt: `If this buffer acts as anode paired with a neutral pH 7 H₂/H⁺ half-cell (298 K), find EMF E_cell.`,
        concept: 'Nernst Hydrogen Electrode Potential',
        formulaHint: 'E_cell = 0.0591 · (pH_cath − pH_an)',
        expectedValue: eCellShift,
        unit: 'V',
        tolerancePct: 3,
      },
      {
        stepNo: 8,
        prompt: `Calculate Gibbs free energy change ΔG (n = 1 mol e⁻, F = 96500 C/mol) for the cell.`,
        concept: 'Electrochemical Thermodynamics',
        formulaHint: 'ΔG = −n · F · E_cell (in kJ)',
        expectedValue: deltaG,
        unit: 'kJ',
        tolerancePct: 3,
      },
    ];

    return {
      id: `chem-${seed}`,
      subject,
      chapter,
      title: `Weak Acid Titration → Buffer → Nernst Cell Coupling (${nSteps} Stages)`,
      difficulty: nSteps >= 6 ? 'Olympiad Grade' : 'JEE Advanced',
      statement: `A ${vMl} mL aqueous sample of weak monoprotic acid HA (C = ${C} M, Ka = ${Ka.toExponential(1)}) is titrated partially to its half-equivalence buffer point and then coupled into a H₂ concentration cell against a neutral pH 7.0 reference electrode at 298 K.`,
      solverInputs: `n=${nAcid.toFixed(4)}, C=${C}, Ka=${Ka}`,
      solverOutputs: 'pH',
      solverContexts: ['Ionic Equilibrium', 'Electrochemistry'],
      stages: stages.slice(0, nSteps),
    };
  }

  // Mathematics: Multi-Stage Conic + Calculus Tangency + Area
  const a = rSeed(seed + 1, 2, 6, 1);
  const kCoeff = 4 * a;
  const xP = a * 4;
  const yP = Math.sqrt(kCoeff * xP);
  const slope = (2 * a) / yP;
  const normalSlope = -1 / slope;
  const focDist = xP + a;
  const lr = 4 * a;
  const subTangent = 2 * xP;
  const subNormal = 2 * a;
  const area = (2 / 3) * xP * yP;
  const volRev = Math.PI * 2 * a * xP * xP;

  const stages: StepStage[] = [
    {
      stepNo: 1,
      prompt: `For parabola y² = ${kCoeff}x, find positive ordinate y_P at x_P = ${xP}.`,
      concept: 'Parabola Point Coordinate',
      formulaHint: 'y_P = √(4ax_P)',
      expectedValue: yP,
      unit: '',
      tolerancePct: 2,
    },
    {
      stepNo: 2,
      prompt: `Compute tangent slope m_T = dy/dx at P(${xP}, ${yP.toFixed(2)}).`,
      concept: 'Implicit Differentiation',
      formulaHint: 'm_T = 2a / y_P',
      expectedValue: slope,
      unit: '',
      tolerancePct: 2,
    },
    {
      stepNo: 3,
      prompt: `Calculate focal distance PS from Focus (${a}, 0) to P.`,
      concept: 'Parabola Directrix Definition',
      formulaHint: 'PS = x_P + a',
      expectedValue: focDist,
      unit: '',
      tolerancePct: 2,
    },
    {
      stepNo: 4,
      prompt: `Determine normal slope m_N at P.`,
      concept: 'Orthogonal Slope Relation',
      formulaHint: 'm_N = −1 / m_T',
      expectedValue: normalSlope,
      unit: '',
      tolerancePct: 2,
    },
    {
      stepNo: 5,
      prompt: `Find length of the Subtangent along the x-axis.`,
      concept: 'Calculus Geometry Lengths',
      formulaHint: 'Subtangent = |y_P / m_T| = 2x_P',
      expectedValue: subTangent,
      unit: '',
      tolerancePct: 2,
    },
    {
      stepNo: 6,
      prompt: `Verify constant Subnormal length for y² = 4ax.`,
      concept: 'Parabola Subnormal Invariant',
      formulaHint: 'Subnormal = |y_P · m_T| = 2a',
      expectedValue: subNormal,
      unit: '',
      tolerancePct: 2,
    },
    {
      stepNo: 7,
      prompt: `Evaluate definite area enclosed by y = √(${kCoeff}x), x-axis, and x = ${xP}.`,
      concept: 'Definite Integral Area',
      formulaHint: 'Area = ∫₀^xP √(4ax) dx = (2/3) x_P · y_P',
      expectedValue: area,
      unit: 'sq u',
      tolerancePct: 2,
    },
    {
      stepNo: 8,
      prompt: `Compute latus rectum length & volume of paraboloid revolution π∫₀^xP y²dx (volume=${volRev.toFixed(1)}): enter Latus Rectum length.`,
      concept: 'Conic Focal Chord Invariant',
      formulaHint: 'Latus Rectum = 4a',
      expectedValue: lr,
      unit: '',
      tolerancePct: 2,
    },
  ];

  return {
    id: `math-${seed}`,
    subject,
    chapter,
    title: `Conic Tangency, Subnormal & Integral Area Pipeline (${nSteps} Stages)`,
    difficulty: nSteps >= 6 ? 'Olympiad Grade' : 'JEE Advanced',
    statement: `Consider the parabola y² = ${kCoeff}x and first-quadrant point P at abscissa x_P = ${xP}. Traverse all ${nSteps} geometric and integral calculus stages without shortcutting.`,
    solverInputs: `x=${xP}, a=${a}`,
    solverOutputs: 'y',
    solverContexts: ['Parabola', 'Coordinate Geometry'],
    stages: stages.slice(0, nSteps),
  };
}

const CHAPTERS_BY_SUBJECT: Record<Subject, string[]> = {
  Physics: ['Mechanics & Incline-Spring', 'Electrostatics & Capacitance', 'Rotational Dynamics', 'Electromagnetic Induction'],
  Chemistry: ['Ionic Equilibrium & Electrochemistry', 'Chemical Kinetics', 'Thermodynamics'],
  Mathematics: ['Conics & Integral Calculus', 'Matrices & Determinants', 'Vector 3D & Planes'],
};

interface MultiStepGeneratorPanelProps {
  onSendToSolver: (payload: {
    question: string;
    inputs: string;
    outputs: string;
    contexts: string[];
  }) => void;
}

export const MultiStepGeneratorPanel: React.FC<MultiStepGeneratorPanelProps> = ({
  onSendToSolver,
}) => {
  const [subject, setSubject] = useState<Subject>('Physics');
  const [chapter, setChapter] = useState(CHAPTERS_BY_SUBJECT.Physics[0]);
  const [stepsCount, setStepsCount] = useState(5);
  const [variantIdx, setVariantIdx] = useState(1);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState<Record<number, boolean | null>>({});
  const [revealedHints, setRevealedHints] = useState<Record<number, boolean>>({});

  const problem = useMemo(
    () => buildMultiStepProblem(subject, chapter, stepsCount, variantIdx),
    [subject, chapter, stepsCount, variantIdx]
  );

  const handleSubjectChange = (s: Subject) => {
    setSubject(s);
    setChapter(CHAPTERS_BY_SUBJECT[s][0]);
    setAnswers({});
    setChecked({});
    setRevealedHints({});
  };

  const handleRegenerate = () => {
    setVariantIdx((v) => v + 1);
    setAnswers({});
    setChecked({});
    setRevealedHints({});
  };

  const verifyStage = (st: StepStage) => {
    const raw = parseFloat(answers[st.stepNo] || '');
    if (!Number.isFinite(raw)) {
      setChecked((p) => ({ ...p, [st.stepNo]: false }));
      return;
    }
    const tol = Math.max(0.02, Math.abs(st.expectedValue) * (st.tolerancePct / 100));
    const ok = Math.abs(raw - st.expectedValue) <= tol;
    setChecked((p) => ({ ...p, [st.stepNo]: ok }));
  };

  const passedCount = Object.values(checked).filter((v) => v === true).length;

  return (
    <div className="space-y-5 text-xs">
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Layers className="w-4 h-4 text-purple-400" />
              Specialized Multi-Step Question Generator
            </h3>
            <p className="text-slate-400 mt-0.5">
              Generate rigorous, multi-concept JEE Advanced / Olympiad problems with any configurable chain length (2–8 algorithmic steps).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRegenerate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-purple-500/50 bg-purple-500/15 text-purple-200 font-semibold hover:bg-purple-500/25"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Generate New Variant
            </button>
            <button
              type="button"
              onClick={() =>
                onSendToSolver({
                  question: problem.statement,
                  inputs: problem.solverInputs,
                  outputs: problem.solverOutputs,
                  contexts: problem.solverContexts,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-cyan-500/50 bg-cyan-500/20 text-cyan-200 font-semibold hover:bg-cyan-500/30"
            >
              <Play className="w-3.5 h-3.5" /> Open Full Chain in Solver
            </button>
          </div>
        </div>

        {/* Configurator */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#090D16] border border-slate-800 rounded-lg p-3.5">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Subject</label>
            <div className="grid grid-cols-3 gap-1">
              {(['Physics', 'Chemistry', 'Mathematics'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleSubjectChange(s)}
                  className={`py-1.5 rounded border font-medium ${
                    subject === s
                      ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-[#111827] text-slate-400'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Target Chapter / Concept Chain</label>
            <select
              value={chapter}
              onChange={(e) => {
                setChapter(e.target.value);
                setAnswers({});
                setChecked({});
              }}
              className="w-full rounded border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-slate-100"
            >
              {CHAPTERS_BY_SUBJECT[subject].map((ch) => (
                <option key={ch} value={ch}>
                  {ch}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
              <span>Algorithmic Chain Length (N Steps)</span>
              <span className="font-mono font-bold text-purple-300">{stepsCount} Steps</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={2}
                max={8}
                step={1}
                value={stepsCount}
                onChange={(e) => {
                  setStepsCount(Number(e.target.value));
                  setChecked({});
                }}
                className="flex-1 accent-purple-400"
              />
              <input
                type="number"
                min={2}
                max={8}
                value={stepsCount}
                onChange={(e) => setStepsCount(Math.max(2, Math.min(8, Number(e.target.value) || 2)))}
                className="w-14 rounded border border-slate-700 bg-[#111827] px-2 py-1 font-mono text-center"
              />
            </div>
          </div>
        </div>

        {/* Statement Card */}
        <div className="rounded-lg border border-purple-500/35 bg-[#0D1320] p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-sm text-purple-200 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-purple-400" /> {problem.title}
            </span>
            <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-200 font-semibold">
              {problem.difficulty} · Verified {passedCount}/{problem.stages.length}
            </span>
          </div>
          <p className="text-sm text-slate-200 leading-relaxed">{problem.statement}</p>
        </div>
      </div>

      {/* Sequential Step Cards */}
      <div className="space-y-3">
        {problem.stages.map((st) => {
          const status = checked[st.stepNo];
          const hintOpen = Boolean(revealedHints[st.stepNo]);
          return (
            <div
              key={st.stepNo}
              className={`rounded-lg border p-4 space-y-2.5 ${
                status === true
                  ? 'border-emerald-500/45 bg-emerald-500/5'
                  : status === false
                    ? 'border-rose-500/45 bg-rose-500/5'
                    : 'border-slate-800 bg-[#111827]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono font-bold text-cyan-300">
                  STEP {st.stepNo} / {problem.stages.length} · {st.concept}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setRevealedHints((p) => ({ ...p, [st.stepNo]: !p[st.stepNo] }))
                  }
                  className="inline-flex items-center gap-1 text-[11px] text-amber-300 hover:underline"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  {hintOpen ? 'Hide Formula Hint' : 'Reveal Formula & Answer'}
                </button>
              </div>

              <div className="text-sm text-slate-100">{st.prompt}</div>

              {hintOpen && (
                <div className="rounded border border-amber-500/35 bg-[#090D16] px-3 py-2 font-mono text-amber-200 flex flex-wrap items-center justify-between gap-2">
                  <span>Hint: {st.formulaHint}</span>
                  <span className="text-emerald-300">
                    Exact = {Math.abs(st.expectedValue) < 1e-3 && st.expectedValue !== 0 ? st.expectedValue.toExponential(3) : Number(st.expectedValue.toFixed(4))} {st.unit}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={answers[st.stepNo] || ''}
                  onChange={(e) =>
                    setAnswers((p) => ({ ...p, [st.stepNo]: e.target.value }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') verifyStage(st);
                  }}
                  placeholder={`Enter value (${st.unit || 'number'})`}
                  className="w-48 rounded border border-slate-700 bg-[#090D16] px-3 py-1.5 font-mono text-slate-100"
                />
                <span className="font-mono text-slate-400">{st.unit}</span>
                <button
                  type="button"
                  onClick={() => verifyStage(st)}
                  className="px-3 py-1.5 rounded bg-cyan-500/20 border border-cyan-500/50 text-cyan-200 font-semibold hover:bg-cyan-500/30"
                >
                  Check Step
                </button>
                {status === true && (
                  <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                    <CheckCircle2 className="w-4 h-4" /> Correct!
                  </span>
                )}
                {status === false && (
                  <span className="inline-flex items-center gap-1 text-rose-300 font-semibold">
                    <XCircle className="w-4 h-4" /> Re-check calculation (±{st.tolerancePct}% tolerance)
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
