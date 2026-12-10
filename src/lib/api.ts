import { auth, clearAccessToken, getAccessToken } from './firebase';
import {
  handleInbuiltApiRequest,
  inbuiltGetContributorBlob,
  inbuiltGetForumAttachmentBlob,
  inbuiltGetMaterialBlob,
  inbuiltGetVaultBlob,
  inbuiltUploadContributorFile,
  inbuiltUploadForumAttachment,
  inbuiltUploadStudyMaterial,
  inbuiltUploadVaultFile,
} from './inbuiltApi';
import type { ExamBlueprintItem, UserVaultStatusResponse } from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '';
const PASSWORD_TOKEN_KEY = 'asan_password_session_token';

export function getPasswordSessionToken(): string | null {
  try {
    return localStorage.getItem(PASSWORD_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setPasswordSessionToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(PASSWORD_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(PASSWORD_TOKEN_KEY);
    }
  } catch {
    // ignore
  }
}

export function apiUrl(path: string): string {
  return path.startsWith('http') ? path : `${API_BASE}${path}`;
}

let expressAvailablePromise: Promise<boolean> | null = null;

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 20000
): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  if (options.signal) {
    if (options.signal.aborted) {
      ctrl.abort();
    } else {
      options.signal.addEventListener('abort', () => ctrl.abort(), { once: true });
    }
  }
  const isInternalBackendUrl =
    url.startsWith('/') || (Boolean(API_BASE) && url.startsWith(API_BASE));
  try {
    return await fetch(url, {
      ...(isInternalBackendUrl ? { credentials: 'include' as RequestCredentials } : {}),
      ...options,
      signal: ctrl.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Request timed out. The server may be waking up—please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function safeJson<T = Record<string, any>>(res: Response): Promise<T> {
  try {
    return (await res.json()) as T;
  } catch {
    return {} as T;
  }
}

function gatewayColdStartMessage(status: number): string | null {
  if (status === 502 || status === 503 || status === 504) {
    return `Server or database is waking up (HTTP ${status}). Please wait a few seconds...`;
  }
  return null;
}

export interface BackendHealthStatus {
  expressReachable: boolean;
  wakingUp: boolean;
  dbConfigured: boolean;
  dbConnected: boolean;
  mode: 'postgres' | 'local-fallback' | 'connecting' | 'inbuilt-offline';
  reason?: string;
}

let cachedExpressMode: 'express' | 'static-inbuilt' | null = null;

export function resetExpressBackendCache(): void {
  expressAvailablePromise = null;
  if (cachedExpressMode === 'static-inbuilt') {
    cachedExpressMode = null;
  }
}

export async function checkBackendHealth(timeoutMs = 8000): Promise<BackendHealthStatus> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false && !API_BASE) {
    return {
      expressReachable: false,
      wakingUp: false,
      dbConfigured: false,
      dbConnected: false,
      mode: 'inbuilt-offline',
      reason: 'Device appears to be offline.',
    };
  }
  try {
    const res = await fetchWithTimeout(
      apiUrl('/api/health'),
      { method: 'GET', cache: 'no-store' },
      timeoutMs
    );
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      return {
        expressReachable: false,
        wakingUp: true,
        dbConfigured: true,
        dbConnected: false,
        mode: 'connecting',
        reason: `Server is waking up (HTTP ${res.status}).`,
      };
    }
    const ct = res.headers.get('content-type') || '';
    if (res.status === 404 || !ct.includes('application/json')) {
      if (!API_BASE) {
        cachedExpressMode = 'static-inbuilt';
      }
      return {
        expressReachable: false,
        wakingUp: false,
        dbConfigured: false,
        dbConnected: false,
        mode: 'inbuilt-offline',
        reason: 'Running in local PWA mode without Express server.',
      };
    }
    const data = await safeJson<{
      status?: string;
      database?: {
        configured?: boolean;
        connected?: boolean;
        mode?: 'postgres' | 'local-fallback';
        reason?: string;
      };
    }>(res);
    if (res.ok && data?.status === 'ok') {
      cachedExpressMode = 'express';
      const dbConfigured = Boolean(data.database?.configured);
      const dbConnected = Boolean(data.database?.connected);
      return {
        expressReachable: true,
        wakingUp: dbConfigured && !dbConnected,
        dbConfigured,
        dbConnected,
        mode: dbConnected ? 'postgres' : dbConfigured ? 'connecting' : 'local-fallback',
        reason: data.database?.reason,
      };
    }
    return {
      expressReachable: false,
      wakingUp: true,
      dbConfigured: true,
      dbConnected: false,
      mode: 'connecting',
      reason: 'Waiting for server health check.',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Server connection pending';
    return {
      expressReachable: false,
      wakingUp: true,
      dbConfigured: true,
      dbConnected: false,
      mode: 'connecting',
      reason: msg,
    };
  }
}

export async function isExpressBackendAvailable(): Promise<boolean> {
  if (API_BASE) return true;
  if (cachedExpressMode === 'express') return true;
  if (cachedExpressMode === 'static-inbuilt') return false;
  if (!expressAvailablePromise) {
    expressAvailablePromise = (async () => {
      try {
        const res = await fetchWithTimeout(
          apiUrl('/api/health'),
          { method: 'GET', cache: 'no-store' },
          6000
        );
        if (res.status === 502 || res.status === 503 || res.status === 504) {
          // Gateway indicates backend server exists and is waking up; do not lock into inbuilt fallback
          expressAvailablePromise = null;
          return true;
        }
        const ct = res.headers.get('content-type') || '';
        if (res.status === 404 || !ct.includes('application/json')) {
          cachedExpressMode = 'static-inbuilt';
          return false;
        }
        const data = await safeJson<{ status?: string }>(res);
        if (res.ok && data?.status === 'ok') {
          cachedExpressMode = 'express';
          return true;
        }
        expressAvailablePromise = null;
        return true;
      } catch {
        // Timeout or transient network failure during cold start: clear probe so future calls retry Express
        expressAvailablePromise = null;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          return false;
        }
        return true;
      }
    })();
  }
  return expressAvailablePromise;
}

export async function getActiveAuthToken(forceRefresh = false): Promise<string | null> {
  const pwdToken = getPasswordSessionToken();
  if (pwdToken) return pwdToken;
  const user = auth.currentUser;
  if (user) {
    try {
      return await user.getIdToken(forceRefresh);
    } catch (err) {
      console.warn('Failed to get Firebase ID token:', err);
      return null;
    }
  }
  return null;
}

export async function apiPublicFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const useExpress = await isExpressBackendAvailable();
  if (!useExpress) {
    return handleInbuiltApiRequest<T>(path, options, null);
  }

  try {
    const res = await fetchWithTimeout(apiUrl(path), {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers as Record<string, string> | undefined),
      },
    });
    if (res.status === 503) {
      const errData = await safeJson<{ error?: string }>(res);
      throw new Error(
        errData?.error || 'Database is waking up or connecting. Please wait a few seconds...'
      );
    }
    const coldMsg = gatewayColdStartMessage(res.status);
    if (coldMsg) {
      throw new Error(coldMsg);
    }
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      if (!API_BASE) {
        cachedExpressMode = 'static-inbuilt';
        return handleInbuiltApiRequest<T>(path, options, null);
      }
      throw new Error('Backend API returned HTML instead of JSON.');
    }
    const data = await safeJson<{ error?: string; code?: string }>(res);
    if (!res.ok) {
      const apiErr = new Error(data?.error || `Request failed (${res.status})`) as Error & {
        code?: string;
        status?: number;
        data?: unknown;
      };
      apiErr.code = data?.code;
      apiErr.status = res.status;
      apiErr.data = data;
      throw apiErr;
    }
    return data as T;
  } catch (err) {
    if (!API_BASE && err instanceof TypeError && typeof navigator !== 'undefined' && navigator.onLine === false) {
      return handleInbuiltApiRequest<T>(path, options, null);
    }
    throw err;
  }
}

