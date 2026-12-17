import type { CurvePathElement, Stroke, StrokePoint } from '../types/board';
import { evaluateMathExpr } from './mathParser';

export interface PolyPt {
  x: number;
  y: number;
}

export function extractImplicitContours(
  expr: string,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  gridN = 64
): PolyPt[][] {
  const N = gridN;
  const vals: number[][] = [];
  for (let iy = 0; iy <= N; iy++) {
    const row: number[] = [];
    const y = yMin + (iy / N) * (yMax - yMin);
    for (let ix = 0; ix <= N; ix++) {
      const x = xMin + (ix / N) * (xMax - xMin);
      const v = evaluateMathExpr(expr, { x, y });
      row.push(Number.isFinite(v) && Math.abs(v) < 1e5 ? v : NaN);
    }
    vals.push(row);
  }

  const segments: [PolyPt, PolyPt][] = [];
  const interp = (a: PolyPt, b: PolyPt, va: number, vb: number): PolyPt => {
    const denom = vb - va;
    const t = Math.abs(denom) < 1e-12 ? 0.5 : Math.max(0, Math.min(1, -va / denom));
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  };

  for (let iy = 0; iy < N; iy++) {
    const y0 = yMin + (iy / N) * (yMax - yMin);
    const y1 = yMin + ((iy + 1) / N) * (yMax - yMin);
    for (let ix = 0; ix < N; ix++) {
      const x0 = xMin + (ix / N) * (xMax - xMin);
      const x1 = xMin + ((ix + 1) / N) * (xMax - xMin);
      const v0 = vals[iy][ix];
      const v1 = vals[iy][ix + 1];
      const v2 = vals[iy + 1][ix + 1];
      const v3 = vals[iy + 1][ix];
      if (![v0, v1, v2, v3].every(Number.isFinite)) continue;

      const idx =
        (v0 > 0 ? 1 : 0) |
        (v1 > 0 ? 2 : 0) |
        (v2 > 0 ? 4 : 0) |
        (v3 > 0 ? 8 : 0);
      if (idx === 0 || idx === 15) continue;

      const c0 = { x: x0, y: y0 };
      const c1 = { x: x1, y: y0 };
      const c2 = { x: x1, y: y1 };
      const c3 = { x: x0, y: y1 };

      const eTop = () => interp(c0, c1, v0, v1);
      const eRight = () => interp(c1, c2, v1, v2);
      const eBot = () => interp(c3, c2, v3, v2);
      const eLeft = () => interp(c0, c3, v0, v3);

      const addPair = (p: PolyPt, q: PolyPt) => segments.push([p, q]);

      switch (idx) {
        case 1:
        case 14:
          addPair(eLeft(), eTop());
          break;
        case 2:
        case 13:
          addPair(eTop(), eRight());
          break;
        case 3:
        case 12:
          addPair(eLeft(), eRight());
          break;
        case 4:
        case 11:
          addPair(eRight(), eBot());
          break;
        case 5: {
          const avg = (v0 + v1 + v2 + v3) / 4;
          if (avg > 0) {
            addPair(eLeft(), eTop());
            addPair(eRight(), eBot());
          } else {
            addPair(eLeft(), eBot());
            addPair(eTop(), eRight());
          }
          break;
        }
        case 6:
        case 9:
          addPair(eTop(), eBot());
          break;
        case 7:
        case 8:
          addPair(eLeft(), eBot());
          break;
        case 10: {
          const avg = (v0 + v1 + v2 + v3) / 4;
          if (avg > 0) {
            addPair(eTop(), eRight());
            addPair(eLeft(), eBot());
          } else {
            addPair(eLeft(), eTop());
            addPair(eRight(), eBot());
          }
          break;
        }
      }
    }
  }

  // Chain segments into polylines
  const used = new Uint8Array(segments.length);
  const eps = Math.max((xMax - xMin) / N, (yMax - yMin) / N) * 0.15;
  const eq = (a: PolyPt, b: PolyPt) => Math.hypot(a.x - b.x, a.y - b.y) <= eps;
  const polylines: PolyPt[][] = [];

  for (let i = 0; i < segments.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const chain: PolyPt[] = [segments[i][0], segments[i][1]];
    let grew = true;
    while (grew) {
      grew = false;
      for (let j = 0; j < segments.length; j++) {
        if (used[j]) continue;
        const [a, b] = segments[j];
        const tail = chain[chain.length - 1];
        const head = chain[0];
        if (eq(tail, a)) {
          chain.push(b);
          used[j] = 1;
          grew = true;
        } else if (eq(tail, b)) {
          chain.push(a);
          used[j] = 1;
          grew = true;
        } else if (eq(head, b)) {
          chain.unshift(a);
          used[j] = 1;
          grew = true;
        } else if (eq(head, a)) {
          chain.unshift(b);
          used[j] = 1;
          grew = true;
        }
      }
    }
    polylines.push(chain);
  }
  return polylines;
}

