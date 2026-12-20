import type { BoardElement, ConnectorElement, ShapeElement } from '../types/board';
import { getPortWorldPos } from './connectorPorts';
import { getSetupParam } from '../data/setupParams';

export interface MechanicsDragSession {
  rootId: string;
  axisX: number;
  axisY: number;
  snapshot: Map<string, { x: number; y: number }>;
  restLengths: Map<string, number>;
  initialWheelAngles: Map<string, number>;
}

export interface MechanicsStepResult {
  elements: BoardElement[];
  stateTag: string;
}

export function isMechanicalBodyFixed(el: BoardElement, _all: BoardElement[]): boolean {
  if (el.locked) return true;
  if (el.type === 'shape') {
    if (el.shapeId === 'mech-pulley') {
      const mount = getSetupParam('mech-pulley', el.params, 'mountType');
      return mount === 1 || mount === 2;
    }
    if (
      el.shapeId === 'mech-wedge' ||
      el.shapeId === 'mech-inclined-plane' ||
      el.shapeId === 'mech-anchor' ||
      el.shapeId === 'mech-fixed-support'
    ) {
      return true;
    }
  }
  return false;
}

export function createMechanicsDragSession(
  rootId: string,
  elements: BoardElement[]
): MechanicsDragSession {
  const snapshot = new Map<string, { x: number; y: number }>();
  const initialWheelAngles = new Map<string, number>();
  for (const el of elements) {
    snapshot.set(el.id, { x: el.x, y: el.y });
    if (el.type === 'shape' && el.shapeId === 'mech-pulley') {
      initialWheelAngles.set(el.id, getSetupParam('mech-pulley', el.params, 'wheelAngle'));
    }
  }
  const restLengths = new Map<string, number>();
  for (const el of elements) {
    if (el.type !== 'connector') continue;
    const fromEl = elements.find((e) => e.id === el.fromElementId);
    const toEl = elements.find((e) => e.id === el.toElementId);
    const p1 = fromEl ? getPortWorldPos(fromEl, el.fromPortId) : { x: el.fromX, y: el.fromY };
    const p2 = toEl ? getPortWorldPos(toEl, el.toPortId) : { x: el.toX, y: el.toY };
    restLengths.set(el.id, el.naturalLength || Math.max(16, Math.hypot(p2.x - p1.x, p2.y - p1.y)));
  }

  return {
    rootId,
    axisX: 0,
    axisY: 1,
    snapshot,
    restLengths,
    initialWheelAngles,
  };
}