export async function fetchPublicCredits<T = { contributors: any[] }>(): Promise<T> {
  return apiPublicFetch<T>('/api/credits');
}

export async function apiOptionalAuthFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getActiveAuthToken(false);
  if (!token) {
    return apiPublicFetch<T>(path, options);
  }
  const useExpress = await isExpressBackendAvailable();
  if (!useExpress || token.startsWith('inbuilt.')) {
    return handleInbuiltApiRequest<T>(path, options, token);
  }
  try {
    return await apiFetch<T>(path, options);
  } catch {
    return apiPublicFetch<T>(path, options);
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getActiveAuthToken(false);
  if (!token) {
    throw new Error('Sign in to sync this feature with your cloud account.');
  }

  const useExpress = await isExpressBackendAvailable();
  if (!useExpress || token.startsWith('inbuilt.')) {
    return handleInbuiltApiRequest<T>(path, options, token);
  }

  const execute = async (forceRefresh: boolean) => {
    const activeToken = await getActiveAuthToken(forceRefresh);
    if (!activeToken) {
      throw new Error('Session expired. Please sign in again.');
    }
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> | undefined),
      Authorization: `Bearer ${activeToken}`,
    };
    return fetchWithTimeout(apiUrl(path), { ...options, headers });
  };

  let res: Response;
  try {
    res = await execute(false);
  } catch (err) {
    if (!API_BASE && err instanceof TypeError && typeof navigator !== 'undefined' && navigator.onLine === false) {
      return handleInbuiltApiRequest<T>(path, options, token);
    }
    if (err instanceof TypeError) {
      throw new Error('Server or database is waking up. Please wait a moment and retry.');
    }
    throw err;
  }

  if (res.status === 401 && !getPasswordSessionToken()) {
    res = await execute(true);
  }

  if (res.status === 503) {
    const data = await safeJson<{ error?: string }>(res);
    throw new Error(
      data?.error || 'Database is waking up / connecting. Please wait a moment...'
    );
  }

  const coldMsg = gatewayColdStartMessage(res.status);
  if (coldMsg) {
    throw new Error(coldMsg);
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!API_BASE) {
      cachedExpressMode = 'static-inbuilt';
      return handleInbuiltApiRequest<T>(path, options, token);
    }
    throw new Error(
      'Backend API returned HTML instead of JSON. Check VITE_API_BASE_URL or use the inbuilt Vite API.'
    );
  }

  if (!res.ok) {
    const data = await safeJson<{ error?: string; code?: string }>(res);
    const apiErr = new Error(data?.error || `Request failed (${res.status})`) as Error & {
      code?: string;
      status?: number;
      data?: unknown;
    };
    apiErr.code = data?.code;
    apiErr.status = res.status;
    apiErr.data = data;
    throw apiErr;
  }

  return (await safeJson<T>(res));
}

export async function uploadStudyMaterialBinary<T>(
  file: File,
  metadata: {
    title: string;
    subject: string;
    category: string;
    description?: string;
    mediaKind?: string;
    pageCount?: number;
    hourlyRentCost: number;
    buyCost?: number;
  }
): Promise<T> {
  const token = await getActiveAuthToken(false);
  if (!token) {
    throw new Error('Sign in to upload study materials or question papers.');
  }
  const useExpress = await isExpressBackendAvailable();
  if (!useExpress || token.startsWith('inbuilt.')) {
    return inbuiltUploadStudyMaterial<T>(file, metadata, token);
  }

  const sendUpload = async (forceRefresh: boolean) => {
    const idToken = await getActiveAuthToken(forceRefresh);
    if (!idToken) throw new Error('Session expired. Please sign in again.');
    return fetchWithTimeout(
      apiUrl('/api/study-materials/upload'),
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/octet-stream',
          'x-material-title': encodeURIComponent(metadata.title),
          'x-material-subject': encodeURIComponent(metadata.subject),
          'x-material-category': encodeURIComponent(metadata.category),
          'x-material-description': encodeURIComponent(metadata.description || ''),
          'x-file-name': encodeURIComponent(file.name),
          'x-mime-type': encodeURIComponent(file.type || 'application/octet-stream'),
          ...(metadata.mediaKind ? { 'x-media-kind': encodeURIComponent(metadata.mediaKind) } : {}),
          'x-page-count': String(Math.max(1, Math.round(metadata.pageCount || 1))),
          'x-hourly-rent-cost': String(Math.max(5, Math.min(100, Math.round(metadata.hourlyRentCost)))),
          ...(metadata.buyCost && metadata.buyCost >= 5
            ? { 'x-buy-cost': String(Math.round(metadata.buyCost)) }
            : {}),
        },
        body: file,
      },
      60000
    );
  };

  let res = await sendUpload(false);
  if (res.status === 401 && !getPasswordSessionToken()) {
    res = await sendUpload(true);
  }
  const coldMsg = gatewayColdStartMessage(res.status);
  if (coldMsg) throw new Error(coldMsg);
  if (!res.ok) {
    const data = await safeJson<{ error?: string }>(res);
    throw new Error(data.error || `Upload failed (${res.status})`);
  }
  return await safeJson<T>(res);
}

export async function fetchStudyMaterialBlob(id: number, inline = false): Promise<Blob> {
  const token = await getActiveAuthToken(false);
  if (!token) throw new Error('Sign in required to access study materials.');
  const useExpress = await isExpressBackendAvailable();
  if (!useExpress || token.startsWith('inbuilt.')) {
    return inbuiltGetMaterialBlob(id);
  }
  const res = await fetchWithTimeout(
    apiUrl(`/api/study-materials/${id}/download${inline ? '?inline=1' : ''}`),
    {
      headers: { Authorization: `Bearer ${token}` },
    },
    60000
  );
  const coldMsg = gatewayColdStartMessage(res.status);
  if (coldMsg) throw new Error(coldMsg);
  if (!res.ok) {
    const data = await safeJson<{ error?: string }>(res);
    throw new Error(data.error || 'Download failed');
  }
  return await res.blob();
}

