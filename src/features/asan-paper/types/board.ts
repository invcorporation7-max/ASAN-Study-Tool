export const A4_WIDTH = 794;
export const A4_HEIGHT = 1123;
export const PX_PER_CM = 37.7952755906;

export type PenType = 'ballpoint' | 'fountain' | 'pencil' | 'highlighter' | 'rainbow' | 'laser';
export type LaserMode = 'fade' | 'hold-dim' | 'permanent';

export type ActiveTool =
  | 'select'
  | 'pen'
  | 'laser'
  | 'eraser-stroke'
  | 'eraser-point'
  | 'text'
  | 'pan'
  | 'connect';

export type PaperTemplate =
  | 'ruled'
  | 'wide-ruled'
  | 'graph'
  | 'isometric'
  | 'rectangular-dots'
  | 'blank';

export type PageSizePresetId =
  | 'a4'
  | 'a3'
  | 'a5'
  | 'letter'
  | 'legal'
  | 'square'
  | 'a4-landscape'
  | 'custom';

export interface PageSizePreset {
  id: PageSizePresetId;
  label: string;
  width: number;
  height: number;
  dimsLabel: string;
}

export const PAGE_SIZE_PRESETS: PageSizePreset[] = [
  { id: 'a4', label: 'A4 (Default)', width: 794, height: 1123, dimsLabel: '21.0 × 29.7 cm' },
  { id: 'a3', label: 'A3', width: 1123, height: 1587, dimsLabel: '29.7 × 42.0 cm' },
  { id: 'a5', label: 'A5', width: 559, height: 794, dimsLabel: '14.8 × 21.0 cm' },
  { id: 'letter', label: 'US Letter', width: 816, height: 1056, dimsLabel: '8.5 × 11 in' },
  { id: 'legal', label: 'US Legal', width: 816, height: 1344, dimsLabel: '8.5 × 14 in' },
  { id: 'square', label: 'Square 1:1', width: 900, height: 900, dimsLabel: '23.8 × 23.8 cm' },
  { id: 'a4-landscape', label: 'A4 Landscape', width: 1123, height: 794, dimsLabel: '29.7 × 21.0 cm' },
  { id: 'custom', label: 'Custom Size', width: 794, height: 1123, dimsLabel: 'User Defined' },
];

export type BlankPageBorderStyle = 'none' | 'single' | 'double' | 'dashed' | 'margin-box' | 'corner-ticks';
export type PageNumberPosition = 'bottom-right' | 'bottom-center' | 'bottom-left' | 'top-right' | 'top-left';
export type PageNumberFormat = 'x-of-y' | 'page-x' | 'number';
export type FileTitlePosition = 'top-left' | 'top-center' | 'top-right' | 'bottom-left';
export type PaperTint = 'pure-white' | 'ivory' | 'warm-cream' | 'blueprint' | 'chalk-dark' | 'custom';
export type DiagramStyleMode = 'solid' | 'hollow' | 'margin';
export type DiagramCategory =
  | 'all'
  | 'geometry-2d'
  | 'geometry-3d'
  | 'physics-optics'
  | 'physics-fbd'
  | 'mechanics-parts'
  | 'circuits'
  | 'chemistry'
  | 'biology';

export type InkToolTab = 'ink' | 'geometry' | 'shapes' | 'data' | 'tables' | 'insert' | 'paper';
export type PageViewMode = 'single' | 'lr' | 'vertical';
export type SideDrawerTab = 'library' | 'inspector' | 'selection' | 'pages';

export interface StrokePoint {
  x: number;
  y: number;
  p?: number;
  t?: number;
}

export interface Stroke {
  id: string;
  penType: Exclude<PenType, 'laser'>;
  color: string;
  width: number;
  opacity: number;
  points: StrokePoint[];
  straightSegments?: boolean;
  isGeometric?: boolean;
  authorId?: string;
}

export interface LaserTrail {
  id: string;
  color: string;
  points: StrokePoint[];
  createdAt: number;
  mode?: LaserMode;
  isHolding?: boolean;
  releasedAt?: number;
}

