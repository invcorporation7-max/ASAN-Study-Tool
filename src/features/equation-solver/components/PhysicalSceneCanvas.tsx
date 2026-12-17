import React from 'react';
import type { AnalyzedPhysicalScene, ObjectSilhouette, SceneBadge } from '../engine/physicalSceneAnalyzer';
import { VisualizationFrame } from './VisualizationFrame';

interface PhysicalSceneCanvasProps {
  scene: AnalyzedPhysicalScene;
  simProgress?: number;
  selectedSymbol?: string | null;
  onSelectSymbol?: (sym: string) => void;
}

function renderGround(y: number) {
  const hatches = Array.from({ length: 28 }, (_, i) => 20 + i * 20);
  return (
    <g>
      <line x1="20" y1={y} x2="580" y2={y} stroke="#475569" strokeWidth="2" />
      {hatches.map((hx) => (
        <line
          key={hx}
          x1={hx}
          y1={y}
          x2={hx - 8}
          y2={y + 8}
          stroke="rgba(100,116,139,0.45)"
          strokeWidth="1.2"
        />
      ))}
    </g>
  );
}

function renderObjectBody(type: ObjectSilhouette, x: number, y: number, angleDeg = 0) {
  return (
    <g transform={`translate(${x}, ${y}) rotate(${-angleDeg})`}>
      {type === 'car' && (
        <g>
          <path d="M-28,0 L-24,-12 L-10,-20 L14,-20 L26,-10 L28,0 Z" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="1.4" />
          <rect x="-14" y="-17" width="12" height="7" rx="1" fill="#0f172a" />
          <rect x="2" y="-17" width="12" height="7" rx="1" fill="#0f172a" />
          <circle cx="-16" cy="2" r="6" fill="#1e293b" stroke="#94a3b8" strokeWidth="2" />
          <circle cx="16" cy="2" r="6" fill="#1e293b" stroke="#94a3b8" strokeWidth="2" />
        </g>
      )}
      {type === 'train' && (
        <g>
          <rect x="-44" y="-26" width="88" height="24" rx="4" fill="#334155" stroke="#38bdf8" strokeWidth="1.5" />
          <rect x="-36" y="-20" width="16" height="9" rx="1" fill="#0f172a" />
          <rect x="-12" y="-20" width="16" height="9" rx="1" fill="#0f172a" />
          <rect x="12" y="-20" width="16" height="9" rx="1" fill="#0f172a" />
          <circle cx="-28" cy="2" r="5" fill="#0f172a" stroke="#cbd5e1" strokeWidth="1.8" />
          <circle cx="0" cy="2" r="5" fill="#0f172a" stroke="#cbd5e1" strokeWidth="1.8" />
          <circle cx="28" cy="2" r="5" fill="#0f172a" stroke="#cbd5e1" strokeWidth="1.8" />
        </g>
      )}
      {type === 'bullet' && (
        <path d="M-18,-7 L6,-7 Q20,0 6,7 L-18,7 Z" fill="#fbbf24" stroke="#fef3c7" strokeWidth="1.2" />
      )}
      {type === 'ball' && (
        <circle cx="0" cy="-14" r="14" fill="url(#ues-sphere-grad)" stroke="#38bdf8" strokeWidth="1.4" />
      )}
      {type === 'particle' && (
        <g>
          <circle cx="0" cy="0" r="13" fill="rgba(167,139,250,0.25)" stroke="#a78bfa" strokeWidth="1.8" />
          <circle cx="0" cy="0" r="5" fill="#e9d5ff" />
          <text x="0" y="4" textAnchor="middle" fill="#0f172a" fontSize="10" fontWeight="bold">
            q
          </text>
        </g>
      )}
      {type === 'satellite' && (
        <g>
          <rect x="-24" y="-5" width="14" height="10" fill="#1d4ed8" stroke="#60a5fa" />
          <rect x="10" y="-5" width="14" height="10" fill="#1d4ed8" stroke="#60a5fa" />
          <rect x="-9" y="-9" width="18" height="18" rx="3" fill="#475569" stroke="#e2e8f0" />
        </g>
      )}
      {type === 'boat' && (
        <path d="M-24,-4 L24,-4 L16,10 L-16,10 Z" fill="#f59e0b" stroke="#fef3c7" strokeWidth="1.3" />
      )}
      {type === 'person' && (
        <g stroke="#e2e8f0" strokeWidth="2.2" fill="none">
          <circle cx="0" cy="-32" r="6" fill="#0ea5e9" />
          <line x1="0" y1="-26" x2="0" y2="-10" />
          <line x1="0" y1="-22" x2="-10" y2="-12" />
          <line x1="0" y1="-22" x2="10" y2="-14" />
          <line x1="0" y1="-10" x2="-8" y2="2" />
          <line x1="0" y1="-10" x2="8" y2="2" />
        </g>
      )}
      {type === 'disc' && (
        <g>
          <circle cx="0" cy="0" r="26" fill="rgba(56,189,248,0.16)" stroke="#38bdf8" strokeWidth="2.2" />
          <line x1="-24" y1="0" x2="24" y2="0" stroke="#94a3b8" strokeDasharray="3 3" />
          <line x1="0" y1="-24" x2="0" y2="24" stroke="#94a3b8" strokeDasharray="3 3" />
          <circle cx="0" cy="0" r="4" fill="#f8fafc" />
        </g>
      )}
      {type === 'rod' && (
        <g>
          <rect x="-46" y="-4" width="92" height="8" rx="3" fill="#64748b" stroke="#e2e8f0" strokeWidth="1.2" />
          <circle cx="-46" cy="0" r="4" fill="#fbbf24" />
        </g>
      )}
      {type === 'cylinder' && (
        <g>
          <rect x="-22" y="-32" width="44" height="32" rx="4" fill="rgba(34,211,238,0.12)" stroke="#38bdf8" strokeWidth="1.8" />
          <ellipse cx="0" cy="-32" rx="22" ry="5" fill="rgba(34,211,238,0.22)" stroke="#38bdf8" strokeWidth="1.4" />
        </g>
      )}
      {(type === 'block' || !['car', 'train', 'bullet', 'ball', 'particle', 'satellite', 'boat', 'person', 'disc', 'rod', 'cylinder'].includes(type)) && (
        <rect x="-24" y="-32" width="48" height="32" rx="4" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.8" />
      )}
    </g>
  );
}

