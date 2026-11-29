import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Box,
  Compass,
  Copy,
  Eye,
  EyeOff,
  GitBranch,
  Move3d,
  Play,
  Plus,
  Repeat,
  Trash2,
} from 'lucide-react';
import { createDefaultBlock, nextBlockId, STUDIO_PRESETS } from '../../engine/blockPresets';
import { getDynamicShapeEquations } from '../../engine/shapeEquations';
import {
  BlockCategory,
  BlockNode,
  BlockType,
  EquationMode,
  MaterialFinish,
  SHAPE_CATEGORIES,
  SHAPE_LABELS,
  ShapeKind,
} from '../../types/studio';

interface BlockWorkspaceProps {
  blocks: BlockNode[];
  onChangeBlocks: (next: BlockNode[]) => void;
  activePresetId: string;
  onLoadPreset: (presetId: string) => void;
  generatedCount: number;
}

interface PaletteItem {
  type: BlockType;
  label: string;
  category: BlockCategory;
}

const PALETTE: PaletteItem[] = [
  { type: 'shape', label: '2D / 3D Shape', category: 'shape' },
  { type: 'move', label: 'Move (X,Y,Z)', category: 'transform' },
  { type: 'rotate', label: 'Rotate (X,Y,Z)', category: 'transform' },
  { type: 'rotate_line', label: 'Rotate About Line', category: 'transform' },
  { type: 'scale', label: 'Scale', category: 'transform' },
  { type: 'repeat', label: 'Repeat Loop', category: 'logic' },
  { type: 'if_cond', label: 'If Condition', category: 'logic' },
  { type: 'set_var', label: 'Set Variable', category: 'logic' },
  { type: 'anim_rotate', label: 'Anim Rotate', category: 'motion' },
  { type: 'anim_wave', label: 'Anim Wave', category: 'motion' },
  { type: 'anim_orbit', label: 'Anim Orbit', category: 'motion' },
  { type: 'anim_pulse', label: 'Anim Pulse', category: 'motion' },
];

const CATEGORY_META: Record<
  BlockCategory,
  { label: string; bg: string; border: string; badge: string }
> = {
  shape: {
    label: 'Shapes',
    bg: 'bg-[#0e3240]',
    border: 'border-teal-400/45',
    badge: 'text-teal-300',
  },
  transform: {
    label: 'Transform',
    bg: 'bg-[#122a4d]',
    border: 'border-sky-400/45',
    badge: 'text-sky-300',
  },
  logic: {
    label: 'Loops & Logic',
    bg: 'bg-[#3b290c]',
    border: 'border-amber-400/50',
    badge: 'text-amber-300',
  },
  motion: {
    label: 'Motion',
    bg: 'bg-[#2a1c4d]',
    border: 'border-violet-400/45',
    badge: 'text-violet-300',
  },
};

function getBlockCategory(type: BlockType): BlockCategory {
  if (type === 'shape') return 'shape';
  if (type === 'move' || type === 'rotate' || type === 'rotate_line' || type === 'scale') {
    return 'transform';
  }
  if (type === 'repeat' || type === 'if_cond' || type === 'set_var') return 'logic';
  return 'motion';
}

function cloneWithNewIds(node: BlockNode): BlockNode {
  return {
    ...node,
    id: nextBlockId(node.type),
    children: node.children ? node.children.map(cloneWithNewIds) : undefined,
  };
}

function updateBlockInTree(
  list: BlockNode[],
  id: string,
  updater: (b: BlockNode) => BlockNode
): BlockNode[] {
  return list.map((b) => {
    if (b.id === id) return updater(b);
    if (b.children) {
      return { ...b, children: updateBlockInTree(b.children, id, updater) };
    }
    return b;
  });
}

function deleteBlockInTree(list: BlockNode[], id: string): BlockNode[] {
  return list
    .filter((b) => b.id !== id)
    .map((b) => (b.children ? { ...b, children: deleteBlockInTree(b.children, id) } : b));
}

function moveBlockInTree(list: BlockNode[], id: string, dir: -1 | 1): BlockNode[] {
  const idx = list.findIndex((b) => b.id === id);
  if (idx !== -1) {
    const target = idx + dir;
    if (target < 0 || target >= list.length) return list;
    const copy = [...list];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    return copy;
  }
  return list.map((b) => (b.children ? { ...b, children: moveBlockInTree(b.children, id, dir) } : b));
}

function duplicateBlockInTree(list: BlockNode[], id: string): BlockNode[] {
  const idx = list.findIndex((b) => b.id === id);
  if (idx !== -1) {
    const copy = [...list];
    copy.splice(idx + 1, 0, cloneWithNewIds(list[idx]));
    return copy;
  }
  return list.map((b) =>
    b.children ? { ...b, children: duplicateBlockInTree(b.children, id) } : b
  );
}

