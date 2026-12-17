import React, { useMemo } from 'react';
import { Play, Route, Sparkles } from 'lucide-react';
import {
  EASING_LABELS,
  EasingKind,
  MotionTrack,
  ObjectOverride,
  SceneObjectSpec,
} from '../types/studio';
import { resolveEffectiveTracks } from '../engine/motionEasing';

interface EasyMotionPanelProps {
  objects: SceneObjectSpec[];
  overrides: Record<string, ObjectOverride>;
  selectedId: string | null;
  onSelectObject: (id: string) => void;
  onApplyPreset: (objectId: string, presetId: string) => void;
  onUpdateObjectOverride: (objectId: string, patch: Partial<ObjectOverride>) => void;
  onEnterPathEdit: () => void;
}

const EASY_MOTION_PRESETS: { id: string; label: string; desc: string; track: MotionTrack }[] = [
  { id: 'turntable', label: 'Slow Turntable', desc: 'Smooth continuous Y spin', track: { kind: 'rotate', axis: 'y', speed: 35, amplitude: 0, frequency: 0, radius: 0, minScale: 1, maxScale: 1, phase: 0 } },
  { id: 'orbit_xz', label: 'Circular Orbit', desc: 'Planetary XY/XZ orbital loop', track: { kind: 'orbit', plane: 'xz', speed: 1.2, amplitude: 0, frequency: 0, radius: 3.5, minScale: 1, maxScale: 1, phase: 0 } },
  { id: 'bob_wave', label: 'Harmonic Bob', desc: 'Vertical sinusoidal SHM', track: { kind: 'wave', axis: 'y', speed: 1, amplitude: 1.2, frequency: 0.6, radius: 0, minScale: 1, maxScale: 1, phase: 0 } },
  { id: 'pendulum', label: 'Pendulum Swing', desc: 'Angular gravity arc', track: { kind: 'kinematic', kinematicMode: 'pendulum', speed: 1, amplitude: 0, frequency: 0, radius: 0, minScale: 1, maxScale: 1, phase: 0, pendulumLength: 3, thetaMaxDeg: 35 } },
  { id: 'projectile', label: 'Projectile Arc', desc: 'Parabolic freefall launch', track: { kind: 'kinematic', kinematicMode: 'projectile', speed: 1, amplitude: 0, frequency: 0, radius: 0, minScale: 1, maxScale: 1, phase: 0, initialVelocity: [4, 6, 0], gravity: 9.81, duration: 2.2, loopMotion: true } },
  { id: 'bounce', label: 'Elastic Bounce', desc: 'Repeated floor restitution', track: { kind: 'kinematic', kinematicMode: 'bounce_ball', speed: 1, amplitude: 0, frequency: 0, radius: 0, minScale: 1, maxScale: 1, phase: 0, startYOffset: 4, restitution: 0.78, gravity: 9.81, loopMotion: true } },
  { id: 'spring', label: 'Spring SHM', desc: 'Oscillating spring mass', track: { kind: 'kinematic', kinematicMode: 'spring_shm', speed: 1, amplitude: 1.4, frequency: 0, radius: 0, minScale: 1, maxScale: 1, phase: 0, springOmega: 2.5 } },
  { id: 'pulse', label: 'Pulse Breathe', desc: 'Scale expansion rhythm', track: { kind: 'pulse', speed: 1.4, amplitude: 0, frequency: 1.4, radius: 0, minScale: 0.85, maxScale: 1.25, phase: 0 } },
];

