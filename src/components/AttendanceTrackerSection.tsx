import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck,
  Cloud,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ConfirmActionModal } from './ConfirmActionModal';
import { workspaceStateSync } from '../lib/workspaceStateSync';
import type { CalendarEventItem } from '../types';

export type AttendanceDayStatus =
  | 'actual_present'
  | 'actual_absent'
  | 'planned_present'
  | 'planned_absent';

export type AttendanceBrush = AttendanceDayStatus | 'holiday' | 'clear';

export interface AttendanceSetupSlot {
  id: string;
  name: string;
  termStart: string;
  termEnd: string;
  excludeWeekdays: number[]; // 0=Sun..6=Sat
  holidays: string[]; // YYYY-MM-DD
  targetPct: number;
  assumedPresentDays: number;
  assumedAbsentDays: number;
  actualPresentDays: number;
  actualAbsentDays: number;
  dayStatuses?: Record<string, AttendanceDayStatus>;
}

interface AttendanceTrackerSectionProps {
  calendarEvents: CalendarEventItem[];
}

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function createDefaultSetups(): AttendanceSetupSlot[] {
  const year = new Date().getFullYear();
  return [
    {
      id: 'att_slot_1',
      name: 'School Term 1 (Primary Slot)',
      termStart: `${year}-04-01`,
      termEnd: `${year}-12-31`,
      excludeWeekdays: [0],
      holidays: [],
      targetPct: 75,
      assumedPresentDays: 10,
      assumedAbsentDays: 2,
      actualPresentDays: 0,
      actualAbsentDays: 0,
      dayStatuses: {},
    },
    {
      id: 'att_slot_2',
      name: 'Lab / Coaching Parallel Slot',
      termStart: `${year}-04-01`,
      termEnd: `${year}-12-31`,
      excludeWeekdays: [0, 6],
      holidays: [],
      targetPct: 80,
      assumedPresentDays: 6,
      assumedAbsentDays: 1,
      actualPresentDays: 0,
      actualAbsentDays: 0,
      dayStatuses: {},
    },
  ];
}

function enumerateWorkingDays(
  startIso: string,
  endIso: string,
  excludeWeekdays: number[],
  holidays: string[]
): { totalDays: number; excludedWeekendCount: number; holidayCountInRange: number; workingDates: string[] } {
  if (!startIso || !endIso) {
    return { totalDays: 0, excludedWeekendCount: 0, holidayCountInRange: 0, workingDates: [] };
  }
  const s = new Date(`${startIso}T00:00:00`);
  const e = new Date(`${endIso}T00:00:00`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) {
    return { totalDays: 0, excludedWeekendCount: 0, holidayCountInRange: 0, workingDates: [] };
  }
  const holidaySet = new Set(holidays);
  const exclSet = new Set(excludeWeekdays);
  const workingDates: string[] = [];
  let totalDays = 0;
  let excludedWeekendCount = 0;
  let holidayCountInRange = 0;

  const cur = new Date(s);
  let safety = 0;
  while (cur <= e && safety < 1500) {
    safety++;
    totalDays++;
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, '0');
    const d = String(cur.getDate()).padStart(2, '0');
    const iso = `${y}-${m}-${d}`;
    const dow = cur.getDay();

    if (exclSet.has(dow)) {
      excludedWeekendCount++;
    } else if (holidaySet.has(iso)) {
      holidayCountInRange++;
    } else {
      workingDates.push(iso);
    }
    cur.setDate(cur.getDate() + 1);
  }
  return { totalDays, excludedWeekendCount, holidayCountInRange, workingDates };
}

function countStatusesOnWorkingDays(
  dayStatuses: Record<string, AttendanceDayStatus> | undefined,
  workingDates: string[]
) {
  const workSet = new Set(workingDates);
  let actualPresentDays = 0;
  let actualAbsentDays = 0;
  let assumedPresentDays = 0;
  let assumedAbsentDays = 0;
  if (!dayStatuses) {
    return { actualPresentDays, actualAbsentDays, assumedPresentDays, assumedAbsentDays, totalMarked: 0 };
  }
  for (const [iso, status] of Object.entries(dayStatuses)) {
    if (!workSet.has(iso)) continue;
    if (status === 'actual_present') actualPresentDays++;
    else if (status === 'actual_absent') actualAbsentDays++;
    else if (status === 'planned_present') assumedPresentDays++;
    else if (status === 'planned_absent') assumedAbsentDays++;
  }
  return {
    actualPresentDays,
    actualAbsentDays,
    assumedPresentDays,
    assumedAbsentDays,
    totalMarked: actualPresentDays + actualAbsentDays + assumedPresentDays + assumedAbsentDays,
  };
}

/**
 * Reconciles numeric counts <-> chronological per-date map so that:
 * - Present days appear chronologically BEFORE trailing absent simulations rather than dumping all absent days at Day 1.
 * - Actuals fill backward/up-to-today chronologically; Future Planned fills from today onward.
 * - Any explicit per-date marks by the user are preserved first.
 */
