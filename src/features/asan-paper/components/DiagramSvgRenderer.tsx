import React from 'react';
import type { ShapeElement } from '../types/board';
import { getSetupParam } from '../data/setupParams';
import {
  buildSolid3DRenderData,
  isSolid3DShape,
  shadeHexColor,
} from '../utils/solid3DEngine';
import { CircuitSymbolSvg, isCircuitSymbolShape } from './CircuitSymbolSvg';

interface Props {
  element: ShapeElement;
  forExport?: boolean;
}

const PRESERVE_ASPECT_IDS = new Set([
  'mech-pulley',
  'inclined-pulley',
  'circle',
  'sphere',
  'phasor-diagram',
]);

export const DiagramSvgRenderer: React.FC<Props> = ({ element }) => {
  if (isCircuitSymbolShape(element.shapeId)) {
    return <CircuitSymbolSvg element={element} />;
  }
  const sid = element.shapeId;
  const mode = element.styleMode || 'solid';
  const stroke = element.strokeColor || '#0F172A';
  const fill = mode === 'solid' ? element.fillColor || '#DBEAFE' : 'none';
  const sw = element.strokeWidth || 2;
  const dash =
    element.lineStyle === 'dashed'
      ? '7 5'
      : element.lineStyle === 'dotted'
        ? '2 4'
        : undefined;
  const isMargin = mode === 'margin';
  const isHollow = mode === 'hollow';
  const p = (k: string) => getSetupParam(sid, element.params, k);

  const preserveAspect =
    PRESERVE_ASPECT_IDS.has(sid) || isSolid3DShape(sid) || sid.startsWith('fbd-')
      ? 'xMidYMid meet'
      : 'none';

  const renderGeometry = (): React.ReactNode => {
    switch (sid) {
      case 'circle':
        return (
          <g>
            <circle cx={100} cy={100} r={76} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            {!isMargin && (
              <>
                <circle cx={100} cy={100} r={3} fill={stroke} />
                <line x1={100} y1={100} x2={176} y2={100} stroke={stroke} strokeWidth={1.6} strokeDasharray="4 3" />
                <line x1={38} y1={144} x2={162} y2={144} stroke="#1D4ED8" strokeWidth={2} />
              </>
            )}
          </g>
        );
      case 'right-triangle':
        return (
          <g>
            <polygon points="30,26 30,174 176,174" fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            {!isMargin && <polyline points="30,156 48,156 48,174" fill="none" stroke={stroke} strokeWidth={1.4} />}
          </g>
        );
      case 'equilateral-triangle':
        return (
          <g>
            <polygon points="100,24 24,174 176,174" fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            {!isMargin && <line x1={100} y1={24} x2={100} y2={174} stroke={stroke} strokeWidth={1.2} strokeDasharray="4 3" />}
          </g>
        );
      case 'rectangle':
        return (
          <g>
            <rect x={22} y={36} width={156} height={128} rx={2} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            {!isMargin && <line x1={22} y1={36} x2={178} y2={164} stroke={stroke} strokeWidth={1.2} strokeDasharray="4 3" opacity={0.65} />}
          </g>
        );
      case 'parallelogram':
        return (
          <g>
            <polygon points="52,36 184,36 148,164 16,164" fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            {!isMargin && <line x1={52} y1={36} x2={52} y2={164} stroke={stroke} strokeWidth={1.2} strokeDasharray="4 3" />}
          </g>
        );
      case 'trapezium':
        return (
          <g>
            <polygon points="54,36 146,36 180,164 20,164" fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            {!isMargin && <line x1={54} y1={36} x2={54} y2={164} stroke={stroke} strokeWidth={1.2} strokeDasharray="4 3" />}
          </g>
        );
      case 'regular-hexagon': {
        const pts = Array.from({ length: 6 }, (_, i) => {
          const a = (i * Math.PI) / 3 - Math.PI / 6;
          return `${100 + 74 * Math.cos(a)},${100 + 74 * Math.sin(a)}`;
        }).join(' ');
        return (
          <g>
            <polygon points={pts} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            {!isMargin && <circle cx={100} cy={100} r={46} fill="none" stroke={stroke} strokeWidth={1.3} strokeDasharray="4 3" opacity={0.6} />}
          </g>
        );
      }
      case 'regular-pentagon': {
        const pts = Array.from({ length: 5 }, (_, i) => {
          const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
          return `${100 + 74 * Math.cos(a)},${104 + 74 * Math.sin(a)}`;
        }).join(' ');
        return <polygon points={pts} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />;
      }
      case 'ellipse':
        return (
          <g>
            <ellipse cx={100} cy={100} rx={82} ry={50} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            {!isMargin && (
              <>
                <line x1={12} y1={100} x2={188} y2={100} stroke={stroke} strokeWidth={1.1} strokeDasharray="4 3" />
                <line x1={100} y1={40} x2={100} y2={160} stroke={stroke} strokeWidth={1.1} strokeDasharray="4 3" />
                <circle cx={56} cy={100} r={3.5} fill="#DC2626" />
                <circle cx={144} cy={100} r={3.5} fill="#DC2626" />
              </>
            )}
          </g>
        );
      case 'parabola':
        return (
          <g>
            {!isMargin && (
              <>
                <line x1={18} y1={100} x2={188} y2={100} stroke="#94A3B8" strokeWidth={1.2} />
                <line x1={74} y1={16} x2={74} y2={184} stroke="#94A3B8" strokeWidth={1.2} />
                <line x1={42} y1={18} x2={42} y2={182} stroke="#DC2626" strokeWidth={1.6} strokeDasharray="5 4" />
                <circle cx={106} cy={100} r={3.5} fill="#1D4ED8" />
                <line x1={106} y1={42} x2={106} y2={158} stroke="#059669" strokeWidth={1.5} strokeDasharray="3 3" />
              </>
            )}
            <path d="M 168 24 Q 20 100 168 176" fill="none" stroke={stroke} strokeWidth={sw + 0.5} />
          </g>
        );
      case 'hyperbola':
        return (
          <g>
            {!isMargin && (
              <>
                <line x1={12} y1={100} x2={188} y2={100} stroke="#94A3B8" strokeWidth={1.2} />
                <line x1={100} y1={12} x2={100} y2={188} stroke="#94A3B8" strokeWidth={1.2} />
                <line x1={22} y1={22} x2={178} y2={178} stroke="#DC2626" strokeWidth={1.2} strokeDasharray="4 4" />
                <line x1={22} y1={178} x2={178} y2={22} stroke="#DC2626" strokeWidth={1.2} strokeDasharray="4 4" />
                <circle cx={36} cy={100} r={3.2} fill="#1D4ED8" />
                <circle cx={164} cy={100} r={3.2} fill="#1D4ED8" />
              </>
            )}
            <path d="M 24 28 Q 76 100 24 172" fill="none" stroke={stroke} strokeWidth={sw} />
            <path d="M 176 28 Q 124 100 176 172" fill="none" stroke={stroke} strokeWidth={sw} />
          </g>
        );
      case 'argand-plane':
        return (
          <g>
            <rect x={14} y={14} width={172} height={172} fill={fill} fillOpacity={mode === 'solid' ? 0.35 : 0} stroke={stroke} strokeWidth={1.2} />
            {!isMargin && (
              <>
                <line x1={40} y1={16} x2={40} y2={184} stroke={stroke} strokeWidth={1.8} />
                <line x1={16} y1={154} x2={184} y2={154} stroke={stroke} strokeWidth={1.8} />
                <line x1={40} y1={154} x2={146} y2={48} stroke="#1D4ED8" strokeWidth={2.5} />
                <line x1={146} y1={48} x2={146} y2={154} stroke="#94A3B8" strokeWidth={1.2} strokeDasharray="4 3" />
                <path d="M 72 154 A 32 32 0 0 0 62 132" fill="none" stroke="#DC2626" strokeWidth={1.8} />
                <circle cx={146} cy={48} r={4.5} fill="#DC2626" />
              </>
            )}
          </g>
        );

      // --- 3D SOLIDS (TRUE INTERACTIVE 3D PROJECTION) ---
      case 'cube':
      case 'crystal-bcc':
      case 'crystal-fcc':
      case 'cuboid':
      case 'cylinder':
      case 'cone':
      case 'frustum':
      case 'sphere':
      case 'hemisphere':
      case 'triangular-prism':
      case 'square-pyramid':
      case 'tetrahedron':
      case 'octahedron': {
        const yaw = p('yaw');
        const pitch = p('pitch');
        const roll = p('roll');
        const persp = p('perspective');
        const showHidden = !isMargin && (p('showHidden') !== 0 || isHollow);
        const data = buildSolid3DRenderData(sid, yaw, pitch, roll, persp, showHidden, 100, 100, 56);
        const baseFill = element.fillColor || '#BAE6FD';
        const gradId = `sph-grad-${element.id}`;

        return (
          <g>
            {sid === 'sphere' && mode === 'solid' && (
              <defs>
                <radialGradient id={gradId} cx="35%" cy="32%" r="68%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
                  <stop offset="48%" stopColor={baseFill} stopOpacity="0.9" />
                  <stop offset="100%" stopColor={shadeHexColor(baseFill, 0.56)} stopOpacity="0.95" />
                </radialGradient>
              </defs>
            )}

            {/* Back hidden curves (sphere meridians / cylinder rings) */}
            {showHidden &&
              data.curves
                .filter((c) => c.hidden)
                .map((c, idx) => (
                  <path
                    key={`cb-${idx}`}
                    d={c.d}
                    fill="none"
                    stroke={c.stroke || stroke}
                    strokeWidth={c.strokeWidth || 1.1}
                    strokeDasharray={c.dash || '4 3'}
                    opacity={0.48}
                  />
                ))}

            {/* Sphere base shaded disc */}
            {sid === 'sphere' && (
              <circle
                cx={100}
                cy={100}
                r={66}
                fill={mode === 'solid' ? `url(#${gradId})` : 'none'}
                stroke={stroke}
                strokeWidth={sw}
              />
            )}

            {/* Hidden back edges behind solid faces */}
            {showHidden &&
              mode !== 'solid' &&
              data.edges
                .filter((e) => e.hidden)
                .map((e, idx) => (
                  <line
                    key={`eh-${idx}`}
                    x1={e.x1}
                    y1={e.y1}
                    x2={e.x2}
                    y2={e.y2}
                    stroke={e.stroke || stroke}
                    strokeWidth={e.strokeWidth || 1.2}
                    strokeDasharray="4 3"
                    opacity={0.55}
                  />
                ))}

            {/* Depth-sorted shaded faces */}
            {mode === 'solid' &&
              data.faces.map((f, idx) => {
                const faceOpacity =
                  sid === 'crystal-bcc' || sid === 'crystal-fcc'
                    ? f.isBack
                      ? 0.14
                      : 0.24
                    : f.isBack
                      ? 0.22
                      : 0.88;
                const fillColor = f.fill || shadeHexColor(baseFill, f.shade);
                return (
                  <polygon
                    key={`f-${idx}`}
                    points={f.points}
                    fill={fillColor}
                    fillOpacity={faceOpacity}
                    stroke={f.strokeWidth ? fillColor : 'none'}
                    strokeWidth={f.strokeWidth || 0}
                    strokeLinejoin="round"
                  />
                );
              })}

            {/* Hidden dashed edges overlay (semi-transparent through solid) */}
            {showHidden &&
              mode === 'solid' &&
              data.edges
                .filter((e) => e.hidden)
                .map((e, idx) => (
                  <line
                    key={`ehs-${idx}`}
                    x1={e.x1}
                    y1={e.y1}
                    x2={e.x2}
                    y2={e.y2}
                    stroke={e.stroke || stroke}
                    strokeWidth={e.strokeWidth || 1.15}
                    strokeDasharray="4 3"
                    opacity={sid === 'crystal-bcc' || sid === 'crystal-fcc' ? 0.65 : 0.45}
                  />
                ))}

            {/* Crystal lattice / center atoms depth-sorted */}
            {!isMargin &&
              data.atoms.map((a, idx) => (
                <g key={`at-${idx}`}>
                  <circle
                    cx={a.cx}
                    cy={a.cy}
                    r={a.r}
                    fill={a.fill}
                    stroke="#FFFFFF"
                    strokeWidth={1.3}
                  />
                  {a.r >= 5 && (
                    <circle
                      cx={a.cx - a.r * 0.28}
                      cy={a.cy - a.r * 0.28}
                      r={a.r * 0.28}
                      fill={a.highlight}
                      opacity={0.75}
                    />
                  )}
                </g>
              ))}

            {/* Front solid curves */}
            {data.curves
              .filter((c) => !c.hidden)
              .map((c, idx) => (
                <path
                  key={`cf-${idx}`}
                  d={c.d}
                  fill="none"
                  stroke={c.stroke || stroke}
                  strokeWidth={c.strokeWidth || sw * 0.85}
                  strokeDasharray={c.dash}
                  strokeLinecap="round"
                />
              ))}

            {/* Front visible edges */}
            {data.edges
              .filter((e) => !e.hidden)
              .map((e, idx) => (
                <line
                  key={`ef-${idx}`}
                  x1={e.x1}
                  y1={e.y1}
                  x2={e.x2}
                  y2={e.y2}
                  stroke={e.stroke || stroke}
                  strokeWidth={e.strokeWidth || sw}
                  strokeLinecap="round"
                />
              ))}
          </g>
        );
      }

      // --- PHYSICS OPTICS ---
      case 'convex-lens': {
        const lx = (p('lensPos') / 100) * 200;
        const f = p('focalLength');
        const uDist = p('objectDist');
        const hObj = p('objectHeight');
        const objX = Math.max(8, lx - uDist);
        const denom = 1 / f - 1 / uDist;
        const vDist = Math.abs(denom) < 1e-4 ? 999 : 1 / denom;
        const imgX = Math.max(10, Math.min(192, lx + vDist));
        const mag = vDist / -uDist;
        const hImg = Math.max(-56, Math.min(56, hObj * mag));
        return (
          <g>
            {!isMargin && <line x1={6} y1={100} x2={194} y2={100} stroke="#64748B" strokeWidth={1.2} />}
            <path d={`M ${lx} 28 Q ${lx + 18} 100 ${lx} 172 Q ${lx - 18} 100 ${lx} 28 Z`} fill={fill} stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <>
                <circle cx={lx - f} cy={100} r={2.8} fill="#DC2626" />
                <circle cx={lx + f} cy={100} r={2.8} fill="#DC2626" />
                {/* Object arrow */}
                <line x1={objX} y1={100} x2={objX} y2={100 - hObj} stroke="#0F172A" strokeWidth={2.4} />
                <polygon points={`${objX},${100 - hObj - 5} ${objX - 4},${100 - hObj + 3} ${objX + 4},${100 - hObj + 3}`} fill="#0F172A" />
                {/* Principal rays */}
                <polyline points={`${objX},${100 - hObj} ${lx},${100 - hObj} ${imgX},${100 - hImg}`} fill="none" stroke="#1D4ED8" strokeWidth={1.4} />
                <line x1={objX} y1={100 - hObj} x2={imgX} y2={100 - hImg} stroke="#059669" strokeWidth={1.4} />
                {/* Image arrow */}
                {Math.abs(vDist) < 400 && (
                  <line
                    x1={imgX}
                    y1={100}
                    x2={imgX}
                    y2={100 - hImg}
                    stroke="#DC2626"
                    strokeWidth={2.2}
                    strokeDasharray={vDist < 0 ? '4 3' : undefined}
                  />
                )}
              </>
            )}
          </g>
        );
      }
      case 'concave-lens': {
        const lx = (p('lensPos') / 100) * 200;
        const f = -p('focalLength');
        const uDist = p('objectDist');
        const hObj = p('objectHeight');
        const objX = Math.max(8, lx - uDist);
        const vDist = 1 / (1 / f - 1 / uDist);
        const imgX = lx + vDist;
        const hImg = hObj * (vDist / -uDist);
        return (
          <g>
            {!isMargin && <line x1={6} y1={100} x2={194} y2={100} stroke="#64748B" strokeWidth={1.2} />}
            <path d={`M ${lx - 10} 28 Q ${lx + 2} 100 ${lx - 10} 172 L ${lx + 10} 172 Q ${lx - 2} 100 ${lx + 10} 28 Z`} fill={fill} stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <>
                <circle cx={lx + f} cy={100} r={2.8} fill="#DC2626" />
                <line x1={objX} y1={100} x2={objX} y2={100 - hObj} stroke="#0F172A" strokeWidth={2.4} />
                <line x1={objX} y1={100 - hObj} x2={lx} y2={100 - hObj} stroke="#1D4ED8" strokeWidth={1.4} />
                <line x1={lx + f} y1={100} x2={lx} y2={100 - hObj} stroke="#1D4ED8" strokeWidth={1.2} strokeDasharray="3 3" />
                <line x1={lx} y1={100 - hObj} x2={192} y2={100 - hObj - ((192 - lx) * hObj) / (-f)} stroke="#1D4ED8" strokeWidth={1.4} />
                <line x1={objX} y1={100 - hObj} x2={192} y2={100 + ((192 - lx) * hObj) / uDist} stroke="#059669" strokeWidth={1.4} />
                <line x1={imgX} y1={100} x2={imgX} y2={100 - hImg} stroke="#DC2626" strokeWidth={2} strokeDasharray="3 2" />
              </>
            )}
          </g>
        );
      }
      case 'concave-mirror': {
        const mx = (p('mirrorPos') / 100) * 200;
        const f = p('focalLength');
        const objX = Math.max(8, mx - p('objectDist'));
        const hObj = p('objectHeight');
        return (
          <g>
            {!isMargin && <line x1={6} y1={100} x2={194} y2={100} stroke="#64748B" strokeWidth={1.2} />}
            <path d={`M ${mx - 14} 24 Q ${mx + 14} 100 ${mx - 14} 176`} fill="none" stroke={stroke} strokeWidth={sw + 1} />
            {!isMargin && (
              <>
                <circle cx={mx - f} cy={100} r={2.8} fill="#DC2626" />
                <circle cx={mx - f * 2} cy={100} r={2.8} fill="#1D4ED8" />
                <line x1={objX} y1={100} x2={objX} y2={100 - hObj} stroke="#0F172A" strokeWidth={2.4} />
                <polyline points={`${objX},${100 - hObj} ${mx},${100 - hObj} ${mx - f * 2},${100 + hObj}`} fill="none" stroke="#1D4ED8" strokeWidth={1.4} />
              </>
            )}
          </g>
        );
      }
      case 'convex-mirror': {
        const mx = (p('mirrorPos') / 100) * 200;
        const f = p('focalLength');
        const objX = Math.max(8, mx - p('objectDist'));
        const hObj = p('objectHeight');
        return (
          <g>
            {!isMargin && <line x1={6} y1={100} x2={194} y2={100} stroke="#64748B" strokeWidth={1.2} />}
            <path d={`M ${mx + 14} 24 Q ${mx - 14} 100 ${mx + 14} 176`} fill="none" stroke={stroke} strokeWidth={sw + 1} />
            {!isMargin && (
              <>
                <circle cx={mx + f} cy={100} r={2.8} fill="#DC2626" />
                <line x1={objX} y1={100} x2={objX} y2={100 - hObj} stroke="#0F172A" strokeWidth={2.4} />
                <line x1={objX} y1={100 - hObj} x2={mx} y2={100 - hObj} stroke="#1D4ED8" strokeWidth={1.4} />
                <line x1={mx} y1={100 - hObj} x2={mx + f} y2={100} stroke="#1D4ED8" strokeWidth={1.2} strokeDasharray="3 3" />
                <line x1={mx} y1={100 - hObj} x2={objX} y2={100 - hObj - (mx - objX) * (hObj / f)} stroke="#1D4ED8" strokeWidth={1.4} />
              </>
            )}
          </g>
        );
      }
      case 'glass-prism': {
        const A = p('prismAngle');
        const halfBase = 68 * Math.tan(((A / 2) * Math.PI) / 180);
        const lx = Math.max(24, 100 - halfBase);
        const rx = Math.min(176, 100 + halfBase);
        return (
          <g>
            <polygon points={`100,26 ${lx},166 ${rx},166`} fill={fill} stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <>
                <polyline points={`18,112 68,98 132,98 184,126`} fill="none" stroke="#DC2626" strokeWidth={2} />
                <line x1={18} y1={112} x2={166} y2={70} stroke="#DC2626" strokeWidth={1.1} strokeDasharray="4 4" opacity={0.6} />
              </>
            )}
          </g>
        );
      }
      case 'ydse-setup': {
        const sep = p('slitSep');
        const scrX = p('screenDist');
        const py = p('pointY');
        return (
          <g>
            <line x1={44} y1={20} x2={44} y2={100 - sep / 2 - 4} stroke={stroke} strokeWidth={4} />
            <line x1={44} y1={100 - sep / 2 + 4} x2={44} y2={100 + sep / 2 - 4} stroke={stroke} strokeWidth={4} />
            <line x1={44} y1={100 + sep / 2 + 4} x2={44} y2={180} stroke={stroke} strokeWidth={4} />
            <line x1={scrX} y1={18} x2={scrX} y2={182} stroke={stroke} strokeWidth={3.5} />
            {!isMargin && (
              <>
                <line x1={12} y1={100} x2={scrX} y2={100} stroke="#94A3B8" strokeWidth={1} strokeDasharray="4 4" />
                <line x1={44} y1={100 - sep / 2} x2={scrX} y2={py} stroke="#1D4ED8" strokeWidth={1.5} />
                <line x1={44} y1={100 + sep / 2} x2={scrX} y2={py} stroke="#DC2626" strokeWidth={1.5} />
                <circle cx={scrX} cy={py} r={3.5} fill="#059669" />
              </>
            )}
          </g>
        );
      }

      // --- FREE BODY DIAGRAMS & MECHANICS ---
      case 'inclined-pulley': {
        const ang = (p('inclineAngle') * Math.PI) / 180;
        const h = Math.min(130, 140 * Math.tan(ang));
        const ax = 152;
        const ay = 166;
        const bx = 22;
        const topY = ay - h;
        const slide = p('stringSlide') * 0.4;
        const mx = (bx + ax) / 2 + Math.cos(ang) * slide;
        const my = ay - (mx - bx) * Math.tan(ang) - 18;
        return (
          <g>
            <polygon points={`${bx},${ay} ${ax},${ay} ${ax},${topY}`} fill={fill} stroke={stroke} strokeWidth={sw} />
            <circle cx={ax} cy={topY - 12} r={12} fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
            <rect
              x={mx - 18}
              y={my - 14}
              width={36}
              height={24}
              transform={`rotate(${-p('inclineAngle')} ${mx} ${my})`}
              fill="#93C5FD"
              stroke={stroke}
              strokeWidth={1.8}
            />
            <rect x={166} y={topY + 34 + slide} width={24} height={28} fill="#FDE68A" stroke={stroke} strokeWidth={1.8} />
            {!isMargin && (
              <>
                <line x1={mx} y1={my - 10} x2={ax} y2={topY - 22} stroke="#DC2626" strokeWidth={2} />
                <line x1={ax + 12} y1={topY - 12} x2={178} y2={topY + 34 + slide} stroke="#DC2626" strokeWidth={2} />
              </>
            )}
          </g>
        );
      }
      case 'fbd-atwood': {
        const slide = p('stringSlide');
        return (
          <g>
            <line x1={40} y1={18} x2={160} y2={18} stroke={stroke} strokeWidth={4} />
            <line x1={100} y1={18} x2={100} y2={52} stroke={stroke} strokeWidth={3} />
            <circle cx={100} cy={56} r={28} fill={fill} stroke={stroke} strokeWidth={sw} />
            <line x1={72} y1={56} x2={72} y2={122 - slide} stroke="#DC2626" strokeWidth={2} />
            <line x1={128} y1={56} x2={128} y2={132 + slide} stroke="#DC2626" strokeWidth={2} />
            <rect x={54} y={122 - slide} width={36} height={32} fill="#93C5FD" stroke={stroke} strokeWidth={sw} />
            <rect x={110} y={132 + slide} width={36} height={36} fill="#BFDBFE" stroke={stroke} strokeWidth={sw} />
          </g>
        );
      }
      case 'fbd-stacked-blocks': {
        const shift = p('slidePos');
        return (
          <g>
            <line x1={16} y1={164} x2={184} y2={164} stroke={stroke} strokeWidth={3} />
            <rect x={56} y={114} width={92} height={50} fill={fill} stroke={stroke} strokeWidth={sw} />
            <rect x={68 + shift} y={76} width={68} height={38} fill="#FEF3C7" stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <line x1={148} y1={140} x2={184} y2={140} stroke="#DC2626" strokeWidth={2.5} />
            )}
          </g>
        );
      }
      case 'fbd-angled-pull': {
        const al = (p('pullAngle') * Math.PI) / 180;
        const shift = p('slidePos');
        const cx = 86 + shift;
        const cy = 128;
        return (
          <g>
            <line x1={16} y1={154} x2={184} y2={154} stroke={stroke} strokeWidth={3} />
            <rect x={cx - 32} y={cy - 26} width={64} height={52} fill={fill} stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <>
                <line x1={cx + 32} y1={cy} x2={cx + 32 + 54 * Math.cos(al)} y2={cy - 54 * Math.sin(al)} stroke="#DC2626" strokeWidth={2.5} />
                <line x1={cx} y1={cy - 26} x2={cx} y2={cy - 76} stroke="#059669" strokeWidth={2} />
                <line x1={cx} y1={cy + 26} x2={cx} y2={cy + 58} stroke="#1D4ED8" strokeWidth={2} />
              </>
            )}
          </g>
        );
      }
      case 'fbd-banked-road': {
        const ang = (p('bankAngle') * Math.PI) / 180;
        return (
          <g>
            <polygon points={`22,164 182,164 182,${164 - 140 * Math.tan(ang)}`} fill={fill} stroke={stroke} strokeWidth={sw} />
            <rect
              x={84}
              y={94}
              width={44}
              height={26}
              transform={`rotate(${-p('bankAngle')} 106 107)`}
              fill="#93C5FD"
              stroke={stroke}
              strokeWidth={1.8}
            />
          </g>
        );
      }
      case 'fbd-pendulum': {
        const ang = (p('angle') * Math.PI) / 180;
        const phase = (p('phaseAngle') * Math.PI) / 180;
        const conical = p('conicalMode') === 1;
        const effAng = conical ? ang * Math.cos(phase) : ang;
        const bx = 100 + 112 * Math.sin(effAng);
        const by = 28 + 112 * Math.cos(effAng);
        return (
          <g>
            <line x1={48} y1={28} x2={152} y2={28} stroke={stroke} strokeWidth={4} />
            {!isMargin && <line x1={100} y1={28} x2={100} y2={166} stroke="#94A3B8" strokeWidth={1.2} strokeDasharray="4 4" />}
            {conical && !isMargin && (
              <ellipse cx={100} cy={28 + 112 * Math.cos(ang)} rx={112 * Math.sin(ang)} ry={14} fill="none" stroke="#7C3AED" strokeWidth={1.4} strokeDasharray="4 3" />
            )}
            <line x1={100} y1={28} x2={bx} y2={by} stroke={stroke} strokeWidth={2} />
            {!isMargin && (
              <circle cx={bx} cy={by} r={18.5} fill="none" stroke="#7C3AED" strokeWidth={1.1} strokeDasharray="3 2.5" opacity={0.55} />
            )}
            <circle cx={bx} cy={by} r={14} fill={fill} stroke={stroke} strokeWidth={sw} />
          </g>
        );
      }
      case 'fbd-elevator':
        return (
          <g>
            <rect x={44} y={32} width={112} height={140} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} />
            <line x1={100} y1={8} x2={100} y2={32} stroke={stroke} strokeWidth={3} />
            <rect x={76} y={116} width={48} height={44} fill="#FDE68A" stroke={stroke} strokeWidth={1.8} />
            {!isMargin && (
              <>
                <line x1={174} y1={134} x2={174} y2={66} stroke="#059669" strokeWidth={2.5} />
                <polygon points="174,58 168,70 180,70" fill="#059669" />
              </>
            )}
          </g>
        );
      case 'fbd-ladder': {
        const ang = (p('angle') * Math.PI) / 180;
        const L = 140;
        const bx = 54 + L * Math.cos(ang);
        const ty = 166 - L * Math.sin(ang);
        return (
          <g>
            <polyline points="54,22 54,166 178,166" fill="none" stroke={stroke} strokeWidth={3.5} />
            <line x1={54} y1={ty} x2={bx} y2={166} stroke="#D97706" strokeWidth={5} strokeLinecap="round" />
            {!isMargin && (
              <>
                <line x1={54} y1={ty} x2={96} y2={ty} stroke="#DC2626" strokeWidth={2} />
                <line x1={bx} y1={166} x2={bx} y2={124} stroke="#1D4ED8" strokeWidth={2} />
              </>
            )}
          </g>
        );
      }
      case 'fbd-spring-mass': {
        const disp = p('displacement');
        const bottomY = 122 + disp * 0.8;
        const coils = 7;
        let pathD = 'M 100 24 L 100 36';
        for (let i = 0; i < coils; i++) {
          const y1 = 36 + ((bottomY - 36) * (i + 0.5)) / coils;
          const x1 = i % 2 === 0 ? 116 : 84;
          pathD += ` L ${x1} ${y1}`;
        }
        pathD += ` L 100 ${bottomY}`;
        return (
          <g>
            <line x1={54} y1={24} x2={146} y2={24} stroke={stroke} strokeWidth={4} />
            <path d={pathD} fill="none" stroke={stroke} strokeWidth={2.2} />
            <rect x={72} y={bottomY} width={56} height={42} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} />
          </g>
        );
      }
      case 'fbd-buoyancy':
        return (
          <g>
            <polyline points="32,36 32,174 168,174 168,36" fill="none" stroke={stroke} strokeWidth={3} />
            <rect x={34} y={76} width={132} height={96} fill="#BAE6FD" fillOpacity={mode === 'solid' ? 0.65 : 0} />
            <rect x={74} y={62} width={52} height={52} fill={fill} stroke={stroke} strokeWidth={sw} />
          </g>
        );
      case 'fbd-lorentz':
        return (
          <g>
            <rect x={22} y={24} width={156} height={152} rx={8} fill={fill} fillOpacity={mode === 'solid' ? 0.35 : 0} stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <>
                <circle cx={100} cy={100} r={12} fill="#DC2626" stroke="#FFFFFF" strokeWidth={1.5} />
                <line x1={112} y1={100} x2={166} y2={100} stroke="#1D4ED8" strokeWidth={2.5} />
                <line x1={100} y1={88} x2={100} y2={34} stroke="#059669" strokeWidth={2.5} />
              </>
            )}
          </g>
        );

      case 'mech-pulley': {
        const r = p('radius');
        const mount = p('mountType');
        const wheelAngle = p('wheelAngle');
        const cy = mount === 1 ? 108 : mount === 2 ? 92 : 100;
        return (
          <g>
            {mount === 1 && (
              <>
                <line x1={62} y1={18} x2={138} y2={18} stroke={stroke} strokeWidth={4} />
                <line x1={100} y1={18} x2={100} y2={cy} stroke={stroke} strokeWidth={5} />
              </>
            )}
            {mount === 2 && (
              <>
                <line x1={62} y1={182} x2={138} y2={182} stroke={stroke} strokeWidth={4} />
                <line x1={100} y1={182} x2={100} y2={cy} stroke={stroke} strokeWidth={5} />
              </>
            )}
            <circle cx={100} cy={cy} r={r} fill={fill} stroke={stroke} strokeWidth={sw + 0.8} />
            {!isMargin && (
              <g transform={`rotate(${wheelAngle} 100 ${cy})`}>
                <circle cx={100} cy={cy} r={Math.max(8, r - 8)} fill="none" stroke={stroke} strokeWidth={1.2} strokeDasharray="4 4" />
                {[0, 120, 240].map((deg) => (
                  <line
                    key={deg}
                    x1={100}
                    y1={cy}
                    x2={100 + r * Math.cos((deg * Math.PI) / 180)}
                    y2={cy + r * Math.sin((deg * Math.PI) / 180)}
                    stroke={stroke}
                    strokeWidth={2}
                  />
                ))}
              </g>
            )}
            <circle cx={100} cy={cy} r={7} fill="#0F172A" stroke="#FFFFFF" strokeWidth={1.5} />
          </g>
        );
      }
      case 'mech-string': {
        const th = p('thickness') || 2.6;
        return (
          <g>
            <line x1={10} y1={100} x2={190} y2={100} stroke={stroke} strokeWidth={th} strokeLinecap="round" />
            <circle cx={10} cy={100} r={4} fill="#1D4ED8" />
            <circle cx={190} cy={100} r={4} fill="#1D4ED8" />
          </g>
        );
      }
      case 'mech-weight': {
        const hasHook = p('hasHook') === 1;
        const wr = p('widthRatio') || 80;
        const bw = (150 * wr) / 100;
        const bx = 100 - bw / 2;
        const mVal = p('mass');
        return (
          <g>
            {hasHook && <circle cx={100} cy={28} r={9} fill="#FFFFFF" stroke={stroke} strokeWidth={2.5} />}
            <rect x={bx} y={44} width={bw} height={126} rx={6} fill={fill} stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <>
                <circle cx={100} cy={170} r={5} fill="#FFFFFF" stroke={stroke} strokeWidth={1.8} />
                <circle cx={bx} cy={108} r={5} fill="#FFFFFF" stroke={stroke} strokeWidth={1.8} />
                <circle cx={bx + bw} cy={108} r={5} fill="#FFFFFF" stroke={stroke} strokeWidth={1.8} />
                <text
                  x={100}
                  y={146}
                  textAnchor="middle"
                  fontSize={18}
                  fontWeight={700}
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#0F172A"
                >
                  {`${Number.isInteger(mVal) ? mVal : mVal.toFixed(1)} kg`}
                </text>
              </>
            )}
          </g>
        );
      }
      case 'mech-mass-multi': {
        const showHooks = p('showHooks') === 1;
        const mVal = p('mass');
        const hookPts: [number, number][] = [
          [52, 16], [100, 16], [148, 16],
          [52, 184], [100, 184], [148, 184],
          [12, 58], [12, 100], [12, 142],
          [188, 58], [188, 100], [188, 142],
        ];
        return (
          <g>
            <rect x={22} y={24} width={156} height={152} rx={10} fill={fill} stroke={stroke} strokeWidth={sw + 0.4} />
            {!isMargin && (
              <>
                <rect x={34} y={36} width={132} height={128} rx={6} fill="none" stroke={stroke} strokeWidth={1} strokeOpacity={0.28} />
                <text
                  x={100}
                  y={96}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={26}
                  fontWeight={800}
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#0F172A"
                >
                  {`${Number.isInteger(mVal) ? mVal : mVal.toFixed(1)} kg`}
                </text>
                <text
                  x={100}
                  y={128}
                  textAnchor="middle"
                  fontSize={13}
                  fontWeight={700}
                  fontFamily="DM Sans, sans-serif"
                  fill="#1D4ED8"
                >
                  12-PORT MASS
                </text>
              </>
            )}
            {showHooks &&
              hookPts.map(([hx, hy], idx) => (
                <g key={idx}>
                  <circle cx={hx} cy={hy} r={6.5} fill="#FFFFFF" stroke="#1D4ED8" strokeWidth={2.2} />
                  <circle cx={hx} cy={hy} r={2} fill="#1D4ED8" />
                </g>
              ))}
          </g>
        );
      }
      case 'mech-wedge':
      case 'mech-inclined-plane': {
        const isPlane = sid === 'mech-inclined-plane';
        const deg = Math.max(10, Math.min(70, p('inclineAngle') || 30));
        const flipped = p('flipped') === 1;
        const mu = p('frictionMu') || 0;
        const showFloor = !isPlane || p('showFloor') === 1;
        const rad = (deg * Math.PI) / 180;
        const baseY = 172;
        const xMin = 20;
        const xMax = 180;
        const h = Math.min(138, (xMax - xMin) * Math.tan(rad));
        const peakY = baseY - h;
        const runX = h / Math.max(0.1, Math.tan(rad));
        const peakX = flipped ? xMax : xMin;
        const toeX = flipped ? Math.max(xMin, xMax - runX) : Math.min(xMax, xMin + runX);
        const dir = flipped ? 1 : -1; // direction from toe to right-angle corner along base
        const arcR = Math.min(34, Math.abs(toeX - peakX) * 0.34, h * 0.55);
        const arcX1 = toeX + dir * arcR;
        const arcY1 = baseY;
        const arcX2 = toeX + dir * arcR * Math.cos(rad);
        const arcY2 = baseY - arcR * Math.sin(rad);
        const sweep = flipped ? 1 : 0;
        const lblX = toeX + dir * (arcR + 18) * Math.cos(rad * 0.5);
        const lblY = baseY - (arcR + 14) * Math.sin(rad * 0.5);
        const raSize = Math.min(14, h * 0.25);
        const raX = flipped ? peakX - raSize : peakX + raSize;
        const midSlopeX = (peakX + toeX) / 2;
        const midSlopeY = (peakY + baseY) / 2;
        const hatchCount = 10;
        return (
          <g>
            {/* Wedge / inclined plane body */}
            <polygon
              points={`${peakX},${peakY} ${peakX},${baseY} ${toeX},${baseY}`}
              fill={fill}
              stroke={stroke}
              strokeWidth={sw + 0.3}
              strokeLinejoin="round"
            />
            {/* Rough surface ticks when friction > 0 */}
            {mu > 0 && !isMargin && (
              <line
                x1={peakX}
                y1={peakY}
                x2={toeX}
                y2={baseY}
                stroke="#B45309"
                strokeWidth={3.2}
                strokeDasharray="6 5"
                strokeLinecap="round"
                opacity={0.75}
              />
            )}
            {/* Hatched ground floor for fixed inclined plane (or reference floor for wedge) */}
            {showFloor && (
              <g>
                <line x1={8} y1={baseY} x2={192} y2={baseY} stroke={stroke} strokeWidth={2.8} strokeLinecap="round" />
                {isPlane &&
                  Array.from({ length: hatchCount }).map((_, i) => {
                    const hx = 14 + i * 18;
                    return (
                      <line
                        key={i}
                        x1={hx}
                        y1={baseY}
                        x2={hx - 9}
                        y2={baseY + 12}
                        stroke={stroke}
                        strokeWidth={1.3}
                        opacity={0.55}
                      />
                    );
                  })}
              </g>
            )}
            {!isMargin && (
              <>
                {/* Right-angle marker */}
                <polyline
                  points={`${raX},${baseY} ${raX},${baseY - raSize} ${peakX},${baseY - raSize}`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={1.4}
                  opacity={0.75}
                />
                {/* Angle arc + live degrees */}
                <path
                  d={`M ${arcX1} ${arcY1} A ${arcR} ${arcR} 0 0 ${sweep} ${arcX2} ${arcY2}`}
                  fill="none"
                  stroke="#1D4ED8"
                  strokeWidth={1.8}
                />
                <text
                  x={lblX}
                  y={lblY}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={14}
                  fontWeight={700}
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#1D4ED8"
                >
                  {`${Math.round(deg)}°`}
                </text>
                {/* Friction / Mass badge inside wedge body */}
                <text
                  x={flipped ? peakX - Math.abs(peakX - toeX) * 0.28 : peakX + Math.abs(toeX - peakX) * 0.28}
                  y={baseY - h * 0.26}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={13}
                  fontWeight={700}
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#334155"
                >
                  {isPlane ? (mu > 0 ? `μ=${mu.toFixed(2)}` : 'Smooth') : `M=${p('mass') || 10}kg`}
                </text>
                {/* Pulley mount pin marker at apex */}
                <circle cx={peakX} cy={peakY} r={4} fill="#E11D48" stroke="#FFFFFF" strokeWidth={1.4} />
                <circle cx={midSlopeX} cy={midSlopeY} r={3} fill="#1D4ED8" opacity={0.45} />
              </>
            )}
          </g>
        );
      }
      case 'mech-rod': {
        const pivotPct = p('pivotPos') / 100;
        const thick = p('rodThickness') || 14;
        const px = 16 + pivotPct * 168;
        return (
          <g>
            <rect x={16} y={92 - thick / 2} width={168} height={thick} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} />
            {p('showPivot') === 1 && (
              <polygon points={`${px},${92 + thick / 2} ${px - 16},144 ${px + 16},144`} fill="#94A3B8" stroke={stroke} strokeWidth={sw} />
            )}
          </g>
        );
      }
      case 'mech-spring': {
        const coils = Math.max(4, Math.round(p('coils') || 6));
        const amp = p('amplitude') || 26;
        const ext = p('extension') || 88;
        const span = 140 * (ext / 100);
        const x1 = 100 - span / 2;
        const x2 = 100 + span / 2;
        let d = `M ${x1} 100 L ${x1 + 10} 100`;
        const innerSpan = Math.max(20, span - 20);
        for (let i = 0; i < coils; i++) {
          const sx = x1 + 10 + ((i + 0.5) / coils) * innerSpan;
          const sy = i % 2 === 0 ? 100 - amp : 100 + amp;
          d += ` L ${sx} ${sy}`;
        }
        d += ` L ${x2 - 10} 100 L ${x2} 100`;
        return <path d={d} fill="none" stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />;
      }
      case 'mech-anchor': {
        const side = p('mountSide');
        const rotDeg = side === 1 ? 180 : side === 2 ? -90 : 0;
        return (
          <g transform={`rotate(${rotDeg} 100 100)`}>
            {/* Wall/Ceiling beam */}
            <rect x={28} y={24} width={144} height={24} rx={3} fill={fill} stroke={stroke} strokeWidth={sw} />
            {/* Hatch lines */}
            {[-48, -28, -8, 12, 32, 52].map((dx) => (
              <line key={dx} x1={100 + dx} y1={24} x2={100 + dx + 14} y2={48} stroke={stroke} strokeWidth={1.3} opacity={0.55} />
            ))}
            {/* Stem & tie ring */}
            <line x1={100} y1={48} x2={100} y2={128} stroke={stroke} strokeWidth={5} strokeLinecap="round" />
            <circle cx={100} cy={146} r={18} fill="#FFFFFF" stroke="#E11D48" strokeWidth={4} />
            <circle cx={100} cy={146} r={5} fill="#E11D48" />
          </g>
        );
      }
      case 'mech-knot': {
        const r = Math.max(18, p('ringRadius') || 34);
        return (
          <g>
            <circle cx={100} cy={100} r={r + 12} fill="#FEF3C7" fillOpacity={0.55} stroke="#7C3AED" strokeWidth={2} strokeDasharray="6 4" />
            <circle cx={100} cy={100} r={r} fill={fill} stroke={stroke} strokeWidth={3.5} />
            <circle cx={100} cy={100} r={Math.max(8, r * 0.42)} fill="#7C3AED" />
          </g>
        );
      }
      case 'mech-fixed-support': {
        const h = p('beamThickness') || 44;
        const y0 = 100 - h / 2;
        return (
          <g>
            <rect x={8} y={y0} width={184} height={h} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} />
            {Array.from({ length: 12 }).map((_, i) => (
              <line
                key={i}
                x1={16 + i * 16}
                y1={y0}
                x2={26 + i * 16}
                y2={y0 + h}
                stroke={stroke}
                strokeWidth={1.2}
                opacity={0.45}
              />
            ))}
            {[28, 64, 100, 136, 172].map((px) => (
              <circle key={px} cx={px} cy={156} r={7} fill="#E11D48" stroke="#FFFFFF" strokeWidth={2} />
            ))}
            {[28, 64, 100, 136, 172].map((px) => (
              <line key={`s-${px}`} x1={px} y1={y0 + h} x2={px} y2={150} stroke={stroke} strokeWidth={2.4} />
            ))}
          </g>
        );
      }

      // --- CIRCUITS ---
      case 'wheatstone-bridge':
        return (
          <g>
            <polygon points="100,26 172,100 100,174 28,100" fill={fill} fillOpacity={mode === 'solid' ? 0.3 : 0} stroke={stroke} strokeWidth={sw} />
            <line x1={100} y1={26} x2={100} y2={174} stroke={stroke} strokeWidth={sw} />
            <circle cx={100} cy={100} r={16} fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
          </g>
        );
      case 'rlc-circuit':
        return (
          <g>
            <rect x={24} y={40} width={152} height={116} fill="none" stroke={stroke} strokeWidth={sw} />
            <rect x={42} y={28} width={32} height={24} fill={fill} stroke={stroke} strokeWidth={1.6} />
            <path d="M 88 40 Q 96 20 104 40 Q 112 20 120 40" fill="none" stroke={stroke} strokeWidth={2} />
            <line x1={144} y1={24} x2={144} y2={56} stroke={stroke} strokeWidth={2.5} />
            <line x1={154} y1={24} x2={154} y2={56} stroke={stroke} strokeWidth={2.5} />
            <circle cx={100} cy={156} r={16} fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
          </g>
        );
      case 'phasor-diagram':
      case 'linear-phasor': {
        const vr = p('vr');
        const vl = p('vl');
        const vc = p('vc');
        const omegaDeg = p('omegaT');
        const showProj = p('showProjections') !== 0;
        const showRes = p('showResultant') !== 0;
        const showAxes = p('showAxes') !== 0;
        const pMode = element.phasorMode || (sid === 'linear-phasor' ? 'both' : 'circular');
        const cLbl = element.phasorCustomLabels || {};
        const customPts = (element.phasorPoints || []).filter((pt) => pt.visible !== false);

        const lblTitle =
          cLbl.title ??
          (pMode === 'linear' ? 'Linear Phasor' : pMode === 'both' ? 'Phasor → Linear' : 'LCR Phasor');
        const lblVR = cLbl.vr ?? 'V_R';
        const lblVL = cLbl.vl ?? 'V_L';
        const lblVC = cLbl.vc ?? 'V_C';
        const lblRes = cLbl.resultant ?? 'V';
        const lblAxisX = cLbl.axisX ?? 'Re (+x)';
        const lblAxisY = cLbl.axisY ?? '+j';
        const lblProj = cLbl.projection ?? 'P';
        const lblNegAmp = cLbl.negAmp ?? '−A';
        const lblPosAmp = cLbl.posAmp ?? '+A';
        const lblOrigin = cLbl.origin ?? 'O';

        const vNet = vl - vc;
        const vRes = Math.hypot(vr, vNet);
        const maxMag = Math.max(85, vr, vl, vc, vRes, ...customPts.map((cp) => cp.magnitude), 1);
        const th = (-omegaDeg * Math.PI) / 180; // CCW positive mathematically

        const clampBox = (v: number, lo = 18, hi = 182) => Math.max(lo, Math.min(hi, v));

        const drawArrow = (
          x1: number,
          y1: number,
          x2: number,
          y2: number,
          color: string,
          width = 2.2,
          dashArr?: string,
          keyStr?: string
        ) => {
          const len = Math.hypot(x2 - x1, y2 - y1);
          if (len < 3) return null;
          const ang = Math.atan2(y2 - y1, x2 - x1);
          const head = Math.min(7.5, Math.max(4.5, len * 0.25));
          const ax1 = x2 - head * Math.cos(ang - 0.45);
          const ay1 = y2 - head * Math.sin(ang - 0.45);
          const ax2 = x2 - head * Math.cos(ang + 0.45);
          const ay2 = y2 - head * Math.sin(ang + 0.45);
          return (
            <g key={keyStr}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={color}
                strokeWidth={width}
                strokeDasharray={dashArr}
                strokeLinecap="round"
              />
              <polygon points={`${x2},${y2} ${ax1},${ay1} ${ax2},${ay2}`} fill={color} />
            </g>
          );
        };

        const labelAt = (x: number, y: number, text: string, color: string, dy = 0, keyStr?: string, fSize = 9) => (
          <text
            key={keyStr}
            x={clampBox(x, 22, 178)}
            y={clampBox(y + dy, 14, 190)}
            fontSize={fSize}
            fontWeight={700}
            textAnchor="middle"
            dominantBaseline="middle"
            fill={color}
            fontFamily="IBM Plex Mono, monospace"
            stroke="#FFFFFF"
            strokeWidth={3}
            paintOrder="stroke"
          >
            {text}
          </text>
        );

        const arcPath = (cx: number, cy: number, radiusPx: number, aStart: number, aEnd: number) => {
          const sx = cx + radiusPx * Math.cos(aStart);
          const sy = cy + radiusPx * Math.sin(aStart);
          const ex = cx + radiusPx * Math.cos(aEnd);
          const ey = cy + radiusPx * Math.sin(aEnd);
          const sweep = aEnd < aStart ? 0 : 1;
          const large = Math.abs(aEnd - aStart) > Math.PI ? 1 : 0;
          return `M ${sx.toFixed(1)} ${sy.toFixed(1)} A ${radiusPx} ${radiusPx} 0 ${large} ${sweep} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
        };

        // --- PURE HORIZONTAL LINEAR PHASOR MODE ---
        if (pMode === 'linear') {
          const xL = 26;
          const xR = 174;
          const cx = 100;
          const yTrack = 82;
          const halfSpan = (xR - xL) / 2;
          const phiRad = Math.atan2(vNet, vr);
          const xOf = (mag: number, offsetRad = 0) =>
            cx + (mag / maxMag) * halfSpan * Math.cos(th - offsetRad);

          const xRes = xOf(vRes, phiRad);
          const xVR = xOf(vr, 0);
          const xVL = xOf(vl, Math.PI / 2);
          const xVC = xOf(vc, -Math.PI / 2);
          const normCos = Math.cos(th);
          const velSign = -Math.sin(th) >= 0 ? 1 : -1;
          const velLen = Math.max(8, Math.abs(Math.sin(th)) * 22);
          const pyWaveBase = 148;
          const wavePts = Array.from({ length: 42 }, (_, i) => {
            const u = i / 41;
            const wx = xL + u * (xR - xL);
            const wy = pyWaveBase - Math.cos(u * Math.PI * 2 + (omegaDeg * Math.PI) / 180) * 18;
            return `${i === 0 ? 'M' : 'L'} ${wx.toFixed(1)} ${wy.toFixed(1)}`;
          }).join(' ');

          return (
            <g>
              {mode === 'solid' && (
                <rect x={6} y={6} width={188} height={188} rx={10} fill={fill} fillOpacity={0.32} stroke="#CBD5E1" strokeWidth={1} />
              )}
              {labelAt(100, 18, `${lblTitle} · ωt=${Math.round(omegaDeg)}°`, '#0F172A', 0, 'lbl-title', 9)}

              {/* Linear capsule rail & ticks */}
              <rect x={xL - 8} y={yTrack - 13} width={xR - xL + 16} height={26} rx={13} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={1.5} />
              {showAxes && (
                <g>
                  <line x1={xL} y1={yTrack} x2={xR} y2={yTrack} stroke="#94A3B8" strokeWidth={1.3} />
                  {[-1, -0.5, 0, 0.5, 1].map((frac) => {
                    const tx = cx + frac * halfSpan;
                    return (
                      <line
                        key={frac}
                        x1={tx}
                        y1={yTrack - (frac === 0 ? 10 : 5)}
                        x2={tx}
                        y2={yTrack + (frac === 0 ? 10 : 5)}
                        stroke={frac === 0 ? '#0F172A' : '#CBD5E1'}
                        strokeWidth={frac === 0 ? 1.5 : 1}
                      />
                    );
                  })}
                  {labelAt(xL, yTrack + 21, lblNegAmp, '#475569', 0, 'lin-neg', 8.5)}
                  {labelAt(cx, yTrack + 21, lblOrigin, '#0F172A', 0, 'lin-org', 8.5)}
                  {labelAt(xR, yTrack + 21, lblPosAmp, '#475569', 0, 'lin-pos', 8.5)}
                  <text x={xR + 2} y={yTrack - 17} fontSize={7.5} fill="#64748B" textAnchor="end" fontFamily="IBM Plex Mono, monospace">
                    {lblAxisX}
                  </text>
                </g>
              )}

              {/* Component projection markers on the linear rail */}
              <line x1={cx} y1={yTrack} x2={xRes} y2={yTrack} stroke="#DC2626" strokeWidth={4} strokeLinecap="round" opacity={0.32} />
              {vl > 0 && <circle cx={xVL} cy={yTrack} r={4} fill="#0284C7" stroke="#FFFFFF" strokeWidth={1.2} />}
              {vc > 0 && <circle cx={xVC} cy={yTrack} r={4} fill="#EA580C" stroke="#FFFFFF" strokeWidth={1.2} />}
              <circle cx={xVR} cy={yTrack} r={4.3} fill="#059669" stroke="#FFFFFF" strokeWidth={1.2} />

              {/* Custom editable points on linear bar */}
              {customPts.map((cp) => {
                const cpx = cx + (cp.magnitude / maxMag) * halfSpan * Math.cos((-cp.angleDeg * Math.PI) / 180);
                return (
                  <g key={cp.id}>
                    <line x1={cpx} y1={yTrack - 18} x2={cpx} y2={yTrack + 10} stroke={cp.color} strokeWidth={1.1} strokeDasharray="2 2" />
                    <circle cx={cpx} cy={yTrack} r={4.5} fill={cp.color} stroke="#FFFFFF" strokeWidth={1.3} />
                    {labelAt(cpx, yTrack - 24, cp.label, cp.color, 0, `lp-${cp.id}`, 8.5)}
                  </g>
                );
              })}

              {/* Velocity vector above active dot */}
              {showProj && drawArrow(xRes, yTrack - 20, xRes + velSign * velLen, yTrack - 20, '#059669', 1.8, undefined, 'lin-vel')}

              {/* Primary active resultant dot P */}
              <circle cx={xRes} cy={yTrack} r={9.5} fill="#DC2626" fillOpacity={0.14} stroke="#DC2626" strokeWidth={1.1} strokeDasharray="2 2" />
              <circle cx={xRes} cy={yTrack} r={5.5} fill="#DC2626" stroke="#FFFFFF" strokeWidth={1.6} />
              {labelAt(xRes, yTrack - 32, `${lblProj} (${Math.round(normCos * 100)}%)`, '#B91C1C', 0, 'lin-p', 8.5)}

              {/* Bottom cosine wave aligned with Re(+x) */}
              {showProj && (
                <g>
                  <line x1={xL} y1={pyWaveBase} x2={xR} y2={pyWaveBase} stroke="#CBD5E1" strokeWidth={1} strokeDasharray="3 3" />
                  <path d={wavePts} fill="none" stroke="#2563EB" strokeWidth={1.8} />
                  <line x1={xRes} y1={yTrack + 10} x2={xRes} y2={pyWaveBase - 16} stroke="#DC2626" strokeWidth={1} strokeDasharray="2 2" opacity={0.5} />
                  <circle cx={xL} cy={pyWaveBase - normCos * 18} r={3.5} fill="#2563EB" />
                </g>
              )}
              <text x={100} y={182} fontSize={8.5} fontWeight={600} fill="#475569" textAnchor="middle" fontFamily="IBM Plex Mono, monospace">
                {`x = A cos(ωt) = ${normCos.toFixed(2)}A`}
              </text>
            </g>
          );
        }

        // --- BOTH MODE: CIRCULAR PHASOR ON TOP + VERTICAL PROJECTION DROP LINES ONTO HORIZONTAL LINEAR BAR BELOW ---
        if (pMode === 'both') {
          const cx = 100;
          const cy = 74;
          const rMax = 46;
          const scaleB = rMax / maxMag;
          const yTrack = 166;

          const ptB = (r: number, angleOffsetRad = 0) => ({
            x: cx + r * scaleB * Math.cos(th - angleOffsetRad),
            y: cy + r * scaleB * Math.sin(th - angleOffsetRad),
          });
          const tipPix = (r: number, angleOffsetRad = 0, extraPx = 13, angShift = 0) => ({
            x: cx + (r * scaleB + extraPx) * Math.cos(th - angleOffsetRad + angShift),
            y: cy + (r * scaleB + extraPx) * Math.sin(th - angleOffsetRad + angShift),
          });

          const pVR = ptB(vr, 0);
          const pVL = ptB(vl, Math.PI / 2);
          const pVC = ptB(vc, -Math.PI / 2);
          const pNet = ptB(Math.abs(vNet), vNet >= 0 ? Math.PI / 2 : -Math.PI / 2);
          const phiRad = Math.atan2(vNet, vr);
          const pRes = ptB(vRes, phiRad);
          const phiDeg = Math.round((phiRad * 180) / Math.PI);

          const pVRLbl = tipPix(vr, 0, 14, 0.22);
          const pVLLbl = tipPix(vl, Math.PI / 2, 13, 0);
          const pVCLbl = tipPix(vc, -Math.PI / 2, 13, 0);
          const pResLbl = tipPix(vRes, phiRad, 14, -0.14);

          return (
            <g>
              {mode === 'solid' && (
                <rect x={6} y={6} width={188} height={188} rx={10} fill={fill} fillOpacity={0.3} stroke="#CBD5E1" strokeWidth={1} />
              )}
              {labelAt(100, 15, `${lblTitle} · ωt=${Math.round(omegaDeg)}°`, '#0F172A', 0, 'lbl-title', 8.5)}

              {/* Upper Circular Axes & Orbit */}
              {showAxes && (
                <g>
                  <line x1={cx - rMax - 16} y1={cy} x2={cx + rMax + 16} y2={cy} stroke="#94A3B8" strokeWidth={1} />
                  <line x1={cx} y1={cy - rMax - 8} x2={cx} y2={cy + rMax + 8} stroke="#94A3B8" strokeWidth={1} />
                  <circle cx={cx} cy={cy} r={Math.max(18, vRes * scaleB)} fill="none" stroke="#94A3B8" strokeWidth={0.9} strokeDasharray="3 3" opacity={0.75} />
                  <text x={cx + rMax + 16} y={cy - 5} fontSize={7} fill="#64748B" textAnchor="end" fontFamily="IBM Plex Mono, monospace">
                    {lblAxisX}
                  </text>
                  <text x={cx + 5} y={cy - rMax - 4} fontSize={7} fill="#64748B" fontFamily="IBM Plex Mono, monospace">
                    {lblAxisY}
                  </text>
                </g>
              )}

              {/* Vertical Projection Drop Lines Straight Down from Rotating Vectors -> Linear Bar */}
              {showAxes && (
                <g strokeLinecap="round">
                  {vl > 0 && (
                    <line x1={pVL.x} y1={pVL.y} x2={pVL.x} y2={yTrack} stroke="#0284C7" strokeWidth={1.15} strokeDasharray="3 2.5" opacity={0.72} />
                  )}
                  {vc > 0 && (
                    <line x1={pVC.x} y1={pVC.y} x2={pVC.x} y2={yTrack} stroke="#EA580C" strokeWidth={1.15} strokeDasharray="3 2.5" opacity={0.72} />
                  )}
                  <line x1={pVR.x} y1={pVR.y} x2={pVR.x} y2={yTrack} stroke="#059669" strokeWidth={1.25} strokeDasharray="3 2.5" opacity={0.78} />
                  {showRes && (
                    <line x1={pRes.x} y1={pRes.y} x2={pRes.x} y2={yTrack} stroke="#DC2626" strokeWidth={1.45} strokeDasharray="3 2" opacity={0.88} />
                  )}
                </g>
              )}

              {/* Parallelogram dashed lines */}
              {showProj && showRes && Math.abs(vNet) > 1 && (
                <g stroke="#64748B" strokeWidth={1} strokeDasharray="2.5 2.5" fill="none">
                  <line x1={pVR.x} y1={pVR.y} x2={pRes.x} y2={pRes.y} />
                  <line x1={pNet.x} y1={pNet.y} x2={pRes.x} y2={pRes.y} />
                </g>
              )}

              {/* Circular Arrows */}
              {vl > 0 && drawArrow(cx, cy, pVL.x, pVL.y, '#0284C7', 2.0, undefined, 'b-VL')}
              {vc > 0 && drawArrow(cx, cy, pVC.x, pVC.y, '#EA580C', 2.0, undefined, 'b-VC')}
              {drawArrow(cx, cy, pVR.x, pVR.y, '#059669', 2.1, undefined, 'b-VR')}
              {Math.abs(vNet) > 2 && drawArrow(cx, cy, pNet.x, pNet.y, '#7C3AED', 1.7, undefined, 'b-Vnet')}
              {showRes && drawArrow(cx, cy, pRes.x, pRes.y, '#DC2626', 2.5, undefined, 'b-Vres')}

              {/* Lower Horizontal Linear Phasor Capsule Track */}
              <rect x={24} y={yTrack - 11} width={152} height={22} rx={11} fill="#FFFFFF" stroke="#64748B" strokeWidth={1.5} />
              <line x1={32} y1={yTrack} x2={168} y2={yTrack} stroke="#CBD5E1" strokeWidth={1.2} />
              <line x1={cx - rMax} y1={yTrack - 6} x2={cx - rMax} y2={yTrack + 6} stroke="#94A3B8" strokeWidth={1.2} />
              <line x1={cx} y1={yTrack - 8} x2={cx} y2={yTrack + 8} stroke="#0F172A" strokeWidth={1.4} />
              <line x1={cx + rMax} y1={yTrack - 6} x2={cx + rMax} y2={yTrack + 6} stroke="#94A3B8" strokeWidth={1.2} />
              {labelAt(cx - rMax, yTrack + 17, lblNegAmp, '#475569', 0, 'b-neg', 7.5)}
              {labelAt(cx, yTrack + 17, lblOrigin, '#0F172A', 0, 'b-org', 7.5)}
              {labelAt(cx + rMax, yTrack + 17, lblPosAmp, '#475569', 0, 'b-pos', 7.5)}

              {/* Active linear bar displacement */}
              {showRes && (
                <line x1={cx} y1={yTrack} x2={pRes.x} y2={yTrack} stroke="#DC2626" strokeWidth={3.5} strokeLinecap="round" opacity={0.32} />
              )}

              {/* Projected Dots on Horizontal Linear Track */}
              {vl > 0 && <circle cx={pVL.x} cy={yTrack} r={3.6} fill="#0284C7" stroke="#FFFFFF" strokeWidth={1.1} />}
              {vc > 0 && <circle cx={pVC.x} cy={yTrack} r={3.6} fill="#EA580C" stroke="#FFFFFF" strokeWidth={1.1} />}
              <circle cx={pVR.x} cy={yTrack} r={3.8} fill="#059669" stroke="#FFFFFF" strokeWidth={1.1} />

              {/* Custom editable points with vertical projection drop to linear bar */}
              {customPts.map((cp) => {
                const cTh = (-cp.angleDeg * Math.PI) / 180;
                const rr = Math.min(rMax, cp.magnitude * scaleB);
                const cpx = cx + rr * Math.cos(cTh);
                const cpy = cy + rr * Math.sin(cTh);
                return (
                  <g key={cp.id}>
                    <line x1={cx} y1={cy} x2={cpx} y2={cpy} stroke={cp.color} strokeWidth={1.2} strokeDasharray="2 2" />
                    <line x1={cpx} y1={cpy} x2={cpx} y2={yTrack} stroke={cp.color} strokeWidth={1.1} strokeDasharray="2 2" opacity={0.75} />
                    <circle cx={cpx} cy={cpy} r={3.8} fill={cp.color} stroke="#FFFFFF" strokeWidth={1.2} />
                    <circle cx={cpx} cy={yTrack} r={3.8} fill={cp.color} stroke="#FFFFFF" strokeWidth={1.2} />
                    {labelAt(cpx, cpy - 9, cp.label, cp.color, 0, `bp-${cp.id}`, 8)}
                  </g>
                );
              })}

              {/* Primary Resultant Drag Handle + Linear Dot */}
              {showRes && (
                <>
                  <circle cx={pRes.x} cy={pRes.y} r={7.5} fill="#DC2626" fillOpacity={0.14} stroke="#DC2626" strokeWidth={1} strokeDasharray="2 2" />
                  <circle cx={pRes.x} cy={yTrack} r={6.5} fill="#DC2626" fillOpacity={0.16} stroke="#DC2626" strokeWidth={1} strokeDasharray="2 2" />
                  <circle cx={pRes.x} cy={yTrack} r={4.6} fill="#DC2626" stroke="#FFFFFF" strokeWidth={1.4} />
                  {labelAt(pRes.x, yTrack - 16, lblProj, '#B91C1C', 0, 'b-proj', 8)}
                </>
              )}

              {/* Arcs & Crisp Non-overlapping Labels */}
              {showProj && showRes && Math.abs(phiDeg) >= 3 && (
                <path d={arcPath(cx, cy, 17, th, th - phiRad)} fill="none" stroke="#DC2626" strokeWidth={1.3} />
              )}
              {showProj && omegaDeg > 3 && omegaDeg < 357 && (
                <path d={arcPath(cx, cy, 10, 0, th)} fill="none" stroke="#2563EB" strokeWidth={1.2} />
              )}

              <circle cx={cx} cy={cy} r={2.8} fill="#0F172A" stroke="#FFFFFF" strokeWidth={1} />
              {labelAt(pVRLbl.x, pVRLbl.y, lblVR, '#047857', 0, 'b-lbl-vr', 8)}
              {vl > 0 && labelAt(pVLLbl.x, pVLLbl.y, lblVL, '#0369A1', 0, 'b-lbl-vl', 8)}
              {vc > 0 && labelAt(pVCLbl.x, pVCLbl.y, lblVC, '#C2410C', 0, 'b-lbl-vc', 8)}
              {showRes && labelAt(pResLbl.x, pResLbl.y, `${lblRes} (${Math.round(vRes)})`, '#B91C1C', 0, 'b-lbl-res', 8)}
            </g>
          );
        }

        // --- DEFAULT CIRCULAR LCR PHASOR MODE (Non-overlapping pixel-spaced labels) ---
        const scale = 64 / maxMag;
        const cx = 100;
        const cy = 104;
        const pt = (r: number, angleOffsetRad = 0) => ({
          x: cx + r * scale * Math.cos(th - angleOffsetRad),
          y: cy + r * scale * Math.sin(th - angleOffsetRad),
        });
        const labelPix = (mag: number, angleOffsetRad: number, padPx: number, shiftRad = 0) => ({
          x: cx + (mag * scale + padPx) * Math.cos(th - angleOffsetRad + shiftRad),
          y: cy + (mag * scale + padPx) * Math.sin(th - angleOffsetRad + shiftRad),
        });

        const pI = pt(Math.min(maxMag * 0.52, vr * 0.6), 0);
        const pVR = pt(vr, 0);
        const pVL = pt(vl, Math.PI / 2);
        const pVC = pt(vc, -Math.PI / 2);
        const pNet = pt(Math.abs(vNet), vNet >= 0 ? Math.PI / 2 : -Math.PI / 2);
        const phiRad = Math.atan2(vNet, vr);
        const pRes = pt(vRes, phiRad);
        const phiDeg = Math.round((phiRad * 180) / Math.PI);
        const resR = vRes * scale;

        // Place V_R clockwise away from φ wedge, Resultant counter-clockwise away from φ wedge
        const pVRTipLabel = labelPix(vr, 0, 17, phiDeg >= 0 ? 0.24 : -0.24);
        const pVLTipLabel = labelPix(vl, Math.PI / 2, 14, 0);
        const pVCTipLabel = labelPix(vc, -Math.PI / 2, 14, 0);
        const pResLabel = labelPix(vRes, phiRad, 17, phiDeg >= 0 ? -0.14 : 0.14);

        return (
          <g>
            {mode === 'solid' && (
              <rect
                x={6}
                y={6}
                width={188}
                height={188}
                rx={10}
                fill={fill}
                fillOpacity={0.35}
                stroke="#CBD5E1"
                strokeWidth={1}
              />
            )}

            {showAxes && (
              <g>
                <line x1={18} y1={cy} x2={182} y2={cy} stroke="#94A3B8" strokeWidth={1} />
                <line x1={cx} y1={24} x2={cx} y2={184} stroke="#94A3B8" strokeWidth={1} />
                <circle
                  cx={cx}
                  cy={cy}
                  r={Math.max(24, resR)}
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth={0.9}
                  strokeDasharray="3 3"
                  opacity={0.7}
                />
                <text x={179} y={cy - 6} fontSize={7.5} fill="#64748B" textAnchor="end" fontFamily="IBM Plex Mono, monospace">
                  {lblAxisX}
                </text>
                <text x={cx + 6} y={30} fontSize={7.5} fill="#64748B" fontFamily="IBM Plex Mono, monospace">
                  {lblAxisY}
                </text>
              </g>
            )}

            {showProj && showRes && Math.abs(vNet) > 1 && (
              <g stroke="#64748B" strokeWidth={1.1} strokeDasharray="3 3" fill="none">
                <line x1={pVR.x} y1={pVR.y} x2={pRes.x} y2={pRes.y} />
                <line x1={pNet.x} y1={pNet.y} x2={pRes.x} y2={pRes.y} />
              </g>
            )}

            {drawArrow(cx, cy, pI.x, pI.y, '#0F172A', 1.6, '2 2', 'arr-I')}
            {vl > 0 && drawArrow(cx, cy, pVL.x, pVL.y, '#0284C7', 2.3, undefined, 'arr-VL')}
            {vc > 0 && drawArrow(cx, cy, pVC.x, pVC.y, '#EA580C', 2.3, undefined, 'arr-VC')}
            {drawArrow(cx, cy, pVR.x, pVR.y, '#059669', 2.4, undefined, 'arr-VR')}
            {Math.abs(vNet) > 2 && drawArrow(cx, cy, pNet.x, pNet.y, '#7C3AED', 2.0, undefined, 'arr-Vnet')}
            {showRes && drawArrow(cx, cy, pRes.x, pRes.y, '#DC2626', 2.9, undefined, 'arr-Vres')}

            {/* Custom editable plotted points on circular phasor */}
            {customPts.map((cp) => {
              const cTh = (-cp.angleDeg * Math.PI) / 180;
              const cpx = cx + cp.magnitude * scale * Math.cos(cTh);
              const cpy = cy + cp.magnitude * scale * Math.sin(cTh);
              const lx = cx + (cp.magnitude * scale + 13) * Math.cos(cTh);
              const ly = cy + (cp.magnitude * scale + 13) * Math.sin(cTh);
              return (
                <g key={cp.id}>
                  <line x1={cx} y1={cy} x2={cpx} y2={cpy} stroke={cp.color} strokeWidth={1.3} strokeDasharray="3 2" />
                  <circle cx={cpx} cy={cpy} r={4.5} fill={cp.color} stroke="#FFFFFF" strokeWidth={1.4} />
                  {labelAt(lx, ly, `${cp.label}`, cp.color, 0, `cp-${cp.id}`, 8.5)}
                </g>
              );
            })}

            {showProj && showRes && Math.abs(phiDeg) >= 3 && (
              <g>
                <path d={arcPath(cx, cy, 22, th, th - phiRad)} fill="none" stroke="#DC2626" strokeWidth={1.5} />
                {labelAt(
                  cx + 31 * Math.cos(th - phiRad / 2),
                  cy + 31 * Math.sin(th - phiRad / 2),
                  `φ=${phiDeg}°`,
                  '#DC2626',
                  0,
                  'lbl-phi',
                  8
                )}
              </g>
            )}

            {showProj && omegaDeg > 3 && omegaDeg < 357 && (
              <g>
                <path d={arcPath(cx, cy, 13, 0, th)} fill="none" stroke="#2563EB" strokeWidth={1.3} />
                {labelAt(cx + 19 * Math.cos(th / 2), cy + 19 * Math.sin(th / 2), 'ωt', '#2563EB', 0, 'lbl-wt', 8)}
              </g>
            )}

            {showRes && (
              <circle cx={pRes.x} cy={pRes.y} r={8.5} fill="#DC2626" fillOpacity={0.12} stroke="#DC2626" strokeWidth={1} strokeDasharray="2 2" />
            )}

            <circle cx={cx} cy={cy} r={3.2} fill="#0F172A" stroke="#FFFFFF" strokeWidth={1.2} />

            {labelAt(pVRTipLabel.x, pVRTipLabel.y, `${lblVR} (${vr})`, '#047857', 0, 'lbl-VR', 8.5)}
            {vl > 0 && labelAt(pVLTipLabel.x, pVLTipLabel.y, `${lblVL} (${vl})`, '#0369A1', 0, 'lbl-VL', 8.5)}
            {vc > 0 && labelAt(pVCTipLabel.x, pVCTipLabel.y, `${lblVC} (${vc})`, '#C2410C', 0, 'lbl-VC', 8.5)}
            {showRes && labelAt(pResLabel.x, pResLabel.y, `${lblRes} (${Math.round(vRes)})`, '#B91C1C', 0, 'lbl-Vres', 8.5)}
            {labelAt(100, 17, `${lblTitle} · ωt=${Math.round(omegaDeg)}°`, '#0F172A', 0, 'lbl-title', 9)}
          </g>
        );
      }
      case 'solenoid': {
        const turns = Math.max(4, Math.round(p('coilTurns') || 6));
        return (
          <g>
            <rect x={36} y={64} width={128} height={72} rx={6} fill={fill} fillOpacity={mode === 'solid' ? 0.45 : 0} stroke={stroke} strokeWidth={1.5} />
            {Array.from({ length: turns }).map((_, i) => {
              const cx = 46 + (i / Math.max(1, turns - 1)) * 108;
              return <ellipse key={i} cx={cx} cy={100} rx={8} ry={40} fill="none" stroke="#1D4ED8" strokeWidth={2.2} />;
            })}
          </g>
        );
      }
      case 'pn-diode': {
        const dw = p('depletionWidth') || 24;
        return (
          <g>
            <rect x={20} y={44} width={160} height={112} fill={fill} stroke={stroke} strokeWidth={sw} />
            <rect x={100 - dw / 2} y={44} width={dw} height={112} fill="#E2E8F0" stroke={stroke} strokeWidth={1.5} strokeDasharray="4 3" />
          </g>
        );
      }
      case 'elec-galvanometer':
      case 'elec-voltmeter':
      case 'elec-ammeter': {
        const defl = sid === 'elec-galvanometer' ? p('deflection') : -40 + ((p('needlePos') || 45) / 100) * 80;
        return (
          <g>
            <line x1={10} y1={100} x2={52} y2={100} stroke={stroke} strokeWidth={sw} />
            <line x1={148} y1={100} x2={190} y2={100} stroke={stroke} strokeWidth={sw} />
            <circle cx={100} cy={100} r={48} fill={fill} stroke={stroke} strokeWidth={sw} />
            <line
              x1={100}
              y1={100}
              x2={100 + 36 * Math.sin((defl * Math.PI) / 180)}
              y2={100 - 36 * Math.cos((defl * Math.PI) / 180)}
              stroke="#DC2626"
              strokeWidth={2.2}
            />
          </g>
        );
      }
      case 'elec-resistor': {
        const peaks = Math.max(3, Math.round(p('zigzags') || 5));
        let d = 'M 10 100 L 40 100';
        for (let i = 0; i < peaks; i++) {
          const x = 40 + ((i + 0.5) / peaks) * 120;
          d += ` L ${x} ${i % 2 === 0 ? 74 : 126}`;
        }
        d += ' L 160 100 L 190 100';
        return <path d={d} fill="none" stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />;
      }
      case 'elec-switch':
      case 'elec-plug-key': {
        const closed = p('closed') === 1;
        return (
          <g>
            <line x1={10} y1={100} x2={64} y2={100} stroke={stroke} strokeWidth={sw} />
            <line x1={136} y1={100} x2={190} y2={100} stroke={stroke} strokeWidth={sw} />
            <circle cx={64} cy={100} r={5} fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
            <circle cx={136} cy={100} r={5} fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
            <line x1={64} y1={100} x2={136} y2={closed ? 100 : 62} stroke={stroke} strokeWidth={2.5} />
          </g>
        );
      }
      case 'elec-battery':
      case 'elec-cell': {
        const cells = sid === 'elec-cell' ? 1 : Math.max(2, Math.round(p('cells') || 3));
        return (
          <g>
            <line x1={10} y1={100} x2={56} y2={100} stroke={stroke} strokeWidth={sw} />
            <line x1={144} y1={100} x2={190} y2={100} stroke={stroke} strokeWidth={sw} />
            {Array.from({ length: cells }).map((_, i) => {
              const x = 60 + (i * 80) / Math.max(1, cells);
              return (
                <g key={i}>
                  <line x1={x} y1={66} x2={x} y2={134} stroke={stroke} strokeWidth={2.4} />
                  <line x1={x + 12} y1={84} x2={x + 12} y2={116} stroke={stroke} strokeWidth={4} />
                </g>
              );
            })}
          </g>
        );
      }
      case 'elec-bulb': {
        const lit = p('lit') === 1;
        return (
          <g>
            <line x1={10} y1={100} x2={60} y2={100} stroke={stroke} strokeWidth={sw} />
            <line x1={140} y1={100} x2={190} y2={100} stroke={stroke} strokeWidth={sw} />
            <circle cx={100} cy={100} r={40} fill={lit ? '#FEF08A' : fill} stroke={stroke} strokeWidth={sw} />
            <line x1={74} y1={74} x2={126} y2={126} stroke={stroke} strokeWidth={2} />
            <line x1={126} y1={74} x2={74} y2={126} stroke={stroke} strokeWidth={2} />
          </g>
        );
      }
      case 'elec-rheostat': {
        const wx = 42 + ((p('wiperPos') || 50) / 100) * 116;
        return (
          <g>
            <line x1={10} y1={100} x2={40} y2={100} stroke={stroke} strokeWidth={sw} />
            <line x1={160} y1={100} x2={190} y2={100} stroke={stroke} strokeWidth={sw} />
            <rect x={40} y={82} width={120} height={36} fill={fill} stroke={stroke} strokeWidth={sw} />
            <polyline points={`${wx},44 ${wx},82`} fill="none" stroke="#DC2626" strokeWidth={2.5} />
            <polygon points={`${wx},82 ${wx - 6},70 ${wx + 6},70`} fill="#DC2626" />
          </g>
        );
      }
      case 'elec-coil':
        return (
          <g>
            <line x1={10} y1={100} x2={34} y2={100} stroke={stroke} strokeWidth={sw} />
            <line x1={166} y1={100} x2={190} y2={100} stroke={stroke} strokeWidth={sw} />
            <path d="M 34 100 Q 48 60 62 100 Q 76 60 90 100 Q 104 60 118 100 Q 132 60 146 100 Q 156 70 166 100" fill="none" stroke={stroke} strokeWidth={2.5} />
          </g>
        );
      case 'elec-magnet':
        return (
          <g>
            <rect x={28} y={76} width={72} height={48} fill="#FCA5A5" stroke={stroke} strokeWidth={sw} />
            <rect x={100} y={76} width={72} height={48} fill="#93C5FD" stroke={stroke} strokeWidth={sw} />
            {!isMargin && p('showField') === 1 && (
              <>
                <path d="M 48 76 C 48 22, 152 22, 152 76" fill="none" stroke="#64748B" strokeWidth={1.3} strokeDasharray="4 3" />
                <path d="M 48 124 C 48 178, 152 178, 152 124" fill="none" stroke="#64748B" strokeWidth={1.3} strokeDasharray="4 3" />
              </>
            )}
          </g>
        );
      case 'elec-node': {
        const ring = p('dotStyle') === 1;
        return (
          <g>
            <line x1={38} y1={100} x2={162} y2={100} stroke={stroke} strokeWidth={2.5} opacity={0.4} />
            <line x1={100} y1={38} x2={100} y2={162} stroke={stroke} strokeWidth={2.5} opacity={0.4} />
            <circle cx={100} cy={100} r={34} fill={ring ? '#FFFFFF' : fill} stroke={ring ? '#D97706' : '#FFFFFF'} strokeWidth={ring ? 10 : 6} />
            {ring && <circle cx={100} cy={100} r={10} fill="#D97706" />}
          </g>
        );
      }
      case 'elec-ground': {
        const bars = Math.max(2, Math.min(4, Math.round(p('bars') || 3)));
        return (
          <g>
            <line x1={100} y1={16} x2={100} y2={104} stroke={stroke} strokeWidth={3.5} strokeLinecap="round" />
            {Array.from({ length: bars }).map((_, i) => {
              const halfW = Math.max(12, 62 - i * 16);
              const y = 104 + i * 24;
              return (
                <line
                  key={i}
                  x1={100 - halfW}
                  y1={y}
                  x2={100 + halfW}
                  y2={y}
                  stroke={stroke}
                  strokeWidth={3.5}
                  strokeLinecap="round"
                />
              );
            })}
          </g>
        );
      }
      case 'elec-capacitor': {
        const gap = Math.max(12, Math.min(48, p('plateGap') || 24));
        const xL = 100 - gap / 2;
        const xR = 100 + gap / 2;
        return (
          <g>
            <line x1={10} y1={100} x2={xL} y2={100} stroke={stroke} strokeWidth={sw} />
            <line x1={xR} y1={100} x2={190} y2={100} stroke={stroke} strokeWidth={sw} />
            <line x1={xL} y1={52} x2={xL} y2={148} stroke={stroke} strokeWidth={4} strokeLinecap="round" />
            <line x1={xR} y1={52} x2={xR} y2={148} stroke={stroke} strokeWidth={4} strokeLinecap="round" />
          </g>
        );
      }
      case 'elec-diode-sym': {
        const rev = p('reversed') === 1;
        return (
          <g transform={rev ? 'rotate(180 100 100)' : undefined}>
            <line x1={10} y1={100} x2={72} y2={100} stroke={stroke} strokeWidth={sw} />
            <line x1={128} y1={100} x2={190} y2={100} stroke={stroke} strokeWidth={sw} />
            <polygon points="72,62 72,138 128,100" fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            <line x1={128} y1={62} x2={128} y2={138} stroke={stroke} strokeWidth={3.8} strokeLinecap="round" />
          </g>
        );
      }
      case 'elec-ac-source': {
        const phase = ((p('phaseDeg') || 0) * Math.PI) / 180;
        const wavePts = Array.from({ length: 28 }, (_, i) => {
          const u = i / 27;
          const x = 66 + u * 68;
          const y = 100 - Math.sin(u * Math.PI * 2 + phase) * 20;
          return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
        }).join(' ');
        return (
          <g>
            <line x1={10} y1={100} x2={52} y2={100} stroke={stroke} strokeWidth={sw} />
            <line x1={148} y1={100} x2={190} y2={100} stroke={stroke} strokeWidth={sw} />
            <circle cx={100} cy={100} r={48} fill={fill} stroke={stroke} strokeWidth={sw} />
            <path d={wavePts} fill="none" stroke="#DC2626" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      }

      // --- CHEMISTRY & BIOLOGY ---
      case 'titration-burette': {
        const bLvl = Math.max(5, Math.min(95, p('buretteLevel') || 62));
        const fLvl = Math.max(10, Math.min(85, p('flaskLevel') || 45));
        const openTap = p('stopcockOpen') === 1;
        return (
          <g>
            <rect x={68} y={14} width={16} height={96} rx={1.5} fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <>
                <rect x={70} y={110 - (bLvl / 100) * 86} width={12} height={(bLvl / 100) * 86} fill="#F472B6" fillOpacity={0.78} />
                {[28, 42, 56, 70, 84, 98].map((gy) => (
                  <line key={gy} x1={68} y1={gy} x2={75} y2={gy} stroke={stroke} strokeWidth={1.1} />
                ))}
              </>
            )}
            <line x1={76} y1={110} x2={76} y2={134} stroke={stroke} strokeWidth={2} />
            {/* Stopcock valve */}
            <circle cx={76} cy={120} r={4.5} fill="#FFFFFF" stroke={stroke} strokeWidth={1.5} />
            <line
              x1={openTap ? 76 : 69}
              y1={openTap ? 113 : 120}
              x2={openTap ? 76 : 83}
              y2={openTap ? 127 : 120}
              stroke="#0F172A"
              strokeWidth={2.2}
              strokeLinecap="round"
            />
            {openTap && !isMargin && (
              <circle cx={76} cy={138} r={2.2} fill="#F472B6" />
            )}
            <polygon points="64,138 88,138 112,188 40,188" fill={fill} fillOpacity={mode === 'solid' ? 0.32 : 0} stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <polygon points={`${58 - (fLvl / 100) * 8},${188 - (fLvl / 100) * 32} ${94 + (fLvl / 100) * 8},${188 - (fLvl / 100) * 32} 109,186 43,186`} fill="#FBCFE8" />
            )}
          </g>
        );
      }
      case 'conical-flask': {
        const lvl = Math.max(8, Math.min(90, p('liquidLevel') || 52));
        return (
          <g>
            <polygon points="82,22 118,22 118,62 168,176 32,176 82,62" fill="#FFFFFF" stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            <line x1={78} y1={22} x2={122} y2={22} stroke={stroke} strokeWidth={sw + 0.6} strokeLinecap="round" />
            {!isMargin && (
              <>
                <polygon points={`${56},${176 - lvl * 0.9} ${144},${176 - lvl * 0.9} 165,174 35,174`} fill={fill} fillOpacity={0.85} />
                <ellipse cx={100} cy={176 - lvl * 0.9} rx={44} ry={4} fill={fill} stroke={stroke} strokeWidth={0.8} strokeOpacity={0.35} />
              </>
            )}
          </g>
        );
      }
      case 'graduated-beaker': {
        const lvl = Math.max(8, Math.min(90, p('liquidLevel') || 52));
        return (
          <g>
            <rect x={44} y={32} width={112} height={144} rx={5} fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
            <path d="M 38 32 L 44 32 M 156 32 L 164 32" stroke={stroke} strokeWidth={sw + 0.5} strokeLinecap="round" />
            {!isMargin && (
              <>
                <rect x={46} y={175 - lvl * 1.2} width={108} height={lvl * 1.2} rx={2} fill={fill} fillOpacity={0.85} />
                {[60, 88, 116, 144].map((y) => (
                  <line key={y} x1={44} y1={y} x2={64} y2={y} stroke={stroke} strokeWidth={1.2} />
                ))}
              </>
            )}
          </g>
        );
      }
      case 'round-bottom-flask': {
        const lvl = Math.max(10, Math.min(85, p('liquidLevel') || 50));
        const flame = p('flameHeight') ?? 0;
        const r = 44;
        const cy = 104;
        const liqTop = cy + r - (lvl / 100) * (r * 1.65);
        return (
          <g>
            <defs>
              <clipPath id={`rbf-clip-${element.id}`}>
                <circle cx={100} cy={cy} r={r - 1.5} />
              </clipPath>
            </defs>
            <rect x={85} y={18} width={30} height={48} fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
            <line x1={80} y1={18} x2={120} y2={18} stroke={stroke} strokeWidth={sw + 0.8} strokeLinecap="round" />
            <circle cx={100} cy={cy} r={r} fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <g clipPath={`url(#rbf-clip-${element.id})`}>
                <rect x={50} y={liqTop} width={100} height={110} fill={fill} fillOpacity={0.88} />
                <line x1={54} y1={liqTop} x2={146} y2={liqTop} stroke={stroke} strokeWidth={1} strokeOpacity={0.35} />
              </g>
            )}
            <circle cx={100} cy={cy} r={r} fill="none" stroke={stroke} strokeWidth={sw} />
            {!isMargin && flame > 5 && (
              <>
                <line x1={48} y1={154} x2={152} y2={154} stroke={stroke} strokeWidth={2.8} />
                <polygon
                  points={`100,${184 - (flame / 100) * 26} 88,186 112,186`}
                  fill="#F97316"
                />
              </>
            )}
          </g>
        );
      }
      case 'distillation-setup':
        return (
          <g>
            <circle cx={46} cy={120} r={28} fill={fill} stroke={stroke} strokeWidth={sw} />
            <rect x={38} y={62} width={16} height={32} fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
            <polygon points="54,74 148,118 142,134 48,90" fill="#E0F2FE" stroke={stroke} strokeWidth={1.8} />
            <rect x={144} y={132} width={36} height={44} fill={fill} stroke={stroke} strokeWidth={sw} />
          </g>
        );
      case 'galvanic-cell':
        return (
          <g>
            <rect x={22} y={70} width={64} height={98} fill={fill} stroke={stroke} strokeWidth={sw} />
            <rect x={114} y={70} width={64} height={98} fill={fill} stroke={stroke} strokeWidth={sw} />
            <rect x={38} y={54} width={12} height={90} fill="#94A3B8" stroke={stroke} strokeWidth={1.5} />
            <rect x={150} y={54} width={12} height={90} fill="#D97706" stroke={stroke} strokeWidth={1.5} />
            <path d="M 68 96 L 68 50 L 132 50 L 132 96" fill="none" stroke={stroke} strokeWidth={8} />
            <circle cx={100} cy={22} r={14} fill="#FEF9C3" stroke={stroke} strokeWidth={1.8} />
            <polyline points="44,54 44,22 86,22" fill="none" stroke="#DC2626" strokeWidth={1.6} />
            <polyline points="156,54 156,22 114,22" fill="none" stroke="#1D4ED8" strokeWidth={1.6} />
          </g>
        );
      case 'benzene-ring': {
        const pts = Array.from({ length: 6 }, (_, i) => {
          const a = (i * Math.PI) / 3 - Math.PI / 2;
          return `${100 + 66 * Math.cos(a)},${100 + 66 * Math.sin(a)}`;
        }).join(' ');
        return (
          <g>
            <polygon points={pts} fill={fill} stroke={stroke} strokeWidth={sw} />
            {!isMargin && <circle cx={100} cy={100} r={40} fill="none" stroke={stroke} strokeWidth={2} />}
          </g>
        );
      }
      case 'cyclohexane-chair':
        return (
          <g>
            <polygon points="36,112 86,68 164,88 114,132" fill={fill} stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <>
                <line x1={86} y1={68} x2={86} y2={26} stroke="#DC2626" strokeWidth={2} />
                <line x1={164} y1={88} x2={190} y2={88} stroke="#1D4ED8" strokeWidth={2} />
              </>
            )}
          </g>
        );
      case 'chem-retort-stand': {
        const cy = (p('clampY') / 100) * 200;
        const armX = (p('clampArm') / 100) * 200;
        return (
          <g>
            {/* Heavy cast iron base */}
            <rect x={24} y={176} width={152} height={14} rx={3} fill="#475569" stroke={stroke} strokeWidth={sw} />
            {/* Vertical steel rod */}
            <rect x={44} y={14} width={9} height={164} rx={2} fill="#94A3B8" stroke={stroke} strokeWidth={1.8} />
            {/* Bosshead clamp block */}
            <rect x={39} y={cy - 8} width={19} height={16} rx={2} fill="#334155" stroke={stroke} strokeWidth={1.5} />
            {/* Horizontal clamp arm & jaws */}
            <line x1={58} y1={cy} x2={armX - 10} y2={cy} stroke="#475569" strokeWidth={4} strokeLinecap="round" />
            <path
              d={`M ${armX - 10} ${cy} C ${armX - 2} ${cy - 10}, ${armX + 10} ${cy - 8}, ${armX + 10} ${cy - 2} M ${armX - 10} ${cy} C ${armX - 2} ${cy + 10}, ${armX + 10} ${cy + 8}, ${armX + 10} ${cy + 2}`}
              fill="none"
              stroke={stroke}
              strokeWidth={2.5}
              strokeLinecap="round"
            />
          </g>
        );
      }
      case 'chem-bunsen-burner': {
        const fh = Math.max(0, Math.min(100, p('flameHeight') ?? 75));
        const blue = p('blueFlame') !== 0;
        const flameTip = 62 - (fh / 100) * 46;
        return (
          <g>
            {fh > 2 && !isMargin && (
              <>
                <path
                  d={`M 100 ${flameTip} Q 124 44 110 74 L 90 74 Q 76 44 100 ${flameTip} Z`}
                  fill={blue ? '#38BDF8' : '#FACC15'}
                  fillOpacity={0.8}
                  stroke={blue ? '#0284C7' : '#EA580C'}
                  strokeWidth={1.4}
                />
                <path
                  d={`M 100 ${flameTip + 14} Q 112 52 105 74 L 95 74 Q 88 52 100 ${flameTip + 14} Z`}
                  fill={blue ? '#1D4ED8' : '#F97316'}
                  fillOpacity={0.85}
                />
              </>
            )}
            {/* Barrel chimney */}
            <rect x={88} y={74} width={24} height={74} rx={2} fill="#CBD5E1" stroke={stroke} strokeWidth={sw} />
            {/* Air collar */}
            <rect x={84} y={136} width={32} height={14} rx={2} fill="#64748B" stroke={stroke} strokeWidth={1.6} />
            <circle cx={100} cy={143} r={3.5} fill={blue ? '#0F172A' : '#94A3B8'} />
            {/* Base */}
            <polygon points="64,178 136,178 122,158 78,158" fill="#475569" stroke={stroke} strokeWidth={sw} />
            <rect x={54} y={178} width={92} height={10} rx={3} fill="#334155" stroke={stroke} strokeWidth={1.6} />
            {/* Gas inlet nozzle */}
            <rect x={120} y={162} width={52} height={8} rx={2} fill="#D97706" stroke={stroke} strokeWidth={1.5} />
          </g>
        );
      }
      case 'chem-tripod-gauze':
        return (
          <g>
            {/* Wire gauze ceramic center */}
            <rect x={28} y={24} width={144} height={10} rx={2} fill="#CBD5E1" stroke={stroke} strokeWidth={1.8} />
            <ellipse cx={100} cy={24} rx={34} ry={4} fill="#F8FAFC" stroke="#64748B" strokeWidth={1.2} />
            {/* Tripod ring & legs */}
            <rect x={36} y={34} width={128} height={9} rx={2} fill="#475569" stroke={stroke} strokeWidth={1.8} />
            <line x1={48} y1={43} x2={26} y2={182} stroke={stroke} strokeWidth={4.5} strokeLinecap="round" />
            <line x1={100} y1={43} x2={100} y2={170} stroke="#64748B" strokeWidth={3.5} strokeLinecap="round" />
            <line x1={152} y1={43} x2={174} y2={182} stroke={stroke} strokeWidth={4.5} strokeLinecap="round" />
          </g>
        );
      case 'chem-test-tube':
      case 'chem-boiling-tube': {
        const lvl = Math.max(0, Math.min(85, p('liquidLevel') ?? 48));
        const hasStopper = sid === 'chem-boiling-tube' || p('hasStopper') === 1;
        const bubbles = sid === 'chem-boiling-tube' && p('showBubbles') !== 0;
        const wTube = sid === 'chem-boiling-tube' ? 58 : 44;
        const xL = 100 - wTube / 2;
        const liqH = (lvl / 100) * 136;
        return (
          <g>
            <defs>
              <clipPath id={`tt-clip-${element.id}`}>
                <rect x={xL + 1} y={24} width={wTube - 2} height={162} rx={wTube / 2} />
              </clipPath>
            </defs>
            <rect x={xL} y={22} width={wTube} height={164} rx={wTube / 2} fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
            {lvl > 1 && !isMargin && (
              <g clipPath={`url(#tt-clip-${element.id})`}>
                <rect x={xL} y={184 - liqH} width={wTube} height={liqH + 4} fill={fill} fillOpacity={0.85} />
                {bubbles && (
                  <>
                    <circle cx={92} cy={166} r={2.5} fill="#FFFFFF" fillOpacity={0.85} />
                    <circle cx={108} cy={150} r={3} fill="#FFFFFF" fillOpacity={0.85} />
                    <circle cx={99} cy={134} r={2} fill="#FFFFFF" fillOpacity={0.85} />
                  </>
                )}
              </g>
            )}
            <rect x={xL} y={22} width={wTube} height={164} rx={wTube / 2} fill="none" stroke={stroke} strokeWidth={sw} />
            {/* Rim or Stopper */}
            {hasStopper ? (
              <polygon points={`${xL - 3},12 ${xL + wTube + 3},12 ${xL + wTube - 2},30 ${xL + 2},30`} fill="#94A3B8" stroke={stroke} strokeWidth={1.8} />
            ) : (
              <line x1={xL - 5} y1={22} x2={xL + wTube + 5} y2={22} stroke={stroke} strokeWidth={sw + 0.6} strokeLinecap="round" />
            )}
          </g>
        );
      }
      case 'chem-separating-funnel': {
        const lvl = Math.max(10, Math.min(90, p('liquidLevel') ?? 58));
        const openTap = p('stopcockOpen') === 1;
        const liqY = 98 - (lvl / 100) * 58;
        return (
          <g>
            {/* Stopper */}
            <rect x={88} y={10} width={24} height={14} rx={2} fill="#94A3B8" stroke={stroke} strokeWidth={1.8} />
            {/* Pear-shaped funnel body */}
            <path d="M 86 24 L 114 24 L 142 74 C 144 98, 122 114, 108 118 L 108 188 L 92 188 L 92 118 C 78 114, 56 98, 58 74 Z" fill="#FFFFFF" stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
            {!isMargin && (
              <path d={`M 62 ${Math.max(44, liqY)} L 138 ${Math.max(44, liqY)} C 138 96, 120 112, 106 116 L 94 116 C 80 112, 62 96, 62 ${Math.max(44, liqY)} Z`} fill={fill} fillOpacity={0.82} />
            )}
            {/* Stopcock */}
            <circle cx={100} cy={146} r={7} fill="#FFFFFF" stroke={stroke} strokeWidth={1.8} />
            <line
              x1={openTap ? 100 : 88}
              y1={openTap ? 134 : 146}
              x2={openTap ? 100 : 112}
              y2={openTap ? 158 : 146}
              stroke="#0F172A"
              strokeWidth={2.8}
              strokeLinecap="round"
            />
          </g>
        );
      }
      case 'chem-liebig-condenser': {
        const flow = p('jacketFlow') !== 0;
        return (
          <g>
            {/* Outer cooling water jacket */}
            <rect x={34} y={48} width={132} height={104} rx={8} fill={flow ? fill : '#FFFFFF'} fillOpacity={flow ? 0.55 : 0.9} stroke={stroke} strokeWidth={sw} />
            {/* Water Out (Top Left) and Water In (Bottom Right) nozzles */}
            <rect x={52} y={18} width={14} height={30} fill={flow ? '#BAE6FD' : '#FFFFFF'} stroke={stroke} strokeWidth={1.8} />
            <rect x={134} y={152} width={14} height={30} fill={flow ? '#BAE6FD' : '#FFFFFF'} stroke={stroke} strokeWidth={1.8} />
            {/* Inner vapor/condensate tube */}
            <rect x={6} y={88} width={188} height={24} rx={4} fill="#FFFFFF" fillOpacity={0.92} stroke={stroke} strokeWidth={sw} />
            {!isMargin && flow && (
              <>
                <path d="M 141 188 L 141 162" stroke="#0284C7" strokeWidth={2} markerEnd="url(#arr-blue)" />
                <text x={59} y={13} textAnchor="middle" fontSize={10} fontWeight={700} fill="#0369A1">Out ↑</text>
                <text x={141} y={196} textAnchor="middle" fontSize={10} fontWeight={700} fill="#0369A1">In ↑</text>
              </>
            )}
          </g>
        );
      }
      case 'chem-gas-jar': {
        const gasLvl = Math.max(10, Math.min(95, p('gasLevel') ?? 64));
        const inv = p('inverted') === 1;
        const bodyH = 152;
        const gasH = (gasLvl / 100) * (bodyH - 14);
        return (
          <g>
            {inv ? (
              <>
                <path d="M 54 184 L 54 34 C 54 22, 146 22, 146 34 L 146 184" fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
                {!isMargin && (
                  <>
                    <path d={`M 56 ${36 + gasH} L 56 34 C 56 24, 144 24, 144 34 L 144 ${36 + gasH} Z`} fill={fill} fillOpacity={0.7} />
                    <rect x={56} y={36 + gasH} width={88} height={Math.max(0, 182 - (36 + gasH))} fill="#93C5FD" fillOpacity={0.55} />
                  </>
                )}
              </>
            ) : (
              <>
                <path d="M 54 20 L 54 172 C 54 182, 146 182, 146 172 L 146 20" fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
                <line x1={46} y1={20} x2={154} y2={20} stroke={stroke} strokeWidth={sw + 0.8} strokeLinecap="round" />
                {!isMargin && (
                  <rect x={56} y={172 - gasH} width={88} height={gasH} fill={fill} fillOpacity={0.7} />
                )}
              </>
            )}
          </g>
        );
      }
      case 'chem-water-trough': {
        const wLvl = Math.max(25, Math.min(88, p('waterLevel') ?? 68));
        const hasBeehive = p('hasBeehive') !== 0;
        const wH = (wLvl / 100) * 124;
        return (
          <g>
            <path d="M 20 34 L 20 170 L 180 170 L 180 34" fill="#FFFFFF" stroke={stroke} strokeWidth={sw + 0.5} strokeLinejoin="round" />
            {!isMargin && (
              <rect x={23} y={168 - wH} width={154} height={wH} fill={fill} fillOpacity={0.72} />
            )}
            {hasBeehive && (
              <path d="M 76 168 L 82 132 L 126 132 L 132 168 Z" fill="#CBD5E1" stroke={stroke} strokeWidth={1.8} />
            )}
          </g>
        );
      }
      case 'chem-measuring-cylinder': {
        const lvl = Math.max(10, Math.min(95, p('liquidLevel') ?? 60));
        const liqH = (lvl / 100) * 136;
        return (
          <g>
            <rect x={68} y={20} width={64} height={154} rx={3} fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
            <rect x={44} y={174} width={112} height={12} rx={3} fill="#CBD5E1" stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <>
                <rect x={70} y={172 - liqH} width={60} height={liqH} fill={fill} fillOpacity={0.85} />
                {[38, 60, 82, 104, 126, 148].map((gy) => (
                  <line key={gy} x1={68} y1={gy} x2={88} y2={gy} stroke={stroke} strokeWidth={1.3} />
                ))}
              </>
            )}
          </g>
        );
      }
      case 'chem-thermometer': {
        const tC = Math.max(0, Math.min(150, p('tempC') ?? 78));
        const colH = (tC / 150) * 116;
        return (
          <g>
            <rect x={86} y={16} width={28} height={138} rx={14} fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
            <circle cx={100} cy={166} r={20} fill="#EF4444" stroke={stroke} strokeWidth={sw} />
            <rect x={95} y={148 - colH} width={10} height={colH + 14} rx={4} fill="#EF4444" />
            {!isMargin &&
              [34, 58, 82, 106, 130].map((ty) => (
                <line key={ty} x1={86} y1={ty} x2={96} y2={ty} stroke={stroke} strokeWidth={1.2} />
              ))}
          </g>
        );
      }
      case 'chem-evaporating-dish': {
        const lvl = Math.max(0, Math.min(85, p('liquidLevel') ?? 52));
        return (
          <g>
            <path d="M 26 62 C 34 152, 166 152, 174 62 Z" fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
            {lvl > 5 && !isMargin && (
              <path d={`M ${48} ${102 - (lvl / 100) * 28} Q 100 ${150} ${152} ${102 - (lvl / 100) * 28} Z`} fill={fill} fillOpacity={0.8} />
            )}
            <path d="M 26 62 C 34 152, 166 152, 174 62" fill="none" stroke={stroke} strokeWidth={sw} />
            <ellipse cx={100} cy={62} rx={74} ry={10} fill="#FFFFFF" fillOpacity={0.35} stroke={stroke} strokeWidth={1.6} />
          </g>
        );
      }
      case 'dna-helix':
        return (
          <g>
            <path d="M 52 24 C 156 54, 44 100, 148 134 C 164 150, 100 176, 52 184" fill="none" stroke="#1D4ED8" strokeWidth={3.5} />
            <path d="M 148 24 C 44 54, 156 100, 52 134 C 36 150, 100 176, 148 184" fill="none" stroke="#DC2626" strokeWidth={3.5} />
            {!isMargin &&
              [44, 72, 104, 134, 162].map((y, i) => (
                <line key={i} x1={68} y1={y} x2={132} y2={y} stroke={stroke} strokeWidth={2} />
              ))}
          </g>
        );
      case 'neuron':
        return (
          <g>
            <circle cx={48} cy={100} r={24} fill={fill} stroke={stroke} strokeWidth={sw} />
            <line x1={72} y1={100} x2={166} y2={100} stroke={stroke} strokeWidth={3} />
            {!isMargin && [92, 122, 152].map((x) => (
              <rect key={x - 14} x={x - 12} y={88} width={22} height={24} rx={8} fill="#BFDBFE" stroke={stroke} strokeWidth={1.5} />
            ))}
          </g>
        );
      case 'plant-cell':
        return (
          <g>
            <polygon points="44,24 156,24 184,100 156,176 44,176 16,100" fill={fill} stroke={stroke} strokeWidth={4} />
            {!isMargin && (
              <>
                <rect x={86} y={56} width={72} height={92} rx={18} fill="#BAE6FD" stroke="#0284C7" strokeWidth={1.8} />
                <circle cx={58} cy={78} r={18} fill="#C4B5FD" stroke="#7C3AED" strokeWidth={1.8} />
                <ellipse cx={60} cy={136} rx={14} ry={8} fill="#22C55E" stroke="#15803D" strokeWidth={1.4} />
              </>
            )}
          </g>
        );
      default:
        return <rect x={20} y={20} width={160} height={160} rx={8} fill={fill} stroke={stroke} strokeWidth={sw} />;
    }
  };

  const visibleDims = element.showDimensions ? element.dimensions.filter((d) => d.visible) : [];
  const dimText = visibleDims.map((d) => `${d.symbol}=${d.value}${d.unit}`).join(' · ');

  return (
    <svg
      viewBox="0 0 200 200"
      preserveAspectRatio={preserveAspect}
      className="w-full h-full overflow-visible"
    >
      {renderGeometry()}
      {element.showLabels &&
        element.labels.map((lbl) => (
          <text
            key={lbl.id}
            x={lbl.rx * 200}
            y={lbl.ry * 200}
            textAnchor={lbl.anchor || 'middle'}
            dominantBaseline="middle"
            fontSize={12}
            fontWeight={600}
            fontFamily="IBM Plex Mono, monospace"
            fill="#0F172A"
            stroke="#FFFFFF"
            strokeWidth={3}
            paintOrder="stroke"
          >
            {lbl.text}
          </text>
        ))}
      {element.showDimensions && dimText && (
        <text
          x={100}
          y={212}
          textAnchor="middle"
          fontSize={11}
          fontWeight={600}
          fontFamily="IBM Plex Mono, monospace"
          fill="#1D4ED8"
          stroke="#FFFFFF"
          strokeWidth={3}
          paintOrder="stroke"
        >
          {dimText}
        </text>
      )}
    </svg>
  );
};
