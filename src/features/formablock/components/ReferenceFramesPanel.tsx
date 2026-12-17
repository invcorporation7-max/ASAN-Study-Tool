import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Compass,
  Eye,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  BoundaryHitInfo,
  CustomReferenceFrame,
  EvaluatedObjectState,
  FixedCameraGazeState,
  FrameMotionKind,
  ObjectOverride,
  SceneObjectSpec,
  BlockNode,
} from '../types/studio';
import { evaluateObjectAtTime } from '../engine/blockInterpreter';
import {
  buildFrameLabPreset,
  computeRelativeKinematicsInFrame,
  evaluateCustomFrameAtTime,
  FRAME_COLORS,
  FrameLabPresetId,
} from '../engine/referenceFrameEngine';
import { PresetThumbnailCard } from './PresetThumbnailCard';

interface ReferenceFramesPanelProps {
  frames: CustomReferenceFrame[];
  activeFrameId: string;
  cameraFrameId: string | null;
  onChangeFrames: (next: CustomReferenceFrame[]) => void;
  onSelectActiveFrame: (id: string) => void;
  onMountCameraFrame: (id: string | null) => void;
  onLoadFrameLabPreset: (bundle: {
    objects: SceneObjectSpec[];
    objectScripts: Record<string, BlockNode[]>;
    frames: CustomReferenceFrame[];
    activeFrameId: string;
    cameraFrameId: string | null;
    boundaryRadius: number;
  }) => void;
  objects: SceneObjectSpec[];
  overrides: Record<string, ObjectOverride>;
  selectedId: string | null;
  simTime: number;
  fixedCameraGaze: FixedCameraGazeState;
  onChangeFixedCameraGaze: (next: FixedCameraGazeState) => void;
  onCaptureCurrentCameraPose?: () => { position: [number, number, number]; yawDeg: number; pitchDeg: number } | null;
  boundaryRadius: number;
  onChangeBoundaryRadius: (r: number) => void;
  boundaryHit: BoundaryHitInfo | null;
  onRestartFromBoundary: () => void;
}

const FRAME_PRESETS: { id: FrameLabPresetId; title: string; subtitle: string; badge: string }[] = [
  { id: 'string_break_pseudoforce', title: 'String Break & Centrifugal', subtitle: 'Compare inertial tangent vs rotating radial outward fly-off', badge: 'Rotating Frame' },
  { id: 'planetary_retrograde', title: 'Earth vs Mars Epicycle', subtitle: 'Watch retrograde loop from orbiting Earth reference frame', badge: 'Orbital Frame' },
  { id: 'projectile_moving_frame', title: 'Train Projectile Throw', subtitle: 'Vertical toss inside constant-velocity coach vs ground parabola', badge: 'Galilean' },
  { id: 'accelerating_elevator', title: 'Accelerating Lift Box', subtitle: 'Upward acceleration a induces downward pseudo-force -m·a', badge: 'Non-Inertial' },
  { id: 'railway_cart_ride', title: 'Railway Cart Peep-View', subtitle: 'Mount 1st-person observer camera seat inside moving cart', badge: '1st-Person' },
];

