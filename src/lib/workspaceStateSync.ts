import { apiFetch } from './api';

export type WorkspaceStateKey =
  | 'physics_obs_rows'
  | 'motion_3d_models'
  | 'motion_3d_autosave'
  | 'motion_3d_prefs'
  | 'casio_vars'
  | 'casio_settings'
  | 'casio_history'
  | 'timer_alarm_prefs'
  | 'timer_active_exam'
  | 'timer_basic'
  | 'timer_stopwatch'
  | 'timer_study_punch'
  | 'exam_tracker_clock'
  | 'dashboard_prefs'
  | 'countdown_pins'
  | 'pinned_apps'
  | 'app_shortcuts'
  | 'general_action_shortcuts'
  | 'studio_shortcuts'
  | 'stopwatch_prefs'
  | 'measurement_least_counts'
  | 'supernav_hover_prefs'
  | 'min_loading_ms'
  | 'enc_notice_ack'
  | 'pdm_workspaces'
  | 'pdm_autodetect_prefs'
  | 'pdm_print_specs'
  | 'whiteboard_rooms'
  | 'chem_lab_state'
  | 'chem_sessions'
  | 'pdf_studio_projects'
  | 'physics_projects'
  | 'sidenav_prefs'
  | 'computer_lab_layout'
  | 'chem_lab_specs'
  | 'weather_prefs'
  | 'calendar_nav_mode'
  | 'sidenav_view_mode'
  | 'hide_fullscreen_exit'
  | 'study_pulse_state'
  | 'tuition_planner_state';

export const WORKSPACE_STATES_HYDRATED_EVENT = 'asan:workspace-states-hydrated';

interface CachedStateEntry {
  payload: unknown;
  updatedAt: string;
}

const hydratedByUser = new Map<string, Record<string, CachedStateEntry>>();
const pendingTimers = new Map<string, number>();
const pendingPayloads = new Map<string, { stateKey: WorkspaceStateKey; payload: unknown }>();
const hydratingPromises = new Map<string, Promise<Record<string, CachedStateEntry>>>();
const localMirrorRegistry = new Map<string, { stateKey: WorkspaceStateKey; storageKey: string }[]>();

export function registerWorkspaceLocalMirror(
  userKey: string,
  stateKey: WorkspaceStateKey,
  storageKey: string
): void {
  if (!userKey || userKey === 'guest') return;
  const list = localMirrorRegistry.get(userKey) || [];
  if (!list.some((item) => item.stateKey === stateKey)) {
    list.push({ stateKey, storageKey });
    localMirrorRegistry.set(userKey, list);
  }
}

export function getHydratedWorkspaceState<T>(
  userKey: string,
  stateKey: WorkspaceStateKey
): T | null {
  if (!userKey || userKey === 'guest') return null;
  const bucket = hydratedByUser.get(userKey);
  if (!bucket || !(stateKey in bucket)) return null;
  const entry = bucket[stateKey];
  if (!entry || entry.payload === undefined || entry.payload === null) return null;
  return entry.payload as T;
}

