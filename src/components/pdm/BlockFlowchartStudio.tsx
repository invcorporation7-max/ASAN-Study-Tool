import React, { useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  GitBranch,
  Layers,
  Link2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  algorithmTextToBlocks,
  blocksToAlgorithmText,
  blocksToFlowchartNodes,
  generateAlgorithmForItem,
} from '../../lib/pdm/blockEngine';
import type {
  AlgoTier,
  AlgorithmMode,
  FlowchartNode,
  ProgramQuestionItem,
  ScratchBlock,
  ScratchBlockType,
} from '../../types/pdm';

interface BlockFlowchartStudioProps {
  item: ProgramQuestionItem;
  activeClassId: string;
  onUpdateItem: (patch: Partial<ProgramQuestionItem>) => void;
  focusTab?: 'algorithm' | 'flowchart';
  disableAutoGenerate?: boolean;
}

type PaletteCategory = 'all' | 'events' | 'loops' | 'vars' | 'io' | 'notes';

interface PaletteBlockDef {
  type: ScratchBlockType;
  title: string;
  badge: string;
  desc: string;
  category: Exclude<PaletteCategory, 'all'>;
  defaultLabel: string;
  cardBorder: string;
  titleColor: string;
  badgeBg: string;
}

const PALETTE_DEFS: PaletteBlockDef[] = [
  {
    type: 'start',
    title: 'When Program Starts',
    badge: 'EVENT',
    desc: 'Entry hat block marking the beginning of execution.',
    category: 'events',
    defaultLabel: 'Start',
    cardBorder: 'border-emerald-300 dark:border-emerald-700/80',
    titleColor: 'text-emerald-700 dark:text-emerald-300',
    badgeBg: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
  },
  {
    type: 'function',
    title: 'Define Method / Function',
    badge: 'FN DEF',
    desc: 'Container block for a named class method or function.',
    category: 'events',
    defaultLabel: 'void solve()',
    cardBorder: 'border-teal-300 dark:border-teal-700/80',
    titleColor: 'text-teal-700 dark:text-teal-300',
    badgeBg: 'bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300',
  },
  {
    type: 'call',
    title: 'Call Method / Function',
    badge: 'CALL',
    desc: 'Invoke a method or helper routine.',
    category: 'events',
    defaultLabel: 'Call solve()',
    cardBorder: 'border-teal-300 dark:border-teal-700/80',
    titleColor: 'text-teal-700 dark:text-teal-300',
    badgeBg: 'bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300',
  },
  {
    type: 'return',
    title: 'Return Value',
    badge: 'RETURN',
    desc: 'Return an expression or boolean flag from a method.',
    category: 'events',
    defaultLabel: 'Return result',
    cardBorder: 'border-cyan-300 dark:border-cyan-700/80',
    titleColor: 'text-cyan-700 dark:text-cyan-300',
    badgeBg: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/70 dark:text-cyan-300',
  },
  {
    type: 'end',
    title: 'Stop / End',
    badge: 'END',
    desc: 'Terminal block ending program execution.',
    category: 'events',
    defaultLabel: 'Stop',
    cardBorder: 'border-rose-300 dark:border-rose-700/80',
    titleColor: 'text-rose-700 dark:text-rose-300',
    badgeBg: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
  },
  {
    type: 'input',
    title: 'Input / Read',
    badge: 'INPUT',
    desc: 'Accept user input into one or more variables.',
    category: 'io',
    defaultLabel: 'Read n',
    cardBorder: 'border-sky-300 dark:border-sky-700/80',
    titleColor: 'text-sky-700 dark:text-sky-300',
    badgeBg: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300',
  },
  {
    type: 'output',
    title: 'Display / Print',
    badge: 'OUTPUT',
    desc: 'Print formatted result or message to screen.',
    category: 'io',
    defaultLabel: 'Display result',
    cardBorder: 'border-indigo-300 dark:border-indigo-700/80',
    titleColor: 'text-indigo-700 dark:text-indigo-300',
    badgeBg: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300',
  },
  {
    type: 'declare',
    title: 'Declare Variables',
    badge: 'DECLARE',
    desc: 'Declare typed variables before processing.',
    category: 'vars',
    defaultLabel: 'int i, n, sum',
    cardBorder: 'border-blue-300 dark:border-blue-700/80',
    titleColor: 'text-blue-700 dark:text-blue-300',
    badgeBg: 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300',
  },
  {
    type: 'set',
    title: 'Set Variable',
    badge: 'SET',
    desc: 'Initialize or assign an expression to a variable.',
    category: 'vars',
    defaultLabel: 'sum = 0',
    cardBorder: 'border-violet-300 dark:border-violet-700/80',
    titleColor: 'text-violet-700 dark:text-violet-300',
    badgeBg: 'bg-violet-100 text-violet-800 dark:bg-violet-950/70 dark:text-violet-300',
  },
  {
    type: 'array',
    title: 'Array / Matrix Op',
    badge: 'ARRAY',
    desc: 'Create or manipulate a 1D or 2D array element.',
    category: 'vars',
    defaultLabel: 'int[] a = new int[n]',
    cardBorder: 'border-purple-300 dark:border-purple-700/80',
    titleColor: 'text-purple-700 dark:text-purple-300',
    badgeBg: 'bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300',
  },
  {
    type: 'process',
    title: 'Process Step',
    badge: 'PROCESS',
    desc: 'General computation or statement step.',
    category: 'vars',
    defaultLabel: 'Compute next value',
    cardBorder: 'border-slate-300 dark:border-slate-600',
    titleColor: 'text-slate-700 dark:text-slate-200',
    badgeBg: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
  },
  {
    type: 'for',
    title: 'For Loop',
    badge: 'FOR LOOP',
    desc: 'Counter-controlled loop with start, bound & step.',
    category: 'loops',
    defaultLabel: 'int i = 0; i < n; i++',
    cardBorder: 'border-amber-400 dark:border-amber-600/80',
    titleColor: 'text-amber-700 dark:text-amber-300',
    badgeBg: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  },
  {
    type: 'while',
    title: 'While Loop',
    badge: 'WHILE',
    desc: 'Entry-controlled loop while condition stays true.',
    category: 'loops',
    defaultLabel: 'n > 0',
    cardBorder: 'border-amber-400 dark:border-amber-600/80',
    titleColor: 'text-amber-700 dark:text-amber-300',
    badgeBg: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  },
  {
    type: 'do-while',
    title: 'Do-While Loop',
    badge: 'DO-WHILE',
    desc: 'Exit-controlled loop running body at least once.',
    category: 'loops',
    defaultLabel: 'choice != 0',
    cardBorder: 'border-orange-400 dark:border-orange-600/80',
    titleColor: 'text-orange-700 dark:text-orange-300',
    badgeBg: 'bg-orange-100 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300',
  },
  {
    type: 'if',
    title: 'If Condition',
    badge: 'IF',
    desc: 'Conditional branch executed when condition is true.',
    category: 'loops',
    defaultLabel: 'sum == n',
    cardBorder: 'border-orange-400 dark:border-orange-600/80',
    titleColor: 'text-orange-700 dark:text-orange-300',
    badgeBg: 'bg-orange-100 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300',
  },
  {
    type: 'if-else',
    title: 'If-Else Branch',
    badge: 'IF-ELSE',
    desc: 'Dual-path condition with THEN and ELSE bodies.',
    category: 'loops',
    defaultLabel: 'x % 2 == 0',
    cardBorder: 'border-orange-400 dark:border-orange-600/80',
    titleColor: 'text-orange-700 dark:text-orange-300',
    badgeBg: 'bg-orange-100 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300',
  },
  {
    type: 'comment',
    title: 'Annotation / Note',
    badge: 'NOTE',
    desc: 'Explanatory algorithm comment step.',
    category: 'notes',
    defaultLabel: 'Verify constraints',
    cardBorder: 'border-slate-300 dark:border-slate-700',
    titleColor: 'text-slate-600 dark:text-slate-300',
    badgeBg: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
  },
];