export function sampleCurvePathLocalPoints(pathEl: CurvePathElement, steps = 160): PolyPt[] {
  const W = pathEl.width || 220;
  const H = pathEl.height || 140;

  if (pathEl.pathMode === 'points' && pathEl.points.length >= 2) {
    const raw = pathEl.points.map((p) => ({ x: p.x * W, y: p.y * H }));
    if (pathEl.closed && raw.length >= 3) {
      raw.push({ ...raw[0] });
    }
    return raw;
  }

  const tMin = Number.isFinite(pathEl.tMin) ? pathEl.tMin : 0;
  const tMax = Number.isFinite(pathEl.tMax) ? pathEl.tMax : 1;
  const raw: { x: number; y: number; z: number }[] = [];

  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const t = tMin + u * (tMax - tMin);
    const x = evaluateMathExpr(pathEl.xExpr || 't', { t, u });
    const y = evaluateMathExpr(pathEl.yExpr || '0.5', { t, u });
    const z = pathEl.dimension === '3d' ? evaluateMathExpr(pathEl.zExpr || '0', { t, u }) : 0;
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
      raw.push({ x, y, z });
    }
  }
  if (raw.length < 2) {
    return [
      { x: 10, y: H / 2 },
      { x: W - 10, y: H / 2 },
    ];
  }

  if (pathEl.dimension === '3d') {
    const az = ((pathEl.azimuth ?? 35) * Math.PI) / 180;
    const el = ((pathEl.elevation ?? 24) * Math.PI) / 180;
    const cosAz = Math.cos(az);
    const sinAz = Math.sin(az);
    const cosEl = Math.cos(el);
    const sinEl = Math.sin(el);
    const proj = raw.map((p) => {
      const rx = p.x * cosAz - p.y * sinAz;
      const ry = p.x * sinAz + p.y * cosAz;
      return {
        px: rx,
        py: -(p.z * cosEl - ry * sinEl),
      };
    });
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of proj) {
      minX = Math.min(minX, p.px);
      maxX = Math.max(maxX, p.px);
      minY = Math.min(minY, p.py);
      maxY = Math.max(maxY, p.py);
    }
    const spanX = Math.max(1e-4, maxX - minX);
    const spanY = Math.max(1e-4, maxY - minY);
    const pad = 16;
    return proj.map((p) => ({
      x: pad + ((p.px - minX) / spanX) * (W - pad * 2),
      y: pad + ((p.py - minY) / spanY) * (H - pad * 2),
    }));
  }

  // 2D formula: treat 0..1 normalized space if bounded, else auto-fit
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of raw) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  const alreadyNorm = minX >= -0.05 && maxX <= 1.05 && minY >= -0.05 && maxY <= 1.05;
  if (alreadyNorm) {
    return raw.map((p) => ({ x: p.x * W, y: p.y * H }));
  }
  const spanX = Math.max(1e-4, maxX - minX);
  const spanY = Math.max(1e-4, maxY - minY);
  const pad = 12;
  return raw.map((p) => ({
    x: pad + ((p.x - minX) / spanX) * (W - pad * 2),
    y: H - pad - ((p.y - minY) / spanY) * (H - pad * 2),
  }));
}

