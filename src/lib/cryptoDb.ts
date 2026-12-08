import crypto from 'crypto';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

const ENC_PREFIX = 'enc:v1:';

let cachedKey: Buffer | null = null;

function getEncryptionKey(): Buffer {
  if (cachedKey) return cachedKey;
  const seed =
    process.env.DATA_ENCRYPTION_KEY?.trim() ||
    process.env.SESSION_SECRET?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    `asan-study-${(firebaseConfig as { projectId?: string }).projectId || 'workspace'}-at-rest`;
  const salt = `asan-aes256-gcm-${(firebaseConfig as { projectId?: string }).projectId || 'default'}`;
  cachedKey = crypto.scryptSync(seed, salt, 32);
  return cachedKey;
}

export function isEncryptedValue(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith(ENC_PREFIX);
}

export function encryptText(plain: string | null | undefined): string {
  if (plain === null || plain === undefined || plain === '') return '';
  const str = String(plain);
  if (str.startsWith(ENC_PREFIX)) return str;
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(str, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ENC_PREFIX}${iv.toString('base64url')}:${tag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

export function decryptText(stored: string | null | undefined): string {
  if (stored === null || stored === undefined || stored === '') return '';
  const str = String(stored);
  if (!str.startsWith(ENC_PREFIX)) return str;
  try {
    const body = str.slice(ENC_PREFIX.length);
    const parts = body.split(':');
    if (parts.length !== 3) return str;
    const [ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, 'base64url');
    const tag = Buffer.from(tagB64, 'base64url');
    const data = Buffer.from(dataB64, 'base64url');
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

export interface EncryptedJsonBox {
  _enc: string;
}

export function encryptJsonBox<T>(value: T): EncryptedJsonBox {
  return {
    _enc: encryptText(JSON.stringify(value)),
  };
}

export function encryptNullableJsonBox<T>(
  value: T | null | undefined
): EncryptedJsonBox | null {
  if (value === null || value === undefined) return null;
  return encryptJsonBox(value);
}

export function decryptJsonBox<T>(stored: unknown, fallback: T): T {
  if (stored === null || stored === undefined) return fallback;
  if (
    typeof stored === 'object' &&
    !Array.isArray(stored) &&
    '_enc' in stored &&
    typeof (stored as EncryptedJsonBox)._enc === 'string'
  ) {
    const raw = decryptText((stored as EncryptedJsonBox)._enc);
    if (!raw) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  if (typeof stored === 'string') {
    const dec = decryptText(stored);
    if (!dec) return fallback;
    try {
      return JSON.parse(dec) as T;
    } catch {
      return fallback;
    }
  }
  return stored as T;
}
