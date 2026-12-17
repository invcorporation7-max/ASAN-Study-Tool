import { evalAst, parseExpr } from './ast';

export function parseNumberList(raw: string): number[] {
  return raw
    .split(/[\s,;]+/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n));
}

export interface RawStatsResult {
  n: number;
  sorted: number[];
  sum: number;
  sumSq: number;
  min: number;
  max: number;
  range: number;
  midrange: number;
  mean: number;
  am: number;
  gm: number | null;
  hm: number | null;
  rms: number;
  median: number;
  q1: number;
  q3: number;
  iqr: number;
  lowerFence: number;
  upperFence: number;
  outliers: number[];
  p10: number;
  p90: number;
  modes: number[];
  mdFromMean: number;
  mdFromMedian: number;
  popVariance: number;
  sampleVariance: number;
  popSD: number;
  sampleSD: number;
  cvPercent: number;
  sem: number;
  skewness: number;
  excessKurtosis: number;
  zScores: number[];
}

function percentileSorted(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = p * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const frac = idx - lo;
  return sorted[lo] * (1 - frac) + sorted[hi] * frac;
}

export function analyzeRawStatistics(values: number[]): RawStatsResult | null {
  if (values.length === 0) return null;
  const n = values.length;
  const sorted = [...values].sort((a, b) => a - b);
  const sum = values.reduce((a, b) => a + b, 0);
  const sumSq = values.reduce((a, b) => a + b * b, 0);
  const mean = sum / n;
  const min = sorted[0];
  const max = sorted[n - 1];
  const range = max - min;
  const midrange = 0.5 * (min + max);
  const gm = values.every((v) => v > 0) ? Math.exp(values.reduce((a, b) => a + Math.log(b), 0) / n) : null;
  const hm = values.every((v) => v !== 0) ? n / values.reduce((a, b) => a + 1 / b, 0) : null;
  const rms = Math.sqrt(sumSq / n);
  const median = percentileSorted(sorted, 0.5);
  const q1 = percentileSorted(sorted, 0.25);
  const q3 = percentileSorted(sorted, 0.75);
  const iqr = q3 - q1;
  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  const outliers = sorted.filter((v) => v < lowerFence || v > upperFence);
  const p10 = percentileSorted(sorted, 0.1);
  const p90 = percentileSorted(sorted, 0.9);

  const freqMap = new Map<number, number>();
  let maxFreq = 0;
  for (const v of values) {
    const c = (freqMap.get(v) || 0) + 1;
    freqMap.set(v, c);
    if (c > maxFreq) maxFreq = c;
  }
  const modes = maxFreq > 1 ? Array.from(freqMap.entries()).filter(([, c]) => c === maxFreq).map(([v]) => v) : [];

  const mdFromMean = values.reduce((a, b) => a + Math.abs(b - mean), 0) / n;
  const mdFromMedian = values.reduce((a, b) => a + Math.abs(b - median), 0) / n;
  const m2 = values.reduce((a, b) => a + Math.pow(b - mean, 2), 0);
  const popVariance = m2 / n;
  const sampleVariance = n > 1 ? m2 / (n - 1) : 0;
  const popSD = Math.sqrt(popVariance);
  const sampleSD = Math.sqrt(sampleVariance);
  const cvPercent = Math.abs(mean) > 1e-12 ? (popSD / Math.abs(mean)) * 100 : 0;
  const sem = sampleSD / Math.sqrt(n);
  const m3 = values.reduce((a, b) => a + Math.pow(b - mean, 3), 0) / n;
  const m4 = values.reduce((a, b) => a + Math.pow(b - mean, 4), 0) / n;
  const skewness = popSD > 1e-12 ? m3 / Math.pow(popSD, 3) : 0;
  const excessKurtosis = popSD > 1e-12 ? m4 / Math.pow(popSD, 4) - 3 : 0;
  const zScores = values.map((v) => (popSD > 1e-12 ? (v - mean) / popSD : 0));

  return {
    n, sorted, sum, sumSq, min, max, range, midrange, mean, am: mean, gm, hm, rms,
    median, q1, q3, iqr, lowerFence, upperFence, outliers, p10, p90, modes,
    mdFromMean, mdFromMedian, popVariance, sampleVariance, popSD, sampleSD,
    cvPercent, sem, skewness, excessKurtosis, zScores,
  };
}

