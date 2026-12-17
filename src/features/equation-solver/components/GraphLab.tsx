import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { astToString, evalAst, evalAstComplex, formatComplex, parseExpr } from '../engine/ast';
import { diff, simpsonIntegral } from '../engine/calculus';
import type { AstNode, GraphMode, SolveResult } from '../engine/types';
import { VisualizationFrame } from './VisualizationFrame';

const COMPLEX_PRESETS = [
  { label: 'Rational Zeros & Poles', expr: '(z^2 - 1) * (z - 2 - i)^2 / (z^2 + 2 + 2*i)' },
  { label: 'Cubic Roots (z^3 - 1)', expr: 'z^3 - 1' },
  { label: 'sin(z) Complex Sine', expr: 'sin(z)' },
  { label: 'Essential Singularity', expr: 'exp(1 / z)' },
  { label: 'Logarithmic Branch Cut', expr: 'ln(z)' },
  { label: 'Poles on Unit Circle', expr: '1 / (z^2 + 1)' },
];

const GEO_PRESETS = [
  { label: 'Ellipse (a=4, b=3)', expr: 'x^2/16 + y^2/9 = 1' },
  { label: 'Hyperbola', expr: 'x^2/4 - y^2/4 = 1' },
  { label: 'Circle ((x-1)^2+(y+2)^2=9)', expr: '(x - 1)^2 + (y + 2)^2 = 9' },
  { label: 'Parabola (y = 0.5x^2 - 2)', expr: 'y = 0.5*x^2 - 2' },
];

