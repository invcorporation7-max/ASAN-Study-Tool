import type {
  AppShortcutMap,
  ChemistryLabSpecs,
  ComputerLabComponentId,
  ComputerLabComponentPref,
  ComputerLabLayoutPrefs,
  DashboardPreferences,
  DashboardTileSize,
  DashboardWidgetId,
  ExamCountdownItem,
  NavSection,
  SidenavAnimationStyle,
  SidenavAppearancePrefs,
} from '../types';
import { saveWorkspaceStateToDb } from './workspaceStateSync';
import { DEFAULT_WEATHER_PREFS, type WeatherStudyPrefs } from './weatherFocusEngine';

export const DASHBOARD_PREFS_UPDATED_EVENT = 'asan-dashboard-prefs-updated';

export const DEFAULT_DASHBOARD_WIDGET_ORDER: DashboardWidgetId[] = [
  'metrics',
  'study-advisor',
  'weather-focus',
  'weather-mini',
  'exam-tracker',
  'exam-countdowns',
  'forum-highlights',
  'purchased-materials',
  'tasks',
  'schedule',
  'whiteboards',
  'notes',
  'timers',
  'calculators',
  'pdf-studio',
  'workspace-vault',
  'virtual-labs',
  'tool-mail',
  'study-materials',
  'subscriptions',
  'contributor-console',
  'admin-console',
  'super-console',
  'monthly-calendar',
  'quick-actions',
];

export const DEFAULT_HIDDEN_WIDGETS: DashboardWidgetId[] = [
  'weather-mini',
  'monthly-calendar',
  'whiteboards',
  'notes',
  'timers',
  'calculators',
  'pdf-studio',
  'workspace-vault',
  'virtual-labs',
  'tool-mail',
  'study-materials',
  'subscriptions',
];

const AUTO_HIDDEN_OPTIONAL_SET = new Set<DashboardWidgetId>(DEFAULT_HIDDEN_WIDGETS);

export const DEFAULT_WIDGET_SIZES: Record<DashboardWidgetId, DashboardTileSize> = {
  metrics: { colSpan: 2, rowSpan: 1 },
  'study-advisor': { colSpan: 2, rowSpan: 1 },
  'weather-focus': { colSpan: 2, rowSpan: 1 },
  'weather-mini': { colSpan: 1, rowSpan: 1 },
  'exam-tracker': { colSpan: 2, rowSpan: 1 },
  'exam-countdowns': { colSpan: 2, rowSpan: 1 },
  'forum-highlights': { colSpan: 1, rowSpan: 1 },
  'purchased-materials': { colSpan: 1, rowSpan: 1 },
  tasks: { colSpan: 1, rowSpan: 1 },
  schedule: { colSpan: 1, rowSpan: 1 },
  whiteboards: { colSpan: 1, rowSpan: 1 },
  notes: { colSpan: 1, rowSpan: 1 },
  timers: { colSpan: 1, rowSpan: 1 },
  calculators: { colSpan: 1, rowSpan: 1 },
  'pdf-studio': { colSpan: 1, rowSpan: 1 },
  'workspace-vault': { colSpan: 1, rowSpan: 1 },
  'virtual-labs': { colSpan: 1, rowSpan: 1 },
  'tool-mail': { colSpan: 1, rowSpan: 1 },
  'study-materials': { colSpan: 1, rowSpan: 1 },
  subscriptions: { colSpan: 1, rowSpan: 1 },
  'contributor-console': { colSpan: 1, rowSpan: 1 },
  'admin-console': { colSpan: 1, rowSpan: 1 },
  'super-console': { colSpan: 1, rowSpan: 1 },
  'monthly-calendar': { colSpan: 1, rowSpan: 1 },
  'quick-actions': { colSpan: 2, rowSpan: 1 },
};

export const DASHBOARD_WIDGET_META: Record<
  DashboardWidgetId,
  { label: string; description: string }
> = {
  metrics: {
    label: 'Study Overview Metrics',
    description: 'Pending tasks, completed tasks, calendar events, and study time cards.',
  },
  'study-advisor': {
    label: 'Smart Chapter & Subject Advisor (v1.17)',
    description: 'Analyzes done/upcoming tests, preparation, StudyPulse metrics, aim, and subject list to recommend exact chapters to touch next.',
  },
  'weather-focus': {
    label: 'Weather Focus & Study Strategy',
    description: 'Live local weather condition, focus power %, productive hours, and weather-tailored study guidance.',
  },
  'weather-mini': {
    label: 'Weather Widget (Compact)',
    description: 'Compact live weather tile with temperature, feels-like, humidity, rain probability, wind speed, and quick refresh.',
  },
  'exam-tracker': {
    label: 'Exam Ledger Dashboard',
    description: 'Synced Exam Tracker summary: upcoming tests, avg score, weak topics, top priority chapter, and timer/calendar sync.',
  },
  'exam-countdowns': {
    label: 'Exam Countdowns (Optional)',
    description: 'Optional live ticking cards for pinned national exams and custom countdowns.',
  },
  'forum-highlights': {
    label: 'Study Forum (Popular & Recent)',
    description: 'Switch between the most popular discussions and latest posts in Study Forum.',
  },
  'purchased-materials': {
    label: 'Purchased Study Materials',
    description: 'Active rentals and purchased notes/papers with expiry timers and quick access.',
  },
  tasks: {
    label: 'Priority Study Tasks',
    description: 'Quick view of upcoming study tasks and completion status.',
  },
  schedule: {
    label: 'Upcoming Schedule',
    description: 'Next upcoming calendar sessions, tuition classes, and exams.',
  },
  whiteboards: {
    label: 'Whiteboards Studio (PRO)',
    description: 'Quick launcher and recent room snapshot for ASAN Paper scientific whiteboards.',
  },
  notes: {
    label: 'My Notes (A4 Notebooks)',
    description: 'Recent study notebooks, A4 pages, and one-click note launcher.',
  },
  timers: {
    label: 'Focus & Exam Timers',
    description: 'Saved online/offline exam papers, reading/writing readiness, and stopwatch shortcut.',
  },
  calculators: {
    label: 'Calculators & Formula Suite',
    description: 'Direct launchers for fx-82MS scientific calc, Formula Calculator, and Pro Math Suite.',
  },
  'pdf-studio': {
    label: 'PDF Booklet Studio (PRO)',
    description: 'A4 booklet imposition, camera scanning, and print export shortcut.',
  },
  'workspace-vault': {
    label: 'Encrypted Workspace Vault (PRO)',
    description: 'Encrypted file vault quota status and ASAN-Master-Folder quick launcher.',
  },
  'virtual-labs': {
    label: 'Virtual Labs & 3D Motion (ELITE)',
    description: 'One-click jumpers for Physics, Chemistry, Computer Lab, and 3D Motion Visualizer.',
  },
  'tool-mail': {
    label: 'Tool Mail Inbox',
    description: 'Unread academic mail count and latest study inbox preview.',
  },
  'study-materials': {
    label: 'Study Material Repository',
    description: 'Browse verified question papers, lecture recordings, and community booklets.',
  },
  subscriptions: {
    label: 'Subscriptions & Points Ledger',
    description: 'Current membership tier, points balance, and active hourly app passes.',
  },
  'contributor-console': {
    label: "Contributors' Console Widget",
    description: 'Quick summary and launcher for approved Contributors.',
  },
  'admin-console': {
    label: 'Admin Console Widget',
    description: 'Pending point verifications, moderation overview, and Admin quick launcher.',
  },
  'super-console': {
    label: 'Super Console Widget',
    description: 'Circulating economy summary, role stats, and Super Console launcher.',
  },
  'monthly-calendar': {
    label: 'Current Month Calendar (Optional)',
    description: 'Optional live monthly calendar highlighting today, events, tasks, and exams.',
  },
  'quick-actions': {
    label: 'Quick Tool Launchers',
    description: 'One-click shortcuts to Exam Tracker, A4 Notes, PDF Studio, Whiteboards, and Tool Mail.',
  },
};

function dashPrefKey(userKey: string): string {
  return `asan_dashboard_prefs_v1_${userKey || 'guest'}`;
}

function pinPrefKey(userKey: string): string {
  return `asan_countdown_pins_v1_${userKey || 'guest'}`;
}

function normalizeSizes(
  rawSizes?: Partial<Record<DashboardWidgetId, DashboardTileSize>>
): Partial<Record<DashboardWidgetId, DashboardTileSize>> {
  const out: Partial<Record<DashboardWidgetId, DashboardTileSize>> = {};
  for (const id of DEFAULT_DASHBOARD_WIDGET_ORDER) {
    const def = DEFAULT_WIDGET_SIZES[id];
    const s = rawSizes?.[id];
    out[id] = {
      colSpan: s?.colSpan === 1 || s?.colSpan === 2 ? s.colSpan : def.colSpan,
      rowSpan: s?.rowSpan === 1 || s?.rowSpan === 2 ? s.rowSpan : def.rowSpan,
    };
  }
  return out;
}

