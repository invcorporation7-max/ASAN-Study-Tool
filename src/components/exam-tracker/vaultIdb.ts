import { openDB, type IDBPDatabase } from 'idb';
import { uploadWorkspaceVaultFile } from '../../lib/api';
import { examLedgerFetch } from '../../lib/examLedgerSync';
import {
  type AttachmentSlot,
  type CustomOptionsState,
  type ExamRecord,
  SLOT_META,
} from './types';

const DB_NAME = 'examledger-vault';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('exams')) {
          db.createObjectStore('exams', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('files')) {
          db.createObjectStore('files', { keyPath: 'fileId' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export interface StoredVaultBlob {
  fileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
  updatedAt: string;
}

export async function idbSaveExam(exam: ExamRecord): Promise<void> {
  const db = await getDb();
  await db.put('exams', exam);
}

export async function idbDeleteExam(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('exams', id);
}

export async function idbLoadAllExams(): Promise<ExamRecord[]> {
  const db = await getDb();
  return (await db.getAll('exams')) as ExamRecord[];
}

export async function idbReplaceAllExams(exams: ExamRecord[]): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('exams', 'readwrite');
  await tx.store.clear();
  for (const exam of exams) {
    await tx.store.put(exam);
  }
  await tx.done;
}

export async function idbSaveMeta<T>(key: string, value: T): Promise<void> {
  const db = await getDb();
  await db.put('meta', { key, value, updatedAt: new Date().toISOString() });
}

export async function idbLoadMeta<T>(key: string): Promise<T | null> {
  const db = await getDb();
  const row = (await db.get('meta', key)) as { value?: T } | undefined;
  return row?.value ?? null;
}

export async function idbSaveFileBlob(entry: StoredVaultBlob): Promise<void> {
  const db = await getDb();
  await db.put('files', entry);
}

export async function idbLoadFileBlob(fileId: string): Promise<StoredVaultBlob | null> {
  const db = await getDb();
  const found = (await db.get('files', fileId)) as StoredVaultBlob | undefined;
  return found ?? null;
}

export async function idbListFiles(): Promise<StoredVaultBlob[]> {
  const db = await getDb();
  return (await db.getAll('files')) as StoredVaultBlob[];
}

export function buildSlotFileName(examCode: string, slot: AttachmentSlot, originalName: string): string {
  const cleanCode = (examCode || 'EXAM').replace(/[^A-Za-z0-9_-]/g, '');
  const extMatch = /\.([a-zA-Z0-9]+)$/.exec(originalName || '');
  const ext = extMatch ? extMatch[1].toLowerCase() : 'pdf';
  return `${cleanCode}-${SLOT_META[slot].token}.${ext}`;
}

export async function saveAndUploadExamMaterial(params: {
  file: Blob;
  examCode: string;
  slot: AttachmentSlot;
  originalName: string;
  source: 'upload' | 'scan';
}): Promise<NonNullable<ExamRecord['qp']>> {
  const fileId = `el-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const fileName = buildSlotFileName(params.examCode, params.slot, params.originalName);
  const mimeType = params.file.type || 'application/pdf';

  await idbSaveFileBlob({
    fileId,
    fileName,
    mimeType,
    sizeBytes: params.file.size,
    blob: params.file,
    updatedAt: new Date().toISOString(),
  });

  let remoteUrl = `/api/exam-ledger/files/${encodeURIComponent(fileId)}`;
  try {
    const fd = new FormData();
    fd.append('fileId', fileId);
    fd.append('desiredFileName', fileName);
    fd.append('file', new File([params.file], fileName, { type: mimeType }));
    const res = await examLedgerFetch('/api/exam-ledger/files/upload', {
      method: 'POST',
      body: fd,
    });
    if (res && res.ok) {
      const json = (await res.json()) as { url?: string };
      if (json.url) remoteUrl = json.url;
    }
  } catch {
    // offline first: local IndexedDB blob remains immediately available
  }

  return {
    fileId,
    fileName,
    mimeType,
    sizeBytes: params.file.size,
    url: remoteUrl,
    uploadedAt: new Date().toISOString(),
    source: params.source,
  };
}

export async function getFileBlobOfflineFirst(
  ref: NonNullable<ExamRecord['qp']>
): Promise<{ blob: Blob; fileName: string; mimeType: string }> {
  const local = await idbLoadFileBlob(ref.fileId);
  if (local) {
    return { blob: local.blob, fileName: ref.fileName || local.fileName, mimeType: ref.mimeType || local.mimeType };
  }
  const resp = await examLedgerFetch(ref.url);
  if (!resp || !resp.ok) {
    throw new Error('Unable to load attachment file.');
  }
  const blob = await resp.blob();
  await idbSaveFileBlob({
    fileId: ref.fileId,
    fileName: ref.fileName,
    mimeType: ref.mimeType || blob.type || 'application/octet-stream',
    sizeBytes: blob.size,
    blob,
    updatedAt: new Date().toISOString(),
  });
  return { blob, fileName: ref.fileName, mimeType: ref.mimeType || blob.type };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function shareMaterialFile(
  ref: NonNullable<ExamRecord['qp']>,
  examTitle: string
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const loaded = await getFileBlobOfflineFirst(ref);
  const file = new File([loaded.blob], loaded.fileName, {
    type: loaded.mimeType || 'application/pdf',
  });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    typeof navigator.share === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: loaded.fileName,
        text: `${examTitle} — ${loaded.fileName}`,
        files: [file],
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  triggerBlobDownload(loaded.blob, loaded.fileName);
  if (typeof navigator !== 'undefined' && navigator.clipboard && ref.url) {
    try {
      const fullUrl = ref.url.startsWith('http')
        ? ref.url
        : `${window.location.origin}${ref.url}`;
      await navigator.clipboard.writeText(fullUrl);
    } catch {
      // clipboard optional
    }
  }
  return 'downloaded';
}

// --- MULTI-FORMAT LEDGER SERIALIZERS & MASTER FOLDER EXPORTER (TXT / XML / JSON / CSV) ---

export type ExamExportFormat = 'txt' | 'xml' | 'json' | 'csv';

function escapeXml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function serializeExamLedgerRecords(
  format: ExamExportFormat,
  exams: ExamRecord[],
  options?: CustomOptionsState
): { content: string; mimeType: string; extension: ExamExportFormat } {
  if (format === 'json') {
    return {
      content: JSON.stringify(
        {
          app: 'ExamLedger (ASAN v1.13)',
          exportedAt: new Date().toISOString(),
          totalExams: exams.length,
          exams,
          options: options || null,
        },
        null,
        2
      ),
      mimeType: 'application/json',
      extension: 'json',
    };
  }

  if (format === 'csv') {
    const header = [
      'Code',
      'Name',
      'Board',
      'Scope',
      'Classes',
      'Subjects',
      'Date',
      'Time',
      'ReadingMins',
      'WritingMins',
      'Phase',
      'Mode',
      'Centre',
      'FullMarks',
      'MarksScored',
      'Percentage',
      'Syllabus',
      'Notes',
    ].join(',');
    const rows = exams.map((e) => {
      const pct =
        e.fullMarks && e.marksScored !== null
          ? ((e.marksScored / e.fullMarks) * 100).toFixed(1)
          : '';
      return [
        e.code,
        e.name,
        e.typeBoard,
        e.typeScope,
        e.class.join('; '),
        e.subject.join('; '),
        e.date,
        e.time,
        e.readingTime,
        e.writingTime,
        e.statusPhase,
        e.statusMode,
        e.centre,
        e.fullMarks ?? '',
        e.marksScored ?? '',
        pct,
        e.syllabus.join('; '),
        e.notes,
      ]
        .map(escapeCsvCell)
        .join(',');
    });
    return {
      content: [header, ...rows].join('\r\n'),
      mimeType: 'text/csv',
      extension: 'csv',
    };
  }

  if (format === 'xml') {
    const recordsXml = exams
      .map(
        (e) => `  <exam id="${escapeXml(e.id)}" code="${escapeXml(e.code)}">
    <name>${escapeXml(e.name)}</name>
    <typeBoard>${escapeXml(e.typeBoard)}</typeBoard>
    <typeScope>${escapeXml(e.typeScope)}</typeScope>
    <classes>${e.class.map((c) => `<class>${escapeXml(c)}</class>`).join('')}</classes>
    <subjects>${e.subject.map((s) => `<subject>${escapeXml(s)}</subject>`).join('')}</subjects>
    <date>${escapeXml(e.date)}</date>
    <time>${escapeXml(e.time)}</time>
    <readingMinutes>${e.readingTime}</readingMinutes>
    <writingMinutes>${e.writingTime}</writingMinutes>
    <statusPhase>${escapeXml(e.statusPhase)}</statusPhase>
    <statusMode>${escapeXml(e.statusMode)}</statusMode>
    <centre>${escapeXml(e.centre)}</centre>
    <fullMarks>${e.fullMarks ?? ''}</fullMarks>
    <marksScored>${e.marksScored ?? ''}</marksScored>
    <syllabus>${e.syllabus.map((ch) => `<chapter>${escapeXml(ch)}</chapter>`).join('')}</syllabus>
    <notes>${escapeXml(e.notes)}</notes>
  </exam>`
      )
      .join('\n');
    return {
      content: `<?xml version="1.0" encoding="UTF-8"?>\n<examLedger app="ASAN-Study_tool" version="v1.13" exportedAt="${escapeXml(new Date().toISOString())}">\n${recordsXml}\n</examLedger>\n`,
      mimeType: 'application/xml',
      extension: 'xml',
    };
  }

  // Plain-text (.txt)
  const lines: string[] = [
    'EXAMLEDGER — ASAN STUDY WORKSPACE EXPORT',
    `Exported: ${new Date().toISOString()}`,
    `Records: ${exams.length}`,
    '============================================================',
  ];
  for (const e of exams) {
    const pct =
      e.fullMarks && e.marksScored !== null
        ? `${e.marksScored}/${e.fullMarks} (${((e.marksScored / e.fullMarks) * 100).toFixed(1)}%)`
        : 'Pending';
    lines.push(`[${e.code}] ${e.name}`);
    lines.push(`  Type: ${e.type} | Classes: ${e.class.join(', ')} | Subjects: ${e.subject.join(', ')}`);
    lines.push(`  Schedule: ${e.date} ${e.time} (${e.readingTime}m read + ${e.writingTime}m write) | ${e.status}`);
    lines.push(`  Centre: ${e.centre} | Score: ${pct}`);
    if (e.syllabus.length) lines.push(`  Syllabus: ${e.syllabus.join(', ')}`);
    if (e.notes) lines.push(`  Notes: ${e.notes}`);
    lines.push('------------------------------------------------------------');
  }
  return {
    content: lines.join('\n'),
    mimeType: 'text/plain',
    extension: 'txt',
  };
}

export async function exportExamLedgerToMasterAndLocal(params: {
  format: ExamExportFormat;
  exams: ExamRecord[];
  options: CustomOptionsState;
  isSignedIn: boolean;
  saveToMasterDrive: boolean;
}): Promise<{ fileName: string; savedToMaster: boolean; masterPath?: string }> {
  const { content, mimeType, extension } = serializeExamLedgerRecords(
    params.format,
    params.exams,
    params.options
  );
  const stamp = new Date().toISOString().slice(0, 10);
  const fileName = `ExamLedger-${stamp}.${extension}`;
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });

  if (params.saveToMasterDrive && params.isSignedIn) {
    const file = new File([blob], fileName, { type: mimeType });
    const res = await uploadWorkspaceVaultFile(file, 'exam_sheet');
    return {
      fileName,
      savedToMaster: true,
      masterPath: res.status.masterFolderPath || 'ASAN-Master-Folder',
    };
  }

  triggerBlobDownload(blob, fileName);
  return { fileName, savedToMaster: false };
}
