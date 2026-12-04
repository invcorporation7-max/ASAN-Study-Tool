import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  CloudUpload,
  ExternalLink,
  Gift,
  Globe,
  KeyRound,
  Keyboard,
  Layers,
  Lock,
  Mail,
  Moon,
  Palette,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  CARD_ANIMATION_OPTIONS,
  CARD_FREE_ANIMATION_LIMIT,
  CARD_MAX_ANIMATION_LIMIT,
  CARD_THIRD_ANIMATION_COST,
  ELITE_ANNUAL_TOTAL,
  ELITE_MONTHLY_TOTAL,
  parseCardAnimations,
  PRO_ANNUAL_TOTAL,
  PRO_MONTHLY_TOTAL,
} from '../lib/pricing';
import {
  apiFetch,
  apiPublicFetch,
  ensureAppDriveFolder,
  fetchPublicCredits,
  saveJsonToDriveFolder,
} from '../lib/api';
import {
  DOCS_SCOPE,
  DRIVE_FILE_SCOPE,
  MEET_SCOPES,
  SHEETS_SCOPE,
  WORKSPACE_SCOPES,
} from '../lib/firebase';
import {
  APP_SHORTCUT_CATALOG,
  DEFAULT_GENERAL_ACTION_SHORTCUTS,
  DEFAULT_STUDIO_SHORTCUTS,
  GENERAL_ACTION_SHORTCUT_CATALOG,
  STUDIO_SHORTCUT_CATALOG,
  SUGGESTED_APP_SHORTCUTS,
  type GeneralActionShortcutId,
  type GeneralActionShortcutMap,
  type StudioShortcutId,
  type StudioShortcutMap,
  formatKeyboardEventCombo,
  loadAppShortcuts,
  loadGeneralActionShortcuts,
  loadStudioShortcuts,
  saveAppShortcuts,
  saveGeneralActionShortcuts,
  saveStudioShortcuts,
} from '../lib/workspacePrefs';
import type {
  AppShortcutMap,
  ContactMessageItem,
  CreditContributorItem,
  NavSection,
  PointRewardsConfig,
  WorkspacePermissionsConfig,
} from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { ELITE_RING_STYLE_OPTIONS, UserAvatarBadge } from './UserAvatarBadge';

