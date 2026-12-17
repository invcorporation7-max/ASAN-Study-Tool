import { evaluateMathExpr } from './mathParser';

export function colIndexToLetters(col: number): string {
  let c = col;
  let label = '';
  while (c >= 0) {
    label = String.fromCharCode(65 + (c % 26)) + label;
    c = Math.floor(c / 26) - 1;
  }
  return label;
}

export function parseCellRef(ref: string): { row: number; col: number } | null {
  const m = ref.trim().toUpperCase().match(/^\$?([A-Z]+)\$?(\d+)$/);
  if (!m) return null;
  let col = 0;
  for (let i = 0; i < m[1].length; i++) {
    col = col * 26 + (m[1].charCodeAt(i) - 64);
  }
  return { row: Math.max(0, parseInt(m[2], 10) - 1), col: Math.max(0, col - 1) };
}

export function getRangeBounds(
  rangeLabel: string
): { r1: number; c1: number; r2: number; c2: number } | null {
  const parts = rangeLabel.split(':');
  if (parts.length === 1) {
    const p = parseCellRef(parts[0]);
    return p ? { r1: p.row, c1: p.col, r2: p.row, c2: p.col } : null;
  }
  if (parts.length === 2) {
    const a = parseCellRef(parts[0]);
    const b = parseCellRef(parts[1]);
    if (!a || !b) return null;
    return {
      r1: Math.min(a.row, b.row),
      c1: Math.min(a.col, b.col),
      r2: Math.max(a.row, b.row),
      c2: Math.max(a.col, b.col),
    };
  }
  return null;
}

