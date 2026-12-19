import {
  BlockNode,
  CameraPreset,
  CustomReferenceFrame,
  MotionTrack,
  SceneObjectSpec,
  ShapeKind,
  Vec3Tuple,
  createMaterialParams,
} from '../types/studio';
import { FrameLabPresetId } from './referenceFrameEngine';

export interface ContextPromptSuggestion {
  id: string;
  label: string;
  prompt: string;
}

export interface LivePromptSuggestion {
  id: string;
  label: string;
  text: string;
  kind: 'replace' | 'append';
  description: string;
}

export const CONTEXT_PROMPT_SUGGESTIONS: ContextPromptSuggestion[] = [
  {
    id: 'projectile',
    label: 'Projectile motion (v=10m/s, g=10m/s²)',
    prompt: 'Show projectile motion with initial velocity = 10m/s, acceleration due to gravity=10m/s^2',
  },
  {
    id: 'pendulum',
    label: 'Simple pendulum (L=3m, g=9.8m/s²)',
    prompt: 'Simple pendulum of length 3m oscillating with angle 30 deg and g = 9.8m/s^2',
  },
  {
    id: 'freefall',
    label: 'Free fall drop from height = 6m',
    prompt: 'Object dropped from height = 6m under gravity g = 10m/s^2 with bounce restitution 0.65',
  },
  {
    id: 'spring',
    label: 'Spring oscillation (SHM)',
    prompt: 'Spring mass block oscillating with amplitude = 1.6m, spring stiffness k = 25 N/m, mass = 2 kg',
  },
  {
    id: 'incline',
    label: 'Inclined plane sliding block',
    prompt: 'Block sliding down an inclined plane of angle = 30 deg, length = 7m, g = 10m/s^2, friction = 0.1',
  },
  {
    id: 'orbit',
    label: 'Orbital satellite motion',
    prompt: 'Satellite orbiting central planet at radius = 4.2m with speed = 1.1 rad/s',
  },
  {
    id: 'collision',
    label: 'Two-object collision & broadcast trigger',
    prompt: 'Two spheres colliding head-on along x-axis with speed 4m/s and flash broadcast on impact',
  },
  {
    id: 'string_break',
    label: 'Circular string-break (Pseudoforce frame)',
    prompt: 'Particle tied to center with string of radius 3.5m rotating at 1.2 rad/s until string breaks at 2.4s in rotating camera frame',
  },
];

export interface InterpretedParamSpec {
  key: string;
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  step: number;
  provided: boolean;
  required: boolean;
  reason?: string;
  quickOptions?: number[];
}

export interface InterpretedPartSpec {
  id: string;
  name: string;
  objectClass: string;
  enabled: boolean;
  shapeKind: ShapeKind;
  dimensions: Vec3Tuple;
  position: Vec3Tuple;
  rotation: Vec3Tuple;
  color: string;
  tracks: MotionTrack[];
  scriptSummary: string;
  scriptBlocks: BlockNode[];
}

export interface ObservationFrameSuggestion {
  id: string;
  name: string;
  description: string;
  selectedAsActive: boolean;
  mountCamera: boolean;
  frame: CustomReferenceFrame;
}

export interface InterpretedArrangementPlan {
  id: string;
  title: string;
  summary: string;
  scenario: string;
  sourceMode: 'local' | 'ai';
  recommendedCamera: CameraPreset;
  params: InterpretedParamSpec[];
  equations: string[];
  metrics: { label: string; value: string }[];
  parts: InterpretedPartSpec[];
  observationFrames: ObservationFrameSuggestion[];
  fallbackPreset?: FrameLabPresetId;
}

export interface AiArrangementBlueprint {
  title: string;
  summary: string;
  recommendedCamera?: CameraPreset;
  params?: {
    key: string;
    label: string;
    value: number;
    unit?: string;
    provided?: boolean;
    required?: boolean;
    reason?: string;
    quickOptions?: number[];
  }[];
  equations?: string[];
  metrics?: { label: string; value: string }[];
  parts?: {
    name: string;
    objectClass: string;
    shapeKind: ShapeKind;
    dimensions: Vec3Tuple;
    position: Vec3Tuple;
    rotation?: Vec3Tuple;
    color: string;
    motionKind?: string;
    velocity?: Vec3Tuple;
    acceleration?: Vec3Tuple;
    gravity?: number;
    orbitRadius?: number;
    angularSpeed?: number;
    broadcastEvent?: string;
    broadcastDelaySec?: number;
    listenEvent?: string;
    actionColorOnEvent?: string;
  }[];
  observationFrames?: {
    name: string;
    description: string;
    motionKind: CustomReferenceFrame['motionKind'];
    velocity?: Vec3Tuple;
    acceleration?: Vec3Tuple;
    angularSpeed?: number;
    followPartIndex?: number;
    recommendedActive?: boolean;
    recommendedMountCamera?: boolean;
  }[];
}

export function getLiveSuggestionsForInput(query: string): LivePromptSuggestion[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return CONTEXT_PROMPT_SUGGESTIONS.slice(0, 4).map((s) => ({
      id: `rep_${s.id}`,
      label: s.label,
      text: s.prompt,
      kind: 'replace',
      description: 'Quick starter arrangement',
    }));
  }

  const out: LivePromptSuggestion[] = [];
  if (q.includes('projectile') || q.includes('launch')) {
    if (!q.includes('angle') && !q.includes('deg') && !q.includes('°')) {
      out.push({
        id: 'app_proj_angle',
        label: '+ Launch Angle = 45°',
        text: 'launch angle = 45 deg, initial height = 0.5m',
        kind: 'append',
        description: 'Specify launch angle & initial elevation',
      });
    }
    if (!q.includes('gravity') && !/\bg\s*=/.test(q)) {
      out.push({
        id: 'app_proj_g',
        label: '+ Gravity g = 9.8 m/s²',
        text: 'g = 9.8 m/s^2',
        kind: 'append',
        description: 'Add standard Earth gravity',
      });
    }
  } else if (q.includes('pendulum')) {
    if (!q.includes('angle') && !q.includes('deg')) {
      out.push({
        id: 'app_pend_ang',
        label: '+ Angle = 30 deg',
        text: 'angle = 30 deg',
        kind: 'append',
        description: 'Set initial angular amplitude',
      });
    }
    if (!q.includes('g =') && !q.includes('gravity')) {
      out.push({
        id: 'app_pend_g',
        label: '+ g = 9.8 m/s²',
        text: 'g = 9.8 m/s^2',
        kind: 'append',
        description: 'Add gravitational field',
      });
    }
  } else if (q.includes('fall') || q.includes('drop')) {
    if (!q.includes('height')) {
      out.push({
        id: 'app_fall_h',
        label: '+ height = 6m',
        text: 'height = 6m',
        kind: 'append',
        description: 'Set drop height',
      });
    }
    if (!q.includes('restitution') && !q.includes('bounce')) {
      out.push({
        id: 'app_fall_e',
        label: '+ restitution = 0.6',
        text: 'restitution = 0.6',
        kind: 'append',
        description: 'Add bounce elasticity',
      });
    }
  }

  for (const s of CONTEXT_PROMPT_SUGGESTIONS) {
    if (out.length >= 4) break;
    if (
      s.label.toLowerCase().includes(q) ||
      s.prompt.toLowerCase().includes(q) ||
      q.split(/\s+/).some((w) => w.length > 2 && s.prompt.toLowerCase().includes(w))
    ) {
      out.push({
        id: `match_${s.id}`,
        label: s.label,
        text: s.prompt,
        kind: 'replace',
        description: 'Full structured prompt',
      });
    }
  }
  while (out.length < 4) {
    const next = CONTEXT_PROMPT_SUGGESTIONS[out.length % CONTEXT_PROMPT_SUGGESTIONS.length];
    if (!out.some((o) => o.text === next.prompt)) {
      out.push({
        id: `fill_${next.id}`,
        label: next.label,
        text: next.prompt,
        kind: 'replace',
        description: 'Example scenario',
      });
    } else break;
  }
  return out.slice(0, 4);
}

