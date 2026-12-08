import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  BarChart3,
  CalendarClock,
  CloudUpload,
  Coins,
  Crown,
  ExternalLink,
  HardDrive,
  KeyRound,
  Mail,
  Pin,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  apiFetch,
  apiOptionalAuthFetch,
  buildGmailLicenseComposeUrl,
  ensureNamedDriveFolder,
  ensureSubfolderInDrive,
  fetchContributorFileBlob,
  fetchStudyMaterialBlob,
  uploadFileToDriveFolder,
} from '../lib/api';
import {
  CARD_ANIMATION_OPTIONS,
  INFINITE_POINTS_SENTINEL,
  parseCardAnimations,
} from '../lib/pricing';
import type {
  ContributorFileItem,
  ContributorFolderItem,
  DbUser,
  ExamCountdownItem,
  LicenseKeyItem,
  MaterialPurchaseItem,
  ProRefundRequestItem,
  StudyMaterialItem,
} from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { GA4AnalyticsPanel } from './GA4AnalyticsPanel';
import { PointsVerificationPanel } from './PointsVerificationPanel';
import { getRingStyleLabel, UserAvatarBadge } from './UserAvatarBadge';

function safeHexColor(val?: string | null): string {
  return val && /^#[0-9a-fA-F]{6}$/.test(val.trim()) ? val.trim() : '';
}

function formatPts(pts: number, infinite?: boolean): string {
  if (infinite || pts >= INFINITE_POINTS_SENTINEL) return '∞ pts';
  return `${pts.toLocaleString()} pts`;
}

