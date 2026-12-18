export type Vec2Tuple = [number, number];
export type Vec3Tuple = [number, number, number];
export type QuatTuple = [number, number, number, number]; // [x, y, z, w]

export type ShapeKind =
  | 'cube'
  | 'cuboid'
  | 'sphere'
  | 'hollow_sphere'
  | 'cylinder'
  | 'hollow_cylinder'
  | 'cone'
  | 'torus'
  | 'ellipsoid'
  | 'pyramid'
  | 'prism'
  | 'circular_lamina'
  | 'disc'
  | 'ring'
  | 'rect_lamina'
  | 'triangle_lamina'
  | 'polygon_lamina'
  | 'ellipse_lamina'
  | 'equation_shape'
  | 'arch_module'
  | 'truss_column'
  | 'kinetic_ring'
  | 'crystal_prism'
  | 'stepped_tower'
  | 'helix_ribbon'
  | 'beveled_cube'
  | 'lathe_cylinder'
  | 'geodesic_sphere'
  | 'extruded_hex'
  | 'custom_extrude';

export type EquationMode = 'explicit_2d' | 'parametric_2d' | 'parametric_3d';

export interface ShapeParams {
  width?: number;
  height?: number;
  depth?: number;
  radius?: number;
  outerRadius?: number;
  innerRadius?: number;
  tubeRadius?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sides?: number;
  thickness?: number;
  radialSegments?: number;
  equationMode?: EquationMode;
  eqX?: string;
  eqY?: string;
  eqZ?: string;
  eqTMin?: number;
  eqTMax?: number;
  eqSteps?: number;
  eqTubeRadius?: number;
  eqClosed?: boolean;
}

export interface LineRotationSpec {
  point: Vec3Tuple;
  direction: Vec3Tuple;
  angleDeg: number;
}

export type MaterialFinish =
  | 'anodized'
  | 'brushed_brass'
  | 'matte_ceramic'
  | 'frosted_glass'
  | 'carbon';

export interface MaterialParams {
  color: string;
  finish: MaterialFinish;
  metalness: number;
  roughness: number;
  clearcoat: number;
  opacity: number;
  emissive: string;
  emissiveIntensity: number;
  wireframe?: boolean;
  flatShading?: boolean;
  doubleSided?: boolean;
}

export const FINISH_DEFAULTS: Record<
  MaterialFinish,
  Omit<MaterialParams, 'color' | 'finish' | 'emissive'>
> = {
  anodized: { metalness: 0.72, roughness: 0.24, clearcoat: 0.35, opacity: 1, emissiveIntensity: 0.08 },
  brushed_brass: { metalness: 0.88, roughness: 0.34, clearcoat: 0.2, opacity: 1, emissiveIntensity: 0.05 },
  matte_ceramic: { metalness: 0.06, roughness: 0.78, clearcoat: 0.08, opacity: 1, emissiveIntensity: 0.02 },
  frosted_glass: { metalness: 0.05, roughness: 0.14, clearcoat: 0.9, opacity: 0.62, emissiveIntensity: 0.12 },
  carbon: { metalness: 0.4, roughness: 0.48, clearcoat: 0.4, opacity: 1, emissiveIntensity: 0.04 },
};

export function createMaterialParams(
  color: string,
  finish: MaterialFinish = 'anodized'
): MaterialParams {
  const d = FINISH_DEFAULTS[finish];
  return {
    color,
    finish,
    metalness: d.metalness,
    roughness: d.roughness,
    clearcoat: d.clearcoat,
    opacity: d.opacity,
    emissive: color,
    emissiveIntensity: d.emissiveIntensity,
  };
}

export const SHAPE_LABELS: Record<ShapeKind, string> = {
  cube: 'Cube',
  cuboid: 'Cuboid / Box',
  sphere: 'Sphere (Solid)',
  hollow_sphere: 'Hollow Sphere (Shell)',
  cylinder: 'Cylinder (Solid)',
  hollow_cylinder: 'Hollow Cylinder (Pipe)',
  cone: 'Cone',
  torus: 'Torus (Donut)',
  ellipsoid: 'Ellipsoid',
  pyramid: 'Pyramid',
  prism: 'Polygonal Prism',
  circular_lamina: 'Circular Lamina (2D)',
  disc: 'Disc (2D Sheet)',
  ring: 'Ring / Annulus (2D)',
  rect_lamina: 'Rectangular Lamina (2D)',
  triangle_lamina: 'Triangle Lamina (2D)',
  polygon_lamina: 'N-Gon Lamina (2D)',
  ellipse_lamina: 'Ellipse Lamina (2D)',
  equation_shape: 'Equation Curve / Shape',
  arch_module: 'Arch Module',
  truss_column: 'Truss Column',
  kinetic_ring: 'Kinetic Ring',
  crystal_prism: 'Crystal Prism',
  stepped_tower: 'Stepped Tower',
  helix_ribbon: 'Helix Ribbon',
  beveled_cube: 'Beveled Block',
  lathe_cylinder: 'Lathe Spindle',
  geodesic_sphere: 'Geodesic Dome',
  extruded_hex: 'Hexagonal Extrusion',
  custom_extrude: '2D Slice Extrusion',
};

