import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Compass, Eye, EyeOff, RotateCcw, Scissors } from 'lucide-react';
import {
  EvaluatedObjectState,
  ReferenceFrameState,
  SlicePlaneState,
  Vec3Tuple,
} from '../types/studio';
import {
  eulerDegToQuatTuple,
  quatTupleToEulerDeg,
  rotateQuaternionAndPointAroundLine,
} from '../engine/sliceMath';

interface SliceControlsPanelProps {
  slicePlane: SlicePlaneState;
  onChangeSlicePlane: (next: SlicePlaneState) => void;
  onResetSlicePlane: () => void;
  onAlignSliceToCamera: () => void;
  referenceFrame: ReferenceFrameState;
  onChangeReferenceFrame: (next: ReferenceFrameState) => void;
  selectedObject?: EvaluatedObjectState | null;
  slabHalfDepth: number;
  onChangeSlabHalfDepth: (d: number) => void;
}

export const SliceControlsPanel: React.FC<SliceControlsPanelProps> = ({
  slicePlane,
  onChangeSlicePlane,
  onResetSlicePlane,
  onAlignSliceToCamera,
  referenceFrame,
  onChangeReferenceFrame,
  selectedObject,
  slabHalfDepth,
  onChangeSlabHalfDepth,
}) => {
  const [advancedOpen, setAdvancedOpen] = useState(true);

  const setEulerRot = (axisIdx: 0 | 1 | 2, deg: number) => {
    const nextRot: Vec3Tuple = [...slicePlane.rotation];
    nextRot[axisIdx] = deg;
    const q = eulerDegToQuatTuple(nextRot);
    onChangeSlicePlane({
      ...slicePlane,
      rotation: nextRot,
      quaternion: q,
      lineBaseQuaternion: q,
      lineBasePosition: [...slicePlane.position],
      lineAngle: 0,
    });
  };

  const applyLineRot = (angleDeg: number) => {
    const res = rotateQuaternionAndPointAroundLine(
      slicePlane.lineBasePosition,
      slicePlane.lineBaseQuaternion,
      slicePlane.linePoint,
      slicePlane.lineDirection,
      angleDeg
    );
    onChangeSlicePlane({
      ...slicePlane,
      position: res.position,
      quaternion: res.quaternion,
      rotation: quatTupleToEulerDeg(res.quaternion),
      lineAngle: angleDeg,
    });
  };

  const stepNormal = (delta: number) => {
    onChangeSlicePlane({
      ...slicePlane,
      position: [
        slicePlane.position[0],
        slicePlane.position[1] + delta,
        slicePlane.position[2],
      ],
    });
  };

  return (
    <div className="space-y-3 text-xs text-slate-200">
      <div className="rounded-xl border border-sky-400/25 bg-[#070e1c] p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="font-bold text-sky-300 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            Coordinate Reference Frame
          </div>
          <div className="flex gap-1">
            {(['m', 'cm'] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => onChangeReferenceFrame({ ...referenceFrame, units: u })}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                  referenceFrame.units === u
                    ? 'bg-sky-500/30 text-sky-200 border border-sky-400/50'
                    : 'bg-white/5 text-slate-400'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {(['xz', 'xy', 'yz'] as const).map((ori) => (
            <button
              key={ori}
              type="button"
              onClick={() => onChangeReferenceFrame({ ...referenceFrame, orientation: ori })}
              className={`py-1 rounded border text-[10px] font-semibold uppercase ${
                referenceFrame.orientation === ori
                  ? 'bg-sky-500/25 border-sky-400/50 text-sky-200'
                  : 'bg-[#060b16] border-white/10 text-slate-400'
              }`}
            >
              {ori === 'xz' ? 'Floor XZ' : ori === 'xy' ? 'Front XY' : 'Side YZ'}
            </button>
          ))}
        </div>

        {selectedObject && (
          <button
            type="button"
            onClick={() =>
              onChangeReferenceFrame({
                ...referenceFrame,
                origin: [...selectedObject.position],
              })
            }
            className="w-full py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-[11px] font-semibold text-sky-200"
          >
            Center Frame on {selectedObject.spec.name}
          </button>
        )}
      </div>

      {/* Quick Slice Plane Display Bar */}
      <div className="rounded-xl border border-amber-400/25 bg-[#070e1c] p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="font-bold text-amber-300 flex items-center gap-1.5">
            <Scissors className="w-3.5 h-3.5" />
            3D Slice Plane Controls
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => onChangeSlicePlane({ ...slicePlane, visible: !slicePlane.visible })}
              className={`px-2 py-1 rounded text-[10px] font-semibold flex items-center gap-1 ${
                slicePlane.visible
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/50'
                  : 'bg-white/5 text-slate-400 border border-white/10'
              }`}
            >
              {slicePlane.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              {slicePlane.visible ? 'Visible' : 'Hidden'}
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeSlicePlane({
                  ...slicePlane,
                  clipEnabled: !slicePlane.clipEnabled,
                  visible: !slicePlane.clipEnabled ? true : slicePlane.visible,
                })
              }
              className={`px-2 py-1 rounded text-[10px] font-semibold ${
                slicePlane.clipEnabled
                  ? 'bg-amber-500/30 text-amber-200 border border-amber-400/50'
                  : 'bg-white/5 text-slate-400 border border-white/10'
              }`}
            >
              {slicePlane.clipEnabled ? 'Cut 3D On' : 'Cut 3D Off'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={onAlignSliceToCamera}
            className="px-2.5 py-1 rounded bg-sky-500/20 border border-sky-400/40 text-[10px] font-semibold text-sky-200"
          >
            Align to 3D Camera
          </button>
          <button
            type="button"
            onClick={() => stepNormal(-0.25)}
            className="px-2 py-1 rounded bg-white/5 border border-white/10 text-[10px]"
          >
            −0.25m
          </button>
          <button
            type="button"
            onClick={() => stepNormal(0.25)}
            className="px-2 py-1 rounded bg-white/5 border border-white/10 text-[10px]"
          >
            +0.25m
          </button>
          <button
            type="button"
            onClick={onResetSlicePlane}
            className="px-2 py-1 rounded bg-white/5 border border-white/10 text-[10px] flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>

        <button
          type="button"
          onClick={() => setAdvancedOpen((o) => !o)}
          className="w-full flex items-center justify-between pt-2 border-t border-white/10 text-[11px] font-semibold text-slate-300"
        >
          Advanced Tilt, Line-Axis & Slab Depth
          {advancedOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {advancedOpen && (
          <div className="space-y-2.5 pt-1">
            <div className="grid grid-cols-3 gap-1.5">
              {(['X', 'Y', 'Z'] as const).map((lbl, idx) => (
                <label key={lbl} className="space-y-1 text-[10px] text-slate-400">
                  Pos {lbl}
                  <input
                    type="number"
                    step={0.2}
                    value={Number(slicePlane.position[idx].toFixed(2))}
                    onChange={(e) => {
                      const nextPos: Vec3Tuple = [...slicePlane.position];
                      nextPos[idx] = Number(e.target.value) || 0;
                      onChangeSlicePlane({ ...slicePlane, position: nextPos });
                    }}
                    className="w-full rounded bg-[#060b16] border border-white/15 px-2 py-1 font-mono-tabular text-slate-100"
                  />
                </label>
              ))}
            </div>

            {(['RX', 'RY', 'RZ'] as const).map((lbl, idx) => (
              <label key={lbl} className="block space-y-0.5 text-[10px] text-slate-400">
                <div className="flex justify-between font-mono-tabular">
                  <span>Euler {lbl}</span>
                  <span className="text-sky-300">{slicePlane.rotation[idx].toFixed(0)}°</span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={slicePlane.rotation[idx]}
                  onChange={(e) => setEulerRot(idx as 0 | 1 | 2, Number(e.target.value))}
                  className="cad-slider w-full"
                />
              </label>
            ))}

            <div className="pt-2 border-t border-white/10 space-y-1.5">
              <div className="flex justify-between text-[10px] text-amber-300 font-semibold">
                <span>Rotate Plane About Arbitrary Line</span>
                <span className="font-mono-tabular">{slicePlane.lineAngle.toFixed(0)}°</span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                step={1}
                value={slicePlane.lineAngle}
                onChange={(e) => applyLineRot(Number(e.target.value))}
                className="cad-slider amber w-full"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <label className="space-y-1 text-[10px] text-slate-400">
                Plane Size ({slicePlane.width}m)
                <input
                  type="range"
                  min={4}
                  max={18}
                  step={0.5}
                  value={slicePlane.width}
                  onChange={(e) => {
                    const w = Number(e.target.value);
                    onChangeSlicePlane({ ...slicePlane, width: w, height: Math.max(4, w * 0.78) });
                  }}
                  className="cad-slider w-full"
                />
              </label>
              <label className="space-y-1 text-[10px] text-slate-400">
                2D Slab Depth (±{slabHalfDepth.toFixed(2)}m)
                <input
                  type="range"
                  min={0.25}
                  max={3.0}
                  step={0.05}
                  value={slabHalfDepth}
                  onChange={(e) => onChangeSlabHalfDepth(Number(e.target.value))}
                  className="cad-slider amber w-full"
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
