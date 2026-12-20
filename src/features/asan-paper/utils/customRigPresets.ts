import type { BoardElement, ConnectorElement, DiagramFrameElement, DiagramFrameKind, ShapeElement } from '../types/board';
import { DIAGRAM_PRESET_MAP } from '../data/diagramLibrary';
import { getDefaultParamsForShape } from '../data/setupParams';
import { getPortWorldPos } from './connectorPorts';
import { DEFAULT_GRAVITY } from './gravity';

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function makeShape(
  shapeId: string,
  x: number,
  y: number,
  overrides?: Partial<ShapeElement>
): ShapeElement {
  const preset = DIAGRAM_PRESET_MAP[shapeId];
  return {
    id: uid(shapeId),
    type: 'shape',
    shapeId,
    category: preset?.category || 'circuits',
    title: preset?.title || shapeId,
    x,
    y,
    width: overrides?.width ?? preset?.defaultWidth ?? 100,
    height: overrides?.height ?? preset?.defaultHeight ?? 80,
    rotation: overrides?.rotation ?? 0,
    opacity: 1,
    locked: overrides?.locked ?? false,
    aboveInk: true,
    styleMode: overrides?.styleMode ?? 'solid',
    strokeColor: overrides?.strokeColor ?? preset?.defaultStroke ?? '#0F172A',
    fillColor: overrides?.fillColor ?? preset?.defaultFill ?? '#DBEAFE',
    strokeWidth: 2,
    lineStyle: 'solid',
    showLabels: true,
    showDimensions: false,
    labels: preset ? preset.labels.map((l) => ({ ...l, id: uid('lbl') })) : [],
    dimensions: preset ? preset.dimensions.map((d) => ({ ...d })) : [],
    params: { ...getDefaultParamsForShape(shapeId), ...(overrides?.params || {}) },
  };
}

function makeConn(
  fromEl: BoardElement,
  fromPortId: string,
  toEl: BoardElement,
  toPortId: string,
  kind: 'wire' | 'string' | 'spring' | 'tube',
  label?: string
): ConnectorElement {
  const p1 = getPortWorldPos(fromEl, fromPortId);
  const p2 = getPortWorldPos(toEl, toPortId);
  const dist = Math.max(20, Math.hypot(p2.x - p1.x, p2.y - p1.y));
  return {
    id: uid('conn'),
    type: 'connector',
    x: Math.min(p1.x, p2.x),
    y: Math.min(p1.y, p2.y),
    width: Math.max(4, Math.abs(p2.x - p1.x)),
    height: Math.max(4, Math.abs(p2.y - p1.y)),
    rotation: 0,
    opacity: 1,
    locked: false,
    fromX: p1.x,
    fromY: p1.y,
    toX: p2.x,
    toY: p2.y,
    fromElementId: fromEl.id,
    fromPortId,
    toElementId: toEl.id,
    toPortId,
    connectorKind: kind,
    routeStyle: kind === 'wire' || kind === 'tube' ? 'ortho' : 'straight',
    arrowStart: false,
    arrowEnd: false,
    strokeColor: kind === 'spring' ? '#059669' : kind === 'tube' ? '#334155' : '#0F172A',
    strokeWidth: kind === 'string' || kind === 'tube' ? 2.4 : 2.1,
    dashed: false,
    label,
    naturalLength: dist,
    allowSlack: kind === 'string',
  };
}

