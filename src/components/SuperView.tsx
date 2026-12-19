import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownUp,
  Ban,
  Bell,
  CloudUpload,
  Coins,
  Crown,
  Download,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Sliders,
  Ticket,
  ToggleLeft,
  ToggleRight,
  Trash2,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  apiFetch,
  ensureNestedDrivePath,
  ensureNamedDriveFolder,
  fetchContributorFileEncryptedBlob,
  fetchStudyMaterialEncryptedBlob,
  fetchWorkspaceVaultEncryptedBlob,
  reconcileAndDeduplicateDriveFolderTree,
  reconcileDriveUidFolderAcrossTiers,
  upsertEncryptedDriveFile,
} from '../lib/api';
import {
  ALL_MASTER_FOLDER_BRANCHES,
  getMasterContributorResourceSegments,
  getMasterRepositoryMaterialSegments,
  MASTER_DRIVE_ROOT_NAME,
  MASTER_DRIVE_TREE,
} from '../lib/masterFolderLayout';
import {
  CARD_ANIMATION_OPTIONS,
  formatCouponConditionLabel,
  INFINITE_POINTS_SENTINEL,
  parseCardAnimations,
  type CouponConditionType,
  type CouponScope,
} from '../lib/pricing';
import type {
  ContributorFileItem,
  ContributorFolderItem,
  CouponItem,
  LicenseKeyItem,
  PointRewardsConfig,
  StudyMaterialItem,
  SuperUserPointRow,
  SuperUsersPointsResponse,
} from '../types';
import { GA4AnalyticsPanel } from './GA4AnalyticsPanel';
import { PointsVerificationPanel } from './PointsVerificationPanel';
import { getRingStyleLabel, UserAvatarBadge } from './UserAvatarBadge';

function safeHex(val?: string | null): string {
  return val && /^#[0-9a-fA-F]{6}$/.test(val.trim()) ? val.trim() : '';
}

function base64ToBlob(base64: string, mimeType = 'application/octet-stream'): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

type UserFilter = 'all' | 'elite' | 'pro' | 'basic' | 'contributors' | 'admins' | 'google' | 'password';
type UserSort = 'points_desc' | 'points_asc' | 'newest' | 'name_asc';

function formatPts(pts: number, infinite?: boolean): string {
  if (infinite || pts >= INFINITE_POINTS_SENTINEL) return '∞ pts';
  return `${pts.toLocaleString()} pts`;
}

const COUPON_SCOPE_OPTIONS: { value: CouponScope; label: string }[] = [
  { value: 'all', label: 'All Purchases (Plans, Apps, Repository & Customization)' },
  { value: 'all_plans', label: 'Pro & Elite Plans' },
  { value: 'pro_plan', label: 'Pro Plan Only' },
  { value: 'elite_plan', label: 'Elite Plan Only' },
  { value: 'apps_metered', label: 'Metered Apps & Tool Subscriptions' },
  { value: 'all_repository', label: 'All Repository Items (Rent & Buy)' },
  { value: 'repository_rent', label: 'Repository Hourly Rentals Only' },
  { value: 'repository_buy', label: 'Repository Permanent Buys Only' },
  { value: 'all_customization', label: 'All Customization (Card Animations & Loading FX)' },
  { value: 'card_animations', label: 'Card Animations Only (e.g. BOGO)' },
  { value: 'loading_effects', label: 'Loading Effects & Theme Colors Only' },
];

