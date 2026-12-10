import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  HardDrive,
  Lock,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  apiFetch,
  deleteWorkspaceVaultFile,
  downloadWorkspaceVaultFile,
  fetchWorkspaceVault,
  saveWorkspaceVaultDoc,
  saveWorkspaceVaultSheet,
  uploadWorkspaceVaultFile,
} from '../lib/api';
import {
  buildAllLocalBackupBundle,
  type LocalWorkspaceDocDraft,
  loadWorkspaceLocalState,
  loadWorkspaceSessionState,
  saveWorkspaceLocalState,
  saveWorkspaceSessionState,
} from '../lib/localWorkspaceStore';
import type {
  CalendarEventItem,
  ExamBlueprintItem,
  ExamScheduleItem,
  StudyTask,
  UserVaultFileItem,
  UserVaultStatusResponse,
} from '../types';
import { ConfirmDialog } from './ConfirmDialog';

interface WorkspaceViewProps {
  tasks: StudyTask[];
  events: CalendarEventItem[];
  exams: ExamScheduleItem[];
  blueprints?: ExamBlueprintItem[];
  onSaveAllStudyToLocal?: () => boolean;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({
  tasks,
  events,
  exams,
  blueprints = [],
  onSaveAllStudyToLocal,
}) => {
  const { dbUser, isGuest, workspacePermissions, error: authError } = useAuth();
  const userKey = isGuest ? 'guest' : dbUser?.uid || 'user';

  const initialCached = useMemo(
    () => loadWorkspaceSessionState(userKey) || loadWorkspaceLocalState(userKey),
    [userKey]
  );

  const [vaultStatus, setVaultStatus] = useState<UserVaultStatusResponse | null>(null);
  const [vaultLoading, setVaultLoading] = useState(false);
  const [meetRoom, setMeetRoom] = useState<{
    meetingUri: string;
    meetingCode: string;
  } | null>(() => initialCached?.meetRoom || null);

  const [docTitle, setDocTitle] = useState(
    () => initialCached?.docTitle || 'ASAN Study Summary'
  );
  const [docBody, setDocBody] = useState(() => initialCached?.docBody || '');
  const [docFormat, setDocFormat] = useState<'txt' | 'html'>('txt');
  const [docsHistory, setDocsHistory] = useState<LocalWorkspaceDocDraft[]>(
    () => initialCached?.docsHistory || []
  );
  const [localSavedAt, setLocalSavedAt] = useState<string | null>(
    () => loadWorkspaceLocalState(userKey)?.savedAt || null
  );

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserVaultFileItem | null>(null);

  const loadVault = useCallback(async () => {
    if (isGuest) return;
    setVaultLoading(true);
    try {
      const data = await fetchWorkspaceVault();
      setVaultStatus(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to load Encrypted Master Folder Vault'
      );
    } finally {
      setVaultLoading(false);
    }
  }, [isGuest]);

  useEffect(() => {
    void loadVault();
  }, [loadVault]);

  const combinedScheduleRows = useMemo<(string | number)[][]>(() => {
    return [
      ...events.map((ev) => [
        ev.eventDate,
        ev.eventTime || '09:00',
        ev.category || 'study',
        ev.title,
        ev.notes || '',
        ev.meetLink || '',
      ]),
      ...exams
        .filter((ex) => ex.seatingTime)
        .map((ex) => [
          ex.seatingTime.slice(0, 10),
          ex.seatingTime.slice(11, 16) || '09:00',
          'exam',
          `${ex.subject} (${ex.examType === 'Other' ? ex.customExamType : ex.examType})`,
          `Read ${ex.readingMinutes}m / Write ${ex.writingMinutes}m`,
          '',
        ]),
    ].sort((a, b) => `${a[0]} ${a[1]}`.localeCompare(`${b[0]} ${b[1]}`));
  }, [events, exams]);

  const tasksSnapshot = useMemo(
    () =>
      tasks.map((t) => ({
        id: t.id,
        title: t.title,
        subject: t.subject,
        status: t.status,
        priority: t.priority,
        dueDate: t.dueDate,
      })),
    [tasks]
  );

  // Automatic anti-data-loss sessionStorage autosave across refreshes/navigations
  useEffect(() => {
    saveWorkspaceSessionState(userKey, {
      folderInfo: vaultStatus
        ? { id: vaultStatus.masterFolderPath, name: vaultStatus.masterFolderPath }
        : null,
      driveFiles: (vaultStatus?.files || []).map((f) => ({
        id: String(f.id),
        name: f.fileName,
        mimeType: f.mimeType,
        sizeBytes: f.fileSizeBytes,
      })),
      docTitle,
      docBody,
      createdDocUrl: null,
      docsHistory,
      createdSheetUrl: null,
      scheduleSnapshotRows: combinedScheduleRows,
      tasksSnapshot,
      blueprintsSnapshot: blueprints,
      meetRoom,
    });
  }, [
    userKey,
    vaultStatus,
    docTitle,
    docBody,
    docsHistory,
    combinedScheduleRows,
    tasksSnapshot,
    blueprints,
    meetRoom,
  ]);

  const persistWorkspaceToLocal = (customNotice?: string) => {
    const ok = saveWorkspaceLocalState(userKey, {
      folderInfo: vaultStatus
        ? { id: vaultStatus.masterFolderPath, name: vaultStatus.masterFolderPath }
        : null,
      driveFiles: (vaultStatus?.files || []).map((f) => ({
        id: String(f.id),
        name: f.fileName,
        mimeType: f.mimeType,
        sizeBytes: f.fileSizeBytes,
      })),
      docTitle,
      docBody,
      createdDocUrl: null,
      docsHistory,
      createdSheetUrl: null,
      scheduleSnapshotRows: combinedScheduleRows,
      tasksSnapshot,
      blueprintsSnapshot: blueprints,
      meetRoom,
    });
    const studyOk = onSaveAllStudyToLocal ? onSaveAllStudyToLocal() : true;
    const nowIso = new Date().toISOString();
    if (ok) setLocalSavedAt(nowIso);
    setErrorMsg(null);
    setStatusMsg(
      ok && studyOk
        ? customNotice ||
            `Saved all Workspace drafts (${docsHistory.length} doc draft(s), schedule, tasks, blueprints, room link) & study data to Local Storage.`
        : 'Browser storage quota prevented writing full backup.'
    );
  };

  const handleRestoreFromLocal = () => {
    const saved = loadWorkspaceLocalState(userKey);
    if (!saved) {
      setStatusMsg('No Local Storage Workspace backup found yet for this account.');
      return;
    }
    setDocTitle(saved.docTitle || 'ASAN Study Summary');
    setDocBody(saved.docBody || '');
    setDocsHistory(saved.docsHistory || []);
    setMeetRoom(saved.meetRoom || null);
    setLocalSavedAt(saved.savedAt);
    setStatusMsg(
      `Restored Workspace drafts & snapshots saved locally on ${new Date(saved.savedAt).toLocaleString()}.`
    );
  };

  const handleDownloadJsonSnapshot = () => {
    persistWorkspaceToLocal('Saved latest snapshot to Local Storage and prepared JSON export.');
    const bundle = buildAllLocalBackupBundle(userKey);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `asan-local-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleUploadToVault = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!workspacePermissions.driveSync) {
      setErrorMsg('Encrypted Vault File Upload is disabled in Settings → Workspace Permissions.');
      e.target.value = '';
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await uploadWorkspaceVaultFile(file, 'drive_file');
      setVaultStatus(res.status);
      setStatusMsg(
        `Encrypted "${res.file.fileName}" as ${res.file.encryptedDriveName} inside ${res.status.masterFolderPath}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Encrypted upload failed');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleConfirmDeleteVaultFile = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await deleteWorkspaceVaultFile(deleteTarget.id);
      setVaultStatus(res.status);
      setStatusMsg(`Deleted "${deleteTarget.fileName}" from your Encrypted Master Folder Vault.`);
      setDeleteTarget(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete vault file');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDocLocally = () => {
    const title = docTitle.trim() || 'Untitled ASAN Doc';
    const nextEntry: LocalWorkspaceDocDraft = {
      id: `doc-${Date.now().toString(36)}`,
      title,
      body: docBody,
      savedAt: new Date().toISOString(),
    };
    const nextHistory = [nextEntry, ...docsHistory].slice(0, 20);
    setDocsHistory(nextHistory);
    saveWorkspaceLocalState(userKey, {
      folderInfo: vaultStatus
        ? { id: vaultStatus.masterFolderPath, name: vaultStatus.masterFolderPath }
        : null,
      driveFiles: (vaultStatus?.files || []).map((f) => ({
        id: String(f.id),
        name: f.fileName,
        mimeType: f.mimeType,
        sizeBytes: f.fileSizeBytes,
      })),
      docTitle: title,
      docBody,
      createdDocUrl: null,
      docsHistory: nextHistory,
      createdSheetUrl: null,
      scheduleSnapshotRows: combinedScheduleRows,
      tasksSnapshot,
      blueprintsSnapshot: blueprints,
      meetRoom,
    });
    setLocalSavedAt(new Date().toISOString());
    setStatusMsg(`Saved Doc draft "${title}" to Session & Local Storage.`);
  };

  const handleSaveDocToVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspacePermissions.docsExport) {
      setErrorMsg('Encrypted Document Export is disabled in Settings → Workspace Permissions.');
      return;
    }
    if (!docBody.trim()) {
      setErrorMsg('Enter document content before saving to the vault.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await saveWorkspaceVaultDoc({
        title: docTitle.trim() || 'ASAN Study Summary',
        content: docBody,
        format: docFormat,
      });
      setVaultStatus(res.status);
      const nextEntry: LocalWorkspaceDocDraft = {
        id: `doc-${Date.now().toString(36)}`,
        title: docTitle.trim() || 'ASAN Study Summary',
        body: docBody,
        savedAt: new Date().toISOString(),
      };
      setDocsHistory((prev) => [nextEntry, ...prev].slice(0, 20));
      setStatusMsg(
        `Saved encrypted document "${res.file.fileName}" (${res.file.encryptedDriveName}) into ${res.status.masterFolderPath}/Docs.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save encrypted document');
    } finally {
      setBusy(false);
    }
  };

  const handleSyncScheduleSheet = async () => {
    if (!workspacePermissions.sheetsSync) {
      setErrorMsg('Spreadsheet Vault Sync is disabled in Settings → Workspace Permissions.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await saveWorkspaceVaultSheet({
        title: `ASAN_Schedule_${new Date().toISOString().slice(0, 10)}`,
        category: 'schedule_sheet',
        headers: ['Date', 'Time', 'Category', 'Title', 'Notes', 'Room Link'],
        rows: combinedScheduleRows,
      });
      setVaultStatus(res.status);
      persistWorkspaceToLocal(
        `Encrypted & saved ${combinedScheduleRows.length} schedule row(s) as ${res.file.encryptedDriveName} in ${res.status.masterFolderPath}/Sheets.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save Schedule Sheet');
    } finally {
      setBusy(false);
    }
  };

