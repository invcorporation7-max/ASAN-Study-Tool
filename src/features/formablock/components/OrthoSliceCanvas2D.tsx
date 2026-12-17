import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  MousePointer2,
  PenTool,
  RotateCcw,
  Route,
  Shapes,
  Sparkles,
} from 'lucide-react';
import {
  ObjectOverride,
  SceneObjectSpec,
  SHAPE_LABELS,
  ShapeKind,
  SlicePlaneState,
  Vec2Tuple,
  Vec3Tuple,
} from '../types/studio';
import { evaluateObjectAtTime } from '../engine/blockInterpreter';
import { resolveEffectiveTracks } from '../engine/motionEasing';
import {
  computeObjectSlice2D,
  eulerDegToQuatTuple,
  getPlaneBasis,
  planeUVToWorld,
  worldToPlaneUV,
} from '../engine/sliceMath';

type ToolMode2D =
  | 'select'
  | 'orbit_view'
  | 'draw_path'
  | 'draw_motion_path'
  | 'ink_3d'
  | 'stamp_shape';

export interface OrthoSliceCanvas2DProps {
  objects: SceneObjectSpec[];
  overrides: Record<string, ObjectOverride>;
  slicePlane: SlicePlaneState;
  selectedId: string | null;
  onSelectObject: (id: string | null) => void;
  simTimeRef: React.MutableRefObject<number>;
  editingObjectId: string | null;
  onCommitDrawnPath: (points: Vec2Tuple[], closed: boolean, depth: number, name: string) => void;
  onCommitShapeStamp: (shape: ShapeKind, uv: Vec2Tuple) => void;
  onCommitImprint: (targetId: string, points: Vec2Tuple[], depth: number, label: string) => void;
  onCommitMotionPath?: (targetId: string, waypoints: Vec3Tuple[]) => void;
  onChangeSlicePlane?: (next: SlicePlaneState) => void;
  pathEditMode?: boolean;
}

const IMPRINT_PRESETS: { id: string; label: string; points: Vec2Tuple[]; depth: number }[] = [
  { id: 'slot', label: 'Rectangular Keyway', points: [[-0.4, -0.18], [0.4, -0.18], [0.4, 0.18], [-0.4, 0.18]], depth: 0.45 },
  { id: 'fin', label: 'Aero Fin Tab', points: [[-0.45, -0.1], [0.25, -0.1], [0.45, 0.45], [-0.2, 0.45]], depth: 0.2 },
  { id: 'gear', label: 'Cam Lobe', points: [[-0.3, -0.3], [0.35, -0.2], [0.4, 0.3], [-0.25, 0.35]], depth: 0.35 },
];

