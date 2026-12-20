import type { BoardElement, DiagramFrameElement, ShapeElement } from '../types/board';
import { getSetupParam } from '../data/setupParams';

export const PHASOR_SYNC_SHAPE_IDS = new Set<string>([
  'phasor-diagram',
  'linear-phasor',
  'fbd-pendulum',
  'fbd-spring-mass',
  'elec-ac-source',
  'fbd-atwood',
  'inclined-pulley',
  'mech-pulley',
]);

export function isPhasorShapeId(shapeId: string): boolean {
  return shapeId === 'phasor-diagram' || shapeId === 'linear-phasor';
}

export function isPhasorSyncCompatible(shapeId: string): boolean {
  return PHASOR_SYNC_SHAPE_IDS.has(shapeId);
}

export function getDefaultSyncAmplitude(shapeId: string): number {
  switch (shapeId) {
    case 'fbd-pendulum':
      return 30; // degrees
    case 'fbd-spring-mass':
      return 20; // cm
    case 'fbd-atwood':
    case 'inclined-pulley':
      return 28; // px slide
    case 'mech-pulley':
      return 180; // wheel rotation degrees per half cycle
    default:
      return 30;
  }
}

export function normalizeDeg(deg: number): number {
  const m = deg % 360;
  return Number((m < 0 ? m + 360 : m).toFixed(2));
}

/**
 * Extract the canonical oscillator phase angle (0..360°) from a sync-compatible shape.
 */
export function getPhaseDegFromShape(el: ShapeElement): number {
  const p = (k: string) => getSetupParam(el.shapeId, el.params, k);
  switch (el.shapeId) {
    case 'phasor-diagram':
    case 'linear-phasor':
      return normalizeDeg(p('omegaT'));
    case 'elec-ac-source':
      return normalizeDeg(p('phaseDeg'));
    case 'fbd-pendulum': {
      // If conical mode or phaseAngle was updated directly, prefer phaseAngle; otherwise infer from cos horizontal projection
      if (p('conicalMode') === 1) {
        return normalizeDeg(p('phaseAngle'));
      }
      const amp = Math.max(4, el.syncAmplitude ?? getDefaultSyncAmplitude('fbd-pendulum'));
      const ang = p('angle');
      const phaseParam = p('phaseAngle');
      const expectedCos = amp * Math.cos((phaseParam * Math.PI) / 180);
      if (Math.abs(expectedCos - ang) < 2.2) {
        return normalizeDeg(phaseParam);
      }
      const clamped = Math.max(-1, Math.min(1, ang / amp));
      return normalizeDeg((Math.acos(clamped) * 180) / Math.PI);
    }
    case 'fbd-spring-mass': {
      const amp = Math.max(4, el.syncAmplitude ?? getDefaultSyncAmplitude('fbd-spring-mass'));
      const disp = p('displacement');
      const clamped = Math.max(-1, Math.min(1, disp / amp));
      return normalizeDeg((Math.asin(clamped) * 180) / Math.PI);
    }
    case 'fbd-atwood':
    case 'inclined-pulley': {
      const amp = Math.max(6, el.syncAmplitude ?? 28);
      const slide = p('stringSlide');
      const clamped = Math.max(-1, Math.min(1, slide / amp));
      return normalizeDeg((Math.asin(clamped) * 180) / Math.PI);
    }
    case 'mech-pulley':
      return normalizeDeg(p('wheelAngle'));
    default:
      return 0;
  }
}

/**
 * Return a cloned ShapeElement with its physical parameter updated to match `phaseDeg` (0..360°).
 */
export function applyPhaseDegToShape(el: ShapeElement, phaseDeg: number): ShapeElement {
  const offset = el.syncPhaseOffsetDeg ?? 0;
  const norm = normalizeDeg(phaseDeg + offset);
  const rad = (norm * Math.PI) / 180;
  const prev = el.params || {};

  switch (el.shapeId) {
    case 'phasor-diagram':
    case 'linear-phasor':
      return { ...el, params: { ...prev, omegaT: Math.round(norm) } };
    case 'elec-ac-source':
      return { ...el, params: { ...prev, phaseDeg: Math.round(norm) } };
    case 'fbd-pendulum': {
      const conical = getSetupParam('fbd-pendulum', el.params, 'conicalMode') === 1;
      const amp = Math.max(5, Math.min(52, el.syncAmplitude ?? 30));
      return {
        ...el,
        params: {
          ...prev,
          phaseAngle: Math.round(norm),
          angle: conical ? amp : Number((amp * Math.cos(rad)).toFixed(1)),
        },
      };
    }
    case 'fbd-spring-mass': {
      const amp = Math.max(4, Math.min(24, el.syncAmplitude ?? 20));
      return {
        ...el,
        params: {
          ...prev,
          displacement: Number((amp * Math.sin(rad)).toFixed(1)),
        },
      };
    }
    case 'fbd-atwood':
    case 'inclined-pulley': {
      const amp = Math.max(6, Math.min(40, el.syncAmplitude ?? 28));
      return {
        ...el,
        params: {
          ...prev,
          stringSlide: Number((amp * Math.sin(rad)).toFixed(1)),
        },
      };
    }
    case 'mech-pulley':
      return {
        ...el,
        params: {
          ...prev,
          wheelAngle: Math.round(norm),
        },
      };
    default:
      return el;
  }
}

