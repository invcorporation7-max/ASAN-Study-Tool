import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Box,
  Calculator,
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  Crosshair,
  Eye,
  EyeOff,
  GitBranch,
  Layers,
  Move3d,
  Play,
  Plus,
  Repeat,
  SlidersHorizontal,
  Trash2,
  Variable,
} from 'lucide-react';
import {
  insertBlockForGroup,
  ObjectBlockGroup,
  partitionBlocksByObject,
  swapBlockWithinGroup,
} from '../../engine/blockGrouping';
import { createDefaultBlock, nextBlockId, STUDIO_PRESETS } from '../../engine/blockPresets';
import { getDynamicShapeEquations } from '../../engine/shapeEquations';
import {
  BlockCategory,
  BlockNode,
  BlockType,
  EquationMode,
  MaterialFinish,
  MotionTargetScope,
  MoveCoordMode,
  ReferenceFrameKind,
  SceneObjectSpec,
  SHAPE_CATEGORIES,
  SHAPE_LABELS,
  ShapeKind,
  UnaryOpKind,
} from '../../types/studio';

interface BlockWorkspaceProps {
  blocks: BlockNode[];
  onChangeBlocks: (next: BlockNode[]) => void;
  activePresetId: string;
  onLoadPreset: (presetId: string) => void;
  generatedCount: number;
  compiledVars?: Record<string, number>;
  compiledArrays?: Record<string, number[]>;
  executionLog?: string[];
  availableObjectNames?: string[];
  availableFrameNames?: string[];
  sceneObjects?: SceneObjectSpec[];
  selectedObjectId?: string | null;
  onSelectObjectId?: (id: string | null) => void;
}

interface PaletteItem {
  type: BlockType;
  label: string;
  category: BlockCategory;
}

const PALETTE: PaletteItem[] = [
  { type: 'shape', label: '2D / 3D Shape', category: 'shape' },
  { type: 'move', label: 'Move (Δ Pos)', category: 'transform' },
  { type: 'set_position', label: 'Set Position', category: 'transform' },
  { type: 'set_direction', label: 'Set Direction', category: 'transform' },
  { type: 'rotate', label: 'Rotate (X,Y,Z)', category: 'transform' },
  { type: 'rotate_line', label: 'Rotate About Line', category: 'transform' },
  { type: 'scale', label: 'Scale', category: 'transform' },
  { type: 'repeat', label: 'Repeat Loop', category: 'logic' },
  { type: 'for_loop', label: 'For (init; cond; step)', category: 'logic' },
  { type: 'while_loop', label: 'While Loop', category: 'logic' },
  { type: 'do_while', label: 'Do-While Loop', category: 'logic' },
  { type: 'if_cond', label: 'If / Else-If Ladder', category: 'logic' },
  { type: 'switch_case', label: 'Switch-Case', category: 'logic' },
  { type: 'delay_ms', label: 'Delay (ms)', category: 'logic' },
  { type: 'set_var', label: 'Set Variable', category: 'variables' },
  { type: 'capture_xyz', label: 'Capture Obj (x,y,z)', category: 'variables' },
  { type: 'unary_op', label: 'Unary / += Op', category: 'variables' },
  { type: 'create_array', label: 'Create Array []', category: 'variables' },
  { type: 'sort_array', label: 'Sort Array', category: 'variables' },
  { type: 'search_array', label: 'Search Array', category: 'variables' },
  { type: 'math_eval', label: 'Math / Operator Eval', category: 'math' },
  { type: 'ref_frame', label: 'Reference Frame (Invisible)', category: 'motion' },
  { type: 'frame_motion', label: 'Frame Motion / Gravity', category: 'motion' },
  { type: 'anim_rotate', label: 'Anim Spin', category: 'motion' },
  { type: 'anim_wave', label: 'Anim Wave', category: 'motion' },
  { type: 'anim_orbit', label: 'Anim Orbit', category: 'motion' },
  { type: 'anim_pulse', label: 'Anim Pulse', category: 'motion' },
  { type: 'anim_accelerate', label: 'Anim Velocity & Accel', category: 'motion' },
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
    label: 'Loops & If',
    bg: 'bg-[#3b290c]',
    border: 'border-amber-400/50',
    badge: 'text-amber-300',
  },
  variables: {
    label: 'Variables',
    bg: 'bg-[#381d38]',
    border: 'border-fuchsia-400/45',
    badge: 'text-fuchsia-300',
  },
  math: {
    label: 'Math & Ops',
    bg: 'bg-[#133529]',
    border: 'border-emerald-400/45',
    badge: 'text-emerald-300',
  },
  motion: {
    label: 'Motion',
    bg: 'bg-[#2a1c4d]',
    border: 'border-violet-400/45',
    badge: 'text-violet-300',
  },
};

const JAVA_MATH_CHIPS: { label: string; snippet: string; title: string }[] = [
  { label: 'Math.pow(a,b)', snippet: 'Math.pow(2, 3)', title: 'Power a^b' },
  { label: 'Math.sin', snippet: 'Math.sin(x)', title: 'Sine (radians)' },
  { label: 'Math.cos', snippet: 'Math.cos(x)', title: 'Cosine (radians)' },
  { label: 'Math.tan', snippet: 'Math.tan(x)', title: 'Tangent (radians)' },
  { label: 'Math.atan2', snippet: 'Math.atan2(y, x)', title: 'Arc tangent of y/x' },
  { label: 'Math.sqrt', snippet: 'Math.sqrt(x)', title: 'Square root' },
  { label: 'Math.cbrt', snippet: 'Math.cbrt(x)', title: 'Cube root' },
  { label: 'Math.abs', snippet: 'Math.abs(x)', title: 'Absolute value' },
  { label: 'Math.hypot', snippet: 'Math.hypot(x, y)', title: 'Hypotenuse sqrt(x²+y²)' },
  { label: 'Math.log10', snippet: 'Math.log10(100)', title: 'Base-10 logarithm' },
  { label: 'Math.exp', snippet: 'Math.exp(1)', title: 'e^x' },
  { label: 'Math.round', snippet: 'Math.round(x)', title: 'Nearest integer' },
  { label: 'Math.floor', snippet: 'Math.floor(x)', title: 'Floor' },
  { label: 'Math.ceil', snippet: 'Math.ceil(x)', title: 'Ceiling' },
  { label: 'Math.min/max', snippet: 'Math.max(a, b)', title: 'Minimum / Maximum' },
  { label: 'toRadians', snippet: 'Math.toRadians(45)', title: 'Degrees -> Radians' },
  { label: 'Ternary ?:', snippet: '(i % 2 == 0) ? 1.5 : -1.5', title: 'Java ternary conditional' },
  { label: 'Bitwise &|<<', snippet: '(a & 3) | (1 << 2)', title: 'Bitwise AND, OR, Shift' },
  { label: 'Rel & Logic', snippet: '(x >= 0 && y != 0) || !flag', title: 'Relational & Logical operators' },
];

function getBlockCategory(type: BlockType): BlockCategory {
  if (type === 'shape') return 'shape';
  if (
    type === 'move' ||
    type === 'set_position' ||
    type === 'set_direction' ||
    type === 'rotate' ||
    type === 'rotate_line' ||
    type === 'scale'
  ) {
    return 'transform';
  }
  if (
    type === 'repeat' ||
    type === 'for_loop' ||
    type === 'while_loop' ||
    type === 'do_while' ||
    type === 'if_cond' ||
    type === 'switch_case' ||
    type === 'delay_ms'
  ) {
    return 'logic';
  }
  if (
    type === 'set_var' ||
    type === 'capture_xyz' ||
    type === 'unary_op' ||
    type === 'create_array' ||
    type === 'sort_array' ||
    type === 'search_array'
  ) {
    return 'variables';
  }
  if (type === 'math_eval') return 'math';
  return 'motion';
}

function cloneWithNewIds(node: BlockNode): BlockNode {
  return {
    ...node,
    id: nextBlockId(node.type),
    children: node.children ? node.children.map(cloneWithNewIds) : undefined,
    elseIfBranches: node.elseIfBranches
      ? node.elseIfBranches.map((br) => ({
          ...br,
          id: nextBlockId('elif'),
          children: br.children.map(cloneWithNewIds),
        }))
      : undefined,
    elseChildren: node.elseChildren ? node.elseChildren.map(cloneWithNewIds) : undefined,
    switchCases: node.switchCases
      ? node.switchCases.map((sc) => ({
          ...sc,
          id: nextBlockId('case'),
          children: sc.children.map(cloneWithNewIds),
        }))
      : undefined,
    defaultChildren: node.defaultChildren ? node.defaultChildren.map(cloneWithNewIds) : undefined,
  };
}

function mapChildBranches(node: BlockNode, fn: (arr: BlockNode[]) => BlockNode[]): BlockNode {
  let changed = false;
  const nextChildren = node.children ? fn(node.children) : node.children;
  if (nextChildren !== node.children) changed = true;

  const nextElseIf = node.elseIfBranches
    ? node.elseIfBranches.map((br) => {
        const c = fn(br.children);
        if (c !== br.children) {
          changed = true;
          return { ...br, children: c };
        }
        return br;
      })
    : node.elseIfBranches;

  const nextElse = node.elseChildren ? fn(node.elseChildren) : node.elseChildren;
  if (nextElse !== node.elseChildren) changed = true;

  const nextSwitch = node.switchCases
    ? node.switchCases.map((sc) => {
        const c = fn(sc.children);
        if (c !== sc.children) {
          changed = true;
          return { ...sc, children: c };
        }
        return sc;
      })
    : node.switchCases;

  const nextDefault = node.defaultChildren ? fn(node.defaultChildren) : node.defaultChildren;
  if (nextDefault !== node.defaultChildren) changed = true;

  if (!changed) return node;
  return {
    ...node,
    children: nextChildren,
    elseIfBranches: nextElseIf,
    elseChildren: nextElse,
    switchCases: nextSwitch,
    defaultChildren: nextDefault,
  };
}

function updateBlockInTree(
  list: BlockNode[],
  id: string,
  updater: (b: BlockNode) => BlockNode
): BlockNode[] {
  return list.map((b) => {
    if (b.id === id) return updater(b);
    return mapChildBranches(b, (sub) => updateBlockInTree(sub, id, updater));
  });
}

function deleteBlockInTree(list: BlockNode[], id: string): BlockNode[] {
  return list
    .filter((b) => b.id !== id)
    .map((b) => mapChildBranches(b, (sub) => deleteBlockInTree(sub, id)));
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
  return list.map((b) => mapChildBranches(b, (sub) => moveBlockInTree(sub, id, dir)));
}

