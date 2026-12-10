// Zero-eval recursive-descent math expression parser, linear best-fit & Marching Squares contour generator

type AstNode =
  | { type: 'num'; val: number }
  | { type: 'var'; name: 'x' | 'y' }
  | { type: 'unary'; op: '-'; arg: AstNode }
  | { type: 'bin'; op: '+' | '-' | '*' | '/' | '^'; left: AstNode; right: AstNode }
  | { type: 'fn'; name: string; arg: AstNode };

interface Token {
  kind: 'num' | 'ident' | 'op' | 'lparen' | 'rparen';
  text: string;
}

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

const FUNCTIONS = new Set([
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'sqrt',
  'abs',
  'ln',
  'log',
  'exp',
  'floor',
  'ceil',
]);

function normalizeSymbols(raw: string): string {
  return String(raw || '')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/π/g, 'pi')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-');
}

function tokenize(raw: string): Token[] {
  const src = normalizeSymbols(raw).trim();
  const rawTokens: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let j = i + 1;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      rawTokens.push({ kind: 'num', text: src.slice(i, j) });
      i = j;
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let j = i + 1;
      while (j < src.length && /[a-zA-Z0-9_]/.test(src[j])) j++;
      const word = src.slice(i, j).toLowerCase();
      if (word === 'x' || word === 'y' || FUNCTIONS.has(word) || word in CONSTANTS) {
        rawTokens.push({ kind: 'ident', text: word });
      } else {
        // Split implicit single letters like xy, abx
        for (const c of word) {
          rawTokens.push({ kind: 'ident', text: c });
        }
      }
      i = j;
      continue;
    }
    if (ch === '(') {
      rawTokens.push({ kind: 'lparen', text: '(' });
      i++;
      continue;
    }
    if (ch === ')') {
      rawTokens.push({ kind: 'rparen', text: ')' });
      i++;
      continue;
    }
    if ('+-*/^'.includes(ch)) {
      rawTokens.push({ kind: 'op', text: ch });
      i++;
      continue;
    }
    i++;
  }

  // Insert implicit multiplication tokens (e.g. 2x, 3(x+1), (x)(y))
  const out: Token[] = [];
  for (let k = 0; k < rawTokens.length; k++) {
    const cur = rawTokens[k];
    const prev = out[out.length - 1];
    if (prev) {
      const prevEndsValue =
        prev.kind === 'num' ||
        prev.kind === 'rparen' ||
        (prev.kind === 'ident' && !FUNCTIONS.has(prev.text));
      const curStartsValue =
        cur.kind === 'num' || cur.kind === 'lparen' || cur.kind === 'ident';
      if (prevEndsValue && curStartsValue) {
        out.push({ kind: 'op', text: '*' });
      }
    }
    out.push(cur);
  }
  return out;
}

