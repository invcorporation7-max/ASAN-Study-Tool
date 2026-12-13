import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  Timer as TimerIcon,
} from 'lucide-react';
import { FloatingToolWindow } from './WorkspaceUtilityTools';

interface DocumentPictureInPictureApi {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>;
  window?: Window | null;
}

type CanvasWithCaptureStream = HTMLCanvasElement & {
  captureStream?: (fps?: number) => MediaStream;
};

type VideoWithPip = HTMLVideoElement & {
  requestPictureInPicture?: () => Promise<PictureInPictureWindow>;
};

export type ExternalPopupMode = 'none' | 'document-pip' | 'video-pip';

export interface UseBasicTimerPopoutParams {
  label: string;
  remainingSec: number;
  totalSec: number;
  running: boolean;
  formatHMS: (totalSec: number) => string;
  onToggle: () => void;
  onReset: () => void;
}

export function useBasicTimerPopout({
  label,
  remainingSec,
  totalSec,
  running,
  formatHMS,
  onToggle,
  onReset,
}: UseBasicTimerPopoutParams) {
  const [externalMode, setExternalMode] = useState<ExternalPopupMode>('none');
  const [inAppPopupOpen, setInAppPopupOpen] = useState(false);
  const [popupNotice, setPopupNotice] = useState<string | null>(null);

  const pipWindowRef = useRef<Window | null>(null);
  const pipElsRef = useRef<{
    labelEl: HTMLElement;
    timeEl: HTMLElement;
    statusEl: HTMLElement;
    barEl: HTMLElement;
    toggleBtn: HTMLButtonElement;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Keep latest handlers & display values in refs so Document PiP buttons never go stale
  const onToggleRef = useRef(onToggle);
  const onResetRef = useRef(onReset);
  const latestStateRef = useRef({ label, remainingSec, totalSec, running });

  useEffect(() => {
    onToggleRef.current = onToggle;
  }, [onToggle]);

  useEffect(() => {
    onResetRef.current = onReset;
  }, [onReset]);

  useEffect(() => {
    latestStateRef.current = { label, remainingSec, totalSec, running };
  }, [label, remainingSec, totalSec, running]);

  const stopVideoPipResources = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const drawCanvasFrame = useCallback(
    (cur: { label: string; remainingSec: number; totalSec: number; running: boolean }) => {
      if (!canvasRef.current) {
        const c = document.createElement('canvas');
        c.width = 480;
        c.height = 220;
        canvasRef.current = c;
      }
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return canvas;

      const w = canvas.width;
      const h = canvas.height;
      const pct = cur.totalSec > 0 ? Math.max(0, Math.min(1, cur.remainingSec / cur.totalSec)) : 0;

      // Clean dark slate studio surface
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);

      // Subtle hairline frame
      ctx.strokeStyle = cur.remainingSec === 0 ? '#e11d48' : cur.running ? '#2563eb' : '#334155';
      ctx.lineWidth = 3;
      ctx.strokeRect(4, 4, w - 8, h - 8);

      // Header label
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 18px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const displayLabel = (cur.label || 'Basic Study Timer').slice(0, 30);
      ctx.fillText(displayLabel, 24, 22);

      // State text top-right
      ctx.textAlign = 'right';
      ctx.fillStyle = cur.remainingSec === 0 ? '#fb7185' : cur.running ? '#34d399' : '#fbbf24';
      ctx.font = '700 15px ui-monospace, SFMono-Regular, Menlo, monospace';
      const statusText = cur.remainingSec === 0 ? 'DONE' : cur.running ? 'RUNNING' : 'PAUSED';
      ctx.fillText(statusText, w - 24, 24);

      // Main countdown readout
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = cur.remainingSec === 0 ? '#fda4af' : '#f8fafc';
      ctx.font = '700 72px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(formatHMS(cur.remainingSec), w / 2, h / 2 + 4);

      // Progress track
      const barX = 24;
      const barY = h - 32;
      const barW = w - 48;
      const barH = 10;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(barX, barY, barW, barH);
      ctx.fillStyle = cur.remainingSec === 0 ? '#f43f5e' : cur.running ? '#3b82f6' : '#64748b';
      ctx.fillRect(barX, barY, Math.round(barW * pct), barH);

      return canvas;
    },
    [formatHMS]
  );

  // Sync Document PiP DOM & Video PiP canvas whenever timer state updates
  useEffect(() => {
    const cur = { label, remainingSec, totalSec, running };

    if (externalMode === 'document-pip' && pipWindowRef.current && !pipWindowRef.current.closed && pipElsRef.current) {
      const { labelEl, timeEl, statusEl, barEl, toggleBtn } = pipElsRef.current;
      const pct = totalSec > 0 ? Math.max(0, Math.min(100, (remainingSec / totalSec) * 100)) : 0;
      labelEl.textContent = label.trim() || 'Basic Study Timer';
      timeEl.textContent = formatHMS(remainingSec);
      statusEl.textContent = remainingSec === 0 ? 'Completed' : running ? 'Running' : 'Paused';
      statusEl.style.color = remainingSec === 0 ? '#fb7185' : running ? '#34d399' : '#fbbf24';
      barEl.style.width = `${pct.toFixed(1)}%`;
      barEl.style.backgroundColor = remainingSec === 0 ? '#f43f5e' : '#3b82f6';
      toggleBtn.textContent = running ? 'Pause' : remainingSec === 0 ? 'Restart' : 'Start';
      toggleBtn.style.backgroundColor = running ? '#d97706' : '#2563eb';
    }

    if (externalMode === 'video-pip') {
      drawCanvasFrame(cur);
    }
  }, [externalMode, label, remainingSec, totalSec, running, formatHMS, drawCanvasFrame]);

  // Keep Video PiP stream refreshed at 1 fps even when paused
  useEffect(() => {
    if (externalMode !== 'video-pip') return;
    const id = window.setInterval(() => {
      drawCanvasFrame(latestStateRef.current);
    }, 1000);
    return () => window.clearInterval(id);
  }, [externalMode, drawCanvasFrame]);

  const closeExternalPopup = useCallback(async () => {
    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      try {
        pipWindowRef.current.close();
      } catch {
        // ignore
      }
    }
    pipWindowRef.current = null;
    pipElsRef.current = null;

    if (typeof document !== 'undefined' && document.pictureInPictureElement) {
      try {
        await document.exitPictureInPicture();
      } catch {
        // ignore
      }
    }
    stopVideoPipResources();
    setExternalMode('none');
  }, [stopVideoPipResources]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (pipWindowRef.current && !pipWindowRef.current.closed) {
        try {
          pipWindowRef.current.close();
        } catch {
          // ignore
        }
      }
      if (typeof document !== 'undefined' && document.pictureInPictureElement) {
        void document.exitPictureInPicture().catch(() => {});
      }
      stopVideoPipResources();
    };
  }, [stopVideoPipResources]);

  const buildDocumentPipUi = useCallback(
    (pipWin: Window) => {
      const doc = pipWin.document;
      doc.title = `${latestStateRef.current.label || 'Basic Timer'} · ASAN`;

      doc.body.style.margin = '0';
      doc.body.style.padding = '14px';
      doc.body.style.backgroundColor = '#0f172a';
      doc.body.style.color = '#f8fafc';
      doc.body.style.fontFamily = 'ui-sans-serif, system-ui, -apple-system, sans-serif';
      doc.body.style.display = 'flex';
      doc.body.style.flexDirection = 'column';
      doc.body.style.justifyContent = 'space-between';
      doc.body.style.height = '100vh';
      doc.body.style.boxSizing = 'border-box';
      doc.body.style.userSelect = 'none';

      const topRow = doc.createElement('div');
      topRow.style.display = 'flex';
      topRow.style.alignItems = 'center';
      topRow.style.justifyContent = 'space-between';
      topRow.style.gap = '8px';

      const labelEl = doc.createElement('div');
      labelEl.style.fontSize = '12px';
      labelEl.style.fontWeight = '600';
      labelEl.style.color = '#cbd5e1';
      labelEl.style.overflow = 'hidden';
      labelEl.style.textOverflow = 'ellipsis';
      labelEl.style.whiteSpace = 'nowrap';
      labelEl.textContent = latestStateRef.current.label || 'Basic Study Timer';

      const statusEl = doc.createElement('div');
      statusEl.style.fontSize = '11px';
      statusEl.style.fontWeight = '700';
      statusEl.style.fontFamily = 'ui-monospace, SFMono-Regular, Menlo, monospace';
      statusEl.style.flexShrink = '0';
      statusEl.textContent = latestStateRef.current.running ? 'Running' : 'Paused';
      statusEl.style.color = latestStateRef.current.running ? '#34d399' : '#fbbf24';

      topRow.appendChild(labelEl);
      topRow.appendChild(statusEl);

      const timeEl = doc.createElement('div');
      timeEl.style.fontFamily = 'ui-monospace, SFMono-Regular, Menlo, monospace';
      timeEl.style.fontSize = '42px';
      timeEl.style.fontWeight = '700';
      timeEl.style.letterSpacing = '0.03em';
      timeEl.style.textAlign = 'center';
      timeEl.style.fontVariantNumeric = 'tabular-nums';
      timeEl.style.margin = '6px 0';
      timeEl.textContent = formatHMS(latestStateRef.current.remainingSec);

      const trackEl = doc.createElement('div');
      trackEl.style.width = '100%';
      trackEl.style.height = '6px';
      trackEl.style.borderRadius = '4px';
      trackEl.style.backgroundColor = '#1e293b';
      trackEl.style.overflow = 'hidden';

      const barEl = doc.createElement('div');
      const pct =
        latestStateRef.current.totalSec > 0
          ? Math.max(0, Math.min(100, (latestStateRef.current.remainingSec / latestStateRef.current.totalSec) * 100))
          : 0;
      barEl.style.height = '100%';
      barEl.style.width = `${pct.toFixed(1)}%`;
      barEl.style.backgroundColor = '#3b82f6';
      barEl.style.transition = 'width 200ms linear';
      trackEl.appendChild(barEl);

      const btnRow = doc.createElement('div');
      btnRow.style.display = 'flex';
      btnRow.style.gap = '8px';
      btnRow.style.marginTop = '12px';

      const toggleBtn = doc.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.textContent = latestStateRef.current.running ? 'Pause' : 'Start';
      toggleBtn.style.flex = '1';
      toggleBtn.style.padding = '8px 12px';
      toggleBtn.style.border = 'none';
      toggleBtn.style.borderRadius = '8px';
      toggleBtn.style.backgroundColor = latestStateRef.current.running ? '#d97706' : '#2563eb';
      toggleBtn.style.color = '#ffffff';
      toggleBtn.style.fontSize = '12px';
      toggleBtn.style.fontWeight = '700';
      toggleBtn.style.cursor = 'pointer';
      toggleBtn.addEventListener('click', () => onToggleRef.current());

      const resetBtn = doc.createElement('button');
      resetBtn.type = 'button';
      resetBtn.textContent = 'Reset';
      resetBtn.style.padding = '8px 12px';
      resetBtn.style.border = '1px solid #334155';
      resetBtn.style.borderRadius = '8px';
      resetBtn.style.backgroundColor = '#1e293b';
      resetBtn.style.color = '#e2e8f0';
      resetBtn.style.fontSize = '12px';
      resetBtn.style.fontWeight = '600';
      resetBtn.style.cursor = 'pointer';
      resetBtn.addEventListener('click', () => onResetRef.current());

      btnRow.appendChild(toggleBtn);
      btnRow.appendChild(resetBtn);

      doc.body.replaceChildren(topRow, timeEl, trackEl, btnRow);
      pipElsRef.current = { labelEl, timeEl, statusEl, barEl, toggleBtn };
    },
    [formatHMS]
  );

  const openExternalPopup = useCallback(async () => {
    setPopupNotice(null);

    if (externalMode !== 'none') {
      await closeExternalPopup();
      return;
    }

    // 1. Try Document Picture-in-Picture (interactive OS-level Always-on-Top window)
    const docPip = (window as unknown as { documentPictureInPicture?: DocumentPictureInPictureApi })
      .documentPictureInPicture;
    if (docPip && typeof docPip.requestWindow === 'function') {
      try {
        const pipWin = await docPip.requestWindow({ width: 320, height: 205 });
        pipWindowRef.current = pipWin;
        buildDocumentPipUi(pipWin);
        pipWin.addEventListener('pagehide', () => {
          pipWindowRef.current = null;
          pipElsRef.current = null;
          setExternalMode('none');
        });
        setExternalMode('document-pip');
        return;
      } catch {
        // Fall through to Video PiP fallback
      }
    }

    // 2. Fallback: Canvas stream + Video Picture-in-Picture (works across Safari/Firefox/Chromium)
    try {
      const canvas = drawCanvasFrame(latestStateRef.current) as CanvasWithCaptureStream;
      if (typeof canvas.captureStream === 'function') {
        if (!videoRef.current) {
          const v = document.createElement('video');
          v.muted = true;
          v.playsInline = true;
          v.style.position = 'fixed';
          v.style.width = '1px';
          v.style.height = '1px';
          v.style.opacity = '0';
          v.style.pointerEvents = 'none';
          document.body.appendChild(v);
          videoRef.current = v;
        }
        const v = videoRef.current as VideoWithPip;
        if (typeof v.requestPictureInPicture === 'function') {
          stopVideoPipResources();
          const stream = canvas.captureStream(2);
          streamRef.current = stream;
          v.srcObject = stream;
          await v.play();
          await v.requestPictureInPicture();
          v.addEventListener(
            'leavepictureinpicture',
            () => {
              stopVideoPipResources();
              setExternalMode('none');
            },
            { once: true }
          );
          setExternalMode('video-pip');
          return;
        }
      }
    } catch {
      stopVideoPipResources();
    }

    // 3. Final fallback when OS-level PiP is blocked (e.g. strict iframe permissions)
    setInAppPopupOpen(true);
    setPopupNotice(
      'OS-level Picture-in-Picture is blocked in this embedded frame or browser. Opened the In-App Floating Popup instead — open the app in a standalone Chrome or Edge tab to float over external apps.'
    );
  }, [
    externalMode,
    closeExternalPopup,
    buildDocumentPipUi,
    drawCanvasFrame,
    stopVideoPipResources,
  ]);

  return {
    externalMode,
    inAppPopupOpen,
    setInAppPopupOpen,
    popupNotice,
    setPopupNotice,
    openExternalPopup,
    closeExternalPopup,
  };
}