function extractNum(prompt: string, regexes: RegExp[]): { found: boolean; val?: number } {
  for (const re of regexes) {
    const m = prompt.match(re);
    if (m && m[1] !== undefined) {
      const n = Number(m[1]);
      if (Number.isFinite(n)) return { found: true, val: n };
    }
  }
  return { found: false };
}

export function interpretContextPrompt(prompt: string): InterpretedArrangementPlan {
  const q = prompt.toLowerCase();
  if (q.includes('pendulum')) {
    const lRes = extractNum(q, [/length\s*=?\s*([0-9.]+)/i, /\bl\s*=\s*([0-9.]+)/i]);
    const aRes = extractNum(q, [/angle\s*=?\s*([0-9.]+)/i, /([0-9.]+)\s*(?:deg|°)/i]);
    const gRes = extractNum(q, [/gravity\s*=?\s*([0-9.]+)/i, /\bg\s*=\s*([0-9.]+)/i]);
    const mRes = extractNum(q, [/mass\s*=?\s*([0-9.]+)/i]);
    return recomputePlan({
      id: 'plan_pendulum',
      title: 'Simple Pendulum OO Rig',
      summary: 'Pivot mount, suspension rod, oscillating bob & co-rotating pendulum frame.',
      scenario: 'pendulum',
      sourceMode: 'local',
      recommendedCamera: 'front',
      params: [
        { key: 'length', label: 'Length L', value: lRes.val ?? 3, unit: 'm', min: 0.5, max: 10, step: 0.25, provided: lRes.found, required: true, reason: 'Controls oscillation period T = 2π√(L/g)', quickOptions: [1.5, 3, 5] },
        { key: 'theta0', label: 'Start Angle θ₀', value: aRes.val ?? 30, unit: '°', min: 5, max: 80, step: 5, provided: aRes.found, required: true, reason: 'Angular release amplitude', quickOptions: [15, 30, 45] },
        { key: 'gravity', label: 'Gravity g', value: gRes.val ?? 9.8, unit: 'm/s²', min: 1, max: 25, step: 0.2, provided: gRes.found, required: false, quickOptions: [1.62, 9.8, 10] },
        { key: 'mass', label: 'Bob Mass', value: mRes.val ?? 1, unit: 'kg', min: 0.2, max: 20, step: 0.2, provided: mRes.found, required: false },
      ],
      equations: [],
      metrics: [],
      parts: [],
      observationFrames: [],
    });
  }

  if (q.includes('fall') || q.includes('drop')) {
    const hRes = extractNum(q, [/height\s*=?\s*([0-9.]+)/i, /\bh\s*=\s*([0-9.]+)/i]);
    const gRes = extractNum(q, [/gravity\s*=?\s*([0-9.]+)/i, /\bg\s*=\s*([0-9.]+)/i]);
    const eRes = extractNum(q, [/restitution\s*=?\s*([0-9.]+)/i, /bounce\s*=?\s*([0-9.]+)/i]);
    return recomputePlan({
      id: 'plan_freefall',
      title: 'Free Fall & Weightless Elevator Frame',
      summary: 'Vertical drop from tower height h with rebound and a freely falling frame (weightlessness).',
      scenario: 'freefall',
      sourceMode: 'local',
      recommendedCamera: 'front',
      params: [
        { key: 'height', label: 'Drop Height h', value: hRes.val ?? 6, unit: 'm', min: 1, max: 16, step: 0.5, provided: hRes.found, required: true, reason: 'Determines impact speed v = √(2gh)', quickOptions: [4, 6, 10] },
        { key: 'gravity', label: 'Gravity g', value: gRes.val ?? 10, unit: 'm/s²', min: 1, max: 25, step: 0.2, provided: gRes.found, required: false, quickOptions: [9.8, 10] },
        { key: 'restitution', label: 'Restitution e', value: eRes.val ?? 0.65, unit: '', min: 0, max: 0.92, step: 0.05, provided: eRes.found, required: false, quickOptions: [0, 0.5, 0.75] },
      ],
      equations: [],
      metrics: [],
      parts: [],
      observationFrames: [],
    });
  }

  if (q.includes('spring') || q.includes('shm') || q.includes('stiffness')) {
    const aRes = extractNum(q, [/amplitude\s*=?\s*([0-9.]+)/i]);
    const kRes = extractNum(q, [/stiffness\s*(?:k)?\s*=?\s*([0-9.]+)/i, /\bk\s*=\s*([0-9.]+)/i]);
    const mRes = extractNum(q, [/mass\s*=?\s*([0-9.]+)/i, /\bm\s*=\s*([0-9.]+)/i]);
    return recomputePlan({
      id: 'plan_spring',
      title: 'Spring-Mass Simple Harmonic Motion',
      summary: 'Horizontal harmonic oscillator with Helix coil and co-moving particle frame.',
      scenario: 'spring_shm',
      sourceMode: 'local',
      recommendedCamera: 'front',
      params: [
        { key: 'amplitude', label: 'Amplitude A', value: aRes.val ?? 1.6, unit: 'm', min: 0.3, max: 5, step: 0.1, provided: aRes.found, required: true, quickOptions: [1.0, 1.6, 2.5] },
        { key: 'stiffness', label: 'Stiffness k', value: kRes.val ?? 25, unit: 'N/m', min: 2, max: 200, step: 1, provided: kRes.found, required: true, quickOptions: [16, 25, 49] },
        { key: 'mass', label: 'Mass m', value: mRes.val ?? 2, unit: 'kg', min: 0.2, max: 20, step: 0.2, provided: mRes.found, required: false, quickOptions: [1, 2, 4] },
      ],
      equations: [],
      metrics: [],
      parts: [],
      observationFrames: [],
    });
  }

  if (q.includes('incline') || q.includes('ramp') || q.includes('slope') || q.includes('sliding')) {
    const aRes = extractNum(q, [/angle\s*=?\s*([0-9.]+)/i, /([0-9.]+)\s*(?:deg|°)/i]);
    const lRes = extractNum(q, [/length\s*=?\s*([0-9.]+)/i]);
    const gRes = extractNum(q, [/gravity\s*=?\s*([0-9.]+)/i, /\bg\s*=\s*([0-9.]+)/i]);
    const fRes = extractNum(q, [/friction\s*=?\s*([0-9.]+)/i, /mu\s*=?\s*([0-9.]+)/i]);
    return recomputePlan({
      id: 'plan_incline',
      title: 'Inclined Plane Dynamics',
      summary: 'Wedge ramp + sliding block with frame co-accelerating down the slope.',
      scenario: 'incline',
      sourceMode: 'local',
      recommendedCamera: 'front',
      params: [
        { key: 'angle', label: 'Ramp Angle θ', value: aRes.val ?? 30, unit: '°', min: 10, max: 70, step: 5, provided: aRes.found, required: true, quickOptions: [20, 30, 45] },
        { key: 'length', label: 'Ramp Length', value: lRes.val ?? 7, unit: 'm', min: 3, max: 14, step: 0.5, provided: lRes.found, required: false },
        { key: 'gravity', label: 'Gravity g', value: gRes.val ?? 10, unit: 'm/s²', min: 1, max: 25, step: 0.2, provided: gRes.found, required: false },
        { key: 'friction', label: 'Friction μ', value: fRes.val ?? 0.1, unit: '', min: 0, max: 0.8, step: 0.05, provided: fRes.found, required: false },
      ],
      equations: [],
      metrics: [],
      parts: [],
      observationFrames: [],
    });
  }

  if (q.includes('string') || q.includes('orbit') || q.includes('satellite') || q.includes('rotating')) {
    const rRes = extractNum(q, [/radius\s*=?\s*([0-9.]+)/i, /\br\s*=\s*([0-9.]+)/i]);
    const wRes = extractNum(q, [/speed\s*=?\s*([0-9.]+)/i, /omega\s*=?\s*([0-9.]+)/i, /([0-9.]+)\s*rad\/s/i]);
    const bRes = extractNum(q, [/breaks?\s*(?:at)?\s*=?\s*([0-9.]+)/i]);
    return recomputePlan({
      id: 'plan_orbit',
      title: q.includes('string') ? 'Rotating Frame & String-Break' : 'Orbital Circular Motion',
      summary: 'Central pivot, orbiting body, optional snap broadcast, and co-rotating pseudoforce frame.',
      scenario: 'circular_orbit',
      sourceMode: 'local',
      recommendedCamera: 'top',
      params: [
        { key: 'radius', label: 'Radius R', value: rRes.val ?? 3.5, unit: 'm', min: 1, max: 10, step: 0.25, provided: rRes.found, required: true, quickOptions: [2.5, 3.5, 5] },
        { key: 'omega', label: 'Angular Speed ω', value: wRes.val ?? 1.15, unit: 'rad/s', min: 0.2, max: 4, step: 0.05, provided: wRes.found, required: true, quickOptions: [0.8, 1.15, 1.8] },
        { key: 'breakTime', label: 'String Break t_b', value: bRes.val ?? (q.includes('string') ? 2.4 : 0), unit: 's', min: 0, max: 12, step: 0.2, provided: bRes.found || !q.includes('string'), required: false, quickOptions: [0, 2.4, 4.0] },
      ],
      equations: [],
      metrics: [],
      parts: [],
      observationFrames: [],
    });
  }

  if (q.includes('collid') || q.includes('impact')) {
    const vRes = extractNum(q, [/speed\s*=?\s*([0-9.]+)/i, /velocity\s*=?\s*([0-9.]+)/i]);
    return recomputePlan({
      id: 'plan_collision',
      title: 'Two-Body Collision & Signal Event',
      summary: 'Head-on collision along X-axis with event broadcast flash ring & Center-of-Mass Galilean frame.',
      scenario: 'collision',
      sourceMode: 'local',
      recommendedCamera: 'front',
      params: [
        { key: 'v1', label: 'Left Sphere Speed', value: vRes.val ?? 4, unit: 'm/s', min: 1, max: 12, step: 0.5, provided: vRes.found, required: true, quickOptions: [2, 4, 6] },
        { key: 'v2', label: 'Right Sphere Speed', value: -3, unit: 'm/s', min: -12, max: 0, step: 0.5, provided: false, required: false, quickOptions: [0, -2, -4] },
        { key: 'xGap', label: 'Initial Separation', value: 6, unit: 'm', min: 2, max: 14, step: 0.5, provided: true, required: false },
      ],
      equations: [],
      metrics: [],
      parts: [],
      observationFrames: [],
    });
  }

  // Default: Projectile motion
  const vRes = extractNum(q, [/velocity\s*=?\s*([0-9.]+)/i, /\bv0?\s*=\s*([0-9.]+)/i, /([0-9.]+)\s*m\/s\b/i]);
  const aRes = extractNum(q, [/angle\s*=?\s*([0-9.]+)/i, /([0-9.]+)\s*(?:deg|°)/i]);
  const gRes = extractNum(q, [/gravity\s*=?\s*([0-9.]+)/i, /\bg\s*=\s*([0-9.]+)/i]);
  const yRes = extractNum(q, [/height\s*=?\s*([0-9.]+)/i, /\by0\s*=\s*([0-9.]+)/i]);
  const eRes = extractNum(q, [/restitution\s*=?\s*([0-9.]+)/i]);

  return recomputePlan({
    id: 'plan_projectile',
    title: 'Projectile Trajectory & Co-Moving Lab',
    summary: 'Splits projectile into Ground, Launcher, Ball (broadcast on impact), Range Flag, and Co-Moving Inertial Frame.',
    scenario: 'projectile',
    sourceMode: 'local',
    recommendedCamera: 'front',
    params: [
      { key: 'v0', label: 'Launch Speed v₀', value: vRes.val ?? 10, unit: 'm/s', min: 1, max: 30, step: 0.5, provided: vRes.found, required: true, reason: 'Sets kinetic launch velocity', quickOptions: [6, 10, 15] },
      { key: 'angle', label: 'Launch Angle θ', value: aRes.val ?? 45, unit: '°', min: 5, max: 85, step: 5, provided: aRes.found, required: true, reason: 'Needed to split v₀ into vx = v₀cosθ and vy = v₀sinθ', quickOptions: [30, 45, 60] },
      { key: 'gravity', label: 'Gravity g', value: gRes.val ?? 10, unit: 'm/s²', min: 1, max: 25, step: 0.2, provided: gRes.found, required: false, quickOptions: [9.8, 10] },
      { key: 'y0', label: 'Initial Height y₀', value: yRes.val ?? 0.5, unit: 'm', min: 0, max: 10, step: 0.25, provided: yRes.found, required: false, quickOptions: [0.5, 2, 4] },
      { key: 'restitution', label: 'Restitution e', value: eRes.val ?? 0, unit: '', min: 0, max: 0.9, step: 0.1, provided: eRes.found, required: false },
    ],
    equations: [],
    metrics: [],
    parts: [],
    observationFrames: [],
  });
}