export const SHAPE_CATEGORIES: { id: string; label: string; shapes: ShapeKind[] }[] = [
  {
    id: 'solids_3d',
    label: 'Regular 3D Solids & Shells',
    shapes: [
      'cube', 'cuboid', 'sphere', 'hollow_sphere', 'cylinder',
      'hollow_cylinder', 'cone', 'torus', 'ellipsoid', 'pyramid', 'prism',
    ],
  },
  {
    id: 'lamina_2d',
    label: '2D Laminas & Planar Discs',
    shapes: [
      'circular_lamina', 'disc', 'ring', 'rect_lamina',
      'triangle_lamina', 'polygon_lamina', 'ellipse_lamina',
    ],
  },
  {
    id: 'math_eq',
    label: 'Mathematical Equations',
    shapes: ['equation_shape'],
  },
  {
    id: 'architectural',
    label: 'Architectural Modules',
    shapes: [
      'arch_module', 'truss_column', 'kinetic_ring', 'crystal_prism',
      'stepped_tower', 'helix_ribbon', 'beveled_cube', 'lathe_cylinder',
      'geodesic_sphere', 'extruded_hex',
    ],
  },
];

export type BlockCategory = 'events' | 'shape' | 'transform' | 'logic' | 'motion';

export type BlockType =
  | 'event_start'
  | 'event_broadcast'
  | 'event_listen'
  | 'event_wait'
  | 'shape'
  | 'move'
  | 'rotate'
  | 'rotate_line'
  | 'scale'
  | 'action_color'
  | 'action_visibility'
  | 'repeat'
  | 'if_cond'
  | 'set_var'
  | 'anim_rotate'
  | 'anim_wave'
  | 'anim_orbit'
  | 'anim_pulse'
  | 'anim_kinematic';

export type KinematicMode =
  | 'projectile'
  | 'freefall'
  | 'pendulum'
  | 'spring_shm'
  | 'linear_accel'
  | 'string_break'
  | 'bounce_ball';

export interface BlockNode {
  id: string;
  type: BlockType;
  label: string;
  enabled: boolean;
  eventName?: string;
  waitSec?: number;
  actionColor?: string;
  actionEmissiveIntensity?: number;
  actionVisible?: boolean;
  shapeKind?: ShapeKind;
  width?: string | number;
  height?: string | number;
  depth?: string | number;
  shapeParams?: ShapeParams;
  color?: string;
  finish?: MaterialFinish;
  name?: string;
  x?: string | number;
  y?: string | number;
  z?: string | number;
  linePoint?: Vec3Tuple;
  lineDirection?: Vec3Tuple;
  lineAngleDeg?: string | number;
  count?: string | number;
  iteratorVar?: string;
  varName?: string;
  varValue?: string | number;
  condition?: string;
  axis?: 'x' | 'y' | 'z';
  plane?: 'xz' | 'xy' | 'yz';
  speed?: string | number;
  amplitude?: string | number;
  frequency?: string | number;
  radius?: string | number;
  minScale?: string | number;
  maxScale?: string | number;
  phase?: string | number;
  easing?: EasingKind;
  kinematicMode?: KinematicMode;
  vx?: string | number;
  vy?: string | number;
  vz?: string | number;
  ax?: string | number;
  ay?: string | number;
  az?: string | number;
  gravity?: string | number;
  floorY?: string | number;
  restitution?: string | number;
  pendulumLength?: string | number;
  thetaMaxDeg?: string | number;
  springOmega?: string | number;
  duration?: string | number;
  breakTime?: string | number;
  loopMotion?: boolean;
  children?: BlockNode[];
}

export type EasingKind = 'linear' | 'ease-in' | 'ease-out' | 'bounce';

export const EASING_LABELS: Record<EasingKind, string> = {
  linear: 'Steady (Linear)',
  'ease-in': 'Gentle Start (Ease-In)',
  'ease-out': 'Smooth Land (Ease-Out)',
  bounce: 'Bouncy Spring',
};

