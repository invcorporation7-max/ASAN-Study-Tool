import type {
  GeometryToolState,
  PageData,
  PenType,
  Stroke,
  StrokePoint,
} from '../types/board';
import { getPaperLatticeConfig } from './paperRenderer';

function traceSmoothPath(ctx: CanvasRenderingContext2D, pts: StrokePoint[]) {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  if (pts.length === 1) {
    ctx.lineTo(pts[0].x + 0.01, pts[0].y + 0.01);
    return;
  }
  if (pts.length === 2) {
    ctx.lineTo(pts[1].x, pts[1].y);
    return;
  }
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) / 2;
    const midY = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
}

function traceStraightPath(ctx: CanvasRenderingContext2D, pts: StrokePoint[]) {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
}

export function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke) {
  const pts = stroke.points;
  if (!pts || pts.length === 0) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const trace = stroke.straightSegments ? traceStraightPath : traceSmoothPath;

  if (stroke.penType === 'highlighter') {
    ctx.globalCompositeOperation = 'multiply';
    ctx.lineCap = 'butt';
    ctx.globalAlpha = Math.min(stroke.opacity ?? 0.36, 0.36);
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width * 2.8;
    trace(ctx, pts);
    ctx.stroke();
  } else if (stroke.penType === 'pencil') {
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width * 0.92;
    ctx.globalAlpha = (stroke.opacity ?? 1) * 0.62;
    trace(ctx, pts);
    ctx.stroke();

    ctx.translate(0.55, 0.35);
    ctx.setLineDash([1.2, 1.8]);
    ctx.globalAlpha = (stroke.opacity ?? 1) * 0.32;
    trace(ctx, pts);
    ctx.stroke();
  } else if (stroke.penType === 'rainbow') {
    ctx.globalAlpha = stroke.opacity ?? 1;
    ctx.lineWidth = stroke.width;
    for (let i = 0; i < pts.length - 1; i++) {
      ctx.strokeStyle = `hsl(${(i * 6) % 360}, 86%, 52%)`;
      ctx.beginPath();
      ctx.moveTo(pts[i].x, pts[i].y);
      ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
      ctx.stroke();
    }
  } else if (stroke.penType === 'fountain') {
    ctx.globalAlpha = stroke.opacity ?? 1;
    ctx.strokeStyle = stroke.color;
    for (let i = 0; i < pts.length - 1; i++) {
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const dt = Math.max(1, (p2.t || 0) - (p1.t || 0));
      const speed = dist / dt;
      const pressureFactor =
        p1.p && p1.p > 0 ? 0.55 + p1.p * 0.9 : Math.max(0.45, 1.25 - speed * 0.35);
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      const nibFactor = 0.65 + 0.55 * Math.abs(Math.sin(angle - Math.PI / 4));
      ctx.lineWidth = Math.max(0.8, stroke.width * pressureFactor * nibFactor);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
  } else {
    ctx.globalAlpha = stroke.opacity ?? 1;
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width;
    trace(ctx, pts);
    ctx.stroke();
  }

  ctx.restore();
}

function pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 < 1e-6) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function chaikinPass(pts: StrokePoint[]): StrokePoint[] {
  if (pts.length < 3) return pts;
  const out: StrokePoint[] = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    out.push({
      x: 0.75 * a.x + 0.25 * b.x,
      y: 0.75 * a.y + 0.25 * b.y,
      p: ((a.p ?? 0.5) * 0.75 + (b.p ?? 0.5) * 0.25),
      t: a.t,
    });
    out.push({
      x: 0.25 * a.x + 0.75 * b.x,
      y: 0.25 * a.y + 0.75 * b.y,
      p: ((a.p ?? 0.5) * 0.25 + (b.p ?? 0.5) * 0.75),
      t: b.t,
    });
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export function smoothAndAutoDetectStroke(stroke: Stroke, enabled: boolean): Stroke {
  const pts = stroke.points;
  if (!enabled || stroke.straightSegments || stroke.isGeometric || pts.length < 3) {
    return stroke;
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let pathLen = 0;
  for (let i = 0; i < pts.length; i++) {
    minX = Math.min(minX, pts[i].x);
    maxX = Math.max(maxX, pts[i].x);
    minY = Math.min(minY, pts[i].y);
    maxY = Math.max(maxY, pts[i].y);
    if (i > 0) pathLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  const bw = maxX - minX;
  const bh = maxY - minY;
  const avgDim = (bw + bh) / 2;
  const first = pts[0];
  const last = pts[pts.length - 1];
  const startEndDist = Math.hypot(last.x - first.x, last.y - first.y);

  // Circle recognition
  if (
    pts.length >= 12 &&
    bw >= 20 &&
    bh >= 20 &&
    Math.min(bw, bh) / Math.max(bw, bh) >= 0.62 &&
    startEndDist <= Math.max(32, avgDim * 0.42)
  ) {
    let cx = 0;
    let cy = 0;
    for (const p of pts) {
      cx += p.x;
      cy += p.y;
    }
    cx /= pts.length;
    cy /= pts.length;
    const radii = pts.map((p) => Math.hypot(p.x - cx, p.y - cy));
    const meanR = radii.reduce((a, b) => a + b, 0) / radii.length;
    const variance = radii.reduce((a, r) => a + Math.pow(r - meanR, 2), 0) / radii.length;
    const stdR = Math.sqrt(variance);
    const sectors = new Set<number>();
    for (const p of pts) {
      const ang = Math.atan2(p.y - cy, p.x - cx);
      sectors.add(Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 12));
    }
    if (meanR > 8 && stdR / meanR <= 0.24 && sectors.size >= 9) {
      const circlePts: StrokePoint[] = [];
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        circlePts.push({
          x: cx + Math.cos(a) * meanR,
          y: cy + Math.sin(a) * meanR,
          p: 0.6,
          t: first.t,
        });
      }
      return { ...stroke, points: circlePts, isGeometric: true };
    }
  }

  // Straight line recognition
  if (startEndDist >= 14 && pathLen / startEndDist <= 1.2) {
    let maxDev = 0;
    for (const p of pts) {
      maxDev = Math.max(maxDev, pointToSegmentDist(p.x, p.y, first.x, first.y, last.x, last.y));
    }
    if (maxDev <= Math.max(8, startEndDist * 0.085)) {
      return { ...stroke, points: [first, last], straightSegments: true };
    }
  }

  // Chaikin 2-pass smoothing
  const smoothed = chaikinPass(chaikinPass(pts));
  return { ...stroke, points: smoothed };
}

export function buildMagneticDotPolyline(
  a: StrokePoint,
  b: StrokePoint,
  page: PageData
): StrokePoint[] {
  if (!page.magneticGrid || (page.template !== 'isometric' && page.template !== 'rectangular-dots')) {
    return [a, b];
  }
  const cfg = getPaperLatticeConfig(page);
  const dxLine = b.x - a.x;
  const dyLine = b.y - a.y;
  const lineLen2 = dxLine * dxLine + dyLine * dyLine;
  if (lineLen2 < 4) return [a, b];

  const minX = Math.min(a.x, b.x) - 3;
  const maxX = Math.max(a.x, b.x) + 3;
  const minY = Math.min(a.y, b.y) - 3;
  const maxY = Math.max(a.y, b.y) + 3;

  const hits: { t: number; pt: StrokePoint }[] = [];
  let r = 0;
  for (let y = cfg.margin; y <= cfg.endY + 0.5; y += cfg.rowStep) {
    if (y >= minY && y <= maxY) {
      const shift = cfg.kind === 'isometric' && r % 2 === 1 ? cfg.dx / 2 : 0;
      for (let x = cfg.margin + shift; x <= cfg.endX + 0.5; x += cfg.dx) {
        if (x < minX || x > maxX) continue;
        const t = ((x - a.x) * dxLine + (y - a.y) * dyLine) / lineLen2;
        if (t > 0.01 && t < 0.99) {
          const d = pointToSegmentDist(x, y, a.x, a.y, b.x, b.y);
          if (d <= 1.25) {
            hits.push({ t, pt: { x, y, p: a.p ?? 0.5, t: a.t } });
          }
        }
      }
    }
    r++;
  }
  hits.sort((u, v) => u.t - v.t);
  return [a, ...hits.map((h) => h.pt), b];
}

export function isPointNearStroke(px: number, py: number, stroke: Stroke, radius: number): boolean {
  const thresh = radius + stroke.width * 0.5;
  const pts = stroke.points;
  for (let i = 0; i < pts.length - 1; i++) {
    if (pointToSegmentDist(px, py, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) <= thresh) {
      return true;
    }
  }
  if (pts.length === 1) {
    return Math.hypot(px - pts[0].x, py - pts[0].y) <= thresh;
  }
  return false;
}

export function eraseStrokesAtPoint(
  strokes: Stroke[],
  px: number,
  py: number,
  radius: number,
  mode: 'eraser-stroke' | 'eraser-point',
  page: PageData
): { nextStrokes: Stroke[]; changed: boolean } {
  let changed = false;
  const isDotSheet =
    Boolean(page.magneticGrid) &&
    (page.template === 'isometric' || page.template === 'rectangular-dots');

  const out: Stroke[] = [];
  for (const s of strokes) {
    const pts = s.points;
    if (pts.length < 2) {
      if (isPointNearStroke(px, py, s, radius)) {
        changed = true;
        continue;
      }
      out.push(s);
      continue;
    }

    if (isDotSheet) {
      // Both erasers delete individual dot-to-dot segments only
      const thresh = radius + s.width * 0.65;
      const runs: StrokePoint[][] = [];
      let current: StrokePoint[] = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const d = pointToSegmentDist(px, py, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
        if (d <= thresh) {
          changed = true;
          if (current.length >= 2) runs.push(current);
          current = [];
        } else {
          if (current.length === 0) current.push(pts[i]);
          current.push(pts[i + 1]);
        }
      }
      if (current.length >= 2) runs.push(current);
      if (runs.length === 0 && !changed) {
        out.push(s);
      } else {
        runs.forEach((run, idx) => {
          out.push({
            ...s,
            id: idx === 0 ? s.id : `${s.id}-sp-${Date.now().toString(36)}-${idx}`,
            points: run,
          });
        });
      }
      continue;
    }

    if (mode === 'eraser-stroke') {
      if (isPointNearStroke(px, py, s, radius)) {
        changed = true;
        continue;
      }
      out.push(s);
      continue;
    }

    // eraser-point: resample segments ~4px and split surviving runs
    if (!isPointNearStroke(px, py, s, radius)) {
      out.push(s);
      continue;
    }
    const thresh = radius + s.width * 0.45;
    const dense: StrokePoint[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      const subSteps = Math.max(1, Math.min(80, Math.ceil(d / 4)));
      for (let k = 0; k < subSteps; k++) {
        const t = k / subSteps;
        dense.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, p: a.p, t: a.t });
      }
    }
    dense.push(pts[pts.length - 1]);

    const survivingRuns: StrokePoint[][] = [];
    let cur: StrokePoint[] = [];
    for (const pt of dense) {
      if (Math.hypot(pt.x - px, pt.y - py) <= thresh) {
        changed = true;
        if (cur.length >= 2) survivingRuns.push(cur);
        cur = [];
      } else {
        cur.push(pt);
      }
    }
    if (cur.length >= 2) survivingRuns.push(cur);
    survivingRuns.forEach((run, idx) => {
      out.push({
        ...s,
        id: idx === 0 ? s.id : `${s.id}-pt-${Date.now().toString(36)}-${idx}`,
        points: run,
      });
    });
  }

  return { nextStrokes: out, changed };
}