export interface GroupedStatsResult {
  totalN: number;
  mean: number;
  median: number;
  mode: number;
  variance: number;
  sd: number;
  classRows: Array<{ label: string; bin: string; midpoint: number; freq: number; fx: number; cf: number; fd2: number }>;
}

export function analyzeGroupedStatistics(text: string): GroupedStatsResult | null {
  const lines = text.split('\n').map((s) => s.trim()).filter(Boolean);
  const bins: Array<{ label: string; low: number; high: number; mid: number; freq: number }> = [];
  for (const ln of lines) {
    const rangeM = ln.match(/^(-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)\s*[:=,\s]+(\d+(?:\.\d+)?)$/);
    if (rangeM) {
      const low = Number(rangeM[1]);
      const high = Number(rangeM[2]);
      bins.push({ label: `${low}–${high}`, low, high, mid: 0.5 * (low + high), freq: Number(rangeM[3]) });
      continue;
    }
    const midM = ln.match(/^(-?\d+(?:\.\d+)?)\s*[:=,\s]+(\d+(?:\.\d+)?)$/);
    if (midM) {
      const mid = Number(midM[1]);
      bins.push({ label: `${mid}`, low: mid - 0.5, high: mid + 0.5, mid, freq: Number(midM[2]) });
    }
  }
  if (bins.length === 0) return null;
  const totalN = bins.reduce((a, b) => a + b.freq, 0);
  if (totalN <= 0) return null;
  const mean = bins.reduce((a, b) => a + b.mid * b.freq, 0) / totalN;

  let cf = 0;
  const classRows = bins.map((b) => {
    cf += b.freq;
    return { label: b.label, bin: b.label, midpoint: b.mid, freq: b.freq, fx: b.mid * b.freq, cf, fd2: b.freq * Math.pow(b.mid - mean, 2) };
  });

  const medIdx = classRows.findIndex((r) => r.cf >= totalN / 2);
  const mBin = bins[Math.max(0, medIdx)];
  const prevCf = medIdx > 0 ? classRows[medIdx - 1].cf : 0;
  const median = mBin.low + ((totalN / 2 - prevCf) / Math.max(1e-9, mBin.freq)) * (mBin.high - mBin.low);

  let modalIdx = 0;
  bins.forEach((b, i) => {
    if (b.freq > bins[modalIdx].freq) modalIdx = i;
  });
  const modBin = bins[modalIdx];
  const f1 = modBin.freq;
  const f0 = modalIdx > 0 ? bins[modalIdx - 1].freq : 0;
  const f2 = modalIdx < bins.length - 1 ? bins[modalIdx + 1].freq : 0;
  const denom = 2 * f1 - f0 - f2;
  const mode = modBin.low + (denom !== 0 ? ((f1 - f0) / denom) * (modBin.high - modBin.low) : 0);
  const variance = classRows.reduce((a, r) => a + r.fd2, 0) / totalN;
  return { totalN, mean, median, mode, variance, sd: Math.sqrt(variance), classRows };
}

export function analyzeBivariateStats(xRaw: string | number[], yRaw: string | number[]) {
  const xs = Array.isArray(xRaw) ? xRaw : parseNumberList(xRaw);
  const ys = Array.isArray(yRaw) ? yRaw : parseNumberList(yRaw);
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return null;
  const x = xs.slice(0, n);
  const y = ys.slice(0, n);
  const mx = x.reduce((a, b) => a + b, 0) / n;
  const my = y.reduce((a, b) => a + b, 0) / n;
  let sxx = 0, syy = 0, sxy = 0;
  for (let i = 0; i < n; i++) {
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
    sxy += (x[i] - mx) * (y[i] - my);
  }
  const r = Math.sqrt(sxx * syy) > 1e-12 ? sxy / Math.sqrt(sxx * syy) : 0;
  const slopeYOnX = sxx > 1e-12 ? sxy / sxx : 0;
  const interceptYOnX = my - slopeYOnX * mx;
  const slopeXOnY = syy > 1e-12 ? sxy / syy : 0;
  const interceptXOnY = mx - slopeXOnY * my;
  const tStat = n > 2 && Math.abs(r) < 1 ? r * Math.sqrt((n - 2) / (1 - r * r)) : 0;
  return { n, mx, my, r, rSquared: r * r, covPop: sxy / n, covSample: sxy / (n - 1), slopeYOnX, interceptYOnX, slopeXOnY, interceptXOnY, tStat };
}