function buildEffectiveDayStatusMap(
  slot: AttendanceSetupSlot,
  workingDates: string[],
  todayIso: string
): Record<string, AttendanceDayStatus> {
  const explicit = slot.dayStatuses || {};
  const workSet = new Set(workingDates);
  const result: Record<string, AttendanceDayStatus> = {};

  for (const [iso, st] of Object.entries(explicit)) {
    if (workSet.has(iso)) {
      result[iso] = st;
    }
  }

  const counts = countStatusesOnWorkingDays(result, workingDates);
  let remActualPresent = Math.max(0, slot.actualPresentDays - counts.actualPresentDays);
  let remActualAbsent = Math.max(0, slot.actualAbsentDays - counts.actualAbsentDays);
  let remPlanPresent = Math.max(0, slot.assumedPresentDays - counts.assumedPresentDays);
  let remPlanAbsent = Math.max(0, slot.assumedAbsentDays - counts.assumedAbsentDays);

  const pastPool = workingDates.filter((d) => d <= todayIso && !result[d]);
  const futurePool = workingDates.filter((d) => d > todayIso && !result[d]);
  const fallbackPool = [...futurePool, ...pastPool];

  // Fill actual present chronologically from pastPool (or overall working dates if term starts in future)
  const actualTargets = pastPool.length >= remActualPresent + remActualAbsent
    ? pastPool
    : workingDates.filter((d) => !result[d]);

  for (const iso of actualTargets) {
    if (result[iso]) continue;
    if (remActualPresent > 0) {
      result[iso] = 'actual_present';
      remActualPresent--;
    } else if (remActualAbsent > 0) {
      result[iso] = 'actual_absent';
      remActualAbsent--;
    } else {
      break;
    }
  }

  // Fill future planned days starting from the first unmarked day >= todayIso (never jumping before actuals)
  const planTargets = [
    ...workingDates.filter((d) => d >= todayIso && !result[d]),
    ...fallbackPool.filter((d) => !result[d]),
  ];
  const seenPlan = new Set<string>();
  for (const iso of planTargets) {
    if (seenPlan.has(iso) || result[iso]) continue;
    seenPlan.add(iso);
    if (remPlanPresent > 0) {
      result[iso] = 'planned_present';
      remPlanPresent--;
    } else if (remPlanAbsent > 0) {
      result[iso] = 'planned_absent';
      remPlanAbsent--;
    } else {
      break;
    }
  }

  // Auto-promote any planned status on or before today into actual if not manually overwritten
  for (const iso of workingDates) {
    if (iso > todayIso) continue;
    if (result[iso] === 'planned_present') result[iso] = 'actual_present';
    else if (result[iso] === 'planned_absent') result[iso] = 'actual_absent';
  }

  return result;
}

function promoteDuePlannedStatuses(
  slots: AttendanceSetupSlot[],
  todayIso: string
): { nextSlots: AttendanceSetupSlot[]; changed: boolean } {
  let changed = false;
  const nextSlots = slots.map((slot) => {
    const map = slot.dayStatuses;
    if (!map || Object.keys(map).length === 0) return slot;
    let slotChanged = false;
    const nextMap: Record<string, AttendanceDayStatus> = { ...map };
    for (const [iso, st] of Object.entries(nextMap)) {
      if (iso <= todayIso && st === 'planned_present') {
        nextMap[iso] = 'actual_present';
        slotChanged = true;
      } else if (iso <= todayIso && st === 'planned_absent') {
        nextMap[iso] = 'actual_absent';
        slotChanged = true;
      }
    }
    if (!slotChanged) return slot;
    changed = true;
    const cal = enumerateWorkingDays(slot.termStart, slot.termEnd, slot.excludeWeekdays, slot.holidays);
    const synced = countStatusesOnWorkingDays(nextMap, cal.workingDates);
    return {
      ...slot,
      dayStatuses: nextMap,
      actualPresentDays: synced.actualPresentDays,
      actualAbsentDays: synced.actualAbsentDays,
      assumedPresentDays: synced.assumedPresentDays,
      assumedAbsentDays: synced.assumedAbsentDays,
    };
  });
  return { nextSlots, changed };
}

function formatDayStatusLabel(st: AttendanceDayStatus | 'holiday' | 'clear' | undefined): string {
  switch (st) {
    case 'actual_present':
      return 'Present';
    case 'actual_absent':
      return 'Absent';
    case 'planned_present':
      return 'Planned Present';
    case 'planned_absent':
      return 'Planned Absent';
    case 'holiday':
      return 'Holiday';
    case 'clear':
      return 'Unmarked';
    default:
      return 'Unmarked';
  }
}

