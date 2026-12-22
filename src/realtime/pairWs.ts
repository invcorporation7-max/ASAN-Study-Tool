import crypto from 'crypto';
import type http from 'http';
import { WebSocket, WebSocketServer } from 'ws';

export type PairHalfMode = 'full' | 'left' | 'right';

interface PairClientMeta {
  ws: WebSocket;
  clientId: string;
  half: PairHalfMode;
  appKey: string;
}

interface StoredAppState {
  state: unknown;
  senderId: string;
  seq: number;
  updatedAt: number;
}

export interface PairRoom {
  roomCode: string;
  createdAt: number;
  lastActiveAt: number;
  clients: Map<WebSocket, PairClientMeta>;
  latestStateByApp: Record<string, StoredAppState>;
}

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_ROOMS = 200;
const MAX_CLIENTS_PER_ROOM = 12;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const pairRooms = new Map<string, PairRoom>();

function sanitizeHalf(raw: unknown): PairHalfMode {
  if (raw === 'left' || raw === 'right') return raw;
  return 'full';
}

function pruneExpiredPairRooms() {
  const now = Date.now();
  for (const [code, room] of pairRooms.entries()) {
    if (now - room.lastActiveAt > ROOM_TTL_MS) {
      for (const client of room.clients.keys()) {
        try {
          client.close(1001, 'Pairing room expired');
        } catch {
          // ignore
        }
      }
      pairRooms.delete(code);
    }
  }
  while (pairRooms.size >= MAX_ROOMS) {
    const oldestKey = pairRooms.keys().next().value;
    if (!oldestKey) break;
    pairRooms.delete(oldestKey);
  }
}

function generatePairRoomCode(): string {
  for (let attempt = 0; attempt < 25; attempt++) {
    let code = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) {
      code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    if (!pairRooms.has(code)) return code;
  }
  return `PR${crypto.randomBytes(2).toString('hex').toUpperCase()}`.slice(0, 6);
}

function safeSend(ws: WebSocket | null, payload: unknown) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // ignore send error
  }
}

function getRoomPresenceSnapshot(room: PairRoom) {
  const halves: PairHalfMode[] = [];
  for (const meta of room.clients.values()) {
    halves.push(meta.half);
  }
  return {
    peerCount: room.clients.size,
    halves,
  };
}

function broadcastPresence(room: PairRoom) {
  const snapshot = getRoomPresenceSnapshot(room);
  const envelope = JSON.stringify({
    type: 'presence',
    roomCode: room.roomCode,
    peerCount: snapshot.peerCount,
    halves: snapshot.halves,
  });
  for (const client of room.clients.keys()) {
    if (client.readyState === WebSocket.OPEN) {
      try {
        client.send(envelope);
      } catch {
        // ignore
      }
    }
  }
}

export function createPairRoom(): { roomCode: string; createdAt: number } {
  pruneExpiredPairRooms();
  const roomCode = generatePairRoomCode();
  const now = Date.now();
  pairRooms.set(roomCode, {
    roomCode,
    createdAt: now,
    lastActiveAt: now,
    clients: new Map(),
    latestStateByApp: {},
  });
  return { roomCode, createdAt: now };
}

export function getPairRoomInfo(rawCode: string): {
  exists: boolean;
  peerCount: number;
  halves: PairHalfMode[];
  apps: string[];
} {
  pruneExpiredPairRooms();
  const code = String(rawCode || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) {
    return { exists: false, peerCount: 0, halves: [], apps: [] };
  }
  const room = pairRooms.get(code);
  if (!room) {
    return { exists: false, peerCount: 0, halves: [], apps: [] };
  }
  const presence = getRoomPresenceSnapshot(room);
  return {
    exists: true,
    peerCount: presence.peerCount,
    halves: presence.halves,
    apps: Object.keys(room.latestStateByApp),
  };
}

export function attachDevicePairWebSocketServer(server: http.Server) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2 * 1024 * 1024 });

  server.on('upgrade', (req, socket, head) => {
    try {
      const host = req.headers.host || 'localhost:3000';
      const parsed = new URL(req.url || '/', `http://${host}`);
      if (parsed.pathname !== '/ws/pair') {
        return; // Preserve Vite HMR and sibling WS paths
      }

      const roomCode = String(parsed.searchParams.get('room') || '')
        .trim()
        .toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(roomCode)) {
        socket.write('HTTP/1.1 400 Invalid Pair Room Code\r\n\r\n');
        socket.destroy();
        return;
      }

      pruneExpiredPairRooms();
      let room = pairRooms.get(roomCode);
      if (!room) {
        // Re-vivify valid 6-char room code seamlessly if host restarted
        const now = Date.now();
        room = {
          roomCode,
          createdAt: now,
          lastActiveAt: now,
          clients: new Map(),
          latestStateByApp: {},
        };
        pairRooms.set(roomCode, room);
      }

      if (room.clients.size >= MAX_CLIENTS_PER_ROOM) {
        socket.write('HTTP/1.1 429 Pair Room Full\r\n\r\n');
        socket.destroy();
        return;
      }

      const initialHalf = sanitizeHalf(parsed.searchParams.get('half'));
      const initialApp = String(parsed.searchParams.get('app') || 'general').slice(0, 40);
      const clientId = String(parsed.searchParams.get('clientId') || crypto.randomUUID()).slice(0, 64);

      wss.handleUpgrade(req, socket, head, (ws) => {
        if (!room) return;
        room.lastActiveAt = Date.now();
        const meta: PairClientMeta = {
          ws,
          clientId,
          half: initialHalf,
          appKey: initialApp,
        };
        room.clients.set(ws, meta);

        const presence = getRoomPresenceSnapshot(room);
        safeSend(ws, {
          type: 'joined',
          roomCode,
          clientId,
          peerCount: presence.peerCount,
          halves: presence.halves,
          latestStates: room.latestStateByApp,
        });
        broadcastPresence(room);

        ws.on('message', (raw) => {
          if (!room) return;
          room.lastActiveAt = Date.now();
          try {
            const msg = JSON.parse(raw.toString()) as {
              type?: string;
              half?: unknown;
              appKey?: string;
              senderId?: string;
              seq?: number;
              state?: unknown;
            };
            if (!msg || typeof msg.type !== 'string') return;
            if (msg.type === 'ping') {
              safeSend(ws, { type: 'pong' });
              return;
            }
            if (msg.type === 'update_half') {
              meta.half = sanitizeHalf(msg.half);
              broadcastPresence(room);
              return;
            }
            if (msg.type === 'state_sync' && msg.appKey && msg.state !== undefined) {
              const appKey = String(msg.appKey).slice(0, 40);
              const senderId = String(msg.senderId || meta.clientId).slice(0, 64);
              const seq = typeof msg.seq === 'number' ? msg.seq : Date.now();
              room.latestStateByApp[appKey] = {
                state: msg.state,
                senderId,
                seq,
                updatedAt: Date.now(),
              };
              const envelope = JSON.stringify({
                type: 'state_sync',
                roomCode,
                appKey,
                senderId,
                seq,
                state: msg.state,
              });
              for (const peer of room.clients.keys()) {
                if (peer !== ws && peer.readyState === WebSocket.OPEN) {
                  try {
                    peer.send(envelope);
                  } catch {
                    // ignore
                  }
                }
              }
            }
          } catch {
            // ignore malformed ws message
          }
        });

        ws.on('close', () => {
          if (!room) return;
          room.clients.delete(ws);
          broadcastPresence(room);
        });
      });
    } catch {
      socket.destroy();
    }
  });
}
