import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Blocks,
  Copy,
  Eye,
  EyeOff,
  Play,
  Plus,
  Radio,
  Square,
  Trash2,
} from 'lucide-react';
import {
  BlockCategory,
  BlockNode,
  EventSignalEdge,
  SceneObjectSpec,
  SHAPE_LABELS,
  ShapeKind,
} from '../types/studio';
import {
  createDefaultBlock,
  PALETTE_BLOCKS,
  STUDIO_PRESETS,
} from '../engine/blockPresets';
import { PresetThumbnailCard } from './PresetThumbnailCard';

interface BlockWorkspaceProps {
  blocks: BlockNode[];
  onChangeBlocks: (next: BlockNode[]) => void;
  objects: SceneObjectSpec[];
  selectedObjectId: string | null;
  objectScripts: Record<string, BlockNode[]>;
  onChangeObjectScript: (objectId: string, next: BlockNode[]) => void;
  executionStarted: boolean;
  onStartExecution: () => void;
  onStopExecution: () => void;
  onManualBroadcast: (eventName: string) => void;
  signalEdges: EventSignalEdge[];
  onLoadStudioPreset: (presetId: string) => void;
}

const CATEGORIES: { id: 'all' | BlockCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'events', label: 'Events' },
  { id: 'shape', label: 'Shapes' },
  { id: 'transform', label: 'Transform' },
  { id: 'logic', label: 'Logic' },
  { id: 'motion', label: 'Motion' },
];