export function solveMechanicsDrag(
  session: MechanicsDragSession,
  allElements: BoardElement[],
  dx: number,
  dy: number
): MechanicsStepResult {
  const work = allElements.map((e) => {
    const orig = session.snapshot.get(e.id);
    return orig ? { ...e, x: orig.x, y: orig.y } : { ...e };
  });
  const byId = new Map<string, BoardElement>(work.map((e) => [e.id, e]));
  const root = byId.get(session.rootId);
  if (!root || isMechanicalBodyFixed(root, work)) {
    return { elements: work, stateTag: 'Anchored' };
  }

  const connectors = work.filter(
    (e): e is ConnectorElement => e.type === 'connector' && (e.connectorKind === 'string' || e.connectorKind === 'spring')
  );
  if (connectors.length === 0) {
    root.x += dx;
    root.y += dy;
    return { elements: work, stateTag: 'Free' };
  }

  const getMass = (el: BoardElement) => {
    if (isMechanicalBodyFixed(el, work)) return Infinity;
    if (el.type === 'shape' && (el.shapeId === 'mech-weight' || el.shapeId === 'mech-mass-multi')) {
      return Math.max(0.5, getSetupParam(el.shapeId, el.params, 'mass'));
    }
    return 2;
  };
  const invMass = (el: BoardElement) => {
    const m = getMass(el);
    return Number.isFinite(m) ? 1 / m : 0;
  };

  // Substeps + 24 XPBD iterations per substep
  const distTarget = Math.hypot(dx, dy);
  const substeps = Math.max(1, Math.min(12, Math.ceil(distTarget / 20)));
  const subDx = dx / substeps;
  const subDy = dy / substeps;
  let stateTag = 'Taut';

  // Build pulley opposite-rim chain groupings
  const oppositePairs: [string, string][] = [
    ['L', 'R'],
    ['R', 'L'],
    ['T', 'B'],
    ['B', 'T'],
  ];

  interface StringGroup {
    conns: ConnectorElement[];
    restTotal: number;
  }
  const stringConns = connectors.filter((c) => c.connectorKind === 'string');
  const parent = new Map<string, string>(stringConns.map((c) => [c.id, c.id]));
  const find = (x: string): string => {
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r)!;
    let c = x;
    while (c !== r) {
      const n = parent.get(c)!;
      parent.set(c, r);
      c = n;
    }
    return r;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  for (const el of work) {
    if (el.type === 'shape' && el.shapeId === 'mech-pulley') {
      const attached = stringConns.filter((c) => c.fromElementId === el.id || c.toElementId === el.id);
      for (const [pA, pB] of oppositePairs) {
        const cA = attached.find(
          (c) => (c.fromElementId === el.id && c.fromPortId === pA) || (c.toElementId === el.id && c.toPortId === pA)
        );
        const cB = attached.find(
          (c) => (c.fromElementId === el.id && c.fromPortId === pB) || (c.toElementId === el.id && c.toPortId === pB)
        );
        if (cA && cB) union(cA.id, cB.id);
      }
    } else if (el.type === 'shape' && el.shapeId === 'mech-string') {
      const attached = stringConns.filter((c) => c.fromElementId === el.id || c.toElementId === el.id);
      if (attached.length >= 2) {
        for (let i = 1; i < attached.length; i++) union(attached[0].id, attached[i].id);
      }
    }
  }

  const groupMap = new Map<string, ConnectorElement[]>();
  for (const c of stringConns) {
    const gId = find(c.id);
    if (!groupMap.has(gId)) groupMap.set(gId, []);
    groupMap.get(gId)!.push(c);
  }
  const stringGroups: StringGroup[] = Array.from(groupMap.values()).map((conns) => ({
    conns,
    restTotal: conns.reduce((acc, c) => acc + (session.restLengths.get(c.id) || 80), 0),
  }));

  for (let s = 0; s < substeps; s++) {
    root.x += subDx;
    root.y += subDy;

    for (let iter = 0; iter < 24; iter++) {
      // 1. Solve grouped pulley/string chains
      for (const grp of stringGroups) {
        let totalLen = 0;
        const segVecs: {
          c: ConnectorElement;
          eA?: BoardElement;
          eB?: BoardElement;
          ux: number;
          uy: number;
          len: number;
        }[] = [];
        for (const c of grp.conns) {
          const eA = c.fromElementId ? byId.get(c.fromElementId) : undefined;
          const eB = c.toElementId ? byId.get(c.toElementId) : undefined;
          const pA = eA ? getPortWorldPos(eA, c.fromPortId) : { x: c.fromX, y: c.fromY };
          const pB = eB ? getPortWorldPos(eB, c.toPortId) : { x: c.toX, y: c.toY };
          const vx = pB.x - pA.x;
          const vy = pB.y - pA.y;
          const len = Math.max(0.01, Math.hypot(vx, vy));
          totalLen += len;
          segVecs.push({ c, eA, eB, ux: vx / len, uy: vy / len, len });
        }

        const allowSlack = grp.conns.some((c) => c.allowSlack);
        if (allowSlack && totalLen < grp.restTotal - 2) {
          stateTag = 'Slack';
          continue;
        }

        const residual = totalLen - grp.restTotal;
        if (Math.abs(residual) < 0.05) continue;

        let denom = 0;
        for (const seg of segVecs) {
          if (seg.eA && seg.eA.id !== root.id) denom += invMass(seg.eA);
          if (seg.eB && seg.eB.id !== root.id) denom += invMass(seg.eB);
        }
        if (denom < 1e-6) continue;
        const lambda = -residual / denom;

        for (const seg of segVecs) {
          if (seg.eA && seg.eA.id !== root.id) {
            const w = invMass(seg.eA);
            seg.eA.x -= w * lambda * seg.ux;
            seg.eA.y -= w * lambda * seg.uy;
          }
          if (seg.eB && seg.eB.id !== root.id) {
            const w = invMass(seg.eB);
            seg.eB.x += w * lambda * seg.ux;
            seg.eB.y += w * lambda * seg.uy;
          }
        }
      }

      // 2. Solve Spring connectors (Hooke compliance + hard min/max stop limits)
      for (const c of connectors.filter((cc) => cc.connectorKind === 'spring')) {
        const eA = c.fromElementId ? byId.get(c.fromElementId) : undefined;
        const eB = c.toElementId ? byId.get(c.toElementId) : undefined;
        const pA = eA ? getPortWorldPos(eA, c.fromPortId) : { x: c.fromX, y: c.fromY };
        const pB = eB ? getPortWorldPos(eB, c.toPortId) : { x: c.toX, y: c.toY };
        const vx = pB.x - pA.x;
        const vy = pB.y - pA.y;
        const len = Math.max(0.01, Math.hypot(vx, vy));
        const ux = vx / len;
        const uy = vy / len;
        const rest = session.restLengths.get(c.id) || 80;
        const minLen = rest * (c.minLengthRatio ?? 0.35);
        const maxLen = rest * (c.maxLengthRatio ?? 2.4);

        let residual = len - rest;
        let compliance = 32 / Math.max(5, c.stiffness ?? 120);
        if (len < minLen) {
          residual = len - minLen;
          compliance = 0;
          stateTag = 'Stop Limit';
        } else if (len > maxLen) {
          residual = len - maxLen;
          compliance = 0;
          stateTag = 'Stop Limit';
        } else if (len > rest + 3) {
          stateTag = 'Stretched';
        } else if (len < rest - 3) {
          stateTag = 'Compressed';
        }

        const wA = eA && eA.id !== root.id ? invMass(eA) : 0;
        const wB = eB && eB.id !== root.id ? invMass(eB) : 0;
        const denom = wA + wB + compliance;
        if (denom < 1e-6) continue;
        const lambda = -residual / denom;
        if (eA && wA > 0) {
          eA.x -= wA * lambda * ux;
          eA.y -= wA * lambda * uy;
        }
        if (eB && wB > 0) {
          eB.x += wB * lambda * ux;
          eB.y += wB * lambda * uy;
        }
      }
    }
  }

  // Spin pulley wheels proportional to cumulative rope flow
  for (const el of work) {
    if (el.type === 'shape' && el.shapeId === 'mech-pulley') {
      const shape = el as ShapeElement;
      const attached = stringConns.filter((c) => c.fromElementId === el.id || c.toElementId === el.id);
      const leftConn = attached.find(
        (c) => (c.fromElementId === el.id && c.fromPortId === 'L') || (c.toElementId === el.id && c.toPortId === 'L')
      );
      if (leftConn) {
        const origA = session.snapshot.get(leftConn.fromElementId || '');
        const curA = byId.get(leftConn.fromElementId || '');
        if (origA && curA) {
          const flowPx = curA.y - origA.y;
          const radPx = Math.max(12, getSetupParam('mech-pulley', shape.params, 'radius'));
          const deltaDeg = ((flowPx / radPx) * 180) / Math.PI;
          const baseAng = session.initialWheelAngles.get(el.id) ?? 0;
          shape.params = { ...(shape.params || {}), wheelAngle: Math.round(baseAng - deltaDeg) };
        }
      }
    }
  }

  return { elements: work, stateTag };
}