export const EasyMotionPanel: React.FC<EasyMotionPanelProps> = ({
  objects,
  overrides,
  selectedId,
  onSelectObject,
  onApplyPreset,
  onUpdateObjectOverride,
  onEnterPathEdit,
}) => {
  const selectedObj = useMemo(
    () => objects.find((o) => o.id === selectedId) || objects[0] || null,
    [objects, selectedId]
  );

  const activeOverride = selectedObj ? overrides[selectedObj.id] : undefined;
  const activeTracks = selectedObj ? resolveEffectiveTracks(selectedObj, activeOverride) : [];
  const activeEasing: EasingKind = activeOverride?.defaultEasing || 'linear';

  const easingPreviewPts = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      let v = u;
      if (activeEasing === 'ease-in') v = u * u;
      else if (activeEasing === 'ease-out') v = 1 - (1 - u) * (1 - u);
      else if (activeEasing === 'bounce') v = Math.abs(Math.sin(u * Math.PI * 2.5)) * (1 - u * 0.4) + u * 0.4;
      pts.push(`${(6 + u * 108).toFixed(1)},${(38 - v * 30).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [activeEasing]);

  return (
    <div className="space-y-3 text-xs text-slate-200">
      {/* Object Selector Chips */}
      <div className="rounded-xl border border-pink-400/25 bg-[#080d1b] p-3 space-y-2">
        <div className="flex items-center justify-between">
          <div className="font-bold text-pink-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Easy Motion &amp; Waypath Choreographer
          </div>
          <button
            type="button"
            onClick={onEnterPathEdit}
            className="px-2.5 py-1 rounded bg-pink-500/20 border border-pink-400/45 text-pink-200 text-[10px] font-semibold flex items-center gap-1"
          >
            <Route className="w-3 h-3" /> Sculpt Path in 2D &amp; 3D
          </button>
        </div>

        <div className="flex flex-wrap gap-1">
          {objects.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => onSelectObject(o.id)}
              className={`px-2 py-1 rounded-lg border text-[10.5px] flex items-center gap-1.5 ${
                selectedObj?.id === o.id
                  ? 'bg-pink-500/20 border-pink-400 text-pink-100 font-semibold'
                  : 'bg-slate-900 border-slate-800 text-slate-400'
              }`}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: o.material.color }} />
              {o.name}
            </button>
          ))}
        </div>
      </div>

      {/* Motion Presets Grid */}
      {selectedObj && (
        <>
          <div className="grid grid-cols-2 gap-1.5">
            {EASY_MOTION_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onUpdateObjectOverride(selectedObj.id, { extraMotionTracks: [p.track] });
                  onApplyPreset(selectedObj.id, p.id);
                }}
                className="text-left p-2.5 rounded-xl border border-slate-800 bg-slate-900/70 hover:border-pink-400/50 hover:bg-pink-500/10 transition-colors"
              >
                <div className="font-semibold text-[11px] text-slate-100 flex items-center justify-between">
                  {p.label}
                  <Play className="w-3 h-3 text-pink-400" />
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">{p.desc}</div>
              </button>
            ))}
          </div>

          {/* Easing Curve Picker */}
          <div className="rounded-xl border border-slate-800 bg-[#080d1b] p-3 space-y-2">
            <div className="font-bold text-[11px] uppercase tracking-wider text-slate-300">
              Time-Easing Profile ({selectedObj.name})
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1">
              {(Object.keys(EASING_LABELS) as EasingKind[]).map((ek) => (
                <button
                  key={ek}
                  type="button"
                  onClick={() => onUpdateObjectOverride(selectedObj.id, { defaultEasing: ek })}
                  className={`px-2 py-1 rounded border text-[10px] font-medium ${
                    activeEasing === ek
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  {EASING_LABELS[ek]}
                </button>
              ))}
            </div>
            <svg viewBox="0 0 120 44" className="w-full h-11 rounded bg-slate-950 border border-slate-800">
              <polyline fill="none" stroke="#f472b6" strokeWidth="2" points={easingPreviewPts} />
            </svg>
          </div>

          {/* Active Tracks Summary */}
          <div className="rounded-xl border border-slate-800 bg-[#080d1b] p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[11px] text-slate-300">
                Active Motion Tracks ({activeTracks.length})
              </span>
              {activeTracks.length > 0 && (
                <button
                  type="button"
                  onClick={() => onUpdateObjectOverride(selectedObj.id, { replaceMotionTracks: [], extraMotionTracks: [] })}
                  className="text-[10px] text-rose-400 hover:underline"
                >
                  Clear All
                </button>
              )}
            </div>
            {activeTracks.length === 0 ? (
              <div className="text-[11px] text-slate-500">Pick any preset above or draw a waypoint path.</div>
            ) : (
              activeTracks.map((tr, idx) => (
                <div key={idx} className="px-2 py-1 rounded bg-slate-900 border border-slate-800 flex items-center justify-between text-[10.5px] font-mono">
                  <span>{tr.kind}</span>
                  <span className="text-pink-300">spd={tr.speed}</span>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
};
