import type { ProgrammingLanguage } from '../../types/pdm';

export interface CodeDiagnostic {
  line: number;
  kind: 'compile' | 'runtime';
  message: string;
}

/**
 * Lightweight compile-time syntax checker used for Learning Mode Compile Simulation.
 * Returns 1-based line numbers and clear student-friendly error messages.
 */
export function simulateCompileErrors(
  code: string,
  language: ProgrammingLanguage | string
): CodeDiagnostic[] {
  const diags: CodeDiagnostic[] = [];
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  const seen = new Set<string>();
  const add = (line: number, message: string) => {
    const safeLine = Math.max(1, Math.min(lines.length, line));
    const key = `${safeLine}:${message}`;
    if (seen.has(key)) return;
    seen.add(key);
    diags.push({ line: safeLine, kind: 'compile', message });
  };

  const braceStack: number[] = [];
  const parenStack: number[] = [];
  const bracketStack: number[] = [];

  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed) continue;

    // Strip full-line comments
    if (
      ((language === 'java' || language === 'c' || language === 'cpp' || language === 'js') &&
        trimmed.startsWith('//')) ||
      (language === 'python' && trimmed.startsWith('#')) ||
      (language === 'qbasic' && (trimmed.startsWith("'") || /^REM\b/i.test(trimmed)))
    ) {
      continue;
    }

    // Scan quotes & delimiters ignoring strings and inline comments
    let inStr: string | null = null;
    let codePart = '';
    for (let j = 0; j < raw.length; j++) {
      const ch = raw[j];
      const next = raw[j + 1];
      if (inStr) {
        if (ch === '\\') {
          j++;
          continue;
        }
        if (ch === inStr) inStr = null;
        continue;
      }
      if (
        (language === 'java' || language === 'c' || language === 'cpp' || language === 'js') &&
        ch === '/' &&
        next === '/'
      ) {
        break;
      }
      if (language === 'python' && ch === '#') break;
      if (language === 'qbasic' && ch === "'") break;

      if (ch === '"' || (ch === "'" && language !== 'qbasic')) {
        inStr = ch;
        continue;
      }
      codePart += ch;
      if (ch === '{') braceStack.push(lineNo);
      else if (ch === '}') {
        if (braceStack.length === 0) add(lineNo, "Unexpected closing '}' without matching '{'.");
        else braceStack.pop();
      } else if (ch === '(') parenStack.push(lineNo);
      else if (ch === ')') {
        if (parenStack.length === 0) add(lineNo, "Unexpected closing ')' without matching '('.");
        else parenStack.pop();
      } else if (ch === '[') bracketStack.push(lineNo);
      else if (ch === ']') {
        if (bracketStack.length === 0) add(lineNo, "Unexpected closing ']' without matching '['.");
        else bracketStack.pop();
      }
    }

    if (inStr) {
      add(lineNo, `Unclosed string literal (${inStr}).`);
    }

    const cleanTrim = codePart.trim();
    if (!cleanTrim) continue;

    // Java / C / C++ missing semicolon heuristic
    if (language === 'java' || language === 'c' || language === 'cpp') {
      const isControlOrHeader =
        /^(public|private|protected|class|interface|enum|static|void|if|else|for|while|do|switch|case|default|try|catch|finally|package|#|@)/.test(
          cleanTrim
        ) ||
        cleanTrim.endsWith('{') ||
        cleanTrim.endsWith('}') ||
        cleanTrim.endsWith(';') ||
        cleanTrim.endsWith(':') ||
        cleanTrim.endsWith(',') ||
        cleanTrim.startsWith('/*') ||
        cleanTrim.startsWith('*') ||
        cleanTrim.endsWith('*/');

      if (!isControlOrHeader) {
        // Likely a statement missing ';'
        if (
          /^(int|double|float|long|short|byte|char|boolean|String|return|System\.out|printf|cout|cin|scanf)\b/.test(
            cleanTrim
          ) ||
          /^[A-Za-z_]\w*\s*(=|\+\+|--|\+=|-=|\*=|\/=|\()/.test(cleanTrim)
        ) {
          add(lineNo, "Missing semicolon ';' at end of statement.");
        }
      }
    }

    // Python missing colon heuristic
    if (language === 'python') {
      if (
        /^(def|class|if|elif|else|for|while|try|except|finally|with)\b/.test(cleanTrim) &&
        !cleanTrim.endsWith(':')
      ) {
        add(lineNo, "Missing colon ':' at end of block header.");
      }
      if (/^print\s+["'(]/.test(cleanTrim) && !/^print\s*\(/.test(cleanTrim)) {
        add(lineNo, 'Python 3 requires parentheses in print(...).');
      }
    }
  }

  // Report unclosed opening delimiters
  for (const ln of braceStack.slice(-3)) {
    add(ln, "Unclosed '{' — missing matching '}'.");
  }
  for (const ln of parenStack.slice(-3)) {
    add(ln, "Unclosed '(' — missing matching ')'.");
  }
  for (const ln of bracketStack.slice(-3)) {
    add(ln, "Unclosed '[' — missing matching ']'.");
  }

  return diags.sort((a, b) => a.line - b.line);
}

/**
 * Extracts runtime/compile error line numbers from execution stderr output.
 */
export function extractErrorDiagnosticsFromStderr(
  stderr: string,
  code: string
): CodeDiagnostic[] {
  if (!stderr || !stderr.trim()) return [];
  const totalLines = Math.max(1, code.replace(/\r\n/g, '\n').split('\n').length);
  const diags: CodeDiagnostic[] = [];
  const seen = new Set<string>();
  const add = (line: number, message: string) => {
    const safeLine = Math.max(1, Math.min(totalLines, line));
    const key = `${safeLine}:${message}`;
    if (seen.has(key)) return;
    seen.add(key);
    diags.push({ line: safeLine, kind: 'runtime', message });
  };

  for (const rawLine of stderr.split(/\r?\n/)) {
    const msg = rawLine.trim();
    if (!msg) continue;

    // Match patterns: `line 12`, `:12:`, `.java:12`, `Line 12:`
    const lineMatch =
      msg.match(/\bline\s+(\d+)\b/i) ||
      msg.match(/\.(?:java|py|c|cpp|js|bas):(\d+)\b/i) ||
      msg.match(/:(\d+):\d*/);

    if (lineMatch) {
      const ln = parseInt(lineMatch[1], 10);
      if (Number.isFinite(ln) && ln >= 1) {
        add(ln, msg.slice(0, 180));
      }
    }
  }

  // Fallback: highlight line containing division by zero / null / index hints if no line matched
  if (diags.length === 0) {
    const codeLines = code.replace(/\r\n/g, '\n').split('\n');
    const isDivZero = /divis|zero|ArithmeticException/i.test(stderr);
    const isIndex = /IndexOutOfBounds|ArrayIndex|IndexError/i.test(stderr);
    const isParse = /NumberFormat|ValueError|InputMismatch|parseInt|parseDouble/i.test(stderr);

    for (let i = 0; i < codeLines.length; i++) {
      const l = codeLines[i];
      if (
        (isDivZero && /\/\s*(0|\w+)/.test(l) && !l.trim().startsWith('//')) ||
        (isIndex && /\[.*\]/.test(l)) ||
        (isParse && /(parseInt|parseDouble|nextInt|nextDouble|int\(|float\()/.test(l))
      ) {
        add(i + 1, stderr.split(/\r?\n/)[0]?.slice(0, 180) || 'Runtime error');
        break;
      }
    }
  }

  return diags.sort((a, b) => a.line - b.line);
}
