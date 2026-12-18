import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, RotateCcw } from 'lucide-react';
import {
  VECTOR_PRESETS,
  analyzeVector,
  analyzeVectorPair,
  formatVector,
  parseVectorString,
  type Vec3,
} from '../engine/vectorMath';
import { VisualizationFrame } from './VisualizationFrame';

export const VectorLab: React.FC = () => {
  const [vecAStr, setVecAStr] = useState(VECTOR_PRESETS[1].vecA || VECTOR_PRESETS[1].a || '');
  const [vecBStr, setVecBStr] = useState(VECTOR_PRESETS[1].vecB || VECTOR_PRESETS[1].b || '');
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [yawDeg, setYawDeg] = useState(38);
  const [pitchDeg, setPitchDeg] = useState(24);
  const [zoom, setZoom] = useState(1.1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [hidden, setHidden] = useState<Set<string>>(new Set());

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ active: boolean; pan: boolean; lx: number; ly: number }>({
    active: false,
    pan: false,
    lx: 0,
    ly: 0,
  });

  const vecA = useMemo(() => parseVectorString(vecAStr) || { x: 1, y: 1, z: 1 }, [vecAStr]);
  const vecB = useMemo(() => parseVectorString(vecBStr) || { x: 2, y: -1, z: 3 }, [vecBStr]);

  const infoA = useMemo(() => analyzeVector(vecA), [vecA]);
  const infoB = useMemo(() => analyzeVector(vecB), [vecB]);
  const pair = useMemo(() => analyzeVectorPair(vecA, vecB), [vecA, vecB]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const f = e.deltaY < 0 ? 1.1 : 0.9;
      setZoom((z) => Math.max(0.25, Math.min(6, z * f)));
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.fillStyle = '#060A12';
    ctx.fillRect(0, 0, W, H);

    const maxComp = Math.max(
      3,
      Math.abs(vecA.x), Math.abs(vecA.y), Math.abs(vecA.z),
      Math.abs(vecB.x), Math.abs(vecB.y), Math.abs(vecB.z),
      Math.abs(pair.sum.x), Math.abs(pair.sum.y), Math.abs(pair.sum.z)
    );
    const pxPerUnit = ((Math.min(W, H) * 0.34) / maxComp) * zoom;

    const project = (v: Vec3): [number, number] => {
      if (viewMode === '2d') {
        return [W / 2 + panX + v.x * pxPerUnit, H / 2 + panY - v.y * pxPerUnit];
      }
      const yaw = (yawDeg * Math.PI) / 180;
      const pitch = (pitchDeg * Math.PI) / 180;
      const x1 = v.x * Math.cos(yaw) - v.y * Math.sin(yaw);
      const y1 = v.x * Math.sin(yaw) + v.y * Math.cos(yaw);
      const screenX = x1;
      const screenY = v.z * Math.cos(pitch) - y1 * Math.sin(pitch);
      return [W / 2 + panX + screenX * pxPerUnit, H / 2 + panY - screenY * pxPerUnit];
    };

    const origin = project({ x: 0, y: 0, z: 0 });

    if (!hidden.has('Grid & Axes')) {
      const lim = Math.ceil(maxComp);
      ctx.strokeStyle = 'rgba(51,65,85,0.28)';
      ctx.lineWidth = 1;
      for (let i = -lim; i <= lim; i++) {
        const p1 = project({ x: i, y: -lim, z: 0 });
        const p2 = project({ x: i, y: lim, z: 0 });
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.stroke();

        const p3 = project({ x: -lim, y: i, z: 0 });
        const p4 = project({ x: lim, y: i, z: 0 });
        ctx.beginPath();
        ctx.moveTo(p3[0], p3[1]);
        ctx.lineTo(p4[0], p4[1]);
        ctx.stroke();
      }

      const axes: Array<{ v: Vec3; label: string; color: string }> = [
        { v: { x: lim, y: 0, z: 0 }, label: '+X î', color: '#f43f5e' },
        { v: { x: 0, y: lim, z: 0 }, label: '+Y ĵ', color: '#34d399' },
        ...(viewMode === '3d' ? [{ v: { x: 0, y: 0, z: lim }, label: '+Z k̂', color: '#60a5fa' }] : []),
      ];
      axes.forEach((ax) => {
        const end = project(ax.v);
        ctx.strokeStyle = ax.color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(origin[0], origin[1]);
        ctx.lineTo(end[0], end[1]);
        ctx.stroke();
        ctx.fillStyle = ax.color;
        ctx.font = '11px monospace';
        ctx.fillText(ax.label, end[0] + 4, end[1] - 4);
      });
    }

    const drawArrow = (v: Vec3, color: string, label: string, dashed = false) => {
      const end = project(v);
      const ang = Math.atan2(end[1] - origin[1], end[0] - origin[0]);
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = dashed ? 2 : 2.8;
      if (dashed) ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(origin[0], origin[1]);
      ctx.lineTo(end[0], end[1]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Arrowhead
      ctx.beginPath();
      ctx.moveTo(end[0], end[1]);
      ctx.lineTo(end[0] - 10 * Math.cos(ang - 0.35), end[1] - 10 * Math.sin(ang - 0.35));
      ctx.lineTo(end[0] - 10 * Math.cos(ang + 0.35), end[1] - 10 * Math.sin(ang + 0.35));
      ctx.closePath();
      ctx.fill();

      if (viewMode === '3d' && !hidden.has('Projections')) {
        const xyProj = project({ x: v.x, y: v.y, z: 0 });
        ctx.strokeStyle = 'rgba(148,163,184,0.35)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(end[0], end[1]);
        ctx.lineTo(xyProj[0], xyProj[1]);
        ctx.lineTo(origin[0], origin[1]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.font = 'bold 12px monospace';
      ctx.fillStyle = color;
      ctx.fillText(label, end[0] + 6, end[1] - 6);
    };

    if (!hidden.has('Vector A')) drawArrow(vecA, '#22d3ee', `A (${formatVector(vecA)})`);
    if (!hidden.has('Vector B')) drawArrow(vecB, '#fbbf24', `B (${formatVector(vecB)})`);
    if (!hidden.has('Sum A+B')) drawArrow(pair.sum, '#34d399', 'A + B', true);
    if (viewMode === '3d' && !hidden.has('Cross A×B')) {
      drawArrow(pair.cross, '#a78bfa', 'A × B');
    }

    // Slerp angle arc between A and B
    if (!hidden.has('Angles') && infoA.magnitude > 1e-6 && infoB.magnitude > 1e-6) {
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.75)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      const ua = { x: vecA.x / infoA.magnitude, y: vecA.y / infoA.magnitude, z: vecA.z / infoA.magnitude };
      const ub = { x: vecB.x / infoB.magnitude, y: vecB.y / infoB.magnitude, z: vecB.z / infoB.magnitude };
      const radScale = Math.min(infoA.magnitude, infoB.magnitude) * 0.45;
      for (let t = 0; t <= 1.001; t += 0.05) {
        const vx = (1 - t) * ua.x + t * ub.x;
        const vy = (1 - t) * ua.y + t * ub.y;
        const vz = (1 - t) * ua.z + t * ub.z;
        const n = Math.hypot(vx, vy, vz) || 1;
        const pt = project({ x: (vx / n) * radScale, y: (vy / n) * radScale, z: (vz / n) * radScale });
        if (t === 0) ctx.moveTo(pt[0], pt[1]);
        else ctx.lineTo(pt[0], pt[1]);
      }
      ctx.stroke();
    }
  }, [vecA, vecB, pair, infoA, infoB, viewMode, yawDeg, pitchDeg, zoom, panX, panY, hidden]);

  const toggleItem = (k: string) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  };

  return (
    <div className="space-y-4">
      {/* Vector Input Bar */}
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {VECTOR_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setVecAStr(p.vecA || p.a || '');
                  setVecBStr(p.vecB || p.b || '');
                  setViewMode(p.mode);
                }}
                className="px-2.5 py-1 rounded border border-slate-800 bg-[#090D16] text-slate-300 hover:border-cyan-500/40"
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`px-2.5 py-1 rounded border font-semibold ${
                viewMode === '3d' ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200' : 'border-slate-800 text-slate-400'
              }`}
            >
              3D Orbit
            </button>
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className={`px-2.5 py-1 rounded border font-semibold ${
                viewMode === '2d' ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200' : 'border-slate-800 text-slate-400'
              }`}
            >
              2D XY-Plane
            </button>
            <button
              type="button"
              onClick={() => {
                setYawDeg(38);
                setPitchDeg(24);
                setZoom(1.1);
                setPanX(0);
                setPanY(0);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-700 bg-[#090D16] text-slate-300"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="text-[11px] font-semibold text-cyan-300">Vector A (e.g. 2i + 3j - k or (2,3,-1))</span>
            <input
              type="text"
              value={vecAStr}
              onChange={(e) => setVecAStr(e.target.value)}
              className="mt-1 w-full rounded border border-slate-700 bg-[#090D16] px-3 py-1.5 font-mono text-slate-100"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-semibold text-amber-300">Vector B</span>
            <input
              type="text"
              value={vecBStr}
              onChange={(e) => setVecBStr(e.target.value)}
              className="mt-1 w-full rounded border border-slate-700 bg-[#090D16] px-3 py-1.5 font-mono text-slate-100"
            />
          </label>
        </div>
      </div>

      {/* Main Split: 7 Cols Canvas / 5 Cols Telemetry */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7">
          <VisualizationFrame
            title="2D / 3D Vector Geometry Stage"
            subtitle={viewMode === '3d' ? 'Drag to orbit · Shift+Drag to pan · Wheel to zoom' : '2D XY Cartesian Plane'}
            exportName="vector-lab"
            toolbar={
              <div className="flex flex-wrap gap-1 text-[11px]">
                {['Vector A', 'Vector B', 'Sum A+B', 'Cross A×B', 'Angles', 'Projections', 'Grid & Axes'].map((k) => {
                  const off = hidden.has(k);
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => toggleItem(k)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border ${
                        off ? 'border-slate-800 text-slate-500 line-through' : 'border-slate-700 text-slate-300'
                      }`}
                    >
                      {off ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      {k}
                    </button>
                  );
                })}
              </div>
            }
          >
            <canvas
              ref={canvasRef}
              width={640}
              height={420}
              onPointerDown={(e) => {
                dragRef.current = {
                  active: true,
                  pan: e.shiftKey || e.button === 2,
                  lx: e.clientX,
                  ly: e.clientY,
                };
              }}
              onPointerMove={(e) => {
                if (!dragRef.current.active) return;
                const dx = e.clientX - dragRef.current.lx;
                const dy = e.clientY - dragRef.current.ly;
                dragRef.current.lx = e.clientX;
                dragRef.current.ly = e.clientY;
                if (dragRef.current.pan || viewMode === '2d') {
                  setPanX((x) => x + dx);
                  setPanY((y) => y + dy);
                } else {
                  setYawDeg((y) => y + dx * 0.5);
                  setPitchDeg((p) => Math.max(-85, Math.min(85, p + dy * 0.5)));
                }
              }}
              onPointerUp={() => {
                dragRef.current.active = false;
              }}
              onContextMenu={(e) => e.preventDefault()}
              className="w-full h-auto cursor-grab active:cursor-grabbing block"
            />
          </VisualizationFrame>
        </div>

        {/* Telemetry */}
        <div className="lg:col-span-5 space-y-3 text-xs">
          {[
            { name: 'Vector A', color: 'text-cyan-300', info: infoA, v: vecA },
            { name: 'Vector B', color: 'text-amber-300', info: infoB, v: vecB },
          ].map((card) => (
            <div key={card.name} className="rounded-lg border border-slate-800 bg-[#111827] p-3 space-y-1.5">
              <div className={`font-bold ${card.color}`}>
                {card.name} = {formatVector(card.v)}
              </div>
              <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                <div className="bg-[#090D16] px-2 py-1 rounded border border-slate-800">
                  |M| = {card.info.magnitude.toFixed(4)}
                </div>
                <div className="bg-[#090D16] px-2 py-1 rounded border border-slate-800 truncate">
                  û = {formatVector(card.info.unitVector || card.info.unit || { x: 0, y: 0, z: 0 })}
                </div>
              </div>
              <div className="text-[11px] text-slate-400">
                Direction cosines: α={card.info.alphaDeg.toFixed(1)}°, β={card.info.betaDeg.toFixed(1)}°, γ={card.info.gammaDeg.toFixed(1)}°
              </div>
              <div className="text-[11px] text-slate-500">{card.info.compassLabel}</div>
            </div>
          ))}

          <div className="rounded-lg border border-slate-800 bg-[#111827] p-3 space-y-1.5">
            <div className="font-bold text-emerald-300">Pair Operations</div>
            <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
              <div className="bg-[#090D16] px-2 py-1 rounded border border-slate-800">
                A · B = {pair.dot.toFixed(3)}
              </div>
              <div className="bg-[#090D16] px-2 py-1 rounded border border-slate-800">
                ∠AB = {pair.angleBetweenDeg.toFixed(2)}°
              </div>
              <div className="bg-[#090D16] px-2 py-1 rounded border border-slate-800">
                |A × B| = {pair.crossMagnitude.toFixed(3)}
              </div>
              <div className="bg-[#090D16] px-2 py-1 rounded border border-slate-800">
                Proj_B(A) = {pair.scalarProjAonB.toFixed(3)}
              </div>
            </div>
            <div className="font-mono text-[11px] space-y-1 pt-1">
              <div className="text-emerald-300">A + B = {formatVector(pair.sum)}</div>
              <div className="text-rose-300">A − B = {formatVector(pair.diff)}</div>
              <div className="text-purple-300">A × B = {formatVector(pair.cross)}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