export async function downloadStudyMaterialFile(id: number, fileName: string): Promise<void> {
  const blob = await fetchStudyMaterialBlob(id, false);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function uploadForumAttachmentBinary<T>(file: File): Promise<T> {
  const token = await getActiveAuthToken(false);
  if (!token) {
    throw new Error('Sign in required to upload images or PDFs.');
  }
  const useExpress = await isExpressBackendAvailable();
  if (!useExpress || token.startsWith('inbuilt.')) {
    return inbuiltUploadForumAttachment<T>(file, token);
  }
  const sendUpload = async (forceRefresh: boolean) => {
    const activeToken = await getActiveAuthToken(forceRefresh);
    if (!activeToken) throw new Error('Session expired. Please sign in again.');
    return fetchWithTimeout(
      apiUrl('/api/forum/attachments/upload'),
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${activeToken}`,
          'Content-Type': 'application/octet-stream',
          'x-file-name': encodeURIComponent(file.name),
          'x-mime-type': encodeURIComponent(file.type || 'application/octet-stream'),
        },
        body: file,
      },
      60000
    );
  };
  let res = await sendUpload(false);
  if (res.status === 401 && !getPasswordSessionToken()) {
    res = await sendUpload(true);
  }
  const coldMsg = gatewayColdStartMessage(res.status);
  if (coldMsg) throw new Error(coldMsg);
  if (!res.ok) {
    const data = await safeJson<{ error?: string }>(res);
    throw new Error(data.error || `Upload failed (${res.status})`);
  }
  return await safeJson<T>(res);
}

export async function fetchAuthMediaBlobUrl(url: string): Promise<{
  objectUrl: string;
  mimeType: string;
  blob: Blob;
  revoke: () => void;
}> {
  if (!url.startsWith('/api/') && !url.startsWith(API_BASE || '__none__')) {
    return {
      objectUrl: url,
      mimeType: '',
      blob: new Blob(),
      revoke: () => {},
    };
  }
  const token = await getActiveAuthToken(false);
  const useExpress = await isExpressBackendAvailable();
  const forumAttMatch = url.match(/\/api\/forum\/attachments\/(\d+)\/file/);
  if ((!useExpress || token?.startsWith('inbuilt.')) && forumAttMatch) {
    const { blob, mimeType } = await inbuiltGetForumAttachmentBlob(Number(forumAttMatch[1]));
    const objectUrl = URL.createObjectURL(blob);
    return {
      objectUrl,
      mimeType,
      blob,
      revoke: () => URL.revokeObjectURL(objectUrl),
    };
  }
  const matMatch = url.match(/\/api\/study-materials\/(\d+)\/download/);
  if ((!useExpress || token?.startsWith('inbuilt.')) && matMatch) {
    const blob = await inbuiltGetMaterialBlob(Number(matMatch[1]));
    const objectUrl = URL.createObjectURL(blob);
    return {
      objectUrl,
      mimeType: blob.type || '',
      blob,
      revoke: () => URL.revokeObjectURL(objectUrl),
    };
  }
  if (!token) throw new Error('Sign in required to load attachment.');
  const res = await fetchWithTimeout(
    apiUrl(url),
    {
      headers: { Authorization: `Bearer ${token}` },
    },
    45000
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch media (${res.status})`);
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  return {
    objectUrl,
    mimeType: blob.type || res.headers.get('content-type') || '',
    blob,
    revoke: () => URL.revokeObjectURL(objectUrl),
  };
}

export async function uploadContributorFileBinary<T>(
  file: File,
  metadata: { folderId?: number | null; folderPath: string }
): Promise<T> {
  const token = await getActiveAuthToken(false);
  if (!token) {
    throw new Error('Sign in required to upload to Contributors Console.');
  }
  const useExpress = await isExpressBackendAvailable();
  if (!useExpress || token.startsWith('inbuilt.')) {
    return inbuiltUploadContributorFile<T>(file, metadata, token);
  }
  const sendUpload = async (forceRefresh: boolean) => {
    const activeToken = await getActiveAuthToken(forceRefresh);
    if (!activeToken) throw new Error('Session expired. Please sign in again.');
    return fetchWithTimeout(
      apiUrl('/api/contributor-console/files/upload'),
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${activeToken}`,
          'Content-Type': 'application/octet-stream',
          'x-folder-id': metadata.folderId ? String(metadata.folderId) : '',
          'x-folder-path': encodeURIComponent(metadata.folderPath || ''),
          'x-file-name': encodeURIComponent(file.name),
          'x-mime-type': encodeURIComponent(file.type || 'application/octet-stream'),
        },
        body: file,
      },
      60000
    );
  };
  let res = await sendUpload(false);
  if (res.status === 401 && !getPasswordSessionToken()) {
    res = await sendUpload(true);
  }
  const coldMsg = gatewayColdStartMessage(res.status);
  if (coldMsg) throw new Error(coldMsg);
  if (!res.ok) {
    const data = await safeJson<{ error?: string }>(res);
    throw new Error(data.error || `Upload failed (${res.status})`);
  }
  return await safeJson<T>(res);
}

export async function fetchContributorFileBlob(id: number): Promise<Blob> {
  const token = await getActiveAuthToken(false);
  if (!token) throw new Error('Sign in required to access contributor files.');
  const useExpress = await isExpressBackendAvailable();
  if (!useExpress || token.startsWith('inbuilt.')) {
    const res = await inbuiltGetContributorBlob(id);
    return res.blob;
  }
  const res = await fetchWithTimeout(
    apiUrl(`/api/contributor-console/files/${id}/download`),
    {
      headers: { Authorization: `Bearer ${token}` },
    },
    60000
  );
  const coldMsg = gatewayColdStartMessage(res.status);
  if (coldMsg) throw new Error(coldMsg);
  if (!res.ok) {
    const data = await safeJson<{ error?: string }>(res);
    throw new Error(data.error || 'Download failed');
  }
  return await res.blob();
}

export async function downloadContributorFile(id: number, fileName: string): Promise<void> {
  const blob = await fetchContributorFileBlob(id);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// --- MASTER-FOLDER ENCRYPTED WORKSPACE VAULT (No personal Google Drive needed) ---
export async function fetchWorkspaceVault(): Promise<UserVaultStatusResponse> {
  return apiFetch<UserVaultStatusResponse>('/api/workspace/vault');
}

export async function uploadWorkspaceVaultFile(
  file: File,
  category = 'drive_file'
): Promise<{ file: UserVaultStatusResponse['files'][number]; status: UserVaultStatusResponse }> {
  const token = await getActiveAuthToken(false);
  if (!token) {
    throw new Error('Sign in required to save files into your encrypted ASAN-Master-Folder vault.');
  }
  const useExpress = await isExpressBackendAvailable();
  if (!useExpress || token.startsWith('inbuilt.')) {
    return inbuiltUploadVaultFile(file, category, token);
  }
  const sendUpload = async (forceRefresh: boolean) => {
    const activeToken = await getActiveAuthToken(forceRefresh);
    if (!activeToken) throw new Error('Session expired. Please sign in again.');
    return fetchWithTimeout(
      apiUrl('/api/workspace/vault/upload'),
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${activeToken}`,
          'Content-Type': 'application/octet-stream',
          'x-vault-category': encodeURIComponent(category || 'drive_file'),
          'x-file-name': encodeURIComponent(file.name),
          'x-mime-type': encodeURIComponent(file.type || 'application/octet-stream'),
        },
        body: file,
      },
      60000
    );
  };
  let res = await sendUpload(false);
  if (res.status === 401 && !getPasswordSessionToken()) {
    res = await sendUpload(true);
  }
  const coldMsg = gatewayColdStartMessage(res.status);
  if (coldMsg) throw new Error(coldMsg);
  if (!res.ok) {
    const data = await safeJson<{ error?: string }>(res);
    throw new Error(data.error || `Vault upload failed (${res.status})`);
  }
  return await safeJson<{ file: UserVaultStatusResponse['files'][number]; status: UserVaultStatusResponse }>(res);
}