export const BlockWorkspace: React.FC<BlockWorkspaceProps> = ({
  blocks,
  onChangeBlocks,
  objects,
  selectedObjectId,
  objectScripts,
  onChangeObjectScript,
  executionStarted,
  onStartExecution,
  onStopExecution,
  onManualBroadcast,
  signalEdges,
  onLoadStudioPreset,
}) => {
  const [mode, setMode] = useState<'scripts' | 'generator'>('generator');
  const [catFilter, setCatFilter] = useState<'all' | BlockCategory>('all');
  const [activePresetId, setActivePresetId] = useState<string>(STUDIO_PRESETS[0]?.id || '');

  const targetObj = useMemo(
    () => objects.find((o) => o.id === selectedObjectId) || objects[0] || null,
    [objects, selectedObjectId]
  );

  const activeStack: BlockNode[] =
    mode === 'scripts' && targetObj ? objectScripts[targetObj.id] || [] : blocks;

  const commitStack = (next: BlockNode[]) => {
    if (mode === 'scripts' && targetObj) {
      onChangeObjectScript(targetObj.id, next);
    } else {
      onChangeBlocks(next);
    }
  };

  const addBlock = (item: (typeof PALETTE_BLOCKS)[number]) => {
    const nb = createDefaultBlock(item.type);
    commitStack([...activeStack, nb]);
  };

  const moveBlock = (idx: number, dir: -1 | 1) => {
    const tgt = idx + dir;
    if (tgt < 0 || tgt >= activeStack.length) return;
    const next = [...activeStack];
    const [m] = next.splice(idx, 1);
    next.splice(tgt, 0, m);
    commitStack(next);
  };

  const filteredPalette = useMemo(
    () => PALETTE_BLOCKS.filter((p) => catFilter === 'all' || p.category === catFilter),
    [catFilter]
  );

  return (
    <div className="space-y-3 text-xs text-slate-200">
      {/* Execution & Mode Header */}
      <div className="rounded-xl border border-amber-400/25 bg-[#080d1b] p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-bold text-amber-300 flex items-center gap-1.5">
            <Blocks className="w-3.5 h-3.5" />
            OO Events &amp; Procedural Blocks
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={executionStarted ? onStopExecution : onStartExecution}
              className={`px-2.5 py-1 rounded text-[11px] font-bold flex items-center gap-1 ${
                executionStarted
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {executionStarted ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              {executionStarted ? 'Stop Events' : 'Start Events'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setMode('generator')}
            className={`py-1.5 rounded-lg border text-[11px] font-semibold ${
              mode === 'generator' ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200' : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}
          >
            Scene Generator
          </button>
          <button
            type="button"
            onClick={() => setMode('scripts')}
            className={`py-1.5 rounded-lg border text-[11px] font-semibold ${
              mode === 'scripts' ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}
          >
            Object Scripts ({targetObj?.name || 'None'})
          </button>
        </div>
      </div>

      {/* Studio Presets */}
      {mode === 'generator' && (
        <div className="grid grid-cols-1 gap-1.5">
          {STUDIO_PRESETS.slice(0, 6).map((p) => (
            <PresetThumbnailCard
              key={p.id}
              title={p.name}
              subtitle={p.description}
              badge={p.badge}
              kind="scene"
              accentColor={p.accentColor}
              selected={activePresetId === p.id}
              onClick={() => {
                setActivePresetId(p.id);
                onLoadStudioPreset(p.id);
              }}
            />
          ))}
        </div>
      )}

      {/* Block Palette */}
      <div className="rounded-xl border border-slate-800 bg-[#080d1b] p-3 space-y-2">
        <div className="flex flex-wrap gap-1">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCatFilter(c.id)}
              className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                catFilter === c.id ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-800 text-slate-400'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1">
          {filteredPalette.map((item) => (
            <button
              key={item.type}
              type="button"
              onClick={() => addBlock(item)}
              className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] flex items-center gap-1"
            >
              <Plus className="w-2.5 h-2.5 text-cyan-400" />
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Active Stack */}
      <div className="space-y-1.5">
        {activeStack.map((b, idx) => (
          <div
            key={b.id}
            className={`p-2 rounded-lg border space-y-1.5 ${
              b.enabled ? 'bg-slate-900/90 border-slate-700' : 'bg-slate-950/50 border-slate-800 opacity-55'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="font-semibold text-[11px] text-amber-200 truncate">{b.label}</span>
              <div className="flex items-center gap-0.5">
                {b.type === 'event_broadcast' && b.eventName && (
                  <button
                    type="button"
                    onClick={() => onManualBroadcast(b.eventName!)}
                    className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9.5px] font-bold flex items-center gap-0.5 mr-1"
                  >
                    <Radio className="w-2.5 h-2.5" /> Fire
                  </button>
                )}
                <button type="button" onClick={() => moveBlock(idx, -1)} className="p-1 rounded hover:bg-slate-800"><ArrowUp className="w-3 h-3" /></button>
                <button type="button" onClick={() => moveBlock(idx, 1)} className="p-1 rounded hover:bg-slate-800"><ArrowDown className="w-3 h-3" /></button>
                <button
                  type="button"
                  onClick={() => commitStack(activeStack.map((x) => (x.id === b.id ? { ...x, enabled: !x.enabled } : x)))}
                  className="p-1 rounded hover:bg-slate-800"
                >
                  {b.enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const copy = { ...b, id: `${b.id}_c_${Date.now().toString(36)}` };
                    commitStack([...activeStack.slice(0, idx + 1), copy, ...activeStack.slice(idx + 1)]);
                  }}
                  className="p-1 rounded hover:bg-slate-800"
                >
                  <Copy className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => commitStack(activeStack.filter((x) => x.id !== b.id))}
                  className="p-1 rounded hover:bg-rose-500/20 text-rose-400"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>

            {b.type === 'shape' && b.shapeKind && (
              <div className="flex items-center gap-2 text-[10px]">
                <select
                  value={b.shapeKind}
                  onChange={(e) =>
                    commitStack(activeStack.map((x) => (x.id === b.id ? { ...x, shapeKind: e.target.value as ShapeKind } : x)))
                  }
                  className="bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 flex-1"
                >
                  {(Object.keys(SHAPE_LABELS) as ShapeKind[]).map((sk) => (
                    <option key={sk} value={sk}>{SHAPE_LABELS[sk]}</option>
                  ))}
                </select>
                <input
                  type="color"
                  value={b.color || '#38bdf8'}
                  onChange={(e) =>
                    commitStack(activeStack.map((x) => (x.id === b.id ? { ...x, color: e.target.value } : x)))
                  }
                  className="w-6 h-5 rounded bg-transparent border-0"
                />
              </div>
            )}

            {(b.type === 'event_broadcast' || b.type === 'event_listen') && (
              <input
                value={b.eventName || ''}
                onChange={(e) =>
                  commitStack(activeStack.map((x) => (x.id === b.id ? { ...x, eventName: e.target.value } : x)))
                }
                placeholder="signal_name"
                className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-0.5 font-mono text-[10.5px]"
              />
            )}
          </div>
        ))}
      </div>

      {/* Active Event Signal Bus Edges */}
      {signalEdges.length > 0 && (
        <div className="rounded-xl border border-emerald-400/25 bg-[#071316] p-2.5 space-y-1">
          <div className="text-[10.5px] font-bold text-emerald-300">Active OO Signal Edges ({signalEdges.length})</div>
          {signalEdges.slice(0, 6).map((se, i) => (
            <div key={i} className="text-[10px] font-mono text-slate-300">
              {se.senderName || se.fromObjectName} → [{se.eventName}] → {se.receiverName || se.toObjectName}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