function getLocalMirrorsForBootstrap(userKey: string): {
  stateKey: WorkspaceStateKey;
  storageKey: string;
  rawIsJson?: boolean;
}[] {
  return [
    { stateKey: 'physics_obs_rows', storageKey: `asan_physics_obs_rows_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'motion_3d_models', storageKey: 'asan_3d_studio_models_v1', rawIsJson: true },
    { stateKey: 'motion_3d_autosave', storageKey: 'asan_3d_studio_autosave_xml_v1', rawIsJson: false },
    { stateKey: 'motion_3d_prefs', storageKey: 'asan_3d_studio_autosave_enabled_v1', rawIsJson: false },
    { stateKey: 'casio_vars', storageKey: 'asan_fx82ms_vars_v1', rawIsJson: true },
    { stateKey: 'casio_settings', storageKey: 'asan_fx82ms_settings_v1', rawIsJson: true },
    { stateKey: 'casio_history', storageKey: `asan_fx82ms_history_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'timer_alarm_prefs', storageKey: `asan_test_alarm_prefs_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'timer_active_exam', storageKey: 'asan_persist_exam_v1', rawIsJson: true },
    { stateKey: 'timer_basic', storageKey: 'asan_persist_basic_v1', rawIsJson: true },
    { stateKey: 'timer_stopwatch', storageKey: 'asan_persist_sw_v1', rawIsJson: true },
    { stateKey: 'timer_study_punch', storageKey: 'asan_study_punch_in_v1', rawIsJson: false },
    { stateKey: 'exam_tracker_clock', storageKey: 'asan_examledger_active_clock_v1', rawIsJson: true },
    { stateKey: 'dashboard_prefs', storageKey: `asan_dashboard_prefs_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'countdown_pins', storageKey: `asan_countdown_pins_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'pinned_apps', storageKey: 'asan_pinned_sidebar_apps_v1', rawIsJson: true },
    { stateKey: 'app_shortcuts', storageKey: `asan_app_shortcuts_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'general_action_shortcuts', storageKey: `asan_general_action_shortcuts_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'studio_shortcuts', storageKey: `asan_studio_shortcuts_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'stopwatch_prefs', storageKey: `asan_stopwatch_prefs_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'measurement_least_counts', storageKey: `asan_measurement_least_counts_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'supernav_hover_prefs', storageKey: `asan_supernav_hover_prefs_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'min_loading_ms', storageKey: `asan_min_loading_ms_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'enc_notice_ack', storageKey: `asan_enc_notice_ack_${userKey}`, rawIsJson: false },
    { stateKey: 'pdm_workspaces', storageKey: `asan_pdm_workspaces_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'pdm_autodetect_prefs', storageKey: `asan_pdm_autodetect_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'pdm_print_specs', storageKey: `asan_pdm_printspecs_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'whiteboard_rooms', storageKey: `asan_whiteboard_rooms_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'chem_lab_state', storageKey: `asan_chem_lab_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'chem_sessions', storageKey: `asan_chem_sessions_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'pdf_studio_projects', storageKey: `asan_pdf_studio_projects_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'physics_projects', storageKey: `asan_physics_projects_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'sidenav_prefs', storageKey: `asan_sidenav_prefs_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'computer_lab_layout', storageKey: `asan_computer_lab_layout_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'chem_lab_specs', storageKey: `asan_chem_lab_specs_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'weather_prefs', storageKey: `asan_weather_prefs_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'calendar_nav_mode', storageKey: `asan_calendar_nav_mode_v1_${userKey}`, rawIsJson: false },
    { stateKey: 'sidenav_view_mode', storageKey: `asan_sidenav_view_mode_v1_${userKey}`, rawIsJson: false },
    { stateKey: 'study_pulse_state', storageKey: `asan_study_pulse_v1_${userKey}`, rawIsJson: true },
    { stateKey: 'tuition_planner_state', storageKey: `asan_tuition_planner_v1_${userKey}`, rawIsJson: true },
  ];
}

function mirrorServerStateToLocalStorage(
  userKey: string,
  stateKey: WorkspaceStateKey,
  payload: unknown
): void {
  if (typeof window === 'undefined' || payload === undefined || payload === null) return;
  const spec = getLocalMirrorsForBootstrap(userKey).find((m) => m.stateKey === stateKey);
  if (!spec) return;
  try {
    if (spec.rawIsJson === false) {
      if (typeof payload === 'string') {
        localStorage.setItem(spec.storageKey, payload);
      } else if (typeof payload === 'boolean') {
        localStorage.setItem(spec.storageKey, String(payload));
      } else if (payload && typeof payload === 'object' && 'value' in (payload as Record<string, unknown>)) {
        localStorage.setItem(spec.storageKey, String((payload as { value: unknown }).value ?? ''));
      }
    } else {
      localStorage.setItem(spec.storageKey, JSON.stringify(payload));
    }
  } catch {
    // ignore storage quota overflow
  }
}

export async function hydrateWorkspaceStatesFromDb(
  userKey: string,
  isGuest: boolean
): Promise<Record<string, CachedStateEntry>> {
  if (!userKey || isGuest || userKey === 'guest') return {};
  const existing = hydratingPromises.get(userKey);
  if (existing) return existing;

  const task = (async () => {
    try {
      const res = await apiFetch<{ states?: Record<string, CachedStateEntry> }>('/api/workspace-state');
      const serverStates = res?.states && typeof res.states === 'object' ? res.states : {};
      hydratedByUser.set(userKey, { ...serverStates });

      // Mirror server states down to localStorage so instant synchronous readers stay accurate
      for (const [key, entry] of Object.entries(serverStates)) {
        mirrorServerStateToLocalStorage(userKey, key as WorkspaceStateKey, entry?.payload);
      }

      // Backfill any locally created user items that haven't been persisted to DB yet
      const mirrors = getLocalMirrorsForBootstrap(userKey);
      for (const item of mirrors) {
        if (item.stateKey in serverStates) continue;
        try {
          const raw = localStorage.getItem(item.storageKey);
          if (raw === null || raw === '') continue;
          let parsed: unknown = raw;
          if (item.rawIsJson !== false) {
            parsed = JSON.parse(raw);
          }
          if (JSON.stringify(parsed).length > 1_800_000) continue;
          const saved = await apiFetch<{ key: string; payload: unknown; updatedAt: string }>(
            `/api/workspace-state/${encodeURIComponent(item.stateKey)}`,
            {
              method: 'PUT',
              body: JSON.stringify({ payload: parsed }),
            }
          ).catch(() => null);
          if (saved) {
            const bucket = hydratedByUser.get(userKey) || {};
            bucket[item.stateKey] = { payload: saved.payload, updatedAt: saved.updatedAt };
            hydratedByUser.set(userKey, bucket);
          }
        } catch {
          // ignore invalid local value
        }
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent(WORKSPACE_STATES_HYDRATED_EVENT, {
            detail: { userKey, states: hydratedByUser.get(userKey) || {} },
          })
        );
      }
      return hydratedByUser.get(userKey) || {};
    } catch {
      return hydratedByUser.get(userKey) || {};
    } finally {
      hydratingPromises.delete(userKey);
    }
  })();

  hydratingPromises.set(userKey, task);
  return task;
}

