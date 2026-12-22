import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Bell,
  CalendarClock,
  Clock,
  Flame,
  LogOut,
  Settings,
  Target,
} from 'lucide-react';
import { EXAM_LEDGER_UPDATED_EVENT, type SyncedExamLedgerItem } from '../lib/examLedgerSync';
import {
  LOCAL_USER_PROFILE_UPDATED_EVENT,
  loadLocalUserProfile,
} from '../lib/localWorkspaceStore';
import { generateStudyAdvisorReport, type ChapterRecommendation } from '../lib/studyAdvisor';
import {
  doesClassOccurOnDate,
  getDueTuitionReminderNotifications,
  getTodayIsoLocal,
  getTuitionTimingForDate,
  loadActiveTuitionPunch,
  loadTuitionPlannerState,
  logTuitionAsStudyPunchInOut,
  saveActiveTuitionPunch,
  saveTuitionPlannerState,
  timeToMinutes,
  TUITION_PLANNER_UPDATED_EVENT,
  type ActiveTuitionPunch,
  type TuitionClassRecord,
  type TuitionPlannerState,
} from '../lib/tuitionPlanner';
import { WORKSPACE_STATES_HYDRATED_EVENT } from '../lib/workspaceStateSync';
import { StudyCadenceAndTuitionTab } from './StudyCadenceAndTuitionTab';
import type {
  ExamCountdownItem,
  ExamScheduleItem,
  NavSection,
  StudyLogItem,
  StudyNotebook,
  StudyNotePage,
  StudyTask,
} from '../types';

interface StudyAdvisorPanelProps {
  userKey: string;
  tasks: StudyTask[];
  notebooks: StudyNotebook[];
  notePages: StudyNotePage[];
  exams: ExamScheduleItem[];
  countdowns: ExamCountdownItem[];
  studyLogs: StudyLogItem[];
  ledgerExams?: SyncedExamLedgerItem[];
  onNavigate: (section: NavSection) => void;
  compact?: boolean;
}

const URGENCY_BADGE: Record<
  ChapterRecommendation['urgency'],
  { label: string; badgeClass: string; borderClass: string }
> = {
  critical: {
    label: 'Priority',
    badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
    borderClass: 'border-rose-200 dark:border-rose-900/60',
  },
  high: {
    label: 'Touch Next',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    borderClass: 'border-amber-200 dark:border-amber-900/50',
  },
  steady: {
    label: 'Momentum',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    borderClass: 'border-slate-200 dark:border-slate-800',
  },
};

