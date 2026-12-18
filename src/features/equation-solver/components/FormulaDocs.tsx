import React, { useMemo, useState } from 'react';
import { BookOpen, Play, Plus, Search } from 'lucide-react';
import { GREEK_SYMBOL_DEFS } from '../engine/greekSymbols';
import type { FormulaType, StoredFormula, Subject } from '../engine/types';
import { MathSymbol } from './MathText';

interface FormulaDocsProps {
  onTryExample: (example: { inputs: string; outputs: string; contexts: string[] }) => void;
  onSaveToVault?: (formula: Omit<StoredFormula, 'id'>) => void;
  onOpenComplexGraph?: (expr?: string) => void;
}

const SUBJECT_EXAMPLES: Record<
  'ALG' | 'GEO' | 'DIFF' | 'INT',
  Array<{ title: string; expr: string; inputs: string; outputs: string; contexts: string[]; subject: Subject; type: FormulaType; note: string }>
> = {
  ALG: [
    {
      title: 'Kinematics Mixed-Unit Chain',
      expr: 'v^2 = u^2 + 2*a*s',
      inputs: 'u=5 m/s, a=2 m/s^2, s=24 km',
      outputs: '[v in km h^-1, t in h]',
      contexts: ['Kinematics'],
      subject: 'Physics',
      type: 'ALG',
      note: 'Automatically chains v and t across equations with full unit dimensional conversion.',
    },
    {
      title: 'Symbolic Electrostatics Scaling',
      expr: 'F = k_e * q1 * q2 / r^2',
      inputs: 'q1=q, q2=2*q, r=r, k_e=k_e',
      outputs: 'F',
      contexts: ['Electrostatics'],
      subject: 'Physics',
      type: 'ALG',
      note: 'Keeps symbols intact and outputs simplified algebraic factor 2*k_e*q^2/r^2.',
    },
  ],
  GEO: [
    {
      title: 'Circle Through Two Points & Radius',
      expr: '(x - h)^2 + (y - k)^2 = r^2',
      inputs: 'h=1, k=-2, r=3, x=4',
      outputs: 'y',
      contexts: ['Coordinate Geometry'],
      subject: 'Mathematics',
      type: 'GEO',
      note: 'Plots circle locus with 1:1 isotropic scaling in Graph Lab.',
    },
  ],
  DIFF: [
    {
      title: 'Instantaneous Velocity as dv/dt',
      expr: 'a = dv/dt',
      inputs: 'v=3*t^2 + 2*t, t=4',
      outputs: 'a',
      contexts: ['Kinematics'],
      subject: 'Physics',
      type: 'DIFF',
      note: 'Triggers symbolic Power & Sum differentiation with step-by-step sub-rules.',
    },
  ],
  INT: [
    {
      title: 'Impulse from Force-Time Curve',
      expr: 'J_imp = int(F_t, t)',
      inputs: 'F_t=6*t + 4, t=0..3',
      outputs: 'J_imp',
      contexts: ['Momentum'],
      subject: 'Physics',
      type: 'INT',
      note: 'Evaluates definite integral via antiderivative and Simpson quadrature.',
    },
  ],
};

