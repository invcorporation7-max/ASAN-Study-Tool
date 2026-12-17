// Zero-eval recursive-descent mathematical expression evaluator & regression utilities

export type MathScope = Record<string, number>;

type Token =
  | { kind: 'num'; val: number }
  | { kind: 'id'; val: string }
  | { kind: 'op'; val: string }
  | { kind: 'lp' }
  | { kind: 'rp' }
  | { kind: 'comma' };

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  π: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
};

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sin: (x) => Math.sin(x),
  cos: (x) => Math.cos(x),
  tan: (x) => Math.tan(x),
  asin: (x) => Math.asin(x),
  acos: (x) => Math.acos(x),
  atan: (x) => Math.atan(x),
  atan2: (y, x) => Math.atan2(y, x),
  sinh: (x) => Math.sinh(x),
  cosh: (x) => Math.cosh(x),
  tanh: (x) => Math.tanh(x),
  sqrt: (x) => Math.sqrt(x),
  cbrt: (x) => Math.cbrt(x),
  abs: (x) => Math.abs(x),
  ln: (x) => Math.log(x),
  log: (x) => Math.log10(x),
  log10: (x) => Math.log10(x),
  log2: (x) => Math.log2(x),
  exp: (x) => Math.exp(x),
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x),
  round: (x, d = 0) => {
    const f = Math.pow(10, d || 0);
    return Math.round(x * f) / f;
  },
  sign: (x) => Math.sign(x),
  min: (...a) => Math.min(...a),
  max: (...a) => Math.max(...a),
  pow: (a, b) => Math.pow(a, b),
  mod: (a, b) => a % b,
};

function tokenizeRaw(expr: string): Token[] {
  const s = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/\*\*/g, '^');

  const out: Token[] = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if ((ch >= '0' && ch <= '9') || (ch === '.' && s[i + 1] >= '0' && s[i + 1] <= '9')) {
      let j = i;
      while (j < s.length && ((s[j] >= '0' && s[j] <= '9') || s[j] === '.')) j++;
      if ((s[j] === 'e' || s[j] === 'E') && (/[0-9+-]/.test(s[j + 1] || ''))) {
        j++;
        if (s[j] === '+' || s[j] === '-') j++;
        while (j < s.length && s[j] >= '0' && s[j] <= '9') j++;
      }
      out.push({ kind: 'num', val: Number(s.slice(i, j)) });
      i = j;
      continue;
    }
    if (/[a-zA-Z_θ]/.test(ch)) {
      let j = i + 1;
      while (j < s.length && /[a-zA-Z0-9_θ]/.test(s[j])) j++;
      const word = s.slice(i, j).toLowerCase();
      out.push({ kind: 'id', val: word === 'θ' ? 'theta' : word });
      i = j;
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') {
      out.push({ kind: 'lp' });
      i++;
      continue;
    }
    if (ch === ')' || ch === ']' || ch === '}') {
      out.push({ kind: 'rp' });
      i++;
      continue;
    }
    if (ch === ',') {
      out.push({ kind: 'comma' });
      i++;
      continue;
    }
    if (ch === '>' || ch === '<' || ch === '=' || ch === '!') {
      if (s[i + 1] === '=') {
        out.push({ kind: 'op', val: ch + '=' });
        i += 2;
      } else {
        out.push({ kind: 'op', val: ch });
        i++;
      }
      continue;
    }
    if ('+-*/^%'.includes(ch)) {
      out.push({ kind: 'op', val: ch });
      i++;
      continue;
    }
    i++;
  }

  // Insert implicit multiplication (e.g. 2x, 3(x+1), x sin(x), (x+1)(x-1))
  const withMul: Token[] = [];
  for (let k = 0; k < out.length; k++) {
    const cur = out[k];
    const prev = withMul[withMul.length - 1];
    if (prev) {
      const prevEndsValue =
        prev.kind === 'num' ||
        prev.kind === 'rp' ||
        (prev.kind === 'id' && !(prev.val in FUNCTIONS));
      const curStartsFactor = cur.kind === 'num' || cur.kind === 'id' || cur.kind === 'lp';
      if (prevEndsValue && curStartsFactor) {
        withMul.push({ kind: 'op', val: '*' });
      }
    }
    withMul.push(cur);
  }
  return withMul;
}