export const OrthoSliceCanvas2D: React.FC<OrthoSliceCanvas2DProps> = ({
  objects,
  overrides,
  slicePlane,
  selectedId,
  onSelectObject,
  simTimeRef,
  onCommitDrawnPath,
  onCommitShapeStamp,
  onCommitImprint,
  onCommitMotionPath,
  onChangeSlicePlane,
  pathEditMode = false,
}) => {
  const [tool, setTool] = useState<ToolMode2D>(pathEditMode ? 'draw_motion_path' : 'select');
  const [viewMode, setViewMode] = useState<'ortho' | 'persp'>('ortho');
  const [viewScope, setViewScope] = useState<'slab' | 'full'>('full');
  const [fovDeg, setFovDeg] = useState(42);
  const [tiltYaw, setTiltYaw] = useState(0);
  const [tiltPitch, setTiltPitch] = useState(0);
  const [zoomPx, setZoomPx] = useState(28);
  const [drawnPts, setDrawnPts] = useState<Vec2Tuple[]>([]);
  const [motionPts, setMotionPts] = useState<Vec3Tuple[]>([]);
  const [stampKind, setStampKind] = useState<ShapeKind>('prism');
  const [extrudeDepth, setExtrudeDepth] = useState(1.2);
  const [liveTime, setLiveTime] = useState(0);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragOrbitRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);
  const dragNodeRef = useRef<{ idx: number; startY: number; startPos: Vec3Tuple } | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setLiveTime(simTimeRef.current), 140);
    return () => window.clearInterval(id);
  }, [simTimeRef]);

  const selectedObj = useMemo(() => objects.find((o) => o.id === selectedId) || null, [objects, selectedId]);
  const basis = useMemo(() => getPlaneBasis(slicePlane), [slicePlane]);

  const projectWorldToScreen = (w: Vec3Tuple, width: number, height: number): { x: number; y: number; depth: number } => {
    const uv = worldToPlaneUV(w, basis);
    const yawRad = (tiltYaw * Math.PI) / 180;
    const pitchRad = (tiltPitch * Math.PI) / 180;
    const x1 = uv.u * Math.cos(yawRad) - uv.dist * Math.sin(yawRad);
    const z1 = uv.u * Math.sin(yawRad) + uv.dist * Math.cos(yawRad);
    const y2 = uv.v * Math.cos(pitchRad) - z1 * Math.sin(pitchRad);
    const z2 = uv.v * Math.sin(pitchRad) + z1 * Math.cos(pitchRad);

    const perspFactor =
      viewMode === 'persp'
        ? Math.max(0.35, 1 / Math.max(0.25, 1 + z2 * Math.tan((fovDeg * Math.PI) / 360) * 0.14))
        : 1;
    return {
      x: width / 2 + x1 * zoomPx * perspFactor,
      y: height / 2 - y2 * zoomPx * perspFactor,
      depth: z2,
    };
  };

  const screenToPlaneUV = (clientX: number, clientY: number): Vec2Tuple => {
    const svg = svgRef.current;
    if (!svg) return [0, 0];
    const r = svg.getBoundingClientRect();
    const sx = clientX - r.left - r.width / 2;
    const sy = -(clientY - r.top - r.height / 2);
    return [Number((sx / zoomPx).toFixed(2)), Number((sy / zoomPx).toFixed(2))];
  };

  const slices = useMemo(() => {
    return objects
      .filter((o) => (overrides[o.id]?.visible ?? o.visible) !== false)
      .map((o) => {
        const ev = evaluateObjectAtTime(o, overrides[o.id], liveTime);
        return {
          obj: o,
          evalState: ev,
          slice: computeObjectSlice2D(ev, basis),
        };
      });
  }, [objects, overrides, basis, liveTime]);

  const activeWaypoints = useMemo<Vec3Tuple[]>(() => {
    if (motionPts.length > 0) return motionPts;
    if (!selectedObj) return [];
    return resolveEffectiveTracks(selectedObj, overrides[selectedObj.id]).find((t) => t.kind === 'waypoint_path')?.waypoints || [];
  }, [motionPts, selectedObj, overrides]);

  const setPresetOrientation = (rot: Vec3Tuple) => {
    setTiltYaw(0);
    setTiltPitch(0);
    const q = eulerDegToQuatTuple(rot);
    onChangeSlicePlane?.({
      ...slicePlane,
      rotation: rot,
      quaternion: q,
      lineBaseQuaternion: q,
    });
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button === 2 || tool === 'orbit_view') {
      dragOrbitRef.current = { x: e.clientX, y: e.clientY, yaw: tiltYaw, pitch: tiltPitch };
      return;
    }
    const uv = screenToPlaneUV(e.clientX, e.clientY);
    if (tool === 'draw_path' || tool === 'ink_3d') {
      setDrawnPts((prev) => [...prev, uv]);
    } else if (tool === 'draw_motion_path') {
      const worldPt = planeUVToWorld(uv[0], uv[1], basis);
      const next = [...activeWaypoints, [Number(worldPt[0].toFixed(2)), Number(worldPt[1].toFixed(2)), Number(worldPt[2].toFixed(2))] as Vec3Tuple];
      setMotionPts(next);
      if (selectedObj && onCommitMotionPath) onCommitMotionPath(selectedObj.id, next);
    } else if (tool === 'stamp_shape') {
      onCommitShapeStamp(stampKind, uv);
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragOrbitRef.current) {
      const dx = e.clientX - dragOrbitRef.current.x;
      const dy = e.clientY - dragOrbitRef.current.y;
      setTiltYaw(Math.round(dragOrbitRef.current.yaw + dx * 0.35));
      setTiltPitch(Math.max(-80, Math.min(80, Math.round(dragOrbitRef.current.pitch + dy * 0.35))));
      return;
    }
    if (dragNodeRef.current && selectedObj && onCommitMotionPath) {
      const idx = dragNodeRef.current.idx;
      const next = [...activeWaypoints];
      if (e.shiftKey) {
        const dy = (dragNodeRef.current.startY - e.clientY) / zoomPx;
        next[idx] = [
          dragNodeRef.current.startPos[0],
          Number((dragNodeRef.current.startPos[1] + dy).toFixed(2)),
          dragNodeRef.current.startPos[2],
        ];
      } else {
        const uv = screenToPlaneUV(e.clientX, e.clientY);
        const w = planeUVToWorld(uv[0], uv[1], basis);
        next[idx] = [Number(w[0].toFixed(2)), Number(w[1].toFixed(2)), Number(w[2].toFixed(2))];
      }
      setMotionPts(next);
      onCommitMotionPath(selectedObj.id, next);
    }
  };

  const handleSvgPointerUp = () => {
    dragOrbitRef.current = null;
    dragNodeRef.current = null;
  };

  const finishDrawing = () => {
    if (drawnPts.length < 3) return;
    if (tool === 'draw_path') {
      onCommitDrawnPath(drawnPts, true, extrudeDepth, `Extrude ${drawnPts.length}pt`);
    } else if (tool === 'ink_3d' && selectedObj) {
      onCommitImprint(selectedObj.id, drawnPts, extrudeDepth, `Sketch ${drawnPts.length}pt`);
    }
    setDrawnPts([]);
  };

  return (
    <div className="flex flex-col h-full bg-[#070d18] text-slate-100 select-none">
      <div className="flex flex-wrap items-center justify-between gap-1.5 px-3 py-2 border-b border-slate-800 bg-slate-950/80">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'select', label: 'Select', icon: MousePointer2 },
            { id: 'orbit_view', label: 'Tilt Orbit', icon: Compass },
            { id: 'draw_motion_path', label: 'Draw Path', icon: Route },
            { id: 'draw_path', label: 'Extrude 2D', icon: PenTool },
            { id: 'ink_3d', label: 'Imprint', icon: Sparkles },
            { id: 'stamp_shape', label: 'Stamp', icon: Shapes },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTool(item.id as ToolMode2D)}
                className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 border ${
                  tool === item.id
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3 h-3" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1 text-[10px]">
          <button type="button" onClick={() => setPresetOrientation([0, 0, 0])} className="px-2 py-1 rounded bg-slate-900 border border-slate-700 hover:border-cyan-400">
            Front XY
          </button>
          <button type="button" onClick={() => setPresetOrientation([-90, 0, 0])} className="px-2 py-1 rounded bg-slate-900 border border-slate-700 hover:border-cyan-400">
            Top XZ
          </button>
          <button type="button" onClick={() => setPresetOrientation([0, 90, 0])} className="px-2 py-1 rounded bg-slate-900 border border-slate-700 hover:border-cyan-400">
            Side YZ
          </button>
          <button type="button" onClick={() => { setTiltYaw(32); setTiltPitch(22); }} className="px-2 py-1 rounded bg-slate-900 border border-slate-700 hover:border-cyan-400">
            Iso 3/4
          </button>
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'ortho' ? 'persp' : 'ortho'))}
            className={`px-2 py-1 rounded border font-semibold ${
              viewMode === 'persp' ? 'bg-violet-500/20 border-violet-400 text-violet-200' : 'bg-slate-900 border-slate-700'
            }`}
          >
            {viewMode === 'persp' ? `Persp ${fovDeg}°` : 'Ortho'}
          </button>
          <button type="button" onClick={() => setViewScope((s) => (s === 'slab' ? 'full' : 'slab'))} className="px-2 py-1 rounded bg-slate-900 border border-slate-700">
            {viewScope === 'slab' ? 'Slab' : 'Full'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 border-b border-slate-800/80 bg-slate-900/60 text-[11px]">
        <span className="text-slate-400">Zoom:</span>
        <input type="range" min={14} max={56} value={zoomPx} onChange={(e) => setZoomPx(Number(e.target.value))} className="w-20 accent-cyan-400" />
        <span className="text-slate-400">Tilt: {tiltYaw}°/{tiltPitch}°</span>
        {viewMode === 'persp' && (
          <>
            <span className="text-slate-400">FOV:</span>
            <input type="range" min={25} max={75} value={fovDeg} onChange={(e) => setFovDeg(Number(e.target.value))} className="w-16 accent-violet-400" />
          </>
        )}
        {tool === 'stamp_shape' && (
          <select value={stampKind} onChange={(e) => setStampKind(e.target.value as ShapeKind)} className="bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-[11px]">
            {(Object.keys(SHAPE_LABELS) as ShapeKind[]).map((k) => (
              <option key={k} value={k}>{SHAPE_LABELS[k]}</option>
            ))}
          </select>
        )}
        {(tool === 'draw_path' || tool === 'ink_3d') && (
          <>
            <span className="text-slate-400">Depth:</span>
            <input type="number" step={0.1} min={0.1} max={6} value={extrudeDepth} onChange={(e) => setExtrudeDepth(Number(e.target.value) || 1)} className="w-14 bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-[11px]" />
            <button type="button" onClick={finishDrawing} disabled={drawnPts.length < 3} className="px-2 py-0.5 rounded bg-emerald-600 disabled:opacity-40 text-white font-semibold">
              Commit ({drawnPts.length})
            </button>
            {selectedObj && IMPRINT_PRESETS.map((ip) => (
              <button key={ip.id} type="button" onClick={() => onCommitImprint(selectedObj.id, ip.points, ip.depth, ip.label)} className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px]">
                +{ip.label}
              </button>
            ))}
          </>
        )}
        <button type="button" onClick={() => { setTiltYaw(0); setTiltPitch(0); setDrawnPts([]); }} className="ml-auto px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 flex items-center gap-1 text-[10px]">
          <RotateCcw className="w-3 h-3" /> Reset
        </button>
      </div>

      <div className="flex-1 min-h-0 relative overflow-hidden">
        <svg
          ref={svgRef}
          viewBox="0 0 640 420"
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={handleSvgPointerDown}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          className="w-full h-full cursor-crosshair"
        >
          <defs>
            <pattern id="fb-grid-2d" width={zoomPx} height={zoomPx} patternUnits="userSpaceOnUse">
              <path d={`M ${zoomPx} 0 L 0 0 0 ${zoomPx}`} fill="none" stroke="rgba(56,189,248,0.12)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="640" height="420" fill="url(#fb-grid-2d)" />
          <line x1="0" y1="210" x2="640" y2="210" stroke="rgba(239,68,68,0.35)" strokeWidth="1" />
          <line x1="320" y1="0" x2="320" y2="420" stroke="rgba(34,197,94,0.35)" strokeWidth="1" />

          {slices.map(({ obj, evalState, slice }) => {
            const c = projectWorldToScreen(evalState.position, 640, 420);
            const isSel = obj.id === selectedId;
            if (viewScope === 'slab' && !slice.intersects && Math.abs(slice.signedDist) > 2.0) return null;
            const poly = slice.polygonsUV[0] || slice.projectedOutlineUV || [];
            return (
              <g key={obj.id} onClick={() => onSelectObject(obj.id)} className="cursor-pointer">
                {poly.length >= 3 ? (
                  <polygon
                    points={poly
                      .map((p) => {
                        const w = planeUVToWorld(p[0], p[1], basis);
                        const sc = projectWorldToScreen(w, 640, 420);
                        return `${sc.x.toFixed(1)},${sc.y.toFixed(1)}`;
                      })
                      .join(' ')}
                    fill={slice.color}
                    fillOpacity={isSel ? 0.36 : 0.2}
                    stroke={isSel ? '#38bdf8' : slice.color}
                    strokeWidth={isSel ? 2.2 : 1.3}
                  />
                ) : (
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={Math.max(8, obj.dimensions[0] * zoomPx * 0.45)}
                    fill={slice.color}
                    fillOpacity={isSel ? 0.35 : 0.16}
                    stroke={isSel ? '#38bdf8' : slice.color}
                    strokeWidth={isSel ? 2 : 1.2}
                    strokeDasharray="4 2"
                  />
                )}
                <text x={c.x + 10} y={c.y - 8} fill="#cbd5e1" fontSize="10" fontFamily="monospace">
                  {obj.name}
                </text>
              </g>
            );
          })}

          {activeWaypoints.length > 0 && (
            <g>
              <polyline
                fill="none"
                stroke="#f472b6"
                strokeWidth="2.2"
                strokeDasharray="5 3"
                points={activeWaypoints
                  .map((wp) => {
                    const p = projectWorldToScreen(wp, 640, 420);
                    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                  })
                  .join(' ')}
              />
              {activeWaypoints.map((wp, idx) => {
                const p = projectWorldToScreen(wp, 640, 420);
                return (
                  <g key={`wp-${idx}`}>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={6}
                      fill={idx === 0 ? '#34d399' : '#f472b6'}
                      stroke="#0f172a"
                      strokeWidth="1.5"
                      className="cursor-grab"
                      onPointerDown={(ev) => {
                        ev.stopPropagation();
                        dragNodeRef.current = { idx, startY: ev.clientY, startPos: [...wp] as Vec3Tuple };
                      }}
                    />
                    <text x={p.x + 8} y={p.y + 3} fill="#fbcfe8" fontSize="9.5" fontFamily="monospace">
                      W{idx} ({wp[0]},{wp[1]},{wp[2]})
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {drawnPts.length > 0 && (
            <polyline
              fill="rgba(56,189,248,0.18)"
              stroke="#38bdf8"
              strokeWidth="2"
              points={drawnPts
                .map((p) => `${(320 + p[0] * zoomPx).toFixed(1)},${(210 - p[1] * zoomPx).toFixed(1)}`)
                .join(' ')}
            />
          )}
        </svg>

        <div className="pointer-events-none absolute bottom-2 left-3 right-3 flex items-center justify-between text-[10px] font-mono text-slate-400">
          <span>
            Plane Normal [{basis.n.x.toFixed(2)}, {basis.n.y.toFixed(2)}, {basis.n.z.toFixed(2)}]
          </span>
          <span>
            {selectedObj ? `Selected: ${selectedObj.name} (${activeWaypoints.length} waypoints)` : 'Click canvas or select an object'}
          </span>
        </div>
      </div>
    </div>
  );
};
