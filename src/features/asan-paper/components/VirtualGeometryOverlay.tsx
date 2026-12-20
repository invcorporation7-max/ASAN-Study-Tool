import React, { useEffect, useRef, useState } from 'react';
import { Lock, Unlock, X, FlipHorizontal, Crosshair, RotateCw } from 'lucide-react';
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

const fmtDeg = (d: number) => `${Math.round(((d % 360) + 360) % 360)}°`;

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

  // --- 1. ACRYLIC DRAFTING RULER ---
  const renderRuler = () => {
    if (!tools.ruler.visible) return null;
    const r = tools.ruler;
    const w = Math.max(180, (r.lengthCm || 16) * PX_PER_CM);
    const h = 68;
    const isInch = r.unit === 'inch';
    const topMajorStep = isInch ? PX_PER_CM * 2.54 : PX_PER_CM;
    const topSubDiv = isInch ? 8 : 10;
    const botMajorStep = isInch ? PX_PER_CM : PX_PER_CM * 2.54;
    const botSubDiv = isInch ? 10 : 8;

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

    const borderStroke = r.locked ? '#1D4ED8' : '#64748B';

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
        className="absolute z-[290] pointer-events-auto cursor-hc-move select-none"
      >
        <svg
          width={w}
          height={h}
          className="block pointer-events-none overflow-visible drop-shadow-[0_6px_14px_rgba(15,23,42,0.18)]"
        >
          <defs>
            <linearGradient id="ruler-acrylic" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={r.locked ? '#DBEAFE' : '#F8FAFC'} stopOpacity="0.82" />
              <stop offset="16%" stopColor={r.locked ? '#BFDBFE' : '#E0F2FE'} stopOpacity="0.56" />
              <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.44" />
              <stop offset="84%" stopColor={r.locked ? '#BFDBFE' : '#CBD5E1'} stopOpacity="0.52" />
              <stop offset="100%" stopColor={r.locked ? '#93C5FD' : '#E2E8F0'} stopOpacity="0.80" />
            </linearGradient>
            <linearGradient id="ruler-grip" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0F172A" stopOpacity="0.06" />
              <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#0F172A" stopOpacity="0.08" />
            </linearGradient>
          </defs>

          {/* Outer glass body */}
          <rect
            x={0.5}
            y={0.5}
            width={w - 1}
            height={h - 1}
            rx={5}
            fill="url(#ruler-acrylic)"
            stroke={borderStroke}
            strokeWidth={r.locked ? 1.8 : 1.15}
          />
          {/* Beveled inner sheen lines */}
          <line x1={6} y1={1.8} x2={w - 6} y2={1.8} stroke="#FFFFFF" strokeOpacity={0.9} strokeWidth={1.2} />
          <line x1={6} y1={h - 2} x2={w - 6} y2={h - 2} stroke="#FFFFFF" strokeOpacity={0.65} strokeWidth={1} />
          {/* Recessed matte center strip */}
          <rect x={8} y={24} width={w - 16} height={20} rx={3} fill="url(#ruler-grip)" stroke="#94A3B8" strokeOpacity={0.28} strokeWidth={0.8} />

          {/* Top scale ticks (Primary unit) */}
          {Array.from({ length: Math.floor((w - 10) / (topMajorStep / topSubDiv)) + 1 }).map((_, idx) => {
            const x = 6 + idx * (topMajorStep / topSubDiv);
            if (x > w - 6) return null;
            const isMajor = idx % topSubDiv === 0;
            const isHalf = idx % (topSubDiv / 2) === 0;
            const len = isMajor ? 15 : isHalf ? 10.5 : 6.5;
            return (
              <g key={`t-${idx}`}>
                <line
                  x1={x}
                  y1={0.5}
                  x2={x}
                  y2={len}
                  stroke={isMajor ? '#0F172A' : '#334155'}
                  strokeWidth={isMajor ? 1.35 : isHalf ? 0.9 : 0.65}
                />
                {isMajor && (
                  <text
                    x={x}
                    y={22.5}
                    fontSize={8.5}
                    fontWeight={700}
                    textAnchor="middle"
                    fill="#0F172A"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {idx / topSubDiv}
                  </text>
                )}
              </g>
            );
          })}

          {/* Bottom scale ticks (Secondary unit for authentic dual-edge ruler) */}
          {Array.from({ length: Math.floor((w - 10) / (botMajorStep / botSubDiv)) + 1 }).map((_, idx) => {
            const x = 6 + idx * (botMajorStep / botSubDiv);
            if (x > w - 6) return null;
            const isMajor = idx % botSubDiv === 0;
            const isHalf = idx % (botSubDiv / 2) === 0;
            const len = isMajor ? 13 : isHalf ? 8.5 : 5;
            return (
              <g key={`b-${idx}`}>
                <line
                  x1={x}
                  y1={h - 0.5}
                  x2={x}
                  y2={h - len}
                  stroke={isMajor ? '#1E40AF' : '#64748B'}
                  strokeWidth={isMajor ? 1.2 : 0.65}
                />
                {isMajor && (
                  <text
                    x={x}
                    y={h - 15.5}
                    fontSize={7.5}
                    fontWeight={600}
                    textAnchor="middle"
                    fill="#1E3A8A"
                    fontFamily="IBM Plex Mono, monospace"
                    opacity={0.85}
                  >
                    {idx / botSubDiv}
                  </text>
                )}
              </g>
            );
          })}

          {/* Origin notch */}
          <polygon points="0,0 5,0 0,5" fill={r.locked ? '#1D4ED8' : '#0F172A'} opacity={0.5} />
        </svg>

        {/* Compact floating center pill controls */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-1/2 left-3 -translate-y-1/2 flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white/92 backdrop-blur border border-slate-300/90 shadow-sm pointer-events-auto"
        >
          <span className="text-[9px] font-bold text-slate-800 font-mono px-1">
            {isInch ? 'IN' : 'CM'}
          </span>
          <button
            type="button"
            onClick={() => onChangeTools({ ...tools, ruler: { ...r, unit: isInch ? 'cm' : 'inch' } })}
            className="px-1.5 py-0.5 rounded-full bg-slate-100 hover:bg-blue-50 text-[8.5px] font-semibold text-slate-700 transition-colors"
            title="Switch primary unit"
          >
            {isInch ? 'cm' : 'in'}
          </button>
          <button
            type="button"
            onClick={() => onChangeTools({ ...tools, ruler: { ...r, locked: !r.locked } })}
            title={r.locked ? 'Unlock straightedge barrier' : 'Lock straightedge barrier'}
            className={`p-1 rounded-full transition-colors ${
              r.locked ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {r.locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
          </button>
          <button
            type="button"
            onClick={() => onChangeTools({ ...tools, ruler: { ...r, visible: false } })}
            title="Close ruler"
            className="p-1 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors"
          >
            <X className="w-2.5 h-2.5" />
          </button>
        </div>

        {/* Sleek rotary knob + angle pill */}
        <div
          onPointerDown={startRotate}
          title="Drag to rotate ruler (Shift = 15° snap)"
          className="absolute -right-8 top-1/2 -translate-y-1/2 h-6 px-2 rounded-full bg-slate-900 hover:bg-blue-600 text-white border-2 border-white shadow-lg cursor-grab active:cursor-grabbing flex items-center gap-1 text-[9px] font-mono font-bold transition-colors"
        >
          <RotateCw className="w-2.5 h-2.5" />
          <span>{fmtDeg(r.angle)}</span>
        </div>
      </div>
    );
  };

  // --- 2. PRECISION DRAFTING PROTRACTOR ---
  const renderProtractor = () => {
    if (!tools.protractor.visible) return null;
    const p = tools.protractor;
    const rad = Math.max(118, p.radius || 152);
    const innerCutR = rad * 0.48;
    const strokeCol = p.locked ? '#1D4ED8' : '#475569';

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

    // Even-odd path for authentic hollow drafting window
    const outerArc = `M 0 ${rad} A ${rad} ${rad} 0 0 1 ${rad * 2} ${rad} Z`;
    const innerArc = `M ${rad - innerCutR} ${rad - 22} A ${innerCutR} ${innerCutR} 0 0 1 ${rad + innerCutR} ${rad - 22} Z`;
    const bodyPath = `${outerArc} ${innerArc}`;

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
        <svg
          width={rad * 2}
          height={rad + 14}
          className="overflow-visible pointer-events-none drop-shadow-[0_6px_16px_rgba(15,23,42,0.18)]"
        >
          <defs>
            <linearGradient id="prot-acrylic" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={p.locked ? '#DBEAFE' : '#F0F9FF'} stopOpacity="0.80" />
              <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.54" />
              <stop offset="100%" stopColor={p.locked ? '#BFDBFE' : '#E2E8F0'} stopOpacity="0.72" />
            </linearGradient>
          </defs>

          {/* Hollow glass body */}
          <path
            d={bodyPath}
            fill="url(#prot-acrylic)"
            fillRule="evenodd"
            stroke={strokeCol}
            strokeWidth={p.locked ? 1.8 : 1.3}
          />

          {/* Subtle inner cutout bevel stroke */}
          <path
            d={innerArc}
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity={0.85}
            strokeWidth={1.1}
          />

          {/* Delicate radial reference guide lines */}
          {[30, 45, 60, 90, 120, 135, 150].map((deg) => {
            const rr = (deg * Math.PI) / 180;
            const r0 = innerCutR + 2;
            const r1 = rad - 34;
            return (
              <line
                key={`g-${deg}`}
                x1={rad + Math.cos(rr) * r0}
                y1={rad - Math.sin(rr) * r0}
                x2={rad + Math.cos(rr) * r1}
                y2={rad - Math.sin(rr) * r1}
                stroke={deg === 90 ? '#2563EB' : '#94A3B8'}
                strokeWidth={deg === 90 ? 1 : 0.65}
                strokeDasharray={deg === 90 ? undefined : '2 3'}
                opacity={deg === 90 ? 0.55 : 0.45}
              />
            );
          })}

          {/* Baseline reference hairlines */}
          <line x1={12} y1={rad} x2={rad - 14} y2={rad} stroke="#0F172A" strokeWidth={0.9} opacity={0.6} />
          <line x1={rad + 14} y1={rad} x2={rad * 2 - 12} y2={rad} stroke="#0F172A" strokeWidth={0.9} opacity={0.6} />

          {/* Dual opposing degree scales (1° fine, 5° med, 10° labeled) */}
          {Array.from({ length: 181 }).map((_, deg) => {
            const rRad = (deg * Math.PI) / 180;
            const isTen = deg % 10 === 0;
            const isFive = deg % 5 === 0;
            const isThirty = deg % 30 === 0;
            const tickLen = isTen ? 13 : isFive ? 9 : 5;
            const x1 = rad + Math.cos(rRad) * rad;
            const y1 = rad - Math.sin(rRad) * rad;
            const x2 = rad + Math.cos(rRad) * (rad - tickLen);
            const y2 = rad - Math.sin(rRad) * (rad - tickLen);

            // Outer number (0 -> 180 CCW from right)
            const ox = rad + Math.cos(rRad) * (rad - 20);
            const oy = rad - Math.sin(rRad) * (rad - 20);
            // Inner opposing number (180 -> 0)
            const ix = rad + Math.cos(rRad) * (rad - 31.5);
            const iy = rad - Math.sin(rRad) * (rad - 31.5);

            return (
              <g key={deg}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={isTen ? '#0F172A' : isFive ? '#334155' : '#64748B'}
                  strokeWidth={isTen ? 1.15 : isFive ? 0.8 : 0.45}
                />
                {isTen && deg % 20 === 0 && (
                  <>
                    <text
                      x={ox}
                      y={oy + 2.5}
                      fontSize={7.8}
                      fontWeight={700}
                      textAnchor="middle"
                      fill="#0F172A"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {deg}
                    </text>
                    <text
                      x={ix}
                      y={iy + 2.5}
                      fontSize={6.8}
                      fontWeight={600}
                      textAnchor="middle"
                      fill="#2563EB"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {180 - deg}
                    </text>
                  </>
                )}
                {isThirty && deg % 20 !== 0 && (
                  <text
                    x={ox}
                    y={oy + 2.5}
                    fontSize={7.2}
                    fontWeight={600}
                    textAnchor="middle"
                    fill="#334155"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {deg}
                  </text>
                )}
              </g>
            );
          })}

          {/* Precision vertex bullseye crosshair */}
          <circle cx={rad} cy={rad} r={9} fill="#FFFFFF" fillOpacity={0.92} stroke="#1D4ED8" strokeWidth={1.4} />
          <line x1={rad - 12} y1={rad} x2={rad + 12} y2={rad} stroke="#DC2626" strokeWidth={1} />
          <line x1={rad} y1={rad - 12} x2={rad} y2={rad + 5} stroke="#DC2626" strokeWidth={1} />
          <circle cx={rad} cy={rad} r={2.2} fill="#DC2626" />
        </svg>

        {/* Sleek floating pill toolbar */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-white/92 backdrop-blur rounded-full px-2 py-0.5 border border-slate-300 shadow-md pointer-events-auto"
        >
          <span className="text-[8.5px] font-mono font-bold text-slate-700 pr-1">
            {fmtDeg(p.angle)}
          </span>
          <button
            type="button"
            onClick={() => onChangeTools({ ...tools, protractor: { ...p, locked: !p.locked } })}
            title={p.locked ? 'Unlock protractor' : 'Lock protractor'}
            className={`p-1 rounded-full ${
              p.locked ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {p.locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
          </button>
          <button
            type="button"
            onClick={() => onChangeTools({ ...tools, protractor: { ...p, visible: false } })}
            title="Close protractor"
            className="p-1 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100"
          >
            <X className="w-2.5 h-2.5" />
          </button>
        </div>

        {/* Rotary knob */}
        <div
          onPointerDown={startRotate}
          title="Drag to rotate protractor (Shift = 15° snap)"
          className="absolute -right-7 -bottom-1 h-6 px-2 rounded-full bg-slate-900 hover:bg-blue-600 text-white border-2 border-white shadow-lg cursor-grab active:cursor-grabbing flex items-center gap-1 text-[9px] font-mono font-bold transition-colors"
        >
          <RotateCw className="w-2.5 h-2.5" />
          <span>{fmtDeg(p.angle)}</span>
        </div>
      </div>
    );
  };

  // --- 3. 45° & 30°-60° ACRYLIC SET SQUARES ---
  const renderSetSquare = (kind: '45' | '3060') => {
    const s = kind === '45' ? tools.setSquare : tools.setSquare3060;
    if (!s.visible) return null;
    const base = Math.max(150, s.size || 210);
    const height = kind === '45' ? base : Math.round(base * Math.sqrt(3) * 0.72);
    const flipped = kind === '3060' ? tools.setSquare3060.flipped : false;

    const outerPts = flipped
      ? `${base},0 ${base},${height} 0,${height}`
      : `0,0 0,${height} ${base},${height}`;

    // Proportional inner cutout triangle for authentic drafting look
    const padX = Math.round(base * 0.16);
    const padBot = Math.round(height * 0.17);
    const padHyp = Math.round(base * 0.24);
    const cutPath = flipped
      ? `M ${base - padX} ${padHyp} L ${base - padX} ${height - padBot} L ${padHyp} ${height - padBot} Z`
      : `M ${padX} ${padHyp} L ${padX} ${height - padBot} L ${base - padHyp} ${height - padBot} Z`;
    const outerPath = flipped
      ? `M ${base} 0 L ${base} ${height} L 0 ${height} Z`
      : `M 0 0 L 0 ${height} L ${base} ${height} Z`;

    const tintStart = kind === '45' ? '#ECFEFF' : '#ECFDF5';
    const tintEnd = kind === '45' ? '#CFFAFE' : '#D1FAE5';
    const accent = kind === '45' ? '#0E7490' : '#047857';
    const strokeCol = s.locked ? '#1D4ED8' : accent;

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

    const mmStep = PX_PER_CM / 10;
    const baseTicks = Math.floor((base - 8) / mmStep);
    const vertTicks = Math.floor((height - 8) / mmStep);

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
        <svg
          width={base}
          height={height}
          className="overflow-visible pointer-events-none drop-shadow-[0_6px_14px_rgba(15,23,42,0.16)]"
        >
          <defs>
            <linearGradient id={`sq-grad-${kind}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={s.locked ? '#DBEAFE' : tintStart} stopOpacity="0.80" />
              <stop offset="100%" stopColor={s.locked ? '#BFDBFE' : tintEnd} stopOpacity="0.64" />
            </linearGradient>
          </defs>

          {/* Outer + hollow inner cutout */}
          <path
            d={`${outerPath} ${cutPath}`}
            fill={`url(#sq-grad-${kind})`}
            fillRule="evenodd"
            stroke={strokeCol}
            strokeWidth={s.locked ? 1.8 : 1.35}
            strokeLinejoin="round"
          />
          {/* Cutout beveled inner outline */}
          <path
            d={cutPath}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={1}
            strokeOpacity={0.9}
          />
          {/* Reference edge highlight */}
          <polygon points={outerPts} fill="none" stroke={strokeCol} strokeWidth={0.4} opacity={0.4} />

          {/* Base millimeter/cm scale */}
          {Array.from({ length: baseTicks + 1 }).map((_, idx) => {
            const x = flipped ? base - 4 - idx * mmStep : 4 + idx * mmStep;
            const isCm = idx % 10 === 0;
            const isHalf = idx % 5 === 0;
            const len = isCm ? 10 : isHalf ? 7 : 4;
            return (
              <g key={`bt-${idx}`}>
                <line
                  x1={x}
                  y1={height}
                  x2={x}
                  y2={height - len}
                  stroke={isCm ? '#0F172A' : '#475569'}
                  strokeWidth={isCm ? 1.15 : 0.6}
                />
                {isCm && idx > 0 && idx < baseTicks - 3 && (
                  <text
                    x={x}
                    y={height - 13}
                    fontSize={7.2}
                    fontWeight={700}
                    textAnchor="middle"
                    fill={accent}
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {idx / 10}
                  </text>
                )}
              </g>
            );
          })}

          {/* Vertical leg millimeter/cm scale */}
          {Array.from({ length: vertTicks + 1 }).map((_, idx) => {
            const y = height - 4 - idx * mmStep;
            const vx = flipped ? base : 0;
            const dir = flipped ? -1 : 1;
            const isCm = idx % 10 === 0;
            const isHalf = idx % 5 === 0;
            const len = isCm ? 10 : isHalf ? 7 : 4;
            return (
              <line
                key={`vt-${idx}`}
                x1={vx}
                y1={y}
                x2={vx + dir * len}
                y2={y}
                stroke={isCm ? '#0F172A' : '#475569'}
                strokeWidth={isCm ? 1.15 : 0.6}
              />
            );
          })}

          {/* Right angle square mark */}
          {flipped ? (
            <polyline
              points={`${base - 14},${height} ${base - 14},${height - 14} ${base},${height - 14}`}
              fill="none"
              stroke={accent}
              strokeWidth={1.1}
            />
          ) : (
            <polyline
              points={`14,${height} 14,${height - 14} 0,${height - 14}`}
              fill="none"
              stroke={accent}
              strokeWidth={1.1}
            />
          )}

          {/* Crisp etched vertex degree labels */}
          <text
            x={flipped ? base - 22 : 22}
            y={height - 18}
            fontSize={8.5}
            fontWeight={700}
            textAnchor="middle"
            fill={accent}
            fontFamily="IBM Plex Mono, monospace"
          >
            90°
          </text>
          <text
            x={flipped ? base - 16 : 16}
            y={46}
            fontSize={8.5}
            fontWeight={700}
            textAnchor="middle"
            fill={accent}
            fontFamily="IBM Plex Mono, monospace"
          >
            {kind === '45' ? '45°' : '30°'}
          </text>
          <text
            x={flipped ? 38 : base - 38}
            y={height - 18}
            fontSize={8.5}
            fontWeight={700}
            textAnchor="middle"
            fill={accent}
            fontFamily="IBM Plex Mono, monospace"
          >
            {kind === '45' ? '45°' : '60°'}
          </text>
        </svg>

        {/* Compact floating frosted pill controls */}
        <div
          style={{ left: flipped ? base * 0.42 : 14, bottom: 26 }}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute flex items-center gap-1 pointer-events-auto bg-white/92 backdrop-blur rounded-full px-1.5 py-0.5 border border-slate-300 shadow-sm"
        >
          {kind === '3060' && (
            <button
              type="button"
              onClick={() =>
                onChangeTools({
                  ...tools,
                  setSquare3060: { ...tools.setSquare3060, flipped: !tools.setSquare3060.flipped },
                })
              }
              title="Flip 30-60-90 Set Square"
              className="p-1 rounded-full bg-slate-100 text-slate-700 hover:bg-emerald-50"
            >
              <FlipHorizontal className="w-2.5 h-2.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              kind === '45'
                ? onChangeTools({ ...tools, setSquare: { ...tools.setSquare, locked: !s.locked } })
                : onChangeTools({
                    ...tools,
                    setSquare3060: { ...tools.setSquare3060, locked: !s.locked },
                  })
            }
            className={`p-1 rounded-full ${
              s.locked ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {s.locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
          </button>
          <button
            type="button"
            onClick={() =>
              kind === '45'
                ? onChangeTools({ ...tools, setSquare: { ...tools.setSquare, visible: false } })
                : onChangeTools({
                    ...tools,
                    setSquare3060: { ...tools.setSquare3060, visible: false },
                  })
            }
            className="p-1 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100"
          >
            <X className="w-2.5 h-2.5" />
          </button>
        </div>

        {/* Sleek rotary knob */}
        <div
          onPointerDown={startRotate}
          title="Drag to rotate set square (Shift = 15° snap)"
          className="absolute -right-7 -bottom-3 h-6 px-2 rounded-full bg-slate-900 hover:bg-blue-600 text-white border-2 border-white shadow-lg cursor-grab active:cursor-grabbing flex items-center gap-1 text-[9px] font-mono font-bold transition-colors"
        >
          <RotateCw className="w-2.5 h-2.5" />
          <span>{fmtDeg(s.angle)}</span>
        </div>
      </div>
    );
  };

  // --- 4. PRECISION MACHINED STEEL & ANODIZED DRAFTING COMPASS ---
  const renderCompass = () => {
    const c = tools.compass;
    if (!c.visible) return null;
    const rad = (c.angleDeg * Math.PI) / 180;
    const tipX = c.pivotX + c.radiusPx * Math.cos(rad);
    const tipY = c.pivotY + c.radiusPx * Math.sin(rad);

    // Hinge apex elevated smoothly above midpoint
    const midX = (c.pivotX + tipX) / 2;
    const midY = (c.pivotY + tipY) / 2;
    const legSpan = Math.hypot(tipX - c.pivotX, tipY - c.pivotY);
    const apexLift = Math.max(76, Math.min(165, 130 - legSpan * 0.14));
    const apexX = midX;
    const apexY = midY - apexLift;

    const unit = (x1: number, y1: number, x2: number, y2: number) => {
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      return { ux: (x2 - x1) / len, uy: (y2 - y1) / len, len };
    };

    const leftLeg = unit(apexX, apexY, c.pivotX, c.pivotY);
    const rightLeg = unit(apexX, apexY, tipX, tipY);

    // Perpendicular vectors for realistic tapered metallic legs
    const taperedLeg = (x1: number, y1: number, x2: number, y2: number, wTop: number, wBot: number) => {
      const u = unit(x1, y1, x2, y2);
      const px = -u.uy;
      const py = u.ux;
      return `${(x1 + px * wTop).toFixed(1)},${(y1 + py * wTop).toFixed(1)} ${(x1 - px * wTop).toFixed(1)},${(y1 - py * wTop).toFixed(1)} ${(x2 - px * wBot).toFixed(1)},${(y2 - py * wBot).toFixed(1)} ${(x2 + px * wBot).toFixed(1)},${(y2 + py * wBot).toFixed(1)}`;
    };

    const needleBaseX = c.pivotX - leftLeg.ux * 22;
    const needleBaseY = c.pivotY - leftLeg.uy * 22;
    const pencilTopX = tipX - rightLeg.ux * 54;
    const pencilTopY = tipY - rightLeg.uy * 54;
    const ferruleTopX = tipX - rightLeg.ux * 26;
    const ferruleTopY = tipY - rightLeg.uy * 26;
    const woodBaseX = tipX - rightLeg.ux * 16;
    const woodBaseY = tipY - rightLeg.uy * 16;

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

    // Subtle radius label position
    const rLabelX = (c.pivotX + tipX) / 2;
    const rLabelY = (c.pivotY + tipY) / 2;

    return (
      <>
        <svg
          width={page.width}
          height={page.height}
          className="absolute inset-0 z-[290] pointer-events-none overflow-visible"
        >
          <defs>
            <linearGradient id="cmp-steel" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#94A3B8" />
              <stop offset="45%" stopColor="#F8FAFC" />
              <stop offset="100%" stopColor="#64748B" />
            </linearGradient>
            <linearGradient id="cmp-anodized" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1E3A8A" />
              <stop offset="50%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>
            <linearGradient id="cmp-brass" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#B45309" />
              <stop offset="50%" stopColor="#FCD34D" />
              <stop offset="100%" stopColor="#92400E" />
            </linearGradient>
          </defs>

          {/* Dashed circle guide & radius dimension line */}
          <circle
            cx={c.pivotX}
            cy={c.pivotY}
            r={c.radiusPx}
            fill="none"
            stroke="#64748B"
            strokeWidth={1.1}
            strokeDasharray="5 4"
            opacity={0.75}
          />
          <line
            x1={c.pivotX}
            y1={c.pivotY}
            x2={tipX}
            y2={tipY}
            stroke="#2563EB"
            strokeWidth={1.15}
            strokeDasharray="3 3"
            opacity={0.65}
          />
          {/* Live radius pill along line */}
          <g transform={`translate(${rLabelX}, ${rLabelY - 10})`}>
            <rect x={-26} y={-8} width={52} height={15} rx={7} fill="#0F172A" fillOpacity={0.82} />
            <text
              x={0}
              y={3}
              fontSize={8.5}
              fontWeight={700}
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="IBM Plex Mono, monospace"
            >
              {(c.radiusPx / PX_PER_CM).toFixed(1)} cm
            </text>
          </g>

          {/* Center-screw cross brace arc bar between the legs */}
          <line
            x1={apexX + (needleBaseX - apexX) * 0.45}
            y1={apexY + (needleBaseY - apexY) * 0.45}
            x2={apexX + (ferruleTopX - apexX) * 0.45}
            y2={apexY + (ferruleTopY - apexY) * 0.45}
            stroke="#475569"
            strokeWidth={4}
            strokeLinecap="round"
          />
          {/* Brass adjustment wheel at center of cross brace */}
          <circle
            cx={apexX + ((needleBaseX + ferruleTopX) / 2 - apexX) * 0.45}
            cy={apexY + ((needleBaseY + ferruleTopY) / 2 - apexY) * 0.45}
            r={5.5}
            fill="url(#cmp-brass)"
            stroke="#78350F"
            strokeWidth={0.9}
          />

          {/* Left tapered steel leg + fine needle point */}
          <polygon
            points={taperedLeg(apexX, apexY, needleBaseX, needleBaseY, 6.2, 4)}
            fill="url(#cmp-steel)"
            stroke="#334155"
            strokeWidth={0.9}
            strokeLinejoin="round"
          />
          <polygon
            points={taperedLeg(needleBaseX, needleBaseY, c.pivotX, c.pivotY, 2.2, 0.4)}
            fill="#1E293B"
            stroke="#0F172A"
            strokeWidth={0.6}
          />

          {/* Right tapered steel leg + anodized pencil holder + sharpened pencil */}
          <polygon
            points={taperedLeg(apexX, apexY, ferruleTopX, ferruleTopY, 6.2, 4.4)}
            fill="url(#cmp-steel)"
            stroke="#334155"
            strokeWidth={0.9}
            strokeLinejoin="round"
          />
          {/* Pencil shaft */}
          <polygon
            points={taperedLeg(pencilTopX, pencilTopY, ferruleTopX, ferruleTopY, 3.6, 3.6)}
            fill="url(#cmp-anodized)"
            stroke="#1E3A8A"
            strokeWidth={0.8}
          />
          {/* Brass clamp ferrule */}
          <polygon
            points={taperedLeg(ferruleTopX, ferruleTopY, woodBaseX, woodBaseY, 4.6, 4.1)}
            fill="url(#cmp-brass)"
            stroke="#78350F"
            strokeWidth={0.8}
          />
          {/* Sharpened wood cone */}
          <polygon
            points={taperedLeg(woodBaseX, woodBaseY, tipX, tipY, 3.6, 0.9)}
            fill="#FDE68A"
            stroke="#92400E"
            strokeWidth={0.7}
          />
          {/* Lead tip matching ink color */}
          <circle cx={tipX} cy={tipY} r={2.2} fill={inkColor} />

          {/* Knurled top handle stem */}
          <rect
            x={apexX - 5}
            y={apexY - 28}
            width={10}
            height={26}
            rx={3}
            fill="url(#cmp-anodized)"
            stroke="#1E3A8A"
            strokeWidth={1}
          />
          {[-23, -19, -15, -11].map((dy) => (
            <line
              key={dy}
              x1={apexX - 4.2}
              y1={apexY + dy}
              x2={apexX + 4.2}
              y2={apexY + dy}
              stroke="#93C5FD"
              strokeWidth={0.75}
              opacity={0.7}
            />
          ))}

          {/* Hinge disc & center screw */}
          <circle cx={apexX} cy={apexY} r={10.5} fill="url(#cmp-steel)" stroke="#1E293B" strokeWidth={1.2} />
          <circle cx={apexX} cy={apexY} r={6} fill="url(#cmp-anodized)" stroke="#FFFFFF" strokeWidth={1} />
          <circle cx={apexX} cy={apexY} r={2.2} fill="#E2E8F0" />

          {/* Live drawn stroke preview */}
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

        {/* Pivot needle grab handle */}
        <div
          style={{ left: c.pivotX - 11, top: c.pivotY - 11 }}
          onPointerDown={startPivotDrag}
          title="Drag Compass Pivot Needle (Hold Alt to suspend snap)"
          className="absolute z-[292] w-[22px] h-[22px] rounded-full bg-white/90 border-2 border-red-600 shadow-md flex items-center justify-center cursor-hc-move pointer-events-auto"
        >
          <div className="w-2 h-2 rounded-full bg-red-600" />
        </div>

        {/* Pencil sweep grab handle */}
        <div
          style={{ left: tipX - 11, top: tipY - 11 }}
          onPointerDown={startTipSweep}
          title="Drag Pencil Tip to sweep arc & adjust radius"
          className={`absolute z-[292] w-[22px] h-[22px] rounded-full border-2 border-white shadow-lg flex items-center justify-center cursor-hc-crosshair pointer-events-auto transition-transform hover:scale-110 ${
            c.penDown ? 'bg-blue-600' : 'bg-slate-600'
          }`}
        >
          <div className="w-2 h-2 rounded-full bg-white" />
        </div>

        {/* Polished floating mini HUD pill above top handle */}
        <div
          style={{ left: Math.max(8, apexX - 108), top: Math.max(8, apexY - 62) }}
          className="absolute z-[293] pointer-events-auto bg-white/94 backdrop-blur border border-slate-300/90 rounded-full px-2.5 py-1 shadow-lg flex items-center gap-1.5 text-[10px]"
        >
          <span className="font-mono font-bold text-slate-800">
            r={(c.radiusPx / PX_PER_CM).toFixed(1)}cm
          </span>
          <span className="text-slate-300">|</span>
          <span className="font-mono text-slate-600">{fmtDeg(c.angleDeg)}</span>
          <button
            type="button"
            onClick={() => onChangeTools({ ...tools, compass: { ...c, penDown: !c.penDown } })}
            className={`px-2 py-0.5 rounded-full font-semibold transition-colors ${
              c.penDown ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {c.penDown ? 'Draw' : 'Lift'}
          </button>
          <button
            type="button"
            onClick={drawFullCircle}
            className="px-2 py-0.5 rounded-full bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
          >
            360°
          </button>
          <button
            type="button"
            onClick={() => onChangeTools({ ...tools, compass: { ...c, locked: !c.locked } })}
            title="Lock Radius"
            className={`p-1 rounded-full ${c.locked ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}
          >
            {c.locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
          </button>
          <button
            type="button"
            onClick={() => onChangeTools({ ...tools, compass: { ...c, visible: false } })}
            title="Close compass"
            className="p-1 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100"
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
