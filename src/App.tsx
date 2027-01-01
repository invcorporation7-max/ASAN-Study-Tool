import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  BarChart3,
  Bell,
  BellOff,
  BookOpen,
  Box,
  Calculator,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  Cloud,
  Compass,
  CreditCard,
  Crown,
  FlaskConical,
  FolderOpen,
  FolderUp,
  FunctionSquare,
  Globe,
  GripVertical,
  Info,
  KeyRound,
  Keyboard,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  Maximize2,
  Menu,
  MessageSquare,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  PinOff,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sigma,
  Sparkles,
  Sun,
  Terminal,
  UserCheck,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { AdminView } from './components/AdminView';
import { AppGuideButton } from './components/AppGuideModal';
import { AuthGate } from './components/AuthGate';
import { CalendarView } from './components/CalendarView';
import { CasioFx82MsView } from './components/CasioFx82MsView';
import { ContributorConsoleView } from './components/ContributorConsoleView';
import { DashboardView } from './components/DashboardView';
import { DummyAdminSandboxView } from './components/DummyAdminSandboxView';
import { FloatingFullscreenExit } from './components/FloatingFullscreenExit';
import { FormulaCalculatorView } from './components/FormulaCalculatorView';
import { ForumView } from './components/ForumView';
import {
  AboutCreatorsView,
  ContactView,
  MoreFeaturesView,
  PlansView,
} from './components/InfoViews';
import { MySchedulesView } from './components/MySchedulesView';
import { MessagesView } from './components/MessagesView';
import { NotesView } from './components/NotesView';
import { NotificationsView } from './components/NotificationsView';
import { PdfStudioView } from './components/PdfStudioView';
import { ProGateCard } from './components/ProGateCard';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallBanner';
import { SpecializedCalculatorsView } from './components/SpecializedCalculatorsView';
import { StudyMaterialView } from './components/StudyMaterialView';
import { SubscriptionsView } from './components/SubscriptionsView';
import { SuperView } from './components/SuperView';
import { TasksView } from './components/TasksView';
import { TechnicalLoadingScreen } from './components/TechnicalLoadingScreen';
import { TimersView } from './components/TimersView';
import { TypewriterGreetingOverlay } from './components/TypewriterGreetingOverlay';
import { UserAvatarBadge } from './components/UserAvatarBadge';
import { ChemistryLabView } from './components/ChemistryLabView';
import { PhysicsLabView } from './components/PhysicsLabView';
import { ComputerLabView } from './components/ComputerLabView';
import { BiologyLabView } from './components/BiologyLabView';
import { ExamTrackerView } from './components/ExamTrackerView';
import { WhiteboardsView } from './components/WhiteboardsView';
import { MotionVisualizer3D } from './components/MotionVisualizer3D';
import { DevToolsModal } from './components/DevToolsModal';
import { StudyPulseView } from './components/StudyPulseView';
import { WorkspaceView } from './components/WorkspaceView';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SUPERNAV_MENUS, SuperNavProvider, useSuperNav } from './context/SuperNavContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { initGoogleAnalytics, trackGa4PageView } from './lib/analytics';
import { apiFetch, apiOptionalAuthFetch, getPasswordSessionToken } from './lib/api';
import { EXAM_LOCK_EVENT, isGlobalExamLockActive } from './lib/examLock';
import { useForumSocket } from './lib/forumSocket';
import { savePendingPairSession, type PairAppKey } from './lib/devicePairSync';
import { loadGuestWorkspace } from './lib/guestStore';
import {
  getTimeOfDayGreeting,
  markVisitGreetingSeen,
  pickLoadingInsight,
  shouldShowReturnGreeting,
} from './lib/loadingInsights';
import {
  LOCAL_USER_PROFILE_UPDATED_EVENT,
  loadBootVisualPrefs,
  loadLocalStudySnapshot,
  loadSessionStudySnapshot,
  resolveLocalGreetingUsername,
  saveBootVisualPrefs,
  saveLocalStudySnapshot,
  saveSessionStudySnapshot,
} from './lib/localWorkspaceStore';
import {
  GENERAL_ACTION_SHORTCUT_EVENT,
  type GeneralActionShortcutMap,
  HIDE_FULLSCREEN_EXIT_UPDATED_EVENT,
  SHORTCUT_UPDATED_EVENT,
  SIDENAV_PREFS_UPDATED_EVENT,
  SIDENAV_VIEW_MODE_UPDATED_EVENT,
  SUPERNAV_HOVER_PREFS_UPDATED_EVENT,
  type SidenavViewMode,
  type SuperNavHoverPrefs,
  formatKeyboardEventCombo,
  isEditableTarget,
  loadAppShortcuts,
  loadGeneralActionShortcuts,
  loadHideFullscreenExit,
  loadSidenavPrefs,
  loadSidenavViewMode,
  loadSuperNavHoverPrefs,
  saveSidenavViewMode,
} from './lib/workspacePrefs';
import {
  WORKSPACE_STATES_HYDRATED_EVENT,
  getHydratedWorkspaceState,
  hydrateWorkspaceStatesFromDb,
  saveWorkspaceStateToDb,
} from './lib/workspaceStateSync';
import type {
  AppShortcutMap,
  CalendarEventItem,
  ExamBlueprintItem,
  ExamCountdownItem,
  ExamScheduleItem,
  FlipCardContentMode,
  InAppMessageItem,
  LoadingScreenStyle,
  MaterialPurchaseItem,
  NavSection,
  NotificationItem,
  SidenavAppearancePrefs,
  StudyLogItem,
  StudyMaterialItem,
  StudyNotebook,
  StudyNotePage,
  StudyTask,
  ToolUserSummary,
  TransitionEffectStyle,
} from './types';

interface AppCatalogEntry {
  id: NavSection;
  label: string;
  description: string;
  category: 'Core Study Workspace' | 'Community & Account' | 'Pro & Extended Tools';
  icon: React.FC<{ className?: string }>;
  proOnly?: boolean;
  eliteOnly?: boolean;
}

const ALL_TOOLS_CATALOG: AppCatalogEntry[] = [
  {
    id: 'calendar',
    label: 'Calendar',
    description: 'Exam schedules, subject routines, and Google Sheets sync.',
    category: 'Core Study Workspace',
    icon: Calendar,
  },
  {
    id: 'tasks',
    label: 'My Tasks',
    description: 'Track assignments, Kanban status, priorities, and due dates.',
    category: 'Core Study Workspace',
    icon: CheckSquare,
  },
  {
    id: 'notes',
    label: 'My Notes',
    description: 'OneNote-style A4 study notebooks with PDF and Google Docs export.',
    category: 'Core Study Workspace',
    icon: BookOpen,
  },
  {
    id: 'timers',
    label: 'Timers',
    description: 'Exam countdowns, Pomodoro sessions, and focus study logs.',
    category: 'Core Study Workspace',
    icon: Clock,
  },
  {
    id: 'calculator',
    label: 'fx-82MS Calc',
    description: 'Casio fx-82MS non-programmable scientific calculator simulator.',
    category: 'Core Study Workspace',
    icon: Calculator,
  },
  {
    id: 'formula-calculator',
    label: 'Universal Equation Solver',
    description:
      '488-formula STEM solver, Calculus & Units Engine, JEE NLU, Scratch blocks, Chemistry balancer, FBD/Graphs & Multi-Step Generator.',
    category: 'Core Study Workspace',
    icon: FunctionSquare,
  },
  {
    id: 'forum',
    label: 'Study Forum',
    description:
      'Real-time Global Q&A Arena, Study Groups, 1-to-1 DMs, competitive question fields & Summernote formatting.',
    category: 'Community & Account',
    icon: Users,
  },
  {
    id: 'messages',
    label: 'Tool Mail',
    description: 'In-app study mail, rich formatting, attachments, and contributor requests.',
    category: 'Community & Account',
    icon: MessageSquare,
  },
  {
    id: 'study-materials',
    label: 'Study Material Notes',
    description: 'Upload and unlock photos, videos, recordings, PDFs, Word, Excel, PPT & text with points.',
    category: 'Community & Account',
    icon: FolderOpen,
  },
  {
    id: 'subscriptions',
    label: 'Subscriptions and Plans',
    description: 'Upgrade Basic / Pro / Elite plans, redeem license keys, and manage active subscriptions.',
    category: 'Community & Account',
    icon: Sparkles,
  },
  {
    id: 'notifications',
    label: 'Notifications',
    description: 'Alerts, points activity updates, and announcements.',
    category: 'Community & Account',
    icon: Bell,
  },
  {
    id: 'specialized-calculators',
    label: 'Specialized Equation Solver (Exp.)',
    description:
      'Experimental PRO Suite — Calculus, Conics, Algebra, Vectors & The Specialized Parameter Calculator (Extended).',
    category: 'Pro & Extended Tools',
    icon: Sigma,
    proOnly: true,
  },
  {
    id: 'pdf-tool',
    label: 'PDF Tool',
    description: 'A4 booklet imposition, whole PDF import, camera scan & cropping.',
    category: 'Pro & Extended Tools',
    icon: Layers,
    proOnly: true,
  },
  {
    id: 'workspace',
    label: 'Encrypted Vault',
    description: 'Zero-OAuth AES-256-GCM encrypted Master Folder storage, Docs/Sheets CSV export, and study rooms.',
    category: 'Core Study Workspace',
    icon: Cloud,
  },
  {
    id: 'chemistry-lab',
    label: 'Chemistry Virtual Lab',
    description: 'Student shelf, unknown C-10 salts, strong reagents, indicators, burette, pipettes & Bunsen burner reactions.',
    category: 'Pro & Extended Tools',
    icon: FlaskConical,
    eliteOnly: true,
  },
  {
    id: 'physics-lab',
    label: 'Physics Virtual Lab',
    description: 'Simple pendulum, vernier callipers, screw gauge, spherometer, Hooke’s law, Stokes’ law & resonance tube.',
    category: 'Pro & Extended Tools',
    icon: Compass,
    eliteOnly: true,
  },
  {
    id: 'computer-lab',
    label: 'Computer Virtual Lab',
    description: 'Java, Python & QBasic practical workbench with live IDE terminals, flowcharts, VDT extraction & PDF sharing.',
    category: 'Pro & Extended Tools',
    icon: Terminal,
    eliteOnly: true,
  },
  {
    id: 'biology-lab',
    label: 'Biology Virtual Lab',
    description: 'Compound microscope slides, root tip mitosis, osmosis, transpiration & biochemistry tests.',
    category: 'Pro & Extended Tools',
    icon: FlaskConical,
    eliteOnly: true,
  },
  {
    id: 'motion-3d',
    label: '3D Motion Visualizer Extended',
    description: 'PRO Spatial Studio — 3D Motion Visualizer CAD, Non-Inertial Frames, All-Types 2D/3D Plots (rotatable/sliceable/editable) & Projection.',
    category: 'Pro & Extended Tools',
    icon: Box,
    proOnly: true,
  },
  {
    id: 'my-schedules',
    label: 'My Schedules',
    description: 'Academic event database for Pre-Board Practical schedules, Sports Day events, custom tables & Marks/% Calculator.',
    category: 'Pro & Extended Tools',
    icon: Calendar,
    proOnly: true,
  },
  {
    id: 'exam-tracker',
    label: 'Exam Tracker',
    description: 'Exam Ledger: offline vault, `<=16-char` codes, PDF scanner, Web Share Level 2, 5-signal priority & export.',
    category: 'Core Study Workspace',
    icon: BarChart3,
  },
  {
    id: 'study-pulse',
    label: 'StudyPulse Telemetry',
    description: 'Personalized Plan vs. Reality analytics, 9 quotients (PQ/ERQ/PIQ/TMQ/CRQ/MRQ/PRI/ESQ/APF), 3-day forecasts & workspace sync.',
    category: 'Core Study Workspace',
    icon: Activity,
  },
  {
    id: 'whiteboards',
    label: 'Whiteboards (PRO)',
    description: 'ASAN Paper scientific whiteboard studio with 6 studio modes, A4 canvas, geometry tool barrier & Master Drive save.',
    category: 'Pro & Extended Tools',
    icon: Layers,
    proOnly: true,
  },
  {
    id: 'more',
    label: 'More Features',
    description: 'Additional study utilities and quick shortcuts.',
    category: 'Pro & Extended Tools',
    icon: MoreHorizontal,
  },
];

const PINNED_APPS_STORAGE_KEY = 'asan_pinned_sidebar_apps_v1';
const DEFAULT_PINNED_APPS: NavSection[] = [
  'calendar',
  'tasks',
  'notes',
  'timers',
  'calculator',
  'formula-calculator',
  'forum',
  'study-materials',
  'messages',
];

function loadPinnedApps(): NavSection[] {
  try {
    const raw = localStorage.getItem(PINNED_APPS_STORAGE_KEY);
    if (!raw) return [...DEFAULT_PINNED_APPS];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_PINNED_APPS];
    const validIds = new Set(ALL_TOOLS_CATALOG.map((t) => t.id));
    return parsed.filter((id): id is NavSection => typeof id === 'string' && validIds.has(id as NavSection));
  } catch {
    return [...DEFAULT_PINNED_APPS];
  }
}

const SECONDARY_NAV: {
  id: NavSection;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'plans', label: 'Settings', icon: Settings },
  { id: 'about', label: 'About the Creators', icon: Info },
  { id: 'contact', label: 'Contact', icon: Mail },
];

const SECTION_LABELS: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  'all-apps': 'All Apps',
  forum: 'Study Forum',
  calendar: 'Calendar',
  tasks: 'My Tasks',
  notes: 'My Notes',
  timers: 'Timers',
  calculator: 'fx-82MS Calc',
  'formula-calculator': 'Universal Equation Solver',
  'specialized-calculators': 'Specialized Equation Solver (Exp.)',
  messages: 'Tool Mail',
  'study-materials': 'Study Material Notes',
  'contributor-console': "Contributors' Console",
  subscriptions: 'Subscriptions and Plans',
  notifications: 'Notifications',
  admin: 'Admin Console',
  super: 'Super Console',
  'pdf-tool': 'PDF Tool',
  'chemistry-lab': 'Chemistry Virtual Lab',
  'physics-lab': 'Physics Virtual Lab',
  'computer-lab': 'Computer Virtual Lab',
  'biology-lab': 'Biology Virtual Lab',
  'motion-3d': '3D Motion Visualizer Extended',
  workspace: 'Google Workspace',
  'exam-tracker': 'Exam Tracker',
  whiteboards: 'Whiteboards Studio',
  'my-schedules': 'My Schedules',
  'study-pulse': 'StudyPulse Telemetry',
  more: 'More Features & Docs',
  plans: 'Settings',
  about: 'About the Creators',
  contact: 'Contact',
};

type SearchCategory =
  | 'all'
  | 'notes'
  | 'tasks_cal'
  | 'mail_alerts'
  | 'users'
  | 'sections';

interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  snippet?: string;
  section: NavSection;
  categoryKey: Exclude<SearchCategory, 'all'>;
}

function buildSnippet(text: string, q: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  const idx = clean.toLowerCase().indexOf(q);
  if (idx < 0) return clean.slice(0, 90);
  const start = Math.max(0, idx - 24);
  const end = Math.min(clean.length, idx + q.length + 56);
  return `${start > 0 ? '…' : ''}${clean.slice(start, end)}${end < clean.length ? '…' : ''}`;
}

function hexToRgbTuple(hex?: string): [number, number, number] | null {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex.trim())) return null;
  const clean = hex.trim().slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
}

function buildVisualEffectCssVars(
  primaryHex?: string,
  secondaryHex?: string,
  theme: 'light' | 'dark' = 'light'
): React.CSSProperties {
  const rgb1 = hexToRgbTuple(primaryHex);
  if (!rgb1) return {};
  const [r1, g1, b1] = rgb1;
  const rgb2 = hexToRgbTuple(secondaryHex);
  const vars: Record<string, string> = {
    '--asan-fx-primary': primaryHex!.trim().toLowerCase(),
    '--asan-fx-glow': `rgba(${r1}, ${g1}, ${b1}, ${theme === 'dark' ? '0.46' : '0.32'})`,
    '--asan-fx-glow-soft': `rgba(${r1}, ${g1}, ${b1}, ${theme === 'dark' ? '0.26' : '0.18'})`,
    '--asan-fx-tint': `rgba(${r1}, ${g1}, ${b1}, ${theme === 'dark' ? '0.16' : '0.07'})`,
  };
  if (rgb2) {
    const [r2, g2, b2] = rgb2;
    vars['--asan-fx-secondary'] = secondaryHex!.trim().toLowerCase();
    vars['--asan-fx-tint-2'] = `rgba(${r2}, ${g2}, ${b2}, ${theme === 'dark' ? '0.16' : '0.07'})`;
  } else {
    vars['--asan-fx-secondary'] = primaryHex!.trim().toLowerCase();
    vars['--asan-fx-tint-2'] = `rgba(${r1}, ${g1}, ${b1}, ${theme === 'dark' ? '0.12' : '0.05'})`;
  }
  return vars as React.CSSProperties;
}

