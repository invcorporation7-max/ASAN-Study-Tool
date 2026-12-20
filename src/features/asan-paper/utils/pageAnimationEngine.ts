import type { BoardElement, DiagramFrameElement, ShapeElement } from '../types/board';
import {
  createGravitySimState,
  stepGravitySimulation,
  type GravitySimState,
} from './mechanicsPhysics';
import {
  applyPhaseDegToShape,
  getPhaseDegFromShape,
  isPhasorShapeId,
  isPhasorSyncCompatible,
  propagatePhasorSync,
} from './phasorSync';
import { isSolid3DShape } from './solid3DEngine';
import { isGraph3DType } from './graph3DEngine';
import { evaluateMotionCode } from './motionCodeEngine';

export type AnimationChannelKey =
  | 'gravityPulley'
  | 'pendulumSpring'
  | 'phasorAC'
  | 'rotate3D'
  | 'codeblocks';

export interface AnimationChannels {
  gravityPulley: boolean;
  pendulumSpring: boolean;
  phasorAC: boolean;
  rotate3D: boolean;
  codeblocks: boolean;
}

export const DEFAULT_ANIMATION_CHANNELS: AnimationChannels = {
  gravityPulley: true,
  pendulumSpring: true,
  phasorAC: true,
  rotate3D: true,
  codeblocks: false,
};

export interface DetectedChannelsInfo {
  gravityPulley: number;
  pendulumSpring: number;
  phasorAC: number;
  rotate3D: number;
}

