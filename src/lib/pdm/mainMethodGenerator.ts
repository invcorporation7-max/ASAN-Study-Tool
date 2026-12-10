import type {
  DetectedMethodInfo,
  MainMethodAnalysis,
  ProgrammingLanguage,
} from '../../types/pdm';

function parseParamList(raw: string): { name: string; type: string }[] {
  if (!raw.trim()) return [];
  return raw
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
    .map((seg, idx) => {
      const noDefault = seg.split('=')[0].trim();
      if (noDefault.includes(':')) {
        const [n, t] = noDefault.split(':').map((x) => x.trim());
        return { name: n || `arg${idx + 1}`, type: t || 'any' };
      }
      const parts = noDefault.split(/\s+/);
      if (parts.length >= 2) {
        return {
          name: parts[parts.length - 1].replace(/\[\]/g, ''),
          type: parts.slice(0, -1).join(' '),
        };
      }
      return { name: parts[0] || `arg${idx + 1}`, type: 'auto' };
    });
}

function smartSampleLiteral(name: string, type: string, language: ProgrammingLanguage): string {
  const n = name.toLowerCase();
  const t = type.toLowerCase();
  if (t.includes('[][]')) return language === 'java' ? 'new int[][]{{1,2},{2,1}}' : '[[1, 2], [2, 1]]';
  if (t.includes('[]') || t.includes('list')) return language === 'java' ? 'new int[]{12, 45, 7}' : '[12, 45, 7]';
  if (t.includes('boolean') || t === 'bool') return language === 'python' ? 'True' : 'true';
  if (t.includes('char')) return "'A'";
  if (t.includes('double') || t.includes('float')) return '12.5';
  if (t.includes('string') || t === 'str' || name.endsWith('$')) {
    if (n.includes('word') || n.includes('name')) return '"Computer"';
    if (n.includes('sent') || n.includes('str')) return '"Sample Input"';
    return '"ASAN"';
  }
  if (n.includes('year')) return '2024';
  if (n.includes('size') || n === 'm' || n === 'n') return '5';
  if (n.includes('age')) return '17';
  return '12';
}