export async function saveWorkspaceVaultDoc(payload: {
  title: string;
  content: string;
  format?: 'txt' | 'html';
}): Promise<{ file: UserVaultStatusResponse['files'][number]; status: UserVaultStatusResponse }> {
  return apiFetch('/api/workspace/vault/save-doc', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function saveWorkspaceVaultSheet(payload: {
  title: string;
  category?: 'schedule_sheet' | 'tasks_sheet' | 'exam_sheet' | 'sheet';
  headers: string[];
  rows: (string | number)[][];
}): Promise<{ file: UserVaultStatusResponse['files'][number]; status: UserVaultStatusResponse }> {
  return apiFetch('/api/workspace/vault/save-sheet', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchWorkspaceVaultBlob(id: number): Promise<Blob> {
  const token = await getActiveAuthToken(false);
  if (!token) throw new Error('Sign in required to access encrypted workspace files.');
  const useExpress = await isExpressBackendAvailable();
  if (!useExpress || token.startsWith('inbuilt.')) {
    const res = await inbuiltGetVaultBlob(id);
    return res.blob;
  }
  const res = await fetchWithTimeout(
    apiUrl(`/api/workspace/vault/${id}/download`),
    { headers: { Authorization: `Bearer ${token}` } },
    60000
  );
  const coldMsg = gatewayColdStartMessage(res.status);
  if (coldMsg) throw new Error(coldMsg);
  if (!res.ok) {
    const data = await safeJson<{ error?: string }>(res);
    throw new Error(data.error || 'Failed to decrypt vault file');
  }
  return await res.blob();
}

export async function fetchWorkspaceVaultEncryptedBlob(id: number): Promise<{
  blob: Blob;
  encryptedFileName: string;
}> {
  const token = await getActiveAuthToken(false);
  if (!token) throw new Error('Sign in required to access encrypted workspace files.');
  const useExpress = await isExpressBackendAvailable();
  if (!useExpress || token.startsWith('inbuilt.')) {
    const res = await inbuiltGetVaultBlob(id);
    return { blob: res.blob, encryptedFileName: `APD-${res.fileName}` };
  }
  const res = await fetchWithTimeout(
    apiUrl(`/api/workspace/vault/${id}/encrypted-blob`),
    { headers: { Authorization: `Bearer ${token}` } },
    60000
  );
  const coldMsg = gatewayColdStartMessage(res.status);
  if (coldMsg) throw new Error(coldMsg);
  if (!res.ok) {
    const data = await safeJson<{ error?: string }>(res);
    throw new Error(data.error || 'Failed to read encrypted vault file');
  }
  const encryptedFileName = (res.headers.get('x-encrypted-filename') || '').trim();
  return { blob: await res.blob(), encryptedFileName };
}

export async function fetchStudyMaterialEncryptedBlob(id: number): Promise<{
  blob: Blob;
  encryptedFileName: string;
}> {
  const token = await getActiveAuthToken(false);
  if (!token) throw new Error('Sign in required to access encrypted study materials.');
  const useExpress = await isExpressBackendAvailable();
  if (!useExpress || token.startsWith('inbuilt.')) {
    const blob = await inbuiltGetMaterialBlob(id);
    return { blob, encryptedFileName: `APD-material-${id}` };
  }
  const res = await fetchWithTimeout(
    apiUrl(`/api/study-materials/${id}/encrypted-blob`),
    { headers: { Authorization: `Bearer ${token}` } },
    60000
  );
  const coldMsg = gatewayColdStartMessage(res.status);
  if (coldMsg) throw new Error(coldMsg);
  if (!res.ok) {
    const data = await safeJson<{ error?: string }>(res);
    throw new Error(data.error || 'Failed to read encrypted repository file');
  }
  const encryptedFileName = (res.headers.get('x-encrypted-filename') || '').trim();
  return { blob: await res.blob(), encryptedFileName };
}

export async function fetchContributorFileEncryptedBlob(id: number): Promise<{
  blob: Blob;
  encryptedFileName: string;
}> {
  const token = await getActiveAuthToken(false);
  if (!token) throw new Error('Sign in required to access encrypted contributor files.');
  const useExpress = await isExpressBackendAvailable();
  if (!useExpress || token.startsWith('inbuilt.')) {
    const res = await inbuiltGetContributorBlob(id);
    return { blob: res.blob, encryptedFileName: `APD-contrib-${id}` };
  }
  const res = await fetchWithTimeout(
    apiUrl(`/api/contributor-console/files/${id}/encrypted-blob`),
    { headers: { Authorization: `Bearer ${token}` } },
    60000
  );
  const coldMsg = gatewayColdStartMessage(res.status);
  if (coldMsg) throw new Error(coldMsg);
  if (!res.ok) {
    const data = await safeJson<{ error?: string }>(res);
    throw new Error(data.error || 'Failed to read encrypted contributor file');
  }
  const encryptedFileName = (res.headers.get('x-encrypted-filename') || '').trim();
  return { blob: await res.blob(), encryptedFileName };
}

export async function downloadWorkspaceVaultFile(id: number, fileName: string): Promise<void> {
  const blob = await fetchWorkspaceVaultBlob(id);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function deleteWorkspaceVaultFile(
  id: number
): Promise<{ ok: boolean; status: UserVaultStatusResponse }> {
  return apiFetch(`/api/workspace/vault/${id}`, { method: 'DELETE' });
}

export function buildGmailLicenseComposeUrl(params: {
  recipientEmail: string;
  keyCode: string;
  activationExpiresAt: string;
  keyType?: 'pro' | 'elite';
  durationMonths?: number;
}) {
  const tierLabel = params.keyType === 'elite' ? 'Elite' : 'Pro';
  const charCount = params.keyType === 'elite' ? 12 : 8;
  const durationLabel =
    params.durationMonths && params.durationMonths >= 12
      ? '1 year (12 months) from activation'
      : '1 month from activation';
  const subject = `Your ASAN-Study_tool ${tierLabel} License Key: ${params.keyCode}`;
  const body = [
    `Hello,`,
    ``,
    `Here is your ASAN-Study_tool ${charCount}-character ${tierLabel} License Key:`,
    `License Key: ${params.keyCode}`,
    `Valid for Activation Until: ${params.activationExpiresAt.slice(0, 10)} (1 year)`,
    `Subscription Duration: ${durationLabel}`,
    ``,
    `Open ASAN-Study_tool -> Subscriptions and Plans -> Activate License Key to redeem.`,
  ].join('\n');

  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    params.recipientEmail
  )}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function buildGmailConfirmationUrl(params: {
  recipientEmail: string;
  subject: string;
  body: string;
}) {
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    params.recipientEmail
  )}&su=${encodeURIComponent(params.subject)}&body=${encodeURIComponent(params.body)}`;
}

function requireWorkspaceToken(): string {
  const token = getAccessToken();
  if (!token) {
    throw new Error(
      'Google Drive is not connected yet. Connect your ASAN-user-content Drive folder first when you want to sync.'
    );
  }
  return token;
}

function checkGoogleApiUnauthorized(res: Response): void {
  if (res.status === 401) {
    clearAccessToken();
    throw new Error(
      'Google Drive / Workspace permission expired or was revoked. Click Connect again to re-authorize ASAN-user-content.'
    );
  }
}

// --- FOLDER-SCOPED GOOGLE DRIVE (STRICTLY INSIDE ASAN-user-content) ---
export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
  size?: string;
}

const APP_DRIVE_FOLDER_NAME = 'ASAN-user-content';

const inFlightNamedDriveFolders = new Map<
  string,
  Promise<{ id: string; name: string; webViewLink?: string }>
>();
const inFlightDriveSubfolders = new Map<
  string,
  Promise<{ id: string; name: string; webViewLink?: string }>
>();

export async function ensureNamedDriveFolder(
  folderName: string,
  existingFolderId?: string
): Promise<{ id: string; name: string; webViewLink?: string }> {
  const token = requireWorkspaceToken();

  if (existingFolderId) {
    const checkRes = await fetchWithTimeout(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(existingFolderId)}?fields=id,name,trashed,webViewLink&supportsAllDrives=true`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    checkGoogleApiUnauthorized(checkRes);
    if (checkRes.ok) {
      const existing = await safeJson<{ id?: string; trashed?: boolean; name?: string; webViewLink?: string }>(checkRes);
      if (existing?.id && !existing.trashed && existing.name === folderName) {
        return { id: existing.id, name: existing.name, webViewLink: existing.webViewLink };
      }
    }
  }

  const key = `${folderName.trim()}`;
  const inFlight = inFlightNamedDriveFolders.get(key);
  if (inFlight) return inFlight;

  const work = (async () => {
    try {
      const safeName = folderName.replace(/'/g, "\\'").trim();
      const q = encodeURIComponent(
        `mimeType='application/vnd.google-apps.folder' and name='${safeName}' and trashed=false`
      );
      const searchRes = await fetchWithTimeout(
        `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,webViewLink)&orderBy=createdTime asc&pageSize=20&supportsAllDrives=true&includeItemsFromAllDrives=true`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      checkGoogleApiUnauthorized(searchRes);
      if (searchRes.ok) {
        const searchData = await safeJson<{ files?: { id: string; name: string; webViewLink?: string }[] }>(searchRes);
        if (searchData.files && searchData.files.length > 0) {
          return searchData.files[0];
        }
      }

      const createRes = await fetchWithTimeout(
        'https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink&supportsAllDrives=true',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: folderName,
            mimeType: 'application/vnd.google-apps.folder',
          }),
        }
      );
      checkGoogleApiUnauthorized(createRes);
      const created = await safeJson<{ id?: string; name?: string; webViewLink?: string; error?: { message?: string } }>(createRes);
      if (!createRes.ok || !created.id) {
        throw new Error(created.error?.message || `Failed to create Drive folder "${folderName}"`);
      }
      return { id: created.id, name: created.name || folderName, webViewLink: created.webViewLink };
    } finally {
      inFlightNamedDriveFolders.delete(key);
    }
  })();

  inFlightNamedDriveFolders.set(key, work);
  return work;
}

