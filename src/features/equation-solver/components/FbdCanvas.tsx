import React, { useMemo, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { AnalyzedFbdResult } from '../engine/fbdAnalyzer';
import { VisualizationFrame } from './VisualizationFrame';

export const FbdCanvas: React.FC<{ fbd: AnalyzedFbdResult }> = ({ fbd }) => {
  const [bodyIdx, setBodyIdx] = useState(0);
  const [showComponents, setShowComponents] = useState(true);
  const [showAxes, setShowAxes] = useState(true);
  const [hiddenForces, setHiddenForces] = useState<Set<string>>(new Set());

  const safeBody = fbd.bodies[Math.min(bodyIdx, Math.max(0, fbd.bodies.length - 1))];

  const toggleForce = (id: string) => {
    setHiddenForces((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const maxForceN = useMemo(() => {
    if (!safeBody) return 100;
    return Math.max(10, ...safeBody.forces.map((f) => f.numericN || 20));
  }, [safeBody]);

  if (!safeBody) return null;

  const cx = 300;
  const cy = 185;
  const visibleForces = safeBody.forces.filter((f) => {
    if (!showComponents && f.dashed) return false;
    if (hiddenForces.has(f.id)) return false;
    return true;
  });

  const toolbar = (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        {fbd.bodies.length > 1 &&
          fbd.bodies.map((b, i) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBodyIdx(i)}
              className={`px-2.5 py-1 rounded border font-medium ${
                bodyIdx === i
                  ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-700 bg-[#080C15] text-slate-400 hover:text-slate-200'
              }`}
            >
              Body {i + 1}: {b.name}
            </button>
          ))}
        <button
          type="button"
          onClick={() => setShowComponents((v) => !v)}
          className={`px-2.5 py-1 rounded border ${
            showComponents
              ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
              : 'border-slate-700 bg-[#080C15] text-slate-400'
          }`}
        >
          Components {showComponents ? 'On' : 'Off'}
        </button>
        <button
          type="button"
          onClick={() => setShowAxes((v) => !v)}
          className={`px-2.5 py-1 rounded border ${
            showAxes
              ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
              : 'border-slate-700 bg-[#080C15] text-slate-400'
          }`}
        >
          Axes (x′, y′)
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        <span className="text-[11px] text-slate-500 mr-1">FBD Labels:</span>
        {safeBody.forces.map((f) => {
          const isHidden = hiddenForces.has(f.id);
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => toggleForce(f.id)}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-mono ${
                isHidden
                  ? 'border-slate-800 bg-[#080C15] text-slate-500 line-through'
                  : 'border-slate-700 bg-[#111827] text-slate-200'
              }`}
            >
              {isHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              {f.symbol}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <VisualizationFrame
        title={`Free Body Diagram — ${fbd.title}`}
        subtitle={fbd.subtitle}
        toolbar={toolbar}
        exportName={`fbd-${fbd.scene}`}
      >
        <svg viewBox="0 0 600 350" className="w-full h-auto max-h-[380px] select-none">
          <defs>
            <pattern id="ues-fbd-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="rgba(51,65,85,0.22)"
                strokeWidth="0.7"
              />
            </pattern>
            {visibleForces.map((f) => (
              <marker
                key={`mk-${f.id}`}
                id={`fbd-arr-${f.id}`}
                markerWidth="8"
                markerHeight="8"
                refX="6"
                refY="3"
                orient="auto"
              >
                <path d="M0,0 L7,3 L0,6 Z" fill={f.color} />
              </marker>
            ))}
          </defs>

          <rect x="0" y="0" width="600" height="350" fill="url(#ues-fbd-grid)" />

          {/* Tilted Coordinate Axes */}
          {showAxes && (
            <g transform={`translate(${cx}, ${cy}) rotate(${-safeBody.axisTiltDeg})`}>
              <line x1="-150" y1="0" x2="150" y2="0" stroke="rgba(148,163,184,0.3)" strokeDasharray="4 4" />
              <line x1="0" y1="-130" x2="0" y2="130" stroke="rgba(148,163,184,0.3)" strokeDasharray="4 4" />
              <text x="136" y="-6" fill="#94a3b8" fontSize="11" fontFamily="monospace">
                +x′
              </text>
              <text x="6" y="-118" fill="#94a3b8" fontSize="11" fontFamily="monospace">
                +y′
              </text>
            </g>
          )}

          {/* Central Body */}
          <g transform={`translate(${cx}, ${cy}) rotate(${-safeBody.axisTiltDeg})`}>
            {safeBody.shape === 'sphere' ? (
              <circle cx="0" cy="0" r="24" fill="#1e293b" stroke="#64748b" strokeWidth="2" />
            ) : (
              <rect
                x="-30"
                y="-20"
                width="60"
                height="40"
                rx="5"
                fill="#1e293b"
                stroke="#64748b"
                strokeWidth="2"
              />
            )}
            <text
              x="0"
              y="4"
              textAnchor="middle"
              fill="#f8fafc"
              fontSize="11"
              fontWeight="bold"
              fontFamily="monospace"
            >
              {safeBody.massKg} kg
            </text>
          </g>

          {/* Force Vectors */}
          {visibleForces.map((f) => {
            const rad = (f.angleDeg * Math.PI) / 180;
            const len = Math.max(54, Math.min(115, 50 + ((f.numericN || 25) / maxForceN) * 65));
            const dx = Math.cos(rad);
            const dy = -Math.sin(rad);
            const x2 = cx + dx * len;
            const y2 = cy + dy * len;
            const lx = cx + dx * (len + 18) + (Math.abs(dx) < 0.25 ? 12 : 0);
            const ly = cy + dy * (len + 18) + (Math.abs(dy) < 0.25 ? -10 : 4);

            return (
              <g key={f.id}>
                <line
                  x1={cx}
                  y1={cy}
                  x2={x2}
                  y2={y2}
                  stroke={f.color}
                  strokeWidth={f.dashed ? 1.8 : 2.6}
                  strokeDasharray={f.dashed ? '5 4' : undefined}
                  markerEnd={`url(#fbd-arr-${f.id})`}
                />
                <text
                  x={lx}
                  y={ly}
                  textAnchor={dx > 0.25 ? 'start' : dx < -0.25 ? 'end' : 'middle'}
                  fill={f.color}
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="monospace"
                  style={{ paintOrder: 'stroke', stroke: '#060A12', strokeWidth: 3.5 }}
                >
                  {f.symbol} = {f.magnitudeLabel}
                </text>
              </g>
            );
          })}

          {/* HUD Acceleration Callout */}
          <g transform="translate(388, 14)">
            <rect
              x="0"
              y="0"
              width="198"
              height="44"
              rx="6"
              fill="#0B111E"
              stroke="rgba(34,211,238,0.4)"
            />
            <text x="10" y="16" fill="#22d3ee" fontSize="9.5" fontWeight="700" fontFamily="monospace">
              ACCEL VECTOR a
            </text>
            <text x="10" y="33" fill="#e2e8f0" fontSize="10.5" fontFamily="monospace">
              {safeBody.accelerationLabel || 'Static Equilibrium'}
            </text>
          </g>
        </svg>
      </VisualizationFrame>

      {/* Equations + Results */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="rounded-lg border border-slate-800 bg-[#0D1320] p-3.5 space-y-2">
          <div className="font-semibold text-cyan-300">Newton&apos;s 2nd Law Equations</div>
          {fbd.equations.map((eq, i) => (
            <div key={i} className="font-mono text-slate-200 bg-[#090D16] px-2.5 py-1.5 rounded border border-slate-800/80">
              {eq}
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#0D1320] p-3.5 space-y-2">
          <div className="font-semibold text-emerald-300">Computed Force &amp; Motion Results</div>
          <div className="grid grid-cols-1 gap-1.5">
            {fbd.results.map((r, i) => (
              <div
                key={i}
                className="flex items-center justify-between bg-[#090D16] px-2.5 py-1.5 rounded border border-slate-800/80"
              >
                <span className="text-slate-400">{r.label}</span>
                <span className="font-mono font-bold text-slate-100">{r.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3-Column Understanding Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
        <div className="rounded-lg border border-slate-800 bg-[#0D1320] p-3">
          <div className="font-semibold text-slate-200 mb-1">Bodies</div>
          <ul className="space-y-0.5 text-slate-400">
            {fbd.understanding.bodies.map((b, i) => (
              <li key={i}>• {b}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#0D1320] p-3">
          <div className="font-semibold text-slate-200 mb-1">Environment &amp; Surface</div>
          <ul className="space-y-0.5 text-slate-400">
            {fbd.understanding.environment.map((e, i) => (
              <li key={i}>• {e}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#0D1320] p-3">
          <div className="font-semibold text-slate-200 mb-1">Forces &amp; Targets</div>
          <ul className="space-y-0.5 text-slate-400">
            {fbd.understanding.forcesIdentified.map((f, i) => (
              <li key={i}>• {f}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
