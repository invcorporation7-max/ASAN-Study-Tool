import {
  A4_HEIGHT,
  A4_WIDTH,
  createDefaultBoard,
  type ActiveTool,
  type BoardDocument,
  type InkToolTab,
  type PageViewMode,
  type SideDrawerTab,
  type WritingBoxState,
} from '../types/board';

const SESSION_PREFIX = 'asan-paper-session-v1:';
const OFFLINE_PREFIX = 'asan-paper-offline:';
const UI_STATE_PREFIX = 'asan-paper-ui:';
const PAD_BOX_PREFIX = 'asan-paper-pad-box:';
const PAD_PREFS_KEY = 'asan-paper-pad-prefs';
const CUSTOM_COLORS_KEY = 'asan-custom-colors';
const USER_PROFILE_KEY = 'asan-paper-user';

const TOTAL_BUDGET_BYTES = 4.2 * 1024 * 1024;

export interface OfflineEnvelope {
  board: BoardDocument;
  dirty: boolean;
  savedAt: number;
}

export interface PersistedUiState {
  activePageId?: string;
  activeTool?: ActiveTool;
  inkTab?: InkToolTab;
  drawerTab?: SideDrawerTab;
  drawerExpanded?: boolean;
  zoom?: number;
  pageViewMode?: PageViewMode;
}

function estimateLocalStorageBytes(): number {
  let total = 0;
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k) continue;
      const v = window.localStorage.getItem(k) || '';
      total += (k.length + v.length) * 2;
    }
  } catch {
    return 0;
  }
  return total;
}

function pruneOldSnapshotsIfNeeded(activeRoomId: string) {
  try {
    if (estimateLocalStorageBytes() < TOTAL_BUDGET_BYTES) return;
    const candidates: { key: string; dirty: boolean; savedAt: number }[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k || !k.startsWith(OFFLINE_PREFIX)) continue;
      if (k === `${OFFLINE_PREFIX}${activeRoomId}`) continue;
      try {
        const parsed = JSON.parse(window.localStorage.getItem(k) || '{}') as Partial<OfflineEnvelope>;
        candidates.push({
          key: k,
          dirty: Boolean(parsed.dirty),
          savedAt: Number(parsed.savedAt) || 0,
        });
      } catch {
        candidates.push({ key: k, dirty: false, savedAt: 0 });
      }
    }
    // Delete clean snapshots oldest-first, then dirty snapshots oldest-first
    candidates.sort((a, b) => {
      if (a.dirty !== b.dirty) return a.dirty ? 1 : -1;
      return a.savedAt - b.savedAt;
    });
    for (const c of candidates) {
      window.localStorage.removeItem(c.key);
      if (estimateLocalStorageBytes() < TOTAL_BUDGET_BYTES * 0.85) break;
    }
  } catch {
    // ignore quota check failures
  }
}

export function saveSessionBoardSnapshot(roomId: string, board: BoardDocument) {
  const json = JSON.stringify(board);
  try {
    window.sessionStorage.setItem(`${SESSION_PREFIX}${roomId}`, json);
  } catch {
    // ignore
  }
  try {
    pruneOldSnapshotsIfNeeded(roomId);
    window.localStorage.setItem(`${SESSION_PREFIX}${roomId}`, json);
  } catch {
    // ignore
  }
}

export function saveOfflineBoardSnapshot(roomId: string, board: BoardDocument, dirty: boolean) {
  try {
    pruneOldSnapshotsIfNeeded(roomId);
    const env: OfflineEnvelope = { board, dirty, savedAt: Date.now() };
    window.localStorage.setItem(`${OFFLINE_PREFIX}${roomId}`, JSON.stringify(env));
  } catch {
    // ignore
  }
}