export function alignMechanicalStringsOrtho(elements: BoardElement[]): BoardElement[] {
  const work = elements.map((e) => ({ ...e }));
  const byId = new Map<string, BoardElement>(work.map((e) => [e.id, e]));
  const conns = work.filter(
    (e): e is ConnectorElement => e.type === 'connector' && (e.connectorKind === 'string' || e.connectorKind === 'spring')
  );

  const visited = new Set<string>();
  const queue: string[] = work
    .filter((e) => e.type !== 'connector' && isMechanicalBodyFixed(e, work))
    .map((e) => e.id);
  queue.forEach((id) => visited.add(id));

  while (queue.length > 0) {
    const curId = queue.shift()!;
    const cur = byId.get(curId);
    if (!cur) continue;
    for (const c of conns) {
      const otherId =
        c.fromElementId === curId ? c.toElementId : c.toElementId === curId ? c.fromElementId : undefined;
      if (!otherId || visited.has(otherId)) continue;
      const other = byId.get(otherId);
      if (!other || isMechanicalBodyFixed(other, work)) continue;

      const curPortId = c.fromElementId === curId ? c.fromPortId : c.toPortId;
      const othPortId = c.fromElementId === curId ? c.toPortId : c.fromPortId;
      const pCur = getPortWorldPos(cur, curPortId);
      const pOth = getPortWorldPos(other, othPortId);
      const adx = Math.abs(pOth.x - pCur.x);
      const ady = Math.abs(pOth.y - pCur.y);
      if (ady >= adx) {
        other.x += pCur.x - pOth.x;
      } else {
        other.y += pCur.y - pOth.y;
      }
      visited.add(otherId);
      queue.push(otherId);
    }
  }
  return work;
}

