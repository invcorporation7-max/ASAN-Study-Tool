import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { ensureDatabaseSchema, getPostgresPool } from '../db/index.ts';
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

const MEMORY_BOARDS = new Map<
  string,
  { room_id: string; title: string; state: unknown; updated_at: string }
>();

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

function scopeTag(userId: number | string | null | undefined): string {
  return userId ? `u${String(userId).replace(/[^a-zA-Z0-9_-]/g, '_')}` : 'global';
}

function ownerTag(userId: number | string | null | undefined): string {
  return userId ? String(userId).replace(/[^a-zA-Z0-9_-]/g, '_') : '';
}

async function getReadyPgPool() {
  const pool = getPostgresPool();
  if (!pool) return null;
  const ok = await ensureDatabaseSchema();
  return ok ? pool : null;
}

function mapExamRow(row: Record<string, unknown>): Record<string, unknown> {
  return {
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
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export async function getExamLedgerStorageMode(): Promise<'supabase' | 'local-json'> {
  if (getSupabaseServerClient()) return 'supabase';
  const pool = await getReadyPgPool();
  return pool ? 'supabase' : 'local-json';
}

export async function listLedgerExams(userId: number | string | null): Promise<Record<string, unknown>[]> {
  const owner = ownerTag(userId);
  const scopePrefix = owner ? `u${owner}:` : '';

  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('exam_records')
        .select('*')
        .order('updated_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        const filtered = data
          .filter((r) => !String(r.id || '').startsWith('seed-exam-'))
          .filter((r) => {
            if (!owner) {
              return !String(r.owner_user_id || '');
            }
            const rowOwner = String(r.owner_user_id || '');
            const rowId = String(r.id || '');
            return (
              rowOwner === owner ||
              rowOwner === '' ||
              rowId.startsWith(scopePrefix)
            );
          });
        return filtered.map((row) => mapExamRow(row as Record<string, unknown>));
      }
      if (error) {
        console.warn('Supabase REST listLedgerExams skipped:', error.message);
      }
    } catch {
      // fall through to Postgres pool
    }
  }

  const pool = await getReadyPgPool();
  if (pool) {
    try {
      const { rows } = owner
        ? await pool.query(
            `SELECT * FROM exam_records
             WHERE id NOT LIKE 'seed-exam-%'
               AND (owner_user_id = $1 OR owner_user_id = '' OR id LIKE $2)
             ORDER BY updated_at DESC`,
            [owner, `${scopePrefix}%`]
          )
        : await pool.query(
            `SELECT * FROM exam_records
             WHERE id NOT LIKE 'seed-exam-%'
               AND owner_user_id = ''
             ORDER BY updated_at DESC`
          );
      return rows.map((row) => mapExamRow(row as Record<string, unknown>));
    } catch (err) {
      console.warn('Postgres listLedgerExams fallback:', err instanceof Error ? err.message : err);
    }
  }

  const store = readLocalStore();
  const nonSeed = store.exams.filter(
    (r) => !String((r as { id?: string }).id || '').startsWith('seed-exam-')
  );
  if (!owner) {
    return nonSeed.filter((r) => !(r as { ownerUserId?: unknown }).ownerUserId);
  }
  return nonSeed.filter((r) => {
    const rowOwner = (r as { ownerUserId?: number | string }).ownerUserId;
    return rowOwner === undefined || rowOwner === '' || String(rowOwner) === owner;
  });
}

