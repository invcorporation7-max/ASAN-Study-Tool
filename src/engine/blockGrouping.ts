import { BlockNode, SceneObjectSpec, SHAPE_LABELS } from '../types/studio';

export interface ObjectBlockGroup {
  key: string;
  kind: 'shape_block' | 'loop_group' | 'external_object' | 'globals';
  name: string;
  shapeLabel: string;
  color: string;
  sceneObjectIds: string[];
  primaryShapeBlockId?: string;
  blocks: BlockNode[];
}

const GLOBAL_DEFAULT_TYPES = new Set<BlockNode['type']>([
  'set_var',
  'math_eval',
  'unary_op',
  'create_array',
  'sort_array',
  'search_array',
  'ref_frame',
  'delay_ms',
]);

export function blockTreeHasShape(node: BlockNode): boolean {
  if (node.type === 'shape') return true;
  if (node.children?.some(blockTreeHasShape)) return true;
  if (node.elseChildren?.some(blockTreeHasShape)) return true;
  if (node.defaultChildren?.some(blockTreeHasShape)) return true;
  if (node.elseIfBranches?.some((br) => br.children.some(blockTreeHasShape))) return true;
  if (node.switchCases?.some((sc) => sc.children.some(blockTreeHasShape))) return true;
  return false;
}

function findFirstShapeNode(node: BlockNode): BlockNode | null {
  if (node.type === 'shape') return node;
  for (const ch of node.children || []) {
    const f = findFirstShapeNode(ch);
    if (f) return f;
  }
  for (const br of node.elseIfBranches || []) {
    for (const ch of br.children) {
      const f = findFirstShapeNode(ch);
      if (f) return f;
    }
  }
  for (const ch of node.elseChildren || []) {
    const f = findFirstShapeNode(ch);
    if (f) return f;
  }
  for (const sc of node.switchCases || []) {
    for (const ch of sc.children) {
      const f = findFirstShapeNode(ch);
      if (f) return f;
    }
  }
  for (const ch of node.defaultChildren || []) {
    const f = findFirstShapeNode(ch);
    if (f) return f;
  }
  return null;
}

