import type { ProgrammingLanguage, WorkspaceDataFile } from '../../types/pdm';

export interface IpoInputRecord {
  id: string;
  stepIndex: number;
  lineNo: number;
  methodName: string;
  varName: string;
  declaredType: string;
  rawToken: string;
  stdinLine: number;
  stdinCol: number;
  parsedValue: string;
  parsedType: string;
  status: 'matched' | 'type-mismatch' | 'missing-eof';
  reason?: string;
}

export interface VariableMutation {
  varName: string;
  declaredType: string;
  prevValue: string;
  nextValue: string;
  runtimeType: string;
  isTypeError: boolean;
  errorReason?: string;
}

export interface MethodJumpRecord {
  id: string;
  stepIndex: number;
  fromMethod: string;
  fromLine: number;
  toClass: string;
  toMethod: string;
  argsText: string;
  depth: number;
  returnLine: number | null;
  returnValue: string | null;
}

export interface OutputRecord {
  id: string;
  stepIndex: number;
  lineNo: number;
  methodName: string;
  text: string;
  inferredType: string;
  isErrorRelated: boolean;
}

export interface LogicalDiagnostic {
  id: string;
  severity: 'error' | 'warning';
  category: 'Input Mismatch' | 'Logical Error' | 'Type Verification' | 'Runtime Error' | 'Loop Safety';
  lineNo: number;
  methodName: string;
  message: string;
  hint: string;
}

export interface IpoTraceStep {
  stepIndex: number;
  lineNo: number;
  methodName: string;
  depth: number;
  stage: 'INPUT' | 'PROCESS' | 'OUTPUT' | 'JUMP' | 'ERROR';
  statement: string;
  mutations: VariableMutation[];
  varsSnapshot: Record<string, { value: string; declaredType: string; runtimeType: string }>;
  isOutputLine: boolean;
  outputText?: string;
  errorMessage?: string;
}

export interface IpoDryRunReport {
  language: ProgrammingLanguage;
  entryClassName: string;
  steps: IpoTraceStep[];
  inputs: IpoInputRecord[];
  methodJumps: MethodJumpRecord[];
  outputs: OutputRecord[];
  diagnostics: LogicalDiagnostic[];
  typeVerifications: {
    varName: string;
    declaredType: string;
    runtimeType: string;
    lastValue: string;
    lastLine: number;
    valid: boolean;
  }[];
  errorAssignments: {
    stepIndex: number;
    lineNo: number;
    methodName: string;
    varName: string;
    declaredType: string;
    assignedExpr: string;
    reason: string;
  }[];
  outputLineNumbers: number[];
  errorLineNumbers: number[];
  hasError: boolean;
  errorSummary: string;
  stepLimitReached: boolean;
}

interface SourceLine {
  lineNo: number;
  text: string;
  indent: number;
}

interface MethodSpan {
  className: string;
  methodName: string;
  params: { name: string; type: string }[];
  returnType: string;
  startLine: number;
  endLine: number;
}

interface RuntimeVar {
  value: unknown;
  declaredType: string;
}

function inferRuntimeType(val: unknown, lang: ProgrammingLanguage): string {
  if (val === null || val === undefined) return lang === 'python' ? 'None' : 'null';
  if (typeof val === 'boolean') return lang === 'python' ? 'bool' : 'boolean';
  if (typeof val === 'number') {
    if (Number.isNaN(val)) return 'NaN (Error)';
    if (!Number.isFinite(val)) return 'Infinity (Error)';
    return Number.isInteger(val) ? (lang === 'qbasic' ? 'INTEGER' : 'int') : 'double';
  }
  if (Array.isArray(val)) return lang === 'python' ? 'list' : 'array';
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if (typeof obj.__className === 'string') return obj.__className;
    return 'object';
  }
  if (typeof val === 'string') {
    if (lang === 'java' && val.length === 1) return 'char/String';
    return lang === 'python' ? 'str' : 'String';
  }
  return typeof val;
}

function formatVal(val: unknown): string {
  if (val === undefined) return '<uninit>';
  if (val === null) return 'null';
  if (typeof val === 'string') return JSON.stringify(val);
  if (Array.isArray(val)) return `[${val.map((v) => formatVal(v)).join(', ')}]`;
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if (typeof obj.__className === 'string') return `${obj.__className}@ref`;
    return JSON.stringify(val);
  }
  return String(val);
}

function isTypeCompatible(declaredType: string, val: unknown, lang: ProgrammingLanguage): { ok: boolean; reason?: string } {
  if (!declaredType || declaredType === 'auto' || declaredType === 'var' || declaredType === 'Object') {
    return { ok: true };
  }
  const dt = declaredType.trim();
  const dtLower = dt.toLowerCase();

  if (typeof val === 'number') {
    if (Number.isNaN(val) || !Number.isFinite(val)) {
      return { ok: false, reason: `Numeric error value (${String(val)}) assigned to ${dt}` };
    }
    if (dtLower === 'boolean' || dtLower === 'bool') {
      return { ok: false, reason: `Cannot assign numeric value ${val} to ${dt}` };
    }
    if (dt === 'String' || dt === 'str' || dt === 'STRING') {
      return { ok: false, reason: `Cannot assign number ${val} directly to ${dt} without string conversion` };
    }
    if ((dtLower === 'int' || dtLower === 'integer' || dtLower === 'long' || dtLower === 'short' || dtLower === 'byte') && !Number.isInteger(val)) {
      return { ok: false, reason: `Precision loss: floating-point ${val} assigned to integer type ${dt}` };
    }
    return { ok: true };
  }

  if (typeof val === 'string') {
    if (['int', 'integer', 'long', 'short', 'byte', 'double', 'float', 'single', 'boolean', 'bool'].includes(dtLower)) {
      return { ok: false, reason: `Incompatible String ${JSON.stringify(val)} assigned to ${dt}` };
    }
    if (lang === 'java' && dt === 'char' && val.length !== 1) {
      return { ok: false, reason: `String of length ${val.length} incompatible with char` };
    }
    return { ok: true };
  }

  if (typeof val === 'boolean') {
    if (dtLower !== 'boolean' && dtLower !== 'bool') {
      return { ok: false, reason: `Boolean ${String(val)} assigned to ${dt}` };
    }
    return { ok: true };
  }

  return { ok: true };
}

function stripInlineComment(raw: string, language: ProgrammingLanguage, inBlock: { active: boolean }): string {
  let out = '';
  let inStr: string | null = null;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (language === 'java' && inBlock.active) {
      if (ch === '*' && raw[i + 1] === '/') {
        inBlock.active = false;
        i++;
      }
      continue;
    }
    if (inStr) {
      out += ch;
      if (ch === '\\' && i + 1 < raw.length) {
        out += raw[i + 1];
        i++;
        continue;
      }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || (ch === "'" && language !== 'qbasic')) {
      inStr = ch;
      out += ch;
      continue;
    }
    if (language === 'java') {
      if (ch === '/' && raw[i + 1] === '/') break;
      if (ch === '/' && raw[i + 1] === '*') {
        inBlock.active = true;
        i++;
        continue;
      }
    } else if (language === 'python') {
      if (ch === '#') break;
    } else if (language === 'qbasic') {
      if (ch === "'") break;
      if (/^REM\b/i.test(raw.slice(i)) && (i === 0 || !/[A-Za-z0-9_$]/.test(raw[i - 1]))) break;
    }
    out += ch;
  }
  return out;
}

function splitTopLevelArgs(raw: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let inStr: string | null = null;
  let cur = '';
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (inStr) {
      cur += c;
      if (c === '\\' && i + 1 < raw.length) {
        cur += raw[i + 1];
        i++;
        continue;
      }
      if (c === inStr) inStr = null;
      continue;
    }
    if (c === '"' || c === "'") {
      inStr = c;
      cur += c;
    } else if (c === '(' || c === '[' || c === '{') {
      depth++;
      cur += c;
    } else if (c === ')' || c === ']' || c === '}') {
      depth = Math.max(0, depth - 1);
      cur += c;
    } else if (c === ',' && depth === 0) {
      if (cur.trim()) args.push(cur.trim());
      cur = '';
    } else {
      cur += c;
    }
  }
  if (cur.trim()) args.push(cur.trim());
  return args;
}

