import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  FilePlus2,
  Layers,
  Lock,
  Search,
  Shapes,
  SlidersHorizontal,
  Trash2,
  Unlock,
} from 'lucide-react';
import type {
  BoardDocument,
  BoardElement,
  ConnectorElement,
  CurvePathElement,
  DiagramCategory,
  Graph3DColorMap,
  GraphElement,
  GraphType,
  ImageElement,
  PageData,
  ShapeElement,
  SideDrawerTab,
  TableCellStyleScope,
  TableElement,
  TextElement,
} from '../types/board';
import { DIAGRAM_CATEGORIES, DIAGRAM_LIBRARY, type DiagramPreset } from '../data/diagramLibrary';
import {
  getSetupComputedSummary,
  getSetupParam,
  getSetupParamDefs,
} from '../data/setupParams';
import { CURVE_PATH_PRESETS, GRAPH_PRESETS, TABLE_PRESETS } from '../data/tableGraphPresets';
import { colIndexToLetters, evaluateTableCellDisplay } from '../utils/tableFormulaEngine';
import { adjustElementForConnectorLength } from '../utils/mechanicsPhysics';
import { DiagramSvgRenderer } from './DiagramSvgRenderer';
import { PaperTemplateThumbnail } from './RibbonThumbnails';

interface RotaryDialProps {
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
}

