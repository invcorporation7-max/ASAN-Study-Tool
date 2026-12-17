import React, { useEffect, useRef } from 'react';
import type { GraphElement } from '../types/board';
import { buildNiceTicks, computeLinearRegression, evaluateMathExpr } from '../utils/mathParser';
import { extractImplicitContours } from '../utils/curvePathEngine';
import { drawGraph3DToCanvas } from '../utils/graph3DEngine';

export function drawGraph2DToCanvas(ctx: CanvasRenderingContext2D, el: GraphElement) {
  const W = el.width;
  const H = el.height;
  const padL = 42;
  const padR = 16;
  const padT = 28;
  const padB = 34;
  const pw = Math.max(40, W - padL - padR);
  const ph = Math.max(40, H - padT - padB);

  const xMin = el.xMin ?? -6;
  const xMax = el.xMax ?? 6;
  const yMin = el.yMin ?? -6;
  const yMax = el.yMax ?? 6;

  const toX = (x: number) => padL + ((x - xMin) / Math.max(1e-5, xMax - xMin)) * pw;
  const toY = (y: number) => padT + ph - ((y - yMin) / Math.max(1e-5, yMax - yMin)) * ph;

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, W - 1, H - 1);

  if (el.title) {
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 11px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(el.title, W / 2, 17);
  }

  const xTicks = buildNiceTicks(xMin, xMax, 6);
  const yTicks = buildNiceTicks(yMin, yMax, 6);

  if (el.showGrid) {
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 0.8;
    for (const xt of xTicks) {
      const sx = toX(xt);
      ctx.beginPath();
      ctx.moveTo(sx, padT);
      ctx.lineTo(sx, padT + ph);
      ctx.stroke();
    }
    for (const yt of yTicks) {
      const sy = toY(yt);
      ctx.beginPath();
      ctx.moveTo(padL, sy);
      ctx.lineTo(padL + pw, sy);
      ctx.stroke();
    }
  }

  // Axes
  if (el.showZeroAxes !== false) {
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.4;
    if (xMin <= 0 && xMax >= 0) {
      const zx = toX(0);
      ctx.beginPath();
      ctx.moveTo(zx, padT);
      ctx.lineTo(zx, padT + ph);
      ctx.stroke();
    }
    if (yMin <= 0 && yMax >= 0) {
      const zy = toY(0);
      ctx.beginPath();
      ctx.moveTo(padL, zy);
      ctx.lineTo(padL + pw, zy);
      ctx.stroke();
    }
  }

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.strokeRect(padL, padT, pw, ph);

  if (el.showAxisNumbers) {
    ctx.fillStyle = '#64748B';
    ctx.font = '500 9px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    for (const xt of xTicks) {
      ctx.fillText(String(xt), toX(xt), padT + ph + 12);
    }
    ctx.textAlign = 'right';
    for (const yt of yTicks) {
      ctx.fillText(String(yt), padL - 5, toY(yt) + 3);
    }
  }

  ctx.fillStyle = '#334155';
  ctx.font = '600 9.5px "DM Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(el.xLabel || 'x', padL + pw / 2, H - 6);
  ctx.save();
  ctx.translate(12, padT + ph / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(el.yLabel || 'y', 0, 0);
  ctx.restore();

  // Clip plot region
  ctx.save();
  ctx.beginPath();
  ctx.rect(padL, padT, pw, ph);
  ctx.clip();

  // Bar mode
  if (el.graphType === 'bar' && el.points.length > 0) {
    const bw = Math.max(10, (pw / Math.max(1, el.points.length)) * 0.55);
    const yBase = toY(Math.max(yMin, 0));
    el.points.forEach((pt, idx) => {
      const cx = toX(pt.x);
      const cy = toY(pt.y);
      ctx.fillStyle = el.pointColor || '#1D4ED8';
      ctx.fillRect(cx - bw / 2, Math.min(yBase, cy), bw, Math.abs(yBase - cy));
      if (pt.label) {
        ctx.fillStyle = '#0F172A';
        ctx.font = '600 9px "DM Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pt.label, cx, cy - 4);
      } else {
        void idx;
      }
    });
  }

  // Equations (Explicit & Implicit Marching Squares)
  for (const eq of el.equations) {
    if (!eq.visible || !eq.expr.trim()) continue;
    ctx.strokeStyle = eq.color || '#1D4ED8';
    ctx.lineWidth = 2;
    if (eq.kind === 'implicit' || el.graphType === 'implicit') {
      const chains = extractImplicitContours(eq.expr, xMin, xMax, yMin, yMax, 64);
      for (const chain of chains) {
        if (chain.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(toX(chain[0].x), toY(chain[0].y));
        for (let i = 1; i < chain.length; i++) {
          ctx.lineTo(toX(chain[i].x), toY(chain[i].y));
        }
        ctx.stroke();
      }
    } else {
      const samples = 220;
      ctx.beginPath();
      let started = false;
      let prevSy = 0;
      for (let i = 0; i <= samples; i++) {
        const x = xMin + (i / samples) * (xMax - xMin);
        const y = evaluateMathExpr(eq.expr, { x });
        if (!Number.isFinite(y) || Math.abs(y) > 1e5) {
          started = false;
          continue;
        }
        const sx = toX(x);
        const sy = toY(y);
        if (!started || Math.abs(sy - prevSy) > ph * 0.9) {
          ctx.moveTo(sx, sy);
          started = true;
        } else {
          ctx.lineTo(sx, sy);
        }
        prevSy = sy;
      }
      ctx.stroke();
    }
  }

  // Scatter / Line points
  if (el.graphType !== 'bar' && el.points.length > 0) {
    if (el.connectPoints === 'line' && el.points.length >= 2) {
      ctx.strokeStyle = el.pointColor || '#059669';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(toX(el.points[0].x), toY(el.points[0].y));
      for (let i = 1; i < el.points.length; i++) {
        ctx.lineTo(toX(el.points[i].x), toY(el.points[i].y));
      }
      ctx.stroke();
    }
    for (const pt of el.points) {
      ctx.fillStyle = el.pointColor || '#059669';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(toX(pt.x), toY(pt.y), 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Best-fit line
  if (el.showBestFitLine && el.points.length >= 2) {
    const reg = computeLinearRegression(el.points);
    if (reg) {
      const y1 = reg.slope * xMin + reg.intercept;
      const y2 = reg.slope * xMax + reg.intercept;
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(toX(xMin), toY(y1));
      ctx.lineTo(toX(xMax), toY(y2));
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#DC2626';
      ctx.font = '600 9.5px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`y=${reg.slope.toFixed(2)}x+${reg.intercept.toFixed(2)} (R²=${reg.r2.toFixed(3)})`, padL + 6, padT + 14);
    }
  }

  ctx.restore();
  ctx.restore();
}

export const GraphElementView: React.FC<{ element: GraphElement }> = ({ element }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.max(1, Math.round(element.width * dpr));
    c.height = Math.max(1, Math.round(element.height * dpr));
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (
      element.graphType === 'surface3d' ||
      element.graphType === 'parametric3d' ||
      element.graphType === 'scatter3d'
    ) {
      drawGraph3DToCanvas(ctx, element);
    } else {
      drawGraph2DToCanvas(ctx, element);
    }
  }, [element]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: '100%', display: 'block', borderRadius: 6 }}
    />
  );
};