export function adjustElementForConnectorLength(
  elements: BoardElement[],
  connectorId: string,
  targetLength: number
): BoardElement[] {
  const work = elements.map((e) => ({ ...e }));
  const c = work.find((e): e is ConnectorElement => e.id === connectorId && e.type === 'connector');
  if (!c) return work;
  const fromEl = c.fromElementId ? work.find((e) => e.id === c.fromElementId) : undefined;
  const toEl = c.toElementId ? work.find((e) => e.id === c.toElementId) : undefined;
  if (!fromEl || !toEl) return work;
  const pA = getPortWorldPos(fromEl, c.fromPortId);
  const pB = getPortWorldPos(toEl, c.toPortId);
  const vx = pB.x - pA.x;
  const vy = pB.y - pA.y;
  const len = Math.max(1, Math.hypot(vx, vy));
  const ux = vx / len;
  const uy = vy / len;
  const delta = targetLength - len;

  if (!isMechanicalBodyFixed(toEl, work)) {
    toEl.x += ux * delta;
    toEl.y += uy * delta;
  } else if (!isMechanicalBodyFixed(fromEl, work)) {
    fromEl.x -= ux * delta;
    fromEl.y -= uy * delta;
  }
  c.naturalLength = targetLength;
  return work;
}

export interface GravitySimState {
  velocities: Map<string, { vx: number; vy: number }>;
  restLengths: Map<string, number>;
  elapsed: number;
}

export function createGravitySimState(elements: BoardElement[]): GravitySimState {
  const restLengths = new Map<string, number>();
  const velocities = new Map<string, { vx: number; vy: number }>();
  for (const el of elements) {
    if (el.type === 'connector') {
      const fromEl = el.fromElementId ? elements.find((e) => e.id === el.fromElementId) : undefined;
      const toEl = el.toElementId ? elements.find((e) => e.id === el.toElementId) : undefined;
      const p1 = fromEl ? getPortWorldPos(fromEl, el.fromPortId) : { x: el.fromX, y: el.fromY };
      const p2 = toEl ? getPortWorldPos(toEl, el.toPortId) : { x: el.toX, y: el.toY };
      restLengths.set(el.id, el.naturalLength || Math.max(16, Math.hypot(p2.x - p1.x, p2.y - p1.y)));
    } else {
      velocities.set(el.id, { vx: 0, vy: 0 });
    }
  }
  return { velocities, restLengths, elapsed: 0 };
}

/**
 * Steps movable mechanical bodies under gravitational acceleration `gravity` (m/s²),
 * enforcing pulley-grouped inextensible string constraints and Hooke spring forces via XPBD.
 */
