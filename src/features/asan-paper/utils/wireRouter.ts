import type { BoardElement, ConnectorElement } from '../types/board';
import { getElementPorts, getPortWorldPos } from './connectorPorts';

export type PortDir = 'L' | 'R' | 'U' | 'D' | 'C';

export interface Point2D {
  x: number;
  y: number;
}

/**
 * Determine the outward schematic exit direction of a port on an element,
 * respecting element rotation (snapped to the nearest cardinal axis).
 */
export function getPortExitDir(el: BoardElement | undefined, portId?: string): PortDir {
  if (!el) return 'C';
  const ports = getElementPorts(el);
  const p = (portId && ports.find((pt) => pt.id === portId)) || ports[0];
  if (!p) return 'C';

  // Local exit vector based on normalized port coordinates
  let vx = 0;
  let vy = 0;
  const pid = p.id.toUpperCase();
  if (pid === 'C' || pid === 'A') {
    vx = 0;
    vy = 0;
  } else if (pid.startsWith('L') || pid === 'IN1' || pid === 'IN2' || pid === 'B' && el.type === 'shape' && el.shapeId === 'elec-npn') {
    vx = -1;
  } else if (pid.startsWith('R') || pid === 'Y' || pid === 'OUT') {
    vx = 1;
  } else if (pid.startsWith('T') || pid === 'VP' || pid === 'D' || pid === 'W') {
    vy = -1;
  } else if (
    pid.startsWith('B') ||
    pid === 'VN' ||
    pid === 'E' ||
    (pid === 'S' && el.type === 'shape' && (el.shapeId === 'elec-nmos' || el.shapeId === 'elec-pmos'))
  ) {
    vy = 1;
  } else {
    const dx = p.rx - 0.5;
    const dy = p.ry - 0.5;
    if (Math.hypot(dx, dy) < 0.08) return 'C';
    if (Math.abs(dx) >= Math.abs(dy)) vx = dx < 0 ? -1 : 1;
    else vy = dy < 0 ? -1 : 1;
  }

  if (vx === 0 && vy === 0) return 'C';

  // Rotate vector by element rotation
  const rad = ((el.rotation || 0) * Math.PI) / 180;
  const rx = vx * Math.cos(rad) - vy * Math.sin(rad);
  const ry = vx * Math.sin(rad) + vy * Math.cos(rad);
  if (Math.abs(rx) >= Math.abs(ry)) {
    return rx < 0 ? 'L' : 'R';
  }
  return ry < 0 ? 'U' : 'D';
}

function stepOut(pt: Point2D, dir: PortDir, dist: number): Point2D {
  switch (dir) {
    case 'L':
      return { x: pt.x - dist, y: pt.y };
    case 'R':
      return { x: pt.x + dist, y: pt.y };
    case 'U':
      return { x: pt.x, y: pt.y - dist };
    case 'D':
      return { x: pt.x, y: pt.y + dist };
    default:
      return { x: pt.x, y: pt.y };
  }
}

function simplifyOrtho(raw: Point2D[]): Point2D[] {
  const dedup: Point2D[] = [];
  for (const pt of raw) {
    const prev = dedup[dedup.length - 1];
    if (!prev || Math.abs(prev.x - pt.x) > 0.5 || Math.abs(prev.y - pt.y) > 0.5) {
      dedup.push({ x: Math.round(pt.x * 10) / 10, y: Math.round(pt.y * 10) / 10 });
    }
  }
  if (dedup.length <= 2) return dedup;

  const out: Point2D[] = [dedup[0]];
  for (let i = 1; i < dedup.length - 1; i++) {
    const a = out[out.length - 1];
    const b = dedup[i];
    const c = dedup[i + 1];
    const sameX = Math.abs(a.x - b.x) < 0.7 && Math.abs(b.x - c.x) < 0.7;
    const sameY = Math.abs(a.y - b.y) < 0.7 && Math.abs(b.y - c.y) < 0.7;
    if (!sameX && !sameY) {
      out.push(b);
    }
  }
  out.push(dedup[dedup.length - 1]);
  return out;
}

/**
 * Compute clean orthogonal schematic polyline points connecting p1 (exiting d1)
 * to p2 (entering from d2). Produces dead-straight lines when aligned,
 * clean single-corner L-bends when perpendicular, and crisp U/Z bends with
 * guaranteed outward lead stubs when ports oppose or face away.
 */
