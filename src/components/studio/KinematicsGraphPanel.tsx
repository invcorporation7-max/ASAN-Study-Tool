import React, { useMemo, useState } from 'react';
import { Activity, Compass, Plus, Trash2 } from 'lucide-react';
import { evaluateObjectAtTime, evaluateCoordsInFrame, evaluateReferenceFrameAtTime } from '../../engine/blockInterpreter';
import {
  EvaluatedObjectSpec,
  ObjectOverride,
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
}

type PlotMetric = 'dx' | 'dy' | 'dz' | 'mag' | 'vx' | 'ax';

const METRIC_LABELS: Record<PlotMetric, { label: string; unit: string; color: string }> = {
  dx: { label: 'Δx wrt Frame', unit: 'm', color: '#f43f5e' },
  dy: { label: 'Δy wrt Frame', unit: 'm', color: '#10b981' },
  dz: { label: 'Δz wrt Frame', unit: 'm', color: '#38bdf8' },
  mag: { label: '|Δr| Distance', unit: 'm', color: '#f59e0b' },
  vx: { label: 'vx = dx/dt', unit: 'm/s', color: '#a78bfa' },
  ax: { label: 'ax = d²x/dt²', unit: 'm/s²', color: '#fb7185' },
};

export const KinematicsGraphPanel: React.FC<KinematicsGraphPanelProps> = ({
  objects,
  overrides,
  blockFrames,
  customFrames,
  onChangeCustomFrames,
  simTime,
}) => {
  const allFrames = useMemo(() => [...blockFrames, ...customFrames], [blockFrames, customFrames]);
  const [selectedFrameId, setSelectedFrameId] = useState<string>('world');
  const [selectedObjectId, setSelectedObjectId] = useState<string>('');
  const [metric, setMetric] = useState<PlotMetric>('dx');
  const [timeWindow, setTimeWindow] = useState<number>(12);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const activeObj = useMemo(() => {
    if (selectedObjectId) {
      const found = objects.find((o) => o.id === selectedObjectId);
      if (found) return found;
    }
    return objects[0] || null;
  }, [objects, selectedObjectId]);

  const activeFrame: ReferenceFrameSpec | null = useMemo(() => {
    if (selectedFrameId === 'world') return null;
    return allFrames.find((f) => f.id === selectedFrameId) || null;
  }, [allFrames, selectedFrameId]);

  const handleAddCustomFrame = () => {
    const newFrame: ReferenceFrameSpec = {
      id: `cframe_${Date.now().toString(36)}`,
      name: `Frame S${customFrames.length + 1}`,
      origin: [0, 0, 0],
      direction: [1, 0, 0],
      velocity: [0.5, 0, 0],
      acceleration: [0.1, 0, 0],
      rotAxis: 'y',
      angularSpeedDeg: 0,
      oscAxis: 'x',
      oscAmplitude: 0,
      oscFrequency: 1,
      oscPhase: 0,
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
      const ax =
        t < h
          ? 0
          : (pNext[0] - 2 * rel[0] + pPrev[0]) / (h * h);

      pts.push({ t, dx, dy, dz, mag, vx, ax });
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
      dx: nowPos[0] - t0[0],
      dy: nowPos[1] - t0[1],
      dz: nowPos[2] - t0[2],
      mag: Math.hypot(nowPos[0] - t0[0], nowPos[1] - t0[1], nowPos[2] - t0[2]),
    };
  }, [activeObj, overrides, activeFrame, simTime]);

  const frameNow = activeFrame ? evaluateReferenceFrameAtTime(activeFrame, simTime) : null;

  // SVG layout
  const W = 380;
  const H = 195;
  const PAD_L = 42;
  const PAD_R = 12;
  const PAD_T = 14;
  const PAD_B = 24;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const vals = samples.map((s) => s[metric]);
  const rawMin = Math.min(0, ...vals);
  const rawMax = Math.max(0, ...vals);
  const span = Math.max(0.5, rawMax - rawMin);
  const yMin = rawMin - span * 0.12;
  const yMax = rawMax + span * 0.12;

  const mapX = (t: number) => PAD_L + (t / Math.max(0.1, timeWindow)) * plotW;
  const mapY = (v: number) => PAD_T + ((yMax - v) / Math.max(1e-5, yMax - yMin)) * plotH;

  const pathD = samples
    .map((s, idx) => `${idx === 0 ? 'M' : 'L'} ${mapX(s.t).toFixed(2)} ${mapY(s[metric]).toFixed(2)}`)
    .join(' ');

  const zeroY = mapY(0);
  const cursorT = simTime % timeWindow;
  const cursorX = mapX(cursorT);
  const probed = hoverIdx !== null && samples[hoverIdx] ? samples[hoverIdx] : null;
  const metricMeta = METRIC_LABELS[metric];
  const isEditingCustom = activeFrame && customFrames.some((f) => f.id === activeFrame.id);

  return (
    <div className="flex flex-col gap-2.5 text-slate-200 text-xs">
      {/* Header & Object / Frame Selectors */}
      <div className="p-2.5 rounded-lg bg-[#081020] border border-sky-500/25 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold text-sky-300">
            <Activity className="w-3.5 h-3.5" />
            Relative Kinematics Graph
          </div>
          <button
            type="button"
            onClick={handleAddCustomFrame}
            className="px-2 py-1 rounded bg-violet-600/25 hover:bg-violet-600/40 border border-violet-400/40 text-[10px] font-semibold text-violet-200 flex items-center gap-1"
          >
            <Plus className="w-3 h-3" />
            New Invisible Frame
          </button>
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
            <label className="block text-[10px] text-slate-400 mb-0.5">Reference Frame (Invisible)</label>
            <select
              value={selectedFrameId}
              onChange={(e) => setSelectedFrameId(e.target.value)}
              className="w-full bg-[#060a14] border border-white/15 rounded px-2 py-1 text-[11px] text-violet-200"
            >
              <option value="world">World Origin (0, 0, 0)</option>
              {allFrames.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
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
      </div>

      {/* Interactive Hairline SVG Plot */}
      <div className="p-2 rounded-lg bg-[#050a14] border border-sky-500/25">
        <div className="flex items-center justify-between text-[10px] font-mono-tabular px-1 pb-1">
          <span style={{ color: metricMeta.color }} className="font-semibold">
            {metricMeta.label} ({metricMeta.unit}) vs Time t (0–{timeWindow}s)
          </span>
          <select
            value={timeWindow}
            onChange={(e) => setTimeWindow(Number(e.target.value))}
            className="bg-[#0b1322] border border-white/15 rounded px-1.5 py-0.5 text-[10px] text-slate-300"
          >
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
          {/* Grid lines */}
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
                  {tVal.toFixed(0)}s
                </text>
              </g>
            );
          })}

          {/* Zero baseline */}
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

          {/* Curve */}
          <path d={pathD} fill="none" stroke={metricMeta.color} strokeWidth="2" />

          {/* Live Time Cursor */}
          <line
            x1={cursorX}
            y1={PAD_T}
            x2={cursorX}
            y2={H - PAD_B}
            stroke="#fbbf24"
            strokeWidth="1.2"
            strokeDasharray="2 2"
          />

          {/* Hover Crosshair Probe */}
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
              <circle
                cx={mapX(probed.t)}
                cy={mapY(probed[metric])}
                r="3.5"
                fill={metricMeta.color}
                stroke="#ffffff"
                strokeWidth="1"
              />
            </g>
          )}
        </svg>

        {/* Crosshair / Live Numerical Readout */}
        <div className="mt-1.5 grid grid-cols-2 gap-1.5 text-[10px] font-mono-tabular">
          <div className="px-2 py-1 rounded bg-[#0a1222] border border-white/10">
            <span className="text-slate-400">
              {probed ? `Probe t=${probed.t.toFixed(2)}s:` : `Live t=${simTime.toFixed(2)}s:`}
            </span>{' '}
            <span className="text-rose-300 font-semibold">
              Δx={(probed ? probed.dx : currentLivePoint?.dx || 0).toFixed(3)}
            </span>
            {' · '}
            <span className="text-emerald-300">
              Δy={(probed ? probed.dy : currentLivePoint?.dy || 0).toFixed(3)}
            </span>
          </div>
          <div className="px-2 py-1 rounded bg-[#0a1222] border border-white/10">
            <span className="text-sky-300">
              Δz={(probed ? probed.dz : currentLivePoint?.dz || 0).toFixed(3)}
            </span>
            {' · '}
            <span className="text-amber-300">
              |Δr|={(probed ? probed.mag : currentLivePoint?.mag || 0).toFixed(3)}
            </span>
          </div>
        </div>
      </div>

      {/* Inline Custom Invisible Reference Frame Parameters */}
      {isEditingCustom && activeFrame && (
        <div className="p-2.5 rounded-lg bg-[#140e24] border border-violet-400/35 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-violet-200 font-semibold text-[11px]">
              <Compass className="w-3.5 h-3.5" />
              Invisible Reference Frame Controls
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
            <label className="col-span-2">
              <span className="text-slate-400">Frame Name</span>
              <input
                type="text"
                value={activeFrame.name}
                onChange={(e) => handleUpdateCustomFrame(activeFrame.id, { name: e.target.value })}
                className="w-full mt-0.5 bg-[#060a14] border border-white/15 rounded px-2 py-1 text-slate-100"
              />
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
                    step="0.05"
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
              <span className="text-slate-400">Oscillate Axis / Amp / Hz</span>
              <div className="grid grid-cols-3 gap-1 mt-0.5">
                <select
                  value={activeFrame.oscAxis}
                  onChange={(e) =>
                    handleUpdateCustomFrame(activeFrame.id, {
                      oscAxis: e.target.value as 'x' | 'y' | 'z',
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
                  step="0.1"
                  value={activeFrame.oscAmplitude}
                  onChange={(e) =>
                    handleUpdateCustomFrame(activeFrame.id, {
                      oscAmplitude: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="bg-[#060a14] border border-white/15 rounded px-1 py-0.5 text-slate-100"
                />
                <input
                  type="number"
                  step="0.2"
                  value={activeFrame.oscFrequency}
                  onChange={(e) =>
                    handleUpdateCustomFrame(activeFrame.id, {
                      oscFrequency: parseFloat(e.target.value) || 1,
                    })
                  }
                  className="bg-[#060a14] border border-white/15 rounded px-1 py-0.5 text-slate-100"
                />
              </div>
            </label>
          </div>
        </div>
      )}

      {frameNow && (
        <div className="px-2.5 py-1.5 rounded-lg bg-[#081020] border border-violet-500/25 text-[10px] font-mono-tabular text-violet-200">
          Frame {activeFrame?.name} Origin(t): ({frameNow.origin.map((v) => v.toFixed(2)).join(', ')})
        </div>
      )}
    </div>
  );
};