export async function ensureAppDriveFolder(
  existingFolderId?: string
): Promise<{ id: string; name: string; webViewLink?: string }> {
  return ensureNamedDriveFolder(APP_DRIVE_FOLDER_NAME, existingFolderId);
}

export async function ensureSubfolderInDrive(
  folderName: string,
  parentFolderId: string
): Promise<{ id: string; name: string; webViewLink?: string }> {
  const token = requireWorkspaceToken();
  const trimmedName = folderName.trim();
  const key = `${parentFolderId}::${trimmedName}`;
  const inFlight = inFlightDriveSubfolders.get(key);
  if (inFlight) return inFlight;

  const work = (async () => {
    try {
      const safeName = trimmedName.replace(/'/g, "\\'");
      const q = encodeURIComponent(
        `'${parentFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${safeName}' and trashed=false`
      );
      const searchRes = await fetchWithTimeout(
        `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,webViewLink)&orderBy=createdTime asc&pageSize=50&supportsAllDrives=true&includeItemsFromAllDrives=true`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      checkGoogleApiUnauthorized(searchRes);
      if (searchRes.ok) {
        const searchData = await safeJson<{ files?: { id: string; name: string; webViewLink?: string }[] }>(searchRes);
        if (searchData.files && searchData.files.length > 0) {
          return searchData.files[0];
        }
      }

      const createRes = await fetchWithTimeout(
        'https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink&supportsAllDrives=true',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: trimmedName,
            mimeType: 'application/vnd.google-apps.folder',
            parents: [parentFolderId],
          }),
        }
      );
      checkGoogleApiUnauthorized(createRes);
      const created = await safeJson<{ id?: string; name?: string; webViewLink?: string; error?: { message?: string } }>(createRes);
      if (!createRes.ok || !created.id) {
        throw new Error(created.error?.message || `Failed to create subfolder "${trimmedName}"`);
      }
      return { id: created.id, name: created.name || trimmedName, webViewLink: created.webViewLink };
    } finally {
      inFlightDriveSubfolders.delete(key);
    }
  })();

  inFlightDriveSubfolders.set(key, work);
  return work;
}

async function createDriveWorkspaceFile(
  name: string,
  mimeType: string,
  folderId: string
): Promise<{ id: string; name: string; webViewLink?: string }> {
  const token = requireWorkspaceToken();
  const res = await fetchWithTimeout(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name,
        mimeType,
        parents: [folderId],
      }),
    }
  );
  checkGoogleApiUnauthorized(res);
  const data = await safeJson<{ id?: string; name?: string; webViewLink?: string; error?: { message?: string } }>(res);
  if (!res.ok || !data.id) {
    throw new Error(data.error?.message || `Failed to create "${name}" inside ASAN-user-content`);
  }
  return { id: data.id, name: data.name || name, webViewLink: data.webViewLink };
}

export async function listDriveFilesInFolder(
  folderId: string
): Promise<DriveFileItem[]> {
  const token = requireWorkspaceToken();
  const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
  const res = await fetchWithTimeout(
    `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=50&fields=files(id,name,mimeType,modifiedTime,webViewLink,size)&orderBy=modifiedTime desc`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  checkGoogleApiUnauthorized(res);
  const data = await safeJson<{ files?: DriveFileItem[]; error?: { message?: string } }>(res);
  if (!res.ok) {
    throw new Error(
      data.error?.message || 'Failed to list files inside ASAN-user-content folder'
    );
  }
  return data.files || [];
}

export async function uploadFileToDriveFolder(
  file: File,
  folderId: string
): Promise<{ id: string; webViewLink?: string; name: string }> {
  const token = requireWorkspaceToken();
  const metadata = {
    name: file.name,
    mimeType: file.type || 'application/pdf',
    parents: [folderId],
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', file);

  const res = await fetchWithTimeout(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    },
    60000
  );
  checkGoogleApiUnauthorized(res);
  const data = await safeJson<{ id?: string; name?: string; webViewLink?: string; error?: { message?: string } }>(res);
  if (!res.ok || !data.id) {
    throw new Error(data.error?.message || 'Failed to upload file to app folder');
  }
  return { id: data.id, name: data.name || file.name, webViewLink: data.webViewLink };
}

export async function saveTextToDriveFolder(
  fileName: string,
  textContent: string,
  folderId: string
): Promise<{ id: string; webViewLink?: string; name: string }> {
  const token = requireWorkspaceToken();
  const q = encodeURIComponent(
    `'${folderId}' in parents and name='${fileName}' and trashed=false`
  );
  const searchRes = await fetchWithTimeout(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=1`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  checkGoogleApiUnauthorized(searchRes);
  const searchData = searchRes.ok ? await safeJson<{ files?: { id: string }[] }>(searchRes) : { files: [] };
  const existingId = searchData.files?.[0]?.id;

  if (existingId) {
    const updateRes = await fetchWithTimeout(
      `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=media&fields=id,name,webViewLink`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'text/plain',
        },
        body: textContent,
      }
    );
    checkGoogleApiUnauthorized(updateRes);
    const updated = await safeJson<{ id?: string; name?: string; webViewLink?: string; error?: { message?: string } }>(updateRes);
    if (!updateRes.ok || !updated.id) {
      throw new Error(updated.error?.message || 'Failed to update Drive .txt file');
    }
    return { id: updated.id, name: updated.name || fileName, webViewLink: updated.webViewLink };
  }

  const txtFile = new File([textContent], fileName, { type: 'text/plain' });
  return uploadFileToDriveFolder(txtFile, folderId);
}

export async function saveJsonToDriveFolder(
  fileName: string,
  payload: unknown,
  folderId: string
): Promise<{ id: string; webViewLink?: string; name: string }> {
  const jsonFile = new File(
    [JSON.stringify(payload, null, 2)],
    fileName,
    { type: 'application/json' }
  );
  return uploadFileToDriveFolder(jsonFile, folderId);
}

export async function deleteDriveFile(fileId: string): Promise<void> {
  const token = requireWorkspaceToken();
  const res = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  checkGoogleApiUnauthorized(res);
  if (!res.ok) {
    const data = await safeJson<{ error?: { message?: string } }>(res);
    throw new Error(data.error?.message || 'Failed to delete Drive file');
  }
}

export async function ensureNestedDrivePath(
  rootFolderId: string,
  segments: readonly string[],
  folderCache?: Map<string, string>
): Promise<string> {
  let parentId = rootFolderId;
  let pathKey = rootFolderId;
  for (const rawSeg of segments) {
    const seg = rawSeg.trim();
    if (!seg) continue;
    pathKey = `${pathKey}/${seg}`;
    const cached = folderCache?.get(pathKey);
    if (cached) {
      parentId = cached;
      continue;
    }
    const createdOrFound = await ensureSubfolderInDrive(seg, parentId);
    folderCache?.set(pathKey, createdOrFound.id);
    parentId = createdOrFound.id;
  }
  return parentId;
}

export async function reconcileDriveUidFolderAcrossTiers(params: {
  tierFolderIds: Record<'BASIC' | 'PRO' | 'ELITE', string>;
  targetTier: 'BASIC' | 'PRO' | 'ELITE';
  uidFolderName: string;
  description?: string;
  folderCache?: Map<string, string>;
}): Promise<string> {
  const token = requireWorkspaceToken();
  const targetParentId = params.tierFolderIds[params.targetTier];
  const safeName = params.uidFolderName.replace(/'/g, "\\'");
  const targetCacheKey = `${targetParentId}/${params.uidFolderName}`;

  const qTarget = encodeURIComponent(
    `'${targetParentId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${safeName}' and trashed=false`
  );
  const existingTargetRes = await fetchWithTimeout(
    `https://www.googleapis.com/drive/v3/files?q=${qTarget}&fields=files(id,name,description)&pageSize=1`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  checkGoogleApiUnauthorized(existingTargetRes);
  const existingTargetData = existingTargetRes.ok
    ? await safeJson<{ files?: { id: string; description?: string }[] }>(existingTargetRes)
    : { files: [] };

  let resolvedFolderId = existingTargetData.files?.[0]?.id || '';

  if (!resolvedFolderId) {
    for (const tier of ['BASIC', 'PRO', 'ELITE'] as const) {
      if (tier === params.targetTier) continue;
      const oldParentId = params.tierFolderIds[tier];
      if (!oldParentId) continue;
      const qOld = encodeURIComponent(
        `'${oldParentId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${safeName}' and trashed=false`
      );
      const oldRes = await fetchWithTimeout(
        `https://www.googleapis.com/drive/v3/files?q=${qOld}&fields=files(id)&pageSize=1`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      checkGoogleApiUnauthorized(oldRes);
      const oldData = oldRes.ok
        ? await safeJson<{ files?: { id: string }[] }>(oldRes)
        : { files: [] };
      const oldFolderId = oldData.files?.[0]?.id;
      if (oldFolderId) {
        const moveRes = await fetchWithTimeout(
          `https://www.googleapis.com/drive/v3/files/${oldFolderId}?addParents=${encodeURIComponent(
            targetParentId
          )}&removeParents=${encodeURIComponent(oldParentId)}&fields=id`,
          {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(
              params.description ? { description: params.description } : {}
            ),
          }
        );
        checkGoogleApiUnauthorized(moveRes);
        if (moveRes.ok) {
          resolvedFolderId = oldFolderId;
          break;
        }
      }
    }
  } else if (
    params.description &&
    existingTargetData.files?.[0]?.description !== params.description
  ) {
    await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files/${resolvedFolderId}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ description: params.description }),
    }).catch(() => null);
  }

  if (!resolvedFolderId) {
    const createRes = await fetchWithTimeout(
      'https://www.googleapis.com/drive/v3/files?fields=id,name',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: params.uidFolderName,
          mimeType: 'application/vnd.google-apps.folder',
          parents: [targetParentId],
          ...(params.description ? { description: params.description } : {}),
        }),
      }
    );
    checkGoogleApiUnauthorized(createRes);
    const created = await safeJson<{ id?: string; error?: { message?: string } }>(createRes);
    if (!createRes.ok || !created.id) {
      throw new Error(
        created.error?.message || `Failed to create UID folder "${params.uidFolderName}"`
      );
    }
    resolvedFolderId = created.id;
  }

  params.folderCache?.set(targetCacheKey, resolvedFolderId);
  return resolvedFolderId;
}

