import React, { useMemo, useState } from 'react';
import {
  Check,
  Compass,
  Copy,
  Eye,
  EyeOff,
  Layers,
  Lock,
  Plus,
  Search,
  Trash2,
  Video,
} from 'lucide-react';
import { evaluateReferenceFrameAtTime } from '../../engine/blockInterpreter';
import {
  ReferenceFrameKind,
  ReferenceFrameSpec,
} from '../../types/studio';

interface FrameDefinitionPanelProps {
  blockFrames: ReferenceFrameSpec[];
  customFrames: ReferenceFrameSpec[];
  observerFrames: ReferenceFrameSpec[];
  onChangeCustomFrames: (next: ReferenceFrameSpec[]) => void;
  selectedFrameId: string;
  activeFrame: ReferenceFrameSpec | null;
  onSelectFrameId: (frameId: string) => void;
  cameraLockToFrame: boolean;
  onSetCameraLock: (locked: boolean) => void;
  onSyncSliceToFrame: (frame: ReferenceFrameSpec, simTime: number) => void;
  simTime: number;
  showReferenceFrames: boolean;
  onToggleShowReferenceFrames: () => void;
  hiddenFrameIds: string[];
  onToggleFrameVisibility: (frameId: string) => void;
}

const FRAME_KIND_LABELS: Record<ReferenceFrameKind, string> = {
  inertial: 'Inertial',
  translational: 'Translational',
  non_inertial: 'Non-Inertial (g)',
  rotational: 'Rotational',
  curvilinear: 'Curvilinear (Frenet)',
};

const QUICK_KIND_TEMPLATES: {
  kind: ReferenceFrameKind;
  label: string;
  shortDesc: string;
}[] = [
  { kind: 'translational', label: 'Translational', shortDesc: 'Constant v / a' },
  { kind: 'rotational', label: 'Rotational', shortDesc: 'Constant ω spin' },
  { kind: 'non_inertial', label: 'Non-Inertial (g)', shortDesc: 'ay = +9.81 m/s²' },
  { kind: 'curvilinear', label: 'Curvilinear', shortDesc: 'Helix / Frenet' },
  { kind: 'inertial', label: 'Inertial', shortDesc: 'Fixed pose' },
];