/**
 * Flatten all ShapeElements across top-level page elements AND inside diagram-frame enclosures.
 */
export function collectAllSyncShapes(elements: BoardElement[]): {
  shape: ShapeElement;
  frameId?: string;
  frameTitle?: string;
}[] {
  const out: { shape: ShapeElement; frameId?: string; frameTitle?: string }[] = [];
  for (const el of elements) {
    if (el.type === 'shape' && isPhasorSyncCompatible(el.shapeId)) {
      out.push({ shape: el });
    } else if (el.type === 'diagram-frame') {
      for (const ch of el.children || []) {
        if (ch.type === 'shape' && isPhasorSyncCompatible(ch.shapeId)) {
          out.push({ shape: ch, frameId: el.id, frameTitle: el.title });
        }
      }
    }
  }
  return out;
}

function replaceShapeInTree(elements: BoardElement[], updated: ShapeElement): BoardElement[] {
  return elements.map((el) => {
    if (el.id === updated.id && el.type === 'shape') {
      return updated;
    }
    if (el.type === 'diagram-frame') {
      const hasChild = el.children.some((c) => c.id === updated.id);
      if (hasChild) {
        return {
          ...el,
          children: el.children.map((c) => (c.id === updated.id && c.type === 'shape' ? updated : c)),
        };
      }
    }
    return el;
  });
}

function findShapeInTree(elements: BoardElement[], id: string): ShapeElement | undefined {
  for (const el of elements) {
    if (el.id === id && el.type === 'shape') return el;
    if (el.type === 'diagram-frame') {
      const hit = el.children.find((c): c is ShapeElement => c.id === id && c.type === 'shape');
      if (hit) return hit;
    }
  }
  return undefined;
}

/** Return all explicitly linked partner IDs on a shape (merges legacy syncTargetId and multi-target syncTargetIds). */
export function getSyncPartnerIds(el: ShapeElement): string[] {
  const out = new Set<string>();
  if (el.syncTargetId) out.add(el.syncTargetId);
  if (Array.isArray(el.syncTargetIds)) {
    for (const id of el.syncTargetIds) {
      if (id) out.add(id);
    }
  }
  return Array.from(out);
}

/** Check if two shapes are linked directly (in either direction). */
export function areShapesLinked(a: ShapeElement, bId: string): boolean {
  return getSyncPartnerIds(a).includes(bId);
}

/**
 * Bidirectionally propagate oscillator phase from `sourceShape` to every linked partner shape
 * (both top-level and inside diagram-frame enclosures, supporting 1-to-many multi-pendulum links),
 * avoiding cycles with a visited set.
 */
export function propagatePhasorSync(
  elements: BoardElement[],
  sourceShape: ShapeElement
): BoardElement[] {
  if (!isPhasorSyncCompatible(sourceShape.shapeId)) return elements;
  let work = replaceShapeInTree(elements, sourceShape);
  const visited = new Set<string>([sourceShape.id]);
  const sourceBasePhase = normalizeDeg(getPhaseDegFromShape(sourceShape) - (sourceShape.syncPhaseOffsetDeg ?? 0));
  const queue: { shape: ShapeElement; basePhaseDeg: number }[] = [
    { shape: sourceShape, basePhaseDeg: sourceBasePhase },
  ];

  // Collect both forward (syncTargetId / syncTargetIds) AND reverse links
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const allShapes = collectAllSyncShapes(work);
    const partnerIds = new Set<string>();

    if (cur.shape.syncEnabled !== false) {
      for (const pid of getSyncPartnerIds(cur.shape)) {
        partnerIds.add(pid);
      }
    }
    for (const item of allShapes) {
      if (item.shape.syncEnabled !== false && getSyncPartnerIds(item.shape).includes(cur.shape.id)) {
        partnerIds.add(item.shape.id);
      }
    }

    for (const pid of partnerIds) {
      if (visited.has(pid)) continue;
      visited.add(pid);
      const partner = findShapeInTree(work, pid);
      if (!partner) continue;
      const synced = applyPhaseDegToShape(partner, cur.basePhaseDeg);
      work = replaceShapeInTree(work, synced);
      queue.push({ shape: synced, basePhaseDeg: cur.basePhaseDeg });
    }
  }

  return work;
}

