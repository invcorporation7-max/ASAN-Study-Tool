import type {
  ExecutedOutputRecord,
  ExecutedTranscriptSegment,
  IdeOutputFormat,
  WorkspaceDataFile,
} from '../../types/pdm';

interface QbExecutionOptions {
  code: string;
  entryName: string;
  stdin: string;
  pauseOnEof: boolean;
  seed: number;
  workspaceFiles: WorkspaceDataFile[];
  format?: IdeOutputFormat;
}

class PauseEofSignal extends Error {
  hint: string;
  constructor(hint: string) {
    super('AWAITING_INPUT');
    this.hint = hint;
  }
}

function createRng(seed: number): () => number {
  let s = (seed >>> 0) || 1234567;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function runQBasicInterpreter(opts: QbExecutionOptions): {
  record: ExecutedOutputRecord;
  updatedFiles: WorkspaceDataFile[];
} {
  const started = performance.now();
  const rng = createRng(opts.seed);
  const stdinLines = opts.stdin === '' ? [] : opts.stdin.replace(/\r\n/g, '\n').split('\n');
  let stdinPos = 0;

  const segments: ExecutedTranscriptSegment[] = [];
  let stdoutAll = '';
  let stderrAll = '';

  const filesMap = new Map<string, WorkspaceDataFile>();
  opts.workspaceFiles.forEach((f) => filesMap.set(f.name, { ...f }));
  const touchedFiles = new Set<string>();
  const openChannels = new Map<number, { fileName: string; mode: 'INPUT' | 'OUTPUT' | 'APPEND'; lines: string[]; pos: number }>();

  const appendSeg = (kind: ExecutedTranscriptSegment['kind'], text: string) => {
    if (!text) return;
    segments.push({ kind, text });
    if (kind === 'stdout' || kind === 'prompt') stdoutAll += text;
    if (kind === 'stderr') stderrAll += text;
  };

  // Pre-parse lines, collect DATA statements & SUB/FUNCTION definitions
  const rawLines = opts.code.replace(/\r\n/g, '\n').split('\n');
  const dataPool: (string | number)[] = [];
  let dataCursor = 0;

  const stripComment = (line: string): string => {
    let inStr = false;
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '"') inStr = !inStr;
      if (!inStr && line[i] === "'") return line.slice(0, i).trim();
    }
    if (/^\s*REM\b/i.test(line)) return '';
    return line.trim();
  };

  const mainLines: string[] = [];
  interface SubDef {
    name: string;
    isFunc: boolean;
    params: string[];
    body: string[];
  }
  const subs = new Map<string, SubDef>();

  for (let i = 0; i < rawLines.length; i++) {
    const clean = stripComment(rawLines[i]);
    if (!clean) continue;

    const dataMatch = clean.match(/^DATA\s+(.+)$/i);
    if (dataMatch) {
      dataMatch[1].split(',').forEach((item) => {
        const t = item.trim();
        if (t.startsWith('"') && t.endsWith('"')) dataPool.push(t.slice(1, -1));
        else if (!Number.isNaN(Number(t))) dataPool.push(Number(t));
        else dataPool.push(t);
      });
      continue;
    }

    const procMatch = clean.match(/^(SUB|FUNCTION)\s+([A-Za-z_]\w*\$?)(?:\s*\(([^)]*)\))?/i);
    if (procMatch) {
      const kind = procMatch[1].toUpperCase();
      const name = procMatch[2].toUpperCase();
      const params = procMatch[3]
        ? procMatch[3]
            .split(',')
            .map((p) => p.trim().replace(/\s+AS\s+.+$/i, '').toUpperCase())
            .filter(Boolean)
        : [];
      const body: string[] = [];
      i += 1;
      while (i < rawLines.length) {
        const inner = stripComment(rawLines[i]);
        if (new RegExp(`^END\\s+${kind}\\b`, 'i').test(inner)) break;
        if (inner) body.push(inner);
        i += 1;
      }
      subs.set(name, { name, isFunc: kind === 'FUNCTION', params, body });
      continue;
    }
    mainLines.push(clean);
  }

  const globals = new Map<string, string | number>();
  const arrays = new Map<string, { dims: number[]; values: (string | number)[] }>();

  const splitArgs = (argStr: string): string[] => {
    const out: string[] = [];
    let depth = 0;
    let inStr = false;
    let cur = '';
    for (let i = 0; i < argStr.length; i++) {
      const c = argStr[i];
      if (c === '"') inStr = !inStr;
      if (!inStr) {
        if (c === '(') depth++;
        else if (c === ')') depth = Math.max(0, depth - 1);
        else if (c === ',' && depth === 0) {
          out.push(cur.trim());
          cur = '';
          continue;
        }
      }
      cur += c;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  };

  let opBudget = 0;
  const checkBudget = () => {
    if (++opBudget > 45000) throw new Error('Execution aborted: maximum loop step budget exceeded.');
  };

  const evalExpr = (expr: string, locals: Map<string, string | number>): string | number => {
    const trimmed = expr.trim();
    if (!trimmed) return 0;

    // Expression tokenizer + recursive evaluator
    type Tok =
      | { t: 'num'; v: number }
      | { t: 'str'; v: string }
      | { t: 'id'; v: string }
      | { t: 'op'; v: string }
      | { t: 'p'; v: '(' | ')' | ',' };

    const toks: Tok[] = [];
    let p = 0;
    while (p < trimmed.length) {
      const c = trimmed[p];
      if (/\s/.test(c)) {
        p++;
        continue;
      }
      if (c === '"') {
        p++;
        let s = '';
        while (p < trimmed.length && trimmed[p] !== '"') s += trimmed[p++];
        if (trimmed[p] === '"') p++;
        toks.push({ t: 'str', v: s });
        continue;
      }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(trimmed[p + 1] || ''))) {
        let numStr = '';
        while (p < trimmed.length && /[0-9.]/.test(trimmed[p])) numStr += trimmed[p++];
        toks.push({ t: 'num', v: Number(numStr) });
        continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        let id = '';
        while (p < trimmed.length && /[A-Za-z0-9_$]/.test(trimmed[p])) id += trimmed[p++];
        const up = id.toUpperCase();
        if (['MOD', 'AND', 'OR', 'NOT', 'XOR'].includes(up)) toks.push({ t: 'op', v: up });
        else toks.push({ t: 'id', v: up });
        continue;
      }
      const two = trimmed.slice(p, p + 2);
      if (['<>', '<=', '>='].includes(two)) {
        toks.push({ t: 'op', v: two });
        p += 2;
        continue;
      }
      if ('()'.includes(c) || c === ',') {
        toks.push({ t: 'p', v: c as '(' | ')' | ',' });
        p++;
        continue;
      }
      if ('+-*/^=<>\\'.includes(c)) {
        toks.push({ t: 'op', v: c });
        p++;
        continue;
      }
      p++;
    }

    let idx = 0;
    const peek = () => toks[idx];
    const next = () => toks[idx++];

    const parseOr = (): string | number => {
      let l = parseAnd();
      while (peek()?.t === 'op' && (peek()!.v === 'OR' || peek()!.v === 'XOR')) {
        const op = next().v;
        const r = parseAnd();
        const lb = Number(l) !== 0;
        const rb = Number(r) !== 0;
        l = op === 'OR' ? (lb || rb ? -1 : 0) : lb !== rb ? -1 : 0;
      }
      return l;
    };

    const parseAnd = (): string | number => {
      let l = parseNot();
      while (peek()?.t === 'op' && peek()!.v === 'AND') {
        next();
        const r = parseNot();
        l = Number(l) !== 0 && Number(r) !== 0 ? -1 : 0;
      }
      return l;
    };

    const parseNot = (): string | number => {
      if (peek()?.t === 'op' && peek()!.v === 'NOT') {
        next();
        return Number(parseNot()) === 0 ? -1 : 0;
      }
      return parseCmp();
    };

    const parseCmp = (): string | number => {
      let l = parseAdd();
      while (peek()?.t === 'op' && ['=', '<>', '<', '>', '<=', '>='].includes(String(peek()!.v))) {
        const op = String(next().v);
        const r = parseAdd();
        let res = false;
        if (typeof l === 'string' || typeof r === 'string') {
          const ls = String(l);
          const rs = String(r);
          if (op === '=') res = ls === rs;
          else if (op === '<>') res = ls !== rs;
          else if (op === '<') res = ls < rs;
          else if (op === '>') res = ls > rs;
          else if (op === '<=') res = ls <= rs;
          else res = ls >= rs;
        } else {
          if (op === '=') res = l === r;
          else if (op === '<>') res = l !== r;
          else if (op === '<') res = l < r;
          else if (op === '>') res = l > r;
          else if (op === '<=') res = l <= r;
          else res = l >= r;
        }
        l = res ? -1 : 0;
      }
      return l;
    };

    const parseAdd = (): string | number => {
      let l = parseMod();
      while (peek()?.t === 'op' && (peek()!.v === '+' || peek()!.v === '-')) {
        const op = next().v;
        const r = parseMod();
        if (op === '+' && (typeof l === 'string' || typeof r === 'string')) {
          l = `${l}${r}`;
        } else {
          l = op === '+' ? Number(l) + Number(r) : Number(l) - Number(r);
        }
      }
      return l;
    };

    const parseMod = (): string | number => {
      let l = parseMul();
      while (peek()?.t === 'op' && peek()!.v === 'MOD') {
        next();
        const r = Number(parseMul());
        l = r === 0 ? 0 : Math.trunc(Number(l)) % Math.trunc(r);
      }
      return l;
    };

    const parseMul = (): string | number => {
      let l = parsePow();
      while (peek()?.t === 'op' && (peek()!.v === '*' || peek()!.v === '/' || peek()!.v === '\\')) {
        const op = next().v;
        const r = Number(parsePow());
        if (op === '*') l = Number(l) * r;
        else if (op === '\\') l = r === 0 ? 0 : Math.trunc(Number(l) / r);
        else l = r === 0 ? 0 : Number(l) / r;
      }
      return l;
    };

    const parsePow = (): string | number => {
      let l = parseUnary();
      while (peek()?.t === 'op' && peek()!.v === '^') {
        next();
        const r = Number(parseUnary());
        l = Math.pow(Number(l), r);
      }
      return l;
    };

    const parseUnary = (): string | number => {
      if (peek()?.t === 'op' && (peek()!.v === '-' || peek()!.v === '+')) {
        const op = next().v;
        const v = Number(parseUnary());
        return op === '-' ? -v : v;
      }
      return parsePrimary();
    };

    const parsePrimary = (): string | number => {
      const tok = peek();
      if (!tok) return 0;
      if (tok.t === 'num' || tok.t === 'str') {
        next();
        return tok.v;
      }
      if (tok.t === 'p' && tok.v === '(') {
        next();
        const v = parseOr();
        if (peek()?.t === 'p' && peek()!.v === ')') next();
        return v;
      }
      if (tok.t === 'id') {
        const name = String(next().v);
        if (peek()?.t === 'p' && peek()!.v === '(') {
          next();
          const args: (string | number)[] = [];
          if (!(peek()?.t === 'p' && peek()!.v === ')')) {
            args.push(parseOr());
            while (peek()?.t === 'p' && peek()!.v === ',') {
              next();
              args.push(parseOr());
            }
          }
          if (peek()?.t === 'p' && peek()!.v === ')') next();

          // Check array lookup first
          const arr = arrays.get(name);
          if (arr) {
            const idx0 = Math.max(0, Math.trunc(Number(args[0] || 0)));
            const idx1 = args.length > 1 ? Math.max(0, Math.trunc(Number(args[1] || 0))) : 0;
            const flat = args.length > 1 ? idx0 * (arr.dims[1] + 1) + idx1 : idx0;
            return arr.values[flat] ?? (name.endsWith('$') ? '' : 0);
          }

          // Check user-defined FUNCTION
          const fn = subs.get(name);
          if (fn && fn.isFunc) {
            return runSub(fn, args);
          }

          // Built-in functions
          const a0 = args[0] ?? 0;
          const a1 = args[1] ?? 0;
          const a2 = args[2] ?? 1;
          switch (name) {
            case 'INT':
              return Math.floor(Number(a0));
            case 'CINT':
              return Math.round(Number(a0));
            case 'ABS':
              return Math.abs(Number(a0));
            case 'SQR':
              return Math.sqrt(Math.max(0, Number(a0)));
            case 'SIN':
              return Math.sin(Number(a0));
            case 'COS':
              return Math.cos(Number(a0));
            case 'TAN':
              return Math.tan(Number(a0));
            case 'LOG':
              return Math.log(Number(a0));
            case 'EXP':
              return Math.exp(Number(a0));
            case 'SGN':
              return Math.sign(Number(a0));
            case 'LEN':
              return String(a0).length;
            case 'UCASE$':
              return String(a0).toUpperCase();
            case 'LCASE$':
              return String(a0).toLowerCase();
            case 'LTRIM$':
              return String(a0).trimStart();
            case 'RTRIM$':
              return String(a0).trimEnd();
            case 'LEFT$':
              return String(a0).slice(0, Math.max(0, Number(a1)));
            case 'RIGHT$':
              return Number(a1) <= 0 ? '' : String(a0).slice(-Number(a1));
            case 'MID$':
              return String(a0).slice(
                Math.max(0, Number(a1) - 1),
                args.length >= 3 ? Math.max(0, Number(a1) - 1) + Math.max(0, Number(a2)) : undefined
              );
            case 'VAL': {
              const n = parseFloat(String(a0));
              return Number.isFinite(n) ? n : 0;
            }
            case 'STR$':
              return Number(a0) >= 0 ? ` ${a0}` : String(a0);
            case 'ASC':
              return String(a0).charCodeAt(0) || 0;
            case 'CHR$':
              return String.fromCharCode(Number(a0));
            case 'RND':
              return rng();
            case 'INSTR': {
              const hay = args.length >= 3 ? String(a1) : String(a0);
              const needle = args.length >= 3 ? String(args[2]) : String(a1);
              const startIdx = args.length >= 3 ? Math.max(0, Number(a0) - 1) : 0;
              const found = hay.indexOf(needle, startIdx);
              return found >= 0 ? found + 1 : 0;
            }
            case 'EOF': {
              const ch = Math.abs(Number(a0));
              const chan = openChannels.get(ch);
              return !chan || chan.pos >= chan.lines.length ? -1 : 0;
            }
            default:
              return 0;
          }
        }
        if (name === 'RND') return rng();
        if (locals.has(name)) return locals.get(name)!;
        if (globals.has(name)) return globals.get(name)!;
        return name.endsWith('$') ? '' : 0;
      }
      next();
      return 0;
    };

    return parseOr();
  };

  const assignVar = (targetRaw: string, val: string | number, locals: Map<string, string | number>) => {
    const arrMatch = targetRaw.trim().match(/^([A-Za-z_]\w*\$?)\s*\(([^)]+)\)$/);
    if (arrMatch) {
      const name = arrMatch[1].toUpperCase();
      const idxArgs = splitArgs(arrMatch[2]).map((a) => Math.max(0, Math.trunc(Number(evalExpr(a, locals)))));
      let arr = arrays.get(name);
      if (!arr) {
        const d0 = Math.max(10, idxArgs[0] + 1);
        const d1 = idxArgs.length > 1 ? Math.max(10, idxArgs[1] + 1) : 0;
        arr = { dims: idxArgs.length > 1 ? [d0, d1] : [d0], values: [] };
        arrays.set(name, arr);
      }
      const flat = idxArgs.length > 1 ? idxArgs[0] * (arr.dims[1] + 1) + idxArgs[1] : idxArgs[0];
      arr.values[flat] = val;
      return;
    }
    const name = targetRaw.trim().toUpperCase();
    if (locals.has(name)) locals.set(name, val);
    else globals.set(name, val);
  };

  const runSub = (sub: SubDef, argVals: (string | number)[]): string | number => {
    const locals = new Map<string, string | number>();
    sub.params.forEach((p, i) => locals.set(p, argVals[i] ?? (p.endsWith('$') ? '' : 0)));
    if (sub.isFunc) locals.set(sub.name, sub.name.endsWith('$') ? '' : 0);
    try {
      executeBlock(sub.body, locals);
    } catch (sig) {
      if (sig === 'EXIT_PROC') {
        // return normally
      } else {
        throw sig;
      }
    }
    return locals.get(sub.name) ?? 0;
  };

  const findMatchingEndIf = (lines: string[], startIdx: number): number => {
    let depth = 0;
    for (let i = startIdx; i < lines.length; i++) {
      const l = lines[i].trim();
      if (/^IF\b.+\bTHEN\s*$/i.test(l)) depth++;
      else if (/^END\s+IF\b/i.test(l)) {
        depth--;
        if (depth === 0) return i;
      }
    }
    return lines.length - 1;
  };

  const executeStatement = (stmt: string, locals: Map<string, string | number>) => {
    checkBudget();
    const s = stmt.trim();
    if (!s || /^CLS$/i.test(s)) return;
    if (/^END$/i.test(s) || /^SYSTEM$/i.test(s)) throw 'END_PROGRAM';
    if (/^EXIT\s+(SUB|FUNCTION)$/i.test(s)) throw 'EXIT_PROC';
    if (/^EXIT\s+FOR$/i.test(s)) throw 'EXIT_FOR';
    if (/^EXIT\s+DO$/i.test(s)) throw 'EXIT_DO';

    // DIM
    const dimM = s.match(/^DIM\s+(?:SHARED\s+)?(.+)$/i);
    if (dimM) {
      splitArgs(dimM[1]).forEach((item) => {
        const m = item.trim().match(/^([A-Za-z_]\w*\$?)(?:\s*\(([^)]+)\))?/i);
        if (m) {
          const name = m[1].toUpperCase();
          if (m[2]) {
            const dims = splitArgs(m[2]).map((d) => Math.max(1, Math.trunc(Number(evalExpr(d, locals)))));
            arrays.set(name, { dims, values: [] });
          } else {
            globals.set(name, name.endsWith('$') ? '' : 0);
          }
        }
      });
      return;
    }

    // OPEN
    const openM = s.match(/^OPEN\s+(.+?)\s+FOR\s+(INPUT|OUTPUT|APPEND)\s+AS\s+#(\d+)/i);
    if (openM) {
      const fname = String(evalExpr(openM[1], locals)).trim() || 'data.txt';
      const mode = openM[2].toUpperCase() as 'INPUT' | 'OUTPUT' | 'APPEND';
      const ch = Number(openM[3]);
      const existing = filesMap.get(fname);
      if (mode === 'OUTPUT') {
        filesMap.set(fname, {
          id: existing?.id || `wf-${Date.now()}-${fname}`,
          name: fname,
          content: '',
          origin: 'program',
          updatedAt: new Date().toISOString(),
        });
        touchedFiles.add(fname);
        openChannels.set(ch, { fileName: fname, mode, lines: [], pos: 0 });
      } else {
        const content = existing?.content || '';
        openChannels.set(ch, {
          fileName: fname,
          mode,
          lines: content ? content.replace(/\r\n/g, '\n').split('\n') : [],
          pos: 0,
        });
      }
      return;
    }

    // CLOSE
    const closeM = s.match(/^CLOSE(?:\s+#?(\d+))?/i);
    if (closeM) {
      if (closeM[1]) openChannels.delete(Number(closeM[1]));
      else openChannels.clear();
      return;
    }

    // PRINT #ch, ...
    const printFileM = s.match(/^PRINT\s+#(\d+)\s*,\s*(.*)$/i);
    if (printFileM) {
      const ch = Number(printFileM[1]);
      const chan = openChannels.get(ch);
      if (chan) {
        const val = printFileM[2]
          .split(/[;,]/)
          .map((seg) => (seg.trim() ? String(evalExpr(seg, locals)) : ''))
          .join(' ');
        const existing = filesMap.get(chan.fileName);
        const nextContent = existing?.content ? `${existing.content}\n${val}` : val;
        filesMap.set(chan.fileName, {
          id: existing?.id || `wf-${Date.now()}-${chan.fileName}`,
          name: chan.fileName,
          content: nextContent,
          origin: 'program',
          updatedAt: new Date().toISOString(),
        });
        touchedFiles.add(chan.fileName);
      }
      return;
    }

    // LINE INPUT #ch, var OR INPUT #ch, var
    const inputFileM = s.match(/^(LINE\s+)?INPUT\s+#(\d+)\s*,\s*([A-Za-z_]\w*\$?(?:\([^)]+\))?)/i);
    if (inputFileM) {
      const ch = Number(inputFileM[2]);
      const chan = openChannels.get(ch);
      const line = chan && chan.pos < chan.lines.length ? chan.lines[chan.pos++] : '';
      const target = inputFileM[3];
      assignVar(target, target.endsWith('$') ? line : Number(line) || 0, locals);
      return;
    }

    // PRINT ...
    const printM = s.match(/^PRINT(?:\s+(.*))?$/i);
    if (printM) {
      const body = (printM[1] || '').trim();
      if (!body) {
        appendSeg('stdout', '\n');
        return;
      }
      const trailingNoNewline = body.endsWith(';') || body.endsWith(',');
      let out = '';
      let cur = '';
      let depth = 0;
      let inStr = false;
      const pushSeg = (sep?: string) => {
        if (cur.trim()) {
          const val = evalExpr(cur, locals);
          out += typeof val === 'number' ? (val >= 0 ? ` ${val} ` : `${val} `) : String(val);
        }
        if (sep === ',') out += '\t';
        cur = '';
      };
      for (let i = 0; i < body.length; i++) {
        const c = body[i];
        if (c === '"') inStr = !inStr;
        if (!inStr) {
          if (c === '(') depth++;
          else if (c === ')') depth = Math.max(0, depth - 1);
          else if ((c === ';' || c === ',') && depth === 0) {
            pushSeg(c);
            continue;
          }
        }
        cur += c;
      }
      pushSeg();
      if (!trailingNoNewline) out += '\n';
      appendSeg('stdout', out);
      return;
    }

    // INPUT / LINE INPUT
    const inputM = s.match(/^(LINE\s+)?INPUT\s+(?:"([^"]*)"\s*([;,])\s*)?(.+)$/i);
    if (inputM) {
      const isLine = Boolean(inputM[1]);
      const promptStr = inputM[2] ?? '';
      const sep = inputM[3] || ';';
      const promptOut = promptStr ? (sep === ';' ? `${promptStr}? ` : promptStr) : '? ';
      appendSeg('prompt', promptOut);

      if (stdinPos >= stdinLines.length) {
        if (opts.pauseOnEof) {
          throw new PauseEofSignal(promptOut.trim() || 'Enter input value:');
        }
      }
      const line = stdinPos < stdinLines.length ? stdinLines[stdinPos++] : '';
      appendSeg('stdin', `${line}\n`);

      const vars = splitArgs(inputM[4]);
      if (isLine || vars.length === 1) {
        const vName = vars[0].trim();
        const isStr = vName.endsWith('$');
        assignVar(vName, isStr ? line : Number(line) || 0, locals);
      } else {
        const parts = line.split(',');
        vars.forEach((v, idx) => {
          const vName = v.trim();
          const rawVal = (parts[idx] ?? '').trim();
          assignVar(vName, vName.endsWith('$') ? rawVal : Number(rawVal) || 0, locals);
        });
      }
      return;
    }

    // READ
    const readM = s.match(/^READ\s+(.+)$/i);
    if (readM) {
      splitArgs(readM[1]).forEach((v) => {
        const item = dataCursor < dataPool.length ? dataPool[dataCursor++] : 0;
        assignVar(v, item, locals);
      });
      return;
    }

    // CALL Sub
    const callM = s.match(/^CALL\s+([A-Za-z_]\w*)(?:\s*\(([^)]*)\))?/i);
    if (callM) {
      const sub = subs.get(callM[1].toUpperCase());
      if (sub) {
        const args = callM[2] ? splitArgs(callM[2]).map((a) => evalExpr(a, locals)) : [];
        runSub(sub, args);
      }
      return;
    }

    // Single-line IF condition THEN statement [ELSE statement]
    const inlineIfM = s.match(/^IF\s+(.+?)\s+THEN\s+(.+)$/i);
    if (inlineIfM && inlineIfM[2].trim()) {
      const cond = evalExpr(inlineIfM[1], locals);
      // Split inline THEN ... ELSE ... outside quotes
      let inStr = false;
      let elseIdx = -1;
      const bodyStr = inlineIfM[2];
      for (let i = 0; i < bodyStr.length; i++) {
        if (bodyStr[i] === '"') inStr = !inStr;
        if (!inStr && /^\s+ELSE\s+/i.test(bodyStr.slice(i))) {
          elseIdx = i;
          break;
        }
      }
      const thenBranch = elseIdx >= 0 ? bodyStr.slice(0, elseIdx).trim() : bodyStr.trim();
      const elseBranch = elseIdx >= 0 ? bodyStr.slice(elseIdx).replace(/^\s+ELSE\s+/i, '').trim() : '';
      const chosen = Number(cond) !== 0 ? thenBranch : elseBranch;
      if (chosen) {
        chosen.split(':').forEach((part) => {
          if (part.trim()) executeStatement(part.trim(), locals);
        });
      }
      return;
    }

    // Assignment (LET x = ... OR x = ...)
    const assignM = s.match(/^(?:LET\s+)?([A-Za-z_]\w*\$?(?:\([^)]+\))?)\s*=\s*(.+)$/i);
    if (assignM) {
      const val = evalExpr(assignM[2], locals);
      assignVar(assignM[1], val, locals);
      return;
    }

    // Bare SUB call without CALL keyword
    const bareSubM = s.match(/^([A-Za-z_]\w*)(?:\s+(.*))?$/);
    if (bareSubM && subs.has(bareSubM[1].toUpperCase())) {
      const sub = subs.get(bareSubM[1].toUpperCase())!;
      const args = bareSubM[2] ? splitArgs(bareSubM[2]).map((a) => evalExpr(a, locals)) : [];
      runSub(sub, args);
    }
  };

  const executeBlock = (lines: string[], locals: Map<string, string | number>) => {
    for (let i = 0; i < lines.length; i++) {
      checkBudget();
      const line = lines[i].trim();
      if (!line) continue;

      // Multi-line IF ... THEN
      const blockIfM = line.match(/^IF\s+(.+?)\s+THEN\s*$/i);
      if (blockIfM) {
        const endIdx = findMatchingEndIf(lines, i);
        const branches: { cond: string | null; body: string[] }[] = [];
        let curCond: string | null = blockIfM[1];
        let curBody: string[] = [];
        let depth = 0;
        for (let k = i + 1; k < endIdx; k++) {
          const inner = lines[k].trim();
          if (/^IF\b.+\bTHEN\s*$/i.test(inner)) {
            depth++;
            curBody.push(inner);
          } else if (/^END\s+IF\b/i.test(inner)) {
            depth--;
            curBody.push(inner);
          } else if (depth === 0 && /^ELSEIF\s+(.+?)\s+THEN\s*$/i.test(inner)) {
            branches.push({ cond: curCond, body: curBody });
            curCond = inner.match(/^ELSEIF\s+(.+?)\s+THEN\s*$/i)![1];
            curBody = [];
          } else if (depth === 0 && /^ELSE\s*$/i.test(inner)) {
            branches.push({ cond: curCond, body: curBody });
            curCond = null;
            curBody = [];
          } else {
            curBody.push(inner);
          }
        }
        branches.push({ cond: curCond, body: curBody });
        for (const br of branches) {
          if (br.cond === null || Number(evalExpr(br.cond, locals)) !== 0) {
            executeBlock(br.body, locals);
            break;
          }
        }
        i = endIdx;
        continue;
      }

      // SELECT CASE
      const selM = line.match(/^SELECT\s+CASE\s+(.+)$/i);
      if (selM) {
        const testVal = evalExpr(selM[1], locals);
        let depth = 1;
        let endIdx = lines.length - 1;
        for (let k = i + 1; k < lines.length; k++) {
          if (/^SELECT\s+CASE\b/i.test(lines[k])) depth++;
          else if (/^END\s+SELECT\b/i.test(lines[k])) {
            depth--;
            if (depth === 0) {
              endIdx = k;
              break;
            }
          }
        }
        let k = i + 1;
        let matched = false;
        while (k < endIdx) {
          const l = lines[k].trim();
          const caseM = l.match(/^CASE\s+(.+)$/i);
          if (caseM) {
            const caseExpr = caseM[1].trim();
            const isElse = /^ELSE$/i.test(caseExpr);
            const caseBody: string[] = [];
            k++;
            let innerDepth = 0;
            while (k < endIdx) {
              if (/^SELECT\s+CASE\b/i.test(lines[k])) innerDepth++;
              else if (/^END\s+SELECT\b/i.test(lines[k])) innerDepth--;
              else if (innerDepth === 0 && /^CASE\b/i.test(lines[k])) break;
              caseBody.push(lines[k]);
              k++;
            }
            if (!matched && (isElse || caseExpr.split(',').some((c) => evalExpr(c, locals) === testVal))) {
              matched = true;
              executeBlock(caseBody, locals);
            }
            continue;
          }
          k++;
        }
        i = endIdx;
        continue;
      }

      // FOR var = start TO end [STEP step]
      const forM = line.match(/^FOR\s+([A-Za-z_]\w*)\s*=\s*(.+?)\s+TO\s+(.+?)(?:\s+STEP\s+(.+))?$/i);
      if (forM) {
        const varName = forM[1].toUpperCase();
        const startV = Number(evalExpr(forM[2], locals));
        const endV = Number(evalExpr(forM[3], locals));
        const stepV = forM[4] ? Number(evalExpr(forM[4], locals)) : 1;
        let depth = 1;
        let nextIdx = lines.length - 1;
        for (let k = i + 1; k < lines.length; k++) {
          if (/^FOR\b/i.test(lines[k])) depth++;
          else if (/^NEXT\b/i.test(lines[k])) {
            depth--;
            if (depth === 0) {
              nextIdx = k;
              break;
            }
          }
        }
        const loopBody = lines.slice(i + 1, nextIdx);
        assignVar(varName, startV, locals);
        try {
          while (true) {
            checkBudget();
            const cur = Number(evalExpr(varName, locals));
            if (stepV >= 0 ? cur > endV : cur < endV) break;
            executeBlock(loopBody, locals);
            assignVar(varName, Number(evalExpr(varName, locals)) + stepV, locals);
          }
        } catch (sig) {
          if (sig !== 'EXIT_FOR') throw sig;
        }
        i = nextIdx;
        continue;
      }

      // WHILE ... WEND
      const whileM = line.match(/^WHILE\s+(.+)$/i);
      if (whileM) {
        let depth = 1;
        let wendIdx = lines.length - 1;
        for (let k = i + 1; k < lines.length; k++) {
          if (/^WHILE\b/i.test(lines[k])) depth++;
          else if (/^WEND\b/i.test(lines[k])) {
            depth--;
            if (depth === 0) {
              wendIdx = k;
              break;
            }
          }
        }
        const loopBody = lines.slice(i + 1, wendIdx);
        while (Number(evalExpr(whileM[1], locals)) !== 0) {
          checkBudget();
          executeBlock(loopBody, locals);
        }
        i = wendIdx;
        continue;
      }

      // DO ... LOOP
      const doM = line.match(/^DO(?:\s+(WHILE|UNTIL)\s+(.+))?$/i);
      if (doM) {
        let depth = 1;
        let loopIdx = lines.length - 1;
        for (let k = i + 1; k < lines.length; k++) {
          if (/^DO\b/i.test(lines[k])) depth++;
          else if (/^LOOP\b/i.test(lines[k])) {
            depth--;
            if (depth === 0) {
              loopIdx = k;
              break;
            }
          }
        }
        const loopLine = lines[loopIdx] || 'LOOP';
        const postM = loopLine.match(/^LOOP(?:\s+(WHILE|UNTIL)\s+(.+))?$/i);
        const loopBody = lines.slice(i + 1, loopIdx);
        try {
          while (true) {
            checkBudget();
            if (doM[1] && doM[2]) {
              const c = Number(evalExpr(doM[2], locals)) !== 0;
              if (doM[1].toUpperCase() === 'WHILE' ? !c : c) break;
            }
            executeBlock(loopBody, locals);
            if (postM && postM[1] && postM[2]) {
              const c = Number(evalExpr(postM[2], locals)) !== 0;
              if (postM[1].toUpperCase() === 'WHILE' ? !c : c) break;
            }
          }
        } catch (sig) {
          if (sig !== 'EXIT_DO') throw sig;
        }
        i = loopIdx;
        continue;
      }

      executeStatement(line, locals);
    }
  };

  let awaitingInput = false;
  let inputHint = '';
  let exitCode = 0;

  try {
    executeBlock(mainLines, new Map());
  } catch (err) {
    if (err instanceof PauseEofSignal) {
      awaitingInput = true;
      inputHint = err.hint;
    } else if (err === 'END_PROGRAM') {
      exitCode = 0;
    } else {
      exitCode = 1;
      const msg = err instanceof Error ? err.message : String(err);
      appendSeg('stderr', `QB64 Runtime Error: ${msg}\n`);
    }
  }

  return {
    record: {
      format: opts.format || 'qb64',
      stdout: stdoutAll,
      stderr: stderrAll,
      segments,
      stdin: opts.stdin,
      exitCode,
      durationMs: Math.max(1, Math.round(performance.now() - started)),
      executedAt: new Date().toISOString(),
      engineLabel: 'QB64 Browser Interpreter',
      entryClassName: opts.entryName,
      awaitingInput,
      inputHint: awaitingInput ? inputHint : undefined,
      touchedFiles: Array.from(touchedFiles),
    },
    updatedFiles: Array.from(filesMap.values()),
  };
}
