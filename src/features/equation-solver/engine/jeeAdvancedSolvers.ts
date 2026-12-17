import { astToString, evalAst, parseExpr } from './ast';
import { diff } from './calculus';

export interface ConicAnalysisResult {
  classification: string;
  delta: number;
  h2MinusAb: number;
  center: { x: number; y: number } | null;
  rotationDeg: number;
  lambda1: number;
  lambda2: number;
  eccentricity: number | null;
  s1AtPoint: number;
  pointPosition: 'Inside' | 'On Curve' | 'Outside';
  tangentEq: string;
  chordMidEq: string;
  pairOfTangents: string;
}

export function analyzeGeneralConic(
  a: number,
  twoH: number,
  b: number,
  twoG: number,
  twoF: number,
  c: number,
  x0: number,
  y0: number
): ConicAnalysisResult {
  const h = twoH / 2;
  const g = twoG / 2;
  const f = twoF / 2;

  const delta = a * b * c + 2 * f * g * h - a * f * f - b * g * g - c * h * h;
  const abMinusH2 = a * b - h * h;
  const h2MinusAb = -abMinusH2;

  let classification = 'Unknown';
  if (Math.abs(delta) < 1e-9) {
    classification = h2MinusAb > 1e-9 ? 'Pair of Intersecting Straight Lines' : Math.abs(h2MinusAb) < 1e-9 ? 'Pair of Parallel / Coincident Lines' : 'Point / Degenerate Conic';
  } else if (Math.abs(a - b) < 1e-9 && Math.abs(h) < 1e-9) {
    classification = 'Circle';
  } else if (Math.abs(h2MinusAb) < 1e-9) {
    classification = 'Parabola';
  } else if (h2MinusAb < 0) {
    classification = 'Ellipse';
  } else {
    classification = Math.abs(a + b) < 1e-9 ? 'Rectangular Hyperbola' : 'Hyperbola';
  }

  let center: { x: number; y: number } | null = null;
  if (Math.abs(abMinusH2) > 1e-9) {
    center = {
      x: (h * f - b * g) / abMinusH2,
      y: (g * h - a * f) / abMinusH2,
    };
  }

  const disc = Math.sqrt(Math.pow(a - b, 2) + 4 * h * h);
  const lambda1 = 0.5 * (a + b + disc);
  const lambda2 = 0.5 * (a + b - disc);
  const rotationDeg = Math.abs(h) < 1e-12 && Math.abs(a - b) < 1e-12 ? 0 : (0.5 * Math.atan2(2 * h, a - b) * 180) / Math.PI;

  let eccentricity: number | null = null;
  if (classification === 'Circle') eccentricity = 0;
  else if (classification === 'Parabola') eccentricity = 1;
  else if (classification === 'Ellipse') {
    const lMax = Math.max(Math.abs(lambda1), Math.abs(lambda2));
    const lMin = Math.min(Math.abs(lambda1), Math.abs(lambda2));
    eccentricity = lMax > 1e-12 ? Math.sqrt(Math.max(0, 1 - lMin / lMax)) : 0;
  } else if (classification.includes('Hyperbola')) {
    const pos = Math.max(Math.abs(lambda1), Math.abs(lambda2));
    const neg = Math.min(Math.abs(lambda1), Math.abs(lambda2));
    eccentricity = pos > 1e-12 ? Math.sqrt(1 + neg / pos) : Math.SQRT2;
  }

  const s1AtPoint = a * x0 * x0 + 2 * h * x0 * y0 + b * y0 * y0 + 2 * g * x0 + 2 * f * y0 + c;
  const pointPosition: ConicAnalysisResult['pointPosition'] =
    Math.abs(s1AtPoint) < 1e-9 ? 'On Curve' : s1AtPoint < 0 ? 'Inside' : 'Outside';

  const tx = a * x0 + h * y0 + g;
  const ty = h * x0 + b * y0 + f;
  const tc = g * x0 + f * y0 + c;
  const fmt = (n: number) => Number(n.toFixed(4));
  const tangentEq = `${fmt(tx)}x + (${fmt(ty)})y + (${fmt(tc)}) = 0`;
  const chordMidEq = `${fmt(tx)}x + (${fmt(ty)})y + (${fmt(tc - s1AtPoint)}) = 0`;
  const pairOfTangents = `(${fmt(s1AtPoint)})·S(x,y) = (${fmt(tx)}x + ${fmt(ty)}y + ${fmt(tc)})²`;

  return {
    classification,
    delta,
    h2MinusAb,
    center,
    rotationDeg,
    lambda1,
    lambda2,
    eccentricity,
    s1AtPoint,
    pointPosition,
    tangentEq,
    chordMidEq,
    pairOfTangents,
  };
}

export interface Matrix3Result {
  det: number;
  trace: number;
  m2Sum: number;
  cofactor: number[][];
  minors: number[][];
  adjoint: number[][];
  inverse: number[][] | null;
  eigenvalues: string[];
  cramerSolution: { dx: number; dy: number; dz: number; x: number; y: number; z: number } | null;
}