export function computeCombinedGroupStats(n1: number, mean1: number, sd1: number, n2: number, mean2: number, sd2: number) {
  const totalN = Math.max(1, n1 + n2);
  const combinedMean = (n1 * mean1 + n2 * mean2) / totalN;
  const d1 = mean1 - combinedMean;
  const d2 = mean2 - combinedMean;
  const combinedVar = (n1 * (sd1 * sd1 + d1 * d1) + n2 * (sd2 * sd2 + d2 * d2)) / totalN;
  return { combinedMean, combinedVar, combinedSD: Math.sqrt(combinedVar), d1, d2 };
}

export function analyzeAbg(p: { ph: number; paco2: number; hco3: number; na: number; cl: number; albumin: number }) {
  const phStatus = p.ph < 7.35 ? 'Acidemia' : p.ph > 7.45 ? 'Alkalemia' : 'Normal pH';
  const primary =
    p.ph < 7.4
      ? p.hco3 < 22 ? 'Metabolic Acidosis' : 'Respiratory Acidosis'
      : p.hco3 > 26 ? 'Metabolic Alkalosis' : 'Respiratory Alkalosis';
  const expectedPaco2 = 1.5 * p.hco3 + 8;
  const compensation = Math.abs(p.paco2 - expectedPaco2) <= 2 ? 'Adequately Compensated' : p.paco2 > expectedPaco2 ? 'Concurrent Resp Acidosis' : 'Concurrent Resp Alkalosis';
  const agObserved = p.na - (p.cl + p.hco3);
  const agCorrected = agObserved + 2.5 * (4.0 - p.albumin);
  const deltaRatio = Math.abs(24 - p.hco3) > 1e-6 ? (agCorrected - 12) / (24 - p.hco3) : 0;
  return {
    phStatus,
    primary,
    primaryDisorder: primary,
    expectedPaco2,
    wintersExpected: expectedPaco2,
    compensation,
    agObserved,
    anionGap: agObserved,
    agCorrected,
    correctedAg: agCorrected,
    deltaRatio,
    deltaDelta: deltaRatio,
    mixedNote: compensation,
  };
}

export function solveHardyWeinberg(p: { dominantFreq?: number; recessiveHomoFreq?: number; pInput?: number }) {
  let pFreq = p.pInput ?? 0.6;
  if (p.recessiveHomoFreq !== undefined && p.recessiveHomoFreq >= 0 && p.recessiveHomoFreq <= 1) {
    const q = Math.sqrt(p.recessiveHomoFreq);
    pFreq = 1 - q;
  } else if (p.dominantFreq !== undefined && p.dominantFreq >= 0 && p.dominantFreq <= 1) {
    const q = Math.sqrt(Math.max(0, 1 - p.dominantFreq));
    pFreq = 1 - q;
  }
  const qFreq = 1 - pFreq;
  const p2 = pFreq * pFreq;
  const twoPQ = 2 * pFreq * qFreq;
  const q2 = qFreq * qFreq;
  const carrierAmongUnaffected = p2 + twoPQ > 0 ? twoPQ / (p2 + twoPQ) : 0;
  return {
    pFreq,
    p: pFreq,
    qFreq,
    q: qFreq,
    p2,
    twoPQ,
    twoPq: twoPQ,
    q2,
    carrierAmongUnaffected,
  };
}

