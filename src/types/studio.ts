export type Vec2Tuple = [number, number];
export type Vec3Tuple = [number, number, number];
export type QuatTuple = [number, number, number, number];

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

export const SHAPE_LABELS: Record<ShapeKind, string> = {
  cube: 'Cube',
  cuboid: 'Cuboid / Box',
  sphere: 'Solid Sphere',
  hollow_sphere: 'Hollow Sphere Shell',
  cylinder: 'Solid Cylinder',
  hollow_cylinder: 'Hollow Cylinder',
  cone: 'Cone',
  torus: 'Torus Ring',
  ellipsoid: 'Ellipsoid',
  pyramid: 'Pyramid',
  prism: 'Polygonal Prism',
  circular_lamina: 'Circular Lamina (2D)',
  disc: 'Thick Disc',
  ring: 'Annular Ring (2D)',
  rect_lamina: 'Rectangular Lamina (2D)',
  triangle_lamina: 'Triangular Lamina (2D)',
  polygon_lamina: 'Polygon Lamina (2D)',
  ellipse_lamina: 'Elliptical Lamina (2D)',
  equation_shape: 'Equation / Curve Shape',
  arch_module: 'Arch Module',
  truss_column: 'Truss Column',
  kinetic_ring: 'Kinetic Ring Assembly',
  crystal_prism: 'Crystal Prism',
  stepped_tower: 'Stepped Tower',
  helix_ribbon: 'Helix Ribbon',
  beveled_cube: 'Beveled Cube',
  lathe_cylinder: 'Lathe Cylinder',
  geodesic_sphere: 'Geodesic Sphere',
  extruded_hex: 'Extruded Hexagon',
  custom_extrude: 'Custom 2D Extrusion',
};

export const SHAPE_CATEGORIES: Record<
  ShapeKind,
  'regular3d' | 'lamina2d' | 'assembly' | 'equation'
> = {
  cube: 'regular3d',
  cuboid: 'regular3d',
  sphere: 'regular3d',
  hollow_sphere: 'regular3d',
  cylinder: 'regular3d',
  hollow_cylinder: 'regular3d',
  cone: 'regular3d',
  torus: 'regular3d',
  ellipsoid: 'regular3d',
  pyramid: 'regular3d',
  prism: 'regular3d',
  circular_lamina: 'lamina2d',
  disc: 'lamina2d',
  ring: 'lamina2d',
  rect_lamina: 'lamina2d',
  triangle_lamina: 'lamina2d',
  polygon_lamina: 'lamina2d',
  ellipse_lamina: 'lamina2d',
  equation_shape: 'equation',
  arch_module: 'assembly',
  truss_column: 'assembly',
  kinetic_ring: 'assembly',
  crystal_prism: 'assembly',
  stepped_tower: 'assembly',
  helix_ribbon: 'assembly',
  beveled_cube: 'assembly',
  lathe_cylinder: 'assembly',
  geodesic_sphere: 'assembly',
  extruded_hex: 'assembly',
  custom_extrude: 'lamina2d',
};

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
  opacity: number;
  clearcoat: number;
  emissive: string;
  emissiveIntensity: number;
  wireframe: boolean;
  flatShading: boolean;
  castShadow: boolean;
  doubleSided: boolean;
  transparent: boolean;
}

export const FINISH_DEFAULTS: Record<MaterialFinish, Partial<MaterialParams>> = {
  anodized: {
    metalness: 0.72,
    roughness: 0.28,
    clearcoat: 0.35,
    opacity: 1,
    transparent: false,
  },
  brushed_brass: {
    metalness: 0.88,
    roughness: 0.24,
    clearcoat: 0.2,
    opacity: 1,
    transparent: false,
  },
  matte_ceramic: {
    metalness: 0.08,
    roughness: 0.68,
    clearcoat: 0.12,
    opacity: 1,
    transparent: false,
  },
  frosted_glass: {
    metalness: 0.1,
    roughness: 0.14,
    clearcoat: 0.85,
    opacity: 0.56,
    transparent: true,
    doubleSided: true,
  },
  carbon: {
    metalness: 0.42,
    roughness: 0.44,
    clearcoat: 0.48,
    opacity: 1,
    transparent: false,
  },
};

export function createMaterialParams(
  color: string,
  finish: MaterialFinish = 'anodized'
): MaterialParams {
  const preset = FINISH_DEFAULTS[finish] || FINISH_DEFAULTS.anodized;
  return {
    color,
    finish,
    metalness: preset.metalness ?? 0.72,
    roughness: preset.roughness ?? 0.28,
    opacity: preset.opacity ?? 1,
    clearcoat: preset.clearcoat ?? 0.35,
    emissive: '#000000',
    emissiveIntensity: 0,
    wireframe: false,
    flatShading: false,
    castShadow: true,
    doubleSided: preset.doubleSided ?? false,
    transparent: preset.transparent ?? false,
  };
}

export type EquationMode = 'explicit_2d' | 'lines_2d' | 'parametric_2d' | 'parametric_3d';

export interface ShapeParams {
  side?: number;
  width?: number;
  height?: number;
  depth?: number;
  radius?: number;
  innerRadius?: number;
  tubeRadius?: number;
  sides?: number;
  thickness?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  cutaway?: boolean;
  equationMode?: EquationMode;
  equationsText?: string;
  eqX?: string;
  eqY?: string;
  eqZ?: string;
  tMin?: number;
  tMax?: number;
  closed?: boolean;
}

