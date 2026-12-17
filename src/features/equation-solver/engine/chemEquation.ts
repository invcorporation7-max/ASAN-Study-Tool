export type PhaseTag = 'g' | 'aq' | 'l' | 's' | 'unknown';

export interface ChemicalSpecies {
  raw: string;
  formula: string;
  phase: PhaseTag;
  charge: number;
  elements: Record<string, number>;
  molarMass: number;
  coeff: number;
}

export interface BalancedChemEquation {
  reactants: ChemicalSpecies[];
  products: ChemicalSpecies[];
  balancedString: string;
  deltaNg: number;
  kcExpression: string;
  kpExpression: string;
  activeKcSpecies: ChemicalSpecies[];
  activeKpSpecies: ChemicalSpecies[];
  steps: string[];
}

export interface EquilibriumEvaluation {
  kcValue: number;
  kpValue: number;
  qcValue: number | null;
  deltaG0kJ: number;
  limitingReagent: string;
  maxExtent: number;
  shiftDirection: 'forward' | 'backward' | 'equilibrium' | 'undetermined';
  equilibriumMoles: Array<{
    formula: string;
    phase: PhaseTag;
    side: 'reactant' | 'product';
    coeff: number;
    initialMoles: number;
    changeMoles: number;
    eqMoles: number;
    eqConc: number;
    eqMassG: number;
  }>;
}

export const ATOMIC_MASSES: Record<string, number> = {
  H: 1.008, He: 4.003, Li: 6.94, Be: 9.012, B: 10.81, C: 12.011, N: 14.007,
  O: 15.999, F: 18.998, Ne: 20.18, Na: 22.99, Mg: 24.305, Al: 26.982,
  Si: 28.085, P: 30.974, S: 32.06, Cl: 35.45, Ar: 39.948, K: 39.098,
  Ca: 40.078, Sc: 44.956, Ti: 47.867, V: 50.942, Cr: 51.996, Mn: 54.938,
  Fe: 55.845, Co: 58.933, Ni: 58.693, Cu: 63.546, Zn: 65.38, Br: 79.904,
  Ag: 107.868, Sn: 118.71, I: 126.904, Ba: 137.327, Pt: 195.084, Au: 196.967,
  Hg: 200.592, Pb: 207.2,
};

export interface ChemEqPreset {
  name: string;
  eq: string;
  init: number[];
  xi: number;
  T: number;
  V: number;
}

export const CHEM_EQ_PRESETS: ChemEqPreset[] = [
  { name: 'Haber Process', eq: 'N2(g) + H2(g) <=> NH3(g)', init: [1, 3, 0], xi: 0.4, T: 700, V: 2 },
  { name: 'Contact Process', eq: 'SO2(g) + O2(g) <=> SO3(g)', init: [2, 1, 0], xi: 0.7, T: 800, V: 1 },
  { name: 'CaCO₃ Heterogeneous', eq: 'CaCO3(s) <=> CaO(s) + CO2(g)', init: [2, 0, 0], xi: 0.5, T: 1100, V: 5 },
  { name: 'PCl₅ Dissociation', eq: 'PCl5(g) <=> PCl3(g) + Cl2(g)', init: [1, 0, 0], xi: 0.3, T: 500, V: 1 },
  { name: 'Redox: KMnO₄ + Fe²⁺', eq: 'MnO4-(aq) + Fe2+(aq) + H+(aq) -> Mn2+(aq) + Fe3+(aq) + H2O(l)', init: [1, 5, 8, 0, 0, 0], xi: 0.9, T: 298, V: 1 },
  { name: 'Combustion C₃H₈', eq: 'C3H8(g) + O2(g) -> CO2(g) + H2O(g)', init: [1, 5, 0, 0], xi: 0.8, T: 400, V: 2 },
];

const SUB_DIGITS: Record<string, string> = {
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
  '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
};

const SUP_CH: Record<string, string> = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
  '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '⁺': '+', '⁻': '-',
};

export function normalizeChemUnicode(input: string): string {
  let s = input.trim();
  s = s.replace(/[₀-₉]/g, (c) => SUB_DIGITS[c] || c);
  s = s.replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹]*)([⁺⁻])/g, (_m, mag, sign) => {
    const asciiMag = String(mag || '').split('').map((c) => SUP_CH[c] || '').join('');
    const asciiSign = SUP_CH[sign] || sign;
    return asciiMag ? `^${asciiMag}${asciiSign}` : asciiSign;
  });
  s = s.replace(/→|⟶/g, '->').replace(/↔|⇌/g, '<=>');
  return s;
}