export function solveEnzymeKinetics(p: {
  vmax: number;
  km: number;
  substrateS: number;
  inhibitorI: number;
  ki: number;
  inhibitionType: 'none' | 'competitive' | 'non-competitive' | 'uncompetitive';
}) {
  const alpha = p.ki > 0 ? 1 + p.inhibitorI / p.ki : 1;
  let vmaxApp = p.vmax;
  let kmApp = p.km;
  if (p.inhibitionType === 'competitive') kmApp = p.km * alpha;
  else if (p.inhibitionType === 'non-competitive') vmaxApp = p.vmax / alpha;
  else if (p.inhibitionType === 'uncompetitive') {
    vmaxApp = p.vmax / alpha;
    kmApp = p.km / alpha;
  }
  const v0 = (vmaxApp * p.substrateS) / Math.max(1e-12, kmApp + p.substrateS);
  const vUninhibited = (p.vmax * p.substrateS) / Math.max(1e-12, p.km + p.substrateS);
  const inhibitionPct = vUninhibited > 0 ? Math.max(0, ((vUninhibited - v0) / vUninhibited) * 100) : 0;
  const sweep = [5, 10, 15, 20, 30, 50, 80].map((s) => ({
    s,
    v: (vmaxApp * s) / Math.max(1e-12, kmApp + s),
    invS: 1 / s,
    invV: (kmApp + s) / Math.max(1e-12, vmaxApp * s),
  }));
  return {
    vmaxApp,
    kmApp,
    v0,
    invVmax: 1 / Math.max(1e-12, vmaxApp),
    negInvKm: -1 / Math.max(1e-12, kmApp),
    inhibitionPct,
    fractionalInhibitionPct: inhibitionPct,
    sweep,
  };
}

export function solveClinicalPhysiology(p: {
  sbp: number;
  dbp: number;
  hr: number;
  sv: number;
  age: number;
  weightKg?: number;
  weight?: number;
  scr: number;
  female?: boolean;
  isFemale?: boolean;
  na: number;
  glucose: number;
  bun: number;
  tHalf?: number;
  vd: number;
  cl: number;
  css?: number;
  cssTarget?: number;
  tau: number;
}) {
  const weightKg = p.weightKg ?? p.weight ?? 70;
  const female = p.female ?? p.isFemale ?? false;
  const tHalf = p.tHalf ?? 6;
  const css = p.css ?? p.cssTarget ?? 10;
  const map = p.dbp + (p.sbp - p.dbp) / 3;
  const pp = p.sbp - p.dbp;
  const co = (p.hr * p.sv) / 1000;
  const crcl = (((140 - p.age) * weightKg) / Math.max(0.1, 72 * p.scr)) * (female ? 0.85 : 1);
  const osmolarity = 2 * p.na + p.glucose / 18 + p.bun / 2.8;
  const ke = Math.LN2 / Math.max(0.01, tHalf);
  const steadyStateH = 5 * tHalf;
  const loadingDose = css * p.vd;
  const maintenanceDose = p.cl * css * p.tau;
  return {
    map,
    pp,
    co,
    cardiacOutputLMin: co,
    crcl,
    crCl: crcl,
    osmolarity,
    serumOsm: osmolarity,
    ke,
    steadyStateH,
    loadingDose,
    maintenanceDose,
    tHalf,
  };
}

export function nCr(n: number, r: number): number {
  if (r < 0 || r > n) return 0;
  let k = Math.min(r, n - r);
  let res = 1;
  for (let i = 1; i <= k; i++) res = (res * (n - k + i)) / i;
  return Math.round(res);
}

export function nPr(n: number, r: number): number {
  if (r < 0 || r > n) return 0;
  let res = 1;
  for (let i = 0; i < r; i++) res *= n - i;
  return Math.round(res);
}

export function derangements(n: number): number {
  const capped = Math.max(0, Math.min(20, Math.round(n)));
  if (capped === 0) return 1;
  if (capped === 1) return 0;
  let a = 1, b = 0;
  for (let i = 2; i <= capped; i++) {
    const next = (i - 1) * (a + b);
    a = b;
    b = next;
  }
  return b;
}

export function normalCdf(z: number): number {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const p = 0.3275911;
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429;
  const t = 1 / (1 + p * x);
  const erf = 1 - (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t) * Math.exp(-x * x);
  return 0.5 * (1 + sign * erf);
}

export function solveBinomial(n: number, p: number, k: number) {
  const pmf: Array<{ k: number; p: number; cdf: number }> = [];
  let cum = 0;
  for (let i = 0; i <= n; i++) {
    const prob = nCr(n, i) * Math.pow(p, i) * Math.pow(1 - p, n - i);
    cum += prob;
    pmf.push({ k: i, p: prob, cdf: cum });
  }
  const exact = pmf[k]?.p ?? 0;
  const le = pmf[k]?.cdf ?? 0;
  const ge = pmf.slice(k).reduce((a, b) => a + b.p, 0);
  return { exact, pExact: exact, le, pLe: le, ge, pGe: ge, mean: n * p, sd: Math.sqrt(n * p * (1 - p)), pmf };
}

