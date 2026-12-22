import React, { useMemo, useState } from 'react';
import {
  Bell,
  CalendarClock,
  CheckCircle2,
  Clock,
  Coffee,
  Flame,
  LogIn,
  LogOut,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  buildDailyTuitionAndStudyPlan,
  getTodayIsoLocal,
  getTuitionTimingForDate,
  logTuitionAsStudyPunchInOut,
  WEEKDAY_SHORT,
  type ActiveTuitionPunch,
  type StudyCadenceSettings,
  type StudyFocusStrategy,
  type SubjectCadenceFrequency,
  type TuitionClassKind,
  type TuitionClassRecord,
  type TuitionDayTiming,
  type TuitionPlannerState,
} from '../lib/tuitionPlanner';

interface StudyCadenceAndTuitionTabProps {
  mode: 'schedule' | 'tuition';
  userKey: string;
  isGuest?: boolean;
  subjects: string[];
  recommendedChaptersBySubject: Record<string, string>;
  state: TuitionPlannerState;
  activePunch: ActiveTuitionPunch | null;
  onUpdateState: (next: TuitionPlannerState) => void;
  onPunchInTuition: (cls: TuitionClassRecord) => void;
  onPunchOutTuition: () => Promise<void>;
  onFeedback?: (msg: string) => void;
}

const KIND_BADGE: Record<
  TuitionClassKind,
  { label: string; badgeClass: string }
