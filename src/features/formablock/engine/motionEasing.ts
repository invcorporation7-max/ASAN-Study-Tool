import {
  EasingKind,
  EvaluatedObjectState,
  MotionTrack,
  ObjectOverride,
  SceneObjectSpec,
  Vec3Tuple,
} from '../types/studio';

export function easeOutBounce(x: number): number {
  const n1 = 7.5625;
  const d1 = 2.75;
  const t = Math.min(1, Math.max(0, x));
  if (t < 1 / d1) {
    return n1 * t * t;
  }
  if (t < 2 / d1) {
    const u = t - 1.5 / d1;
    return n1 * u * u + 0.75;
  }
  if (t < 2.5 / d1) {
    const u = t - 2.25 / d1;
    return n1 * u * u + 0.9375;
  }
  const u = t - 2.625 / d1;
  return n1 * u * u + 0.984375;
}

export function applyEasing(u: number, kind: EasingKind = 'linear'): number {
  const t = Math.min(1, Math.max(0, u));
  switch (kind) {
    case 'ease-in':
      return t * t;
    case 'ease-out':
      return 1 - (1 - t) * (1 - t);
    case 'bounce':
      return easeOutBounce(t);
    case 'linear':
    default:
      return t;
  }
}

export function applyPingPongEasing(rawAngleRad: number, kind: EasingKind = 'linear'): number {
  if (kind === 'linear') {
    return Math.sin(rawAngleRad);
  }
  const tau = Math.PI * 2;
  const phase = (((rawAngleRad + Math.PI * 0.5) % tau) + tau) % tau;
  const u = phase / tau;
  const tri = u <= 0.5 ? u * 2 : 2 * (1 - u);
  const eased = applyEasing(tri, kind);
  return -1 + 2 * eased;
}

export function evaluateWaypointPathPoint(
  waypoints: Vec3Tuple[],
  elapsedSec: number,
  durationSec = 4,
  closed = false,
  smooth = true,
  easing: EasingKind = 'linear'
): Vec3Tuple {
  if (!waypoints || waypoints.length === 0) return [0, 0, 0];
  if (waypoints.length === 1) return [...waypoints[0]];

  const dur = Math.max(0.25, durationSec);
  const rawMod = ((elapsedSec / dur) % 1 + 1) % 1;
  const easedU = Math.min(1, Math.max(0, applyEasing(rawMod, easing)));

  const n = waypoints.length;
  const segCount = closed ? n : n - 1;
  const scaled = easedU * segCount;
  const segIdx = closed
    ? Math.floor(scaled) % segCount
    : Math.min(segCount - 1, Math.floor(scaled));
  const t = easedU >= 1 && !closed ? 1 : scaled - Math.floor(scaled);

  const getPt = (idx: number): Vec3Tuple => {
    if (closed) {
      return waypoints[((idx % n) + n) % n];
    }
    if (idx < 0) {
      return [
        2 * waypoints[0][0] - waypoints[1][0],
        2 * waypoints[0][1] - waypoints[1][1],
        2 * waypoints[0][2] - waypoints[1][2],
      ];
    }
    if (idx >= n) {
      return [
        2 * waypoints[n - 1][0] - waypoints[n - 2][0],
        2 * waypoints[n - 1][1] - waypoints[n - 2][1],
        2 * waypoints[n - 1][2] - waypoints[n - 2][2],
      ];
    }
    return waypoints[idx];
  };

  const p1 = getPt(segIdx);
  const p2 = getPt(segIdx + 1);

  if (!smooth || n < 3) {
    return [
      p1[0] + (p2[0] - p1[0]) * t,
      p1[1] + (p2[1] - p1[1]) * t,
      p1[2] + (p2[2] - p1[2]) * t,
    ];
  }

  const p0 = getPt(segIdx - 1);
  const p3 = getPt(segIdx + 2);
  const t2 = t * t;
  const t3 = t2 * t;

  const evalAxis = (a: number, b: number, c: number, d: number) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);

  return [
    evalAxis(p0[0], p1[0], p2[0], p3[0]),
    evalAxis(p0[1], p1[1], p2[1], p3[1]),
    evalAxis(p0[2], p1[2], p2[2], p3[2]),
  ];
}

export function resolveEffectiveTracks(
  spec: SceneObjectSpec,
  override?: ObjectOverride
): MotionTrack[] {
  if (override?.replaceMotionTracks) {
    return override.replaceMotionTracks;
  }
  const base = [...spec.motionTracks];
  if (override?.eventMotionTracks) {
    base.push(...override.eventMotionTracks);
  }
  if (override?.extraMotionTracks) {
    base.push(...override.extraMotionTracks);
  }
  return base;
}

export interface SampledMotionCurve {
  points: Vec3Tuple[];
  color: string;
  isClosed: boolean;
}