export const AttendanceTrackerSection: React.FC<AttendanceTrackerSectionProps> = ({
  calendarEvents,
}) => {
  const { dbUser, firebaseUser, isGuest } = useAuth();
  const userKey = dbUser?.id || firebaseUser?.uid || 'guest';
  const signedIn = Boolean((dbUser || firebaseUser) && !isGuest);
  const todayIso = useMemo(() => getLocalTodayIso(), []);

  const [setups, setSetups] = useState<AttendanceSetupSlot[]>(createDefaultSetups);
  const [activeId, setActiveId] = useState<string>('att_slot_1');
  const [holidayInput, setHolidayInput] = useState('');
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [activeBrush, setActiveBrush] = useState<AttendanceBrush>('actual_present');
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    danger?: boolean;
    action: () => void;
  } | null>(null);

  useEffect(() => {
    const fallback = createDefaultSetups();
    const local = workspaceStateSync.readLocal<AttendanceSetupSlot[]>(String(userKey), 'attendance_tracker_setups', fallback);
    if (Array.isArray(local) && local.length > 0) {
      const { nextSlots, changed } = promoteDuePlannedStatuses(local, todayIso);
      setSetups(nextSlots);
      setActiveId(nextSlots[0].id);
      if (changed) {
        void workspaceStateSync.saveKey(String(userKey), signedIn, 'attendance_tracker_setups', nextSlots);
      }
    }
    if (signedIn) {
      workspaceStateSync
        .loadKey<AttendanceSetupSlot[]>(String(userKey), true, 'attendance_tracker_setups', fallback)
        .then((rows) => {
          if (Array.isArray(rows) && rows.length > 0) {
            const { nextSlots, changed } = promoteDuePlannedStatuses(rows, todayIso);
            setSetups(nextSlots);
            setActiveId((prev) => (nextSlots.some((r) => r.id === prev) ? prev : nextSlots[0].id));
            if (changed) {
              void workspaceStateSync.saveKey(String(userKey), true, 'attendance_tracker_setups', nextSlots);
            }
          }
        });
    }
  }, [userKey, signedIn, todayIso]);

  const persistSetups = async (next: AttendanceSetupSlot[], explicitMsg?: string) => {
    setSetups(next);
    await workspaceStateSync.saveKey(String(userKey), signedIn, 'attendance_tracker_setups', next);
    if (explicitMsg) {
      setSaveStatus(explicitMsg);
      window.setTimeout(() => setSaveStatus(null), 2600);
    }
  };

  const active = useMemo(
    () => setups.find((s) => s.id === activeId) || setups[0],
    [setups, activeId]
  );

  const updateActive = (patch: Partial<AttendanceSetupSlot>) => {
    if (!active) return;
    const next = setups.map((s) => (s.id === active.id ? { ...s, ...patch } : s));
    void persistSetups(next);
  };

  const calc = useMemo(() => {
    if (!active) return null;
    const cal = enumerateWorkingDays(active.termStart, active.termEnd, active.excludeWeekdays, active.holidays);
    const totalScheduled = cal.workingDates.length;

    const effectiveMap = buildEffectiveDayStatusMap(active, cal.workingDates, todayIso);
    const currentCompleted = active.actualPresentDays + active.actualAbsentDays;
    const currentPct = currentCompleted > 0 ? (active.actualPresentDays / currentCompleted) * 100 : 100;

    const projPresent = active.actualPresentDays + active.assumedPresentDays;
    const projAbsent = active.actualAbsentDays + active.assumedAbsentDays;
    const projTotal = projPresent + projAbsent;
    const projectedPct = projTotal > 0 ? (projPresent / projTotal) * 100 : 100;

    const remainingTermDays = Math.max(0, totalScheduled - projTotal);
    const fullTermPresentWithRemaining = projPresent + remainingTermDays;
    const endOfTermMaxPct = totalScheduled > 0 ? (fullTermPresentWithRemaining / totalScheduled) * 100 : 0;

    const reqRatio = active.targetPct / 100;
    const safeAbsencesLeft = Math.max(0, Math.floor(totalScheduled * (1 - reqRatio)) - projAbsent);
    const neededConsecutivePresent =
      projectedPct >= active.targetPct
        ? 0
        : reqRatio >= 1
        ? 999
        : Math.max(0, Math.ceil((reqRatio * projTotal - projPresent) / (1 - reqRatio)));

    const explicitAbsentDates = Object.entries(effectiveMap)
      .filter(([, st]) => st === 'actual_absent' || st === 'planned_absent')
      .sort(([a], [b]) => a.localeCompare(b));

    const explicitCount = Object.keys(active.dayStatuses || {}).length;

    return {
      ...cal,
      effectiveMap,
      explicitAbsentDates,
      explicitCount,
      totalScheduled,
      currentCompleted,
      currentPct,
      projPresent,
      projAbsent,
      projTotal,
      projectedPct,
      remainingTermDays,
      endOfTermMaxPct,
      safeAbsencesLeft,
      neededConsecutivePresent,
    };
  }, [active, todayIso]);

  const applyNumericDeltaToCalendar = (
    field: 'actualPresentDays' | 'actualAbsentDays' | 'assumedPresentDays' | 'assumedAbsentDays',
    nextVal: number
  ) => {
    if (!active || !calc) return;
    const val = Math.max(0, nextVal);
    // Start from current effective map if explicit date marks exist, so manual tweaks add/remove chronologically
    if ((active.dayStatuses && Object.keys(active.dayStatuses).length > 0)) {
      const targetStatus: AttendanceDayStatus =
        field === 'actualPresentDays'
          ? 'actual_present'
          : field === 'actualAbsentDays'
          ? 'actual_absent'
          : field === 'assumedPresentDays'
          ? 'planned_present'
          : 'planned_absent';

      const nextMap: Record<string, AttendanceDayStatus> = { ...(active.dayStatuses || {}) };
      const currentOfType = calc.workingDates.filter((d) => nextMap[d] === targetStatus);
      const diff = val - currentOfType.length;

      if (diff > 0) {
        const isActual = field === 'actualPresentDays' || field === 'actualAbsentDays';
        const candidates = isActual
          ? calc.workingDates.filter((d) => d <= todayIso && !nextMap[d])
          : calc.workingDates.filter((d) => d >= todayIso && !nextMap[d]);
        const fallbackCandidates = calc.workingDates.filter((d) => !nextMap[d]);
        const pool = candidates.length >= diff ? candidates : [...candidates, ...fallbackCandidates.filter((d) => !candidates.includes(d))];
        for (let i = 0; i < diff && i < pool.length; i++) {
          nextMap[pool[i]] = targetStatus;
        }
      } else if (diff < 0) {
        const toRemove = -diff;
        for (let i = currentOfType.length - 1; i >= Math.max(0, currentOfType.length - toRemove); i--) {
          delete nextMap[currentOfType[i]];
        }
      }
      const syncedCounts = countStatusesOnWorkingDays(nextMap, calc.workingDates);
      updateActive({
        dayStatuses: nextMap,
        actualPresentDays: syncedCounts.actualPresentDays,
        actualAbsentDays: syncedCounts.actualAbsentDays,
        assumedPresentDays: syncedCounts.assumedPresentDays,
        assumedAbsentDays: syncedCounts.assumedAbsentDays,
      });
    } else {
      updateActive({ [field]: val });
    }
  };

  const handleCalendarDayClick = (iso: string) => {
    if (!active || !calc) return;
    const isAlreadyHoliday = active.holidays.includes(iso);
    const currentStatus = calc.effectiveMap[iso];
    const isLockedActual =
      isAlreadyHoliday ||
      currentStatus === 'actual_present' ||
      currentStatus === 'actual_absent';

    const applyEdit = () => {
      if (activeBrush === 'holiday') {
        const nextHolidays = isAlreadyHoliday
          ? active.holidays.filter((d) => d !== iso)
          : [...active.holidays, iso].sort();
        const nextMap: Record<string, AttendanceDayStatus> = { ...(active.dayStatuses || {}) };
        if (!isAlreadyHoliday) {
          delete nextMap[iso];
        }
        const nextCal = enumerateWorkingDays(active.termStart, active.termEnd, active.excludeWeekdays, nextHolidays);
        const synced = countStatusesOnWorkingDays(nextMap, nextCal.workingDates);
        updateActive({
          holidays: nextHolidays,
          dayStatuses: nextMap,
          actualPresentDays: synced.actualPresentDays,
          actualAbsentDays: synced.actualAbsentDays,
          assumedPresentDays: synced.assumedPresentDays,
          assumedAbsentDays: synced.assumedAbsentDays,
        });
        return;
      }

      if (activeBrush === 'clear' && isAlreadyHoliday) {
        const nextHolidays = active.holidays.filter((d) => d !== iso);
        const nextCal = enumerateWorkingDays(active.termStart, active.termEnd, active.excludeWeekdays, nextHolidays);
        const synced = countStatusesOnWorkingDays(active.dayStatuses || {}, nextCal.workingDates);
        updateActive({
          holidays: nextHolidays,
          actualPresentDays: synced.actualPresentDays,
          actualAbsentDays: synced.actualAbsentDays,
          assumedPresentDays: synced.assumedPresentDays,
          assumedAbsentDays: synced.assumedAbsentDays,
        });
        return;
      }

      if (isAlreadyHoliday) return;

      // Materialize current effective map so existing simulated marks stay intact on their dates
      const nextMap: Record<string, AttendanceDayStatus> = { ...calc.effectiveMap };
      if (activeBrush === 'clear' || nextMap[iso] === activeBrush) {
        delete nextMap[iso];
      } else {
        nextMap[iso] = activeBrush;
      }
      const synced = countStatusesOnWorkingDays(nextMap, calc.workingDates);
      updateActive({
        dayStatuses: nextMap,
        actualPresentDays: synced.actualPresentDays,
        actualAbsentDays: synced.actualAbsentDays,
        assumedPresentDays: synced.assumedPresentDays,
        assumedAbsentDays: synced.assumedAbsentDays,
      });
    };

    if (isLockedActual) {
      if (isAlreadyHoliday && activeBrush !== 'holiday' && activeBrush !== 'clear') return;
      const fromLabel = isAlreadyHoliday ? 'Holiday' : formatDayStatusLabel(currentStatus);
      const toLabel =
        activeBrush === 'clear' || (isAlreadyHoliday && activeBrush === 'holiday') || currentStatus === activeBrush
          ? 'Unmarked'
          : formatDayStatusLabel(activeBrush);
      setPendingConfirm({
        title: `Confirm Attendance Edit (${iso})`,
        message: `This date is already marked as ${fromLabel}. Are you sure you want to change it to ${toLabel}?`,
        confirmLabel: 'Confirm Edit',
        danger: toLabel === 'Unmarked' || toLabel === 'Absent',
        action: applyEdit,
      });
      return;
    }

    applyEdit();
  };

  const handleAutoFillPastPresent = () => {
    if (!active || !calc) return;
    const nextMap: Record<string, AttendanceDayStatus> = { ...(active.dayStatuses || {}) };
    for (const iso of calc.workingDates) {
      if (iso <= todayIso && !nextMap[iso]) {
        nextMap[iso] = 'actual_present';
      }
    }
    const synced = countStatusesOnWorkingDays(nextMap, calc.workingDates);
    updateActive({
      dayStatuses: nextMap,
      actualPresentDays: synced.actualPresentDays,
      actualAbsentDays: synced.actualAbsentDays,
      assumedPresentDays: synced.assumedPresentDays,
      assumedAbsentDays: synced.assumedAbsentDays,
    });
    setSaveStatus('Auto-filled unmarked past working days up to today as Present.');
    window.setTimeout(() => setSaveStatus(null), 2600);
  };

  const handleResetDateMarks = () => {
    if (!active) return;
    setPendingConfirm({
      title: 'Clear All Attendance Marks',
      message: `Are you sure you want to clear all Present, Absent, and Planned marks for "${active.name}"?`,
      confirmLabel: 'Clear All',
      danger: true,
      action: () => {
        updateActive({
          dayStatuses: {},
          actualPresentDays: 0,
          actualAbsentDays: 0,
          assumedPresentDays: 0,
          assumedAbsentDays: 0,
        });
      },
    });
  };

  const handleAddHoliday = () => {
    if (!active || !holidayInput) return;
    if (active.holidays.includes(holidayInput)) return;
    updateActive({ holidays: [...active.holidays, holidayInput].sort() });
    setHolidayInput('');
  };

  const handleImportCalendarHolidays = () => {
    if (!active) return;
    const imported = calendarEvents
      .filter((ev) => {
        const t = `${ev.title} ${ev.category} ${ev.notes || ''}`.toLowerCase();
        return t.includes('holiday') || t.includes('vacation') || t.includes('break') || ev.category === 'holiday';
      })
      .map((ev) => ev.eventDate)
      .filter(Boolean);
    const merged = Array.from(new Set([...active.holidays, ...imported])).sort();
    updateActive({ holidays: merged });
    setSaveStatus(`Imported ${merged.length - active.holidays.length} holiday date(s) from Calendar events.`);
    window.setTimeout(() => setSaveStatus(null), 2600);
  };

  const addParallelSetup = () => {
    const id = `att_slot_${Date.now().toString(36)}`;
    const nextSlot: AttendanceSetupSlot = {
      id,
      name: `Parallel Attendance Slot #${setups.length + 1}`,
      termStart: active?.termStart || `${new Date().getFullYear()}-04-01`,
      termEnd: active?.termEnd || `${new Date().getFullYear()}-12-31`,
      excludeWeekdays: [0],
      holidays: [],
      targetPct: 75,
      assumedPresentDays: 0,
      assumedAbsentDays: 0,
      actualPresentDays: 0,
      actualAbsentDays: 0,
      dayStatuses: {},
    };
    const next = [...setups, nextSlot];
    void persistSetups(next, 'Created new parallel attendance slot.');
    setActiveId(id);
  };

  if (!active || !calc) return null;

  return (
    <div className="space-y-5">
      {/* Multi-Setup Parallel Slots Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CalendarCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              Attendance Percentage Calculator &amp; Future Absence Planner
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click exact dates to mark Actual Present/Absent or Future Planned days chronologically, mark holidays, and sync directly to Postgres/Supabase DB.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={addParallelSetup}
              className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> New Slot
            </button>
            <button
              type="button"
              onClick={() => void persistSetups(setups, signedIn ? 'Saved attendance slots to Supabase/Postgres DB!' : 'Saved locally (sign in for cloud sync).')}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1"
            >
              <Cloud className="w-3.5 h-3.5" /> Save to DB
            </button>
          </div>
        </div>

        {/* Parallel Slot Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {setups.map((slot) => (
            <div
              key={slot.id}
              className={`flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                slot.id === active.id
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <button type="button" onClick={() => setActiveId(slot.id)} className="text-left">
                {slot.name}
              </button>
              {setups.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const next = setups.filter((x) => x.id !== slot.id);
                    void persistSetups(next);
                    if (activeId === slot.id) setActiveId(next[0].id);
                  }}
                  className="ml-1 text-rose-500 hover:text-rose-400"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>

        {saveStatus && (
          <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
            {saveStatus}
          </div>
        )}
      </div>

      {/* Main Configuration & Live Projections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Term, Weekends & Holidays */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-500">Slot Label</label>
            <input
              value={active.name}
              onChange={(e) => updateActive({ name: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-1.5 text-xs font-semibold"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-500">Term Start Date</span>
              <input
                type="date"
                value={active.termStart}
                onChange={(e) => updateActive({ termStart: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-500">Term End Date</span>
              <input
                type="date"
                value={active.termEnd}
                onChange={(e) => updateActive({ termEnd: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-500">Recurring Off-Days (Weekends)</span>
            <div className="flex flex-wrap gap-1">
              {WEEKDAY_NAMES.map((d, idx) => {
                const off = active.excludeWeekdays.includes(idx);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() =>
                      updateActive({
                        excludeWeekdays: off
                          ? active.excludeWeekdays.filter((x) => x !== idx)
                          : [...active.excludeWeekdays, idx],
                      })
                    }
                    className={`px-2 py-1 rounded text-[11px] font-semibold border ${
                      off
                        ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-400 text-rose-700 dark:text-rose-300'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-500">
                Marked Holidays ({active.holidays.length})
              </span>
              <button
                type="button"
                onClick={handleImportCalendarHolidays}
                className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
              >
                Import Calendar Events
              </button>
            </div>
            <div className="flex gap-1.5">
              <input
                type="date"
                value={holidayInput}
                onChange={(e) => setHolidayInput(e.target.value)}
                className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-1 text-xs"
              />
              <button
                type="button"
                onClick={handleAddHoliday}
                className="px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold"
              >
                Add
              </button>
            </div>
            <div className="max-h-28 overflow-y-auto flex flex-wrap gap-1">
              {active.holidays.map((h) => (
                <span
                  key={h}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] font-mono text-amber-800 dark:text-amber-300"
                >
                  {h}
                  <button
                    type="button"
                    onClick={() => updateActive({ holidays: active.holidays.filter((x) => x !== h) })}
                    className="text-rose-500 font-bold"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Middle: Actual + Future Absence Scenario Planner */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              Future Absence &amp; Attendance Simulator
            </h3>
            {calc.explicitCount > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                {calc.explicitCount} dated marks
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">Actual Present (P)</span>
              <input
                type="number"
                min={0}
                value={active.actualPresentDays}
                onChange={(e) => applyNumericDeltaToCalendar('actualPresentDays', Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-emerald-300 dark:border-emerald-800 bg-transparent px-3 py-1.5 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-400">Actual Absent (A)</span>
              <input
                type="number"
                min={0}
                value={active.actualAbsentDays}
                onChange={(e) => applyNumericDeltaToCalendar('actualAbsentDays', Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-rose-300 dark:border-rose-800 bg-transparent px-3 py-1.5 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-400">Planned Present (+P)</span>
              <input
                type="number"
                min={0}
                value={active.assumedPresentDays}
                onChange={(e) => applyNumericDeltaToCalendar('assumedPresentDays', Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-cyan-300 dark:border-cyan-800 bg-transparent px-3 py-1.5 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">Planned Absent (~A)</span>
              <input
                type="number"
                min={0}
                value={active.assumedAbsentDays}
                onChange={(e) => applyNumericDeltaToCalendar('assumedAbsentDays', Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-amber-300 dark:border-amber-800 bg-transparent px-3 py-1.5 font-mono"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Minimum Required Attendance Target</span>
              <span className="font-mono font-bold text-blue-600 dark:text-cyan-400">{active.targetPct}%</span>
            </div>
            <input
              type="range"
              min={50}
              max={95}
              step={1}
              value={active.targetPct}
              onChange={(e) => updateActive({ targetPct: Number(e.target.value) })}
              className="w-full accent-emerald-600"
            />
          </label>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3 text-xs space-y-1 font-mono">
            <div>Calendar Span: {calc.totalDays} days</div>
            <div>Weekends Excluded: {calc.excludedWeekendCount} days</div>
            <div>Holidays Excluded: {calc.holidayCountInRange} days</div>
            <div className="font-bold text-slate-900 dark:text-white pt-1 border-t border-slate-200 dark:border-slate-700">
              Total Working Days in Term: {calc.totalScheduled}
            </div>
          </div>
        </div>

        {/* Right: Projected Attendance KPI Card */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-500/15 to-cyan-500/10 border border-emerald-400/40">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span>Projected Scenario Attendance</span>
              {calc.currentCompleted > 0 && (
                <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                  Actual: {calc.currentPct.toFixed(1)}%
                </span>
              )}
            </div>
            <div
              className={`text-3xl font-bold font-mono mt-1 ${
                calc.projectedPct >= active.targetPct
                  ? 'text-emerald-600 dark:text-emerald-300'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {calc.projectedPct.toFixed(2)}%
            </div>
            <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300 mt-1">
              {calc.projPresent} Present ({active.actualPresentDays} actual + {active.assumedPresentDays} planned) / {calc.projTotal} Counted
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="text-slate-500">End-of-Term Maximum Possible</div>
              <div className="font-mono font-bold text-base text-slate-900 dark:text-white">
                {calc.endOfTermMaxPct.toFixed(1)}%
              </div>
              <div className="text-[11px] text-slate-500">
                ({calc.remainingTermDays} remaining working days in term)
              </div>
            </div>

            {calc.projectedPct >= active.targetPct ? (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300">
                Safe Leave Budget Remaining: <strong className="font-mono">{calc.safeAbsencesLeft} day(s)</strong> across the full term while staying above {active.targetPct}%.
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300">
                Recovery Needed: Attend <strong className="font-mono">{calc.neededConsecutivePresent}</strong> consecutive working day(s) to return to {active.targetPct}%.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Attendance Calendar & Pie Chart Breakdown Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Calendar Grid View (8 cols) */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Chronological Term Calendar &amp; Exact Date Logger
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select a marking brush below (including Holiday) and click any date to record or clear it. Click a Holiday again with the Holiday or Eraser brush to unmark.
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleAutoFillPastPresent}
                className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100"
              >
                Fill Past Present
              </button>
              <button
                type="button"
                onClick={handleResetDateMarks}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200"
              >
                Clear All
              </button>
            </div>
          </div>

          {/* Interactive Brush Toolbar + Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500 mr-1">Brush:</span>
              {(
                [
                  { id: 'actual_present' as AttendanceBrush, label: `Actual Present (P) · ${active.actualPresentDays}`, activeCls: 'bg-emerald-600 text-white border-emerald-600', idleCls: 'border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300' },
                  { id: 'actual_absent' as AttendanceBrush, label: `Actual Absent (A) · ${active.actualAbsentDays}`, activeCls: 'bg-rose-600 text-white border-rose-600', idleCls: 'border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300' },
                  { id: 'planned_present' as AttendanceBrush, label: `Plan Present (+P) · ${active.assumedPresentDays}`, activeCls: 'bg-cyan-600 text-white border-cyan-600', idleCls: 'border-cyan-300 dark:border-cyan-800 text-cyan-700 dark:text-cyan-300' },
                  { id: 'planned_absent' as AttendanceBrush, label: `Plan Absent (~A) · ${active.assumedAbsentDays}`, activeCls: 'bg-amber-600 text-white border-amber-600', idleCls: 'border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300' },
                  { id: 'holiday' as AttendanceBrush, label: `Holiday (H) · ${active.holidays.length}`, activeCls: 'bg-amber-500 text-slate-950 border-amber-500', idleCls: 'border-amber-400 dark:border-amber-700 text-amber-800 dark:text-amber-300' },
                  { id: 'clear' as AttendanceBrush, label: 'Eraser', activeCls: 'bg-slate-800 text-white border-slate-800 dark:bg-slate-200 dark:text-slate-900', idleCls: 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300' },
                ]
              ).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setActiveBrush(b.id)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition ${
                    activeBrush === b.id ? b.activeCls : `bg-white dark:bg-slate-900 ${b.idleCls}`
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-amber-500/40 border border-amber-500 inline-block" /> H Holiday ({active.holidays.length})</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm border-2 border-cyan-400 inline-block" /> Today</span>
            </div>
          </div>

          <div className="max-h-96 overflow-y-auto rounded-xl border border-slate-100 dark:border-slate-800 p-3 space-y-3">
            {calc.totalDays === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">Set valid Term Start and End dates to generate calendar view.</p>
            ) : (
              (() => {
                const holidaySet = new Set(active.holidays);
                const exclSet = new Set(active.excludeWeekdays);
                const s = new Date(`${active.termStart}T00:00:00`);
                const e = new Date(`${active.termEnd}T00:00:00`);
                const monthsMap = new Map<string, { label: string; days: { iso: string; d: string; dow: number; isHoliday: boolean; isWeekend: boolean }[] }>();
                const cur = new Date(s);
                let safety = 0;

                while (cur <= e && safety < 1500) {
                  safety++;
                  const y = cur.getFullYear();
                  const m = String(cur.getMonth() + 1).padStart(2, '0');
                  const d = String(cur.getDate()).padStart(2, '0');
                  const iso = `${y}-${m}-${d}`;
                  const dow = cur.getDay();
                  const ymKey = `${y}-${m}`;
                  if (!monthsMap.has(ymKey)) {
                    monthsMap.set(ymKey, {
                      label: cur.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
                      days: [],
                    });
                  }
                  monthsMap.get(ymKey)!.days.push({
                    iso,
                    d,
                    dow,
                    isHoliday: holidaySet.has(iso),
                    isWeekend: exclSet.has(dow),
                  });
                  cur.setDate(cur.getDate() + 1);
                }

                return Array.from(monthsMap.entries()).map(([ymKey, group]) => (
                  <div key={ymKey} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 dark:text-slate-300 px-0.5">
                      <span>{group.label}</span>
                      <span className="text-[10px] font-normal text-slate-400">
                        {group.days.filter((x) => !x.isHoliday && !x.isWeekend).length} working days
                      </span>
                    </div>
                    <div className="grid grid-cols-7 sm:grid-cols-10 md:grid-cols-14 gap-1.5 font-mono text-[11px]">
                      {group.days.map((dayObj) => {
                        const { iso, d, dow, isHoliday, isWeekend } = dayObj;
                        const isToday = iso === todayIso;
                        const st = calc.effectiveMap[iso];
                        const dayShort = WEEKDAY_NAMES[dow];

                        let badge = '—';
                        let bgClass = 'bg-slate-100 dark:bg-slate-800/40 text-slate-400 opacity-55 cursor-default';
                        let title = `${iso} (${dayShort}): Weekend / Off`;

                        if (isHoliday) {
                          badge = 'H';
                          const canEditHoliday = activeBrush === 'holiday' || activeBrush === 'clear';
                          bgClass = `bg-amber-500/25 border border-amber-500/70 text-amber-800 dark:text-amber-300 font-bold ${
                            canEditHoliday ? 'cursor-pointer hover:border-amber-400' : 'cursor-default'
                          }`;
                          title = canEditHoliday
                            ? `${iso} (${dayShort}): Holiday — Click to unmark`
                            : `${iso} (${dayShort}): Holiday (select Holiday or Eraser brush to unmark)`;
                        } else if (!isWeekend) {
                          if (st === 'actual_present') {
                            badge = 'P';
                            bgClass = 'bg-emerald-600 text-white border border-emerald-500 font-bold shadow-xs';
                            title = `${iso} (${dayShort}): Actual Present — Click to update`;
                          } else if (st === 'actual_absent') {
                            badge = 'A';
                            bgClass = 'bg-rose-600 text-white border border-rose-500 font-bold shadow-xs';
                            title = `${iso} (${dayShort}): Actual Absent — Click to update`;
                          } else if (st === 'planned_present') {
                            badge = '+P';
                            bgClass = 'bg-cyan-500/15 border border-dashed border-cyan-500 text-cyan-800 dark:text-cyan-300 font-bold';
                            title = `${iso} (${dayShort}): Planned Future Present — Click to update`;
                          } else if (st === 'planned_absent') {
                            badge = '~A';
                            bgClass = 'bg-amber-500/15 border border-dashed border-rose-500 text-rose-700 dark:text-rose-300 font-bold';
                            title = `${iso} (${dayShort}): Planned Future Absent — Click to update`;
                          } else {
                            badge = dayShort.slice(0, 2);
                            bgClass = 'bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-400';
                            title =
                              activeBrush === 'holiday'
                                ? `${iso} (${dayShort}): Working Day — Click to mark as Holiday`
                                : `${iso} (${dayShort}): Unmarked Working Day — Click to mark`;
                          }
                        }

                        const isTileDisabled =
                          isWeekend || (isHoliday && activeBrush !== 'holiday' && activeBrush !== 'clear');

                        return (
                          <button
                            key={iso}
                            type="button"
                            disabled={isTileDisabled}
                            title={title}
                            onClick={() => handleCalendarDayClick(iso)}
                            className={`h-10 rounded-lg flex flex-col items-center justify-center transition hover:scale-105 disabled:hover:scale-100 ${bgClass} ${
                              isToday ? 'ring-2 ring-cyan-400 ring-offset-1 dark:ring-offset-slate-900' : ''
                            }`}
                          >
                            <span className="text-[11px] leading-none font-bold">{d}</span>
                            <span className="text-[9px] leading-tight opacity-90">{badge}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ));
              })()
            )}
          </div>

          {calc.explicitAbsentDates.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] pt-1">
              <span className="font-semibold text-slate-500">Logged / Planned Absences:</span>
              {calc.explicitAbsentDates.slice(0, 14).map(([dt, st]) => (
                <span
                  key={dt}
                  className={`px-2 py-0.5 rounded font-mono ${
                    st === 'actual_absent'
                      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                      : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-dashed border-rose-500/40'
                  }`}
                >
                  {dt} ({st === 'actual_absent' ? 'A' : '~A'})
                </span>
              ))}
              {calc.explicitAbsentDates.length > 14 && (
                <span className="text-slate-400">+{calc.explicitAbsentDates.length - 14} more</span>
              )}
            </div>
          )}
        </div>

        {/* Pie Chart / Proportional Breakdown Card (4 cols) */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col items-center justify-between space-y-4">
          <div className="w-full text-left">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Attendance Proportions
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Present, absent, and remaining days breakdown.
            </p>
          </div>

          {/* SVG Donut / Pie Chart */}
          <div className="relative w-44 h-44 flex items-center justify-center">
            {(() => {
              const p = calc.projPresent;
              const a = calc.projAbsent;
              const r = calc.remainingTermDays;
              const sum = Math.max(1, p + a + r);
              const pAngle = (p / sum) * 360;
              const aAngle = (a / sum) * 360;
              const rAngle = (r / sum) * 360;

              let accum = 0;
              const getSlice = (deg: number, color: string) => {
                const start = accum;
                accum += deg;
                const end = accum;
                const x1 = 50 + 40 * Math.cos((Math.PI * (start - 90)) / 180);
                const y1 = 50 + 40 * Math.sin((Math.PI * (start - 90)) / 180);
                const x2 = 50 + 40 * Math.cos((Math.PI * (end - 90)) / 180);
                const y2 = 50 + 40 * Math.sin((Math.PI * (end - 90)) / 180);
                const large = deg > 180 ? 1 : 0;
                if (deg <= 0) return null;
                if (deg >= 360) {
                  return <circle cx="50" cy="50" r="40" fill="none" stroke={color} strokeWidth="20" />;
                }
                return <path d={`M 50 50 L ${x1} ${y1} A 40 40 0 ${large} 1 ${x2} ${y2} Z`} fill={color} />;
              };

              return (
                <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-md">
                  {getSlice(pAngle, '#10b981')}
                  {getSlice(aAngle, '#f43f5e')}
                  {getSlice(rAngle, '#64748b')}
                  <circle cx="50" cy="50" r="26" className="fill-white dark:fill-slate-900" />
                  <text x="50" y="47" textAnchor="middle" className="text-[10px] font-bold fill-slate-500">
                    PROJECTED
                  </text>
                  <text x="50" y="60" textAnchor="middle" className="text-[12px] font-extrabold font-mono fill-slate-900 dark:fill-white">
                    {calc.projectedPct.toFixed(0)}%
                  </text>
                </svg>
              );
            })()}
          </div>

          <div className="w-full grid grid-cols-3 gap-2 text-center text-xs font-mono">
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
              <div className="text-[10px] text-emerald-600 font-semibold">Present</div>
              <div className="font-bold text-emerald-700 dark:text-emerald-300">{calc.projPresent}</div>
            </div>
            <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800">
              <div className="text-[10px] text-rose-600 font-semibold">Absent</div>
              <div className="font-bold text-rose-700 dark:text-rose-300">{calc.projAbsent}</div>
            </div>
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <div className="text-[10px] text-slate-500 font-semibold">Remaining</div>
              <div className="font-bold text-slate-700 dark:text-slate-300">{calc.remainingTermDays}</div>
            </div>
          </div>
        </div>
      </div>

      <ConfirmActionModal
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title || 'Confirm Attendance Edit'}
        message={pendingConfirm?.message || ''}
        confirmLabel={pendingConfirm?.confirmLabel || 'Confirm'}
        danger={pendingConfirm?.danger ?? false}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          pendingConfirm?.action();
          setPendingConfirm(null);
        }}
      />
    </div>
  );
};