export async function reconcileAndDeduplicateDriveFolderTree(
  rootFolderId: string
): Promise<{ mergedGroups: number; movedItems: number; trashedDuplicates: number }> {
  const token = requireWorkspaceToken();
  const stats = { mergedGroups: 0, movedItems: 0, trashedDuplicates: 0 };

  const dedupeParent = async (parentId: string, depth: number) => {
    if (depth > 3) return;
    const q = encodeURIComponent(
      `'${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`
    );
    const listRes = await fetchWithTimeout(
      `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=200&orderBy=createdTime asc&fields=files(id,name,ownedByMe)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    checkGoogleApiUnauthorized(listRes);
    if (!listRes.ok) return;
    const data = await safeJson<{ files?: { id: string; name: string; ownedByMe?: boolean }[] }>(listRes);
    const groups = new Map<string, { id: string; name: string; ownedByMe?: boolean }[]>();
    for (const f of data.files || []) {
      const key = (f.name || '').trim();
      if (!key) continue;
      const arr = groups.get(key) || [];
      arr.push(f);
      groups.set(key, arr);
    }

    for (const [folderName, list] of groups.entries()) {
      // Keep owner-owned or oldest folder as canonical
      const sorted = [...list].sort((a, b) => Number(Boolean(b.ownedByMe)) - Number(Boolean(a.ownedByMe)));
      const canonical = sorted[0];
      if (sorted.length > 1) {
        stats.mergedGroups += 1;
        for (let i = 1; i < sorted.length; i++) {
          const dup = sorted[i];
          const childQ = encodeURIComponent(`'${dup.id}' in parents and trashed=false`);
          const childRes = await fetchWithTimeout(
            `https://www.googleapis.com/drive/v3/files?q=${childQ}&pageSize=200&fields=files(id)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (childRes.ok) {
            const childData = await safeJson<{ files?: { id: string }[] }>(childRes);
            for (const ch of childData.files || []) {
              const mv = await fetchWithTimeout(
                `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(ch.id)}?addParents=${encodeURIComponent(
                  canonical.id
                )}&removeParents=${encodeURIComponent(dup.id)}&supportsAllDrives=true&fields=id`,
                { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } }
              );
              if (mv.ok) stats.movedItems += 1;
            }
          }
          const trashRes = await fetchWithTimeout(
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
          }
        }
      }
      if (['Users', 'BASIC', 'PRO', 'ELITE', 'Admin', 'Contributor', 'Public'].includes(folderName)) {
        await dedupeParent(canonical.id, depth + 1);
      }
    }
  };

  await dedupeParent(rootFolderId, 0);
  return stats;
}

export async function upsertEncryptedDriveFile(
  folderId: string,
  encryptedFileName: string,
  blob: Blob
): Promise<{ id: string; webViewLink?: string; name: string }> {
  const token = requireWorkspaceToken();
  const safeName = encryptedFileName.replace(/'/g, "\\'");
  const q = encodeURIComponent(
    `'${folderId}' in parents and name='${safeName}' and trashed=false`
  );
  const searchRes = await fetchWithTimeout(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,webViewLink)&pageSize=1`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  checkGoogleApiUnauthorized(searchRes);
  const searchData = searchRes.ok
    ? await safeJson<{ files?: { id: string; name: string; webViewLink?: string }[] }>(searchRes)
    : { files: [] };
  const existing = searchData.files?.[0];
  if (existing?.id) {
    const patchRes = await fetchWithTimeout(
      `https://www.googleapis.com/upload/drive/v3/files/${existing.id}?uploadType=media&fields=id,name,webViewLink`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/octet-stream',
        },
        body: blob,
      },
      60000
    );
    checkGoogleApiUnauthorized(patchRes);
    const updated = await safeJson<{ id?: string; name?: string; webViewLink?: string; error?: { message?: string } }>(patchRes);
    if (patchRes.ok && updated.id) {
      return {
        id: updated.id,
        name: updated.name || encryptedFileName,
        webViewLink: updated.webViewLink,
      };
    }
  }
  const encFile = new File([blob], encryptedFileName, { type: 'application/octet-stream' });
  return uploadFileToDriveFolder(encFile, folderId);
}

