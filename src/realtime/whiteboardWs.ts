import type http from 'http';
import { WebSocket, WebSocketServer } from 'ws';

interface WhiteboardClient {
  ws: WebSocket;
  roomId: string;
  userId: string;
  name: string;
  color: string;
  isAlive: boolean;
}

const roomClients = new Map<string, Set<WhiteboardClient>>();

function safeSend(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function getRoomUsers(roomId: string) {
  const set = roomClients.get(roomId);
  if (!set) return [];
  const seen = new Set<string>();
  const users: { userId: string; name: string; color: string }[] = [];
  for (const client of set) {
    if (client.ws.readyState !== WebSocket.OPEN) continue;
    if (seen.has(client.userId)) continue;
    seen.add(client.userId);
    users.push({ userId: client.userId, name: client.name, color: client.color });
  }
  return users;
}

export function broadcastWhiteboardRoom(
  roomId: string,
  payload: unknown,
  excludeUserId?: string
) {
  const set = roomClients.get(roomId);
  if (!set) return;
  for (const client of set) {
    if (excludeUserId && client.userId === excludeUserId) continue;
    safeSend(client.ws, payload);
  }
}

export function broadcastWhiteboardPresence(roomId: string) {
  broadcastWhiteboardRoom(roomId, {
    type: 'presence',
    roomId,
    users: getRoomUsers(roomId),
  });
}

export function attachWhiteboardWebSocketServer(server: http.Server) {
  const wss = new WebSocketServer({ noServer: true });

  const heartbeat = setInterval(() => {
    for (const [, set] of roomClients) {
      for (const client of set) {
        if (!client.isAlive) {
          client.ws.terminate();
          set.delete(client);
          continue;
        }
        client.isAlive = false;
        try {
          client.ws.ping();
        } catch {
          // ignore
        }
      }
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  server.on('upgrade', (req, socket, head) => {
    try {
      const host = req.headers.host || 'localhost:3000';
      const parsed = new URL(req.url || '/', `http://${host}`);
      if (parsed.pathname !== '/ws/whiteboard') {
        return; // Strictly ignore Vite HMR and /ws Forum WebSocket
      }

      const roomId = (parsed.searchParams.get('room') || 'default-room').slice(0, 64);
      const userId = (parsed.searchParams.get('userId') || `u-${Date.now()}`).slice(0, 64);
      const name = (parsed.searchParams.get('name') || 'Collaborator').slice(0, 48);
      const color = (parsed.searchParams.get('color') || '#1D4ED8').slice(0, 20);

      wss.handleUpgrade(req, socket, head, (ws) => {
        const client: WhiteboardClient = {
          ws,
          roomId,
          userId,
          name,
          color,
          isAlive: true,
        };
        if (!roomClients.has(roomId)) {
          roomClients.set(roomId, new Set());
        }
        roomClients.get(roomId)!.add(client);

        safeSend(ws, {
          type: 'ready',
          roomId,
          userId,
          users: getRoomUsers(roomId),
        });
        broadcastWhiteboardPresence(roomId);

        ws.on('pong', () => {
          client.isAlive = true;
        });

        ws.on('message', (raw) => {
          client.isAlive = true;
          try {
            const msg = JSON.parse(raw.toString()) as {
              type?: string;
              x?: number;
              y?: number;
              pageId?: string;
              state?: unknown;
              name?: string;
            };
            if (!msg || typeof msg.type !== 'string') return;
            if (msg.type === 'ping') {
              safeSend(ws, { type: 'pong' });
              return;
            }
            if (msg.type === 'cursor') {
              broadcastWhiteboardRoom(
                roomId,
                {
                  type: 'cursor',
                  userId,
                  name: msg.name ? String(msg.name).slice(0, 48) : client.name,
                  color: client.color,
                  x: Number(msg.x || 0),
                  y: Number(msg.y || 0),
                  pageId: msg.pageId ? String(msg.pageId) : undefined,
                },
                userId
              );
              return;
            }
            if (msg.type === 'state' && msg.state) {
              broadcastWhiteboardRoom(
                roomId,
                {
                  type: 'state',
                  roomId,
                  senderId: userId,
                  state: msg.state,
                },
                userId
              );
            }
          } catch {
            // ignore malformed ws message
          }
        });

        ws.on('close', () => {
          const set = roomClients.get(roomId);
          if (set) {
            set.delete(client);
            if (set.size === 0) {
              roomClients.delete(roomId);
            } else {
              broadcastWhiteboardPresence(roomId);
            }
          }
        });
      });
    } catch {
      socket.destroy();
    }
  });
}
