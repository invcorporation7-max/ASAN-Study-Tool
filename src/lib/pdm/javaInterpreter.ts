import type {
  ExecutedOutputRecord,
  ExecutedTranscriptSegment,
  IdeOutputFormat,
  WorkspaceDataFile,
} from '../../types/pdm';

interface JavaExecutionOptions {
  sources: { name: string; code: string }[];
  entryClassName?: string;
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

class ReturnSignal {
  value: any;
  constructor(value: any) {
    this.value = value;
  }
}

class BreakSignal {}
class ContinueSignal {}

function createRng(seed: number): () => number {
  let s = (seed >>> 0) || 987654321;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface ParsedField {
  name: string;
  type: string;
  isStatic: boolean;
  initExpr: string | null;
}

interface ParsedMethod {
  name: string;
  isStatic: boolean;
  isConstructor: boolean;
  returnType: string;
  params: { name: string; type: string }[];
  body: string;
}

interface ParsedClass {
  name: string;
  extendsName?: string;
  fields: ParsedField[];
  methods: ParsedMethod[];
  constructors: ParsedMethod[];
  staticEnv: Record<string, any>;
}

interface JavaObjectInstance {
  __className: string;
  __fields: Record<string, any>;
}

interface VirtualReaderHandle {
  __kind: 'stdin' | 'filereader' | 'bufferedreader' | 'scanner' | 'stringtok';
  lines?: string[];
  lineCursor?: number;
  tokens?: string[];
  tokCursor?: number;
  delim?: string;
  source?: VirtualReaderHandle;
}

interface VirtualWriterHandle {
  __kind: 'filewriter' | 'bufferedwriter' | 'printwriter';
  fileName: string;
  append: boolean;
  buffer: string;
}

function findMatchingDelim(src: string, startIdx: number, openCh: string, closeCh: string): number {
  let depth = 0;
  let inStr: string | null = null;
  for (let i = startIdx; i < src.length; i++) {
    const c = src[i];
    if (inStr) {
      if (c === '\\') {
        i++;
        continue;
      }
      if (c === inStr) inStr = null;
      continue;
    }
    if (c === '"' || c === "'") {
      inStr = c;
      continue;
    }
    if (c === openCh) depth++;
    else if (c === closeCh) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function stripJavaComments(src: string): string {
  let out = '';
  let inStr: string | null = null;
  let inLineComment = false;
  let inBlockComment = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    const next = src[i + 1] || '';
    if (inLineComment) {
      if (c === '\n') {
        inLineComment = false;
        out += '\n';
      }
      continue;
    }
    if (inBlockComment) {
      if (c === '*' && next === '/') {
        inBlockComment = false;
        i++;
      } else if (c === '\n') {
        out += '\n';
      }
      continue;
    }
    if (inStr) {
      out += c;
      if (c === '\\' && i + 1 < src.length) {
        out += src[i + 1];
        i++;
        continue;
      }
      if (c === inStr) inStr = null;
      continue;
    }
    if (c === '"' || c === "'") {
      inStr = c;
      out += c;
      continue;
    }
    if (c === '/' && next === '/') {
      inLineComment = true;
      i++;
      continue;
    }
    if (c === '/' && next === '*') {
      inBlockComment = true;
      i++;
      continue;
    }
    out += c;
  }
  return out;
}

function splitTopLevel(src: string, sep: string): string[] {
  const parts: string[] = [];
  let depthParen = 0;
  let depthBrace = 0;
  let depthBracket = 0;
  let inStr: string | null = null;
  let start = 0;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inStr) {
      if (c === '\\') {
        i++;
        continue;
      }
      if (c === inStr) inStr = null;
      continue;
    }
    if (c === '"' || c === "'") {
      inStr = c;
      continue;
    }
    if (c === '(') depthParen++;
    else if (c === ')') depthParen--;
    else if (c === '{') depthBrace++;
    else if (c === '}') depthBrace--;
    else if (c === '[') depthBracket++;
    else if (c === ']') depthBracket--;
    else if (c === sep && depthParen === 0 && depthBrace === 0 && depthBracket === 0) {
      parts.push(src.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = src.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

function parseParams(raw: string): { name: string; type: string }[] {
  if (!raw.trim()) return [];
  return splitTopLevel(raw, ',')
    .map((seg) => seg.trim())
    .filter(Boolean)
    .map((seg) => {
      const cleaned = seg.replace(/\bfinal\s+/g, '').trim();
      const parts = cleaned.split(/\s+/);
      const name = (parts[parts.length - 1] || 'arg').replace(/\[\]/g, '').replace(/^\.\.\./, '');
      const type = parts.slice(0, -1).join(' ').replace(/\.\.\.$/, '[]') || 'Object';
      return { name, type };
    });
}

function parseJavaClasses(combinedSource: string): Map<string, ParsedClass> {
  const clean = stripJavaComments(combinedSource);
  const classes = new Map<string, ParsedClass>();

  const classRegex = /(?:public|private|protected|abstract|final|\s)*\bclass\s+([A-Za-z_]\w*)(?:\s+extends\s+([A-Za-z_]\w*))?(?:\s+implements\s+[^{]+)?\s*\{/g;
  let match: RegExpExecArray | null;
  while ((match = classRegex.exec(clean)) !== null) {
    const clsName = match[1];
    const extendsName = match[2];
    const braceStart = match.index + match[0].length - 1;
    const braceEnd = findMatchingDelim(clean, braceStart, '{', '}');
    if (braceEnd < 0) continue;

    const body = clean.slice(braceStart + 1, braceEnd);
    const parsedClass: ParsedClass = {
      name: clsName,
      extendsName,
      fields: [],
      methods: [],
      constructors: [],
      staticEnv: {},
    };

    let idx = 0;
    while (idx < body.length) {
      while (idx < body.length && /\s/.test(body[idx])) idx++;
      if (idx >= body.length) break;

      // Scan top-level member declaration until `;` or `{`
      let memberEnd = idx;
      let parenDepth = 0;
      let inStr: string | null = null;
      let isMethodOrCtor = false;
      while (memberEnd < body.length) {
        const c = body[memberEnd];
        if (inStr) {
          if (c === '\\') {
            memberEnd += 2;
            continue;
          }
          if (c === inStr) inStr = null;
          memberEnd++;
          continue;
        }
        if (c === '"' || c === "'") {
          inStr = c;
          memberEnd++;
          continue;
        }
        if (c === '(') parenDepth++;
        else if (c === ')') parenDepth--;
        else if (c === '{' && parenDepth === 0) {
          isMethodOrCtor = true;
          break;
        } else if (c === ';' && parenDepth === 0) {
          break;
        }
        memberEnd++;
      }

      if (isMethodOrCtor) {
        const header = body.slice(idx, memberEnd).trim();
        const blockClose = findMatchingDelim(body, memberEnd, '{', '}');
        if (blockClose < 0) break;
        const innerBody = body.slice(memberEnd + 1, blockClose);
        idx = blockClose + 1;

        if (!header || header === 'static') continue;

        const sigMatch = header.match(
          /^(?:(?:public|private|protected|static|final|synchronized|abstract|native)\s+)*(?:([A-Za-z_][\w<>\[\].]*)\s+)?([A-Za-z_]\w*)\s*\(([^)]*)\)(?:\s*throws\s+[\w,\s.]+)?$/
        );
        if (sigMatch) {
          const isStatic = /\bstatic\b/.test(header);
          const retType = (sigMatch[1] || '').trim();
          const memberName = sigMatch[2];
          const params = parseParams(sigMatch[3] || '');
          const isConstructor = !retType && memberName === clsName;
          const mObj: ParsedMethod = {
            name: memberName,
            isStatic,
            isConstructor,
            returnType: isConstructor ? clsName : retType || 'void',
            params,
            body: innerBody,
          };
          if (isConstructor) parsedClass.constructors.push(mObj);
          else parsedClass.methods.push(mObj);
        }
      } else {
        const stmt = body.slice(idx, memberEnd).trim();
        idx = memberEnd + 1;
        if (!stmt) continue;
        const isStatic = /\bstatic\b/.test(stmt);
        const stripped = stmt.replace(/^(?:public|private|protected|static|final|volatile|transient)\s+/g, '');
        const fieldMatch = stripped.match(/^([A-Za-z_][\w<>\[\]]*(?:\s*\[\s*\])*)\s+(.+)$/);
        if (fieldMatch) {
          const typeStr = fieldMatch[1].trim();
          for (const decl of splitTopLevel(fieldMatch[2], ',')) {
            const eq = decl.indexOf('=');
            const rawName = (eq >= 0 ? decl.slice(0, eq) : decl).trim().replace(/\[\]/g, '');
            const initExpr = eq >= 0 ? decl.slice(eq + 1).trim() : null;
            if (rawName && /^[A-Za-z_]\w*$/.test(rawName)) {
              parsedClass.fields.push({ name: rawName, type: typeStr, isStatic, initExpr });
            }
          }
        }
      }
    }

    classes.set(clsName, parsedClass);
  }

  return classes;
}

function defaultJavaValue(typeName: string): any {
  const t = typeName.trim();
  if (t.includes('[')) return null;
  if (t === 'int' || t === 'long' || t === 'short' || t === 'byte' || t === 'double' || t === 'float') return 0;
  if (t === 'boolean') return false;
  if (t === 'char') return '\0';
  return null;
}

function createZeroArray(dims: number[], baseType: string): any {
  const size = Math.max(0, Math.trunc(dims[0] || 0));
  if (dims.length === 1) {
    const def = defaultJavaValue(baseType);
    return Array.from({ length: size }, () => def);
  }
  return Array.from({ length: size }, () => createZeroArray(dims.slice(1), baseType));
}

function javaFormatPrintf(fmt: string, args: any[]): string {
  let argIdx = 0;
  return fmt.replace(/%(-?\d*(?:\.\d+)?)?([dfsbcx%])/g, (full, spec, code) => {
    if (code === '%') return '%';
    const val = args[argIdx++];
    if (val === undefined) return full;
    if (code === 'd') return String(Math.trunc(Number(val) || 0));
    if (code === 'f') {
      const precMatch = spec?.match(/\.(\d+)/);
      const prec = precMatch ? Number(precMatch[1]) : 6;
      return (Number(val) || 0).toFixed(prec);
    }
    if (code === 's') return String(val);
    if (code === 'b') return String(Boolean(val));
    if (code === 'c') return String(val).slice(0, 1);
    if (code === 'x') return Math.trunc(Number(val) || 0).toString(16);
    return String(val);
  });
}

function unescapeJavaString(raw: string): string {
  return raw
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(/\\r/g, '\r')
    .replace(/\\"/g, '"')
    .replace(/\\'/g, "'")
    .replace(/\\\\/g, '\\');
}

export function runJavaInterpreter(opts: JavaExecutionOptions): {
  record: ExecutedOutputRecord;
  updatedFiles: WorkspaceDataFile[];
} {
  const started = performance.now();
  const rng = createRng(opts.seed);
  const segments: ExecutedTranscriptSegment[] = [];
  let stdoutAll = '';
  let stderrAll = '';

  const appendSeg = (kind: ExecutedTranscriptSegment['kind'], text: string) => {
    if (!text) return;
    segments.push({ kind, text });
    if (kind === 'stdout' || kind === 'prompt') stdoutAll += text;
    if (kind === 'stderr') stderrAll += text;
  };

  // Pre-seed Virtual Stdin stream
  const stdinRaw = opts.stdin.replace(/\r\n/g, '\n');
  const stdinLines = stdinRaw === '' ? [] : stdinRaw.split('\n');
  let stdinLineCursor = 0;
  let stdinTokenQueue: string[] = [];

  const readStdinLine = (hint: string): string => {
    if (stdinTokenQueue.length > 0) {
      const rest = stdinTokenQueue.join(' ');
      stdinTokenQueue = [];
      appendSeg('stdin', `${rest}\n`);
      return rest;
    }
    if (stdinLineCursor >= stdinLines.length) {
      if (opts.pauseOnEof) throw new PauseEofSignal(hint);
      return '';
    }
    const line = stdinLines[stdinLineCursor++];
    appendSeg('stdin', `${line}\n`);
    return line;
  };

  const readStdinToken = (hint: string): string => {
    while (stdinTokenQueue.length === 0) {
      if (stdinLineCursor >= stdinLines.length) {
        if (opts.pauseOnEof) throw new PauseEofSignal(hint);
        return '';
      }
      const nextLine = stdinLines[stdinLineCursor++];
      const toks = nextLine.trim().split(/\s+/).filter(Boolean);
      if (toks.length > 0) {
        stdinTokenQueue.push(...toks);
        break;
      }
    }
    const tok = stdinTokenQueue.shift() ?? '';
    appendSeg('stdin', `${tok}\n`);
    return tok;
  };

  const filesMap = new Map<string, WorkspaceDataFile>();
  opts.workspaceFiles.forEach((f) => filesMap.set(f.name, { ...f }));
  const touchedFiles = new Set<string>();
  const openWriters: VirtualWriterHandle[] = [];

  const flushWriter = (w: VirtualWriterHandle) => {
    const existing = filesMap.get(w.fileName);
    const prev = w.append && existing ? existing.content : '';
    filesMap.set(w.fileName, {
      id: existing?.id || `vfile-${Date.now()}-${w.fileName}`,
      name: w.fileName,
      content: prev + w.buffer,
      origin: 'program',
      updatedAt: new Date().toISOString(),
    });
    w.buffer = '';
    w.append = true;
    touchedFiles.add(w.fileName);
  };

  const combinedSource = opts.sources.map((s) => s.code).join('\n\n');
  let parsedClasses = parseJavaClasses(combinedSource);

  // If user pasted a raw snippet without a class wrapper, wrap in Main
  if (parsedClasses.size === 0 && combinedSource.trim()) {
    const wrapped = `public class ${opts.entryClassName || 'Main'} {\npublic static void main(String[] args) {\n${combinedSource}\n}\n}`;
    parsedClasses = parseJavaClasses(wrapped);
  }

  let entryClass: ParsedClass | undefined;
  if (opts.entryClassName && parsedClasses.has(opts.entryClassName)) {
    const candidate = parsedClasses.get(opts.entryClassName)!;
    if (candidate.methods.some((m) => m.name === 'main' && m.isStatic)) {
      entryClass = candidate;
    }
  }
  if (!entryClass) {
    for (const c of parsedClasses.values()) {
      if (c.methods.some((m) => m.name === 'main' && m.isStatic)) {
        entryClass = c;
        break;
      }
    }
  }
  if (!entryClass) {
    entryClass = parsedClasses.values().next().value;
  }

  if (!entryClass) {
    appendSeg('stderr', 'Compile Error: No valid Java class definition found.');
    return {
      record: {
        format: opts.format || 'bluej',
        stdout: stdoutAll,
        stderr: stderrAll,
        segments,
        stdin: opts.stdin,
        exitCode: 1,
        durationMs: Math.round(performance.now() - started),
        executedAt: new Date().toISOString(),
        engineLabel: 'Built-in Java Academic Engine',
        entryClassName: opts.entryClassName || 'Main',
      },
      updatedFiles: Array.from(filesMap.values()),
    };
  }

  type ScopeFrame = Record<string, any>;
  let callDepth = 0;
  let stepOps = 0;
  const MAX_STEPS = 250000;

  const lookupVar = (scopes: ScopeFrame[], name: string, instance?: JavaObjectInstance, currentCls?: ParsedClass): any => {
    for (let i = scopes.length - 1; i >= 0; i--) {
      if (Object.prototype.hasOwnProperty.call(scopes[i], name)) {
        return scopes[i][name];
      }
    }
    if (instance && Object.prototype.hasOwnProperty.call(instance.__fields, name)) {
      return instance.__fields[name];
    }
    let c = currentCls;
    while (c) {
      if (Object.prototype.hasOwnProperty.call(c.staticEnv, name)) {
        return c.staticEnv[name];
      }
      c = c.extendsName ? parsedClasses.get(c.extendsName) : undefined;
    }
    return undefined;
  };

  const assignVar = (scopes: ScopeFrame[], name: string, val: any, instance?: JavaObjectInstance, currentCls?: ParsedClass): void => {
    for (let i = scopes.length - 1; i >= 0; i--) {
      if (Object.prototype.hasOwnProperty.call(scopes[i], name)) {
        scopes[i][name] = val;
        return;
      }
    }
    if (instance && Object.prototype.hasOwnProperty.call(instance.__fields, name)) {
      instance.__fields[name] = val;
      return;
    }
    let c = currentCls;
    while (c) {
      if (Object.prototype.hasOwnProperty.call(c.staticEnv, name)) {
        c.staticEnv[name] = val;
        return;
      }
      c = c.extendsName ? parsedClasses.get(c.extendsName) : undefined;
    }
    scopes[scopes.length - 1][name] = val;
  };

  const getMethodChain = (clsName: string, methodName: string, argCount: number): { cls: ParsedClass; method: ParsedMethod } | null => {
    let cur = parsedClasses.get(clsName);
    while (cur) {
      const exact = cur.methods.find((m) => m.name === methodName && m.params.length === argCount);
      if (exact) return { cls: cur, method: exact };
      const byName = cur.methods.find((m) => m.name === methodName);
      if (byName) return { cls: cur, method: byName };
      cur = cur.extendsName ? parsedClasses.get(cur.extendsName) : undefined;
    }
    return null;
  };

  const getChainFields = (clsName: string): ParsedField[] => {
    const chain: ParsedClass[] = [];
    let cur = parsedClasses.get(clsName);
    while (cur) {
      chain.unshift(cur);
      cur = cur.extendsName ? parsedClasses.get(cur.extendsName) : undefined;
    }
    return chain.flatMap((c) => c.fields.filter((f) => !f.isStatic));
  };

  const instantiateClass = (clsName: string, args: any[]): JavaObjectInstance => {
    const cls = parsedClasses.get(clsName);
    if (!cls) throw new Error(`Unknown class '${clsName}'`);
    const inst: JavaObjectInstance = { __className: clsName, __fields: {} };
    for (const f of getChainFields(clsName)) {
      inst.__fields[f.name] = f.initExpr ? evalExpr(f.initExpr, [], inst, cls) : defaultJavaValue(f.type);
    }
    const ctor =
      cls.constructors.find((c) => c.params.length === args.length) ||
      cls.constructors[0];
    if (ctor) {
      invokeMethod(cls, ctor, args, inst);
    }
    return inst;
  };

  const invokeMethod = (cls: ParsedClass, method: ParsedMethod, args: any[], instance?: JavaObjectInstance): any => {
    if (callDepth > 64) throw new Error('StackOverflowError: Recursion depth exceeded 64');
    callDepth++;
    const localScope: ScopeFrame = {};
    method.params.forEach((p, i) => {
      localScope[p.name] = args[i] !== undefined ? args[i] : defaultJavaValue(p.type);
    });
    try {
      execBlock(method.body, [localScope], instance, cls);
      return method.isConstructor ? instance : undefined;
    } catch (sig) {
      if (sig instanceof ReturnSignal) {
        return method.isConstructor ? instance : sig.value;
      }
      throw sig;
    } finally {
      callDepth--;
    }
  };

  const tokenizeExpr = (expr: string): { type: string; value: string }[] => {
    const tokens: { type: string; value: string }[] = [];
    let i = 0;
    while (i < expr.length) {
      if (/\s/.test(expr[i])) {
        i++;
        continue;
      }
      const c = expr[i];
      if (c === '"' || c === "'") {
        let j = i + 1;
        while (j < expr.length) {
          if (expr[j] === '\\') {
            j += 2;
            continue;
          }
          if (expr[j] === c) break;
          j++;
        }
        tokens.push({ type: c === '"' ? 'str' : 'char', value: unescapeJavaString(expr.slice(i + 1, j)) });
        i = j + 1;
        continue;
      }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(expr[i + 1] || ''))) {
        let j = i;
        while (j < expr.length && /[0-9.eE]/.test(expr[j])) j++;
        if (j < expr.length && (expr[j] === 'L' || expr[j] === 'l' || expr[j] === 'f' || expr[j] === 'F' || expr[j] === 'd' || expr[j] === 'D')) j++;
        tokens.push({ type: 'num', value: expr.slice(i, j) });
        i = j;
        continue;
      }
      if (/[A-Za-z_$]/.test(c)) {
        let j = i + 1;
        while (j < expr.length && /[A-Za-z0-9_$]/.test(expr[j])) j++;
        tokens.push({ type: 'id', value: expr.slice(i, j) });
        i = j;
        continue;
      }
      const three = expr.slice(i, i + 3);
      if (three === '>>>') {
        tokens.push({ type: 'op', value: three });
        i += 3;
        continue;
      }
      const two = expr.slice(i, i + 2);
      if (['++', '--', '==', '!=', '<=', '>=', '&&', '||', '+=', '-=', '*=', '/=', '%=', '<<', '>>'].includes(two)) {
        tokens.push({ type: 'op', value: two });
        i += 2;
        continue;
      }
      tokens.push({ type: 'op', value: c });
      i++;
    }
    return tokens;
  };

  const evalExpr = (rawExpr: string, scopes: ScopeFrame[], instance?: JavaObjectInstance, currentCls?: ParsedClass): any => {
    const trimmed = rawExpr.trim();
    if (!trimmed) return undefined;

    // Handle Java casts like (int)(expr) or (double) x
    const tokens = tokenizeExpr(trimmed);
    let pos = 0;
    const peek = (offset = 0) => tokens[pos + offset];
    const consume = () => tokens[pos++];

    const readTernary = (): any => {
      const cond = readOr();
      if (peek()?.value === '?') {
        consume();
        const tVal = readTernary();
        if (peek()?.value === ':') consume();
        const fVal = readTernary();
        return cond ? tVal : fVal;
      }
      return cond;
    };

    const readAssign = (): any => {
      const savedPos = pos;
      // Check simple lvalue assignment inside expressions e.g. a = b = 0
      if (peek()?.type === 'id' && ['=', '+=', '-=', '*=', '/=', '%='].includes(peek(1)?.value || '')) {
        const name = consume().value;
        const op = consume().value;
        const rhs = readAssign();
        const prev = lookupVar(scopes, name, instance, currentCls);
        const nextVal =
          op === '=' ? rhs :
          op === '+=' ? (typeof prev === 'string' || typeof rhs === 'string' ? String(prev) + String(rhs) : Number(prev) + Number(rhs)) :
          op === '-=' ? Number(prev) - Number(rhs) :
          op === '*=' ? Number(prev) * Number(rhs) :
          op === '/=' ? Number(prev) / Number(rhs) :
          Number(prev) % Number(rhs);
        assignVar(scopes, name, nextVal, instance, currentCls);
        return nextVal;
      }
      pos = savedPos;
      return readTernary();
    };

    const readOr = (): any => {
      let left = readAnd();
      while (peek()?.value === '||') {
        consume();
        const right = readAnd();
        left = Boolean(left) || Boolean(right);
      }
      return left;
    };

    const readAnd = (): any => {
      let left = readEq();
      while (peek()?.value === '&&') {
        consume();
        const right = readEq();
        left = Boolean(left) && Boolean(right);
      }
      return left;
    };

    const readEq = (): any => {
      let left = readRel();
      while (peek()?.value === '==' || peek()?.value === '!=') {
        const op = consume().value;
        const right = readRel();
        left = op === '==' ? left === right : left !== right;
      }
      return left;
    };

    const readRel = (): any => {
      let left = readAdd();
      while (['<', '>', '<=', '>='].includes(peek()?.value || '')) {
        const op = consume().value;
        const right = readAdd();
        const lVal = typeof left === 'string' && left.length === 1 ? left.charCodeAt(0) : Number(left);
        const rVal = typeof right === 'string' && right.length === 1 ? right.charCodeAt(0) : Number(right);
        if (op === '<') left = lVal < rVal;
        else if (op === '>') left = lVal > rVal;
        else if (op === '<=') left = lVal <= rVal;
        else left = lVal >= rVal;
      }
      return left;
    };

    const readAdd = (): any => {
      let left = readMul();
      while (peek()?.value === '+' || peek()?.value === '-') {
        const op = consume().value;
        const right = readMul();
        if (op === '+') {
          if (typeof left === 'string' || typeof right === 'string') {
            left = String(left ?? 'null') + String(right ?? 'null');
          } else {
            left = Number(left) + Number(right);
          }
        } else {
          const lNum = typeof left === 'string' && left.length === 1 ? left.charCodeAt(0) : Number(left);
          const rNum = typeof right === 'string' && right.length === 1 ? right.charCodeAt(0) : Number(right);
          left = lNum - rNum;
        }
      }
      return left;
    };

    const readMul = (): any => {
      let left = readUnary();
      while (['*', '/', '%'].includes(peek()?.value || '')) {
        const op = consume().value;
        const right = readUnary();
        if (op === '*') left = Number(left) * Number(right);
        else if (op === '/') {
          const r = Number(right);
          if (r === 0 && Number.isInteger(left) && Number.isInteger(r)) {
            throw new Error('ArithmeticException: / by zero');
          }
          left = Number.isInteger(left) && Number.isInteger(right) ? Math.trunc(Number(left) / r) : Number(left) / r;
        } else {
          left = Number(left) % Number(right);
        }
      }
      return left;
    };

    const readUnary = (): any => {
      const tok = peek();
      if (!tok) return undefined;
      if (tok.value === '!' || tok.value === '-' || tok.value === '+' || tok.value === '++' || tok.value === '--') {
        consume();
        if (tok.value === '!' ) return !readUnary();
        if (tok.value === '-') return -Number(readUnary());
        if (tok.value === '+') return +Number(readUnary());
        if (tok.value === '++' || tok.value === '--') {
          const target = peek();
          if (target?.type === 'id') {
            consume();
            const cur = Number(lookupVar(scopes, target.value, instance, currentCls) || 0);
            const nextVal = tok.value === '++' ? cur + 1 : cur - 1;
            assignVar(scopes, target.value, nextVal, instance, currentCls);
            return nextVal;
          }
        }
      }
      // Primitive type cast: (int), (double), (float), (char), (long)
      if (
        tok.value === '(' &&
        ['int', 'double', 'float', 'long', 'short', 'byte', 'char'].includes(peek(1)?.value || '') &&
        peek(2)?.value === ')'
      ) {
        consume();
        const castType = consume().value;
        consume();
        const v = readUnary();
        if (castType === 'int' || castType === 'long' || castType === 'short' || castType === 'byte') {
          return typeof v === 'string' && v.length === 1 ? v.charCodeAt(0) : Math.trunc(Number(v) || 0);
        }
        if (castType === 'double' || castType === 'float') return Number(v) || 0;
        if (castType === 'char') return String.fromCharCode(Math.trunc(Number(v) || 0));
      }
      return readPostfix();
    };

    const readArgList = (): any[] => {
      consume(); // '('
      const args: any[] = [];
      if (peek()?.value !== ')') {
        while (pos < tokens.length) {
          args.push(readAssign());
          if (peek()?.value === ',') consume();
          else break;
        }
      }
      if (peek()?.value === ')') consume();
      return args;
    };

    const readArrayInit = (): any[] => {
      consume(); // '{'
      const items: any[] = [];
      while (pos < tokens.length && peek()?.value !== '}') {
        if (peek()?.value === '{') items.push(readArrayInit());
        else items.push(readAssign());
        if (peek()?.value === ',') consume();
      }
      if (peek()?.value === '}') consume();
      return items;
    };

    const readPostfix = (): any => {
      let val = readPrimary();
      while (pos < tokens.length) {
        const nextTok = peek();
        if (!nextTok) break;
        if (nextTok.value === '.') {
          consume();
          const member = consume()?.value || '';
          if (peek()?.value === '(') {
            const args = readArgList();
            val = callMemberMethod(val, member, args, scopes, instance, currentCls);
          } else {
            // Property access e.g. arr.length or obj.field or Static.field
            if (Array.isArray(val) && member === 'length') {
              val = val.length;
            } else if (typeof val === 'object' && val?.__staticClass) {
              const cls = parsedClasses.get(val.__staticClass);
              val = cls?.staticEnv[member];
            } else if (typeof val === 'object' && val?.__fields) {
              val = val.__fields[member];
            } else if (member === 'out' && val?.__sys) {
              val = { __sysOut: true };
            } else if (member === 'err' && val?.__sys) {
              val = { __sysErr: true };
            } else if (member === 'in' && val?.__sys) {
              val = { __kind: 'stdin' } as VirtualReaderHandle;
            } else {
              val = undefined;
            }
          }
        } else if (nextTok.value === '[') {
          consume();
          const idx = Math.trunc(Number(readAssign()) || 0);
          if (peek()?.value === ']') consume();
          if (Array.isArray(val)) val = val[idx];
          else val = undefined;
        } else if (nextTok.value === '++' || nextTok.value === '--') {
          consume();
          // Best-effort postfix only tracked on bare identifier inside readPrimary
          break;
        } else {
          break;
        }
      }
      return val;
    };

    const readPrimary = (): any => {
      const tok = peek();
      if (!tok) return undefined;
      if (tok.value === '(') {
        consume();
        const inner = readAssign();
        if (peek()?.value === ')') consume();
        return inner;
      }
      if (tok.value === '{') {
        return readArrayInit();
      }
      if (tok.type === 'num') {
        consume();
        return parseFloat(tok.value.replace(/[lLfFdD]$/, ''));
      }
      if (tok.type === 'str' || tok.type === 'char') {
        consume();
        return tok.value;
      }
      if (tok.type === 'id') {
        const name = consume().value;
        if (name === 'true') return true;
        if (name === 'false') return false;
        if (name === 'null') return null;
        if (name === 'this') return instance;
        if (name === 'System') return { __sys: true };
        if (['Math', 'Integer', 'Double', 'Float', 'Long', 'Character', 'Boolean', 'String'].includes(name)) {
          return { __builtinClass: name };
        }
        if (name === 'new') {
          const typeName = consume()?.value || '';
          if (peek()?.value === '[') {
            const dims: number[] = [];
            while (peek()?.value === '[') {
              consume();
              if (peek()?.value === ']') {
                consume();
                if (peek()?.value === '{') {
                  return readArrayInit();
                }
                dims.push(0);
              } else {
                dims.push(Math.trunc(Number(readAssign()) || 0));
                if (peek()?.value === ']') consume();
              }
            }
            return createZeroArray(dims, typeName);
          }
          const args = peek()?.value === '(' ? readArgList() : [];
          return constructBuiltinOrClass(typeName, args);
        }
        if (peek()?.value === '(') {
          const args = readArgList();
          if (currentCls) {
            const found = getMethodChain(currentCls.name, name, args.length);
            if (found) {
              return invokeMethod(found.cls, found.method, args, found.method.isStatic ? undefined : instance);
            }
          }
          return undefined;
        }
        if ((peek()?.value === '++' || peek()?.value === '--') && peek(1)?.value !== '[') {
          const op = consume().value;
          const cur = Number(lookupVar(scopes, name, instance, currentCls) || 0);
          assignVar(scopes, name, op === '++' ? cur + 1 : cur - 1, instance, currentCls);
          return cur;
        }
        if (parsedClasses.has(name) && peek()?.value === '.') {
          return { __staticClass: name };
        }
        return lookupVar(scopes, name, instance, currentCls);
      }
      consume();
      return undefined;
    };

    const constructBuiltinOrClass = (typeName: string, args: any[]): any => {
      if (typeName === 'Scanner') {
        const src = args[0];
        if (src && src.__kind === 'file') {
          const f = filesMap.get(src.name);
          const lines = f ? f.content.replace(/\r\n/g, '\n').split('\n') : [];
          return {
            __kind: 'scanner',
            lines,
            lineCursor: 0,
            tokens: [],
            tokCursor: 0,
          } as VirtualReaderHandle;
        }
        return { __kind: 'stdin' } as VirtualReaderHandle;
      }
      if (typeName === 'InputStreamReader') {
        return { __kind: 'stdin' } as VirtualReaderHandle;
      }
      if (typeName === 'File') {
        return { __kind: 'file', name: String(args[0] || 'data.txt') };
      }
      if (typeName === 'FileReader') {
        const fname = typeof args[0] === 'string' ? args[0] : args[0]?.name || 'data.txt';
        const f = filesMap.get(fname);
        return {
          __kind: 'filereader',
          lines: f ? f.content.replace(/\r\n/g, '\n').split('\n') : [],
          lineCursor: 0,
        } as VirtualReaderHandle;
      }
      if (typeName === 'BufferedReader') {
        const src = args[0] as VirtualReaderHandle;
        return {
          __kind: 'bufferedreader',
          source: src,
          lines: src?.lines || [],
          lineCursor: 0,
        } as VirtualReaderHandle;
      }
      if (typeName === 'FileWriter' || typeName === 'BufferedWriter' || typeName === 'PrintWriter') {
        let fileName = 'output.txt';
        let append = false;
        if (typeof args[0] === 'string') {
          fileName = args[0];
          append = Boolean(args[1]);
        } else if (args[0]?.__kind === 'file') {
          fileName = args[0].name;
          append = Boolean(args[1]);
        } else if (args[0]?.fileName) {
          return args[0];
        }
        const handle: VirtualWriterHandle = {
          __kind: typeName.toLowerCase() as VirtualWriterHandle['__kind'],
          fileName,
          append,
          buffer: '',
        };
        openWriters.push(handle);
        return handle;
      }
      if (typeName === 'StringBuffer' || typeName === 'StringBuilder') {
        return { __strBuf: String(args[0] ?? '') };
      }
      if (typeName === 'StringTokenizer') {
        const s = String(args[0] ?? '');
        const delim = String(args[1] ?? ' \t\n\r');
        const re = new RegExp(`[${delim.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}]+`);
        const toks = s.split(re).filter(Boolean);
        return { __kind: 'stringtok', tokens: toks, tokCursor: 0 } as VirtualReaderHandle;
      }
      if (parsedClasses.has(typeName)) {
        return instantiateClass(typeName, args);
      }
      return {};
    };

    const callMemberMethod = (
      target: any,
      method: string,
      args: any[],
      _scopes: ScopeFrame[],
      _inst?: JavaObjectInstance,
      _cls?: ParsedClass
    ): any => {
      if (target?.__sysOut || target?.__sysErr) {
        const ch = target.__sysErr ? 'stderr' : 'stdout';
        if (method === 'println') {
          const text = args.length === 0 ? '\n' : `${String(args[0])}\n`;
          appendSeg(ch, text);
          return undefined;
        }
        if (method === 'print') {
          if (args.length > 0) appendSeg(target.__sysErr ? 'stderr' : 'prompt', String(args[0]));
          return undefined;
        }
        if (method === 'printf') {
          appendSeg(ch, javaFormatPrintf(String(args[0] ?? ''), args.slice(1)));
          return undefined;
        }
      }

      if (target?.__kind === 'stdin' || (target?.__kind === 'bufferedreader' && target.source?.__kind === 'stdin')) {
        if (method === 'nextInt' || method === 'nextLong' || method === 'nextShort' || method === 'nextByte') {
          const tok = readStdinToken('integer');
          const n = parseInt(tok, 10);
          return Number.isNaN(n) ? 0 : n;
        }
        if (method === 'nextDouble' || method === 'nextFloat') {
          const tok = readStdinToken('decimal number');
          const n = parseFloat(tok);
          return Number.isNaN(n) ? 0 : n;
        }
        if (method === 'nextBoolean') {
          return readStdinToken('boolean').toLowerCase() === 'true';
        }
        if (method === 'next') return readStdinToken('word');
        if (method === 'nextLine' || method === 'readLine') return readStdinLine('text line');
        if (method === 'hasNextInt') return stdinTokenQueue.length > 0 || stdinLineCursor < stdinLines.length;
        if (method === 'hasNext') return stdinTokenQueue.length > 0 || stdinLineCursor < stdinLines.length;
        if (method === 'close') return undefined;
      }

      if (target?.__kind === 'scanner' || target?.__kind === 'bufferedreader') {
        const lines: string[] = target.lines || [];
        if (method === 'readLine' || method === 'nextLine') {
          const cur = target.lineCursor ?? 0;
          if (cur >= lines.length) return null;
          target.lineCursor = cur + 1;
          return lines[cur];
        }
        if (method === 'hasNextLine') return (target.lineCursor ?? 0) < lines.length;
        if (method === 'close') return undefined;
      }

      if (target?.__kind === 'filewriter' || target?.__kind === 'bufferedwriter' || target?.__kind === 'printwriter') {
        const w = target as VirtualWriterHandle;
        if (method === 'write' || method === 'print') w.buffer += String(args[0] ?? '');
        else if (method === 'println') w.buffer += `${String(args[0] ?? '')}\n`;
        else if (method === 'newLine') w.buffer += '\n';
        else if (method === 'flush' || method === 'close') flushWriter(w);
        return undefined;
      }

      if (target?.__kind === 'stringtok') {
        const st = target as VirtualReaderHandle;
        const toks = st.tokens || [];
        const cur = st.tokCursor ?? 0;
        if (method === 'hasMoreTokens') return cur < toks.length;
        if (method === 'countTokens') return Math.max(0, toks.length - cur);
        if (method === 'nextToken') {
          st.tokCursor = cur + 1;
          return toks[cur] ?? '';
        }
      }

      if (target?.__strBuf !== undefined) {
        if (method === 'append') {
          target.__strBuf += String(args[0] ?? '');
          return target;
        }
        if (method === 'reverse') {
          target.__strBuf = target.__strBuf.split('').reverse().join('');
          return target;
        }
        if (method === 'toString') return target.__strBuf;
        if (method === 'length') return target.__strBuf.length;
        if (method === 'charAt') return target.__strBuf.charAt(Number(args[0]) || 0);
      }

      if (target?.__builtinClass === 'Math') {
        const a = Number(args[0]);
        const b = Number(args[1]);
        switch (method) {
          case 'sqrt': return Math.sqrt(a);
          case 'pow': return Math.pow(a, b);
          case 'abs': return Math.abs(a);
          case 'max': return Math.max(a, b);
          case 'min': return Math.min(a, b);
          case 'round': return Math.round(a);
          case 'floor': return Math.floor(a);
          case 'ceil': return Math.ceil(a);
          case 'sin': return Math.sin(a);
          case 'cos': return Math.cos(a);
          case 'tan': return Math.tan(a);
          case 'log': return Math.log(a);
          case 'exp': return Math.exp(a);
          case 'random': return rng();
          case 'rint': return Math.round(a);
        }
      }

      if (target?.__builtinClass === 'Integer' || target?.__builtinClass === 'Long') {
        if (method === 'parseInt' || method === 'valueOf' || method === 'parseLong') {
          return parseInt(String(args[0] ?? '0').trim(), 10) || 0;
        }
        if (method === 'toString') return String(args[0] ?? '');
      }
      if (target?.__builtinClass === 'Double' || target?.__builtinClass === 'Float') {
        if (method === 'parseDouble' || method === 'parseFloat' || method === 'valueOf') {
          return parseFloat(String(args[0] ?? '0').trim()) || 0;
        }
      }
      if (target?.__builtinClass === 'Character') {
        const ch = String(args[0] ?? '').slice(0, 1);
        if (method === 'isLetter') return /[A-Za-z]/.test(ch);
        if (method === 'isDigit') return /[0-9]/.test(ch);
        if (method === 'isLetterOrDigit') return /[A-Za-z0-9]/.test(ch);
        if (method === 'isUpperCase') return /[A-Z]/.test(ch);
        if (method === 'isLowerCase') return /[a-z]/.test(ch);
        if (method === 'isWhitespace') return /\s/.test(ch);
        if (method === 'toUpperCase') return ch.toUpperCase();
        if (method === 'toLowerCase') return ch.toLowerCase();
      }
      if (target?.__builtinClass === 'String') {
        if (method === 'valueOf') return String(args[0] ?? '');
      }

      if (typeof target === 'string') {
        switch (method) {
          case 'length': return target.length;
          case 'charAt': return target.charAt(Number(args[0]) || 0);
          case 'substring': return args.length >= 2 ? target.substring(Number(args[0]), Number(args[1])) : target.substring(Number(args[0]));
          case 'equals': return target === String(args[0]);
          case 'equalsIgnoreCase': return target.toLowerCase() === String(args[0]).toLowerCase();
          case 'compareTo': return target < String(args[0]) ? -1 : target > String(args[0]) ? 1 : 0;
          case 'toUpperCase': return target.toUpperCase();
          case 'toLowerCase': return target.toLowerCase();
          case 'trim': return target.trim();
          case 'indexOf': return target.indexOf(String(args[0]), Number(args[1]) || 0);
          case 'lastIndexOf': return target.lastIndexOf(String(args[0]));
          case 'startsWith': return target.startsWith(String(args[0]));
          case 'endsWith': return target.endsWith(String(args[0]));
          case 'replace': return target.split(String(args[0])).join(String(args[1] ?? ''));
          case 'split': return target.split(String(args[0]));
          case 'contains': return target.includes(String(args[0]));
          case 'isEmpty': return target.length === 0;
        }
      }

      if (target?.__staticClass) {
        const found = getMethodChain(target.__staticClass, method, args.length);
        if (found) return invokeMethod(found.cls, found.method, args, undefined);
      }

      if (target?.__className) {
        const found = getMethodChain(target.__className, method, args.length);
        if (found) return invokeMethod(found.cls, found.method, args, target);
      }

      return undefined;
    };

    return readAssign();
  };

  const assignTarget = (lhs: string, rhsExpr: string, op: string, scopes: ScopeFrame[], instance?: JavaObjectInstance, currentCls?: ParsedClass) => {
    const val = evalExpr(rhsExpr, scopes, instance, currentCls);
    const arrMatch = lhs.match(/^([A-Za-z_]\w*)((?:\s*\[[^\]]+\])+)$/);
    if (arrMatch) {
      const base = lookupVar(scopes, arrMatch[1], instance, currentCls);
      const idxs: number[] = [];
      const reg = /\[([^\]]+)\]/g;
      let m: RegExpExecArray | null;
      while ((m = reg.exec(arrMatch[2])) !== null) {
        idxs.push(Math.trunc(Number(evalExpr(m[1], scopes, instance, currentCls)) || 0));
      }
      let ref = base;
      for (let i = 0; i < idxs.length - 1; i++) {
        ref = ref?.[idxs[i]];
      }
      if (Array.isArray(ref)) {
        const last = idxs[idxs.length - 1];
        const prev = ref[last];
        ref[last] =
          op === '=' ? val :
          op === '+=' ? (typeof prev === 'string' || typeof val === 'string' ? String(prev) + String(val) : Number(prev) + Number(val)) :
          op === '-=' ? Number(prev) - Number(val) :
          op === '*=' ? Number(prev) * Number(val) :
          op === '/=' ? Number(prev) / Number(val) :
          Number(prev) % Number(val);
      }
      return;
    }

    const thisMatch = lhs.match(/^this\.([A-Za-z_]\w*)$/);
    if (thisMatch && instance) {
      const fn = thisMatch[1];
      const prev = instance.__fields[fn];
      instance.__fields[fn] =
        op === '=' ? val :
        op === '+=' ? Number(prev) + Number(val) :
        op === '-=' ? Number(prev) - Number(val) :
        op === '*=' ? Number(prev) * Number(val) :
        op === '/=' ? Number(prev) / Number(val) :
        Number(prev) % Number(val);
      return;
    }

    const cleanName = lhs.trim();
    const prev = lookupVar(scopes, cleanName, instance, currentCls);
    const nextVal =
      op === '=' ? val :
      op === '+=' ? (typeof prev === 'string' || typeof val === 'string' ? String(prev ?? '') + String(val ?? '') : Number(prev || 0) + Number(val || 0)) :
      op === '-=' ? Number(prev || 0) - Number(val || 0) :
      op === '*=' ? Number(prev || 0) * Number(val || 0) :
      op === '/=' ? Number(prev || 0) / Number(val || 0) :
      Number(prev || 0) % Number(val || 0);
    assignVar(scopes, cleanName, nextVal, instance, currentCls);
  };

  const execBlock = (blockText: string, scopes: ScopeFrame[], instance?: JavaObjectInstance, currentCls?: ParsedClass) => {
    const localScope: ScopeFrame = {};
    const nextScopes = [...scopes, localScope];
    let i = 0;

    const skipWs = () => {
      while (i < blockText.length && /\s/.test(blockText[i])) i++;
    };

    const readStatementOrBlock = (): string => {
      skipWs();
      if (blockText[i] === '{') {
        const close = findMatchingDelim(blockText, i, '{', '}');
        if (close < 0) {
          const rest = blockText.slice(i + 1);
          i = blockText.length;
          return rest;
        }
        const inner = blockText.slice(i + 1, close);
        i = close + 1;
        return inner;
      }
      // Single statement until ';'
      const start = i;
      let inStr: string | null = null;
      while (i < blockText.length) {
        const c = blockText[i];
        if (inStr) {
          if (c === '\\') {
            i += 2;
            continue;
          }
          if (c === inStr) inStr = null;
        } else {
          if (c === '"' || c === "'") inStr = c;
          else if (c === ';') {
            i++;
            break;
          }
        }
        i++;
      }
      return blockText.slice(start, i);
    };

    const execSingleStmt = (stmt: string) => {
      const s = stmt.trim();
      if (!s || s === ';') return;
      if (s === 'break') throw new BreakSignal();
      if (s === 'continue') throw new ContinueSignal();
      if (s === 'return') throw new ReturnSignal(undefined);
      if (s.startsWith('return ')) throw new ReturnSignal(evalExpr(s.slice(7), nextScopes, instance, currentCls));

      // Variable declaration e.g. int a = 0, b = 2; or int[][] mat = new int[m][m];
      const declMatch = s.match(
        /^(?:final\s+)?(int|long|double|float|boolean|char|short|byte|String|Scanner|BufferedReader|FileReader|FileWriter|BufferedWriter|PrintWriter|File|StringBuffer|StringBuilder|StringTokenizer|[A-Z][A-Za-z0-9_]*)(?:\s*\[\s*\])*\s+(.+)$/
      );
      if (declMatch) {
        const baseType = declMatch[1];
        const parts = splitTopLevel(declMatch[2], ',');
        for (const p of parts) {
          const eqIdx = p.indexOf('=');
          const vName = (eqIdx >= 0 ? p.slice(0, eqIdx) : p).trim().replace(/\[\]/g, '');
          if (eqIdx >= 0) {
            localScope[vName] = evalExpr(p.slice(eqIdx + 1), nextScopes, instance, currentCls);
          } else {
            localScope[vName] = defaultJavaValue(baseType);
          }
        }
        return;
      }

      // Compound / simple assignment
      const assignMatch = s.match(/^(.+?)\s*(\+=|-=|\*=|\/=|%=|=)\s*(.+)$/);
      if (assignMatch && !s.startsWith('if') && !assignMatch[1].includes('==') && !assignMatch[1].includes('!=') && !assignMatch[1].includes('<') && !assignMatch[1].includes('>')) {
        assignTarget(assignMatch[1].trim(), assignMatch[3].trim(), assignMatch[2], nextScopes, instance, currentCls);
        return;
      }

      evalExpr(s, nextScopes, instance, currentCls);
    };

    while (i < blockText.length) {
      stepOps++;
      if (stepOps > MAX_STEPS) throw new Error('Execution timed out: loop exceeded safety iteration limit.');
      skipWs();
      if (i >= blockText.length) break;

      if (blockText[i] === '{') {
        const inner = readStatementOrBlock();
        execBlock(inner, nextScopes, instance, currentCls);
        continue;
      }

      const rest = blockText.slice(i);

      if (/^if\s*\(/.test(rest)) {
        const pStart = blockText.indexOf('(', i);
        const pEnd = findMatchingDelim(blockText, pStart, '(', ')');
        const cond = blockText.slice(pStart + 1, pEnd);
        i = pEnd + 1;
        const thenBody = readStatementOrBlock();
        let elseBody = '';
        skipWs();
        if (/^else\b/.test(blockText.slice(i))) {
          i += 4;
          elseBody = readStatementOrBlock();
        }
        if (evalExpr(cond, nextScopes, instance, currentCls)) {
          execBlock(thenBody, nextScopes, instance, currentCls);
        } else if (elseBody) {
          execBlock(elseBody, nextScopes, instance, currentCls);
        }
        continue;
      }

      if (/^while\s*\(/.test(rest)) {
        const pStart = blockText.indexOf('(', i);
        const pEnd = findMatchingDelim(blockText, pStart, '(', ')');
        const cond = blockText.slice(pStart + 1, pEnd);
        i = pEnd + 1;
        const body = readStatementOrBlock();
        while (evalExpr(cond, nextScopes, instance, currentCls)) {
          stepOps++;
          if (stepOps > MAX_STEPS) throw new Error('Infinite loop detected in while statement.');
          try {
            execBlock(body, nextScopes, instance, currentCls);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) continue;
            throw sig;
          }
        }
        continue;
      }

      if (/^do\b/.test(rest)) {
        i += 2;
        const body = readStatementOrBlock();
        skipWs();
        const pStart = blockText.indexOf('(', i);
        const pEnd = findMatchingDelim(blockText, pStart, '(', ')');
        const cond = blockText.slice(pStart + 1, pEnd);
        i = pEnd + 1;
        skipWs();
        if (blockText[i] === ';') i++;
        do {
          stepOps++;
          if (stepOps > MAX_STEPS) throw new Error('Infinite loop detected in do-while statement.');
          try {
            execBlock(body, nextScopes, instance, currentCls);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) continue;
            throw sig;
          }
        } while (evalExpr(cond, nextScopes, instance, currentCls));
        continue;
      }

      if (/^for\s*\(/.test(rest)) {
        const pStart = blockText.indexOf('(', i);
        const pEnd = findMatchingDelim(blockText, pStart, '(', ')');
        const header = blockText.slice(pStart + 1, pEnd);
        i = pEnd + 1;
        const body = readStatementOrBlock();

        const forScope: ScopeFrame = {};
        const forScopes = [...nextScopes, forScope];
        // Enhanced for-each: for (int x : arr)
        if (!header.includes(';') && header.includes(':')) {
          const [left, right] = header.split(':');
          const vName = left.trim().split(/\s+/).pop() || 'item';
          const iterable = evalExpr(right.trim(), nextScopes, instance, currentCls);
          if (Array.isArray(iterable)) {
            for (const el of iterable) {
              forScope[vName] = el;
              try {
                execBlock(body, forScopes, instance, currentCls);
              } catch (sig) {
                if (sig instanceof BreakSignal) break;
                if (sig instanceof ContinueSignal) continue;
                throw sig;
              }
            }
          }
          continue;
        }

        const headerParts = splitTopLevel(header, ';');
        const init = headerParts[0] || '';
        const cond = headerParts[1] || 'true';
        const step = headerParts[2] || '';
        if (init) {
          const dMatch = init.match(/^(?:int|long|double|float|char|short|byte)\s+(.+)$/);
          if (dMatch) {
            for (const seg of splitTopLevel(dMatch[1], ',')) {
              const eq = seg.indexOf('=');
              const vn = (eq >= 0 ? seg.slice(0, eq) : seg).trim();
              forScope[vn] = eq >= 0 ? evalExpr(seg.slice(eq + 1), forScopes, instance, currentCls) : 0;
            }
          } else {
            execSingleStmt(init);
          }
        }
        while (evalExpr(cond || 'true', forScopes, instance, currentCls)) {
          stepOps++;
          if (stepOps > MAX_STEPS) throw new Error('Infinite loop detected in for loop.');
          try {
            execBlock(body, forScopes, instance, currentCls);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) {
              if (step) {
                for (const st of splitTopLevel(step, ',')) evalExpr(st, forScopes, instance, currentCls);
              }
              continue;
            }
            throw sig;
          }
          if (step) {
            for (const st of splitTopLevel(step, ',')) evalExpr(st, forScopes, instance, currentCls);
          }
        }
        continue;
      }

      if (/^switch\s*\(/.test(rest)) {
        const pStart = blockText.indexOf('(', i);
        const pEnd = findMatchingDelim(blockText, pStart, '(', ')');
        const exprVal = evalExpr(blockText.slice(pStart + 1, pEnd), nextScopes, instance, currentCls);
        i = pEnd + 1;
        const switchBody = readStatementOrBlock();
        const caseSplits = switchBody.split(/\b(?=case\s+|default\s*:)/);
        let matched = false;
        try {
          for (const cs of caseSplits) {
            const cTrim = cs.trim();
            if (!cTrim) continue;
            if (cTrim.startsWith('default')) {
              matched = true;
              const colon = cTrim.indexOf(':');
              execBlock(cTrim.slice(colon + 1), nextScopes, instance, currentCls);
            } else if (cTrim.startsWith('case ')) {
              const colon = cTrim.indexOf(':');
              const caseExpr = cTrim.slice(5, colon).trim();
              const caseVal = evalExpr(caseExpr, nextScopes, instance, currentCls);
              if (matched || caseVal === exprVal) {
                matched = true;
                execBlock(cTrim.slice(colon + 1), nextScopes, instance, currentCls);
              }
            }
          }
        } catch (sig) {
          if (!(sig instanceof BreakSignal)) throw sig;
        }
        continue;
      }

      if (/^try\b/.test(rest)) {
        i += 3;
        const tryBody = readStatementOrBlock();
        let catchVar = 'e';
        let catchBody = '';
        let finallyBody = '';
        skipWs();
        while (/^catch\s*\(/.test(blockText.slice(i))) {
          const pStart = blockText.indexOf('(', i);
          const pEnd = findMatchingDelim(blockText, pStart, '(', ')');
          const paramParts = blockText.slice(pStart + 1, pEnd).trim().split(/\s+/);
          catchVar = paramParts[paramParts.length - 1] || 'e';
          i = pEnd + 1;
          const b = readStatementOrBlock();
          if (!catchBody) catchBody = b;
          skipWs();
        }
        if (/^finally\b/.test(blockText.slice(i))) {
          i += 7;
          finallyBody = readStatementOrBlock();
        }
        try {
          execBlock(tryBody, nextScopes, instance, currentCls);
        } catch (err) {
          if (err instanceof PauseEofSignal || err instanceof ReturnSignal || err instanceof BreakSignal || err instanceof ContinueSignal) {
            throw err;
          }
          if (catchBody) {
            const catchScope: ScopeFrame = { [catchVar]: String(err) };
            execBlock(catchBody, [...nextScopes, catchScope], instance, currentCls);
          }
        } finally {
          if (finallyBody) execBlock(finallyBody, nextScopes, instance, currentCls);
        }
        continue;
      }

      // Regular statement
      const start = i;
      let inStr: string | null = null;
      while (i < blockText.length) {
        const c = blockText[i];
        if (inStr) {
          if (c === '\\') {
            i += 2;
            continue;
          }
          if (c === inStr) inStr = null;
        } else {
          if (c === '"' || c === "'") inStr = c;
          else if (c === ';') {
            i++;
            break;
          }
        }
        i++;
      }
      const stmt = blockText.slice(start, i).replace(/;$/, '').trim();
      if (stmt) execSingleStmt(stmt);
    }
  };

  let exitCode = 0;
  let awaitingInput = false;
  let inputHint: string | undefined;

  try {
    // Initialize static fields across parsed classes
    for (const c of parsedClasses.values()) {
      for (const f of c.fields.filter((ff) => ff.isStatic)) {
        c.staticEnv[f.name] = f.initExpr ? evalExpr(f.initExpr, [], undefined, c) : defaultJavaValue(f.type);
      }
    }

    const mainMethod = entryClass.methods.find((m) => m.name === 'main');
    if (mainMethod) {
      invokeMethod(entryClass, mainMethod, [[]], undefined);
    } else {
      // Fallback: instantiate and call first non-void/void public method if main missing
      const inst = instantiateClass(entryClass.name, []);
      for (const m of entryClass.methods) {
        if (m.params.length === 0) {
          invokeMethod(entryClass, m, [], inst);
        }
      }
    }
    // Auto-flush any unclosed writers
    openWriters.forEach((w) => {
      if (w.buffer.length > 0) flushWriter(w);
    });
  } catch (err) {
    if (err instanceof PauseEofSignal) {
      awaitingInput = true;
      inputHint = err.hint;
    } else {
      exitCode = 1;
      const msg = err instanceof Error ? err.message : String(err);
      appendSeg('stderr', `${msg}\n`);
    }
  }

  return {
    record: {
      format: opts.format || 'bluej',
      stdout: stdoutAll,
      stderr: stderrAll,
      segments,
      stdin: opts.stdin,
      exitCode,
      durationMs: Math.round(performance.now() - started),
      executedAt: new Date().toISOString(),
      engineLabel: 'Built-in Java Academic Engine',
      entryClassName: entryClass.name,
      awaitingInput,
      inputHint,
      touchedFiles: touchedFiles.size > 0 ? Array.from(touchedFiles) : undefined,
    },
    updatedFiles: Array.from(filesMap.values()),
  };
}
