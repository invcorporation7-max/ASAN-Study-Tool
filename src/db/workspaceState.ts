import { and, eq } from 'drizzle-orm';
import { db, ensureDatabaseSchema, getPostgresPool } from './index.ts';
import { getLocalStore, isDbUnavailableError, nextSeq, persistLocalStore } from './localStore.ts';
import { userWorkspaceStates } from './schema.ts';
import { decryptJsonBox, encryptJsonBox } from '../lib/cryptoDb.ts';

export const ALLOWED_WORKSPACE_STATE_KEYS = new Set<string>([
  'physics_obs_rows',
  'motion_3d_models',
  'motion_3d_autosave',
  'motion_3d_prefs',
  'casio_vars',
  'casio_settings',
  'casio_history',
  'timer_alarm_prefs',
  'timer_active_exam',
  'timer_basic',
  'timer_stopwatch',
  'timer_study_punch',
  'exam_tracker_clock',
  'dashboard_prefs',
  'countdown_pins',
  'pinned_apps',
  'app_shortcuts',
  'general_action_shortcuts',
  'studio_shortcuts',
  'stopwatch_prefs',
  'measurement_least_counts',
  'supernav_hover_prefs',
  'min_loading_ms',
  'enc_notice_ack',
  'pdm_workspaces',
  'pdm_autodetect_prefs',
  'pdm_print_specs',
  'whiteboard_rooms',
  'chem_lab_state',
  'my_schedules_db',
  'attendance_tracker_setups',
  'ues_formula_vault',
  'ues_active_contexts',
  'ues_symbol_prefs',
  'bio_lab_state',
  'asan_paper_state',
  'asan_paper_rooms',
  'study_pulse_state',
]);

const MAX_WORKSPACE_STATE_BYTES = 2_000_000;

export function isValidWorkspaceStateKey(key: string): boolean {
  return ALLOWED_WORKSPACE_STATE_KEYS.has(key);
}

export async function getUserWorkspaceStates(
  userId: number
): Promise<Record<string, { payload: unknown; updatedAt: string }>> {
  const out: Record<string, { payload: unknown; updatedAt: string }> = {};
  try {
    await ensureDatabaseSchema();
    const rows = await db
      .select()
      .from(userWorkspaceStates)
      .where(eq(userWorkspaceStates.userId, userId));
    for (const row of rows) {
      if (!isValidWorkspaceStateKey(row.stateKey)) continue;
      out[row.stateKey] = {
        payload: decryptJsonBox(row.payload, row.payload),
        updatedAt:
          row.updatedAt instanceof Date
            ? row.updatedAt.toISOString()
            : String(row.updatedAt || new Date().toISOString()),
      };
    }
    return out;
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    const store = getLocalStore();
    for (const row of store.workspaceStates || []) {
      if (row.userId !== userId || !isValidWorkspaceStateKey(row.stateKey)) continue;
      out[row.stateKey] = {
        payload: row.payload,
        updatedAt:
          row.updatedAt instanceof Date
            ? row.updatedAt.toISOString()
            : String(row.updatedAt || new Date().toISOString()),
      };
    }
    return out;
  }
}

export async function upsertUserWorkspaceState(
  userId: number,
  stateKey: string,
  rawPayload: unknown
): Promise<{ key: string; payload: unknown; updatedAt: string }> {
  const cleanKey = String(stateKey || '').trim();
  if (!isValidWorkspaceStateKey(cleanKey)) {
    throw new Error(`Unsupported workspace state key "${cleanKey}".`);
  }
  const serialized = JSON.stringify(rawPayload ?? null);
  if (Buffer.byteLength(serialized, 'utf8') > MAX_WORKSPACE_STATE_BYTES) {
    throw new Error('Workspace state payload exceeds 2 MB limit.');
  }

  const normalizedPayload = rawPayload === undefined ? null : rawPayload;
  const encryptedPayload = encryptJsonBox(normalizedPayload);
  const now = new Date();
  const nowIso = now.toISOString();

  try {
    await ensureDatabaseSchema();
    const pool = getPostgresPool();
    if (pool) {
      await pool.query(
        `INSERT INTO user_workspace_states (user_id, state_key, payload, updated_at)
         VALUES ($1, $2, $3::jsonb, NOW())
         ON CONFLICT (user_id, state_key) DO UPDATE SET
           payload = EXCLUDED.payload,
           updated_at = NOW()`,
        [userId, cleanKey, JSON.stringify(encryptedPayload)]
      );
      return { key: cleanKey, payload: normalizedPayload, updatedAt: nowIso };
    }

    const existing = await db
      .select({ id: userWorkspaceStates.id })
      .from(userWorkspaceStates)
      .where(
        and(eq(userWorkspaceStates.userId, userId), eq(userWorkspaceStates.stateKey, cleanKey))
      )
      .limit(1);

    if (existing[0]) {
      await db
        .update(userWorkspaceStates)
        .set({ payload: encryptedPayload, updatedAt: now })
        .where(eq(userWorkspaceStates.id, existing[0].id));
    } else {
      await db.insert(userWorkspaceStates).values({
        userId,
        stateKey: cleanKey,
        payload: encryptedPayload,
        updatedAt: now,
      });
    }
    return { key: cleanKey, payload: normalizedPayload, updatedAt: nowIso };
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    const store = getLocalStore();
    const list = (store.workspaceStates ||= []);
    const idx = list.findIndex((item) => item.userId === userId && item.stateKey === cleanKey);
    if (idx >= 0) {
      list[idx].payload = normalizedPayload;
      list[idx].updatedAt = now;
    } else {
      list.push({
        id: nextSeq('workspaceStates'),
        userId,
        stateKey: cleanKey,
        payload: normalizedPayload,
        updatedAt: now,
      });
    }
    persistLocalStore();
    return { key: cleanKey, payload: normalizedPayload, updatedAt: nowIso };
  }
}
