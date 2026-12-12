import React, { useEffect, useMemo, useRef } from 'react';
import type { ProgrammingLanguage } from '../../types/pdm';

interface SyntaxHighlightedCodeEditorProps {
  code: string;
  language: ProgrammingLanguage;
  onChange: (next: string) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  activeDebugLine?: number | null;
  errorLines?: number[];
  outputLines?: number[];
  focusLine?: number | null;
  rows?: number;
  readOnly?: boolean;
}

type TokenKind = 'comment' | 'string' | 'number' | 'keyword' | 'type' | 'method' | 'plain';

interface HighlightToken {
  text: string;
  kind: TokenKind;
}

const JAVA_KEYWORDS = new Set([
  'abstract',
  'assert',
  'break',
  'case',
  'catch',
  'class',
  'const',
  'continue',
  'default',
  'do',
  'else',
  'enum',
  'extends',
  'final',
  'finally',
  'for',
  'goto',
  'if',
  'implements',
  'import',
  'instanceof',
  'interface',
  'native',
  'new',
  'package',
  'private',
  'protected',
  'public',
  'return',
  'static',
  'strictfp',
  'super',
  'switch',
  'synchronized',
  'this',
  'throw',
  'throws',
  'transient',
  'try',
  'volatile',
  'while',
  'true',
  'false',
  'null',
]);

const JAVA_TYPES = new Set([
  'boolean',
  'byte',
  'char',
  'double',
  'float',
  'int',
  'long',
  'short',
  'void',
  'var',
  'String',
  'Scanner',
  'BufferedReader',
  'InputStreamReader',
  'IOException',
  'StringTokenizer',
  'Math',
  'System',
  'Integer',
  'Double',
  'Float',
  'Character',
  'Boolean',
  'Object',
  'ArrayList',
  'List',
  'Map',
  'HashMap',
  'Set',
  'HashSet',
  'FileReader',
  'FileWriter',
  'BufferedWriter',
  'PrintWriter',
]);

const PYTHON_KEYWORDS = new Set([
  'and',
  'as',
  'assert',
  'async',
  'await',
  'break',
  'class',
  'continue',
  'def',
  'del',
  'elif',
  'else',
  'except',
  'False',
  'finally',
  'for',
  'from',
  'global',
  'if',
  'import',
  'in',
  'is',
  'lambda',
  'None',
  'nonlocal',
  'not',
  'or',
  'pass',
  'raise',
  'return',
  'True',
  'try',
  'while',
  'with',
  'yield',
]);

const PYTHON_TYPES = new Set([
  'int',
  'float',
  'str',
  'bool',
  'list',
  'dict',
  'tuple',
  'set',
  'object',
  'complex',
  'bytes',
]);

const QBASIC_KEYWORDS = new Set([
  'CLS',
  'DIM',
  'AS',
  'INPUT',
  'PRINT',
  'LET',
  'IF',
  'THEN',
  'ELSE',
  'ELSEIF',
  'END',
  'FOR',
  'TO',
  'STEP',
  'NEXT',
  'WHILE',
  'WEND',
  'DO',
  'LOOP',
  'UNTIL',
  'SUB',
  'FUNCTION',
  'CALL',
  'SELECT',
  'CASE',
  'AND',
  'OR',
  'NOT',
  'MOD',
  'SWAP',
  'OPEN',
  'CLOSE',
  'OUTPUT',
  'APPEND',
  'LINE',
  'EXIT',
  'RETURN',
  'SHARED',
]);

const QBASIC_TYPES = new Set(['INTEGER', 'LONG', 'SINGLE', 'DOUBLE', 'STRING', 'ANY']);

