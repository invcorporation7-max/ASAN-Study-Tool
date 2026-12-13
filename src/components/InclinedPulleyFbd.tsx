import React, { useState } from 'react';

export interface InclinedPulleyProps {
  initialTheta?: number;
  initialDeltaS?: number;
  initialM1?: number;
  initialM2?: number;
  initialMu?: number;
  initialShowResolved?: boolean;
  className?: string;
}

export const InclinedPulleyFbd: React.FC<InclinedPulleyProps> = ({
  initialTheta = 32,
  initialDeltaS = 0,
  initialM1 = 5,
  initialM2 = 4,
  initialMu = 0.2,
  initialShowResolved = true,
  className = '',
}) => {
  const [theta, setTheta] = useState(initialTheta);
  const [deltaS, setDeltaS] = useState(initialDeltaS);
  const [m1, setM1] = useState(initialM1);
  const [m2, setM2] = useState(initialM2);
  const [mu, setMu] = useState(initialMu);
  const [showResolved, setShowResolved] = useState(initialShowResolved);

  // Constants & conversions
  const g = 9.8;
  const rad = (theta * Math.PI) / 180;
  const sinT = Math.sin(rad);
  const cosT = Math.cos(rad);
  const tanT = Math.tan(rad);

  // Exact Wedge Geometry:
  // Right-angled wedge from bottom-left (20, 174) to bottom-right (152, 174) and apex (152, apexY)
  // apexY = 174 - clamp(132 * tan(θ), 46, 138)
  const run = 132;
  const rawH = run * tanT;
  const wedgeH = Math.max(46, Math.min(138, rawH));
  const apexY = 174 - wedgeH;

  // Exact Slope & Normal Unit Vectors:
  // Up-slope unit vector: u = (run / L, -wedgeH / L)
  // Outward normal unit vector (perpendicular to slope): n = (uy, -ux) (points up-left)
  const L = Math.hypot(run, wedgeH);
  const ux = run / L;
  const uy = -wedgeH / L;
  const nx = uy;
  const ny = -ux;

  // Block m1 Aligned Flush to Slope:
  // Place block center at contact + n * (m1H / 2) where contact = bottomLeft + u * sCenter,
  // and rotate rectangle by -θ degrees around its center (m1Cx, m1Cy)
  const m1W = 24;
  const m1H = 14;
  const sCenterBase = L * 0.48;
  const sCenter = Math.max(16, Math.min(L - 26, sCenterBase + deltaS));
  const contactX = 20 + ux * sCenter;
  const contactY = 174 + uy * sCenter;
  const m1Cx = contactX + nx * (m1H / 2);
  const m1Cy = contactY + ny * (m1H / 2);

  // Front-center of m1 (for string tangent Segment 1)
  const m1FrontX = m1Cx + ux * (m1W / 2);
  const m1FrontY = m1Cy + uy * (m1W / 2);

  // Apex Pulley & Inextensible String Coupling:
  // Mount frictionless pulley wheel (r = 9.5) on bracket slightly above-right of wedge apex (158, apexY - 6)
  const pulleyX = 158;
  const pulleyY = apexY - 6;
  const r = 9.5;

  // String Segment 1: strictly tangent from front-center of m1 to top-left tangent of pulley (pulleyCenter + n * r)
  const pulleyTanX = pulleyX + nx * r;
  const pulleyTanY = pulleyY + ny * r;

  // String Segment 2: strictly vertical downward from right rim (pulleyX + r, pulleyY) to top-center of hanging block m2
  const pulleyRightX = pulleyX + r;
  const pulleyRightY = pulleyY;

  // Hanging block m2:
  const m2W = 18;
  const m2H = 18;
  const drop0 = (apexY - 6) + 36;
  const m2TopY = Math.max(apexY + 8, Math.min(174 - m2H, drop0 + deltaS));
  const m2TopX = pulleyRightX;
  const m2Cx = m2TopX;
  const m2Cy = m2TopY + m2H / 2;

  // Pulley spoke rotation angle: deltaS / r (in degrees)
  const spokeAngle = (deltaS / r) * (180 / Math.PI);

  // Live computed physics
  const N = m1 * g * cosT;
  const w1Par = m1 * g * sinT;
  const w2 = m2 * g;
  const fMax = mu * N;
  const netDrive = w2 - w1Par;

  let accel = 0;
  let tension = 0;
  let direction = 'Static Equilibrium';
  let fDir = 0; // 0 = static, 1 = along +u (opposing downward), -1 = along -u (opposing upward)

  if (Math.abs(netDrive) <= fMax) {
    accel = 0;
    tension = w2;
    direction = 'Static Equilibrium (at rest)';
    fDir = netDrive > 0 ? -1 : netDrive < 0 ? 1 : 0;
  } else if (netDrive > fMax) {
    // m1 moves up slope, m2 moves down
    accel = ((m2 - m1 * (sinT + mu * cosT)) * g) / (m1 + m2);
    tension = m2 * (g - accel);
    direction = 'm₁ up / m₂ down';
    fDir = -1; // friction opposes up motion, points along -u
  } else {
    // m1 moves down slope, m2 moves up
    accel = ((m1 * (sinT - mu * cosT) - m2) * g) / (m1 + m2);
    tension = m2 * (g + accel);
    direction = 'm₁ down / m₂ up';
    fDir = 1; // friction opposes down motion, points along +u
  }

  // Force vector arrow lengths
  const lenN = 24;
  const lenT = 24;
  const lenW1 = 28;
  const lenW1Cos = lenW1 * cosT;
  const lenW1Sin = lenW1 * sinT;
  const lenF = 18;

  const lenM2T = 22;
  const lenM2W = 24;

  return (
    <div className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3.5 ${className}`}>
      {/* Live Computed Physics Banner */}
      <div className="rounded-lg border border-sky-200 dark:border-sky-800/70 bg-sky-50/70 dark:bg-sky-950/40 p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-mono text-slate-900 dark:text-slate-100 font-semibold space-x-3">
            <span>
              a = <strong className="text-sky-600 dark:text-cyan-400">{accel.toFixed(2)}</strong> m/s²
            </span>
            <span>·</span>
            <span>
              T = <strong className="text-blue-600 dark:text-blue-400">{tension.toFixed(2)}</strong> N
            </span>
            <span>·</span>
            <span>
              N = <strong className="text-emerald-600 dark:text-emerald-400">{N.toFixed(2)}</strong> N
            </span>
          </div>
          <div className="text-[11px] font-bold font-mono px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-sky-300 dark:border-sky-700 text-sky-800 dark:text-cyan-300">
            Motion: {direction}
          </div>
        </div>
      </div>

      {/* Interactive SVG Inclined-Pulley FBD */}
      <div className="flex justify-center bg-slate-50 dark:bg-slate-950 rounded-xl p-2 border border-slate-200/70 dark:border-slate-800">
        <svg
          viewBox="0 0 200 200"
          className="w-full max-w-[360px] h-auto overflow-visible select-none"
        >
          <defs>
            {/* Arrowheads for Color-Coded Force Vectors */}
            <marker id="fbd-arr-emerald" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#10b981" />
            </marker>
            <marker id="fbd-arr-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#3b82f6" />
            </marker>
            <marker id="fbd-arr-slate" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#334155" />
            </marker>
            <marker id="fbd-arr-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#ef4444" />
            </marker>
            <marker id="fbd-arr-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#f59e0b" />
            </marker>
          </defs>

          {/* Ground baseline */}
          <line x1="8" y1="174" x2="192" y2="174" stroke="#94a3b8" strokeWidth="1" strokeDasharray="3 3" />

          {/* Wedge Geometry: Right-angled wedge from (20, 174) to (152, 174) and apex (152, apexY) */}
          <polygon
            points={`20,174 152,174 152,${apexY}`}
            fill="rgba(56, 189, 248, 0.12)"
            stroke="#0284c7"
            strokeWidth="1.6"
          />

          {/* 90° square marker at bottom-right corner (152, 174) */}
          <path
            d="M 142 174 L 142 164 L 152 164"
            fill="none"
            stroke="#64748b"
            strokeWidth="1"
          />

          {/* Crisp angle arc θ at bottom-left corner (20, 174) */}
          <path
            d={`M ${20 + 26} 174 A 26 26 0 0 0 ${20 + ux * 26} ${174 + uy * 26}`}
            fill="none"
            stroke="#f59e0b"
            strokeWidth="1.2"
          />
          <text
            x={20 + 29}
            y={174 - 4}
            fontSize="8"
            fill="#d97706"
            fontWeight="bold"
            fontFamily="monospace"
          >
            θ={Math.round(theta)}°
          </text>

          {/* Pulley mount bracket from apex (152, apexY) to (158, apexY - 6) */}
          <line
            x1="152"
            y1={apexY}
            x2={pulleyX}
            y2={pulleyY}
            stroke="#64748b"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Frictionless pulley wheel (r = 9.5) */}
          <circle
            cx={pulleyX}
            cy={pulleyY}
            r={r}
            fill="#f8fafc"
            stroke="#334155"
            strokeWidth="1.4"
          />
          {/* Rotating pulley spokes (by spokeAngle = deltaS / r) */}
          <g transform={`rotate(${spokeAngle}, ${pulleyX}, ${pulleyY})`}>
            <line x1={pulleyX - r + 1} y1={pulleyY} x2={pulleyX + r - 1} y2={pulleyY} stroke="#94a3b8" strokeWidth="1" />
            <line x1={pulleyX} y1={pulleyY - r + 1} x2={pulleyX} y2={pulleyY + r - 1} stroke="#94a3b8" strokeWidth="1" />
          </g>
          {/* Axle pin */}
          <circle cx={pulleyX} cy={pulleyY} r="1.8" fill="#0284c7" />

          {/* Inextensible String Coupling:
              Segment 1: from front-center of m1 to top-left tangent of pulley (pulleyCenter + n * r)
              Segment 2: vertical downward from right rim (pulleyX + r, pulleyY) to top-center of m2 */}
          <line
            x1={m1FrontX}
            y1={m1FrontY}
            x2={pulleyTanX}
            y2={pulleyTanY}
            stroke="#0f172a"
            strokeWidth="1.4"
          />
          <path
            d={`M ${pulleyTanX} ${pulleyTanY} A ${r} ${r} 0 0 1 ${pulleyRightX} ${pulleyRightY}`}
            fill="none"
            stroke="#0f172a"
            strokeWidth="1.4"
          />
          <line
            x1={pulleyRightX}
            y1={pulleyRightY}
            x2={m2TopX}
            y2={m2TopY}
            stroke="#0f172a"
            strokeWidth="1.4"
          />

          {/* Block m1 Aligned Flush to Slope:
              Rotated by -θ around its center (m1Cx, m1Cy) */}
          <g transform={`rotate(${-theta}, ${m1Cx}, ${m1Cy})`}>
            <rect
              x={m1Cx - m1W / 2}
              y={m1Cy - m1H / 2}
              width={m1W}
              height={m1H}
              rx="2"
              fill="rgba(37, 99, 235, 0.2)"
              stroke="#2563eb"
              strokeWidth="1.5"
            />
            <text
              x={m1Cx}
              y={m1Cy + 2.5}
              textAnchor="middle"
              fontSize="7"
              fontWeight="bold"
              fill="#1e40af"
              fontFamily="monospace"
            >
              m₁={m1}k
            </text>
          </g>

          {/* Hanging Block m2 */}
          <rect
            x={m2TopX - m2W / 2}
            y={m2TopY}
            width={m2W}
            height={m2H}
            rx="2"
            fill="rgba(239, 68, 68, 0.18)"
            stroke="#dc2626"
            strokeWidth="1.5"
          />
          <text
            x={m2Cx}
            y={m2Cy + 2.5}
            textAnchor="middle"
            fontSize="7"
            fontWeight="bold"
            fill="#b91c1c"
            fontFamily="monospace"
          >
            m₂={m2}k
          </text>

          {/* Force Vectors on Block m1 (origin at m1Cx, m1Cy) */}
          {/* 1. Normal N (emerald, along +n) */}
          <line
            x1={m1Cx}
            y1={m1Cy}
            x2={m1Cx + nx * lenN}
            y2={m1Cy + ny * lenN}
            stroke="#10b981"
            strokeWidth="1.5"
            markerEnd="url(#fbd-arr-emerald)"
          />
          <text
            x={m1Cx + nx * (lenN + 6)}
            y={m1Cy + ny * (lenN + 6)}
            fontSize="7.5"
            fill="#059669"
            fontWeight="bold"
            fontFamily="monospace"
            textAnchor="middle"
          >
            N
          </text>

          {/* 2. Tension T (blue, along +u) */}
          <line
            x1={m1Cx}
            y1={m1Cy}
            x2={m1Cx + ux * lenT}
            y2={m1Cy + uy * lenT}
            stroke="#3b82f6"
            strokeWidth="1.5"
            markerEnd="url(#fbd-arr-blue)"
          />
          <text
            x={m1Cx + ux * (lenT + 5) + nx * 4}
            y={m1Cy + uy * (lenT + 5) + ny * 4}
            fontSize="7.5"
            fill="#2563eb"
            fontWeight="bold"
            fontFamily="monospace"
          >
            T
          </text>

          {/* 3. Weight m1g (dark slate, straight down (0, +1)) */}
          <line
            x1={m1Cx}
            y1={m1Cy}
            x2={m1Cx}
            y2={m1Cy + lenW1}
            stroke="#334155"
            strokeWidth="1.5"
            markerEnd="url(#fbd-arr-slate)"
          />
          <text
            x={m1Cx + 3}
            y={m1Cy + lenW1 + 7}
            fontSize="7"
            fill="#334155"
            fontWeight="bold"
            fontFamily="monospace"
          >
            m₁g
          </text>

          {/* 4. Dashed resolved components: m1g cosθ (along -n) and m1g sinθ (along -u) */}
          {showResolved && (
            <>
              {/* m1g cosθ (along -n) */}
              <line
                x1={m1Cx}
                y1={m1Cy}
                x2={m1Cx - nx * lenW1Cos}
                y2={m1Cy - ny * lenW1Cos}
                stroke="#64748b"
                strokeWidth="1.2"
                strokeDasharray="2 2"
                markerEnd="url(#fbd-arr-slate)"
              />
              <text
                x={m1Cx - nx * (lenW1Cos + 4)}
                y={m1Cy - ny * (lenW1Cos + 4)}
                fontSize="6"
                fill="#475569"
                fontFamily="monospace"
              >
                m₁g cosθ
              </text>

              {/* m1g sinθ (along -u, red) */}
              <line
                x1={m1Cx}
                y1={m1Cy}
                x2={m1Cx - ux * lenW1Sin}
                y2={m1Cy - uy * lenW1Sin}
                stroke="#ef4444"
                strokeWidth="1.2"
                strokeDasharray="2 2"
                markerEnd="url(#fbd-arr-red)"
              />
              <text
                x={m1Cx - ux * (lenW1Sin + 4)}
                y={m1Cy - uy * (lenW1Sin + 4)}
                fontSize="6"
                fill="#dc2626"
                fontFamily="monospace"
              >
                m₁g sinθ
              </text>
            </>
          )}

          {/* 5. Friction f = μN (amber, opposing impending motion along ±u) */}
          {fDir !== 0 && (
            <>
              <line
                x1={m1Cx}
                y1={m1Cy}
                x2={m1Cx + (fDir > 0 ? ux : -ux) * lenF}
                y2={m1Cy + (fDir > 0 ? uy : -uy) * lenF}
                stroke="#f59e0b"
                strokeWidth="1.5"
                markerEnd="url(#fbd-arr-amber)"
              />
              <text
                x={m1Cx + (fDir > 0 ? ux : -ux) * (lenF + 5) + nx * 5}
                y={m1Cy + (fDir > 0 ? uy : -uy) * (lenF + 5) + ny * 5}
                fontSize="6.5"
                fill="#d97706"
                fontWeight="bold"
                fontFamily="monospace"
              >
                f=μN
              </text>
            </>
          )}

          {/* Force Vectors on Block m2 (origin at m2Cx, m2Cy) */}
          {/* Tension T (blue, straight up) */}
          <line
            x1={m2Cx}
            y1={m2Cy}
            x2={m2Cx}
            y2={m2Cy - lenM2T}
            stroke="#3b82f6"
            strokeWidth="1.5"
            markerEnd="url(#fbd-arr-blue)"
          />
          <text
            x={m2Cx + 4}
            y={m2Cy - lenM2T + 4}
            fontSize="7"
            fill="#2563eb"
            fontWeight="bold"
            fontFamily="monospace"
          >
            T
          </text>

          {/* Weight m2g (red, straight down) */}
          <line
            x1={m2Cx}
            y1={m2Cy}
            x2={m2Cx}
            y2={m2Cy + lenM2W}
            stroke="#ef4444"
            strokeWidth="1.5"
            markerEnd="url(#fbd-arr-red)"
          />
          <text
            x={m2Cx + 4}
            y={m2Cy + lenM2W}
            fontSize="7"
            fill="#dc2626"
            fontWeight="bold"
            fontFamily="monospace"
          >
            m₂g
          </text>
        </svg>
      </div>

      {/* Editable Setup Sliders & Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
        {/* Incline Angle θ (15°–60°) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Incline Angle θ</span>
            <span className="font-mono text-slate-500">{theta}°</span>
          </div>
          <input
            type="range"
            min="15"
            max="60"
            step="1"
            value={theta}
            onChange={(e) => setTheta(Number(e.target.value))}
            className="w-full accent-blue-600 cursor-pointer"
          />
        </div>

        {/* Pulley String Position Δs (-30 to +30 px) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-300">String Slide Δs</span>
            <span className="font-mono text-slate-500">{deltaS > 0 ? `+${deltaS}` : deltaS} px</span>
          </div>
          <input
            type="range"
            min="-30"
            max="30"
            step="1"
            value={deltaS}
            onChange={(e) => setDeltaS(Number(e.target.value))}
            className="w-full accent-blue-600 cursor-pointer"
          />
        </div>

        {/* Mass m1 (1–20 kg) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Mass m₁</span>
            <span className="font-mono text-slate-500">{m1} kg</span>
          </div>
          <input
            type="range"
            min="1"
            max="20"
            step="0.5"
            value={m1}
            onChange={(e) => setM1(Number(e.target.value))}
            className="w-full accent-blue-600 cursor-pointer"
          />
        </div>

        {/* Mass m2 (1–20 kg) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Mass m₂</span>
            <span className="font-mono text-slate-500">{m2} kg</span>
          </div>
          <input
            type="range"
            min="1"
            max="20"
            step="0.5"
            value={m2}
            onChange={(e) => setM2(Number(e.target.value))}
            className="w-full accent-blue-600 cursor-pointer"
          />
        </div>

        {/* Friction Coefficient μ (0–0.8) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Friction Coeff μ</span>
            <span className="font-mono text-slate-500">{mu.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min="0"
            max="0.8"
            step="0.05"
            value={mu}
            onChange={(e) => setMu(Number(e.target.value))}
            className="w-full accent-blue-600 cursor-pointer"
          />
        </div>

        {/* Show Resolved Components Toggle */}
        <div className="flex items-center justify-between pt-3">
          <label className="flex items-center gap-2 cursor-pointer select-none text-[11px] font-semibold text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={showResolved}
              onChange={(e) => setShowResolved(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            Show Resolved Components (m₁g cosθ, m₁g sinθ)
          </label>
        </div>
      </div>
    </div>
  );
};
