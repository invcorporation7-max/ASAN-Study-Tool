import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  HardDrive,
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
  createGoogleMeetRoom,
  deleteDriveFile,
  DriveFileItem,
  ensureAppDriveFolder,
  exportNoteToGoogleDoc,
  exportRowsToGoogleSheet,
  listDriveFilesInFolder,
  syncMasterExamSheet,
  syncScheduleToGoogleSheet,
  uploadFileToDriveFolder,
} from '../lib/api';
import {
  DOCS_SCOPE,
  DRIVE_FILE_SCOPE,
  MEET_SCOPES,
  SHEETS_SCOPE,
} from '../lib/firebase';
import {
  buildAllLocalBackupBundle,
  type LocalWorkspaceDocDraft,
  type LocalWorkspaceFileEntry,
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
} from '../types';
import { ConfirmDialog } from './ConfirmDialog';

interface WorkspaceViewProps {
  tasks: StudyTask[];
  events: CalendarEventItem[];
  exams: ExamScheduleItem[];
  blueprints?: ExamBlueprintItem[];
  onSaveAllStudyToLocal?: () => boolean;
}

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({
  tasks,
  events,
  exams,
  blueprints = [],
  onSaveAllStudyToLocal,
}) => {
  const { dbUser, isGuest, workspaceToken, workspacePermissions, connectWorkspace, updateProfile, error: authError, clearError } =
    useAuth();
  const userKey = isGuest ? 'guest' : dbUser?.uid || 'user';
  const anyPermEnabled =
    workspacePermissions.driveSync ||
    workspacePermissions.sheetsSync ||
    workspacePermissions.meetRooms ||
    workspacePermissions.docsExport;

  const initialCached = useMemo(
    () => loadWorkspaceSessionState(userKey) || loadWorkspaceLocalState(userKey),
    [userKey]
  );

  const [driveFiles, setDriveFiles] = useState<LocalWorkspaceFileEntry[]>(
    () => initialCached?.driveFiles || []
  );
  const [folderInfo, setFolderInfo] = useState<{
    id: string;
    name: string;
    webViewLink?: string;
  } | null>(() => initialCached?.folderInfo || null);
  const [meetRoom, setMeetRoom] = useState<{
    meetingUri: string;
    meetingCode: string;
  } | null>(() => initialCached?.meetRoom || null);

  const [docTitle, setDocTitle] = useState(
    () => initialCached?.docTitle || 'ASAN Study Summary'
  );
  const [docBody, setDocBody] = useState(() => initialCached?.docBody || '');
  const [createdDocUrl, setCreatedDocUrl] = useState<string | null>(
    () => initialCached?.createdDocUrl || null
  );
  const [docsHistory, setDocsHistory] = useState<LocalWorkspaceDocDraft[]>(
    () => initialCached?.docsHistory || []
  );
  const [createdSheetUrl, setCreatedSheetUrl] = useState<string | null>(() => {
    if (initialCached?.createdSheetUrl) return initialCached.createdSheetUrl;
    return dbUser?.scheduleSheetId
      ? `https://docs.google.com/spreadsheets/d/${dbUser.scheduleSheetId}/edit`
      : null;
  });
  const [localSavedAt, setLocalSavedAt] = useState<string | null>(
    () => loadWorkspaceLocalState(userKey)?.savedAt || null
  );

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [deleteFileTarget, setDeleteFileTarget] = useState<DriveFileItem | null>(null);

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
      folderInfo,
      driveFiles,
      docTitle,
      docBody,
      createdDocUrl,
      docsHistory,
      createdSheetUrl,
      scheduleSnapshotRows: combinedScheduleRows,
      tasksSnapshot,
      blueprintsSnapshot: blueprints,
      meetRoom,
    });
  }, [
    userKey,
    folderInfo,
    driveFiles,
    docTitle,
    docBody,
    createdDocUrl,
    docsHistory,
    createdSheetUrl,
    combinedScheduleRows,
    tasksSnapshot,
    blueprints,
    meetRoom,
  ]);

  const persistWorkspaceToLocal = (customNotice?: string) => {
    const ok = saveWorkspaceLocalState(userKey, {
      folderInfo,
      driveFiles,
      docTitle,
      docBody,
      createdDocUrl,
      docsHistory,
      createdSheetUrl,
      scheduleSnapshotRows: combinedScheduleRows,
      tasksSnapshot,
      blueprintsSnapshot: blueprints,
      meetRoom,
    });
    const studyOk = onSaveAllStudyToLocal ? onSaveAllStudyToLocal() : true;
    const nowIso = new Date().toISOString();
    if (ok) setLocalSavedAt(nowIso);
    setStatusMsg(
      ok && studyOk
        ? customNotice ||
            `Saved all Workspace features (${driveFiles.length} Drive file record(s), ${docsHistory.length} doc draft(s), schedule, tasks, blueprints, Meet room) & all study data to Local Storage.`
        : 'Browser storage quota prevented writing full backup.'
    );
  };

  const handleRestoreFromLocal = () => {
    const saved = loadWorkspaceLocalState(userKey);
    if (!saved) {
      setStatusMsg('No Local Storage Workspace backup found yet for this account.');
      return;
    }
    setFolderInfo(saved.folderInfo || null);
    setDriveFiles(saved.driveFiles || []);
    setDocTitle(saved.docTitle || 'ASAN Study Summary');
    setDocBody(saved.docBody || '');
    setCreatedDocUrl(saved.createdDocUrl || null);
    setDocsHistory(saved.docsHistory || []);
    setCreatedSheetUrl(saved.createdSheetUrl || null);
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

  const ensureTokenAndFolder = async (
    requiredScopes: string[] = [DRIVE_FILE_SCOPE]
  ): Promise<{
    folderId: string;
    webViewLink?: string;
  } | null> => {
    const tok = await connectWorkspace(requiredScopes);
    if (!tok) return null;
    const folder = await ensureAppDriveFolder(dbUser?.driveFolderId);
    setFolderInfo(folder);
    if (folder.id !== dbUser?.driveFolderId) {
      await updateProfile({ driveFolderId: folder.id });
    }
    return { folderId: folder.id, webViewLink: folder.webViewLink };
  };

  const handleConnectAndLoadFolder = async () => {
    if (!workspacePermissions.driveSync) {
      setStatusMsg('Google Drive Folder Sync is disabled in Settings → Workspace Permissions.');
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    clearError();
    try {
      const info = await ensureTokenAndFolder([DRIVE_FILE_SCOPE]);
      if (!info) {
        setBusy(false);
        return;
      }
      const files = await listDriveFilesInFolder(info.folderId);
      setDriveFiles(files);
      saveWorkspaceLocalState(userKey, {
        folderInfo: { id: info.folderId, name: 'ASAN-user-content', webViewLink: info.webViewLink },
        driveFiles: files,
        docTitle,
        docBody,
        createdDocUrl,
        docsHistory,
        createdSheetUrl,
        scheduleSnapshotRows: combinedScheduleRows,
        tasksSnapshot,
        blueprintsSnapshot: blueprints,
        meetRoom,
      });
      setLocalSavedAt(new Date().toISOString());
      setStatusMsg(
        `Connected to dedicated Google Drive folder "ASAN-user-content" (${files.length} file(s)) and cached index locally.`
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to access Drive folder');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadToAppFolder = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!workspacePermissions.driveSync) {
      setStatusMsg('Google Drive Folder Sync is disabled in Settings → Workspace Permissions.');
      e.target.value = '';
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatusMsg(null);
    clearError();
    try {
      const info = await ensureTokenAndFolder([DRIVE_FILE_SCOPE]);
      if (!info) {
        setBusy(false);
        return;
      }
      const uploaded = await uploadFileToDriveFolder(file, info.folderId);
      const files = await listDriveFilesInFolder(info.folderId);
      setDriveFiles(files);
      setStatusMsg(`Uploaded "${uploaded.name}" inside ASAN-user-content folder.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleSaveLocalFileDraft = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      let previewText = '';
      if (file.size <= 64 * 1024 && (file.type.startsWith('text/') || /\.(txt|md|json|csv)$/i.test(file.name))) {
        previewText = await file.text();
      }
      const localEntry: LocalWorkspaceFileEntry = {
        id: `local-${Date.now().toString(36)}`,
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        previewText,
        savedLocally: true,
      };
      const nextFiles = [localEntry, ...driveFiles];
      setDriveFiles(nextFiles);
      saveWorkspaceLocalState(userKey, {
        folderInfo,
        driveFiles: nextFiles,
        docTitle,
        docBody,
        createdDocUrl,
        docsHistory,
        createdSheetUrl,
        scheduleSnapshotRows: combinedScheduleRows,
        tasksSnapshot,
        blueprintsSnapshot: blueprints,
        meetRoom,
      });
      setLocalSavedAt(new Date().toISOString());
      setStatusMsg(`Saved "${file.name}" metadata${previewText ? ' & text content' : ''} to Local Storage.`);
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmDeleteDrive = async () => {
    if (!deleteFileTarget) return;
    if (deleteFileTarget.id.startsWith('local-')) {
      setDriveFiles((prev) => prev.filter((f) => f.id !== deleteFileTarget.id));
      setStatusMsg(`Removed local file entry "${deleteFileTarget.name}".`);
      setDeleteFileTarget(null);
      return;
    }
    setBusy(true);
    try {
      const tok = await connectWorkspace([DRIVE_FILE_SCOPE]);
      if (!tok) {
        setBusy(false);
        return;
      }
      await deleteDriveFile(deleteFileTarget.id);
      setDriveFiles((prev) => prev.filter((f) => f.id !== deleteFileTarget.id));
      setStatusMsg(`Deleted "${deleteFileTarget.name}" from ASAN-user-content Drive folder.`);
      setDeleteFileTarget(null);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to delete Drive file');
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
      googleDocUrl: createdDocUrl || undefined,
      savedAt: new Date().toISOString(),
    };
    const nextHistory = [nextEntry, ...docsHistory].slice(0, 20);
    setDocsHistory(nextHistory);
    saveWorkspaceLocalState(userKey, {
      folderInfo,
      driveFiles,
      docTitle: title,
      docBody,
      createdDocUrl,
      docsHistory: nextHistory,
      createdSheetUrl,
      scheduleSnapshotRows: combinedScheduleRows,
      tasksSnapshot,
      blueprintsSnapshot: blueprints,
      meetRoom,
    });
    setLocalSavedAt(new Date().toISOString());
    setStatusMsg(`Saved Doc draft "${title}" to Session & Local Storage.`);
  };

  const handleCreateDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspacePermissions.docsExport) {
      setStatusMsg('Google Docs export is disabled in Settings → Workspace Permissions.');
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    clearError();
    try {
      const info = await ensureTokenAndFolder([DRIVE_FILE_SCOPE, DOCS_SCOPE]);
      if (!info) {
        setBusy(false);
        return;
      }
      const res = await exportNoteToGoogleDoc(docTitle, docBody, info.folderId);
      setCreatedDocUrl(res.url);
      const nextEntry: LocalWorkspaceDocDraft = {
        id: `doc-${Date.now().toString(36)}`,
        title: docTitle.trim() || 'ASAN Study Summary',
        body: docBody,
        googleDocUrl: res.url,
        savedAt: new Date().toISOString(),
      };
      const nextHistory = [nextEntry, ...docsHistory].slice(0, 20);
      setDocsHistory(nextHistory);
      saveWorkspaceLocalState(userKey, {
        folderInfo: { id: info.folderId, name: 'ASAN-user-content', webViewLink: info.webViewLink },
        driveFiles,
        docTitle,
        docBody,
        createdDocUrl: res.url,
        docsHistory: nextHistory,
        createdSheetUrl,
        scheduleSnapshotRows: combinedScheduleRows,
        tasksSnapshot,
        blueprintsSnapshot: blueprints,
        meetRoom,
      });
      setLocalSavedAt(new Date().toISOString());
      setStatusMsg('Created Google Doc strictly inside ASAN-user-content & archived draft locally.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to create Google Doc');
    } finally {
      setBusy(false);
    }
  };

  const handleSyncScheduleSheet = async () => {
    if (!workspacePermissions.sheetsSync) {
      setStatusMsg('Google Sheets sync is disabled in Settings → Workspace Permissions.');
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    clearError();
    try {
      const info = await ensureTokenAndFolder([DRIVE_FILE_SCOPE, SHEETS_SCOPE]);
      if (!info) {
        setBusy(false);
        return;
      }
      const res = await syncScheduleToGoogleSheet(
        dbUser?.scheduleSheetId || '',
        combinedScheduleRows,
        info.folderId
      );
      if (res.spreadsheetId !== dbUser?.scheduleSheetId) {
        await updateProfile({ scheduleSheetId: res.spreadsheetId });
      }
      setCreatedSheetUrl(res.spreadsheetUrl);
      persistWorkspaceToLocal(
        `Synced ${combinedScheduleRows.length} schedule item(s) to Google Sheets inside ASAN-user-content & saved snapshot locally.`
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to sync Schedule Sheet');
    } finally {
      setBusy(false);
    }
  };

  const handleSyncMasterExams = async () => {
    if (!workspacePermissions.sheetsSync) {
      setStatusMsg('Google Sheets sync is disabled in Settings → Workspace Permissions.');
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    clearError();
    try {
      const info = await ensureTokenAndFolder([DRIVE_FILE_SCOPE, SHEETS_SCOPE]);
      if (!info) {
        setBusy(false);
        return;
      }
      const fetchedBlueprints = await apiFetch<ExamBlueprintItem[]>('/api/exam-blueprints');
      const res = await syncMasterExamSheet(fetchedBlueprints, info.folderId);
      setCreatedSheetUrl(res.spreadsheetUrl);
      saveWorkspaceLocalState(userKey, {
        folderInfo: { id: info.folderId, name: 'ASAN-user-content', webViewLink: info.webViewLink },
        driveFiles,
        docTitle,
        docBody,
        createdDocUrl,
        docsHistory,
        createdSheetUrl: res.spreadsheetUrl,
        scheduleSnapshotRows: combinedScheduleRows,
        tasksSnapshot,
        blueprintsSnapshot: fetchedBlueprints,
        meetRoom,
      });
      setLocalSavedAt(new Date().toISOString());
      setStatusMsg(
        `Synced ${fetchedBlueprints.length} exam blueprint(s) to "master" → "test_dates" inside ASAN-user-content & saved locally.`
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to sync master exam sheet');
    } finally {
      setBusy(false);
    }
  };

  const handleExportTasksSheet = async () => {
    if (!workspacePermissions.sheetsSync) {
      setStatusMsg('Google Sheets sync is disabled in Settings → Workspace Permissions.');
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    clearError();
    try {
      const info = await ensureTokenAndFolder([DRIVE_FILE_SCOPE, SHEETS_SCOPE]);
      if (!info) {
        setBusy(false);
        return;
      }
      const rows = tasks.map((t) => [
        t.title,
        t.subject,
        t.priority,
        t.status,
        t.dueDate || '',
        t.dueTime || '',
      ]);
      const res = await exportRowsToGoogleSheet(
        `ASAN Tasks (${new Date().toISOString().slice(0, 10)})`,
        ['Title', 'Subject', 'Priority', 'Status', 'Due Date', 'Due Time'],
        rows,
        info.folderId
      );
      setCreatedSheetUrl(res.spreadsheetUrl);
      persistWorkspaceToLocal(
        `Exported ${rows.length} tasks into Google Sheets inside ASAN-user-content & cached locally.`
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to export tasks');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateMeet = async () => {
    if (!workspacePermissions.meetRooms) {
      setStatusMsg('Google Meet room creation is disabled in Settings → Workspace Permissions.');
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    clearError();
    try {
      const tok = await connectWorkspace(MEET_SCOPES);
      if (!tok) {
        setBusy(false);
        return;
      }
      const room = await createGoogleMeetRoom();
      setMeetRoom(room);
      saveWorkspaceLocalState(userKey, {
        folderInfo,
        driveFiles,
        docTitle,
        docBody,
        createdDocUrl,
        docsHistory,
        createdSheetUrl,
        scheduleSnapshotRows: combinedScheduleRows,
        tasksSnapshot,
        blueprintsSnapshot: blueprints,
        meetRoom: room,
      });
      setLocalSavedAt(new Date().toISOString());
      setStatusMsg('Google Meet room created and saved to Local & Session Storage.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to create Google Meet room');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            Google Workspace
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Dedicated folder storage (<code className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">ASAN-user-content</code>) with automatic Session Storage anti-data-loss &amp; Local Storage offline snapshots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            <RefreshCw className="h-3.5 w-3.5" />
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

      {/* Session & Local Persistence Status Strip */}
      <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/35 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900 dark:text-emerald-200">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>
            <strong>Session Storage Guard Active:</strong> All Workspace drafts (Docs, Sheets, Meet, Drive file index) and all Study modules are preserved across reloads or transient disconnects.
          </span>
        </div>
        <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
          {localSavedAt
            ? `Last Local Save: ${new Date(localSavedAt).toLocaleTimeString()}`
            : 'Click "Save All to Local Storage" for permanent browser backup'}
        </span>
      </div>

      <div className="rounded-xl border border-blue-200 dark:border-blue-800/70 bg-blue-50/70 dark:bg-blue-950/35 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs text-blue-900 dark:text-blue-200">
          <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div>
            <strong>Privacy &amp; Folder Isolation:</strong> Files are created and listed inside your single{' '}
            <code className="font-mono">ASAN-user-content</code> folder using per-function Google Workspace scopes configured in{' '}
            <strong>Settings</strong>. No OAuth tokens are ever persisted to Local or Session Storage.
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          {workspaceToken ? (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Workspace Authorized
            </span>
          ) : (
            <button
              type="button"
              disabled={!anyPermEnabled || busy}
              onClick={() => void handleConnectAndLoadFolder()}
              className="rounded-lg bg-blue-600 px-3 py-1.5 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              Connect Selected Functions
            </button>
          )}
        </div>
      </div>

      {(statusMsg || authError) && (
        <div className="rounded-lg border border-blue-200 dark:border-blue-800/70 bg-blue-50 dark:bg-blue-950/40 px-4 py-2.5 text-xs text-blue-800 dark:text-blue-200">
          {authError || statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 asan-shine-zone">
        {/* Drive ASAN-user-content folder */}
        <section className="asan-pro-card asan-card-hover rounded-xl border border-indigo-200 dark:border-indigo-800/70 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                ASAN-user-content Drive Folder
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {workspacePermissions.driveSync && (
                <>
                  <button
                    type="button"
                    onClick={handleConnectAndLoadFolder}
                    disabled={busy}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    Load Folder
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700">
                    <Upload className="h-3.5 w-3.5" />
                    Upload to Drive
                    <input type="file" onChange={handleUploadToAppFolder} className="hidden" />
                  </label>
                </>
              )}
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60">
                <Save className="h-3.5 w-3.5" />
                Save File Locally
                <input type="file" onChange={handleSaveLocalFileDraft} className="hidden" />
              </label>
            </div>
          </div>

          {folderInfo?.webViewLink && (
            <div className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-200">
                Folder: {folderInfo.name}
              </span>
              <a
                href={folderInfo.webViewLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                Open in Drive
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}

          {driveFiles.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Click <strong>Load Folder</strong> to inspect files inside <code className="font-mono">ASAN-user-content</code> or <strong>Save File Locally</strong> to store entries in Local Storage.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
              {driveFiles.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-medium text-slate-900 dark:text-slate-100">
                        {f.name}
                      </span>
                      {f.savedLocally && (
                        <span className="rounded bg-emerald-100 dark:bg-emerald-950/70 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700 dark:text-emerald-300">
                          Local
                        </span>
                      )}
                    </div>
                    <div className="truncate text-slate-400 dark:text-slate-500">{f.mimeType}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {f.webViewLink && (
                      <a
                        href={f.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Open
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteFileTarget(f as DriveFileItem)}
                      className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                      aria-label={`Delete ${f.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Google Sheets Schedule & Tasks + Meet */}
        <div className="space-y-6">
          <section className="asan-pro-card asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Google Sheets Schedule &amp; Tasks
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {workspacePermissions.sheetsSync ? (
                  <>
                    <button
                      type="button"
                      onClick={handleSyncScheduleSheet}
                      disabled={busy}
                      className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                    >
                      Sync Schedule
                    </button>
                    <button
                      type="button"
                      onClick={handleSyncMasterExams}
                      disabled={busy}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                    >
                      Sync Master Exams
                    </button>
                    <button
                      type="button"
                      onClick={handleExportTasksSheet}
                      disabled={busy}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                      Export Tasks ({tasks.length})
                    </button>
                  </>
                ) : (
                  <span className="text-xs font-medium text-slate-400 dark:text-slate-500">Disabled in Settings</span>
                )}
                <button
                  type="button"
                  onClick={() =>
                    persistWorkspaceToLocal(
                      `Saved ${combinedScheduleRows.length} schedule rows, ${tasks.length} tasks, and ${blueprints.length} exam blueprints to Local Storage.`
                    )
                  }
                  className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
                >
                  Save Snapshot Locally
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Maintain schedules ({combinedScheduleRows.length} row(s)), tasks ({tasks.length}), and Exam Blueprints ({blueprints.length}) inside <code className="font-mono">ASAN-user-content</code> or offline in Local Storage.
            </p>
            {createdSheetUrl && (
              <a
                href={createdSheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                Open Google Schedule Sheet
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </section>

          <section className="asan-pro-card asan-card-hover rounded-xl border border-indigo-200 dark:border-indigo-800/70 bg-white dark:bg-slate-900 p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Video className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Google Meet Study Room
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {workspacePermissions.meetRooms ? (
                  <button
                    type="button"
                    onClick={handleCreateMeet}
                    disabled={busy}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    Create Meet Room
                  </button>
                ) : (
                  <span className="text-xs font-medium text-slate-400 dark:text-slate-500">Disabled in Settings</span>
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
                Launch an instant Google Meet room for collaborative study sessions or doubt clearing (automatically remembered in Session &amp; Local Storage).
              </p>
            )}
          </section>
        </div>

        {/* Google Docs + Local Draft Vault */}
        <section className="asan-pro-card asan-card-hover lg:col-span-2 rounded-xl border border-indigo-200 dark:border-indigo-800/70 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Create Google Doc &amp; Local Document Drafts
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
          <form onSubmit={handleCreateDoc} className="space-y-3">
            <input
              type="text"
              required
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="Document title"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            <textarea
              rows={3}
              value={docBody}
              onChange={(e) => setDocBody(e.target.value)}
              placeholder="Initial content for your Google Doc (autosaved in Session Storage)..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="submit"
                disabled={busy || !workspacePermissions.docsExport}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {workspacePermissions.docsExport ? 'Export to Google Doc' : 'Docs Export Disabled in Settings'}
              </button>
              {createdDocUrl && (
                <a
                  href={createdDocUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Open Document
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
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
                          if (draft.googleDocUrl) setCreatedDocUrl(draft.googleDocUrl);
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
        open={Boolean(deleteFileTarget)}
        title="Delete File from ASAN-user-content Drive Folder?"
        description={`Are you sure you want to delete "${deleteFileTarget?.name}"?`}
        confirmLabel="Delete"
        destructive
        busy={busy}
        onConfirm={handleConfirmDeleteDrive}
        onCancel={() => setDeleteFileTarget(null)}
      />
    </div>
  );
};