const MainShell: React.FC = () => {
  const {
    firebaseUser,
    dbUser,
    isGuest,
    authMode,
    isSuper,
    isAdmin,
    isRealSuper,
    isRealAdmin,
    isDevAccount,
    isApprovedContributor,
    effectivePlan,
    isEffectiveProOrAdmin,
    setViewPlanMode,
    loading,
    error: authError,
    dbStatus,
    dbWaitSeconds,
    retryDbConnection,
    savedAccounts,
    switchAccount,
    startSwitchToNewLogin,
    removeSavedAccount,
    continueFreeGuest,
    exitGuestToSignIn,
    signOutUser,
    refreshProfile,
  } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const {
    isSubItemActive,
    setAppSubView,
    ensureDefaultSubView,
    forceExpandAppsRail,
    setForceExpandAppsRail,
  } = useSuperNav();
  const isProOrAdmin = isEffectiveProOrAdmin;
  const hasSessionToken = Boolean(firebaseUser || dbUser || getPasswordSessionToken());
  const userKey = isGuest ? 'guest' : dbUser?.uid || 'user';

  const ACTIVE_SECTION_STORAGE_KEY = 'asan_active_section_v1';
  const [section, setSection] = useState<NavSection>(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const pairRoom = (sp.get('pairRoom') || '').trim().toUpperCase();
      const pairApp = (sp.get('app') || '').trim() as PairAppKey;
      const pairHalf: 'left' | 'right' = sp.get('half') === 'left' ? 'left' : 'right';
      const validPairApps: PairAppKey[] = ['chemistry-lab', 'physics-lab', 'computer-lab', 'biology-lab'];
      if (/^[A-Z0-9]{6}$/.test(pairRoom) && validPairApps.includes(pairApp)) {
        savePendingPairSession({
          roomCode: pairRoom,
          half: pairHalf,
          appKey: pairApp,
          savedAt: Date.now(),
        });
        return pairApp;
      }
      if (sp.get('room')?.trim()) {
        return 'whiteboards';
      }
      const saved = sessionStorage.getItem(ACTIVE_SECTION_STORAGE_KEY) as NavSection | null;
      if (saved && Object.prototype.hasOwnProperty.call(SECTION_LABELS, saved)) {
        return saved;
      }
    } catch {
      // ignore sessionStorage errors
    }
    return 'dashboard';
  });

  useEffect(() => {
    try {
      sessionStorage.setItem(ACTIVE_SECTION_STORAGE_KEY, section);
    } catch {
      // ignore sessionStorage errors
    }
  }, [section]);
  const [pinnedAppIds, setPinnedAppIds] = useState<NavSection[]>(() => loadPinnedApps());
  const [appShortcuts, setAppShortcuts] = useState<AppShortcutMap>(() => loadAppShortcuts(userKey));
  const [generalActionShortcuts, setGeneralActionShortcuts] = useState<GeneralActionShortcutMap>(
    () => loadGeneralActionShortcuts(userKey)
  );
  const [superNavHoverPrefs, setSuperNavHoverPrefs] = useState<SuperNavHoverPrefs>(() =>
    loadSuperNavHoverPrefs(userKey)
  );
  const [sidenavPrefs, setSidenavPrefs] = useState<SidenavAppearancePrefs>(() =>
    loadSidenavPrefs(userKey)
  );
  const [sidenavViewMode, setSidenavViewMode] = useState<SidenavViewMode>(() =>
    loadSidenavViewMode(userKey)
  );
  const [sidenavAnimNonce, setSidenavAnimNonce] = useState(0);
  const [desktopSidenavDimActive, setDesktopSidenavDimActive] = useState(false);
  const [thumbnailHoverExpanded, setThumbnailHoverExpanded] = useState(false);
  const [collapsedHoverReveal, setCollapsedHoverReveal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [appFullscreen, setAppFullscreen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(
    () => loadSidenavViewMode(userKey) !== 'collapsed'
  );
  const [desktopSidebarWidth, setDesktopSidebarWidth] = useState(256);
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);
  const [draggedPinId, setDraggedPinId] = useState<NavSection | null>(null);
  const [dragOverPinId, setDragOverPinId] = useState<NavSection | null>(null);
  const [preselectedMessageNoteId, setPreselectedMessageNoteId] = useState<number | null>(
    null
  );
  const [switchModalOpen, setSwitchModalOpen] = useState(false);
  const [encNoticeAck, setEncNoticeAck] = useState(false);
  const [availableAppUpdate, setAvailableAppUpdate] = useState<{
    buildId: string;
    version: string;
  } | null>(null);
  const [applyingAppUpdate, setApplyingAppUpdate] = useState(false);
  const mainScrollRef = useRef<HTMLElement>(null);
  const hoverIntentTimerRef = useRef<number | null>(null);
  const [bootMinElapsed, setBootMinElapsed] = useState(false);
  const bootInsight = useMemo(() => pickLoadingInsight(), []);
  const [insightTypingFraction, setInsightTypingFraction] = useState(0);
  const [insightTextComplete, setInsightTextComplete] = useState(false);
  const [postTextElapsedMs, setPostTextElapsedMs] = useState(0);
  const [isHoldingToRead, setIsHoldingToRead] = useState(false);
  const [greetingCheckedKey, setGreetingCheckedKey] = useState<string | null>(null);
  const [activeGreeting, setActiveGreeting] = useState<{
    userKey: string;
    prefix: string;
    username: string;
  } | null>(null);

  const bootMinMs = useMemo(() => {
    const prefs = loadBootVisualPrefs();
    return typeof prefs.minLoadingMs === 'number' ? Math.max(0, prefs.minLoadingMs) : 3500;
  }, []);

  const handleInsightComplete = useCallback(() => {
    setInsightTypingFraction(1);
    setInsightTextComplete(true);
  }, []);

  // Delay countdown runs strictly AFTER insight text finishes typing and pauses while user presses & holds
  useEffect(() => {
    if (!insightTextComplete) return;
    if (bootMinMs <= 0) {
      if (!isHoldingToRead) {
        setBootMinElapsed(true);
      }
      return;
    }
    if (isHoldingToRead) return;
    if (postTextElapsedMs >= bootMinMs) {
      setBootMinElapsed(true);
      return;
    }

    let lastTick = Date.now();
    const interval = window.setInterval(() => {
      const now = Date.now();
      const delta = Math.max(0, now - lastTick);
      lastTick = now;
      setPostTextElapsedMs((prev) => {
        const next = Math.min(bootMinMs, prev + delta);
        if (next >= bootMinMs) {
          setBootMinElapsed(true);
        }
        return next;
      });
    }, 50);
    return () => window.clearInterval(interval);
  }, [insightTextComplete, isHoldingToRead, postTextElapsedMs, bootMinMs]);

  const bootProgressPercent = useMemo(() => {
    const authPart = !loading ? 25 : 10;
    const userPart = isGuest || !hasSessionToken || Boolean(dbUser) ? 15 : 0;
    const textPart = Math.round(insightTypingFraction * 35);
    const waitPart =
      bootMinMs <= 0
        ? insightTextComplete
          ? 25
          : 0
        : Math.round((Math.min(postTextElapsedMs, bootMinMs) / bootMinMs) * 25);
    return Math.min(100, authPart + userPart + textPart + waitPart);
  }, [loading, isGuest, hasSessionToken, dbUser, insightTypingFraction, insightTextComplete, postTextElapsedMs, bootMinMs]);

  const readyForWorkspace =
    !loading && bootMinElapsed && !isHoldingToRead && (isGuest || (hasSessionToken && Boolean(dbUser)));

  const [localProfileTick, setLocalProfileTick] = useState(0);
  useEffect(() => {
    const syncLocal = () => setLocalProfileTick((n) => n + 1);
    window.addEventListener(LOCAL_USER_PROFILE_UPDATED_EVENT, syncLocal);
    return () => window.removeEventListener(LOCAL_USER_PROFILE_UPDATED_EVENT, syncLocal);
  }, []);

  const resolvedGreetingName = useMemo(() => {
    if (isGuest) {
      return resolveLocalGreetingUsername('guest', 'Guest');
    }
    const displayName = dbUser?.displayName?.trim();
    const accountFallback =
      (displayName && displayName !== 'Student' ? displayName : '') ||
      dbUser?.username?.trim() ||
      firebaseUser?.displayName?.trim() ||
      dbUser?.email?.split('@')[0]?.trim() ||
      'Scholar';
    return resolveLocalGreetingUsername(userKey, accountFallback);
  }, [
    isGuest,
    userKey,
    localProfileTick,
    dbUser?.displayName,
    dbUser?.username,
    dbUser?.email,
    firebaseUser?.displayName,
  ]);

  useLayoutEffect(() => {
    if (!readyForWorkspace) {
      setGreetingCheckedKey(null);
      setActiveGreeting(null);
      return;
    }
    if (greetingCheckedKey === userKey) return;

    const now = new Date();
    setGreetingCheckedKey(userKey);
    if (shouldShowReturnGreeting(userKey, now)) {
      const { prefix } = getTimeOfDayGreeting(now);
      setActiveGreeting({
        userKey,
        prefix,
        username: resolvedGreetingName,
      });
    } else {
      markVisitGreetingSeen(userKey, now);
    }
  }, [readyForWorkspace, greetingCheckedKey, userKey, resolvedGreetingName]);

  // Refresh the active visit timestamp only during real visible user activity (never on beforeunload)
  useEffect(() => {
    if (!readyForWorkspace || activeGreeting) return;
    let lastRecordedAt = Date.now();
    const recordActiveVisit = () => {
      if (document.visibilityState !== 'visible') return;
      const nowMs = Date.now();
      if (nowMs - lastRecordedAt < 2 * 60 * 1000) return;
      lastRecordedAt = nowMs;
      markVisitGreetingSeen(userKey, new Date(nowMs));
    };

    window.addEventListener('pointerdown', recordActiveVisit, { passive: true });
    window.addEventListener('keydown', recordActiveVisit, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', recordActiveVisit);
      window.removeEventListener('keydown', recordActiveVisit);
    };
  }, [readyForWorkspace, activeGreeting, userKey]);

  const clearHoverIntentTimer = useCallback(() => {
    if (hoverIntentTimerRef.current !== null) {
      window.clearTimeout(hoverIntentTimerRef.current);
      hoverIntentTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearHoverIntentTimer(), [clearHoverIntentTimer]);

  useEffect(() => {
    if (isGuest || !dbUser?.uid) {
      setEncNoticeAck(true);
      return;
    }
    try {
      const dbAck = getHydratedWorkspaceState<string>(userKey, 'enc_notice_ack');
      if (dbAck === '1') {
        setEncNoticeAck(true);
        return;
      }
      setEncNoticeAck(localStorage.getItem(`asan_enc_notice_ack_${dbUser.uid}`) === '1');
    } catch {
      setEncNoticeAck(false);
    }
  }, [isGuest, dbUser?.uid, userKey]);

  const dismissEncryptionNotice = () => {
    setEncNoticeAck(true);
    if (!isGuest && dbUser?.uid) {
      try {
        localStorage.setItem(`asan_enc_notice_ack_${dbUser.uid}`, '1');
      } catch {
        // ignore storage errors
      }
      saveWorkspaceStateToDb(userKey, 'enc_notice_ack', '1', { isGuest: false });
    }
  };

  useEffect(() => {
    const onUpdateAvailable = (evt: Event) => {
      const detail = (evt as CustomEvent<{ buildId?: string; version?: string }>).detail;
      setAvailableAppUpdate({
        buildId: detail?.buildId || '',
        version: detail?.version || 'latest',
      });
    };
    window.addEventListener('asan:update-available', onUpdateAvailable);
    return () => window.removeEventListener('asan:update-available', onUpdateAvailable);
  }, []);

  const handleApplyAppUpdate = async () => {
    setApplyingAppUpdate(true);
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(
          regs.map(async (r) => {
            if (r.waiting) r.waiting.postMessage({ type: 'SKIP_WAITING' });
            await r.unregister().catch(() => false);
          })
        );
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
      }
    } catch {
      // fallback reload anyway
    }
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('_asan_v', availableAppUpdate?.buildId || String(Date.now()));
    window.location.replace(nextUrl.toString());
  };

  const handleStartSidebarResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = desktopSidebarWidth;
    setIsResizingSidebar(true);
    const prevCursor = document.body.style.cursor;
    document.body.style.cursor = 'col-resize';

    const onMove = (ev: PointerEvent) => {
      const next = Math.max(204, Math.min(480, Math.round(startW + (ev.clientX - startX))));
      setDesktopSidebarWidth(next);
    };
    const onUp = () => {
      setIsResizingSidebar(false);
      document.body.style.cursor = prevCursor;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const skipPinnedInitialSaveRef = useRef(true);
  useEffect(() => {
    if (skipPinnedInitialSaveRef.current) {
      skipPinnedInitialSaveRef.current = false;
      return;
    }
    try {
      localStorage.setItem(PINNED_APPS_STORAGE_KEY, JSON.stringify(pinnedAppIds));
    } catch {
      // ignore storage quota errors
    }
    saveWorkspaceStateToDb(userKey, 'pinned_apps', pinnedAppIds, { isGuest });
  }, [pinnedAppIds, userKey, isGuest]);

  const applySidenavViewMode = useCallback(
    (mode: SidenavViewMode) => {
      setSidenavViewMode(mode);
      saveSidenavViewMode(userKey, mode);
      setThumbnailHoverExpanded(false);
      setCollapsedHoverReveal(false);
      if (mode === 'collapsed') {
        setDesktopSidebarOpen(false);
        setDesktopSidenavDimActive(false);
      } else {
        setDesktopSidebarOpen(true);
        setSidenavAnimNonce((n) => n + 1);
        setDesktopSidenavDimActive(false);
      }
    },
    [userKey, isGuest]
  );

  const [hideFullscreenExit, setHideFullscreenExit] = useState<boolean>(() =>
    loadHideFullscreenExit(userKey)
  );
  const [fullscreenShortcutToast, setFullscreenShortcutToast] = useState(false);

  const requestChromeBrowserFullscreen = useCallback(() => {
    if (typeof document === 'undefined') return;
    try {
      const rootEl = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
        msRequestFullscreen?: () => Promise<void> | void;
      };
      if (!document.fullscreenElement) {
        if (typeof rootEl.requestFullscreen === 'function') {
          void Promise.resolve(rootEl.requestFullscreen()).catch(() => {});
        } else if (typeof rootEl.webkitRequestFullscreen === 'function') {
          rootEl.webkitRequestFullscreen();
        } else if (typeof rootEl.msRequestFullscreen === 'function') {
          rootEl.msRequestFullscreen();
        }
      }
    } catch {
      // ignore sandbox/iFrame restrictions gracefully
    }
  }, []);

  const exitChromeBrowserFullscreen = useCallback(() => {
    if (typeof document === 'undefined') return;
    try {
      const docWithVendor = document as Document & {
        webkitExitFullscreen?: () => Promise<void> | void;
        webkitFullscreenElement?: Element | null;
      };
      if (document.fullscreenElement || docWithVendor.webkitFullscreenElement) {
        if (typeof document.exitFullscreen === 'function') {
          void Promise.resolve(document.exitFullscreen()).catch(() => {});
        } else if (typeof docWithVendor.webkitExitFullscreen === 'function') {
          docWithVendor.webkitExitFullscreen();
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const enterAppFullscreen = useCallback(() => {
    requestChromeBrowserFullscreen();
    setMobileMenuOpen(false);
    setBellOpen(false);
    setSearchOpen(false);
    setDesktopSidenavDimActive(false);
    setThumbnailHoverExpanded(false);
    setCollapsedHoverReveal(false);
    setAppFullscreen(true);
    if (loadHideFullscreenExit(userKey)) {
      setFullscreenShortcutToast(true);
    }
  }, [requestChromeBrowserFullscreen, userKey]);

  const exitAppFullscreen = useCallback(() => {
    exitChromeBrowserFullscreen();
    setFullscreenShortcutToast(false);
    setAppFullscreen(false);
  }, [exitChromeBrowserFullscreen]);

  const toggleAppFullscreen = useCallback(() => {
    if (appFullscreen) {
      exitAppFullscreen();
    } else {
      enterAppFullscreen();
    }
  }, [appFullscreen, enterAppFullscreen, exitAppFullscreen]);

  useEffect(() => {
    if (!fullscreenShortcutToast) return;
    const tid = window.setTimeout(() => setFullscreenShortcutToast(false), 3800);
    return () => window.clearTimeout(tid);
  }, [fullscreenShortcutToast]);

  useEffect(() => {
    const onFullscreenChange = () => {
      const docWithVendor = document as Document & {
        webkitFullscreenElement?: Element | null;
      };
      const isNativeFs = Boolean(
        document.fullscreenElement || docWithVendor.webkitFullscreenElement
      );
      if (!isNativeFs && appFullscreen) {
        setAppFullscreen(false);
        setFullscreenShortcutToast(false);
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
    };
  }, [appFullscreen]);

  useEffect(() => {
    setAppShortcuts(loadAppShortcuts(userKey));
    setGeneralActionShortcuts(loadGeneralActionShortcuts(userKey));
    setSuperNavHoverPrefs(loadSuperNavHoverPrefs(userKey));
    setSidenavPrefs(loadSidenavPrefs(userKey));
    setHideFullscreenExit(loadHideFullscreenExit(userKey));
    const nextMode = loadSidenavViewMode(userKey);
    setSidenavViewMode(nextMode);
    setThumbnailHoverExpanded(false);
    setCollapsedHoverReveal(false);
    setDesktopSidebarOpen(nextMode !== 'collapsed');
    if (nextMode === 'fixed') {
      setDesktopSidenavDimActive(false);
    }
  }, [userKey]);

  useEffect(() => {
    if (!isGuest && dbUser?.uid) {
      void hydrateWorkspaceStatesFromDb(userKey, false);
    }
  }, [isGuest, dbUser?.uid, userKey]);

  useEffect(() => {
    const onShortcutUpdate = () => {
      setAppShortcuts(loadAppShortcuts(userKey));
      setGeneralActionShortcuts(loadGeneralActionShortcuts(userKey));
      setSuperNavHoverPrefs(loadSuperNavHoverPrefs(userKey));
      setSidenavPrefs(loadSidenavPrefs(userKey));
    };
    const onHideFsUpdate = () => {
      setHideFullscreenExit(loadHideFullscreenExit(userKey));
    };
    const onSidenavViewModeUpdate = () => {
      const nextMode = loadSidenavViewMode(userKey);
      setSidenavViewMode(nextMode);
      setThumbnailHoverExpanded(false);
      setCollapsedHoverReveal(false);
      setDesktopSidebarOpen(nextMode !== 'collapsed');
      setDesktopSidenavDimActive(false);
      if (nextMode !== 'collapsed') {
        setSidenavAnimNonce((n) => n + 1);
      }
    };
    const onWorkspaceStatesHydrated = () => {
      onShortcutUpdate();
      onSidenavViewModeUpdate();
      onHideFsUpdate();
      setPinnedAppIds(loadPinnedApps());
      if (!isGuest && dbUser?.uid) {
        const dbAck = getHydratedWorkspaceState<string>(userKey, 'enc_notice_ack');
        if (dbAck === '1') setEncNoticeAck(true);
      }
    };
    window.addEventListener(SHORTCUT_UPDATED_EVENT, onShortcutUpdate);
    window.addEventListener(GENERAL_ACTION_SHORTCUT_EVENT, onShortcutUpdate);
    window.addEventListener(SUPERNAV_HOVER_PREFS_UPDATED_EVENT, onShortcutUpdate);
    window.addEventListener(SIDENAV_PREFS_UPDATED_EVENT, onShortcutUpdate);
    window.addEventListener(SIDENAV_VIEW_MODE_UPDATED_EVENT, onSidenavViewModeUpdate);
    window.addEventListener(HIDE_FULLSCREEN_EXIT_UPDATED_EVENT, onHideFsUpdate);
    window.addEventListener(WORKSPACE_STATES_HYDRATED_EVENT, onWorkspaceStatesHydrated);
    window.addEventListener('storage', onShortcutUpdate);
    return () => {
      window.removeEventListener(SHORTCUT_UPDATED_EVENT, onShortcutUpdate);
      window.removeEventListener(GENERAL_ACTION_SHORTCUT_EVENT, onShortcutUpdate);
      window.removeEventListener(SUPERNAV_HOVER_PREFS_UPDATED_EVENT, onShortcutUpdate);
      window.removeEventListener(SIDENAV_PREFS_UPDATED_EVENT, onShortcutUpdate);
      window.removeEventListener(SIDENAV_VIEW_MODE_UPDATED_EVENT, onSidenavViewModeUpdate);
      window.removeEventListener(HIDE_FULLSCREEN_EXIT_UPDATED_EVENT, onHideFsUpdate);
      window.removeEventListener(WORKSPACE_STATES_HYDRATED_EVENT, onWorkspaceStatesHydrated);
      window.removeEventListener('storage', onShortcutUpdate);
    };
  }, [userKey, isGuest, dbUser?.uid]);

  // Study Workspace State
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [notebooks, setNotebooks] = useState<StudyNotebook[]>([]);
  const [notePages, setNotePages] = useState<StudyNotePage[]>([]);
  const [exams, setExams] = useState<ExamScheduleItem[]>([]);
  const [countdowns, setCountdowns] = useState<ExamCountdownItem[]>([]);
  const [studyLogs, setStudyLogs] = useState<StudyLogItem[]>([]);
  const [studyMaterials, setStudyMaterials] = useState<StudyMaterialItem[]>([]);
  const [materialPurchases, setMaterialPurchases] = useState<MaterialPurchaseItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [messages, setMessages] = useState<InAppMessageItem[]>([]);
  const [toolUsers, setToolUsers] = useState<ToolUserSummary[]>([]);
  const [blueprints, setBlueprints] = useState<ExamBlueprintItem[]>([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [devToolsModalOpen, setDevToolsModalOpen] = useState(false);

  useEffect(() => {
    if (!isDevAccount) {
      setDevToolsModalOpen(false);
      return;
    }
    const handleDevToolsShortcut = (e: KeyboardEvent) => {
      if (
        !e.ctrlKey &&
        !e.metaKey &&
        e.altKey &&
        e.shiftKey &&
        (e.code === 'KeyC' || e.key.toLowerCase() === 'c')
      ) {
        e.preventDefault();
        setDevToolsModalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleDevToolsShortcut);
    return () => window.removeEventListener('keydown', handleDevToolsShortcut);
  }, [isDevAccount]);

  const [navTransition, setNavTransition] = useState<{
    phase: 'exiting' | 'entering';
    targetLabel: string;
    style: LoadingScreenStyle;
    effect: TransitionEffectStyle;
    primaryColor?: string;
    secondaryColor?: string;
  } | null>(null);
  const transitionTimersRef = useRef<number[]>([]);

  const clearTransitionTimers = useCallback(() => {
    for (const tid of transitionTimersRef.current) {
      window.clearTimeout(tid);
    }
    transitionTimersRef.current = [];
  }, []);

  useEffect(() => () => clearTransitionTimers(), [clearTransitionTimers]);

  const [cardsEntering, setCardsEntering] = useState(false);
  const cardsEnterTimerRef = useRef<number | null>(null);
  useEffect(() => {
    if (cardsEnterTimerRef.current) {
      window.clearTimeout(cardsEnterTimerRef.current);
    }
    setCardsEntering(true);
    cardsEnterTimerRef.current = window.setTimeout(() => {
      setCardsEntering(false);
      cardsEnterTimerRef.current = null;
    }, 450);
    return () => {
      if (cardsEnterTimerRef.current) {
        window.clearTimeout(cardsEnterTimerRef.current);
      }
    };
  }, [section]);

  const activeLoadingStyle = ((dbUser?.loadingScreenStyle || 'tech-circles') as LoadingScreenStyle);
  const activeTransitionEffect = (
    dbUser?.gatewayTransitions === false
      ? 'none'
      : ((dbUser?.transitionEffect || 'gateway-zoom') as TransitionEffectStyle)
  );
  const activeLoadingPrimaryColor =
    dbUser?.loadingEffectColor || dbUser?.visualEffectColor || '';
  const activeLoadingSecondaryColor =
    dbUser?.loadingEffectSecondaryColor || dbUser?.visualEffectSecondaryColor || '';

  const [customizationPreview, setCustomizationPreview] = useState<{
    style: LoadingScreenStyle;
    effect: TransitionEffectStyle;
    flipCardMode?: FlipCardContentMode;
    primaryColor?: string;
    secondaryColor?: string;
    targetLabel: string;
    remainingSec: number;
  } | null>(null);
  const customizationPreviewTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!customizationPreview) return;
    const intervalId = window.setInterval(() => {
      setCustomizationPreview((prev) => {
        if (!prev) return null;
        if (prev.remainingSec <= 1) return null;
        return { ...prev, remainingSec: prev.remainingSec - 1 };
      });
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [Boolean(customizationPreview)]);

  useEffect(() => {
    if (!isGuest && dbUser) {
      const currentBoot = loadBootVisualPrefs();
      saveBootVisualPrefs({
        ...currentBoot,
        loadingScreenStyle: dbUser.loadingScreenStyle || 'tech-circles',
        transitionEffect: dbUser.transitionEffect || 'gateway-zoom',
        gatewayTransitions: dbUser.gatewayTransitions !== false,
        visualEffectColor: dbUser.visualEffectColor || '',
        visualEffectSecondaryColor: dbUser.visualEffectSecondaryColor || '',
        loadingEffectColor: dbUser.loadingEffectColor || '',
        loadingEffectSecondaryColor: dbUser.loadingEffectSecondaryColor || '',
      });
    }
  }, [
    isGuest,
    dbUser?.loadingScreenStyle,
    dbUser?.transitionEffect,
    dbUser?.gatewayTransitions,
    dbUser?.visualEffectColor,
    dbUser?.visualEffectSecondaryColor,
    dbUser?.loadingEffectColor,
    dbUser?.loadingEffectSecondaryColor,
  ]);

  const navigateWithGateway = useCallback(
    (
      id: NavSection,
      forcePreviewOrOverride:
        | boolean
        | {
            style?: LoadingScreenStyle;
            effect?: TransitionEffectStyle;
            flipCardMode?: FlipCardContentMode;
            primaryColor?: string;
            secondaryColor?: string;
            previewLabel?: string;
            minDurationMs?: number;
          } = false
    ) => {
      setMobileMenuOpen(false);
      setBellOpen(false);
      setSearchOpen(false);

      const override =
        typeof forcePreviewOrOverride === 'object' && forcePreviewOrOverride !== null
          ? forcePreviewOrOverride
          : null;
      const forcePreview = Boolean(forcePreviewOrOverride);
      const resolvedStyle = override?.style || activeLoadingStyle;
      const requestedEffect = override?.effect || activeTransitionEffect;

      const effectToRun: TransitionEffectStyle = forcePreview
        ? requestedEffect === 'none'
          ? 'gateway-zoom'
          : requestedEffect
        : activeTransitionEffect;

      const resolvedPrimary =
        override?.primaryColor !== undefined ? override.primaryColor : activeLoadingPrimaryColor;
      const resolvedSecondary =
        override?.secondaryColor !== undefined
          ? override.secondaryColor
          : activeLoadingSecondaryColor;

      // Enforce at least 5 seconds full preview for any Settings customization preview,
      // regardless of user's loading duration preferences or reduced-motion setting.
      if (forcePreview) {
        clearTransitionTimers();
        setNavTransition(null);
        if (customizationPreviewTimerRef.current) {
          window.clearTimeout(customizationPreviewTimerRef.current);
        }
        const previewMs = Math.max(5000, override?.minDurationMs ?? 5000);
        const seconds = Math.ceil(previewMs / 1000);
        setCustomizationPreview({
          style: resolvedStyle,
          effect: effectToRun,
          flipCardMode: override?.flipCardMode,
          primaryColor: resolvedPrimary,
          secondaryColor: resolvedSecondary,
          targetLabel: override?.previewLabel || SECTION_LABELS[id] || 'Screen Customization',
          remainingSec: seconds,
        });
        customizationPreviewTimerRef.current = window.setTimeout(() => {
          setCustomizationPreview(null);
          customizationPreviewTimerRef.current = null;
        }, previewMs);
        return;
      }

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      const hasCardExitFx =
        !isGuest &&
        Array.isArray(dbUser?.cardAnimations) &&
        dbUser.cardAnimations.some((s) => s.startsWith('exit-'));

      if (
        id === section ||
        (effectToRun === 'none' && !hasCardExitFx) ||
        prefersReducedMotion
      ) {
        clearTransitionTimers();
        setNavTransition(null);
        ensureDefaultSubView(id);
        setSection(id);
        return;
      }

      clearTransitionTimers();
      setNavTransition({
        phase: 'exiting',
        targetLabel: override?.previewLabel || SECTION_LABELS[id] || 'Loading',
        style: resolvedStyle,
        effect: effectToRun,
        primaryColor: resolvedPrimary,
        secondaryColor: resolvedSecondary,
      });

      const exitDelayMs = hasCardExitFx ? 220 : 115;
      const t1 = window.setTimeout(() => {
        ensureDefaultSubView(id);
        setSection(id);
        setNavTransition({
          phase: 'entering',
          targetLabel: override?.previewLabel || SECTION_LABELS[id] || 'Opening',
          style: resolvedStyle,
          effect: effectToRun,
          primaryColor: resolvedPrimary,
          secondaryColor: resolvedSecondary,
        });
      }, exitDelayMs);

      const t2 = window.setTimeout(() => {
        setNavTransition(null);
      }, exitDelayMs + 155);

      transitionTimersRef.current = [t1, t2];
    },
    [
      activeLoadingPrimaryColor,
      activeLoadingSecondaryColor,
      activeLoadingStyle,
      activeTransitionEffect,
      clearTransitionTimers,
      dbUser?.cardAnimations,
      ensureDefaultSubView,
      isGuest,
      section,
    ]
  );

  // Navbar Search & Bell Popover State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCategory, setSearchCategory] = useState<SearchCategory>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [examLocked, setExamLocked] = useState(() => isGlobalExamLockActive());
  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const bellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const syncExamLock = () => {
      const locked = isGlobalExamLockActive();
      setExamLocked(locked);
      if (locked) setBellOpen(false);
    };
    window.addEventListener(EXAM_LOCK_EVENT, syncExamLock);
    return () => window.removeEventListener(EXAM_LOCK_EVENT, syncExamLock);
  }, []);

  useEffect(() => {
    const onNavigateSection = (evt: Event) => {
      const detail = (evt as CustomEvent<{ section?: NavSection; scrollTargetId?: string }>).detail;
      if (!detail?.section || !Object.prototype.hasOwnProperty.call(SECTION_LABELS, detail.section)) {
        return;
      }
      navigateWithGateway(detail.section);
      if (detail.scrollTargetId) {
        window.setTimeout(() => {
          document.getElementById(detail.scrollTargetId!)?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        }, 320);
      }
    };
    const onOpenLinkedLabNotebook = () => {
      navigateWithGateway('whiteboards');
    };
    window.addEventListener('asan-navigate-section', onNavigateSection);
    window.addEventListener('asan:open-linked-lab-notebook', onOpenLinkedLabNotebook);
    return () => {
      window.removeEventListener('asan-navigate-section', onNavigateSection);
      window.removeEventListener('asan:open-linked-lab-notebook', onOpenLinkedLabNotebook);
    };
  }, [navigateWithGateway]);

  const markSingleNotificationRead = useCallback((id: number) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnreadNotifCount((prev) => Math.max(0, prev - 1));
    void apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' }).catch(() => {});
  }, []);

  const markAllBellNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadNotifCount(0);
    if (!isGuest && !examLocked) {
      void apiFetch('/api/notifications/read-all', { method: 'PATCH' }).catch(() => {});
    }
  }, [isGuest, examLocked]);

  // Guard inaccessible routes only AFTER account profile or guest session finishes hydrating
  useEffect(() => {
    if (loading || (!isGuest && !dbUser)) return;
    if (section === 'workspace' && isGuest) {
      setSection('dashboard');
    } else if (section === 'super' && !isSuper) {
      setSection('dashboard');
    } else if (section === 'admin' && !isAdmin) {
      setSection('dashboard');
    } else if (section === 'contributor-console' && !isApprovedContributor) {
      setSection('dashboard');
    }
  }, [loading, isGuest, dbUser, section, isSuper, isAdmin, isApprovedContributor]);

  // Initialize Google Analytics 4 and record SPA section views
  const initialSectionRef = useRef(section);
  initialSectionRef.current = section;

  useEffect(() => {
    void initGoogleAnalytics().then((id) => {
      if (id) {
        const cur = initialSectionRef.current;
        trackGa4PageView(cur, `ASAN-Study_tool — ${SECTION_LABELS[cur]}`);
      }
    });
  }, []);

  useEffect(() => {
    trackGa4PageView(section, `ASAN-Study_tool — ${SECTION_LABELS[section]}`);
    mainScrollRef.current?.scrollTo({ top: 0 });
  }, [section]);

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat) return;
      if (document.body.dataset.recordingShortcut === '1') return;
      if (switchModalOpen) return;
      if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;

      const combo = formatKeyboardEventCombo(e);
      if (!combo) return;

      if (generalActionShortcuts.toggleTheme && combo === generalActionShortcuts.toggleTheme) {
        e.preventDefault();
        toggleTheme();
        return;
      }
      if (generalActionShortcuts.toggleSidebar && combo === generalActionShortcuts.toggleSidebar) {
        e.preventDefault();
        setCollapsedHoverReveal(false);
        setDesktopSidebarOpen((v) => {
          const next = !v;
          if (next) {
            setSidenavAnimNonce((n) => n + 1);
            if (sidenavViewMode !== 'fixed') {
              setDesktopSidenavDimActive(true);
            }
          } else {
            setDesktopSidenavDimActive(false);
          }
          return next;
        });
        return;
      }
      if (e.key === 'Escape' && appFullscreen) {
        e.preventDefault();
        exitAppFullscreen();
        return;
      }
      if (generalActionShortcuts.toggleFullscreen && combo === generalActionShortcuts.toggleFullscreen) {
        e.preventDefault();
        toggleAppFullscreen();
        return;
      }

      let matched: NavSection | null = null;
      for (const [sec, assigned] of Object.entries(appShortcuts) as [NavSection, string | undefined][]) {
        if (assigned === combo) {
          matched = sec;
          break;
        }
      }
      if (!matched) return;

      if (matched === 'super' && !isSuper) return;
      if (matched === 'admin' && !isAdmin) return;
      if (matched === 'contributor-console' && !isApprovedContributor) return;
      if (matched === 'workspace' && isGuest) return;

      e.preventDefault();
      navigateWithGateway(matched);
    };

    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [
    appShortcuts,
    generalActionShortcuts,
    toggleTheme,
    toggleAppFullscreen,
    switchModalOpen,
    isGuest,
    isSuper,
    isAdmin,
    isApprovedContributor,
    navigateWithGateway,
  ]);

  const loadAllStudyData = useCallback(async () => {
    if (isGuest) {
      const guest = loadGuestWorkspace();
      const serverCountdowns = await apiOptionalAuthFetch<ExamCountdownItem[]>(
        '/api/countdowns'
      ).catch(() => []);
      setTasks(guest.tasks);
      setEvents(guest.events);
      setNotebooks(guest.notebooks);
      setNotePages(guest.notePages);
      setExams(guest.exams);
      setCountdowns([...serverCountdowns, ...(guest.countdowns || [])]);
      setStudyLogs(guest.studyLogs);
      setStudyMaterials([]);
      setMaterialPurchases([]);
      setNotifications([]);
      setMessages([]);
      setToolUsers([]);
      setBlueprints([]);
      setUnreadNotifCount(0);
      setDataError(null);
      return;
    }

    if (!dbUser) return;
    setDataLoading(true);
    setDataError(null);
    try {
      const [
        tasksRes,
        eventsRes,
        nbRes,
        examsRes,
        countdownsRes,
        logsRes,
        matRes,
        notifRes,
        msgRes,
        usersRes,
        bpRes,
      ] = await Promise.all([
        apiFetch<StudyTask[]>('/api/tasks'),
        apiFetch<CalendarEventItem[]>('/api/events'),
        apiFetch<{ notebooks: StudyNotebook[]; pages: StudyNotePage[] }>('/api/notebooks'),
        apiFetch<ExamScheduleItem[]>('/api/exams'),
        apiOptionalAuthFetch<ExamCountdownItem[]>('/api/countdowns').catch(() => []),
        apiFetch<StudyLogItem[]>('/api/study-logs'),
        apiFetch<{ materials: StudyMaterialItem[]; purchases?: MaterialPurchaseItem[] }>(
          '/api/study-materials'
        ).catch(() => ({
          materials: [],
          purchases: [],
        })),
        apiFetch<NotificationItem[]>('/api/notifications').catch(() => []),
        apiFetch<InAppMessageItem[]>('/api/messages').catch(() => []),
        apiFetch<ToolUserSummary[]>('/api/tool-users').catch(() => []),
        apiFetch<ExamBlueprintItem[]>('/api/exam-blueprints').catch(() => []),
      ]);
      setTasks(tasksRes);
      setEvents(eventsRes);
      setNotebooks(nbRes.notebooks);
      setNotePages(nbRes.pages);
      setExams(examsRes);
      setCountdowns(countdownsRes);
      setStudyLogs(logsRes);
      setStudyMaterials(matRes.materials || []);
      setMaterialPurchases(matRes.purchases || []);
      setNotifications(notifRes);
      setMessages(msgRes);
      setToolUsers(usersRes);
      setBlueprints(bpRes);
      setUnreadNotifCount(notifRes.filter((n) => !n.isRead).length);
      saveSessionStudySnapshot(userKey, {
        tasks: tasksRes,
        events: eventsRes,
        notebooks: nbRes.notebooks,
        notePages: nbRes.pages,
        exams: examsRes,
        countdowns: countdownsRes,
        studyLogs: logsRes,
        blueprints: bpRes,
      });
    } catch (err) {
      const cached =
        loadSessionStudySnapshot(userKey) || loadLocalStudySnapshot(userKey);
      if (cached && tasks.length === 0 && notePages.length === 0) {
        setTasks(cached.tasks || []);
        setEvents(cached.events || []);
        setNotebooks(cached.notebooks || []);
        setNotePages(cached.notePages || []);
        setExams(cached.exams || []);
        setCountdowns(cached.countdowns || []);
        setStudyLogs(cached.studyLogs || []);
        setBlueprints(cached.blueprints || []);
      }
      setDataError(
        err instanceof Error ? err.message : 'Unable to sync study data from database'
      );
    } finally {
      setDataLoading(false);
    }
  }, [dbUser, isGuest, userKey]);

  const handleSaveAllStudyToLocal = useCallback(() => {
    const payload = {
      tasks,
      events,
      notebooks,
      notePages,
      exams,
      countdowns,
      studyLogs,
      blueprints,
    };
    const okSession = saveSessionStudySnapshot(userKey, payload);
    const okLocal = saveLocalStudySnapshot(userKey, payload);
    return okSession || okLocal;
  }, [userKey, tasks, events, notebooks, notePages, exams, countdowns, studyLogs, blueprints]);

  useEffect(() => {
    if (!isGuest && dbUser) {
      saveSessionStudySnapshot(userKey, {
        tasks,
        events,
        notebooks,
        notePages,
        exams,
        countdowns,
        studyLogs,
        blueprints,
      });
    }
  }, [isGuest, dbUser, userKey, tasks, events, notebooks, notePages, exams, countdowns, studyLogs, blueprints]);

  useEffect(() => {
    if (dbUser || isGuest) {
      void loadAllStudyData();
    }
  }, [dbUser, isGuest, loadAllStudyData]);

  useEffect(() => {
    const handleRefreshStudyData = () => {
      void loadAllStudyData();
    };
    window.addEventListener('asan:refresh-study-data', handleRefreshStudyData);
    window.addEventListener('asan:profile-updated', handleRefreshStudyData);
    return () => {
      window.removeEventListener('asan:refresh-study-data', handleRefreshStudyData);
      window.removeEventListener('asan:profile-updated', handleRefreshStudyData);
    };
  }, [loadAllStudyData]);

  useForumSocket({
    enabled: !isGuest && Boolean(dbUser),
    activeRoomId: null,
    onEvent: (evt) => {
      if (evt.type === 'mail:new') {
        setMessages((prev) => (prev.some((m) => m.id === evt.message.id) ? prev : [evt.message, ...prev]));
      } else if (evt.type === 'points:updated' && dbUser && evt.userId === dbUser.id) {
        void refreshProfile();
      }
    },
  });

  // Close navbar popovers on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Advanced unified search index across all workspace data, notes content, mail, blueprints & users
  const searchResults = useMemo<SearchResultItem[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: SearchResultItem[] = [];

    (Object.keys(SECTION_LABELS) as NavSection[]).forEach((secId) => {
      if (secId === 'super' && !isSuper) return;
      if (secId === 'admin' && !isAdmin) return;
      if (secId === 'contributor-console' && !isApprovedContributor) return;
      if (secId === 'workspace' && isGuest) return;
      const label = SECTION_LABELS[secId];
      if (label.toLowerCase().includes(q) || secId.toLowerCase().includes(q)) {
        results.push({
          id: `sec-${secId}`,
          title: label,
          subtitle: 'App Section',
          section: secId,
          categoryKey: 'sections',
        });
      }
    });

    notebooks.forEach((nb) => {
      if (
        nb.title.toLowerCase().includes(q) ||
        nb.subject.toLowerCase().includes(q)
      ) {
        results.push({
          id: `nb-${nb.id}`,
          title: nb.title,
          subtitle: `Notebook · ${nb.subject}`,
          section: 'notes',
          categoryKey: 'notes',
        });
      }
    });

    notePages.forEach((p) => {
      const titleMatch =
        p.title.toLowerCase().includes(q) ||
        p.sectionName.toLowerCase().includes(q);
      let blockSnippet: string | undefined;
      if (Array.isArray(p.pagesData)) {
        for (const page of p.pagesData) {
          if (page.title && page.title.toLowerCase().includes(q)) {
            blockSnippet = `Page ${page.pageNumber}: ${page.title}`;
            break;
          }
          for (const block of page.blocks || []) {
            if (
              block.type !== 'image' &&
              block.content &&
              block.content.toLowerCase().includes(q)
            ) {
              blockSnippet = `Page ${page.pageNumber}: ${buildSnippet(block.content, q)}`;
              break;
            }
          }
          if (blockSnippet) break;
        }
      }
      if (titleMatch || blockSnippet) {
        results.push({
          id: `note-${p.id}`,
          title: p.title,
          subtitle: `A4 Note · ${p.sectionName}`,
          snippet: blockSnippet,
          section: 'notes',
          categoryKey: 'notes',
        });
      }
    });

    blueprints.forEach((bp) => {
      const syllabusText = Array.isArray(bp.syllabus) ? bp.syllabus.join(', ') : '';
      const haystack = `${bp.subject} ${bp.paperCode} ${bp.examType} ${syllabusText}`.toLowerCase();
      if (haystack.includes(q)) {
        results.push({
          id: `bp-${bp.id}`,
          title: `${bp.subject} (${bp.paperCode})`,
          subtitle: `Exam Master · ${bp.examType} · ${bp.examDate || 'Scheduled'}`,
          snippet: syllabusText.toLowerCase().includes(q)
            ? buildSnippet(syllabusText, q)
            : undefined,
          section: 'calendar',
          categoryKey: 'notes',
        });
      }
    });

    studyMaterials.forEach((m) => {
      const haystack = `${m.title} ${m.subject} ${m.fileName} ${m.uploaderName} ${m.category}`.toLowerCase();
      if (haystack.includes(q)) {
        results.push({
          id: `mat-${m.id}`,
          title: m.title,
          subtitle: `Study Material · ${m.subject} · by ${m.uploaderName}`,
          snippet: m.fileName,
          section: 'study-materials',
          categoryKey: 'notes',
        });
      }
    });

    tasks.forEach((t) => {
      const haystack = `${t.title} ${t.subject} ${t.description} ${t.priority} ${t.status} ${t.dueDate}`.toLowerCase();
      if (haystack.includes(q)) {
        results.push({
          id: `task-${t.id}`,
          title: t.title,
          subtitle: `Task · ${t.subject} · ${t.status.replace('_', ' ')} (${t.priority})`,
          snippet:
            t.description && t.description.toLowerCase().includes(q)
              ? buildSnippet(t.description, q)
              : t.dueDate
                ? `Due ${t.dueDate}`
                : undefined,
          section: 'tasks',
          categoryKey: 'tasks_cal',
        });
      }
    });

    events.forEach((ev) => {
      const haystack = `${ev.title} ${ev.category} ${ev.notes} ${ev.eventDate} ${ev.eventTime}`.toLowerCase();
      if (haystack.includes(q)) {
        results.push({
          id: `ev-${ev.id}`,
          title: ev.title,
          subtitle: `Calendar · ${ev.eventDate} ${ev.eventTime || ''} · ${ev.category}`,
          snippet:
            ev.notes && ev.notes.toLowerCase().includes(q)
              ? buildSnippet(ev.notes, q)
              : undefined,
          section: 'calendar',
          categoryKey: 'tasks_cal',
        });
      }
    });

    exams.forEach((ex) => {
      const haystack = `${ex.subject} ${ex.examType} ${ex.customExamType} ${ex.paperName} ${ex.seatingTime}`.toLowerCase();
      if (haystack.includes(q)) {
        results.push({
          id: `exam-${ex.id}`,
          title: `${ex.subject} (${ex.examType === 'Other' ? ex.customExamType : ex.examType})`,
          subtitle: `Exam Timer · ${ex.writingMinutes}m writing${ex.paperName ? ` · ${ex.paperName}` : ''}`,
          section: 'timers',
          categoryKey: 'tasks_cal',
        });
      }
    });

    studyLogs.forEach((log) => {
      if (
        log.label.toLowerCase().includes(q) ||
        log.mode.toLowerCase().includes(q)
      ) {
        results.push({
          id: `log-${log.id}`,
          title: log.label || 'Focus Session',
          subtitle: `Study Log · ${log.mode} · ${Math.round(log.durationSeconds / 60)}m`,
          section: 'timers',
          categoryKey: 'tasks_cal',
        });
      }
    });

    messages.forEach((msg) => {
      const haystack = `${msg.subject} ${msg.body} ${msg.senderUsername} ${msg.senderEmail} ${msg.recipientSummary} ${msg.attachmentTitle}`.toLowerCase();
      if (haystack.includes(q)) {
        results.push({
          id: `msg-${msg.id}`,
          title: msg.subject || '(No Subject)',
          subtitle: `Tool Mail · @${msg.senderUsername || msg.senderEmail} -> ${msg.recipientSummary || msg.visibility}`,
          snippet: msg.body ? buildSnippet(msg.body, q) : undefined,
          section: 'messages',
          categoryKey: 'mail_alerts',
        });
      }
    });

    notifications.forEach((n) => {
      const haystack = `${n.title} ${n.message} ${n.senderLabel} ${n.type}`.toLowerCase();
      if (haystack.includes(q)) {
        results.push({
          id: `notif-${n.id}`,
          title: n.title,
          subtitle: `Notification · ${n.senderLabel}`,
          snippet: n.message ? buildSnippet(n.message, q) : undefined,
          section: 'notifications',
          categoryKey: 'mail_alerts',
        });
      }
    });

    toolUsers.forEach((u) => {
      const haystack = `${u.displayName} ${u.username} ${u.shortUid} ${u.email} ${u.role}`.toLowerCase();
      if (haystack.includes(q)) {
        results.push({
          id: `user-${u.id}`,
          title: `${u.displayName} (@${u.username})`,
          subtitle: `User · UID ${u.shortUid} · ${u.role.toUpperCase()}`,
          snippet: u.email,
          section: 'messages',
          categoryKey: 'users',
        });
      }
    });

    return results;
  }, [
    searchQuery,
    isSuper,
    isAdmin,
    isApprovedContributor,
    isGuest,
    notebooks,
    notePages,
    blueprints,
    studyMaterials,
    tasks,
    events,
    exams,
    studyLogs,
    messages,
    notifications,
    toolUsers,
  ]);

  const filteredSearchResults = useMemo(() => {
    const base =
      searchCategory === 'all'
        ? searchResults
        : searchResults.filter((r) => r.categoryKey === searchCategory);
    return base.slice(0, 18);
  }, [searchResults, searchCategory]);

  const canUseCustomFx = !isGuest && Boolean(dbUser?.visualEffectColor);
  const defaultThemeSidenavVars: React.CSSProperties = useMemo(
    () =>
      canUseCustomFx
        ? buildVisualEffectCssVars(dbUser?.visualEffectColor, dbUser?.visualEffectSecondaryColor, theme)
        : ({
            '--asan-fx-primary': theme === 'dark' ? '#38bdf8' : '#2563eb',
            '--asan-fx-glow':
              theme === 'dark' ? 'rgba(56, 189, 248, 0.45)' : 'rgba(37, 99, 235, 0.34)',
            '--asan-fx-glow-soft':
              theme === 'dark' ? 'rgba(56, 189, 248, 0.24)' : 'rgba(37, 99, 235, 0.2)',
          } as React.CSSProperties),
    [canUseCustomFx, dbUser?.visualEffectColor, dbUser?.visualEffectSecondaryColor, theme]
  );
  const shellFxStyle = canUseCustomFx
    ? buildVisualEffectCssVars(dbUser?.visualEffectColor, dbUser?.visualEffectSecondaryColor, theme)
    : undefined;

  if (loading || !bootMinElapsed || isHoldingToRead) {
    return (
      <TechnicalLoadingScreen
        styleVariant={dbUser?.loadingScreenStyle}
        primaryColor={activeLoadingPrimaryColor}
        secondaryColor={activeLoadingSecondaryColor}
        insightOverride={bootInsight}
        skipInsightTypewriter={insightTextComplete}
        progressPercent={bootProgressPercent}
        onInsightProgress={setInsightTypingFraction}
        onInsightComplete={handleInsightComplete}
        isHoldingToRead={isHoldingToRead}
        onHoldChange={setIsHoldingToRead}
      >
        {bootMinElapsed && loading ? (
          <div className="mx-auto flex max-w-xl items-center justify-between gap-2.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 px-3.5 py-1.5 text-xs shadow-sm whitespace-nowrap overflow-x-auto no-scrollbar">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-500 shrink-0" />
              Restoring session…
            </span>
            <button
              type="button"
              onClick={continueFreeGuest}
              className="rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              Guest Mode
            </button>
          </div>
        ) : undefined}
      </TechnicalLoadingScreen>
    );
  }

  if (!hasSessionToken && !isGuest) {
    return <AuthGate />;
  }

  // Wait cleanly for account data hydration without showing a partial Free/Basic state or mentioning backend internals
  if (!isGuest && hasSessionToken && !dbUser) {
    const isDelayedWake =
      dbStatus === 'connecting' || dbStatus === 'offline' || dbWaitSeconds >= 2;
    return (
      <TechnicalLoadingScreen
        insightOverride={bootInsight}
        skipInsightTypewriter={insightTextComplete}
        progressPercent={bootProgressPercent}
        onInsightProgress={setInsightTypingFraction}
        onInsightComplete={handleInsightComplete}
        isHoldingToRead={isHoldingToRead}
        onHoldChange={setIsHoldingToRead}
      >
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 px-3.5 py-1.5 text-xs shadow-sm whitespace-nowrap overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2 min-w-0">
            {dbStatus === 'offline' ? (
              <WifiOff className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            ) : (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-500 shrink-0" />
            )}
            <span className="truncate font-medium text-slate-800 dark:text-slate-100">
              {dbStatus === 'offline'
                ? 'Offline'
                : isDelayedWake
                  ? `Server waking up${dbWaitSeconds > 0 ? ` (${dbWaitSeconds}s)` : ''}`
                  : 'Syncing account'}
              {firebaseUser?.email ? ` · ${firebaseUser.email}` : ''}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isDelayedWake && (
              <button
                type="button"
                onClick={() => void retryDbConnection()}
                className="inline-flex items-center gap-1 rounded-full bg-sky-600 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-sky-700"
              >
                <RefreshCw className="h-3 w-3" />
                Retry
              </button>
            )}
            <button
              type="button"
              onClick={continueFreeGuest}
              className="rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              Guest
            </button>
            {isDelayedWake && (
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="rounded-full border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
              >
                Sign Out
              </button>
            )}
          </div>
        </div>
      </TechnicalLoadingScreen>
    );
  }

  if (greetingCheckedKey !== userKey) {
    return (
      <TechnicalLoadingScreen
        styleVariant={dbUser?.loadingScreenStyle}
        primaryColor={activeLoadingPrimaryColor}
        secondaryColor={activeLoadingSecondaryColor}
        insightOverride={bootInsight}
        skipInsightTypewriter={insightTextComplete}
        progressPercent={100}
        onInsightProgress={setInsightTypingFraction}
        onInsightComplete={handleInsightComplete}
        isHoldingToRead={isHoldingToRead}
        onHoldChange={setIsHoldingToRead}
      />
    );
  }

  if (activeGreeting) {
    return (
      <TypewriterGreetingOverlay
        prefix={activeGreeting.prefix}
        username={activeGreeting.username}
        onComplete={() => {
          markVisitGreetingSeen(activeGreeting.userKey);
          setActiveGreeting(null);
        }}
      />
    );
  }

  const handleNavClick = (id: NavSection) => {
    navigateWithGateway(id);
  };

  const availableTools = ALL_TOOLS_CATALOG.filter(
    (item) => !isGuest || item.id !== 'workspace'
  );
  // Preserve exact user-dragged order stored in pinnedAppIds
  const pinnedTools = pinnedAppIds
    .map((id) => availableTools.find((item) => item.id === id))
    .filter((item): item is AppCatalogEntry => Boolean(item));

  const togglePinnedApp = (id: NavSection) => {
    setPinnedAppIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const reorderPinnedApps = (sourceId: NavSection, targetId: NavSection) => {
    if (sourceId === targetId) return;
    setPinnedAppIds((prev) => {
      const fromIdx = prev.indexOf(sourceId);
      const toIdx = prev.indexOf(targetId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const movePinnedApp = (id: NavSection, dir: -1 | 1) => {
    setPinnedAppIds((prev) => {
      const idx = prev.indexOf(id);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const hasSectionAccess = (() => {
    if (
      section === 'specialized-calculators' ||
      section === 'pdf-tool' ||
      section === 'my-schedules' ||
      section === 'motion-3d'
    ) {
      return isProOrAdmin;
    }
    if (
      section === 'chemistry-lab' ||
      section === 'physics-lab' ||
      section === 'computer-lab'
    ) {
      return !isGuest && effectivePlan === 'elite';
    }
    return true;
  })();

  const activeSuperMenu = hasSectionAccess ? SUPERNAV_MENUS[section] : undefined;
  const isSuperNavSplit = Boolean(activeSuperMenu);
  const desktopCompactAppsRail =
    sidenavViewMode === 'thumbnail'
      ? !thumbnailHoverExpanded || (isSuperNavSplit && !forceExpandAppsRail)
      : isSuperNavSplit && !forceExpandAppsRail;
  const desktopCompactSecondaryPane =
    isSuperNavSplit &&
    (forceExpandAppsRail || (sidenavViewMode === 'thumbnail' && !thumbnailHoverExpanded));
  const activeToolEntry = availableTools.find((item) => item.id === section);
  const isActiveToolPinned = Boolean(
    activeToolEntry && pinnedTools.some((item) => item.id === activeToolEntry.id)
  );
  const effectiveDesktopSidebarWidth =
    sidenavViewMode === 'thumbnail' && !thumbnailHoverExpanded
      ? isSuperNavSplit
        ? 122
        : 68
      : isSuperNavSplit
        ? Math.max(306, desktopSidebarWidth + 50)
        : desktopSidebarWidth;

  const renderSidebarContent = (forMobileDrawer = false) => {
    const compactAppsRail = forMobileDrawer
      ? isSuperNavSplit && !forceExpandAppsRail
      : desktopCompactAppsRail;
    const compactSecondaryPane = forMobileDrawer
      ? isSuperNavSplit && forceExpandAppsRail
      : desktopCompactSecondaryPane;
    return (
    <div className="flex h-full w-full overflow-hidden bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      {/* Left Pane: Primary Apps Rail (collapses to Icon Thumbnail Rail in Thumbnail Mode or when a SuperNav app is active) */}
      <div
        onMouseEnter={() => {
          clearHoverIntentTimer();
          if (isSuperNavSplit && compactAppsRail && superNavHoverPrefs.hoverBackToOpenPrimary) {
            hoverIntentTimerRef.current = window.setTimeout(() => {
              setForceExpandAppsRail(true);
            }, 75);
          }
        }}
        onMouseLeave={clearHoverIntentTimer}
        className={`flex h-full flex-col overflow-hidden asan-drawer-ease ${
          compactAppsRail
            ? 'w-[66px] shrink-0 items-center bg-slate-50/75 dark:bg-slate-950/65'
            : isSuperNavSplit
              ? 'flex-1 min-w-0'
              : 'w-full'
        } ${isSuperNavSplit ? 'border-r border-slate-200 dark:border-slate-800' : ''}`}
      >
        <div className={`shrink-0 ${compactAppsRail ? 'px-1.5 pt-4 pb-2 w-full flex flex-col items-center gap-2' : 'px-4 pt-5 pb-3 w-full'}`}>
          {compactAppsRail ? (
            <>
              <button
                type="button"
                onClick={() => handleNavClick('dashboard')}
                title="ASAN-Study_tool — Go to Dashboard"
                aria-label="Go to Dashboard"
                className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
              >
                <img
                  src="/pwa-192x192.png"
                  alt="ASAN-Study_tool"
                  className="h-7 w-7 rounded-md object-cover shadow-xs"
                />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (sidenavViewMode === 'thumbnail' && !thumbnailHoverExpanded) {
                    setThumbnailHoverExpanded(true);
                  }
                  if (isSuperNavSplit) {
                    setForceExpandAppsRail(true);
                  }
                }}
                title="Expand app names"
                aria-label="Expand app names"
                className="flex h-7 w-9 items-center justify-center rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                <ChevronsRight className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <div className="flex items-center justify-between gap-2 px-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/pwa-192x192.png"
                  alt="ASAN-Study_tool"
                  className="h-7 w-7 rounded-md object-cover shadow-xs shrink-0"
                />
                <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap truncate">
                  ASAN-Study_tool
                </span>
              </div>
              {isSuperNavSplit ? (
                <button
                  type="button"
                  onClick={() => setForceExpandAppsRail(false)}
                  title="Reduce apps pane to icon thumbnails"
                  aria-label="Reduce apps pane to icon thumbnails"
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors shrink-0"
                >
                  <ChevronsLeft className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDesktopSidebarOpen(false);
                    setMobileMenuOpen(false);
                  }}
                  title="Collapse sidebar"
                  aria-label="Collapse sidebar"
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors shrink-0"
                >
                  <PanelLeftClose className="h-4 w-4 hidden lg:block" />
                  <X className="h-4 w-4 lg:hidden" />
                </button>
              )}
            </div>
          )}
        </div>

        <nav
          className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain py-1 space-y-1 w-full ${
            compactAppsRail ? 'asan-rail-scroll px-1 flex flex-col items-center' : 'asan-scroll px-4'
          }`}
          aria-label="Main navigation"
        >
          {/* Always present: Dashboard & All Apps */}
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            title="Dashboard"
            aria-label="Dashboard"
            className={
              compactAppsRail
                ? `flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                    section === 'dashboard'
                      ? 'bg-blue-50 text-blue-600 ring-1 ring-blue-500/40 dark:bg-blue-950/70 dark:text-cyan-300 dark:ring-cyan-400/40'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`
                : `flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    section === 'dashboard'
                      ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`
            }
          >
            {compactAppsRail ? (
              <LayoutDashboard className="h-4.5 w-4.5" />
            ) : (
              <span className="flex items-center gap-3 min-w-0">
                <LayoutDashboard
                  className={`h-4 w-4 shrink-0 ${
                    section === 'dashboard' ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">Dashboard</span>
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleNavClick('all-apps')}
            title={`All Apps (${pinnedTools.length}/${availableTools.length})`}
            aria-label="All Apps"
            className={
              compactAppsRail
                ? `flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                    section === 'all-apps'
                      ? 'bg-blue-50 text-blue-600 ring-1 ring-blue-500/40 dark:bg-blue-950/70 dark:text-cyan-300 dark:ring-cyan-400/40'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`
                : `flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    section === 'all-apps'
                      ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`
            }
          >
            {compactAppsRail ? (
              <LayoutGrid className="h-4.5 w-4.5" />
            ) : (
              <>
                <span className="flex items-center gap-3 min-w-0">
                  <LayoutGrid
                    className={`h-4 w-4 shrink-0 ${
                      section === 'all-apps' ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">All Apps</span>
                </span>
                <span className="text-[10px] font-medium text-slate-400 tabular-nums">
                  {pinnedTools.length}/{availableTools.length}
                </span>
              </>
            )}
          </button>

          {compactAppsRail ? (
            <div className="my-1.5 w-7 border-t border-slate-200 dark:border-slate-800 shrink-0" />
          ) : (
            pinnedTools.length > 0 && (
              <div className="pt-2 pb-1 px-3 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <span>Pinned Apps</span>
              </div>
            )
          )}

          {pinnedTools.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            const lockedElite = Boolean(item.eliteOnly && effectivePlan !== 'elite');
            const lockedPro = Boolean(item.proOnly && !isProOrAdmin);
            if (compactAppsRail) {
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  title={`${item.label}${item.eliteOnly ? ' (ELITE)' : item.proOnly ? ' (PRO)' : ''}`}
                  aria-label={item.label}
                  className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                    active
                      ? 'bg-blue-50 text-blue-600 ring-1 ring-blue-500/45 shadow-xs dark:bg-blue-950/75 dark:text-cyan-300 dark:ring-cyan-400/45'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-4.5 w-4.5" />
                  {item.id === 'notifications' && unreadNotifCount > 0 && !examLocked && (
                    <span className="absolute right-0.5 top-0.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-blue-600 px-1 text-[9px] font-bold text-white tabular-nums">
                      {unreadNotifCount}
                    </span>
                  )}
                </button>
              );
            }
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`group flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'notifications' && unreadNotifCount > 0 && !examLocked && (
                  <span className="rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                    {unreadNotifCount}
                  </span>
                )}
                {item.eliteOnly && (
                  <span
                    className={
                      lockedElite
                        ? 'text-[10px] font-semibold text-blue-900 dark:text-cyan-400'
                        : 'asan-elite-badge rounded px-1.5 py-0.5 text-[9px]'
                    }
                  >
                    ELITE
                  </span>
                )}
                {item.proOnly && !item.eliteOnly && (
                  <span
                    className={
                      lockedPro
                        ? 'text-[10px] font-semibold text-indigo-500 dark:text-indigo-400'
                        : 'asan-pro-badge rounded px-1.5 py-0.5 text-[9px]'
                    }
                  >
                    PRO
                  </span>
                )}
              </button>
            );
          })}

          {/* Show currently open tool icon thumbnail if launched from Dashboard / All Apps and not currently pinned */}
          {activeToolEntry && !isActiveToolPinned && (
            compactAppsRail ? (
              <>
                <div className="my-1 w-6 border-t border-slate-200 dark:border-slate-800 shrink-0" />
                <button
                  type="button"
                  onClick={() => handleNavClick(activeToolEntry.id)}
                  title={`${activeToolEntry.label} (Open)`}
                  aria-label={activeToolEntry.label}
                  className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-500/45 shadow-xs dark:bg-blue-950/75 dark:text-cyan-300 dark:ring-cyan-400/45"
                >
                  <activeToolEntry.icon className="h-4.5 w-4.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => handleNavClick(activeToolEntry.id)}
                className="flex w-full items-center justify-between gap-2 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 px-3 py-2 text-sm font-medium whitespace-nowrap"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <activeToolEntry.icon className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                  <span className="truncate">{activeToolEntry.label}</span>
                </span>
              </button>
            )
          )}

          {isApprovedContributor && (
            <button
              type="button"
              onClick={() => handleNavClick('contributor-console')}
              title="Contributors' Console"
              aria-label="Contributors' Console"
              className={
                compactAppsRail
                  ? `flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                      section === 'contributor-console'
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500/40 dark:bg-emerald-950/70 dark:text-emerald-300'
                        : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30'
                    }`
                  : `flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                      section === 'contributor-console'
                        ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-emerald-50/60 dark:hover:bg-emerald-950/30 hover:text-emerald-900 dark:hover:text-emerald-200'
                    }`
              }
            >
              {compactAppsRail ? (
                <FolderUp className="h-4.5 w-4.5" />
              ) : (
                <span className="flex items-center gap-3 min-w-0">
                  <FolderUp
                    className={`h-4 w-4 shrink-0 ${
                      section === 'contributor-console'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  />
                  <span className="truncate">Contributors&apos; Console</span>
                </span>
              )}
            </button>
          )}

          {isSuper && (
            <button
              type="button"
              onClick={() => handleNavClick('super')}
              title="Super Console"
              aria-label="Super Console"
              className={
                compactAppsRail
                  ? `flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                      section === 'super'
                        ? 'bg-violet-50 text-violet-700 ring-1 ring-violet-500/40 dark:bg-violet-950/70 dark:text-violet-300'
                        : 'text-violet-600 dark:text-violet-400 hover:bg-violet-50/70 dark:hover:bg-violet-950/30'
                    }`
                  : `flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                      section === 'super'
                        ? 'bg-violet-50 text-violet-900 dark:bg-violet-950/60 dark:text-violet-300'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-violet-50/70 dark:hover:bg-violet-950/30 hover:text-violet-900 dark:hover:text-violet-200'
                    }`
              }
            >
              {compactAppsRail ? (
                <Crown className="h-4.5 w-4.5" />
              ) : (
                <>
                  <span className="flex items-center gap-3 min-w-0">
                    <Crown
                      className={`h-4 w-4 shrink-0 ${
                        section === 'super'
                          ? 'text-violet-700 dark:text-violet-400'
                          : 'text-violet-600 dark:text-violet-400'
                      }`}
                    />
                    <span className="truncate">Super Console</span>
                  </span>
                  <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                    SUPER
                  </span>
                </>
              )}
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => handleNavClick('admin')}
              title="Admin Console"
              aria-label="Admin Console"
              className={
                compactAppsRail
                  ? `flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                      section === 'admin'
                        ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-500/40 dark:bg-amber-950/70 dark:text-amber-300'
                        : 'text-amber-600 dark:text-amber-400 hover:bg-amber-50/70 dark:hover:bg-amber-950/30'
                    }`
                  : `flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                      section === 'admin'
                        ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-amber-50/60 dark:hover:bg-amber-950/30 hover:text-amber-900 dark:hover:text-amber-200'
                    }`
              }
            >
              {compactAppsRail ? (
                <ShieldCheck className="h-4.5 w-4.5" />
              ) : (
                <span className="flex items-center gap-3 min-w-0">
                  <ShieldCheck
                    className={`h-4 w-4 shrink-0 ${
                      section === 'admin'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  />
                  <span className="truncate">Admin Console</span>
                </span>
              )}
            </button>
          )}
        </nav>

        <div
          className={`shrink-0 border-t border-slate-100 dark:border-slate-800 w-full ${
            compactAppsRail
              ? 'px-1.5 pt-2.5 pb-3 flex flex-col items-center gap-1.5'
              : 'space-y-3 px-4 pt-3 pb-4'
          }`}
        >
          <nav
            className={compactAppsRail ? 'flex flex-col items-center gap-1' : 'space-y-1'}
            aria-label="Information navigation"
          >
            {SECONDARY_NAV.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  title={item.label}
                  aria-label={item.label}
                  className={
                    compactAppsRail
                      ? `flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                          active
                            ? 'bg-slate-200/80 text-slate-900 dark:bg-slate-800 dark:text-white'
                            : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                        }`
                      : `flex w-full items-center gap-3 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
                            : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                        }`
                  }
                >
                  <Icon className={compactAppsRail ? 'h-4 w-4' : 'h-3.5 w-3.5 shrink-0'} />
                  {!compactAppsRail && <span>{item.label}</span>}
                </button>
              );
            })}

            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className={
                compactAppsRail
                  ? 'flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors'
                  : 'flex w-full items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors'
              }
            >
              {compactAppsRail ? (
                theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4 text-slate-500" />
                )
              ) : (
                <>
                  <span className="flex items-center gap-3">
                    {theme === 'dark' ? (
                      <Sun className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                    ) : (
                      <Moon className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    )}
                    <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
                  </span>
                  <span className="text-[10px] uppercase tracking-wider text-slate-400">
                    {theme === 'dark' ? 'ON' : 'OFF'}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={toggleAppFullscreen}
              title={`App Fullscreen (${generalActionShortcuts.toggleFullscreen || 'Alt+Shift+F'})`}
              aria-label="Enter App Fullscreen"
              className={
                compactAppsRail
                  ? 'flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors'
                  : 'flex w-full items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors'
              }
            >
              {compactAppsRail ? (
                <Maximize2 className="h-4 w-4 text-slate-500 dark:text-slate-300" />
              ) : (
                <>
                  <span className="flex items-center gap-3">
                    <Maximize2 className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                    <span>App Fullscreen</span>
                  </span>
                  <span className="text-[10px] uppercase tracking-wider text-slate-400">
                    FULL
                  </span>
                </>
              )}
            </button>
          </nav>

          {!forMobileDrawer && !compactAppsRail && (
            <div className="hidden lg:grid grid-cols-3 gap-1 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/50 p-1">
              {(
                [
                  { id: 'fixed', label: 'Fix' },
                  { id: 'thumbnail', label: 'Thumbnails' },
                  { id: 'collapsed', label: 'Collapse' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => applySidenavViewMode(m.id)}
                  title={`Sidemenu mode: ${m.label}`}
                  className={`rounded-md px-1.5 py-1 text-[10px] font-semibold transition-colors ${
                    sidenavViewMode === m.id
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {compactAppsRail ? (
            isGuest ? (
              <button
                type="button"
                onClick={exitGuestToSignIn}
                title="Free Tier · Sign In"
                aria-label="Sign in"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white hover:bg-blue-700"
              >
                <LogIn className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSwitchModalOpen(true)}
                title={`${dbUser?.displayName || 'Account'} · Switch or Sign Out`}
                aria-label="Account Switch"
                className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full hover:bg-slate-200/60 dark:hover:bg-slate-800"
              >
                {dbUser && (
                  <UserAvatarBadge
                    name={dbUser.displayName || firebaseUser?.displayName || 'Student'}
                    photoUrl={dbUser.photoUrl}
                    plan={dbUser.plan}
                    role={dbUser.role}
                    contributorApproved={dbUser.contributorApproved}
                    visualEffects={dbUser.eliteVisualEffects !== false}
                    ringStyle={dbUser.eliteRingStyle}
                    effectColor={dbUser.visualEffectColor}
                    effectSecondaryColor={dbUser.visualEffectSecondaryColor}
                    size="sm"
                  />
                )}
              </button>
            )
          ) : isGuest ? (
            <div className="asan-user-info-card flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2.5">
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Free Tier (Local)
                </div>
                <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  10 Notes · 150 Tasks max
                </div>
              </div>
              <button
                type="button"
                onClick={exitGuestToSignIn}
                title="Sign in with Google or Password"
                aria-label="Sign in"
                className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700 shrink-0"
              >
                <LogIn className="h-3 w-3" />
                Sign In
              </button>
            </div>
          ) : (
            <div className="asan-user-info-card rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {dbUser && (
                    <UserAvatarBadge
                      name={dbUser.displayName || firebaseUser?.displayName || 'Student'}
                      photoUrl={dbUser.photoUrl}
                      plan={dbUser.plan}
                      role={dbUser.role}
                      contributorApproved={dbUser.contributorApproved}
                      visualEffects={dbUser.eliteVisualEffects !== false}
                      ringStyle={dbUser.eliteRingStyle}
                      effectColor={dbUser.visualEffectColor}
                      effectSecondaryColor={dbUser.visualEffectSecondaryColor}
                      size="sm"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {dbUser?.displayName || firebaseUser?.displayName || 'Student'}
                    </div>
                    <div className="truncate text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {dbUser?.shortUid ? `${dbUser.shortUid} · ` : ''}
                      {effectivePlan.toUpperCase()}
                      {isSuper ? ' · SUPER' : dbUser?.role === 'admin' ? ' · ADMIN' : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSwitchModalOpen(true)}
                    title="Switch Account"
                    aria-label="Switch Account"
                    className="rounded-md p-1.5 text-slate-500 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-700 hover:text-blue-600 dark:hover:text-blue-400"
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={signOutUser}
                    title="Sign out"
                    aria-label="Sign out"
                    className="rounded-md p-1.5 text-slate-500 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-700 hover:text-red-600 dark:hover:text-red-400"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 border-t border-slate-200/70 dark:border-slate-700 pt-1.5">
                <span className="truncate">
                  @{dbUser?.username} ·{' '}
                  {authMode === 'password' ? 'Password Auth' : 'Google Auth'}
                </span>
                <button
                  type="button"
                  onClick={() => setSwitchModalOpen(true)}
                  className="font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0 ml-2"
                >
                  Switch
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Pane: Contextual Active App Side Menu (or docked strip when Primary Rail is expanded) */}
      {activeSuperMenu && (
        <div
          key={`${activeSuperMenu.appId}-${compactSecondaryPane ? 'strip' : 'open'}`}
          onMouseEnter={() => {
            clearHoverIntentTimer();
            if (isSuperNavSplit && forceExpandAppsRail && superNavHoverPrefs.hoverToOpenSecondary) {
              hoverIntentTimerRef.current = window.setTimeout(() => {
                setForceExpandAppsRail(false);
              }, 75);
            }
          }}
          onMouseLeave={clearHoverIntentTimer}
          className={`flex h-full flex-col overflow-hidden bg-white dark:bg-slate-900 asan-drawer-ease ${
            compactSecondaryPane
              ? 'w-[54px] shrink-0 items-center bg-slate-50/75 dark:bg-slate-950/65 asan-drawer-panel-in'
              : `flex-1 min-w-0 ${sidenavAnimClass} asan-drawer-panel-in`
          }`}
        >
          {compactSecondaryPane ? (
            <div className="flex h-full w-full flex-col items-center justify-between py-3 px-1">
              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (sidenavViewMode === 'thumbnail') setThumbnailHoverExpanded(true);
                    setForceExpandAppsRail(false);
                  }}
                  title={`Open ${activeSuperMenu.title} menu`}
                  aria-label={`Open ${activeSuperMenu.title} menu`}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-cyan-400 transition-colors"
                >
                  <ChevronsLeft className="h-3.5 w-3.5" />
                </button>
                {activeToolEntry && (
                  <button
                    type="button"
                    onClick={() => {
                      if (sidenavViewMode === 'thumbnail') setThumbnailHoverExpanded(true);
                      setForceExpandAppsRail(false);
                    }}
                    title={`Open ${activeSuperMenu.title} menu`}
                    aria-label={activeSuperMenu.title}
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-cyan-300"
                  >
                    <activeToolEntry.icon className="h-4 w-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (sidenavViewMode === 'thumbnail') setThumbnailHoverExpanded(true);
                  setForceExpandAppsRail(false);
                }}
                title={`Click or hover to open ${activeSuperMenu.title} menu`}
                className="flex-1 flex items-center justify-center px-1 text-[10px] font-bold uppercase tracking-widest text-slate-400 hover:text-blue-600 dark:hover:text-cyan-400 [writing-mode:vertical-rl] rotate-180 select-none"
              >
                {activeSuperMenu.title}
              </button>

              <button
                type="button"
                onClick={() => {
                  setDesktopSidebarOpen(false);
                  setMobileMenuOpen(false);
                }}
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
              >
                <PanelLeftClose className="h-4 w-4 hidden lg:block" />
                <X className="h-4 w-4 lg:hidden" />
              </button>
            </div>
          ) : (
            <>
              <div className="shrink-0 flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 px-3.5 pt-4 pb-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {activeSuperMenu.title}
                    </h2>
                    {activeToolEntry?.eliteOnly && (
                      <span className="asan-elite-badge rounded px-1.5 py-0.5 text-[9px] shrink-0">
                        ELITE
                      </span>
                    )}
                    {activeToolEntry?.proOnly && !activeToolEntry?.eliteOnly && (
                      <span className="asan-pro-badge rounded px-1.5 py-0.5 text-[9px] shrink-0">
                        PRO
                      </span>
                    )}
                  </div>
                  {activeSuperMenu.subtitle && (
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {activeSuperMenu.subtitle}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDesktopSidebarOpen(false);
                    setMobileMenuOpen(false);
                  }}
                  title="Collapse SuperNav"
                  aria-label="Collapse SuperNav"
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors shrink-0"
                >
                  <PanelLeftClose className="h-4 w-4 hidden lg:block" />
                  <X className="h-4 w-4 lg:hidden" />
                </button>
              </div>

              <nav
                className="asan-scroll flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-2.5 py-3 space-y-3"
                aria-label={`${activeSuperMenu.title} sub-navigation`}
              >
                {(() => {
                  const groups: { title: string; items: typeof activeSuperMenu.items }[] = [];
                  for (const item of activeSuperMenu.items) {
                    const gName = item.group || '';
                    const last = groups[groups.length - 1];
                    if (!last || last.title !== gName) {
                      groups.push({ title: gName, items: [item] });
                    } else {
                      last.items.push(item);
                    }
                  }
                  return groups.map((grp, gIdx) => (
                    <div key={`${grp.title || 'grp'}-${gIdx}`} className="space-y-1">
                      {grp.title && (
                        <div className="px-2 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          {grp.title}
                        </div>
                      )}
                      {grp.items.map((subItem) => {
                        const SubIcon = subItem.icon;
                        const active = isSubItemActive(activeSuperMenu.appId, subItem.id);
                        return (
                          <button
                            key={subItem.id}
                            type="button"
                            onClick={() => {
                              setAppSubView(activeSuperMenu.appId, subItem.id);
                              setMobileMenuOpen(false);
                            }}
                            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                              active
                                ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-300'
                                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            <SubIcon
                              className={`h-4 w-4 shrink-0 ${
                                active
                                  ? 'text-blue-600 dark:text-cyan-400'
                                  : 'text-slate-400 dark:text-slate-500'
                              }`}
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-semibold leading-tight">
                                {subItem.label}
                              </span>
                              {subItem.shortHint && (
                                <span className="block truncate text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                                  {subItem.shortHint}
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ));
                })()}
              </nav>

              {activeToolEntry && (
                <div className="shrink-0 border-t border-slate-100 dark:border-slate-800 p-2.5 flex items-center justify-between gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => togglePinnedApp(activeToolEntry.id)}
                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-medium transition-colors ${
                      isActiveToolPinned
                        ? 'border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-cyan-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isActiveToolPinned ? (
                      <>
                        <PinOff className="h-3.5 w-3.5" />
                        Pinned
                      </>
                    ) : (
                      <>
                        <Pin className="h-3.5 w-3.5" />
                        Pin App
                      </>
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
    );
  };

  const sidenavAnimClass = `asan-sidenav-anim-${sidenavPrefs.animation || 'slide'}`;
  const sidenavEdgeGlowClass = !sidenavPrefs.glowEnabled
    ? ''
    : sidenavPrefs.glowIntensity === 'subtle'
      ? 'asan-sidenav-edge-glow-subtle'
      : sidenavPrefs.glowIntensity === 'vivid'
        ? 'asan-sidenav-edge-glow-vivid'
        : 'asan-sidenav-edge-glow';
  // Keep background dimming active strictly for thumbnail hover or collapsed states — never when menu is fixed on page
  const showDesktopDimOverlay =
    sidenavPrefs.dimBackground &&
    desktopSidebarOpen &&
    sidenavViewMode !== 'fixed' &&
    (sidenavViewMode === 'collapsed' ||
      collapsedHoverReveal ||
      thumbnailHoverExpanded ||
      desktopSidenavDimActive);

  const activeCardAnims =
    !isGuest && dbUser
      ? dbUser.cardAnimations && Array.isArray(dbUser.cardAnimations)
        ? dbUser.cardAnimations
        : effectivePlan === 'elite' && dbUser.eliteVisualEffects !== false
          ? ['glow', 'shine']
          : []
      : [];
  const cardAnimClasses = activeCardAnims
    .map((id) => `asan-anim-${id}`)
    .join(' ');
  const cardLifecycleClass =
    navTransition?.phase === 'exiting'
      ? 'asan-cards-exiting'
      : cardsEntering
        ? 'asan-cards-entering'
        : '';

  const densityClass =
    !isGuest && dbUser?.uiDensity === 'compact' ? 'asan-density-compact' : '';
  const fontStyleClass =
    !isGuest && dbUser?.fontStyle === 'serif'
      ? 'asan-font-serif'
      : !isGuest && dbUser?.fontStyle === 'mono'
        ? 'asan-font-mono'
        : '';
  const radiusClass =
    !isGuest && dbUser?.cardRadius === 'standard'
      ? 'asan-radius-standard'
      : !isGuest && dbUser?.cardRadius === 'sharp'
        ? 'asan-radius-sharp'
        : '';

  return (
    <div
      style={shellFxStyle}
      className={`asan-app-shell h-dvh w-full bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex overflow-hidden ${
        effectivePlan === 'elite' && dbUser?.eliteVisualEffects !== false
          ? 'asan-plan-elite'
          : effectivePlan === 'pro'
          ? 'asan-plan-pro'
          : ''
      } ${cardAnimClasses} ${cardLifecycleClass} ${densityClass} ${fontStyleClass} ${radiusClass}`}
    >
      {/* Desktop Dimming Backdrop strictly for Thumbnail Hover or Collapsed Reveal/Open */}
      {!appFullscreen && showDesktopDimOverlay && (
        <div
          aria-hidden="true"
          onClick={() => {
            setDesktopSidenavDimActive(false);
            setThumbnailHoverExpanded(false);
            if (forceExpandAppsRail) setForceExpandAppsRail(false);
            if (sidenavViewMode === 'collapsed' || collapsedHoverReveal) {
              setDesktopSidebarOpen(false);
              setCollapsedHoverReveal(false);
            }
          }}
          style={{
            left: `${effectiveDesktopSidebarWidth}px`,
            backgroundColor: `rgba(15, 23, 42, ${sidenavPrefs.dimOpacity})`,
          }}
          className="no-print hidden lg:block fixed inset-y-0 right-0 z-20 backdrop-blur-[1.5px] transition-opacity duration-300"
        />
      )}

      {/* Left-Edge Hover Reveal Hotzone when Desktop Sidemenu is Collapsed */}
      {!appFullscreen && !desktopSidebarOpen && (
        <div
          onMouseEnter={() => {
            clearHoverIntentTimer();
            hoverIntentTimerRef.current = window.setTimeout(() => {
              setCollapsedHoverReveal(true);
              setDesktopSidebarOpen(true);
              setSidenavAnimNonce((n) => n + 1);
              if (sidenavViewMode !== 'fixed') {
                setDesktopSidenavDimActive(true);
              }
            }, 60);
          }}
          onMouseLeave={clearHoverIntentTimer}
          title="Hover to reveal sidemenu"
          className="no-print hidden lg:block fixed left-0 top-14 bottom-0 w-2.5 z-30 cursor-e-resize hover:bg-blue-500/20 transition-colors"
        />
      )}

      {/* Smooth Collapsible, Thumbnail-Shrinkable & Resizable Desktop SuperNav Drawer */}
      {!appFullscreen && (
        <aside
          style={{
            ...defaultThemeSidenavVars,
            '--app-sidebar-w': `${effectiveDesktopSidebarWidth}px`,
          } as React.CSSProperties}
          onMouseEnter={() => {
            clearHoverIntentTimer();
            if (sidenavViewMode === 'thumbnail' && desktopSidebarOpen) {
              hoverIntentTimerRef.current = window.setTimeout(() => {
                setThumbnailHoverExpanded(true);
                if (sidenavPrefs.dimBackground) {
                  setDesktopSidenavDimActive(true);
                }
              }, 45);
            } else if (sidenavViewMode !== 'fixed' && sidenavPrefs.dimBackground && desktopSidebarOpen) {
              setDesktopSidenavDimActive(true);
            }
          }}
          onMouseLeave={() => {
            clearHoverIntentTimer();
            setDesktopSidenavDimActive(false);
            if (sidenavViewMode === 'thumbnail') {
              setThumbnailHoverExpanded(false);
            }
            if (collapsedHoverReveal) {
              setCollapsedHoverReveal(false);
              setDesktopSidebarOpen(false);
            }
            if (isSuperNavSplit && forceExpandAppsRail && superNavHoverPrefs.hoverToOpenSecondary) {
              hoverIntentTimerRef.current = window.setTimeout(() => {
                setForceExpandAppsRail(false);
              }, 110);
            }
          }}
          className={`relative z-30 no-print hidden lg:block shrink-0 h-full overflow-hidden border-r border-slate-200 dark:border-slate-800 ${
            desktopSidebarOpen ? sidenavEdgeGlowClass : ''
          } ${
            isResizingSidebar
              ? 'transition-none select-none'
              : 'asan-drawer-ease will-change-[width,opacity]'
          } ${
            desktopSidebarOpen
              ? 'lg:w-[var(--app-sidebar-w)] opacity-100 pointer-events-auto'
              : 'lg:w-0 opacity-0 pointer-events-none'
          }`}
          aria-hidden={!desktopSidebarOpen}
        >
          <div
            key={`desktop-sidenav-${desktopSidebarOpen ? sidenavAnimNonce : 'closed'}`}
            style={{ width: 'var(--app-sidebar-w)' }}
            className={`h-full shrink-0 asan-drawer-ease ${
              desktopSidebarOpen ? sidenavAnimClass : 'opacity-0 pointer-events-none'
            }`}
          >
            {renderSidebarContent(false)}
          </div>
          {desktopSidebarOpen && !(sidenavViewMode === 'thumbnail' && !thumbnailHoverExpanded) && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize navigation sidebar"
              title="Drag to resize sidebar · Double-click to reset width"
              onPointerDown={handleStartSidebarResize}
              onDoubleClick={() => setDesktopSidebarWidth(256)}
              className="absolute top-0 right-0 bottom-0 w-1.5 cursor-col-resize z-20 flex items-center justify-center group hover:bg-blue-500/30 active:bg-blue-500/50 transition-colors"
            >
              <div className="w-0.5 h-10 rounded-full bg-slate-300 dark:bg-slate-700 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          )}
        </aside>
      )}

      {/* Smooth Slide/Zoom/Bounce/Elastic Mobile SuperNav Drawer */}
      {!appFullscreen && (
        <div
          className={`no-print fixed inset-0 z-50 flex lg:hidden transition-opacity duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            mobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
          aria-hidden={!mobileMenuOpen}
        >
          <div
            style={{
              backgroundColor: sidenavPrefs.dimBackground
                ? `rgba(15, 23, 42, ${sidenavPrefs.dimOpacity})`
                : 'rgba(15, 23, 42, 0.14)',
            }}
            className={`fixed inset-0 transition-[opacity,backdrop-filter] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
              mobileMenuOpen
                ? sidenavPrefs.dimBackground
                  ? 'opacity-100 backdrop-blur-[2px]'
                  : 'opacity-100 backdrop-blur-0'
                : 'opacity-0 backdrop-blur-0'
            }`}
            onClick={() => setMobileMenuOpen(false)}
          />
          <div
            key={`mobile-sidenav-${mobileMenuOpen ? sidenavAnimNonce : 'closed'}`}
            style={defaultThemeSidenavVars}
            className={`relative z-10 h-full border-r border-slate-200 dark:border-slate-800 ${
              isSuperNavSplit ? 'w-[88vw] max-w-[340px]' : 'w-64'
            } ${mobileMenuOpen ? `${sidenavAnimClass} ${sidenavEdgeGlowClass} shadow-2xl` : '-translate-x-full opacity-90 shadow-none'}`}
          >
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex flex-1 flex-col min-w-0 min-h-0 h-full overflow-hidden">
        {/* Top Navbar: Breadcrumb | Advanced Search | Theme Toggle + Notifications + Switch/Plan */}
        {!appFullscreen && (
        <header className="no-print shrink-0 z-30 flex flex-wrap items-center justify-between gap-2 sm:gap-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 sm:px-6 py-2 sm:py-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 sm:flex-initial">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen((v) => {
                  const next = !v;
                  if (next) setSidenavAnimNonce((n) => n + 1);
                  return next;
                });
              }}
              className="lg:hidden min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setCollapsedHoverReveal(false);
                setDesktopSidebarOpen((v) => {
                  const next = !v;
                  if (next) {
                    setSidenavAnimNonce((n) => n + 1);
                    if (sidenavViewMode !== 'fixed') {
                      setDesktopSidenavDimActive(true);
                    }
                  } else {
                    setDesktopSidenavDimActive(false);
                  }
                  return next;
                });
              }}
              className="hidden lg:inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              title={desktopSidebarOpen ? 'Hide Sidebar' : 'Show Sidebar'}
              aria-label={desktopSidebarOpen ? 'Hide Sidebar' : 'Show Sidebar'}
            >
              {desktopSidebarOpen ? (
                <PanelLeftClose className="h-4 w-4" />
              ) : (
                <PanelLeftOpen className="h-4 w-4" />
              )}
            </button>
            <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400 min-w-0 truncate">
              <img
                src="/pwa-192x192.png"
                alt=""
                className="hidden sm:block h-6 w-6 rounded-md object-cover shrink-0"
              />
              <span className="hidden sm:inline font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                ASAN-Study_tool
              </span>
              <span className="hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 dark:text-white truncate">
                {SECTION_LABELS[section]}
              </span>
            </div>
          </div>

          {/* Center Collapsible Advanced Global Search */}
          <div ref={searchRef} className="relative flex items-center justify-end sm:justify-center min-w-0">
            {!searchOpen && !searchQuery.trim() ? (
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(true);
                  window.setTimeout(() => searchInputRef.current?.focus(), 20);
                }}
                aria-label="Open search"
                title="Search notes, tasks, mail, @users, UID..."
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shrink-0"
              >
                <Search className="h-4 w-4" />
              </button>
            ) : (
              <div className="relative w-56 sm:w-72 md:w-80 transition-all">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setSearchQuery('');
                      setSearchOpen(false);
                    } else if (e.key === 'Enter' && filteredSearchResults.length > 0) {
                      e.preventDefault();
                      handleNavClick(filteredSearchResults[0].section);
                      setSearchQuery('');
                      setSearchOpen(false);
                    }
                  }}
                  placeholder="Search notes, tasks, mail, @users, UID..."
                  className="w-full rounded-lg border border-blue-500/70 bg-white dark:bg-slate-800 pl-9 pr-8 py-1.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchOpen(false);
                  }}
                  aria-label="Collapse search"
                  title="Close search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {searchOpen && searchQuery.trim().length > 0 && (
              <div className="fixed inset-x-3 top-14 sm:absolute sm:inset-x-auto sm:left-0 sm:right-0 sm:top-full mt-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg overflow-hidden z-40">
                <div className="flex flex-wrap items-center gap-1 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-[11px]">
                  {(
                    [
                      { id: 'all', label: `All (${searchResults.length})` },
                      { id: 'notes', label: 'Notes & Materials' },
                      { id: 'tasks_cal', label: 'Tasks & Exams' },
                      { id: 'mail_alerts', label: 'Mail & Alerts' },
                      { id: 'users', label: 'Users' },
                      { id: 'sections', label: 'Sections' },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSearchCategory(cat.id)}
                      className={`rounded-md px-2 py-1 font-medium transition-colors ${
                        searchCategory === cat.id
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {filteredSearchResults.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                    No matching items found for &ldquo;{searchQuery}&rdquo; in this category.
                  </div>
                ) : (
                  <div className="asan-scroll divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto overscroll-contain">
                    {filteredSearchResults.map((res) => (
                      <button
                        key={res.id}
                        type="button"
                        onClick={() => {
                          handleNavClick(res.section);
                          setSearchQuery('');
                        }}
                        className="flex w-full items-start justify-between gap-2 px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {res.title}
                          </div>
                          <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {res.subtitle}
                          </div>
                          {res.snippet && (
                            <div className="truncate text-[11px] text-blue-700/90 dark:text-blue-400">
                              {res.snippet}
                            </div>
                          )}
                        </div>
                        <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400 shrink-0 pt-0.5">
                          Open
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: App Docs + Theme Toggle + Notification Bell + Switch + Points/Plan CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <AppGuideButton
              appId={section}
              compact
              onOpenExtendedDocs={
                [
                  'computer-lab',
                  'physics-lab',
                  'chemistry-lab',
                  'motion-3d',
                  'pdf-tool',
                  'whiteboards',
                  'notes',
                ].includes(section)
                  ? () => setAppSubView(section, 'docs')
                  : undefined
              }
              extendedLabel={
                section === 'computer-lab' ? 'Computer Lab Java Guide' : 'Open Docs View'
              }
            />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-600 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={toggleAppFullscreen}
              aria-label="Enter App Fullscreen"
              title={`App Fullscreen (${generalActionShortcuts.toggleFullscreen || 'Alt+Shift+F'})`}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-600 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              <Maximize2 className="h-4 w-4" />
            </button>

            <div ref={bellRef} className="relative">
              <button
                type="button"
                disabled={examLocked}
                onClick={() => {
                  if (examLocked) return;
                  setBellOpen((prev) => {
                    const next = !prev;
                    if (next && !isGuest && unreadNotifCount > 0) {
                      markAllBellNotificationsRead();
                    }
                    return next;
                  });
                }}
                aria-label={examLocked ? 'Notifications muted during Exam Mode' : 'Notifications'}
                title={examLocked ? 'Notifications muted during Exam Mode' : 'Notifications'}
                className={`relative rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 ${
                  examLocked
                    ? 'text-amber-600 dark:text-amber-400 opacity-70 cursor-not-allowed'
                    : 'text-slate-600 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900'
                }`}
              >
                {examLocked ? <BellOff className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
                {unreadNotifCount > 0 && !examLocked && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white tabular-nums">
                    {unreadNotifCount}
                  </span>
                )}
              </button>

              {bellOpen && !examLocked && (
                <div className="fixed inset-x-3 top-14 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full mt-2 sm:w-80 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg z-40 overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-4 py-2.5 gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Notifications
                    </span>
                    <div className="flex items-center gap-2.5">
                      {notifications.some((n) => !n.isRead) && (
                        <button
                          type="button"
                          onClick={markAllBellNotificationsRead}
                          className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleNavClick('notifications')}
                        className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Send / View All
                      </button>
                    </div>
                  </div>
                  {isGuest ? (
                    <div className="p-4 text-xs text-slate-500 dark:text-slate-400 space-y-2">
                      <p>Sign in to send and receive real-time study notifications.</p>
                      <button
                        type="button"
                        onClick={exitGuestToSignIn}
                        className="rounded-md bg-blue-600 px-3 py-1.5 text-[11px] font-medium text-white"
                      >
                        Sign in
                      </button>
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                      No notifications yet.
                    </div>
                  ) : (
                    <div className="asan-scroll divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto overscroll-contain">
                      {notifications.slice(0, 6).map((n) => (
                        <div key={n.id} className="px-4 py-2.5 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {n.title}
                            </span>
                            {!n.isRead && (
                              <button
                                type="button"
                                onClick={() => markSingleNotificationRead(n.id)}
                                className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0"
                              >
                                Mark as read
                              </button>
                            )}
                          </div>
                          <p className="line-clamp-2 text-[11px] text-slate-600 dark:text-slate-400">
                            {n.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <PWAInstallButton />

            {!isGuest &&
              dbUser?.viewPlanMode === 'basic' &&
              dbUser.plan !== 'pro' &&
              dbUser.plan !== 'elite' &&
              isAdmin && (
                <button
                  type="button"
                  onClick={() => setViewPlanMode('auto')}
                  className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 px-2.5 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 whitespace-nowrap shrink-0"
                >
                  Basic Preview · Exit
                </button>
              )}

            {isGuest ? (
              <button
                type="button"
                onClick={exitGuestToSignIn}
                className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                Free Tier · Sign In
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setSwitchModalOpen(true)}
                  title="Switch Account"
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                >
                  <ArrowRightLeft className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                  Switch
                </button>
                <button
                  type="button"
                  onClick={() => handleNavClick('subscriptions')}
                  className="asan-user-info-card inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 tabular-nums"
                >
                    {dbUser && (
                      <UserAvatarBadge
                        name={dbUser.displayName}
                        photoUrl={dbUser.photoUrl}
                        plan={dbUser.plan}
                        role={dbUser.role}
                        contributorApproved={dbUser.contributorApproved}
                        visualEffects={dbUser.eliteVisualEffects !== false}
                        ringStyle={dbUser.eliteRingStyle}
                        effectColor={dbUser.visualEffectColor}
                        effectSecondaryColor={dbUser.visualEffectSecondaryColor}
                        size="sm"
                      />
                    )}
                    <span>
                      {dbUser?.infinitePoints ? '∞' : (dbUser?.points ?? 0).toLocaleString()} pts ·{' '}
                      {effectivePlan.toUpperCase()}
                      {dbUser?.shortUid ? ` · ${dbUser.shortUid}` : ''}
                    </span>
                </button>
              </>
            )}
          </div>
        </header>
        )}

        <main
          ref={mainScrollRef}
          className="asan-main-scroll asan-scroll relative flex-1 min-h-0 overflow-y-auto overscroll-y-contain"
        >
          <div
            className={`${
              appFullscreen
                ? 'p-2 sm:p-4 lg:p-5 max-w-none w-full mx-auto'
                : 'p-3 sm:p-5 lg:p-8 max-w-[1440px] w-full mx-auto'
            } ${
              navTransition
                ? navTransition.phase === 'exiting'
                  ? `asan-stage-out-${navTransition.effect}`
                  : `asan-stage-in-${navTransition.effect}`
                : ''
            }`}
          >
          {!isGuest && dbUser && !encNoticeAck && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs text-emerald-950 dark:text-emerald-100">
              <div className="flex items-start gap-2.5 min-w-0">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                <span>
                  <strong>Encrypted &amp; Safe Storage:</strong> All of your study notes, tasks, schedules, and workspace files are encrypted end-to-end (AES-256-GCM, <code className="font-mono">APD-</code> filenames) under your non-changeable UID (<code className="font-mono font-bold">{dbUser.shortUid}</code>) inside ASAN-Master-Folder — no Google Drive permissions required.
                </span>
              </div>
              <button
                type="button"
                onClick={dismissEncryptionNotice}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700 shrink-0"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Got It
              </button>
            </div>
          )}
          {availableAppUpdate && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 px-4 py-2.5 text-xs text-blue-900 dark:text-blue-100">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                <span>
                  A newer update (<strong>{availableAppUpdate.version}</strong>) is ready. Refresh to load the latest changes.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={applyingAppUpdate}
                  onClick={handleApplyAppUpdate}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3 w-3 ${applyingAppUpdate ? 'animate-spin' : ''}`} />
                  {applyingAppUpdate ? 'Updating...' : 'Refresh Now'}
                </button>
                <button
                  type="button"
                  onClick={() => setAvailableAppUpdate(null)}
                  className="rounded p-1 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60"
                  aria-label="Dismiss update notice"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
          {(dbStatus === 'connecting' || dataError) && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
              <div className="flex items-center gap-2.5 min-w-0">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-amber-600 dark:text-amber-400" />
                <span>
                  {dbStatus === 'connecting'
                    ? `Please wait while we load your account data${dbWaitSeconds > 0 ? ` (${dbWaitSeconds}s)` : ''}...`
                    : dataError}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    void retryDbConnection();
                    void loadAllStudyData();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-slate-800 shrink-0"
                >
                  <RefreshCw className="h-3 w-3" />
                  Retry Sync
                </button>
                {!isGuest && (
                  <button
                    type="button"
                    onClick={continueFreeGuest}
                    className="rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-amber-100 dark:hover:bg-slate-800 shrink-0"
                  >
                    Continue Without Sign In
                  </button>
                )}
              </div>
            </div>
          )}

          {dataLoading && tasks.length === 0 && notePages.length === 0 ? (
            <div className="space-y-4">
              <div className="h-10 w-64 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div className="h-24 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
                <div className="h-24 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
                <div className="h-24 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
                <div className="h-24 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
              </div>
            </div>
          ) : (
            <>
              {section === 'dashboard' && (
                <DashboardView
                  dbUser={dbUser}
                  tasks={tasks}
                  events={events}
                  notebooks={notebooks}
                  notePages={notePages}
                  exams={exams}
                  countdowns={countdowns}
                  studyLogs={studyLogs}
                  studyMaterials={studyMaterials}
                  materialPurchases={materialPurchases}
                  onNavigate={navigateWithGateway}
                />
              )}
              {section === 'all-apps' && (
                <div className="space-y-6 asan-shine-zone">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                        All Apps &amp; Sidebar Pins
                      </h1>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        Browse every tool in ASAN-Study_tool, pin any number of apps, and drag or reorder how they appear in your sidebar.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-medium text-slate-600 dark:text-slate-300 tabular-nums mr-1">
                        {pinnedTools.length} of {availableTools.length} pinned
                      </span>
                      <button
                        type="button"
                        onClick={() => handleNavClick('plans')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                      >
                        <Keyboard className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                        App Shortcuts
                      </button>
                      <button
                        type="button"
                        onClick={() => setPinnedAppIds([...DEFAULT_PINNED_APPS])}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                      >
                        Reset Default
                      </button>
                      <button
                        type="button"
                        onClick={() => setPinnedAppIds(availableTools.map((t) => t.id))}
                        className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 px-3 py-1.5 font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-100"
                      >
                        Pin All
                      </button>
                      <button
                        type="button"
                        onClick={() => setPinnedAppIds([])}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                      >
                        Unpin All
                      </button>
                    </div>
                  </div>

                  {pinnedTools.length > 0 && (
                    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5 asan-card-hover">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Sidebar Order (Drag &amp; Drop or Reorder)
                        </h2>
                        <span className="text-[11px] text-slate-400">
                          Matches your left sidebar top-to-bottom
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {pinnedTools.map((tool, idx) => {
                          const Icon = tool.icon;
                          return (
                            <div
                              key={`order-${tool.id}`}
                              draggable
                              onDragStart={(e) => {
                                setDraggedPinId(tool.id);
                                e.dataTransfer.effectAllowed = 'move';
                              }}
                              onDragOver={(e) => {
                                e.preventDefault();
                                if (draggedPinId && draggedPinId !== tool.id) {
                                  setDragOverPinId(tool.id);
                                }
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                if (draggedPinId) reorderPinnedApps(draggedPinId, tool.id);
                                setDraggedPinId(null);
                                setDragOverPinId(null);
                              }}
                              onDragEnd={() => {
                                setDraggedPinId(null);
                                setDragOverPinId(null);
                              }}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-grab transition-all ${
                                dragOverPinId === tool.id
                                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/60'
                                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200'
                              }`}
                            >
                              <GripVertical className="h-3.5 w-3.5 text-slate-400" />
                              <Icon className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                              <span>{tool.label}</span>
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => movePinnedApp(tool.id, -1)}
                                aria-label={`Move ${tool.label} earlier`}
                                className="rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === pinnedTools.length - 1}
                                onClick={() => movePinnedApp(tool.id, 1)}
                                aria-label={`Move ${tool.label} later`}
                                className="rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {(
                    [
                      'Core Study Workspace',
                      'Community & Account',
                      'Pro & Extended Tools',
                    ] as const
                  ).map((category) => {
                    const groupItems = availableTools.filter((t) => t.category === category);
                    if (groupItems.length === 0) return null;
                    return (
                      <section key={category} className="space-y-3">
                        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {category}
                        </h2>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {groupItems.map((tool) => {
                            const Icon = tool.icon;
                            const isPinned = pinnedAppIds.includes(tool.id);
                            const isEliteLocked = Boolean(tool.eliteOnly && effectivePlan !== 'elite');
                            const isLocked = Boolean(tool.proOnly && !isProOrAdmin);
                            const eliteFx = dbUser?.eliteVisualEffects !== false;
                            return (
                              <div
                                key={tool.id}
                                className={`flex flex-col justify-between rounded-xl border p-4 asan-card-hover ${
                                  tool.eliteOnly
                                    ? `${eliteFx ? 'asan-elite-card' : ''} border-blue-900/40 dark:border-cyan-400/50 bg-white dark:bg-slate-900`
                                    : tool.proOnly
                                      ? 'asan-pro-card border-indigo-200 dark:border-indigo-800/70'
                                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                                }`}
                              >
                                <div className="space-y-2">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <div
                                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                                          tool.eliteOnly
                                            ? 'border-blue-900/30 dark:border-cyan-500/40 bg-blue-50 dark:bg-cyan-950/60 text-blue-900 dark:text-cyan-300'
                                            : tool.proOnly
                                              ? 'border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-300'
                                              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-blue-600 dark:text-blue-400'
                                        }`}
                                      >
                                        <Icon className="h-4 w-4" />
                                      </div>
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                          <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                                            {tool.label}
                                          </span>
                                          {tool.eliteOnly && (
                                            <span className="asan-elite-badge rounded px-1.5 py-0.5 text-[9px] font-bold shrink-0">
                                              ELITE
                                            </span>
                                          )}
                                          {tool.proOnly && !tool.eliteOnly && (
                                            <span className="asan-pro-badge rounded px-1.5 py-0.5 text-[9px] shrink-0">
                                              PRO
                                            </span>
                                          )}
                                        </div>
                                        {tool.eliteOnly && (
                                          <div className="text-[11px] font-medium text-blue-900 dark:text-cyan-400">
                                            {isEliteLocked ? 'Elite Plan Exclusive' : 'Elite Unlocked'}
                                          </div>
                                        )}
                                        {tool.proOnly && !tool.eliteOnly && (
                                          <div className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                                            {isLocked ? 'Pro Plan Feature' : 'Pro Unlocked'}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                    {tool.id === 'notifications' && unreadNotifCount > 0 && !examLocked && (
                                      <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums shrink-0">
                                        {unreadNotifCount} unread
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                                    {tool.description}
                                  </p>
                                </div>

                                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handleNavClick(tool.id)}
                                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold text-white ${
                                        tool.eliteOnly
                                          ? 'bg-blue-900 dark:bg-cyan-600 hover:bg-blue-800 dark:hover:bg-cyan-500'
                                          : tool.proOnly
                                            ? 'bg-indigo-600 hover:bg-indigo-700'
                                            : 'bg-blue-600 hover:bg-blue-700'
                                      }`}
                                    >
                                      Open App
                                    </button>
                                    {appShortcuts[tool.id] && (
                                      <kbd
                                        title="Assigned keyboard shortcut"
                                        className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:text-slate-300"
                                      >
                                        {appShortcuts[tool.id]}
                                      </kbd>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => togglePinnedApp(tool.id)}
                                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                                      isPinned
                                        ? 'border-blue-300 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100'
                                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                                    }`}
                                  >
                                    {isPinned ? (
                                      <>
                                        <PinOff className="h-3.5 w-3.5" />
                                        Pinned
                                      </>
                                    ) : (
                                      <>
                                        <Pin className="h-3.5 w-3.5" />
                                        Pin to Sidebar
                                      </>
                                    )}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}
              {section === 'calendar' && (
                <CalendarView
                  events={events}
                  tasks={tasks}
                  exams={exams}
                  onRefresh={loadAllStudyData}
                />
              )}
              {section === 'tasks' && (
                <TasksView tasks={tasks} onRefresh={loadAllStudyData} />
              )}
              {section === 'notes' && (
                <NotesView
                  notebooks={notebooks}
                  notePages={notePages}
                  onRefresh={loadAllStudyData}
                  onShareViaMessage={(docId) => {
                    setPreselectedMessageNoteId(docId);
                    setSection('messages');
                  }}
                />
              )}
              {section === 'timers' && (
                <TimersView
                  exams={exams}
                  countdowns={countdowns}
                  studyLogs={studyLogs}
                  onRefresh={loadAllStudyData}
                />
              )}
              {section === 'calculator' && <CasioFx82MsView />}
              {section === 'formula-calculator' && <FormulaCalculatorView onNavigate={setSection} />}
              {section === 'forum' && <ForumView />}
              {section === 'specialized-calculators' &&
                (isProOrAdmin ? (
                  <SpecializedCalculatorsView />
                ) : (
                  <ProGateCard
                    featureName="Specialized Math Calculators Suite (Lite Version)"
                    description="Lite Edition — Solve Calculus, Coordinate Geometry, Algebra, Vectors & 3D Geometry, and Trigonometry problems deterministically. Available exclusively for Pro, Elite & Admin accounts."
                    onNavigate={setSection}
                  />
                ))}
              {section === 'messages' && (
                <MessagesView
                  notePages={notePages}
                  preselectedNoteId={preselectedMessageNoteId}
                  onOpenWhiteboard={(roomId, permission) => {
                    if (typeof window !== 'undefined') {
                      window.history.replaceState(
                        {},
                        '',
                        `/?room=${encodeURIComponent(roomId)}&access=${permission}`
                      );
                    }
                    navigateWithGateway('whiteboards');
                    window.setTimeout(() => {
                      window.dispatchEvent(
                        new CustomEvent('asan-open-whiteboard', {
                          detail: { roomId, permission },
                        })
                      );
                    }, 180);
                  }}
                />
              )}
              {section === 'study-materials' && <StudyMaterialView />}
              {section === 'contributor-console' && <ContributorConsoleView />}
              {section === 'subscriptions' && <SubscriptionsView />}
              {section === 'notifications' && (
                <NotificationsView onCountChange={setUnreadNotifCount} />
              )}
              {section === 'super' &&
                isSuper &&
                (isDevAccount && !isRealSuper ? (
                  <DummyAdminSandboxView initialTab="super" />
                ) : (
                  <SuperView />
                ))}
              {section === 'admin' &&
                (isDevAccount && !isRealAdmin ? (
                  <DummyAdminSandboxView initialTab="admin" />
                ) : (
                  <AdminView onRefreshCountdowns={loadAllStudyData} />
                ))}
              {section === 'chemistry-lab' &&
                (!isGuest && effectivePlan === 'elite' ? (
                  <ChemistryLabView />
                ) : (
                  <ProGateCard
                    requiredPlan="elite"
                    featureName="Chemistry Virtual Lab & Salt Analysis"
                    description="Exclusive to Elite membership — Student & strong reagent shelves, known/unknown C-10 salts, indicators, burette, pipettes and Bunsen burner qualitative tests."
                    onNavigate={setSection}
                  />
                ))}
              {section === 'physics-lab' &&
                (!isGuest && effectivePlan === 'elite' ? (
                  <PhysicsLabView />
                ) : (
                  <ProGateCard
                    requiredPlan="elite"
                    featureName="Physics Virtual Lab Workbench"
                    description="Exclusive to Elite membership — Simple pendulum, vernier callipers, screw gauge, spherometer, Hooke’s law, Stokes’ law, and resonance tube experiments."
                    onNavigate={setSection}
                  />
                ))}
              {section === 'computer-lab' &&
                (!isGuest && effectivePlan === 'elite' ? (
                  <ComputerLabView />
                ) : (
                  <ProGateCard
                    requiredPlan="elite"
                    featureName="Computer Lab"
                    description="Exclusive to Elite membership — Java, Python & QBasic practical workspace with Progress Tracker, AI Algorithm & SVG Flowchart Studio, VDT extractor, IDE Terminals (BlueJ/Eclipse/VS Code/IDLE/QB64), and direct PDF record export."
                    onNavigate={setSection}
                  />
                ))}
              {section === 'biology-lab' &&
                (!isGuest && effectivePlan === 'elite' ? (
                  <BiologyLabView />
                ) : (
                  <ProGateCard
                    requiredPlan="elite"
                    featureName="Biology Virtual Lab & Microscope"
                    description="Exclusive to Elite membership — Compound microscope slides, root tip mitosis, osmosis, transpiration & biochemistry tests."
                    onNavigate={setSection}
                  />
                ))}
              {section === 'exam-tracker' && (
                <ExamTrackerView
                  userKey={userKey}
                  isSignedIn={!isGuest && Boolean(dbUser)}
                  onNavigate={navigateWithGateway}
                />
              )}
              {section === 'whiteboards' &&
                (isProOrAdmin ? (
                  <WhiteboardsView
                    userKey={userKey}
                    isSignedIn={!isGuest && Boolean(dbUser)}
                    onNavigate={navigateWithGateway}
                  />
                ) : (
                  <ProGateCard
                    requiredPlan="pro"
                    featureName="ASAN Paper · Scientific Whiteboards Studio"
                    description="Pro & Elite feature — 6 SuperNav studio modes, A4 multi-page 9-layer canvas, 5 pen styles + laser pointer, Virtual Geometry Box with Locked Geometry Tool Ink Barrier, 65 lab/geometry presets, interactive kinematics, and Save PDF to Master Drive."
                    onNavigate={setSection}
                  />
                ))}
              {section === 'motion-3d' &&
                (isProOrAdmin ? (
                  <MotionVisualizer3D />
                ) : (
                  <ProGateCard
                    requiredPlan="pro"
                    featureName="3D Motion Visualizer Extended"
                    description="Pro & Elite Studio — Interactive WebGL 3D physics motion simulations, Non-Inertial Frames, All-Types 2D/3D Plot Engine & Projection."
                    onNavigate={setSection}
                  />
                ))}
              {section === 'pdf-tool' &&
                (isProOrAdmin ? (
                  <PdfStudioView />
                ) : (
                  <ProGateCard
                    featureName="PDF Tool · A4 Booklet & Imposition Studio"
                    description="Create imposed Full, Half, and Quarter A4 booklets with clipboard image & 10pt text placeholders, Autocorrect, fold/cut guidelines, and direct PDF/PNG export. Excluded from Basic plan."
                    onNavigate={setSection}
                  />
                ))}
              {section === 'workspace' && !isGuest && (
                <WorkspaceView
                  tasks={tasks}
                  events={events}
                  exams={exams}
                  blueprints={blueprints}
                  onSaveAllStudyToLocal={handleSaveAllStudyToLocal}
                />
              )}
              {section === 'my-schedules' &&
                (isProOrAdmin ? (
                  <MySchedulesView />
                ) : (
                  <ProGateCard
                    requiredPlan="pro"
                    featureName="My Schedules · Events & Marks Database"
                    description="Pro & Elite module — Multi-table schedule organizer for Pre-Board Practicals, Sports Day events, custom timelines, and Marks & Percentage calculation."
                    onNavigate={navigateWithGateway}
                  />
                ))}
              {section === 'study-pulse' && (
                <StudyPulseView
                  userKey={userKey}
                  tasks={tasks}
                  events={events}
                  exams={exams}
                  countdowns={countdowns}
                  studyLogs={studyLogs}
                  onNavigate={navigateWithGateway}
                />
              )}
              {section === 'more' && <MoreFeaturesView onNavigate={navigateWithGateway} />}
              {section === 'plans' && (
                <PlansView
                  onNavigate={navigateWithGateway}
                  onSaveAllToLocal={handleSaveAllStudyToLocal}
                  onPreviewGateway={(override) =>
                    navigateWithGateway(section, override ?? true)
                  }
                />
              )}
              {section === 'about' && (
                <AboutCreatorsView onNavigate={navigateWithGateway} />
              )}
              {section === 'contact' && <ContactView />}
            </>
          )}
          </div>
        </main>
      </div>

      {appFullscreen && !hideFullscreenExit && (
        <FloatingFullscreenExit onExit={exitAppFullscreen} />
      )}

      {appFullscreen && hideFullscreenExit && fullscreenShortcutToast && (
        <div
          role="status"
          className="no-print fixed top-3 left-1/2 -translate-x-1/2 z-[75] rounded-full border border-slate-700/80 bg-slate-900/95 px-4 py-1.5 text-xs font-semibold text-white shadow-xl backdrop-blur-md whitespace-nowrap"
        >
          Fullscreen active · Press{' '}
          <kbd className="rounded bg-slate-700 px-1.5 py-0.5 font-mono text-[10px]">
            {generalActionShortcuts.toggleFullscreen || 'Alt+Shift+F'}
          </kbd>{' '}
          or{' '}
          <kbd className="rounded bg-slate-700 px-1.5 py-0.5 font-mono text-[10px]">Esc</kbd>{' '}
          to exit
        </div>
      )}

      {/* Fullscreen >= 5-Second Live Customization Preview Overlay */}
      {customizationPreview &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[95] overflow-y-auto bg-black/50 backdrop-blur-xs">
            <TechnicalLoadingScreen
              styleVariant={customizationPreview.style}
              transitionEffect={customizationPreview.effect}
              flipCardModeOverride={customizationPreview.flipCardMode}
              primaryColor={customizationPreview.primaryColor}
              secondaryColor={customizationPreview.secondaryColor}
              statusLabel={customizationPreview.targetLabel}
              skipInsightTypewriter
              progressPercent={Math.round(((6 - customizationPreview.remainingSec) / 5) * 100)}
              previewRemainingSeconds={customizationPreview.remainingSec}
              onClosePreview={() => {
                if (customizationPreviewTimerRef.current) {
                  window.clearTimeout(customizationPreviewTimerRef.current);
                  customizationPreviewTimerRef.current = null;
                }
                setCustomizationPreview(null);
              }}
            />
          </div>,
          document.body
        )}

      {/* Tech-Circles / Custom Loading Screen Gateway Portal Overlay */}
      {navTransition &&
        typeof document !== 'undefined' &&
        createPortal(
          <TechnicalLoadingScreen
            gatewayMode
            styleVariant={navTransition.style}
            transitionEffect={navTransition.effect}
            phase={navTransition.phase === 'exiting' ? 'entering' : 'opening'}
            primaryColor={navTransition.primaryColor ?? activeLoadingPrimaryColor}
            secondaryColor={navTransition.secondaryColor ?? activeLoadingSecondaryColor}
            statusLabel={
              navTransition.phase === 'exiting'
                ? `Gateway → ${navTransition.targetLabel}`
                : `Opening ${navTransition.targetLabel}`
            }
          />,
          document.body
        )}

      {/* Encrypted Master Vault active — no personal Google Drive OAuth modal */}

      {/* Switch Account Modal */}
      {switchModalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Switch Account
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSwitchModalOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
                aria-label="Close switch account modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {dbUser && (
              <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/40 p-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <UserAvatarBadge
                    name={dbUser.displayName}
                    photoUrl={dbUser.photoUrl}
                    plan={dbUser.plan}
                    role={dbUser.role}
                    contributorApproved={dbUser.contributorApproved}
                    visualEffects={dbUser.eliteVisualEffects !== false}
                    ringStyle={dbUser.eliteRingStyle}
                    effectColor={dbUser.visualEffectColor}
                    effectSecondaryColor={dbUser.visualEffectSecondaryColor}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {dbUser.displayName} (Active)
                    </div>
                    <div className="truncate text-[11px] text-slate-600 dark:text-slate-400">
                      @{dbUser.username} · {dbUser.shortUid} ·{' '}
                      {authMode === 'password' ? 'Email/Password' : 'Google'}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="asan-scroll space-y-2 max-h-60 overflow-y-auto overscroll-contain">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Saved Accounts
              </div>
              {savedAccounts.filter((a) => a.uid !== dbUser?.uid).length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                  No other saved accounts on this browser yet. Sign into another Google or Email/Password account below.
                </p>
              ) : (
                savedAccounts
                  .filter((a) => a.uid !== dbUser?.uid)
                  .map((acc) => (
                    <div
                      key={acc.uid}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <button
                        type="button"
                        onClick={async () => {
                          setSwitchModalOpen(false);
                          await switchAccount(acc);
                        }}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                      >
                        <UserAvatarBadge
                          name={acc.displayName}
                          photoUrl={acc.photoUrl}
                          plan={acc.plan}
                          role={acc.role}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {acc.displayName}
                          </div>
                          <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            @{acc.username} · {acc.shortUid} ·{' '}
                            {acc.authMode === 'password' ? 'Password' : 'Google'}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSavedAccount(acc.uid)}
                        className="text-xs text-slate-400 hover:text-red-600 px-1.5"
                        title="Remove saved account"
                      >
                        ×
                      </button>
                    </div>
                  ))
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
              <button
                type="button"
                onClick={async () => {
                  setSwitchModalOpen(false);
                  await startSwitchToNewLogin();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Sign In / Create Another Account
              </button>
              <button
                type="button"
                onClick={() => setSwitchModalOpen(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {isDevAccount && (
        <DevToolsModal
          isOpen={devToolsModalOpen}
          onClose={() => setDevToolsModalOpen(false)}
          onNavigateSection={setSection}
        />
      )}

      <OfflineIndicator />
    </div>
  );
};

const HiddenDevLoginController: React.FC = () => {
  const { signInWithPassword, isDevAccount, dbUser, signOutUser } = useAuth();
  const [open, setOpen] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.ctrlKey &&
        e.altKey &&
        e.shiftKey &&
        !e.metaKey &&
        (e.code === 'KeyD' || e.key.toLowerCase() === 'd')
      ) {
        e.preventDefault();
        setErrMsg(null);
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    setSubmitting(true);
    try {
      await signInWithPassword(identifier.trim(), password);
      setPassword('');
      setOpen(false);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Developer Sign In
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-lg font-bold px-1.5"
          >
            &times;
          </button>
        </div>

        {isDevAccount && dbUser ? (
          <div className="space-y-3 text-xs">
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2.5 text-emerald-800 dark:text-emerald-200">
              Signed in as <span className="font-mono font-semibold">{dbUser.shortUid || dbUser.username}</span>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={async () => {
                  await signOutUser();
                  setOpen(false);
                }}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Sign Out
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Account Identifier
              </label>
              <input
                type="text"
                required
                autoFocus
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Developer ID or email"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Passkey
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {errMsg && (
              <div className="rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                {errMsg}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {submitting ? 'Signing In...' : 'Authenticate'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <SuperNavProvider>
          <MainShell />
          <HiddenDevLoginController />
        </SuperNavProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
