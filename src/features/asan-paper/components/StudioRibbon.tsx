import React, { useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import {
  ChevronDown,
  ClipboardPaste,
  Compass,
  Eraser,
  FilePlus2,
  FileText,
  Image as ImageIcon,
  Lock,
  Magnet,
  MousePointer2,
  Pen,
  Plus,
  Ruler,
  Shapes,
  Sparkles,
  Table2,
  Trash2,
  Triangle,
  Type,
  Unlock,
  Wand2,
  Waypoints,
} from 'lucide-react';
import {
  PAGE_SIZE_PRESETS,
  type ActiveTool,
  type BlankPageBorderStyle,
  type ConnectorKind,
  type DiagramCategory,
  type DiagramStyleMode,
  type FileTitlePosition,
  type GeometryToolState,
  type InkToolTab,
  type LaserMode,
  type PageData,
  type PageNumberFormat,
  type PageNumberPosition,
  type PaperTemplate,
  type PaperTint,
  type PenType,
} from '../types/board';
import { DIAGRAM_CATEGORIES, DIAGRAM_LIBRARY, type DiagramPreset } from '../data/diagramLibrary';
import { CURVE_PATH_PRESETS, GRAPH_PRESETS, MATH_SYMBOLS, TABLE_PRESETS } from '../data/tableGraphPresets';
import { PAPER_TINT_PALETTES } from '../utils/paperRenderer';
import { CUSTOM_SWATCH_DEFAULTS, loadCustomSwatches, saveCustomSwatches } from '../utils/storageSync';
import { FeatureTooltip } from './FeatureTooltip';
import { PaperTemplateThumbnail, PenStylePreviewSvg } from './RibbonThumbnails';

const DEFAULT_INK_PALETTE = [
  '#0F172A',
  '#1D4ED8',
  '#DC2626',
  '#059669',
  '#7C3AED',
  '#D97706',
  '#0284C7',
  '#FFFFFF',
];

interface DropdownProps {
  id: string;
  openId: string | null;
  setOpenId: (id: string | null) => void;
  label: string;
  icon?: React.ReactNode;
  width?: number;
  children: React.ReactNode;
}

const RibbonDropdown: React.FC<DropdownProps> = ({
  id,
  openId,
  setOpenId,
  label,
  icon,
  width = 280,
  children,
}) => {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const [coords, setCoords] = useState<{ left: number; top: number }>({ left: 12, top: 90 });
  const isOpen = openId === id;

  const toggle = () => {
    if (isOpen) {
      setOpenId(null);
      return;
    }
    const rect = btnRef.current?.getBoundingClientRect();
    if (rect) {
      const clampedLeft = Math.max(8, Math.min(rect.left, window.innerWidth - width - 12));
      const clampedTop = Math.min(window.innerHeight - 180, rect.bottom + 4);
      setCoords({ left: clampedLeft, top: clampedTop });
    }
    setOpenId(id);
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={toggle}
        className={`h-8 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
          isOpen
            ? 'border-blue-600 bg-blue-50 text-blue-700'
            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
        }`}
      >
        {icon}
        <span>{label}</span>
        <ChevronDown className="w-3.5 h-3.5 opacity-70" />
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        ReactDOM.createPortal(
          <>
            <div
              onClick={() => setOpenId(null)}
              className="fixed inset-0 z-[990] bg-transparent"
            />
            <div
              style={{ left: coords.left, top: coords.top, width }}
              className="fixed z-[1000] max-h-[74vh] overflow-y-auto rounded-xl bg-white border border-slate-200 shadow-2xl p-3 text-slate-800"
            >
              {children}
            </div>
          </>,
          document.body
        )}
    </>
  );
};

