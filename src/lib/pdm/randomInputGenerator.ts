import type { NumberRandomSpec, StringRandomSpec } from '../../types/pdm';

function isPrimeNumber(n: number): boolean {
  if (!Number.isInteger(n) || n < 2) return false;
  if (n === 2) return true;
  if (n % 2 === 0) return false;
  for (let d = 3; d * d <= n; d += 2) {
    if (n % d === 0) return false;
  }
  return true;
}

function isPerfectSquare(n: number): boolean {
  if (!Number.isInteger(n) || n < 0) return false;
  const r = Math.round(Math.sqrt(n));
  return r * r === n;
}

function isPerfectCube(n: number): boolean {
  if (!Number.isInteger(n)) return false;
  const r = Math.round(Math.cbrt(n));
  return r * r * r === n;
}

// Strict Recursive-Descent Boolean/Arithmetic Expression Evaluator (NEVER eval or new Function)
type Token =
  | { type: 'num'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'paren'; value: '(' | ')' }
  | { type: 'eof' };

function tokenizeCondition(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        numStr += expr[i++];
      }
      const val = Number(numStr);
      if (!Number.isFinite(val)) throw new Error(`Invalid number literal: ${numStr}`);
      tokens.push({ type: 'num', value: val });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let ident = '';
      while (i < expr.length && /[A-Za-z0-9_]/.test(expr[i])) {
        ident += expr[i++];
      }
      tokens.push({ type: 'ident', value: ident });
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i += 1;
      continue;
    }
    const two = expr.slice(i, i + 2);
    if (['&&', '||', '==', '!=', '<=', '>='].includes(two)) {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }
    if (['+', '-', '*', '/', '%', '<', '>', '!'].includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }
    throw new Error(`Unsupported character in condition: "${ch}"`);
  }
  tokens.push({ type: 'eof' });
  return tokens;
}