export function buildOrthoWirePoints(
  p1: Point2D,
  d1: PortDir,
  p2: Point2D,
  d2: PortDir,
  stub = 16
): Point2D[] {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const h1 = d1 === 'L' || d1 === 'R';
  const v1 = d1 === 'U' || d1 === 'D';
  const h2 = d2 === 'L' || d2 === 'R';
  const v2 = d2 === 'U' || d2 === 'D';

  // Straight horizontal or vertical line when ports align naturally
  if (Math.abs(dy) < 2.5 && (!v1 && !v2)) {
    return [{ x: p1.x, y: p1.y }, { x: p2.x, y: p1.y }];
  }
  if (Math.abs(dx) < 2.5 && (!h1 && !h2)) {
    return [{ x: p1.x, y: p1.y }, { x: p1.x, y: p2.y }];
  }

  // Natural single L-bend when one port is horizontal and the other is vertical
  if (h1 && v2) {
    const corner1: Point2D = { x: p2.x, y: p1.y };
    const leavesForward = (d1 === 'R' && p2.x >= p1.x - 1) || (d1 === 'L' && p2.x <= p1.x + 1);
    const entersForward = (d2 === 'D' && p1.y >= p2.y - 1) || (d2 === 'U' && p1.y <= p2.y + 1);
    if (leavesForward && entersForward) {
      return simplifyOrtho([p1, corner1, p2]);
    }
  }
  if (v1 && h2) {
    const corner2: Point2D = { x: p1.x, y: p2.y };
    const leavesForward = (d1 === 'D' && p2.y >= p1.y - 1) || (d1 === 'U' && p2.y <= p1.y + 1);
    const entersForward = (d2 === 'R' && p1.x >= p2.x - 1) || (d2 === 'L' && p1.x <= p2.x + 1);
    if (leavesForward && entersForward) {
      return simplifyOrtho([p1, corner2, p2]);
    }
  }

  // Two horizontal ports
  if (h1 && h2) {
    const facingEachOther = (d1 === 'R' && d2 === 'L' && dx >= stub) || (d1 === 'L' && d2 === 'R' && -dx >= stub);
    if (facingEachOther) {
      const mx = (p1.x + p2.x) / 2;
      return simplifyOrtho([p1, { x: mx, y: p1.y }, { x: mx, y: p2.y }, p2]);
    }
    // Same direction (e.g. both Left or both Right) -> clean C-loop on outside
    if (d1 === d2) {
      const outX = d1 === 'R' ? Math.max(p1.x, p2.x) + stub : Math.min(p1.x, p2.x) - stub;
      return simplifyOrtho([p1, { x: outX, y: p1.y }, { x: outX, y: p2.y }, p2]);
    }
    // Facing away / overlapping -> step out from both ends and route via horizontal midpoint lane
    const s1 = stepOut(p1, d1, stub);
    const s2 = stepOut(p2, d2, stub);
    const my = (p1.y + p2.y) / 2;
    return simplifyOrtho([p1, s1, { x: s1.x, y: my }, { x: s2.x, y: my }, s2, p2]);
  }

  // Two vertical ports
  if (v1 && v2) {
    const facingEachOther = (d1 === 'D' && d2 === 'U' && dy >= stub) || (d1 === 'U' && d2 === 'D' && -dy >= stub);
    if (facingEachOther) {
      const my = (p1.y + p2.y) / 2;
      return simplifyOrtho([p1, { x: p1.x, y: my }, { x: p2.x, y: my }, p2]);
    }
    if (d1 === d2) {
      const outY = d1 === 'D' ? Math.max(p1.y, p2.y) + stub : Math.min(p1.y, p2.y) - stub;
      return simplifyOrtho([p1, { x: p1.x, y: outY }, { x: p2.x, y: outY }, p2]);
    }
    const s1 = stepOut(p1, d1, stub);
    const s2 = stepOut(p2, d2, stub);
    const mx = (p1.x + p2.x) / 2;
    return simplifyOrtho([p1, s1, { x: mx, y: s1.y }, { x: mx, y: s2.y }, s2, p2]);
  }

  // Mixed port directions that couldn't take a direct L-bend -> step out cleanly
  if (h1 && v2) {
    const s1 = stepOut(p1, d1, stub);
    const s2 = stepOut(p2, d2, stub);
    return simplifyOrtho([p1, s1, { x: s1.x, y: s2.y }, s2, p2]);
  }
  if (v1 && h2) {
    const s1 = stepOut(p1, d1, stub);
    const s2 = stepOut(p2, d2, stub);
    return simplifyOrtho([p1, s1, { x: s2.x, y: s1.y }, s2, p2]);
  }

  // Free / center port fallback: crisp single L or midpoint Z
  if (Math.abs(dx) >= Math.abs(dy)) {
    const mx = (p1.x + p2.x) / 2;
    return simplifyOrtho([p1, { x: mx, y: p1.y }, { x: mx, y: p2.y }, p2]);
  }
  const my = (p1.y + p2.y) / 2;
  return simplifyOrtho([p1, { x: p1.x, y: my }, { x: p2.x, y: my }, p2]);
}

export function pointsToSvgPath(pts: Point2D[]): string {
  if (pts.length === 0) return '';
  return pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
}

export function getConnectorWireGeometry(
  conn: ConnectorElement,
  elements: BoardElement[]
): { p1: Point2D; p2: Point2D; points: Point2D[]; path: string; mid: Point2D } {
  const fromEl = conn.fromElementId ? elements.find((e) => e.id === conn.fromElementId) : undefined;
  const toEl = conn.toElementId ? elements.find((e) => e.id === conn.toElementId) : undefined;
  const p1 = fromEl ? getPortWorldPos(fromEl, conn.fromPortId) : { x: conn.fromX, y: conn.fromY };
  const p2 = toEl ? getPortWorldPos(toEl, conn.toPortId) : { x: conn.toX, y: conn.toY };

  if (conn.routeStyle === 'ortho' || conn.orthogonal) {
    const d1 = getPortExitDir(fromEl, conn.fromPortId);
    const d2 = getPortExitDir(toEl, conn.toPortId);
    const points = buildOrthoWirePoints(p1, d1, p2, d2, 16);
    // Compute midpoint along the longest segment for clean label placement
    let mid: Point2D = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    let bestLen = -1;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len > bestLen) {
        bestLen = len;
        mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      }
    }
    return { p1, p2, points, path: pointsToSvgPath(points), mid };
  }

  return {
    p1,
    p2,
    points: [p1, p2],
    path: `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} L ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
    mid: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 },
  };
}
