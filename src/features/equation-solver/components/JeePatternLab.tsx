import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, FlaskRound, Search, Sparkles, X } from 'lucide-react';
import {
  CHEM_EQ_PRESETS,
  balanceAndAnalyzeChemEquation,
  evaluateChemEquilibrium,
} from '../engine/chemEquation';
import {
  CHEM_REACTION_DATASET,
  PREDICTOR_QUICK_PRESETS,
  analyzeEquationObservations,
  predictProductsFromReactants,
} from '../engine/chemReactionsDataset';
import {
  analyzeGeneralConic,
  analyzeLimitAndTaylor,
  analyzeMatrix3x3,
  solveIonicEquilibrium,
} from '../engine/jeeAdvancedSolvers';
import type { JeePatternTool } from '../engine/types';
import { PatternToolsExtra } from './PatternToolsExtra';

const PATTERN_TABS: Array<{ id: JeePatternTool; label: string }> = [
  { id: 'chem-eq', label: 'Chem Balancer & Predictor' },
  { id: 'conic', label: 'Conic Invariants (T=0, S₁)' },
  { id: 'matrix', label: '3×3 Matrix & Eigen' },
  { id: 'ionic', label: 'Ionic Equilibrium' },
  { id: 'limits', label: 'Limits & Taylor' },
  { id: 'stats', label: 'Statistics & Reg.' },
  { id: 'biomed', label: 'BioMed & ABG' },
  { id: 'prob', label: 'Probability & Bayes' },
  { id: 'errors', label: 'Error Prop. & Dim' },
  { id: 'poly-num', label: 'Poly Roots & Numerical' },
];

