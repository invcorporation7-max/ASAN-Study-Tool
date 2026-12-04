import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Check,
  ChevronDown,
  ChevronRight,
  Crosshair,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sigma,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { evaluateObjectAtTime } from '../../engine/blockInterpreter';
import {
  resolveMotionCurveColor,
  sampleEasingCurvePoints,
} from '../../engine/motionEasing';
import {
  getDefaultShapeParams,
  getDynamicShapeEquations,
  getShapeParamFields,
  resolveDimensionsFromParams,
} from '../../engine/shapeEquations';
import { applyLineRotationToEulerPose } from '../../engine/sliceMath';
import {
  CoordDisplayMode,
  createMaterialParams,
  EASING_LABELS,
  EasingKind,
  EquationMode,
  FINISH_DEFAULTS,
  MaterialFinish,
  MaterialParams,
  MotionTrack,
  ObjectOverride,
  SceneObjectSpec,
  SHAPE_LABELS,
  ShapeKind,
  ShapeParams,
  Vec3Tuple,
} from '../../types/studio';

interface ObjectSelectionPanelProps {
  objects: SceneObjectSpec[];
  overrides: Record<string, ObjectOverride>;
  selectedId: string | null;
  onSelectObject: (id: string | null) => void;
  onUpdateOverride: (id: string, patch: ObjectOverride | null) => void;
  onCreateManualObject: (spec: SceneObjectSpec) => void;
  onDeleteObject: (id: string) => void;
  deletedCount: number;
  onRestoreDeleted: () => void;
  editingObjectId: string | null;
  onToggleEditMode: (id: string | null) => void;
  onDeleteAttachment: (objectId: string, attachmentId: string) => void;
  onClearAttachments: (objectId: string) => void;
  onFocusSelected: () => void;
  onSnapSliceToObject: (pos: Vec3Tuple) => void;
  showMotionCurves: boolean;
  simTime: number;
  compiledVars?: Record<string, number>;
  compiledArrays?: Record<string, number[]>;
  objectVariables?: Record<string, Record<string, number>>;
  coordMode?: CoordDisplayMode;
  onChangeCoordMode?: (mode: CoordDisplayMode) => void;
  activeViewFrameName?: string;
}

const EASING_OPTIONS: EasingKind[] = ['linear', 'ease-in', 'ease-out', 'bounce'];

const FINISH_LIST: { id: MaterialFinish; label: string }[] = [
  { id: 'anodized', label: 'Anodized' },
  { id: 'brushed_brass', label: 'Brass' },
  { id: 'matte_ceramic', label: 'Ceramic' },
  { id: 'frosted_glass', label: 'Glass' },
  { id: 'carbon', label: 'Carbon' },
];

const REGULAR_3D_SHAPES: ShapeKind[] = [
  'cube',
  'cuboid',
  'sphere',
  'hollow_sphere',
  'cylinder',
  'hollow_cylinder',
  'cone',
  'torus',
  'ellipsoid',
  'pyramid',
  'prism',
];

const LAMINA_2D_SHAPES: ShapeKind[] = [
  'circular_lamina',
  'disc',
  'ring',
  'rect_lamina',
  'triangle_lamina',
  'polygon_lamina',
  'ellipse_lamina',
];

const ASSEMBLY_SHAPES: ShapeKind[] = [
  'arch_module',
  'truss_column',
  'kinetic_ring',
  'crystal_prism',
  'stepped_tower',
  'helix_ribbon',
  'beveled_cube',
  'lathe_cylinder',
  'geodesic_sphere',
  'extruded_hex',
];