export function sampleCurvePathWorldPoints(pathEl: CurvePathElement, steps = 160): PolyPt[] {
  const local = sampleCurvePathLocalPoints(pathEl, steps);
  const cx = pathEl.x + pathEl.width / 2;
  const cy = pathEl.y + pathEl.height / 2;
  const rad = ((pathEl.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return local.map((pt) => {
    const lx = pt.x - pathEl.width / 2;
    const ly = pt.y - pathEl.height / 2;
    return {
      x: cx + lx * cos - ly * sin,
      y: cy + lx * sin + ly * cos,
    };
  });
}

export function evaluatePathAtProgress(
  pathEl: CurvePathElement,
  t01: number
): { x: number; y: number; angleDeg: number } {
  const pts = sampleCurvePathWorldPoints(pathEl, 160);
  if (pts.length === 0) return { x: pathEl.x, y: pathEl.y, angleDeg: 0 };
  if (pts.length === 1) return { x: pts[0].x, y: pts[0].y, angleDeg: 0 };

  const cum: number[] = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    cum.push(total);
  }
  if (total < 1e-4) return { x: pts[0].x, y: pts[0].y, angleDeg: 0 };

  const target = Math.max(0, Math.min(1, t01)) * total;
  let idx = 0;
  while (idx < cum.length - 2 && cum[idx + 1] < target) idx++;
  const segLen = Math.max(1e-4, cum[idx + 1] - cum[idx]);
  const f = (target - cum[idx]) / segLen;
  const a = pts[idx];
  const b = pts[idx + 1];
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    angleDeg: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
  };
}

function rdpSimplify(pts: StrokePoint[], eps: number): StrokePoint[] {
  if (pts.length <= 2) return pts;
  const first = pts[0];
  const last = pts[pts.length - 1];
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const len = Math.hypot(dx, dy) || 1;
  let maxD = 0;
  let maxIdx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs(dy * pts[i].x - dx * pts[i].y + last.x * first.y - last.y * first.x) / len;
    if (d > maxD) {
      maxD = d;
      maxIdx = i;
    }
  }
  if (maxD > eps) {
    const left = rdpSimplify(pts.slice(0, maxIdx + 1), eps);
    const right = rdpSimplify(pts.slice(maxIdx), eps);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

export function strokeToCurvePathPoints(
  stroke: Stroke,
  minX: number,
  minY: number,
  w: number,
  h: number
): { x: number; y: number }[] {
  const simplified = rdpSimplify(stroke.points, 6);
  const safeW = Math.max(20, w);
  const safeH = Math.max(20, h);
  return simplified.map((p) => ({
    x: Math.max(0, Math.min(1, (p.x - minX) / safeW)),
    y: Math.max(0, Math.min(1, (p.y - minY) / safeH)),
  }));
}

export function drawCurvePathToCanvas(ctx: CanvasRenderingContext2D, el: CurvePathElement) {
  const pts = sampleCurvePathLocalPoints(el, 160);
  if (pts.length < 2) return;
  ctx.save();
  ctx.globalAlpha = el.opacity ?? 1;
  ctx.translate(el.x + el.width / 2, el.y + el.height / 2);
  ctx.rotate(((el.rotation || 0) * Math.PI) / 180);
  ctx.translate(-el.width / 2, -el.height / 2);

  ctx.strokeStyle = el.strokeColor || '#1D4ED8';
  ctx.lineWidth = el.strokeWidth || 2.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (el.dashed) ctx.setLineDash([7, 5]);

  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  if (el.closed) ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);

  if (el.showArrowheads && pts.length >= 2) {
    const a = pts[pts.length - 2];
    const b = pts[pts.length - 1];
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    ctx.fillStyle = el.strokeColor || '#1D4ED8';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - 10 * Math.cos(ang - 0.45), b.y - 10 * Math.sin(ang - 0.45));
    ctx.lineTo(b.x - 10 * Math.cos(ang + 0.45), b.y - 10 * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
