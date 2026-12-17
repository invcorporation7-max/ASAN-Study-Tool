import type { AstNode, Complex } from './types';

export const N = {
  num: (val: number): AstNode => ({ type: 'num', val }),
  sym: (name: string): AstNode => ({ type: 'sym', name }),
  neg: (a: AstNode): AstNode => ({ type: 'neg', a }),
  fn: (name: string, arg: AstNode): AstNode => ({ type: 'fn', name, arg }),
  bin: (op: '+' | '-' | '*' | '/' | '^', l: AstNode, r: AstNode): AstNode => ({ type: 'bin', op, l, r }),
};

export const SUPPORTED_FUNCTIONS = new Set([
  'sin', 'cos', 'tan', 'asin', 'acos', 'atan',
  'sinh', 'cosh', 'tanh',
  'exp', 'ln', 'log', 'log10', 'sqrt', 'abs',
  'conj', 're', 'im', 'arg',
]);

const SUP_CHAR_MAP: Record<string, string> = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
  '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '⁺': '+', '⁻': '-', '⁽': '(', '⁾': ')',
  'ᵃ': 'a', 'ᵇ': 'b', 'ᶜ': 'c', 'ᵈ': 'd', 'ᵉ': 'e',
  'ᶠ': 'f', 'ᵍ': 'g', 'ʰ': 'h', 'ⁱ': 'i', 'ʲ': 'j',
  'ᵏ': 'k', 'ˡ': 'l', 'ᵐ': 'm', 'ⁿ': 'n', 'ᵒ': 'o',
  'ᵖ': 'p', 'ʳ': 'r', 'ˢ': 's', 'ᵗ': 't', 'ᵘ': 'u',
  'ᵛ': 'v', 'ʷ': 'w', 'ˣ': 'x', 'ʸ': 'y', 'ᶻ': 'z',
};

const SUB_CHAR_MAP: Record<string, string> = {
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
  '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
  'ₐ': 'a', 'ₑ': 'e', 'ₕ': 'h', 'ᵢ': 'i', 'ⱼ': 'j',
  'ₖ': 'k', 'ₗ': 'l', 'ₘ': 'm', 'ₙ': 'n', 'ₒ': 'o',
  'ₚ': 'p', 'ᵣ': 'r', 'ₛ': 's', 'ₜ': 't', 'ᵤ': 'u',
  'ᵥ': 'v', 'ₓ': 'x', '₊': '+', '₋': '-',
};

const GREEK_UNICODE_TO_ASCII: Record<string, string> = {
  'π': 'pi',
  'θ': 'theta',
  'Θ': 'Theta',
  'ω': 'omega',
  'Ω': 'Omega',
  'α': 'alpha',
  'β': 'beta',
  'γ': 'gamma',
  'δ': 'delta',
  'ε': 'eps',
  'ζ': 'zeta',
  'η': 'eta',
  'κ': 'kappa',
  'λ': 'lam',
  'Λ': 'Lam',
  'μ': 'mu',
  'ν': 'nu',
  'ξ': 'xi',
  'ρ': 'rho',
  'σ': 'sigma',
  'Σ': 'Sigma',
  'τ': 'tau',
  'φ': 'phi',
  'Φ': 'Phi',
  'χ': 'chi',
  'ψ': 'psi',
  'Ψ': 'Psi',
};