export const ReferenceFramesPanel: React.FC<ReferenceFramesPanelProps> = ({
  frames,
  activeFrameId,
  cameraFrameId,
  onChangeFrames,
  onSelectActiveFrame,
  onMountCameraFrame,
  onLoadFrameLabPreset,
  objects,
  overrides,
  selectedId,
  simTime,
  fixedCameraGaze,
  onChangeFixedCameraGaze,
  onCaptureCurrentCameraPose,
  boundaryRadius,
  onChangeBoundaryRadius,
  boundaryHit,
  onRestartFromBoundary,
}) => {
  const [selectedPreset, setSelectedPreset] = useState<FrameLabPresetId | null>(null);

  const activeFrame = useMemo(
    () => frames.find((f) => f.id === activeFrameId) || frames[0] || null,
    [frames, activeFrameId]
  );

  const readout = useMemo(() => {
    if (!activeFrame || objects.length === 0) return null;
    const target = objects.find((o) => o.id === selectedId) || objects[0];
    if (!target) return null;
    const ev = evaluateCustomFrameAtTime(activeFrame, simTime, objects, overrides, evaluateObjectAtTime);
    const evalFn = (s: SceneObjectSpec, o: ObjectOverride | undefined, t: number): EvaluatedObjectState =>
      evaluateObjectAtTime(s, o, t);
    return computeRelativeKinematicsInFrame(target, overrides[target.id], ev, simTime, evalFn);
  }, [activeFrame, objects, overrides, selectedId, simTime]);

  const updateActiveFrame = (patch: Partial<CustomReferenceFrame>) => {
    if (!activeFrame) return;
    onChangeFrames(frames.map((f) => (f.id === activeFrame.id ? { ...f, ...patch } : f)));
  };

  const addCustomFrame = () => {
    const idx = frames.length;
    const newFrame: CustomReferenceFrame = {
      id: `frame_${Date.now().toString(36)}`,
      name: `Frame #${idx + 1}`,
      color: FRAME_COLORS[idx % FRAME_COLORS.length],
      motionKind: 'constant_velocity',
      initialOrigin: [0, 0, 0],
      initialRotation: [0, 0, 0],
      velocity: [2, 0, 0],
      acceleration: [0, 0, 0],
      angularSpeed: 0.8,
      pivotPoint: [0, 0, 0],
      pivotAxis: [0, 1, 0],
      orbitRadius: 4,
      orbitPlane: 'xz',
      lockOrientationToMotion: true,
      cameraMode: 'orbit_in_frame',
      cameraYawDeg: 0,
      cameraPitchDeg: -10,
      cameraOffset: [0, 8, 10],
      cameraLookAt: 'origin',
      showAxes: true,
    };
    onChangeFrames([...frames, newFrame]);
    onSelectActiveFrame(newFrame.id);
  };

  return (
    <div className="space-y-3 text-xs text-slate-200">
      {boundaryHit && (
        <div className="rounded-xl border border-amber-400/50 bg-amber-950/35 p-2.5 space-y-2">
          <div className="flex items-center gap-1.5 text-amber-300 font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Boundary Reached ({boundaryHit.boundaryRadius}m)
          </div>
          <div className="text-[11px] text-amber-100/90">
            {boundaryHit.actorName} reached {boundaryHit.distance.toFixed(1)}m at t = {boundaryHit.time.toFixed(2)}s.
          </div>
          <button
            type="button"
            onClick={onRestartFromBoundary}
            className="px-2.5 py-1 rounded bg-amber-500 text-slate-950 font-bold text-[11px] flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" /> Reset to t=0 &amp; Play
          </button>
        </div>
      )}

      {/* 5 Frame Lab Preset Thumbnails */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
          <Compass className="w-3.5 h-3.5" />
          Reference Frame Physics Labs
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {FRAME_PRESETS.map((p) => (
            <PresetThumbnailCard
              key={p.id}
              title={p.title}
              subtitle={p.subtitle}
              badge={p.badge}
              kind="frame"
              accentColor="#f59e0b"
              selected={selectedPreset === p.id}
              onClick={() => {
                setSelectedPreset(p.id);
                const bundle = buildFrameLabPreset(p.id);
                onLoadFrameLabPreset(bundle);
              }}
            />
          ))}
        </div>
      </div>

      {/* Active Frames List */}
      <div className="rounded-xl border border-slate-800 bg-[#080d1b] p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-bold text-slate-200">Scene Frames ({frames.length})</span>
          <button
            type="button"
            onClick={addCustomFrame}
            className="px-2 py-1 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] font-semibold flex items-center gap-1"
          >
            <Plus className="w-3 h-3" /> New Frame
          </button>
        </div>
        <div className="space-y-1">
          {frames.map((f) => {
            const isSel = f.id === activeFrame?.id;
            const isCam = f.id === cameraFrameId;
            return (
              <div
                key={f.id}
                className={`p-2 rounded-lg border flex items-center justify-between gap-2 ${
                  isSel ? 'bg-amber-500/15 border-amber-400/50' : 'bg-slate-900/70 border-slate-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectActiveFrame(f.id)}
                  className="text-left min-w-0 flex-1 flex items-center gap-2"
                >
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: f.color }} />
                  <div className="min-w-0">
                    <div className="font-semibold text-[11px] truncate">{f.name}</div>
                    <div className="text-[10px] text-slate-400 font-mono">{f.motionKind}</div>
                  </div>
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onMountCameraFrame(isCam ? null : f.id)}
                    className={`px-2 py-0.5 rounded text-[10px] border flex items-center gap-1 ${
                      isCam ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200' : 'bg-slate-950 border-slate-700 text-slate-400'
                    }`}
                  >
                    <Camera className="w-3 h-3" /> {isCam ? 'Mounted' : 'View'}
                  </button>
                  {frames.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onChangeFrames(frames.filter((x) => x.id !== f.id))}
                      className="p-1 rounded hover:bg-rose-500/20 text-rose-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Frame Law & Seat Camera Editor */}
      {activeFrame && (
        <div className="rounded-xl border border-slate-800 bg-[#080d1b] p-3 space-y-2.5">
          <div className="font-bold text-cyan-300 text-[11px] uppercase tracking-wider">
            Frame Law · {activeFrame.name}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="col-span-2 space-y-1">
              <span className="text-[10px] text-slate-400">Motion Law</span>
              <select
                value={activeFrame.motionKind}
                onChange={(e) => updateActiveFrame({ motionKind: e.target.value as FrameMotionKind })}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px]"
              >
                <option value="inertial_static">Inertial Static</option>
                <option value="constant_velocity">Constant Velocity (Galilean)</option>
                <option value="linear_accelerating">Linear Accelerating (+a)</option>
                <option value="rotating_turntable">Rotating Turntable (ω)</option>
                <option value="circular_orbit">Circular Orbit (R, ω)</option>
                <option value="follow_object">Follow Scene Object</option>
              </select>
            </label>

            {activeFrame.motionKind === 'follow_object' && (
              <label className="col-span-2 space-y-1">
                <span className="text-[10px] text-slate-400">Attach Object</span>
                <select
                  value={activeFrame.attachObjectId || ''}
                  onChange={(e) => updateActiveFrame({ attachObjectId: e.target.value || null })}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px]"
                >
                  <option value="">None</option>
                  {objects.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {(activeFrame.motionKind === 'rotating_turntable' || activeFrame.motionKind === 'circular_orbit') && (
              <label className="col-span-2 space-y-1">
                <span className="text-[10px] text-slate-400">Angular Speed ω (rad/s)</span>
                <input
                  type="number"
                  step={0.1}
                  value={activeFrame.angularSpeed}
                  onChange={(e) => updateActiveFrame({ angularSpeed: Number(e.target.value) || 0 })}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono text-[11px]"
                />
              </label>
            )}

            {(activeFrame.motionKind === 'constant_velocity' || activeFrame.motionKind === 'linear_accelerating') && (
              <label className="col-span-2 space-y-1">
                <span className="text-[10px] text-slate-400">Velocity Vx (m/s)</span>
                <input
                  type="number"
                  step={0.2}
                  value={activeFrame.velocity[0]}
                  onChange={(e) =>
                    updateActiveFrame({
                      velocity: [Number(e.target.value) || 0, activeFrame.velocity[1], activeFrame.velocity[2]],
                    })
                  }
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono text-[11px]"
                />
              </label>
            )}
          </div>

          <div className="pt-2 border-t border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold">Camera Behavior inside Frame</span>
              <button
                type="button"
                onClick={() =>
                  updateActiveFrame({
                    cameraMode:
                      activeFrame.cameraMode === 'first_person_gaze' ? 'orbit_in_frame' : 'first_person_gaze',
                  })
                }
                className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px]"
              >
                {activeFrame.cameraMode === 'first_person_gaze' ? 'Fixed Seat (Peep)' : 'Orbit Inside Frame'}
              </button>
            </div>
            {activeFrame.cameraMode === 'first_person_gaze' && (
              <div className="flex flex-wrap gap-1 text-[10px]">
                <button
                  type="button"
                  onClick={() => updateActiveFrame({ cameraYawDeg: (activeFrame.cameraYawDeg || 0) - 90 })}
                  className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700"
                >
                  -90°
                </button>
                <button
                  type="button"
                  onClick={() => updateActiveFrame({ cameraYawDeg: (activeFrame.cameraYawDeg || 0) - 1 })}
                  className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700"
                >
                  -1°
                </button>
                <span className="px-2 py-0.5 font-mono text-cyan-300">
                  Yaw {activeFrame.cameraYawDeg || 0}° / Pitch {activeFrame.cameraPitchDeg || 0}°
                </span>
                <button
                  type="button"
                  onClick={() => updateActiveFrame({ cameraYawDeg: (activeFrame.cameraYawDeg || 0) + 1 })}
                  className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700"
                >
                  +1°
                </button>
                <button
                  type="button"
                  onClick={() => updateActiveFrame({ cameraYawDeg: (activeFrame.cameraYawDeg || 0) + 90 })}
                  className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700"
                >
                  +90°
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Fixed Observer Gaze & Arena Boundary */}
      <div className="rounded-xl border border-slate-800 bg-[#080d1b] p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-bold text-slate-200 flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-cyan-400" /> Fixed Observer Gaze
          </span>
          <div className="flex items-center gap-1">
            {onCaptureCurrentCameraPose && (
              <button
                type="button"
                onClick={() => {
                  const pose = onCaptureCurrentCameraPose();
                  if (pose) onChangeFixedCameraGaze({ enabled: true, ...pose });
                }}
                className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px]"
              >
                Copy Pose
              </button>
            )}
            <button
              type="button"
              onClick={() => onChangeFixedCameraGaze({ ...fixedCameraGaze, enabled: !fixedCameraGaze.enabled })}
              className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                fixedCameraGaze.enabled ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200' : 'bg-slate-950 border-slate-700'
              }`}
            >
              {fixedCameraGaze.enabled ? 'Locked' : 'Unlock'}
            </button>
          </div>
        </div>

        <label className="block space-y-1">
          <span className="text-[10px] text-slate-400 flex justify-between">
            <span>Arena Boundary Auto-Pause Radius</span>
            <span className="font-mono text-amber-300">{boundaryRadius}m</span>
          </span>
          <input
            type="range"
            min={8}
            max={60}
            step={1}
            value={boundaryRadius}
            onChange={(e) => onChangeBoundaryRadius(Number(e.target.value))}
            className="w-full accent-amber-400"
          />
        </label>
      </div>

      {/* Live Relative Kinematics & Pseudoforces */}
      {readout && (
        <div className="rounded-xl border border-emerald-400/25 bg-[#071316] p-3 space-y-1.5 font-mono text-[10.5px]">
          <div className="font-sans font-bold text-emerald-300 text-[11px] uppercase tracking-wider">
            Relative Telemetry ({readout.objectName} in {readout.frameName})
          </div>
          <div className="text-slate-300">
            r_rel: [{readout.relPos.map((v) => v.toFixed(2)).join(', ')}] m
          </div>
          <div className="text-slate-300">
            v_rel: [{readout.relVel.map((v) => v.toFixed(2)).join(', ')}] m/s
          </div>
          <div className="text-amber-300">
            F_centrifugal/m: [{readout.centrifugalPerKg.map((v) => v.toFixed(2)).join(', ')}] m/s²
          </div>
          <div className="text-cyan-300">
            F_coriolis/m: [{readout.coriolisPerKg.map((v) => v.toFixed(2)).join(', ')}] m/s²
          </div>
          <div className="text-rose-300">
            Total Pseudoforce/m: [{readout.totalPseudoforcePerKg.map((v) => v.toFixed(2)).join(', ')}] m/s²
          </div>
        </div>
      )}
    </div>
  );
};
