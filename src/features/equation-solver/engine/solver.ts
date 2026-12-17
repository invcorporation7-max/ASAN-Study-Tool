import {
  astToString,
  C,
  evalAst,
  evalAstComplex,
  formatComplex,
  formatNum,
  getAllSymbolsIncludingI,
  getVars,
  hasVar,
  N,
  normalizeMathUnicode,
  parseExpr,
  simplify,
  subst,
} from './ast';
import { diffWithSteps, integrateWithSteps, isolateWithSteps } from './calculus';
import { getGreekSymbolDef } from './greekSymbols';
import type {
  AmbiguousSymbolInfo,
  AstNode,
  AutoDetectReason,
  AutoDetectResult,
  CollisionEntry,
  Complex,
  CustomConstantDef,
  DerivationStep,
  FormulaType,
  GeometryFigure,
  QuerySymbolInfo,
  SavedSymbolPreferences,
  SolvedItem,
  SolveResult,
  StoredFormula,
  Subject,
  SymbolMeaningOption,
  TrajectorySeries,
  UsedConstantInfo,
} from './types';
import {
  convertFromSI,
  formatFundamentalUnitSystem,
  getCompatibleUnitOptions,
  inferDefaultSiUnit,
  parseOutputParamList,
  parseUnitExpression,
  sameDim,
  splitInputValueAndUnit,
} from './unitParser';
import { PHYSICAL_CONSTANTS } from '../storage/formulaStore';

export const GEO_VARS = new Set([
  'x1', 'y1', 'x2', 'y2', 'x3', 'y3', 'xm', 'ym', 'm_slope', 'h', 'k', 'r',
  'a_conic', 'b_conic', 'a_line', 'b_line', 'c_line', 'd_perp', 'e_ecc', 'e_hyp',
]);

export interface ParsedFormula {
  id: number;
  subject: Subject;
  context: string;
  rawExpr: string;
  formulaType: FormulaType;
  lhs: AstNode;
  rhs: AstNode;
  vars: string[];
  varDefs: Record<string, string>;
  isDiff?: boolean;
  isInt?: boolean;
  target?: string;
  deriv?: string;
  derivNegated?: boolean;
  indep?: string;
  integrand?: AstNode;
}

export function classifyFormulaType(raw: string, context: string, explicitType?: FormulaType): FormulaType {
  if (explicitType) return explicitType;
  const s = raw.trim();
  if (/^([a-zA-Z0-9_]+)\s*=\s*(-)?d(?:\(([^)]+)\)|([a-zA-Z0-9_]+))\/d([a-zA-Z0-9_]+)$/.test(s)) {
    return 'DIFF';
  }
  if (/^([a-zA-Z0-9_]+)\s*=\s*int\s*\(/i.test(s)) {
    return 'INT';
  }
  if (/geom|coord|conic|circle|line|parabola|ellipse|hyperbola/i.test(context)) {
    return 'GEO';
  }
  const eqIdx = s.indexOf('=');
  if (eqIdx > 0) {
    try {
      const vars = new Set<string>();
      getVars(parseExpr(s.slice(0, eqIdx))).forEach((v) => vars.add(v));
      getVars(parseExpr(s.slice(eqIdx + 1))).forEach((v) => vars.add(v));
      for (const v of vars) {
        if (GEO_VARS.has(v)) return 'GEO';
      }
      if (vars.has('x') && vars.has('y') && (vars.has('m_slope') || vars.has('r'))) {
        return 'GEO';
      }
    } catch {
      // ignore
    }
  }
  return 'ALG';
}

function scopeAst(node: AstNode, context: string, collided: Set<string>): AstNode {
  if (node.type === 'sym') {
    if (collided.has(node.name)) {
      return N.sym(`${context}.${node.name}`);
    }
    return node;
  }
  if (node.type === 'neg') return N.neg(scopeAst(node.a, context, collided));
  if (node.type === 'fn') return N.fn(node.name, scopeAst(node.arg, context, collided));
  if (node.type === 'bin') {
    return N.bin(node.op, scopeAst(node.l, context, collided), scopeAst(node.r, context, collided));
  }
  return node;
}

export function parseStoredFormula(
  f: StoredFormula,
  collidedSyms: Set<string> = new Set(),
  explicitType?: FormulaType
): ParsedFormula | null {
  const s = normalizeMathUnicode(f.expr).trim();
  if (!s) return null;
  const fType = classifyFormulaType(s, f.context, explicitType || f.type);
  const ctx = f.context;
  const scopeName = (n: string) => (collidedSyms.has(n) ? `${ctx}.${n}` : n);

  const diffMatch = s.match(
    /^([a-zA-Z0-9_.]+)\s*=\s*(-)?d(?:\(([^)]+)\)|([a-zA-Z0-9_.]+))\/d([a-zA-Z0-9_.]+)$/
  );
  if (diffMatch) {
    const deriv = scopeName(diffMatch[1]);
    const derivNegated = diffMatch[2] === '-';
    const targetRaw = diffMatch[3] || diffMatch[4];
    const target = scopeName(targetRaw);
    const indep = scopeName(diffMatch[5]);
    return {
      id: f.id,
      subject: f.subject || 'Physics',
      context: ctx,
      rawExpr: f.expr,
      formulaType: 'DIFF',
      lhs: N.sym(deriv),
      rhs: N.sym(target),
      vars: Array.from(new Set([deriv, target, indep])),
      varDefs: f.varDefs || {},
      isDiff: true,
      target,
      deriv,
      derivNegated,
      indep,
    };
  }

  const intMatch = s.match(/^([a-zA-Z0-9_.]+)\s*=\s*int\s*\(\s*([^,]+)\s*,\s*([a-zA-Z0-9_.]+)\s*\)$/i);
  if (intMatch) {
    const target = scopeName(intMatch[1]);
    const integrandAst = scopeAst(parseExpr(intMatch[2]), ctx, collidedSyms);
    const indep = scopeName(intMatch[3]);
    const vars = new Set<string>([target, indep]);
    getVars(integrandAst).forEach((v) => vars.add(v));
    return {
      id: f.id,
      subject: f.subject || 'Physics',
      context: ctx,
      rawExpr: f.expr,
      formulaType: 'INT',
      lhs: N.sym(target),
      rhs: integrandAst,
      vars: Array.from(vars),
      varDefs: f.varDefs || {},
      isInt: true,
      target,
      indep,
      integrand: integrandAst,
    };
  }

  const eqIdx = s.indexOf('=');
  if (eqIdx === -1) return null;
  try {
    const lhs = scopeAst(parseExpr(s.slice(0, eqIdx)), ctx, collidedSyms);
    const rhs = scopeAst(parseExpr(s.slice(eqIdx + 1)), ctx, collidedSyms);
    const vars = new Set<string>();
    getVars(lhs).forEach((v) => vars.add(v));
    getVars(rhs).forEach((v) => vars.add(v));
    return {
      id: f.id,
      subject: f.subject || 'Physics',
      context: ctx,
      rawExpr: f.expr,
      formulaType: fType,
      lhs,
      rhs,
      vars: Array.from(vars),
      varDefs: f.varDefs || {},
    };
  } catch {
    return null;
  }
}

