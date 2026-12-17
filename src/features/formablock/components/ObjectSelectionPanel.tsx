import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, Plus, RotateCw, Search, Trash2, Upload } from 'lucide-react';
import {
  ObjectOverride,
  SceneObjectSpec,
  SHAPE_LABELS,
  ShapeKind,
  Vec3Tuple,
} from '../types/studio';
import { getDynamicShapeEquations } from '../engine/shapeEquations';
import {
  applyLineRotationToEulerPose,
  parse3DLineEquation,
} from '../engine/sliceMath';

interface ObjectSelectionPanelProps {
  objects: SceneObjectSpec[];
  overrides: Record<string, ObjectOverride>;
  selectedId: string | null;
  selectedIds: string[];
  onSelectObject: (id: string | null) => void;
  onToggleMultiSelect: (id: string) => void;
  onAddShape: (kind: ShapeKind) => void;
  onDeleteObject: (id: string) => void;
  onRestoreObjects: () => void;
  deletedCount: number;
  onUpdateOverride: (id: string, patch: Partial<ObjectOverride>) => void;
  onApplyLineRotation: (ids: string[], eq: string, angleDeg: number) => void;
}

const LINE_PRESETS = [
  { label: 'Y Axis', eq: 'x = 0, z = 0' },
  { label: 'X Axis', eq: 'y = 0, z = 0' },
  { label: 'Diagonal XZ', eq: 'x/1 = (y-0)/0 = z/1' },
  { label: '45° Tilted', eq: '(x-0)/1 = (y-0)/1 = z/0' },
];

