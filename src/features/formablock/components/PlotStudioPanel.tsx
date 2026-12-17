import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sliders, Sparkles, ZoomIn, ZoomOut, Move3d, Scissors } from 'lucide-react';
import { evalExpr } from '../engine/mathEval';
import { PLOT_PRESETS } from '../engine/plotPresets';
import { PlotColorMap, PlotKind, PlotSpec } from '../types/studio';
import { PresetThumbnailCard } from './PresetThumbnailCard';

function sampleColorMap(t: number, map: PlotColorMap): [number, number, number] {
  const c = Math.max(0, Math.min(1, t));
  if (map === 'thermal') return [c, c * 0.55 + 0.15, 1 - c * 0.85];
  if (map === 'emerald_sky') return [c * 0.25 + 0.1, 0.55 + c * 0.4, 0.5 + (1 - c) * 0.45];
  if (map === 'viridis') return [0.27 + c * 0.65, 0.15 + c * 0.72, 0.42 + (1 - c) * 0.35];
  return [0.15 + c * 0.85, 0.85 - Math.abs(c - 0.5) * 0.7, 0.95];
}

export const PlotStudioPanel: React.FC = () => {
  const [config, setConfig] = useState<PlotSpec>({ ...PLOT_PRESETS[0].spec, slice: { ...PLOT_PRESETS[0].spec.slice } });
  const [activePresetId, setActivePresetId] = useState<string>(PLOT_PRESETS[0].id);
  const [toolTab, setToolTab] = useState<'presets' | 'edit' | 'slice' | 'transform'>('presets');
  const [zoom, setZoom] = useState(1);
  const glHostRef = useRef<HTMLDivElement | null>(null);
  const threeRef = useRef<{
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    root: THREE.Group;
    sliceMesh: THREE.Mesh;
  } | null>(null);

  const is3DPlot = config.kind === 'surface_3d' || config.kind === 'parametric_3d' || config.kind === 'vector_3d';

  const crossSectionPts = useMemo(() => {
    if (!config.slice.enabled) return [];
    const pts: { u: number; val: number }[] = [];
    const n = 64;
    if (config.kind === 'surface_3d' || config.kind === 'heatmap_2d') {
      const span = config.slice.axis === 'x' ? [config.yMin, config.yMax] : [config.xMin, config.xMax];
      for (let i = 0; i <= n; i++) {
        const u = span[0] + ((span[1] - span[0]) * i) / n;
        const x = config.slice.axis === 'x' ? config.slice.position : u;
        const y = config.slice.axis === 'y' ? config.slice.position : u;
        const v = evalExpr(config.exprZ || '0', { x, y, t: 0 });
        if (Number.isFinite(v)) pts.push({ u, val: v * config.zScale });
      }
    } else if (config.kind === 'cartesian_2d') {
      for (let i = 0; i <= n; i++) {
        const x = config.xMin + ((config.xMax - config.xMin) * i) / n;
        const y = evalExpr(config.exprY || 'sin(x)', { x, t: x });
        if (Number.isFinite(y)) pts.push({ u: x, val: y });
      }
    }
    return pts;
  }, [config]);

  const samples2D = useMemo(() => {
    if (is3DPlot) return null;
    if (config.kind === 'cartesian_2d') {
      const pts: [number, number][] = [];
      const n = Math.max(40, config.resolution * 3);
      for (let i = 0; i <= n; i++) {
        const x = config.xMin + ((config.xMax - config.xMin) * i) / n;
        const y = evalExpr(config.exprY || 'sin(x)', { x, t: x });
        if (Number.isFinite(y)) pts.push([x, y]);
      }
      return { type: 'cartesian' as const, pts };
    }
    if (config.kind === 'polar_2d') {
      const pts: [number, number][] = [];
      const n = Math.max(80, config.resolution * 4);
      for (let i = 0; i <= n; i++) {
        const th = config.tMin + ((config.tMax - config.tMin) * i) / n;
        const r = evalExpr(config.exprR || '2*cos(3*t)', { theta: th, t: th, x: th });
        if (Number.isFinite(r)) pts.push([r * Math.cos(th), r * Math.sin(th)]);
      }
      return { type: 'polar' as const, pts };
    }
    const gridN = Math.min(36, Math.max(12, config.resolution));
    const cells: { i: number; j: number; val: number }[] = [];
    let minV = Infinity;
    let maxV = -Infinity;
    for (let i = 0; i < gridN; i++) {
      for (let j = 0; j < gridN; j++) {
        const x = config.xMin + ((config.xMax - config.xMin) * (i + 0.5)) / gridN;
        const y = config.yMin + ((config.yMax - config.yMin) * (j + 0.5)) / gridN;
        const v = evalExpr(config.exprZ || 'sin(x)*cos(y)', { x, y, t: 0 });
        if (Number.isFinite(v)) {
          minV = Math.min(minV, v);
          maxV = Math.max(maxV, v);
          cells.push({ i, j, val: v });
        }
      }
    }
    return { type: 'heatmap' as const, gridN, cells, minV, maxV };
  }, [config, is3DPlot]);

  useEffect(() => {
    if (!is3DPlot) return;
    const host = glHostRef.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(Math.max(160, host.clientWidth), Math.max(160, host.clientHeight));
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#060c17');
    const camera = new THREE.PerspectiveCamera(44, Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight), 0.1, 300);
    camera.position.set(10, 8, 10);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    scene.add(new THREE.AmbientLight('#cbd5e1', 0.8));
    const dl = new THREE.DirectionalLight('#ffffff', 1.4);
    dl.position.set(8, 14, 8);
    scene.add(dl);
    scene.add(new THREE.GridHelper(16, 16, '#1e3a5f', '#102033'));
    scene.add(new THREE.AxesHelper(3.5));

    const root = new THREE.Group();
    scene.add(root);

    const sliceMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 12),
      new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    scene.add(sliceMesh);

    threeRef.current = { camera, controls, root, sliceMesh };

    const ro = new ResizeObserver(() => {
      if (!host) return;
      const w = Math.max(160, host.clientWidth);
      const h = Math.max(160, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(host);

    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      controls.update();
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
      threeRef.current = null;
    };
  }, [is3DPlot]);

  useEffect(() => {
    const tr = threeRef.current;
    if (!tr || !is3DPlot) return;
    const { root, sliceMesh, camera } = tr;
    while (root.children.length > 0) {
      const ch = root.children[0] as THREE.Mesh;
      root.remove(ch);
      ch.geometry?.dispose();
      if (Array.isArray(ch.material)) ch.material.forEach((m) => m.dispose());
      else ch.material?.dispose();
    }

    root.position.set(config.offsetX, config.offsetY, config.offsetZ);
    camera.zoom = Math.max(0.4, Math.min(3, zoom));
    camera.updateProjectionMatrix();

    if (config.kind === 'surface_3d') {
      const seg = Math.max(10, Math.min(56, config.resolution));
      const pos: number[] = [];
      const col: number[] = [];
      const idx: number[] = [];
      const zVals: number[] = [];

      for (let iy = 0; iy <= seg; iy++) {
        for (let ix = 0; ix <= seg; ix++) {
          const x = config.xMin + ((config.xMax - config.xMin) * ix) / seg;
          const y = config.yMin + ((config.yMax - config.yMin) * iy) / seg;
          const z = evalExpr(config.exprZ || 'sin(x)*cos(y)', { x, y, t: 0 }) * config.zScale;
          const safeZ = Number.isFinite(z) ? Math.max(-18, Math.min(18, z)) : 0;
          pos.push(x, safeZ, y);
          zVals.push(safeZ);
        }
      }
      const minZ = Math.min(...zVals);
      const maxZ = Math.max(...zVals);
      const span = Math.max(0.001, maxZ - minZ);
      for (const z of zVals) {
        const [r, g, b] = sampleColorMap((z - minZ) / span, config.colorMap);
        col.push(r, g, b);
      }
      const row = seg + 1;
      for (let iy = 0; iy < seg; iy++) {
        for (let ix = 0; ix < seg; ix++) {
          const a = iy * row + ix;
          const b = a + 1;
          const c = (iy + 1) * row + ix;
          const d = c + 1;
          idx.push(a, c, b, b, c, d);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      root.add(
        new THREE.Mesh(
          geo,
          new THREE.MeshStandardMaterial({
            vertexColors: true,
            side: THREE.DoubleSide,
            roughness: 0.35,
            metalness: 0.15,
            wireframe: config.wireframeOverlay,
          })
        )
      );
    } else if (config.kind === 'parametric_3d') {
      const steps = Math.max(40, config.resolution * 3);
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= steps; i++) {
        const t = config.tMin + ((config.tMax - config.tMin) * i) / steps;
        const x = evalExpr(config.exprX || 'cos(t)', { t, u: t });
        const y = evalExpr(config.exprY || 'sin(t)', { t, u: t });
        const z = evalExpr(config.exprZ || 't*0.15', { t, u: t }) * config.zScale;
        if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
          pts.push(new THREE.Vector3(x, z, y));
        }
      }
      if (pts.length > 1) {
        root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#38bdf8' })));
      }
    } else if (config.kind === 'vector_3d') {
      const step = Math.max(4, Math.min(8, Math.round(config.resolution / 5)));
      for (let ix = 0; ix < step; ix++) {
        for (let iz = 0; iz < step; iz++) {
          const x = config.xMin + ((config.xMax - config.xMin) * ix) / (step - 1);
          const z = config.yMin + ((config.yMax - config.yMin) * iz) / (step - 1);
          const u = evalExpr(config.vecU || '-y', { x, y: z, z: 0 });
          const v = evalExpr(config.vecV || 'x', { x, y: z, z: 0 });
          const w = evalExpr(config.vecW || '0.2', { x, y: z, z: 0 });
          const dir = new THREE.Vector3(u, w, v);
          const len = Math.max(0.25, Math.min(1.6, dir.length() * 0.35));
          if (dir.lengthSq() > 0.0001) {
            dir.normalize();
            root.add(new THREE.ArrowHelper(dir, new THREE.Vector3(x, 0.2, z), len, '#34d399', 0.25, 0.14));
          }
        }
      }
    }

    sliceMesh.visible = config.slice.enabled;
    if (config.slice.enabled) {
      if (config.slice.axis === 'x') {
        sliceMesh.position.set(config.slice.position + config.offsetX, config.offsetY, config.offsetZ);
        sliceMesh.rotation.set(0, Math.PI / 2, 0);
      } else if (config.slice.axis === 'y') {
        sliceMesh.position.set(config.offsetX, config.offsetY, config.slice.position + config.offsetZ);
        sliceMesh.rotation.set(0, 0, 0);
      } else {
        sliceMesh.position.set(config.offsetX, config.slice.position + config.offsetY, config.offsetZ);
        sliceMesh.rotation.set(Math.PI / 2, 0, 0);
      }
    }
  }, [config, is3DPlot, zoom]);

  const applyPreset = (id: string) => {
    const p = PLOT_PRESETS.find((item) => item.id === id);
    if (!p) return;
    setActivePresetId(p.id);
    setConfig({ ...p.spec, slice: { ...p.spec.slice } });
  };

  return (
    <div className="flex flex-col h-full bg-[#070d18] text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-800 bg-slate-950/90">
        <div>
          <div className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            3D Motion Visualizer Extended · All-Types Plot Studio
          </div>
          <div className="text-[10px] text-slate-400">
            Rotatable, Movable, Sliceable, Editable &amp; Zoomable across 2D &amp; 3D Plot Types
          </div>
        </div>
        <div className="flex items-center gap-1">
          {[
            { id: 'presets', label: 'Thumbnails', icon: Sparkles },
            { id: 'edit', label: 'Edit Math', icon: Sliders },
            { id: 'slice', label: 'Slice Cut', icon: Scissors },
            { id: 'transform', label: 'Move & Zoom', icon: Move3d },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setToolTab(t.id as typeof toolTab)}
                className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 border ${
                  toolTab === t.id
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3 h-3" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative flex-1 min-h-[240px] border-b border-slate-800">
        {is3DPlot ? (
          <div ref={glHostRef} className="w-full h-full" />
        ) : (
          <svg viewBox="-6 -4.5 12 9" className="w-full h-full bg-[#060c17]">
            <line x1="-6" y1="0" x2="6" y2="0" stroke="rgba(148,163,184,0.3)" strokeWidth="0.03" />
            <line x1="0" y1="-4.5" x2="0" y2="4.5" stroke="rgba(148,163,184,0.3)" strokeWidth="0.03" />
            <g transform={`translate(${config.offsetX}, ${-config.offsetY}) scale(${zoom})`}>
              {samples2D?.type === 'heatmap' &&
                samples2D.cells.map((c) => {
                  const norm = (c.val - samples2D.minV) / Math.max(0.001, samples2D.maxV - samples2D.minV);
                  const [r, g, b] = sampleColorMap(norm, config.colorMap);
                  const cw = 8 / samples2D.gridN;
                  const ch = 6 / samples2D.gridN;
                  return (
                    <rect
                      key={`${c.i}-${c.j}`}
                      x={-4 + c.i * cw}
                      y={-3 + c.j * ch}
                      width={cw + 0.02}
                      height={ch + 0.02}
                      fill={`rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`}
                    />
                  );
                })}
              {(samples2D?.type === 'cartesian' || samples2D?.type === 'polar') && (
                <polyline
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth={0.07 / Math.max(0.4, zoom)}
                  points={samples2D.pts.map((p) => `${p[0].toFixed(3)},${(-p[1]).toFixed(3)}`).join(' ')}
                />
              )}
              {config.slice.enabled && (
                <line
                  x1={config.slice.axis === 'x' ? config.slice.position : -6}
                  y1={config.slice.axis === 'y' ? -config.slice.position : -4.5}
                  x2={config.slice.axis === 'x' ? config.slice.position : 6}
                  y2={config.slice.axis === 'y' ? -config.slice.position : 4.5}
                  stroke="#f59e0b"
                  strokeWidth="0.05"
                  strokeDasharray="0.16 0.1"
                />
              )}
            </g>
          </svg>
        )}

        <div className="absolute bottom-2 right-2 flex items-center gap-1 bg-slate-950/85 border border-slate-700 rounded-lg p-1">
          <button type="button" onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))} className="p-1 rounded hover:bg-slate-800" title="Zoom Out">
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[10px] font-mono px-1">{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom((z) => Math.min(2.8, Number((z + 0.15).toFixed(2))))} className="p-1 rounded hover:bg-slate-800" title="Zoom In">
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="max-h-[260px] overflow-y-auto p-3 space-y-3 bg-slate-950/60">
        {toolTab === 'presets' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {PLOT_PRESETS.map((p) => (
              <PresetThumbnailCard
                key={p.id}
                title={p.label}
                subtitle={p.description}
                badge={p.badge}
                kind="plot"
                accentColor="#22d3ee"
                selected={activePresetId === p.id}
                onClick={() => applyPreset(p.id)}
              />
            ))}
          </div>
        )}

        {toolTab === 'edit' && (
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <label className="space-y-1">
              <span className="text-slate-400">Plot Type</span>
              <select value={config.kind} onChange={(e) => setConfig((c) => ({ ...c, kind: e.target.value as PlotKind }))} className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1">
                <option value="surface_3d">3D Surface z=f(x,y)</option>
                <option value="parametric_3d">3D Parametric Curve</option>
                <option value="vector_3d">3D Vector Field</option>
                <option value="cartesian_2d">2D Cartesian y=f(x)</option>
                <option value="polar_2d">2D Polar r=f(theta)</option>
                <option value="heatmap_2d">2D Color Heatmap</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Color Palette</span>
              <select value={config.colorMap} onChange={(e) => setConfig((c) => ({ ...c, colorMap: e.target.value as PlotColorMap }))} className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1">
                <option value="cyan_magenta">Cyan / Magenta</option>
                <option value="thermal">Thermal Plasma</option>
                <option value="emerald_sky">Emerald / Sky</option>
                <option value="viridis">Viridis</option>
              </select>
            </label>
            {(config.kind === 'surface_3d' || config.kind === 'heatmap_2d') && (
              <label className="col-span-2 space-y-1">
                <span className="text-slate-400">Equation z(x, y)</span>
                <input value={config.exprZ} onChange={(e) => setConfig((c) => ({ ...c, exprZ: e.target.value }))} className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono" />
              </label>
            )}
            {config.kind === 'cartesian_2d' && (
              <label className="col-span-2 space-y-1">
                <span className="text-slate-400">Equation y(x)</span>
                <input value={config.exprY} onChange={(e) => setConfig((c) => ({ ...c, exprY: e.target.value }))} className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono" />
              </label>
            )}
            {config.kind === 'polar_2d' && (
              <label className="col-span-2 space-y-1">
                <span className="text-slate-400">Equation r(theta)</span>
                <input value={config.exprR} onChange={(e) => setConfig((c) => ({ ...c, exprR: e.target.value }))} className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono" />
              </label>
            )}
            {config.kind === 'parametric_3d' && (
              <>
                <input value={config.exprX} onChange={(e) => setConfig((c) => ({ ...c, exprX: e.target.value }))} placeholder="x(t)" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono" />
                <input value={config.exprY} onChange={(e) => setConfig((c) => ({ ...c, exprY: e.target.value }))} placeholder="y(t)" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono" />
                <input value={config.exprZ} onChange={(e) => setConfig((c) => ({ ...c, exprZ: e.target.value }))} placeholder="z(t)" className="col-span-2 bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono" />
              </>
            )}
            {config.kind === 'vector_3d' && (
              <>
                <input value={config.vecU} onChange={(e) => setConfig((c) => ({ ...c, vecU: e.target.value }))} placeholder="U(x,y)" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono" />
                <input value={config.vecV} onChange={(e) => setConfig((c) => ({ ...c, vecV: e.target.value }))} placeholder="V(x,y)" className="bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono" />
              </>
            )}
            <label className="flex items-center gap-2 col-span-2">
              <input type="checkbox" checked={config.wireframeOverlay} onChange={(e) => setConfig((c) => ({ ...c, wireframeOverlay: e.target.checked }))} />
              <span>3D Wireframe Overlay</span>
            </label>
          </div>
        )}

        {toolTab === 'slice' && (
          <div className="space-y-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 font-semibold text-amber-300">
                <input
                  type="checkbox"
                  checked={config.slice.enabled}
                  onChange={(e) => setConfig((c) => ({ ...c, slice: { ...c.slice, enabled: e.target.checked } }))}
                />
                Enable Live Cross-Section Slice
              </label>
              <select
                value={config.slice.axis}
                onChange={(e) => setConfig((c) => ({ ...c, slice: { ...c.slice, axis: e.target.value as 'x' | 'y' | 'z' } }))}
                className="bg-slate-900 border border-slate-700 rounded px-2 py-0.5"
              >
                <option value="x">Slice X Plane</option>
                <option value="y">Slice Y Plane</option>
                <option value="z">Slice Z Plane</option>
              </select>
              <input
                type="range"
                min={-4}
                max={4}
                step={0.1}
                value={config.slice.position}
                onChange={(e) => setConfig((c) => ({ ...c, slice: { ...c.slice, position: Number(e.target.value) } }))}
                className="flex-1 accent-amber-400"
              />
              <span className="font-mono text-amber-300">{config.slice.position.toFixed(1)}</span>
            </div>
            {config.slice.enabled && crossSectionPts.length > 1 && (
              <svg viewBox="0 0 320 84" className="w-full h-20 rounded border border-slate-800 bg-[#050a12]">
                {(() => {
                  const minU = Math.min(...crossSectionPts.map((p) => p.u));
                  const maxU = Math.max(...crossSectionPts.map((p) => p.u));
                  const minV = Math.min(...crossSectionPts.map((p) => p.val));
                  const maxV = Math.max(...crossSectionPts.map((p) => p.val));
                  const du = Math.max(0.001, maxU - minU);
                  const dv = Math.max(0.001, maxV - minV);
                  const pts = crossSectionPts
                    .map((p) => {
                      const sx = 12 + ((p.u - minU) / du) * 296;
                      const sy = 72 - ((p.val - minV) / dv) * 60;
                      return `${sx.toFixed(1)},${sy.toFixed(1)}`;
                    })
                    .join(' ');
                  return <polyline fill="none" stroke="#fbbf24" strokeWidth="2" points={pts} />;
                })()}
              </svg>
            )}
          </div>
        )}

        {toolTab === 'transform' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <label className="space-y-0.5">
              <span className="text-slate-400">Move X</span>
              <input type="range" min={-5} max={5} step={0.2} value={config.offsetX} onChange={(e) => setConfig((c) => ({ ...c, offsetX: Number(e.target.value) }))} className="w-full accent-cyan-400" />
            </label>
            <label className="space-y-0.5">
              <span className="text-slate-400">Move Y</span>
              <input type="range" min={-5} max={5} step={0.2} value={config.offsetY} onChange={(e) => setConfig((c) => ({ ...c, offsetY: Number(e.target.value) }))} className="w-full accent-cyan-400" />
            </label>
            <label className="space-y-0.5">
              <span className="text-slate-400">Move Z</span>
              <input type="range" min={-5} max={5} step={0.2} value={config.offsetZ} onChange={(e) => setConfig((c) => ({ ...c, offsetZ: Number(e.target.value) }))} className="w-full accent-cyan-400" />
            </label>
            <label className="space-y-0.5">
              <span className="text-slate-400">Z Scale ({config.zScale.toFixed(1)}x)</span>
              <input type="range" min={0.2} max={2.5} step={0.1} value={config.zScale} onChange={(e) => setConfig((c) => ({ ...c, zScale: Number(e.target.value) }))} className="w-full accent-cyan-400" />
            </label>
          </div>
        )}
      </div>
    </div>
  );
};
