export const A4_WIDTH = 794;
export const A4_HEIGHT = 1123;

export type StudioModeTab = 'ink' | 'geometry' | 'shapes' | 'tables' | 'insert' | 'paper';
export type LeftTool = 'select' | 'pen' | 'laser' | 'eraser' | 'text' | 'pan' | 'connect';
export type PenStyle = 'ballpoint' | 'fountain' | 'pencil' | 'highlighter' | 'galaxy' | 'laser';
export type LaserBehavior = 'fade' | 'hold';
export type PaperTemplateId =
  | 'ruled'
  | 'interleaf'
  | 'single-line'
  | 'four-line'
  | 'checkline'
  | 'graph'
  | 'isometric'
  | 'blank';
export type PaperTintId = 'white' | 'ivory' | 'exam-cream' | 'blueprint' | 'chalk-dark';
export type TraversalMode = 'single' | 'horizontal' | 'vertical';
export type ShapeRenderStyle = 'solid' | 'hollow' | 'margin';
export type ConnectorKind = 'wire-ortho' | 'wire' | 'string' | 'spring';

export interface InkPoint {
  x: number;
  y: number;
  t?: number;
  v?: number;
}

export interface InkStroke {
  id: string;
  style: Exclude<PenStyle, 'laser'>;
  color: string;
  width: number;
  opacity: number;
  points: InkPoint[];
}

export interface UsePathBinding {
  pathId: string;
  t: number; // 0..1 (Init 0% -> Final 100%)
  alignRotation: boolean;
}

export interface BaseBoardElement {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  visible: boolean;
  locked: boolean;
  renderLayer: 'over-ink' | 'under-ink';
  usePath?: UsePathBinding | null;
}

export interface ShapeElement extends BaseBoardElement {
  kind: 'shape';
  presetId: string;
  title: string;
  category:
    | '2D'
    | '3D'
    | 'Physics'
    | 'Pulley/Mech'
    | 'Circuits'
    | 'Chem Lab'
    | 'Biology';
  renderStyle: ShapeRenderStyle;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  lineStyle: 'solid' | 'dashed' | 'dotted';
  showLabels: boolean;
  showDimensions: boolean;
  labels: Record<string, string>;
  labelPositions?: Record<string, { x: number; y: number }>;
  dimensions: Record<string, string>;
  params: Record<string, number>;
  opacity?: number;
  wheelAngle?: number;
}

export interface CurvePathElement extends BaseBoardElement {
  kind: 'curve-path';
  name: string;
  equation: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  color: string;
  strokeWidth: number;
  lineStyle: 'solid' | 'dashed' | 'dotted';
  showEquationLabel: boolean;
  showEndpoints: boolean;
  points: { x: number; y: number }[];
}

export interface TableElement extends BaseBoardElement {
  kind: 'table';
  title: string;
  headers: string[];
  rows: string[][];
  hasHeaderRow: boolean;
  summaryMode: 'none' | 'mean' | 'sum';
}

export interface GraphFunctionItem {
  id: string;
  equation: string;
  color: string;
}

export interface GraphElement extends BaseBoardElement {
  kind: 'graph';
  title: string;
  mode: '4-quadrant' | 'q1';
  xLabel: string;
  yLabel: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  equations: GraphFunctionItem[];
  points: { x: number; y: number }[];
  showBestFit: boolean;
}

export interface TextBoxElement extends BaseBoardElement {
  kind: 'text';
  text: string;
  fontFamily: string;
  fontSize: number;
  align: 'left' | 'center' | 'right';
  color: string;
  highlightColor: string;
  showBorder: boolean;
}

export interface ImageElement extends BaseBoardElement {
  kind: 'image';
  src: string;
  caption: string;
  opacity: number;
  showBorder: boolean;
}

export type BoardElement =
  | ShapeElement
  | CurvePathElement
  | TableElement
  | GraphElement
  | TextBoxElement
  | ImageElement;

