type TokenType = 'num' | 'id' | 'op' | 'lparen' | 'rparen' | 'comma';

interface Token {
  type: TokenType;
  value: string;
}

const TOKEN_CACHE = new Map<string, Token[]>();
const MAX_CACHE = 500;

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  PI: Math.PI,
  tau: Math.PI * 2,
  TAU: Math.PI * 2,
  e: Math.E,
  E: Math.E,
};

function tokenize(expr: string): Token[] {
  const cached = TOKEN_CACHE.get(expr);
  if (cached) return cached;

  const tokens: Token[] = [];
  let i = 0;
  const len = expr.length;

  while (i < len) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let hasDot = false;
      while (i < len && (/[0-9]/.test(expr[i]) || (!hasDot && expr[i] === '.'))) {
        if (expr[i] === '.') hasDot = true;
        numStr += expr[i++];
      }
      if (i < len && (expr[i] === 'e' || expr[i] === 'E') && /[0-9+-]/.test(expr[i + 1] || '')) {
        numStr += expr[i++];
        if (expr[i] === '+' || expr[i] === '-') numStr += expr[i++];
        while (i < len && /[0-9]/.test(expr[i])) numStr += expr[i++];
      }
      tokens.push({ type: 'num', value: numStr });
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      let idStr = '';
      while (i < len && /[A-Za-z0-9_]/.test(expr[i])) {
        idStr += expr[i++];
      }
      tokens.push({ type: 'id', value: idStr });
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', value: ',' });
      i++;
      continue;
    }

    const two = expr.slice(i, i + 2);
    if (['==', '!=', '<=', '>=', '&&', '||'].includes(two)) {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }

    if ('+-*/%^<>!'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    i++;
  }

  if (TOKEN_CACHE.size >= MAX_CACHE) {
    const firstKey = TOKEN_CACHE.keys().next().value;
    if (firstKey !== undefined) TOKEN_CACHE.delete(firstKey);
  }
  TOKEN_CACHE.set(expr, tokens);
  return tokens;
}

class Parser {
  private pos = 0;
  private tokens: Token[];
  private vars: Record<string, number>;

