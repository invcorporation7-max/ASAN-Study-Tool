export interface SyncedExamLedgerItem {
  id: string;
  name: string;
  code: string;
  class: string[];
  typeBoard: string;
  typeScope: string;
  subject: string[];
  date: string; // DD-MM-YYYY
  time: string; // HH:MM
  readingTime: number;
  writingTime: number;
  statusPhase: 'UPCOMING' | 'MISSED' | 'DONE';
  statusMode: 'ONLINE' | 'OFFLINE' | 'SELF_ASSESSMENT';
  centre: string;
  fullMarks: number | null;
  marksScored: number | null;
  syllabus: string[];
  reminderMinutesBefore: number | null;
  notes?: string;
}

export interface ArmedOnlineExamTimerPreset {
  examId: string;
  code: string;
  subject: string;
  paperName: string;
  examType: string;
  customExamType: string;
  readingMinutes: number;
  writingMinutes: number;
  seatingTime: string; // YYYY-MM-DDTHH:MM
  autoStart?: boolean;
  armedAt: string;
}

export const EXAM_LEDGER_CACHE_KEY = 'asan_exam_ledger_sync_cache_v1';
export const EXAM_LEDGER_UPDATED_EVENT = 'asan-exam-ledger-updated';
export const ARMED_EXAM_TIMER_KEY = 'asan_exam_ledger_armed_timer_v1';
export const EXAM_LEDGER_TIMER_ARMED_EVENT = 'asan-exam-ledger-timer-armed';

export function ddMmYyyyToIso(ddMmYyyy: string): string {
  const parts = String(ddMmYyyy || '').trim().split('-');
  if (parts.length !== 3) return '';
  const [dd, mm, yyyy] = parts;
  if (!dd || !mm || !yyyy || yyyy.length !== 4) return '';
  return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
}

export function isoToDdMmYyyy(isoDate: string): string {
  const parts = String(isoDate || '').trim().split('-');
  if (parts.length !== 3) return '';
  const [yyyy, mm, dd] = parts;
  if (!dd || !mm || !yyyy || yyyy.length !== 4) return '';
  return `${dd.padStart(2, '0')}-${mm.padStart(2, '0')}-${yyyy}`;
}

export function ddMmYyyyAndTimeToDateTimeLocal(ddMmYyyy: string, hhMm: string): string {
  const iso = ddMmYyyyToIso(ddMmYyyy);
  if (!iso) return '';
  const cleanTime = /^\d{2}:\d{2}/.test(String(hhMm || '').trim())
    ? String(hhMm).trim().slice(0, 5)
    : '09:00';
  return `${iso}T${cleanTime}`;
}

export function readCachedExamLedgerRecords(): SyncedExamLedgerItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(EXAM_LEDGER_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cleaned = (parsed as SyncedExamLedgerItem[]).filter(
      (item) => item && !String(item.id || '').startsWith('seed-exam-')
    );
    if (cleaned.length !== parsed.length) {
      window.localStorage.setItem(EXAM_LEDGER_CACHE_KEY, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch {
    return [];
  }
}

export function writeCachedExamLedgerRecords(records: SyncedExamLedgerItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    const filtered = records.filter((r) => r && !String(r.id || '').startsWith('seed-exam-'));
    const compact: SyncedExamLedgerItem[] = filtered.map((r) => ({
      id: String(r.id),
      name: String(r.name || ''),
      code: String(r.code || ''),
      class: Array.isArray(r.class) ? r.class : [],
      typeBoard: String(r.typeBoard || ''),
      typeScope: String(r.typeScope || ''),
      subject: Array.isArray(r.subject) ? r.subject : [],
      date: String(r.date || ''),
      time: String(r.time || ''),
      readingTime: Number(r.readingTime || 15),
      writingTime: Number(r.writingTime || 180),
      statusPhase: r.statusPhase === 'DONE' || r.statusPhase === 'MISSED' ? r.statusPhase : 'UPCOMING',
      statusMode:
        r.statusMode === 'OFFLINE' || r.statusMode === 'SELF_ASSESSMENT' ? r.statusMode : 'ONLINE',
      centre: String(r.centre || ''),
      fullMarks: typeof r.fullMarks === 'number' ? r.fullMarks : null,
      marksScored: typeof r.marksScored === 'number' ? r.marksScored : null,
      syllabus: Array.isArray(r.syllabus) ? r.syllabus : [],
      reminderMinutesBefore:
        typeof r.reminderMinutesBefore === 'number' ? r.reminderMinutesBefore : null,
      notes: typeof r.notes === 'string' ? r.notes : '',
    }));
    window.localStorage.setItem(EXAM_LEDGER_CACHE_KEY, JSON.stringify(compact));
    window.dispatchEvent(new CustomEvent(EXAM_LEDGER_UPDATED_EVENT, { detail: { records: compact } }));
  } catch {
    // ignore storage errors
  }
}

export function mapBoardToTimerExamType(typeBoard: string): { examType: string; customExamType: string } {
  const upper = String(typeBoard || '').toUpperCase();
  if (upper.includes('JEE') && upper.includes('ADV')) return { examType: 'JEE Advanced', customExamType: '' };
  if (upper.includes('JEE')) return { examType: 'JEE Main', customExamType: '' };
  if (upper.includes('NEET')) return { examType: 'NEET UG', customExamType: '' };
  if (upper.includes('ISC')) return { examType: 'ISC', customExamType: '' };
  if (upper.includes('ICSE')) return { examType: 'ICSE', customExamType: '' };
  if (upper.includes('CBSE')) return { examType: 'CBSE', customExamType: '' };
  return { examType: 'Custom', customExamType: typeBoard || 'Mock Exam' };
}

export function buildTimerPresetFromSyncedExam(
  exam: SyncedExamLedgerItem,
  autoStart = false
): ArmedOnlineExamTimerPreset {
  const mapped = mapBoardToTimerExamType(exam.typeBoard);
  return {
    examId: exam.id,
    code: exam.code,
    subject: exam.subject.join(', ') || 'General',
    paperName: `${exam.name}${exam.code ? ` (${exam.code})` : ''}`,
    examType: mapped.examType,
    customExamType: mapped.customExamType,
    readingMinutes: Math.max(0, Number(exam.readingTime || 15)),
    writingMinutes: Math.max(1, Number(exam.writingTime || 180)),
    seatingTime: ddMmYyyyAndTimeToDateTimeLocal(exam.date, exam.time),
    autoStart,
    armedAt: new Date().toISOString(),
  };
}

export function armOnlineExamTimerPreset(
  exam: SyncedExamLedgerItem,
  options?: { autoStart?: boolean }
): ArmedOnlineExamTimerPreset {
  const preset = buildTimerPresetFromSyncedExam(exam, Boolean(options?.autoStart));
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ARMED_EXAM_TIMER_KEY, JSON.stringify(preset));
      window.dispatchEvent(new CustomEvent(EXAM_LEDGER_TIMER_ARMED_EVENT, { detail: preset }));
    } catch {
      // ignore storage errors
    }
  }
  return preset;
}

export function consumeArmedOnlineExamTimer(): ArmedOnlineExamTimerPreset | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ARMED_EXAM_TIMER_KEY);
    if (!raw) return null;
    window.localStorage.removeItem(ARMED_EXAM_TIMER_KEY);
    const parsed = JSON.parse(raw) as ArmedOnlineExamTimerPreset;
    if (!parsed || !parsed.paperName) return null;
    return parsed;
  } catch {
    return null;
  }
}
