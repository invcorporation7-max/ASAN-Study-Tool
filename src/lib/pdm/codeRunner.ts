import { apiFetch, getPasswordSessionToken } from '../api';
import { auth } from '../firebase';
import { runJavaInterpreter } from './javaInterpreter';
import { runQBasicInterpreter } from './qbasicInterpreter';
import type {
  ExecutedOutputRecord,
  ExecutedTranscriptSegment,
  IdeOutputFormat,
  ProgrammingLanguage,
  WorkspaceDataFile,
} from '../../types/pdm';

class PauseEofSignal extends Error {
  hint: string;
  constructor(hint: string) {
    super('AWAITING_INPUT');
    this.hint = hint;
  }
}

// Safe client-side Python fallback interpreter when remote Python3 runner is offline/unauthenticated
export function runPythonFallbackInterpreter(opts: {
  code: string;
  entryName: string;
  stdin: string;
  pauseOnEof: boolean;
  workspaceFiles: WorkspaceDataFile[];
  format?: IdeOutputFormat;
  interactiveCommands?: string[];
}): { record: ExecutedOutputRecord; updatedFiles: WorkspaceDataFile[] } {
  const started = performance.now();
  const stdinLines = opts.stdin === '' ? [] : opts.stdin.replace(/\r\n/g, '\n').split('\n');
  let stdinPos = 0;
  const segments: ExecutedTranscriptSegment[] = [];
  let stdoutAll = '';
  let stderrAll = '';

  const filesMap = new Map<string, WorkspaceDataFile>();
  opts.workspaceFiles.forEach((f) => filesMap.set(f.name, { ...f }));
  const touchedFiles = new Set<string>();

  const appendSeg = (kind: ExecutedTranscriptSegment['kind'], text: string) => {
    if (!text) return;
    segments.push({ kind, text });
    if (kind === 'stdout' || kind === 'prompt') stdoutAll += text;
    if (kind === 'stderr') stderrAll += text;
  };

  type PyScope = Record<string, any>;
  interface PyFunc {
    params: string[];
    body: { indent: number; text: string }[];
  }
  const funcs = new Map<string, PyFunc>();
  const globalScope: PyScope = {};

  class PyReturn {
    val: any;
    constructor(val: any) {
      this.val = val;
    }
  }
  class PyBreak {}
  class PyContinue {}

  const rawLines = opts.code.replace(/\r\n/g, '\n').split('\n');
  const parsedLines: { indent: number; text: string }[] = [];
  for (const raw of rawLines) {
    let inStr: string | null = null;
    let cut = raw.length;
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i];
      if (inStr) {
        if (c === '\\') {
          i++;
          continue;
        }
        if (c === inStr) inStr = null;
      } else {
        if (c === '"' || c === "'") inStr = c;
        else if (c === '#') {
          cut = i;
          break;
        }
      }
    }
    const clean = raw.slice(0, cut);
    if (!clean.trim()) continue;
    const indent = clean.search(/\S/);
    parsedLines.push({ indent, text: clean.trim() });
  }

  const getVar = (scopes: PyScope[], name: string) => {
    for (let i = scopes.length - 1; i >= 0; i--) {
      if (Object.prototype.hasOwnProperty.call(scopes[i], name)) return scopes[i][name];
    }
    return undefined;
  };
  const setVar = (scopes: PyScope[], name: string, val: any) => {
    scopes[scopes.length - 1][name] = val;
  };

  const splitArgs = (raw: string): string[] => {
    const out: string[] = [];
    let dParen = 0;
    let dBrack = 0;
    let inStr: string | null = null;
    let start = 0;
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i];
      if (inStr) {
        if (c === '\\') {
          i++;
          continue;
        }
        if (c === inStr) inStr = null;
        continue;
      }
      if (c === '"' || c === "'") inStr = c;
      else if (c === '(') dParen++;
      else if (c === ')') dParen--;
      else if (c === '[') dBrack++;
      else if (c === ']') dBrack--;
      else if (c === ',' && dParen === 0 && dBrack === 0) {
        out.push(raw.slice(start, i).trim());
        start = i + 1;
      }
    }
    const tail = raw.slice(start).trim();
    if (tail) out.push(tail);
    return out;
  };

  const evalPyExpr = (expr: string, scopes: PyScope[]): any => {
    const s = expr.trim();
    if (!s) return undefined;
    if (s === 'True') return true;
    if (s === 'False') return false;
    if (s === 'None') return null;

    if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
      return s.slice(1, -1).replace(/\\n/g, '\n').replace(/\\t/g, '\t');
    }
    if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
    const evalComprehension = (rawInner: string, activeScopes: PyScope[]): any[] | null => {
      const m = rawInner.match(/^([\s\S]+?)\s+for\s+([A-Za-z_]\w*)\s+in\s+([\s\S]+)$/);
      if (!m) return null;
      const itemExpr = m[1].trim();
      const varName = m[2].trim();
      let iterPart = m[3].trim();
      let condExpr: string | null = null;
      const ifSplit = iterPart.match(/^([\s\S]+?)\s+if\s+([\s\S]+)$/);
      if (ifSplit) {
        iterPart = ifSplit[1].trim();
        condExpr = ifSplit[2].trim();
      }
      const iter = evalPyExpr(iterPart, activeScopes);
      if (!iter || typeof iter[Symbol.iterator] !== 'function') return [];
      const res: any[] = [];
      for (const el of iter) {
        const nextScopes = [...activeScopes, { [varName]: el }];
        if (!condExpr || evalPyExpr(condExpr, nextScopes)) {
          res.push(evalPyExpr(itemExpr, nextScopes));
        }
      }
      return res;
    };

    if (s.startsWith('[') && s.endsWith(']')) {
      const inner = s.slice(1, -1).trim();
      if (!inner) return [];
      const comp = evalComprehension(inner, scopes);
      if (comp !== null) return comp;
      return splitArgs(inner).map((a) => evalPyExpr(a, scopes));
    }

    // Logical or / and / not
    const splitTopOp = (ops: string[]): { idx: number; op: string } | null => {
      let dP = 0;
      let dB = 0;
      let inStr: string | null = null;
      for (let i = s.length - 1; i >= 0; i--) {
        const c = s[i];
        if (inStr) {
          if (c === inStr && s[i - 1] !== '\\') inStr = null;
          continue;
        }
        if (c === '"' || c === "'") {
          inStr = c;
          continue;
        }
        if (c === ')') dP++;
        else if (c === '(') dP--;
        else if (c === ']') dB++;
        else if (c === '[') dB--;
        if (dP !== 0 || dB !== 0) continue;
        for (const op of ops) {
          if (s.slice(i - op.length + 1, i + 1) === op) {
            if (/^[a-z]+$/.test(op.trim())) {
              const before = s[i - op.length] || ' ';
              const after = s[i + 1] || ' ';
              if (/\s/.test(before) && /\s/.test(after)) return { idx: i - op.length + 1, op };
            } else {
              return { idx: i - op.length + 1, op };
            }
          }
        }
      }
      return null;
    };

    const orHit = splitTopOp([' or ']);
    if (orHit) {
      return Boolean(evalPyExpr(s.slice(0, orHit.idx), scopes)) || Boolean(evalPyExpr(s.slice(orHit.idx + orHit.op.length), scopes));
    }
    const andHit = splitTopOp([' and ']);
    if (andHit) {
      return Boolean(evalPyExpr(s.slice(0, andHit.idx), scopes)) && Boolean(evalPyExpr(s.slice(andHit.idx + andHit.op.length), scopes));
    }
    if (s.startsWith('not ')) return !evalPyExpr(s.slice(4), scopes);

    const cmpHit = splitTopOp(['==', '!=', '<=', '>=', '<', '>']);
    if (cmpHit) {
      const l = evalPyExpr(s.slice(0, cmpHit.idx), scopes);
      const r = evalPyExpr(s.slice(cmpHit.idx + cmpHit.op.length), scopes);
      switch (cmpHit.op) {
        case '==': return l === r;
        case '!=': return l !== r;
        case '<=': return l <= r;
        case '>=': return l >= r;
        case '<': return l < r;
        case '>': return l > r;
      }
    }

    const addHit = splitTopOp(['+', '-']);
    if (addHit && addHit.idx > 0) {
      const prevChar = s[addHit.idx - 1];
      if (!/[+\-*/%=(,<>\s]/.test(prevChar) || prevChar === ' ') {
        const l = evalPyExpr(s.slice(0, addHit.idx), scopes);
        const r = evalPyExpr(s.slice(addHit.idx + 1), scopes);
        if (addHit.op === '+') return Array.isArray(l) && Array.isArray(r) ? [...l, ...r] : typeof l === 'string' ? l + String(r) : Number(l) + Number(r);
        return Number(l) - Number(r);
      }
    }

    const mulHit = splitTopOp(['//', '*', '/', '%']);
    if (mulHit) {
      const l = evalPyExpr(s.slice(0, mulHit.idx), scopes);
      const r = evalPyExpr(s.slice(mulHit.idx + mulHit.op.length), scopes);
      if (mulHit.op === '//') return Math.floor(Number(l) / Number(r));
      if (mulHit.op === '*') return typeof l === 'string' ? l.repeat(Math.max(0, Number(r))) : Number(l) * Number(r);
      if (mulHit.op === '/') return Number(l) / Number(r);
      return Number(l) % Number(r);
    }

    if (s.startsWith('(') && s.endsWith(')')) return evalPyExpr(s.slice(1, -1), scopes);

    // Slice / index e.g. s[::-1]
    const sliceMatch = s.match(/^([A-Za-z_]\w*)\[([^\]]*)\]$/);
    if (sliceMatch) {
      const target = getVar(scopes, sliceMatch[1]);
      const spec = sliceMatch[2].trim();
      if (spec.includes(':')) {
        const [a, b, step] = spec.split(':').map((x) => x.trim());
        if (a === '' && b === '' && step === '-1') {
          return typeof target === 'string' ? target.split('').reverse().join('') : Array.isArray(target) ? [...target].reverse() : target;
        }
        const start = a ? Number(evalPyExpr(a, scopes)) : 0;
        const end = b ? Number(evalPyExpr(b, scopes)) : target?.length;
        return target?.slice?.(start, end);
      }
      return target?.[Number(evalPyExpr(spec, scopes))];
    }

    // Function calls
    const callMatch = s.match(/^([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?)\(([\s\S]*)\)$/);
    if (callMatch) {
      const fnName = callMatch[1];
      const rawArgList = callMatch[2].trim();
      const compArg =
        rawArgList && ['sum', 'max', 'min', 'list', 'len'].includes(fnName)
          ? evalComprehension(rawArgList, scopes)
          : null;
      const args = compArg !== null
        ? [compArg]
        : rawArgList
          ? splitArgs(callMatch[2]).map((a) => evalPyExpr(a, scopes))
          : [];
      if (fnName === 'input') {
        const prompt = args[0] !== undefined ? String(args[0]) : '';
        if (prompt) appendSeg('prompt', prompt);
        if (stdinPos >= stdinLines.length) {
          if (opts.pauseOnEof) throw new PauseEofSignal(prompt || 'input');
          return '';
        }
        const val = stdinLines[stdinPos++];
        appendSeg('stdin', `${val}\n`);
        return val;
      }
      if (fnName === 'int') return parseInt(String(args[0] ?? '0'), 10) || 0;
      if (fnName === 'float') return parseFloat(String(args[0] ?? '0')) || 0;
      if (fnName === 'str') return String(args[0] ?? '');
      if (fnName === 'bool') return Boolean(args[0]);
      if (fnName === 'list') return Array.isArray(args[0]) ? [...args[0]] : args[0] && typeof args[0][Symbol.iterator] === 'function' ? [...args[0]] : [];
      if (fnName === 'len') return args[0]?.length ?? 0;
      if (fnName === 'abs') return Math.abs(Number(args[0]));
      if (fnName === 'max') return args.length === 1 && Array.isArray(args[0]) ? Math.max(...args[0]) : Math.max(...args.map(Number));
      if (fnName === 'min') return args.length === 1 && Array.isArray(args[0]) ? Math.min(...args[0]) : Math.min(...args.map(Number));
      if (fnName === 'sum') return Array.isArray(args[0]) ? args[0].reduce((a: number, b: number) => a + Number(b), 0) : 0;
      if (fnName === 'range') {
        const start = args.length >= 2 ? Number(args[0]) : 0;
        const stop = args.length === 1 ? Number(args[0]) : Number(args[1]);
        const step = args.length >= 3 ? Number(args[2]) : 1;
        const out: number[] = [];
        for (let k = start; step > 0 ? k < stop : k > stop; k += step) out.push(k);
        return out;
      }
      if (fnName === 'print') {
        appendSeg('stdout', `${args.map((v) => String(v)).join(' ')}\n`);
        return null;
      }
      if (funcs.has(fnName)) {
        const fn = funcs.get(fnName)!;
        const fnScope: PyScope = {};
        fn.params.forEach((p, idx) => (fnScope[p] = args[idx]));
        try {
          execPyBlock(fn.body, [globalScope, fnScope]);
          return null;
        } catch (sig) {
          if (sig instanceof PyReturn) return sig.val;
          throw sig;
        }
      }
    }

    if (/^[A-Za-z_]\w*$/.test(s)) return getVar(scopes, s);
    return undefined;
  };

  let ops = 0;
  const execPyBlock = (lines: { indent: number; text: string }[], scopes: PyScope[]) => {
    let i = 0;
    while (i < lines.length) {
      ops++;
      if (ops > 200000) throw new Error('Iteration limit reached');
      const { indent, text } = lines[i];

      const collectBody = (startIdx: number, parentIndent: number) => {
        const body: { indent: number; text: string }[] = [];
        let j = startIdx + 1;
        while (j < lines.length && lines[j].indent > parentIndent) {
          body.push(lines[j]);
          j++;
        }
        return { body, nextIdx: j };
      };

      if (text.startsWith('def ')) {
        const m = text.match(/^def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*:/);
        const { body, nextIdx } = collectBody(i, indent);
        if (m) {
          funcs.set(m[1], {
            params: m[2].split(',').map((p) => p.trim()).filter(Boolean),
            body,
          });
        }
        i = nextIdx;
        continue;
      }

      if (text.startsWith('if ')) {
        let j = i;
        let ran = false;
        while (j < lines.length && lines[j].indent === indent) {
          const t = lines[j].text;
          if (t.startsWith('if ') && j === i) {
            const cond = t.slice(3, -1);
            const { body, nextIdx } = collectBody(j, indent);
            if (!ran && evalPyExpr(cond, scopes)) {
              ran = true;
              execPyBlock(body, scopes);
            }
            j = nextIdx;
          } else if (t.startsWith('elif ')) {
            const cond = t.slice(5, -1);
            const { body, nextIdx } = collectBody(j, indent);
            if (!ran && evalPyExpr(cond, scopes)) {
              ran = true;
              execPyBlock(body, scopes);
            }
            j = nextIdx;
          } else if (t === 'else:') {
            const { body, nextIdx } = collectBody(j, indent);
            if (!ran) execPyBlock(body, scopes);
            j = nextIdx;
            break;
          } else {
            break;
          }
        }
        i = j;
        continue;
      }

      if (text.startsWith('while ')) {
        const cond = text.slice(6, -1);
        const { body, nextIdx } = collectBody(i, indent);
        while (evalPyExpr(cond, scopes)) {
          ops++;
          if (ops > 200000) throw new Error('While loop exceeded iteration safety limit');
          try {
            execPyBlock(body, scopes);
          } catch (sig) {
            if (sig instanceof PyBreak) break;
            if (sig instanceof PyContinue) continue;
            throw sig;
          }
        }
        i = nextIdx;
        continue;
      }

      if (text.startsWith('for ')) {
        const m = text.match(/^for\s+([A-Za-z_]\w*)\s+in\s+(.+):$/);
        const { body, nextIdx } = collectBody(i, indent);
        if (m) {
          const iter = evalPyExpr(m[2], scopes);
          if (iter && typeof iter[Symbol.iterator] === 'function') {
            for (const el of iter) {
              setVar(scopes, m[1], el);
              try {
                execPyBlock(body, scopes);
              } catch (sig) {
                if (sig instanceof PyBreak) break;
                if (sig instanceof PyContinue) continue;
                throw sig;
              }
            }
          }
        }
        i = nextIdx;
        continue;
      }

      if (text === 'break') throw new PyBreak();
      if (text === 'continue') throw new PyContinue();
      if (text.startsWith('return')) {
        const expr = text.slice(6).trim();
        throw new PyReturn(expr ? evalPyExpr(expr, scopes) : null);
      }

      const augMatch = text.match(/^([A-Za-z_]\w*)\s*(\+=|-=|\*=|\/=|%=)\s*(.+)$/);
      if (augMatch) {
        const prev = getVar(scopes, augMatch[1]) || 0;
        const rhs = evalPyExpr(augMatch[3], scopes);
        const op = augMatch[2];
        const nextVal =
          op === '+=' ? (typeof prev === 'string' ? prev + String(rhs) : Number(prev) + Number(rhs)) :
          op === '-=' ? Number(prev) - Number(rhs) :
          op === '*=' ? Number(prev) * Number(rhs) :
          op === '/=' ? Number(prev) / Number(rhs) :
          Number(prev) % Number(rhs);
        setVar(scopes, augMatch[1], nextVal);
        i++;
        continue;
      }

      const assignMatch = text.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
      if (assignMatch && !text.startsWith('==')) {
        setVar(scopes, assignMatch[1], evalPyExpr(assignMatch[2], scopes));
        i++;
        continue;
      }

      evalPyExpr(text, scopes);
      i++;
    }
  };

  let exitCode = 0;
  let awaitingInput = false;
  let inputHint: string | undefined;

  try {
    execPyBlock(parsedLines, [globalScope]);
    if (opts.interactiveCommands && opts.interactiveCommands.length > 0) {
      for (const cmd of opts.interactiveCommands) {
        appendSeg('prompt', '>>> ');
        appendSeg('stdin', `${cmd}\n`);
        const trimmedCmd = cmd.trim();
        if (!trimmedCmd) continue;
        const assignM = trimmedCmd.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
        if (assignM) {
          setVar([globalScope], assignM[1], evalPyExpr(assignM[2], [globalScope]));
        } else {
          const val = evalPyExpr(trimmedCmd, [globalScope]);
          if (val !== undefined && val !== null && !trimmedCmd.startsWith('print(')) {
            appendSeg('stdout', `${typeof val === 'string' ? `'${val}'` : String(val)}\n`);
          }
        }
      }
    }
  } catch (err) {
    if (err instanceof PauseEofSignal) {
      awaitingInput = true;
      inputHint = err.hint;
    } else {
      exitCode = 1;
      appendSeg('stderr', `${err instanceof Error ? err.message : String(err)}\n`);
    }
  }

  return {
    record: {
      format: opts.format || 'idle',
      stdout: stdoutAll,
      stderr: stderrAll,
      segments,
      stdin: opts.stdin,
      exitCode,
      durationMs: Math.round(performance.now() - started),
      executedAt: new Date().toISOString(),
      engineLabel: 'Built-in Python 3 Engine',
      entryClassName: opts.entryName,
      awaitingInput,
      inputHint,
      touchedFiles: touchedFiles.size > 0 ? Array.from(touchedFiles) : undefined,
      interactiveCommands: opts.interactiveCommands,
    },
    updatedFiles: Array.from(filesMap.values()),
  };
}

