import React, { useState } from 'react';
import {
  Check,
  Copy,
  Columns2,
  Link2,
  Loader2,
  QrCode,
  RefreshCw,
  Smartphone,
  Unplug,
  X,
} from 'lucide-react';
import type { DevicePairController, PairHalfMode } from '../lib/devicePairSync';

interface DualDeviceSplitShellProps {
  controller: DevicePairController;
  labTitle: string;
  leftHalfLabel?: string;
  rightHalfLabel?: string;
}

export const DualDeviceSplitShell: React.FC<DualDeviceSplitShellProps> = ({
  controller,
  labTitle,
  leftHalfLabel = 'Left Half (Controls / Apparatus)',
  rightHalfLabel = 'Right Half (Viewport / Outputs)',
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [copied, setCopied] = useState(false);

  const {
    roomCode,
    half,
    setHalf,
    status,
    errorMessage,
    peerCount,
    qrDataUrl,
    joinUrl,
    createRoom,
    joinRoom,
    leaveRoom,
    pushStateNow,
  } = controller;

  const isPairedActive = Boolean(roomCode);
  const hasPartner = peerCount >= 2;

  const handleCopyLink = async () => {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <>
      <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-3 py-2 shadow-xs">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <Columns2 className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <span>Dual-Phone Split Screen</span>
              {isPairedActive ? (
                <span
                  className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                    hasPartner
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      hasPartner ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                    }`}
                  />
                  Room {roomCode} · {peerCount} device{peerCount === 1 ? '' : 's'}
                </span>
              ) : (
                <span className="hidden sm:inline text-[11px] font-normal text-slate-500 dark:text-slate-400">
                  Show left half on one phone &amp; right half on another
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Quick View Mode Toggle (Works both paired and standalone on small phones) */}
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 p-0.5 text-[11px] font-semibold">
            {(
              [
                { id: 'full', label: 'Full' },
                { id: 'left', label: 'Left ½' },
                { id: 'right', label: 'Right ½' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setHalf(opt.id as PairHalfMode)}
                className={`asan-mobile-touch-target rounded-md px-2.5 py-1 transition-colors ${
                  half === opt.id
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {isPairedActive ? (
            <>
              <button
                type="button"
                onClick={pushStateNow}
                title="Resync state to paired phone"
                className="asan-mobile-touch-target inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-500"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sync</span>
              </button>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="asan-mobile-touch-target inline-flex items-center gap-1 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">QR / Code</span>
              </button>
              <button
                type="button"
                onClick={leaveRoom}
                title="Disconnect dual-phone session"
                className="asan-mobile-touch-target inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-2 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
              >
                <Unplug className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="asan-mobile-touch-target inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-3 py-1.5 text-[11px] font-semibold text-white shadow-xs"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Pair 2 Phones
            </button>
          )}
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  Pair Two Devices — {labTitle}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Split this lab side-by-side across two mobile phones with live real-time state sync.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {errorMessage && (
              <div className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {errorMessage}
              </div>
            )}

            {isPairedActive ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/30 p-4 flex flex-col items-center text-center gap-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                    Scan on 2nd Phone ({half === 'right' ? 'Left Half' : 'Right Half'})
                  </div>
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`QR Code for room ${roomCode}`}
                      className="h-44 w-44 rounded-xl border border-slate-200 bg-white p-2 shadow-xs"
                    />
                  ) : (
                    <div className="h-44 w-44 flex items-center justify-center rounded-xl border border-slate-200 bg-white">
                      <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                    </div>
                  )}
                  <div className="space-y-1">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Or enter Room Code on 2nd phone:
                    </div>
                    <div className="font-mono text-2xl font-bold tracking-[0.25em] text-slate-900 dark:text-white">
                      {roomCode}
                    </div>
                    <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      Status: {status === 'connected' ? `Connected (${peerCount} active)` : status}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-500"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Join Link Copied' : 'Copy 2nd Phone Join Link'}
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    This Phone Displays:
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setHalf('left')}
                      className={`rounded-xl border p-2 text-left text-[11px] transition-colors ${
                        half === 'left'
                          ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 font-semibold text-indigo-700 dark:text-indigo-200'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <div className="font-bold">Left Half</div>
                      <div className="text-[10px] opacity-80 truncate">{leftHalfLabel}</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setHalf('right')}
                      className={`rounded-xl border p-2 text-left text-[11px] transition-colors ${
                        half === 'right'
                          ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 font-semibold text-indigo-700 dark:text-indigo-200'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <div className="font-bold">Right Half</div>
                      <div className="text-[10px] opacity-80 truncate">{rightHalfLabel}</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setHalf('full')}
                      className={`rounded-xl border p-2 text-left text-[11px] transition-colors ${
                        half === 'full'
                          ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 font-semibold text-indigo-700 dark:text-indigo-200'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <div className="font-bold">Full View</div>
                      <div className="text-[10px] opacity-80">Synced mirror</div>
                    </button>
                  </div>
                </div>

                <div className="flex justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      leaveRoom();
                      setModalOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300"
                  >
                    <Unplug className="h-3.5 w-3.5" /> Disconnect Room
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-lg bg-slate-900 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-slate-900"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    1. Host Split Session on This Phone (Left Half)
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Generates a QR code and 6-character code so a second phone immediately opens {rightHalfLabel}.
                  </p>
                  <button
                    type="button"
                    onClick={() => void createRoom('left')}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2.5 text-xs font-semibold text-white"
                  >
                    <QrCode className="h-4 w-4" /> Start Hosting (This Phone = Left Half)
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    2. Or Join an Existing Room (Right Half)
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      value={joinInput}
                      onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                      placeholder="6-CHAR CODE"
                      className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-sm uppercase tracking-widest text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        void joinRoom(joinInput, 'right').then((ok) => {
                          if (ok) setModalOpen(false);
                        });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-slate-900"
                    >
                      <Link2 className="h-3.5 w-3.5" /> Join
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