/** Build a ready-to-edit custom circuit loop laid out on a crisp schematic grid. */
export function buildCustomCircuitRig(ox = 44, oy = 32): BoardElement[] {
  // Exact horizontal rail coordinates: top rail y = oy + 46, bottom rail y = oy + 226
  // Center vertical branch at x = ox + 310
  const topY = oy + 46;
  const botY = oy + 226;

  const sw = makeShape('elec-switch', ox + 40, topY - 29, { width: 108, height: 58, params: { closed: 1 } });
  const res = makeShape('elec-resistor', ox + 178, topY - 27, { width: 112, height: 54, params: { zigzags: 6 } });
  const nodeA = makeShape('elec-node', ox + 322, topY - 18, { width: 36, height: 36 });
  const bulb = makeShape('elec-bulb', ox + 394, topY - 38, { width: 102, height: 76, params: { lit: 1 } });

  const cap = makeShape('elec-capacitor', ox + 286, (topY + botY) / 2 - 31, {
    width: 108,
    height: 62,
    rotation: 90,
    params: { polarized: 1 },
  });

  const batt = makeShape('elec-battery', ox + 114, botY - 34, { width: 116, height: 68, params: { cells: 2 } });
  const nodeB = makeShape('elec-node', ox + 322, botY - 18, { width: 36, height: 36 });
  const gnd = makeShape('elec-ground', ox + 310, botY + 42, { width: 60, height: 56 });

  return [
    sw,
    res,
    nodeA,
    bulb,
    cap,
    batt,
    nodeB,
    gnd,
    // Clean orthogonal schematic loop
    makeConn(batt, 'L', sw, 'L', 'wire'),
    makeConn(sw, 'R', res, 'L', 'wire'),
    makeConn(res, 'R', nodeA, 'L', 'wire'),
    makeConn(nodeA, 'B', cap, 'L', 'wire'),
    makeConn(cap, 'R', nodeB, 'T', 'wire'),
    makeConn(nodeA, 'R', bulb, 'L', 'wire'),
    makeConn(bulb, 'R', nodeB, 'R', 'wire'),
    makeConn(nodeB, 'L', batt, 'R', 'wire'),
    makeConn(nodeB, 'B', gnd, 'T', 'wire'),
  ];
}

/** Build a ready-to-drag Atwood pulley rig mounted to a fixed ceiling beam. */
export function buildAtwoodPulleyRig(ox = 120, oy = 22): BoardElement[] {
  const beam = makeShape('mech-fixed-support', ox + 20, oy, { width: 260, height: 46, locked: true });
  const pulley = makeShape('mech-pulley', ox + 90, oy + 52, {
    width: 120,
    height: 120,
    params: { radius: 44, mountType: 1, wheelAngle: 0 },
  });
  const m1 = makeShape('mech-weight', ox + 75, oy + 250, {
    width: 82,
    height: 88,
    params: { mass: 3, hasHook: 1, widthRatio: 82 },
    fillColor: '#BFDBFE',
  });
  const m2 = makeShape('mech-weight', ox + 143, oy + 190, {
    width: 82,
    height: 88,
    params: { mass: 6, hasHook: 1, widthRatio: 82 },
    fillColor: '#FED7AA',
  });

  return [
    beam,
    pulley,
    m1,
    m2,
    makeConn(beam, 'P3', pulley, 'A', 'string'),
    makeConn(pulley, 'L', m1, 'T', 'string', 'T'),
    makeConn(pulley, 'R', m2, 'T', 'string', 'T'),
  ];
}

/** Build a compound movable pulley rig with ceiling beam, anchor hook, fixed pulley, movable pulley, rope knot, and hanging load. */
export function buildCompoundPulleyRig(ox = 190, oy = 120): BoardElement[] {
  const beam = makeShape('mech-fixed-support', ox + 20, oy, { width: 320, height: 46, locked: true });
  const pFixed = makeShape('mech-pulley', ox + 60, oy + 58, {
    width: 112,
    height: 112,
    params: { radius: 40, mountType: 1, wheelAngle: 0 },
  });
  const anchor = makeShape('mech-anchor', ox + 216, oy + 38, {
    width: 68,
    height: 54,
    params: { mountSide: 0 },
    locked: true,
  });
  const pMov = makeShape('mech-pulley', ox + 148, oy + 185, {
    width: 108,
    height: 108,
    params: { radius: 38, mountType: 0, wheelAngle: 0 },
  });
  const knot = makeShape('mech-knot', ox + 179, oy + 292, { width: 46, height: 46 });
  const load = makeShape('mech-weight', ox + 158, oy + 345, {
    width: 88,
    height: 92,
    params: { mass: 10, hasHook: 1, widthRatio: 84 },
    fillColor: '#BBF7D0',
  });
  const effort = makeShape('mech-weight', ox + 36, oy + 250, {
    width: 74,
    height: 78,
    params: { mass: 5, hasHook: 1, widthRatio: 78 },
    fillColor: '#FDE68A',
  });

  return [
    beam,
    anchor,
    pFixed,
    pMov,
    knot,
    load,
    effort,
    makeConn(beam, 'P2', pFixed, 'A', 'string'),
    makeConn(pFixed, 'L', effort, 'T', 'string', 'F'),
    makeConn(pFixed, 'R', pMov, 'L', 'string', 'T'),
    makeConn(pMov, 'R', anchor, 'H', 'string', 'T'),
    makeConn(pMov, 'C', knot, 'T', 'string'),
    makeConn(knot, 'B', load, 'T', 'string', 'Mg'),
  ];
}

