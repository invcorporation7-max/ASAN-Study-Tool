import React from 'react';
import type { ShapeElement } from '../types/board';
import { getSetupParam } from '../data/setupParams';

interface Props {
  element: ShapeElement;
  forExport?: boolean;
}

const PRESERVE_ASPECT_IDS = new Set([
  'mech-pulley',
  'inclined-pulley',
  'circle',
  'sphere',
]);

export const DiagramSvgRenderer: React.FC<Props> = ({ element }) => {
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
    PRESERVE_ASPECT_IDS.has(sid) || sid.startsWith('fbd-') ? 'xMidYMid meet' : 'none';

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

      // --- 3D SOLIDS ---
      case 'cube':
      case 'crystal-bcc':
      case 'crystal-fcc': {
        return (
          <g>
            <rect x={36} y={60} width={96} height={96} fill={fill} fillOpacity={mode === 'solid' ? 0.65 : 0} stroke={stroke} strokeWidth={sw} />
            <polygon points="36,60 72,30 168,30 132,60" fill={fill} fillOpacity={mode === 'solid' ? 0.85 : 0} stroke={stroke} strokeWidth={sw} />
            <polygon points="132,60 168,30 168,126 132,156" fill={fill} fillOpacity={mode === 'solid' ? 0.5 : 0} stroke={stroke} strokeWidth={sw} />
            {(isHollow || !isMargin) && (
              <g stroke={stroke} strokeWidth={1.2} strokeDasharray="5 4" opacity={0.6}>
                <line x1={72} y1={30} x2={72} y2={126} />
                <line x1={72} y1={126} x2={36} y2={156} />
                <line x1={72} y1={126} x2={168} y2={126} />
              </g>
            )}
            {sid === 'crystal-bcc' && !isMargin && (
              <>
                <circle cx={102} cy={93} r={10} fill="#DC2626" stroke="#FFFFFF" strokeWidth={1.5} />
                {[[36,60],[132,60],[36,156],[132,156],[72,30],[168,30],[72,126],[168,126]].map(([cx,cy], i) => (
                  <circle key={i} cx={cx} cy={cy} r={5} fill="#1D4ED8" stroke="#FFFFFF" strokeWidth={1.2} />
                ))}
              </>
            )}
            {sid === 'crystal-fcc' && !isMargin && (
              <>
                {[[36,60],[132,60],[36,156],[132,156],[72,30],[168,30],[72,126],[168,126]].map(([cx,cy], i) => (
                  <circle key={i} cx={cx} cy={cy} r={4.5} fill="#059669" stroke="#FFFFFF" strokeWidth={1.2} />
                ))}
                {[[84,108],[102,45],[150,93],[120,78],[54,93],[102,141]].map(([cx,cy], i) => (
                  <circle key={`f${i}`} cx={cx} cy={cy} r={6} fill="#F59E0B" stroke="#FFFFFF" strokeWidth={1.2} />
                ))}
              </>
            )}
          </g>
        );
      }
      case 'cuboid':
        return (
          <g>
            <rect x={24} y={66} width={118} height={88} fill={fill} fillOpacity={mode === 'solid' ? 0.65 : 0} stroke={stroke} strokeWidth={sw} />
            <polygon points="24,66 64,36 182,36 142,66" fill={fill} fillOpacity={mode === 'solid' ? 0.85 : 0} stroke={stroke} strokeWidth={sw} />
            <polygon points="142,66 182,36 182,124 142,154" fill={fill} fillOpacity={mode === 'solid' ? 0.5 : 0} stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <g stroke={stroke} strokeWidth={1.2} strokeDasharray="5 4" opacity={0.55}>
                <line x1={64} y1={36} x2={64} y2={124} />
                <line x1={64} y1={124} x2={24} y2={154} />
                <line x1={64} y1={124} x2={182} y2={124} />
              </g>
            )}
          </g>
        );
      case 'cylinder':
        return (
          <g>
            <path d="M 44 42 L 44 156 A 56 20 0 0 0 156 156 L 156 42 Z" fill={fill} stroke={stroke} strokeWidth={sw} />
            <ellipse cx={100} cy={42} rx={56} ry={20} fill={fill} stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <path d="M 44 156 A 56 20 0 0 1 156 156" fill="none" stroke={stroke} strokeWidth={1.2} strokeDasharray="4 4" opacity={0.6} />
            )}
          </g>
        );
      case 'cone':
        return (
          <g>
            <polygon points="100,24 38,158 162,158" fill={fill} stroke={stroke} strokeWidth={sw} />
            <ellipse cx={100} cy={158} rx={62} ry={18} fill={fill} stroke={stroke} strokeWidth={sw} />
            {!isMargin && <line x1={100} y1={24} x2={100} y2={158} stroke={stroke} strokeWidth={1.2} strokeDasharray="4 3" />}
          </g>
        );
      case 'frustum':
        return (
          <g>
            <polygon points="64,38 136,38 168,158 32,158" fill={fill} stroke={stroke} strokeWidth={sw} />
            <ellipse cx={100} cy={38} rx={36} ry={12} fill={fill} stroke={stroke} strokeWidth={sw} />
            <ellipse cx={100} cy={158} rx={68} ry={18} fill={fill} stroke={stroke} strokeWidth={sw} />
            {!isMargin && <line x1={100} y1={38} x2={100} y2={158} stroke={stroke} strokeWidth={1.2} strokeDasharray="4 3" />}
          </g>
        );
      case 'sphere':
        return (
          <g>
            <circle cx={100} cy={100} r={72} fill={fill} stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <>
                <ellipse cx={100} cy={100} rx={72} ry={22} fill="none" stroke={stroke} strokeWidth={1.3} strokeDasharray="5 4" />
                <line x1={100} y1={100} x2={172} y2={100} stroke="#DC2626" strokeWidth={1.5} />
                <circle cx={100} cy={100} r={3} fill={stroke} />
              </>
            )}
          </g>
        );
      case 'hemisphere':
        return (
          <g>
            <path d="M 28 70 A 72 72 0 0 0 172 70 Z" fill={fill} stroke={stroke} strokeWidth={sw} />
            <ellipse cx={100} cy={70} rx={72} ry={22} fill={fill} stroke={stroke} strokeWidth={sw} />
          </g>
        );
      case 'triangular-prism':
        return (
          <g>
            <polygon points="56,36 26,154 96,154" fill={fill} stroke={stroke} strokeWidth={sw} />
            <polygon points="56,36 144,36 174,154 96,154" fill={fill} fillOpacity={mode === 'solid' ? 0.7 : 0} stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <line x1={26} y1={154} x2={114} y2={154} stroke={stroke} strokeWidth={1.2} strokeDasharray="4 4" />
            )}
          </g>
        );
      case 'square-pyramid':
        return (
          <g>
            <polygon points="48,146 138,146 168,172 24,172" fill={fill} stroke={stroke} strokeWidth={sw} />
            <polygon points="100,24 24,172 138,146" fill={fill} fillOpacity={mode === 'solid' ? 0.7 : 0} stroke={stroke} strokeWidth={sw} />
            <line x1={100} y1={24} x2={168} y2={172} stroke={stroke} strokeWidth={sw} />
            {!isMargin && <line x1={100} y1={24} x2={96} y2={158} stroke={stroke} strokeWidth={1.2} strokeDasharray="4 3" />}
          </g>
        );
      case 'tetrahedron':
        return (
          <g>
            <polygon points="100,24 26,164 146,174 176,128" fill={fill} stroke={stroke} strokeWidth={sw} />
            <line x1={100} y1={24} x2={146} y2={174} stroke={stroke} strokeWidth={sw} />
            {!isMargin && <line x1={26} y1={164} x2={176} y2={128} stroke={stroke} strokeWidth={1.2} strokeDasharray="5 4" />}
          </g>
        );
      case 'octahedron':
        return (
          <g>
            <polygon points="100,18 32,100 100,182 168,100" fill={fill} stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <>
                <polyline points="32,100 90,118 168,100" fill="none" stroke={stroke} strokeWidth={1.5} />
                <polyline points="32,100 112,84 168,100" fill="none" stroke={stroke} strokeWidth={1.2} strokeDasharray="4 4" />
                <line x1={100} y1={18} x2={90} y2={118} stroke={stroke} strokeWidth={1.4} />
                <line x1={100} y1={182} x2={90} y2={118} stroke={stroke} strokeWidth={1.4} />
              </>
            )}
          </g>
        );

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
        return (
          <g>
            {hasHook && <circle cx={100} cy={28} r={9} fill="none" stroke={stroke} strokeWidth={2.5} />}
            <rect x={bx} y={44} width={bw} height={126} rx={6} fill={fill} stroke={stroke} strokeWidth={sw} />
          </g>
        );
      }
      case 'mech-wedge': {
        const flipped = p('flipped') === 1;
        const pts = flipped ? '164,48 24,172 176,172' : '36,48 24,172 176,172';
        return <polygon points={pts} fill={fill} stroke={stroke} strokeWidth={sw} />;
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

      // --- CHEMISTRY & BIOLOGY ---
      case 'titration-burette': {
        const bLvl = p('buretteLevel') || 62;
        const fLvl = p('flaskLevel') || 45;
        return (
          <g>
            <rect x={68} y={14} width={16} height={96} fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <rect x={70} y={110 - (bLvl / 100) * 86} width={12} height={(bLvl / 100) * 86} fill="#F472B6" fillOpacity={0.75} />
            )}
            <line x1={76} y1={110} x2={76} y2={134} stroke={stroke} strokeWidth={2} />
            <polygon points="62,138 90,138 112,188 40,188" fill={fill} fillOpacity={mode === 'solid' ? 0.35 : 0} stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <polygon points={`${58 - (fLvl/100)*8},${188 - (fLvl/100)*32} ${94 + (fLvl/100)*8},${188 - (fLvl/100)*32} 109,186 43,186`} fill="#FBCFE8" />
            )}
          </g>
        );
      }
      case 'conical-flask': {
        const lvl = p('liquidLevel') || 52;
        return (
          <g>
            <polygon points="82,22 118,22 118,62 168,176 32,176 82,62" fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <polygon points={`${56},${176 - lvl * 0.9} ${144},${176 - lvl * 0.9} 165,174 35,174`} fill={fill} />
            )}
          </g>
        );
      }
      case 'graduated-beaker': {
        const lvl = p('liquidLevel') || 52;
        return (
          <g>
            <rect x={44} y={32} width={112} height={144} rx={4} fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <>
                <rect x={46} y={176 - lvl * 1.2} width={108} height={lvl * 1.2} fill={fill} />
                {[60, 88, 116, 144].map((y) => (
                  <line key={y} x1={44} y1={y} x2={64} y2={y} stroke={stroke} strokeWidth={1.2} />
                ))}
              </>
            )}
          </g>
        );
      }
      case 'round-bottom-flask':
        return (
          <g>
            <rect x={86} y={18} width={28} height={46} fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
            <circle cx={100} cy={96} r={40} fill={fill} stroke={stroke} strokeWidth={sw} />
            {!isMargin && (
              <>
                <line x1={48} y1={142} x2={152} y2={142} stroke={stroke} strokeWidth={3} />
                <polygon points="100,152 88,180 112,180" fill="#F97316" />
              </>
            )}
          </g>
        );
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