/**
 * Determine which shape inside a diagram-frame changed compared to a previous frame snapshot,
 * and propagate its phase across all linked shapes on the page.
 */
export function propagatePhasorSyncFromFrameDiff(
  elements: BoardElement[],
  prevFrame: DiagramFrameElement,
  nextFrame: DiagramFrameElement
): BoardElement[] {
  let work = elements.map((e) => (e.id === nextFrame.id ? nextFrame : e));
  const changed = nextFrame.children.filter((c): c is ShapeElement => {
    if (c.type !== 'shape' || !isPhasorSyncCompatible(c.shapeId)) return false;
    const old = prevFrame.children.find((o) => o.id === c.id);
    if (!old || old.type !== 'shape') return false;
    return JSON.stringify(old.params) !== JSON.stringify(c.params);
  });
  for (const ch of changed) {
    work = propagatePhasorSync(work, ch);
  }
  return work;
}

/**
 * Link (or unlink) two compatible shapes bidirectionally and snap the partner to the current phase.
 */
export function linkShapesBidirectionally(
  elements: BoardElement[],
  shapeAId: string,
  shapeBId: string | null,
  options?: { amplitude?: number; phaseOffsetDeg?: number }
): BoardElement[] {
  const shapeA = findShapeInTree(elements, shapeAId);
  if (!shapeA) return elements;

  let work = elements;
  const oldPartnerIds = getSyncPartnerIds(shapeA);
  for (const oldPid of oldPartnerIds) {
    if (oldPid === shapeBId) continue;
    const oldP = findShapeInTree(work, oldPid);
    if (oldP) {
      const remaining = getSyncPartnerIds(oldP).filter((id) => id !== shapeAId);
      work = replaceShapeInTree(work, {
        ...oldP,
        syncTargetId: remaining[0],
        syncTargetIds: remaining.length > 0 ? remaining : undefined,
        syncEnabled: remaining.length > 0,
      });
    }
  }

  if (!shapeBId) {
    return replaceShapeInTree(work, {
      ...shapeA,
      syncTargetId: undefined,
      syncTargetIds: undefined,
      syncEnabled: false,
    });
  }

  const shapeB = findShapeInTree(work, shapeBId);
  if (!shapeB) return work;

  const bPartners = Array.from(new Set([...getSyncPartnerIds(shapeB), shapeA.id]));
  const updatedA: ShapeElement = {
    ...shapeA,
    syncTargetId: shapeB.id,
    syncTargetIds: [shapeB.id],
    syncEnabled: true,
    syncAmplitude: options?.amplitude ?? shapeA.syncAmplitude ?? getDefaultSyncAmplitude(shapeA.shapeId),
    syncPhaseOffsetDeg: options?.phaseOffsetDeg ?? shapeA.syncPhaseOffsetDeg ?? 0,
  };
  const updatedB: ShapeElement = {
    ...shapeB,
    syncTargetId: bPartners[0],
    syncTargetIds: bPartners,
    syncEnabled: true,
    syncAmplitude: shapeB.syncAmplitude ?? getDefaultSyncAmplitude(shapeB.shapeId),
    syncPhaseOffsetDeg: shapeB.syncPhaseOffsetDeg ?? 0,
  };

  work = replaceShapeInTree(work, updatedA);
  work = replaceShapeInTree(work, updatedB);
  return propagatePhasorSync(work, updatedA);
}

/**
 * Add or remove a single bidirectional link between two shapes WITHOUT removing other linked partners
 * (so one phasor can drive 2, 3, or more pendulums simultaneously).
 */
