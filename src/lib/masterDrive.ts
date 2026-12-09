import crypto from 'crypto';
import fs from 'fs';
import { appSettings } from '../db/schema.ts';
import { db } from '../db/index.ts';
import {
  getLocalStore,
  isDbUnavailableError,
  persistLocalStore,
} from '../db/localStore.ts';
import { eq } from 'drizzle-orm';
import {
  decryptBuffer,
  encryptBuffer,
  encryptMasterDriveFileName,
  encryptSnapshotJson,
} from './cryptoDb.ts';
import {
  ALL_MASTER_FOLDER_BRANCHES,
  MASTER_DRIVE_ROOT_NAME,
  resolveImmutableUserUid,
  resolveUserMasterTierFolder,
  type MasterUserTierFolder,
} from './masterFolderLayout.ts';

export const DEFAULT_OWNER_DRIVE_EMAIL = 'invcorporation7@gmail.com';
const MASTER_DRIVE_FOLDER_SETTING_KEY = 'master_drive_folder_id';

interface ServiceAccountCreds {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

let cachedDriveToken: { accessToken: string; expiresAt: number; cacheKey: string } | null = null;
const subfolderCache = new Map<string, string>();
const inFlightSubfolders = new Map<string, Promise<string>>();
let hierarchyPromise: Promise<{ createdCount: number; folderIds: Record<string, string> } | null> | null = null;

function cleanEnvValue(raw?: string): string {
  const s = (raw || '').replace(/^\uFEFF/, '').trim();
  if (
    (s.startsWith('"') && s.endsWith('"') && s.length >= 2) ||
    (s.startsWith("'") && s.endsWith("'") && s.length >= 2)
  ) {
    return s.slice(1, -1).trim();
  }
  return s;
}

function parseServiceAccountJson(raw: string): ServiceAccountCreds | null {
  const trimmed = cleanEnvValue(raw);
  if (!trimmed) return null;
  const attempts: string[] = [trimmed, trimmed.replace(/\\"/g, '"')];
  if (!trimmed.startsWith('{')) {
    try {
      attempts.push(Buffer.from(trimmed, 'base64').toString('utf8'));
    } catch {
      // ignore
    }
  }
  for (const candidate of attempts) {
    try {
      const parsed = JSON.parse(candidate) as Partial<ServiceAccountCreds>;
      if (parsed.client_email && parsed.private_key) {
        return {
          client_email: parsed.client_email.trim(),
          private_key: parsed.private_key.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n'),
          token_uri: parsed.token_uri || 'https://oauth2.googleapis.com/token',
        };
      }
    } catch {
      // ignore
    }
  }
  return null;
}

export function getOwnerDriveEmail(): string {
  return cleanEnvValue(process.env.OWNER_DRIVE_EMAIL) || DEFAULT_OWNER_DRIVE_EMAIL;
}

function getDriveServiceAccountCreds(): ServiceAccountCreds | null {
  const raw =
    process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON ||
    process.env.GOOGLE_SERVICE_ACCOUNT_JSON ||
    process.env.GA4_SERVICE_ACCOUNT_JSON ||
    '';
  return parseServiceAccountJson(raw);
}

export async function getConfiguredMasterDriveFolderId(): Promise<string> {
  const envId = cleanEnvValue(process.env.MASTER_DRIVE_FOLDER_ID);
  if (envId) return envId;

  try {
    const [row] = await db
      .select()
      .from(appSettings)
      .where(eq(appSettings.key, MASTER_DRIVE_FOLDER_SETTING_KEY))
      .limit(1);
    if (row?.value) return row.value.trim();
  } catch (error) {
    if (isDbUnavailableError(error)) {
      const val = getLocalStore().settings?.[MASTER_DRIVE_FOLDER_SETTING_KEY];
      if (val) return String(val).trim();
    }
  }
  return '';
}

export async function saveConfiguredMasterDriveFolderId(folderId: string): Promise<string> {
  const clean = folderId.trim().slice(0, 160);
  if (!clean) throw new Error('Master Drive folder ID is required.');
  try {
    await db
      .insert(appSettings)
      .values({ key: MASTER_DRIVE_FOLDER_SETTING_KEY, value: clean, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: appSettings.key,
        set: { value: clean, updatedAt: new Date() },
      });
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    const store = getLocalStore();
    store.settings[MASTER_DRIVE_FOLDER_SETTING_KEY] = clean;
    persistLocalStore();
  }
  subfolderCache.clear();
  return clean;
}

export async function getMasterDriveStatus(options?: { probe?: boolean }) {
  const creds = getDriveServiceAccountCreds();
  const folderId = await getConfiguredMasterDriveFolderId();
  const base = {
    ownerEmail: getOwnerDriveEmail(),
    folderIdConfigured: Boolean(folderId),
    folderId,
    serviceAccountConfigured: Boolean(creds),
    serviceAccountEmail: creds?.client_email || '',
    autoServerMirrorReady: Boolean(creds && folderId),
  };

  if (!options?.probe) {
    return base;
  }

  if (!creds || !folderId) {
    return {
      ...base,
      liveDriveReachable: false,
      liveProbeMessage: !creds
        ? 'Missing GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON (or GA4_SERVICE_ACCOUNT_JSON).'
        : 'Missing MASTER_DRIVE_FOLDER_ID.',
      duplicateFoldersDetected: 0,
    };
  }

  try {
    const token = await getDriveAccessToken(creds);
    const folderRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        folderId
      )}?fields=id,name,trashed,capabilities(canAddChildren)&supportsAllDrives=true`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const folderData = (await folderRes.json().catch(() => ({}))) as {
      id?: string;
      name?: string;
      trashed?: boolean;
      capabilities?: { canAddChildren?: boolean };
      error?: { message?: string };
    };
    if (!folderRes.ok || !folderData.id) {
      return {
        ...base,
        liveDriveReachable: false,
        liveProbeMessage:
          folderData.error?.message ||
          `Cannot access MASTER_DRIVE_FOLDER_ID (${folderRes.status}). Share the folder with ${creds.client_email} as Editor.`,
        duplicateFoldersDetected: 0,
      };
    }

    const childrenQ = encodeURIComponent(
      `'${folderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`
    );
    const listRes = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${childrenQ}&pageSize=200&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    let duplicateFoldersDetected = 0;
    if (listRes.ok) {
      const listData = (await listRes.json().catch(() => ({}))) as {
        files?: { id: string; name: string }[];
      };
      const counts = new Map<string, number>();
      for (const f of listData.files || []) {
        const key = (f.name || '').trim();
        counts.set(key, (counts.get(key) || 0) + 1);
      }
      for (const count of counts.values()) {
        if (count > 1) duplicateFoldersDetected += count - 1;
      }
    }

    const canWrite = Boolean(folderData.capabilities?.canAddChildren);
    return {
      ...base,
      liveDriveReachable: true,
      canWriteToMasterFolder: canWrite,
      resolvedFolderName: folderData.name || MASTER_DRIVE_ROOT_NAME,
      duplicateFoldersDetected,
      liveProbeMessage: canWrite
        ? `Connected to "${folderData.name || MASTER_DRIVE_ROOT_NAME}" with Editor write access.`
        : `Connected read-only to "${folderData.name || MASTER_DRIVE_ROOT_NAME}" — grant Editor role to ${creds.client_email}.`,
    };
  } catch (err) {
    return {
      ...base,
      liveDriveReachable: false,
      liveProbeMessage: err instanceof Error ? err.message : 'Master Drive live probe failed.',
      duplicateFoldersDetected: 0,
    };
  }
}