export interface MotionTrack {
  kind: 'rotate' | 'wave' | 'orbit' | 'pulse' | 'pivot_rotate' | 'kinematic' | 'waypoint_path';
  axis?: 'x' | 'y' | 'z';
  plane?: 'xz' | 'xy' | 'yz';
  speed: number;
  amplitude: number;
  frequency: number;
  radius: number;
  minScale: number;
  maxScale: number;
  phase: number;
  easing?: EasingKind;
  showCurve?: boolean;
  curveColor?: string;
  pivotPoint?: Vec3Tuple;
  pivotAxis?: Vec3Tuple;
  kinematicMode?: KinematicMode;
  initialVelocity?: Vec3Tuple;
  acceleration?: Vec3Tuple;
  gravity?: number;
  floorY?: number;
  restitution?: number;
  startYOffset?: number;
  pendulumLength?: number;
  thetaMaxDeg?: number;
  springOmega?: number;
  duration?: number;
  breakTime?: number;
  loopMotion?: boolean;
  waypoints?: Vec3Tuple[];
  pathClosed?: boolean;
  pathSmooth?: boolean;
}

export interface CustomSlicePathData {
  points: Vec2Tuple[];
  extrudeDepth: number;
  closed: boolean;
  planeQuaternion: QuatTuple;
  planeOrigin: Vec3Tuple;
}

export interface ObjectEditAttachment {
  id: string;
  kind: 'ink_2d' | 'ink_3d' | 'stamp_shape';
  shapeKind?: ShapeKind;
  pointsLocal?: Vec3Tuple[];
  localPosition: Vec3Tuple;
  localQuaternion: QuatTuple;
  dimensions: Vec3Tuple;
  tubeRadius?: number;
  color: string;
  finish: MaterialFinish;
}

export interface ScheduledObjectAction {
  time: number;
  kind: 'color' | 'visibility';
  color?: string;
  emissiveIntensity?: number;
  visible?: boolean;
  sourceEvent?: string;
}

export interface EventSignalEdge {
  id: string;
  fromObjectId: string;
  fromObjectName: string;
  toObjectId: string;
  toObjectName: string;
  senderName?: string;
  receiverName?: string;
  eventName: string;
  triggerTime: number;
}

export interface SceneObjectSpec {
  id: string;
  name: string;
  objectClass?: string;
  source: 'blocks' | 'nodes' | 'slice2d' | 'manual' | 'interpreted';
  shapeKind: ShapeKind;
  dimensions: Vec3Tuple;
  shapeParams?: ShapeParams;
  basePosition: Vec3Tuple;
  baseRotation: Vec3Tuple;
  baseScale: Vec3Tuple;
  baseQuaternion?: QuatTuple;
  lineRotation?: LineRotationSpec;
  material: MaterialParams;
  motionTracks: MotionTrack[];
  customPath?: CustomSlicePathData;
  attachments?: ObjectEditAttachment[];
  visible: boolean;
}

export interface ObjectOverride {
  visible?: boolean;
  absolutePosition?: Vec3Tuple;
  positionOffset?: Vec3Tuple;
  rotationOffset?: Vec3Tuple;
  baseQuaternion?: QuatTuple;
  scaleMultiplier?: Vec3Tuple;
  dimensionsOverride?: Vec3Tuple;
  shapeParamsOverride?: ShapeParams;
  colorOverride?: string;
  finishOverride?: MaterialFinish;
  emissiveIntensityOverride?: number;
  opacityOverride?: number;
  wireframeOverride?: boolean;
  flatShadingOverride?: boolean;
  doubleSidedOverride?: boolean;
  extraMotionTracks?: MotionTrack[];
  replaceMotionTracks?: MotionTrack[];
  eventMotionTracks?: MotionTrack[];
  eventActions?: ScheduledObjectAction[];
  eventStartTime?: number;
  defaultEasing?: EasingKind;
  trackEasings?: Record<number, EasingKind>;
  showMotionCurve?: boolean;
  motionCurveColor?: string;
}

export interface EvaluatedObjectState {
  id: string;
  spec: SceneObjectSpec;
  visible: boolean;
  position: Vec3Tuple;
  rotation: Vec3Tuple;
  quaternion?: QuatTuple;
  scale: Vec3Tuple;
  dimensions: Vec3Tuple;
  shapeParams: ShapeParams;
  material: MaterialParams;
  motionTracks: MotionTrack[];
  hasOverride: boolean;
  showMotionCurve: boolean;
  motionCurveColor?: string;
  sourceTime?: number;
}

export interface ReferenceFrameState {
  id: string;
  name: string;
  origin: Vec3Tuple;
  orientation: 'xy' | 'xz' | 'yz' | 'custom';
  units: 'm' | 'cm';
}

export type FrameMotionKind =
  | 'inertial_static'
  | 'constant_velocity'
  | 'linear_accelerating'
  | 'rotating_turntable'
  | 'circular_orbit'
  | 'follow_object';

