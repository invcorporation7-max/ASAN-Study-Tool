import type {
  CalendarEventItem,
  ExamBlueprintItem,
  ExamCountdownItem,
  ExamScheduleItem,
  FlipCardContentMode,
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
  flipCardContentMode?: FlipCardContentMode | string;
}

export interface LocalUserStudyProfile {
  customGreetingName: string;
  aim: string; // Always kept in sync with primaryAim for backward compatibility
  primaryAim?: string;
  aims?: string[];
  subjects: string[];
  updatedAt?: string;
}

export function normalizeAimsAndPrimary(
  aimsInput: string[] | undefined,
  primaryInput: string | undefined,
  legacyAim: string | undefined
): { aims: string[]; primaryAim: string } {
  const cleaned = Array.from(
    new Set(
      [
        ...(Array.isArray(aimsInput) ? aimsInput : []),
        ...(primaryInput ? [primaryInput] : []),
        ...(legacyAim ? [legacyAim] : []),
      ]
        .map((a) => String(a || '').trim())
        .filter(Boolean)
    )
  );
  const aims = cleaned.length > 0 ? cleaned : ['JEE Main & Advanced'];
  const requestedPrimary = (primaryInput || legacyAim || '').trim();
  const primaryAim = requestedPrimary && aims.includes(requestedPrimary) ? requestedPrimary : aims[0];
  return { aims, primaryAim };
}

export function expandAimNamesToExamBoardKeys(aims: string[]): string[] {
  const keys = new Set<string>();
  for (const raw of aims) {
    const s = (raw || '').toLowerCase();
    if (!s) continue;
    if (s.includes('jee') && s.includes('main') && (s.includes('adv') || s.includes('&'))) {
      keys.add('jee_main');
      keys.add('jee_advanced');
    } else if (s.includes('jee') && s.includes('adv')) {
      keys.add('jee_advanced');
    } else if (s.includes('jee')) {
      keys.add('jee_main');
    }
    if (s.includes('neet')) keys.add('neet_ug');
    if (s.includes('isc')) keys.add('isc');
    if (s.includes('cbse')) keys.add('cbse');
    if (s.includes('icse')) keys.add('icse');
    if (s.includes('cuet')) keys.add('cuet');
  }
  return Array.from(keys);
}

export const AIM_PRESET_OPTIONS = [
  'JEE Main & Advanced',
  'NEET UG',
  'ISC Class 11–12',
  'CBSE Class 11–12',
  'ISC / CBSE Class 9–10',
  'CUET Undergraduate',
  'Computer Science & Coding',
  'General Excellence',
] as const;

export const SUBJECT_PRESETS_BY_AIM: Record<string, string[]> = {
  'JEE Main & Advanced': ['Physics', 'Chemistry', 'Mathematics'],
  'NEET UG': ['Physics', 'Chemistry', 'Biology'],
  'ISC Class 11–12': ['Physics', 'Chemistry', 'Mathematics', 'Computer Science', 'English'],
  'CBSE Class 11–12': ['Physics', 'Chemistry', 'Mathematics', 'Computer Science', 'English'],
  'ISC / CBSE Class 9–10': ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'History & Civics', 'Geography', 'Computer Applications'],
  'CUET Undergraduate': ['Mathematics', 'Physics', 'Chemistry', 'General Test', 'English'],
  'Computer Science & Coding': ['Computer Science', 'Data Structures', 'Algorithms', 'Mathematics', 'System Design'],
  'General Excellence': ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Computer Science', 'English'],
};

export const ALL_COMMON_SUBJECTS = [
  'Physics',
  'Chemistry',
  'Mathematics',
  'Biology',
  'Computer Science',
  'English',
  'Organic Chemistry',
  'Physical Chemistry',
  'Inorganic Chemistry',
  'Mechanics',
  'Electromagnetism',
  'Calculus',
  'History & Civics',
  'Geography',
  'Economics',
  'Accountancy',
] as const;

export const LOCAL_USER_PROFILE_UPDATED_EVENT = 'asan-local-user-profile-updated';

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
    release: 'v1.14',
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

// --- Local Greeting Username, Academic Aim & Subject List (localStorage persistent, immune to OAuth overwrite) ---
const LOCAL_GREETING_NAME_GLOBAL_KEY = 'asan_local_greeting_username_v1';
const LOCAL_USER_PROFILE_PREFIX = 'asan_local_user_profile_v1_';
const LOCAL_USER_PROFILE_GLOBAL_KEY = 'asan_local_user_profile_global_v1';

const DEFAULT_USER_STUDY_PROFILE: LocalUserStudyProfile = {
  customGreetingName: '',
  aim: 'JEE Main & Advanced',
  subjects: ['Physics', 'Chemistry', 'Mathematics'],
};