async function getDriveAccessToken(creds: ServiceAccountCreds): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  if (
    cachedDriveToken &&
    cachedDriveToken.cacheKey === creds.client_email &&
    Date.now() < cachedDriveToken.expiresAt - 60_000
  ) {
    return cachedDriveToken.accessToken;
  }

  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const tokenUri = creds.token_uri || 'https://oauth2.googleapis.com/token';
  const claimSet = Buffer.from(
    JSON.stringify({
      iss: creds.client_email,
      scope: 'https://www.googleapis.com/auth/drive',
      aud: tokenUri,
      iat: nowSec,
      exp: nowSec + 3600,
    })
  ).toString('base64url');

  const unsigned = `${header}.${claimSet}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsigned);
  signer.end();
  const signature = signer.sign(creds.private_key, 'base64url');

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const res = await fetch(tokenUri, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: `${unsigned}.${signature}`,
      }),
      signal: ctrl.signal,
    });
    const data = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      expires_in?: number;
      error_description?: string;
      error?: string;
    };
    if (!res.ok || !data.access_token) {
      throw new Error(data.error_description || data.error || 'Drive token exchange failed');
    }
    cachedDriveToken = {
      accessToken: data.access_token,
      expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
      cacheKey: creds.client_email,
    };
    return data.access_token;
  } finally {
    clearTimeout(timer);
  }
}

async function listChildFoldersByName(
  token: string,
  parentId: string,
  name: string
): Promise<{ id: string; name: string; createdTime?: string; ownedByMe?: boolean }[]> {
  const cleanName = name.replace(/'/g, "\\'").trim().slice(0, 120) || 'folder';
  const q = encodeURIComponent(
    `'${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${cleanName}' and trashed=false`
  );
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=50&orderBy=createdTime asc&fields=files(id,name,createdTime,ownedByMe)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) return [];
  const data = (await res.json().catch(() => ({}))) as {
    files?: { id: string; name: string; createdTime?: string; ownedByMe?: boolean }[];
  };
  return data.files || [];
}

async function ensureSubfolder(
  token: string,
  parentId: string,
  name: string
): Promise<string> {
  const rawName = name.trim().slice(0, 120) || 'folder';
  const cacheKey = `${parentId}::${rawName}`;
  const cached = subfolderCache.get(cacheKey);
  if (cached) return cached;

  const existingFlight = inFlightSubfolders.get(cacheKey);
  if (existingFlight) return existingFlight;

  const promise = (async () => {
    try {
      const existingMatches = await listChildFoldersByName(token, parentId, rawName);
      if (existingMatches.length > 0 && existingMatches[0]?.id) {
        subfolderCache.set(cacheKey, existingMatches[0].id);
        return existingMatches[0].id;
      }

      const createRes = await fetch(
        'https://www.googleapis.com/drive/v3/files?fields=id&supportsAllDrives=true',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: rawName,
            mimeType: 'application/vnd.google-apps.folder',
            parents: [parentId],
          }),
        }
      );
      const created = (await createRes.json().catch(() => ({}))) as {
        id?: string;
        error?: { message?: string };
      };
      if (!createRes.ok || !created.id) {
        throw new Error(created.error?.message || `Failed to create Drive folder "${rawName}"`);
      }
      subfolderCache.set(cacheKey, created.id);
      return created.id;
    } finally {
      inFlightSubfolders.delete(cacheKey);
    }
  })();

  inFlightSubfolders.set(cacheKey, promise);
  return promise;
}

async function deduplicateFolderChildren(
  token: string,
  parentId: string,
  serviceAccountEmail: string,
  stats: { mergedGroups: number; movedItems: number; trashedDuplicates: number; ownerLockedDuplicates: number },
  depth = 0
): Promise<void> {
  if (depth > 3) return;
  const q = encodeURIComponent(
    `'${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=200&orderBy=createdTime asc&fields=files(id,name,ownedByMe,owners(emailAddress),capabilities(canTrash,canDelete))&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) return;
  const data = (await res.json().catch(() => ({}))) as {
    files?: {
      id: string;
      name: string;
      ownedByMe?: boolean;
      owners?: { emailAddress?: string }[];
      capabilities?: { canTrash?: boolean; canDelete?: boolean };
    }[];
  };
  const folders = data.files || [];
  const groups = new Map<string, typeof folders>();
  for (const f of folders) {
    const key = (f.name || '').trim();
    if (!key) continue;
    const arr = groups.get(key) || [];
    arr.push(f);
    groups.set(key, arr);
  }

  for (const [folderName, list] of groups.entries()) {
    // Prefer canonical owner-created or oldest folder, or service-account folder if equal
    const sorted = [...list].sort((a, b) => {
      const aSa = a.ownedByMe || a.owners?.some((o) => o.emailAddress === serviceAccountEmail) ? 1 : 0;
      const bSa = b.ownedByMe || b.owners?.some((o) => o.emailAddress === serviceAccountEmail) ? 1 : 0;
      // Keep non-SA (owner's original folder) first when present so SA doesn't try to trash owner's folder
      if (aSa !== bSa) return aSa - bSa;
      return 0;
    });
    const canonical = sorted[0];
    subfolderCache.set(`${parentId}::${folderName}`, canonical.id);

    if (sorted.length > 1) {
      stats.mergedGroups += 1;
      for (let i = 1; i < sorted.length; i++) {
        const dup = sorted[i];
        // Move any items from dup -> canonical
        const childQ = encodeURIComponent(`'${dup.id}' in parents and trashed=false`);
        const childRes = await fetch(
          `https://www.googleapis.com/drive/v3/files?q=${childQ}&pageSize=200&fields=files(id)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (childRes.ok) {
          const childData = (await childRes.json().catch(() => ({}))) as { files?: { id: string }[] };
          for (const ch of childData.files || []) {
            const mv = await fetch(
              `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(ch.id)}?addParents=${encodeURIComponent(
                canonical.id
              )}&removeParents=${encodeURIComponent(dup.id)}&supportsAllDrives=true&fields=id`,
              { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } }
            );
            if (mv.ok) stats.movedItems += 1;
          }
        }
        // Trash empty duplicate
        const trashRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(dup.id)}?supportsAllDrives=true`,
          {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ trashed: true }),
          }
        );
        if (trashRes.ok) {
          stats.trashedDuplicates += 1;
        } else {
          stats.ownerLockedDuplicates += 1;
        }
      }
    }

    if (['Users', 'BASIC', 'PRO', 'ELITE', 'Admin', 'Contributor', 'Public'].includes(folderName)) {
      await deduplicateFolderChildren(token, canonical.id, serviceAccountEmail, stats, depth + 1);
    }
  }
}