export function hexWithOpacity(hex: string | undefined, opacity = 1): string {
  if (!hex || hex === 'transparent') return 'transparent';
  if (hex.startsWith('rgb')) return hex;
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.slice(0, 6);
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return hex;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const a = Math.max(0, Math.min(1, opacity));
  return a >= 0.999 ? `#${full}` : `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
}

export function evaluateTableCellDisplay(
  rows: string[][],
  r: number,
  c: number,
  enableFormulas = true,
  visited: Set<string> = new Set()
): string {
  const raw = rows[r]?.[c] ?? '';
  if (!enableFormulas || typeof raw !== 'string' || !raw.startsWith('=')) {
    return raw;
  }
  const key = `${r},${c}`;
  if (visited.has(key)) return '#CYCLE!';
  visited.add(key);

  let expr = raw.slice(1).trim();

  const getCellNum = (rr: number, cc: number): number | null => {
    if (rr < 0 || rr >= rows.length || cc < 0 || cc >= (rows[rr]?.length || 0)) return null;
    const valStr = evaluateTableCellDisplay(rows, rr, cc, true, new Set(visited));
    if (valStr.startsWith('#')) throw new Error(valStr);
    const n = Number(valStr);
    return valStr.trim() !== '' && Number.isFinite(n) ? n : null;
  };

  const getRangeValues = (rangeStr: string): number[] => {
    const b = getRangeBounds(rangeStr);
    if (!b) throw new Error('#REF!');
    const vals: number[] = [];
    for (let rr = b.r1; rr <= b.r2; rr++) {
      for (let cc = b.c1; cc <= b.c2; cc++) {
        const n = getCellNum(rr, cc);
        if (n !== null) vals.push(n);
      }
    }
    return vals;
  };

  const getRangeRawCount = (rangeStr: string): number => {
    const b = getRangeBounds(rangeStr);
    if (!b) throw new Error('#REF!');
    let cnt = 0;
    for (let rr = b.r1; rr <= b.r2; rr++) {
      for (let cc = b.c1; cc <= b.c2; cc++) {
        if ((rows[rr]?.[cc] ?? '').trim() !== '') cnt++;
      }
    }
    return cnt;
  };

  try {
    // Resolve spreadsheet aggregate functions inner-to-outer
    let safety = 0;
    const fnRegex =
      /\b(SUM|AVERAGE|AVG|MEAN|MIN|MAX|COUNT|COUNTA|PRODUCT|IF)\s*\(([^()]*)\)/i;
    while (fnRegex.test(expr) && safety++ < 25) {
      expr = expr.replace(fnRegex, (_all, fnRaw: string, inner: string) => {
        const fn = fnRaw.toUpperCase();
        const parts = inner.split(',').map((s) => s.trim()).filter(Boolean);

        if (fn === 'IF' && parts.length >= 2) {
          const condResolved = parts[0].replace(/\$?[A-Z]+\$?\d+/gi, (tok) => {
            const p = parseCellRef(tok);
            return p ? String(getCellNum(p.row, p.col) ?? 0) : tok;
          });
          const cond = evaluateMathExpr(condResolved);
          return cond ? parts[1] : (parts[2] ?? '0');
        }

        if (fn === 'COUNTA') {
          let cnt = 0;
          for (const part of parts) {
            if (part.includes(':')) cnt += getRangeRawCount(part);
            else if (/^\$?[A-Z]+\$?\d+$/i.test(part)) cnt += getRangeRawCount(part);
            else if (part.trim() !== '') cnt++;
          }
          return String(cnt);
        }

        const nums: number[] = [];
        for (const part of parts) {
          if (part.includes(':')) {
            nums.push(...getRangeValues(part));
          } else if (/^\$?[A-Z]+\$?\d+$/i.test(part)) {
            const p = parseCellRef(part);
            if (!p) throw new Error('#REF!');
            const n = getCellNum(p.row, p.col);
            if (n !== null) nums.push(n);
          } else {
            const resolved = part.replace(/\$?[A-Z]+\$?\d+/gi, (tok) => {
              const p = parseCellRef(tok);
              return p ? String(getCellNum(p.row, p.col) ?? 0) : tok;
            });
            const v = evaluateMathExpr(resolved);
            if (Number.isFinite(v)) nums.push(v);
          }
        }

        if (fn === 'COUNT') return String(nums.length);
        if (fn === 'SUM') return String(nums.reduce((a, b) => a + b, 0));
        if (fn === 'AVERAGE' || fn === 'AVG' || fn === 'MEAN') {
          return nums.length ? String(nums.reduce((a, b) => a + b, 0) / nums.length) : '0';
        }
        if (fn === 'MIN') return nums.length ? String(Math.min(...nums)) : '0';
        if (fn === 'MAX') return nums.length ? String(Math.max(...nums)) : '0';
        if (fn === 'PRODUCT') return nums.length ? String(nums.reduce((a, b) => a * b, 1)) : '0';
        return '0';
      });
    }

    // Resolve remaining single cell refs
    expr = expr.replace(/\$?[A-Z]+\$?\d+/gi, (tok) => {
      const p = parseCellRef(tok);
      if (!p) return tok;
      const n = getCellNum(p.row, p.col);
      return String(n ?? 0);
    });

    const val = evaluateMathExpr(expr);
    if (!Number.isFinite(val)) return '#ERR!';
    return Number.isInteger(val) ? String(val) : String(Number(val.toFixed(4)));
  } catch (e) {
    const msg = e instanceof Error ? e.message : '#ERR!';
    return msg.startsWith('#') ? msg : '#ERR!';
  }
}

export function computeColumnSummary(
  rows: string[][],
  colIdx: number,
  kind: 'mean' | 'sum',
  hasHeader = true,
  enableFormulas = true
): string {
  const start = hasHeader ? 1 : 0;
  const vals: number[] = [];
  for (let r = start; r < rows.length; r++) {
    const txt = evaluateTableCellDisplay(rows, r, colIdx, enableFormulas);
    const n = Number(txt);
    if (txt.trim() !== '' && Number.isFinite(n)) {
      vals.push(n);
    }
  }
  if (vals.length === 0) return '—';
  const sum = vals.reduce((a, b) => a + b, 0);
  const out = kind === 'sum' ? sum : sum / vals.length;
  return Number.isInteger(out) ? String(out) : out.toFixed(2);
}
