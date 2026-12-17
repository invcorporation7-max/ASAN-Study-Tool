import React, { useMemo, useState } from 'react';
import {
  DIMENSIONAL_QUANTITIES,
  analyzeAbg,
  analyzeBivariateStats,
  analyzeGroupedStatistics,
  analyzeRawStatistics,
  combineDimensions,
  computeCombinedGroupStats,
  derangements,
  formatDimVec,
  nCr,
  nPr,
  parseNumberList,
  solveBayesTheorem,
  solveBinomial,
  solveClinicalPhysiology,
  solveEnzymeKinetics,
  solveErrorPropagation,
  solveHardyWeinberg,
  solveNewtonRaphson,
  solveNormalDist,
  solvePoisson,
  solvePolynomial,
  solveNumericalIntegration,
} from '../engine/patternSolvers';

export type ExtraPatternTool = 'stats' | 'biomed' | 'prob' | 'errors' | 'poly-num';

export const PatternToolsExtra: React.FC<{ tool: ExtraPatternTool }> = ({ tool }) => {
  // 1. Statistics state
  const [statMode, setStatMode] = useState<'raw' | 'grouped' | 'bivariate' | 'combined'>('raw');
  const [rawList, setRawList] = useState('12, 15, 18, 20, 22, 24, 24, 28, 30, 45');
  const [groupedTxt, setGroupedTxt] = useState('0-10:4\n10-20:9\n20-30:15\n30-40:8\n40-50:4');
  const [biX, setBiX] = useState('1, 2, 3, 4, 5, 6');
  const [biY, setBiY] = useState('2.1, 3.9, 6.2, 7.8, 10.1, 12.2');
  const [combParams, setCombParams] = useState({ n1: 20, m1: 65, sd1: 5, n2: 30, m2: 75, sd2: 8 });

  // 2. BioMed state
  const [bioTool, setBioTool] = useState<'abg' | 'hwe' | 'enzyme' | 'clinical'>('abg');
  const [abgIn, setAbgIn] = useState({ ph: 7.24, paco2: 26, hco3: 11, na: 140, cl: 102, albumin: 4.0 });
  const [hweQ2, setHweQ2] = useState(0.09);
  const [hwePop, setHwePop] = useState(10000);
  const [enzIn, setEnzIn] = useState({
    vmax: 120,
    km: 15,
    substrateS: 30,
    inhibitorI: 10,
    ki: 10,
    inhibitionType: 'competitive' as 'none' | 'competitive' | 'non-competitive' | 'uncompetitive',
  });
  const [clinIn, setClinIn] = useState({
    sbp: 126, dbp: 82, hr: 72, sv: 70, age: 45, weight: 70, scr: 1.1, isFemale: false,
    na: 140, glucose: 95, bun: 14, vd: 35, cl: 4.2, cssTarget: 15, tau: 8,
  });

  // 3. Prob state
  const [probTool, setProbTool] = useState<'binom' | 'poisson' | 'normal' | 'bayes' | 'comb'>('binom');
  const [binN, setBinN] = useState(10);
  const [binP, setBinP] = useState(0.4);
  const [binK, setBinK] = useState(4);
  const [poisLam, setPoisLam] = useState(3.5);
  const [poisK, setPoisK] = useState(3);
  const [normMu, setNormMu] = useState(100);
  const [normSig, setNormSig] = useState(15);
  const [normLow, setNormLow] = useState(85);
  const [normHigh, setNormHigh] = useState(115);
  const [bayesPriors, setBayesPriors] = useState('0.3, 0.5, 0.2');
  const [bayesLik, setBayesLik] = useState('0.8, 0.4, 0.1');
  const [combN, setCombN] = useState(8);
  const [combR, setCombR] = useState(3);

  // 4. Error propagation & Dimensions
  const [errExpr, setErrExpr] = useState('4 * pi^2 * L / T^2');
  const [errVars, setErrVars] = useState([
    { name: 'L', value: 1.0, absError: 0.005 },
    { name: 'T', value: 2.0, absError: 0.01 },
  ]);
  const [dimKeyA, setDimKeyA] = useState('F');
  const [dimPowA, setDimPowA] = useState(1);
  const [dimKeyB, setDimKeyB] = useState('s');
  const [dimPowB, setDimPowB] = useState(1);

  // 5. Poly & Numerical Methods
  const [polyTool, setPolyTool] = useState<'poly' | 'simpson' | 'newton'>('poly');
  const [polyCoeffs, setPolyCoeffs] = useState('1, -6, 11, -6');
  const [numExpr, setNumExpr] = useState('exp(-x^2)');
  const [numA, setNumA] = useState(0);
  const [numB, setNumB] = useState(1);
  const [numN, setNumN] = useState(8);
  const [nrExpr, setNrExpr] = useState('x^3 - x - 2');
  const [nrX0, setNrX0] = useState(1.5);

  // Memos
  const rawStats = useMemo(() => analyzeRawStatistics(parseNumberList(rawList)), [rawList]);
  const groupedStats = useMemo(() => analyzeGroupedStatistics(groupedTxt), [groupedTxt]);
  const biStats = useMemo(
    () => analyzeBivariateStats(parseNumberList(biX), parseNumberList(biY)),
    [biX, biY]
  );
  const combStats = useMemo(
    () =>
      computeCombinedGroupStats(
        combParams.n1,
        combParams.m1,
        combParams.sd1,
        combParams.n2,
        combParams.m2,
        combParams.sd2
      ),
    [combParams]
  );

  const abgRes = useMemo(() => analyzeAbg(abgIn), [abgIn]);
  const hweRes = useMemo(() => solveHardyWeinberg({ recessiveHomoFreq: hweQ2 }), [hweQ2]);
  const enzRes = useMemo(() => solveEnzymeKinetics(enzIn), [enzIn]);
  const clinRes = useMemo(() => solveClinicalPhysiology(clinIn), [clinIn]);

  const binRes = useMemo(() => solveBinomial(binN, binP, binK), [binN, binP, binK]);
  const poisRes = useMemo(() => solvePoisson(poisLam, poisK), [poisLam, poisK]);
  const normRes = useMemo(() => solveNormalDist(normMu, normSig, normLow, normHigh), [normMu, normSig, normLow, normHigh]);
  const bayesRes = useMemo(
    () => solveBayesTheorem(parseNumberList(bayesPriors), parseNumberList(bayesLik)),
    [bayesPriors, bayesLik]
  );

  const errRes = useMemo(() => solveErrorPropagation(errExpr, errVars), [errExpr, errVars]);
  const dimRes = useMemo(
    () => combineDimensions([{ key: dimKeyA, power: dimPowA }, { key: dimKeyB, power: dimPowB }]),
    [dimKeyA, dimPowA, dimKeyB, dimPowB]
  );

  const polyRes = useMemo(() => solvePolynomial(parseNumberList(polyCoeffs)), [polyCoeffs]);
  const simpsonRes = useMemo(() => solveNumericalIntegration(numExpr, numA, numB, numN), [numExpr, numA, numB, numN]);
  const nrRes = useMemo(() => solveNewtonRaphson(nrExpr, nrX0, 1e-7, 12), [nrExpr, nrX0]);

  if (tool === 'stats') {
    return (
      <div className="space-y-4 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['raw', 'Raw Sample'],
              ['grouped', 'Grouped Bins'],
              ['bivariate', 'Bivariate (r & Regression)'],
              ['combined', 'Combined Two Groups'],
            ] as const
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setStatMode(id)}
              className={`px-3 py-1 rounded border ${
                statMode === id ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200' : 'border-slate-800 bg-[#090D16] text-slate-400'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {statMode === 'raw' && (
          <div className="space-y-3">
            <input
              type="text"
              value={rawList}
              onChange={(e) => setRawList(e.target.value)}
              className="w-full rounded border border-slate-700 bg-[#090D16] px-3 py-2 font-mono text-slate-100"
            />
            {rawStats && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    ['Count n', rawStats.n],
                    ['Mean (AM)', rawStats.am.toFixed(4)],
                    ['Median', rawStats.median.toFixed(4)],
                    ['Sample SD (s)', rawStats.sampleSD.toFixed(4)],
                    ['Pop SD (σ)', rawStats.popSD.toFixed(4)],
                    ['IQR (Q3−Q1)', rawStats.iqr.toFixed(4)],
                    ['Skewness g₁', rawStats.skewness.toFixed(4)],
                    ['Outliers', rawStats.outliers.length ? rawStats.outliers.join(', ') : 'None'],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="rounded border border-slate-800 bg-[#0D1320] p-2.5">
                      <div className="text-[11px] text-slate-400">{k}</div>
                      <div className="font-mono font-bold text-slate-100">{v}</div>
                    </div>
                  ))}
                </div>
                <div className="overflow-x-auto rounded border border-slate-800">
                  <table className="w-full text-left font-mono text-[11px]">
                    <thead className="bg-[#090D16] text-slate-400">
                      <tr>
                        <th className="p-2">#</th>
                        <th className="p-2">xᵢ</th>
                        <th className="p-2">xᵢ − x̄</th>
                        <th className="p-2">(xᵢ − x̄)²</th>
                        <th className="p-2">z-score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {rawStats.sorted.map((v, i) => (
                        <tr key={i} className="bg-[#0D1320]">
                          <td className="p-2 text-slate-500">{i + 1}</td>
                          <td className="p-2 text-cyan-300">{v}</td>
                          <td className="p-2">{(v - rawStats.am).toFixed(3)}</td>
                          <td className="p-2">{((v - rawStats.am) ** 2).toFixed(3)}</td>
                          <td className="p-2">{rawStats.zScores[i].toFixed(3)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {statMode === 'grouped' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <textarea
              rows={6}
              value={groupedTxt}
              onChange={(e) => setGroupedTxt(e.target.value)}
              className="md:col-span-4 rounded border border-slate-700 bg-[#090D16] p-2.5 font-mono text-slate-100"
            />
            {groupedStats && (
              <div className="md:col-span-8 space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="rounded border border-slate-800 bg-[#0D1320] p-2">Mean: <strong className="font-mono text-cyan-300">{groupedStats.mean.toFixed(3)}</strong></div>
                  <div className="rounded border border-slate-800 bg-[#0D1320] p-2">Median: <strong className="font-mono text-emerald-300">{groupedStats.median.toFixed(3)}</strong></div>
                  <div className="rounded border border-slate-800 bg-[#0D1320] p-2">Mode: <strong className="font-mono text-amber-300">{groupedStats.mode.toFixed(3)}</strong></div>
                  <div className="rounded border border-slate-800 bg-[#0D1320] p-2">SD: <strong className="font-mono text-slate-100">{groupedStats.sd.toFixed(3)}</strong></div>
                </div>
                <div className="overflow-x-auto rounded border border-slate-800">
                  <table className="w-full text-left font-mono text-[11px]">
                    <thead className="bg-[#090D16] text-slate-400">
                      <tr><th className="p-2">Bin</th><th className="p-2">xᵢ</th><th className="p-2">fᵢ</th><th className="p-2">fᵢxᵢ</th><th className="p-2">CF</th><th className="p-2">fᵢd²</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {groupedStats.classRows.map((r, i) => (
                        <tr key={i} className="bg-[#0D1320]">
                          <td className="p-2">{r.bin}</td><td className="p-2">{r.midpoint}</td><td className="p-2">{r.freq}</td>
                          <td className="p-2">{r.fx}</td><td className="p-2">{r.cf}</td><td className="p-2">{r.fd2.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {statMode === 'bivariate' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input type="text" value={biX} onChange={(e) => setBiX(e.target.value)} className="rounded border border-slate-700 bg-[#090D16] px-3 py-1.5 font-mono text-slate-100" />
              <input type="text" value={biY} onChange={(e) => setBiY(e.target.value)} className="rounded border border-slate-700 bg-[#090D16] px-3 py-1.5 font-mono text-slate-100" />
            </div>
            {biStats && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono">
                <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">Pearson r = <strong className="text-cyan-300">{biStats.r.toFixed(4)}</strong> (R² = {biStats.rSquared.toFixed(4)})</div>
                <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">Y on X: y = {biStats.slopeYOnX.toFixed(3)}x + {biStats.interceptYOnX.toFixed(3)}</div>
                <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">t-stat = {biStats.tStat.toFixed(3)}</div>
              </div>
            )}
          </div>
        )}

        {statMode === 'combined' && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {(Object.entries(combParams) as Array<[keyof typeof combParams, number]>).map(([k, val]) => (
                <label key={k} className="block">
                  <span className="text-[10px] text-slate-400 uppercase">{k}</span>
                  <input
                    type="number"
                    value={val}
                    onChange={(e) => setCombParams((p) => ({ ...p, [k]: Number(e.target.value) || 0 }))}
                    className="w-full rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono text-slate-100"
                  />
                </label>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2 font-mono">
              <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">Combined Mean: <strong className="text-cyan-300">{combStats.combinedMean.toFixed(4)}</strong></div>
              <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">Combined Var: <strong className="text-amber-300">{combStats.combinedVar.toFixed(4)}</strong></div>
              <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">Combined SD: <strong className="text-emerald-300">{combStats.combinedSD.toFixed(4)}</strong></div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (tool === 'biomed') {
    return (
      <div className="space-y-4 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['abg', 'ABG Acid-Base'],
              ['hwe', 'Hardy-Weinberg'],
              ['enzyme', 'Enzyme Kinetics'],
              ['clinical', 'Clinical / PK'],
            ] as const
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setBioTool(id)}
              className={`px-3 py-1 rounded border ${
                bioTool === id ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200' : 'border-slate-800 bg-[#090D16] text-slate-400'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {bioTool === 'abg' && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {(Object.entries(abgIn) as Array<[keyof typeof abgIn, number]>).map(([k, v]) => (
                <label key={k} className="block">
                  <span className="text-[10px] text-slate-400 uppercase">{k}</span>
                  <input
                    type="number"
                    step="0.01"
                    value={v}
                    onChange={(e) => setAbgIn((p) => ({ ...p, [k]: Number(e.target.value) || 0 }))}
                    className="w-full rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono text-slate-100"
                  />
                </label>
              ))}
            </div>
            <div className="rounded border border-emerald-500/35 bg-[#0D1320] p-3 space-y-1.5">
              <div className="font-bold text-emerald-300">{abgRes.phStatus} · {abgRes.primaryDisorder}</div>
              <div className="text-slate-300">{abgRes.compensation} (Winter: {abgRes.wintersExpected})</div>
              <div className="font-mono text-cyan-300">
                Anion Gap = {abgRes.anionGap.toFixed(1)} · Corrected AG = {abgRes.correctedAg.toFixed(1)} · Delta-Delta = {abgRes.deltaDelta !== null ? abgRes.deltaDelta.toFixed(2) : 'N/A'} ({abgRes.mixedNote})
              </div>
            </div>
          </div>
        )}

        {bioTool === 'hwe' && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-3">
              <label className="flex items-center gap-2">Recessive freq q²: <input type="number" step="0.01" value={hweQ2} onChange={(e) => setHweQ2(Math.max(0, Math.min(1, Number(e.target.value) || 0)))} className="w-24 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono text-slate-100" /></label>
              <label className="flex items-center gap-2">Population N: <input type="number" value={hwePop} onChange={(e) => setHwePop(Math.max(1, Number(e.target.value) || 1000))} className="w-28 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono text-slate-100" /></label>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono">
              <div className="rounded border border-slate-800 bg-[#0D1320] p-2">p = {hweRes.p.toFixed(4)}</div>
              <div className="rounded border border-slate-800 bg-[#0D1320] p-2">q = {hweRes.q.toFixed(4)}</div>
              <div className="rounded border border-slate-800 bg-[#0D1320] p-2">AA (p²) = {Math.round(hweRes.p2 * hwePop)}</div>
              <div className="rounded border border-slate-800 bg-[#0D1320] p-2">Aa (2pq) = {Math.round(hweRes.twoPq * hwePop)}</div>
              <div className="rounded border border-slate-800 bg-[#0D1320] p-2">aa (q²) = {Math.round(hweRes.q2 * hwePop)}</div>
            </div>
          </div>
        )}

        {bioTool === 'enzyme' && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2 items-center">
              <select
                value={enzIn.inhibitionType}
                onChange={(e) => setEnzIn((p) => ({ ...p, inhibitionType: e.target.value as typeof p.inhibitionType }))}
                className="rounded border border-slate-700 bg-[#090D16] px-2.5 py-1 text-slate-100"
              >
                <option value="none">No Inhibitor</option>
                <option value="competitive">Competitive</option>
                <option value="non-competitive">Non-Competitive</option>
                <option value="uncompetitive">Uncompetitive</option>
              </select>
              <div className="font-mono text-cyan-300">
                Vmax_app = {enzRes.vmaxApp.toFixed(2)} · Km_app = {enzRes.kmApp.toFixed(2)} · v₀ = {enzRes.v0.toFixed(2)} · Inhibition = {enzRes.fractionalInhibitionPct.toFixed(1)}%
              </div>
            </div>
            <div className="overflow-x-auto rounded border border-slate-800">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="bg-[#090D16] text-slate-400">
                  <tr><th className="p-2">[S]</th><th className="p-2">v₀</th><th className="p-2">1/[S]</th><th className="p-2">1/v₀</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {enzRes.sweep.map((r, i) => (
                    <tr key={i} className="bg-[#0D1320]">
                      <td className="p-2">{r.s.toFixed(2)}</td><td className="p-2 text-cyan-300">{r.v.toFixed(2)}</td>
                      <td className="p-2">{r.invS.toFixed(4)}</td><td className="p-2">{r.invV.toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {bioTool === 'clinical' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono">
            <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">MAP: <strong>{clinRes.map.toFixed(1)} mmHg</strong></div>
            <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">Pulse Pressure: <strong>{clinRes.pp.toFixed(1)} mmHg</strong></div>
            <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">Cardiac Output: <strong>{clinRes.cardiacOutputLMin.toFixed(2)} L/min</strong></div>
            <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">CrCl (Cockcroft): <strong>{clinRes.crCl.toFixed(1)} mL/min</strong></div>
            <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">Serum Osm: <strong>{clinRes.serumOsm.toFixed(1)} mOsm/kg</strong></div>
            <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5">PK t½: <strong>{clinRes.tHalf.toFixed(2)} h</strong> (LD: {clinRes.loadingDose.toFixed(0)} mg)</div>
          </div>
        )}
      </div>
    );
  }

  if (tool === 'prob') {
    return (
      <div className="space-y-4 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['binom', 'Binomial'],
              ['poisson', 'Poisson'],
              ['normal', 'Normal (Z-score)'],
              ['bayes', "Bayes' Theorem"],
              ['comb', 'nCr / nPr / !n'],
            ] as const
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setProbTool(id)}
              className={`px-3 py-1 rounded border ${
                probTool === id ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200' : 'border-slate-800 bg-[#090D16] text-slate-400'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {probTool === 'binom' && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-3">
              <label>n: <input type="number" value={binN} onChange={(e) => setBinN(Math.max(1, Math.min(30, Number(e.target.value) || 1)))} className="w-16 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" /></label>
              <label>p: <input type="number" step="0.05" value={binP} onChange={(e) => setBinP(Math.max(0, Math.min(1, Number(e.target.value) || 0)))} className="w-20 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" /></label>
              <label>k: <input type="number" value={binK} onChange={(e) => setBinK(Math.max(0, Number(e.target.value) || 0))} className="w-16 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" /></label>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
              <div className="rounded border border-slate-800 bg-[#0D1320] p-2">P(X={binK}) = <strong className="text-cyan-300">{binRes.pExact.toFixed(5)}</strong></div>
              <div className="rounded border border-slate-800 bg-[#0D1320] p-2">P(X≤{binK}) = {binRes.pLe.toFixed(5)}</div>
              <div className="rounded border border-slate-800 bg-[#0D1320] p-2">P(X≥{binK}) = {binRes.pGe.toFixed(5)}</div>
              <div className="rounded border border-slate-800 bg-[#0D1320] p-2">μ={binRes.mean.toFixed(2)}, σ={binRes.sd.toFixed(2)}</div>
            </div>
          </div>
        )}

        {probTool === 'poisson' && (
          <div className="space-y-3">
            <div className="flex gap-3">
              <label>λ: <input type="number" step="0.5" value={poisLam} onChange={(e) => setPoisLam(Math.max(0.1, Number(e.target.value) || 1))} className="w-20 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" /></label>
              <label>k: <input type="number" value={poisK} onChange={(e) => setPoisK(Math.max(0, Number(e.target.value) || 0))} className="w-16 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" /></label>
            </div>
            <div className="grid grid-cols-3 gap-2 font-mono">
              <div className="rounded border border-slate-800 bg-[#0D1320] p-2">P(X={poisK}) = <strong className="text-cyan-300">{poisRes.pExact.toFixed(5)}</strong></div>
              <div className="rounded border border-slate-800 bg-[#0D1320] p-2">P(X≤{poisK}) = {poisRes.pLe.toFixed(5)}</div>
              <div className="rounded border border-slate-800 bg-[#0D1320] p-2">P(X≥{poisK}) = {poisRes.pGe.toFixed(5)}</div>
            </div>
          </div>
        )}

        {probTool === 'normal' && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <label>μ: <input type="number" value={normMu} onChange={(e) => setNormMu(Number(e.target.value) || 0)} className="w-16 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" /></label>
              <label>σ: <input type="number" value={normSig} onChange={(e) => setNormSig(Math.max(0.01, Number(e.target.value) || 1))} className="w-16 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" /></label>
              <label>Low: <input type="number" value={normLow} onChange={(e) => setNormLow(Number(e.target.value) || 0)} className="w-16 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" /></label>
              <label>High: <input type="number" value={normHigh} onChange={(e) => setNormHigh(Number(e.target.value) || 0)} className="w-16 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" /></label>
            </div>
            <div className="rounded border border-slate-800 bg-[#0D1320] p-3 font-mono">
              P({normLow} ≤ X ≤ {normHigh}) = <strong className="text-cyan-300">{(normRes.probBetween * 100).toFixed(3)}%</strong> · z = [{normRes.zLow.toFixed(2)}, {normRes.zHigh.toFixed(2)}]
            </div>
          </div>
        )}

        {probTool === 'bayes' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label>Priors P(Hᵢ): <input type="text" value={bayesPriors} onChange={(e) => setBayesPriors(e.target.value)} className="w-full rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" /></label>
              <label>Likelihoods P(E|Hᵢ): <input type="text" value={bayesLik} onChange={(e) => setBayesLik(e.target.value)} className="w-full rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" /></label>
            </div>
            <div className="rounded border border-slate-800 bg-[#0D1320] p-2.5 font-mono">
              Marginal P(E) = {bayesRes.marginalEvidence.toFixed(5)} · Posteriors: {bayesRes.posteriors.map((p, i) => `H${i + 1}=${(p * 100).toFixed(2)}%`).join(' | ')}
            </div>
          </div>
        )}

        {probTool === 'comb' && (
          <div className="space-y-3">
            <div className="flex gap-3">
              <label>n: <input type="number" value={combN} onChange={(e) => setCombN(Math.max(0, Math.min(20, Number(e.target.value) || 0)))} className="w-20 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" /></label>
              <label>r: <input type="number" value={combR} onChange={(e) => setCombR(Math.max(0, Math.min(combN, Number(e.target.value) || 0)))} className="w-20 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" /></label>
            </div>
            <div className="grid grid-cols-3 gap-2 font-mono">
              <div className="rounded border border-slate-800 bg-[#0D1320] p-2">nCr = {nCr(combN, combR)}</div>
              <div className="rounded border border-slate-800 bg-[#0D1320] p-2">nPr = {nPr(combN, combR)}</div>
              <div className="rounded border border-slate-800 bg-[#0D1320] p-2">Derangements !{combN} = {derangements(combN)}</div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (tool === 'errors') {
    return (
      <div className="space-y-4 text-xs">
        <div className="rounded-lg border border-slate-800 bg-[#0D1320] p-3 space-y-3">
          <div className="font-semibold text-cyan-300">Multivariable Error Propagation</div>
          <input
            type="text"
            value={errExpr}
            onChange={(e) => setErrExpr(e.target.value)}
            className="w-full rounded border border-slate-700 bg-[#090D16] px-3 py-1.5 font-mono text-slate-100"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {errVars.map((v, idx) => (
              <div key={idx} className="grid grid-cols-3 gap-1.5 bg-[#090D16] p-2 rounded border border-slate-800">
                <input type="text" value={v.name} onChange={(e) => setErrVars((p) => p.map((x, i) => i === idx ? { ...x, name: e.target.value } : x))} className="rounded border border-slate-700 bg-[#111827] px-2 py-1 font-mono text-cyan-300" />
                <input type="number" step="any" value={v.value} onChange={(e) => setErrVars((p) => p.map((x, i) => i === idx ? { ...x, value: Number(e.target.value) || 0 } : x))} className="rounded border border-slate-700 bg-[#111827] px-2 py-1 font-mono" />
                <input type="number" step="any" value={v.absError} onChange={(e) => setErrVars((p) => p.map((x, i) => i === idx ? { ...x, absError: Number(e.target.value) || 0 } : x))} className="rounded border border-slate-700 bg-[#111827] px-2 py-1 font-mono text-amber-300" />
              </div>
            ))}
          </div>
          {errRes && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono">
              <div className="rounded border border-slate-800 bg-[#090D16] p-2">Nominal f₀ = {errRes.nominal.toFixed(5)}</div>
              <div className="rounded border border-slate-800 bg-[#090D16] p-2">Max Δf = ±{errRes.maxError.toFixed(5)} ({errRes.relMaxPct.toFixed(2)}%)</div>
              <div className="rounded border border-slate-800 bg-[#090D16] p-2">RMS σf = ±{errRes.rmsError.toFixed(5)} ({errRes.relRmsPct.toFixed(2)}%)</div>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#0D1320] p-3 space-y-2">
          <div className="font-semibold text-amber-300">Dimensional Analysis Combiner ([M, L, T, I, Θ])</div>
          <div className="flex flex-wrap items-center gap-2">
            <select value={dimKeyA} onChange={(e) => setDimKeyA(e.target.value)} className="rounded border border-slate-700 bg-[#090D16] px-2 py-1 text-slate-100">
              {Object.entries(DIMENSIONAL_QUANTITIES).map(([k, q]) => <option key={k} value={k}>{k} ({q.name})</option>)}
            </select>
            <span>^</span>
            <input type="number" value={dimPowA} onChange={(e) => setDimPowA(Number(e.target.value) || 0)} className="w-14 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" />
            <span>×</span>
            <select value={dimKeyB} onChange={(e) => setDimKeyB(e.target.value)} className="rounded border border-slate-700 bg-[#090D16] px-2 py-1 text-slate-100">
              {Object.entries(DIMENSIONAL_QUANTITIES).map(([k, q]) => <option key={k} value={k}>{k} ({q.name})</option>)}
            </select>
            <span>^</span>
            <input type="number" value={dimPowB} onChange={(e) => setDimPowB(Number(e.target.value) || 0)} className="w-14 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" />
            <span className="font-mono text-cyan-300 font-bold ml-2">{formatDimVec(dimRes.dim)}</span>
            <span className="text-emerald-300">Matches: {dimRes.matches.join(', ') || 'Derived dimension'}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-xs">
      <div className="flex gap-1.5">
        {(
          [
            ['poly', 'Polynomial Roots (Durand-Kerner)'],
            ['simpson', "Simpson's 1/3 Rule"],
            ['newton', 'Newton-Raphson Iterations'],
          ] as const
        ).map(([id, lbl]) => (
          <button
            key={id}
            type="button"
            onClick={() => setPolyTool(id)}
            className={`px-3 py-1 rounded border ${
              polyTool === id ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200' : 'border-slate-800 bg-[#090D16] text-slate-400'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {polyTool === 'poly' && (
        <div className="space-y-3">
          <input type="text" value={polyCoeffs} onChange={(e) => setPolyCoeffs(e.target.value)} className="w-full rounded border border-slate-700 bg-[#090D16] px-3 py-1.5 font-mono" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono">
            {polyRes.roots.map((rt, i) => (
              <div key={i} className="rounded border border-slate-800 bg-[#0D1320] p-2">
                Root {i + 1}: <strong className="text-cyan-300">{rt.text}</strong> (|z| = {rt.modulus.toFixed(4)})
              </div>
            ))}
          </div>
        </div>
      )}

      {polyTool === 'simpson' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <input type="text" value={numExpr} onChange={(e) => setNumExpr(e.target.value)} className="w-48 rounded border border-slate-700 bg-[#090D16] px-2.5 py-1 font-mono" />
            <input type="number" value={numA} onChange={(e) => setNumA(Number(e.target.value) || 0)} className="w-16 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" />
            <input type="number" value={numB} onChange={(e) => setNumB(Number(e.target.value) || 0)} className="w-16 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" />
            <input type="number" value={numN} onChange={(e) => setNumN(Math.max(2, Number(e.target.value) || 8))} className="w-16 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" />
            <span className="font-mono text-emerald-300 py-1">
              Simpson = {simpsonRes.simpson.toFixed(6)} · Trap = {simpsonRes.trapezoidal.toFixed(6)}
            </span>
          </div>
          <div className="overflow-x-auto rounded border border-slate-800">
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="bg-[#090D16] text-slate-400"><tr><th className="p-2">i</th><th className="p-2">xᵢ</th><th className="p-2">f(xᵢ)</th><th className="p-2">wᵢ</th><th className="p-2">wᵢ·f(xᵢ)</th></tr></thead>
              <tbody className="divide-y divide-slate-800">
                {simpsonRes.rows.map((r) => (
                  <tr key={r.i} className="bg-[#0D1320]">
                    <td className="p-2">{r.i}</td><td className="p-2">{r.x.toFixed(4)}</td><td className="p-2 text-cyan-300">{r.fx.toFixed(5)}</td>
                    <td className="p-2">{r.simpsonWeight}</td><td className="p-2">{r.weightedTerm.toFixed(5)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {polyTool === 'newton' && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <input type="text" value={nrExpr} onChange={(e) => setNrExpr(e.target.value)} className="w-48 rounded border border-slate-700 bg-[#090D16] px-2.5 py-1 font-mono" />
            <input type="number" step="0.1" value={nrX0} onChange={(e) => setNrX0(Number(e.target.value) || 1)} className="w-20 rounded border border-slate-700 bg-[#090D16] px-2 py-1 font-mono" />
            <span className="font-mono text-emerald-300 py-1">Root ≈ {nrRes.root.toFixed(7)}</span>
          </div>
          <div className="overflow-x-auto rounded border border-slate-800">
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="bg-[#090D16] text-slate-400"><tr><th className="p-2">Iter</th><th className="p-2">xₙ</th><th className="p-2">f(xₙ)</th><th className="p-2">f′(xₙ)</th><th className="p-2">xₙ₊₁</th><th className="p-2">Error</th></tr></thead>
              <tbody className="divide-y divide-slate-800">
                {nrRes.log.map((l) => (
                  <tr key={l.iter} className="bg-[#0D1320]">
                    <td className="p-2">{l.iter}</td><td className="p-2">{l.x.toFixed(6)}</td><td className="p-2">{l.fx.toExponential(2)}</td>
                    <td className="p-2">{l.dfx.toFixed(4)}</td><td className="p-2 text-cyan-300">{l.nextX.toFixed(6)}</td><td className="p-2">{l.error.toExponential(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