export function loadDashboardPrefs(userKey: string): DashboardPreferences {
  try {
    const raw = localStorage.getItem(dashPrefKey(userKey));
    if (!raw) {
      return {
        order: [...DEFAULT_DASHBOARD_WIDGET_ORDER],
        hidden: [...DEFAULT_HIDDEN_WIDGETS],
        sizes: normalizeSizes(),
      };
    }
    const parsed = JSON.parse(raw) as Partial<DashboardPreferences>;
    const validSet = new Set<DashboardWidgetId>(DEFAULT_DASHBOARD_WIDGET_ORDER);
    const parsedOrder = Array.isArray(parsed.order)
      ? parsed.order.filter((id): id is DashboardWidgetId => validSet.has(id as DashboardWidgetId))
      : [];
    const cleanedOrder = [...parsedOrder];
    const cleanedHidden = Array.isArray(parsed.hidden)
      ? parsed.hidden.filter((id): id is DashboardWidgetId => validSet.has(id as DashboardWidgetId))
      : [];

    for (const defId of DEFAULT_DASHBOARD_WIDGET_ORDER) {
      if (!cleanedOrder.includes(defId)) {
        cleanedOrder.push(defId);
        // Opt-in migration for newly added optional widgets on existing profiles (exam-tracker stays visible)
        if (AUTO_HIDDEN_OPTIONAL_SET.has(defId) && !cleanedHidden.includes(defId)) {
          cleanedHidden.push(defId);
        }
      }
    }

    return {
      order: cleanedOrder,
      hidden: cleanedHidden,
      sizes: normalizeSizes(parsed.sizes),
    };
  } catch {
    return {
      order: [...DEFAULT_DASHBOARD_WIDGET_ORDER],
      hidden: [...DEFAULT_HIDDEN_WIDGETS],
      sizes: normalizeSizes(),
    };
  }
}

export function saveDashboardPrefs(userKey: string, prefs: DashboardPreferences): void {
  try {
    localStorage.setItem(dashPrefKey(userKey), JSON.stringify(prefs));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(DASHBOARD_PREFS_UPDATED_EVENT, {
          detail: { userKey, prefs },
        })
      );
    }
  } catch {
    // ignore storage errors
  }
  saveWorkspaceStateToDb(userKey, 'dashboard_prefs', prefs);
}

export interface CountdownPinState {
  pinnedIds: number[];
  unpinnedDefaultIds: number[];
}

export function loadCountdownPins(userKey: string): CountdownPinState {
  try {
    const raw = localStorage.getItem(pinPrefKey(userKey));
    if (!raw) return { pinnedIds: [], unpinnedDefaultIds: [] };
    const parsed = JSON.parse(raw) as Partial<CountdownPinState>;
    return {
      pinnedIds: Array.isArray(parsed.pinnedIds)
        ? parsed.pinnedIds.map(Number).filter(Number.isFinite)
        : [],
      unpinnedDefaultIds: Array.isArray(parsed.unpinnedDefaultIds)
        ? parsed.unpinnedDefaultIds.map(Number).filter(Number.isFinite)
        : [],
    };
  } catch {
    return { pinnedIds: [], unpinnedDefaultIds: [] };
  }
}

export function saveCountdownPins(userKey: string, state: CountdownPinState): void {
  try {
    localStorage.setItem(pinPrefKey(userKey), JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
  saveWorkspaceStateToDb(userKey, 'countdown_pins', state);
}

export function isCountdownPinned(
  item: ExamCountdownItem,
  pinState: CountdownPinState
): boolean {
  if (pinState.pinnedIds.includes(item.id)) return true;
  if (item.pinnedByDefault && !pinState.unpinnedDefaultIds.includes(item.id)) return true;
  return false;
}

export function toggleCountdownPin(
  userKey: string,
  item: ExamCountdownItem,
  currentlyPinned: boolean
): CountdownPinState {
  const prev = loadCountdownPins(userKey);
  const pinnedSet = new Set(prev.pinnedIds);
  const unpinnedSet = new Set(prev.unpinnedDefaultIds);

  if (currentlyPinned) {
    pinnedSet.delete(item.id);
    if (item.pinnedByDefault) unpinnedSet.add(item.id);
  } else {
    pinnedSet.add(item.id);
    unpinnedSet.delete(item.id);
  }

  const next: CountdownPinState = {
    pinnedIds: Array.from(pinnedSet),
    unpinnedDefaultIds: Array.from(unpinnedSet),
  };
  saveCountdownPins(userKey, next);
  return next;
}

export interface CountdownRemaining {
  expired: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  hasTime: boolean;
  targetTimestamp: number;
}

export function getCountdownRemaining(
  item: Pick<ExamCountdownItem, 'targetDate' | 'targetTime'>,
  nowMs: number = Date.now()
): CountdownRemaining {
  const hasTime = Boolean(item.targetTime && /^\d{2}:\d{2}$/.test(item.targetTime));
  const timeStr = hasTime ? `${item.targetTime}:00` : '00:00:00';
  const [y, m, d] = item.targetDate.split('-').map(Number);
  const [hh, mm, ss] = timeStr.split(':').map(Number);
  const target = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, ss || 0).getTime();
  const diff = target - nowMs;
  if (!Number.isFinite(target) || diff <= 0) {
    return {
      expired: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      hasTime,
      targetTimestamp: target || nowMs,
    };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return {
    expired: false,
    days,
    hours,
    minutes,
    seconds,
    hasTime,
    targetTimestamp: target,
  };
}

export const SHORTCUT_UPDATED_EVENT = 'asan-app-shortcuts-updated';

export const SUGGESTED_APP_SHORTCUTS: AppShortcutMap = {
  dashboard: 'Alt+1',
  'all-apps': 'Alt+2',
  calendar: 'Alt+3',
  tasks: 'Alt+4',
  notes: 'Alt+5',
  timers: 'Alt+6',
  calculator: 'Alt+7',
  'study-materials': 'Alt+8',
  messages: 'Alt+9',
  plans: 'Alt+,',
};

export interface AppShortcutCatalogEntry {
  id: NavSection;
  label: string;
  category: string;
  proOnly?: boolean;
  eliteOnly?: boolean;
  requiresWorkspace?: boolean;
  requiresContributor?: boolean;
  requiresAdmin?: boolean;
  requiresSuper?: boolean;
}

export const APP_SHORTCUT_CATALOG: AppShortcutCatalogEntry[] = [
  { id: 'dashboard', label: 'Dashboard', category: 'Core' },
  { id: 'all-apps', label: 'All Apps', category: 'Core' },
  { id: 'calendar', label: 'Calendar', category: 'Study Workspace' },
  { id: 'exam-tracker', label: 'Exam Tracker', category: 'Study Workspace' },
  { id: 'tasks', label: 'My Tasks', category: 'Study Workspace' },
  { id: 'notes', label: 'My Notes', category: 'Study Workspace' },
  { id: 'timers', label: 'Timers', category: 'Study Workspace' },
  { id: 'calculator', label: 'fx-82MS Calc', category: 'Study Workspace' },
  { id: 'formula-calculator', label: 'Universal Equation Solver', category: 'Study Workspace' },
  { id: 'study-pulse', label: 'StudyPulse Telemetry', category: 'Study Workspace' },
  { id: 'forum', label: 'Study Forum', category: 'Community & Account' },
  { id: 'messages', label: 'Tool Mail', category: 'Community & Account' },
  { id: 'study-materials', label: 'Study Material Notes', category: 'Community & Account' },
  { id: 'subscriptions', label: 'Subscriptions and Plans', category: 'Community & Account' },
  { id: 'notifications', label: 'Notifications', category: 'Community & Account' },
  { id: 'whiteboards', label: 'Whiteboards', category: 'Pro Tools', proOnly: true },
  { id: 'specialized-calculators', label: 'Specialized Equation Solver (Exp.)', category: 'Pro Tools', proOnly: true },
  { id: 'chemistry-lab', label: 'Chemistry Virtual Lab', category: 'Elite Labs', eliteOnly: true },
  { id: 'physics-lab', label: 'Physics Virtual Lab', category: 'Elite Labs', eliteOnly: true },
  { id: 'computer-lab', label: 'Computer Virtual Lab', category: 'Elite Labs', eliteOnly: true },
  { id: 'biology-lab', label: 'Biology Virtual Lab', category: 'Elite Labs', eliteOnly: true },
  { id: 'motion-3d', label: '3D Motion Visualizer Extended', category: 'Pro Tools', proOnly: true },
  { id: 'pdf-tool', label: 'PDF Tool', category: 'Pro Tools', proOnly: true },
  { id: 'workspace', label: 'Google Workspace', category: 'Pro Tools', proOnly: true, requiresWorkspace: true },
  { id: 'my-schedules', label: 'My Schedules', category: 'Pro Tools', proOnly: true },
  { id: 'more', label: 'More Features', category: 'General' },
  { id: 'plans', label: 'Settings', category: 'Settings & Info' },
  { id: 'about', label: 'About the Creators', category: 'Settings & Info' },
  { id: 'contact', label: 'Contact', category: 'Settings & Info' },
  { id: 'contributor-console', label: "Contributors' Console", category: 'Roles', requiresContributor: true },
  { id: 'admin', label: 'Admin Console', category: 'Roles', requiresAdmin: true },
  { id: 'super', label: 'Super Console', category: 'Roles', requiresSuper: true },
];

const VALID_SHORTCUT_SECTIONS = new Set<NavSection>(APP_SHORTCUT_CATALOG.map((c) => c.id));

function shortcutPrefKey(userKey: string): string {
  return `asan_app_shortcuts_v1_${userKey || 'guest'}`;
}

export function normalizeShortcutCombo(combo: string): string {
  const parts = combo
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return '';
  const mods = new Set<string>();
  let mainKey = '';
  for (const part of parts) {
    const low = part.toLowerCase();
    if (low === 'ctrl' || low === 'control') mods.add('Ctrl');
    else if (low === 'alt' || low === 'option') mods.add('Alt');
    else if (low === 'shift') mods.add('Shift');
    else if (low === 'meta' || low === 'cmd' || low === 'command' || low === 'win') mods.add('Meta');
    else if (low === 'space' || part === ' ') mainKey = 'Space';
    else mainKey = part.length === 1 ? part.toUpperCase() : part;
  }
  if (!mainKey) return '';
  const orderedMods = ['Ctrl', 'Alt', 'Shift', 'Meta'].filter((m) => mods.has(m));
  return [...orderedMods, mainKey].join('+');
}

export function resolveKeyNameFromEvent(e: { code?: string; key: string }): string | null {
  const code = e.code || '';
  if (/^Key([A-Z])$/.test(code)) {
    return code.slice(3);
  }
  if (/^Digit([0-9])$/.test(code)) {
    return code.slice(5);
  }
  if (/^Numpad([0-9])$/.test(code)) {
    return code.slice(6);
  }
  if (code === 'Space') return 'Space';
  if (code === 'ArrowUp') return 'ArrowUp';
  if (code === 'ArrowDown') return 'ArrowDown';
  if (code === 'ArrowLeft') return 'ArrowLeft';
  if (code === 'ArrowRight') return 'ArrowRight';
  const key = e.key;
  if (!key) return null;
  if (
    key === 'Control' ||
    key === 'Shift' ||
    key === 'Alt' ||
    key === 'Meta' ||
    key === 'CapsLock' ||
    key === 'Tab' ||
    key === 'Escape' ||
    key === 'Dead'
  ) {
    return null;
  }
  if (/^F([1-9]|1[0-2])$/i.test(key)) return key.toUpperCase();
  if (key === ' ') return 'Space';
  if (code === 'Comma' || key === ',') return ',';
  if (code === 'Period' || key === '.') return '.';
  if (code === 'Slash' || key === '/') return '/';
  if (code === 'Semicolon' || key === ';') return ';';
  if (code === 'BracketLeft' || key === '[') return '[';
  if (code === 'BracketRight' || key === ']') return ']';
  if (code === 'Backquote' || key === '`') return '`';
  if (code === 'Minus' || key === '-') return '-';
  if (code === 'Equal' || key === '=') return '=';
  if (key.length === 1) return key.toUpperCase();
  return key;
}

export function formatKeyboardEventCombo(
  e: {
    ctrlKey: boolean;
    altKey: boolean;
    shiftKey: boolean;
    metaKey: boolean;
    key: string;
    code?: string;
  },
  options?: { allowSingleKey?: boolean }
): string | null {
  const mainKey = resolveKeyNameFromEvent(e);
  if (!mainKey) return null;
  const isFnKey = /^F([1-9]|1[0-2])$/i.test(mainKey);
  if (!options?.allowSingleKey && !e.ctrlKey && !e.altKey && !e.metaKey && !isFnKey) {
    return null;
  }
  const mods: string[] = [];
  if (e.ctrlKey) mods.push('Ctrl');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');
  if (e.metaKey) mods.push('Meta');
  return [...mods, mainKey].join('+');
}

export interface ParsedShortcutCombo {
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  meta: boolean;
  mainKey: string;
}

export function parseShortcutCombo(combo: string): ParsedShortcutCombo | null {
  const normalized = normalizeShortcutCombo(combo);
  if (!normalized) return null;
  const parts = normalized.split('+');
  const mainKey = parts[parts.length - 1];
  const mods = new Set(parts.slice(0, -1));
  return {
    ctrl: mods.has('Ctrl'),
    alt: mods.has('Alt'),
    shift: mods.has('Shift'),
    meta: mods.has('Meta'),
    mainKey,
  };
}

export function matchesShortcutCombo(
  heldKeys: Set<string>,
  mods: { ctrl: boolean; alt: boolean; shift: boolean; meta: boolean },
  combo?: string
): boolean {
  if (!combo) return false;
  const parsed = parseShortcutCombo(combo);
  if (!parsed) return false;
  return (
    heldKeys.has(parsed.mainKey) &&
    mods.ctrl === parsed.ctrl &&
    mods.alt === parsed.alt &&
    mods.shift === parsed.shift &&
    mods.meta === parsed.meta
  );
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.closest('[contenteditable="true"], [role="textbox"]')) return true;
  return false;
}

export function loadAppShortcuts(userKey: string): AppShortcutMap {
  try {
    const raw = localStorage.getItem(shortcutPrefKey(userKey));
    if (!raw) return { ...SUGGESTED_APP_SHORTCUTS };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return { ...SUGGESTED_APP_SHORTCUTS };
    const clean: AppShortcutMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (VALID_SHORTCUT_SECTIONS.has(k as NavSection) && typeof v === 'string') {
        const norm = normalizeShortcutCombo(v);
        if (norm) clean[k as NavSection] = norm;
      }
    }
    return clean;
  } catch {
    return { ...SUGGESTED_APP_SHORTCUTS };
  }
}