export function stepGravitySimulation(
  elements: BoardElement[],
  state: GravitySimState,
  gravity: number,
  dt: number,
  bounds: { width: number; height: number }
): BoardElement[] {
  const safeDt = Math.max(0.004, Math.min(0.033, dt));
  const pxPerMeter = 28; // visual scale factor for realistic lab motion
  const gPx = Math.max(0, gravity) * pxPerMeter;
  const damping = 0.992;

  const work = elements.map((e) =>
    e.type === 'shape' ? { ...e, params: e.params ? { ...e.params } : undefined } : { ...e }
  );
  const byId = new Map<string, BoardElement>(work.map((e) => [e.id, e]));
  const prevPos = new Map<string, { x: number; y: number }>();

  const stringConns = work.filter(
    (e): e is ConnectorElement => e.type === 'connector' && e.connectorKind === 'string'
  );
  const springConns = work.filter(
    (e): e is ConnectorElement => e.type === 'connector' && e.connectorKind === 'spring'
  );

  // Also animate standalone parametric FBD shapes under gravity
  state.elapsed += safeDt;
  for (const el of work) {
    if (el.type === 'shape') {
      if (el.shapeId === 'fbd-atwood') {
        const m1 = getSetupParam('fbd-atwood', el.params, 'mass1');
        const m2 = getSetupParam('fbd-atwood', el.params, 'mass2');
        const accel = ((m2 - m1) * gravity) / Math.max(0.5, m1 + m2);
        const curSlide = getSetupParam('fbd-atwood', el.params, 'stringSlide');
        const vel = state.velocities.get(el.id) || { vx: 0, vy: 0 };
        vel.vy = (vel.vy + accel * 4 * safeDt) * 0.985;
        let nextSlide = curSlide + vel.vy * safeDt;
        if (nextSlide > 32) {
          nextSlide = 32;
          vel.vy = 0;
        } else if (nextSlide < -32) {
          nextSlide = -32;
          vel.vy = 0;
        }
        state.velocities.set(el.id, vel);
        el.params = { ...(el.params || {}), stringSlide: Number(nextSlide.toFixed(2)) };
      } else if (el.shapeId === 'inclined-pulley') {
        const th = (getSetupParam('inclined-pulley', el.params, 'inclineAngle') * Math.PI) / 180;
        const m1 = getSetupParam('inclined-pulley', el.params, 'mass1');
        const m2 = getSetupParam('inclined-pulley', el.params, 'mass2');
        const mu = getSetupParam('inclined-pulley', el.params, 'frictionMu');
        const drive = m2 - m1 * Math.sin(th);
        const fMax = mu * m1 * gravity * Math.cos(th);
        const netF = Math.abs(drive) * gravity <= fMax ? 0 : Math.sign(drive) * (Math.abs(drive) * gravity - fMax);
        const accel = netF / Math.max(0.5, m1 + m2);
        const curSlide = getSetupParam('inclined-pulley', el.params, 'stringSlide');
        const vel = state.velocities.get(el.id) || { vx: 0, vy: 0 };
        vel.vy = (vel.vy + accel * 4 * safeDt) * 0.985;
        let nextSlide = curSlide + vel.vy * safeDt;
        if (nextSlide > 42) {
          nextSlide = 42;
          vel.vy = 0;
        } else if (nextSlide < -42) {
          nextSlide = -42;
          vel.vy = 0;
        }
        state.velocities.set(el.id, vel);
        el.params = { ...(el.params || {}), stringSlide: Number(nextSlide.toFixed(2)) };
      } else if (el.shapeId === 'fbd-pendulum') {
        const amp = Math.max(4, getSetupParam('fbd-pendulum', el.params, 'angle'));
        const omega = gravity > 0.05 ? Math.sqrt(gravity / 1.0) : 0;
        const phaseDeg = ((state.elapsed * omega * 180) / Math.PI) % 360;
        const conical = getSetupParam('fbd-pendulum', el.params, 'conicalMode') === 1;
        el.params = {
          ...(el.params || {}),
          phaseAngle: Number(phaseDeg.toFixed(1)),
          angle: conical ? amp : Number((Math.max(-52, Math.min(52, amp * Math.cos(state.elapsed * omega)))).toFixed(1)),
        };
      } else if (el.shapeId === 'fbd-spring-mass') {
        const k = Math.max(10, getSetupParam('fbd-spring-mass', el.params, 'stiffness'));
        const m = Math.max(0.5, getSetupParam('fbd-spring-mass', el.params, 'mass'));
        const eqCm = Math.min(28, (m * gravity) / k * 100);
        const omega = Math.sqrt(k / m);
        const xCm = eqCm + 12 * Math.cos(state.elapsed * omega);
        el.params = {
          ...(el.params || {}),
          displacement: Number(Math.max(-24, Math.min(34, xCm)).toFixed(1)),
        };
      }
    }
  }

  // Only integrate dynamic connected mechanical bodies
  const connectedIds = new Set<string>();
  for (const c of [...stringConns, ...springConns]) {
    if (c.fromElementId) connectedIds.add(c.fromElementId);
    if (c.toElementId) connectedIds.add(c.toElementId);
  }
  if (connectedIds.size === 0) return work;

  const getMass = (el: BoardElement) => {
    if (isMechanicalBodyFixed(el, work)) return Infinity;
    if (el.type === 'shape' && (el.shapeId === 'mech-weight' || el.shapeId === 'mech-mass-multi')) {
      return Math.max(0.5, getSetupParam(el.shapeId, el.params, 'mass'));
    }
    return 1.5;
  };
  const invMass = (el: BoardElement) => {
    const m = getMass(el);
    return Number.isFinite(m) ? 1 / m : 0;
  };

  // Precompute inclined planes/wedges for surface contact & sliding under gravity
  interface PlaneSurface {
    peakX: number;
    peakY: number;
    toeX: number;
    baseY: number;
    tx: number; // unit tangent pointing DOWN the slope
    ty: number;
    nx: number; // unit outward normal pointing UP off the slope
    ny: number;
    len: number;
    mu: number;
    rad: number;
  }
  const planes: PlaneSurface[] = [];
  for (const el of work) {
    if (el.type === 'shape' && (el.shapeId === 'mech-inclined-plane' || el.shapeId === 'mech-wedge')) {
      const deg = Math.max(10, Math.min(70, getSetupParam(el.shapeId, el.params, 'inclineAngle') || 30));
      const flipped = getSetupParam(el.shapeId, el.params, 'flipped') === 1;
      const mu = getSetupParam(el.shapeId, el.params, 'frictionMu') || 0;
      const rad = (deg * Math.PI) / 180;
      const sx = el.width / 200;
      const sy = el.height / 200;
      const baseY = el.y + 172 * sy;
      const xMin = 20;
      const xMax = 180;
      const h = Math.min(138, (xMax - xMin) * Math.tan(rad));
      const runX = h / Math.max(0.1, Math.tan(rad));
      const peakX = el.x + (flipped ? xMax : xMin) * sx;
      const peakY = el.y + (172 - h) * sy;
      const toeX = el.x + (flipped ? Math.max(xMin, xMax - runX) : Math.min(xMax, xMin + runX)) * sx;
      const dx = toeX - peakX;
      const dy = baseY - peakY;
      const len = Math.max(1, Math.hypot(dx, dy));
      const tx = dx / len;
      const ty = dy / len;
      // Normal pointing upwards off the slope (ny < 0)
      let nx = ty;
      let ny = -tx;
      if (ny > 0) {
        nx = -nx;
        ny = -ny;
      }
      planes.push({ peakX, peakY, toeX, baseY, tx, ty, nx, ny, len, mu, rad });
    }
  }

  for (const el of work) {
    if (el.type === 'connector' || !connectedIds.has(el.id)) continue;
    prevPos.set(el.id, { x: el.x, y: el.y });
    if (isMechanicalBodyFixed(el, work)) continue;
    const v = state.velocities.get(el.id) || { vx: 0, vy: 0 };
    v.vx *= damping;
    v.vy = (v.vy + gPx * safeDt) * damping;
    el.x += v.vx * safeDt;
    el.y += v.vy * safeDt;
    state.velocities.set(el.id, v);
  }

  // Build pulley opposite-rim chain groupings
  const oppositePairs: [string, string][] = [
    ['L', 'R'],
    ['R', 'L'],
    ['T', 'B'],
    ['B', 'T'],
  ];
  const parent = new Map<string, string>(stringConns.map((c) => [c.id, c.id]));
  const find = (x: string): string => {
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r)!;
    let cur = x;
    while (cur !== r) {
      const n = parent.get(cur)!;
      parent.set(cur, r);
      cur = n;
    }
    return r;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  for (const el of work) {
    if (el.type === 'shape' && el.shapeId === 'mech-pulley') {
      const attached = stringConns.filter((c) => c.fromElementId === el.id || c.toElementId === el.id);
      for (const [pA, pB] of oppositePairs) {
        const cA = attached.find(
          (c) => (c.fromElementId === el.id && c.fromPortId === pA) || (c.toElementId === el.id && c.toPortId === pA)
        );
        const cB = attached.find(
          (c) => (c.fromElementId === el.id && c.fromPortId === pB) || (c.toElementId === el.id && c.toPortId === pB)
        );
        if (cA && cB) union(cA.id, cB.id);
      }
    } else if (el.type === 'shape' && el.shapeId === 'mech-string') {
      const attached = stringConns.filter((c) => c.fromElementId === el.id || c.toElementId === el.id);
      for (let i = 1; i < attached.length; i++) union(attached[0].id, attached[i].id);
    }
  }

  const groupMap = new Map<string, ConnectorElement[]>();
  for (const c of stringConns) {
    const gId = find(c.id);
    if (!groupMap.has(gId)) groupMap.set(gId, []);
    groupMap.get(gId)!.push(c);
  }
  const stringGroups = Array.from(groupMap.values()).map((conns) => ({
    conns,
    restTotal: conns.reduce((acc, c) => acc + (state.restLengths.get(c.id) || 80), 0),
  }));

  // XPBD iterations
  for (let iter = 0; iter < 18; iter++) {
    for (const grp of stringGroups) {
      let totalLen = 0;
      const segVecs: {
        eA?: BoardElement;
        eB?: BoardElement;
        ux: number;
        uy: number;
      }[] = [];
      for (const c of grp.conns) {
        const eA = c.fromElementId ? byId.get(c.fromElementId) : undefined;
        const eB = c.toElementId ? byId.get(c.toElementId) : undefined;
        const pA = eA ? getPortWorldPos(eA, c.fromPortId) : { x: c.fromX, y: c.fromY };
        const pB = eB ? getPortWorldPos(eB, c.toPortId) : { x: c.toX, y: c.toY };
        const vx = pB.x - pA.x;
        const vy = pB.y - pA.y;
        const len = Math.max(0.01, Math.hypot(vx, vy));
        totalLen += len;
        segVecs.push({ eA, eB, ux: vx / len, uy: vy / len });
      }
      const allowSlack = grp.conns.some((c) => c.allowSlack);
      if (allowSlack && totalLen < grp.restTotal - 1) continue;
      const residual = totalLen - grp.restTotal;
      if (Math.abs(residual) < 0.05) continue;

      let denom = 0;
      for (const seg of segVecs) {
        if (seg.eA) denom += invMass(seg.eA);
        if (seg.eB) denom += invMass(seg.eB);
      }
      if (denom < 1e-6) continue;
      const lambda = -residual / denom;
      for (const seg of segVecs) {
        if (seg.eA) {
          const w = invMass(seg.eA);
          seg.eA.x -= w * lambda * seg.ux;
          seg.eA.y -= w * lambda * seg.uy;
        }
        if (seg.eB) {
          const w = invMass(seg.eB);
          seg.eB.x += w * lambda * seg.ux;
          seg.eB.y += w * lambda * seg.uy;
        }
      }
    }

    for (const c of springConns) {
      const eA = c.fromElementId ? byId.get(c.fromElementId) : undefined;
      const eB = c.toElementId ? byId.get(c.toElementId) : undefined;
      const pA = eA ? getPortWorldPos(eA, c.fromPortId) : { x: c.fromX, y: c.fromY };
      const pB = eB ? getPortWorldPos(eB, c.toPortId) : { x: c.toX, y: c.toY };
      const vx = pB.x - pA.x;
      const vy = pB.y - pA.y;
      const len = Math.max(0.01, Math.hypot(vx, vy));
      const ux = vx / len;
      const uy = vy / len;
      const rest = state.restLengths.get(c.id) || 80;
      const minLen = rest * (c.minLengthRatio ?? 0.35);
      const maxLen = rest * (c.maxLengthRatio ?? 2.4);
      let residual = len - rest;
      let compliance = 22 / Math.max(8, c.stiffness ?? 120);
      if (len < minLen) {
        residual = len - minLen;
        compliance = 0;
      } else if (len > maxLen) {
        residual = len - maxLen;
        compliance = 0;
      }
      const wA = eA ? invMass(eA) : 0;
      const wB = eB ? invMass(eB) : 0;
      const denom = wA + wB + compliance;
      if (denom < 1e-6) continue;
      const lambda = -residual / denom;
      if (eA && wA > 0) {
        eA.x -= wA * lambda * ux;
        eA.y -= wA * lambda * uy;
      }
      if (eB && wB > 0) {
        eB.x += wB * lambda * ux;
        eB.y += wB * lambda * uy;
      }
    }
  }

  // Enforce inclined-plane/wedge surface contact + clamp inside enclosure bounds
  for (const el of work) {
    if (el.type === 'connector' || !connectedIds.has(el.id)) continue;
    if (isMechanicalBodyFixed(el, work)) continue;

    // Surface collision against inclined planes / wedges
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    const halfSupport = Math.min(el.width, el.height) * 0.42;
    for (const pl of planes) {
      const rx = cx - pl.peakX;
      const ry = cy - pl.peakY;
      const sAlong = rx * pl.tx + ry * pl.ty;
      const dNormal = rx * pl.nx + ry * pl.ny;
      if (sAlong >= -16 && sAlong <= pl.len + 16 && dNormal < halfSupport && dNormal > -56) {
        const push = halfSupport - dNormal;
        el.x += pl.nx * push;
        el.y += pl.ny * push;
        const v = state.velocities.get(el.id) || { vx: 0, vy: 0 };
        const vAlong = v.vx * pl.tx + v.vy * pl.ty;
        // Apply kinetic friction opposing tangential sliding velocity
        const frictionDrop = pl.mu * gPx * Math.cos(pl.rad) * safeDt;
        const newAlong =
          Math.abs(vAlong) <= frictionDrop
            ? 0
            : vAlong - Math.sign(vAlong) * frictionDrop;
        state.velocities.set(el.id, { vx: pl.tx * newAlong, vy: pl.ty * newAlong });
      }
      // Also prevent passing through horizontal base floor
      const floorY = pl.baseY;
      if (cx >= Math.min(pl.peakX, pl.toeX) - 24 && cx <= Math.max(pl.peakX, pl.toeX) + 24) {
        if (el.y + el.height > floorY && el.y < floorY + 26) {
          el.y = floorY - el.height;
        }
      }
    }

    const margin = 6;
    if (el.x < margin) el.x = margin;
    if (el.y < margin) el.y = margin;
    if (el.x + el.width > bounds.width - margin) el.x = bounds.width - margin - el.width;
    if (el.y + el.height > bounds.height - margin) el.y = bounds.height - margin - el.height;

    const prev = prevPos.get(el.id);
    if (prev) {
      const nvx = (el.x - prev.x) / safeDt;
      const nvy = (el.y - prev.y) / safeDt;
      state.velocities.set(el.id, {
        vx: Math.max(-420, Math.min(420, nvx)),
        vy: Math.max(-420, Math.min(420, nvy)),
      });
    }
  }

  // Spin pulley wheels proportional to left-side rope flow
  for (const el of work) {
    if (el.type === 'shape' && el.shapeId === 'mech-pulley') {
      const shape = el as ShapeElement;
      const leftConn = stringConns.find(
        (c) => (c.fromElementId === el.id && c.fromPortId === 'L') || (c.toElementId === el.id && c.toPortId === 'L')
      );
      if (leftConn) {
        const massEl =
          leftConn.fromElementId === el.id
            ? leftConn.toElementId
              ? byId.get(leftConn.toElementId)
              : undefined
            : leftConn.fromElementId
              ? byId.get(leftConn.fromElementId)
              : undefined;
        if (massEl) {
          const prev = prevPos.get(massEl.id);
          if (prev) {
            const flow = massEl.y - prev.y;
            const radPx = Math.max(12, getSetupParam('mech-pulley', shape.params, 'radius'));
            const dDeg = ((flow / radPx) * 180) / Math.PI;
            const base = getSetupParam('mech-pulley', shape.params, 'wheelAngle');
            shape.params = { ...(shape.params || {}), wheelAngle: Math.round(base - dDeg) };
          }
        }
      }
    }
  }

  return work;
}

