import React, { useCallback, useMemo, useRef } from 'react';
import {
  addEdge,
  Background,
  BackgroundVariant,
  Connection,
  Controls,
  Edge,
  Handle,
  NodeProps,
  OnEdgesChange,
  OnNodesChange,
  Position,
  ReactFlow,
  ReactFlowInstance,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Box, Layers, Move3d, Play, Plus, Repeat } from 'lucide-react';
import {
  FlowNodeKind,
  LoopNodeData,
  MotionNodeData,
  ShapeNodeData,
  StudioFlowNode,
  TransformNodeData,
} from '../engine/nodeGraphEngine';
import { SHAPE_LABELS, ShapeKind } from '../types/studio';

const SHAPE_OPTIONS = (Object.keys(SHAPE_LABELS) as ShapeKind[]).filter((k) => k !== 'custom_extrude');

const NodeUpdateContext = React.createContext<{
  updateNodeData: (id: string, patch: Record<string, unknown>) => void;
}>({ updateNodeData: () => {} });

const StudioCustomNode: React.FC<NodeProps> = ({ id, data }) => {
  const { updateNodeData } = React.useContext(NodeUpdateContext);
  const kind = (data as { kind?: FlowNodeKind }).kind || 'shape';

  if (kind === 'shape') {
    const d = data as ShapeNodeData;
    return (
      <div className="w-[210px] rounded-lg bg-[#0d2230] border border-teal-400/55 shadow-lg text-slate-100 text-[11px]">
        <div className="flex items-center justify-between px-2.5 py-1.5 bg-teal-500/15 border-b border-teal-400/30 rounded-t-lg">
          <span className="font-semibold text-teal-300 flex items-center gap-1.5">
            <Box className="w-3.5 h-3.5" /> 3D Shape
          </span>
          <input
            type="color"
            value={d.color}
            onChange={(e) => updateNodeData(id, { color: e.target.value })}
            className="w-4 h-4 rounded cursor-pointer bg-transparent border-0 p-0 nodrag"
          />
        </div>
        <div className="p-2 space-y-1.5 nodrag">
          <select
            value={d.shapeKind}
            onChange={(e) => updateNodeData(id, { shapeKind: e.target.value as ShapeKind })}
            className="w-full bg-[#060d18] border border-white/15 rounded px-1.5 py-1 text-[11px]"
          >
            {SHAPE_OPTIONS.map((k) => (
              <option key={k} value={k}>
                {SHAPE_LABELS[k]}
              </option>
            ))}
          </select>
        </div>
        <Handle type="source" position={Position.Right} className="!bg-teal-400" />
      </div>
    );
  }

  if (kind === 'transform') {
    const d = data as TransformNodeData;
    return (
      <div className="w-[195px] rounded-lg bg-[#1c1b30] border border-violet-400/55 shadow-lg text-slate-100 text-[11px]">
        <Handle type="target" position={Position.Left} className="!bg-violet-400" />
        <div className="px-2.5 py-1.5 bg-violet-500/15 border-b border-violet-400/30 rounded-t-lg font-semibold text-violet-300 flex items-center gap-1.5">
          <Move3d className="w-3.5 h-3.5" /> Transform
        </div>
        <div className="p-2 grid grid-cols-3 gap-1 nodrag">
          {(['tx', 'ty', 'tz'] as const).map((k) => (
            <input
              key={k}
              type="number"
              step={0.2}
              value={d[k]}
              onChange={(e) => updateNodeData(id, { [k]: Number(e.target.value) || 0 })}
              className="bg-[#060d18] border border-white/15 rounded px-1 py-0.5 text-[10px] font-mono"
            />
          ))}
        </div>
        <Handle type="source" position={Position.Right} className="!bg-violet-400" />
      </div>
    );
  }

  if (kind === 'loop') {
    const d = data as LoopNodeData;
    return (
      <div className="w-[195px] rounded-lg bg-[#271b10] border border-amber-400/55 shadow-lg text-slate-100 text-[11px]">
        <Handle type="target" position={Position.Left} className="!bg-amber-400" />
        <div className="px-2.5 py-1.5 bg-amber-500/15 border-b border-amber-400/30 rounded-t-lg font-semibold text-amber-300 flex items-center gap-1.5">
          <Repeat className="w-3.5 h-3.5" /> Array Loop
        </div>
        <div className="p-2 flex items-center justify-between gap-2 nodrag">
          <span className="text-[10px] text-slate-300">{d.pattern}</span>
          <input
            type="number"
            min={1}
            max={36}
            value={d.count}
            onChange={(e) => updateNodeData(id, { count: Math.max(1, Number(e.target.value) || 1) })}
            className="w-14 bg-[#060d18] border border-white/15 rounded px-1 py-0.5 text-[10px] font-mono"
          />
        </div>
        <Handle type="source" position={Position.Right} className="!bg-amber-400" />
      </div>
    );
  }

  if (kind === 'motion') {
    const d = data as MotionNodeData;
    return (
      <div className="w-[195px] rounded-lg bg-[#291326] border border-pink-400/55 shadow-lg text-slate-100 text-[11px]">
        <Handle type="target" position={Position.Left} className="!bg-pink-400" />
        <div className="px-2.5 py-1.5 bg-pink-500/15 border-b border-pink-400/30 rounded-t-lg font-semibold text-pink-300 flex items-center gap-1.5">
          <Play className="w-3.5 h-3.5" /> Motion ({d.motionKind})
        </div>
        <div className="p-2 flex items-center gap-2 nodrag">
          <span className="text-[10px] text-slate-300">Speed</span>
          <input
            type="number"
            step={0.2}
            value={d.speed}
            onChange={(e) => updateNodeData(id, { speed: Number(e.target.value) || 0 })}
            className="w-16 bg-[#060d18] border border-white/15 rounded px-1 py-0.5 text-[10px] font-mono"
          />
        </div>
        <Handle type="source" position={Position.Right} className="!bg-pink-400" />
      </div>
    );
  }

  return (
    <div className="w-[180px] rounded-lg bg-[#0d271c] border border-emerald-400/55 shadow-lg text-slate-100 text-[11px]">
      <Handle type="target" position={Position.Left} className="!bg-emerald-400" />
      <div className="px-2.5 py-2 font-semibold text-emerald-300 flex items-center gap-1.5">
        <Layers className="w-3.5 h-3.5" /> Scene Output
      </div>
    </div>
  );
};