export const SuperView: React.FC = () => {
  const {
    dbUser,
    isSuper,
    isRealSuper,
    isWorkspaceEnabled,
    workspaceToken,
    connectBasicDrive,
    error: authError,
    clearError,
    refreshProfile,
  } = useAuth();

  const [ledger, setLedger] = useState<SuperUsersPointsResponse | null>(null);
  const [licenseKeys, setLicenseKeys] = useState<LicenseKeyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // User Directory filter/sort
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState<UserFilter>('all');
  const [sortBy, setSortBy] = useState<UserSort>('points_desc');
  const [txFilter, setTxFilter] = useState('');

  // Super Controls State
  const [pointsUserId, setPointsUserId] = useState('');
  const [pointsOp, setPointsOp] = useState<'add' | 'deduct'>('add');
  const [pointsAmount, setPointsAmount] = useState('100');
  const [pointsReason, setPointsReason] = useState('');

  const [actionUserId, setActionUserId] = useState('');
  const [superAction, setSuperAction] = useState<
    'terminate_pro' | 'grant_pro' | 'cancel_contributor' | 'revoke_admin'
  >('terminate_pro');
  const [superActionReason, setSuperActionReason] = useState('');

  const [weeklyStipendInput, setWeeklyStipendInput] = useState('120');
  const [pointRewards, setPointRewards] = useState<PointRewardsConfig>({
    noteCreate: 0,
    calendarStudyEvent: 5,
    questionPaperUpload: 75,
    studyMaterialUpload: 0,
    examTimer30Min: 10,
    contributorWeekly: 120,
    forumSatisfactoryAnswer: 25,
  });
  const [savingRewards, setSavingRewards] = useState(false);
  const [syncingMaster, setSyncingMaster] = useState(false);
  const [cleaningDuplicates, setCleaningDuplicates] = useState(false);
  const [probingConnections, setProbingConnections] = useState(false);
  const [connProbe, setConnProbe] = useState<{
    health?: {
      status?: string;
      database?: { configured?: boolean; connected?: boolean; mode?: string };
      auth?: { sessionSecretConfigured?: boolean };
      analytics?: { ga4MeasurementConfigured?: boolean; ga4ReportingConfigured?: boolean };
    };
    masterDrive?: {
      ownerEmail?: string;
      folderId?: string;
      folderIdConfigured?: boolean;
      serviceAccountConfigured?: boolean;
      serviceAccountEmail?: string;
      autoServerMirrorReady?: boolean;
      liveDriveReachable?: boolean;
      canWriteToMasterFolder?: boolean;
      resolvedFolderName?: string;
      duplicateFoldersDetected?: number;
      liveProbeMessage?: string;
    };
  } | null>(null);

  // Super-Only Promotional Coupons State
  const [coupons, setCoupons] = useState<CouponItem[]>([]);
  const [couponCode, setCouponCode] = useState('');
  const [couponDesc, setCouponDesc] = useState('');
  const [couponScope, setCouponScope] = useState<CouponScope>('all');
  const [couponType, setCouponType] = useState<'percent' | 'flat'>('percent');
  const [couponValue, setCouponValue] = useState('20');
  const [couponMaxUses, setCouponMaxUses] = useState('50');
  const [couponExpiresAt, setCouponExpiresAt] = useState(() => {
    const d = new Date(Date.now() + 72 * 3600 * 1000);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [couponConditionType, setCouponConditionType] = useState<CouponConditionType>('none');
  const [couponConditionValue, setCouponConditionValue] = useState('0');
  const [couponConditionNote, setCouponConditionNote] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [notifyOnCreate, setNotifyOnCreate] = useState(false);

  // Super Coupon Notification Broadcaster State
  const [notifyCouponId, setNotifyCouponId] = useState('');
  const [notifyAudience, setNotifyAudience] = useState<
    'all' | 'basic' | 'pro' | 'elite' | 'contributors' | 'specific'
  >('all');
  const [notifyTargetRecipient, setNotifyTargetRecipient] = useState('');
  const [notifyTitle, setNotifyTitle] = useState('');
  const [notifyCustomMessage, setNotifyCustomMessage] = useState('');
  const [notifyViaBell, setNotifyViaBell] = useState(true);
  const [notifyViaMail, setNotifyViaMail] = useState(true);
  const [notifyingCoupon, setNotifyingCoupon] = useState(false);

  const runLiveConnectionProbe = useCallback(async () => {
    setProbingConnections(true);
    try {
      const [health, masterDrive] = await Promise.all([
        apiFetch<NonNullable<typeof connProbe>['health']>('/api/health').catch(() => undefined),
        apiFetch<NonNullable<typeof connProbe>['masterDrive']>(
          '/api/admin/master-drive/status?probe=1'
        ).catch(() => undefined),
      ]);
      setConnProbe({ health, masterDrive });
    } finally {
      setProbingConnections(false);
    }
  }, []);

  const loadSuperData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [superRes, adminRes, rewardsRes, couponsRes] = await Promise.all([
        apiFetch<SuperUsersPointsResponse>('/api/super/users-points'),
        apiFetch<{ licenseKeys?: LicenseKeyItem[] }>('/api/admin/overview').catch(() => ({
          licenseKeys: [],
        })),
        apiFetch<PointRewardsConfig | { rewards?: PointRewardsConfig }>('/api/point-rewards').catch(() => ({
          rewards: undefined,
        })),
        apiFetch<CouponItem[]>('/api/super/coupons').catch(() => []),
      ]);
      setLedger(superRes);
      setLicenseKeys(adminRes.licenseKeys || []);
      const couponList = Array.isArray(couponsRes) ? couponsRes : [];
      setCoupons(couponList);
      setNotifyCouponId((prev) => {
        if (prev && couponList.some((c) => String(c.id) === prev)) return prev;
        return couponList[0] ? String(couponList[0].id) : '';
      });
      setWeeklyStipendInput(String(superRes.summary.contributorWeeklyPoints));
      const resolvedRewards =
        (rewardsRes as { rewards?: PointRewardsConfig })?.rewards ||
        (typeof (rewardsRes as PointRewardsConfig)?.questionPaperUpload === 'number'
          ? (rewardsRes as PointRewardsConfig)
          : undefined);
      if (resolvedRewards) {
        setPointRewards({
          ...resolvedRewards,
          forumSatisfactoryAnswer: resolvedRewards.forumSatisfactoryAnswer ?? 25,
        });
        setWeeklyStipendInput(String(resolvedRewards.contributorWeekly));
      }
      if (superRes.users.length > 0) {
        setPointsUserId((prev) => prev || String(superRes.users[0].id));
        setActionUserId((prev) => prev || String(superRes.users[0].id));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load Super Console');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isSuper) {
      void loadSuperData();
      void runLiveConnectionProbe();
    }
  }, [isSuper, loadSuperData, runLiveConnectionProbe]);

  const filteredUsers = useMemo<SuperUserPointRow[]>(() => {
    if (!ledger) return [];
    const q = searchTerm.trim().toLowerCase();
    const list = ledger.users.filter((u) => {
      if (filterMode === 'elite' && u.plan !== 'elite') return false;
      if (filterMode === 'pro' && u.plan !== 'pro') return false;
      if (filterMode === 'basic' && (u.plan === 'pro' || u.plan === 'elite')) return false;
      if (filterMode === 'contributors' && !u.contributorApproved) return false;
      if (filterMode === 'admins' && u.role !== 'admin' && u.role !== 'super') return false;
      if (filterMode === 'google' && (u.authMode || 'google') !== 'google') return false;
      if (filterMode === 'password' && u.authMode !== 'password') return false;

      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.shortUid || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'points_desc') return (b.points || 0) - (a.points || 0);
      if (sortBy === 'points_asc') return (a.points || 0) - (b.points || 0);
      if (sortBy === 'name_asc') return a.displayName.localeCompare(b.displayName);
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });
  }, [ledger, searchTerm, filterMode, sortBy]);

  const filteredTransactions = useMemo(() => {
    if (!ledger) return [];
    const q = txFilter.trim().toLowerCase();
    if (!q) return ledger.recentTransactions;
    return ledger.recentTransactions.filter(
      (tx) =>
        tx.username.toLowerCase().includes(q) ||
        tx.userEmail.toLowerCase().includes(q) ||
        tx.shortUid.toLowerCase().includes(q) ||
        tx.reason.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q)
    );
  }, [ledger, txFilter]);

  if (!isSuper) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <div className="asan-card-hover rounded-xl border border-violet-200 dark:border-violet-800/70 bg-white dark:bg-slate-900 p-8 text-center space-y-2">
          <Crown className="mx-auto h-6 w-6 text-violet-600 dark:text-violet-400" />
          <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Super Developer Mode Restricted
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            This console is restricted exclusively to the workspace owner (invcorporation7@gmail.com).
          </p>
        </div>
      </div>
    );
  }

  const handleAdjustPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pointsUserId || !pointsReason.trim()) return;
    const rawAmt = Math.abs(Math.round(Number(pointsAmount) || 0));
    if (rawAmt <= 0) {
      setErrorMsg('Enter a point amount greater than 0.');
      return;
    }
    const signedAmount = pointsOp === 'deduct' ? -rawAmt : rawAmt;
    setBusy(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ user: SuperUserPointRow }>('/api/super/adjust-points', {
        method: 'POST',
        body: JSON.stringify({
          targetUserId: Number(pointsUserId),
          amount: signedAmount,
          reason: pointsReason.trim(),
        }),
      });
      setPointsReason('');
      setStatusMsg(
        `Updated @${res.user.username} to ${formatPts(res.user.points, res.user.infinitePoints)} (${
          signedAmount > 0 ? `+${signedAmount}` : signedAmount
        } pts) and delivered Tool Mail notice.`
      );
      await loadSuperData();
      await refreshProfile();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to adjust points');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    setCouponBusy(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const expiresIso = couponExpiresAt ? new Date(couponExpiresAt).toISOString() : '';
      const condVal = Math.max(0, Math.round(Number(couponConditionValue) || 0));
      const created = await apiFetch<CouponItem>('/api/super/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: couponCode.trim().toUpperCase(),
          description: couponDesc.trim(),
          scope: couponScope,
          discountType: couponType,
          discountValue: Math.max(1, Math.round(Number(couponValue) || 10)),
          maxUses: Math.max(0, Math.round(Number(couponMaxUses) || 0)),
          expiresAt: expiresIso,
          conditionType: couponConditionType,
          conditionValue: couponConditionType === 'none' || couponConditionType === 'bogo' ? 0 : condVal,
          conditionNote: couponConditionNote.trim(),
          isBroadcasted: notifyOnCreate,
        }),
      });
      setCouponCode('');
      setCouponDesc('');
      setCouponConditionType('none');
      setCouponConditionValue('0');
      setCouponConditionNote('');
      setNotifyCouponId(String(created.id));
      if (notifyOnCreate) {
        await apiFetch(`/api/super/coupons/${created.id}/notify`, {
          method: 'POST',
          body: JSON.stringify({
            audience: 'all',
            deliverNotification: true,
            deliverMail: true,
          }),
        });
        setStatusMsg(
          `Created & broadcasted promotional coupon ${created.code} (${created.scope.replace(/_/g, ' ')}) to all users.`
        );
      } else {
        setStatusMsg(
          `Created promotional coupon ${created.code} (${created.scope.replace(/_/g, ' ')}). Use Notify below to broadcast suggestions to buyers.`
        );
      }
      await loadSuperData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create coupon');
    } finally {
      setCouponBusy(false);
    }
  };

  const handleSelectCouponForNotify = (c: CouponItem) => {
    setNotifyCouponId(String(c.id));
    const discountLabel =
      c.discountType === 'percent' ? `${c.discountValue}% OFF` : `${c.discountValue} pts OFF`;
    setNotifyTitle(`Promo Coupon ${c.code} · ${discountLabel}`);
    document.getElementById('super-coupon-notify-form')?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  };

  const handleNotifyUsersAboutCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifyCouponId) {
      setErrorMsg('Select a coupon to announce.');
      return;
    }
    if (!notifyViaBell && !notifyViaMail) {
      setErrorMsg('Select at least one delivery channel (Notification Bell or Tool Mail).');
      return;
    }
    setNotifyingCoupon(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{
        ok: boolean;
        couponCode: string;
        audience: string;
        recipientCount: number;
        isBroadcast: boolean;
        deliverNotification: boolean;
        deliverMail: boolean;
      }>(`/api/super/coupons/${notifyCouponId}/notify`, {
        method: 'POST',
        body: JSON.stringify({
          audience: notifyAudience,
          targetRecipient: notifyAudience === 'specific' ? notifyTargetRecipient.trim() : '',
          title: notifyTitle.trim(),
          customMessage: notifyCustomMessage.trim(),
          deliverNotification: notifyViaBell,
          deliverMail: notifyViaMail,
        }),
      });
      const channels = [
        res.deliverNotification ? 'Notification Bell' : '',
        res.deliverMail ? 'Tool Mail' : '',
      ]
        .filter(Boolean)
        .join(' & ');
      setStatusMsg(
        res.isBroadcast
          ? `Broadcasted coupon ${res.couponCode} suggestion to all users (${res.recipientCount} accounts) via ${channels}.`
          : `Sent coupon ${res.couponCode} alert to ${res.recipientCount} user(s) via ${channels}.`
      );
      setNotifyCustomMessage('');
      setNotifyTargetRecipient('');
      await loadSuperData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send coupon notifications');
    } finally {
      setNotifyingCoupon(false);
    }
  };

  const handleToggleCoupon = async (c: CouponItem) => {
    setCouponBusy(true);
    setErrorMsg(null);
    try {
      await apiFetch(`/api/super/coupons/${c.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !c.active }),
      });
      await loadSuperData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to toggle coupon');
    } finally {
      setCouponBusy(false);
    }
  };

  const handleDeleteCoupon = async (c: CouponItem) => {
    setCouponBusy(true);
    setErrorMsg(null);
    try {
      await apiFetch(`/api/super/coupons/${c.id}`, { method: 'DELETE' });
      setStatusMsg(`Deleted coupon ${c.code}.`);
      await loadSuperData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete coupon');
    } finally {
      setCouponBusy(false);
    }
  };

  const handleSuperAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionUserId) return;
    setBusy(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/super/terminate-plan', {
        method: 'POST',
        body: JSON.stringify({
          targetUserId: Number(actionUserId),
          action: superAction,
          reason: superActionReason.trim(),
        }),
      });
      setSuperActionReason('');
      setStatusMsg(res.message || 'Super action completed.');
      await loadSuperData();
      await refreshProfile();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to execute Super action');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelLicenseKey = async (k: LicenseKeyItem) => {
    setBusy(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/super/terminate-plan', {
        method: 'POST',
        body: JSON.stringify({
          action: 'cancel_key',
          keyId: k.id,
          reason: 'Cancelled by Super Developer Mode',
        }),
      });
      setStatusMsg(res.message || `Cancelled key ${k.keyCode}`);
      await loadSuperData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to cancel license key');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateWeeklyStipend = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ contributorWeeklyPoints: number }>(
        '/api/super/contributor-weekly-points',
        {
          method: 'POST',
          body: JSON.stringify({ points: Number(weeklyStipendInput) }),
        }
      );
      setStatusMsg(`Contributor weekly income updated to ${res.contributorWeeklyPoints} pts/week.`);
      await loadSuperData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update weekly stipend');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePointRewards = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRewards(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ rewards: PointRewardsConfig }>('/api/super/point-rewards', {
        method: 'POST',
        body: JSON.stringify(pointRewards),
      });
      if (res.rewards) {
        setPointRewards(res.rewards);
        setWeeklyStipendInput(String(res.rewards.contributorWeekly));
      }
      setStatusMsg('Updated action point rewards across all study activities.');
      await loadSuperData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update action point rewards');
    } finally {
      setSavingRewards(false);
    }
  };

  const handleCleanDuplicateFolders = async () => {
    if (!isRealSuper) return;
    setCleaningDuplicates(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const serverRes = await apiFetch<{
        ok: boolean;
        mergedGroups?: number;
        movedItems?: number;
        trashedDuplicates?: number;
        ownerLockedDuplicates?: number;
      }>('/api/admin/master-drive/deduplicate', { method: 'POST' }).catch(() => null);

      let clientMerged = 0;
      let clientTrashed = 0;
      let clientMoved = 0;
      if (isWorkspaceEnabled) {
        const tok = workspaceToken || (await connectBasicDrive());
        if (tok) {
          const masterStatus = await apiFetch<{ folderId?: string }>(
            '/api/admin/master-drive/status'
          ).catch(() => null);
          const masterRoot = await ensureNamedDriveFolder(
            MASTER_DRIVE_ROOT_NAME,
            masterStatus?.folderId || undefined
          );
          const cRes = await reconcileAndDeduplicateDriveFolderTree(masterRoot.id);
          clientMerged = cRes.mergedGroups;
          clientTrashed = cRes.trashedDuplicates;
          clientMoved = cRes.movedItems;
        }
      }

      const totalMerged = Math.max(serverRes?.mergedGroups || 0, clientMerged);
      const totalTrashed = (serverRes?.trashedDuplicates || 0) + clientTrashed;
      const totalMoved = (serverRes?.movedItems || 0) + clientMoved;
      setStatusMsg(
        totalTrashed > 0 || totalMerged > 0
          ? `Cleaned ${MASTER_DRIVE_ROOT_NAME}: merged ${totalMerged} duplicate group(s), moved ${totalMoved} item(s), trashed ${totalTrashed} redundant folder(s).`
          : `No duplicate folders remaining inside ${MASTER_DRIVE_ROOT_NAME}.`
      );
      await runLiveConnectionProbe();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : `Failed to clean duplicates in ${MASTER_DRIVE_ROOT_NAME}`
      );
    } finally {
      setCleaningDuplicates(false);
    }
  };

  const handleSyncAllContributorsToMasterDrive = async () => {
    if (!isRealSuper) {
      setErrorMsg('Direct Master Google Drive sync is strictly restricted to invcorporation7@gmail.com.');
      return;
    }
    setSyncingMaster(true);
    setErrorMsg(null);
    setStatusMsg(null);
    clearError();
    try {
      if (!workspaceToken) {
        const tok = await connectBasicDrive();
        if (!tok) {
          setSyncingMaster(false);
          return;
        }
      }

      const existingStatus = await apiFetch<{ folderId?: string }>(
        '/api/admin/master-drive/status'
      ).catch(() => null);
      const masterRoot = await ensureNamedDriveFolder(
        MASTER_DRIVE_ROOT_NAME,
        existingStatus?.folderId || undefined
      );

      // Merge any owner-side or SA-side duplicate folders BEFORE running tree sync
      await apiFetch('/api/admin/master-drive/deduplicate', { method: 'POST' }).catch(() => null);
      await reconcileAndDeduplicateDriveFolderTree(masterRoot.id).catch(() => null);

      await apiFetch('/api/admin/master-drive/register', {
        method: 'POST',
        body: JSON.stringify({ folderId: masterRoot.id }),
      }).catch(() => null);
      const initTreeRes = await apiFetch<{
        ok?: boolean;
        folderIds?: Record<string, string>;
      }>('/api/admin/master-drive/init-tree', { method: 'POST' }).catch(() => null);

      const bundle = await apiFetch<{
        rootName: string;
        generatedAt: string;
        users?: {
          id: number;
          uidKey: string;
          username: string;
          displayName: string;
          plan: string;
          tierFolder: 'BASIC' | 'PRO' | 'ELITE';
          folderSegments: string[];
        }[];
        encryptedEntries: {
          folderSegments: string[];
          fileName: string;
          encryptedFileName: string;
          base64Encrypted: string;
        }[];
        materials: (StudyMaterialItem & { encryptedFileName?: string })[];
        contributorFolders: ContributorFolderItem[];
        contributorFiles: (ContributorFileItem & { uidKey?: string; encryptedFileName?: string })[];
        vaultFiles: {
          id: number;
          userId: number;
          uidKey?: string;
          tierFolder?: 'BASIC' | 'PRO' | 'ELITE';
          username: string;
          planTier: string;
          category: string;
          fileName: string;
          mimeType: string;
          encryptedFileName?: string;
          masterDriveFileId?: string;
        }[];
      }>('/api/super/master-folder-bundle');

      const folderCache = new Map<string, string>();
      // Seed folderCache with IDs returned by server init-tree so we never re-create them
      if (initTreeRes?.folderIds) {
        for (const [branchKey, fId] of Object.entries(initTreeRes.folderIds)) {
          if (fId) folderCache.set(`${masterRoot.id}/${branchKey}`, fId);
        }
      }
      // Ensure full ASAN-Master-Folder subtree exists (Asset/ remains empty)
      for (const branch of ALL_MASTER_FOLDER_BRANCHES) {
        await ensureNestedDrivePath(masterRoot.id, branch, folderCache);
      }

      const tierFolderIds = {
        BASIC: await ensureNestedDrivePath(masterRoot.id, MASTER_DRIVE_TREE.usersBasic, folderCache),
        PRO: await ensureNestedDrivePath(masterRoot.id, MASTER_DRIVE_TREE.usersPro, folderCache),
        ELITE: await ensureNestedDrivePath(masterRoot.id, MASTER_DRIVE_TREE.usersElite, folderCache),
      };

      // Move immutable UID folders cleanly when plans change & refresh username descriptions
      let movedOrVerifiedUidCount = 0;
      for (const ud of bundle.users || []) {
        await reconcileDriveUidFolderAcrossTiers({
          tierFolderIds,
          targetTier: ud.tierFolder,
          uidFolderName: ud.uidKey,
          description: `@${ud.username} | ${ud.tierFolder} | UID ${ud.uidKey}`,
          folderCache,
        });
        movedOrVerifiedUidCount += 1;
      }

      // Upload AES-256-GCM encrypted APD- JSON snapshots (never into Asset/)
      let snapshotCount = 0;
      for (const entry of bundle.encryptedEntries || []) {
        if (!entry.folderSegments.length || entry.folderSegments[0] === 'Asset') continue;
        const targetFolderId = await ensureNestedDrivePath(
          masterRoot.id,
          entry.folderSegments,
          folderCache
        );
        const encBlob = base64ToBlob(entry.base64Encrypted, 'application/octet-stream');
        await upsertEncryptedDriveFile(
          targetFolderId,
          entry.encryptedFileName || entry.fileName,
          encBlob
        );
        snapshotCount += 1;
      }

      // Upload encrypted user Workspace Vault files under Users/{BASIC|PRO|ELITE}/<UID>/Files
      let vaultSyncedCount = 0;
      for (const vf of (bundle.vaultFiles || []).filter((x) => !x.masterDriveFileId)) {
        const uidKey = vf.uidKey || `user_${vf.userId}`;
        const tier = vf.tierFolder || 'BASIC';
        const targetFolderId = await ensureNestedDrivePath(
          masterRoot.id,
          ['Users', tier, uidKey, 'Files'],
          folderCache
        );
        const { blob, encryptedFileName } = await fetchWorkspaceVaultEncryptedBlob(vf.id);
        await upsertEncryptedDriveFile(
          targetFolderId,
          vf.encryptedFileName || encryptedFileName,
          blob
        );
        vaultSyncedCount += 1;
      }

      // Upload encrypted repository files under Public/Study Material Repository/<Subject>
      let repoSyncedCount = 0;
      for (const m of (bundle.materials || []).filter((x) => !x.masterDriveFileId)) {
        const segs = getMasterRepositoryMaterialSegments(m.subject);
        const targetFolderId = await ensureNestedDrivePath(masterRoot.id, segs, folderCache);
        const { blob, encryptedFileName } = await fetchStudyMaterialEncryptedBlob(m.id);
        const uploaded = await upsertEncryptedDriveFile(
          targetFolderId,
          m.encryptedFileName || encryptedFileName,
          blob
        );
        await apiFetch(`/api/study-materials/${m.id}/drive`, {
          method: 'PATCH',
          body: JSON.stringify({
            driveFileId: m.driveFileId || uploaded.id,
            driveWebLink: m.driveWebLink || uploaded.webViewLink || '',
            masterDriveFileId: uploaded.id,
            masterDriveWebLink: uploaded.webViewLink || '',
          }),
        });
        repoSyncedCount += 1;
      }

      // Upload encrypted contributor files under Contributor/Resources/<UID>/<folderPath>
      let contribSyncedCount = 0;
      for (const f of (bundle.contributorFiles || []).filter((x) => !x.masterDriveFileId)) {
        const uidKey = f.uidKey || `user_${f.userId}`;
        const segs = getMasterContributorResourceSegments(uidKey, f.folderPath);
        const targetFolderId = await ensureNestedDrivePath(masterRoot.id, segs, folderCache);
        const { blob, encryptedFileName } = await fetchContributorFileEncryptedBlob(f.id);
        const uploaded = await upsertEncryptedDriveFile(
          targetFolderId,
          f.encryptedFileName || encryptedFileName,
          blob
        );
        await apiFetch(`/api/contributor-console/files/${f.id}/drive`, {
          method: 'PATCH',
          body: JSON.stringify({
            masterDriveFileId: uploaded.id,
            masterDriveWebLink: uploaded.webViewLink || '',
          }),
        });
        contribSyncedCount += 1;
      }

      setStatusMsg(
        `Synced ${MASTER_DRIVE_ROOT_NAME}: reconciled ${movedOrVerifiedUidCount} UID folder(s), uploaded ${snapshotCount} encrypted APD- snapshot(s), ${vaultSyncedCount} vault file(s), ${repoSyncedCount} repository file(s), and ${contribSyncedCount} contributor file(s).`
      );
      await loadSuperData();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : `Failed to sync encrypted data to ${MASTER_DRIVE_ROOT_NAME}`
      );
    } finally {
      setSyncingMaster(false);
    }
  };

  const handleExportUsersCsv = () => {
    if (!filteredUsers.length) return;
    const headers = [
      'ID',
      'ShortUID',
      'DisplayName',
      'Username',
      'Email',
      'AuthMode',
      'Role',
      'Plan',
      'CurrentPoints',
      'PointsEarned',
      'PointsSpent',
      'ContributorApproved',
      'CreatedAt',
    ];
    const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      headers.join(','),
      ...filteredUsers.map((u) =>
        [
          u.id,
          u.shortUid,
          u.displayName,
          u.username,
          u.email,
          u.authMode || 'google',
          u.role,
          u.plan,
          u.points,
          u.pointsEarned,
          u.pointsSpent,
          u.contributorApproved,
          u.createdAt || '',
        ]
          .map(escape)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `asan-super-users-points-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="asan-tool-top-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Crown className="h-5 w-5 text-violet-700 dark:text-violet-400" />
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              Super Console · All Users, Points &amp; GA4 Reporting
            </h1>
            <span className="rounded border border-violet-300 dark:border-violet-700 bg-violet-50 dark:bg-violet-950/50 px-2 py-0.5 text-[11px] font-bold text-violet-800 dark:text-violet-300">
              OWNER ONLY
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Signed in as <strong>{dbUser?.email}</strong> · Complete user points ledger (auto-pruned after 45 days), point overrides with Tool Mail reasons, and Google Analytics 4 traffic.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isRealSuper && (
            <button
              type="button"
              disabled={cleaningDuplicates || syncingMaster}
              onClick={() => void handleCleanDuplicateFolders()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {cleaningDuplicates ? 'Merging Duplicates...' : 'Clean Duplicate Folders'}
            </button>
          )}
          {isRealSuper && isWorkspaceEnabled && (
            <button
              type="button"
              disabled={syncingMaster || cleaningDuplicates}
              onClick={() => void handleSyncAllContributorsToMasterDrive()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-60"
            >
              <CloudUpload className="h-3.5 w-3.5" />
              {syncingMaster ? `Syncing ${MASTER_DRIVE_ROOT_NAME}...` : `Encrypted Sync → ${MASTER_DRIVE_ROOT_NAME}`}
            </button>
          )}
          <button
            type="button"
            disabled={loading || probingConnections}
            onClick={() => {
              void loadSuperData();
              void runLiveConnectionProbe();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading || probingConnections ? 'animate-spin' : ''}`} />
            Reload &amp; Verify All
          </button>
        </div>
      </div>

      {/* Live Connections & ASAN-Master-Folder Diagnostics */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
            Live Third-Party &amp; ASAN-Master-Folder Diagnostics
          </div>
          <button
            type="button"
            disabled={probingConnections}
            onClick={() => void runLiveConnectionProbe()}
            className="text-[11px] font-semibold text-blue-700 dark:text-cyan-400 hover:underline disabled:opacity-60"
          >
            {probingConnections ? 'Probing live Drive & DB...' : 'Re-verify Connections'}
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Supabase PostgreSQL
            </div>
            <div className={`mt-1 font-bold ${connProbe?.health?.database?.connected ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
              {connProbe?.health?.database?.connected
                ? `Connected (${connProbe.health.database.mode})`
                : connProbe ? 'Fallback / Check DATABASE_URL' : 'Checking...'}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              ASAN-Master-Folder Probe
            </div>
            <div className={`mt-1 font-bold ${connProbe?.masterDrive?.liveDriveReachable && connProbe?.masterDrive?.canWriteToMasterFolder ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
              {connProbe?.masterDrive?.liveDriveReachable
                ? connProbe.masterDrive.canWriteToMasterFolder
                  ? `Connected (Editor OK)`
                  : 'Read-Only Access'
                : connProbe ? 'Not Reachable / Check Sharing' : 'Probing...'}
            </div>
            {connProbe?.masterDrive?.liveProbeMessage && (
              <div className="mt-1 text-[10px] text-slate-500 dark:text-slate-400 line-clamp-2">
                {connProbe.masterDrive.liveProbeMessage}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Master Root Duplicate Check
            </div>
            <div className={`mt-1 font-bold ${(connProbe?.masterDrive?.duplicateFoldersDetected || 0) === 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
              {connProbe?.masterDrive?.liveDriveReachable
                ? (connProbe.masterDrive.duplicateFoldersDetected || 0) > 0
                  ? `${connProbe.masterDrive.duplicateFoldersDetected} duplicate folder(s) detected`
                  : 'Clean (0 duplicates at root)'
                : 'Awaiting Drive probe'}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Auth Secret &amp; GA4 Env
            </div>
            <div className="mt-1 font-bold text-slate-900 dark:text-slate-100">
              Session {connProbe?.health?.auth?.sessionSecretConfigured ? 'OK' : 'Missing'} · GA4{' '}
              {connProbe?.health?.analytics?.ga4MeasurementConfigured &&
              connProbe?.health?.analytics?.ga4ReportingConfigured
                ? 'Configured'
                : 'Partial'}
            </div>
          </div>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}
      {(errorMsg || authError) && (
        <div className="rounded-lg border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {errorMsg || authError}
        </div>
      )}

      {/* GA4 Reporting on Super Page */}
      <GA4AnalyticsPanel title="Google Analytics (GA4) — Super Overview" />

      {loading || !ledger ? (
        <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
          Loading Super users &amp; points ledger...
        </div>
      ) : (
        <>
          {/* Economy Summary Strip */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5 tabular-nums">
            <div className="asan-stat-card asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Total Users</span>
                <Users className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
                {ledger.summary.totalUsers}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {ledger.summary.eliteUsers ?? 0} Elite · {ledger.summary.proUsers} Pro ·{' '}
                {ledger.summary.basicUsers} Basic
              </div>
            </div>

            <div className="asan-stat-card asan-card-hover rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/30 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-amber-800 dark:text-amber-300">
                <span>Points Circulating</span>
                <Coins className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold text-amber-950 dark:text-amber-200">
                {ledger.summary.totalPointsCirculating.toLocaleString()}
              </div>
              <div className="text-[11px] text-amber-700 dark:text-amber-400">Combined user balances</div>
            </div>

            <div className="asan-stat-card asan-card-hover rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/30 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-emerald-800 dark:text-emerald-300">
                <span>Total Awarded</span>
                <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold text-emerald-950 dark:text-emerald-200">
                +{ledger.summary.totalPointsEarned.toLocaleString()}
              </div>
              <div className="text-[11px] text-emerald-700 dark:text-emerald-400">Rewards, bonuses &amp; stipends</div>
            </div>

            <div className="asan-stat-card asan-card-hover rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/40 dark:bg-rose-950/30 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-rose-800 dark:text-rose-300">
                <span>Spent / Deducted</span>
                <TrendingDown className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold text-rose-950 dark:text-rose-200">
                −{ledger.summary.totalPointsSpent.toLocaleString()}
              </div>
              <div className="text-[11px] text-rose-700 dark:text-rose-400">Plans, materials &amp; deductions</div>
            </div>

            <div className="asan-stat-card asan-card-hover rounded-xl border border-violet-200 dark:border-violet-800/70 bg-violet-50/40 dark:bg-violet-950/30 p-4 col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between text-xs font-medium text-violet-800 dark:text-violet-300">
                <span>Contributors</span>
                <Sliders className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold text-violet-950 dark:text-violet-200">
                {ledger.summary.approvedContributors}
              </div>
              <div className="text-[11px] text-violet-700 dark:text-violet-400">
                {ledger.summary.contributorWeeklyPoints} pts / Sunday
              </div>
            </div>
          </div>

          {/* All Users & Their Points Directory */}
          <section id="supernav-super-users" className="scroll-mt-6 asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  All Registered Users &amp; Points ({filteredUsers.length} of {ledger.users.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click &ldquo;Adjust +/−&rdquo; on any user to credit or deduct points with an instant Tool Mail explanation.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportUsersCsv}
                disabled={filteredUsers.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>

            {/* Search, Filter, Sort */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by name, @username, email, or 5-char UID..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pl-9 pr-3 py-2 text-xs focus:border-violet-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-[11px]">
                  {(
                    [
                      ['all', 'All'],
                      ['elite', 'Elite'],
                      ['pro', 'Pro'],
                      ['basic', 'Basic'],
                      ['contributors', 'Contributors'],
                      ['admins', 'Admins'],
                      ['google', 'Google'],
                      ['password', 'Password'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setFilterMode(val)}
                      className={`rounded-md px-2.5 py-1 font-medium ${
                        filterMode === val
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs">
                  <ArrowDownUp className="h-3.5 w-3.5 text-slate-400" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as UserSort)}
                    className="bg-transparent text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
                  >
                    <option value="points_desc">Highest Points</option>
                    <option value="points_asc">Lowest Points</option>
                    <option value="newest">Newest Users</option>
                    <option value="name_asc">Name A–Z</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-3 font-medium">User / 5-Char UID</th>
                    <th className="py-2.5 pr-3 font-medium">Auth &amp; Role</th>
                    <th className="py-2.5 pr-3 font-medium">Plan</th>
                    <th className="py-2.5 pr-3 font-medium text-right">Current Points</th>
                    <th className="py-2.5 pr-3 font-medium text-right">Earned / Spent</th>
                    <th className="py-2.5 pr-3 font-medium text-right">Activity</th>
                    <th className="py-2.5 font-medium text-right">Quick Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500 dark:text-slate-400">
                        No users match your search or filter.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const c1 = safeHex(u.visualEffectColor);
                      const c2 = safeHex(u.visualEffectSecondaryColor);
                      const animNames = parseCardAnimations(u.cardAnimations, u.plan, u.role).map(
                        (id) => CARD_ANIMATION_OPTIONS.find((o) => o.id === id)?.name || id
                      );
                      return (
                      <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2.5">
                            <UserAvatarBadge
                              name={u.displayName}
                              photoUrl={u.photoUrl}
                              plan={u.plan}
                              role={u.role}
                              contributorApproved={u.contributorApproved}
                              visualEffects={u.eliteVisualEffects !== false}
                              ringStyle={u.eliteRingStyle}
                              effectColor={u.visualEffectColor}
                              effectSecondaryColor={u.visualEffectSecondaryColor}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                {u.displayName}{' '}
                                <span className="font-mono text-blue-700 dark:text-blue-400">@{u.username}</span>
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                                <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono font-bold text-slate-800 dark:text-slate-200">
                                  {u.shortUid || `U${u.id}`}
                                </span>
                                <span>{u.email}</span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium uppercase text-slate-700 dark:text-slate-300">
                              {u.authMode === 'password' ? 'Password' : 'Google'}
                            </span>
                            {u.role === 'super' && (
                              <span className="rounded border border-violet-300 dark:border-violet-700 bg-violet-100 dark:bg-violet-950/60 px-1.5 py-0.5 text-[10px] font-bold text-violet-900 dark:text-violet-300">
                                SUPER
                              </span>
                            )}
                            {u.role === 'admin' && (
                              <span className="rounded border border-amber-300 dark:border-amber-700 bg-amber-100 dark:bg-amber-950/60 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 dark:text-amber-300">
                                ADMIN
                              </span>
                            )}
                            {u.contributorApproved && (
                              <span className="rounded border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                                Contributor
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                            {(u.plan === 'elite' || u.role === 'admin' || u.role === 'super') && (
                              <span>Ring: {getRingStyleLabel(u.eliteRingStyle)}</span>
                            )}
                            {c1 && (
                              <span className="inline-flex items-center gap-0.5 font-mono">
                                <span
                                  className="inline-block h-2 w-2 rounded-full"
                                  style={{ backgroundColor: c1 }}
                                />
                                {c2 && (
                                  <span
                                    className="inline-block h-2 w-2 rounded-full"
                                    style={{ backgroundColor: c2 }}
                                  />
                                )}
                                {c1.toUpperCase()}
                              </span>
                            )}
                            {animNames.length > 0 && (
                              <span>· Cards: {animNames.join(', ')}</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-semibold uppercase ${
                              u.plan === 'elite'
                                ? 'asan-elite-badge'
                                : u.plan === 'pro'
                                  ? 'border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                                  : 'border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                            }`}
                          >
                            {u.plan}
                          </span>
                          {u.plan === 'elite' && u.eliteExpiresAt && (
                            <div className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                              ends {u.eliteExpiresAt.slice(0, 10)}
                            </div>
                          )}
                          {u.plan === 'pro' && u.proExpiresAt && (
                            <div className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                              ends {u.proExpiresAt.slice(0, 10)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-3 text-right">
                          <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 font-mono text-xs font-bold text-amber-900 dark:text-amber-300">
                            {formatPts(u.points, u.infinitePoints)}
                          </span>
                        </td>
                        <td className="py-3 pr-3 text-right text-[11px]">
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            +{u.pointsEarned.toLocaleString()}
                          </span>
                          {' / '}
                          <span className="font-semibold text-rose-700 dark:text-rose-400">
                            −{u.pointsSpent.toLocaleString()}
                          </span>
                          <div className="text-[10px] text-slate-400 dark:text-slate-500">{u.txCount} tx</div>
                        </td>
                        <td className="py-3 pr-3 text-right text-[11px] text-slate-500 dark:text-slate-400">
                          {u.notesCount} notes · {u.tasksCount} tasks · {u.materialsCount} uploads
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setPointsUserId(String(u.id));
                              setActionUserId(String(u.id));
                            }}
                            className="rounded-md border border-violet-200 dark:border-violet-700 bg-violet-50 dark:bg-violet-950/50 px-2.5 py-1 text-[11px] font-semibold text-violet-800 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/50"
                          >
                            Select for +/−
                          </button>
                        </td>
                      </tr>
                    );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Super Developer Controls */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* Adjust Points */}
            <form
              onSubmit={handleAdjustPoints}
              className="asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Coins className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                Add / Deduct Any User&apos;s Points
              </div>
              <select
                value={pointsUserId}
                onChange={(e) => setPointsUserId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs"
              >
                {ledger.users.map((u) => (
                  <option key={u.id} value={u.id}>
                    @{u.username} ({u.shortUid}) · {formatPts(u.points, u.infinitePoints)}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={pointsOp}
                  onChange={(e) => setPointsOp(e.target.value as 'add' | 'deduct')}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-2.5 py-2 text-xs font-medium"
                >
                  <option value="add">Add (+)</option>
                  <option value="deduct">Deduct (−)</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={1000000}
                  required
                  value={pointsAmount}
                  onChange={(e) => setPointsAmount(e.target.value)}
                  placeholder="Amount"
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <input
                type="text"
                required
                value={pointsReason}
                onChange={(e) => setPointsReason(e.target.value)}
                placeholder="Reason (sent directly to user's Tool Mail)"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className={`w-full rounded-lg py-2 text-xs font-semibold text-white ${
                  pointsOp === 'deduct'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {pointsOp === 'deduct' ? 'Deduct Points & Send Mail' : 'Add Points & Send Mail'}
              </button>
            </form>

            {/* Terminate / Cancel Plans & Approvals */}
            <form
              onSubmit={handleSuperAction}
              className="asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <ShieldAlert className="h-4 w-4 text-red-600 dark:text-red-400" />
                Terminate Plans &amp; Cancel Approvals
              </div>
              <select
                value={actionUserId}
                onChange={(e) => setActionUserId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs"
              >
                {ledger.users.map((u) => (
                  <option key={u.id} value={u.id}>
                    @{u.username} · {u.plan.toUpperCase()} · {u.role}
                  </option>
                ))}
              </select>
              <select
                value={superAction}
                onChange={(e) =>
                  setSuperAction(
                    e.target.value as
                      | 'terminate_pro'
                      | 'grant_pro'
                      | 'cancel_contributor'
                      | 'revoke_admin'
                  )
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-medium"
              >
                <option value="terminate_pro">Terminate Paid Plan (Revert to Basic)</option>
                <option value="grant_pro">Mail 8-Char Pro Gift Key (1m · No Refund)</option>
                <option value="cancel_contributor">Cancel Contributor Approval</option>
                <option value="revoke_admin">Revoke Admin Authorization</option>
              </select>
              <input
                type="text"
                value={superActionReason}
                onChange={(e) => setSuperActionReason(e.target.value)}
                placeholder="Reason for Tool Mail notification..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-slate-900 dark:bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700"
              >
                Execute Super Action
              </button>
            </form>

            {/* Contributor Weekly Income */}
            <form
              onSubmit={handleUpdateWeeklyStipend}
              className="asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Sliders className="h-4 w-4 text-violet-700 dark:text-violet-400" />
                  Contributor Weekly Income
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Points credited every Sunday to approved Contributors. Currently{' '}
                  <strong className="text-slate-800 dark:text-slate-200">{ledger.summary.contributorWeeklyPoints} pts/week</strong>.
                </p>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  required
                  value={weeklyStipendInput}
                  onChange={(e) => setWeeklyStipendInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm font-semibold tabular-nums"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-violet-700 py-2 text-xs font-semibold text-white hover:bg-violet-800"
              >
                Save Contributor Weekly Points
              </button>
            </form>
          </div>

          {/* Configure Action Point Rewards */}
          <form
            id="supernav-super-rewards"
            onSubmit={handleSavePointRewards}
            className="scroll-mt-6 asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Configure Action Point Rewards
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Control how many points signed-in users earn when adding study notes, calendar events, question papers, study materials, or completing exam timers.
                </p>
              </div>
              <button
                type="submit"
                disabled={savingRewards}
                className="rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-60"
              >
                {savingRewards ? 'Saving Rewards...' : 'Save Action Point Rewards'}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
              {(
                [
                  {
                    key: 'noteCreate',
                    label: 'Study Note Document Created',
                    hint: 'Awarded per new verified A4 document created',
                  },
                  {
                    key: 'calendarStudyEvent',
                    label: 'Calendar Study / Exam Event',
                    hint: 'Awarded for verified study/exam calendar entries',
                  },
                  {
                    key: 'questionPaperUpload',
                    label: 'Question Paper Upload',
                    hint: 'Awarded per Question Paper uploaded in Study Materials',
                  },
                  {
                    key: 'studyMaterialUpload',
                    label: 'Contributor Study Material Upload',
                    hint: 'Awarded for Study Notes, Booklets & Archives uploads',
                  },
                  {
                    key: 'examTimer30Min',
                    label: 'Exam Timer Completed (per 30 mins)',
                    hint: 'Awarded per 30-minute block completed in Test Timer',
                  },
                  {
                    key: 'contributorWeekly',
                    label: 'Contributor Weekly Sunday Stipend',
                    hint: 'Weekly Sunday reward for approved Contributors',
                  },
                  {
                    key: 'forumSatisfactoryAnswer',
                    label: 'Forum Satisfactory Answer',
                    hint: 'Awarded when a question author marks another peer’s forum reply as satisfactory (never self)',
                  },
                ] as const
              ).map((field) => (
                <label
                  key={field.key}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-3 space-y-1.5"
                >
                  <div className="font-semibold text-slate-900 dark:text-slate-100">{field.label}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{field.hint}</div>
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    required
                    value={pointRewards[field.key]}
                    onChange={(e) =>
                      setPointRewards((prev) => ({
                        ...prev,
                        [field.key]: Math.max(0, Math.min(100000, Math.round(Number(e.target.value) || 0))),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:border-violet-500 focus:outline-none"
                  />
                </label>
              ))}
            </div>
          </form>

          {/* Point Awards & Deductions Verification (Verify / Revert / Dismiss) */}
          <PointsVerificationPanel
            onReviewed={() => {
              void loadSuperData();
              void refreshProfile();
            }}
          />

          {/* Global Point Transactions Audit Log */}
          <section id="supernav-super-ledger" className="scroll-mt-6 asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Global Points Audit Ledger ({filteredTransactions.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Every point addition, deduction, Pro upgrade, study reward, and weekly stipend recorded across all accounts.
                </p>
              </div>
              <input
                type="search"
                value={txFilter}
                onChange={(e) => setTxFilter(e.target.value)}
                placeholder="Filter ledger by @user, UID, or reason..."
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-1.5 text-xs focus:border-violet-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none w-full sm:w-64"
              />
            </div>

            {filteredTransactions.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No matching point transactions logged yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-3 font-medium">User</th>
                      <th className="py-2 pr-3 font-medium">Change</th>
                      <th className="py-2 pr-3 font-medium">Category</th>
                      <th className="py-2 pr-3 font-medium">Reason</th>
                      <th className="py-2 font-medium text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                    {filteredTransactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-2.5 pr-3">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">@{tx.username}</span>{' '}
                          <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            {tx.shortUid}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`rounded px-2 py-0.5 font-mono font-bold ${
                              tx.amount >= 0
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} pts
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 text-slate-500 dark:text-slate-400 capitalize">
                          {tx.category.replace(/_/g, ' ')}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-700 dark:text-slate-300">{tx.reason}</td>
                        <td className="py-2.5 text-right text-slate-500 dark:text-slate-400">
                          {new Date(tx.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Super-Only Promotional Coupons Manager */}
          <section id="supernav-super-coupons" className="scroll-mt-6 asan-card-hover rounded-xl border border-violet-200 dark:border-violet-800/80 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  <Ticket className="h-4 w-4 text-violet-700 dark:text-violet-400" />
                  Promotional Coupons Manager ({coupons.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Super-exclusive discounts for Pro/Elite plans, metered apps, or repository rentals &amp; buys. Admins cannot access or create coupons.
                </p>
              </div>
              <span className="rounded border border-violet-300 dark:border-violet-700 bg-violet-50 dark:bg-violet-950/60 px-2.5 py-0.5 text-[10px] font-bold uppercase text-violet-800 dark:text-violet-300">
                SUPER ONLY
              </span>
            </div>

            <form onSubmit={handleCreateCoupon} className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Code
                </label>
                <input
                  type="text"
                  required
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                  placeholder="EXAM20"
                  maxLength={24}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-xs font-bold uppercase text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Applies To (Scope)
                </label>
                <select
                  value={couponScope}
                  onChange={(e) => setCouponScope(e.target.value as CouponScope)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  {COUPON_SCOPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Discount
                </label>
                <div className="mt-1 flex gap-1">
                  <select
                    value={couponType}
                    onChange={(e) => setCouponType(e.target.value as 'percent' | 'flat')}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-2 text-xs text-slate-900 dark:text-slate-100"
                  >
                    <option value="percent">%</option>
                    <option value="flat">Pts</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={couponType === 'percent' ? 100 : 10000}
                    required
                    value={couponValue}
                    onChange={(e) => setCouponValue(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div className="sm:col-span-1">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Max Uses
                </label>
                <input
                  type="number"
                  min={0}
                  value={couponMaxUses}
                  onChange={(e) => setCouponMaxUses(e.target.value)}
                  placeholder="0=∞"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-2 text-xs tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Expires At
                </label>
                <input
                  type="datetime-local"
                  value={couponExpiresAt}
                  onChange={(e) => setCouponExpiresAt(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-2 text-xs tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={couponBusy}
                  className="w-full rounded-lg bg-violet-700 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-60"
                >
                  {couponBusy ? 'Saving...' : 'Create Coupon'}
                </button>
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Condition Rule (Optional)
                </label>
                <div className="mt-1 flex gap-1.5">
                  <select
                    value={couponConditionType}
                    onChange={(e) => setCouponConditionType(e.target.value as CouponConditionType)}
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  >
                    <option value="none">No extra condition</option>
                    <option value="bogo">Buy 1 Get 1 Free (Animations / Multi-Select)</option>
                    <option value="min_spend">Minimum Point Subtotal</option>
                    <option value="min_units">Minimum Units / Months / Hours</option>
                  </select>
                  {(couponConditionType === 'min_spend' || couponConditionType === 'min_units') && (
                    <input
                      type="number"
                      min={1}
                      max={100000}
                      value={couponConditionValue}
                      onChange={(e) => setCouponConditionValue(e.target.value)}
                      placeholder={couponConditionType === 'min_spend' ? 'Pts' : 'Qty'}
                      className="w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs tabular-nums text-slate-900 dark:text-slate-100"
                    />
                  )}
                </div>
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Condition Note Shown to Buyers
                </label>
                <input
                  type="text"
                  value={couponConditionNote}
                  onChange={(e) => setCouponConditionNote(e.target.value)}
                  placeholder="e.g. Select 2+ Card Animations to unlock 2nd free"
                  maxLength={140}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Optional Description
                </label>
                <input
                  type="text"
                  value={couponDesc}
                  onChange={(e) => setCouponDesc(e.target.value)}
                  placeholder="e.g. Weekend JEE sprint 20% off repository & animations"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <label className="sm:col-span-12 flex items-center gap-2 rounded-lg border border-violet-200/80 dark:border-violet-800/60 bg-violet-50/50 dark:bg-violet-950/30 px-3 py-1.5 text-xs text-violet-900 dark:text-violet-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyOnCreate}
                  onChange={(e) => setNotifyOnCreate(e.target.checked)}
                  className="accent-violet-600 rounded"
                />
                <span className="font-medium">
                  Broadcast immediately as a checkout suggestion &amp; notify all users
                </span>
              </label>
            </form>

            {coupons.length === 0 ? (
              <p className="py-3 text-center text-xs text-slate-500 dark:text-slate-400">
                No promotional coupons created yet.
              </p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                        <th className="py-2 pr-3 font-medium">Code</th>
                        <th className="py-2 pr-3 font-medium">Scope &amp; Condition</th>
                        <th className="py-2 pr-3 font-medium">Discount</th>
                        <th className="py-2 pr-3 font-medium">Uses</th>
                        <th className="py-2 pr-3 font-medium">Expires</th>
                        <th className="py-2 pr-3 font-medium">Status</th>
                        <th className="py-2 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                      {coupons.map((c) => {
                        const expired = c.expiresAt && new Date(c.expiresAt).getTime() <= Date.now();
                        const condLabel = formatCouponConditionLabel(c);
                        return (
                          <tr key={c.id}>
                            <td className="py-2.5 pr-3">
                              <span className="font-mono font-bold text-violet-800 dark:text-violet-300">
                                {c.code}
                              </span>
                              {c.isBroadcasted && (
                                <span className="ml-1.5 rounded bg-violet-100 dark:bg-violet-950/60 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                                  Broadcasted
                                </span>
                              )}
                              {c.description && (
                                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                  {c.description}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 pr-3 capitalize text-slate-700 dark:text-slate-300">
                              <div>{c.scope.replace(/_/g, ' ')}</div>
                              {condLabel && (
                                <div className="text-[10px] font-medium normal-case text-amber-700 dark:text-amber-400">
                                  {condLabel}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 pr-3 font-semibold text-emerald-700 dark:text-emerald-400">
                              {c.conditionType === 'bogo'
                                ? 'BOGO Free'
                                : c.discountType === 'percent'
                                  ? `${c.discountValue}% off`
                                  : `−${c.discountValue} pts`}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">
                              {c.usedCount} / {c.maxUses > 0 ? c.maxUses : '∞'}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-500 dark:text-slate-400">
                              {c.expiresAt ? new Date(c.expiresAt).toLocaleString() : 'No expiry'}
                            </td>
                            <td className="py-2.5 pr-3">
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                  !c.active || expired
                                    ? 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300'
                                    : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                }`}
                              >
                                {expired ? 'Expired' : c.active ? 'Active' : 'Paused'}
                              </span>
                            </td>
                            <td className="py-2.5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={couponBusy || notifyingCoupon}
                                  onClick={() => handleSelectCouponForNotify(c)}
                                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold transition-colors ${
                                    notifyCouponId === String(c.id)
                                      ? 'border-violet-400 bg-violet-100 dark:bg-violet-950/60 text-violet-900 dark:text-violet-200'
                                      : 'border-violet-200 dark:border-violet-800/70 bg-violet-50/70 dark:bg-violet-950/30 text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/50'
                                  }`}
                                  title={`Prepare notification for coupon ${c.code}`}
                                >
                                  <Bell className="h-3 w-3" />
                                  Notify
                                </button>
                                <button
                                  type="button"
                                  disabled={couponBusy}
                                  onClick={() => void handleToggleCoupon(c)}
                                  className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                                >
                                  {c.active ? (
                                    <ToggleRight className="h-3.5 w-3.5 text-emerald-600" />
                                  ) : (
                                    <ToggleLeft className="h-3.5 w-3.5 text-slate-400" />
                                  )}
                                  {c.active ? 'Pause' : 'Enable'}
                                </button>
                                <button
                                  type="button"
                                  disabled={couponBusy}
                                  onClick={() => void handleDeleteCoupon(c)}
                                  className="rounded p-1 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600"
                                  aria-label={`Delete coupon ${c.code}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Notify Users About Coupon Composer */}
                <form
                  id="super-coupon-notify-form"
                  onSubmit={handleNotifyUsersAboutCoupon}
                  className="rounded-xl border border-violet-200 dark:border-violet-800/70 bg-violet-50/40 dark:bg-violet-950/25 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Bell className="h-4 w-4 text-violet-700 dark:text-violet-400" />
                      <h3 className="text-xs font-bold uppercase tracking-wider text-violet-900 dark:text-violet-200">
                        Notify Users About a Coupon
                      </h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-700 dark:text-slate-300">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={notifyViaBell}
                          onChange={(e) => setNotifyViaBell(e.target.checked)}
                          className="accent-violet-600 rounded"
                        />
                        <span>Notification Bell Alert</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={notifyViaMail}
                          onChange={(e) => setNotifyViaMail(e.target.checked)}
                          className="accent-violet-600 rounded"
                        />
                        <span>Deliver via Tool Mail</span>
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        Select Coupon
                      </label>
                      <select
                        value={notifyCouponId}
                        onChange={(e) => setNotifyCouponId(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-medium text-slate-900 dark:text-slate-100"
                      >
                        {coupons.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.code} · {c.discountType === 'percent' ? `${c.discountValue}% off` : `−${c.discountValue} pts`} ({c.active ? 'Active' : 'Paused'})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className={notifyAudience === 'specific' ? 'sm:col-span-4' : 'sm:col-span-4'}>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        Target Audience
                      </label>
                      <select
                        value={notifyAudience}
                        onChange={(e) =>
                          setNotifyAudience(
                            e.target.value as
                              | 'all'
                              | 'basic'
                              | 'pro'
                              | 'elite'
                              | 'contributors'
                              | 'specific'
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-medium text-slate-900 dark:text-slate-100"
                      >
                        <option value="all">All Registered Users (Broadcast)</option>
                        <option value="basic">Basic Plan Users Only</option>
                        <option value="pro">Pro Plan Users Only</option>
                        <option value="elite">Elite Plan Users Only</option>
                        <option value="contributors">Approved Contributors</option>
                        <option value="specific">Specific User (@username / UID / Email)</option>
                      </select>
                    </div>

                    {notifyAudience === 'specific' ? (
                      <div className="sm:col-span-4">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          Recipient User
                        </label>
                        <input
                          type="text"
                          required
                          list="super-coupon-notify-users"
                          value={notifyTargetRecipient}
                          onChange={(e) => setNotifyTargetRecipient(e.target.value)}
                          placeholder="@username, 5-char UID, or email..."
                          className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                        />
                        <datalist id="super-coupon-notify-users">
                          {ledger.users.map((u) => (
                            <option key={u.id} value={u.shortUid || `@${u.username}`}>
                              {u.displayName} (@{u.username} · {u.email})
                            </option>
                          ))}
                        </datalist>
                      </div>
                    ) : (
                      <div className="sm:col-span-4">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          Headline (Optional Override)
                        </label>
                        <input
                          type="text"
                          value={notifyTitle}
                          onChange={(e) => setNotifyTitle(e.target.value)}
                          placeholder="Auto-generated from coupon if left blank"
                          maxLength={140}
                          className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    )}

                    {notifyAudience === 'specific' && (
                      <div className="sm:col-span-4">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          Headline (Optional Override)
                        </label>
                        <input
                          type="text"
                          value={notifyTitle}
                          onChange={(e) => setNotifyTitle(e.target.value)}
                          placeholder="Auto-generated from coupon if left blank"
                          maxLength={140}
                          className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    )}

                    <div className={notifyAudience === 'specific' ? 'sm:col-span-5' : 'sm:col-span-9'}>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        Custom Note (Optional)
                      </label>
                      <input
                        type="text"
                        value={notifyCustomMessage}
                        onChange={(e) => setNotifyCustomMessage(e.target.value)}
                        placeholder="e.g. Limited-time exam weekend offer — redeem under Subscriptions & Plans!"
                        maxLength={400}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <button
                        type="submit"
                        disabled={notifyingCoupon}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-violet-700 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-60"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {notifyingCoupon ? 'Sending Alerts...' : 'Send Coupon Notification'}
                      </button>
                    </div>
                  </div>
                </form>
              </>
            )}
          </section>

          {/* License Key Cancellation Control */}
          <div id="supernav-super-keys" className="scroll-mt-6">
          {licenseKeys.length > 0 && (
            <section className="asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  License Key Cancellation Control ({licenseKeys.length})
                </h2>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Revoke new or active 8-char Pro &amp; 12-char Elite license keys
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-3 font-medium">Key</th>
                      <th className="py-2 pr-3 font-medium">Tier</th>
                      <th className="py-2 pr-3 font-medium">Issued To</th>
                      <th className="py-2 pr-3 font-medium">Status</th>
                      <th className="py-2 pr-3 font-medium">Term</th>
                      <th className="py-2 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                    {licenseKeys.slice(0, 30).map((k) => {
                      const isEliteKey = k.keyType === 'elite' || k.keyCode.length === 12;
                      const displayStatus = k.status === 'unused' ? 'new' : k.status;
                      return (
                        <tr key={k.id}>
                          <td className="py-2 pr-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                            {k.keyCode}
                          </td>
                          <td className="py-2 pr-3">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                isEliteKey
                                  ? 'asan-elite-badge'
                                  : 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                              }`}
                            >
                              {isEliteKey ? '12-ch Elite' : '8-ch Pro'}
                            </span>
                            {k.noRefund && (
                              <span className="ml-1 rounded bg-slate-100 dark:bg-slate-800 px-1 py-0.5 text-[9px] text-slate-500 dark:text-slate-400">
                                Gift
                              </span>
                            )}
                          </td>
                          <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                            {k.issuedToEmail || 'Unassigned'}
                          </td>
                          <td className="py-2 pr-3 capitalize">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                k.status === 'cancelled'
                                  ? 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300'
                                  : k.status === 'active'
                                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                              }`}
                            >
                              {displayStatus}
                            </span>
                          </td>
                          <td className="py-2 pr-3 text-slate-500 dark:text-slate-400">
                            {k.durationMonths === 12 ? '12 mo' : '1 mo'}
                          </td>
                          <td className="py-2 text-right">
                            {k.status !== 'cancelled' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleCancelLicenseKey(k)}
                                className="inline-flex items-center gap-1 rounded border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 px-2 py-1 text-[11px] font-medium text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50"
                              >
                                <Ban className="h-3 w-3" />
                                Cancel Key
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          </div>
        </>
      )}
    </div>
  );
};