interface BasicTimerInAppPopupProps {
  open: boolean;
  label: string;
  remainingSec: number;
  totalSec: number;
  running: boolean;
  externalMode: ExternalPopupMode;
  formatHMS: (sec: number) => string;
  onToggle: () => void;
  onReset: () => void;
  onSelectPreset: (preset: { label: string; h: number; m: number; s: number }) => void;
  onToggleExternalPopup: () => void;
  onClose: () => void;
}

const MINI_PRESETS = [
  { label: 'Short Break (5m)', short: '5m', h: 0, m: 5, s: 0 },
  { label: 'Focus Sprint (15m)', short: '15m', h: 0, m: 15, s: 0 },
  { label: 'Pomodoro (25m)', short: '25m', h: 0, m: 25, s: 0 },
  { label: 'Deep Focus (50m)', short: '50m', h: 0, m: 50, s: 0 },
];

export const BasicTimerInAppPopup: React.FC<BasicTimerInAppPopupProps> = ({
  open,
  label,
  remainingSec,
  totalSec,
  running,
  externalMode,
  formatHMS,
  onToggle,
  onReset,
  onSelectPreset,
  onToggleExternalPopup,
  onClose,
}) => {
  if (!open) return null;

  const pct = totalSec > 0 ? Math.max(0, Math.min(100, (remainingSec / totalSec) * 100)) : 0;

  return (
    <FloatingToolWindow
      title={`Basic Timer · ${label || 'Study Session'}`}
      icon={<TimerIcon className="h-4 w-4 text-blue-600 dark:text-cyan-400" />}
      initialPos={{ x: 88, y: 92 }}
      initialSize={{ w: 330, h: 285 }}
      minSize={{ w: 280, h: 240 }}
      maxSize={{ w: 480, h: 420 }}
      onClose={onClose}
    >
      <div className="space-y-3 text-slate-900 dark:text-white">
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
          <span className="font-semibold truncate">{label || 'Study Timer'}</span>
          <span className="font-mono text-[10px] uppercase tracking-wider shrink-0 text-slate-500 dark:text-slate-400">
            {remainingSec === 0 ? 'Done' : running ? 'Running' : 'Paused'}
          </span>
        </div>

        <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-900 py-3 px-3 text-center space-y-2">
          <div className="font-mono text-3xl font-bold tracking-wider text-white tabular-nums">
            {formatHMS(remainingSec)}
          </div>
          <div className="h-1.5 w-full rounded bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                remainingSec === 0 ? 'bg-rose-500' : 'bg-blue-500'
              }`}
              style={{ width: `${pct.toFixed(1)}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1 font-mono text-[10px]">
          {MINI_PRESETS.map((p) => (
            <button
              key={p.short}
              type="button"
              onClick={() => onSelectPreset(p)}
              className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-1 font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {p.short}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <button
            type="button"
            onClick={onToggle}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 font-bold text-white ${
              running ? 'bg-amber-600 hover:bg-amber-700' : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {running ? 'Pause' : remainingSec === 0 ? 'Restart' : 'Start'}
          </button>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleExternalPopup}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-3 py-1.5 text-[11px] font-semibold text-blue-700 dark:text-cyan-300 hover:bg-blue-100 dark:hover:bg-blue-900/50"
        >
          <PictureInPicture2 className="h-3.5 w-3.5" />
          {externalMode !== 'none'
            ? 'Close External Always-on-Top Popup'
            : 'Pop Out Over External Apps (Always-on-Top)'}
        </button>
      </div>
    </FloatingToolWindow>
  );
};