export function buildDiagramFrame(options: {
  title: string;
  frameKind: DiagramFrameKind;
  children: BoardElement[];
  x?: number;
  y?: number;
  canvasWidth?: number;
  canvasHeight?: number;
  width?: number;
  height?: number;
  gravity?: number;
}): DiagramFrameElement {
  const cw = options.canvasWidth ?? 640;
  const ch = options.canvasHeight ?? 440;
  const w = options.width ?? 560;
  const h = options.height ?? Math.round((w * ch) / cw) + 34;
  return {
    id: uid('dfrm'),
    type: 'diagram-frame',
    title: options.title,
    frameKind: options.frameKind,
    x: options.x ?? 110,
    y: options.y ?? 140,
    width: w,
    height: h,
    rotation: 0,
    opacity: 1,
    locked: false,
    aboveInk: true,
    canvasWidth: cw,
    canvasHeight: ch,
    backgroundColor: '#FFFFFF',
    borderColor:
      options.frameKind === 'circuit'
        ? '#F59E0B'
        : options.frameKind === 'chemistry'
        ? '#0D9488'
        : '#3B82F6',
    borderWidth: 1.5,
    borderRadius: 12,
    showGrid: true,
    showHeader: true,
    showGravityBadge: options.frameKind !== 'circuit' && options.frameKind !== 'chemistry',
    gravity: options.gravity ?? DEFAULT_GRAVITY,
    children: options.children,
  };
}

export function buildCircuitEnclosure(x = 100, y = 130): DiagramFrameElement {
  return buildDiagramFrame({
    title: 'Custom Circuit Drawing',
    frameKind: 'circuit',
    x,
    y,
    canvasWidth: 620,
    canvasHeight: 390,
    width: 560,
    height: 384,
    gravity: DEFAULT_GRAVITY,
    children: buildCustomCircuitRig(40, 26),
  });
}

export function buildAtwoodEnclosure(x = 120, y = 120): DiagramFrameElement {
  return buildDiagramFrame({
    title: 'Atwood Pulley System',
    frameKind: 'pulley-fbd',
    x,
    y,
    canvasWidth: 540,
    canvasHeight: 420,
    width: 490,
    height: 412,
    gravity: DEFAULT_GRAVITY,
    children: buildAtwoodPulleyRig(120, 24),
  });
}

export function buildCompoundPulleyEnclosure(x = 110, y = 120): DiagramFrameElement {
  return buildDiagramFrame({
    title: 'Compound Movable Pulley Rig',
    frameKind: 'pulley-fbd',
    x,
    y,
    canvasWidth: 580,
    canvasHeight: 480,
    width: 520,
    height: 460,
    gravity: DEFAULT_GRAVITY,
    children: buildCompoundPulleyRig(105, 18),
  });
}