export const FormulaDocs: React.FC<FormulaDocsProps> = ({
  onTryExample,
  onSaveToVault,
  onOpenComplexGraph,
}) => {
  const [subjTab, setSubjTab] = useState<'ALG' | 'GEO' | 'DIFF' | 'INT'>('ALG');
  const [greekSearch, setGreekSearch] = useState('');

  const filteredGreek = useMemo(() => {
    const q = greekSearch.trim().toLowerCase();
    return GREEK_SYMBOL_DEFS.filter(
      (g) =>
        !q ||
        g.ascii.toLowerCase().includes(q) ||
        g.symbol.includes(q) ||
        g.shortMeaning.toLowerCase().includes(q) ||
        g.jeeMeanings.some((m) => m.meaning.toLowerCase().includes(q) || m.context.toLowerCase().includes(q))
    );
  }, [greekSearch]);

  return (
    <div className="space-y-6 text-xs">
      {/* Section 01 */}
      <section className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-3">
        <div className="text-sm font-bold text-cyan-300">
          01 · 5-Step Inputting Process &amp; Syntax Guide
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
          {[
            ['1. Natural / Raw', 'Paste any word problem or type u=5 m/s, a=2*t'],
            ['2. Context Lock', 'Auto-detects chapter & resolves symbol collisions'],
            ['3. Unit Norm', 'Converts km, h, cm/s², min to SI/CGS/FPS cleanly'],
            ['4. Target Units', 'Request [v in km/h, t in h] or plain v, K'],
            ['5. Solve & Share', 'Inspect step proofs, Graph Lab, or HD PNG/PDF'],
          ].map(([t, d]) => (
            <div key={t} className="rounded border border-slate-800 bg-[#0D1320] p-3 space-y-1">
              <div className="font-semibold text-slate-100">{t}</div>
              <div className="text-[11px] text-slate-400">{d}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 02 */}
      <section className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold text-emerald-300">
            02 · Formula Syntax by Subject
          </span>
          <div className="flex gap-1">
            {(['ALG', 'GEO', 'DIFF', 'INT'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setSubjTab(t)}
                className={`px-3 py-1 rounded border font-mono ${
                  subjTab === t ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200' : 'border-slate-800 bg-[#090D16] text-slate-400'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {SUBJECT_EXAMPLES[subjTab].map((ex) => (
            <div key={ex.title} className="rounded border border-slate-800 bg-[#0D1320] p-3.5 space-y-2">
              <div className="font-semibold text-slate-100">{ex.title}</div>
              <div className="font-mono text-cyan-300 bg-[#090D16] px-2.5 py-1.5 rounded border border-slate-800">
                {ex.inputs} → {ex.outputs}
              </div>
              <div className="text-slate-400">{ex.note}</div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onTryExample({ inputs: ex.inputs, outputs: ex.outputs, contexts: ex.contexts })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-cyan-500/50 bg-cyan-500/15 text-cyan-200 font-semibold"
                >
                  <Play className="w-3 h-3" /> Run in Solver
                </button>
                {onSaveToVault && (
                  <button
                    type="button"
                    onClick={() =>
                      onSaveToVault({
                        subject: ex.subject,
                        context: ex.contexts[0],
                        expr: ex.expr,
                        type: ex.type,
                        varDefs: {},
                        enabled: true,
                        notes: ex.note,
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-700 bg-[#090D16] text-slate-300"
                  >
                    <Plus className="w-3 h-3" /> Add Copy to Vault
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 03 & 04 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-2">
          <div className="text-sm font-bold text-amber-300">
            03 · Auto-Detect Context &amp; Manual Symbol Overrides
          </div>
          <p className="text-slate-300 leading-relaxed">
            Priority scoring scans all 488 JEE formulas across Physics, Chemistry, and Mathematics. When shared symbols collide (like <code>T</code> for Tension vs Time Period vs Temperature), click any badge in the Overlap Resolution banner or use the bottom-left Pencil FAB to lock preferences permanently.
          </p>
        </section>

        <section className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-2">
          <div className="text-sm font-bold text-pink-300">
            04 · Visualizing Complex Functions f(z)
          </div>
          <p className="text-slate-300 leading-relaxed">
            Complex numbers entered as <code>z = 2 + 1.5*i</code> trigger domain coloring where hue encodes phase <code>arg(f(z))</code> and lightness encodes modulus contour rings <code>|f(z)|</code>.
          </p>
          {onOpenComplexGraph && (
            <button
              type="button"
              onClick={() => onOpenComplexGraph?.()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-pink-500/45 bg-pink-500/15 text-pink-200 font-semibold"
            >
              <BookOpen className="w-3.5 h-3.5" /> Open Complex Function Example in Graph Lab
            </button>
          )}
        </section>
      </div>

      {/* Section 05: Greek Symbols */}
      <section className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold text-cyan-300">
            05 · Greek Symbols &amp; Multi-Meaning JEE Reference ({GREEK_SYMBOL_DEFS.length})
          </span>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={greekSearch}
                onChange={(e) => setGreekSearch(e.target.value)}
                placeholder="Search α–Ω..."
                className="pl-8 pr-3 py-1 rounded border border-slate-700 bg-[#090D16] text-slate-100"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                onTryExample({
                  inputs: 'omega=4 rad/s, r=0.5 m',
                  outputs: 'v',
                  contexts: ['Rotational Dynamics', 'Circular Motion'],
                })
              }
              className="px-2.5 py-1 rounded border border-cyan-500/45 bg-cyan-500/15 text-cyan-200"
            >
              Try ω in Solver
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {filteredGreek.map((g) => (
            <div key={g.ascii} className="rounded border border-slate-800 bg-[#0D1320] p-2.5 flex items-start gap-2.5">
              <MathSymbol symbol={g.symbol} className="text-lg font-bold text-cyan-300 w-7 shrink-0 text-center" />
              <div className="min-w-0">
                <div className="font-mono text-slate-200 font-semibold">{g.ascii} · {g.shortMeaning}</div>
                <div className="text-[11px] text-slate-400">
                  {g.jeeMeanings.map((m) => m.meaning).join(' · ')}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 06: Master Root Book */}
      <section className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-3">
        <div className="text-sm font-bold text-indigo-300">
          06 · JEE Main &amp; Advanced Master Root Book Compendium
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded border border-slate-800 bg-[#0D1320] p-3.5 space-y-1.5">
            <div className="font-bold text-cyan-300">Physics — 6-Chapter Exponential Unifier</div>
            <p className="text-slate-400">
              RC/RL circuits, Radioactive Decay, Newton&apos;s Cooling, First-Order Kinetics, and Viscous Drag all obey <code>y(t) = y_∞ + (y₀ − y_∞)·e^(−t/τ)</code>.
            </p>
          </div>
          <div className="rounded border border-slate-800 bg-[#0D1320] p-3.5 space-y-1.5">
            <div className="font-bold text-emerald-300">Chemistry — Thermodynamics &amp; Ionic Exactness</div>
            <p className="text-slate-400">
              Watch the Dilution Trap (α &gt; 5% or [H⁺] ≤ 10⁻⁶ M) and verify Nernst / Gibbs via <code>ΔG° = −nFE° = −RT ln K</code>.
            </p>
          </div>
          <div className="rounded border border-slate-800 bg-[#0D1320] p-3.5 space-y-1.5">
            <div className="font-bold text-amber-300">Mathematics — One Universal Conic Rule</div>
            <p className="text-slate-400">
              Every conic shares <code>T = 0</code> (Tangent at on-curve point / Polar), <code>T = S₁</code> (Chord with midpoint), and <code>S·S₁ = T²</code> (Pair of tangents).
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
