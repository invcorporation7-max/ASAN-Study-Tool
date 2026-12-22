import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  CloudSun,
  CloudUpload,
  Code2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FlaskConical,
  Gauge,
  Gift,
  Globe,
  HardDrive,
  KeyRound,
  Keyboard,
  Layers,
  LayoutDashboard,
  Lock,
  Mail,
  MapPin,
  Moon,
  MousePointer,
  Palette,
  PanelLeft,
  Play,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useSuperNav } from '../context/SuperNavContext';
import { MobileThumbnailModal } from './MobileThumbnailModal';
import {
  BASIC_THEME_COLOR_COST,
  CARD_ANIMATION_OPTIONS,
  CARD_ENTRANCE_EFFECT_OPTIONS,
  CARD_EXIT_EFFECT_OPTIONS,
  CARD_EXTRA_SLOT_COST,
  CARD_FREE_ANIMATION_LIMIT,
  CARD_MAX_ANIMATION_LIMIT,
  CARD_MAX_ONGOING_SLOTS,
  CARD_THIRD_ANIMATION_COST,
  type CouponLike,
  ELITE_ANNUAL_TOTAL,
  ELITE_MONTHLY_TOTAL,
  FX_COLOR_PRESETS,
  calculateCustomizationQuote,
  getOngoingCardAnimations,
  getUnlockedCardSlotLimit,
  isCardEntranceId,
  isCardExitId,
  isLoadingStyleUnlocked,
  isTransitionEffectUnlocked,
  LOADING_CUSTOMIZATION_COST,
  LOADING_SCREEN_OPTIONS,
  loadingStyleEffectKey,
  parseCardAnimations,
  PRO_ANNUAL_TOTAL,
  PRO_MONTHLY_TOTAL,
  PROFILE_STATUS_OPTIONS,
  TRANSITION_EFFECT_OPTIONS,
  transitionEffectKey,
} from '../lib/pricing';
import {
  apiFetch,
  apiPublicFetch,
  fetchPublicCredits,
  uploadWorkspaceVaultFile,
} from '../lib/api';
import {
  buildAllLocalBackupBundle,
  loadBootVisualPrefs,
  saveBootVisualPrefs,
  AIM_PRESET_OPTIONS,
  ALL_COMMON_SUBJECTS,
  LOCAL_USER_PROFILE_UPDATED_EVENT,
  SUBJECT_PRESETS_BY_AIM,
  loadLocalUserProfile,
  saveLocalUserProfile,
} from '../lib/localWorkspaceStore';
import {
  FLIP_CARD_MODE_META,
  normalizeFlipCardContentMode,
} from '../lib/flipCardsEngine';
import {
  APP_SHORTCUT_CATALOG,
  CALENDAR_NAV_MODE_UPDATED_EVENT,
  CHEM_LAB_SPECS_UPDATED_EVENT,
  COMPUTER_LAB_COMPONENT_META,
  COMPUTER_LAB_LAYOUT_UPDATED_EVENT,
  DASHBOARD_PREFS_UPDATED_EVENT,
  DASHBOARD_WIDGET_META,
  DEFAULT_DASHBOARD_WIDGET_ORDER,
  DEFAULT_GENERAL_ACTION_SHORTCUTS,
  DEFAULT_HIDDEN_WIDGETS,
  DEFAULT_STUDIO_SHORTCUTS,
  DEFAULT_WIDGET_SIZES,
  GENERAL_ACTION_SHORTCUT_CATALOG,
  HIDE_FULLSCREEN_EXIT_UPDATED_EVENT,
  SIDENAV_ANIMATION_OPTIONS,
  SIDENAV_PREFS_UPDATED_EVENT,
  SIDENAV_VIEW_MODE_UPDATED_EVENT,
  STUDIO_SHORTCUT_CATALOG,
  SUGGESTED_APP_SHORTCUTS,
  WEATHER_PREFS_UPDATED_EVENT,
  type CalendarNavMode,
  type GeneralActionShortcutId,
  type GeneralActionShortcutMap,
  type MeasurementLeastCounts,
  type SidenavViewMode,
  type StopwatchPrefs,
  type StudioShortcutId,
  type StudioShortcutMap,
  type SuperNavHoverPrefs,
  formatKeyboardEventCombo,
  formatLeastCountLabel,
  getEffectiveStopwatchLeastCountUs,
  isGeneralShortcutClash,
  loadAppShortcuts,
  loadCalendarNavMode,
  loadChemLabSpecs,
  loadComputerLabLayoutPrefs,
  loadDashboardPrefs,
  loadGeneralActionShortcuts,
  loadHideFullscreenExit,
  loadMeasurementLeastCounts,
  loadSidenavPrefs,
  loadSidenavViewMode,
  loadStopwatchPrefs,
  loadStudioShortcuts,
  loadSuperNavHoverPrefs,
  loadWeatherPrefs,
  remeasureComputerStopwatchLeastCount,
  resetChemLabSpecs,
  resetComputerLabLayoutPrefs,
  resetMeasurementLeastCounts,
  resetSidenavPrefs,
  saveAppShortcuts,
  saveCalendarNavMode,
  saveChemLabSpecs,
  saveComputerLabLayoutPrefs,
  saveDashboardPrefs,
  saveGeneralActionShortcuts,
  saveHideFullscreenExit,
  saveManualStopwatchLeastCount,
  saveMeasurementLeastCounts,
  saveSidenavPrefs,
  saveSidenavViewMode,
  saveStudioShortcuts,
  saveSuperNavHoverPrefs,
  saveWeatherPrefs,
} from '../lib/workspacePrefs';
import { searchCityGeocode, type WeatherStudyPrefs } from '../lib/weatherFocusEngine';
import type {
  AppShortcutMap,
  CardRadiusOption,
  ChemistryLabSpecs,
  ComputerLabComponentId,
  ComputerLabComponentSize,
  ComputerLabLayoutPrefs,
  ContactMessageItem,
  CreditContributorItem,
  DashboardPreferences,
  DashboardWidgetId,
  FlipCardContentMode,
  FontStyleOption,
  LoadingScreenStyle,
  NavSection,
  PointRewardsConfig,
  ProfileStatusOption,
  SidenavAppearancePrefs,
  TransitionEffectStyle,
  UiDensityOption,
  WorkspacePermissionsConfig,
} from '../types';
import { APP_DOCS_CATALOG } from '../lib/appDocs';
import { CouponSuggestionsBar } from './CouponSuggestionsBar';
import { TechnicalLoadingScreen } from './TechnicalLoadingScreen';
import { ELITE_RING_STYLE_OPTIONS, UserAvatarBadge } from './UserAvatarBadge';

interface MoreFeaturesViewProps {
  onNavigate?: (section: NavSection) => void;
}