interface AdminOverviewResponse {
  constantAdminKey: string;
  contributorWeeklyPoints?: number;
  storage: {
    usedBytes: number;
    quotaBytes: number;
    fileCount: number;
    driveMirrorFolder: string;
  };
  analytics: {
    totalUsers: number;
    basicUsers: number;
    proUsers: number;
    eliteUsers?: number;
    adminUsers: number;
    approvedContributors: number;
    pendingContributorRequests: number;
    totalTasks: number;
    totalNoteDocs: number;
    totalMessages: number;
    totalPointsCirculating: number;
    totalPointsAwarded: number;
    activeProKeys: number;
    unusedProKeys: number;
    totalMaterialPurchases: number;
    totalMaterialRevenuePts: number;
  };
  users: DbUser[];
  materials: StudyMaterialItem[];
  materialPurchases: MaterialPurchaseItem[];
  licenseKeys: LicenseKeyItem[];
  contributorFolders?: ContributorFolderItem[];
  contributorFiles?: ContributorFileItem[];
  refundRequests?: ProRefundRequestItem[];
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

interface AdminViewProps {
  onRefreshCountdowns?: () => Promise<void>;
}

export const AdminView: React.FC<AdminViewProps> = ({ onRefreshCountdowns }) => {
  const {
    dbUser,
    isAdmin,
    isSuper,
    isWorkspaceEnabled,
    workspaceToken,
    connectBasicDrive,
    error: authError,
    clearError,
    refreshProfile,
  } = useAuth();
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [adminCountdowns, setAdminCountdowns] = useState<ExamCountdownItem[]>([]);
  const [cdTitle, setCdTitle] = useState('');
  const [cdCategory, setCdCategory] = useState('National Exam');
  const [cdDate, setCdDate] = useState('');
  const [cdTime, setCdTime] = useState('');
  const [cdPinnedDefault, setCdPinnedDefault] = useState(true);

  // Admin forms
  const [keyRecipient, setKeyRecipient] = useState('');
  const [keyTerm, setKeyTerm] = useState<'monthly' | 'annual'>('monthly');
  const [generatedKeyInfo, setGeneratedKeyInfo] = useState<{
    keyCode: string;
    recipientEmail: string;
    activationExpiresAt: string;
  } | null>(null);
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [adminMailTarget, setAdminMailTarget] = useState('');
  const [adminMailSubject, setAdminMailSubject] = useState('');
  const [adminMailBody, setAdminMailBody] = useState('');

  // Super / Developer Mode states (strictly invcorporation7@gmail.com)
  const [pointsUserId, setPointsUserId] = useState<string>('');
  const [pointsOp, setPointsOp] = useState<'add' | 'deduct'>('add');
  const [pointsAmount, setPointsAmount] = useState<string>('100');
  const [pointsReason, setPointsReason] = useState<string>('');

  const [actionUserId, setActionUserId] = useState<string>('');
  const [superAction, setSuperAction] = useState<
    'terminate_pro' | 'grant_pro' | 'cancel_contributor' | 'revoke_admin'
  >('terminate_pro');
  const [superActionReason, setSuperActionReason] = useState<string>('');

  const [weeklyStipendInput, setWeeklyStipendInput] = useState<string>('120');
  const [syncingMaster, setSyncingMaster] = useState(false);

  const [busy, setBusy] = useState(false);
  const [refundNotes, setRefundNotes] = useState<Record<number, string>>({});
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteMaterialTarget, setDeleteMaterialTarget] = useState<StudyMaterialItem | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const [res, cdList] = await Promise.all([
        apiFetch<AdminOverviewResponse>('/api/admin/overview'),
        apiOptionalAuthFetch<ExamCountdownItem[]>('/api/countdowns').catch(() => []),
      ]);
      setData(res);
      setAdminCountdowns(
        (Array.isArray(cdList) ? cdList : []).filter((c) => c.scope === 'admin')
      );
      if (typeof res.contributorWeeklyPoints === 'number') {
        setWeeklyStipendInput(String(res.contributorWeeklyPoints));
      }
      if (res.users.length > 0) {
        setPointsUserId((prev) => prev || String(res.users[0].id));
        setActionUserId((prev) => prev || String(res.users[0].id));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load admin overview');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <div className="asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-2">
          <ShieldCheck className="mx-auto h-6 w-6 text-slate-400" />
          <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Admin Responsibility Restricted
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Admin is an extra responsibility assigned strictly to hand-selected users by the workspace owner. There is no public option to claim Admin.
          </p>
        </div>
      </div>
    );
  }

  const weeklyRate = data?.contributorWeeklyPoints ?? 120;

  const handleGenerateProKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ key: LicenseKeyItem; recipientEmail: string }>(
        '/api/admin/generate-key',
        {
          method: 'POST',
          body: JSON.stringify({
            recipientEmail: keyRecipient.trim() || dbUser?.email,
            term: keyTerm,
          }),
        }
      );
      setGeneratedKeyInfo({
        keyCode: res.key.keyCode,
        recipientEmail: res.recipientEmail,
        activationExpiresAt: res.key.activationExpiresAt,
      });
      setKeyRecipient('');
      setStatusMsg(
        `Gifted ${keyTerm === 'annual' ? 'Annual (12m)' : 'Monthly (1m)'} single-use 8-char Pro Activation Key ${
          res.key.keyCode
        } (No Refund · 0 pts on cancel) and delivered to ${res.recipientEmail} via Tool Mail.`
      );
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Key generation failed');
    } finally {
      setBusy(false);
    }
  };

  const handleAuthorizeAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminEmailInput.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await apiFetch('/api/admin/authorize-admin', {
        method: 'POST',
        body: JSON.stringify({ email: adminEmailInput.trim(), authorize: true }),
      });
      setStatusMsg(`Hand-selected ${adminEmailInput.trim()} as Workspace Admin.`);
      setAdminEmailInput('');
      await Promise.all([loadOverview(), refreshProfile()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to authorize admin');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleContributor = async (userId: number, approve: boolean) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await apiFetch('/api/admin/contributors', {
        method: 'POST',
        body: JSON.stringify({ userId, approve }),
      });
      setStatusMsg(
        approve
          ? `Approved Contributor access (+${weeklyRate} points/week starting Sunday) & credited on About the Creators.`
          : 'Paused Contributor access & weekly stipend.'
      );
      await Promise.all([loadOverview(), refreshProfile()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update contributor');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAdminCountdown = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cdTitle.trim() || !cdDate) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await apiFetch('/api/admin/countdowns', {
        method: 'POST',
        body: JSON.stringify({
          title: cdTitle.trim(),
          category: cdCategory.trim() || 'National Exam',
          targetDate: cdDate,
          targetTime: cdTime.trim(),
          pinnedByDefault: cdPinnedDefault,
        }),
      });
      setStatusMsg(`Published top-level exam countdown "${cdTitle.trim()}" (${cdDate}).`);
      setCdTitle('');
      setCdDate('');
      setCdTime('');
      await Promise.all([loadOverview(), onRefreshCountdowns?.()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to publish exam countdown');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAdminCountdown = async (id: number) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await apiFetch(`/api/admin/countdowns/${id}`, { method: 'DELETE' });
      setStatusMsg('Removed top-level exam countdown.');
      await Promise.all([loadOverview(), onRefreshCountdowns?.()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to remove countdown');
    } finally {
      setBusy(false);
    }
  };

  const handleSendAdminMail = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const target = adminMailTarget.trim();
      const isPublic = !target || target.toLowerCase() === 'all';
      await apiFetch('/api/messages', {
        method: 'POST',
        body: JSON.stringify({
          recipients: isPublic ? [] : target.split(',').map((s) => s.trim()),
          visibility: isPublic ? 'public' : 'direct',
          isAdminMail: true,
          subject: adminMailSubject.trim(),
          body: adminMailBody.trim(),
        }),
      });
      setAdminMailTarget('');
      setAdminMailSubject('');
      setAdminMailBody('');
      setStatusMsg(
        isPublic
          ? 'Admin Mail broadcast published to all users.'
          : `Admin Mail delivered to ${target}.`
      );
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send Admin Mail');
    } finally {
      setBusy(false);
    }
  };

  const handleSuperAdjustPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmt = Math.abs(Math.round(Number(pointsAmount) || 0));
    if (!pointsUserId || numericAmt <= 0 || !pointsReason.trim()) {
      setErrorMsg('Select a user, enter a positive point amount, and provide a clear reason.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const signed = pointsOp === 'deduct' ? -numericAmt : numericAmt;
      const res = await apiFetch<{ user: DbUser }>('/api/super/adjust-points', {
        method: 'POST',
        body: JSON.stringify({
          targetUserId: Number(pointsUserId),
          amount: signed,
          reason: pointsReason.trim(),
        }),
      });
      setStatusMsg(
        `Super Mode: ${signed >= 0 ? `+${signed}` : signed} pts applied to @${res.user.username} (New balance: ${formatPts(res.user.points, res.user.infinitePoints)}). Tool Mail notice sent with reason.`
      );
      setPointsReason('');
      await Promise.all([loadOverview(), refreshProfile()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Point adjustment failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSuperAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionUserId) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/super/terminate-plan', {
        method: 'POST',
        body: JSON.stringify({
          targetUserId: Number(actionUserId),
          action: superAction,
          reason: superActionReason.trim(),
        }),
      });
      setStatusMsg(`${res.message} Internal Tool Mail sent.`);
      setSuperActionReason('');
      await Promise.all([loadOverview(), refreshProfile()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Super oversight action failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelLicenseKey = async (keyRow: LicenseKeyItem) => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/super/terminate-plan', {
        method: 'POST',
        body: JSON.stringify({
          action: 'cancel_key',
          keyId: keyRow.id,
          reason: `Cancelled by Super Developer Mode (${dbUser?.email})`,
        }),
      });
      setStatusMsg(res.message);
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to cancel license key');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateWeeklyStipend = async (e: React.FormEvent) => {
    e.preventDefault();
    const pts = Math.max(0, Math.round(Number(weeklyStipendInput) || 0));
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ contributorWeeklyPoints: number }>(
        '/api/super/contributor-weekly-points',
        {
          method: 'POST',
          body: JSON.stringify({ points: pts }),
        }
      );
      setStatusMsg(
        `Updated weekly Contributor income to ${res.contributorWeeklyPoints} points/week.`
      );
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update weekly stipend');
    } finally {
      setBusy(false);
    }
  };

  const handleSyncAllContributorsToMasterDrive = async () => {
    if (!isSuper || !isWorkspaceEnabled) return;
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
      const queue = await apiFetch<{
        materials?: StudyMaterialItem[];
        folders: ContributorFolderItem[];
        files: ContributorFileItem[];
      }>('/api/super/master-sync-queue');

      const ownerFolder = await ensureNamedDriveFolder('ASAN-user-content');
      await apiFetch('/api/admin/master-drive/register', {
        method: 'POST',
        body: JSON.stringify({ folderId: ownerFolder.id }),
      }).catch(() => null);

      const repoRoot = await ensureSubfolderInDrive('Study-Material-Repository', ownerFolder.id);
      const contribContainer = await ensureSubfolderInDrive('Contributors-Console', ownerFolder.id);
      const userRootCache = new Map<string, string>();
      const folderDriveCache = new Map<string, string>();

      const getUsernameFolderId = async (username: string) => {
        const key = username.toLowerCase();
        if (userRootCache.has(key)) return userRootCache.get(key)!;
        const sub = await ensureSubfolderInDrive(username || 'contributor', contribContainer.id);
        userRootCache.set(key, sub.id);
        return sub.id;
      };

      let repoSyncedCount = 0;
      for (const mat of queue.materials || []) {
        if (mat.masterDriveFileId) continue;
        const blob = await fetchStudyMaterialBlob(mat.id);
        const fileObj = new File([blob], mat.fileName, {
          type: mat.mimeType || 'application/octet-stream',
        });
        const uploaded = await uploadFileToDriveFolder(fileObj, repoRoot.id);
        await apiFetch(`/api/study-materials/${mat.id}/drive`, {
          method: 'PATCH',
          body: JSON.stringify({
            driveFileId: mat.driveFileId || uploaded.id,
            driveWebLink: mat.driveWebLink || uploaded.webViewLink || '',
            masterDriveFileId: uploaded.id,
            masterDriveWebLink: uploaded.webViewLink || '',
          }),
        });
        repoSyncedCount += 1;
      }

      const sortedFolders = [...(queue.folders || [])].sort(
        (a, b) => a.path.split('/').length - b.path.split('/').length
      );
      for (const f of sortedFolders) {
        const userDriveId = await getUsernameFolderId(f.username);
        const segments = f.path.split('/').filter(Boolean);
        let parentId = userDriveId;
        let runningPath = '';
        for (const seg of segments) {
          runningPath = runningPath ? `${runningPath}/${seg}` : seg;
          const cacheKey = `${f.username.toLowerCase()}::${runningPath}`;
          if (folderDriveCache.has(cacheKey)) {
            parentId = folderDriveCache.get(cacheKey)!;
          } else {
            const sub = await ensureSubfolderInDrive(seg, parentId);
            folderDriveCache.set(cacheKey, sub.id);
            parentId = sub.id;
          }
        }
        if (!f.masterDriveFolderId) {
          await apiFetch(`/api/contributor-console/folders/${f.id}/drive`, {
            method: 'PATCH',
            body: JSON.stringify({ masterDriveFolderId: parentId }),
          });
        }
      }

      let syncedCount = 0;
      for (const fileItem of queue.files || []) {
        if (fileItem.masterDriveFileId) continue;
        const userDriveId = await getUsernameFolderId(fileItem.username);
        let targetParentId = userDriveId;
        if (fileItem.folderPath) {
          const cacheKey = `${fileItem.username.toLowerCase()}::${fileItem.folderPath}`;
          if (folderDriveCache.has(cacheKey)) {
            targetParentId = folderDriveCache.get(cacheKey)!;
          } else {
            let p = userDriveId;
            let rp = '';
            for (const seg of fileItem.folderPath.split('/').filter(Boolean)) {
              rp = rp ? `${rp}/${seg}` : seg;
              const ck = `${fileItem.username.toLowerCase()}::${rp}`;
              if (folderDriveCache.has(ck)) {
                p = folderDriveCache.get(ck)!;
              } else {
                const sub = await ensureSubfolderInDrive(seg, p);
                folderDriveCache.set(ck, sub.id);
                p = sub.id;
              }
            }
            targetParentId = p;
          }
        }
        const blob = await fetchContributorFileBlob(fileItem.id);
        const fileObj = new File([blob], fileItem.fileName, {
          type: fileItem.mimeType || 'application/octet-stream',
        });
        const uploaded = await uploadFileToDriveFolder(fileObj, targetParentId);
        await apiFetch(`/api/contributor-console/files/${fileItem.id}/drive`, {
          method: 'PATCH',
          body: JSON.stringify({
            masterDriveFileId: uploaded.id,
            masterDriveWebLink: uploaded.webViewLink || '',
          }),
        });
        syncedCount += 1;
      }

      setStatusMsg(
        `Synced ${repoSyncedCount} repository file(s) and ${syncedCount} contributor file(s) into ASAN-user-content in invcorporation7@gmail.com Google Drive!`
      );
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Master Drive sync failed');
    } finally {
      setSyncingMaster(false);
    }
  };

  const handleSyncToAsanUserContent = async (item: StudyMaterialItem) => {
    if (!isWorkspaceEnabled) {
      setErrorMsg('Google Drive sync is only available when signed in with Google.');
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    clearError();
    try {
      if (!workspaceToken) {
        const tok = await connectBasicDrive();
        if (!tok) return;
      }
      const folder = await ensureNamedDriveFolder('ASAN-user-content');
      const repoFolder = await ensureSubfolderInDrive('Study-Material-Repository', folder.id);
      const blob = await fetchStudyMaterialBlob(item.id);
      const driveFile = new File([blob], item.fileName, { type: item.mimeType });
      const uploaded = await uploadFileToDriveFolder(driveFile, repoFolder.id);
      await apiFetch(`/api/study-materials/${item.id}/drive`, {
        method: 'PATCH',
        body: JSON.stringify({
          driveFileId: uploaded.id,
          driveWebLink: uploaded.webViewLink || '',
          masterDriveFileId: uploaded.id,
          masterDriveWebLink: uploaded.webViewLink || '',
        }),
      });
      setStatusMsg(`Mirrored "${item.fileName}" into Drive folder ASAN-user-content/Study-Material-Repository.`);
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to mirror file to Drive');
    }
  };

  const handleConfirmDeleteMaterial = async () => {
    if (!deleteMaterialTarget) return;
    setBusy(true);
    try {
      await apiFetch(`/api/study-materials/${deleteMaterialTarget.id}`, { method: 'DELETE' });
      setStatusMsg(`Deleted material "${deleteMaterialTarget.title}".`);
      setDeleteMaterialTarget(null);
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete material');
    } finally {
      setBusy(false);
    }
  };

  const handleReviewRefundRequest = async (
    reqItem: ProRefundRequestItem,
    action: 'approve' | 'reject'
  ) => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await apiFetch(`/api/admin/refund-requests/${reqItem.id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          action,
          adminNote: refundNotes[reqItem.id] || '',
        }),
      });
      setStatusMsg(
        action === 'approve'
          ? `Approved Pro refund (+${reqItem.requestedRefundPoints} pts) for @${reqItem.username}.`
          : `Rejected Pro refund request for @${reqItem.username}.`
      );
      await Promise.all([loadOverview(), refreshProfile()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to review refund request');
    } finally {
      setBusy(false);
    }
  };

  const usedPct = data
    ? Math.min(100, Math.round((data.storage.usedBytes / data.storage.quotaBytes) * 100))
    : 0;

  return (
    <div className="space-y-6">
      <div className="asan-tool-top-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              {isSuper ? 'Super Developer & Admin Console' : 'Admin Console · Storage, Analytics & Oversight'}
            </h1>
            {isSuper && (
              <span className="inline-flex items-center gap-1 rounded border border-violet-300 dark:border-violet-700 bg-violet-50 dark:bg-violet-950/60 px-2 py-0.5 text-[11px] font-bold text-violet-800 dark:text-violet-300">
                <Crown className="h-3 w-3" />
                SUPER MODE
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Admin responsibility (+150 pts/wk from Sunday). Contributor weekly income: <strong>{weeklyRate} pts/wk</strong>.
          </p>
        </div>

        {data && (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400">Constant Admin Key: </span>
            <strong className="font-mono text-slate-900 dark:text-slate-100 tracking-wider">
              {data.constantAdminKey}
            </strong>
          </div>
        )}
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}
      {(errorMsg || authError) && (
        <div className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/60 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {errorMsg || authError}
        </div>
      )}

      {loading || !data ? (
        <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
          Loading Admin analytics &amp; server storage metrics...
        </div>
      ) : (
        <>
          {/* Storage & Analytics Metrics Strip */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="asan-stat-card rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2 asan-card-hover">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Server Storage Pool</span>
                <HardDrive className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="font-display text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {formatBytes(data.storage.usedBytes)} / 5.00 GB
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full bg-blue-600"
                  style={{ width: `${Math.max(2, usedPct)}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {data.storage.fileCount} files · Mirror: {data.storage.driveMirrorFolder}
              </div>
            </div>

            <div className="asan-stat-card rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 asan-card-hover">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Registered Users</span>
                <BarChart3 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {data.analytics.totalUsers}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {data.analytics.eliteUsers ?? 0} Elite · {data.analytics.proUsers} Pro ·{' '}
                {data.analytics.basicUsers} Basic · {data.analytics.adminUsers} Admin/Super
              </div>
            </div>

            <div className="asan-stat-card rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 asan-card-hover">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Contributors &amp; Requests</div>
              <div className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {data.analytics.approvedContributors}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {data.analytics.pendingContributorRequests} pending · {weeklyRate} pts/wk
              </div>
            </div>

            <div className="asan-stat-card rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 asan-card-hover">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Workspace Activity</div>
              <div className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {data.analytics.totalPointsCirculating} pts
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {data.analytics.totalNoteDocs} notes · {data.analytics.totalTasks} tasks ·{' '}
                {data.analytics.activeProKeys} active keys
              </div>
            </div>
          </div>

          {/* Top-Level National / Board Exam Countdown Timers */}
          <div className="asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  <CalendarClock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  Top-Level Exam Countdown Timers ({adminCountdowns.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Publish recent top-level national/board exams (e.g., JEE Main, NEET UG, CUET, ISC, CBSE). Users can pin any countdown to their Dashboard.
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateAdminCountdown} className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Exam Name
                </label>
                <input
                  type="text"
                  required
                  value={cdTitle}
                  onChange={(e) => setCdTitle(e.target.value)}
                  placeholder="e.g., JEE Main 2027 Session 1"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Category
                </label>
                <input
                  type="text"
                  value={cdCategory}
                  onChange={(e) => setCdCategory(e.target.value)}
                  placeholder="National Exam"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Exam Date
                </label>
                <input
                  type="date"
                  required
                  value={cdDate}
                  onChange={(e) => setCdDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-2.5 py-2 text-xs tabular-nums focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Time (Optional)
                </label>
                <input
                  type="time"
                  value={cdTime}
                  onChange={(e) => setCdTime(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-2.5 py-2 text-xs tabular-nums focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Publish Exam
                </button>
              </div>
            </form>

            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={cdPinnedDefault}
                onChange={(e) => setCdPinnedDefault(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              <Pin className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              Pin to student Dashboard by default
            </label>

            {adminCountdowns.length > 0 && (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800 pt-2">
                {adminCountdowns.map((cd) => (
                  <div
                    key={cd.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {cd.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {cd.category} · {cd.targetDate}
                        {cd.targetTime ? ` at ${cd.targetTime}` : ' (Date-only)'}
                        {cd.pinnedByDefault ? ' · Pinned by default' : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDeleteAdminCountdown(cd.id)}
                      className="inline-flex items-center gap-1 rounded border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/60 px-2.5 py-1 text-[11px] font-medium text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/60"
                    >
                      <Trash2 className="h-3 w-3" />
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live Google Analytics (GA4) Admin Reporting */}
          <GA4AnalyticsPanel
            title="Google Analytics (GA4) — Admin Reporting"
            subtitle="Live website traffic, active users, engagement, top study pages, devices & countries from Google Analytics 4."
          />

          {/* Admin Verification Queue for ALL Point Award & Deduction Transactions */}
          <PointsVerificationPanel
            onReviewed={() => {
              void loadOverview();
              void refreshProfile();
            }}
          />

          {/* Pro Cancellation & Refund Approvals Queue */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4 asan-card-hover">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  <Coins className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  Pro Cancellation &amp; Refund Approvals ({data.refundRequests?.length ?? 0})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Review willing Pro cancellations (60% non-time-dependent, or remaining time − 5% for timed subscriptions). Approve to credit refunded points automatically.
                </p>
              </div>
              {(data.refundRequests || []).some((r) => r.status === 'pending') && (
                <span className="rounded-md bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                  {(data.refundRequests || []).filter((r) => r.status === 'pending').length} Pending
                </span>
              )}
            </div>

            {!data.refundRequests || data.refundRequests.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                No Pro cancellation refund requests yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.refundRequests.map((reqItem) => (
                  <div
                    key={reqItem.id}
                    className="flex flex-col gap-3 py-3.5 lg:flex-row lg:items-center lg:justify-between text-xs"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {reqItem.displayName} (@{reqItem.username} · {reqItem.shortUid})
                        </span>
                        {reqItem.planTerm?.includes('elite') && (
                          <span className="asan-elite-badge rounded px-1.5 py-0.5 text-[10px] font-bold">
                            ELITE
                          </span>
                        )}
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            reqItem.status === 'approved'
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                              : reqItem.status === 'rejected'
                                ? 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800'
                                : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                          }`}
                        >
                          {reqItem.status}
                        </span>
                      </div>
                      <div className="text-slate-600 dark:text-slate-300 tabular-nums">
                        Policy:{' '}
                        <strong>
                          {reqItem.refundBasis === 'no_refund_admin_gift'
                            ? 'No Refund (Admin Gift · 0 pts)'
                            : reqItem.refundBasis === 'flat_60_percent'
                              ? '60% Non-Time-Dependent'
                              : `Remaining (${reqItem.remainingPercent}%) − 5%`}
                        </strong>{' '}
                        · Paid: <strong>{reqItem.pointsPaid} pts</strong> · Days Left:{' '}
                        <strong>
                          {reqItem.remainingDays}/{reqItem.totalDays}
                        </strong>{' '}
                        · Refund:{' '}
                        <strong className="font-mono text-emerald-700 dark:text-emerald-400">
                          +{reqItem.requestedRefundPoints} pts
                        </strong>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Reason: {reqItem.reason}
                        {reqItem.reviewedByLabel ? ` · Reviewed by ${reqItem.reviewedByLabel}` : ''}
                        {reqItem.adminNote ? ` · Note: "${reqItem.adminNote}"` : ''}
                      </div>
                    </div>

                    {reqItem.status === 'pending' && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <input
                          type="text"
                          value={refundNotes[reqItem.id] || ''}
                          onChange={(e) =>
                            setRefundNotes((prev) => ({ ...prev, [reqItem.id]: e.target.value }))
                          }
                          placeholder="Optional Admin note..."
                          className="w-44 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleReviewRefundRequest(reqItem, 'approve')}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          Approve (+{reqItem.requestedRefundPoints} pts)
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleReviewRefundRequest(reqItem, 'reject')}
                          className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/60 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-100 disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* SUPER / DEVELOPER MODE SECTION (Strictly invcorporation7@gmail.com) */}
          {isSuper && (
            <div className="asan-card-hover rounded-xl border-2 border-violet-200 dark:border-violet-800/80 bg-violet-50/30 dark:bg-violet-950/20 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-200/70 dark:border-violet-800/70 pb-3">
                <div className="flex items-center gap-2.5">
                  <Crown className="h-5 w-5 text-violet-700 dark:text-violet-400" />
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                      Super / Developer Mode Controls ({dbUser?.email})
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Adjust any user&apos;s points with mandatory Tool Mail reason, terminate plans/approvals/keys, configure contributor weekly income, and mirror all repository files &amp; contributor uploads into <code className="rounded bg-white dark:bg-slate-800 px-1 py-0.5">ASAN-user-content</code> (<span className="font-mono">invcorporation7@gmail.com</span>).
                    </p>
                  </div>
                </div>

                {isWorkspaceEnabled && (
                  <button
                    type="button"
                    disabled={syncingMaster}
                    onClick={() => void handleSyncAllContributorsToMasterDrive()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-60"
                  >
                    <CloudUpload className="h-3.5 w-3.5" />
                    {syncingMaster
                      ? 'Syncing to ASAN-user-content...'
                      : 'Sync Repo & Contributors → ASAN-user-content'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                {/* Add / Deduct Points with Reason */}
                <form
                  onSubmit={handleSuperAdjustPoints}
                  className="asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <Coins className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    Add / Deduct User Points (With Reason)
                  </div>
                  <select
                    value={pointsUserId}
                    onChange={(e) => setPointsUserId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs"
                  >
                    {data.users.map((u) => (
                      <option key={u.id} value={u.id}>
                        @{u.username} ({u.shortUid}) · {formatPts(u.points, u.infinitePoints)}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={pointsOp}
                      onChange={(e) => setPointsOp(e.target.value as 'add' | 'deduct')}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-2.5 py-2 text-xs font-medium"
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
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs tabular-nums"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    value={pointsReason}
                    onChange={(e) => setPointsReason(e.target.value)}
                    placeholder="Reason (shown in recipient's Tool Mail)"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs"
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

                {/* Terminate Plans & Cancel Approvals */}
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
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs"
                  >
                    {data.users.map((u) => (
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
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-medium"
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
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-lg bg-slate-900 dark:bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700"
                  >
                    Execute Super Action
                  </button>
                </form>

                {/* Weekly Contributor Stipend Setting */}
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
                      Set how many points approved Contributors earn every Sunday. Currently{' '}
                      <strong>{weeklyRate} pts/week</strong>.
                    </p>
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      required
                      value={weeklyStipendInput}
                      onChange={(e) => setWeeklyStipendInput(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm font-semibold tabular-nums"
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

              {/* License Keys Oversight (Cancel Unused / Active Keys) */}
              {data.licenseKeys && data.licenseKeys.length > 0 && (
                <div className="asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      License Key Cancellation Control ({data.licenseKeys.length})
                    </h3>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Cancel unused or active keys immediately
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                          <th className="py-2 pr-3 font-medium">Key</th>
                          <th className="py-2 pr-3 font-medium">Issued To</th>
                          <th className="py-2 pr-3 font-medium">Status</th>
                          <th className="py-2 pr-3 font-medium">Term</th>
                          <th className="py-2 text-right font-medium">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                        {data.licenseKeys.slice(0, 25).map((k) => (
                          <tr key={k.id}>
                            <td className="py-2 pr-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                              {k.keyCode}
                            </td>
                            <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                              {k.issuedToEmail || 'Unassigned'}
                            </td>
                            <td className="py-2 pr-3 capitalize">
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                  k.status === 'cancelled'
                                    ? 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300'
                                    : k.status === 'active'
                                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                      : 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                                }`}
                              >
                                {k.status === 'unused' ? 'new' : k.status}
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
                                  className="inline-flex items-center gap-1 rounded border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/60 px-2 py-1 text-[11px] font-medium text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/60"
                                >
                                  <Ban className="h-3 w-3" />
                                  Cancel Key
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Admin Actions: Pro Key Generator, Hand-Select Admin, Admin Mail */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Issue Pro Key */}
            <form
              onSubmit={handleGenerateProKey}
              className="asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <KeyRound className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Gift Single-Use 8-Char Pro Activation Key
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mails an 8-character single-use Pro activation key to the user&apos;s Tool Mail (plan does not start until activated; No Refund Policy · 0 pts on cancel). Elite (12-char) is strictly points-only.
              </p>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setKeyTerm('monthly')}
                  className={`flex-1 rounded py-1 font-medium ${
                    keyTerm === 'monthly' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Monthly (1m)
                </button>
                <button
                  type="button"
                  onClick={() => setKeyTerm('annual')}
                  className={`flex-1 rounded py-1 font-medium ${
                    keyTerm === 'annual' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Annual (12m)
                </button>
              </div>
              <input
                type="text"
                value={keyRecipient}
                onChange={(e) => setKeyRecipient(e.target.value)}
                placeholder="@username, 5-char UID (e.g. K7P9M), or email"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Generate &amp; Send {keyTerm === 'annual' ? 'Annual' : 'Monthly'} Pro Key
              </button>

              {generatedKeyInfo && (
                <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 p-3 text-xs space-y-1.5">
                  <div className="font-mono font-bold text-blue-900 dark:text-blue-200">
                    {generatedKeyInfo.keyCode}
                  </div>
                  <a
                    href={buildGmailLicenseComposeUrl(generatedKeyInfo)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-blue-700 dark:text-blue-300 hover:underline"
                  >
                    Open in Gmail Mailbox
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </form>

            {/* Hand-Select Admin */}
            <form
              onSubmit={handleAuthorizeAdmin}
              className="asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <ShieldCheck className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                Hand-Select Workspace Admin
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Only hand-selected accounts can hold Admin responsibility or use constant Admin key <code className="font-mono">{data.constantAdminKey}</code>.
              </p>
              <input
                type="text"
                required
                value={adminEmailInput}
                onChange={(e) => setAdminEmailInput(e.target.value)}
                placeholder="email, @username, or 5-char UID"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-900 dark:bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700"
              >
                Authorize Admin Responsibility
              </button>
            </form>

            {/* Quick Admin Mail */}
            <form
              onSubmit={handleSendAdminMail}
              className="asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Mail className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Send Official Admin Mail
              </div>
              <input
                type="text"
                value={adminMailTarget}
                onChange={(e) => setAdminMailTarget(e.target.value)}
                placeholder='@username, 5-char UID, or "all" for broadcast'
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
              />
              <input
                type="text"
                required
                value={adminMailSubject}
                onChange={(e) => setAdminMailSubject(e.target.value)}
                placeholder="Subject"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
              />
              <textarea
                rows={2}
                required
                value={adminMailBody}
                onChange={(e) => setAdminMailBody(e.target.value)}
                placeholder="Admin announcement or direct message..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Send Admin Mail
              </button>
            </form>
          </div>

          {/* Contributor & User Oversight */}
          <div className="asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Contributor Oversight &amp; User Directory ({data.users.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Members, Admins, and Super can all hold Contributor status and receive credit under About the Creators.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3 font-medium">Member / 5-Char UID</th>
                    <th className="py-2 pr-3 font-medium">Plan &amp; Role Tags</th>
                    <th className="py-2 pr-3 font-medium">Effects &amp; Theme Colours</th>
                    <th className="py-2 pr-3 font-medium">Points</th>
                    <th className="py-2 pr-3 font-medium">Contributor Work</th>
                    <th className="py-2 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                  {data.users.map((u) => {
                    const uploadCount = data.materials.filter(
                      (m) => m.uploaderId === u.id
                    ).length;
                    const primaryHex = safeHexColor(u.visualEffectColor);
                    const secondaryHex = safeHexColor(u.visualEffectSecondaryColor);
                    const defaultPrimary =
                      u.role === 'super'
                        ? '#7c3aed'
                        : u.role === 'admin'
                          ? '#f59e0b'
                          : '#2563eb';
                    const defaultSecondary =
                      u.role === 'super'
                        ? '#f59e0b'
                        : u.role === 'admin'
                          ? '#ef4444'
                          : u.plan === 'pro'
                            ? '#ec4899'
                            : u.plan === 'elite'
                              ? '#38bdf8'
                              : '#64748b';
                    const displayPrimary = primaryHex || defaultPrimary;
                    const displaySecondary = secondaryHex || defaultSecondary;
                    const hasRingCustomization =
                      u.plan === 'elite' || u.role === 'admin' || u.role === 'super';
                    const activeCardAnims = parseCardAnimations(
                      u.cardAnimations,
                      u.plan,
                      u.role
                    );
                    const animLabels = activeCardAnims.map(
                      (id) =>
                        CARD_ANIMATION_OPTIONS.find((opt) => opt.id === id)?.name || id
                    );
                    return (
                      <tr key={u.id}>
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
                                <span className="font-mono text-blue-700 dark:text-blue-400">
                                  @{u.username}
                                </span>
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
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded px-2 py-0.5 text-[11px] font-semibold uppercase ${
                                u.plan === 'elite'
                                  ? 'asan-elite-badge'
                                  : u.plan === 'pro'
                                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                                    : 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                              }`}
                            >
                              {u.plan}
                              {u.plan === 'elite' && u.eliteExpiresAt
                                ? ` → ${u.eliteExpiresAt.slice(0, 10)}`
                                : u.plan === 'pro' && u.proExpiresAt
                                  ? ` → ${u.proExpiresAt.slice(0, 10)}`
                                  : ''}
                            </span>
                            {u.contributorApproved && (
                              <span className="rounded bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:text-red-300">
                                Contributor
                              </span>
                            )}
                            {u.contributorRequested && !u.contributorApproved && (
                              <span className="rounded bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                                Pending Req
                              </span>
                            )}
                            {u.role === 'super' && (
                              <span className="rounded bg-violet-100 dark:bg-violet-950/70 border border-violet-300 dark:border-violet-700 px-2 py-0.5 text-[11px] font-semibold text-violet-900 dark:text-violet-300">
                                Super
                              </span>
                            )}
                            {u.role === 'admin' && (
                              <span className="rounded bg-amber-100 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:text-amber-300">
                                Admin
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <div className="space-y-1 text-[11px]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-medium text-slate-800 dark:text-slate-200">
                                {hasRingCustomization
                                  ? `Ring: ${getRingStyleLabel(u.eliteRingStyle)}`
                                  : u.plan === 'pro'
                                    ? 'Ring: Pro Rainbow'
                                    : 'Ring: Standard Blue'}
                              </span>
                              {hasRingCustomization && (
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                    u.eliteVisualEffects !== false && u.eliteRingStyle !== 'none'
                                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  {u.eliteVisualEffects !== false && u.eliteRingStyle !== 'none'
                                    ? 'FX Active'
                                    : 'Paused'}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-1.5 py-0.5">
                                <span
                                  className="inline-block h-2.5 w-2.5 rounded-full border border-white/80 dark:border-slate-900"
                                  style={{ backgroundColor: displayPrimary }}
                                  title={`Primary: ${displayPrimary}`}
                                />
                                <span
                                  className="inline-block h-2.5 w-2.5 rounded-full border border-white/80 dark:border-slate-900"
                                  style={{ backgroundColor: displaySecondary }}
                                  title={`Secondary: ${displaySecondary}`}
                                />
                                <span className="font-mono text-[10px] text-slate-600 dark:text-slate-300">
                                  {primaryHex
                                    ? `${displayPrimary.toUpperCase()} / ${displaySecondary.toUpperCase()}`
                                    : 'Theme Default'}
                                </span>
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1">
                              {animLabels.length > 0 ? (
                                animLabels.map((lbl) => (
                                  <span
                                    key={lbl}
                                    className="rounded bg-blue-50 dark:bg-blue-950/50 border border-blue-200/80 dark:border-blue-800/80 px-1.5 py-0.5 text-[10px] font-medium text-blue-700 dark:text-blue-300"
                                  >
                                    {lbl}
                                  </span>
                                ))
                              ) : (
                                <span className="text-[10px] text-slate-400 dark:text-slate-500">
                                  Cards: Static
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {formatPts(u.points, u.infinitePoints)}
                        </td>
                        <td className="py-3 pr-3 text-slate-600 dark:text-slate-300">
                          {uploadCount} upload(s)
                          {u.contributorApproved
                            ? ` · Active (+${weeklyRate}/wk)`
                            : u.contributorRequested
                              ? ' · Requested'
                              : ''}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {!u.contributorApproved ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleToggleContributor(u.id, true)}
                                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-700 whitespace-nowrap"
                              >
                                <UserCheck className="h-3 w-3" />
                                Approve Contributor
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleToggleContributor(u.id, false)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
                              >
                                <UserX className="h-3 w-3" />
                                Pause Stipend
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Server Storage Files & ASAN-user-content Mirror */}
          <div className="asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Study Material Notes &amp; Server Storage Files ({data.materials.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Mirror uploaded contributor materials to Drive folder <code className="font-mono">ASAN-user-content</code> or prune server disk usage.
                </p>
              </div>
            </div>

            {data.materials.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No files stored in the server material repository yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.materials.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {m.title} ({m.fileName})
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 tabular-nums">
                        {m.pageCount || 1} pg · Rent {m.hourlyRentCost || 10} pts/hr · Buy{' '}
                        {m.buyCost || 40} pts · {formatBytes(m.fileSizeBytes)} ·{' '}
                        {m.category.replace('_', ' ')} · By {m.uploaderEmail}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {m.driveWebLink ? (
                        <a
                          href={m.driveWebLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium hover:underline"
                        >
                          In ASAN-user-content
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : isWorkspaceEnabled ? (
                        <button
                          type="button"
                          onClick={() => handleSyncToAsanUserContent(m)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                        >
                          <CloudUpload className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          Sync to ASAN-user-content
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setDeleteMaterialTarget(m)}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-600 dark:hover:text-red-400"
                        aria-label="Delete material"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Repository Purchases & Hourly Rentals (DB Log) */}
          <div className="asan-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Repository Purchases &amp; Hourly Rentals (DB Log)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  All repository point transactions, page-based hourly rentals (5–100 pts/hr), and permanent buys recorded directly in the database.
                </p>
              </div>
              <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                {data.analytics.totalMaterialPurchases ?? 0} Tx ·{' '}
                {data.analytics.totalMaterialRevenuePts ?? 0} pts volume
              </div>
            </div>

            {!data.materialPurchases || data.materialPurchases.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No material purchases or hourly rentals logged yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-3 font-medium">Buyer</th>
                      <th className="py-2 pr-3 font-medium">Material</th>
                      <th className="py-2 pr-3 font-medium">Type</th>
                      <th className="py-2 pr-3 font-medium">Pages / Rate</th>
                      <th className="py-2 pr-3 font-medium">Total Cost</th>
                      <th className="py-2 font-medium">Expiry / Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                    {data.materialPurchases.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-slate-900 dark:text-slate-100">{p.buyerName}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{p.buyerEmail}</div>
                        </td>
                        <td className="py-2.5 pr-3 font-medium text-slate-800 dark:text-slate-200">
                          {p.materialTitle}
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                              p.accessType === 'buy'
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                : 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                            }`}
                          >
                            {p.accessType === 'buy' ? 'Buy (Permanent)' : `Rent (${p.hours}h)`}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">
                          {p.pageCount} pg · {p.hourlyRate} pts/hr
                        </td>
                        <td className="py-2.5 pr-3 font-mono font-semibold text-amber-700 dark:text-amber-400">
                          {p.totalCost} pts
                        </td>
                        <td className="py-2.5 text-slate-500 dark:text-slate-400">
                          {p.expiresAt
                            ? `Until ${new Date(p.expiresAt).toLocaleString()}`
                            : new Date(p.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteMaterialTarget)}
        title="Delete Study Material?"
        description={`Delete "${deleteMaterialTarget?.title}" (${deleteMaterialTarget?.fileName}) from the server storage pool?`}
        confirmLabel="Delete Permanently"
        destructive
        busy={busy}
        onConfirm={handleConfirmDeleteMaterial}
        onCancel={() => setDeleteMaterialTarget(null)}
      />
    </div>
  );
};
