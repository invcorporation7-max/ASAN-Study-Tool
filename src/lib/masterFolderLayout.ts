export const MASTER_DRIVE_ROOT_NAME = 'ASAN-Master-Folder';

export const MASTER_DRIVE_TREE = {
  users: ['Users'],
  usersBasic: ['Users', 'BASIC'],
  usersPro: ['Users', 'PRO'],
  usersElite: ['Users', 'ELITE'],
  admin: ['Admin'],
  adminResources: ['Admin', 'Resources'],
  adminSchedules: ['Admin', 'Schedules'],
  contributor: ['Contributor'],
  contributorResources: ['Contributor', 'Resources'],
  contributorSchedules: ['Contributor', 'Schedules'],
  publicRoot: ['Public'],
  publicFormula: ['Public', 'Formula'],
  publicStudyMaterials: ['Public', 'Study Material Repository'],
  publicVirtualLab: ['Public', 'Virtual Laboratory'],
  assetEmpty: ['Asset'],
} as const;

export const ALL_MASTER_FOLDER_BRANCHES: readonly (readonly string[])[] = [
  MASTER_DRIVE_TREE.usersBasic,
  MASTER_DRIVE_TREE.usersPro,
  MASTER_DRIVE_TREE.usersElite,
  MASTER_DRIVE_TREE.adminResources,
  MASTER_DRIVE_TREE.adminSchedules,
  MASTER_DRIVE_TREE.contributorResources,
  MASTER_DRIVE_TREE.contributorSchedules,
  MASTER_DRIVE_TREE.publicFormula,
  MASTER_DRIVE_TREE.publicStudyMaterials,
  MASTER_DRIVE_TREE.publicVirtualLab,
  MASTER_DRIVE_TREE.assetEmpty,
];

export type MasterUserTierFolder = 'BASIC' | 'PRO' | 'ELITE';

export function resolveUserMasterTierFolder(plan?: string | null): MasterUserTierFolder {
  const clean = (plan || '').trim().toLowerCase();
  if (clean === 'elite') return 'ELITE';
  if (clean === 'pro') return 'PRO';
  return 'BASIC';
}

export function resolveImmutableUserUid(user: {
  shortUid?: string | null;
  uid?: string | null;
  id?: number | null;
}): string {
  const raw =
    (user.shortUid && user.shortUid.trim()) ||
    (user.uid && user.uid.trim()) ||
    (user.id ? `user_${user.id}` : 'student');
  return raw.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 64) || 'student';
}

export function getMasterUserFolderSegments(
  immutableUid: string,
  plan?: string | null
): string[] {
  const safeUid =
    immutableUid.trim().replace(/[\\/]+/g, '_').slice(0, 64) || 'student';
  return ['Users', resolveUserMasterTierFolder(plan), safeUid];
}

export function getMasterContributorResourceSegments(
  immutableUid: string,
  nestedPath?: string
): string[] {
  const safeUid =
    immutableUid.trim().replace(/[\\/]+/g, '_').slice(0, 64) || 'contributor';
  const extra = (nestedPath || '')
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);
  return [...MASTER_DRIVE_TREE.contributorResources, safeUid, ...extra];
}

export function getMasterRepositoryMaterialSegments(subject?: string): string[] {
  const cleanSubj = (subject || '').trim().replace(/[\\/]+/g, '-').slice(0, 80);
  return cleanSubj
    ? [...MASTER_DRIVE_TREE.publicStudyMaterials, cleanSubj]
    : [...MASTER_DRIVE_TREE.publicStudyMaterials];
}

export const MB_BYTES = 1024 * 1024;

export const USER_VAULT_QUOTA_BYTES = {
  basic: 100 * MB_BYTES,
  pro: 250 * MB_BYTES,
  elite: 500 * MB_BYTES,
  contributorOrAdmin: 800 * MB_BYTES,
} as const;

export function resolveUserVaultQuota(params: {
  plan?: string | null;
  role?: string | null;
  contributorApproved?: boolean | null;
}): {
  quotaBytes: number;
  quotaMb: number;
  tierFolder: MasterUserTierFolder;
  quotaLabel: string;
} {
  const tierFolder = resolveUserMasterTierFolder(params.plan);
  const role = (params.role || '').trim().toLowerCase();
  if (role === 'admin' || role === 'super') {
    return {
      quotaBytes: USER_VAULT_QUOTA_BYTES.contributorOrAdmin,
      quotaMb: 800,
      tierFolder,
      quotaLabel: 'Admin (800 MB)',
    };
  }
  if (role === 'contributor' || Boolean(params.contributorApproved)) {
    return {
      quotaBytes: USER_VAULT_QUOTA_BYTES.contributorOrAdmin,
      quotaMb: 800,
      tierFolder,
      quotaLabel: 'Contributor (800 MB)',
    };
  }
  if (tierFolder === 'ELITE') {
    return {
      quotaBytes: USER_VAULT_QUOTA_BYTES.elite,
      quotaMb: 500,
      tierFolder,
      quotaLabel: 'Elite (500 MB)',
    };
  }
  if (tierFolder === 'PRO') {
    return {
      quotaBytes: USER_VAULT_QUOTA_BYTES.pro,
      quotaMb: 250,
      tierFolder,
      quotaLabel: 'Pro (250 MB)',
    };
  }
  return {
    quotaBytes: USER_VAULT_QUOTA_BYTES.basic,
    quotaMb: 100,
    tierFolder,
    quotaLabel: 'Basic (100 MB)',
  };
}