export async function upsertLedgerExam(
  userId: number | string | null,
  exam: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const id = String(exam.id || crypto.randomUUID()).slice(0, 140);
  if (id.startsWith('seed-exam-')) {
    throw new Error('Seed records cannot be saved.');
  }
  const owner = ownerTag(userId);
  const nowIso = new Date().toISOString();
  const normalized: Record<string, unknown> = {
    ...exam,
    id,
    ownerUserId: owner || undefined,
    updatedAt: nowIso,
  };

  let persistedRemote = false;

  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      // Ownership check before updating an existing user-owned exam
      if (owner) {
        const { data: existing } = await sb
          .from('exam_records')
          .select('id, owner_user_id')
          .eq('id', id)
          .maybeSingle();
        if (
          existing &&
          existing.owner_user_id &&
          String(existing.owner_user_id) !== owner
        ) {
          throw new Error('Not authorized to modify another user exam record.');
        }
      }
      const { error } = await sb.from('exam_records').upsert({
        id,
        owner_user_id: owner,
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
        updated_at: nowIso,
      });
      if (!error) {
        persistedRemote = true;
      } else {
        console.warn('Supabase REST upsertLedgerExam fallback:', error.message);
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('Not authorized')) throw err;
    }
  }

  if (!persistedRemote) {
    const pool = await getReadyPgPool();
    if (pool) {
      try {
        if (owner) {
          const checkRes = await pool.query(
            `SELECT owner_user_id FROM exam_records WHERE id = $1`,
            [id]
          );
          const rowOwner = checkRes.rows[0]?.owner_user_id
            ? String(checkRes.rows[0].owner_user_id)
            : '';
          if (rowOwner && rowOwner !== owner) {
            throw new Error('Not authorized to modify another user exam record.');
          }
        }
        await pool.query(
          `INSERT INTO exam_records (
            id, owner_user_id, name, class_list, type_board, type_scope, exam_type, code,
            subject_list, exam_date, exam_time, reading_time, writing_time,
            status_phase, status_mode, status, centre, full_marks, marks_scored,
            syllabus, qp, as_file, cf, ak, reminder_minutes_before, notes, updated_at
          ) VALUES (
            $1, $2, $3, $4::jsonb, $5, $6, $7, $8,
            $9::jsonb, $10, $11, $12, $13,
            $14, $15, $16, $17, $18, $19,
            $20::jsonb, $21::jsonb, $22::jsonb, $23::jsonb, $24::jsonb, $25, $26, NOW()
          )
          ON CONFLICT (id) DO UPDATE SET
            owner_user_id = CASE WHEN EXCLUDED.owner_user_id <> '' THEN EXCLUDED.owner_user_id ELSE exam_records.owner_user_id END,
            name = EXCLUDED.name,
            class_list = EXCLUDED.class_list,
            type_board = EXCLUDED.type_board,
            type_scope = EXCLUDED.type_scope,
            exam_type = EXCLUDED.exam_type,
            code = EXCLUDED.code,
            subject_list = EXCLUDED.subject_list,
            exam_date = EXCLUDED.exam_date,
            exam_time = EXCLUDED.exam_time,
            reading_time = EXCLUDED.reading_time,
            writing_time = EXCLUDED.writing_time,
            status_phase = EXCLUDED.status_phase,
            status_mode = EXCLUDED.status_mode,
            status = EXCLUDED.status,
            centre = EXCLUDED.centre,
            full_marks = EXCLUDED.full_marks,
            marks_scored = EXCLUDED.marks_scored,
            syllabus = EXCLUDED.syllabus,
            qp = EXCLUDED.qp,
            as_file = EXCLUDED.as_file,
            cf = EXCLUDED.cf,
            ak = EXCLUDED.ak,
            reminder_minutes_before = EXCLUDED.reminder_minutes_before,
            notes = EXCLUDED.notes,
            updated_at = NOW()`,
          [
            id,
            owner,
            String(exam.name || ''),
            JSON.stringify(Array.isArray(exam.class) ? exam.class : []),
            String(exam.typeBoard || ''),
            String(exam.typeScope || ''),
            String(exam.type || ''),
            String(exam.code || ''),
            JSON.stringify(Array.isArray(exam.subject) ? exam.subject : []),
            String(exam.date || ''),
            String(exam.time || ''),
            Number(exam.readingTime ?? 15),
            Number(exam.writingTime ?? 180),
            String(exam.statusPhase || 'UPCOMING'),
            String(exam.statusMode || 'ONLINE'),
            String(exam.status || ''),
            String(exam.centre || ''),
            exam.fullMarks !== undefined && exam.fullMarks !== null ? Number(exam.fullMarks) : null,
            exam.marksScored !== undefined && exam.marksScored !== null ? Number(exam.marksScored) : null,
            JSON.stringify(Array.isArray(exam.syllabus) ? exam.syllabus : []),
            exam.qp ? JSON.stringify(exam.qp) : null,
            exam.as ? JSON.stringify(exam.as) : null,
            exam.cf ? JSON.stringify(exam.cf) : null,
            exam.ak ? JSON.stringify(exam.ak) : null,
            exam.reminderMinutesBefore !== undefined && exam.reminderMinutesBefore !== null
              ? Number(exam.reminderMinutesBefore)
              : null,
            String(exam.notes || ''),
          ]
        );
      } catch (err) {
        if (err instanceof Error && err.message.includes('Not authorized')) throw err;
        console.warn('Postgres upsertLedgerExam fallback:', err instanceof Error ? err.message : err);
      }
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

export async function deleteLedgerExam(id: string, userId: number | string | null = null): Promise<boolean> {
  const cleanId = String(id || '').slice(0, 140);
  if (!cleanId) return false;
  const owner = ownerTag(userId);
  let deletedRemote = false;

  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      if (owner) {
        const { data: existing } = await sb
          .from('exam_records')
          .select('id, owner_user_id')
          .eq('id', cleanId)
          .maybeSingle();
        if (
          existing &&
          existing.owner_user_id &&
          String(existing.owner_user_id) !== owner
        ) {
          throw new Error('Not authorized to delete another user exam record.');
        }
      }
      const { error } = await sb.from('exam_records').delete().eq('id', cleanId);
      if (!error) deletedRemote = true;
    } catch (err) {
      if (err instanceof Error && err.message.includes('Not authorized')) throw err;
    }
  }

  if (!deletedRemote) {
    const pool = await getReadyPgPool();
    if (pool) {
      try {
        if (owner) {
          await pool.query(
            `DELETE FROM exam_records WHERE id = $1 AND (owner_user_id = $2 OR owner_user_id = '')`,
            [cleanId, owner]
          );
        } else {
          await pool.query(`DELETE FROM exam_records WHERE id = $1 AND owner_user_id = ''`, [cleanId]);
        }
      } catch (err) {
        console.warn('Postgres deleteLedgerExam fallback:', err instanceof Error ? err.message : err);
      }
    }
  }

  const store = readLocalStore();
  const before = store.exams.length;
  store.exams = store.exams.filter((item) => String(item.id) !== cleanId);
  if (store.exams.length !== before) {
    writeLocalStore(store);
  }
  return true;
}

