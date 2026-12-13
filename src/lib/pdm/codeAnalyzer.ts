import type {
  AutoDetectCompletionPrefs,
  ProgramQuestionItem,
  ProgrammingLanguage,
  TaskStatus,
  VariableRow,
} from '../../types/pdm';

function inferVarDescription(name: string, scope: VariableRow['scope'], comment?: string): string {
  if (comment && comment.trim().length > 1) return comment.trim();
  const n = name.toLowerCase();
  if (n === 'i' || n === 'j' || n === 'k') return `Loop counter variable (${name})`;
  if (n === 'sc' || n === 'br' || n === 'reader') return 'Input stream reader object';
  if (n.includes('sum') || n.includes('tot')) return 'Accumulates computed total';
  if (n.includes('count') || n === 'cnt' || n === 'c') return 'Counts matching elements/iterations';
  if (n.includes('flag') || n.startsWith('is') || n === 'sym' || n === 'found')
    return 'Boolean state indicator flag';
  if (n.includes('rev')) return 'Stores reversed digits or characters';
  if (n.includes('temp') || n === 'tmp') return 'Temporary working value';
  if (n === 'n' || n === 'num' || n === 'm') return 'Input size or candidate value';
  if (n === 'arr' || n === 'a' || n.includes('mat')) return 'Array / matrix data container';
  if (scope === 'Constructor') return `Constructor argument '${name}'`;
  if (scope === 'Method') return `Method parameter '${name}'`;
  return `Stores value of '${name}'`;
}