export interface StudioRibbonProps {
  activeTab: InkToolTab;
  activeTool: ActiveTool;
  onSelectTool: (t: ActiveTool) => void;
  penType: PenType;
  onChangePenType: (p: PenType) => void;
  inkColor: string;
  onChangeInkColor: (c: string) => void;
  inkWidth: number;
  onChangeInkWidth: (w: number) => void;
  inkOpacity: number;
  onChangeInkOpacity: (o: number) => void;
  autoSmoothInk: boolean;
  onToggleAutoSmoothInk: () => void;
  eraserWidth: number;
  onChangeEraserWidth: (w: number) => void;
  laserColor: string;
  onChangeLaserColor: (c: string) => void;
  laserMode: LaserMode;
  onChangeLaserMode: (m: LaserMode) => void;
  onClearLaser: () => void;
  onClearPageInk: () => void;
  geometryTools: GeometryToolState;
  onChangeGeometryTools: (g: GeometryToolState) => void;
  setCenterMode: boolean;
  onToggleSetCenterMode: () => void;
  showWritingBox: boolean;
  onToggleWritingBox: () => void;
  defaultShapeMode: DiagramStyleMode;
  onChangeDefaultShapeMode: (m: DiagramStyleMode) => void;
  defaultShapeStroke: string;
  onChangeDefaultShapeStroke: (c: string) => void;
  defaultShapeFill: string;
  onChangeDefaultShapeFill: (c: string) => void;
  onInsertDiagram: (preset: DiagramPreset) => void;
  connectKind: ConnectorKind;
  onStartConnectKind: (k: ConnectorKind) => void;
  onAlignMechStringsOrtho: () => void;
  onInsertCurvePath: (presetId: string) => void;
  pickPathMode: boolean;
  onTogglePickPathMode: () => void;
  onInsertTable: (presetId: string) => void;
  onInsertGraph: (presetId: string) => void;
  onInsertTextBox: (initialText?: string) => void;
  onInsertMathSymbol: (sym: string) => void;
  onTriggerImageUpload: () => void;
  onTriggerPrintoutUpload: () => void;
  onPasteClipboard: () => void;
  activePage: PageData;
  onUpdatePage: (patch: Partial<PageData>) => void;
  onApplyHeaderFooterAll: () => void;
  onAddPage: (template: PaperTemplate, tint?: PaperTint) => void;
  onAddInterleafPair: () => void;
}

