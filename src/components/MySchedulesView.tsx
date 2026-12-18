import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  CalendarDays,
  Database,
  Download,
  Plus,
  Search,
  Sparkles,
  Table2,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSuperNav } from '../context/SuperNavContext';
import { workspaceStateSync } from '../lib/workspaceStateSync';

export interface ScheduleColumn {
  key: string;
  label: string;
  type: 'text' | 'date' | 'time' | 'number' | 'status';
}

export interface ScheduleRow {
  id: string;
  cells: Record<string, string>;
}

export interface ScheduleTable {
  id: string;
  title: string;
  category: 'practical' | 'sports' | 'marks' | 'custom';
  description: string;
  columns: ScheduleColumn[];
  rows: ScheduleRow[];
}

interface MarksSubjectEntry {
  id: string;
  subject: string;
  obtained: number;
  max: number;
  weight: number;
}

interface MySchedulesPayload {
  tables: ScheduleTable[];
  marksSubjects: MarksSubjectEntry[];
  bestOfN: number;
}

const DEFAULT_TABLES: ScheduleTable[] = [
  {
    id: 'tbl_preboard_practical',
    title: 'Pre-Board Practical Schedule',
    category: 'practical',
    description: 'Track ISC/CBSE Class XI–XII practical exam dates, batch timings, apparatus readiness & viva slots.',
    columns: [
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'time', label: 'Batch Time', type: 'time' },
      { key: 'subject', label: 'Subject / Experiment', type: 'text' },
      { key: 'venue', label: 'Lab / Batch', type: 'text' },
      { key: 'status', label: 'Status', type: 'status' },
      { key: 'notes', label: 'Remarks', type: 'text' },
    ],
    rows: [
      {
        id: 'r_p1',
        cells: {
          date: '2026-12-22',
          time: '09:00',
          subject: 'Physics (Lens & Meter Bridge + Viva)',
          venue: 'Physics Lab 1 · Batch A',
          status: 'Scheduled',
          notes: 'Carry signed practical file & calculator',
        },
      },
      {
        id: 'r_p2',
        cells: {
          date: '2026-12-24',
          time: '11:30',
          subject: 'Chemistry (KMnO4 Titration & Salt C-10)',
          venue: 'Chem Lab 2 · Batch A',
          status: 'File Ready',
          notes: 'Verify confirmatory wet tests & indicator endpoint',
        },
      },
      {
        id: 'r_p3',
        cells: {
          date: '2026-12-27',
          time: '09:00',
          subject: 'Computer Science (Java ISC PDM Paper 2)',
          venue: 'CS Lab · Terminal 14',
          status: 'Scheduled',
          notes: 'Include VDT & IPO trace in documentation',
        },
      },
    ],
  },
  {
    id: 'tbl_sports_day',
    title: 'Sports Day Events List',
    category: 'sports',
    description: 'Manage track heats, field finals, inter-house matches, reporting times & house points.',
    columns: [
      { key: 'date', label: 'Event Date', type: 'date' },
      { key: 'time', label: 'Reporting Time', type: 'time' },
      { key: 'event', label: 'Event / Heat', type: 'text' },
      { key: 'venue', label: 'Arena / Track', type: 'text' },
      { key: 'status', label: 'Status', type: 'status' },
      { key: 'points', label: 'House / Result', type: 'text' },
    ],
    rows: [
      {
        id: 'r_s1',
        cells: {
          date: '2026-12-29',
          time: '08:30',
          event: 'March Past & Opening Ceremony',
          venue: 'Main Stadium Ground',
          status: 'Scheduled',
          points: 'All 4 Houses',
        },
      },
      {
        id: 'r_s2',
        cells: {
          date: '2026-12-29',
          time: '10:15',
          event: '400m Senior Boys Final',
          venue: '400m Track Lane 3',
          status: 'Confirmed',
          points: 'Heat Winner · +10 pts',
        },
      },
      {
        id: 'r_s3',
        cells: {
          date: '2026-12-30',
          time: '14:00',
          event: 'Inter-House Relay 4x100m',
          venue: 'North Straight',
          status: 'Scheduled',
          points: 'Reserve baton handoff',
        },
      },
    ],
  },
];