export type EasingKind = 'linear' | 'ease-in' | 'ease-out' | 'bounce';

export const EASING_LABELS: Record<EasingKind, string> = {
  linear: 'Linear',
  'ease-in': 'Ease-In',
  'ease-out': 'Ease-Out',
  bounce: 'Bounce',
};

export interface MotionTrack {
  kind: 'rotate' | 'wave' | 'orbit' | 'pulse';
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
}

export type BlockType =
  | 'shape'
  | 'move'
  | 'rotate'
  | 'rotate_line'
  | 'scale'
  | 'repeat'
  | 'if_cond'
  | 'set_var'
  | 'anim_rotate'
  | 'anim_wave'
  | 'anim_orbit'
  | 'anim_pulse';

export type BlockCategory = 'shape' | 'transform' | 'logic' | 'motion';

export interface BlockNode {
  id: string;
  type: BlockType;
  enabled: boolean;
  shapeKind?: ShapeKind;
  label?: string;
  color?: string;
  finish?: MaterialFinish;
  useInlinePose?: boolean;
  width?: string;
  height?: string;
  depth?: string;
  radius?: string;
  innerRadius?: string;
  tubeRadius?: string;
  sides?: string;
  thickness?: string;
  equationMode?: EquationMode;
  equationsText?: string;
  eqX?: string;
  eqY?: string;
  eqZ?: string;
  tMin?: string;
  tMax?: string;
  posX?: string;
  posY?: string;
  posZ?: string;
  x?: string;
  y?: string;
  z?: string;
  linePx?: string;
  linePy?: string;
  linePz?: string;
  lineDx?: string;
  lineDy?: string;
  lineDz?: string;
  lineAngle?: string;
  count?: string;
  varName?: string;
  condition?: string;
  expr?: string;
  axis?: 'x' | 'y' | 'z';
  plane?: 'xz' | 'xy' | 'yz';
  speed?: string;
  amplitude?: string;
  frequency?: string;
  minScale?: string;
  maxScale?: string;
  phase?: string;
  children?: BlockNode[];
}

export interface ObjectEditAttachment {
  id: string;
  kind: 'ink_2d' | 'ink_3d' | 'shape_2d' | 'shape_3d';
  label: string;
  color: string;
  points3D?: Vec3Tuple[];
  tubeRadius?: number;
  shapeKind?: ShapeKind;
  shapeParams?: ShapeParams;
  localPosition?: Vec3Tuple;
  localRotation?: Vec3Tuple;
}

export interface CustomPathSpec {
  points: Vec2Tuple[];
  extrudeDepth: number;
  closed: boolean;
  planeQuaternion: QuatTuple;
  planeOrigin: Vec3Tuple;
}

export interface SceneObjectSpec {
  id: string;
  name: string;
  source: 'blocks' | 'nodes' | 'slice2d' | 'manual';
  shapeKind: ShapeKind;
  dimensions: Vec3Tuple;
  shapeParams?: ShapeParams;
  basePosition: Vec3Tuple;
  baseRotation: Vec3Tuple;
  baseScale: Vec3Tuple;
  material: MaterialParams;
  motionTracks: MotionTrack[];
  visible: boolean;
  customPath?: CustomPathSpec;
  attachments?: ObjectEditAttachment[];
}

export interface ObjectOverride {
  visible?: boolean;
  material?: Partial<MaterialParams>;
  shapeParams?: Partial<ShapeParams>;
  absolutePosition?: Vec3Tuple;
  positionOffset?: Vec3Tuple;
  rotationOffset?: Vec3Tuple;
  scaleMultiplier?: Vec3Tuple;
  defaultEasing?: EasingKind;
  trackEasings?: Record<number, EasingKind>;
  extraMotionTracks?: MotionTrack[];
  showMotionCurve?: boolean;
  motionCurveColor?: string;
}

export interface EvaluatedObjectSpec {
  id: string;
  spec: SceneObjectSpec;
  shapeParams: ShapeParams;
  position: Vec3Tuple;
  rotation: Vec3Tuple;
  scale: Vec3Tuple;
  material: MaterialParams;
  motionTracks: MotionTrack[];
  visible: boolean;
  showMotionCurve: boolean;
  hasOverride: boolean;
}

export interface SlicePlaneState {
  visible: boolean;
  clipEnabled: boolean;
  position: Vec3Tuple;
  rotation: Vec3Tuple;
  quaternion: QuatTuple;
  planeSize: number;
  sliceTolerance: number;
  snapGrid: boolean;
  gridStep: number;
  showNearbyProjections: boolean;
  showLineAxis: boolean;
  lineOrigin: Vec3Tuple;
  lineDirection: Vec3Tuple;
  lineAngle: number;
  lineBasePosition: Vec3Tuple;
  lineBaseQuaternion: QuatTuple;
}

export type CameraPreset = 'iso' | 'front' | 'top' | 'side' | 'slice' | 'focus';
export type CoordDisplayMode = 'cartesian' | 'polar' | 'slice_uv';
export type GeneratorSource = 'blocks' | 'nodes' | 'combined';
export type RightTab = 'slice2d' | 'plane' | 'blocks' | 'nodes' | 'objects';