export const StudioRibbon: React.FC<StudioRibbonProps> = (props) => {
  const { activeTab, activeTool, activePage } = props;
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [customSwatches, setCustomSwatches] = useState<string[]>(() => loadCustomSwatches());
  const [newColorDraft, setNewColorDraft] = useState('#0F766E');
  const [diagramCat, setDiagramCat] = useState<DiagramCategory>('all');

  const allToolsLocked =
    (!props.geometryTools.ruler.visible || props.geometryTools.ruler.locked) &&
    (!props.geometryTools.protractor.visible || props.geometryTools.protractor.locked) &&
    (!props.geometryTools.setSquare.visible || props.geometryTools.setSquare.locked) &&
    (!props.geometryTools.setSquare3060.visible || props.geometryTools.setSquare3060.locked) &&
    (!props.geometryTools.compass.visible || props.geometryTools.compass.locked);

  const toggleLockAll = () => {
    const nextLocked = !allToolsLocked;
    const g = props.geometryTools;
    props.onChangeGeometryTools({
      ...g,
      ruler: { ...g.ruler, locked: nextLocked },
      protractor: { ...g.protractor, locked: nextLocked },
      setSquare: { ...g.setSquare, locked: nextLocked },
      setSquare3060: { ...g.setSquare3060, locked: nextLocked },
      compass: { ...g.compass, locked: nextLocked },
    });
  };

  const addSwatch = (c: string) => {
    const next = Array.from(new Set([c, ...customSwatches])).slice(0, 14);
    setCustomSwatches(next);
    saveCustomSwatches(next);
    props.onChangeInkColor(c);
  };

  const toolBtn = (tool: ActiveTool, label: string, icon: React.ReactNode) => (
    <button
      key={tool}
      type="button"
      onClick={() => props.onSelectTool(tool)}
      className={`h-8 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
        activeTool === tool
          ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );

  return (
    <div className="h-[46px] shrink-0 bg-[#F8FAFC] border-b border-slate-200 z-30 flex items-center gap-1.5 px-3 overflow-x-auto no-scrollbar">
      {activeTab === 'ink' && (
        <>
          {toolBtn('select', 'Select', <MousePointer2 className="w-3.5 h-3.5" />)}
          {toolBtn('pen', 'Pen', <Pen className="w-3.5 h-3.5" />)}
          {toolBtn('laser', 'Laser', <Sparkles className="w-3.5 h-3.5" />)}
          {toolBtn('eraser-stroke', 'Stroke Eraser', <Eraser className="w-3.5 h-3.5" />)}
          {toolBtn('eraser-point', 'Point Eraser', <Eraser className="w-3.5 h-3.5 opacity-75" />)}
          {toolBtn('text', 'Text', <Type className="w-3.5 h-3.5" />)}

          <div className="h-5 w-px bg-slate-300 mx-1 shrink-0" />

          <RibbonDropdown
            id="pen-style"
            openId={openDropdown}
            setOpenId={setOpenDropdown}
            label={`Style: ${props.penType}`}
            width={240}
          >
            <div className="space-y-1.5">
              {(['ballpoint', 'fountain', 'pencil', 'highlighter', 'rainbow'] as PenType[]).map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => {
                    props.onChangePenType(pt);
                    props.onSelectTool('pen');
                    setOpenDropdown(null);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg border text-xs capitalize ${
                    props.penType === pt ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span>{pt}</span>
                  <PenStylePreviewSvg penType={pt} color={props.inkColor} />
                </button>
              ))}
            </div>
          </RibbonDropdown>

          <RibbonDropdown
            id="ink-color"
            openId={openDropdown}
            setOpenId={setOpenDropdown}
            label={`Color & Size (${props.inkWidth}px)`}
            icon={
              <span
                className="w-3.5 h-3.5 rounded-full border border-slate-400"
                style={{ backgroundColor: props.inkColor }}
              />
            }
            width={260}
          >
            <div className="space-y-3">
              <div>
                <div className="text-[11px] font-semibold text-slate-600 mb-1.5">Ink Swatches</div>
                <div className="grid grid-cols-6 gap-1.5">
                  {Array.from(new Set([...DEFAULT_INK_PALETTE, ...CUSTOM_SWATCH_DEFAULTS, ...customSwatches])).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => props.onChangeInkColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-7 h-7 rounded-full border-2 ${
                        props.inkColor === c ? 'border-blue-600 ring-2 ring-blue-200' : 'border-slate-300'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={newColorDraft}
                  onChange={(e) => setNewColorDraft(e.target.value)}
                  className="w-8 h-7 rounded cursor-pointer border border-slate-300"
                />
                <button
                  type="button"
                  onClick={() => addSwatch(newColorDraft)}
                  className="px-2 py-1 rounded bg-slate-900 text-white text-xs font-medium"
                >
                  + Save Swatch
                </button>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span>Stroke Width</span>
                  <span className="asan-font-mono font-semibold">{props.inkWidth} px</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={16}
                  step={0.5}
                  value={props.inkWidth}
                  onChange={(e) => props.onChangeInkWidth(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span>Ink Opacity</span>
                  <span className="asan-font-mono font-semibold">{Math.round(props.inkOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={props.inkOpacity}
                  onChange={(e) => props.onChangeInkOpacity(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>
          </RibbonDropdown>

          <FeatureTooltip label="Auto-Shape & Curve Smoothing" description="Automatically snaps hand-drawn circles & straight lines on release.">
            <button
              type="button"
              onClick={props.onToggleAutoSmoothInk}
              className={`h-8 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                props.autoSmoothInk
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5" />
              Auto-Shape
            </button>
          </FeatureTooltip>

          <div className="flex items-center gap-1.5 px-2 bg-white border border-slate-200 rounded-md h-8 shrink-0">
            <span className="text-[11px] text-slate-600">Eraser</span>
            <input
              type="range"
              min={6}
              max={44}
              value={props.eraserWidth}
              onChange={(e) => props.onChangeEraserWidth(Number(e.target.value))}
              className="w-16"
            />
            <span className="text-[10px] asan-font-mono w-6">{props.eraserWidth}</span>
          </div>

          <RibbonDropdown
            id="laser-opts"
            openId={openDropdown}
            setOpenId={setOpenDropdown}
            label={`Laser (${props.laserMode})`}
            width={230}
          >
            <div className="space-y-2.5">
              <div className="text-xs font-semibold">Laser Mode</div>
              {(['fade', 'hold-dim', 'permanent'] as LaserMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => props.onChangeLaserMode(m)}
                  className={`w-full text-left px-2.5 py-1.5 rounded text-xs capitalize ${
                    props.laserMode === m ? 'bg-red-50 text-red-700 font-semibold border border-red-200' : 'hover:bg-slate-100'
                  }`}
                >
                  {m}
                </button>
              ))}
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs">Laser Color</span>
                <input
                  type="color"
                  value={props.laserColor}
                  onChange={(e) => props.onChangeLaserColor(e.target.value)}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  props.onClearLaser();
                  setOpenDropdown(null);
                }}
                className="w-full py-1.5 rounded bg-slate-900 text-white text-xs font-semibold"
              >
                Clear Laser Trails
              </button>
            </div>
          </RibbonDropdown>

          <button
            type="button"
            onClick={props.onClearPageInk}
            className="h-8 px-2.5 rounded-md border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Ink
          </button>
        </>
      )}

      {activeTab === 'geometry' && (
        <>
          <button
            type="button"
            onClick={() =>
              props.onChangeGeometryTools({
                ...props.geometryTools,
                ruler: { ...props.geometryTools.ruler, visible: !props.geometryTools.ruler.visible },
              })
            }
            className={`h-8 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 shrink-0 ${
              props.geometryTools.ruler.visible
                ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <Ruler className="w-3.5 h-3.5" />
            Ruler
          </button>

          <button
            type="button"
            onClick={() =>
              props.onChangeGeometryTools({
                ...props.geometryTools,
                protractor: {
                  ...props.geometryTools.protractor,
                  visible: !props.geometryTools.protractor.visible,
                },
              })
            }
            className={`h-8 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 shrink-0 ${
              props.geometryTools.protractor.visible
                ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            180° Protractor
          </button>

          <button
            type="button"
            onClick={() =>
              props.onChangeGeometryTools({
                ...props.geometryTools,
                setSquare: {
                  ...props.geometryTools.setSquare,
                  visible: !props.geometryTools.setSquare.visible,
                },
              })
            }
            className={`h-8 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 shrink-0 ${
              props.geometryTools.setSquare.visible
                ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <Triangle className="w-3.5 h-3.5" />
            45° Set Sq
          </button>

          <button
            type="button"
            onClick={() =>
              props.onChangeGeometryTools({
                ...props.geometryTools,
                setSquare3060: {
                  ...props.geometryTools.setSquare3060,
                  visible: !props.geometryTools.setSquare3060.visible,
                },
              })
            }
            className={`h-8 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 shrink-0 ${
              props.geometryTools.setSquare3060.visible
                ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <Triangle className="w-3.5 h-3.5" />
            30°-60° Set Sq
          </button>

          <button
            type="button"
            onClick={() =>
              props.onChangeGeometryTools({
                ...props.geometryTools,
                compass: {
                  ...props.geometryTools.compass,
                  visible: !props.geometryTools.compass.visible,
                },
              })
            }
            className={`h-8 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 shrink-0 ${
              props.geometryTools.compass.visible
                ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Compass
          </button>

          <button
            type="button"
            onClick={props.onToggleSetCenterMode}
            className={`h-8 px-2.5 rounded-md border text-xs font-medium shrink-0 ${
              props.setCenterMode
                ? 'border-amber-600 bg-amber-50 text-amber-800'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            Set Pivot
          </button>

          <button
            type="button"
            onClick={toggleLockAll}
            className={`h-8 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1 shrink-0 ${
              allToolsLocked
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            {allToolsLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            {allToolsLocked ? 'Barriers Locked' : 'Lock Barriers'}
          </button>

          <FeatureTooltip label="Snap to Endpoints" description="Hold Alt while dragging compass pivot to suspend snapping.">
            <button
              type="button"
              onClick={() =>
                props.onChangeGeometryTools({
                  ...props.geometryTools,
                  snapToEndpoints: !props.geometryTools.snapToEndpoints,
                })
              }
              className={`h-8 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1 shrink-0 ${
                props.geometryTools.snapToEndpoints
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Magnet className="w-3.5 h-3.5" />
              Endpoint Snap (Alt pauses)
            </button>
          </FeatureTooltip>

          <button
            type="button"
            onClick={props.onToggleWritingBox}
            className={`h-8 px-2.5 rounded-md border text-xs font-medium shrink-0 ${
              props.showWritingBox
                ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            Companion Box
          </button>
        </>
      )}

      {activeTab === 'shapes' && (
        <>
          <RibbonDropdown
            id="shape-style"
            openId={openDropdown}
            setOpenId={setOpenDropdown}
            label={`Style: ${props.defaultShapeMode}`}
            width={240}
          >
            <div className="space-y-2.5 text-xs">
              {(['solid', 'hollow', 'margin'] as DiagramStyleMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => props.onChangeDefaultShapeMode(m)}
                  className={`w-full text-left px-2.5 py-1.5 rounded capitalize ${
                    props.defaultShapeMode === m ? 'bg-blue-50 text-blue-700 font-semibold' : 'hover:bg-slate-100'
                  }`}
                >
                  {m} Mode
                </button>
              ))}
              <div className="flex items-center justify-between pt-1">
                <span>Default Stroke</span>
                <input
                  type="color"
                  value={props.defaultShapeStroke}
                  onChange={(e) => props.onChangeDefaultShapeStroke(e.target.value)}
                />
              </div>
              <div className="flex items-center justify-between">
                <span>Default Fill</span>
                <input
                  type="color"
                  value={props.defaultShapeFill}
                  onChange={(e) => props.onChangeDefaultShapeFill(e.target.value)}
                />
              </div>
            </div>
          </RibbonDropdown>

          <RibbonDropdown
            id="diagrams-gallery"
            openId={openDropdown}
            setOpenId={setOpenDropdown}
            label="Diagrams Gallery"
            icon={<Shapes className="w-3.5 h-3.5" />}
            width={440}
          >
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-1">
                {DIAGRAM_CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setDiagramCat(c.id)}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                      diagramCat === c.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1.5 max-h-[48vh] overflow-y-auto pr-1">
                {DIAGRAM_LIBRARY.filter((d) => diagramCat === 'all' || d.category === diagramCat).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      props.onInsertDiagram(d);
                      setOpenDropdown(null);
                    }}
                    className="text-left p-2 rounded-lg border border-slate-200 hover:border-blue-500 hover:bg-blue-50/40"
                  >
                    <div className="text-xs font-semibold text-slate-800 truncate">{d.title}</div>
                    <div className="text-[10px] text-slate-500">{d.examScope}</div>
                  </button>
                ))}
              </div>
            </div>
          </RibbonDropdown>

          <RibbonDropdown
            id="connect-menu"
            openId={openDropdown}
            setOpenId={setOpenDropdown}
            label={`Connect: ${props.connectKind}`}
            icon={<Waypoints className="w-3.5 h-3.5" />}
            width={230}
          >
            <div className="space-y-1.5 text-xs">
              {(['wire', 'string', 'spring'] as ConnectorKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    props.onStartConnectKind(k);
                    setOpenDropdown(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded hover:bg-blue-50 font-medium capitalize"
                >
                  Connect with {k}
                </button>
              ))}
              <hr className="border-slate-200" />
              <button
                type="button"
                onClick={() => {
                  props.onAlignMechStringsOrtho();
                  setOpenDropdown(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded bg-emerald-50 text-emerald-700 font-semibold"
              >
                Auto V/H Align Mechanical Strings
              </button>
            </div>
          </RibbonDropdown>

          <RibbonDropdown
            id="motion-paths"
            openId={openDropdown}
            setOpenId={setOpenDropdown}
            label="Motion Paths"
            width={250}
          >
            <div className="space-y-1.5 text-xs">
              {CURVE_PATH_PRESETS.map((cp) => (
                <button
                  key={cp.id}
                  type="button"
                  onClick={() => {
                    props.onInsertCurvePath(cp.id);
                    setOpenDropdown(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded hover:bg-blue-50 font-medium"
                >
                  {cp.label}
                </button>
              ))}
              <hr className="border-slate-200" />
              <button
                type="button"
                onClick={() => {
                  props.onTogglePickPathMode();
                  setOpenDropdown(null);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded font-semibold ${
                  props.pickPathMode ? 'bg-blue-600 text-white' : 'bg-blue-50 text-blue-700'
                }`}
              >
                Pick Ink Stroke as Motion Path
              </button>
            </div>
          </RibbonDropdown>
        </>
      )}

      {activeTab === 'data' && (
        <>
          <RibbonDropdown
            id="insert-table"
            openId={openDropdown}
            setOpenId={setOpenDropdown}
            label="Insert Table"
            icon={<Table2 className="w-3.5 h-3.5" />}
            width={240}
          >
            <div className="space-y-1.5 text-xs">
              {TABLE_PRESETS.map((tp) => (
                <button
                  key={tp.id}
                  type="button"
                  onClick={() => {
                    props.onInsertTable(tp.id);
                    setOpenDropdown(null);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded hover:bg-blue-50 font-medium"
                >
                  {tp.label}
                </button>
              ))}
            </div>
          </RibbonDropdown>

          <RibbonDropdown
            id="graph-2d"
            openId={openDropdown}
            setOpenId={setOpenDropdown}
            label="2D Graphs"
            width={250}
          >
            <div className="space-y-1.5 text-xs">
              {GRAPH_PRESETS.filter((g) => !g.is3D).map((gp) => (
                <button
                  key={gp.id}
                  type="button"
                  onClick={() => {
                    props.onInsertGraph(gp.id);
                    setOpenDropdown(null);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded hover:bg-blue-50 font-medium"
                >
                  {gp.label}
                </button>
              ))}
            </div>
          </RibbonDropdown>

          <RibbonDropdown
            id="graph-3d"
            openId={openDropdown}
            setOpenId={setOpenDropdown}
            label="3D Graphs"
            width={250}
          >
            <div className="space-y-1.5 text-xs">
              {GRAPH_PRESETS.filter((g) => g.is3D).map((gp) => (
                <button
                  key={gp.id}
                  type="button"
                  onClick={() => {
                    props.onInsertGraph(gp.id);
                    setOpenDropdown(null);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded hover:bg-blue-50 font-medium"
                >
                  {gp.label}
                </button>
              ))}
            </div>
          </RibbonDropdown>

          <button
            type="button"
            onClick={() => props.onInsertTextBox()}
            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1 shrink-0"
          >
            <Type className="w-3.5 h-3.5" />
            Text Box
          </button>

          <div className="flex items-center gap-0.5 bg-white border border-slate-200 rounded-md px-1.5 h-8 shrink-0">
            {MATH_SYMBOLS.slice(0, 12).map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => props.onInsertMathSymbol(sym)}
                className="w-6 h-6 rounded hover:bg-blue-50 text-xs font-medium text-slate-800"
              >
                {sym}
              </button>
            ))}
          </div>
        </>
      )}

      {activeTab === 'insert' && (
        <>
          <button
            type="button"
            onClick={() => props.onInsertTextBox()}
            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
          >
            <Type className="w-3.5 h-3.5" />
            Add Text Box
          </button>
          <button
            type="button"
            onClick={props.onTriggerImageUpload}
            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            Insert Image
          </button>
          <button
            type="button"
            onClick={props.onTriggerPrintoutUpload}
            className="h-8 px-2.5 rounded-md border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            Append Printout (PDF / TXT / MD / CSV)
          </button>
          <button
            type="button"
            onClick={props.onPasteClipboard}
            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            Paste Clipboard (Ctrl+V)
          </button>
        </>
      )}

      {activeTab === 'paper' && (
        <>
          <RibbonDropdown
            id="paper-template"
            openId={openDropdown}
            setOpenId={setOpenDropdown}
            label={`Sheet: ${activePage.template}`}
            icon={<PaperTemplateThumbnail template={activePage.template} />}
            width={300}
          >
            <div className="space-y-1.5">
              {(
                ['ruled', 'wide-ruled', 'graph', 'isometric', 'rectangular-dots', 'blank'] as PaperTemplate[]
              ).map((tpl) => (
                <button
                  key={tpl}
                  type="button"
                  onClick={() => {
                    props.onUpdatePage({
                      template: tpl,
                      showMargin: tpl === 'ruled' || tpl === 'wide-ruled',
                      magneticGrid:
                        tpl === 'isometric' || tpl === 'rectangular-dots' || tpl === 'graph',
                    });
                    setOpenDropdown(null);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg border text-xs capitalize ${
                    activePage.template === tpl ? 'border-blue-600 bg-blue-50 font-semibold' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <PaperTemplateThumbnail template={tpl} />
                  <span>{tpl.replace('-', ' ')}</span>
                </button>
              ))}
            </div>
          </RibbonDropdown>

          <RibbonDropdown
            id="paper-tint"
            openId={openDropdown}
            setOpenId={setOpenDropdown}
            label="Tint & Lines"
            width={270}
          >
            <div className="space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(PAPER_TINT_PALETTES) as PaperTint[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => props.onUpdatePage({ tint: t })}
                    className={`flex items-center gap-2 px-2 py-1.5 rounded border ${
                      activePage.tint === t ? 'border-blue-600 bg-blue-50 font-semibold' : 'border-slate-200'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded border border-slate-300"
                      style={{ backgroundColor: PAPER_TINT_PALETTES[t].bg }}
                    />
                    <span>{PAPER_TINT_PALETTES[t].label}</span>
                  </button>
                ))}
              </div>
              {activePage.tint === 'custom' && (
                <div className="flex items-center justify-between">
                  <span>Custom Paper BG</span>
                  <input
                    type="color"
                    value={activePage.customBgColor || '#FFFFFF'}
                    onChange={(e) => props.onUpdatePage({ customBgColor: e.target.value })}
                  />
                </div>
              )}
              <div className="flex items-center justify-between">
                <span>Line Color</span>
                <input
                  type="color"
                  value={activePage.customLineColor || PAPER_TINT_PALETTES[activePage.tint].line}
                  onChange={(e) => props.onUpdatePage({ customLineColor: e.target.value })}
                />
              </div>
              <div className="flex items-center justify-between">
                <span>Dot Color</span>
                <input
                  type="color"
                  value={activePage.dotColor || PAPER_TINT_PALETTES[activePage.tint].dot}
                  onChange={(e) => props.onUpdatePage({ dotColor: e.target.value })}
                />
              </div>
              <label className="flex items-center justify-between">
                <span>Show Vertical Margin</span>
                <input
                  type="checkbox"
                  checked={activePage.showMargin}
                  onChange={(e) => props.onUpdatePage({ showMargin: e.target.checked })}
                />
              </label>
              <div>
                <div className="flex justify-between">
                  <span>Margin Offset</span>
                  <span className="asan-font-mono">{activePage.marginPx ?? 78}px</span>
                </div>
                <input
                  type="range"
                  min={16}
                  max={140}
                  value={activePage.marginPx ?? 78}
                  onChange={(e) => props.onUpdatePage({ marginPx: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
              <div>
                <div className="flex justify-between">
                  <span>Ruling Spacing</span>
                  <span className="asan-font-mono">{activePage.lineSpacing}px</span>
                </div>
                <input
                  type="range"
                  min={14}
                  max={72}
                  value={activePage.lineSpacing}
                  onChange={(e) => props.onUpdatePage({ lineSpacing: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
            </div>
          </RibbonDropdown>

          {(activePage.template === 'graph' ||
            activePage.template === 'isometric' ||
            activePage.template === 'rectangular-dots' ||
            activePage.template === 'blank') && (
            <RibbonDropdown
              id="lattice-opts"
              openId={openDropdown}
              setOpenId={setOpenDropdown}
              label="Calibration & Borders"
              width={270}
            >
              <div className="space-y-2.5 text-xs">
                {activePage.template === 'graph' && (
                  <>
                    <label className="flex items-center justify-between font-medium">
                      <span>Magnetic Grid Intersection Snap</span>
                      <input
                        type="checkbox"
                        checked={Boolean(activePage.magneticGrid)}
                        onChange={(e) => props.onUpdatePage({ magneticGrid: e.target.checked })}
                      />
                    </label>
                    <div>
                      <div className="flex justify-between mb-1">
                        <span>Major Square (cm)</span>
                        <span className="asan-font-mono">{activePage.graphSquareCm ?? 1} cm</span>
                      </div>
                      <input
                        type="range"
                        min={0.25}
                        max={4}
                        step={0.25}
                        value={activePage.graphSquareCm ?? 1}
                        onChange={(e) => props.onUpdatePage({ graphSquareCm: Number(e.target.value) })}
                        className="w-full"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between mb-1">
                        <span>Subdivisions M×M</span>
                        <span className="asan-font-mono">{activePage.graphSubdivisions ?? 5}×</span>
                      </div>
                      <input
                        type="range"
                        min={2}
                        max={20}
                        value={activePage.graphSubdivisions ?? 5}
                        onChange={(e) => props.onUpdatePage({ graphSubdivisions: Number(e.target.value) })}
                        className="w-full"
                      />
                    </div>
                  </>
                )}

                {(activePage.template === 'isometric' || activePage.template === 'rectangular-dots') && (
                  <>
                    <label className="flex items-center justify-between font-medium">
                      <span>Magnetic Dot Snap & Segment Erase</span>
                      <input
                        type="checkbox"
                        checked={Boolean(activePage.magneticGrid)}
                        onChange={(e) => props.onUpdatePage({ magneticGrid: e.target.checked })}
                      />
                    </label>
                    <div>
                      <div className="flex justify-between mb-1">
                        <span>Dot Spacing</span>
                        <span className="asan-font-mono">{activePage.dotDistancePx ?? 24}px</span>
                      </div>
                      <input
                        type="range"
                        min={12}
                        max={96}
                        value={activePage.dotDistancePx ?? 24}
                        onChange={(e) => props.onUpdatePage({ dotDistancePx: Number(e.target.value) })}
                        className="w-full"
                      />
                    </div>
                  </>
                )}

                {activePage.template === 'blank' && (
                  <>
                    <div>
                      <div className="font-medium mb-1">Blank Border Style</div>
                      <select
                        value={activePage.blankPageBorder || 'none'}
                        onChange={(e) =>
                          props.onUpdatePage({ blankPageBorder: e.target.value as BlankPageBorderStyle })
                        }
                        className="w-full border border-slate-300 rounded px-2 py-1"
                      >
                        <option value="none">None</option>
                        <option value="single">Single Line Frame</option>
                        <option value="double">Double Frame</option>
                        <option value="dashed">Dashed Frame</option>
                        <option value="margin-box">Margin Header Box</option>
                        <option value="corner-ticks">Corner Registration Ticks</option>
                      </select>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Border Color</span>
                      <input
                        type="color"
                        value={activePage.blankBorderColor || '#94A3B8'}
                        onChange={(e) => props.onUpdatePage({ blankBorderColor: e.target.value })}
                      />
                    </div>
                    <div>
                      <div className="flex justify-between">
                        <span>Border Inset</span>
                        <span className="asan-font-mono">{activePage.blankBorderInset ?? 28}px</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={72}
                        value={activePage.blankBorderInset ?? 28}
                        onChange={(e) => props.onUpdatePage({ blankBorderInset: Number(e.target.value) })}
                        className="w-full"
                      />
                    </div>
                  </>
                )}
              </div>
            </RibbonDropdown>
          )}

          <RibbonDropdown
            id="page-size"
            openId={openDropdown}
            setOpenId={setOpenDropdown}
            label={`Size: ${(activePage.pagePreset || 'a4').toUpperCase()}`}
            width={260}
          >
            <div className="space-y-1.5 text-xs">
              {PAGE_SIZE_PRESETS.map((sz) => (
                <button
                  key={sz.id}
                  type="button"
                  onClick={() => {
                    if (sz.id !== 'custom') {
                      props.onUpdatePage({
                        pagePreset: sz.id,
                        width: sz.width,
                        height: sz.height,
                      });
                    } else {
                      props.onUpdatePage({ pagePreset: 'custom' });
                    }
                  }}
                  className={`w-full flex justify-between px-2.5 py-1.5 rounded ${
                    activePage.pagePreset === sz.id ? 'bg-blue-50 text-blue-700 font-semibold' : 'hover:bg-slate-100'
                  }`}
                >
                  <span>{sz.label}</span>
                  <span className="asan-font-mono text-[10px] text-slate-500">{sz.dimsLabel}</span>
                </button>
              ))}
              {activePage.pagePreset === 'custom' && (
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200">
                  <label className="text-[11px]">
                    W (px)
                    <input
                      type="number"
                      min={360}
                      max={2400}
                      value={activePage.width}
                      onChange={(e) => props.onUpdatePage({ width: Math.max(360, Number(e.target.value) || 794) })}
                      className="w-full border border-slate-300 rounded px-1.5 py-1 mt-0.5"
                    />
                  </label>
                  <label className="text-[11px]">
                    H (px)
                    <input
                      type="number"
                      min={360}
                      max={3200}
                      value={activePage.height}
                      onChange={(e) => props.onUpdatePage({ height: Math.max(360, Number(e.target.value) || 1123) })}
                      className="w-full border border-slate-300 rounded px-1.5 py-1 mt-0.5"
                    />
                  </label>
                </div>
              )}
            </div>
          </RibbonDropdown>

          <RibbonDropdown
            id="header-footer"
            openId={openDropdown}
            setOpenId={setOpenDropdown}
            label="Page # & Title"
            width={260}
          >
            <div className="space-y-2.5 text-xs">
              <label className="flex items-center justify-between font-medium">
                <span>Show Page Number</span>
                <input
                  type="checkbox"
                  checked={Boolean(activePage.showPageNumber)}
                  onChange={(e) => props.onUpdatePage({ showPageNumber: e.target.checked })}
                />
              </label>
              <select
                value={activePage.pageNumberFormat || 'x-of-y'}
                onChange={(e) => props.onUpdatePage({ pageNumberFormat: e.target.value as PageNumberFormat })}
                className="w-full border border-slate-300 rounded px-2 py-1"
              >
                <option value="x-of-y">Page 1 / N</option>
                <option value="page-x">Page 1</option>
                <option value="number">1</option>
              </select>
              <select
                value={activePage.pageNumberPosition || 'bottom-right'}
                onChange={(e) => props.onUpdatePage({ pageNumberPosition: e.target.value as PageNumberPosition })}
                className="w-full border border-slate-300 rounded px-2 py-1"
              >
                <option value="bottom-right">Bottom Right</option>
                <option value="bottom-center">Bottom Center</option>
                <option value="bottom-left">Bottom Left</option>
                <option value="top-right">Top Right</option>
                <option value="top-left">Top Left</option>
              </select>
              <hr className="border-slate-200" />
              <label className="flex items-center justify-between font-medium">
                <span>Show Notebook Title</span>
                <input
                  type="checkbox"
                  checked={Boolean(activePage.showFileTitle)}
                  onChange={(e) => props.onUpdatePage({ showFileTitle: e.target.checked })}
                />
              </label>
              <select
                value={activePage.fileTitlePosition || 'top-left'}
                onChange={(e) => props.onUpdatePage({ fileTitlePosition: e.target.value as FileTitlePosition })}
                className="w-full border border-slate-300 rounded px-2 py-1"
              >
                <option value="top-left">Top Left</option>
                <option value="top-center">Top Center</option>
                <option value="top-right">Top Right</option>
                <option value="bottom-left">Bottom Left</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  props.onApplyHeaderFooterAll();
                  setOpenDropdown(null);
                }}
                className="w-full py-1.5 rounded bg-blue-600 text-white font-semibold"
              >
                Apply to All Pages
              </button>
            </div>
          </RibbonDropdown>

          <RibbonDropdown
            id="add-sheet"
            openId={openDropdown}
            setOpenId={setOpenDropdown}
            label="Add Sheet"
            icon={<FilePlus2 className="w-3.5 h-3.5" />}
            width={240}
          >
            <div className="space-y-1.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  props.onAddPage(activePage.template, activePage.tint);
                  setOpenDropdown(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded bg-blue-50 text-blue-700 font-semibold flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> + Current Template Page
              </button>
              <button
                type="button"
                onClick={() => {
                  props.onAddInterleafPair();
                  setOpenDropdown(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded bg-emerald-50 text-emerald-700 font-semibold"
              >
                + Interleaf Pair (Blank + Ruled)
              </button>
              <hr className="border-slate-200" />
              {(['ruled', 'graph', 'isometric', 'rectangular-dots', 'blank'] as PaperTemplate[]).map((tpl) => (
                <button
                  key={tpl}
                  type="button"
                  onClick={() => {
                    props.onAddPage(tpl, activePage.tint);
                    setOpenDropdown(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded hover:bg-slate-100 capitalize"
                >
                  + {tpl.replace('-', ' ')} Sheet
                </button>
              ))}
            </div>
          </RibbonDropdown>
        </>
      )}
    </div>
  );
};