function mapOptionsRow(data: Record<string, unknown>): Record<string, unknown> {
  return {
    customBoards: data.custom_boards || [],
    customCentres: data.custom_centres || [],
    customSubjects: data.custom_subjects || [],
    syllabusCatalog: data.syllabus_catalog || {},
    customPresets: data.custom_presets || [],
    syllabusTargets: data.syllabus_targets || [],
  };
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
        return mapOptionsRow(data as Record<string, unknown>);
      }
      if (userId && !error && !data) {
        const { data: globalRow, error: globalErr } = await sb
          .from('custom_options')
          .select('*')
          .eq('id', 'global')
          .maybeSingle();
        if (!globalErr && globalRow) {
          return mapOptionsRow(globalRow as Record<string, unknown>);
        }
      }
    } catch {
      // fall through
    }
  }

  const pool = await getReadyPgPool();
  if (pool) {
    try {
      const { rows } = await pool.query(`SELECT * FROM custom_options WHERE id = $1`, [key]);
      if (rows[0]) {
        return mapOptionsRow(rows[0] as Record<string, unknown>);
      }
      if (userId) {
        const globalRes = await pool.query(`SELECT * FROM custom_options WHERE id = 'global'`);
        if (globalRes.rows[0]) {
          return mapOptionsRow(globalRes.rows[0] as Record<string, unknown>);
        }
      }
    } catch (err) {
      console.warn('Postgres getLedgerMetadata fallback:', err instanceof Error ? err.message : err);
    }
  }

  const store = readLocalStore();
  const metaMap = store.metadata as Record<string, Record<string, unknown>>;
  return metaMap[key] || (userId ? metaMap['global'] : {}) || {};
}

