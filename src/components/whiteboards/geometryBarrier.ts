import type { GeometryToolInstance, InkPoint } from './types';

function toLocal(pt: { x: number; y: number }, tool: GeometryToolInstance): { x: number; y: number } {
  const rad = (-tool.rotation * Math.PI) / 180;
  const dx = pt.x - tool.x;
  const dy = pt.y - tool.y;
  const s = tool.scale || 1;
  return {
    x: (dx * Math.cos(rad) - dy * Math.sin(rad)) / s,
    y: (dx * Math.sin(rad) + dy * Math.cos(rad)) / s,
  };
}

function pointInTriangle(
  p: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number }
): boolean {
  const sign = (p1: { x: number; y: number }, p2: { x: number; y: number }, p3: { x: number; y: number }) =>
    (p1.x - p3.x) * (p2.y - p3.y) - (p2.x - p3.x) * (p1.y - p3.y);
  const d1 = sign(p, a, b);
  const d2 = sign(p, b, c);
  const d3 = sign(p, c, a);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

// Exact rotated polygon / semicircle hit-testing for the Locked Geometry Tool Ink Barrier
export function isPointInsideLockedTool(
  pt: { x: number; y: number },
  tool: GeometryToolInstance
): boolean {
  if (!tool.visible) return false;
  const lp = toLocal(pt, tool);

  switch (tool.toolKind) {
    case 'ruler-15': {
      // 360 x 58 rect anchored at top-left (0..360, 0..58)
      return lp.x >= 1 && lp.x <= 359 && lp.y >= 1 && lp.y <= 57;
    }
    case 'protractor': {
      // Semicircle radius 110 centered at (110, 110), upper half y <= 110
      const dx = lp.x - 110;
      const dy = lp.y - 110;
      return dy <= 0 && dy >= -109 && dx * dx + dy * dy <= 109 * 109;
    }
    case 'set-square-45': {
      // Right isosceles triangle (0,0)-(0,190)-(190,190) with inner cutout
      const insideOuter = pointInTriangle(lp, { x: 2, y: 2 }, { x: 2, y: 188 }, { x: 188, y: 188 });
      if (!insideOuter) return false;
      const inHole = pointInTriangle(lp, { x: 34, y: 66 }, { x: 34, y: 158 }, { x: 126, y: 158 });
      return !inHole;
    }
    case 'set-square-30': {
      // 30-60-90 triangle (0,0)-(0,220)-(127,220) with inner cutout
      const insideOuter = pointInTriangle(lp, { x: 2, y: 2 }, { x: 2, y: 218 }, { x: 125, y: 218 });
      if (!insideOuter) return false;
      const inHole = pointInTriangle(lp, { x: 24, y: 74 }, { x: 24, y: 190 }, { x: 90, y: 190 });
      return !inHole;
    }
    case 'compass': {
      // Compass head hinge & upper leg polygon around (0, -90) to (r, 0)
      const r = tool.compassRadiusPx || 90;
      const inLeftLeg = Math.abs(lp.x - lp.y * 0.05) < 10 && lp.y >= -105 && lp.y <= 0;
      const inRightLeg =
        Math.abs(lp.x - (r * (lp.y + 105)) / 105) < 10 && lp.y >= -105 && lp.y <= 0;
      return inLeftLeg || inRightLeg;
    }
    default:
      return false;
  }
}

export function isPointInsideAnyLockedTool(
  pt: { x: number; y: number },
  tools: GeometryToolInstance[],
  geometryLocked: boolean
): boolean {
  if (!geometryLocked) return false;
  return tools.some((t) => isPointInsideLockedTool(pt, t));
}

function findBoundaryIntersection(
  outsidePt: InkPoint,
  insidePt: InkPoint,
  tools: GeometryToolInstance[]
): InkPoint {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    const p = {
      x: outsidePt.x + (insidePt.x - outsidePt.x) * mid,
      y: outsidePt.y + (insidePt.y - outsidePt.y) * mid,
    };
    if (tools.some((t) => isPointInsideLockedTool(p, t))) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return {
    x: outsidePt.x + (insidePt.x - outsidePt.x) * lo,
    y: outsidePt.y + (insidePt.y - outsidePt.y) * lo,
  };
}

// Splits a stroke into visible exterior sub-polylines clipped cleanly at locked tool edges
export function clipStrokeAgainstLockedTools(
  points: InkPoint[],
  tools: GeometryToolInstance[],
  geometryLocked: boolean
): InkPoint[][] {
  if (!geometryLocked || tools.every((t) => !t.visible)) {
    return points.length > 0 ? [points] : [];
  }
  const activeTools = tools.filter((t) => t.visible);
  const segments: InkPoint[][] = [];
  let current: InkPoint[] = [];

  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    const inside = activeTools.some((t) => isPointInsideLockedTool(pt, t));
    if (!inside) {
      if (i > 0 && current.length === 0) {
        const prev = points[i - 1];
        const prevInside = activeTools.some((t) => isPointInsideLockedTool(prev, t));
        if (prevInside) {
          current.push(findBoundaryIntersection(pt, prev, activeTools));
        }
      }
      current.push(pt);
    } else {
      if (current.length > 0) {
        const prev = points[i - 1];
        current.push(findBoundaryIntersection(prev, pt, activeTools));
        segments.push(current);
        current = [];
      }
    }
  }
  if (current.length > 0) segments.push(current);
  return segments;
}

// Straightedge bevel snapping for magnetic geometry guides
export function snapPointToGeometryEdges(
  pt: InkPoint,
  tools: GeometryToolInstance[],
  enableGuides: boolean
): InkPoint {
  if (!enableGuides) return pt;
  const threshold = 11;
  let best = pt;
  let bestDist = threshold;

  const toWorld = (lx: number, ly: number, t: GeometryToolInstance) => {
    const rad = (t.rotation * Math.PI) / 180;
    const s = t.scale || 1;
    return {
      x: t.x + (lx * Math.cos(rad) - ly * Math.sin(rad)) * s,
      y: t.y + (lx * Math.sin(rad) + ly * Math.cos(rad)) * s,
    };
  };

  for (const t of tools) {
    if (!t.visible) continue;
    const edges: [{ x: number; y: number }, { x: number; y: number }][] = [];
    if (t.toolKind === 'ruler-15') {
      edges.push(
        [toWorld(0, 0, t), toWorld(360, 0, t)],
        [toWorld(0, 58, t), toWorld(360, 58, t)]
      );
    } else if (t.toolKind === 'set-square-45') {
      edges.push(
        [toWorld(0, 0, t), toWorld(0, 190, t)],
        [toWorld(0, 190, t), toWorld(190, 190, t)],
        [toWorld(0, 0, t), toWorld(190, 190, t)]
      );
    } else if (t.toolKind === 'set-square-30') {
      edges.push(
        [toWorld(0, 0, t), toWorld(0, 220, t)],
        [toWorld(0, 220, t), toWorld(127, 220, t)],
        [toWorld(0, 0, t), toWorld(127, 220, t)]
      );
    } else if (t.toolKind === 'protractor') {
      edges.push([toWorld(0, 110, t), toWorld(220, 110, t)]);
    }

    for (const [a, b] of edges) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len2 = dx * dx + dy * dy || 1;
      const proj = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / len2));
      const sx = a.x + dx * proj;
      const sy = a.y + dy * proj;
      const d = Math.hypot(pt.x - sx, pt.y - sy);
      if (d < bestDist) {
        bestDist = d;
        best = { ...pt, x: sx, y: sy };
      }
    }
  }
  return best;
}
