import type {
  CalendarEventItem,
  ExamBlueprintItem,
  ExamCountdownItem,
  ExamScheduleItem,
  InAppMessageItem,
  NotificationItem,
  StudyLogItem,
  StudyNotebook,
  StudyNotePage,
  StudyTask,
} from '../types';

export interface LocalStudySnapshot {
  savedAt: string;
  userKey: string;
  tasks: StudyTask[];
  events: CalendarEventItem[];
  notebooks: StudyNotebook[];
  notePages: StudyNotePage[];
  exams: ExamScheduleItem[];
  countdowns: ExamCountdownItem[];
  studyLogs: StudyLogItem[];
  blueprints: ExamBlueprintItem[];
  notifications?: NotificationItem[];
  messages?: InAppMessageItem[];
}

export interface LocalWorkspaceDocDraft {
  id: string;
  title: string;
  body: string;
  googleDocUrl?: string;
  savedAt: string;
}

export interface LocalWorkspaceFileEntry {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  sizeBytes?: number;
  previewText?: string;
  savedLocally?: boolean;
}

export interface LocalWorkspaceFeatureState {
  savedAt: string;
  userKey: string;
  folderInfo: {
    id: string;
    name: string;
    webViewLink?: string;
  } | null;
  driveFiles: LocalWorkspaceFileEntry[];
  docTitle: string;
  docBody: string;
  createdDocUrl: string | null;
  docsHistory: LocalWorkspaceDocDraft[];
  createdSheetUrl: string | null;
  scheduleSnapshotRows: (string | number)[][];
  tasksSnapshot: Pick<StudyTask, 'id' | 'title' | 'subject' | 'status' | 'priority' | 'dueDate'>[];
  blueprintsSnapshot: ExamBlueprintItem[];
  meetRoom: {
    meetingUri: string;
    meetingCode: string;
  } | null;
}

export interface LocalBootVisualPrefs {
  loadingScreenStyle?: string;
  transitionEffect?: string;
  gatewayTransitions?: boolean;
  visualEffectColor?: string;
  visualEffectSecondaryColor?: string;
  loadingEffectColor?: string;
  loadingEffectSecondaryColor?: string;
  minLoadingMs?: number;
}

const SESSION_STUDY_PREFIX = 'asan_session_study_v1_';
const LOCAL_STUDY_PREFIX = 'asan_local_study_v1_';
const SESSION_WORKSPACE_PREFIX = 'asan_session_workspace_v1_';
const LOCAL_WORKSPACE_PREFIX = 'asan_local_workspace_v1_';
const BOOT_VISUAL_PREFS_KEY = 'asan_boot_visual_prefs_v1';

function safeKeyPart(userKey: string): string {
  const clean = String(userKey || 'guest')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_');
  return clean || 'guest';
}

function safeReadJson<T>(storage: Storage | undefined, key: string): T | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteJson(storage: Storage | undefined, key: string, value: unknown): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

// --- Session & Local Study Snapshot (anti-data-loss + offline fallback) ---

export function saveSessionStudySnapshot(
  userKey: string,
  payload: Omit<LocalStudySnapshot, 'savedAt' | 'userKey'>
): boolean {
  const k = safeKeyPart(userKey);
  const record: LocalStudySnapshot = {
    ...payload,
    userKey: k,
    savedAt: new Date().toISOString(),
  };
  return safeWriteJson(
    typeof window !== 'undefined' ? window.sessionStorage : undefined,
    `${SESSION_STUDY_PREFIX}${k}`,
    record
  );
}

export function loadSessionStudySnapshot(userKey: string): LocalStudySnapshot | null {
  const k = safeKeyPart(userKey);
  return safeReadJson<LocalStudySnapshot>(
    typeof window !== 'undefined' ? window.sessionStorage : undefined,
    `${SESSION_STUDY_PREFIX}${k}`
  );
}