export async function executePdmProgram(params: {
  language: ProgrammingLanguage;
  sources: { name: string; code: string }[];
  entryClassName: string;
  stdin: string;
  pauseOnEof: boolean;
  seed?: number;
  workspaceFiles: WorkspaceDataFile[];
  format: IdeOutputFormat;
  interactiveCommands?: string[];
  pythonMode?: 'script' | 'interactive';
}): Promise<{ record: ExecutedOutputRecord; updatedFiles: WorkspaceDataFile[] }> {
  const seed = params.seed ?? 202612;

  if (params.language === 'qbasic') {
    return runQBasicInterpreter({
      code: params.sources.map((s) => s.code).join('\n'),
      entryName: params.entryClassName || 'Program',
      stdin: params.stdin,
      pauseOnEof: params.pauseOnEof,
      seed,
      workspaceFiles: params.workspaceFiles,
      format: params.format || 'qb64',
    });
  }

  const hasAuth = Boolean(getPasswordSessionToken() || auth?.currentUser);
  if (hasAuth && navigator.onLine !== false) {
    try {
      const data = await apiFetch<{
        available?: boolean;
        record?: ExecutedOutputRecord;
        updatedFiles?: { name: string; content: string }[];
      }>('/api/execute', {
        method: 'POST',
        body: JSON.stringify({
          language: params.language,
          sources: params.sources,
          entryClassName: params.entryClassName,
          stdin: params.stdin,
          pauseOnEof: params.pauseOnEof,
          format: params.format,
          pythonMode: params.pythonMode || (params.format === 'python-interactive' ? 'interactive' : 'script'),
          interactiveCommands: params.interactiveCommands || [],
          workspaceFiles: params.workspaceFiles.map((f) => ({ name: f.name, content: f.content })),
        }),
      });
      if (data.available !== false && data.record) {
        const existingByName = new Map(params.workspaceFiles.map((f) => [f.name, f]));
        const updatedFiles: WorkspaceDataFile[] = (data.updatedFiles || []).map((uf) => {
          const prev = existingByName.get(uf.name);
          return {
            id: prev?.id || `vfile-${Date.now()}-${uf.name}`,
            name: uf.name,
            content: uf.content,
            origin: prev && prev.content === uf.content ? prev.origin : 'program',
            updatedAt: new Date().toISOString(),
          };
        });
        return {
          record: {
            ...data.record,
            format: params.format,
            interactiveCommands: params.interactiveCommands,
          },
          updatedFiles: updatedFiles.length > 0 ? updatedFiles : params.workspaceFiles,
        };
      }
    } catch {
      // Seamless local fallback below
    }
  }

  if (params.language === 'java') {
    return runJavaInterpreter({
      sources: params.sources,
      entryClassName: params.entryClassName,
      stdin: params.stdin,
      pauseOnEof: params.pauseOnEof,
      seed,
      workspaceFiles: params.workspaceFiles,
      format: params.format,
    });
  }

  return runPythonFallbackInterpreter({
    code: params.sources.map((s) => s.code).join('\n'),
    entryName: params.entryClassName || 'main.py',
    stdin: params.stdin,
    pauseOnEof: params.pauseOnEof,
    workspaceFiles: params.workspaceFiles,
    format: params.format,
    interactiveCommands: params.interactiveCommands,
  });
}
