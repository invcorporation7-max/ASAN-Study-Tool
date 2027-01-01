import React, { useEffect, useRef, useState } from 'react';
import { Loader2, RefreshCw, Smartphone, Wifi, WifiOff } from 'lucide-react';
import {
  type UieRemoteEvent,
  type UieSyncSnapshot,
} from '../../lib/pdm/asanUieRuntime';
import { AsanUieMobileRenderer } from './AsanUieMobileRenderer';

interface AsanUieMobileRunnerProps {
  roomCode: string;
}

export const AsanUieMobileRunner: React.FC<AsanUieMobileRunnerProps> = ({ roomCode }) => {
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [peerCount, setPeerCount] = useState(1);
  const [snapshot, setSnapshot] = useState<UieSyncSnapshot | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const clientIdRef = useRef(
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `mob-${Math.random().toString(36).slice(2, 9)}`
  );

  useEffect(() => {
    const cleanRoom = roomCode.trim().toUpperCase();
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws/pair?room=${encodeURIComponent(
      cleanRoom
    )}&half=right&app=uie-mobile&clientId=${encodeURIComponent(clientIdRef.current)}`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    const ping = window.setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'ping' }));
      }
    }, 20_000);

    ws.onopen = () => setStatus('connected');
    ws.onclose = () => setStatus('disconnected');
    ws.onerror = () => setStatus('disconnected');

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data || '{}')) as {
          type?: string;
          peerCount?: number;
          appKey?: string;
          state?: unknown;
          latestStates?: Record<string, { state?: unknown }>;
        };
        if (typeof msg.peerCount === 'number') setPeerCount(msg.peerCount);
        if (msg.type === 'joined' && msg.latestStates?.['uie-mobile']?.state) {
          setSnapshot(msg.latestStates['uie-mobile'].state as UieSyncSnapshot);
        }
        if (msg.type === 'state_sync' && msg.appKey === 'uie-mobile' && msg.state) {
          setSnapshot(msg.state as UieSyncSnapshot);
        }
      } catch {
        // ignore malformed packet
      }
    };

    return () => {
      window.clearInterval(ping);
      ws.close();
      wsRef.current = null;
    };
  }, [roomCode]);

  const sendEvent = (event: UieRemoteEvent) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(
      JSON.stringify({
        type: 'state_sync',
        appKey: 'uie-mobile-event',
        senderId: clientIdRef.current,
        seq: Date.now(),
        state: event,
      })
    );
  };

  return (
    <div className="min-h-dvh w-full bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-8 w-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold truncate">
              {snapshot?.appName || 'ASAN UIE Mobile Runner'}
            </div>
            <div className="text-[10px] font-mono text-slate-500 tabular-nums">
              Room {roomCode.toUpperCase()} · {peerCount} device{peerCount === 1 ? '' : 's'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => sendEvent({ type: 'reset', sentAt: Date.now() })}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold"
          >
            <RefreshCw className="w-3 h-3" /> Reset
          </button>
          <span
            className={`inline-flex items-center gap-1 text-[10px] font-bold ${
              status === 'connected'
                ? 'text-emerald-600 dark:text-emerald-400'
                : status === 'connecting'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {status === 'connected' ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            {status}
          </span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-md mx-auto p-4">
        {!snapshot ? (
          <div className="mt-16 flex flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            <div className="text-sm font-semibold">Waiting for ASAN UIE Studio...</div>
            <p className="text-xs text-slate-500 max-w-xs">
              Keep the Computer Lab UIE Studio open with Room <span className="font-mono font-bold">{roomCode.toUpperCase()}</span> active.
            </p>
          </div>
        ) : (
          <AsanUieMobileRenderer
            components={snapshot.components}
            arrangement={snapshot.arrangement}
            gridCols={snapshot.gridCols}
            customCss={snapshot.customCss || ''}
            live={snapshot.live}
            interactiveMode="mobile"
            onTextChange={(name, value) => {
              setSnapshot((prev) =>
                prev
                  ? { ...prev, live: { ...prev.live, textValues: { ...prev.live.textValues, [name]: value } } }
                  : prev
              );
              sendEvent({ type: 'text', name, value, sentAt: Date.now() });
            }}
            onCheckChange={(name, checked) => {
              setSnapshot((prev) =>
                prev
                  ? { ...prev, live: { ...prev.live, checkValues: { ...prev.live.checkValues, [name]: checked } } }
                  : prev
              );
              sendEvent({ type: 'check', name, value: checked, sentAt: Date.now() });
            }}
            onArrayCellChange={(name, index, value) => {
              setSnapshot((prev) => {
                if (!prev) return prev;
                const copy = [...(prev.live.arrayValues[name] || [])];
                copy[index] = value;
                return {
                  ...prev,
                  live: { ...prev.live, arrayValues: { ...prev.live.arrayValues, [name]: copy } },
                };
              });
              sendEvent({ type: 'array_cell', name, index, value, sentAt: Date.now() });
            }}
            onMatrixCellChange={(name, row, col, value) => {
              setSnapshot((prev) => {
                if (!prev) return prev;
                const grid = (prev.live.matrixValues[name] || []).map((r) => [...r]);
                if (!grid[row]) grid[row] = [];
                grid[row][col] = value;
                return {
                  ...prev,
                  live: { ...prev.live, matrixValues: { ...prev.live.matrixValues, [name]: grid } },
                };
              });
              sendEvent({ type: 'matrix_cell', name, row, col, value, sentAt: Date.now() });
            }}
            onButtonClick={(name) => sendEvent({ type: 'button_click', name, sentAt: Date.now() })}
            onNavigate={(route) => sendEvent({ type: 'navigate', route, sentAt: Date.now() })}
            onReset={() => sendEvent({ type: 'reset', sentAt: Date.now() })}
            onOpenModal={(name) => {
              setSnapshot((prev) =>
                prev
                  ? { ...prev, live: { ...prev.live, openModals: { ...prev.live.openModals, [name]: true } } }
                  : prev
              );
              sendEvent({ type: 'open_modal', name, sentAt: Date.now() });
            }}
            onCloseModal={(name) => {
              setSnapshot((prev) =>
                prev
                  ? { ...prev, live: { ...prev.live, openModals: { ...prev.live.openModals, [name]: false } } }
                  : prev
              );
              sendEvent({ type: 'close_modal', name, sentAt: Date.now() });
            }}
            onDismissToast={() =>
              setSnapshot((prev) =>
                prev ? { ...prev, live: { ...prev.live, toastText: null } } : prev
              )
            }
          />
        )}
      </main>
    </div>
  );
};