export async function deduplicateMasterDriveFolders(): Promise<{
  mergedGroups: number;
  movedItems: number;
  trashedDuplicates: number;
  ownerLockedDuplicates: number;
} | null> {
  const creds = getDriveServiceAccountCreds();
  const rootFolderId = await getConfiguredMasterDriveFolderId();
  if (!creds || !rootFolderId) return null;

  const token = await getDriveAccessToken(creds);
  subfolderCache.clear();
  const stats = {
    mergedGroups: 0,
    movedItems: 0,
    trashedDuplicates: 0,
    ownerLockedDuplicates: 0,
  };
  await deduplicateFolderChildren(token, rootFolderId, creds.client_email, stats, 0);
  return stats;
}

export async function ensureMasterDriveHierarchy(): Promise<{
  createdCount: number;
  folderIds: Record<string, string>;
} | null> {
  if (hierarchyPromise) return hierarchyPromise;
  hierarchyPromise = (async () => {
    try {
      const creds = getDriveServiceAccountCreds();
      const rootFolderId = await getConfiguredMasterDriveFolderId();
      if (!creds || !rootFolderId) return null;

      const token = await getDriveAccessToken(creds);
      // Merge any pre-existing duplicates before ensuring canonical branches
      await deduplicateMasterDriveFolders().catch(() => null);

      const folderIds: Record<string, string> = {};
      let createdCount = 0;

      for (const branch of ALL_MASTER_FOLDER_BRANCHES) {
        let parentId = rootFolderId;
        for (const segment of branch) {
          parentId = await ensureSubfolder(token, parentId, segment);
        }
        folderIds[branch.join('/')] = parentId;
        createdCount += 1;
      }

      return { createdCount, folderIds };
    } finally {
      hierarchyPromise = null;
    }
  })();
  return hierarchyPromise;
}