export function solvePoisson(lambda: number, k: number) {
  const maxK = Math.max(20, Math.ceil(lambda + 4 * Math.sqrt(lambda)));
  const pmf: Array<{ k: number; p: number; cdf: number }> = [];
  let cur = Math.exp(-lambda);
  let cum = 0;
  for (let i = 0; i <= maxK; i++) {
    if (i > 0) cur = (cur * lambda) / i;
    cum += cur;
    pmf.push({ k: i, p: cur, cdf: cum });
  }
  const exact = pmf[k]?.p ?? 0;
  const le = pmf[k]?.cdf ?? 0;
  const ge = Math.max(0, 1 - (k > 0 ? pmf[k - 1]?.cdf ?? 0 : 0));
  return { exact, pExact: exact, le, pLe: le, ge, pGe: ge, pmf };
}

export function solveNormalDist(mu: number, sigma: number, xLow: number, xHigh: number) {
  const s = Math.max(1e-9, sigma);
  const zLow = (xLow - mu) / s;
  const zHigh = (xHigh - mu) / s;
  const probBetween = Math.max(0, normalCdf(zHigh) - normalCdf(zLow));
  return { probBetween, zLow, zHigh, rule68: [mu - s, mu + s], rule95: [mu - 2 * s, mu + 2 * s] };
}

export function solveBayesTheorem(priors: number[], likelihoods: number[]) {
  const products = priors.map((p, i) => p * (likelihoods[i] ?? 0));
  const marginal = products.reduce((a, b) => a + b, 0);
  const posteriors = products.map((pr) => (marginal > 0 ? pr / marginal : 0));
  return { marginal, marginalEvidence: marginal, products, posteriors };
}

export function solveErrorPropagation(exprStr: string, vars: Array<{ name: string; value: number; absError: number }>) {
  const ast = parseExpr(exprStr);
  const baseEnv: Record<string, number> = {};
  vars.forEach((v) => (baseEnv[v.name] = v.value));
  const nominal = evalAst(ast, baseEnv);

  const breakdown = vars.map((v) => {
    const h = 1e-6 * Math.max(1, Math.abs(v.value));
    const fPlus = evalAst(ast, { ...baseEnv, [v.name]: v.value + h });
    const fMinus = evalAst(ast, { ...baseEnv, [v.name]: v.value - h });
    const partial = (fPlus - fMinus) / (2 * h);
    const termMax = Math.abs(partial) * v.absError;
    return { ...v, partial, termMax, termSq: termMax * termMax };
  });

  const maxError = breakdown.reduce((a, b) => a + b.termMax, 0);
  const rmsError = Math.sqrt(breakdown.reduce((a, b) => a + b.termSq, 0));
  const relPercentMax = Math.abs(nominal) > 1e-12 ? (maxError / Math.abs(nominal)) * 100 : 0;
  const relRmsPct = Math.abs(nominal) > 1e-12 ? (rmsError / Math.abs(nominal)) * 100 : 0;
  return {
    nominal,
    maxError,
    rmsError,
    relPercentMax,
    relMaxPct: relPercentMax,
    relRmsPct,
    breakdown: breakdown.map((b) => ({
      ...b,
      contributionPct: maxError > 0 ? (b.termMax / maxError) * 100 : 0,
    })),
  };
}

export type Dim5 = [number, number, number, number, number]; // [M, L, T, I, Theta]