export const FrameDefinitionPanel: React.FC<FrameDefinitionPanelProps> = ({
  blockFrames,
  customFrames,
  observerFrames,
  onChangeCustomFrames,
  selectedFrameId,
  activeFrame,
  onSelectFrameId,
  cameraLockToFrame,
  onSetCameraLock,
  onSyncSliceToFrame,
  simTime,
  showReferenceFrames,
  onToggleShowReferenceFrames,
  hiddenFrameIds,
  onToggleFrameVisibility,
}) => {
  const [query, setQuery] = useState('');
  const [showCreateBar, setShowCreateBar] = useState(false);

  const [newName, setNewName] = useState('');
  const [newKind, setNewKind] = useState<ReferenceFrameKind>('rotational');
  const [newOrigin, setNewOrigin] = useState<[number, number, number]>([0, 0, 0]);
  const [newVelocity, setNewVelocity] = useState<[number, number, number]>([1.5, 0, 0]);
  const [newAccel, setNewAccel] = useState<[number, number, number]>([0, 0, 0]);
  const [newRotAxis, setNewRotAxis] = useState<'x' | 'y' | 'z'>('y');
  const [newAngularSpeed, setNewAngularSpeed] = useState(35);

  const customFrameIds = useMemo(
    () => new Set(customFrames.map((f) => f.id)),
    [customFrames]
  );
  const blockFrameIds = useMemo(
    () => new Set(blockFrames.map((f) => f.id)),
    [blockFrames]
  );

  const allListedFrames = useMemo(
    () => [...customFrames, ...blockFrames, ...observerFrames],
    [customFrames, blockFrames, observerFrames]
  );

  const filteredFrames = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allListedFrames;
    return allListedFrames.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        FRAME_KIND_LABELS[f.frameKind || 'translational'].toLowerCase().includes(q)
    );
  }, [allListedFrames, query]);

  const isSelectedCustom = Boolean(activeFrame && customFrameIds.has(activeFrame.id));

  const createFrameFromKind = (
    kind: ReferenceFrameKind,
    overrides?: Partial<ReferenceFrameSpec>
  ) => {
    const idx = customFrames.length + 1;
    const baseName =
      overrides?.name?.trim() || `${FRAME_KIND_LABELS[kind].split(' ')[0]} Frame S${idx}`;
    const created: ReferenceFrameSpec = {
      id: `cframe_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      name: baseName,
      frameKind: kind,
      origin: overrides?.origin || [0, 0, 0],
      direction: overrides?.direction || [1, 0, 0],
      velocity:
        overrides?.velocity ||
        (kind === 'translational' ? [1.5, 0, 0] : kind === 'curvilinear' ? [0, 0.3, 0] : [0, 0, 0]),
      acceleration:
        overrides?.acceleration || (kind === 'non_inertial' ? [0, 9.81, 0] : [0, 0, 0]),
      rotAxis: overrides?.rotAxis || 'y',
      angularSpeedDeg:
        overrides?.angularSpeedDeg ??
        (kind === 'rotational' ? 35 : kind === 'curvilinear' ? 25 : 0),
      oscAxis: overrides?.oscAxis || 'y',
      oscAmplitude: overrides?.oscAmplitude ?? 0,
      oscFrequency: overrides?.oscFrequency ?? 1,
      oscPhase: overrides?.oscPhase ?? 0,
      startDelay: overrides?.startDelay ?? 0,
      curveRadius: overrides?.curveRadius ?? 3.5,
      curveSpeed: overrides?.curveSpeed ?? 0.65,
      curvePlane: overrides?.curvePlane || 'xz',
      curvePitch: overrides?.curvePitch ?? 0.25,
      syncToSlice2D: overrides?.syncToSlice2D ?? false,
      cyclePeriod: overrides?.cyclePeriod ?? 0,
    };
    onChangeCustomFrames([...customFrames, created]);
    onSelectFrameId(created.id);
    onSetCameraLock(true);
    setShowCreateBar(false);
    setNewName('');
  };

  const handleCreateCustomForm = (e: React.FormEvent) => {
    e.preventDefault();
    createFrameFromKind(newKind, {
      name: newName.trim() || undefined,
      origin: [...newOrigin],
      velocity: [...newVelocity],
      acceleration: newKind === 'non_inertial' ? [0, 9.81, 0] : [...newAccel],
      rotAxis: newRotAxis,
      angularSpeedDeg: newKind === 'rotational' || newKind === 'curvilinear' ? newAngularSpeed : 0,
    });
  };

  const handleUpdateCustomFrame = (id: string, patch: Partial<ReferenceFrameSpec>) => {
    onChangeCustomFrames(customFrames.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  };

  const handleDeleteCustomFrame = (id: string) => {
    onChangeCustomFrames(customFrames.filter((f) => f.id !== id));
    if (selectedFrameId === id) {
      onSelectFrameId('world');
    }
  };

  const handleCloneToCustom = (src: ReferenceFrameSpec) => {
    createFrameFromKind(src.frameKind || 'translational', {
      ...src,
      name: `${src.name} (Custom)`,
    });
  };

  const livePose = useMemo(
    () => (activeFrame ? evaluateReferenceFrameAtTime(activeFrame, simTime) : null),
    [activeFrame, simTime]
  );

  return (
    <div className="flex flex-col h-full min-h-0 gap-2.5 text-slate-200 text-xs">
      {/* Header & Quick Add Frame Controls */}
      <div className="shrink-0 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-violet-300 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" />
              Frame Definition ({allListedFrames.length})
            </h3>
            <p className="text-[11px] text-slate-400">
              Define camera reference frames without altering object trajectories.
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleShowReferenceFrames}
              className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 border transition-colors ${
                showReferenceFrames
                  ? 'bg-sky-500/15 border-sky-400/40 text-sky-200 hover:bg-sky-500/25'
                  : 'bg-[#081020] border-white/10 text-slate-400 hover:text-slate-200'
              }`}
              title={
                showReferenceFrames
                  ? 'Hide all reference frame triads in the 3D scene'
                  : 'Show reference frame triads in the 3D scene'
              }
            >
              {showReferenceFrames ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{showReferenceFrames ? 'Frames On' : 'Frames Off'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCreateBar((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors shrink-0 ${
                showCreateBar
                  ? 'bg-violet-500 text-white'
                  : 'bg-violet-600/25 hover:bg-violet-600/40 border border-violet-400/40 text-violet-200'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              New Frame
            </button>
          </div>
        </div>

        {/* One-Click Quick Frame Presets */}
        <div className="flex flex-wrap items-center gap-1">
          {QUICK_KIND_TEMPLATES.map((tpl) => (
            <button
              key={tpl.kind}
              type="button"
              onClick={() => createFrameFromKind(tpl.kind)}
              className="px-2 py-1 rounded-md bg-[#0a1326] hover:bg-violet-600/25 border border-violet-500/25 text-[10px] font-medium text-violet-200 flex items-center gap-1 transition-colors"
              title={`Create ${tpl.label} camera frame (${tpl.shortDesc})`}
            >
              <Plus className="w-2.5 h-2.5 text-violet-400" />
              {tpl.label}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter reference frames..."
            className="w-full bg-[#081020] border border-white/10 rounded-lg pl-8 pr-3 py-1.5 text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
          />
        </div>
      </div>

      {/* Expandable Detailed New Frame Creator Form */}
      {showCreateBar && (
        <form
          onSubmit={handleCreateCustomForm}
          className="shrink-0 p-2.5 rounded-xl bg-[#110b22] border border-violet-400/40 space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-violet-200">
              Create Custom Camera Frame
            </span>
            <button
              type="button"
              onClick={() => setShowCreateBar(false)}
              className="text-[10px] text-slate-400 hover:text-white"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono-tabular">
            <label>
              <span className="text-slate-400">Name</span>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Orbit Cam Frame"
                className="w-full mt-0.5 bg-[#060a14] border border-white/15 rounded px-2 py-1 text-slate-100"
              />
            </label>
            <label>
              <span className="text-slate-400">Motion Type</span>
              <select
                value={newKind}
                onChange={(e) => {
                  const fk = e.target.value as ReferenceFrameKind;
                  setNewKind(fk);
                  if (fk === 'non_inertial') setNewAccel([0, 9.81, 0]);
                  else if (fk === 'inertial') {
                    setNewVelocity([0, 0, 0]);
                    setNewAccel([0, 0, 0]);
                  }
                }}
                className="w-full mt-0.5 bg-[#060a14] border border-white/15 rounded px-1.5 py-1 text-violet-100"
              >
                <option value="rotational">Rotational</option>
                <option value="translational">Translational</option>
                <option value="non_inertial">Non-Inertial (Gravity)</option>
                <option value="curvilinear">Curvilinear (Frenet)</option>
                <option value="inertial">Inertial (Static)</option>
              </select>
            </label>

            <label className="col-span-2">
              <span className="text-slate-400">Origin (Cartesian, m)</span>
              <div className="grid grid-cols-3 gap-1 mt-0.5">
                {(['x:', 'y:', 'z:'] as const).map((axisLbl, idx) => (
                  <div
                    key={axisLbl}
                    className="flex items-center bg-[#060a14] border border-white/15 rounded overflow-hidden"
                  >
                    <span
                      className={`px-1 py-0.5 font-semibold border-r border-white/10 ${
                        idx === 0 ? 'text-rose-300' : idx === 1 ? 'text-emerald-300' : 'text-sky-300'
                      }`}
                    >
                      {axisLbl}
                    </span>
                    <input
                      type="number"
                      step="0.5"
                      value={newOrigin[idx]}
                      onChange={(e) => {
                        const next = [...newOrigin] as [number, number, number];
                        next[idx] = parseFloat(e.target.value) || 0;
                        setNewOrigin(next);
                      }}
                      className="w-full min-w-0 bg-transparent px-1 py-0.5 text-slate-100 focus:outline-none"
                    />
                    <span className="px-1 text-slate-500">m</span>
                  </div>
                ))}
              </div>
            </label>

            {newKind === 'rotational' || newKind === 'curvilinear' ? (
              <label className="col-span-2">
                <span className="text-slate-400">Rotation Axis &amp; Angular Velocity ω (°/s)</span>
                <div className="grid grid-cols-2 gap-1.5 mt-0.5">
                  <select
                    value={newRotAxis}
                    onChange={(e) => setNewRotAxis(e.target.value as 'x' | 'y' | 'z')}
                    className="bg-[#060a14] border border-white/15 rounded px-1.5 py-0.5 text-slate-100"
                  >
                    <option value="x">Axis: X (î)</option>
                    <option value="y">Axis: Y (ĵ)</option>
                    <option value="z">Axis: Z (k̂)</option>
                  </select>
                  <div className="flex items-center bg-[#060a14] border border-white/15 rounded overflow-hidden">
                    <span className="px-1.5 py-0.5 text-violet-300 font-semibold border-r border-white/10">
                      ω:
                    </span>
                    <input
                      type="number"
                      step="5"
                      value={newAngularSpeed}
                      onChange={(e) => setNewAngularSpeed(parseFloat(e.target.value) || 0)}
                      className="w-full min-w-0 bg-transparent px-1.5 py-0.5 text-slate-100 focus:outline-none"
                    />
                    <span className="px-1 text-slate-400">°/s</span>
                  </div>
                </div>
              </label>
            ) : (
              <label className="col-span-2">
                <span className="text-slate-400">Velocity Vector v⃗ = vₓ î + vᵧ ĵ + vz k̂ (m/s)</span>
                <div className="grid grid-cols-3 gap-1 mt-0.5">
                  {(['î', 'ĵ', 'k̂'] as const).map((hat, idx) => (
                    <div
                      key={hat}
                      className="flex items-center bg-[#060a14] border border-white/15 rounded overflow-hidden"
                    >
                      <input
                        type="number"
                        step="0.2"
                        value={newVelocity[idx]}
                        onChange={(e) => {
                          const next = [...newVelocity] as [number, number, number];
                          next[idx] = parseFloat(e.target.value) || 0;
                          setNewVelocity(next);
                        }}
                        className="w-full min-w-0 bg-transparent px-1 py-0.5 text-slate-100 focus:outline-none"
                      />
                      <span
                        className={`px-1 py-0.5 font-bold border-l border-white/10 ${
                          idx === 0 ? 'text-rose-300' : idx === 1 ? 'text-emerald-300' : 'text-sky-300'
                        }`}
                      >
                        {hat}
                      </span>
                    </div>
                  ))}
                </div>
              </label>
            )}
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-3 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5" />
              Create &amp; Mount Camera
            </button>
          </div>
        </form>
      )}

      {/* Frames List */}
      <div className="max-h-[190px] overflow-y-auto studio-scroll pr-1 space-y-1 shrink-0">
        {/* Default World Inertial Entry */}
        <button
          type="button"
          onClick={() => onSelectFrameId('world')}
          className={`w-full text-left px-2.5 py-2 rounded-lg border flex items-center justify-between gap-2 transition-colors ${
            !activeFrame
              ? 'bg-sky-500/15 border-sky-400 text-white'
              : 'bg-[#081020] border-white/10 text-slate-300 hover:border-sky-500/40'
          }`}
        >
          <div className="min-w-0">
            <div className="text-[11px] font-semibold truncate">World (Inertial Stationary)</div>
            <div className="text-[10px] font-mono-tabular text-slate-400">
              Origin (0, 0, 0) · Fixed View
            </div>
          </div>
          {!activeFrame && (
            <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[9px] font-bold">
              ACTIVE
            </span>
          )}
        </button>

        {filteredFrames.map((f) => {
          const isSelected = activeFrame?.id === f.id;
          const isCustom = customFrameIds.has(f.id);
          const isBlock = blockFrameIds.has(f.id);
          const isFrameHidden = hiddenFrameIds.includes(f.id) || f.visible === false;
          const sourceBadge = isCustom ? 'Custom' : isBlock ? 'Block' : 'Preset';
          return (
            <div
              key={f.id}
              onClick={() => {
                onSelectFrameId(f.id);
                onSetCameraLock(true);
              }}
              className={`px-2.5 py-2 rounded-lg border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                isSelected
                  ? 'bg-violet-500/20 border-violet-400 text-white'
                  : 'bg-[#081020] border-white/10 text-slate-300 hover:border-violet-400/40'
              } ${!showReferenceFrames || isFrameHidden ? 'opacity-70' : ''}`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold truncate">{f.name}</span>
                  <span
                    className={`px-1 py-0.2 rounded text-[9px] font-semibold shrink-0 ${
                      isCustom
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : isBlock
                          ? 'bg-sky-500/20 text-sky-300'
                          : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {sourceBadge}
                  </span>
                </div>
                <div className="text-[10px] font-mono-tabular text-slate-400 truncate">
                  {FRAME_KIND_LABELS[f.frameKind || 'translational']}
                  {f.angularSpeedDeg ? ` · ω=${f.angularSpeedDeg}°/s (${f.rotAxis})` : ''}
                  {f.velocity.some((v) => v !== 0) ? ` · v=(${f.velocity.join(',')})` : ''}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFrameVisibility(f.id);
                  }}
                  className={`p-1 rounded transition-colors ${
                    isFrameHidden
                      ? 'bg-[#0c162b] text-slate-500 hover:text-slate-200'
                      : 'bg-[#0c162b] text-sky-300 hover:bg-sky-600/30 hover:text-white'
                  }`}
                  title={
                    isFrameHidden
                      ? 'Show this reference frame triad in 3D'
                      : 'Hide this reference frame triad in 3D (camera mount remains intact)'
                  }
                >
                  {isFrameHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                </button>
                {!isCustom && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCloneToCustom(f);
                    }}
                    className="p-1 rounded bg-[#0c162b] hover:bg-violet-600/30 text-slate-300 hover:text-white"
                    title="Clone into Custom Frames to edit its parameters"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                )}
                {isCustom && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteCustomFrame(f.id);
                    }}
                    className="p-1 rounded bg-[#0c162b] hover:bg-rose-600/30 text-slate-400 hover:text-rose-300"
                    title="Delete custom frame"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Frame Definition & Parameter Inspector */}
      <div className="flex-1 min-h-0 overflow-y-auto studio-scroll pr-1 space-y-2.5 border-t border-white/10 pt-2">
        {!activeFrame ? (
          <div className="p-3 rounded-xl bg-[#081020] border border-white/10 text-[11px] text-slate-400 space-y-1.5">
            <div className="font-semibold text-slate-200">World Inertial View Active</div>
            <p>
              Select a frame above or create a new Translational, Rotational, Non-Inertial, or
              Curvilinear frame. The camera mounts directly onto the chosen frame while scene objects
              stay on their true physical paths.
            </p>
          </div>
        ) : (
          <div className="p-2.5 rounded-xl bg-[#100b20] border border-violet-400/35 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-violet-200 truncate">
                  {activeFrame.name}
                </div>
                <div className="text-[10px] text-slate-400">
                  {FRAME_KIND_LABELS[activeFrame.frameKind || 'translational']}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onSetCameraLock(!cameraLockToFrame)}
                  className={`px-2 py-1 rounded text-[10px] font-semibold border flex items-center gap-1 ${
                    cameraLockToFrame
                      ? 'bg-amber-500 border-amber-300 text-slate-950'
                      : 'bg-[#081020] border-violet-400/40 text-violet-200 hover:bg-violet-500/20'
                  }`}
                  title="Mount 3D camera onto this frame or preview from stationary world camera"
                >
                  {cameraLockToFrame ? <Lock className="w-3 h-3" /> : <Video className="w-3 h-3" />}
                  {cameraLockToFrame ? 'Cam Mounted' : 'Mount Cam'}
                </button>
                <button
                  type="button"
                  onClick={() => onSyncSliceToFrame(activeFrame, simTime)}
                  className="px-2 py-1 rounded bg-sky-600/25 hover:bg-sky-600/40 border border-sky-400/40 text-[10px] font-semibold text-sky-200 flex items-center gap-1"
                  title="Snap the 2D Slice Plane onto this reference frame"
                >
                  <Layers className="w-3 h-3" />
                  2D Slice
                </button>
              </div>
            </div>

            {!isSelectedCustom ? (
              <div className="p-2.5 rounded-lg bg-[#080f1f] border border-white/10 space-y-2 text-[11px]">
                <div className="text-slate-300">
                  {blockFrameIds.has(activeFrame.id)
                    ? 'This frame is generated by your Code Blocks. Edit it in Blocks or clone an editable copy.'
                    : 'This is a built-in camera observer frame preset. Clone it to customize its velocity, spin axis, or origin.'}
                </div>
                <div className="grid grid-cols-1 gap-1 text-[10px] font-mono-tabular text-slate-300">
                  <div>
                    Origin: <span className="text-rose-300">x: {activeFrame.origin[0]}m</span> ·{' '}
                    <span className="text-emerald-300">y: {activeFrame.origin[1]}m</span> ·{' '}
                    <span className="text-sky-300">z: {activeFrame.origin[2]}m</span>
                  </div>
                  <div>
                    Dir d̂ = {activeFrame.direction[0]} î + {activeFrame.direction[1]} ĵ +{' '}
                    {activeFrame.direction[2]} k̂
                  </div>
                  <div>
                    Vel v⃗₀ = {activeFrame.velocity[0]} î + {activeFrame.velocity[1]} ĵ +{' '}
                    {activeFrame.velocity[2]} k̂ m/s
                  </div>
                  <div>
                    Acc a⃗ = {activeFrame.acceleration[0]} î + {activeFrame.acceleration[1]} ĵ +{' '}
                    {activeFrame.acceleration[2]} k̂ m/s²
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-slate-400">
                    <span>
                      Spin ω: {activeFrame.angularSpeedDeg}°/s (axis {activeFrame.rotAxis.toUpperCase()})
                    </span>
                    <span>Period T: {activeFrame.cyclePeriod ?? 0}s</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCloneToCustom(activeFrame)}
                  className="w-full py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Clone into Editable Custom Frame
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono-tabular">
                <label>
                  <span className="text-slate-400">Frame Name</span>
                  <input
                    type="text"
                    value={activeFrame.name}
                    onChange={(e) =>
                      handleUpdateCustomFrame(activeFrame.id, { name: e.target.value })
                    }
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

                <label className="col-span-2">
                  <span className="text-slate-400">Origin (Cartesian, m)</span>
                  <div className="grid grid-cols-3 gap-1 mt-0.5">
                    {(['x:', 'y:', 'z:'] as const).map((axisLbl, idx) => (
                      <div
                        key={axisLbl}
                        className="flex items-center bg-[#060a14] border border-white/15 rounded overflow-hidden"
                      >
                        <span
                          className={`px-1 py-0.5 font-semibold border-r border-white/10 ${
                            idx === 0
                              ? 'text-rose-300'
                              : idx === 1
                                ? 'text-emerald-300'
                                : 'text-sky-300'
                          }`}
                        >
                          {axisLbl}
                        </span>
                        <input
                          type="number"
                          step="0.2"
                          value={activeFrame.origin[idx]}
                          onChange={(e) => {
                            const next = [...activeFrame.origin] as [number, number, number];
                            next[idx] = parseFloat(e.target.value) || 0;
                            handleUpdateCustomFrame(activeFrame.id, { origin: next });
                          }}
                          className="w-full min-w-0 bg-transparent px-1 py-0.5 text-slate-100 focus:outline-none"
                        />
                        <span className="px-1 text-slate-500">m</span>
                      </div>
                    ))}
                  </div>
                </label>

                <label className="col-span-2">
                  <span className="text-slate-400">Direction Vector d̂ = dₓ î + dᵧ ĵ + dz k̂</span>
                  <div className="grid grid-cols-3 gap-1 mt-0.5">
                    {(['î', 'ĵ', 'k̂'] as const).map((hat, idx) => (
                      <div
                        key={hat}
                        className="flex items-center bg-[#060a14] border border-white/15 rounded overflow-hidden"
                      >
                        <input
                          type="number"
                          step="0.2"
                          value={activeFrame.direction[idx]}
                          onChange={(e) => {
                            const next = [...activeFrame.direction] as [number, number, number];
                            next[idx] = parseFloat(e.target.value) || 0;
                            handleUpdateCustomFrame(activeFrame.id, { direction: next });
                          }}
                          className="w-full min-w-0 bg-transparent px-1 py-0.5 text-slate-100 focus:outline-none"
                        />
                        <span
                          className={`px-1 py-0.5 font-bold border-l border-white/10 ${
                            idx === 0
                              ? 'text-rose-300'
                              : idx === 1
                                ? 'text-emerald-300'
                                : 'text-sky-300'
                          }`}
                        >
                          {hat}
                        </span>
                      </div>
                    ))}
                  </div>
                </label>

                {activeFrame.frameKind === 'curvilinear' ? (
                  <>
                    <label>
                      <span className="text-slate-400">Radius R (m) &amp; ω (rad/s)</span>
                      <div className="grid grid-cols-2 gap-1 mt-0.5">
                        <div className="flex items-center bg-[#060a14] border border-white/15 rounded overflow-hidden">
                          <span className="px-1 py-0.5 text-emerald-300 font-semibold border-r border-white/10">
                            R:
                          </span>
                          <input
                            type="number"
                            step="0.2"
                            value={activeFrame.curveRadius ?? 3.5}
                            onChange={(e) =>
                              handleUpdateCustomFrame(activeFrame.id, {
                                curveRadius: parseFloat(e.target.value) || 1,
                              })
                            }
                            className="w-full min-w-0 bg-transparent px-1 py-0.5 text-slate-100 focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center bg-[#060a14] border border-white/15 rounded overflow-hidden">
                          <span className="px-1 py-0.5 text-emerald-300 font-semibold border-r border-white/10">
                            ω:
                          </span>
                          <input
                            type="number"
                            step="0.1"
                            value={activeFrame.curveSpeed ?? 0.65}
                            onChange={(e) =>
                              handleUpdateCustomFrame(activeFrame.id, {
                                curveSpeed: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-full min-w-0 bg-transparent px-1 py-0.5 text-slate-100 focus:outline-none"
                          />
                        </div>
                      </div>
                    </label>
                    <label>
                      <span className="text-slate-400">Plane &amp; Pitch (m/s)</span>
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
                          <option value="xz">Plane: XZ</option>
                          <option value="xy">Plane: XY</option>
                          <option value="yz">Plane: YZ</option>
                        </select>
                        <div className="flex items-center bg-[#060a14] border border-white/15 rounded overflow-hidden">
                          <span className="px-1 py-0.5 text-amber-300 font-semibold border-r border-white/10">
                            p:
                          </span>
                          <input
                            type="number"
                            step="0.1"
                            value={activeFrame.curvePitch ?? 0.25}
                            onChange={(e) =>
                              handleUpdateCustomFrame(activeFrame.id, {
                                curvePitch: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-full min-w-0 bg-transparent px-1 py-0.5 text-slate-100 focus:outline-none"
                          />
                        </div>
                      </div>
                    </label>
                  </>
                ) : (
                  <>
                    <label className="col-span-2">
                      <span className="text-slate-400">
                        Velocity Vector v⃗₀ = vₓ î + vᵧ ĵ + vz k̂ (m/s)
                      </span>
                      <div className="grid grid-cols-3 gap-1 mt-0.5">
                        {(['î', 'ĵ', 'k̂'] as const).map((hat, idx) => (
                          <div
                            key={hat}
                            className="flex items-center bg-[#060a14] border border-white/15 rounded overflow-hidden"
                          >
                            <input
                              type="number"
                              step="0.2"
                              value={activeFrame.velocity[idx]}
                              onChange={(e) => {
                                const next = [...activeFrame.velocity] as [
                                  number,
                                  number,
                                  number,
                                ];
                                next[idx] = parseFloat(e.target.value) || 0;
                                handleUpdateCustomFrame(activeFrame.id, { velocity: next });
                              }}
                              className="w-full min-w-0 bg-transparent px-1 py-0.5 text-slate-100 focus:outline-none"
                            />
                            <span
                              className={`px-1 py-0.5 font-bold border-l border-white/10 ${
                                idx === 0
                                  ? 'text-rose-300'
                                  : idx === 1
                                    ? 'text-emerald-300'
                                    : 'text-sky-300'
                              }`}
                            >
                              {hat}
                            </span>
                          </div>
                        ))}
                      </div>
                    </label>
                    <label className="col-span-2">
                      <span className="text-slate-400">
                        Acceleration Vector a⃗ = aₓ î + aᵧ ĵ + az k̂ (m/s²)
                      </span>
                      <div className="grid grid-cols-3 gap-1 mt-0.5">
                        {(['î', 'ĵ', 'k̂'] as const).map((hat, idx) => (
                          <div
                            key={hat}
                            className="flex items-center bg-[#060a14] border border-white/15 rounded overflow-hidden"
                          >
                            <input
                              type="number"
                              step="0.2"
                              value={activeFrame.acceleration[idx]}
                              onChange={(e) => {
                                const next = [...activeFrame.acceleration] as [
                                  number,
                                  number,
                                  number,
                                ];
                                next[idx] = parseFloat(e.target.value) || 0;
                                handleUpdateCustomFrame(activeFrame.id, { acceleration: next });
                              }}
                              className="w-full min-w-0 bg-transparent px-1 py-0.5 text-slate-100 focus:outline-none"
                            />
                            <span
                              className={`px-1 py-0.5 font-bold border-l border-white/10 ${
                                idx === 0
                                  ? 'text-rose-300'
                                  : idx === 1
                                    ? 'text-emerald-300'
                                    : 'text-sky-300'
                              }`}
                            >
                              {hat}
                            </span>
                          </div>
                        ))}
                      </div>
                    </label>
                  </>
                )}

                <label>
                  <span className="text-slate-400">Rotate Axis &amp; ω (°/s)</span>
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
                      <option value="x">X (î)</option>
                      <option value="y">Y (ĵ)</option>
                      <option value="z">Z (k̂)</option>
                    </select>
                    <div className="flex items-center bg-[#060a14] border border-white/15 rounded overflow-hidden">
                      <span className="px-1 py-0.5 text-violet-300 font-semibold border-r border-white/10">
                        ω:
                      </span>
                      <input
                        type="number"
                        step="5"
                        value={activeFrame.angularSpeedDeg}
                        onChange={(e) =>
                          handleUpdateCustomFrame(activeFrame.id, {
                            angularSpeedDeg: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full min-w-0 bg-transparent px-1 py-0.5 text-slate-100 focus:outline-none"
                      />
                    </div>
                  </div>
                </label>

                <label>
                  <span className="text-slate-400">Oscillation Axis, A (m), f (Hz)</span>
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
                    <div className="flex items-center bg-[#060a14] border border-white/15 rounded overflow-hidden">
                      <span className="px-1 text-slate-400 border-r border-white/10">A:</span>
                      <input
                        type="number"
                        step="0.2"
                        value={activeFrame.oscAmplitude}
                        onChange={(e) =>
                          handleUpdateCustomFrame(activeFrame.id, {
                            oscAmplitude: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full min-w-0 bg-transparent px-1 py-0.5 text-slate-100 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center bg-[#060a14] border border-white/15 rounded overflow-hidden">
                      <span className="px-1 text-slate-400 border-r border-white/10">f:</span>
                      <input
                        type="number"
                        step="0.2"
                        value={activeFrame.oscFrequency}
                        onChange={(e) =>
                          handleUpdateCustomFrame(activeFrame.id, {
                            oscFrequency: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full min-w-0 bg-transparent px-1 py-0.5 text-slate-100 focus:outline-none"
                      />
                    </div>
                  </div>
                </label>

                <label>
                  <span className="text-slate-400">Cycle Period T (s)</span>
                  <div className="flex items-center mt-0.5 bg-[#060a14] border border-white/15 rounded overflow-hidden">
                    <span className="px-1.5 py-0.5 text-slate-400 border-r border-white/10">T:</span>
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
                      className="w-full min-w-0 bg-transparent px-1.5 py-0.5 text-slate-100 focus:outline-none"
                    />
                    <span className="px-1.5 text-slate-500">s</span>
                  </div>
                </label>

                <label className="flex items-center gap-2 pt-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(activeFrame.syncToSlice2D)}
                    onChange={(e) =>
                      handleUpdateCustomFrame(activeFrame.id, {
                        syncToSlice2D: e.target.checked,
                      })
                    }
                    className="accent-sky-500 rounded"
                  />
                  <span className="text-slate-200 font-sans">Track as 2D Slice Plane</span>
                </label>
              </div>
            )}

            {livePose && (
              <div className="px-2.5 py-1.5 rounded-lg bg-[#081020] border border-violet-500/25 text-[10px] font-mono-tabular text-violet-200 space-y-0.5">
                <div>
                  Origin(t={simTime.toFixed(2)}s):{' '}
                  <span className="text-rose-300">x: {livePose.origin[0].toFixed(2)}m</span> ·{' '}
                  <span className="text-emerald-300">y: {livePose.origin[1].toFixed(2)}m</span> ·{' '}
                  <span className="text-sky-300">z: {livePose.origin[2].toFixed(2)}m</span>
                </div>
                <div className="text-slate-400">
                  êx = {livePose.basisX[0].toFixed(2)} î + {livePose.basisX[1].toFixed(2)} ĵ +{' '}
                  {livePose.basisX[2].toFixed(2)} k̂
                </div>
                <div className="text-slate-400">
                  êy = {livePose.basisY[0].toFixed(2)} î + {livePose.basisY[1].toFixed(2)} ĵ +{' '}
                  {livePose.basisY[2].toFixed(2)} k̂
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
