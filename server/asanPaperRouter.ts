import http from 'http';
import express, { type Express } from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { WebSocketServer, WebSocket } from 'ws';
import type {
  BoardDocument,
  BoardElement,
  CollaboratorPresence,
  PageData,
  Stroke,
  WsClientMessage,
  WsServerMessage,
} from '../src/features/asan-paper/types/board.ts';

interface RoomState {
  board: BoardDocument;
  clients: Map<WebSocket, CollaboratorPresence>;
  persistTimer?: NodeJS.Timeout;
  evictTimer?: NodeJS.Timeout;
}

const rooms = new Map<string, RoomState>();

let supabaseClient: SupabaseClient | null = null;
function getSupabase(): SupabaseClient | null {
  if (supabaseClient) return supabaseClient;
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (url && key) {
    supabaseClient = createClient(url, key, { auth: { persistSession: false } });
  }
  return supabaseClient;
}

function sanitizeRoomId(raw: string): string {
  const cleaned = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  return cleaned.length >= 3 ? cleaned : 'asan-studio';
}

function sanitizeText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.trim().slice(0, maxLen) || fallback;
}

function clampNum(v: unknown, min: number, max: number, round = false): number | undefined {
  if (v === undefined || v === null) return undefined;
  const n = Number(v);
  if (!Number.isFinite(n)) return undefined;
  const clamped = Math.max(min, Math.min(max, n));
  return round ? Math.round(clamped) : clamped;
}

function createServerDefaultBoard(roomId: string): BoardDocument {
  const now = Date.now();
  return {
    roomId,
    title: 'ASAN Paper Notebook',
    updatedAt: now,
    pages: [
      {
        id: `page-1-${now.toString(36)}`,
        title: 'Ruled Notes',
        template: 'ruled',
        tint: 'ivory',
        lineSpacing: 28,
        marginPx: 78,
        showMargin: true,
        magneticGrid: false,
        graphSquareCm: 1,
        graphSubdivisions: 5,
        pagePreset: 'a4',
        width: 794,
        height: 1123,
        blankPageBorder: 'none',
        blankBorderColor: '#94A3B8',
        blankBorderWidth: 1.5,
        blankBorderInset: 28,
        showPageNumber: false,
        pageNumberPosition: 'bottom-right',
        pageNumberFormat: 'x-of-y',
        showFileTitle: false,
        fileTitlePosition: 'top-left',
        strokes: [],
        elements: [],
      },
      {
        id: `page-2-${(now + 1).toString(36)}`,
        title: 'Diagrams & Geometry',
        template: 'blank',
        tint: 'pure-white',
        lineSpacing: 28,
        marginPx: 78,
        showMargin: false,
        magneticGrid: false,
        graphSquareCm: 1,
        graphSubdivisions: 5,
        pagePreset: 'a4',
        width: 794,
        height: 1123,
        blankPageBorder: 'none',
        blankBorderColor: '#94A3B8',
        blankBorderWidth: 1.5,
        blankBorderInset: 28,
        showPageNumber: false,
        pageNumberPosition: 'bottom-right',
        pageNumberFormat: 'x-of-y',
        showFileTitle: false,
        fileTitlePosition: 'top-left',
        strokes: [],
        elements: [],
      },
    ],
  };
}

async function loadRoomFromStore(rawRoomId: string): Promise<RoomState> {
  const roomId = sanitizeRoomId(rawRoomId);
  const existing = rooms.get(roomId);
  if (existing) {
    if (existing.evictTimer) {
      clearTimeout(existing.evictTimer);
      existing.evictTimer = undefined;
    }
    return existing;
  }

  let board: BoardDocument | null = null;
  const sb = getSupabase();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('asan_boards')
        .select('room_id, title, state, updated_at')
        .eq('room_id', roomId)
        .maybeSingle();
      if (!error && data && data.state && Array.isArray(data.state.pages) && data.state.pages.length > 0) {
        board = {
          roomId,
          title: sanitizeText(data.title, 120, 'ASAN Paper Notebook'),
          pages: data.state.pages as PageData[],
          updatedAt: data.updated_at ? new Date(data.updated_at).getTime() : Date.now(),
        };
      }
    } catch (e) {
      console.warn('ASAN Paper Supabase read skipped:', e instanceof Error ? e.message : e);
    }
  }

  if (!board) {
    board = createServerDefaultBoard(roomId);
  }

  const room: RoomState = {
    board,
    clients: new Map(),
  };
  rooms.set(roomId, room);
  return room;
}

