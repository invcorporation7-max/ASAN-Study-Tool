import React, { useMemo, useState } from 'react';
import { Activity, Camera, Compass, Layers, Plus, Trash2 } from 'lucide-react';
import {
  evaluateCoordsInFrame,
  evaluateObjectAtTime,
  evaluateReferenceFrameAtTime,
} from '../../engine/blockInterpreter';
import {
  EvaluatedObjectSpec,
  ObjectOverride,
  ReferenceFrameKind,
  ReferenceFrameSpec,
  SceneObjectSpec,
} from '../../types/studio';

interface KinematicsGraphPanelProps {
  objects: SceneObjectSpec[];
  overrides: Record<string, ObjectOverride>;
  blockFrames: ReferenceFrameSpec[];
  customFrames: ReferenceFrameSpec[];
  onChangeCustomFrames: (next: ReferenceFrameSpec[]) => void;
  simTime: number;
  selectedFrameId?: string;
  onSelectFrameId?: (frameId: string) => void;
  onSyncSliceToFrame?: (frame: ReferenceFrameSpec, simTime: number) => void;
}

type PlotMetric = 'all_xyz' | 'dx' | 'dy' | 'dz' | 'mag' | 'vx' | 'ax';

interface CapturedSample {
  id: string;
  t: number;
  objName: string;
  frameName: string;
  x: number;
  y: number;
  z: number;
}

const METRIC_LABELS: Record<PlotMetric, { label: string; unit: string; color: string }> = {
  all_xyz: { label: 'X, Y, Z vs t', unit: 'm', color: '#38bdf8' },
  dx: { label: 'x(t)', unit: 'm', color: '#f43f5e' },
  dy: { label: 'y(t)', unit: 'm', color: '#10b981' },
  dz: { label: 'z(t)', unit: 'm', color: '#38bdf8' },
  mag: { label: '|Δr| Dist', unit: 'm', color: '#f59e0b' },
  vx: { label: 'vx = dx/dt', unit: 'm/s', color: '#a78bfa' },
  ax: { label: 'ax = d²x/dt²', unit: 'm/s²', color: '#fb7185' },
};

const FRAME_KIND_LABELS: Record<ReferenceFrameKind, string> = {
  inertial: 'Inertial',
  translational: 'Translational',
  non_inertial: 'Non-Inertial (Gravity)',
  rotational: 'Rotational',
  curvilinear: 'Curvilinear (Frenet)',
};