export const StudyAdvisorPanel: React.FC<StudyAdvisorPanelProps> = ({
  userKey,
  tasks,
  notebooks,
  notePages,
  exams,
  countdowns,
  studyLogs,
  ledgerExams,
  onNavigate,
  compact = false,
}) => {
  const [profileTick, setProfileTick] = useState(0);
  const [activeTab, setActiveTab] = useState<'chapters' | 'schedule' | 'tuition'>('chapters');
  const [tuitionState, setTuitionState] = useState<TuitionPlannerState>(() =>
    loadTuitionPlannerState(userKey)
  );
  const [activePunch, setActivePunch] = useState<ActiveTuitionPunch | null>(() =>
    loadActiveTuitionPunch(userKey)
  );
  const [dueReminders, setDueReminders] = useState<TuitionClassRecord[]>([]);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const isGuest = !userKey || userKey === 'guest';

  useEffect(() => {
    setTuitionState(loadTuitionPlannerState(userKey));
    setActivePunch(loadActiveTuitionPunch(userKey));
  }, [userKey]);

  useEffect(() => {
    const bump = () => {
      setProfileTick((n) => n + 1);
      setTuitionState(loadTuitionPlannerState(userKey));
    };
    const onTuitionUpdate = () => setTuitionState(loadTuitionPlannerState(userKey));
    window.addEventListener(LOCAL_USER_PROFILE_UPDATED_EVENT, bump);
    window.addEventListener(EXAM_LEDGER_UPDATED_EVENT, bump);
    window.addEventListener(WORKSPACE_STATES_HYDRATED_EVENT, bump);
    window.addEventListener(TUITION_PLANNER_UPDATED_EVENT, onTuitionUpdate);
    return () => {
      window.removeEventListener(LOCAL_USER_PROFILE_UPDATED_EVENT, bump);
      window.removeEventListener(EXAM_LEDGER_UPDATED_EVENT, bump);
      window.removeEventListener(WORKSPACE_STATES_HYDRATED_EVENT, bump);
      window.removeEventListener(TUITION_PLANNER_UPDATED_EVENT, onTuitionUpdate);
    };
  }, [userKey]);

  // Reminder polling + auto Study Time Log check for completed tuition classes with autoLogPunchInOut
  useEffect(() => {
    const checkRemindersAndAutoLog = () => {
      const current = loadTuitionPlannerState(userKey);
      const dueNow = getDueTuitionReminderNotifications(current);
      if (dueNow.length > 0) {
        setDueReminders((prev) => {
          const seen = new Set(prev.map((x) => x.id));
          const merged = [...prev];
          for (const item of dueNow) {
            if (!seen.has(item.id)) merged.push(item);
          }
          return merged;
        });

        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          for (const cls of dueNow) {
            try {
              new Notification(`Tuition Class Reminder · ${cls.subject}`, {
                body: `${cls.chapterFocused} (${cls.startTime}–${cls.endTime}) · ${
                  cls.kind === 'doubt' ? 'Doubt Class' : cls.kind === 'extra' ? 'Extra Class' : 'Regular Class'
                }`,
              });
            } catch {
              // ignore notification error in sandboxed iframes
            }
          }
        }
      }

      // Auto Punch-In/Out log for today's finished tuition classes where user opted in
      const now = new Date();
      const todayIso = getTodayIsoLocal(now);
      const nowMin = now.getHours() * 60 + now.getMinutes();
      for (const cls of current.classes) {
        if (!cls.autoLogPunchInOut) continue;
        if (!doesClassOccurOnDate(cls, todayIso)) continue;
        if (cls.loggedOccurrences?.includes(todayIso)) continue;
        const dayTiming = getTuitionTimingForDate(cls, todayIso);
        const endMin = timeToMinutes(dayTiming.endTime);
        if (nowMin >= endMin) {
          const sDate = new Date(`${todayIso}T${dayTiming.startTime}:00`);
          const eDate = new Date(`${todayIso}T${dayTiming.endTime}:00`);
          if (!Number.isNaN(sDate.getTime()) && !Number.isNaN(eDate.getTime()) && eDate > sDate) {
            void logTuitionAsStudyPunchInOut({
              userKey,
              cls,
              inMs: sDate.getTime(),
              outMs: eDate.getTime(),
              dateIso: todayIso,
              isGuest,
            }).then((res) => {
              if (res.ok) {
                setFeedbackMsg(
                  `Auto-logged ${res.durationMinutes}m tuition session (${cls.subject} · ${cls.chapterFocused}) to Study Time Log.`
                );
              }
            });
          }
        }
      }
    };

    checkRemindersAndAutoLog();
    const tid = window.setInterval(checkRemindersAndAutoLog, 30_000);
    return () => window.clearInterval(tid);
  }, [userKey, isGuest]);

  const report = useMemo(() => {
    const profileOverride = loadLocalUserProfile(userKey);
    return generateStudyAdvisorReport({
      userKey,
      tasks,
      notebooks,
      notePages,
      exams,
      countdowns,
      studyLogs,
      ledgerExams,
      profileOverride,
    });
  }, [userKey, tasks, notebooks, notePages, exams, countdowns, studyLogs, ledgerExams, profileTick]);

  const recommendedChaptersBySubject = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of report.subjectSummaries) {
      map[s.subject] = s.topChapterToTouch;
    }
    return map;
  }, [report.subjectSummaries]);

  const handleUpdateTuitionState = (next: TuitionPlannerState) => {
    setTuitionState(next);
    saveTuitionPlannerState(userKey, next, { isGuest });
  };

  const handlePunchInTuition = (cls: TuitionClassRecord) => {
    const nextPunch: ActiveTuitionPunch = {
      classId: cls.id,
      title: cls.title,
      subject: cls.subject,
      chapterFocused: cls.chapterFocused,
      kind: cls.kind,
      punchInMs: Date.now(),
    };
    setActivePunch(nextPunch);
    saveActiveTuitionPunch(userKey, nextPunch);
    setFeedbackMsg(`Punched IN for ${cls.subject} (${cls.chapterFocused}).`);
  };

  const handlePunchOutTuition = async () => {
    if (!activePunch) return;
    const cls: TuitionClassRecord =
      tuitionState.classes.find((c) => c.id === activePunch.classId) || {
        id: activePunch.classId,
        title: activePunch.title,
        kind: activePunch.kind,
        subject: activePunch.subject,
        chapterFocused: activePunch.chapterFocused,
        daysOfWeek: [],
        specificDate: getTodayIsoLocal(),
        startTime: new Date(activePunch.punchInMs).toTimeString().slice(0, 5),
        endTime: new Date().toTimeString().slice(0, 5),
        reminderMinutesBefore: 15,
        autoLogPunchInOut: true,
        loggedOccurrences: [],
      };
    const res = await logTuitionAsStudyPunchInOut({
      userKey,
      cls,
      inMs: activePunch.punchInMs,
      outMs: Date.now(),
      dateIso: getTodayIsoLocal(),
      isGuest,
    });
    setActivePunch(null);
    saveActiveTuitionPunch(userKey, null);
    if (res.ok) {
      setFeedbackMsg(
        `Punched OUT & saved ${res.durationMinutes}m Study Time Log for ${cls.subject} — ${cls.chapterFocused}.`
      );
    } else {
      setFeedbackMsg(res.error || 'Could not log study session.');
    }
  };

  // Show upcoming classes occurring today right in banner
  const todayIso = getTodayIsoLocal();
  const upcomingTodayClasses = useMemo(() => {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    return tuitionState.classes
      .filter((c) => doesClassOccurOnDate(c, todayIso) && timeToMinutes(c.endTime) >= nowMin)
      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  }, [tuitionState.classes, todayIso]);

  return (
    <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Target className="h-4 w-4 text-blue-600 dark:text-cyan-400 shrink-0" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Subject-Chapter &amp; Tuition Planner
            </h2>
            <span className="rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:text-cyan-300">
              Aim: {report.aim}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {report.focusHeadline}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('study-pulse')}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
          >
            <Activity className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
            StudyPulse{report.pulseBadge.piq !== null ? ` (${report.pulseBadge.piq})` : ''}
          </button>
          <button
            type="button"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent('asan-navigate-section', {
                  detail: { section: 'plans', scrollTargetId: 'supernav-plans-profile' },
                })
              );
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5" />
            Aim &amp; Subjects
          </button>
        </div>
      </div>

      {/* Interactive Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('chapters')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition cursor-pointer ${
              activeTab === 'chapters'
                ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-cyan-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            Chapters to Touch
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition cursor-pointer ${
              activeTab === 'schedule'
                ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-cyan-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Self-Study &amp; Breaks Plan
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tuition')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition cursor-pointer ${
              activeTab === 'tuition'
                ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-cyan-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <CalendarClock className="h-3.5 w-3.5" />
            Tuition Classes &amp; Punch Log ({tuitionState.classes.length})
          </button>
        </div>

        {activePunch && activeTab !== 'tuition' && (
          <button
            type="button"
            onClick={() => void handlePunchOutTuition()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500 cursor-pointer"
          >
            <LogOut className="h-3 w-3" />
            Punch Out: {activePunch.subject}
          </button>
        )}
      </div>

      {/* Live Tuition Class Reminder Banner */}
      {(dueReminders.length > 0 || upcomingTodayClasses.length > 0) && (
        <div className="rounded-xl border border-amber-300/70 bg-amber-50/75 dark:border-amber-700/60 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <div className="min-w-0">
              {dueReminders.length > 0 ? (
                <span className="font-semibold text-amber-900 dark:text-amber-200">
                  Class Reminder: {dueReminders[0].subject} — {dueReminders[0].chapterFocused} ({dueReminders[0].startTime}–{dueReminders[0].endTime})
                </span>
              ) : (
                <span className="text-amber-900 dark:text-amber-200">
                  Next class today: <strong>{upcomingTodayClasses[0].subject}</strong> ({upcomingTodayClasses[0].chapterFocused}) at{' '}
                  <strong className="font-mono">{upcomingTodayClasses[0].startTime}</strong>
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {dueReminders.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  handlePunchInTuition(dueReminders[0]);
                  setDueReminders((prev) => prev.slice(1));
                }}
                className="rounded-md bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-2 py-0.5 text-[10.5px] font-semibold cursor-pointer"
              >
                Punch In
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('tuition')}
              className="font-semibold text-amber-800 dark:text-amber-300 underline text-[11px] cursor-pointer"
            >
              Manage Classes
            </button>
          </div>
        </div>
      )}

      {feedbackMsg && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-3 py-1.5 text-xs text-blue-800 dark:text-blue-200">
          <span>{feedbackMsg}</span>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="text-[10.5px] font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {activeTab === 'schedule' || activeTab === 'tuition' ? (
        <StudyCadenceAndTuitionTab
          mode={activeTab}
          userKey={userKey}
          isGuest={isGuest}
          subjects={report.subjects}
          recommendedChaptersBySubject={recommendedChaptersBySubject}
          state={tuitionState}
          activePunch={activePunch}
          onUpdateState={handleUpdateTuitionState}
          onPunchInTuition={handlePunchInTuition}
          onPunchOutTuition={handlePunchOutTuition}
          onFeedback={setFeedbackMsg}
        />
      ) : (
        <>
          {/* Unified Telemetry Signal Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-3 py-2">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Tests Done / Avg</div>
              <div className="font-display text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                {report.metrics.testsDoneCount}
                {report.metrics.avgScorePct !== null ? ` · ${report.metrics.avgScorePct}%` : ''}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-3 py-2">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Tests Upcoming</div>
              <div className="font-display text-sm font-bold text-blue-600 dark:text-cyan-400 tabular-nums">
                {report.metrics.testsUpcomingCount} scheduled
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-3 py-2">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Preparation &amp; Tasks</div>
              <div className="font-display text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                {report.metrics.pendingTasksCount} open ·{' '}
                {report.pulseBadge.syllabusPct !== null ? `${report.pulseBadge.syllabusPct}% syll.` : 'Active'}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-3 py-2">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">StudyPulse Revision</div>
              <div className="font-display text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {report.pulseBadge.revisionPct !== null ? `${report.pulseBadge.revisionPct}% rev` : 'Ready'}
                {report.pulseBadge.tmq !== null ? ` · TMQ ${report.pulseBadge.tmq}` : ''}
              </div>
            </div>
          </div>

          {/* Subject Radar */}
          {!compact && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {report.subjectSummaries.map((sub) => (
                <div
                  key={sub.subject}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3 flex flex-col justify-between gap-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-xs text-slate-900 dark:text-slate-100 truncate">
                      {sub.subject}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        sub.status === 'needs-attention'
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          : sub.status === 'upcoming-focus'
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                            : sub.status === 'untouched'
                              ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      }`}
                    >
                      {sub.status === 'needs-attention'
                        ? 'Needs Touch'
                        : sub.status === 'upcoming-focus'
                          ? `Exam in ${sub.upcomingDays}d`
                          : sub.status === 'untouched'
                            ? 'Untouched'
                            : 'Steady'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                    Next: <strong className="font-semibold">{sub.topChapterToTouch}</strong>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>{sub.testAvgPct !== null ? `Avg ${sub.testAvgPct}%` : 'No graded test'}</span>
                    <span>{sub.loggedMinutes}m logged · {sub.pendingTasks} tasks</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Ranked Chapter Suggestions */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Flame className="h-3.5 w-3.5 text-amber-500" />
                Recommended Chapters Right Now
              </span>
              <span className="text-[10px] normal-case font-normal">
                {report.subjects.length} active subjects
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {report.recommendations.slice(0, compact ? 4 : 6).map((rec) => {
                const style = URGENCY_BADGE[rec.urgency];
                return (
                  <div
                    key={rec.id}
                    className={`rounded-xl border ${style.borderClass} bg-slate-50/60 dark:bg-slate-900/50 p-3 flex flex-col justify-between gap-2`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-blue-600 dark:text-cyan-400 truncate">
                          {rec.subject}
                        </span>
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${style.badgeClass}`}>
                          {style.label} · {rec.recommendedMinutes}m
                        </span>
                      </div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                        {rec.chapter}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {rec.reason}
                      </div>
                      <div className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
                        {rec.suggestedAction}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-slate-200/70 dark:border-slate-800/70">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[65%]">
                        {rec.sourceSignals[0] || 'Aim weighted'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate(rec.targetSection)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-cyan-400 hover:underline shrink-0 cursor-pointer"
                      >
                        Open Tool <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
