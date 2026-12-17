import type { Edge, Node } from '@xyflow/react';
import {
  MaterialFinish,
  MotionTrack,
  SceneObjectSpec,
  ShapeKind,
  Vec3Tuple,
  createMaterialParams,
} from '../types/studio';
import { getDefaultShapeParams, resolveDimensionsFromParams } from './shapeEquations';

export type FlowNodeKind = 'shape' | 'transform' | 'loop' | 'motion' | 'output';

export interface ShapeNodeData extends Record<string, unknown> {
  kind: 'shape';
  title: string;
  shapeKind: ShapeKind;
  width: number;
  height: number;
  depth: number;
  color: string;
  finish: MaterialFinish;
}

export interface TransformNodeData extends Record<string, unknown> {
  kind: 'transform';
  title: string;
  tx: number;
  ty: number;
  tz: number;
  rx: number;
  ry: number;
  rz: number;
  sx: number;
  sy: number;
  sz: number;
}

export interface LoopNodeData extends Record<string, unknown> {
  kind: 'loop';
  title: string;
  pattern: 'spiral' | 'circle' | 'line' | 'grid';
  count: number;
  spacing: number;
  radius: number;
  heightStep: number;
  twistDeg: number;
}

export interface MotionNodeData extends Record<string, unknown> {
  kind: 'motion';
  title: string;
  motionKind: 'rotate' | 'wave' | 'orbit' | 'pulse';
  axis: 'x' | 'y' | 'z';
  plane: 'xz' | 'xy' | 'yz';
  speed: number;
  amplitude: number;
  frequency: number;
  radius: number;
}

export interface SceneOutNodeData extends Record<string, unknown> {
  kind: 'output';
  title: string;
  objectCount?: number;
}

export type StudioNodeData =
  | ShapeNodeData
  | TransformNodeData
  | LoopNodeData
  | MotionNodeData
  | SceneOutNodeData;

export type StudioFlowNode = Node<StudioNodeData>;

const MAX_NODE_OBJECTS = 120;

export const INITIAL_FLOW_NODES: StudioFlowNode[] = [
  {
    id: 'n_shape_1',
    type: 'studioNode',
    position: { x: 40, y: 40 },
    data: {
      kind: 'shape',
      title: 'Shape Primitive',
      shapeKind: 'arch_module',
      width: 1.1,
      height: 2.0,
      depth: 0.5,
      color: '#38bdf8',
      finish: 'anodized',
    },
  },
  {
    id: 'n_transform_1',
    type: 'studioNode',
    position: { x: 290, y: 40 },
    data: {
      kind: 'transform',
      title: 'Transform Offset',
      tx: 0,
      ty: 0.2,
      tz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      sx: 1,
      sy: 1,
      sz: 1,
    },
  },
  {
    id: 'n_loop_1',
    type: 'studioNode',
    position: { x: 540, y: 40 },
    data: {
      kind: 'loop',
      title: 'Spatial Array Loop',
      pattern: 'spiral',
      count: 8,
      spacing: 1.4,
      radius: 3.0,
      heightStep: 0.28,
      twistDeg: 36,
    },
  },
  {
    id: 'n_motion_1',
    type: 'studioNode',
    position: { x: 790, y: 40 },
    data: {
      kind: 'motion',
      title: 'Wave Motion',
      motionKind: 'wave',
      axis: 'y',
      plane: 'xz',
      speed: 1.0,
      amplitude: 0.45,
      frequency: 2.0,
      radius: 3.0,
    },
  },
  {
    id: 'n_out',
    type: 'studioNode',
    position: { x: 1060, y: 120 },
    data: { kind: 'output', title: 'Scene Output' },
  },
  {
    id: 'n_shape_core',
    type: 'studioNode',
    position: { x: 290, y: 260 },
    data: {
      kind: 'shape',
      title: 'Core Crystal',
      shapeKind: 'crystal_prism',
      width: 1.4,
      height: 4.2,
      depth: 1.4,
      color: '#f59e0b',
      finish: 'frosted_glass',
    },
  },
  {
    id: 'n_motion_core',
    type: 'studioNode',
    position: { x: 660, y: 260 },
    data: {
      kind: 'motion',
      title: 'Spin Core',
      motionKind: 'rotate',
      axis: 'y',
      plane: 'xz',
      speed: 28,
      amplitude: 0.3,
      frequency: 1.5,
      radius: 2.5,
    },
  },
];

export const INITIAL_FLOW_EDGES: Edge[] = [
  { id: 'e1', source: 'n_shape_1', target: 'n_transform_1', animated: true, style: { stroke: '#38bdf8', strokeWidth: 2 } },
  { id: 'e2', source: 'n_transform_1', target: 'n_loop_1', animated: true, style: { stroke: '#38bdf8', strokeWidth: 2 } },
  { id: 'e3', source: 'n_loop_1', target: 'n_motion_1', animated: true, style: { stroke: '#38bdf8', strokeWidth: 2 } },
  { id: 'e4', source: 'n_motion_1', target: 'n_out', animated: true, style: { stroke: '#38bdf8', strokeWidth: 2 } },
  { id: 'e5', source: 'n_shape_core', target: 'n_motion_core', animated: true, style: { stroke: '#38bdf8', strokeWidth: 2 } },
  { id: 'e6', source: 'n_motion_core', target: 'n_out', animated: true, style: { stroke: '#38bdf8', strokeWidth: 2 } },
];

