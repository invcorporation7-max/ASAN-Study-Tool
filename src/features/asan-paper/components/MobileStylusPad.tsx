import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Eraser,
  Maximize2,
  Pen,
  Redo2,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import type {
  ActiveTool,
  BoardDocument,
  PenType,
  Stroke,
  StrokePoint,
  WritingBoxState,
} from '../types/board';
import { renderPaperToCanvas } from '../utils/paperRenderer';
import { drawStroke, eraseStrokesAtPoint } from '../utils/inkRenderer';
import { clampWritingBox } from '../utils/writingBoxMath';
import { loadPadBoxState, loadPadPrefs, savePadBoxState, savePadPrefs } from '../utils/storageSync';

interface Props {
  board: BoardDocument;
  activePageId: string;
  onExitPadMode?: () => void;
  onAddStroke: (pageId: string, stroke: Stroke) => void;
  onReplaceStrokes: (pageId: string, strokes: Stroke[]) => void;
  onUndo: (pageId: string) => void;
  onRedo: (pageId: string) => void;
  onSendLiveStroke?: (pageId: string, stroke: Stroke | null) => void;
  onSendBoxUpdate?: (box: WritingBoxState) => void;
}

export const MobileStylusPad: React.FC<Props> = ({
  board,
  activePageId,
  onExitPadMode,
  onAddStroke,
  onReplaceStrokes,
  onUndo,
  onRedo,
  onSendLiveStroke,
  onSendBoxUpdate,
}) => {
  const page = board.pages.find((p) => p.id === activePageId) || board.pages[0];
  const [box, setBox] = useState<WritingBoxState>(
    () =>
      loadPadBoxState(board.roomId) || {
        pageId: page.id,
        x: 60,
        y: 100,
        width: 520,
        height: 360,
      }
  );
  const [tool, setTool] = useState<ActiveTool>('pen');
  const [penType, setPenType] = useState<Exclude<PenType, 'laser'>>('ballpoint');
  const [inkColor, setInkColor] = useState('#1D4ED8');
  const [inkWidth, setInkWidth] = useState(2.5);
  const [stylusOnly, setStylusOnly] = useState(() => loadPadPrefs().stylusOnly);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; cx: number; cy: number; box: WritingBoxState } | null>(
    null
  );

  useEffect(() => {
    savePadBoxState(board.roomId, box);
    onSendBoxUpdate?.(box);
  }, [board.roomId, box, onSendBoxUpdate]);

  useEffect(() => {
    savePadPrefs({ stylusOnly });
  }, [stylusOnly]);

  // Screen WakeLock with automatic visibility re-acquire
  useEffect(() => {
    let sentinel: { release: () => Promise<void> } | null = null;
    const acquire = async () => {
      try {
        const nav = navigator as unknown as {
          wakeLock?: { request: (kind: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        if (nav.wakeLock) {
          sentinel = await nav.wakeLock.request('screen');
        }
      } catch {
        // unsupported or battery saver active
      }
    };
    void acquire();
    const onVis = () => {
      if (document.visibilityState === 'visible') void acquire();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      void sentinel?.release().catch(() => {});
    };
  }, []);

  // Render cropped paper + ink viewport edge-to-edge
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = canvas.clientWidth || window.innerWidth;
    const ch = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scale = Math.min(cw / Math.max(80, box.width), ch / Math.max(80, box.height));
    const offsetX = (cw - box.width * scale) / 2;
    const offsetY = (ch - box.height * scale) / 2;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, cw, ch);

    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    ctx.translate(-box.x, -box.y);

    const pIdx = board.pages.findIndex((pg) => pg.id === page.id);
    renderPaperToCanvas(ctx, page, Math.max(0, pIdx), board.pages.length, board.title);

    for (const s of page.strokes) {
      drawStroke(ctx, s);
    }
    if (activeStrokeRef.current) {
      drawStroke(ctx, activeStrokeRef.current);
    }

    // Highlight active writing box margin
    ctx.strokeStyle = 'rgba(37, 99, 235, 0.55)';
    ctx.lineWidth = 2 / scale;
    ctx.strokeRect(box.x, box.y, box.width, box.height);
    ctx.restore();
  }, [board.pages, board.title, box, page]);

  const toWorldPoint = (clientX: number, clientY: number, pressure = 0.6): StrokePoint | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const cw = rect.width;
    const ch = rect.height;
    const scale = Math.min(cw / Math.max(80, box.width), ch / Math.max(80, box.height));
    const offsetX = (cw - box.width * scale) / 2;
    const offsetY = (ch - box.height * scale) / 2;
    return {
      x: (clientX - rect.left - offsetX) / scale + box.x,
      y: (clientY - rect.top - offsetY) / scale + box.y,
      p: pressure,
      t: Date.now(),
    };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointersRef.current.size >= 2) {
      activeStrokeRef.current = null;
      onSendLiveStroke?.(page.id, null);
      const pts = Array.from(activePointersRef.current.values());
      pinchStartRef.current = {
        dist: Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
        cx: (pts[0].x + pts[1].x) / 2,
        cy: (pts[0].y + pts[1].y) / 2,
        box: { ...box },
      };
      return;
    }

    if (stylusOnly && e.pointerType !== 'pen') return;
    const wp = toWorldPoint(e.clientX, e.clientY, e.pressure || 0.65);
    if (!wp) return;

    if (tool === 'eraser-stroke' || tool === 'eraser-point') {
      const res = eraseStrokesAtPoint(page.strokes, wp.x, wp.y, 14, tool, page);
      if (res.changed) onReplaceStrokes(page.id, res.nextStrokes);
      return;
    }

    const st: Stroke = {
      id: `pad-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      penType,
      color: inkColor,
      width: inkWidth,
      opacity: 1,
      points: [wp],
    };
    activeStrokeRef.current = st;
    onSendLiveStroke?.(page.id, st);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (activePointersRef.current.size >= 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const cx = (pts[0].x + pts[1].x) / 2;
      const cy = (pts[0].y + pts[1].y) / 2;
      const ratio = pinchStartRef.current.dist / dist;
      const orig = pinchStartRef.current.box;
      const dx = -(cx - pinchStartRef.current.cx) * 0.7;
      const dy = -(cy - pinchStartRef.current.cy) * 0.7;
      setBox(
        clampWritingBox(
          {
            ...orig,
            x: orig.x + dx,
            y: orig.y + dy,
            width: orig.width * ratio,
            height: orig.height * ratio,
          },
          page.width,
          page.height
        )
      );
      return;
    }

    const wp = toWorldPoint(e.clientX, e.clientY, e.pressure || 0.65);
    if (!wp) return;

    if (tool === 'eraser-stroke' || tool === 'eraser-point') {
      if (e.buttons === 1) {
        const res = eraseStrokesAtPoint(page.strokes, wp.x, wp.y, 14, tool, page);
        if (res.changed) onReplaceStrokes(page.id, res.nextStrokes);
      }
      return;
    }

    if (activeStrokeRef.current) {
      activeStrokeRef.current = {
        ...activeStrokeRef.current,
        points: [...activeStrokeRef.current.points, wp],
      };
      onSendLiveStroke?.(page.id, activeStrokeRef.current);
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) pinchStartRef.current = null;

    if (activeStrokeRef.current) {
      const done = activeStrokeRef.current;
      activeStrokeRef.current = null;
      onSendLiveStroke?.(page.id, null);
      if (done.points.length >= 2) {
        onAddStroke(page.id, done);
      }
    }
  };

  const nudge = (dx: number, dy: number) => {
    setBox((prev) => clampWritingBox({ ...prev, x: prev.x + dx, y: prev.y + dy }, page.width, page.height));
  };

  return (
    <div className="fixed inset-0 z-[950] bg-slate-950 flex flex-col select-none touch-none overflow-hidden">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="w-full h-full flex-1 block touch-none"
      />

      {/* Compact <=15% floating bottom dock */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 max-w-[96vw] z-[960] bg-slate-900/90 backdrop-blur-md text-white border border-slate-700 rounded-2xl px-3 py-2 shadow-2xl flex items-center gap-2 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-0.5 bg-slate-800 rounded-lg p-0.5">
          <button type="button" onClick={() => nudge(-70, 0)} className="p-1.5 hover:bg-slate-700 rounded">
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => nudge(0, -70)} className="p-1.5 hover:bg-slate-700 rounded">
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => nudge(0, 70)} className="p-1.5 hover:bg-slate-700 rounded">
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => nudge(70, 0)} className="p-1.5 hover:bg-slate-700 rounded">
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setTool('pen');
            setPenType('ballpoint');
          }}
          className={`p-2 rounded-lg ${tool === 'pen' && penType === 'ballpoint' ? 'bg-blue-600' : 'bg-slate-800'}`}
        >
          <Pen className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            setTool('pen');
            setPenType('highlighter');
          }}
          className={`p-2 rounded-lg ${tool === 'pen' && penType === 'highlighter' ? 'bg-amber-600' : 'bg-slate-800'}`}
        >
          <Sparkles className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setTool('eraser-stroke')}
          className={`p-2 rounded-lg ${tool === 'eraser-stroke' ? 'bg-red-600' : 'bg-slate-800'}`}
        >
          <Eraser className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1">
          {['#0F172A', '#1D4ED8', '#DC2626', '#059669'].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setInkColor(c);
                setTool('pen');
              }}
              style={{ backgroundColor: c }}
              className={`w-6 h-6 rounded-full border-2 ${inkColor === c ? 'border-white scale-110' : 'border-slate-500'}`}
            />
          ))}
        </div>

        <input
          type="range"
          min={1}
          max={12}
          step={0.5}
          value={inkWidth}
          onChange={(e) => setInkWidth(Number(e.target.value))}
          className="w-16"
        />

        <button type="button" onClick={() => onUndo(page.id)} className="p-2 rounded-lg bg-slate-800">
          <Undo2 className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => onRedo(page.id)} className="p-2 rounded-lg bg-slate-800">
          <Redo2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setStylusOnly((v) => !v)}
          className={`px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap ${
            stylusOnly ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'
          }`}
        >
          {stylusOnly ? 'Stylus Only' : 'Touch + Pen'}
        </button>

        <button
          type="button"
          onClick={() =>
            setBox({
              pageId: page.id,
              x: 0,
              y: 0,
              width: page.width,
              height: page.height,
            })
          }
          title="Fit Full Page"
          className="p-2 rounded-lg bg-slate-800"
        >
          <Maximize2 className="w-4 h-4" />
        </button>

        {onExitPadMode && (
          <button
            type="button"
            onClick={onExitPadMode}
            className="p-2 rounded-lg bg-red-600 hover:bg-red-700"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
