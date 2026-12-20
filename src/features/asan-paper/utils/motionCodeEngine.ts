import type { BoardElement, DiagramFrameElement, GraphElement, ShapeElement } from '../types/board';
import { DEFAULT_SOLID_ANGLES, isSolid3DShape } from './solid3DEngine';
import { isGraph3DType } from './graph3DEngine';
import { isPhasorSyncCompatible, propagatePhasorSync } from './phasorSync';

export type MotionBlockKind =
  | 'move-wave'
  | 'move-circle'
  | 'rotate-2d'
  | 'orbit-3d'
  | 'param-sweep'
  | 'phasor-spin'
  | 'pulley-oscillate';

export interface MotionCodeBlock {
  id: string;
  enabled: boolean;
  kind: MotionBlockKind;
  /** Element ID or '__all_3d__' / '__all_phasors__' / '__first_pulley__' */
  targetId: string;
  paramKey?: string;
  amplitude: number;
  amplitudeY?: number;
  frequency: number;
  phaseDeg: number;
  offset: number;
}

export interface MotionSnippet {
  id: string;
  label: string;
  description: string;
  code: string;
}

export const MOTION_SNIPPETS: MotionSnippet[] = [
  {
    id: 'orbit-all-3d',
    label: 'Spin All 3D',
    description: 'Smoothly rotates every 3D solid & 3D graph 360°',
    code: `// Rotate every 3D shape and 3D graph smoothly
for (const el of els) {
  if (is3D(el)) {
    orbit(el, progress * 360 + 25, 22 + 12 * sin(progress * TAU));
  }
}`,
  },
  {
    id: 'spin-phasor',
    label: 'Spin Phasor + AC',
    description: 'Sweeps LCR phasor vectors & AC source wave continuously (syncs linked pendulums!)',
    code: `// Spin all phasor diagrams and AC voltage sources
// Any pendulum or spring linked via Sync will move automatically!
for (const el of els) {
  if (el.shapeId === 'phasor-diagram' || el.shapeId === 'linear-phasor') {
    setParam(el, 'omegaT', (progress * 360) % 360);
  }
  if (el.shapeId === 'elec-ac-source') {
    setParam(el, 'phaseDeg', (progress * 360) % 360);
  }
}`,
  },
  {
    id: 'pulley-atwood',
    label: 'Atwood Pulley',
    description: 'Oscillates pulley wheel and counter-moves attached weights',
    code: `// Animate pulley wheel and two hanging masses together
const pulley = els.find(e => e.shapeId === 'mech-pulley');
const weights = els.filter(e => e.shapeId === 'mech-weight' || e.shapeId === 'mech-mass-multi');
const dy = 38 * sin(progress * TAU);
if (pulley) setParam(pulley, 'wheelAngle', dy * 1.3);
if (weights[0]) shift(weights[0], 0, dy);
if (weights[1]) shift(weights[1], 0, -dy);`,
  },
  {
    id: 'shm-wave',
    label: 'SHM / Wave',
    description: 'Moves the first movable diagram left-right in simple harmonic motion',
    code: `// Oscillate the first selected or movable shape horizontally
const target = selected || els.find(e => e.type !== 'connector' && e.type !== 'diagram-frame' && !e.locked);
if (target) {
  shift(target, 55 * sin(progress * TAU), 0);
}`,
  },
  {
    id: 'pendulum-swing',
    label: 'Pendulum Swing',
    description: 'Oscillates pendulum angle (and synced phasors!) back and forth',
    code: `// Swing pendulum diagram (linked phasor rotates in sync automatically!)
for (const el of els) {
  if (el.shapeId === 'fbd-pendulum') {
    const phase = (progress * 360) % 360;
    setParam(el, 'phaseAngle', phase);
    setParam(el, 'angle', 30 * sin(progress * TAU));
  } else if (el.shapeId === 'elec-galvanometer') {
    setParam(el, 'deflection', 38 * sin(progress * TAU));
  } else if (el.shapeId === 'elec-bulb') {
    setParam(el, 'lit', sin(progress * TAU * 2) > 0 ? 1 : 0);
  }
}`,
  },
];

