import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  CalendarDays,
  CheckCircle2,
  CloudDownload,
  CloudUpload,
  Copy,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Share2,
  Table2,
  Trash2,
  Trophy,
  Unlink,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSuperNav } from '../context/SuperNavContext';
import { workspaceStateSync } from '../lib/workspaceStateSync';
import { DRIVE_FILE_SCOPE, SHEETS_SCOPE } from '../lib/firebase';
import {
  DEFAULT_STATUS_OPTIONS,
  DEFAULT_TABLES,
  getDefaultMarksSheets,
  migrateSchedulesPayload,
  normalizeColumnType,
  SCHEDULE_COLUMN_TYPE_OPTIONS,
  type MarksSheet,
  type MySchedulesPayload,
  type ScheduleColumn,
  type ScheduleColumnType,
  type ScheduleTable,
} from '../types/mySchedules';
import {
  downloadWorkbookZip,
  exportGoogleSheetBlob,
  generateWorkbookPdfBlob,
  pullWorkbookFromGoogleSheets,
  pushWorkbookToGoogleSheets,
  sharePdfBlob,
  triggerBlobDownload,
} from '../lib/mySchedulesSheets';
import { MarksHybridCalculator } from './MarksHybridCalculator';
import { ColumnSchemaEditorModal, TypedScheduleCell } from './TypedScheduleCell';

export type { ScheduleColumn, ScheduleRow, ScheduleTable } from '../types/mySchedules';

type ConfirmAction =
  | { kind: 'push'; title: string; body: string }
  | { kind: 'pull'; title: string; body: string }
  | { kind: 'unlink'; title: string; body: string }
  | null;