export interface DiagramLabel {
  id: string;
  text: string;
  rx: number;
  ry: number;
  anchor?: 'start' | 'middle' | 'end';
}

export interface DiagramDimension {
  id: string;
  name: string;
  symbol: string;
  value: number;
  unit: string;
  visible: boolean;
}

export type ParameterControlType = 'slider' | 'dial' | 'toggle' | 'choice';

export interface SetupParameterDef {
  key: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  control: ParameterControlType;
  choices?: { value: number; label: string }[];
  description?: string;
}

export interface ElementMotionLink {
  pathId: string;
  progress: number;
  alignTangent: boolean;
  offsetX?: number;
  offsetY?: number;
  initialPos?: { x: number; y: number; rotation?: number };
  finalPos?: { x: number; y: number; rotation?: number };
  useInitialFinal?: boolean;
}

export interface BaseElement {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  locked: boolean;
  visible?: boolean;
  aboveInk?: boolean;
  lockAspectRatio?: boolean;
  motionLink?: ElementMotionLink;
}

export interface TextElement extends BaseElement {
  type: 'text';
  content: string;
  fontSize: number;
  fontFamily: 'sans' | 'serif' | 'mono';
  color: string;
  backgroundColor: string;
  align: 'left' | 'center' | 'right';
  bold: boolean;
  italic: boolean;
  autoFitText?: boolean;
}

export type CellAlign = 'left' | 'center' | 'right';
export type TableCellStyleScope = 'cell' | 'row' | 'col';

export interface TableCellStyle {
  bgColor?: string;
  bgOpacity?: number;
  textColor?: string;
  bold?: boolean;
  italic?: boolean;
  align?: CellAlign;
}

export interface TableMerge {
  row: number;
  col: number;
  rowSpan: number;
  colSpan: number;
}

export interface TableElement extends BaseElement {
  type: 'table';
  title?: string;
  rows: string[][];
  hasHeader: boolean;
  striped: boolean;
  cellAlign?: CellAlign;
  borderColor: string;
  headerBg: string;
  headerTextColor: string;
  bodyBg: string;
  textColor: string;
  fontSize: number;
  cellPadding?: number;
  borderWidth?: number;
  showSummaryRow: 'none' | 'mean' | 'sum';
  enableFormulas?: boolean;
  merges?: TableMerge[];
  cellStyles?: Record<string, TableCellStyle>;
}

export type GraphType =
  | 'cartesian'
  | 'scatter'
  | 'bar'
  | 'implicit'
  | 'surface3d'
  | 'parametric3d'
  | 'scatter3d';
export type Graph3DColorMap = 'ocean' | 'viridis' | 'thermal' | 'sunset' | 'wireframe';

export interface GraphEquation {
  id: string;
  expr: string;
  kind?: 'explicit' | 'implicit';
  color: string;
  visible: boolean;
  label?: string;
}

export interface GraphPoint {
  id: string;
  x: number;
  y: number;
  z?: number;
  label?: string;
}

export interface GraphElement extends BaseElement {
  type: 'graph';
  title: string;
  graphType: GraphType;
  xLabel: string;
  yLabel: string;
  zLabel?: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  zMin?: number;
  zMax?: number;
  showGrid: boolean;
  showAxisNumbers: boolean;
  showZeroAxes?: boolean;
  showBestFitLine: boolean;
  equations: GraphEquation[];
  points: GraphPoint[];
  connectPoints: 'none' | 'line';
  pointColor: string;
  surfaceExpr?: string;
  parametricX?: string;
  parametricY?: string;
  parametricZ?: string;
  tMin?: number;
  tMax?: number;
  azimuth?: number;
  elevation?: number;
  colorMap?: Graph3DColorMap;
  gridSteps?: number;
  showWireframe?: boolean;
  showDropLines?: boolean;
}