// --- GOOGLE DOCS (Created strictly inside ASAN-user-content) ---
export async function exportNoteToGoogleDoc(
  title: string,
  plainTextBody: string,
  folderId?: string
): Promise<{ documentId: string; url: string }> {
  const token = requireWorkspaceToken();
  const targetFolderId = folderId || (await ensureAppDriveFolder()).id;
  const createdDoc = await createDriveWorkspaceFile(
    title,
    'application/vnd.google-apps.document',
    targetFolderId
  );

  const documentId = createdDoc.id;
  if (plainTextBody.trim().length > 0) {
    const updateRes = await fetchWithTimeout(
      `https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: [
            {
              insertText: {
                location: { index: 1 },
                text: plainTextBody,
              },
            },
          ],
        }),
      }
    );
    checkGoogleApiUnauthorized(updateRes);
    if (!updateRes.ok) {
      const errData = await safeJson<{ error?: { message?: string } }>(updateRes);
      throw new Error(errData.error?.message || 'Created Doc inside ASAN-user-content but failed to insert text');
    }
  }

  return {
    documentId,
    url: createdDoc.webViewLink || `https://docs.google.com/document/d/${documentId}/edit`,
  };
}

// --- GOOGLE SHEETS (Tasks Export & Schedule Sync — strictly inside ASAN-user-content) ---
export async function exportRowsToGoogleSheet(
  title: string,
  headers: string[],
  rows: (string | number)[][],
  folderId?: string
): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> {
  const token = requireWorkspaceToken();
  const targetFolderId = folderId || (await ensureAppDriveFolder()).id;
  const createdFile = await createDriveWorkspaceFile(
    title,
    'application/vnd.google-apps.spreadsheet',
    targetFolderId
  );

  const spreadsheetId = createdFile.id;
  const metaRes = await fetchWithTimeout(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=spreadsheetUrl,sheets.properties.title`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const sheetData = metaRes.ok
    ? await safeJson<{ spreadsheetUrl?: string; sheets?: { properties?: { title?: string } }[] }>(metaRes)
    : {};
  const firstSheetTitle = sheetData.sheets?.[0]?.properties?.title || 'Sheet1';
  const values = [headers, ...rows];

  const writeRes = await fetchWithTimeout(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      `${firstSheetTitle}!A1`
    )}:append?valueInputOption=USER_ENTERED`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values }),
    }
  );
  if (!writeRes.ok) {
    const errData = await safeJson<{ error?: { message?: string } }>(writeRes);
    throw new Error(errData.error?.message || 'Created spreadsheet inside ASAN-user-content but failed to write rows');
  }

  return {
    spreadsheetId,
    spreadsheetUrl:
      sheetData.spreadsheetUrl ||
      createdFile.webViewLink ||
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
  };
}

