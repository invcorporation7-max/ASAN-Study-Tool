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

const SUBJECT_CHAR_MAP: Record<string, string> = {
  Physics: '1',
  Chemistry: '2',
  Mathematics: '3',
  Biology: '4',
  English: '5',
  'Computer Science': '6',
  Economics: '7',
  History: '8',
  Geography: '9',
  Science: 'A',
  'Social Studies': 'B',
};

const REVERSE_SUBJECT_CHAR: Record<string, string> = Object.fromEntries(
  Object.entries(SUBJECT_CHAR_MAP).map(([k, v]) => [v, k])
);

export function encodeSubjectToken(subjects: string[]): string {
  if (!subjects || subjects.length === 0) return '3';
  if (subjects.length === 1) {
    const s = subjects[0].trim();
    for (const [k, v] of Object.entries(SUBJECT_CHAR_MAP)) {
      if (k.toLowerCase() === s.toLowerCase()) return v;
    }
    const lower = s.toLowerCase();
    if (lower.includes('phys')) return '1';
    if (lower.includes('chem')) return '2';
    if (lower.includes('math')) return '3';
    if (lower.includes('bio')) return '4';
    if (lower.includes('eng')) return '5';
    if (lower.includes('comp')) return '6';
    if (lower.includes('econ')) return '7';
    if (lower.includes('hist')) return '8';
    if (lower.includes('geog')) return '9';
    if (lower.includes('scien')) return 'A';
    if (lower.includes('social')) return 'B';
    return '*';
  }

  // Multi-subject combinations
  const lower = subjects.map((s) => s.toLowerCase().trim());
  const hasPhys = lower.some((s) => s.includes('phys'));
  const hasChem = lower.some((s) => s.includes('chem'));
  const hasMath = lower.some((s) => s.includes('math'));
  const hasBio = lower.some((s) => s.includes('bio'));
  const hasEng = lower.some((s) => s.includes('eng'));
  const hasCS = lower.some((s) => s.includes('comp'));
  const hasSci = lower.some((s) => s.includes('scien'));

  if (hasPhys && hasChem && hasMath && hasBio) return 'E'; // PCMB
  if (hasPhys && hasChem && hasMath) return 'C'; // PCM
  if (hasPhys && hasChem && hasBio) return 'D'; // PCB
  if (hasPhys && hasChem && lower.length === 2) return 'F'; // PC
  if (hasPhys && hasMath && lower.length === 2) return 'G'; // PM
  if (hasChem && hasMath && lower.length === 2) return 'H'; // CM
  if (hasBio && hasChem && lower.length === 2) return 'N'; // BC
  if (hasCS && hasMath) return 'P';
  if (hasSci && hasMath) return 'I';
  if (hasEng && hasMath && hasSci) return 'J';
  if (lower.some((s) => s.includes('hist')) && lower.some((s) => s.includes('geog'))) return 'K';

  return '*';
}

export function decodeSubjectToken(tok: string): string[] {
  const t = (tok || '').trim().toUpperCase();
  switch (t) {
    case '1': return ['Physics'];
    case '2': return ['Chemistry'];
    case '3': return ['Mathematics'];
    case '4': return ['Biology'];
    case '5': return ['English'];
    case '6': return ['Computer Science'];
    case '7': return ['Economics'];
    case '8': return ['History'];
    case '9': return ['Geography'];
    case 'A': return ['Science'];
    case 'B': return ['Social Studies'];
    case 'C': return ['Physics', 'Chemistry', 'Mathematics'];
    case 'D': return ['Physics', 'Chemistry', 'Biology'];
    case 'E': return ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
    case 'F': return ['Physics', 'Chemistry'];
    case 'G': return ['Physics', 'Mathematics'];
    case 'H': return ['Chemistry', 'Mathematics'];
    case 'I': return ['Science', 'Mathematics'];
    case 'J': return ['English', 'Mathematics', 'Science'];
    case 'K': return ['History', 'Geography', 'Social Studies'];
    case 'N': return ['Biology', 'Chemistry'];
    case 'P': return ['Computer Science', 'Mathematics'];
    case '*': return ['Custom Subject / Combo'];
    default: return [REVERSE_SUBJECT_CHAR[t] || `Subject ${t}`];
  }
}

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

export function encodeClassToken(classes: string[]): string {
  const nums = classes
    .map((c) => Number(c))
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => a - b);
  if (nums.length === 0) return '8';
  if (nums.length === 2 && nums[0] === 11 && nums[1] === 12) return 'A';
  if (nums.length === 2 && nums[0] === 9 && nums[1] === 10) return 'B';
  if (nums.length === 3 && nums[0] === 6 && nums[2] === 8) return 'C';
  if (nums.length === 3 && nums[0] === 3 && nums[2] === 5) return 'D';
  if (nums.length === 4 && nums[0] === 9 && nums[3] === 12) return 'E';
  const single = nums[nums.length - 1];
  const encodedVal = Math.max(1, Math.min(9, single - 3));
  return String(encodedVal);
}