function niceStep(rawSpan: number): number {
  const rough = rawSpan / 8;
  const pow = 10 ** Math.floor(Math.log10(Math.max(1e-9, rough)));
  const norm = rough / pow;
  if (norm < 1.5) return 1 * pow;
  if (norm < 3.5) return 2 * pow;
  if (norm < 7.5) return 5 * pow;
  return 10 * pow;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = h * 6;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0, g = 0, b = 0;
  if (hp < 1) [r, g, b] = [c, x, 0];
  else if (hp < 2) [r, g, b] = [x, c, 0];
  else if (hp < 3) [r, g, b] = [0, c, x];
  else if (hp < 4) [r, g, b] = [0, x, c];
  else if (hp < 5) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const m = l - c / 2;
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

interface GraphLabProps {
  solveResult: SolveResult | null;
  preferredMode?: GraphMode;
  initialComplexExpr?: string;
  compact?: boolean;
  onExpand?: () => void;
}

export const GraphLab: React.FC<GraphLabProps> = ({
  solveResult,
  preferredMode,
  initialComplexExpr,
  compact = false,
  onExpand,
}) => {
  const [mode, setMode] = useState<GraphMode>(preferredMode || 'calculus');
  const [customRealExpr, setCustomRealExpr] = useState('x^2 - 2*x');
  const [complexExpr, setComplexExpr] = useState(
    initialComplexExpr || COMPLEX_PRESETS[0].expr
  );
  const [complexView, setComplexView] = useState<'2d' | '1d'>('2d');
  const [imSlice, setImSlice] = useState(0);
  const [geoExpr, setGeoExpr] = useState(GEO_PRESETS[0].expr);

  const [showDeriv, setShowDeriv] = useState(true);
  const [showTangent, setShowTangent] = useState(true);
  const [tangentX, setTangentX] = useState(1.5);
  const [showIntegral, setShowIntegral] = useState(true);
  const [intFrom, setIntFrom] = useState(0);
  const [intTo, setIntTo] = useState(3);

  const [centerX, setCenterX] = useState(0);
  const [centerY, setCenterY] = useState(0);
  const [scale, setScale] = useState(42);
  const [hoverInfo, setHoverInfo] = useState<string>('');
  const [hiddenLayers, setHiddenLayers] = useState<Set<string>>(new Set());

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    if (preferredMode) setMode(preferredMode);
  }, [preferredMode]);

  useEffect(() => {
    if (initialComplexExpr) setComplexExpr(initialComplexExpr);
  }, [initialComplexExpr]);

  useEffect(() => {
    if (solveResult?.isComplexMode && !preferredMode) setMode('complex');
    else if (solveResult?.isGeometryMode && !preferredMode) setMode('geometry');
  }, [solveResult, preferredMode]);

  const toggleLayer = (key: string) => {
    setHiddenLayers((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const activeRealAst = useMemo<AstNode | null>(() => {
    if (solveResult?.funcs && Object.keys(solveResult.funcs).length > 0) {
      const firstKey = Object.keys(solveResult.funcs)[0];
      return solveResult.funcs[firstKey];
    }
    try {
      return parseExpr(customRealExpr);
    } catch {
      return null;
    }
  }, [solveResult, customRealExpr]);

  const indepVar = useMemo(() => {
    if (solveResult?.funcs && Object.keys(solveResult.funcs).length > 0) {
      return solveResult.indep || 't';
    }
    return 'x';
  }, [solveResult]);

  const derivAst = useMemo(() => {
    if (!activeRealAst) return null;
    try {
      return diff(activeRealAst, indepVar);
    } catch {
      return null;
    }
  }, [activeRealAst, indepVar]);

  const complexAst = useMemo(() => {
    try {
      return parseExpr(complexExpr);
    } catch {
      return null;
    }
  }, [complexExpr]);

  const implicitAst = useMemo(() => {
    const eq = geoExpr.trim();
    if (!eq) return null;
    const idx = eq.indexOf('=');
    try {
      if (idx > 0) {
        return {
          type: 'bin' as const,
          op: '-' as const,
          l: parseExpr(eq.slice(0, idx)),
          r: parseExpr(eq.slice(idx + 1)),
        };
      }
      return parseExpr(eq);
    } catch {
      return null;
    }
  }, [geoExpr]);

  const simpsonArea = useMemo(() => {
    if (!activeRealAst || mode !== 'calculus' || !showIntegral) return null;
    try {
      return simpsonIntegral(activeRealAst, indepVar, intFrom, intTo, 120);
    } catch {
      return null;
    }
  }, [activeRealAst, indepVar, mode, showIntegral, intFrom, intTo]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      setScale((s) => Math.max(8, Math.min(260, s * factor)));
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const toPxX = (x: number) => W / 2 + (x - centerX) * scale;
    const toPxY = (y: number) => H / 2 - (y - centerY) * scale;
    const toWorldX = (px: number) => centerX + (px - W / 2) / scale;
    const toWorldY = (py: number) => centerY - (py - H / 2) / scale;

    ctx.fillStyle = '#060A12';
    ctx.fillRect(0, 0, W, H);

    // 2D Complex Domain Coloring background
    if (mode === 'complex' && complexView === '2d' && complexAst) {
      const step = draggingRef.current.active ? 3 : 2;
      const imgData = ctx.createImageData(W, H);
      const data = imgData.data;
      for (let py = 0; py < H; py += step) {
        const y = toWorldY(py);
        for (let px = 0; px < W; px += step) {
          const x = toWorldX(px);
          const fz = evalAstComplex(complexAst, { z: { re: x, im: y }, x, y });
          const mag = Math.hypot(fz.re, fz.im);
          if (!Number.isFinite(mag)) continue;
          const hue = (Math.atan2(fz.im, fz.re) / (2 * Math.PI) + 1) % 1;
          const light = (2 / Math.PI) * Math.atan(Math.pow(mag, 0.55));
          const logMod = Math.log2(Math.max(1e-12, mag));
          const frac = logMod - Math.floor(logMod);
          const contour = 0.85 + 0.15 * frac;
          const [r, g, b] = hslToRgb(hue, 0.9, Math.max(0.05, Math.min(0.95, light * contour)));
          for (let dy = 0; dy < step && py + dy < H; dy++) {
            for (let dx = 0; dx < step && px + dx < W; dx++) {
              const i4 = ((py + dy) * W + (px + dx)) * 4;
              data[i4] = r;
              data[i4 + 1] = g;
              data[i4 + 2] = b;
              data[i4 + 3] = 255;
            }
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }

    // Grid & Ticks
    if (!hiddenLayers.has('Grid')) {
      const xMin = toWorldX(0);
      const xMax = toWorldX(W);
      const yMin = toWorldY(H);
      const yMax = toWorldY(0);
      const step = niceStep(xMax - xMin);
      const sub = step / 4;

      ctx.strokeStyle = 'rgba(51,65,85,0.18)';
      ctx.lineWidth = 1;
      for (let x = Math.floor(xMin / sub) * sub; x <= xMax; x += sub) {
        const px = toPxX(x);
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, H);
        ctx.stroke();
      }
      for (let y = Math.floor(yMin / sub) * sub; y <= yMax; y += sub) {
        const py = toPxY(y);
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(W, py);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(100,116,139,0.34)';
      ctx.font = '10px "JetBrains Mono", monospace';
      for (let x = Math.floor(xMin / step) * step; x <= xMax; x += step) {
        const px = toPxX(x);
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, H);
        ctx.stroke();
        if (Math.abs(x) > 1e-6) {
          const ay = Math.max(14, Math.min(H - 8, toPxY(0) + 14));
          ctx.strokeStyle = '#060A12';
          ctx.lineWidth = 3;
          ctx.strokeText(Number(x.toFixed(2)).toString(), px + 3, ay);
          ctx.fillStyle = '#94a3b8';
          ctx.fillText(Number(x.toFixed(2)).toString(), px + 3, ay);
          ctx.strokeStyle = 'rgba(100,116,139,0.34)';
          ctx.lineWidth = 1;
        }
      }
      for (let y = Math.floor(yMin / step) * step; y <= yMax; y += step) {
        const py = toPxY(y);
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(W, py);
        ctx.stroke();
        if (Math.abs(y) > 1e-6) {
          const ax = Math.max(6, Math.min(W - 32, toPxX(0) + 5));
          ctx.strokeStyle = '#060A12';
          ctx.lineWidth = 3;
          ctx.strokeText(Number(y.toFixed(2)).toString(), ax, py - 4);
          ctx.fillStyle = '#94a3b8';
          ctx.fillText(Number(y.toFixed(2)).toString(), ax, py - 4);
          ctx.strokeStyle = 'rgba(100,116,139,0.34)';
          ctx.lineWidth = 1;
        }
      }

      // Main Axes
      ctx.strokeStyle = 'rgba(203,213,225,0.65)';
      ctx.lineWidth = 1.5;
      const axX = toPxX(0);
      const axY = toPxY(0);
      ctx.beginPath();
      ctx.moveTo(0, axY);
      ctx.lineTo(W, axY);
      ctx.moveTo(axX, 0);
      ctx.lineTo(axX, H);
      ctx.stroke();
    }

    // Mode 1: Calculus Curves
    if (mode === 'calculus') {
      const envBase = solveResult?.knownNums || {};
      const curves: Array<{ ast: AstNode; color: string }> = [];
      if (solveResult?.funcs && Object.keys(solveResult.funcs).length > 0) {
        const colors = ['#22d3ee', '#34d399', '#fbbf24', '#a78bfa'];
        Object.values(solveResult.funcs).forEach((ast, idx) =>
          curves.push({ ast, color: colors[idx % colors.length] })
        );
      } else if (activeRealAst) {
        curves.push({ ast: activeRealAst, color: '#22d3ee' });
      }

      // Integral Shaded Area
      if (!hiddenLayers.has('Integral') && showIntegral && activeRealAst && intTo > intFrom) {
        ctx.fillStyle = 'rgba(99, 102, 241, 0.25)';
        ctx.beginPath();
        const pxStart = Math.max(0, toPxX(intFrom));
        const pxEnd = Math.min(W, toPxX(intTo));
        ctx.moveTo(pxStart, toPxY(0));
        for (let px = pxStart; px <= pxEnd; px += 2) {
          const x = toWorldX(px);
          const y = evalAst(activeRealAst, { ...envBase, [indepVar]: x });
          if (Number.isFinite(y)) ctx.lineTo(px, toPxY(y));
        }
        ctx.lineTo(pxEnd, toPxY(0));
        ctx.closePath();
        ctx.fill();
      }

      // Function Curves
      if (!hiddenLayers.has('Curves')) {
        curves.forEach(({ ast, color }) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          let started = false;
          for (let px = 0; px < W; px += 2) {
            const x = toWorldX(px);
            const y = evalAst(ast, { ...envBase, [indepVar]: x });
            const py = toPxY(y);
            if (!Number.isFinite(y) || Math.abs(py) > H * 4) {
              started = false;
              continue;
            }
            if (!started) {
              ctx.moveTo(px, py);
              started = true;
            } else {
              ctx.lineTo(px, py);
            }
          }
          ctx.stroke();
        });
      }

      // Derivative Curve
      if (!hiddenLayers.has('Derivative') && showDeriv && derivAst) {
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        let started = false;
        for (let px = 0; px < W; px += 2) {
          const x = toWorldX(px);
          const y = evalAst(derivAst, { ...envBase, [indepVar]: x });
          const py = toPxY(y);
          if (!Number.isFinite(y) || Math.abs(py) > H * 4) {
            started = false;
            continue;
          }
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Tangent Line
      if (!hiddenLayers.has('Tangent') && showTangent && activeRealAst && derivAst) {
        const y0 = evalAst(activeRealAst, { ...envBase, [indepVar]: tangentX });
        const slope = evalAst(derivAst, { ...envBase, [indepVar]: tangentX });
        if (Number.isFinite(y0) && Number.isFinite(slope)) {
          const xL = toWorldX(0);
          const xR = toWorldX(W);
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(0, toPxY(y0 + slope * (xL - tangentX)));
          ctx.lineTo(W, toPxY(y0 + slope * (xR - tangentX)));
          ctx.stroke();
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(toPxX(tangentX), toPxY(y0), 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // RK4 Trajectories
      if (solveResult?.trajectories && solveResult.trajectories.length > 0) {
        solveResult.trajectories.forEach((tr) => {
          ctx.strokeStyle = '#a78bfa';
          ctx.lineWidth = 2;
          ctx.beginPath();
          tr.points.forEach((pt, i) => {
            if (i === 0) ctx.moveTo(toPxX(pt.x), toPxY(pt.y));
            else ctx.lineTo(toPxX(pt.x), toPxY(pt.y));
          });
          ctx.stroke();
        });
      }
    }

    // Mode 2 (1D Complex Slice)
    if (mode === 'complex' && complexView === '1d' && complexAst) {
      const series = [
        { label: 'Re', color: '#22d3ee', pick: (v: { re: number; im: number }) => v.re },
        { label: 'Im', color: '#f472b6', pick: (v: { re: number; im: number }) => v.im },
        { label: '|f|', color: '#34d399', pick: (v: { re: number; im: number }) => Math.hypot(v.re, v.im) },
      ];
      series.forEach((s) => {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        let started = false;
        for (let px = 0; px < W; px += 2) {
          const x = toWorldX(px);
          const val = evalAstComplex(complexAst, { z: { re: x, im: imSlice }, x, y: imSlice });
          const y = s.pick(val);
          const py = toPxY(y);
          if (!Number.isFinite(y) || Math.abs(py) > H * 4) {
            started = false;
            continue;
          }
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.stroke();
      });
    }

    // Mode 3: Coordinate Geometry + Implicit Marching Contour
    if (mode === 'geometry') {
      if (implicitAst && !hiddenLayers.has('GeoShapes')) {
        const cell = draggingRef.current.active ? 7 : 4;
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let py = 0; py < H - cell; py += cell) {
          const y0 = toWorldY(py);
          const y1 = toWorldY(py + cell);
          for (let px = 0; px < W - cell; px += cell) {
            const x0 = toWorldX(px);
            const x1 = toWorldX(px + cell);
            const v00 = evalAst(implicitAst, { x: x0, y: y0 });
            const v10 = evalAst(implicitAst, { x: x1, y: y0 });
            const v11 = evalAst(implicitAst, { x: x1, y: y1 });
            const v01 = evalAst(implicitAst, { x: x0, y: y1 });
            if (![v00, v10, v11, v01].every(Number.isFinite)) continue;
            const pts: Array<[number, number]> = [];
            if ((v00 > 0) !== (v10 > 0)) pts.push([px + cell * (Math.abs(v00) / (Math.abs(v00) + Math.abs(v10))), py]);
            if ((v10 > 0) !== (v11 > 0)) pts.push([px + cell, py + cell * (Math.abs(v10) / (Math.abs(v10) + Math.abs(v11)))]);
            if ((v01 > 0) !== (v11 > 0)) pts.push([px + cell * (Math.abs(v01) / (Math.abs(v01) + Math.abs(v11))), py + cell]);
            if ((v00 > 0) !== (v01 > 0)) pts.push([px, py + cell * (Math.abs(v00) / (Math.abs(v00) + Math.abs(v01)))]);
            if (pts.length >= 2) {
              ctx.moveTo(pts[0][0], pts[0][1]);
              ctx.lineTo(pts[1][0], pts[1][1]);
            }
          }
        }
        ctx.stroke();
      }

      if (solveResult?.geometryFigures && !hiddenLayers.has('GeoShapes')) {
        solveResult.geometryFigures.forEach((fig) => {
          if (fig.kind === 'point') {
            ctx.fillStyle = fig.color || '#34d399';
            ctx.beginPath();
            ctx.arc(toPxX(fig.x), toPxY(fig.y), 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#e2e8f0';
            ctx.font = '11px monospace';
            ctx.fillText(`${fig.label} (${fig.x}, ${fig.y})`, toPxX(fig.x) + 8, toPxY(fig.y) - 6);
          } else if (fig.kind === 'segment') {
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(toPxX(fig.x1), toPxY(fig.y1));
            ctx.lineTo(toPxX(fig.x2), toPxY(fig.y2));
            ctx.stroke();
          } else if (fig.kind === 'line') {
            const xL = toWorldX(0);
            const xR = toWorldX(W);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(0, toPxY(fig.slope * xL + fig.intercept));
            ctx.lineTo(W, toPxY(fig.slope * xR + fig.intercept));
            ctx.stroke();
          } else if (fig.kind === 'circle') {
            ctx.strokeStyle = '#34d399';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(toPxX(fig.h), toPxY(fig.k), fig.r * scale, 0, Math.PI * 2);
            ctx.stroke();
          }
        });
      }
    }
  }, [
    mode,
    complexView,
    complexAst,
    activeRealAst,
    derivAst,
    implicitAst,
    indepVar,
    centerX,
    centerY,
    scale,
    showDeriv,
    showTangent,
    tangentX,
    showIntegral,
    intFrom,
    intTo,
    imSlice,
    solveResult,
    hiddenLayers,
  ]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (draggingRef.current.active) {
      const dx = e.clientX - draggingRef.current.lastX;
      const dy = e.clientY - draggingRef.current.lastY;
      draggingRef.current.lastX = e.clientX;
      draggingRef.current.lastY = e.clientY;
      setCenterX((cx) => cx - dx / scale);
      setCenterY((cy) => cy + dy / scale);
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) * canvas.width) / rect.width;
    const py = ((e.clientY - rect.top) * canvas.height) / rect.height;
    const x = centerX + (px - canvas.width / 2) / scale;
    const y = centerY - (py - canvas.height / 2) / scale;
    if (mode === 'complex' && complexAst) {
      const fz = evalAstComplex(complexAst, { z: { re: x, im: y }, x, y });
      setHoverInfo(`z = ${x.toFixed(2)} + ${y.toFixed(2)}i  |  f(z) = ${formatComplex(fz)}`);
    } else if (mode === 'calculus' && activeRealAst) {
      const fx = evalAst(activeRealAst, { ...(solveResult?.knownNums || {}), [indepVar]: x });
      setHoverInfo(`${indepVar} = ${x.toFixed(2)}, y = ${y.toFixed(2)}  |  f(${indepVar}) = ${Number.isFinite(fx) ? fx.toFixed(3) : 'undef'}`);
    } else {
      setHoverInfo(`x = ${x.toFixed(2)}, y = ${y.toFixed(2)}`);
    }
  };

  const resetView = () => {
    setCenterX(0);
    setCenterY(0);
    setScale(42);
  };

  const layerItems = ['Curves', 'Grid', 'Derivative', 'Tangent', 'Integral', 'GeoShapes', 'Probe'];

  const toolbar = (
    <div className="space-y-2 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['calculus', 'Real & Calculus'],
              ['complex', 'Complex Plane f(z)'],
              ['geometry', 'Coordinate Geometry'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={`px-2.5 py-1 rounded border font-medium ${
                mode === id
                  ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-700 bg-[#080C15] text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(260, s * 1.25))}
            className="p-1.5 rounded border border-slate-700 bg-[#080C15] text-slate-300"
            title="Zoom in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(8, s * 0.8))}
            className="p-1.5 rounded border border-slate-700 bg-[#080C15] text-slate-300"
            title="Zoom out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={resetView}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-700 bg-[#080C15] text-slate-300"
          >
            <RotateCcw className="w-3 h-3" /> Reset
          </button>
          {compact && onExpand && (
            <button
              type="button"
              onClick={onExpand}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-cyan-500/45 bg-cyan-500/15 text-cyan-200"
            >
              <Maximize2 className="w-3 h-3" /> Open Full Lab
            </button>
          )}
        </div>
      </div>

      {/* Mode Specific Controls */}
      {mode === 'calculus' && (
        <div className="flex flex-wrap items-center gap-2">
          {(!solveResult?.funcs || Object.keys(solveResult.funcs).length === 0) && (
            <input
              type="text"
              value={customRealExpr}
              onChange={(e) => setCustomRealExpr(e.target.value)}
              placeholder="f(x) expression e.g. x^3 - 3*x"
              className="w-52 rounded border border-slate-700 bg-[#090D16] px-2.5 py-1 font-mono text-slate-100"
            />
          )}
          <label className="inline-flex items-center gap-1 text-slate-300">
            <input type="checkbox" checked={showDeriv} onChange={(e) => setShowDeriv(e.target.checked)} />
            f′({indepVar})
          </label>
          <label className="inline-flex items-center gap-1 text-slate-300">
            <input type="checkbox" checked={showTangent} onChange={(e) => setShowTangent(e.target.checked)} />
            Tangent at x={tangentX.toFixed(1)}
          </label>
          {showTangent && (
            <input
              type="range"
              min={-5}
              max={5}
              step={0.1}
              value={tangentX}
              onChange={(e) => setTangentX(parseFloat(e.target.value))}
              className="w-24 accent-amber-400"
            />
          )}
          <label className="inline-flex items-center gap-1 text-slate-300">
            <input type="checkbox" checked={showIntegral} onChange={(e) => setShowIntegral(e.target.checked)} />
            ∫ [{intFrom}..{intTo}]
          </label>
          {showIntegral && simpsonArea !== null && Number.isFinite(simpsonArea) && (
            <span className="px-2 py-0.5 rounded bg-indigo-500/20 border border-indigo-500/40 font-mono text-indigo-200">
              Area ≈ {simpsonArea.toFixed(4)}
            </span>
          )}
          {showIntegral && (
            <div className="inline-flex items-center gap-1">
              <input
                type="number"
                value={intFrom}
                onChange={(e) => setIntFrom(Number(e.target.value) || 0)}
                className="w-14 rounded border border-slate-700 bg-[#090D16] px-1.5 py-0.5 font-mono text-slate-100"
              />
              <span>to</span>
              <input
                type="number"
                value={intTo}
                onChange={(e) => setIntTo(Number(e.target.value) || 0)}
                className="w-14 rounded border border-slate-700 bg-[#090D16] px-1.5 py-0.5 font-mono text-slate-100"
              />
            </div>
          )}
        </div>
      )}

      {mode === 'complex' && (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={complexExpr}
              onChange={(e) => setComplexExpr(e.target.value)}
              className="flex-1 min-w-[220px] rounded border border-slate-700 bg-[#090D16] px-2.5 py-1 font-mono text-slate-100"
            />
            <button
              type="button"
              onClick={() => setComplexView((v) => (v === '2d' ? '1d' : '2d'))}
              className="px-2.5 py-1 rounded border border-pink-500/45 bg-pink-500/15 text-pink-200"
            >
              {complexView === '2d' ? '2D Domain Coloring' : '1D Slice (Re/Im/|f|)'}
            </button>
            {complexView === '1d' && (
              <label className="inline-flex items-center gap-1 text-slate-300">
                Im(z)={imSlice.toFixed(1)}
                <input
                  type="range"
                  min={-3}
                  max={3}
                  step={0.1}
                  value={imSlice}
                  onChange={(e) => setImSlice(parseFloat(e.target.value))}
                  className="w-20 accent-pink-400"
                />
              </label>
            )}
          </div>
          <div className="flex flex-wrap gap-1">
            {COMPLEX_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setComplexExpr(p.expr)}
                className="px-2 py-0.5 rounded border border-slate-800 bg-[#090D16] text-[11px] text-slate-300 hover:text-cyan-200"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {mode === 'geometry' && (
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={geoExpr}
            onChange={(e) => setGeoExpr(e.target.value)}
            placeholder="Implicit conic e.g. x^2/16 + y^2/9 = 1"
            className="flex-1 min-w-[220px] rounded border border-slate-700 bg-[#090D16] px-2.5 py-1 font-mono text-slate-100"
          />
          {GEO_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setGeoExpr(p.expr)}
              className="px-2 py-0.5 rounded border border-slate-800 bg-[#090D16] text-[11px] text-amber-200"
            >
              {p.label}
            </button>
          ))}
        </div>
      )}

      {/* Visibility Strip */}
      {!compact && (
        <div className="flex flex-wrap items-center gap-1 text-[11px]">
          <span className="text-slate-500 mr-1">Labels:</span>
          {layerItems.map((layer) => {
            const off = hiddenLayers.has(layer);
            return (
              <button
                key={layer}
                type="button"
                onClick={() => toggleLayer(layer)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border ${
                  off ? 'border-slate-800 text-slate-500 line-through' : 'border-slate-700 text-slate-300'
                }`}
              >
                {off ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                {layer}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <VisualizationFrame
      title="Graph Lab"
      subtitle={
        mode === 'calculus' && activeRealAst
          ? `f(${indepVar}) = ${astToString(activeRealAst)}`
          : mode === 'complex'
            ? `f(z) = ${complexExpr}`
            : `1:1 Isotropic Conic Locus · ${geoExpr}`
      }
      toolbar={toolbar}
      exportName={`graph-${mode}`}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-cyan-300">
            {!hiddenLayers.has('Probe') && (hoverInfo || 'Drag canvas to pan · Scroll to zoom')}
          </span>
          {mode === 'complex' && complexView === '2d' && (
            <span className="inline-flex items-center gap-2 text-[11px]">
              <span
                className="w-3.5 h-3.5 rounded-full border border-slate-600"
                style={{
                  background:
                    'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)',
                }}
              />
              Phase Wheel: 0=+Re, +i=Yellow, −Re=Cyan, −i=Violet
            </span>
          )}
        </div>
      }
    >
      <canvas
        ref={canvasRef}
        width={960}
        height={compact ? 340 : 480}
        onPointerDown={(e) => {
          draggingRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
        }}
        onPointerMove={handlePointerMove}
        onPointerUp={() => {
          draggingRef.current.active = false;
        }}
        onPointerLeave={() => {
          draggingRef.current.active = false;
        }}
        className="w-full h-auto cursor-grab active:cursor-grabbing block"
      />
    </VisualizationFrame>
  );
};