function normalizeMeaningKey(m: string): string {
  return m
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function detectCollisions(formulas: StoredFormula[]): Record<string, CollisionEntry[]> {
  const bySym = new Map<string, Map<string, { meaning: string; contexts: Set<string> }>>();
  for (const f of formulas) {
    if (!f.enabled) continue;
    for (const [sym, rawMeaning] of Object.entries(f.varDefs || {})) {
      if (sym === 't' || sym === 'x' || sym === 'y' || sym === 'z') continue;
      if (PHYSICAL_CONSTANTS[sym]) continue;
      const key = normalizeMeaningKey(rawMeaning || sym);
      if (!bySym.has(sym)) bySym.set(sym, new Map());
      const meaningMap = bySym.get(sym)!;
      if (!meaningMap.has(key)) {
        meaningMap.set(key, { meaning: rawMeaning || sym, contexts: new Set([f.context]) });
      } else {
        meaningMap.get(key)!.contexts.add(f.context);
      }
    }
  }
  const collisions: Record<string, CollisionEntry[]> = {};
  for (const [sym, mMap] of bySym.entries()) {
    if (mMap.size > 1) {
      collisions[sym] = Array.from(mMap.values()).map((entry) => ({
        meaning: entry.meaning,
        contexts: Array.from(entry.contexts),
      }));
    }
  }
  return collisions;
}

const COMMON_WORD_TO_STEMS: Record<string, string[]> = {
  area: ['A', 'A_cs', 'A_cap'],
  vel: ['v'],
  velocity: ['v'],
  speed: ['v'],
  mass: ['m', 'M'],
  force: ['F'],
  accel: ['a'],
  acceleration: ['a'],
  time: ['t'],
  dist: ['s', 'd'],
  distance: ['s', 'd'],
  disp: ['s', 'x'],
  displacement: ['s', 'x'],
  press: ['P'],
  pressure: ['P'],
  vol: ['V'],
  volume: ['V'],
  volt: ['V'],
  voltage: ['V'],
  temp: ['T'],
  temperature: ['T'],
  curr: ['I'],
  current: ['I'],
  res: ['R'],
  resistance: ['R'],
  radius: ['r', 'R'],
  height: ['h', 'h_elev', 'H_proj'],
  depth: ['h_depth'],
  len: ['L', 'L_0', 'l_len'],
  length: ['L', 'L_0', 'l_len'],
  charge: ['q', 'Q'],
  energy: ['E', 'K', 'U'],
  power: ['P'],
  work: ['W'],
  freq: ['nu', 'f_freq', 'f_src'],
  frequency: ['nu', 'f_freq', 'f_src'],
  wavelength: ['lam'],
  lambda: ['lam'],
  density: ['rho'],
  resistivity: ['rho_res'],
  moles: ['n'],
  mol: ['n'],
  angle: ['theta'],
  slope: ['m_slope'],
  torque: ['tau'],
  inertia: ['I_mom', 'I_cm'],
  cap: ['C_cap'],
  capacitance: ['C_cap'],
  omega: ['omega'],
  angularvelocity: ['omega'],
  angularacceleration: ['alpha'],
  omega0: ['omega0'],
  alpha: ['alpha'],
  beta: ['beta_fringe', 'beta_therm'],
  gamma: ['gamma'],
  delta: ['Delta_tri', 'd'],
  eps: ['eps0'],
  epsilon: ['eps0'],
  permittivity: ['eps0'],
  eta: ['eta'],
  efficiency: ['eta'],
  viscosity: ['eta'],
  theta: ['theta', 'theta_tr'],
  kappa: ['kappa_d', 'kappa_cond'],
  dielectric: ['kappa_d'],
  conductivity: ['kappa_cond'],
  lam: ['lam'],
  mu: ['mu'],
  friction: ['mu'],
  nu: ['nu'],
  rho: ['rho'],
  sigma: ['sigma_surf', 'sigma_sb'],
  tau: ['tau'],
  phi: ['phi_ac', 'phi0'],
  workfunction: ['phi0'],
  phase: ['phi_ac'],
  flux: ['Phi_B', 'Phi_E'],
  ohm: ['R'],
  ohms: ['R'],
};

function collectVaultKnownSymbols(formulas: StoredFormula[]): {
  knownVaultSyms: Set<string>;
  lowerToSyms: Map<string, string[]>;
  symMeanings: Map<string, string[]>;
} {
  const knownVaultSyms = new Set<string>(['t', 'x', 'y', 'z', 'u', 'v', 'a', 's', 'm', 'F', 'K', 'V', 'P', 'R', 'I', 'T', 'n']);
  Object.keys(PHYSICAL_CONSTANTS).forEach((k) => knownVaultSyms.add(k));
  const symMeanings = new Map<string, string[]>();

  for (const f of formulas) {
    if (!f.enabled) continue;
    for (const [k, v] of Object.entries(f.varDefs || {})) {
      knownVaultSyms.add(k);
      if (!symMeanings.has(k)) symMeanings.set(k, []);
      if (v) symMeanings.get(k)!.push(v.toLowerCase());
    }
    try {
      const s = normalizeMathUnicode(f.expr);
      const eq = s.indexOf('=');
      if (eq > 0) {
        getVars(parseExpr(s.slice(0, eq))).forEach((v) => knownVaultSyms.add(v));
        getVars(parseExpr(s.slice(eq + 1))).forEach((v) => knownVaultSyms.add(v));
      }
    } catch {
      // ignore
    }
  }

  const lowerToSyms = new Map<string, string[]>();
  for (const sym of knownVaultSyms) {
    const lw = sym.toLowerCase();
    if (!lowerToSyms.has(lw)) lowerToSyms.set(lw, []);
    lowerToSyms.get(lw)!.push(sym);
  }
  return { knownVaultSyms, lowerToSyms, symMeanings };
}

export function resolveSymbolAliases(
  querySyms: string[],
  formulas: StoredFormula[],
  savedAliases: Record<string, string> = {}
): Record<string, string> {
  const { knownVaultSyms, lowerToSyms, symMeanings } = collectVaultKnownSymbols(formulas);
  const querySet = new Set(querySyms);
  const aliases: Record<string, string> = {};

  const hasCircuitCtx = querySyms.some((s) => ['V', 'I', 'P', 'C_cap', 'emf'].includes(s));
  const hasRotCtx = querySyms.some((s) => ['L', 'I_mom', 'tau', 'theta', 'omega', 'R'].includes(s));
  const hasElectroCtx = querySyms.some((s) => ['q', 'q1', 'q2', 'eps0', 'E_field', 'F'].includes(s));
  const hasPhotoCtx = querySyms.some((s) => ['K_max', 'nu', 'h_planck', 'lam', 'V_s'].includes(s));
  const hasThermalCtx = querySyms.some((s) => ['alpha_th', 'dT', 'T1', 'T2', 'T'].includes(s));
  const hasRadCtx = querySyms.some((s) => ['T', 'P_rad', 'A'].includes(s));

  for (const raw of querySyms) {
    if (!raw || raw.includes('.')) continue;
    // 1. Saved user alias override
    if (savedAliases[raw]) {
      aliases[raw] = savedAliases[raw];
      continue;
    }
    // 2. Exact match in vault
    if (knownVaultSyms.has(raw)) continue;

    // 3. Subscript index compaction (v_1 -> v1, m_2 -> m2, A_1 -> A1, omega_0 -> omega0)
    const compactSub = raw.replace(/_([0-9]+)$/, '$1');
    if (compactSub !== raw && knownVaultSyms.has(compactSub)) {
      aliases[raw] = compactSub;
      continue;
    }

    // 4. Context-aware Greek disambiguation
    if (raw === 'Omega') {
      aliases[raw] = hasCircuitCtx && !hasRotCtx ? 'R' : 'omega';
      continue;
    }
    if (raw === 'Delta') {
      aliases[raw] = 'Delta_tri';
      continue;
    }
    if (raw === 'Phi') {
      aliases[raw] = hasElectroCtx ? 'Phi_E' : 'Phi_B';
      continue;
    }
    if (raw === 'phi') {
      aliases[raw] = hasPhotoCtx ? 'phi0' : 'phi_ac';
      continue;
    }
    if (raw === 'beta') {
      aliases[raw] = hasThermalCtx ? 'beta_therm' : 'beta_fringe';
      continue;
    }
    if (raw === 'kappa') {
      aliases[raw] = querySet.has('rho_res') ? 'kappa_cond' : 'kappa_d';
      continue;
    }
    if (raw === 'sigma') {
      aliases[raw] = hasRadCtx ? 'sigma_sb' : 'sigma_surf';
      continue;
    }
    if (raw === 'Lam') {
      aliases[raw] = 'Lam_m';
      continue;
    }
    if (raw === 'omega_0') {
      aliases[raw] = 'omega0';
      continue;
    }

    // 5. Case-insensitive exact match
    const ciMatches = lowerToSyms.get(raw.toLowerCase());
    if (ciMatches && ciMatches.length > 0) {
      aliases[raw] = ciMatches[0];
      continue;
    }

    // 6. Base word + trailing index split via COMMON_WORD_TO_STEMS
    const mStem = raw.match(/^([a-zA-Z]+?)_?([0-9]*)$/);
    if (mStem) {
      const stem = mStem[1].toLowerCase();
      const idx = mStem[2];
      const stems = COMMON_WORD_TO_STEMS[stem];
      if (stems) {
        let resolved: string | undefined;
        for (const cand of stems) {
          const withIdx = idx ? `${cand}${idx}` : cand;
          if (knownVaultSyms.has(withIdx)) {
            resolved = withIdx;
            break;
          }
          const withUnderscore = idx ? `${cand}_${idx}` : cand;
          if (knownVaultSyms.has(withUnderscore)) {
            resolved = withUnderscore;
            break;
          }
          if (!idx && knownVaultSyms.has(cand)) {
            resolved = cand;
            break;
          }
        }
        if (resolved) {
          aliases[raw] = resolved;
          continue;
        }
      }
    }

    // 7. Meaning substring fallback
    const lw = raw.toLowerCase().replace(/_/g, ' ');
    if (lw.length >= 3) {
      let bestSym: string | undefined;
      let bestScore = 0;
      for (const [k, meanings] of symMeanings.entries()) {
        for (const mn of meanings) {
          if (mn === lw) {
            bestScore = 100;
            bestSym = k;
          } else if (mn.includes(lw) && bestScore < 50) {
            bestScore = 50;
            bestSym = k;
          }
        }
      }
      if (bestSym) aliases[raw] = bestSym;
    }
  }

  return aliases;
}

function collectOptionsBySymbol(formulas: StoredFormula[]): Map<string, SymbolMeaningOption[]> {
  const map = new Map<string, SymbolMeaningOption[]>();
  for (const f of formulas) {
    if (!f.enabled) continue;
    for (const [sym, meaning] of Object.entries(f.varDefs || {})) {
      if (!map.has(sym)) map.set(sym, []);
      const list = map.get(sym)!;
      if (!list.some((o) => o.context === f.context && normalizeMeaningKey(o.meaning) === normalizeMeaningKey(meaning))) {
        list.push({
          context: f.context,
          subject: f.subject || 'Physics',
          meaning: meaning || sym,
        });
      }
    }
  }
  return map;
}

function scoreContextForQuery(
  formulas: StoredFormula[],
  ctx: string,
  inSyms: Set<string>,
  outSyms: Set<string>,
  explicitCtxSyms: Set<string>,
  preferredCtxBySym: Record<string, string>,
  collidingSyms: Set<string>
): { score: number; matchedVars: string[] } {
  const ctxFormulas = formulas.filter((f) => f.enabled && f.context === ctx);
  let score = 0;
  const matched = new Set<string>();
  if (explicitCtxSyms.has(ctx)) score += 60;

  for (const [sym, prefCtx] of Object.entries(preferredCtxBySym)) {
    if (prefCtx === ctx && (inSyms.has(sym) || outSyms.has(sym))) {
      score += 100;
      matched.add(sym);
    }
  }

  if (ctx === 'Complex Analysis' && (inSyms.has('z') || inSyms.has('i') || outSyms.has('w') || outSyms.has('mod_w'))) {
    score += 14;
  }

  for (const f of ctxFormulas) {
    const parsed = parseStoredFormula(f);
    if (!parsed) continue;
    const nonConstVars = parsed.vars.filter((v) => !PHYSICAL_CONSTANTS[v]);
    let hits = 0;
    for (const v of parsed.vars) {
      const inHit = inSyms.has(v);
      const outHit = outSyms.has(v);
      if (inHit || outHit) {
        matched.add(v);
        if (!PHYSICAL_CONSTANTS[v]) hits++;
        if (v === 't' || v === 'x' || v === 'y') {
          score += 1;
        } else if (collidingSyms.has(v)) {
          score += outHit ? 2.5 : 2;
        } else {
          score += outHit ? 6.5 : 4.5;
        }
      }
    }
    if (nonConstVars.length > 0 && hits === nonConstVars.length) {
      score += 14;
    }
  }

  return { score, matchedVars: Array.from(matched) };
}

export function autoDetectContexts(
  formulas: StoredFormula[],
  rawInputStr: string,
  rawOutputStr: string,
  savedPrefs?: SavedSymbolPreferences
): AutoDetectResult {
  const allContexts = Array.from(new Set(formulas.filter((f) => f.enabled).map((f) => f.context)));
  const normIn = normalizeMathUnicode(rawInputStr);
  const normOut = normalizeMathUnicode(rawOutputStr);
  const rawInSyms = new Set<string>();
  const rawOutSyms = new Set<string>();
  const explicitCtxSyms = new Set<string>();

  for (const seg of normIn.split(',').map((s) => s.trim()).filter(Boolean)) {
    const eq = seg.indexOf('=');
    const lhs = eq >= 0 ? seg.slice(0, eq).trim() : seg;
    if (lhs.includes('.')) explicitCtxSyms.add(lhs.split('.')[0]);
    const base = lhs.replace(/\([^)]*\)/g, '').trim();
    if (base) rawInSyms.add(base);
    if (eq >= 0) {
      try {
        const rhsPart = splitInputValueAndUnit(seg.slice(eq + 1), base).exprPart;
        getAllSymbolsIncludingI(parseExpr(rhsPart)).forEach((s) => {
          if (s.includes('.')) explicitCtxSyms.add(s.split('.')[0]);
          rawInSyms.add(s);
        });
      } catch {
        // ignore
      }
    }
  }

  for (const o of parseOutputParamList(normOut)) {
    if (o.symbol.includes('.')) explicitCtxSyms.add(o.symbol.split('.')[0]);
    rawOutSyms.add(o.symbol);
  }

  const allQueryList = Array.from(new Set([...rawInSyms, ...rawOutSyms]));
  const aliases = resolveSymbolAliases(allQueryList, formulas, savedPrefs?.aliasToCanonical);
  const inSyms = new Set(Array.from(rawInSyms).map((s) => aliases[s] || s));
  const outSyms = new Set(Array.from(rawOutSyms).map((s) => aliases[s] || s));

  const collisions = detectCollisions(formulas);
  const collidingSyms = new Set(Object.keys(collisions));
  const prefCtx = savedPrefs?.contextBySymbol || {};

  // Pass 1 scoring
  const scoreMap = new Map<string, AutoDetectReason>();
  for (const ctx of allContexts) {
    const res = scoreContextForQuery(formulas, ctx, inSyms, outSyms, explicitCtxSyms, prefCtx, collidingSyms);
    if (res.score > 0) {
      scoreMap.set(ctx, { context: ctx, matchedVars: res.matchedVars, score: res.score });
    }
  }

  // Pass 2: 3-hop output-driven bridging
  const bridgedVars = new Set<string>(inSyms);
  for (let hop = 0; hop < 3; hop++) {
    let added = false;
    for (const ctx of allContexts) {
      const r = scoreMap.get(ctx);
      if (!r || r.score < 5) continue;
      for (const f of formulas) {
        if (!f.enabled || f.context !== ctx) continue;
        const parsed = parseStoredFormula(f);
        if (!parsed) continue;
        const nonConst = parsed.vars.filter((v) => !PHYSICAL_CONSTANTS[v]);
        const missing = nonConst.filter((v) => !bridgedVars.has(v));
        if (missing.length === 1) {
          bridgedVars.add(missing[0]);
          added = true;
        }
      }
    }
    if (!added) break;
  }

  for (const ctx of allContexts) {
    let bridgeBoost = 0;
    for (const f of formulas) {
      if (!f.enabled || f.context !== ctx) continue;
      const parsed = parseStoredFormula(f);
      if (!parsed) continue;
      for (const out of outSyms) {
        if (parsed.vars.includes(out)) {
          const othersKnown = parsed.vars.filter((v) => v !== out && !PHYSICAL_CONSTANTS[v]).every((v) => bridgedVars.has(v));
          if (othersKnown) bridgeBoost += 7;
        }
      }
    }
    if (bridgeBoost > 0) {
      const cur = scoreMap.get(ctx);
      if (cur) cur.score += bridgeBoost;
      else scoreMap.set(ctx, { context: ctx, matchedVars: Array.from(outSyms), score: bridgeBoost });
    }
  }

  const ranked = Array.from(scoreMap.values())
    .filter((r) => r.score >= 4.5)
    .sort((a, b) => b.score - a.score);

  const selected: string[] = [];
  const avoidedCollisions: string[] = [];
  const chosenMeaningBySym = new Map<string, string>();
  const outProvidedBySelected = new Set<string>();

  for (const r of ranked) {
    let conflict = false;
    let uniquelyServesOutput = false;
    const ctxVarMeanings = new Map<string, string>();
    const ctxOutputs = new Set<string>();
    for (const f of formulas) {
      if (!f.enabled || f.context !== r.context) continue;
      for (const [k, mn] of Object.entries(f.varDefs || {})) {
        ctxVarMeanings.set(k, normalizeMeaningKey(mn || k));
        if (outSyms.has(k)) ctxOutputs.add(k);
      }
    }
    for (const out of ctxOutputs) {
      if (!outProvidedBySelected.has(out)) uniquelyServesOutput = true;
    }
    for (const [sym, mn] of ctxVarMeanings.entries()) {
      if (!inSyms.has(sym) && !outSyms.has(sym)) continue;
      if (prefCtx[sym] && prefCtx[sym] !== r.context) continue;
      const prev = chosenMeaningBySym.get(sym);
      if (prev && prev !== mn) {
        conflict = true;
        avoidedCollisions.push(`${sym}: kept "${prev}" over "${r.context}"`);
      }
    }
    if (!conflict || uniquelyServesOutput || explicitCtxSyms.has(r.context)) {
      selected.push(r.context);
      for (const [sym, mn] of ctxVarMeanings.entries()) {
        if (!chosenMeaningBySym.has(sym)) chosenMeaningBySym.set(sym, mn);
      }
      ctxOutputs.forEach((o) => outProvidedBySelected.add(o));
    }
  }

  if (selected.length === 0) {
    selected.push(...ranked.slice(0, 2).map((r) => r.context));
  }
  if (selected.length === 0) {
    selected.push('Kinematics');
  }

  return { contexts: selected, reasons: ranked, avoidedCollisions };
}