export function saveAppShortcuts(userKey: string, map: AppShortcutMap): void {
  try {
    localStorage.setItem(shortcutPrefKey(userKey), JSON.stringify(map));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(SHORTCUT_UPDATED_EVENT, { detail: { userKey, map } })
      );
    }
  } catch {
    // ignore storage errors
  }
  saveWorkspaceStateToDb(userKey, 'app_shortcuts', map);
}

// --- GENERAL WORKSPACE ACTION SHORTCUTS ---
export type GeneralActionShortcutId = 'toggleTheme' | 'toggleSidebar' | 'toggleFullscreen';
export type GeneralActionShortcutMap = Partial<Record<GeneralActionShortcutId, string>>;

export const GENERAL_ACTION_SHORTCUT_EVENT = 'asan-general-action-shortcuts-updated';

export const DEFAULT_GENERAL_ACTION_SHORTCUTS: GeneralActionShortcutMap = {
  toggleTheme: 'Alt+Shift+T',
  toggleSidebar: 'Alt+Shift+B',
  toggleFullscreen: 'Alt+Shift+F',
};

export interface GeneralActionShortcutCatalogEntry {
  id: GeneralActionShortcutId;
  label: string;
  description: string;
  category: string;
}

export const GENERAL_ACTION_SHORTCUT_CATALOG: GeneralActionShortcutCatalogEntry[] = [
  {
    id: 'toggleTheme',
    label: 'Toggle Light / Dark Theme',
    description: 'Switch workspace appearance between Light and Dark themes.',
    category: 'General Workspace',
  },
  {
    id: 'toggleSidebar',
    label: 'Toggle Navigation Sidebar',
    description: 'Show or collapse the left navigation sidebar.',
    category: 'General Workspace',
  },
  {
    id: 'toggleFullscreen',
    label: 'Toggle App Fullscreen',
    description: 'Collapse topnav and sidenav for distraction-free full-screen focus.',
    category: 'General Workspace',
  },
];

const VALID_GENERAL_ACTION_IDS = new Set<GeneralActionShortcutId>(
  GENERAL_ACTION_SHORTCUT_CATALOG.map((c) => c.id)
);

function generalActionPrefKey(userKey: string): string {
  return `asan_general_action_shortcuts_v1_${userKey || 'guest'}`;
}

export function loadGeneralActionShortcuts(userKey: string): GeneralActionShortcutMap {
  try {
    const raw = localStorage.getItem(generalActionPrefKey(userKey));
    if (!raw) return { ...DEFAULT_GENERAL_ACTION_SHORTCUTS };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_GENERAL_ACTION_SHORTCUTS };
    const clean: GeneralActionShortcutMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (VALID_GENERAL_ACTION_IDS.has(k as GeneralActionShortcutId) && typeof v === 'string') {
        const norm = normalizeShortcutCombo(v);
        if (norm) clean[k as GeneralActionShortcutId] = norm;
      }
    }
    return clean;
  } catch {
    return { ...DEFAULT_GENERAL_ACTION_SHORTCUTS };
  }
}

export function saveGeneralActionShortcuts(userKey: string, map: GeneralActionShortcutMap): void {
  try {
    localStorage.setItem(generalActionPrefKey(userKey), JSON.stringify(map));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(GENERAL_ACTION_SHORTCUT_EVENT, { detail: { userKey, map } })
      );
    }
  } catch {
    // ignore storage errors
  }
  saveWorkspaceStateToDb(userKey, 'general_action_shortcuts', map);
}