export async function saveLedgerMetadata(
  userId: number | string | null,
  metadata: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const key = userId ? userScopedKey(userId, 'options') : 'global';
  let persistedRemote = false;

  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      const { error } = await sb.from('custom_options').upsert({
        id: key,
        custom_boards: metadata.customBoards || [],
        custom_centres: metadata.customCentres || [],
        custom_subjects: metadata.customSubjects || [],
        syllabus_catalog: metadata.syllabusCatalog || {},
        custom_presets: metadata.customPresets || [],
        syllabus_targets: metadata.syllabusTargets || [],
        updated_at: new Date().toISOString(),
      });
      if (!error) persistedRemote = true;
    } catch {
      // fall through
    }
  }

  if (!persistedRemote) {
    const pool = await getReadyPgPool();
    if (pool) {
      try {
        await pool.query(
          `INSERT INTO custom_options (
            id, custom_boards, custom_centres, custom_subjects,
            syllabus_catalog, custom_presets, syllabus_targets, updated_at
          ) VALUES ($1, $2::jsonb, $3::jsonb, $4::jsonb, $5::jsonb, $6::jsonb, $7::jsonb, NOW())
          ON CONFLICT (id) DO UPDATE SET
            custom_boards = EXCLUDED.custom_boards,
            custom_centres = EXCLUDED.custom_centres,
            custom_subjects = EXCLUDED.custom_subjects,
            syllabus_catalog = EXCLUDED.syllabus_catalog,
            custom_presets = EXCLUDED.custom_presets,
            syllabus_targets = EXCLUDED.syllabus_targets,
            updated_at = NOW()`,
          [
            key,
            JSON.stringify(metadata.customBoards || []),
            JSON.stringify(metadata.customCentres || []),
            JSON.stringify(metadata.customSubjects || []),
            JSON.stringify(metadata.syllabusCatalog || {}),
            JSON.stringify(metadata.customPresets || []),
            JSON.stringify(metadata.syllabusTargets || []),
          ]
        );
      } catch (err) {
        console.warn('Postgres saveLedgerMetadata fallback:', err instanceof Error ? err.message : err);
      }
    }
  }

  const store = readLocalStore();
  const metaMap = store.metadata as Record<string, Record<string, unknown>>;
  metaMap[key] = metadata;
  writeLocalStore(store);
  return metadata;
}