export function evaluateSafeCondition(expr: string, n: number): boolean {
  const trimmed = expr.trim();
  if (!trimmed) return true;
  const tokens = tokenizeCondition(trimmed);
  let pos = 0;
  const peek = (): Token => tokens[pos] || { type: 'eof' };
  const consume = (): Token => tokens[pos++] || { type: 'eof' };
  const isOp = (t: Token, ...vals: string[]): boolean => t.type === 'op' && vals.includes(t.value);
  const isWord = (t: Token, w: string): boolean =>
    t.type === 'ident' && t.value.toLowerCase() === w;
  const isParen = (t: Token, p: '(' | ')'): boolean => t.type === 'paren' && t.value === p;

  const parseOr = (): number => {
    let left = parseAnd();
    while (isOp(peek(), '||') || isWord(peek(), 'or')) {
      consume();
      const right = parseAnd();
      left = left !== 0 || right !== 0 ? 1 : 0;
    }
    return left;
  };

  const parseAnd = (): number => {
    let left = parseEquality();
    while (isOp(peek(), '&&') || isWord(peek(), 'and')) {
      consume();
      const right = parseEquality();
      left = left !== 0 && right !== 0 ? 1 : 0;
    }
    return left;
  };

  const parseEquality = (): number => {
    let left = parseComparison();
    while (isOp(peek(), '==', '!=')) {
      const tok = consume();
      const right = parseComparison();
      left = tok.type === 'op' && tok.value === '==' ? (left === right ? 1 : 0) : left !== right ? 1 : 0;
    }
    return left;
  };

  const parseComparison = (): number => {
    let left = parseAdditive();
    while (isOp(peek(), '<', '>', '<=', '>=')) {
      const tok = consume();
      const op = tok.type === 'op' ? tok.value : '';
      const right = parseAdditive();
      if (op === '<') left = left < right ? 1 : 0;
      else if (op === '>') left = left > right ? 1 : 0;
      else if (op === '<=') left = left <= right ? 1 : 0;
      else left = left >= right ? 1 : 0;
    }
    return left;
  };

  const parseAdditive = (): number => {
    let left = parseMultiplicative();
    while (isOp(peek(), '+', '-')) {
      const tok = consume();
      const right = parseMultiplicative();
      left = tok.type === 'op' && tok.value === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseMultiplicative = (): number => {
    let left = parseUnary();
    while (isOp(peek(), '*', '/', '%')) {
      const tok = consume();
      const op = tok.type === 'op' ? tok.value : '';
      const right = parseUnary();
      if (op === '*') left = left * right;
      else if (op === '/') left = right === 0 ? NaN : left / right;
      else left = right === 0 ? NaN : left % right;
    }
    return left;
  };

  const parseUnary = (): number => {
    const t = peek();
    if (isOp(t, '!', '-') || isWord(t, 'not')) {
      consume();
      const v = parseUnary();
      if (t.type === 'op' && t.value === '-') return -v;
      return v === 0 ? 1 : 0;
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    const tok = peek();
    if (tok.type === 'num') {
      consume();
      return tok.value;
    }
    if (isParen(tok, '(')) {
      consume();
      const val = parseOr();
      if (isParen(peek(), ')')) consume();
      return val;
    }
    if (tok.type === 'ident') {
      consume();
      const name = tok.value.toLowerCase();
      if (isParen(peek(), '(')) {
        consume();
        const arg = parseOr();
        if (isParen(peek(), ')')) consume();
        if (name === 'isprime') return isPrimeNumber(Math.trunc(arg)) ? 1 : 0;
        if (name === 'issquare') return isPerfectSquare(Math.trunc(arg)) ? 1 : 0;
        if (name === 'iscube') return isPerfectCube(Math.trunc(arg)) ? 1 : 0;
        if (name === 'abs') return Math.abs(arg);
        if (name === 'sqrt') return Math.sqrt(Math.max(0, arg));
        throw new Error(`Unsupported function "${tok.value}"`);
      }
      if (name === 'n' || name === 'x') return n;
      if (name === 'true') return 1;
      if (name === 'false') return 0;
      throw new Error(`Unknown identifier "${tok.value}" (use n)`);
    }
    throw new Error('Unexpected expression syntax');
  };

  const result = parseOr();
  return Number.isFinite(result) && result !== 0;
}

export function generateRandomNumbers(spec: NumberRandomSpec): string[] {
  const count = Math.max(1, Math.min(200, Math.round(spec.count)));
  const low = Math.min(spec.min, spec.max);
  const high = Math.max(spec.min, spec.max);
  const customTrim = spec.customCondition.trim();

  // Optional common divisors list filter
  let commonTargets: number[] = [];
  if (spec.commonDivisorOf.trim()) {
    commonTargets = spec.commonDivisorOf
      .split(/[\s,;]+/)
      .map((s) => Math.abs(Math.trunc(Number(s))))
      .filter((num) => Number.isFinite(num) && num > 0);
  }

  const matchesConstraints = (val: number): boolean => {
    const intVal = Math.trunc(val);
    if (spec.numberKind === 'integer') {
      if (spec.parity === 'even' && intVal % 2 !== 0) return false;
      if (spec.parity === 'odd' && intVal % 2 === 0) return false;
      if (spec.primality === 'prime' && !isPrimeNumber(intVal)) return false;
      if (spec.primality === 'composite' && (intVal < 4 || isPrimeNumber(intVal))) return false;
      if (spec.power === 'square' && !isPerfectSquare(intVal)) return false;
      if (spec.power === 'cube' && !isPerfectCube(intVal)) return false;
      if (spec.divisibleBy && spec.divisibleBy !== 0 && intVal % spec.divisibleBy !== 0) {
        return false;
      }
      if (commonTargets.length > 0) {
        if (intVal === 0 || !commonTargets.every((t) => t % intVal === 0)) return false;
      }
    }
    if (customTrim && !evaluateSafeCondition(customTrim, val)) return false;
    return true;
  };

  const out: string[] = [];
  if (spec.numberKind === 'integer') {
    const span = Math.floor(high) - Math.ceil(low) + 1;
    if (span > 0 && span <= 4000) {
      const candidates: number[] = [];
      for (let v = Math.ceil(low); v <= Math.floor(high); v++) {
        if (matchesConstraints(v)) candidates.push(v);
      }
      if (candidates.length === 0) {
        throw new Error('No integers in the selected range satisfy all active constraints.');
      }
      for (let i = 0; i < count; i++) {
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        out.push(String(pick));
      }
      return out;
    }
    let attempts = 0;
    while (out.length < count && attempts < 20000) {
      attempts += 1;
      const cand = Math.floor(low + Math.random() * (high - low + 1));
      if (matchesConstraints(cand)) out.push(String(cand));
    }
    if (out.length < count) {
      throw new Error('Could not find enough integers matching all constraints within range.');
    }
    return out;
  }

  const dp = Math.max(1, Math.min(6, Math.round(spec.decimalPlaces)));
  let attempts = 0;
  while (out.length < count && attempts < 20000) {
    attempts += 1;
    const raw = low + Math.random() * (high - low);
    const val = Number(raw.toFixed(dp));
    if (matchesConstraints(val)) out.push(val.toFixed(dp));
  }
  if (out.length < count) {
    throw new Error('No decimals in range satisfied the custom condition.');
  }
  return out;
}

function applyCaseMode(text: string, mode: StringRandomSpec['caseMode']): string {
  if (mode === 'upper') return text.toUpperCase();
  if (mode === 'lower') return text.toLowerCase();
  if (mode === 'title') {
    return text.replace(/\b\w+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
  }
  return text;
}

export function generateRandomStrings(spec: StringRandomSpec): string[] {
  const count = Math.max(1, Math.min(200, Math.round(spec.count)));
  const out: string[] = [];

  if (spec.mode === 'specify') {
    const lines = spec.specifiedValues
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      throw new Error('Enter at least one specified string value.');
    }
    for (let i = 0; i < count; i++) {
      out.push(applyCaseMode(lines[i % lines.length], spec.caseMode));
    }
    return out;
  }

  if (spec.mode === 'words') {
    const pool = spec.wordPool
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (pool.length === 0) {
      throw new Error('Provide a word pool for word combination mode.');
    }
    const minW = Math.max(1, Math.min(spec.minWords, spec.maxWords));
    const maxW = Math.max(minW, spec.maxWords);
    const sep = spec.separator ?? ' ';
    for (let i = 0; i < count; i++) {
      const len = minW + Math.floor(Math.random() * (maxW - minW + 1));
      const picked: string[] = [];
      for (let j = 0; j < len; j++) {
        picked.push(pool[Math.floor(Math.random() * pool.length)]);
      }
      out.push(applyCaseMode(picked.join(sep), spec.caseMode));
    }
    return out;
  }

  const chars = (spec.charPool || 'ABCDEFGHIJKLMNOPQRSTUVWXYZ').replace(/\s+/g, '');
  if (!chars.length) {
    throw new Error('Provide at least one character in the character pool.');
  }
  const minL = Math.max(1, Math.min(spec.minLength, spec.maxLength));
  const maxL = Math.max(minL, spec.maxLength);
  for (let i = 0; i < count; i++) {
    const len = minL + Math.floor(Math.random() * (maxL - minL + 1));
    let s = '';
    for (let j = 0; j < len; j++) {
      s += chars[Math.floor(Math.random() * chars.length)];
    }
    out.push(applyCaseMode(s, spec.caseMode));
  }
  return out;
}