async function persistRoomNow(
  room: RoomState
): Promise<{ ok: boolean; persistedToDb: boolean; error?: string }> {
  if (room.persistTimer) {
    clearTimeout(room.persistTimer);
    room.persistTimer = undefined;
  }
  const sb = getSupabase();
  if (!sb) {
    return { ok: true, persistedToDb: false };
  }
  try {
    const { error } = await sb.from('asan_boards').upsert(
      {
        room_id: room.board.roomId,
        title: room.board.title,
        state: { pages: room.board.pages },
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'room_id' }
    );
    if (error) {
      return { ok: false, persistedToDb: false, error: error.message };
    }
    return { ok: true, persistedToDb: true };
  } catch (err) {
    return {
      ok: false,
      persistedToDb: false,
      error: err instanceof Error ? err.message : 'Supabase upsert failed',
    };
  }
}

function scheduleRoomPersist(room: RoomState) {
  if (room.persistTimer) clearTimeout(room.persistTimer);
  room.persistTimer = setTimeout(() => {
    void persistRoomNow(room);
  }, 1200);
}

function sanitizePagePatch(p: Partial<PageData>): Partial<PageData> {
  const out: Partial<PageData> = {};
  if ('title' in p) out.title = sanitizeText(p.title, 80, 'Untitled Page');
  if (p.template) out.template = p.template;
  if (p.tint) out.tint = p.tint;
  if ('customBgColor' in p) {
    out.customBgColor = typeof p.customBgColor === 'string' ? p.customBgColor.slice(0, 24) : undefined;
  }
  if ('customLineColor' in p) {
    out.customLineColor = typeof p.customLineColor === 'string' ? p.customLineColor.slice(0, 24) : undefined;
  }
  if ('dotColor' in p) {
    out.dotColor = typeof p.dotColor === 'string' ? p.dotColor.slice(0, 24) : undefined;
  }
  if ('dotDistancePx' in p) {
    out.dotDistancePx = p.dotDistancePx === undefined ? undefined : clampNum(p.dotDistancePx, 12, 96, true);
  }
  if ('lineSpacing' in p) {
    const v = clampNum(p.lineSpacing, 12, 80, true);
    if (v !== undefined) out.lineSpacing = v;
  }
  if ('marginPx' in p) {
    out.marginPx = p.marginPx === undefined ? undefined : clampNum(p.marginPx, 0, 240, true);
  }
  if (typeof p.showMargin === 'boolean') out.showMargin = p.showMargin;
  if (typeof p.magneticGrid === 'boolean') out.magneticGrid = p.magneticGrid;
  if ('graphSquareCm' in p) {
    out.graphSquareCm = p.graphSquareCm === undefined ? undefined : clampNum(p.graphSquareCm, 0.25, 10, false);
  }
  if ('graphSubdivisions' in p) {
    out.graphSubdivisions =
      p.graphSubdivisions === undefined ? undefined : clampNum(p.graphSubdivisions, 2, 20, true);
  }
  if (p.pagePreset) out.pagePreset = p.pagePreset;
  if ('width' in p) {
    const w = clampNum(p.width, 320, 3200, true);
    if (w !== undefined) out.width = w;
  }
  if ('height' in p) {
    const h = clampNum(p.height, 320, 3200, true);
    if (h !== undefined) out.height = h;
  }
  if (p.blankPageBorder) out.blankPageBorder = p.blankPageBorder;
  if ('blankBorderColor' in p) {
    out.blankBorderColor = typeof p.blankBorderColor === 'string' ? p.blankBorderColor.slice(0, 24) : undefined;
  }
  if ('blankBorderWidth' in p) {
    out.blankBorderWidth = clampNum(p.blankBorderWidth, 0.5, 12, false);
  }
  if ('blankBorderInset' in p) {
    out.blankBorderInset = clampNum(p.blankBorderInset, 8, 120, true);
  }
  if (typeof p.showPageNumber === 'boolean') out.showPageNumber = p.showPageNumber;
  if (p.pageNumberPosition) out.pageNumberPosition = p.pageNumberPosition;
  if (p.pageNumberFormat) out.pageNumberFormat = p.pageNumberFormat;
  if (typeof p.showFileTitle === 'boolean') out.showFileTitle = p.showFileTitle;
  if (p.fileTitlePosition) out.fileTitlePosition = p.fileTitlePosition;
  return out;
}