export function getAmbiguousSymbolsForQuery(
  formulas: StoredFormula[],
  rawInputStr: string,
  rawOutputStr: string,
  savedPrefs?: SavedSymbolPreferences,
  activeContexts?: string[]
): AmbiguousSymbolInfo[] {
  const allInfo = getAllQuerySymbolsInfo(formulas, rawInputStr, rawOutputStr, savedPrefs, activeContexts);
  return allInfo
    .filter((i) => i.options.length > 1)
    .map((i) => ({
      symbol: i.canonicalSymbol,
      detectedContext: i.detectedContext || i.options[0].context,
      detectedMeaning: i.detectedMeaning,
      isOverridden: i.isOverridden,
      options: i.options,
    }));
}

export function getAllQuerySymbolsInfo(
  formulas: StoredFormula[],
  rawInputStr: string,
  rawOutputStr: string,
  savedPrefs?: SavedSymbolPreferences,
  activeContexts?: string[]
): QuerySymbolInfo[] {
  const normIn = normalizeMathUnicode(rawInputStr);
  const normOut = normalizeMathUnicode(rawOutputStr);
  const rawSyms = new Set<string>();

  for (const seg of normIn.split(',').map((s) => s.trim()).filter(Boolean)) {
    const eq = seg.indexOf('=');
    const lhs = eq >= 0 ? seg.slice(0, eq).trim() : seg;
    const base = lhs.replace(/\([^)]*\)/g, '').trim();
    if (base && !base.includes('.')) rawSyms.add(base);
    if (eq >= 0) {
      try {
        const rhsPart = splitInputValueAndUnit(seg.slice(eq + 1), base).exprPart;
        getVars(parseExpr(rhsPart)).forEach((s) => {
          if (!s.includes('.')) rawSyms.add(s);
        });
      } catch {
        // ignore
      }
    }
  }
  for (const o of parseOutputParamList(normOut)) {
    if (o.symbol && !o.symbol.includes('.')) rawSyms.add(o.symbol);
  }

  const rawList = Array.from(rawSyms);
  const aliases = resolveSymbolAliases(rawList, formulas, savedPrefs?.aliasToCanonical);
  const optionsBySym = collectOptionsBySymbol(formulas);
  const activeSet = new Set(activeContexts || []);
  const customMeanings = savedPrefs?.customMeaningBySymbol || {};
  const ctxOverrides = savedPrefs?.contextBySymbol || {};

  return rawList.map((raw) => {
    const canonical = aliases[raw] || raw;
    const options = optionsBySym.get(canonical) || [];
    const customMeaning = customMeanings[raw] || customMeanings[canonical];
    const overrideCtx = ctxOverrides[canonical];
    const isAliasMapped = Boolean(aliases[raw] && aliases[raw] !== raw);
    const isOverridden = Boolean(overrideCtx || customMeaning || savedPrefs?.aliasToCanonical?.[raw]);

    let detectedContext = overrideCtx;
    if (!detectedContext && options.length > 0) {
      const actOpt = options.find((o) => activeSet.has(o.context));
      detectedContext = actOpt ? actOpt.context : options[0].context;
    }

    let detectedMeaning = customMeaning || '';
    if (!detectedMeaning && options.length > 0) {
      const matchedOpt = options.find((o) => o.context === detectedContext) || options[0];
      detectedMeaning = matchedOpt.meaning;
    }
    if (!detectedMeaning && PHYSICAL_CONSTANTS[canonical]) {
      detectedMeaning = PHYSICAL_CONSTANTS[canonical].name;
    }
    if (!detectedMeaning && canonical === 'u') {
      detectedMeaning = 'Initial Velocity';
    }
    if (!detectedMeaning) {
      const gDef = getGreekSymbolDef(canonical);
      if (gDef) detectedMeaning = gDef.shortMeaning;
    }

    let status: QuerySymbolInfo['status'] = 'unrecognized';
    if (options.length > 1 && !isOverridden) {
      status = 'ambiguous';
    } else if (options.length >= 1 || Boolean(PHYSICAL_CONSTANTS[canonical]) || canonical === 'u' || Boolean(customMeaning)) {
      status = 'identified';
    }

    return {
      rawSymbol: raw,
      canonicalSymbol: canonical,
      status,
      detectedContext,
      detectedMeaning: detectedMeaning || 'Unrecognized symbol',
      isOverridden,
      isAliasMapped,
      mappedAlias: isAliasMapped ? canonical : undefined,
      customMeaning,
      options,
    };
  });
}

