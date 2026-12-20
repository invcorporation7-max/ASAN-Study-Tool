import type { Graph3DColorMap, GraphElement, GraphType } from '../types/board';
import { evaluateMathExpr } from './mathParser';

export function isGraph3DType(graphType?: GraphType | string): boolean {
  return graphType === 'surface3d' || graphType === 'parametric3d' || graphType === 'scatter3d';
}

function mapColorValue(t01: number, colorMap: Graph3DColorMap = 'ocean', shade = 1): string {
  const t = Math.max(0, Math.min(1, t01));
  let r = 30;
  let g = 136;
  let b = 229;

  if (colorMap === 'ocean') {
    r = Math.round(14 + t * 90);
    g = Math.round(80 + t * 145);
    b = Math.round(165 + t * 85);
  } else if (colorMap === 'viridis') {
    r = Math.round(68 + t * 185);
    g = Math.round(1 + (t < 0.5 ? t * 240 : 120 + t * 110));
    b = Math.round(84 + (1 - Math.abs(t - 0.35) * 2) * 140);
  } else if (colorMap === 'thermal') {
    r = Math.round(50 + t * 205);
    g = Math.round(25 + Math.pow(t, 1.5) * 200);
    b = Math.round(110 * (1 - t));
  } else if (colorMap === 'sunset') {
    r = Math.round(90 + t * 165);
    g = Math.round(45 + t * 135);
    b = Math.round(160 - t * 95);
  } else {
    return 'rgba(255,255,255,0.72)';
  }

  r = Math.max(0, Math.min(255, Math.round(r * shade)));
  g = Math.max(0, Math.min(255, Math.round(g * shade)));
  b = Math.max(0, Math.min(255, Math.round(b * shade)));
  return `rgb(${r},${g},${b})`;
}

