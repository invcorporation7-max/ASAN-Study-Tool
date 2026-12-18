import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck,
  Cloud,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { workspaceStateSync } from '../lib/workspaceStateSync';
import type { CalendarEventItem } from '../types';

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
}

interface AttendanceTrackerSectionProps {
  calendarEvents: CalendarEventItem[];
}

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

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

export const AttendanceTrackerSection: React.FC<AttendanceTrackerSectionProps> = ({
  calendarEvents,
}) => {
  const { dbUser, firebaseUser, isGuest } = useAuth();
  const userKey = dbUser?.id || firebaseUser?.uid || 'guest';
  const signedIn = Boolean((dbUser || firebaseUser) && !isGuest);

  const [setups, setSetups] = useState<AttendanceSetupSlot[]>(createDefaultSetups);
  const [activeId, setActiveId] = useState<string>('att_slot_1');
  const [holidayInput, setHolidayInput] = useState('');
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  useEffect(() => {
    const fallback = createDefaultSetups();
    const local = workspaceStateSync.readLocal<AttendanceSetupSlot[]>(String(userKey), 'attendance_tracker_setups', fallback);
    if (Array.isArray(local) && local.length > 0) {
      setSetups(local);
      setActiveId(local[0].id);
    }
    if (signedIn) {
      workspaceStateSync
        .loadKey<AttendanceSetupSlot[]>(String(userKey), true, 'attendance_tracker_setups', fallback)
        .then((rows) => {
          if (Array.isArray(rows) && rows.length > 0) {
            setSetups(rows);
            setActiveId((prev) => (rows.some((r) => r.id === prev) ? prev : rows[0].id));
          }
        });
    }
  }, [userKey, signedIn]);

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

    return {
      ...cal,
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
  }, [active]);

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
              Set Term Start/End dates, mark holidays, simulate future present/absent days across parallel slots, and sync directly to Postgres/Supabase DB.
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
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            Future Absence &amp; Attendance Simulator
          </h3>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-[11px] text-slate-500">Already Present (days)</span>
              <input
                type="number"
                min={0}
                value={active.actualPresentDays}
                onChange={(e) => updateActive({ actualPresentDays: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-1.5 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-slate-500">Already Absent (days)</span>
              <input
                type="number"
                min={0}
                value={active.actualAbsentDays}
                onChange={(e) => updateActive({ actualAbsentDays: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-1.5 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">Assume Future Present</span>
              <input
                type="number"
                min={0}
                value={active.assumedPresentDays}
                onChange={(e) => updateActive({ assumedPresentDays: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full rounded-lg border border-emerald-300 dark:border-emerald-700 bg-transparent px-3 py-1.5 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">Assume Future Absent</span>
              <input
                type="number"
                min={0}
                value={active.assumedAbsentDays}
                onChange={(e) => updateActive({ assumedAbsentDays: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full rounded-lg border border-rose-300 dark:border-rose-700 bg-transparent px-3 py-1.5 font-mono"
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
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Projected Scenario Attendance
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
              {calc.projPresent} Present / {calc.projTotal} Counted Days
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
                Term Calendar Color-Coded View
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Visual breakdown of term days: Holidays (Amber), Present / Working (Emerald), Absent (Rose). Click any working day to toggle status.
              </p>
            </div>
            {/* Color Legend */}
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-emerald-500 inline-block" /> Present ({calc.projPresent})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-rose-500 inline-block" /> Absent ({calc.projAbsent})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-amber-500 inline-block" /> Holiday ({active.holidays.length})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-slate-300 dark:bg-slate-700 inline-block" /> Remaining ({calc.remainingTermDays})
              </span>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-100 dark:border-slate-800 p-3">
            {calc.totalDays === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">Set valid Term Start and End dates to generate calendar view.</p>
            ) : (
              <div className="grid grid-cols-7 sm:grid-cols-10 md:grid-cols-14 gap-1.5 font-mono text-[11px]">
                {(() => {
                  const holidaySet = new Set(active.holidays);
                  const exclSet = new Set(active.excludeWeekdays);
                  const s = new Date(`${active.termStart}T00:00:00`);
                  const e = new Date(`${active.termEnd}T00:00:00`);
                  const nodes = [];
                  const cur = new Date(s);
                  let presentAllocated = calc.projPresent;
                  let absentAllocated = calc.projAbsent;

                  while (cur <= e) {
                    const y = cur.getFullYear();
                    const m = String(cur.getMonth() + 1).padStart(2, '0');
                    const d = String(cur.getDate()).padStart(2, '0');
                    const iso = `${y}-${m}-${d}`;
                    const dow = cur.getDay();
                    const isHoliday = holidaySet.has(iso);
                    const isWeekend = exclSet.has(dow);

                    let status = 'weekend';
                    let bgClass = 'bg-slate-100 dark:bg-slate-800/40 text-slate-400 opacity-60';
                    let title = `${iso}: Weekend / Off`;

                    if (isHoliday) {
                      status = 'holiday';
                      bgClass = 'bg-amber-500/20 border border-amber-500/50 text-amber-700 dark:text-amber-300 font-bold';
                      title = `${iso}: Holiday`;
                    } else if (!isWeekend) {
                      if (absentAllocated > 0) {
                        status = 'absent';
                        bgClass = 'bg-rose-500/25 border border-rose-500/60 text-rose-700 dark:text-rose-300 font-bold';
                        title = `${iso}: Absent`;
                        absentAllocated--;
                      } else if (presentAllocated > 0) {
                        status = 'present';
                        bgClass = 'bg-emerald-500/25 border border-emerald-500/60 text-emerald-700 dark:text-emerald-300 font-bold';
                        title = `${iso}: Present`;
                        presentAllocated--;
                      } else {
                        status = 'remaining';
                        bgClass = 'bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300';
                        title = `${iso}: Remaining Working Day`;
                      }
                    }

                    nodes.push(
                      <div
                        key={iso}
                        title={title}
                        onClick={() => {
                          if (isHoliday || isWeekend) return;
                          if (status === 'present') {
                            updateActive({
                              actualAbsentDays: active.actualAbsentDays + 1,
                              actualPresentDays: Math.max(0, active.actualPresentDays - 1),
                            });
                          } else if (status === 'absent') {
                            updateActive({
                              actualAbsentDays: Math.max(0, active.actualAbsentDays - 1),
                              assumedPresentDays: active.assumedPresentDays + 1,
                            });
                          } else {
                            updateActive({ assumedPresentDays: active.assumedPresentDays + 1 });
                          }
                        }}
                        className={`h-9 rounded-lg flex flex-col items-center justify-center cursor-pointer transition hover:scale-105 ${bgClass}`}
                      >
                        <span className="text-[10px] leading-none">{d}</span>
                        <span className="text-[9px] opacity-75">{m}</span>
                      </div>
                    );
                    cur.setDate(cur.getDate() + 1);
                  }
                  return nodes;
                })()}
              </div>
            )}
          </div>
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
    </div>
  );
};
