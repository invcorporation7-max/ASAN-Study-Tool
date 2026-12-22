import { apiUrl, getActiveAuthToken, isExpressBackendAvailable } from './api';

export interface SyncedExamLedgerItem {
  id: string;
  name: string;
  code: string;
  class: string[];
  typeBoard: string;
  typeScope: string;
  type?: string;
  subject: string[];
  date: string; // DD-MM-YYYY
  time: string; // HH:MM
  readingTime: number;
  writingTime: number;
  statusPhase: 'UPCOMING' | 'MISSED' | 'DONE';
  statusMode: 'ONLINE' | 'OFFLINE' | 'SELF_ASSESSMENT';
  status?: string;
  centre: string;
  fullMarks: number | null;
  marksScored: number | null;
  syllabus: string[];
  chapterWeightages?: Record<string, number>;
  mistakeChapters?: string[];
  mistakeConcepts?: Array<{ chapter: string; concept: string; isCustom?: boolean }>;
  reminderMinutesBefore: number | null;
  notes?: string;
  qp?: unknown;
  as?: unknown;
  cf?: unknown;
  ak?: unknown;
  updatedAt?: string;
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
export const EXAM_LEDGER_PENDING_KEY = 'asan_exam_ledger_pending_sync_v1';
export const EXAM_LEDGER_DELETED_KEY = 'asan_exam_ledger_deleted_ids_v1';
export const EXAM_LEDGER_UPDATED_EVENT = 'asan-exam-ledger-updated';
export const ARMED_EXAM_TIMER_KEY = 'asan_exam_ledger_armed_timer_v1';
export const EXAM_LEDGER_TIMER_ARMED_EVENT = 'asan-exam-ledger-timer-armed';

export async function examLedgerFetch(
  path: string,
  init: RequestInit = {}
): Promise<Response | null> {
  const expressUp = await isExpressBackendAvailable();
  if (!expressUp) return null;

  const sendWithToken = async (forceRefresh: boolean) => {
    const token = await getActiveAuthToken(forceRefresh);
    const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;
    const headers: Record<string, string> = {
      ...(!isFormData ? { 'Content-Type': 'application/json' } : {}),
      ...((init.headers as Record<string, string> | undefined) || {}),
      ...(token && !token.startsWith('inbuilt.') ? { Authorization: `Bearer ${token}` } : {}),
    };
    return fetch(apiUrl(path), {
      credentials: 'include',
      ...init,
      headers,
    });
  };

  let res = await sendWithToken(false);
  if (res.status === 401) {
    res = await sendWithToken(true);
  }
  return res;
}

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

export function normalizeSyncedExamItem(raw: Partial<SyncedExamLedgerItem>): SyncedExamLedgerItem {
  const phase =
    raw.statusPhase === 'DONE' || raw.statusPhase === 'MISSED' ? raw.statusPhase : 'UPCOMING';
  const mode =
    raw.statusMode === 'OFFLINE' || raw.statusMode === 'SELF_ASSESSMENT'
      ? raw.statusMode
      : 'ONLINE';
  const typeBoard = String(raw.typeBoard || 'JEE Main(OBJECTIVE)');
  const typeScope = String(raw.typeScope || 'MODULE');
  return {
    id: String(raw.id || `ex-${Date.now().toString(36)}`),
    name: String(raw.name || 'Untitled Exam'),
    code: String(raw.code || ''),
    class: Array.isArray(raw.class) ? raw.class.map(String) : ['11'],
    typeBoard,
    typeScope,
    type: String(raw.type || `${typeBoard} ${typeScope}`),
    subject: Array.isArray(raw.subject) && raw.subject.length > 0 ? raw.subject.map(String) : ['General'],
    date: String(raw.date || isoToDdMmYyyy(new Date().toISOString().slice(0, 10))),
    time: String(raw.time || '09:00'),
    readingTime: Math.max(0, Number(raw.readingTime ?? 15)),
    writingTime: Math.max(1, Number(raw.writingTime ?? 180)),
    statusPhase: phase,
    statusMode: mode,
    status: String(raw.status || `${phase} ${mode}`),
    centre: String(raw.centre || 'Online Proctored Portal'),
    fullMarks: typeof raw.fullMarks === 'number' ? raw.fullMarks : null,
    marksScored: typeof raw.marksScored === 'number' ? raw.marksScored : null,
    syllabus: Array.isArray(raw.syllabus) ? raw.syllabus.map(String) : [],
    reminderMinutesBefore:
      typeof raw.reminderMinutesBefore === 'number' ? raw.reminderMinutesBefore : null,
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    qp: raw.qp ?? null,
    as: raw.as ?? null,
    cf: raw.cf ?? null,
    ak: raw.ak ?? null,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

export function readPendingExamSyncIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(EXAM_LEDGER_PENDING_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function markPendingExamSyncId(id: string, pending: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    const set = new Set(readPendingExamSyncIds());
    if (pending) set.add(id);
    else set.delete(id);
    window.localStorage.setItem(EXAM_LEDGER_PENDING_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // ignore
  }
}

export function readDeletedExamIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(EXAM_LEDGER_DELETED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function markDeletedExamId(id: string, deleted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    const set = new Set(readDeletedExamIds());
    if (deleted) set.add(id);
    else set.delete(id);
    window.localStorage.setItem(
      EXAM_LEDGER_DELETED_KEY,
      JSON.stringify(Array.from(set).slice(-300))
    );
  } catch {
    // ignore
  }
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
    const compact: SyncedExamLedgerItem[] = filtered.map((r) => normalizeSyncedExamItem(r));
    window.localStorage.setItem(EXAM_LEDGER_CACHE_KEY, JSON.stringify(compact));
    window.dispatchEvent(new CustomEvent(EXAM_LEDGER_UPDATED_EVENT, { detail: { records: compact } }));
  } catch {
    // ignore storage errors
  }
}

export async function fetchCanonicalLedgerExams(): Promise<SyncedExamLedgerItem[] | null> {
  try {
    const res = await examLedgerFetch('/api/exam-ledger/exams');
    if (!res || !res.ok) return null;
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return null;
    const data = (await res.json()) as {
      exams?: SyncedExamLedgerItem[];
      records?: SyncedExamLedgerItem[];
    };
    const rawList = Array.isArray(data?.exams)
      ? data.exams
      : Array.isArray(data?.records)
        ? data.records
        : null;
    if (!rawList) return null;
    const deletedSet = new Set(readDeletedExamIds());
    const pendingSet = new Set(readPendingExamSyncIds());
    const clean = rawList
      .filter((item) => item && !String(item.id || '').startsWith('seed-exam-') && !deletedSet.has(item.id))
      .map((item) => normalizeSyncedExamItem(item));

    const remoteIds = new Set(clean.map((item) => item.id));
    const localCached = readCachedExamLedgerRecords();
    const toPreserve = localCached.filter(
      (item) =>
        !remoteIds.has(item.id) &&
        !deletedSet.has(item.id) &&
        (pendingSet.has(item.id) || clean.length === 0)
    );

    const reconciled = [...toPreserve, ...clean];
    writeCachedExamLedgerRecords(reconciled);

    for (const ex of toPreserve) {
      void examLedgerFetch('/api/exam-ledger/exams', {
        method: 'POST',
        body: JSON.stringify(ex),
      })
        .then((r) => {
          if (r && r.ok) markPendingExamSyncId(ex.id, false);
        })
        .catch(() => {});
    }

    return reconciled;
  } catch {
    return null;
  }
}

export async function upsertSyncedExamRecord(
  input: Partial<SyncedExamLedgerItem> & { id: string }
): Promise<SyncedExamLedgerItem> {
  markDeletedExamId(input.id, false);
  const existing = readCachedExamLedgerRecords().find((r) => r.id === input.id);
  const merged = normalizeSyncedExamItem({
    ...(existing || {}),
    ...input,
    updatedAt: new Date().toISOString(),
  });
  const current = readCachedExamLedgerRecords();
  const idx = current.findIndex((x) => x.id === merged.id);
  const next = idx >= 0 ? current.map((x) => (x.id === merged.id ? merged : x)) : [merged, ...current];
  writeCachedExamLedgerRecords(next);

  markPendingExamSyncId(merged.id, true);
  try {
    const res = await examLedgerFetch('/api/exam-ledger/exams', {
      method: 'POST',
      body: JSON.stringify(merged),
    });
    if (res && res.ok) {
      markPendingExamSyncId(merged.id, false);
    }
  } catch {
    // remains marked pending for next sync
  }
  return merged;
}

export async function deleteSyncedExamRecord(id: string): Promise<void> {
  markPendingExamSyncId(id, false);
  markDeletedExamId(id, true);
  const current = readCachedExamLedgerRecords();
  writeCachedExamLedgerRecords(current.filter((x) => x.id !== id));
  try {
    await examLedgerFetch(`/api/exam-ledger/exams/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // offline safe
  }
}

export function mapTimerExamTypeToBoard(examType: string, customExamType: string): string {
  const norm = String(examType || '').trim();
  if (norm === 'JEE Main') return 'JEE Main(OBJECTIVE)';
  if (norm === 'JEE ADV' || norm === 'JEE Advanced') return 'JEE Advanced(OBJECTIVE)';
  if (norm === 'NEET UG') return 'NEET UG(OBJECTIVE)';
  if (norm === 'ISC') return 'ISC(SUBJECTIVE)';
  if (norm === 'ICSE') return 'ICSE(SUBJECTIVE)';
  if (norm === 'CBSE') return 'CBSE(SUBJECTIVE)';
  if (norm === 'CUET') return 'CUET(OBJECTIVE)';
  return customExamType.trim() || 'Mock Exam';
}

export function mapBoardToTimerExamType(typeBoard: string): { examType: string; customExamType: string } {
  const upper = String(typeBoard || '').toUpperCase();
  if (upper.includes('JEE') && upper.includes('ADV')) return { examType: 'JEE Advanced', customExamType: '' };
  if (upper.includes('JEE')) return { examType: 'JEE Main', customExamType: '' };
  if (upper.includes('NEET')) return { examType: 'NEET UG', customExamType: '' };
  if (upper.includes('ISC')) return { examType: 'ISC', customExamType: '' };
  if (upper.includes('ICSE')) return { examType: 'ICSE', customExamType: '' };
  if (upper.includes('CBSE')) return { examType: 'CBSE', customExamType: '' };
  if (upper.includes('CUET')) return { examType: 'CUET', customExamType: '' };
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