function broadcastToRoom(room: RoomState, payload: WsServerMessage, excludeSocket?: WebSocket) {
  const raw = JSON.stringify(payload);
  for (const [sock] of room.clients) {
    if (sock === excludeSocket) continue;
    if (sock.readyState === WebSocket.OPEN) {
      try {
        sock.send(raw);
      } catch {
        // ignore closed socket race
      }
    }
  }
}

function applyRoomMutation(room: RoomState, msg: WsClientMessage): boolean {
  const b = room.board;
  switch (msg.type) {
    case 'board:title':
      b.title = sanitizeText(msg.title, 120, 'ASAN Paper Notebook');
      b.updatedAt = Date.now();
      return true;
    case 'page:add': {
      if (b.pages.length >= 60) return false;
      const idx = typeof msg.index === 'number' ? Math.max(0, Math.min(b.pages.length, msg.index)) : b.pages.length;
      if (!b.pages.some((p) => p.id === msg.page.id)) {
        b.pages.splice(idx, 0, msg.page);
        b.updatedAt = Date.now();
        return true;
      }
      return false;
    }
    case 'page:update': {
      const patch = sanitizePagePatch(msg.patch || {});
      b.pages = b.pages.map((p) => (p.id === msg.pageId ? { ...p, ...patch } : p));
      b.updatedAt = Date.now();
      return true;
    }
    case 'page:delete': {
      if (b.pages.length <= 1) return false;
      b.pages = b.pages.filter((p) => p.id !== msg.pageId);
      b.updatedAt = Date.now();
      return true;
    }
    case 'page:reorder': {
      const orderMap = new Map(b.pages.map((p) => [p.id, p]));
      const next: PageData[] = [];
      for (const id of msg.pageIds) {
        const pg = orderMap.get(id);
        if (pg) {
          next.push(pg);
          orderMap.delete(id);
        }
      }
      for (const rem of orderMap.values()) next.push(rem);
      b.pages = next;
      b.updatedAt = Date.now();
      return true;
    }
    case 'stroke:add': {
      const pg = b.pages.find((p) => p.id === msg.pageId);
      if (!pg) return false;
      if (!pg.strokes.some((s) => s.id === msg.stroke.id)) {
        pg.strokes.push(msg.stroke as Stroke);
      }
      b.updatedAt = Date.now();
      return true;
    }
    case 'stroke:delete': {
      const pg = b.pages.find((p) => p.id === msg.pageId);
      if (!pg) return false;
      const delSet = new Set(msg.strokeIds);
      pg.strokes = pg.strokes.filter((s) => !delSet.has(s.id));
      b.updatedAt = Date.now();
      return true;
    }
    case 'stroke:replace-page': {
      const pg = b.pages.find((p) => p.id === msg.pageId);
      if (!pg) return false;
      pg.strokes = msg.strokes;
      b.updatedAt = Date.now();
      return true;
    }
    case 'page:clear-ink': {
      const pg = b.pages.find((p) => p.id === msg.pageId);
      if (!pg) return false;
      pg.strokes = [];
      b.updatedAt = Date.now();
      return true;
    }
    case 'element:upsert': {
      const pg = b.pages.find((p) => p.id === msg.pageId);
      if (!pg) return false;
      const idx = pg.elements.findIndex((e) => e.id === msg.element.id);
      if (idx >= 0) pg.elements[idx] = msg.element as BoardElement;
      else pg.elements.push(msg.element as BoardElement);
      b.updatedAt = Date.now();
      return true;
    }
    case 'element:delete': {
      const pg = b.pages.find((p) => p.id === msg.pageId);
      if (!pg) return false;
      const delSet = new Set(msg.elementIds);
      pg.elements = pg.elements.filter((e) => !delSet.has(e.id));
      b.updatedAt = Date.now();
      return true;
    }
    case 'element:reorder': {
      const pg = b.pages.find((p) => p.id === msg.pageId);
      if (!pg) return false;
      const map = new Map(pg.elements.map((e) => [e.id, e]));
      const ordered: BoardElement[] = [];
      for (const id of msg.elementIds) {
        const el = map.get(id);
        if (el) {
          ordered.push(el);
          map.delete(id);
        }
      }
      for (const rem of map.values()) ordered.push(rem);
      pg.elements = ordered;
      b.updatedAt = Date.now();
      return true;
    }
    case 'board:replace': {
      if (Array.isArray(msg.board?.pages) && msg.board.pages.length > 0) {
        room.board = {
          roomId: b.roomId,
          title: sanitizeText(msg.board.title, 120, b.title),
          pages: msg.board.pages.slice(0, 60),
          updatedAt: Date.now(),
        };
        return true;
      }
      return false;
    }
    default:
      return false;
  }
}