export const KinematicsGraphPanel: React.FC<KinematicsGraphPanelProps> = ({
  objects,
  overrides,
  blockFrames,
  customFrames,
  onChangeCustomFrames,
  simTime,
  selectedFrameId: controlledFrameId,
  onSelectFrameId,
  onSyncSliceToFrame,
}) => {
  const allFrames = useMemo(() => [...blockFrames, ...customFrames], [blockFrames, customFrames]);
  const [localFrameId, setLocalFrameId] = useState<string>('world');
  const selectedFrameId = controlledFrameId ?? localFrameId;
  const setSelectedFrameId = (fid: string) => {
    setLocalFrameId(fid);
    onSelectFrameId?.(fid);
  };

  const [selectedObjectId, setSelectedObjectId] = useState<string>('');
  const [metric, setMetric] = useState<PlotMetric>('all_xyz');
  const [timeWindow, setTimeWindow] = useState<number>(6);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [capturedSamples, setCapturedSamples] = useState<CapturedSample[]>([]);

  const activeObj = useMemo(() => {
    if (selectedObjectId) {
      const found = objects.find((o) => o.id === selectedObjectId);
      if (found) return found;
    }
    const cube = objects.find((o) => o.shapeKind === 'cube' || o.name.toLowerCase().includes('cube'));
    return cube || objects[0] || null;
  }, [objects, selectedObjectId]);

  const activeFrame: ReferenceFrameSpec | null = useMemo(() => {
    if (selectedFrameId === 'world') return null;
    return allFrames.find((f) => f.id === selectedFrameId) || null;
  }, [allFrames, selectedFrameId]);

  const handleAddCustomFrame = (kind: ReferenceFrameKind = 'translational') => {
    const newFrame: ReferenceFrameSpec = {
      id: `cframe_${Date.now().toString(36)}`,
      name: `${FRAME_KIND_LABELS[kind].split(' ')[0]} S${customFrames.length + 1}`,
      frameKind: kind,
      origin: [0, 0, 0],
      direction: [1, 0, 0],
      velocity: kind === 'translational' ? [0.6, 0, 0] : [0, 0, 0],
      acceleration: kind === 'non_inertial' ? [0, 9.81, 0] : [0, 0, 0],
      rotAxis: 'y',
      angularSpeedDeg: kind === 'rotational' ? 35 : 0,
      oscAxis: 'x',
      oscAmplitude: 0,
      oscFrequency: 1,
      oscPhase: 0,
      curveRadius: 3.0,
      curveSpeed: 0.85,
      curvePlane: 'xz',
      curvePitch: 0.2,
      syncToSlice2D: false,
      cyclePeriod: 0,
    };
    onChangeCustomFrames([...customFrames, newFrame]);
    setSelectedFrameId(newFrame.id);
  };

  const handleUpdateCustomFrame = (id: string, patch: Partial<ReferenceFrameSpec>) => {
    onChangeCustomFrames(customFrames.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  };

  const handleDeleteCustomFrame = (id: string) => {
    onChangeCustomFrames(customFrames.filter((f) => f.id !== id));
    if (selectedFrameId === id) setSelectedFrameId('world');
  };

  const samples = useMemo(() => {
    const count = 96;
    const dt = timeWindow / count;
    const t0Pos = activeObj
      ? evaluateCoordsInFrame(
          evaluateObjectAtTime(activeObj, overrides[activeObj.id], 0).position,
          activeFrame,
          0
        )
      : ([0, 0, 0] as [number, number, number]);

    const pts: {
      t: number;
      x: number;
      y: number;
      z: number;
      dx: number;
      dy: number;
      dz: number;
      mag: number;
      vx: number;
      ax: number;
    }[] = [];

    for (let i = 0; i <= count; i++) {
      const t = i * dt;
      const evalPos = (time: number) => {
        if (!activeObj) return [0, 0, 0] as [number, number, number];
        const ev: EvaluatedObjectSpec = evaluateObjectAtTime(activeObj, overrides[activeObj.id], time);
        return evaluateCoordsInFrame(ev.position, activeFrame, time);
      };
      const rel = evalPos(t);
      const dx = rel[0] - t0Pos[0];
      const dy = rel[1] - t0Pos[1];
      const dz = rel[2] - t0Pos[2];
      const mag = Math.hypot(dx, dy, dz);

      const h = 0.02;
      const pPrev = evalPos(Math.max(0, t - h));
      const pNext = evalPos(t + h);
      const vx = t < h ? (pNext[0] - rel[0]) / h : (pNext[0] - pPrev[0]) / (2 * h);
      const ax = t < h ? 0 : (pNext[0] - 2 * rel[0] + pPrev[0]) / (h * h);

      pts.push({ t, x: rel[0], y: rel[1], z: rel[2], dx, dy, dz, mag, vx, ax });
    }
    return pts;
  }, [activeObj, overrides, activeFrame, timeWindow]);

  const currentLivePoint = useMemo(() => {
    if (!activeObj) return null;
    const t0 = evaluateCoordsInFrame(
      evaluateObjectAtTime(activeObj, overrides[activeObj.id], 0).position,
      activeFrame,
      0
    );
    const nowPos = evaluateCoordsInFrame(
      evaluateObjectAtTime(activeObj, overrides[activeObj.id], simTime).position,
      activeFrame,
      simTime
    );
    return {
      x: nowPos[0],
      y: nowPos[1],
      z: nowPos[2],
      dx: nowPos[0] - t0[0],
      dy: nowPos[1] - t0[1],
      dz: nowPos[2] - t0[2],
      mag: Math.hypot(nowPos[0] - t0[0], nowPos[1] - t0[1], nowPos[2] - t0[2]),
    };
  }, [activeObj, overrides, activeFrame, simTime]);

  const handleCaptureSample = () => {
    if (!activeObj || !currentLivePoint) return;
    const sample: CapturedSample = {
      id: `cap_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      t: Number(simTime.toFixed(2)),
      objName: activeObj.name,
      frameName: activeFrame?.name || 'World',
      x: Number(currentLivePoint.x.toFixed(3)),
      y: Number(currentLivePoint.y.toFixed(3)),
      z: Number(currentLivePoint.z.toFixed(3)),
    };
    setCapturedSamples((prev) => [sample, ...prev].slice(0, 24));
  };

  const frameNow = activeFrame ? evaluateReferenceFrameAtTime(activeFrame, simTime) : null;

  const W = 380;
  const H = 200;
  const PAD_L = 42;
  const PAD_R = 12;
  const PAD_T = 14;
  const PAD_B = 24;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const allYVals =
    metric === 'all_xyz'
      ? samples.flatMap((s) => [s.x, s.y, s.z])
      : samples.map((s) => (metric === 'dx' ? s.x : metric === 'dy' ? s.y : metric === 'dz' ? s.z : s[metric]));
  const rawMin = Math.min(0, ...allYVals);
  const rawMax = Math.max(0, ...allYVals);
  const span = Math.max(0.5, rawMax - rawMin);
  const yMin = rawMin - span * 0.12;
  const yMax = rawMax + span * 0.12;

  const mapX = (t: number) => PAD_L + (t / Math.max(0.1, timeWindow)) * plotW;
  const mapY = (v: number) => PAD_T + ((yMax - v) / Math.max(1e-5, yMax - yMin)) * plotH;

  const buildPath = (getter: (s: (typeof samples)[number]) => number) =>
    samples
      .map((s, idx) => `${idx === 0 ? 'M' : 'L'} ${mapX(s.t).toFixed(2)} ${mapY(getter(s)).toFixed(2)}`)
      .join(' ');

  const zeroY = mapY(0);
  const cursorT = simTime % timeWindow;
  const cursorX = mapX(cursorT);
  const probed = hoverIdx !== null && samples[hoverIdx] ? samples[hoverIdx] : null;
  const metricMeta = METRIC_LABELS[metric];
  const isEditingCustom = activeFrame && customFrames.some((f) => f.id === activeFrame.id);

  return (
    <div className="flex flex-col gap-2.5 text-slate-200 text-xs min-w-0 pb-4">
      {/* Header & Object / Frame Selectors */}
      <div className="p-2.5 rounded-lg bg-[#081020] border border-sky-500/25 space-y-2">
        <div className="flex items-center justify-between gap-1.5 flex-wrap">
          <div className="flex items-center gap-1.5 font-semibold text-sky-300">
            <Activity className="w-3.5 h-3.5" />
            Position (x,y,z) vs Time &amp; Frames
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleAddCustomFrame('translational')}
              className="px-2 py-1 rounded bg-violet-600/25 hover:bg-violet-600/40 border border-violet-400/40 text-[10px] font-semibold text-violet-200 flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              Add Frame
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <div>
            <label className="block text-[10px] text-slate-400 mb-0.5">Tracked Object</label>
            <select
              value={activeObj?.id || ''}
              onChange={(e) => setSelectedObjectId(e.target.value)}
              className="w-full bg-[#060a14] border border-white/15 rounded px-2 py-1 text-[11px] text-slate-100"
            >
              {objects.length === 0 ? (
                <option value="">No objects in scene</option>
              ) : (
                objects.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))
              )}
            </select>
          </div>
          <div>
            <label className="block text-[10px] text-slate-400 mb-0.5">Reference Frame</label>
            <select
              value={selectedFrameId}
              onChange={(e) => setSelectedFrameId(e.target.value)}
              className="w-full bg-[#060a14] border border-white/15 rounded px-2 py-1 text-[11px] text-violet-200"
            >
              <option value="world">World Inertial (0, 0, 0)</option>
              {allFrames.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({FRAME_KIND_LABELS[f.frameKind || 'translational'].split(' ')[0]})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(Object.keys(METRIC_LABELS) as PlotMetric[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMetric(m)}
              className={`px-2 py-0.5 rounded text-[10px] font-mono-tabular border transition-colors ${
                metric === m
                  ? 'bg-sky-600 border-sky-400 text-white font-semibold'
                  : 'bg-[#060a14] border-white/10 text-slate-400 hover:text-slate-200'
              }`}
            >
              {METRIC_LABELS[m].label}
            </button>
          ))}
        </div>

        {activeFrame && onSyncSliceToFrame && (
          <button
            type="button"
            onClick={() => onSyncSliceToFrame(activeFrame, simTime)}
            className="w-full px-2 py-1 rounded bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-[10px] font-semibold text-sky-200 flex items-center justify-center gap-1.5"
          >
            <Layers className="w-3 h-3" />
            Show Selected Frame as 2D Slice Plane
          </button>
        )}
      </div>

      {/* Interactive Hairline SVG Plot */}
      <div className="p-2 rounded-lg bg-[#050a14] border border-sky-500/25">
        <div className="flex items-center justify-between text-[10px] font-mono-tabular px-1 pb-1">
          {metric === 'all_xyz' ? (
            <span className="flex items-center gap-2 font-semibold">
              <span className="text-rose-400">― x(t)</span>
              <span className="text-emerald-400">― y(t)</span>
              <span className="text-sky-400">― z(t)</span>
            </span>
          ) : (
            <span style={{ color: metricMeta.color }} className="font-semibold">
              {metricMeta.label} ({metricMeta.unit}) vs t (0–{timeWindow}s)
            </span>
          )}
          <select
            value={timeWindow}
            onChange={(e) => setTimeWindow(Number(e.target.value))}
            className="bg-[#0b1322] border border-white/15 rounded px-1.5 py-0.5 text-[10px] text-slate-300"
          >
            <option value={3}>3s span</option>
            <option value={6}>6s span</option>
            <option value={12}>12s span</option>
            <option value={24}>24s span</option>
          </select>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto select-none cursor-crosshair"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = ((e.clientX - rect.left) / rect.width) * W;
            const frac = Math.max(0, Math.min(1, (relX - PAD_L) / plotW));
            setHoverIdx(Math.round(frac * (samples.length - 1)));
          }}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const y = PAD_T + f * plotH;
            const val = yMax - f * (yMax - yMin);
            return (
              <g key={f}>
                <line x1={PAD_L} y1={y} x2={W - PAD_R} y2={y} stroke="#1e293b" strokeWidth="1" />
                <text
                  x={PAD_L - 4}
                  y={y + 3}
                  textAnchor="end"
                  fill="#94a3b8"
                  fontSize="9"
                  className="font-mono-tabular"
                >
                  {val.toFixed(1)}
                </text>
              </g>
            );
          })}

          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const x = PAD_L + f * plotW;
            const tVal = f * timeWindow;
            return (
              <g key={f}>
                <line x1={x} y1={PAD_T} x2={x} y2={H - PAD_B} stroke="#1e293b" strokeWidth="1" />
                <text
                  x={x}
                  y={H - 7}
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="9"
                  className="font-mono-tabular"
                >
                  {tVal.toFixed(1)}s
                </text>
              </g>
            );
          })}

          {zeroY >= PAD_T && zeroY <= H - PAD_B && (
            <line
              x1={PAD_L}
              y1={zeroY}
              x2={W - PAD_R}
              y2={zeroY}
              stroke="#475569"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          )}

          {metric === 'all_xyz' ? (
            <>
              <path d={buildPath((s) => s.x)} fill="none" stroke="#f43f5e" strokeWidth="2" />
              <path d={buildPath((s) => s.y)} fill="none" stroke="#10b981" strokeWidth="2" />
              <path d={buildPath((s) => s.z)} fill="none" stroke="#38bdf8" strokeWidth="1.75" strokeDasharray="4 2" />
            </>
          ) : (
            <path
              d={buildPath((s) => (metric === 'dx' ? s.x : metric === 'dy' ? s.y : metric === 'dz' ? s.z : s[metric]))}
              fill="none"
              stroke={metricMeta.color}
              strokeWidth="2"
            />
          )}

          <line
            x1={cursorX}
            y1={PAD_T}
            x2={cursorX}
            y2={H - PAD_B}
            stroke="#fbbf24"
            strokeWidth="1.2"
            strokeDasharray="2 2"
          />

          {probed && (
            <g>
              <line
                x1={mapX(probed.t)}
                y1={PAD_T}
                x2={mapX(probed.t)}
                y2={H - PAD_B}
                stroke="#cbd5e1"
                strokeWidth="1"
              />
              {metric === 'all_xyz' ? (
                <>
                  <circle cx={mapX(probed.t)} cy={mapY(probed.x)} r="3.2" fill="#f43f5e" stroke="#fff" strokeWidth="1" />
                  <circle cx={mapX(probed.t)} cy={mapY(probed.y)} r="3.2" fill="#10b981" stroke="#fff" strokeWidth="1" />
                  <circle cx={mapX(probed.t)} cy={mapY(probed.z)} r="3.2" fill="#38bdf8" stroke="#fff" strokeWidth="1" />
                </>
              ) : (
                <circle
                  cx={mapX(probed.t)}
                  cy={mapY(metric === 'dx' ? probed.x : metric === 'dy' ? probed.y : metric === 'dz' ? probed.z : probed[metric])}
                  r="3.5"
                  fill={metricMeta.color}
                  stroke="#ffffff"
                  strokeWidth="1"
                />
              )}
            </g>
          )}
        </svg>

        {/* Live Position & Capture Sample Button */}
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-mono-tabular px-1">
          <div className="px-2 py-1 rounded bg-[#0a1222] border border-white/10 flex-1 min-w-[200px]">
            <span className="text-slate-400">
              {probed ? `Probe t=${probed.t.toFixed(2)}s:` : `Live t=${simTime.toFixed(2)}s:`}
            </span>{' '}
            <span className="text-rose-300 font-semibold">
              x={(probed ? probed.x : currentLivePoint?.x || 0).toFixed(2)}
            </span>{' '}
            <span className="text-emerald-300 font-semibold">
              y={(probed ? probed.y : currentLivePoint?.y || 0).toFixed(2)}
            </span>{' '}
            <span className="text-sky-300 font-semibold">
              z={(probed ? probed.z : currentLivePoint?.z || 0).toFixed(2)}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCaptureSample}
            disabled={!activeObj}
            className="px-2.5 py-1 rounded bg-emerald-600/25 hover:bg-emerald-600/40 disabled:opacity-40 border border-emerald-400/40 text-emerald-200 font-semibold flex items-center gap-1"
            title="Capture current (t, x, y, z) coordinates of the tracked object into the table below"
          >
            <Camera className="w-3 h-3" />
            Capture (x,y,z)
          </button>
        </div>
      </div>

      {/* Captured Samples Log */}
      {capturedSamples.length > 0 && (
        <div className="p-2 rounded-lg bg-[#07101f] border border-emerald-500/25 space-y-1.5">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-semibold text-emerald-300">
              Captured Position Samples ({capturedSamples.length})
            </span>
            <button
              type="button"
              onClick={() => setCapturedSamples([])}
              className="text-slate-400 hover:text-rose-300"
            >
              Clear
            </button>
          </div>
          <div className="max-h-36 overflow-y-auto studio-scroll pr-0.5 space-y-0.5 font-mono-tabular text-[10px]">
            {capturedSamples.map((s) => (
              <div
                key={s.id}
                className="grid grid-cols-5 gap-1 px-1.5 py-0.5 rounded bg-[#0c162b] text-slate-200"
              >
                <span className="text-amber-300">t={s.t.toFixed(2)}s</span>
                <span className="text-rose-300">x={s.x.toFixed(2)}</span>
                <span className="text-emerald-300">y={s.y.toFixed(2)}</span>
                <span className="text-sky-300">z={s.z.toFixed(2)}</span>
                <span className="text-slate-400 truncate text-right">{s.frameName}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Custom Reference Frame Controls */}
      {isEditingCustom && activeFrame && (
        <div className="p-2.5 rounded-lg bg-[#140e24] border border-violet-400/35 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-violet-200 font-semibold text-[11px]">
              <Compass className="w-3.5 h-3.5" />
              Reference Frame Parameters
            </div>
            <button
              type="button"
              onClick={() => handleDeleteCustomFrame(activeFrame.id)}
              className="text-rose-300 hover:text-rose-200 p-1 rounded"
              title="Delete custom frame"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono-tabular">
            <label>
              <span className="text-slate-400">Frame Name</span>
              <input
                type="text"
                value={activeFrame.name}
                onChange={(e) => handleUpdateCustomFrame(activeFrame.id, { name: e.target.value })}
                className="w-full mt-0.5 bg-[#060a14] border border-white/15 rounded px-2 py-1 text-slate-100"
              />
            </label>
            <label>
              <span className="text-slate-400">Frame Type</span>
              <select
                value={activeFrame.frameKind || 'translational'}
                onChange={(e) => {
                  const fk = e.target.value as ReferenceFrameKind;
                  handleUpdateCustomFrame(activeFrame.id, {
                    frameKind: fk,
                    acceleration:
                      fk === 'non_inertial'
                        ? [0, 9.81, 0]
                        : fk === 'inertial'
                          ? [0, 0, 0]
                          : activeFrame.acceleration,
                    angularSpeedDeg:
                      fk === 'rotational' && activeFrame.angularSpeedDeg === 0
                        ? 35
                        : activeFrame.angularSpeedDeg,
                  });
                }}
                className="w-full mt-0.5 bg-[#060a14] border border-white/15 rounded px-1.5 py-1 text-violet-100"
              >
                <option value="inertial">Inertial</option>
                <option value="translational">Translational</option>
                <option value="non_inertial">Non-Inertial (Gravity)</option>
                <option value="rotational">Rotational</option>
                <option value="curvilinear">Curvilinear (Frenet)</option>
              </select>
            </label>

            <label>
              <span className="text-slate-400">Origin X, Y, Z</span>
              <div className="grid grid-cols-3 gap-1 mt-0.5">
                {[0, 1, 2].map((idx) => (
                  <input
                    key={idx}
                    type="number"
                    step="0.2"
                    value={activeFrame.origin[idx]}
                    onChange={(e) => {
                      const next = [...activeFrame.origin] as [number, number, number];
                      next[idx] = parseFloat(e.target.value) || 0;
                      handleUpdateCustomFrame(activeFrame.id, { origin: next });
                    }}
                    className="bg-[#060a14] border border-white/15 rounded px-1 py-0.5 text-slate-100"
                  />
                ))}
              </div>
            </label>
            <label>
              <span className="text-slate-400">Direction ⟨dx, dy, dz⟩</span>
              <div className="grid grid-cols-3 gap-1 mt-0.5">
                {[0, 1, 2].map((idx) => (
                  <input
                    key={idx}
                    type="number"
                    step="0.2"
                    value={activeFrame.direction[idx]}
                    onChange={(e) => {
                      const next = [...activeFrame.direction] as [number, number, number];
                      next[idx] = parseFloat(e.target.value) || 0;
                      handleUpdateCustomFrame(activeFrame.id, { direction: next });
                    }}
                    className="bg-[#060a14] border border-white/15 rounded px-1 py-0.5 text-slate-100"
                  />
                ))}
              </div>
            </label>

            {activeFrame.frameKind === 'curvilinear' ? (
              <>
                <label>
                  <span className="text-slate-400">Radius R &amp; ω (rad/s)</span>
                  <div className="grid grid-cols-2 gap-1 mt-0.5">
                    <input
                      type="number"
                      step="0.2"
                      value={activeFrame.curveRadius ?? 3.0}
                      onChange={(e) =>
                        handleUpdateCustomFrame(activeFrame.id, {
                          curveRadius: parseFloat(e.target.value) || 1,
                        })
                      }
                      className="bg-[#060a14] border border-white/15 rounded px-1 py-0.5 text-slate-100"
                    />
                    <input
                      type="number"
                      step="0.1"
                      value={activeFrame.curveSpeed ?? 0.85}
                      onChange={(e) =>
                        handleUpdateCustomFrame(activeFrame.id, {
                          curveSpeed: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="bg-[#060a14] border border-white/15 rounded px-1 py-0.5 text-slate-100"
                    />
                  </div>
                </label>
                <label>
                  <span className="text-slate-400">Plane &amp; Helical Pitch</span>
                  <div className="grid grid-cols-2 gap-1 mt-0.5">
                    <select
                      value={activeFrame.curvePlane || 'xz'}
                      onChange={(e) =>
                        handleUpdateCustomFrame(activeFrame.id, {
                          curvePlane: e.target.value as 'xz' | 'xy' | 'yz',
                        })
                      }
                      className="bg-[#060a14] border border-white/15 rounded px-1 py-0.5 text-slate-100"
                    >
                      <option value="xz">XZ</option>
                      <option value="xy">XY</option>
                      <option value="yz">YZ</option>
                    </select>
                    <input
                      type="number"
                      step="0.1"
                      value={activeFrame.curvePitch ?? 0.2}
                      onChange={(e) =>
                        handleUpdateCustomFrame(activeFrame.id, {
                          curvePitch: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="bg-[#060a14] border border-white/15 rounded px-1 py-0.5 text-slate-100"
                    />
                  </div>
                </label>
              </>
            ) : (
              <>
                <label>
                  <span className="text-slate-400">Velocity (vx, vy, vz)</span>
                  <div className="grid grid-cols-3 gap-1 mt-0.5">
                    {[0, 1, 2].map((idx) => (
                      <input
                        key={idx}
                        type="number"
                        step="0.1"
                        value={activeFrame.velocity[idx]}
                        onChange={(e) => {
                          const next = [...activeFrame.velocity] as [number, number, number];
                          next[idx] = parseFloat(e.target.value) || 0;
                          handleUpdateCustomFrame(activeFrame.id, { velocity: next });
                        }}
                        className="bg-[#060a14] border border-white/15 rounded px-1 py-0.5 text-slate-100"
                      />
                    ))}
                  </div>
                </label>
                <label>
                  <span className="text-slate-400">Acceleration (ax, ay, az)</span>
                  <div className="grid grid-cols-3 gap-1 mt-0.5">
                    {[0, 1, 2].map((idx) => (
                      <input
                        key={idx}
                        type="number"
                        step="0.1"
                        value={activeFrame.acceleration[idx]}
                        onChange={(e) => {
                          const next = [...activeFrame.acceleration] as [number, number, number];
                          next[idx] = parseFloat(e.target.value) || 0;
                          handleUpdateCustomFrame(activeFrame.id, { acceleration: next });
                        }}
                        className="bg-[#060a14] border border-white/15 rounded px-1 py-0.5 text-slate-100"
                      />
                    ))}
                  </div>
                </label>
              </>
            )}

            <label>
              <span className="text-slate-400">Rotate Axis &amp; °/s</span>
              <div className="grid grid-cols-2 gap-1 mt-0.5">
                <select
                  value={activeFrame.rotAxis}
                  onChange={(e) =>
                    handleUpdateCustomFrame(activeFrame.id, {
                      rotAxis: e.target.value as 'x' | 'y' | 'z',
                    })
                  }
                  className="bg-[#060a14] border border-white/15 rounded px-1 py-0.5 text-slate-100"
                >
                  <option value="x">X</option>
                  <option value="y">Y</option>
                  <option value="z">Z</option>
                </select>
                <input
                  type="number"
                  step="5"
                  value={activeFrame.angularSpeedDeg}
                  onChange={(e) =>
                    handleUpdateCustomFrame(activeFrame.id, {
                      angularSpeedDeg: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="bg-[#060a14] border border-white/15 rounded px-1 py-0.5 text-slate-100"
                />
              </div>
            </label>

            <label>
              <span className="text-slate-400">Cycle Period (s)</span>
              <input
                type="number"
                step="0.5"
                min="0"
                value={activeFrame.cyclePeriod ?? 0}
                onChange={(e) =>
                  handleUpdateCustomFrame(activeFrame.id, {
                    cyclePeriod: Math.max(0, parseFloat(e.target.value) || 0),
                  })
                }
                className="w-full mt-0.5 bg-[#060a14] border border-white/15 rounded px-1.5 py-0.5 text-slate-100"
              />
            </label>
          </div>
        </div>
      )}

      {frameNow && (
        <div className="px-2.5 py-1.5 rounded-lg bg-[#081020] border border-violet-500/25 text-[10px] font-mono-tabular text-violet-200">
          {activeFrame?.name} [{FRAME_KIND_LABELS[activeFrame?.frameKind || 'translational']}] · Origin(t): (
          {frameNow.origin.map((v) => v.toFixed(2)).join(', ')})
        </div>
      )}
    </div>
  );
};