export function decodeClassToken(tok: string): string {
  const t = String(tok || '').trim().toUpperCase();
  if (t === 'A') return 'Classes 11+12';
  if (t === 'B') return 'Classes 9+10';
  if (t === 'C') return 'Classes 6–8';
  if (t === 'D') return 'Classes 3–5';
  if (t === 'E') return 'Classes 9–12';
  const n = Number(t);
  if (Number.isFinite(n)) {
    return `Class ${n + 3}`;
  }
  return `Class ${t}`;
}

const MONTH_CHARS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
function encodeMonth(monthNum: number): string {
  const idx = Math.max(0, Math.min(11, monthNum - 1));
  return MONTH_CHARS[idx] || 'L';
}
function decodeMonth(ch: string): string {
  const idx = MONTH_CHARS.indexOf(ch.toUpperCase());
  return idx >= 0 ? String(idx + 1).padStart(2, '0') : '12';
}

const ALPHANUM_SEQ = '123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function encodeDay(dayNum: number): string {
  const idx = Math.max(0, Math.min(ALPHANUM_SEQ.length - 1, dayNum - 1));
  return ALPHANUM_SEQ[idx] || 'G';
}
function decodeDay(ch: string): string {
  const idx = ALPHANUM_SEQ.indexOf(ch.toUpperCase());
  return idx >= 0 ? String(idx + 1).padStart(2, '0') : '16';
}

const DURATION_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function encodeDuration(mins: number): string {
  const intervals = Math.max(0, Math.min(DURATION_CHARS.length - 1, Math.floor(mins / 15)));
  return DURATION_CHARS[intervals] || 'C';
}
function decodeDurationMins(ch: string): number {
  const c = ch.toUpperCase();
  if (c === 'D') return 180; // legacy alignment
  const idx = DURATION_CHARS.indexOf(c);
  return idx >= 0 ? idx * 15 : 180;
}

const CHAPTER_CHARS = '123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function encodeChapterCount(count: number): string {
  const c = Math.max(1, count || 1);
  const idx = Math.max(0, Math.min(CHAPTER_CHARS.length - 1, c - 1));
  return CHAPTER_CHARS[idx] || '1';
}
function decodeChapterCount(ch: string): number {
  const idx = CHAPTER_CHARS.indexOf(ch.toUpperCase());
  return idx >= 0 ? idx + 1 : 1;
}

export function parseTimeTo24Hour(timeStr: string): { hour: number; minute: number } {
  const clean = String(timeStr || '09:00').trim().toLowerCase();
  const isPm = clean.includes('pm') || clean.includes('p.m.');
  const isAm = clean.includes('am') || clean.includes('a.m.');
  const match = clean.match(/(\d{1,2})(?::(\d{1,2}))?/);
  if (!match) return { hour: 9, minute: 0 };
  let hour = parseInt(match[1], 10);
  const minute = match[2] ? parseInt(match[2], 10) : 0;
  if (isPm && hour < 12) hour += 12;
  if (isAm && hour === 12) hour = 0;
  return { hour: Math.max(0, Math.min(23, hour)), minute: Math.max(0, Math.min(59, minute)) };
}

function encodeSeating(timeStr: string, board: string): string {
  const { hour } = parseTimeTo24Hour(timeStr);
  const upperBoard = String(board || '').toUpperCase();

  // Special seating for JEE / Entrance formats
  if (upperBoard.includes('JEE') || upperBoard.includes('ADVANCED') || upperBoard.includes('MAIN')) {
    if (hour >= 8 && hour < 12) return 'A'; // 9:00 AM First Seating
    if (hour >= 13 && hour <= 17) return 'B'; // 2:30 PM / 3:30 PM Second Seating
  }

  // 2-hour window intervals starting at 5:00 AM (5-7, 7-9, 9-11, ... 21-23)
  if (hour < 5) return '1';
  if (hour >= 23) return '9';
  const slot = Math.floor((hour - 5) / 2) + 1;
  return String(Math.max(1, Math.min(9, slot)));
}

function decodeSeatingWindow(ch: string): string {
  const c = ch.toUpperCase();
  if (c === 'A') return 'JEE First Seating (9:00 AM)';
  if (c === 'B') return 'JEE Second Seating (2:30 PM / 3:30 PM)';
  const n = Number(c);
  if (Number.isFinite(n) && n >= 1 && n <= 9) {
    const startHour = 5 + (n - 1) * 2;
    const endHour = startHour + 2;
    return `Seating Window: ${String(startHour).padStart(2, '0')}:00 – ${String(endHour).padStart(2, '0')}:00`;
  }
  return `Seating Slot ${c}`;
}

