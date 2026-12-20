import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Download,
  Film,
  Image as ImageIcon,
  Layers,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { BoardElement, PageData, ShapeElement } from '../types/board';
import {
  blocksToCode,
  MOTION_SNIPPETS,
  type MotionBlockKind,
  type MotionCodeBlock,
} from '../utils/motionCodeEngine';
import {
  detectAvailableChannels,
  evaluatePageAnimationAtTime,
  getAutoActiveChannels,
  hasVisualFrameDifference,
  type AnimationChannelKey,
  type AnimationChannels,
} from '../utils/pageAnimationEngine';
import { encodeAnimatedGif } from '../utils/gifEncoder';
import { renderPageToOffscreenCanvas } from '../utils/pdfExporter';

interface Props {
  open: boolean;
  page: PageData;
  pageIndex: number;
  totalPages: number;
  boardTitle: string;
  selectedId: string | null;
  channels?: AnimationChannels;
  onChangeChannels?: (next: AnimationChannels) => void;
  onClose: () => void;
  onApplyFrameToPage: (elements: BoardElement[]) => void;
}

const BLOCK_META: Record<MotionBlockKind, { label: string; color: string; hint: string }> = {
  'orbit-3d': { label: 'Orbit 3D', color: 'border-indigo-300 bg-indigo-50/70 text-indigo-800', hint: 'Yaw/Pitch 3D rotation' },
  'phasor-spin': { label: 'Phasor Spin', color: 'border-rose-300 bg-rose-50/70 text-rose-800', hint: 'Spin ωt & AC wave' },
  'pulley-oscillate': { label: 'Pulley Cycle', color: 'border-amber-300 bg-amber-50/70 text-amber-800', hint: 'Wheel & weights SHM' },
  'move-wave': { label: 'Move (Wave)', color: 'border-emerald-300 bg-emerald-50/70 text-emerald-800', hint: 'Smooth sinusoidal shift' },
  'move-circle': { label: 'Circle Path', color: 'border-cyan-300 bg-cyan-50/70 text-cyan-800', hint: 'Circular orbit motion' },
  'rotate-2d': { label: 'Rotate 2D', color: 'border-violet-300 bg-violet-50/70 text-violet-800', hint: 'Spin element flat' },
  'param-sweep': { label: 'Param Sweep', color: 'border-sky-300 bg-sky-50/70 text-sky-800', hint: 'Animate any setup slider' },
};