export function extractVdtForClass(code: string, language: ProgrammingLanguage): VariableRow[] {
  const rows: VariableRow[] = [];
  const seen = new Set<string>();
  const addRow = (
    name: string,
    dataType: string,
    scope: VariableRow['scope'],
    comment?: string
  ) => {
    const clean = name.trim();
    if (!clean || !/^[A-Za-z_][A-Za-z0-9_$]*$/.test(clean)) return;
    if (['args', 'true', 'false', 'null', 'none', 'self', 'this', 'return'].includes(clean.toLowerCase())) {
      return;
    }
    const key = `${clean}::${scope}`;
    if (seen.has(key)) return;
    seen.add(key);
    rows.push({
      id: `vdt-${clean}-${scope}-${rows.length}`,
      name: clean,
      dataType: dataType.trim() || 'auto',
      scope,
      description: inferVarDescription(clean, scope, comment),
    });
  };

  const lines = code.split(/\r?\n/);

  if (language === 'java') {
    let braceDepth = 0;
    let inMethod = false;
    lines.forEach((rawLine) => {
      const commentMatch = rawLine.match(/\/\/(.*)$/);
      const inlineComment = commentMatch ? commentMatch[1].trim() : undefined;
      const line = rawLine.replace(/\/\/.*$/, '').trim();
      if (!line) return;

      // Method / Constructor signature parameters
      const sigMatch = line.match(
        /^(?:public|private|protected)?\s*(?:static\s+)?(?:([A-Za-z_][\w<>\[\]]*)\s+)?([A-Za-z_]\w*)\s*\(([^)]*)\)\s*(?:throws\s+[\w,\s]+)?\s*\{?/
      );
      if (sigMatch && !/^(if|for|while|switch|catch)\b/.test(line)) {
        const retOrVoid = sigMatch[1];
        const paramsRaw = sigMatch[3].trim();
        const isCtor = !retOrVoid;
        if (paramsRaw) {
          paramsRaw.split(',').forEach((p) => {
            const parts = p.trim().split(/\s+/);
            if (parts.length >= 2) {
              const pname = parts[parts.length - 1].replace(/\[\]/g, '');
              const ptype = parts.slice(0, -1).join(' ');
              if (pname !== 'args') {
                addRow(pname, ptype, isCtor ? 'Constructor' : 'Method', inlineComment);
              }
            }
          });
        }
        inMethod = true;
      }

      // For-loop declarations: for (int i = 0; ...)
      const forMatch = line.match(
        /^for\s*\(\s*(int|long|double|float|char|short|byte)\s+([A-Za-z_]\w*)/
      );
      if (forMatch) {
        addRow(forMatch[2], forMatch[1], 'Loop', inlineComment);
      }

      // Standard variable declaration(s): int a = 0, b; or int[][] mat = ...
      const declMatch = line.match(
        /^(?:final\s+|static\s+|private\s+|public\s+|protected\s+)*(int|long|double|float|boolean|char|short|byte|String|Scanner|BufferedReader|StringBuffer|StringBuilder|StringTokenizer)(?:\s*\[\s*\])*\s+(.+);$/
      );
      if (declMatch) {
        const baseType = declMatch[1] + (line.includes('[][]') ? '[][]' : line.includes('[]') ? '[]' : '');
        const rhsParts = declMatch[2].split(',');
        rhsParts.forEach((seg) => {
          const left = seg.split('=')[0].trim().replace(/\[\]/g, '');
          if (left && /^[A-Za-z_]\w*$/.test(left)) {
            const scope: VariableRow['scope'] = braceDepth <= 1 && !inMethod ? 'Field' : 'Local';
            addRow(left, baseType, scope, inlineComment);
          }
        });
      }

      const opens = (line.match(/\{/g) || []).length;
      const closes = (line.match(/\}/g) || []).length;
      braceDepth = Math.max(0, braceDepth + opens - closes);
      if (braceDepth <= 1) inMethod = false;
    });
  } else if (language === 'python') {
    // Stack of active blocks: { type: 'class' | 'def', name: string, indent: number }
    const scopeStack: { type: 'class' | 'def'; name: string; indent: number }[] = [];

    const inferPyExprType = (expr: string): string => {
      const e = expr.trim();
      if (!e) return 'object';
      if (/^int\s*\(/.test(e) || /^-?\d+$/.test(e) || /\b(?:len|ord|count|index)\s*\(/.test(e)) return 'int';
      if (/^float\s*\(/.test(e) || /^-?\d+\.\d+$/.test(e) || /\b(?:math\.(?:sqrt|sin|cos|tan|log|exp)|pow)\s*\(/.test(e) || (/\d+\s*\/\s*\d+/.test(e) && !/\/\//.test(e))) return 'float';
      if (/^(?:True|False)\b/.test(e) || /^(?:not\s+|\S+\s+(?:==|!=|<|>|<=|>=|in|not in|is)\s+)/.test(e)) return 'bool';
      if (/^["']/.test(e) || /^f["']/.test(e) || /^str\s*\(/.test(e) || /^input\s*\(/.test(e) || /\.(?:strip|lower|upper|title|replace|format)\s*\(/.test(e)) return 'str';
      if (/^\[.*\]$/.test(e) || /^list\s*\(/.test(e)) return 'list';
      if (/^\{.*:.*\}$/.test(e) || /^dict\s*\(/.test(e)) return 'dict';
      if (/^\{.*\}$/.test(e) || /^set\s*\(/.test(e)) return 'set';
      if (/^\(.*\)$/.test(e) || /^tuple\s*\(/.test(e)) return 'tuple';
      if (/\/\//.test(e) || /%/.test(e)) return 'int';
      return 'object';
    };

    lines.forEach((rawLine) => {
      const commentMatch = rawLine.match(/#(.*)$/);
      const inlineComment = commentMatch ? commentMatch[1].trim() : undefined;
      const indent = rawLine.search(/\S/);
      const line = rawLine.replace(/#.*$/, '').trim();
      if (!line || indent < 0) return;

      // Pop blocks from scopeStack when indentation returns or decreases
      while (scopeStack.length > 0 && indent <= scopeStack[scopeStack.length - 1].indent) {
        scopeStack.pop();
      }

      const currentClass = [...scopeStack].reverse().find((s) => s.type === 'class');
      const currentDef = [...scopeStack].reverse().find((s) => s.type === 'def');

      // Class definition: class ClassName(Base):
      const classMatch = line.match(/^class\s+([A-Za-z_]\w*)(?:\([^)]*\))?\s*:/);
      if (classMatch) {
        scopeStack.push({ type: 'class', name: classMatch[1], indent });
        return;
      }

      // Method / Function definition: def func(self, a: int, b = 10):
      const defMatch = line.match(/^def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*(?:->\s*[^:]+)?\s*:/);
      if (defMatch) {
        const fnName = defMatch[1];
        scopeStack.push({ type: 'def', name: fnName, indent });
        const paramsRaw = defMatch[2].trim();
        if (paramsRaw) {
          paramsRaw.split(',').forEach((p) => {
            const cleanParam = p.trim();
            if (!cleanParam || cleanParam === 'self' || cleanParam === 'cls' || cleanParam.startsWith('*')) return;
            const name = cleanParam.split(':')[0].split('=')[0].trim();
            let hintedType = 'any';
            if (cleanParam.includes(':')) {
              hintedType = cleanParam.split(':')[1].split('=')[0].trim();
            } else if (cleanParam.includes('=')) {
              const defVal = cleanParam.split('=')[1].trim();
              hintedType = inferPyExprType(defVal);
            }
            const paramScope: VariableRow['scope'] =
              Boolean(currentClass) && fnName === '__init__' ? 'Constructor' : 'Method';
            addRow(name, hintedType, paramScope, inlineComment);
          });
        }
        return;
      }

      // For loop iteration variables: for i in range(...) / for k, v in dict.items():
      const forMatch = line.match(/^for\s+([A-Za-z_][\w,\s]*)\s+in\s+(.+):/);
      if (forMatch) {
        const iterExpr = forMatch[2].trim();
        const loopType = /^range\s*\(/.test(iterExpr)
          ? 'int'
          : /^(?:["']|f["']|str\s*\()/.test(iterExpr)
            ? 'str'
            : 'iter';
        forMatch[1].split(',').forEach((v) => {
          const varName = v.trim();
          if (varName) addRow(varName, loopType, 'Loop', inlineComment);
        });
        return;
      }

      // Instance variable assignment: self.attribute = ... or self.attribute: type = ...
      const selfAssignMatch = line.match(/^self\.([A-Za-z_]\w*)\s*(?::\s*([A-Za-z_\[\], ]+))?\s*=\s*(.+)$/);
      if (selfAssignMatch) {
        const [, varName, typeHint, expr] = selfAssignMatch;
        const inferredType = typeHint ? typeHint.trim() : inferPyExprType(expr);
        addRow(varName, inferredType, 'Field', inlineComment);
        return;
      }

      // Map unpacking: a, b = map(int, input().split())
      const mapAssignMatch = line.match(/^([A-Za-z_][\w,\s]*)\s*=\s*map\s*\(\s*(int|float|str)\s*,\s*input\s*\(\s*\)\.split\s*\(\s*\)\s*\)/);
      if (mapAssignMatch) {
        const typeStr = mapAssignMatch[2];
        const varScope: VariableRow['scope'] = currentDef ? 'Local' : currentClass ? 'Field' : 'Global';
        mapAssignMatch[1].split(',').forEach((v) => {
          const varName = v.trim();
          if (varName) addRow(varName, typeStr, varScope, inlineComment);
        });
        return;
      }

      // Standard variable assignment or type annotation: x = ... or x: int = ... or x, y = 1, 2
      const assignMatch = line.match(/^([A-Za-z_][\w,\s]*)\s*(?::\s*([A-Za-z_\[\], ]+))?\s*=\s*(.+)$/);
      if (assignMatch && !/^(?:if|elif|while|assert|return)\b/.test(line)) {
        const [, rawTargets, typeHint, expr] = assignMatch;
        const targets = rawTargets.split(',').map((t) => t.trim()).filter(Boolean);
        const inferredType = typeHint ? typeHint.trim() : inferPyExprType(expr);
        const varScope: VariableRow['scope'] = currentDef ? 'Local' : currentClass ? 'Field' : 'Global';

        targets.forEach((varName) => {
          if (!varName.startsWith('self.') && !varName.includes('[')) {
            addRow(varName, inferredType, varScope, inlineComment);
          }
        });
      }
    });
  } else {
    // QBasic
    lines.forEach((rawLine) => {
      const commentMatch = rawLine.match(/(?:REM\s+|')(.*)$/i);
      const inlineComment = commentMatch ? commentMatch[1].trim() : undefined;
      const line = rawLine.replace(/'.*$/, '').replace(/^\s*REM\b.*$/i, '').trim();
      if (!line) return;
      const dimMatch = line.match(/^DIM\s+(?:SHARED\s+)?(.+)$/i);
      if (dimMatch) {
        dimMatch[1].split(',').forEach((seg) => {
          const m = seg.trim().match(/^([A-Za-z_]\w*\$?)(?:\(([^)]*)\))?(?:\s+AS\s+([A-Za-z]+))?/i);
          if (m) {
            const varName = m[1];
            const isArr = Boolean(m[2]);
            const qbType = m[3] || (varName.endsWith('$') ? 'STRING' : 'NUMERIC');
            addRow(varName.replace(/\$$/, ''), isArr ? `${qbType} ARRAY` : qbType, 'Global', inlineComment);
          }
        });
        return;
      }
      const forMatch = line.match(/^FOR\s+([A-Za-z_]\w*)\s*=/i);
      if (forMatch) {
        addRow(forMatch[1], 'INTEGER', 'Loop', inlineComment);
        return;
      }
      const inputMatch = line.match(/^(?:LINE\s+)?INPUT\s+(?:[^;"]+;\s*|[^,]+,\s*)?(.+)$/i);
      if (inputMatch) {
        inputMatch[1].split(',').forEach((v) => {
          const clean = v.trim();
          const dtype = clean.endsWith('$') ? 'STRING' : 'NUMERIC';
          addRow(clean.replace(/\$$/, ''), dtype, 'Local', inlineComment);
        });
        return;
      }
      const letMatch = line.match(/^(?:LET\s+)?([A-Za-z_]\w*\$?)\s*=\s*(.+)$/i);
      if (letMatch && !/^(IF|ELSEIF|WHILE|PRINT)\b/i.test(letMatch[1])) {
        const clean = letMatch[1];
        const dtype = clean.endsWith('$') || letMatch[2].trim().startsWith('"') ? 'STRING' : 'NUMERIC';
        addRow(clean.replace(/\$$/, ''), dtype, 'Local', inlineComment);
      }
    });
  }

  return rows;
}

export function countInlineComments(code: string, language: ProgrammingLanguage): number {
  const lines = code.split(/\r?\n/);
  let count = 0;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (language === 'java') {
      if (trimmed.includes('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) count += 1;
    } else if (language === 'python') {
      if (trimmed.includes('#')) count += 1;
    } else {
      if (/^REM\b/i.test(trimmed) || trimmed.includes("'")) count += 1;
    }
  }
  return count;
}

export function evaluateCompletionAutoDetect(
  item: ProgramQuestionItem,
  prefs: AutoDetectCompletionPrefs
): Partial<Record<'vdt' | 'output' | 'comments', TaskStatus>> {
  if (!prefs.enabled) return {};
  const updates: Partial<Record<'vdt' | 'output' | 'comments', TaskStatus>> = {};

  if (prefs.vdt) {
    const allSatisfied = item.classes.every((cls) => {
      const code = item.programsByClass[cls.id] || '';
      const expectedVars = extractVdtForClass(code, item.language);
      const rows = item.vdtByClass[cls.id] || [];
      if (rows.length === 0) return false;
      const validRows = rows.every(
        (r) => r.name.trim() !== '' && r.dataType.trim() !== '' && r.description.trim() !== ''
      );
      if (!validRows) return false;
      return expectedVars.every((ev) =>
        rows.some((r) => r.name.trim().toLowerCase() === ev.name.trim().toLowerCase())
      );
    });
    updates.vdt = allSatisfied ? 'DONE' : 'PENDING';
  }

  if (prefs.output) {
    const hasCleanExec =
      Boolean(item.executedOutput) &&
      item.executedOutput!.exitCode === 0 &&
      (item.executedOutput!.stdout.trim().length > 0 || item.executedOutput!.segments.length > 0);
    const hasScreenshot = item.outputImages.length >= 1;
    const hasManualText = item.outputText.trim().length > 0;
    updates.output = hasCleanExec || hasScreenshot || hasManualText ? 'DONE' : 'PENDING';
  }

  if (prefs.comments) {
    const hasCommentsText = item.commentsText.trim().length > 0;
    const threshold = item.language === 'qbasic' ? 3 : 5;
    const meetsInlineThreshold = item.classes.every(
      (cls) => countInlineComments(item.programsByClass[cls.id] || '', item.language) >= threshold
    );
    updates.comments = hasCommentsText || meetsInlineThreshold ? 'DONE' : 'PENDING';
  }

  return updates;
}
