import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Cast, Check, Copy, Monitor, Smartphone, X } from 'lucide-react';
import { apiFetch } from '../../../lib/api';

interface ProjectionModalProps {
  open: boolean;
  onClose: () => void;
  isHosting: boolean;
  roomCode: string | null;
  viewerCount: number;
  hostError: string | null;
  editorOnlyMode: boolean;
  onToggleEditorOnly: () => void;
  onStartHosting: () => Promise<void>;
  onStopHosting: () => void;
  onJoinCode: (code: string) => void;
}

export const ProjectionModal: React.FC<ProjectionModalProps> = ({
  open,
  onClose,
  isHosting,
  roomCode,
  viewerCount,
  hostError,
  editorOnlyMode,
  onToggleEditorOnly,
  onStartHosting,
  onStopHosting,
  onJoinCode,
}) => {
  const [tab, setTab] = useState<'host' | 'join'>('host');
  const [qrUrl, setQrUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [joinErr, setJoinErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const shareUrl = roomCode
    ? `${window.location.origin}${window.location.pathname}?project=${roomCode}`
    : '';

  useEffect(() => {
    if (!shareUrl) {
      setQrUrl('');
      return;
    }
    QRCode.toDataURL(shareUrl, { width: 210, margin: 2 })
      .then((url) => setQrUrl(url))
      .catch(() => setQrUrl(''));
  }, [shareUrl]);

  if (!open) return null;

  const handleCopy = () => {
    if (!shareUrl) return;
    navigator.clipboard?.writeText(shareUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinInput.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(cleaned)) {
      setJoinErr('Enter a valid 6-character projection room code.');
      return;
    }
    setBusy(true);
    setJoinErr(null);
    try {
      const info = await apiFetch<{ exists: boolean }>(`/api/projection/${cleaned}`);
      if (!info.exists) {
        setJoinErr('Projection room not found or expired.');
        return;
      }
      onJoinCode(cleaned);
    } catch (err) {
      setJoinErr(err instanceof Error ? err.message : 'Unable to reach projection room.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md rounded-2xl border border-sky-400/35 bg-[#0a1222] text-slate-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-sky-400/20 bg-[#070d1a]">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Cast className="w-4 h-4 text-sky-400" />
            Cross-Device Live 3D Projection
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/10 text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-2 bg-[#060b16] border-b border-sky-400/15">
          <button
            type="button"
            onClick={() => setTab('host')}
            className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
              tab === 'host'
                ? 'bg-sky-500/25 text-sky-200 border border-sky-400/45'
                : 'text-slate-400 hover:bg-white/5'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            Cast From Computer
          </button>
          <button
            type="button"
            onClick={() => setTab('join')}
            className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
              tab === 'join'
                ? 'bg-sky-500/25 text-sky-200 border border-sky-400/45'
                : 'text-slate-400 hover:bg-white/5'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            Use as 3D Screen
          </button>
        </div>

        <div className="p-4 space-y-4">
          {tab === 'host' ? (
            isHosting && roomCode ? (
              <div className="space-y-3 text-center">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs font-semibold">
                  Live · {viewerCount} Connected Screen(s)
                </div>
                {qrUrl && (
                  <img
                    src={qrUrl}
                    alt="Projection QR Code"
                    className="mx-auto w-44 h-44 rounded-xl border border-white/20 bg-white p-1"
                  />
                )}
                <div className="text-xs text-slate-400">Room Code</div>
                <div className="font-mono-tabular text-2xl font-bold tracking-[0.28em] text-sky-300">
                  {roomCode}
                </div>
                <div className="flex flex-wrap gap-2 justify-center">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="px-3 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/45 text-xs font-semibold text-sky-200 flex items-center gap-1.5"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Link Copied' : 'Copy Projection Link'}
                  </button>
                  <button
                    type="button"
                    onClick={onStopHosting}
                    className="px-3 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/45 text-xs font-semibold text-rose-200"
                  >
                    Stop Projecting
                  </button>
                </div>
                <label className="flex items-center justify-center gap-2 text-xs text-slate-300 pt-2 border-t border-white/10 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editorOnlyMode}
                    onChange={onToggleEditorOnly}
                    className="accent-sky-400"
                  />
                  Full-Screen Editor Mode on This Computer
                </label>
              </div>
            ) : (
              <div className="space-y-3 text-center">
                <p className="text-xs text-slate-300 leading-relaxed">
                  Stream your live 3D simulation, animations, reference frames, and slice planes over WebSocket to any tablet, phone, or classroom projector.
                </p>
                {hostError && (
                  <div className="p-2 rounded bg-rose-500/15 border border-rose-400/40 text-xs text-rose-300">
                    {hostError}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => void onStartHosting()}
                  className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs"
                >
                  Start Live 3D Projection
                </button>
              </div>
            )
          ) : (
            <form onSubmit={handleJoinSubmit} className="space-y-3">
              <p className="text-xs text-slate-300">
                Enter the 6-character projection code shown on the host computer to turn this screen into a dedicated full-screen 3D receiver.
              </p>
              <input
                type="text"
                maxLength={6}
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                placeholder="e.g. K7M9P2"
                className="w-full rounded-xl bg-[#060b16] border border-sky-400/35 px-3 py-2.5 text-center font-mono-tabular text-lg tracking-widest uppercase text-sky-200"
              />
              {joinErr && <div className="text-xs text-rose-300">{joinErr}</div>}
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs disabled:opacity-50"
              >
                {busy ? 'Connecting...' : 'Open 3D Projector View'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