export function blocksToCode(blocks: MotionCodeBlock[]): string {
  const active = blocks.filter((b) => b.enabled);
  if (active.length === 0) {
    return '// Add a codeblock on the left or pick a preset snippet above!';
  }
  const lines: string[] = [
    '// Auto-generated from visual Motion Codeblocks',
    '// Variables available: t (sec), progress (0..1), duration, sin, cos, TAU, PI',
  ];

  for (const b of active) {
    const sel =
      b.targetId === '__all_3d__'
        ? 'els.filter(is3D)'
        : b.targetId === '__all_phasors__'
          ? `els.filter(e => e.shapeId === 'phasor-diagram' || e.shapeId === 'linear-phasor' || e.shapeId === 'elec-ac-source')`
          : `[get(${JSON.stringify(b.targetId)})].filter(Boolean)`;

    const omega = `${b.frequency} * TAU`;
    const ph = b.phaseDeg ? ` + ${((b.phaseDeg * Math.PI) / 180).toFixed(3)}` : '';

    lines.push('');
    lines.push(`for (const el of ${sel}) {`);
    switch (b.kind) {
      case 'move-wave':
        lines.push(
          `  shift(el, ${(b.amplitude || 0).toFixed(1)} * sin(progress * ${omega}${ph}), ${(b.amplitudeY || 0).toFixed(1)} * sin(progress * ${omega}${ph}));`
        );
        break;
      case 'move-circle':
        lines.push(
          `  shift(el, ${(b.amplitude || 40).toFixed(1)} * cos(progress * ${omega}${ph}), ${(b.amplitudeY ?? b.amplitude ?? 40).toFixed(1)} * sin(progress * ${omega}${ph}));`
        );
        break;
      case 'rotate-2d':
        lines.push(
          `  rotate(el, ${b.offset} + ${b.amplitude} * progress * ${b.frequency});`
        );
        break;
      case 'orbit-3d':
        lines.push(
          `  orbit(el, ${b.offset} + progress * 360 * ${b.frequency}, 20 + ${b.amplitude} * sin(progress * TAU${ph}));`
        );
        break;
      case 'param-sweep':
        lines.push(
          `  setParam(el, ${JSON.stringify(b.paramKey || 'omegaT')}, ${b.offset} + ${b.amplitude} * sin(progress * ${omega}${ph}));`
        );
        break;
      case 'phasor-spin':
        lines.push(
          `  if (el.shapeId === 'phasor-diagram' || el.shapeId === 'linear-phasor') setParam(el, 'omegaT', (${b.offset} + progress * 360 * ${b.frequency}) % 360);`
        );
        lines.push(
          `  if (el.shapeId === 'elec-ac-source') setParam(el, 'phaseDeg', (${b.offset} + progress * 360 * ${b.frequency}) % 360);`
        );
        break;
      case 'pulley-oscillate':
        lines.push(`  const dy = ${b.amplitude} * sin(progress * ${omega}${ph});`);
        lines.push(`  if (el.shapeId === 'mech-pulley') setParam(el, 'wheelAngle', dy * 1.4);`);
        lines.push(`  else shift(el, 0, dy);`);
        break;
    }
    lines.push('}');
  }

  return lines.join('\n');
}

export interface MotionEvalResult {
  elements: BoardElement[];
  error: string | null;
}

function cloneElementForMotion(el: BoardElement): BoardElement {
  if (el.type === 'shape') {
    return { ...el, params: el.params ? { ...el.params } : undefined };
  }
  if (el.type === 'diagram-frame') {
    return {
      ...el,
      children: (el.children || []).map((c) => cloneElementForMotion(c)),
    };
  }
  return { ...el };
}

function flattenElements(elements: BoardElement[]): BoardElement[] {
  const out: BoardElement[] = [];
  for (const el of elements) {
    out.push(el);
    if (el.type === 'diagram-frame') {
      for (const ch of (el as DiagramFrameElement).children || []) {
        out.push(ch);
      }
    }
  }
  return out;
}