export const PhysicalSceneCanvas: React.FC<PhysicalSceneCanvasProps> = ({
  scene,
  simProgress = 0.5,
  selectedSymbol,
  onSelectSymbol,
}) => {
  const renderBadge = (badge: SceneBadge | undefined, x: number, y: number) => {
    if (!badge) return null;
    const active = selectedSymbol === badge.symbol;
    const stroke = active
      ? '#c084fc'
      : badge.isTarget
        ? '#34d399'
        : badge.isSymbolic
          ? '#a78bfa'
          : '#22d3ee';
    const text = `${badge.symbol} = ${badge.value}`;
    const w = Math.max(76, text.length * 6.8 + 18);
    return (
      <g
        transform={`translate(${x - w / 2}, ${y - 13})`}
        onClick={() => onSelectSymbol?.(badge.symbol)}
        style={{ cursor: onSelectSymbol ? 'pointer' : 'default' }}
      >
        <rect
          x="0"
          y="0"
          width={w}
          height="24"
          rx="5"
          fill="#090D16"
          stroke={stroke}
          strokeWidth={active ? 2 : 1.2}
        />
        <text
          x={w / 2}
          y="15.5"
          textAnchor="middle"
          fill={badge.isTarget ? '#6ee7b7' : '#e2e8f0'}
          fontSize="10.5"
          fontWeight="600"
          fontFamily="monospace"
        >
          {text}
        </text>
      </g>
    );
  };

  const b = scene.badges;
  const pList = Object.values(b);
  const firstOf = (...keys: string[]): SceneBadge | undefined => {
    for (const k of keys) {
      if (b[k]) return b[k];
    }
    return undefined;
  };

  const p = Math.max(0, Math.min(1, simProgress));

  return (
    <VisualizationFrame
      title={scene.title}
      subtitle={scene.conditionSummary}
      exportName={`scene-${scene.kind}`}
    >
      <svg viewBox="0 0 600 360" className="w-full h-auto max-h-[390px] select-none">
        <defs>
          <radialGradient id="ues-sphere-grad" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#7dd3fc" />
            <stop offset="100%" stopColor="#0369a1" />
          </radialGradient>
          <marker id="sc-arr-cyan" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L7,3 L0,6 Z" fill="#22d3ee" />
          </marker>
          <marker id="sc-arr-amber" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L7,3 L0,6 Z" fill="#fbbf24" />
          </marker>
          <marker id="sc-arr-rose" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L7,3 L0,6 Z" fill="#f43f5e" />
          </marker>
        </defs>

        {/* Scene Title Overlay */}
        <text x="18" y="24" fill="#94a3b8" fontSize="10" fontFamily="monospace">
          ENTITY: {scene.objectLabel.toUpperCase()}
        </text>

        {/* OPTICS RAY */}
        {scene.kind === 'optics-ray' && (
          <g>
            <line x1="30" y1="185" x2="570" y2="185" stroke="#475569" strokeDasharray="5 4" />
            <ellipse cx="300" cy="185" rx="9" ry="82" fill="rgba(56,189,248,0.18)" stroke="#38bdf8" strokeWidth="2" />
            <circle cx="220" cy="185" r="3" fill="#fbbf24" />
            <text x="220" y="202" textAnchor="middle" fill="#fbbf24" fontSize="10">F</text>
            <circle cx="380" cy="185" r="3" fill="#fbbf24" />
            <text x="380" y="202" textAnchor="middle" fill="#fbbf24" fontSize="10">F′</text>
            {/* Object arrow */}
            <line x1="140" y1="185" x2="140" y2="132" stroke="#22d3ee" strokeWidth="2.5" markerEnd="url(#sc-arr-cyan)" />
            {/* Chief Rays */}
            <polyline points="140,132 300,132 455,236" fill="none" stroke="#34d399" strokeWidth="1.5" />
            <polyline points="140,132 300,185 455,236" fill="none" stroke="#fbbf24" strokeWidth="1.5" />
            {/* Image arrow */}
            <line x1="455" y1="185" x2="455" y2="234" stroke="#f43f5e" strokeWidth="2.5" markerEnd="url(#sc-arr-rose)" />
            {scene.meta.imageNature && (
              <text x="300" y="295" textAnchor="middle" fill="#cbd5e1" fontSize="11" fontFamily="monospace">
                {scene.meta.imageNature}
              </text>
            )}
            {renderBadge(firstOf('u_obj', 'u'), 140, 102)}
            {renderBadge(firstOf('f_lens', 'f'), 300, 82)}
            {renderBadge(firstOf('v_img', 'v'), 455, 260)}
          </g>
        )}

        {/* THERMO GAS PISTON */}
        {scene.kind === 'thermo-gas' && (
          <g>
            {renderGround(290)}
            <rect x="200" y="120" width="200" height="170" fill="rgba(15,23,42,0.7)" stroke="#64748b" strokeWidth="3" />
            {/* Moving Piston Head */}
            <rect x="203" y={145 + (1 - p) * 55} width="194" height="14" fill="#38bdf8" />
            <line x1="300" y1="80" x2="300" y2={145 + (1 - p) * 55} stroke="#94a3b8" strokeWidth="8" />
            {/* Gas molecules */}
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <circle
                key={i}
                cx={230 + ((i * 29 + p * 40) % 140)}
                cy={215 + ((i * 19) % 55)}
                r="4"
                fill="#22d3ee"
                opacity="0.7"
              />
            ))}
            {renderBadge(firstOf('n', 'T'), 110, 160)}
            {renderBadge(firstOf('P', 'V'), 490, 160)}
            {renderBadge(firstOf('W', 'Q'), 300, 62)}
          </g>
        )}

        {/* GRAVITATION ORBIT */}
        {scene.kind === 'gravitation-orbit' && (
          <g>
            <ellipse cx="300" cy="180" rx="165" ry="95" fill="none" stroke="rgba(56,189,248,0.4)" strokeDasharray="6 4" strokeWidth="1.5" />
            <circle cx="300" cy="180" r="34" fill="url(#ues-sphere-grad)" stroke="#38bdf8" strokeWidth="2" />
            <text x="300" y="184" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="bold">Planet M</text>
            {(() => {
              const ang = p * Math.PI * 2;
              const sx = 300 + 165 * Math.cos(ang);
              const sy = 180 + 95 * Math.sin(ang);
              return (
                <g>
                  <line x1="300" y1="180" x2={sx} y2={sy} stroke="rgba(244,63,94,0.6)" strokeDasharray="3 3" />
                  {renderObjectBody('satellite', sx, sy, 0)}
                </g>
              );
            })()}
            {renderBadge(firstOf('r', 'M'), 120, 110)}
            {renderBadge(firstOf('v_o', 'v', 'T'), 475, 110)}
          </g>
        )}

        {/* SPRING SHM */}
        {scene.kind === 'spring-shm' && (
          <g>
            {renderGround(240)}
            <rect x="70" y="140" width="14" height="100" fill="#475569" />
            {(() => {
              const bx = 260 + Math.sin(p * Math.PI * 2) * 85;
              const coils = 10;
              const pts: string[] = ['84,218'];
              for (let i = 1; i < coils; i++) {
                const cx = 84 + ((bx - 24 - 84) * i) / coils;
                const cy = i % 2 === 0 ? 208 : 228;
                pts.push(`${cx},${cy}`);
              }
              pts.push(`${bx - 24},218`);
              return (
                <g>
                  <polyline points={pts.join(' ')} fill="none" stroke="#94a3b8" strokeWidth="2.5" />
                  {renderObjectBody('block', bx, 238, 0)}
                </g>
              );
            })()}
            {renderBadge(firstOf('m', 'k'), 160, 120)}
            {renderBadge(firstOf('omega', 'T', 'A'), 420, 120)}
          </g>
        )}

        {/* PENDULUM */}
        {scene.kind === 'pendulum' && (
          <g>
            <line x1="200" y1="50" x2="400" y2="50" stroke="#64748b" strokeWidth="4" />
            {(() => {
              const theta = 0.45 * Math.cos(p * Math.PI * 2);
              const len = 160;
              const bx = 300 + len * Math.sin(theta);
              const by = 50 + len * Math.cos(theta);
              return (
                <g>
                  <line x1="300" y1="50" x2="300" y2="225" stroke="rgba(148,163,184,0.3)" strokeDasharray="4 4" />
                  <line x1="300" y1="50" x2={bx} y2={by} stroke="#cbd5e1" strokeWidth="2" />
                  {renderObjectBody('ball', bx, by + 14, 0)}
                </g>
              );
            })()}
            {renderBadge(firstOf('L', 'g'), 160, 145)}
            {renderBadge(firstOf('T', 'theta'), 445, 145)}
          </g>
        )}

        {/* YDSE WAVE */}
        {scene.kind === 'wave-ydse' && (
          <g>
            <line x1="180" y1="60" x2="180" y2="145" stroke="#64748b" strokeWidth="5" />
            <line x1="180" y1="160" x2="180" y2="205" stroke="#64748b" strokeWidth="5" />
            <line x1="180" y1="220" x2="180" y2="300" stroke="#64748b" strokeWidth="5" />
            <line x1="460" y1="60" x2="460" y2="300" stroke="#38bdf8" strokeWidth="4" />
            <line x1="180" y1="152" x2="460" y2="180" stroke="#22d3ee" strokeWidth="1.5" />
            <line x1="180" y1="212" x2="460" y2="180" stroke="#fbbf24" strokeWidth="1.5" />
            <text x="160" y="156" fill="#22d3ee" fontSize="10">S₁</text>
            <text x="160" y="216" fill="#fbbf24" fontSize="10">S₂</text>
            {renderBadge(firstOf('d_slit', 'lambda'), 160, 290)}
            {renderBadge(firstOf('D_screen', 'beta'), 320, 82)}
          </g>
        )}

        {/* MAGNETISM / SOLENOID */}
        {scene.kind === 'magnetism-field' && (
          <g>
            {scene.meta.isSolenoid ? (
              <g>
                {Array.from({ length: 8 }, (_, i) => (
                  <ellipse
                    key={i}
                    cx={160 + i * 38}
                    cy="180"
                    rx="14"
                    ry="52"
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="2.5"
                  />
                ))}
                <line x1="120" y1="180" x2="480" y2="180" stroke="#22d3ee" strokeWidth="2.5" markerEnd="url(#sc-arr-cyan)" />
              </g>
            ) : (
              <g>
                {Array.from({ length: 5 }, (_, r) =>
                  Array.from({ length: 9 }, (_, c) => (
                    <text key={`${r}-${c}`} x={130 + c * 42} y={95 + r * 42} fill="rgba(56,189,248,0.4)" fontSize="13">
                      ×
                    </text>
                  ))
                )}
                <circle cx="300" cy="180" r="68" fill="none" stroke="#a78bfa" strokeWidth="2" strokeDasharray="5 4" />
                {renderObjectBody('particle', 300 + 68 * Math.cos(p * Math.PI * 2), 180 + 68 * Math.sin(p * Math.PI * 2), 0)}
              </g>
            )}
            {renderBadge(firstOf('B', 'I'), 160, 72)}
            {renderBadge(firstOf('r', 'v', 'q'), 440, 72)}
          </g>
        )}

        {/* FLUID PIPE */}
        {scene.kind === 'fluid-pipe' && (
          <g>
            <path d="M80,120 L220,120 L280,152 L340,152 L400,120 L520,120" fill="none" stroke="#38bdf8" strokeWidth="3" />
            <path d="M80,240 L220,240 L280,208 L340,208 L400,240 L520,240" fill="none" stroke="#38bdf8" strokeWidth="3" />
            <line x1="110" y1="180" x2="210" y2="180" stroke="#22d3ee" strokeWidth="2" markerEnd="url(#sc-arr-cyan)" />
            <line x1="275" y1="180" x2="355" y2="180" stroke="#fbbf24" strokeWidth="2.5" markerEnd="url(#sc-arr-amber)" />
            {renderBadge(firstOf('A1', 'v1', 'P1'), 150, 90)}
            {renderBadge(firstOf('A2', 'v2', 'P2'), 310, 90)}
          </g>
        )}

        {/* GALVANIC CELL */}
        {scene.kind === 'galvanic-cell' && (
          <g>
            <rect x="110" y="140" width="120" height="130" rx="4" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" strokeWidth="2" />
            <rect x="370" y="140" width="120" height="130" rx="4" fill="rgba(16,185,129,0.12)" stroke="#34d399" strokeWidth="2" />
            <path d="M205,175 L205,110 L395,110 L395,175" fill="none" stroke="#cbd5e1" strokeWidth="14" strokeLinecap="round" />
            <circle cx="300" cy="70" r="18" fill="#090D16" stroke="#fbbf24" strokeWidth="2" />
            <text x="300" y="74" textAnchor="middle" fill="#fbbf24" fontSize="11" fontWeight="bold">V</text>
            <line x1="150" y1="120" x2="150" y2="245" stroke="#94a3b8" strokeWidth="8" />
            <line x1="450" y1="120" x2="450" y2="245" stroke="#fb923c" strokeWidth="8" />
            {renderBadge(firstOf('E_cell', 'E0_cell', 'pH'), 300, 295)}
          </g>
        )}

        {/* HORIZONTAL MOTION / KINEMATICS / GENERAL OBJECT FALLBACK */}
        {![
          'optics-ray',
          'thermo-gas',
          'gravitation-orbit',
          'spring-shm',
          'pendulum',
          'wave-ydse',
          'magnetism-field',
          'fluid-pipe',
          'galvanic-cell',
        ].includes(scene.kind) && (
          <g>
            {renderGround(245)}
            {(() => {
              const ox = 120 + p * 310;
              return (
                <g>
                  {renderObjectBody(scene.objectType, ox, 243, 0)}
                  <line
                    x1={ox + 28}
                    y1={215}
                    x2={ox + 92}
                    y2={215}
                    stroke="#22d3ee"
                    strokeWidth="2.5"
                    markerEnd="url(#sc-arr-cyan)"
                  />
                  {scene.meta.isBraking && (
                    <line
                      x1={ox - 28}
                      y1={215}
                      x2={ox - 82}
                      y2={215}
                      stroke="#f43f5e"
                      strokeWidth="2.2"
                      markerEnd="url(#sc-arr-rose)"
                    />
                  )}
                </g>
              );
            })()}
            {/* Distance bracket */}
            <line x1="120" y1="278" x2="430" y2="278" stroke="#64748b" strokeDasharray="4 3" />
            {renderBadge(pList[0], 140, 112)}
            {renderBadge(pList[1], 300, 112)}
            {renderBadge(pList[2], 460, 112)}
          </g>
        )}

        {/* Unplaced Parameters Dock (Bottom) */}
        {scene.unplacedParams.length > 0 && (
          <g>
            <rect
              x="16"
              y="314"
              width="568"
              height="36"
              rx="6"
              fill="rgba(9,13,22,0.9)"
              stroke="#1e293b"
            />
            {scene.unplacedParams.map((up, idx) =>
              renderBadge(up, 96 + idx * 136, 332)
            )}
          </g>
        )}
      </svg>
    </VisualizationFrame>
  );
};
