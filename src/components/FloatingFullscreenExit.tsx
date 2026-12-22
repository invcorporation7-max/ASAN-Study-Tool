import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GripVertical, Minimize2 } from 'lucide-react';

interface FloatingFullscreenExitProps {
  onExit: () => void;
}

const EDGE_MARGIN = 12;
const POS_STORAGE_KEY = 'asan_app_fullscreen_exit_pos_v1';

interface Pos {
  x: number;
  y: number;
}

function clampToViewport(pos: Pos, width: number, height: number): Pos {
  if (typeof window === 'undefined') return pos;
  const maxX = Math.max(EDGE_MARGIN, window.innerWidth - width - EDGE_MARGIN);
  const maxY = Math.max(EDGE_MARGIN, window.innerHeight - height - EDGE_MARGIN);
  return {
    x: Math.min(Math.max(EDGE_MARGIN, Math.round(pos.x)), maxX),
    y: Math.min(Math.max(EDGE_MARGIN, Math.round(pos.y)), maxY),
  };
}

export const FloatingFullscreenExit: React.FC<FloatingFullscreenExitProps> = ({ onExit }) => {
  const pillRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [pos, setPos] = useState<Pos>(() => {
    if (typeof window === 'undefined') return { x: 16, y: 14 };
    try {
      const saved = localStorage.getItem(POS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<Pos>;
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return clampToViewport({ x: parsed.x, y: parsed.y }, 168, 40);
        }
      }
    } catch {
      // ignore storage errors
    }
    return {
      x: Math.max(EDGE_MARGIN, window.innerWidth - 180),
      y: 14,
    };
  });

  const syncClampedPosition = useCallback(() => {
    const el = pillRef.current;
    const width = el?.offsetWidth || 168;
    const height = el?.offsetHeight || 40;
    setPos((prev) => clampToViewport(prev, width, height));
  }, []);

  useLayoutEffect(() => {
    syncClampedPosition();
  }, [syncClampedPosition]);

  useEffect(() => {
    window.addEventListener('resize', syncClampedPosition);
    return () => window.removeEventListener('resize', syncClampedPosition);
  }, [syncClampedPosition]);

  const handleDragHandlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    // Never capture pointer presses originating from the Exit button itself
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button')) return;

    const el = pillRef.current;
    if (!el) return;

    e.preventDefault();
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const el = pillRef.current;

    if (!drag.moved && Math.hypot(dx, dy) > 4) {
      drag.moved = true;
      setIsDragging(true);
      try {
        el?.setPointerCapture(e.pointerId);
      } catch {
        // ignore if capture is unavailable
      }
    }
    if (!drag.moved) return;

    const width = el?.offsetWidth || 168;
    const height = el?.offsetHeight || 40;
    setPos(
      clampToViewport(
        {
          x: drag.origX + dx,
          y: drag.origY + dy,
        },
        width,
        height
      )
    );
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const el = pillRef.current;
    if (el) {
      try {
        if (el.hasPointerCapture(e.pointerId)) {
          el.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    }

    if (drag.moved) {
      const width = el?.offsetWidth || 168;
      const height = el?.offsetHeight || 40;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const finalPos = clampToViewport(
        { x: drag.origX + dx, y: drag.origY + dy },
        width,
        height
      );
      setPos(finalPos);
      try {
        localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(finalPos));
      } catch {
        // ignore storage errors
      }
    }

    dragStateRef.current = null;
    setIsDragging(false);
  };

  return (
    <div
      ref={pillRef}
      onPointerDown={handleDragHandlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
      }}
      title="Drag grip to move · Click Exit Fullscreen to restore navigation"
      className={`no-print fixed z-[80] inline-flex items-center gap-1 rounded-xl border border-slate-300/90 dark:border-slate-700/90 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-1.5 py-1 shadow-xl select-none touch-none ${
        isDragging ? 'cursor-grabbing ring-2 ring-blue-500/40 shadow-2xl' : 'cursor-grab'
      }`}
    >
      <span
        aria-hidden="true"
        className="flex items-center justify-center rounded-lg px-1 py-1 text-slate-400 dark:text-slate-500"
      >
        <GripVertical className="h-3.5 w-3.5" />
      </span>
      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
        }}
        onClick={(e) => {
          e.stopPropagation();
          onExit();
        }}
        aria-label="Exit App Fullscreen"
        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer"
      >
        <Minimize2 className="h-3.5 w-3.5" />
        <span>Exit Fullscreen</span>
      </button>
    </div>
  );
};
