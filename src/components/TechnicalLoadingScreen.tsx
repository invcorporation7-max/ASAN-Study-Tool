import React, { useEffect, useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import { loadBootVisualPrefs } from '../lib/localWorkspaceStore';
import type { LoadingScreenStyle, TransitionEffectStyle } from '../types';

export interface TechnicalLoadingScreenProps {
  children?: React.ReactNode;
  styleVariant?: LoadingScreenStyle | string;
  primaryColor?: string;
  secondaryColor?: string;
  gatewayMode?: boolean;
  transitionEffect?: TransitionEffectStyle | string;
  phase?: 'entering' | 'opening' | 'exiting';
  statusLabel?: string;
  compactPreview?: boolean;
}

const CX = 220;
const CY = 220;

function polar(r: number, deg: number): { x: number; y: number } {
  const rad = ((deg - 90) * Math.PI) / 180;
  return {
    x: Number((CX + r * Math.cos(rad)).toFixed(2)),
    y: Number((CY + r * Math.sin(rad)).toFixed(2)),
  };
}

function arcPath(r: number, startDeg: number, endDeg: number): string {
  const start = polar(r, startDeg);
  const end = polar(r, endDeg);
  const largeArc = endDeg - startDeg <= 180 ? 0 : 1;
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

function validHex(hex?: string): string {
  if (!hex) return '';
  const clean = hex.trim();
  return /^#[0-9a-f]{6}$/i.test(clean) ? clean : '';
}

function hexToAlpha(hex: string, alpha: number): string {
  const clean = validHex(hex);
  if (!clean) return `rgba(56, 189, 248, ${alpha})`;
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const TechnicalLoadingScreen: React.FC<TechnicalLoadingScreenProps> = ({
  children,
  styleVariant,
  primaryColor,
  secondaryColor,
  gatewayMode = false,
  transitionEffect = 'gateway-zoom',
  phase = 'entering',
  statusLabel,
  compactPreview = false,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [dotCount, setDotCount] = useState<1 | 2 | 3>(1);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setDotCount((prev) => (prev === 1 ? 2 : prev === 2 ? 3 : 1));
    }, 360);
    return () => window.clearInterval(timer);
  }, []);

  const dots = '.'.repeat(dotCount);
  const bootPrefs = !compactPreview && !styleVariant ? loadBootVisualPrefs() : {};
  const resolvedStyle = (
    (styleVariant || bootPrefs.loadingScreenStyle || 'tech-circles').toLowerCase()
  ) as LoadingScreenStyle;

  const customPrimary =
    validHex(primaryColor) ||
    validHex(bootPrefs.loadingEffectColor) ||
    validHex(bootPrefs.visualEffectColor);
  const customSecondary =
    validHex(secondaryColor) ||
    validHex(bootPrefs.loadingEffectSecondaryColor) ||
    validHex(bootPrefs.visualEffectSecondaryColor) ||
    customPrimary;

  // Theme-adaptive color tokens with optional custom color accents
  const bgHex = isDark ? '#020617' : '#FFFFFF';
  const ringDark = customPrimary || (isDark ? '#7DD3FC' : '#172554');
  const ringPrimary = customPrimary || (isDark ? '#BAE6FD' : '#1E3A8A');
  const ringMid = customSecondary || (isDark ? '#38BDF8' : '#1D4ED8');
  const ringSoft = customSecondary || (isDark ? '#E0F2FE' : '#3B82F6');
  const cutoutFill = bgHex;

  // Precomputed Tech-Circles Geometry
  const outerTicks = Array.from({ length: 96 }, (_, i) => {
    const deg = (i * 360) / 96;
    const isMajor = i % 4 === 0;
    const isMedium = i % 2 === 0;
    const r1 = 187;
    const r2 = isMajor ? 206 : isMedium ? 199 : 194;
    const p1 = polar(r1, deg);
    const p2 = polar(r2, deg);
    return { i, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, isMajor };
  });

  const rightCollarHoles = [-24, -10, 4, 18, 32].map((deg) => polar(169, deg));
  const leftCollarHoles = [164, 180, 196].map((deg) => polar(169, deg));

  const bracketNodes = [25, 115, 205, 295].map((deg) => ({
    deg,
    pos: polar(147, deg),
  }));

  const microDots = Array.from({ length: 64 }, (_, i) => {
    const pos = polar(132, (i * 360) / 64);
    return { i, cx: pos.x, cy: pos.y };
  });

  const innerTicks = Array.from({ length: 60 }, (_, i) => {
    const deg = (i * 360) / 60;
    const p1 = polar(108, deg);
    const p2 = polar(i % 5 === 0 ? 119 : 116, deg);
    return { i, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, major: i % 5 === 0 };
  });

  const hexVertices = (r: number) =>
    Array.from({ length: 6 }, (_, i) => {
      const pt = polar(r, i * 60);
      return `${pt.x},${pt.y}`;
    }).join(' ');

  const latticeNodes = Array.from({ length: 12 }, (_, i) => polar(165, i * 30));

  const prismBars = Array.from({ length: 20 }, (_, i) => ({
    i,
    x: 82 + i * 14.5,
    h: 18 + Math.round(Math.abs(Math.sin(i * 0.55)) * 42),
  }));

  const gatewayStageClass = gatewayMode
    ? phase === 'opening'
      ? `asan-gateway-portal-open asan-gateway-fx-${transitionEffect}`
      : phase === 'exiting'
        ? `asan-gateway-portal-exit asan-gateway-fx-${transitionEffect}`
        : `asan-gateway-portal-enter asan-gateway-fx-${transitionEffect}`
    : '';

  const renderSvgCore = () => {
    if (resolvedStyle === 'quantum-lattice') {
      return (
        <svg
          viewBox="0 0 440 440"
          className="h-full w-full overflow-visible"
          role="img"
          aria-label="Quantum Lattice ASAN loader"
        >
          <g className="asan-hud-cw" style={{ '--hud-dur': '26s', transformOrigin: '220px 220px' } as React.CSSProperties}>
            <circle cx={CX} cy={CY} r="196" fill="none" stroke={ringSoft} strokeOpacity="0.35" strokeWidth="1.2" strokeDasharray="8 6" />
            <polygon points={hexVertices(182)} fill="none" stroke={ringPrimary} strokeWidth="2.2" strokeOpacity="0.85" />
            {latticeNodes.map((pt, idx) => (
              <circle key={`ln-${idx}`} cx={pt.x} cy={pt.y} r="3.8" fill={idx % 2 === 0 ? ringPrimary : ringMid} />
            ))}
          </g>
          <g className="asan-hud-ccw" style={{ '--hud-dur': '16s', transformOrigin: '220px 220px' } as React.CSSProperties}>
            <polygon points={hexVertices(142)} fill="none" stroke={ringMid} strokeWidth="3.2" strokeOpacity="0.9" />
            <polygon points={hexVertices(142)} fill="none" stroke={ringSoft} strokeWidth="1" transform="rotate(30 220 220)" strokeOpacity="0.7" />
            {Array.from({ length: 6 }, (_, i) => {
              const p1 = polar(96, i * 60);
              const p2 = polar(182, i * 60);
              return (
                <line
                  key={`spoke-${i}`}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={ringMid}
                  strokeOpacity="0.45"
                  strokeWidth="1.4"
                />
              );
            })}
          </g>
          <g className="asan-hud-cw" style={{ '--hud-dur': '9s', transformOrigin: '220px 220px' } as React.CSSProperties}>
            <circle cx={CX} cy={CY} r="96" fill="none" stroke={ringPrimary} strokeWidth="4" strokeDasharray="36 16" />
            <circle cx={CX} cy={CY} r="78" fill="none" stroke={ringDark} strokeWidth="1.5" strokeOpacity="0.7" />
          </g>
        </svg>
      );
    }

    if (resolvedStyle === 'horizon-prism') {
      return (
        <svg
          viewBox="0 0 440 440"
          className="h-full w-full overflow-visible"
          role="img"
          aria-label="Horizon Prism ASAN loader"
        >
          <circle cx={CX} cy={CY} r="188" fill="none" stroke={ringSoft} strokeWidth="1.5" strokeOpacity="0.4" />
          <g className="asan-hud-cw" style={{ '--hud-dur': '18s', transformOrigin: '220px 220px' } as React.CSSProperties}>
            <path d={arcPath(172, -35, 35)} fill="none" stroke={ringPrimary} strokeWidth="6" strokeLinecap="round" />
            <path d={arcPath(172, 145, 215)} fill="none" stroke={ringMid} strokeWidth="6" strokeLinecap="round" />
          </g>
          <line x1="48" y1="220" x2="128" y2="220" stroke={ringPrimary} strokeWidth="2.5" strokeOpacity="0.85" />
          <line x1="312" y1="220" x2="392" y2="220" stroke={ringPrimary} strokeWidth="2.5" strokeOpacity="0.85" />
          <line x1="220" y1="54" x2="220" y2="126" stroke={ringMid} strokeWidth="2" strokeDasharray="4 4" />
          <line x1="220" y1="314" x2="220" y2="386" stroke={ringMid} strokeWidth="2" strokeDasharray="4 4" />
          <g opacity="0.72">
            {prismBars.map((bar) => (
              <rect
                key={bar.i}
                x={bar.x}
                y={bar.i % 2 === 0 ? 114 - bar.h * 0.45 : 320}
                width="6"
                height={bar.h * 0.45}
                rx="3"
                fill={bar.i % 3 === 0 ? ringPrimary : ringMid}
              />
            ))}
          </g>
          <g className="asan-hud-ccw" style={{ '--hud-dur': '12s', transformOrigin: '220px 220px' } as React.CSSProperties}>
            <circle cx={CX} cy={CY} r="92" fill="none" stroke={ringMid} strokeWidth="2.5" strokeDasharray="18 10" />
          </g>
        </svg>
      );
    }

    if (resolvedStyle === 'aurora-nebula') {
      return (
        <svg
          viewBox="0 0 440 440"
          className="h-full w-full overflow-visible"
          role="img"
          aria-label="Aurora Starlight ASAN loader"
        >
          <defs>
            <radialGradient id="asan-aurora-halo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={ringPrimary} stopOpacity="0.28" />
              <stop offset="55%" stopColor={ringMid} stopOpacity="0.14" />
              <stop offset="100%" stopColor={ringSoft} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx={CX} cy={CY} r="204" fill="url(#asan-aurora-halo)" />
          <g className="asan-hud-cw" style={{ '--hud-dur': '22s', transformOrigin: '220px 220px' } as React.CSSProperties}>
            <ellipse cx={CX} cy={CY} rx="178" ry="132" fill="none" stroke={ringPrimary} strokeWidth="3.5" strokeOpacity="0.78" />
            <ellipse cx={CX} cy={CY} rx="132" ry="178" fill="none" stroke={ringMid} strokeWidth="2.5" strokeOpacity="0.65" />
          </g>
          <g className="asan-hud-ccw" style={{ '--hud-dur': '14s', transformOrigin: '220px 220px' } as React.CSSProperties}>
            <ellipse cx={CX} cy={CY} rx="152" ry="108" transform="rotate(45 220 220)" fill="none" stroke={ringSoft} strokeWidth="2" strokeDasharray="10 8" />
            {[0, 90, 180, 270].map((deg) => {
              const star = polar(152, deg);
              return <circle key={`st-${deg}`} cx={star.x} cy={star.y} r="4.5" fill={ringPrimary} />;
            })}
          </g>
          <circle cx={CX} cy={CY} r="80" fill="none" stroke={ringPrimary} strokeWidth="2.4" strokeOpacity="0.9" />
        </svg>
      );
    }

    if (resolvedStyle === 'minimal-crest') {
      return (
        <svg
          viewBox="0 0 440 440"
          className="h-full w-full overflow-visible"
          role="img"
          aria-label="Executive Minimal Crest ASAN loader"
        >
          <circle cx={CX} cy={CY} r="176" fill="none" stroke={ringSoft} strokeWidth="1" strokeOpacity="0.35" />
          <g className="asan-hud-cw" style={{ '--hud-dur': '20s', transformOrigin: '220px 220px' } as React.CSSProperties}>
            <rect
              x="104"
              y="104"
              width="232"
              height="232"
              rx="32"
              fill="none"
              stroke={ringPrimary}
              strokeWidth="2.2"
              strokeOpacity="0.85"
            />
          </g>
          <g className="asan-hud-ccw" style={{ '--hud-dur': '14s', transformOrigin: '220px 220px' } as React.CSSProperties}>
            <rect
              x="128"
              y="128"
              width="184"
              height="184"
              rx="22"
              transform="rotate(45 220 220)"
              fill="none"
              stroke={ringMid}
              strokeWidth="2"
              strokeOpacity="0.75"
              strokeDasharray="16 8"
            />
          </g>
          <circle cx={CX} cy={CY} r="82" fill="none" stroke={ringPrimary} strokeWidth="3" strokeDasharray="240 280" strokeLinecap="round" />
        </svg>
      );
    }

    // Default signature: tech-circles
    return (
      <svg
        viewBox="0 0 440 440"
        className="h-full w-full overflow-visible"
        role="img"
        aria-label="ASAN loading technical ring"
      >
        <g
          className="asan-hud-cw"
          style={{ '--hud-dur': '32s', transformOrigin: '220px 220px' } as React.CSSProperties}
        >
          <rect x="0" y="0" width="440" height="440" fill="none" />
          <circle
            cx={CX}
            cy={CY}
            r="187"
            fill="none"
            stroke={ringSoft}
            strokeOpacity={isDark ? '0.45' : '0.35'}
            strokeWidth="1"
          />
          {outerTicks.map((t) => (
            <line
              key={t.i}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={t.isMajor ? ringPrimary : ringMid}
              strokeWidth={t.isMajor ? '1.8' : '1.1'}
              strokeOpacity={t.isMajor ? '0.9' : '0.68'}
            />
          ))}
        </g>

        <g
          className="asan-hud-ccw"
          style={{ '--hud-dur': '20s', transformOrigin: '220px 220px' } as React.CSSProperties}
        >
          <rect x="0" y="0" width="440" height="440" fill="none" />
          <path d={arcPath(169, -36, 44)} fill="none" stroke={ringMid} strokeWidth="13" strokeLinecap="butt" />
          {rightCollarHoles.map((pt, idx) => (
            <circle key={`rh-${idx}`} cx={pt.x} cy={pt.y} r="2.4" fill={cutoutFill} />
          ))}
          <path d={arcPath(169, 152, 208)} fill="none" stroke={ringPrimary} strokeWidth="9.5" strokeLinecap="butt" strokeOpacity="0.92" />
          {leftCollarHoles.map((pt, idx) => (
            <circle key={`lh-${idx}`} cx={pt.x} cy={pt.y} r="2.0" fill={cutoutFill} />
          ))}
          <path d={arcPath(169, 56, 140)} fill="none" stroke={ringSoft} strokeWidth="2.8" strokeDasharray="6 6" />
          <path d={arcPath(169, 220, 312)} fill="none" stroke={ringSoft} strokeWidth="2.8" strokeDasharray="10 5" />
        </g>

        <g
          className="asan-hud-cw"
          style={{ '--hud-dur': '16s', transformOrigin: '220px 220px' } as React.CSSProperties}
        >
          <rect x="0" y="0" width="440" height="440" fill="none" />
          <circle cx={CX} cy={CY} r="147" fill="none" stroke={ringMid} strokeWidth="1.2" strokeOpacity="0.45" />
          <path d={arcPath(147, -10, 42)} fill="none" stroke={ringPrimary} strokeWidth="4.5" />
          <path d={arcPath(147, 130, 178)} fill="none" stroke={ringMid} strokeWidth="4.5" />
          <path d={arcPath(147, 250, 292)} fill="none" stroke={ringSoft} strokeWidth="3.5" />
          {bracketNodes.map((node) => (
            <g key={node.deg} transform={`translate(${node.pos.x}, ${node.pos.y}) rotate(${node.deg})`}>
              <rect x="-6" y="-3.5" width="12" height="7" fill={cutoutFill} stroke={ringPrimary} strokeWidth="1.5" />
            </g>
          ))}
        </g>

        <g
          className="asan-hud-ccw"
          style={{ '--hud-dur': '24s', transformOrigin: '220px 220px' } as React.CSSProperties}
        >
          <rect x="0" y="0" width="440" height="440" fill="none" />
          <circle cx={CX} cy={CY} r="125.5" fill="none" stroke={ringSoft} strokeOpacity="0.65" strokeWidth="1" />
          {microDots.map((d) => (
            <circle key={d.i} cx={d.cx} cy={d.cy} r="1.65" fill={ringPrimary} fillOpacity="0.8" />
          ))}
        </g>

        <g
          className="asan-hud-cw"
          style={{ '--hud-dur': '22s', transformOrigin: '220px 220px' } as React.CSSProperties}
        >
          <rect x="0" y="0" width="440" height="440" fill="none" />
          {innerTicks.map((t) => (
            <line
              key={t.i}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={t.major ? ringPrimary : ringMid}
              strokeWidth={t.major ? '2.1' : '1.4'}
              strokeOpacity={t.major ? '0.92' : '0.68'}
            />
          ))}
        </g>

        <g
          className="asan-hud-ccw"
          style={{ '--hud-dur': '12s', transformOrigin: '220px 220px' } as React.CSSProperties}
        >
          <rect x="0" y="0" width="440" height="440" fill="none" />
          <path d={arcPath(94, -120, -25)} fill="none" stroke={ringMid} strokeWidth="7" strokeLinecap="butt" />
          <path d={arcPath(94, 45, 145)} fill="none" stroke={ringPrimary} strokeWidth="6" strokeLinecap="butt" />
          <path d={arcPath(94, 175, 220)} fill="none" stroke={ringSoft} strokeWidth="2.5" />
        </g>

        <g
          className="asan-hud-cw"
          style={{ '--hud-dur': '8s', transformOrigin: '220px 220px' } as React.CSSProperties}
        >
          <rect x="0" y="0" width="440" height="440" fill="none" />
          <path d={arcPath(78, 0, 110)} fill="none" stroke={ringDark} strokeWidth="2" />
          <path d={arcPath(78, 165, 295)} fill="none" stroke={ringSoft} strokeWidth="1.6" />
        </g>
      </svg>
    );
  };

  if (compactPreview) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 p-4 select-none overflow-hidden ${
          isDark ? 'bg-slate-950 text-slate-100' : 'bg-white text-slate-900'
        }`}
        style={{ backgroundColor: bgHex }}
      >
        <div className="relative flex items-center justify-center w-36 h-36">
          {renderSvgCore()}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span
              className="font-display text-xs font-extrabold tracking-[0.2em] pl-[0.2em]"
              style={{ color: ringPrimary }}
            >
              ASAN
            </span>
          </div>
        </div>
        <div
          className="mt-2 font-mono text-[11px] font-semibold tracking-wider"
          style={{ color: ringPrimary }}
        >
          {statusLabel || `Loading${dots}`}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex ${gatewayMode ? 'fixed inset-0 z-[70] pointer-events-none' : 'min-h-screen w-full'} flex-col items-center justify-center px-4 py-8 select-none transition-colors ${
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-white text-slate-900'
      } ${gatewayStageClass}`}
      style={{
        backgroundColor: gatewayMode ? (isDark ? 'rgba(2, 6, 23, 0.9)' : 'rgba(255, 255, 255, 0.92)') : bgHex,
        boxShadow: customPrimary
          ? `inset 0 0 90px ${hexToAlpha(customPrimary, isDark ? 0.16 : 0.08)}`
          : undefined,
      }}
      aria-live="polite"
    >
      <div className="flex flex-col items-center asan-gateway-reticle">
        <div className="relative flex items-center justify-center w-[260px] h-[260px] sm:w-[330px] sm:h-[330px]">
          {renderSvgCore()}

          {/* Static Center Brand Name */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span
              className="font-display text-lg sm:text-xl font-extrabold tracking-[0.2em] pl-[0.2em]"
              style={{ color: customPrimary || (isDark ? '#E0F2FE' : '#172554') }}
            >
              ASAN
            </span>
          </div>
        </div>

        {/* Animated Loading. -> Loading.. -> Loading... or Gateway Destination */}
        <div
          className="mt-3 flex items-center justify-center font-mono text-sm sm:text-base font-semibold tracking-wider"
          style={{ color: customPrimary || (isDark ? '#BAE6FD' : '#172554') }}
        >
          <span>{statusLabel || 'Loading'}</span>
          {!statusLabel && (
            <span
              className="inline-block w-[3ch] text-left"
              style={{ color: customSecondary || (isDark ? '#7DD3FC' : '#1E40AF') }}
            >
              {dots}
            </span>
          )}
        </div>
      </div>

      {children && <div className="mt-6 w-full max-w-md">{children}</div>}
    </div>
  );
};
