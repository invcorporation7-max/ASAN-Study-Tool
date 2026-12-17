import crypto from 'crypto';
import type http from 'http';
import { WebSocket, WebSocketServer } from 'ws';

export interface ProjectionRoom {
  roomCode: string;
  hostToken: string;
  createdAt: number;
  lastActiveAt: number;
  hostSocket: WebSocket | null;
  viewers: Set<WebSocket>;
  latestStateJson: string | null;
}

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_ROOMS = 100;
const MAX_VIEWERS_PER_ROOM = 25;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const projectionRooms = new Map<string, ProjectionRoom>();

function pruneExpiredRooms() {
  const now = Date.now();
  for (const [code, room] of projectionRooms.entries()) {
    if (now - room.lastActiveAt > ROOM_TTL_MS) {
      for (const v of room.viewers) {
        try {
          v.close(1001, 'Room expired');
        } catch {
          // ignore
        }
      }
      if (room.hostSocket) {
        try {
          room.hostSocket.close(1001, 'Room expired');
        } catch {
          // ignore
        }
      }
      projectionRooms.delete(code);
    }
  }
  while (projectionRooms.size >= MAX_ROOMS) {
    const oldestKey = projectionRooms.keys().next().value;
    if (!oldestKey) break;
    projectionRooms.delete(oldestKey);
  }
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 25; attempt++) {
    let code = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) {
      code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    if (!projectionRooms.has(code)) return code;
  }
  return `FB${crypto.randomBytes(2).toString('hex').toUpperCase()}`.slice(0, 6);
}

function safeSend(ws: WebSocket | null, payload: unknown) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // ignore send error
  }
}

export function createProjectionRoom(): { roomCode: string; hostToken: string } {
  pruneExpiredRooms();
  const roomCode = generateRoomCode();
  const hostToken = crypto.randomBytes(24).toString('hex');
  const now = Date.now();
  projectionRooms.set(roomCode, {
    roomCode,
    hostToken,
    createdAt: now,
    lastActiveAt: now,
    hostSocket: null,
    viewers: new Set(),
    latestStateJson: null,
  });
  return { roomCode, hostToken };
}

export function getProjectionRoomInfo(rawCode: string): {
  exists: boolean;
  viewerCount: number;
  hasScene: boolean;
} {
  pruneExpiredRooms();
  const code = String(rawCode || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) {
    return { exists: false, viewerCount: 0, hasScene: false };
  }
  const room = projectionRooms.get(code);
  if (!room) {
    return { exists: false, viewerCount: 0, hasScene: false };
  }
  return {
    exists: true,
    viewerCount: room.viewers.size,
    hasScene: Boolean(room.latestStateJson),
  };
}

export function getActiveProjectionRoomCount(): number {
  pruneExpiredRooms();
  return projectionRooms.size;
}

function tokensEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function attachProjectionWebSocketServer(server: http.Server) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2 * 1024 * 1024 });

  server.on('upgrade', (req, socket, head) => {
    try {
      const host = req.headers.host || 'localhost:3000';
      const parsed = new URL(req.url || '/', `http://${host}`);
      if (parsed.pathname !== '/ws/project') {
        return; // Preserve Vite HMR, /ws Forum, and /ws/whiteboard
      }

      const roomCode = String(parsed.searchParams.get('room') || '')
        .trim()
        .toUpperCase();
      const role = parsed.searchParams.get('role') === 'host' ? 'host' : 'viewer';
      const room = projectionRooms.get(roomCode);

      if (!room) {
        socket.write('HTTP/1.1 404 Room Not Found\r\n\r\n');
        socket.destroy();
        return;
      }

      if (role === 'viewer' && room.viewers.size >= MAX_VIEWERS_PER_ROOM) {
        socket.write('HTTP/1.1 429 Room Full\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(req, socket, head, (ws) => {
        room.lastActiveAt = Date.now();
        let authenticatedHost = false;

        if (role === 'viewer') {
          room.viewers.add(ws);
          safeSend(ws, { type: 'joined', roomCode, role: 'viewer' });
          if (room.latestStateJson) {
            safeSend(ws, {
              type: 'state_update',
              payload: JSON.parse(room.latestStateJson),
            });
          }
          safeSend(room.hostSocket, {
            type: 'viewer_count',
            count: room.viewers.size,
          });
        }

        ws.on('message', (raw) => {
          room.lastActiveAt = Date.now();
          try {
            const msg = JSON.parse(raw.toString()) as {
              type?: string;
              hostToken?: string;
              payload?: unknown;
            };
            if (!msg || typeof msg.type !== 'string') return;
            if (msg.type === 'ping') {
              safeSend(ws, { type: 'pong' });
              return;
            }
            if (role === 'host' && msg.type === 'auth') {
              const token = String(msg.hostToken || '');
              if (tokensEqual(token, room.hostToken)) {
                authenticatedHost = true;
                room.hostSocket = ws;
                safeSend(ws, {
                  type: 'host_ready',
                  roomCode,
                  viewerCount: room.viewers.size,
                });
              } else {
                safeSend(ws, { type: 'error', message: 'Invalid host token' });
                ws.close(1008, 'Unauthorized');
              }
              return;
            }
            if (role === 'host' && authenticatedHost && msg.type === 'state_update' && msg.payload) {
              const serialized = JSON.stringify(msg.payload);
              room.latestStateJson = serialized;
              const envelope = JSON.stringify({
                type: 'state_update',
                payload: msg.payload,
              });
              for (const viewer of room.viewers) {
                if (viewer.readyState === WebSocket.OPEN) {
                  viewer.send(envelope);
                }
              }
            }
          } catch {
            // ignore malformed ws message
          }
        });

        ws.on('close', () => {
          if (role === 'viewer') {
            room.viewers.delete(ws);
            safeSend(room.hostSocket, {
              type: 'viewer_count',
              count: room.viewers.size,
            });
          } else if (role === 'host' && room.hostSocket === ws) {
            room.hostSocket = null;
          }
        });
      });
    } catch {
      socket.destroy();
    }
  });
}
