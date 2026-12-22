import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';

export type PairAppKey =
  | 'chemistry-lab'
  | 'physics-lab'
  | 'computer-lab'
  | 'biology-lab';

export type PairHalfMode = 'full' | 'left' | 'right';

export interface PendingPairSession {
  roomCode: string;
  half: PairHalfMode;
  appKey: PairAppKey;
  savedAt: number;
}

const PENDING_PAIR_STORAGE_KEY = 'asan_pending_pair_session_v1';

export function savePendingPairSession(session: PendingPairSession): void {
  try {
    sessionStorage.setItem(PENDING_PAIR_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
}

export function peekPendingPairSession(): PendingPairSession | null {
  try {
    const raw = sessionStorage.getItem(PENDING_PAIR_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingPairSession>;
    if (
      !parsed ||
      typeof parsed.roomCode !== 'string' ||
      !/^[A-Z0-9]{6}$/.test(parsed.roomCode) ||
      typeof parsed.appKey !== 'string'
    ) {
      return null;
    }
    if (Date.now() - Number(parsed.savedAt || 0) > 10 * 60 * 1000) {
      sessionStorage.removeItem(PENDING_PAIR_STORAGE_KEY);
      return null;
    }
    return {
      roomCode: parsed.roomCode,
      half: parsed.half === 'left' || parsed.half === 'right' ? parsed.half : 'full',
      appKey: parsed.appKey as PairAppKey,
      savedAt: Number(parsed.savedAt || Date.now()),
    };
  } catch {
    return null;
  }
}

export function consumePendingPairSession(appKey: PairAppKey): PendingPairSession | null {
  const existing = peekPendingPairSession();
  if (!existing || existing.appKey !== appKey) return null;
  try {
    sessionStorage.removeItem(PENDING_PAIR_STORAGE_KEY);
  } catch {
    // ignore
  }
  return existing;
}

export interface UseDevicePairSyncOptions<T> {
  appKey: PairAppKey;
  getSnapshot: () => T;
  applySnapshot: (snapshot: T) => void;
  stateDeps: unknown[];
}

export interface DevicePairController {
  appKey: PairAppKey;
  roomCode: string | null;
  half: PairHalfMode;
  setHalf: (next: PairHalfMode) => void;
  status: 'idle' | 'connecting' | 'connected' | 'error';
  errorMessage: string | null;
  peerCount: number;
  peerHalves: PairHalfMode[];
  qrDataUrl: string | null;
  joinUrl: string;
  createRoom: (preferredHalf?: PairHalfMode) => Promise<void>;
  joinRoom: (rawCode: string, targetHalf?: PairHalfMode) => Promise<boolean>;
  leaveRoom: () => void;
  pushStateNow: () => void;
}

export function useDevicePairSync<T>({
  appKey,
  getSnapshot,
  applySnapshot,
  stateDeps,
}: UseDevicePairSyncOptions<T>): DevicePairController {
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [half, setHalfState] = useState<PairHalfMode>('full');
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [peerCount, setPeerCount] = useState<number>(0);
  const [peerHalves, setPeerHalves] = useState<PairHalfMode[]>([]);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const clientIdRef = useRef<string>(
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `peer-${Math.random().toString(36).slice(2, 10)}`
  );
  const wsRef = useRef<WebSocket | null>(null);
  const seqRef = useRef<number>(1);
  const lastSentHashRef = useRef<string>('');
  const lastAppliedHashRef = useRef<string>('');
  const suppressBroadcastUntilRef = useRef<number>(0);
  const getSnapshotRef = useRef(getSnapshot);
  const applySnapshotRef = useRef(applySnapshot);
  getSnapshotRef.current = getSnapshot;
  applySnapshotRef.current = applySnapshot;

  const halfRef = useRef<PairHalfMode>(half);
  halfRef.current = half;

  const partnerHalf: PairHalfMode = useMemo(() => {
    if (half === 'left') return 'right';
    if (half === 'right') return 'left';
    return 'right';
  }, [half]);

  const joinUrl = useMemo(() => {
    if (!roomCode || typeof window === 'undefined') return '';
    return `${window.location.origin}/?pairRoom=${encodeURIComponent(roomCode)}&half=${partnerHalf}&app=${encodeURIComponent(appKey)}`;
  }, [roomCode, partnerHalf, appKey]);

  // Generate QR image whenever joinUrl changes
  useEffect(() => {
    if (!joinUrl) {
      setQrDataUrl(null);
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(joinUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [joinUrl]);

  // Auto-join if user arrived via ?pairRoom=...&half=...&app=...
  useEffect(() => {
    const pending = consumePendingPairSession(appKey);
    if (pending) {
      setHalfState(pending.half);
      setRoomCode(pending.roomCode);
    }
  }, [appKey]);

  const sendStateSnapshot = useCallback(
    (force = false) => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN || !roomCode) return;
      if (!force && Date.now() < suppressBroadcastUntilRef.current) return;
      try {
        const snapshot = getSnapshotRef.current();
        const serialized = JSON.stringify(snapshot);
        if (!force && (serialized === lastSentHashRef.current || serialized === lastAppliedHashRef.current)) {
          return;
        }
        lastSentHashRef.current = serialized;
        const seq = ++seqRef.current;
        ws.send(
          JSON.stringify({
            type: 'state_sync',
            appKey,
            senderId: clientIdRef.current,
            seq,
            state: snapshot,
          })
        );
      } catch {
        // ignore serialization error
      }
    },
    [appKey, roomCode]
  );

  // Connect WebSocket whenever roomCode is active
  useEffect(() => {
    if (!roomCode) {
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
      setStatus('idle');
      setPeerCount(0);
      setPeerHalves([]);
      return;
    }

    let closedByCleanup = false;
    setStatus('connecting');
    setErrorMessage(null);

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/pair?room=${encodeURIComponent(
      roomCode
    )}&half=${encodeURIComponent(halfRef.current)}&app=${encodeURIComponent(
      appKey
    )}&clientId=${encodeURIComponent(clientIdRef.current)}`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    const pingInterval = window.setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify({ type: 'ping' }));
        } catch {
          // ignore
        }
      }
    }, 25_000);

    ws.onopen = () => {
      if (closedByCleanup) return;
      setStatus('connected');
      setErrorMessage(null);
      // Push initial local state if we're the first host/left device
      if (halfRef.current === 'left' || halfRef.current === 'full') {
        window.setTimeout(() => sendStateSnapshot(true), 120);
      }
    };

    ws.onmessage = (event) => {
      if (closedByCleanup) return;
      try {
        const data = JSON.parse(String(event.data || '{}')) as {
          type?: string;
          peerCount?: number;
          halves?: PairHalfMode[];
          appKey?: string;
          senderId?: string;
          state?: T;
          latestStates?: Record<string, { state?: T; senderId?: string }>;
        };
        if (data.type === 'joined' || data.type === 'presence') {
          if (typeof data.peerCount === 'number') setPeerCount(data.peerCount);
          if (Array.isArray(data.halves)) setPeerHalves(data.halves);
          const initialAppState = data.latestStates?.[appKey];
          if (
            data.type === 'joined' &&
            initialAppState?.state !== undefined &&
            initialAppState.senderId !== clientIdRef.current
          ) {
            const incomingHash = JSON.stringify(initialAppState.state);
            if (incomingHash !== lastAppliedHashRef.current) {
              lastAppliedHashRef.current = incomingHash;
              suppressBroadcastUntilRef.current = Date.now() + 300;
              applySnapshotRef.current(initialAppState.state);
            }
          }
          return;
        }
        if (
          data.type === 'state_sync' &&
          data.appKey === appKey &&
          data.senderId !== clientIdRef.current &&
          data.state !== undefined
        ) {
          const incomingHash = JSON.stringify(data.state);
          if (incomingHash !== lastAppliedHashRef.current) {
            lastAppliedHashRef.current = incomingHash;
            suppressBroadcastUntilRef.current = Date.now() + 300;
            applySnapshotRef.current(data.state);
          }
        }
      } catch {
        // ignore invalid messages
      }
    };

    ws.onerror = () => {
      if (!closedByCleanup) {
        setStatus('error');
        setErrorMessage('Dual-device live connection interrupted.');
      }
    };

    ws.onclose = () => {
      if (!closedByCleanup) {
        setStatus('idle');
      }
    };

    return () => {
      closedByCleanup = true;
      window.clearInterval(pingInterval);
      if (wsRef.current === ws) {
        wsRef.current = null;
      }
      try {
        ws.close();
      } catch {
        // ignore
      }
    };
  }, [roomCode, appKey, sendStateSnapshot]);

  // Debounced auto-sync whenever monitored lab state updates
  useEffect(() => {
    if (!roomCode || status !== 'connected') return;
    const timer = window.setTimeout(() => {
      sendStateSnapshot(false);
    }, 65);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomCode, status, sendStateSnapshot, ...stateDeps]);

  const setHalf = useCallback((next: PairHalfMode) => {
    setHalfState(next);
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify({ type: 'update_half', half: next }));
      } catch {
        // ignore
      }
    }
  }, []);

  const createRoom = useCallback(
    async (preferredHalf: PairHalfMode = 'left') => {
      setErrorMessage(null);
      try {
        const res = await fetch('/api/pair/create', { method: 'POST' });
        if (!res.ok) {
          throw new Error('Could not create pairing room.');
        }
        const data = (await res.json()) as { roomCode: string };
        setHalfState(preferredHalf);
        setRoomCode(data.roomCode);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Unable to start device pairing.');
        setStatus('error');
      }
    },
    []
  );

  const joinRoom = useCallback(async (rawCode: string, targetHalf: PairHalfMode = 'right') => {
    const normalized = rawCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(normalized)) {
      setErrorMessage('Enter a valid 6-character pairing code.');
      return false;
    }
    setErrorMessage(null);
    setHalfState(targetHalf);
    setRoomCode(normalized);
    return true;
  }, []);

  const leaveRoom = useCallback(() => {
    setRoomCode(null);
    setHalfState('full');
    setPeerCount(0);
    setPeerHalves([]);
    setErrorMessage(null);
    setStatus('idle');
  }, []);

  const pushStateNow = useCallback(() => {
    sendStateSnapshot(true);
  }, [sendStateSnapshot]);

  return {
    appKey,
    roomCode,
    half,
    setHalf,
    status,
    errorMessage,
    peerCount,
    peerHalves,
    qrDataUrl,
    joinUrl,
    createRoom,
    joinRoom,
    leaveRoom,
    pushStateNow,
  };
}
