import React from 'react';
import {
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  RotateCcw,
  Scissors,
  Sliders,
} from 'lucide-react';
import {
  createInitialSlicePlane,
  eulerDegToQuatTuple,
  getPlaneBasis,
  rotatePoseAroundLine,
} from '../../engine/sliceMath';
import { SlicePlaneState, Vec3Tuple } from '../../types/studio';

interface SliceControlsPanelProps {
  slicePlane: SlicePlaneState;
  onChangeSlicePlane: (next: SlicePlaneState) => void;
  selectedObjectPos: Vec3Tuple | null;
  onAlignCameraToSlice: () => void;
}

export const SliceControlsPanel: React.FC<SliceControlsPanelProps> = ({
  slicePlane,
  onChangeSlicePlane,
  selectedObjectPos,
  onAlignCameraToSlice,
}) => {
  const updatePosition = (axisIdx: 0 | 1 | 2, val: number) => {
    const nextPos: Vec3Tuple = [...slicePlane.position];
    nextPos[axisIdx] = Number(val.toFixed(3));
    onChangeSlicePlane({
      ...slicePlane,
      position: nextPos,
      lineBasePosition: nextPos,
      lineBaseQuaternion: slicePlane.quaternion,
      lineAngle: 0,
    });
  };

  const updateEuler = (axisIdx: 0 | 1 | 2, deg: number) => {
    const nextRot: Vec3Tuple = [...slicePlane.rotation];
    nextRot[axisIdx] = Number(deg.toFixed(1));
    const q = eulerDegToQuatTuple(nextRot);
    onChangeSlicePlane({
      ...slicePlane,
      rotation: nextRot,
      quaternion: q,
      lineBasePosition: slicePlane.position,
      lineBaseQuaternion: q,
      lineAngle: 0,
    });
  };

  const applyOrientationPreset = (rot: Vec3Tuple) => {
    const q = eulerDegToQuatTuple(rot);
    onChangeSlicePlane({
      ...slicePlane,
      rotation: rot,
      quaternion: q,
      lineBasePosition: slicePlane.position,
      lineBaseQuaternion: q,
      lineAngle: 0,
    });
  };

  const nudgeAlongNormal = (step: number) => {
    const basis = getPlaneBasis(slicePlane);
    const np = basis.origin.clone().addScaledVector(basis.n, step);
    const nextPos: Vec3Tuple = [
      Number(np.x.toFixed(3)),
      Number(np.y.toFixed(3)),
      Number(np.z.toFixed(3)),
    ];
    onChangeSlicePlane({
      ...slicePlane,
      position: nextPos,
      lineBasePosition: nextPos,
      lineBaseQuaternion: slicePlane.quaternion,
      lineAngle: 0,
    });
  };

  const updateLineOrigin = (axisIdx: 0 | 1 | 2, val: number) => {
    const nextOrigin: Vec3Tuple = [...slicePlane.lineOrigin];
    nextOrigin[axisIdx] = Number(val.toFixed(2));
    const rotated = rotatePoseAroundLine(
      slicePlane.lineBasePosition,
      slicePlane.lineBaseQuaternion,
      nextOrigin,
      slicePlane.lineDirection,
      slicePlane.lineAngle
    );
    onChangeSlicePlane({
      ...slicePlane,
      lineOrigin: nextOrigin,
      showLineAxis: true,
      ...rotated,
    });
  };

  const updateLineDirection = (axisIdx: 0 | 1 | 2, val: number) => {
    const nextDir: Vec3Tuple = [...slicePlane.lineDirection];
    nextDir[axisIdx] = Number(val.toFixed(2));
    const rotated = rotatePoseAroundLine(
      slicePlane.lineBasePosition,
      slicePlane.lineBaseQuaternion,
      slicePlane.lineOrigin,
      nextDir,
      slicePlane.lineAngle
    );
    onChangeSlicePlane({
      ...slicePlane,
      lineDirection: nextDir,
      showLineAxis: true,
      ...rotated,
    });
  };

  const handleLineAngleChange = (angleDeg: number) => {
    const rotated = rotatePoseAroundLine(
      slicePlane.lineBasePosition,
      slicePlane.lineBaseQuaternion,
      slicePlane.lineOrigin,
      slicePlane.lineDirection,
      angleDeg
    );
    onChangeSlicePlane({
      ...slicePlane,
      lineAngle: angleDeg,
      showLineAxis: true,
      ...rotated,
    });
  };

  const commitLinePivot = () => {
    onChangeSlicePlane({
      ...slicePlane,
      lineBasePosition: slicePlane.position,
      lineBaseQuaternion: slicePlane.quaternion,
      lineAngle: 0,
    });
  };

  const axisLabels: ['X', 'Y', 'Z'] = ['X', 'Y', 'Z'];
  const axisColors = ['text-rose-400', 'text-emerald-400', 'text-sky-400'];

  return (
    <div className="flex flex-col gap-3.5 text-slate-200 pb-4">
      {/* Plane Visibility & Live 3D Clipping */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-sky-500/15">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeSlicePlane({ ...slicePlane, visible: !slicePlane.visible })}
            className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              slicePlane.visible
                ? 'bg-sky-600 text-white'
                : 'bg-[#10192b] text-slate-400 border border-slate-700'
            }`}
          >
            {slicePlane.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            Plane Visible
          </button>

          <button
            type="button"
            onClick={() => onChangeSlicePlane({ ...slicePlane, clipEnabled: !slicePlane.clipEnabled })}
            className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              slicePlane.clipEnabled
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'bg-[#10192b] text-slate-300 hover:bg-[#17233b] border border-sky-500/20'
            }`}
            title="Enable live 3D cross-section clipping along this plane"
          >
            <Scissors className="w-3.5 h-3.5" />
            Clip 3D
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onAlignCameraToSlice}
            className="p-1.5 rounded-md bg-[#10192b] hover:bg-[#17233b] border border-sky-500/20 text-sky-300"
            title="Align 3D Camera perpendicular to Slice Plane"
          >
            <Crosshair className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onChangeSlicePlane(createInitialSlicePlane())}
            className="p-1.5 rounded-md bg-[#10192b] hover:bg-[#17233b] border border-sky-500/20 text-slate-300"
            title="Reset Slice Plane to origin"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Section 1: Translate in X, Y, Z & Normal Offset */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5" />
            Translate Plane (X, Y, Z)
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => nudgeAlongNormal(-0.5)}
              className="px-1.5 py-0.5 rounded bg-[#0e1729] hover:bg-[#16233d] border border-sky-500/20 text-[10px] font-mono-tabular text-amber-300"
              title="Move plane backward along its normal"
            >
              -N
            </button>
            <button
              type="button"
              onClick={() => nudgeAlongNormal(0.5)}
              className="px-1.5 py-0.5 rounded bg-[#0e1729] hover:bg-[#16233d] border border-sky-500/20 text-[10px] font-mono-tabular text-amber-300"
              title="Move plane forward along its normal"
            >
              +N
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          {([0, 1, 2] as const).map((idx) => (
            <div key={`pos_${idx}`} className="flex items-center gap-2">
              <span className={`w-4 text-xs font-mono-tabular font-semibold ${axisColors[idx]}`}>
                {axisLabels[idx]}
              </span>
              <input
                type="range"
                min={-6}
                max={6}
                step={0.05}
                value={slicePlane.position[idx]}
                onChange={(e) => updatePosition(idx, parseFloat(e.target.value))}
                className="cad-slider flex-1"
              />
              <input
                type="number"
                step={0.1}
                value={slicePlane.position[idx]}
                onChange={(e) => updatePosition(idx, parseFloat(e.target.value) || 0)}
                className="w-16 bg-[#070d19] border border-sky-500/20 rounded px-1.5 py-1 text-xs font-mono-tabular text-right text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Section 2: Rotate about X, Y, Z Axes */}
      <div className="space-y-2 pt-2.5 border-t border-sky-500/15">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-sky-300">Rotate About X, Y, Z Axes</span>
          <div className="flex items-center gap-1">
            {[
              { label: 'XY', rot: [0, 0, 0] as Vec3Tuple },
              { label: 'XZ', rot: [-90, 0, 0] as Vec3Tuple },
              { label: 'YZ', rot: [0, 90, 0] as Vec3Tuple },
              { label: '45°', rot: [-35, 45, 0] as Vec3Tuple },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyOrientationPreset(p.rot)}
                className="px-1.5 py-0.5 rounded bg-[#0e1729] hover:bg-sky-600/30 border border-sky-500/20 text-[10px] font-mono-tabular text-slate-200 transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          {([0, 1, 2] as const).map((idx) => (
            <div key={`rot_${idx}`} className="flex items-center gap-2">
              <span className={`w-6 text-[11px] font-mono-tabular font-semibold ${axisColors[idx]}`}>
                R{axisLabels[idx]}
              </span>
              <input
                type="range"
                min={-180}
                max={180}
                step={1}
                value={slicePlane.rotation[idx]}
                onChange={(e) => updateEuler(idx, parseFloat(e.target.value))}
                className="cad-slider flex-1"
              />
              <input
                type="number"
                step={5}
                value={slicePlane.rotation[idx]}
                onChange={(e) => updateEuler(idx, parseFloat(e.target.value) || 0)}
                className="w-16 bg-[#070d19] border border-sky-500/20 rounded px-1.5 py-1 text-xs font-mono-tabular text-right text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Section 3: Rotate About ANY Defined 3D Line (Point P + Direction D + Angle θ) */}
      <div className="space-y-2.5 pt-2.5 border-t border-sky-500/15">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            Rotate About Defined Line
          </span>
          <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={slicePlane.showLineAxis}
              onChange={(e) =>
                onChangeSlicePlane({ ...slicePlane, showLineAxis: e.target.checked })
              }
              className="accent-amber-500 rounded"
            />
            Show Axis
          </label>
        </div>

        {/* Point P on Line */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Line Origin Point P(x, y, z)</span>
            {selectedObjectPos && (
              <button
                type="button"
                onClick={() => {
                  const p: Vec3Tuple = [
                    Number(selectedObjectPos[0].toFixed(2)),
                    Number(selectedObjectPos[1].toFixed(2)),
                    Number(selectedObjectPos[2].toFixed(2)),
                  ];
                  onChangeSlicePlane({
                    ...slicePlane,
                    lineOrigin: p,
                    lineBasePosition: slicePlane.position,
                    lineBaseQuaternion: slicePlane.quaternion,
                    lineAngle: 0,
                    showLineAxis: true,
                  });
                }}
                className="text-sky-400 hover:text-sky-300 underline"
              >
                Use Selected
              </button>
            )}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {([0, 1, 2] as const).map((idx) => (
              <div key={`lo_${idx}`} className="flex items-center bg-[#070d19] border border-sky-500/20 rounded px-1.5 py-1">
                <span className={`text-[10px] font-mono-tabular mr-1 ${axisColors[idx]}`}>
                  {axisLabels[idx]}
                </span>
                <input
                  type="number"
                  step={0.25}
                  value={slicePlane.lineOrigin[idx]}
                  onChange={(e) => updateLineOrigin(idx, parseFloat(e.target.value) || 0)}
                  className="w-full bg-transparent text-xs font-mono-tabular text-right text-slate-100 focus:outline-none"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Direction Vector D */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Direction Vector D(dx, dy, dz)</span>
            <div className="flex items-center gap-1">
              {[
                { l: 'XY', v: [1, 1, 0] as Vec3Tuple },
                { l: 'XZ', v: [1, 0, 1] as Vec3Tuple },
                { l: 'XYZ', v: [1, 1, 1] as Vec3Tuple },
              ].map((d) => (
                <button
                  key={d.l}
                  type="button"
                  onClick={() =>
                    onChangeSlicePlane({
                      ...slicePlane,
                      lineDirection: d.v,
                      lineBasePosition: slicePlane.position,
                      lineBaseQuaternion: slicePlane.quaternion,
                      lineAngle: 0,
                      showLineAxis: true,
                    })
                  }
                  className="px-1.5 py-0.5 rounded bg-[#0e1729] hover:bg-amber-500/20 border border-amber-500/25 text-[10px] font-mono-tabular text-amber-300"
                >
                  {d.l}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {([0, 1, 2] as const).map((idx) => (
              <div key={`ld_${idx}`} className="flex items-center bg-[#070d19] border border-amber-500/25 rounded px-1.5 py-1">
                <span className="text-[10px] font-mono-tabular mr-1 text-amber-400">
                  d{axisLabels[idx].toLowerCase()}
                </span>
                <input
                  type="number"
                  step={0.25}
                  value={slicePlane.lineDirection[idx]}
                  onChange={(e) => updateLineDirection(idx, parseFloat(e.target.value) || 0)}
                  className="w-full bg-transparent text-xs font-mono-tabular text-right text-slate-100 focus:outline-none"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Angle θ around the defined line */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-amber-300 font-medium">Rotation Angle θ</span>
            <span className="font-mono-tabular text-amber-200">{slicePlane.lineAngle.toFixed(1)}°</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={-180}
              max={180}
              step={1}
              value={slicePlane.lineAngle}
              onChange={(e) => handleLineAngleChange(parseFloat(e.target.value))}
              className="cad-slider amber flex-1"
            />
            <button
              type="button"
              onClick={commitLinePivot}
              className="px-2 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-semibold whitespace-nowrap"
              title="Lock current rotated plane pose as the new reference angle"
            >
              Lock Pivot
            </button>
          </div>
        </div>
      </div>

      {/* Section 4: Plane Extent & Slice Tolerance */}
      <div className="space-y-2 pt-2.5 border-t border-sky-500/15">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-400">Plane Extent</span>
          <span className="font-mono-tabular text-slate-200">{slicePlane.planeSize.toFixed(1)} m</span>
        </div>
        <input
          type="range"
          min={4}
          max={16}
          step={0.5}
          value={slicePlane.planeSize}
          onChange={(e) =>
            onChangeSlicePlane({ ...slicePlane, planeSize: parseFloat(e.target.value) })
          }
          className="cad-slider w-full"
        />

        <div className="flex items-center justify-between text-[11px] pt-1">
          <span className="text-slate-400">2D Slab Capture Depth</span>
          <span className="font-mono-tabular text-slate-200">{slicePlane.sliceTolerance.toFixed(2)} m</span>
        </div>
        <input
          type="range"
          min={0.25}
          max={3.0}
          step={0.05}
          value={slicePlane.sliceTolerance}
          onChange={(e) =>
            onChangeSlicePlane({ ...slicePlane, sliceTolerance: parseFloat(e.target.value) })
          }
          className="cad-slider w-full"
        />
      </div>
    </div>
  );
};