// --- APP-SPECIFIC SHORTCUTS (3D STUDIO, LABS, EQUATION SOLVER, WHITEBOARDS, EXAM TRACKER) ---
export type StudioShortcutId =
  | 'cameraForward'
  | 'cameraBackward'
  | 'cameraLeft'
  | 'cameraRight'
  | 'cameraUp'
  | 'cameraDown'
  | 'cameraRotXCW'
  | 'cameraRotXCCW'
  | 'cameraRotYCW'
  | 'cameraRotYCCW'
  | 'cameraRotZCW'
  | 'cameraRotZCCW'
  | 'studioPlayPause'
  | 'studioUndo'
  | 'studioRedo'
  | 'studioRestart'
  | 'labModeLearning'
  | 'labModePractice'
  | 'labModeExam'
  | 'labResetBench'
  | 'labToggleNotebook'
  | 'eqSolverMain'
  | 'eqSolverBlocks'
  | 'eqSolverDiagram'
  | 'eqSolverGraphs'
  | 'eqSolverDocs'
  | 'wbToolPen'
  | 'wbToolEraser'
  | 'wbToolLaser'
  | 'wbToolSelect'
  | 'wbPrevPage'
  | 'wbNextPage'
  | 'wbAddPage'
  | 'examNewEntry'
  | 'examTabExams'
  | 'examTabAnalytics'
  | 'examTabVault'
  | 'examOpenTimer';

export type StudioShortcutMap = Partial<Record<StudioShortcutId, string>>;

export const STUDIO_SHORTCUT_UPDATED_EVENT = 'asan-studio-shortcuts-updated';

export const DEFAULT_STUDIO_SHORTCUTS: StudioShortcutMap = {
  cameraForward: 'ArrowUp',
  cameraBackward: 'ArrowDown',
  cameraLeft: 'ArrowLeft',
  cameraRight: 'ArrowRight',
  cameraUp: 'O',
  cameraDown: 'L',
  cameraRotXCW: 'I',
  cameraRotXCCW: 'Alt+I',
  cameraRotYCW: 'J',
  cameraRotYCCW: 'Alt+J',
  cameraRotZCW: 'K',
  cameraRotZCCW: 'Alt+K',
  studioPlayPause: 'Space',
  studioUndo: 'Ctrl+Z',
  studioRedo: 'Ctrl+Y',
  studioRestart: 'R',
  labModeLearning: 'Shift+1',
  labModePractice: 'Shift+2',
  labModeExam: 'Shift+3',
  labResetBench: 'Shift+R',
  labToggleNotebook: 'Shift+N',
  eqSolverMain: 'Shift+M',
  eqSolverBlocks: 'Shift+B',
  eqSolverDiagram: 'Shift+D',
  eqSolverGraphs: 'Shift+G',
  eqSolverDocs: 'Shift+H',
  wbToolPen: 'P',
  wbToolEraser: 'E',
  wbToolLaser: 'L',
  wbToolSelect: 'V',
  wbPrevPage: '[',
  wbNextPage: ']',
  wbAddPage: 'Shift+N',
  examNewEntry: 'Shift+N',
  examTabExams: 'Shift+E',
  examTabAnalytics: 'Shift+A',
  examTabVault: 'Shift+V',
  examOpenTimer: 'Shift+T',
};

export interface StudioShortcutCatalogEntry {
  id: StudioShortcutId;
  label: string;
  group:
    | 'Camera Movement (3D Visualizer)'
    | 'Camera Rotation (3D Visualizer)'
    | '3D Studio Actions'
    | 'ASAN Virtual Labs (Physics, Chem, Bio, CS)'
    | 'Equation Solver Redirects'
    | 'Whiteboards (ASAN Paper Studio)'
    | 'Exam Tracker Actions';
  app:
    | '3D Motion Visualizer'
    | 'ASAN Virtual Labs'
    | 'Equation Solver'
    | 'Whiteboards Studio'
    | 'Exam Tracker';
}

export const STUDIO_SHORTCUT_CATALOG: StudioShortcutCatalogEntry[] = [
  { id: 'cameraForward', label: 'Move Camera Forward', group: 'Camera Movement (3D Visualizer)', app: '3D Motion Visualizer' },
  { id: 'cameraBackward', label: 'Move Camera Backward', group: 'Camera Movement (3D Visualizer)', app: '3D Motion Visualizer' },
  { id: 'cameraLeft', label: 'Move Camera Left', group: 'Camera Movement (3D Visualizer)', app: '3D Motion Visualizer' },
  { id: 'cameraRight', label: 'Move Camera Right', group: 'Camera Movement (3D Visualizer)', app: '3D Motion Visualizer' },
  { id: 'cameraUp', label: 'Move Camera Up (+Y)', group: 'Camera Movement (3D Visualizer)', app: '3D Motion Visualizer' },
  { id: 'cameraDown', label: 'Move Camera Down (-Y)', group: 'Camera Movement (3D Visualizer)', app: '3D Motion Visualizer' },
  { id: 'cameraRotXCW', label: 'Rotate Camera X-Axis (Clockwise)', group: 'Camera Rotation (3D Visualizer)', app: '3D Motion Visualizer' },
  { id: 'cameraRotXCCW', label: 'Rotate Camera X-Axis (Anticlockwise)', group: 'Camera Rotation (3D Visualizer)', app: '3D Motion Visualizer' },
  { id: 'cameraRotYCW', label: 'Rotate Camera Y-Axis (Clockwise)', group: 'Camera Rotation (3D Visualizer)', app: '3D Motion Visualizer' },
  { id: 'cameraRotYCCW', label: 'Rotate Camera Y-Axis (Anticlockwise)', group: 'Camera Rotation (3D Visualizer)', app: '3D Motion Visualizer' },
  { id: 'cameraRotZCW', label: 'Rotate Camera Z-Axis (Clockwise)', group: 'Camera Rotation (3D Visualizer)', app: '3D Motion Visualizer' },
  { id: 'cameraRotZCCW', label: 'Rotate Camera Z-Axis (Anticlockwise)', group: 'Camera Rotation (3D Visualizer)', app: '3D Motion Visualizer' },
  { id: 'studioPlayPause', label: 'Play / Pause 3D Simulation', group: '3D Studio Actions', app: '3D Motion Visualizer' },
  { id: 'studioUndo', label: 'Undo Studio Change', group: '3D Studio Actions', app: '3D Motion Visualizer' },
  { id: 'studioRedo', label: 'Redo Studio Change', group: '3D Studio Actions', app: '3D Motion Visualizer' },
  { id: 'studioRestart', label: 'Restart Simulation (t = 0.00s)', group: '3D Studio Actions', app: '3D Motion Visualizer' },

  // ASAN Labs Functionalities
  { id: 'labModeLearning', label: 'Switch Lab to Learning Mode', group: 'ASAN Virtual Labs (Physics, Chem, Bio, CS)', app: 'ASAN Virtual Labs' },
  { id: 'labModePractice', label: 'Switch Lab to Practice Mode', group: 'ASAN Virtual Labs (Physics, Chem, Bio, CS)', app: 'ASAN Virtual Labs' },
  { id: 'labModeExam', label: 'Switch Lab to Exam Mode', group: 'ASAN Virtual Labs (Physics, Chem, Bio, CS)', app: 'ASAN Virtual Labs' },
  { id: 'labResetBench', label: 'Reset Active Lab Workbench / Apparatus', group: 'ASAN Virtual Labs (Physics, Chem, Bio, CS)', app: 'ASAN Virtual Labs' },
  { id: 'labToggleNotebook', label: 'Toggle Lab Observation Log / Notebook', group: 'ASAN Virtual Labs (Physics, Chem, Bio, CS)', app: 'ASAN Virtual Labs' },

  // Equation Solver Redirects
  { id: 'eqSolverMain', label: 'Open Main Universal Solver Tab', group: 'Equation Solver Redirects', app: 'Equation Solver' },
  { id: 'eqSolverBlocks', label: 'Redirect to Word Question Block Builder', group: 'Equation Solver Redirects', app: 'Equation Solver' },
  { id: 'eqSolverDiagram', label: 'Redirect to Physical Diagram & FBD Studio', group: 'Equation Solver Redirects', app: 'Equation Solver' },
  { id: 'eqSolverGraphs', label: 'Redirect to Function Graphs & Vector Lab', group: 'Equation Solver Redirects', app: 'Equation Solver' },
  { id: 'eqSolverDocs', label: 'Redirect to Formula Vault & Docs', group: 'Equation Solver Redirects', app: 'Equation Solver' },

  // Whiteboards (ASAN Paper)
  { id: 'wbToolPen', label: 'Select Freehand Pen Tool', group: 'Whiteboards (ASAN Paper Studio)', app: 'Whiteboards Studio' },
  { id: 'wbToolEraser', label: 'Select Stroke / Area Eraser', group: 'Whiteboards (ASAN Paper Studio)', app: 'Whiteboards Studio' },
  { id: 'wbToolLaser', label: 'Select Presentation Laser Pointer', group: 'Whiteboards (ASAN Paper Studio)', app: 'Whiteboards Studio' },
  { id: 'wbToolSelect', label: 'Select Lasso / Move Elements', group: 'Whiteboards (ASAN Paper Studio)', app: 'Whiteboards Studio' },
  { id: 'wbPrevPage', label: 'Previous A4 Page', group: 'Whiteboards (ASAN Paper Studio)', app: 'Whiteboards Studio' },
  { id: 'wbNextPage', label: 'Next A4 Page', group: 'Whiteboards (ASAN Paper Studio)', app: 'Whiteboards Studio' },
  { id: 'wbAddPage', label: 'Insert New Blank A4 Page', group: 'Whiteboards (ASAN Paper Studio)', app: 'Whiteboards Studio' },

  // Exam Tracker
  { id: 'examNewEntry', label: 'Open Add New Exam Dialog', group: 'Exam Tracker Actions', app: 'Exam Tracker' },
  { id: 'examTabExams', label: 'Switch to Exams Ledger Tab', group: 'Exam Tracker Actions', app: 'Exam Tracker' },
  { id: 'examTabAnalytics', label: 'Switch to Score Analytics Tab', group: 'Exam Tracker Actions', app: 'Exam Tracker' },
  { id: 'examTabVault', label: 'Switch to Question Vault Tab', group: 'Exam Tracker Actions', app: 'Exam Tracker' },
  { id: 'examOpenTimer', label: 'Launch Exam Hall Timer from Ledger', group: 'Exam Tracker Actions', app: 'Exam Tracker' },
];

