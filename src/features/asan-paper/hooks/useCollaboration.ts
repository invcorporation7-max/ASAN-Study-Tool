import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  BoardDocument,
  BoardElement,
  CollaboratorPresence,
  CompanionToolSync,
  GeometryToolState,
  LaserTrail,
  PageData,
  Stroke,
  WebRtcSignalPayload,
  WritingBoxState,
  WsClientMessage,
  WsServerMessage,
} from '../types/board';
import {
  getBestLocalSnapshot,
  getOfflineEnvelope,
  markOfflineBoardClean,
  saveOfflineBoardSnapshot,
  saveSessionBoardSnapshot,
} from '../utils/storageSync';

export interface UseCollaborationOptions {
  roomId: string;
  initialTitle?: string;
  apiBasePath?: string;
  wsPath?: string;
  userId: string;
  userName: string;
  userColor: string;
  readOnly?: boolean;
  onBeforeRemoteMutation?: () => void;
}

export function useCollaboration(opts: UseCollaborationOptions) {
  const {
    roomId,
    initialTitle = 'ASAN Paper Notebook',
    apiBasePath = '/api/asan-paper',
    wsPath = '/ws/asan-paper',
    userId,
    userName,
    userColor,
    readOnly = false,
    onBeforeRemoteMutation,
  } = opts;

  const [board, setBoardState] = useState<BoardDocument>(() =>
    getBestLocalSnapshot(roomId, initialTitle)
  );
  const [users, setUsers] = useState<CollaboratorPresence[]>([]);
  const [connected, setConnected] = useState(false);
  const [hasPendingOffline, setHasPendingOffline] = useState(() =>
    Boolean(getOfflineEnvelope(roomId)?.dirty)
  );
  const [remoteLasers, setRemoteLasers] = useState<Record<string, LaserTrail[]>>({});

  const wsRef = useRef<WebSocket | null>(null);
  const isSyncingOfflineRef = useRef(false);
  const pendingPageMutationsRef = useRef<Map<string, number>>(new Map());
  const pendingMessagesRef = useRef<WsClientMessage[]>([]);
  const boardRef = useRef(board);
  boardRef.current = board;

  const onBeforeRemoteRef = useRef(onBeforeRemoteMutation);
  onBeforeRemoteRef.current = onBeforeRemoteMutation;

  // Companion & WebRTC listener refs
  const onBoxUpdateRef = useRef<((box: WritingBoxState) => void) | null>(null);
  const onBoxNudgeRef = useRef<((nudge: { pageId: string; dx: number; dy: number }) => void) | null>(null);
  const onToolSyncRef = useRef<((tool: CompanionToolSync) => void) | null>(null);
  const onGeometrySyncRef = useRef<((geo: GeometryToolState) => void) | null>(null);
  const onStrokeLiveRef = useRef<((pageId: string, stroke: Stroke | null) => void) | null>(null);
  const onCompanionUndoRef = useRef<((pageId: string) => void) | null>(null);
  const onCompanionRedoRef = useRef<((pageId: string) => void) | null>(null);
  const onPadMetaRef = useRef<((meta: { phoneAspect: number; active: boolean }) => void) | null>(null);
  const onWebRtcSignalRef = useRef<
    ((fromUserId: string, signal: WebRtcSignalPayload) => void) | null
  >(null);

  // Save session snapshot cleanly on every board change
  useEffect(() => {
    saveSessionBoardSnapshot(roomId, board);
  }, [roomId, board]);

  const flushOfflineSnapshotNow = useCallback(
    async (explicitBoard?: BoardDocument) => {
      if (readOnly) return false;
      const target = explicitBoard || getOfflineEnvelope(roomId)?.board || boardRef.current;
      isSyncingOfflineRef.current = true;
      try {
        const res = await fetch(`${apiBasePath}/rooms/${encodeURIComponent(roomId)}/snapshot`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: target.title, pages: target.pages }),
        });
        if (!res.ok) return false;
        const json = (await res.json()) as { ok?: boolean };
        if (json.ok) {
          markOfflineBoardClean(roomId, target);
          setHasPendingOffline(false);
          return true;
        }
        return false;
      } catch {
        return false;
      } finally {
        isSyncingOfflineRef.current = false;
      }
    },
    [apiBasePath, readOnly, roomId]
  );

  const sendWs = useCallback(
    (msg: WsClientMessage) => {
      if (readOnly && msg.type !== 'join' && msg.type !== 'cursor:move') return;
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        try {
          wsRef.current.send(JSON.stringify(msg));
          return;
        } catch {
          // queue below
        }
      }
      if (!readOnly && !msg.type.startsWith('cursor:') && !msg.type.startsWith('laser:')) {
        pendingMessagesRef.current = [...pendingMessagesRef.current.slice(-249), msg];
      }
    },
    [readOnly]
  );

  // Initial room fetch & offline queue reconnect listener
  useEffect(() => {
    let cancelled = false;
    const offEnv = getOfflineEnvelope(roomId);
    if (offEnv?.dirty && typeof navigator !== 'undefined' && navigator.onLine) {
      void flushOfflineSnapshotNow(offEnv.board);
    }

    void (async () => {
      try {
        const res = await fetch(`${apiBasePath}/rooms/${encodeURIComponent(roomId)}`);
        if (!res.ok) return;
        const data = (await res.json()) as { ok?: boolean; board?: BoardDocument };
        if (cancelled || !data?.ok || !data.board || isSyncingOfflineRef.current) return;
        if (getOfflineEnvelope(roomId)?.dirty) return;

        const now = Date.now();
        setBoardState((prev) => {
          const mergedPages = data.board!.pages.map((srvPg) => {
            const localMod = pendingPageMutationsRef.current.get(srvPg.id) || 0;
            if (now - localMod < 4000) {
              return prev.pages.find((lp) => lp.id === srvPg.id) || srvPg;
            }
            return srvPg;
          });
          // Only overwrite if server has meaningful content or local board is fresh empty
          const localHasContent = prev.pages.some(
            (p) => p.strokes.length > 0 || p.elements.length > 0
          );
          const srvHasContent = mergedPages.some(
            (p) => p.strokes.length > 0 || p.elements.length > 0
          );
          if (localHasContent && !srvHasContent) return prev;
          return { ...data.board!, pages: mergedPages };
        });
      } catch {
        // stay offline cleanly
      }
    })();

    const onOnline = () => {
      if (getOfflineEnvelope(roomId)?.dirty) {
        void flushOfflineSnapshotNow();
      }
    };
    window.addEventListener('online', onOnline);
    return () => {
      cancelled = true;
      window.removeEventListener('online', onOnline);
    };
  }, [apiBasePath, flushOfflineSnapshotNow, roomId]);

  // WebSocket relay connection
  useEffect(() => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}${wsPath}`);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      ws.send(
        JSON.stringify({
          type: 'join',
          roomId,
          userId,
          name: userName,
          color: userColor,
          pageId: boardRef.current.pages[0]?.id || '',
        } satisfies WsClientMessage)
      );
      if (getOfflineEnvelope(roomId)?.dirty && !readOnly) {
        void flushOfflineSnapshotNow().then((ok) => {
          if (ok) {
            const q = pendingMessagesRef.current;
            pendingMessagesRef.current = [];
            for (const m of q) {
              if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
            }
          }
        });
      } else {
        const q = pendingMessagesRef.current;
        pendingMessagesRef.current = [];
        for (const m of q) {
          if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
        }
      }
    };

    ws.onclose = () => {
      setConnected(false);
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as WsServerMessage;
        if (!msg || typeof msg.type !== 'string') return;

        if (msg.type === 'sync:init') {
          setUsers(msg.users || []);
          if (isSyncingOfflineRef.current || getOfflineEnvelope(roomId)?.dirty) return;
          setBoardState((prev) => {
            const srvHas = msg.board.pages.some((p) => p.strokes.length > 0 || p.elements.length > 0);
            const locHas = prev.pages.some((p) => p.strokes.length > 0 || p.elements.length > 0);
            if (locHas && !srvHas) return prev;
            return msg.board;
          });
          return;
        }

        if (msg.type === 'presence:update') {
          setUsers(msg.users || []);
          return;
        }

        if (msg.type === 'cursor:move') {
          setUsers((prev) =>
            prev.map((u) =>
              u.userId === msg.userId ? { ...u, pageId: msg.pageId, cursor: msg.cursor } : u
            )
          );
          return;
        }

        if (msg.type === 'laser:draw') {
          setRemoteLasers((prev) => {
            const arr = prev[msg.pageId] || [];
            const idx = arr.findIndex((t) => t.id === msg.trail.id);
            const nextArr =
              idx >= 0
                ? arr.map((t, i) => (i === idx ? msg.trail : t))
                : [...arr.slice(-18), msg.trail];
            return { ...prev, [msg.pageId]: nextArr };
          });
          return;
        }

        if (msg.type === 'laser:clear') {
          setRemoteLasers((prev) => ({ ...prev, [msg.pageId]: [] }));
          return;
        }

        if (msg.type === 'webrtc:signal') {
          onWebRtcSignalRef.current?.(msg.fromUserId, msg.signal);
          return;
        }

        if (msg.type === 'companion:box-update') {
          onBoxUpdateRef.current?.(msg.box);
          return;
        }
        if (msg.type === 'companion:box-nudge') {
          onBoxNudgeRef.current?.(msg.nudge);
          return;
        }
        if (msg.type === 'companion:tool-sync') {
          onToolSyncRef.current?.(msg.tool);
          return;
        }
        if (msg.type === 'companion:geometry-sync') {
          onGeometrySyncRef.current?.(msg.geometryTools);
          return;
        }
        if (msg.type === 'companion:stroke-live') {
          onStrokeLiveRef.current?.(msg.pageId, msg.stroke);
          return;
        }
        if (msg.type === 'companion:undo') {
          onCompanionUndoRef.current?.(msg.pageId);
          return;
        }
        if (msg.type === 'companion:redo') {
          onCompanionRedoRef.current?.(msg.pageId);
          return;
        }
        if (msg.type === 'companion:pad-meta') {
          onPadMetaRef.current?.({ phoneAspect: msg.phoneAspect, active: msg.active });
          return;
        }

        // Board content mutations from remote collaborator / companion pad
        onBeforeRemoteRef.current?.();
        setBoardState((prev) => applyClientMutationToBoard(prev, msg));
      } catch {
        // ignore invalid frames
      }
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [flushOfflineSnapshotNow, readOnly, roomId, userColor, userId, userName, wsPath]);

  const mutateLocal = useCallback(
    (
      updater: (prev: BoardDocument) => BoardDocument,
      wsMsg?: WsClientMessage | null,
      touchedPageId?: string
    ) => {
      if (readOnly) return;
      if (touchedPageId) {
        pendingPageMutationsRef.current.set(touchedPageId, Date.now());
      }
      setBoardState((prev) => {
        const next = { ...updater(prev), updatedAt: Date.now() };
        const isOnline = typeof navigator === 'undefined' || navigator.onLine;
        const wsOpen = wsRef.current?.readyState === WebSocket.OPEN;
        if (!isOnline || !wsOpen) {
          saveOfflineBoardSnapshot(roomId, next, true);
          setHasPendingOffline(true);
        } else {
          saveOfflineBoardSnapshot(roomId, next, false);
        }
        return next;
      });
      if (wsMsg) sendWs(wsMsg);
    },
    [readOnly, roomId, sendWs]
  );

  const setBoardTitle = (title: string) =>
    mutateLocal((b) => ({ ...b, title }), { type: 'board:title', title });

  const addPage = (page: PageData, index?: number) =>
    mutateLocal(
      (b) => {
        const pages = [...b.pages];
        const i = typeof index === 'number' ? Math.max(0, Math.min(pages.length, index)) : pages.length;
        pages.splice(i, 0, page);
        return { ...b, pages };
      },
      { type: 'page:add', page, index },
      page.id
    );

  const updatePage = (pageId: string, patch: Partial<PageData>) =>
    mutateLocal(
      (b) => ({
        ...b,
        pages: b.pages.map((p) => (p.id === pageId ? { ...p, ...patch } : p)),
      }),
      { type: 'page:update', pageId, patch },
      pageId
    );

  const deletePage = (pageId: string) =>
    mutateLocal(
      (b) => (b.pages.length <= 1 ? b : { ...b, pages: b.pages.filter((p) => p.id !== pageId) }),
      { type: 'page:delete', pageId },
      pageId
    );

  const addStroke = (pageId: string, stroke: Stroke) =>
    mutateLocal(
      (b) => ({
        ...b,
        pages: b.pages.map((p) => (p.id === pageId ? { ...p, strokes: [...p.strokes, stroke] } : p)),
      }),
      { type: 'stroke:add', pageId, stroke },
      pageId
    );

  const replacePageStrokes = (pageId: string, strokes: Stroke[]) =>
    mutateLocal(
      (b) => ({
        ...b,
        pages: b.pages.map((p) => (p.id === pageId ? { ...p, strokes } : p)),
      }),
      { type: 'stroke:replace-page', pageId, strokes },
      pageId
    );

  const clearPageInk = (pageId: string) =>
    mutateLocal(
      (b) => ({
        ...b,
        pages: b.pages.map((p) => (p.id === pageId ? { ...p, strokes: [] } : p)),
      }),
      { type: 'page:clear-ink', pageId },
      pageId
    );

  const upsertElement = (pageId: string, element: BoardElement) =>
    mutateLocal(
      (b) => ({
        ...b,
        pages: b.pages.map((p) => {
          if (p.id !== pageId) return p;
          const idx = p.elements.findIndex((e) => e.id === element.id);
          const nextEls =
            idx >= 0
              ? p.elements.map((e, i) => (i === idx ? element : e))
              : [...p.elements, element];
          return { ...p, elements: nextEls };
        }),
      }),
      { type: 'element:upsert', pageId, element },
      pageId
    );

  const deleteElements = (pageId: string, elementIds: string[]) =>
    mutateLocal(
      (b) => {
        const del = new Set(elementIds);
        return {
          ...b,
          pages: b.pages.map((p) =>
            p.id === pageId ? { ...p, elements: p.elements.filter((e) => !del.has(e.id)) } : p
          ),
        };
      },
      { type: 'element:delete', pageId, elementIds },
      pageId
    );

  const reorderElements = (pageId: string, elementIds: string[]) =>
    mutateLocal(
      (b) => ({
        ...b,
        pages: b.pages.map((p) => {
          if (p.id !== pageId) return p;
          const m = new Map(p.elements.map((e) => [e.id, e]));
          const out: BoardElement[] = [];
          for (const id of elementIds) {
            const el = m.get(id);
            if (el) {
              out.push(el);
              m.delete(id);
            }
          }
          for (const rem of m.values()) out.push(rem);
          return { ...p, elements: out };
        }),
      }),
      { type: 'element:reorder', pageId, elementIds },
      pageId
    );

  const replaceBoard = (nextBoard: BoardDocument) =>
    mutateLocal(() => ({ ...nextBoard, roomId }), { type: 'board:replace', board: nextBoard });

  const sendCursorMove = (pageId: string, cursor: { x: number; y: number } | null) =>
    sendWs({ type: 'cursor:move', pageId, cursor });

  const sendLaserDraw = (pageId: string, trail: LaserTrail) =>
    sendWs({ type: 'laser:draw', pageId, trail });

  const sendLaserClear = (pageId: string) => sendWs({ type: 'laser:clear', pageId });

  return {
    board,
    users,
    connected,
    hasPendingOffline,
    remoteLasers,
    flushOfflineSnapshotNow,
    setBoardTitle,
    addPage,
    updatePage,
    deletePage,
    addStroke,
    replacePageStrokes,
    clearPageInk,
    upsertElement,
    deleteElements,
    reorderElements,
    replaceBoard,
    sendCursorMove,
    sendLaserDraw,
    sendLaserClear,
    sendCompanionBoxUpdate: (box: WritingBoxState) => sendWs({ type: 'companion:box-update', box }),
    sendCompanionBoxNudge: (nudge: { pageId: string; dx: number; dy: number }) =>
      sendWs({ type: 'companion:box-nudge', nudge }),
    sendCompanionToolSync: (tool: CompanionToolSync) =>
      sendWs({ type: 'companion:tool-sync', tool }),
    sendCompanionGeometrySync: (geometryTools: GeometryToolState) =>
      sendWs({ type: 'companion:geometry-sync', geometryTools }),
    sendCompanionStrokeLive: (pageId: string, stroke: Stroke | null) =>
      sendWs({ type: 'companion:stroke-live', pageId, stroke }),
    sendCompanionUndo: (pageId: string) => sendWs({ type: 'companion:undo', pageId }),
    sendCompanionRedo: (pageId: string) => sendWs({ type: 'companion:redo', pageId }),
    sendCompanionPadMeta: (phoneAspect: number, active: boolean) =>
      sendWs({ type: 'companion:pad-meta', phoneAspect, active }),
    sendWebRtcSignal: (signal: WebRtcSignalPayload, targetUserId?: string) =>
      sendWs({ type: 'webrtc:signal', signal, targetUserId }),
    listeners: {
      onBoxUpdateRef,
      onBoxNudgeRef,
      onToolSyncRef,
      onGeometrySyncRef,
      onStrokeLiveRef,
      onCompanionUndoRef,
      onCompanionRedoRef,
      onPadMetaRef,
      onWebRtcSignalRef,
    },
  };
}

function applyClientMutationToBoard(b: BoardDocument, msg: WsServerMessage): BoardDocument {
  switch (msg.type) {
    case 'board:title':
      return { ...b, title: msg.title, updatedAt: Date.now() };
    case 'page:add': {
      if (b.pages.some((p) => p.id === msg.page.id)) return b;
      const pages = [...b.pages];
      const i = typeof msg.index === 'number' ? Math.max(0, Math.min(pages.length, msg.index)) : pages.length;
      pages.splice(i, 0, msg.page);
      return { ...b, pages, updatedAt: Date.now() };
    }
    case 'page:update':
      return {
        ...b,
        pages: b.pages.map((p) => (p.id === msg.pageId ? { ...p, ...msg.patch } : p)),
        updatedAt: Date.now(),
      };
    case 'page:delete':
      return b.pages.length <= 1
        ? b
        : { ...b, pages: b.pages.filter((p) => p.id !== msg.pageId), updatedAt: Date.now() };
    case 'stroke:add':
      return {
        ...b,
        pages: b.pages.map((p) =>
          p.id === msg.pageId && !p.strokes.some((s) => s.id === msg.stroke.id)
            ? { ...p, strokes: [...p.strokes, msg.stroke] }
            : p
        ),
        updatedAt: Date.now(),
      };
    case 'stroke:replace-page':
      return {
        ...b,
        pages: b.pages.map((p) => (p.id === msg.pageId ? { ...p, strokes: msg.strokes } : p)),
        updatedAt: Date.now(),
      };
    case 'page:clear-ink':
      return {
        ...b,
        pages: b.pages.map((p) => (p.id === msg.pageId ? { ...p, strokes: [] } : p)),
        updatedAt: Date.now(),
      };
    case 'element:upsert':
      return {
        ...b,
        pages: b.pages.map((p) => {
          if (p.id !== msg.pageId) return p;
          const idx = p.elements.findIndex((e) => e.id === msg.element.id);
          const next =
            idx >= 0
              ? p.elements.map((e, i) => (i === idx ? msg.element : e))
              : [...p.elements, msg.element];
          return { ...p, elements: next };
        }),
        updatedAt: Date.now(),
      };
    case 'element:delete': {
      const del = new Set(msg.elementIds);
      return {
        ...b,
        pages: b.pages.map((p) =>
          p.id === msg.pageId
            ? { ...p, elements: p.elements.filter((e) => !del.has(e.id)) }
            : p
        ),
        updatedAt: Date.now(),
      };
    }
    case 'element:reorder':
      return {
        ...b,
        pages: b.pages.map((p) => {
          if (p.id !== msg.pageId) return p;
          const m = new Map(p.elements.map((e) => [e.id, e]));
          const out: BoardElement[] = [];
          for (const id of msg.elementIds) {
            const el = m.get(id);
            if (el) {
              out.push(el);
              m.delete(id);
            }
          }
          for (const rem of m.values()) out.push(rem);
          return { ...p, elements: out };
        }),
        updatedAt: Date.now(),
      };
    case 'board:replace':
      return msg.board;
    default:
      return b;
  }
}
