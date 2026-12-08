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

export const DEFAULT_OWNER_DRIVE_EMAIL = 'invcorporation7@gmail.com';
const MASTER_DRIVE_FOLDER_SETTING_KEY = 'master_drive_folder_id';

interface ServiceAccountCreds {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

let cachedDriveToken: { accessToken: string; expiresAt: number; cacheKey: string } | null = null;
const subfolderCache = new Map<string, string>();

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

export async function getMasterDriveStatus() {
  const creds = getDriveServiceAccountCreds();
  const folderId = await getConfiguredMasterDriveFolderId();
  return {
    ownerEmail: getOwnerDriveEmail(),
    folderIdConfigured: Boolean(folderId),
    folderId,
    serviceAccountConfigured: Boolean(creds),
    serviceAccountEmail: creds?.client_email || '',
    autoServerMirrorReady: Boolean(creds && folderId),
  };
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

async function ensureSubfolder(
  token: string,
  parentId: string,
  name: string
): Promise<string> {
  const cleanName = name.replace(/'/g, "\\'").trim().slice(0, 120) || 'folder';
  const cacheKey = `${parentId}::${cleanName}`;
  const cached = subfolderCache.get(cacheKey);
  if (cached) return cached;

  const q = encodeURIComponent(
    `'${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${cleanName}' and trashed=false`
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (searchRes.ok) {
    const searchData = (await searchRes.json().catch(() => ({}))) as {
      files?: { id: string; name: string }[];
    };
    if (searchData.files?.[0]?.id) {
      subfolderCache.set(cacheKey, searchData.files[0].id);
      return searchData.files[0].id;
    }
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
        name: name.trim().slice(0, 120) || 'folder',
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
    throw new Error(created.error?.message || `Failed to create Drive folder "${name}"`);
  }
  subfolderCache.set(cacheKey, created.id);
  return created.id;
}

export async function mirrorLocalFileToMasterDrive(params: {
  localPath: string;
  fileName: string;
  mimeType: string;
  subfolderSegments: string[];
}): Promise<{ fileId: string; webViewLink: string } | null> {
  const creds = getDriveServiceAccountCreds();
  const rootFolderId = await getConfiguredMasterDriveFolderId();
  if (!creds || !rootFolderId) return null;
  if (!fs.existsSync(params.localPath)) return null;

  const token = await getDriveAccessToken(creds);
  let targetParentId = rootFolderId;
  for (const seg of params.subfolderSegments) {
    const clean = seg.trim();
    if (!clean) continue;
    targetParentId = await ensureSubfolder(token, targetParentId, clean);
  }

  const fileBytes = await fs.promises.readFile(params.localPath);
  const boundary = `asan-master-${crypto.randomBytes(8).toString('hex')}`;
  const metadataPart = JSON.stringify({
    name: params.fileName,
    parents: [targetParentId],
  });

  const head = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadataPart}\r\n--${boundary}\r\nContent-Type: ${
      params.mimeType || 'application/octet-stream'
    }\r\n\r\n`,
    'utf-8'
  );
  const tail = Buffer.from(`\r\n--${boundary}--`, 'utf-8');
  const body = Buffer.concat([head, fileBytes, tail]);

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
  return Buffer.from(ab);
}