export async function listLedgerStudyLogs(userId: number | string | null = null): Promise<Record<string, unknown>[]> {
  const scope = scopeTag(userId);

  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('exam_ledger_study_logs')
        .select('*')
        .order('date_iso', { ascending: false });
      if (!error && Array.isArray(data)) {
        const scoped = data.filter((r) => {
          const rs = String(r.user_scope || 'global');
          return userId ? rs === scope || rs === 'global' : rs === 'global';
        });
        const byDate = new Map<string, Record<string, unknown>>();
        for (const row of scoped) {
          const dateIso = String(row.date_iso);
          const isExact = String(row.user_scope || 'global') === scope;
          if (!byDate.has(dateIso) || isExact) {
            byDate.set(dateIso, {
              dateIso,
              minutesStudied: Number(row.minutes_studied || 0),
              sessions: Number(row.sessions || 0),
            });
          }
        }
        return Array.from(byDate.values());
      }
    } catch {
      // fall through
    }
  }

  const pool = await getReadyPgPool();
  if (pool) {
    try {
      const { rows } = userId
        ? await pool.query(
            `SELECT * FROM exam_ledger_study_logs
             WHERE user_scope = $1 OR user_scope = 'global'
             ORDER BY date_iso DESC`,
            [scope]
          )
        : await pool.query(
            `SELECT * FROM exam_ledger_study_logs
             WHERE user_scope = 'global'
             ORDER BY date_iso DESC`
          );
      const byDate = new Map<string, Record<string, unknown>>();
      for (const row of rows) {
        const dateIso = String(row.date_iso);
        const isExact = String(row.user_scope || 'global') === scope;
        if (!byDate.has(dateIso) || isExact) {
          byDate.set(dateIso, {
            dateIso,
            minutesStudied: Number(row.minutes_studied || 0),
            sessions: Number(row.sessions || 0),
          });
        }
      }
      return Array.from(byDate.values());
    } catch (err) {
      console.warn('Postgres listLedgerStudyLogs fallback:', err instanceof Error ? err.message : err);
    }
  }

  return readLocalStore().studyLogs;
}

export async function upsertLedgerStudyLog(
  entry: Record<string, unknown>,
  userId: number | string | null = null
): Promise<Record<string, unknown>> {
  const scope = scopeTag(userId);
  const dateIso = String(entry.dateIso || new Date().toISOString().slice(0, 10)).slice(0, 20);
  const rowId = `${scope}__${dateIso}`;
  const normalized = {
    dateIso,
    minutesStudied: Math.max(0, Number(entry.minutesStudied || 0)),
    sessions: Math.max(0, Number(entry.sessions || 0)),
  };

  let persistedRemote = false;

  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      const { error } = await sb.from('exam_ledger_study_logs').upsert({
        id: rowId,
        user_scope: scope,
        date_iso: normalized.dateIso,
        minutes_studied: normalized.minutesStudied,
        sessions: normalized.sessions,
        updated_at: new Date().toISOString(),
      });
      if (!error) persistedRemote = true;
    } catch {
      // fall through
    }
  }

  if (!persistedRemote) {
    const pool = await getReadyPgPool();
    if (pool) {
      try {
        await pool.query(
          `INSERT INTO exam_ledger_study_logs (id, user_scope, date_iso, minutes_studied, sessions, updated_at)
           VALUES ($1, $2, $3, $4, $5, NOW())
           ON CONFLICT (id) DO UPDATE SET
             minutes_studied = EXCLUDED.minutes_studied,
             sessions = EXCLUDED.sessions,
             updated_at = NOW()`,
          [rowId, scope, normalized.dateIso, normalized.minutesStudied, normalized.sessions]
        );
      } catch (err) {
        console.warn('Postgres upsertLedgerStudyLog fallback:', err instanceof Error ? err.message : err);
      }
    }
  }

  const store = readLocalStore();
  const idx = store.studyLogs.findIndex((item) => String(item.dateIso) === dateIso);
  if (idx >= 0) store.studyLogs[idx] = normalized;
  else store.studyLogs.unshift(normalized);
  writeLocalStore(store);
  return normalized;
}

function mapSessionRow(row: Record<string, unknown>): Record<string, unknown> {
  return {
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
  };
}

export async function listLedgerStudySessions(userId: number | string | null = null): Promise<Record<string, unknown>[]> {
  const scope = scopeTag(userId);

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
          .filter((row) => {
            const rs = String(row.user_scope || 'global');
            return userId ? rs === scope || rs === 'global' : rs === 'global';
          })
          .map((row) => mapSessionRow(row as Record<string, unknown>));
      }
    } catch {
      // fall through
    }
  }

  const pool = await getReadyPgPool();
  if (pool) {
    try {
      const { rows } = userId
        ? await pool.query(
            `SELECT * FROM study_sessions
             WHERE id NOT LIKE 'seed-sess-%'
               AND (user_scope = $1 OR user_scope = 'global')
             ORDER BY started_at DESC`,
            [scope]
          )
        : await pool.query(
            `SELECT * FROM study_sessions
             WHERE id NOT LIKE 'seed-sess-%'
               AND user_scope = 'global'
             ORDER BY started_at DESC`
          );
      return rows.map((row) => mapSessionRow(row as Record<string, unknown>));
    } catch (err) {
      console.warn('Postgres listLedgerStudySessions fallback:', err instanceof Error ? err.message : err);
    }
  }

  return readLocalStore().studySessions.filter(
    (item) => !String((item as { id?: string }).id || '').startsWith('seed-sess-')
  );
}