export function buildShapeEnclosure(
  shape: ShapeElement,
  pageWidth = 794,
  pageHeight = 1123,
  gravity = DEFAULT_GRAVITY
): DiagramFrameElement {
  const isCircuit =
    shape.category === 'circuits' ||
    shape.shapeId.startsWith('elec-') ||
    shape.shapeId === 'phasor-diagram' ||
    shape.shapeId === 'linear-phasor';
  const isChemistry =
    shape.category === 'chemistry' ||
    shape.shapeId.startsWith('chem-') ||
    [
      'titration-burette',
      'conical-flask',
      'graduated-beaker',
      'round-bottom-flask',
      'distillation-setup',
      'galvanic-cell',
      'benzene-ring',
      'cyclohexane-chair',
    ].includes(shape.shapeId);
  const cw = Math.max(460, Math.round(shape.width * 2.2));
  const ch = Math.max(320, Math.round(shape.height * 1.95));
  const centeredChild: ShapeElement = {
    ...shape,
    x: Math.round((cw - shape.width) / 2),
    y: Math.round((ch - shape.height) / 2),
    params: { ...(shape.params || {}) },
  };
  const frameW = Math.min(pageWidth - 60, Math.max(360, Math.round(shape.width * 1.75)));
  const frameH = Math.round((frameW * ch) / cw) + 34;
  return buildDiagramFrame({
    title: shape.title,
    frameKind: isCircuit ? 'circuit' : isChemistry ? 'chemistry' : 'pulley-fbd',
    x: Math.max(24, Math.round((pageWidth - frameW) / 2)),
    y: Math.max(24, Math.round((pageHeight - frameH) / 2)),
    canvasWidth: cw,
    canvasHeight: ch,
    width: frameW,
    height: frameH,
    gravity,
    children: [centeredChild],
  });
}

/** Build a bidirectionally synced Simple Pendulum + Phasor Diagram pair. */
export function buildPendulumPhasorRig(ox = 20, oy = 34): BoardElement[] {
  const pendulum = makeShape('fbd-pendulum', ox, oy, {
    width: 260,
    height: 300,
    params: { angle: 15, phaseAngle: 60, length: 1.2, mass: 1, conicalMode: 0 },
  });
  const phasor = makeShape('linear-phasor', ox + 300, oy + 12, {
    width: 280,
    height: 280,
    phasorMode: 'both',
    params: { omegaT: 60, vr: 60, vl: 96, vc: 48, showProjections: 1, showResultant: 1, showAxes: 1 },
  });

  pendulum.syncTargetId = phasor.id;
  pendulum.syncTargetIds = [phasor.id];
  pendulum.syncEnabled = true;
  pendulum.syncAmplitude = 30;
  pendulum.syncPhaseOffsetDeg = 0;

  phasor.syncTargetId = pendulum.id;
  phasor.syncTargetIds = [pendulum.id];
  phasor.syncEnabled = true;
  phasor.syncAmplitude = 30;
  phasor.syncPhaseOffsetDeg = 0;

  return [pendulum, phasor];
}

export function buildPendulumPhasorEnclosure(x = 90, y = 120): DiagramFrameElement {
  return buildDiagramFrame({
    title: 'Pendulum ↔ Phasor Sync Pair',
    frameKind: 'mixed',
    x,
    y,
    canvasWidth: 640,
    canvasHeight: 380,
    width: 600,
    height: 390,
    gravity: DEFAULT_GRAVITY,
    children: buildPendulumPhasorRig(24, 34),
  });
}

/** Build an Inclined Plane + Pulley + Multi-Connection Mass rig showing slope gravity & multi-port tethering. */
export function buildInclinedPlanePulleyRig(ox = 80, oy = 68): BoardElement[] {
  const plane = makeShape('mech-inclined-plane', ox + 100, oy + 68, {
    width: 280,
    height: 192,
    locked: true,
    params: { inclineAngle: 30, frictionMu: 0.12, showFloor: 1, flipped: 0 },
  });
  const pulley = makeShape('mech-pulley', ox + 90, oy + 32, {
    width: 78,
    height: 78,
    params: { radius: 28, mountType: 1, wheelAngle: 0 },
  });
  const blockOnSlope = makeShape('mech-mass-multi', ox + 186, oy + 96, {
    width: 84,
    height: 72,
    rotation: 30,
    params: { mass: 4, showHooks: 1, showWeight: 1 },
    fillColor: '#DBEAFE',
  });
  const hangingMass = makeShape('mech-weight', ox + 64, oy + 172, {
    width: 74,
    height: 80,
    params: { mass: 6, hasHook: 1, widthRatio: 82 },
    fillColor: '#FED7AA',
  });
  const anchor = makeShape('mech-anchor', ox + 354, oy + 206, {
    width: 64,
    height: 52,
    params: { mountSide: 1 },
    locked: true,
  });

  return [
    plane,
    anchor,
    pulley,
    blockOnSlope,
    hangingMass,
    makeConn(pulley, 'L', hangingMass, 'T', 'string', 'T'),
    makeConn(pulley, 'T', blockOnSlope, 'L', 'string', 'T'),
    makeConn(blockOnSlope, 'R', anchor, 'H', 'spring', 'k'),
  ];
}