export async function syncScheduleToGoogleSheet(
  existingSheetId: string,
  scheduleRows: (string | number)[][],
  folderId?: string
): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> {
  const token = requireWorkspaceToken();
  const targetFolderId = folderId || (await ensureAppDriveFolder()).id;
  const headers = [
    'Date (YYYY-MM-DD)',
    'Time (HH:MM)',
    'Category',
    'Title / Subject',
    'Details / Duration',
    'Meet Link',
  ];

  let spreadsheetId = existingSheetId;
  let sheetTitle = 'Schedule';
  let spreadsheetUrl = spreadsheetId
    ? `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`
    : '';

  if (spreadsheetId) {
    const checkDriveRes = await fetchWithTimeout(
      `https://www.googleapis.com/drive/v3/files/${spreadsheetId}?fields=id,trashed,parents`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const driveMeta = checkDriveRes.ok
      ? await safeJson<{ trashed?: boolean; parents?: string[] }>(checkDriveRes)
      : null;
    const inAppFolder =
      driveMeta &&
      !driveMeta.trashed &&
      Array.isArray(driveMeta.parents) &&
      driveMeta.parents.includes(targetFolderId);

    if (inAppFolder) {
      const metaRes = await fetchWithTimeout(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=spreadsheetUrl,sheets.properties.title`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (metaRes.ok) {
        const meta = await safeJson<{ spreadsheetUrl?: string; sheets?: { properties?: { title?: string } }[] }>(metaRes);
        spreadsheetUrl = meta.spreadsheetUrl || spreadsheetUrl;
        sheetTitle = meta.sheets?.[0]?.properties?.title || 'Schedule';
      } else {
        spreadsheetId = '';
      }
    } else {
      spreadsheetId = '';
    }
  }

  if (!spreadsheetId) {
    const createdFile = await createDriveWorkspaceFile(
      'ASAN-user-content Schedule',
      'application/vnd.google-apps.spreadsheet',
      targetFolderId
    );
    spreadsheetId = createdFile.id;
    spreadsheetUrl =
      createdFile.webViewLink ||
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;

    const metaRes = await fetchWithTimeout(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=spreadsheetUrl,sheets(properties(sheetId,title))`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (metaRes.ok) {
      const meta = await safeJson<{
        spreadsheetUrl?: string;
        sheets?: { properties?: { sheetId?: number; title?: string } }[];
      }>(metaRes);
      spreadsheetUrl = meta.spreadsheetUrl || spreadsheetUrl;
      const firstProps = meta.sheets?.[0]?.properties;
      if (firstProps && firstProps.title !== 'Schedule') {
        await fetchWithTimeout(
          `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              requests: [
                {
                  updateSheetProperties: {
                    properties: { sheetId: firstProps.sheetId, title: 'Schedule' },
                    fields: 'title',
                  },
                },
              ],
            }),
          }
        ).catch(() => {});
      }
    }
    sheetTitle = 'Schedule';
  }

  await fetchWithTimeout(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      `${sheetTitle}!A1:F500`
    )}:clear`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  const writeRes = await fetchWithTimeout(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      `${sheetTitle}!A1`
    )}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: [headers, ...scheduleRows] }),
    }
  );
  if (!writeRes.ok) {
    const err = await safeJson<{ error?: { message?: string } }>(writeRes);
    throw new Error(err.error?.message || 'Failed to sync schedule rows to Sheet');
  }

  return { spreadsheetId, spreadsheetUrl };
}

export async function pullScheduleFromGoogleSheet(
  spreadsheetId: string
): Promise<
  {
    eventDate: string;
    eventTime: string;
    category: string;
    title: string;
    notes: string;
    meetLink: string;
  }[]
> {
  const token = requireWorkspaceToken();
  const metaRes = await fetchWithTimeout(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties.title`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  checkGoogleApiUnauthorized(metaRes);
  const meta = await safeJson<{ sheets?: { properties?: { title?: string } }[]; error?: { message?: string } }>(metaRes);
  if (!metaRes.ok) {
    throw new Error(meta.error?.message || 'Could not access Schedule Sheet');
  }
  const sheetTitle = meta.sheets?.[0]?.properties?.title || 'Schedule';

  const valRes = await fetchWithTimeout(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      `${sheetTitle}!A2:F500`
    )}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  checkGoogleApiUnauthorized(valRes);
  const valData = await safeJson<{ values?: string[][]; error?: { message?: string } }>(valRes);
  if (!valRes.ok) {
    throw new Error(valData.error?.message || 'Failed to read rows from Schedule Sheet');
  }

  const rows: string[][] = valData.values || [];
  return rows
    .filter((r) => r[0] && r[3])
    .map((r) => ({
      eventDate: String(r[0]).trim(),
      eventTime: String(r[1] || '09:00').trim(),
      category: String(r[2] || 'study').trim().toLowerCase(),
      title: String(r[3]).trim(),
      notes: String(r[4] || '').trim(),
      meetLink: String(r[5] || '').trim(),
    }));
}

// --- GOOGLE SHEETS MASTER EXAM BLUEPRINT ("master" -> "test_dates" inside ASAN-user-content) ---
// Exact 3-row x 4-column layout per card:
// Row 1: [Marks Scored (opt), Syllabus[], Subject, Question Paper]
// Row 2: [Total Marks, Date, Paper Code, Answer Sheet]
// Row 3: [Percentage, Time, Type, Corrected Answer Sheet]
export async function syncMasterExamSheet(
  cards: ExamBlueprintItem[],
  folderId?: string
): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> {
  const token = requireWorkspaceToken();
  const targetFolderId = folderId || (await ensureAppDriveFolder()).id;

  const q = encodeURIComponent(
    `'${targetFolderId}' in parents and mimeType='application/vnd.google-apps.spreadsheet' and name='master' and trashed=false`
  );
  const searchRes = await fetchWithTimeout(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,webViewLink)&pageSize=1`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const searchData = searchRes.ok
    ? await safeJson<{ files?: { id: string }[] }>(searchRes)
    : { files: [] };
  let spreadsheetId = searchData.files?.[0]?.id;
  let spreadsheetUrl = spreadsheetId
    ? `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`
    : '';

  if (!spreadsheetId) {
    const createdFile = await createDriveWorkspaceFile(
      'master',
      'application/vnd.google-apps.spreadsheet',
      targetFolderId
    );
    spreadsheetId = createdFile.id;
    spreadsheetUrl =
      createdFile.webViewLink ||
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;

    const metaRes = await fetchWithTimeout(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=spreadsheetUrl,sheets(properties(sheetId,title))`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (metaRes.ok) {
      const meta = await safeJson<{
        spreadsheetUrl?: string;
        sheets?: { properties?: { sheetId?: number; title?: string } }[];
      }>(metaRes);
      spreadsheetUrl = meta.spreadsheetUrl || spreadsheetUrl;
      const firstProps = meta.sheets?.[0]?.properties;
      if (firstProps && firstProps.title !== 'test_dates') {
        await fetchWithTimeout(
          `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              requests: [
                {
                  updateSheetProperties: {
                    properties: { sheetId: firstProps.sheetId, title: 'test_dates' },
                    fields: 'title',
                  },
                },
              ],
            }),
          }
        ).catch(() => {});
      }
    }
  } else {
    const metaRes = await fetchWithTimeout(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=spreadsheetUrl,sheets.properties.title`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const meta = await safeJson<{
      spreadsheetUrl?: string;
      sheets?: { properties?: { title?: string } }[];
    }>(metaRes);
    if (metaRes.ok) {
      spreadsheetUrl = meta.spreadsheetUrl || spreadsheetUrl;
      const hasTab = (meta.sheets || []).some(
        (s) => s.properties?.title === 'test_dates'
      );
      if (!hasTab) {
        await fetchWithTimeout(
          `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              requests: [{ addSheet: { properties: { title: 'test_dates' } } }],
            }),
          }
        );
      }
    }
  }

  await fetchWithTimeout(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      'test_dates!A1:D600'
    )}:clear`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  const values: (string | number)[][] = [];
  for (const c of cards) {
    const pct =
      c.marksScored !== null && c.marksScored !== undefined && c.totalMarks > 0
        ? `${((c.marksScored / c.totalMarks) * 100).toFixed(1)}%`
        : c.percentage || '';
    values.push([
      c.marksScored !== null && c.marksScored !== undefined ? c.marksScored : '',
      c.syllabus.join(', '),
      c.subject,
      c.questionPaperUrl || '',
    ]);
    values.push([c.totalMarks, c.examDate, c.paperCode, c.answerSheetUrl || '']);
    values.push([pct, c.examTime, c.examType, c.correctedAnswerSheetUrl || '']);
  }

  if (values.length > 0) {
    const writeRes = await fetchWithTimeout(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
        'test_dates!A1'
      )}?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values }),
      }
    );
    if (!writeRes.ok) {
      const err = await safeJson<{ error?: { message?: string } }>(writeRes);
      throw new Error(err.error?.message || 'Failed to write rows to master -> test_dates');
    }
  }

  return { spreadsheetId: spreadsheetId!, spreadsheetUrl };
}

export async function pullMasterExamSheet(folderId?: string): Promise<
  Omit<ExamBlueprintItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'>[]
> {
  const token = requireWorkspaceToken();
  const targetFolderId = folderId || (await ensureAppDriveFolder()).id;
  const q = encodeURIComponent(
    `'${targetFolderId}' in parents and mimeType='application/vnd.google-apps.spreadsheet' and name='master' and trashed=false`
  );
  const searchRes = await fetchWithTimeout(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)&pageSize=1`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const searchData = searchRes.ok
    ? await safeJson<{ files?: { id: string }[] }>(searchRes)
    : { files: [] };
  const spreadsheetId = searchData.files?.[0]?.id;
  if (!spreadsheetId) {
    throw new Error('Google Sheet named "master" not found inside ASAN-user-content. Sync cards first to create it.');
  }

  const valRes = await fetchWithTimeout(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      'test_dates!A1:D600'
    )}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const valData = await safeJson<{ values?: string[][]; error?: { message?: string } }>(valRes);
  if (!valRes.ok) {
    throw new Error(valData.error?.message || 'Could not read "test_dates" sheet inside "master"');
  }

  const rawRows: string[][] = valData.values || [];
  const cleanRows = rawRows.filter((r) => r.some((cell) => String(cell || '').trim() !== ''));
  const cards: Omit<ExamBlueprintItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'>[] = [];

  for (let i = 0; i + 2 < cleanRows.length; i += 3) {
    const r1 = cleanRows[i];
    const r2 = cleanRows[i + 1];
    const r3 = cleanRows[i + 2];
    const marksRaw = String(r1[0] || '').trim();
    const totalRaw = Number(r2[0] || 100);
    const totalMarks = Number.isFinite(totalRaw) && totalRaw > 0 ? totalRaw : 100;
    const marksScored = marksRaw !== '' && Number.isFinite(Number(marksRaw)) ? Number(marksRaw) : null;
    const subject = String(r1[2] || '').trim();
    const paperCode = String(r2[2] || '').trim().toUpperCase();
    const examDate = String(r2[1] || '').trim();
    if (!subject || !examDate) continue;

    cards.push({
      paperCode,
      subject,
      examType: String(r3[2] || 'JEE Main').trim(),
      examDate,
      examTime: String(r3[1] || '09:00').trim(),
      totalMarks,
      marksScored,
      percentage:
        marksScored !== null
          ? `${((marksScored / totalMarks) * 100).toFixed(1)}%`
          : String(r3[0] || '').trim(),
      syllabus: String(r1[1] || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      questionPaperUrl: String(r1[3] || '').trim(),
      answerSheetUrl: String(r2[3] || '').trim(),
      correctedAnswerSheetUrl: String(r3[3] || '').trim(),
    });
  }

  return cards;
}

// --- GOOGLE MEET ---
export async function createGoogleMeetRoom(): Promise<{
  meetingUri: string;
  meetingCode: string;
  name: string;
}> {
  const token = requireWorkspaceToken();
  const res = await fetchWithTimeout('https://meet.googleapis.com/v2/spaces', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({}),
  });
  checkGoogleApiUnauthorized(res);
  const data = await safeJson<{
    meetingUri?: string;
    meetingCode?: string;
    name?: string;
    error?: { message?: string };
  }>(res);
  if (!res.ok || !data.meetingUri) {
    throw new Error(data.error?.message || 'Failed to create Google Meet study room');
  }
  return {
    meetingUri: data.meetingUri,
    meetingCode: data.meetingCode || '',
    name: data.name || '',
  };
}