export function createAsanPaperRouter() {
  const router = express.Router();
  router.use(express.json({ limit: '16mb' }));

  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'asan-paper',
      supabaseConfigured: Boolean(getSupabase()),
      activeRooms: rooms.size,
    });
  });

  router.get('/rooms/:roomId', async (req, res) => {
    try {
      const room = await loadRoomFromStore(req.params.roomId);
      return res.json({ ok: true, board: room.board });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to load ASAN Paper room',
      });
    }
  });

  router.post('/rooms/:roomId/snapshot', async (req, res) => {
    try {
      const room = await loadRoomFromStore(req.params.roomId);
      const body = req.body as Partial<BoardDocument> | undefined;
      if (!body || !Array.isArray(body.pages) || body.pages.length === 0) {
        return res.status(400).json({ ok: false, error: 'pages array is required.' });
      }
      const validPages: PageData[] = [];
      for (const p of body.pages.slice(0, 60)) {
        if (
          p &&
          typeof p.id === 'string' &&
          p.id.trim().length >= 1 &&
          p.id.trim().length <= 80 &&
          Array.isArray(p.strokes) &&
          Array.isArray(p.elements)
        ) {
          validPages.push({
            ...p,
            id: p.id.trim().slice(0, 80),
            title: sanitizeText(p.title, 80, 'Page'),
          });
        }
      }
      if (validPages.length === 0) {
        return res.status(400).json({ ok: false, error: 'No valid pages found in snapshot.' });
      }
      room.board = {
        roomId: room.board.roomId,
        title: sanitizeText(body.title, 120, room.board.title),
        pages: validPages,
        updatedAt: Date.now(),
      };

      const persisted = await persistRoomNow(room);
      broadcastToRoom(room, { type: 'board:replace', board: room.board });

      if (!persisted.ok) {
        return res.status(503).json({
          ok: false,
          persistedToDb: false,
          error: persisted.error || 'Database persist failed',
        });
      }
      return res.json({
        ok: true,
        persistedToDb: persisted.persistedToDb,
        board: room.board,
      });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Snapshot save failed',
      });
    }
  });

  return router;
}