async function flushWorkspaceStateKey(
  userKey: string,
  stateKey: WorkspaceStateKey,
  payload: unknown
): Promise<void> {
  if (!userKey || userKey === 'guest') return;
  try {
    const serialized = JSON.stringify(payload ?? null);
    if (serialized.length > 1_900_000) return;
    const saved = await apiFetch<{ payload: unknown; updatedAt: string }>(
      `/api/workspace-state/${encodeURIComponent(stateKey)}`,
      {
        method: 'PUT',
        body: JSON.stringify({ payload }),
      }
    );
    const bucket = hydratedByUser.get(userKey) || {};
    bucket[stateKey] = {
      payload: saved?.payload ?? payload,
      updatedAt: saved?.updatedAt || new Date().toISOString(),
    };
    hydratedByUser.set(userKey, bucket);
  } catch {
    // localStorage cache retains copy for offline/retry
  }
}

export function saveWorkspaceStateToDb(
  userKey: string,
  stateKey: WorkspaceStateKey,
  payload: unknown,
  options?: { isGuest?: boolean; debounceMs?: number }
): void {
  const isGuest = options?.isGuest ?? (userKey === 'guest' || !userKey);
  if (isGuest) return;

  const bucket = hydratedByUser.get(userKey) || {};
  bucket[stateKey] = { payload, updatedAt: new Date().toISOString() };
  hydratedByUser.set(userKey, bucket);

  const timerMapKey = `${userKey}:${stateKey}`;
  const prevTimer = pendingTimers.get(timerMapKey);
  if (prevTimer !== undefined && typeof window !== 'undefined') {
    window.clearTimeout(prevTimer);
    pendingTimers.delete(timerMapKey);
  }

  pendingPayloads.set(timerMapKey, { stateKey, payload });
  const delay = options?.debounceMs ?? 450;

  if (delay <= 0 || typeof window === 'undefined') {
    pendingPayloads.delete(timerMapKey);
    void flushWorkspaceStateKey(userKey, stateKey, payload);
    return;
  }

  const tid = window.setTimeout(() => {
    pendingTimers.delete(timerMapKey);
    const latest = pendingPayloads.get(timerMapKey);
    pendingPayloads.delete(timerMapKey);
    if (latest) {
      void flushWorkspaceStateKey(userKey, latest.stateKey, latest.payload);
    }
  }, delay);
  pendingTimers.set(timerMapKey, tid);
}

export const workspaceStateSync = {
  readLocal: <T>(userKey: string, key: string, fallback: T): T => {
    try {
      const raw = localStorage.getItem(`asan_ws_${userKey}_${key}`);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },
  writeLocal: <T>(userKey: string, key: string, val: T): void => {
    try {
      localStorage.setItem(`asan_ws_${userKey}_${key}`, JSON.stringify(val));
    } catch {}
  },
  loadKey: async <T>(userKey: string, _isGuest: boolean, key: string, fallback: T): Promise<T> => {
    return workspaceStateSync.readLocal(userKey, key, fallback);
  },
  saveKey: async <T>(userKey: string, _signedIn: boolean, key: string, val: T): Promise<void> => {
    workspaceStateSync.writeLocal(userKey, key, val);
  },
  save: <T>(userKeyOrKey: string, keyOrVal: string | T, valOrUndefined?: T): void => {
    if (valOrUndefined === undefined) {
      workspaceStateSync.writeLocal('user', userKeyOrKey, keyOrVal);
    } else {
      workspaceStateSync.writeLocal(userKeyOrKey, keyOrVal as string, valOrUndefined);
    }
  },
};