export function loadLocalUserProfile(userKey?: string): LocalUserStudyProfile {
  if (typeof window === 'undefined') return { ...DEFAULT_USER_STUDY_PROFILE };
  const k = safeKeyPart(userKey || 'guest');
  const perUser = safeReadJson<Partial<LocalUserStudyProfile>>(
    window.localStorage,
    `${LOCAL_USER_PROFILE_PREFIX}${k}`
  );
  const globalProfile = safeReadJson<Partial<LocalUserStudyProfile>>(
    window.localStorage,
    LOCAL_USER_PROFILE_GLOBAL_KEY
  );
  const globalGreetingName = (() => {
    try {
      return window.localStorage.getItem(LOCAL_GREETING_NAME_GLOBAL_KEY) || '';
    } catch {
      return '';
    }
  })();

  const source = perUser || globalProfile || {};
  const { aims, primaryAim } = normalizeAimsAndPrimary(
    source.aims,
    source.primaryAim,
    source.aim
  );
  const fallbackSubjects = Array.from(
    new Set(
      aims.flatMap((a) => SUBJECT_PRESETS_BY_AIM[a] || [])
    )
  );
  const resolvedFallback =
    fallbackSubjects.length > 0 ? fallbackSubjects : DEFAULT_USER_STUDY_PROFILE.subjects;
  const subjects =
    Array.isArray(source.subjects) && source.subjects.length > 0
      ? Array.from(
          new Set(
            source.subjects
              .map((s) => String(s || '').trim())
              .filter(Boolean)
          )
        )
      : [...resolvedFallback];

  const customGreetingName =
    (typeof source.customGreetingName === 'string' && source.customGreetingName.trim()) ||
    globalGreetingName.trim() ||
    '';

  return {
    customGreetingName,
    aim: primaryAim,
    primaryAim,
    aims,
    subjects,
    updatedAt: source.updatedAt,
  };
}

export function saveLocalUserProfile(
  userKey: string | undefined,
  partial: Partial<LocalUserStudyProfile>
): LocalUserStudyProfile {
  const current = loadLocalUserProfile(userKey);
  const hasExplicitAims = Array.isArray(partial.aims);
  const incomingPrimary =
    typeof partial.primaryAim === 'string' && partial.primaryAim.trim()
      ? partial.primaryAim.trim()
      : typeof partial.aim === 'string' && partial.aim.trim()
        ? partial.aim.trim()
        : current.primaryAim || current.aim;
  const { aims, primaryAim } = normalizeAimsAndPrimary(
    hasExplicitAims ? partial.aims : current.aims,
    incomingPrimary,
    hasExplicitAims ? undefined : current.aim
  );
  const nextSubjects = Array.isArray(partial.subjects)
    ? Array.from(
        new Set(partial.subjects.map((s) => String(s || '').trim()).filter(Boolean))
      )
    : current.subjects;
  const nextGreetingName =
    typeof partial.customGreetingName === 'string'
      ? partial.customGreetingName.trim()
      : current.customGreetingName;

  const next: LocalUserStudyProfile = {
    customGreetingName: nextGreetingName,
    aim: primaryAim,
    primaryAim,
    aims,
    subjects: nextSubjects.length > 0 ? nextSubjects : ['Physics', 'Chemistry', 'Mathematics'],
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    const k = safeKeyPart(userKey || 'guest');
    safeWriteJson(window.localStorage, `${LOCAL_USER_PROFILE_PREFIX}${k}`, next);
    safeWriteJson(window.localStorage, LOCAL_USER_PROFILE_GLOBAL_KEY, next);
    try {
      if (next.customGreetingName) {
        window.localStorage.setItem(LOCAL_GREETING_NAME_GLOBAL_KEY, next.customGreetingName);
      } else {
        window.localStorage.removeItem(LOCAL_GREETING_NAME_GLOBAL_KEY);
      }
      window.dispatchEvent(
        new CustomEvent(LOCAL_USER_PROFILE_UPDATED_EVENT, {
          detail: { userKey: k, profile: next },
        })
      );
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function resolveLocalGreetingUsername(
  userKey: string | undefined,
  fallbackDisplayName?: string
): string {
  const profile = loadLocalUserProfile(userKey);
  if (profile.customGreetingName && profile.customGreetingName.trim()) {
    return profile.customGreetingName.trim();
  }
  if (typeof window !== 'undefined') {
    try {
      const globalRaw = window.localStorage.getItem(LOCAL_GREETING_NAME_GLOBAL_KEY);
      if (globalRaw && globalRaw.trim()) return globalRaw.trim();
    } catch {
      // ignore
    }
  }
  return (fallbackDisplayName || 'Student').trim() || 'Student';
}

