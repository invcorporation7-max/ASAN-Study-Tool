export interface GravityPreset {
  id: string;
  label: string;
  shortLabel: string;
  value: number;
  description: string;
}

export const GRAVITY_PRESETS: GravityPreset[] = [
  { id: 'earth', label: 'Earth', shortLabel: 'Earth', value: 9.81, description: 'Standard Earth gravity' },
  { id: 'std10', label: 'Textbook 10', shortLabel: 'g=10', value: 10, description: 'Simplified exam value' },
  { id: 'moon', label: 'Moon', shortLabel: 'Moon', value: 1.62, description: 'Lunar surface gravity' },
  { id: 'mars', label: 'Mars', shortLabel: 'Mars', value: 3.72, description: 'Martian surface gravity' },
  { id: 'venus', label: 'Venus', shortLabel: 'Venus', value: 8.87, description: 'Venusian gravity' },
  { id: 'jupiter', label: 'Jupiter', shortLabel: 'Jup', value: 24.79, description: 'Gas giant cloud-top gravity' },
  { id: 'zero', label: 'Zero-G', shortLabel: '0 g', value: 0, description: 'Weightless / free fall' },
];

export const DEFAULT_GRAVITY = 9.81;

export function clampGravity(g: number): number {
  if (!Number.isFinite(g)) return DEFAULT_GRAVITY;
  return Math.max(0, Math.min(30, Number(g.toFixed(2))));
}

export function formatGravity(g: number): string {
  const val = clampGravity(g);
  return `${Number.isInteger(val) ? val : val.toFixed(2)} m/s²`;
}

export function getGravityPresetLabel(g: number): string | null {
  const match = GRAVITY_PRESETS.find((p) => Math.abs(p.value - g) < 0.05);
  return match ? match.label : null;
}

/** Shape IDs that represent circuits, pulley systems, mechanics parts, chemistry apparatus, or FBDs. */
export function isEnclosureRecommendedShape(category: string, shapeId: string): boolean {
  if (
    category === 'circuits' ||
    category === 'physics-fbd' ||
    category === 'mechanics-parts' ||
    category === 'chemistry'
  ) {
    return true;
  }
  return (
    shapeId.startsWith('elec-') ||
    shapeId.startsWith('mech-') ||
    shapeId.startsWith('fbd-') ||
    shapeId.startsWith('chem-') ||
    shapeId === 'inclined-pulley' ||
    shapeId === 'phasor-diagram' ||
    shapeId === 'linear-phasor'
  );
}

/** Shapes whose physics/readouts depend directly on gravitational acceleration g. */
export function isGravityDependentShape(shapeId: string): boolean {
  return (
    shapeId === 'inclined-pulley' ||
    shapeId === 'fbd-atwood' ||
    shapeId === 'fbd-stacked-blocks' ||
    shapeId === 'fbd-angled-pull' ||
    shapeId === 'fbd-banked-road' ||
    shapeId === 'fbd-pendulum' ||
    shapeId === 'fbd-elevator' ||
    shapeId === 'fbd-buoyancy' ||
    shapeId === 'fbd-ladder' ||
    shapeId === 'fbd-spring-mass' ||
    shapeId === 'mech-weight' ||
    shapeId === 'mech-mass-multi' ||
    shapeId === 'mech-wedge' ||
    shapeId === 'mech-inclined-plane' ||
    shapeId === 'mech-pulley'
  );
}