  constructor(tokens: Token[], vars: Record<string, number>) {
    this.tokens = tokens;
    this.vars = vars;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token | undefined {
    return this.tokens[this.pos++];
  }

  parse(): number {
    if (this.tokens.length === 0) return 0;
    const val = this.parseOr();
    return Number.isFinite(val) ? val : 0;
  }

  private parseOr(): number {
    let left = this.parseAnd();
    while (this.peek()?.type === 'op' && this.peek()?.value === '||') {
      this.consume();
      const right = this.parseAnd();
      left = left !== 0 || right !== 0 ? 1 : 0;
    }
    return left;
  }

  private parseAnd(): number {
    let left = this.parseCompare();
    while (this.peek()?.type === 'op' && this.peek()?.value === '&&') {
      this.consume();
      const right = this.parseCompare();
      left = left !== 0 && right !== 0 ? 1 : 0;
    }
    return left;
  }

  private parseCompare(): number {
    let left = this.parseAddSub();
    while (
      this.peek()?.type === 'op' &&
      ['==', '!=', '<', '<=', '>', '>='].includes(this.peek()!.value)
    ) {
      const op = this.consume()!.value;
      const right = this.parseAddSub();
      if (op === '==') left = Math.abs(left - right) < 1e-9 ? 1 : 0;
      else if (op === '!=') left = Math.abs(left - right) >= 1e-9 ? 1 : 0;
      else if (op === '<') left = left < right ? 1 : 0;
      else if (op === '<=') left = left <= right ? 1 : 0;
      else if (op === '>') left = left > right ? 1 : 0;
      else if (op === '>=') left = left >= right ? 1 : 0;
    }
    return left;
  }

  private parseAddSub(): number {
    let left = this.parseMulDiv();
    while (
      this.peek()?.type === 'op' &&
      (this.peek()?.value === '+' || this.peek()?.value === '-')
    ) {
      const op = this.consume()!.value;
      const right = this.parseMulDiv();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  private parseMulDiv(): number {
    let left = this.parsePow();
    while (
      this.peek()?.type === 'op' &&
      (this.peek()?.value === '*' || this.peek()?.value === '/' || this.peek()?.value === '%')
    ) {
      const op = this.consume()!.value;
      const right = this.parsePow();
      if (op === '*') left = left * right;
      else if (op === '/') left = right === 0 ? 0 : left / right;
      else left = right === 0 ? 0 : left % right;
    }
    return left;
  }

  private parsePow(): number {
    const base = this.parseUnary();
    if (this.peek()?.type === 'op' && this.peek()?.value === '^') {
      this.consume();
      const exp = this.parsePow();
      return Math.pow(base, exp);
    }
    return base;
  }

  private parseUnary(): number {
    if (
      this.peek()?.type === 'op' &&
      (this.peek()?.value === '-' || this.peek()?.value === '+' || this.peek()?.value === '!')
    ) {
      const op = this.consume()!.value;
      const val = this.parseUnary();
      if (op === '-') return -val;
      if (op === '!') return val === 0 ? 1 : 0;
      return val;
    }
    return this.parsePrimary();
  }

  private parsePrimary(): number {
    const tok = this.peek();
    if (!tok) return 0;

    if (tok.type === 'num') {
      this.consume();
      const v = Number(tok.value);
      return Number.isFinite(v) ? v : 0;
    }

    if (tok.type === 'lparen') {
      this.consume();
      const val = this.parseOr();
      if (this.peek()?.type === 'rparen') this.consume();
      return val;
    }

    if (tok.type === 'id') {
      this.consume();
      if (this.peek()?.type === 'lparen') {
        this.consume();
        const args: number[] = [];
        if (this.peek()?.type !== 'rparen') {
          args.push(this.parseOr());
          while (this.peek()?.type === 'comma') {
            this.consume();
            args.push(this.parseOr());
          }
        }
        if (this.peek()?.type === 'rparen') this.consume();
        return callBuiltin(tok.value, args);
      }

      if (tok.value in this.vars) {
        const val = this.vars[tok.value];
        return Number.isFinite(val) ? val : 0;
      }
      const lower = tok.value.toLowerCase();
      if (lower in this.vars) {
        const val = this.vars[lower];
        return Number.isFinite(val) ? val : 0;
      }
      if (tok.value in CONSTANTS) return CONSTANTS[tok.value];
      if (lower in CONSTANTS) return CONSTANTS[lower];
      return 0;
    }

    this.consume();
    return 0;
  }
}

function callBuiltin(name: string, args: number[]): number {
  const a = args[0] ?? 0;
  const b = args[1] ?? 0;
  const c = args[2] ?? 0;
  switch (name.toLowerCase()) {
    case 'sin':
      return Math.sin(a);
    case 'cos':
      return Math.cos(a);
    case 'tan':
      return Math.tan(a);
    case 'asin':
      return Math.asin(Math.min(1, Math.max(-1, a)));
    case 'acos':
      return Math.acos(Math.min(1, Math.max(-1, a)));
    case 'atan':
      return Math.atan(a);
    case 'atan2':
      return Math.atan2(a, b);
    case 'sinh':
      return Math.sinh(a);
    case 'cosh':
      return Math.cosh(a);
    case 'tanh':
      return Math.tanh(a);
    case 'exp':
      return Math.exp(Math.min(40, a));
    case 'ln':
    case 'log':
      return a > 0 ? Math.log(a) : 0;
    case 'log10':
      return a > 0 ? Math.log10(a) : 0;
    case 'abs':
      return Math.abs(a);
    case 'sqrt':
      return Math.sqrt(Math.max(0, a));
    case 'floor':
      return Math.floor(a);
    case 'ceil':
      return Math.ceil(a);
    case 'round':
      return Math.round(a);
    case 'sign':
      return Math.sign(a);
    case 'min':
      return args.length > 0 ? Math.min(...args) : 0;
    case 'max':
      return args.length > 0 ? Math.max(...args) : 0;
    case 'pow':
      return Math.pow(a, b);
    case 'mod':
      return b === 0 ? 0 : ((a % b) + b) % b;
    case 'clamp':
      return Math.min(Math.max(a, b), c);
    case 'deg':
      return (a * 180) / Math.PI;
    case 'rad':
      return (a * Math.PI) / 180;
    default:
      return 0;
  }
}

export function evalExpr(
  expr: string | number | undefined | null,
  vars: Record<string, number> = {},
  fallback = 0
): number {
  if (typeof expr === 'number') {
    return Number.isFinite(expr) ? expr : fallback;
  }
  if (expr === undefined || expr === null) return fallback;
  const trimmed = String(expr).trim();
  if (!trimmed) return fallback;
  const direct = Number(trimmed);
  if (Number.isFinite(direct)) return direct;

  try {
    const tokens = tokenize(trimmed);
    const val = new Parser(tokens, vars).parse();
    return Number.isFinite(val) ? val : fallback;
  } catch {
    return fallback;
  }
}

export function evalCondition(
  expr: string | undefined | null,
  vars: Record<string, number> = {}
): boolean {
  if (!expr || !String(expr).trim()) return true;
  return evalExpr(expr, vars, 0) !== 0;
}