export async function createLedgerStudySession(
  session: Record<string, unknown>,
  userId: number | string | null = null
): Promise<Record<string, unknown>> {
  const id = String(session.id || crypto.randomUUID()).slice(0, 120);
  if (id.startsWith('seed-sess-')) {
    throw new Error('Seed sessions cannot be saved.');
  }
  const scope = scopeTag(userId);
  const normalized = { ...session, id, userScope: scope };
  let persistedRemote = false;

  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      const { error } = await sb.from('study_sessions').upsert({
        id,
        user_scope: scope,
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
      if (!error) persistedRemote = true;
    } catch {
      // fall through
    }
  }

  if (!persistedRemote) {
    const pool = await getReadyPgPool();
    if (pool) {
      try {
        await pool.query(
          `INSERT INTO study_sessions (
            id, user_scope, subject, class_level, chapter, started_at, ended_at,
            duration_seconds, duration_minutes, date_iso, notes
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          ON CONFLICT (id) DO UPDATE SET
            subject = EXCLUDED.subject,
            class_level = EXCLUDED.class_level,
            chapter = EXCLUDED.chapter,
            started_at = EXCLUDED.started_at,
            ended_at = EXCLUDED.ended_at,
            duration_seconds = EXCLUDED.duration_seconds,
            duration_minutes = EXCLUDED.duration_minutes,
            date_iso = EXCLUDED.date_iso,
            notes = EXCLUDED.notes`,
          [
            id,
            scope,
            String(session.subject || ''),
            String(session.classLevel || ''),
            String(session.chapter || ''),
            String(session.startedAt || new Date().toISOString()),
            String(session.endedAt || new Date().toISOString()),
            Number(session.durationSeconds || 0),
            Number(session.durationMinutes || 0),
            String(session.dateIso || new Date().toISOString().slice(0, 10)),
            String(session.notes || ''),
          ]
        );
      } catch (err) {
        console.warn('Postgres createLedgerStudySession fallback:', err instanceof Error ? err.message : err);
      }
    }
  }

  const store = readLocalStore();
  const idx = store.studySessions.findIndex((s) => String(s.id) === id);
  if (idx >= 0) store.studySessions[idx] = normalized;
  else store.studySessions.unshift(normalized);
  writeLocalStore(store);
  return normalized;
}

export async function deleteLedgerStudySession(
  id: string,
  userId: number | string | null = null
): Promise<boolean> {
  const cleanId = String(id || '').slice(0, 120);
  if (!cleanId) return false;
  const scope = scopeTag(userId);
  let deletedRemote = false;

  const sb = getSupabaseServerClient();
  if (sb) {
    try {
      const { error } = await sb.from('study_sessions').delete().eq('id', cleanId);
      if (!error) deletedRemote = true;
    } catch {
      // fall through
    }
  }

  if (!deletedRemote) {
    const pool = await getReadyPgPool();
    if (pool) {
      try {
        if (userId) {
          await pool.query(
            `DELETE FROM study_sessions WHERE id = $1 AND (user_scope = $2 OR user_scope = 'global')`,
            [cleanId, scope]
          );
        } else {
          await pool.query(`DELETE FROM study_sessions WHERE id = $1 AND user_scope = 'global'`, [cleanId]);
        }
      } catch (err) {
        console.warn('Postgres deleteLedgerStudySession fallback:', err instanceof Error ? err.message : err);
      }
    }
  }

  const store = readLocalStore();
  store.studySessions = store.studySessions.filter((item) => String(item.id) !== cleanId);
  writeLocalStore(store);
  return true;
}

