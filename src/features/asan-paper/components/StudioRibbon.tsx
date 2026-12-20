import React, { useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import {
  AlignHorizontalJustifyCenter,
  ChevronDown,
  ClipboardPaste,
  Code2,
  Eraser,
  FilePlus2,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Lock,
  Magnet,
  MousePointer2,
  Pen,
  Play,
  Plus,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Square,
  Table2,
  Trash2,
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
import {
  ConnectorThumbnail,
  DiagramModeThumbnail,
  GeometryInstrumentThumbnail,
  GraphPresetThumbnail,
  PaperTemplateThumbnail,
  PenStylePreviewSvg,
  TablePresetThumbnail,
} from './RibbonThumbnails';
import type { StarterRigKey } from './DiagramPresetPreview';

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

const QUICK_PAPER_TEMPLATES: { id: PaperTemplate; label: string }[] = [
  { id: 'ruled', label: 'Ruled' },
  { id: 'wide-ruled', label: 'Wide' },
  { id: 'graph', label: 'Graph' },
  { id: 'isometric', label: 'Isometric' },
  { id: 'rectangular-dots', label: 'Dot Grid' },
  { id: 'blank', label: 'Blank' },
];

const QUICK_DIAGRAM_IDS = [
  'circle',
  'right-triangle',
  'parallelogram',
  'prism',
  'pulley-incline',
  'lens-convex',
  'circuit-basic',
  'beaker-flame',
];

interface DropdownProps {
  id: string;
  openId: string | null;
  setOpenId: (id: string | null) => void;
  label: string;
  icon?: React.ReactNode;
  width?: number;
  tall?: boolean;
  children: React.ReactNode;
}

const RibbonDropdown: React.FC<DropdownProps> = ({
  id,
  openId,
  setOpenId,
  label,
  icon,
  width = 280,
  tall = true,
  children,
}) => {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const [coords, setCoords] = useState<{ left: number; top: number }>({ left: 12, top: 120 });
  const isOpen = openId === id;

  const toggle = () => {
    if (isOpen) {
      setOpenId(null);
      return;
    }
    const rect = btnRef.current?.getBoundingClientRect();
    if (rect) {
      const clampedLeft = Math.max(8, Math.min(rect.left, window.innerWidth - width - 12));
      const clampedTop = Math.min(window.innerHeight - 180, rect.bottom + 6);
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
        className={
          tall
            ? `px-2.5 py-1 rounded-lg border text-[10.5px] font-medium flex flex-col items-center justify-center gap-1 min-w-[58px] h-[52px] shrink-0 transition-colors ${
                isOpen
                  ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`
            : `h-7 px-2.5 rounded-md border text-[11px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                isOpen
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`
        }
      >
        <span className="inline-flex items-center gap-1">
          {icon}
          <ChevronDown className="w-3 h-3 opacity-60" />
        </span>
        <span className="leading-none">{label}</span>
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
  onInsertCustomRig?: (rig: StarterRigKey) => void;
  onCreateEnclosure?: (kind: 'circuit' | 'pulley-fbd' | 'chemistry') => void;
  onOpenMotionStudio?: () => void;
  canvasAnimPlaying?: boolean;
  onToggleCanvasAnim?: () => void;
  animChannels?: {
    gravityPulley: boolean;
    pendulumSpring: boolean;
    phasorAC: boolean;
    rotate3D: boolean;
    codeblocks: boolean;
  };
  onToggleAnimChannel?: (key: 'gravityPulley' | 'pendulumSpring' | 'phasorAC' | 'rotate3D' | 'codeblocks') => void;
}

const RibbonGroup: React.FC<{ title: string; last?: boolean; children: React.ReactNode }> = ({
  title,
  last = false,
  children,
}) => (
  <div
    className={`flex flex-col justify-between shrink-0 ${
      last ? '' : 'pr-3 border-r border-slate-200/90'
    }`}
  >
    <div className="flex items-center gap-1 min-h-[52px]">{children}</div>
    <span className="text-[9.5px] font-semibold text-center text-slate-400 leading-none pt-1">
      {title}
    </span>
  </div>
);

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

  const tileCls = (active: boolean) =>
    `px-2 py-1 rounded-lg border text-[10.5px] font-medium flex flex-col items-center justify-center gap-1 min-w-[52px] h-[52px] shrink-0 transition-all whitespace-nowrap ${
      active
        ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold shadow-2xs ring-1 ring-blue-500/20'
        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:border-slate-300'
    }`;

  const quickDiagrams = QUICK_DIAGRAM_IDS.map((id) => DIAGRAM_LIBRARY.find((d) => d.id === id)).filter(
    (d): d is DiagramPreset => Boolean(d)
  );
  const featuredDiagrams = quickDiagrams.length >= 4 ? quickDiagrams : DIAGRAM_LIBRARY.slice(0, 6);

  return (
    <div className="min-h-[78px] shrink-0 bg-[#F8FAFC] border-b border-slate-200 z-30 flex items-stretch gap-3 px-3 py-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {activeTab === 'ink' && (
        <>
          <RibbonGroup title="Active Tools">
            <button type="button" onClick={() => props.onSelectTool('select')} className={tileCls(activeTool === 'select')}>
              <MousePointer2 className="w-4 h-4" />
              <span>Select</span>
            </button>
            <button type="button" onClick={() => props.onSelectTool('pen')} className={tileCls(activeTool === 'pen')}>
              <Pen className="w-4 h-4" />
              <span>Pen</span>
            </button>
            <button type="button" onClick={() => props.onSelectTool('laser')} className={tileCls(activeTool === 'laser')}>
              <Sparkles className="w-4 h-4 text-rose-500" />
              <span>Laser</span>
            </button>
            <button type="button" onClick={() => props.onSelectTool('eraser-stroke')} className={tileCls(activeTool === 'eraser-stroke')}>
              <Eraser className="w-4 h-4 text-amber-600" />
              <span>Stroke Del</span>
            </button>
            <button type="button" onClick={() => props.onSelectTool('eraser-point')} className={tileCls(activeTool === 'eraser-point')}>
              <Eraser className="w-4 h-4 text-slate-500" />
              <span>Point Del</span>
            </button>
            <button type="button" onClick={() => props.onSelectTool('text')} className={tileCls(activeTool === 'text')}>
              <Type className="w-4 h-4 text-indigo-600" />
              <span>Text</span>
            </button>
          </RibbonGroup>

          <RibbonGroup title="Pen Style Gallery">
            {(['ballpoint', 'fountain', 'pencil', 'highlighter', 'rainbow'] as PenType[]).map((pt) => {
              const selected = props.penType === pt && (activeTool === 'pen' || activeTool === 'select');
              return (
                <button
                  key={pt}
                  type="button"
                  onClick={() => {
                    props.onChangePenType(pt);
                    props.onSelectTool('pen');
                  }}
                  className={tileCls(selected)}
                >
                  <PenStylePreviewSvg penType={pt} color={props.inkColor} compact />
                  <span className="capitalize">{pt}</span>
                </button>
              );
            })}
          </RibbonGroup>

          <RibbonGroup title="Ink Color, Size & Snap">
            <div className="flex flex-col justify-center gap-1 h-[52px] px-1">
              <div className="flex items-center gap-1">
                {DEFAULT_INK_PALETTE.slice(0, 7).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => props.onChangeInkColor(c)}
                    style={{ backgroundColor: c }}
                    title={`Select color ${c}`}
                    className={`w-5 h-5 rounded-full border transition-transform hover:scale-110 ${
                      props.inkColor === c ? 'border-blue-600 ring-2 ring-blue-300 scale-110' : 'border-slate-300'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="range"
                  min={1}
                  max={16}
                  step={0.5}
                  value={props.inkWidth}
                  onChange={(e) => props.onChangeInkWidth(Number(e.target.value))}
                  className="w-20 h-1.5 accent-blue-600"
                  title="Stroke Width"
                />
                <span className="text-[10px] asan-font-mono font-semibold text-slate-600 w-7">
                  {props.inkWidth}px
                </span>
              </div>
            </div>

            <RibbonDropdown
              id="ink-color"
              openId={openDropdown}
              setOpenId={setOpenDropdown}
              label="Palette"
              icon={
                <span
                  className="w-4 h-4 rounded-full border border-slate-400"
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
                className={tileCls(props.autoSmoothInk)}
              >
                <Wand2 className={`w-4 h-4 ${props.autoSmoothInk ? 'text-emerald-600' : 'text-slate-600'}`} />
                <span>Auto-Shape</span>
              </button>
            </FeatureTooltip>
          </RibbonGroup>

          <RibbonGroup title="Eraser, Laser & Reset" last>
            <div className="flex flex-col justify-center gap-1 h-[52px] px-2 rounded-lg border border-slate-200 bg-white">
              <div className="flex items-center justify-between text-[10px] text-slate-600">
                <span>Eraser Size</span>
                <span className="asan-font-mono font-semibold">{props.eraserWidth}px</span>
              </div>
              <input
                type="range"
                min={6}
                max={44}
                value={props.eraserWidth}
                onChange={(e) => props.onChangeEraserWidth(Number(e.target.value))}
                className="w-20 h-1.5 accent-blue-600"
              />
            </div>

            <RibbonDropdown
              id="laser-opts"
              openId={openDropdown}
              setOpenId={setOpenDropdown}
              label={`Laser: ${props.laserMode}`}
              icon={<Sparkles className="w-4 h-4 text-rose-500" />}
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
              className="px-2.5 py-1 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-[10.5px] font-semibold flex flex-col items-center justify-center gap-1 min-w-[54px] h-[52px] shrink-0"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear Ink</span>
            </button>
          </RibbonGroup>
        </>
      )}

      {activeTab === 'geometry' && (
        <>
          <RibbonGroup title="Drafting Instruments">
            <button
              type="button"
              onClick={() =>
                props.onChangeGeometryTools({
                  ...props.geometryTools,
                  ruler: { ...props.geometryTools.ruler, visible: !props.geometryTools.ruler.visible },
                })
              }
              className={tileCls(props.geometryTools.ruler.visible)}
            >
              <GeometryInstrumentThumbnail kind="ruler" active={props.geometryTools.ruler.visible} />
              <span>Ruler</span>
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
              className={tileCls(props.geometryTools.protractor.visible)}
            >
              <GeometryInstrumentThumbnail kind="protractor" active={props.geometryTools.protractor.visible} />
              <span>Protractor</span>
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
              className={tileCls(props.geometryTools.setSquare.visible)}
            >
              <GeometryInstrumentThumbnail kind="set45" active={props.geometryTools.setSquare.visible} />
              <span>45° Set Sq</span>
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
              className={tileCls(props.geometryTools.setSquare3060.visible)}
            >
              <GeometryInstrumentThumbnail kind="set3060" active={props.geometryTools.setSquare3060.visible} />
              <span>30°-60° Sq</span>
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
              className={tileCls(props.geometryTools.compass.visible)}
            >
              <GeometryInstrumentThumbnail kind="compass" active={props.geometryTools.compass.visible} />
              <span>Compass</span>
            </button>
          </RibbonGroup>

          <RibbonGroup title="Compass Pivot & Ink Barriers" last>
            <button
              type="button"
              onClick={props.onToggleSetCenterMode}
              className={tileCls(props.setCenterMode)}
            >
              <svg viewBox="0 0 28 20" className="w-7 h-5">
                <circle cx="14" cy="10" r="6" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 1.5" />
                <circle cx="14" cy="10" r="2.2" fill="currentColor" />
              </svg>
              <span>Set Pivot</span>
            </button>

            <button
              type="button"
              onClick={toggleLockAll}
              className={tileCls(Boolean(allToolsLocked))}
            >
              {allToolsLocked ? <Lock className="w-4 h-4 text-blue-700" /> : <Unlock className="w-4 h-4 text-slate-600" />}
              <span>{allToolsLocked ? 'Locked' : 'Lock Barriers'}</span>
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
                className={tileCls(props.geometryTools.snapToEndpoints)}
              >
                <Magnet className={`w-4 h-4 ${props.geometryTools.snapToEndpoints ? 'text-emerald-600' : 'text-slate-600'}`} />
                <span>Snap Pts</span>
              </button>
            </FeatureTooltip>

            <button
              type="button"
              onClick={props.onToggleWritingBox}
              className={tileCls(props.showWritingBox)}
            >
              <Layers className="w-4 h-4 text-indigo-600" />
              <span>Stylus Box</span>
            </button>
          </RibbonGroup>
        </>
      )}

      {activeTab === 'shapes' && (
        <>
          <RibbonGroup title="Shape Fill Mode">
            {(['solid', 'hollow', 'margin'] as DiagramStyleMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => props.onChangeDefaultShapeMode(m)}
                className={tileCls(props.defaultShapeMode === m)}
              >
                <DiagramModeThumbnail
                  mode={m}
                  stroke={props.defaultShapeStroke}
                  fill={props.defaultShapeFill}
                />
                <span className="capitalize">{m}</span>
              </button>
            ))}

            <RibbonDropdown
              id="shape-style"
              openId={openDropdown}
              setOpenId={setOpenDropdown}
              label="Colors"
              icon={<SlidersHorizontal className="w-4 h-4 text-blue-600" />}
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
          </RibbonGroup>

          <RibbonGroup title="Quick Insert & 65+ Diagram Library">
            {featuredDiagrams.slice(0, 6).map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => props.onInsertDiagram(d)}
                className={tileCls(false)}
                title={`${d.title} (${d.examScope})`}
              >
                <Shapes className="w-4 h-4 text-blue-600" />
                <span className="max-w-[66px] truncate">{d.title.split(' ')[0]}</span>
              </button>
            ))}

            <RibbonDropdown
              id="diagrams-gallery"
              openId={openDropdown}
              setOpenId={setOpenDropdown}
              label="All 65+"
              icon={<Shapes className="w-4 h-4 text-indigo-600" />}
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
          </RibbonGroup>

          <RibbonGroup title="Connectors & Strings">
            {(['wire', 'string', 'spring', 'tube'] as ConnectorKind[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => props.onStartConnectKind(k)}
                className={tileCls(activeTool === 'connect' && props.connectKind === k)}
              >
                <ConnectorThumbnail kind={k} />
                <span className="capitalize">{k}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={props.onAlignMechStringsOrtho}
              className={tileCls(false)}
              title="Auto V/H Align Mechanical Strings"
            >
              <AlignHorizontalJustifyCenter className="w-4 h-4 text-emerald-600" />
              <span>V/H Align</span>
            </button>
          </RibbonGroup>

          <RibbonGroup title="Nodes & Custom Rigs">
            {props.onCreateEnclosure && (
              <>
                <button
                  type="button"
                  onClick={() => props.onCreateEnclosure?.('pulley-fbd')}
                  className="px-2.5 py-1 rounded-lg border border-blue-300 bg-blue-50 hover:bg-blue-100 text-blue-800 text-[10.5px] font-bold flex flex-col items-center justify-center gap-1 min-w-[72px] h-[52px] shrink-0 transition-colors"
                  title="Open Node-Based FBD / Circuit / Pulley Builder Modal"
                >
                  <Waypoints className="w-4 h-4 text-blue-600" />
                  <span className="leading-none">Build FBD</span>
                </button>
                <button
                  type="button"
                  onClick={() => props.onCreateEnclosure?.('chemistry')}
                  className="px-2.5 py-1 rounded-lg border border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-800 text-[10.5px] font-bold flex flex-col items-center justify-center gap-1 min-w-[74px] h-[52px] shrink-0 transition-colors"
                  title="Open Chemistry Apparatus Builder Modal"
                >
                  <Sparkles className="w-4 h-4 text-teal-600" />
                  <span className="leading-none">Chem Lab</span>
                </button>
              </>
            )}
            <RibbonDropdown
              id="custom-nodes"
              openId={openDropdown}
              setOpenId={setOpenDropdown}
              label="Nodes"
              icon={<Plus className="w-4 h-4 text-amber-600" />}
              width={290}
            >
              <div className="space-y-2.5 text-xs">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">
                    Circuit Nodes & Parts
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {[
                      'elec-node',
                      'elec-ground',
                      'elec-battery',
                      'elec-dc-source',
                      'elec-ac-source',
                      'elec-resistor',
                      'elec-capacitor',
                      'elec-coil',
                      'elec-transformer',
                      'elec-diode-sym',
                      'elec-led',
                      'elec-zener',
                      'elec-npn',
                      'elec-opamp',
                      'elec-switch',
                      'elec-pushbutton',
                      'elec-relay',
                      'elec-fuse',
                      'elec-gate-and',
                      'elec-gate-or',
                      'elec-gate-not',
                      'elec-antenna',
                    ].map((id) => {
                      const d = DIAGRAM_LIBRARY.find((item) => item.id === id);
                      if (!d) return null;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            props.onInsertDiagram(d);
                            setOpenDropdown(null);
                          }}
                          className="text-left px-2 py-1.5 rounded-lg border border-slate-200 hover:border-amber-400 hover:bg-amber-50/60 font-medium truncate"
                        >
                          {d.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">
                    Pulley &amp; Mechanics Nodes
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {[
                      'mech-anchor',
                      'mech-knot',
                      'mech-fixed-support',
                      'mech-pulley',
                      'mech-weight',
                      'mech-mass-multi',
                      'mech-spring',
                      'mech-wedge',
                      'mech-inclined-plane',
                      'mech-rod',
                    ].map((id) => {
                      const d = DIAGRAM_LIBRARY.find((item) => item.id === id);
                      if (!d) return null;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            props.onInsertDiagram(d);
                            setOpenDropdown(null);
                          }}
                          className="text-left px-2 py-1.5 rounded-lg border border-slate-200 hover:border-rose-400 hover:bg-rose-50/60 font-medium truncate"
                        >
                          {d.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">
                    Chemistry Apparatus Nodes
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {[
                      'chem-retort-stand',
                      'chem-bunsen-burner',
                      'chem-tripod-gauze',
                      'titration-burette',
                      'conical-flask',
                      'round-bottom-flask',
                      'chem-liebig-condenser',
                      'chem-separating-funnel',
                      'chem-boiling-tube',
                      'chem-gas-jar',
                    ].map((id) => {
                      const d = DIAGRAM_LIBRARY.find((item) => item.id === id);
                      if (!d) return null;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            props.onInsertDiagram(d);
                            setOpenDropdown(null);
                          }}
                          className="text-left px-2 py-1.5 rounded-lg border border-slate-200 hover:border-teal-400 hover:bg-teal-50/60 font-medium truncate"
                        >
                          {d.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
                {(props.onInsertCustomRig || props.onCreateEnclosure) && (
                  <div className="border-t border-slate-200 pt-2">
                    <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">
                      Enclosed Drawings (Google Docs Style)
                    </div>
                    <div className="space-y-1">
                      {props.onCreateEnclosure && (
                        <div className="grid grid-cols-3 gap-1 pb-1">
                          <button
                            type="button"
                            onClick={() => {
                              props.onCreateEnclosure?.('pulley-fbd');
                              setOpenDropdown(null);
                            }}
                            className="px-1.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold text-center"
                          >
                            + Pulley
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              props.onCreateEnclosure?.('circuit');
                              setOpenDropdown(null);
                            }}
                            className="px-1.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-bold text-center"
                          >
                            + Circuit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              props.onCreateEnclosure?.('chemistry');
                              setOpenDropdown(null);
                            }}
                            className="px-1.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-bold text-center"
                          >
                            + Chem
                          </button>
                        </div>
                      )}
                      {props.onInsertCustomRig && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              props.onInsertCustomRig?.('circuit');
                              setOpenDropdown(null);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold"
                          >
                            + Enclosed Circuit Node Loop
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              props.onInsertCustomRig?.('atwood');
                              setOpenDropdown(null);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-900 font-semibold"
                          >
                            + Enclosed Atwood Pulley System
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              props.onInsertCustomRig?.('compound');
                              setOpenDropdown(null);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-semibold"
                          >
                            + Enclosed Compound Pulley Rig
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              props.onInsertCustomRig?.('inclined-plane');
                              setOpenDropdown(null);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-900 font-semibold"
                          >
                            + Enclosed Inclined Plane &amp; Pulley
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              props.onInsertCustomRig?.('pendulum-phasor');
                              setOpenDropdown(null);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg bg-fuchsia-50 hover:bg-fuchsia-100 text-fuchsia-900 font-semibold"
                          >
                            + Enclosed Pendulum ↔ Phasor Sync Pair
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              props.onInsertCustomRig?.('chem-titration');
                              setOpenDropdown(null);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-900 font-semibold"
                          >
                            + Acid-Base Titration Setup
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              props.onInsertCustomRig?.('chem-distillation');
                              setOpenDropdown(null);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg bg-cyan-50 hover:bg-cyan-100 text-cyan-900 font-semibold"
                          >
                            + Liebig Distillation Setup
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              props.onInsertCustomRig?.('chem-gas');
                              setOpenDropdown(null);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-900 font-semibold"
                          >
                            + Gas Collection (Water Trough)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              props.onInsertCustomRig?.('chem-heating');
                              setOpenDropdown(null);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-900 font-semibold"
                          >
                            + Heating &amp; Reflux Setup
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </RibbonDropdown>
          </RibbonGroup>

          <RibbonGroup title="Motion & GIF" last>
            <RibbonDropdown
              id="motion-paths"
              openId={openDropdown}
              setOpenId={setOpenDropdown}
              label="Curve Paths"
              icon={<Waypoints className="w-4 h-4 text-violet-600" />}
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
            <button
              type="button"
              onClick={props.onTogglePickPathMode}
              className={tileCls(props.pickPathMode)}
            >
              <Waypoints className="w-4 h-4 text-blue-600" />
              <span>Pick Path</span>
            </button>
            {props.onOpenMotionStudio && (
              <button
                type="button"
                onClick={props.onOpenMotionStudio}
                className="px-2.5 py-1 rounded-lg border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10.5px] font-bold flex flex-col items-center justify-center gap-1 min-w-[66px] h-[52px] shrink-0 transition-colors"
                title="Open Codeblocks Motion Studio (Animate diagrams, save PNG / Motion GIF & direct share)"
              >
                <span className="inline-flex items-center gap-0.5">
                  <Code2 className="w-3.5 h-3.5" />
                  <Film className="w-3.5 h-3.5" />
                </span>
                <span className="leading-none">Animate</span>
              </button>
            )}
          </RibbonGroup>
        </>
      )}

      {activeTab === 'data' && (
        <>
          <RibbonGroup title="Data Tables">
            {TABLE_PRESETS.map((tp) => (
              <button
                key={tp.id}
                type="button"
                onClick={() => props.onInsertTable(tp.id)}
                className={tileCls(false)}
                title={tp.label}
              >
                <TablePresetThumbnail headerBg={tp.data.headerBg || '#1D4ED8'} />
                <span>{tp.id === 'physics-observations' ? 'Physics' : tp.id === 'trigonometry-values' ? 'Trig' : tp.id === 'comparison-matrix' ? 'Compare' : '4×4 Grid'}</span>
              </button>
            ))}
          </RibbonGroup>

          <RibbonGroup title="2D & 3D Graphs">
            {GRAPH_PRESETS.map((gp) => (
              <button
                key={gp.id}
                type="button"
                onClick={() => props.onInsertGraph(gp.id)}
                className={tileCls(false)}
                title={gp.label}
              >
                <GraphPresetThumbnail
                  is3D={gp.is3D}
                  kind={
                    gp.id === 'linear-ohms-law'
                      ? 'scatter'
                      : gp.id === 'trig-sine-wave'
                      ? 'wave'
                      : gp.id === 'helix3d-parametric'
                      ? 'helix'
                      : gp.is3D
                      ? 'surface'
                      : 'curve'
                  }
                />
                <span>
                  {gp.id === 'quadratic-parabola'
                    ? 'Parabola'
                    : gp.id === 'linear-ohms-law'
                    ? 'Ohm Fit'
                    : gp.id === 'trig-sine-wave'
                    ? 'Sine/Cos'
                    : gp.id === 'implicit-circle-hyperbola'
                    ? 'Conics'
                    : gp.id === 'surface3d-ripple'
                    ? '3D Wave'
                    : gp.id === 'helix3d-parametric'
                    ? '3D Helix'
                    : '3D Vectors'}
                </span>
              </button>
            ))}
          </RibbonGroup>

          <RibbonGroup title="Text & Math Symbols" last>
            <button
              type="button"
              onClick={() => props.onInsertTextBox()}
              className={tileCls(false)}
            >
              <Type className="w-4 h-4 text-blue-600" />
              <span>Text Box</span>
            </button>
            <div className="grid grid-cols-6 gap-0.5 bg-white border border-slate-200 rounded-lg p-1 h-[52px]">
              {MATH_SYMBOLS.slice(0, 12).map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => props.onInsertMathSymbol(sym)}
                  className="w-5 h-5 rounded hover:bg-blue-50 text-[11px] font-medium text-slate-800 flex items-center justify-center"
                >
                  {sym}
                </button>
              ))}
            </div>
          </RibbonGroup>
        </>
      )}

      {activeTab === 'insert' && (
        <>
          <RibbonGroup title="Blocks, Images & PDF Printouts">
            <button type="button" onClick={() => props.onInsertTextBox()} className={tileCls(false)}>
              <Type className="w-4 h-4 text-indigo-600" />
              <span>Add Text Box</span>
            </button>
            <button type="button" onClick={props.onTriggerImageUpload} className={tileCls(false)}>
              <ImageIcon className="w-4 h-4 text-emerald-600" />
              <span>Insert Image</span>
            </button>
            <button
              type="button"
              onClick={props.onTriggerPrintoutUpload}
              className="px-2.5 py-1 rounded-lg border border-blue-300 bg-blue-50 hover:bg-blue-100 text-blue-700 text-[10.5px] font-semibold flex flex-col items-center justify-center gap-1 min-w-[92px] h-[52px] shrink-0"
            >
              <FileText className="w-4 h-4" />
              <span>Append Printout</span>
            </button>
            <button type="button" onClick={props.onPasteClipboard} className={tileCls(false)}>
              <ClipboardPaste className="w-4 h-4 text-amber-600" />
              <span>Paste (Ctrl+V)</span>
            </button>
          </RibbonGroup>

          <RibbonGroup title="Quick Notebook Layouts">
            <button
              type="button"
              onClick={() => props.onInsertTable('blank-4x4')}
              className={tileCls(false)}
            >
              <Table2 className="w-4 h-4 text-blue-600" />
              <span>4×4 Table</span>
            </button>
            <button
              type="button"
              onClick={() => props.onInsertGraph('quadratic-parabola')}
              className={tileCls(false)}
            >
              <GraphPresetThumbnail kind="curve" />
              <span>2D Graph</span>
            </button>
            <button
              type="button"
              onClick={props.onAddInterleafPair}
              className={tileCls(false)}
            >
              <FilePlus2 className="w-4 h-4 text-emerald-600" />
              <span>+ Interleaf Pair</span>
            </button>
          </RibbonGroup>

          <RibbonGroup title="Animation & Motion" last>
            {props.onToggleCanvasAnim && (
              <button
                type="button"
                onClick={props.onToggleCanvasAnim}
                className={`px-3 py-1 rounded-lg border text-[10.5px] font-bold flex flex-col items-center justify-center gap-1 min-w-[88px] h-[52px] shrink-0 transition-colors cursor-pointer ${
                  props.canvasAnimPlaying
                    ? 'border-rose-400 bg-rose-50 hover:bg-rose-100 text-rose-700'
                    : 'border-emerald-400 bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
                }`}
                title="Play or stop live animation directly on the canvas"
              >
                {props.canvasAnimPlaying ? (
                  <Square className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current" />
                )}
                <span className="leading-none">
                  {props.canvasAnimPlaying ? 'Stop Anim' : 'Play Animation'}
                </span>
              </button>
            )}
            {props.animChannels && props.onToggleAnimChannel && (
              <div className="grid grid-cols-3 gap-1 h-[52px] content-center px-1 border border-slate-200 rounded-lg bg-white">
                {(
                  [
                    { key: 'gravityPulley', label: 'Pulley/g' },
                    { key: 'pendulumSpring', label: 'Pend/Spr' },
                    { key: 'phasorAC', label: 'Phasor/AC' },
                    { key: 'rotate3D', label: '3D Orbit' },
                    { key: 'codeblocks', label: 'Code' },
                  ] as const
                ).map((item) => {
                  const on = props.animChannels![item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => props.onToggleAnimChannel!(item.key)}
                      title={`Toggle ${item.label} animation individually`}
                      className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold border transition-colors cursor-pointer ${
                        on
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-800'
                          : 'border-slate-200 bg-slate-50 text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            )}
            {props.onOpenMotionStudio && (
              <button
                type="button"
                onClick={props.onOpenMotionStudio}
                className="px-2.5 py-1 rounded-lg border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10.5px] font-bold flex flex-col items-center justify-center gap-1 min-w-[78px] h-[52px] shrink-0 transition-colors cursor-pointer"
                title="Open Codeblocks Motion Studio (Edit animation, export moving GIF / PNG & share)"
              >
                <span className="inline-flex items-center gap-0.5">
                  <Code2 className="w-3.5 h-3.5" />
                  <Film className="w-3.5 h-3.5" />
                </span>
                <span className="leading-none">Motion Studio</span>
              </button>
            )}
          </RibbonGroup>
        </>
      )}

      {activeTab === 'paper' && (
        <>
          <RibbonGroup title="Paper Template Thumbnails">
            {QUICK_PAPER_TEMPLATES.map((tpl) => {
              const isCurr = activePage.template === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() =>
                    props.onUpdatePage({
                      template: tpl.id,
                      showMargin: tpl.id === 'ruled' || tpl.id === 'wide-ruled',
                      magneticGrid:
                        tpl.id === 'isometric' || tpl.id === 'rectangular-dots' || tpl.id === 'graph',
                    })
                  }
                  className={tileCls(isCurr)}
                >
                  <PaperTemplateThumbnail template={tpl.id} compact />
                  <span>{tpl.label}</span>
                </button>
              );
            })}
          </RibbonGroup>

          <RibbonGroup title="Tint, Ruling & Borders">
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg border border-slate-200 bg-white h-[52px]">
              {(Object.keys(PAPER_TINT_PALETTES) as PaperTint[]).slice(0, 6).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => props.onUpdatePage({ tint: t })}
                  title={PAPER_TINT_PALETTES[t].label}
                  style={{ backgroundColor: PAPER_TINT_PALETTES[t].bg }}
                  className={`w-5 h-5 rounded border ${
                    activePage.tint === t ? 'border-blue-600 ring-2 ring-blue-300' : 'border-slate-300'
                  }`}
                />
              ))}
            </div>

            <RibbonDropdown
              id="paper-tint"
              openId={openDropdown}
              setOpenId={setOpenDropdown}
              label="Lines & Spacing"
              icon={<SlidersHorizontal className="w-4 h-4 text-slate-700" />}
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
                label="Snap & Frame"
                icon={<Magnet className="w-4 h-4 text-emerald-600" />}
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
                        <span>Magnetic Dot Snap &amp; Segment Erase</span>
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
          </RibbonGroup>

          <RibbonGroup title="Size & Pages" last>
            <RibbonDropdown
              id="page-size"
              openId={openDropdown}
              setOpenId={setOpenDropdown}
              label={(activePage.pagePreset || 'a4').toUpperCase()}
              icon={<FileText className="w-4 h-4 text-blue-600" />}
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
              label="Page # / Title"
              icon={<Type className="w-4 h-4 text-slate-700" />}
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

            <button
              type="button"
              onClick={() => props.onAddPage(activePage.template, activePage.tint)}
              className={tileCls(false)}
            >
              <Plus className="w-4 h-4 text-blue-600" />
              <span>+ Sheet</span>
            </button>

            <RibbonDropdown
              id="add-sheet"
              openId={openDropdown}
              setOpenId={setOpenDropdown}
              label="More Sheets"
              icon={<FilePlus2 className="w-4 h-4 text-emerald-600" />}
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
          </RibbonGroup>
        </>
      )}
    </div>
  );
};
