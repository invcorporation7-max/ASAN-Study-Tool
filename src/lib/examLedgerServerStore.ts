import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getExamLedgerBucketName, getSupabaseServerClient } from './supabaseServer.ts';

const DATA_ROOT = path.resolve(process.cwd(), '.examledger-data');
const UPLOADS_ROOT = path.resolve(DATA_ROOT, 'uploads');
const STORE_JSON_PATH = path.resolve(DATA_ROOT, 'store.json');

interface LocalLedgerStore {
  exams: Record<string, unknown>[];
  metadata: Record<string, unknown>;
  studyLogs: Record<string, unknown>[];
  studySessions: Record<string, unknown>[];
}

const MEMORY_BOARDS = new Map<string, { room_id: string; title: string; state: unknown; updated_at: string }>();

function ensureLocalDirs() {
  if (!fs.existsSync(DATA_ROOT)) {
    fs.mkdirSync(DATA_ROOT, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_ROOT)) {
    fs.mkdirSync(UPLOADS_ROOT, { recursive: true });
  }
}

function readLocalStore(): LocalLedgerStore {
  ensureLocalDirs();
  if (!fs.existsSync(STORE_JSON_PATH)) {
    return { exams: [], metadata: {}, studyLogs: [], studySessions: [] };
  }
  try {
    const raw = fs.readFileSync(STORE_JSON_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<LocalLedgerStore>;
    return {
      exams: Array.isArray(parsed.exams) ? parsed.exams : [],
      metadata: parsed.metadata && typeof parsed.metadata === 'object' ? parsed.metadata : {},
      studyLogs: Array.isArray(parsed.studyLogs) ? parsed.studyLogs : [],
      studySessions: Array.isArray(parsed.studySessions) ? parsed.studySessions : [],
    };
  } catch {
    return { exams: [], metadata: {}, studyLogs: [], studySessions: [] };
  }
}

function writeLocalStore(store: LocalLedgerStore) {
  ensureLocalDirs();
  fs.writeFileSync(STORE_JSON_PATH, JSON.stringify(store, null, 2), 'utf-8');
}

function userScopedKey(userId: number | string | null | undefined, base: string): string {
  const clean = String(userId || 'global').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${clean}__${base}`;
}

export async function getExamLedgerStorageMode(): Promise<'supabase' | 'local-json'> {
  return getSupabaseServerClient() ? 'supabase' : 'local-json';
}

export async function listLedgerExams(userId: number | string | null): Promise<Record<string, unknown>[]> {
  const sb = getSupabaseServerClient();
  const scopePrefix = userId ? `u${userId}:` : '';
  if (sb) {
    try {
      const { data, error } = await sb
        .from('exam_records')
        .select('*')
        .order('updated_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        const filtered = (userId
          ? data.filter((r) => String(r.id || '').startsWith(scopePrefix) || !String(r.id || '').includes(':'))
          : data
        ).filter((r) => !String(r.id || '').startsWith('seed-exam-'));
        return filtered.map((row) => ({
          id: String(row.id),
          name: String(row.name || ''),
          class: Array.isArray(row.class_list) ? row.class_list : [],
          typeBoard: String(row.type_board || ''),
          typeScope: String(row.type_scope || ''),
          type: String(row.exam_type || ''),
          code: String(row.code || ''),
          subject: Array.isArray(row.subject_list) ? row.subject_list : [],
          date: String(row.exam_date || ''),
          time: String(row.exam_time || ''),
          readingTime: Number(row.reading_time ?? 15),
          writingTime: Number(row.writing_time ?? 180),
          statusPhase: String(row.status_phase || 'UPCOMING'),
          statusMode: String(row.status_mode || 'ONLINE'),
          status: String(row.status || 'UPCOMING ONLINE'),
          centre: String(row.centre || ''),
          fullMarks: row.full_marks ?? null,
          marksScored: row.marks_scored ?? null,
          syllabus: Array.isArray(row.syllabus) ? row.syllabus : [],
          qp: row.qp ?? null,
          as: row.as_file ?? null,
          cf: row.cf ?? null,
          ak: row.ak ?? null,
          reminderMinutesBefore: row.reminder_minutes_before ?? null,
          notes: String(row.notes || ''),
        }));
      }
    } catch {
      // fall through to local
    }
  }
  const store = readLocalStore();
  const nonSeed = store.exams.filter((r) => !String((r as { id?: string }).id || '').startsWith('seed-exam-'));
  if (!userId) return nonSeed;
  return nonSeed.filter((r) => {
    const owner = (r as { ownerUserId?: number | string }).ownerUserId;
    return owner === undefined || String(owner) === String(userId);
  });
}

export async function upsertLedgerExam(
  userId: number | string | null,
  exam: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const id = String(exam.id || crypto.randomUUID());
  const normalized: Record<string, unknown> = {
    ...exam,
    id,
    ownerUserId: userId ?? undefined,
    updatedAt: new Date().toISOString(),
  };

  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      await sb.from('exam_records').upsert({
        id,
        name: String(exam.name || ''),
        class_list: Array.isArray(exam.class) ? exam.class : [],
        type_board: String(exam.typeBoard || ''),
        type_scope: String(exam.typeScope || ''),
        exam_type: String(exam.type || ''),
        code: String(exam.code || ''),
        subject_list: Array.isArray(exam.subject) ? exam.subject : [],
        exam_date: String(exam.date || ''),
        exam_time: String(exam.time || ''),
        reading_time: Number(exam.readingTime ?? 15),
        writing_time: Number(exam.writingTime ?? 180),
        status_phase: String(exam.statusPhase || 'UPCOMING'),
        status_mode: String(exam.statusMode || 'ONLINE'),
        status: String(exam.status || ''),
        centre: String(exam.centre || ''),
        full_marks: exam.fullMarks ?? null,
        marks_scored: exam.marksScored ?? null,
        syllabus: Array.isArray(exam.syllabus) ? exam.syllabus : [],
        qp: exam.qp ?? null,
        as_file: exam.as ?? null,
        cf: exam.cf ?? null,
        ak: exam.ak ?? null,
        reminder_minutes_before: exam.reminderMinutesBefore ?? null,
        notes: String(exam.notes || ''),
        updated_at: new Date().toISOString(),
      });
    } catch {
      // keep local copy too
    }
  }

  const store = readLocalStore();
  const idx = store.exams.findIndex((item) => String(item.id) === id);
  if (idx >= 0) {
    store.exams[idx] = normalized;
  } else {
    store.exams.unshift(normalized);
  }
  writeLocalStore(store);
  return normalized;
}

export async function deleteLedgerExam(id: string): Promise<boolean> {
  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      await sb.from('exam_records').delete().eq('id', id);
    } catch {
      // ignore
    }
  }
  const store = readLocalStore();
  const before = store.exams.length;
  store.exams = store.exams.filter((item) => String(item.id) !== id);
  if (store.exams.length !== before) {
    writeLocalStore(store);
  }
  return true;
}

export async function getLedgerMetadata(userId: number | string | null): Promise<Record<string, unknown>> {
  const key = userId ? userScopedKey(userId, 'options') : 'global';
  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('custom_options')
        .select('*')
        .eq('id', key)
        .maybeSingle();
      if (!error && data) {
        return {
          customBoards: data.custom_boards || [],
          customCentres: data.custom_centres || [],
          customSubjects: data.custom_subjects || [],
          syllabusCatalog: data.syllabus_catalog || {},
          customPresets: data.custom_presets || [],
          syllabusTargets: data.syllabus_targets || [],
        };
      }
    } catch {
      // fallback
    }
  }
  const store = readLocalStore();
  const metaMap = store.metadata as Record<string, Record<string, unknown>>;
  return metaMap[key] || {};
}

export async function saveLedgerMetadata(
  userId: number | string | null,
  metadata: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const key = userId ? userScopedKey(userId, 'options') : 'global';
  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      await sb.from('custom_options').upsert({
        id: key,
        custom_boards: metadata.customBoards || [],
        custom_centres: metadata.customCentres || [],
        custom_subjects: metadata.customSubjects || [],
        syllabus_catalog: metadata.syllabusCatalog || {},
        custom_presets: metadata.customPresets || [],
        syllabus_targets: metadata.syllabusTargets || [],
        updated_at: new Date().toISOString(),
      });
    } catch {
      // fallback
    }
  }
  const store = readLocalStore();
  const metaMap = store.metadata as Record<string, Record<string, unknown>>;
  metaMap[key] = metadata;
  writeLocalStore(store);
  return metadata;
}

export async function listLedgerStudyLogs(): Promise<Record<string, unknown>[]> {
  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      const { data, error } = await sb.from('study_logs').select('*').order('date_iso', { ascending: false });
      if (!error && Array.isArray(data)) {
        return data.map((row) => ({
          dateIso: String(row.date_iso),
          minutesStudied: Number(row.minutes_studied || 0),
          sessions: Number(row.sessions || 0),
        }));
      }
    } catch {
      // fallback
    }
  }
  return readLocalStore().studyLogs;
}

export async function upsertLedgerStudyLog(entry: Record<string, unknown>): Promise<Record<string, unknown>> {
  const dateIso = String(entry.dateIso || new Date().toISOString().slice(0, 10));
  const normalized = {
    dateIso,
    minutesStudied: Number(entry.minutesStudied || 0),
    sessions: Number(entry.sessions || 0),
  };
  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      await sb.from('study_logs').upsert({
        date_iso: normalized.dateIso,
        minutes_studied: normalized.minutesStudied,
        sessions: normalized.sessions,
        updated_at: new Date().toISOString(),
      });
    } catch {
      // fallback
    }
  }
  const store = readLocalStore();
  const idx = store.studyLogs.findIndex((item) => String(item.dateIso) === dateIso);
  if (idx >= 0) store.studyLogs[idx] = normalized;
  else store.studyLogs.unshift(normalized);
  writeLocalStore(store);
  return normalized;
}

export async function listLedgerStudySessions(): Promise<Record<string, unknown>[]> {
  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('study_sessions')
        .select('*')
        .order('started_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        return data
          .filter((row) => !String(row.id || '').startsWith('seed-sess-'))
          .map((row) => ({
            id: String(row.id),
            subject: String(row.subject || ''),
            classLevel: String(row.class_level || ''),
            chapter: String(row.chapter || ''),
            startedAt: String(row.started_at || ''),
            endedAt: String(row.ended_at || ''),
            durationSeconds: Number(row.duration_seconds || 0),
            durationMinutes: Number(row.duration_minutes || 0),
            dateIso: String(row.date_iso || ''),
            notes: String(row.notes || ''),
          }));
      }
    } catch {
      // fallback
    }
  }
  return readLocalStore().studySessions.filter(
    (item) => !String((item as { id?: string }).id || '').startsWith('seed-sess-')
  );
}

export async function createLedgerStudySession(session: Record<string, unknown>): Promise<Record<string, unknown>> {
  const id = String(session.id || crypto.randomUUID());
  const normalized = { ...session, id };
  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      await sb.from('study_sessions').upsert({
        id,
        subject: String(session.subject || ''),
        class_level: String(session.classLevel || ''),
        chapter: String(session.chapter || ''),
        started_at: String(session.startedAt || new Date().toISOString()),
        ended_at: String(session.endedAt || new Date().toISOString()),
        duration_seconds: Number(session.durationSeconds || 0),
        duration_minutes: Number(session.durationMinutes || 0),
        date_iso: String(session.dateIso || new Date().toISOString().slice(0, 10)),
        notes: String(session.notes || ''),
      });
    } catch {
      // fallback
    }
  }
  const store = readLocalStore();
  store.studySessions.unshift(normalized);
  writeLocalStore(store);
  return normalized;
}

export async function deleteLedgerStudySession(id: string): Promise<boolean> {
  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      await sb.from('study_sessions').delete().eq('id', id);
    } catch {
      // fallback
    }
  }
  const store = readLocalStore();
  store.studySessions = store.studySessions.filter((item) => String(item.id) !== id);
  writeLocalStore(store);
  return true;
}

export async function saveLedgerAttachmentFile(params: {
  fileId?: string;
  originalName: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<{ fileId: string; fileName: string; mimeType: string; sizeBytes: number; storage: string }> {
  const cleanFileId = (params.fileId || crypto.randomUUID()).replace(/[^a-zA-Z0-9._-]/g, '_');
  const sb = getSupabaseServerClient();
  const bucket = getExamLedgerBucketName();
  if (sb) {
    try {
      const { error } = await sb.storage.from(bucket).upload(cleanFileId, params.buffer, {
        contentType: params.mimeType,
        upsert: true,
      });
      if (!error) {
        return {
          fileId: cleanFileId,
          fileName: params.originalName,
          mimeType: params.mimeType,
          sizeBytes: params.buffer.length,
          storage: 'supabase',
        };
      }
    } catch {
      // fallback to local disk
    }
  }

  ensureLocalDirs();
  const target = path.resolve(UPLOADS_ROOT, cleanFileId);
  if (!target.startsWith(UPLOADS_ROOT + path.sep)) {
    throw new Error('Invalid file identifier.');
  }
  fs.writeFileSync(target, params.buffer);
  fs.writeFileSync(
    `${target}.meta.json`,
    JSON.stringify({ fileName: params.originalName, mimeType: params.mimeType }),
    'utf-8'
  );
  return {
    fileId: cleanFileId,
    fileName: params.originalName,
    mimeType: params.mimeType,
    sizeBytes: params.buffer.length,
    storage: 'local-disk',
  };
}

export async function loadLedgerAttachmentFile(
  rawFileId: string
): Promise<{ buffer: Buffer; mimeType: string; fileName: string } | null> {
  const cleanFileId = String(rawFileId || '').replace(/[^a-zA-Z0-9._-]/g, '_');
  if (!cleanFileId) return null;

  const sb = getSupabaseServerClient();
  const bucket = getExamLedgerBucketName();
  if (sb) {
    try {
      const { data, error } = await sb.storage.from(bucket).download(cleanFileId);
      if (!error && data) {
        const ab = await data.arrayBuffer();
        return {
          buffer: Buffer.from(ab),
          mimeType: data.type || 'application/octet-stream',
          fileName: cleanFileId,
        };
      }
    } catch {
      // fallback to local disk
    }
  }

  ensureLocalDirs();
  const target = path.resolve(UPLOADS_ROOT, cleanFileId);
  if (!target.startsWith(UPLOADS_ROOT + path.sep) || !fs.existsSync(target)) {
    return null;
  }
  let mimeType = 'application/octet-stream';
  let fileName = cleanFileId;
  if (fs.existsSync(`${target}.meta.json`)) {
    try {
      const meta = JSON.parse(fs.readFileSync(`${target}.meta.json`, 'utf-8')) as {
        mimeType?: string;
        fileName?: string;
      };
      if (meta.mimeType) mimeType = meta.mimeType;
      if (meta.fileName) fileName = meta.fileName;
    } catch {
      // ignore meta parse errors
    }
  }
  return {
    buffer: fs.readFileSync(target),
    mimeType,
    fileName,
  };
}

export async function getWhiteboardRoomSnapshot(roomId: string) {
  const cleanRoom = String(roomId || 'default-room').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('asan_boards')
        .select('*')
        .eq('room_id', cleanRoom)
        .maybeSingle();
      if (!error && data) {
        return {
          roomId: String(data.room_id),
          title: String(data.title || 'Untitled Notebook'),
          state: data.state,
          updatedAt: String(data.updated_at || new Date().toISOString()),
          storage: 'supabase',
        };
      }
    } catch {
      // fall through
    }
  }
  const mem = MEMORY_BOARDS.get(cleanRoom);
  if (mem) {
    return {
      roomId: mem.room_id,
      title: mem.title,
      state: mem.state,
      updatedAt: mem.updated_at,
      storage: 'memory',
    };
  }
  return null;
}

export async function saveWhiteboardRoomSnapshot(roomId: string, title: string, state: unknown) {
  const cleanRoom = String(roomId || 'default-room').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const safeTitle = String(title || 'Untitled Notebook').slice(0, 120);
  const updatedAt = new Date().toISOString();

  MEMORY_BOARDS.set(cleanRoom, {
    room_id: cleanRoom,
    title: safeTitle,
    state,
    updated_at: updatedAt,
  });

  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      await sb.from('asan_boards').upsert({
        room_id: cleanRoom,
        title: safeTitle,
        state,
        updated_at: updatedAt,
      });
      return { roomId: cleanRoom, title: safeTitle, updatedAt, storage: 'supabase' };
    } catch {
      // keep memory copy
    }
  }
  return { roomId: cleanRoom, title: safeTitle, updatedAt, storage: 'memory' };
}
