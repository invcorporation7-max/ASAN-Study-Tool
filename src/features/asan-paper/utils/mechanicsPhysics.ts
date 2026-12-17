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
    if (el.shapeId === 'mech-wedge') return true;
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
    if (el.type === 'shape' && el.shapeId === 'mech-weight') {
      return Math.max(0.5, getSetupParam('mech-weight', el.params, 'mass'));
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
