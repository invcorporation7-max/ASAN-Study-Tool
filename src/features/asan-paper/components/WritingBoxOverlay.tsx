import React, { useRef } from 'react';
import type { WritingBoxState } from '../types/board';
import { clampWritingBox } from '../utils/writingBoxMath';

interface Props {
  box: WritingBoxState;
  pageW: number;
  pageH: number;
  zoom: number;
  padConnected?: boolean;
  onChange: (next: WritingBoxState) => void;
  onClose?: () => void;
}

export const WritingBoxOverlay: React.FC<Props> = ({
  box,
  pageW,
  pageH,
  zoom,
  padConnected,
  onChange,
  onClose,
}) => {
  const dragRef = useRef<{
    mode: 'move' | 'se' | 'nw';
    startX: number;
    startY: number;
    orig: WritingBoxState;
  } | null>(null);

  const startDrag = (mode: 'move' | 'se' | 'nw', e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      orig: { ...box },
    };
  };

  const onMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    e.stopPropagation();
    const dx = (e.clientX - d.startX) / zoom;
    const dy = (e.clientY - d.startY) / zoom;
    const o = d.orig;
    if (d.mode === 'move') {
      onChange(clampWritingBox({ ...o, x: o.x + dx, y: o.y + dy }, pageW, pageH));
    } else if (d.mode === 'se') {
      onChange(
        clampWritingBox(
          { ...o, width: Math.max(120, o.width + dx), height: Math.max(90, o.height + dy) },
          pageW,
          pageH
        )
      );
    } else if (d.mode === 'nw') {
      const nextW = Math.max(120, o.width - dx);
      const nextH = Math.max(90, o.height - dy);
      onChange(
        clampWritingBox(
          { ...o, x: o.x + (o.width - nextW), y: o.y + (o.height - nextH), width: nextW, height: nextH },
          pageW,
          pageH
        )
      );
    }
  };

  const onEnd = () => {
    dragRef.current = null;
  };

  return (
    <div
      style={{
        left: box.x,
        top: box.y,
        width: box.width,
        height: box.height,
      }}
      onPointerMove={onMove}
      onPointerUp={onEnd}
      onPointerCancel={onEnd}
      className="absolute z-[285] border-2 border-dashed border-blue-600 bg-blue-500/[0.04] rounded-md pointer-events-none select-none"
    >
      <div
        onPointerDown={(e) => startDrag('move', e)}
        className="pointer-events-auto cursor-hc-move absolute -top-6 left-0 inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] font-semibold shadow-sm"
      >
        <span
          className={`w-1.5 h-1.5 rounded-full ${padConnected ? 'bg-emerald-300' : 'bg-blue-200'}`}
        />
        Stylus Pad Window · {Math.round(box.width)}×{Math.round(box.height)}
        {onClose && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="ml-1 text-blue-100 hover:text-white font-bold"
          >
            ×
          </button>
        )}
      </div>

      <div
        onPointerDown={(e) => startDrag('nw', e)}
        className="pointer-events-auto absolute -top-1.5 -left-1.5 w-3.5 h-3.5 rounded-full bg-white border-2 border-blue-600 cursor-nwse-resize shadow"
      />
      <div
        onPointerDown={(e) => startDrag('se', e)}
        className="pointer-events-auto absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-white border-2 border-blue-600 cursor-nwse-resize shadow"
      />
    </div>
  );
};