const BUILTIN_METHODS = new Set([
  'println',
  'print',
  'printf',
  'nextInt',
  'nextDouble',
  'nextFloat',
  'nextLong',
  'nextLine',
  'nextBoolean',
  'next',
  'readLine',
  'parseInt',
  'parseDouble',
  'parseFloat',
  'charAt',
  'length',
  'substring',
  'equals',
  'equalsIgnoreCase',
  'compareTo',
  'indexOf',
  'toUpperCase',
  'toLowerCase',
  'trim',
  'sqrt',
  'pow',
  'abs',
  'round',
  'floor',
  'ceil',
  'max',
  'min',
  'input',
  'range',
  'len',
  'append',
  'split',
  'join',
  'open',
  'close',
  'LEN',
  'MID$',
  'LEFT$',
  'RIGHT$',
  'VAL',
  'STR$',
  'UCASE$',
  'LCASE$',
  'SQR',
  'ABS',
  'INT',
  'ASC',
  'CHR$',
  'INSTR',
]);

function tokenColorClass(kind: TokenKind): string {
  switch (kind) {
    case 'type':
      return 'text-sky-400';
    case 'keyword':
      return 'text-purple-400 font-medium';
    case 'method':
      return 'text-amber-300';
    case 'string':
    case 'number':
      return 'text-emerald-400';
    case 'comment':
      return 'text-slate-400 italic';
    default:
      return 'text-slate-100';
  }
}