export function partitionBlocksByObject(
  blocks: BlockNode[],
  sceneObjects: SceneObjectSpec[]
): ObjectBlockGroup[] {
  const groups: ObjectBlockGroup[] = [];
  const groupByKey = new Map<string, ObjectBlockGroup>();

  // 1. Discover top-level shape blocks & shape-generating loop/conditional blocks
  for (const blk of blocks) {
    if (blk.type === 'shape') {
      const kind = blk.shapeKind || 'arch_module';
      const shapeTitle = SHAPE_LABELS[kind] || 'Shape';
      const label = blk.label?.trim() || shapeTitle;
      const matchingSceneIds = sceneObjects
        .filter((o) => o.id.startsWith(`blk_${blk.id}_`))
        .map((o) => o.id);

      const grp: ObjectBlockGroup = {
        key: blk.id,
        kind: 'shape_block',
        name: label,
        shapeLabel: shapeTitle,
        color: blk.color || '#38bdf8',
        sceneObjectIds: matchingSceneIds,
        primaryShapeBlockId: blk.id,
        blocks: [],
      };
      groups.push(grp);
      groupByKey.set(grp.key, grp);
    } else if (blockTreeHasShape(blk)) {
      const firstShape = findFirstShapeNode(blk);
      const firstKind = firstShape?.shapeKind || 'arch_module';
      const firstShapeLabel = SHAPE_LABELS[firstKind] || 'Group';
      const firstName = firstShape?.label?.trim() || firstShapeLabel;
      const groupName =
        blk.type === 'repeat'
          ? `${firstName} (×${blk.count || '6'})`
          : blk.type === 'for_loop'
            ? `${firstName} (For Loop)`
            : `${firstName} (Group)`;
      const matchingSceneIds = sceneObjects
        .filter(
          (o) =>
            o.id.includes(`_${blk.id}_`) ||
            (firstShape && o.id.includes(`_${firstShape.id}_`))
        )
        .map((o) => o.id);

      const grp: ObjectBlockGroup = {
        key: blk.id,
        kind: 'loop_group',
        name: groupName,
        shapeLabel: `${firstShapeLabel} Loop`,
        color: firstShape?.color || '#f59e0b',
        sceneObjectIds: matchingSceneIds,
        blocks: [],
      };
      groups.push(grp);
      groupByKey.set(grp.key, grp);
    }
  }

  // 2. Discover non-block scene objects (2D Slice imprints, Manual, Nodes)
  for (const obj of sceneObjects) {
    if (obj.source === 'blocks') continue;
    const extKey = `ext:${obj.id}`;
    const sourceLabel =
      obj.source === 'slice2d'
        ? '2D Slice Imprint'
        : obj.source === 'manual'
          ? 'Manual Object'
          : 'Node Graph Object';
    const grp: ObjectBlockGroup = {
      key: extKey,
      kind: 'external_object',
      name: obj.name,
      shapeLabel: `${SHAPE_LABELS[obj.shapeKind]} · ${sourceLabel}`,
      color: obj.material.color || '#38bdf8',
      sceneObjectIds: [obj.id],
      blocks: [],
    };
    groups.push(grp);
    groupByKey.set(grp.key, grp);
  }

  // 3. Shared globals / variables / reference frames group
  const globalsGroup: ObjectBlockGroup = {
    key: 'globals',
    kind: 'globals',
    name: 'Shared Variables, Frames & Timeline',
    shapeLabel: 'Scene Globals',
    color: '#a78bfa',
    sceneObjectIds: [],
    blocks: [],
  };

  // 4. Assign every top-level block to exactly one group
  let lastObjectKey: string | null = null;

  const findGroupByName = (rawName: string): ObjectBlockGroup | undefined => {
    const t = rawName.trim().toLowerCase();
    if (!t) return undefined;
    const exact = groups.find((g) => g.name.trim().toLowerCase() === t);
    if (exact) return exact;
    return groups.find((g) => g.name.trim().toLowerCase().includes(t));
  };

  for (const blk of blocks) {
    if (groupByKey.has(blk.id)) {
      const own = groupByKey.get(blk.id)!;
      own.blocks.push(blk);
      lastObjectKey = blk.id;
      continue;
    }

    let targetGrp: ObjectBlockGroup | undefined;

    if (blk.ownerObjectId && groupByKey.has(blk.ownerObjectId)) {
      targetGrp = groupByKey.get(blk.ownerObjectId);
    } else if (blk.targetScope === 'by_name' && blk.targetName?.trim()) {
      targetGrp = findGroupByName(blk.targetName);
    } else if (blk.targetScope === 'all_objects' || blk.targetScope === 'ref_frame') {
      targetGrp = undefined; // goes to globals
    } else if (
      GLOBAL_DEFAULT_TYPES.has(blk.type) ||
      (blk.type === 'frame_motion' && blk.frameMotionMode === 'view_frame') ||
      blk.type === 'if_cond' ||
      blk.type === 'switch_case' ||
      blk.type === 'repeat' ||
      blk.type === 'for_loop' ||
      blk.type === 'while_loop' ||
      blk.type === 'do_while'
    ) {
      targetGrp = undefined; // goes to globals unless explicitly owned via ownerObjectId
    } else if (lastObjectKey && groupByKey.has(lastObjectKey)) {
      targetGrp = groupByKey.get(lastObjectKey);
    }

    if (targetGrp) {
      targetGrp.blocks.push(blk);
    } else {
      globalsGroup.blocks.push(blk);
    }
  }

  groups.push(globalsGroup);
  return groups;
}

/**
 * Inserts a new block into `blocks` cleanly at the end of `group`'s block slice
 * so each object's code blocks remain contiguously organized even in raw order.
 */
export function insertBlockForGroup(
  blocks: BlockNode[],
  group: ObjectBlockGroup,
  newBlock: BlockNode
): BlockNode[] {
  if (group.kind === 'globals' || group.kind === 'external_object' || group.blocks.length === 0) {
    return [...blocks, newBlock];
  }
  const lastInGroup = group.blocks[group.blocks.length - 1];
  const lastIdx = blocks.findIndex((b) => b.id === lastInGroup.id);
  if (lastIdx === -1) {
    return [...blocks, newBlock];
  }
  const copy = [...blocks];
  copy.splice(lastIdx + 1, 0, newBlock);
  return copy;
}

/**
 * Reorders a top-level block up (-1) or down (+1) strictly within its object group's top-level blocks.
 */
export function swapBlockWithinGroup(
  blocks: BlockNode[],
  blockId: string,
  dir: -1 | 1,
  groupBlockIds: string[]
): BlockNode[] {
  const posInGroup = groupBlockIds.indexOf(blockId);
  if (posInGroup === -1) return blocks;
  const targetPos = posInGroup + dir;
  if (targetPos < 0 || targetPos >= groupBlockIds.length) return blocks;
  const siblingId = groupBlockIds[targetPos];
  const idxA = blocks.findIndex((b) => b.id === blockId);
  const idxB = blocks.findIndex((b) => b.id === siblingId);
  if (idxA === -1 || idxB === -1) return blocks;
  const copy = [...blocks];
  const tmp = copy[idxA];
  copy[idxA] = copy[idxB];
  copy[idxB] = tmp;
  return copy;
}