function appendChildToContainer(
  list: BlockNode[],
  containerId: string,
  child: BlockNode
): BlockNode[] {
  return list.map((b) => {
    if (b.id === containerId) {
      return { ...b, children: [...(b.children || []), child] };
    }
    if (b.children) {
      return { ...b, children: appendChildToContainer(b.children, containerId, child) };
    }
    return b;
  });
}

function extractBlockById(
  list: BlockNode[],
  id: string
): { extracted: BlockNode | null; rest: BlockNode[] } {
  let extracted: BlockNode | null = null;
  const rest: BlockNode[] = [];
  for (const b of list) {
    if (b.id === id) {
      extracted = b;
      continue;
    }
    if (b.children) {
      const sub = extractBlockById(b.children, id);
      if (sub.extracted) extracted = sub.extracted;
      rest.push({ ...b, children: sub.rest });
    } else {
      rest.push(b);
    }
  }
  return { extracted, rest };
}

function insertBeforeInTree(
  list: BlockNode[],
  targetId: string,
  nodeToInsert: BlockNode
): BlockNode[] {
  const idx = list.findIndex((b) => b.id === targetId);
  if (idx !== -1) {
    const copy = [...list];
    copy.splice(idx, 0, nodeToInsert);
    return copy;
  }
  return list.map((b) =>
    b.children ? { ...b, children: insertBeforeInTree(b.children, targetId, nodeToInsert) } : b
  );
}

const SHAPE_GROUPS: { label: string; items: ShapeKind[] }[] = [
  {
    label: 'Regular 3D Shapes',
    items: (Object.keys(SHAPE_LABELS) as ShapeKind[]).filter(
      (k) => SHAPE_CATEGORIES[k] === 'regular3d'
    ),
  },
  {
    label: '2D Laminas & Planar Shapes',
    items: (Object.keys(SHAPE_LABELS) as ShapeKind[]).filter(
      (k) => SHAPE_CATEGORIES[k] === 'lamina2d' && k !== 'custom_extrude'
    ),
  },
  {
    label: 'Equations & Curves',
    items: ['equation_shape'],
  },
  {
    label: 'Architectural Assemblies',
    items: (Object.keys(SHAPE_LABELS) as ShapeKind[]).filter(
      (k) => SHAPE_CATEGORIES[k] === 'assembly'
    ),
  },
];

const FINISH_OPTIONS: { id: MaterialFinish; label: string }[] = [
  { id: 'anodized', label: 'Anodized' },
  { id: 'brushed_brass', label: 'Brass' },
  { id: 'matte_ceramic', label: 'Ceramic' },
  { id: 'frosted_glass', label: 'Glass' },
  { id: 'carbon', label: 'Carbon' },
];