function duplicateBlockInTree(list: BlockNode[], id: string): BlockNode[] {
  const idx = list.findIndex((b) => b.id === id);
  if (idx !== -1) {
    const copy = [...list];
    copy.splice(idx + 1, 0, cloneWithNewIds(list[idx]));
    return copy;
  }
  return list.map((b) => mapChildBranches(b, (sub) => duplicateBlockInTree(sub, id)));
}

function appendChildToBranch(
  list: BlockNode[],
  containerId: string,
  branchKey: string,
  child: BlockNode
): BlockNode[] {
  return list.map((b) => {
    if (b.id === containerId) {
      if (branchKey === 'main') {
        return { ...b, children: [...(b.children || []), child] };
      }
      if (branchKey === 'else') {
        return { ...b, elseChildren: [...(b.elseChildren || []), child] };
      }
      if (branchKey === 'default') {
        return { ...b, defaultChildren: [...(b.defaultChildren || []), child] };
      }
      if (branchKey.startsWith('elif:')) {
        const brId = branchKey.slice(5);
        return {
          ...b,
          elseIfBranches: (b.elseIfBranches || []).map((br) =>
            br.id === brId ? { ...br, children: [...br.children, child] } : br
          ),
        };
      }
      if (branchKey.startsWith('case:')) {
        const csId = branchKey.slice(5);
        return {
          ...b,
          switchCases: (b.switchCases || []).map((sc) =>
            sc.id === csId ? { ...sc, children: [...sc.children, child] } : sc
          ),
        };
      }
    }
    return mapChildBranches(b, (sub) => appendChildToBranch(sub, containerId, branchKey, child));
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
    const updated = mapChildBranches(b, (sub) => {
      const r = extractBlockById(sub, id);
      if (r.extracted) extracted = r.extracted;
      return r.rest;
    });
    rest.push(updated);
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
  return list.map((b) => mapChildBranches(b, (sub) => insertBeforeInTree(sub, targetId, nodeToInsert)));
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
  compiledVars = {},
  compiledArrays = {},
  executionLog = [],
  availableObjectNames = [],
  availableFrameNames = [],
  sceneObjects = [],
  selectedObjectId = null,
  onSelectObjectId,
}) => {
  const [activeCategory, setActiveCategory] = useState<BlockCategory>('shape');
  const [showPalette, setShowPalette] = useState(true);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [viewLayout, setViewLayout] = useState<'separated' | 'combined'>('separated');
  const [focusedGroupKey, setFocusedGroupKey] = useState<string>('all');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [activeExprContext, setActiveExprContext] = useState<{
    blockId: string;
    field: keyof BlockNode;
  } | null>(null);

  const stackScrollRef = useRef<HTMLDivElement | null>(null);
  const groupCardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const objectGroups = useMemo(
    () => partitionBlocksByObject(blocks, sceneObjects),
    [blocks, sceneObjects]
  );

  const activeFocusedKey = useMemo(() => {
    if (focusedGroupKey === 'all') return 'all';
    return objectGroups.some((g) => g.key === focusedGroupKey) ? focusedGroupKey : 'all';
  }, [focusedGroupKey, objectGroups]);

  const activeFocusedGroup = useMemo(
    () =>
      activeFocusedKey !== 'all'
        ? objectGroups.find((g) => g.key === activeFocusedKey) || null
        : null,
    [activeFocusedKey, objectGroups]
  );

  // Sync solo focus & smoothly scroll selected object's card into view
  useEffect(() => {
    if (!selectedObjectId) return;
    const match = objectGroups.find((g) => g.sceneObjectIds.includes(selectedObjectId));
    if (!match) return;
    if (focusedGroupKey !== 'all' && match.key !== focusedGroupKey) {
      setFocusedGroupKey(match.key);
    }
    const card = groupCardRefs.current[match.key];
    if (card) {
      card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selectedObjectId, focusedGroupKey, objectGroups]);

  const isTargetableBlock = (blk: BlockNode): boolean =>
    blk.type === 'move' ||
    blk.type === 'set_position' ||
    blk.type === 'set_direction' ||
    blk.type === 'rotate' ||
    blk.type === 'rotate_line' ||
    blk.type === 'scale' ||
    blk.type === 'capture_xyz' ||
    blk.type === 'anim_rotate' ||
    blk.type === 'anim_wave' ||
    blk.type === 'anim_orbit' ||
    blk.type === 'anim_pulse' ||
    blk.type === 'anim_accelerate' ||
    (blk.type === 'frame_motion' && blk.frameMotionMode !== 'view_frame');

  const bindBlockToGroup = (node: BlockNode, group: ObjectBlockGroup): BlockNode => {
    if (group.kind === 'globals') {
      return { ...node, ownerObjectId: 'globals' };
    }
    const next: BlockNode = { ...node, ownerObjectId: group.key };
    if (isTargetableBlock(next) && (group.kind === 'shape_block' || group.kind === 'external_object')) {
      next.targetScope = 'by_name';
      next.targetName = group.name;
    }
    return next;
  };

  const addBlockToGroup = (type: BlockType, group: ObjectBlockGroup) => {
    if (type === 'shape') {
      const created = createDefaultBlock('shape');
      const objCount = objectGroups.filter((g) => g.kind !== 'globals').length + 1;
      created.label = `${SHAPE_LABELS[created.shapeKind || 'cylinder']} ${objCount}`;
      onChangeBlocks([...blocks, created]);
      if (focusedGroupKey !== 'all') setFocusedGroupKey(created.id);
      return;
    }
    const created = bindBlockToGroup(createDefaultBlock(type), group);
    onChangeBlocks(insertBlockForGroup(blocks, group, created));
    setCollapsedGroups((prev) => ({ ...prev, [group.key]: false }));
  };

  const addNewObjectStack = (shapeKind: ShapeKind = 'cube') => {
    const created = createDefaultBlock('shape');
    created.shapeKind = shapeKind;
    const objCount = objectGroups.filter((g) => g.kind !== 'globals').length + 1;
    created.label = `${SHAPE_LABELS[shapeKind]} ${objCount}`;
    onChangeBlocks([...blocks, created]);
    if (viewLayout === 'separated') {
      setFocusedGroupKey(created.id);
    }
  };

  const addBlock = (type: BlockType, parentId?: string, branchKey = 'main') => {
    const created = createDefaultBlock(type);
    if (parentId) {
      onChangeBlocks(appendChildToBranch(blocks, parentId, branchKey, created));
      return;
    }
    if (type === 'shape') {
      const objCount = objectGroups.filter((g) => g.kind !== 'globals').length + 1;
      created.label = `${SHAPE_LABELS[created.shapeKind || 'cylinder']} ${objCount}`;
      onChangeBlocks([...blocks, created]);
      if (viewLayout === 'separated' && focusedGroupKey !== 'all') {
        setFocusedGroupKey(created.id);
      }
      return;
    }
    if (viewLayout === 'separated' && activeFocusedGroup) {
      const bound = bindBlockToGroup(created, activeFocusedGroup);
      onChangeBlocks(insertBlockForGroup(blocks, activeFocusedGroup, bound));
      return;
    }
    if (viewLayout === 'separated' && selectedObjectId) {
      const selGroup = objectGroups.find((g) => g.sceneObjectIds.includes(selectedObjectId));
      if (selGroup && isTargetableBlock(created)) {
        const bound = bindBlockToGroup(created, selGroup);
        onChangeBlocks(insertBlockForGroup(blocks, selGroup, bound));
        return;
      }
    }
    onChangeBlocks([...blocks, created]);
  };

  const findOwnerGroupOfBlock = (blockId: string): ObjectBlockGroup | null => {
    for (const grp of objectGroups) {
      if (grp.blocks.some((b) => b.id === blockId)) return grp;
    }
    return null;
  };

  const handleInsertMathSnippet = (snippet: string) => {
    if (activeExprContext) {
      onChangeBlocks(
        updateBlockInTree(blocks, activeExprContext.blockId, (cur) => {
          const prevVal = String(cur[activeExprContext.field] || '');
          const nextVal = prevVal.trim() ? `${prevVal} + ${snippet}` : snippet;
          return { ...cur, [activeExprContext.field]: nextVal };
        })
      );
      return;
    }
    const created = createDefaultBlock('math_eval');
    created.expr = snippet;
    onChangeBlocks([...blocks, created]);
  };

  const handleDropOnBlock = (targetId: string, e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const targetGrp = findOwnerGroupOfBlock(targetId);
    const paletteType = e.dataTransfer.getData('application/x-block-palette') as BlockType | '';
    if (paletteType) {
      const rawCreated = createDefaultBlock(paletteType);
      const created =
        paletteType !== 'shape' && targetGrp ? bindBlockToGroup(rawCreated, targetGrp) : rawCreated;
      onChangeBlocks(insertBeforeInTree(blocks, targetId, created));
      return;
    }
    const draggedId = e.dataTransfer.getData('application/x-block-id');
    if (!draggedId || draggedId === targetId) return;
    const { extracted, rest } = extractBlockById(blocks, draggedId);
    if (!extracted) return;
    const updatedNode =
      extracted.type !== 'shape' && targetGrp ? bindBlockToGroup(extracted, targetGrp) : extracted;
    onChangeBlocks(insertBeforeInTree(rest, targetId, updatedNode));
    setDraggingId(null);
  };

  const handleDropInsideBranch = (containerId: string, branchKey: string, e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const paletteType = e.dataTransfer.getData('application/x-block-palette') as BlockType | '';
    if (paletteType) {
      addBlock(paletteType, containerId, branchKey);
      return;
    }
    const draggedId = e.dataTransfer.getData('application/x-block-id');
    if (!draggedId || draggedId === containerId) return;
    const { extracted, rest } = extractBlockById(blocks, draggedId);
    if (!extracted) return;
    onChangeBlocks(appendChildToBranch(rest, containerId, branchKey, extracted));
    setDraggingId(null);
  };

  const renderInlineInput = (
    val: string | undefined,
    onChange: (v: string) => void,
    placeholder = '0',
    widthClass = 'w-14',
    exprContext?: { blockId: string; field: keyof BlockNode }
  ) => (
    <input
      type="text"
      value={val ?? ''}
      onFocus={() => exprContext && setActiveExprContext(exprContext)}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`${widthClass} bg-[#060a14]/85 border border-white/15 rounded px-1.5 py-0.5 text-[11px] font-mono-tabular text-slate-100 focus:outline-none focus:border-sky-400`}
    />
  );

  const renderLabeledInput = (
    prefixLabel: string | null,
    val: string | undefined,
    onChange: (v: string) => void,
    opts?: {
      prefixClass?: string;
      suffixLabel?: string;
      suffixClass?: string;
      placeholder?: string;
      widthClass?: string;
      exprContext?: { blockId: string; field: keyof BlockNode };
    }
  ) => (
    <span className="inline-flex items-center rounded bg-[#060a14]/90 border border-white/15 focus-within:border-sky-400 overflow-hidden">
      {prefixLabel && (
        <span
          className={`px-1 py-0.5 text-[10px] font-mono-tabular font-semibold bg-white/[0.04] border-r border-white/10 select-none ${
            opts?.prefixClass || 'text-slate-300'
          }`}
        >
          {prefixLabel}
        </span>
      )}
      <input
        type="text"
        value={val ?? ''}
        onFocus={() => opts?.exprContext && setActiveExprContext(opts.exprContext)}
        onChange={(e) => onChange(e.target.value)}
        placeholder={opts?.placeholder ?? '0'}
        className={`${opts?.widthClass ?? 'w-12'} bg-transparent px-1.5 py-0.5 text-[11px] font-mono-tabular text-slate-100 focus:outline-none`}
      />
      {opts?.suffixLabel && (
        <span
          className={`px-1 py-0.5 text-[10px] font-mono-tabular font-semibold bg-white/[0.04] border-l border-white/10 select-none ${
            opts?.suffixClass || 'text-slate-400'
          }`}
        >
          {opts.suffixLabel}
        </span>
      )}
    </span>
  );

  const renderBranchSlot = (
    containerId: string,
    branchKey: string,
    branchBlocks: BlockNode[],
    depth: number,
    slotLabel?: string
  ) => (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => handleDropInsideBranch(containerId, branchKey, e)}
      className="ml-3 mr-1.5 mb-2 pl-2.5 pt-1.5 pb-1.5 rounded-r bg-[#070d18]/90 border border-white/10"
    >
      {slotLabel && (
        <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/80 mb-1">
          {slotLabel}
        </div>
      )}
      {branchBlocks.length === 0 ? (
        <div className="text-[10px] text-slate-500 py-1.5 text-center">
          Drag blocks here or add below
        </div>
      ) : (
        branchBlocks.map((child) => renderBlock(child, depth + 1))
      )}

      <div className="flex flex-wrap items-center gap-1 pt-1">
        {(
          [
            { type: 'shape', label: 'Shape' },
            { type: 'move', label: 'Move' },
            { type: 'set_position', label: 'Set Pos' },
            { type: 'delay_ms', label: 'Delay ms' },
            { type: 'if_cond', label: 'If' },
            { type: 'set_var', label: 'Var' },
            { type: 'frame_motion', label: 'Gravity/Frame' },
          ] as { type: BlockType; label: string }[]
        ).map((item) => (
          <button
            key={item.type}
            type="button"
            onClick={() => addBlock(item.type, containerId, branchKey)}
            className="px-1.5 py-0.5 rounded bg-[#101a2e] hover:bg-[#192845] border border-white/10 text-[10px] text-slate-300 flex items-center gap-0.5"
          >
            <Plus className="w-2.5 h-2.5" />
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );

  const renderMotionCoordsEditor = (
    blk: BlockNode,
    update: (p: Partial<BlockNode>) => void
  ) => {
    const mode: MoveCoordMode = blk.moveMode || 'xyz';
    return (
      <div className="px-2.5 pb-2 space-y-1.5 text-[10px] text-slate-300">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <select
            value={mode}
            onChange={(e) => update({ moveMode: e.target.value as MoveCoordMode })}
            className="bg-[#060a14]/90 border border-white/15 rounded px-1.5 py-0.5 text-[10px] text-sky-200 font-medium"
          >
            <option value="xyz">Cartesian (x: val, y: val, z: val)</option>
            <option value="vector">Vector (x î + y ĵ + z k̂)</option>
            <option value="polar">Polar / Spherical (r, θ°, φ°)</option>
            <option value="dist_dir">Distance d &amp; Unit Dir (î, ĵ, k̂)</option>
          </select>
          <span className="text-[9.5px] font-mono-tabular text-slate-400">
            <span className="text-rose-300">+X (î)</span> Right ·{' '}
            <span className="text-emerald-300">+Y (ĵ)</span> Up ·{' '}
            <span className="text-sky-300">+Z (k̂)</span> Fwd
          </span>
        </div>

        {mode === 'xyz' && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-semibold text-slate-400">Cartesian:</span>
            {renderLabeledInput('x:', blk.x, (v) => update({ x: v }), {
              prefixClass: 'text-rose-300',
              suffixLabel: 'm',
              placeholder: '0',
              widthClass: 'w-14',
              exprContext: { blockId: blk.id, field: 'x' },
            })}
            {renderLabeledInput('y:', blk.y, (v) => update({ y: v }), {
              prefixClass: 'text-emerald-300',
              suffixLabel: 'm',
              placeholder: '0',
              widthClass: 'w-14',
              exprContext: { blockId: blk.id, field: 'y' },
            })}
            {renderLabeledInput('z:', blk.z, (v) => update({ z: v }), {
              prefixClass: 'text-sky-300',
              suffixLabel: 'm',
              placeholder: '0',
              widthClass: 'w-14',
              exprContext: { blockId: blk.id, field: 'z' },
            })}
          </div>
        )}

        {mode === 'vector' && (
          <div className="flex flex-wrap items-center gap-1 font-mono-tabular">
            <span className="text-[11px] font-semibold text-sky-200 mr-0.5">v⃗ =</span>
            {renderLabeledInput(null, blk.x, (v) => update({ x: v }), {
              suffixLabel: 'î',
              suffixClass: 'text-rose-300 font-bold',
              placeholder: '0',
              widthClass: 'w-14',
              exprContext: { blockId: blk.id, field: 'x' },
            })}
            <span className="text-slate-400 font-bold">+</span>
            {renderLabeledInput(null, blk.y, (v) => update({ y: v }), {
              suffixLabel: 'ĵ',
              suffixClass: 'text-emerald-300 font-bold',
              placeholder: '0',
              widthClass: 'w-14',
              exprContext: { blockId: blk.id, field: 'y' },
            })}
            <span className="text-slate-400 font-bold">+</span>
            {renderLabeledInput(null, blk.z, (v) => update({ z: v }), {
              suffixLabel: 'k̂',
              suffixClass: 'text-sky-300 font-bold',
              placeholder: '0',
              widthClass: 'w-14',
              exprContext: { blockId: blk.id, field: 'z' },
            })}
          </div>
        )}

        {mode === 'polar' && (
          <div className="flex flex-wrap items-center gap-1.5">
            {renderLabeledInput('r:', blk.r, (v) => update({ r: v }), {
              prefixClass: 'text-amber-300',
              suffixLabel: 'm',
              placeholder: '2',
              widthClass: 'w-12',
              exprContext: { blockId: blk.id, field: 'r' },
            })}
            {renderLabeledInput('θ (az):', blk.theta, (v) => update({ theta: v }), {
              prefixClass: 'text-sky-300',
              suffixLabel: '°',
              placeholder: '45',
              widthClass: 'w-12',
              exprContext: { blockId: blk.id, field: 'theta' },
            })}
            {renderLabeledInput('φ (elev):', blk.phi, (v) => update({ phi: v }), {
              prefixClass: 'text-emerald-300',
              suffixLabel: '°',
              placeholder: '90',
              widthClass: 'w-12',
              exprContext: { blockId: blk.id, field: 'phi' },
            })}
          </div>
        )}

        {mode === 'dist_dir' && (
          <div className="flex flex-wrap items-center gap-1 font-mono-tabular">
            {renderLabeledInput('d:', blk.distance, (v) => update({ distance: v }), {
              prefixClass: 'text-amber-300',
              suffixLabel: 'm',
              placeholder: '1.5',
              widthClass: 'w-11',
              exprContext: { blockId: blk.id, field: 'distance' },
            })}
            <span className="text-slate-400 ml-0.5">along d̂ =</span>
            {renderLabeledInput(null, blk.dx, (v) => update({ dx: v }), {
              suffixLabel: 'î',
              suffixClass: 'text-rose-300 font-bold',
              placeholder: '1',
              widthClass: 'w-10',
              exprContext: { blockId: blk.id, field: 'dx' },
            })}
            <span className="text-slate-400">+</span>
            {renderLabeledInput(null, blk.dy, (v) => update({ dy: v }), {
              suffixLabel: 'ĵ',
              suffixClass: 'text-emerald-300 font-bold',
              placeholder: '0',
              widthClass: 'w-10',
              exprContext: { blockId: blk.id, field: 'dy' },
            })}
            <span className="text-slate-400">+</span>
            {renderLabeledInput(null, blk.dz, (v) => update({ dz: v }), {
              suffixLabel: 'k̂',
              suffixClass: 'text-sky-300 font-bold',
              placeholder: '0',
              widthClass: 'w-10',
              exprContext: { blockId: blk.id, field: 'dz' },
            })}
          </div>
        )}
      </div>
    );
  };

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

  const renderBlock = (
    blk: BlockNode,
    depth = 0,
    ownerGroup?: ObjectBlockGroup
  ): React.ReactNode => {
    const cat = getBlockCategory(blk.type);
    const style = CATEGORY_META[cat];
    const isLoopContainer =
      blk.type === 'repeat' ||
      blk.type === 'for_loop' ||
      blk.type === 'while_loop' ||
      blk.type === 'do_while';

    const update = (patch: Partial<BlockNode>) => {
      if (blk.type === 'shape' && typeof patch.label === 'string') {
        const prevLabel = (blk.label || '').trim().toLowerCase();
        const nextLabel = patch.label;
        onChangeBlocks(
          blocks.map((item) => {
            if (item.id === blk.id) return { ...item, ...patch };
            if (
              item.ownerObjectId === blk.id ||
              (prevLabel &&
                item.targetScope === 'by_name' &&
                (item.targetName || '').trim().toLowerCase() === prevLabel)
            ) {
              return { ...item, targetName: nextLabel };
            }
            return mapChildBranches(item, (sub) => updateBlockInTree(sub, blk.id, (c) => ({ ...c, ...patch })));
          })
        );
        return;
      }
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
              >
                Pose/Line
              </button>
            </>
          )}

          {blk.type === 'move' && (
            <>
              <Move3d className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span className="font-semibold text-sky-200">Move (Δ Pos)</span>
            </>
          )}

          {blk.type === 'set_position' && (
            <>
              <Crosshair className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span className="font-semibold text-sky-200">Set Position</span>
            </>
          )}

          {blk.type === 'set_direction' && (
            <>
              <Compass className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span className="font-semibold text-sky-200">Set Dir</span>
              <span className="text-slate-300 font-mono-tabular">d̂ =</span>
              {renderLabeledInput(null, blk.dx, (v) => update({ dx: v }), {
                suffixLabel: 'î',
                suffixClass: 'text-rose-300 font-bold',
                placeholder: '1',
                widthClass: 'w-10',
              })}
              <span className="text-slate-400">+</span>
              {renderLabeledInput(null, blk.dy, (v) => update({ dy: v }), {
                suffixLabel: 'ĵ',
                suffixClass: 'text-emerald-300 font-bold',
                placeholder: '0',
                widthClass: 'w-10',
              })}
              <span className="text-slate-400">+</span>
              {renderLabeledInput(null, blk.dz, (v) => update({ dz: v }), {
                suffixLabel: 'k̂',
                suffixClass: 'text-sky-300 font-bold',
                placeholder: '0',
                widthClass: 'w-10',
              })}
            </>
          )}

          {blk.type === 'rotate' && (
            <>
              <span className="font-semibold text-sky-200">Rotate Euler</span>
              {renderLabeledInput('rx:', blk.x, (v) => update({ x: v }), {
                prefixClass: 'text-rose-300',
                suffixLabel: '°',
                placeholder: '0',
                widthClass: 'w-11',
              })}
              {renderLabeledInput('ry:', blk.y, (v) => update({ y: v }), {
                prefixClass: 'text-emerald-300',
                suffixLabel: '°',
                placeholder: '0',
                widthClass: 'w-12',
              })}
              {renderLabeledInput('rz:', blk.z, (v) => update({ z: v }), {
                prefixClass: 'text-sky-300',
                suffixLabel: '°',
                placeholder: '0',
                widthClass: 'w-11',
              })}
            </>
          )}

          {blk.type === 'rotate_line' && (
            <>
              <Compass className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-semibold text-sky-200">Rotate About Line</span>
              {renderLabeledInput('θ:', blk.lineAngle, (v) => update({ lineAngle: v }), {
                prefixClass: 'text-amber-300',
                suffixLabel: '°',
                placeholder: '45',
                widthClass: 'w-12',
              })}
            </>
          )}

          {blk.type === 'scale' && (
            <>
              <span className="font-semibold text-sky-200">Scale</span>
              {renderLabeledInput('sx:', blk.x, (v) => update({ x: v }), {
                prefixClass: 'text-rose-300',
                suffixLabel: '×',
                placeholder: '1',
                widthClass: 'w-10',
              })}
              {renderLabeledInput('sy:', blk.y, (v) => update({ y: v }), {
                prefixClass: 'text-emerald-300',
                suffixLabel: '×',
                placeholder: '1',
                widthClass: 'w-10',
              })}
              {renderLabeledInput('sz:', blk.z, (v) => update({ z: v }), {
                prefixClass: 'text-sky-300',
                suffixLabel: '×',
                placeholder: '1',
                widthClass: 'w-10',
              })}
            </>
          )}

          {blk.type === 'repeat' && (
            <>
              <Repeat className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-semibold text-amber-200">Repeat</span>
              {renderLabeledInput('count:', blk.count, (v) => update({ count: v }), {
                prefixClass: 'text-amber-300',
                placeholder: '6',
                widthClass: 'w-10',
              })}
              {renderLabeledInput('index:', blk.varName, (v) => update({ varName: v }), {
                prefixClass: 'text-amber-200/80',
                placeholder: 'i',
                widthClass: 'w-8',
              })}
            </>
          )}

          {blk.type === 'for_loop' && (
            <>
              <Repeat className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-semibold text-amber-200">For</span>
              {renderLabeledInput('var:', blk.initVar, (v) => update({ initVar: v }), {
                prefixClass: 'text-amber-300',
                placeholder: 'k',
                widthClass: 'w-7',
              })}
              <span>=</span>
              {renderInlineInput(blk.initExpr, (v) => update({ initExpr: v }), '0', 'w-9')}
              <span>;</span>
              {renderLabeledInput('while:', blk.condition, (v) => update({ condition: v }), {
                prefixClass: 'text-amber-200/80',
                placeholder: 'k < 5',
                widthClass: 'w-14',
              })}
              <span>;</span>
              {renderLabeledInput('step:', blk.stepExpr, (v) => update({ stepExpr: v }), {
                prefixClass: 'text-amber-200/80',
                placeholder: 'k + 1',
                widthClass: 'w-12',
              })}
            </>
          )}

          {(blk.type === 'while_loop' || blk.type === 'do_while') && (
            <>
              <Repeat className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-semibold text-amber-200">
                {blk.type === 'do_while' ? 'Do-While' : 'While'}
              </span>
              {renderLabeledInput('cond:', blk.condition, (v) => update({ condition: v }), {
                prefixClass: 'text-amber-300',
                placeholder: 'k < 4',
                widthClass: 'w-24',
                exprContext: { blockId: blk.id, field: 'condition' },
              })}
            </>
          )}

          {blk.type === 'if_cond' && (
            <>
              <GitBranch className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-semibold text-amber-200">If</span>
              {renderLabeledInput('cond:', blk.condition, (v) => update({ condition: v }), {
                prefixClass: 'text-amber-300',
                placeholder: 'i % 2 == 0',
                widthClass: 'w-20',
                exprContext: { blockId: blk.id, field: 'condition' },
              })}
              <select
                value={blk.ifMode || 'if_else'}
                onChange={(e) =>
                  update({
                    ifMode: e.target.value as 'if' | 'if_else' | 'ladder',
                    elseIfBranches:
                      e.target.value === 'ladder' && (!blk.elseIfBranches || blk.elseIfBranches.length === 0)
                        ? [{ id: nextBlockId('elif'), condition: 'i == 1', children: [] }]
                        : blk.elseIfBranches,
                  })
                }
                className="bg-[#060a14]/90 border border-white/15 rounded px-1 py-0.5 text-[10px] text-amber-200"
              >
                <option value="if">Simple If</option>
                <option value="if_else">If / Else</option>
                <option value="ladder">If / Else-If Ladder</option>
              </select>
            </>
          )}

          {blk.type === 'switch_case' && (
            <>
              <GitBranch className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-semibold text-amber-200">Switch</span>
              {renderLabeledInput('expr:', blk.switchExpr, (v) => update({ switchExpr: v }), {
                prefixClass: 'text-amber-300',
                placeholder: 'i % 3',
                widthClass: 'w-16',
                exprContext: { blockId: blk.id, field: 'switchExpr' },
              })}
              <button
                type="button"
                onClick={() =>
                  update({
                    switchCases: [
                      ...(blk.switchCases || []),
                      {
                        id: nextBlockId('case'),
                        matchValue: String((blk.switchCases || []).length),
                        children: [],
                      },
                    ],
                  })
                }
                className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[10px] text-amber-200"
              >
                + Case
              </button>
            </>
          )}

          {blk.type === 'delay_ms' && (
            <>
              <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-semibold text-amber-200">Delay</span>
              {renderLabeledInput('Δt:', blk.delayMs, (v) => update({ delayMs: v }), {
                prefixClass: 'text-amber-300',
                suffixLabel: 'ms',
                placeholder: '500',
                widthClass: 'w-14',
                exprContext: { blockId: blk.id, field: 'delayMs' },
              })}
            </>
          )}

          {(blk.type === 'set_var' || blk.type === 'math_eval') && (
            <>
              {blk.type === 'math_eval' ? (
                <Calculator className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              ) : (
                <Variable className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
              )}
              <span className="font-semibold text-slate-100">
                {blk.type === 'math_eval' ? 'Eval' : 'Var'}
              </span>
              {renderLabeledInput('name:', blk.varName, (v) => update({ varName: v }), {
                prefixClass: blk.type === 'math_eval' ? 'text-emerald-300' : 'text-fuchsia-300',
                placeholder: 'r',
                widthClass: 'w-12',
              })}
              <span>=</span>
              {renderLabeledInput('expr:', blk.expr, (v) => update({ expr: v }), {
                prefixClass: 'text-slate-400',
                placeholder: 'u * t - 0.5 * g * t^2',
                widthClass: 'w-28',
                exprContext: { blockId: blk.id, field: 'expr' },
              })}
            </>
          )}

          {blk.type === 'unary_op' && (
            <>
              <Variable className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
              {renderLabeledInput('var:', blk.varName, (v) => update({ varName: v }), {
                prefixClass: 'text-fuchsia-300',
                placeholder: 'k',
                widthClass: 'w-10',
              })}
              <select
                value={blk.unaryOp || 'inc'}
                onChange={(e) => update({ unaryOp: e.target.value as UnaryOpKind })}
                className="bg-[#060a14]/90 border border-white/15 rounded px-1 py-0.5 text-[10px] font-mono-tabular text-fuchsia-200"
              >
                <option value="inc">++ (Increment)</option>
                <option value="dec">-- (Decrement)</option>
                <option value="neg">-x (Negate)</option>
                <option value="not">!x (Logical NOT)</option>
                <option value="bitnot">~x (Bitwise NOT)</option>
                <option value="add_assign">+=</option>
                <option value="sub_assign">-=</option>
                <option value="mul_assign">*=</option>
                <option value="div_assign">/=</option>
              </select>
              {(blk.unaryOp === 'add_assign' ||
                blk.unaryOp === 'sub_assign' ||
                blk.unaryOp === 'mul_assign' ||
                blk.unaryOp === 'div_assign') &&
                renderLabeledInput('val:', blk.expr, (v) => update({ expr: v }), {
                  prefixClass: 'text-slate-400',
                  placeholder: '1',
                  widthClass: 'w-12',
                  exprContext: { blockId: blk.id, field: 'expr' },
                })}
            </>
          )}

          {blk.type === 'create_array' && (
            <>
              <Variable className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
              <span className="font-semibold text-fuchsia-200">Array</span>
              {renderLabeledInput('name:', blk.varName, (v) => update({ varName: v }), {
                prefixClass: 'text-fuchsia-300',
                placeholder: 'arr',
                widthClass: 'w-12',
              })}
              <span>= [</span>
              {renderInlineInput(blk.arrayValues, (v) => update({ arrayValues: v }), '1, 2, 3', 'w-28')}
              <span>]</span>
            </>
          )}

          {blk.type === 'sort_array' && (
            <>
              <Variable className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
              <span className="font-semibold text-fuchsia-200">Sort</span>
              {renderLabeledInput('arr:', blk.varName, (v) => update({ varName: v }), {
                prefixClass: 'text-fuchsia-300',
                placeholder: 'arr',
                widthClass: 'w-12',
              })}
              <select
                value={blk.sortOrder || 'asc'}
                onChange={(e) => update({ sortOrder: e.target.value as 'asc' | 'desc' })}
                className="bg-[#060a14]/90 border border-white/15 rounded px-1 py-0.5 text-[10px] text-fuchsia-200"
              >
                <option value="asc">Asc ↑</option>
                <option value="desc">Desc ↓</option>
              </select>
            </>
          )}

          {blk.type === 'search_array' && (
            <>
              <Variable className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
              <span className="font-semibold text-fuchsia-200">Search</span>
              {renderLabeledInput('arr:', blk.varName, (v) => update({ varName: v }), {
                prefixClass: 'text-fuchsia-300',
                placeholder: 'arr',
                widthClass: 'w-11',
              })}
              <select
                value={blk.searchAlgo || 'binary'}
                onChange={(e) => update({ searchAlgo: e.target.value as 'linear' | 'binary' })}
                className="bg-[#060a14]/90 border border-white/15 rounded px-1 py-0.5 text-[10px] text-fuchsia-200"
              >
                <option value="linear">Linear</option>
                <option value="binary">Binary</option>
              </select>
              {renderLabeledInput('target:', blk.targetExpr, (v) => update({ targetExpr: v }), {
                prefixClass: 'text-slate-400',
                placeholder: '1.6',
                widthClass: 'w-10',
              })}
              {renderLabeledInput('→ idx:', blk.resultVar, (v) => update({ resultVar: v }), {
                prefixClass: 'text-fuchsia-300',
                placeholder: 'idx',
                widthClass: 'w-10',
              })}
            </>
          )}

          {blk.type === 'capture_xyz' && (
            <>
              <Crosshair className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
              <span className="font-semibold text-fuchsia-200">Capture (x,y,z)</span>
              {renderLabeledInput('prefix:', blk.varName, (v) => update({ varName: v }), {
                prefixClass: 'text-fuchsia-300',
                placeholder: 'cube',
                widthClass: 'w-14',
              })}
              <span className="text-[10px] text-fuchsia-200/75 font-mono-tabular">→ _x, _y, _z</span>
            </>
          )}

          {blk.type === 'ref_frame' && (
            <>
              <Compass className="w-3.5 h-3.5 text-violet-300 shrink-0" />
              <span className="font-semibold text-violet-200">Ref Frame</span>
              <select
                value={blk.frameKind || 'translational'}
                onChange={(e) => {
                  const fk = e.target.value as ReferenceFrameKind;
                  update({
                    frameKind: fk,
                    ay: fk === 'non_inertial' ? '9.81' : fk === 'inertial' ? '0' : blk.ay,
                    speed: fk === 'rotational' && (!blk.speed || blk.speed === '0') ? '35' : blk.speed,
                  });
                }}
                className="bg-[#060a14]/90 border border-white/15 rounded px-1 py-0.5 text-[10px] text-violet-100"
              >
                <option value="inertial">Inertial (Static)</option>
                <option value="translational">Translational (v⃗, a⃗)</option>
                <option value="non_inertial">Non-Inertial (Gravity g⃗)</option>
                <option value="rotational">Rotational (ω)</option>
                <option value="curvilinear">Curvilinear (Frenet)</option>
              </select>
              {renderLabeledInput('tag:', blk.label, (v) => update({ label: v }), {
                prefixClass: 'text-violet-300',
                placeholder: 'Frame S′',
                widthClass: 'w-24',
              })}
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

          {blk.type === 'anim_accelerate' && (
            <>
              <Play className="w-3 h-3 text-violet-300 shrink-0" />
              <span className="font-semibold text-violet-200">Kinematics (v₀, a)</span>
            </>
          )}

          {blk.type === 'frame_motion' && (
            <>
              <Compass className="w-3.5 h-3.5 text-violet-300 shrink-0" />
              <span className="font-semibold text-violet-200">Frame Motion</span>
              <select
                value={blk.frameMotionMode || 'gravity'}
                onChange={(e) =>
                  update({
                    frameMotionMode: e.target.value as 'gravity' | 'non_inertial' | 'view_frame',
                    ay:
                      e.target.value === 'non_inertial' || e.target.value === 'view_frame'
                        ? '9.81'
                        : '-9.81',
                  })
                }
                className="bg-[#060a14]/90 border border-white/15 rounded px-1.5 py-0.5 text-[10px] text-violet-100"
              >
                <option value="gravity">Gravity / Projectile Field</option>
                <option value="non_inertial">Non-Inertial Frame (-a_frame)</option>
                <option value="view_frame">Drive 3D Observation Frame</option>
              </select>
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
              onClick={() => {
                if (ownerGroup && depth === 0) {
                  onChangeBlocks(
                    swapBlockWithinGroup(
                      blocks,
                      blk.id,
                      -1,
                      ownerGroup.blocks.map((b) => b.id)
                    )
                  );
                } else {
                  onChangeBlocks(moveBlockInTree(blocks, blk.id, -1));
                }
              }}
              className="p-1 rounded hover:bg-white/10 text-slate-300"
              title="Move up"
            >
              <ArrowUp className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (ownerGroup && depth === 0) {
                  onChangeBlocks(
                    swapBlockWithinGroup(
                      blocks,
                      blk.id,
                      1,
                      ownerGroup.blocks.map((b) => b.id)
                    )
                  );
                } else {
                  onChangeBlocks(moveBlockInTree(blocks, blk.id, 1));
                }
              }}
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

        {(blk.type === 'move' ||
          blk.type === 'set_position' ||
          blk.type === 'set_direction' ||
          blk.type === 'rotate' ||
          blk.type === 'rotate_line' ||
          blk.type === 'scale' ||
          blk.type === 'capture_xyz' ||
          blk.type === 'anim_rotate' ||
          blk.type === 'anim_wave' ||
          blk.type === 'anim_orbit' ||
          blk.type === 'anim_pulse' ||
          blk.type === 'anim_accelerate' ||
          (blk.type === 'frame_motion' && blk.frameMotionMode !== 'view_frame')) && (
          <div className="px-2.5 pb-1.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-300">
            <span className="font-semibold text-amber-300/90">Target:</span>
            <select
              value={blk.targetScope || 'last'}
              onChange={(e) => {
                const nextScope = e.target.value as MotionTargetScope;
                update({
                  targetScope: nextScope,
                  targetName:
                    nextScope === 'by_name' && !blk.targetName
                      ? availableObjectNames[0] || ''
                      : nextScope === 'ref_frame' && !blk.targetName
                        ? availableFrameNames[0] || ''
                        : blk.targetName,
                });
              }}
              className="bg-[#060a14]/90 border border-white/15 rounded px-1.5 py-0.5 text-[10px] text-amber-100"
              title="Define which object or reference frame undergoes this motion/rotation"
            >
              <option value="last">Last Created Shape</option>
              <option value="by_name">Named Object</option>
              <option value="all_objects">All Shapes</option>
              <option value="ref_frame">Reference Frame</option>
            </select>
            {(blk.targetScope === 'by_name' || blk.targetScope === 'ref_frame') && (
              <>
                <select
                  value={blk.targetName || ''}
                  onChange={(e) => update({ targetName: e.target.value })}
                  className="bg-[#060a14]/90 border border-white/15 rounded px-1.5 py-0.5 text-[10px] text-sky-200 max-w-[120px]"
                >
                  <option value="">
                    {blk.targetScope === 'ref_frame' ? 'Latest Frame' : 'Pick Object...'}
                  </option>
                  {(blk.targetScope === 'ref_frame'
                    ? availableFrameNames
                    : availableObjectNames
                  ).map((nm) => (
                    <option key={nm} value={nm}>
                      {nm}
                    </option>
                  ))}
                </select>
                {renderInlineInput(
                  blk.targetName,
                  (v) => update({ targetName: v }),
                  blk.targetScope === 'ref_frame' ? 'Frame name' : 'Object tag',
                  'w-20'
                )}
              </>
            )}
          </div>
        )}

        {(blk.type === 'move' || blk.type === 'set_position') && renderMotionCoordsEditor(blk, update)}

        {blk.type === 'ref_frame' && (
          <div className="px-2.5 pb-2 space-y-1.5 text-[10px] text-slate-300 font-mono-tabular">
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-sky-300 font-semibold w-12">Origin:</span>
              {renderLabeledInput('x:', blk.posX, (v) => update({ posX: v }), {
                prefixClass: 'text-rose-300',
                suffixLabel: 'm',
                placeholder: '0',
                widthClass: 'w-10',
              })}
              {renderLabeledInput('y:', blk.posY, (v) => update({ posY: v }), {
                prefixClass: 'text-emerald-300',
                suffixLabel: 'm',
                placeholder: '0',
                widthClass: 'w-10',
              })}
              {renderLabeledInput('z:', blk.posZ, (v) => update({ posZ: v }), {
                prefixClass: 'text-sky-300',
                suffixLabel: 'm',
                placeholder: '0',
                widthClass: 'w-10',
              })}
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-amber-300 font-semibold w-12">Dir d̂ =</span>
              {renderLabeledInput(null, blk.dx, (v) => update({ dx: v }), {
                suffixLabel: 'î',
                suffixClass: 'text-rose-300 font-bold',
                placeholder: '1',
                widthClass: 'w-9',
              })}
              <span className="text-slate-400">+</span>
              {renderLabeledInput(null, blk.dy, (v) => update({ dy: v }), {
                suffixLabel: 'ĵ',
                suffixClass: 'text-emerald-300 font-bold',
                placeholder: '0',
                widthClass: 'w-9',
              })}
              <span className="text-slate-400">+</span>
              {renderLabeledInput(null, blk.dz, (v) => update({ dz: v }), {
                suffixLabel: 'k̂',
                suffixClass: 'text-sky-300 font-bold',
                placeholder: '0',
                widthClass: 'w-9',
              })}
            </div>
            {blk.frameKind === 'curvilinear' ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-emerald-300 font-semibold w-12">Curve:</span>
                {renderLabeledInput('R:', blk.curveRadius, (v) => update({ curveRadius: v }), {
                  prefixClass: 'text-emerald-300',
                  suffixLabel: 'm',
                  placeholder: '3.0',
                  widthClass: 'w-10',
                })}
                {renderLabeledInput('ω:', blk.curveSpeed, (v) => update({ curveSpeed: v }), {
                  prefixClass: 'text-emerald-300',
                  suffixLabel: 'rad/s',
                  placeholder: '0.85',
                  widthClass: 'w-10',
                })}
                <select
                  value={blk.curvePlane || 'xz'}
                  onChange={(e) => update({ curvePlane: e.target.value as 'xz' | 'xy' | 'yz' })}
                  className="bg-[#060a14]/85 border border-white/15 rounded px-1 py-0.5 text-[10px] text-emerald-100"
                >
                  <option value="xz">Plane: XZ</option>
                  <option value="xy">Plane: XY</option>
                  <option value="yz">Plane: YZ</option>
                </select>
                {renderLabeledInput('pitch:', blk.curvePitch, (v) => update({ curvePitch: v }), {
                  prefixClass: 'text-amber-300',
                  suffixLabel: 'm/s',
                  placeholder: '0.2',
                  widthClass: 'w-10',
                })}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-emerald-300 font-semibold w-12">Vel v⃗₀ =</span>
                  {renderLabeledInput(null, blk.vx, (v) => update({ vx: v }), {
                    suffixLabel: 'î',
                    suffixClass: 'text-rose-300 font-bold',
                    placeholder: '0',
                    widthClass: 'w-10',
                  })}
                  <span className="text-slate-400">+</span>
                  {renderLabeledInput(null, blk.vy, (v) => update({ vy: v }), {
                    suffixLabel: 'ĵ',
                    suffixClass: 'text-emerald-300 font-bold',
                    placeholder: '0',
                    widthClass: 'w-10',
                  })}
                  <span className="text-slate-400">+</span>
                  {renderLabeledInput(null, blk.vz, (v) => update({ vz: v }), {
                    suffixLabel: 'k̂',
                    suffixClass: 'text-sky-300 font-bold',
                    placeholder: '0',
                    widthClass: 'w-10',
                  })}
                  <span className="text-[9.5px] text-slate-400 ml-0.5">m/s</span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-rose-300 font-semibold w-12">Acc a⃗ =</span>
                  {renderLabeledInput(null, blk.ax, (v) => update({ ax: v }), {
                    suffixLabel: 'î',
                    suffixClass: 'text-rose-300 font-bold',
                    placeholder: '0',
                    widthClass: 'w-10',
                  })}
                  <span className="text-slate-400">+</span>
                  {renderLabeledInput(null, blk.ay, (v) => update({ ay: v }), {
                    suffixLabel: 'ĵ',
                    suffixClass: 'text-emerald-300 font-bold',
                    placeholder: blk.frameKind === 'non_inertial' ? '9.81' : '0',
                    widthClass: 'w-10',
                  })}
                  <span className="text-slate-400">+</span>
                  {renderLabeledInput(null, blk.az, (v) => update({ az: v }), {
                    suffixLabel: 'k̂',
                    suffixClass: 'text-sky-300 font-bold',
                    placeholder: '0',
                    widthClass: 'w-10',
                  })}
                  <span className="text-[9.5px] text-slate-400 ml-0.5">m/s²</span>
                </div>
              </>
            )}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-violet-300 font-semibold">Spin:</span>
              <select
                value={blk.axis || 'y'}
                onChange={(e) => update({ axis: e.target.value as 'x' | 'y' | 'z' })}
                className="bg-[#060a14]/85 border border-white/15 rounded px-1 py-0.5 text-[10px] text-violet-100"
              >
                <option value="x">Axis: X (î)</option>
                <option value="y">Axis: Y (ĵ)</option>
                <option value="z">Axis: Z (k̂)</option>
              </select>
              {renderLabeledInput('ω:', blk.speed, (v) => update({ speed: v }), {
                prefixClass: 'text-violet-300',
                suffixLabel: '°/s',
                placeholder: '0',
                widthClass: 'w-10',
              })}
              {renderLabeledInput('T:', blk.cyclePeriod, (v) => update({ cyclePeriod: v }), {
                prefixClass: 'text-slate-400',
                suffixLabel: 's',
                placeholder: '0',
                widthClass: 'w-9',
              })}
              <label className="ml-auto flex items-center gap-1 text-sky-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(blk.syncToSlice2D)}
                  onChange={(e) => update({ syncToSlice2D: e.target.checked })}
                  className="accent-sky-400"
                />
                <span>2D Slice</span>
              </label>
            </div>
          </div>
        )}

        {blk.type === 'anim_accelerate' && (
          <div className="px-2.5 pb-2 space-y-1 text-[10px] text-slate-300 font-mono-tabular">
            <div className="flex flex-wrap items-center gap-1">
              <span className="w-10 text-sky-300 font-semibold">v⃗₀ =</span>
              {renderLabeledInput(null, blk.vx, (v) => update({ vx: v }), {
                suffixLabel: 'î',
                suffixClass: 'text-rose-300 font-bold',
                placeholder: '0.8',
                widthClass: 'w-11',
              })}
              <span className="text-slate-400">+</span>
              {renderLabeledInput(null, blk.vy, (v) => update({ vy: v }), {
                suffixLabel: 'ĵ',
                suffixClass: 'text-emerald-300 font-bold',
                placeholder: '0',
                widthClass: 'w-11',
              })}
              <span className="text-slate-400">+</span>
              {renderLabeledInput(null, blk.vz, (v) => update({ vz: v }), {
                suffixLabel: 'k̂',
                suffixClass: 'text-sky-300 font-bold',
                placeholder: '0',
                widthClass: 'w-11',
              })}
              <span className="text-[9.5px] text-slate-400">m/s</span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <span className="w-10 text-amber-300 font-semibold">a⃗ =</span>
              {renderLabeledInput(null, blk.ax, (v) => update({ ax: v }), {
                suffixLabel: 'î',
                suffixClass: 'text-rose-300 font-bold',
                placeholder: '0.2',
                widthClass: 'w-11',
              })}
              <span className="text-slate-400">+</span>
              {renderLabeledInput(null, blk.ay, (v) => update({ ay: v }), {
                suffixLabel: 'ĵ',
                suffixClass: 'text-emerald-300 font-bold',
                placeholder: '0',
                widthClass: 'w-11',
              })}
              <span className="text-slate-400">+</span>
              {renderLabeledInput(null, blk.az, (v) => update({ az: v }), {
                suffixLabel: 'k̂',
                suffixClass: 'text-sky-300 font-bold',
                placeholder: '0',
                widthClass: 'w-11',
              })}
              <span className="text-[9.5px] text-slate-400">m/s²</span>
            </div>
          </div>
        )}

        {blk.type === 'frame_motion' && (
          <div className="px-2.5 pb-2 space-y-1.5 text-[10px] text-slate-300 font-mono-tabular">
            <div className="flex flex-wrap items-center gap-1">
              <span className="w-16 text-sky-300 font-semibold">Launch v⃗₀ =</span>
              {renderLabeledInput(null, blk.vx, (v) => update({ vx: v }), {
                suffixLabel: 'î',
                suffixClass: 'text-rose-300 font-bold',
                placeholder: '2.2',
                widthClass: 'w-11',
              })}
              <span className="text-slate-400">+</span>
              {renderLabeledInput(null, blk.vy, (v) => update({ vy: v }), {
                suffixLabel: 'ĵ',
                suffixClass: 'text-emerald-300 font-bold',
                placeholder: '5.5',
                widthClass: 'w-11',
              })}
              <span className="text-slate-400">+</span>
              {renderLabeledInput(null, blk.vz, (v) => update({ vz: v }), {
                suffixLabel: 'k̂',
                suffixClass: 'text-sky-300 font-bold',
                placeholder: '0',
                widthClass: 'w-11',
              })}
              <span className="text-[9.5px] text-slate-400">m/s</span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <span className="w-16 text-amber-300 font-semibold">
                {blk.frameMotionMode === 'non_inertial' || blk.frameMotionMode === 'view_frame'
                  ? 'Frame a⃗ ='
                  : 'Gravity g⃗ ='}
              </span>
              {renderLabeledInput(null, blk.ax, (v) => update({ ax: v }), {
                suffixLabel: 'î',
                suffixClass: 'text-rose-300 font-bold',
                placeholder: '0',
                widthClass: 'w-11',
              })}
              <span className="text-slate-400">+</span>
              {renderLabeledInput(null, blk.ay, (v) => update({ ay: v }), {
                suffixLabel: 'ĵ',
                suffixClass: 'text-emerald-300 font-bold',
                placeholder: blk.frameMotionMode === 'gravity' ? '-9.81' : '9.81',
                widthClass: 'w-11',
              })}
              <span className="text-slate-400">+</span>
              {renderLabeledInput(null, blk.az, (v) => update({ az: v }), {
                suffixLabel: 'k̂',
                suffixClass: 'text-sky-300 font-bold',
                placeholder: '0',
                widthClass: 'w-11',
              })}
              <span className="text-[9.5px] text-slate-400">m/s²</span>
            </div>
            {blk.frameMotionMode !== 'view_frame' ? (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <label className="flex items-center gap-1 text-emerald-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={blk.groundBounce !== false}
                    onChange={(e) => update({ groundBounce: e.target.checked })}
                    className="accent-emerald-500"
                  />
                  Ground Bounce (y=0)
                </label>
                {blk.groundBounce !== false &&
                  renderLabeledInput('e:', blk.restitution, (v) => update({ restitution: v }), {
                    prefixClass: 'text-slate-400',
                    placeholder: '0.78',
                    widthClass: 'w-10',
                  })}
                {renderLabeledInput('T:', blk.cyclePeriod, (v) => update({ cyclePeriod: v }), {
                  prefixClass: 'text-slate-400',
                  suffixLabel: 's',
                  placeholder: '5.0',
                  widthClass: 'w-10',
                })}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-violet-200/85">
                {renderLabeledInput('tag:', blk.label, (v) => update({ label: v }), {
                  prefixClass: 'text-violet-300',
                  placeholder: 'Gravity Frame S′',
                  widthClass: 'w-28',
                })}
                {renderLabeledInput('ω:', blk.speed, (v) => update({ speed: v }), {
                  prefixClass: 'text-violet-300',
                  suffixLabel: '°/s',
                  placeholder: '0',
                  widthClass: 'w-10',
                })}
              </div>
            )}
          </div>
        )}

        {blk.type === 'rotate_line' && (
          <div className="px-2.5 pb-2 space-y-1 text-[10px] text-slate-300 font-mono-tabular">
            <div className="flex flex-wrap items-center gap-1">
              <span className="w-12 text-sky-300 font-semibold">Pt P:</span>
              {renderLabeledInput('x:', blk.linePx, (v) => update({ linePx: v }), {
                prefixClass: 'text-rose-300',
                suffixLabel: 'm',
                placeholder: '0',
                widthClass: 'w-10',
              })}
              {renderLabeledInput('y:', blk.linePy, (v) => update({ linePy: v }), {
                prefixClass: 'text-emerald-300',
                suffixLabel: 'm',
                placeholder: '0',
                widthClass: 'w-10',
              })}
              {renderLabeledInput('z:', blk.linePz, (v) => update({ linePz: v }), {
                prefixClass: 'text-sky-300',
                suffixLabel: 'm',
                placeholder: '0',
                widthClass: 'w-10',
              })}
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <span className="w-12 text-amber-300 font-semibold">Dir d⃗ =</span>
              {renderLabeledInput(null, blk.lineDx, (v) => update({ lineDx: v }), {
                suffixLabel: 'î',
                suffixClass: 'text-rose-300 font-bold',
                placeholder: '1',
                widthClass: 'w-10',
              })}
              <span className="text-slate-400">+</span>
              {renderLabeledInput(null, blk.lineDy, (v) => update({ lineDy: v }), {
                suffixLabel: 'ĵ',
                suffixClass: 'text-emerald-300 font-bold',
                placeholder: '1',
                widthClass: 'w-10',
              })}
              <span className="text-slate-400">+</span>
              {renderLabeledInput(null, blk.lineDz, (v) => update({ lineDz: v }), {
                suffixLabel: 'k̂',
                suffixClass: 'text-sky-300 font-bold',
                placeholder: '0',
                widthClass: 'w-10',
              })}
            </div>
          </div>
        )}

        {blk.type === 'shape' && (
          <>
            {renderShapeParameterRow(blk, update)}
            {blk.useInlinePose && (
              <div className="mx-2 mb-1.5 p-1.5 rounded bg-[#060a14]/75 border border-amber-500/25 space-y-1 text-[10px] text-slate-300 font-mono-tabular">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="w-12 text-sky-300 font-semibold">Pos:</span>
                  {renderLabeledInput('x:', blk.posX, (v) => update({ posX: v }), {
                    prefixClass: 'text-rose-300',
                    suffixLabel: 'm',
                    placeholder: '0',
                    widthClass: 'w-10',
                  })}
                  {renderLabeledInput('y:', blk.posY, (v) => update({ posY: v }), {
                    prefixClass: 'text-emerald-300',
                    suffixLabel: 'm',
                    placeholder: '0',
                    widthClass: 'w-10',
                  })}
                  {renderLabeledInput('z:', blk.posZ, (v) => update({ posZ: v }), {
                    prefixClass: 'text-sky-300',
                    suffixLabel: 'm',
                    placeholder: '0',
                    widthClass: 'w-10',
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <span className="w-12 text-amber-300 font-semibold">Line P:</span>
                  {renderLabeledInput('x:', blk.linePx, (v) => update({ linePx: v }), {
                    prefixClass: 'text-rose-300',
                    placeholder: '0',
                    widthClass: 'w-9',
                  })}
                  {renderLabeledInput('y:', blk.linePy, (v) => update({ linePy: v }), {
                    prefixClass: 'text-emerald-300',
                    placeholder: '0',
                    widthClass: 'w-9',
                  })}
                  {renderLabeledInput('z:', blk.linePz, (v) => update({ linePz: v }), {
                    prefixClass: 'text-sky-300',
                    placeholder: '0',
                    widthClass: 'w-9',
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <span className="w-12 text-amber-300 font-semibold">Dir d⃗ =</span>
                  {renderLabeledInput(null, blk.lineDx, (v) => update({ lineDx: v }), {
                    suffixLabel: 'î',
                    suffixClass: 'text-rose-300 font-bold',
                    placeholder: '0',
                    widthClass: 'w-8',
                  })}
                  {renderLabeledInput(null, blk.lineDy, (v) => update({ lineDy: v }), {
                    suffixLabel: 'ĵ',
                    suffixClass: 'text-emerald-300 font-bold',
                    placeholder: '1',
                    widthClass: 'w-8',
                  })}
                  {renderLabeledInput(null, blk.lineDz, (v) => update({ lineDz: v }), {
                    suffixLabel: 'k̂',
                    suffixClass: 'text-sky-300 font-bold',
                    placeholder: '0',
                    widthClass: 'w-8',
                  })}
                  {renderLabeledInput('θ:', blk.lineAngle, (v) => update({ lineAngle: v }), {
                    prefixClass: 'text-amber-300',
                    suffixLabel: '°',
                    placeholder: '0',
                    widthClass: 'w-10',
                  })}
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

        {isLoopContainer && renderBranchSlot(blk.id, 'main', blk.children || [], depth, 'BODY')}

        {blk.type === 'if_cond' && (
          <div className="space-y-1">
            {renderBranchSlot(blk.id, 'main', blk.children || [], depth, 'THEN')}
            {(blk.ifMode || 'if_else') === 'ladder' && (
              <>
                {(blk.elseIfBranches || []).map((br) => (
                  <div key={br.id} className="space-y-1">
                    <div className="px-2.5 flex items-center gap-1.5 text-[10px]">
                      <span className="font-semibold text-amber-300">Else-If</span>
                      {renderInlineInput(
                        br.condition,
                        (v) =>
                          update({
                            elseIfBranches: (blk.elseIfBranches || []).map((item) =>
                              item.id === br.id ? { ...item, condition: v } : item
                            ),
                          }),
                        'i == 1',
                        'w-28'
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          update({
                            elseIfBranches: (blk.elseIfBranches || []).filter((i) => i.id !== br.id),
                          })
                        }
                        className="ml-auto text-rose-300 hover:text-rose-200 text-[10px]"
                      >
                        Remove
                      </button>
                    </div>
                    {renderBranchSlot(blk.id, `elif:${br.id}`, br.children, depth)}
                  </div>
                ))}
                <div className="px-3 pb-1">
                  <button
                    type="button"
                    onClick={() =>
                      update({
                        elseIfBranches: [
                          ...(blk.elseIfBranches || []),
                          { id: nextBlockId('elif'), condition: 'i > 1', children: [] },
                        ],
                      })
                    }
                    className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[10px] text-amber-200"
                  >
                    + Else-If Branch
                  </button>
                </div>
              </>
            )}
            {(blk.ifMode === 'if_else' || blk.ifMode === 'ladder') &&
              renderBranchSlot(blk.id, 'else', blk.elseChildren || [], depth, 'ELSE')}
          </div>
        )}

        {blk.type === 'switch_case' && (
          <div className="space-y-1">
            {(blk.switchCases || []).map((sc) => (
              <div key={sc.id} className="space-y-1">
                <div className="px-2.5 flex items-center gap-1.5 text-[10px]">
                  <span className="font-semibold text-amber-300">Case</span>
                  {renderInlineInput(
                    sc.matchValue,
                    (v) =>
                      update({
                        switchCases: (blk.switchCases || []).map((item) =>
                          item.id === sc.id ? { ...item, matchValue: v } : item
                        ),
                      }),
                    '0',
                    'w-16'
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      update({
                        switchCases: (blk.switchCases || []).filter((i) => i.id !== sc.id),
                      })
                    }
                    className="ml-auto text-rose-300 hover:text-rose-200 text-[10px]"
                  >
                    Remove
                  </button>
                </div>
                {renderBranchSlot(blk.id, `case:${sc.id}`, sc.children, depth, 'BODY')}
              </div>
            ))}
            {renderBranchSlot(blk.id, 'default', blk.defaultChildren || [], depth, 'DEFAULT')}
          </div>
        )}
      </div>
    );
  };

  const varEntries = Object.entries(compiledVars);
  const arrEntries = Object.entries(compiledArrays);

  return (
    <div className="flex flex-col h-full min-h-0 gap-2 text-slate-200">
      {/* Preset Structure Selector + Palette Toggle */}
      <div className="flex items-center justify-between gap-1.5 shrink-0">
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
        <button
          type="button"
          onClick={() => setShowPalette((v) => !v)}
          className={`px-2 py-1.5 rounded-md border text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
            showPalette
              ? 'bg-sky-500/15 border-sky-400/40 text-sky-200'
              : 'bg-[#0b1322] border-white/10 text-slate-400 hover:text-slate-200'
          }`}
          title={showPalette ? 'Collapse block palette to maximize code scroll area' : 'Show block palette & math/variable helpers'}
        >
          <SlidersHorizontal className="w-3 h-3" />
          <span className="hidden sm:inline">{showPalette ? 'Palette' : 'Show Palette'}</span>
        </button>
        <span className="text-[11px] font-mono-tabular text-sky-400 whitespace-nowrap shrink-0">
          {generatedCount} objs
        </span>
      </div>

      {/* Collapsible Block Palette & Guides (Bounded height so block stack never gets squished) */}
      {showPalette && (
        <div className="shrink-0 max-h-[210px] overflow-y-auto studio-scroll pr-0.5 space-y-2 border-b border-sky-500/15 pb-2">
          {/* Category Filter Tabs (6 Categories) */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#080f1d] border border-sky-500/15">
            {(['shape', 'transform', 'logic', 'variables', 'math', 'motion'] as BlockCategory[]).map((cat) => (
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

          {/* Category-specific Interactive Reference Guides */}
          {activeCategory === 'transform' && (
            <div className="px-2.5 py-1.5 rounded-lg bg-[#091326] border border-sky-500/25 text-[10px] text-slate-300 font-mono-tabular">
              3D Axis Guide: <span className="text-rose-300">+X Right / -X Left</span> ·{' '}
              <span className="text-emerald-300">+Y Up / -Y Down</span> ·{' '}
              <span className="text-sky-300">+Z Forward / -Z Back</span>
            </div>
          )}

          {activeCategory === 'math' && (
            <div className="p-2 rounded-lg bg-[#081512] border border-emerald-500/25 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] text-emerald-300">
                <span className="font-semibold">Java Math &amp; Operator Chips (click to insert/add)</span>
                <span className="text-slate-400 font-mono-tabular">
                  {activeExprContext ? `Target: ${String(activeExprContext.field)}` : 'Creates Math Block'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto studio-scroll pr-0.5">
                {JAVA_MATH_CHIPS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    title={chip.title}
                    onClick={() => handleInsertMathSnippet(chip.snippet)}
                    className="px-1.5 py-0.5 rounded bg-emerald-950/70 hover:bg-emerald-800/70 border border-emerald-400/30 text-[10px] font-mono-tabular text-emerald-200"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeCategory === 'variables' && (
            <div className="p-2 rounded-lg bg-[#160b1c] border border-fuchsia-500/25 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="font-semibold text-fuchsia-300">
                  Live Variables &amp; Arrays Memory
                </span>
                <span className="font-mono-tabular text-sky-300/90">
                  Default time var: t / time
                </span>
              </div>
              <div className="text-[10px] font-mono-tabular text-slate-400">
                Example: u=5.5, g=9.81, x=u*t, y=u*t - 0.5*g*t^2 → Set Position (x, y, 0)
              </div>
              {varEntries.length === 0 && arrEntries.length === 0 ? (
                <div className="text-[10px] text-slate-400">
                  No user variables yet. Built-in t (time) is always available.
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5 text-[10px] font-mono-tabular">
                  {varEntries.map(([k, v]) => (
                    <span
                      key={k}
                      className={`px-1.5 py-0.5 rounded border ${
                        k === 't' || k === 'time'
                          ? 'bg-sky-950/70 border-sky-400/40 text-sky-200'
                          : 'bg-fuchsia-950/60 border-fuchsia-400/30 text-fuchsia-100'
                      }`}
                    >
                      {k} = {Number.isFinite(v) ? Number(v.toFixed(3)) : String(v)}
                    </span>
                  ))}
                  {arrEntries.map(([k, arr]) => (
                    <span
                      key={k}
                      className="px-1.5 py-0.5 rounded bg-sky-950/60 border border-sky-400/30 text-sky-100"
                    >
                      {k} = [{arr.map((n) => Number(n.toFixed(2))).join(', ')}]
                    </span>
                  ))}
                </div>
              )}
              {executionLog.length > 0 && (
                <div className="text-[10px] font-mono-tabular text-amber-300 pt-0.5">
                  {executionLog[executionLog.length - 1]}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* View Layout Toggle + Object Selector Strip (Pinned above scrollable stack) */}
      <div className="space-y-1.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center p-0.5 rounded-md bg-[#080f1d] border border-sky-500/20 text-[10px]">
            <button
              type="button"
              onClick={() => setViewLayout('separated')}
              className={`px-2 py-0.5 rounded font-semibold flex items-center gap-1 transition-colors ${
                viewLayout === 'separated'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Organize and edit code blocks separately for each 3D object"
            >
              <Layers className="w-3 h-3" />
              Per Object
            </button>
            <button
              type="button"
              onClick={() => setViewLayout('combined')}
              className={`px-2 py-0.5 rounded font-semibold transition-colors ${
                viewLayout === 'combined'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="View full combined script stack"
            >
              All Script
            </button>
          </div>

          <div className="flex items-center gap-1">
            {showScrollTop && (
              <button
                type="button"
                onClick={() => stackScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
                className="px-1.5 py-0.5 rounded bg-[#0c162b] hover:bg-[#142342] border border-sky-500/30 text-sky-300 text-[10px] font-medium flex items-center gap-0.5"
                title="Scroll code stack back to top"
              >
                <ArrowUp className="w-2.5 h-2.5" />
                Top
              </button>
            )}
            <button
              type="button"
              onClick={() => addNewObjectStack('cube')}
              className="px-2 py-0.5 rounded bg-teal-600/85 hover:bg-teal-500 text-white text-[10px] font-semibold flex items-center gap-1"
              title="Create a new Cube object with its own separated code block stack"
            >
              <Plus className="w-3 h-3" />
              New Cube
            </button>
            <button
              type="button"
              onClick={() => addNewObjectStack('sphere')}
              className="px-2 py-0.5 rounded bg-[#0e3240] hover:bg-teal-700/70 border border-teal-400/40 text-teal-200 text-[10px] font-semibold flex items-center gap-1"
              title="Create a new Sphere object with its own separated code block stack"
            >
              <Plus className="w-3 h-3" />
              Sphere
            </button>
          </div>
        </div>

        {viewLayout === 'separated' && (
          <div className="flex items-center gap-1 overflow-x-auto studio-scroll-x pb-1">
            <button
              type="button"
              onClick={() => setFocusedGroupKey('all')}
              className={`px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap border transition-colors shrink-0 ${
                activeFocusedKey === 'all'
                  ? 'bg-sky-600 border-sky-400 text-white'
                  : 'bg-[#080f1d] border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              All ({objectGroups.filter((g) => g.kind !== 'globals' || g.blocks.length > 0).length})
            </button>
            {objectGroups
              .filter((g) => g.kind !== 'globals' || g.blocks.length > 0)
              .map((grp) => {
                const isFocused = activeFocusedKey === grp.key;
                const isSelectedIn3D =
                  Boolean(selectedObjectId) && grp.sceneObjectIds.includes(selectedObjectId!);
                return (
                  <button
                    key={grp.key}
                    type="button"
                    onClick={() => {
                      setFocusedGroupKey(grp.key);
                      if (grp.sceneObjectIds[0]) {
                        onSelectObjectId?.(grp.sceneObjectIds[0]);
                      }
                    }}
                    className={`px-2 py-0.5 rounded text-[10px] font-medium whitespace-nowrap border flex items-center gap-1 transition-colors shrink-0 ${
                      isFocused
                        ? 'bg-sky-600/90 border-sky-400 text-white'
                        : isSelectedIn3D
                          ? 'bg-sky-950/70 border-sky-400/60 text-sky-200'
                          : 'bg-[#080f1d] border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: grp.color }}
                    />
                    <span className="max-w-[95px] truncate">{grp.name}</span>
                    <span className="text-[9px] opacity-75 font-mono-tabular">
                      ({grp.blocks.length})
                    </span>
                  </button>
                );
              })}
          </div>
        )}
      </div>

      {/* Interlocking Scratch-like Block Stack (Single clean scroll view) */}
      <div
        ref={stackScrollRef}
        onScroll={(e) => setShowScrollTop(e.currentTarget.scrollTop > 120)}
        className="flex-1 min-h-0 overflow-y-auto studio-scroll pr-1 pt-0.5 pb-4 space-y-2.5"
      >
        {viewLayout === 'combined' ? (
          blocks.length === 0 ? (
            <div className="h-32 flex items-center justify-center rounded-lg border border-dashed border-sky-500/25 text-xs text-slate-400">
              Click a block above to start generating 3D geometry
            </div>
          ) : (
            blocks.map((blk) => renderBlock(blk, 0))
          )
        ) : objectGroups.filter((g) => g.kind !== 'globals' || g.blocks.length > 0).length === 0 ? (
          <div className="h-32 flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-sky-500/25 text-xs text-slate-400 px-4 text-center">
            <span>No objects yet. Create a Shape or click &quot;New Cube&quot; above.</span>
          </div>
        ) : (
          objectGroups
            .filter((grp) => {
              if (activeFocusedKey !== 'all') return grp.key === activeFocusedKey;
              return grp.kind !== 'globals' || grp.blocks.length > 0;
            })
            .map((grp) => {
              const isCollapsed = Boolean(collapsedGroups[grp.key]);
              const isSelectedIn3D =
                Boolean(selectedObjectId) && grp.sceneObjectIds.includes(selectedObjectId!);
              const isGlobals = grp.kind === 'globals';
              const quickActions: { type: BlockType; label: string }[] = isGlobals
                ? [
                    { type: 'set_var', label: 'Var' },
                    { type: 'math_eval', label: 'Math' },
                    { type: 'ref_frame', label: 'Frame' },
                    { type: 'delay_ms', label: 'Delay ms' },
                  ]
                : [
                    { type: 'move', label: 'Move' },
                    { type: 'set_position', label: 'Set Pos' },
                    { type: 'rotate', label: 'Rotate' },
                    { type: 'anim_rotate', label: 'Spin' },
                    { type: 'anim_wave', label: 'Wave' },
                    { type: 'frame_motion', label: 'Gravity/Frame' },
                    { type: 'capture_xyz', label: 'Capture XYZ' },
                  ];

              return (
                <div
                  key={grp.key}
                  ref={(el) => {
                    groupCardRefs.current[grp.key] = el;
                  }}
                  className={`rounded-xl border scroll-mt-2 transition-colors ${
                    isSelectedIn3D
                      ? 'border-sky-400/75 bg-[#091529]'
                      : isGlobals
                        ? 'border-violet-400/30 bg-[#0b1020]'
                        : 'border-white/12 bg-[#070e1c]'
                  }`}
                >
                  {/* Object Group Card Header */}
                  <div
                    onClick={() => {
                      if (grp.sceneObjectIds[0]) {
                        onSelectObjectId?.(grp.sceneObjectIds[0]);
                      }
                    }}
                    className="px-2.5 py-2 flex items-center justify-between gap-2 border-b border-white/10 cursor-pointer select-none"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCollapsedGroups((prev) => ({
                            ...prev,
                            [grp.key]: !prev[grp.key],
                          }));
                        }}
                        className="p-0.5 rounded hover:bg-white/10 text-slate-300 shrink-0"
                        title={isCollapsed ? 'Expand object blocks' : 'Collapse object blocks'}
                      >
                        {isCollapsed ? (
                          <ChevronRight className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/25"
                        style={{ backgroundColor: grp.color }}
                      />
                      <span className="text-xs font-bold text-slate-100 truncate">
                        {grp.name}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-white/5 text-[9.5px] font-mono-tabular text-slate-300 shrink-0">
                        {grp.shapeLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {isSelectedIn3D && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-[9.5px] font-semibold text-sky-300">
                          Selected
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFocusedGroupKey((cur) => (cur === grp.key ? 'all' : grp.key));
                        }}
                        className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold border transition-colors ${
                          activeFocusedKey === grp.key
                            ? 'bg-sky-600 border-sky-400 text-white'
                            : 'bg-[#0c162b] border-white/10 text-slate-300 hover:text-white'
                        }`}
                        title={
                          activeFocusedKey === grp.key
                            ? 'Show all separated objects'
                            : 'Show only this object’s blocks'
                        }
                      >
                        {activeFocusedKey === grp.key ? 'Show All' : 'Solo'}
                      </button>
                      {grp.kind !== 'external_object' && grp.blocks.length > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const idsToRemove = new Set(grp.blocks.map((b) => b.id));
                            onChangeBlocks(blocks.filter((b) => !idsToRemove.has(b.id)));
                          }}
                          className="p-1 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
                          title="Delete all blocks for this object"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Object Group Body */}
                  {!isCollapsed && (
                    <div className="p-2 space-y-1">
                      {grp.blocks.length === 0 ? (
                        <div className="py-2 px-2 rounded border border-dashed border-white/10 text-[10px] text-slate-400 text-center">
                          No code blocks attached to {grp.name} yet. Add one below:
                        </div>
                      ) : (
                        grp.blocks.map((blk) => renderBlock(blk, 0, grp))
                      )}

                      <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-white/5">
                        <span className="text-[9.5px] text-slate-400 mr-0.5">+ Add:</span>
                        {quickActions.map((qa) => (
                          <button
                            key={qa.type}
                            type="button"
                            onClick={() => addBlockToGroup(qa.type, grp)}
                            className="px-1.5 py-0.5 rounded bg-[#101c33] hover:bg-[#1a2c4f] border border-white/10 text-[10px] text-slate-200 flex items-center gap-0.5"
                          >
                            <Plus className="w-2.5 h-2.5" />
                            {qa.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
        )}
      </div>

      <div className="text-[10px] text-slate-400 border-t border-sky-500/15 pt-1.5 font-mono-tabular shrink-0 truncate">
        Per-Object Separated Blocks · Java Math.*, Loops, If-Else Ladder, Switch-Case, Arrays &amp; Frames
      </div>
    </div>
  );
};