export const JeePatternLab: React.FC<{
  routedChemEq?: string;
  preferredTool?: JeePatternTool;
}> = ({ routedChemEq, preferredTool }) => {
  const [activeTool, setActiveTool] = useState<JeePatternTool>(preferredTool || 'chem-eq');

  // Chem Balancer & Predictor state
  const [eqInput, setEqInput] = useState(CHEM_EQ_PRESETS[0].eq);
  const [initMoles, setInitMoles] = useState<number[]>(CHEM_EQ_PRESETS[0].init);
  const [extentXi, setExtentXi] = useState(CHEM_EQ_PRESETS[0].xi);
  const [tempK, setTempK] = useState(CHEM_EQ_PRESETS[0].T);
  const [volL, setVolL] = useState(CHEM_EQ_PRESETS[0].V);
  const [reactantsInput, setReactantsInput] = useState('AgNO3 + NaCl');
  const [predictorMsg, setPredictorMsg] = useState<string | null>(null);
  const [datasetOpen, setDatasetOpen] = useState(false);
  const [datasetCategory, setDatasetCategory] = useState('ALL');
  const [datasetSearch, setDatasetSearch] = useState('');

  // Conic state
  const [conic, setConic] = useState({ a: 9, twoH: 0, b: 16, twoG: -36, twoF: 96, c: 36, x0: 4, y0: -2 });

  // Matrix state
  const [matA, setMatA] = useState([
    [2, -1, 0],
    [-1, 2, -1],
    [0, -1, 2],
  ]);
  const [matB, setMatB] = useState([1, 0, 1]);

  // Ionic state
  const [ionicMode, setIonicMode] = useState<'weak-acid' | 'weak-base' | 'buffer'>('weak-acid');
  const [ionicK, setIonicK] = useState(1.8e-5);
  const [ionicC, setIonicC] = useState(1e-6);
  const [saltC, setSaltC] = useState(0.2);
  const [acidC, setAcidC] = useState(0.1);

  // Limits state
  const [limExpr, setLimExpr] = useState('(sin(x) - x) / x^3');
  const [limVar, setLimVar] = useState('x');
  const [limPoint, setLimPoint] = useState(0);

  useEffect(() => {
    if (preferredTool) setActiveTool(preferredTool);
  }, [preferredTool]);

  useEffect(() => {
    if (routedChemEq && routedChemEq.trim()) {
      setEqInput(routedChemEq.trim());
      setActiveTool('chem-eq');
    }
  }, [routedChemEq]);

  const balanced = useMemo(() => {
    try {
      return balanceAndAnalyzeChemEquation(eqInput);
    } catch {
      return null;
    }
  }, [eqInput]);

  const observations = useMemo(
    () => (balanced ? analyzeEquationObservations(balanced) : []),
    [balanced]
  );

  const iceEval = useMemo(() => {
    if (!balanced) return null;
    const totalSpecies = balanced.reactants.length + balanced.products.length;
    const padded = Array.from({ length: totalSpecies }, (_, i) => initMoles[i] ?? (i < balanced.reactants.length ? 2 : 0));
    return evaluateChemEquilibrium(balanced, padded, extentXi, tempK, volL);
  }, [balanced, initMoles, extentXi, tempK, volL]);

  const sensitivityRows = useMemo(() => {
    if (!balanced || !iceEval || iceEval.maxExtent <= 1e-9) return [];
    const totalSpecies = balanced.reactants.length + balanced.products.length;
    const padded = Array.from({ length: totalSpecies }, (_, i) => initMoles[i] ?? (i < balanced.reactants.length ? 2 : 0));
    return [0.1, 0.25, 0.5, 0.75, 0.9, 0.99].map((frac) => {
      const xi = iceEval.maxExtent * frac;
      const ev = evaluateChemEquilibrium(balanced, padded, xi, tempK, volL);
      return { pct: Math.round(frac * 100), xi, kc: ev.kcValue, kp: ev.kpValue };
    });
  }, [balanced, iceEval, initMoles, tempK, volL]);

  const atomConservationRows = useMemo(() => {
    if (!balanced) return [];
    const elems = new Set<string>();
    balanced.reactants.forEach((r) => Object.keys(r.elements).forEach((e) => elems.add(e)));
    balanced.products.forEach((p) => Object.keys(p.elements).forEach((e) => elems.add(e)));
    return Array.from(elems).map((el) => {
      const lhs = balanced.reactants.reduce((acc, r) => acc + r.coeff * (r.elements[el] || 0), 0);
      const rhs = balanced.products.reduce((acc, p) => acc + p.coeff * (p.elements[el] || 0), 0);
      return { el, lhs, rhs, balanced: lhs === rhs };
    });
  }, [balanced]);

  const conicRes = useMemo(
    () => analyzeGeneralConic(conic.a, conic.twoH, conic.b, conic.twoG, conic.twoF, conic.c, conic.x0, conic.y0),
    [conic]
  );

  const matrixRes = useMemo(() => analyzeMatrix3x3(matA, matB), [matA, matB]);

  const ionicRes = useMemo(
    () => solveIonicEquilibrium({ mode: ionicMode, kVal: ionicK, conc: ionicC, saltConc: saltC, acidOrBaseConc: acidC }),
    [ionicMode, ionicK, ionicC, saltC, acidC]
  );

  const limitRes = useMemo(() => {
    try {
      return analyzeLimitAndTaylor(limExpr, limVar, limPoint);
    } catch {
      return null;
    }
  }, [limExpr, limVar, limPoint]);

  const handlePredict = (reactants: string) => {
    setReactantsInput(reactants);
    const pred = predictProductsFromReactants(reactants);
    if (pred.rawEquation && !pred.noReaction) {
      setEqInput(pred.rawEquation);
    }
    setPredictorMsg(`${pred.matchedRule} (${pred.category}): ${pred.explanation}`);
  };

  const filteredDataset = useMemo(() => {
    const q = datasetSearch.trim().toLowerCase();
    return CHEM_REACTION_DATASET.filter((r) => {
      if (datasetCategory !== 'ALL' && r.category !== datasetCategory) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.equation.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q)
      );
    });
  }, [datasetCategory, datasetSearch]);

  return (
    <div className="space-y-4 text-xs">
      {/* Sub-Tab Selector */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-800 pb-3">
        {PATTERN_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTool(t.id)}
            className={`px-3 py-1.5 rounded border font-medium whitespace-nowrap ${
              activeTool === t.id
                ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-800 bg-[#0D1320] text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Extra 5 Tools */}
      {(['stats', 'biomed', 'prob', 'errors', 'poly-num'] as const).includes(
        activeTool as 'stats' | 'biomed' | 'prob' | 'errors' | 'poly-num'
      ) && (
        <PatternToolsExtra
          tool={activeTool as 'stats' | 'biomed' | 'prob' | 'errors' | 'poly-num'}
        />
      )}

      {/* 6. CHEM EQ BALANCER + PREDICTOR */}
      {activeTool === 'chem-eq' && (
        <div className="space-y-4">
          <div className="rounded-lg border border-slate-800 bg-[#111827] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-sm text-emerald-300">
                <FlaskRound className="w-4 h-4" /> Reactant Product Predictor &amp; BigInt RREF Balancer
              </div>
              <button
                type="button"
                onClick={() => setDatasetOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-emerald-500/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
              >
                <BookOpen className="w-3.5 h-3.5" /> Browse 80-Reaction Dataset
              </button>
            </div>

            {/* Reactants Predictor Bar */}
            <div className="rounded border border-slate-800 bg-[#090D16] p-3 space-y-2">
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={reactantsInput}
                  onChange={(e) => setReactantsInput(e.target.value)}
                  placeholder="Enter reactants only e.g. AgNO3 + NaCl"
                  className="flex-1 min-w-[200px] rounded border border-slate-700 bg-[#111827] px-3 py-1.5 font-mono text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => handlePredict(reactantsInput)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-500/20 border border-emerald-500/50 text-emerald-200 font-semibold"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Predict Products
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {PREDICTOR_QUICK_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => handlePredict(p.reactants)}
                    className="px-2 py-0.5 rounded bg-slate-800/80 hover:bg-slate-700 text-[11px] text-slate-300"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              {predictorMsg && <div className="text-[11px] text-emerald-300">{predictorMsg}</div>}
            </div>

            {/* Full Equation Input & Presets */}
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {CHEM_EQ_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => {
                      setEqInput(p.eq);
                      setInitMoles(p.init);
                      setExtentXi(p.xi);
                      setTempK(p.T);
                      setVolL(p.V);
                    }}
                    className="px-2.5 py-1 rounded border border-slate-800 bg-[#090D16] text-slate-300 hover:border-cyan-500/40"
                  >
                    {p.name}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={eqInput}
                onChange={(e) => setEqInput(e.target.value)}
                placeholder="e.g. N2(g) + H2(g) <=> NH3(g)"
                className="w-full rounded border border-slate-700 bg-[#090D16] px-3 py-2 font-mono text-sm text-cyan-200"
              />
            </div>

            {balanced && (
              <div className="rounded border border-cyan-500/35 bg-[#0D1320] p-3 space-y-2">
                <div className="text-base font-mono font-bold text-slate-100">{balanced.balancedString}</div>
                <div className="flex flex-wrap gap-4 font-mono text-xs text-slate-300">
                  <span>Δn_g = {balanced.deltaNg}</span>
                  <span className="text-cyan-300">{balanced.kcExpression}</span>
                  <span className="text-emerald-300">{balanced.kpExpression}</span>
                </div>
              </div>
            )}
          </div>

          {/* Laboratory Observations */}
          {observations.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {observations.map((obs, idx) => (
                <div key={idx} className="rounded-lg border border-slate-800 bg-[#111827] p-3 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full border border-white/30" style={{ backgroundColor: obs.colorHex }} />
                    <span className="font-semibold text-slate-100">{obs.title}</span>
                  </div>
                  <div className="text-[11px] text-cyan-300">{obs.colorName}</div>
                  <div className="text-[11px] text-slate-400">{obs.detail}</div>
                  {obs.labTest && <div className="text-[11px] text-amber-300">Test: {obs.labTest}</div>}
                </div>
              ))}
            </div>
          )}

          {/* Equilibrium ICE Controls & 3 Working Tables */}
          {balanced && iceEval && (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-800 bg-[#111827] p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2">
                    Extent ξ ({extentXi.toFixed(2)} / max {iceEval.maxExtent.toFixed(2)}):
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0.1, iceEval.maxExtent)}
                      step={0.05}
                      value={Math.min(extentXi, iceEval.maxExtent)}
                      onChange={(e) => setExtentXi(parseFloat(e.target.value))}
                      className="w-32 accent-cyan-400"
                    />
                  </label>
                  <label className="flex items-center gap-1.5">
                    T (K):
                    <input type="number" value={tempK} onChange={(e) => setTempK(Math.max(1, Number(e.target.value) || 298))} className="w-20 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" />
                  </label>
                  <label className="flex items-center gap-1.5">
                    V (L):
                    <input type="number" step="0.5" value={volL} onChange={(e) => setVolL(Math.max(0.1, Number(e.target.value) || 1))} className="w-20 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" />
                  </label>
                  <div className="font-mono text-emerald-300 font-bold">
                    Kc = {iceEval.kcValue.toExponential(3)} · Kp = {iceEval.kpValue.toExponential(3)} · ΔG° = {iceEval.deltaG0kJ.toFixed(2)} kJ/mol
                  </div>
                </div>

                {/* Table 1: ICE Working */}
                <div className="overflow-x-auto rounded border border-slate-800">
                  <table className="w-full text-left font-mono text-[11px]">
                    <thead className="bg-[#090D16] text-slate-400">
                      <tr>
                        <th className="p-2">Species</th><th className="p-2">Phase</th><th className="p-2">Coeff</th>
                        <th className="p-2">Initial n₀</th><th className="p-2">Change Δn</th><th className="p-2">Eq n_eq</th>
                        <th className="p-2">Conc [X]</th><th className="p-2">Mass (g)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {iceEval.equilibriumMoles.map((row, idx) => (
                        <tr key={row.formula + idx} className="bg-[#0D1320]">
                          <td className="p-2 font-bold text-cyan-300">{row.formula}</td>
                          <td className="p-2">({row.phase})</td>
                          <td className="p-2">{row.coeff}</td>
                          <td className="p-2">
                            <input
                              type="number"
                              step="0.2"
                              value={row.initialMoles}
                              onChange={(e) => {
                                const val = Math.max(0, parseFloat(e.target.value) || 0);
                                setInitMoles((prev) => {
                                  const next = [...prev];
                                  next[idx] = val;
                                  return next;
                                });
                              }}
                              className="w-16 rounded border border-slate-700 bg-[#090D16] px-1.5 py-0.5 text-slate-100"
                            />
                          </td>
                          <td className="p-2">{row.changeMoles >= 0 ? `+${row.changeMoles.toFixed(3)}` : row.changeMoles.toFixed(3)}</td>
                          <td className="p-2 text-emerald-300">{row.eqMoles.toFixed(3)}</td>
                          <td className="p-2">{row.eqConc.toFixed(3)} M</td>
                          <td className="p-2">{row.eqMassG.toFixed(2)} g</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Table 2 & Table 3 */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="overflow-x-auto rounded border border-slate-800">
                    <table className="w-full text-left font-mono text-[11px]">
                      <thead className="bg-[#090D16] text-slate-400">
                        <tr><th className="p-2">Element</th><th className="p-2">LHS</th><th className="p-2">RHS</th><th className="p-2">Status</th></tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {atomConservationRows.map((r) => (
                          <tr key={r.el} className="bg-[#0D1320]">
                            <td className="p-2 font-bold">{r.el}</td><td className="p-2">{r.lhs}</td><td className="p-2">{r.rhs}</td>
                            <td className={`p-2 ${r.balanced ? 'text-emerald-400' : 'text-rose-400'}`}>{r.balanced ? 'BALANCED' : 'CHECK'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="overflow-x-auto rounded border border-slate-800">
                    <table className="w-full text-left font-mono text-[11px]">
                      <thead className="bg-[#090D16] text-slate-400">
                        <tr><th className="p-2">% ξ_max</th><th className="p-2">ξ (mol)</th><th className="p-2">Kc</th><th className="p-2">Kp</th></tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {sensitivityRows.map((s) => (
                          <tr key={s.pct} className="bg-[#0D1320]">
                            <td className="p-2">{s.pct}%</td><td className="p-2">{s.xi.toFixed(3)}</td>
                            <td className="p-2 text-cyan-300">{s.kc.toExponential(2)}</td>
                            <td className="p-2">{s.kp.toExponential(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 80-Reaction Dataset Modal */}
          {datasetOpen && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setDatasetOpen(false)}>
              <div className="w-full max-w-4xl max-h-[85vh] rounded-xl border border-slate-700 bg-[#111827] flex flex-col overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
                <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                  <span className="font-bold text-slate-100">Curated Chemistry Reaction Dataset ({CHEM_REACTION_DATASET.length} Reactions)</span>
                  <button type="button" onClick={() => setDatasetOpen(false)} className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
                </div>
                <div className="p-3 border-b border-slate-800 flex flex-wrap gap-2">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input type="search" value={datasetSearch} onChange={(e) => setDatasetSearch(e.target.value)} placeholder="Filter reactions..." className="w-full pl-8 pr-3 py-1.5 rounded border border-slate-700 bg-[#090D16] text-slate-100" />
                  </div>
                  <select value={datasetCategory} onChange={(e) => setDatasetCategory(e.target.value)} className="rounded border border-slate-700 bg-[#090D16] px-2.5 py-1.5 text-slate-100">
                    <option value="ALL">All Categories</option>
                    {Array.from(new Set(CHEM_REACTION_DATASET.map((r) => r.category))).map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="flex-1 overflow-y-auto p-3 space-y-2">
                  {filteredDataset.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setEqInput(r.equation);
                        setDatasetOpen(false);
                      }}
                      className="w-full text-left rounded border border-slate-800 bg-[#0D1320] hover:border-emerald-500/50 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-emerald-300">{r.name}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">{r.category}</span>
                      </div>
                      <div className="font-mono text-cyan-200">{r.equation}</div>
                      <div className="text-[11px] text-slate-400">{r.summary}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 7. CONIC INVARIANTS */}
      {activeTool === 'conic' && (
        <div className="space-y-4">
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {(Object.entries(conic) as Array<[keyof typeof conic, number]>).map(([k, v]) => (
              <label key={k} className="block">
                <span className="text-[10px] text-slate-400 font-mono">{k}</span>
                <input type="number" step="any" value={v} onChange={(e) => setConic((p) => ({ ...p, [k]: Number(e.target.value) || 0 }))} className="w-full rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" />
              </label>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono">
            <div className="rounded border border-slate-800 bg-[#0D1320] p-3 space-y-1.5">
              <div className="text-amber-300 font-bold">{conicRes.classification}</div>
              <div>Δ = {conicRes.delta.toFixed(3)} · h²−ab = {conicRes.h2MinusAb.toFixed(3)}</div>
              <div>Center = {conicRes.center ? `(${conicRes.center.x.toFixed(3)}, ${conicRes.center.y.toFixed(3)})` : 'At Infinity'}</div>
              <div>Rotation θ = {conicRes.rotationDeg.toFixed(2)}° · Eccentricity e = {conicRes.eccentricity !== null ? conicRes.eccentricity.toFixed(4) : 'N/A'}</div>
            </div>
            <div className="rounded border border-slate-800 bg-[#0D1320] p-3 space-y-1.5">
              <div className="text-cyan-300 font-bold">Universal Point Rules at ({conic.x0}, {conic.y0})</div>
              <div>S₁ = {conicRes.s1AtPoint.toFixed(3)} ({conicRes.pointPosition})</div>
              <div>Tangent (T = 0): {conicRes.tangentEq}</div>
              <div>Chord w/ Midpoint (T = S₁): {conicRes.chordMidEq}</div>
              <div className="truncate">Pair of Tangents (SS₁ = T²): {conicRes.pairOfTangents}</div>
            </div>
          </div>
        </div>
      )}

      {/* 8. MATRIX 3x3 */}
      {activeTool === 'matrix' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-6 space-y-1.5">
              <div className="font-semibold text-slate-300">Matrix A (3×3) &amp; Vector B</div>
              {matA.map((row, r) => (
                <div key={r} className="grid grid-cols-4 gap-1.5">
                  {row.map((val, c) => (
                    <input
                      key={c}
                      type="number"
                      step="any"
                      value={val}
                      onChange={(e) => setMatA((prev) => prev.map((rw, ri) => ri === r ? rw.map((x, ci) => ci === c ? (Number(e.target.value) || 0) : x) : rw))}
                      className="rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono"
                    />
                  ))}
                  <input
                    type="number"
                    step="any"
                    value={matB[r]}
                    onChange={(e) => setMatB((prev) => prev.map((x, ri) => ri === r ? (Number(e.target.value) || 0) : x))}
                    className="rounded border border-cyan-500/40 bg-[#090D16] px-2 py-1 font-mono text-cyan-200"
                  />
                </div>
              ))}
            </div>
            <div className="md:col-span-6 rounded border border-slate-800 bg-[#0D1320] p-3 font-mono space-y-1.5">
              <div className="text-cyan-300 font-bold">det(A) = {matrixRes.det.toFixed(4)} · tr(A) = {matrixRes.trace.toFixed(4)}</div>
              <div>Eigenvalues (λ): {matrixRes.eigenvalues.join(' , ')}</div>
              {matrixRes.cramerSolution && (
                <div className="text-emerald-300">
                  Cramer Solution: x = {matrixRes.cramerSolution.x.toFixed(4)}, y = {matrixRes.cramerSolution.y.toFixed(4)}, z = {matrixRes.cramerSolution.z.toFixed(4)}
                </div>
              )}
              {matrixRes.inverse && (
                <div className="pt-1">
                  <div className="text-slate-400">Inverse A⁻¹:</div>
                  {matrixRes.inverse.map((r, idx) => (
                    <div key={idx}>[{r.map((x) => x.toFixed(3)).join(', ')}]</div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 9. IONIC EQUILIBRIUM */}
      {activeTool === 'ionic' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 items-center">
            {(['weak-acid', 'weak-base', 'buffer'] as const).map((m) => (
              <button key={m} type="button" onClick={() => setIonicMode(m)} className={`px-3 py-1 rounded border ${ionicMode === m ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200' : 'border-slate-800 text-slate-400'}`}>{m}</button>
            ))}
            <label>K: <input type="number" step="1e-6" value={ionicK} onChange={(e) => setIonicK(Number(e.target.value) || 1e-5)} className="w-24 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" /></label>
            {ionicMode !== 'buffer' ? (
              <label>Conc C (M): <input type="number" step="1e-6" value={ionicC} onChange={(e) => setIonicC(Number(e.target.value) || 0.01)} className="w-24 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" /></label>
            ) : (
              <>
                <label>Salt: <input type="number" step="0.05" value={saltC} onChange={(e) => setSaltC(Number(e.target.value) || 0.1)} className="w-20 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" /></label>
                <label>Acid/Base: <input type="number" step="0.05" value={acidC} onChange={(e) => setAcidC(Number(e.target.value) || 0.1)} className="w-20 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" /></label>
              </>
            )}
          </div>
          {ionicRes.trapWarning && (
            <div className="rounded border border-amber-500/45 bg-amber-500/10 p-3 text-amber-200 font-medium">{ionicRes.trapWarning}</div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
            <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">pH = <strong className="text-cyan-300">{ionicRes.pH.toFixed(4)}</strong></div>
            <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">pOH = {ionicRes.pOH.toFixed(4)}</div>
            <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">[H⁺] = {ionicRes.hPlus.toExponential(3)} M</div>
            <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">α = {ionicRes.alphaPercent.toFixed(2)}% (Naive: {ionicRes.naiveApproxConc.toExponential(2)})</div>
          </div>
        </div>
      )}

      {/* 10. LIMITS & TAYLOR */}
      {activeTool === 'limits' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <input type="text" value={limExpr} onChange={(e) => setLimExpr(e.target.value)} className="flex-1 min-w-[200px] rounded border border-slate-700 bg-[#090D16] px-3 py-1.5 font-mono" />
            <input type="text" value={limVar} onChange={(e) => setLimVar(e.target.value || 'x')} className="w-16 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" />
            <input type="number" step="0.1" value={limPoint} onChange={(e) => setLimPoint(Number(e.target.value) || 0)} className="w-20 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" />
          </div>
          {limitRes && (
            <div className="space-y-3 font-mono">
              <div className="rounded border border-slate-800 bg-[#0D1320] p-3 flex flex-wrap gap-4">
                <span>LHL: <strong className="text-cyan-300">{limitRes.lhl.toFixed(6)}</strong></span>
                <span>RHL: <strong className="text-emerald-300">{limitRes.rhl.toFixed(6)}</strong></span>
                <span>Limit: <strong className="text-amber-300">{limitRes.dne ? 'DNE' : limitRes.limitValue?.toFixed(6)}</strong></span>
              </div>
              <div className="rounded border border-slate-800 bg-[#0D1320] p-3">
                <div className="text-slate-400 mb-1">4th-Order Taylor Polynomial P₄({limVar}):</div>
                <div className="text-purple-300 break-words">{limitRes.taylorPoly}</div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