export interface BoardConnector {
  id: string;
  kind: ConnectorKind;
  fromElementId: string;
  fromPortId: string;
  toElementId: string;
  toPortId: string;
  color: string;
  strokeWidth: number;
  coils: number;
  restLength: number;
  extensible: boolean;
  compressible: boolean;
  allowSlack: boolean;
  orthoStrings: boolean;
  stiffness: number;
  minCompressionRatio: number;
  maxStretchRatio: number;
  showArrow: boolean;
  label: string;
}

export type GeometryToolKind =
  | 'ruler-15'
  | 'protractor'
  | 'set-square-45'
  | 'set-square-30'
  | 'compass';

export interface GeometryToolInstance {
  id: string;
  toolKind: GeometryToolKind;
  x: number;
  y: number;
  rotation: number;
  scale: number;
  visible: boolean;
  flipped?: boolean;
  compassRadiusPx?: number;
}

export interface WhiteboardPage {
  id: string;
  template: PaperTemplateId;
  tint: PaperTintId;
  bgColor: string;
  lineColor: string;
  spacing: number;
  showMargin: boolean;
  strokes: InkStroke[];
  elements: BoardElement[];
  connectors: BoardConnector[];
}

export interface WhiteboardState {
  roomId: string;
  title: string;
  pages: WhiteboardPage[];
  activePageId: string;
  traversal: TraversalMode;
  geometryTools: GeometryToolInstance[];
  geometryLocked: boolean;
  geometryGuides: boolean;
  geometrySnap: boolean;
  liveMotion: boolean;
  vhStrings: boolean;
}

export const PAPER_TINT_COLORS: Record<PaperTintId, { bg: string; line: string; label: string }> = {
  white: { bg: '#FFFFFF', line: '#CBD5E1', label: 'White' },
  ivory: { bg: '#FDFBF2', line: '#D6D3C4', label: 'Ivory' },
  'exam-cream': { bg: '#FAF5E4', line: '#D4CBB0', label: 'Exam Cream' },
  blueprint: { bg: '#EFF6FF', line: '#BFDBFE', label: 'Blueprint' },
  'chalk-dark': { bg: '#1E293B', line: '#475569', label: 'Chalk Dark' },
};

export function createBlankPage(
  template: PaperTemplateId = 'ruled',
  tint: PaperTintId = 'white'
): WhiteboardPage {
  const palette = PAPER_TINT_COLORS[tint];
  return {
    id: `pg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    template,
    tint,
    bgColor: palette.bg,
    lineColor: palette.line,
    spacing: 28,
    showMargin: true,
    strokes: [],
    elements: [],
    connectors: [],
  };
}

export function createInitialGeometryTools(): GeometryToolInstance[] {
  return [
    { id: 'tool-ruler', toolKind: 'ruler-15', x: 140, y: 220, rotation: 0, scale: 1, visible: false },
    { id: 'tool-protractor', toolKind: 'protractor', x: 320, y: 340, rotation: 0, scale: 1, visible: false },
    { id: 'tool-sq45', toolKind: 'set-square-45', x: 180, y: 460, rotation: 0, scale: 1, visible: false },
    { id: 'tool-sq30', toolKind: 'set-square-30', x: 420, y: 460, rotation: 0, scale: 1, visible: false },
    {
      id: 'tool-compass',
      toolKind: 'compass',
      x: 380,
      y: 260,
      rotation: 0,
      scale: 1,
      visible: false,
      compassRadiusPx: 90,
    },
  ];
}

export function createInitialWhiteboardState(roomId: string): WhiteboardState {
  const p1 = createBlankPage('ruled', 'white');
  return {
    roomId,
    title: 'Physics & Chemistry Notes',
    pages: [p1],
    activePageId: p1.id,
    traversal: 'single',
    geometryTools: createInitialGeometryTools(),
    geometryLocked: false,
    geometryGuides: true,
    geometrySnap: true,
    liveMotion: true,
    vhStrings: false,
  };
}