const BLOCK_META_MAP = new Map<ScratchBlockType, PaletteBlockDef>(
  PALETTE_DEFS.map((d) => [d.type, d])
);

const CONTAINER_TYPES = new Set<ScratchBlockType>([
  'for',
  'while',
  'do-while',
  'if',
  'if-else',
  'function',
]);

function mkBlkId(): string {
  return `blk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function buildNewBlock(type: ScratchBlockType, labelOverride?: string): ScratchBlock {
  const def = BLOCK_META_MAP.get(type);
  const label = labelOverride?.trim() || def?.defaultLabel || 'Step';
  return {
    id: mkBlkId(),
    type,
    label,
    ...(CONTAINER_TYPES.has(type) ? { condition: label, children: [] } : {}),
    ...(type === 'if-else' ? { elseChildren: [] } : {}),
  };
}

export const BlockFlowchartStudio: React.FC<BlockFlowchartStudioProps> = ({
  item,
  activeClassId,
  onUpdateItem,
  focusTab = 'algorithm',
  disableAutoGenerate = false,
}) => {
  const [selectedTier, setSelectedTier] = useState<AlgoTier>('moderate');
  const [generatingTier, setGeneratingTier] = useState<AlgoTier | null>(null);
  const [notice, setNotice] = useState<string>('');
  const [zoom, setZoom] = useState<number>(0.92);
  const [paletteCat, setPaletteCat] = useState<PaletteCategory>('all');
  const [paletteSearch, setPaletteSearch] = useState('');
  const [quickCmd, setQuickCmd] = useState('');
  const [previewTab, setPreviewTab] = useState<'split' | 'algorithm' | 'flowchart'>(() =>
    focusTab === 'flowchart' ? 'split' : 'split'
  );
  const [editAlgoRaw, setEditAlgoRaw] = useState(false);
  const [copiedAlgo, setCopiedAlgo] = useState(false);
  const [highlightedBlockId, setHighlightedBlockId] = useState<string | null>(null);
  const [insertTargetPath, setInsertTargetPath] = useState<number[] | null>(null);

  const svgWrapRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const isSeparate = item.algorithmMode === 'separate';
  const activeClass = item.classes.find((c) => c.id === activeClassId) || item.classes[0];
  const activeBlocks: ScratchBlock[] = isSeparate
    ? item.blocksByClass[activeClassId] || []
    : item.sharedBlocks || [];

  const activeText: string = isSeparate
    ? item.algorithmsByClass[activeClassId] || ''
    : item.sharedAlgorithm || '';

  const activeFlowNodes: FlowchartNode[] = useMemo(() => {
    if (activeBlocks.length > 0) return blocksToFlowchartNodes(activeBlocks);
    return item.flowchartNodes || [];
  }, [activeBlocks, item.flowchartNodes]);

  const filteredPalette = useMemo(() => {
    const q = paletteSearch.trim().toLowerCase();
    return PALETTE_DEFS.filter((d) => {
      if (paletteCat !== 'all' && d.category !== paletteCat) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.badge.toLowerCase().includes(q) ||
        d.desc.toLowerCase().includes(q)
      );
    });
  }, [paletteCat, paletteSearch]);

  const algoStepsList = useMemo(
    () =>
      (activeText || blocksToAlgorithmText(activeBlocks))
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean),
    [activeText, activeBlocks]
  );

  const commitBlocks = (nextBlocks: ScratchBlock[], customText?: string) => {
    const nextText = customText ?? blocksToAlgorithmText(nextBlocks);
    const nextNodes = blocksToFlowchartNodes(nextBlocks);
    if (isSeparate) {
      onUpdateItem({
        blocksByClass: { ...item.blocksByClass, [activeClassId]: nextBlocks },
        algorithmsByClass: { ...item.algorithmsByClass, [activeClassId]: nextText },
        flowchartNodes: nextNodes,
      });
    } else {
      onUpdateItem({
        sharedBlocks: nextBlocks,
        sharedAlgorithm: nextText,
        flowchartNodes: nextNodes,
      });
    }
  };

  const handleGenerate = async (tierToRun: AlgoTier = selectedTier) => {
    setGeneratingTier(tierToRun);
    setNotice('');
    try {
      const result = await generateAlgorithmForItem(
        item,
        tierToRun,
        item.algorithmMode,
        activeClassId
      );
      commitBlocks(result.blocks, result.algorithmText);
      if (result.fallbackNotice) {
        setNotice(result.fallbackNotice);
      } else {
        setNotice(
          `Generated ${result.blocks.length} linked blocks via ${
            result.tierUsed === 'high'
              ? 'High (AI)'
              : result.tierUsed === 'moderate'
                ? 'Moderate (Offline)'
                : 'Low (Offline)'
          } engine.`
        );
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Algorithm generation failed.');
    } finally {
      setGeneratingTier(null);
    }
  };

  const handleModeChange = (mode: AlgorithmMode) => {
    onUpdateItem({ algorithmMode: mode });
  };

  const handleAlgorithmTextEdit = (nextText: string) => {
    if (isSeparate) {
      onUpdateItem({
        algorithmsByClass: { ...item.algorithmsByClass, [activeClassId]: nextText },
      });
    } else {
      onUpdateItem({ sharedAlgorithm: nextText });
    }
  };

  const handleSyncTextToBlocks = () => {
    const parsed = algorithmTextToBlocks(activeText);
    commitBlocks(parsed, activeText);
    setEditAlgoRaw(false);
    setNotice(`Synced ${parsed.length} steps from Algorithm Text to Visual Blocks & Flowchart.`);
  };

  const appendBlock = (type: ScratchBlockType, labelOverride?: string) => {
    const blk = buildNewBlock(type, labelOverride);
    if (insertTargetPath && insertTargetPath.length > 0) {
      const insertAt = (list: ScratchBlock[], depth: number): ScratchBlock[] => {
        const idx = insertTargetPath[depth];
        return list.map((b, i) => {
          if (i !== idx) return b;
          if (depth === insertTargetPath.length - 1) {
            return { ...b, children: [...(b.children || []), blk] };
          }
          return { ...b, children: insertAt(b.children || [], depth + 1) };
        });
      };
      commitBlocks(insertAt(activeBlocks, 0));
      setHighlightedBlockId(blk.id);
      return;
    }
    commitBlocks([...activeBlocks, blk]);
    setHighlightedBlockId(blk.id);
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = quickCmd.trim();
    if (!raw) return;
    const low = raw.toLowerCase();
    let type: ScratchBlockType = 'process';
    let label = raw;
    if (/^set\s+/i.test(low)) {
      type = 'set';
      label = raw.replace(/^set\s+/i, '');
    } else if (/^for\s+/i.test(low)) {
      type = 'for';
      label = raw.replace(/^for\s+/i, '');
    } else if (/^while\s+/i.test(low)) {
      type = 'while';
      label = raw.replace(/^while\s+/i, '');
    } else if (/^if\s+/i.test(low)) {
      type = 'if';
      label = raw.replace(/^if\s+/i, '');
    } else if (/^(print|display|output|show)\s+/i.test(low)) {
      type = 'output';
      label = raw.replace(/^(print|display|output|show)\s+/i, '');
    } else if (/^(input|read|accept|scan)\s+/i.test(low)) {
      type = 'input';
      label = raw.replace(/^(input|read|accept|scan)\s+/i, '');
    } else if (/^return\b/i.test(low)) {
      type = 'return';
    }
    appendBlock(type, label);
    setQuickCmd('');
  };

  const updateBlockAt = (path: number[], updater: (b: ScratchBlock) => ScratchBlock | null) => {
    const cloneList = (list: ScratchBlock[], depth: number): ScratchBlock[] => {
      const idx = path[depth];
      if (depth === path.length - 1) {
        const updated = updater(list[idx]);
        if (updated === null) return list.filter((_, i) => i !== idx);
        return list.map((b, i) => (i === idx ? updated : b));
      }
      return list.map((b, i) =>
        i === idx
          ? {
              ...b,
              children: b.children ? cloneList(b.children, depth + 1) : b.children,
            }
          : b
      );
    };
    commitBlocks(cloneList(activeBlocks, 0));
  };

  const duplicateBlockAt = (path: number[]) => {
    const cloneRec = (b: ScratchBlock): ScratchBlock => ({
      ...b,
      id: mkBlkId(),
      children: b.children ? b.children.map(cloneRec) : undefined,
      elseChildren: b.elseChildren ? b.elseChildren.map(cloneRec) : undefined,
    });
    const insertCopy = (list: ScratchBlock[], depth: number): ScratchBlock[] => {
      const idx = path[depth];
      if (depth === path.length - 1) {
        const dup = cloneRec(list[idx]);
        return [...list.slice(0, idx + 1), dup, ...list.slice(idx + 1)];
      }
      return list.map((b, i) =>
        i === idx && b.children ? { ...b, children: insertCopy(b.children, depth + 1) } : b
      );
    };
    commitBlocks(insertCopy(activeBlocks, 0));
  };

  const moveBlockInList = (parentPath: number[], idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    const reorder = (list: ScratchBlock[]): ScratchBlock[] => {
      if (target < 0 || target >= list.length) return list;
      const copy = [...list];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    };
    if (parentPath.length === 0) {
      commitBlocks(reorder(activeBlocks));
      return;
    }
    updateBlockAt(parentPath, (parent) => ({
      ...parent,
      children: parent.children ? reorder(parent.children) : parent.children,
    }));
  };

  const handleLoadSampleBlocks = () => {
    const sample: ScratchBlock[] = [
      buildNewBlock('start', 'Start'),
      buildNewBlock('declare', 'int n, sum = 0'),
      buildNewBlock('input', 'Read n'),
      {
        ...buildNewBlock('for', 'int i = 1; i <= n; i++'),
        children: [buildNewBlock('set', 'sum = sum + i')],
      },
      buildNewBlock('output', 'Display sum'),
      buildNewBlock('end', 'Stop'),
    ];
    commitBlocks(sample);
    setNotice('Loaded sample Scratch blocks cleanly.');
  };

  const handleCopyAlgo = () => {
    const txt = activeText || blocksToAlgorithmText(activeBlocks);
    if (!txt) return;
    navigator.clipboard?.writeText(txt).catch(() => {});
    setCopiedAlgo(true);
    setTimeout(() => setCopiedAlgo(false), 1500);
  };

  const handleDownloadFlowchartSvg = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svgRef.current);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `flowchart-q${item.slNo}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadFlowchartPng = async () => {
    if (!svgWrapRef.current) return;
    try {
      const dataUrl = await toPng(svgWrapRef.current, {
        backgroundColor: '#020617',
        pixelRatio: 2,
      });
      const link = document.createElement('a');
      link.download = `flowchart-q${item.slNo}.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      setNotice('Unable to capture flowchart PNG in this browser.');
    }
  };

  // Compute SVG canvas dimensions cleanly
  const svgMetrics = useMemo(() => {
    if (activeFlowNodes.length === 0) return { width: 520, height: 320, minX: 0 };
    let minX = Infinity;
    let maxX = 0;
    let maxY = 0;
    for (const n of activeFlowNodes) {
      minX = Math.min(minX, n.x - n.width / 2 - 40);
      maxX = Math.max(maxX, n.x + n.width / 2 + 60);
      maxY = Math.max(maxY, n.y + n.height + 50);
    }
    return {
      minX: Math.min(0, minX),
      width: Math.max(520, maxX - Math.min(0, minX)),
      height: Math.max(320, maxY),
    };
  }, [activeFlowNodes]);

  const nodeLookup = useMemo(() => {
    const m = new Map<string, FlowchartNode>();
    activeFlowNodes.forEach((n) => m.set(n.id, n));
    return m;
  }, [activeFlowNodes]);

  const renderBlockCanvas = (list: ScratchBlock[], prefixPath: number[] = []) => (
    <div className="space-y-2">
      {list.map((blk, idx) => {
        const meta = BLOCK_META_MAP.get(blk.type) || BLOCK_META_MAP.get('process')!;
        const path = [...prefixPath, idx];
        const isContainer = CONTAINER_TYPES.has(blk.type);
        const isHighlighted = highlightedBlockId === blk.id;
        const isTargetPath =
          insertTargetPath &&
          insertTargetPath.length === path.length &&
          insertTargetPath.every((v, i) => v === path[i]);

        return (
          <div
            key={blk.id}
            onClick={(e) => {
              e.stopPropagation();
              setHighlightedBlockId(blk.id);
            }}
            className={`rounded-xl border p-2.5 transition bg-white dark:bg-slate-950/90 ${meta.cardBorder} ${
              isHighlighted ? 'ring-2 ring-blue-500/60 dark:ring-cyan-400/60' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${meta.badgeBg}`}>
                {meta.badge}
              </span>
              <div className="flex items-center gap-0.5 text-slate-400">
                <button
                  type="button"
                  onClick={() => moveBlockInList(prefixPath, idx, -1)}
                  disabled={idx === 0}
                  className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30"
                  title="Move up"
                >
                  <ArrowUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => moveBlockInList(prefixPath, idx, 1)}
                  disabled={idx === list.length - 1}
                  className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30"
                  title="Move down"
                >
                  <ArrowDown className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => duplicateBlockAt(path)}
                  className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
                  title="Duplicate block"
                >
                  <Copy className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => updateBlockAt(path, () => null)}
                  className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  title="Delete block"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>

            {blk.type === 'set' && blk.label.includes('=') ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={blk.label.split('=')[0].trim()}
                  onChange={(e) => {
                    const rhs = blk.label.slice(blk.label.indexOf('=') + 1).trim();
                    updateBlockAt(path, (old) => ({
                      ...old,
                      label: `${e.target.value} = ${rhs}`,
                    }));
                  }}
                  className="w-24 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                />
                <span className="font-mono text-xs text-slate-400">=</span>
                <input
                  type="text"
                  value={blk.label.slice(blk.label.indexOf('=') + 1).trim()}
                  onChange={(e) => {
                    const lhs = blk.label.split('=')[0].trim();
                    updateBlockAt(path, (old) => ({
                      ...old,
                      label: `${lhs} = ${e.target.value}`,
                    }));
                  }}
                  className="flex-1 min-w-0 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>
            ) : (
              <input
                type="text"
                value={blk.label}
                onChange={(e) => {
                  const val = e.target.value;
                  updateBlockAt(path, (old) => ({
                    ...old,
                    label: val,
                    ...(old.condition !== undefined ? { condition: val } : {}),
                  }));
                }}
                className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            )}

            {isContainer && (
              <div className="mt-2.5 pl-3 border-l-2 border-amber-400/60 dark:border-amber-600/60 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    {blk.type === 'function' ? 'METHOD BODY' : blk.type.startsWith('if') ? 'THEN BODY' : 'DO / LOOP BODY'}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setInsertTargetPath(isTargetPath ? null : path);
                    }}
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold transition ${
                      isTargetPath
                        ? 'border-blue-500 bg-blue-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-blue-500'
                    }`}
                  >
                    <Plus className="h-2.5 w-2.5" />
                    {isTargetPath ? 'Inserting Here...' : '+ Insert Here'}
                  </button>
                </div>
                {blk.children && blk.children.length > 0 ? (
                  renderBlockCanvas(blk.children, path)
                ) : (
                  <div className="rounded-md border border-dashed border-slate-200 dark:border-slate-800 py-2 text-center text-[11px] text-slate-400">
                    Empty body — click &ldquo;+ Insert Here&rdquo; then choose a block
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Top Tier Selector Card (Hidden during Exam Mode) */}
      {!disableAutoGenerate && (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
              Auto-Generate Algorithm &amp; Flowchart from Source Code
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Specify generation depth for{' '}
              <strong className="font-mono text-slate-800 dark:text-slate-200">
                {activeClass?.name}
                {item.language === 'java' ? '.java' : item.language === 'python' ? '.py' : '.bas'}
              </strong>
              . Low and Moderate run 100% offline using program flow and comments; High uses AI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {item.classes.length > 1 && (
              <div className="flex items-center gap-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => handleModeChange('single')}
                  className={`rounded-md px-2.5 py-1 font-semibold ${
                    item.algorithmMode === 'single'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Combined
                </button>
                <button
                  type="button"
                  onClick={() => handleModeChange('separate')}
                  className={`rounded-md px-2.5 py-1 font-semibold ${
                    item.algorithmMode === 'separate'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Separate
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleGenerate(selectedTier)}
              disabled={generatingTier !== null}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-55 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs"
            >
              <Sparkles className={`h-3.5 w-3.5 ${generatingTier ? 'animate-spin' : ''}`} />
              {generatingTier
                ? 'Generating...'
                : `Generate (${selectedTier === 'low' ? 'Low · Offline' : selectedTier === 'moderate' ? 'Moderate · Offline' : 'High · AI'})`}
            </button>
          </div>
        </div>

        <div className="grid gap-2.5 md:grid-cols-3">
          {(
            [
              {
                id: 'low' as const,
                title: 'Low',
                badge: 'No AI · Offline',
                desc: 'Superficial overview: main variable initializations, user inputs, and method calls.',
              },
              {
                id: 'moderate' as const,
                title: 'Moderate',
                badge: 'No AI · Offline',
                desc: 'Variable initializations, method calls from any method, nested loops, conditions, calculations, and comments.',
              },
              {
                id: 'high' as const,
                title: 'High',
                badge: 'AI · Confirm to Enable',
                desc: 'AI-assisted deep logical synthesis from source flow and comments with strict char & rate limits.',
              },
            ] as const
          ).map((tier) => {
            const active = selectedTier === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => setSelectedTier(tier.id)}
                className={`rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-blue-500 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/35'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {tier.title}
                  </span>
                  <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    {tier.badge}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-slate-600 dark:text-slate-400">
                  {tier.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>
      )}

      {/* Scratch Block Studio Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-bold text-slate-900 dark:text-slate-100">Scratch Block Studio</span>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-cyan-400">
            <Link2 className="h-3.5 w-3.5" />
            Linked: Blocks ⇄ Algorithm ⇄ Flowchart
          </span>
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            {activeBlocks.length} blocks · Target:{' '}
            <strong className="text-slate-800 dark:text-slate-200">
              {insertTargetPath ? 'Nested Body' : 'Main Canvas'}
            </strong>
          </span>
          {insertTargetPath && (
            <button
              type="button"
              onClick={() => setInsertTargetPath(null)}
              className="rounded bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:text-cyan-300"
            >
              Reset Target
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleLoadSampleBlocks}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
          >
            <Layers className="h-3 w-3" /> Load Sample Blocks
          </button>
          <button
            type="button"
            onClick={() => {
              commitBlocks([], '');
              setInsertTargetPath(null);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-rose-400"
          >
            <RotateCcw className="h-3 w-3" /> Clear
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 px-3 py-2 text-xs text-blue-800 dark:text-blue-200">
          {notice}
        </div>
      )}

      {/* 3-Column Studio */}
      <div className="grid gap-3 xl:grid-cols-12 items-start">
        {/* Column 1: Block Palette */}
        <div className="xl:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-slate-100">
            <span>Block Palette</span>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
              {filteredPalette.length}
            </span>
          </div>

          <div className="flex flex-wrap gap-1">
            {(
              [
                ['all', 'All Blocks'],
                ['events', 'Events & Fn'],
                ['loops', 'Loops & If'],
                ['vars', 'Variables & Arrays'],
                ['io', 'Input / Output'],
                ['notes', 'Notes'],
              ] as [PaletteCategory, string][]
            ).map(([cat, label]) => (
              <button
                key={cat}
                type="button"
                onClick={() => setPaletteCat(cat)}
                className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition ${
                  paletteCat === cat
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={paletteSearch}
              onChange={(e) => setPaletteSearch(e.target.value)}
              placeholder="Search blocks..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-2.5 py-1.5 text-[11px] text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
            {filteredPalette.map((def) => (
              <div
                key={def.type}
                className={`rounded-lg border p-2.5 bg-slate-50/50 dark:bg-slate-950/60 space-y-1 ${def.cardBorder}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[11px] font-bold ${def.titleColor}`}>{def.title}</span>
                  <button
                    type="button"
                    onClick={() => appendBlock(def.type)}
                    className="rounded-md bg-blue-600 hover:bg-blue-700 px-2 py-0.5 text-[10px] font-semibold text-white shrink-0"
                  >
                    + Add
                  </button>
                </div>
                <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                  {def.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Column 2: Visual Scratch Block Canvas */}
        <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex flex-col justify-between space-y-3">
          {activeBlocks.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-20 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
              No blocks on the canvas yet. Click <strong>Generate</strong> above, click{' '}
              <strong>Load Sample Blocks</strong>, or click <strong>+ Add</strong> from the Block
              Palette.
            </div>
          ) : (
            <div className="max-h-[540px] overflow-y-auto pr-1">
              {renderBlockCanvas(activeBlocks)}
            </div>
          )}

          <form
            onSubmit={handleQuickAdd}
            className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800"
          >
            <input
              type="text"
              value={quickCmd}
              onChange={(e) => setQuickCmd(e.target.value)}
              placeholder='Quick add: "set x = 0", "for i = 0; i < n; i++", "if x > b", "print sum"'
              className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono text-[11px] text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white shrink-0"
            >
              Insert
            </button>
          </form>
        </div>

        {/* Column 3: Live Tabbed Preview (Linked Split / Algorithm / Flowchart) */}
        <div className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2.5">
          {/* Sub-tabs & Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-0.5 text-[11px]">
              {(
                [
                  ['split', 'Linked Split'],
                  ['algorithm', 'Algorithm'],
                  ['flowchart', 'Flowchart'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPreviewTab(id)}
                  className={`rounded-md px-2.5 py-1 font-semibold transition ${
                    previewTab === id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyAlgo}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-[10px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
            >
              {copiedAlgo ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
              {copiedAlgo ? 'Copied' : 'Copy Algo'}
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
              className="rounded border border-slate-200 dark:border-slate-700 p-1 text-slate-600 dark:text-slate-300"
              title="Zoom Out"
            >
              <ZoomOut className="h-3 w-3" />
            </button>
            <span className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-slate-400 w-9 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.1).toFixed(2))))}
              className="rounded border border-slate-200 dark:border-slate-700 p-1 text-slate-600 dark:text-slate-300"
              title="Zoom In"
            >
              <ZoomIn className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={handleDownloadFlowchartSvg}
              disabled={activeFlowNodes.length === 0}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-[10px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 disabled:opacity-40"
            >
              SVG
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadFlowchartPng()}
              disabled={activeFlowNodes.length === 0}
              className="inline-flex items-center gap-1 rounded-md bg-blue-600 hover:bg-blue-700 px-2 py-1 text-[10px] font-semibold text-white disabled:opacity-40"
            >
              <Download className="h-3 w-3" /> PNG
            </button>
          </div>

          {/* Live Algorithm View */}
          {(previewTab === 'split' || previewTab === 'algorithm') && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  Live Algorithm ({algoStepsList.length} steps)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (editAlgoRaw) {
                      handleSyncTextToBlocks();
                    } else {
                      setEditAlgoRaw(true);
                    }
                  }}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                >
                  <RefreshCw className="h-2.5 w-2.5" />
                  {editAlgoRaw ? 'Sync to Blocks & Done' : 'Edit Text'}
                </button>
              </div>

              {editAlgoRaw ? (
                <textarea
                  rows={previewTab === 'algorithm' ? 16 : 8}
                  value={activeText}
                  onChange={(e) => handleAlgorithmTextEdit(e.target.value)}
                  placeholder={'Step 1: Start.\nStep 2: Input N.\nStep 3: Stop.'}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 font-mono text-[11px] leading-relaxed text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              ) : (
                <div
                  className={`overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5 font-mono text-[11px] leading-relaxed text-slate-800 dark:text-slate-200 space-y-1 ${
                    previewTab === 'algorithm' ? 'max-h-[460px]' : 'max-h-[210px]'
                  }`}
                >
                  {algoStepsList.length === 0 ? (
                    <div className="py-6 text-center text-slate-400">
                      Generate or insert blocks to preview algorithm steps.
                    </div>
                  ) : (
                    algoStepsList.map((ln, idx) => (
                      <div
                        key={idx}
                        onClick={() => {
                          const targetBlk = activeBlocks[Math.min(idx, activeBlocks.length - 1)];
                          if (targetBlk) setHighlightedBlockId(targetBlk.id);
                        }}
                        className="cursor-pointer rounded px-1.5 py-0.5 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                      >
                        {ln}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {/* Live Flowchart SVG */}
          {(previewTab === 'split' || previewTab === 'flowchart') && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                  <GitBranch className="h-3 w-3 text-blue-600 dark:text-cyan-400" />
                  Live Linked Flowchart
                </span>
                <span className="text-slate-400">{activeFlowNodes.length} nodes</span>
              </div>

              <div
                className={`overflow-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-950 p-3 ${
                  previewTab === 'flowchart' ? 'min-h-[440px] max-h-[560px]' : 'min-h-[220px] max-h-[300px]'
                }`}
              >
                {activeFlowNodes.length === 0 ? (
                  <div className="flex h-44 items-center justify-center text-xs text-slate-400">
                    Add blocks or click Generate to render flowchart.
                  </div>
                ) : (
                  <div
                    ref={svgWrapRef}
                    className="inline-block rounded bg-slate-950 p-2"
                    style={{ transform: `scale(${zoom})`, transformOrigin: 'top left' }}
                  >
                    <svg
                      ref={svgRef}
                      width={svgMetrics.width}
                      height={svgMetrics.height}
                      viewBox={`${svgMetrics.minX} 0 ${svgMetrics.width} ${svgMetrics.height}`}
                      className="block"
                    >
                      <defs>
                        <marker
                          id="pdm-fc-arrow"
                          viewBox="0 0 10 10"
                          refX="9"
                          refY="5"
                          markerWidth="7"
                          markerHeight="7"
                          orient="auto-start-reverse"
                        >
                          <path d="M 0 0 L 10 5 L 0 10 z" fill="#94a3b8" />
                        </marker>
                      </defs>

                      {activeFlowNodes.map((from) =>
                        from.nextIds.map((edge, eIdx) => {
                          const to = nodeLookup.get(edge.to);
                          if (!to) return null;
                          const x1 = from.x;
                          const y1 = from.y + from.height;
                          const x2 = to.x;
                          const y2 = to.y;
                          const isBackLoop = y2 <= from.y;
                          const d = isBackLoop
                            ? `M ${from.x + from.width / 2} ${from.y + from.height / 2} L ${Math.max(from.x, to.x) + 145} ${from.y + from.height / 2} L ${Math.max(from.x, to.x) + 145} ${to.y + to.height / 2} L ${to.x + to.width / 2} ${to.y + to.height / 2}`
                            : x1 === x2
                              ? `M ${x1} ${y1} L ${x2} ${y2}`
                              : `M ${x1} ${y1} C ${x1} ${(y1 + y2) / 2}, ${x2} ${(y1 + y2) / 2}, ${x2} ${y2}`;
                          const labelX = isBackLoop ? Math.max(from.x, to.x) + 125 : (x1 + x2) / 2 + 6;
                          const labelY = isBackLoop ? (from.y + to.y) / 2 : (y1 + y2) / 2;
                          return (
                            <g key={`${from.id}->${to.id}-${eIdx}`}>
                              <path
                                d={d}
                                fill="none"
                                stroke="#64748b"
                                strokeWidth="1.75"
                                markerEnd="url(#pdm-fc-arrow)"
                              />
                              {edge.edgeLabel && (
                                <text
                                  x={labelX}
                                  y={labelY}
                                  fontSize="10"
                                  fontWeight="700"
                                  fill="#38bdf8"
                                  fontFamily="monospace"
                                >
                                  {edge.edgeLabel}
                                </text>
                              )}
                            </g>
                          );
                        })
                      )}

                      {activeFlowNodes.map((n) => {
                        const cx = n.x;
                        const cy = n.y + n.height / 2;
                        const left = n.x - n.width / 2;
                        const top = n.y;
                        const activeNode = highlightedBlockId === n.blockId;
                        return (
                          <g
                            key={n.id}
                            onClick={() => setHighlightedBlockId(n.blockId)}
                            className="cursor-pointer"
                          >
                            {n.shape === 'oval' && (
                              <rect
                                x={left}
                                y={top}
                                width={n.width}
                                height={n.height}
                                rx={n.height / 2}
                                fill="#0f172a"
                                stroke={activeNode ? '#38bdf8' : '#10b981'}
                                strokeWidth={activeNode ? '2.5' : '1.8'}
                              />
                            )}
                            {n.shape === 'parallelogram' && (
                              <polygon
                                points={`${left + 18},${top} ${left + n.width},${top} ${left + n.width - 18},${top + n.height} ${left},${top + n.height}`}
                                fill="#0f172a"
                                stroke={activeNode ? '#38bdf8' : '#38bdf8'}
                                strokeWidth={activeNode ? '2.5' : '1.8'}
                              />
                            )}
                            {n.shape === 'diamond' && (
                              <polygon
                                points={`${cx},${top} ${left + n.width},${cy} ${cx},${top + n.height} ${left},${cy}`}
                                fill="#0f172a"
                                stroke={activeNode ? '#38bdf8' : '#f59e0b'}
                                strokeWidth={activeNode ? '2.5' : '1.8'}
                              />
                            )}
                            {n.shape === 'subroutine' && (
                              <g>
                                <rect
                                  x={left}
                                  y={top}
                                  width={n.width}
                                  height={n.height}
                                  rx={4}
                                  fill="#0f172a"
                                  stroke={activeNode ? '#38bdf8' : '#6366f1'}
                                  strokeWidth={activeNode ? '2.5' : '1.8'}
                                />
                                <line x1={left + 12} y1={top} x2={left + 12} y2={top + n.height} stroke="#6366f1" strokeWidth="1.5" />
                                <line x1={left + n.width - 12} y1={top} x2={left + n.width - 12} y2={top + n.height} stroke="#6366f1" strokeWidth="1.5" />
                              </g>
                            )}
                            {n.shape === 'rect' && (
                              <rect
                                x={left}
                                y={top}
                                width={n.width}
                                height={n.height}
                                rx={6}
                                fill="#0f172a"
                                stroke={activeNode ? '#38bdf8' : '#64748b'}
                                strokeWidth={activeNode ? '2.5' : '1.8'}
                              />
                            )}
                            <text
                              x={cx}
                              y={cy + 4}
                              textAnchor="middle"
                              fontSize="11"
                              fontWeight="600"
                              fill="#f1f5f9"
                              fontFamily="system-ui, sans-serif"
                            >
                              {n.label.length > 26 ? `${n.label.slice(0, 24)}..` : n.label}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