export function analyzeProgramForMain(
  code: string,
  language: ProgrammingLanguage,
  preferredClassName = 'Solution'
): MainMethodAnalysis {
  const trimmed = code.trim();
  const methods: DetectedMethodInfo[] = [];
  const constructors: DetectedMethodInfo[] = [];
  const issues: string[] = [];

  if (language === 'java') {
    const classMatch = trimmed.match(/\bclass\s+([A-Za-z_]\w*)/);
    const hasMain = /\bpublic\s+static\s+void\s+main\s*\(\s*String\s*(?:\[\s*\]|\.\.\.)\s*[A-Za-z_]\w*\s*\)/.test(trimmed);
    const targetClassName = classMatch?.[1] || preferredClassName || 'Main';

    // Detect method & constructor signatures
    const sigRegex = /(?:^|\n)\s*(?:public|private|protected)?\s*(static\s+)?(?:([A-Za-z_][\w<>\[\]]*)\s+)?([A-Za-z_]\w*)\s*\(([^)]*)\)\s*(?:throws\s+[\w,\s]+)?\s*\{/g;
    let m: RegExpExecArray | null;
    while ((m = sigRegex.exec(trimmed)) !== null) {
      const isStatic = Boolean(m[1]);
      const retType = (m[2] || '').trim();
      const name = m[3];
      const paramsRaw = m[4] || '';
      if (['if', 'for', 'while', 'switch', 'catch'].includes(name)) continue;
      if (name === 'main') continue;
      const isConstructor = !retType && name === targetClassName;
      const info: DetectedMethodInfo = {
        id: `${targetClassName}.${name}.${methods.length + constructors.length}`,
        className: targetClassName,
        name,
        isStatic,
        isConstructor,
        returnType: isConstructor ? targetClassName : retType || 'void',
        params: parseParamList(paramsRaw),
        isInternalHelper: false,
        selected: true,
      };
      if (isConstructor) constructors.push(info);
      else methods.push(info);
    }

    // Detect internal helpers called inside other methods
    methods.forEach((fn) => {
      const callPattern = new RegExp(`\\b${fn.name}\\s*\\(`, 'g');
      const count = (trimmed.match(callPattern) || []).length;
      if (count >= 2) {
        fn.isInternalHelper = true;
        fn.selected = false;
      }
    });

    // Order sensibly: input/accept -> compute/check -> display/print
    const score = (n: string) => {
      const l = n.toLowerCase();
      if (/accept|input|read|get|fill/.test(l)) return 0;
      if (/calc|comp|check|sort|find|process/.test(l)) return 1;
      if (/disp|print|show|output/.test(l)) return 2;
      return 1;
    };
    methods.sort((a, b) => score(a.name) - score(b.name));

    const codeShape: MainMethodAnalysis['codeShape'] = !classMatch
      ? 'raw-snippet'
      : hasMain
        ? 'has-main'
        : 'missing-main';

    if (codeShape === 'raw-snippet') issues.push('Snippet lacks a enclosing class and main() method.');
    else if (codeShape === 'missing-main') issues.push(`Class "${targetClassName}" is missing public static void main(String[] args).`);

    return {
      language,
      codeShape,
      targetClassName,
      constructors,
      methods,
      hasMainAlready: hasMain,
      detectedIssues: issues,
    };
  }

  if (language === 'python') {
    const hasMain = /if\s+__name__\s*==\s*['"]__main__['"]\s*:/.test(trimmed);
    const lines = trimmed.split('\n');
    const classMatch = trimmed.match(/^class\s+([A-Za-z_]\w*)/m);
    const targetClassName = classMatch?.[1] || preferredClassName || 'Program';

    for (const line of lines) {
      const defM = line.match(/^\s*def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*:/);
      if (defM) {
        const name = defM[1];
        const params = parseParamList(defM[2]).filter((p) => p.name !== 'self');
        const isConstructor = name === '__init__';
        const info: DetectedMethodInfo = {
          id: `${targetClassName}.${name}.${methods.length}`,
          className: targetClassName,
          name,
          isStatic: !line.startsWith('    '),
          isConstructor,
          returnType: 'any',
          params,
          isInternalHelper: false,
          selected: name !== '__init__',
        };
        if (isConstructor) constructors.push(info);
        else methods.push(info);
      }
    }

    methods.forEach((fn) => {
      const count = (trimmed.match(new RegExp(`\\b${fn.name}\\s*\\(`, 'g')) || []).length;
      if (count >= 2 && fn.name !== 'main') {
        fn.isInternalHelper = true;
        fn.selected = false;
      }
    });

    const hasTopLevelCall = lines.some(
      (l) => !/^\s/.test(l) && /^[A-Za-z_]\w*\s*\(/.test(l.trim()) && !l.trim().startsWith('#')
    );

    const codeShape: MainMethodAnalysis['codeShape'] =
      hasMain || hasTopLevelCall ? 'has-main' : 'missing-main';
    if (codeShape === 'missing-main') {
      issues.push('Functions defined without if __name__ == "__main__": driver.');
    }
    return {
      language,
      codeShape,
      targetClassName,
      constructors,
      methods,
      hasMainAlready: hasMain,
      detectedIssues: issues,
    };
  }

  // QBasic
  const lines = trimmed.split('\n');
  const subRegex = /^(SUB|FUNCTION)\s+([A-Za-z_]\w*\$?)(?:\s*\(([^)]*)\))?/gim;
  let qm: RegExpExecArray | null;
  while ((qm = subRegex.exec(trimmed)) !== null) {
    methods.push({
      id: `qb.${qm[2]}.${methods.length}`,
      className: preferredClassName,
      name: qm[2],
      isStatic: true,
      isConstructor: false,
      returnType: qm[1].toUpperCase() === 'FUNCTION' ? 'NUMERIC' : 'SUB',
      params: parseParamList(qm[3] || ''),
      isInternalHelper: false,
      selected: true,
    });
  }
  const topLines = lines.filter(
    (l) => l.trim() && !/^(SUB|FUNCTION|END\s+SUB|END\s+FUNCTION|REM|')/i.test(l.trim())
  );
  const hasMain = methods.length === 0 || topLines.some((l) => /\b(CALL|PRINT|INPUT)\b/i.test(l));
  if (!hasMain) issues.push('SUB/FUNCTION procedures defined without a top-level driver call.');
  return {
    language,
    codeShape: hasMain ? 'has-main' : 'missing-main',
    targetClassName: preferredClassName,
    constructors: [],
    methods,
    hasMainAlready: hasMain,
    detectedIssues: issues,
  };
}

export function buildGeneratedMainDriver(params: {
  code: string;
  analysis: MainMethodAnalysis;
  selectedMethodIds: string[];
  inputStyle: 'interactive' | 'sample';
  wrapRawSnippet?: boolean;
  replaceExistingMain?: boolean;
}): string {
  const { code, analysis, selectedMethodIds, inputStyle, wrapRawSnippet = true, replaceExistingMain = true } = params;
  const chosenMethods = analysis.methods.filter((m) => selectedMethodIds.includes(m.id));
  const ctor = analysis.constructors[0];

  if (analysis.language === 'java') {
    const needsScanner = inputStyle === 'interactive' && (ctor?.params.length || chosenMethods.some((m) => m.params.length > 0));
    const lines: string[] = [];
    lines.push('    public static void main(String[] args) {');
    if (needsScanner) {
      lines.push('        Scanner sc = new Scanner(System.in);');
    }

    const ctorArgs: string[] = [];
    if (ctor) {
      ctor.params.forEach((p) => {
        if (inputStyle === 'interactive') {
          const v = `c_${p.name}`;
          const t = p.type.toLowerCase();
          lines.push(`        System.out.print("Enter ${p.name}: ");`);
          if (t.includes('double')) lines.push(`        double ${v} = sc.nextDouble();`);
          else if (t.includes('string')) lines.push(`        String ${v} = sc.nextLine();`);
          else lines.push(`        int ${v} = sc.nextInt();`);
          ctorArgs.push(v);
        } else {
          ctorArgs.push(smartSampleLiteral(p.name, p.type, 'java'));
        }
      });
    }

    const needsObj = Boolean(ctor) || chosenMethods.some((m) => !m.isStatic);
    if (needsObj) {
      lines.push(`        ${analysis.targetClassName} obj = new ${analysis.targetClassName}(${ctorArgs.join(', ')});`);
    }

    chosenMethods.forEach((fn) => {
      const callArgs: string[] = [];
      fn.params.forEach((p, idx) => {
        if (inputStyle === 'interactive') {
          const v = `${fn.name}_${p.name}_${idx}`;
          const t = p.type.toLowerCase();
          lines.push(`        System.out.print("Enter ${p.name}: ");`);
          if (t.includes('double')) lines.push(`        double ${v} = sc.nextDouble();`);
          else if (t.includes('float')) lines.push(`        float ${v} = sc.nextFloat();`);
          else if (t.includes('boolean')) lines.push(`        boolean ${v} = sc.nextBoolean();`);
          else if (t.includes('char')) lines.push(`        char ${v} = sc.next().charAt(0);`);
          else if (t.includes('string')) lines.push(`        String ${v} = sc.next();`);
          else lines.push(`        int ${v} = sc.nextInt();`);
          callArgs.push(v);
        } else {
          callArgs.push(smartSampleLiteral(p.name, p.type, 'java'));
        }
      });
      const receiver = fn.isStatic ? analysis.targetClassName : 'obj';
      const inv = `${receiver}.${fn.name}(${callArgs.join(', ')})`;
      if (fn.returnType && fn.returnType !== 'void') {
        lines.push(`        System.out.println("Result (${fn.name}): " + ${inv});`);
      } else {
        lines.push(`        ${inv};`);
      }
    });

    if (chosenMethods.length === 0) {
      lines.push(`        System.out.println("${analysis.targetClassName} ready.");`);
    }
    lines.push('    }');
    const mainBlock = lines.join('\n');

    let updated = code.trim();
    if (analysis.codeShape === 'raw-snippet' && wrapRawSnippet) {
      const indented = updated
        .split('\n')
        .map((l) => `    ${l}`)
        .join('\n');
      const importLine = updated.includes('import java.util') ? '' : 'import java.util.*;\n\n';
      return `${importLine}public class ${analysis.targetClassName} {\n${indented}\n\n${mainBlock}\n}\n`;
    }

    if (replaceExistingMain && analysis.hasMainAlready) {
      updated = updated.replace(
        /\n?\s*public\s+static\s+void\s+main\s*\([^)]*\)\s*\{[\s\S]*?\n\s*\}/,
        ''
      );
    }

    const needsImport = !updated.includes('import java.util') && (needsScanner || updated.includes('Scanner'));
    const prefix = needsImport ? 'import java.util.*;\n' : '';
    const lastBrace = updated.lastIndexOf('}');
    if (lastBrace >= 0) {
      return `${prefix}${updated.slice(0, lastBrace)}\n${mainBlock}\n${updated.slice(lastBrace)}`;
    }
    return `${prefix}${updated}\n${mainBlock}\n`;
  }

  if (analysis.language === 'python') {
    const driverLines = ['', 'if __name__ == "__main__":'];
    if (ctor) {
      const cArgs = ctor.params.map((p) =>
        inputStyle === 'interactive'
          ? `int(input("Enter ${p.name}: "))`
          : smartSampleLiteral(p.name, p.type, 'python')
      );
      driverLines.push(`    obj = ${analysis.targetClassName}(${cArgs.join(', ')})`);
    }
    chosenMethods.forEach((fn) => {
      const args = fn.params.map((p) => {
        if (inputStyle === 'interactive') {
          if (p.type.toLowerCase().includes('float')) return `float(input("Enter ${p.name}: "))`;
          if (p.type.toLowerCase().includes('str')) return `input("Enter ${p.name}: ")`;
          return `int(input("Enter ${p.name}: "))`;
        }
        return smartSampleLiteral(p.name, p.type, 'python');
      });
      const callStr = `${fn.name}(${args.join(', ')})`;
      if (fn.name === 'main') driverLines.push(`    ${callStr}`);
      else driverLines.push(`    res_${fn.name} = ${callStr}`, `    print("Output:", res_${fn.name})`);
    });
    if (chosenMethods.length === 0) driverLines.push('    print("Ready")');

    let cleaned = code.trim();
    if (replaceExistingMain && analysis.hasMainAlready) {
      cleaned = cleaned.replace(/\nif\s+__name__\s*==\s*['"]__main__['"]\s*:[\s\S]*$/, '');
    }
    return `${cleaned}\n${driverLines.join('\n')}\n`;
  }

  // QBasic driver
  const driver: string[] = ['CLS'];
  chosenMethods.forEach((fn) => {
    const args: string[] = [];
    fn.params.forEach((p) => {
      if (inputStyle === 'interactive') {
        driver.push(`INPUT "Enter ${p.name}: ", ${p.name}`);
        args.push(p.name);
      } else {
        args.push(smartSampleLiteral(p.name, p.type, 'qbasic'));
      }
    });
    if (fn.returnType === 'SUB') {
      driver.push(`CALL ${fn.name}(${args.join(', ')})`);
    } else {
      driver.push(`PRINT "Result = "; ${fn.name}(${args.join(', ')})`);
    }
  });
  driver.push('END');
  return `${driver.join('\n')}\n\n${code.trim()}\n`;
}
