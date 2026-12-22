import { apiFetch } from './api';
import { saveWorkspaceStateToDb } from './workspaceStateSync';

export type TuitionClassKind = 'regular' | 'doubt' | 'extra';
export type StudyFocusStrategy = 'one-subject-deep' | 'all-partial' | 'custom-cadence';
export type SubjectCadenceFrequency = 'daily' | 'every-n-days' | 'weekly' | 'fortnightly';

export interface SubjectCadenceRule {
  cadence: SubjectCadenceFrequency;
  everyNDays?: number; // used when cadence === 'every-n-days' (2..13)
  lastTouchedIso?: string;
}

export interface StudyCadenceSettings {
  focusStrategy: StudyFocusStrategy;
  dailySelfStudyTargetMinutes: number;
  selfStudyStartTime: string; // HH:MM
  selfStudyEndLimit: string; // HH:MM cutoff limit
  focusBlockMinutes: number; // time limit per self-study block before break
  breakDurationMinutes: number; // break duration between blocks
  subjectCadenceMap: Record<string, SubjectCadenceRule>;
}

export interface TuitionDayTiming {
  startTime: string;
  endTime: string;
}

export interface TuitionClassRecord {
  id: string;
  title: string;
  kind: TuitionClassKind;
  subject: string;
  chapterFocused: string;
  daysOfWeek: number[]; // 0=Sun..6=Sat (used for 'regular')
  specificDate: string; // YYYY-MM-DD (used for 'doubt' & 'extra')
  startTime: string; // HH:MM default / fallback
  endTime: string; // HH:MM default / fallback
  perDayTimings?: Record<number, TuitionDayTiming>; // optional per-weekday override (0=Sun..6=Sat)
  reminderMinutesBefore: number;
  autoLogPunchInOut: boolean; // Log as study time log punch in & out when requested
  loggedOccurrences: string[]; // dateIso strings already logged
}

export function getTuitionTimingForDate(
  cls: TuitionClassRecord,
  dateIso: string
): TuitionDayTiming {
  if (cls.kind === 'regular' && cls.perDayTimings) {
    const d = new Date(`${dateIso}T12:00:00`);
    if (!Number.isNaN(d.getTime())) {
      const override = cls.perDayTimings[d.getDay()];
      if (override && override.startTime && override.endTime) {
        return { startTime: override.startTime, endTime: override.endTime };
      }
    }
  }
  return { startTime: cls.startTime || '16:00', endTime: cls.endTime || '17:15' };
}

export interface TuitionPlannerState {
  classes: TuitionClassRecord[];
  cadence: StudyCadenceSettings;
}

export interface ActiveTuitionPunch {
  classId: string;
  title: string;
  subject: string;
  chapterFocused: string;
  kind: TuitionClassKind;
  punchInMs: number;
}

export interface DailyTimelineBlock {
  id: string;
  kind: 'tuition' | 'self-study' | 'break';
  startMin: number;
  endMin: number;
  startTime: string;
  endTime: string;
  durationMin: number;
  title: string;
  subject?: string;
  chapter?: string;
  tuitionKind?: TuitionClassKind;
  tuitionRecord?: TuitionClassRecord;
  subtitle?: string;
}