export function getPenBarrierPadding(penType: Exclude<PenType, 'laser'> | PenType, width: number): number {
  if (penType === 'highlighter') return Math.max(2.5, width * 1.45);
  if (penType === 'fountain') return Math.max(1.8, width * 0.72);
  return Math.max(1.5, width * 0.58);
}

function worldToLocal(px: number, py: number, ox: number, oy: number, deg: number) {
  const rad = (-deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const dx = px - ox;
  const dy = py - oy;
  return { lx: dx * c - dy * s, ly: dx * s + dy * c };
}

function localToWorld(lx: number, ly: number, ox: number, oy: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return { x: ox + lx * c - ly * s, y: oy + lx * s + ly * c };
}

export function testPointAgainstLockedTools(
  px: number,
  py: number,
  tools: GeometryToolState,
  pad: number
): { inside: boolean; exteriorX: number; exteriorY: number } {
  let x = px;
  let y = py;
  let hit = false;

  // 1. Locked Ruler (lenPx x 54)
  if (tools.ruler.visible && tools.ruler.locked) {
    const lenPx = tools.ruler.lengthCm * 37.7952755906;
    const h = 54;
    const { lx, ly } = worldToLocal(x, y, tools.ruler.x, tools.ruler.y, tools.ruler.angle);
    if (lx > -pad && lx < lenPx + pad && ly > -pad && ly < h + pad) {
      hit = true;
      const dTop = ly - -pad;
      const dBot = h + pad - ly;
      const dLeft = lx - -pad;
      const dRight = lenPx + pad - lx;
      const minD = Math.min(dTop, dBot, dLeft, dRight);
      let nlx = lx;
      let nly = ly;
      if (minD === dTop) nly = -pad;
      else if (minD === dBot) nly = h + pad;
      else if (minD === dLeft) nlx = -pad;
      else nlx = lenPx + pad;
      const w = localToWorld(nlx, nly, tools.ruler.x, tools.ruler.y, tools.ruler.angle);
      x = w.x;
      y = w.y;
    }
  }

  // 2. Locked Protractor (upper semicircle y <= 0, radius R)
  if (tools.protractor.visible && tools.protractor.locked) {
    const { lx, ly } = worldToLocal(x, y, tools.protractor.x, tools.protractor.y, tools.protractor.angle);
    const R = tools.protractor.radius;
    const r = Math.hypot(lx, ly);
    if (ly <= pad && r <= R + pad) {
      hit = true;
      const dBase = pad - ly;
      const dArc = R + pad - r;
      if (dBase < dArc && ly > -24) {
        const w = localToWorld(lx, pad, tools.protractor.x, tools.protractor.y, tools.protractor.angle);
        x = w.x;
        y = w.y;
      } else {
        const scale = (R + pad) / Math.max(1, r);
        const w = localToWorld(lx * scale, ly * scale, tools.protractor.x, tools.protractor.y, tools.protractor.angle);
        x = w.x;
        y = w.y;
      }
    }
  }

  // 3. Locked 45-45-90 Set Square (origin at bottom-left right angle: (0,0), (S,0), (0,-S))
  if (tools.setSquare.visible && tools.setSquare.locked) {
    const S = tools.setSquare.size;
    const { lx, ly } = worldToLocal(x, y, tools.setSquare.x, tools.setSquare.y, tools.setSquare.angle);
    // Triangle vertices: (0,0), (S,0), (0,-S). Inside satisfies lx >= -pad, ly <= pad, lx - ly <= S + pad*sqrt(2)
    const hypDist = (lx - ly - S) / Math.SQRT2;
    if (lx >= -pad && ly <= pad && hypDist <= pad) {
      hit = true;
      const dLeft = lx + pad;
      const dBot = pad - ly;
      const dHyp = pad - hypDist;
      const m = Math.min(dLeft, dBot, dHyp);
      let nlx = lx;
      let nly = ly;
      if (m === dLeft) nlx = -pad;
      else if (m === dBot) nly = pad;
      else {
        nlx += (dHyp / Math.SQRT2);
        nly -= (dHyp / Math.SQRT2);
      }
      const w = localToWorld(nlx, nly, tools.setSquare.x, tools.setSquare.y, tools.setSquare.angle);
      x = w.x;
      y = w.y;
    }
  }

  // 4. Locked 30-60-90 Set Square
  if (tools.setSquare3060.visible && tools.setSquare3060.locked) {
    const S = tools.setSquare3060.size;
    const H = S * Math.sqrt(3);
    const { lx: rawLx, ly } = worldToLocal(x, y, tools.setSquare3060.x, tools.setSquare3060.y, tools.setSquare3060.angle);
    const lx = tools.setSquare3060.flipped ? -rawLx : rawLx;
    // Triangle (0,0), (S,0), (0,-H) => hyp eq: H*lx - S*ly <= S*H
    const hypNorm = Math.hypot(H, S);
    const hypSigned = (H * lx - S * ly - S * H) / hypNorm;
    if (lx >= -pad && ly <= pad && hypSigned <= pad) {
      hit = true;
      const dLeft = lx + pad;
      const dBot = pad - ly;
      const dHyp = pad - hypSigned;
      const m = Math.min(dLeft, dBot, dHyp);
      let nlx = lx;
      let nly = ly;
      if (m === dLeft) nlx = -pad;
      else if (m === dBot) nly = pad;
      else {
        nlx += (dHyp * H) / hypNorm;
        nly -= (dHyp * S) / hypNorm;
      }
      const finalLx = tools.setSquare3060.flipped ? -nlx : nlx;
      const w = localToWorld(finalLx, nly, tools.setSquare3060.x, tools.setSquare3060.y, tools.setSquare3060.angle);
      x = w.x;
      y = w.y;
    }
  }

  // 5. Locked Compass pivot hub (hubR = 11)
  if (tools.compass.visible && tools.compass.locked) {
    const hubR = 11 + pad;
    const dx = x - tools.compass.pivotX;
    const dy = y - tools.compass.pivotY;
    const d = Math.hypot(dx, dy);
    if (d < hubR) {
      hit = true;
      const s = hubR / Math.max(0.5, d);
      x = tools.compass.pivotX + dx * s;
      y = tools.compass.pivotY + dy * s;
    }
  }

  return { inside: hit, exteriorX: x, exteriorY: y };
}

export function splitStrokePointsAroundLockedTools(
  points: StrokePoint[],
  tools: GeometryToolState,
  pad: number
): StrokePoint[][] {
  if (points.length === 0) return [];
  const runs: StrokePoint[][] = [];
  let current: StrokePoint[] = [];

  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    const t = testPointAgainstLockedTools(pt.x, pt.y, tools, pad);
    if (!t.inside) {
      current.push(pt);
    } else {
      if (current.length > 0) {
        // Refine exit edge with 6 binary steps
        const prev = current[current.length - 1];
        let lo = 0;
        let hi = 1;
        for (let k = 0; k < 6; k++) {
          const mid = (lo + hi) / 2;
          const mx = prev.x + (pt.x - prev.x) * mid;
          const my = prev.y + (pt.y - prev.y) * mid;
          if (testPointAgainstLockedTools(mx, my, tools, pad).inside) hi = mid;
          else lo = mid;
        }
        current.push({
          x: prev.x + (pt.x - prev.x) * lo,
          y: prev.y + (pt.y - prev.y) * lo,
          p: pt.p,
          t: pt.t,
        });
        if (current.length >= 2) runs.push(current);
        current = [];
      }
    }
  }
  if (current.length >= 2) runs.push(current);
  return runs;
}