export function drawGraph3DToCanvas(ctx: CanvasRenderingContext2D, el: GraphElement) {
  const W = el.width;
  const H = el.height;
  const xMin = el.xMin ?? -5;
  const xMax = el.xMax ?? 5;
  const yMin = el.yMin ?? -5;
  const yMax = el.yMax ?? 5;
  const zMin = el.zMin ?? -1.5;
  const zMax = el.zMax ?? 1.5;

  const azRad = ((el.azimuth ?? 40) * Math.PI) / 180;
  const elDeg = Math.max(-85, Math.min(85, el.elevation ?? 28));
  const elRad = (elDeg * Math.PI) / 180;
  const cosAz = Math.cos(azRad);
  const sinAz = Math.sin(azRad);
  const cosEl = Math.cos(elRad);
  const sinEl = Math.sin(elRad);

  const scale = Math.min(W, H) * 0.29;
  const cx = W * 0.47;
  const cy = H * 0.56;

  const toNorm = (v: number, vmin: number, vmax: number) =>
    ((v - vmin) / Math.max(1e-5, vmax - vmin)) * 2 - 1;

  const projectNorm = (nx: number, ny: number, nz: number) => {
    const rx = nx * cosAz - ny * sinAz;
    const ry = nx * sinAz + ny * cosAz;
    const sx = cx + rx * scale;
    const sy = cy - (nz * cosEl - ry * sinEl) * scale;
    const depth = ry * cosEl + nz * sinEl;
    return { sx, sy, depth };
  };

  const projectWorld = (x: number, y: number, z: number) =>
    projectNorm(toNorm(x, xMin, xMax), toNorm(y, yMin, yMax), toNorm(z, zMin, zMax));

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, W - 1, H - 1);

  // Title
  if (el.title) {
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 11px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(el.title, W / 2, 16);
  }

  // Camera-facing back walls
  const backX = sinAz >= 0 ? -1 : 1;
  const backY = cosAz >= 0 ? 1 : -1;
  const floorZ = sinEl >= 0 ? -1 : 1;

  const drawQuad = (pts: { sx: number; sy: number }[], fill: string, stroke?: string) => {
    ctx.beginPath();
    ctx.moveTo(pts[0].sx, pts[0].sy);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 0.65;
      ctx.stroke();
    }
  };

  // Horizontal back plane (floor when viewing from above, ceiling when viewing from below) + 2 back walls
  const f0 = projectNorm(-1, -1, floorZ);
  const f1 = projectNorm(1, -1, floorZ);
  const f2 = projectNorm(1, 1, floorZ);
  const f3 = projectNorm(-1, 1, floorZ);
  drawQuad([f0, f1, f2, f3], floorZ < 0 ? '#F8FAFC' : '#EEF2FF', '#CBD5E1');

  const bx0 = projectNorm(backX, -1, -1);
  const bx1 = projectNorm(backX, 1, -1);
  const bx2 = projectNorm(backX, 1, 1);
  const bx3 = projectNorm(backX, -1, 1);
  drawQuad([bx0, bx1, bx2, bx3], '#F1F5F9', '#CBD5E1');

  const by0 = projectNorm(-1, backY, -1);
  const by1 = projectNorm(1, backY, -1);
  const by2 = projectNorm(1, backY, 1);
  const by3 = projectNorm(-1, backY, 1);
  drawQuad([by0, by1, by2, by3], '#F1F5F9', '#CBD5E1');

  // Grid lines on horizontal plane
  if (el.showGrid) {
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 0.7;
    for (let k = -0.5; k <= 0.51; k += 0.5) {
      const a = projectNorm(k, -1, floorZ);
      const b = projectNorm(k, 1, floorZ);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();

      const c = projectNorm(-1, k, floorZ);
      const d = projectNorm(1, k, floorZ);
      ctx.beginPath();
      ctx.moveTo(c.sx, c.sy);
      ctx.lineTo(d.sx, d.sy);
      ctx.stroke();
    }
  }

  // Axis labels
  ctx.fillStyle = '#475569';
  ctx.font = '600 9.5px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  const lx = projectNorm(0, -backY * 1.18, floorZ * 1.08);
  const ly = projectNorm(-backX * 1.18, 0, floorZ * 1.08);
  const lz = projectNorm(backX * 1.08, -backY * 1.08, 0.2);
  ctx.fillText(el.xLabel || 'X', lx.sx, lx.sy);
  ctx.fillText(el.yLabel || 'Y', ly.sx, ly.sy);
  ctx.fillText(el.zLabel || 'Z', lz.sx, lz.sy);

  // Content rendering
  const cmap = el.colorMap || 'ocean';

  if (el.graphType === 'surface3d') {
    const steps = Math.max(8, Math.min(26, Math.round(el.gridSteps ?? 16)));
    const grid: { x: number; y: number; z: number; sx: number; sy: number; depth: number }[][] = [];
    for (let iy = 0; iy <= steps; iy++) {
      const row: { x: number; y: number; z: number; sx: number; sy: number; depth: number }[] = [];
      const y = yMin + (iy / steps) * (yMax - yMin);
      for (let ix = 0; ix <= steps; ix++) {
        const x = xMin + (ix / steps) * (xMax - xMin);
        const zRaw = evaluateMathExpr(el.surfaceExpr || 'sin(sqrt(x^2 + y^2))', { x, y });
        const z = Number.isFinite(zRaw) ? Math.max(zMin, Math.min(zMax, zRaw)) : zMin;
        const p = projectWorld(x, y, z);
        row.push({ x, y, z, ...p });
      }
      grid.push(row);
    }

    const quads: {
      pts: { sx: number; sy: number }[];
      avgDepth: number;
      t: number;
      shade: number;
    }[] = [];

    for (let iy = 0; iy < steps; iy++) {
      for (let ix = 0; ix < steps; ix++) {
        const a = grid[iy][ix];
        const b = grid[iy][ix + 1];
        const c = grid[iy + 1][ix + 1];
        const d = grid[iy + 1][ix];
        const avgZ = (a.z + b.z + c.z + d.z) / 4;
        const t = (avgZ - zMin) / Math.max(1e-5, zMax - zMin);
        const slopeX = (b.z - a.z) / Math.max(1e-4, xMax - xMin);
        const slopeY = (d.z - a.z) / Math.max(1e-4, yMax - yMin);
        const shade = Math.max(0.76, Math.min(1.14, 0.96 + slopeX * 1.4 - slopeY * 1.1));
        quads.push({
          pts: [a, b, c, d],
          avgDepth: (a.depth + b.depth + c.depth + d.depth) / 4,
          t,
          shade,
        });
      }
    }

    // Painter's sort back-to-front
    quads.sort((q1, q2) => q2.avgDepth - q1.avgDepth);
    const wire = el.showWireframe !== false;
    for (const q of quads) {
      drawQuad(
        q.pts,
        mapColorValue(q.t, cmap, q.shade),
        wire || cmap === 'wireframe' ? 'rgba(15,23,42,0.28)' : undefined
      );
    }
  } else if (el.graphType === 'parametric3d') {
    const t0 = el.tMin ?? -6.28;
    const t1 = el.tMax ?? 6.28;
    const segs = 180;
    const pts: { z: number; sx: number; sy: number; fx: number; fy: number; depth: number }[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = t0 + (i / segs) * (t1 - t0);
      const x = evaluateMathExpr(el.parametricX || '2.5*cos(t)', { t });
      const y = evaluateMathExpr(el.parametricY || '2.5*sin(t)', { t });
      const z = evaluateMathExpr(el.parametricZ || '0.35*t', { t });
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
        const p = projectWorld(x, y, z);
        const f = projectWorld(x, y, zMin);
        pts.push({ z, ...p, fx: f.sx, fy: f.sy });
      }
    }
    // Floor shadow
    if (pts.length >= 2) {
      ctx.save();
      ctx.strokeStyle = 'rgba(100,116,139,0.45)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(pts[0].fx, pts[0].fy);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].fx, pts[i].fy);
      ctx.stroke();
      ctx.restore();

      const lines: { a: typeof pts[0]; b: typeof pts[0]; depth: number; t: number }[] = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const zAvg = (pts[i].z + pts[i + 1].z) / 2;
        lines.push({
          a: pts[i],
          b: pts[i + 1],
          depth: (pts[i].depth + pts[i + 1].depth) / 2,
          t: (zAvg - zMin) / Math.max(1e-5, zMax - zMin),
        });
      }
      lines.sort((u, v) => v.depth - u.depth);
      for (const s of lines) {
        ctx.strokeStyle = mapColorValue(s.t, cmap === 'wireframe' ? 'ocean' : cmap, 0.95);
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s.a.sx, s.a.sy);
        ctx.lineTo(s.b.sx, s.b.sy);
        ctx.stroke();
      }
    }
  } else if (el.graphType === 'scatter3d') {
    const projected = el.points.map((pt) => {
      const z = pt.z ?? 0;
      const p = projectWorld(pt.x, pt.y, z);
      const fl = projectWorld(pt.x, pt.y, zMin);
      return { pt, z, ...p, fx: fl.sx, fy: fl.sy };
    });
    if (el.connectPoints === 'line' && projected.length >= 2) {
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(projected[0].sx, projected[0].sy);
      for (let i = 1; i < projected.length; i++) ctx.lineTo(projected[i].sx, projected[i].sy);
      ctx.stroke();
    }
    projected.sort((a, b) => b.depth - a.depth);
    for (const item of projected) {
      if (el.showDropLines !== false) {
        ctx.strokeStyle = 'rgba(100,116,139,0.55)';
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(item.sx, item.sy);
        ctx.lineTo(item.fx, item.fy);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#94A3B8';
        ctx.beginPath();
        ctx.arc(item.fx, item.fy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      const t = (item.z - zMin) / Math.max(1e-5, zMax - zMin);
      ctx.fillStyle = el.pointColor || mapColorValue(t, cmap === 'wireframe' ? 'thermal' : cmap);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(item.sx, item.sy, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (item.pt.label) {
        ctx.fillStyle = '#0F172A';
        ctx.font = '600 10px "DM Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(item.pt.label, item.sx + 7, item.sy + 3);
      }
    }
  }

  // Right vertical colorbar (zMin..zMax)
  if (cmap !== 'wireframe') {
    const barX = W - 26;
    const barY = 36;
    const barH = Math.max(60, H - 72);
    for (let i = 0; i < barH; i++) {
      const t = 1 - i / barH;
      ctx.fillStyle = mapColorValue(t, cmap, 1);
      ctx.fillRect(barX, barY + i, 8, 1.5);
    }
    ctx.strokeStyle = '#CBD5E1';
    ctx.strokeRect(barX, barY, 8, barH);
    ctx.fillStyle = '#475569';
    ctx.font = '500 8.5px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(String(zMax), barX - 3, barY + 6);
    ctx.fillText(String(zMin), barX - 3, barY + barH);
  }

  ctx.restore();
}