export function attachAsanPaperWebSocketServer(
  server: http.Server,
  options?: { wsPath?: string }
) {
  const wsPath = options?.wsPath || '/ws/asan-paper';
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 * 1024 });

  server.on('upgrade', (request, socket, head) => {
    try {
      const host = request.headers.host || 'localhost';
      const parsed = new URL(request.url || '/', `http://${host}`);
      if (parsed.pathname !== wsPath) {
        return; // leave other WebSockets (Vite HMR, /ws/whiteboard, /ws/project, /ws/lab-link) intact
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } catch {
      // ignore malformed upgrade URL
    }
  });

  wss.on('connection', (ws) => {
    let joinedRoomId: string | null = null;
    let joinedUserId = '';

    ws.on('message', async (rawBuf) => {
      try {
        const msg = JSON.parse(rawBuf.toString('utf8')) as WsClientMessage;
        if (!msg || typeof msg.type !== 'string') return;

        if (msg.type === 'join') {
          const roomId = sanitizeRoomId(msg.roomId);
          const room = await loadRoomFromStore(roomId);
          joinedRoomId = roomId;
          joinedUserId = sanitizeText(msg.userId, 64, `u-${Date.now().toString(36)}`);
          const presence: CollaboratorPresence = {
            userId: joinedUserId,
            name: sanitizeText(msg.name, 48, 'Student'),
            color: sanitizeText(msg.color, 24, '#1D4ED8'),
            pageId: sanitizeText(msg.pageId, 80, room.board.pages[0]?.id || ''),
            cursor: null,
          };
          room.clients.set(ws, presence);
          const users = Array.from(room.clients.values());
          ws.send(JSON.stringify({ type: 'sync:init', board: room.board, users } satisfies WsServerMessage));
          broadcastToRoom(room, { type: 'presence:update', users }, ws);
          return;
        }

        if (!joinedRoomId) return;
        const room = rooms.get(joinedRoomId);
        if (!room) return;

        if (msg.type === 'cursor:move') {
          const me = room.clients.get(ws);
          if (me) {
            me.pageId = msg.pageId;
            me.cursor = msg.cursor;
          }
          broadcastToRoom(
            room,
            { type: 'cursor:move', userId: joinedUserId, pageId: msg.pageId, cursor: msg.cursor },
            ws
          );
          return;
        }

        if (msg.type === 'laser:draw' || msg.type === 'laser:clear') {
          broadcastToRoom(room, msg, ws);
          return;
        }

        if (msg.type === 'webrtc:signal') {
          const payload: WsServerMessage = {
            type: 'webrtc:signal',
            fromUserId: joinedUserId,
            targetUserId: msg.targetUserId,
            signal: msg.signal,
          };
          if (msg.targetUserId) {
            const raw = JSON.stringify(payload);
            for (const [sock, pres] of room.clients) {
              if (pres.userId === msg.targetUserId && sock.readyState === WebSocket.OPEN) {
                sock.send(raw);
              }
            }
          } else {
            broadcastToRoom(room, payload, ws);
          }
          return;
        }

        if (
          msg.type === 'companion:box-update' ||
          msg.type === 'companion:box-nudge' ||
          msg.type === 'companion:tool-sync' ||
          msg.type === 'companion:geometry-sync' ||
          msg.type === 'companion:stroke-live' ||
          msg.type === 'companion:undo' ||
          msg.type === 'companion:redo' ||
          msg.type === 'companion:pad-meta'
        ) {
          broadcastToRoom(room, msg, ws);
          return;
        }

        const mutated = applyRoomMutation(room, msg);
        if (mutated) {
          scheduleRoomPersist(room);
          broadcastToRoom(room, msg as WsServerMessage, ws);
        }
      } catch {
        // ignore malformed client frames
      }
    });

    ws.on('close', () => {
      if (!joinedRoomId) return;
      const room = rooms.get(joinedRoomId);
      if (!room) return;
      room.clients.delete(ws);
      const users = Array.from(room.clients.values());
      broadcastToRoom(room, { type: 'presence:update', users });
      if (room.clients.size === 0 && getSupabase()) {
        room.evictTimer = setTimeout(() => {
          const latest = rooms.get(room.board.roomId);
          if (latest && latest.clients.size === 0) {
            rooms.delete(room.board.roomId);
          }
        }, 30 * 60 * 1000);
      }
    });
  });

  return wss;
}

export function mountAsanPaperBackend(
  app: Express,
  server: http.Server,
  options?: { apiBase?: string; wsPath?: string }
) {
  const apiBase = options?.apiBase || '/api/asan-paper';
  app.use(apiBase, createAsanPaperRouter());
  attachAsanPaperWebSocketServer(server, { wsPath: options?.wsPath || '/ws/asan-paper' });
}