export function compileMathExpression(expr: string): ((x: number, y?: number) => number) | null {
  try {
    const tokens = tokenize(expr);
    if (tokens.length === 0) return null;
    let pos = 0;

    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parseAdd = (): AstNode => {
      let left = parseMul();
      while (peek() && peek().kind === 'op' && (peek().text === '+' || peek().text === '-')) {
        const op = consume().text as '+' | '-';
        left = { type: 'bin', op, left, right: parseMul() };
      }
      return left;
    };

    const parseMul = (): AstNode => {
      let left = parseUnary();
      while (peek() && peek().kind === 'op' && (peek().text === '*' || peek().text === '/')) {
        const op = consume().text as '*' | '/';
        left = { type: 'bin', op, left, right: parseUnary() };
      }
      return left;
    };

    const parseUnary = (): AstNode => {
      if (peek() && peek().kind === 'op' && peek().text === '-') {
        consume();
        return { type: 'unary', op: '-', arg: parseUnary() };
      }
      if (peek() && peek().kind === 'op' && peek().text === '+') {
        consume();
        return parseUnary();
      }
      return parsePow();
    };

    const parsePow = (): AstNode => {
      const left = parsePrimary();
      if (peek() && peek().kind === 'op' && peek().text === '^') {
        consume();
        return { type: 'bin', op: '^', left, right: parseUnary() };
      }
      return left;
    };

    const parsePrimary = (): AstNode => {
      const tk = peek();
      if (!tk) throw new Error('Unexpected end of expression');
      if (tk.kind === 'num') {
        consume();
        return { type: 'num', val: Number(tk.text) };
      }
      if (tk.kind === 'ident') {
        consume();
        if (FUNCTIONS.has(tk.text)) {
          if (peek()?.kind === 'lparen') {
            consume();
            const arg = parseAdd();
            if (peek()?.kind === 'rparen') consume();
            return { type: 'fn', name: tk.text, arg };
          }
          return { type: 'fn', name: tk.text, arg: parseUnary() };
        }
        if (tk.text in CONSTANTS) {
          return { type: 'num', val: CONSTANTS[tk.text] };
        }
        if (tk.text === 'y') return { type: 'var', name: 'y' };
        if (tk.text === 'x') return { type: 'var', name: 'x' };
        return { type: 'num', val: 1 };
      }
      if (tk.kind === 'lparen') {
        consume();
        const inner = parseAdd();
        if (peek()?.kind === 'rparen') consume();
        return inner;
      }
      throw new Error('Unexpected token');
    };

    const ast = parseAdd();
    const evalNode = (node: AstNode, x: number, y: number): number => {
      switch (node.type) {
        case 'num':
          return node.val;
        case 'var':
          return node.name === 'y' ? y : x;
        case 'unary':
          return -evalNode(node.arg, x, y);
        case 'bin': {
          const l = evalNode(node.left, x, y);
          const r = evalNode(node.right, x, y);
          if (node.op === '+') return l + r;
          if (node.op === '-') return l - r;
          if (node.op === '*') return l * r;
          if (node.op === '/') return r === 0 ? Number.NaN : l / r;
          return Math.pow(l, r);
        }
        case 'fn': {
          const a = evalNode(node.arg, x, y);
          switch (node.name) {
            case 'sin':
              return Math.sin(a);
            case 'cos':
              return Math.cos(a);
            case 'tan':
              return Math.tan(a);
            case 'asin':
              return Math.asin(a);
            case 'acos':
              return Math.acos(a);
            case 'atan':
              return Math.atan(a);
            case 'sqrt':
              return Math.sqrt(a);
            case 'abs':
              return Math.abs(a);
            case 'ln':
              return Math.log(a);
            case 'log':
              return Math.log10(a);
            case 'exp':
              return Math.exp(a);
            case 'floor':
              return Math.floor(a);
            case 'ceil':
              return Math.ceil(a);
            default:
              return a;
          }
        }
      }
    };

    return (x: number, y = 0) => evalNode(ast, x, y);
  } catch {
    return null;
  }
}

export function solveLinearBestFit(points: { x: number; y: number }[]): {
  m: number;
  c: number;
  r2: number;
} | null {
  if (points.length < 2) return null;
  const n = points.length;
  let sx = 0;
  let sy = 0;
  let sxy = 0;
  let sxx = 0;
  for (const p of points) {
    sx += p.x;
    sy += p.y;
    sxy += p.x * p.y;
    sxx += p.x * p.x;
  }
  const denom = n * sxx - sx * sx;
  if (Math.abs(denom) < 1e-12) return null;
  const m = (n * sxy - sx * sy) / denom;
  const c = (sy - m * sx) / n;
  const yMean = sy / n;
  let ssTot = 0;
  let ssRes = 0;
  for (const p of points) {
    ssTot += (p.y - yMean) ** 2;
    ssRes += (p.y - (m * p.x + c)) ** 2;
  }
  const r2 = ssTot > 1e-12 ? Math.max(0, 1 - ssRes / ssTot) : 1;
  return { m, c, r2 };
}