export interface ImageCrop {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageElement extends BaseElement {
  type: 'image';
  src: string;
  naturalWidth: number;
  naturalHeight: number;
  name?: string;
  crop?: ImageCrop;
  borderStyle?: 'none' | 'solid' | 'double' | 'dashed' | 'dotted';
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
  imagePadding?: number;
  captionPosition?: 'off' | 'below' | 'above';
  captionText?: string;
  captionHeight?: number;
  captionFontSize?: number;
  captionAlign?: 'left' | 'center' | 'right';
  captionTextColor?: string;
  captionBgColor?: string;
}

export interface PhasorPoint {
  id: string;
  label: string;
  angleDeg: number;
  magnitude: number;
  color: string;
  visible?: boolean;
}

export interface PhasorCustomLabels {
  title?: string;
  vr?: string;
  vl?: string;
  vc?: string;
  resultant?: string;
  current?: string;
  axisX?: string;
  axisY?: string;
  projection?: string;
  negAmp?: string;
  posAmp?: string;
  origin?: string;
}

export interface ShapeElement extends BaseElement {
  type: 'shape';
  shapeId: string;
  category: Exclude<DiagramCategory, 'all'>;
  title: string;
  styleMode: DiagramStyleMode;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  lineStyle: 'solid' | 'dashed' | 'dotted';
  showLabels: boolean;
  showDimensions: boolean;
  labels: DiagramLabel[];
  dimensions: DiagramDimension[];
  params?: Record<string, number>;
  /** Phasor display style: rotating circular vector diagram, linear SHM track, or side-by-side both */
  phasorMode?: 'circular' | 'linear' | 'both';
  /** Custom editable labels displayed on the phasor diagram */
  phasorCustomLabels?: PhasorCustomLabels;
  /** User-editable named points/markers plotted on the circular and/or linear phasor */
  phasorPoints?: PhasorPoint[];
  /** Optional ID of partner shape (e.g. phasor-diagram ↔ fbd-pendulum) for bidirectional sync */
  syncTargetId?: string;
  /** Optional list of multiple partner IDs so one phasor can drive multiple pendulums simultaneously */
  syncTargetIds?: string[];
  syncEnabled?: boolean;
  /** Swing/oscillation amplitude used when driven by a linked phasor (e.g. degrees for pendulum, cm for spring) */
  syncAmplitude?: number;
  /** Phase offset in degrees (0 = sin, 90 = cos) */
  syncPhaseOffsetDeg?: number;
  /** Independent oscillation speed multiplier (e.g. 1 = 1x, 1.5 = faster pendulum) */
  syncSpeed?: number;
  /** User customization: dragging directly on this phasor/pendulum edits phase and synced pendulums instead of moving box */
  dragSyncEnabled?: boolean;
}

export type CurvePathPresetKind = 'sine' | 'circle' | 'parabola' | 'figure8' | 'incline' | 'custom';

export interface CurvePathElement extends BaseElement {
  type: 'curve-path';
  title: string;
  dimension: '2d' | '3d';
  preset: CurvePathPresetKind;
  pathMode: 'preset' | 'formula' | 'points';
  xExpr: string;
  yExpr: string;
  zExpr: string;
  tMin: number;
  tMax: number;
  azimuth: number;
  elevation: number;
  points: { x: number; y: number; z?: number }[];
  strokeColor: string;
  strokeWidth: number;
  dashed: boolean;
  closed: boolean;
  showArrowheads: boolean;
  showControlPoints: boolean;
  showDirectionMarkers: boolean;
  speedMultiplier: number;
}

export type ConnectorKind = 'wire' | 'string' | 'spring' | 'tube';

export interface ConnectorElement extends BaseElement {
  type: 'connector';
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  fromElementId?: string;
  fromPortId?: string;
  toElementId?: string;
  toPortId?: string;
  connectorKind: ConnectorKind;
  routeStyle?: 'ortho' | 'straight';
  orthogonal?: boolean;
  arrowStart: boolean;
  arrowEnd: boolean;
  strokeColor: string;
  strokeWidth: number;
  dashed: boolean;
  label?: string;
  naturalLength?: number;
  extensible?: boolean;
  compressible?: boolean;
  allowSlack?: boolean;
  stiffness?: number;
  minLengthRatio?: number;
  maxLengthRatio?: number;
}

export type DiagramFrameKind = 'circuit' | 'pulley-fbd' | 'chemistry' | 'mixed';

export interface DiagramFrameElement extends BaseElement {
  type: 'diagram-frame';
  title: string;
  frameKind: DiagramFrameKind;
  canvasWidth: number;
  canvasHeight: number;
  backgroundColor: string;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  showGrid: boolean;
  showHeader: boolean;
  showGravityBadge: boolean;
  gravity: number;
  children: BoardElement[];
}

export type BoardElement =
  | TextElement
  | TableElement
  | GraphElement
  | ImageElement
  | ShapeElement
  | CurvePathElement
  | ConnectorElement
  | DiagramFrameElement;

export interface PageData {
  id: string;
  title: string;
  template: PaperTemplate;
  tint: PaperTint;
  customBgColor?: string;
  customLineColor?: string;
  dotColor?: string;
  dotDistancePx?: number;
  lineSpacing: number;
  marginPx?: number;
  showMargin: boolean;
  magneticGrid?: boolean;
  graphSquareCm?: number;
  graphSubdivisions?: number;
  pagePreset?: PageSizePresetId;
  width: number;
  height: number;
  blankPageBorder?: BlankPageBorderStyle;
  blankBorderColor?: string;
  blankBorderWidth?: number;
  blankBorderInset?: number;
  showPageNumber?: boolean;
  pageNumberPosition?: PageNumberPosition;
  pageNumberFormat?: PageNumberFormat;
  showFileTitle?: boolean;
  fileTitlePosition?: FileTitlePosition;
  gravity?: number;
  strokes: Stroke[];
  elements: BoardElement[];
}

export interface BoardDocument {
  roomId: string;
  title: string;
  pages: PageData[];
  updatedAt: number;
}

export interface VirtualRulerState {
  visible: boolean;
  locked?: boolean;
  x: number;
  y: number;
  angle: number;
  lengthCm: number;
  unit?: 'cm' | 'inch';
}

export interface VirtualProtractorState {
  visible: boolean;
  locked?: boolean;
  x: number;
  y: number;
  angle: number;
  radius: number;
}

export interface VirtualSetSquareState {
  visible: boolean;
  locked?: boolean;
  x: number;
  y: number;
  angle: number;
  variant: '45-45-90' | '30-60-90';
  size: number;
}

export interface VirtualSetSquare3060State {
  visible: boolean;
  locked?: boolean;
  x: number;
  y: number;
  angle: number;
  size: number;
  flipped: boolean;
}

export interface VirtualCompassState {
  visible: boolean;
  locked?: boolean;
  pivotX: number;
  pivotY: number;
  radiusPx: number;
  angleDeg: number;
  penDown: boolean;
}

export interface GeometryToolState {
  ruler: VirtualRulerState;
  protractor: VirtualProtractorState;
  setSquare: VirtualSetSquareState;
  setSquare3060: VirtualSetSquare3060State;
  compass: VirtualCompassState;
  snapToTools: boolean;
  snapToEndpoints: boolean;
}

export interface CollaboratorPresence {
  userId: string;
  name: string;
  color: string;
  pageId: string;
  cursor?: { x: number; y: number } | null;
}

export interface WritingBoxState {
  pageId: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CompanionToolSync {
  activeTool: ActiveTool;
  penType: PenType;
  inkColor: string;
  inkWidth: number;
  inkOpacity: number;
  eraserWidth: number;
  laserMode: LaserMode;
  autoSmoothInk?: boolean;
  stylusOnly?: boolean;
}

export interface WebRtcSignalPayload {
  kind: 'offer' | 'answer' | 'ice';
  sdp?: string;
  candidate?: { candidate: string; sdpMid?: string | null; sdpMLineIndex?: number | null };
}

export function createDefaultPage(
  index = 0,
  template: PaperTemplate = 'ruled',
  tint: PaperTint = 'ivory'
): PageData {
  return {
    id: `page-${index + 1}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    title: `Page ${index + 1}`,
    template,
    tint,
    lineSpacing: template === 'wide-ruled' ? 36 : 28,
    marginPx: 78,
    showMargin: template === 'ruled' || template === 'wide-ruled',
    magneticGrid:
      template === 'isometric' || template === 'rectangular-dots' || template === 'graph',
    graphSquareCm: 1,
    graphSubdivisions: 5,
    pagePreset: 'a4',
    width: A4_WIDTH,
    height: A4_HEIGHT,
    blankPageBorder: 'none',
    blankBorderColor: '#94A3B8',
    blankBorderWidth: 1.5,
    blankBorderInset: 28,
    showPageNumber: false,
    pageNumberPosition: 'bottom-right',
    pageNumberFormat: 'x-of-y',
    showFileTitle: false,
    fileTitlePosition: 'top-left',
    strokes: [],
    elements: [],
  };
}

export function createDefaultBoard(roomId: string, title = 'ASAN Paper Notebook'): BoardDocument {
  const p1 = createDefaultPage(0, 'ruled', 'ivory');
  p1.title = 'Ruled Notes';
  const p2 = createDefaultPage(1, 'blank', 'pure-white');
  p2.title = 'Diagrams & Geometry';
  return {
    roomId,
    title,
    pages: [p1, p2],
    updatedAt: Date.now(),
  };
}

export type WsClientMessage =
  | { type: 'join'; roomId: string; userId: string; name: string; color: string; pageId: string }
  | { type: 'board:title'; title: string }
  | { type: 'page:add'; page: PageData; index?: number }
  | { type: 'page:update'; pageId: string; patch: Partial<PageData> }
  | { type: 'page:delete'; pageId: string }
  | { type: 'page:reorder'; pageIds: string[] }
  | { type: 'stroke:add'; pageId: string; stroke: Stroke }
  | { type: 'stroke:delete'; pageId: string; strokeIds: string[] }
  | { type: 'stroke:replace-page'; pageId: string; strokes: Stroke[] }
  | { type: 'page:clear-ink'; pageId: string }
  | { type: 'element:upsert'; pageId: string; element: BoardElement }
  | { type: 'element:delete'; pageId: string; elementIds: string[] }
  | { type: 'element:reorder'; pageId: string; elementIds: string[] }
  | { type: 'board:replace'; board: BoardDocument }
  | { type: 'cursor:move'; pageId: string; cursor: { x: number; y: number } | null }
  | { type: 'laser:draw'; pageId: string; trail: LaserTrail }
  | { type: 'laser:clear'; pageId: string }
  | { type: 'companion:box-update'; box: WritingBoxState }
  | { type: 'companion:box-nudge'; nudge: { pageId: string; dx: number; dy: number } }
  | { type: 'companion:tool-sync'; tool: CompanionToolSync }
  | { type: 'companion:geometry-sync'; geometryTools: GeometryToolState }
  | { type: 'companion:stroke-live'; pageId: string; stroke: Stroke | null }
  | { type: 'companion:undo'; pageId: string }
  | { type: 'companion:redo'; pageId: string }
  | { type: 'companion:pad-meta'; phoneAspect: number; active: boolean }
  | { type: 'webrtc:signal'; targetUserId?: string; signal: WebRtcSignalPayload };

export type WsServerMessage =
  | { type: 'sync:init'; board: BoardDocument; users: CollaboratorPresence[] }
  | { type: 'presence:update'; users: CollaboratorPresence[] }
  | { type: 'cursor:move'; userId: string; pageId: string; cursor: { x: number; y: number } | null }
  | { type: 'webrtc:signal'; fromUserId: string; targetUserId?: string; signal: WebRtcSignalPayload }
  | Exclude<WsClientMessage, { type: 'join' | 'cursor:move' | 'webrtc:signal' }>;

export interface AsanPaperSubsectionProps {
  defaultRoomId?: string;
  initialTitle?: string;
  apiBasePath?: string;
  wsPath?: string;
  sizingMode?: 'viewport' | 'fill';
  readOnly?: boolean;
  initialActiveTab?: InkToolTab;
  onActiveTabChange?: (tab: InkToolTab) => void;
  onClose?: () => void;
  onDuplicateEditable?: (board: BoardDocument) => void;
  onSavePdfToDrive?: (pdfBlob: Blob, fileName: string) => Promise<void>;
  onBoardSummaryChange?: (summary: { roomId: string; title: string; pageCount: number }) => void;
  userProfile?: { name?: string; color?: string };
  className?: string;
}