const VALID_STUDIO_SHORTCUT_IDS = new Set<StudioShortcutId>(
  STUDIO_SHORTCUT_CATALOG.map((c) => c.id)
);

function studioShortcutPrefKey(userKey: string): string {
  return `asan_studio_shortcuts_v1_${userKey || 'guest'}`;
}

export function loadStudioShortcuts(userKey: string): StudioShortcutMap {
  try {
    const raw = localStorage.getItem(studioShortcutPrefKey(userKey));
    if (!raw) return { ...DEFAULT_STUDIO_SHORTCUTS };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_STUDIO_SHORTCUTS };
    if (Object.keys(parsed).length === 0) return {};
    const clean: StudioShortcutMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (VALID_STUDIO_SHORTCUT_IDS.has(k as StudioShortcutId) && typeof v === 'string') {
        const norm = normalizeShortcutCombo(v);
        if (norm) clean[k as StudioShortcutId] = norm;
      }
    }
    // Upgrade legacy 3D-only shortcut profiles with new Labs/EqSolver/Whiteboard/Exam defaults if not yet present
    if (!('labModeLearning' in parsed) && !('wbToolPen' in parsed) && !('examNewEntry' in parsed)) {
      return { ...DEFAULT_STUDIO_SHORTCUTS, ...clean };
    }
    return clean;
  } catch {
    return { ...DEFAULT_STUDIO_SHORTCUTS };
  }
}

export function isGeneralShortcutClash(userKey: string, combo: string): boolean {
  const norm = normalizeShortcutCombo(combo);
  if (!norm) return false;
  const appShortcuts = loadAppShortcuts(userKey);
  for (const v of Object.values(appShortcuts)) {
    if (v && normalizeShortcutCombo(v) === norm) return true;
  }
  const genShortcuts = loadGeneralActionShortcuts(userKey);
  for (const v of Object.values(genShortcuts)) {
    if (v && normalizeShortcutCombo(v) === norm) return true;
  }
  return false;
}

export function matchesScopedStudioShortcut(
  e: KeyboardEvent,
  shortcutId: StudioShortcutId,
  userKey: string,
  mapOverride?: StudioShortcutMap
): boolean {
  if (e.defaultPrevented || e.repeat) return false;
  if (typeof document !== 'undefined' && document.body.dataset.recordingShortcut === '1') return false;
  if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return false;

  const combo = formatKeyboardEventCombo(e, { allowSingleKey: true });
  if (!combo) return false;

  // Guard: never trigger an app-specific shortcut if that key combo is bound to a general shortcut
  if (isGeneralShortcutClash(userKey, combo)) return false;

  const map = mapOverride || loadStudioShortcuts(userKey);
  const assigned = map[shortcutId];
  return Boolean(assigned && normalizeShortcutCombo(assigned) === combo);
}

export function saveStudioShortcuts(userKey: string, map: StudioShortcutMap): void {
  try {
    localStorage.setItem(studioShortcutPrefKey(userKey), JSON.stringify(map));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(STUDIO_SHORTCUT_UPDATED_EVENT, { detail: { userKey, map } })
      );
    }
  } catch {
    // ignore storage errors
  }
  saveWorkspaceStateToDb(userKey, 'studio_shortcuts', map);
}

// --- STOPWATCH & MEASUREMENT DEVICE LEAST COUNTS ---
export const STOPWATCH_PREFS_UPDATED_EVENT = 'asan-stopwatch-prefs-updated';
export const MEASUREMENT_LEAST_COUNTS_UPDATED_EVENT = 'asan-measurement-least-counts-updated';

export interface StopwatchPrefs {
  mode: 'computer-min' | 'manual';
  measuredMinUs: number;
  manualMinUs?: number;
  lastMeasuredAt: string;
}

export interface MeasurementLeastCounts {
  vernierMm: number;
  screwGaugeMm: number;
  spherometerMm: number;
  scaleMm: number;
  microscopeMm: number;
  updatedAt: string;
}

export const DEFAULT_MEASUREMENT_LEAST_COUNTS: MeasurementLeastCounts = {
  vernierMm: 0.1,
  screwGaugeMm: 0.01,
  spherometerMm: 0.01,
  scaleMm: 1,
  microscopeMm: 0.01,
  updatedAt: new Date(0).toISOString(),
};

function stopwatchPrefKey(userKey: string): string {
  return `asan_stopwatch_prefs_v1_${userKey || 'guest'}`;
}

function measurementLeastCountKey(userKey: string): string {
  return `asan_measurement_least_counts_v1_${userKey || 'guest'}`;
}

export function detectComputerMinTimerResolutionUs(): number {
  if (typeof performance === 'undefined' || typeof performance.now !== 'function') {
    return 1000;
  }
  let minPositiveMs = Number.POSITIVE_INFINITY;
  let prev = performance.now();
  let transitions = 0;
  for (let i = 0; i < 6000 && transitions < 40; i++) {
    const cur = performance.now();
    const diff = cur - prev;
    if (diff > 0) {
      if (diff < minPositiveMs) {
        minPositiveMs = diff;
      }
      prev = cur;
      transitions += 1;
    }
  }
  if (!Number.isFinite(minPositiveMs) || minPositiveMs <= 0) {
    return 100;
  }
  // Convert milliseconds to integer microseconds (min 1 us)
  const measuredUs = Math.max(1, Math.round(minPositiveMs * 1000));
  return Math.min(100_000, measuredUs);
}

export function getEffectiveStopwatchLeastCountUs(prefs: StopwatchPrefs): number {
  if (
    prefs.mode === 'manual' &&
    typeof prefs.manualMinUs === 'number' &&
    Number.isFinite(prefs.manualMinUs) &&
    prefs.manualMinUs >= 1
  ) {
    return Math.round(prefs.manualMinUs);
  }
  return Math.max(1, Math.round(prefs.measuredMinUs || 100));
}

export function formatLeastCountLabel(leastCountUs: number): string {
  const safe = Math.max(1, Math.round(leastCountUs || 1));
  if (safe >= 1_000_000) {
    return `${(safe / 1_000_000).toFixed(2)} s (${safe.toLocaleString()} µs)`;
  }
  if (safe >= 1000) {
    return `${safe.toLocaleString()} µs (${(safe / 1000).toFixed(3)} ms)`;
  }
  return `${safe} µs (0.${String(safe).padStart(3, '0')} ms)`;
}

export function quantizeUsToLeastCount(totalUs: number, leastCountUs: number): number {
  const lc = Math.max(1, Math.round(leastCountUs || 1));
  const safe = Math.max(0, Math.floor(totalUs));
  return Math.floor(safe / lc) * lc;
}

export function loadStopwatchPrefs(userKey: string): StopwatchPrefs {
  try {
    const raw = localStorage.getItem(stopwatchPrefKey(userKey));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StopwatchPrefs>;
      if (
        typeof parsed.measuredMinUs === 'number' &&
        Number.isFinite(parsed.measuredMinUs) &&
        parsed.measuredMinUs >= 1
      ) {
        const mode = parsed.mode === 'manual' ? 'manual' : 'computer-min';
        const manualMinUs =
          typeof parsed.manualMinUs === 'number' &&
          Number.isFinite(parsed.manualMinUs) &&
          parsed.manualMinUs >= 1
            ? Math.min(60_000_000, Math.round(parsed.manualMinUs))
            : undefined;
        return {
          mode,
          measuredMinUs: Math.round(parsed.measuredMinUs),
          manualMinUs,
          lastMeasuredAt: parsed.lastMeasuredAt || new Date().toISOString(),
        };
      }
    }
  } catch {
    // fall through to fresh detection
  }
  const detected = detectComputerMinTimerResolutionUs();
  const initial: StopwatchPrefs = {
    mode: 'computer-min',
    measuredMinUs: detected,
    lastMeasuredAt: new Date().toISOString(),
  };
  saveStopwatchPrefs(userKey, initial);
  return initial;
}

export function saveStopwatchPrefs(userKey: string, prefs: StopwatchPrefs): void {
  try {
    localStorage.setItem(stopwatchPrefKey(userKey), JSON.stringify(prefs));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(STOPWATCH_PREFS_UPDATED_EVENT, { detail: { userKey, prefs } })
      );
    }
  } catch {
    // ignore storage errors
  }
  saveWorkspaceStateToDb(userKey, 'stopwatch_prefs', prefs);
}