export function tokenizeSourceLines(
  code: string,
  language: ProgrammingLanguage
): HighlightToken[][] {
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  const result: HighlightToken[][] = [];
  let inBlockComment = false;
  let pyTripleQuote: string | null = null;

  for (const line of lines) {
    const tokens: HighlightToken[] = [];
    let i = 0;
    const len = line.length;

    const pushPlain = (txt: string) => {
      if (!txt) return;
      const last = tokens[tokens.length - 1];
      if (last && last.kind === 'plain') {
        last.text += txt;
      } else {
        tokens.push({ text: txt, kind: 'plain' });
      }
    };

    while (i < len) {
      if (language === 'java' && inBlockComment) {
        const endIdx = line.indexOf('*/', i);
        if (endIdx === -1) {
          tokens.push({ text: line.slice(i), kind: 'comment' });
          i = len;
        } else {
          tokens.push({ text: line.slice(i, endIdx + 2), kind: 'comment' });
          inBlockComment = false;
          i = endIdx + 2;
        }
        continue;
      }

      if (language === 'python' && pyTripleQuote) {
        const endIdx = line.indexOf(pyTripleQuote, i);
        if (endIdx === -1) {
          tokens.push({ text: line.slice(i), kind: 'comment' });
          i = len;
        } else {
          tokens.push({ text: line.slice(i, endIdx + 3), kind: 'comment' });
          pyTripleQuote = null;
          i = endIdx + 3;
        }
        continue;
      }

      const ch = line[i];

      // Block / line comments
      if (language === 'java') {
        if (ch === '/' && line[i + 1] === '/') {
          tokens.push({ text: line.slice(i), kind: 'comment' });
          break;
        }
        if (ch === '/' && line[i + 1] === '*') {
          const endIdx = line.indexOf('*/', i + 2);
          if (endIdx === -1) {
            tokens.push({ text: line.slice(i), kind: 'comment' });
            inBlockComment = true;
            break;
          }
          tokens.push({ text: line.slice(i, endIdx + 2), kind: 'comment' });
          i = endIdx + 2;
          continue;
        }
      } else if (language === 'python') {
        if (ch === '#') {
          tokens.push({ text: line.slice(i), kind: 'comment' });
          break;
        }
        if ((ch === '"' || ch === "'") && line.slice(i, i + 3) === ch.repeat(3)) {
          const quote = ch.repeat(3);
          const endIdx = line.indexOf(quote, i + 3);
          if (endIdx === -1) {
            tokens.push({ text: line.slice(i), kind: 'comment' });
            pyTripleQuote = quote;
            break;
          }
          tokens.push({ text: line.slice(i, endIdx + 3), kind: 'comment' });
          i = endIdx + 3;
          continue;
        }
      } else if (language === 'qbasic') {
        if (ch === "'") {
          tokens.push({ text: line.slice(i), kind: 'comment' });
          break;
        }
        if (/^REM\b/i.test(line.slice(i)) && (i === 0 || !/[A-Za-z0-9_$]/.test(line[i - 1]))) {
          tokens.push({ text: line.slice(i), kind: 'comment' });
          break;
        }
      }

      // Strings
      if (ch === '"' || (ch === "'" && language !== 'qbasic')) {
        const quote = ch;
        let j = i + 1;
        while (j < len) {
          if (line[j] === '\\') {
            j += 2;
            continue;
          }
          if (line[j] === quote) {
            j++;
            break;
          }
          j++;
        }
        tokens.push({ text: line.slice(i, j), kind: 'string' });
        i = j;
        continue;
      }

      // Numeric literals
      if (/[0-9]/.test(ch) && (i === 0 || !/[A-Za-z0-9_$]/.test(line[i - 1]))) {
        const numMatch = line
          .slice(i)
          .match(/^(?:0x[0-9A-Fa-f]+|[0-9]+(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?[fFdDlL]?)/);
        if (numMatch) {
          tokens.push({ text: numMatch[0], kind: 'number' });
          i += numMatch[0].length;
          continue;
        }
      }

      // Identifiers (keywords, types, methods)
      if (/[A-Za-z_$]/.test(ch)) {
        const idMatch = line.slice(i).match(/^[A-Za-z_$][A-Za-z0-9_$]*/);
        if (idMatch) {
          const word = idMatch[0];
          const upper = word.toUpperCase();
          const afterWord = line.slice(i + word.length);
          const isCall = /^\s*\(/.test(afterWord);

          let kind: TokenKind = 'plain';
          if (language === 'java') {
            if (JAVA_TYPES.has(word)) kind = 'type';
            else if (JAVA_KEYWORDS.has(word)) kind = 'keyword';
            else if (isCall || BUILTIN_METHODS.has(word)) kind = 'method';
            else if (/^[A-Z][A-Za-z0-9_]*$/.test(word) && word.length > 1) kind = 'type';
          } else if (language === 'python') {
            if (PYTHON_KEYWORDS.has(word)) kind = 'keyword';
            else if (PYTHON_TYPES.has(word) && !isCall) kind = 'type';
            else if (isCall || BUILTIN_METHODS.has(word)) kind = 'method';
            else if (/^[A-Z][A-Za-z0-9_]*$/.test(word) && word.length > 1) kind = 'type';
          } else {
            if (QBASIC_KEYWORDS.has(upper)) kind = 'keyword';
            else if (QBASIC_TYPES.has(upper)) kind = 'type';
            else if (isCall || BUILTIN_METHODS.has(upper)) kind = 'method';
          }

          tokens.push({ text: word, kind });
          i += word.length;
          continue;
        }
      }

      pushPlain(ch);
      i++;
    }

    result.push(tokens);
  }

  return result;
}

export const SyntaxHighlightedCodeEditor: React.FC<SyntaxHighlightedCodeEditorProps> = ({
  code,
  language,
  onChange,
  onKeyDown,
  activeDebugLine = null,
  errorLines = [],
  outputLines = [],
  focusLine = null,
  rows = 16,
  readOnly = false,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const preRef = useRef<HTMLPreElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);

  const errorSet = useMemo(() => new Set(errorLines), [errorLines]);
  const outputSet = useMemo(() => new Set(outputLines), [outputLines]);

  const tokenizedLines = useMemo(() => tokenizeSourceLines(code || '', language), [code, language]);

  const syncScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (preRef.current) {
      preRef.current.scrollTop = ta.scrollTop;
      preRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

  useEffect(() => {
    const lineTarget = focusLine || activeDebugLine;
    if (!lineTarget || !textareaRef.current) return;
    const ta = textareaRef.current;
    const lineHeightPx = 22;
    const targetTop = Math.max(0, (lineTarget - 4) * lineHeightPx);
    ta.scrollTop = targetTop;
    syncScroll();
  }, [focusLine, activeDebugLine]);

  const handleKeyDownInternal = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!readOnly && e.key === 'Tab') {
      e.preventDefault();
      const ta = e.currentTarget;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const next = `${code.slice(0, start)}  ${code.slice(end)}`;
      onChange(next);
      requestAnimationFrame(() => {
        ta.selectionStart = start + 2;
        ta.selectionEnd = start + 2;
      });
      return;
    }
    onKeyDown?.(e);
  };

  const editorHeightPx = Math.max(240, rows * 22 + 24);

  return (
    <div
      className="relative flex w-full overflow-hidden bg-slate-950 font-mono text-[13px] leading-[22px]"
      style={{ height: `${editorHeightPx}px` }}
    >
      {/* Sticky Line-Number Gutter with Debug / Error / Output Line Indicators */}
      <div
        ref={gutterRef}
        aria-hidden="true"
        className="w-14 shrink-0 select-none overflow-hidden border-r border-slate-800 bg-slate-900/90 py-3 text-right tabular-nums"
      >
        {tokenizedLines.map((_, idx) => {
          const lineNo = idx + 1;
          const isActive = activeDebugLine === lineNo;
          const isErr = errorSet.has(lineNo);
          const isOut = outputSet.has(lineNo);
          return (
            <div
              key={lineNo}
              className={`flex h-[22px] items-center justify-end gap-1 px-2 text-[11px] ${
                isErr
                  ? 'bg-rose-500/25 text-rose-300 font-bold'
                  : isActive
                    ? 'bg-cyan-500/25 text-cyan-300 font-bold'
                    : isOut
                      ? 'bg-emerald-500/15 text-emerald-300 font-semibold'
                      : 'text-slate-500'
              }`}
            >
              <span className="text-[9px] uppercase tracking-tight">
                {isErr ? '!' : isActive ? '▶' : isOut ? '•' : ''}
              </span>
              <span>{lineNo}</span>
            </div>
          );
        })}
      </div>

      {/* Synchronized Syntax Layer + Transparent Editing Layer */}
      <div className="relative flex-1 overflow-hidden">
        <pre
          ref={preRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 m-0 overflow-hidden whitespace-pre py-3 px-4 font-mono text-[13px] leading-[22px]"
        >
          {tokenizedLines.map((tokens, idx) => {
            const lineNo = idx + 1;
            const isActive = activeDebugLine === lineNo;
            const isErr = errorSet.has(lineNo);
            const isOut = outputSet.has(lineNo);
            const lineBg = isErr
              ? 'bg-rose-500/15'
              : isActive
                ? 'bg-cyan-500/15'
                : isOut
                  ? 'bg-emerald-500/10'
                  : '';

            return (
              <div
                key={lineNo}
                className={`h-[22px] min-w-max ${lineBg} ${
                  isOut && !isErr && !isActive ? 'underline decoration-emerald-500/40 underline-offset-4' : ''
                }`}
              >
                {tokens.length === 0 ? (
                  ' '
                ) : (
                  tokens.map((tok, tIdx) => (
                    <span key={tIdx} className={tokenColorClass(tok.kind)}>
                      {tok.text}
                    </span>
                  ))
                )}
              </div>
            );
          })}
        </pre>

        <textarea
          ref={textareaRef}
          value={code}
          readOnly={readOnly}
          onScroll={syncScroll}
          onKeyDown={handleKeyDownInternal}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          aria-label="Program source code editor"
          className="relative z-10 h-full w-full resize-none overflow-auto whitespace-pre bg-transparent py-3 px-4 font-mono text-[13px] leading-[22px] text-transparent caret-cyan-300 selection:bg-blue-500/35 focus:outline-none"
        />
      </div>
    </div>
  );
};
