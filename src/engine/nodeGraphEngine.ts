import type { Edge, Node } from '@xyflow/react';
import {
  createMaterialParams,
  MaterialFinish,
  MotionTrack,
  SceneObjectSpec,
  SHAPE_LABELS,
  ShapeKind,
  Vec3Tuple,
} from '../types/studio';
import {
  evalMathExpr,
  getDefaultShapeParams,
  resolveDimensionsFromParams,
} from './shapeEquations';

export type FlowNodeKind =
  | 'shapeNode'
  | 'transformNode'
  | 'loopNode'
  | 'motionNode'
  | 'sceneOutNode';

export type ShapeNodeData = {
  label: string;
  shapeKind: ShapeKind;
  width: string;
  height: string;
  depth: string;
  color: string;
  finish: MaterialFinish;
};

export type TransformNodeData = {
  label: string;
  tx: string;
  ty: string;
  tz: string;
  rx: string;
  ry: string;
  rz: string;
  sx: string;
  sy: string;
  sz: string;
};

export type LoopNodeData = {
  label: string;
  count: string;
  varName: string;
  stepX: string;
  stepY: string;
  stepZ: string;
  stepRotY: string;
  radialRadius: string;
  arrangement: 'linear' | 'radial' | 'spiral';
};

export type MotionNodeData = {
  label: string;
  kind: 'rotate' | 'wave' | 'orbit' | 'pulse';
  axis: 'x' | 'y' | 'z';
  speed: string;
  amplitude: string;
  phase: string;
};

export type SceneOutNodeData = {
  label: string;
  generatedCount: number;
};

export type StudioFlowNode =
  | Node<ShapeNodeData, 'shapeNode'>
  | Node<TransformNodeData, 'transformNode'>
  | Node<LoopNodeData, 'loopNode'>
  | Node<MotionNodeData, 'motionNode'>
  | Node<SceneOutNodeData, 'sceneOutNode'>;

export const INITIAL_FLOW_NODES: StudioFlowNode[] = [
  {
    id: 'fn_shape_1',
    type: 'shapeNode',
    position: { x: 40, y: 80 },
    data: {
      label: 'Orbital Pillar',
      shapeKind: 'truss_column',
      width: '0.65',
      height: '2.0',
      depth: '0.65',
      color: '#38bdf8',
      finish: 'anodized',
    },
  },
  {
    id: 'fn_loop_1',
    type: 'loopNode',
    position: { x: 295, y: 65 },
    data: {
      label: 'Radial Array',
      count: '6',
      varName: 'i',
      stepX: '1.2',
      stepY: '0.18',
      stepZ: '0',
      stepRotY: '60',
      radialRadius: '2.7',
      arrangement: 'spiral',
    },
  },
  {
    id: 'fn_motion_1',
    type: 'motionNode',
    position: { x: 560, y: 85 },
    data: {
      label: 'Wave',
      kind: 'wave',
      axis: 'y',
      speed: '25',
      amplitude: '0.4',
      phase: 'i * 0.7',
    },
  },
  {
    id: 'fn_out_1',
    type: 'sceneOutNode',
    position: { x: 815, y: 115 },
    data: {
      label: '3D Scene Out',
      generatedCount: 6,
    },
  },
];

export const INITIAL_FLOW_EDGES: Edge[] = [
  { id: 'fe_1', source: 'fn_shape_1', target: 'fn_loop_1', animated: true },
  { id: 'fe_2', source: 'fn_loop_1', target: 'fn_motion_1', animated: true },
  { id: 'fe_3', source: 'fn_motion_1', target: 'fn_out_1', animated: true },
];