function pVal(plan: InterpretedArrangementPlan, key: string, fb: number): number {
  return plan.params.find((p) => p.key === key)?.value ?? fb;
}

export function recomputePlan(plan: InterpretedArrangementPlan): InterpretedArrangementPlan {
  if (plan.sourceMode === 'ai' && plan.parts.length > 0) {
    return plan;
  }

  const next = { ...plan, params: plan.params.map((p) => ({ ...p })) };

  if (next.scenario === 'projectile') {
    const v0 = pVal(next, 'v0', 10);
    const angleDeg = pVal(next, 'angle', 45);
    const g = pVal(next, 'gravity', 10);
    const y0 = pVal(next, 'y0', 0.5);
    const th = (angleDeg * Math.PI) / 180;
    const vx = v0 * Math.cos(th);
    const vy = v0 * Math.sin(th);
    const flightTime = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * y0))) / Math.max(0.1, g);
    const maxHeight = y0 + (vy * vy) / (2 * g);
    const range = vx * flightTime;
    const xStart = -Math.min(8, range * 0.45);

    next.equations = [
      `x(t) = ${xStart.toFixed(2)} + ${vx.toFixed(2)}t`,
      `y(t) = ${y0.toFixed(2)} + ${vy.toFixed(2)}t − ${(0.5 * g).toFixed(2)}t²`,
    ];
    next.metrics = [
      { label: 'Range R', value: `${range.toFixed(2)} m` },
      { label: 'Max Height H', value: `${maxHeight.toFixed(2)} m` },
      { label: 'Flight Time T', value: `${flightTime.toFixed(2)} s` },
      { label: 'vx / vy', value: `${vx.toFixed(1)} / ${vy.toFixed(1)} m/s` },
    ];
    next.parts = [
      {
        id: 'part_ground',
        name: 'Ground Plane (Floor)',
        objectClass: 'GroundPlane',
        enabled: true,
        shapeKind: 'rect_lamina',
        dimensions: [Math.max(16, range + 6), 0.1, 4],
        position: [0, 0.05, 0],
        rotation: [0, 0, 0],
        color: '#334155',
        tracks: [],
        scriptSummary: 'Static reference ground slab',
        scriptBlocks: [],
      },
      {
        id: 'part_launcher',
        name: 'Launch Platform',
        objectClass: 'Launcher',
        enabled: true,
        shapeKind: 'stepped_tower',
        dimensions: [0.9, Math.max(0.5, y0), 0.9],
        position: [xStart, Math.max(0.25, y0 * 0.5), 0],
        rotation: [0, 0, 0],
        color: '#38bdf8',
        tracks: [],
        scriptSummary: 'Broadcasts "launch" on Start',
        scriptBlocks: [
          {
            id: 'sb_l_1',
            type: 'event_start',
            label: 'When Start Clicked',
            enabled: true,
            children: [{ id: 'sb_l_2', type: 'event_broadcast', label: 'Broadcast launch', enabled: true, eventName: 'launch' }],
          },
        ],
      },
      {
        id: 'part_ball',
        name: 'Projectile Sphere',
        objectClass: 'Projectile',
        enabled: true,
        shapeKind: 'sphere',
        dimensions: [0.7, 0.7, 0.7],
        position: [xStart, Math.max(0.35, y0), 0],
        rotation: [0, 0, 0],
        color: '#f59e0b',
        tracks: [
          {
            kind: 'kinematic',
            kinematicMode: 'projectile',
            initialVelocity: [vx, vy, 0],
            gravity: g,
            floorY: 0.35,
            duration: flightTime,
            loopMotion: true,
            speed: 1,
            amplitude: 0,
            frequency: 1,
            radius: 0,
            minScale: 1,
            maxScale: 1,
            phase: 0,
          },
        ],
        scriptSummary: `Launches at v=${v0}m/s, θ=${angleDeg}°, fires "impact"`,
        scriptBlocks: [
          {
            id: 'sb_b_1',
            type: 'event_start',
            label: 'When Start Clicked',
            enabled: true,
            children: [
              { id: 'sb_b_w', type: 'event_wait', label: 'Wait until impact', enabled: true, waitSec: Number(flightTime.toFixed(2)) },
              { id: 'sb_b_i', type: 'event_broadcast', label: 'Broadcast impact', enabled: true, eventName: 'impact' },
            ],
          },
        ],
      },
      {
        id: 'part_marker',
        name: 'Impact Range Flag',
        objectClass: 'Marker',
        enabled: true,
        shapeKind: 'cone',
        dimensions: [0.6, 1.0, 0.6],
        position: [xStart + range, 0.5, 0],
        rotation: [0, 0, 0],
        color: '#34d399',
        tracks: [],
        scriptSummary: 'Flashes gold when "impact" broadcast arrives',
        scriptBlocks: [
          {
            id: 'sb_m_1',
            type: 'event_listen',
            label: 'When I Receive impact',
            enabled: true,
            eventName: 'impact',
            children: [{ id: 'sb_m_c', type: 'action_color', label: 'Flash Gold', enabled: true, actionColor: '#facc15', actionEmissiveIntensity: 0.6 }],
          },
        ],
      },
    ];
    next.observationFrames = [
      {
        id: 'obs_ground',
        name: 'Inertial Ground Lab',
        description: 'Classic curved parabolic trajectory seen by a stationary observer.',
        selectedAsActive: false,
        mountCamera: false,
        frame: {
          id: 'obs_ground',
          name: 'Inertial Ground Lab',
          color: '#38bdf8',
          motionKind: 'inertial_static',
          initialOrigin: [0, 0, 0],
          initialRotation: [0, 0, 0],
          velocity: [0, 0, 0],
          acceleration: [0, 0, 0],
          angularSpeed: 0,
          pivotPoint: [0, 0, 0],
          pivotAxis: [0, 1, 0],
          orbitRadius: 4,
          orbitPlane: 'xz',
          lockOrientationToMotion: false,
          cameraMode: 'orbit_in_frame',
          cameraOffset: [0, 5, 14],
          cameraLookAt: 'origin',
          showAxes: false,
        },
      },
      {
        id: 'obs_comoving',
        name: `Co-Moving Frame (vx = ${vx.toFixed(1)} m/s)`,
        description: 'Moves horizontally with projectile vx so the parabola collapses into pure 1D vertical motion.',
        selectedAsActive: true,
        mountCamera: false,
        frame: {
          id: 'obs_comoving',
          name: `Co-Moving Frame (vx = ${vx.toFixed(1)} m/s)`,
          color: '#34d399',
          motionKind: 'constant_velocity',
          initialOrigin: [xStart, Math.max(0.35, y0), 0],
          initialRotation: [0, 0, 0],
          velocity: [vx, 0, 0],
          acceleration: [0, 0, 0],
          angularSpeed: 0,
          pivotPoint: [0, 0, 0],
          pivotAxis: [0, 1, 0],
          orbitRadius: 4,
          orbitPlane: 'xz',
          lockOrientationToMotion: false,
          cameraMode: 'orbit_in_frame',
          cameraOffset: [0, 3.5, 11],
          cameraLookAt: 'origin',
          showAxes: false,
        },
      },
    ];
    return next;
  }

  if (next.scenario === 'pendulum') {
    const L = pVal(next, 'length', 3);
    const th0 = pVal(next, 'theta0', 30);
    const g = pVal(next, 'gravity', 9.8);
    const period = 2 * Math.PI * Math.sqrt(L / Math.max(0.1, g));
    const pivotY = Math.max(3.6, L + 1.0);
    next.equations = [
      `θ(t) = ${th0.toFixed(1)}° cos(ωt)`,
      `T = 2π√(L/g) = ${period.toFixed(2)} s`,
    ];
    next.metrics = [
      { label: 'Period T', value: `${period.toFixed(2)} s` },
      { label: 'Angular Freq ω', value: `${Math.sqrt(g / L).toFixed(2)} rad/s` },
    ];
    next.parts = [
      {
        id: 'pend_pivot',
        name: 'Pivot Mount',
        objectClass: 'Pivot',
        enabled: true,
        shapeKind: 'cube',
        dimensions: [0.5, 0.5, 0.5],
        position: [0, pivotY, 0],
        rotation: [0, 0, 0],
        color: '#94a3b8',
        tracks: [],
        scriptSummary: 'Fixed overhead pivot anchor',
        scriptBlocks: [],
      },
      {
        id: 'pend_bob',
        name: 'Pendulum Bob',
        objectClass: 'Particle',
        enabled: true,
        shapeKind: 'sphere',
        dimensions: [0.75, 0.75, 0.75],
        position: [0, pivotY - L, 0],
        rotation: [0, 0, 0],
        color: '#f59e0b',
        tracks: [
          {
            kind: 'kinematic',
            kinematicMode: 'pendulum',
            pendulumLength: L,
            thetaMaxDeg: th0,
            gravity: g,
            speed: 1,
            amplitude: 0,
            frequency: 1,
            radius: 0,
            minScale: 1,
            maxScale: 1,
            phase: 0,
          },
        ],
        scriptSummary: `Harmonic swing L=${L}m, θ₀=${th0}°`,
        scriptBlocks: [],
      },
    ];
    next.observationFrames = [
      {
        id: 'pend_lab',
        name: 'Inertial Lab',
        description: 'Stationary Earth frame.',
        selectedAsActive: true,
        mountCamera: false,
        frame: {
          id: 'pend_lab',
          name: 'Inertial Lab',
          color: '#38bdf8',
          motionKind: 'inertial_static',
          initialOrigin: [0, 0, 0],
          initialRotation: [0, 0, 0],
          velocity: [0, 0, 0],
          acceleration: [0, 0, 0],
          angularSpeed: 0,
          pivotPoint: [0, 0, 0],
          pivotAxis: [0, 1, 0],
          orbitRadius: 4,
          orbitPlane: 'xz',
          lockOrientationToMotion: false,
          cameraMode: 'orbit_in_frame',
          cameraOffset: [0, 3, 10],
          cameraLookAt: 'origin',
          showAxes: false,
        },
      },
    ];
    return next;
  }

  if (next.scenario === 'freefall') {
    const h = pVal(next, 'height', 6);
    const g = pVal(next, 'gravity', 10);
    const e = pVal(next, 'restitution', 0.65);
    const tFall = Math.sqrt((2 * h) / Math.max(0.1, g));
    const vImp = g * tFall;
    next.equations = [`y(t) = ${h.toFixed(2)} − ½(${g.toFixed(1)})t²`, `v_impact = √(2gh) = ${vImp.toFixed(2)} m/s`];
    next.metrics = [
      { label: 'Drop Time', value: `${tFall.toFixed(2)} s` },
      { label: 'Impact Speed', value: `${vImp.toFixed(2)} m/s` },
    ];
    next.parts = [
      {
        id: 'ff_slab',
        name: 'Impact Pad',
        objectClass: 'GroundPlane',
        enabled: true,
        shapeKind: 'circular_lamina',
        dimensions: [4, 0.1, 4],
        position: [0, 0.05, 0],
        rotation: [0, 0, 0],
        color: '#34d399',
        tracks: [],
        scriptSummary: 'Ground floor pad',
        scriptBlocks: [],
      },
      {
        id: 'ff_sphere',
        name: 'Falling Sphere',
        objectClass: 'Projectile',
        enabled: true,
        shapeKind: 'sphere',
        dimensions: [0.7, 0.7, 0.7],
        position: [0, h, 0],
        rotation: [0, 0, 0],
        color: '#f59e0b',
        tracks: [
          {
            kind: 'kinematic',
            kinematicMode: 'freefall',
            gravity: g,
            floorY: 0.35,
            restitution: e,
            loopMotion: true,
            speed: 1,
            amplitude: 0,
            frequency: 1,
            radius: 0,
            minScale: 1,
            maxScale: 1,
            phase: 0,
          },
        ],
        scriptSummary: `Drops from ${h}m with bounce e=${e}`,
        scriptBlocks: [],
      },
    ];
    next.observationFrames = [
      {
        id: 'ff_elevator',
        name: 'Free-Falling Elevator Frame',
        description: 'Frame accelerates at -g so gravity vanishes (apparent weightlessness).',
        selectedAsActive: true,
        mountCamera: false,
        frame: {
          id: 'ff_elevator',
          name: 'Free-Falling Elevator Frame',
          color: '#a78bfa',
          motionKind: 'linear_accelerating',
          initialOrigin: [0, h, 0],
          initialRotation: [0, 0, 0],
          velocity: [0, 0, 0],
          acceleration: [0, -g, 0],
          angularSpeed: 0,
          pivotPoint: [0, 0, 0],
          pivotAxis: [0, 1, 0],
          orbitRadius: 4,
          orbitPlane: 'xz',
          lockOrientationToMotion: false,
          cameraMode: 'orbit_in_frame',
          cameraOffset: [0, 1.5, 9],
          cameraLookAt: 'origin',
          showAxes: false,
        },
      },
    ];
    return next;
  }

  if (next.scenario === 'spring_shm') {
    const A = pVal(next, 'amplitude', 1.6);
    const k = pVal(next, 'stiffness', 25);
    const m = pVal(next, 'mass', 2);
    const omega = Math.sqrt(k / Math.max(0.1, m));
    const T = (2 * Math.PI) / omega;
    next.equations = [`x(t) = ${A.toFixed(2)} cos(${omega.toFixed(2)}t)`, `ω = √(k/m) = ${omega.toFixed(2)} rad/s`];
    next.metrics = [
      { label: 'Angular Freq ω', value: `${omega.toFixed(2)} rad/s` },
      { label: 'Time Period T', value: `${T.toFixed(2)} s` },
    ];
    next.parts = [
      {
        id: 'sp_wall',
        name: 'Anchor Wall',
        objectClass: 'Anchor',
        enabled: true,
        shapeKind: 'cuboid',
        dimensions: [0.5, 2.2, 1.8],
        position: [-4.2, 1.1, 0],
        rotation: [0, 0, 0],
        color: '#64748b',
        tracks: [],
        scriptSummary: 'Fixed spring wall',
        scriptBlocks: [],
      },
      {
        id: 'sp_block',
        name: 'Oscillating Block',
        objectClass: 'Mass',
        enabled: true,
        shapeKind: 'cube',
        dimensions: [1.1, 1.1, 1.1],
        position: [0, 0.9, 0],
        rotation: [0, 0, 0],
        color: '#38bdf8',
        tracks: [
          {
            kind: 'kinematic',
            kinematicMode: 'spring_shm',
            axis: 'x',
            amplitude: A,
            springOmega: omega,
            speed: 1,
            frequency: 1,
            radius: 0,
            minScale: 1,
            maxScale: 1,
            phase: 0,
          },
        ],
        scriptSummary: `SHM x(t) along X with A=${A}m, ω=${omega.toFixed(2)}`,
        scriptBlocks: [],
      },
    ];
    next.observationFrames = [
      {
        id: 'sp_frame',
        name: 'Block Co-Moving Frame',
        description: 'Follows oscillating mass directly.',
        selectedAsActive: true,
        mountCamera: false,
        frame: {
          id: 'sp_frame',
          name: 'Block Co-Moving Frame',
          color: '#34d399',
          motionKind: 'follow_object',
          attachObjectId: 'sp_block',
          initialOrigin: [0, 0.9, 0],
          initialRotation: [0, 0, 0],
          velocity: [0, 0, 0],
          acceleration: [0, 0, 0],
          angularSpeed: 0,
          pivotPoint: [0, 0, 0],
          pivotAxis: [0, 1, 0],
          orbitRadius: 4,
          orbitPlane: 'xz',
          lockOrientationToMotion: false,
          cameraMode: 'orbit_in_frame',
          cameraOffset: [0, 3, 9],
          cameraLookAt: 'origin',
          showAxes: false,
        },
      },
    ];
    return next;
  }

  if (next.scenario === 'incline') {
    const angle = pVal(next, 'angle', 30);
    const L = pVal(next, 'length', 7);
    const g = pVal(next, 'gravity', 10);
    const mu = pVal(next, 'friction', 0.1);
    const th = (angle * Math.PI) / 180;
    const aNet = Math.max(0, g * (Math.sin(th) - mu * Math.cos(th)));
    const ax = aNet * Math.cos(th);
    const ay = -aNet * Math.sin(th);
    const dur = aNet > 0.05 ? Math.sqrt((2 * L) / aNet) : 4;
    next.equations = [`a = g(sinθ − μcosθ) = ${aNet.toFixed(2)} m/s²`];
    next.metrics = [
      { label: 'Net Accel a', value: `${aNet.toFixed(2)} m/s²` },
      { label: 'Slide Time', value: `${dur.toFixed(2)} s` },
    ];
    next.parts = [
      {
        id: 'inc_ramp',
        name: 'Inclined Wedge Ramp',
        objectClass: 'Ramp',
        enabled: true,
        shapeKind: 'cuboid',
        dimensions: [L, 0.25, 2.2],
        position: [0, Math.sin(th) * (L * 0.5) * 0.5 + 0.3, 0],
        rotation: [0, 0, -angle],
        color: '#475569',
        tracks: [],
        scriptSummary: `Tilted plane at -${angle}°`,
        scriptBlocks: [],
      },
      {
        id: 'inc_block',
        name: 'Sliding Block',
        objectClass: 'Mass',
        enabled: true,
        shapeKind: 'cube',
        dimensions: [0.9, 0.7, 0.9],
        position: [-Math.cos(th) * (L * 0.42), Math.sin(th) * (L * 0.42) + 0.9, 0],
        rotation: [0, 0, -angle],
        color: '#f59e0b',
        tracks: [
          {
            kind: 'kinematic',
            kinematicMode: 'linear_accel',
            initialVelocity: [0, 0, 0],
            acceleration: [ax, ay, 0],
            duration: dur,
            loopMotion: true,
            speed: 1,
            amplitude: 0,
            frequency: 1,
            radius: 0,
            minScale: 1,
            maxScale: 1,
            phase: 0,
          },
        ],
        scriptSummary: `Slides down incline at ${aNet.toFixed(2)} m/s²`,
        scriptBlocks: [],
      },
    ];
    next.observationFrames = [
      {
        id: 'inc_rest',
        name: 'Accelerating Block Rest Frame',
        description: `Non-inertial frame accelerating along slope (${aNet.toFixed(2)} m/s²)`,
        selectedAsActive: true,
        mountCamera: false,
        frame: {
          id: 'inc_rest',
          name: 'Accelerating Block Rest Frame',
          color: '#f59e0b',
          motionKind: 'linear_accelerating',
          initialOrigin: [0, 1.5, 0],
          initialRotation: [0, 0, 0],
          velocity: [0, 0, 0],
          acceleration: [ax, ay, 0],
          angularSpeed: 0,
          pivotPoint: [0, 0, 0],
          pivotAxis: [0, 1, 0],
          orbitRadius: 4,
          orbitPlane: 'xz',
          lockOrientationToMotion: false,
          cameraMode: 'orbit_in_frame',
          cameraOffset: [0, 4, 10],
          cameraLookAt: 'origin',
          showAxes: false,
        },
      },
    ];
    return next;
  }

  if (next.scenario === 'circular_orbit') {
    const R = pVal(next, 'radius', 3.5);
    const w = pVal(next, 'omega', 1.15);
    const tb = pVal(next, 'breakTime', 0);
    const ac = w * w * R;
    next.equations = [`v = ωR = ${(w * R).toFixed(2)} m/s`, `a_c = ω²R = ${ac.toFixed(2)} m/s²`];
    next.metrics = [
      { label: 'Tangential v', value: `${(w * R).toFixed(2)} m/s` },
      { label: 'Centripetal a_c', value: `${ac.toFixed(2)} m/s²` },
    ];
    next.parts = [
      {
        id: 'orb_hub',
        name: 'Central Anchor Hub',
        objectClass: 'CenterAnchor',
        enabled: true,
        shapeKind: 'geodesic_sphere',
        dimensions: [1.1, 1.1, 1.1],
        position: [0, 1.2, 0],
        rotation: [0, 0, 0],
        color: '#f59e0b',
        tracks: [],
        scriptSummary: 'Central pivot',
        scriptBlocks: [],
      },
      {
        id: 'orb_sat',
        name: tb > 0 ? 'String-Break Particle' : 'Orbital Satellite',
        objectClass: 'Satellite',
        enabled: true,
        shapeKind: 'sphere',
        dimensions: [0.68, 0.68, 0.68],
        position: [0, 1.2, 0],
        rotation: [0, 0, 0],
        color: '#38bdf8',
        tracks: [
          tb > 0
            ? {
                kind: 'kinematic',
                kinematicMode: 'string_break',
                radius: R,
                speed: w,
                breakTime: tb,
                plane: 'xz',
                duration: 60,
                loopMotion: false,
                amplitude: 0,
                frequency: 1,
                minScale: 1,
                maxScale: 1,
                phase: 0,
              }
            : {
                kind: 'orbit',
                plane: 'xz',
                radius: R,
                speed: w,
                amplitude: 0,
                frequency: 1,
                minScale: 1,
                maxScale: 1,
                phase: 0,
              },
        ],
        scriptSummary: tb > 0 ? `Breaks string at t=${tb}s` : `Circular orbit R=${R}m`,
        scriptBlocks: [],
      },
    ];
    next.observationFrames = [
      {
        id: 'orb_rot_frame',
        name: `Co-Rotating Frame (ω = ${w} rad/s)`,
        description: 'Exposes Centrifugal + Coriolis pseudoforces directly.',
        selectedAsActive: true,
        mountCamera: false,
        frame: {
          id: 'orb_rot_frame',
          name: `Co-Rotating Frame (ω = ${w} rad/s)`,
          color: '#f59e0b',
          motionKind: 'rotating_turntable',
          initialOrigin: [0, 0, 0],
          initialRotation: [0, 0, 0],
          velocity: [0, 0, 0],
          acceleration: [0, 0, 0],
          angularSpeed: w,
          pivotPoint: [0, 0, 0],
          pivotAxis: [0, 1, 0],
          orbitRadius: R,
          orbitPlane: 'xz',
          lockOrientationToMotion: true,
          cameraMode: 'orbit_in_frame',
          cameraOffset: [0, 11, 9],
          cameraLookAt: 'origin',
          showAxes: false,
        },
      },
    ];
    return next;
  }

  // collision
  const v1 = pVal(next, 'v1', 4);
  const v2 = pVal(next, 'v2', -3);
  const gap = pVal(next, 'xGap', 6);
  const tHit = gap / Math.max(0.2, Math.abs(v1 - v2));
  next.equations = [`t_impact = ${tHit.toFixed(2)} s`, `v_rel = ${Math.abs(v1 - v2).toFixed(2)} m/s`];
  next.metrics = [
    { label: 'Impact Time', value: `${tHit.toFixed(2)} s` },
    { label: 'Approach Speed', value: `${Math.abs(v1 - v2).toFixed(2)} m/s` },
  ];
  next.parts = [
    {
      id: 'col_a',
      name: 'Sphere A',
      objectClass: 'BodyA',
      enabled: true,
      shapeKind: 'sphere',
      dimensions: [0.85, 0.85, 0.85],
      position: [-gap / 2, 0.6, 0],
      rotation: [0, 0, 0],
      color: '#38bdf8',
      tracks: [
        {
          kind: 'kinematic',
          kinematicMode: 'linear_accel',
          initialVelocity: [v1, 0, 0],
          acceleration: [0, 0, 0],
          duration: tHit,
          loopMotion: true,
          speed: 1,
          amplitude: 0,
          frequency: 1,
          radius: 0,
          minScale: 1,
          maxScale: 1,
          phase: 0,
        },
      ],
      scriptSummary: `Broadcasts "impact_hit" at t=${tHit.toFixed(2)}s`,
      scriptBlocks: [
        {
          id: 'cb_1',
          type: 'event_start',
          label: 'When Start Clicked',
          enabled: true,
          children: [
            { id: 'cb_w', type: 'event_wait', label: 'Wait collision', enabled: true, waitSec: Number(tHit.toFixed(2)) },
            { id: 'cb_b', type: 'event_broadcast', label: 'Broadcast impact_hit', enabled: true, eventName: 'impact_hit' },
          ],
        },
      ],
    },
    {
      id: 'col_b',
      name: 'Sphere B',
      objectClass: 'BodyB',
      enabled: true,
      shapeKind: 'sphere',
      dimensions: [0.85, 0.85, 0.85],
      position: [gap / 2, 0.6, 0],
      rotation: [0, 0, 0],
      color: '#f59e0b',
      tracks: [
        {
          kind: 'kinematic',
          kinematicMode: 'linear_accel',
          initialVelocity: [v2, 0, 0],
          acceleration: [0, 0, 0],
          duration: tHit,
          loopMotion: true,
          speed: 1,
          amplitude: 0,
          frequency: 1,
          radius: 0,
          minScale: 1,
          maxScale: 1,
          phase: 0,
        },
      ],
      scriptSummary: 'Listens for "impact_hit"',
      scriptBlocks: [
        {
          id: 'cbb_1',
          type: 'event_listen',
          label: 'On impact_hit',
          enabled: true,
          eventName: 'impact_hit',
          children: [{ id: 'cbb_c', type: 'action_color', label: 'Impact Flash', enabled: true, actionColor: '#f43f5e', actionEmissiveIntensity: 0.6 }],
        },
      ],
    },
  ];
  next.observationFrames = [
    {
      id: 'col_com',
      name: 'Center-of-Mass Galilean Frame',
      description: 'Inertial frame moving at v_cm = (v1 + v2)/2.',
      selectedAsActive: true,
      mountCamera: false,
      frame: {
        id: 'col_com',
        name: 'Center-of-Mass Galilean Frame',
        color: '#34d399',
        motionKind: 'constant_velocity',
        initialOrigin: [0, 0.6, 0],
        initialRotation: [0, 0, 0],
        velocity: [(v1 + v2) / 2, 0, 0],
        acceleration: [0, 0, 0],
        angularSpeed: 0,
        pivotPoint: [0, 0, 0],
        pivotAxis: [0, 1, 0],
        orbitRadius: 4,
        orbitPlane: 'xz',
        lockOrientationToMotion: false,
        cameraMode: 'orbit_in_frame',
        cameraOffset: [0, 4, 11],
        cameraLookAt: 'origin',
        showAxes: false,
      },
    },
  ];
  return next;
}