// Safe recursive-descent expression evaluator (zero eval / Function)
function evaluateSafeExpr(
  exprRaw: string,
  env: Record<string, RuntimeVar>,
  language: ProgrammingLanguage,
  methodCaller?: (callName: string, argExprs: string[]) => unknown
): { value: unknown; error?: string } {
  const expr = exprRaw.trim();
  if (!expr) return { value: undefined };

  // Handle simple string literals immediately
  if ((expr.startsWith('"') && expr.endsWith('"')) || (expr.startsWith("'") && expr.endsWith("'"))) {
    return { value: expr.slice(1, -1).replace(/\\n/g, '\n').replace(/\\t/g, '\t') };
  }

  // Handle Java cast prefix e.g. (double) a / b or (int) x
  const castMatch = expr.match(/^\(\s*(int|double|float|long|short|byte|char)\s*\)\s*(.+)$/);
  if (castMatch) {
    const target = castMatch[1];
    const inner = evaluateSafeExpr(castMatch[2], env, language, methodCaller);
    if (inner.error) return inner;
    if (typeof inner.value === 'number') {
      if (target === 'int' || target === 'long' || target === 'short' || target === 'byte') {
        return { value: Math.trunc(inner.value) };
      }
      return { value: Number(inner.value) };
    }
    return inner;
  }

  // Direct method call e.g. sumDigits(n) or Math.sqrt(x) or obj.calc(a, b)
  const callOnly = expr.match(/^(?:([A-Za-z_][A-Za-z0-9_]*)\.)?([A-Za-z_][A-Za-z0-9_$]*)\s*\((.*)\)$/);
  if (callOnly) {
    const receiver = callOnly[1] || '';
    const fn = callOnly[2];
    const rawArgs = callOnly[3];
    // Verify outer parens match each other
    let d = 0;
    let inS: string | null = null;
    let balancedOuter = true;
    for (let k = expr.indexOf('('); k < expr.length - 1; k++) {
      const ch = expr[k];
      if (inS) {
        if (ch === '\\') { k++; continue; }
        if (ch === inS) inS = null;
        continue;
      }
      if (ch === '"' || ch === "'") inS = ch;
      else if (ch === '(') d++;
      else if (ch === ')') {
        d--;
        if (d === 0 && k < expr.length - 1) {
          balancedOuter = false;
          break;
        }
      }
    }
    if (balancedOuter) {
      const argExprs = splitTopLevelArgs(rawArgs);
      const evalArgs = argExprs.map((a) => evaluateSafeExpr(a, env, language, methodCaller).value);

      // Built-in Math / String helpers
      if (receiver === 'Math') {
        const a0 = Number(evalArgs[0]);
        const a1 = Number(evalArgs[1]);
        if (fn === 'sqrt') return { value: Math.sqrt(a0) };
        if (fn === 'pow') return { value: Math.pow(a0, a1) };
        if (fn === 'abs') return { value: Math.abs(a0) };
        if (fn === 'max') return { value: Math.max(a0, a1) };
        if (fn === 'min') return { value: Math.min(a0, a1) };
        if (fn === 'round') return { value: Math.round(a0) };
        if (fn === 'floor') return { value: Math.floor(a0) };
        if (fn === 'ceil') return { value: Math.ceil(a0) };
      }
      if (receiver && env[receiver] && typeof env[receiver].value === 'string') {
        const s = env[receiver].value as string;
        if (fn === 'length') return { value: s.length };
        if (fn === 'charAt') return { value: s.charAt(Number(evalArgs[0]) || 0) };
        if (fn === 'toUpperCase') return { value: s.toUpperCase() };
        if (fn === 'toLowerCase') return { value: s.toLowerCase() };
        if (fn === 'trim') return { value: s.trim() };
        if (fn === 'substring') {
          return {
            value:
              evalArgs.length >= 2
                ? s.substring(Number(evalArgs[0]), Number(evalArgs[1]))
                : s.substring(Number(evalArgs[0])),
          };
        }
        if (fn === 'equals') return { value: s === String(evalArgs[0] ?? '') };
      }
      if (!receiver && (fn === 'len' || fn.toUpperCase() === 'LEN')) {
        return { value: String(evalArgs[0] ?? '').length };
      }
      if (!receiver && (fn === 'abs' || fn.toUpperCase() === 'ABS')) {
        return { value: Math.abs(Number(evalArgs[0])) };
      }
      if (!receiver && (fn === 'sqrt' || fn.toUpperCase() === 'SQR')) {
        return { value: Math.sqrt(Number(evalArgs[0])) };
      }
      if (!receiver && fn === 'str') {
        return { value: String(evalArgs[0] ?? '') };
      }
      if (!receiver && fn === 'int') {
        const parsed = parseInt(String(evalArgs[0] ?? ''), 10);
        if (Number.isNaN(parsed)) return { value: NaN, error: `Cannot convert ${String(evalArgs[0])} to int` };
        return { value: parsed };
      }
      if (!receiver && fn === 'float') {
        const parsed = parseFloat(String(evalArgs[0] ?? ''));
        if (Number.isNaN(parsed)) return { value: NaN, error: `Cannot convert ${String(evalArgs[0])} to float` };
        return { value: parsed };
      }
      if (methodCaller) {
        return { value: methodCaller(receiver ? `${receiver}.${fn}` : fn, argExprs) };
      }
    }
  }

  // Tokenizer for general arithmetic, logical, comparison & string concat expressions
  type Tok =
    | { t: 'num'; v: number }
    | { t: 'str'; v: string }
    | { t: 'bool'; v: boolean }
    | { t: 'id'; v: string }
    | { t: 'op'; v: string };

  const toks: Tok[] = [];
  let i = 0;
  while (i < expr.length) {
    const c = expr[i];
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (c === '"' || c === "'") {
      const q = c;
      let j = i + 1;
      let s = '';
      while (j < expr.length && expr[j] !== q) {
        if (expr[j] === '\\' && j + 1 < expr.length) {
          const esc = expr[j + 1];
          s += esc === 'n' ? '\n' : esc === 't' ? '\t' : esc;
          j += 2;
        } else {
          s += expr[j];
          j++;
        }
      }
      toks.push({ t: 'str', v: s });
      i = j + 1;
      continue;
    }
    const two = expr.slice(i, i + 2);
    if (['==', '!=', '<=', '>=', '&&', '||', '//', '**'].includes(two)) {
      toks.push({ t: 'op', v: two });
      i += 2;
      continue;
    }
    if ('+-*/%<>!()'.includes(c)) {
      toks.push({ t: 'op', v: c });
      i++;
      continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(expr[i + 1] || ''))) {
      const m = expr.slice(i).match(/^(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)[fFdDlL]?/);
      if (m) {
        toks.push({ t: 'num', v: Number(m[0].replace(/[fFdDlL]$/, '')) });
        i += m[0].length;
        continue;
      }
    }
    if (/[A-Za-z_$]/.test(c)) {
      const m = expr.slice(i).match(/^[A-Za-z_$][A-Za-z0-9_$.]*(?:\s*\([^()]*\))?/);
      if (m) {
        const rawSym = m[0].trim();
        if (rawSym === 'true' || rawSym === 'True') toks.push({ t: 'bool', v: true });
        else if (rawSym === 'false' || rawSym === 'False') toks.push({ t: 'bool', v: false });
        else if (rawSym === 'and' || rawSym === 'AND') toks.push({ t: 'op', v: '&&' });
        else if (rawSym === 'or' || rawSym === 'OR') toks.push({ t: 'op', v: '||' });
        else if (rawSym === 'not' || rawSym === 'NOT') toks.push({ t: 'op', v: '!' });
        else if (rawSym === 'MOD') toks.push({ t: 'op', v: '%' });
        else if (rawSym.includes('(') && methodCaller) {
          const parenIdx = rawSym.indexOf('(');
          const fn = rawSym.slice(0, parenIdx).trim();
          const args = splitTopLevelArgs(rawSym.slice(parenIdx + 1, -1));
          const res = evaluateSafeExpr(`${fn}(${args.join(', ')})`, env, language, methodCaller);
          if (typeof res.value === 'number') toks.push({ t: 'num', v: res.value });
          else if (typeof res.value === 'boolean') toks.push({ t: 'bool', v: res.value });
          else toks.push({ t: 'str', v: res.value === undefined ? '' : String(res.value) });
        } else {
          toks.push({ t: 'id', v: rawSym });
        }
        i += m[0].length;
        continue;
      }
    }
    i++;
  }

  let pos = 0;
  let divZeroError: string | undefined;

  const peek = () => toks[pos];
  const consume = () => toks[pos++];

  const parseOr = (): unknown => {
    let left = parseAnd();
    while (peek()?.t === 'op' && peek()?.v === '||') {
      consume();
      const right = parseAnd();
      left = Boolean(left) || Boolean(right);
    }
    return left;
  };

  const parseAnd = (): unknown => {
    let left = parseEq();
    while (peek()?.t === 'op' && peek()?.v === '&&') {
      consume();
      const right = parseEq();
      left = Boolean(left) && Boolean(right);
    }
    return left;
  };

  const parseEq = (): unknown => {
    let left = parseRel();
    while (peek()?.t === 'op' && (peek()?.v === '==' || peek()?.v === '!=')) {
      const op = consume().v;
      const right = parseRel();
      left = op === '==' ? left === right : left !== right;
    }
    return left;
  };

  const parseRel = (): unknown => {
    let left = parseAdd();
    while (peek()?.t === 'op' && ['<', '>', '<=', '>='].includes(String(peek()?.v))) {
      const op = consume().v;
      const right = parseAdd();
      const a = Number(left);
      const b = Number(right);
      if (op === '<') left = a < b;
      else if (op === '>') left = a > b;
      else if (op === '<=') left = a <= b;
      else left = a >= b;
    }
    return left;
  };

  const parseAdd = (): unknown => {
    let left = parseMul();
    while (peek()?.t === 'op' && (peek()?.v === '+' || peek()?.v === '-')) {
      const op = consume().v;
      const right = parseMul();
      if (op === '+') {
        if (typeof left === 'string' || typeof right === 'string') {
          left = `${left ?? ''}${right ?? ''}`;
        } else {
          left = Number(left ?? 0) + Number(right ?? 0);
        }
      } else {
        left = Number(left ?? 0) - Number(right ?? 0);
      }
    }
    return left;
  };

  const parseMul = (): unknown => {
    let left = parseUnary();
    while (peek()?.t === 'op' && ['*', '/', '%', '//', '**'].includes(String(peek()?.v))) {
      const op = consume().v;
      const right = parseUnary();
      const a = Number(left ?? 0);
      const b = Number(right ?? 0);
      if (op === '*') left = a * b;
      else if (op === '**') left = Math.pow(a, b);
      else if (op === '/' || op === '//') {
        if (b === 0) {
          divZeroError = 'Division by zero encountered';
          left = Infinity;
        } else if (op === '//' || (language === 'java' && Number.isInteger(a) && Number.isInteger(b))) {
          left = Math.trunc(a / b);
        } else {
          left = a / b;
        }
      } else if (op === '%') {
        if (b === 0) {
          divZeroError = 'Modulo by zero encountered';
          left = NaN;
        } else {
          left = a % b;
        }
      }
    }
    return left;
  };

  const parseUnary = (): unknown => {
    const p = peek();
    if (p?.t === 'op' && (p.v === '-' || p.v === '+' || p.v === '!')) {
      consume();
      const val = parseUnary();
      if (p.v === '-') return -Number(val ?? 0);
      if (p.v === '!') return !Boolean(val);
      return Number(val ?? 0);
    }
    return parsePrimary();
  };

  const parsePrimary = (): unknown => {
    const p = peek();
    if (!p) return undefined;
    if (p.t === 'op' && p.v === '(') {
      consume();
      const inside = parseOr();
      if (peek()?.t === 'op' && peek()?.v === ')') consume();
      return inside;
    }
    consume();
    if (p.t === 'num' || p.t === 'str' || p.t === 'bool') return p.v;
    if (p.t === 'id') {
      const name = p.v;
      if (env[name]) return env[name].value;
      // Handle dot property e.g. name.length
      if (name.includes('.')) {
        const [base, prop] = name.split('.');
        if (env[base]) {
          const baseVal = env[base].value;
          if (typeof baseVal === 'string' && prop === 'length') return baseVal.length;
        }
      }
      return undefined;
    }
    return undefined;
  };

  const result = parseOr();
  return { value: result, error: divZeroError };
}