export function generateExamCode(params: {
  typeBoard: string;
  typeScope: TypeScope;
  classes: string[];
  subjects: string[];
  date: string; // DD-MM-YYYY
  time?: string; // HH:MM or 12h like 3:30pm
  writingTime?: number;
  statusMode: StatusMode;
  syllabusCount?: number;
  existingCodes?: string[];
}): string {
  const boardCode =
    BOARD_CODE_MAP[params.typeBoard] ||
    (params.typeBoard.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 2) || 'EX').padEnd(2, 'X');

  const classChar = encodeClassToken(params.classes);
  const subjChar = encodeSubjectToken(params.subjects);

  const iso = ddMmYyyyToIso(params.date) || new Date().toISOString().slice(0, 10);
  const yy = iso.slice(2, 4);
  const monthNum = parseInt(iso.slice(5, 7), 10) || 12;
  const dayNum = parseInt(iso.slice(8, 10), 10) || 16;
  const monthChar = encodeMonth(monthNum);
  const dayChar = encodeDay(dayNum);

  const durationChar = encodeDuration(typeof params.writingTime === 'number' ? params.writingTime : 180);
  const chapterChar = encodeChapterCount(typeof params.syllabusCount === 'number' ? params.syllabusCount : 1);
  const modeChar = MODE_CHAR_MAP[params.statusMode] || 'F';
  const seatingChar = encodeSeating(params.time || '09:00', params.typeBoard);

  const part1 = `${boardCode}${classChar}${subjChar}`;
  const part2 = `${yy}${monthChar}${dayChar}`;
  const part3 = `${durationChar}${chapterChar}${modeChar}${seatingChar}`;

  const baseCode = `${part1}-${part2}-${part3}`;
  return baseCode;
}

export interface DecodedExamCode {
  valid: boolean;
  board: string;
  scope: string;
  classes: string;
  subjects: string[];
  dateFormatted: string;
  writingDurationMins: number;
  chaptersCount: number;
  mode: string;
  seatingDesc: string;
  rawCode: string;
}

export function decodeExamCode(code: string): DecodedExamCode {
  const clean = String(code || '').trim().toUpperCase();
  if (clean.length < 10) {
    return {
      valid: false,
      board: clean.slice(0, 2) || 'Unknown',
      scope: 'Custom',
      classes: '-',
      subjects: [],
      dateFormatted: '-',
      writingDurationMins: 180,
      chaptersCount: 10,
      mode: 'Offline',
      seatingDesc: '-',
      rawCode: clean,
    };
  }

  if (!clean.includes('-') && clean.length >= 13) {
    const boardRaw = clean.slice(0, 2);
    const classRaw = clean.slice(3, 5);
    const tail = clean.slice(5);
    const seq = tail.slice(-1);
    const modeRaw = tail.slice(-2, -1);
    const yymmdd = tail.slice(-8, -2);
    const subjRaw = tail.slice(0, Math.max(1, tail.length - 8));
    const subjects = subjRaw.split('').map((c) => REVERSE_SUBJECT_CHAR[c] || c);
    const dateFormatted =
      /^\d{6}$/.test(yymmdd)
        ? `${yymmdd.slice(4, 6)}-${yymmdd.slice(2, 4)}-20${yymmdd.slice(0, 2)}`
        : yymmdd;
    return {
      valid: true,
      board: REVERSE_BOARD_MAP[boardRaw] || `${boardRaw} (Legacy)`,
      scope: 'Module',
      classes: classRaw,
      subjects,
      dateFormatted,
      writingDurationMins: 180,
      chaptersCount: 10,
      mode: REVERSE_MODE_CHAR[modeRaw] || 'Offline',
      seatingDesc: `Sequence ${seq}`,
      rawCode: clean,
    };
  }

  const parts = clean.split('-');
  if (parts.length < 3) {
    return {
      valid: true,
      board: REVERSE_BOARD_MAP[clean.slice(0, 2)] || 'Custom Board',
      scope: 'Full Syllabus',
      classes: 'Class 11',
      subjects: ['Physics'],
      dateFormatted: '2026-12-16',
      writingDurationMins: 180,
      chaptersCount: 10,
      mode: 'Offline',
      seatingDesc: 'Standard Seating',
      rawCode: clean,
    };
  }

  const p1 = parts[0];
  const p2 = parts[1];
  const p3 = parts[2];

  const boardRaw = p1.slice(0, 2);
  const classChar = p1.slice(2, 3);
  const subjChar = p1.slice(3, 4);

  const yy = p2.slice(0, 2);
  const monthChar = p2.slice(2, 3);
  const dayChar = p2.slice(3, 4);

  const durationChar = p3.slice(0, 1);
  const chapterChar = p3.slice(1, 2);
  const modeChar = p3.slice(2, 3);
  const seatingChar = p3.slice(3, 4);

  const board = REVERSE_BOARD_MAP[boardRaw] || `${boardRaw} (Custom Board)`;
  const classes = decodeClassToken(classChar);
  const subjects = decodeSubjectToken(subjChar);
  const mm = decodeMonth(monthChar);
  const dd = decodeDay(dayChar);
  const dateFormatted = `${dd}-${mm}-20${yy}`;
  const writingDurationMins = decodeDurationMins(durationChar);
  const chaptersCount = decodeChapterCount(chapterChar);
  const mode = REVERSE_MODE_CHAR[modeChar] || 'Offline';
  const seatingDesc = decodeSeatingWindow(seatingChar);

  return {
    valid: true,
    board,
    scope: 'Full Syllabus / Practice',
    classes,
    subjects,
    dateFormatted,
    writingDurationMins,
    chaptersCount,
    mode,
    seatingDesc,
    rawCode: clean,
  };
}