export const DIMENSIONAL_QUANTITIES: Record<string, { name: string; dim: Dim5 }> = {
  m: { name: 'Mass', dim: [1, 0, 0, 0, 0] },
  L: { name: 'Length / Distance', dim: [0, 1, 0, 0, 0] },
  r: { name: 'Radius / Distance', dim: [0, 1, 0, 0, 0] },
  s: { name: 'Displacement', dim: [0, 1, 0, 0, 0] },
  h_len: { name: 'Height', dim: [0, 1, 0, 0, 0] },
  t: { name: 'Time', dim: [0, 0, 1, 0, 0] },
  v: { name: 'Velocity', dim: [0, 1, -1, 0, 0] },
  u: { name: 'Initial Velocity', dim: [0, 1, -1, 0, 0] },
  a: { name: 'Acceleration', dim: [0, 1, -2, 0, 0] },
  g: { name: 'Gravity Accel', dim: [0, 1, -2, 0, 0] },
  F: { name: 'Force', dim: [1, 1, -2, 0, 0] },
  p: { name: 'Linear Momentum', dim: [1, 1, -1, 0, 0] },
  E: { name: 'Energy / Work', dim: [1, 2, -2, 0, 0] },
  W: { name: 'Work / Torque', dim: [1, 2, -2, 0, 0] },
  P: { name: 'Power', dim: [1, 2, -3, 0, 0] },
  Pr: { name: 'Pressure / Stress / Young Mod', dim: [1, -1, -2, 0, 0] },
  rho: { name: 'Density', dim: [1, -3, 0, 0, 0] },
  A: { name: 'Area', dim: [0, 2, 0, 0, 0] },
  V_vol: { name: 'Volume', dim: [0, 3, 0, 0, 0] },
  f: { name: 'Frequency', dim: [0, 0, -1, 0, 0] },
  omega: { name: 'Angular Velocity', dim: [0, 0, -1, 0, 0] },
  I_mom: { name: 'Moment of Inertia', dim: [1, 2, 0, 0, 0] },
  L_ang: { name: 'Angular Momentum', dim: [1, 2, -1, 0, 0] },
  h: { name: 'Planck Constant', dim: [1, 2, -1, 0, 0] },
  G: { name: 'Gravitational Const', dim: [-1, 3, -2, 0, 0] },
  eta: { name: 'Coefficient of Viscosity', dim: [1, -1, -1, 0, 0] },
  S_ten: { name: 'Surface Tension', dim: [1, 0, -2, 0, 0] },
  k_spr: { name: 'Spring Constant', dim: [1, 0, -2, 0, 0] },
  I: { name: 'Electric Current', dim: [0, 0, 0, 1, 0] },
  Q: { name: 'Electric Charge', dim: [0, 0, 1, 1, 0] },
  V: { name: 'Electric Potential (Voltage)', dim: [1, 2, -3, -1, 0] },
  R: { name: 'Electrical Resistance', dim: [1, 2, -3, -2, 0] },
  C: { name: 'Capacitance', dim: [-1, -2, 4, 2, 0] },
  B: { name: 'Magnetic Field', dim: [1, 0, -2, -1, 0] },
  L_ind: { name: 'Inductance', dim: [1, 2, -2, -2, 0] },
  T: { name: 'Temperature', dim: [0, 0, 0, 0, 1] },
  k_B: { name: 'Boltzmann Constant', dim: [1, 2, -2, 0, -1] },
};

export function formatDimVec(d: Dim5): string {
  const labels = ['M', 'L', 'T', 'I', 'Θ'];
  const parts = d.map((exp, i) => (exp === 0 ? `${labels[i]}⁰` : exp === 1 ? labels[i] : `${labels[i]}^${exp}`));
  return `[${parts.join(' ')}]`;
}

export function combineDimensions(terms: Array<{ key: string; power: number }>) {
  const res: Dim5 = [0, 0, 0, 0, 0];
  for (const t of terms) {
    const q = DIMENSIONAL_QUANTITIES[t.key];
    if (!q) continue;
    for (let i = 0; i < 5; i++) res[i] += q.dim[i] * t.power;
  }
  const matches = Object.entries(DIMENSIONAL_QUANTITIES)
    .filter(([, q]) => q.dim.every((v, i) => Math.abs(v - res[i]) < 1e-9))
    .map(([k, q]) => `${k} (${q.name})`);
  return { dim: res, formatted: formatDimVec(res), matches };
}