export const SpectraView: React.FC = () => {
  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
          Spectra AI
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Module availability status for ASAN-Study_tool.
        </p>
      </div>

      <div className="asan-pro-card asan-card-hover rounded-xl border border-indigo-200 dark:border-indigo-800/70 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-4">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
            <Globe className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="asan-pro-badge rounded px-1.5 py-0.5 text-[9px]">PRO</span>
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Unavailable
              </span>
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Spectra AI is currently under development
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              The Spectra AI integration is temporarily unavailable while the module is under active development. Please use Specialized Calculators, Study Material Notes, Casio fx-82MS, and A4 Notebooks in the meantime.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export const MoreFeaturesView: React.FC = () => {
  const upcoming = [
    {
      title: 'Shared Classrooms & Peer Notebooks',
      tier: 'Pro',
      description:
        'Real-time collaborative A4 sections and shared revision folders across study groups.',
    },
    {
      title: 'Exam Analytics & Time-Per-Question Breakdown',
      tier: 'Pro',
      description:
        'Automated post-exam timing heatmaps derived from your Test Timer & Microsecond Stopwatch logs.',
    },
    {
      title: 'Contributor Curated Study Packs',
      tier: 'Contributor',
      description:
        'Approved contributors upload comprehensive subject notes stored in server storage & ASAN-user-content.',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
          More Features
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Additional study modules planned for upcoming releases of ASAN-Study_tool.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {upcoming.map((item) => (
          <div
            key={item.title}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-2 asan-card-hover"
          >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium text-blue-600 dark:text-blue-400">{item.tier} Roadmap</span>
              <Layers className="h-4 w-4 text-slate-400" />
            </div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              {item.title}
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {item.description}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

interface PlansViewProps {
  onNavigate?: (section: NavSection) => void;
}

const FX_COLOR_PRESETS: { label: string; primary: string; secondary: string }[] = [
  { label: 'Default Theme', primary: '', secondary: '' },
  { label: 'Aqua Pulse', primary: '#06b6d4', secondary: '#3b82f6' },
  { label: 'Royal Cobalt', primary: '#1e3a8a', secondary: '#6366f1' },
  { label: 'Emerald Neon', primary: '#10b981', secondary: '#06b6d4' },
  { label: 'Sunset Amber', primary: '#f59e0b', secondary: '#ec4899' },
  { label: 'Rose Violet', primary: '#ec4899', secondary: '#8b5cf6' },
];

export const PlansView: React.FC<PlansViewProps> = ({ onNavigate }) => {
  const {
    dbUser,
    isGuest,
    isDevAccount,
    isWorkspaceEnabled,
    isSuper,
    isApprovedContributor,
    workspaceToken,
    connectBasicDrive,
    connectWorkspace,
    effectivePlan,
    setViewPlanMode,
    signIn,
    setAccountPassword,
    switchPlanAdmin,
    updateProfile,
    refreshProfile,
    workspacePermissions,
    updateWorkspacePermissions,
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
  const canCustomizeColors =
    !isGuest && (currentPlan === 'pro' || currentPlan === 'elite' || isAdmin || isDevAccount);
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
  const [pendingPermConfirm, setPendingPermConfirm] = useState<
    | { type: 'single'; key: keyof WorkspacePermissionsConfig; title: string; desc: string }
    | { type: 'all' }
    | null
  >(null);

  // Personalize Account state (Display Name, Username, Password, Visual FX Colors, Card Animations, Profile Ring)
  const [editDisplayName, setEditDisplayName] = useState(dbUser?.displayName || '');
  const [editUsername, setEditUsername] = useState(dbUser?.username || '');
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
  }, [dbUser?.displayName, dbUser?.username, dbUser?.visualEffectColor, dbUser?.visualEffectSecondaryColor]);

  useEffect(() => {
    setShortcutMap(loadAppShortcuts(userKey));
    setGeneralActionMap(loadGeneralActionShortcuts(userKey));
    setStudioShortcutMap(loadStudioShortcuts(userKey));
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
        setStudioShortcutMap((prev) => {
          const next: StudioShortcutMap = { ...prev };
          let replacedLabel: string | null = null;
          for (const [sk, existing] of Object.entries(next) as [StudioShortcutId, string | undefined][]) {
            if (sk !== studioId && existing === combo) {
              delete next[sk];
              replacedLabel = STUDIO_SHORTCUT_CATALOG.find((c) => c.id === sk)?.label || sk;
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
    if (nextVal) {
      setPendingPermConfirm({
        type: 'single',
        key: item.key,
        title: item.title,
        desc: item.desc,
      });
      return;
    }
    setPermBusyKey(item.key);
    try {
      await updateWorkspacePermissions({ [item.key]: false });
      setPermStatusMsg(`Disabled ${item.title}.`);
    } finally {
      setPermBusyKey(null);
    }
  };

  const handleSetAllWorkspacePerms = async (enabled: boolean) => {
    setPermStatusMsg(null);
    if (enabled) {
      setPendingPermConfirm({ type: 'all' });
      return;
    }
    setPermBusyKey('all');
    try {
      await updateWorkspacePermissions({
        driveSync: false,
        docsExport: false,
        sheetsSync: false,
        meetRooms: false,
      });
      setPermStatusMsg('All Google Workspace features have been disabled.');
    } finally {
      setPermBusyKey(null);
    }
  };

  const handleConfirmWorkspacePermEnable = async () => {
    if (!pendingPermConfirm) return;
    const action = pendingPermConfirm;
    setPermBusyKey(action.type === 'all' ? 'all' : action.key);
    try {
      if (isWorkspaceEnabled && !isGuest) {
        let tok: string | null = null;
        if (action.type === 'all') {
          tok = await connectWorkspace(WORKSPACE_SCOPES);
        } else if (action.key === 'driveSync') {
          tok = await connectBasicDrive();
        } else if (action.key === 'docsExport') {
          tok = await connectWorkspace([DRIVE_FILE_SCOPE, DOCS_SCOPE]);
        } else if (action.key === 'sheetsSync') {
          tok = await connectWorkspace([DRIVE_FILE_SCOPE, SHEETS_SCOPE]);
        } else if (action.key === 'meetRooms') {
          tok = await connectWorkspace(MEET_SCOPES);
        }
        if (!tok) {
          setPermStatusMsg(
            'Google Workspace authorization was cancelled or blocked. Permission was not turned on.'
          );
          setPendingPermConfirm(null);
          return;
        }
      }

      if (action.type === 'all') {
        await updateWorkspacePermissions({
          driveSync: true,
          docsExport: true,
          sheetsSync: true,
          meetRooms: true,
        });
        setPermStatusMsg('Permission granted: all Google Workspace features are now enabled.');
      } else {
        await updateWorkspacePermissions({ [action.key]: true });
        setPermStatusMsg(`Permission granted: ${action.title} is now enabled.`);
      }
      setPendingPermConfirm(null);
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
  const thirdCardSlotUnlocked = Boolean(dbUser?.cardThirdAnimUnlocked);

  const handleToggleCardAnimation = async (animId: string) => {
    if (isGuest || !dbUser) return;
    setCardAnimNotice(null);
    setCardAnimError(null);
    const isSelected = activeCardAnimations.includes(animId as (typeof activeCardAnimations)[number]);
    const next = isSelected
      ? activeCardAnimations.filter((id) => id !== animId)
      : [...activeCardAnimations, animId];

    if (next.length > CARD_MAX_ANIMATION_LIMIT) {
      setCardAnimError(
        `Maximum of ${CARD_MAX_ANIMATION_LIMIT} card animations can be active at once. Turn off one first to swap.`
      );
      return;
    }

    if (next.length > CARD_FREE_ANIMATION_LIMIT && !thirdCardSlotUnlocked) {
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
          : `Applied ${CARD_ANIMATION_OPTIONS.find((o) => o.id === animId)?.name || animId} (${next.length}/${
              thirdCardSlotUnlocked ? CARD_MAX_ANIMATION_LIMIT : CARD_FREE_ANIMATION_LIMIT
            } active).`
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
    const next = activeCardAnimations.includes(
      pendingThirdAnimId as (typeof activeCardAnimations)[number]
    )
      ? activeCardAnimations
      : [...activeCardAnimations, pendingThirdAnimId].slice(0, CARD_MAX_ANIMATION_LIMIT);

    setCardAnimSaving(true);
    try {
      await updateProfile({
        cardAnimations: next,
        unlockThirdCardAnimation: true,
      });
      setPendingThirdAnimId(null);
      setCardAnimNotice(
        `Unlocked 3rd card animation slot (${CARD_THIRD_ANIMATION_COST} pts) and applied ${next.length}/3 card animations!`
      );
    } catch (err) {
      setCardAnimError(err instanceof Error ? err.message : 'Failed to unlock 3rd card animation.');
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
    const cleanUser = editUsername.trim().toLowerCase().replace(/^@/, '');
    if (!cleanName) {
      setProfileError('Display name cannot be empty.');
      return;
    }
    if (!cleanUser || cleanUser.length < 3) {
      setProfileError('Username must be at least 3 characters (letters, numbers, _, ., -).');
      return;
    }
    setProfileSaving(true);
    try {
      await updateProfile({ displayName: cleanName, username: cleanUser });
      setProfileNotice('Account name and @username updated successfully.');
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
      setFxColorStatus(primary ? 'Custom visual effect colors applied.' : 'Restored theme default effect colors.');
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

  const todayUtcDate = new Date().toISOString().slice(0, 10);
  const dailyRewardCreditedToday = !isGuest && dbUser?.lastDailyLoginDate === todayUtcDate;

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

      {/* Personalize Account Section (Identity, Password, Pro/Elite Visual FX Colors, Optional Elite Profile Ring) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-6 asan-card-hover">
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

            {/* Visual Effect Color Customizer (Pro, Elite, Admin & Super) */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <Palette className="h-4 w-4 text-indigo-600 dark:text-cyan-400" />
                    <span>Visual Effect Colors</span>
                    <span className="asan-pro-badge rounded px-1.5 py-0.5 text-[9px]">PRO</span>
                    <span className="asan-elite-badge rounded px-1.5 py-0.5 text-[9px]">ELITE</span>
                    {isAdmin && (
                      <span className="rounded bg-amber-100 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 px-1.5 py-0.5 text-[9px] font-bold text-amber-800 dark:text-amber-300">
                        ADMIN/SUPER
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {canCustomizeColors
                      ? 'Customize primary and secondary glow colors applied to your card animations, badges, and profile ring.'
                      : 'Upgrade to Pro or Elite to customize the primary and secondary colors of your visual effects.'}
                  </p>
                </div>
                {canCustomizeColors && (fxPrimaryColor || fxSecondaryColor) && (
                  <button
                    type="button"
                    disabled={fxBusy}
                    onClick={() => void handleSaveFxColors('', '')}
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
                      onClick={() => void handleSaveFxColors(preset.primary, preset.secondary)}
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
                  Apply Custom Colors
                </button>
                {fxColorStatus && (
                  <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    {fxColorStatus}
                  </span>
                )}
              </div>
            </div>

            {/* Card Animation Options (Glow & Shine Separate · Max 2 Free · 3rd for 20 pts) */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <Layers className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
                    <span>Card Animation Options</span>
                    <span className="rounded bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-1.5 py-0.5 text-[9px] font-bold text-blue-700 dark:text-blue-300">
                      {activeCardAnimations.length}/{thirdCardSlotUnlocked ? CARD_MAX_ANIMATION_LIMIT : CARD_FREE_ANIMATION_LIMIT} ACTIVE
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[9px] font-bold border ${
                        thirdCardSlotUnlocked
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {thirdCardSlotUnlocked ? '3rd Slot Unlocked' : `2 Free · 3rd = ${CARD_THIRD_ANIMATION_COST} Pts`}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Glow and Shine are separate card animations. Apply up to <strong>2 animations freely</strong>, or pay <strong>{CARD_THIRD_ANIMATION_COST} points</strong> to unlock a <strong>3rd simultaneous animation</strong>.
                  </p>
                </div>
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
                        setCardAnimNotice('Turned off all card animations.');
                      } finally {
                        setCardAnimSaving(false);
                      }
                    }}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Clear All
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {CARD_ANIMATION_OPTIONS.map((opt) => {
                  const selected = activeCardAnimations.includes(opt.id);
                  const willRequirePayment =
                    !selected &&
                    !thirdCardSlotUnlocked &&
                    activeCardAnimations.length >= CARD_FREE_ANIMATION_LIMIT;
                  const atMaxCap =
                    !selected && activeCardAnimations.length >= CARD_MAX_ANIMATION_LIMIT;

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={cardAnimSaving || atMaxCap}
                      onClick={() => void handleToggleCardAnimation(opt.id)}
                      className={`asan-card-fx-${opt.id} rounded-xl border p-3 text-left transition-all disabled:opacity-55 ${
                        selected
                          ? 'border-blue-700 dark:border-cyan-400 bg-blue-50/80 dark:bg-cyan-950/40 shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-400 dark:hover:border-cyan-500/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {opt.name}
                        </span>
                        {selected ? (
                          <span className="inline-flex items-center gap-0.5 rounded bg-blue-600 dark:bg-cyan-500 px-1.5 py-0.5 text-[9px] font-bold text-white dark:text-slate-950">
                            <Check className="h-2.5 w-2.5" /> ON
                          </span>
                        ) : willRequirePayment ? (
                          <span className="rounded bg-amber-100 dark:bg-amber-950/80 border border-amber-300 dark:border-amber-700 px-1.5 py-0.5 text-[9px] font-bold text-amber-800 dark:text-amber-300">
                            +{CARD_THIRD_ANIMATION_COST} Pts
                          </span>
                        ) : (
                          <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500 dark:text-slate-400">
                            Free
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[10px] font-medium text-blue-700 dark:text-cyan-400">
                        {opt.tagline}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              {pendingThirdAnimId && !thirdCardSlotUnlocked && (
                <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/90 dark:bg-amber-950/50 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-xs font-bold text-amber-950 dark:text-amber-200">
                      Unlock 3rd Simultaneous Card Animation ({CARD_THIRD_ANIMATION_COST} Pts)
                    </div>
                    <p className="text-[11px] text-amber-800 dark:text-amber-300">
                      You already have 2 free animations active. Pay <strong>{CARD_THIRD_ANIMATION_COST} points</strong> once to unlock the 3rd animation slot and add{' '}
                      <strong>
                        {CARD_ANIMATION_OPTIONS.find((o) => o.id === pendingThirdAnimId)?.name}
                      </strong>
                      . Balance: <strong>{dbUser.infinitePoints ? '∞' : dbUser.points} pts</strong>.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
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
                        (!dbUser.infinitePoints && dbUser.points < CARD_THIRD_ANIMATION_COST)
                      }
                      onClick={() => void handleUnlockAndApplyThirdAnim()}
                      className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                    >
                      {cardAnimSaving
                        ? 'Unlocking...'
                        : `Pay ${CARD_THIRD_ANIMATION_COST} Pts & Apply 3rd`}
                    </button>
                  </div>
                </div>
              )}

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

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {ELITE_RING_STYLE_OPTIONS.map((opt) => {
                  const selected = (dbUser.eliteRingStyle || 'default') === opt.id;
                  const previewRole =
                    dbUser.role === 'super' || dbUser.role === 'admin' ? dbUser.role : 'user';
                  const previewPlan =
                    previewRole === 'admin' || previewRole === 'super' ? dbUser.plan : 'elite';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!canCustomizeEliteRing || ringSaving}
                      onClick={() => void handleSelectRingStyle(opt.id)}
                      className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all disabled:opacity-55 ${
                        selected
                          ? 'border-blue-700 dark:border-cyan-400 bg-blue-50/80 dark:bg-cyan-950/40 shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-400 dark:hover:border-cyan-500/60'
                      }`}
                    >
                      <UserAvatarBadge
                        name={dbUser.displayName}
                        photoUrl={dbUser.photoUrl}
                        plan={previewPlan}
                        role={previewRole}
                        contributorApproved={dbUser.contributorApproved}
                        visualEffects
                        ringStyle={opt.id}
                        effectColor={fxPrimaryColor || dbUser.visualEffectColor}
                        effectSecondaryColor={fxSecondaryColor || dbUser.visualEffectSecondaryColor}
                        size="lg"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {opt.name}
                          </span>
                          {selected && <Check className="h-3.5 w-3.5 text-blue-700 dark:text-cyan-400 shrink-0" />}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                          {opt.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Membership Plan Comparison (Basic, Pro, Elite — Free Tier Excluded) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 asan-shine-zone">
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

      {/* Google Workspace Function Permissions */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4 asan-card-hover">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Google Workspace Function Permissions
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Enable or disable individual Google Workspace actions across Notes, Tasks, Calendar, Study Materials, and Contact.
              {!isWorkspaceEnabled && (
                <span className="text-amber-700 dark:text-amber-400 font-medium">
                  {' '}
                  (Active only when signed in with Google; preferences are saved to your account/browser.)
                </span>
              )}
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
                title: 'Google Drive Folder & File Sync',
                desc: 'Upload PDFs, backup .txt tasks/notes, and mirror files into ASAN-user-content.',
              },
              {
                key: 'docsExport',
                title: 'Google Docs Export',
                desc: 'Export A4 study notes and summaries as Google Docs inside ASAN-user-content.',
              },
              {
                key: 'sheetsSync',
                title: 'Google Sheets Sync (Schedule / Master / Tasks)',
                desc: 'Push or pull Calendar schedules, Tasks tables, and master -> test_dates sheets.',
              },
              {
                key: 'meetRooms',
                title: 'Google Meet Study Rooms',
                desc: 'Create instant Google Meet study links from Workspace or Calendar events.',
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

      {/* Keyboard Shortcuts Section (Divided into General & App-Specific Shortcuts) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5 asan-card-hover">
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
                    setShortcutNotice('Restored default 3D Motion Visualizer camera and studio shortcuts.');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore 3D Defaults
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStudioShortcutMap({});
                    saveStudioShortcuts(userKey, {});
                    setRecordingTarget(null);
                    setShortcutNotice('Cleared all 3D Motion Visualizer shortcuts.');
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

      {/* Extra Responsibilities: Contributor & Hand-Selected Admin */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2 asan-card-hover">
          <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            Extra Role · Study Material Contributors
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Contributors upload large Study Material Notes into the server storage pool (3 GB+ usable, mirrored to <code className="font-mono">ASAN-user-content</code>). Approved contributors receive <strong>+{rewards.contributorWeekly} points every week (starting Sunday)</strong> as long as Admins are satisfied with their work.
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

      <ConfirmDialog
        open={pendingPermConfirm !== null}
        title={
          pendingPermConfirm?.type === 'all'
            ? 'Allow All Google Workspace Features?'
            : `Allow ${pendingPermConfirm?.title || 'Google Workspace Feature'}?`
        }
        description={
          pendingPermConfirm?.type === 'all'
            ? 'Grant permission for ASAN-Study_tool to use Google Drive (ASAN-user-content folder), Google Docs export, Google Sheets sync, and Google Meet rooms on your Google account. You can revoke any toggle anytime here.'
            : `${pendingPermConfirm?.desc || ''} Do you grant permission for ASAN-Study_tool to enable this Google Workspace feature on your account?`
        }
        confirmLabel={
          isWorkspaceEnabled && !workspaceToken && !isGuest
            ? 'Allow & Connect Google'
            : 'Allow & Enable'
        }
        busy={permBusyKey !== null}
        onConfirm={() => void handleConfirmWorkspacePermEnable()}
        onCancel={() => setPendingPermConfirm(null)}
      />
    </div>
  );
};

export const AboutCreatorsView: React.FC = () => {
  const [contributors, setContributors] = useState<CreditContributorItem[]>([]);
  const [loadingCredits, setLoadingCredits] = useState(true);
  const [olderVersionsOpen, setOlderVersionsOpen] = useState(false);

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
          About the Creators &amp; Credits
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Built for students preparing for competitive and board examinations.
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
              Spectra AI Module
            </div>
            <p className="leading-relaxed">
              Currently <strong>under development</strong> and temporarily unavailable in this release.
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

        <div className="grid grid-cols-1 gap-4 border-t border-slate-100 dark:border-slate-800 pt-5 sm:grid-cols-2 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <div>
              <div className="font-semibold text-slate-900 dark:text-slate-100">Privacy &amp; Opt-In Drive</div>
              <p className="mt-0.5">
                Drive permissions are never requested on sign-in. Basic &amp; Pro users opt in only when saving inside their dedicated <code className="font-mono">ASAN-user-content</code> folder.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Layers className="mt-0.5 h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <div>
              <div className="font-semibold text-slate-900 dark:text-slate-100">Print-First A4 Standards</div>
              <p className="mt-0.5">
                Built around standard ISO 210 × 297 mm A4 geometry for immediate physical printing and digital sharing.
              </p>
            </div>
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
              Approved contributors (including serving Admins &amp; Super) maintaining the ASAN-Study_tool Study Material repository.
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
                  {(c.role === 'admin' || c.role === 'super') && (
                    <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                      {c.role === 'super' ? 'Super · Contributor' : 'Admin · Contributor'}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* About Site & Release Tag v1.10 */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 asan-card-hover asan-elite-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              About Site · Version <span className="font-mono text-blue-700 dark:text-blue-400">v1.10</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Current production release highlights for ASAN-Study_tool.
            </p>
          </div>
          <span className="font-mono text-xs font-bold text-blue-700 dark:text-cyan-400 px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800">
            Release v1.10
          </span>
        </div>

        <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed list-disc pl-5">
          <li>
            <strong>Camera-Mounted Reference Frames:</strong> Select translational, rotational, non-inertial gravity, curvilinear, or custom code-block reference frames to drive the 3D camera&apos;s motion and view orientation without distorting objects or altering their true motion paths.
          </li>
          <li>
            <strong>Resizable Panels, Restart &amp; Collapsible Launcher:</strong> Non-destructive 3D viewer Restart from <span className="font-mono">t = 0.00s</span>, collapsible Examples &amp; Saved Models launcher, drag-resizable and collapsible navigation sidebar &amp; 3D studio side pane, and refined smooth scroll views across tabs.
          </li>
          <li>
            <strong>Per-Object Code Blocks &amp; Isolated 2D Slice Zoom:</strong> Separate object-scoped code blocks with Java-style math/loops/conditionals/arrays, <span className="font-mono">x(t), y(t), z(t)</span> kinematics graphing with default <span className="font-mono">time (t)</span> variable, <span className="font-mono">Solidify Ground</span>, and isolated 2D Slice canvas pinch/wheel zoom.
          </li>
          <li>
            <strong>Unified Physics &amp; Chemistry Lab Code Blocks:</strong> Matching 3D Studio block workspaces across both labs with pouring beaker/test tube animations, divide-into-n-parts tools, millisecond delays, XML session/local autosave, Undo/Redo, and model templates.
          </li>
        </ul>
      </div>

      {/* Previous Releases Accordion (v1.9, v1.8, v1.7 & v1.6) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 asan-card-hover">
        <button
          type="button"
          onClick={() => setOlderVersionsOpen((v) => !v)}
          aria-expanded={olderVersionsOpen}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Previous Releases · <span className="font-mono text-blue-700 dark:text-blue-400">v1.9, v1.8, v1.7 &amp; v1.6</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click to {olderVersionsOpen ? 'collapse' : 'expand'} update headings from earlier releases v1.9, v1.8, v1.7 and v1.6.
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
          <div className="mt-4 border-t border-slate-100 dark:border-slate-800 pt-3.5 space-y-4 text-xs text-slate-700 dark:text-slate-300">
            <div>
              <div className="font-mono font-bold text-slate-900 dark:text-slate-100 mb-1.5">
                Release v1.9
              </div>
              <ul className="space-y-1.5 font-medium list-disc pl-5">
                <li>Virtual Chemistry Lab &amp; Qualitative Analysis Workbench with 10-slot test tube rack, salts, indicators, and Bunsen burner</li>
                <li>Virtual Physics Lab visual instruments suite (Simple Pendulum, Vernier Callipers, Screw Gauge, Spherometer, Hooke&apos;s Law, Stokes&apos; Law, Resonance Tube)</li>
                <li>3D Motion Visualizer with editable 2D slice plane, coordinate transformations, and animated vector arrows</li>
                <li>Elite styling glow cards and expanded visual theme accents</li>
              </ul>
            </div>
            <div>
              <div className="font-mono font-bold text-slate-900 dark:text-slate-100 mb-1.5">
                Release v1.8
              </div>
              <ul className="space-y-1.5 font-medium list-disc pl-5">
                <li>Real-Time Study Forum &amp; Upgraded Tool Mail with Summernote editor and competitive question fields</li>
                <li>Multi-Format Study Material Repository (Photos, Videos, Text, PDFs, Office docs, Audio)</li>
                <li>Case-Based &amp; Auto-Detect Formula Calculator + Specialized Calculators Lite</li>
                <li>Elite Membership Tier with animated Navy/Aqua visual effects and 50% discount</li>
                <li>Customizable Dashboard Widgets for forum, materials, and admin consoles</li>
              </ul>
            </div>
            <div>
              <div className="font-mono font-bold text-slate-900 dark:text-slate-100 mb-1.5">
                Release v1.7
              </div>
              <ul className="space-y-1.5 font-medium list-disc pl-5">
                <li>Specialized STEM Calculators Suite (Pro &amp; Admin): Calculus, Coordinate Geometry, Algebra, Vector &amp; 3D, Trigonometry</li>
                <li>Exam Countdown Timers &amp; Dashboard Pinning</li>
                <li>Customizable Dashboard Widgets &amp; Full Dark Theme Mode</li>
                <li>Multi-Date &amp; Recurring Calendar Scheduler</li>
                <li>Admin Contributor Credits, Tool Scrolling Polish &amp; Spectra AI Status</li>
              </ul>
            </div>
            <div>
              <div className="font-mono font-bold text-slate-900 dark:text-slate-100 mb-1.5">
                Release v1.6
              </div>
              <ul className="space-y-1.5 font-medium list-disc pl-5">
                <li>Casio fx-82MS Scientific Calculator Simulator</li>
                <li>Admin Point Verification &amp; Super Action Point Control</li>
                <li>PDF Studio Whole-PDF Import, Camera Scan &amp; Auto-Renumbering</li>
                <li>Custom Sidebar App Pinning &amp; Workspace Function Permissions</li>
                <li>Study Material 70% Owner Royalty &amp; Mobile/Tablet Layout Fixes</li>
              </ul>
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
    connectBasicDrive,
    updateProfile,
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
      const tok = await connectBasicDrive();
      if (!tok) return;
      const folder = await ensureAppDriveFolder(dbUser?.driveFolderId);
      if (folder.id !== dbUser?.driveFolderId) {
        await updateProfile({ driveFolderId: folder.id });
      }
      const saved = await saveJsonToDriveFolder(
        `asan_contact_inquiries_${new Date().toISOString().slice(0, 10)}.json`,
        history,
        folder.id
      );
      setBackupMsg(
        `Backed up ${history.length} inquiry record(s) into Drive folder "ASAN-user-content" (${saved.name}).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Drive backup failed');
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
            Inquiries are stored directly in the ASAN-Study_tool server database and reviewed in-app—no external email required.
          </p>
        </div>

        {history.length > 0 && isWorkspaceEnabled && workspacePermissions.driveSync && (
          <button
            type="button"
            onClick={handleBackupContactDrive}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <CloudUpload className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            Backup Inquiries to Drive Folder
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