const InfiniteRotaryDial: React.FC<RotaryDialProps> = ({
  label,
  value,
  unit,
  min,
  max,
  step,
  onChange,
}) => {
  const dragRef = useRef<{ startAngle: number; startVal: number } | null>(null);
  const ratio = Math.max(0, Math.min(1, (value - min) / Math.max(1e-5, max - min)));
  const deg = -135 + ratio * 270;

  return (
    <div className="flex items-center justify-between gap-2 py-1">
      <div className="text-[11px] font-medium text-slate-700">
        {label}
        <span className="ml-1.5 asan-font-mono font-bold text-blue-700">
          {Number.isInteger(step) ? value : value.toFixed(2)}
          {unit}
        </span>
      </div>
      <div
        onPointerDown={(e) => {
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const startAngle = Math.atan2(e.clientY - cy, e.clientX - cx);
          dragRef.current = { startAngle, startVal: value };
          const onMove = (ev: PointerEvent) => {
            if (!dragRef.current) return;
            const ang = Math.atan2(ev.clientY - cy, ev.clientX - cx);
            let d = ang - dragRef.current.startAngle;
            if (d > Math.PI) d -= Math.PI * 2;
            if (d < -Math.PI) d += Math.PI * 2;
            const span = max - min;
            const raw = dragRef.current.startVal + (d / (Math.PI * 1.5)) * span;
            const stepped = Math.round(raw / step) * step;
            onChange(Math.max(min, Math.min(max, Number(stepped.toFixed(4)))));
          };
          const onUp = () => {
            dragRef.current = null;
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        }}
        title="Rotate dial clockwise/counter-clockwise"
        className="w-10 h-10 rounded-full border-2 border-slate-300 bg-slate-50 shadow-inner relative cursor-grab shrink-0"
      >
        <div
          style={{ transform: `rotate(${deg}deg)` }}
          className="absolute inset-0 flex items-start justify-center pt-1"
        >
          <div className="w-1.5 h-2.5 rounded-full bg-blue-600" />
        </div>
      </div>
    </div>
  );
};

interface Props {
  expanded: boolean;
  onToggleExpand: () => void;
  activeTab: SideDrawerTab;
  onChangeTab: (t: SideDrawerTab) => void;
  board: BoardDocument;
  activePage: PageData;
  activePageId: string;
  selectedIds: string[];
  selectedTableCell: { row: number; col: number } | null;
  cropModeId: string | null;
  onToggleCropMode: (elId: string | null) => void;
  onSelectPage: (pageId: string) => void;
  onAddPage: () => void;
  onAddInterleafPair: () => void;
  onDuplicatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
  onInsertDiagram: (preset: DiagramPreset) => void;
  onInsertTable: (presetId: string) => void;
  onInsertGraph: (presetId: string) => void;
  onInsertCurvePath: (presetId: string) => void;
  onSelectElement: (id: string) => void;
  onUpdateElement: (el: BoardElement, batchKey?: string) => void;
  onDuplicateElement: (id: string) => void;
  onDeleteElements: (ids: string[]) => void;
  onReorderElements: (orderedIds: string[]) => void;
  onPlotTableOnGraph: (table: TableElement) => void;
}

export const InspectorAndLibrary: React.FC<Props> = ({
  expanded,
  onToggleExpand,
  activeTab,
  onChangeTab,
  board,
  activePage,
  activePageId,
  selectedIds,
  selectedTableCell,
  cropModeId,
  onToggleCropMode,
  onSelectPage,
  onAddPage,
  onAddInterleafPair,
  onDuplicatePage,
  onDeletePage,
  onInsertDiagram,
  onInsertTable,
  onInsertGraph,
  onInsertCurvePath,
  onSelectElement,
  onUpdateElement,
  onDuplicateElement,
  onDeleteElements,
  onReorderElements,
  onPlotTableOnGraph,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<DiagramCategory>('all');
  const [tableScope, setTableScope] = useState<TableCellStyleScope>('cell');

  const selectedEl = useMemo(
    () =>
      selectedIds.length === 1
        ? activePage.elements.find((e) => e.id === selectedIds[0]) || null
        : null,
    [activePage.elements, selectedIds]
  );

  const curvePaths = useMemo(
    () => activePage.elements.filter((e): e is CurvePathElement => e.type === 'curve-path'),
    [activePage.elements]
  );

  const filteredDiagrams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return DIAGRAM_LIBRARY.filter((d) => {
      if (category !== 'all' && d.category !== category) return false;
      if (!q) return true;
      return d.title.toLowerCase().includes(q) || d.examScope.toLowerCase().includes(q);
    });
  }, [category, search]);

  if (!expanded) {
    return (
      <div className="w-[62px] shrink-0 bg-white border-l border-slate-200 z-20 flex flex-col items-center py-2.5 gap-2">
        <button
          type="button"
          onClick={onToggleExpand}
          title="Expand Studio Drawer"
          className="w-9 h-9 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-700"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        {(
          [
            { id: 'library', icon: <Shapes className="w-4 h-4" />, label: 'Diagrams Library' },
            { id: 'inspector', icon: <SlidersHorizontal className="w-4 h-4" />, label: 'Inspector' },
            { id: 'selection', icon: <Layers className="w-4 h-4" />, label: 'Layers' },
            { id: 'pages', icon: <FilePlus2 className="w-4 h-4" />, label: 'Pages' },
          ] as { id: SideDrawerTab; icon: React.ReactNode; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              onChangeTab(t.id);
              onToggleExpand();
            }}
            title={t.label}
            className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
              activeTab === t.id ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.icon}
          </button>
        ))}

        <div className="w-8 h-px bg-slate-200 my-1" />
        <div className="flex-1 overflow-y-auto flex flex-col items-center gap-1.5 px-1">
          {board.pages.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPage(p.id)}
              title={`Page ${idx + 1}: ${p.title}`}
              className={`p-0.5 rounded border ${
                p.id === activePageId ? 'border-blue-600 ring-2 ring-blue-100' : 'border-slate-200'
              }`}
            >
              <PaperTemplateThumbnail template={p.template} />
            </button>
          ))}
          <button
            type="button"
            onClick={onAddPage}
            title="New Page"
            className="w-10 h-7 rounded border border-dashed border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-100"
          >
            +
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-80 shrink-0 bg-white border-l border-slate-200 z-20 flex flex-col min-h-0">
      <div className="h-10 shrink-0 px-2.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
        <div className="flex items-center gap-1">
          {(
            [
              { id: 'library', label: 'Library' },
              { id: 'inspector', label: 'Inspector' },
              { id: 'selection', label: 'Layers' },
              { id: 'pages', label: 'Pages' },
            ] as { id: SideDrawerTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeTab(t.id)}
              className={`px-2 py-1 rounded text-[11px] font-semibold ${
                activeTab === t.id ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onToggleExpand}
          title="Collapse Drawer"
          className="p-1 rounded hover:bg-slate-200 text-slate-600"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
        {activeTab === 'library' && (
          <>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search diagrams, optics, FBDs..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {DIAGRAM_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                    category === c.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {filteredDiagrams.map((preset) => {
                const previewEl: ShapeElement = {
                  id: `prev-${preset.id}`,
                  type: 'shape',
                  shapeId: preset.id,
                  category: preset.category,
                  title: preset.title,
                  x: 0,
                  y: 0,
                  width: 120,
                  height: 90,
                  rotation: 0,
                  opacity: 1,
                  locked: false,
                  styleMode: 'solid',
                  strokeColor: preset.defaultStroke,
                  fillColor: preset.defaultFill,
                  strokeWidth: 2,
                  lineStyle: 'solid',
                  showLabels: false,
                  showDimensions: false,
                  labels: [],
                  dimensions: [],
                };
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onInsertDiagram(preset)}
                    className="p-2 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50/40 text-left flex flex-col gap-1"
                  >
                    <div className="w-full h-14 flex items-center justify-center overflow-hidden bg-slate-50 rounded">
                      <DiagramSvgRenderer element={previewEl} />
                    </div>
                    <div className="font-semibold text-[11px] text-slate-800 truncate w-full">
                      {preset.title}
                    </div>
                    <div className="text-[9px] text-slate-500 truncate w-full">{preset.examScope}</div>
                  </button>
                );
              })}
            </div>

            <div className="border-t border-slate-200 pt-2 space-y-1.5">
              <div className="font-bold text-[11px] text-slate-700">Quick Motion Paths</div>
              <div className="grid grid-cols-2 gap-1.5">
                {CURVE_PATH_PRESETS.map((cp) => (
                  <button
                    key={cp.id}
                    type="button"
                    onClick={() => onInsertCurvePath(cp.id)}
                    className="px-2 py-1.5 rounded border border-slate-200 hover:bg-blue-50 text-[10px] font-medium text-left truncate"
                  >
                    {cp.label}
                  </button>
                ))}
              </div>
              <div className="font-bold text-[11px] text-slate-700 pt-1">Quick Tables & Graphs</div>
              <div className="grid grid-cols-2 gap-1.5">
                {TABLE_PRESETS.slice(0, 2).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onInsertTable(t.id)}
                    className="px-2 py-1.5 rounded border border-slate-200 hover:bg-blue-50 text-[10px] font-medium text-left truncate"
                  >
                    + {t.label}
                  </button>
                ))}
                {GRAPH_PRESETS.slice(0, 4).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onInsertGraph(g.id)}
                    className="px-2 py-1.5 rounded border border-slate-200 hover:bg-blue-50 text-[10px] font-medium text-left truncate"
                  >
                    + {g.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {activeTab === 'inspector' && (
          <>
            {!selectedEl ? (
              <div className="p-4 rounded-xl border border-dashed border-slate-300 text-center text-slate-500">
                Select any element on the sheet to inspect and customize parameters.
              </div>
            ) : (
              <div className="space-y-3">
                {/* Common Element Controls */}
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800 uppercase text-[10px]">
                      {selectedEl.type} Inspector
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onDuplicateElement(selectedEl.id)}
                        title="Duplicate"
                        className="p-1 rounded hover:bg-slate-200"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateElement({ ...selectedEl, locked: !selectedEl.locked })
                        }
                        title={selectedEl.locked ? 'Unlock' : 'Lock'}
                        className="p-1 rounded hover:bg-slate-200"
                      >
                        {selectedEl.locked ? <Lock className="w-3.5 h-3.5 text-amber-600" /> : <Unlock className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteElements([selectedEl.id])}
                        title="Delete"
                        className="p-1 rounded hover:bg-red-100 text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="text-[10px] text-slate-600">
                      Width (px)
                      <input
                        type="number"
                        value={Math.round(selectedEl.width)}
                        onChange={(e) =>
                          onUpdateElement({ ...selectedEl, width: Math.max(20, Number(e.target.value) || 20) }, 'dims')
                        }
                        className="w-full border border-slate-300 rounded px-1.5 py-1 bg-white asan-font-mono"
                      />
                    </label>
                    <label className="text-[10px] text-slate-600">
                      Height (px)
                      <input
                        type="number"
                        value={Math.round(selectedEl.height)}
                        onChange={(e) =>
                          onUpdateElement({ ...selectedEl, height: Math.max(20, Number(e.target.value) || 20) }, 'dims')
                        }
                        className="w-full border border-slate-300 rounded px-1.5 py-1 bg-white asan-font-mono"
                      />
                    </label>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px]">
                      <span>Object Opacity</span>
                      <span className="asan-font-mono font-semibold">{Math.round((selectedEl.opacity ?? 1) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={selectedEl.opacity ?? 1}
                      onChange={(e) =>
                        onUpdateElement({ ...selectedEl, opacity: Number(e.target.value) }, 'opacity')
                      }
                      className="w-full"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedEl.lockAspectRatio)}
                        onChange={(e) =>
                          onUpdateElement({ ...selectedEl, lockAspectRatio: e.target.checked })
                        }
                      />
                      Lock Aspect
                    </label>
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedEl.aboveInk)}
                        onChange={(e) =>
                          onUpdateElement({ ...selectedEl, aboveInk: e.target.checked })
                        }
                      />
                      Above Ink
                    </label>
                  </div>
                </div>

                {/* SHAPE INSPECTOR */}
                {selectedEl.type === 'shape' && (() => {
                  const sh = selectedEl as ShapeElement;
                  const defs = getSetupParamDefs(sh.shapeId);
                  const summary = getSetupComputedSummary(sh.shapeId, sh.params);
                  return (
                    <div className="space-y-3">
                      <div className="flex items-center gap-1">
                        {(['solid', 'hollow', 'margin'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => onUpdateElement({ ...sh, styleMode: m })}
                            className={`flex-1 py-1 rounded text-[11px] font-semibold capitalize border ${
                              sh.styleMode === m ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200'
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex items-center justify-between border border-slate-200 rounded px-2 py-1">
                          <span>Stroke</span>
                          <input
                            type="color"
                            value={sh.strokeColor}
                            onChange={(e) => onUpdateElement({ ...sh, strokeColor: e.target.value }, 'color')}
                          />
                        </label>
                        <label className="flex items-center justify-between border border-slate-200 rounded px-2 py-1">
                          <span>Fill</span>
                          <input
                            type="color"
                            value={sh.fillColor}
                            onChange={(e) => onUpdateElement({ ...sh, fillColor: e.target.value }, 'color')}
                          />
                        </label>
                      </div>

                      {defs.length > 0 && (
                        <div className="p-2.5 rounded-xl border border-slate-200 space-y-2">
                          <div className="font-bold text-[11px] text-slate-700">Interactive Setup Parameters</div>
                          {defs.map((d) => {
                            const curVal = getSetupParam(sh.shapeId, sh.params, d.key);
                            const updateParam = (v: number) =>
                              onUpdateElement(
                                { ...sh, params: { ...(sh.params || {}), [d.key]: v } },
                                `param-${d.key}`
                              );

                            if (d.control === 'dial') {
                              return (
                                <InfiniteRotaryDial
                                  key={d.key}
                                  label={d.label}
                                  value={curVal}
                                  unit={d.unit}
                                  min={d.min}
                                  max={d.max}
                                  step={d.step}
                                  onChange={updateParam}
                                />
                              );
                            }
                            if (d.control === 'toggle') {
                              return (
                                <label key={d.key} className="flex items-center justify-between">
                                  <span>{d.label}</span>
                                  <input
                                    type="checkbox"
                                    checked={curVal === 1}
                                    onChange={(e) => updateParam(e.target.checked ? 1 : 0)}
                                  />
                                </label>
                              );
                            }
                            if (d.control === 'choice' && d.choices) {
                              return (
                                <div key={d.key} className="space-y-1">
                                  <div className="text-[11px] font-medium">{d.label}</div>
                                  <div className="flex flex-wrap gap-1">
                                    {d.choices.map((ch) => (
                                      <button
                                        key={ch.value}
                                        type="button"
                                        onClick={() => updateParam(ch.value)}
                                        className={`px-2 py-1 rounded text-[10px] font-semibold border ${
                                          curVal === ch.value
                                            ? 'border-blue-600 bg-blue-50 text-blue-700'
                                            : 'border-slate-200'
                                        }`}
                                      >
                                        {ch.label}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              );
                            }
                            return (
                              <div key={d.key}>
                                <div className="flex justify-between text-[11px]">
                                  <span>{d.label}</span>
                                  <span className="asan-font-mono font-semibold">
                                    {curVal} {d.unit}
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={d.min}
                                  max={d.max}
                                  step={d.step}
                                  value={curVal}
                                  onChange={(e) => updateParam(Number(e.target.value))}
                                  className="w-full"
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {summary && (
                        <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 space-y-1">
                          <div className="text-[10px] font-bold text-blue-800 asan-font-mono">
                            {summary.formula}
                          </div>
                          {summary.lines.map((ln, idx) => (
                            <div key={idx} className="flex justify-between text-[11px]">
                              <span className="text-slate-600">{ln.label}</span>
                              <span
                                className={`asan-font-mono font-bold ${
                                  ln.highlight ? 'text-blue-700' : 'text-slate-800'
                                }`}
                              >
                                {ln.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {curvePaths.length > 0 && (
                        <div className="p-2.5 rounded-xl border border-slate-200 space-y-2">
                          <div className="font-bold text-[11px]">Motion Path Link</div>
                          <select
                            value={sh.motionLink?.pathId || ''}
                            onChange={(e) => {
                              const pid = e.target.value;
                              onUpdateElement({
                                ...sh,
                                motionLink: pid
                                  ? {
                                      pathId: pid,
                                      progress: sh.motionLink?.progress ?? 0,
                                      alignTangent: sh.motionLink?.alignTangent ?? true,
                                    }
                                  : undefined,
                              });
                            }}
                            className="w-full border border-slate-300 rounded px-2 py-1"
                          >
                            <option value="">None (Free Position)</option>
                            {curvePaths.map((cp) => (
                              <option key={cp.id} value={cp.id}>
                                {cp.title}
                              </option>
                            ))}
                          </select>
                          {sh.motionLink && (
                            <>
                              <div>
                                <div className="flex justify-between text-[11px]">
                                  <span>Path Progress t</span>
                                  <span className="asan-font-mono font-semibold">
                                    {Math.round((sh.motionLink.progress ?? 0) * 100)}%
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={0}
                                  max={1}
                                  step={0.01}
                                  value={sh.motionLink.progress ?? 0}
                                  onChange={(e) =>
                                    onUpdateElement(
                                      {
                                        ...sh,
                                        motionLink: {
                                          ...sh.motionLink!,
                                          progress: Number(e.target.value),
                                        },
                                      },
                                      'motion-t'
                                    )
                                  }
                                  className="w-full"
                                />
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* TABLE INSPECTOR */}
                {selectedEl.type === 'table' && (() => {
                  const tbl = selectedEl as TableElement;
                  const cell = selectedTableCell || { row: 0, col: 0 };
                  const rawCellVal = tbl.rows[cell.row]?.[cell.col] ?? '';
                  const cellKey = `${cell.row},${cell.col}`;
                  const evalPreview = evaluateTableCellDisplay(
                    tbl.rows,
                    cell.row,
                    cell.col,
                    tbl.enableFormulas !== false
                  );

                  const applyCellStyle = (patch: Partial<{ bgColor: string; bgOpacity: number; textColor: string; bold: boolean }>) => {
                    const nextStyles = { ...(tbl.cellStyles || {}) };
                    const rCount = tbl.rows.length;
                    const cCount = tbl.rows[0]?.length || 1;
                    if (tableScope === 'cell') {
                      nextStyles[cellKey] = { ...(nextStyles[cellKey] || {}), ...patch };
                    } else if (tableScope === 'row') {
                      for (let cc = 0; cc < cCount; cc++) {
                        const k = `${cell.row},${cc}`;
                        nextStyles[k] = { ...(nextStyles[k] || {}), ...patch };
                      }
                    } else {
                      for (let rr = 0; rr < rCount; rr++) {
                        const k = `${rr},${cell.col}`;
                        nextStyles[k] = { ...(nextStyles[k] || {}), ...patch };
                      }
                    }
                    onUpdateElement({ ...tbl, cellStyles: nextStyles }, 'table-style');
                  };

                  return (
                    <div className="space-y-2.5">
                      <label className="flex items-center justify-between font-medium">
                        <span>Excel Formulas (=SUM, =AVG...)</span>
                        <input
                          type="checkbox"
                          checked={tbl.enableFormulas !== false}
                          onChange={(e) => onUpdateElement({ ...tbl, enableFormulas: e.target.checked })}
                        />
                      </label>

                      <div className="p-2 rounded-lg border border-slate-200 bg-slate-50 space-y-1.5">
                        <div className="flex justify-between text-[11px]">
                          <span className="font-bold">
                            Cell {colIndexToLetters(cell.col)}
                            {cell.row + 1}
                          </span>
                          <span className="asan-font-mono text-blue-700">{evalPreview}</span>
                        </div>
                        <input
                          value={rawCellVal}
                          onChange={(e) => {
                            const rows = tbl.rows.map((r, ri) =>
                              ri === cell.row ? r.map((v, ci) => (ci === cell.col ? e.target.value : v)) : r
                            );
                            onUpdateElement({ ...tbl, rows }, 'table-fx');
                          }}
                          placeholder="fx value or =SUM(A2:A5)"
                          className="w-full border border-slate-300 rounded px-2 py-1 asan-font-mono bg-white"
                        />
                        <div className="flex gap-1">
                          {(['=SUM(', '=AVG(', '=MIN(', '=MAX('] as const).map((fn) => (
                            <button
                              key={fn}
                              type="button"
                              onClick={() => {
                                const rows = tbl.rows.map((r, ri) =>
                                  ri === cell.row ? r.map((v, ci) => (ci === cell.col ? `${fn}B2:B5)` : v)) : r
                                );
                                onUpdateElement({ ...tbl, rows });
                              }}
                              className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] asan-font-mono hover:bg-blue-50"
                            >
                              {fn}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <span className="text-[11px]">Scope:</span>
                        {(['cell', 'row', 'col'] as TableCellStyleScope[]).map((sc) => (
                          <button
                            key={sc}
                            type="button"
                            onClick={() => setTableScope(sc)}
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                              tableScope === sc ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {sc}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex items-center justify-between border border-slate-200 rounded px-2 py-1">
                          <span>Cell BG</span>
                          <input
                            type="color"
                            value={tbl.cellStyles?.[cellKey]?.bgColor || '#DBEAFE'}
                            onChange={(e) => applyCellStyle({ bgColor: e.target.value })}
                          />
                        </label>
                        <div>
                          <div className="flex justify-between text-[10px]">
                            <span>BG Opacity</span>
                            <span>{Math.round((tbl.cellStyles?.[cellKey]?.bgOpacity ?? 1) * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={tbl.cellStyles?.[cellKey]?.bgOpacity ?? 1}
                            onChange={(e) => applyCellStyle({ bgOpacity: Number(e.target.value) })}
                            className="w-full"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateElement({
                              ...tbl,
                              rows: [...tbl.rows, Array(tbl.rows[0]?.length || 3).fill('')],
                            })
                          }
                          className="py-1 rounded border border-slate-200 hover:bg-slate-100 font-medium"
                        >
                          + Row
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateElement({
                              ...tbl,
                              rows: tbl.rows.map((r) => [...r, '']),
                            })
                          }
                          className="py-1 rounded border border-slate-200 hover:bg-slate-100 font-medium"
                        >
                          + Column
                        </button>
                      </div>

                      <select
                        value={tbl.showSummaryRow}
                        onChange={(e) =>
                          onUpdateElement({
                            ...tbl,
                            showSummaryRow: e.target.value as TableElement['showSummaryRow'],
                          })
                        }
                        className="w-full border border-slate-300 rounded px-2 py-1"
                      >
                        <option value="none">No Summary Row</option>
                        <option value="mean">Show Mean Row (x̄)</option>
                        <option value="sum">Show Sum Row (Σ)</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => onPlotTableOnGraph(tbl)}
                        className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                      >
                        Plot Table Data on Graph
                      </button>
                    </div>
                  );
                })()}

                {/* GRAPH INSPECTOR */}
                {selectedEl.type === 'graph' && (() => {
                  const g = selectedEl as GraphElement;
                  const is3D =
                    g.graphType === 'surface3d' ||
                    g.graphType === 'parametric3d' ||
                    g.graphType === 'scatter3d';
                  return (
                    <div className="space-y-2.5">
                      <select
                        value={g.graphType}
                        onChange={(e) =>
                          onUpdateElement({ ...g, graphType: e.target.value as GraphType })
                        }
                        className="w-full border border-slate-300 rounded px-2 py-1 font-medium"
                      >
                        <option value="cartesian">2D Cartesian y = f(x)</option>
                        <option value="scatter">2D Scatter + Regression</option>
                        <option value="bar">2D Bar Chart</option>
                        <option value="implicit">2D Implicit F(x, y) = 0</option>
                        <option value="surface3d">3D Surface z = f(x, y)</option>
                        <option value="parametric3d">3D Parametric r(t)</option>
                        <option value="scatter3d">3D Scatter & Vectors</option>
                      </select>

                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="text-[10px]">
                          xMin
                          <input
                            type="number"
                            value={g.xMin}
                            onChange={(e) => onUpdateElement({ ...g, xMin: Number(e.target.value) || 0 }, 'g-bounds')}
                            className="w-full border border-slate-300 rounded px-1.5 py-1 asan-font-mono"
                          />
                        </label>
                        <label className="text-[10px]">
                          xMax
                          <input
                            type="number"
                            value={g.xMax}
                            onChange={(e) => onUpdateElement({ ...g, xMax: Number(e.target.value) || 1 }, 'g-bounds')}
                            className="w-full border border-slate-300 rounded px-1.5 py-1 asan-font-mono"
                          />
                        </label>
                        <label className="text-[10px]">
                          yMin
                          <input
                            type="number"
                            value={g.yMin}
                            onChange={(e) => onUpdateElement({ ...g, yMin: Number(e.target.value) || 0 }, 'g-bounds')}
                            className="w-full border border-slate-300 rounded px-1.5 py-1 asan-font-mono"
                          />
                        </label>
                        <label className="text-[10px]">
                          yMax
                          <input
                            type="number"
                            value={g.yMax}
                            onChange={(e) => onUpdateElement({ ...g, yMax: Number(e.target.value) || 1 }, 'g-bounds')}
                            className="w-full border border-slate-300 rounded px-1.5 py-1 asan-font-mono"
                          />
                        </label>
                      </div>

                      {!is3D && (g.graphType === 'cartesian' || g.graphType === 'implicit') && (
                        <div className="space-y-1.5">
                          <div className="font-semibold text-[11px]">Equations</div>
                          {g.equations.map((eq, idx) => (
                            <div key={eq.id} className="flex items-center gap-1">
                              <input
                                value={eq.expr}
                                onChange={(e) => {
                                  const nextEqs = g.equations.map((item, i) =>
                                    i === idx ? { ...item, expr: e.target.value } : item
                                  );
                                  onUpdateElement({ ...g, equations: nextEqs }, `eq-${eq.id}`);
                                }}
                                className="flex-1 border border-slate-300 rounded px-1.5 py-1 asan-font-mono text-[11px]"
                              />
                              <input
                                type="color"
                                value={eq.color}
                                onChange={(e) => {
                                  const nextEqs = g.equations.map((item, i) =>
                                    i === idx ? { ...item, color: e.target.value } : item
                                  );
                                  onUpdateElement({ ...g, equations: nextEqs });
                                }}
                                className="w-6 h-6"
                              />
                            </div>
                          ))}
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateElement({
                                ...g,
                                equations: [
                                  ...g.equations,
                                  {
                                    id: `eq-${Date.now().toString(36)}`,
                                    expr: g.graphType === 'implicit' ? 'x^2 + y^2 - 9' : 'sin(x)',
                                    kind: g.graphType === 'implicit' ? 'implicit' : 'explicit',
                                    color: '#1D4ED8',
                                    visible: true,
                                  },
                                ],
                              })
                            }
                            className="w-full py-1 rounded border border-slate-200 hover:bg-slate-100 font-medium"
                          >
                            + Add Equation
                          </button>
                        </div>
                      )}

                      {is3D && (
                        <div className="space-y-2">
                          {g.graphType === 'surface3d' && (
                            <>
                              <label className="block text-[11px]">
                                z = f(x, y)
                                <input
                                  value={g.surfaceExpr || 'sin(sqrt(x^2 + y^2))'}
                                  onChange={(e) =>
                                    onUpdateElement({ ...g, surfaceExpr: e.target.value }, 'surf-expr')
                                  }
                                  className="w-full border border-slate-300 rounded px-2 py-1 mt-0.5 asan-font-mono"
                                />
                              </label>
                              <div className="flex flex-wrap gap-1">
                                {[
                                  { label: 'Wave', expr: 'sin(sqrt(x^2 + y^2))' },
                                  { label: 'Saddle', expr: '0.12*(x^2 - y^2)' },
                                  { label: 'Bowl', expr: '0.08*(x^2 + y^2)' },
                                  { label: 'Bell', expr: '1.4*exp(-(x^2 + y^2)/6)' },
                                  { label: 'Cone', expr: '0.35*sqrt(x^2 + y^2)' },
                                ].map((sp) => (
                                  <button
                                    key={sp.label}
                                    type="button"
                                    onClick={() => onUpdateElement({ ...g, surfaceExpr: sp.expr })}
                                    className="px-2 py-0.5 rounded bg-slate-100 hover:bg-blue-50 text-[10px] font-semibold"
                                  >
                                    {sp.label}
                                  </button>
                                ))}
                              </div>
                            </>
                          )}
                          <div className="flex gap-1">
                            {[
                              { label: 'Iso', az: 40, el: 28 },
                              { label: 'Front', az: 0, el: 10 },
                              { label: 'Side', az: 90, el: 10 },
                              { label: 'Top', az: 0, el: 84 },
                            ].map((cam) => (
                              <button
                                key={cam.label}
                                type="button"
                                onClick={() =>
                                  onUpdateElement({ ...g, azimuth: cam.az, elevation: cam.el })
                                }
                                className="flex-1 py-1 rounded bg-slate-100 hover:bg-blue-50 text-[10px] font-semibold"
                              >
                                {cam.label}
                              </button>
                            ))}
                          </div>
                          <div>
                            <div className="flex justify-between text-[10px]">
                              <span>Azimuth</span>
                              <span className="asan-font-mono">{g.azimuth ?? 40}°</span>
                            </div>
                            <input
                              type="range"
                              min={-180}
                              max={180}
                              value={g.azimuth ?? 40}
                              onChange={(e) =>
                                onUpdateElement({ ...g, azimuth: Number(e.target.value) }, 'az')
                              }
                              className="w-full"
                            />
                          </div>
                          <div>
                            <div className="flex justify-between text-[10px]">
                              <span>Elevation</span>
                              <span className="asan-font-mono">{g.elevation ?? 28}°</span>
                            </div>
                            <input
                              type="range"
                              min={5}
                              max={85}
                              value={g.elevation ?? 28}
                              onChange={(e) =>
                                onUpdateElement({ ...g, elevation: Number(e.target.value) }, 'el')
                              }
                              className="w-full"
                            />
                          </div>
                          <select
                            value={g.colorMap || 'ocean'}
                            onChange={(e) =>
                              onUpdateElement({ ...g, colorMap: e.target.value as Graph3DColorMap })
                            }
                            className="w-full border border-slate-300 rounded px-2 py-1"
                          >
                            <option value="ocean">Ocean Palette</option>
                            <option value="viridis">Viridis Palette</option>
                            <option value="thermal">Thermal Palette</option>
                            <option value="sunset">Sunset Palette</option>
                            <option value="wireframe">Wireframe</option>
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* IMAGE INSPECTOR */}
                {selectedEl.type === 'image' && (() => {
                  const im = selectedEl as ImageElement;
                  const isCropping = cropModeId === im.id;
                  return (
                    <div className="space-y-2.5">
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleCropMode(isCropping ? null : im.id)}
                          className={`flex-1 py-1.5 rounded font-semibold ${
                            isCropping ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {isCropping ? 'Done Cropping' : 'Open Crop Frame'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateElement({ ...im, crop: { x: 0, y: 0, width: 1, height: 1 } })
                          }
                          className="px-2.5 py-1.5 rounded border border-slate-200 hover:bg-slate-100"
                        >
                          Reset
                        </button>
                      </div>
                      <select
                        value={im.captionPosition || 'off'}
                        onChange={(e) =>
                          onUpdateElement({
                            ...im,
                            captionPosition: e.target.value as ImageElement['captionPosition'],
                          })
                        }
                        className="w-full border border-slate-300 rounded px-2 py-1"
                      >
                        <option value="off">Caption Off</option>
                        <option value="below">Caption Below Image</option>
                        <option value="above">Caption Above Image</option>
                      </select>
                      {im.captionPosition && im.captionPosition !== 'off' && (
                        <>
                          <input
                            value={im.captionText || ''}
                            onChange={(e) =>
                              onUpdateElement({ ...im, captionText: e.target.value }, 'img-cap')
                            }
                            placeholder="Optional typed caption..."
                            className="w-full border border-slate-300 rounded px-2 py-1"
                          />
                          <div>
                            <div className="flex justify-between text-[10px]">
                              <span>Caption Space Height</span>
                              <span className="asan-font-mono">{im.captionHeight ?? 42}px</span>
                            </div>
                            <input
                              type="range"
                              min={24}
                              max={180}
                              value={im.captionHeight ?? 42}
                              onChange={(e) =>
                                onUpdateElement({ ...im, captionHeight: Number(e.target.value) }, 'cap-h')
                              }
                              className="w-full"
                            />
                          </div>
                        </>
                      )}
                    </div>
                  );
                })()}

                {/* CONNECTOR INSPECTOR */}
                {selectedEl.type === 'connector' && (() => {
                  const cn = selectedEl as ConnectorElement;
                  return (
                    <div className="space-y-2.5">
                      <select
                        value={cn.connectorKind}
                        onChange={(e) =>
                          onUpdateElement({
                            ...cn,
                            connectorKind: e.target.value as ConnectorElement['connectorKind'],
                          })
                        }
                        className="w-full border border-slate-300 rounded px-2 py-1"
                      >
                        <option value="wire">Electrical Wire</option>
                        <option value="string">Inextensible / Slack String</option>
                        <option value="spring">Mechanical Spring</option>
                      </select>
                      <input
                        value={cn.label || ''}
                        onChange={(e) => onUpdateElement({ ...cn, label: e.target.value }, 'cn-lbl')}
                        placeholder="Connector label (e.g. T, k=40 N/m)"
                        className="w-full border border-slate-300 rounded px-2 py-1"
                      />
                      <label className="flex items-center justify-between">
                        <span>Allow Slack</span>
                        <input
                          type="checkbox"
                          checked={Boolean(cn.allowSlack)}
                          onChange={(e) => onUpdateElement({ ...cn, allowSlack: e.target.checked })}
                        />
                      </label>
                      <div>
                        <div className="flex justify-between text-[10px]">
                          <span>Natural Rest Length</span>
                          <span className="asan-font-mono">{Math.round(cn.naturalLength || 100)}px</span>
                        </div>
                        <input
                          type="range"
                          min={24}
                          max={460}
                          value={cn.naturalLength || 100}
                          onChange={(e) =>
                            onUpdateElement({ ...cn, naturalLength: Number(e.target.value) }, 'cn-len')
                          }
                          className="w-full"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const nextEls = adjustElementForConnectorLength(
                            activePage.elements,
                            cn.id,
                            cn.naturalLength || 100
                          );
                          const updated = nextEls.find((el) => el.id === cn.toElementId);
                          if (updated) onUpdateElement(updated);
                        }}
                        className="w-full py-1.5 rounded bg-emerald-600 text-white font-semibold"
                      >
                        Auto-Position Attached Endpoint
                      </button>
                    </div>
                  );
                })()}

                {/* TEXT INSPECTOR */}
                {selectedEl.type === 'text' && (() => {
                  const tx = selectedEl as TextElement;
                  return (
                    <div className="space-y-2.5">
                      <textarea
                        rows={3}
                        value={tx.content}
                        onChange={(e) => onUpdateElement({ ...tx, content: e.target.value }, 'txt')}
                        className="w-full border border-slate-300 rounded p-2"
                      />
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateElement({ ...tx, content: `${tx.content}_{n}` })
                          }
                          className="px-2 py-1 rounded border border-slate-200 hover:bg-slate-100 asan-font-mono"
                        >
                          x_&#123;sub&#125;
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateElement({ ...tx, content: `${tx.content}^{2}` })
                          }
                          className="px-2 py-1 rounded border border-slate-200 hover:bg-slate-100 asan-font-mono"
                        >
                          x^&#123;sup&#125;
                        </button>
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px]">
                          <span>Font Size</span>
                          <span className="asan-font-mono">{tx.fontSize}px</span>
                        </div>
                        <input
                          type="range"
                          min={10}
                          max={48}
                          value={tx.fontSize}
                          onChange={(e) =>
                            onUpdateElement({ ...tx, fontSize: Number(e.target.value) }, 'txt-sz')
                          }
                          className="w-full"
                        />
                      </div>
                    </div>
                  );
                })()}

                {/* CURVE PATH INSPECTOR */}
                {selectedEl.type === 'curve-path' && (() => {
                  const cp = selectedEl as CurvePathElement;
                  return (
                    <div className="space-y-2">
                      <input
                        value={cp.xExpr}
                        onChange={(e) => onUpdateElement({ ...cp, xExpr: e.target.value }, 'cp-x')}
                        placeholder="x(t)"
                        className="w-full border border-slate-300 rounded px-2 py-1 asan-font-mono"
                      />
                      <input
                        value={cp.yExpr}
                        onChange={(e) => onUpdateElement({ ...cp, yExpr: e.target.value }, 'cp-y')}
                        placeholder="y(t)"
                        className="w-full border border-slate-300 rounded px-2 py-1 asan-font-mono"
                      />
                      <label className="flex items-center justify-between">
                        <span>Arrowheads</span>
                        <input
                          type="checkbox"
                          checked={cp.showArrowheads}
                          onChange={(e) =>
                            onUpdateElement({ ...cp, showArrowheads: e.target.checked })
                          }
                        />
                      </label>
                      <label className="flex items-center justify-between">
                        <span>Tangent Markers</span>
                        <input
                          type="checkbox"
                          checked={cp.showDirectionMarkers}
                          onChange={(e) =>
                            onUpdateElement({ ...cp, showDirectionMarkers: e.target.checked })
                          }
                        />
                      </label>
                    </div>
                  );
                })()}
              </div>
            )}
          </>
        )}

        {activeTab === 'selection' && (
          <div className="space-y-1.5">
            {activePage.elements.length === 0 ? (
              <div className="p-4 text-center text-slate-500">No objects on this page yet.</div>
            ) : (
              [...activePage.elements].reverse().map((el) => {
                const isSel = selectedIds.includes(el.id);
                const idx = activePage.elements.findIndex((item) => item.id === el.id);
                const moveLayer = (delta: number) => {
                  const ids = activePage.elements.map((item) => item.id);
                  const target = Math.max(0, Math.min(ids.length - 1, idx + delta));
                  const [rem] = ids.splice(idx, 1);
                  ids.splice(target, 0, rem);
                  onReorderElements(ids);
                };
                return (
                  <div
                    key={el.id}
                    onClick={() => onSelectElement(el.id)}
                    className={`p-2 rounded-lg border flex items-center justify-between gap-2 cursor-pointer ${
                      isSel ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[11px] truncate">
                        {'title' in el && el.title ? el.title : el.type}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {el.aboveInk ? 'Above Ink' : 'Under Ink'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => moveLayer(1)}
                        title="Bring Forward"
                        className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px]"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => moveLayer(-1)}
                        title="Send Backward"
                        className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px]"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateElement({ ...el, visible: el.visible === false })}
                        className="p-1 rounded hover:bg-slate-200"
                      >
                        {el.visible === false ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'pages' && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onAddPage}
                className="py-1.5 rounded-lg bg-blue-600 text-white font-semibold"
              >
                + New Page
              </button>
              <button
                type="button"
                onClick={onAddInterleafPair}
                className="py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
              >
                + Interleaf Pair
              </button>
            </div>
            {board.pages.map((p, idx) => (
              <div
                key={p.id}
                onClick={() => onSelectPage(p.id)}
                className={`p-2 rounded-xl border flex items-center gap-2.5 cursor-pointer ${
                  p.id === activePageId ? 'border-blue-600 bg-blue-50/70' : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <PaperTemplateThumbnail template={p.template} />
                <div className="flex-1 min-w-0">
                  <div className="font-semibold truncate">
                    {idx + 1}. {p.title}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {p.strokes.length} strokes · {p.elements.length} items
                  </div>
                </div>
                <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => onDuplicatePage(p.id)}
                    title="Duplicate Page"
                    className="p-1 rounded hover:bg-slate-200"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  {board.pages.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeletePage(p.id)}
                      title="Delete Page"
                      className="p-1 rounded hover:bg-red-100 text-red-600"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