export function remeasureComputerStopwatchLeastCount(userKey: string): StopwatchPrefs {
  const current = loadStopwatchPrefs(userKey);
  const measuredMinUs = detectComputerMinTimerResolutionUs();
  const next: StopwatchPrefs = {
    mode: 'computer-min',
    measuredMinUs,
    manualMinUs: current.manualMinUs,
    lastMeasuredAt: new Date().toISOString(),
  };
  saveStopwatchPrefs(userKey, next);
  return next;
}

export function saveManualStopwatchLeastCount(
  userKey: string,
  manualMinUs: number
): StopwatchPrefs {
  const current = loadStopwatchPrefs(userKey);
  const clamped = Math.max(1, Math.min(60_000_000, Math.round(manualMinUs || 1000)));
  const next: StopwatchPrefs = {
    ...current,
    mode: 'manual',
    manualMinUs: clamped,
    lastMeasuredAt: new Date().toISOString(),
  };
  saveStopwatchPrefs(userKey, next);
  return next;
}

function clampLengthLc(val: unknown, fallback: number, min: number, max: number): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < min || n > max) return fallback;
  return Number(n.toFixed(4));
}

export function loadMeasurementLeastCounts(userKey: string): MeasurementLeastCounts {
  try {
    const raw = localStorage.getItem(measurementLeastCountKey(userKey));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MeasurementLeastCounts>;
      return {
        vernierMm: clampLengthLc(parsed.vernierMm, 0.1, 0.005, 2),
        screwGaugeMm: clampLengthLc(parsed.screwGaugeMm, 0.01, 0.001, 0.5),
        spherometerMm: clampLengthLc(parsed.spherometerMm, 0.01, 0.001, 0.5),
        scaleMm: clampLengthLc(parsed.scaleMm, 1, 0.05, 10),
        microscopeMm: clampLengthLc(parsed.microscopeMm, 0.01, 0.001, 0.5),
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    ...DEFAULT_MEASUREMENT_LEAST_COUNTS,
    updatedAt: new Date().toISOString(),
  };
}

export function saveMeasurementLeastCounts(
  userKey: string,
  partial: Partial<MeasurementLeastCounts>
): MeasurementLeastCounts {
  const current = loadMeasurementLeastCounts(userKey);
  const next: MeasurementLeastCounts = {
    vernierMm: clampLengthLc(partial.vernierMm ?? current.vernierMm, 0.1, 0.005, 2),
    screwGaugeMm: clampLengthLc(partial.screwGaugeMm ?? current.screwGaugeMm, 0.01, 0.001, 0.5),
    spherometerMm: clampLengthLc(partial.spherometerMm ?? current.spherometerMm, 0.01, 0.001, 0.5),
    scaleMm: clampLengthLc(partial.scaleMm ?? current.scaleMm, 1, 0.05, 10),
    microscopeMm: clampLengthLc(partial.microscopeMm ?? current.microscopeMm, 0.01, 0.001, 0.5),
    updatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(measurementLeastCountKey(userKey), JSON.stringify(next));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(MEASUREMENT_LEAST_COUNTS_UPDATED_EVENT, {
          detail: { userKey, counts: next },
        })
      );
    }
  } catch {
    // ignore storage errors
  }
  saveWorkspaceStateToDb(userKey, 'measurement_least_counts', next);
  return next;
}

export function resetMeasurementLeastCounts(userKey: string): MeasurementLeastCounts {
  return saveMeasurementLeastCounts(userKey, {
    vernierMm: DEFAULT_MEASUREMENT_LEAST_COUNTS.vernierMm,
    screwGaugeMm: DEFAULT_MEASUREMENT_LEAST_COUNTS.screwGaugeMm,
    spherometerMm: DEFAULT_MEASUREMENT_LEAST_COUNTS.spherometerMm,
    scaleMm: DEFAULT_MEASUREMENT_LEAST_COUNTS.scaleMm,
    microscopeMm: DEFAULT_MEASUREMENT_LEAST_COUNTS.microscopeMm,
  });
}

// --- SUPERNAV HOVER BEHAVIOR PREFERENCES (ALL USER TIERS) ---
export const SUPERNAV_HOVER_PREFS_UPDATED_EVENT = 'asan-supernav-hover-prefs-updated';

export interface SuperNavHoverPrefs {
  hoverToOpenSecondary: boolean;
  hoverBackToOpenPrimary: boolean;
}

export const DEFAULT_SUPERNAV_HOVER_PREFS: SuperNavHoverPrefs = {
  hoverToOpenSecondary: false,
  hoverBackToOpenPrimary: false,
};

function superNavHoverPrefKey(userKey: string): string {
  return `asan_supernav_hover_prefs_v1_${userKey || 'guest'}`;
}

export function loadSuperNavHoverPrefs(userKey: string): SuperNavHoverPrefs {
  try {
    const raw = localStorage.getItem(superNavHoverPrefKey(userKey));
    if (!raw) return { ...DEFAULT_SUPERNAV_HOVER_PREFS };
    const parsed = JSON.parse(raw) as Partial<SuperNavHoverPrefs>;
    return {
      hoverToOpenSecondary: parsed.hoverToOpenSecondary === true,
      hoverBackToOpenPrimary: parsed.hoverBackToOpenPrimary === true,
    };
  } catch {
    return { ...DEFAULT_SUPERNAV_HOVER_PREFS };
  }
}

export function saveSuperNavHoverPrefs(
  userKey: string,
  partial: Partial<SuperNavHoverPrefs>
): SuperNavHoverPrefs {
  const current = loadSuperNavHoverPrefs(userKey);
  const next: SuperNavHoverPrefs = {
    hoverToOpenSecondary:
      typeof partial.hoverToOpenSecondary === 'boolean'
        ? partial.hoverToOpenSecondary
        : current.hoverToOpenSecondary,
    hoverBackToOpenPrimary:
      typeof partial.hoverBackToOpenPrimary === 'boolean'
        ? partial.hoverBackToOpenPrimary
        : current.hoverBackToOpenPrimary,
  };
  try {
    localStorage.setItem(superNavHoverPrefKey(userKey), JSON.stringify(next));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(SUPERNAV_HOVER_PREFS_UPDATED_EVENT, {
          detail: { userKey, prefs: next },
        })
      );
    }
  } catch {
    // ignore storage quota errors
  }
  saveWorkspaceStateToDb(userKey, 'supernav_hover_prefs', next);
  return next;
}

// --- CUSTOMIZABLE MINIMUM LOADING TRANSITION DURATION ---
export const MIN_LOADING_MS_UPDATED_EVENT = 'asan-min-loading-ms-updated';
export const DEFAULT_MIN_LOADING_MS = 5000;

function minLoadingMsKey(userKey: string): string {
  return `asan_min_loading_ms_v1_${userKey || 'guest'}`;
}

export function clampMinLoadingMs(ms: unknown): number {
  const n = Number(ms);
  if (!Number.isFinite(n)) return DEFAULT_MIN_LOADING_MS;
  return Math.max(0, Math.min(15000, Math.round(n / 500) * 500));
}

