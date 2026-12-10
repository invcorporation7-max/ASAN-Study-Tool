import type { GeneratedTestCase, ProgrammingLanguage } from '../../types/pdm';

interface InputSlot {
  varName: string;
  kind: 'int' | 'float' | 'boolean' | 'string' | 'char';
  loopDepth: 0 | 1 | 2;
  promptText: string;
  isDimension: boolean;
}

interface Bounds {
  min: number;
  max: number;
}

function seededRand(seed: number): () => number {
  let s = (seed >>> 0) || 42;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function detectProblemTheme(text: string): string {
  const t = text.toLowerCase();
  if (/symmetric|a\[i\]\[j\]\s*!=\s*a\[j\]\[i\]|transpose/.test(t)) return 'symmetric-matrix';
  if (/\[\s*\]\s*\[\s*\]|matrix|diagonal|row|col/.test(t)) return 'matrix-2d';
  if (/palindrome/.test(t)) return 'palindrome';
  if (/armstrong/.test(t)) return 'armstrong';
  if (/prime/.test(t)) return 'prime';
  if (/perfect\s*number|sum\s*of\s*factors/.test(t)) return 'perfect';
  if (/fibonacci/.test(t)) return 'fibonacci';
  if (/factorial|krishnamurthy|special\s*number/.test(t)) return 'factorial';
  if (/neon|spy|harshad|niven|automorphic/.test(t)) return 'special-digit';
  if (/sort|bubble|selection|binary\s*search|linear\s*search/.test(t)) return 'array-sort';
  if (/gcd|hcf|lcm/.test(t)) return 'gcd-lcm';
  if (/leap\s*year/.test(t)) return 'leap-year';
  if (/vowel|word|sentence|toggle|upper|lower/.test(t)) return 'string-proc';
  if (/switch\s*\(|menu|choice/.test(t)) return 'menu';
  return 'general';
}

function extractBounds(combinedText: string): Bounds {
  let min = 1;
  let max = 100;

  // Valid range guards e.g. m > 2 && m < 10
  const validGt = combinedText.match(/\b[A-Za-z]\w*\s*>\s*(-?\d+)/);
  const validLt = combinedText.match(/\b[A-Za-z]\w*\s*<\s*(-?\d+)/);
  if (validGt && validLt) {
    const a = Number(validGt[1]) + 1;
    const b = Number(validLt[1]) - 1;
    if (a <= b) return { min: a, max: b };
  }

  // Out-of-range guards e.g. m <= 2 || m >= 10
  const outGuard = combinedText.match(/\b[A-Za-z]\w*\s*<=?\s*(-?\d+)\s*(?:\|\||or)\s*[A-Za-z]\w*\s*>=?\s*(-?\d+)/i);
  if (outGuard) {
    const low = Number(outGuard[1]) + 1;
    const high = Number(outGuard[2]) - 1;
    if (low <= high) return { min: low, max: high };
  }

  // Chained inequalities e.g. 2 < M < 10
  const chained = combinedText.match(/(-?\d+)\s*<\s*[A-Za-z]\w*\s*<\s*(-?\d+)/);
  if (chained) {
    const low = Number(chained[1]) + 1;
    const high = Number(chained[2]) - 1;
    if (low <= high) return { min: low, max: high };
  }

  // Natural language "between A and B"
  const between = combinedText.match(/between\s+(-?\d+)\s+and\s+(-?\d+)/i);
  if (between) {
    const low = Number(between[1]);
    const high = Number(between[2]);
    if (low <= high) return { min: low, max: high };
  }

  return { min, max };
}

function extractInputSlots(code: string, language: ProgrammingLanguage): InputSlot[] {
  const slots: InputSlot[] = [];
  const lines = code.split(/\r?\n/);
  let loopDepth = 0;
  let lastPrompt = '';
  const braceLoopStack: boolean[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    if (language === 'java') {
      if (/\b(?:public|private|protected|static|void)\b.+\([^)]*\)\s*\{/.test(line)) {
        lastPrompt = '';
      }
      const pMatch = line.match(/System\.out\.print(?:ln)?\s*\(\s*"([^"]+)"/);
      if (pMatch) lastPrompt = pMatch[1];

      const opens = (line.match(/\{/g) || []).length;
      const closes = (line.match(/\}/g) || []).length;
      const isLoopLine = /\b(?:for|while)\s*\(/.test(line);
      for (let o = 0; o < opens; o++) {
        const mark = isLoopLine && o === 0;
        braceLoopStack.push(mark);
        if (mark) loopDepth++;
      }

      // Skip bare buffer flush: sc.nextLine();
      const flushOnly = /^[A-Za-z_]\w*\.nextLine\(\)\s*;$/.test(line);
      if (!flushOnly) {
        const readMatch = line.match(
          /([A-Za-z_]\w*(?:\s*\[[^\]]+\])*)\s*=\s*(?:Integer\.parseInt|Double\.parseDouble|Float\.parseFloat|[A-Za-z_]\w*\.(nextInt|nextLong|nextDouble|nextFloat|nextBoolean|nextLine|next|readLine))/
        );
        if (readMatch) {
          const varName = readMatch[1].replace(/\[.*\]/g, '').trim();
          const method = readMatch[2] || (line.includes('Double') ? 'nextDouble' : line.includes('Int') ? 'nextInt' : 'nextLine');
          let kind: InputSlot['kind'] = 'string';
          if (method === 'nextInt' || method === 'nextLong' || line.includes('parseInt')) kind = 'int';
          else if (method === 'nextDouble' || method === 'nextFloat' || line.includes('parseDouble')) kind = 'float';
          else if (method === 'nextBoolean') kind = 'boolean';
          else if (/\.charAt\s*\(/.test(line)) kind = 'char';

          const isDimension = /^(m|n|r|c|row|rows|col|cols|size|len|limit)$/i.test(varName) && loopDepth === 0;
          slots.push({
            varName,
            kind,
            loopDepth: Math.min(2, loopDepth) as 0 | 1 | 2,
            promptText: lastPrompt,
            isDimension,
          });
        }
      }

      for (let c = 0; c < closes; c++) {
        const wasLoop = braceLoopStack.pop();
        if (wasLoop) loopDepth = Math.max(0, loopDepth - 1);
      }
    } else if (language === 'python') {
      if (line.startsWith('def ')) lastPrompt = '';
      const indent = raw.search(/\S/);
      if (/^(for|while)\b/.test(line)) {
        loopDepth = Math.min(2, Math.max(1, Math.floor(indent / 4) + 1));
      } else if (indent === 0) {
        loopDepth = 0;
      }

      const pyRead = line.match(/([A-Za-z_]\w*)\s*=\s*(?:(int|float)\s*\(\s*)?input\s*\(([^)]*)\)/);
      if (pyRead) {
        const varName = pyRead[1];
        const cast = pyRead[2];
        const promptArg = pyRead[3].replace(/^["']|["']$/g, '').trim();
        const kind: InputSlot['kind'] = cast === 'int' ? 'int' : cast === 'float' ? 'float' : 'string';
        slots.push({
          varName,
          kind,
          loopDepth: Math.min(2, loopDepth) as 0 | 1 | 2,
          promptText: promptArg || lastPrompt,
          isDimension: /^(m|n|r|c|row|rows|col|cols|size|len|count)$/i.test(varName) && loopDepth === 0,
        });
      }
    } else {
      if (/^(FOR|WHILE|DO)\b/i.test(line)) loopDepth = Math.min(2, loopDepth + 1);
      if (/^(NEXT|WEND|LOOP)\b/i.test(line)) loopDepth = Math.max(0, loopDepth - 1);
      const qbIn = line.match(/^(?:LINE\s+)?INPUT\s+(?:"([^"]*)"\s*[;,]\s*)?([A-Za-z_]\w*\$?)/i);
      if (qbIn) {
        const promptArg = qbIn[1] || '';
        const varName = qbIn[2];
        slots.push({
          varName,
          kind: varName.endsWith('$') ? 'string' : 'int',
          loopDepth: Math.min(2, loopDepth) as 0 | 1 | 2,
          promptText: promptArg,
          isDimension: /^(m|n|r|c|size|len)$/i.test(varName) && loopDepth === 0,
        });
      }
    }
  }

  // Promote dimension reads ahead of loop reads for helper methods appearing above main
  const dims = slots.filter((s) => s.isDimension);
  const rest = slots.filter((s) => !s.isDimension);
  return [...dims, ...rest];
}

export function generateTestCaseSuite(params: {
  code: string;
  questionText: string;
  language: ProgrammingLanguage;
  seed: number;
}): GeneratedTestCase[] {
  const rng = seededRand(params.seed);
  const combined = `${params.questionText}\n${params.code}`;
  const theme = detectProblemTheme(combined);
  const bounds = extractBounds(combined);
  const slots = extractInputSlots(params.code, params.language);

  const buildInputFor = (mode: GeneratedTestCase['category']): string => {
    // Theme-specific high-intelligence inputs
    if (theme === 'symmetric-matrix' || theme === 'matrix-2d') {
      const m =
        mode === 'min-edge'
          ? Math.max(bounds.min, 2)
          : mode === 'max-edge'
            ? Math.min(bounds.max, 4)
            : mode === 'invalid-guard'
              ? Math.max(0, bounds.min - 1)
              : mode === 'random-valid'
                ? Math.min(bounds.max, bounds.min + 1 + Math.floor(rng() * 2))
                : 3;
      if (mode === 'invalid-guard') return String(m);
      const rows: number[][] = Array.from({ length: m }, () => Array(m).fill(0));
      for (let i = 0; i < m; i++) {
        for (let j = i; j < m; j++) {
          const val = mode === 'random-valid' ? 1 + Math.floor(rng() * 15) : i + j + 1;
          rows[i][j] = val;
          rows[j][i] = mode === 'alternate' && i !== j ? val + 2 : val;
        }
      }
      if (mode === 'alternate' && m >= 2) rows[0][1] += 3;
      return [String(m), ...rows.flat().map(String)].join('\n');
    }

    if (slots.length <= 1) {
      if (theme === 'prime') {
        if (mode === 'standard') return '13';
        if (mode === 'alternate') return '15';
        if (mode === 'min-edge') return String(Math.max(2, bounds.min));
        if (mode === 'max-edge') return String(bounds.max > 900 ? 97 : bounds.max);
        if (mode === 'invalid-guard') return String(bounds.min > 1 ? bounds.min - 1 : -5);
        const primes = [17, 29, 43, 71, 89, 101, 131];
        return String(primes[Math.floor(rng() * primes.length)]);
      }
      if (theme === 'palindrome') {
        if (mode === 'standard') return '121';
        if (mode === 'alternate') return '123';
        if (mode === 'min-edge') return String(Math.max(10, bounds.min));
        if (mode === 'max-edge') return String(Math.min(bounds.max, 999));
        if (mode === 'invalid-guard') return String(bounds.min - 1);
        return ['131', '242', '454', '1221'][Math.floor(rng() * 4)];
      }
      if (theme === 'armstrong') {
        if (mode === 'standard') return '153';
        if (mode === 'alternate') return '154';
        if (mode === 'min-edge') return '1';
        if (mode === 'max-edge') return '407';
        if (mode === 'invalid-guard') return '-1';
        return ['153', '370', '371', '407'][Math.floor(rng() * 4)];
      }
      if (theme === 'perfect') {
        if (mode === 'standard') return '28';
        if (mode === 'alternate') return '24';
        if (mode === 'min-edge') return '6';
        if (mode === 'max-edge') return '496';
        if (mode === 'invalid-guard') return '0';
        return rng() > 0.5 ? '28' : '6';
      }
      if (theme === 'leap-year') {
        if (mode === 'standard') return '2024';
        if (mode === 'alternate') return '2023';
        if (mode === 'min-edge') return '2000';
        if (mode === 'max-edge') return '2400';
        if (mode === 'invalid-guard') return '1900';
        return String(2020 + Math.floor(rng() * 10) * 4);
      }
    }

    // Slot-driven multi-line generator
    const out: string[] = [];
    let currentDim = mode === 'min-edge' ? Math.max(2, bounds.min) : mode === 'max-edge' ? Math.min(bounds.max, 6) : 4;
    if (mode === 'invalid-guard') {
      return String(bounds.min > 0 ? bounds.min - 1 : -1);
    }
    const effectiveSlots = slots.length > 0 ? slots : [{ varName: 'n', kind: 'int' as const, loopDepth: 0 as const, promptText: '', isDimension: false }];

    for (const s of effectiveSlots) {
      if (s.loopDepth === 0) {
        if (s.kind === 'string') {
          out.push(mode === 'alternate' ? 'HELLO WORLD' : mode === 'random-valid' ? 'PROGRAMMING' : 'COMPUTER');
        } else if (s.kind === 'char') {
          out.push(mode === 'alternate' ? 'Z' : 'A');
        } else if (s.kind === 'float') {
          out.push(mode === 'min-edge' ? '1.0' : mode === 'max-edge' ? '99.5' : (10 + rng() * 40).toFixed(1));
        } else {
          const val = s.isDimension
            ? currentDim
            : mode === 'min-edge'
              ? bounds.min
              : mode === 'max-edge'
                ? Math.min(bounds.max, 25)
                : mode === 'alternate'
                  ? Math.min(bounds.max, bounds.min + 2)
                  : Math.floor(bounds.min + rng() * Math.min(40, Math.max(1, bounds.max - bounds.min)));
          if (s.isDimension) currentDim = Math.max(1, Math.min(6, val));
          out.push(String(val));
        }
      } else {
        const repeat = s.loopDepth === 2 ? currentDim * currentDim : currentDim;
        for (let k = 0; k < repeat; k++) {
          if (s.kind === 'string') out.push(`Item${k + 1}`);
          else if (s.kind === 'float') out.push((5 + k * 2.5).toFixed(1));
          else out.push(String(mode === 'random-valid' ? 1 + Math.floor(rng() * 50) : (k + 1) * 5));
        }
      }
    }
    return out.join('\n');
  };

  return [
    {
      id: 'tc-standard',
      category: 'standard',
      title: 'Standard Valid Case',
      rationale: `Matches primary problem scenario (${theme.replace('-', ' ')}) cleanly.`,
      stdin: buildInputFor('standard'),
    },
    {
      id: 'tc-alternate',
      category: 'alternate',
      title: 'Alternate / Non-Match Case',
      rationale: 'Exercises the opposite conditional branch or negative check.',
      stdin: buildInputFor('alternate'),
    },
    {
      id: 'tc-min-edge',
      category: 'min-edge',
      title: 'Minimum Boundary Case',
      rationale: `Tests lower valid threshold (${bounds.min}).`,
      stdin: buildInputFor('min-edge'),
    },
    {
      id: 'tc-max-edge',
      category: 'max-edge',
      title: 'Upper Boundary Case',
      rationale: `Tests upper valid limit (${bounds.max}).`,
      stdin: buildInputFor('max-edge'),
    },
    {
      id: 'tc-invalid',
      category: 'invalid-guard',
      title: 'Out-of-Range Guard Case',
      rationale: 'Verifies input validation or error-handling message.',
      stdin: buildInputFor('invalid-guard'),
    },
    {
      id: 'tc-random',
      category: 'random-valid',
      title: 'Randomized Valid Case',
      rationale: `Seeded sample (seed #${params.seed}) for quick verification.`,
      stdin: buildInputFor('random-valid'),
    },
  ];
}