export function toggleSyncPartnerBidirectionally(
  elements: BoardElement[],
  shapeAId: string,
  shapeBId: string
): BoardElement[] {
  const shapeA = findShapeInTree(elements, shapeAId);
  const shapeB = findShapeInTree(elements, shapeBId);
  if (!shapeA || !shapeB || shapeAId === shapeBId) return elements;

  const aList = getSyncPartnerIds(shapeA);
  const bList = getSyncPartnerIds(shapeB);
  const isLinked = aList.includes(shapeBId) || bList.includes(shapeAId);

  let work = elements;
  if (isLinked) {
    const nextA = aList.filter((id) => id !== shapeBId);
    const nextB = bList.filter((id) => id !== shapeAId);
    work = replaceShapeInTree(work, {
      ...shapeA,
      syncTargetId: nextA[0],
      syncTargetIds: nextA.length > 0 ? nextA : undefined,
      syncEnabled: nextA.length > 0,
    });
    work = replaceShapeInTree(work, {
      ...shapeB,
      syncTargetId: nextB[0],
      syncTargetIds: nextB.length > 0 ? nextB : undefined,
      syncEnabled: nextB.length > 0,
    });
    return work;
  }

  const nextA = Array.from(new Set([...aList, shapeBId]));
  const nextB = Array.from(new Set([...bList, shapeAId]));
  const updatedA: ShapeElement = {
    ...shapeA,
    syncTargetId: nextA[0],
    syncTargetIds: nextA,
    syncEnabled: true,
    syncAmplitude: shapeA.syncAmplitude ?? getDefaultSyncAmplitude(shapeA.shapeId),
    syncPhaseOffsetDeg: shapeA.syncPhaseOffsetDeg ?? 0,
  };
  const updatedB: ShapeElement = {
    ...shapeB,
    syncTargetId: nextB[0],
    syncTargetIds: nextB,
    syncEnabled: true,
    syncAmplitude: shapeB.syncAmplitude ?? getDefaultSyncAmplitude(shapeB.shapeId),
    syncPhaseOffsetDeg: shapeB.syncPhaseOffsetDeg ?? 0,
  };
  work = replaceShapeInTree(work, updatedA);
  work = replaceShapeInTree(work, updatedB);
  return propagatePhasorSync(work, updatedA);
}

/**
 * Interactive pointer-drag helper for a Phasor Diagram (supports circular, linear, and vertical-drop both modes).
 * Converts a local pointer coordinate (0..width, 0..height) into the new phase angle omegaT (0..360°).
 */
export function computePhaseFromPhasorDrag(
  el: ShapeElement,
  localX: number,
  localY: number
): number {
  const vx = (localX / Math.max(1, el.width)) * 200;
  const vy = (localY / Math.max(1, el.height)) * 200;
  const mode = el.phasorMode || (el.shapeId === 'linear-phasor' ? 'both' : 'circular');

  if (mode === 'linear') {
    // Horizontal linear SHM track spans x=28..172 around center x=100; projection x = A cos(ωt)
    const nx = Math.max(-1, Math.min(1, (vx - 100) / 72));
    const deg = (Math.acos(nx) * 180) / Math.PI;
    return normalizeDeg(vy > 86 ? 360 - deg : deg);
  }

  if (mode === 'both' && vy >= 134) {
    // Dragging directly along the lower horizontal linear projection track maps x (100 ± 46) -> cos(ωt)
    const nx = Math.max(-1, Math.min(1, (vx - 100) / 46));
    const deg = (Math.acos(nx) * 180) / Math.PI;
    return normalizeDeg(vy > 166 ? 360 - deg : deg);
  }

  // Circular center: (100,104) in circular mode, (100,74) in both mode
  const cx = 100;
  const cy = mode === 'both' ? 74 : 104;
  const angRad = Math.atan2(-(vy - cy), vx - cx); // CCW positive mathematically
  return normalizeDeg((angRad * 180) / Math.PI);
}

/**
 * Interactive pointer-drag helper for a Pendulum bob.
 * Converts a local pointer coordinate (0..width, 0..height) into the new swing angle & matching horizontal cos(ωt) phase.
 */
export function computePendulumUpdateFromDrag(
  el: ShapeElement,
  localX: number,
  localY: number
): ShapeElement {
  const vx = (localX / Math.max(1, el.width)) * 200;
  const vy = (localY / Math.max(1, el.height)) * 200;
  const pivotX = 100;
  const pivotY = 28;
  const dx = vx - pivotX;
  const dy = Math.max(16, vy - pivotY);
  const rawAngDeg = (Math.atan2(dx, dy) * 180) / Math.PI;
  const amp = Math.max(8, Math.min(60, el.syncAmplitude ?? 36));
  const clampedAng = Number(Math.max(-amp, Math.min(amp, rawAngDeg)).toFixed(1));
  const cosVal = Math.max(-1, Math.min(1, clampedAng / Math.max(4, amp)));
  const phaseAngle = Math.round(normalizeDeg((Math.acos(cosVal) * 180) / Math.PI));

  return {
    ...el,
    params: {
      ...(el.params || {}),
      angle: clampedAng,
      phaseAngle,
    },
  };
}