export function findRoot(
  fn: (x: number) => number,
  preferNonNegative = true
): number | null {
  const candidates: number[] = [];
  if (preferNonNegative) {
    for (let x = 0; x <= 20; x += 0.05) candidates.push(Number(x.toFixed(4)));
    for (let x = 21; x <= 500; x += 1) candidates.push(x);
    for (let exp = -12; exp <= 12; exp++) {
      const base = Math.pow(10, exp);
      for (const m of [1, 1.5, 2, 3, 4, 5, 7, 8.5]) candidates.push(m * base);
    }
  } else {
    for (let x = -50; x <= 50; x += 0.1) candidates.push(Number(x.toFixed(4)));
    for (let x = -1000; x < -50; x += 5) candidates.push(x);
    for (let x = 55; x <= 1000; x += 5) candidates.push(x);
    for (let exp = -12; exp <= 12; exp++) {
      const base = Math.pow(10, exp);
      for (const m of [1, 2, 5]) {
        candidates.push(m * base);
        candidates.push(-m * base);
      }
    }
  }

  candidates.sort((a, b) => a - b);
  let prevX: number | null = null;
  let prevY: number | null = null;

  for (const x of candidates) {
    let y: number;
    try {
      y = fn(x);
    } catch {
      continue;
    }
    if (!Number.isFinite(y)) continue;
    if (Math.abs(y) < 1e-12) return x;
    if (prevX !== null && prevY !== null && ((prevY < 0 && y > 0) || (prevY > 0 && y < 0))) {
      let lo = prevX;
      let hi = x;
      let fLo = prevY;
      for (let i = 0; i < 70; i++) {
        const mid = 0.5 * (lo + hi);
        const fMid = fn(mid);
        if (!Number.isFinite(fMid)) break;
        if (Math.abs(fMid) < 1e-12 || Math.abs(hi - lo) < 1e-12) return mid;
        if ((fLo < 0 && fMid < 0) || (fLo > 0 && fMid > 0)) {
          lo = mid;
          fLo = fMid;
        } else {
          hi = mid;
        }
      }
      return 0.5 * (lo + hi);
    }
    prevX = x;
    prevY = y;
  }
  return null;
}

export function extractGeometryFigures(
  knownNums: Record<string, number>,
  funcs: Record<string, AstNode>,
  activeRels: ParsedFormula[]
): GeometryFigure[] {
  const figs: GeometryFigure[] = [];
  if (Number.isFinite(knownNums['x1']) && Number.isFinite(knownNums['y1'])) {
    figs.push({ kind: 'point', label: 'P₁', x: knownNums['x1'], y: knownNums['y1'], color: '#22d3ee' });
  }
  if (Number.isFinite(knownNums['x2']) && Number.isFinite(knownNums['y2'])) {
    figs.push({ kind: 'point', label: 'P₂', x: knownNums['x2'], y: knownNums['y2'], color: '#34d399' });
  }
  if (
    Number.isFinite(knownNums['x1']) &&
    Number.isFinite(knownNums['y1']) &&
    Number.isFinite(knownNums['x2']) &&
    Number.isFinite(knownNums['y2'])
  ) {
    const dx = knownNums['x2'] - knownNums['x1'];
    const dy = knownNums['y2'] - knownNums['y1'];
    figs.push({
      kind: 'segment',
      label: 'P₁P₂',
      x1: knownNums['x1'],
      y1: knownNums['y1'],
      x2: knownNums['x2'],
      y2: knownNums['y2'],
      distance: Math.hypot(dx, dy),
    });
  }
  if (Number.isFinite(knownNums['h']) && Number.isFinite(knownNums['k']) && Number.isFinite(knownNums['r']) && knownNums['r'] > 0) {
    const h = knownNums['h'];
    const k = knownNums['k'];
    const r = knownNums['r'];
    figs.push({ kind: 'point', label: 'Center', x: h, y: k, color: '#fbbf24' });
    figs.push({
      kind: 'circle',
      label: `Circle r=${formatNum(r)}`,
      h,
      k,
      r,
      equation: `(x - ${formatNum(h)})^2 + (y - ${formatNum(k)})^2 = ${formatNum(r * r)}`,
    });
  }
  if (Number.isFinite(knownNums['m_slope']) && Number.isFinite(knownNums['c_line'])) {
    figs.push({
      kind: 'line',
      label: 'Line',
      slope: knownNums['m_slope'],
      intercept: knownNums['c_line'],
      equation: `y = ${formatNum(knownNums['m_slope'])}x + ${formatNum(knownNums['c_line'])}`,
    });
  } else if (
    Number.isFinite(knownNums['a_line']) &&
    Number.isFinite(knownNums['b_line']) &&
    Math.abs(knownNums['b_line']) > 1e-12 &&
    Number.isFinite(knownNums['c_line'])
  ) {
    const m = -knownNums['a_line'] / knownNums['b_line'];
    const c = -knownNums['c_line'] / knownNums['b_line'];
    figs.push({
      kind: 'line',
      label: 'Line',
      slope: m,
      intercept: c,
      equation: `${formatNum(knownNums['a_line'])}x + ${formatNum(knownNums['b_line'])}y + ${formatNum(knownNums['c_line'])} = 0`,
    });
  }

  for (const rel of activeRels) {
    if (rel.formulaType !== 'GEO' || rel.isDiff || rel.isInt) continue;
    const vars = new Set(rel.vars);
    if (!vars.has('x') || !vars.has('y')) continue;
    const missingNonXY = rel.vars.filter((v) => v !== 'x' && v !== 'y' && !Number.isFinite(knownNums[v]) && !funcs[v]);
    if (missingNonXY.length === 0) {
      const diffNode = simplify(N.bin('-', rel.lhs, rel.rhs));
      figs.push({
        kind: 'implicit',
        label: rel.context,
        exprAst: diffNode,
        env: { ...knownNums },
        equation: rel.rawExpr,
      });
    }
  }
  return figs;
}