export const ObjectSelectionPanel: React.FC<ObjectSelectionPanelProps> = ({
  objects,
  overrides,
  selectedId,
  onSelectObject,
  onUpdateOverride,
  onCreateManualObject,
  onDeleteObject,
  deletedCount,
  onRestoreDeleted,
  editingObjectId,
  onToggleEditMode,
  onDeleteAttachment,
  onClearAttachments,
  onFocusSelected,
  onSnapSliceToObject,
  showMotionCurves,
  simTime,
  compiledVars = {},
  compiledArrays = {},
  objectVariables = {},
  coordMode = 'cartesian',
  onChangeCoordMode,
  activeViewFrameName = 'World',
}) => {
  const [query, setQuery] = useState('');
  const [showCreator, setShowCreator] = useState(false);
  const [showMotionSection, setShowMotionSection] = useState(true);
  const [showObjectVarsSection, setShowObjectVarsSection] = useState(true);
  const [newTrackKind, setNewTrackKind] = useState<MotionTrack['kind']>('wave');

  const objectRowRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (!selectedId) return;
    const row = objectRowRefs.current[selectedId];
    if (row) {
      row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selectedId]);

  // New Object Creator Form State
  const [newName, setNewName] = useState('');
  const [newKind, setNewKind] = useState<ShapeKind>('hollow_sphere');
  const [newParams, setNewParams] = useState<ShapeParams>(() => getDefaultShapeParams('hollow_sphere'));
  const [newPos, setNewPos] = useState<Vec3Tuple>([0, 0, 0]);
  const [newRotMode, setNewRotMode] = useState<'euler' | 'line'>('euler');
  const [newRotEuler, setNewRotEuler] = useState<Vec3Tuple>([0, 0, 0]);
  const [newLineP, setNewLineP] = useState<Vec3Tuple>([0, 0, 0]);
  const [newLineD, setNewLineD] = useState<Vec3Tuple>([1, 1, 0]);
  const [newLineAngle, setNewLineAngle] = useState<number>(35);
  const [newColor, setNewColor] = useState('#38bdf8');
  const [newFinish, setNewFinish] = useState<MaterialFinish>('anodized');

  const evaluated = useMemo(
    () => objects.map((spec) => evaluateObjectAtTime(spec, overrides[spec.id], simTime)),
    [objects, overrides, simTime]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return evaluated;
    return evaluated.filter(
      (ev) =>
        ev.spec.name.toLowerCase().includes(q) ||
        SHAPE_LABELS[ev.spec.shapeKind].toLowerCase().includes(q)
    );
  }, [evaluated, query]);

  const selected = useMemo(
    () => evaluated.find((ev) => ev.id === selectedId) || null,
    [evaluated, selectedId]
  );

  const selectedOverride = selected ? overrides[selected.id] || {} : {};

  // Live dynamic equation preview for the Creator form
  const creatorDims = useMemo(
    () => resolveDimensionsFromParams(newKind, newParams),
    [newKind, newParams]
  );
  const creatorEquationInfo = useMemo(
    () => getDynamicShapeEquations(newKind, newParams, creatorDims, newPos),
    [newKind, newParams, creatorDims, newPos]
  );

  // Live dynamic equation info for the currently selected object
  const selectedEquationInfo = useMemo(() => {
    if (!selected) return null;
    return getDynamicShapeEquations(
      selected.spec.shapeKind,
      selected.shapeParams,
      selected.spec.dimensions,
      selected.position,
      selected.spec.customPath
    );
  }, [selected]);

  const patchOverride = (id: string, patch: Partial<ObjectOverride>) => {
    const current = overrides[id] || {};
    onUpdateOverride(id, {
      ...current,
      ...patch,
      material: patch.material
        ? { ...(current.material || {}), ...patch.material }
        : current.material,
      shapeParams: patch.shapeParams
        ? { ...(current.shapeParams || {}), ...patch.shapeParams }
        : current.shapeParams,
      trackEasings: patch.trackEasings
        ? { ...(current.trackEasings || {}), ...patch.trackEasings }
        : current.trackEasings,
    });
  };

  const handleSetTrackEasing = (objectId: string, trackIdx: number, easing: EasingKind) => {
    patchOverride(objectId, { trackEasings: { [trackIdx]: easing } });
  };

  const handleSetDefaultEasing = (objectId: string, easing: EasingKind) => {
    const current = overrides[objectId] || {};
    const nextTrackEasings: Record<number, EasingKind> = {};
    if (selected) {
      selected.motionTracks.forEach((_, idx) => {
        nextTrackEasings[idx] = easing;
      });
    }
    onUpdateOverride(objectId, {
      ...current,
      defaultEasing: easing,
      trackEasings: nextTrackEasings,
    });
  };

  const handleAddQuickTrack = (objectId: string, kind: MotionTrack['kind']) => {
    const current = overrides[objectId] || {};
    const defaultEasing: EasingKind = current.defaultEasing || 'ease-in';
    const track: MotionTrack =
      kind === 'wave'
        ? {
            kind: 'wave',
            axis: 'y',
            speed: 0,
            amplitude: 0.65,
            frequency: 1.4,
            radius: 0,
            minScale: 1,
            maxScale: 1,
            phase: 0,
            easing: defaultEasing,
          }
        : kind === 'orbit'
          ? {
              kind: 'orbit',
              plane: 'xz',
              speed: 0.9,
              amplitude: 0,
              frequency: 0,
              radius: 1.8,
              minScale: 1,
              maxScale: 1,
              phase: 0,
              easing: defaultEasing,
            }
          : kind === 'pulse'
            ? {
                kind: 'pulse',
                speed: 1.8,
                amplitude: 0,
                frequency: 0,
                radius: 0,
                minScale: 0.78,
                maxScale: 1.25,
                phase: 0,
                easing: defaultEasing,
              }
            : {
                kind: 'rotate',
                axis: 'y',
                speed: 45,
                amplitude: 0,
                frequency: 0,
                radius: 0,
                minScale: 1,
                maxScale: 1,
                phase: 0,
                easing: defaultEasing,
              };
    onUpdateOverride(objectId, {
      ...current,
      extraMotionTracks: [...(current.extraMotionTracks || []), track],
      showMotionCurve: true,
    });
  };

  const handleRemoveExtraTrack = (objectId: string, extraIndex: number) => {
    const current = overrides[objectId] || {};
    const nextExtras = (current.extraMotionTracks || []).filter((_, i) => i !== extraIndex);
    onUpdateOverride(objectId, {
      ...current,
      extraMotionTracks: nextExtras,
    });
  };

  const setExactPosition = (axisIdx: 0 | 1 | 2, val: number) => {
    if (!selected) return;
    const nextAbs: Vec3Tuple = [...selected.position];
    nextAbs[axisIdx] = Number(val.toFixed(3));
    patchOverride(selected.id, { absolutePosition: nextAbs, positionOffset: undefined });
  };

  const setRotationAxis = (axisIdx: 0 | 1 | 2, targetDeg: number) => {
    if (!selected) return;
    const curOff: Vec3Tuple = selectedOverride.rotationOffset
      ? [...selectedOverride.rotationOffset]
      : [0, 0, 0];
    const diff = targetDeg - selected.rotation[axisIdx];
    curOff[axisIdx] = Number((curOff[axisIdx] + diff).toFixed(1));
    patchOverride(selected.id, { rotationOffset: curOff });
  };

  const setScaleAxis = (axisIdx: 0 | 1 | 2, targetScale: number) => {
    if (!selected) return;
    const curMult: Vec3Tuple = selectedOverride.scaleMultiplier
      ? [...selectedOverride.scaleMultiplier]
      : [1, 1, 1];
    const baseAxis = Math.max(0.05, selected.scale[axisIdx] / Math.max(0.05, curMult[axisIdx]));
    curMult[axisIdx] = Math.max(0.1, Number((targetScale / baseAxis).toFixed(3)));
    patchOverride(selected.id, { scaleMultiplier: curMult });
  };

  const updateMaterial = (matPatch: Partial<MaterialParams>) => {
    if (!selected) return;
    patchOverride(selected.id, { material: matPatch });
  };

  const handleSelectCreatorKind = (kind: ShapeKind) => {
    setNewKind(kind);
    setNewParams(getDefaultShapeParams(kind));
  };

  const handleSubmitNewObject = (e: React.FormEvent) => {
    e.preventDefault();
    const dims = resolveDimensionsFromParams(newKind, newParams);
    let finalPos: Vec3Tuple = [...newPos];
    let finalRot: Vec3Tuple = [...newRotEuler];

    if (newRotMode === 'line' && Math.abs(newLineAngle) > 1e-4) {
      const posed = applyLineRotationToEulerPose(
        finalPos,
        [0, 0, 0],
        newLineP,
        newLineD,
        newLineAngle
      );
      finalPos = posed.position;
      finalRot = posed.rotation;
    }

    const id = `manual_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const spec: SceneObjectSpec = {
      id,
      name: newName.trim() || `${SHAPE_LABELS[newKind]}`,
      source: 'manual',
      shapeKind: newKind,
      dimensions: dims,
      shapeParams: { ...newParams },
      basePosition: finalPos,
      baseRotation: finalRot,
      baseScale: [1, 1, 1],
      material: createMaterialParams(newColor, newFinish),
      motionTracks: [],
      visible: true,
    };

    onCreateManualObject(spec);
    setNewName('');
    setShowCreator(false);
  };

  const axisColors = ['text-rose-400', 'text-emerald-400', 'text-sky-400'];

  return (
    <div className="flex flex-col h-full min-h-0 gap-2.5 text-slate-200">
      {/* Search + New Object Button + Restore */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter objects..."
            className="w-full bg-[#070d19] border border-sky-500/20 rounded-md pl-8 pr-2 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowCreator((v) => !v)}
          className={`px-2.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
            showCreator
              ? 'bg-slate-700 text-slate-100'
              : 'bg-sky-600 hover:bg-sky-500 text-white'
          }`}
          title="Create a new 2D, 3D, or equation-defined shape"
        >
          {showCreator ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          {showCreator ? 'Close' : 'New Object'}
        </button>
        {deletedCount > 0 && (
          <button
            type="button"
            onClick={onRestoreDeleted}
            className="px-2 py-1.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-[11px] font-medium whitespace-nowrap shrink-0"
            title="Restore deleted procedural objects"
          >
            Restore ({deletedCount})
          </button>
        )}
      </div>

      {/* Inline New Object Creator Drawer */}
      {showCreator && (
        <form
          onSubmit={handleSubmitNewObject}
          className="rounded-lg border border-sky-400/35 bg-[#070e1c] p-2.5 space-y-2.5 max-h-[320px] overflow-y-auto studio-scroll shrink-0"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-sky-300">Create Regular / Equation Shape</span>
            <span className="text-[10px] font-mono-tabular text-slate-400">{SHAPE_LABELS[newKind]}</span>
          </div>

          {/* Name + Shape Type Picker */}
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Object name (optional)"
              className="bg-[#0b1426] border border-sky-500/25 rounded px-2 py-1 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
            <select
              value={newKind}
              onChange={(e) => handleSelectCreatorKind(e.target.value as ShapeKind)}
              className="bg-[#0b1426] border border-sky-500/25 rounded px-2 py-1 text-xs text-slate-100 focus:outline-none focus:border-sky-400"
            >
              <optgroup label="Regular 3D Shapes">
                {REGULAR_3D_SHAPES.map((k) => (
                  <option key={k} value={k}>
                    {SHAPE_LABELS[k]}
                  </option>
                ))}
              </optgroup>
              <optgroup label="2D Shapes & Laminas">
                {LAMINA_2D_SHAPES.map((k) => (
                  <option key={k} value={k}>
                    {SHAPE_LABELS[k]}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Equations & Curves">
                <option value="equation_shape">{SHAPE_LABELS.equation_shape}</option>
              </optgroup>
              <optgroup label="Architectural Assemblies">
                {ASSEMBLY_SHAPES.map((k) => (
                  <option key={k} value={k}>
                    {SHAPE_LABELS[k]}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          {/* Dynamic Defining Parameters for Selected Shape */}
          <div className="grid grid-cols-3 gap-1.5">
            {getShapeParamFields(newKind).map((f) => {
              const val = (newParams[f.key] as number | undefined) ?? f.min;
              return (
                <label
                  key={String(f.key)}
                  className="flex flex-col gap-0.5 bg-[#0b1426] border border-sky-500/20 rounded px-1.5 py-1"
                >
                  <span className="text-[10px] text-slate-400 truncate">{f.label}</span>
                  <input
                    type="number"
                    min={f.min}
                    max={f.max}
                    step={f.step}
                    value={val}
                    onChange={(e) =>
                      setNewParams((p) => ({
                        ...p,
                        [f.key]: parseFloat(e.target.value) || f.min,
                      }))
                    }
                    className="w-full bg-transparent text-xs font-mono-tabular text-slate-100 focus:outline-none"
                  />
                </label>
              );
            })}
          </div>

          {/* Hollow Sphere Cutaway Toggle */}
          {newKind === 'hollow_sphere' && (
            <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={newParams.cutaway !== false}
                onChange={(e) => setNewParams((p) => ({ ...p, cutaway: e.target.checked }))}
                className="accent-sky-500"
              />
              Show 270° cutaway so inner hollow cavity is visible
            </label>
          )}

          {/* Equation-Defined Shape Inputs */}
          {newKind === 'equation_shape' && (
            <div className="space-y-1.5 p-2 rounded bg-[#0a1224] border border-amber-500/25">
              <div className="flex items-center justify-between gap-2">
                <select
                  value={newParams.equationMode || 'explicit_2d'}
                  onChange={(e) =>
                    setNewParams((p) => ({
                      ...p,
                      equationMode: e.target.value as EquationMode,
                    }))
                  }
                  className="bg-[#070d19] border border-sky-500/25 rounded px-2 py-1 text-[11px] text-amber-200 flex-1"
                >
                  <option value="explicit_2d">Lines &amp; Curves: y = f(x) / x = c</option>
                  <option value="parametric_2d">2D Parametric: x(t), y(t)</option>
                  <option value="parametric_3d">3D Parametric: x(t), y(t), z(t)</option>
                </select>
                <label className="flex items-center gap-1 text-[10px] text-slate-300 whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={Boolean(newParams.closed)}
                    onChange={(e) => setNewParams((p) => ({ ...p, closed: e.target.checked }))}
                    className="accent-amber-500"
                  />
                  Fill Closed
                </label>
              </div>

              {(newParams.equationMode || 'explicit_2d') === 'explicit_2d' ? (
                <textarea
                  rows={2}
                  value={newParams.equationsText || ''}
                  onChange={(e) => setNewParams((p) => ({ ...p, equationsText: e.target.value }))}
                  placeholder="y = 0.5*x^2 - 1&#10;y = 1.2&#10;x = -2"
                  className="w-full bg-[#070d19] border border-sky-500/25 rounded px-2 py-1 text-[11px] font-mono-tabular text-sky-200 focus:outline-none focus:border-amber-400"
                />
              ) : (
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono-tabular text-rose-400 w-7">x(t)=</span>
                    <input
                      type="text"
                      value={newParams.eqX || ''}
                      onChange={(e) => setNewParams((p) => ({ ...p, eqX: e.target.value }))}
                      className="flex-1 bg-[#070d19] border border-sky-500/20 rounded px-1.5 py-0.5 text-[11px] font-mono-tabular text-slate-100"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono-tabular text-emerald-400 w-7">y(t)=</span>
                    <input
                      type="text"
                      value={newParams.eqY || ''}
                      onChange={(e) => setNewParams((p) => ({ ...p, eqY: e.target.value }))}
                      className="flex-1 bg-[#070d19] border border-sky-500/20 rounded px-1.5 py-0.5 text-[11px] font-mono-tabular text-slate-100"
                    />
                  </div>
                  {newParams.equationMode === 'parametric_3d' && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-mono-tabular text-sky-400 w-7">z(t)=</span>
                      <input
                        type="text"
                        value={newParams.eqZ || ''}
                        onChange={(e) => setNewParams((p) => ({ ...p, eqZ: e.target.value }))}
                        className="flex-1 bg-[#070d19] border border-sky-500/20 rounded px-1.5 py-0.5 text-[11px] font-mono-tabular text-slate-100"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Live Dynamic Equation Preview */}
          <div className="px-2 py-1.5 rounded bg-[#060b16] border border-sky-500/25 space-y-0.5">
            <div className="text-[10px] font-semibold text-amber-300 flex items-center gap-1">
              <Sigma className="w-3 h-3" />
              Live Dynamic Equation
            </div>
            {creatorEquationInfo.equations.map((eq, i) => (
              <div key={i} className="text-[10px] font-mono-tabular text-sky-200 break-words">
                {eq}
              </div>
            ))}
            <div className="text-[10px] font-mono-tabular text-slate-400">{creatorEquationInfo.metrics}</div>
          </div>

          {/* Defined Position (X, Y, Z) */}
          <div className="space-y-1">
            <div className="text-[10px] font-semibold text-sky-300">Position (m)</div>
            <div className="grid grid-cols-3 gap-1.5">
              {([0, 1, 2] as const).map((idx) => (
                <div
                  key={`np_${idx}`}
                  className="flex items-center bg-[#0b1426] border border-sky-500/20 rounded px-1.5 py-1"
                >
                  <span className={`text-[10px] font-mono-tabular mr-1 ${axisColors[idx]}`}>
                    {['X', 'Y', 'Z'][idx]}
                  </span>
                  <input
                    type="number"
                    step={0.2}
                    value={newPos[idx]}
                    onChange={(e) => {
                      const next: Vec3Tuple = [...newPos];
                      next[idx] = parseFloat(e.target.value) || 0;
                      setNewPos(next);
                    }}
                    className="w-full bg-transparent text-xs font-mono-tabular text-right text-slate-100 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Defined Rotation: Euler OR About Any Defined Line */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-sky-300">Rotation</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setNewRotMode('euler')}
                  className={`px-1.5 py-0.5 rounded text-[10px] ${
                    newRotMode === 'euler' ? 'bg-sky-600 text-white' : 'bg-[#0b1426] text-slate-400'
                  }`}
                >
                  Euler XYZ
                </button>
                <button
                  type="button"
                  onClick={() => setNewRotMode('line')}
                  className={`px-1.5 py-0.5 rounded text-[10px] ${
                    newRotMode === 'line' ? 'bg-amber-500 text-slate-950 font-semibold' : 'bg-[#0b1426] text-slate-400'
                  }`}
                >
                  About Any Line
                </button>
              </div>
            </div>

            {newRotMode === 'euler' ? (
              <div className="grid grid-cols-3 gap-1.5">
                {([0, 1, 2] as const).map((idx) => (
                  <div
                    key={`nr_${idx}`}
                    className="flex items-center bg-[#0b1426] border border-sky-500/20 rounded px-1.5 py-1"
                  >
                    <span className={`text-[10px] font-mono-tabular mr-1 ${axisColors[idx]}`}>
                      {['RX', 'RY', 'RZ'][idx]}
                    </span>
                    <input
                      type="number"
                      step={5}
                      value={newRotEuler[idx]}
                      onChange={(e) => {
                        const next: Vec3Tuple = [...newRotEuler];
                        next[idx] = parseFloat(e.target.value) || 0;
                        setNewRotEuler(next);
                      }}
                      className="w-full bg-transparent text-xs font-mono-tabular text-right text-slate-100 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-1.5 p-1.5 rounded bg-[#0a1224] border border-amber-500/25">
                <div className="grid grid-cols-3 gap-1">
                  {([0, 1, 2] as const).map((idx) => (
                    <div key={`lp_${idx}`} className="flex items-center bg-[#070d19] rounded px-1 py-0.5">
                      <span className="text-[9px] text-amber-300 font-mono-tabular mr-1">
                        {['Px', 'Py', 'Pz'][idx]}
                      </span>
                      <input
                        type="number"
                        step={0.2}
                        value={newLineP[idx]}
                        onChange={(e) => {
                          const next: Vec3Tuple = [...newLineP];
                          next[idx] = parseFloat(e.target.value) || 0;
                          setNewLineP(next);
                        }}
                        className="w-full bg-transparent text-[11px] font-mono-tabular text-right text-slate-100 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {([0, 1, 2] as const).map((idx) => (
                    <div key={`ld_${idx}`} className="flex items-center bg-[#070d19] rounded px-1 py-0.5">
                      <span className="text-[9px] text-sky-300 font-mono-tabular mr-1">
                        {['Dx', 'Dy', 'Dz'][idx]}
                      </span>
                      <input
                        type="number"
                        step={0.2}
                        value={newLineD[idx]}
                        onChange={(e) => {
                          const next: Vec3Tuple = [...newLineD];
                          next[idx] = parseFloat(e.target.value) || 0;
                          setNewLineD(next);
                        }}
                        className="w-full bg-transparent text-[11px] font-mono-tabular text-right text-slate-100 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-amber-300 font-mono-tabular">Angle θ°</span>
                  <input
                    type="number"
                    step={5}
                    value={newLineAngle}
                    onChange={(e) => setNewLineAngle(parseFloat(e.target.value) || 0)}
                    className="w-20 bg-[#070d19] border border-amber-500/30 rounded px-1.5 py-0.5 text-[11px] font-mono-tabular text-right text-amber-200"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Color, Finish & Create Submit */}
          <div className="flex items-center gap-2 pt-1">
            <input
              type="color"
              value={newColor}
              onChange={(e) => setNewColor(e.target.value)}
              className="w-7 h-7 rounded cursor-pointer bg-transparent border border-white/25"
            />
            <select
              value={newFinish}
              onChange={(e) => setNewFinish(e.target.value as MaterialFinish)}
              className="flex-1 bg-[#0b1426] border border-sky-500/25 rounded px-2 py-1 text-xs text-slate-100"
            >
              {FINISH_LIST.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold whitespace-nowrap"
            >
              Create Object
            </button>
          </div>
        </form>
      )}

      {/* Scene Objects List */}
      <div className="max-h-[165px] sm:max-h-[190px] overflow-y-auto studio-scroll rounded-lg border border-sky-500/20 bg-[#070d19] divide-y divide-sky-500/10 shrink-0">
        {filtered.length === 0 ? (
          <div className="p-4 text-center text-xs text-slate-500">No matching 3D objects</div>
        ) : (
          filtered.map((ev) => {
            const isSel = ev.id === selectedId;
            const isEditing = ev.id === editingObjectId;
            const attCount = ev.spec.attachments?.length || 0;
            return (
              <div
                key={ev.id}
                ref={(el) => {
                  objectRowRefs.current[ev.id] = el;
                }}
                onClick={() => onSelectObject(ev.id)}
                className={`flex items-center gap-1.5 px-2 py-1.5 cursor-pointer transition-colors ${
                  isEditing
                    ? 'bg-amber-500/18 text-white'
                    : isSel
                      ? 'bg-sky-500/18 text-white'
                      : 'hover:bg-white/[0.04] text-slate-300'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0 border border-white/20"
                  style={{ backgroundColor: ev.material.color }}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium truncate flex items-center gap-1.5">
                    <span className="truncate">{ev.spec.name}</span>
                    {attCount > 0 && (
                      <span className="text-[9px] text-amber-300 font-mono-tabular shrink-0">
                        +{attCount}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono-tabular truncate">
                    {SHAPE_LABELS[ev.spec.shapeKind]} · {ev.spec.source}
                  </div>
                </div>

                {/* Isolated 3D Edit Mode Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleEditMode(isEditing ? null : ev.id);
                  }}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold flex items-center gap-0.5 shrink-0 transition-colors ${
                    isEditing
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-[#10192b] hover:bg-amber-500/25 text-amber-300 border border-amber-500/25'
                  }`}
                  title={isEditing ? 'Exit isolated 3D Edit Mode' : 'Isolate object in 3D Edit Mode'}
                >
                  {isEditing ? <Check className="w-3 h-3" /> : <Pencil className="w-2.5 h-2.5" />}
                  {isEditing ? 'Done' : 'Edit 3D'}
                </button>

                {/* Visibility Toggle */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    patchOverride(ev.id, { visible: !ev.visible });
                  }}
                  className={`p-1 rounded hover:bg-white/10 shrink-0 ${
                    ev.visible ? 'text-slate-300' : 'text-slate-600'
                  }`}
                  title={ev.visible ? 'Hide object' : 'Show object'}
                >
                  {ev.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>

                {/* Delete ANY Object */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteObject(ev.id);
                  }}
                  className="p-1 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 shrink-0"
                  title="Delete object from scene"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Selected Object Inspector */}
      {selected ? (
        <div className="flex-1 min-h-0 overflow-y-auto studio-scroll pr-1 space-y-3 border-t border-sky-500/15 pt-2.5 pb-4">
          {/* Selected Header & Quick Actions */}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{selected.spec.name}</div>
              <div className="text-[10px] text-slate-400 font-mono-tabular">
                {SHAPE_LABELS[selected.spec.shapeKind]}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onToggleEditMode(editingObjectId === selected.id ? null : selected.id)}
                className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap ${
                  editingObjectId === selected.id
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                }`}
                title="Isolate this object in 3D and edit its cross-section with shapes or ink"
              >
                {editingObjectId === selected.id ? (
                  <>
                    <Check className="w-3 h-3" />
                    Done
                  </>
                ) : (
                  <>
                    <Pencil className="w-3 h-3" />
                    Edit 3D
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onFocusSelected}
                className="p-1.5 rounded bg-[#10192b] hover:bg-sky-600/30 border border-sky-500/20 text-sky-300"
                title="Focus 3D Camera on object"
              >
                <Crosshair className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onSnapSliceToObject(selected.position)}
                className="p-1.5 rounded bg-[#10192b] hover:bg-amber-500/25 border border-amber-500/25 text-amber-300"
                title="Move Slice Plane to this object"
              >
                <Target className="w-3.5 h-3.5" />
              </button>
              {selected.hasOverride && (
                <button
                  type="button"
                  onClick={() => onUpdateOverride(selected.id, null)}
                  className="p-1.5 rounded bg-[#10192b] hover:bg-white/10 border border-slate-700 text-slate-300"
                  title="Reset manual overrides"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onDeleteObject(selected.id)}
                className="p-1.5 rounded bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/30 text-rose-300"
                title="Delete object"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Live Dynamic Shape Equation(s) Card */}
          {selectedEquationInfo && (
            <div className="p-2 rounded-lg bg-[#070d19] border border-sky-500/25 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-amber-300">
                <span className="flex items-center gap-1">
                  <Sigma className="w-3.5 h-3.5" />
                  Dynamic Equation(s)
                </span>
                <span className="text-[10px] font-normal text-slate-400">
                  {selectedEquationInfo.title}
                </span>
              </div>
              {selectedEquationInfo.equations.map((eq, idx) => (
                <div
                  key={idx}
                  className="text-[11px] font-mono-tabular text-sky-200 bg-[#0a1326] px-2 py-1 rounded break-words"
                >
                  {eq}
                </div>
              ))}
              <div className="text-[10px] font-mono-tabular text-slate-400">
                {selectedEquationInfo.metrics}
              </div>
            </div>
          )}

          {/* Live Shape Parameters Editor */}
          {selected.spec.shapeKind !== 'custom_extrude' && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-sky-300">Shape Parameters</div>
              <div className="grid grid-cols-3 gap-1.5">
                {getShapeParamFields(selected.spec.shapeKind).map((f) => {
                  const val = (selected.shapeParams[f.key] as number | undefined) ?? f.min;
                  return (
                    <label
                      key={`sp_${String(f.key)}`}
                      className="flex flex-col gap-0.5 bg-[#070d19] border border-sky-500/20 rounded px-1.5 py-1"
                    >
                      <span className="text-[10px] text-slate-400 truncate">{f.label}</span>
                      <input
                        type="number"
                        min={f.min}
                        max={f.max}
                        step={f.step}
                        value={Number(val.toFixed(2))}
                        onChange={(e) =>
                          patchOverride(selected.id, {
                            shapeParams: { [f.key]: parseFloat(e.target.value) || f.min },
                          })
                        }
                        className="w-full bg-transparent text-xs font-mono-tabular text-slate-100 focus:outline-none"
                      />
                    </label>
                  );
                })}
              </div>

              {selected.spec.shapeKind === 'hollow_sphere' && (
                <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={selected.shapeParams.cutaway !== false}
                    onChange={(e) =>
                      patchOverride(selected.id, { shapeParams: { cutaway: e.target.checked } })
                    }
                    className="accent-sky-500"
                  />
                  270° cutaway shell view
                </label>
              )}

              {selected.spec.shapeKind === 'equation_shape' && (
                <div className="space-y-1.5 pt-1">
                  {(selected.shapeParams.equationMode || 'explicit_2d') === 'explicit_2d' ? (
                    <textarea
                      rows={2}
                      value={selected.shapeParams.equationsText || ''}
                      onChange={(e) =>
                        patchOverride(selected.id, {
                          shapeParams: { equationsText: e.target.value },
                        })
                      }
                      className="w-full bg-[#070d19] border border-sky-500/25 rounded px-2 py-1 text-[11px] font-mono-tabular text-sky-200 focus:outline-none focus:border-amber-400"
                    />
                  ) : (
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono-tabular text-rose-400 w-7">x(t)=</span>
                        <input
                          type="text"
                          value={selected.shapeParams.eqX || ''}
                          onChange={(e) =>
                            patchOverride(selected.id, { shapeParams: { eqX: e.target.value } })
                          }
                          className="flex-1 bg-[#070d19] border border-sky-500/20 rounded px-1.5 py-0.5 text-[11px] font-mono-tabular text-slate-100"
                        />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono-tabular text-emerald-400 w-7">y(t)=</span>
                        <input
                          type="text"
                          value={selected.shapeParams.eqY || ''}
                          onChange={(e) =>
                            patchOverride(selected.id, { shapeParams: { eqY: e.target.value } })
                          }
                          className="flex-1 bg-[#070d19] border border-sky-500/20 rounded px-1.5 py-0.5 text-[11px] font-mono-tabular text-slate-100"
                        />
                      </div>
                      {selected.shapeParams.equationMode === 'parametric_3d' && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono-tabular text-sky-400 w-7">z(t)=</span>
                          <input
                            type="text"
                            value={selected.shapeParams.eqZ || ''}
                            onChange={(e) =>
                              patchOverride(selected.id, { shapeParams: { eqZ: e.target.value } })
                            }
                            className="flex-1 bg-[#070d19] border border-sky-500/20 rounded px-1.5 py-0.5 text-[11px] font-mono-tabular text-slate-100"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 3D Edit Mode Attachments List (2D Line Inks, 3D Tube Inks, Stamped Shapes) */}
          {selected.spec.attachments && selected.spec.attachments.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-sky-500/15">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-amber-300">
                  3D Edit Attachments ({selected.spec.attachments.length})
                </span>
                <button
                  type="button"
                  onClick={() => onClearAttachments(selected.id)}
                  className="text-[10px] text-rose-400 hover:text-rose-300"
                >
                  Clear All
                </button>
              </div>
              <div className="space-y-1 max-h-28 overflow-y-auto studio-scroll pr-0.5">
                {selected.spec.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#070d19] border border-sky-500/15 text-[11px]"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: att.color }}
                      />
                      <span className="truncate text-slate-200">{att.label}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteAttachment(selected.id, att.id)}
                      className="text-slate-500 hover:text-rose-300 shrink-0"
                      title="Remove attachment"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Live Object View State & Object Variables */}
          {(() => {
            const pos = selected.position;
            const rot = selected.rotation;
            const rVal = Math.hypot(pos[0], pos[1], pos[2]);
            const thetaDeg = (Math.atan2(pos[2], pos[0]) * 180) / Math.PI;
            const phiDeg =
              rVal > 1e-5
                ? (Math.acos(Math.max(-1, Math.min(1, pos[1] / rVal))) * 180) / Math.PI
                : 0;

            const scopedVars = objectVariables[selected.id] || {};
            const liveObjVars: Record<string, number> = {
              t: Number(simTime.toFixed(3)),
              x: Number(pos[0].toFixed(3)),
              y: Number(pos[1].toFixed(3)),
              z: Number(pos[2].toFixed(3)),
              ...scopedVars,
            };
            // Ensure x,y,z reflect current animated/evaluated coordinates even at simTime > 0
            liveObjVars.x = Number(pos[0].toFixed(3));
            liveObjVars.y = Number(pos[1].toFixed(3));
            liveObjVars.z = Number(pos[2].toFixed(3));

            const scopedKeys = new Set(Object.keys(liveObjVars));
            const sharedVars = Object.entries(compiledVars).filter(
              ([k]) => !scopedKeys.has(k) && k !== 'time'
            );
            const sharedArrays = Object.entries(compiledArrays);

            return (
              <div className="pt-2 border-t border-sky-500/15 space-y-2">
                <button
                  type="button"
                  onClick={() => setShowObjectVarsSection((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 text-left group"
                  title="Toggle Object View State & Live Variables"
                >
                  <span className="text-[11px] font-semibold text-fuchsia-300 flex items-center gap-1.5">
                    {showObjectVarsSection ? (
                      <ChevronDown className="w-3.5 h-3.5 text-fuchsia-400" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    )}
                    Object View State &amp; Variables
                  </span>
                  <span className="text-[10px] font-mono-tabular text-slate-400 group-hover:text-slate-200">
                    {Object.keys(liveObjVars).length + sharedVars.length} vars ·{' '}
                    {showObjectVarsSection ? 'Hide' : 'Show'}
                  </span>
                </button>

                {showObjectVarsSection && (
                  <div className="p-2.5 rounded-lg bg-[#080d1b] border border-fuchsia-500/25 space-y-2 text-[10.5px] font-mono-tabular">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-[10px] text-slate-400">
                        View Frame: <span className="text-violet-300">{activeViewFrameName}</span>
                      </span>
                      {onChangeCoordMode && (
                        <div className="inline-flex items-center gap-0.5 p-0.5 rounded bg-[#050914] border border-white/10 text-[9.5px]">
                          {(
                            [
                              { id: 'cartesian', label: 'x,y,z' },
                              { id: 'vector', label: 'î,ĵ,k̂' },
                              { id: 'polar', label: 'r,θ,φ' },
                            ] as const
                          ).map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => onChangeCoordMode(m.id)}
                              className={`px-1.5 py-0.5 rounded font-semibold transition-colors ${
                                coordMode === m.id
                                  ? 'bg-sky-600 text-white'
                                  : 'text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Explicit Formatted State Readouts */}
                    <div className="space-y-1 bg-[#050913] rounded border border-sky-500/20 px-2 py-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400">Cartesian:</span>
                        <span className="text-slate-100">
                          <span className="text-rose-300">x:</span> {pos[0].toFixed(2)}m ·{' '}
                          <span className="text-emerald-300">y:</span> {pos[1].toFixed(2)}m ·{' '}
                          <span className="text-sky-300">z:</span> {pos[2].toFixed(2)}m
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400">Vector r⃗:</span>
                        <span className="text-slate-100">
                          {pos[0].toFixed(2)} <span className="text-rose-300">î</span>{' '}
                          {pos[1] >= 0 ? '+' : '-'} {Math.abs(pos[1]).toFixed(2)}{' '}
                          <span className="text-emerald-300">ĵ</span> {pos[2] >= 0 ? '+' : '-'}{' '}
                          {Math.abs(pos[2]).toFixed(2)} <span className="text-sky-300">k̂</span>
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400">Polar:</span>
                        <span className="text-slate-100">
                          <span className="text-amber-300">r:</span> {rVal.toFixed(2)}m ·{' '}
                          <span className="text-sky-300">θ:</span> {thetaDeg.toFixed(1)}° ·{' '}
                          <span className="text-emerald-300">φ:</span> {phiDeg.toFixed(1)}°
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400">Euler °:</span>
                        <span className="text-slate-200">
                          <span className="text-rose-300">rx:</span>{' '}
                          {(((rot[0] % 360) + 540) % 360 - 180).toFixed(1)}° ·{' '}
                          <span className="text-emerald-300">ry:</span>{' '}
                          {(((rot[1] % 360) + 540) % 360 - 180).toFixed(1)}° ·{' '}
                          <span className="text-sky-300">rz:</span>{' '}
                          {(((rot[2] % 360) + 540) % 360 - 180).toFixed(1)}°
                        </span>
                      </div>
                    </div>

                    {/* Object-Scoped & Captured Variables */}
                    <div className="space-y-1">
                      <div className="text-[10px] font-semibold text-fuchsia-300 font-sans">
                        Object Variables
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {Object.entries(liveObjVars).map(([k, v]) => (
                          <span
                            key={`ov_${k}`}
                            className={`px-1.5 py-0.5 rounded border text-[10px] ${
                              k === 't'
                                ? 'bg-sky-950/70 border-sky-400/35 text-sky-200'
                                : k === 'x' || k.endsWith('_x')
                                  ? 'bg-rose-950/45 border-rose-400/35 text-rose-200'
                                  : k === 'y' || k.endsWith('_y')
                                    ? 'bg-emerald-950/45 border-emerald-400/35 text-emerald-200'
                                    : k === 'z' || k.endsWith('_z')
                                      ? 'bg-sky-950/55 border-sky-400/35 text-sky-200'
                                      : 'bg-fuchsia-950/60 border-fuchsia-400/35 text-fuchsia-100'
                            }`}
                          >
                            {k}: {Number.isFinite(v) ? Number(v.toFixed(3)) : String(v)}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Shared Block Script Variables & Arrays */}
                    {(sharedVars.length > 0 || sharedArrays.length > 0) && (
                      <div className="space-y-1 pt-1 border-t border-white/10">
                        <div className="text-[10px] font-semibold text-slate-400 font-sans">
                          Shared Script Variables &amp; Arrays
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {sharedVars.map(([k, v]) => (
                            <span
                              key={`gv_${k}`}
                              className="px-1.5 py-0.5 rounded bg-slate-900 border border-white/15 text-slate-200 text-[10px]"
                            >
                              {k}: {Number.isFinite(v) ? Number(v.toFixed(3)) : String(v)}
                            </span>
                          ))}
                          {sharedArrays.map(([k, arr]) => (
                            <span
                              key={`ga_${k}`}
                              className="px-1.5 py-0.5 rounded bg-sky-950/50 border border-sky-400/25 text-sky-200 text-[10px]"
                            >
                              {k} = [{arr.map((n) => Number(n.toFixed(2))).join(', ')}]
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Precise Transform: Position, Rotation, Scale */}
          <div className="space-y-2 pt-2 border-t border-sky-500/15">
            <div className="text-[11px] font-semibold text-sky-300">
              Cartesian Position (x, y, z in m)
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {([0, 1, 2] as const).map((idx) => (
                <div
                  key={`p_${idx}`}
                  className="flex items-center bg-[#070d19] border border-sky-500/20 rounded px-1.5 py-1"
                >
                  <span className={`text-[10px] font-mono-tabular mr-1 ${axisColors[idx]}`}>
                    {['x:', 'y:', 'z:'][idx]}
                  </span>
                  <input
                    type="number"
                    step={0.1}
                    value={Number(selected.position[idx].toFixed(2))}
                    onChange={(e) => setExactPosition(idx, parseFloat(e.target.value) || 0)}
                    className="w-full bg-transparent text-xs font-mono-tabular text-right text-slate-100 focus:outline-none"
                  />
                  <span className="text-[9.5px] font-mono-tabular text-slate-500 ml-0.5">m</span>
                </div>
              ))}
            </div>

            <div className="text-[11px] font-semibold text-sky-300 pt-1">
              Rotation State (rx, ry, rz in °)
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {([0, 1, 2] as const).map((idx) => (
                <div
                  key={`r_${idx}`}
                  className="flex items-center bg-[#070d19] border border-sky-500/20 rounded px-1.5 py-1"
                >
                  <span className={`text-[10px] font-mono-tabular mr-1 ${axisColors[idx]}`}>
                    {['rx:', 'ry:', 'rz:'][idx]}
                  </span>
                  <input
                    type="number"
                    step={5}
                    value={Number((((selected.rotation[idx] % 360) + 540) % 360 - 180).toFixed(1))}
                    onChange={(e) => setRotationAxis(idx, parseFloat(e.target.value) || 0)}
                    className="w-full bg-transparent text-xs font-mono-tabular text-right text-slate-100 focus:outline-none"
                  />
                  <span className="text-[9.5px] font-mono-tabular text-slate-500 ml-0.5">°</span>
                </div>
              ))}
            </div>

            <div className="text-[11px] font-semibold text-sky-300 pt-1">
              Scale Factor (sx, sy, sz)
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {([0, 1, 2] as const).map((idx) => (
                <div
                  key={`s_${idx}`}
                  className="flex items-center bg-[#070d19] border border-sky-500/20 rounded px-1.5 py-1"
                >
                  <span className={`text-[10px] font-mono-tabular mr-1 ${axisColors[idx]}`}>
                    {['sx:', 'sy:', 'sz:'][idx]}
                  </span>
                  <input
                    type="number"
                    step={0.1}
                    min={0.1}
                    value={Number(selected.scale[idx].toFixed(2))}
                    onChange={(e) => setScaleAxis(idx, Math.max(0.1, parseFloat(e.target.value) || 1))}
                    className="w-full bg-transparent text-xs font-mono-tabular text-right text-slate-100 focus:outline-none"
                  />
                  <span className="text-[9.5px] font-mono-tabular text-slate-500 ml-0.5">×</span>
                </div>
              ))}
            </div>
          </div>

          {/* Optionally Viewable Motion Interpolation & Dotted Motion Curve Section */}
          <div className="pt-2 border-t border-sky-500/15 space-y-2">
            <button
              type="button"
              onClick={() => setShowMotionSection((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-left group"
              title="Toggle Motion Interpolation section"
            >
              <span className="text-[11px] font-semibold text-sky-300 flex items-center gap-1.5">
                {showMotionSection ? (
                  <ChevronDown className="w-3.5 h-3.5 text-sky-400" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                )}
                <Activity className="w-3.5 h-3.5 text-amber-400" />
                Motion Interpolation
              </span>
              <span className="text-[10px] font-mono-tabular text-slate-400 group-hover:text-slate-200">
                {selected.motionTracks.length} track{selected.motionTracks.length === 1 ? '' : 's'} ·{' '}
                {showMotionSection ? 'Hide' : 'Show'}
              </span>
            </button>

            {showMotionSection && (() => {
              const selectedObjIndex = evaluated.findIndex((x) => x.id === selected.id);
              const activeDefaultEasing: EasingKind =
                selectedOverride.defaultEasing ||
                selected.motionTracks[0]?.easing ||
                'linear';
              const curvePts = sampleEasingCurvePoints(activeDefaultEasing, 36);
              const curveColor = resolveMotionCurveColor(
                selected.spec,
                selectedOverride,
                Math.max(0, selectedObjIndex)
              );
              const isCurveVisible =
                selectedOverride.showMotionCurve !== undefined
                  ? selectedOverride.showMotionCurve
                  : showMotionCurves;

              return (
                <div className="p-2.5 rounded-lg bg-[#070d19] border border-sky-500/20 space-y-2.5">
                  {/* Per-object Dotted Motion Curve toggle + color picker */}
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-[11px] text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isCurveVisible}
                        onChange={(e) =>
                          patchOverride(selected.id, { showMotionCurve: e.target.checked })
                        }
                        className="accent-amber-500 rounded"
                      />
                      <span>Dotted Motion Curve</span>
                    </label>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-slate-400">Path</span>
                      <input
                        type="color"
                        value={curveColor}
                        onChange={(e) =>
                          patchOverride(selected.id, { motionCurveColor: e.target.value })
                        }
                        className="w-5 h-4 rounded cursor-pointer bg-transparent border border-white/25"
                        title="Customize dotted motion curve color for this object"
                      />
                    </div>
                  </div>

                  {/* Quick Easing Function Selector Buttons */}
                  <div className="space-y-1">
                    <div className="text-[10px] text-slate-400">
                      Apply Easing Function to Object Tracks
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {EASING_OPTIONS.map((ez) => (
                        <button
                          key={ez}
                          type="button"
                          onClick={() => handleSetDefaultEasing(selected.id, ez)}
                          className={`px-1.5 py-1 rounded text-[10px] font-semibold transition-colors whitespace-nowrap ${
                            activeDefaultEasing === ez
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-[#0c1527] text-slate-300 hover:bg-[#14213d] border border-sky-500/20'
                          }`}
                        >
                          {EASING_LABELS[ez]}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Miniature Live Easing Curve SVG Plot */}
                  <div className="rounded bg-[#050a14] border border-sky-500/15 px-2 py-1.5 flex items-center gap-2.5">
                    <svg width="92" height="44" viewBox="0 0 92 44" className="shrink-0">
                      <line x1="6" y1="38" x2="86" y2="38" stroke="rgba(148,163,184,0.25)" strokeWidth="1" />
                      <line x1="6" y1="6" x2="6" y2="38" stroke="rgba(148,163,184,0.25)" strokeWidth="1" />
                      <line
                        x1="6"
                        y1="38"
                        x2="86"
                        y2="6"
                        stroke="rgba(56,189,248,0.2)"
                        strokeWidth="1"
                        strokeDasharray="2 3"
                      />
                      <polyline
                        fill="none"
                        stroke={curveColor}
                        strokeWidth="2"
                        strokeDasharray="3 2.5"
                        strokeLinecap="round"
                        points={curvePts
                          .map(([t, y]) => `${(6 + t * 80).toFixed(1)},${(38 - y * 32).toFixed(1)}`)
                          .join(' ')}
                      />
                    </svg>
                    <div className="min-w-0 text-[10px] space-y-0.5">
                      <div className="font-semibold text-amber-300">
                        {EASING_LABELS[activeDefaultEasing]} Interpolation
                      </div>
                      <div className="text-slate-400 leading-tight">
                        {activeDefaultEasing === 'linear' && 'Constant velocity harmonic cycle.'}
                        {activeDefaultEasing === 'ease-in' && 'Slow start, cubic acceleration.'}
                        {activeDefaultEasing === 'ease-out' && 'Fast launch, smooth cubic landing.'}
                        {activeDefaultEasing === 'bounce' && 'Elastic impact rebounds at cycle end.'}
                      </div>
                    </div>
                  </div>

                  {/* Individual Animation Tracks & Per-Track Easing Dropdowns */}
                  {selected.motionTracks.length > 0 ? (
                    <div className="space-y-1">
                      <div className="text-[10px] text-slate-400">Per-Track Easing</div>
                      {selected.motionTracks.map((tr, idx) => {
                        const isExtra = idx >= selected.spec.motionTracks.length;
                        const extraIdx = idx - selected.spec.motionTracks.length;
                        const trLabel =
                          tr.kind === 'rotate'
                            ? `Rotate (${(tr.axis || 'y').toUpperCase()} · ${tr.speed}°/s)`
                            : tr.kind === 'wave'
                              ? `Wave (${(tr.axis || 'y').toUpperCase()} · ±${tr.amplitude}m)`
                              : tr.kind === 'orbit'
                                ? `Orbit (${(tr.plane || 'xz').toUpperCase()} · r=${tr.radius}m)`
                                : `Pulse (${tr.minScale}–${tr.maxScale}×)`;
                        return (
                          <div
                            key={`tr_${idx}`}
                            className="flex items-center justify-between gap-1.5 px-2 py-1 rounded bg-[#0b1322] border border-sky-500/15"
                          >
                            <span className="text-[10px] font-mono-tabular text-slate-200 truncate">
                              {trLabel}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <select
                                value={tr.easing || 'linear'}
                                onChange={(e) =>
                                  handleSetTrackEasing(selected.id, idx, e.target.value as EasingKind)
                                }
                                className="bg-[#060c18] border border-sky-500/30 rounded px-1.5 py-0.5 text-[10px] text-amber-200 focus:outline-none"
                              >
                                {EASING_OPTIONS.map((ez) => (
                                  <option key={ez} value={ez}>
                                    {EASING_LABELS[ez]}
                                  </option>
                                ))}
                              </select>
                              {isExtra && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveExtraTrack(selected.id, extraIdx)}
                                  className="p-0.5 text-slate-500 hover:text-rose-300"
                                  title="Remove custom motion track"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-500">
                      This object has no animation tracks yet. Add one below to animate &amp; view its dotted motion curve.
                    </div>
                  )}

                  {/* Quick-Add Motion Track for any object */}
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <select
                      value={newTrackKind}
                      onChange={(e) => setNewTrackKind(e.target.value as MotionTrack['kind'])}
                      className="flex-1 bg-[#0b1322] border border-sky-500/25 rounded px-2 py-1 text-[11px] text-slate-200"
                    >
                      <option value="wave">Wave Motion (Y)</option>
                      <option value="orbit">Orbital Path (XZ)</option>
                      <option value="rotate">Spin Rotation (Y)</option>
                      <option value="pulse">Scale Pulse</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleAddQuickTrack(selected.id, newTrackKind)}
                      className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
                    >
                      <Plus className="w-3 h-3" />
                      Add Track
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Individual Visibility & Rendering Toggles */}
          <div className="space-y-1.5 pt-2 border-t border-sky-500/15">
            <div className="text-[11px] font-semibold text-sky-300">Visibility &amp; Render Flags</div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              {(
                [
                  {
                    label: 'Visible',
                    checked: selected.visible,
                    toggle: () => patchOverride(selected.id, { visible: !selected.visible }),
                  },
                  {
                    label: 'Wireframe',
                    checked: selected.material.wireframe,
                    toggle: () => updateMaterial({ wireframe: !selected.material.wireframe }),
                  },
                  {
                    label: 'Flat Shading',
                    checked: selected.material.flatShading,
                    toggle: () => updateMaterial({ flatShading: !selected.material.flatShading }),
                  },
                  {
                    label: 'Cast Shadow',
                    checked: selected.material.castShadow,
                    toggle: () => updateMaterial({ castShadow: !selected.material.castShadow }),
                  },
                  {
                    label: 'Double-Sided',
                    checked: selected.material.doubleSided,
                    toggle: () => updateMaterial({ doubleSided: !selected.material.doubleSided }),
                  },
                  {
                    label: 'Transparent',
                    checked: selected.material.transparent,
                    toggle: () =>
                      updateMaterial({
                        transparent: !selected.material.transparent,
                        opacity: !selected.material.transparent
                          ? Math.min(0.65, selected.material.opacity)
                          : 1,
                      }),
                  },
                ] as const
              ).map((flag) => (
                <label
                  key={flag.label}
                  className="flex items-center justify-between px-2 py-1.5 rounded bg-[#070d19] border border-sky-500/15 cursor-pointer hover:border-sky-500/35"
                >
                  <span className="text-slate-300">{flag.label}</span>
                  <input
                    type="checkbox"
                    checked={flag.checked}
                    onChange={flag.toggle}
                    className="accent-sky-500 rounded"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* PBR Material Rendering Parameters */}
          <div className="space-y-2.5 pt-2 border-t border-sky-500/15 pb-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-sky-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                PBR Material Parameters
              </span>
              <input
                type="color"
                value={selected.material.color}
                onChange={(e) => updateMaterial({ color: e.target.value })}
                className="w-6 h-5 rounded cursor-pointer bg-transparent border border-white/20"
                title="Base Albedo Color"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {FINISH_LIST.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => updateMaterial({ finish: f.id, ...FINISH_DEFAULTS[f.id] })}
                  className={`px-2 py-1 rounded text-[10px] font-medium transition-colors ${
                    selected.material.finish === f.id
                      ? 'bg-sky-600 text-white'
                      : 'bg-[#0c1527] text-slate-300 hover:bg-[#14213d] border border-sky-500/20'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {(
              [
                { key: 'metalness', label: 'Metalness', min: 0, max: 1, step: 0.02 },
                { key: 'roughness', label: 'Roughness', min: 0.05, max: 1, step: 0.02 },
                { key: 'opacity', label: 'Opacity', min: 0.08, max: 1, step: 0.02 },
                { key: 'clearcoat', label: 'Clearcoat', min: 0, max: 1, step: 0.02 },
                { key: 'emissiveIntensity', label: 'Emissive Glow', min: 0, max: 2, step: 0.05 },
              ] as const
            ).map((param) => (
              <div key={param.key} className="space-y-0.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">{param.label}</span>
                  <span className="font-mono-tabular text-slate-200">
                    {selected.material[param.key].toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={param.min}
                  max={param.max}
                  step={param.step}
                  value={selected.material[param.key]}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (param.key === 'emissiveIntensity') {
                      updateMaterial({
                        emissiveIntensity: v,
                        emissive: v > 0 ? selected.material.color : '#000000',
                      });
                    } else if (param.key === 'opacity') {
                      updateMaterial({ opacity: v, transparent: v < 0.99 });
                    } else {
                      updateMaterial({ [param.key]: v });
                    }
                  }}
                  className="cad-slider w-full"
                />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center rounded-lg border border-dashed border-sky-500/20 text-xs text-slate-400 text-center p-4">
          Click any object above (or click &ldquo;New Object&rdquo;) to inspect its live dynamic equations,
          parameters, transform, or enter isolated 3D Edit Mode.
        </div>
      )}
    </div>
  );
};
