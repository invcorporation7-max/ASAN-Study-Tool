import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudUpload,
  Database,
  Download,
  FileStack,
  Flame,
  FolderOpen,
  HardDrive,
  Info,
  LayoutDashboard,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Share2,
  SlidersHorizontal,
  Square,
  Target,
  Timer,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSuperNav } from '../context/SuperNavContext';
import {
  WORKSPACE_STATES_HYDRATED_EVENT,
  getHydratedWorkspaceState,
  saveWorkspaceStateToDb,
} from '../lib/workspaceStateSync';
import {
  EXAM_LEDGER_UPDATED_EVENT,
  armOnlineExamTimerPreset,
  ddMmYyyyToIso,
  examLedgerFetch,
  isoToDdMmYyyy,
  markDeletedExamId,
  markPendingExamSyncId,
  readDeletedExamIds,
  readPendingExamSyncIds,
  writeCachedExamLedgerRecords,
  type SyncedExamLedgerItem,
} from '../lib/examLedgerSync';
import {
  CONTRIBUTOR_MODULES_UPDATED_EVENT,
  EXAM_FOCUS_COMBO_PRESETS,
  fetchPublicContributorModules,
  packMatchesExamFocus,
  type ContributorModulesBundle,
  type ContributorSyllabusPack,
} from '../lib/contributorModules';
import {
  expandAimNamesToExamBoardKeys,
  loadLocalUserProfile,
} from '../lib/localWorkspaceStore';
import type { NavSection } from '../types';
import { matchesScopedStudioShortcut } from '../lib/workspacePrefs';
import { decodeExamCode } from './exam-tracker/examCode';
import { ExamFormModal, FileViewerModal } from './exam-tracker/Modals';
import { ExamCodeSearchModal } from './exam-tracker/ExamCodeSearchModal';
import { CustomSyllabusManager } from './exam-tracker/CustomSyllabusManager';
import { CenteredMobileModal, MobileThumbCard } from './MobileThumbnailModal';
import {
  ALL_CLASSES,
  BUILTIN_BOARDS,
  BUILTIN_SUBJECTS,
  computePriorityHierarchy,
  createDefaultSyllabusTargets,
  daysUntilExam,
  DEFAULT_OVERVIEW_WIDGETS,
  getFilteredChapters,
  INITIAL_SYLLABUS_CATALOG,
  parseExamDateTimeMs,
  SLOT_META,
  type AttachmentSlot,
  type CustomOptionsState,
  type ExamLedgerTab,
  type ExamRecord,
  type FileAttachmentRef,
  type OverviewWidgetConfig,
  type StudyLogEntry,
  type StudySession,
  type SyllabusTarget,
} from './exam-tracker/types';
import {
  exportExamLedgerToMasterAndLocal,
  idbDeleteExam,
  idbListFiles,
  idbLoadAllExams,
  idbLoadMeta,
  idbReplaceAllExams,
  idbSaveExam,
  idbSaveMeta,
  shareMaterialFile,
  type ExamExportFormat,
} from './exam-tracker/vaultIdb';

interface ActiveClockState {
  running: boolean;
  paused: boolean;
  subject: string;
  classLevel: string;
  chapter: string;
  notes: string;
  startedAt: string;
  accumulatedSec: number;
  resumedAtMs: number | null;
}

const CLOCK_STORAGE_KEY = 'asan_examledger_active_clock_v1';

const TAB_META: Record<ExamLedgerTab, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  overview: { label: 'Overview', icon: LayoutDashboard },
  records: { label: 'Exam Records', icon: FileStack },
  calendar: { label: 'Calendar', icon: CalendarIcon },
  analytics: { label: 'Analytics', icon: BarChart3 },
  planner: { label: 'Study Planner', icon: Target },
  clock: { label: 'Study Clock', icon: Clock },
  vault: { label: 'Study Vault', icon: FolderOpen },
};

function formatHms(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getSubjectCatalogEntries(subj: string, catalog: Record<string, string[]>): string[] {
  const norm = subj.trim().toLowerCase();
  const result: string[] = [];
  for (const [key, list] of Object.entries(catalog)) {
    const [keySubj] = key.split('::');
    const keyNorm = keySubj.trim().toLowerCase();
    const isMatch =
      keyNorm === norm ||
      (norm.includes('math') && keyNorm.includes('math')) ||
      (norm.includes('phys') && keyNorm.includes('phys')) ||
      (norm.includes('chem') && keyNorm.includes('chem')) ||
      (norm.includes('bio') && keyNorm.includes('bio')) ||
      (norm.includes('comp') && keyNorm.includes('comp')) ||
      (norm.includes('scien') && keyNorm.includes('scien')) ||
      (norm.includes('social') && keyNorm.includes('social'));
    if (isMatch && Array.isArray(list)) {
      result.push(...list);
    }
  }
  return result;
}

function isStandardCatalogChapter(chName: string, subj: string, catalog: Record<string, string[]>): boolean {
  const clean = chName.replace(/\*+$/, '').trim().toLowerCase();
  const entries = getSubjectCatalogEntries(subj, catalog);
  return entries.some((entry) => {
    const eNorm = entry.trim().toLowerCase();
    if (eNorm === clean) return true;
    const parts = eNorm
      .split(/[,&/()]+/)
      .map((p) => p.trim())
      .filter((p) => p.length >= 3);
    if (parts.some((p) => p === clean || clean.includes(p) || p.includes(clean))) {
      return true;
    }
    return false;
  });
}

function resolveChapterSubject(
  chName: string,
  subjects: string[],
  catalog: Record<string, string[]>,
  currentSubject: string
): string {
  if (subjects.length <= 1) return subjects[0] || 'Mathematics';

  // 1. Tag or prefix check: [Physics] or Physics:
  for (const s of subjects) {
    const sLower = s.toLowerCase();
    if (
      chName.toLowerCase().startsWith(`[${sLower}]`) ||
      chName.toLowerCase().startsWith(`${sLower}:`) ||
      chName.toLowerCase().startsWith(`${sLower} -`)
    ) {
      return s;
    }
  }

  // 2. Catalog inclusion check
  for (const s of subjects) {
    if (isStandardCatalogChapter(chName, s, catalog)) {
      return s;
    }
  }

  // 3. Subject keyword heuristics
  const clean = chName.toLowerCase();
  const hasSubj = (k: string) => subjects.find((s) => s.toLowerCase().includes(k));
  if (
    /phys|thermodynam|kinemat|motion|gravitat|matter|wave|optic|capacit|electr|magnet|induct|semicond/.test(clean) &&
    hasSubj('phys')
  ) {
    return hasSubj('phys')!;
  }
  if (
    /chem|hydrocarbon|mole|stoich|atomic|bond|vsepr|equilib|redox|goc|isomer|solut|electroch|kinet|coordin|alcohol|acid|base/.test(
      clean
    ) &&
    hasSubj('chem')
  ) {
    return hasSubj('chem')!;
  }
  if (
    /math|algebra|hyperbol|parabol|ellip|conic|circle|line|calculus|deriv|integr|matrix|determ|permut|combin|binom|seq|ser|relat|funct|trig|probab|vector|statist/.test(
      clean
    ) &&
    hasSubj('math')
  ) {
    return hasSubj('math')!;
  }
  if (/bio|cell|plant|photosyn|digest|breath|circul|inherit|biotech|reprod|organism/.test(clean) && hasSubj('bio')) {
    return hasSubj('bio')!;
  }

  // 4. Fallback to current subject in list order or first subject
  return currentSubject || subjects[0] || 'Mathematics';
}

export function formatExamTeacherMessage(ex: ExamRecord, options: CustomOptionsState): string {
  const dateObj = ddMmYyyyToIso(ex.date) ? new Date(ddMmYyyyToIso(ex.date) as string) : new Date();
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dayName = days[dateObj.getDay()] || 'Wednesday';

  let timeFormatted = ex.time || '09:00';
  if (/^[0-9]{1,2}:[0-9]{2}\s*(am|pm)$/i.test(timeFormatted.trim())) {
    timeFormatted = timeFormatted.trim().toLowerCase();
  } else {
    const [hhStr, mmStr] = timeFormatted.split(':');
    let hh = parseInt(hhStr || '9', 10);
    const mm = mmStr || '00';
    const ampm = hh >= 12 ? 'pm' : 'am';
    if (hh === 0) hh = 12;
    else if (hh > 12) hh -= 12;
    timeFormatted = `${hh}:${mm}${ampm}`;
  }

  const classNumMap: Record<string, string> = {
    '1': 'I', '2': 'II', '3': 'III', '4': 'IV', '5': 'V', '6': 'VI',
    '7': 'VII', '8': 'VIII', '9': 'IX', '10': 'X', '11': 'XI', '12': 'XII'
  };
  const classStr = (ex.class || ['11']).map((c) => classNumMap[c] || c).join('+');
  const subjectList = ex.subject && ex.subject.length > 0 ? ex.subject : ['Mathematics'];
  const subjectName = subjectList.join(', ');

  const scopeMap: Record<string, string> = {
    CHAPTER: 'CHAPTER TEST',
    MODULE: 'MODULE TEST',
    SUBJECT: 'SUBJECT TEST',
    HALF_SYLLABUS: 'HALF SYLLABUS TEST',
    FULL_SYLLABUS: 'FULL SYLLABUS TEST',
  };
  const scopeStr = scopeMap[ex.typeScope] || 'MODULE TEST';

  const writingMins = typeof ex.writingTime === 'number' && ex.writingTime > 0 ? ex.writingTime : 180;
  const readingMins = typeof ex.readingTime === 'number' ? ex.readingTime : 0;
  const hours = Math.floor(writingMins / 60);
  const remMins = writingMins % 60;

  let durationText = '';
  if (hours > 0 && remMins > 0) {
    durationText = `${hours} hour${hours > 1 ? 's' : ''} and ${remMins} Minutes`;
  } else if (hours > 0 && remMins === 0) {
    durationText = `${hours} hour${hours > 1 ? 's' : ''}`;
  } else {
    durationText = `${writingMins} Minutes`;
  }

  const readingText = readingMins > 0 ? `+ ${readingMins} minutes reading time` : '';
  const marksText = `${ex.fullMarks ?? (subjectList.length > 1 ? 180 : 40)} (${durationText}${readingText})`;
  const modeText = `${ex.statusMode}${ex.statusMode === 'OFFLINE' ? ` at ${ex.centre || 'TNC Centre'}` : ''}`;

  const mergedCatalog: Record<string, string[]> = {
    ...INITIAL_SYLLABUS_CATALOG,
    ...(options?.syllabusCatalog || {}),
  };

  // Group chapters by subject
  const isMultiSubject = subjectList.length > 1;
  const subjectChapterMap: Record<string, string[]> = {};
  for (const s of subjectList) {
    subjectChapterMap[s] = [];
  }

  let activeSubject = subjectList[0];
  for (const ch of ex.syllabus || []) {
    const rawCh = String(ch || '').trim();
    if (!rawCh) continue;
    activeSubject = resolveChapterSubject(rawCh, subjectList, mergedCatalog, activeSubject);
    if (!subjectChapterMap[activeSubject]) {
      subjectChapterMap[activeSubject] = [];
    }
    // Clean chapter title by stripping any explicit [Subject] prefix
    const strippedCh = rawCh.replace(/^\[[^\]]+\]\s*|^[A-Za-z]+:\s*|^[A-Za-z]+\s*-\s*/, '').trim();
    const cleanCh = strippedCh.replace(/\*+$/, '').trim();
    const isStandard = isStandardCatalogChapter(cleanCh, activeSubject, mergedCatalog);
    const finalName = isStandard ? cleanCh : `${cleanCh}*`;
    subjectChapterMap[activeSubject].push(finalName);
  }

  let syllabusBlock = '';
  if (isMultiSubject) {
    const subjectSections: string[] = [];
    for (const subj of subjectList) {
      const chList = subjectChapterMap[subj] || [];
      if (chList.length === 0) continue;
      const lines = chList.map((ch, idx) => `${idx + 1}. ${ch}`).join('\n');
      subjectSections.push(`${subj.toUpperCase()}\n${lines}`);
    }
    // Fallback if all lists were empty
    if (subjectSections.length === 0) {
      const lines = (ex.syllabus || []).map((ch, idx) => `${idx + 1}. ${ch}`).join('\n');
      syllabusBlock = `[${subjectName.toUpperCase()}]\n${lines}`;
    } else {
      syllabusBlock = subjectSections.join('\n\n');
    }
  } else {
    const singleSubj = subjectList[0];
    const chList = subjectChapterMap[singleSubj] || ex.syllabus || [];
    const lines = chList.map((ch, idx) => `${idx + 1}. ${ch}`).join('\n');
    syllabusBlock = `[${singleSubj.toUpperCase()}]\n${lines}`;
  }

  return `Test Plan - "${ex.name}":
Class: ${classStr}
Subject: ${subjectName}
Date: ${ex.date} ( ${dayName} )
Time: ${timeFormatted} 
Type: ${ex.typeBoard} 
Syllabus Scope: ${scopeStr}
Marks: ${marksText} 
Mode: ${modeText}

Syllabus:
${syllabusBlock}

<Ref: ${ex.code}>`;
}