export async function saveLedgerAttachmentFile(params: {
  fileId?: string;
  originalName: string;
  mimeType: string;
  buffer: Buffer;
  userId?: number | string | null;
}): Promise<{ fileId: string; fileName: string; mimeType: string; sizeBytes: number; storage: string }> {
  const cleanFileId = (params.fileId || crypto.randomUUID()).replace(/[^a-zA-Z0-9._-]/g, '_');
  const scope = scopeTag(params.userId ?? null);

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
      // fall through to Postgres binary table or disk
    }
  }

  const pool = await getReadyPgPool();
  if (pool) {
    try {
      await pool.query(
        `INSERT INTO exam_ledger_files (file_id, user_scope, file_name, mime_type, size_bytes, content_base64, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW())
         ON CONFLICT (file_id) DO UPDATE SET
           file_name = EXCLUDED.file_name,
           mime_type = EXCLUDED.mime_type,
           size_bytes = EXCLUDED.size_bytes,
           content_base64 = EXCLUDED.content_base64,
           updated_at = NOW()`,
        [
          cleanFileId,
          scope,
          params.originalName.slice(0, 240),
          params.mimeType.slice(0, 120),
          params.buffer.length,
          params.buffer.toString('base64'),
        ]
      );
      return {
        fileId: cleanFileId,
        fileName: params.originalName,
        mimeType: params.mimeType,
        sizeBytes: params.buffer.length,
        storage: 'supabase',
      };
    } catch (err) {
      console.warn('Postgres saveLedgerAttachmentFile fallback:', err instanceof Error ? err.message : err);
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
      // fall through
    }
  }

  const pool = await getReadyPgPool();
  if (pool) {
    try {
      const { rows } = await pool.query(
        `SELECT file_name, mime_type, content_base64 FROM exam_ledger_files WHERE file_id = $1`,
        [cleanFileId]
      );
      if (rows[0]?.content_base64) {
        return {
          buffer: Buffer.from(String(rows[0].content_base64), 'base64'),
          mimeType: String(rows[0].mime_type || 'application/octet-stream'),
          fileName: String(rows[0].file_name || cleanFileId),
        };
      }
    } catch {
      // fall through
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

  const pool = await getReadyPgPool();
  if (pool) {
    try {
      const { rows } = await pool.query(`SELECT * FROM asan_boards WHERE room_id = $1`, [cleanRoom]);
      if (rows[0]) {
        return {
          roomId: String(rows[0].room_id),
          title: String(rows[0].title || 'Untitled Notebook'),
          state: rows[0].state,
          updatedAt: String(rows[0].updated_at || new Date().toISOString()),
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
      const { error } = await sb.from('asan_boards').upsert({
        room_id: cleanRoom,
        title: safeTitle,
        state,
        updated_at: updatedAt,
      });
      if (!error) {
        return { roomId: cleanRoom, title: safeTitle, updatedAt, storage: 'supabase' };
      }
    } catch {
      // fall through
    }
  }

  const pool = await getReadyPgPool();
  if (pool) {
    try {
      await pool.query(
        `INSERT INTO asan_boards (room_id, title, state, updated_at)
         VALUES ($1, $2, $3::jsonb, NOW())
         ON CONFLICT (room_id) DO UPDATE SET
           title = EXCLUDED.title,
           state = EXCLUDED.state,
           updated_at = NOW()`,
        [cleanRoom, safeTitle, JSON.stringify(state ?? {})]
      );
      return { roomId: cleanRoom, title: safeTitle, updatedAt, storage: 'supabase' };
    } catch {
      // keep memory copy
    }
  }

  return { roomId: cleanRoom, title: safeTitle, updatedAt, storage: 'memory' };
}