export const MySchedulesView: React.FC = () => {
  const { dbUser, firebaseUser, isGuest, connectWorkspace, workspaceToken, updateProfile } = useAuth();
  const { getActiveSubView, setAppSubView } = useSuperNav();
  const userKey = dbUser?.id || firebaseUser?.uid || 'guest';
  const signedIn = Boolean((dbUser || firebaseUser) && !isGuest);
  const subView = getActiveSubView('my-schedules') || 'tables';

  const [payload, setPayload] = useState<MySchedulesPayload>(() => ({
    tables: DEFAULT_TABLES,
    marksSheets: getDefaultMarksSheets(),
    activeMarksSheetId: 'ms_term1_cl11_default',
    workbook: null,
  }));
  const [activeTableId, setActiveTableId] = useState<string>(DEFAULT_TABLES[0].id);
  const [searchQuery, setSearchQuery] = useState('');
  const [newTableTitle, setNewTableTitle] = useState('');

  // New typed column builder
  const [newColName, setNewColName] = useState('');
  const [newColType, setNewColType] = useState<ScheduleColumnType>('text');
  const [newColOptions, setNewColOptions] = useState('');
  const [editingColumn, setEditingColumn] = useState<ScheduleColumn | null>(null);

  // Google Sheets workbook UI state
  const [sheetBusy, setSheetBusy] = useState<string | null>(null);
  const [sheetNotice, setSheetNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [showEmbedSheet, setShowEmbedSheet] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [manualSheetId, setManualSheetId] = useState('');
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);

  useEffect(() => {
    const k = String(userKey);
    const defaultPayload: MySchedulesPayload = {
      tables: DEFAULT_TABLES,
      marksSheets: getDefaultMarksSheets(),
      activeMarksSheetId: 'ms_term1_cl11_default',
      workbook: null,
    };
    const local = workspaceStateSync.readLocal<Partial<MySchedulesPayload>>(k, 'my_schedules_db', defaultPayload);
    if (local) {
      const migrated = migrateSchedulesPayload(local);
      setPayload(migrated);
      if (migrated.tables[0]) setActiveTableId(migrated.tables[0].id);
    }
    if (signedIn) {
      workspaceStateSync
        .loadKey<Partial<MySchedulesPayload>>(k, true, 'my_schedules_db', defaultPayload)
        .then((cloud) => {
          if (cloud) {
            const migrated = migrateSchedulesPayload(cloud);
            setPayload(migrated);
            if (migrated.tables[0]) setActiveTableId(migrated.tables[0].id);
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

  const showToast = (kind: 'ok' | 'err', text: string) => {
    setSheetNotice({ kind, text });
    window.setTimeout(() => {
      setSheetNotice((prev) => (prev?.text === text ? null : prev));
    }, 5500);
  };

  const ensureSheetsAuth = async (): Promise<boolean> => {
    const token = await connectWorkspace([DRIVE_FILE_SCOPE, SHEETS_SCOPE]);
    if (!token) {
      showToast('err', 'Google Sheets permission was not granted. Please allow access and try again.');
      return false;
    }
    return true;
  };

  const executePushWorkbook = async () => {
    setConfirmAction(null);
    setSheetBusy('Syncing workbook to Google Sheets…');
    try {
      const ok = await ensureSheetsAuth();
      if (!ok) return;
      const meta = await pushWorkbookToGoogleSheets(payload);
      persistPayload((prev) => ({ ...prev, workbook: meta }));
      if (signedIn && meta.spreadsheetId) {
        updateProfile({ scheduleSheetId: meta.spreadsheetId }).catch(() => {});
      }
      showToast(
        'ok',
        `Synced ${payload.tables.length} schedule tab(s) & ${payload.marksSheets.length} marks tab(s) into "${meta.spreadsheetName}".`
      );
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to sync workbook to Google Sheets.');
    } finally {
      setSheetBusy(null);
    }
  };

  const handleRequestPush = () => {
    if (payload.workbook?.spreadsheetId) {
      setConfirmAction({
        kind: 'push',
        title: 'Update Google Sheets Workbook?',
        body: `This will overwrite all ${payload.tables.length} schedule tab(s), ${payload.marksSheets.length} marks tab(s), and the Summary tab in "${payload.workbook.spreadsheetName}" with your current local data and formulas.`,
      });
    } else {
      void executePushWorkbook();
    }
  };

  const executePullWorkbook = async () => {
    setConfirmAction(null);
    if (!payload.workbook?.spreadsheetId) return;
    setSheetBusy('Pulling edits from Google Sheets…');
    try {
      const ok = await ensureSheetsAuth();
      if (!ok) return;
      const pulled = await pullWorkbookFromGoogleSheets(payload.workbook.spreadsheetId, payload);
      persistPayload((prev) => ({
        ...prev,
        tables: pulled.tables || prev.tables,
        marksSheets: pulled.marksSheets || prev.marksSheets,
        workbook: pulled.workbook ?? prev.workbook,
      }));
      showToast('ok', 'Pulled latest edits from Google Sheets back into your database.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to pull from Google Sheets.');
    } finally {
      setSheetBusy(null);
    }
  };

  const handleRequestPull = () => {
    if (!payload.workbook?.spreadsheetId) return;
    setConfirmAction({
      kind: 'pull',
      title: 'Pull Changes from Google Sheets?',
      body: `This will replace your current local schedule rows with the live tabs inside "${payload.workbook.spreadsheetName}".`,
    });
  };

  const handleUnlink = () => {
    setConfirmAction(null);
    setShowEmbedSheet(false);
    persistPayload((prev) => ({ ...prev, workbook: null }));
    showToast('ok', 'Workbook unlinked locally. Your Google Sheet remains safe in Google Drive.');
  };

  const handleLinkManualSheet = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = manualSheetId.trim();
    if (!raw) return;
    const match = raw.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
    const id = match ? match[1] : raw;
    persistPayload((prev) => ({
      ...prev,
      workbook: {
        spreadsheetId: id,
        spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${id}/edit`,
        spreadsheetName: 'Linked Google Sheets Workbook',
        lastSyncedAt: '',
      },
    }));
    setManualSheetId('');
    setShowLinkInput(false);
    showToast('ok', 'Linked Google Sheet ID. Click "Pull" to import or "Sync" to update it.');
  };

  const handleDownloadPdf = async (shareMode = false) => {
    setShowExportMenu(false);
    setSheetBusy(shareMode ? 'Preparing PDF to share…' : 'Generating workbook PDF…');
    try {
      let blob: Blob;
      if (payload.workbook?.spreadsheetId && workspaceToken) {
        try {
          blob = await exportGoogleSheetBlob(payload.workbook.spreadsheetId, 'application/pdf');
        } catch {
          blob = generateWorkbookPdfBlob(payload);
        }
      } else {
        blob = generateWorkbookPdfBlob(payload);
      }

      if (shareMode) {
        const res = await sharePdfBlob(
          blob,
          'asan_my_schedules_workbook.pdf',
          'ASAN My Schedules & Marks Workbook',
          payload.workbook?.spreadsheetUrl
        );
        showToast(
          'ok',
          res === 'shared'
            ? 'Workbook PDF shared successfully.'
            : 'PDF downloaded (native file share is unavailable in this browser).'
        );
      } else {
        triggerBlobDownload(blob, 'asan_my_schedules_workbook.pdf');
        showToast('ok', 'Workbook PDF downloaded.');
      }
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'PDF export failed.');
    } finally {
      setSheetBusy(null);
    }
  };

  const handleDownloadXlsx = async () => {
    setShowExportMenu(false);
    if (!payload.workbook?.spreadsheetId) {
      showToast('err', 'Sync to Google Sheets first for direct .xlsx export, or use ZIP (CSVs + JSON).');
      return;
    }
    setSheetBusy('Exporting Excel (.xlsx)…');
    try {
      const ok = await ensureSheetsAuth();
      if (!ok) return;
      const blob = await exportGoogleSheetBlob(
        payload.workbook.spreadsheetId,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      triggerBlobDownload(blob, 'asan_my_schedules_workbook.xlsx');
      showToast('ok', 'Excel (.xlsx) workbook downloaded.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to export .xlsx.');
    } finally {
      setSheetBusy(null);
    }
  };

  const handleCopyShareLink = async () => {
    setShowExportMenu(false);
    if (!payload.workbook?.spreadsheetUrl) {
      showToast('err', 'Create or link a Google Sheets workbook first to copy its share link.');
      return;
    }
    try {
      await navigator.clipboard.writeText(payload.workbook.spreadsheetUrl);
      showToast('ok', 'Google Sheets link copied to clipboard.');
    } catch {
      showToast('err', 'Could not copy link automatically.');
    }
  };

  const addRowToActive = () => {
    if (!activeTable) return;
    const blank: Record<string, string> = {};
    for (const c of activeTable.columns) {
      const eff = normalizeColumnType(c.type);
      blank[c.key] =
        eff === 'date'
          ? new Date().toISOString().slice(0, 10)
          : eff === 'singleSelect'
          ? (c.options?.[0] || DEFAULT_STATUS_OPTIONS[0] || '')
          : eff === 'integer'
          ? '0'
          : eff === 'float'
          ? '0.0'
          : '';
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
        { key: 'status', label: 'Status', type: 'singleSelect', options: DEFAULT_STATUS_OPTIONS },
        { key: 'tags', label: 'Tags', type: 'array' },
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
    if (activeTable.columns.some((c) => c.key === key)) {
      showToast('err', `A column named "${newColName.trim()}" already exists.`);
      return;
    }
    const typeMeta = SCHEDULE_COLUMN_TYPE_OPTIONS.find((o) => o.id === newColType);
    const parsedOptions = typeMeta?.needsOptions
      ? Array.from(
          new Set(
            newColOptions
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          )
        )
      : undefined;

    const newCol: ScheduleColumn = {
      key,
      label: newColName.trim(),
      type: newColType,
      options:
        parsedOptions && parsedOptions.length > 0
          ? parsedOptions
          : typeMeta?.needsOptions
          ? ['Option 1', 'Option 2', 'Option 3']
          : undefined,
    };

    persistPayload((prev) => ({
      ...prev,
      tables: prev.tables.map((t) =>
        t.id === activeTable.id ? { ...t, columns: [...t.columns, newCol] } : t
      ),
    }));
    setNewColName('');
    setNewColOptions('');
  };

  const handleSaveColumnSchema = (updated: ScheduleColumn) => {
    if (!activeTable) return;
    persistPayload((prev) => ({
      ...prev,
      tables: prev.tables.map((t) =>
        t.id === activeTable.id
          ? { ...t, columns: t.columns.map((c) => (c.key === updated.key ? updated : c)) }
          : t
      ),
    }));
    setEditingColumn(null);
  };

  const handleDeleteColumn = (colKey: string) => {
    if (!activeTable || activeTable.columns.length <= 1) return;
    persistPayload((prev) => ({
      ...prev,
      tables: prev.tables.map((t) =>
        t.id === activeTable.id
          ? { ...t, columns: t.columns.filter((c) => c.key !== colKey) }
          : t
      ),
    }));
    setEditingColumn(null);
  };

  const exportCsv = () => {
    setShowExportMenu(false);
    if (!activeTable) return;
    const esc = (s: string) => `"${String(s || '').replace(/"/g, '""')}"`;
    const header = activeTable.columns.map((c) => esc(c.label)).join(',');
    const lines = activeTable.rows.map((r) =>
      activeTable.columns.map((c) => esc(r.cells[c.key] || '')).join(',')
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    triggerBlobDownload(blob, `${activeTable.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.csv`);
  };

  const activeMode = subView === 'marks-calc' ? 'marks-calc' : 'tables';
  const newColNeedsOptions = SCHEDULE_COLUMN_TYPE_OPTIONS.find((o) => o.id === newColType)?.needsOptions;

  return (
    <div className="space-y-4">
      {/* HEADER + SINGLE WORKBOOK GOOGLE SHEETS BAR */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="asan-pro-badge rounded px-2 py-0.5 text-[10px]">PRO</span>
              <h1 className="font-display flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
                <Database className="h-5 w-5 text-blue-600 dark:text-cyan-400" />
                My Schedules · Academic Event &amp; Marks Database
              </h1>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Single Google Sheets workbook storing all schedule tables (typed schemas) &amp; hybrid marks calculators as tabs, with formulas, PDF sharing, Excel export, and visual graphs.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'tables', label: `Schedule Tables (${payload.tables.length})`, icon: Table2 },
              { id: 'marks-calc', label: `Marks & % Calculator (${payload.marksSheets.length})`, icon: Calculator },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAppSubView('my-schedules', tab.id)}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* GOOGLE SHEETS WORKBOOK TOOLBAR */}
        <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-3.5 dark:border-slate-800 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              <FileSpreadsheet className="h-3.5 w-3.5" />
              {payload.workbook ? payload.workbook.spreadsheetName : 'Single Workbook (Not linked yet)'}
            </span>
            {payload.workbook?.lastSyncedAt && (
              <span className="text-[11px] text-slate-500">
                Synced {new Date(payload.workbook.lastSyncedAt).toLocaleString()}
              </span>
            )}
            {sheetBusy && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-cyan-400">
                <Loader2 className="h-3 w-3 animate-spin" /> {sheetBusy}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {!workspaceToken && (
              <button
                type="button"
                onClick={() => void ensureSheetsAuth()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" /> Connect Google Sheets
              </button>
            )}

            <button
              type="button"
              disabled={Boolean(sheetBusy)}
              onClick={handleRequestPush}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
            >
              <CloudUpload className="h-3.5 w-3.5" />
              {payload.workbook ? 'Sync to Google Sheets' : 'Create Google Sheet'}
            </button>

            {payload.workbook && (
              <>
                <button
                  type="button"
                  disabled={Boolean(sheetBusy)}
                  onClick={handleRequestPull}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <CloudDownload className="h-3.5 w-3.5" /> Pull
                </button>
                <button
                  type="button"
                  onClick={() => setShowEmbedSheet((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                    showEmbedSheet
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {showEmbedSheet ? 'Hide Sheet Editor' : 'Edit Inline'}
                </button>
                <a
                  href={payload.workbook.spreadsheetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Open
                </a>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmAction({
                      kind: 'unlink',
                      title: 'Unlink Google Sheets Workbook?',
                      body: 'This only removes the workbook link from ASAN-Study_tool. Your Google Sheet file will NOT be deleted from Google Drive.',
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:text-rose-600 dark:border-slate-700"
                  title="Unlink sheet"
                >
                  <Unlink className="h-3.5 w-3.5" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowLinkInput((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              title="Link an existing Google Sheet by URL or ID"
            >
              <Link2 className="h-3.5 w-3.5" /> Link ID
            </button>

            {/* Export / Share PDF / Download Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowExportMenu((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 dark:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" /> Export / Share
              </button>
              {showExportMenu && (
                <div className="absolute right-0 top-9 z-40 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => void handleDownloadPdf(false)}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <FileText className="h-3.5 w-3.5 text-rose-500" />
                    <span>Download Workbook PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownloadPdf(true)}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Share2 className="h-3.5 w-3.5 text-blue-500" />
                    <span>Share Workbook as PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownloadXlsx()}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-500" />
                    <span>Download Excel (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      void downloadWorkbookZip(payload);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5 text-violet-500" />
                    <span>Download All Tabs (.zip)</span>
                  </button>
                  {activeTable && (
                    <button
                      type="button"
                      onClick={exportCsv}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Table2 className="h-3.5 w-3.5 text-slate-500" />
                      <span>Active Table CSV</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleCopyShareLink()}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Copy className="h-3.5 w-3.5 text-cyan-500" />
                    <span>Copy Google Sheets Link</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {showLinkInput && (
          <form onSubmit={handleLinkManualSheet} className="flex flex-wrap items-center gap-2">
            <input
              value={manualSheetId}
              onChange={(e) => setManualSheetId(e.target.value)}
              placeholder="Paste Google Sheets URL or Spreadsheet ID…"
              className="flex-1 min-w-[240px] rounded-lg border border-slate-300 bg-transparent px-3 py-1.5 text-xs dark:border-slate-700"
            />
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Link Sheet
            </button>
          </form>
        )}

        {sheetNotice && (
          <div
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
              sheetNotice.kind === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200'
                : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {sheetNotice.kind === 'ok' && <CheckCircle2 className="h-3.5 w-3.5" />}
              {sheetNotice.text}
            </span>
            <button type="button" onClick={() => setSheetNotice(null)}>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* INLINE GOOGLE SHEETS EMBED EDITOR */}
      {showEmbedSheet && payload.workbook?.spreadsheetId && (
        <div className="overflow-hidden rounded-2xl border border-emerald-300/60 bg-white shadow-sm dark:border-emerald-700/60 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2 text-xs dark:border-slate-800">
            <span className="font-bold text-emerald-700 dark:text-emerald-300">
              Live Google Sheets Editor — {payload.workbook.spreadsheetName}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRequestPull}
                className="rounded bg-emerald-600 px-2 py-0.5 text-[10.5px] font-semibold text-white"
              >
                Pull Edits Back
              </button>
              <button
                type="button"
                onClick={() => setShowEmbedSheet(false)}
                className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <iframe
            title="Google Sheets Workbook Editor"
            src={`https://docs.google.com/spreadsheets/d/${encodeURIComponent(payload.workbook.spreadsheetId)}/edit?rm=minimal`}
            className="h-[540px] w-full border-0"
            allow="clipboard-read; clipboard-write"
          />
        </div>
      )}

      {/* MAIN CONTENT */}
      {activeMode === 'marks-calc' ? (
        <MarksHybridCalculator
          sheets={payload.marksSheets}
          activeSheetId={payload.activeMarksSheetId || payload.marksSheets[0]?.id || ''}
          onSelectSheet={(id) => persistPayload((prev) => ({ ...prev, activeMarksSheetId: id }))}
          onChangeSheets={(updater: (prev: MarksSheet[]) => MarksSheet[]) =>
            persistPayload((prev) => ({ ...prev, marksSheets: updater(prev.marksSheets) }))
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          {/* Tables Directory */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Schedule Databases ({payload.tables.length})
            </div>
            <div className="space-y-1.5">
              {payload.tables.map((t) => (
                <div
                  key={t.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 ${
                    activeTable?.id === t.id
                      ? 'border-blue-500/50 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-cyan-300'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveTableId(t.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    {t.category === 'sports' ? (
                      <Trophy className="h-4 w-4 shrink-0 text-amber-500" />
                    ) : (
                      <CalendarDays className="h-4 w-4 shrink-0 text-blue-500" />
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold">{t.title}</div>
                      <div className="text-[10px] text-slate-500">
                        {t.columns.length} cols · {t.rows.length} rows
                      </div>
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
                      className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleCreateCustomTable} className="space-y-2 border-t border-slate-100 pt-2 dark:border-slate-800">
              <input
                value={newTableTitle}
                onChange={(e) => setNewTableTitle(e.target.value)}
                placeholder="New schedule table name..."
                className="w-full rounded-lg border border-slate-200 bg-transparent px-2.5 py-1.5 text-xs dark:border-slate-700"
              />
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1 rounded-lg bg-slate-900 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" /> Create Table
              </button>
            </form>
          </div>

          {/* Active Database Sheet */}
          {activeTable && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-3 space-y-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">{activeTable.title}</h2>
                  <p className="text-xs text-slate-500">{activeTable.description}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter rows..."
                      className="rounded-lg border border-slate-200 bg-transparent py-1.5 pl-8 pr-3 text-xs dark:border-slate-700"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={addRowToActive}
                    className="flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Row
                  </button>
                  <button
                    type="button"
                    onClick={exportCsv}
                    className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700"
                  >
                    <Download className="h-3.5 w-3.5" /> CSV
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                      {activeTable.columns.map((c) => {
                        const eff = normalizeColumnType(c.type);
                        const meta = SCHEDULE_COLUMN_TYPE_OPTIONS.find((o) => o.id === eff);
                        return (
                          <th key={c.key} className="px-2 py-2 font-semibold align-bottom">
                            <button
                              type="button"
                              onClick={() => setEditingColumn(c)}
                              className="group flex flex-col items-start gap-0.5 text-left hover:text-blue-600 dark:hover:text-cyan-400"
                              title="Click to configure column data type & options"
                            >
                              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                                {c.label}
                                <Settings2 className="h-3 w-3 opacity-0 transition group-hover:opacity-100" />
                              </span>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                {meta?.short || eff}
                              </span>
                            </button>
                          </th>
                        );
                      })}
                      <th className="py-2 pl-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredRows.map((row) => (
                      <tr key={row.id}>
                        {activeTable.columns.map((c) => (
                          <td key={c.key} className="px-1.5 py-2 align-top">
                            <TypedScheduleCell
                              column={c}
                              value={row.cells[c.key] || ''}
                              onChange={(val) => updateCell(row.id, c.key, val)}
                            />
                          </td>
                        ))}
                        <td className="py-2 pl-2 align-top">
                          <button
                            type="button"
                            onClick={() => deleteRow(row.id)}
                            className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* ADD TYPED COLUMN BAR */}
              <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Add Typed Column (Click any existing column header above to edit its type or options)
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={newColName}
                    onChange={(e) => setNewColName(e.target.value)}
                    placeholder="Column name (e.g. Room #, Weight, Houses)…"
                    className="min-w-[200px] rounded-lg border border-slate-200 bg-transparent px-2.5 py-1.5 text-xs dark:border-slate-700"
                  />
                  <select
                    value={newColType}
                    onChange={(e) => setNewColType(e.target.value as ScheduleColumnType)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
                  >
                    {SCHEDULE_COLUMN_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {newColNeedsOptions && (
                    <input
                      value={newColOptions}
                      onChange={(e) => setNewColOptions(e.target.value)}
                      placeholder="Options: Opt 1, Opt 2, Opt 3"
                      className="min-w-[200px] rounded-lg border border-slate-200 bg-transparent px-2.5 py-1.5 text-xs dark:border-slate-700"
                    />
                  )}
                  <button
                    type="button"
                    onClick={handleAddColumn}
                    className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
                  >
                    + Add Column
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* COLUMN SCHEMA EDITOR MODAL */}
      {editingColumn && activeTable && (
        <ColumnSchemaEditorModal
          column={editingColumn}
          canDelete={activeTable.columns.length > 1}
          onSave={handleSaveColumnSchema}
          onDelete={() => handleDeleteColumn(editingColumn.key)}
          onClose={() => setEditingColumn(null)}
        />
      )}

      {/* EXPLICIT CONFIRMATION MODAL FOR GOOGLE SHEETS MUTATIONS */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{confirmAction.title}</h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{confirmAction.body}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmAction.kind === 'push') void executePushWorkbook();
                  else if (confirmAction.kind === 'pull') void executePullWorkbook();
                  else handleUnlink();
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold text-white ${
                  confirmAction.kind === 'unlink'
                    ? 'bg-rose-600 hover:bg-rose-500'
                    : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