export function buildPlanFromAiBlueprint(
  _rawPrompt: string,
  blueprint: AiArrangementBlueprint
): InterpretedArrangementPlan {
  const params: InterpretedParamSpec[] = (blueprint.params || []).map((p) => ({
    key: p.key,
    label: p.label,
    value: Number(p.value) || 0,
    unit: p.unit || '',
    min: 0,
    max: 100,
    step: 0.25,
    provided: p.provided !== false,
    required: Boolean(p.required),
    reason: p.reason,
    quickOptions: p.quickOptions,
  }));

  const parts: InterpretedPartSpec[] = (blueprint.parts || []).map((pt, i) => {
    const tracks: MotionTrack[] = [];
    if (pt.motionKind === 'projectile' || pt.motionKind === 'linear_accel' || pt.motionKind === 'freefall') {
      tracks.push({
        kind: 'kinematic',
        kinematicMode: (pt.motionKind as MotionTrack['kinematicMode']) || 'projectile',
        initialVelocity: pt.velocity || [0, 0, 0],
        acceleration: pt.acceleration || [0, 0, 0],
        gravity: pt.gravity ?? 9.8,
        floorY: 0.3,
        duration: 4,
        loopMotion: true,
        speed: 1,
        amplitude: 0,
        frequency: 1,
        radius: 0,
        minScale: 1,
        maxScale: 1,
        phase: 0,
      });
    } else if (pt.motionKind === 'orbit') {
      tracks.push({
        kind: 'orbit',
        plane: 'xz',
        radius: pt.orbitRadius ?? 3.5,
        speed: pt.angularSpeed ?? 1,
        amplitude: 0,
        frequency: 1,
        minScale: 1,
        maxScale: 1,
        phase: i * 0.5,
      });
    } else if (pt.motionKind === 'rotate') {
      tracks.push({
        kind: 'rotate',
        axis: 'y',
        speed: (pt.angularSpeed ?? 1) * 35,
        amplitude: 0,
        frequency: 1,
        radius: 0,
        minScale: 1,
        maxScale: 1,
        phase: 0,
      });
    }
    const scriptBlocks: BlockNode[] = [];
    if (pt.broadcastEvent) {
      scriptBlocks.push({
        id: `ai_b_${i}`,
        type: 'event_start',
        label: 'When Start Clicked',
        enabled: true,
        children: [
          ...(pt.broadcastDelaySec ? [{ id: `ai_w_${i}`, type: 'event_wait' as const, label: `Wait ${pt.broadcastDelaySec}s`, enabled: true, waitSec: pt.broadcastDelaySec }] : []),
          { id: `ai_br_${i}`, type: 'event_broadcast', label: `Broadcast ${pt.broadcastEvent}`, enabled: true, eventName: pt.broadcastEvent },
        ],
      });
    }
    if (pt.listenEvent) {
      scriptBlocks.push({
        id: `ai_l_${i}`,
        type: 'event_listen',
        label: `On ${pt.listenEvent}`,
        enabled: true,
        eventName: pt.listenEvent,
        children: pt.actionColorOnEvent
          ? [{ id: `ai_c_${i}`, type: 'action_color', label: 'Action Color', enabled: true, actionColor: pt.actionColorOnEvent, actionEmissiveIntensity: 0.45 }]
          : [],
      });
    }
    return {
      id: `ai_part_${i}_${Date.now()}`,
      name: pt.name || `Part ${i + 1}`,
      objectClass: pt.objectClass || 'Entity',
      enabled: true,
      shapeKind: pt.shapeKind || 'sphere',
      dimensions: pt.dimensions || [1, 1, 1],
      position: pt.position || [0, 1, 0],
      rotation: pt.rotation || [0, 0, 0],
      color: pt.color || '#38bdf8',
      tracks,
      scriptSummary: pt.broadcastEvent ? `Emits ${pt.broadcastEvent}` : pt.listenEvent ? `Listens ${pt.listenEvent}` : 'Dynamic entity',
      scriptBlocks,
    };
  });

  const observationFrames: ObservationFrameSuggestion[] = (blueprint.observationFrames || []).map(
    (of, idx) => {
      const attachId =
        typeof of.followPartIndex === 'number' && parts[of.followPartIndex]
          ? parts[of.followPartIndex].id
          : undefined;
      return {
        id: `ai_frame_${idx}_${Date.now()}`,
        name: of.name,
        description: of.description,
        selectedAsActive: Boolean(of.recommendedActive ?? idx === 0),
        mountCamera: Boolean(of.recommendedMountCamera),
        frame: {
          id: `ai_frame_${idx}_${Date.now()}`,
          name: of.name,
          color: ['#38bdf8', '#f59e0b', '#34d399', '#a78bfa'][idx % 4],
          motionKind: of.motionKind || 'inertial_static',
          initialOrigin: [0, 0, 0],
          initialRotation: [0, 0, 0],
          velocity: of.velocity || [0, 0, 0],
          acceleration: of.acceleration || [0, 0, 0],
          angularSpeed: of.angularSpeed ?? 0,
          pivotPoint: [0, 0, 0],
          pivotAxis: [0, 1, 0],
          orbitRadius: 4,
          orbitPlane: 'xz',
          lockOrientationToMotion: false,
          attachObjectId: attachId,
          cameraMode: 'orbit_in_frame',
          cameraOffset: [0, 5, 12],
          cameraLookAt: 'origin',
          showAxes: false,
        },
      };
    }
  );

  return {
    id: `ai_plan_${Date.now()}`,
    title: blueprint.title || 'AI Interpreted Physics Scene',
    summary: blueprint.summary || 'AI-generated object-oriented arrangement.',
    scenario: 'ai_custom',
    sourceMode: 'ai',
    recommendedCamera: blueprint.recommendedCamera || 'iso',
    params,
    equations: blueprint.equations || [],
    metrics: blueprint.metrics || [],
    parts,
    observationFrames,
  };
}