const STORAGE_KEY_PREFIX = 'asan_tuition_planner_v1_';
const ACTIVE_PUNCH_KEY_PREFIX = 'asan_tuition_active_punch_v1_';
const FIRED_REMINDERS_KEY = 'asan_tuition_fired_reminders_v1';
export const TUITION_PLANNER_UPDATED_EVENT = 'asan:tuition-planner-updated';

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function getTodayIsoLocal(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function timeToMinutes(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  if (!m) return 0;
  const h = Math.max(0, Math.min(23, Number(m[1])));
  const min = Math.max(0, Math.min(59, Number(m[2])));
  return h * 60 + min;
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = String(Math.floor(clamped / 60)).padStart(2, '0');
  const m = String(clamped % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function defaultTuitionPlannerState(): TuitionPlannerState {
  return {
    classes: [],
    cadence: {
      focusStrategy: 'custom-cadence',
      dailySelfStudyTargetMinutes: 180,
      selfStudyStartTime: '17:30',
      selfStudyEndLimit: '22:30',
      focusBlockMinutes: 45,
      breakDurationMinutes: 10,
      subjectCadenceMap: {},
    },
  };
}

export function loadTuitionPlannerState(userKey: string): TuitionPlannerState {
  const fallback = defaultTuitionPlannerState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${userKey || 'guest'}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<TuitionPlannerState>;
    return {
      classes: Array.isArray(parsed.classes) ? parsed.classes : [],
      cadence: {
        ...fallback.cadence,
        ...(parsed.cadence || {}),
        subjectCadenceMap: parsed.cadence?.subjectCadenceMap || {},
      },
    };
  } catch {
    return fallback;
  }
}

export function saveTuitionPlannerState(
  userKey: string,
  state: TuitionPlannerState,
  options?: { isGuest?: boolean }
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${STORAGE_KEY_PREFIX}${userKey || 'guest'}`, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent(TUITION_PLANNER_UPDATED_EVENT, { detail: state }));
  } catch {
    // ignore storage errors
  }
  void saveWorkspaceStateToDb(userKey || 'guest', 'tuition_planner_state', state, {
    isGuest: options?.isGuest,
  });
}

export function loadActiveTuitionPunch(userKey: string): ActiveTuitionPunch | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${ACTIVE_PUNCH_KEY_PREFIX}${userKey || 'guest'}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveTuitionPunch;
    if (!parsed || !parsed.classId || !parsed.punchInMs) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveTuitionPunch(
  userKey: string,
  punch: ActiveTuitionPunch | null
): void {
  if (typeof window === 'undefined') return;
  try {
    const k = `${ACTIVE_PUNCH_KEY_PREFIX}${userKey || 'guest'}`;
    if (!punch) window.localStorage.removeItem(k);
    else window.localStorage.setItem(k, JSON.stringify(punch));
  } catch {
    // ignore storage errors
  }
}

export function doesClassOccurOnDate(cls: TuitionClassRecord, dateIso: string): boolean {
  if (cls.kind === 'regular') {
    const d = new Date(`${dateIso}T12:00:00`);
    if (Number.isNaN(d.getTime())) return false;
    return Array.isArray(cls.daysOfWeek) && cls.daysOfWeek.includes(d.getDay());
  }
  return cls.specificDate === dateIso;
}

export function isSubjectDueOnDate(
  subject: string,
  rule: SubjectCadenceRule | undefined,
  dateIso: string,
  subjectIndex: number
): { due: boolean; label: string } {
  const cadence = rule?.cadence || 'daily';
  if (cadence === 'daily') {
    return { due: true, label: 'Daily' };
  }
  const interval =
    cadence === 'weekly'
      ? 7
      : cadence === 'fortnightly'
      ? 14
      : Math.max(2, Math.min(13, Number(rule?.everyNDays) || 3));

  const label =
    cadence === 'weekly'
      ? 'Weekly'
      : cadence === 'fortnightly'
      ? 'Fortnightly (14d)'
      : `Every ${interval}d`;

  if (rule?.lastTouchedIso) {
    const last = new Date(`${rule.lastTouchedIso}T00:00:00`);
    const cur = new Date(`${dateIso}T00:00:00`);
    if (!Number.isNaN(last.getTime()) && !Number.isNaN(cur.getTime())) {
      const diffDays = Math.floor((cur.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays <= 0) return { due: true, label: `${label} (Touched today)` };
      return { due: diffDays >= interval, label };
    }
  }

  // Deterministic rotation across subjects if lastTouchedIso hasn't been set yet
  const d = new Date(`${dateIso}T12:00:00`);
  const dayNum = Math.floor(d.getTime() / (1000 * 60 * 60 * 24));
  return { due: (dayNum + subjectIndex) % interval === 0, label };
}

export function buildDailyTuitionAndStudyPlan(params: {
  state: TuitionPlannerState;
  subjects: string[];
  recommendedChaptersBySubject: Record<string, string>;
  todayIso?: string;
}): {
  todayIso: string;
  dueSubjects: Array<{ subject: string; chapter: string; cadenceLabel: string }>;
  todayTuitions: TuitionClassRecord[];
  timeline: DailyTimelineBlock[];
  tuitionTotalMinutes: number;
  selfStudyScheduledMinutes: number;
  breakTotalMinutes: number;
  remainingToGoalMinutes: number;
} {
  const todayIso = params.todayIso || getTodayIsoLocal();
  const { classes, cadence } = params.state;

  const todayTuitions = classes
    .filter((c) => doesClassOccurOnDate(c, todayIso))
    .sort(
      (a, b) =>
        timeToMinutes(getTuitionTimingForDate(a, todayIso).startTime) -
        timeToMinutes(getTuitionTimingForDate(b, todayIso).startTime)
    );

  // Build lookup of tuition chapters focused today so self-study blocks prioritize reinforcing them
  const tuitionChapterBySub = new Map<string, string>();
  for (const t of todayTuitions) {
    if (t.chapterFocused.trim()) {
      tuitionChapterBySub.set(t.subject.toLowerCase(), t.chapterFocused.trim());
    }
  }

  const activeSubjects =
    params.subjects.length > 0 ? params.subjects : ['Physics', 'Chemistry', 'Mathematics'];

  let dueSubjects: Array<{ subject: string; chapter: string; cadenceLabel: string }> = [];

  if (cadence.focusStrategy === 'one-subject-deep') {
    const primarySub = activeSubjects[0];
    const chap =
      tuitionChapterBySub.get(primarySub.toLowerCase()) ||
      params.recommendedChaptersBySubject[primarySub] ||
      `${primarySub} Deep Focus`;
    dueSubjects = [{ subject: primarySub, chapter: chap, cadenceLabel: 'Full Focus' }];
  } else if (cadence.focusStrategy === 'all-partial') {
    dueSubjects = activeSubjects.map((sub) => ({
      subject: sub,
      chapter:
        tuitionChapterBySub.get(sub.toLowerCase()) ||
        params.recommendedChaptersBySubject[sub] ||
        `${sub} Practice`,
      cadenceLabel: 'Touch Partly',
    }));
  } else {
    dueSubjects = activeSubjects
      .map((sub, idx) => {
        const res = isSubjectDueOnDate(sub, cadence.subjectCadenceMap[sub], todayIso, idx);
        return {
          subject: sub,
          chapter:
            tuitionChapterBySub.get(sub.toLowerCase()) ||
            params.recommendedChaptersBySubject[sub] ||
            `${sub} Revision`,
          cadenceLabel: res.label,
          due: res.due,
        };
      })
      .filter((x) => x.due)
      .map(({ subject, chapter, cadenceLabel }) => ({ subject, chapter, cadenceLabel }));

    if (dueSubjects.length === 0) {
      const sub = activeSubjects[0];
      dueSubjects = [
        {
          subject: sub,
          chapter:
            tuitionChapterBySub.get(sub.toLowerCase()) ||
            params.recommendedChaptersBySubject[sub] ||
            `${sub} Core Review`,
          cadenceLabel: 'Fallback Focus',
        },
      ];
    }
  }

  // Timeline assembly: combine today's Tuition Classes + Self-Study Blocks + Breaks inside [start .. endLimit]
  const timeline: DailyTimelineBlock[] = [];
  let tuitionTotalMinutes = 0;

  const busyIntervals: Array<{ start: number; end: number }> = [];
  for (const t of todayTuitions) {
    const dayTiming = getTuitionTimingForDate(t, todayIso);
    const s = timeToMinutes(dayTiming.startTime);
    const e = Math.max(s + 15, timeToMinutes(dayTiming.endTime));
    tuitionTotalMinutes += e - s;
    busyIntervals.push({ start: s, end: e });
    timeline.push({
      id: `tu-${t.id}`,
      kind: 'tuition',
      startMin: s,
      endMin: e,
      startTime: minutesToTime(s),
      endTime: minutesToTime(e),
      durationMin: e - s,
      title: t.title || `${t.subject} Tuition`,
      subject: t.subject,
      chapter: t.chapterFocused || 'Topic Focused',
      tuitionKind: t.kind,
      tuitionRecord: t,
      subtitle: `${t.kind === 'doubt' ? 'Doubt Class (Irregular)' : t.kind === 'extra' ? 'Extra Class' : 'Regular Class'}${t.autoLogPunchInOut ? ' · Auto Study Log' : ''}`,
    });
  }

  const windowStart = timeToMinutes(cadence.selfStudyStartTime || '17:30');
  const rawWindowEnd = timeToMinutes(cadence.selfStudyEndLimit || '22:30');
  const windowEnd = rawWindowEnd > windowStart ? rawWindowEnd : windowStart + 240;

  const maxBlock = Math.max(20, Math.min(180, cadence.focusBlockMinutes || 45));
  const brkLen = Math.max(0, Math.min(45, cadence.breakDurationMinutes ?? 10));
  let goalRemaining = Math.max(30, cadence.dailySelfStudyTargetMinutes || 180);

  let cursor = windowStart;
  let subjectIdx = 0;
  let blocksPlaced = 0;
  let selfStudyScheduledMinutes = 0;
  let breakTotalMinutes = 0;

  while (cursor < windowEnd && goalRemaining > 0 && blocksPlaced < 14) {
    // Check if cursor overlaps or touches a busy tuition class interval
    const overlap = busyIntervals.find((iv) => cursor >= iv.start && cursor < iv.end);
    if (overlap) {
      cursor = overlap.end + 10; // 10 min transition buffer after tuition
      continue;
    }

    const nextBusy = busyIntervals
      .filter((iv) => iv.start > cursor)
      .sort((a, b) => a.start - b.start)[0];

    const availableUntil = nextBusy ? Math.min(windowEnd, nextBusy.start) : windowEnd;
    const avail = availableUntil - cursor;
    if (avail < 20) {
      if (nextBusy) {
        cursor = nextBusy.end + 10;
        continue;
      }
      break;
    }

    const blockDur = Math.min(maxBlock, avail, goalRemaining);
    const chosen = dueSubjects[subjectIdx % dueSubjects.length];
    const blockEnd = cursor + blockDur;

    timeline.push({
      id: `ss-${blocksPlaced}-${cursor}`,
      kind: 'self-study',
      startMin: cursor,
      endMin: blockEnd,
      startTime: minutesToTime(cursor),
      endTime: minutesToTime(blockEnd),
      durationMin: blockDur,
      title: `${chosen.subject} Self-Study`,
      subject: chosen.subject,
      chapter: chosen.chapter,
      subtitle: `${chosen.cadenceLabel} · Limit ${blockDur}m`,
    });

    selfStudyScheduledMinutes += blockDur;
    goalRemaining -= blockDur;
    blocksPlaced += 1;
    subjectIdx += 1;
    cursor = blockEnd;

    // Insert structured Break if more study time remains and window permits
    if (brkLen > 0 && goalRemaining > 0 && cursor + brkLen + 15 <= availableUntil) {
      const actualBreak = blocksPlaced % 2 === 0 ? Math.min(25, brkLen + 5) : brkLen;
      if (cursor + actualBreak + 15 <= availableUntil) {
        timeline.push({
          id: `brk-${blocksPlaced}-${cursor}`,
          kind: 'break',
          startMin: cursor,
          endMin: cursor + actualBreak,
          startTime: minutesToTime(cursor),
          endTime: minutesToTime(cursor + actualBreak),
          durationMin: actualBreak,
          title: blocksPlaced % 2 === 0 ? 'Recharge Long Break' : 'Short Focus Break',
          subtitle: 'Rest eyes, hydrate, reset focus before next block',
        });
        breakTotalMinutes += actualBreak;
        cursor += actualBreak;
      }
    }
  }

  timeline.sort((a, b) => a.startMin - b.startMin);

  return {
    todayIso,
    dueSubjects,
    todayTuitions,
    timeline,
    tuitionTotalMinutes,
    selfStudyScheduledMinutes,
    breakTotalMinutes,
    remainingToGoalMinutes: Math.max(0, goalRemaining),
  };
}

export async function logTuitionAsStudyPunchInOut(params: {
  userKey: string;
  cls: TuitionClassRecord;
  inMs: number;
  outMs: number;
  dateIso?: string;
  isGuest?: boolean;
}): Promise<{ ok: boolean; durationMinutes: number; error?: string }> {
  const { userKey, cls, inMs, outMs, dateIso = getTodayIsoLocal(), isGuest } = params;
  const safeOut = Math.max(inMs + 60_000, outMs);
  const durationSeconds = Math.max(60, Math.round((safeOut - inMs) / 1000));
  const durationMinutes = Math.round(durationSeconds / 60);
  const inTimeStr = new Date(inMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const outTimeStr = new Date(safeOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const kindLabel =
    cls.kind === 'doubt' ? 'Doubt Class' : cls.kind === 'extra' ? 'Extra Class' : 'Regular Tuition';

  try {
    await apiFetch('/api/study-logs', {
      method: 'POST',
      body: JSON.stringify({
        mode: 'study_logger',
        label: `${kindLabel}: ${cls.subject} — ${cls.chapterFocused || cls.title} (In ${inTimeStr} → Out ${outTimeStr})`,
        durationSeconds,
      }),
    });

    // Mark occurrence logged inside planner state
    const current = loadTuitionPlannerState(userKey);
    const updated: TuitionPlannerState = {
      ...current,
      classes: current.classes.map((item) => {
        if (item.id !== cls.id) return item;
        const set = new Set([...(item.loggedOccurrences || []), dateIso]);
        return { ...item, loggedOccurrences: Array.from(set).slice(-60) };
      }),
      cadence: {
        ...current.cadence,
        subjectCadenceMap: {
          ...current.cadence.subjectCadenceMap,
          [cls.subject]: {
            ...(current.cadence.subjectCadenceMap[cls.subject] || { cadence: 'daily' }),
            lastTouchedIso: dateIso,
          },
        },
      },
    };
    saveTuitionPlannerState(userKey, updated, { isGuest });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('asan:refresh-study-data'));
    }
    return { ok: true, durationMinutes };
  } catch (err) {
    return {
      ok: false,
      durationMinutes: 0,
      error: err instanceof Error ? err.message : 'Failed to log tuition study time',
    };
  }
}

export function getDueTuitionReminderNotifications(
  state: TuitionPlannerState,
  now = new Date()
): TuitionClassRecord[] {
  const todayIso = getTodayIsoLocal(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const firedSet = readFiredReminderSet();
  const due: TuitionClassRecord[] = [];

  for (const cls of state.classes) {
    if (!doesClassOccurOnDate(cls, todayIso)) continue;
    const remMins = Math.max(0, Number(cls.reminderMinutesBefore ?? 15));
    const dayTiming = getTuitionTimingForDate(cls, todayIso);
    const startMin = timeToMinutes(dayTiming.startTime);
    const triggerMin = startMin - remMins;
    const key = `${todayIso}::${cls.id}`;
    if (nowMin >= triggerMin && nowMin <= startMin + 5 && !firedSet.has(key)) {
      firedSet.add(key);
      due.push({ ...cls, startTime: dayTiming.startTime, endTime: dayTiming.endTime });
    }
  }

  if (due.length > 0) {
    writeFiredReminderSet(firedSet);
  }
  return due;
}

function readFiredReminderSet(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(FIRED_REMINDERS_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function writeFiredReminderSet(set: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FIRED_REMINDERS_KEY, JSON.stringify(Array.from(set).slice(-200)));
  } catch {
    // ignore storage errors
  }
}