export function compileNodeGraphToObjects(
  nodes: StudioFlowNode[],
  edges: Edge[]
): SceneObjectSpec[] {
  const nodeMap = new Map<string, StudioFlowNode>();
  nodes.forEach((n) => nodeMap.set(n.id, n));

  const outNodes = nodes.filter((n) => n.data.kind === 'output');
  if (outNodes.length === 0) return [];

  const incoming = new Map<string, string[]>();
  edges.forEach((e) => {
    const list = incoming.get(e.target) || [];
    list.push(e.source);
    incoming.set(e.target, list);
  });

  const result: SceneObjectSpec[] = [];
  let seq = 1;

  const evalChain = (nodeId: string, depth: number, visited: Set<string>): SceneObjectSpec[] => {
    if (depth > 16 || visited.has(nodeId)) return [];
    const node = nodeMap.get(nodeId);
    if (!node) return [];
    const nextVisited = new Set(visited);
    nextVisited.add(nodeId);

    const d = node.data;
    if (d.kind === 'shape') {
      const sp = {
        ...getDefaultShapeParams(d.shapeKind),
        width: d.width,
        height: d.height,
        depth: d.depth,
      };
      const dims = resolveDimensionsFromParams(d.shapeKind, sp, [d.width, d.height, d.depth]);
      return [
        {
          id: `ng_${node.id}_${seq++}`,
          name: `${d.title} ${seq}`,
          source: 'nodes',
          shapeKind: d.shapeKind,
          dimensions: dims,
          shapeParams: sp,
          basePosition: [0, dims[1] / 2, 0],
          baseRotation: [0, 0, 0],
          baseScale: [1, 1, 1],
          material: createMaterialParams(d.color, d.finish),
          motionTracks: [],
          visible: true,
        },
      ];
    }

    const sources = incoming.get(nodeId) || [];
    const upstream: SceneObjectSpec[] = [];
    for (const src of sources) {
      upstream.push(...evalChain(src, depth + 1, nextVisited));
    }

    if (d.kind === 'output') return upstream;

    if (d.kind === 'transform') {
      return upstream.map((obj) => ({
        ...obj,
        basePosition: [obj.basePosition[0] + d.tx, obj.basePosition[1] + d.ty, obj.basePosition[2] + d.tz],
        baseRotation: [obj.baseRotation[0] + d.rx, obj.baseRotation[1] + d.ry, obj.baseRotation[2] + d.rz],
        baseScale: [obj.baseScale[0] * d.sx, obj.baseScale[1] * d.sy, obj.baseScale[2] * d.sz],
      }));
    }

    if (d.kind === 'loop') {
      const count = Math.max(1, Math.min(36, Math.round(d.count || 1)));
      const expanded: SceneObjectSpec[] = [];
      for (const proto of upstream) {
        for (let i = 0; i < count; i++) {
          if (expanded.length >= MAX_NODE_OBJECTS) break;
          let pos: Vec3Tuple = [...proto.basePosition];
          let rot: Vec3Tuple = [...proto.baseRotation];
          if (d.pattern === 'circle') {
            const th = (i / count) * Math.PI * 2;
            pos = [Math.cos(th) * d.radius, pos[1], Math.sin(th) * d.radius];
            rot = [rot[0], rot[1] - (th * 180) / Math.PI, rot[2]];
          } else if (d.pattern === 'spiral') {
            const th = i * 0.628;
            pos = [Math.cos(th) * d.radius, pos[1] + i * d.heightStep, Math.sin(th) * d.radius];
            rot = [rot[0], rot[1] - i * d.twistDeg, rot[2]];
          } else if (d.pattern === 'line') {
            pos = [pos[0] + (i - (count - 1) / 2) * d.spacing, pos[1], pos[2]];
          } else {
            const cols = Math.ceil(Math.sqrt(count));
            const r = Math.floor(i / cols);
            const c = i % cols;
            pos = [
              pos[0] + (c - (cols - 1) / 2) * d.spacing,
              pos[1],
              pos[2] + (r - (cols - 1) / 2) * d.spacing,
            ];
          }
          expanded.push({
            ...proto,
            id: `${proto.id}_l${i}_${seq++}`,
            name: `${proto.name} #${i + 1}`,
            basePosition: pos,
            baseRotation: rot,
            motionTracks: proto.motionTracks.map((t, ti) => ({ ...t, phase: t.phase + i * (ti + 0.5) })),
          });
        }
      }
      return expanded;
    }

    if (d.kind === 'motion') {
      return upstream.map((obj, idx) => {
        const track: MotionTrack = {
          kind: d.motionKind,
          axis: d.axis,
          plane: d.plane,
          speed: d.speed,
          amplitude: d.amplitude,
          frequency: d.frequency,
          radius: d.radius,
          minScale: 0.85,
          maxScale: 1.2,
          phase: idx * 0.55,
          easing: 'linear',
        };
        return {
          ...obj,
          motionTracks: [...obj.motionTracks, track],
        };
      });
    }

    return upstream;
  };

  for (const outNode of outNodes) {
    result.push(...evalChain(outNode.id, 0, new Set()));
  }

  return result.slice(0, MAX_NODE_OBJECTS);
}