const det2 = (a: number, b: number, c: number, d: number) => a * d - b * c;

export function solveCubicRoots(c3: number, c2: number, c1: number, c0: number): string[] {
  const a = c2 / c3;
  const b = c1 / c3;
  const c = c0 / c3;
  const p = b - (a * a) / 3;
  const q = (2 * a * a * a) / 27 - (a * b) / 3 + c;
  const disc = (q * q) / 4 + (p * p * p) / 27;
  const shift = -a / 3;
  const fmt = (n: number) => Number(n.toFixed(4)).toString();

  if (disc <= 1e-10) {
    const r = Math.sqrt(Math.max(0, -(p * p * p) / 27));
    const phi = r > 1e-12 ? Math.acos(Math.max(-1, Math.min(1, -q / (2 * r)))) : 0;
    const t = 2 * Math.cbrt(r);
    return [
      fmt(t * Math.cos(phi / 3) + shift),
      fmt(t * Math.cos((phi + 2 * Math.PI) / 3) + shift),
      fmt(t * Math.cos((phi + 4 * Math.PI) / 3) + shift),
    ];
  }
  const s = Math.sqrt(disc);
  const realRoot = Math.cbrt(-q / 2 + s) + Math.cbrt(-q / 2 - s) + shift;
  const quadB = a + realRoot;
  const quadC = b + realRoot * quadB;
  const d2 = quadB * quadB - 4 * quadC;
  if (d2 >= 0) {
    return [fmt(realRoot), fmt((-quadB + Math.sqrt(d2)) / 2), fmt((-quadB - Math.sqrt(d2)) / 2)];
  }
  const re = -quadB / 2;
  const im = Math.sqrt(-d2) / 2;
  return [fmt(realRoot), `${fmt(re)} + ${fmt(im)}i`, `${fmt(re)} - ${fmt(im)}i`];
}

export function analyzeMatrix3x3(A: number[][], B: number[]): Matrix3Result {
  const minors: number[][] = Array.from({ length: 3 }, () => [0, 0, 0]);
  const cofactor: number[][] = Array.from({ length: 3 }, () => [0, 0, 0]);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const sub: number[] = [];
      for (let rr = 0; rr < 3; rr++) {
        for (let cc = 0; cc < 3; cc++) {
          if (rr !== r && cc !== c) sub.push(A[rr][cc]);
        }
      }
      const m = det2(sub[0], sub[1], sub[2], sub[3]);
      minors[r][c] = m;
      cofactor[r][c] = ((r + c) % 2 === 0 ? 1 : -1) * m;
    }
  }
  const det = A[0][0] * cofactor[0][0] + A[0][1] * cofactor[0][1] + A[0][2] * cofactor[0][2];
  const trace = A[0][0] + A[1][1] + A[2][2];
  const m2Sum = minors[0][0] + minors[1][1] + minors[2][2];
  const adjoint: number[][] = Array.from({ length: 3 }, (_, r) =>
    Array.from({ length: 3 }, (__, c) => cofactor[c][r])
  );
  const inverse =
    Math.abs(det) > 1e-10
      ? adjoint.map((row) => row.map((v) => v / det))
      : null;

  const eigenvalues = solveCubicRoots(1, -trace, m2Sum, -det);

  const det3 = (m: number[][]) =>
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);

  let cramerSolution: Matrix3Result['cramerSolution'] = null;
  if (Math.abs(det) > 1e-10) {
    const mx = A.map((row, r) => [B[r], row[1], row[2]]);
    const my = A.map((row, r) => [row[0], B[r], row[2]]);
    const mz = A.map((row, r) => [row[0], row[1], B[r]]);
    const dx = det3(mx);
    const dy = det3(my);
    const dz = det3(mz);
    cramerSolution = { dx, dy, dz, x: dx / det, y: dy / det, z: dz / det };
  }

  return { det, trace, m2Sum, cofactor, minors, adjoint, inverse, eigenvalues, cramerSolution };
}

export interface IonicEquilibriumResult {
  mode: 'weak-acid' | 'weak-base' | 'buffer';
  pH: number;
  pOH: number;
  hPlus: number;
  ohMinus: number;
  conjugateConc: number;
  naiveApproxConc: number;
  quadraticConc: number;
  alphaPercent: number;
  trapWarning: string | null;
}