export function tryRK4Fallback(
  rawExprs: Record<string, string>,
  diffRels: ParsedFormula[],
  knownNums: Record<string, number>,
  initVals: Record<string, number>,
  indep: string,
  reqOutputs: string[]
): {
  solvedNums: Record<string, number>;
  trajectories: TrajectorySeries[];
  steps: DerivationStep[];
} | null {
  const exprEntries = Object.entries(rawExprs);
  if (exprEntries.length === 0 || diffRels.length === 0) return null;

  // Build ordered differential chain [state_0, state_1, ..., topDeriv]
  // e.g. v = ds/dt, a = dv/dt -> order: ['s', 'v', 'a']
  const relByDeriv = new Map<string, ParsedFormula>();
  for (const r of diffRels) {
    if (r.deriv && r.target) relByDeriv.set(r.deriv, r);
  }
  let topDeriv: string | null = exprEntries.find(([sym]) => relByDeriv.has(sym) || diffRels.some((d) => d.deriv === sym))?.[0] || null;
  if (!topDeriv) return null;

  const states: string[] = [];
  let curTarget: string | undefined = topDeriv;
  const visited = new Set<string>();
  while (curTarget && !visited.has(curTarget)) {
    visited.add(curTarget);
    const r = relByDeriv.get(curTarget);
    if (!r || !r.target) break;
    states.unshift(r.target);
    curTarget = r.target;
  }
  if (states.length === 0) return null;

  const topExprAst = parseExpr(rawExprs[topDeriv]);
  const dt = 0.01;
  const hasT = Number.isFinite(knownNums[indep]);

  const evalStateDeriv = (tVal: number, st: Record<string, number>): number => {
    const env: Record<string, number> = { ...knownNums, ...st, [indep]: tVal };
    return evalAst(topExprAst, env);
  };

  const rk4Step = (tVal: number, stateArr: number[], h: number): number[] => {
    const makeMap = (arr: number[]) => {
      const m: Record<string, number> = {};
      states.forEach((s, idx) => (m[s] = arr[idx]));
      return m;
    };
    const derivs = (tt: number, arr: number[]): number[] => {
      const m = makeMap(arr);
      const res: number[] = [];
      for (let i = 0; i < states.length - 1; i++) {
        res.push(arr[i + 1]);
      }
      res.push(evalStateDeriv(tt, m));
      return res;
    };
    const k1 = derivs(tVal, stateArr);
    const k2 = derivs(tVal + 0.5 * h, stateArr.map((v, i) => v + 0.5 * h * k1[i]));
    const k3 = derivs(tVal + 0.5 * h, stateArr.map((v, i) => v + 0.5 * h * k2[i]));
    const k4 = derivs(tVal + h, stateArr.map((v, i) => v + h * k3[i]));
    return stateArr.map((v, i) => v + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  };

  let stateArr = states.map((s) => (Number.isFinite(initVals[s]) ? initVals[s] : 0));
  let curT = 0;
  const rawHistory: Array<{ t: number; arr: number[] }> = [{ t: 0, arr: [...stateArr] }];

  if (hasT) {
    const targetT = knownNums[indep];
    const totalSteps = Math.max(1, Math.min(20000, Math.ceil(Math.abs(targetT) / dt)));
    const h = targetT / totalSteps;
    for (let i = 0; i < totalSteps; i++) {
      stateArr = rk4Step(curT, stateArr, h);
      curT += h;
      if (i % Math.max(1, Math.floor(totalSteps / 220)) === 0 || i === totalSteps - 1) {
        rawHistory.push({ t: curT, arr: [...stateArr] });
      }
    }
  } else {
    // Event detection mode
    const eventVar = states.find((s) => Number.isFinite(knownNums[s]));
    if (!eventVar) return null;
    const eventIdx = states.indexOf(eventVar);
    const eventTargetVal = knownNums[eventVar];
    let prevDiff = stateArr[eventIdx] - eventTargetVal;
    let found = false;
    for (let step = 0; step < 40000; step++) {
      const nextArr = rk4Step(curT, stateArr, dt);
      const nextT = curT + dt;
      const nextDiff = nextArr[eventIdx] - eventTargetVal;
      if ((prevDiff <= 0 && nextDiff >= 0) || (prevDiff >= 0 && nextDiff <= 0)) {
        // Bisection refinement (35 steps)
        let lo = 0;
        let hi = dt;
        for (let b = 0; b < 35; b++) {
          const mid = 0.5 * (lo + hi);
          const midArr = rk4Step(curT, stateArr, mid);
          const midDiff = midArr[eventIdx] - eventTargetVal;
          if ((prevDiff <= 0 && midDiff >= 0) || (prevDiff >= 0 && midDiff <= 0)) {
            hi = mid;
          } else {
            lo = mid;
          }
        }
        const hExact = 0.5 * (lo + hi);
        stateArr = rk4Step(curT, stateArr, hExact);
        curT += hExact;
        rawHistory.push({ t: curT, arr: [...stateArr] });
        found = true;
        break;
      }
      stateArr = nextArr;
      curT = nextT;
      prevDiff = nextDiff;
      if (step % 20 === 0) rawHistory.push({ t: curT, arr: [...stateArr] });
    }
    if (!found) return null;
  }

  const solvedNums: Record<string, number> = { ...knownNums, [indep]: curT };
  states.forEach((s, idx) => {
    solvedNums[s] = stateArr[idx];
  });
  solvedNums[topDeriv] = evalStateDeriv(curT, solvedNums);

  const trajectories: TrajectorySeries[] = states
    .filter((s) => reqOutputs.includes(s) || s === states[0] || s === states[1])
    .map((s, _i) => {
      const sIdx = states.indexOf(s);
      return {
        symbol: s,
        indep,
        points: rawHistory.map((h) => ({ x: h.t, y: h.arr[sIdx] })),
      };
    });

  const steps: DerivationStep[] = [
    {
      id: 1,
      category: 'rk4',
      title: `4th-Order Runge-Kutta ODE Integration (${topDeriv})`,
      formula: `${topDeriv} = ${rawExprs[topDeriv]}, dt = ${dt}`,
      result: `${indep} = ${formatNum(curT)}, ${states.map((s, i) => `${s}=${formatNum(stateArr[i])}`).join(', ')}`,
      explanation: `Integrated coupled differential system over ${states.join(' → ')} using RK4 numerical stepping.`,
    },
  ];

  return { solvedNums, trajectories, steps };
}

export function solveSystem(
  allFormulas: StoredFormula[],
  rawInputStr: string,
  rawOutputStr: string,
  activeContexts: string[],
  savedPrefs?: SavedSymbolPreferences
): SolveResult {
  const steps: DerivationStep[] = [];
  let nextStepId = 1;
  const pushStep = (s: Omit<DerivationStep, 'id'>) => {
    steps.push({ id: nextStepId++, ...s });
  };

  const normIn = normalizeMathUnicode(rawInputStr);
  const normOut = normalizeMathUnicode(rawOutputStr);
  const collisions = detectCollisions(allFormulas);

  // Gather raw symbols for alias mapping
  const rawQuerySyms = new Set<string>();
  for (const seg of normIn.split(',').map((s) => s.trim()).filter(Boolean)) {
    const eq = seg.indexOf('=');
    const lhs = eq >= 0 ? seg.slice(0, eq).trim() : seg;
    const base = lhs.replace(/\([^)]*\)/g, '').trim();
    if (base && !base.includes('.')) rawQuerySyms.add(base);
    if (eq >= 0) {
      try {
        const rhsExpr = splitInputValueAndUnit(seg.slice(eq + 1), base).exprPart;
        getVars(parseExpr(rhsExpr)).forEach((s) => {
          if (!s.includes('.')) rawQuerySyms.add(s);
        });
      } catch {
        // ignore
      }
    }
  }
  const outputSpecs = parseOutputParamList(normOut);
  for (const o of outputSpecs) {
    if (o.symbol && !o.symbol.includes('.')) rawQuerySyms.add(o.symbol);
  }

  const appliedAliases = resolveSymbolAliases(Array.from(rawQuerySyms), allFormulas, savedPrefs?.aliasToCanonical);
  const toCanon = (sym: string) => appliedAliases[sym] || sym;

  // Build meaning lookup across active contexts
  const varDefsByCanon = new Map<string, { meaning: string; context: string }>();
  const activeSet = new Set(activeContexts);
  for (const f of allFormulas) {
    if (!f.enabled) continue;
    if (!activeSet.has(f.context)) continue;
    for (const [k, mn] of Object.entries(f.varDefs || {})) {
      if (!varDefsByCanon.has(k)) {
        varDefsByCanon.set(k, { meaning: mn, context: f.context });
      }
    }
  }

  // Colliding symbols that appear across multiple ACTIVE contexts get scoped
  const activeMeaningsPerSym = new Map<string, Set<string>>();
  for (const f of allFormulas) {
    if (!f.enabled || !activeSet.has(f.context)) continue;
    for (const [k, mn] of Object.entries(f.varDefs || {})) {
      if (k === 't' || k === 'x' || k === 'y' || k === 'z' || PHYSICAL_CONSTANTS[k]) continue;
      if (!activeMeaningsPerSym.has(k)) activeMeaningsPerSym.set(k, new Set());
      activeMeaningsPerSym.get(k)!.add(normalizeMeaningKey(mn));
    }
  }
  const collidedSyms = new Set<string>();
  for (const [k, set] of activeMeaningsPerSym.entries()) {
    if (set.size > 1) collidedSyms.add(k);
  }

  const resolvedConflicts: Record<string, { context: string; meaning: string; source: 'saved' | 'auto' }> = {};
  const bareToScoped: Record<string, string> = {};
  const allCanonicalInQuery = new Set(Array.from(rawQuerySyms).map(toCanon));
  for (const sym of collidedSyms) {
    if (!allCanonicalInQuery.has(sym)) continue;
    const prefCtx = savedPrefs?.contextBySymbol?.[sym];
    if (prefCtx && activeSet.has(prefCtx)) {
      const fMatch = allFormulas.find((f) => f.enabled && f.context === prefCtx && f.varDefs?.[sym]);
      if (fMatch) {
        bareToScoped[sym] = `${prefCtx}.${sym}`;
        resolvedConflicts[sym] = { context: prefCtx, meaning: fMatch.varDefs[sym], source: 'saved' };
        continue;
      }
    }
    // Companion variable score inside active contexts
    let bestCtx = activeContexts[0] || '';
    let bestHits = -1;
    let bestMn = sym;
    for (const ctx of activeContexts) {
      const ctxFs = allFormulas.filter((f) => f.enabled && f.context === ctx && f.varDefs?.[sym]);
      if (ctxFs.length === 0) continue;
      let hits = 0;
      for (const cf of ctxFs) {
        const p = parseStoredFormula(cf);
        if (p) {
          for (const v of p.vars) {
            if (v !== sym && allCanonicalInQuery.has(v)) hits++;
          }
        }
      }
      if (hits > bestHits) {
        bestHits = hits;
        bestCtx = ctx;
        bestMn = ctxFs[0].varDefs[sym] || sym;
      }
    }
    if (bestCtx) {
      bareToScoped[sym] = `${bestCtx}.${sym}`;
      resolvedConflicts[sym] = { context: bestCtx, meaning: bestMn, source: 'auto' };
    }
  }

  const scopeUserSym = (rawSym: string) => {
    if (rawSym.includes('.')) return rawSym;
    const c = toCanon(rawSym);
    return bareToScoped[c] || c;
  };
  const unscopeSym = (s: string) => (s.includes('.') ? s.split('.').slice(1).join('.') : s);

  const scopeUserAst = (node: AstNode): AstNode => {
    if (node.type === 'sym') {
      if (node.name === 'pi' || node.name === 'e' || node.name === 'i') return node;
      return N.sym(scopeUserSym(node.name));
    }
    if (node.type === 'neg') return N.neg(scopeUserAst(node.a));
    if (node.type === 'fn') return N.fn(node.name, scopeUserAst(node.arg));
    if (node.type === 'bin') return N.bin(node.op, scopeUserAst(node.l), scopeUserAst(node.r));
    return node;
  };

  // State maps
  const knownNums: Record<string, number> = {};
  const initVals: Record<string, number> = {};
  const symbolicInitVals: Record<string, AstNode> = {};
  const funcs: Record<string, AstNode> = {};
  const symbolicConsts: Record<string, AstNode> = {};
  const rawExprs: Record<string, string> = {};
  const knownComplex: Record<string, Complex> = {};
  const complexExprs: Record<string, AstNode> = {};
  const explicitConstantInputs = new Set<string>();
  const depsByVar = new Map<string, Set<string>>();
  let isComplexMode = false;
  let indep = 't';

  const recordDep = (target: string, deps: Iterable<string>) => {
    if (!depsByVar.has(target)) depsByVar.set(target, new Set());
    const set = depsByVar.get(target)!;
    for (const d of deps) set.add(d);
  };

  const inlineSiConversions: string[] = [];
  const rawSegments = normIn.split(',').map((s) => s.trim()).filter(Boolean);

  for (const seg of rawSegments) {
    const eq = seg.indexOf('=');
    const rawLhs = eq >= 0 ? seg.slice(0, eq).trim() : seg;
    const icMatch = rawLhs.match(/^([a-zA-Z0-9_.]+)\s*\(\s*0\s*\)$/);
    if (icMatch && eq >= 0) {
      const sym = scopeUserSym(icMatch[1]);
      const rhsSplit = splitInputValueAndUnit(seg.slice(eq + 1), unscopeSym(sym));
      try {
        const rhsAst = scopeUserAst(parseExpr(rhsSplit.exprPart));
        const vars = Array.from(getVars(rhsAst));
        if (vars.length === 0) {
          let val = evalAst(rhsAst, {});
          if (rhsSplit.unit) {
            val = rhsSplit.unit.isAffineTemp ? val + rhsSplit.unit.toSiOffset : val * rhsSplit.unit.toSiScale;
          }
          initVals[sym] = val;
        } else {
          symbolicInitVals[sym] = rhsAst;
        }
      } catch {
        // ignore
      }
      continue;
    }

    const sym = scopeUserSym(rawLhs);
    const bareSym = unscopeSym(sym);
    if (eq === -1) {
      symbolicConsts[sym] = N.sym(sym);
      continue;
    }

    const rawRhs = seg.slice(eq + 1).trim();
    const { exprPart, unit: inputUnit } = splitInputValueAndUnit(rawRhs, bareSym);

    try {
      const parsedRaw = parseExpr(exprPart);
      const symsAll = getAllSymbolsIncludingI(parsedRaw);
      const hasComplexMarker = symsAll.has('i') || bareSym === 'z' || bareSym === 'w' || activeSet.has('Complex Analysis');

      if (hasComplexMarker && (symsAll.has('i') || symsAll.has('z') || bareSym === 'z')) {
        isComplexMode = true;
        const scopedAst = scopeUserAst(parsedRaw);
        const nonIZVars = Array.from(getVars(scopedAst)).filter((v) => v !== 'z');
        if (nonIZVars.length === 0 && !getVars(scopedAst).has('z')) {
          knownComplex[sym] = evalAstComplex(scopedAst, {});
          if (sym === 'z') complexExprs['z'] = scopedAst;
        } else {
          complexExprs[sym] = scopedAst;
        }
        continue;
      }

      const rhsAst = scopeUserAst(parsedRaw);
      const rhsVars = Array.from(getVars(rhsAst));
      if (PHYSICAL_CONSTANTS[bareSym] && rhsVars.length === 0) {
        explicitConstantInputs.add(bareSym);
      }

      if (rhsVars.length === 0) {
        let numVal = evalAst(rhsAst, {});
        if (inputUnit && !inputUnit.isDimensionless) {
          const siVal = inputUnit.isAffineTemp
            ? numVal * inputUnit.toSiScale + inputUnit.toSiOffset
            : numVal * inputUnit.toSiScale;
          inlineSiConversions.push(`${bareSym}: ${rawRhs} → ${formatNum(siVal)} SI`);
          numVal = siVal;
        } else if (inputUnit && inputUnit.isAngle) {
          const siVal = numVal * inputUnit.toSiScale;
          inlineSiConversions.push(`${bareSym}: ${rawRhs} → ${formatNum(siVal)} rad`);
          numVal = siVal;
        }
        knownNums[sym] = numVal;
        if (bareSym === 'u') initVals['v'] = numVal;
      } else {
        const scaledAst =
          inputUnit && Math.abs(inputUnit.toSiScale - 1) > 1e-12
            ? simplify(N.bin('*', rhsAst, N.num(inputUnit.toSiScale)))
            : rhsAst;
        if (inputUnit && Math.abs(inputUnit.toSiScale - 1) > 1e-12) {
          inlineSiConversions.push(`${bareSym}: ${rawRhs} → (${astToString(scaledAst)}) SI`);
        }

        // Detect coupled ODE/time functions vs symbolic scalar constants
        const isOdeOrTimeFn =
          bareSym === 'a' ||
          bareSym === 'v' ||
          bareSym === 's' ||
          bareSym === 'y' ||
          rhsVars.includes('t') ||
          rhsVars.includes('x');
        if (isOdeOrTimeFn && (rhsVars.includes('t') || rhsVars.includes('v') || rhsVars.includes('s') || rhsVars.includes('y'))) {
          funcs[sym] = scaledAst;
          rawExprs[sym] = astToString(scaledAst);
          if (rhsVars.includes('x') && !rhsVars.includes('t')) indep = 'x';
        } else {
          symbolicConsts[sym] = scaledAst;
          if (bareSym === 'u') symbolicInitVals['v'] = scaledAst;
        }
      }
    } catch {
      // ignore unparseable RHS
    }
  }

  if (inlineSiConversions.length > 0) {
    pushStep({
      category: 'setup',
      title: 'Inline Input Units Converted to SI',
      formula: inlineSiConversions.join(' · '),
      result: `${inlineSiConversions.length} unit(s) normalized`,
      explanation: 'Converted user-supplied non-SI units into coherent SI units before symbolic and numerical solving.',
    });
  }

  // Filter active formulas & parse them
  const activeRels: ParsedFormula[] = [];
  for (const f of allFormulas) {
    if (!f.enabled || !activeSet.has(f.context)) continue;
    const p = parseStoredFormula(f, collidedSyms);
    if (p) activeRels.push(p);
  }

  // Dynamic Constants Injection
  const customConsts = savedPrefs?.customConstants || {};
  const overrides = savedPrefs?.constantOverrides || {};
  const usedConstantMap = new Map<string, UsedConstantInfo>();

  const allConstCandidates = new Set<string>([
    ...Object.keys(PHYSICAL_CONSTANTS),
    ...Object.keys(customConsts),
  ]);

  for (const rel of activeRels) {
    for (const v of rel.vars) {
      const bare = unscopeSym(v);
      if (!allConstCandidates.has(bare)) continue;
      if (knownNums[v] !== undefined || symbolicConsts[v] !== undefined) {
        if (PHYSICAL_CONSTANTS[bare]) {
          const def = PHYSICAL_CONSTANTS[bare];
          usedConstantMap.set(bare, {
            symbol: bare,
            name: def.name,
            unit: def.unit,
            defaultValue: def.value,
            activeValue: knownNums[v],
            isSymbolic: knownNums[v] === undefined,
            source: 'input',
          });
        }
        continue;
      }

      const ov = overrides[bare];
      const cust: CustomConstantDef | undefined = customConsts[bare];
      const def = PHYSICAL_CONSTANTS[bare];

      if (ov === 'symbolic') {
        symbolicConsts[v] = N.sym(bare);
        usedConstantMap.set(bare, {
          symbol: bare,
          name: def?.name || cust?.name || bare,
          unit: def?.unit || cust?.unit || '',
          defaultValue: def?.value ?? cust?.value ?? 1,
          isSymbolic: true,
          source: 'override',
        });
      } else if (typeof ov === 'number' && Number.isFinite(ov)) {
        knownNums[v] = ov;
        usedConstantMap.set(bare, {
          symbol: bare,
          name: def?.name || cust?.name || bare,
          unit: def?.unit || cust?.unit || '',
          defaultValue: def?.value ?? cust?.value ?? ov,
          activeValue: ov,
          isSymbolic: false,
          source: 'override',
        });
      } else if (cust && Number.isFinite(cust.value)) {
        knownNums[v] = cust.value;
        usedConstantMap.set(bare, {
          symbol: bare,
          name: cust.name || bare,
          unit: cust.unit || '',
          defaultValue: cust.value,
          activeValue: cust.value,
          isSymbolic: false,
          source: 'custom',
        });
      } else if (def) {
        knownNums[v] = def.value;
        usedConstantMap.set(bare, {
          symbol: bare,
          name: def.name,
          unit: def.unit,
          defaultValue: def.value,
          activeValue: def.value,
          isSymbolic: false,
          source: 'default',
        });
      }
    }
  }

  // Dynamic Kinematics SUVAT Bridge (when no time/state ODE expression provided)
  const hasDynamicKinematicsExpr = Object.keys(rawExprs).length > 0;
  if (activeSet.has('Kinematics') && !hasDynamicKinematicsExpr) {
    const suvatExprs: Array<{ id: number; expr: string; note: string }> = [
      { id: -101, expr: 'v = u + a * t', note: '1st Equation of Motion' },
      { id: -102, expr: 's = u * t + 0.5 * a * t^2', note: '2nd Equation of Motion' },
      { id: -103, expr: 'v^2 = u^2 + 2 * a * s', note: '3rd Equation of Motion' },
      { id: -104, expr: 's = 0.5 * (u + v) * t', note: 'Average Velocity Displacement' },
    ];
    for (const se of suvatExprs) {
      const p = parseStoredFormula(
        { id: se.id, subject: 'Physics', context: 'Kinematics', expr: se.expr, varDefs: {}, enabled: true, notes: se.note },
        collidedSyms
      );
      if (p) activeRels.push(p);
    }
  }

  // Dynamic Mechanical Work Bridge
  if (activeSet.has('Energy') && !hasDynamicKinematicsExpr) {
    const workExpr = allCanonicalInQuery.has('theta') && !activeSet.has('Projectile Motion')
      ? 'W = F * s * cos(theta)'
      : 'W = F * s';
    const p = parseStoredFormula(
      { id: -105, subject: 'Physics', context: 'Energy', expr: workExpr, varDefs: {}, enabled: true },
      collidedSyms
    );
    if (p) activeRels.push(p);
  }

  // Default Zero ICs for DIFF targets when no explicit IC was provided
  const diffRels = activeRels.filter((r) => r.isDiff);
  const intRels = activeRels.filter((r) => r.isInt);
  const algRels = activeRels.filter((r) => !r.isDiff && !r.isInt);

  for (const r of diffRels) {
    if (r.target && initVals[r.target] === undefined && symbolicInitVals[r.target] === undefined) {
      initVals[r.target] = 0;
    }
  }

  // Complex Propagation
  if (isComplexMode) {
    for (let iter = 0; iter < 6; iter++) {
      for (const rel of algRels) {
        if (rel.lhs.type === 'sym') {
          const lhsName = rel.lhs.name;
          if (knownComplex[lhsName] || complexExprs[lhsName]) continue;
          const reqVars = Array.from(getVars(rel.rhs));
          if (reqVars.every((v) => knownComplex[v] || complexExprs[v])) {
            let subbed = rel.rhs;
            const envMap: Record<string, Complex> = {};
            let allConcrete = true;
            for (const v of reqVars) {
              if (knownComplex[v]) {
                envMap[v] = knownComplex[v];
              } else {
                allConcrete = false;
                subbed = subst(subbed, { [v]: complexExprs[v] });
              }
            }
            if (allConcrete) {
              const val = evalAstComplex(rel.rhs, envMap);
              knownComplex[lhsName] = val;
              pushStep({
                category: 'complex',
                context: rel.context,
                title: `Complex Evaluation (${lhsName})`,
                formula: rel.rawExpr,
                result: `${lhsName} = ${formatComplex(val)}`,
                explanation: 'Evaluated expression in the complex plane.',
              });
            } else {
              complexExprs[lhsName] = simplify(subbed);
              const envZ: Record<string, Complex> = {};
              if (knownComplex['z']) envZ['z'] = knownComplex['z'];
              if (envZ['z']) {
                const val = evalAstComplex(complexExprs[lhsName], envZ);
                knownComplex[lhsName] = val;
              }
            }
          }
        }
      }
    }
  }

  const solvedStepsKeys = new Set<string>();

  const trySolveAlgRelation = (rel: ParsedFormula, allowSymbolic: boolean): boolean => {
    let changed = false;
    const symKnown: Record<string, AstNode> = {};
    for (const [k, v] of Object.entries(knownNums)) symKnown[k] = N.num(v);
    for (const [k, v] of Object.entries(symbolicConsts)) symKnown[k] = v;
    for (const [k, v] of Object.entries(funcs)) {
      if (!symKnown[k] && !hasVar(v, indep)) symKnown[k] = v;
    }

    const unknowns = rel.vars.filter((v) => symKnown[v] === undefined);
    if (unknowns.length !== 1) return false;
    const target = unknowns[0];

    // Check whether all known values are numeric
    const allKnownNumeric = rel.vars.every((v) => v === target || knownNums[v] !== undefined);
    if (!allowSymbolic && !allKnownNumeric) return false;

    const lhsSub = simplify(subst(rel.lhs, symKnown));
    const rhsSub = simplify(subst(rel.rhs, symKnown));

    const iso = isolateWithSteps(lhsSub, rhsSub, target);
    if (iso.result) {
      const exprAst = simplify(iso.result);
      const exprVars = Array.from(getVars(exprAst));
      recordDep(target, rel.vars.filter((v) => v !== target));
      if (exprVars.length === 0) {
        const val = evalAst(exprAst, {});
        if (Number.isFinite(val)) {
          knownNums[target] = val;
          const stepKey = `${target}=${formatNum(val)}`;
          if (!solvedStepsKeys.has(stepKey)) {
            solvedStepsKeys.add(stepKey);
            pushStep({
              category: rel.formulaType === 'GEO' ? 'geometry' : 'algebra',
              context: rel.context,
              title: `Solve for ${unscopeSym(target)} (${rel.context})`,
              formula: rel.rawExpr,
              result: `${unscopeSym(target)} = ${formatNum(val)}`,
              explanation: `Isolated ${unscopeSym(target)} and substituted known numeric parameters.`,
              subSteps: iso.subSteps,
            });
          }
          changed = true;
        }
      } else if (allowSymbolic) {
        const prev = funcs[target] || symbolicConsts[target];
        if (!prev || astToString(prev) !== astToString(exprAst)) {
          if (exprVars.includes(indep)) funcs[target] = exprAst;
          else symbolicConsts[target] = exprAst;
          const stepKey = `${target}=${astToString(exprAst)}`;
          if (!solvedStepsKeys.has(stepKey)) {
            solvedStepsKeys.add(stepKey);
            pushStep({
              category: rel.formulaType === 'GEO' ? 'geometry' : 'algebra',
              context: rel.context,
              title: `Symbolic Expression for ${unscopeSym(target)}`,
              formula: rel.rawExpr,
              result: `${unscopeSym(target)} = ${astToString(exprAst)}`,
              explanation: `Isolated ${unscopeSym(target)} symbolically in terms of ${exprVars.map(unscopeSym).join(', ')}.`,
              subSteps: iso.subSteps,
            });
          }
          changed = true;
        }
      }
      return changed;
    }

    // Root finder fallback when target appears multiple times or non-invertibly
    if (allKnownNumeric) {
      const diffNode = simplify(N.bin('-', lhsSub, rhsSub));
      const preferPos = !['x', 'y', 'x1', 'y1', 'v_img', 'u_obj', 'dG0', 'dG_cell'].includes(unscopeSym(target));
      const rootVal = findRoot((x) => evalAst(diffNode, { [target]: x }), preferPos);
      if (rootVal !== null && Number.isFinite(rootVal)) {
        knownNums[target] = rootVal;
        recordDep(target, rel.vars.filter((v) => v !== target));
        pushStep({
          category: 'root',
          context: rel.context,
          title: `Numerical Root Solve for ${unscopeSym(target)}`,
          formula: `${astToString(lhsSub)} = ${astToString(rhsSub)}`,
          result: `${unscopeSym(target)} = ${formatNum(rootVal)}`,
          explanation: `Located root via multi-scale bracketing + 70-step bisection.`,
        });
        changed = true;
      }
    }
    return changed;
  };

  // Phase 1: Symbolic Propagation Loop
  for (let iter = 0; iter < 35; iter++) {
    let progress = false;

    for (const rel of algRels) {
      if (trySolveAlgRelation(rel, true)) progress = true;
    }

    for (const rel of diffRels) {
      if (!rel.target || !rel.deriv) continue;
      const ind = rel.indep || indep;
      if (rel.indep) indep = rel.indep;

      // Promote constant deriv into constant function so integration can fire
      if (knownNums[rel.deriv] !== undefined && !funcs[rel.deriv]) {
        funcs[rel.deriv] = N.num(knownNums[rel.deriv]);
      }

      // Differentiate target -> deriv
      if (funcs[rel.target] && !funcs[rel.deriv]) {
        const dRes = diffWithSteps(funcs[rel.target], ind);
        const finalAst = rel.derivNegated ? simplify(N.neg(dRes.result)) : dRes.result;
        funcs[rel.deriv] = finalAst;
        recordDep(rel.deriv, [rel.target]);
        pushStep({
          category: 'differentiation',
          context: rel.context,
          title: `Differentiate ${unscopeSym(rel.target)} w.r.t. ${ind}`,
          formula: rel.rawExpr,
          result: `${unscopeSym(rel.deriv)}(${ind}) = ${astToString(finalAst)}`,
          explanation: `Computed symbolic derivative to derive ${unscopeSym(rel.deriv)}.`,
          subSteps: dRes.subSteps,
        });
        progress = true;
      }

      // Integrate deriv -> target
      if (funcs[rel.deriv] && !funcs[rel.target]) {
        const integrand = rel.derivNegated ? simplify(N.neg(funcs[rel.deriv])) : funcs[rel.deriv];
        const iRes = integrateWithSteps(integrand, ind);
        if (iRes.result) {
          let anti = iRes.result;
          const at0 = simplify(subst(anti, { [ind]: N.num(0) }));
          let icAst: AstNode = N.sym(`${unscopeSym(rel.target)}0`);
          if (initVals[rel.target] !== undefined) {
            icAst = N.num(initVals[rel.target]);
          } else if (symbolicInitVals[rel.target]) {
            icAst = symbolicInitVals[rel.target];
          }
          anti = simplify(N.bin('+', N.bin('-', anti, at0), icAst));
          funcs[rel.target] = anti;
          recordDep(rel.target, [rel.deriv]);
          pushStep({
            category: 'integration',
            context: rel.context,
            title: `Integrate ${unscopeSym(rel.deriv)} w.r.t. ${ind}`,
            formula: `∫ (${astToString(integrand)}) d${ind}`,
            result: `${unscopeSym(rel.target)}(${ind}) = ${astToString(anti)}`,
            explanation: `Integrated ${unscopeSym(rel.deriv)} and applied initial condition ${unscopeSym(rel.target)}(0) = ${astToString(icAst)}.`,
            subSteps: iRes.subSteps,
          });
          progress = true;
        }
      }
    }

    for (const rel of intRels) {
      if (!rel.target || !rel.integrand) continue;
      const ind = rel.indep || indep;
      if (funcs[rel.target]) continue;
      const envMap: Record<string, AstNode> = {};
      let missing = false;
      for (const v of getVars(rel.integrand)) {
        if (v === ind) continue;
        if (knownNums[v] !== undefined) envMap[v] = N.num(knownNums[v]);
        else if (symbolicConsts[v]) envMap[v] = symbolicConsts[v];
        else if (funcs[v]) envMap[v] = funcs[v];
        else missing = true;
      }
      if (!missing) {
        const subbed = simplify(subst(rel.integrand, envMap));
        const iRes = integrateWithSteps(subbed, ind);
        if (iRes.result) {
          const at0 = simplify(subst(iRes.result, { [ind]: N.num(0) }));
          const fnAst = simplify(N.bin('-', iRes.result, at0));
          funcs[rel.target] = fnAst;
          pushStep({
            category: 'integration',
            context: rel.context,
            title: `Integrate ${unscopeSym(rel.target)}(${ind})`,
            formula: rel.rawExpr,
            result: `${unscopeSym(rel.target)}(${ind}) = ${astToString(fnAst)}`,
            explanation: `Evaluated symbolic antiderivative w.r.t. ${ind}.`,
            subSteps: iRes.subSteps,
          });
          progress = true;
        }
      }
    }

    if (!progress) break;
  }

  // Phase 2: Root Finding & Symbolic Boundary Solve on Derived Functions
  for (let iter = 0; iter < 10; iter++) {
    let progress = false;
    for (const [varName, fnAst] of Object.entries(funcs)) {
      if (knownNums[varName] !== undefined) {
        const vars = Array.from(getVars(fnAst));
        const env: Record<string, AstNode> = {};
        const unknown: string[] = [];
        for (const v of vars) {
          if (knownNums[v] !== undefined) env[v] = N.num(knownNums[v]);
          else if (symbolicConsts[v]) env[v] = symbolicConsts[v];
          else unknown.push(v);
        }
        if (unknown.length === 1 && vars.every((v) => v === unknown[0] || knownNums[v] !== undefined)) {
          const exprSub = simplify(subst(fnAst, env));
          const uVar = unknown[0];
          const root = findRoot((x) => evalAst(exprSub, { [uVar]: x }) - knownNums[varName], true);
          if (root !== null && Number.isFinite(root)) {
            knownNums[uVar] = root;
            pushStep({
              category: 'root',
              title: `Solve Boundary Condition for ${unscopeSym(uVar)}`,
              formula: `${astToString(fnAst)} = ${formatNum(knownNums[varName])}`,
              result: `${unscopeSym(uVar)} = ${formatNum(root)}`,
              explanation: `Solved derived function equation for ${unscopeSym(uVar)}.`,
            });
            progress = true;
          }
        }
      } else if (symbolicConsts[varName] && hasVar(fnAst, indep) && !knownNums[indep] && !funcs[indep]) {
        const iso = isolateWithSteps(fnAst, symbolicConsts[varName], indep);
        if (iso.result) {
          funcs[indep] = simplify(iso.result);
          pushStep({
            category: 'algebra',
            title: `Symbolic Boundary Solve for ${indep}`,
            formula: `${astToString(fnAst)} = ${astToString(symbolicConsts[varName])}`,
            result: `${indep} = ${astToString(funcs[indep])}`,
            explanation: `Solved symbolically for ${indep} from boundary specification.`,
            subSteps: iso.subSteps,
          });
          progress = true;
        }
      }
    }
    if (!progress) break;
  }

  // Phase 3: Evaluate / Substitute Independent Variable
  if (knownNums[indep] !== undefined || funcs[indep]) {
    const subMap: Record<string, AstNode> = {};
    for (const [k, v] of Object.entries(knownNums)) subMap[k] = N.num(v);
    for (const [k, v] of Object.entries(symbolicConsts)) subMap[k] = v;
    if (funcs[indep]) subMap[indep] = funcs[indep];

    for (const [fnKey, fnAst] of Object.entries(funcs)) {
      const subbed = simplify(subst(fnAst, subMap));
      const remVars = Array.from(getVars(subbed));
      if (remVars.length === 0 && knownNums[fnKey] === undefined) {
        const val = evalAst(subbed, {});
        if (Number.isFinite(val)) {
          knownNums[fnKey] = val;
          pushStep({
            category: 'evaluation',
            title: `Evaluate ${unscopeSym(fnKey)} at ${indep} = ${formatNum(knownNums[indep])}`,
            formula: `${unscopeSym(fnKey)}(${indep}) = ${astToString(fnAst)}`,
            result: `${unscopeSym(fnKey)} = ${formatNum(val)}`,
            explanation: `Substituted ${indep} into derived expression.`,
          });
        }
      } else if (remVars.length > 0 && !funcs[fnKey]) {
        funcs[fnKey] = subbed;
      } else if (funcs[indep] && fnKey !== indep && !symbolicConsts[fnKey] && remVars.length > 0) {
        symbolicConsts[fnKey] = subbed;
      }
    }

    for (let i = 0; i < 15; i++) {
      let prog = false;
      for (const rel of algRels) {
        if (trySolveAlgRelation(rel, true)) prog = true;
      }
      if (!prog) break;
    }
  }

  // Phase 4: RK4 Numerical ODE Fallback
  let trajectories: TrajectorySeries[] = [];
  const reqOutRaw = outputSpecs.map((o) => scopeUserSym(o.symbol));
  const missingReq = reqOutRaw.some((r) => knownNums[r] === undefined && !symbolicConsts[r] && (!funcs[r] || hasVar(funcs[r], indep)));
  if (Object.keys(rawExprs).length > 0 && missingReq) {
    const rk = tryRK4Fallback(rawExprs, diffRels, knownNums, initVals, indep, reqOutRaw);
    if (rk) {
      Object.assign(knownNums, rk.solvedNums);
      trajectories = rk.trajectories;
      rk.steps.forEach((s) => pushStep(s));
    }
  } else if (Object.keys(funcs).length > 0 && Number.isFinite(knownNums[indep])) {
    const endT = Math.max(0.1, Math.abs(knownNums[indep]));
    for (const [k, ast] of Object.entries(funcs)) {
      if (getVars(ast).size <= 1 && hasVar(ast, indep)) {
        const pts: Array<{ x: number; y: number }> = [];
        for (let i = 0; i <= 80; i++) {
          const x = (i / 80) * endT;
          try {
            const y = evalAst(ast, { ...knownNums, [indep]: x });
            if (Number.isFinite(y)) pts.push({ x, y });
          } catch {
            // ignore
          }
        }
        if (pts.length > 1) trajectories.push({ symbol: k, indep, points: pts });
      }
    }
  }

  // Phase 5: Final Numeric Pass, Scoped Constants, Geometry & Output Conversion
  for (let i = 0; i < 25; i++) {
    let prog = false;
    for (const rel of algRels) {
      if (trySolveAlgRelation(rel, false)) prog = true;
    }
    if (!prog) break;
  }

  // BFS dependency trace for constants actually required for requested outputs
  const usedConstSet = new Set<string>(explicitConstantInputs);
  const visitedDep = new Set<string>();
  const queue = [...reqOutRaw];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (visitedDep.has(cur)) continue;
    visitedDep.add(cur);
    const bare = unscopeSym(cur);
    if (usedConstantMap.has(bare)) usedConstSet.add(bare);
    const deps = depsByVar.get(cur);
    if (deps) deps.forEach((d) => queue.push(d));
    const astCheck = funcs[cur] || symbolicConsts[cur];
    if (astCheck) {
      getVars(astCheck).forEach((v) => {
        if (usedConstantMap.has(unscopeSym(v))) usedConstSet.add(unscopeSym(v));
        queue.push(v);
      });
    }
  }
  const usedConstants = Array.from(usedConstSet)
    .map((k) => usedConstantMap.get(k))
    .filter((x): x is UsedConstantInfo => Boolean(x));

  const geometryFigures = extractGeometryFigures(knownNums, funcs, activeRels);
  const isGeometryMode = geometryFigures.length > 0 || activeContexts.some((c) => /geom|conic/i.test(c));
  const unitSystem = savedPrefs?.preferredUnitSystem || 'SI';

  const unmatchedSymbols: string[] = [];
  const items: SolvedItem[] = outputSpecs.map((spec) => {
    const canonRaw = toCanon(spec.symbol);
    const scoped = scopeUserSym(spec.symbol);
    const meaningEntry = varDefsByCanon.get(canonRaw);
    const customMeaning = savedPrefs?.customMeaningBySymbol?.[spec.symbol] || savedPrefs?.customMeaningBySymbol?.[canonRaw];
    const meaning = customMeaning || meaningEntry?.meaning || PHYSICAL_CONSTANTS[canonRaw]?.name || '';
    const ctx = meaningEntry?.context || activeContexts[0] || '';

    // Complex Output
    if (isComplexMode && (knownComplex[scoped] || complexExprs[scoped])) {
      const cVal = knownComplex[scoped];
      const cExpr = complexExprs[scoped];
      return {
        symbol: spec.symbol,
        valueText: cVal ? formatComplex(cVal) : cExpr ? astToString(cExpr) : 'Unknown',
        complexValue: cVal,
        expression: cExpr ? astToString(cExpr) : undefined,
        meaning,
        context: ctx,
      };
    }

    const numVal = knownNums[scoped];
    const symExprAst = symbolicConsts[scoped] || funcs[scoped];
    const defaultSiStr = inferDefaultSiUnit(canonRaw, meaning);
    const defaultParsedUnit = defaultSiStr ? parseUnitExpression(defaultSiStr) : null;
    const requestedUnitStr = spec.targetUnit || savedPrefs?.outputUnitsBySymbol?.[spec.symbol];

    if (numVal !== undefined && Number.isFinite(numVal)) {
      let displayVal = numVal;
      let displayUnitSym = defaultParsedUnit?.normalized || defaultSiStr || '';
      let commonName = defaultParsedUnit?.commonName || '';
      let unitWarning: string | undefined;

      if (requestedUnitStr) {
        const parsedTarget = parseUnitExpression(requestedUnitStr, {
          temperatureHint: canonRaw === 'T' || canonRaw === 'T1' || canonRaw === 'T2' || canonRaw === 'dT',
        });
        if (!parsedTarget) {
          unitWarning = `Unrecognized unit "${requestedUnitStr}" — showing SI value.`;
        } else if (defaultParsedUnit && !sameDim(parsedTarget.dim, defaultParsedUnit.dim)) {
          unitWarning = `Unit "${requestedUnitStr}" does not match dimensions of ${spec.symbol} — showing SI value.`;
        } else {
          const conv = convertFromSI(numVal, parsedTarget.normalized, canonRaw);
          displayVal = conv ? conv.value : numVal;
          displayUnitSym = parsedTarget.normalized;
          commonName = parsedTarget.commonName;
        }
      }

      const fund = defaultSiStr ? formatFundamentalUnitSystem(numVal, defaultSiStr, unitSystem) : null;
      const unitOpts = defaultSiStr ? getCompatibleUnitOptions(defaultSiStr) : undefined;

      return {
        symbol: spec.symbol,
        valueText: `${formatNum(displayVal)}${displayUnitSym ? ` ${displayUnitSym}` : ''}`,
        numericValue: displayVal,
        expression: funcs[scoped] ? `${spec.symbol}(${indep}) = ${astToString(funcs[scoped])}` : undefined,
        meaning,
        context: ctx,
        unitSymbol: displayUnitSym,
        unitCommonName: commonName,
        fundamentalUnitExpr: fund?.expr,
        fundamentalValue: fund?.value,
        siValue: numVal,
        siUnitSymbol: defaultSiStr,
        unitOptions: unitOpts,
        unitWarning,
      };
    }

    if (symExprAst) {
      let finalAst = symExprAst;
      let unitSym = defaultSiStr;
      if (requestedUnitStr) {
        const pt = parseUnitExpression(requestedUnitStr);
        if (pt && !pt.isAffineTemp && Math.abs(pt.toSiScale) > 0) {
          finalAst = simplify(N.bin('/', symExprAst, N.num(pt.toSiScale)));
          unitSym = pt.normalized;
        }
      }
      return {
        symbol: spec.symbol,
        valueText: astToString(finalAst) + (unitSym ? ` ${unitSym}` : ''),
        expression: astToString(finalAst),
        meaning,
        context: ctx,
        unitSymbol: unitSym,
        unitOptions: defaultSiStr ? getCompatibleUnitOptions(defaultSiStr) : undefined,
      };
    }

    unmatchedSymbols.push(spec.symbol);
    return {
      symbol: spec.symbol,
      valueText: 'Unknown',
      meaning,
      context: ctx,
    };
  });

  return {
    items,
    funcs,
    knownNums,
    complexExprs,
    indep,
    steps,
    trajectories,
    geometryFigures,
    activeContextsUsed: activeContexts,
    collisions,
    appliedAliases,
    resolvedConflicts,
    unmatchedSymbols,
    usedConstants,
    unitSystem,
    isComplexMode,
    isGeometryMode,
  };
}