export function loadMinLoadingMs(userKey: string): number {
  try {
    const raw = localStorage.getItem(minLoadingMsKey(userKey));
    if (raw !== null) {
      return clampMinLoadingMs(Number(raw));
    }
    const bootRaw = localStorage.getItem('asan_boot_visual_prefs_v1');
    if (bootRaw) {
      const parsed = JSON.parse(bootRaw) as { minLoadingMs?: unknown };
      if (parsed && parsed.minLoadingMs !== undefined) {
        return clampMinLoadingMs(parsed.minLoadingMs);
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_MIN_LOADING_MS;
}

export function saveMinLoadingMs(userKey: string, ms: number): number {
  const clamped = clampMinLoadingMs(ms);
  try {
    localStorage.setItem(minLoadingMsKey(userKey), String(clamped));
    const bootRaw = localStorage.getItem('asan_boot_visual_prefs_v1');
    const parsed = bootRaw ? (JSON.parse(bootRaw) as Record<string, unknown>) : {};
    localStorage.setItem(
      'asan_boot_visual_prefs_v1',
      JSON.stringify({ ...parsed, minLoadingMs: clamped })
    );
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(MIN_LOADING_MS_UPDATED_EVENT, {
          detail: { userKey, minLoadingMs: clamped },
        })
      );
    }
  } catch {
    // ignore storage quota errors
  }
  saveWorkspaceStateToDb(userKey, 'min_loading_ms', clamped);
  return clamped;
}

// --- SIDENAV ANIMATIONS, GLOW & BACKDROP PREFERENCES ---
export const SIDENAV_PREFS_UPDATED_EVENT = 'asan-sidenav-prefs-updated';

export const SIDENAV_ANIMATION_OPTIONS: {
  id: SidenavAnimationStyle;
  label: string;
  description: string;
}[] = [
  { id: 'slide', label: 'Slide from Left', description: 'Crisp horizontal slide-in from the left edge.' },
  { id: 'zoom', label: 'Zoom into Centre', description: 'Scales cleanly outward into view with smooth easing.' },
  { id: 'bounce', label: 'Playful Bounce', description: 'Soft spring overshoot settle on drawer reveal.' },
  { id: 'elastic', label: 'Elastic Glide', description: 'Expressive elastic expand with subtle depth reveal.' },
  { id: 'fade-scale', label: 'Fade & Lift', description: 'Minimal vertical lift and opacity dissolve.' },
];

export const DEFAULT_SIDENAV_PREFS: SidenavAppearancePrefs = {
  animation: 'slide',
  glowEnabled: true,
  glowIntensity: 'medium',
  dimBackground: true,
  dimOpacity: 0.32,
};

function sidenavPrefKey(userKey: string): string {
  return `asan_sidenav_prefs_v1_${userKey || 'guest'}`;
}

export function loadSidenavPrefs(userKey: string): SidenavAppearancePrefs {
  try {
    const raw = localStorage.getItem(sidenavPrefKey(userKey));
    if (!raw) return { ...DEFAULT_SIDENAV_PREFS };
    const parsed = JSON.parse(raw) as Partial<SidenavAppearancePrefs>;
    const validAnim: SidenavAnimationStyle[] = ['slide', 'zoom', 'bounce', 'elastic', 'fade-scale'];
    const animation = validAnim.includes(parsed.animation as SidenavAnimationStyle)
      ? (parsed.animation as SidenavAnimationStyle)
      : DEFAULT_SIDENAV_PREFS.animation;
    const glowIntensity =
      parsed.glowIntensity === 'subtle' || parsed.glowIntensity === 'vivid'
        ? parsed.glowIntensity
        : 'medium';
    const dimOpacity =
      typeof parsed.dimOpacity === 'number' && Number.isFinite(parsed.dimOpacity)
        ? Math.max(0.1, Math.min(0.75, Number(parsed.dimOpacity.toFixed(2))))
        : DEFAULT_SIDENAV_PREFS.dimOpacity;
    return {
      animation,
      glowEnabled: typeof parsed.glowEnabled === 'boolean' ? parsed.glowEnabled : true,
      glowIntensity,
      dimBackground: typeof parsed.dimBackground === 'boolean' ? parsed.dimBackground : true,
      dimOpacity,
    };
  } catch {
    return { ...DEFAULT_SIDENAV_PREFS };
  }
}

export function saveSidenavPrefs(
  userKey: string,
  partial: Partial<SidenavAppearancePrefs>
): SidenavAppearancePrefs {
  const current = loadSidenavPrefs(userKey);
  const next: SidenavAppearancePrefs = {
    animation: partial.animation || current.animation,
    glowEnabled: typeof partial.glowEnabled === 'boolean' ? partial.glowEnabled : current.glowEnabled,
    glowIntensity: partial.glowIntensity || current.glowIntensity,
    dimBackground: typeof partial.dimBackground === 'boolean' ? partial.dimBackground : current.dimBackground,
    dimOpacity:
      typeof partial.dimOpacity === 'number' && Number.isFinite(partial.dimOpacity)
        ? Math.max(0.1, Math.min(0.75, Number(partial.dimOpacity.toFixed(2))))
        : current.dimOpacity,
  };
  try {
    localStorage.setItem(sidenavPrefKey(userKey), JSON.stringify(next));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(SIDENAV_PREFS_UPDATED_EVENT, { detail: { userKey, prefs: next } })
      );
    }
  } catch {
    // ignore storage errors
  }
  saveWorkspaceStateToDb(userKey, 'sidenav_prefs', next);
  return next;
}

export function resetSidenavPrefs(userKey: string): SidenavAppearancePrefs {
  return saveSidenavPrefs(userKey, { ...DEFAULT_SIDENAV_PREFS });
}

// --- COMPUTER LAB COMPONENT CUSTOMIZATION ---
export const COMPUTER_LAB_LAYOUT_UPDATED_EVENT = 'asan-computer-lab-layout-updated';

export const DEFAULT_COMPUTER_LAB_ORDER: ComputerLabComponentId[] = [
  'blueprint',
  'problem',
  'algorithm',
  'code-editor',
  'vdt-checker',
  'dry-run',
  'execution-cases',
  'console-io',
];

export const COMPUTER_LAB_COMPONENT_META: Record<
  ComputerLabComponentId,
  { label: string; description: string; defaultSpan: 'half' | 'full' }
> = {
  blueprint: {
    label: 'Program Blueprint & Specifications',
    description: 'Class signature, methods, and ISC marking criteria breakdown.',
    defaultSpan: 'full',
  },
  problem: {
    label: 'Problem Statement Brief',
    description: 'Question narrative, inputs, and expected output format.',
    defaultSpan: 'full',
  },
  algorithm: {
    label: 'Algorithm Steps Panel',
    description: 'Step-by-step numbered algorithm editor.',
    defaultSpan: 'half',
  },
  'code-editor': {
    label: 'Source Code Editor',
    description: 'Java/Python/C/C++ practical code authoring workspace.',
    defaultSpan: 'half',
  },
  'vdt-checker': {
    label: 'Variable Description Table (VDT)',
    description: 'Identifier, type, and purpose compliance checker.',
    defaultSpan: 'half',
  },
  'dry-run': {
    label: 'Dry-Run Trace Matrix',
    description: 'Line-by-line loop iteration and variable evolution table.',
    defaultSpan: 'half',
  },
  'execution-cases': {
    label: 'Execution Test Cases',
    description: 'Contributor test cases and user-defined execution checks.',
    defaultSpan: 'full',
  },
  'console-io': {
    label: 'Console I/O & Execution Output',
    description: 'Custom stdin input box and live terminal execution output.',
    defaultSpan: 'full',
  },
};

export function createDefaultComputerLabLayout(): ComputerLabLayoutPrefs {
  const items = {} as Record<ComputerLabComponentId, ComputerLabComponentPref>;
  for (const id of DEFAULT_COMPUTER_LAB_ORDER) {
    items[id] = {
      id,
      visible: true,
      size: 'normal',
      span: COMPUTER_LAB_COMPONENT_META[id].defaultSpan,
    };
  }
  return {
    order: [...DEFAULT_COMPUTER_LAB_ORDER],
    items,
  };
}

function computerLabLayoutKey(userKey: string): string {
  return `asan_computer_lab_layout_v1_${userKey || 'guest'}`;
}

export function loadComputerLabLayoutPrefs(userKey: string): ComputerLabLayoutPrefs {
  const fallback = createDefaultComputerLabLayout();
  try {
    const raw = localStorage.getItem(computerLabLayoutKey(userKey));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<ComputerLabLayoutPrefs>;
    const validIds = new Set<ComputerLabComponentId>(DEFAULT_COMPUTER_LAB_ORDER);
    const cleanedOrder = Array.isArray(parsed.order)
      ? parsed.order.filter((id): id is ComputerLabComponentId => validIds.has(id as ComputerLabComponentId))
      : [];
    for (const defId of DEFAULT_COMPUTER_LAB_ORDER) {
      if (!cleanedOrder.includes(defId)) cleanedOrder.push(defId);
    }
    const items = { ...fallback.items };
    if (parsed.items && typeof parsed.items === 'object') {
      for (const id of DEFAULT_COMPUTER_LAB_ORDER) {
        const entry = parsed.items[id];
        if (!entry) continue;
        items[id] = {
          id,
          visible: typeof entry.visible === 'boolean' ? entry.visible : true,
          size:
            entry.size === 'compact' || entry.size === 'large' || entry.size === 'normal'
              ? entry.size
              : 'normal',
          span: entry.span === 'half' || entry.span === 'full' ? entry.span : items[id].span,
        };
      }
    }
    return { order: cleanedOrder, items };
  } catch {
    return fallback;
  }
}

export function saveComputerLabLayoutPrefs(
  userKey: string,
  prefs: ComputerLabLayoutPrefs
): ComputerLabLayoutPrefs {
  try {
    localStorage.setItem(computerLabLayoutKey(userKey), JSON.stringify(prefs));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(COMPUTER_LAB_LAYOUT_UPDATED_EVENT, { detail: { userKey, prefs } })
      );
    }
  } catch {
    // ignore storage errors
  }
  saveWorkspaceStateToDb(userKey, 'computer_lab_layout', prefs);
  return prefs;
}

export function resetComputerLabLayoutPrefs(userKey: string): ComputerLabLayoutPrefs {
  return saveComputerLabLayoutPrefs(userKey, createDefaultComputerLabLayout());
}

// --- CHEMISTRY LAB APPARATUS CAPACITY & LEAST COUNT SETTINGS ---
export const CHEM_LAB_SPECS_UPDATED_EVENT = 'asan-chem-lab-specs-updated';

export const DEFAULT_CHEM_LAB_SPECS: ChemistryLabSpecs = {
  testTubeCapacityMl: 20,
  pipetteCapacityMl: 20,
  buretteCapacityMl: 50,
  buretteLeastCountMl: 0.1,
  beakerCapacityMl: 250,
  beakerLeastCountMl: 5,
  dropVolumeMl: 0.05,
  updatedAt: new Date(0).toISOString(),
};

function chemLabSpecsKey(userKey: string): string {
  return `asan_chem_lab_specs_v1_${userKey || 'guest'}`;
}