function makeDefaultBlock(kind: MotionBlockKind, targetId: string): MotionCodeBlock {
  return {
    id: `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    enabled: true,
    kind,
    targetId,
    paramKey: kind === 'param-sweep' ? 'angle' : undefined,
    amplitude: kind === 'orbit-3d' ? 14 : kind === 'rotate-2d' ? 360 : kind === 'param-sweep' ? 28 : 40,
    amplitudeY: kind === 'move-circle' ? 40 : 0,
    frequency: 1,
    phaseDeg: 0,
    offset: kind === 'orbit-3d' ? 25 : 0,
  };
}

function safeSlug(title: string) {
  return (title || 'asan-motion').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'asan-motion';
}

export const DiagramMotionStudio: React.FC<Props> = ({
  open,
  page,
  pageIndex,
  totalPages,
  boardTitle,
  selectedId,
  channels: controlledChannels,
  onChangeChannels,
  onClose,
  onApplyFrameToPage,
}) => {
  const [editorMode, setEditorMode] = useState<'blocks' | 'code'>('blocks');
  const [blocks, setBlocks] = useState<MotionCodeBlock[]>(() => [
    makeDefaultBlock('orbit-3d', '__all_3d__'),
    makeDefaultBlock('phasor-spin', '__all_phasors__'),
  ]);
  const [localChannels, setLocalChannels] = useState<AnimationChannels>({
    gravityPulley: true,
    pendulumSpring: true,
    phasorAC: true,
    rotate3D: true,
    codeblocks: false,
  });
  const channels = controlledChannels ?? localChannels;
  const setChannels = useCallback(
    (next: AnimationChannels) => {
      setLocalChannels(next);
      onChangeChannels?.(next);
    },
    [onChangeChannels]
  );
  const toggleChannel = (key: AnimationChannelKey) => {
    setChannels({ ...channels, [key]: !channels[key] });
  };

  const [customCode, setCustomCode] = useState<string>(MOTION_SNIPPETS[0].code);
  const [duration, setDuration] = useState(3);
  const [fps, setFps] = useState(12);
  const [gifScale, setGifScale] = useState(0.65);
  const [loop, setLoop] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'canvas' | 'gif'>('canvas');

  const [encodingGif, setEncodingGif] = useState(false);
  const [gifProgress, setGifProgress] = useState(0);
  const [gifBlob, setGifBlob] = useState<Blob | null>(null);
  const [gifUrl, setGifUrl] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderLockRef = useRef(false);
  const pendingTimeRef = useRef<number | null>(null);
  const baseElementsRef = useRef<BoardElement[]>(page.elements);
  const wasOpenRef = useRef(false);

  const lastGifSigRef = useRef<string | null>(null);
  const [framesStaticWarn, setFramesStaticWarn] = useState(false);

  const detectedCounts = useMemo(
    () => detectAvailableChannels(baseElementsRef.current),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, page.id, page.elements]
  );

  // Snapshot page elements and auto-enable matching individual channels ONLY when opening or changing page
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      wasOpenRef.current = true;
      baseElementsRef.current = structuredClone(page.elements);
      setStatusMsg(null);
      setFramesStaticWarn(false);
      setCurrentTime(0);
      setPreviewMode('canvas');

      const autoCh = getAutoActiveChannels(page.elements);
      const anyAuto = autoCh.gravityPulley || autoCh.pendulumSpring || autoCh.phasorAC || autoCh.rotate3D;
      if (!controlledChannels) {
        setChannels(anyAuto ? autoCh : { ...autoCh, codeblocks: true });
      } else if (
        !controlledChannels.gravityPulley &&
        !controlledChannels.pendulumSpring &&
        !controlledChannels.phasorAC &&
        !controlledChannels.rotate3D &&
        !controlledChannels.codeblocks
      ) {
        setChannels(anyAuto ? autoCh : { ...autoCh, codeblocks: true });
      }

      // Auto-populate sensible starter codeblocks matching what's on the page
      const allShapes: ShapeElement[] = [];
      let has3D = false;
      for (const e of page.elements) {
        if (e.type === 'shape') {
          allShapes.push(e);
          if (e.shapeId.startsWith('solid3d') || e.shapeId === 'sphere' || e.shapeId === 'cube' || e.shapeId === 'cylinder' || e.shapeId === 'cone' || e.shapeId === 'pyramid' || e.shapeId === 'prism') has3D = true;
        } else if (e.type === 'graph' && e.graphType.includes('3d')) {
          has3D = true;
        } else if (e.type === 'diagram-frame') {
          for (const ch of e.children || []) {
            if (ch.type === 'shape') allShapes.push(ch);
          }
        }
      }
      const hasPhasor = allShapes.some((s) => s.shapeId === 'phasor-diagram' || s.shapeId === 'elec-ac-source');
      const hasPendulum = allShapes.some((s) => s.shapeId === 'fbd-pendulum');
      const hasPulley = allShapes.some((s) => s.shapeId === 'mech-pulley' || s.shapeId === 'mech-weight' || s.shapeId === 'mech-mass-multi' || s.shapeId === 'fbd-atwood' || s.shapeId === 'inclined-pulley');

      const autoBlocks: MotionCodeBlock[] = [];
      if (has3D) autoBlocks.push(makeDefaultBlock('orbit-3d', '__all_3d__'));
      if (hasPhasor) autoBlocks.push(makeDefaultBlock('phasor-spin', '__all_phasors__'));
      if (hasPendulum) {
        const pend = allShapes.find((s) => s.shapeId === 'fbd-pendulum');
        if (pend) autoBlocks.push({ ...makeDefaultBlock('param-sweep', pend.id), paramKey: 'angle', amplitude: 28, offset: 0 });
      }
      if (hasPulley) {
        const pulley = allShapes.find((s) => s.shapeId === 'mech-pulley');
        const weights = allShapes.filter((s) => s.shapeId === 'mech-weight' || s.shapeId === 'mech-mass-multi');
        if (pulley) autoBlocks.push({ ...makeDefaultBlock('pulley-oscillate', pulley.id), amplitude: 32 });
        weights.slice(0, 2).forEach((w, idx) => {
          autoBlocks.push({
            ...makeDefaultBlock('move-wave', w.id),
            amplitude: 0,
            amplitudeY: idx === 0 ? 32 : -32,
          });
        });
      }
      if (autoBlocks.length === 0 && allShapes.length > 0) {
        autoBlocks.push({ ...makeDefaultBlock('move-wave', allShapes[0].id), amplitude: 36, amplitudeY: 12 });
      }
      if (autoBlocks.length > 0) {
        setBlocks(autoBlocks);
      }
    } else if (!open && wasOpenRef.current) {
      wasOpenRef.current = false;
      setPlaying(false);
    }
  }, [open, page.id, page.elements, controlledChannels, setChannels]);

  // Revoke object URL on cleanup
  useEffect(() => {
    return () => {
      if (gifUrl) URL.revokeObjectURL(gifUrl);
    };
  }, [gifUrl]);

  const activeCode = useMemo(
    () => (editorMode === 'blocks' ? blocksToCode(blocks) : customCode),
    [editorMode, blocks, customCode]
  );

  const gifSignature = useMemo(
    () =>
      JSON.stringify({
        channels,
        activeCode,
        duration,
        fps,
        gifScale,
        loop,
        pageId: page.id,
        count: page.elements.length,
        updatedSig: page.elements.map((e) =>
          e.type === 'diagram-frame'
            ? `${e.id}:${e.children.length}:${e.gravity}`
            : e.id
        ),
      }),
    [channels, activeCode, duration, fps, gifScale, loop, page.id, page.elements]
  );

  // Invalidate cached GIF whenever motion script or settings change so Share/Save never sends a stale GIF
  useEffect(() => {
    if (lastGifSigRef.current && lastGifSigRef.current !== gifSignature) {
      if (gifUrl) URL.revokeObjectURL(gifUrl);
      setGifBlob(null);
      setGifUrl(null);
      setFramesStaticWarn(false);
    }
  }, [gifSignature, gifUrl]);

  const elementChoices = useMemo(() => {
    const out: { id: string; label: string }[] = [];
    for (const e of page.elements) {
      if (e.type === 'connector') continue;
      if (e.type === 'diagram-frame') {
        out.push({ id: e.id, label: `[Frame] ${e.title}` });
        for (const ch of e.children || []) {
          if (ch.type === 'connector') continue;
          const childLabel =
            ch.type === 'shape'
              ? `${ch.title} (${ch.shapeId})`
              : ch.type === 'text'
                ? `Text: ${(ch.content || '').slice(0, 18)}`
                : `${ch.type.toUpperCase()} (${ch.id.slice(-4)})`;
          out.push({ id: ch.id, label: `  ↳ [${e.title}] ${childLabel}` });
        }
        continue;
      }
      const label =
        e.type === 'shape'
          ? `${e.title} (${e.shapeId})`
          : e.type === 'graph'
            ? e.title || `Graph (${e.graphType})`
            : e.type === 'text'
              ? `Text: ${(e.content || '').slice(0, 20)}`
              : `${e.type.toUpperCase()} (${e.id.slice(-4)})`;
      out.push({ id: e.id, label });
    }
    return out;
  }, [page.elements]);

  const renderFrameAt = useCallback(
    async (t: number) => {
      const targetCanvas = previewCanvasRef.current;
      if (!targetCanvas) return;
      if (renderLockRef.current) {
        pendingTimeRef.current = t;
        return;
      }
      renderLockRef.current = true;
      try {
        const res = evaluatePageAnimationAtTime(
          baseElementsRef.current,
          page.gravity ?? 9.81,
          { width: page.width, height: page.height },
          t,
          duration,
          channels,
          activeCode,
          selectedId
        );
        setRuntimeError(res.error);
        const framePage: PageData = { ...page, elements: res.elements };
        const off = await renderPageToOffscreenCanvas(framePage, pageIndex, totalPages, boardTitle, 0.72);
        // Only resize canvas when dimensions actually change (reassigning width clears/flickers the frame!)
        if (targetCanvas.width !== off.width) targetCanvas.width = off.width;
        if (targetCanvas.height !== off.height) targetCanvas.height = off.height;
        const ctx = targetCanvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(off, 0, 0);
        }
      } finally {
        renderLockRef.current = false;
        if (pendingTimeRef.current !== null) {
          const nextT = pendingTimeRef.current;
          pendingTimeRef.current = null;
          void renderFrameAt(nextT);
        }
      }
    },
    [activeCode, boardTitle, channels, duration, page, pageIndex, selectedId, totalPages]
  );

  // Re-render preview when closed->open, time, channels, or code changes
  useEffect(() => {
    if (!open) return;
    void renderFrameAt(currentTime);
  }, [open, currentTime, activeCode, channels, renderFrameAt]);

  // Smooth real-time playback loop synchronized with async canvas renderer
  useEffect(() => {
    if (!open || !playing) return;
    let raf = 0;
    let cancelled = false;
    let last = performance.now();
    const tick = (now: number) => {
      if (cancelled) return;
      const dt = Math.min(0.08, Math.max(0.008, (now - last) / 1000));
      last = now;
      if (!renderLockRef.current) {
        setCurrentTime((prev) => {
          const next = prev + dt;
          if (next >= duration) {
            if (loop) return next % duration;
            setPlaying(false);
            return duration;
          }
          return next;
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [open, playing, duration, loop]);

  const showNotice = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => {
      setStatusMsg((curr) => (curr === msg ? null : curr));
    }, 3800);
  };

  const handleSaveStaticPng = async () => {
    const res = evaluatePageAnimationAtTime(
      baseElementsRef.current,
      page.gravity ?? 9.81,
      { width: page.width, height: page.height },
      currentTime,
      duration,
      channels,
      activeCode,
      selectedId
    );
    const framePage: PageData = { ...page, elements: res.elements };
    const off = await renderPageToOffscreenCanvas(framePage, pageIndex, totalPages, boardTitle, 2.0);
    const url = off.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeSlug(boardTitle)}-t${currentTime.toFixed(1)}s.png`;
    a.click();
    showNotice('Saved crisp static PNG frame!');
  };

  const buildGifBlob = async (): Promise<Blob | null> => {
    setEncodingGif(true);
    setGifProgress(0);
    setPlaying(false);
    try {
      const totalFrames = Math.max(6, Math.min(72, Math.round(duration * fps)));
      const delayMs = Math.max(40, Math.round(1000 / fps));
      const frames = [];
      const scale = Math.max(0.4, Math.min(1.0, gifScale));

      for (let i = 0; i < totalFrames; i++) {
        const t = (i / totalFrames) * duration;
        const res = evaluatePageAnimationAtTime(
          baseElementsRef.current,
          page.gravity ?? 9.81,
          { width: page.width, height: page.height },
          t,
          duration,
          channels,
          activeCode,
          selectedId
        );
        const framePage: PageData = { ...page, elements: res.elements };
        const off = await renderPageToOffscreenCanvas(framePage, pageIndex, totalPages, boardTitle, scale);
        frames.push({ canvas: off, delayMs });
        setGifProgress(Math.round(((i + 1) / totalFrames) * 45));
      }

      const outW = Math.round(page.width * scale);
      const outH = Math.round(page.height * scale);

      // Full-frame motion check across quarter & mid frames (never fooled by blank corner margins!)
      let detectedStatic = false;
      if (frames.length >= 4) {
        const qIdx = Math.floor(frames.length / 4);
        const midIdx = Math.floor(frames.length / 2);
        const movesAtQ = hasVisualFrameDifference(frames[0].canvas, frames[qIdx].canvas);
        const movesAtM = hasVisualFrameDifference(frames[0].canvas, frames[midIdx].canvas);
        detectedStatic = !movesAtQ && !movesAtM;
      }
      setFramesStaticWarn(detectedStatic);

      const blob = await encodeAnimatedGif(frames, outW, outH, (pct) => {
        setGifProgress(45 + Math.round(pct * 0.55));
      });

      if (gifUrl) URL.revokeObjectURL(gifUrl);
      const nextUrl = URL.createObjectURL(blob);
      lastGifSigRef.current = gifSignature;
      setGifBlob(blob);
      setGifUrl(nextUrl);
      setPreviewMode('gif');
      showNotice(
        detectedStatic
          ? 'No motion detected across frames — activate at least one animation channel above!'
          : `Moving GIF ready (${(blob.size / 1024).toFixed(0)} KB · ${totalFrames} frames · looping)!`
      );
      return blob;
    } catch (err) {
      showNotice(`GIF export failed: ${err instanceof Error ? err.message : String(err)}`);
      return null;
    } finally {
      setEncodingGif(false);
    }
  };

  const getFreshGifBlob = async (): Promise<Blob | null> => {
    if (gifBlob && lastGifSigRef.current === gifSignature) {
      return gifBlob;
    }
    return buildGifBlob();
  };

  const handleDownloadGif = async () => {
    const blob = await getFreshGifBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeSlug(boardTitle)}-motion.gif`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleShare = async (format: 'gif' | 'png') => {
    try {
      let file: File;
      if (format === 'gif') {
        const blob = await getFreshGifBlob();
        if (!blob) return;
        file = new File([blob], `${safeSlug(boardTitle)}-motion.gif`, { type: 'image/gif' });
      } else {
        const res = evaluatePageAnimationAtTime(
          baseElementsRef.current,
          page.gravity ?? 9.81,
          { width: page.width, height: page.height },
          currentTime,
          duration,
          channels,
          activeCode,
          selectedId
        );
        const framePage: PageData = { ...page, elements: res.elements };
        const off = await renderPageToOffscreenCanvas(framePage, pageIndex, totalPages, boardTitle, 1.8);
        const blob = await new Promise<Blob | null>((resolve) => off.toBlob(resolve, 'image/png'));
        if (!blob) return;
        file = new File([blob], `${safeSlug(boardTitle)}-frame.png`, { type: 'image/png' });
      }

      if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `${boardTitle} — Animated Diagram`,
          text: `Created with ASAN Whiteboard Motion Studio`,
        });
        showNotice(`Shared ${format.toUpperCase()} successfully!`);
        return;
      }

      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showNotice(`Direct share unavailable here — downloaded ${file.name} to share anywhere!`);
    } catch (err) {
      if ((err as { name?: string })?.name !== 'AbortError') {
        showNotice('Share cancelled or unavailable — use Save GIF / PNG instead.');
      }
    }
  };

  const handleCommitCurrentFrame = () => {
    const res = evaluatePageAnimationAtTime(
      baseElementsRef.current,
      page.gravity ?? 9.81,
      { width: page.width, height: page.height },
      currentTime,
      duration,
      channels,
      activeCode,
      selectedId
    );
    onApplyFrameToPage(res.elements);
    showNotice('Current animated frame applied to whiteboard page!');
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[1150] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-6xl h-[92vh] rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden text-slate-800">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-200 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/30 border border-indigo-400/40 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-indigo-300" />
            </div>
            <div>
              <h2 className="text-sm font-bold leading-tight">Motion Studio · Programmable Diagrams</h2>
              <p className="text-[11px] text-indigo-200/80">
                Animate circuits, pulleys, phasors & 3D shapes over time with codeblocks · Export GIF, PNG & Share
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body split */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* LEFT: Codeblocks & JS Editor */}
          <div className="w-full lg:w-[440px] border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col bg-slate-50/70 min-h-0 shrink-0">
            <div className="flex items-center gap-1 p-2.5 border-b border-slate-200 bg-white">
              <button
                type="button"
                onClick={() => setEditorMode('blocks')}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  editorMode === 'blocks'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Layers className="w-3.5 h-3.5" /> Visual Codeblocks
              </button>
              <button
                type="button"
                onClick={() => {
                  if (editorMode === 'blocks') setCustomCode(blocksToCode(blocks));
                  setEditorMode('code');
                }}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  editorMode === 'code'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" /> JS Code Editor
              </button>
            </div>

            {editorMode === 'blocks' ? (
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                {/* Add block quick buttons */}
                <div className="flex flex-wrap gap-1">
                  {(Object.keys(BLOCK_META) as MotionBlockKind[]).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => {
                        const defaultTarget =
                          kind === 'orbit-3d'
                            ? '__all_3d__'
                            : kind === 'phasor-spin'
                              ? '__all_phasors__'
                              : selectedId || elementChoices[0]?.id || '__all_3d__';
                        setBlocks((prev) => [...prev, makeDefaultBlock(kind, defaultTarget)]);
                      }}
                      className="px-2 py-1 rounded-md border border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50 text-[10.5px] font-semibold text-slate-700 inline-flex items-center gap-1 transition-colors"
                      title={BLOCK_META[kind].hint}
                    >
                      <Plus className="w-3 h-3 text-indigo-600" /> {BLOCK_META[kind].label}
                    </button>
                  ))}
                </div>

                {blocks.length === 0 && (
                  <div className="p-5 rounded-xl border border-dashed border-slate-300 bg-white text-center text-xs text-slate-500">
                    Click any block button above to animate shapes, pulleys, phasors, or 3D models over time.
                  </div>
                )}

                {blocks.map((b) => {
                  const meta = BLOCK_META[b.kind];
                  return (
                    <div
                      key={b.id}
                      className={`rounded-xl border p-2.5 space-y-2 transition-opacity ${meta.color} ${
                        b.enabled ? 'opacity-100' : 'opacity-55'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={b.enabled}
                            onChange={(e) =>
                              setBlocks((prev) =>
                                prev.map((item) => (item.id === b.id ? { ...item, enabled: e.target.checked } : item))
                              )
                            }
                          />
                          <span>{meta.label}</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setBlocks((prev) => prev.filter((item) => item.id !== b.id))}
                          className="p-1 rounded hover:bg-white/70 text-rose-600"
                          title="Remove block"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <select
                        value={b.targetId}
                        onChange={(e) =>
                          setBlocks((prev) =>
                            prev.map((item) => (item.id === b.id ? { ...item, targetId: e.target.value } : item))
                          )
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-800"
                      >
                        <option value="__all_3d__">All 3D Solids & 3D Graphs</option>
                        <option value="__all_phasors__">All Phasor Diagrams & AC Sources</option>
                        {elementChoices.map((ec) => (
                          <option key={ec.id} value={ec.id}>
                            {ec.label}
                          </option>
                        ))}
                      </select>

                      <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
                        <label className="flex flex-col gap-0.5">
                          <span className="font-semibold opacity-80">Amp</span>
                          <input
                            type="number"
                            value={b.amplitude}
                            onChange={(e) =>
                              setBlocks((prev) =>
                                prev.map((item) =>
                                  item.id === b.id ? { ...item, amplitude: Number(e.target.value) || 0 } : item
                                )
                              )
                            }
                            className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-slate-800 font-mono"
                          />
                        </label>
                        <label className="flex flex-col gap-0.5">
                          <span className="font-semibold opacity-80">Cycles</span>
                          <input
                            type="number"
                            step="0.5"
                            min="0.25"
                            value={b.frequency}
                            onChange={(e) =>
                              setBlocks((prev) =>
                                prev.map((item) =>
                                  item.id === b.id ? { ...item, frequency: Number(e.target.value) || 1 } : item
                                )
                              )
                            }
                            className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-slate-800 font-mono"
                          />
                        </label>
                        <label className="flex flex-col gap-0.5">
                          <span className="font-semibold opacity-80">Offset</span>
                          <input
                            type="number"
                            value={b.offset}
                            onChange={(e) =>
                              setBlocks((prev) =>
                                prev.map((item) =>
                                  item.id === b.id ? { ...item, offset: Number(e.target.value) || 0 } : item
                                )
                              )
                            }
                            className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-slate-800 font-mono"
                          />
                        </label>
                      </div>

                      {b.kind === 'param-sweep' && (
                        <input
                          value={b.paramKey || ''}
                          onChange={(e) =>
                            setBlocks((prev) =>
                              prev.map((item) => (item.id === b.id ? { ...item, paramKey: e.target.value } : item))
                            )
                          }
                          placeholder="paramKey (e.g. omegaT, angle, focalLength, wheelAngle)"
                          className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-[10.5px] font-mono text-slate-800"
                        />
                      )}
                    </div>
                  );
                })}

                <div className="pt-1">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">
                    Compiled Code Preview
                  </div>
                  <pre className="rounded-lg bg-slate-900 text-indigo-100 p-2.5 text-[10px] font-mono overflow-x-auto max-h-32 leading-relaxed">
                    {activeCode}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col p-3 gap-2 min-h-0">
                <div className="flex flex-wrap gap-1">
                  {MOTION_SNIPPETS.map((sn) => (
                    <button
                      key={sn.id}
                      type="button"
                      onClick={() => setCustomCode(sn.code)}
                      title={sn.description}
                      className="px-2 py-1 rounded-md bg-white border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50 text-[10.5px] font-semibold text-slate-700"
                    >
                      {sn.label}
                    </button>
                  ))}
                </div>
                <textarea
                  value={customCode}
                  onChange={(e) => setCustomCode(e.target.value)}
                  spellCheck={false}
                  className="flex-1 min-h-[200px] w-full rounded-xl bg-slate-950 text-emerald-200 p-3 font-mono text-[11.5px] leading-relaxed outline-none border border-slate-800 resize-none"
                />
                <div className="text-[10px] text-slate-500 font-mono leading-snug bg-white rounded-lg border border-slate-200 p-2">
                  API: <b className="text-slate-800">els</b>, <b className="text-slate-800">get(name)</b>,{' '}
                  <b className="text-slate-800">shift(el,dx,dy)</b>, <b className="text-slate-800">move(el,x,y)</b>,{' '}
                  <b className="text-slate-800">rotate(el,deg)</b>, <b className="text-slate-800">orbit(el,yaw,pitch)</b>,{' '}
                  <b className="text-slate-800">setParam(el,k,v)</b>, <b className="text-slate-800">progress</b> (0..1),{' '}
                  <b className="text-slate-800">t</b>, <b className="text-slate-800">sin</b>, <b className="text-slate-800">TAU</b>
                </div>
              </div>
            )}

            {runtimeError && (
              <div className="mx-3 mb-2.5 rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1.5 text-[11px] font-mono text-rose-700">
                Error: {runtimeError}
              </div>
            )}
          </div>

          {/* RIGHT: Per-Animation Toggles + Live Preview / Moving GIF Viewer + Timeline */}
          <div className="flex-1 flex flex-col min-h-0 bg-slate-100/80 overflow-hidden">
            {/* Individual Animation Activation Bar */}
            <div className="px-3 py-2 bg-white border-b border-slate-200 flex flex-wrap items-center gap-1.5 shrink-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                Active Animations:
              </span>
              {(
                [
                  { key: 'gravityPulley' as AnimationChannelKey, label: 'Gravity / Pulley', count: detectedCounts.gravityPulley, cls: 'border-sky-400 bg-sky-50 text-sky-800' },
                  { key: 'pendulumSpring' as AnimationChannelKey, label: 'Pendulum / Spring', count: detectedCounts.pendulumSpring, cls: 'border-emerald-400 bg-emerald-50 text-emerald-800' },
                  { key: 'phasorAC' as AnimationChannelKey, label: 'Phasor / AC', count: detectedCounts.phasorAC, cls: 'border-fuchsia-400 bg-fuchsia-50 text-fuchsia-800' },
                  { key: 'rotate3D' as AnimationChannelKey, label: '3D Rotate', count: detectedCounts.rotate3D, cls: 'border-violet-400 bg-violet-50 text-violet-800' },
                  { key: 'codeblocks' as AnimationChannelKey, label: 'Codeblocks', count: blocks.filter((b) => b.enabled).length, cls: 'border-amber-400 bg-amber-50 text-amber-800' },
                ]
              ).map((ch) => {
                const active = channels[ch.key];
                return (
                  <button
                    key={ch.key}
                    type="button"
                    onClick={() => toggleChannel(ch.key)}
                    className={`px-2 py-1 rounded-full border text-[10.5px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer ${
                      active
                        ? ch.cls
                        : 'border-slate-200 bg-slate-50 text-slate-400 hover:text-slate-600'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${active ? 'bg-current' : 'bg-slate-300'}`} />
                    {ch.label}
                    {ch.count > 0 && <span className="opacity-70 font-mono">({ch.count})</span>}
                  </button>
                );
              })}

              <div className="flex-1" />

              {gifUrl && (
                <div className="flex rounded-lg border border-slate-200 overflow-hidden text-[10.5px] font-bold">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('canvas')}
                    className={`px-2 py-0.5 ${previewMode === 'canvas' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600'}`}
                  >
                    Live
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('gif')}
                    className={`px-2 py-0.5 ${previewMode === 'gif' ? 'bg-indigo-600 text-white' : 'bg-white text-indigo-700'}`}
                  >
                    Moving GIF
                  </button>
                </div>
              )}
            </div>

            {/* Live Preview Area */}
            <div className="flex-1 min-h-0 flex items-center justify-center p-3 overflow-auto relative">
              {previewMode === 'gif' && gifUrl ? (
                <div className="relative rounded-xl bg-white shadow-xl border-2 border-indigo-400 overflow-hidden max-h-full flex flex-col items-center justify-center p-2">
                  <img
                    src={gifUrl}
                    alt="Encoded Moving GIF"
                    className="max-h-[46vh] lg:max-h-[52vh] w-auto h-auto object-contain block rounded"
                  />
                  <div className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-indigo-700 text-white text-[10px] font-mono font-bold shadow">
                    {framesStaticWarn ? '⚠ Static GIF' : `● LOOPING GIF · ${gifBlob ? `${Math.round(gifBlob.size / 1024)} KB` : ''}`}
                  </div>
                </div>
              ) : (
                <div className="relative rounded-xl bg-white shadow-xl border border-slate-200 overflow-hidden max-h-full flex items-center justify-center">
                  <canvas
                    ref={previewCanvasRef}
                    className="max-h-[46vh] lg:max-h-[52vh] w-auto h-auto object-contain block"
                  />
                  <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-slate-900/80 text-white text-[10px] font-mono font-semibold">
                    t = {currentTime.toFixed(2)}s / {duration.toFixed(1)}s
                  </div>
                </div>
              )}
            </div>

            {/* Playback & Timeline Controls */}
            <div className="px-4 py-2.5 bg-white border-t border-slate-200 space-y-2.5 shrink-0">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs shrink-0"
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setCurrentTime(0);
                  }}
                  title="Reset to t=0"
                  className="h-8 w-8 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <input
                  type="range"
                  min={0}
                  max={duration}
                  step={0.02}
                  value={currentTime}
                  onChange={(e) => {
                    setPlaying(false);
                    setCurrentTime(Number(e.target.value));
                  }}
                  className="flex-1 accent-indigo-600"
                />
                <label className="text-[11px] font-medium flex items-center gap-1 shrink-0">
                  <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} />
                  Loop
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-1">
                    <span className="text-slate-500 font-medium">Duration</span>
                    <select
                      value={duration}
                      onChange={(e) => setDuration(Number(e.target.value))}
                      className="border border-slate-300 rounded px-1.5 py-0.5 font-mono"
                    >
                      {[1, 2, 3, 4, 5, 6, 8].map((s) => (
                        <option key={s} value={s}>{s}s</option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-1">
                    <span className="text-slate-500 font-medium">FPS</span>
                    <select
                      value={fps}
                      onChange={(e) => setFps(Number(e.target.value))}
                      className="border border-slate-300 rounded px-1.5 py-0.5 font-mono"
                    >
                      {[8, 12, 15, 20].map((f) => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-1">
                    <span className="text-slate-500 font-medium">Quality</span>
                    <select
                      value={gifScale}
                      onChange={(e) => setGifScale(Number(e.target.value))}
                      className="border border-slate-300 rounded px-1.5 py-0.5 font-mono"
                    >
                      <option value={0.45}>Fast (0.45×)</option>
                      <option value={0.65}>Balanced (0.65×)</option>
                      <option value={0.85}>Crisp (0.85×)</option>
                    </select>
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleCommitCurrentFrame}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold inline-flex items-center gap-1"
                >
                  <Check className="w-3 h-3 text-emerald-600" /> Apply Frame to Page
                </button>
              </div>

              {/* Encoding progress bar */}
              {encodingGif && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[10.5px] font-semibold text-indigo-700">
                    <span>Encoding Motion GIF89a...</span>
                    <span className="font-mono">{gifProgress}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-indigo-100 overflow-hidden">
                    <div
                      style={{ width: `${gifProgress}%` }}
                      className="h-full bg-gradient-to-r from-indigo-500 to-fuchsia-500 transition-all"
                    />
                  </div>
                </div>
              )}

              {statusMsg && (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] font-semibold text-emerald-800">
                  {statusMsg}
                </div>
              )}

              {/* Save & Direct Share Action Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={encodingGif}
                  onClick={() => void buildGifBlob()}
                  className="py-2 px-2 rounded-xl border border-indigo-400 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-60 text-indigo-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" /> {encodingGif ? `${gifProgress}%` : 'Preview GIF'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveStaticPng()}
                  className="py-2 px-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-sky-600" /> Save PNG
                </button>
                <button
                  type="button"
                  disabled={encodingGif}
                  onClick={() => void handleDownloadGif()}
                  className="py-2 px-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Film className="w-3.5 h-3.5" /> {encodingGif ? `${gifProgress}%` : 'Save GIF'}
                </button>
                <button
                  type="button"
                  disabled={encodingGif}
                  onClick={() => void handleShare('gif')}
                  className="py-2 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Share2 className="w-3.5 h-3.5" /> Share GIF
                </button>
                <button
                  type="button"
                  onClick={() => void handleShare('png')}
                  className="py-2 px-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Share PNG
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