export function flattenAllElements(elements: BoardElement[]): BoardElement[] {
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

/**
 * Counts how many diagrams on the page (including nested inside DiagramFrame enclosures)
 * belong to each individually toggleable animation channel.
 */
export function detectAvailableChannels(elements: BoardElement[]): DetectedChannelsInfo {
  const all = flattenAllElements(elements);
  let gravityPulley = 0;
  let pendulumSpring = 0;
  let phasorAC = 0;
  let rotate3D = 0;

  for (const el of all) {
    if (el.type === 'graph' && isGraph3DType(el.graphType)) {
      rotate3D++;
      continue;
    }
    if (el.type !== 'shape') continue;
    const sid = el.shapeId;
    if (isSolid3DShape(sid)) rotate3D++;
    if (
      sid === 'mech-pulley' ||
      sid === 'mech-weight' ||
      sid === 'mech-mass-multi' ||
      sid === 'fbd-atwood' ||
      sid === 'inclined-pulley'
    ) {
      gravityPulley++;
    }
    if (sid === 'fbd-pendulum' || sid === 'fbd-spring-mass') {
      pendulumSpring++;
    }
    if (isPhasorShapeId(sid) || sid === 'elec-ac-source') {
      phasorAC++;
    }
  }

  return { gravityPulley, pendulumSpring, phasorAC, rotate3D };
}

/** Build default channel activation flags auto-matched to what exists on the page. */
export function getAutoActiveChannels(elements: BoardElement[]): AnimationChannels {
  const d = detectAvailableChannels(elements);
  return {
    gravityPulley: d.gravityPulley > 0,
    pendulumSpring: d.pendulumSpring > 0,
    phasorAC: d.phasorAC > 0,
    rotate3D: d.rotate3D > 0,
    codeblocks: false,
  };
}

function deepCloneElements(elements: BoardElement[]): BoardElement[] {
  return structuredClone(elements);
}

function applyNonGravityChannelsToList(
  els: BoardElement[],
  channels: AnimationChannels,
  t: number,
  duration: number
): BoardElement[] {
  const safeDur = Math.max(0.5, duration || 3);
  const progress = (t % safeDur) / safeDur;
  const TAU = Math.PI * 2;
  const phaseDegLinear = (progress * 360) % 360;

  let next = els.map((el) => {
    if (el.type === 'shape') {
      const sid = el.shapeId;
      let patchParams: Record<string, number> | null = null;

      if (channels.rotate3D && isSolid3DShape(sid)) {
        const baseYaw = el.params?.yaw ?? 28;
        const basePitch = el.params?.pitch ?? 20;
        patchParams = {
          ...(patchParams || el.params || {}),
          yaw: Number(((baseYaw + progress * 360) % 360).toFixed(2)),
          pitch: Number((basePitch + 12 * Math.sin(progress * TAU)).toFixed(2)),
        };
      }

      if (channels.pendulumSpring && sid === 'fbd-pendulum') {
        const speed = Math.max(0.2, Math.min(4, el.syncSpeed ?? 1));
        const offset = el.syncPhaseOffsetDeg ?? 0;
        const amp = Math.max(12, Math.abs(el.syncAmplitude ?? el.params?.angle ?? 26));
        const conical = el.params?.conicalMode === 1;
        const effPhaseDeg = (phaseDegLinear * speed + offset) % 360;
        const effRad = (effPhaseDeg * Math.PI) / 180;
        patchParams = {
          ...(patchParams || el.params || {}),
          phaseAngle: Number(effPhaseDeg.toFixed(1)),
          angle: conical ? amp : Number((amp * Math.cos(effRad)).toFixed(2)),
        };
      }

      if (channels.pendulumSpring && sid === 'fbd-spring-mass') {
        const speed = Math.max(0.2, Math.min(4, el.syncSpeed ?? 1));
        const offset = el.syncPhaseOffsetDeg ?? 0;
        const amp = Math.max(6, Math.min(26, el.syncAmplitude ?? 18));
        const baseDisp = el.params?.displacement ?? 0;
        const effRad = ((phaseDegLinear * speed + offset) * Math.PI) / 180;
        patchParams = {
          ...(patchParams || el.params || {}),
          displacement: Number(Math.max(-28, Math.min(34, baseDisp + amp * Math.sin(effRad))).toFixed(2)),
        };
      }

      if (channels.phasorAC && sid === 'elec-ac-source') {
        const basePhase = el.params?.phaseDeg ?? 0;
        const speed = Math.max(0.2, Math.min(4, el.syncSpeed ?? 1));
        patchParams = {
          ...(patchParams || el.params || {}),
          phaseDeg: Number(((basePhase + phaseDegLinear * speed) % 360).toFixed(1)),
        };
      }

      if (channels.phasorAC && isPhasorShapeId(sid)) {
        const baseOmega = el.params?.omegaT ?? 0;
        const speed = Math.max(0.2, Math.min(4, el.syncSpeed ?? 1));
        patchParams = {
          ...(patchParams || el.params || {}),
          omegaT: Number(((baseOmega + phaseDegLinear * speed) % 360).toFixed(1)),
        };
      }

      if (patchParams) {
        return { ...el, params: patchParams };
      }
      return el;
    }

    if (channels.rotate3D && el.type === 'graph' && isGraph3DType(el.graphType)) {
      const baseAz = el.azimuth ?? 35;
      const baseEl = el.elevation ?? 26;
      return {
        ...el,
        azimuth: Number(((baseAz + progress * 360) % 360).toFixed(2)),
        elevation: Number(Math.max(-75, Math.min(75, baseEl + 8 * Math.sin(progress * TAU))).toFixed(2)),
      };
    }

    return el;
  });

  // Multi-group bidirectional sync propagation (supports multiple phasors & multiple pendulums!)
  const hasAnyLink = (c: ShapeElement) =>
    c.syncEnabled !== false &&
    (Boolean(c.syncTargetId) || (Array.isArray(c.syncTargetIds) && c.syncTargetIds.length > 0));

  const propagatedIds = new Set<string>();
  if (channels.phasorAC) {
    const phasorDrivers = next.filter(
      (c): c is ShapeElement => c.type === 'shape' && isPhasorShapeId(c.shapeId) && hasAnyLink(c)
    );
    for (const driver of phasorDrivers) {
      if (propagatedIds.has(driver.id)) continue;
      next = propagatePhasorSync(next, driver);
      propagatedIds.add(driver.id);
      if (driver.syncTargetId) propagatedIds.add(driver.syncTargetId);
      for (const tid of driver.syncTargetIds || []) propagatedIds.add(tid);
    }
  } else if (channels.pendulumSpring) {
    const oscDrivers = next.filter(
      (c): c is ShapeElement =>
        c.type === 'shape' &&
        isPhasorSyncCompatible(c.shapeId) &&
        !isPhasorShapeId(c.shapeId) &&
        hasAnyLink(c)
    );
    for (const driver of oscDrivers) {
      if (propagatedIds.has(driver.id)) continue;
      const curPhase = getPhaseDegFromShape(driver);
      const updated = applyPhaseDegToShape(driver, curPhase - (driver.syncPhaseOffsetDeg ?? 0));
      next = propagatePhasorSync(next, updated);
      propagatedIds.add(driver.id);
      if (driver.syncTargetId) propagatedIds.add(driver.syncTargetId);
      for (const tid of driver.syncTargetIds || []) propagatedIds.add(tid);
    }
  }

  return next;
}

/**
 * Steps ONLY the pulley/gravity channel using real physics (with smooth periodic reversal
 * inside a looping GIF so weights continuously rise and fall instead of freezing at the floor).
 */
function applyGravityPulleyAtProgress(
  baseList: BoardElement[],
  gravity: number,
  bounds: { width: number; height: number },
  t: number,
  duration: number
): BoardElement[] {
  const safeDur = Math.max(0.5, duration || 3);
  const progress = (t % safeDur) / safeDur;
  // Triangle-wave effective time 0 -> T/2 -> 0 makes GIF loops completely seamless & continuous!
  const effectiveT = progress <= 0.5 ? progress * safeDur : (1 - progress) * safeDur;
  const gVal = Math.max(0, gravity);
  // Step physics deterministically with a fixed 1/45s timestep
  const fixedDt = 1 / 45;
  const steps = Math.min(90, Math.round(effectiveT / fixedDt));
  let cur = deepCloneElements(baseList);
  const state: GravitySimState = createGravitySimState(cur);

  // Check if there are connected mech-pulley rigs or standalone Atwood/inclined-pulley shapes
  for (let i = 0; i < steps; i++) {
    cur = stepGravitySimulation(cur, state, gVal, fixedDt, bounds);
  }

  // Fallback harmonic oscillation for disconnected pulleys/weights or zero-G mode
  const hasAnyConnected = cur.some(
    (e) => e.type === 'connector' && (e.connectorKind === 'string' || e.connectorKind === 'spring')
  );
  if (!hasAnyConnected && gVal > 0.05) {
    const wave = Math.sin(progress * Math.PI * 2);
    cur = cur.map((el) => {
      if (el.type === 'shape' && el.shapeId === 'mech-pulley') {
        const baseAng = el.params?.wheelAngle ?? 0;
        return { ...el, params: { ...(el.params || {}), wheelAngle: Math.round(baseAng + wave * 90) } };
      }
      if (el.type === 'shape' && (el.shapeId === 'mech-weight' || el.shapeId === 'mech-mass-multi')) {
        return { ...el, y: el.y + wave * 24 };
      }
      return el;
    });
  }

  return cur;
}

/**
 * Evaluates a single deterministic animation frame at time `t` across all enabled channels
 * (shared identically between live canvas playback, Motion Studio preview, and GIF89a export).
 */
export function evaluatePageAnimationAtTime(
  baseElements: BoardElement[],
  pageGravity: number,
  pageBounds: { width: number; height: number },
  t: number,
  duration: number,
  channels: AnimationChannels,
  code: string,
  selectedId: string | null
): { elements: BoardElement[]; error: string | null } {
  let working = deepCloneElements(baseElements);

  // 1. Gravity / Pulley / Inclined Plane channel (real physics, deterministic seamless loop)
  if (channels.gravityPulley) {
    working = applyGravityPulleyAtProgress(working, pageGravity, pageBounds, t, duration);
    working = working.map((el) => {
      if (el.type === 'diagram-frame') {
        return {
          ...el,
          children: applyGravityPulleyAtProgress(
            el.children || [],
            el.gravity ?? pageGravity,
            { width: el.canvasWidth, height: el.canvasHeight },
            t,
            duration
          ),
        };
      }
      return el;
    });
  }

  // 2. Pendulum/Spring, Phasor/AC Wave, and 3D Rotation channels
  if (channels.pendulumSpring || channels.phasorAC || channels.rotate3D) {
    working = applyNonGravityChannelsToList(working, channels, t, duration);
    working = working.map((el) => {
      if (el.type === 'diagram-frame') {
        return {
          ...el,
          children: applyNonGravityChannelsToList(el.children || [], channels, t, duration),
        };
      }
      return el;
    });
  }

  // 3. Optional Custom Codeblocks / JS script channel layered cleanly on top
  let error: string | null = null;
  if (channels.codeblocks && code.trim().length > 0) {
    const res = evaluateMotionCode(working, code, t, duration, selectedId);
    working = res.elements;
    error = res.error;
  }

  return { elements: working, error };
}

/**
 * Checks whether two canvas frames actually differ visually across the ENTIRE image
 * (not just the top-left empty margin!).
 */
export function hasVisualFrameDifference(
  canvasA: HTMLCanvasElement,
  canvasB: HTMLCanvasElement
): boolean {
  const w = Math.min(canvasA.width, canvasB.width);
  const h = Math.min(canvasA.height, canvasB.height);
  if (w === 0 || h === 0) return false;
  const ctxA = canvasA.getContext('2d', { willReadFrequently: true });
  const ctxB = canvasB.getContext('2d', { willReadFrequently: true });
  if (!ctxA || !ctxB) return false;
  const dA = ctxA.getImageData(0, 0, w, h).data;
  const dB = ctxB.getImageData(0, 0, w, h).data;
  let changed = 0;
  // Stride across entire frame (~12 pixels apart) for instant full-page diff
  for (let i = 0; i < dA.length; i += 48) {
    if (
      Math.abs(dA[i] - dB[i]) +
        Math.abs(dA[i + 1] - dB[i + 1]) +
        Math.abs(dA[i + 2] - dB[i + 2]) >
      10
    ) {
      changed++;
      if (changed >= 3) return true;
    }
  }
  return false;
}