export function loadChemLabSpecs(userKey: string): ChemistryLabSpecs {
  try {
    const raw = localStorage.getItem(chemLabSpecsKey(userKey));
    if (!raw) {
      return { ...DEFAULT_CHEM_LAB_SPECS, updatedAt: new Date().toISOString() };
    }
    const parsed = JSON.parse(raw) as Partial<ChemistryLabSpecs>;
    return {
      testTubeCapacityMl: clampLengthLc(parsed.testTubeCapacityMl, 20, 5, 50),
      pipetteCapacityMl: clampLengthLc(parsed.pipetteCapacityMl, 20, 5, 50),
      buretteCapacityMl: clampLengthLc(parsed.buretteCapacityMl, 50, 10, 100),
      buretteLeastCountMl: clampLengthLc(parsed.buretteLeastCountMl, 0.1, 0.01, 1),
      beakerCapacityMl: clampLengthLc(parsed.beakerCapacityMl, 250, 50, 1000),
      beakerLeastCountMl: clampLengthLc(parsed.beakerLeastCountMl, 5, 0.5, 50),
      dropVolumeMl: clampLengthLc(parsed.dropVolumeMl, 0.05, 0.01, 0.25),
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return { ...DEFAULT_CHEM_LAB_SPECS, updatedAt: new Date().toISOString() };
  }
}

export function saveChemLabSpecs(
  userKey: string,
  partial: Partial<ChemistryLabSpecs>
): ChemistryLabSpecs {
  const current = loadChemLabSpecs(userKey);
  const next: ChemistryLabSpecs = {
    testTubeCapacityMl: clampLengthLc(
      partial.testTubeCapacityMl ?? current.testTubeCapacityMl,
      20,
      5,
      50
    ),
    pipetteCapacityMl: clampLengthLc(
      partial.pipetteCapacityMl ?? current.pipetteCapacityMl,
      20,
      5,
      50
    ),
    buretteCapacityMl: clampLengthLc(
      partial.buretteCapacityMl ?? current.buretteCapacityMl,
      50,
      10,
      100
    ),
    buretteLeastCountMl: clampLengthLc(
      partial.buretteLeastCountMl ?? current.buretteLeastCountMl,
      0.1,
      0.01,
      1
    ),
    beakerCapacityMl: clampLengthLc(
      partial.beakerCapacityMl ?? current.beakerCapacityMl,
      250,
      50,
      1000
    ),
    beakerLeastCountMl: clampLengthLc(
      partial.beakerLeastCountMl ?? current.beakerLeastCountMl,
      5,
      0.5,
      50
    ),
    dropVolumeMl: clampLengthLc(partial.dropVolumeMl ?? current.dropVolumeMl, 0.05, 0.01, 0.25),
    updatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(chemLabSpecsKey(userKey), JSON.stringify(next));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(CHEM_LAB_SPECS_UPDATED_EVENT, { detail: { userKey, specs: next } })
      );
    }
  } catch {
    // ignore storage errors
  }
  saveWorkspaceStateToDb(userKey, 'chem_lab_specs', next);
  return next;
}

export function resetChemLabSpecs(userKey: string): ChemistryLabSpecs {
  return saveChemLabSpecs(userKey, { ...DEFAULT_CHEM_LAB_SPECS });
}

// --- WEATHER FOCUS & STUDY STRATEGY PREFERENCES ---
export const WEATHER_PREFS_UPDATED_EVENT = 'asan-weather-prefs-updated';

function weatherPrefKey(userKey: string): string {
  return `asan_weather_prefs_v1_${userKey || 'guest'}`;
}

export function loadWeatherPrefs(userKey: string): WeatherStudyPrefs {
  try {
    const raw = localStorage.getItem(weatherPrefKey(userKey));
    if (!raw) return { ...DEFAULT_WEATHER_PREFS };
    const parsed = JSON.parse(raw) as Partial<WeatherStudyPrefs>;
    return {
      showModalOnDashboardOpen:
        typeof parsed.showModalOnDashboardOpen === 'boolean'
          ? parsed.showModalOnDashboardOpen
          : DEFAULT_WEATHER_PREFS.showModalOnDashboardOpen,
      useGeolocation:
        typeof parsed.useGeolocation === 'boolean'
          ? parsed.useGeolocation
          : DEFAULT_WEATHER_PREFS.useGeolocation,
      cityName: typeof parsed.cityName === 'string' && parsed.cityName.trim() ? parsed.cityName : DEFAULT_WEATHER_PREFS.cityName,
      latitude:
        typeof parsed.latitude === 'number' && Number.isFinite(parsed.latitude)
          ? parsed.latitude
          : DEFAULT_WEATHER_PREFS.latitude,
      longitude:
        typeof parsed.longitude === 'number' && Number.isFinite(parsed.longitude)
          ? parsed.longitude
          : DEFAULT_WEATHER_PREFS.longitude,
      tempUnit: parsed.tempUnit === 'F' ? 'F' : 'C',
      studyChronotype:
        parsed.studyChronotype === 'early-bird' || parsed.studyChronotype === 'night-owl'
          ? parsed.studyChronotype
          : 'balanced',
    };
  } catch {
    return { ...DEFAULT_WEATHER_PREFS };
  }
}

export function saveWeatherPrefs(
  userKey: string,
  partial: Partial<WeatherStudyPrefs>
): WeatherStudyPrefs {
  const current = loadWeatherPrefs(userKey);
  const next: WeatherStudyPrefs = { ...current, ...partial };
  try {
    localStorage.setItem(weatherPrefKey(userKey), JSON.stringify(next));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(WEATHER_PREFS_UPDATED_EVENT, { detail: { userKey, prefs: next } })
      );
    }
  } catch {
    // ignore storage errors
  }
  saveWorkspaceStateToDb(userKey, 'weather_prefs', next);
  return next;
}

// --- INFINITE CALENDAR NAVIGATION MODE PREFERENCE ---
export type CalendarNavMode = 'infinite-scroll' | 'paged-arrows';
export const CALENDAR_NAV_MODE_UPDATED_EVENT = 'asan-calendar-nav-mode-updated';

function calendarNavModeKey(userKey: string): string {
  return `asan_calendar_nav_mode_v1_${userKey || 'guest'}`;
}

export function loadCalendarNavMode(userKey: string): CalendarNavMode {
  try {
    const raw = localStorage.getItem(calendarNavModeKey(userKey));
    return raw === 'paged-arrows' ? 'paged-arrows' : 'infinite-scroll';
  } catch {
    return 'infinite-scroll';
  }
}

export function saveCalendarNavMode(userKey: string, mode: CalendarNavMode): CalendarNavMode {
  try {
    localStorage.setItem(calendarNavModeKey(userKey), mode);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(CALENDAR_NAV_MODE_UPDATED_EVENT, { detail: { userKey, mode } })
      );
    }
  } catch {
    // ignore
  }
  saveWorkspaceStateToDb(userKey, 'calendar_nav_mode', mode);
  return mode;
}

// --- SIDENAV VIEW MODE (FIXED / THUMBNAIL / COLLAPSED) ---
export type SidenavViewMode = 'fixed' | 'thumbnail' | 'collapsed';
export const SIDENAV_VIEW_MODE_UPDATED_EVENT = 'asan-sidenav-view-mode-updated';

function sidenavViewModeKey(userKey: string): string {
  return `asan_sidenav_view_mode_v1_${userKey || 'guest'}`;
}

export function loadSidenavViewMode(userKey: string): SidenavViewMode {
  try {
    const raw = localStorage.getItem(sidenavViewModeKey(userKey));
    if (raw === 'thumbnail' || raw === 'collapsed' || raw === 'fixed') return raw;
    return 'fixed';
  } catch {
    return 'fixed';
  }
}

export function saveSidenavViewMode(userKey: string, mode: SidenavViewMode): SidenavViewMode {
  try {
    localStorage.setItem(sidenavViewModeKey(userKey), mode);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(SIDENAV_VIEW_MODE_UPDATED_EVENT, { detail: { userKey, mode } })
      );
    }
  } catch {
    // ignore
  }
  saveWorkspaceStateToDb(userKey, 'sidenav_view_mode', mode);
  return mode;
}

// --- HIDE EXIT FULLSCREEN PILL PREFERENCE ---
export const HIDE_FULLSCREEN_EXIT_UPDATED_EVENT = 'asan-hide-fullscreen-exit-updated';

function hideFullscreenExitKey(userKey: string): string {
  return `asan_hide_fullscreen_exit_v1_${userKey || 'guest'}`;
}

export function loadHideFullscreenExit(userKey: string): boolean {
  try {
    return localStorage.getItem(hideFullscreenExitKey(userKey)) === 'true';
  } catch {
    return false;
  }
}

export function saveHideFullscreenExit(userKey: string, hidden: boolean): boolean {
  try {
    localStorage.setItem(hideFullscreenExitKey(userKey), hidden ? 'true' : 'false');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(HIDE_FULLSCREEN_EXIT_UPDATED_EVENT, { detail: { userKey, hidden } })
      );
    }
  } catch {
    // ignore storage errors
  }
  saveWorkspaceStateToDb(userKey, 'hide_fullscreen_exit', hidden);
  return hidden;
}



