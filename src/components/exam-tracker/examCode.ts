import { ddMmYyyyToIso } from '../../lib/examLedgerSync';
import type { StatusMode, TypeScope } from './types';

const BOARD_CODE_MAP: Record<string, string> = {
  'ICSE(SUBJECTIVE)': 'IC',
  'ISC(SUBJECTIVE)': 'IS',
  'CBSE(SUBJECTIVE)': 'CB',
  'JEE Main(OBJECTIVE)': 'JM',
  'JEE Advanced(OBJECTIVE)': 'JA',
  'NEET UG(OBJECTIVE)': 'NT',
  'ISC(PRACTICAL)': 'IP',
  'CBSE(PRACTICAL)': 'CP',
};

const REVERSE_BOARD_MAP: Record<string, string> = Object.fromEntries(
  Object.entries(BOARD_CODE_MAP).map(([k, v]) => [v, k])
);

const SCOPE_CODE_MAP: Record<TypeScope, string> = {
  CHAPTER: 'C',
  MODULE: 'M',
  SUBJECT: 'S',
  HALF_SYLLABUS: 'H',
  FULL_SYLLABUS: 'F',
};

const REVERSE_SCOPE_MAP: Record<string, string> = {
  C: 'Chapter',
  M: 'Module',
  S: 'Subject',
  H: 'Half Syllabus',
  F: 'Full Syllabus',
};

const SUBJECT_CHAR_MAP: Record<string, string> = {
  Physics: 'P',
  Chemistry: 'C',
  Mathematics: 'M',
  Biology: 'B',
  English: 'E',
  'Computer Science': 'K',
  Economics: 'N',
  History: 'H',
  Geography: 'G',
  Science: 'S',
  'Social Studies': 'T',
};

const REVERSE_SUBJECT_CHAR: Record<string, string> = Object.fromEntries(
  Object.entries(SUBJECT_CHAR_MAP).map(([k, v]) => [v, k])
);

const MODE_CHAR_MAP: Record<StatusMode, string> = {
  ONLINE: 'O',
  OFFLINE: 'F',
  SELF_ASSESSMENT: 'S',
};

const REVERSE_MODE_CHAR: Record<string, string> = {
  O: 'Online',
  F: 'Offline',
  S: 'Self-Assessment',
};

function encodeClassToken(cls: string): string {
  const n = Number(cls);
  if (n === 10) return 'A';
  if (n === 11) return 'B';
  if (n === 12) return 'C';
  return String(Math.max(1, Math.min(9, Number.isFinite(n) ? n : 9)));
}

function decodeClassToken(tok: string): string {
  if (tok === 'A') return '10';
  if (tok === 'B') return '11';
  if (tok === 'C') return '12';
  return tok;
}

export function encodeClassPair(classes: string[]): string {
  const sorted = [...classes]
    .map((c) => Number(c))
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => a - b);
  if (sorted.length === 0) return '11';
  if (sorted.length === 1) return String(sorted[0]).padStart(2, '0').slice(-2);
  return `${encodeClassToken(String(sorted[0]))}${encodeClassToken(String(sorted[sorted.length - 1]))}`;
}

export function generateExamCode(params: {
  typeBoard: string;
  typeScope: TypeScope;
  classes: string[];
  subjects: string[];
  date: string; // DD-MM-YYYY
  statusMode: StatusMode;
  existingCodes?: string[];
}): string {
  const boardCode =
    BOARD_CODE_MAP[params.typeBoard] ||
    (params.typeBoard.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 2) || 'EX').padEnd(2, 'X');
  const scopeChar = SCOPE_CODE_MAP[params.typeScope] || 'M';
  const classPair = encodeClassPair(params.classes);
  const subjTokens = (params.subjects.length ? params.subjects : ['General'])
    .slice(0, 3)
    .map((s) => SUBJECT_CHAR_MAP[s] || s.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 1) || 'G')
    .join('');

  const iso = ddMmYyyyToIso(params.date) || new Date().toISOString().slice(0, 10);
  const yymmdd = `${iso.slice(2, 4)}${iso.slice(5, 7)}${iso.slice(8, 10)}`;
  const modeChar = MODE_CHAR_MAP[params.statusMode] || 'O';

  const prefix = `${boardCode}${scopeChar}${classPair}${subjTokens}${yymmdd}${modeChar}`.slice(0, 15);
  const existing = new Set((params.existingCodes || []).map((c) => c.toUpperCase()));
  const seqChars = '123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (const ch of seqChars) {
    const candidate = `${prefix}${ch}`.slice(0, 16);
    if (!existing.has(candidate.toUpperCase())) return candidate;
  }
  return `${prefix}1`.slice(0, 16);
}

export interface DecodedExamCode {
  valid: boolean;
  board: string;
  scope: string;
  classes: string;
  subjects: string[];
  dateFormatted: string;
  mode: string;
  sequence: string;
}

export function decodeExamCode(code: string): DecodedExamCode {
  const clean = String(code || '').trim().toUpperCase();
  if (clean.length < 13) {
    return {
      valid: false,
      board: clean.slice(0, 2) || 'Unknown',
      scope: 'Custom',
      classes: '-',
      subjects: [],
      dateFormatted: '-',
      mode: '-',
      sequence: '-',
    };
  }
  const boardRaw = clean.slice(0, 2);
  const scopeRaw = clean.slice(2, 3);
  const classRaw = clean.slice(3, 5);
  const tail = clean.slice(5); // [Subjects:1-3][YYMMDD:6][Mode:1][Seq:1]
  const seq = tail.slice(-1);
  const modeRaw = tail.slice(-2, -1);
  const yymmdd = tail.slice(-8, -2);
  const subjRaw = tail.slice(0, Math.max(1, tail.length - 8));

  let classDesc = classRaw;
  if (/^\d{2}$/.test(classRaw)) {
    classDesc = `Class ${Number(classRaw)}`;
  } else {
    classDesc = `Classes ${decodeClassToken(classRaw[0])}–${decodeClassToken(classRaw[1])}`;
  }

  const subjects = subjRaw.split('').map((c) => REVERSE_SUBJECT_CHAR[c] || c);
  const dateFormatted =
    /^\d{6}$/.test(yymmdd)
      ? `${yymmdd.slice(4, 6)}-${yymmdd.slice(2, 4)}-20${yymmdd.slice(0, 2)}`
      : yymmdd;

  return {
    valid: true,
    board: REVERSE_BOARD_MAP[boardRaw] || `${boardRaw} (Custom)`,
    scope: REVERSE_SCOPE_MAP[scopeRaw] || scopeRaw,
    classes: classDesc,
    subjects,
    dateFormatted,
    mode: REVERSE_MODE_CHAR[modeRaw] || modeRaw,
    sequence: seq,
  };
}