export const MoreFeaturesView: React.FC<MoreFeaturesViewProps> = ({ onNavigate }) => {
  const [docSearch, setDocSearch] = useState('');
  const [docCategory, setDocCategory] = useState<string>('All');
  const [expandedIds, setExpandedIds] = useState<string[]>([
    'exam-tracker',
    'whiteboards',
    'dashboard',
    'motion-3d',
  ]);

  const docCategories = [
    'All',
    'Core Study',
    'STEM & Labs',
    'Community & Notes',
    'Workspace & Storage',
    'Account & Customization',
  ];

  const filteredDocs = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    return APP_DOCS_CATALOG.filter((item) => {
      if (docCategory !== 'All' && item.category !== docCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.steps.some((s) => s.toLowerCase().includes(q)) ||
        item.features.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [docSearch, docCategory]);

  const toggleExpandedDoc = (id: string) => {
    setExpandedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="max-w-4xl space-y-6 asan-shine-zone">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            More Features &amp; Official App Documentation
          </h1>
          <span className="rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-700 dark:text-cyan-400">
            ASAN v1.17
          </span>
        </div>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Complete operating manuals, virtual lab guides, and feature references for all ASAN-Study_tool modules.
        </p>
      </div>

      {/* Official Complete App Documentation Reference */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5 asan-card-hover">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-cyan-400">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Official Application Documentation ({filteredDocs.length}/{APP_DOCS_CATALOG.length} Apps)
                </h2>
                <span className="rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-700 dark:text-cyan-400">
                  v1.15 Standard
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Search any study tool, lab simulator, or configuration option to view complete operating instructions and feature checklists.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[230px] flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={docSearch}
                onChange={(e) => setDocSearch(e.target.value)}
                placeholder="Search app or feature..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                setExpandedIds(
                  expandedIds.length === filteredDocs.length
                    ? []
                    : filteredDocs.map((d) => d.id)
                )
              }
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              {expandedIds.length === filteredDocs.length ? 'Collapse All' : 'Expand All'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {docCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setDocCategory(cat)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                docCategory === cat
                  ? 'border-blue-600 dark:border-cyan-400 bg-blue-50 dark:bg-cyan-950/50 text-blue-800 dark:text-cyan-200'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {filteredDocs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No documentation entries match &ldquo;{docSearch}&rdquo;. Try clearing your search filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filteredDocs.map((doc) => {
              const isOpen = expandedIds.includes(doc.id) || docSearch.trim().length > 0;
              return (
                <div
                  key={doc.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/50 p-4 space-y-3 asan-card-hover"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider">
                        <span className="text-blue-700 dark:text-cyan-400">{doc.category}</span>
                        <span className="text-slate-400">·</span>
                        <span
                          className={`rounded px-1.5 py-0.5 border ${
                            doc.tier === 'Elite'
                              ? 'border-blue-300 dark:border-cyan-700 bg-blue-50 dark:bg-cyan-950/60 text-blue-800 dark:text-cyan-300'
                              : doc.tier === 'Pro / Elite'
                                ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {doc.tier}
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                        {doc.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {onNavigate && (
                        <button
                          type="button"
                          onClick={() => onNavigate(doc.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-blue-200 dark:border-cyan-800 bg-blue-50 dark:bg-cyan-950/50 px-2 py-1 text-[11px] font-semibold text-blue-700 dark:text-cyan-300 hover:bg-blue-100 dark:hover:bg-cyan-900/50 cursor-pointer"
                        >
                          Open
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleExpandedDoc(doc.id)}
                        aria-expanded={isOpen}
                        className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                        aria-label={isOpen ? `Collapse ${doc.title}` : `Expand ${doc.title}`}
                      >
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                        />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {doc.summary}
                  </p>

                  {isOpen && (
                    <div className="space-y-3 border-t border-slate-200/80 dark:border-slate-700 pt-3 text-xs">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                          How to Use
                        </div>
                        <ol className="list-decimal pl-4 space-y-1 text-slate-700 dark:text-slate-200 leading-relaxed">
                          {doc.steps.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      </div>
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                          Key Capabilities
                        </div>
                        <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300 leading-relaxed">
                          {doc.features.map((feat) => (
                            <li key={feat}>{feat}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

interface PlansViewProps {
  onNavigate?: (section: NavSection) => void;
  onSaveAllToLocal?: () => boolean;
  onPreviewGateway?: (override?: {
    style?: LoadingScreenStyle;
    effect?: TransitionEffectStyle;
    flipCardMode?: FlipCardContentMode;
    primaryColor?: string;
    secondaryColor?: string;
    previewLabel?: string;
    minDurationMs?: number;
  }) => void;
}

export const PlansView: React.FC<PlansViewProps> = ({
  onNavigate,
  onSaveAllToLocal,
  onPreviewGateway,
}) => {
  const {
    dbUser,
    isGuest,
    isDevAccount,
    isWorkspaceEnabled,
    isSuper,
    isApprovedContributor,
    effectivePlan,
    setViewPlanMode,
    signIn,
    setAccountPassword,
    switchPlanAdmin,
    updateProfile,
    workspacePermissions,
    updateWorkspacePermissions,
    refreshProfile,
  } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const currentPlan = effectivePlan;
  const isAdmin = !isGuest && (dbUser?.role === 'admin' || dbUser?.role === 'super');
  const isActivePro =
    !isGuest &&
    dbUser?.plan === 'pro' &&
    (!dbUser.proExpiresAt || new Date(dbUser.proExpiresAt).getTime() > Date.now());
  const isActiveElite =
    !isGuest &&
    dbUser?.plan === 'elite' &&
    (!dbUser.eliteExpiresAt || new Date(dbUser.eliteExpiresAt).getTime() > Date.now());
  const isActivePaid = isActivePro || isActiveElite;
  const loadingStudioUnlocked = Boolean(dbUser?.unlockedLoadingCustomization);
  const unlockedLoadingEffects = useMemo(
    () => (Array.isArray(dbUser?.unlockedLoadingEffects) ? dbUser.unlockedLoadingEffects : []),
    [dbUser?.unlockedLoadingEffects]
  );
  const hasAnyLoadingUnlock = loadingStudioUnlocked || unlockedLoadingEffects.length > 0;
  const isPaidThemeColorFree =
    !isGuest &&
    (currentPlan === 'pro' ||
      currentPlan === 'elite' ||
      isAdmin ||
      isDevAccount);
  const canCustomizeColors = !isGuest;
  const canCustomizeLoadingColors = isPaidThemeColorFree || hasAnyLoadingUnlock;
  const canCustomizeEliteRing = !isGuest && (currentPlan === 'elite' || isAdmin || isDevAccount);
  const canToggleAnimatedFx = !isGuest && (currentPlan === 'elite' || isAdmin || isDevAccount);
  const canPreviewBasic = !isGuest && !isActivePaid && isAdmin;
  const userKey = isGuest ? 'guest' : dbUser?.uid || 'user';
  const [switching, setSwitching] = useState(false);
  const [fxBusy, setFxBusy] = useState(false);
  const [overlapPendingKey, setOverlapPendingKey] = useState<string | null>(null);
  const [keyInput, setKeyInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [keyStatus, setKeyStatus] = useState<string | null>(null);
  const [keyError, setKeyError] = useState<string | null>(null);
  const [permBusyKey, setPermBusyKey] = useState<string | null>(null);
  const [permStatusMsg, setPermStatusMsg] = useState<string | null>(null);

  // Personalize Account state (Display Name, Username, Password, Bio/Goal/Status/UI, Visual FX Colors, Card Animations, Profile Ring, Loading Studio)
  const [editDisplayName, setEditDisplayName] = useState(dbUser?.displayName || '');
  const [editUsername, setEditUsername] = useState(dbUser?.username || '');
  const [editBio, setEditBio] = useState(dbUser?.bio || '');
  const [editStudyGoal, setEditStudyGoal] = useState(dbUser?.studyGoal || '');
  const [editProfileStatus, setEditProfileStatus] = useState<ProfileStatusOption>(
    ((dbUser?.profileStatus || 'studying') as ProfileStatusOption)
  );
  const [editUiDensity, setEditUiDensity] = useState<UiDensityOption>(
    ((dbUser?.uiDensity || 'comfortable') as UiDensityOption)
  );
  const [editFontStyle, setEditFontStyle] = useState<FontStyleOption>(
    ((dbUser?.fontStyle || 'sans') as FontStyleOption)
  );
  const [editCardRadius, setEditCardRadius] = useState<CardRadiusOption>(
    ((dbUser?.cardRadius || 'rounded') as CardRadiusOption)
  );
  useEffect(() => {
    setEditDisplayName(dbUser?.displayName || '');
    setEditUsername(dbUser?.username || '');
    setEditBio(dbUser?.bio || '');
    setEditStudyGoal(dbUser?.studyGoal || '');
    setEditProfileStatus(((dbUser?.profileStatus || 'studying') as ProfileStatusOption));
    setEditUiDensity(((dbUser?.uiDensity || 'comfortable') as UiDensityOption));
    setEditFontStyle(((dbUser?.fontStyle || 'sans') as FontStyleOption));
    setEditCardRadius(((dbUser?.cardRadius || 'rounded') as CardRadiusOption));
  }, [
    dbUser?.displayName,
    dbUser?.username,
    dbUser?.bio,
    dbUser?.studyGoal,
    dbUser?.profileStatus,
    dbUser?.uiDensity,
    dbUser?.fontStyle,
    dbUser?.cardRadius,
  ]);
  const [extrasSaving, setExtrasSaving] = useState(false);
  const [extrasNotice, setExtrasNotice] = useState<string | null>(null);
  const [extrasError, setExtrasError] = useState<string | null>(null);
  const [localSaveNotice, setLocalSaveNotice] = useState<string | null>(null);

  const [profileSaving, setProfileSaving] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [fxPrimaryColor, setFxPrimaryColor] = useState(dbUser?.visualEffectColor || '');
  const [fxSecondaryColor, setFxSecondaryColor] = useState(dbUser?.visualEffectSecondaryColor || '');
  const [fxColorStatus, setFxColorStatus] = useState<string | null>(null);
  const [ringSaving, setRingSaving] = useState(false);
  const [cardAnimSaving, setCardAnimSaving] = useState(false);
  const [cardAnimNotice, setCardAnimNotice] = useState<string | null>(null);
  const [cardAnimError, setCardAnimError] = useState<string | null>(null);
  const [pendingThirdAnimId, setPendingThirdAnimId] = useState<string | null>(null);
  const [cardCouponInput, setCardCouponInput] = useState('');
  const [cardCouponObj, setCardCouponObj] = useState<CouponLike | null>(null);
  const [cardBogoBonusKey, setCardBogoBonusKey] = useState('');
  const [entrancePreviewNonce, setEntrancePreviewNonce] = useState(0);
  const [exitPreviewActive, setExitPreviewActive] = useState(false);

  // Loading Screen & Transition Customization Studio (30 Pts per single effect)
  const [loadingStudioSaving, setLoadingStudioSaving] = useState(false);
  const [loadingStudioNotice, setLoadingStudioNotice] = useState<string | null>(null);
  const [loadingStudioError, setLoadingStudioError] = useState<string | null>(null);
  const [loadingPrimaryColor, setLoadingPrimaryColor] = useState(dbUser?.loadingEffectColor || '');
  const [loadingSecondaryColor, setLoadingSecondaryColor] = useState(
    dbUser?.loadingEffectSecondaryColor || ''
  );
  const [loadingColorBusy, setLoadingColorBusy] = useState(false);
  const [loadingColorNotice, setLoadingColorNotice] = useState<string | null>(null);
  const [loadingCouponInput, setLoadingCouponInput] = useState('');
  const [loadingCouponObj, setLoadingCouponObj] = useState<CouponLike | null>(null);
  const [loadingBogoBonusKey, setLoadingBogoBonusKey] = useState('');
  const [previewEffectState, setPreviewEffectState] = useState<{
    style?: LoadingScreenStyle;
    transition?: TransitionEffectStyle;
    label?: string;
  } | null>(null);
  const [pendingLoadingUnlock, setPendingLoadingUnlock] = useState<{
    style?: LoadingScreenStyle;
    transition?: TransitionEffectStyle;
    key: string;
    name: string;
  } | null>(null);

  // Stopwatch & Measurement Device Least Count Preferences
  const [stopwatchPrefs, setStopwatchPrefs] = useState<StopwatchPrefs>(() =>
    loadStopwatchPrefs(userKey)
  );
  const [stopwatchCalibrating, setStopwatchCalibrating] = useState(false);
  const [stopwatchNotice, setStopwatchNotice] = useState<string | null>(null);
  const [swManualUnit, setSwManualUnit] = useState<'us' | 'ms' | 's'>('ms');
  const [swManualValue, setSwManualValue] = useState<string>(() => {
    const initial = getEffectiveStopwatchLeastCountUs(loadStopwatchPrefs(userKey));
    return String(Number((initial / 1000).toFixed(3)));
  });
  const [measurementLc, setMeasurementLc] = useState<MeasurementLeastCounts>(() =>
    loadMeasurementLeastCounts(userKey)
  );
  const [deviceLcNotice, setDeviceLcNotice] = useState<string | null>(null);
  const [superNavHoverPrefs, setSuperNavHoverPrefs] = useState<SuperNavHoverPrefs>(() =>
    loadSuperNavHoverPrefs(userKey)
  );
  const [sidenavPrefs, setSidenavPrefs] = useState<SidenavAppearancePrefs>(() =>
    loadSidenavPrefs(userKey)
  );
  const [dashboardPrefs, setDashboardPrefs] = useState<DashboardPreferences>(() =>
    loadDashboardPrefs(userKey)
  );
  const [computerLabLayout, setComputerLabLayout] = useState<ComputerLabLayoutPrefs>(() =>
    loadComputerLabLayoutPrefs(userKey)
  );
  const [chemSpecs, setChemSpecs] = useState<ChemistryLabSpecs>(() =>
    loadChemLabSpecs(userKey)
  );
  const [labSpecsNotice, setLabSpecsNotice] = useState<string | null>(null);
  const [weatherPrefs, setWeatherPrefs] = useState<WeatherStudyPrefs>(() =>
    loadWeatherPrefs(userKey)
  );
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<
    Array<{ name: string; country: string; admin1?: string; latitude: number; longitude: number }>
  >([]);
  const [searchingCity, setSearchingCity] = useState(false);
  const [weatherCityNotice, setWeatherCityNotice] = useState<string | null>(null);
  const [calendarNavMode, setCalendarNavMode] = useState<CalendarNavMode>(() =>
    loadCalendarNavMode(userKey)
  );
  const [sidenavViewMode, setSidenavViewMode] = useState<SidenavViewMode>(() =>
    loadSidenavViewMode(userKey)
  );
  const [hideFullscreenExit, setHideFullscreenExit] = useState<boolean>(() =>
    loadHideFullscreenExit(userKey)
  );
  const [flipCardMode, setFlipCardMode] = useState<FlipCardContentMode>(() =>
    normalizeFlipCardContentMode(loadBootVisualPrefs().flipCardContentMode)
  );
  const [localGreetingNameInput, setLocalGreetingNameInput] = useState<string>(() =>
    loadLocalUserProfile(userKey).customGreetingName
  );
  const [userAimInput, setUserAimInput] = useState<string>(() =>
    loadLocalUserProfile(userKey).aim
  );
  const [userSubjectsList, setUserSubjectsList] = useState<string[]>(() =>
    loadLocalUserProfile(userKey).subjects
  );
  const [newCustomSubjectInput, setNewCustomSubjectInput] = useState('');
  const [localProfileSavedMsg, setLocalProfileSavedMsg] = useState<string | null>(null);
  const [inspectedCardAnimId, setInspectedCardAnimId] = useState<string>(() => {
    const first = parseCardAnimations(dbUser?.cardAnimations)[0];
    return first || CARD_ANIMATION_OPTIONS[0]?.id || 'lift';
  });
  const [inspectedLoadingStyleId, setInspectedLoadingStyleId] = useState<LoadingScreenStyle>(
    () => ((dbUser?.loadingScreenStyle || 'tech-circles') as LoadingScreenStyle)
  );
  const [inspectedTransitionId, setInspectedTransitionId] = useState<TransitionEffectStyle>(
    () => ((dbUser?.transitionEffect || 'gateway-zoom') as TransitionEffectStyle)
  );

  useEffect(() => {
    setSuperNavHoverPrefs(loadSuperNavHoverPrefs(userKey));
    setSidenavPrefs(loadSidenavPrefs(userKey));
    setDashboardPrefs(loadDashboardPrefs(userKey));
    setComputerLabLayout(loadComputerLabLayoutPrefs(userKey));
    setChemSpecs(loadChemLabSpecs(userKey));
    setWeatherPrefs(loadWeatherPrefs(userKey));
    setCalendarNavMode(loadCalendarNavMode(userKey));
    setSidenavViewMode(loadSidenavViewMode(userKey));
    setHideFullscreenExit(loadHideFullscreenExit(userKey));
    const lp = loadLocalUserProfile(userKey);
    setLocalGreetingNameInput(lp.customGreetingName);
    setUserAimInput(lp.aim);
    setUserSubjectsList(lp.subjects);
  }, [userKey]);

  useEffect(() => {
    const syncDash = () => setDashboardPrefs(loadDashboardPrefs(userKey));
    const syncSide = () => setSidenavPrefs(loadSidenavPrefs(userKey));
    const syncComp = () => setComputerLabLayout(loadComputerLabLayoutPrefs(userKey));
    const syncChem = () => setChemSpecs(loadChemLabSpecs(userKey));
    const syncWeather = () => setWeatherPrefs(loadWeatherPrefs(userKey));
    const syncCalNav = () => setCalendarNavMode(loadCalendarNavMode(userKey));
    const syncSideMode = () => setSidenavViewMode(loadSidenavViewMode(userKey));
    const syncHideFsExit = () => setHideFullscreenExit(loadHideFullscreenExit(userKey));
    const syncLocalProf = () => {
      const lp = loadLocalUserProfile(userKey);
      setLocalGreetingNameInput(lp.customGreetingName);
      setUserAimInput(lp.aim);
      setUserSubjectsList(lp.subjects);
    };
    window.addEventListener(DASHBOARD_PREFS_UPDATED_EVENT, syncDash);
    window.addEventListener(SIDENAV_PREFS_UPDATED_EVENT, syncSide);
    window.addEventListener(COMPUTER_LAB_LAYOUT_UPDATED_EVENT, syncComp);
    window.addEventListener(CHEM_LAB_SPECS_UPDATED_EVENT, syncChem);
    window.addEventListener(WEATHER_PREFS_UPDATED_EVENT, syncWeather);
    window.addEventListener(CALENDAR_NAV_MODE_UPDATED_EVENT, syncCalNav);
    window.addEventListener(SIDENAV_VIEW_MODE_UPDATED_EVENT, syncSideMode);
    window.addEventListener(HIDE_FULLSCREEN_EXIT_UPDATED_EVENT, syncHideFsExit);
    window.addEventListener(LOCAL_USER_PROFILE_UPDATED_EVENT, syncLocalProf);
    return () => {
      window.removeEventListener(DASHBOARD_PREFS_UPDATED_EVENT, syncDash);
      window.removeEventListener(SIDENAV_PREFS_UPDATED_EVENT, syncSide);
      window.removeEventListener(COMPUTER_LAB_LAYOUT_UPDATED_EVENT, syncComp);
      window.removeEventListener(CHEM_LAB_SPECS_UPDATED_EVENT, syncChem);
      window.removeEventListener(WEATHER_PREFS_UPDATED_EVENT, syncWeather);
      window.removeEventListener(CALENDAR_NAV_MODE_UPDATED_EVENT, syncCalNav);
      window.removeEventListener(SIDENAV_VIEW_MODE_UPDATED_EVENT, syncSideMode);
      window.removeEventListener(HIDE_FULLSCREEN_EXIT_UPDATED_EVENT, syncHideFsExit);
      window.removeEventListener(LOCAL_USER_PROFILE_UPDATED_EVENT, syncLocalProf);
    };
  }, [userKey]);

  // Keyboard Shortcuts state (General vs. App-Specific)
  const [shortcutCategoryTab, setShortcutCategoryTab] = useState<'general' | 'app-specific'>('general');
  const [shortcutMap, setShortcutMap] = useState<AppShortcutMap>(() => loadAppShortcuts(userKey));
  const [generalActionMap, setGeneralActionMap] = useState<GeneralActionShortcutMap>(
    () => loadGeneralActionShortcuts(userKey)
  );
  const [studioShortcutMap, setStudioShortcutMap] = useState<StudioShortcutMap>(
    () => loadStudioShortcuts(userKey)
  );
  const [recordingTarget, setRecordingTarget] = useState<
    | { scope: 'app'; id: NavSection }
    | { scope: 'general'; id: GeneralActionShortcutId }
    | { scope: 'studio'; id: StudioShortcutId }
    | null
  >(null);
  const [shortcutNotice, setShortcutNotice] = useState<string | null>(null);
  const [rewards, setRewards] = useState<PointRewardsConfig>({
    noteCreate: 0,
    calendarStudyEvent: 5,
    questionPaperUpload: 75,
    studyMaterialUpload: 0,
    examTimer30Min: 10,
    contributorWeekly: 120,
    forumSatisfactoryAnswer: 25,
  });

  useEffect(() => {
    setEditDisplayName(dbUser?.displayName || '');
    setEditUsername(dbUser?.username || '');
    setFxPrimaryColor(dbUser?.visualEffectColor || '');
    setFxSecondaryColor(dbUser?.visualEffectSecondaryColor || '');
    setLoadingPrimaryColor(dbUser?.loadingEffectColor || '');
    setLoadingSecondaryColor(dbUser?.loadingEffectSecondaryColor || '');
    setEditBio(dbUser?.bio || '');
    setEditStudyGoal(dbUser?.studyGoal || '');
    setEditProfileStatus(((dbUser?.profileStatus || 'studying') as ProfileStatusOption));
    setEditUiDensity(((dbUser?.uiDensity || 'comfortable') as UiDensityOption));
    setEditFontStyle(((dbUser?.fontStyle || 'sans') as FontStyleOption));
    setEditCardRadius(((dbUser?.cardRadius || 'rounded') as CardRadiusOption));
  }, [
    dbUser?.displayName,
    dbUser?.username,
    dbUser?.visualEffectColor,
    dbUser?.visualEffectSecondaryColor,
    dbUser?.loadingEffectColor,
    dbUser?.loadingEffectSecondaryColor,
    dbUser?.bio,
    dbUser?.studyGoal,
    dbUser?.profileStatus,
    dbUser?.uiDensity,
    dbUser?.fontStyle,
    dbUser?.cardRadius,
  ]);

  useEffect(() => {
    setShortcutMap(loadAppShortcuts(userKey));
    setGeneralActionMap(loadGeneralActionShortcuts(userKey));
    setStudioShortcutMap(loadStudioShortcuts(userKey));
    const sw = loadStopwatchPrefs(userKey);
    setStopwatchPrefs(sw);
    setMeasurementLc(loadMeasurementLeastCounts(userKey));
    const effUs = getEffectiveStopwatchLeastCountUs(sw);
    setSwManualUnit('ms');
    setSwManualValue(String(Number((effUs / 1000).toFixed(3))));
  }, [userKey]);

  useEffect(() => {
    if (!recordingTarget) {
      delete document.body.dataset.recordingShortcut;
      return;
    }
    document.body.dataset.recordingShortcut = '1';

    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.key === 'Escape' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        setRecordingTarget(null);
        setShortcutNotice('Shortcut recording cancelled.');
        return;
      }

      const allowSingleKey = recordingTarget.scope === 'studio';
      const combo = formatKeyboardEventCombo(e, { allowSingleKey });
      if (!combo) {
        setShortcutNotice(
          allowSingleKey
            ? 'Press any key or key combination (e.g. ArrowUp, O, I, Alt+I, Space). Press Esc to cancel.'
            : 'Hold Alt, Ctrl, or Meta + a key (or press F1–F12) to assign a general shortcut. Press Esc to cancel.'
        );
        return;
      }

      if (recordingTarget.scope === 'app') {
        const secId = recordingTarget.id;
        const targetEntry = APP_SHORTCUT_CATALOG.find((item) => item.id === secId);
        let conflictMsg: string | null = null;
        setGeneralActionMap((prevGen) => {
          const nextGen = { ...prevGen };
          let changedGen = false;
          for (const [gk, gv] of Object.entries(nextGen) as [GeneralActionShortcutId, string | undefined][]) {
            if (gv === combo) {
              delete nextGen[gk];
              changedGen = true;
              const lbl = GENERAL_ACTION_SHORTCUT_CATALOG.find((g) => g.id === gk)?.label || gk;
              conflictMsg = `removed from ${lbl}`;
            }
          }
          if (changedGen) saveGeneralActionShortcuts(userKey, nextGen);
          return changedGen ? nextGen : prevGen;
        });
        setShortcutMap((prev) => {
          const next: AppShortcutMap = { ...prev };
          for (const [sec, existing] of Object.entries(next) as [NavSection, string | undefined][]) {
            if (sec !== secId && existing === combo) {
              delete next[sec];
              const lbl = APP_SHORTCUT_CATALOG.find((c) => c.id === sec)?.label || sec;
              conflictMsg = `removed from ${lbl}`;
            }
          }
          next[secId] = combo;
          saveAppShortcuts(userKey, next);
          setShortcutNotice(
            conflictMsg
              ? `Assigned ${combo} to ${targetEntry?.label || secId} (${conflictMsg}).`
              : `Assigned ${combo} to ${targetEntry?.label || secId}.`
          );
          return next;
        });
      } else if (recordingTarget.scope === 'general') {
        const actId = recordingTarget.id;
        const targetEntry = GENERAL_ACTION_SHORTCUT_CATALOG.find((item) => item.id === actId);
        let conflictMsg: string | null = null;
        setShortcutMap((prevApp) => {
          const nextApp = { ...prevApp };
          let changedApp = false;
          for (const [sec, existing] of Object.entries(nextApp) as [NavSection, string | undefined][]) {
            if (existing === combo) {
              delete nextApp[sec];
              changedApp = true;
              const lbl = APP_SHORTCUT_CATALOG.find((c) => c.id === sec)?.label || sec;
              conflictMsg = `removed from ${lbl}`;
            }
          }
          if (changedApp) saveAppShortcuts(userKey, nextApp);
          return changedApp ? nextApp : prevApp;
        });
        setGeneralActionMap((prev) => {
          const next: GeneralActionShortcutMap = { ...prev };
          for (const [gk, existing] of Object.entries(next) as [GeneralActionShortcutId, string | undefined][]) {
            if (gk !== actId && existing === combo) {
              delete next[gk];
              const lbl = GENERAL_ACTION_SHORTCUT_CATALOG.find((c) => c.id === gk)?.label || gk;
              conflictMsg = `removed from ${lbl}`;
            }
          }
          next[actId] = combo;
          saveGeneralActionShortcuts(userKey, next);
          setShortcutNotice(
            conflictMsg
              ? `Assigned ${combo} to ${targetEntry?.label || actId} (${conflictMsg}).`
              : `Assigned ${combo} to ${targetEntry?.label || actId}.`
          );
          return next;
        });
      } else if (recordingTarget.scope === 'studio') {
        const studioId = recordingTarget.id;
        const targetEntry = STUDIO_SHORTCUT_CATALOG.find((item) => item.id === studioId);
        if (isGeneralShortcutClash(userKey, combo)) {
          setShortcutNotice(
            `Cannot assign ${combo} to ${targetEntry?.label || studioId} because it is already used as a General Shortcut.`
          );
          setRecordingTarget(null);
          return;
        }
        setStudioShortcutMap((prev) => {
          const next: StudioShortcutMap = { ...prev };
          let replacedLabel: string | null = null;
          for (const [sk, existing] of Object.entries(next) as [StudioShortcutId, string | undefined][]) {
            const candidate = STUDIO_SHORTCUT_CATALOG.find((c) => c.id === sk);
            if (sk !== studioId && existing === combo && candidate?.app === targetEntry?.app) {
              delete next[sk];
              replacedLabel = candidate?.label || sk;
            }
          }
          next[studioId] = combo;
          saveStudioShortcuts(userKey, next);
          setShortcutNotice(
            replacedLabel
              ? `Assigned ${combo} to ${targetEntry?.label || studioId} (removed from ${replacedLabel}).`
              : `Assigned ${combo} to ${targetEntry?.label || studioId}.`
          );
          return next;
        });
      }

      setRecordingTarget(null);
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      delete document.body.dataset.recordingShortcut;
    };
  }, [recordingTarget, userKey]);

  useEffect(() => {
    let active = true;
    apiPublicFetch<PointRewardsConfig | { rewards?: PointRewardsConfig }>('/api/point-rewards')
      .then((res) => {
        const cfg = (res as { rewards?: PointRewardsConfig })?.rewards || (res as PointRewardsConfig);
        if (active && cfg && typeof cfg.questionPaperUpload === 'number') {
          setRewards({ ...cfg, forumSatisfactoryAnswer: cfg.forumSatisfactoryAnswer ?? 25 });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleToggleWorkspacePerm = async (
    item: { key: keyof WorkspacePermissionsConfig; title: string; desc: string },
    nextVal: boolean
  ) => {
    setPermStatusMsg(null);
    setPermBusyKey(item.key);
    try {
      await updateWorkspacePermissions({ [item.key]: nextVal });
      setPermStatusMsg(
        nextVal
          ? `Enabled ${item.title} inside your Encrypted ASAN-Master-Folder Workspace.`
          : `Disabled ${item.title}.`
      );
    } finally {
      setPermBusyKey(null);
    }
  };

  const handleSetAllWorkspacePerms = async (enabled: boolean) => {
    setPermStatusMsg(null);
    setPermBusyKey('all');
    try {
      await updateWorkspacePermissions({
        driveSync: enabled,
        docsExport: enabled,
        sheetsSync: enabled,
        meetRooms: enabled,
      });
      setPermStatusMsg(
        enabled
          ? 'Enabled all Encrypted Workspace features (zero Google OAuth prompts).'
          : 'All Workspace functions have been disabled.'
      );
    } finally {
      setPermBusyKey(null);
    }
  };

  const submitRedeemKey = async (cleaned: string, proHandling?: 'keep' | 'cancel') => {
    setRedeeming(true);
    setKeyStatus(null);
    setKeyError(null);
    try {
      const res = await apiFetch<{ message?: string }>('/api/subscriptions/redeem-key', {
        method: 'POST',
        body: JSON.stringify({
          keyCode: cleaned,
          ...(proHandling ? { proHandling } : {}),
        }),
      });
      setKeyInput('');
      setOverlapPendingKey(null);
      await refreshProfile();
      setKeyStatus(res.message || 'License key activated successfully!');
    } catch (err) {
      const code = (err as { code?: string })?.code;
      const msg = err instanceof Error ? err.message : 'Failed to activate license key';
      if (
        code === 'PRO_OVERLAP_CHOICE_REQUIRED' ||
        /keep or cancel Pro|keep.*cancel/i.test(msg)
      ) {
        setOverlapPendingKey(cleaned);
        setKeyError(
          'Your account has an active Pro plan. Elite includes all Pro features — choose whether to Keep Pro (resumes after Elite) or Cancel Pro now.'
        );
      } else {
        setKeyError(msg);
      }
    } finally {
      setRedeeming(false);
    }
  };

  const handleRedeemKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = keyInput.trim().toUpperCase();
    if (!cleaned) return;
    await submitRedeemKey(cleaned);
  };

  const tiers = [
    {
      id: 'basic' as const,
      name: 'Basic Plan',
      audience: 'Logged in Account · 500 Initial Points · Blue Ring',
      price: 'Free on Login',
      features: [
        'Unlimited A4 PDF notes & unlimited tasks + Exam Master Cards view',
        `500 initial points + earn points (+${rewards.questionPaperUpload} paper, +${rewards.forumSatisfactoryAnswer} forum answer, +${rewards.examTimer30Min}/30m exam timer, +${rewards.calendarStudyEvent} study calendar${
          rewards.noteCreate > 0 ? `, +${rewards.noteCreate} note` : ''
        })`,
        'Study Forum (Global Q&A, Groups, 1-to-1 DMs), Metered Formula Calculator (30 pts/hr + 8 pt app fee) & Upgraded Tool Mail',
        'Repository rentals & purchases (+3 pt platform fee)',
      ],
    },
    {
      id: 'pro' as const,
      name: 'Pro Plan',
      audience: 'Rainbow Ring · 475 + 25 Fee / Mo · 11+1 Annual',
      price: `${PRO_MONTHLY_TOTAL} Pts / Mo · ${PRO_ANNUAL_TOTAL.toLocaleString()} Pts / Yr`,
      features: [
        'Everything in Basic + Study Time Logger (In/Out − 2.5% − Sleep)',
        'Unlimited Formula Equation & Case Calculator (Pro included; no hourly pts needed)',
        'Specialized Calculators Suite — Lite Version (Calculus, Coords, Algebra, Vector & 3D, Trig)',
        'PDF Tool: A4 Booklet & Imposition Studio + Google Workspace Sync',
        '8-char Pro License Key (cannot pause once active; willing cancel subject to non-refundable 25-pt fee)',
      ],
    },
    {
      id: 'elite' as const,
      name: 'Elite Plan',
      audience: 'Points or 12-Char Key Only · Animated Navy/Aqua Ring · 50% Off',
      price: `${ELITE_MONTHLY_TOTAL} Pts / Mo · ${ELITE_ANNUAL_TOTAL.toLocaleString()} Pts / Yr`,
      features: [
        'Includes ALL Pro features (with Keep/Cancel choice if upgrading over active Pro)',
        'Exclusive Access: The Virtual Laboratories (Mechanics, Optics, Titration, RC Lab) & The 3D Motion Visualizer',
        '50% Automatic Discount on ALL Study Material Repository items & Metered Apps (platform fees 3 / 8 pts still apply)',
        'Animated Elite Visual Effects (Navy Blue light / Aqua dark border glow, periodic shine sweep & ring shine)',
        '12-char Elite License Key (725 + 25 fee / mo · 8,000 pts / yr for 11+1 months + 25 fee)',
      ],
    },
  ];

  const handlePlanSwitch = async (planId: 'basic' | 'pro') => {
    setSwitching(true);
    try {
      await switchPlanAdmin(planId);
    } finally {
      setSwitching(false);
    }
  };

  const handleToggleLowerPreview = async (mode: 'auto' | 'basic') => {
    setSwitching(true);
    try {
      await setViewPlanMode(mode);
    } finally {
      setSwitching(false);
    }
  };

  const handleToggleEliteEffects = async () => {
    if (!canToggleAnimatedFx || !dbUser) return;
    setFxBusy(true);
    try {
      const next = dbUser.eliteVisualEffects === false;
      await updateProfile({ eliteVisualEffects: next });
    } finally {
      setFxBusy(false);
    }
  };

  const activeCardAnimations =
    !isGuest && dbUser
      ? parseCardAnimations(dbUser.cardAnimations, currentPlan, dbUser.role)
      : [];
  const activeOngoingCardAnimations = getOngoingCardAnimations(activeCardAnimations);
  const activeCardEntranceId =
    activeCardAnimations.find((id) => isCardEntranceId(id)) || '';
  const activeCardExitId =
    activeCardAnimations.find((id) => isCardExitId(id)) || '';
  const unlockedCardSlotLimit = getUnlockedCardSlotLimit(
    dbUser?.cardThirdAnimUnlocked,
    unlockedLoadingEffects
  );
  const nextUnlockableSlotNumber = Math.min(
    CARD_MAX_ONGOING_SLOTS,
    unlockedCardSlotLimit + 1
  );

  const handleToggleCardAnimation = async (animId: string) => {
    if (isGuest || !dbUser) return;
    setCardAnimNotice(null);
    setCardAnimError(null);
    const isSelected = activeCardAnimations.includes(animId as (typeof activeCardAnimations)[number]);
    const next = isSelected
      ? activeCardAnimations.filter((id) => id !== animId)
      : [...activeCardAnimations, animId];

    const nextOngoing = getOngoingCardAnimations(next);
    if (nextOngoing.length > CARD_MAX_ONGOING_SLOTS || next.length > CARD_MAX_ANIMATION_LIMIT) {
      setCardAnimError(
        `Maximum of ${CARD_MAX_ONGOING_SLOTS} ongoing card animations can be active at once. Turn off one first to swap.`
      );
      return;
    }

    if (!isSelected && nextOngoing.length > unlockedCardSlotLimit) {
      setPendingThirdAnimId(animId);
      return;
    }

    setPendingThirdAnimId(null);
    setCardAnimSaving(true);
    try {
      await updateProfile({ cardAnimations: next });
      setCardAnimNotice(
        isSelected
          ? `Disabled ${CARD_ANIMATION_OPTIONS.find((o) => o.id === animId)?.name || animId} on cards.`
          : `Applied ${CARD_ANIMATION_OPTIONS.find((o) => o.id === animId)?.name || animId} (${nextOngoing.length}/${unlockedCardSlotLimit} ongoing active).`
      );
    } catch (err) {
      setCardAnimError(err instanceof Error ? err.message : 'Failed to update card animations.');
    } finally {
      setCardAnimSaving(false);
    }
  };

  const handleUnlockAndApplyThirdAnim = async () => {
    if (isGuest || !dbUser || !pendingThirdAnimId) return;
    setCardAnimError(null);
    setCardAnimNotice(null);
    const targetOngoingSlot =
      pendingThirdAnimId === '__NEXT_SLOT__'
        ? nextUnlockableSlotNumber
        : Math.max(nextUnlockableSlotNumber, activeOngoingCardAnimations.length + 1);

    const next =
      pendingThirdAnimId === '__NEXT_SLOT__' ||
      activeCardAnimations.includes(pendingThirdAnimId as (typeof activeCardAnimations)[number])
        ? activeCardAnimations
        : [...activeCardAnimations, pendingThirdAnimId].slice(0, CARD_MAX_ANIMATION_LIMIT);

    setCardAnimSaving(true);
    try {
      const couponClean = cardCouponInput.trim().toUpperCase();
      await updateProfile({
        cardAnimations: next,
        ...(targetOngoingSlot <= 3
          ? { unlockThirdCardAnimation: true }
          : { unlockNextCardSlot: true }),
        ...(couponClean ? { couponCode: couponClean } : {}),
        ...(cardBogoBonusKey ? { bonusEffectKey: cardBogoBonusKey } : {}),
      });
      setPendingThirdAnimId(null);
      setCardCouponInput('');
      setCardCouponObj(null);
      setCardBogoBonusKey('');
      const updatedCount = getOngoingCardAnimations(next).length;
      setCardAnimNotice(
        `Unlocked Slot #${targetOngoingSlot} (${updatedCount}/${targetOngoingSlot} card animations active)!`
      );
    } catch (err) {
      setCardAnimError(err instanceof Error ? err.message : 'Failed to unlock card animation slot.');
    } finally {
      setCardAnimSaving(false);
    }
  };

  const handleSetCardLifecycleEffect = async (
    kind: 'entrance' | 'exit',
    effectId: string
  ) => {
    if (isGuest || !dbUser) return;
    setCardAnimNotice(null);
    setCardAnimError(null);
    const base = activeCardAnimations.filter((id) =>
      kind === 'entrance' ? !isCardEntranceId(id) : !isCardExitId(id)
    );
    const next = effectId ? [...base, effectId] : base;
    setCardAnimSaving(true);
    try {
      await updateProfile({ cardAnimations: next });
      if (kind === 'entrance') {
        setEntrancePreviewNonce((n) => n + 1);
      } else if (effectId) {
        setExitPreviewActive(true);
        window.setTimeout(() => setExitPreviewActive(false), 650);
      }
      const list = kind === 'entrance' ? CARD_ENTRANCE_EFFECT_OPTIONS : CARD_EXIT_EFFECT_OPTIONS;
      const optName = list.find((o) => o.id === effectId)?.name;
      setCardAnimNotice(
        effectId
          ? `Applied card ${kind} effect: ${optName || effectId}.`
          : `Turned off card ${kind} effect.`
      );
    } catch (err) {
      setCardAnimError(
        err instanceof Error ? err.message : `Failed to update card ${kind} effect.`
      );
    } finally {
      setCardAnimSaving(false);
    }
  };

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest || !dbUser) return;
    setProfileNotice(null);
    setProfileError(null);
    const cleanName = editDisplayName.trim();
    const cleanUser = editUsername.trim().toLowerCase().replace(/^@+/, '');
    if (!cleanName) {
      setProfileError('Display name cannot be empty.');
      return;
    }
    if (!/^[a-z0-9_.-]{3,32}$/.test(cleanUser)) {
      setProfileError('Username must be 3–32 characters (letters, numbers, _, ., -).');
      return;
    }
    if (
      cleanUser === 'public' ||
      cleanUser === 'self' ||
      cleanUser === 'everyone' ||
      cleanUser === 'system'
    ) {
      setProfileError(`Username "@${cleanUser}" is reserved and cannot be used.`);
      return;
    }
    setProfileSaving(true);
    try {
      await updateProfile({ displayName: cleanName, username: cleanUser });
      setEditUsername(cleanUser);
      setProfileNotice(`Account name and @${cleanUser} updated across workspace.`);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Failed to update account details.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest || !dbUser) return;
    setPasswordNotice(null);
    setPasswordError(null);
    if (newPasswordInput.length < 6) {
      setPasswordError('Password must be at least 6 characters.');
      return;
    }
    if (newPasswordInput !== confirmPasswordInput) {
      setPasswordError('Password confirmation does not match.');
      return;
    }
    setPasswordSaving(true);
    try {
      const msg = await setAccountPassword(newPasswordInput);
      setNewPasswordInput('');
      setConfirmPasswordInput('');
      setPasswordNotice(msg || 'Password saved successfully.');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleSaveFxColors = async (primary: string, secondary: string) => {
    if (!canCustomizeColors || !dbUser) return;
    setFxBusy(true);
    setFxColorStatus(null);
    try {
      setFxPrimaryColor(primary);
      setFxSecondaryColor(secondary);
      await updateProfile({
        visualEffectColor: primary,
        visualEffectSecondaryColor: secondary,
      });
      if (!isPaidThemeColorFree) {
        setFxColorStatus(
          `Theme applied (-${BASIC_THEME_COLOR_COST} pts). Your color accents are now saved across your account.`
        );
      } else {
        setFxColorStatus(primary ? 'Custom visual effect colors applied.' : 'Restored theme default effect colors.');
      }
    } catch (err) {
      setFxColorStatus(err instanceof Error ? err.message : 'Failed to update visual effect colors.');
    } finally {
      setFxBusy(false);
    }
  };

  const handleSelectRingStyle = async (styleId: string) => {
    if (!canCustomizeEliteRing || !dbUser) return;
    setRingSaving(true);
    try {
      await updateProfile({ eliteRingStyle: styleId });
    } finally {
      setRingSaving(false);
    }
  };

  const handleSaveExtras = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest || !dbUser) return;
    setExtrasNotice(null);
    setExtrasError(null);
    setExtrasSaving(true);
    try {
      await updateProfile({
        bio: editBio.trim(),
        studyGoal: editStudyGoal.trim(),
        profileStatus: editProfileStatus,
        uiDensity: editUiDensity,
        fontStyle: editFontStyle,
        cardRadius: editCardRadius,
      });
      setExtrasNotice('Bio, study goal, status & interface style saved.');
    } catch (err) {
      setExtrasError(err instanceof Error ? err.message : 'Failed to save interface & profile preferences.');
    } finally {
      setExtrasSaving(false);
    }
  };

  const handleToggleGatewayEnabled = async () => {
    if (isGuest || !dbUser) return;
    setLoadingStudioError(null);
    setLoadingStudioNotice(null);
    setLoadingStudioSaving(true);
    try {
      const next = dbUser.gatewayTransitions === false;
      await updateProfile({ gatewayTransitions: next });
      setLoadingStudioNotice(
        next ? 'Gateway page transitions enabled.' : 'Gateway page transitions turned off (instant page switches).'
      );
    } catch (err) {
      setLoadingStudioError(err instanceof Error ? err.message : 'Failed to toggle gateway transitions.');
    } finally {
      setLoadingStudioSaving(false);
    }
  };

  const effectiveLoadingPrimaryPreview =
    loadingPrimaryColor || fxPrimaryColor || dbUser?.loadingEffectColor || dbUser?.visualEffectColor || '';
  const effectiveLoadingSecondaryPreview =
    loadingSecondaryColor ||
    fxSecondaryColor ||
    dbUser?.loadingEffectSecondaryColor ||
    dbUser?.visualEffectSecondaryColor ||
    '';

  const handleSaveLoadingColors = async (primary: string, secondary: string) => {
    if (isGuest || !dbUser) return;
    setLoadingColorBusy(true);
    setLoadingColorNotice(null);
    setLoadingStudioError(null);
    try {
      setLoadingPrimaryColor(primary);
      setLoadingSecondaryColor(secondary);
      await updateProfile({
        loadingEffectColor: primary,
        loadingEffectSecondaryColor: secondary,
      });
      setLoadingColorNotice(
        primary
          ? 'Applied separate Loading Screen color palette.'
          : 'Loading Screen now matches your Visual Effect Colors.'
      );
    } catch (err) {
      setLoadingStudioError(
        err instanceof Error ? err.message : 'Failed to update loading screen colors.'
      );
    } finally {
      setLoadingColorBusy(false);
    }
  };

  const handlePreviewLoadingOption = (opts: {
    style?: LoadingScreenStyle;
    transition?: TransitionEffectStyle;
    flipCardMode?: FlipCardContentMode;
    label: string;
  }) => {
    setPreviewEffectState({
      style: opts.style || previewEffectState?.style,
      transition: opts.transition || previewEffectState?.transition,
      label: opts.label,
    });
    onPreviewGateway?.({
      style:
        opts.style ||
        previewEffectState?.style ||
        ((dbUser?.loadingScreenStyle || 'tech-circles') as LoadingScreenStyle),
      effect:
        opts.transition && opts.transition !== 'none'
          ? opts.transition
          : ((dbUser?.transitionEffect && dbUser.transitionEffect !== 'none'
              ? dbUser.transitionEffect
              : 'gateway-zoom') as TransitionEffectStyle),
      flipCardMode: opts.flipCardMode || flipCardMode,
      primaryColor: effectiveLoadingPrimaryPreview,
      secondaryColor: effectiveLoadingSecondaryPreview,
      previewLabel: `Preview · ${opts.label}`,
      minDurationMs: 5000,
    });
  };

  const handleSelectLoadingStyle = async (styleId: LoadingScreenStyle) => {
    if (isGuest || !dbUser) return;
    setLoadingStudioError(null);
    setLoadingStudioNotice(null);
    const unlocked = isLoadingStyleUnlocked(styleId, loadingStudioUnlocked, unlockedLoadingEffects);
    const optMeta = LOADING_SCREEN_OPTIONS.find((o) => o.id === styleId);
    if (!unlocked) {
      setPreviewEffectState((prev) => ({
        style: styleId,
        transition: prev?.transition,
        label: optMeta?.name || styleId,
      }));
      setPendingLoadingUnlock({
        style: styleId,
        key: loadingStyleEffectKey(styleId),
        name: optMeta?.name || styleId,
      });
      return;
    }
    setPendingLoadingUnlock(null);
    setPreviewEffectState(null);
    setLoadingStudioSaving(true);
    try {
      await updateProfile({ loadingScreenStyle: styleId });
      setLoadingStudioNotice(`Applied ${optMeta?.name || styleId}.`);
    } catch (err) {
      setLoadingStudioError(err instanceof Error ? err.message : 'Failed to apply loading screen style.');
    } finally {
      setLoadingStudioSaving(false);
    }
  };

  const handleSelectTransitionEffect = async (effectId: TransitionEffectStyle) => {
    if (isGuest || !dbUser) return;
    setLoadingStudioError(null);
    setLoadingStudioNotice(null);
    const unlocked = isTransitionEffectUnlocked(
      effectId,
      loadingStudioUnlocked,
      unlockedLoadingEffects
    );
    const optMeta = TRANSITION_EFFECT_OPTIONS.find((o) => o.id === effectId);
    if (!unlocked) {
      setPreviewEffectState((prev) => ({
        style: prev?.style,
        transition: effectId,
        label: optMeta?.name || effectId,
      }));
      setPendingLoadingUnlock({
        transition: effectId,
        key: transitionEffectKey(effectId),
        name: optMeta?.name || effectId,
      });
      return;
    }
    setPendingLoadingUnlock(null);
    setPreviewEffectState(null);
    setLoadingStudioSaving(true);
    try {
      await updateProfile({
        transitionEffect: effectId,
        ...(effectId === 'none' ? { gatewayTransitions: false } : { gatewayTransitions: true }),
      });
      setLoadingStudioNotice(`Applied ${optMeta?.name || effectId}.`);
    } catch (err) {
      setLoadingStudioError(err instanceof Error ? err.message : 'Failed to apply transition effect.');
    } finally {
      setLoadingStudioSaving(false);
    }
  };

  const handleUnlockLoadingStudio = async () => {
    if (isGuest || !dbUser || !pendingLoadingUnlock) return;
    setLoadingStudioError(null);
    setLoadingStudioNotice(null);
    setLoadingStudioSaving(true);
    try {
      const couponClean = loadingCouponInput.trim().toUpperCase();
      await updateProfile({
        unlockLoadingCustomization: true,
        unlockEffectKey: pendingLoadingUnlock.key,
        ...(couponClean ? { couponCode: couponClean } : {}),
        ...(loadingBogoBonusKey ? { bonusEffectKey: loadingBogoBonusKey } : {}),
        ...(pendingLoadingUnlock.style ? { loadingScreenStyle: pendingLoadingUnlock.style } : {}),
        ...(pendingLoadingUnlock.transition
          ? { transitionEffect: pendingLoadingUnlock.transition, gatewayTransitions: true }
          : {}),
      });
      const boughtName = pendingLoadingUnlock.name;
      setPendingLoadingUnlock(null);
      setLoadingCouponInput('');
      setLoadingCouponObj(null);
      setLoadingBogoBonusKey('');
      setPreviewEffectState(null);
      setLoadingStudioNotice(
        `Unlocked "${boughtName}" and applied it to your gateway!`
      );
    } catch (err) {
      setLoadingStudioError(err instanceof Error ? err.message : 'Failed to unlock effect.');
    } finally {
      setLoadingStudioSaving(false);
    }
  };

  const handleDownloadFullLocalBackup = () => {
    onSaveAllToLocal?.();
    const bundle = buildAllLocalBackupBundle(userKey);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `asan-full-local-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setLocalSaveNotice('Saved snapshot to localStorage & downloaded full JSON backup.');
  };

  const todayUtcDate = new Date().toISOString().slice(0, 10);
  const dailyRewardCreditedToday = !isGuest && dbUser?.lastDailyLoginDate === todayUtcDate;

  const [minLoadingMs, setMinLoadingMs] = useState<number>(() => {
    const prefs = loadBootVisualPrefs();
    return typeof prefs.minLoadingMs === 'number' ? prefs.minLoadingMs : 5000;
  });

  const handleSaveMinLoadingMs = (val: number) => {
    setMinLoadingMs(val);
    const prefs = loadBootVisualPrefs();
    saveBootVisualPrefs({ ...prefs, minLoadingMs: val });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Active Plan: <strong className="text-slate-900 dark:text-slate-100 capitalize">{currentPlan}</strong>
            {!isGuest && dbUser?.role !== 'user' && (
              <span>
                {' '}
                · Role: <strong className="capitalize text-blue-700 dark:text-blue-400">{dbUser?.role}</strong>
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canPreviewBasic && (
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5">
              <span className="px-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Lower-Plan Preview:
              </span>
              <button
                type="button"
                disabled={switching}
                onClick={() => handleToggleLowerPreview('basic')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                  dbUser?.viewPlanMode === 'basic'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                Basic View
              </button>
              <button
                type="button"
                disabled={switching}
                onClick={() => handleToggleLowerPreview('auto')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                  dbUser?.viewPlanMode !== 'basic'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                Full Tier
              </button>
            </div>
          )}

          {isAdmin && (
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5">
              <span className="px-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Admin Account Plan:
              </span>
              {(['basic', 'pro'] as const).map((p) => {
                const blocked = p === 'basic' && isActivePaid;
                return (
                  <button
                    key={p}
                    type="button"
                    disabled={switching || blocked}
                    title={
                      blocked
                        ? 'Active Pro or Elite plans cannot pause; cancel or wait for expiry in Subscriptions and Plans'
                        : undefined
                    }
                    onClick={() => handlePlanSwitch(p)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize disabled:opacity-45 ${
                      dbUser?.plan === p
                        ? 'bg-slate-900 dark:bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Minimum Loading Screen Transition Time Control */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 asan-card-hover">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Minimum Loading Screen Transition Time
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure the minimum splash screen duration (0s to 15s) before entering the workspace (default 5.0s).
            </p>
          </div>
          <span className="font-mono text-sm font-bold text-blue-700 dark:text-cyan-400 tabular-nums">
            {(minLoadingMs / 1000).toFixed(1)}s ({minLoadingMs}ms)
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={15000}
          step={500}
          value={minLoadingMs}
          onChange={(e) => handleSaveMinLoadingMs(Number(e.target.value))}
          className="w-full accent-blue-600 dark:accent-cyan-400 cursor-pointer"
        />
      </div>

      {/* Appearance & Elite Visual Effects Controls */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center justify-between gap-4 asan-card-hover">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {theme === 'dark' ? (
                <Moon className="h-4 w-4 text-cyan-400 shrink-0" />
              ) : (
                <Sun className="h-4 w-4 text-amber-500 shrink-0" />
              )}
              <span>Appearance Theme</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch between crisp Light mode and high-contrast Dark mode ({theme === 'dark' ? 'Dark Active' : 'Light Active'}).
            </p>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5" />}
            {theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
          </button>
        </div>

        <div
          className="rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex items-center justify-between gap-4 asan-card-hover bg-white dark:bg-slate-900"
        >
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Sparkles className="h-4 w-4 text-blue-900 dark:text-cyan-400 shrink-0" />
              <span>Animated Ring &amp; Visual Effects</span>
              <span className="asan-elite-badge rounded px-1.5 py-0.5 text-[9px] font-bold">
                ELITE / ADMIN
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {canToggleAnimatedFx
                ? 'Toggle your animated avatar ring shimmer, halo orbit, and visual glow effects.'
                : 'Upgrade to Elite (or hold Admin/Super role) for animated profile rings and custom visual effects.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={canToggleAnimatedFx && dbUser?.eliteVisualEffects !== false}
            disabled={!canToggleAnimatedFx || fxBusy}
            onClick={() => void handleToggleEliteEffects()}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors disabled:opacity-45 ${
              canToggleAnimatedFx && dbUser?.eliteVisualEffects !== false
                ? 'border-blue-900 dark:border-cyan-400 bg-blue-900 dark:bg-cyan-500'
                : 'border-slate-300 dark:border-slate-600 bg-slate-200 dark:bg-slate-700'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                canToggleAnimatedFx && dbUser?.eliteVisualEffects !== false
                  ? 'translate-x-6'
                  : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      {/* SuperNav Hover Preferences (Available for ALL user tiers) */}
      <div
        id="supernav-plans-navigation"
        className="scroll-mt-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 asan-card-hover"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="space-y-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <PanelLeft className="h-4 w-4 text-blue-600 dark:text-cyan-400 shrink-0" />
              <span>SuperNav Dual-Pane Hover Controls</span>
              <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                All Users
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Control automatic hover switching between the Primary Apps rail and each active app&apos;s Secondary menu.
            </p>
          </div>
          <MousePointer className="h-4 w-4 text-slate-400 shrink-0 hidden sm:block" />
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 flex items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Hover to open secondary app menu
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Hovering the secondary dock strip (or returning to the workspace) automatically opens the active app&apos;s secondary menu and shrinks the primary rail to thumbnails.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-label="Hover to open secondary app menu"
              aria-checked={superNavHoverPrefs.hoverToOpenSecondary}
              onClick={() => {
                const updated = saveSuperNavHoverPrefs(userKey, {
                  hoverToOpenSecondary: !superNavHoverPrefs.hoverToOpenSecondary,
                });
                setSuperNavHoverPrefs(updated);
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                superNavHoverPrefs.hoverToOpenSecondary
                  ? 'border-blue-600 dark:border-cyan-400 bg-blue-600 dark:bg-cyan-500'
                  : 'border-slate-300 dark:border-slate-600 bg-slate-200 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  superNavHoverPrefs.hoverToOpenSecondary ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 flex items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Hover back to open primary
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Hovering the collapsed primary app icon thumbnails expands the full Primary navigation pane with app labels.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-label="Hover back to open primary"
              aria-checked={superNavHoverPrefs.hoverBackToOpenPrimary}
              onClick={() => {
                const updated = saveSuperNavHoverPrefs(userKey, {
                  hoverBackToOpenPrimary: !superNavHoverPrefs.hoverBackToOpenPrimary,
                });
                setSuperNavHoverPrefs(updated);
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                superNavHoverPrefs.hoverBackToOpenPrimary
                  ? 'border-blue-600 dark:border-cyan-400 bg-blue-600 dark:bg-cyan-500'
                  : 'border-slate-300 dark:border-slate-600 bg-slate-200 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  superNavHoverPrefs.hoverBackToOpenPrimary ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Sidemenu View Modes, Open Animations, Fullscreen Exit Control, Theme Edge Glow & Background Dimming */}
        <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-4">
          {(() => {
            const viewModes: Array<{ id: SidenavViewMode; title: string; desc: string }> = [
              {
                id: 'fixed',
                title: 'Fix Menu on Page',
                desc: 'Pinned full menu on desktop; workspace never dims on hover.',
              },
              {
                id: 'thumbnail',
                title: 'Shrink to Thumbnails',
                desc: 'Compact icon rail; hover any thumbnail to smoothly expand & dim.',
              },
              {
                id: 'collapsed',
                title: 'Collapse Sidemenu',
                desc: 'Maximizes canvas; open or hover edge drawer when needed.',
              },
            ];
            const activeViewMode = viewModes.find((m) => m.id === sidenavViewMode) || viewModes[0];
            const otherViewModes = viewModes.filter((m) => m.id !== activeViewMode.id);
            const activeAnimOpt =
              SIDENAV_ANIMATION_OPTIONS.find((o) => o.id === sidenavPrefs.animation) ||
              SIDENAV_ANIMATION_OPTIONS[0];
            const otherAnimOpts = SIDENAV_ANIMATION_OPTIONS.filter((o) => o.id !== activeAnimOpt.id);

            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Compact Desktop Sidemenu View Mode */}
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Desktop Sidemenu View Mode
                    </span>
                    <select
                      aria-label="Switch Desktop Sidemenu View Mode"
                      value={activeViewMode.id}
                      onChange={(e) => {
                        const updated = saveSidenavViewMode(userKey, e.target.value as SidenavViewMode);
                        setSidenavViewMode(updated);
                      }}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-800 dark:text-slate-100"
                    >
                      <option value={activeViewMode.id}>Selected: {activeViewMode.title}</option>
                      {otherViewModes.map((m) => (
                        <option key={m.id} value={m.id}>
                          Switch to: {m.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="rounded-lg border border-blue-600/80 dark:border-cyan-400/80 bg-blue-50/80 dark:bg-cyan-950/40 p-2.5">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {activeViewMode.title}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                      {activeViewMode.desc}
                    </div>
                  </div>
                </div>

                {/* Compact Sidenav Open & Close Animations */}
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Sidenav Animation
                    </span>
                    <div className="flex items-center gap-1.5">
                      <select
                        aria-label="Choose Sidenav Animation"
                        value={activeAnimOpt.id}
                        onChange={(e) =>
                          setSidenavPrefs(saveSidenavPrefs(userKey, { animation: e.target.value as any }))
                        }
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-800 dark:text-slate-100"
                      >
                        <option value={activeAnimOpt.id}>Selected: {activeAnimOpt.label}</option>
                        {otherAnimOpts.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            Switch to: {opt.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setSidenavPrefs(resetSidenavPrefs(userKey))}
                        title="Reset Sidenav Preferences"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <div className="rounded-lg border border-blue-600/80 dark:border-cyan-400/80 bg-blue-50/80 dark:bg-cyan-950/40 p-2.5">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {activeAnimOpt.label}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                      {activeAnimOpt.description}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Fullscreen Exit Control Visibility Toggle */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 flex items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Hide floating &ldquo;Exit Fullscreen&rdquo; button
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Keep browser fullscreen completely clean by hiding the draggable Exit pill. Use keyboard shortcuts{' '}
                <kbd className="rounded bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[10px]">
                  {generalActionMap.toggleFullscreen || 'Alt+Shift+F'}
                </kbd>{' '}
                or{' '}
                <kbd className="rounded bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[10px]">
                  Esc
                </kbd>{' '}
                to exit fullscreen anytime.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-label="Hide floating Exit Fullscreen button"
              aria-checked={hideFullscreenExit}
              onClick={() => {
                const updated = saveHideFullscreenExit(userKey, !hideFullscreenExit);
                setHideFullscreenExit(updated);
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                hideFullscreenExit
                  ? 'border-blue-600 dark:border-cyan-400 bg-blue-600 dark:bg-cyan-500'
                  : 'border-slate-300 dark:border-slate-600 bg-slate-200 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  hideFullscreenExit ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Theme-Matched Sidenav Edge Glow
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Illuminates the right edge of the navigation drawer using your active Light/Dark or custom FX theme accent.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-label="Theme-Matched Sidenav Edge Glow"
                  aria-checked={sidenavPrefs.glowEnabled}
                  onClick={() =>
                    setSidenavPrefs(saveSidenavPrefs(userKey, { glowEnabled: !sidenavPrefs.glowEnabled }))
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                    sidenavPrefs.glowEnabled
                      ? 'border-blue-600 dark:border-cyan-400 bg-blue-600 dark:bg-cyan-500'
                      : 'border-slate-300 dark:border-slate-600 bg-slate-200 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      sidenavPrefs.glowEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              {sidenavPrefs.glowEnabled && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1">
                    Glow Intensity:
                  </span>
                  {(['subtle', 'medium', 'vivid'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() =>
                        setSidenavPrefs(saveSidenavPrefs(userKey, { glowIntensity: lvl }))
                      }
                      className={`rounded-md border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                        sidenavPrefs.glowIntensity === lvl
                          ? 'border-blue-600 dark:border-cyan-400 bg-blue-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Dim Background When Sidenav Opens
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Softly dims the main workspace canvas when you open or expand the navigation drawer.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-label="Dim Background When Sidenav Opens"
                  aria-checked={sidenavPrefs.dimBackground}
                  onClick={() =>
                    setSidenavPrefs(saveSidenavPrefs(userKey, { dimBackground: !sidenavPrefs.dimBackground }))
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                    sidenavPrefs.dimBackground
                      ? 'border-blue-600 dark:border-cyan-400 bg-blue-600 dark:bg-cyan-500'
                      : 'border-slate-300 dark:border-slate-600 bg-slate-200 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      sidenavPrefs.dimBackground ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              {sidenavPrefs.dimBackground && (
                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Dim Opacity:
                  </span>
                  <input
                    type="range"
                    min={0.12}
                    max={0.68}
                    step={0.04}
                    value={sidenavPrefs.dimOpacity}
                    onChange={(e) =>
                      setSidenavPrefs(
                        saveSidenavPrefs(userKey, { dimOpacity: Number(e.target.value) })
                      )
                    }
                    className="flex-1 accent-blue-600"
                    aria-label="Sidenav background dim opacity"
                  />
                  <span className="w-10 text-right font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                    {Math.round(sidenavPrefs.dimOpacity * 100)}%
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Weather Focus & Calendar Navigation Preferences */}
      <div
        id="supernav-plans-weather"
        className="scroll-mt-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5 asan-card-hover"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <CloudSun className="h-4 w-4 text-sky-600 dark:text-cyan-400 shrink-0" />
              <span>Weather-Powered Focus &amp; Study Strategy</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure live local weather forecasts, focus power briefing popup behavior, location search, and temperature display.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 flex items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Open Weather Strategy Popup Automatically
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Displays your live forecast, study prescription, quote, and top ASAN feature each time Dashboard opens.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={weatherPrefs.showModalOnDashboardOpen}
              onClick={() => {
                const updated = saveWeatherPrefs(userKey, {
                  showModalOnDashboardOpen: !weatherPrefs.showModalOnDashboardOpen,
                });
                setWeatherPrefs(updated);
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                weatherPrefs.showModalOnDashboardOpen
                  ? 'border-blue-600 dark:border-cyan-400 bg-blue-600 dark:bg-cyan-500'
                  : 'border-slate-300 dark:border-slate-600 bg-slate-200 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  weatherPrefs.showModalOnDashboardOpen ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 flex items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Use Device GPS Location
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Detects local weather automatically via browser geolocation (or choose a fixed city below).
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={weatherPrefs.useGeolocation}
              onClick={() => {
                const updated = saveWeatherPrefs(userKey, {
                  useGeolocation: !weatherPrefs.useGeolocation,
                });
                setWeatherPrefs(updated);
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                weatherPrefs.useGeolocation
                  ? 'border-blue-600 dark:border-cyan-400 bg-blue-600 dark:bg-cyan-500'
                  : 'border-slate-300 dark:border-slate-600 bg-slate-200 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  weatherPrefs.useGeolocation ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          <div className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/50 dark:bg-slate-950/40">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-sky-600 dark:text-cyan-400" />
                Saved Forecast City: <span className="text-blue-600 dark:text-cyan-400">{weatherPrefs.cityName}</span>
              </span>
              <span className="font-mono text-[10px] text-slate-500">
                {weatherPrefs.latitude.toFixed(2)}, {weatherPrefs.longitude.toFixed(2)}
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (!cityQuery.trim()) return;
                    setSearchingCity(true);
                    setWeatherCityNotice(null);
                    void searchCityGeocode(cityQuery)
                      .then((res) => {
                        setCityResults(res);
                        if (res.length === 0) setWeatherCityNotice('No matching cities found.');
                      })
                      .catch(() => setWeatherCityNotice('Unable to search city right now.'))
                      .finally(() => setSearchingCity(false));
                  }
                }}
                placeholder="Search city (e.g. Mumbai, Kolkata, London)..."
                className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                disabled={searchingCity || !cityQuery.trim()}
                onClick={() => {
                  if (!cityQuery.trim()) return;
                  setSearchingCity(true);
                  setWeatherCityNotice(null);
                  void searchCityGeocode(cityQuery)
                    .then((res) => {
                      setCityResults(res);
                      if (res.length === 0) setWeatherCityNotice('No matching cities found.');
                    })
                    .catch(() => setWeatherCityNotice('Unable to search city right now.'))
                    .finally(() => setSearchingCity(false));
                }}
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {searchingCity ? 'Searching...' : 'Search'}
              </button>
            </div>
            {weatherCityNotice && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400">{weatherCityNotice}</p>
            )}
            {cityResults.length > 0 && (
              <div className="space-y-1 max-h-36 overflow-y-auto pt-1">
                {cityResults.map((c, idx) => (
                  <button
                    key={`${c.name}-${idx}`}
                    type="button"
                    onClick={() => {
                      const updated = saveWeatherPrefs(userKey, {
                        cityName: c.name,
                        latitude: c.latitude,
                        longitude: c.longitude,
                        useGeolocation: false,
                      });
                      setWeatherPrefs(updated);
                      setCityResults([]);
                      setCityQuery('');
                      setWeatherCityNotice(`Updated weather city to ${c.name} (${c.country}).`);
                    }}
                    className="w-full text-left rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs hover:border-blue-500 flex items-center justify-between"
                  >
                    <span className="font-medium text-slate-800 dark:text-slate-100">
                      {c.name}{c.admin1 ? `, ${c.admin1}` : ''}
                    </span>
                    <span className="text-[11px] text-slate-500">{c.country}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/50 dark:bg-slate-950/40">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Temperature Unit
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
                {(['C', 'F'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setWeatherPrefs(saveWeatherPrefs(userKey, { tempUnit: u }))}
                    className={`rounded-md px-3 py-1 text-xs font-semibold ${
                      weatherPrefs.tempUnit === u
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    °{u}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Study Chronotype
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
                {(
                  [
                    ['early-bird', 'Early Bird'],
                    ['balanced', 'Balanced'],
                    ['night-owl', 'Night Owl'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setWeatherPrefs(saveWeatherPrefs(userKey, { studyChronotype: id }))}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                      weatherPrefs.studyChronotype === id
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Infinite Calendar Alternative Option */}
        <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-2.5">
          {(() => {
            const calModes: Array<{ id: CalendarNavMode; title: string; desc: string }> = [
              {
                id: 'infinite-scroll',
                title: 'Infinite Scroll Stream',
                desc: 'Scroll continuously through consecutive months seamlessly.',
              },
              {
                id: 'paged-arrows',
                title: 'Paged Arrow & Dropdown View',
                desc: 'Navigate one month at a time using Prev/Next arrows and Month/Year dropdowns.',
              },
            ];
            const activeCal = calModes.find((m) => m.id === calendarNavMode) || calModes[0];
            const otherCals = calModes.filter((m) => m.id !== activeCal.id);
            return (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                    <Calendar className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
                    <span>Infinite Calendar Display Mode</span>
                  </div>
                  <select
                    aria-label="Choose Infinite Calendar Display Mode"
                    value={activeCal.id}
                    onChange={(e) =>
                      setCalendarNavMode(saveCalendarNavMode(userKey, e.target.value as CalendarNavMode))
                    }
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-800 dark:text-slate-100"
                  >
                    <option value={activeCal.id}>Selected: {activeCal.title}</option>
                    {otherCals.map((c) => (
                      <option key={c.id} value={c.id}>
                        Switch to: {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="rounded-lg border border-blue-600/80 dark:border-cyan-400/80 bg-blue-50/80 dark:bg-cyan-950/40 p-3">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {activeCal.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                    {activeCal.desc}
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      </div>

      {/* Dashboard Layout Customization inside Settings */}
      <MobileThumbnailModal
        id="supernav-plans-dashboard"
        title="Dashboard Customization"
        subtitle="Show/hide tiles, reorder cards, half/full width & 1x/2x height"
        summaryText={`${dashboardPrefs.order.length - dashboardPrefs.hidden.length} widgets visible`}
        icon={<LayoutDashboard className="h-4 w-4" />}
      >
      <div
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 asan-card-hover"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="space-y-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <LayoutDashboard className="h-4 w-4 text-blue-600 dark:text-cyan-400 shrink-0" />
              <span>Dashboard Customization</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Show or hide dashboard widgets, reorder cards, and set half/full column width or 1x/2x height directly from Settings.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const reset: DashboardPreferences = {
                order: [...DEFAULT_DASHBOARD_WIDGET_ORDER],
                hidden: [...DEFAULT_HIDDEN_WIDGETS],
                sizes: { ...DEFAULT_WIDGET_SIZES },
              };
              setDashboardPrefs(reset);
              saveDashboardPrefs(userKey, reset);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Dashboard Default
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {dashboardPrefs.order.map((wId, idx) => {
            const meta = DASHBOARD_WIDGET_META[wId];
            if (!meta) return null;
            const isHidden = dashboardPrefs.hidden.includes(wId);
            const size = dashboardPrefs.sizes?.[wId] || DEFAULT_WIDGET_SIZES[wId] || { colSpan: 1, rowSpan: 1 };
            const updateDash = (next: DashboardPreferences) => {
              setDashboardPrefs(next);
              saveDashboardPrefs(userKey, next);
            };
            const moveDash = (dir: -1 | 1) => {
              const target = idx + dir;
              if (target < 0 || target >= dashboardPrefs.order.length) return;
              const nextOrder = [...dashboardPrefs.order];
              const [moved] = nextOrder.splice(idx, 1);
              nextOrder.splice(target, 0, moved);
              updateDash({ ...dashboardPrefs, order: nextOrder });
            };
            return (
              <div
                key={wId}
                className={`rounded-lg border p-3 flex flex-col justify-between gap-2 ${
                  isHidden
                    ? 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 opacity-75'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {meta.label}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      #{idx + 1} · {size.colSpan === 2 ? 'Full' : 'Half'} W · {size.rowSpan === 2 ? '2x' : '1x'} H
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const hidden = isHidden
                        ? dashboardPrefs.hidden.filter((x) => x !== wId)
                        : [...dashboardPrefs.hidden, wId];
                      updateDash({ ...dashboardPrefs, hidden });
                    }}
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium shrink-0 ${
                      isHidden
                        ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                        : 'border-blue-200 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                    }`}
                  >
                    {isHidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                    {isHidden ? 'Show' : 'Hide'}
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-200/70 dark:border-slate-700/60 pt-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateDash({
                          ...dashboardPrefs,
                          sizes: {
                            ...(dashboardPrefs.sizes || {}),
                            [wId]: { ...size, colSpan: size.colSpan === 2 ? 1 : 2 },
                          },
                        })
                      }
                      className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300"
                    >
                      {size.colSpan === 2 ? 'Full W' : 'Half W'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateDash({
                          ...dashboardPrefs,
                          sizes: {
                            ...(dashboardPrefs.sizes || {}),
                            [wId]: { ...size, rowSpan: size.rowSpan === 2 ? 1 : 2 },
                          },
                        })
                      }
                      className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300"
                    >
                      {size.rowSpan === 2 ? '2x H' : '1x H'}
                    </button>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveDash(-1)}
                      aria-label={`Move ${meta.label} up`}
                      className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 text-slate-600 dark:text-slate-300 disabled:opacity-35"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === dashboardPrefs.order.length - 1}
                      onClick={() => moveDash(1)}
                      aria-label={`Move ${meta.label} down`}
                      className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 text-slate-600 dark:text-slate-300 disabled:opacity-35"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      </MobileThumbnailModal>

      {/* Computer Lab Component Customization & Chemistry Lab Apparatus Specifications */}
      <MobileThumbnailModal
        id="supernav-plans-labs"
        title="Computer & Chemistry Lab Customization"
        subtitle="Workbench panels, layout spans, and titration apparatus capacities"
        summaryText={`Burette ${chemSpecs.buretteCapacityMl}mL · Pipette ${chemSpecs.pipetteCapacityMl}mL`}
        icon={<Code2 className="h-4 w-4" />}
      >
      <div
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-6 asan-card-hover"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Code2 className="h-4 w-4 text-blue-600 dark:text-cyan-400 shrink-0" />
                <span>Computer Lab Component Customization</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Show or hide Computer Lab panels, reorder them in the Customizable Workbench, and set panel sizes (Compact / Normal / Large) and column spans.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setComputerLabLayout(resetComputerLabLayoutPrefs(userKey));
                setLabSpecsNotice('Reset Computer Lab components to default layout.');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Computer Lab
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {computerLabLayout.order.map((compId, idx) => {
              const meta = COMPUTER_LAB_COMPONENT_META[compId];
              const item = computerLabLayout.items[compId];
              if (!meta || !item) return null;
              const moveComp = (dir: -1 | 1) => {
                const target = idx + dir;
                if (target < 0 || target >= computerLabLayout.order.length) return;
                const nextOrder = [...computerLabLayout.order];
                const [moved] = nextOrder.splice(idx, 1);
                nextOrder.splice(target, 0, moved);
                setComputerLabLayout(
                  saveComputerLabLayoutPrefs(userKey, { ...computerLabLayout, order: nextOrder })
                );
              };
              const updateItemPref = (
                patch: Partial<{ visible: boolean; size: ComputerLabComponentSize; span: 'half' | 'full' }>
              ) => {
                setComputerLabLayout(
                  saveComputerLabLayoutPrefs(userKey, {
                    ...computerLabLayout,
                    items: {
                      ...computerLabLayout.items,
                      [compId]: { ...item, ...patch },
                    },
                  })
                );
              };
              return (
                <div
                  key={compId}
                  className={`rounded-lg border p-3 space-y-2 ${
                    item.visible
                      ? 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-950/40 opacity-70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        #{idx + 1} · {meta.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {meta.description}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateItemPref({ visible: !item.visible })}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold shrink-0 ${
                        item.visible
                          ? 'border-blue-200 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {item.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                      {item.visible ? 'Shown' : 'Hidden'}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 dark:border-slate-700/60 pt-2">
                    <div className="flex flex-wrap items-center gap-1">
                      {(['compact', 'normal', 'large'] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => updateItemPref({ size: sz })}
                          className={`rounded border px-2 py-0.5 text-[10px] font-semibold capitalize ${
                            item.size === sz
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          updateItemPref({ span: item.span === 'full' ? 'half' : 'full' })
                        }
                        className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-200"
                      >
                        {item.span === 'full' ? 'Full Width' : 'Half Width'}
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveComp(-1)}
                        aria-label={`Move ${meta.label} up`}
                        className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 text-slate-600 dark:text-slate-300 disabled:opacity-35"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === computerLabLayout.order.length - 1}
                        onClick={() => moveComp(1)}
                        aria-label={`Move ${meta.label} down`}
                        className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 text-slate-600 dark:text-slate-300 disabled:opacity-35"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Chemistry Lab Apparatus Capacities & Least Counts */}
        <div className="border-t border-slate-100 dark:border-slate-800 pt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <FlaskConical className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Chemistry Lab Apparatus Capacities &amp; Least Counts</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configure glassware volume limits and least counts for test tubes, pipettes, burettes, beakers, and reagent droppers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setChemSpecs(resetChemLabSpecs(userKey));
                setLabSpecsNotice('Reset Chemistry Lab capacities and least counts to standard ISC defaults.');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Chemistry Defaults
            </button>
          </div>

          {labSpecsNotice && (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              {labSpecsNotice}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(
              [
                {
                  key: 'testTubeCapacityMl',
                  label: 'Test Tube Capacity (mL)',
                  presets: [15, 20, 25],
                  min: 5,
                  max: 50,
                  step: '1',
                },
                {
                  key: 'pipetteCapacityMl',
                  label: 'Pipette Capacity (mL)',
                  presets: [10, 20, 25],
                  min: 5,
                  max: 50,
                  step: '1',
                },
                {
                  key: 'buretteCapacityMl',
                  label: 'Burette Capacity (mL)',
                  presets: [25, 50, 100],
                  min: 10,
                  max: 100,
                  step: '5',
                },
                {
                  key: 'buretteLeastCountMl',
                  label: 'Burette Least Count (mL)',
                  presets: [0.05, 0.1, 0.2],
                  min: 0.01,
                  max: 1,
                  step: '0.01',
                },
                {
                  key: 'beakerCapacityMl',
                  label: 'Beaker Capacity (mL)',
                  presets: [100, 250, 500],
                  min: 50,
                  max: 1000,
                  step: '25',
                },
                {
                  key: 'beakerLeastCountMl',
                  label: 'Beaker Least Count (mL)',
                  presets: [1, 5, 10],
                  min: 0.5,
                  max: 50,
                  step: '0.5',
                },
                {
                  key: 'dropVolumeMl',
                  label: 'Dropper Volume per Drop (mL)',
                  presets: [0.04, 0.05, 0.1],
                  min: 0.01,
                  max: 0.25,
                  step: '0.01',
                },
              ] as const
            ).map((item) => {
              const cur = chemSpecs[item.key];
              return (
                <div
                  key={item.key}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {item.label}
                    </span>
                    <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                      {cur} mL
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {item.presets.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          const updated = saveChemLabSpecs(userKey, { [item.key]: p });
                          setChemSpecs(updated);
                          setLabSpecsNotice(`Set ${item.label} to ${updated[item.key]} mL.`);
                        }}
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          Math.abs(cur - p) < 1e-6
                            ? 'border-emerald-600 dark:border-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {p} mL
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={item.min}
                      max={item.max}
                      step={item.step}
                      value={cur}
                      aria-label={item.label}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val) && val > 0) {
                          const updated = saveChemLabSpecs(userKey, { [item.key]: val });
                          setChemSpecs(updated);
                        }
                      }}
                      className="w-24 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono text-xs text-slate-900 dark:text-slate-100"
                    />
                    <span className="text-[11px] font-mono text-slate-500">mL</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      </MobileThumbnailModal>

      {/* Personalize Account Section (Identity, Password, Pro/Elite Visual FX Colors, Optional Elite Profile Ring) */}
      <MobileThumbnailModal
        id="supernav-plans-account"
        title="Personalize Account, Card FX & Loader Studio"
        subtitle="Greeting username, aim, subjects, card animations, entrance/exit FX & flip-card loader"
        summaryText={`${activeOngoingCardAnimations.length}/${unlockedCardSlotLimit} card anims`}
        icon={<Palette className="h-4 w-4" />}
      >
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-6 asan-card-hover">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3.5 min-w-0">
            {dbUser && !isGuest ? (
              <UserAvatarBadge
                name={dbUser.displayName}
                photoUrl={dbUser.photoUrl}
                plan={dbUser.plan}
                role={dbUser.role}
                contributorApproved={dbUser.contributorApproved}
                visualEffects={dbUser.eliteVisualEffects !== false}
                ringStyle={dbUser.eliteRingStyle}
                effectColor={fxPrimaryColor || dbUser.visualEffectColor}
                effectSecondaryColor={fxSecondaryColor || dbUser.visualEffectSecondaryColor}
                size="xl"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 shrink-0">
                <UserCog className="h-6 w-6" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Personalize Account
                </h2>
                {!isGuest && (
                  <span
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold ${
                      dailyRewardCreditedToday
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                        : 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                    }`}
                  >
                    <Gift className="h-3 w-3" />
                    {dbUser?.infinitePoints
                      ? 'Daily +10 Pt Reward Active'
                      : dailyRewardCreditedToday
                        ? `Daily +10 Pts Claimed (${todayUtcDate})`
                        : 'Daily Login Reward: +10 Pts / Day'}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {isGuest
                  ? 'Sign in to edit your display name, @username, password, custom visual colors, and claim the daily +10 pt login reward.'
                  : 'Edit your display name, @username, account password, custom Pro/Elite visual colors, and optional Elite avatar ring.'}
              </p>
            </div>
          </div>

          {isGuest && (
            <button
              type="button"
              onClick={signIn}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              Sign In to Personalize (+10 Pts Daily)
            </button>
          )}
        </div>

        {/* Study Profile, Local Greeting Username, Aim & Subject List (Works for All Users & Guest Mode) */}
        <div
          id="supernav-plans-profile"
          className="scroll-mt-6 rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/40 dark:bg-slate-950/60 p-4 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                <UserCog className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
                <span>User Study Profile, Local Greeting Name &amp; Aim</span>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Your greeting name is stored locally in <code className="font-mono">localStorage</code> so it never reverts to your Google account name. Aim &amp; subjects personalize Dashboard &amp; StudyPulse chapter recommendations.
              </p>
            </div>
            {localProfileSavedMsg && (
              <span className="rounded bg-emerald-100 dark:bg-emerald-950/70 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                {localProfileSavedMsg}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                Greeting Username (Saved in localStorage)
              </span>
              <input
                type="text"
                value={localGreetingNameInput}
                onChange={(e) => setLocalGreetingNameInput(e.target.value)}
                maxLength={50}
                placeholder={dbUser?.displayName || 'Enter preferred greeting name'}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </label>

            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block">
                Academic Aim / Target Exam
              </span>
              <div className="flex gap-2">
                <select
                  aria-label="Academic Aim Preset"
                  value={AIM_PRESET_OPTIONS.includes(userAimInput as any) ? userAimInput : '__custom__'}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val !== '__custom__') {
                      setUserAimInput(val);
                      if (SUBJECT_PRESETS_BY_AIM[val]) {
                        setUserSubjectsList([...SUBJECT_PRESETS_BY_AIM[val]]);
                      }
                    }
                  }}
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                >
                  {AIM_PRESET_OPTIONS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                  <option value="__custom__">Custom Aim...</option>
                </select>
                {!AIM_PRESET_OPTIONS.includes(userAimInput as any) && (
                  <input
                    type="text"
                    value={userAimInput}
                    onChange={(e) => setUserAimInput(e.target.value)}
                    placeholder="Custom Aim"
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                Active Subject List ({userSubjectsList.length})
              </span>
              {SUBJECT_PRESETS_BY_AIM[userAimInput] && (
                <button
                  type="button"
                  onClick={() => setUserSubjectsList([...SUBJECT_PRESETS_BY_AIM[userAimInput]])}
                  className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                >
                  Reset to {userAimInput} Subjects
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {Array.from(new Set([...ALL_COMMON_SUBJECTS, ...userSubjectsList])).map((sub) => {
                const active = userSubjectsList.includes(sub);
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() =>
                      setUserSubjectsList((prev) =>
                        prev.includes(sub)
                          ? prev.length > 1
                            ? prev.filter((item) => item !== sub)
                            : prev
                          : [...prev, sub]
                      )
                    }
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'border-blue-600 dark:border-cyan-400 bg-blue-600 text-white dark:bg-cyan-500 dark:text-slate-950 font-semibold'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-blue-400'
                    }`}
                  >
                    {sub}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="text"
                value={newCustomSubjectInput}
                onChange={(e) => setNewCustomSubjectInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const clean = newCustomSubjectInput.trim();
                    if (clean && !userSubjectsList.includes(clean)) {
                      setUserSubjectsList((prev) => [...prev, clean]);
                      setNewCustomSubjectInput('');
                    }
                  }
                }}
                placeholder="Add custom subject (e.g. Organic Chemistry)"
                className="flex-1 min-w-[180px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => {
                  const clean = newCustomSubjectInput.trim();
                  if (clean && !userSubjectsList.includes(clean)) {
                    setUserSubjectsList((prev) => [...prev, clean]);
                    setNewCustomSubjectInput('');
                  }
                }}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                + Add Subject
              </button>
              <button
                type="button"
                onClick={() => {
                  const saved = saveLocalUserProfile(userKey, {
                    customGreetingName: localGreetingNameInput,
                    aim: userAimInput,
                    subjects: userSubjectsList,
                  });
                  setLocalGreetingNameInput(saved.customGreetingName);
                  setUserAimInput(saved.aim);
                  setUserSubjectsList(saved.subjects);
                  setLocalProfileSavedMsg('Saved locally & synced to Study Advisor');
                  window.setTimeout(() => setLocalProfileSavedMsg(null), 3200);
                }}
                className="rounded-lg bg-blue-600 hover:bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                Save Study Profile
              </button>
            </div>
          </div>
        </div>

        {/* Loading Screen Square Flip Cards Customization (Available for All Users) */}
        {(() => {
          const activeFlipOpt =
            FLIP_CARD_MODE_META.find((m) => m.id === flipCardMode) || FLIP_CARD_MODE_META[0];
          const otherFlipOpts = FLIP_CARD_MODE_META.filter((m) => m.id !== activeFlipOpt.id);
          return (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Interactive Loading Square Flip Cards
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Choose what the hoverable &amp; clickable side squares reveal behind colored cards during loading.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Choose Flip Card Content Mode"
                    value={activeFlipOpt.id}
                    onChange={(e) => {
                      const nextMode = normalizeFlipCardContentMode(e.target.value);
                      setFlipCardMode(nextMode);
                      const prev = loadBootVisualPrefs();
                      saveBootVisualPrefs({ ...prev, flipCardContentMode: nextMode });
                    }}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-800 dark:text-slate-100"
                  >
                    <option value={activeFlipOpt.id}>Selected: {activeFlipOpt.label}</option>
                    {otherFlipOpts.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        Switch to: {opt.label}
                      </option>
                    ))}
                  </select>
                  {onPreviewGateway && (
                    <button
                      type="button"
                      onClick={() =>
                        handlePreviewLoadingOption({
                          flipCardMode: activeFlipOpt.id,
                          label: `Flip Cards: ${activeFlipOpt.label}`,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-200 dark:border-cyan-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-blue-700 dark:text-cyan-300 hover:bg-blue-50 dark:hover:bg-slate-800"
                    >
                      <Play className="h-3 w-3" />
                      Preview 5s
                    </button>
                  )}
                </div>
              </div>
              <div className="rounded-lg border border-blue-600/80 dark:border-cyan-400/80 bg-blue-50/80 dark:bg-cyan-950/40 p-2.5">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {activeFlipOpt.label}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                  {activeFlipOpt.description}
                </div>
              </div>
            </div>
          );
        })()}

        {!isGuest && dbUser && (
          <>
            {/* Username & Password Editing */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <form
                onSubmit={handleSaveIdentity}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 p-4 space-y-3"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <UserCog className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  Profile Name &amp; Username
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="space-y-1">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      Display Name
                    </span>
                    <input
                      type="text"
                      value={editDisplayName}
                      onChange={(e) => setEditDisplayName(e.target.value)}
                      maxLength={60}
                      placeholder="Your name"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      Username (@handle)
                    </span>
                    <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 focus-within:border-blue-500">
                      <span className="text-xs text-slate-400 select-none">@</span>
                      <input
                        type="text"
                        value={editUsername}
                        onChange={(e) => setEditUsername(e.target.value)}
                        maxLength={32}
                        placeholder="username"
                        className="w-full bg-transparent px-1 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                      />
                    </div>
                  </label>
                </div>
                {profileNotice && (
                  <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">{profileNotice}</p>
                )}
                {profileError && (
                  <p className="text-[11px] font-medium text-red-600 dark:text-red-400">{profileError}</p>
                )}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="rounded-lg bg-slate-900 dark:bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700 disabled:opacity-60"
                  >
                    {profileSaving ? 'Saving...' : 'Save Name & Username'}
                  </button>
                </div>
              </form>

              <form
                onSubmit={handleSavePassword}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <Lock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    Edit Account Password
                  </div>
                  <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    {dbUser.hasPassword ? 'Password Configured' : 'Set Password for Email/User Login'}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="space-y-1">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      New Password
                    </span>
                    <input
                      type="password"
                      value={newPasswordInput}
                      onChange={(e) => setNewPasswordInput(e.target.value)}
                      minLength={6}
                      placeholder="Min 6 characters"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      Confirm Password
                    </span>
                    <input
                      type="password"
                      value={confirmPasswordInput}
                      onChange={(e) => setConfirmPasswordInput(e.target.value)}
                      minLength={6}
                      placeholder="Re-enter password"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                    />
                  </label>
                </div>
                {passwordNotice && (
                  <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">{passwordNotice}</p>
                )}
                {passwordError && (
                  <p className="text-[11px] font-medium text-red-600 dark:text-red-400">{passwordError}</p>
                )}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={passwordSaving || !newPasswordInput}
                    className="rounded-lg bg-slate-900 dark:bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700 disabled:opacity-60"
                  >
                    {passwordSaving ? 'Updating...' : dbUser.hasPassword ? 'Update Password' : 'Set Password'}
                  </button>
                </div>
              </form>
            </div>

            {/* Visual Effect Color Customizer (Free on Pro/Elite/Admin · 5 Pts/Set Theme Click on Basic) */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <Palette className="h-4 w-4 text-indigo-600 dark:text-cyan-400" />
                    <span>Visual Effect Colors</span>
                    <span className="asan-pro-badge rounded px-1.5 py-0.5 text-[9px]">PRO / ELITE FREE</span>
                    {!isPaidThemeColorFree && (
                      <span className="rounded bg-amber-100 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 px-1.5 py-0.5 text-[9px] font-bold text-amber-800 dark:text-amber-300">
                        BASIC: {BASIC_THEME_COLOR_COST} PTS / SET THEME
                      </span>
                    )}
                    {isAdmin && (
                      <span className="rounded bg-amber-100 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 px-1.5 py-0.5 text-[9px] font-bold text-amber-800 dark:text-amber-300">
                        ADMIN/SUPER
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {isPaidThemeColorFree
                      ? 'Customize primary and secondary glow colors applied to your card animations, badges, loading gateway, and profile ring (16 palettes + custom pickers).'
                      : `Preview all 16 dual-tone palettes or custom hex colors below. Clicking "Set Theme (${BASIC_THEME_COLOR_COST} Pts)" applies them on your Basic account (${BASIC_THEME_COLOR_COST} pts per click; free on Pro & Elite).`}
                  </p>
                </div>
                {canCustomizeColors && (fxPrimaryColor || fxSecondaryColor) && (
                  <button
                    type="button"
                    disabled={fxBusy}
                    onClick={() => {
                      if (!isPaidThemeColorFree) {
                        setFxPrimaryColor('');
                        setFxSecondaryColor('');
                        setFxColorStatus('Preview reset locally. Click Set Theme (5 Pts) to clear saved colors.');
                      } else {
                        void handleSaveFxColors('', '');
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset Theme Default
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {FX_COLOR_PRESETS.map((preset) => {
                  const active =
                    (fxPrimaryColor || '').toLowerCase() === preset.primary.toLowerCase() &&
                    (fxSecondaryColor || '').toLowerCase() === preset.secondary.toLowerCase();
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      disabled={!canCustomizeColors || fxBusy}
                      onClick={() => {
                        if (isPaidThemeColorFree) {
                          void handleSaveFxColors(preset.primary, preset.secondary);
                        } else {
                          setFxPrimaryColor(preset.primary);
                          setFxSecondaryColor(preset.secondary);
                          setFxColorStatus(
                            `Previewing "${preset.label}". Click "Set Theme (${BASIC_THEME_COLOR_COST} Pts)" to apply.`
                          );
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors disabled:opacity-45 ${
                        active
                          ? 'border-blue-600 dark:border-cyan-400 bg-blue-50 dark:bg-cyan-950/50 text-blue-800 dark:text-cyan-200'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {preset.primary ? (
                        <span
                          className="h-3 w-3 rounded-full border border-white/50 shadow-2xs"
                          style={{
                            background: `linear-gradient(135deg, ${preset.primary}, ${preset.secondary || preset.primary})`,
                          }}
                        />
                      ) : (
                        <Sparkles className="h-3 w-3 text-slate-400" />
                      )}
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <span>Primary Color</span>
                  <input
                    type="color"
                    disabled={!canCustomizeColors || fxBusy}
                    value={fxPrimaryColor || (theme === 'dark' ? '#06b6d4' : '#1e3a8a')}
                    onChange={(e) => setFxPrimaryColor(e.target.value)}
                    className="h-7 w-10 cursor-pointer rounded border border-slate-300 dark:border-slate-600 bg-transparent p-0.5 disabled:opacity-45"
                  />
                </label>
                <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <span>Secondary Accent</span>
                  <input
                    type="color"
                    disabled={!canCustomizeColors || fxBusy}
                    value={fxSecondaryColor || (theme === 'dark' ? '#3b82f6' : '#6366f1')}
                    onChange={(e) => setFxSecondaryColor(e.target.value)}
                    className="h-7 w-10 cursor-pointer rounded border border-slate-300 dark:border-slate-600 bg-transparent p-0.5 disabled:opacity-45"
                  />
                </label>
                <button
                  type="button"
                  disabled={!canCustomizeColors || fxBusy}
                  onClick={() =>
                    void handleSaveFxColors(
                      fxPrimaryColor || (theme === 'dark' ? '#06b6d4' : '#1e3a8a'),
                      fxSecondaryColor || (theme === 'dark' ? '#3b82f6' : '#6366f1')
                    )
                  }
                  className="rounded-lg bg-indigo-600 dark:bg-cyan-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-700 dark:hover:bg-cyan-500 disabled:opacity-45"
                >
                  {isPaidThemeColorFree
                    ? 'Apply Custom Colors'
                    : `Set Theme (${BASIC_THEME_COLOR_COST} Pts)`}
                </button>
                {fxColorStatus && (
                  <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    {fxColorStatus}
                  </span>
                )}
              </div>
            </div>

            {/* Card Animation Options (2 Free · Unlock Slots #3..#11 at 20 pts each · + Entrance & Exit Effects) */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <Layers className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
                    <span>Card Animation Options</span>
                    <span className="text-[11px] font-mono text-blue-700 dark:text-blue-300 tabular-nums">
                      {activeOngoingCardAnimations.length}/{unlockedCardSlotLimit} ONGOING ACTIVE
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      · {unlockedCardSlotLimit >= CARD_MAX_ONGOING_SLOTS ? 'All 11 Slots Unlocked' : `Next Slot #${nextUnlockableSlotNumber} = ${CARD_EXTRA_SLOT_COST} Pts`}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Stack Glow, Shine, Neon Edge, Frosted Sheen, and more. Pick <strong>2 ongoing animations freely</strong>, purchase extra slots (#3 up to #{CARD_MAX_ONGOING_SLOTS} at <strong>{CARD_EXTRA_SLOT_COST} pts/slot</strong>), and set <strong>Entrance</strong> &amp; <strong>Exit</strong> card effects.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {unlockedCardSlotLimit < CARD_MAX_ONGOING_SLOTS && (
                    <button
                      type="button"
                      disabled={cardAnimSaving}
                      onClick={() => setPendingThirdAnimId('__NEXT_SLOT__')}
                      className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700 disabled:opacity-55 whitespace-nowrap"
                    >
                      + Unlock Slot #{nextUnlockableSlotNumber} ({CARD_EXTRA_SLOT_COST} Pts)
                    </button>
                  )}
                  {activeCardAnimations.length > 0 && (
                    <button
                      type="button"
                      disabled={cardAnimSaving}
                      onClick={async () => {
                        setCardAnimError(null);
                        setPendingThirdAnimId(null);
                        setCardAnimSaving(true);
                        try {
                          await updateProfile({ cardAnimations: [] });
                          setCardAnimNotice('Turned off all card animations & lifecycle effects.');
                        } finally {
                          setCardAnimSaving(false);
                        }
                      }}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      Clear All
                    </button>
                  )}
                </div>
              </div>

              {(() => {
                const activeOpt =
                  CARD_ANIMATION_OPTIONS.find((o) => o.id === inspectedCardAnimId) ||
                  CARD_ANIMATION_OPTIONS[0];
                const otherOpts = CARD_ANIMATION_OPTIONS.filter((o) => o.id !== activeOpt.id);
                const selected = activeOngoingCardAnimations.includes(activeOpt.id);
                const willRequirePayment =
                  !selected &&
                  activeOngoingCardAnimations.length >= unlockedCardSlotLimit &&
                  unlockedCardSlotLimit < CARD_MAX_ONGOING_SLOTS;
                const atMaxCap =
                  !selected && activeOngoingCardAnimations.length >= CARD_MAX_ONGOING_SLOTS;

                return (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-600 dark:text-slate-300">
                        Active ongoing:{' '}
                        <strong>
                          {activeOngoingCardAnimations.length > 0
                            ? activeOngoingCardAnimations
                                .map((id) => CARD_ANIMATION_OPTIONS.find((o) => o.id === id)?.name || id)
                                .join(', ')
                            : 'None'}
                        </strong>
                      </span>
                      <select
                        aria-label="Inspect Card Animation Option"
                        value={activeOpt.id}
                        onChange={(e) => setInspectedCardAnimId(e.target.value)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-800 dark:text-slate-100"
                      >
                        <option value={activeOpt.id}>
                          Selected: {activeOpt.name} ({selected ? 'ON' : 'OFF'})
                        </option>
                        {otherOpts.map((o) => (
                          <option key={o.id} value={o.id}>
                            {activeOngoingCardAnimations.includes(o.id) ? '✓ ' : ''}
                            {o.name} — {o.tagline}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div
                      className={`asan-card-fx-${activeOpt.id} rounded-xl border p-3 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        selected
                          ? 'border-blue-700 dark:border-cyan-400 bg-blue-50/80 dark:bg-cyan-950/40 shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {activeOpt.name}
                          </span>
                          <span aria-hidden="true" className="text-slate-400">·</span>
                          <span className="text-[11px] font-medium text-blue-700 dark:text-cyan-400">
                            {activeOpt.tagline}
                          </span>
                          <span aria-hidden="true" className="text-slate-400">·</span>
                          <span className="text-[11px] font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                            {selected
                              ? 'ON'
                              : willRequirePayment
                                ? `Slot #${unlockedCardSlotLimit + 1} (${CARD_EXTRA_SLOT_COST} Pts)`
                                : activeOngoingCardAnimations.length < unlockedCardSlotLimit
                                  ? 'Slot Available'
                                  : 'Max 11 Reached'}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          {activeOpt.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={cardAnimSaving || atMaxCap}
                        onClick={() => void handleToggleCardAnimation(activeOpt.id)}
                        className="rounded-lg bg-slate-900 dark:bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-55 shrink-0 whitespace-nowrap"
                      >
                        {selected
                          ? 'Turn Off'
                          : willRequirePayment
                            ? `Unlock Slot #${unlockedCardSlotLimit + 1} (+${CARD_EXTRA_SLOT_COST} Pts)`
                            : 'Turn On'}
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* Entrance & Exit Card Effects */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-700/80">
                <div
                  key={`ent-${activeCardEntranceId}-${entrancePreviewNonce}`}
                  className={`${
                    activeCardEntranceId ? `asan-card-fx-${activeCardEntranceId}` : ''
                  } rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 space-y-2`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Card Entrance Effect
                    </span>
                    <button
                      type="button"
                      disabled={!activeCardEntranceId}
                      onClick={() => setEntrancePreviewNonce((n) => n + 1)}
                      className="text-[11px] font-medium text-blue-600 dark:text-cyan-400 hover:underline disabled:opacity-40 whitespace-nowrap"
                    >
                      Replay Preview
                    </button>
                  </div>
                  <select
                    aria-label="Select Card Entrance Effect"
                    value={activeCardEntranceId}
                    disabled={cardAnimSaving}
                    onChange={(e) => void handleSetCardLifecycleEffect('entrance', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100"
                  >
                    <option value="">None (Instant Reveal)</option>
                    {CARD_ENTRANCE_EFFECT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.name} — {opt.tagline}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {CARD_ENTRANCE_EFFECT_OPTIONS.find((o) => o.id === activeCardEntranceId)?.description ||
                      'Cards appear immediately when switching views.'}
                  </p>
                </div>

                <div
                  className={`${
                    exitPreviewActive && activeCardExitId ? `asan-card-fx-${activeCardExitId}` : ''
                  } rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 space-y-2`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Card Exit Effect
                    </span>
                    <button
                      type="button"
                      disabled={!activeCardExitId || exitPreviewActive}
                      onClick={() => {
                        setExitPreviewActive(true);
                        window.setTimeout(() => setExitPreviewActive(false), 650);
                      }}
                      className="text-[11px] font-medium text-blue-600 dark:text-cyan-400 hover:underline disabled:opacity-40 whitespace-nowrap"
                    >
                      Replay Preview
                    </button>
                  </div>
                  <select
                    aria-label="Select Card Exit Effect"
                    value={activeCardExitId}
                    disabled={cardAnimSaving}
                    onChange={(e) => void handleSetCardLifecycleEffect('exit', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100"
                  >
                    <option value="">None (Direct Switch)</option>
                    {CARD_EXIT_EFFECT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.name} — {opt.tagline}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {CARD_EXIT_EFFECT_OPTIONS.find((o) => o.id === activeCardExitId)?.description ||
                      'Cards switch cleanly without exit animation.'}
                  </p>
                </div>
              </div>

              {pendingThirdAnimId && unlockedCardSlotLimit < CARD_MAX_ONGOING_SLOTS && (() => {
                const quote = calculateCustomizationQuote({
                  targetScope: 'card_animations',
                  baseCost: CARD_EXTRA_SLOT_COST,
                  coupon: cardCouponObj,
                });
                const bonusOptions = [
                  ...LOADING_SCREEN_OPTIONS.filter(
                    (o) => !isLoadingStyleUnlocked(o.id, loadingStudioUnlocked, unlockedLoadingEffects)
                  ).map((o) => ({ key: loadingStyleEffectKey(o.id), label: `Loader: ${o.name}` })),
                  ...TRANSITION_EFFECT_OPTIONS.filter(
                    (t) => !isTransitionEffectUnlocked(t.id, loadingStudioUnlocked, unlockedLoadingEffects)
                  ).map((t) => ({ key: transitionEffectKey(t.id), label: `Transition: ${t.name}` })),
                ];
                const pendingOptName =
                  pendingThirdAnimId === '__NEXT_SLOT__'
                    ? `Slot #${nextUnlockableSlotNumber}`
                    : CARD_ANIMATION_OPTIONS.find((o) => o.id === pendingThirdAnimId)?.name || pendingThirdAnimId;
                return (
                  <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/90 dark:bg-amber-950/50 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-xs font-bold text-amber-950 dark:text-amber-200">
                          Unlock Card Animation Slot #{nextUnlockableSlotNumber} ({quote.finalCost} Pts
                          {quote.couponDiscount > 0 ? ` · Saved ${quote.couponDiscount} pts` : ''})
                        </div>
                        <p className="text-[11px] text-amber-800 dark:text-amber-300">
                          Currently unlocked: <strong>{unlockedCardSlotLimit}</strong> ongoing slots. Expand to <strong>{nextUnlockableSlotNumber} simultaneous slots</strong>
                          {pendingThirdAnimId !== '__NEXT_SLOT__' ? (
                            <> and apply <strong>{pendingOptName}</strong></>
                          ) : null}
                          . Balance: <strong>{dbUser.infinitePoints ? '∞' : dbUser.points} pts</strong>.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="text"
                          value={cardCouponInput}
                          onChange={(e) => {
                            setCardCouponInput(e.target.value.toUpperCase());
                            setCardCouponObj(null);
                          }}
                          placeholder="Coupon code"
                          className="w-28 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] uppercase"
                        />
                        <button
                          type="button"
                          disabled={cardAnimSaving}
                          onClick={() => setPendingThirdAnimId(null)}
                          className="rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={
                            cardAnimSaving ||
                            (!dbUser.infinitePoints && dbUser.points < quote.finalCost)
                          }
                          onClick={() => void handleUnlockAndApplyThirdAnim()}
                          className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50 whitespace-nowrap"
                        >
                          {cardAnimSaving
                            ? 'Unlocking...'
                            : `Pay ${quote.finalCost} Pts & Unlock #${nextUnlockableSlotNumber}`}
                        </button>
                      </div>
                    </div>

                    {quote.bogoEligible && bonusOptions.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50/90 dark:bg-emerald-950/50 px-3 py-2 text-[11px]">
                        <span className="font-semibold text-emerald-800 dark:text-emerald-200">
                          BOGO Free Bonus Effect:
                        </span>
                        <select
                          value={cardBogoBonusKey}
                          onChange={(e) => setCardBogoBonusKey(e.target.value)}
                          className="rounded border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px]"
                        >
                          <option value="">Choose free bonus loading/transition effect...</option>
                          {bonusOptions.map((b) => (
                            <option key={b.key} value={b.key}>
                              {b.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <CouponSuggestionsBar
                      targetScope="card_animations"
                      subtotal={CARD_EXTRA_SLOT_COST}
                      units={1}
                      selectedCode={cardCouponInput}
                      onSelectCoupon={(code, coupon) => {
                        setCardCouponInput(code);
                        setCardCouponObj(coupon || null);
                      }}
                      compact
                    />
                  </div>
                );
              })()}

              {cardAnimNotice && (
                <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  {cardAnimNotice}
                </p>
              )}
              {cardAnimError && (
                <p className="text-[11px] font-medium text-red-600 dark:text-red-400">
                  {cardAnimError}
                </p>
              )}
            </div>

            {/* Optional Profile Ring Customization (Elite, Admin & Super) */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <Sparkles className="h-4 w-4 text-blue-900 dark:text-cyan-400" />
                    <span>Profile Ring Customization (Optional)</span>
                    <span className="asan-elite-badge rounded px-1.5 py-0.5 text-[9px]">ELITE</span>
                    {isAdmin && (
                      <span className="rounded bg-amber-100 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 px-1.5 py-0.5 text-[9px] font-bold text-amber-800 dark:text-amber-300">
                        ADMIN/SUPER
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {canCustomizeEliteRing
                      ? 'Optional: choose an animated orbital, cosmic, prismatic, or pulse avatar ring for your Elite, Admin, or Super profile.'
                      : 'Optional animated rings available on the Elite plan (and for Admin/Super accounts).'}
                  </p>
                </div>
              </div>

              {(() => {
                const currentRingId = dbUser.eliteRingStyle || 'default';
                const activeRingOpt =
                  ELITE_RING_STYLE_OPTIONS.find((o) => o.id === currentRingId) ||
                  ELITE_RING_STYLE_OPTIONS[0];
                const otherRingOpts = ELITE_RING_STYLE_OPTIONS.filter(
                  (o) => o.id !== activeRingOpt.id
                );
                const previewRole =
                  dbUser.role === 'super' || dbUser.role === 'admin' ? dbUser.role : 'user';
                const previewPlan =
                  previewRole === 'admin' || previewRole === 'super' ? dbUser.plan : 'elite';

                return (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-600 dark:text-slate-300">
                        Active Ring: <strong>{activeRingOpt.name}</strong>
                      </span>
                      <select
                        aria-label="Choose Profile Ring Style"
                        disabled={!canCustomizeEliteRing || ringSaving}
                        value={activeRingOpt.id}
                        onChange={(e) => void handleSelectRingStyle(e.target.value)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-800 dark:text-slate-100 disabled:opacity-55"
                      >
                        <option value={activeRingOpt.id}>Selected: {activeRingOpt.name}</option>
                        {otherRingOpts.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            Switch to: {opt.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-3 rounded-xl border border-blue-700 dark:border-cyan-400 bg-blue-50/80 dark:bg-cyan-950/40 p-3 shadow-xs">
                      <UserAvatarBadge
                        name={dbUser.displayName}
                        photoUrl={dbUser.photoUrl}
                        plan={previewPlan}
                        role={previewRole}
                        contributorApproved={dbUser.contributorApproved}
                        visualEffects
                        ringStyle={activeRingOpt.id}
                        effectColor={fxPrimaryColor || dbUser.visualEffectColor}
                        effectSecondaryColor={fxSecondaryColor || dbUser.visualEffectSecondaryColor}
                        size="lg"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {activeRingOpt.name}
                          </span>
                          <Check className="h-3.5 w-3.5 text-blue-700 dark:text-cyan-400 shrink-0" />
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {activeRingOpt.description}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Bio, Study Goal, Status & Interface Layout Personalization */}
            <form
              onSubmit={handleSaveExtras}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <Sliders className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
                  <span>Profile Identity, Study Status &amp; Interface Layout</span>
                </div>
                <span className="rounded bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-300">
                  INCLUDED FOR ALL ACCOUNTS
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Short Bio ({editBio.length}/240)
                  </span>
                  <input
                    type="text"
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    maxLength={240}
                    placeholder="Class 12 · JEE & Board Prep..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Active Study Goal ({editStudyGoal.length}/140)
                  </span>
                  <input
                    type="text"
                    value={editStudyGoal}
                    onChange={(e) => setEditStudyGoal(e.target.value)}
                    maxLength={140}
                    placeholder="Complete Rotational Mechanics & 2 Mock Tests..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
                  Study Presence Status
                </span>
                <div className="flex flex-wrap gap-2">
                  {PROFILE_STATUS_OPTIONS.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setEditProfileStatus(st.id)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        editProfileStatus === st.id
                          ? 'border-blue-600 dark:border-cyan-400 bg-blue-50 dark:bg-cyan-950/50 text-blue-800 dark:text-cyan-200'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
                    Workspace Density
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['comfortable', 'compact'] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setEditUiDensity(d)}
                        className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium capitalize ${
                          editUiDensity === d
                            ? 'border-blue-600 dark:border-cyan-400 bg-blue-50 dark:bg-cyan-950/50 text-blue-800 dark:text-cyan-200'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
                    Typography Style
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'sans', label: 'Sans' },
                        { id: 'serif', label: 'Serif' },
                        { id: 'mono', label: 'Mono' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setEditFontStyle(f.id)}
                        className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium ${
                          editFontStyle === f.id
                            ? 'border-blue-600 dark:border-cyan-400 bg-blue-50 dark:bg-cyan-950/50 text-blue-800 dark:text-cyan-200'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
                    Card Corner Geometry
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'rounded', label: 'Rounded' },
                        { id: 'standard', label: 'Standard' },
                        { id: 'sharp', label: 'Sharp' },
                      ] as const
                    ).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setEditCardRadius(r.id)}
                        className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium ${
                          editCardRadius === r.id
                            ? 'border-blue-600 dark:border-cyan-400 bg-blue-50 dark:bg-cyan-950/50 text-blue-800 dark:text-cyan-200'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div>
                  {extrasNotice && (
                    <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      {extrasNotice}
                    </span>
                  )}
                  {extrasError && (
                    <span className="text-[11px] font-medium text-red-600 dark:text-red-400">
                      {extrasError}
                    </span>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={extrasSaving}
                  className="rounded-lg bg-slate-900 dark:bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700 disabled:opacity-60"
                >
                  {extrasSaving ? 'Saving...' : 'Save Personalization'}
                </button>
              </div>
            </form>

            {/* Loading Screen & Gateway Transition Studio (Default Free · 30 Pts per specific effect · Preview before purchase) */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <Eye className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
                    <span>Loading Screen &amp; Gateway Transition Studio</span>
                    <span className="rounded px-1.5 py-0.5 text-[9px] font-bold border bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300">
                      {loadingStudioUnlocked
                        ? 'All Effects Unlocked'
                        : `Tech Circles Free · ${LOADING_CUSTOMIZATION_COST} Pts / Effect (${unlockedLoadingEffects.length} Unlocked)`}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Preview any loading style or gateway transition live before buying. Paying <strong>{LOADING_CUSTOMIZATION_COST} points</strong> unlocks <strong>one specific effect</strong> permanently, and you can optionally set a separate Loading Screen color palette below.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {onPreviewGateway && (
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewGateway({
                          style:
                            previewEffectState?.style ||
                            ((dbUser.loadingScreenStyle || 'tech-circles') as LoadingScreenStyle),
                          effect:
                            previewEffectState?.transition && previewEffectState.transition !== 'none'
                              ? previewEffectState.transition
                              : ((dbUser.transitionEffect && dbUser.transitionEffect !== 'none'
                                  ? dbUser.transitionEffect
                                  : 'gateway-zoom') as TransitionEffectStyle),
                          primaryColor: effectiveLoadingPrimaryPreview,
                          secondaryColor: effectiveLoadingSecondaryPreview,
                          previewLabel: previewEffectState?.label
                            ? `Preview · ${previewEffectState.label}`
                            : 'Preview Gateway',
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 dark:border-cyan-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-blue-700 dark:text-cyan-300 hover:bg-blue-50 dark:hover:bg-slate-800"
                    >
                      <Play className="h-3 w-3" />
                      Preview Gateway
                    </button>
                  )}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={dbUser.gatewayTransitions !== false}
                    disabled={loadingStudioSaving}
                    onClick={() => void handleToggleGatewayEnabled()}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                      dbUser.gatewayTransitions !== false
                        ? 'border-blue-700 dark:border-cyan-400 bg-blue-700 dark:bg-cyan-500'
                        : 'border-slate-300 dark:border-slate-600 bg-slate-200 dark:bg-slate-700'
                    }`}
                    title="Enable or disable page gateway transitions"
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        dbUser.gatewayTransitions !== false ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      {previewEffectState?.style || previewEffectState?.transition
                        ? 'Live Pre-Purchase Preview'
                        : 'Live Loader Preview'}
                    </span>
                    {previewEffectState && (
                      <button
                        type="button"
                        onClick={() => setPreviewEffectState(null)}
                        className="text-[10px] font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                      >
                        Reset to Active
                      </button>
                    )}
                  </div>
                  <TechnicalLoadingScreen
                    compactPreview
                    styleVariant={
                      previewEffectState?.style ||
                      pendingLoadingUnlock?.style ||
                      ((dbUser.loadingScreenStyle || 'tech-circles') as LoadingScreenStyle)
                    }
                    primaryColor={effectiveLoadingPrimaryPreview}
                    secondaryColor={effectiveLoadingSecondaryPreview}
                    statusLabel={
                      previewEffectState?.label
                        ? `Preview: ${previewEffectState.label}`
                        : LOADING_SCREEN_OPTIONS.find(
                            (o) =>
                              o.id ===
                              (pendingLoadingUnlock?.style || dbUser.loadingScreenStyle || 'tech-circles')
                          )?.name || 'Tech Circles Gateway'
                    }
                  />
                </div>

                <div className="lg:col-span-2 space-y-4">
                  {/* Compact Loading Screen Style Selector (Selected Card + Dropdown) */}
                  {(() => {
                    const activeOpt =
                      LOADING_SCREEN_OPTIONS.find((o) => o.id === inspectedLoadingStyleId) ||
                      LOADING_SCREEN_OPTIONS[0];
                    const otherOpts = LOADING_SCREEN_OPTIONS.filter((o) => o.id !== activeOpt.id);
                    const active = (dbUser.loadingScreenStyle || 'tech-circles') === activeOpt.id;
                    const unlocked = isLoadingStyleUnlocked(
                      activeOpt.id,
                      loadingStudioUnlocked,
                      unlockedLoadingEffects
                    );
                    const previewingThis = previewEffectState?.style === activeOpt.id;

                    return (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            Loading Screen Style
                          </div>
                          <select
                            aria-label="Choose Loading Screen Style"
                            value={activeOpt.id}
                            onChange={(e) => {
                              const nextId = e.target.value as LoadingScreenStyle;
                              setInspectedLoadingStyleId(nextId);
                              const meta = LOADING_SCREEN_OPTIONS.find((o) => o.id === nextId);
                              if (meta) {
                                setPreviewEffectState((prev) => ({
                                  style: nextId,
                                  transition: prev?.transition,
                                  label: meta.name,
                                }));
                              }
                            }}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-800 dark:text-slate-100"
                          >
                            <option value={activeOpt.id}>
                              {active ? '✓ Active: ' : 'Viewing: '}
                              {activeOpt.name}
                            </option>
                            {otherOpts.map((opt) => {
                              const optUnlocked = isLoadingStyleUnlocked(
                                opt.id,
                                loadingStudioUnlocked,
                                unlockedLoadingEffects
                              );
                              const isAct =
                                (dbUser.loadingScreenStyle || 'tech-circles') === opt.id;
                              return (
                                <option key={opt.id} value={opt.id}>
                                  {isAct ? '✓ ' : ''}
                                  {opt.name} (
                                  {isAct
                                    ? 'Active'
                                    : optUnlocked
                                      ? 'Unlocked'
                                      : `${LOADING_CUSTOMIZATION_COST} Pts`}
                                  )
                                </option>
                              );
                            })}
                          </select>
                        </div>

                        <div
                          className={`rounded-xl border p-3 transition-all flex flex-col justify-between gap-2.5 ${
                            active
                              ? 'border-blue-700 dark:border-cyan-400 bg-blue-50/80 dark:bg-cyan-950/40 shadow-xs'
                              : previewingThis
                                ? 'border-indigo-500 dark:border-cyan-500 bg-indigo-50/60 dark:bg-slate-800/80'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                                {activeOpt.name}
                              </span>
                              {active ? (
                                <span className="rounded bg-blue-600 dark:bg-cyan-500 px-1.5 py-0.5 text-[9px] font-bold text-white dark:text-slate-950">
                                  ACTIVE
                                </span>
                              ) : unlocked ? (
                                <span className="rounded bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700 dark:text-emerald-300">
                                  {activeOpt.isDefault ? 'Default' : 'Unlocked'}
                                </span>
                              ) : (
                                <span className="rounded bg-amber-100 dark:bg-amber-950/80 border border-amber-300 dark:border-amber-700 px-1.5 py-0.5 text-[9px] font-bold text-amber-800 dark:text-amber-300">
                                  {LOADING_CUSTOMIZATION_COST} Pts
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                              {activeOpt.description}
                            </p>
                          </div>
                          <div className="flex items-center justify-end gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                handlePreviewLoadingOption({
                                  style: activeOpt.id,
                                  label: activeOpt.name,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[10px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                            >
                              <Eye className="h-3 w-3" />
                              Preview 5s
                            </button>
                            <button
                              type="button"
                              disabled={loadingStudioSaving || active}
                              onClick={() => void handleSelectLoadingStyle(activeOpt.id)}
                              className={`rounded-md px-2.5 py-1 text-[10px] font-semibold disabled:opacity-50 ${
                                unlocked
                                  ? 'bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500'
                                  : 'bg-amber-600 text-white hover:bg-amber-700'
                              }`}
                            >
                              {active
                                ? 'Applied'
                                : unlocked
                                  ? 'Apply'
                                  : `Buy (${LOADING_CUSTOMIZATION_COST} Pts)`}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Compact Page Transition Effect Selector (Selected Card + Dropdown) */}
                  {(() => {
                    const activeTr =
                      TRANSITION_EFFECT_OPTIONS.find((t) => t.id === inspectedTransitionId) ||
                      TRANSITION_EFFECT_OPTIONS[0];
                    const otherTrs = TRANSITION_EFFECT_OPTIONS.filter((t) => t.id !== activeTr.id);
                    const active = (dbUser.transitionEffect || 'gateway-zoom') === activeTr.id;
                    const isFree = activeTr.isDefault || activeTr.id === 'none';
                    const unlocked = isTransitionEffectUnlocked(
                      activeTr.id,
                      loadingStudioUnlocked,
                      unlockedLoadingEffects
                    );
                    const previewingThis = previewEffectState?.transition === activeTr.id;

                    return (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            Page Transition Effect
                          </div>
                          <select
                            aria-label="Choose Page Transition Effect"
                            value={activeTr.id}
                            onChange={(e) => {
                              const nextTr = e.target.value as TransitionEffectStyle;
                              setInspectedTransitionId(nextTr);
                              const meta = TRANSITION_EFFECT_OPTIONS.find((t) => t.id === nextTr);
                              if (meta) {
                                setPreviewEffectState((prev) => ({
                                  style: prev?.style,
                                  transition: nextTr,
                                  label: meta.name,
                                }));
                              }
                            }}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-800 dark:text-slate-100"
                          >
                            <option value={activeTr.id}>
                              {active ? '✓ Active: ' : 'Viewing: '}
                              {activeTr.name}
                            </option>
                            {otherTrs.map((tr) => {
                              const trUnlocked = isTransitionEffectUnlocked(
                                tr.id,
                                loadingStudioUnlocked,
                                unlockedLoadingEffects
                              );
                              const isAct =
                                (dbUser.transitionEffect || 'gateway-zoom') === tr.id;
                              return (
                                <option key={tr.id} value={tr.id}>
                                  {isAct ? '✓ ' : ''}
                                  {tr.name} (
                                  {isAct
                                    ? 'Active'
                                    : trUnlocked
                                      ? tr.isDefault || tr.id === 'none'
                                        ? 'Free'
                                        : 'Unlocked'
                                      : `${LOADING_CUSTOMIZATION_COST} Pts`}
                                  )
                                </option>
                              );
                            })}
                          </select>
                        </div>

                        <div
                          className={`rounded-xl border p-3 transition-all flex flex-col justify-between gap-2.5 ${
                            active
                              ? 'border-blue-700 dark:border-cyan-400 bg-blue-50/80 dark:bg-cyan-950/40 shadow-xs'
                              : previewingThis
                                ? 'border-indigo-500 dark:border-cyan-500 bg-indigo-50/60 dark:bg-slate-800/80'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                                {activeTr.name}
                              </span>
                              {active ? (
                                <span className="rounded bg-blue-600 dark:bg-cyan-500 px-1.5 py-0.5 text-[9px] font-bold text-white dark:text-slate-950">
                                  ACTIVE
                                </span>
                              ) : unlocked ? (
                                <span className="rounded bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700 dark:text-emerald-300">
                                  {isFree ? 'Free' : 'Unlocked'}
                                </span>
                              ) : (
                                <span className="rounded bg-amber-100 dark:bg-amber-950/80 border border-amber-300 dark:border-amber-700 px-1.5 py-0.5 text-[9px] font-bold text-amber-800 dark:text-amber-300">
                                  {LOADING_CUSTOMIZATION_COST} Pts
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                              {activeTr.description}
                            </p>
                          </div>
                          <div className="flex items-center justify-end gap-1.5 pt-1">
                            {activeTr.id !== 'none' && (
                              <button
                                type="button"
                                onClick={() =>
                                  handlePreviewLoadingOption({
                                    transition: activeTr.id,
                                    label: activeTr.name,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[10px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                              >
                                <Play className="h-3 w-3" />
                                Preview 5s
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={loadingStudioSaving || active}
                              onClick={() => void handleSelectTransitionEffect(activeTr.id)}
                              className={`rounded-md px-2.5 py-1 text-[10px] font-semibold disabled:opacity-50 ${
                                unlocked
                                  ? 'bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500'
                                  : 'bg-amber-600 text-white hover:bg-amber-700'
                              }`}
                            >
                              {active
                                ? 'Applied'
                                : unlocked
                                  ? 'Apply'
                                  : `Buy (${LOADING_CUSTOMIZATION_COST} Pts)`}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Optional Separate Color Set for Loading Screen (independent of Visual Effect Colors) */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/70 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                      <Palette className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
                      <span>Loading Screen Colour Set (Optional)</span>
                      <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[9px] font-semibold text-slate-600 dark:text-slate-300">
                        {loadingPrimaryColor ? 'Custom Loading Palette' : 'Matching Visual Effect Colors'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {canCustomizeLoadingColors
                        ? 'Optionally set a separate Primary and Secondary color palette strictly for the Loading Screen & Gateway Portal, independent from Visual Effect Colors.'
                        : 'Unlock any single Loading Screen or Transition effect above (or upgrade to Pro/Elite) to save a separate Loading Screen palette.'}
                    </p>
                  </div>
                  {(loadingPrimaryColor || loadingSecondaryColor) && canCustomizeLoadingColors && (
                    <button
                      type="button"
                      disabled={loadingColorBusy}
                      onClick={() => void handleSaveLoadingColors('', '')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Match Visual Effect Colors
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {FX_COLOR_PRESETS.slice(0, 9).map((preset) => {
                    const active =
                      (loadingPrimaryColor || '').toLowerCase() === preset.primary.toLowerCase() &&
                      (loadingSecondaryColor || '').toLowerCase() === preset.secondary.toLowerCase();
                    return (
                      <button
                        key={`ld-${preset.label}`}
                        type="button"
                        disabled={loadingColorBusy || !canCustomizeLoadingColors}
                        onClick={() => void handleSaveLoadingColors(preset.primary, preset.secondary)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors disabled:opacity-45 ${
                          active
                            ? 'border-blue-600 dark:border-cyan-400 bg-blue-50 dark:bg-cyan-950/50 text-blue-800 dark:text-cyan-200'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {preset.primary ? (
                          <span
                            className="h-2.5 w-2.5 rounded-full border border-white/50"
                            style={{
                              background: `linear-gradient(135deg, ${preset.primary}, ${preset.secondary || preset.primary})`,
                            }}
                          />
                        ) : (
                          <Sparkles className="h-2.5 w-2.5 text-slate-400" />
                        )}
                        {preset.primary ? preset.label : 'Match Visual FX'}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-0.5">
                  <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                    <span>Loader Primary</span>
                    <input
                      type="color"
                      disabled={loadingColorBusy}
                      value={loadingPrimaryColor || (theme === 'dark' ? '#38bdf8' : '#1e3a8a')}
                      onChange={(e) => setLoadingPrimaryColor(e.target.value)}
                      className="h-7 w-10 cursor-pointer rounded border border-slate-300 dark:border-slate-600 bg-transparent p-0.5"
                    />
                  </label>
                  <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                    <span>Loader Secondary</span>
                    <input
                      type="color"
                      disabled={loadingColorBusy}
                      value={loadingSecondaryColor || (theme === 'dark' ? '#7dd3fc' : '#3b82f6')}
                      onChange={(e) => setLoadingSecondaryColor(e.target.value)}
                      className="h-7 w-10 cursor-pointer rounded border border-slate-300 dark:border-slate-600 bg-transparent p-0.5"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={loadingColorBusy || !canCustomizeLoadingColors}
                    onClick={() =>
                      void handleSaveLoadingColors(
                        loadingPrimaryColor || (theme === 'dark' ? '#38bdf8' : '#1e3a8a'),
                        loadingSecondaryColor || (theme === 'dark' ? '#7dd3fc' : '#3b82f6')
                      )
                    }
                    className="rounded-lg bg-indigo-600 dark:bg-cyan-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-700 dark:hover:bg-cyan-500 disabled:opacity-45"
                  >
                    Apply Loader Colors
                  </button>
                  {loadingColorNotice && (
                    <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      {loadingColorNotice}
                    </span>
                  )}
                </div>
              </div>

              {pendingLoadingUnlock && (() => {
                const quote = calculateCustomizationQuote({
                  targetScope: 'loading_effects',
                  baseCost: LOADING_CUSTOMIZATION_COST,
                  coupon: loadingCouponObj,
                });
                const bogoBonusOptions = [
                  ...LOADING_SCREEN_OPTIONS.filter(
                    (o) =>
                      loadingStyleEffectKey(o.id) !== pendingLoadingUnlock.key &&
                      !isLoadingStyleUnlocked(o.id, loadingStudioUnlocked, unlockedLoadingEffects)
                  ).map((o) => ({ key: loadingStyleEffectKey(o.id), label: `Loader: ${o.name}` })),
                  ...TRANSITION_EFFECT_OPTIONS.filter(
                    (t) =>
                      transitionEffectKey(t.id) !== pendingLoadingUnlock.key &&
                      !isTransitionEffectUnlocked(t.id, loadingStudioUnlocked, unlockedLoadingEffects)
                  ).map((t) => ({ key: transitionEffectKey(t.id), label: `Transition: ${t.name}` })),
                ];
                return (
                  <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/90 dark:bg-amber-950/50 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-xs font-bold text-amber-950 dark:text-amber-200">
                          Unlock &ldquo;{pendingLoadingUnlock.name}&rdquo; ({quote.finalCost} Pts
                          {quote.couponDiscount > 0 ? ` · Saved ${quote.couponDiscount} pts` : ''})
                        </div>
                        <p className="text-[11px] text-amber-800 dark:text-amber-300">
                          Pay <strong>{quote.finalCost} points</strong> to permanently unlock{' '}
                          <strong>{pendingLoadingUnlock.name}</strong> (this single effect only). Preview it above or click Preview Gateway before purchasing. Balance:{' '}
                          <strong>{dbUser.infinitePoints ? '∞' : dbUser.points} pts</strong>.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="text"
                          value={loadingCouponInput}
                          onChange={(e) => {
                            setLoadingCouponInput(e.target.value.toUpperCase());
                            setLoadingCouponObj(null);
                          }}
                          placeholder="Coupon code"
                          className="w-28 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] uppercase"
                        />
                        <button
                          type="button"
                          disabled={loadingStudioSaving}
                          onClick={() => setPendingLoadingUnlock(null)}
                          className="rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={
                            loadingStudioSaving ||
                            (!dbUser.infinitePoints && dbUser.points < quote.finalCost)
                          }
                          onClick={() => void handleUnlockLoadingStudio()}
                          className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                        >
                          {loadingStudioSaving
                            ? 'Unlocking...'
                            : `Pay ${quote.finalCost} Pts & Apply`}
                        </button>
                      </div>
                    </div>

                    {quote.bogoEligible && bogoBonusOptions.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50/90 dark:bg-emerald-950/50 px-3 py-2 text-[11px]">
                        <span className="font-semibold text-emerald-800 dark:text-emerald-200">
                          BOGO Free 2nd Effect:
                        </span>
                        <select
                          value={loadingBogoBonusKey}
                          onChange={(e) => setLoadingBogoBonusKey(e.target.value)}
                          className="rounded border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px]"
                        >
                          <option value="">Choose 2nd effect unlocked free...</option>
                          {bogoBonusOptions.map((b) => (
                            <option key={b.key} value={b.key}>
                              {b.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <CouponSuggestionsBar
                      targetScope="loading_effects"
                      subtotal={LOADING_CUSTOMIZATION_COST}
                      units={1}
                      selectedCode={loadingCouponInput}
                      onSelectCoupon={(code, coupon) => {
                        setLoadingCouponInput(code);
                        setLoadingCouponObj(coupon || null);
                      }}
                      compact
                    />
                  </div>
                );
              })()}

              {loadingStudioNotice && (
                <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  {loadingStudioNotice}
                </p>
              )}
              {loadingStudioError && (
                <p className="text-[11px] font-medium text-red-600 dark:text-red-400">
                  {loadingStudioError}
                </p>
              )}
            </div>

            {/* Session Anti-Data-Loss & Full Local Storage Backup */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <HardDrive className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Session Anti-Data-Loss &amp; Full Local Storage Save</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Your active tasks, calendar events, notebooks, exams, study logs, and Workspace drafts auto-save to <code className="font-mono">sessionStorage</code> automatically. Save an offline copy to <code className="font-mono">localStorage</code> or download a JSON archive anytime (tokens never stored).
                </p>
                {localSaveNotice && (
                  <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    {localSaveNotice}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const ok = onSaveAllToLocal?.();
                    setLocalSaveNotice(
                      ok
                        ? 'Saved all Study & Workspace data to localStorage!'
                        : 'Saved available session snapshots locally.'
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100"
                >
                  <HardDrive className="h-3.5 w-3.5" />
                  Save All Locally
                </button>
                <button
                  type="button"
                  onClick={handleDownloadFullLocalBackup}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export JSON
                </button>
              </div>
            </div>
          </>
        )}
      </div>
      </MobileThumbnailModal>

      {/* Membership Plan Comparison (Basic, Pro, Elite — Free Tier Excluded) */}
      <div id="supernav-plans-tiers" className="scroll-mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3 asan-shine-zone">
        {tiers.map((tier) => {
          const isCurrent = currentPlan === tier.id;
          const isProTier = tier.id === 'pro';
          const isEliteTier = tier.id === 'elite';
          const eliteFx = dbUser?.eliteVisualEffects !== false;
          return (
            <div
              key={tier.id}
              className={`rounded-xl border p-6 flex flex-col justify-between space-y-6 asan-card-hover ${
                isEliteTier
                  ? `${eliteFx ? 'asan-elite-card' : ''} border-blue-900/50 dark:border-cyan-400/60 bg-white dark:bg-slate-900`
                  : isProTier
                    ? 'asan-pro-card border-indigo-300 dark:border-indigo-700'
                    : 'bg-white dark:bg-slate-900'
              } ${
                isCurrent && !isProTier && !isEliteTier
                  ? 'border-blue-600 dark:border-blue-500'
                  : !isProTier && !isEliteTier
                    ? 'border-slate-200 dark:border-slate-800'
                    : ''
              }`}
            >
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                        {tier.name}
                      </h2>
                      {isProTier && (
                        <span className="asan-pro-badge rounded px-1.5 py-0.5 text-[9px]">PRO</span>
                      )}
                      {isEliteTier && (
                        <span className="asan-elite-badge rounded px-1.5 py-0.5 text-[9px] font-bold">
                          ELITE
                        </span>
                      )}
                    </div>
                    {isCurrent && (
                      <span className="text-xs font-semibold text-blue-600 dark:text-cyan-400">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{tier.audience}</p>
                </div>

                <div className="font-display text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {tier.price}
                </div>

                <ul className="space-y-2.5 border-t border-slate-100 dark:border-slate-800 pt-4">
                  {tier.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300"
                    >
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-cyan-400" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {tier.id === 'basic' && isGuest ? (
                <button
                  type="button"
                  onClick={signIn}
                  className="w-full rounded-lg bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Sign In to Unlock Basic (+500 Pts)
                </button>
              ) : (tier.id === 'pro' || tier.id === 'elite') && !isCurrent ? (
                <button
                  type="button"
                  onClick={() => (isGuest ? signIn() : onNavigate?.('subscriptions'))}
                  className={`w-full rounded-lg py-2.5 text-xs font-semibold text-white ${
                    isEliteTier
                      ? 'bg-blue-900 dark:bg-cyan-600 hover:bg-blue-800 dark:hover:bg-cyan-500'
                      : 'bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700'
                  }`}
                >
                  {isGuest
                    ? `Sign In to Upgrade to ${tier.id === 'elite' ? 'Elite' : 'Pro'}`
                    : 'Manage in Subscriptions and Plans'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  className={`w-full rounded-lg py-2.5 text-xs font-semibold ${
                    isCurrent
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {isCurrent ? 'Current Plan (Active)' : 'Included on Sign-In'}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Inline 8-Char Pro / 12-Char Elite License Key Activation */}
      {!isGuest && (
        <form
          onSubmit={handleRedeemKey}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 asan-card-hover"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <KeyRound className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Activate License Key (8-Char Pro / 12-Char Elite)
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Enter an 8-character Pro key or 12-character Elite key to activate immediately.
              </p>
              {keyStatus && <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{keyStatus}</p>}
              {keyError && <p className="text-xs font-medium text-red-600 dark:text-red-400">{keyError}</p>}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                type="text"
                maxLength={12}
                value={keyInput}
                onChange={(e) => {
                  setKeyInput(e.target.value.toUpperCase());
                  setOverlapPendingKey(null);
                }}
                placeholder="8 OR 12-CHAR KEY"
                className="w-44 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 font-mono text-xs uppercase tracking-wider focus:border-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={redeeming || !keyInput.trim()}
                className="rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {redeeming ? 'Activating...' : 'Activate'}
              </button>
            </div>
          </div>
          {overlapPendingKey && (
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
              <button
                type="button"
                disabled={redeeming}
                onClick={() => void submitRedeemKey(overlapPendingKey, 'keep')}
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                Keep Pro Alongside Elite
              </button>
              <button
                type="button"
                disabled={redeeming}
                onClick={() => void submitRedeemKey(overlapPendingKey, 'cancel')}
                className="rounded-lg border border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/60 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-100 disabled:opacity-60"
              >
                Cancel Pro &amp; Activate Elite
              </button>
            </div>
          )}
        </form>
      )}

      {/* Encrypted Master Workspace Function Permissions (Zero OAuth Popups) */}
      <MobileThumbnailModal
        id="supernav-plans-permissions"
        title="Encrypted Workspace Permissions"
        subtitle="Toggle AES-256-GCM Master Vault folder, docs export, Sheets & study rooms"
        icon={<ShieldCheck className="h-4 w-4" />}
      >
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4 asan-card-hover">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Encrypted Workspace Function Permissions
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Enable or disable individual Workspace actions across Notes, Tasks, Calendar, Study Materials, and Contact inside your AES-256-GCM <code className="font-mono">ASAN-Master-Folder</code> vault. Saved directly to your account with no external Google Drive login prompts.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={permBusyKey !== null}
              onClick={() => void handleSetAllWorkspacePerms(true)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-60"
            >
              Enable All
            </button>
            <button
              type="button"
              disabled={permBusyKey !== null}
              onClick={() => void handleSetAllWorkspacePerms(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
            >
              Disable All
            </button>
          </div>
        </div>

        {permStatusMsg && (
          <div className="rounded-lg border border-blue-200 dark:border-blue-800/80 bg-blue-50/70 dark:bg-blue-950/40 px-3.5 py-2 text-xs text-blue-800 dark:text-blue-200">
            {permStatusMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(
            [
              {
                key: 'driveSync',
                title: 'Encrypted Vault Folder & File Storage',
                desc: 'Upload PDFs, backup .txt tasks/notes, and archive files inside Users/(plan)/(username) with APD- encrypted filenames.',
              },
              {
                key: 'docsExport',
                title: 'Encrypted Document Export',
                desc: 'Export A4 study notes and summaries cleanly into your encrypted ASAN-Master-Folder workspace.',
              },
              {
                key: 'sheetsSync',
                title: 'Encrypted Schedule & CSV Sheet Sync',
                desc: 'Save Calendar schedules, Tasks tables, and Exam Test Dates CSV sheets into your encrypted vault.',
              },
              {
                key: 'meetRooms',
                title: 'Study Room Meet Links',
                desc: 'Enable instant study room Meet links from Workspace or Calendar events without requesting OAuth consent.',
              },
            ] as const
          ).map((item) => {
            const enabled = workspacePermissions[item.key];
            return (
              <div
                key={item.key}
                onClick={() => {
                  if (permBusyKey === null) {
                    void handleToggleWorkspacePerm(item, !enabled);
                  }
                }}
                className="flex min-h-[44px] items-center justify-between gap-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 px-4 py-3 cursor-pointer hover:border-slate-300 dark:hover:border-slate-600 asan-card-hover"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{item.title}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{item.desc}</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={`Toggle ${item.title}`}
                  disabled={permBusyKey !== null}
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleToggleWorkspacePerm(item, !enabled);
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                    enabled
                      ? 'border-blue-600 bg-blue-600'
                      : 'border-slate-300 dark:border-slate-600 bg-slate-200 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>
      </MobileThumbnailModal>

      {/* Stopwatch & Measurement Device Least Count Settings */}
      <MobileThumbnailModal
        id="supernav-plans-devices"
        title="Stopwatch & Measurement Least Counts"
        subtitle="Vernier Callipers, Screw Gauge, Spherometer & microsecond stopwatch"
        icon={<Gauge className="h-4 w-4" />}
      >
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-5 asan-card-hover">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div>
            <div className="flex items-center gap-2">
              <Gauge className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Stopwatch &amp; Measurement Device Least Counts
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Auto-calibrate or manually set the least count for timekeeping devices (Stopwatch) and precision length apparatus (Vernier Callipers, Screw Gauge, Spherometer, Meter Scale, Travelling Microscope).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={stopwatchCalibrating}
              onClick={() => {
                setStopwatchCalibrating(true);
                setStopwatchNotice(null);
                window.setTimeout(() => {
                  const updated = remeasureComputerStopwatchLeastCount(userKey);
                  setStopwatchPrefs(updated);
                  setSwManualUnit('us');
                  setSwManualValue(String(updated.measuredMinUs));
                  setStopwatchCalibrating(false);
                  setStopwatchNotice(
                    `Calibrated Stopwatch to computer minimum clock step: ${formatLeastCountLabel(updated.measuredMinUs)}.`
                  );
                }, 30);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {stopwatchCalibrating ? 'Measuring...' : 'Auto-Measure Clock'}
            </button>
            <button
              type="button"
              onClick={() => {
                const next = resetMeasurementLeastCounts(userKey);
                setMeasurementLc(next);
                setDeviceLcNotice('Reset all length apparatus least counts to textbook defaults.');
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Reset Lab Defaults
            </button>
          </div>
        </div>

        {/* Stopwatch & Time Devices */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 p-4">
          <div className="lg:col-span-5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Stopwatch &amp; Time Devices
              </span>
              <span className="rounded bg-blue-50 dark:bg-cyan-950/60 border border-blue-200 dark:border-cyan-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-700 dark:text-cyan-300">
                {stopwatchPrefs.mode === 'manual' ? 'Manual' : 'Auto Hardware'}
              </span>
            </div>
            <div className="font-mono text-lg font-bold text-blue-700 dark:text-cyan-300 tabular-nums">
              {formatLeastCountLabel(getEffectiveStopwatchLeastCountUs(stopwatchPrefs))}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Hardware min: {formatLeastCountLabel(stopwatchPrefs.measuredMinUs)} · Updated{' '}
              {new Date(stopwatchPrefs.lastMeasuredAt).toLocaleTimeString()}
            </p>
            {stopwatchNotice && (
              <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                {stopwatchNotice}
              </p>
            )}
          </div>

          <div className="lg:col-span-7 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { label: '100 µs', us: 100 },
                  { label: '1 ms', us: 1000 },
                  { label: '10 ms (0.01 s)', us: 10_000 },
                  { label: '100 ms (0.1 s)', us: 100_000 },
                  { label: '1 s', us: 1_000_000 },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    const saved = saveManualStopwatchLeastCount(userKey, preset.us);
                    setStopwatchPrefs(saved);
                    setSwManualUnit(preset.us >= 1_000_000 ? 's' : preset.us >= 1000 ? 'ms' : 'us');
                    setSwManualValue(
                      String(
                        preset.us >= 1_000_000
                          ? preset.us / 1_000_000
                          : preset.us >= 1000
                            ? preset.us / 1000
                            : preset.us
                      )
                    );
                    setStopwatchNotice(`Manual stopwatch least count set to ${preset.label}.`);
                  }}
                  className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 dark:hover:border-cyan-400"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                step="any"
                min="0.001"
                value={swManualValue}
                onChange={(e) => setSwManualValue(e.target.value)}
                placeholder="Least count"
                className="w-28 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100"
              />
              <select
                value={swManualUnit}
                onChange={(e) => setSwManualUnit(e.target.value as 'us' | 'ms' | 's')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="us">µs</option>
                <option value="ms">ms</option>
                <option value="s">s</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  const val = Number(swManualValue);
                  if (!Number.isFinite(val) || val <= 0) return;
                  const mult = swManualUnit === 's' ? 1_000_000 : swManualUnit === 'ms' ? 1000 : 1;
                  const us = Math.max(1, Math.round(val * mult));
                  const saved = saveManualStopwatchLeastCount(userKey, us);
                  setStopwatchPrefs(saved);
                  setStopwatchNotice(`Applied manual stopwatch least count: ${formatLeastCountLabel(us)}.`);
                }}
                className="rounded-lg bg-slate-900 dark:bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-500"
              >
                Set Time LC
              </button>
            </div>
          </div>
        </div>

        {/* Length & Optical Apparatus Least Counts (synced to Physics Virtual Lab) */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Length &amp; Physics Apparatus Least Counts (mm — synced automatically to Virtual Lab)
            </span>
            {deviceLcNotice && (
              <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                {deviceLcNotice}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {(
              [
                {
                  key: 'vernierMm',
                  label: 'Vernier Callipers',
                  presets: [0.1, 0.05, 0.02],
                  step: '0.005',
                  hint: 'e.g. 0.1 mm (10 VSD = 9 MSD) or 0.02 mm (50 VSD)',
                },
                {
                  key: 'screwGaugeMm',
                  label: 'Screw Gauge / Micrometer',
                  presets: [0.01, 0.005, 0.001],
                  step: '0.001',
                  hint: 'e.g. 0.01 mm (1 mm pitch / 100 div) or 0.005 mm',
                },
                {
                  key: 'spherometerMm',
                  label: 'Spherometer',
                  presets: [0.01, 0.005, 0.001],
                  step: '0.001',
                  hint: 'Curvature pitch/division resolution in mm',
                },
                {
                  key: 'scaleMm',
                  label: 'Meter Scale / Hooke & Tube',
                  presets: [1, 0.5, 0.1],
                  step: '0.05',
                  hint: 'Linear ruler resolution for spring & resonance tube',
                },
                {
                  key: 'microscopeMm',
                  label: 'Travelling Microscope',
                  presets: [0.01, 0.005, 0.001],
                  step: '0.001',
                  hint: 'Fine optical vernier carriage least count in mm',
                },
              ] as const
            ).map((dev) => {
              const curVal = measurementLc[dev.key];
              return (
                <div
                  key={dev.key}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {dev.label}
                    </span>
                    <span className="font-mono text-xs font-bold text-blue-700 dark:text-cyan-300 tabular-nums">
                      {curVal} mm
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">{dev.hint}</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {dev.presets.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          const updated = saveMeasurementLeastCounts(userKey, { [dev.key]: p });
                          setMeasurementLc(updated);
                          setDeviceLcNotice(`Updated ${dev.label} least count to ${p} mm.`);
                        }}
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                          Math.abs(curVal - p) < 1e-6
                            ? 'border-blue-600 dark:border-cyan-400 bg-blue-50 dark:bg-cyan-950/60 text-blue-800 dark:text-cyan-200'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {p} mm
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <input
                      type="number"
                      step={dev.step}
                      min="0.001"
                      max="10"
                      value={curVal}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        if (Number.isFinite(n) && n > 0) {
                          const updated = saveMeasurementLeastCounts(userKey, { [dev.key]: n });
                          setMeasurementLc(updated);
                          setDeviceLcNotice(`Set ${dev.label} least count to ${updated[dev.key]} mm.`);
                        }
                      }}
                      aria-label={`${dev.label} least count in mm`}
                      className="w-24 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono text-xs text-slate-900 dark:text-slate-100"
                    />
                    <span className="text-[11px] font-mono text-slate-500">mm</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      </MobileThumbnailModal>

      {/* Keyboard Shortcuts Section (Divided into General & App-Specific Shortcuts) */}
      <MobileThumbnailModal
        id="supernav-plans-shortcuts"
        title="Keyboard Shortcuts"
        subtitle="Configure global app launch & 3D Studio / Virtual Lab hotkeys"
        icon={<Keyboard className="h-4 w-4" />}
      >
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-5 asan-card-hover">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Keyboard className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Keyboard Shortcuts
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Customize global General Shortcuts (workspace &amp; app navigation) and App-Specific Shortcuts (such as 3D Motion Visualizer camera motion &amp; axis rotations).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => {
                  setShortcutCategoryTab('general');
                  setRecordingTarget(null);
                  setShortcutNotice(null);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  shortcutCategoryTab === 'general'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                General Shortcuts
              </button>
              <button
                type="button"
                onClick={() => {
                  setShortcutCategoryTab('app-specific');
                  setRecordingTarget(null);
                  setShortcutNotice(null);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  shortcutCategoryTab === 'app-specific'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                App-Specific Shortcuts
              </button>
            </div>
          </div>
        </div>

        {shortcutNotice && (
          <div className="rounded-lg border border-blue-200 dark:border-blue-800/80 bg-blue-50/70 dark:bg-blue-950/40 px-3.5 py-2 text-xs text-blue-800 dark:text-blue-200">
            {shortcutNotice}
          </div>
        )}

        {shortcutCategoryTab === 'general' ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Use <kbd className="rounded border border-slate-300 dark:border-slate-600 px-1 py-0.5 font-mono text-[10px]">Alt</kbd>,{' '}
                <kbd className="rounded border border-slate-300 dark:border-slate-600 px-1 py-0.5 font-mono text-[10px]">Ctrl</kbd>,{' '}
                <kbd className="rounded border border-slate-300 dark:border-slate-600 px-1 py-0.5 font-mono text-[10px]">Meta</kbd>, or{' '}
                <kbd className="rounded border border-slate-300 dark:border-slate-600 px-1 py-0.5 font-mono text-[10px]">F1–F12</kbd> so typing inside editors is never interrupted.
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const nextApp = { ...SUGGESTED_APP_SHORTCUTS };
                    const nextGen = { ...DEFAULT_GENERAL_ACTION_SHORTCUTS };
                    setShortcutMap(nextApp);
                    setGeneralActionMap(nextGen);
                    saveAppShortcuts(userKey, nextApp);
                    saveGeneralActionShortcuts(userKey, nextGen);
                    setRecordingTarget(null);
                    setShortcutNotice('Restored recommended General keyboard shortcuts.');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Load Recommended
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShortcutMap({});
                    setGeneralActionMap({});
                    saveAppShortcuts(userKey, {});
                    saveGeneralActionShortcuts(userKey, {});
                    setRecordingTarget(null);
                    setShortcutNotice('Cleared all General keyboard shortcuts.');
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Clear All
                </button>
              </div>
            </div>

            {/* General Workspace Actions */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                General Workspace Actions
              </h3>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {GENERAL_ACTION_SHORTCUT_CATALOG.map((entry) => {
                  const isRecording =
                    recordingTarget?.scope === 'general' && recordingTarget.id === entry.id;
                  const combo = generalActionMap[entry.id];
                  return (
                    <div
                      key={entry.id}
                      className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 transition-colors ${
                        isRecording
                          ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {entry.label}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {entry.description}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {combo && !isRecording && (
                          <kbd className="rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1 font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-200 shadow-2xs">
                            {combo}
                          </kbd>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setShortcutNotice(null);
                            setRecordingTarget((prev) =>
                              prev?.scope === 'general' && prev.id === entry.id
                                ? null
                                : { scope: 'general', id: entry.id }
                            );
                          }}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            isRecording
                              ? 'bg-blue-600 text-white animate-pulse'
                              : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {isRecording ? 'Press keys... (Esc)' : combo ? 'Change' : 'Set Key'}
                        </button>
                        {combo && !isRecording && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = { ...generalActionMap };
                              delete next[entry.id];
                              setGeneralActionMap(next);
                              saveGeneralActionShortcuts(userKey, next);
                              setShortcutNotice(`Removed shortcut for ${entry.label}.`);
                            }}
                            title={`Clear shortcut for ${entry.label}`}
                            aria-label={`Clear shortcut for ${entry.label}`}
                            className="rounded-md p-1 text-slate-400 hover:bg-white dark:hover:bg-slate-900 hover:text-red-600 dark:hover:text-red-400"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* App Navigation Shortcuts */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                App Navigation (Open Apps)
              </h3>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {APP_SHORTCUT_CATALOG.filter(
                  (entry) =>
                    (entry.requiresWorkspace ? isWorkspaceEnabled : true) &&
                    (entry.requiresContributor ? isApprovedContributor : true) &&
                    (entry.requiresAdmin ? isAdmin : true) &&
                    (entry.requiresSuper ? isSuper : true)
                ).map((entry) => {
                  const isRecording =
                    recordingTarget?.scope === 'app' && recordingTarget.id === entry.id;
                  const combo = shortcutMap[entry.id];
                  return (
                    <div
                      key={entry.id}
                      className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 transition-colors ${
                        isRecording
                          ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {entry.label}
                          </span>
                          {entry.proOnly && (
                            <span className="asan-pro-badge rounded px-1 py-0.5 text-[9px] shrink-0">
                              PRO
                            </span>
                          )}
                          {entry.eliteOnly && (
                            <span className="asan-elite-badge rounded px-1 py-0.5 text-[9px] shrink-0">
                              ELITE
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{entry.category}</div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {combo && !isRecording && (
                          <kbd className="rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1 font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-200 shadow-2xs">
                            {combo}
                          </kbd>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setShortcutNotice(null);
                            setRecordingTarget((prev) =>
                              prev?.scope === 'app' && prev.id === entry.id
                                ? null
                                : { scope: 'app', id: entry.id }
                            );
                          }}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            isRecording
                              ? 'bg-blue-600 text-white animate-pulse'
                              : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {isRecording ? 'Press keys... (Esc)' : combo ? 'Change' : 'Set Key'}
                        </button>
                        {combo && !isRecording && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = { ...shortcutMap };
                              delete next[entry.id];
                              setShortcutMap(next);
                              saveAppShortcuts(userKey, next);
                              setShortcutNotice(`Removed shortcut for ${entry.label}.`);
                            }}
                            title={`Clear shortcut for ${entry.label}`}
                            aria-label={`Clear shortcut for ${entry.label}`}
                            className="rounded-md p-1 text-slate-400 hover:bg-white dark:hover:bg-slate-900 hover:text-red-600 dark:hover:text-red-400"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Single keys (e.g.{' '}
                <kbd className="rounded border border-slate-300 dark:border-slate-600 px-1 py-0.5 font-mono text-[10px]">ArrowUp</kbd>,{' '}
                <kbd className="rounded border border-slate-300 dark:border-slate-600 px-1 py-0.5 font-mono text-[10px]">O</kbd>,{' '}
                <kbd className="rounded border border-slate-300 dark:border-slate-600 px-1 py-0.5 font-mono text-[10px]">I</kbd>) or modifier combinations (e.g.{' '}
                <kbd className="rounded border border-slate-300 dark:border-slate-600 px-1 py-0.5 font-mono text-[10px]">Alt+I</kbd>) active while using the app.
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const next = { ...DEFAULT_STUDIO_SHORTCUTS };
                    setStudioShortcutMap(next);
                    saveStudioShortcuts(userKey, next);
                    setRecordingTarget(null);
                    setShortcutNotice('Restored default app-specific shortcuts (3D Studio, Labs, Solver, Whiteboards, Exam Tracker).');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore App Defaults
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStudioShortcutMap({});
                    saveStudioShortcuts(userKey, {});
                    setRecordingTarget(null);
                    setShortcutNotice('Cleared all app-specific shortcuts.');
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Clear All
                </button>
              </div>
            </div>

            {(
              [
                'Camera Movement (3D Visualizer)',
                'Camera Rotation (3D Visualizer)',
                '3D Studio Actions',
                'ASAN Virtual Labs (Physics, Chem, Bio, CS)',
                'Equation Solver Redirects',
                'Whiteboards (ASAN Paper Studio)',
                'Exam Tracker Actions',
              ] as const
            ).map((groupName) => (
              <div key={groupName} className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {groupName}
                </h3>
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {STUDIO_SHORTCUT_CATALOG.filter((e) => e.group === groupName).map((entry) => {
                    const isRecording =
                      recordingTarget?.scope === 'studio' && recordingTarget.id === entry.id;
                    const combo = studioShortcutMap[entry.id];
                    return (
                      <div
                        key={entry.id}
                        className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 transition-colors ${
                          isRecording
                            ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {entry.label}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {entry.app}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {combo && !isRecording && (
                            <kbd className="rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1 font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-200 shadow-2xs">
                              {combo}
                            </kbd>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setShortcutNotice(null);
                              setRecordingTarget((prev) =>
                                prev?.scope === 'studio' && prev.id === entry.id
                                  ? null
                                  : { scope: 'studio', id: entry.id }
                              );
                            }}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              isRecording
                                ? 'bg-blue-600 text-white animate-pulse'
                                : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {isRecording ? 'Press key... (Esc)' : combo ? 'Change' : 'Set Key'}
                          </button>
                          {combo && !isRecording && (
                            <button
                              type="button"
                              onClick={() => {
                                const next = { ...studioShortcutMap };
                                delete next[entry.id];
                                setStudioShortcutMap(next);
                                saveStudioShortcuts(userKey, next);
                                setShortcutNotice(`Removed shortcut for ${entry.label}.`);
                              }}
                              title={`Clear shortcut for ${entry.label}`}
                              aria-label={`Clear shortcut for ${entry.label}`}
                              className="rounded-md p-1 text-slate-400 hover:bg-white dark:hover:bg-slate-900 hover:text-red-600 dark:hover:text-red-400"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      </MobileThumbnailModal>

      {/* Extra Responsibilities: Contributor & Hand-Selected Admin */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2 asan-card-hover">
          <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            Extra Role · Study Material Contributors
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Contributors upload Study Material Notes encrypted and routed into <code className="font-mono">ASAN-Master-Folder</code> (with 800 MB vault quota). Approved contributors receive <strong>+{rewards.contributorWeekly} points every week (starting Sunday)</strong> as long as Admins are satisfied with their work.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2 asan-card-hover">
          <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">
            Extra Responsibility · Hand-Selected Admins (Not a Plan)
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Admin is an extra responsibility reserved solely for hand-selected users (never publicly claimable). Admins can hold either Basic or Pro plans, manage server storage &amp; analytics, send Admin Mail, generate Pro keys, and receive a free Pro key on first login + <strong>150 points weekly starting Sunday</strong>.
          </p>
        </div>
      </div>
    </div>
  );
};

export interface AboutCreatorsViewProps {
  onNavigate?: (section: NavSection) => void;
}

export const AboutCreatorsView: React.FC<AboutCreatorsViewProps> = ({ onNavigate }) => {
  const [contributors, setContributors] = useState<CreditContributorItem[]>([]);
  const [loadingCredits, setLoadingCredits] = useState(true);
  const [olderVersionsOpen, setOlderVersionsOpen] = useState(true);

  useEffect(() => {
    let active = true;
    fetchPublicCredits<{ contributors: CreditContributorItem[] }>()
      .then((d) => {
        if (active) setContributors(Array.isArray(d?.contributors) ? d.contributors : []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingCredits(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="max-w-4xl space-y-6 asan-shine-zone">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
          About the Creators &amp; ASAN v1.17 Release
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Built for students preparing for competitive and board examinations. All official application documentation is now available under More Features &amp; Documentation.
        </p>
      </div>

      {/* Primary Creator & Attribution */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 asan-card-hover">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
            <Users className="h-5 w-5" />
          </div>
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Creator &amp; Lead Architect
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              Arham Imam
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Creator of <strong>ASAN-Study_tool</strong> — combining OneNote-style structured A4 notebooks, duplex booklet imposition PDF printing, infinite multi-date calendar &amp; exam master blueprints, fullscreen exam hall timers &amp; countdowns, Specialized STEM Calculators, Study Material Notes, and internal points &amp; license workflows.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-slate-100 dark:border-slate-800 pt-5 sm:grid-cols-2 text-xs text-slate-600 dark:text-slate-300">
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4 space-y-1 asan-card-hover">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              ASAN v1.17 Update Suite
            </div>
            <p className="leading-relaxed">
              Surrounding interactive flip-card boot mosaic, Smart Chapter &amp; Tuition Cadence Planner with Punch In/Out logging, Marks Conditional Rules &amp; Exam Ledger linking, Dual-Device Lab Splitting, and Fullscreen Studio mode.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4 space-y-1 asan-card-hover">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              Application Engineering
            </div>
            <p className="leading-relaxed">
              Designed by <strong>Arham Imam</strong> and co-engineered for reliable offline-ready PWA delivery.
            </p>
          </div>
        </div>
      </div>

      {/* Currently Serving Contributors */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 asan-card-hover">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Currently Serving Contributors
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Approved contributors maintaining the ASAN-Study_tool Study Material repository.
            </p>
          </div>
          <span className="rounded-md bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/80 px-2.5 py-0.5 text-[11px] font-semibold text-red-700 dark:text-red-300 tabular-nums whitespace-nowrap shrink-0">
            {contributors.length} Serving
          </span>
        </div>

        {loadingCredits ? (
          <p className="py-4 text-xs text-slate-500 dark:text-slate-400">Loading contributor credits...</p>
        ) : contributors.length === 0 ? (
          <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
            No additional approved contributors serving right now. Apply in Study Material Notes to become a Contributor.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            {contributors.map((c) => (
              <div
                key={c.id}
                className="flex items-center gap-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 p-3 asan-card-hover"
              >
                <UserAvatarBadge
                  name={c.displayName}
                  photoUrl={c.photoUrl}
                  plan={c.plan}
                  role={c.role}
                  contributorApproved={c.contributorApproved}
                  visualEffects={c.eliteVisualEffects !== false}
                  ringStyle={c.eliteRingStyle}
                  effectColor={c.visualEffectColor}
                  effectSecondaryColor={c.visualEffectSecondaryColor}
                  size="md"
                />
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                    {c.displayName}
                  </div>
                  <div className="truncate font-mono text-[11px] text-blue-700 dark:text-blue-400">
                    @{c.username} · {c.shortUid}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>



      {/* About Site & Release Tag v1.17 */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 asan-card-hover asan-elite-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              About Site · Version <span className="font-mono text-blue-700 dark:text-blue-400">v1.17</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Current production release highlights for ASAN-Study_tool v1.17.
            </p>
          </div>
          <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400 px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800">
            ASAN v1.17
          </span>
        </div>

        <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed list-disc pl-5">
          <li>
            <strong>Interactive Surrounding Loading Mosaic &amp; Typewriter Greeting:</strong> Full-viewport square flip cards surrounding the loading HUD (supporting pure color tiles, emojis, numbers, symbols, binary, letters, alphanumeric, and playing cards), single-line server wake banner, minimum 5-second live customization preview, and localStorage username greeting with post-typing glow transition.
          </li>
          <li>
            <strong>Smart Subject-Chapter &amp; Tuition Cadence Planner:</strong> Analyzes completed/upcoming tests, backlog, and StudyPulse metrics alongside aim &amp; subject cadence preferences (One-Subject Deep Focus, Touch All Partly, Daily, Every N Days, Weekly, Fortnightly), Regular / Doubt / Extra tuition schedules with reminders, break-scheduled self-study blocks, and optional Study Time Log Punch In/Out recording.
          </li>
          <li>
            <strong>Marks / % Hybrid Calculator Table Designs &amp; Exam Linking:</strong> Grouped-row column expansion without altering standalone % rows, custom table color themes, conditional formatting rules (color scales, specific mark ranges, and cross-cell dependencies), plus optional Exam Records ledger linking &amp; sync.
          </li>
          <li>
            <strong>Dual-Device WebSocket Split Mode &amp; Compact Mobile Studio:</strong> Pair two devices across Elite Physics, Chemistry, Biology, and Computer Labs so each screen displays one workspace half, paired with touch-friendly compact settings dropdowns.
          </li>
          <li>
            <strong>Browser &amp; App Fullscreen Workspace Mode:</strong> Collapsible navigation with Chromium fullscreen integration, movable Exit Fullscreen control, optional button hiding, and custom keyboard shortcut exit.
          </li>
          <li>
            <strong>Interactive Phasors, FBD Selection Pane &amp; GIF Animation Capture:</strong> Linear and circular multi-pendulum phasors with editable labels and bidirectional dragging, modular FBD/Circuit selection pane, Chemistry apparatus setups, and multi-animation GIF recording.
          </li>
        </ul>
      </div>

      {/* Previous Releases Accordion (v1.16 down to v1.6) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 asan-card-hover">
        <button
          type="button"
          onClick={() => setOlderVersionsOpen((v) => !v)}
          aria-expanded={olderVersionsOpen}
          className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Previous Releases · <span className="font-mono text-blue-700 dark:text-blue-400">v1.16 to v1.6</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click to {olderVersionsOpen ? 'collapse' : 'expand'} release highlights from v1.16 and earlier updates.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
              Archive
            </span>
            <ChevronDown
              className={`h-4 w-4 text-slate-500 dark:text-slate-400 transition-transform duration-200 ${
                olderVersionsOpen ? 'rotate-180' : ''
              }`}
            />
          </div>
        </button>

        {olderVersionsOpen && (
          <div className="mt-4 border-t border-slate-100 dark:border-slate-800 pt-3.5 space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
            <div className="p-2.5 rounded-lg bg-blue-50/70 dark:bg-cyan-950/30 border border-blue-200/80 dark:border-cyan-800/50">
              <span className="font-mono font-bold text-blue-800 dark:text-cyan-300">Release v1.16:</span> Universal Equation Solver (UES) &amp; Multi-Step Question Generator, 3D Motion Visualizer Extended (PRO Tier), My Schedules &amp; Calendar Attendance Percentage Calculator, Specialized Equation Solver (Experimental PRO), ASAN Labs Classes 9–12 Expansion &amp; Biology Lab, ASAN Paper Whiteboard Studio v1.16
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/50">
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">Release v1.15:</span> Quantitative Chemistry Lab Renovation (5-shelf reagent/acid/solvent rack, volumetric burette &amp; pipette titration presets, upside-down dry test tube rack), Physics Instrument Overhaul (Vernier Caliper, Screw Gauge &amp; Spherometer jaws + zero-error calibration), Computer Lab Unified Workbench Drawer, and Exam Tracker EXAMLEDGER Question Vault
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/50">
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">Release v1.14:</span> Token Highlighting, IPO Dry-Run Debugger, Divided Chemistry Shelves, Volumetric Titration &amp; Popups, ASAN Paper Precision Fixes, SuperNav Drawer Animations
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/50">
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">Release v1.13:</span> EXAMLEDGER Offline Exam Management Suite, ASAN Paper Scientific Whiteboards Studio &amp; Virtual Geometry Box, SuperNav Dual-Pane Sidenav
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/50">
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">Release v1.12:</span> Computer Virtual Lab PDM (Java/Python/QBasic), Physics Specimen &amp; Magnifier Upgrade, Partitioned Session Cookies
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/50">
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">Release v1.11:</span> Tech-Circles Gateway Zoom Transitions, 30-Pt Loading Studio, Anti-Data-Loss LocalStorage Persistence, Contributor Master Drive Archive
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/50">
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">Release v1.10:</span> Camera-Mounted 3D Reference Frames, Resizable Navigation Sidebar, Kinematics Graphing, Unified Lab Pouring Animations
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/50">
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">Release v1.9:</span> Virtual Chemistry Qualitative Analysis Workbench, Physics Visual Instruments Suite, 3D Motion Visualizer
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/50">
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">Release v1.8:</span> Real-Time Study Forum, Tool Mail, Multi-Format Study Material Repository, Case-Based Formula Calculator, Elite Membership Tier
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/50">
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">Release v1.7:</span> Specialized STEM Calculators Suite (Calculus, Vectors, Coordinate Geometry), Exam Countdown Timers, Multi-Date Calendar Scheduler
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/50">
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">Release v1.6:</span> Casio fx-82MS Scientific Calculator Simulator, Whole-PDF Studio &amp; Camera Scan, Admin Super Action Point Control
            </div>
          </div>
        )}
      </div>

      {/* Legal & Compliance Links */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between asan-card-hover">
        <div>
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            Privacy Policy &amp; Terms of Service
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Public legal documents for ASAN-Study_tool data handling, Google Workspace Limited Use, and subscriptions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="/privacy-policy.html"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            Privacy Policy
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <a
            href="/terms-of-service.html"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            Terms of Service
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
};

export const ContactView: React.FC = () => {
  const {
    dbUser,
    isGuest,
    isWorkspaceEnabled,
    workspacePermissions,
    signIn,
    error: authError,
    clearError,
  } = useAuth();
  const isAdmin = !isGuest && (dbUser?.role === 'admin' || dbUser?.role === 'super');

  const [name, setName] = useState(dbUser?.displayName || '');
  const [email, setEmail] = useState(dbUser?.email || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ContactMessageItem[]>([]);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    if (isGuest || !dbUser) return;
    try {
      const rows = await apiFetch<ContactMessageItem[]>('/api/contact');
      setHistory(rows);
    } catch {
      // ignore
    }
  }, [dbUser, isGuest]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) return;
    setSending(true);
    setError(null);
    try {
      await apiFetch('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, subject, message }),
      });
      setSubmitted(true);
      setSubject('');
      setMessage('');
      await loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleBackupContactDrive = async () => {
    setBackupMsg(null);
    setError(null);
    clearError();
    try {
      const fileName = `asan_contact_inquiries_${new Date().toISOString().slice(0, 10)}.json`;
      const file = new File([JSON.stringify(history, null, 2)], fileName, {
        type: 'application/json',
      });
      const saved = await uploadWorkspaceVaultFile(file, 'drive_file');
      setBackupMsg(
        `Saved encrypted backup of ${history.length} inquiry record(s) into ASAN-Master-Folder (${saved.file.encryptedDriveName || saved.file.fileName}).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Encrypted vault backup failed');
    }
  };

  if (isGuest) {
    return (
      <div className="mx-auto max-w-2xl py-8">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-4 asan-card-hover">
          <div className="flex items-start gap-3">
            <Lock className="mt-1 h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                Contact &amp; Support Tickets
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Sign in with Google to submit support inquiries directly to the ASAN-Study_tool server database and track replies.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={signIn}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">Contact</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Inquiries are encrypted and stored directly in the ASAN-Study_tool server database and reviewed in-app—no external email required.
          </p>
        </div>

        {history.length > 0 && isWorkspaceEnabled && workspacePermissions.driveSync && (
          <button
            type="button"
            onClick={handleBackupContactDrive}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <CloudUpload className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            Save Backup to Encrypted Vault
          </button>
        )}
      </div>

      {backupMsg && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
          {backupMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 h-fit asan-card-hover"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Account Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Subject</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Feature feedback, Pro key inquiry..."
              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Message</label>
            <textarea
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write your message..."
              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          {submitted && (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
              Message saved to server database! View your submitted tickets below.
            </div>
          )}
          {(error || authError) && (
            <div className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/60 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
              {error || authError}
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Mail className="h-3.5 w-3.5" />
              Stored in Server DB
            </div>
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {sending ? 'Sending...' : 'Submit Inquiry'}
            </button>
          </div>
        </form>

        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 asan-card-hover">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              {isAdmin ? 'All User Contact Inquiries (Admin)' : 'Your Submitted Inquiries'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Logged inside ASAN-Study_tool server storage ({history.length}).
            </p>
          </div>

          {history.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No contact inquiries submitted yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {history.map((item) => (
                <div key={item.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {item.subject}
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {item.name} · {item.email}
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                    {item.message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