> = {
  regular: {
    label: 'Regular Class',
    badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
  },
  doubt: {
    label: 'Doubt Class (Irregular)',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  extra: {
    label: 'Extra Class',
    badgeClass: 'bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300',
  },
};

export const StudyCadenceAndTuitionTab: React.FC<StudyCadenceAndTuitionTabProps> = ({
  mode,
  userKey,
  isGuest,
  subjects,
  recommendedChaptersBySubject,
  state,
  activePunch,
  onUpdateState,
  onPunchInTuition,
  onPunchOutTuition,
  onFeedback,
}) => {
  const todayIso = getTodayIsoLocal();

  // Add Tuition Class Form state
  const [clsTitle, setClsTitle] = useState('');
  const [clsKind, setClsKind] = useState<TuitionClassKind>('regular');
  const [clsSubject, setClsSubject] = useState<string>(subjects[0] || 'Physics');
  const [clsChapter, setClsChapter] = useState('');
  const [clsDays, setClsDays] = useState<number[]>([1, 3, 5]);
  const [clsDate, setClsDate] = useState<string>(todayIso);
  const [clsStart, setClsStart] = useState('16:00');
  const [clsEnd, setClsEnd] = useState('17:15');
  const [usePerDayTimes, setUsePerDayTimes] = useState(false);
  const [clsPerDayTimings, setClsPerDayTimings] = useState<Record<number, TuitionDayTiming>>({});
  const [clsReminder, setClsReminder] = useState(15);
  const [clsAutoLog, setClsAutoLog] = useState(true);
  const [loggingClassId, setLoggingClassId] = useState<string | null>(null);

  const plan = useMemo(
    () =>
      buildDailyTuitionAndStudyPlan({
        state,
        subjects,
        recommendedChaptersBySubject,
        todayIso,
      }),
    [state, subjects, recommendedChaptersBySubject, todayIso]
  );

  const updateCadence = (patch: Partial<StudyCadenceSettings>) => {
    onUpdateState({
      ...state,
      cadence: { ...state.cadence, ...patch },
    });
  };

  const updateSubjectCadence = (
    subject: string,
    cadence: SubjectCadenceFrequency,
    everyNDays?: number
  ) => {
    const prev = state.cadence.subjectCadenceMap[subject];
    onUpdateState({
      ...state,
      cadence: {
        ...state.cadence,
        subjectCadenceMap: {
          ...state.cadence.subjectCadenceMap,
          [subject]: {
            ...prev,
            cadence,
            everyNDays:
              cadence === 'every-n-days'
                ? Math.max(2, Math.min(13, everyNDays ?? prev?.everyNDays ?? 3))
                : undefined,
          },
        },
      },
    });
  };

  const markSubjectTouchedToday = (subject: string) => {
    const prev = state.cadence.subjectCadenceMap[subject] || { cadence: 'daily' as const };
    onUpdateState({
      ...state,
      cadence: {
        ...state.cadence,
        subjectCadenceMap: {
          ...state.cadence.subjectCadenceMap,
          [subject]: { ...prev, lastTouchedIso: todayIso },
        },
      },
    });
    onFeedback?.(`Marked ${subject} as touched today (${todayIso}).`);
  };

  const handleAddTuitionClass = (e: React.FormEvent) => {
    e.preventDefault();
    const subjectVal = clsSubject.trim() || subjects[0] || 'Physics';
    const activeDays = clsKind === 'regular' ? (clsDays.length > 0 ? clsDays : [1, 3, 5]) : [];
    const filteredPerDay: Record<number, TuitionDayTiming> | undefined =
      clsKind === 'regular' && usePerDayTimes
        ? Object.fromEntries(
            activeDays.map((d) => [
              d,
              {
                startTime: clsPerDayTimings[d]?.startTime || clsStart || '16:00',
                endTime: clsPerDayTimings[d]?.endTime || clsEnd || '17:15',
              },
            ])
          )
        : undefined;
    const record: TuitionClassRecord = {
      id: `tc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      title: clsTitle.trim() || `${subjectVal} ${KIND_BADGE[clsKind].label}`,
      kind: clsKind,
      subject: subjectVal,
      chapterFocused:
        clsChapter.trim() ||
        recommendedChaptersBySubject[subjectVal] ||
        `${subjectVal} Chapter Focus`,
      daysOfWeek: activeDays,
      specificDate: clsKind === 'regular' ? '' : clsDate || todayIso,
      startTime: clsStart || '16:00',
      endTime: clsEnd || '17:15',
      ...(filteredPerDay ? { perDayTimings: filteredPerDay } : {}),
      reminderMinutesBefore: Math.max(0, Number(clsReminder) || 0),
      autoLogPunchInOut: clsAutoLog,
      loggedOccurrences: [],
    };
    onUpdateState({
      ...state,
      classes: [record, ...state.classes],
    });
    setClsTitle('');
    setClsChapter('');
    setUsePerDayTimes(false);
    setClsPerDayTimings({});
    onFeedback?.(
      `Saved ${KIND_BADGE[clsKind].label} (${record.subject} · ${record.chapterFocused}) with ${record.reminderMinutesBefore}m reminder.`
    );
  };

  const toggleWeekday = (day: number) => {
    setClsDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)
    );
  };

  const handleDeleteClass = (id: string) => {
    onUpdateState({
      ...state,
      classes: state.classes.filter((c) => c.id !== id),
    });
  };

  const handleToggleAutoLog = (id: string) => {
    onUpdateState({
      ...state,
      classes: state.classes.map((c) =>
        c.id === id ? { ...c, autoLogPunchInOut: !c.autoLogPunchInOut } : c
      ),
    });
  };

  const handleLogScheduledClassNow = async (cls: TuitionClassRecord) => {
    setLoggingClassId(cls.id);
    try {
      const targetDate = cls.kind === 'regular' ? todayIso : cls.specificDate || todayIso;
      const dayTiming = getTuitionTimingForDate(cls, targetDate);
      const startDate = new Date(`${targetDate}T${dayTiming.startTime}:00`);
      const endDate = new Date(`${targetDate}T${dayTiming.endTime}:00`);
      const inMs = Number.isNaN(startDate.getTime()) ? Date.now() - 3600_000 : startDate.getTime();
      const outMs =
        Number.isNaN(endDate.getTime()) || endDate.getTime() <= inMs
          ? inMs + 3600_000
          : endDate.getTime();
      const res = await logTuitionAsStudyPunchInOut({
        userKey,
        cls,
        inMs,
        outMs,
        dateIso: targetDate,
        isGuest,
      });
      if (res.ok) {
        onFeedback?.(
          `Logged ${res.durationMinutes}m Punch-In/Out study time for ${cls.subject} (${cls.chapterFocused}).`
        );
      } else {
        onFeedback?.(res.error || 'Could not save study time log.');
      }
    } finally {
      setLoggingClassId(null);
    }
  };

  if (mode === 'schedule') {
    return (
      <div className="space-y-4">
        {/* Focus Strategy & Time/Break Controls */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Subject Focus Mode &amp; Cadence Pattern
              </div>
              <span className="text-[10.5px] text-slate-500">
                Choose how subjects rotate daily, weekly, or fortnightly
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  {
                    id: 'one-subject-deep',
                    title: 'One Subject Full Focus',
                    desc: 'Deep-dive 1 top subject today',
                  },
                  {
                    id: 'all-partial',
                    title: 'Touch All Partly',
                    desc: 'Touch every subject in short blocks',
                  },
                  {
                    id: 'custom-cadence',
                    title: 'Custom Subject Cadence',
                    desc: 'Daily / Few Days / Weekly / Fortnight',
                  },
                ] as Array<{ id: StudyFocusStrategy; title: string; desc: string }>
              ).map((opt) => {
                const active = state.cadence.focusStrategy === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateCadence({ focusStrategy: opt.id })}
                    className={`rounded-lg border p-2 text-left transition cursor-pointer ${
                      active
                        ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <div className="text-[11px] font-bold leading-tight">{opt.title}</div>
                    <div
                      className={`mt-0.5 text-[10px] leading-tight ${
                        active ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Per-Subject Cadence Table */}
            <div className="space-y-1.5">
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                Per-Subject Cadence Schedule
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {subjects.map((sub) => {
                  const rule = state.cadence.subjectCadenceMap[sub] || {
                    cadence: 'daily' as SubjectCadenceFrequency,
                    everyNDays: 3,
                  };
                  const touchedToday = rule.lastTouchedIso === todayIso;
                  return (
                    <div
                      key={sub}
                      className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[115px]">
                        {sub}
                      </span>
                      <div className="flex items-center gap-1">
                        <select
                          value={rule.cadence}
                          onChange={(e) =>
                            updateSubjectCadence(
                              sub,
                              e.target.value as SubjectCadenceFrequency,
                              rule.everyNDays
                            )
                          }
                          className="rounded border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 px-1.5 py-0.5 text-[10.5px]"
                        >
                          <option value="daily">Daily</option>
                          <option value="every-n-days">Every N Days</option>
                          <option value="weekly">Weekly (7d)</option>
                          <option value="fortnightly">Fortnight (14d)</option>
                        </select>
                        {rule.cadence === 'every-n-days' && (
                          <input
                            type="number"
                            min={2}
                            max={13}
                            value={rule.everyNDays ?? 3}
                            onChange={(e) =>
                              updateSubjectCadence(
                                sub,
                                'every-n-days',
                                Number(e.target.value) || 3
                              )
                            }
                            className="w-10 rounded border border-slate-200 dark:border-slate-600 bg-transparent px-1 py-0.5 text-center font-mono text-[10.5px]"
                            title="Repeat every N days"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => markSubjectTouchedToday(sub)}
                          title={
                            touchedToday
                              ? 'Touched today'
                              : 'Mark subject touched today'
                          }
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer ${
                            touchedToday
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-blue-700 dark:bg-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {touchedToday ? 'Done' : 'Touch'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Self-Study Time Limits & Breaks */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3.5 space-y-3">
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Self-Study Window, Time Limits &amp; Breaks
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <label className="space-y-1">
                <span className="text-slate-500">Window Start</span>
                <input
                  type="time"
                  value={state.cadence.selfStudyStartTime}
                  onChange={(e) => updateCadence({ selfStudyStartTime: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">Cutoff Time Limit</span>
                <input
                  type="time"
                  value={state.cadence.selfStudyEndLimit}
                  onChange={(e) => updateCadence({ selfStudyEndLimit: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">Daily Target (mins)</span>
                <input
                  type="number"
                  min={30}
                  max={720}
                  step={15}
                  value={state.cadence.dailySelfStudyTargetMinutes}
                  onChange={(e) =>
                    updateCadence({
                      dailySelfStudyTargetMinutes: Math.max(30, Number(e.target.value) || 180),
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">Block Limit / Break (m)</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={20}
                    max={180}
                    value={state.cadence.focusBlockMinutes}
                    onChange={(e) =>
                      updateCadence({
                        focusBlockMinutes: Math.max(20, Number(e.target.value) || 45),
                      })
                    }
                    className="w-1/2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono text-center"
                    title="Max study time per block"
                  />
                  <input
                    type="number"
                    min={0}
                    max={45}
                    value={state.cadence.breakDurationMinutes}
                    onChange={(e) =>
                      updateCadence({
                        breakDurationMinutes: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-1/2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono text-center"
                    title="Break duration between blocks"
                  />
                </div>
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 text-center text-[10.5px] tabular-nums">
              <div className="rounded-lg bg-white dark:bg-slate-800 p-2 border border-slate-200 dark:border-slate-700">
                <div className="text-slate-500">Tuition</div>
                <div className="font-mono font-bold text-blue-600 dark:text-cyan-400">
                  {plan.tuitionTotalMinutes}m
                </div>
              </div>
              <div className="rounded-lg bg-white dark:bg-slate-800 p-2 border border-slate-200 dark:border-slate-700">
                <div className="text-slate-500">Self-Study</div>
                <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {plan.selfStudyScheduledMinutes}m
                </div>
              </div>
              <div className="rounded-lg bg-white dark:bg-slate-800 p-2 border border-slate-200 dark:border-slate-700">
                <div className="text-slate-500">Breaks</div>
                <div className="font-mono font-bold text-amber-600 dark:text-amber-400">
                  {plan.breakTotalMinutes}m
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Today's Generated Tuition + Self-Study + Breaks Timeline */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
              Today&apos;s Guided Time-Blocked Schedule ({todayIso})
            </span>
            <span className="text-slate-500">
              Subjects due today:{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {plan.dueSubjects.map((d) => `${d.subject} (${d.cadenceLabel})`).join(' · ')}
              </strong>
            </span>
          </div>

          {plan.remainingToGoalMinutes > 0 && (
            <div className="rounded-lg border border-amber-300/70 bg-amber-50/70 dark:border-amber-700/50 dark:bg-amber-950/30 px-3 py-1.5 text-[11px] text-amber-800 dark:text-amber-200">
              {plan.remainingToGoalMinutes}m of your daily target did not fit inside your{' '}
              {state.cadence.selfStudyStartTime}–{state.cadence.selfStudyEndLimit} cutoff window after tuition &amp; breaks. Adjust window start/cutoff if needed.
            </div>
          )}

          <div className="space-y-1.5">
            {plan.timeline.map((blk) => (
              <div
                key={blk.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                  blk.kind === 'tuition'
                    ? 'border-blue-300/70 bg-blue-50/70 dark:border-blue-800/70 dark:bg-blue-950/35'
                    : blk.kind === 'break'
                    ? 'border-amber-200 bg-amber-50/50 dark:border-amber-900/50 dark:bg-amber-950/20'
                    : 'border-emerald-200/80 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/25'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono text-[11px] font-bold text-slate-800 dark:text-slate-100 tabular-nums shrink-0">
                    {blk.startTime}–{blk.endTime}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold shrink-0 ${
                      blk.kind === 'tuition'
                        ? 'bg-blue-600 text-white'
                        : blk.kind === 'break'
                        ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {blk.kind === 'tuition'
                      ? blk.tuitionKind === 'doubt'
                        ? 'Doubt Class'
                        : blk.tuitionKind === 'extra'
                        ? 'Extra Class'
                        : 'Tuition'
                      : blk.kind === 'break'
                      ? 'Break'
                      : 'Self-Study'}
                  </span>
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white truncate">
                      {blk.title}
                      {blk.chapter ? ` · ${blk.chapter}` : ''}
                    </div>
                    {blk.subtitle && (
                      <div className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                        {blk.subtitle}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                    {blk.durationMin}m
                  </span>
                  {blk.kind === 'break' && <Coffee className="h-3.5 w-3.5 text-amber-500" />}
                  {blk.kind === 'self-study' && <Flame className="h-3.5 w-3.5 text-emerald-500" />}
                  {blk.kind === 'tuition' && blk.tuitionRecord && (
                    <button
                      type="button"
                      onClick={() => onPunchInTuition(blk.tuitionRecord!)}
                      className="rounded-md bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-2 py-0.5 text-[10.5px] font-semibold hover:opacity-90 cursor-pointer"
                    >
                      Punch In
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // MODE === 'tuition'
  return (
    <div className="space-y-4">
      {/* Live Active Tuition Punch Status */}
      {activePunch && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/60 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs">
          <div className="space-y-0.5">
            <div className="font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
              <LogIn className="h-3.5 w-3.5" />
              Punched IN: {activePunch.subject} — {activePunch.chapterFocused}
            </div>
            <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-mono">
              Started at {new Date(activePunch.punchInMs).toLocaleTimeString()} · Will log to Study Time Log on Punch Out
            </div>
          </div>
          <button
            type="button"
            onClick={() => void onPunchOutTuition()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-600 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" /> Punch Out &amp; Log Time
          </button>
        </div>
      )}

      {/* Add Tuition / Doubt / Extra Class Form */}
      <form
        onSubmit={handleAddTuitionClass}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3.5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
            <CalendarClock className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
            Record Tuition, Doubt &amp; Extra Classes
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-white dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700">
            {(['regular', 'doubt', 'extra'] as TuitionClassKind[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setClsKind(k)}
                className={`rounded-md px-2 py-1 text-[10.5px] font-semibold cursor-pointer ${
                  clsKind === k
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {k === 'regular' ? 'Regular' : k === 'doubt' ? 'Doubt (Irregular)' : 'Extra'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <label className="space-y-1">
            <span className="text-[10.5px] text-slate-500">Subject</span>
            <select
              value={clsSubject}
              onChange={(e) => setClsSubject(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 font-semibold"
            >
              {Array.from(new Set([...subjects, 'Physics', 'Chemistry', 'Mathematics', 'Biology', 'Computer Science'])).map(
                (s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                )
              )}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[10.5px] text-slate-500">Chapter Focused</span>
            <input
              value={clsChapter}
              onChange={(e) => setClsChapter(e.target.value)}
              placeholder={recommendedChaptersBySubject[clsSubject] || 'e.g. Electrostatics'}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10.5px] text-slate-500">Class Label (Optional)</span>
            <input
              value={clsTitle}
              onChange={(e) => setClsTitle(e.target.value)}
              placeholder="e.g. Evening Batch / Sir Doubt"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5"
            />
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            <label className="space-y-1">
              <span className="text-[10.5px] text-slate-500">Start</span>
              <input
                type="time"
                value={clsStart}
                onChange={(e) => setClsStart(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10.5px] text-slate-500">End</span>
              <input
                type="time"
                value={clsEnd}
                onChange={(e) => setClsEnd(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 font-mono"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          {clsKind === 'regular' ? (
            <div className="space-y-2 w-full">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[10.5px] text-slate-500 mr-1">Repeats:</span>
                  {WEEKDAY_SHORT.map((lbl, idx) => {
                    const active = clsDays.includes(idx);
                    return (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => toggleWeekday(idx)}
                        className={`rounded px-2 py-0.5 text-[10.5px] font-semibold cursor-pointer ${
                          active
                            ? 'bg-blue-600 text-white'
                            : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
                <label className="inline-flex items-center gap-1.5 text-[10.5px] font-medium text-blue-700 dark:text-cyan-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={usePerDayTimes}
                    onChange={(e) => setUsePerDayTimes(e.target.checked)}
                  />
                  <span>Different start/end time per day</span>
                </label>
              </div>
              {usePerDayTimes && clsDays.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2">
                  {clsDays.map((dayIdx) => {
                    const cur = clsPerDayTimings[dayIdx] || { startTime: clsStart, endTime: clsEnd };
                    return (
                      <div key={dayIdx} className="flex items-center gap-1.5 text-[11px]">
                        <span className="w-8 font-semibold text-slate-700 dark:text-slate-200">
                          {WEEKDAY_SHORT[dayIdx]}
                        </span>
                        <input
                          type="time"
                          aria-label={`${WEEKDAY_SHORT[dayIdx]} start time`}
                          value={cur.startTime}
                          onChange={(e) =>
                            setClsPerDayTimings((prev) => ({
                              ...prev,
                              [dayIdx]: { startTime: e.target.value, endTime: cur.endTime },
                            }))
                          }
                          className="flex-1 min-w-0 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[11px]"
                        />
                        <span className="text-slate-400">–</span>
                        <input
                          type="time"
                          aria-label={`${WEEKDAY_SHORT[dayIdx]} end time`}
                          value={cur.endTime}
                          onChange={(e) =>
                            setClsPerDayTimings((prev) => ({
                              ...prev,
                              [dayIdx]: { startTime: cur.startTime, endTime: e.target.value },
                            }))
                          }
                          className="flex-1 min-w-0 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[11px]"
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <label className="inline-flex items-center gap-1.5 text-[11px]">
              <span className="text-slate-500">
                {clsKind === 'doubt' ? 'Doubt Session Date (Irregular):' : 'Extra Class Date:'}
              </span>
              <input
                type="date"
                value={clsDate}
                onChange={(e) => setClsDate(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono text-xs"
              />
            </label>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1 text-[11px]">
              <Bell className="h-3.5 w-3.5 text-amber-500" />
              <select
                value={clsReminder}
                onChange={(e) => setClsReminder(Number(e.target.value) || 0)}
                className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-0.5 text-[11px]"
              >
                <option value={0}>At start time</option>
                <option value={5}>5m before</option>
                <option value={10}>10m before</option>
                <option value={15}>15m before</option>
                <option value={30}>30m before</option>
                <option value={60}>1h before</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={clsAutoLog}
                onChange={(e) => setClsAutoLog(e.target.checked)}
              />
              <span>Log as Study Time Log (Punch In/Out)</span>
            </label>

            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Class
            </button>
          </div>
        </div>
      </form>

      {/* Recorded Classes List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span className="font-bold uppercase tracking-wider">
            Saved Tuition, Doubt &amp; Extra Class Records ({state.classes.length})
          </span>
          <span>Reminders fire automatically before class starts</span>
        </div>

        {state.classes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center text-xs text-slate-500">
            No regular, doubt, or extra tuition classes recorded yet. Add one above to weave tuition chapters into your self-study schedule, receive class reminders, and log study hours.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {state.classes.map((cls) => {
              const badge = KIND_BADGE[cls.kind];
              const isLoggedToday = cls.loggedOccurrences?.includes(todayIso);
              const isPunchedHere = activePunch?.classId === cls.id;
              return (
                <div
                  key={cls.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-3 flex flex-col justify-between gap-2 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${badge.badgeClass}`}>
                        {badge.label}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200">
                          {cls.startTime}–{cls.endTime}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteClass(cls.id)}
                          className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                          title="Delete class record"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <div className="font-bold text-slate-900 dark:text-white">
                      {cls.subject} · <span className="text-blue-600 dark:text-cyan-400">{cls.chapterFocused}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {cls.kind === 'regular'
                        ? cls.perDayTimings && Object.keys(cls.perDayTimings).length > 0
                          ? cls.daysOfWeek
                              .map((d) => {
                                const dt = cls.perDayTimings?.[d];
                                return `${WEEKDAY_SHORT[d]} ${dt ? `${dt.startTime}–${dt.endTime}` : `${cls.startTime}–${cls.endTime}`}`;
                              })
                              .join(' · ')
                          : `Every ${cls.daysOfWeek.map((d) => WEEKDAY_SHORT[d]).join(', ')}`
                        : `Date: ${cls.specificDate}`}
                      {' · '}
                      Reminder {cls.reminderMinutesBefore}m before
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <label className="inline-flex items-center gap-1 text-[10.5px] text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cls.autoLogPunchInOut}
                        onChange={() => handleToggleAutoLog(cls.id)}
                      />
                      Auto Study Punch Log
                    </label>

                    <div className="flex items-center gap-1.5">
                      {isPunchedHere ? (
                        <button
                          type="button"
                          onClick={() => void onPunchOutTuition()}
                          className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-[10.5px] font-bold text-white cursor-pointer"
                        >
                          <LogOut className="h-3 w-3" /> Punch Out
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onPunchInTuition(cls)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-[10.5px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                        >
                          <LogIn className="h-3 w-3" /> Punch In
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={loggingClassId === cls.id}
                        onClick={() => void handleLogScheduledClassNow(cls)}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-semibold cursor-pointer ${
                          isLoggedToday
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                            : 'bg-blue-600 text-white hover:bg-blue-700'
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {loggingClassId === cls.id
                          ? 'Logging...'
                          : isLoggedToday
                          ? 'Logged Today'
                          : 'Log In→Out'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