export function evaluateMathExpr(expr: string, scope: MathScope = {}): number {
  const clean = expr.trim();
  if (!clean) return NaN;
  const tokens = tokenizeRaw(clean);
  if (tokens.length === 0) return NaN;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseComparison(): number {
    let left = parseAddSub();
    while (peek()?.kind === 'op' && ['=', '==', '!=', '<', '>', '<=', '>='].includes((peek() as { val: string }).val)) {
      const op = (consume() as { val: string }).val;
      const right = parseAddSub();
      if (op === '=' || op === '==') left = Math.abs(left - right) < 1e-9 ? 1 : 0;
      else if (op === '!=') left = Math.abs(left - right) >= 1e-9 ? 1 : 0;
      else if (op === '<') left = left < right ? 1 : 0;
      else if (op === '>') left = left > right ? 1 : 0;
      else if (op === '<=') left = left <= right ? 1 : 0;
      else if (op === '>=') left = left >= right ? 1 : 0;
    }
    return left;
  }

  function parseAddSub(): number {
    let left = parseMulDiv();
    while (peek()?.kind === 'op' && ((peek() as { val: string }).val === '+' || (peek() as { val: string }).val === '-')) {
      const op = (consume() as { val: string }).val;
      const right = parseMulDiv();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseMulDiv(): number {
    let left = parseUnary();
    while (
      peek()?.kind === 'op' &&
      ['*', '/', '%'].includes((peek() as { val: string }).val)
    ) {
      const op = (consume() as { val: string }).val;
      const right = parseUnary();
      if (op === '*') left = left * right;
      else if (op === '/') left = left / right;
      else left = left % right;
    }
    return left;
  }

  function parseUnary(): number {
    if (peek()?.kind === 'op' && ((peek() as { val: string }).val === '-' || (peek() as { val: string }).val === '+')) {
      const op = (consume() as { val: string }).val;
      const val = parseUnary();
      return op === '-' ? -val : val;
    }
    return parsePow();
  }

  function parsePow(): number {
    const base = parsePrimary();
    if (peek()?.kind === 'op' && (peek() as { val: string }).val === '^') {
      consume();
      const exp = parseUnary();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parsePrimary(): number {
    const t = peek();
    if (!t) return NaN;
    if (t.kind === 'num') {
      consume();
      return t.val;
    }
    if (t.kind === 'lp') {
      consume();
      const val = parseComparison();
      if (peek()?.kind === 'rp') consume();
      return val;
    }
    if (t.kind === 'id') {
      consume();
      const fn = FUNCTIONS[t.val];
      if (fn && peek()?.kind === 'lp') {
        consume();
        const args: number[] = [];
        if (peek()?.kind !== 'rp') {
          args.push(parseComparison());
          while (peek()?.kind === 'comma') {
            consume();
            args.push(parseComparison());
          }
        }
        if (peek()?.kind === 'rp') consume();
        return fn(...args);
      }
      if (t.val in scope) return scope[t.val];
      const lowScopeKey = Object.keys(scope).find((k) => k.toLowerCase() === t.val);
      if (lowScopeKey) return scope[lowScopeKey];
      if (t.val in CONSTANTS) return CONSTANTS[t.val];
      return NaN;
    }
    return NaN;
  }

  try {
    return parseComparison();
  } catch {
    return NaN;
  }
}

export function normalizeEquationInput(raw: string): { expr: string; kind: 'explicit' | 'implicit' } {
  const s = raw.trim();
  const eqIdx = s.indexOf('=');
  if (eqIdx < 0) {
    return { expr: s, kind: /[y]/i.test(s) ? 'implicit' : 'explicit' };
  }
  const lhs = s.slice(0, eqIdx).trim();
  const rhs = s.slice(eqIdx + 1).trim();
  if (/^y$/i.test(lhs) || /^f\s*\(\s*x\s*\)$/i.test(lhs)) {
    return { expr: rhs, kind: 'explicit' };
  }
  return { expr: `(${lhs}) - (${rhs})`, kind: 'implicit' };
}

export function computeLinearRegression(
  points: { x: number; y: number }[]
): { slope: number; intercept: number; r2: number } | null {
  const pts = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  const n = pts.length;
  if (n < 2) return null;
  let sx = 0;
  let sy = 0;
  let sxy = 0;
  let sx2 = 0;
  for (const p of pts) {
    sx += p.x;
    sy += p.y;
    sxy += p.x * p.y;
    sx2 += p.x * p.x;
  }
  const denom = n * sx2 - sx * sx;
  if (Math.abs(denom) < 1e-12) return null;
  const slope = (n * sxy - sx * sy) / denom;
  const intercept = (sy - slope * sx) / n;
  const meanY = sy / n;
  let ssTot = 0;
  let ssRes = 0;
  for (const p of pts) {
    ssTot += Math.pow(p.y - meanY, 2);
    ssRes += Math.pow(p.y - (slope * p.x + intercept), 2);
  }
  const r2 = ssTot > 1e-12 ? Math.max(0, 1 - ssRes / ssTot) : 1;
  return { slope, intercept, r2 };
}

export function buildNiceTicks(min: number, max: number, targetCount = 6): number[] {
  const span = max - min;
  if (!Number.isFinite(span) || span <= 0) return [min];
  const rawStep = span / Math.max(2, targetCount);
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  let niceNorm = 1;
  if (norm > 5) niceNorm = 10;
  else if (norm > 2.5) niceNorm = 5;
  else if (norm > 2) niceNorm = 2.5;
  else if (norm > 1) niceNorm = 2;
  const step = niceNorm * mag;
  const start = Math.ceil(min / step - 1e-6) * step;
  const ticks: number[] = [];
  for (let v = start; v <= max + step * 1e-4 && ticks.length < 40; v += step) {
    const clean = Math.abs(v) < step * 1e-5 ? 0 : Number(v.toPrecision(6));
    ticks.push(clean);
  }
  return ticks;
}
