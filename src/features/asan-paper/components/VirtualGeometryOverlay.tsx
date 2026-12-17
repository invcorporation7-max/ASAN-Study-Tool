import React, { useEffect, useRef, useState } from 'react';
import { Lock, Unlock, X, FlipHorizontal, PenTool, Crosshair } from 'lucide-react';
import {
  PX_PER_CM,
  type GeometryToolState,
  type PageData,
  type PenType,
  type Stroke,
  type StrokePoint,
} from '../types/board';
import { extractEndpointAnchors, findNearestEndpointAnchor } from '../utils/geometryAnchors';

interface Props {
  page: PageData;
  zoom: number;
  tools: GeometryToolState;
  inkColor: string;
  inkWidth: number;
  inkOpacity: number;
  penType: PenType;
  setCenterMode: boolean;
  onCancelSetCenter: () => void;
  onChangeTools: (next: GeometryToolState) => void;
  onCommitCompassStroke: (pageId: string, stroke: Stroke) => void;
  onSnapRingChange?: (snap: { x: number; y: number; label?: string } | null) => void;
}

export const VirtualGeometryOverlay: React.FC<Props> = ({
  page,
  zoom,
  tools,
  inkColor,
  inkWidth,
  inkOpacity,
  penType,
  setCenterMode,
  onCancelSetCenter,
  onChangeTools,
  onCommitCompassStroke,
  onSnapRingChange,
}) => {
  const [altHeld, setAltHeld] = useState(false);
  const altRef = useRef(false);
  const [compassPreviewPts, setCompassPreviewPts] = useState<StrokePoint[] | null>(null);
  const compassPtsRef = useRef<StrokePoint[]>([]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Alt') {
        altRef.current = true;
        setAltHeld(true);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'Alt') {
        altRef.current = false;
        setAltHeld(false);
        onSnapRingChange?.(null);
      }
    };
    const blur = () => {
      altRef.current = false;
      setAltHeld(false);
      onSnapRingChange?.(null);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, [onSnapRingChange]);

  const snapPt = (x: number, y: number, suspendAlt = false): { x: number; y: number } => {
    if (!tools.snapToEndpoints || suspendAlt || altRef.current) {
      onSnapRingChange?.(null);
      return { x, y };
    }
    const anchors = extractEndpointAnchors(page, tools);
    const hit = findNearestEndpointAnchor(x, y, anchors, 18);
    if (hit) {
      onSnapRingChange?.({ x: hit.x, y: hit.y, label: hit.label || 'Anchor' });
      return { x: hit.x, y: hit.y };
    }
    onSnapRingChange?.(null);
    return { x, y };
  };

  // Generic body/rotate/resize drag helper
  const attachWindowDrag = (
    onMove: (dxWorld: number, dyWorld: number, ev: PointerEvent) => void,
    onDone?: () => void
  ) => {
    const startXRef = { x: 0, y: 0, init: false };
    const handleMove = (ev: PointerEvent) => {
      if (!startXRef.init) {
        startXRef.x = ev.clientX;
        startXRef.y = ev.clientY;
        startXRef.init = true;
      }
      if (ev.altKey !== altRef.current) {
        altRef.current = ev.altKey;
        setAltHeld(ev.altKey);
      }
      onMove((ev.clientX - startXRef.x) / zoom, (ev.clientY - startXRef.y) / zoom, ev);
    };
    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      onSnapRingChange?.(null);
      onDone?.();
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  };

  // RULER
  const renderRuler = () => {
    if (!tools.ruler.visible) return null;
    const r = tools.ruler;
    const w = Math.max(140, (r.lengthCm || 16) * PX_PER_CM);
    const h = 54;
    const isInch = r.unit === 'inch';
    const majorStep = isInch ? PX_PER_CM * 2.54 : PX_PER_CM;

    const startBodyDrag = (e: React.PointerEvent) => {
      e.stopPropagation();
      const origX = r.x;
      const origY = r.y;
      const startClientX = e.clientX;
      const startClientY = e.clientY;
      const onMove = (ev: PointerEvent) => {
        const dx = (ev.clientX - startClientX) / zoom;
        const dy = (ev.clientY - startClientY) / zoom;
        const snapped = snapPt(origX + dx, origY + dy, ev.altKey);
        onChangeTools({ ...tools, ruler: { ...r, x: snapped.x, y: snapped.y } });
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        onSnapRingChange?.(null);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    };

    const startRotate = (e: React.PointerEvent) => {
      e.stopPropagation();
      const rect = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
      const ox = rect.left;
      const oy = rect.top;
      const onMove = (ev: PointerEvent) => {
        let deg = (Math.atan2(ev.clientY - oy, ev.clientX - ox) * 180) / Math.PI;
        if (ev.shiftKey) deg = Math.round(deg / 15) * 15;
        onChangeTools({ ...tools, ruler: { ...r, angle: deg } });
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    };

    return (
      <div
        style={{
          left: r.x,
          top: r.y,
          width: w,
          height: h,
          transform: `rotate(${r.angle}deg)`,
          transformOrigin: '0 0',
        }}
        onPointerDown={startBodyDrag}
        className={`absolute z-[290] pointer-events-auto rounded border ${
          r.locked
            ? 'border-blue-600 bg-sky-100/75 shadow-md'
            : 'border-slate-500/80 bg-white/75 shadow-lg'
        } backdrop-blur-[1px] cursor-hc-move select-none`}
      >
        <svg width={w} height={h} className="block pointer-events-none">
          {Array.from({ length: Math.floor(w / (majorStep / 10)) + 1 }).map((_, idx) => {
            const x = idx * (majorStep / 10);
            if (x > w - 4) return null;
            const isMajor = idx % 10 === 0;
            const isHalf = idx % 5 === 0;
            const tickLen = isMajor ? 16 : isHalf ? 11 : 7;
            return (
              <g key={idx}>
                <line x1={x} y1={0} x2={x} y2={tickLen} stroke="#0F172A" strokeWidth={isMajor ? 1.4 : 0.8} />
                {isMajor && (
                  <text x={x + 2} y={27} fontSize={9} fontWeight={700} fill="#0F172A" fontFamily="IBM Plex Mono, monospace">
                    {idx / 10}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        <div className="absolute bottom-1 left-2 flex items-center gap-1 pointer-events-auto">
          <span className="text-[9px] font-bold text-slate-700 asan-font-mono">
            {isInch ? 'IN' : 'CM'}
          </span>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onChangeTools({ ...tools, ruler: { ...r, unit: isInch ? 'cm' : 'inch' } })}
            className="px-1 py-0.5 rounded bg-slate-200/80 hover:bg-slate-300 text-[9px] font-semibold text-slate-700"
          >
            {isInch ? 'Switch cm' : 'Switch in'}
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onChangeTools({ ...tools, ruler: { ...r, locked: !r.locked } })}
            title={r.locked ? 'Unlock barrier' : 'Lock edge barrier'}
            className={`p-0.5 rounded ${r.locked ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700'}`}
          >
            {r.locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onChangeTools({ ...tools, ruler: { ...r, visible: false } })}
            className="p-0.5 rounded bg-red-100 text-red-700 hover:bg-red-200"
          >
            <X className="w-2.5 h-2.5" />
          </button>
        </div>

        {/* Rotate handle */}
        <div
          onPointerDown={startRotate}
          title="Drag to rotate (Shift = 15°)"
          className="absolute -right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-blue-600 text-white border-2 border-white shadow cursor-grab flex items-center justify-center text-[9px] font-bold"
        >
          ↻
        </div>
      </div>
    );
  };

  // PROTRACTOR
  const renderProtractor = () => {
    if (!tools.protractor.visible) return null;
    const p = tools.protractor;
    const rad = Math.max(95, p.radius || 140);

    const startBodyDrag = (e: React.PointerEvent) => {
      e.stopPropagation();
      const origX = p.x;
      const origY = p.y;
      const sx = e.clientX;
      const sy = e.clientY;
      const onMove = (ev: PointerEvent) => {
        const snapped = snapPt(origX + (ev.clientX - sx) / zoom, origY + (ev.clientY - sy) / zoom, ev.altKey);
        onChangeTools({ ...tools, protractor: { ...p, x: snapped.x, y: snapped.y } });
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        onSnapRingChange?.(null);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    };

    const startRotate = (e: React.PointerEvent) => {
      e.stopPropagation();
      const parent = e.currentTarget.parentElement as HTMLElement;
      const rect = parent.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height;
      const onMove = (ev: PointerEvent) => {
        let deg = (Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180) / Math.PI;
        if (ev.shiftKey) deg = Math.round(deg / 15) * 15;
        onChangeTools({ ...tools, protractor: { ...p, angle: deg } });
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    };

    return (
      <div
        style={{
          left: p.x - rad,
          top: p.y - rad,
          width: rad * 2,
          height: rad,
          transform: `rotate(${p.angle}deg)`,
          transformOrigin: `${rad}px ${rad}px`,
        }}
        onPointerDown={startBodyDrag}
        className="absolute z-[290] pointer-events-auto cursor-hc-move select-none"
      >
        <svg width={rad * 2} height={rad + 14} className="overflow-visible pointer-events-none">
          <path
            d={`M 0 ${rad} A ${rad} ${rad} 0 0 1 ${rad * 2} ${rad} Z`}
            fill={p.locked ? 'rgba(186,230,253,0.45)' : 'rgba(255,255,255,0.68)'}
            stroke={p.locked ? '#1D4ED8' : '#334155'}
            strokeWidth={1.6}
          />
          {Array.from({ length: 37 }).map((_, idx) => {
            const deg = idx * 5;
            const rRad = (deg * Math.PI) / 180;
            const isMajor = deg % 30 === 0;
            const isTen = deg % 10 === 0;
            const inner = rad - (isMajor ? 18 : isTen ? 12 : 7);
            const x1 = rad + Math.cos(rRad) * rad;
            const y1 = rad - Math.sin(rRad) * rad;
            const x2 = rad + Math.cos(rRad) * inner;
            const y2 = rad - Math.sin(rRad) * inner;
            const tx = rad + Math.cos(rRad) * (rad - 27);
            const ty = rad - Math.sin(rRad) * (rad - 27);
            return (
              <g key={deg}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#0F172A" strokeWidth={isMajor ? 1.4 : 0.7} />
                {isMajor && deg > 0 && deg < 180 && (
                  <text
                    x={tx}
                    y={ty + 3}
                    fontSize={9}
                    fontWeight={700}
                    textAnchor="middle"
                    fill="#1E3A8A"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {deg}°
                  </text>
                )}
              </g>
            );
          })}
          <circle cx={rad} cy={rad} r={4} fill="#1D4ED8" />
        </svg>

        <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 flex items-center gap-1 pointer-events-auto bg-white/90 rounded px-1.5 py-0.5 border border-slate-300 shadow-sm">
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onChangeTools({ ...tools, protractor: { ...p, locked: !p.locked } })}
            className={`p-0.5 rounded ${p.locked ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700'}`}
          >
            {p.locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onChangeTools({ ...tools, protractor: { ...p, visible: false } })}
            className="p-0.5 rounded bg-red-100 text-red-700"
          >
            <X className="w-2.5 h-2.5" />
          </button>
        </div>

        <div
          onPointerDown={startRotate}
          title="Rotate Protractor"
          className="absolute -right-2.5 bottom-0 w-5 h-5 rounded-full bg-blue-600 text-white border-2 border-white shadow cursor-grab flex items-center justify-center text-[9px] font-bold"
        >
          ↻
        </div>
      </div>
    );
  };

  // SET SQUARE 45 & 30-60
  const renderSetSquare = (kind: '45' | '3060') => {
    const s = kind === '45' ? tools.setSquare : tools.setSquare3060;
    if (!s.visible) return null;
    const base = Math.max(120, s.size || 200);
    const height = kind === '45' ? base : Math.round(base * Math.sqrt(3));
    const flipped = kind === '3060' ? tools.setSquare3060.flipped : false;

    const pts = flipped ? `${base},0 ${base},${height} 0,${height}` : `0,0 0,${height} ${base},${height}`;

    const startBodyDrag = (e: React.PointerEvent) => {
      e.stopPropagation();
      const origX = s.x;
      const origY = s.y;
      const sx = e.clientX;
      const sy = e.clientY;
      const onMove = (ev: PointerEvent) => {
        const snapped = snapPt(origX + (ev.clientX - sx) / zoom, origY + (ev.clientY - sy) / zoom, ev.altKey);
        if (kind === '45') {
          onChangeTools({ ...tools, setSquare: { ...tools.setSquare, x: snapped.x, y: snapped.y } });
        } else {
          onChangeTools({
            ...tools,
            setSquare3060: { ...tools.setSquare3060, x: snapped.x, y: snapped.y },
          });
        }
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        onSnapRingChange?.(null);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    };

    const startRotate = (e: React.PointerEvent) => {
      e.stopPropagation();
      const rect = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
      const ox = rect.left;
      const oy = rect.top + rect.height;
      const onMove = (ev: PointerEvent) => {
        let deg = (Math.atan2(ev.clientY - oy, ev.clientX - ox) * 180) / Math.PI;
        if (ev.shiftKey) deg = Math.round(deg / 15) * 15;
        if (kind === '45') {
          onChangeTools({ ...tools, setSquare: { ...tools.setSquare, angle: deg } });
        } else {
          onChangeTools({ ...tools, setSquare3060: { ...tools.setSquare3060, angle: deg } });
        }
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    };

    return (
      <div
        style={{
          left: s.x,
          top: s.y - height,
          width: base,
          height,
          transform: `rotate(${s.angle}deg)`,
          transformOrigin: `0px ${height}px`,
        }}
        onPointerDown={startBodyDrag}
        className="absolute z-[290] pointer-events-auto cursor-hc-move select-none"
      >
        <svg width={base} height={height} className="overflow-visible pointer-events-none">
          <polygon
            points={pts}
            fill={s.locked ? 'rgba(186,230,253,0.42)' : 'rgba(255,255,255,0.64)'}
            stroke={s.locked ? '#1D4ED8' : '#334155'}
            strokeWidth={1.6}
          />
          <text
            x={flipped ? base * 0.65 : base * 0.22}
            y={height * 0.72}
            fontSize={10}
            fontWeight={700}
            fill="#0F172A"
            fontFamily="IBM Plex Mono, monospace"
          >
            {kind === '45' ? '45°·45°·90°' : '30°·60°·90°'}
          </text>
        </svg>

        <div
          style={{ left: flipped ? base * 0.45 : 8, bottom: 6 }}
          className="absolute flex items-center gap-1 pointer-events-auto bg-white/90 rounded px-1 py-0.5 border border-slate-300 shadow-sm"
        >
          {kind === '3060' && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() =>
                onChangeTools({
                  ...tools,
                  setSquare3060: { ...tools.setSquare3060, flipped: !tools.setSquare3060.flipped },
                })
              }
              title="Flip 30-60-90 Set Square"
              className="p-0.5 rounded bg-slate-200 text-slate-700 hover:bg-slate-300"
            >
              <FlipHorizontal className="w-2.5 h-2.5" />
            </button>
          )}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() =>
              kind === '45'
                ? onChangeTools({ ...tools, setSquare: { ...tools.setSquare, locked: !s.locked } })
                : onChangeTools({
                    ...tools,
                    setSquare3060: { ...tools.setSquare3060, locked: !s.locked },
                  })
            }
            className={`p-0.5 rounded ${s.locked ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700'}`}
          >
            {s.locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() =>
              kind === '45'
                ? onChangeTools({ ...tools, setSquare: { ...tools.setSquare, visible: false } })
                : onChangeTools({
                    ...tools,
                    setSquare3060: { ...tools.setSquare3060, visible: false },
                  })
            }
            className="p-0.5 rounded bg-red-100 text-red-700"
          >
            <X className="w-2.5 h-2.5" />
          </button>
        </div>

        <div
          onPointerDown={startRotate}
          title="Rotate Set Square"
          className="absolute -right-2.5 -bottom-2.5 w-5 h-5 rounded-full bg-blue-600 text-white border-2 border-white shadow cursor-grab flex items-center justify-center text-[9px] font-bold"
        >
          ↻
        </div>
      </div>
    );
  };

  // PIVOT COMPASS
  const renderCompass = () => {
    const c = tools.compass;
    if (!c.visible) return null;
    const rad = (c.angleDeg * Math.PI) / 180;
    const tipX = c.pivotX + c.radiusPx * Math.cos(rad);
    const tipY = c.pivotY + c.radiusPx * Math.sin(rad);

    const startPivotDrag = (e: React.PointerEvent) => {
      e.stopPropagation();
      const origX = c.pivotX;
      const origY = c.pivotY;
      const sx = e.clientX;
      const sy = e.clientY;
      const onMove = (ev: PointerEvent) => {
        if (ev.altKey !== altRef.current) {
          altRef.current = ev.altKey;
          setAltHeld(ev.altKey);
        }
        const snapped = snapPt(origX + (ev.clientX - sx) / zoom, origY + (ev.clientY - sy) / zoom, ev.altKey);
        onChangeTools({
          ...tools,
          compass: { ...c, pivotX: snapped.x, pivotY: snapped.y },
        });
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        onSnapRingChange?.(null);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    };

    const startTipSweep = (e: React.PointerEvent) => {
      e.stopPropagation();
      const parentEl = e.currentTarget.parentElement as HTMLElement;
      const rect = parentEl.getBoundingClientRect();
      compassPtsRef.current = c.penDown ? [{ x: tipX, y: tipY, p: 0.7, t: Date.now() }] : [];
      if (c.penDown) setCompassPreviewPts([...compassPtsRef.current]);

      const onMove = (ev: PointerEvent) => {
        const wx = (ev.clientX - rect.left) / zoom;
        const wy = (ev.clientY - rect.top) / zoom;
        const angleDeg = (Math.atan2(wy - c.pivotY, wx - c.pivotX) * 180) / Math.PI;
        const nextRadius = c.locked
          ? c.radiusPx
          : Math.max(24, Math.min(340, Math.hypot(wx - c.pivotX, wy - c.pivotY)));
        const nextRad = (angleDeg * Math.PI) / 180;
        const px = c.pivotX + nextRadius * Math.cos(nextRad);
        const py = c.pivotY + nextRadius * Math.sin(nextRad);
        onChangeTools({
          ...tools,
          compass: { ...c, radiusPx: nextRadius, angleDeg },
        });
        if (c.penDown) {
          compassPtsRef.current.push({ x: px, y: py, p: 0.75, t: Date.now() });
          setCompassPreviewPts([...compassPtsRef.current]);
        }
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (c.penDown && compassPtsRef.current.length >= 2) {
          onCommitCompassStroke(page.id, {
            id: `cmp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
            penType: penType === 'laser' ? 'ballpoint' : penType,
            color: inkColor,
            width: inkWidth,
            opacity: inkOpacity,
            points: compassPtsRef.current,
            isGeometric: true,
          });
        }
        compassPtsRef.current = [];
        setCompassPreviewPts(null);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    };

    const drawFullCircle = () => {
      const pts: StrokePoint[] = [];
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        pts.push({
          x: c.pivotX + c.radiusPx * Math.cos(a),
          y: c.pivotY + c.radiusPx * Math.sin(a),
          p: 0.75,
          t: Date.now(),
        });
      }
      onCommitCompassStroke(page.id, {
        id: `cmp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        penType: penType === 'laser' ? 'ballpoint' : penType,
        color: inkColor,
        width: inkWidth,
        opacity: inkOpacity,
        points: pts,
        isGeometric: true,
      });
    };

    void attachWindowDrag;

    return (
      <>
        <svg
          width={page.width}
          height={page.height}
          className="absolute inset-0 z-[290] pointer-events-none overflow-visible"
        >
          {/* Reference radius dashed circle */}
          <circle
            cx={c.pivotX}
            cy={c.pivotY}
            r={c.radiusPx}
            fill="none"
            stroke="#94A3B8"
            strokeWidth={1}
            strokeDasharray="4 4"
          />
          {/* Compass arms */}
          <line x1={c.pivotX} y1={c.pivotY} x2={tipX} y2={tipY} stroke="#1E293B" strokeWidth={2.5} />
          <line
            x1={c.pivotX}
            y1={c.pivotY}
            x2={(c.pivotX + tipX) / 2}
            y2={(c.pivotY + tipY) / 2 - 42}
            stroke="#475569"
            strokeWidth={2}
          />
          <line
            x1={tipX}
            y1={tipY}
            x2={(c.pivotX + tipX) / 2}
            y2={(c.pivotY + tipY) / 2 - 42}
            stroke="#475569"
            strokeWidth={2}
          />
          {compassPreviewPts && compassPreviewPts.length >= 2 && (
            <polyline
              points={compassPreviewPts.map((pt) => `${pt.x},${pt.y}`).join(' ')}
              fill="none"
              stroke={inkColor}
              strokeWidth={inkWidth}
              strokeLinecap="round"
            />
          )}
        </svg>

        {/* Pivot needle handle */}
        <div
          style={{ left: c.pivotX - 11, top: c.pivotY - 11 }}
          onPointerDown={startPivotDrag}
          title="Drag Compass Pivot (Hold Alt to suspend endpoint snap)"
          className="absolute z-[292] w-[22px] h-[22px] rounded-full bg-white border-2 border-blue-600 shadow-md flex items-center justify-center cursor-hc-move pointer-events-auto"
        >
          <div className="w-2 h-2 rounded-full bg-red-600" />
        </div>

        {/* Pencil Tip handle */}
        <div
          style={{ left: tipX - 12, top: tipY - 12 }}
          onPointerDown={startTipSweep}
          title="Drag Pencil Tip to sweep arc & adjust radius"
          className={`absolute z-[292] w-6 h-6 rounded-full border-2 border-white shadow-md flex items-center justify-center cursor-hc-crosshair pointer-events-auto ${
            c.penDown ? 'bg-blue-600 text-white' : 'bg-slate-600 text-white'
          }`}
        >
          <PenTool className="w-3 h-3" />
        </div>

        {/* Floating mini HUD near pivot */}
        <div
          style={{ left: Math.max(8, c.pivotX - 95), top: Math.max(8, c.pivotY + 18) }}
          className="absolute z-[293] pointer-events-auto bg-white/95 border border-slate-300 rounded-lg px-2 py-1 shadow-md flex items-center gap-1.5 text-[10px]"
        >
          <span className="asan-font-mono font-bold text-slate-800">
            r={(c.radiusPx / PX_PER_CM).toFixed(1)}cm
          </span>
          <button
            type="button"
            onClick={() => onChangeTools({ ...tools, compass: { ...c, penDown: !c.penDown } })}
            className={`px-1.5 py-0.5 rounded font-semibold ${
              c.penDown ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700'
            }`}
          >
            {c.penDown ? 'Pen Down' : 'Pen Up'}
          </button>
          <button
            type="button"
            onClick={drawFullCircle}
            className="px-1.5 py-0.5 rounded bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
          >
            360°
          </button>
          <button
            type="button"
            onClick={() => onChangeTools({ ...tools, compass: { ...c, locked: !c.locked } })}
            title="Lock Radius"
            className={`p-0.5 rounded ${c.locked ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700'}`}
          >
            {c.locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
          </button>
          <button
            type="button"
            onClick={() => onChangeTools({ ...tools, compass: { ...c, visible: false } })}
            className="p-0.5 rounded bg-red-100 text-red-700"
          >
            <X className="w-2.5 h-2.5" />
          </button>
        </div>

        {altHeld && (
          <div className="fixed top-28 left-1/2 -translate-x-1/2 z-[340] pointer-events-none px-3 py-1 rounded-full bg-amber-600 text-white text-xs font-semibold shadow-lg">
            Snap suspended (Alt held)
          </div>
        )}
      </>
    );
  };

  return (
    <div className="absolute inset-0 pointer-events-none z-[290]">
      {setCenterMode && (
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            const rect = e.currentTarget.getBoundingClientRect();
            const wx = (e.clientX - rect.left) / zoom;
            const wy = (e.clientY - rect.top) / zoom;
            onChangeTools({
              ...tools,
              compass: { ...tools.compass, visible: true, pivotX: wx, pivotY: wy },
            });
            onCancelSetCenter();
          }}
          className="absolute inset-0 z-[295] pointer-events-auto cursor-hc-crosshair bg-blue-500/5"
        >
          <div className="sticky top-3 mx-auto w-fit px-3 py-1.5 rounded-full bg-blue-600 text-white text-xs font-semibold shadow-lg inline-flex items-center gap-1.5">
            <Crosshair className="w-3.5 h-3.5" />
            Click anywhere on the sheet to place Compass pivot needle
          </div>
        </div>
      )}

      {renderRuler()}
      {renderProtractor()}
      {renderSetSquare('45')}
      {renderSetSquare('3060')}
      {renderCompass()}
    </div>
  );
};