// Samples explicit `y = f(x)` OR implicit `lhs = rhs` (Marching Squares) into normalized 0..width x 0..height points
export function sampleCurveToBoxPoints(params: {
  equation: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  boxWidth: number;
  boxHeight: number;
}): { x: number; y: number }[] {
  const { equation, xMin, xMax, yMin, yMax, boxWidth, boxHeight } = params;
  const raw = equation.trim();
  const toBox = (x: number, y: number) => ({
    x: ((x - xMin) / (xMax - xMin || 1)) * boxWidth,
    y: boxHeight - ((y - yMin) / (yMax - yMin || 1)) * boxHeight,
  });

  const eqParts = raw.split('=');
  const lhsStr = eqParts.length === 2 ? eqParts[0].trim() : 'y';
  const rhsStr = eqParts.length === 2 ? eqParts[1].trim() : raw;

  // Explicit y = f(x) without y on rhs
  if (lhsStr.toLowerCase() === 'y' && !/\by\b/i.test(rhsStr)) {
    const fn = compileMathExpression(rhsStr);
    if (!fn) return [];
    const pts: { x: number; y: number }[] = [];
    const steps = 120;
    for (let i = 0; i <= steps; i++) {
      const x = xMin + (i / steps) * (xMax - xMin);
      const y = fn(x, 0);
      if (Number.isFinite(y) && y >= yMin - (yMax - yMin) * 0.25 && y <= yMax + (yMax - yMin) * 0.25) {
        pts.push(toBox(x, Math.max(yMin, Math.min(yMax, y))));
      }
    }
    return pts;
  }

  // Implicit f(x, y) = lhs - rhs = 0 via Marching Squares
  const fnL = compileMathExpression(lhsStr);
  const fnR = compileMathExpression(rhsStr);
  if (!fnL || !fnR) return [];
  const f = (x: number, y: number) => fnL(x, y) - fnR(x, y);

  const nx = 44;
  const ny = 44;
  const grid: number[][] = [];
  for (let iy = 0; iy <= ny; iy++) {
    const row: number[] = [];
    const y = yMin + (iy / ny) * (yMax - yMin);
    for (let ix = 0; ix <= nx; ix++) {
      const x = xMin + (ix / nx) * (xMax - xMin);
      const v = f(x, y);
      row.push(Number.isFinite(v) ? v : 1e6);
    }
    grid.push(row);
  }

  const segs: [{ x: number; y: number }, { x: number; y: number }][] = [];
  const interp = (a: number, b: number, va: number, vb: number) => {
    const d = vb - va;
    if (Math.abs(d) < 1e-10) return (a + b) / 2;
    return a + (b - a) * (Math.max(0, Math.min(1, -va / d)));
  };

  for (let iy = 0; iy < ny; iy++) {
    const y0 = yMin + (iy / ny) * (yMax - yMin);
    const y1 = yMin + ((iy + 1) / ny) * (yMax - yMin);
    for (let ix = 0; ix < nx; ix++) {
      const x0 = xMin + (ix / nx) * (xMax - xMin);
      const x1 = xMin + ((ix + 1) / nx) * (xMax - xMin);
      const v00 = grid[iy][ix];
      const v10 = grid[iy][ix + 1];
      const v11 = grid[iy + 1][ix + 1];
      const v01 = grid[iy + 1][ix];

      const crossings: { x: number; y: number }[] = [];
      if ((v00 <= 0) !== (v10 <= 0)) crossings.push(toBox(interp(x0, x1, v00, v10), y0));
      if ((v10 <= 0) !== (v11 <= 0)) crossings.push(toBox(x1, interp(y0, y1, v10, v11)));
      if ((v11 <= 0) !== (v01 <= 0)) crossings.push(toBox(interp(x1, x0, v11, v01), y1));
      if ((v01 <= 0) !== (v00 <= 0)) crossings.push(toBox(x0, interp(y1, y0, v01, v00)));
      if (crossings.length >= 2) {
        segs.push([crossings[0], crossings[1]]);
      }
    }
  }

  if (segs.length === 0) return [];
  // Order segments greedily into continuous polyline
  const used = new Array(segs.length).fill(false);
  const poly: { x: number; y: number }[] = [segs[0][0], segs[0][1]];
  used[0] = true;

  for (let step = 1; step < segs.length; step++) {
    const tail = poly[poly.length - 1];
    let bestIdx = -1;
    let bestDist = 1e9;
    let flip = false;
    for (let i = 0; i < segs.length; i++) {
      if (used[i]) continue;
      const d0 = Math.hypot(segs[i][0].x - tail.x, segs[i][0].y - tail.y);
      const d1 = Math.hypot(segs[i][1].x - tail.x, segs[i][1].y - tail.y);
      if (d0 < bestDist) {
        bestDist = d0;
        bestIdx = i;
        flip = false;
      }
      if (d1 < bestDist) {
        bestDist = d1;
        bestIdx = i;
        flip = true;
      }
    }
    if (bestIdx === -1 || bestDist > 42) break;
    used[bestIdx] = true;
    poly.push(flip ? segs[bestIdx][0] : segs[bestIdx][1]);
  }
  return poly;
}

export function evaluatePathPointAndTangent(
  points: { x: number; y: number }[],
  t: number
): { x: number; y: number; angleDeg: number } | null {
  if (!points || points.length === 0) return null;
  if (points.length === 1) return { x: points[0].x, y: points[0].y, angleDeg: 0 };

  const clamped = Math.max(0, Math.min(1, t));
  const totalDist: number[] = [0];
  for (let i = 1; i < points.length; i++) {
    totalDist.push(
      totalDist[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
    );
  }
  const len = totalDist[totalDist.length - 1] || 1;
  const target = clamped * len;
  let idx = 1;
  while (idx < totalDist.length - 1 && totalDist[idx] < target) idx++;
  const segStart = points[idx - 1];
  const segEnd = points[idx];
  const segLen = (totalDist[idx] - totalDist[idx - 1]) || 1;
  const localT = (target - totalDist[idx - 1]) / segLen;
  const x = segStart.x + (segEnd.x - segStart.x) * localT;
  const y = segStart.y + (segEnd.y - segStart.y) * localT;
  const angleDeg = (Math.atan2(segEnd.y - segStart.y, segEnd.x - segStart.x) * 180) / Math.PI;
  return { x, y, angleDeg };
}