export async function mirrorBufferToMasterDrive(params: {
  bytes: Buffer;
  fileName: string;
  mimeType: string;
  subfolderSegments: string[];
  alreadyEncrypted?: boolean;
}): Promise<{ fileId: string; webViewLink: string } | null> {
  const creds = getDriveServiceAccountCreds();
  const rootFolderId = await getConfiguredMasterDriveFolderId();
  if (!creds || !rootFolderId) return null;

  const token = await getDriveAccessToken(creds);
  let targetParentId = rootFolderId;
  for (const seg of params.subfolderSegments) {
    const clean = seg.trim();
    if (!clean) continue;
    targetParentId = await ensureSubfolder(token, targetParentId, clean);
  }

  // Encrypt both file contents (AES-256-GCM) and file name (APD-<encrypted>)
  const encryptedBytes = params.alreadyEncrypted ? params.bytes : encryptBuffer(params.bytes);
  const encryptedFileName = encryptMasterDriveFileName(params.fileName, { deterministic: true });

  // Check if file already exists inside target folder so missing files are created and existing snapshots updated
  const safeFileQueryName = encryptedFileName.replace(/'/g, "\\'");
  const existingQ = encodeURIComponent(
    `'${targetParentId}' in parents and name='${safeFileQueryName}' and trashed=false`
  );
  let existingFileId = '';
  try {
    const searchRes = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${existingQ}&fields=files(id)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (searchRes.ok) {
      const searchData = (await searchRes.json().catch(() => ({}))) as {
        files?: { id: string }[];
      };
      if (searchData.files?.[0]?.id) existingFileId = searchData.files[0].id;
    }
  } catch {
    // proceed to create
  }

  if (existingFileId) {
    const patchRes = await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingFileId)}?uploadType=media&fields=id,webViewLink&supportsAllDrives=true`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/octet-stream',
        },
        body: new Uint8Array(encryptedBytes),
      }
    );
    const patched = (await patchRes.json().catch(() => ({}))) as {
      id?: string;
      webViewLink?: string;
      error?: { message?: string };
    };
    if (patchRes.ok && patched.id) {
      return {
        fileId: patched.id,
        webViewLink: patched.webViewLink || `https://drive.google.com/file/d/${patched.id}/view`,
      };
    }
  }

  const boundary = `asan-master-${crypto.randomBytes(8).toString('hex')}`;
  const metadataPart = JSON.stringify({
    name: encryptedFileName,
    parents: [targetParentId],
  });

  const head = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadataPart}\r\n--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n`,
    'utf-8'
  );
  const tail = Buffer.from(`\r\n--${boundary}--`, 'utf-8');
  const body = Buffer.concat([head, encryptedBytes, tail]);

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink&supportsAllDrives=true',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
  const uploaded = (await uploadRes.json().catch(() => ({}))) as {
    id?: string;
    webViewLink?: string;
    error?: { message?: string };
  };
  if (!uploadRes.ok || !uploaded.id) {
    throw new Error(uploaded.error?.message || 'Master Drive upload failed');
  }

  return {
    fileId: uploaded.id,
    webViewLink: uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
  };
}

export async function mirrorLocalFileToMasterDrive(params: {
  localPath: string;
  fileName: string;
  mimeType: string;
  subfolderSegments: string[];
}): Promise<{ fileId: string; webViewLink: string } | null> {
  if (!fs.existsSync(params.localPath)) return null;
  const rawBytes = await fs.promises.readFile(params.localPath);
  const plainOrEnc = decryptBuffer(rawBytes);
  return mirrorBufferToMasterDrive({
    bytes: encryptBuffer(plainOrEnc),
    fileName: params.fileName,
    mimeType: params.mimeType,
    subfolderSegments: params.subfolderSegments,
    alreadyEncrypted: true,
  });
}

export async function downloadFileFromMasterDrive(fileId: string): Promise<Buffer | null> {
  const creds = getDriveServiceAccountCreds();
  if (!creds || !fileId) return null;
  const token = await getDriveAccessToken(creds);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) return null;
  const ab = await res.arrayBuffer();
  return decryptBuffer(Buffer.from(ab));
}

async function findSubfolderId(
  token: string,
  parentId: string,
  name: string
): Promise<string | null> {
  const cleanName = name.replace(/'/g, "\\'").trim().slice(0, 120) || 'folder';
  const q = encodeURIComponent(
    `'${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${cleanName}' and trashed=false`
  );
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) return null;
  const data = (await res.json().catch(() => ({}))) as { files?: { id: string }[] };
  return data.files?.[0]?.id || null;
}

export async function syncUserChangesToMasterDrive(params: {
  user: {
    id: number;
    uid?: string | null;
    shortUid?: string | null;
    username?: string | null;
    displayName?: string | null;
    email?: string | null;
    plan?: string | null;
    role?: string | null;
  };
}): Promise<{ synced: boolean; uidFolder: string; tierFolder: MasterUserTierFolder } | null> {
  const creds = getDriveServiceAccountCreds();
  const rootFolderId = await getConfiguredMasterDriveFolderId();
  if (!creds || !rootFolderId) return null;

  const token = await getDriveAccessToken(creds);
  const uidFolder = resolveImmutableUserUid(params.user);
  const targetTier = resolveUserMasterTierFolder(params.user.plan);
  const usersParentId = await ensureSubfolder(token, rootFolderId, 'Users');

  const tierParentIds: Record<MasterUserTierFolder, string> = {
    BASIC: await ensureSubfolder(token, usersParentId, 'BASIC'),
    PRO: await ensureSubfolder(token, usersParentId, 'PRO'),
    ELITE: await ensureSubfolder(token, usersParentId, 'ELITE'),
  };

  const targetTierParentId = tierParentIds[targetTier];
  const description = `@${params.user.username || uidFolder} | Plan: ${targetTier} | UID: ${uidFolder}`;

  let targetUidFolderId = await findSubfolderId(token, targetTierParentId, uidFolder);
  if (!targetUidFolderId) {
    for (const tier of ['BASIC', 'PRO', 'ELITE'] as const) {
      if (tier === targetTier) continue;
      const oldTierParentId = tierParentIds[tier];
      const existingOldId = await findSubfolderId(token, oldTierParentId, uidFolder);
      if (existingOldId) {
        const moveRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
            existingOldId
          )}?addParents=${encodeURIComponent(targetTierParentId)}&removeParents=${encodeURIComponent(
            oldTierParentId
          )}&supportsAllDrives=true&fields=id`,
          {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ description }),
          }
        );
        if (moveRes.ok) {
          targetUidFolderId = existingOldId;
          subfolderCache.set(`${targetTierParentId}::${uidFolder}`, existingOldId);
          subfolderCache.delete(`${oldTierParentId}::${uidFolder}`);
          break;
        }
      }
    }
  } else {
    await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        targetUidFolderId
      )}?supportsAllDrives=true`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ description }),
      }
    ).catch(() => null);
  }

  if (!targetUidFolderId) {
    targetUidFolderId = await ensureSubfolder(token, targetTierParentId, uidFolder);
    await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        targetUidFolderId
      )}?supportsAllDrives=true`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ description }),
      }
    ).catch(() => null);
  }

  const profileSnapshotBuf = encryptSnapshotJson({
    updatedAt: new Date().toISOString(),
    encryption: 'AES-256-GCM',
    uid: uidFolder,
    authUid: params.user.uid || '',
    username: params.user.username || '',
    displayName: params.user.displayName || '',
    email: params.user.email || '',
    plan: (params.user.plan || 'basic').toLowerCase(),
    tierFolder: targetTier,
    role: params.user.role || 'user',
  });

  await mirrorBufferToMasterDrive({
    bytes: profileSnapshotBuf,
    fileName: 'profile_metadata.json',
    mimeType: 'application/octet-stream',
    subfolderSegments: ['Users', targetTier, uidFolder],
    alreadyEncrypted: true,
  });

  return { synced: true, uidFolder, tierFolder: targetTier };
}