const DEFAULT_MARKS: MarksSubjectEntry[] = [
  { id: 'm1', subject: 'English', obtained: 91, max: 100, weight: 1 },
  { id: 'm2', subject: 'Mathematics', obtained: 94, max: 100, weight: 1 },
  { id: 'm3', subject: 'Physics', obtained: 89, max: 100, weight: 1 },
  { id: 'm4', subject: 'Chemistry', obtained: 87, max: 100, weight: 1 },
  { id: 'm5', subject: 'Computer Science', obtained: 96, max: 100, weight: 1 },
];

export const MySchedulesView: React.FC = () => {
  const { dbUser, firebaseUser, isGuest } = useAuth();
  const { getActiveSubView, setAppSubView } = useSuperNav();
  const userKey = dbUser?.id || firebaseUser?.uid || 'guest';
  const signedIn = Boolean((dbUser || firebaseUser) && !isGuest);
  const subView = getActiveSubView('my-schedules') || 'tables';

  const [payload, setPayload] = useState<MySchedulesPayload>(() => ({
    tables: DEFAULT_TABLES,
    marksSubjects: DEFAULT_MARKS,
    bestOfN: 4,
  }));
  const [activeTableId, setActiveTableId] = useState<string>(DEFAULT_TABLES[0].id);
  const [searchQuery, setSearchQuery] = useState('');
  const [newTableTitle, setNewTableTitle] = useState('');
  const [newColName, setNewColName] = useState('');
  const [targetPctInput, setTargetPctInput] = useState(92);

  useEffect(() => {
    const k = String(userKey);
    const local = workspaceStateSync.readLocal<MySchedulesPayload>(k, 'my_schedules_db', {
      tables: DEFAULT_TABLES,
      marksSubjects: DEFAULT_MARKS,
      bestOfN: 4,
    });
    if (local && Array.isArray(local.tables) && local.tables.length > 0) {
      setPayload(local);
      setActiveTableId(local.tables[0].id);
    }
    if (signedIn) {
      workspaceStateSync
        .loadKey<MySchedulesPayload>(k, true, 'my_schedules_db', {
          tables: DEFAULT_TABLES,
          marksSubjects: DEFAULT_MARKS,
          bestOfN: 4,
        })
        .then((cloud) => {
          if (cloud && Array.isArray(cloud.tables) && cloud.tables.length > 0) {
            setPayload(cloud);
          }
        });
    }
  }, [userKey, signedIn]);

  const persistPayload = (updater: (prev: MySchedulesPayload) => MySchedulesPayload) => {
    setPayload((prev) => {
      const next = updater(prev);
      workspaceStateSync.saveKey(String(userKey), signedIn, 'my_schedules_db', next);
      return next;
    });
  };

  useEffect(() => {
    if (subView === 'practical') {
      const found = payload.tables.find((t) => t.category === 'practical');
      if (found) setActiveTableId(found.id);
    } else if (subView === 'sports') {
      const found = payload.tables.find((t) => t.category === 'sports');
      if (found) setActiveTableId(found.id);
    }
  }, [subView, payload.tables]);

  const activeTable = useMemo(
    () => payload.tables.find((t) => t.id === activeTableId) || payload.tables[0],
    [payload.tables, activeTableId]
  );

  const filteredRows = useMemo(() => {
    if (!activeTable) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeTable.rows;
    return activeTable.rows.filter((r) =>
      Object.values(r.cells).some((v) => String(v || '').toLowerCase().includes(q))
    );
  }, [activeTable, searchQuery]);

  const marksSummary = useMemo(() => {
    const subs = payload.marksSubjects;
    const totalObtained = subs.reduce((s, x) => s + Number(x.obtained || 0), 0);
    const totalMax = subs.reduce((s, x) => s + Math.max(1, Number(x.max || 100)), 0);
    const overallPct = totalMax > 0 ? (totalObtained / totalMax) * 100 : 0;

    const pcts = subs
      .map((s) => ({ ...s, pct: Math.max(0, (Number(s.obtained) / Math.max(1, Number(s.max))) * 100) }))
      .sort((a, b) => b.pct - a.pct);
    const nBest = Math.max(1, Math.min(subs.length || 1, payload.bestOfN || 4));
    const bestSlice = pcts.slice(0, nBest);
    const bestPct = bestSlice.length > 0 ? bestSlice.reduce((s, x) => s + x.pct, 0) / bestSlice.length : 0;

    const weightedNum = subs.reduce((s, x) => s + (Number(x.obtained) / Math.max(1, Number(x.max))) * 100 * Number(x.weight || 1), 0);
    const weightedDen = subs.reduce((s, x) => s + Math.max(0.1, Number(x.weight || 1)), 0);
    const weightedPct = weightedDen > 0 ? weightedNum / weightedDen : 0;

    const neededAvgRemaining = Math.max(0, (targetPctInput * (subs.length + 1) - subs.reduce((s, x) => s + (x.obtained / Math.max(1, x.max)) * 100, 0)));

    return { totalObtained, totalMax, overallPct, bestPct, weightedPct, nBest, neededAvgRemaining };
  }, [payload.marksSubjects, payload.bestOfN, targetPctInput]);

  const addRowToActive = () => {
    if (!activeTable) return;
    const blank: Record<string, string> = {};
    for (const c of activeTable.columns) {
      blank[c.key] = c.type === 'date' ? new Date().toISOString().slice(0, 10) : c.type === 'status' ? 'Scheduled' : '';
    }
    persistPayload((prev) => ({
      ...prev,
      tables: prev.tables.map((t) =>
        t.id === activeTable.id ? { ...t, rows: [...t.rows, { id: `row_${Date.now().toString(36)}`, cells: blank }] } : t
      ),
    }));
  };

  const updateCell = (rowId: string, colKey: string, val: string) => {
    if (!activeTable) return;
    persistPayload((prev) => ({
      ...prev,
      tables: prev.tables.map((t) =>
        t.id === activeTable.id
          ? {
              ...t,
              rows: t.rows.map((r) => (r.id === rowId ? { ...r, cells: { ...r.cells, [colKey]: val } } : r)),
            }
          : t
      ),
    }));
  };

  const deleteRow = (rowId: string) => {
    if (!activeTable) return;
    persistPayload((prev) => ({
      ...prev,
      tables: prev.tables.map((t) =>
        t.id === activeTable.id ? { ...t, rows: t.rows.filter((r) => r.id !== rowId) } : t
      ),
    }));
  };

  const handleCreateCustomTable = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTableTitle.trim();
    if (!title) return;
    const tbl: ScheduleTable = {
      id: `tbl_${Date.now().toString(36)}`,
      title,
      category: 'custom',
      description: 'Custom schedule & structured event database table.',
      columns: [
        { key: 'date', label: 'Date', type: 'date' },
        { key: 'time', label: 'Time', type: 'time' },
        { key: 'item', label: 'Event / Item', type: 'text' },
        { key: 'status', label: 'Status', type: 'status' },
        { key: 'notes', label: 'Notes / Score', type: 'text' },
      ],
      rows: [],
    };
    persistPayload((prev) => ({ ...prev, tables: [...prev.tables, tbl] }));
    setActiveTableId(tbl.id);
    setNewTableTitle('');
  };

  const handleAddColumn = () => {
    if (!activeTable || !newColName.trim()) return;
    const key = newColName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
    if (activeTable.columns.some((c) => c.key === key)) return;
    persistPayload((prev) => ({
      ...prev,
      tables: prev.tables.map((t) =>
        t.id === activeTable.id
          ? { ...t, columns: [...t.columns, { key, label: newColName.trim(), type: 'text' }] }
          : t
      ),
    }));
    setNewColName('');
  };

  const exportCsv = () => {
    if (!activeTable) return;
    const esc = (s: string) => `"${String(s || '').replace(/"/g, '""')}"`;
    const header = activeTable.columns.map((c) => esc(c.label)).join(',');
    const lines = activeTable.rows.map((r) =>
      activeTable.columns.map((c) => esc(r.cells[c.key] || '')).join(',')
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTable.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="asan-pro-badge rounded px-2 py-0.5 text-[10px]">PRO</span>
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Database className="w-5 h-5 text-blue-600 dark:text-cyan-400" />
              My Schedules · Academic Event &amp; Marks Database
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Structured multi-table database for Pre-Board Practical schedules, Sports Day events, custom timelines, and live Marks / Best-of-N percentage calculation.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'tables', label: 'Schedule Tables', icon: Table2 },
            { id: 'marks-calc', label: 'Marks & % Calculator', icon: Calculator },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = (subView === 'marks-calc' ? 'marks-calc' : 'tables') === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setAppSubView('my-schedules', tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border ${
                  active
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {subView === 'marks-calc' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Marks Ledger Table */}
          <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm text-slate-900 dark:text-white">
                Subject Marks &amp; Aggregate Breakdown
              </h2>
              <button
                type="button"
                onClick={() =>
                  persistPayload((prev) => ({
                    ...prev,
                    marksSubjects: [
                      ...prev.marksSubjects,
                      { id: `m_${Date.now()}`, subject: 'New Subject', obtained: 85, max: 100, weight: 1 },
                    ],
                  }))
                }
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Subject
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2 pr-2">Subject</th>
                    <th className="py-2 px-2">Obtained</th>
                    <th className="py-2 px-2">Max Marks</th>
                    <th className="py-2 px-2">Weight</th>
                    <th className="py-2 px-2">%</th>
                    <th className="py-2 pl-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {payload.marksSubjects.map((m) => {
                    const pct = (Number(m.obtained) / Math.max(1, Number(m.max))) * 100;
                    return (
                      <tr key={m.id}>
                        <td className="py-2 pr-2">
                          <input
                            value={m.subject}
                            onChange={(e) =>
                              persistPayload((prev) => ({
                                ...prev,
                                marksSubjects: prev.marksSubjects.map((x) =>
                                  x.id === m.id ? { ...x, subject: e.target.value } : x
                                ),
                              }))
                            }
                            className="w-full rounded border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            value={m.obtained}
                            onChange={(e) =>
                              persistPayload((prev) => ({
                                ...prev,
                                marksSubjects: prev.marksSubjects.map((x) =>
                                  x.id === m.id ? { ...x, obtained: Number(e.target.value) || 0 } : x
                                ),
                              }))
                            }
                            className="w-20 rounded border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1 font-mono"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min={1}
                            value={m.max}
                            onChange={(e) =>
                              persistPayload((prev) => ({
                                ...prev,
                                marksSubjects: prev.marksSubjects.map((x) =>
                                  x.id === m.id ? { ...x, max: Math.max(1, Number(e.target.value) || 100) } : x
                                ),
                              }))
                            }
                            className="w-20 rounded border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1 font-mono"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            step={0.5}
                            min={0.5}
                            value={m.weight}
                            onChange={(e) =>
                              persistPayload((prev) => ({
                                ...prev,
                                marksSubjects: prev.marksSubjects.map((x) =>
                                  x.id === m.id ? { ...x, weight: Math.max(0.1, Number(e.target.value) || 1) } : x
                                ),
                              }))
                            }
                            className="w-16 rounded border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1 font-mono"
                          />
                        </td>
                        <td className="py-2 px-2 font-mono font-bold text-blue-600 dark:text-cyan-400">
                          {pct.toFixed(1)}%
                        </td>
                        <td className="py-2 pl-2">
                          <button
                            type="button"
                            onClick={() =>
                              persistPayload((prev) => ({
                                ...prev,
                                marksSubjects: prev.marksSubjects.filter((x) => x.id !== m.id),
                              }))
                            }
                            className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Analytics Summary Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              Percentage &amp; Target Analysis
            </h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800">
                <div className="text-slate-500 dark:text-slate-400">Total Aggregate</div>
                <div className="text-xl font-bold font-mono text-blue-700 dark:text-cyan-300">
                  {marksSummary.overallPct.toFixed(2)}%
                </div>
                <div className="text-[11px] font-mono text-slate-500">
                  {marksSummary.totalObtained} / {marksSummary.totalMax}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                <div className="text-slate-500 dark:text-slate-400">Best of {marksSummary.nBest}</div>
                <div className="text-xl font-bold font-mono text-emerald-700 dark:text-emerald-300">
                  {marksSummary.bestPct.toFixed(2)}%
                </div>
                <div className="text-[11px] text-slate-500">ISC/CBSE Top-{marksSummary.nBest}</div>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <label className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300">Best-of-N Subjects Count</span>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, payload.marksSubjects.length)}
                  value={payload.bestOfN}
                  onChange={(e) =>
                    persistPayload((prev) => ({ ...prev, bestOfN: Math.max(1, Number(e.target.value) || 4) }))
                  }
                  className="w-16 rounded border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1 text-right font-mono"
                />
              </label>
              <label className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300">Weighted Percentage</span>
                <span className="font-mono font-bold">{marksSummary.weightedPct.toFixed(2)}%</span>
              </label>
              <label className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-300">Goal Overall % (with 1 more paper)</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={targetPctInput}
                  onChange={(e) => setTargetPctInput(Number(e.target.value) || 90)}
                  className="w-16 rounded border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1 text-right font-mono"
                />
              </label>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-[11px] text-slate-600 dark:text-slate-300">
                Needed in next paper: <strong className="font-mono text-amber-600 dark:text-amber-400">{marksSummary.neededAvgRemaining.toFixed(1)}%</strong>
                {marksSummary.neededAvgRemaining > 100 && ' (exceeds 100% — raise existing paper targets)'}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
          {/* Tables Directory */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Schedule Databases ({payload.tables.length})
            </div>
            <div className="space-y-1.5">
              {payload.tables.map((t) => (
                <div
                  key={t.id}
                  className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                    activeTable?.id === t.id
                      ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500/50 text-blue-700 dark:text-cyan-300'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveTableId(t.id)}
                    className="flex-1 text-left min-w-0 flex items-center gap-2"
                  >
                    {t.category === 'sports' ? (
                      <Trophy className="w-4 h-4 shrink-0 text-amber-500" />
                    ) : (
                      <CalendarDays className="w-4 h-4 shrink-0 text-blue-500" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{t.title}</div>
                      <div className="text-[10px] text-slate-500">{t.rows.length} rows</div>
                    </div>
                  </button>
                  {payload.tables.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        persistPayload((prev) => ({
                          ...prev,
                          tables: prev.tables.filter((x) => x.id !== t.id),
                        }))
                      }
                      className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleCreateCustomTable} className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <input
                value={newTableTitle}
                onChange={(e) => setNewTableTitle(e.target.value)}
                placeholder="New schedule table name..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="w-full py-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Create Table
              </button>
            </form>
          </div>

          {/* Active Database Sheet */}
          {activeTable && (
            <div className="lg:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-base text-slate-900 dark:text-white">{activeTable.title}</h2>
                  <p className="text-xs text-slate-500">{activeTable.description}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter rows..."
                      className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={addRowToActive}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Row
                  </button>
                  <button
                    type="button"
                    onClick={exportCsv}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      {activeTable.columns.map((c) => (
                        <th key={c.key} className="py-2 px-2 font-semibold">
                          {c.label}
                        </th>
                      ))}
                      <th className="py-2 pl-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredRows.map((row) => (
                      <tr key={row.id}>
                        {activeTable.columns.map((c) => (
                          <td key={c.key} className="py-2 px-1.5">
                            <input
                              type={c.type === 'date' ? 'date' : c.type === 'time' ? 'time' : 'text'}
                              value={row.cells[c.key] || ''}
                              onChange={(e) => updateCell(row.id, c.key, e.target.value)}
                              className="w-full min-w-[110px] rounded border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1 text-xs"
                            />
                          </td>
                        ))}
                        <td className="py-2 pl-2">
                          <button
                            type="button"
                            onClick={() => deleteRow(row.id)}
                            className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <input
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  placeholder="Add custom column (e.g. Teacher / House)..."
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddColumn}
                  className="px-3 py-1 rounded-lg bg-slate-800 text-white text-xs font-semibold"
                >
                  + Column
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