export function getOfflineEnvelope(roomId: string): OfflineEnvelope | null {
  try {
    const raw = window.localStorage.getItem(`${OFFLINE_PREFIX}${roomId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfflineEnvelope;
    if (parsed?.board && Array.isArray(parsed.board.pages) && parsed.board.pages.length > 0) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export function markOfflineBoardClean(roomId: string, board: BoardDocument) {
  saveOfflineBoardSnapshot(roomId, board, false);
}

export function getBestLocalSnapshot(
  roomId: string,
  fallbackTitle = 'ASAN Paper Notebook'
): BoardDocument {
  let sessBoard: BoardDocument | null = null;
  try {
    const sRaw =
      window.sessionStorage.getItem(`${SESSION_PREFIX}${roomId}`) ||
      window.localStorage.getItem(`${SESSION_PREFIX}${roomId}`);
    if (sRaw) {
      const parsed = JSON.parse(sRaw) as BoardDocument;
      if (Array.isArray(parsed?.pages) && parsed.pages.length > 0) sessBoard = parsed;
    }
  } catch {
    // ignore
  }
  const offEnv = getOfflineEnvelope(roomId);
  if (sessBoard && offEnv?.board) {
    return (offEnv.board.updatedAt || 0) > (sessBoard.updatedAt || 0) ? offEnv.board : sessBoard;
  }
  return offEnv?.board || sessBoard || createDefaultBoard(roomId, fallbackTitle);
}

export function loadPersistedUiState(roomId: string): PersistedUiState {
  try {
    const raw =
      window.sessionStorage.getItem(`${UI_STATE_PREFIX}${roomId}`) ||
      window.localStorage.getItem(`${UI_STATE_PREFIX}${roomId}`);
    if (raw) return JSON.parse(raw) as PersistedUiState;
  } catch {
    // ignore
  }
  return {};
}

export function savePersistedUiState(roomId: string, ui: PersistedUiState) {
  const json = JSON.stringify(ui);
  try {
    window.sessionStorage.setItem(`${UI_STATE_PREFIX}${roomId}`, json);
  } catch {
    // ignore
  }
  try {
    window.localStorage.setItem(`${UI_STATE_PREFIX}${roomId}`, json);
  } catch {
    // ignore
  }
}

export function loadPadBoxState(roomId: string): WritingBoxState | null {
  try {
    const raw =
      window.sessionStorage.getItem(`${PAD_BOX_PREFIX}${roomId}`) ||
      window.localStorage.getItem(`${PAD_BOX_PREFIX}${roomId}`);
    if (raw) return JSON.parse(raw) as WritingBoxState;
  } catch {
    // ignore
  }
  return null;
}

export function savePadBoxState(roomId: string, box: WritingBoxState) {
  const json = JSON.stringify(box);
  try {
    window.sessionStorage.setItem(`${PAD_BOX_PREFIX}${roomId}`, json);
    window.localStorage.setItem(`${PAD_BOX_PREFIX}${roomId}`, json);
  } catch {
    // ignore
  }
}

export function loadPadPrefs(): { stylusOnly: boolean } {
  try {
    const raw =
      window.localStorage.getItem(PAD_PREFS_KEY) ||
      window.sessionStorage.getItem(PAD_PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as { stylusOnly?: boolean };
      return { stylusOnly: Boolean(p.stylusOnly) };
    }
  } catch {
    // ignore
  }
  return { stylusOnly: false };
}

export function savePadPrefs(prefs: { stylusOnly: boolean }) {
  const json = JSON.stringify(prefs);
  try {
    window.localStorage.setItem(PAD_PREFS_KEY, json);
    window.sessionStorage.setItem(PAD_PREFS_KEY, json);
  } catch {
    // ignore
  }
}

export const CUSTOM_SWATCH_DEFAULTS = [
  '#0F172A',
  '#1D4ED8',
  '#DC2626',
  '#059669',
  '#7C3AED',
  '#EA580C',
];

export function loadCustomSwatches(): string[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_COLORS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.length > 0) return arr.slice(0, 14);
    }
  } catch {
    // ignore
  }
  return CUSTOM_SWATCH_DEFAULTS;
}

export function saveCustomSwatches(colors: string[]) {
  try {
    window.localStorage.setItem(CUSTOM_COLORS_KEY, JSON.stringify(colors.slice(0, 14)));
  } catch {
    // ignore
  }
}

export function loadAsanUserProfile(): { userId: string; name: string; color: string } {
  try {
    const raw = window.localStorage.getItem(USER_PROFILE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as { userId?: string; name?: string; color?: string };
      if (p.userId && p.name && p.color) {
        return { userId: p.userId, name: p.name, color: p.color };
      }
    }
  } catch {
    // ignore
  }
  const palette = ['#1D4ED8', '#059669', '#7C3AED', '#DC2626', '#D97706', '#0284C7'];
  const profile = {
    userId: `u-${Math.random().toString(36).slice(2, 9)}`,
    name: `Student-${Math.floor(10 + Math.random() * 89)}`,
    color: palette[Math.floor(Math.random() * palette.length)],
  };
  saveAsanUserProfile(profile);
  return profile;
}

export function saveAsanUserProfile(profile: { userId: string; name: string; color: string }) {
  try {
    window.localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function exportBoardAsFile(board: BoardDocument) {
  const payload = {
    format: 'asan-paper-notebook',
    version: 2,
    exportedAt: new Date().toISOString(),
    board,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const safeSlug = (board.title || 'asan-paper-notebook')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'asan-paper';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeSlug}.asan.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function importBoardFromFile(file: File, currentRoomId: string): Promise<BoardDocument> {
  const txt = await file.text();
  const parsed = JSON.parse(txt) as { board?: BoardDocument; pages?: BoardDocument['pages']; title?: string };
  const rawBoard: Partial<BoardDocument> = parsed.board || parsed;
  if (!rawBoard || !Array.isArray(rawBoard.pages) || rawBoard.pages.length === 0) {
    throw new Error('Invalid .asan.json notebook format.');
  }
  const pages = rawBoard.pages.slice(0, 60).map((p, idx) => ({
    ...p,
    id: p.id || `page-imp-${idx}-${Date.now().toString(36)}`,
    title: p.title || `Page ${idx + 1}`,
    template: p.template || 'blank',
    tint: p.tint || 'pure-white',
    lineSpacing: p.lineSpacing || 28,
    showMargin: p.showMargin ?? false,
    width: p.width || A4_WIDTH,
    height: p.height || A4_HEIGHT,
    strokes: Array.isArray(p.strokes) ? p.strokes : [],
    elements: Array.isArray(p.elements) ? p.elements : [],
  }));
  return {
    roomId: currentRoomId,
    title: rawBoard.title || file.name.replace(/\.asan\.json$/i, '').replace(/\.json$/i, ''),
    pages,
    updatedAt: Date.now(),
  };
}