export function evaluateMotionCode(
  baseElements: BoardElement[],
  code: string,
  t: number,
  duration: number,
  selectedId: string | null
): MotionEvalResult {
  const safeDur = Math.max(0.25, duration || 3);
  const progress = Math.max(0, Math.min(1, t / safeDur));

  // Deep clone element objects + params + diagram-frame children so baseElements are never mutated
  const baseFlat = flattenElements(baseElements);
  const baseById = new Map<string, BoardElement>(baseFlat.map((e) => [e.id, e]));

  let working: BoardElement[] = baseElements.map((e) => cloneElementForMotion(e));
  const allEls = flattenElements(working);
  const byId = new Map<string, BoardElement>(allEls.map((e) => [e.id, e]));
  const mutatedParamShapes = new Set<string>();

  const is3D = (el: BoardElement | undefined | null): boolean => {
    if (!el) return false;
    if (el.type === 'shape') return isSolid3DShape(el.shapeId);
    if (el.type === 'graph') return isGraph3DType(el.graphType);
    return false;
  };

  const get = (idOrTitle: string): BoardElement | undefined => {
    if (!idOrTitle) return undefined;
    const direct = byId.get(idOrTitle);
    if (direct) return direct;
    const low = idOrTitle.toLowerCase();
    return allEls.find(
      (e) =>
        ('title' in e && typeof e.title === 'string' && e.title.toLowerCase().includes(low)) ||
        (e.type === 'shape' && e.shapeId.toLowerCase().includes(low))
    );
  };

  const move = (el: BoardElement | undefined, x: number, y: number) => {
    if (!el || !Number.isFinite(x) || !Number.isFinite(y)) return;
    el.x = x;
    el.y = y;
  };

  const shift = (el: BoardElement | undefined, dx: number, dy: number) => {
    if (!el || !Number.isFinite(dx) || !Number.isFinite(dy)) return;
    const orig = baseById.get(el.id);
    if (!orig) return;
    el.x = orig.x + dx;
    el.y = orig.y + dy;
  };

  const rotate = (el: BoardElement | undefined, deg: number) => {
    if (!el || !Number.isFinite(deg)) return;
    el.rotation = deg;
  };

  const orbit = (el: BoardElement | undefined, yaw: number, pitch: number, roll = 0) => {
    if (!el) return;
    if (el.type === 'shape' && isSolid3DShape(el.shapeId)) {
      const sh = el as ShapeElement;
      const d = DEFAULT_SOLID_ANGLES[sh.shapeId] || { yaw: 32, pitch: 20, roll: 0 };
      sh.params = {
        ...(sh.params || {}),
        yaw: Number.isFinite(yaw) ? yaw : d.yaw,
        pitch: Number.isFinite(pitch) ? Math.max(-85, Math.min(85, pitch)) : d.pitch,
        roll: Number.isFinite(roll) ? roll : d.roll,
      };
    } else if (el.type === 'graph' && isGraph3DType(el.graphType)) {
      const g = el as GraphElement;
      g.azimuth = Number.isFinite(yaw) ? yaw : 40;
      g.elevation = Number.isFinite(pitch) ? Math.max(-85, Math.min(85, pitch)) : 28;
    }
  };

  const setParam = (el: BoardElement | undefined, key: string, value: number) => {
    if (!el || el.type !== 'shape' || !key || !Number.isFinite(value)) return;
    const sh = el as ShapeElement;
    sh.params = { ...(sh.params || {}), [key]: value };
    if (isPhasorSyncCompatible(sh.shapeId)) {
      mutatedParamShapes.add(sh.id);
    }
  };

  const setOpacity = (el: BoardElement | undefined, alpha: number) => {
    if (!el || !Number.isFinite(alpha)) return;
    el.opacity = Math.max(0, Math.min(1, alpha));
  };

  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
  const pingpong = (u: number) => 1 - Math.abs(((u % 2) + 2) % 2 - 1);

  try {
    const fn = new Function(
      'els',
      'selected',
      't',
      'progress',
      'duration',
      'get',
      'move',
      'shift',
      'rotate',
      'orbit',
      'setParam',
      'setOpacity',
      'is3D',
      'sin',
      'cos',
      'tan',
      'abs',
      'sqrt',
      'pow',
      'PI',
      'TAU',
      'clamp',
      'lerp',
      'pingpong',
      code
    );
    const selected = selectedId ? byId.get(selectedId) : undefined;
    fn(
      allEls,
      selected,
      t,
      progress,
      safeDur,
      get,
      move,
      shift,
      rotate,
      orbit,
      setParam,
      setOpacity,
      is3D,
      Math.sin,
      Math.cos,
      Math.tan,
      Math.abs,
      Math.sqrt,
      Math.pow,
      Math.PI,
      Math.PI * 2,
      clamp,
      lerp,
      pingpong
    );

    // Propagate bidirectional phasor sync for any mutated oscillator/phasor shape
    for (const sid of mutatedParamShapes) {
      const sh = byId.get(sid);
      if (sh && sh.type === 'shape') {
        working = propagatePhasorSync(working, sh);
      }
    }

    return { elements: working, error: null };
  } catch (err) {
    return {
      elements: working,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