export function runIpoDryRunAnalysis(opts: {
  language: ProgrammingLanguage;
  sources: { name: string; code: string }[];
  entryClassName: string;
  stdin: string;
  workspaceFiles?: WorkspaceDataFile[];
}): IpoDryRunReport {
  const { language, sources, entryClassName, stdin } = opts;

  const entrySource =
    sources.find((s) => s.name === entryClassName) ||
    sources[0] || { name: entryClassName || 'Main', code: '' };

  // Parse stdin into lines + whitespace/line tokens with exact line:col offsets
  const stdinLines = stdin ? stdin.replace(/\r\n/g, '\n').split('\n') : [];
  const stdinTokens: { raw: string; stdinLine: number; stdinCol: number }[] = [];
  stdinLines.forEach((lineText, idx) => {
    const lineNo = idx + 1;
    const regex = /\S+/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(lineText)) !== null) {
      stdinTokens.push({ raw: m[0], stdinLine: lineNo, stdinCol: m.index + 1 });
    }
  });
  let tokenCursor = 0;
  let lineCursor = 0;

  // Build line index for all sources and parse methods/functions
  const sourceLinesMap = new Map<string, SourceLine[]>();
  const methods: MethodSpan[] = [];

  for (const src of sources) {
    const rawLines = src.code.replace(/\r\n/g, '\n').split('\n');
    const inBlock = { active: false };
    const cleanLines: SourceLine[] = rawLines.map((raw, idx) => {
      const clean = stripInlineComment(raw, language, inBlock);
      const indentMatch = clean.match(/^\s*/);
      return {
        lineNo: idx + 1,
        text: clean.trim(),
        indent: indentMatch ? indentMatch[0].length : 0,
      };
    });
    sourceLinesMap.set(src.name, cleanLines);

    if (language === 'java') {
      let depth = 0;
      let activeMethod: MethodSpan | null = null;
      let methodEntryDepth = 0;
      for (const sl of cleanLines) {
        const line = sl.text;
        const mDecl = line.match(
          /^(?:(?:public|private|protected|static|final)\s+)*(?:(void|int|double|float|long|short|byte|char|boolean|String)\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*(?:throws\s+[A-Za-z0-9_,\s]+)?\{?\s*$/
        );
        if (mDecl && !['if', 'for', 'while', 'switch', 'catch'].includes(mDecl[2])) {
          const returnType = mDecl[1] || 'constructor';
          const methodName = mDecl[2];
          const params = splitTopLevelArgs(mDecl[3]).map((p) => {
            const parts = p.trim().split(/\s+/);
            return {
              type: parts.length > 1 ? parts.slice(0, -1).join(' ') : 'var',
              name: parts[parts.length - 1] || 'arg',
            };
          });
          activeMethod = {
            className: src.name,
            methodName,
            params,
            returnType,
            startLine: sl.lineNo,
            endLine: sl.lineNo,
          };
          methodEntryDepth = depth + (line.includes('{') ? 0 : 1);
        }

        const openCount = (line.match(/\{/g) || []).length;
        const closeCount = (line.match(/\}/g) || []).length;
        depth += openCount - closeCount;

        if (activeMethod && depth <= methodEntryDepth && closeCount > 0 && sl.lineNo > activeMethod.startLine) {
          activeMethod.endLine = sl.lineNo;
          methods.push(activeMethod);
          activeMethod = null;
        }
      }
      if (activeMethod) {
        activeMethod.endLine = cleanLines.length;
        methods.push(activeMethod);
      }
    } else if (language === 'python') {
      for (let idx = 0; idx < cleanLines.length; idx++) {
        const sl = cleanLines[idx];
        const mDef = sl.text.match(/^def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*:/);
        if (mDef) {
          const params = splitTopLevelArgs(mDef[2]).map((p) => ({
            name: p.split('=')[0].trim(),
            type: 'auto',
          }));
          let endLine = sl.lineNo;
          for (let j = idx + 1; j < cleanLines.length; j++) {
            const nxt = cleanLines[j];
            if (!nxt.text) continue;
            if (nxt.indent <= sl.indent) break;
            endLine = nxt.lineNo;
          }
          methods.push({
            className: src.name,
            methodName: mDef[1],
            params,
            returnType: 'auto',
            startLine: sl.lineNo,
            endLine,
          });
        }
      }
    } else if (language === 'qbasic') {
      for (let idx = 0; idx < cleanLines.length; idx++) {
        const sl = cleanLines[idx];
        const mSub = sl.text.match(/^(SUB|FUNCTION)\s+([A-Za-z_][A-Za-z0-9_$]*)\s*(?:\(([^)]*)\))?/i);
        if (mSub) {
          const kind = mSub[1].toUpperCase();
          const params = splitTopLevelArgs(mSub[3] || '').map((p) => ({
            name: p.split(/\s+AS\s+/i)[0].trim(),
            type: 'auto',
          }));
          let endLine = cleanLines.length;
          for (let j = idx + 1; j < cleanLines.length; j++) {
            if (new RegExp(`^END\\s+${kind}\\b`, 'i').test(cleanLines[j].text)) {
              endLine = cleanLines[j].lineNo;
              break;
            }
          }
          methods.push({
            className: src.name,
            methodName: mSub[2],
            params,
            returnType: kind === 'FUNCTION' ? 'auto' : 'void',
            startLine: sl.lineNo,
            endLine,
          });
        }
      }
    }
  }

  // Output collectors
  const steps: IpoTraceStep[] = [];
  const inputs: IpoInputRecord[] = [];
  const methodJumps: MethodJumpRecord[] = [];
  const outputs: OutputRecord[] = [];
  const diagnostics: LogicalDiagnostic[] = [];
  const errorAssignments: IpoDryRunReport['errorAssignments'] = [];
  const typeCheckMap = new Map<
    string,
    { varName: string; declaredType: string; runtimeType: string; lastValue: string; lastLine: number; valid: boolean }
  >();
  const outputLineSet = new Set<number>();
  const errorLineSet = new Set<number>();

  // Static logical diagnostics pass on entry source lines
  const entryLines = sourceLinesMap.get(entrySource.name) || [];
  for (const sl of entryLines) {
    const t = sl.text;
    if (!t) continue;
    // Empty loop/condition semicolon: if (...); for (...); while (...);
    if (language === 'java' && /^(if|while|for)\s*\([^)]*\)\s*;\s*$/.test(t)) {
      diagnostics.push({
        id: `diag-semi-${sl.lineNo}`,
        severity: 'warning',
        category: 'Logical Error',
        lineNo: sl.lineNo,
        methodName: entrySource.name,
        message: `Stray semicolon right after ${t.split('(')[0].trim()}(...) terminates the control body immediately.`,
        hint: 'Remove the trailing semicolon so the loop or branch executes the indented block.',
      });
    }
    // Assignment inside if/while condition: if (x = 5)
    if (
      (language === 'java' || language === 'python') &&
      /^(?:if|elif|while)\s*\(?[^=<>!]*[^=<>!]=[^=].*$/.test(t) &&
      !t.includes('==') &&
      !t.includes('!=') &&
      !t.includes('<=') &&
      !t.includes('>=')
    ) {
      diagnostics.push({
        id: `diag-assign-cond-${sl.lineNo}`,
        severity: 'error',
        category: 'Logical Error',
        lineNo: sl.lineNo,
        methodName: entrySource.name,
        message: 'Single `=` used inside a condition instead of equality comparison `==`.',
        hint: 'Replace `=` with `==` to compare values rather than assigning.',
      });
      errorLineSet.add(sl.lineNo);
    }
  }

  // Pick entry span
  const entryMethod =
    methods.find((m) => m.methodName === 'main') ||
    methods[0] || {
      className: entrySource.name,
      methodName: language === 'python' ? '<module>' : language === 'qbasic' ? 'MAIN' : 'main',
      params: [],
      returnType: 'void',
      startLine: 1,
      endLine: entryLines.length || 1,
    };

  const MAX_STEPS = 550;
  let stepLimitReached = false;
  let stepSeq = 0;

  const snapshotEnv = (env: Record<string, RuntimeVar>) => {
    const snap: IpoTraceStep['varsSnapshot'] = {};
    for (const [k, v] of Object.entries(env)) {
      snap[k] = {
        value: formatVal(v.value),
        declaredType: v.declaredType,
        runtimeType: inferRuntimeType(v.value, language),
      };
    }
    return snap;
  };

  const consumeInputValue = (
    varName: string,
    declaredType: string,
    kind: 'int' | 'double' | 'boolean' | 'line' | 'word',
    lineNo: number,
    methodName: string
  ): { val: unknown; ok: boolean } => {
    const currentStep = stepSeq + 1;
    if (kind === 'line') {
      const rawLine = stdinLines[lineCursor];
      if (rawLine === undefined) {
        inputs.push({
          id: `in-${inputs.length + 1}`,
          stepIndex: currentStep,
          lineNo,
          methodName,
          varName,
          declaredType,
          rawToken: '<EOF>',
          stdinLine: lineCursor + 1,
          stdinCol: 1,
          parsedValue: '<missing>',
          parsedType: 'EOF',
          status: 'missing-eof',
          reason: `Expected line input for ${varName}, but stdin ended at line ${lineCursor + 1}`,
        });
        errorLineSet.add(lineNo);
        diagnostics.push({
          id: `diag-eof-${lineNo}-${inputs.length}`,
          severity: 'error',
          category: 'Input Mismatch',
          lineNo,
          methodName,
          message: `Missing line input for "${varName}" at stdin line ${lineCursor + 1}.`,
          hint: 'Add another line to Program Input (stdin).',
        });
        return { val: '', ok: false };
      }
      lineCursor++;
      inputs.push({
        id: `in-${inputs.length + 1}`,
        stepIndex: currentStep,
        lineNo,
        methodName,
        varName,
        declaredType,
        rawToken: rawLine,
        stdinLine: lineCursor,
        stdinCol: 1,
        parsedValue: formatVal(rawLine),
        parsedType: language === 'python' ? 'str' : 'String',
        status: 'matched',
      });
      return { val: rawLine, ok: true };
    }

    const tok = stdinTokens[tokenCursor];
    if (!tok) {
      inputs.push({
        id: `in-${inputs.length + 1}`,
        stepIndex: currentStep,
        lineNo,
        methodName,
        varName,
        declaredType,
        rawToken: '<EOF>',
        stdinLine: stdinLines.length + 1,
        stdinCol: 1,
        parsedValue: '<missing>',
        parsedType: 'EOF',
        status: 'missing-eof',
        reason: `Expected ${kind} input for "${varName}", but stdin has no more tokens (token #${tokenCursor + 1}).`,
      });
      errorLineSet.add(lineNo);
      diagnostics.push({
        id: `diag-eof-${lineNo}-${inputs.length}`,
        severity: 'error',
        category: 'Input Mismatch',
        lineNo,
        methodName,
        message: `Input exhausted before reading "${varName}" (${declaredType}) on line ${lineNo}.`,
        hint: `Provide at least ${tokenCursor + 1} value(s) in Program Input (stdin).`,
      });
      return { val: 0, ok: false };
    }
    tokenCursor++;

    if (kind === 'int') {
      if (!/^[+-]?\d+$/.test(tok.raw)) {
        inputs.push({
          id: `in-${inputs.length + 1}`,
          stepIndex: currentStep,
          lineNo,
          methodName,
          varName,
          declaredType,
          rawToken: tok.raw,
          stdinLine: tok.stdinLine,
          stdinCol: tok.stdinCol,
          parsedValue: 'InputMismatchError',
          parsedType: 'String',
          status: 'type-mismatch',
          reason: `Token ${JSON.stringify(tok.raw)} at stdin line ${tok.stdinLine}, col ${tok.stdinCol} cannot parse as ${declaredType}`,
        });
        errorLineSet.add(lineNo);
        diagnostics.push({
          id: `diag-mm-${lineNo}-${inputs.length}`,
          severity: 'error',
          category: 'Input Mismatch',
          lineNo,
          methodName,
          message: `Input mismatch on "${varName}" (${declaredType}): got ${JSON.stringify(tok.raw)} at stdin line ${tok.stdinLine}, col ${tok.stdinCol}.`,
          hint: 'Enter a whole integer value at that input position.',
        });
        return { val: NaN, ok: false };
      }
      const n = parseInt(tok.raw, 10);
      inputs.push({
        id: `in-${inputs.length + 1}`,
        stepIndex: currentStep,
        lineNo,
        methodName,
        varName,
        declaredType,
        rawToken: tok.raw,
        stdinLine: tok.stdinLine,
        stdinCol: tok.stdinCol,
        parsedValue: String(n),
        parsedType: 'int',
        status: 'matched',
      });
      return { val: n, ok: true };
    }

    if (kind === 'double') {
      if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(tok.raw)) {
        inputs.push({
          id: `in-${inputs.length + 1}`,
          stepIndex: currentStep,
          lineNo,
          methodName,
          varName,
          declaredType,
          rawToken: tok.raw,
          stdinLine: tok.stdinLine,
          stdinCol: tok.stdinCol,
          parsedValue: 'InputMismatchError',
          parsedType: 'String',
          status: 'type-mismatch',
          reason: `Token ${JSON.stringify(tok.raw)} at stdin line ${tok.stdinLine}, col ${tok.stdinCol} is not a valid number`,
        });
        errorLineSet.add(lineNo);
        diagnostics.push({
          id: `diag-mm-${lineNo}-${inputs.length}`,
          severity: 'error',
          category: 'Input Mismatch',
          lineNo,
          methodName,
          message: `Numeric input mismatch on "${varName}": got ${JSON.stringify(tok.raw)} at stdin line ${tok.stdinLine}, col ${tok.stdinCol}.`,
          hint: 'Supply a valid numeric literal.',
        });
        return { val: NaN, ok: false };
      }
      const f = parseFloat(tok.raw);
      inputs.push({
        id: `in-${inputs.length + 1}`,
        stepIndex: currentStep,
        lineNo,
        methodName,
        varName,
        declaredType,
        rawToken: tok.raw,
        stdinLine: tok.stdinLine,
        stdinCol: tok.stdinCol,
        parsedValue: String(f),
        parsedType: 'double',
        status: 'matched',
      });
      return { val: f, ok: true };
    }

    inputs.push({
      id: `in-${inputs.length + 1}`,
      stepIndex: currentStep,
      lineNo,
      methodName,
      varName,
      declaredType,
      rawToken: tok.raw,
      stdinLine: tok.stdinLine,
      stdinCol: tok.stdinCol,
      parsedValue: formatVal(tok.raw),
      parsedType: language === 'python' ? 'str' : 'String',
      status: 'matched',
    });
    return { val: tok.raw, ok: true };
  };

  // Recursive tracer executing a line range [startLine..endLine] inside a method frame
  const runMethodFrame = (
    method: MethodSpan,
    args: unknown[],
    callerInfo: { fromMethod: string; fromLine: number } | null,
    depth: number
  ): unknown => {
    if (stepSeq >= MAX_STEPS) {
      stepLimitReached = true;
      return undefined;
    }

    const lines = sourceLinesMap.get(method.className) || entryLines;
    const env: Record<string, RuntimeVar> = {};
    method.params.forEach((p, idx) => {
      env[p.name] = { value: args[idx], declaredType: p.type };
    });

    let jumpRec: MethodJumpRecord | null = null;
    if (callerInfo) {
      jumpRec = {
        id: `jmp-${methodJumps.length + 1}`,
        stepIndex: stepSeq + 1,
        fromMethod: callerInfo.fromMethod,
        fromLine: callerInfo.fromLine,
        toClass: method.className,
        toMethod: method.methodName,
        argsText: args.map((a) => formatVal(a)).join(', '),
        depth,
        returnLine: null,
        returnValue: null,
      };
      methodJumps.push(jumpRec);
    }

    const findMatchingBraceEnd = (openLineIdx: number): number => {
      let bDepth = 0;
      for (let k = openLineIdx; k < lines.length && lines[k].lineNo <= method.endLine; k++) {
        bDepth += (lines[k].text.match(/\{/g) || []).length;
        bDepth -= (lines[k].text.match(/\}/g) || []).length;
        if (bDepth <= 0 && k > openLineIdx) return k;
      }
      return Math.min(lines.length - 1, openLineIdx + 1);
    };

    const findPythonBlockEnd = (headerIdx: number): number => {
      const baseIndent = lines[headerIdx].indent;
      let last = headerIdx;
      for (let k = headerIdx + 1; k < lines.length && lines[k].lineNo <= method.endLine; k++) {
        if (!lines[k].text) continue;
        if (lines[k].indent <= baseIndent) break;
        last = k;
      }
      return last;
    };

    const findQBasicLoopEnd = (startIdx: number, endRegex: RegExp): number => {
      let nested = 0;
      for (let k = startIdx + 1; k < lines.length && lines[k].lineNo <= method.endLine; k++) {
        const txt = lines[k].text;
        if (/^(FOR|WHILE)\b/i.test(txt)) nested++;
        if (endRegex.test(txt)) {
          if (nested === 0) return k;
          nested--;
        }
      }
      return lines.length - 1;
    };

    const callTargetMethod = (callName: string, argExprs: string[], callerLine: number): unknown => {
      const parts = callName.split('.');
      const targetName = parts[parts.length - 1];
      const targetClass = parts.length > 1 ? parts[0] : method.className;
      const matchedMethod =
        methods.find((m) => m.methodName === targetName && m.className === targetClass) ||
        methods.find((m) => m.methodName === targetName);
      if (!matchedMethod || depth > 8) return undefined;
      const evaluatedArgs = argExprs.map(
        (ae) =>
          evaluateSafeExpr(ae, env, language, (c, a) => callTargetMethod(c, a, callerLine)).value
      );
      return runMethodFrame(
        matchedMethod,
        evaluatedArgs,
        { fromMethod: method.methodName, fromLine: callerLine },
        depth + 1
      );
    };

    let returnVal: unknown = undefined;
    let shouldReturn = false;

    const executeRange = (startIdx: number, endIdx: number): 'normal' | 'break' | 'continue' | 'return' => {
      for (let idx = startIdx; idx <= endIdx; idx++) {
        if (stepSeq >= MAX_STEPS) {
          stepLimitReached = true;
          return 'return';
        }

        const sl = lines[idx];
        if (!sl || !sl.text) continue;
        const stmt = sl.text;

        // Skip boilerplate headers & pure braces
        if (
          idx === 0 &&
          language === 'java' &&
          (/^(import|package|public\s+class|class)\b/.test(stmt) || stmt === '{' || stmt === '}')
        ) {
          continue;
        }
        if (
          stmt === '{' ||
          stmt === '}' ||
          /^import\s+/.test(stmt) ||
          /^package\s+/.test(stmt) ||
          /^(?:public\s+)?class\s+/.test(stmt) ||
          (language === 'java' &&
            sl.lineNo === method.startLine &&
            new RegExp(`\\b${method.methodName}\\s*\\(`).test(stmt)) ||
          (language === 'python' && /^def\s+/.test(stmt) && sl.lineNo === method.startLine) ||
          (language === 'qbasic' && /^(SUB|FUNCTION|END\s+SUB|END\s+FUNCTION)\b/i.test(stmt))
        ) {
          continue;
        }

        // Skip over non-entry methods if we are tracing top-level <module> or QBasic main
        if (language === 'python' && /^def\s+/.test(stmt) && depth === 0) {
          idx = findPythonBlockEnd(idx);
          continue;
        }
        if (language === 'qbasic' && /^(SUB|FUNCTION)\b/i.test(stmt) && depth === 0) {
          const endRe = /^SUB\b/i.test(stmt) ? /^END\s+SUB\b/i : /^END\s+FUNCTION\b/i;
          idx = findQBasicLoopEnd(idx, endRe);
          continue;
        }

        // Ignore Scanner/BufferedReader boilerplate object instantiation lines cleanly
        if (
          language === 'java' &&
          /^(?:Scanner|BufferedReader|InputStreamReader)\s+[A-Za-z_][A-Za-z0-9_]*\s*=\s*new\b/.test(stmt)
        ) {
          stepSeq++;
          steps.push({
            stepIndex: stepSeq,
            lineNo: sl.lineNo,
            methodName: method.methodName,
            depth,
            stage: 'INPUT',
            statement: stmt,
            mutations: [],
            varsSnapshot: snapshotEnv(env),
            isOutputLine: false,
          });
          continue;
        }

        // Control flow: Java for(...)
        if (language === 'java') {
          const forMatch = stmt.match(/^for\s*\(([^;]*);([^;]*);([^)]*)\)\s*\{?$/);
          if (forMatch) {
            const blockEnd = stmt.includes('{') ? findMatchingBraceEnd(idx) : Math.min(endIdx, idx + 1);
            const initPart = forMatch[1].trim();
            const condPart = forMatch[2].trim();
            const stepPart = forMatch[3].trim();

            if (initPart) {
              const dec = initPart.match(/^(?:(int|double|long|short|float)\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/);
              if (dec) {
                const vName = dec[2];
                const dt = dec[1] || env[vName]?.declaredType || 'int';
                const ev = evaluateSafeExpr(dec[3], env, language, (c, a) => callTargetMethod(c, a, sl.lineNo));
                const prev = env[vName] ? formatVal(env[vName].value) : '<uninit>';
                env[vName] = { value: ev.value, declaredType: dt };
                stepSeq++;
                steps.push({
                  stepIndex: stepSeq,
                  lineNo: sl.lineNo,
                  methodName: method.methodName,
                  depth,
                  stage: 'PROCESS',
                  statement: `for init: ${initPart}`,
                  mutations: [
                    {
                      varName: vName,
                      declaredType: dt,
                      prevValue: prev,
                      nextValue: formatVal(ev.value),
                      runtimeType: inferRuntimeType(ev.value, language),
                      isTypeError: false,
                    },
                  ],
                  varsSnapshot: snapshotEnv(env),
                  isOutputLine: false,
                });
              }
            }

            let guard = 0;
            while (guard < 80 && stepSeq < MAX_STEPS) {
              guard++;
              const condVal = condPart
                ? Boolean(evaluateSafeExpr(condPart, env, language, (c, a) => callTargetMethod(c, a, sl.lineNo)).value)
                : true;
              if (!condVal) break;

              const sig = executeRange(idx + 1, blockEnd);
              if (sig === 'return') return 'return';
              if (sig === 'break') break;

              if (stepPart) {
                const incMatch = stepPart.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*(\+\+|--)$/);
                const augMatch = stepPart.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*(\+=|-=|\*=|\/=)\s*(.+)$/);
                const assignMatch = stepPart.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/);
                let vName = '';
                let nextVal: unknown;
                if (incMatch) {
                  vName = incMatch[1];
                  nextVal = Number(env[vName]?.value ?? 0) + (incMatch[2] === '++' ? 1 : -1);
                } else if (augMatch) {
                  vName = augMatch[1];
                  const rhs = Number(evaluateSafeExpr(augMatch[3], env, language).value ?? 0);
                  const cur = Number(env[vName]?.value ?? 0);
                  nextVal =
                    augMatch[2] === '+=' ? cur + rhs : augMatch[2] === '-=' ? cur - rhs : augMatch[2] === '*=' ? cur * rhs : cur / rhs;
                } else if (assignMatch) {
                  vName = assignMatch[1];
                  nextVal = evaluateSafeExpr(assignMatch[2], env, language).value;
                }
                if (vName && env[vName]) {
                  const prev = formatVal(env[vName].value);
                  env[vName] = { ...env[vName], value: nextVal };
                  stepSeq++;
                  steps.push({
                    stepIndex: stepSeq,
                    lineNo: sl.lineNo,
                    methodName: method.methodName,
                    depth,
                    stage: 'PROCESS',
                    statement: `for step: ${stepPart}`,
                    mutations: [
                      {
                        varName: vName,
                        declaredType: env[vName].declaredType,
                        prevValue: prev,
                        nextValue: formatVal(nextVal),
                        runtimeType: inferRuntimeType(nextVal, language),
                        isTypeError: false,
                      },
                    ],
                    varsSnapshot: snapshotEnv(env),
                    isOutputLine: false,
                  });
                }
              }
            }
            if (guard >= 80) {
              diagnostics.push({
                id: `diag-loop-${sl.lineNo}`,
                severity: 'warning',
                category: 'Loop Safety',
                lineNo: sl.lineNo,
                methodName: method.methodName,
                message: `Loop at line ${sl.lineNo} exceeded 80 dry-run iterations — possible runaway loop.`,
                hint: 'Verify loop termination condition and counter update.',
              });
            }
            idx = blockEnd;
            continue;
          }

          // Java while(...)
          const whileMatch = stmt.match(/^while\s*\((.+)\)\s*\{?$/);
          if (whileMatch) {
            const blockEnd = stmt.includes('{') ? findMatchingBraceEnd(idx) : Math.min(endIdx, idx + 1);
            let guard = 0;
            while (guard < 80 && stepSeq < MAX_STEPS) {
              guard++;
              const condVal = Boolean(
                evaluateSafeExpr(whileMatch[1], env, language, (c, a) => callTargetMethod(c, a, sl.lineNo)).value
              );
              if (!condVal) break;
              const sig = executeRange(idx + 1, blockEnd);
              if (sig === 'return') return 'return';
              if (sig === 'break') break;
            }
            if (guard >= 80) {
              diagnostics.push({
                id: `diag-wloop-${sl.lineNo}`,
                severity: 'warning',
                category: 'Loop Safety',
                lineNo: sl.lineNo,
                methodName: method.methodName,
                message: `While loop at line ${sl.lineNo} stopped after 80 dry-run iterations.`,
                hint: 'Ensure the loop variable progresses toward termination.',
              });
            }
            idx = blockEnd;
            continue;
          }

          // Java if(...)
          const ifMatch = stmt.match(/^if\s*\((.+)\)\s*\{?$/);
          if (ifMatch) {
            const ifEnd = stmt.includes('{') ? findMatchingBraceEnd(idx) : Math.min(endIdx, idx + 1);
            const condVal = Boolean(
              evaluateSafeExpr(ifMatch[1], env, language, (c, a) => callTargetMethod(c, a, sl.lineNo)).value
            );
            stepSeq++;
            steps.push({
              stepIndex: stepSeq,
              lineNo: sl.lineNo,
              methodName: method.methodName,
              depth,
              stage: 'PROCESS',
              statement: `Branch condition (${ifMatch[1]}) -> ${String(condVal)}`,
              mutations: [],
              varsSnapshot: snapshotEnv(env),
              isOutputLine: false,
            });
            if (condVal) {
              const sig = executeRange(idx + 1, ifEnd);
              if (sig !== 'normal') return sig;
            }
            idx = ifEnd;
            // Skip attached else if condition was true, or run else if false
            if (lines[idx + 1] && /^else\b/.test(lines[idx + 1].text)) {
              const elseIdx = idx + 1;
              const elseEnd = lines[elseIdx].text.includes('{')
                ? findMatchingBraceEnd(elseIdx)
                : Math.min(endIdx, elseIdx + 1);
              if (!condVal) {
                const sig = executeRange(elseIdx + 1, elseEnd);
                if (sig !== 'normal') return sig;
              }
              idx = elseEnd;
            }
            continue;
          }
        } else if (language === 'python') {
          const pyFor = stmt.match(/^for\s+([A-Za-z_][A-Za-z0-9_]*)\s+in\s+range\(([^)]+)\)\s*:$/);
          if (pyFor) {
            const blockEnd = findPythonBlockEnd(idx);
            const varName = pyFor[1];
            const rArgs = splitTopLevelArgs(pyFor[2]).map((a) => Number(evaluateSafeExpr(a, env, language).value ?? 0));
            const start = rArgs.length >= 2 ? rArgs[0] : 0;
            const stop = rArgs.length >= 2 ? rArgs[1] : rArgs[0] ?? 0;
            const step = rArgs.length >= 3 ? rArgs[2] || 1 : 1;
            let guard = 0;
            for (let v = start; (step > 0 ? v < stop : v > stop) && guard < 80; v += step) {
              guard++;
              const prev = env[varName] ? formatVal(env[varName].value) : '<uninit>';
              env[varName] = { value: v, declaredType: 'int' };
              stepSeq++;
              steps.push({
                stepIndex: stepSeq,
                lineNo: sl.lineNo,
                methodName: method.methodName,
                depth,
                stage: 'PROCESS',
                statement: `for ${varName} = ${v}`,
                mutations: [
                  {
                    varName,
                    declaredType: 'int',
                    prevValue: prev,
                    nextValue: String(v),
                    runtimeType: 'int',
                    isTypeError: false,
                  },
                ],
                varsSnapshot: snapshotEnv(env),
                isOutputLine: false,
              });
              const sig = executeRange(idx + 1, blockEnd);
              if (sig === 'return') return 'return';
              if (sig === 'break') break;
            }
            idx = blockEnd;
            continue;
          }

          const pyWhile = stmt.match(/^while\s+(.+)\s*:$/);
          if (pyWhile) {
            const blockEnd = findPythonBlockEnd(idx);
            let guard = 0;
            while (guard < 80 && stepSeq < MAX_STEPS) {
              guard++;
              const condVal = Boolean(evaluateSafeExpr(pyWhile[1], env, language).value);
              if (!condVal) break;
              const sig = executeRange(idx + 1, blockEnd);
              if (sig === 'return') return 'return';
              if (sig === 'break') break;
            }
            idx = blockEnd;
            continue;
          }

          const pyIf = stmt.match(/^if\s+(.+)\s*:$/);
          if (pyIf) {
            const ifEnd = findPythonBlockEnd(idx);
            const condVal = Boolean(evaluateSafeExpr(pyIf[1], env, language).value);
            stepSeq++;
            steps.push({
              stepIndex: stepSeq,
              lineNo: sl.lineNo,
              methodName: method.methodName,
              depth,
              stage: 'PROCESS',
              statement: `if ${pyIf[1]} -> ${String(condVal)}`,
              mutations: [],
              varsSnapshot: snapshotEnv(env),
              isOutputLine: false,
            });
            if (condVal) {
              const sig = executeRange(idx + 1, ifEnd);
              if (sig !== 'normal') return sig;
            }
            idx = ifEnd;
            if (lines[idx + 1] && /^else\s*:/.test(lines[idx + 1].text)) {
              const elseEnd = findPythonBlockEnd(idx + 1);
              if (!condVal) {
                const sig = executeRange(idx + 2, elseEnd);
                if (sig !== 'normal') return sig;
              }
              idx = elseEnd;
            }
            continue;
          }
        } else if (language === 'qbasic') {
          const qbFor = stmt.match(/^FOR\s+([A-Za-z_][A-Za-z0-9_$]*)\s*=\s*(.+?)\s+TO\s+(.+?)(?:\s+STEP\s+(.+))?$/i);
          if (qbFor) {
            const loopEnd = findQBasicLoopEnd(idx, /^NEXT\b/i);
            const varName = qbFor[1];
            const start = Number(evaluateSafeExpr(qbFor[2], env, language).value ?? 0);
            const stop = Number(evaluateSafeExpr(qbFor[3], env, language).value ?? 0);
            const step = qbFor[4] ? Number(evaluateSafeExpr(qbFor[4], env, language).value ?? 1) : 1;
            let guard = 0;
            for (let v = start; (step > 0 ? v <= stop : v >= stop) && guard < 80; v += step) {
              guard++;
              env[varName] = { value: v, declaredType: 'INTEGER' };
              const sig = executeRange(idx + 1, loopEnd - 1);
              if (sig === 'return') return 'return';
              if (sig === 'break') break;
            }
            idx = loopEnd;
            continue;
          }
        }

        // Control keywords break / continue / return
        const cleanStmt = stmt.replace(/;$/, '').trim();
        if (cleanStmt === 'break') return 'break';
        if (cleanStmt === 'continue') return 'continue';

        const retMatch = cleanStmt.match(/^return(?:\s+(.+))?$/);
        if (retMatch) {
          returnVal = retMatch[1]
            ? evaluateSafeExpr(retMatch[1], env, language, (c, a) => callTargetMethod(c, a, sl.lineNo)).value
            : undefined;
          shouldReturn = true;
          if (jumpRec) {
            jumpRec.returnLine = sl.lineNo;
            jumpRec.returnValue = formatVal(returnVal);
          }
          stepSeq++;
          steps.push({
            stepIndex: stepSeq,
            lineNo: sl.lineNo,
            methodName: method.methodName,
            depth,
            stage: 'JUMP',
            statement: `return ${formatVal(returnVal)}`,
            mutations: [],
            varsSnapshot: snapshotEnv(env),
            isOutputLine: false,
          });
          return 'return';
        }

        // OUTPUT statements (System.out.println / print / PRINT)
        const javaOut = cleanStmt.match(/^System\.out\.(println|print)\s*\((.*)\)$/);
        const pyOut = language === 'python' ? cleanStmt.match(/^print\s*\((.*)\)$/) : null;
        const qbOut = language === 'qbasic' ? cleanStmt.match(/^PRINT\s+(.+)$/i) : null;
        if (javaOut || pyOut || qbOut) {
          const argStr = javaOut ? javaOut[2] : pyOut ? pyOut[1] : qbOut![1];
          const argsParts =
            language === 'qbasic'
              ? argStr.split(/[;,]/).map((s) => s.trim()).filter(Boolean)
              : splitTopLevelArgs(argStr);
          let rendered = '';
          let inferredType = 'String';
          let hadErr = false;
          if (argsParts.length > 0) {
            const evaluated = argsParts.map((ap) =>
              evaluateSafeExpr(ap, env, language, (c, a) => callTargetMethod(c, a, sl.lineNo))
            );
            evaluated.forEach((ev) => {
              if (ev.error) hadErr = true;
            });
            rendered = evaluated.map((ev) => (ev.value === undefined ? '' : String(ev.value))).join(language === 'python' ? ' ' : '');
            if (evaluated.length === 1) inferredType = inferRuntimeType(evaluated[0].value, language);
          }

          outputLineSet.add(sl.lineNo);
          stepSeq++;
          outputs.push({
            id: `out-${outputs.length + 1}`,
            stepIndex: stepSeq,
            lineNo: sl.lineNo,
            methodName: method.methodName,
            text: rendered,
            inferredType,
            isErrorRelated: hadErr,
          });
          steps.push({
            stepIndex: stepSeq,
            lineNo: sl.lineNo,
            methodName: method.methodName,
            depth,
            stage: 'OUTPUT',
            statement: cleanStmt,
            mutations: [],
            varsSnapshot: snapshotEnv(env),
            isOutputLine: true,
            outputText: rendered,
          });
          continue;
        }

        // QBasic INPUT "prompt"; var  OR  INPUT var
        if (language === 'qbasic') {
          const qbIn = cleanStmt.match(/^INPUT\s+(?:"[^"]*"\s*[;,]\s*)?([A-Za-z_][A-Za-z0-9_$]*)$/i);
          if (qbIn) {
            const vName = qbIn[1];
            const dt = vName.endsWith('$') ? 'STRING' : 'DOUBLE';
            const kind = vName.endsWith('$') ? 'word' : 'double';
            const res = consumeInputValue(vName, dt, kind, sl.lineNo, method.methodName);
            const prev = env[vName] ? formatVal(env[vName].value) : '<uninit>';
            env[vName] = { value: res.val, declaredType: dt };
            stepSeq++;
            steps.push({
              stepIndex: stepSeq,
              lineNo: sl.lineNo,
              methodName: method.methodName,
              depth,
              stage: 'INPUT',
              statement: cleanStmt,
              mutations: [
                {
                  varName: vName,
                  declaredType: dt,
                  prevValue: prev,
                  nextValue: formatVal(res.val),
                  runtimeType: inferRuntimeType(res.val, language),
                  isTypeError: !res.ok,
                  errorReason: !res.ok ? 'Input missing or mismatched type' : undefined,
                },
              ],
              varsSnapshot: snapshotEnv(env),
              isOutputLine: false,
            });
            continue;
          }
        }

        // Java Scanner / BufferedReader input statements
        const javaIn = cleanStmt.match(
          /^(?:(int|double|float|long|short|byte|boolean|String)\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/
        );
        if (
          language === 'java' &&
          javaIn &&
          (/\.\s*(nextInt|nextDouble|nextFloat|nextLong|nextBoolean|nextLine|next)\s*\(/.test(javaIn[3]) ||
            /(Integer\.parseInt|Double\.parseDouble|Float\.parseFloat)\s*\([^)]*readLine/.test(javaIn[3]) ||
            /\.readLine\s*\(/.test(javaIn[3]))
        ) {
          const vName = javaIn[2];
          const dt = javaIn[1] || env[vName]?.declaredType || 'var';
          let kind: 'int' | 'double' | 'boolean' | 'line' | 'word' = 'word';
          if (javaIn[3].includes('nextInt') || javaIn[3].includes('nextLong') || javaIn[3].includes('parseInt')) kind = 'int';
          else if (javaIn[3].includes('nextDouble') || javaIn[3].includes('nextFloat') || javaIn[3].includes('parseDouble')) kind = 'double';
          else if (javaIn[3].includes('nextLine') || javaIn[3].includes('readLine')) kind = 'line';

          const res = consumeInputValue(vName, dt, kind, sl.lineNo, method.methodName);
          const prev = env[vName] ? formatVal(env[vName].value) : '<uninit>';
          const compat = isTypeCompatible(dt, res.val, language);
          const isErr = !res.ok || !compat.ok;
          env[vName] = { value: res.val, declaredType: dt };
          typeCheckMap.set(vName, {
            varName: vName,
            declaredType: dt,
            runtimeType: inferRuntimeType(res.val, language),
            lastValue: formatVal(res.val),
            lastLine: sl.lineNo,
            valid: !isErr,
          });
          stepSeq++;
          steps.push({
            stepIndex: stepSeq,
            lineNo: sl.lineNo,
            methodName: method.methodName,
            depth,
            stage: isErr ? 'ERROR' : 'INPUT',
            statement: cleanStmt,
            mutations: [
              {
                varName: vName,
                declaredType: dt,
                prevValue: prev,
                nextValue: formatVal(res.val),
                runtimeType: inferRuntimeType(res.val, language),
                isTypeError: isErr,
                errorReason: compat.reason || (!res.ok ? 'Input stream mismatch / EOF' : undefined),
              },
            ],
            varsSnapshot: snapshotEnv(env),
            isOutputLine: false,
            errorMessage: isErr ? compat.reason || 'Input stream mismatch / EOF' : undefined,
          });
          continue;
        }

        // Python input()
        if (language === 'python') {
          const pyIn = cleanStmt.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(?:(int|float|str)\s*\(\s*)?input\s*\(.*\)\s*\)?$/);
          if (pyIn) {
            const vName = pyIn[1];
            const cast = pyIn[2] || 'str';
            const kind = cast === 'int' ? 'int' : cast === 'float' ? 'double' : 'line';
            const res = consumeInputValue(vName, cast, kind, sl.lineNo, method.methodName);
            const prev = env[vName] ? formatVal(env[vName].value) : '<uninit>';
            env[vName] = { value: res.val, declaredType: cast };
            typeCheckMap.set(vName, {
              varName: vName,
              declaredType: cast,
              runtimeType: inferRuntimeType(res.val, language),
              lastValue: formatVal(res.val),
              lastLine: sl.lineNo,
              valid: res.ok,
            });
            stepSeq++;
            steps.push({
              stepIndex: stepSeq,
              lineNo: sl.lineNo,
              methodName: method.methodName,
              depth,
              stage: res.ok ? 'INPUT' : 'ERROR',
              statement: cleanStmt,
              mutations: [
                {
                  varName: vName,
                  declaredType: cast,
                  prevValue: prev,
                  nextValue: formatVal(res.val),
                  runtimeType: inferRuntimeType(res.val, language),
                  isTypeError: !res.ok,
                },
              ],
              varsSnapshot: snapshotEnv(env),
              isOutputLine: false,
            });
            continue;
          }
        }

        // Unary increment/decrement: count++; i--;
        const incStmt = cleanStmt.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*(\+\+|--)$/);
        if (incStmt) {
          const vName = incStmt[1];
          const prevVal = env[vName]?.value;
          const nextVal = Number(prevVal ?? 0) + (incStmt[2] === '++' ? 1 : -1);
          const dt = env[vName]?.declaredType || 'int';
          env[vName] = { value: nextVal, declaredType: dt };
          stepSeq++;
          steps.push({
            stepIndex: stepSeq,
            lineNo: sl.lineNo,
            methodName: method.methodName,
            depth,
            stage: 'PROCESS',
            statement: cleanStmt,
            mutations: [
              {
                varName: vName,
                declaredType: dt,
                prevValue: formatVal(prevVal),
                nextValue: formatVal(nextVal),
                runtimeType: inferRuntimeType(nextVal, language),
                isTypeError: false,
              },
            ],
            varsSnapshot: snapshotEnv(env),
            isOutputLine: false,
          });
          continue;
        }

        // Augmented assignment (+=, -=, *=, /=, %=)
        const augStmt = cleanStmt.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*(\+=|-=|\*=|\/=|%=)\s*(.+)$/);
        if (augStmt) {
          const vName = augStmt[1];
          const op = augStmt[2];
          const rhsEval = evaluateSafeExpr(augStmt[3], env, language, (c, a) => callTargetMethod(c, a, sl.lineNo));
          const prevRaw = env[vName]?.value ?? 0;
          const dt = env[vName]?.declaredType || inferRuntimeType(rhsEval.value, language);
          let nextVal: unknown = prevRaw;
          if (op === '+=') {
            nextVal =
              typeof prevRaw === 'string' || typeof rhsEval.value === 'string'
                ? `${prevRaw}${rhsEval.value}`
                : Number(prevRaw) + Number(rhsEval.value ?? 0);
          } else if (op === '-=') nextVal = Number(prevRaw) - Number(rhsEval.value ?? 0);
          else if (op === '*=') nextVal = Number(prevRaw) * Number(rhsEval.value ?? 0);
          else if (op === '/=') {
            const denom = Number(rhsEval.value ?? 0);
            nextVal = denom === 0 ? Infinity : dt === 'int' ? Math.trunc(Number(prevRaw) / denom) : Number(prevRaw) / denom;
          } else if (op === '%=') {
            nextVal = Number(rhsEval.value ?? 0) === 0 ? NaN : Number(prevRaw) % Number(rhsEval.value ?? 0);
          }
          const compat = isTypeCompatible(dt, nextVal, language);
          const isErr = Boolean(rhsEval.error) || !compat.ok;
          if (isErr) {
            errorLineSet.add(sl.lineNo);
            errorAssignments.push({
              stepIndex: stepSeq + 1,
              lineNo: sl.lineNo,
              methodName: method.methodName,
              varName: vName,
              declaredType: dt,
              assignedExpr: cleanStmt,
              reason: rhsEval.error || compat.reason || 'Assignment error',
            });
          }
          env[vName] = { value: nextVal, declaredType: dt };
          typeCheckMap.set(vName, {
            varName: vName,
            declaredType: dt,
            runtimeType: inferRuntimeType(nextVal, language),
            lastValue: formatVal(nextVal),
            lastLine: sl.lineNo,
            valid: !isErr,
          });
          stepSeq++;
          steps.push({
            stepIndex: stepSeq,
            lineNo: sl.lineNo,
            methodName: method.methodName,
            depth,
            stage: isErr ? 'ERROR' : 'PROCESS',
            statement: cleanStmt,
            mutations: [
              {
                varName: vName,
                declaredType: dt,
                prevValue: formatVal(prevRaw),
                nextValue: formatVal(nextVal),
                runtimeType: inferRuntimeType(nextVal, language),
                isTypeError: isErr,
                errorReason: rhsEval.error || compat.reason,
              },
            ],
            varsSnapshot: snapshotEnv(env),
            isOutputLine: false,
            errorMessage: isErr ? rhsEval.error || compat.reason : undefined,
          });
          continue;
        }

        // Standard variable declaration / assignment (with integer-division logical warning check)
        const declOrAssign = cleanStmt.match(
          /^(?:(?:LET|DIM)\s+)?(?:(int|double|float|long|short|byte|char|boolean|String|var)\s+)?([A-Za-z_][A-Za-z0-9_$]*)\s*=\s*(.+)$/
        );
        if (declOrAssign) {
          const dt = declOrAssign[1] || env[declOrAssign[2]]?.declaredType || 'auto';
          const vName = declOrAssign[2];
          const rhsExpr = declOrAssign[3];

          // Object instantiation: Helper obj = new Helper(args)
          const newObjMatch = rhsExpr.match(/^new\s+([A-Za-z_][A-Za-z0-9_]*)\s*\((.*)\)$/);
          if (newObjMatch) {
            const clsName = newObjMatch[1];
            const prev = env[vName] ? formatVal(env[vName].value) : '<uninit>';
            const objVal = { __className: clsName };
            env[vName] = { value: objVal, declaredType: clsName };
            stepSeq++;
            steps.push({
              stepIndex: stepSeq,
              lineNo: sl.lineNo,
              methodName: method.methodName,
              depth,
              stage: 'PROCESS',
              statement: cleanStmt,
              mutations: [
                {
                  varName: vName,
                  declaredType: clsName,
                  prevValue: prev,
                  nextValue: `${clsName}@ref`,
                  runtimeType: clsName,
                  isTypeError: false,
                },
              ],
              varsSnapshot: snapshotEnv(env),
              isOutputLine: false,
            });
            continue;
          }

          // Detect classic logical bug: double avg = a / b; where a,b are int
          if (
            language === 'java' &&
            (dt === 'double' || dt === 'float') &&
            /\//.test(rhsExpr) &&
            !rhsExpr.includes('(double)') &&
            !rhsExpr.includes('(float)') &&
            !/\d\.\d/.test(rhsExpr)
          ) {
            diagnostics.push({
              id: `diag-intdiv-${sl.lineNo}`,
              severity: 'warning',
              category: 'Logical Error',
              lineNo: sl.lineNo,
              methodName: method.methodName,
              message: `Integer division truncation in "${cleanStmt}" — integer operands truncate decimals before widening to ${dt}.`,
              hint: 'Cast one operand to (double) or multiply by 1.0.',
            });
          }

          const rhsEval = evaluateSafeExpr(rhsExpr, env, language, (c, a) => callTargetMethod(c, a, sl.lineNo));
          const prev = env[vName] ? formatVal(env[vName].value) : '<uninit>';
          const compat = isTypeCompatible(dt, rhsEval.value, language);
          const isErr = Boolean(rhsEval.error) || !compat.ok;

          if (isErr) {
            errorLineSet.add(sl.lineNo);
            const reason = rhsEval.error || compat.reason || 'Assignment runtime/type error';
            errorAssignments.push({
              stepIndex: stepSeq + 1,
              lineNo: sl.lineNo,
              methodName: method.methodName,
              varName: vName,
              declaredType: dt,
              assignedExpr: rhsExpr,
              reason,
            });
            diagnostics.push({
              id: `diag-err-${sl.lineNo}-${errorAssignments.length}`,
              severity: 'error',
              category: rhsEval.error ? 'Runtime Error' : 'Type Verification',
              lineNo: sl.lineNo,
              methodName: method.methodName,
              message: `${vName}: ${reason}`,
              hint: 'Check expression types and operands on this line.',
            });
          }

          env[vName] = { value: rhsEval.value, declaredType: dt };
          typeCheckMap.set(vName, {
            varName: vName,
            declaredType: dt === 'auto' ? inferRuntimeType(rhsEval.value, language) : dt,
            runtimeType: inferRuntimeType(rhsEval.value, language),
            lastValue: formatVal(rhsEval.value),
            lastLine: sl.lineNo,
            valid: !isErr,
          });

          stepSeq++;
          steps.push({
            stepIndex: stepSeq,
            lineNo: sl.lineNo,
            methodName: method.methodName,
            depth,
            stage: isErr ? 'ERROR' : 'PROCESS',
            statement: cleanStmt,
            mutations: [
              {
                varName: vName,
                declaredType: dt,
                prevValue: prev,
                nextValue: formatVal(rhsEval.value),
                runtimeType: inferRuntimeType(rhsEval.value, language),
                isTypeError: isErr,
                errorReason: rhsEval.error || compat.reason,
              },
            ],
            varsSnapshot: snapshotEnv(env),
            isOutputLine: false,
            errorMessage: isErr ? rhsEval.error || compat.reason : undefined,
          });
          continue;
        }

        // Standalone method call e.g. display(n); or obj.compute(); or CALL Report(x)
        const standaloneCall = cleanStmt.match(/^(?:CALL\s+)?(?:([A-Za-z_][A-Za-z0-9_]*)\.)?([A-Za-z_][A-Za-z0-9_$]*)\s*\((.*)\)$/i);
        if (standaloneCall) {
          const callName = standaloneCall[1]
            ? `${standaloneCall[1]}.${standaloneCall[2]}`
            : standaloneCall[2];
          const argsParts = splitTopLevelArgs(standaloneCall[3]);
          stepSeq++;
          steps.push({
            stepIndex: stepSeq,
            lineNo: sl.lineNo,
            methodName: method.methodName,
            depth,
            stage: 'JUMP',
            statement: cleanStmt,
            mutations: [],
            varsSnapshot: snapshotEnv(env),
            isOutputLine: false,
          });
          callTargetMethod(callName, argsParts, sl.lineNo);
        }
      }
      return shouldReturn ? 'return' : 'normal';
    };

    const startLineIdx = Math.max(0, lines.findIndex((l) => l.lineNo >= method.startLine));
    const endLineIdx = Math.min(lines.length - 1, lines.findIndex((l) => l.lineNo >= method.endLine));
    executeRange(startLineIdx, endLineIdx === -1 ? lines.length - 1 : endLineIdx);
    return returnVal;
  };

  runMethodFrame(entryMethod, [], null, 0);

  const hasError =
    errorAssignments.length > 0 ||
    inputs.some((i) => i.status !== 'matched') ||
    diagnostics.some((d) => d.severity === 'error');

  const errorSummary = hasError
    ? diagnostics.find((d) => d.severity === 'error')?.message ||
      errorAssignments[0]?.reason ||
      inputs.find((i) => i.status !== 'matched')?.reason ||
      'Error detected during IPO dry run'
    : 'All IPO stages verified cleanly without runtime or type errors.';

  return {
    language,
    entryClassName: entrySource.name,
    steps,
    inputs,
    methodJumps,
    outputs,
    diagnostics,
    typeVerifications: Array.from(typeCheckMap.values()),
    errorAssignments,
    outputLineNumbers: Array.from(outputLineSet),
    errorLineNumbers: Array.from(errorLineSet),
    hasError,
    errorSummary,
    stepLimitReached,
  };
}