  const handleSyncMasterExams = async () => {
    if (!workspacePermissions.sheetsSync) {
      setErrorMsg('Spreadsheet Vault Sync is disabled in Settings → Workspace Permissions.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const fetchedBlueprints = await apiFetch<ExamBlueprintItem[]>('/api/exam-blueprints');
      const rows = fetchedBlueprints.map((b) => [
        b.paperCode,
        b.subject,
        b.examDate,
        b.examTime || '',
        b.totalMarks,
        b.marksScored ?? '',
        b.percentage || '',
        Array.isArray(b.syllabus) ? b.syllabus.join(', ') : '',
      ]);
      const res = await saveWorkspaceVaultSheet({
        title: 'master_test_dates',
        category: 'exam_sheet',
        headers: [
          'Paper Code',
          'Subject',
          'Exam Date',
          'Target Time',
          'Total Marks',
          'Marks Scored',
          'Target %',
          'Syllabus Topics',
        ],
        rows,
      });
      setVaultStatus(res.status);
      setStatusMsg(
        `Saved ${fetchedBlueprints.length} exam blueprint(s) to encrypted Master Sheet "${res.file.encryptedDriveName}".`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to sync master exam sheet');
    } finally {
      setBusy(false);
    }
  };

  const handleExportTasksSheet = async () => {
    if (!workspacePermissions.sheetsSync) {
      setErrorMsg('Spreadsheet Vault Sync is disabled in Settings → Workspace Permissions.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const rows = tasks.map((t) => [
        t.title,
        t.subject,
        t.priority,
        t.status,
        t.dueDate || '',
        t.dueTime || '',
      ]);
      const res = await saveWorkspaceVaultSheet({
        title: `ASAN_Tasks_${new Date().toISOString().slice(0, 10)}`,
        category: 'tasks_sheet',
        headers: ['Title', 'Subject', 'Priority', 'Status', 'Due Date', 'Due Time'],
        rows,
      });
      setVaultStatus(res.status);
      persistWorkspaceToLocal(
        `Encrypted & saved ${rows.length} task(s) as ${res.file.encryptedDriveName} in ${res.status.masterFolderPath}/Sheets.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to export tasks');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateInstantStudyRoom = () => {
    if (!workspacePermissions.meetRooms) {
      setErrorMsg('Study Room generation is disabled in Settings → Workspace Permissions.');
      return;
    }
    const uidSlug = (dbUser?.shortUid || dbUser?.username || 'study')
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 12);
    const code = `${uidSlug}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const room = {
      meetingCode: code,
      meetingUri: `https://meet.jit.si/ASAN-Study-${code}`,
    };
    setMeetRoom(room);
    saveWorkspaceLocalState(userKey, {
      folderInfo: vaultStatus
        ? { id: vaultStatus.masterFolderPath, name: vaultStatus.masterFolderPath }
        : null,
      driveFiles: (vaultStatus?.files || []).map((f) => ({
        id: String(f.id),
        name: f.fileName,
        mimeType: f.mimeType,
        sizeBytes: f.fileSizeBytes,
      })),
      docTitle,
      docBody,
      createdDocUrl: null,
      docsHistory,
      createdSheetUrl: null,
      scheduleSnapshotRows: combinedScheduleRows,
      tasksSnapshot,
      blueprintsSnapshot: blueprints,
      meetRoom: room,
    });
    setLocalSavedAt(new Date().toISOString());
    setErrorMsg(null);
    setStatusMsg(`Instant study room ${room.meetingCode} generated (no Google OAuth required).`);
  };

  const usedPct =
    vaultStatus && vaultStatus.quotaBytes > 0
      ? Math.min(100, Math.round((vaultStatus.usedBytes / vaultStatus.quotaBytes) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            Encrypted Workspace Vault
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Zero personal Drive permissions required. Files are AES-256-GCM encrypted with <code className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">APD-</code> filenames under your immutable UID inside <code className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">{vaultStatus?.masterFolderPath || `ASAN-Master-Folder/Users/${(dbUser?.plan || 'basic').toUpperCase()}/${dbUser?.shortUid || 'UID'}`}</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadVault()}
            disabled={vaultLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${vaultLoading ? 'animate-spin' : ''}`} />
            Refresh Vault
          </button>
          <button
            type="button"
            onClick={() => persistWorkspaceToLocal()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 shadow-xs"
          >
            <Save className="h-3.5 w-3.5" />
            Save All to Local Storage
          </button>
          <button
            type="button"
            onClick={handleRestoreFromLocal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Restore Local
          </button>
          <button
            type="button"
            onClick={handleDownloadJsonSnapshot}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>
        </div>
      </div>

      {/* Quota & Encryption Meter */}
      <div className="rounded-xl border border-blue-200 dark:border-blue-800/70 bg-blue-50/70 dark:bg-blue-950/35 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-blue-950 dark:text-blue-100">
            <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div>
              <strong>End-to-End Encrypted Master Storage ({vaultStatus?.quotaLabel || 'Tier Quota'}):</strong>{' '}
              Stored under immutable UID <code className="font-mono font-bold">{dbUser?.shortUid || 'UID'}</code> so changing your <code className="font-mono">@username</code> or upgrading/downgrading plans automatically keeps your encrypted files organized cleanly.
            </div>
          </div>
          <span className="font-mono text-xs font-bold text-blue-900 dark:text-blue-200 tabular-nums shrink-0">
            {vaultStatus
              ? `${formatBytes(vaultStatus.usedBytes)} / ${vaultStatus.quotaMb} MB (${usedPct}%)`
              : 'Loading quota...'}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-blue-200/70 dark:bg-slate-800">
          <div
            className={`h-full transition-all duration-300 ${
              usedPct >= 90 ? 'bg-red-600' : usedPct >= 70 ? 'bg-amber-500' : 'bg-blue-600'
            }`}
            style={{ width: `${Math.max(2, usedPct)}%` }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-blue-800 dark:text-blue-300">
          <span>Quotas: 100 MB Basic · 250 MB Pro · 500 MB Elite · 800 MB Contributor/Admin</span>
          <span className="font-mono">
            {localSavedAt
              ? `Last Local Snapshot: ${new Date(localSavedAt).toLocaleTimeString()}`
              : 'Session Storage Guard Active'}
          </span>
        </div>
      </div>

      {/* Session & Local Persistence Status Strip */}
      <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900 dark:text-emerald-200">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>
            Every file saved here receives a deterministic <code className="font-mono">APD-</code> encrypted filename and AES-256-GCM ciphertext before storage.
          </span>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
          {statusMsg}
        </div>
      )}
      {(errorMsg || authError) && (
        <div className="rounded-lg border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {errorMsg || authError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 asan-shine-zone">
        {/* Encrypted Vault Files */}
        <section id="supernav-workspace-vault" className="scroll-mt-6 asan-pro-card asan-card-hover rounded-xl border border-indigo-200 dark:border-indigo-800/70 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Encrypted Vault Files ({vaultStatus?.files.length ?? 0})
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {workspacePermissions.driveSync ? (
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700">
                  <Upload className="h-3.5 w-3.5" />
                  {busy ? 'Encrypting...' : 'Upload Encrypted File'}
                  <input
                    type="file"
                    disabled={busy}
                    onChange={handleUploadToVault}
                    className="hidden"
                  />
                </label>
              ) : (
                <span className="text-[11px] text-slate-400">Enable Vault Sync in Settings to upload</span>
              )}
            </div>
          </div>

          {!vaultStatus || vaultStatus.files.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No files uploaded to your Encrypted Master Folder Vault yet. Upload PDFs, notes, or sheets above within your {vaultStatus?.quotaMb ?? 100} MB quota.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
              {vaultStatus.files.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <Lock className="h-3 w-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                        {f.fileName}
                      </span>
                      <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                        {formatBytes(f.fileSizeBytes)}
                      </span>
                    </div>
                    <div className="truncate font-mono text-[10px] text-slate-400 dark:text-slate-500">
                      {f.encryptedDriveName || 'APD-encrypted'} · {f.category}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void downloadWorkspaceVaultFile(f.id, f.fileName)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800"
                    >
                      <Download className="h-3 w-3" />
                      Download
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(f)}
                      className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                      aria-label={`Delete ${f.fileName}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Encrypted Spreadsheets & Instant Study Room */}
        <div className="space-y-6">
          <section id="supernav-workspace-sheets" className="scroll-mt-6 asan-pro-card asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Encrypted CSV Sheets &amp; Schedules
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {workspacePermissions.sheetsSync ? (
                  <>
                    <button
                      type="button"
                      onClick={handleSyncScheduleSheet}
                      disabled={busy}
                      className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      Save Schedule CSV
                    </button>
                    <button
                      type="button"
                      onClick={handleSyncMasterExams}
                      disabled={busy}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      Save Exam Matrix
                    </button>
                    <button
                      type="button"
                      onClick={handleExportTasksSheet}
                      disabled={busy}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50"
                    >
                      Export Tasks ({tasks.length})
                    </button>
                  </>
                ) : (
                  <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                    Disabled in Settings
                  </span>
                )}
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Archive encrypted schedules ({combinedScheduleRows.length} row(s)), tasks ({tasks.length}), and Exam Blueprints ({blueprints.length}) directly inside your <code className="font-mono">Users/{vaultStatus?.tierFolder || 'BASIC'}/{dbUser?.shortUid || 'UID'}/Sheets</code> folder.
            </p>
          </section>

          <section id="supernav-workspace-rooms" className="scroll-mt-6 asan-pro-card asan-card-hover rounded-xl border border-indigo-200 dark:border-indigo-800/70 bg-white dark:bg-slate-900 p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Video className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Instant Study Room Link
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {workspacePermissions.meetRooms ? (
                  <button
                    type="button"
                    onClick={handleCreateInstantStudyRoom}
                    disabled={busy}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    Generate Room Link
                  </button>
                ) : (
                  <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                    Disabled in Settings
                  </span>
                )}
              </div>
            </div>
            {meetRoom ? (
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/50 dark:bg-emerald-950/30 p-3 text-xs space-y-1">
                <div className="font-semibold text-emerald-900 dark:text-emerald-300">
                  Room Ready · Code: {meetRoom.meetingCode}
                </div>
                <a
                  href={meetRoom.meetingUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {meetRoom.meetingUri}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Create an instant collaborative study room link without requesting Google Meet OAuth permissions.
              </p>
            )}
          </section>
        </div>

        {/* Encrypted Document Writer & Drafts */}
        <section id="supernav-workspace-docs" className="scroll-mt-6 asan-pro-card asan-card-hover lg:col-span-2 rounded-xl border border-indigo-200 dark:border-indigo-800/70 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Encrypted Document Writer &amp; Local Drafts
              </h2>
            </div>
            <button
              type="button"
              onClick={handleSaveDocLocally}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
            >
              <Save className="h-3.5 w-3.5" />
              Save Draft to Local Storage
            </button>
          </div>
          <form onSubmit={handleSaveDocToVault} className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                required
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="Document title"
                className="flex-1 min-w-[200px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <select
                value={docFormat}
                onChange={(e) => setDocFormat(e.target.value === 'html' ? 'html' : 'txt')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100"
              >
                <option value="txt">Plain Text (.txt)</option>
                <option value="html">Rich HTML (.html)</option>
              </select>
            </div>
            <textarea
              rows={4}
              value={docBody}
              onChange={(e) => setDocBody(e.target.value)}
              placeholder="Write your encrypted study summary or doc here (autosaved in Session Storage)..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="submit"
                disabled={busy || !workspacePermissions.docsExport}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Lock className="h-3.5 w-3.5" />
                {workspacePermissions.docsExport
                  ? 'Save Encrypted Document to Vault'
                  : 'Docs Export Disabled in Settings'}
              </button>
            </div>
          </form>

          {docsHistory.length > 0 && (
            <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Saved Local Doc Drafts ({docsHistory.length})
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {docsHistory.slice(0, 6).map((draft) => (
                  <div
                    key={draft.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-2.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                        {draft.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setDocTitle(draft.title);
                          setDocBody(draft.body);
                          setStatusMsg(`Loaded draft "${draft.title}" into editor.`);
                        }}
                        className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline shrink-0"
                      >
                        Load
                      </button>
                    </div>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {draft.body || '(Empty draft)'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Encrypted Vault File?"
        description={`Are you sure you want to permanently remove "${deleteTarget?.fileName}" (${deleteTarget?.encryptedDriveName || 'encrypted'}) from your Master Folder Vault?`}
        confirmLabel="Delete"
        destructive
        busy={busy}
        onConfirm={handleConfirmDeleteVaultFile}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
