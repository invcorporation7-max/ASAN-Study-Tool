import {
  EasingKind,
  EvaluatedObjectSpec,
  ObjectOverride,
  SceneObjectSpec,
  Vec2Tuple,
  Vec3Tuple,
} from '../types/studio';

const CURVE_PALETTE = [
  '#38bdf8',
  '#f59e0b',
  '#34d399',
  '#a78bfa',
  '#fb7185',
  '#22d3ee',
  '#facc15',
];

export function applyEasing(tNorm: number, easing: EasingKind = 'linear'): number {
  const t = Math.max(0, Math.min(1, tNorm));
  if (easing === 'linear') return t;
  if (easing === 'ease-in') return t * t * t;
  if (easing === 'ease-out') {
    const inv = 1 - t;
    return 1 - inv * inv * inv;
  }
  // bounce
  const n1 = 7.5625;
  const d1 = 2.75;
  if (t < 1 / d1) {
    return n1 * t * t;
  } else if (t < 2 / d1) {
    const x = t - 1.5 / d1;
    return n1 * x * x + 0.75;
  } else if (t < 2.5 / d1) {
    const x = t - 2.25 / d1;
    return n1 * x * x + 0.9375;
  } else {
    const x = t - 2.625 / d1;
    return n1 * x * x + 0.984375;
  }
}

export function resolveMotionCurveColor(
  spec: SceneObjectSpec,
  override?: ObjectOverride,
  objIndex = 0
): string {
  if (override?.motionCurveColor) return override.motionCurveColor;
  return spec.material.color || CURVE_PALETTE[objIndex % CURVE_PALETTE.length];
}

export function sampleEasingCurvePoints(
  easing: EasingKind = 'linear',
  steps = 36
): Vec2Tuple[] {
  const pts: Vec2Tuple[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push([t, applyEasing(t, easing)]);
  }
  return pts;
}

export function sampleObjectMotionCurve3D(
  spec: SceneObjectSpec,
  override: ObjectOverride | undefined,
  evalFn: (spec: SceneObjectSpec, ov: ObjectOverride | undefined, t: number) => EvaluatedObjectSpec,
  steps = 72
): { points: Vec3Tuple[] } {
  const points: Vec3Tuple[] = [];
  // Sample one smooth period (e.g., 8 seconds) so trajectories form closed/representative dotted curves
  const duration = 8.0;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * duration;
    const ev = evalFn(spec, override, t);
    const yOff = ev.spec.dimensions[1] * ev.scale[1] * 0.45;
    points.push([
      Number(ev.position[0].toFixed(3)),
      Number((ev.position[1] + yOff).toFixed(3)),
      Number(ev.position[2].toFixed(3)),
    ]);
  }
  return { points };
}
