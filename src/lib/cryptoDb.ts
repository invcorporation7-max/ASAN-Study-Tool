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

const BIN_ENC_MAGIC = Buffer.from('ASANENC1:', 'ascii'); // 9 bytes

export function isEncryptedBuffer(buf: Buffer | Uint8Array | null | undefined): boolean {
  if (!buf || buf.length < BIN_ENC_MAGIC.length + 12 + 16) return false;
  return Buffer.from(buf.subarray(0, BIN_ENC_MAGIC.length)).equals(BIN_ENC_MAGIC);
}

/**
 * Encrypt raw binary bytes using AES-256-GCM:
 * [9B magic "ASANENC1:"][12B IV][16B AuthTag][N bytes ciphertext]
 */
export function encryptBuffer(plain: Buffer | Uint8Array): Buffer {
  const input = Buffer.isBuffer(plain) ? plain : Buffer.from(plain);
  if (isEncryptedBuffer(input)) return input;
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(input), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([BIN_ENC_MAGIC, iv, tag, ciphertext]);
}

/**
 * Decrypt AES-256-GCM binary envelope if prefixed with ASANENC1:, else pass through unchanged (for legacy files).
 */
export function decryptBuffer(stored: Buffer | Uint8Array): Buffer {
  const buf = Buffer.isBuffer(stored) ? stored : Buffer.from(stored);
  if (!isEncryptedBuffer(buf)) return buf;
  const ivStart = BIN_ENC_MAGIC.length;
  const tagStart = ivStart + 12;
  const dataStart = tagStart + 16;
  const iv = buf.subarray(ivStart, tagStart);
  const tag = buf.subarray(tagStart, dataStart);
  const ciphertext = buf.subarray(dataStart);
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function encryptSnapshotJson(payload: unknown): Buffer {
  return encryptBuffer(Buffer.from(JSON.stringify(payload, null, 2), 'utf8'));
}

export const APD_FILE_PREFIX = 'APD-';
const BASE32_ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';

function encodeBase32Lower(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (let i = 0; i < buf.length; i++) {
    value = (value << 8) | buf[i];
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

function decodeBase32Lower(str: string): Buffer {
  const clean = str.trim().toLowerCase();
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) throw new Error('Invalid base32 character');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/**
 * Encrypt a filename into APD-<lowercase_base32_aes_gcm> so filenames stored in
 * ASAN-Master-Folder are encrypted and always start with "APD-".
 */
export function encryptMasterDriveFileName(
  plainFileName: string,
  opts: { deterministic?: boolean } = { deterministic: true }
): string {
  const clean = (plainFileName || 'file.dat').trim() || 'file.dat';
  if (clean.startsWith(APD_FILE_PREFIX)) return clean;
  const key = getEncryptionKey();
  const iv = opts.deterministic
    ? crypto
        .createHmac('sha256', key)
        .update(`apd-name:${clean}`)
        .digest()
        .subarray(0, 12)
    : crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  const payload = Buffer.concat([iv, tag, ciphertext]);
  return `${APD_FILE_PREFIX}${encodeBase32Lower(payload)}`;
}

export function decryptMasterDriveFileName(storedName: string): string {
  const clean = (storedName || '').trim();
  if (!clean.startsWith(APD_FILE_PREFIX)) return clean;
  try {
    const body = clean.slice(APD_FILE_PREFIX.length);
    const buf = decodeBase32Lower(body);
    if (buf.length < 12 + 16 + 1) return clean;
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const ciphertext = buf.subarray(28);
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return plain.toString('utf8');
  } catch {
    return clean;
  }
}