export function solveIonicEquilibrium(params: {
  mode: 'weak-acid' | 'weak-base' | 'buffer';
  kVal: number;
  conc: number;
  saltConc?: number;
  acidOrBaseConc?: number;
}): IonicEquilibriumResult {
  const Kw = 1e-14;
  const { mode, kVal, conc, saltConc = 0.2, acidOrBaseConc = 0.1 } = params;

  if (mode === 'buffer') {
    const pKa = -Math.log10(Math.max(1e-15, kVal));
    const ratio = Math.max(1e-6, saltConc) / Math.max(1e-6, acidOrBaseConc);
    const pH = Math.max(0, Math.min(14, pKa + Math.log10(ratio)));
    const pOH = 14 - pH;
    const hPlus = Math.pow(10, -pH);
    const ohMinus = Kw / hPlus;
    return {
      mode,
      pH,
      pOH,
      hPlus,
      ohMinus,
      conjugateConc: saltConc,
      naiveApproxConc: hPlus,
      quadraticConc: hPlus,
      alphaPercent: 0,
      trapWarning: null,
    };
  }

  const Ka = Math.max(1e-15, kVal);
  const C = Math.max(1e-12, conc);
  const fCubic = (h: number) => h * h * h + Ka * h * h - (Ka * C + Kw) * h - Ka * Kw;

  let loLog = -15;
  let hiLog = Math.log10(C + 1);
  for (let i = 0; i < 80; i++) {
    const midLog = 0.5 * (loLog + hiLog);
    const val = fCubic(Math.pow(10, midLog));
    if (val < 0) loLog = midLog;
    else hiLog = midLog;
  }
  const exactIon = Math.pow(10, 0.5 * (loLog + hiLog));
  const naive = Math.sqrt(Ka * C);
  const quad = (-Ka + Math.sqrt(Ka * Ka + 4 * Ka * C)) / 2;
  const alphaPercent = Math.min(100, (exactIon / C) * 100);

  const hPlus = mode === 'weak-acid' ? exactIon : Kw / exactIon;
  const ohMinus = mode === 'weak-acid' ? Kw / exactIon : exactIon;
  const pH = -Math.log10(hPlus);
  const pOH = 14 - pH;

  let trapWarning: string | null = null;
  if (alphaPercent >= 5 || exactIon <= 1e-6) {
    trapWarning = `JEE Dilution Trap Detected (α = ${alphaPercent.toFixed(1)}%): Naive √(Ka·C) fails due to high dissociation or water auto-ionization (Kw = 10⁻¹⁴). Using exact cubic solver!`;
  }

  return {
    mode,
    pH,
    pOH,
    hPlus,
    ohMinus,
    conjugateConc: exactIon,
    naiveApproxConc: naive,
    quadraticConc: quad,
    alphaPercent,
    trapWarning,
  };
}

export interface LimitTaylorResult {
  directValue: number | null;
  lhl: number;
  rhl: number;
  limitValue: number | null;
  dne: boolean;
  stepsTable: Array<{ h: number; left: number; right: number }>;
  taylorRows: Array<{ order: number; derivativeExpr: string; valueAtA: number; coeff: number }>;
  taylorPoly: string;
}

export function analyzeLimitAndTaylor(exprStr: string, varName: string, pointA: number): LimitTaylorResult {
  const ast = parseExpr(exprStr);
  let directValue: number | null = null;
  try {
    const v = evalAst(ast, { [varName]: pointA });
    if (Number.isFinite(v)) directValue = v;
  } catch {
    directValue = null;
  }

  const hSeq = [1e-1, 1e-2, 1e-3, 1e-4, 1e-5, 1e-6];
  const stepsTable = hSeq.map((h) => {
    let left = NaN;
    let right = NaN;
    try {
      left = evalAst(ast, { [varName]: pointA - h });
    } catch {
      // ignore
    }
    try {
      right = evalAst(ast, { [varName]: pointA + h });
    } catch {
      // ignore
    }
    return { h, left, right };
  });

  const lhl = stepsTable[stepsTable.length - 1].left;
  const rhl = stepsTable[stepsTable.length - 1].right;
  const dne = !Number.isFinite(lhl) || !Number.isFinite(rhl) || Math.abs(lhl - rhl) > 1e-3 * (1 + Math.abs(lhl));
  const limitValue = dne ? null : 0.5 * (lhl + rhl);

  const taylorRows: LimitTaylorResult['taylorRows'] = [];
  let curAst = ast;
  let fact = 1;
  const terms: string[] = [];

  for (let k = 0; k <= 4; k++) {
    if (k > 0) {
      curAst = diff(curAst, varName);
      fact *= k;
    }
    let valA = NaN;
    try {
      valA = evalAst(curAst, { [varName]: pointA });
    } catch {
      valA = NaN;
    }
    const coeff = Number.isFinite(valA) ? valA / fact : 0;
    taylorRows.push({
      order: k,
      derivativeExpr: astToString(curAst),
      valueAtA: valA,
      coeff,
    });
    if (Math.abs(coeff) > 1e-9) {
      const cStr = Number(coeff.toFixed(4)).toString();
      if (k === 0) terms.push(cStr);
      else {
        const varPart = pointA === 0 ? varName : `(${varName} - ${pointA})`;
        terms.push(`${cStr}·${varPart}${k > 1 ? `^${k}` : ''}`);
      }
    }
  }

  return {
    directValue,
    lhl,
    rhl,
    limitValue,
    dne,
    stepsTable,
    taylorRows,
    taylorPoly: terms.join(' + ').replace(/\+ -/g, '- ') || '0',
  };
}