export function normalizeMathUnicode(raw: string): string {
  let s = raw
    .replace(/[×·]/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–—]/g, '-');

  s = s.replace(/√\(/g, 'sqrt(').replace(/√([a-zA-Z0-9_.]+)/g, 'sqrt($1)');

  s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁽⁾ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻ]+/g, (run) => {
    const ascii = Array.from(run).map((ch) => SUP_CHAR_MAP[ch] ?? ch).join('');
    if (/^\(.*\)$/.test(ascii) || /^[a-zA-Z]$/.test(ascii) || /^\d+$/.test(ascii)) {
      return `^${ascii}`;
    }
    return `^(${ascii})`;
  });

  s = s.replace(/([a-zA-Zα-ωΑ-Ω])([₀-₉ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ]+)/g, (_m, base, sub) => {
    const asciiSub = Array.from(sub as string).map((ch) => SUB_CHAR_MAP[ch] ?? ch).join('');
    return `${base}_${asciiSub}`;
  });

  s = s.replace(/[₀-₉ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ₊₋]/g, (ch) => SUB_CHAR_MAP[ch] ?? ch);
  s = s.replace(/Δ(?=[a-zA-Zα-ωΑ-Ω_])/g, 'd').replace(/Δ/g, 'Delta');
  s = s.replace(/[α-ωΑ-Ω]/g, (ch) => GREEK_UNICODE_TO_ASCII[ch] ?? ch);

  return s;
}

type Token =
  | { kind: 'num'; val: number }
  | { kind: 'id'; val: string }
  | { kind: 'op'; val: string };

export function tokenize(rawStr: string): Token[] {
  const s = normalizeMathUnicode(rawStr);
  const tokens: Token[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === '.' && i + 1 < s.length && /[0-9]/.test(s[i + 1]))) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      if (j < s.length && (s[j] === 'e' || s[j] === 'E')) {
        const expNext = s[j + 1];
        if (/[0-9]/.test(expNext || '') || ((expNext === '+' || expNext === '-') && /[0-9]/.test(s[j + 2] || ''))) {
          j++;
          if (s[j] === '+' || s[j] === '-') j++;
          while (j < s.length && /[0-9]/.test(s[j])) j++;
        }
      }
      const val = parseFloat(s.slice(i, j));
      tokens.push({ kind: 'num', val: Number.isFinite(val) ? val : 0 });
      i = j;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i + 1;
      while (j < s.length) {
        if (/[a-zA-Z0-9_]/.test(s[j])) {
          j++;
        } else if (s[j] === '.' && j + 1 < s.length && /[a-zA-Z_]/.test(s[j + 1])) {
          j++;
        } else {
          break;
        }
      }
      tokens.push({ kind: 'id', val: s.slice(i, j) });
      i = j;
      continue;
    }
    if ('+-*/^(),'.includes(ch)) {
      tokens.push({ kind: 'op', val: ch });
      i++;
      continue;
    }
    i++;
  }

  // Insert implicit multiplication
  const out: Token[] = [];
  for (let k = 0; k < tokens.length; k++) {
    const cur = tokens[k];
    const prev = out[out.length - 1];
    if (prev) {
      const prevIsVal = prev.kind === 'num' || prev.kind === 'id' || (prev.kind === 'op' && prev.val === ')');
      const curIsVal = cur.kind === 'num' || cur.kind === 'id' || (cur.kind === 'op' && cur.val === '(');
      if (prevIsVal && curIsVal) {
        const isFnCall = prev.kind === 'id' && SUPPORTED_FUNCTIONS.has(prev.val) && cur.kind === 'op' && cur.val === '(';
        if (!isFnCall) {
          out.push({ kind: 'op', val: '*' });
        }
      }
    }
    out.push(cur);
  }
  return out;
}