export function compileNodeGraphToObjects(
  nodes: StudioFlowNode[],
  edges: Edge[]
): SceneObjectSpec[] {
  const outNodes = nodes.filter((n) => n.type === 'sceneOutNode');
  if (outNodes.length === 0) return [];

  const nodeMap = new Map<string, StudioFlowNode>();
  nodes.forEach((n) => nodeMap.set(n.id, n));

  const incoming = new Map<string, string[]>();
  edges.forEach((e) => {
    const arr = incoming.get(e.target) || [];
    arr.push(e.source);
    incoming.set(e.target, arr);
  });

  // Collect upstream chains leading into SceneOutNode
  const out: SceneObjectSpec[] = [];
  let seq = 0;

  function collectPipelines(
    nodeId: string,
    visited: Set<string>
  ): StudioFlowNode[][] {
    if (visited.has(nodeId)) return [];
    const node = nodeMap.get(nodeId);
    if (!node) return [];
    const nextVisited = new Set(visited);
    nextVisited.add(nodeId);

    const sources = incoming.get(nodeId) || [];
    if (sources.length === 0) {
      return [[node]];
    }
    const chains: StudioFlowNode[][] = [];
    for (const srcId of sources) {
      const sub = collectPipelines(srcId, nextVisited);
      for (const ch of sub) {
        chains.push([...ch, node]);
      }
    }
    return chains;
  }

  for (const outN of outNodes) {
    const chains = collectPipelines(outN.id, new Set());
    for (const chain of chains) {
      const shapeNodes = chain.filter((n) => n.type === 'shapeNode');
      if (shapeNodes.length === 0) continue;
      const shapeN = shapeNodes[shapeNodes.length - 1] as Node<ShapeNodeData, 'shapeNode'>;
      const loops = chain.filter((n) => n.type === 'loopNode') as Node<LoopNodeData, 'loopNode'>[];
      const transforms = chain.filter((n) => n.type === 'transformNode') as Node<
        TransformNodeData,
        'transformNode'
      >[];
      const motions = chain.filter((n) => n.type === 'motionNode') as Node<
        MotionNodeData,
        'motionNode'
      >[];

      const loopNode = loops[0];
      const count = loopNode
        ? Math.max(1, Math.min(36, Math.round(evalMathExpr(loopNode.data.count, {}, 4))))
        : 1;
      const varName = loopNode?.data.varName?.trim() || 'i';

      for (let i = 0; i < count; i++) {
        const vars: Record<string, number> = { [varName]: i, i };
        const sd = shapeN.data;
        const w = Math.max(0.15, evalMathExpr(sd.width, vars, 1.0));
        const h = Math.max(0.15, evalMathExpr(sd.height, vars, 1.5));
        const d = Math.max(0.15, evalMathExpr(sd.depth, vars, 1.0));
        const shapeParams = {
          ...getDefaultShapeParams(sd.shapeKind),
          width: w,
          height: h,
          depth: d,
          side: w,
          radius: w * 0.5,
          rx: w,
          ry: h,
          rz: d,
        };
        const dims = resolveDimensionsFromParams(sd.shapeKind, shapeParams);

        const pos: Vec3Tuple = [0, 0, 0];
        const rot: Vec3Tuple = [0, 0, 0];
        const scl: Vec3Tuple = [1, 1, 1];

        for (const tNode of transforms) {
          pos[0] += evalMathExpr(tNode.data.tx, vars, 0);
          pos[1] += evalMathExpr(tNode.data.ty, vars, 0);
          pos[2] += evalMathExpr(tNode.data.tz, vars, 0);
          rot[0] += evalMathExpr(tNode.data.rx, vars, 0);
          rot[1] += evalMathExpr(tNode.data.ry, vars, 0);
          rot[2] += evalMathExpr(tNode.data.rz, vars, 0);
          scl[0] *= Math.max(0.1, evalMathExpr(tNode.data.sx, vars, 1));
          scl[1] *= Math.max(0.1, evalMathExpr(tNode.data.sy, vars, 1));
          scl[2] *= Math.max(0.1, evalMathExpr(tNode.data.sz, vars, 1));
        }

        if (loopNode) {
          const ld = loopNode.data;
          if (ld.arrangement === 'linear') {
            pos[0] += i * evalMathExpr(ld.stepX, vars, 1.2);
            pos[1] += i * evalMathExpr(ld.stepY, vars, 0);
            pos[2] += i * evalMathExpr(ld.stepZ, vars, 0);
            rot[1] += i * evalMathExpr(ld.stepRotY, vars, 0);
          } else {
            const rad = evalMathExpr(ld.radialRadius, vars, 2.5);
            const ang = (i / Math.max(1, count)) * Math.PI * 2;
            pos[0] += Math.cos(ang) * rad;
            pos[2] += Math.sin(ang) * rad;
            if (ld.arrangement === 'spiral') {
              pos[1] += i * evalMathExpr(ld.stepY, vars, 0.2);
            }
            rot[1] += i * evalMathExpr(ld.stepRotY, vars, 360 / count);
          }
        }

        const tracks: MotionTrack[] = motions.map((m) => ({
          kind: m.data.kind,
          axis: m.data.axis,
          plane: 'xz',
          speed: evalMathExpr(m.data.speed, vars, 28),
          amplitude: evalMathExpr(m.data.amplitude, vars, 0.35),
          frequency: 1.4,
          radius: 2.0,
          minScale: 0.85,
          maxScale: 1.15,
          phase: evalMathExpr(m.data.phase, vars, 0),
          easing: 'linear',
        }));

        seq += 1;
        out.push({
          id: `node_${shapeN.id}_${seq}`,
          name: `${sd.label || SHAPE_LABELS[sd.shapeKind]} ${count > 1 ? i + 1 : ''}`.trim(),
          source: 'nodes',
          shapeKind: sd.shapeKind,
          dimensions: dims,
          shapeParams,
          basePosition: pos,
          baseRotation: rot,
          baseScale: scl,
          material: createMaterialParams(sd.color || '#38bdf8', sd.finish || 'anodized'),
          motionTracks: tracks,
          visible: true,
        });
      }
    }
  }

  return out;
}