export function solvePolynomial(coeffsDesc: number[]) {
  const clean = [...coeffsDesc];
  while (clean.length > 1 && Math.abs(clean[0]) < 1e-12) clean.shift();
  const deg = clean.length - 1;
  if (deg <= 0) return { roots: [] as Array<{ re: number; im: number; text: string; modulus: number }>, vietaSum: 0, vietaProd: 0 };
  const lead = clean[0];
  const norm = clean.map((c) => c / lead);

  // Durand-Kerner complex root finder
  let roots = Array.from({ length: deg }, (_, i) => {
    const ang = (2 * Math.PI * i) / deg + 0.17;
    const rad = 0.7 + 0.3 * i;
    return { re: rad * Math.cos(ang), im: rad * Math.sin(ang) };
  });

  const evalPoly = (z: { re: number; im: number }) => {
    let re = norm[0], im = 0;
    for (let i = 1; i < norm.length; i++) {
      const nre = re * z.re - im * z.im + norm[i];
      const nim = re * z.im + im * z.re;
      re = nre;
      im = nim;
    }
    return { re, im };
  };

  for (let iter = 0; iter < 80; iter++) {
    for (let i = 0; i < deg; i++) {
      const fz = evalPoly(roots[i]);
      let dre = 1, dim = 0;
      for (let j = 0; j < deg; j++) {
        if (i === j) continue;
        const xr = roots[i].re - roots[j].re;
        const xi = roots[i].im - roots[j].im;
        const nextRe = dre * xr - dim * xi;
        const nextIm = dre * xi + dim * xr;
        dre = nextRe;
        dim = nextIm;
      }
      const den = dre * dre + dim * dim || 1e-18;
      const stepRe = (fz.re * dre + fz.im * dim) / den;
      const stepIm = (fz.im * dre - fz.re * dim) / den;
      roots[i] = { re: roots[i].re - stepRe, im: roots[i].im - stepIm };
    }
  }
  const formattedRoots = roots.map((r) => {
    const re = Math.abs(r.re) < 1e-7 ? 0 : r.re;
    const im = Math.abs(r.im) < 1e-7 ? 0 : r.im;
    const text = Math.abs(im) < 1e-9 ? re.toFixed(4) : `${re.toFixed(4)} ${im >= 0 ? '+' : '-'} ${Math.abs(im).toFixed(4)}i`;
    const modulus = Math.hypot(re, im);
    return { re, im, text, modulus };
  });

  return {
    roots: formattedRoots,
    vietaSum: -norm[1],
    vietaProd: (deg % 2 === 0 ? 1 : -1) * norm[norm.length - 1],
  };
}

export function solveNumericalIntegration(exprStr: string, a: number, b: number, nRaw = 8) {
  const n = Math.max(2, Math.round(nRaw / 2) * 2);
  const ast = parseExpr(exprStr);
  const h = (b - a) / n;
  const rows: Array<{ i: number; x: number; fx: number; simpsonWeight: number; weightedTerm: number }> = [];
  let simpsonSum = 0;
  let trapSum = 0;

  for (let i = 0; i <= n; i++) {
    const x = a + i * h;
    const fx = evalAst(ast, { x });
    const w = i === 0 || i === n ? 1 : i % 2 === 1 ? 4 : 2;
    simpsonSum += w * fx;
    const tw = i === 0 || i === n ? 1 : 2;
    trapSum += tw * fx;
    rows.push({ i, x, fx, simpsonWeight: w, weightedTerm: w * fx });
  }
  return { simpson: (h / 3) * simpsonSum, trapezoidal: (h / 2) * trapSum, h, n, rows };
}

export function solveNewtonRaphson(exprStr: string, x0: number, tol = 1e-7, maxIter = 12) {
  const ast = parseExpr(exprStr);
  const log: Array<{ iter: number; x: number; fx: number; dfx: number; nextX: number; error: number }> = [];
  let x = x0;
  for (let iter = 1; iter <= maxIter; iter++) {
    const fx = evalAst(ast, { x });
    const h = 1e-6 * Math.max(1, Math.abs(x));
    const dfx = (evalAst(ast, { x: x + h }) - evalAst(ast, { x: x - h })) / (2 * h);
    if (Math.abs(dfx) < 1e-12) break;
    const nextX = x - fx / dfx;
    const error = Math.abs(nextX - x);
    log.push({ iter, x, fx, dfx, nextX, error });
    x = nextX;
    if (error < tol) break;
  }
  return { root: x, log };
}