export const ExamTrackerView: React.FC<{
  userKey: string;
  isSignedIn: boolean;
  onNavigate?: (section: NavSection) => void;
}> = ({ userKey, isSignedIn, onNavigate }) => {
  const { getActiveSubView, setAppSubView } = useSuperNav();
  const activeTabRaw = getActiveSubView('exam-tracker') as ExamLedgerTab;
  const activeTab: ExamLedgerTab = TAB_META[activeTabRaw] ? activeTabRaw : 'overview';

  const setTab = (t: ExamLedgerTab) => setAppSubView('exam-tracker', t);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (matchesScopedStudioShortcut(e, 'examNewEntry', userKey)) {
        e.preventDefault();
        setEditingExam(null);
        setFormOpen(true);
      } else if (matchesScopedStudioShortcut(e, 'examTabExams', userKey)) {
        e.preventDefault();
        setAppSubView('exam-tracker', 'records');
      } else if (matchesScopedStudioShortcut(e, 'examTabAnalytics', userKey)) {
        e.preventDefault();
        setAppSubView('exam-tracker', 'analytics');
      } else if (matchesScopedStudioShortcut(e, 'examTabVault', userKey)) {
        e.preventDefault();
        setAppSubView('exam-tracker', 'vault');
      } else if (matchesScopedStudioShortcut(e, 'examOpenTimer', userKey)) {
        e.preventDefault();
        if (onNavigate) {
          setAppSubView('timers', 'test');
          onNavigate('timers');
        } else {
          setAppSubView('exam-tracker', 'clock');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onNavigate, setAppSubView, userKey]);

  const [exams, setExams] = useState<ExamRecord[]>([]);
  const [options, setOptions] = useState<CustomOptionsState>({
    customBoards: [],
    customCentres: [],
    customSubjects: [],
    syllabusCatalog: INITIAL_SYLLABUS_CATALOG,
    customPresets: [],
    syllabusTargets: createDefaultSyllabusTargets(),
  });
  const [studyLogs, setStudyLogs] = useState<StudyLogEntry[]>([]);
  const [studySessions, setStudySessions] = useState<StudySession[]>([]);
  const [widgets, setWidgets] = useState<OverviewWidgetConfig[]>(DEFAULT_OVERVIEW_WIDGETS);
  const [customizeWidgetsOpen, setCustomizeWidgetsOpen] = useState(false);
  const [mobileOverviewWidgetId, setMobileOverviewWidgetId] = useState<OverviewWidgetConfig['id'] | null>(null);
  const [storageMode, setStorageMode] = useState<'supabase' | 'local-json'>('local-json');
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [loaded, setLoaded] = useState(false);

  // Modals & viewers
  const [formOpen, setFormOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [syllabusManagerOpen, setSyllabusManagerOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<ExamRecord | null>(null);
  const [prefillDate, setPrefillDate] = useState<string | null>(null);
  const [prefillSubject, setPrefillSubject] = useState<string | null>(null);
  const [prefillChapter, setPrefillChapter] = useState<string | null>(null);
  const [viewerState, setViewerState] = useState<{
    ref: FileAttachmentRef;
    examTitle: string;
    slotLabel: string;
  } | null>(null);

  // Exports
  const [exportFormat, setExportFormat] = useState<ExamExportFormat>('json');
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  // Records filters
  const [recordSearch, setRecordSearch] = useState('');
  const [recordSubjFilter, setRecordSubjFilter] = useState('All');
  const [recordStatusFilter, setRecordStatusFilter] = useState<'ALL' | 'UPCOMING' | 'DONE' | 'MISSED'>('ALL');
  const [expandedCodeId, setExpandedCodeId] = useState<string | null>(null);
  const [shareDrawerExamId, setShareDrawerExamId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  // Calendar tab
  const [calMonth, setCalMonth] = useState(() => new Date());
  const [calSelectedIso, setCalSelectedIso] = useState(() => new Date().toISOString().slice(0, 10));

  // Analytics tab
  const [analyticsTab, setAnalyticsTab] = useState<'subject' | 'chapter' | 'modes'>('subject');
  const [selectedAnalyticSubj, setSelectedAnalyticSubj] = useState<string>('Physics');
  const [chSearch, setChSearch] = useState('');
  const [chSubjFilter, setChSubjFilter] = useState('All');
  const [chClassFilter, setChClassFilter] = useState('All');
  const [chSevFilter, setChSevFilter] = useState<'all' | 'weak' | 'moderate' | 'strong'>('all');
  const [expandedChapterKey, setExpandedChapterKey] = useState<string | null>(null);

  // Planner tab
  const [activeTargetId, setActiveTargetId] = useState<string>('target-isc-11');
  const [targetFormOpen, setTargetFormOpen] = useState(false);
  const [editingTarget, setEditingTarget] = useState<SyllabusTarget | null>(null);
  const [tLabel, setTLabel] = useState('');
  const [tBoard, setTBoard] = useState('ISC(SUBJECTIVE)');
  const [tDate, setTDate] = useState(isoToDdMmYyyy(new Date(Date.now() + 86400000 * 60).toISOString().slice(0, 10)));
  const [tClasses, setTClasses] = useState<string[]>(['11']);
  const [tSubjects, setTSubjects] = useState<string[]>(['Physics', 'Chemistry', 'Mathematics']);
  const [tMinScore, setTMinScore] = useState(80);
  const [tMinMins, setTMinMins] = useState(120);
  const [plannerSearch, setPlannerSearch] = useState('');
  const [plannerSubj, setPlannerSubj] = useState('All');
  const [plannerTier, setPlannerTier] = useState<'All' | 'Critical Now' | 'High Priority' | 'Build Depth' | 'Maintain'>('All');
  const [hideCompleted, setHideCompleted] = useState(false);
  const [expandedPriorityKey, setExpandedPriorityKey] = useState<string | null>(null);
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState(false);

  // Study Clock
  const [clock, setClock] = useState<ActiveClockState>(() => {
    try {
      const raw = localStorage.getItem(CLOCK_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as ActiveClockState;
    } catch {
      // ignore
    }
    return {
      running: false,
      paused: false,
      subject: 'Physics',
      classLevel: '11',
      chapter: 'Rotational Motion',
      notes: '',
      startedAt: '',
      accumulatedSec: 0,
      resumedAtMs: null,
    };
  });
  const [clockElapsedSec, setClockElapsedSec] = useState(0);

  // Vault
  const [vaultSearch, setVaultSearch] = useState('');
  const [vaultSlotFilter, setVaultSlotFilter] = useState<'all' | AttachmentSlot>('all');
  const [vaultTotalBytes, setVaultTotalBytes] = useState(0);

  // Dismissed reminder ids
  const [dismissedReminders, setDismissedReminders] = useState<string[]>([]);

  // Initial load: IndexedDB + Backend API sync
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const deletedSet = new Set(readDeletedExamIds());
      const rawLocalExams = await idbLoadAllExams();
      const staleSeedExams = rawLocalExams.filter((ex) => String(ex.id || '').startsWith('seed-exam-'));
      for (const stale of staleSeedExams) {
        await idbDeleteExam(stale.id);
        void examLedgerFetch(`/api/exam-ledger/exams/${encodeURIComponent(stale.id)}`, {
          method: 'DELETE',
        }).catch(() => {});
      }
      const localExams = rawLocalExams.filter(
        (ex) => !String(ex.id || '').startsWith('seed-exam-') && !deletedSet.has(ex.id)
      );

      const savedOptions =
        (await idbLoadMeta<CustomOptionsState>(`options_${userKey}`)) ||
        (userKey !== 'guest' ? await idbLoadMeta<CustomOptionsState>('options_guest') : null);
      const savedLogs =
        (await idbLoadMeta<StudyLogEntry[]>(`logs_${userKey}`)) ||
        (userKey !== 'guest' ? await idbLoadMeta<StudyLogEntry[]>('logs_guest') : null);
      const savedSessions =
        (await idbLoadMeta<StudySession[]>(`sessions_${userKey}`)) ||
        (userKey !== 'guest' ? await idbLoadMeta<StudySession[]>('sessions_guest') : null);
      const savedWidgets =
        (await idbLoadMeta<OverviewWidgetConfig[]>(`widgets_${userKey}`)) ||
        (userKey !== 'guest' ? await idbLoadMeta<OverviewWidgetConfig[]>('widgets_guest') : null);

      const initOptions: CustomOptionsState = savedOptions || {
        customBoards: [],
        customCentres: [],
        customSubjects: [],
        syllabusCatalog: INITIAL_SYLLABUS_CATALOG,
        customPresets: [],
        syllabusTargets: createDefaultSyllabusTargets(),
      };
      const initLogs: StudyLogEntry[] = Array.isArray(savedLogs) ? savedLogs : [];
      const cleanedSavedSessions = Array.isArray(savedSessions)
        ? savedSessions.filter((s) => !String(s.id || '').startsWith('seed-sess-'))
        : [];
      if (Array.isArray(savedSessions) && cleanedSavedSessions.length !== savedSessions.length) {
        await idbSaveMeta(`sessions_${userKey}`, cleanedSavedSessions);
      }

      if (!cancelled) {
        setExams(localExams);
        setOptions(initOptions);
        setStudyLogs(initLogs);
        setStudySessions(cleanedSavedSessions);
        if (savedWidgets && savedWidgets.length) setWidgets(savedWidgets);
        writeCachedExamLedgerRecords(localExams);
        setLoaded(true);
      }

      try {
        const [cfgRes, examsRes, metaRes, logsRes, sessRes] = await Promise.all([
          examLedgerFetch('/api/exam-ledger/config'),
          examLedgerFetch('/api/exam-ledger/exams'),
          examLedgerFetch('/api/exam-ledger/metadata'),
          examLedgerFetch('/api/exam-ledger/study-logs'),
          examLedgerFetch('/api/exam-ledger/study-sessions'),
        ]);
        if (cfgRes && cfgRes.ok) {
          const cfg = (await cfgRes.json()) as { storageMode?: 'supabase' | 'local-json' };
          if (!cancelled && cfg.storageMode) setStorageMode(cfg.storageMode);
        }
        if (examsRes && examsRes.ok) {
          const data = (await examsRes.json()) as { exams?: ExamRecord[] };
          if (!cancelled && Array.isArray(data.exams)) {
            const cleanRemote = data.exams.filter(
              (ex) => !String(ex.id || '').startsWith('seed-exam-') && !deletedSet.has(ex.id)
            );
            const remoteIds = new Set(cleanRemote.map((ex) => ex.id));
            const pendingSet = new Set(readPendingExamSyncIds());
            // Preserve pending local exams AND preserve all non-deleted local exams if remote returned empty
            // (prevents app updates or first-time Supabase migration from wiping browser data).
            const localOnlyToPreserve = localExams.filter(
              (ex) =>
                !remoteIds.has(ex.id) &&
                !deletedSet.has(ex.id) &&
                (pendingSet.has(ex.id) || cleanRemote.length === 0)
            );
            const reconciled = [...localOnlyToPreserve, ...cleanRemote];
            await idbReplaceAllExams(reconciled);
            if (!cancelled) {
              setExams(reconciled);
              writeCachedExamLedgerRecords(reconciled);
            }
            for (const ex of localOnlyToPreserve) {
              void examLedgerFetch('/api/exam-ledger/exams', {
                method: 'POST',
                body: JSON.stringify(ex),
              })
                .then((r) => {
                  if (r && r.ok) markPendingExamSyncId(ex.id, false);
                })
                .catch(() => {});
            }
          }
        }
        if (metaRes && metaRes.ok) {
          const m = (await metaRes.json()) as { metadata?: Partial<CustomOptionsState> };
          const hasRemoteMeta = Boolean(
            m.metadata &&
              m.metadata.syllabusCatalog &&
              Object.keys(m.metadata.syllabusCatalog).length > 0
          );
          if (!cancelled && hasRemoteMeta) {
            const mergedMeta: CustomOptionsState = {
              ...initOptions,
              ...m.metadata,
              customBoards:
                m.metadata?.customBoards?.length ? m.metadata.customBoards : initOptions.customBoards,
              customCentres:
                m.metadata?.customCentres?.length ? m.metadata.customCentres : initOptions.customCentres,
              customSubjects:
                m.metadata?.customSubjects?.length ? m.metadata.customSubjects : initOptions.customSubjects,
              customPresets:
                m.metadata?.customPresets?.length ? m.metadata.customPresets : initOptions.customPresets,
              syllabusTargets:
                m.metadata?.syllabusTargets?.length
                  ? m.metadata.syllabusTargets
                  : initOptions.syllabusTargets,
              syllabusCatalog:
                m.metadata?.syllabusCatalog && Object.keys(m.metadata.syllabusCatalog).length > 0
                  ? m.metadata.syllabusCatalog
                  : initOptions.syllabusCatalog,
            };
            setOptions(mergedMeta);
            await idbSaveMeta(`options_${userKey}`, mergedMeta);
          } else if (!cancelled && savedOptions) {
            // Migrate locally saved custom options into Supabase
            void examLedgerFetch('/api/exam-ledger/metadata', {
              method: 'PUT',
              body: JSON.stringify(initOptions),
            }).catch(() => {});
          }
        }
        if (logsRes && logsRes.ok) {
          const l = (await logsRes.json()) as { logs?: StudyLogEntry[] };
          const remoteLogs = Array.isArray(l.logs) ? l.logs : [];
          if (!cancelled) {
            if (remoteLogs.length === 0 && initLogs.length > 0) {
              for (const entry of initLogs) {
                void examLedgerFetch('/api/exam-ledger/study-logs', {
                  method: 'POST',
                  body: JSON.stringify(entry),
                }).catch(() => {});
              }
            } else if (remoteLogs.length > 0) {
              const logMap = new Map<string, StudyLogEntry>();
              for (const entry of [...initLogs, ...remoteLogs]) {
                const prev = logMap.get(entry.dateIso);
                if (!prev) {
                  logMap.set(entry.dateIso, entry);
                } else {
                  logMap.set(entry.dateIso, {
                    dateIso: entry.dateIso,
                    minutesStudied: Math.max(prev.minutesStudied, entry.minutesStudied),
                    sessions: Math.max(prev.sessions, entry.sessions),
                  });
                }
              }
              const mergedLogs = Array.from(logMap.values()).sort((a, b) =>
                b.dateIso.localeCompare(a.dateIso)
              );
              setStudyLogs(mergedLogs);
              await idbSaveMeta(`logs_${userKey}`, mergedLogs);
            }
          }
        }
        if (sessRes && sessRes.ok) {
          const s = (await sessRes.json()) as { sessions?: StudySession[] };
          if (!cancelled && Array.isArray(s.sessions)) {
            const cleanSessions = s.sessions.filter(
              (item) => !String(item.id || '').startsWith('seed-sess-')
            );
            if (cleanSessions.length === 0 && cleanedSavedSessions.length > 0) {
              for (const sess of cleanedSavedSessions) {
                void examLedgerFetch('/api/exam-ledger/study-sessions', {
                  method: 'POST',
                  body: JSON.stringify(sess),
                }).catch(() => {});
              }
            } else if (cleanSessions.length > 0) {
              setStudySessions(cleanSessions);
              await idbSaveMeta(`sessions_${userKey}`, cleanSessions);
            }
          }
        }
      } catch {
        // stay offline-first
      }

      const files = await idbListFiles();
      if (!cancelled) {
        setVaultTotalBytes(files.reduce((sum, f) => sum + (f.sizeBytes || 0), 0));
      }
    })();

    const onExternalLedgerUpdate = (e: Event) => {
      const detail = (e as CustomEvent<{ records?: SyncedExamLedgerItem[] }>).detail;
      if (!detail || !Array.isArray(detail.records)) return;
      const incoming = detail.records;
      setExams((prev) => {
        const prevMap = new Map(prev.map((x) => [x.id, x]));
        const nextRecords: ExamRecord[] = incoming.map((item) => {
          const existing = prevMap.get(item.id);
          return {
            ...(existing || {}),
            ...(item as Partial<ExamRecord>),
            type:
              item.type ||
              existing?.type ||
              `${item.typeBoard} ${item.typeScope || 'MODULE'}`,
            status:
              item.status ||
              existing?.status ||
              `${item.statusPhase} ${item.statusMode}`,
            qp: (item.qp as ExamRecord['qp']) ?? existing?.qp ?? null,
            as: (item.as as ExamRecord['as']) ?? existing?.as ?? null,
            cf: (item.cf as ExamRecord['cf']) ?? existing?.cf ?? null,
            ak: (item.ak as ExamRecord['ak']) ?? existing?.ak ?? null,
            notes: typeof item.notes === 'string' ? item.notes : existing?.notes || '',
          } as ExamRecord;
        });
        const sameLength = nextRecords.length === prev.length;
        const identical =
          sameLength &&
          nextRecords.every(
            (r, i) =>
              prev[i] &&
              prev[i].id === r.id &&
              prev[i].date === r.date &&
              prev[i].time === r.time &&
              prev[i].readingTime === r.readingTime &&
              prev[i].writingTime === r.writingTime &&
              prev[i].statusPhase === r.statusPhase &&
              prev[i].name === r.name &&
              prev[i].marksScored === r.marksScored
          );
        if (identical) return prev;
        void idbReplaceAllExams(nextRecords);
        return nextRecords;
      });
    };

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener(EXAM_LEDGER_UPDATED_EVENT, onExternalLedgerUpdate);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      cancelled = true;
      window.removeEventListener(EXAM_LEDGER_UPDATED_EVENT, onExternalLedgerUpdate);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [userKey]);

  // Reload clock when DB workspace states finish hydrating
  useEffect(() => {
    const onHydrated = () => {
      const dbClock = getHydratedWorkspaceState<ActiveClockState>(userKey, 'exam_tracker_clock');
      if (dbClock && typeof dbClock === 'object') {
        setClock(dbClock);
      }
    };
    window.addEventListener(WORKSPACE_STATES_HYDRATED_EVENT, onHydrated);
    return () => window.removeEventListener(WORKSPACE_STATES_HYDRATED_EVENT, onHydrated);
  }, [userKey]);

  // Persist Study Clock in localStorage + DB & tick live
  useEffect(() => {
    try {
      localStorage.setItem(CLOCK_STORAGE_KEY, JSON.stringify(clock));
    } catch {
      // ignore
    }
    saveWorkspaceStateToDb(userKey, 'exam_tracker_clock', clock, { isGuest: !isSignedIn });
    const computeElapsed = () => {
      if (!clock.running) return 0;
      if (clock.paused || !clock.resumedAtMs) return clock.accumulatedSec;
      return clock.accumulatedSec + Math.floor((Date.now() - clock.resumedAtMs) / 1000);
    };
    setClockElapsedSec(computeElapsed());
    if (!clock.running || clock.paused) return;
    const t = window.setInterval(() => setClockElapsedSec(computeElapsed()), 1000);
    return () => window.clearInterval(t);
  }, [clock, userKey, isSignedIn]);

  const persistOptions = async (next: CustomOptionsState) => {
    setOptions(next);
    await idbSaveMeta(`options_${userKey}`, next);
    try {
      await examLedgerFetch('/api/exam-ledger/metadata', {
        method: 'PUT',
        body: JSON.stringify(next),
      });
    } catch {
      // offline fallback preserved
    }
  };

  const handleSaveExam = async (record: ExamRecord) => {
    markDeletedExamId(record.id, false);
    await idbSaveExam(record);
    setExams((prev) => {
      const idx = prev.findIndex((x) => x.id === record.id);
      const next = idx >= 0 ? prev.map((x) => (x.id === record.id ? record : x)) : [record, ...prev];
      writeCachedExamLedgerRecords(next);
      return next;
    });
    setFormOpen(false);
    setEditingExam(null);
    setPrefillDate(null);
    setPrefillSubject(null);
    setPrefillChapter(null);
    markPendingExamSyncId(record.id, true);
    try {
      const res = await examLedgerFetch('/api/exam-ledger/exams', {
        method: 'POST',
        body: JSON.stringify(record),
      });
      if (res && res.ok) markPendingExamSyncId(record.id, false);
    } catch {
      // offline safe
    }
  };

  const handleDeleteExam = async (id: string) => {
    markPendingExamSyncId(id, false);
    markDeletedExamId(id, true);
    await idbDeleteExam(id);
    setExams((prev) => {
      const next = prev.filter((x) => x.id !== id);
      writeCachedExamLedgerRecords(next);
      return next;
    });
    setDeleteConfirmId(null);
    try {
      await examLedgerFetch(`/api/exam-ledger/exams/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch {
      // offline safe
    }
  };

  const handleExportLedger = async (saveToMasterDrive: boolean) => {
    setExporting(true);
    setExportNotice(null);
    try {
      const res = await exportExamLedgerToMasterAndLocal({
        format: exportFormat,
        exams,
        options,
        isSignedIn,
        saveToMasterDrive,
      });
      setExportNotice(
        res.savedToMaster
          ? `Saved ${res.fileName} to Master Folder (${res.masterPath})`
          : `Downloaded ${res.fileName}`
      );
      setTimeout(() => setExportNotice(null), 4000);
    } catch (err) {
      setExportNotice(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handlePrepareOnlineTimer = (exam: ExamRecord) => {
    armOnlineExamTimerPreset(exam, { autoStart: false });
    if (onNavigate) {
      setAppSubView('timers', 'test');
      onNavigate('timers');
    } else {
      setExportNotice(`Prepared ${exam.code} for Online Exam Timer!`);
    }
  };

  const startPunchInForChapter = (subject: string, classLevel: string, chapter: string) => {
    setClock({
      running: true,
      paused: false,
      subject,
      classLevel,
      chapter,
      notes: '',
      startedAt: new Date().toISOString(),
      accumulatedSec: 0,
      resumedAtMs: Date.now(),
    });
    setTab('clock');
  };

  const handlePunchOut = async () => {
    const totalSec = clockElapsedSec;
    const mins = Math.max(1, Math.round(totalSec / 60));
    const dateIso = new Date().toISOString().slice(0, 10);
    const session: StudySession = {
      id: `sess-${Date.now().toString(36)}`,
      subject: clock.subject,
      classLevel: clock.classLevel,
      chapter: clock.chapter,
      startedAt: clock.startedAt || new Date().toISOString(),
      endedAt: new Date().toISOString(),
      durationSeconds: totalSec,
      durationMinutes: mins,
      dateIso,
      notes: clock.notes,
    };
    const nextSessions = [session, ...studySessions];
    setStudySessions(nextSessions);
    await idbSaveMeta(`sessions_${userKey}`, nextSessions);

    const existingLog = studyLogs.find((l) => l.dateIso === dateIso);
    const updatedLog: StudyLogEntry = {
      dateIso,
      minutesStudied: (existingLog?.minutesStudied || 0) + mins,
      sessions: (existingLog?.sessions || 0) + 1,
    };
    const nextLogs = existingLog
      ? studyLogs.map((l) => (l.dateIso === dateIso ? updatedLog : l))
      : [updatedLog, ...studyLogs];
    setStudyLogs(nextLogs);
    await idbSaveMeta(`logs_${userKey}`, nextLogs);

    setClock({
      running: false,
      paused: false,
      subject: clock.subject,
      classLevel: clock.classLevel,
      chapter: clock.chapter,
      notes: '',
      startedAt: '',
      accumulatedSec: 0,
      resumedAtMs: null,
    });

    try {
      await Promise.all([
        examLedgerFetch('/api/exam-ledger/study-sessions', {
          method: 'POST',
          body: JSON.stringify(session),
        }),
        examLedgerFetch('/api/exam-ledger/study-logs', {
          method: 'POST',
          body: JSON.stringify(updatedLog),
        }),
      ]);
    } catch {
      // offline safe
    }
  };

  // --- CONTRIBUTED SYLLABUS PACKS ---
  const [contribSyllabusPacks, setContribSyllabusPacks] = useState<ContributorSyllabusPack[]>([]);

  useEffect(() => {
    let active = true;
    void fetchPublicContributorModules().then((bundle) => {
      if (active) setContribSyllabusPacks(bundle.syllabusPacks || []);
    });
    const onUpdated = (evt: Event) => {
      const detail = (evt as CustomEvent<ContributorModulesBundle>).detail;
      if (detail && Array.isArray(detail.syllabusPacks)) {
        setContribSyllabusPacks(detail.syllabusPacks);
      }
    };
    window.addEventListener(CONTRIBUTOR_MODULES_UPDATED_EVENT, onUpdated);
    return () => {
      active = false;
      window.removeEventListener(CONTRIBUTOR_MODULES_UPDATED_EVENT, onUpdated);
    };
  }, []);

  // --- EXAM FOCUS COMBO (drives which Contributor Syllabus Packs apply) ---
  const [focusComboId, setFocusComboId] = useState<string>('profile-auto');
  const profileFocusBoardKeys = useMemo(() => {
    const prof = loadLocalUserProfile(userKey);
    const aims = Array.isArray(prof.aims) && prof.aims.length > 0 ? prof.aims : [prof.primaryAim || prof.aim || ''];
    return expandAimNamesToExamBoardKeys(aims.filter(Boolean));
  }, [userKey]);
  const activeFocusBoardKeys = useMemo(() => {
    if (focusComboId === 'all') return [];
    if (focusComboId === 'profile-auto') return profileFocusBoardKeys;
    return EXAM_FOCUS_COMBO_PRESETS.find((p) => p.id === focusComboId)?.boardKeys || [];
  }, [focusComboId, profileFocusBoardKeys]);

  const effectiveSyllabusCatalog = useMemo(() => {
    const chapterPacks = contribSyllabusPacks.filter(
      (p) =>
        p.entryKind !== 'subject-list' &&
        p.entryKind !== 'chapter-concepts' &&
        packMatchesExamFocus(p.boardOrExam, activeFocusBoardKeys)
    );
    if (chapterPacks.length === 0) return options.syllabusCatalog;
    const merged: Record<string, string[]> = { ...options.syllabusCatalog };
    const replacedKeys = new Set<string>();

    // Pass 1: apply newest replace packs (including edits to pre-made Class 11/12/other syllabi)
    for (const pack of chapterPacks) {
      if (pack.mode === 'append') continue;
      if (!pack.subject || !pack.chapters?.length) continue;
      const key = `${pack.subject}::${pack.classLevel}`;
      if (replacedKeys.has(key)) continue;
      const seen = new Set<string>();
      const cleanChapters = pack.chapters
        .map((ch) => ch.trim())
        .filter((clean) => {
          if (!clean) return false;
          const low = clean.toLowerCase();
          if (seen.has(low)) return false;
          seen.add(low);
          return true;
        });
      replacedKeys.add(key);
      merged[key] = cleanChapters;
    }

    // Pass 2: apply additive append packs on top
    for (const pack of chapterPacks) {
      if (pack.mode !== 'append' || !pack.subject) continue;
      const key = `${pack.subject}::${pack.classLevel}`;
      const existing = Array.isArray(merged[key]) ? merged[key] : [];
      const seen = new Set(existing.map((c) => c.trim().toLowerCase()));
      const additions = pack.chapters
        .map((ch) => ch.trim())
        .filter((clean) => {
          if (!clean || seen.has(clean.toLowerCase())) return false;
          seen.add(clean.toLowerCase());
          return true;
        });
      if (additions.length > 0 || !merged[key]) {
        merged[key] = [...existing, ...additions];
      }
    }

    return merged;
  }, [options.syllabusCatalog, contribSyllabusPacks, activeFocusBoardKeys]);

  const effectiveOptions = useMemo<CustomOptionsState>(
    () => ({ ...options, syllabusCatalog: effectiveSyllabusCatalog }),
    [options, effectiveSyllabusCatalog]
  );

  // --- COMPUTED METRICS & ANALYTICS ---
  const activeTarget: SyllabusTarget | null = useMemo(() => {
    if (activeTargetId === '__all__') return null;
    return options.syllabusTargets.find((t) => t.id === activeTargetId) || options.syllabusTargets[0] || null;
  }, [options.syllabusTargets, activeTargetId]);

  const priorityList = useMemo(
    () =>
      computePriorityHierarchy({
        exams,
        sessions: studySessions,
        catalog: effectiveSyllabusCatalog,
        activeTarget,
        chapterWeightages: options.chapterWeightages,
      }),
    [exams, studySessions, effectiveSyllabusCatalog, activeTarget, options.chapterWeightages]
  );

  const upcomingExams = useMemo(
    () =>
      exams
        .filter((e) => e.statusPhase === 'UPCOMING')
        .sort((a, b) => parseExamDateTimeMs(a.date, a.time) - parseExamDateTimeMs(b.date, b.time)),
    [exams]
  );

  const gradedExams = useMemo(
    () =>
      exams
        .filter((e) => e.statusPhase === 'DONE' && e.fullMarks && e.marksScored !== null)
        .sort((a, b) => parseExamDateTimeMs(a.date, a.time) - parseExamDateTimeMs(b.date, b.time)),
    [exams]
  );

  const avgScorePct = useMemo(() => {
    if (!gradedExams.length) return 0;
    const sum = gradedExams.reduce((s, e) => s + ((e.marksScored || 0) / (e.fullMarks || 1)) * 100, 0);
    return sum / gradedExams.length;
  }, [gradedExams]);

  const weakChapters = useMemo(
    () => priorityList.filter((c) => c.avgScore !== null && c.avgScore < 70),
    [priorityList]
  );

  const streakStats = useMemo(() => {
    const activeDates = new Set(studyLogs.filter((l) => l.minutesStudied > 0).map((l) => l.dateIso));
    let current = 0;
    const today = new Date();
    for (let i = 0; i < 90; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      if (activeDates.has(iso)) current++;
      else if (i > 0) break;
    }
    const mins30 = studyLogs
      .filter((l) => {
        const diff = (Date.now() - new Date(`${l.dateIso}T00:00:00`).getTime()) / 86400000;
        return diff >= 0 && diff <= 30;
      })
      .reduce((s, l) => s + l.minutesStudied, 0);
    return { current, best: Math.max(current, 7), mins30 };
  }, [studyLogs]);

  const allAttachments = useMemo(() => {
    const out: {
      exam: ExamRecord;
      slot: AttachmentSlot;
      ref: FileAttachmentRef;
    }[] = [];
    for (const ex of exams) {
      (['qp', 'as', 'cf', 'ak'] as AttachmentSlot[]).forEach((slot) => {
        const ref = ex[slot];
        if (ref) out.push({ exam: ex, slot, ref });
      });
    }
    return out.sort(
      (a, b) => new Date(b.ref.uploadedAt || 0).getTime() - new Date(a.ref.uploadedAt || 0).getTime()
    );
  }, [exams]);

  const dueReminders = useMemo(() => {
    const now = Date.now();
    return upcomingExams.filter((ex) => {
      if (!ex.reminderMinutesBefore || dismissedReminders.includes(ex.id)) return false;
      const startMs = parseExamDateTimeMs(ex.date, ex.time);
      if (!Number.isFinite(startMs)) return false;
      const diffMin = (startMs - now) / 60000;
      return diffMin >= -15 && diffMin <= ex.reminderMinutesBefore;
    });
  }, [upcomingExams, dismissedReminders]);

  const allSubjectsList = useMemo(
    () =>
      Array.from(
        new Set([
          ...BUILTIN_SUBJECTS,
          ...(options.customSubjects || []),
          ...contribSyllabusPacks
            .filter((p) => p.entryKind !== 'subject-list' && p.entryKind !== 'chapter-concepts')
            .map((p) => p.subject)
            .filter(Boolean),
          ...contribSyllabusPacks
            .filter((p) => p.entryKind === 'subject-list')
            .flatMap((p) => p.subjectsList || [])
            .filter(Boolean),
        ])
      ),
    [options.customSubjects, contribSyllabusPacks]
  );

  // Subject analytics
  const subjectStats = useMemo(() => {
    return allSubjectsList
      .map((subj) => {
        const sGraded = gradedExams.filter((e) => e.subject.includes(subj));
        const pcts = sGraded.map((e) => ((e.marksScored || 0) / (e.fullMarks || 1)) * 100);
        const avg = pcts.length ? pcts.reduce((a, b) => a + b, 0) / pcts.length : null;
        const best = pcts.length ? Math.max(...pcts) : null;
        const low = pcts.length ? Math.min(...pcts) : null;
        const trend = pcts.length >= 2 ? pcts[pcts.length - 1] - pcts[pcts.length - 2] : 0;
        const weakCount = priorityList.filter(
          (p) => p.subject === subj && p.avgScore !== null && p.avgScore < 70
        ).length;
        const studyMins = studySessions
          .filter((s) => s.subject === subj)
          .reduce((sum, s) => sum + s.durationMinutes, 0);
        return { subj, count: sGraded.length, avg, best, low, trend, weakCount, studyMins, sGraded };
      })
      .filter((row) => row.count > 0 || row.studyMins > 0);
  }, [allSubjectsList, gradedExams, priorityList, studySessions]);

  const performanceChartData = useMemo(
    () =>
      gradedExams.map((e) => ({
        name: e.date.slice(0, 5),
        exam: e.name,
        pct: Number((((e.marksScored || 0) / (e.fullMarks || 1)) * 100).toFixed(1)),
      })),
    [gradedExams]
  );

  const todayStats = useMemo(() => {
    const iso = new Date().toISOString().slice(0, 10);
    const todaySessions = studySessions.filter((s) => s.dateIso === iso);
    const mins = todaySessions.reduce((sum, s) => sum + s.durationMinutes, 0);
    return { count: todaySessions.length, mins };
  }, [studySessions]);

  if (!loaded) {
    return (
      <div className="p-8 text-center text-xs text-slate-500 font-mono">
        Loading ExamLedger Vault...
      </div>
    );
  }

  const toggleWidgetVisible = async (id: OverviewWidgetConfig['id']) => {
    const next = widgets.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w));
    setWidgets(next);
    await idbSaveMeta(`widgets_${userKey}`, next);
  };

  const moveWidget = async (idx: number, dir: -1 | 1) => {
    if (idx + dir < 0 || idx + dir >= widgets.length) return;
    const next = [...widgets];
    [next[idx], next[idx + dir]] = [next[idx + dir], next[idx]];
    setWidgets(next);
    await idbSaveMeta(`widgets_${userKey}`, next);
  };

  const openNewExamModal = (opts?: { date?: string; subject?: string; chapter?: string }) => {
    setEditingExam(null);
    setPrefillDate(opts?.date ?? null);
    setPrefillSubject(opts?.subject ?? null);
    setPrefillChapter(opts?.chapter ?? null);
    setFormOpen(true);
  };

  return (
    <div className="min-h-full flex flex-col bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
      {/* Sticky Top Header */}
      <header className="min-h-14 px-4 sm:px-6 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <div className="text-sm font-semibold tracking-tight">
            <span className="text-slate-900 dark:text-white">ExamLedger</span>
            <span className="mx-2 text-slate-400">/</span>
            <span className="text-blue-600 dark:text-blue-400">{TAB_META[activeTab].label}</span>
          </div>
          <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-500">
            <Database className="w-3.5 h-3.5 text-emerald-600" />
            {storageMode === 'supabase' ? 'Supabase Sync + Offline Vault' : 'Offline Vault (Supabase-Ready)'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Active clock mini-bar if running */}
          {clock.running && (
            <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-xs">
              <button
                type="button"
                onClick={() => setTab('clock')}
                className="font-mono font-semibold text-blue-700 dark:text-blue-300 tabular-nums"
              >
                {formatHms(clockElapsedSec)}
              </button>
              <span className="hidden sm:inline text-[11px] text-slate-600 dark:text-slate-300 truncate max-w-[140px]">
                {clock.subject} · {clock.chapter}
              </span>
              <button
                type="button"
                onClick={() => void handlePunchOut()}
                className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700"
              >
                Out
              </button>
            </div>
          )}

          {/* Export / Master Folder Backup Strip (.txt / .xml / .json / .csv) */}
          <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-0.5">
            <select
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as ExamExportFormat)}
              aria-label="Export ledger format"
              className="px-2 py-1 bg-transparent text-xs font-mono font-medium outline-none"
            >
              <option value="json">.JSON</option>
              <option value="csv">.CSV</option>
              <option value="xml">.XML</option>
              <option value="txt">.TXT</option>
            </select>
            {isSignedIn && (
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleExportLedger(true)}
                className="px-2.5 py-1 rounded-md text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-white dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap"
                title="Save formatted Exam Ledger to your user folder in ASAN-Master-Folder"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Save to Drive</span>
              </button>
            )}
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportLedger(false)}
              className="px-2 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap"
              title="Download formatted Exam Ledger locally"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSyllabusManagerOpen(true)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
            Syllabi &amp; Modules
          </button>

          <button
            type="button"
            onClick={() => setSearchModalOpen(true)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Search className="w-3.5 h-3.5 text-blue-600" />
            Search / Decode Code
          </button>

          <button
            type="button"
            onClick={() => openNewExamModal()}
            className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Exam
          </button>
        </div>
      </header>

      {/* Mobile / In-view quick sub-tab strip for rapid touch switching */}
      <div className="px-4 sm:px-6 py-2 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto">
        {(Object.keys(TAB_META) as ExamLedgerTab[]).map((id) => {
          const Icon = TAB_META[id].icon;
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {TAB_META[id].label}
            </button>
          );
        })}
        {exportNotice && (
          <span className="ml-auto text-xs font-medium text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 shrink-0">
            <Check className="w-3.5 h-3.5" />
            {exportNotice}
          </span>
        )}
      </div>

      {/* Main Content Viewport */}
      <div className="max-w-[1280px] mx-auto w-full flex-1 p-4 sm:p-6 space-y-5">
        {/* ======================== SCREEN 1: OVERVIEW ======================== */}
        {activeTab === 'overview' && (
          <>
            {/* 1. Top 4-Column KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500">Upcoming Exams</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {upcomingExams.length}
                </div>
                <div className="mt-1 text-xs font-mono text-amber-600 dark:text-amber-400">
                  {upcomingExams[0]
                    ? `Next: ${Math.max(0, daysUntilExam(upcomingExams[0].date))}d · ${upcomingExams[0].code}`
                    : 'No pending exams'}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500">Average Score</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {avgScorePct.toFixed(1)}%
                </div>
                <div className="mt-1 text-xs font-mono text-slate-500">
                  Across {gradedExams.length} graded exams
                </div>
              </div>
              <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500">Weak Topics</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
                  {weakChapters.length}
                </div>
                <div className="mt-1 text-xs text-slate-500">Chapters averaging &lt; 70%</div>
              </div>
              <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500 flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-amber-500" /> Study Streak
                </div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {streakStats.current}d
                </div>
                <div className="mt-1 text-xs font-mono text-slate-500">
                  Best: {streakStats.best}d · 30d: {Math.round(streakStats.mins30 / 60)}h
                </div>
              </div>
            </div>

            {/* 2. Workspace Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Clock className="w-3.5 h-3.5" />
                <span>
                  Showing {widgets.filter((w) => w.visible).length} of {widgets.length} dashboard widgets
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCustomizeWidgetsOpen((o) => !o)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium inline-flex items-center gap-1.5"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Customize Widgets
              </button>
            </div>

            {customizeWidgetsOpen && (
              <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Reorder or Toggle Overview Widgets
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      setWidgets(DEFAULT_OVERVIEW_WIDGETS);
                      await idbSaveMeta(`widgets_${userKey}`, DEFAULT_OVERVIEW_WIDGETS);
                    }}
                    className="text-xs text-blue-600 hover:underline"
                  >
                    Reset Layout
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {widgets.map((w, idx) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs"
                    >
                      <span className="truncate font-medium">{w.label}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void moveWidget(idx, -1)}
                          className="px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Up
                        </button>
                        <button
                          type="button"
                          onClick={() => void moveWidget(idx, 1)}
                          className="px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Dn
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleWidgetVisible(w.id)}
                          className={`px-2 py-0.5 rounded font-medium ${
                            w.visible
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {w.visible ? 'Visible' : 'Hidden'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 3. Mobile (<md) 2-Column Thumbnail Cards + Desktop (md+) 2-Column Customizable Widget Grid */}
            {(() => {
              const visibleWidgets = widgets.filter((w) => w.visible);
              const renderOverviewWidget = (w: OverviewWidgetConfig) => {
                if (w.id === 'priority') {
                    const top5 = priorityList.filter((c) => !c.isCompleted).slice(0, 5);
                    const doneCount = priorityList.filter((c) => c.isCompleted).length;
                    const pct = priorityList.length
                      ? Math.round((doneCount / priorityList.length) * 100)
                      : 0;
                    return (
                      <div
                        key={w.id}
                        className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold">Chapter Priority Hierarchy</h3>
                          <button
                            type="button"
                            onClick={() => setTab('planner')}
                            className="text-xs font-medium text-blue-600 hover:underline"
                          >
                            Full Plan
                          </button>
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs font-mono text-slate-500">
                            <span>{activeTarget?.label || 'All Syllabus'}</span>
                            <span>
                              {doneCount}/{priorityList.length} done · {pct}%
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div className="h-full bg-blue-600" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                          {top5.map((item, i) => (
                            <div key={item.key} className="py-2 flex items-center justify-between gap-2 text-xs">
                              <div className="min-w-0">
                                <div className="font-medium truncate">
                                  <span className="font-mono text-slate-400 mr-1.5">#{i + 1}</span>
                                  {item.chapter}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {item.subject} · Cl {item.classLevel} · {item.driverReason}
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span
                                  className={`font-mono font-semibold ${
                                    item.priorityScore >= 68
                                      ? 'text-rose-600'
                                      : item.priorityScore >= 48
                                        ? 'text-amber-600'
                                        : 'text-emerald-600'
                                  }`}
                                >
                                  {item.priorityScore}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    startPunchInForChapter(item.subject, item.classLevel, item.chapter)
                                  }
                                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-[11px] font-medium"
                                >
                                  Punch In
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  }

                  if (w.id === 'upcoming') {
                    return (
                      <div
                        key={w.id}
                        className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold">Upcoming Exam Countdowns</h3>
                          <button
                            type="button"
                            onClick={() => setTab('calendar')}
                            className="text-xs font-medium text-blue-600 hover:underline"
                          >
                            Calendar
                          </button>
                        </div>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                          {upcomingExams.slice(0, 4).map((ex) => {
                            const dLeft = daysUntilExam(ex.date);
                            return (
                              <div key={ex.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                                <div className="min-w-0">
                                  <div className="font-medium truncate">{ex.name}</div>
                                  <div className="text-[11px] font-mono text-slate-500">
                                    {ex.code} · {ex.date} {ex.time} · {ex.readingTime}+{ex.writingTime}m
                                    {ex.reminderMinutesBefore ? ' · Reminder On' : ''}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span className="font-mono font-semibold text-amber-600 tabular-nums">
                                    {dLeft <= 0 ? 'Today' : `${dLeft}d`}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handlePrepareOnlineTimer(ex)}
                                    className="px-2 py-1 rounded border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 text-[11px] font-medium inline-flex items-center gap-1"
                                  >
                                    <Timer className="w-3 h-3" /> Arm Timer
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                          {upcomingExams.length === 0 && (
                            <div className="py-6 text-center text-xs text-slate-500">
                              No upcoming exams scheduled.
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }

                  if (w.id === 'performance') {
                    return (
                      <div
                        key={w.id}
                        className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold">Performance Over Time</h3>
                          <button
                            type="button"
                            onClick={() => setTab('analytics')}
                            className="text-xs font-medium text-blue-600 hover:underline"
                          >
                            Analytics
                          </button>
                        </div>
                        <div className="h-48">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={performanceChartData}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
                              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                              <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                              <Tooltip
                                contentStyle={{
                                  backgroundColor: '#0f172a',
                                  border: '1px solid #1e293b',
                                  borderRadius: 8,
                                  fontSize: 12,
                                  color: '#f8fafc',
                                }}
                              />
                              <Area
                                type="monotone"
                                dataKey="pct"
                                stroke="#2563EB"
                                fill="#2563EB33"
                                strokeWidth={2}
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    );
                  }

                  if (w.id === 'weak-topics') {
                    const topWeak = [...priorityList]
                      .filter((c) => c.avgScore !== null)
                      .sort((a, b) => (a.avgScore || 100) - (b.avgScore || 100))
                      .slice(0, 5);
                    return (
                      <div
                        key={w.id}
                        className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold">Weak Topics Radar</h3>
                          <button
                            type="button"
                            onClick={() => {
                              setAnalyticsTab('chapter');
                              setTab('analytics');
                            }}
                            className="text-xs font-medium text-blue-600 hover:underline"
                          >
                            All Topics
                          </button>
                        </div>
                        <div className="space-y-2.5">
                          {topWeak.map((item) => (
                            <div key={item.key} className="space-y-1 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-medium truncate">
                                  {item.chapter} · <span className="text-slate-500">{item.subject}</span>
                                </span>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span className="font-mono text-slate-500">{item.testsTaken}t</span>
                                  <span
                                    className={`font-mono font-semibold ${
                                      (item.avgScore || 0) < 70 ? 'text-rose-600' : 'text-amber-600'
                                    }`}
                                  >
                                    {(item.avgScore || 0).toFixed(0)}%
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openNewExamModal({
                                        subject: item.subject,
                                        chapter: item.chapter,
                                      })
                                    }
                                    className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-[11px]"
                                  >
                                    Schedule Drill
                                  </button>
                                </div>
                              </div>
                              <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className={(item.avgScore || 0) < 70 ? 'h-full bg-rose-600' : 'h-full bg-amber-500'}
                                  style={{ width: `${Math.min(100, item.avgScore || 0)}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  }

                  if (w.id === 'streaks') {
                    // 84-day grid (12 weeks x 7 days)
                    const logMap = new Map(studyLogs.map((l) => [l.dateIso, l.minutesStudied]));
                    const days84 = Array.from({ length: 84 }, (_, idx) => {
                      const d = new Date();
                      d.setDate(d.getDate() - (83 - idx));
                      const iso = d.toISOString().slice(0, 10);
                      return { iso, mins: logMap.get(iso) || 0 };
                    });
                    return (
                      <div
                        key={w.id}
                        className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold">Study Streaks & 12-Week Consistency</h3>
                          <span className="font-mono text-xs text-slate-500">
                            {streakStats.current}d streak · {streakStats.mins30}m (30d)
                          </span>
                        </div>
                        <div className="grid grid-cols-12 gap-1">
                          {days84.map((d) => (
                            <div
                              key={d.iso}
                              title={`${d.iso}: ${d.mins} mins`}
                              className={`aspect-square rounded-[3px] ${
                                d.mins === 0
                                  ? 'bg-slate-100 dark:bg-slate-800'
                                  : d.mins < 45
                                    ? 'bg-emerald-300 dark:bg-emerald-900'
                                    : d.mins < 90
                                      ? 'bg-emerald-500'
                                      : 'bg-emerald-700'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                          <span className="text-slate-500">
                            {clock.running ? `Clocked in: ${clock.chapter}` : 'Ready to log focus session'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              clock.running
                                ? setTab('clock')
                                : startPunchInForChapter('Physics', '11', 'Rotational Motion')
                            }
                            className="px-3 py-1 rounded-md bg-blue-600 text-white font-medium"
                          >
                            {clock.running ? 'View Clock' : 'Quick Punch In'}
                          </button>
                        </div>
                      </div>
                    );
                  }

                  if (w.id === 'pending-papers') {
                    const pending = exams.filter(
                      (e) =>
                        (e.statusPhase === 'DONE' && e.marksScored === null) ||
                        !e.qp ||
                        !e.as ||
                        !e.cf ||
                        !e.ak
                    );
                    return (
                      <div
                        key={w.id}
                        className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold">Pending Marks & Papers</h3>
                          <span className="font-mono text-xs text-slate-500">{pending.length} pending</span>
                        </div>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                          {pending.slice(0, 4).map((ex) => {
                            const missing = (['qp', 'as', 'cf', 'ak'] as AttachmentSlot[])
                              .filter((s) => !ex[s])
                              .map((s) => SLOT_META[s].short);
                            return (
                              <div key={ex.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                                <div className="min-w-0">
                                  <div className="font-medium truncate">{ex.name}</div>
                                  <div className="text-[11px] font-mono text-slate-500">
                                    {ex.marksScored === null && ex.statusPhase === 'DONE' ? 'Marks missing · ' : ''}
                                    Missing: {missing.join(', ') || 'None'}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingExam(ex);
                                    setFormOpen(true);
                                  }}
                                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:border-blue-500 font-medium shrink-0"
                                >
                                  Update
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  }

                  // vault-recent
                  return (
                    <div
                      key={w.id}
                      className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold">Offline Study Vault</h3>
                        <button
                          type="button"
                          onClick={() => setTab('vault')}
                          className="text-xs font-medium text-blue-600 hover:underline"
                        >
                          Open Vault
                        </button>
                      </div>
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {allAttachments.slice(0, 6).map((item) => (
                          <div
                            key={`${item.exam.id}-${item.slot}`}
                            className="py-2 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-mono font-medium truncate">{item.ref.fileName}</div>
                              <div className="text-[11px] text-slate-500">
                                {SLOT_META[item.slot].short} · {item.exam.code} · {formatBytes(item.ref.sizeBytes)}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => void shareMaterialFile(item.ref, item.exam.name)}
                                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                                title="Share"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setViewerState({
                                    ref: item.ref,
                                    examTitle: item.exam.name,
                                    slotLabel: SLOT_META[item.slot].label,
                                  })
                                }
                                className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 font-medium"
                              >
                                Open
                              </button>
                            </div>
                          </div>
                        ))}
                        {allAttachments.length === 0 && (
                          <div className="py-6 text-center text-xs text-slate-500">
                            No papers attached yet. Upload or scan QP/AS/CF/AK on any exam.
                          </div>
                        )}
                      </div>
                    </div>
                  );
              };

              const activeMobileWidget = visibleWidgets.find((w) => w.id === mobileOverviewWidgetId) || null;
              const widgetThumbInfo: Record<
                OverviewWidgetConfig['id'],
                { icon: React.ReactNode; metric: string; sub: string }
              > = {
                priority: {
                  icon: <Target className="w-4 h-4" />,
                  metric: `${priorityList.filter((c) => !c.isCompleted).length} pending chapters`,
                  sub: activeTarget?.label || 'Priority queue',
                },
                upcoming: {
                  icon: <Timer className="w-4 h-4" />,
                  metric: `${upcomingExams.length} scheduled`,
                  sub: upcomingExams[0] ? `Next: ${upcomingExams[0].date}` : 'Calendar',
                },
                performance: {
                  icon: <BarChart3 className="w-4 h-4" />,
                  metric: `${avgScorePct.toFixed(1)}% avg`,
                  sub: `${gradedExams.length} graded papers`,
                },
                'weak-topics': {
                  icon: <SlidersHorizontal className="w-4 h-4" />,
                  metric: `${weakChapters.length} below 70%`,
                  sub: 'Schedule quick drills',
                },
                streaks: {
                  icon: <Flame className="w-4 h-4" />,
                  metric: `${streakStats.current}d streak`,
                  sub: `${streakStats.mins30}m (30d)`,
                },
                'pending-papers': {
                  icon: <FileStack className="w-4 h-4" />,
                  metric: `${exams.filter((e) => (e.statusPhase === 'DONE' && e.marksScored === null) || !e.qp).length} incomplete`,
                  sub: 'Missing QP/AS/Marks',
                },
                'vault-recent': {
                  icon: <FolderOpen className="w-4 h-4" />,
                  metric: `${allAttachments.length} cached files`,
                  sub: formatBytes(vaultTotalBytes),
                },
              };

              return (
                <>
                  <div className="grid grid-cols-2 gap-2.5 md:hidden">
                    {visibleWidgets.map((w) => {
                      const info = widgetThumbInfo[w.id];
                      return (
                        <MobileThumbCard
                          key={w.id}
                          title={w.label}
                          metric={info?.metric}
                          subtitle={info?.sub}
                          icon={info?.icon}
                          onClick={() => setMobileOverviewWidgetId(w.id)}
                        />
                      );
                    })}
                  </div>

                  <CenteredMobileModal
                    open={Boolean(activeMobileWidget)}
                    title={activeMobileWidget?.label || 'Overview Detail'}
                    onClose={() => setMobileOverviewWidgetId(null)}
                  >
                    {activeMobileWidget ? renderOverviewWidget(activeMobileWidget) : null}
                  </CenteredMobileModal>

                  <div className="hidden md:grid md:grid-cols-1 xl:grid-cols-2 gap-4">
                    {visibleWidgets.map((w) => renderOverviewWidget(w))}
                  </div>
                </>
              );
            })()}
          </>
        )}

        {/* ======================== SCREEN 2: EXAM RECORDS ======================== */}
        {activeTab === 'records' && (
          <div className="space-y-4">
            {/* Toolbar */}
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
                <div className="relative flex-1 min-w-[180px] max-w-xs">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    value={recordSearch}
                    onChange={(e) => setRecordSearch(e.target.value)}
                    placeholder="Search name, code, chapter, centre..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                  />
                </div>
                <select
                  value={recordSubjFilter}
                  onChange={(e) => setRecordSubjFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value="All">All Subjects</option>
                  {allSubjectsList.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 p-0.5">
                {(['ALL', 'UPCOMING', 'DONE', 'MISSED'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setRecordStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
                      recordStatusFilter === st
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {st === 'ALL' ? 'All' : st}
                  </button>
                ))}
              </div>
            </div>

            {/* High-Density Table */}
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-3 px-4 font-semibold">Exam & Code</th>
                    <th className="py-3 px-3 font-semibold">Schedule & Timing</th>
                    <th className="py-3 px-3 font-semibold">Status & Centre</th>
                    <th className="py-3 px-3 font-semibold text-right">Score / Days Left</th>
                    <th className="py-3 px-3 font-semibold">Papers (Offline)</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {exams
                    .filter((ex) => {
                      if (recordStatusFilter !== 'ALL' && ex.statusPhase !== recordStatusFilter) return false;
                      if (recordSubjFilter !== 'All' && !ex.subject.includes(recordSubjFilter)) return false;
                      if (recordSearch.trim()) {
                        const q = recordSearch.toLowerCase();
                        const hit =
                          ex.name.toLowerCase().includes(q) ||
                          ex.code.toLowerCase().includes(q) ||
                          ex.centre.toLowerCase().includes(q) ||
                          ex.syllabus.some((s) => s.toLowerCase().includes(q));
                        if (!hit) return false;
                      }
                      return true;
                    })
                    .map((ex) => {
                      const decoded = decodeExamCode(ex.code);
                      const attachedCount = (['qp', 'as', 'cf', 'ak'] as AttachmentSlot[]).filter(
                        (s) => Boolean(ex[s])
                      ).length;
                      const pct =
                        ex.fullMarks && ex.marksScored !== null
                          ? (ex.marksScored / ex.fullMarks) * 100
                          : null;
                      const dLeft = daysUntilExam(ex.date);
                      return (
                        <React.Fragment key={ex.id}>
                          <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="py-3 px-4 align-top">
                              <div className="font-semibold text-slate-900 dark:text-slate-100">{ex.name}</div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedCodeId((prev) => (prev === ex.id ? null : ex.id))
                                  }
                                  className="font-mono text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                                >
                                  <Info className="w-3 h-3" />
                                  {ex.code}
                                </button>
                                <span className="text-slate-500">
                                  Cl {ex.class.join(', ')} · {ex.subject.join(', ')} · {ex.typeScope}
                                </span>
                              </div>
                              {ex.syllabus.length > 0 && (
                                <div className="mt-1 text-[11px] text-slate-500 truncate max-w-md">
                                  {ex.syllabus.slice(0, 3).join(' · ')}
                                  {ex.syllabus.length > 3 ? ` +${ex.syllabus.length - 3}` : ''}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3 align-top font-mono whitespace-nowrap">
                              <div>{ex.date}</div>
                              <div className="text-[11px] text-slate-500">
                                {ex.time} · {ex.readingTime}m + {ex.writingTime}m
                              </div>
                            </td>
                            <td className="py-3 px-3 align-top">
                              <div
                                className={`font-medium ${
                                  ex.statusPhase === 'DONE'
                                    ? 'text-emerald-600'
                                    : ex.statusPhase === 'MISSED'
                                      ? 'text-rose-600'
                                      : 'text-amber-600'
                                }`}
                              >
                                {ex.statusPhase} · {ex.statusMode}
                              </div>
                              <div className="text-[11px] text-slate-500">{ex.centre}</div>
                            </td>
                            <td className="py-3 px-3 align-top text-right font-mono tabular-nums whitespace-nowrap">
                              {ex.statusPhase === 'UPCOMING' ? (
                                <span className="text-amber-600 font-semibold">
                                  {dLeft <= 0 ? 'Today' : `${dLeft} days left`}
                                </span>
                              ) : pct !== null ? (
                                <div>
                                  <div
                                    className={`font-semibold ${
                                      pct >= 80
                                        ? 'text-emerald-600'
                                        : pct >= 65
                                          ? 'text-amber-600'
                                          : 'text-rose-600'
                                    }`}
                                  >
                                    {pct.toFixed(1)}%
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {ex.marksScored} / {ex.fullMarks}
                                  </div>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingExam(ex);
                                    setFormOpen(true);
                                  }}
                                  className="text-blue-600 hover:underline"
                                >
                                  + Add Marks
                                </button>
                              )}
                            </td>
                            <td className="py-3 px-3 align-top whitespace-nowrap">
                              <div className="flex items-center gap-1">
                                {(['qp', 'as', 'cf', 'ak'] as AttachmentSlot[]).map((slot) => {
                                  const ref = ex[slot];
                                  return (
                                    <button
                                      key={slot}
                                      type="button"
                                      onClick={() => {
                                        if (ref) {
                                          setViewerState({
                                            ref,
                                            examTitle: ex.name,
                                            slotLabel: SLOT_META[slot].label,
                                          });
                                        } else {
                                          setEditingExam(ex);
                                          setFormOpen(true);
                                        }
                                      }}
                                      className={`px-1.5 py-0.5 rounded font-mono text-[11px] font-semibold ${
                                        ref
                                          ? 'bg-blue-600 text-white'
                                          : 'border border-dashed border-slate-300 dark:border-slate-700 text-slate-400 hover:text-blue-600'
                                      }`}
                                    >
                                      {SLOT_META[slot].short}
                                    </button>
                                  );
                                })}
                                {attachedCount >= 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setShareDrawerExamId((prev) => (prev === ex.id ? null : ex.id))
                                    }
                                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-emerald-600"
                                    title="Share Papers Separately"
                                  >
                                    <Share2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const msg = formatExamTeacherMessage(ex, options);
                                    navigator.clipboard?.writeText(msg).catch(() => {});
                                    setShareMsg(`Copied teacher message for "${ex.name}"!`);
                                    setTimeout(() => setShareMsg(null), 3500);
                                  }}
                                  className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs inline-flex items-center gap-1 whitespace-nowrap shadow-2xs"
                                  title="Copy scheduled exam message for teachers"
                                >
                                  <Share2 className="w-3.5 h-3.5" /> Teacher Msg
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePrepareOnlineTimer(ex)}
                                  className="p-1.5 rounded hover:bg-blue-50 dark:hover:bg-blue-950/40 text-blue-600"
                                  title="Prepare Online Exam Timer"
                                >
                                  <Timer className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingExam(ex);
                                    setFormOpen(true);
                                  }}
                                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                                  title="Edit Exam"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                {deleteConfirmId === ex.id ? (
                                  <span className="inline-flex items-center gap-1 text-[11px]">
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteExam(ex.id)}
                                      className="px-2 py-0.5 rounded bg-rose-600 text-white font-medium"
                                    >
                                      Delete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeleteConfirmId(null)}
                                      className="px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700"
                                    >
                                      Cancel
                                    </button>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setDeleteConfirmId(ex.id)}
                                    className="p-1.5 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                    title="Delete Exam"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                          {expandedCodeId === ex.id && (
                            <tr className="bg-slate-50/70 dark:bg-slate-950/60">
                              <td colSpan={6} className="px-4 py-3 text-xs">
                                <div className="flex flex-wrap gap-x-6 gap-y-1 text-slate-600 dark:text-slate-300">
                                  <span>
                                    <strong>Board:</strong> {decoded.board}
                                  </span>
                                  <span>
                                    <strong>Scope:</strong> {decoded.scope}
                                  </span>
                                  <span>
                                    <strong>Classes:</strong> {decoded.classes}
                                  </span>
                                  <span>
                                    <strong>Subjects:</strong> {ex.subject.join(', ')}
                                  </span>
                                  <span>
                                    <strong>Date:</strong> {decoded.dateFormatted}
                                  </span>
                                  <span>
                                    <strong>Mode:</strong> {decoded.mode}
                                  </span>
                                </div>
                                {ex.notes && (
                                  <div className="mt-1.5 text-[11px] text-slate-500">
                                    <strong>Notes:</strong> {ex.notes}
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                          {shareDrawerExamId === ex.id && (
                            <tr className="bg-emerald-50/40 dark:bg-emerald-950/20">
                              <td colSpan={6} className="px-4 py-2.5 text-xs">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                                    Share Papers Separately · {ex.code}:
                                  </span>
                                  {(['qp', 'as', 'cf', 'ak'] as AttachmentSlot[]).map((slot) => {
                                    const ref = ex[slot];
                                    if (!ref) return null;
                                    return (
                                      <button
                                        key={slot}
                                        type="button"
                                        onClick={async () => {
                                          await shareMaterialFile(ref, ex.name);
                                          setShareMsg(`Shared ${ref.fileName}`);
                                          setTimeout(() => setShareMsg(null), 2500);
                                        }}
                                        className="px-2.5 py-1 rounded border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 font-medium hover:border-emerald-500"
                                      >
                                        Share {SLOT_META[slot].label}
                                      </button>
                                    );
                                  })}
                                  {shareMsg && <span className="text-emerald-600 font-medium">{shareMsg}</span>}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ======================== SCREEN 3: CALENDAR ======================== */}
        {activeTab === 'calendar' && (() => {
          const year = calMonth.getFullYear();
          const month = calMonth.getMonth();
          const firstDay = new Date(year, month, 1).getDay();
          const daysInMonth = new Date(year, month + 1, 0).getDate();
          const monthLabel = calMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' });
          const cells = Array.from({ length: firstDay + daysInMonth }, (_, i) =>
            i < firstDay ? null : i - firstDay + 1
          );
          const examsByIso = new Map<string, ExamRecord[]>();
          for (const ex of exams) {
            const iso = ddMmYyyyToIso(ex.date);
            if (!iso) continue;
            const list = examsByIso.get(iso) || [];
            list.push(ex);
            examsByIso.set(iso, list);
          }
          const selectedExams = examsByIso.get(calSelectedIso) || [];

          return (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">{monthLabel}</h3>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const t = new Date();
                        setCalMonth(t);
                        setCalSelectedIso(t.toISOString().slice(0, 10));
                      }}
                      className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium"
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalMonth(new Date(year, month - 1, 1))}
                      className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalMonth(new Date(year, month + 1, 1))}
                      className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-500">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                    <div key={d} className="py-1">
                      {d}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {cells.map((day, i) => {
                    if (!day) return <div key={`empty-${i}`} className="h-16 sm:h-20" />;
                    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                    const list = examsByIso.get(iso) || [];
                    const selected = calSelectedIso === iso;
                    return (
                      <button
                        key={iso}
                        type="button"
                        onClick={() => setCalSelectedIso(iso)}
                        className={`h-16 sm:h-20 p-1.5 rounded-lg border text-left flex flex-col justify-between transition-colors ${
                          selected
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/30'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <span className="font-mono text-xs font-semibold">{day}</span>
                        {list.length > 0 && (
                          <div className="space-y-0.5 overflow-hidden">
                            <div className="text-[10px] font-mono text-blue-600 dark:text-blue-400 truncate">
                              {list.length} {list.length === 1 ? 'exam' : 'exams'}
                            </div>
                            <div className="text-[10px] text-slate-500 truncate">{list[0].code}</div>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold font-mono">{isoToDdMmYyyy(calSelectedIso)}</h3>
                    <button
                      type="button"
                      onClick={() => openNewExamModal({ date: isoToDdMmYyyy(calSelectedIso) })}
                      className="px-2.5 py-1 rounded-md bg-blue-600 text-white text-xs font-medium"
                    >
                      + Schedule Exam
                    </button>
                  </div>
                  {selectedExams.map((ex) => (
                    <div
                      key={ex.id}
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{ex.name}</span>
                        <span className="font-mono text-[11px] text-amber-600">{ex.statusPhase}</span>
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {ex.time} · {ex.code} · {ex.subject.join(', ')}
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handlePrepareOnlineTimer(ex)}
                          className="text-blue-600 hover:underline font-medium inline-flex items-center gap-1"
                        >
                          <Timer className="w-3 h-3" /> Arm Online Timer
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const msg = formatExamTeacherMessage(ex, options);
                            navigator.clipboard?.writeText(msg).catch(() => {});
                            setShareMsg(`Copied teacher message for "${ex.name}"!`);
                            setTimeout(() => setShareMsg(null), 3500);
                          }}
                          className="text-emerald-600 hover:underline font-medium inline-flex items-center gap-1"
                          title="Copy scheduled exam message for teachers"
                        >
                          <Share2 className="w-3 h-3" /> Teacher Msg
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingExam(ex);
                            setFormOpen(true);
                          }}
                          className="text-slate-600 dark:text-slate-300 hover:underline"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  ))}
                  {selectedExams.length === 0 && (
                    <div className="py-10 text-center text-xs text-slate-500">
                      No exams on this date. Syncs automatically with main ASAN Calendar.
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* ======================== SCREEN 4: ANALYTICS ======================== */}
        {activeTab === 'analytics' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
                {(
                  [
                    ['subject', 'Subject-Wise Analysis'],
                    ['chapter', 'Chapter-Wise Analysis'],
                    ['modes', 'Modes & Comparison'],
                  ] as const
                ).map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setAnalyticsTab(id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                      analyticsTab === id
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <span className="text-xs text-slate-500">
                Inspect scores, chapter mastery & study time correlation
              </span>
            </div>

            {analyticsTab === 'subject' && (
              <>
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-3 px-4">Subject</th>
                        <th className="py-3 px-3">Graded</th>
                        <th className="py-3 px-3">Average</th>
                        <th className="py-3 px-3">Best / Low</th>
                        <th className="py-3 px-3">Last Trend</th>
                        <th className="py-3 px-3">Weak Ch.</th>
                        <th className="py-3 px-3">Study Time</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {subjectStats.map((row) => (
                        <tr
                          key={row.subj}
                          onClick={() => setSelectedAnalyticSubj(row.subj)}
                          className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                            selectedAnalyticSubj === row.subj ? 'bg-blue-50/50 dark:bg-blue-950/20' : ''
                          }`}
                        >
                          <td className="py-2.5 px-4 font-semibold">{row.subj}</td>
                          <td className="py-2.5 px-3 font-mono">{row.count}</td>
                          <td className="py-2.5 px-3 font-mono">
                            {row.avg !== null ? `${row.avg.toFixed(1)}%` : '—'}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-500">
                            {row.best !== null ? `${row.best.toFixed(0)}% / ${row.low?.toFixed(0)}%` : '—'}
                          </td>
                          <td
                            className={`py-2.5 px-3 font-mono ${
                              row.trend >= 0 ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {row.count >= 2 ? `${row.trend >= 0 ? '+' : ''}${row.trend.toFixed(1)}%` : '—'}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-rose-600">{row.weakCount}</td>
                          <td className="py-2.5 px-3 font-mono">{row.studyMins}m</td>
                          <td className="py-2.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                startPunchInForChapter(row.subj, '11', `${row.subj} Revision`);
                              }}
                              className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:border-blue-500"
                            >
                              Punch In
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                    <h4 className="text-sm font-semibold">{selectedAnalyticSubj} · Score Progression</h4>
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                          data={gradedExams
                            .filter((e) => e.subject.includes(selectedAnalyticSubj))
                            .map((e) => ({
                              date: e.date.slice(0, 5),
                              score: Number((((e.marksScored || 0) / (e.fullMarks || 1)) * 100).toFixed(1)),
                            }))}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
                          <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Area type="monotone" dataKey="score" stroke="#2563EB" fill="#2563EB33" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold">{selectedAnalyticSubj} · Chapters Breakdown</h4>
                      <button
                        type="button"
                        onClick={() => {
                          setChSubjFilter(selectedAnalyticSubj);
                          setAnalyticsTab('chapter');
                        }}
                        className="text-xs text-blue-600 hover:underline"
                      >
                        Inspect All
                      </button>
                    </div>
                    <div className="space-y-2 max-h-52 overflow-y-auto">
                      {priorityList
                        .filter((c) => c.subject === selectedAnalyticSubj)
                        .sort((a, b) => (a.avgScore ?? 999) - (b.avgScore ?? 999))
                        .slice(0, 8)
                        .map((c) => (
                          <div key={c.key} className="text-xs flex items-center justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="truncate font-medium">{c.chapter}</div>
                              <div className="text-[11px] font-mono text-slate-500">
                                {c.testsTaken}t · {c.minutesStudied}m studied
                              </div>
                            </div>
                            <span className="font-mono font-semibold">
                              {c.avgScore !== null ? `${c.avgScore.toFixed(0)}%` : 'Untested'}
                            </span>
                            <button
                              type="button"
                              onClick={() => startPunchInForChapter(c.subject, c.classLevel, c.chapter)}
                              className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-[11px]"
                            >
                              Punch In
                            </button>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              </>
            )}

            {analyticsTab === 'chapter' && (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
                  <input
                    value={chSearch}
                    onChange={(e) => setChSearch(e.target.value)}
                    placeholder="Search chapter..."
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                  />
                  <select
                    value={chSubjFilter}
                    onChange={(e) => setChSubjFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  >
                    <option value="All">All Subjects</option>
                    {allSubjectsList.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <select
                    value={chClassFilter}
                    onChange={(e) => setChClassFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  >
                    <option value="All">All Classes</option>
                    {ALL_CLASSES.map((c) => (
                      <option key={c} value={c}>
                        Class {c}
                      </option>
                    ))}
                  </select>
                  <select
                    value={focusComboId}
                    onChange={(e) => setFocusComboId(e.target.value)}
                    title="Filter syllabus packs by focused exam combination"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  >
                    <option value="profile-auto">Exam Focus: From Profile Aims</option>
                    <option value="all">All Syllabus Packs</option>
                    {EXAM_FOCUS_COMBO_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1 ml-auto">
                    {(['all', 'weak', 'moderate', 'strong'] as const).map((sv) => (
                      <button
                        key={sv}
                        type="button"
                        onClick={() => setChSevFilter(sv)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize ${
                          chSevFilter === sv
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {sv}
                      </button>
                    ))}
                  </div>
                </div>
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-2.5 px-4">Chapter</th>
                      <th className="py-2.5 px-3">Subject & Class</th>
                      <th className="py-2.5 px-3">Wt% / Mistakes</th>
                      <th className="py-2.5 px-3">Tests</th>
                      <th className="py-2.5 px-3">Latest</th>
                      <th className="py-2.5 px-3">Average</th>
                      <th className="py-2.5 px-3">Study Time</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {priorityList
                      .filter((c) => {
                        if (chSubjFilter !== 'All' && c.subject !== chSubjFilter) return false;
                        if (chClassFilter !== 'All' && c.classLevel !== chClassFilter) return false;
                        if (chSearch && !c.chapter.toLowerCase().includes(chSearch.toLowerCase())) return false;
                        if (chSevFilter === 'weak' && (c.avgScore === null || c.avgScore >= 70)) return false;
                        if (chSevFilter === 'moderate' && (c.avgScore === null || c.avgScore < 70 || c.avgScore >= 85)) return false;
                        if (chSevFilter === 'strong' && (c.avgScore === null || c.avgScore < 85)) return false;
                        return true;
                      })
                      .map((c) => (
                        <React.Fragment key={c.key}>
                          <tr
                            onClick={() =>
                              setExpandedChapterKey((prev) => (prev === c.key ? null : c.key))
                            }
                            className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                          >
                            <td className="py-2.5 px-4 font-medium">
                              <div>{c.chapter}</div>
                              {c.mistakeConcepts && c.mistakeConcepts.length > 0 && (
                                <div className="text-[11px] font-normal text-rose-600 dark:text-rose-400 truncate max-w-[260px]">
                                  Weak concepts: {c.mistakeConcepts.slice(0, 3).join(', ')}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-slate-500">
                              {c.subject} · Cl {c.classLevel}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-[11px]">
                              <span className="text-slate-600 dark:text-slate-300">
                                {typeof c.weightagePct === 'number' ? `${c.weightagePct}%` : '—'}
                              </span>
                              {Boolean(c.mistakeCount) && (
                                <span className="ml-1.5 text-rose-600 dark:text-rose-400 font-semibold">
                                  · {c.mistakeCount} miss
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 font-mono">{c.testsTaken}</td>
                            <td className="py-2.5 px-3 font-mono">
                              {c.latestScore !== null ? `${c.latestScore.toFixed(0)}%` : '—'}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-semibold">
                              {c.avgScore !== null ? `${c.avgScore.toFixed(0)}%` : '—'}
                            </td>
                            <td className="py-2.5 px-3 font-mono">{c.minutesStudied}m</td>
                            <td className="py-2.5 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  startPunchInForChapter(c.subject, c.classLevel, c.chapter);
                                }}
                                className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 mr-1"
                              >
                                Punch In
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openNewExamModal({ subject: c.subject, chapter: c.chapter });
                                }}
                                className="px-2 py-0.5 rounded bg-blue-600 text-white"
                              >
                                Drill
                              </button>
                            </td>
                          </tr>
                          {expandedChapterKey === c.key && (
                            <tr className="bg-slate-50 dark:bg-slate-950">
                              <td colSpan={8} className="p-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                  <div>
                                    <div className="font-semibold mb-1.5">Exam History</div>
                                    {c.coveringExams.map((ex) => (
                                      <div key={ex.id} className="font-mono text-[11px] text-slate-500">
                                        {ex.date} · {ex.name} ({ex.marksScored ?? '-'}/{ex.fullMarks ?? '-'})
                                      </div>
                                    ))}
                                  </div>
                                  <div>
                                    <div className="font-semibold mb-1.5">Punched Study Sessions</div>
                                    {c.sessions.map((s) => (
                                      <div key={s.id} className="font-mono text-[11px] text-slate-500">
                                        {s.dateIso} · {s.durationMinutes}m · {s.notes || 'Focused session'}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))}
                  </tbody>
                </table>
              </div>
            )}

            {analyticsTab === 'modes' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                  <h4 className="text-sm font-semibold">Subject Accuracy vs Study Hours</h4>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={subjectStats.map((s) => ({
                          subject: s.subj.slice(0, 6),
                          accuracy: s.avg ? Number(s.avg.toFixed(1)) : 0,
                          hours: Number((s.studyMins / 60).toFixed(1)),
                        }))}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
                        <XAxis dataKey="subject" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="accuracy" name="Avg %" fill="#2563EB" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="hours" name="Hours" fill="#16A34A" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                  <h4 className="text-sm font-semibold">Performance by Exam Mode</h4>
                  <div className="space-y-3">
                    {(['ONLINE', 'OFFLINE', 'SELF_ASSESSMENT'] as const).map((mode) => {
                      const items = gradedExams.filter((e) => e.statusMode === mode);
                      const avg = items.length
                        ? items.reduce((s, e) => s + ((e.marksScored || 0) / (e.fullMarks || 1)) * 100, 0) /
                          items.length
                        : 0;
                      return (
                        <div key={mode} className="space-y-1 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-medium">{mode.replace('_', ' ')}</span>
                            <span className="font-mono font-semibold">
                              {items.length ? `${avg.toFixed(1)}% (${items.length})` : 'No data'}
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div className="h-full bg-blue-600" style={{ width: `${avg}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ======================== SCREEN 5: STUDY PLANNER ======================== */}
        {activeTab === 'planner' && (() => {
          const doneCh = priorityList.filter((c) => c.isCompleted).length;
          const totalCh = priorityList.length;
          const pct = totalCh ? Math.round((doneCh / totalCh) * 100) : 0;
          const daysLeft = activeTarget ? Math.max(1, daysUntilExam(activeTarget.targetDate)) : 90;
          const remainingCh = Math.max(0, totalCh - doneCh);
          const chPerWk = ((remainingCh / daysLeft) * 7).toFixed(1);
          const loggedMins = priorityList.reduce((sum, c) => sum + c.minutesStudied, 0);

          const saveTargetForm = async (e: React.FormEvent) => {
            e.preventDefault();
            const created: SyllabusTarget = {
              id: editingTarget?.id || `target-${Date.now().toString(36)}`,
              label: tLabel.trim() || `${tBoard} Completion`,
              typeBoard: tBoard,
              classes: tClasses.length ? tClasses : ['11'],
              subjects: tSubjects.length ? tSubjects : ['Physics'],
              targetDate: tDate,
              minTargetScore: tMinScore,
              minStudyMinutesPerChapter: tMinMins,
              completedChapters: editingTarget?.completedChapters || [],
              createdAt: editingTarget?.createdAt || new Date().toISOString(),
            };
            const exists = options.syllabusTargets.some((t) => t.id === created.id);
            const nextTargets = exists
              ? options.syllabusTargets.map((t) => (t.id === created.id ? created : t))
              : [...options.syllabusTargets, created];
            await persistOptions({ ...options, syllabusTargets: nextTargets });
            setActiveTargetId(created.id);
            setTargetFormOpen(false);
            setEditingTarget(null);
          };

          const toggleChapterDone = async (chapter: string) => {
            if (!activeTarget) return;
            const exists = activeTarget.completedChapters.includes(chapter);
            const updated: SyllabusTarget = {
              ...activeTarget,
              completedChapters: exists
                ? activeTarget.completedChapters.filter((c) => c !== chapter)
                : [...activeTarget.completedChapters, chapter],
            };
            await persistOptions({
              ...options,
              syllabusTargets: options.syllabusTargets.map((t) => (t.id === updated.id ? updated : t)),
            });
          };

          return (
            <div className="space-y-4">
              {/* 1. Target Selector Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {options.syllabusTargets.map((tgt) => {
                    const active = activeTargetId === tgt.id;
                    return (
                      <button
                        key={tgt.id}
                        type="button"
                        onClick={() => setActiveTargetId(tgt.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap ${
                          active
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {tgt.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setActiveTargetId('__all__')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                      activeTargetId === '__all__'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    All Syllabus
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingTarget(null);
                    setTLabel('');
                    setTargetFormOpen((v) => !v);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Syllabus Target
                </button>
              </div>

              {/* 2. Collapsible Create / Edit Form */}
              {targetFormOpen && (
                <form
                  onSubmit={saveTargetForm}
                  className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-xs"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      required
                      value={tLabel}
                      onChange={(e) => setTLabel(e.target.value)}
                      placeholder="Target Name (e.g. Class 12 ISC)"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                    />
                    <select
                      value={tBoard}
                      onChange={(e) => setTBoard(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {BUILTIN_BOARDS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={ddMmYyyyToIso(tDate)}
                      onChange={(e) => setTDate(isoToDdMmYyyy(e.target.value))}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-slate-500">Classes:</span>
                    {ALL_CLASSES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() =>
                          setTClasses((prev) =>
                            prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
                          )
                        }
                        className={`px-2 py-0.5 rounded border font-mono ${
                          tClasses.includes(c)
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-slate-500">Subjects:</span>
                    {allSubjectsList.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() =>
                          setTSubjects((prev) =>
                            prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
                          )
                        }
                        className={`px-2 py-0.5 rounded border ${
                          tSubjects.includes(s)
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1.5">
                        Goal %:
                        <input
                          type="number"
                          value={tMinScore}
                          onChange={(e) => setTMinScore(Number(e.target.value))}
                          className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                        />
                      </label>
                      <label className="inline-flex items-center gap-1.5">
                        Study/Ch (m):
                        <input
                          type="number"
                          value={tMinMins}
                          onChange={(e) => setTMinMins(Number(e.target.value))}
                          className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                        />
                      </label>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setTargetFormOpen(false)}
                        className="px-3 py-1 rounded border border-slate-300 dark:border-slate-700"
                      >
                        Cancel
                      </button>
                      <button type="submit" className="px-3 py-1 rounded bg-blue-600 text-white font-semibold">
                        Save Target
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* 3. Active Target Progress & Pacing Card */}
              <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold">
                        {activeTarget ? activeTarget.label : 'All Syllabus Chapters'}
                      </h3>
                      <span className="text-xs font-medium text-emerald-600">
                        {pct >= 100 ? 'Target Completed' : Number(chPerWk) > 3.5 ? 'Tight Pace' : 'On Track'}
                      </span>
                    </div>
                    {activeTarget && (
                      <div className="text-xs text-slate-500 mt-0.5">
                        {activeTarget.typeBoard} · Cl {activeTarget.classes.join(', ')} ·{' '}
                        {activeTarget.subjects.join(', ')} · Goal {activeTarget.minTargetScore}%
                      </div>
                    )}
                  </div>
                  {activeTarget && (
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTarget(activeTarget);
                          setTLabel(activeTarget.label);
                          setTBoard(activeTarget.typeBoard);
                          setTDate(activeTarget.targetDate);
                          setTClasses(activeTarget.classes);
                          setTSubjects(activeTarget.subjects);
                          setTMinScore(activeTarget.minTargetScore);
                          setTMinMins(activeTarget.minStudyMinutesPerChapter);
                          setTargetFormOpen(true);
                        }}
                        className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700"
                      >
                        Edit Target
                      </button>
                      {confirmDeleteTarget ? (
                        <button
                          type="button"
                          onClick={async () => {
                            const rem = options.syllabusTargets.filter((t) => t.id !== activeTarget.id);
                            await persistOptions({ ...options, syllabusTargets: rem });
                            setActiveTargetId(rem[0]?.id || '__all__');
                            setConfirmDeleteTarget(false);
                          }}
                          className="px-2.5 py-1 rounded bg-rose-600 text-white"
                        >
                          Confirm Delete
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTarget(true)}
                          className="px-2.5 py-1 rounded text-rose-600 border border-slate-200 dark:border-slate-700"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-mono">
                    <span>
                      {doneCh} / {totalCh} chapters completed
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-blue-600" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
                  <div>
                    <div className="text-slate-500 font-sans">Deadline Countdown</div>
                    <div className="font-semibold text-sm">{daysLeft} days</div>
                  </div>
                  <div>
                    <div className="text-slate-500 font-sans">Required Pace</div>
                    <div className="font-semibold text-sm">{chPerWk} ch/wk</div>
                  </div>
                  <div>
                    <div className="text-slate-500 font-sans">Target Avg Marks</div>
                    <div className="font-semibold text-sm">{activeTarget?.minTargetScore ?? 80}%</div>
                  </div>
                  <div>
                    <div className="text-slate-500 font-sans">Study Time Logged</div>
                    <div className="font-semibold text-sm">{Math.round(loggedMins / 60)}h {loggedMins % 60}m</div>
                  </div>
                </div>
              </div>

              {/* Contributed Syllabus Packs Banner */}
              {contribSyllabusPacks.length > 0 && (
                <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/20 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-indigo-900 dark:text-indigo-200">
                      Community Syllabus Packs Active ({contribSyllabusPacks.length})
                    </span>
                    <span className="text-[11px] text-indigo-700 dark:text-indigo-300">
                      Merged into priority chapters, study clock, and exam forms
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {contribSyllabusPacks.map((pack) => (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => {
                          setPlannerSubj(pack.subject);
                        }}
                        className="rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-indigo-800 dark:text-indigo-200 hover:border-indigo-400"
                      >
                        {pack.title} · {pack.subject} Cl.{pack.classLevel} ({pack.chapters.length} ch)
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. Suggested Chapter Priority Hierarchy Table */}
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
                  <input
                    value={plannerSearch}
                    onChange={(e) => setPlannerSearch(e.target.value)}
                    placeholder="Search priority chapters..."
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                  />
                  <select
                    value={plannerSubj}
                    onChange={(e) => setPlannerSubj(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  >
                    <option value="All">All Subjects</option>
                    {allSubjectsList.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <div className="flex flex-wrap items-center gap-1">
                    {(['All', 'Critical Now', 'High Priority', 'Build Depth', 'Maintain'] as const).map(
                      (tier) => (
                        <button
                          key={tier}
                          type="button"
                          onClick={() => setPlannerTier(tier)}
                          className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap ${
                            plannerTier === tier
                              ? 'bg-blue-600 text-white'
                              : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {tier}
                        </button>
                      )
                    )}
                  </div>
                  <label className="ml-auto inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <input
                      type="checkbox"
                      checked={hideCompleted}
                      onChange={(e) => setHideCompleted(e.target.checked)}
                    />
                    Hide done
                  </label>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-2.5 px-4">Rank</th>
                        <th className="py-2.5 px-3">Chapter & Priority Driver</th>
                        <th className="py-2.5 px-3">Marks & Tests</th>
                        <th className="py-2.5 px-3">Time Studied</th>
                        <th className="py-2.5 px-3">Upcoming</th>
                        <th className="py-2.5 px-3">Priority (/100)</th>
                        <th className="py-2.5 px-4 text-right">Next Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {priorityList
                        .filter((c) => {
                          if (hideCompleted && c.isCompleted) return false;
                          if (plannerSubj !== 'All' && c.subject !== plannerSubj) return false;
                          if (plannerTier !== 'All' && c.tier !== plannerTier) return false;
                          if (plannerSearch && !c.chapter.toLowerCase().includes(plannerSearch.toLowerCase()))
                            return false;
                          return true;
                        })
                        .map((c, idx) => (
                          <React.Fragment key={c.key}>
                            <tr
                              onClick={() =>
                                setExpandedPriorityKey((prev) => (prev === c.key ? null : c.key))
                              }
                              className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                            >
                              <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                                <div className="flex items-center gap-2">
                                  {activeTarget && (
                                    <input
                                      type="checkbox"
                                      checked={c.isCompleted}
                                      onClick={(e) => e.stopPropagation()}
                                      onChange={() => void toggleChapterDone(c.chapter)}
                                    />
                                  )}
                                  <span>#{idx + 1}</span>
                                </div>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-semibold">{c.chapter}</div>
                                <div className="text-[11px] text-slate-500">
                                  {c.subject} · Cl {c.classLevel} ·{' '}
                                  <span
                                    className={
                                      c.tier === 'Critical Now'
                                        ? 'text-rose-600'
                                        : c.tier === 'High Priority'
                                          ? 'text-amber-600'
                                          : 'text-emerald-600'
                                    }
                                  >
                                    {c.tier}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-500">{c.driverReason}</div>
                              </td>
                              <td className="py-2.5 px-3 font-mono">
                                {c.avgScore !== null ? `${c.avgScore.toFixed(0)}%` : '—'} · {c.testsTaken}t
                              </td>
                              <td className="py-2.5 px-3 font-mono">
                                <div>
                                  {c.minutesStudied}/{c.targetMinutes}m
                                </div>
                                <div className="w-20 h-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mt-1">
                                  <div
                                    className="h-full bg-blue-600"
                                    style={{
                                      width: `${Math.min(100, (c.minutesStudied / c.targetMinutes) * 100)}%`,
                                    }}
                                  />
                                </div>
                              </td>
                              <td className="py-2.5 px-3 font-mono">
                                {c.nearestUpcomingDays !== null ? `${c.nearestUpcomingDays}d` : '—'}
                              </td>
                              <td className="py-2.5 px-3 font-mono font-bold text-sm">{c.priorityScore}</td>
                              <td className="py-2.5 px-4 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    startPunchInForChapter(c.subject, c.classLevel, c.chapter);
                                  }}
                                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 mr-1"
                                >
                                  Punch In
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openNewExamModal({ subject: c.subject, chapter: c.chapter });
                                  }}
                                  className="px-2 py-1 rounded bg-blue-600 text-white"
                                >
                                  Test
                                </button>
                              </td>
                            </tr>
                            {expandedPriorityKey === c.key && (
                              <tr className="bg-slate-50 dark:bg-slate-950">
                                <td colSpan={7} className="p-4">
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                    <div className="space-y-1.5">
                                      <div className="font-semibold">Priority Formula Breakdown</div>
                                      {[
                                        ['Marks Gap (/35)', c.breakdown.marksGap, 35],
                                        ['Upcoming Urgency (/30)', c.breakdown.upcomingUrgency, 30],
                                        ['Study Deficit (/20)', c.breakdown.studyDeficit, 20],
                                        ['Test Coverage (/10)', c.breakdown.testCoverage, 10],
                                        ['Deadline Pressure (/15)', c.breakdown.deadlinePressure, 15],
                                      ].map(([lbl, val, max]) => (
                                        <div key={String(lbl)} className="flex items-center gap-2 font-mono text-[11px]">
                                          <span className="w-36 font-sans text-slate-600 dark:text-slate-300">
                                            {lbl}
                                          </span>
                                          <div className="flex-1 h-1.5 rounded bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                            <div
                                              className="h-full bg-blue-600"
                                              style={{ width: `${(Number(val) / Number(max)) * 100}%` }}
                                            />
                                          </div>
                                          <span className="w-8 text-right">{val}</span>
                                        </div>
                                      ))}
                                    </div>
                                    <div className="space-y-1">
                                      <div className="font-semibold">Covering Exams & Study Logs</div>
                                      <div className="text-[11px] text-slate-500">
                                        {c.coveringExams.length} exam(s) · {c.sessions.length} study session(s)
                                      </div>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
        })()}

        {/* ======================== SCREEN 6: STUDY CLOCK ======================== */}
        {activeTab === 'clock' && (() => {
          const filteredClockChapters = getFilteredChapters(
            [clock.subject],
            [clock.classLevel],
            effectiveSyllabusCatalog,
            activeTarget?.typeBoard,
            contribSyllabusPacks
          );
          return (
            <div className="space-y-4">
              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-500">Live Persistent Study Clock</div>
                    <div className="mt-1 font-mono text-4xl sm:text-5xl font-bold tabular-nums tracking-tight text-slate-900 dark:text-white">
                      {formatHms(clockElapsedSec)}
                    </div>
                  </div>
                  <div className="text-right font-mono text-xs space-y-1">
                    <div className="text-slate-500">Today&apos;s Focus</div>
                    <div className="font-semibold text-sm">
                      {todayStats.count} sessions · {todayStats.mins}m
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block text-slate-500 mb-1">Subject</label>
                    <select
                      value={clock.subject}
                      onChange={(e) => setClock((prev) => ({ ...prev, subject: e.target.value }))}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {allSubjectsList.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-500 mb-1">Class</label>
                    <select
                      value={clock.classLevel}
                      onChange={(e) => setClock((prev) => ({ ...prev, classLevel: e.target.value }))}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                    >
                      {ALL_CLASSES.map((c) => (
                        <option key={c} value={c}>
                          Class {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-500 mb-1">Chapter</label>
                    <select
                      value={clock.chapter}
                      onChange={(e) => setClock((prev) => ({ ...prev, chapter: e.target.value }))}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {filteredClockChapters.map((c) => (
                        <option key={c.chapter} value={c.chapter}>
                          {c.chapter}
                        </option>
                      ))}
                      {!filteredClockChapters.some((c) => c.chapter === clock.chapter) && (
                        <option value={clock.chapter}>{clock.chapter}</option>
                      )}
                    </select>
                  </div>
                </div>

                <input
                  value={clock.notes}
                  onChange={(e) => setClock((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="Session notes (problems solved, doubts to review...)"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
                />

                <div className="flex flex-wrap items-center gap-2">
                  {!clock.running ? (
                    <button
                      type="button"
                      onClick={() =>
                        setClock((prev) => ({
                          ...prev,
                          running: true,
                          paused: false,
                          startedAt: new Date().toISOString(),
                          accumulatedSec: 0,
                          resumedAtMs: Date.now(),
                        }))
                      }
                      className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" /> Punch In
                    </button>
                  ) : (
                    <>
                      {clock.paused ? (
                        <button
                          type="button"
                          onClick={() =>
                            setClock((prev) => ({
                              ...prev,
                              paused: false,
                              resumedAtMs: Date.now(),
                            }))
                          }
                          className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Play className="w-3.5 h-3.5" /> Resume
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setClock((prev) => ({
                              ...prev,
                              paused: true,
                              accumulatedSec: clockElapsedSec,
                              resumedAtMs: null,
                            }))
                          }
                          className="px-4 py-2 rounded-lg border border-amber-400 text-amber-600 text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Pause className="w-3.5 h-3.5" /> Pause
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handlePunchOut()}
                        className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Square className="w-3.5 h-3.5" /> Punch Out & Save
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setClock((prev) => ({
                            ...prev,
                            running: false,
                            paused: false,
                            accumulatedSec: 0,
                            resumedAtMs: null,
                          }))
                        }
                        className="px-3 py-2 rounded-lg text-rose-600 text-xs font-medium"
                      >
                        Discard
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                <h4 className="text-sm font-semibold">Punched Study Sessions History</h4>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {studySessions.map((s) => (
                    <div key={s.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="font-medium">
                          {s.subject} (Cl {s.classLevel}) · {s.chapter}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {s.dateIso} · {s.durationMinutes}m · {s.notes || 'Recorded focus block'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const next = studySessions.filter((x) => x.id !== s.id);
                          setStudySessions(next);
                          await idbSaveMeta(`sessions_${userKey}`, next);
                          try {
                            await examLedgerFetch(
                              `/api/exam-ledger/study-sessions/${encodeURIComponent(s.id)}`,
                              { method: 'DELETE' }
                            );
                          } catch {
                            // offline safe
                          }
                        }}
                        className="p-1.5 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })()}

        {/* ======================== SCREEN 7: STUDY VAULT ======================== */}
        {activeTab === 'vault' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <HardDrive className="w-5 h-5 text-blue-600" />
                <div>
                  <div className="text-sm font-semibold">Offline Study Materials Vault</div>
                  <div className="text-xs font-mono text-slate-500">
                    {allAttachments.length} documents cached · {formatBytes(vaultTotalBytes)} in IndexedDB
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={vaultSearch}
                  onChange={(e) => setVaultSearch(e.target.value)}
                  placeholder="Search filename or exam..."
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                />
                <div className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 p-0.5">
                  {(['all', 'qp', 'as', 'cf', 'ak'] as const).map((sl) => (
                    <button
                      key={sl}
                      type="button"
                      onClick={() => setVaultSlotFilter(sl)}
                      className={`px-2 py-1 rounded text-xs font-mono uppercase ${
                        vaultSlotFilter === sl ? 'bg-blue-600 text-white' : 'text-slate-500'
                      }`}
                    >
                      {sl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {allAttachments
                .filter((item) => {
                  if (vaultSlotFilter !== 'all' && item.slot !== vaultSlotFilter) return false;
                  if (vaultSearch.trim()) {
                    const q = vaultSearch.toLowerCase();
                    if (
                      !item.ref.fileName.toLowerCase().includes(q) &&
                      !item.exam.name.toLowerCase().includes(q) &&
                      !item.exam.code.toLowerCase().includes(q)
                    ) {
                      return false;
                    }
                  }
                  return true;
                })
                .map((item) => (
                  <div
                    key={`${item.exam.id}-${item.slot}`}
                    className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5 flex flex-col justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-semibold text-blue-600">
                          {SLOT_META[item.slot].short} · {SLOT_META[item.slot].label}
                        </span>
                        <span className="font-mono text-slate-500">{formatBytes(item.ref.sizeBytes)}</span>
                      </div>
                      <div className="font-mono text-xs font-semibold truncate">{item.ref.fileName}</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {item.exam.name} · {item.exam.code} · {item.ref.source === 'scan' ? 'Scanned PDF' : 'Uploaded'} · Offline Ready
                      </div>
                    </div>
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingExam(item.exam);
                          setFormOpen(true);
                        }}
                        className="text-slate-500 hover:text-blue-600"
                      >
                        Open Exam
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void shareMaterialFile(item.ref, item.exam.name)}
                          className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:border-blue-500 inline-flex items-center gap-1"
                        >
                          <Share2 className="w-3 h-3" /> Share
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setViewerState({
                              ref: item.ref,
                              examTitle: item.exam.name,
                              slotLabel: SLOT_META[item.slot].label,
                            })
                          }
                          className="px-2.5 py-1 rounded bg-blue-600 text-white font-medium"
                        >
                          View Offline
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              {allAttachments.length === 0 && (
                <div className="col-span-full py-12 text-center text-xs text-slate-500 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                  No study materials cached yet. Attach Question Papers, Answer Sheets, Corrections, or Answer Keys to any exam record.
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Floating Status Overlays */}
      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-40 px-3 py-2 rounded-lg bg-amber-100 dark:bg-amber-950 border border-amber-300 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-100 flex items-center gap-2">
          <WifiOff className="w-3.5 h-3.5" />
          Offline Mode — Reading & saving in IndexedDB Vault
        </div>
      )}

      {dueReminders.length > 0 && (
        <div className="fixed bottom-4 right-4 z-40 max-w-xs w-full p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-blue-300 dark:border-blue-800 space-y-2 text-xs shadow-lg">
          <div className="flex items-center justify-between">
            <span className="font-semibold flex items-center gap-1.5 text-blue-600">
              <Bell className="w-3.5 h-3.5" /> Upcoming Exam Reminder
            </span>
            <button
              type="button"
              onClick={() => setDismissedReminders((prev) => [...prev, dueReminders[0].id])}
              className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="font-medium">{dueReminders[0].name}</div>
          <div className="font-mono text-[11px] text-slate-500">
            {dueReminders[0].date} {dueReminders[0].time} · {dueReminders[0].centre}
          </div>
          <button
            type="button"
            onClick={() => handlePrepareOnlineTimer(dueReminders[0])}
            className="w-full py-1.5 rounded-lg bg-blue-600 text-white font-semibold"
          >
            Arm Online Exam Timer
          </button>
        </div>
      )}

      {/* Modals */}
      <ExamFormModal
        open={formOpen}
        initialExam={editingExam}
        prefillDateDdMmYyyy={prefillDate}
        prefillSubject={prefillSubject}
        prefillChapter={prefillChapter}
        existingCodes={exams.map((e) => e.code)}
        options={effectiveOptions}
        contribSyllabusPacks={contribSyllabusPacks}
        onUpdateOptions={(next) => void persistOptions(next)}
        onSave={(rec) => void handleSaveExam(rec)}
        onClose={() => {
          setFormOpen(false);
          setEditingExam(null);
        }}
        onOpenViewer={(ref, examTitle, slotLabel) =>
          setViewerState({ ref, examTitle, slotLabel })
        }
        onOpenSyllabusManager={() => setSyllabusManagerOpen(true)}
      />

      <CustomSyllabusManager
        open={syllabusManagerOpen}
        options={effectiveOptions}
        onUpdateOptions={(next) => void persistOptions(next)}
        onClose={() => setSyllabusManagerOpen(false)}
      />

      <FileViewerModal
        open={Boolean(viewerState)}
        fileRef={viewerState?.ref ?? null}
        examTitle={viewerState?.examTitle ?? ''}
        slotLabel={viewerState?.slotLabel ?? ''}
        onClose={() => setViewerState(null)}
      />

      <ExamCodeSearchModal
        open={searchModalOpen}
        exams={exams}
        onClose={() => setSearchModalOpen(false)}
        onOpenExam={(ex) => {
          setEditingExam(ex);
          setFormOpen(true);
        }}
      />
    </div>
  );
};