export function snapPointToGeometryTools(
  px: number,
  py: number,
  tools: GeometryToolState,
  startPoint: StrokePoint | null,
  pad: number
): { x: number; y: number; snapped: boolean; readout?: string } {
  if (!tools.snapToTools) return { x: px, y: py, snapped: false };
  const SNAP_DIST = 18;
  let bestD = SNAP_DIST;
  let bestX = px;
  let bestY = py;
  let readout: string | undefined;

  const trySegment = (ax: number, ay: number, bx: number, by: number, labelFn: (t: number, len: number) => string) => {
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy;
    if (l2 < 4) return;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
    const cx = ax + t * dx;
    const cy = ay + t * dy;
    const d = Math.hypot(px - cx, py - cy);
    if (d < bestD) {
      bestD = d;
      bestX = cx;
      bestY = cy;
      const distPx = startPoint ? Math.hypot(cx - startPoint.x, cy - startPoint.y) : Math.hypot(cx - ax, cy - ay);
      readout = labelFn(t, distPx);
    }
  };

  if (tools.ruler.visible) {
    const lenPx = tools.ruler.lengthCm * 37.7952755906;
    const topA = localToWorld(0, -pad, tools.ruler.x, tools.ruler.y, tools.ruler.angle);
    const topB = localToWorld(lenPx, -pad, tools.ruler.x, tools.ruler.y, tools.ruler.angle);
    const botA = localToWorld(0, 54 + pad, tools.ruler.x, tools.ruler.y, tools.ruler.angle);
    const botB = localToWorld(lenPx, 54 + pad, tools.ruler.x, tools.ruler.y, tools.ruler.angle);
    trySegment(topA.x, topA.y, topB.x, topB.y, (_t, len) => `${(len / 37.7952755906).toFixed(1)} cm`);
    trySegment(botA.x, botA.y, botB.x, botB.y, (_t, len) => `${(len / 37.7952755906).toFixed(1)} cm`);
  }

  if (tools.setSquare.visible) {
    const S = tools.setSquare.size;
    const o = localToWorld(-pad, pad, tools.setSquare.x, tools.setSquare.y, tools.setSquare.angle);
    const r = localToWorld(S + pad * Math.SQRT2, pad, tools.setSquare.x, tools.setSquare.y, tools.setSquare.angle);
    const t = localToWorld(-pad, -S - pad * Math.SQRT2, tools.setSquare.x, tools.setSquare.y, tools.setSquare.angle);
    trySegment(o.x, o.y, r.x, r.y, (_t, len) => `${(len / 37.7952755906).toFixed(1)} cm`);
    trySegment(o.x, o.y, t.x, t.y, (_t, len) => `${(len / 37.7952755906).toFixed(1)} cm`);
    trySegment(r.x, r.y, t.x, t.y, () => `45°`);
  }

  if (tools.setSquare3060.visible) {
    const S = tools.setSquare3060.size;
    const H = S * Math.sqrt(3);
    const sign = tools.setSquare3060.flipped ? -1 : 1;
    const o = localToWorld(sign * -pad, pad, tools.setSquare3060.x, tools.setSquare3060.y, tools.setSquare3060.angle);
    const r = localToWorld(sign * (S + pad), pad, tools.setSquare3060.x, tools.setSquare3060.y, tools.setSquare3060.angle);
    const t = localToWorld(sign * -pad, -H - pad, tools.setSquare3060.x, tools.setSquare3060.y, tools.setSquare3060.angle);
    trySegment(o.x, o.y, r.x, r.y, (_t, len) => `${(len / 37.7952755906).toFixed(1)} cm`);
    trySegment(o.x, o.y, t.x, t.y, (_t, len) => `${(len / 37.7952755906).toFixed(1)} cm`);
    trySegment(r.x, r.y, t.x, t.y, () => `30°/60°`);
  }

  if (tools.protractor.visible) {
    const { lx, ly } = worldToLocal(px, py, tools.protractor.x, tools.protractor.y, tools.protractor.angle);
    const R = tools.protractor.radius + pad;
    const r = Math.hypot(lx, ly);
    if (ly <= 14 && Math.abs(r - R) < bestD) {
      const ang = Math.atan2(-ly, lx);
      const deg = Math.max(0, Math.min(180, (ang * 180) / Math.PI));
      const snapDeg = Math.round(deg);
      const sRad = (snapDeg * Math.PI) / 180;
      const w = localToWorld(Math.cos(sRad) * R, -Math.sin(sRad) * R, tools.protractor.x, tools.protractor.y, tools.protractor.angle);
      bestD = Math.abs(r - R);
      bestX = w.x;
      bestY = w.y;
      readout = `${snapDeg}°`;
    }
    const baseA = localToWorld(-R, pad, tools.protractor.x, tools.protractor.y, tools.protractor.angle);
    const baseB = localToWorld(R, pad, tools.protractor.x, tools.protractor.y, tools.protractor.angle);
    trySegment(baseA.x, baseA.y, baseB.x, baseB.y, () => `0°/180°`);
  }

  return { x: bestX, y: bestY, snapped: bestD < SNAP_DIST, readout };
}