interface NodeGraphWorkspaceProps {
  nodes: StudioFlowNode[];
  edges: Edge[];
  onNodesChange: OnNodesChange<StudioFlowNode>;
  onEdgesChange: OnEdgesChange;
  onChangeNodes: React.Dispatch<React.SetStateAction<StudioFlowNode[]>>;
  onChangeEdges: React.Dispatch<React.SetStateAction<Edge[]>>;
  compiledCount: number;
}

export const NodeGraphWorkspace: React.FC<NodeGraphWorkspaceProps> = ({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  onChangeNodes,
  onChangeEdges,
  compiledCount,
}) => {
  const rfRef = useRef<ReactFlowInstance<StudioFlowNode, Edge> | null>(null);

  const nodeTypes = useMemo(() => ({ studioNode: StudioCustomNode }), []);

  const updateNodeData = useCallback(
    (id: string, patch: Record<string, unknown>) => {
      onChangeNodes((prev) =>
        prev.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } as StudioFlowNode['data'] } : n))
      );
    },
    [onChangeNodes]
  );

  const onConnect = useCallback(
    (conn: Connection) => {
      onChangeEdges((eds) => addEdge({ ...conn, animated: true, style: { stroke: '#38bdf8' } }, eds));
    },
    [onChangeEdges]
  );

  const addNode = (kind: 'shape' | 'transform' | 'loop' | 'motion') => {
    const id = `n_${kind}_${Date.now().toString(36)}`;
    const pos = { x: 140 + (nodes.length % 4) * 140, y: 120 + (nodes.length % 3) * 90 };
    const dataByKind: Record<typeof kind, StudioFlowNode['data']> = {
      shape: {
        kind: 'shape',
        title: 'Shape',
        shapeKind: 'sphere',
        width: 1.2,
        height: 1.2,
        depth: 1.2,
        color: '#22d3ee',
        finish: 'anodized',
      },
      transform: { kind: 'transform', title: 'Transform', tx: 0, ty: 1, tz: 0, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1 },
      loop: { kind: 'loop', title: 'Array Loop', pattern: 'circle', count: 6, spacing: 1.4, radius: 3, heightStep: 0.2, twistDeg: 30 },
      motion: { kind: 'motion', title: 'Motion', motionKind: 'orbit', axis: 'y', plane: 'xz', speed: 1.2, amplitude: 0.5, frequency: 1.5, radius: 3 },
    };
    onChangeNodes((prev) => [...prev, { id, type: 'studioNode', position: pos, data: dataByKind[kind] }]);
  };

  return (
    <NodeUpdateContext.Provider value={{ updateNodeData }}>
      <div className="flex flex-col h-full bg-[#060c17] text-slate-100 rounded-xl overflow-hidden border border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-800 bg-slate-950/90 text-[11px]">
          <div className="flex items-center gap-1.5">
            {(['shape', 'transform', 'loop', 'motion'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => addNode(k)}
                className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 capitalize flex items-center gap-1"
              >
                <Plus className="w-3 h-3 text-cyan-400" /> {k}
              </button>
            ))}
          </div>
          <span className="font-mono text-emerald-300 text-[10px]">Compiled Objects: {compiledCount}</span>
        </div>

        <div className="flex-1 min-h-[340px]">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodeTypes={nodeTypes}
            onInit={(inst) => {
              rfRef.current = inst;
            }}
            fitView
          >
            <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#1e293b" />
            <Controls />
          </ReactFlow>
        </div>
      </div>
    </NodeUpdateContext.Provider>
  );
};