export function buildInclinedPlaneEnclosure(x = 95, y = 115): DiagramFrameElement {
  return buildDiagramFrame({
    title: 'Inclined Plane + Pulley & Multi-Port Mass',
    frameKind: 'pulley-fbd',
    x,
    y,
    canvasWidth: 620,
    canvasHeight: 400,
    width: 570,
    height: 398,
    gravity: DEFAULT_GRAVITY,
    children: buildInclinedPlanePulleyRig(52, 46),
  });
}

/** Build an Acid-Base Titration apparatus rig (retort stand, burette, conical flask, beaker). */
export function buildChemTitrationRig(ox = 84, oy = 22): BoardElement[] {
  const stand = makeShape('chem-retort-stand', ox + 20, oy + 14, {
    width: 170,
    height: 330,
    locked: false,
    params: { clampY: 28, clampArm: 68 },
  });
  const burette = makeShape('titration-burette', ox + 124, oy + 20, {
    width: 108,
    height: 224,
    params: { liquidLevel: 68, stopcockOpen: 1 },
  });
  const flask = makeShape('conical-flask', ox + 120, oy + 236, {
    width: 112,
    height: 116,
    params: { liquidLevel: 44 },
    fillColor: '#FCE7F3',
  });
  const beaker = makeShape('graduated-beaker', ox + 276, oy + 250, {
    width: 96,
    height: 102,
    params: { liquidLevel: 62 },
    fillColor: '#E0F2FE',
  });
  return [stand, burette, flask, beaker];
}

export function buildChemTitrationEnclosure(x = 100, y = 115): DiagramFrameElement {
  return buildDiagramFrame({
    title: 'Acid-Base Titration Setup',
    frameKind: 'chemistry',
    x,
    y,
    canvasWidth: 560,
    canvasHeight: 410,
    width: 520,
    height: 410,
    gravity: DEFAULT_GRAVITY,
    children: buildChemTitrationRig(80, 22),
  });
}

/** Build a Liebig Distillation apparatus rig connected with glass delivery tubing. */
export function buildChemDistillationRig(ox = 32, oy = 32): BoardElement[] {
  const burner = makeShape('chem-bunsen-burner', ox + 52, oy + 206, {
    width: 84,
    height: 120,
    params: { flameHeight: 62, blueFlame: 1 },
  });
  const tripod = makeShape('chem-tripod-gauze', ox + 34, oy + 178, {
    width: 120,
    height: 148,
  });
  const rbf = makeShape('round-bottom-flask', ox + 38, oy + 72, {
    width: 112,
    height: 128,
    params: { liquidLevel: 48, showFlame: 0 },
    fillColor: '#BFDBFE',
  });
  const therm = makeShape('chem-thermometer', ox + 75, oy + 4, {
    width: 38,
    height: 112,
    params: { tempC: 78 },
  });
  const condenser = makeShape('chem-liebig-condenser', ox + 190, oy + 96, {
    width: 196,
    height: 92,
    rotation: 18,
    params: { jacketFlow: 1 },
  });
  const receiver = makeShape('conical-flask', ox + 394, oy + 196, {
    width: 108,
    height: 124,
    params: { liquidLevel: 38 },
    fillColor: '#CCFBF1',
  });

  return [
    burner,
    tripod,
    rbf,
    therm,
    condenser,
    receiver,
    makeConn(rbf, 'S', condenser, 'L', 'tube', 'Vapor'),
    makeConn(condenser, 'R', receiver, 'T', 'tube', 'Distillate'),
  ];
}