export function parseExpr(str: string): AstNode {
  const tokens = tokenize(str);
  if (tokens.length === 0) return N.num(0);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseAdd = (): AstNode => {
    let left = parseMul();
    while (peek()?.kind === 'op' && (peek().val === '+' || peek().val === '-')) {
      const op = (consume() as { kind: 'op'; val: '+' | '-' }).val;
      const right = parseMul();
      left = N.bin(op, left, right);
    }
    return left;
  };

  const parseMul = (): AstNode => {
    let left = parsePow();
    while (peek()?.kind === 'op' && (peek().val === '*' || peek().val === '/')) {
      const op = (consume() as { kind: 'op'; val: '*' | '/' }).val;
      const right = parsePow();
      left = N.bin(op, left, right);
    }
    return left;
  };

  const parsePow = (): AstNode => {
    const base = parseUnary();
    if (peek()?.kind === 'op' && peek().val === '^') {
      consume();
      const exp = parsePow();
      return N.bin('^', base, exp);
    }
    return base;
  };

  const parseUnary = (): AstNode => {
    if (peek()?.kind === 'op' && peek().val === '-') {
      consume();
      return N.neg(parseUnary());
    }
    if (peek()?.kind === 'op' && peek().val === '+') {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): AstNode => {
    const tk = peek();
    if (!tk) return N.num(0);
    if (tk.kind === 'num') {
      consume();
      return N.num(tk.val);
    }
    if (tk.kind === 'id') {
      consume();
      if (peek()?.kind === 'op' && peek().val === '(') {
        consume();
        const arg = parseAdd();
        if (peek()?.kind === 'op' && peek().val === ')') consume();
        const fnName = tk.val.toLowerCase();
        if (SUPPORTED_FUNCTIONS.has(fnName)) {
          return N.fn(fnName, arg);
        }
        return N.bin('*', N.sym(tk.val), arg);
      }
      return N.sym(tk.val);
    }
    if (tk.kind === 'op' && tk.val === '(') {
      consume();
      const inner = parseAdd();
      if (peek()?.kind === 'op' && peek().val === ')') consume();
      return inner;
    }
    consume();
    return N.num(0);
  };

  return simplify(parseAdd());
}

export function getVars(ast: AstNode): Set<string> {
  const s = new Set<string>();
  const walk = (n: AstNode) => {
    if (n.type === 'sym') {
      if (n.name !== 'pi' && n.name !== 'e' && n.name !== 'i') s.add(n.name);
    } else if (n.type === 'neg') {
      walk(n.a);
    } else if (n.type === 'fn') {
      walk(n.arg);
    } else if (n.type === 'bin') {
      walk(n.l);
      walk(n.r);
    }
  };
  walk(ast);
  return s;
}

export function getAllSymbolsIncludingI(ast: AstNode): Set<string> {
  const s = new Set<string>();
  const walk = (n: AstNode) => {
    if (n.type === 'sym') s.add(n.name);
    else if (n.type === 'neg') walk(n.a);
    else if (n.type === 'fn') walk(n.arg);
    else if (n.type === 'bin') {
      walk(n.l);
      walk(n.r);
    }
  };
  walk(ast);
  return s;
}

export function hasVar(ast: AstNode, v: string): boolean {
  return getVars(ast).has(v);
}

export function subst(ast: AstNode, map: Record<string, AstNode>): AstNode {
  switch (ast.type) {
    case 'num':
      return ast;
    case 'sym':
      return map[ast.name] ?? ast;
    case 'neg':
      return simplify(N.neg(subst(ast.a, map)));
    case 'fn':
      return simplify(N.fn(ast.name, subst(ast.arg, map)));
    case 'bin':
      return simplify(N.bin(ast.op, subst(ast.l, map), subst(ast.r, map)));
  }
}

export function evalAst(ast: AstNode, env: Record<string, number> = {}): number {
  switch (ast.type) {
    case 'num':
      return ast.val;
    case 'sym':
      if (ast.name === 'pi') return Math.PI;
      if (ast.name === 'e') return Math.E;
      if (ast.name in env) return env[ast.name];
      return Number.NaN;
    case 'neg':
      return -evalAst(ast.a, env);
    case 'fn': {
      const x = evalAst(ast.arg, env);
      switch (ast.name) {
        case 'sin': return Math.sin(x);
        case 'cos': return Math.cos(x);
        case 'tan': return Math.tan(x);
        case 'asin': return Math.asin(x);
        case 'acos': return Math.acos(x);
        case 'atan': return Math.atan(x);
        case 'sinh': return Math.sinh(x);
        case 'cosh': return Math.cosh(x);
        case 'tanh': return Math.tanh(x);
        case 'exp': return Math.exp(x);
        case 'ln':
        case 'log': return Math.log(x);
        case 'log10': return Math.log10(x);
        case 'sqrt': return Math.sqrt(x);
        case 'abs': return Math.abs(x);
        case 'conj':
        case 're': return x;
        case 'im': return 0;
        case 'arg': return x >= 0 ? 0 : Math.PI;
        default: return Number.NaN;
      }
    }
    case 'bin': {
      const l = evalAst(ast.l, env);
      const r = evalAst(ast.r, env);
      switch (ast.op) {
        case '+': return l + r;
        case '-': return l - r;
        case '*': return l * r;
        case '/': return l / r;
        case '^': return Math.pow(l, r);
      }
    }
  }
}

export const C = {
  from: (re: number, im = 0): Complex => ({ re, im }),
  add: (a: Complex, b: Complex): Complex => ({ re: a.re + b.re, im: a.im + b.im }),
  sub: (a: Complex, b: Complex): Complex => ({ re: a.re - b.re, im: a.im - b.im }),
  mul: (a: Complex, b: Complex): Complex => ({
    re: a.re * b.re - a.im * b.im,
    im: a.re * b.im + a.im * b.re,
  }),
  div: (a: Complex, b: Complex): Complex => {
    const d = b.re * b.re + b.im * b.im;
    return d === 0
      ? { re: Number.NaN, im: Number.NaN }
      : { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
  },
  abs: (a: Complex): number => Math.hypot(a.re, a.im),
  arg: (a: Complex): number => Math.atan2(a.im, a.re),
  conj: (a: Complex): Complex => ({ re: a.re, im: -a.im }),
  exp: (a: Complex): Complex => {
    const r = Math.exp(a.re);
    return { re: r * Math.cos(a.im), im: r * Math.sin(a.im) };
  },
  ln: (a: Complex): Complex => ({
    re: Math.log(Math.hypot(a.re, a.im)),
    im: Math.atan2(a.im, a.re),
  }),
  sqrt: (a: Complex): Complex => {
    const r = Math.hypot(a.re, a.im);
    const theta = Math.atan2(a.im, a.re);
    const sr = Math.sqrt(r);
    return { re: sr * Math.cos(theta / 2), im: sr * Math.sin(theta / 2) };
  },
  pow: (a: Complex, b: Complex): Complex => {
    if (Math.abs(b.im) < 1e-12 && Number.isInteger(b.re) && Math.abs(b.re) <= 20) {
      const n = Math.trunc(b.re);
      if (n === 0) return { re: 1, im: 0 };
      let res: Complex = { re: 1, im: 0 };
      const base = n < 0 ? C.div({ re: 1, im: 0 }, a) : a;
      const count = Math.abs(n);
      for (let i = 0; i < count; i++) res = C.mul(res, base);
      return res;
    }
    if (a.re === 0 && a.im === 0) return { re: 0, im: 0 };
    return C.exp(C.mul(b, C.ln(a)));
  },
  sin: (a: Complex): Complex => ({
    re: Math.sin(a.re) * Math.cosh(a.im),
    im: Math.cos(a.re) * Math.sinh(a.im),
  }),
  cos: (a: Complex): Complex => ({
    re: Math.cos(a.re) * Math.cosh(a.im),
    im: -Math.sin(a.re) * Math.sinh(a.im),
  }),
  tan: (a: Complex): Complex => C.div(C.sin(a), C.cos(a)),
  sinh: (a: Complex): Complex => ({
    re: Math.sinh(a.re) * Math.cos(a.im),
    im: Math.cosh(a.re) * Math.sin(a.im),
  }),
  cosh: (a: Complex): Complex => ({
    re: Math.cosh(a.re) * Math.cos(a.im),
    im: Math.sinh(a.re) * Math.sin(a.im),
  }),
  tanh: (a: Complex): Complex => C.div(C.sinh(a), C.cosh(a)),
};

export function evalAstComplex(ast: AstNode, env: Record<string, Complex | number> = {}): Complex {
  switch (ast.type) {
    case 'num':
      return { re: ast.val, im: 0 };
    case 'sym': {
      if (ast.name === 'i') return { re: 0, im: 1 };
      if (ast.name === 'pi') return { re: Math.PI, im: 0 };
      if (ast.name === 'e') return { re: Math.E, im: 0 };
      if (ast.name in env) {
        const v = env[ast.name];
        return typeof v === 'number' ? { re: v, im: 0 } : v;
      }
      return { re: Number.NaN, im: Number.NaN };
    }
    case 'neg': {
      const a = evalAstComplex(ast.a, env);
      return { re: -a.re, im: -a.im };
    }
    case 'fn': {
      const z = evalAstComplex(ast.arg, env);
      switch (ast.name) {
        case 'sin': return C.sin(z);
        case 'cos': return C.cos(z);
        case 'tan': return C.tan(z);
        case 'sinh': return C.sinh(z);
        case 'cosh': return C.cosh(z);
        case 'tanh': return C.tanh(z);
        case 'exp': return C.exp(z);
        case 'ln':
        case 'log': return C.ln(z);
        case 'log10': return C.div(C.ln(z), { re: Math.LN10, im: 0 });
        case 'sqrt': return C.sqrt(z);
        case 'abs': return { re: C.abs(z), im: 0 };
        case 'conj': return C.conj(z);
        case 're': return { re: z.re, im: 0 };
        case 'im': return { re: z.im, im: 0 };
        case 'arg': return { re: C.arg(z), im: 0 };
        default: return { re: Number.NaN, im: Number.NaN };
      }
    }
    case 'bin': {
      const l = evalAstComplex(ast.l, env);
      const r = evalAstComplex(ast.r, env);
      switch (ast.op) {
        case '+': return C.add(l, r);
        case '-': return C.sub(l, r);
        case '*': return C.mul(l, r);
        case '/': return C.div(l, r);
        case '^': return C.pow(l, r);
      }
    }
  }
}

export function simplify(node: AstNode): AstNode {
  if (node.type === 'num' || node.type === 'sym') return node;
  if (node.type === 'neg') {
    const a = simplify(node.a);
    if (a.type === 'num') return N.num(a.val === 0 ? 0 : -a.val);
    if (a.type === 'neg') return a.a;
    return N.neg(a);
  }
  if (node.type === 'fn') {
    const arg = simplify(node.arg);
    if (arg.type === 'num') {
      const val = evalAst(N.fn(node.name, arg));
      if (Number.isFinite(val)) return N.num(val);
    }
    return N.fn(node.name, arg);
  }

  const l = simplify(node.l);
  const r = simplify(node.r);
  const op = node.op;

  if (l.type === 'num' && r.type === 'num') {
    const v = evalAst(N.bin(op, l, r));
    if (Number.isFinite(v)) return N.num(v);
  }

  if (op === '+') {
    if (l.type === 'num' && l.val === 0) return r;
    if (r.type === 'num' && r.val === 0) return l;
    if (r.type === 'neg') return simplify(N.bin('-', l, r.a));
    if (r.type === 'num' && r.val < 0) return simplify(N.bin('-', l, N.num(-r.val)));
  }
  if (op === '-') {
    if (r.type === 'num' && r.val === 0) return l;
    if (l.type === 'num' && l.val === 0) return simplify(N.neg(r));
    if (r.type === 'neg') return simplify(N.bin('+', l, r.a));
    if (r.type === 'num' && r.val < 0) return simplify(N.bin('+', l, N.num(-r.val)));
  }
  if (op === '*') {
    if ((l.type === 'num' && l.val === 0) || (r.type === 'num' && r.val === 0)) return N.num(0);
    if (l.type === 'num' && l.val === 1) return r;
    if (r.type === 'num' && r.val === 1) return l;
    if (l.type === 'num' && l.val === -1) return simplify(N.neg(r));
    if (r.type === 'num' && r.val === -1) return simplify(N.neg(l));
    if (r.type === 'num' && l.type !== 'num') return simplify(N.bin('*', r, l));
    if (l.type === 'num' && r.type === 'bin' && r.op === '*' && r.l.type === 'num') {
      return simplify(N.bin('*', N.num(l.val * r.l.val), r.r));
    }
    if (l.type === 'neg' && r.type === 'num') {
      return simplify(N.bin('*', N.num(-r.val), l.a));
    }
  }
  if (op === '/') {
    if (l.type === 'num' && l.val === 0) return N.num(0);
    if (r.type === 'num' && r.val === 1) return l;
    if (r.type === 'num' && r.val === -1) return simplify(N.neg(l));
    if (r.type === 'num' && l.type === 'bin' && l.op === '*' && l.l.type === 'num') {
      return simplify(N.bin('*', N.num(l.l.val / r.val), l.r));
    }
  }
  if (op === '^') {
    if (r.type === 'num' && r.val === 0) return N.num(1);
    if (r.type === 'num' && r.val === 1) return l;
    if (l.type === 'num' && l.val === 0) return N.num(0);
    if (l.type === 'num' && l.val === 1) return N.num(1);
  }
  return N.bin(op, l, r);
}

export function formatNum(v: number): string {
  if (!Number.isFinite(v)) return 'NaN';
  if (Math.abs(v) < 1e-12) return '0';
  if (Math.abs(v) < 1e-4 || Math.abs(v) >= 1e7) {
    return Number(v.toPrecision(5)).toExponential();
  }
  if (Math.abs(v - Math.round(v)) < 1e-6) {
    return String(Math.round(v));
  }
  return String(parseFloat(v.toFixed(5)));
}

export function formatComplex(z: Complex): string {
  if (!Number.isFinite(z.re) || !Number.isFinite(z.im)) return 'Undefined';
  const re = Math.abs(z.re) < 1e-9 ? 0 : z.re;
  const im = Math.abs(z.im) < 1e-9 ? 0 : z.im;
  if (im === 0) return formatNum(re);
  const imAbs = Math.abs(im) === 1 ? 'i' : `${formatNum(Math.abs(im))}i`;
  if (re === 0) return im < 0 ? `-${imAbs}` : imAbs;
  return `${formatNum(re)} ${im < 0 ? '-' : '+'} ${imAbs}`;
}

function prec(ast: AstNode): number {
  if (ast.type !== 'bin') return 4;
  if (ast.op === '+' || ast.op === '-') return 1;
  if (ast.op === '*' || ast.op === '/') return 2;
  return 3;
}

export function astToString(ast: AstNode): string {
  switch (ast.type) {
    case 'num':
      return ast.val < 0 ? `(${formatNum(ast.val)})` : formatNum(ast.val);
    case 'sym':
      return ast.name;
    case 'neg': {
      const inner = astToString(ast.a);
      return ast.a.type === 'bin' ? `-(${inner})` : `-${inner}`;
    }
    case 'fn':
      return `${ast.name}(${astToString(ast.arg)})`;
    case 'bin': {
      const p = prec(ast);
      let ls = astToString(ast.l);
      let rs = astToString(ast.r);
      if (prec(ast.l) < p || (ast.op === '^' && ast.l.type === 'neg')) ls = `(${ls})`;
      if (prec(ast.r) < p || ((ast.op === '-' || ast.op === '/') && prec(ast.r) <= p)) rs = `(${rs})`;
      if (ast.op === '*') {
        if (ast.l.type === 'num' && (ast.r.type === 'sym' || ast.r.type === 'fn')) {
          return `${formatNum(ast.l.val)}*${rs}`;
        }
        return `${ls} * ${rs}`;
      }
      if (ast.op === '^') return `${ls}^${rs}`;
      return `${ls} ${ast.op} ${rs}`;
    }
  }
}