export interface CustomReferenceFrame {
  id: string;
  name: string;
  color: string;
  motionKind: FrameMotionKind;
  initialOrigin: Vec3Tuple;
  initialRotation: Vec3Tuple;
  velocity: Vec3Tuple;
  acceleration: Vec3Tuple;
  angularSpeed: number;
  pivotPoint: Vec3Tuple;
  pivotAxis: Vec3Tuple;
  orbitRadius: number;
  orbitPlane: 'xz' | 'xy' | 'yz';
  lockOrientationToMotion: boolean;
  attachObjectId?: string | null;
  cameraMode?: 'orbit_in_frame' | 'first_person_gaze';
  cameraYawDeg?: number;
  cameraPitchDeg?: number;
  cameraOffset: Vec3Tuple;
  cameraLookAt: 'origin' | 'forward' | 'target_object';
  showAxes: boolean;
}

export interface FixedAxisLinePreview {
  origin: Vec3Tuple;
  direction: Vec3Tuple;
  equation: string;
}

export interface FixedCameraGazeState {
  enabled: boolean;
  position: Vec3Tuple;
  yawDeg: number;
  pitchDeg: number;
}

export interface EvaluatedReferenceFrame {
  frame: CustomReferenceFrame;
  origin: Vec3Tuple;
  quaternion: QuatTuple;
  linearVelocity: Vec3Tuple;
  linearAcceleration: Vec3Tuple;
  angularVelocity: Vec3Tuple;
}

export interface RelativeKinematicsReadout {
  frameId: string;
  frameName: string;
  objectId: string;
  objectName: string;
  worldPos: Vec3Tuple;
  worldVel: Vec3Tuple;
  worldAccel: Vec3Tuple;
  relPos: Vec3Tuple;
  relVel: Vec3Tuple;
  relAccel: Vec3Tuple;
  eulerFictitiousPerKg: Vec3Tuple;
  centrifugalPerKg: Vec3Tuple;
  coriolisPerKg: Vec3Tuple;
  linearPseudoPerKg: Vec3Tuple;
  totalPseudoforcePerKg: Vec3Tuple;
}

export interface BoundaryHitInfo {
  time: number;
  actorName: string;
  actorKind: 'object' | 'frame';
  distance: number;
  boundaryRadius: number;
  position: Vec3Tuple;
}

export interface SlicePlaneState {
  position: Vec3Tuple;
  rotation: Vec3Tuple;
  quaternion: QuatTuple;
  linePoint: Vec3Tuple;
  lineDirection: Vec3Tuple;
  lineAngle: number;
  lineBasePosition: Vec3Tuple;
  lineBaseQuaternion: QuatTuple;
  width: number;
  height: number;
  visible: boolean;
  clipEnabled: boolean;
}

export type CameraPreset = 'iso' | 'front' | 'top' | 'side' | 'slice' | 'focus';
export type CameraProjection = 'perspective' | 'orthographic';
export type GeneratorSource = 'blocks' | 'nodes' | 'both';
export type CoordDisplayMode = 'cartesian' | 'spherical' | 'slice_uv';
export type RightTab =
  | 'interpret'
  | 'frames'
  | 'motion'
  | 'plot-studio'
  | 'blocks'
  | 'nodes'
  | 'slice2d'
  | 'objects'
  | 'slice_ctrl'
  | 'home';

export interface ProjectedScenePayload {
  objects: SceneObjectSpec[];
  overrides: Record<string, ObjectOverride>;
  slicePlane: SlicePlaneState;
  referenceFrame?: ReferenceFrameState;
  frames?: CustomReferenceFrame[];
  activeFrameId?: string;
  cameraFrameId?: string | null;
  fixedCameraGaze?: FixedCameraGazeState;
  boundaryRadius?: number;
  selectedId: string | null;
  selectedIds?: string[];
  editingObjectId: string | null;
  isPlaying: boolean;
  timeSpeed: number;
  simTime: number;
  showMotionCurves: boolean;
  zoomScale: number;
  cameraProjection?: CameraProjection;
  sentAt: number;
}

export type PlotKind =
  | 'surface_3d'
  | 'parametric_3d'
  | 'vector_3d'
  | 'cartesian_2d'
  | 'polar_2d'
  | 'heatmap_2d';

export type PlotColorMap = 'cyan_magenta' | 'thermal' | 'emerald_sky' | 'viridis';

export interface PlotSliceAxisState {
  enabled: boolean;
  axis: 'x' | 'y' | 'z';
  position: number;
}

export interface PlotSpec {
  id: string;
  title: string;
  kind: PlotKind;
  exprZ: string;
  exprX: string;
  exprY: string;
  exprR: string;
  vecU: string;
  vecV: string;
  vecW: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  tMin: number;
  tMax: number;
  resolution: number;
  zScale: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  colorMap: PlotColorMap;
  wireframeOverlay: boolean;
  slice: PlotSliceAxisState;
}

export interface SavedFormaModel {
  id: string;
  name: string;
  presetId: string;
  objectCount: number;
  updatedAt: string;
  xml: string;
}