export function buildChemDistillationEnclosure(x = 95, y = 115): DiagramFrameElement {
  return buildDiagramFrame({
    title: 'Liebig Distillation Setup',
    frameKind: 'chemistry',
    x,
    y,
    canvasWidth: 620,
    canvasHeight: 400,
    width: 570,
    height: 398,
    gravity: DEFAULT_GRAVITY,
    children: buildChemDistillationRig(38, 28),
  });
}

/** Build a Gas Preparation & Water-Displacement Collection rig. */
export function buildChemGasCollectionRig(ox = 44, oy = 32): BoardElement[] {
  const stand = makeShape('chem-retort-stand', ox + 14, oy + 46, {
    width: 144,
    height: 286,
    params: { clampY: 34, clampArm: 68 },
  });
  const funnel = makeShape('chem-separating-funnel', ox + 112, oy + 2, {
    width: 72,
    height: 126,
    params: { liquidLevel: 54, stopcockOpen: 1 },
  });
  const tube = makeShape('chem-boiling-tube', ox + 112, oy + 118, {
    width: 72,
    height: 162,
    params: { liquidLevel: 40, hasStopper: 1, showBubbles: 1 },
  });
  const trough = makeShape('chem-water-trough', ox + 258, oy + 216, {
    width: 210,
    height: 112,
    params: { waterLevel: 68, hasBeehive: 1 },
  });
  const jar = makeShape('chem-gas-jar', ox + 324, oy + 106, {
    width: 88,
    height: 158,
    params: { gasLevel: 46, inverted: 1 },
  });

  return [
    stand,
    funnel,
    tube,
    trough,
    jar,
    makeConn(funnel, 'B', tube, 'T', 'tube'),
    makeConn(tube, 'S', trough, 'S', 'tube', 'Delivery Tube'),
  ];
}

export function buildChemGasCollectionEnclosure(x = 95, y = 115): DiagramFrameElement {
  return buildDiagramFrame({
    title: 'Gas Preparation & Water Displacement',
    frameKind: 'chemistry',
    x,
    y,
    canvasWidth: 600,
    canvasHeight: 400,
    width: 560,
    height: 404,
    gravity: DEFAULT_GRAVITY,
    children: buildChemGasCollectionRig(44, 30),
  });
}

/** Build a Heating & Reflux Synthesis rig. */
export function buildChemHeatingRefluxRig(ox = 110, oy = 16): BoardElement[] {
  const stand = makeShape('chem-retort-stand', ox + 18, oy + 28, {
    width: 170,
    height: 332,
    params: { clampY: 30, clampArm: 70 },
  });
  const burner = makeShape('chem-bunsen-burner', ox + 136, oy + 238, {
    width: 82,
    height: 118,
    params: { flameHeight: 58, blueFlame: 1 },
  });
  const tripod = makeShape('chem-tripod-gauze', ox + 118, oy + 206, {
    width: 118,
    height: 150,
  });
  const rbf = makeShape('round-bottom-flask', ox + 122, oy + 112, {
    width: 110,
    height: 120,
    params: { liquidLevel: 50, showFlame: 0 },
    fillColor: '#FDE68A',
  });
  const condenser = makeShape('chem-liebig-condenser', ox + 90, oy + 26, {
    width: 174,
    height: 82,
    rotation: -90,
    params: { jacketFlow: 1 },
  });

  return [
    stand,
    burner,
    tripod,
    rbf,
    condenser,
    makeConn(rbf, 'T', condenser, 'L', 'tube'),
  ];
}

export function buildChemRefluxEnclosure(x = 110, y = 115): DiagramFrameElement {
  return buildDiagramFrame({
    title: 'Heating & Reflux Synthesis',
    frameKind: 'chemistry',
    x,
    y,
    canvasWidth: 520,
    canvasHeight: 420,
    width: 490,
    height: 426,
    gravity: DEFAULT_GRAVITY,
    children: buildChemHeatingRefluxRig(98, 22),
  });
}


