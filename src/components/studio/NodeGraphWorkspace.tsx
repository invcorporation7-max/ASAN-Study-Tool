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
  SceneOutNodeData,
  ShapeNodeData,
  StudioFlowNode,
  TransformNodeData,
} from '../../engine/nodeGraphEngine';
import { MaterialFinish, SHAPE_LABELS, ShapeKind } from '../../types/studio';

const SHAPE_OPTIONS = (Object.keys(SHAPE_LABELS) as ShapeKind[]).filter(
  (k) => k !== 'custom_extrude'
);

interface NodeUpdateContextValue {
  updateNodeData: (id: string, patch: Record<string, unknown>) => void;
}

const NodeUpdateContext = React.createContext<NodeUpdateContextValue>({
  updateNodeData: () => {},
});

const ShapeCustomNode: React.FC<NodeProps> = ({ id, data }) => {
  const { updateNodeData } = React.useContext(NodeUpdateContext);
  const d = data as ShapeNodeData;
  return (
    <div className="w-[215px] rounded-lg bg-[#0d2230] border border-teal-400/55 shadow-lg text-slate-100 text-[11px]">
      <div className="flex items-center justify-between px-2.5 py-1.5 bg-teal-500/15 border-b border-teal-400/30 rounded-t-lg">
        <span className="font-semibold text-teal-300 flex items-center gap-1.5">
          <Box className="w-3.5 h-3.5" />
          3D Shape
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
          className="w-full bg-[#060d18] border border-white/15 rounded px-1.5 py-1 text-[11px] text-slate-100"
        >
          {SHAPE_OPTIONS.map((k) => (
            <option key={k} value={k}>
              {SHAPE_LABELS[k]}
            </option>
          ))}
        </select>
        <div className="grid grid-cols-3 gap-1">
          {(['width', 'height', 'depth'] as const).map((field, idx) => (
            <label key={field} className="flex flex-col text-[9px] text-slate-400">
              {['W', 'H', 'D'][idx]}
              <input
                type="text"
                value={d[field]}
                onChange={(e) => updateNodeData(id, { [field]: e.target.value })}
                className="bg-[#060d18] border border-white/15 rounded px-1 py-0.5 text-[10px] font-mono-tabular text-slate-100"
              />
            </label>
          ))}
        </div>
        <select
          value={d.finish}
          onChange={(e) => updateNodeData(id, { finish: e.target.value as MaterialFinish })}
          className="w-full bg-[#060d18] border border-white/15 rounded px-1.5 py-0.5 text-[10px] text-slate-200"
        >
          <option value="anodized">Anodized Metal</option>
          <option value="brushed_brass">Brushed Brass</option>
          <option value="matte_ceramic">Matte Ceramic</option>
          <option value="frosted_glass">Frosted Glass</option>
          <option value="carbon">Carbon Graphite</option>
        </select>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!w-3 !h-3 !bg-teal-400 !border-2 !border-[#060a14]"
      />
    </div>
  );
};

const TransformCustomNode: React.FC<NodeProps> = ({ id, data }) => {
  const { updateNodeData } = React.useContext(NodeUpdateContext);
  const d = data as TransformNodeData;
  return (
    <div className="w-[215px] rounded-lg bg-[#0d1d38] border border-sky-400/55 shadow-lg text-slate-100 text-[11px]">
      <Handle
        type="target"
        position={Position.Left}
        className="!w-3 !h-3 !bg-sky-400 !border-2 !border-[#060a14]"
      />
      <div className="flex items-center px-2.5 py-1.5 bg-sky-500/15 border-b border-sky-400/30 rounded-t-lg">
        <span className="font-semibold text-sky-300 flex items-center gap-1.5">
          <Move3d className="w-3.5 h-3.5" />
          Transform (T / R / S)
        </span>
      </div>
      <div className="p-2 space-y-1.5 nodrag">
        <div className="text-[9px] text-slate-400">Translate (X, Y, Z)</div>
        <div className="grid grid-cols-3 gap-1">
          {(['tx', 'ty', 'tz'] as const).map((field) => (
            <input
              key={field}
              type="text"
              value={d[field]}
              onChange={(e) => updateNodeData(id, { [field]: e.target.value })}
              className="bg-[#060d18] border border-white/15 rounded px-1 py-0.5 text-[10px] font-mono-tabular text-slate-100"
            />
          ))}
        </div>
        <div className="text-[9px] text-slate-400">Rotate Deg (RX, RY, RZ)</div>
        <div className="grid grid-cols-3 gap-1">
          {(['rx', 'ry', 'rz'] as const).map((field) => (
            <input
              key={field}
              type="text"
              value={d[field]}
              onChange={(e) => updateNodeData(id, { [field]: e.target.value })}
              className="bg-[#060d18] border border-white/15 rounded px-1 py-0.5 text-[10px] font-mono-tabular text-slate-100"
            />
          ))}
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!w-3 !h-3 !bg-sky-400 !border-2 !border-[#060a14]"
      />
    </div>
  );
};

const LoopCustomNode: React.FC<NodeProps> = ({ id, data }) => {
  const { updateNodeData } = React.useContext(NodeUpdateContext);
  const d = data as LoopNodeData;
  return (
    <div className="w-[225px] rounded-lg bg-[#2b1e0a] border border-amber-400/55 shadow-lg text-slate-100 text-[11px]">
      <Handle
        type="target"
        position={Position.Left}
        className="!w-3 !h-3 !bg-amber-400 !border-2 !border-[#060a14]"
      />
      <div className="flex items-center justify-between px-2.5 py-1.5 bg-amber-500/15 border-b border-amber-400/30 rounded-t-lg">
        <span className="font-semibold text-amber-300 flex items-center gap-1.5">
          <Repeat className="w-3.5 h-3.5" />
          Loop Array
        </span>
        <span className="text-[10px] font-mono-tabular text-amber-200">var {d.varName}</span>
      </div>
      <div className="p-2 space-y-1.5 nodrag">
        <div className="grid grid-cols-2 gap-1.5">
          <label className="flex flex-col text-[9px] text-slate-400">
            Count
            <input
              type="number"
              min={1}
              max={36}
              value={d.count}
              onChange={(e) => updateNodeData(id, { count: e.target.value })}
              className="bg-[#060d18] border border-white/15 rounded px-1.5 py-0.5 text-[10px] font-mono-tabular text-slate-100"
            />
          </label>
          <label className="flex flex-col text-[9px] text-slate-400">
            Pattern
            <select
              value={d.arrangement}
              onChange={(e) =>
                updateNodeData(id, {
                  arrangement: e.target.value as 'linear' | 'radial' | 'spiral',
                })
              }
              className="bg-[#060d18] border border-white/15 rounded px-1 py-0.5 text-[10px] text-slate-100"
            >
              <option value="spiral">Spiral</option>
              <option value="radial">Radial</option>
              <option value="linear">Linear</option>
            </select>
          </label>
        </div>

        {d.arrangement === 'linear' ? (
          <div className="grid grid-cols-3 gap-1">
            {(['stepX', 'stepY', 'stepZ'] as const).map((field, idx) => (
              <label key={field} className="flex flex-col text-[9px] text-slate-400">
                {['dX', 'dY', 'dZ'][idx]}
                <input
                  type="text"
                  value={d[field]}
                  onChange={(e) => updateNodeData(id, { [field]: e.target.value })}
                  className="bg-[#060d18] border border-white/15 rounded px-1 py-0.5 text-[10px] font-mono-tabular text-slate-100"
                />
              </label>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1">
            <label className="flex flex-col text-[9px] text-slate-400">
              Radius
              <input
                type="text"
                value={d.radialRadius}
                onChange={(e) => updateNodeData(id, { radialRadius: e.target.value })}
                className="bg-[#060d18] border border-white/15 rounded px-1 py-0.5 text-[10px] font-mono-tabular text-slate-100"
              />
            </label>
            <label className="flex flex-col text-[9px] text-slate-400">
              Rise dY
              <input
                type="text"
                value={d.stepY}
                onChange={(e) => updateNodeData(id, { stepY: e.target.value })}
                className="bg-[#060d18] border border-white/15 rounded px-1 py-0.5 text-[10px] font-mono-tabular text-slate-100"
              />
            </label>
            <label className="flex flex-col text-[9px] text-slate-400">
              Rot°/i
              <input
                type="text"
                value={d.stepRotY}
                onChange={(e) => updateNodeData(id, { stepRotY: e.target.value })}
                className="bg-[#060d18] border border-white/15 rounded px-1 py-0.5 text-[10px] font-mono-tabular text-slate-100"
              />
            </label>
          </div>
        )}
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!w-3 !h-3 !bg-amber-400 !border-2 !border-[#060a14]"
      />
    </div>
  );
};

const MotionCustomNode: React.FC<NodeProps> = ({ id, data }) => {
  const { updateNodeData } = React.useContext(NodeUpdateContext);
  const d = data as MotionNodeData;
  return (
    <div className="w-[215px] rounded-lg bg-[#20163b] border border-violet-400/55 shadow-lg text-slate-100 text-[11px]">
      <Handle
        type="target"
        position={Position.Left}
        className="!w-3 !h-3 !bg-violet-400 !border-2 !border-[#060a14]"
      />
      <div className="flex items-center px-2.5 py-1.5 bg-violet-500/15 border-b border-violet-400/30 rounded-t-lg">
        <span className="font-semibold text-violet-300 flex items-center gap-1.5">
          <Play className="w-3.5 h-3.5" />
          Motion Driver
        </span>
      </div>
      <div className="p-2 space-y-1.5 nodrag">
        <div className="grid grid-cols-2 gap-1">
          <select
            value={d.kind}
            onChange={(e) =>
              updateNodeData(id, { kind: e.target.value as MotionNodeData['kind'] })
            }
            className="bg-[#060d18] border border-white/15 rounded px-1 py-0.5 text-[10px] text-slate-100"
          >
            <option value="rotate">Spin</option>
            <option value="wave">Wave</option>
            <option value="orbit">Orbit</option>
            <option value="pulse">Pulse</option>
          </select>
          <select
            value={d.axis}
            onChange={(e) => updateNodeData(id, { axis: e.target.value as 'x' | 'y' | 'z' })}
            className="bg-[#060d18] border border-white/15 rounded px-1 py-0.5 text-[10px] font-mono-tabular text-slate-100"
          >
            <option value="x">Axis X</option>
            <option value="y">Axis Y</option>
            <option value="z">Axis Z</option>
          </select>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {(['speed', 'amplitude', 'phase'] as const).map((field, idx) => (
            <label key={field} className="flex flex-col text-[9px] text-slate-400">
              {['Spd', 'Amp', 'Phase'][idx]}
              <input
                type="text"
                value={d[field]}
                onChange={(e) => updateNodeData(id, { [field]: e.target.value })}
                className="bg-[#060d18] border border-white/15 rounded px-1 py-0.5 text-[10px] font-mono-tabular text-slate-100"
              />
            </label>
          ))}
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!w-3 !h-3 !bg-violet-400 !border-2 !border-[#060a14]"
      />
    </div>
  );
};

const SceneOutCustomNode: React.FC<NodeProps> = ({ data }) => {
  const d = data as SceneOutNodeData;
  return (
    <div className="w-[175px] rounded-lg bg-[#0c1b2e] border-2 border-sky-400 shadow-lg text-slate-100 text-[11px]">
      <Handle
        type="target"
        position={Position.Left}
        className="!w-3.5 !h-3.5 !bg-sky-400 !border-2 !border-[#060a14]"
      />
      <div className="px-3 py-2 flex items-center gap-2">
        <Layers className="w-4 h-4 text-sky-400 shrink-0" />
        <div>
          <div className="font-semibold text-white text-xs">3D Scene Out</div>
          <div className="text-[10px] font-mono-tabular text-sky-300">
            {d.generatedCount} live meshes
          </div>
        </div>
      </div>
    </div>
  );
};

interface NodeGraphWorkspaceProps {
  nodes: StudioFlowNode[];
  edges: Edge[];
  onChangeGraph: (nodes: StudioFlowNode[], edges: Edge[]) => void;
  generatedCount: number;
}

export const NodeGraphWorkspace: React.FC<NodeGraphWorkspaceProps> = ({
  nodes,
  edges,
  onChangeGraph,
  generatedCount,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const rfInstanceRef = useRef<ReactFlowInstance<StudioFlowNode, Edge> | null>(null);

  // Keep SceneOutNode count badge synced
  const displayNodes = useMemo(
    () =>
      nodes.map((n) =>
        n.type === 'sceneOutNode'
          ? { ...n, data: { ...n.data, generatedCount } }
          : n
      ) as StudioFlowNode[],
    [nodes, generatedCount]
  );

  const updateNodeData = useCallback(
    (id: string, patch: Record<string, unknown>) => {
      const next = nodes.map((n) =>
        n.id === id ? ({ ...n, data: { ...n.data, ...patch } } as StudioFlowNode) : n
      );
      onChangeGraph(next, edges);
    },
    [nodes, edges, onChangeGraph]
  );

  const handleNodesChange: OnNodesChange<StudioFlowNode> = useCallback(
    (changes) => {
      const next = changes.applyTo(nodes);
      onChangeGraph(next, edges);
    },
    [nodes, edges, onChangeGraph]
  );

  const handleEdgesChange: OnEdgesChange<Edge> = useCallback(
    (changes) => {
      const next = changes.applyTo(edges);
      onChangeGraph(nodes, next);
    },
    [nodes, edges, onChangeGraph]
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      const nextEdges = addEdge({ ...connection, animated: true }, edges);
      onChangeGraph(nodes, nextEdges);
    },
    [nodes, edges, onChangeGraph]
  );

  const createNodeOfType = (
    kind: FlowNodeKind,
    position: { x: number; y: number }
  ): StudioFlowNode => {
    const uid = `n_${kind}_${Date.now().toString(36).slice(-4)}`;
    if (kind === 'shapeNode') {
      return {
        id: uid,
        type: 'shapeNode',
        position,
        data: {
          label: 'Truss Unit',
          shapeKind: 'truss_column',
          width: '0.9',
          height: '1.8',
          depth: '0.9',
          color: '#38bdf8',
          finish: 'anodized',
        },
      };
    }
    if (kind === 'transformNode') {
      return {
        id: uid,
        type: 'transformNode',
        position,
        data: {
          label: 'Transform',
          tx: '0',
          ty: '0.5',
          tz: '0',
          rx: '0',
          ry: '0',
          rz: '0',
          sx: '1',
          sy: '1',
          sz: '1',
        },
      };
    }
    if (kind === 'loopNode') {
      return {
        id: uid,
        type: 'loopNode',
        position,
        data: {
          label: 'Loop Array',
          count: '6',
          varName: 'i',
          stepX: '1.4',
          stepY: '0.2',
          stepZ: '0',
          stepRotY: '30',
          radialRadius: '2.6',
          arrangement: 'radial',
        },
      };
    }
    return {
      id: uid,
      type: 'motionNode',
      position,
      data: {
        label: 'Motion',
        kind: 'rotate',
        axis: 'y',
        speed: '30',
        amplitude: '0.3',
        phase: 'i * 0.4',
      },
    };
  };

  const spawnNode = useCallback(
    (kind: FlowNodeKind, pos?: { x: number; y: number }) => {
      const position = pos || {
        x: 120 + (nodes.length % 4) * 65,
        y: 80 + (nodes.length % 5) * 55,
      };
      const newNode = createNodeOfType(kind, position);
      onChangeGraph([...nodes, newNode], edges);
    },
    [nodes, edges, onChangeGraph]
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const kind = e.dataTransfer.getData('application/reactflow') as FlowNodeKind | '';
      if (!kind || !rfInstanceRef.current) return;
      const position = rfInstanceRef.current.screenToFlowPosition({
        x: e.clientX,
        y: e.clientY,
      });
      spawnNode(kind, position);
    },
    [spawnNode]
  );

  const nodeTypes = useMemo(
    () => ({
      shapeNode: ShapeCustomNode,
      transformNode: TransformCustomNode,
      loopNode: LoopCustomNode,
      motionNode: MotionCustomNode,
      sceneOutNode: SceneOutCustomNode,
    }),
    []
  );

  return (
    <NodeUpdateContext.Provider value={{ updateNodeData }}>
      <div className="flex flex-col h-full min-h-0 gap-2 text-slate-200">
        {/* Draggable Node Palette */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {(
            [
              { kind: 'shapeNode', label: 'Shape', cls: 'bg-[#0d2230] border-teal-400/50 text-teal-200' },
              { kind: 'transformNode', label: 'Transform', cls: 'bg-[#0d1d38] border-sky-400/50 text-sky-200' },
              { kind: 'loopNode', label: 'Loop', cls: 'bg-[#2b1e0a] border-amber-400/50 text-amber-200' },
              { kind: 'motionNode', label: 'Motion', cls: 'bg-[#20163b] border-violet-400/50 text-violet-200' },
            ] as const
          ).map((item) => (
            <button
              key={item.kind}
              type="button"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('application/reactflow', item.kind);
                e.dataTransfer.effectAllowed = 'move';
              }}
              onClick={() => spawnNode(item.kind)}
              className={`px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1 cursor-grab active:cursor-grabbing ${item.cls}`}
            >
              <Plus className="w-3 h-3" />
              {item.label}
            </button>
          ))}
          <span className="ml-auto text-[10px] font-mono-tabular text-slate-400">
            Drag onto canvas · Connect to Out
          </span>
        </div>

        {/* Interactive React Flow Canvas */}
        <div
          ref={wrapperRef}
          className="flex-1 min-h-[240px] rounded-lg border border-sky-500/25 bg-[#060c18] overflow-hidden"
        >
          <ReactFlow
            nodes={displayNodes}
            edges={edges}
            onNodesChange={handleNodesChange}
            onEdgesChange={handleEdgesChange}
            onConnect={onConnect}
            onInit={(inst) => {
              rfInstanceRef.current = inst;
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
            }}
            onDrop={onDrop}
            nodeTypes={nodeTypes}
            fitView
            fitViewOptions={{ padding: 0.16 }}
            className="dark"
            proOptions={{ hideAttribution: true }}
            deleteKeyCode={['Backspace', 'Delete']}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={18}
              size={1}
              color="rgba(56,189,248,0.22)"
            />
            <Controls
              showInteractive={false}
              className="!bg-[#0d1628] !border !border-sky-500/25 !rounded-md"
            />
          </ReactFlow>
        </div>
      </div>
    </NodeUpdateContext.Provider>
  );
};