export function commitInterpretedArrangement(plan: InterpretedArrangementPlan): {
  objects: SceneObjectSpec[];
  objectScripts: Record<string, BlockNode[]>;
  frames: CustomReferenceFrame[];
  activeFrameId: string;
  cameraFrameId: string | null;
} {
  const objects: SceneObjectSpec[] = [];
  const objectScripts: Record<string, BlockNode[]> = {};

  for (const part of plan.parts) {
    if (!part.enabled) continue;
    objects.push({
      id: part.id,
      name: part.name,
      objectClass: part.objectClass,
      source: 'interpreted',
      shapeKind: part.shapeKind,
      dimensions: part.dimensions,
      basePosition: part.position,
      baseRotation: part.rotation,
      baseScale: [1, 1, 1],
      material: createMaterialParams(part.color, 'anodized'),
      motionTracks: part.tracks,
      visible: true,
    });
    if (part.scriptBlocks.length > 0) {
      objectScripts[part.id] = part.scriptBlocks;
    }
  }

  const frames = plan.observationFrames.map((f) => ({ ...f.frame }));
  const active =
    plan.observationFrames.find((f) => f.selectedAsActive)?.frame.id ||
    frames[0]?.id ||
    'frame_lab_inertial';
  const cam =
    plan.observationFrames.find((f) => f.mountCamera)?.frame.id || null;

  return {
    objects,
    objectScripts,
    frames,
    activeFrameId: active,
    cameraFrameId: cam,
  };
}