export const ObjectSelectionPanel: React.FC<ObjectSelectionPanelProps> = ({
  objects,
  overrides,
  selectedId,
  selectedIds,
  onSelectObject,
  onToggleMultiSelect,
  onAddShape,
  onDeleteObject,
  onRestoreObjects,
  deletedCount,
  onUpdateOverride,
  onApplyLineRotation,
}) => {
  const [query, setQuery] = useState('');
  const [newShapeKind, setNewShapeKind] = useState<ShapeKind>('box');
  const [lineEq, setLineEq] = useState('x = 0, z = 0');
  const [lineAngleDeg, setLineAngleDeg] = useState(0);

  const filtered = useMemo(
    () => objects.filter((o) => o.name.toLowerCase().includes(query.toLowerCase())),
    [objects, query]
  );

  const selObj = useMemo(() => objects.find((o) => o.id === selectedId) || null, [objects, selectedId]);
  const parsedLine = useMemo(() => parse3DLineEquation(lineEq), [lineEq]);

  const activeEquations = useMemo(() => {
    if (!selObj) return null;
    const ov = overrides[selObj.id];
    const shapeParams = ov?.shapeParams || selObj.defaultParams || {};
    const pos: Vec3Tuple = ov?.absolutePosition || selObj.basePosition;
    return getDynamicShapeEquations(selObj.kind, shapeParams, selObj.dimensions, pos, ov?.customPath);
  }, [selObj, overrides]);

  const rotationTargets = selectedIds.length > 0 ? selectedIds : selectedId ? [selectedId] : [];

  const handlePreviewCommitRotation = (deg: number) => {
    setLineAngleDeg(deg);
    if (rotationTargets.length > 0 && parsedLine.valid) {
      onApplyLineRotation(rotationTargets, lineEq, deg);
    }
  };

  void applyLineRotationToEulerPose;
  void Upload;

  return (
    <div className="space-y-3 text-xs text-slate-200">
      {/* Search & New Object */}
      <div className="rounded-xl border border-slate-800 bg-[#080d1b] p-3 space-y-2">
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2 top-1.5" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter scene objects..."
              className="w-full pl-7 pr-2 py-1 rounded bg-slate-950 border border-slate-700 text-[11px]"
            />
          </div>
          {deletedCount > 0 && (
            <button
              type="button"
              onClick={onRestoreObjects}
              className="px-2 py-1 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] font-semibold"
            >
              Restore ({deletedCount})
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <select
            value={newShapeKind}
            onChange={(e) => setNewShapeKind(e.target.value as ShapeKind)}
            className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px]"
          >
            {(Object.keys(SHAPE_LABELS) as ShapeKind[]).map((k) => (
              <option key={k} value={k}>
                {SHAPE_LABELS[k]}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onAddShape(newShapeKind)}
            className="px-2.5 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-semibold flex items-center gap-1 text-[11px]"
          >
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </div>
      </div>

      {/* Objects List */}
      <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
        {filtered.map((o) => {
          const isSel = o.id === selectedId;
          const isMulti = selectedIds.includes(o.id);
          const vis = overrides[o.id]?.visible ?? o.visible;
          const color = overrides[o.id]?.colorOverride ?? o.material.color;
          return (
            <div
              key={o.id}
              className={`p-2 rounded-lg border flex items-center gap-2 ${
                isSel ? 'bg-cyan-500/15 border-cyan-400/50' : 'bg-slate-900/70 border-slate-800'
              }`}
            >
              <input
                type="checkbox"
                checked={isMulti}
                onChange={() => onToggleMultiSelect(o.id)}
                title="Multi-select for fixed-axis rotation"
              />
              <button
                type="button"
                onClick={() => onSelectObject(o.id)}
                className="flex-1 text-left min-w-0 flex items-center gap-2"
              >
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                <span className="font-semibold truncate text-[11px]">{o.name}</span>
                <span className="text-[9.5px] font-mono text-slate-400 ml-auto">{o.shapeKind}</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateOverride(o.id, { visible: !vis })}
                className="p-1 rounded hover:bg-slate-800 text-slate-400"
              >
                {vis ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => onDeleteObject(o.id)}
                className="p-1 rounded hover:bg-rose-500/20 text-rose-400"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Multi-Object Fixed-Axis 3D Line Rotation */}
      <div className="rounded-xl border border-violet-400/25 bg-[#080d1b] p-3 space-y-2">
        <div className="font-bold text-violet-300 flex items-center gap-1.5">
          <RotateCw className="w-3.5 h-3.5" />
          3D Line-Axis Rotation ({rotationTargets.length} selected)
        </div>
        <input
          value={lineEq}
          onChange={(e) => setLineEq(e.target.value)}
          placeholder="x = 0, z = 0 or (x-1)/1 = y/0 = z/1"
          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono text-[11px]"
        />
        <div className="flex flex-wrap gap-1">
          {LINE_PRESETS.map((lp) => (
            <button
              key={lp.label}
              type="button"
              onClick={() => setLineEq(lp.eq)}
              className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px]"
            >
              {lp.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="range"
            min={-180}
            max={180}
            step={5}
            value={lineAngleDeg}
            onChange={(e) => handlePreviewCommitRotation(Number(e.target.value))}
            className="flex-1 accent-violet-400"
          />
          <span className="font-mono text-[11px] w-11 text-right">{lineAngleDeg}°</span>
        </div>
        {!parsedLine.valid && (
          <div className="text-[10px] text-rose-400">{parsedLine.error || 'Invalid 3D line equation'}</div>
        )}
      </div>

      {/* Selected Object Color, Position & Dynamic Equations */}
      {selObj && (
        <div className="rounded-xl border border-slate-800 bg-[#080d1b] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-cyan-300">{selObj.name} Properties</span>
            <input
              type="color"
              value={overrides[selObj.id]?.colorOverride ?? selObj.material.color}
              onChange={(e) => onUpdateOverride(selObj.id, { colorOverride: e.target.value })}
              className="w-6 h-5 rounded bg-transparent border-0"
            />
          </div>

          <div className="grid grid-cols-3 gap-1 text-[10.5px]">
            {(['X', 'Y', 'Z'] as const).map((axis, idx) => {
              const cur =
                overrides[selObj.id]?.absolutePosition?.[idx] ??
                selObj.basePosition[idx] + (overrides[selObj.id]?.positionOffset?.[idx] ?? 0);
              return (
                <label key={axis} className="space-y-0.5">
                  <span className="text-slate-400">Pos {axis}</span>
                  <input
                    type="number"
                    step={0.2}
                    value={Number(cur.toFixed(2))}
                    onChange={(e) => {
                      const nextPos: Vec3Tuple = overrides[selObj.id]?.absolutePosition
                        ? [...(overrides[selObj.id]!.absolutePosition!)]
                        : [...selObj.basePosition];
                      nextPos[idx] = Number(e.target.value) || 0;
                      onUpdateOverride(selObj.id, { absolutePosition: nextPos });
                    }}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 font-mono"
                  />
                </label>
              );
            })}
          </div>

          {activeEquations && (
            <div className="pt-2 border-t border-slate-800 space-y-1 font-mono text-[10px] text-slate-300">
              <div className="font-sans font-bold text-slate-400 text-[10px]">Dynamic Surface &amp; Parametric Form</div>
              <div>{activeEquations.implicitEquation}</div>
              <div>{activeEquations.volumeFormula}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