export const BlockWorkspace: React.FC<BlockWorkspaceProps> = ({
  blocks,
  onChangeBlocks,
  activePresetId,
  onLoadPreset,
  generatedCount,
}) => {
  const [activeCategory, setActiveCategory] = useState<BlockCategory>('shape');
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const addBlock = (type: BlockType, parentId?: string) => {
    const created = createDefaultBlock(type);
    if (parentId) {
      onChangeBlocks(appendChildToContainer(blocks, parentId, created));
    } else {
      onChangeBlocks([...blocks, created]);
    }
  };

  const handleDropOnBlock = (targetId: string, e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const paletteType = e.dataTransfer.getData('application/x-block-palette') as BlockType | '';
    if (paletteType) {
      const created = createDefaultBlock(paletteType);
      onChangeBlocks(insertBeforeInTree(blocks, targetId, created));
      return;
    }
    const draggedId = e.dataTransfer.getData('application/x-block-id');
    if (!draggedId || draggedId === targetId) return;
    const { extracted, rest } = extractBlockById(blocks, draggedId);
    if (!extracted) return;
    onChangeBlocks(insertBeforeInTree(rest, targetId, extracted));
    setDraggingId(null);
  };

  const handleDropInsideContainer = (containerId: string, e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const paletteType = e.dataTransfer.getData('application/x-block-palette') as BlockType | '';
    if (paletteType) {
      addBlock(paletteType, containerId);
      return;
    }
    const draggedId = e.dataTransfer.getData('application/x-block-id');
    if (!draggedId || draggedId === containerId) return;
    const { extracted, rest } = extractBlockById(blocks, draggedId);
    if (!extracted) return;
    onChangeBlocks(appendChildToContainer(rest, containerId, extracted));
    setDraggingId(null);
  };

  const renderInlineInput = (
    val: string | undefined,
    onChange: (v: string) => void,
    placeholder = '0',
    widthClass = 'w-14'
  ) => (
    <input
      type="text"
      value={val ?? ''}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`${widthClass} bg-[#060a14]/85 border border-white/15 rounded px-1.5 py-0.5 text-[11px] font-mono-tabular text-slate-100 focus:outline-none focus:border-sky-400`}
    />
  );

  const renderShapeParameterRow = (blk: BlockNode, update: (p: Partial<BlockNode>) => void) => {
    const kind = blk.shapeKind || 'arch_module';

    if (kind === 'cube') {
      return (
        <div className="flex flex-wrap items-center gap-1.5 px-2.5 pb-1.5 text-[10px] text-slate-300">
          <span>Side a</span>
          {renderInlineInput(blk.width, (v) => update({ width: v }), '1.6', 'w-14')}
          <span className="ml-1">Tag</span>
          {renderInlineInput(blk.label, (v) => update({ label: v }), 'Cube', 'w-20')}
        </div>
      );
    }

    if (kind === 'sphere' || kind === 'circular_lamina') {
      return (
        <div className="flex flex-wrap items-center gap-1.5 px-2.5 pb-1.5 text-[10px] text-slate-300">
          <span>Radius R</span>
          {renderInlineInput(blk.radius, (v) => update({ radius: v }), '1.2', 'w-14')}
          <span className="ml-1">Tag</span>
          {renderInlineInput(blk.label, (v) => update({ label: v }), 'Name', 'w-20')}
        </div>
      );
    }

    if (kind === 'hollow_sphere' || kind === 'ring') {
      return (
        <div className="flex flex-wrap items-center gap-1.5 px-2.5 pb-1.5 text-[10px] text-slate-300">
          <span>Outer R</span>
          {renderInlineInput(blk.radius, (v) => update({ radius: v }), '1.3', 'w-12')}
          <span>Inner r</span>
          {renderInlineInput(blk.innerRadius, (v) => update({ innerRadius: v }), '0.8', 'w-12')}
          <span className="ml-1">Tag</span>
          {renderInlineInput(blk.label, (v) => update({ label: v }), 'Name', 'w-20')}
        </div>
      );
    }

    if (kind === 'hollow_cylinder') {
      return (
        <div className="flex flex-wrap items-center gap-1.5 px-2.5 pb-1.5 text-[10px] text-slate-300">
          <span>R</span>
          {renderInlineInput(blk.radius, (v) => update({ radius: v }), '1.1', 'w-11')}
          <span>r</span>
          {renderInlineInput(blk.innerRadius, (v) => update({ innerRadius: v }), '0.68', 'w-11')}
          <span>H</span>
          {renderInlineInput(blk.height, (v) => update({ height: v }), '2.0', 'w-11')}
        </div>
      );
    }

    if (kind === 'cylinder' || kind === 'cone') {
      return (
        <div className="flex flex-wrap items-center gap-1.5 px-2.5 pb-1.5 text-[10px] text-slate-300">
          <span>R</span>
          {renderInlineInput(blk.radius, (v) => update({ radius: v }), '1.0', 'w-12')}
          <span>H</span>
          {renderInlineInput(blk.height, (v) => update({ height: v }), '2.0', 'w-12')}
          <span>Tag</span>
          {renderInlineInput(blk.label, (v) => update({ label: v }), 'Name', 'w-20')}
        </div>
      );
    }

    if (kind === 'torus') {
      return (
        <div className="flex flex-wrap items-center gap-1.5 px-2.5 pb-1.5 text-[10px] text-slate-300">
          <span>Major R</span>
          {renderInlineInput(blk.radius, (v) => update({ radius: v }), '1.25', 'w-12')}
          <span>Tube r</span>
          {renderInlineInput(blk.tubeRadius, (v) => update({ tubeRadius: v }), '0.32', 'w-12')}
        </div>
      );
    }

    if (kind === 'disc') {
      return (
        <div className="flex flex-wrap items-center gap-1.5 px-2.5 pb-1.5 text-[10px] text-slate-300">
          <span>R</span>
          {renderInlineInput(blk.radius, (v) => update({ radius: v }), '1.4', 'w-12')}
          <span>Thick t</span>
          {renderInlineInput(blk.thickness, (v) => update({ thickness: v }), '0.22', 'w-12')}
        </div>
      );
    }

    if (kind === 'pyramid' || kind === 'prism') {
      return (
        <div className="flex flex-wrap items-center gap-1.5 px-2.5 pb-1.5 text-[10px] text-slate-300">
          <span>R</span>
          {renderInlineInput(blk.radius, (v) => update({ radius: v }), '1.0', 'w-11')}
          <span>H</span>
          {renderInlineInput(blk.height, (v) => update({ height: v }), '1.9', 'w-11')}
          <span>Sides n</span>
          {renderInlineInput(blk.sides, (v) => update({ sides: v }), '6', 'w-10')}
        </div>
      );
    }

    if (kind === 'polygon_lamina') {
      return (
        <div className="flex flex-wrap items-center gap-1.5 px-2.5 pb-1.5 text-[10px] text-slate-300">
          <span>R</span>
          {renderInlineInput(blk.radius, (v) => update({ radius: v }), '1.35', 'w-12')}
          <span>Sides n</span>
          {renderInlineInput(blk.sides, (v) => update({ sides: v }), '6', 'w-10')}
        </div>
      );
    }

    if (kind === 'ellipse_lamina') {
      return (
        <div className="flex flex-wrap items-center gap-1.5 px-2.5 pb-1.5 text-[10px] text-slate-300">
          <span>a (rx)</span>
          {renderInlineInput(blk.width, (v) => update({ width: v }), '1.6', 'w-12')}
          <span>b (ry)</span>
          {renderInlineInput(blk.height, (v) => update({ height: v }), '1.0', 'w-12')}
        </div>
      );
    }

    if (kind === 'rect_lamina' || kind === 'triangle_lamina') {
      return (
        <div className="flex flex-wrap items-center gap-1.5 px-2.5 pb-1.5 text-[10px] text-slate-300">
          <span>{kind === 'triangle_lamina' ? 'Base' : 'W'}</span>
          {renderInlineInput(blk.width, (v) => update({ width: v }), '2.0', 'w-12')}
          <span>H</span>
          {renderInlineInput(blk.height, (v) => update({ height: v }), '1.5', 'w-12')}
        </div>
      );
    }

    if (kind === 'equation_shape') {
      const mode = blk.equationMode || 'explicit_2d';
      return (
        <div className="px-2.5 pb-2 space-y-1.5 text-[10px] text-slate-300">
          <div className="flex items-center gap-1.5">
            <select
              value={mode}
              onChange={(e) => update({ equationMode: e.target.value as EquationMode })}
              className="bg-[#060a14]/90 border border-white/15 rounded px-1.5 py-0.5 text-[10px] text-teal-200"
            >
              <option value="explicit_2d">Explicit y = f(x) / Lines</option>
              <option value="parametric_2d">2D Parametric x(t), y(t)</option>
              <option value="parametric_3d">3D Curve x(t), y(t), z(t)</option>
            </select>
            <span>t:</span>
            {renderInlineInput(blk.tMin, (v) => update({ tMin: v }), '-2.2', 'w-11')}
            <span>..</span>
            {renderInlineInput(blk.tMax, (v) => update({ tMax: v }), '2.2', 'w-11')}
          </div>
          {mode === 'explicit_2d' || mode === 'lines_2d' ? (
            <textarea
              rows={2}
              value={blk.equationsText ?? 'y = 0.45 * x^2 - 0.8\ny = 1.2'}
              onChange={(e) => update({ equationsText: e.target.value })}
              placeholder="One equation per line, e.g. y = 0.5*x + 1"
              className="w-full bg-[#060a14]/90 border border-white/15 rounded px-2 py-1 text-[10px] font-mono-tabular text-sky-200 focus:outline-none focus:border-sky-400"
            />
          ) : (
            <div className="grid grid-cols-1 gap-1">
              <div className="flex items-center gap-1">
                <span className="w-7 text-rose-300 font-mono-tabular">x(t)=</span>
                {renderInlineInput(blk.eqX, (v) => update({ eqX: v }), '1.5*cos(t)', 'flex-1')}
              </div>
              <div className="flex items-center gap-1">
                <span className="w-7 text-emerald-300 font-mono-tabular">y(t)=</span>
                {renderInlineInput(blk.eqY, (v) => update({ eqY: v }), '1.1*sin(2*t)', 'flex-1')}
              </div>
              {mode === 'parametric_3d' && (
                <div className="flex items-center gap-1">
                  <span className="w-7 text-sky-300 font-mono-tabular">z(t)=</span>
                  {renderInlineInput(blk.eqZ, (v) => update({ eqZ: v }), '1.5*sin(t)', 'flex-1')}
                </div>
              )}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="flex flex-wrap items-center gap-1.5 px-2.5 pb-1.5 text-[10px] text-slate-300">
        <span>{kind === 'ellipsoid' ? 'a' : 'W'}</span>
        {renderInlineInput(blk.width, (v) => update({ width: v }), '1.2', 'w-12')}
        <span>{kind === 'ellipsoid' ? 'b' : 'H'}</span>
        {renderInlineInput(blk.height, (v) => update({ height: v }), '1.5', 'w-12')}
        <span>{kind === 'ellipsoid' ? 'c' : 'D'}</span>
        {renderInlineInput(blk.depth, (v) => update({ depth: v }), '1.0', 'w-12')}
        <span className="ml-1">Tag</span>
        {renderInlineInput(blk.label, (v) => update({ label: v }), 'Name', 'w-20')}
      </div>
    );
  };

  const renderBlock = (blk: BlockNode, depth = 0): React.ReactNode => {
    const cat = getBlockCategory(blk.type);
    const style = CATEGORY_META[cat];
    const isContainer = blk.type === 'repeat' || blk.type === 'if_cond';

    const update = (patch: Partial<BlockNode>) => {
      onChangeBlocks(updateBlockInTree(blocks, blk.id, (cur) => ({ ...cur, ...patch })));
    };

    const liveEqPreview =
      blk.type === 'shape'
        ? getDynamicShapeEquations(
            blk.shapeKind || 'arch_module',
            {
              side: parseFloat(blk.width || '') || undefined,
              width: parseFloat(blk.width || '') || undefined,
              height: parseFloat(blk.height || '') || undefined,
              depth: parseFloat(blk.depth || '') || undefined,
              radius: parseFloat(blk.radius || '') || undefined,
              innerRadius: parseFloat(blk.innerRadius || '') || undefined,
              tubeRadius: parseFloat(blk.tubeRadius || '') || undefined,
              sides: parseFloat(blk.sides || '') || undefined,
              thickness: parseFloat(blk.thickness || '') || undefined,
              rx: parseFloat(blk.width || '') || undefined,
              ry: parseFloat(blk.height || '') || undefined,
              rz: parseFloat(blk.depth || '') || undefined,
              equationMode: blk.equationMode,
              equationsText: blk.equationsText,
              eqX: blk.eqX,
              eqY: blk.eqY,
              eqZ: blk.eqZ,
            },
            [
              parseFloat(blk.width || '1.2') || 1.2,
              parseFloat(blk.height || '1.5') || 1.5,
              parseFloat(blk.depth || '1.0') || 1.0,
            ],
            blk.useInlinePose
              ? [
                  parseFloat(blk.posX || '0') || 0,
                  parseFloat(blk.posY || '0') || 0,
                  parseFloat(blk.posZ || '0') || 0,
                ]
              : [0, 0, 0]
          ).equations[0]
        : null;

    return (
      <div
        key={blk.id}
        draggable
        onDragStart={(e) => {
          e.stopPropagation();
          setDraggingId(blk.id);
          e.dataTransfer.setData('application/x-block-id', blk.id);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => handleDropOnBlock(blk.id, e)}
        className={`scratch-block rounded-md border ${style.bg} ${style.border} ${
          blk.enabled ? 'opacity-100' : 'opacity-45'
        } ${draggingId === blk.id ? 'ring-1 ring-sky-400' : ''} transition-opacity mb-1.5`}
      >
        {/* Top Row of Block */}
        <div className="flex flex-wrap items-center gap-1.5 px-2.5 pt-2 pb-1.5 text-[11px]">
          {blk.type === 'shape' && (
            <>
              <Box className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <select
                value={blk.shapeKind || 'arch_module'}
                onChange={(e) => update({ shapeKind: e.target.value as ShapeKind })}
                className="bg-[#060a14]/85 border border-white/15 rounded px-1.5 py-0.5 text-[11px] font-semibold text-teal-100 focus:outline-none max-w-[155px]"
              >
                {SHAPE_GROUPS.map((grp) => (
                  <optgroup key={grp.label} label={grp.label}>
                    {grp.items.map((k) => (
                      <option key={k} value={k}>
                        {SHAPE_LABELS[k]}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <input
                type="color"
                value={blk.color || '#38bdf8'}
                onChange={(e) => update({ color: e.target.value })}
                className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                title="Shape Base Color"
              />
              <select
                value={blk.finish || 'anodized'}
                onChange={(e) => update({ finish: e.target.value as MaterialFinish })}
                className="bg-[#060a14]/85 border border-white/15 rounded px-1 py-0.5 text-[10px] text-slate-200 focus:outline-none"
              >
                {FINISH_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => update({ useInlinePose: !blk.useInlinePose })}
                className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                  blk.useInlinePose
                    ? 'bg-amber-500/25 border-amber-400/50 text-amber-200'
                    : 'bg-[#060a14]/70 border-white/15 text-slate-300 hover:text-white'
                }`}
                title="Define inline position & rotation about any 3D line directly on this shape block"
              >
                Pose/Line
              </button>
            </>
          )}

          {blk.type === 'move' && (
            <>
              <Move3d className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span className="font-semibold text-sky-200">Move</span>
              <span className="text-rose-300 font-mono-tabular">x</span>
              {renderInlineInput(blk.x, (v) => update({ x: v }), '0', 'w-14')}
              <span className="text-emerald-300 font-mono-tabular">y</span>
              {renderInlineInput(blk.y, (v) => update({ y: v }), '0', 'w-12')}
              <span className="text-sky-300 font-mono-tabular">z</span>
              {renderInlineInput(blk.z, (v) => update({ z: v }), '0', 'w-14')}
            </>
          )}

          {blk.type === 'rotate' && (
            <>
              <span className="font-semibold text-sky-200">Rotate°</span>
              <span className="text-rose-300 font-mono-tabular">x</span>
              {renderInlineInput(blk.x, (v) => update({ x: v }), '0', 'w-12')}
              <span className="text-emerald-300 font-mono-tabular">y</span>
              {renderInlineInput(blk.y, (v) => update({ y: v }), '0', 'w-14')}
              <span className="text-sky-300 font-mono-tabular">z</span>
              {renderInlineInput(blk.z, (v) => update({ z: v }), '0', 'w-12')}
            </>
          )}

          {blk.type === 'rotate_line' && (
            <>
              <Compass className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-semibold text-sky-200">Rot Line</span>
              <span className="text-amber-300 font-mono-tabular">θ°</span>
              {renderInlineInput(blk.lineAngle, (v) => update({ lineAngle: v }), '45', 'w-14')}
            </>
          )}

          {blk.type === 'scale' && (
            <>
              <span className="font-semibold text-sky-200">Scale</span>
              <span className="text-rose-300 font-mono-tabular">x</span>
              {renderInlineInput(blk.x, (v) => update({ x: v }), '1', 'w-12')}
              <span className="text-emerald-300 font-mono-tabular">y</span>
              {renderInlineInput(blk.y, (v) => update({ y: v }), '1', 'w-12')}
              <span className="text-sky-300 font-mono-tabular">z</span>
              {renderInlineInput(blk.z, (v) => update({ z: v }), '1', 'w-12')}
            </>
          )}

          {blk.type === 'repeat' && (
            <>
              <Repeat className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-semibold text-amber-200">Repeat</span>
              {renderInlineInput(blk.count, (v) => update({ count: v }), '6', 'w-11')}
              <span className="text-amber-200/80">as</span>
              {renderInlineInput(blk.varName, (v) => update({ varName: v }), 'i', 'w-9')}
            </>
          )}

          {blk.type === 'if_cond' && (
            <>
              <GitBranch className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-semibold text-amber-200">If</span>
              {renderInlineInput(blk.condition, (v) => update({ condition: v }), 'i % 2 == 0', 'w-28')}
            </>
          )}

          {blk.type === 'set_var' && (
            <>
              <span className="font-semibold text-amber-200">Set</span>
              {renderInlineInput(blk.varName, (v) => update({ varName: v }), 'r', 'w-14')}
              <span className="text-amber-300">=</span>
              {renderInlineInput(blk.expr, (v) => update({ expr: v }), 'i * 0.5', 'w-24')}
            </>
          )}

          {blk.type === 'anim_rotate' && (
            <>
              <Play className="w-3 h-3 text-violet-300 shrink-0" />
              <span className="font-semibold text-violet-200">Spin</span>
              <select
                value={blk.axis || 'y'}
                onChange={(e) => update({ axis: e.target.value as 'x' | 'y' | 'z' })}
                className="bg-[#060a14]/85 border border-white/15 rounded px-1 py-0.5 text-[11px] font-mono-tabular text-violet-100"
              >
                <option value="x">X</option>
                <option value="y">Y</option>
                <option value="z">Z</option>
              </select>
              <span className="text-violet-200/80">°/s</span>
              {renderInlineInput(blk.speed, (v) => update({ speed: v }), '30', 'w-14')}
              <span className="text-violet-200/80">φ</span>
              {renderInlineInput(blk.phase, (v) => update({ phase: v }), '0', 'w-12')}
            </>
          )}

          {blk.type === 'anim_wave' && (
            <>
              <Play className="w-3 h-3 text-violet-300 shrink-0" />
              <span className="font-semibold text-violet-200">Wave</span>
              <select
                value={blk.axis || 'y'}
                onChange={(e) => update({ axis: e.target.value as 'x' | 'y' | 'z' })}
                className="bg-[#060a14]/85 border border-white/15 rounded px-1 py-0.5 text-[11px] font-mono-tabular text-violet-100"
              >
                <option value="x">X</option>
                <option value="y">Y</option>
                <option value="z">Z</option>
              </select>
              <span className="text-violet-200/80">amp</span>
              {renderInlineInput(blk.amplitude, (v) => update({ amplitude: v }), '0.35', 'w-11')}
              <span className="text-violet-200/80">hz</span>
              {renderInlineInput(blk.frequency, (v) => update({ frequency: v }), '1.5', 'w-11')}
              <span className="text-violet-200/80">φ</span>
              {renderInlineInput(blk.phase, (v) => update({ phase: v }), 'i*0.5', 'w-12')}
            </>
          )}

          {blk.type === 'anim_orbit' && (
            <>
              <Play className="w-3 h-3 text-violet-300 shrink-0" />
              <span className="font-semibold text-violet-200">Orbit</span>
              <select
                value={blk.plane || 'xz'}
                onChange={(e) => update({ plane: e.target.value as 'xz' | 'xy' | 'yz' })}
                className="bg-[#060a14]/85 border border-white/15 rounded px-1 py-0.5 text-[11px] font-mono-tabular text-violet-100"
              >
                <option value="xz">XZ</option>
                <option value="xy">XY</option>
                <option value="yz">YZ</option>
              </select>
              <span className="text-violet-200/80">r</span>
              {renderInlineInput(blk.radius, (v) => update({ radius: v }), '3', 'w-11')}
              <span className="text-violet-200/80">spd</span>
              {renderInlineInput(blk.speed, (v) => update({ speed: v }), '0.8', 'w-11')}
              <span className="text-violet-200/80">φ</span>
              {renderInlineInput(blk.phase, (v) => update({ phase: v }), '0', 'w-12')}
            </>
          )}

          {blk.type === 'anim_pulse' && (
            <>
              <Play className="w-3 h-3 text-violet-300 shrink-0" />
              <span className="font-semibold text-violet-200">Pulse</span>
              <span className="text-violet-200/80">min</span>
              {renderInlineInput(blk.minScale, (v) => update({ minScale: v }), '0.85', 'w-11')}
              <span className="text-violet-200/80">max</span>
              {renderInlineInput(blk.maxScale, (v) => update({ maxScale: v }), '1.15', 'w-11')}
              <span className="text-violet-200/80">spd</span>
              {renderInlineInput(blk.speed, (v) => update({ speed: v }), '2', 'w-10')}
            </>
          )}

          {/* Block Action Controls */}
          <div className="ml-auto flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => update({ enabled: !blk.enabled })}
              className="p-1 rounded hover:bg-white/10 text-slate-300"
              title={blk.enabled ? 'Mute block' : 'Enable block'}
            >
              {blk.enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={() => onChangeBlocks(moveBlockInTree(blocks, blk.id, -1))}
              className="p-1 rounded hover:bg-white/10 text-slate-300"
              title="Move up"
            >
              <ArrowUp className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onChangeBlocks(moveBlockInTree(blocks, blk.id, 1))}
              className="p-1 rounded hover:bg-white/10 text-slate-300"
              title="Move down"
            >
              <ArrowDown className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onChangeBlocks(duplicateBlockInTree(blocks, blk.id))}
              className="p-1 rounded hover:bg-white/10 text-slate-300"
              title="Duplicate block"
            >
              <Copy className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onChangeBlocks(deleteBlockInTree(blocks, blk.id))}
              className="p-1 rounded hover:bg-rose-500/20 text-slate-300 hover:text-rose-300"
              title="Delete block"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Rotate About Line Detail Rows */}
        {blk.type === 'rotate_line' && (
          <div className="px-2.5 pb-2 space-y-1 text-[10px] text-slate-300">
            <div className="flex items-center gap-1">
              <span className="w-10 text-sky-300 font-mono-tabular">Pt P:</span>
              {renderInlineInput(blk.linePx, (v) => update({ linePx: v }), '0', 'w-12')}
              {renderInlineInput(blk.linePy, (v) => update({ linePy: v }), '0', 'w-12')}
              {renderInlineInput(blk.linePz, (v) => update({ linePz: v }), '0', 'w-12')}
            </div>
            <div className="flex items-center gap-1">
              <span className="w-10 text-amber-300 font-mono-tabular">Dir D:</span>
              {renderInlineInput(blk.lineDx, (v) => update({ lineDx: v }), '1', 'w-12')}
              {renderInlineInput(blk.lineDy, (v) => update({ lineDy: v }), '1', 'w-12')}
              {renderInlineInput(blk.lineDz, (v) => update({ lineDz: v }), '0', 'w-12')}
            </div>
          </div>
        )}

        {/* Shape Dynamic Parameters + Inline Pose & Line Rotation + Live Equation Preview */}
        {blk.type === 'shape' && (
          <>
            {renderShapeParameterRow(blk, update)}
            {blk.useInlinePose && (
              <div className="mx-2 mb-1.5 p-1.5 rounded bg-[#060a14]/75 border border-amber-500/25 space-y-1 text-[10px] text-slate-300">
                <div className="flex items-center gap-1">
                  <span className="w-11 text-sky-300 font-mono-tabular">Pos:</span>
                  {renderInlineInput(blk.posX, (v) => update({ posX: v }), '0', 'w-12')}
                  {renderInlineInput(blk.posY, (v) => update({ posY: v }), '0', 'w-12')}
                  {renderInlineInput(blk.posZ, (v) => update({ posZ: v }), '0', 'w-12')}
                </div>
                <div className="flex items-center gap-1">
                  <span className="w-11 text-amber-300 font-mono-tabular">Line P:</span>
                  {renderInlineInput(blk.linePx, (v) => update({ linePx: v }), '0', 'w-11')}
                  {renderInlineInput(blk.linePy, (v) => update({ linePy: v }), '0', 'w-11')}
                  {renderInlineInput(blk.linePz, (v) => update({ linePz: v }), '0', 'w-11')}
                </div>
                <div className="flex items-center gap-1">
                  <span className="w-11 text-amber-300 font-mono-tabular">Dir/θ°:</span>
                  {renderInlineInput(blk.lineDx, (v) => update({ lineDx: v }), '0', 'w-9')}
                  {renderInlineInput(blk.lineDy, (v) => update({ lineDy: v }), '1', 'w-9')}
                  {renderInlineInput(blk.lineDz, (v) => update({ lineDz: v }), '0', 'w-9')}
                  {renderInlineInput(blk.lineAngle, (v) => update({ lineAngle: v }), '0', 'w-11')}
                </div>
              </div>
            )}
            {liveEqPreview && (
              <div className="px-2.5 pb-1.5 text-[10px] font-mono-tabular text-teal-200/80 truncate">
                {liveEqPreview}
              </div>
            )}
          </>
        )}

        {/* C-Block Mouth for Repeat & If Condition */}
        {isContainer && (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => handleDropInsideContainer(blk.id, e)}
            className="ml-3 mr-1.5 mb-2 pl-2.5 pt-1.5 pb-1.5 rounded-r bg-[#070d18]/90 border border-white/10"
          >
            {(blk.children || []).length === 0 ? (
              <div className="text-[10px] text-slate-500 py-1.5 text-center">
                Drag blocks here or add below
              </div>
            ) : (
              (blk.children || []).map((child) => renderBlock(child, depth + 1))
            )}

            <div className="flex flex-wrap items-center gap-1 pt-1">
              {(['shape', 'move', 'rotate_line', 'anim_wave', 'if_cond'] as BlockType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => addBlock(t, blk.id)}
                  className="px-1.5 py-0.5 rounded bg-[#101a2e] hover:bg-[#192845] border border-white/10 text-[10px] text-slate-300 flex items-center gap-0.5"
                >
                  <Plus className="w-2.5 h-2.5" />
                  {t === 'shape'
                    ? 'Shape'
                    : t === 'move'
                      ? 'Move'
                      : t === 'rotate_line'
                        ? 'Rot Line'
                        : t === 'anim_wave'
                          ? 'Wave'
                          : 'If'}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full gap-2.5 text-slate-200">
      {/* Preset Structure Selector */}
      <div className="flex items-center justify-between gap-2">
        <select
          value={activePresetId}
          onChange={(e) => onLoadPreset(e.target.value)}
          className="flex-1 min-w-0 bg-[#0b1322] border border-sky-500/25 rounded-md px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-400"
        >
          {STUDIO_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              Preset: {p.name}
            </option>
          ))}
        </select>
        <span className="text-[11px] font-mono-tabular text-sky-400 whitespace-nowrap shrink-0">
          {generatedCount} objs
        </span>
      </div>

      {/* Category Filter Tabs */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#080f1d] border border-sky-500/15">
        {(['shape', 'transform', 'logic', 'motion'] as BlockCategory[]).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setActiveCategory(cat)}
            className={`py-1 px-1.5 rounded text-[11px] font-medium transition-colors whitespace-nowrap truncate ${
              activeCategory === cat
                ? 'bg-sky-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {CATEGORY_META[cat].label}
          </button>
        ))}
      </div>

      {/* Draggable / Clickable Palette Strip */}
      <div className="flex flex-wrap gap-1.5">
        {PALETTE.filter((item) => item.category === activeCategory).map((item) => {
          const style = CATEGORY_META[item.category];
          return (
            <button
              key={item.type}
              type="button"
              draggable
              onDragStart={(e) =>
                e.dataTransfer.setData('application/x-block-palette', item.type)
              }
              onClick={() => addBlock(item.type)}
              className={`px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1 transition-transform active:scale-95 ${style.bg} ${style.border} text-slate-100`}
            >
              <Plus className="w-3 h-3" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Interlocking Scratch-like Block Stack */}
      <div className="flex-1 overflow-y-auto pr-1 pt-1 space-y-0.5 min-h-[220px]">
        {blocks.length === 0 ? (
          <div className="h-32 flex items-center justify-center rounded-lg border border-dashed border-sky-500/25 text-xs text-slate-400">
            Click a block above to start generating 3D geometry
          </div>
        ) : (
          blocks.map((blk) => renderBlock(blk, 0))
        )}
      </div>

      <div className="text-[10px] text-slate-400 border-t border-sky-500/15 pt-1.5 font-mono-tabular">
        Shapes support dynamic parameters, equations, inline Pos, & Rotate About Line (P, D, θ)
      </div>
    </div>
  );
};