function parseFormulaElements(formulaBody: string): { elements: Record<string, number>; molarMass: number } {
  const elements: Record<string, number> = {};
  const hydrateParts = formulaBody.split(/[.·]/).filter(Boolean);

  for (const part of hydrateParts) {
    let idx = 0;
    let partMul = 1;
    const leadNum = part.match(/^(\d+)/);
    if (leadNum) {
      partMul = Number(leadNum[1]) || 1;
      idx = leadNum[1].length;
    }

    const stack: Array<Record<string, number>> = [{}];
    while (idx < part.length) {
      const ch = part[idx];
      if (ch === '(' || ch === '[') {
        stack.push({});
        idx++;
      } else if (ch === ')' || ch === ']') {
        idx++;
        const numMatch = part.slice(idx).match(/^(\d+)/);
        const mul = numMatch ? Number(numMatch[1]) : 1;
        if (numMatch) idx += numMatch[1].length;
        const popped = stack.pop() || {};
        const top = stack[stack.length - 1];
        for (const [el, cnt] of Object.entries(popped)) {
          top[el] = (top[el] || 0) + cnt * mul;
        }
      } else if (/[A-Z]/.test(ch)) {
        const elMatch = part.slice(idx).match(/^([A-Z][a-z]?)(\d*)/);
        if (!elMatch) {
          idx++;
          continue;
        }
        const el = elMatch[1];
        const cnt = elMatch[2] ? Number(elMatch[2]) : 1;
        idx += elMatch[0].length;
        const top = stack[stack.length - 1];
        top[el] = (top[el] || 0) + cnt;
      } else {
        idx++;
      }
    }

    const finalCounts = stack[0];
    for (const [el, cnt] of Object.entries(finalCounts)) {
      elements[el] = (elements[el] || 0) + cnt * partMul;
    }
  }

  let molarMass = 0;
  for (const [el, cnt] of Object.entries(elements)) {
    molarMass += (ATOMIC_MASSES[el] ?? 12) * cnt;
  }
  return { elements, molarMass };
}

export function parseChemicalSpecies(rawToken: string): ChemicalSpecies {
  let s = normalizeChemUnicode(rawToken).replace(/^\d+\s*/, '').trim();
  let phase: PhaseTag = 'unknown';
  const phaseMatch = s.match(/\((g|aq|l|s)\)$/i);
  if (phaseMatch) {
    phase = phaseMatch[1].toLowerCase() as PhaseTag;
    s = s.slice(0, -phaseMatch[0].length).trim();
  }

  let charge = 0;
  const caretCharge = s.match(/\^(\d*)([+-])$/);
  if (caretCharge) {
    const mag = caretCharge[1] ? Number(caretCharge[1]) : 1;
    charge = caretCharge[2] === '+' ? mag : -mag;
    s = s.slice(0, -caretCharge[0].length).trim();
  } else if (/[+-]$/.test(s)) {
    const sign = s.endsWith('+') ? 1 : -1;
    const body = s.slice(0, -1);
    const poly2 = /(SO4|SO3|CO3|Cr2O7|CrO4|C2O4|S2O3|HPO4|SiO3|S2|MnO4)2$/;
    const poly3 = /(PO4|BO3|AsO4)3$/;
    const ferro4 = /Fe\(CN\)64$/;
    const ferro3 = /Fe\(CN\)63$/;
    const monoIon = /^([A-Z][a-z]?)(\d+)$/;

    if (ferro4.test(body)) {
      charge = -4;
      s = body.slice(0, -1);
    } else if (ferro3.test(body)) {
      charge = -3;
      s = body.slice(0, -1);
    } else if (poly2.test(body)) {
      charge = sign * 2;
      s = body.slice(0, -1);
    } else if (poly3.test(body)) {
      charge = sign * 3;
      s = body.slice(0, -1);
    } else if (monoIon.test(body) && body !== 'O2') {
      const mm = body.match(monoIon)!;
      charge = sign * Number(mm[2]);
      s = mm[1];
    } else if (/^O2$/.test(body) && sign === -1) {
      charge = -1;
      s = body;
    } else {
      charge = sign;
      s = body;
    }
  }

  const { elements, molarMass } = parseFormulaElements(s);
  const chargeStr =
    charge === 0 ? '' : Math.abs(charge) === 1 ? (charge > 0 ? '+' : '-') : `${Math.abs(charge)}${charge > 0 ? '+' : '-'}`;
  return {
    raw: rawToken.trim(),
    formula: `${s}${chargeStr}`,
    phase,
    charge,
    elements,
    molarMass,
    coeff: 1,
  };
}