export function sampleObjectMotionCurve3D(
  spec: SceneObjectSpec,
  override: ObjectOverride | undefined,
  evaluateAtTime: (s: SceneObjectSpec, o: ObjectOverride | undefined, t: number) => EvaluatedObjectState,
  simTime: number,
  numSamples = 72
): SampledMotionCurve | null {
  const tracks = resolveEffectiveTracks(spec, override);
  const positional = tracks.filter(
    (tr) => tr.kind !== 'rotate' && tr.kind !== 'pulse'
  );
  if (positional.length === 0) return null;

  const first = positional[0];
  let tStart = 0;
  let tEnd = 4;
  let isClosed = false;

  if (first.kind === 'waypoint_path') {
    tStart = 0;
    tEnd = Math.max(0.5, first.duration || 4);
    isClosed = Boolean(first.pathClosed);
  } else if (first.kind === 'kinematic') {
    const mode = first.kinematicMode || 'projectile';
    if (mode === 'string_break') {
      tStart = 0;
      tEnd = (first.breakTime ?? 2.4) + 3.6;
    } else if (mode === 'linear_accel') {
      tStart = 0;
      tEnd = Math.min(8, Math.max(2, first.duration || 6));
    } else if (mode === 'projectile') {
      tStart = 0;
      tEnd = Math.max(1.8, (first.duration || 2.5) * 1.05);
    } else {
      tStart = Math.max(0, simTime - 3);
      tEnd = tStart + 6;
    }
  } else if (first.kind === 'orbit') {
    const spd = Math.max(0.1, Math.abs(first.speed || 1));
    const period = (Math.PI * 2) / spd;
    tStart = 0;
    tEnd = period;
    isClosed = positional.length === 1;
  } else if (first.kind === 'wave') {
    const freq = Math.max(0.1, first.frequency || 1);
    tStart = 0;
    tEnd = 1 / freq;
    isClosed = true;
  } else {
    tStart = Math.max(0, simTime - 2);
    tEnd = tStart + 6;
  }

  const points: Vec3Tuple[] = [];
  for (let i = 0; i <= numSamples; i++) {
    const t = tStart + ((tEnd - tStart) * i) / numSamples;
    const ev = evaluateAtTime(spec, override, t);
    points.push([...ev.position]);
  }

  const color =
    override?.motionCurveColor ||
    first.curveColor ||
    override?.colorOverride ||
    spec.material.color ||
    '#38bdf8';

  return { points, color, isClosed };
}

export function convertObjectPathToWaypoints(
  spec: SceneObjectSpec,
  override: ObjectOverride | undefined,
  evaluateAtTime: (s: SceneObjectSpec, o: ObjectOverride | undefined, t: number) => EvaluatedObjectState,
  numWaypoints = 6
): { track: MotionTrack } {
  const existing = resolveEffectiveTracks(spec, override).find(
    (t) => t.kind === 'waypoint_path' && t.waypoints && t.waypoints.length >= 2
  );
  if (existing) {
    return { track: existing };
  }

  const sampled = sampleObjectMotionCurve3D(spec, override, evaluateAtTime, 0, Math.max(6, numWaypoints * 2));
  const waypoints: Vec3Tuple[] = [];
  if (sampled && sampled.points.length >= 2) {
    const count = Math.max(3, numWaypoints);
    for (let i = 0; i < count; i++) {
      const idx = Math.min(
        sampled.points.length - 1,
        Math.round((i * (sampled.points.length - 1)) / (sampled.isClosed ? count : count - 1))
      );
      const p = sampled.points[idx];
      waypoints.push([
        Number(p[0].toFixed(3)),
        Number(p[1].toFixed(3)),
        Number(p[2].toFixed(3)),
      ]);
    }
  } else {
    const p = override?.absolutePosition || spec.basePosition;
    waypoints.push(
      [Number((p[0] - 1.5).toFixed(3)), Number(p[1].toFixed(3)), Number(p[2].toFixed(3))],
      [Number(p[0].toFixed(3)), Number((p[1] + 1.2).toFixed(3)), Number(p[2].toFixed(3))],
      [Number((p[0] + 1.5).toFixed(3)), Number(p[1].toFixed(3)), Number(p[2].toFixed(3))]
    );
  }

  const track: MotionTrack = {
    kind: 'waypoint_path',
    speed: 1,
    amplitude: 0,
    frequency: 1,
    radius: 0,
    minScale: 1,
    maxScale: 1,
    phase: 0,
    duration: 4,
    easing: override?.defaultEasing || 'linear',
    showCurve: true,
    curveColor: override?.motionCurveColor || spec.material.color || '#38bdf8',
    waypoints,
    pathClosed: Boolean(sampled?.isClosed),
    pathSmooth: true,
  };

  return { track };
}