export function saveLocalStudySnapshot(
  userKey: string,
  payload: Omit<LocalStudySnapshot, 'savedAt' | 'userKey'>
): boolean {
  const k = safeKeyPart(userKey);
  const record: LocalStudySnapshot = {
    ...payload,
    userKey: k,
    savedAt: new Date().toISOString(),
  };
  return safeWriteJson(
    typeof window !== 'undefined' ? window.localStorage : undefined,
    `${LOCAL_STUDY_PREFIX}${k}`,
    record
  );
}

export function loadLocalStudySnapshot(userKey: string): LocalStudySnapshot | null {
  const k = safeKeyPart(userKey);
  return safeReadJson<LocalStudySnapshot>(
    typeof window !== 'undefined' ? window.localStorage : undefined,
    `${LOCAL_STUDY_PREFIX}${k}`
  );
}

// --- Session & Local Google Workspace State (strictly zero tokens stored) ---

export function saveWorkspaceSessionState(
  userKey: string,
  state: Omit<LocalWorkspaceFeatureState, 'savedAt' | 'userKey'>
): boolean {
  const k = safeKeyPart(userKey);
  const record: LocalWorkspaceFeatureState = {
    ...state,
    userKey: k,
    savedAt: new Date().toISOString(),
  };
  return safeWriteJson(
    typeof window !== 'undefined' ? window.sessionStorage : undefined,
    `${SESSION_WORKSPACE_PREFIX}${k}`,
    record
  );
}

export function loadWorkspaceSessionState(userKey: string): LocalWorkspaceFeatureState | null {
  const k = safeKeyPart(userKey);
  return safeReadJson<LocalWorkspaceFeatureState>(
    typeof window !== 'undefined' ? window.sessionStorage : undefined,
    `${SESSION_WORKSPACE_PREFIX}${k}`
  );
}

export function saveWorkspaceLocalState(
  userKey: string,
  state: Omit<LocalWorkspaceFeatureState, 'savedAt' | 'userKey'>
): boolean {
  const k = safeKeyPart(userKey);
  const record: LocalWorkspaceFeatureState = {
    ...state,
    userKey: k,
    savedAt: new Date().toISOString(),
  };
  return safeWriteJson(
    typeof window !== 'undefined' ? window.localStorage : undefined,
    `${LOCAL_WORKSPACE_PREFIX}${k}`,
    record
  );
}

export function loadWorkspaceLocalState(userKey: string): LocalWorkspaceFeatureState | null {
  const k = safeKeyPart(userKey);
  return safeReadJson<LocalWorkspaceFeatureState>(
    typeof window !== 'undefined' ? window.localStorage : undefined,
    `${LOCAL_WORKSPACE_PREFIX}${k}`
  );
}

export function buildAllLocalBackupBundle(
  userKey: string,
  currentStudy?: Omit<LocalStudySnapshot, 'savedAt' | 'userKey'>
) {
  const study =
    currentStudy ||
    loadLocalStudySnapshot(userKey) ||
    loadSessionStudySnapshot(userKey) ||
    null;
  const workspace =
    loadWorkspaceLocalState(userKey) || loadWorkspaceSessionState(userKey) || null;
  return {
    app: 'ASAN-Study_tool',
    release: 'v1.13',
    exportedAt: new Date().toISOString(),
    userKey: safeKeyPart(userKey),
    study,
    workspace,
  };
}

// --- Non-sensitive Boot Visual Preferences (loading style / accent colors) ---

export function saveBootVisualPrefs(prefs: LocalBootVisualPrefs): void {
  safeWriteJson(
    typeof window !== 'undefined' ? window.localStorage : undefined,
    BOOT_VISUAL_PREFS_KEY,
    prefs
  );
}

export function loadBootVisualPrefs(): LocalBootVisualPrefs {
  return (
    safeReadJson<LocalBootVisualPrefs>(
      typeof window !== 'undefined' ? window.localStorage : undefined,
      BOOT_VISUAL_PREFS_KEY
    ) || {}
  );
}