export function splitSideSpecies(side: string): string[] {
  const s = side.trim();
  if (!s) return [];
  const parts: string[] = [];
  let cur = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '+') {
      const prev = s.slice(0, i).trimEnd();
      const next = s.slice(i + 1).trimStart();
      const prevIsChargeEnd =
        /[a-zA-Z0-9)\]]$/.test(prev) &&
        !/(?:\(g\)|\(aq\)|\(l\)|\(s\))$/i.test(prev) &&
        (next === '' || /^(\((?:g|aq|l|s)\)|\s*\+|$)/i.test(s.slice(i + 1)));
      if (prevIsChargeEnd || (i > 0 && s[i - 1] !== ' ' && s[i + 1] === ' ')) {
        // Check if space after '+' means separator: "Fe2+ + MnO4-"
        if (s[i + 1] === ' ' && next && /^[A-Z0-9(]/.test(next)) {
          parts.push(cur.trim());
          cur = '';
          continue;
        }
        cur += ch;
        continue;
      }
      if (cur.trim()) parts.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function bgcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

function blcm(a: bigint, b: bigint): bigint {
  return (a / bgcd(a, b)) * b;
}

interface Frac {
  n: bigint;
  d: bigint;
}

function mkFrac(n: bigint, d = 1n): Frac {
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const g = bgcd(n, d);
  return { n: n / g, d: d / g };
}

const fAdd = (a: Frac, b: Frac): Frac => mkFrac(a.n * b.d + b.n * a.d, a.d * b.d);
const fSub = (a: Frac, b: Frac): Frac => mkFrac(a.n * b.d - b.n * a.d, a.d * b.d);
const fMul = (a: Frac, b: Frac): Frac => mkFrac(a.n * b.n, a.d * b.d);
const fDiv = (a: Frac, b: Frac): Frac => mkFrac(a.n * b.d, a.d * b.n);

export function balanceAndAnalyzeChemEquation(rawInput: string): BalancedChemEquation {
  const norm = normalizeChemUnicode(rawInput);
  const arrowMatch = norm.match(/^(.*?)\s*(<=>|->|=>|=)\s*(.*)$/);
  if (!arrowMatch) {
    throw new Error('Include a reaction arrow (->, <=>, or =) between reactants and products.');
  }
  const rTokens = splitSideSpecies(arrowMatch[1]);
  const pTokens = splitSideSpecies(arrowMatch[3]);
  if (rTokens.length === 0 || pTokens.length === 0) {
    throw new Error('Both reactants and products are required.');
  }

  const reactants = rTokens.map(parseChemicalSpecies);
  const products = pTokens.map(parseChemicalSpecies);
  const allSpecies = [...reactants, ...products];
  const nCols = allSpecies.length;

  const elementSet = new Set<string>();
  let hasCharge = false;
  for (const sp of allSpecies) {
    Object.keys(sp.elements).forEach((el) => elementSet.add(el));
    if (sp.charge !== 0) hasCharge = true;
  }
  const rows = Array.from(elementSet);
  if (hasCharge) rows.push('_CHARGE_');

  const mat: Frac[][] = rows.map((row) =>
    allSpecies.map((sp, colIdx) => {
      const sign = colIdx < reactants.length ? 1 : -1;
      const val = row === '_CHARGE_' ? sp.charge : sp.elements[row] || 0;
      return mkFrac(BigInt(sign * val), 1n);
    })
  );

  // RREF via BigInt rationals
  let pivotRow = 0;
  const pivotCols: number[] = [];
  for (let col = 0; col < nCols && pivotRow < rows.length; col++) {
    let sel = -1;
    for (let r = pivotRow; r < rows.length; r++) {
      if (mat[r][col].n !== 0n) {
        sel = r;
        break;
      }
    }
    if (sel === -1) continue;
    [mat[pivotRow], mat[sel]] = [mat[sel], mat[pivotRow]];
    const piv = mat[pivotRow][col];
    for (let c = 0; c < nCols; c++) mat[pivotRow][c] = fDiv(mat[pivotRow][c], piv);
    for (let r = 0; r < rows.length; r++) {
      if (r === pivotRow || mat[r][col].n === 0n) continue;
      const factor = mat[r][col];
      for (let c = 0; c < nCols; c++) {
        mat[r][c] = fSub(mat[r][c], fMul(factor, mat[pivotRow][c]));
      }
    }
    pivotCols.push(col);
    pivotRow++;
  }

  const freeCols: number[] = [];
  for (let c = 0; c < nCols; c++) {
    if (!pivotCols.includes(c)) freeCols.push(c);
  }
  if (freeCols.length !== 1) {
    throw new Error(`Unable to balance uniquely (nullspace dimension = ${freeCols.length}). Check formulas/species.`);
  }

  const freeCol = freeCols[0];
  const vec: Frac[] = Array.from({ length: nCols }, () => mkFrac(0n));
  vec[freeCol] = mkFrac(1n);
  pivotCols.forEach((pCol, rIdx) => {
    vec[pCol] = mkFrac(-mat[rIdx][freeCol].n, mat[rIdx][freeCol].d);
  });

  if (vec[0].n < 0n) {
    for (let i = 0; i < nCols; i++) vec[i] = mkFrac(-vec[i].n, vec[i].d);
  }
  if (vec.some((v) => v.n <= 0n)) {
    throw new Error('Could not find strictly positive stoichiometric coefficients. Verify conservation of elements and charge.');
  }

  let denLcm = 1n;
  for (const v of vec) denLcm = blcm(denLcm, v.d);
  let ints = vec.map((v) => (v.n * denLcm) / v.d);
  let allGcd = ints[0];
  for (let i = 1; i < ints.length; i++) allGcd = bgcd(allGcd, ints[i]);
  ints = ints.map((x) => x / allGcd);

  allSpecies.forEach((sp, i) => {
    sp.coeff = Number(ints[i]);
  });

  const fmtSide = (list: ChemicalSpecies[]) =>
    list
      .map((s) => `${s.coeff > 1 ? s.coeff : ''}${s.formula}${s.phase !== 'unknown' ? `(${s.phase})` : ''}`)
      .join(' + ');

  const arrow = arrowMatch[2] === '<=>' ? ' ⇌ ' : ' → ';
  const balancedString = `${fmtSide(reactants)}${arrow}${fmtSide(products)}`;

  const sumGas = (list: ChemicalSpecies[]) =>
    list.reduce((acc, s) => acc + (s.phase === 'g' ? s.coeff : 0), 0);
  const deltaNg = sumGas(products) - sumGas(reactants);

  const isActiveKc = (s: ChemicalSpecies) => s.phase !== 's' && s.phase !== 'l';
  const activeKcSpecies = allSpecies.filter(isActiveKc);
  const activeKpSpecies = allSpecies.filter((s) => s.phase === 'g');

  const fmtTerm = (s: ChemicalSpecies, prefix = '') =>
    `${prefix}[${s.formula}]${s.coeff > 1 ? `^${s.coeff}` : ''}`;
  const fmtKpTerm = (s: ChemicalSpecies) =>
    `p(${s.formula})${s.coeff > 1 ? `^${s.coeff}` : ''}`;

  const rKc = reactants.filter(isActiveKc);
  const pKc = products.filter(isActiveKc);
  const kcNum = pKc.length ? pKc.map((s) => fmtTerm(s)).join('·') : '1';
  const kcDen = rKc.length ? rKc.map((s) => fmtTerm(s)).join('·') : '';
  const kcExpression = kcDen ? `${kcNum} / (${kcDen})` : kcNum;

  const rKp = reactants.filter((s) => s.phase === 'g');
  const pKp = products.filter((s) => s.phase === 'g');
  const kpNum = pKp.length ? pKp.map(fmtKpTerm).join('·') : '1';
  const kpDen = rKp.length ? rKp.map(fmtKpTerm).join('·') : '';
  const kpExpression = activeKpSpecies.length === 0 ? 'N/A (no gases)' : kpDen ? `${kpNum} / (${kpDen})` : kpNum;

  const steps = [
    `Identified ${rows.length} conservation equation(s): ${rows.join(', ')}.`,
    `Solved exact BigInt rational RREF matrix across ${nCols} species (1-dimensional nullspace).`,
    `Cleared rational denominators and reduced by GCD to minimal integer coefficients: [${ints.map(String).join(', ')}].`,
    `Computed Δn_g = ${deltaNg} and equilibrium expressions Kc = ${kcExpression}.`,
  ];

  return {
    reactants,
    products,
    balancedString,
    deltaNg,
    kcExpression,
    kpExpression,
    activeKcSpecies,
    activeKpSpecies,
    steps,
  };
}

export function evaluateChemEquilibrium(
  eq: BalancedChemEquation,
  initialMoles: number[],
  extentXi: number,
  tempK: number,
  volumeL: number
): EquilibriumEvaluation {
  const V = Math.max(1e-6, volumeL);
  const T = Math.max(1, tempK);
  const R_atm = 0.082057;
  const R_J = 8.314;

  let limitingIdx = 0;
  let maxExtent = Infinity;
  eq.reactants.forEach((r, i) => {
    const n0 = Math.max(0, initialMoles[i] ?? 0);
    const lim = n0 / r.coeff;
    if (lim < maxExtent) {
      maxExtent = lim;
      limitingIdx = i;
    }
  });
  if (!Number.isFinite(maxExtent)) maxExtent = 0;
  const xi = Math.max(0, Math.min(extentXi, maxExtent * 0.999999));

  const isActive = (p: PhaseTag) => p !== 's' && p !== 'l';

  const equilibriumMoles = [
    ...eq.reactants.map((sp, i) => {
      const n0 = Math.max(0, initialMoles[i] ?? 0);
      const dn = -sp.coeff * xi;
      const neq = Math.max(0, n0 + dn);
      const conc = isActive(sp.phase) ? neq / V : 0;
      return {
        formula: sp.formula,
        phase: sp.phase,
        side: 'reactant' as const,
        coeff: sp.coeff,
        initialMoles: n0,
        changeMoles: dn,
        eqMoles: neq,
        eqConc: conc,
        eqMassG: neq * sp.molarMass,
      };
    }),
    ...eq.products.map((sp, j) => {
      const idx = eq.reactants.length + j;
      const n0 = Math.max(0, initialMoles[idx] ?? 0);
      const dn = sp.coeff * xi;
      const neq = Math.max(0, n0 + dn);
      const conc = isActive(sp.phase) ? neq / V : 0;
      return {
        formula: sp.formula,
        phase: sp.phase,
        side: 'product' as const,
        coeff: sp.coeff,
        initialMoles: n0,
        changeMoles: dn,
        eqMoles: neq,
        eqConc: conc,
        eqMassG: neq * sp.molarMass,
      };
    }),
  ];

  const prodTerm = (useInit: boolean) => {
    let num = 1;
    let den = 1;
    for (const row of equilibriumMoles) {
      if (!isActive(row.phase)) continue;
      const c = useInit ? row.initialMoles / V : row.eqConc;
      const pow = Math.pow(c, row.coeff);
      if (row.side === 'product') num *= pow;
      else den *= pow;
    }
    if (den <= 1e-30) return null;
    return num / den;
  };

  const qcValue = prodTerm(true);
  const kcValue = prodTerm(false) ?? 0;
  const kpValue = kcValue * Math.pow(R_atm * T, eq.deltaNg);
  const deltaG0kJ = kcValue > 0 ? (-R_J * T * Math.log(kcValue)) / 1000 : NaN;

  let shiftDirection: EquilibriumEvaluation['shiftDirection'] = 'undetermined';
  if (qcValue !== null && Number.isFinite(kcValue) && kcValue > 0) {
    if (Math.abs(qcValue - kcValue) < 1e-6 * Math.max(1, kcValue)) shiftDirection = 'equilibrium';
    else if (qcValue < kcValue) shiftDirection = 'forward';
    else shiftDirection = 'backward';
  }

  return {
    kcValue,
    kpValue,
    qcValue,
    deltaG0kJ,
    limitingReagent: eq.reactants[limitingIdx]?.formula || 'None',
    maxExtent,
    shiftDirection,
    equilibriumMoles,
  };
}