export interface GravityVectorOverlay {
  elId: string;
  cx: number;
  cy: number;
  bottomY: number;
  topY: number;
  mass: number;
  weightN: number;
  arrowLen: number;
  tensionN?: number;
  accelMs2?: number;
}

/**
 * Computes live downward gravity (mg) and upward tension (T) force vector overlays
 * for every weight and multi-connection mass inside a pulley / FBD diagram.
 */
export function computeGravityVectors(
  elements: BoardElement[],
  gravity: number
): GravityVectorOverlay[] {
  const g = Math.max(0, gravity);
  const masses = elements.filter(
    (e): e is ShapeElement =>
      e.type === 'shape' && (e.shapeId === 'mech-weight' || e.shapeId === 'mech-mass-multi')
  );
  if (masses.length === 0) return [];

  // Estimate Atwood tension & acceleration when two masses share a pulley
  const hasPulley = elements.some((e) => e.type === 'shape' && e.shapeId === 'mech-pulley');
  const stringConns = elements.filter(
    (e): e is ConnectorElement => e.type === 'connector' && e.connectorKind === 'string'
  );
  const byMassId = new Map<string, number>();
  for (const m of masses) {
    byMassId.set(m.id, Math.max(0.5, getSetupParam(m.shapeId, m.params, 'mass')));
  }

  let sharedT: number | undefined;
  let sharedAccel: number | undefined;
  let heavierId: string | undefined;
  if (hasPulley && masses.length === 2) {
    const [a, b] = masses;
    const m1 = byMassId.get(a.id) || 1;
    const m2 = byMassId.get(b.id) || 1;
    sharedT = (2 * m1 * m2 * g) / Math.max(0.5, m1 + m2);
    sharedAccel = (Math.abs(m2 - m1) * g) / Math.max(0.5, m1 + m2);
    if (Math.abs(m2 - m1) > 0.05) {
      heavierId = m2 > m1 ? b.id : a.id;
    }
  }

  return masses.map((m) => {
    const mass = byMassId.get(m.id) || 1;
    const weightN = mass * g;
    // Scale visually with both g and mass so moving the Gravity slider changes arrow length immediately!
    const arrowLen = g < 0.05 ? 0 : Math.max(18, Math.min(76, 12 + g * 1.9 + mass * 1.6));
    const hasTopString = stringConns.some(
      (c) =>
        (c.fromElementId === m.id && (c.fromPortId === 'T' || c.fromPortId === 'TL' || c.fromPortId === 'TR')) ||
        (c.toElementId === m.id && (c.toPortId === 'T' || c.toPortId === 'TL' || c.toPortId === 'TR'))
    );
    const accelMs2 =
      sharedAccel !== undefined && heavierId
        ? m.id === heavierId
          ? sharedAccel // positive = downward
          : -sharedAccel // negative = upward
        : undefined;
    return {
      elId: m.id,
      cx: m.x + m.width / 2,
      cy: m.y + m.height / 2,
      bottomY: m.y + m.height - 6,
      topY: m.y + 8,
      mass,
      weightN,
      arrowLen,
      tensionN: hasTopString ? sharedT : undefined,
      accelMs2,
    };
  });
}
