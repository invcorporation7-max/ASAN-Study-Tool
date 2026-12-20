import React from 'react';
import type { ShapeElement } from '../types/board';
import { getSetupParam } from '../data/setupParams';

export const CIRCUIT_SYMBOL_IDS = new Set<string>([
  'elec-resistor',
  'elec-capacitor',
  'elec-coil',
  'elec-transformer',
  'elec-battery',
  'elec-cell',
  'elec-dc-source',
  'elec-ac-source',
  'elec-ground',
  'elec-diode-sym',
  'elec-led',
  'elec-zener',
  'elec-npn',
  'elec-nmos',
  'elec-pmos',
  'elec-opamp',
  'elec-switch',
  'elec-plug-key',
  'elec-pushbutton',
  'elec-relay',
  'elec-fuse',
  'elec-gate-and',
  'elec-gate-or',
  'elec-gate-not',
  'elec-gate-nand',
  'elec-gate-xor',
  'elec-antenna',
  'elec-voltmeter',
  'elec-ammeter',
  'elec-galvanometer',
  'elec-bulb',
  'elec-rheostat',
  'elec-node',
]);

export function isCircuitSymbolShape(shapeId: string): boolean {
  return CIRCUIT_SYMBOL_IDS.has(shapeId);
}

interface Props {
  element: ShapeElement;
}

/**
 * IEEE / ANSI standard schematic circuit symbol renderer.
 * Draws in a 1:1 coordinate space matching (element.width x element.height) so:
 *  - Every circle stays mathematically round (never distorted into an oval).
 *  - Every terminal lead hits the exact box edge (x=0 / x=W / y=0 / y=H) with 0.0px gap.
 *  - Stroke widths match connected schematic wires seamlessly.
 */
export const CircuitSymbolSvg: React.FC<Props> = ({ element }) => {
  const sid = element.shapeId;
  const W = Math.max(32, element.width || 110);
  const H = Math.max(24, element.height || 64);
  const cx = W / 2;
  const cy = H / 2;
  const stroke = element.strokeColor || '#0F172A';
  const mode = element.styleMode || 'solid';
  const fill = mode === 'solid' ? element.fillColor || '#FFFFFF' : 'none';
  const sw = Math.max(1.8, Math.min(3.5, element.strokeWidth || 2.1));
  const p = (k: string) => getSetupParam(sid, element.params, k);

  const renderBody = (): React.ReactNode => {
    switch (sid) {
      case 'elec-resistor': {
        const peaks = Math.max(3, Math.min(9, Math.round(p('zigzags') || 6)));
        const span = Math.min(W * 0.56, 84);
        const x0 = cx - span / 2;
        const x1 = cx + span / 2;
        const amp = Math.min(H * 0.24, 15);
        const step = span / peaks;
        const pts: string[] = [`M 0 ${cy}`, `L ${x0.toFixed(1)} ${cy}`];
        for (let i = 0; i < peaks; i++) {
          const px = x0 + (i + 0.5) * step;
          const py = cy + (i % 2 === 0 ? -amp : amp);
          pts.push(`L ${px.toFixed(1)} ${py.toFixed(1)}`);
        }
        pts.push(`L ${x1.toFixed(1)} ${cy}`, `L ${W} ${cy}`);
        return (
          <path
            d={pts.join(' ')}
            fill="none"
            stroke={stroke}
            strokeWidth={sw}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      }

      case 'elec-capacitor': {
        const polarized = p('polarized') === 1;
        const plateGap = Math.max(7, Math.min(18, (p('plateGap') || 24) * 0.42));
        const plateH = Math.min(H * 0.34, 24);
        const xL = cx - plateGap / 2;
        const xR = cx + plateGap / 2;
        const curveBulge = Math.min(9, plateH * 0.38);
        return (
          <g fill="none" stroke={stroke} strokeLinecap="round" strokeLinejoin="round">
            <line x1={0} y1={cy} x2={xL} y2={cy} strokeWidth={sw} />
            <line x1={xR} y1={cy} x2={W} y2={cy} strokeWidth={sw} />
            <line x1={xL} y1={cy - plateH} x2={xL} y2={cy + plateH} strokeWidth={sw + 0.6} />
            {polarized ? (
              <>
                <path
                  d={`M ${(xR + curveBulge * 0.55).toFixed(1)} ${(cy - plateH).toFixed(1)} Q ${(xR - curveBulge * 0.65).toFixed(1)} ${cy.toFixed(1)} ${(xR + curveBulge * 0.55).toFixed(1)} ${(cy + plateH).toFixed(1)}`}
                  strokeWidth={sw + 0.4}
                />
                {/* Crisp + polarity mark on left plate */}
                <line x1={xL - 12} y1={cy - plateH + 6} x2={xL - 4} y2={cy - plateH + 6} strokeWidth={1.6} />
                <line x1={xL - 8} y1={cy - plateH + 2} x2={xL - 8} y2={cy - plateH + 10} strokeWidth={1.6} />
              </>
            ) : (
              <line x1={xR} y1={cy - plateH} x2={xR} y2={cy + plateH} strokeWidth={sw + 0.6} />
            )}
          </g>
        );
      }

      case 'elec-coil': {
        const turns = Math.max(3, Math.min(7, Math.round(p('turns') || 4)));
        const hasCore = p('hasCore') === 1;
        const span = Math.min(W * 0.62, 92);
        const x0 = cx - span / 2;
        const x1 = cx + span / 2;
        const r = span / (turns * 2);
        const humpH = Math.min(H * 0.28, r * 1.5);
        let d = `M 0 ${cy} L ${x0.toFixed(1)} ${cy}`;
        for (let i = 0; i < turns; i++) {
          const sx = x0 + i * 2 * r;
          const ex = sx + 2 * r;
          d += ` A ${r.toFixed(1)} ${humpH.toFixed(1)} 0 0 1 ${ex.toFixed(1)} ${cy}`;
        }
        d += ` L ${W} ${cy}`;
        return (
          <g fill="none" stroke={stroke} strokeLinecap="round" strokeLinejoin="round">
            <path d={d} strokeWidth={sw} />
            {hasCore && (
              <>
                <line x1={x0} y1={cy - humpH - 5} x2={x1} y2={cy - humpH - 5} strokeWidth={1.8} />
                <line x1={x0} y1={cy - humpH - 9} x2={x1} y2={cy - humpH - 9} strokeWidth={1.8} />
              </>
            )}
          </g>
        );
      }

      case 'elec-transformer': {
        const coreX1 = cx - 4;
        const coreX2 = cx + 4;
        const coilH = Math.min(H * 0.66, 62);
        const y0 = cy - coilH / 2;
        const y1 = cy + coilH / 2;
        const turns = 4;
        const step = coilH / turns;
        const bulge = Math.min(12, step * 0.72);
        const leftX = coreX1 - 12;
        const rightX = coreX2 + 12;

        let dL = `M 0 ${y0.toFixed(1)} L ${leftX.toFixed(1)} ${y0.toFixed(1)}`;
        let dR = `M ${W} ${y0.toFixed(1)} L ${rightX.toFixed(1)} ${y0.toFixed(1)}`;
        for (let i = 0; i < turns; i++) {
          const sy = y0 + i * step;
          const ey = sy + step;
          dL += ` C ${(leftX + bulge).toFixed(1)} ${(sy + 1).toFixed(1)}, ${(leftX + bulge).toFixed(1)} ${(ey - 1).toFixed(1)}, ${leftX.toFixed(1)} ${ey.toFixed(1)}`;
          dR += ` C ${(rightX - bulge).toFixed(1)} ${(sy + 1).toFixed(1)}, ${(rightX - bulge).toFixed(1)} ${(ey - 1).toFixed(1)}, ${rightX.toFixed(1)} ${ey.toFixed(1)}`;
        }
        dL += ` L 0 ${y1.toFixed(1)}`;
        dR += ` L ${W} ${y1.toFixed(1)}`;

        return (
          <g fill="none" stroke={stroke} strokeLinecap="round" strokeLinejoin="round">
            <path d={dL} strokeWidth={sw} />
            <path d={dR} strokeWidth={sw} />
            <line x1={coreX1} y1={y0 + 1} x2={coreX1} y2={y1 - 1} strokeWidth={sw} />
            <line x1={coreX2} y1={y0 + 1} x2={coreX2} y2={y1 - 1} strokeWidth={sw} />
            <circle cx={leftX - 6} cy={y0 + 7} r={2.2} fill={stroke} stroke="none" />
            <circle cx={rightX + 6} cy={y0 + 7} r={2.2} fill={stroke} stroke="none" />
          </g>
        );
      }

      case 'elec-battery':
      case 'elec-cell': {
        // IEEE standard: long thin plate (+) on left, short thick plate (-) on right, flush leads!
        const cells = sid === 'elec-cell' ? 1 : Math.max(2, Math.min(4, Math.round(p('cells') || 2)));
        const pairGap = 8;
        const interCellGap = 9;
        const totalSpan = cells * pairGap + (cells - 1) * interCellGap;
        const xStart = cx - totalSpan / 2;
        const xEnd = cx + totalSpan / 2;
        const longH = Math.min(H * 0.34, 24);
        const shortH = longH * 0.56;
        return (
          <g fill="none" stroke={stroke} strokeLinecap="round">
            {/* Exact flush leads touching first (+) and last (-) plates with 0 gap */}
            <line x1={0} y1={cy} x2={xStart} y2={cy} strokeWidth={sw} />
            <line x1={xEnd} y1={cy} x2={W} y2={cy} strokeWidth={sw} />
            {Array.from({ length: cells }).map((_, i) => {
              const xp = xStart + i * (pairGap + interCellGap);
              const xn = xp + pairGap;
              return (
                <g key={i}>
                  {/* Long thin plate (+) */}
                  <line x1={xp} y1={cy - longH} x2={xp} y2={cy + longH} strokeWidth={Math.max(1.8, sw * 0.9)} />
                  {/* Short thick plate (−) */}
                  <line x1={xn} y1={cy - shortH} x2={xn} y2={cy + shortH} strokeWidth={Math.max(3.4, sw * 1.75)} />
                </g>
              );
            })}
            {/* Built-in crisp + / - indicators right above outer leads */}
            <text
              x={Math.max(8, xStart - 10)}
              y={cy - longH + 7}
              fontSize={12}
              fontWeight={700}
              textAnchor="middle"
              fill={stroke}
              stroke="none"
              fontFamily="IBM Plex Mono, monospace"
            >
              +
            </text>
            <text
              x={Math.min(W - 8, xEnd + 10)}
              y={cy - longH + 7}
              fontSize={12}
              fontWeight={700}
              textAnchor="middle"
              fill={stroke}
              stroke="none"
              fontFamily="IBM Plex Mono, monospace"
            >
              −
            </text>
          </g>
        );
      }

      case 'elec-dc-source': {
        const r = Math.min(W * 0.27, H * 0.36, 28);
        return (
          <g stroke={stroke} strokeLinecap="round" strokeLinejoin="round">
            <line x1={0} y1={cy} x2={cx - r} y2={cy} strokeWidth={sw} />
            <line x1={cx + r} y1={cy} x2={W} y2={cy} strokeWidth={sw} />
            <circle cx={cx} cy={cy} r={r} fill="#FFFFFF" strokeWidth={sw} />
            {/* Crisp + and − inside circle */}
            <line x1={cx - r * 0.32} y1={cy - r * 0.34} x2={cx + r * 0.32} y2={cy - r * 0.34} strokeWidth={2} />
            <line x1={cx} y1={cy - r * 0.66} x2={cx} y2={cy - r * 0.02} strokeWidth={2} />
            <line x1={cx - r * 0.32} y1={cy + r * 0.42} x2={cx + r * 0.32} y2={cy + r * 0.42} strokeWidth={2} />
          </g>
        );
      }

      case 'elec-ac-source': {
        const r = Math.min(W * 0.27, H * 0.36, 28);
        const phase = ((p('phaseDeg') || 0) * Math.PI) / 180;
        const amp = r * 0.42;
        const span = r * 1.16;
        const wavePts = Array.from({ length: 30 }, (_, i) => {
          const u = i / 29;
          const x = cx - span / 2 + u * span;
          const y = cy - Math.sin(u * Math.PI * 2 + phase) * amp;
          return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
        }).join(' ');
        return (
          <g stroke={stroke} strokeLinecap="round" strokeLinejoin="round">
            <line x1={0} y1={cy} x2={cx - r} y2={cy} strokeWidth={sw} />
            <line x1={cx + r} y1={cy} x2={W} y2={cy} strokeWidth={sw} />
            <circle cx={cx} cy={cy} r={r} fill={mode === 'solid' && element.fillColor !== '#FEF3C7' ? fill : '#FFFFFF'} strokeWidth={sw} />
            <path d={wavePts} fill="none" stroke={stroke} strokeWidth={sw} />
          </g>
        );
      }

      case 'elec-ground': {
        const bars = Math.max(2, Math.min(4, Math.round(p('bars') || 3)));
        const stemEnd = H * 0.42;
        const gapY = Math.min(10, (H - stemEnd - 6) / Math.max(1, bars));
        const maxHalf = Math.min(W * 0.4, 24);
        return (
          <g fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round">
            <line x1={cx} y1={0} x2={cx} y2={stemEnd} />
            {Array.from({ length: bars }).map((_, i) => {
              const half = Math.max(4, maxHalf * (1 - i * 0.3));
              const y = stemEnd + i * gapY;
              return <line key={i} x1={cx - half} y1={y} x2={cx + half} y2={y} />;
            })}
          </g>
        );
      }

      case 'elec-diode-sym':
      case 'elec-led':
      case 'elec-zener': {
        const rev = p('reversed') === 1;
        const triH = Math.min(H * 0.3, 18);
        const triW = Math.min(W * 0.24, 26);
        const xL = cx - triW / 2;
        const xR = cx + triW / 2;
        const wing = 5;
        return (
          <g transform={rev ? `rotate(180 ${cx} ${cy})` : undefined}>
            <line x1={0} y1={cy} x2={xL} y2={cy} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <line x1={xR} y1={cy} x2={W} y2={cy} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
            <polygon
              points={`${xL},${cy - triH} ${xL},${cy + triH} ${xR},${cy}`}
              fill="#FFFFFF"
              stroke={stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            {sid === 'elec-zener' ? (
              <path
                d={`M ${(xR - wing).toFixed(1)} ${(cy - triH - 1).toFixed(1)} L ${xR} ${(cy - triH + 3).toFixed(1)} L ${xR} ${(cy + triH - 3).toFixed(1)} L ${(xR + wing).toFixed(1)} ${(cy + triH + 1).toFixed(1)}`}
                fill="none"
                stroke={stroke}
                strokeWidth={sw + 0.4}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <line x1={xR} y1={cy - triH} x2={xR} y2={cy + triH} stroke={stroke} strokeWidth={sw + 0.6} strokeLinecap="round" />
            )}
            {sid === 'elec-led' && (
              <g stroke={stroke} strokeWidth={1.6} strokeLinecap="round" fill="none">
                {/* Two outward light emission arrows */}
                <line x1={xR - 8} y1={cy - triH - 1} x2={xR + 2} y2={cy - triH - 11} />
                <polygon points={`${xR + 3},${cy - triH - 12} ${xR - 3},${cy - triH - 11} ${xR + 2},${cy - triH - 6}`} fill={stroke} stroke="none" />
                <line x1={xR - 1} y1={cy - triH + 5} x2={xR + 9} y2={cy - triH - 5} />
                <polygon points={`${xR + 10},${cy - triH - 6} ${xR + 4},${cy - triH - 5} ${xR + 9},${cy - triH}`} fill={stroke} stroke="none" />
              </g>
            )}
          </g>
        );
      }

      case 'elec-npn': {
        const r = Math.min(W, H) * 0.34;
        const bx = cx - r * 0.32;
        const bTop = cy - r * 0.56;
        const bBot = cy + r * 0.56;
        const colX = cx + r * 0.36;
        const colY = cy - r * 0.68;
        const emX = cx + r * 0.36;
        const emY = cy + r * 0.68;
        const ex = bx + (emX - bx) * 0.85;
        const ey = cy + r * 0.18 + (emY - (cy + r * 0.18)) * 0.85;
        return (
          <g fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <circle cx={cx} cy={cy} r={r} fill="#FFFFFF" />
            {/* Base lead & vertical bar */}
            <line x1={0} y1={cy} x2={bx} y2={cy} />
            <line x1={bx} y1={bTop} x2={bx} y2={bBot} strokeWidth={sw + 0.8} />
            {/* Collector lead */}
            <polyline points={`${bx},${cy - r * 0.22} ${colX},${colY} ${colX},0`} />
            {/* Emitter lead with outward NPN arrow */}
            <polyline points={`${bx},${cy + r * 0.22} ${emX},${emY} ${emX},${H}`} />
            <polygon
              points={`${emX},${emY} ${ex - 7},${ey + 2} ${ex - 1},${ey - 6}`}
              fill={stroke}
              stroke="none"
            />
          </g>
        );
      }

      case 'elec-nmos':
      case 'elec-pmos': {
        const isP = sid === 'elec-pmos';
        const r = Math.min(W, H) * 0.34;
        const gx = cx - r * 0.42;
        const chx = cx - r * 0.16;
        const dx = cx + r * 0.38;
        const dyTop = cy - r * 0.52;
        const dyBot = cy + r * 0.52;
        return (
          <g fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <circle cx={cx} cy={cy} r={r} fill="#FFFFFF" />
            {/* Gate */}
            <polyline points={`0,${cy + r * 0.42} ${gx},${cy + r * 0.42} ${gx},${dyTop}`} />
            {/* Broken channel segments */}
            <line x1={chx} y1={dyTop - 4} x2={chx} y2={dyTop + 6} strokeWidth={sw + 0.6} />
            <line x1={chx} y1={cy - 5} x2={chx} y2={cy + 5} strokeWidth={sw + 0.6} />
            <line x1={chx} y1={dyBot - 6} x2={chx} y2={dyBot + 4} strokeWidth={sw + 0.6} />
            {/* Drain */}
            <polyline points={`${chx},${dyTop} ${dx},${dyTop} ${dx},0`} />
            {/* Source */}
            <polyline points={`${chx},${dyBot} ${dx},${dyBot} ${dx},${H}`} />
            {/* Substrate arrow */}
            <line x1={chx} y1={cy} x2={dx} y2={cy} />
            <line x1={dx} y1={cy} x2={dx} y2={dyBot} />
            {isP ? (
              <polygon points={`${dx - 2},${cy} ${dx - 10},${cy - 4.5} ${dx - 10},${cy + 4.5}`} fill={stroke} stroke="none" />
            ) : (
              <polygon points={`${chx + 1},${cy} ${chx + 9},${cy - 4.5} ${chx + 9},${cy + 4.5}`} fill={stroke} stroke="none" />
            )}
          </g>
        );
      }

      case 'elec-opamp': {
        const triL = W * 0.22;
        const triR = W * 0.78;
        const triT = H * 0.16;
        const triB = H * 0.84;
        const in1Y = H * 0.34;
        const in2Y = H * 0.66;
        const railX = triL + (triR - triL) * 0.42;
        const railTopY = triT + ((triR - triL) > 0 ? ((railX - triL) / (triR - triL)) * (cy - triT) : 0);
        const railBotY = H - railTopY;
        return (
          <g fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <line x1={0} y1={in1Y} x2={triL} y2={in1Y} />
            <line x1={0} y1={in2Y} x2={triL} y2={in2Y} />
            <line x1={triR} y1={cy} x2={W} y2={cy} />
            <line x1={railX} y1={0} x2={railX} y2={railTopY} />
            <line x1={railX} y1={railBotY} x2={railX} y2={H} />
            <polygon points={`${triL},${triT} ${triL},${triB} ${triR},${cy}`} fill="#FFFFFF" />
            <text x={triL + 10} y={in1Y + 4} fontSize={13} fontWeight={700} fill={stroke} stroke="none" textAnchor="middle">+</text>
            <text x={triL + 10} y={in2Y + 4} fontSize={13} fontWeight={700} fill={stroke} stroke="none" textAnchor="middle">−</text>
            <text x={railX + 12} y={12} fontSize={9.5} fontWeight={700} fill={stroke} stroke="none" fontFamily="IBM Plex Mono, monospace">V+</text>
            <text x={railX + 12} y={H - 4} fontSize={9.5} fontWeight={700} fill={stroke} stroke="none" fontFamily="IBM Plex Mono, monospace">V−</text>
          </g>
        );
      }

      case 'elec-switch':
      case 'elec-plug-key': {
        const closed = p('closed') === 1;
        const termSpan = Math.min(W * 0.44, 54);
        const xL = cx - termSpan / 2;
        const xR = cx + termSpan / 2;
        const lift = Math.min(H * 0.3, 18);
        return (
          <g fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <line x1={0} y1={cy} x2={xL - 4.5} y2={cy} />
            <line x1={xR + 4.5} y1={cy} x2={W} y2={cy} />
            <line
              x1={xL + 3}
              y1={closed ? cy : cy - 1}
              x2={xR - 2}
              y2={closed ? cy : cy - lift}
              strokeWidth={sw + 0.3}
            />
            <circle cx={xL} cy={cy} r={4.5} fill="#FFFFFF" />
            <circle cx={xR} cy={cy} r={4.5} fill="#FFFFFF" />
          </g>
        );
      }

      case 'elec-pushbutton': {
        const termSpan = Math.min(W * 0.44, 52);
        const xL = cx - termSpan / 2;
        const xR = cx + termSpan / 2;
        const lift = Math.min(H * 0.24, 14);
        return (
          <g fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <line x1={0} y1={cy + 4} x2={xL - 4.5} y2={cy + 4} />
            <line x1={xR + 4.5} y1={cy + 4} x2={W} y2={cy + 4} />
            <circle cx={xL} cy={cy + 4} r={4.5} fill="#FFFFFF" />
            <circle cx={xR} cy={cy + 4} r={4.5} fill="#FFFFFF" />
            <line x1={xL - 6} y1={cy - lift + 2} x2={xR + 6} y2={cy - lift + 2} />
            <polyline points={`${cx - 10},${cy - lift + 2} ${cx - 10},${cy - lift - 7} ${cx + 10},${cy - lift - 7} ${cx + 10},${cy - lift + 2}`} />
          </g>
        );
      }

      case 'elec-relay': {
        const lx = W * 0.28;
        const rx = W * 0.72;
        const y0 = H * 0.24;
        const y1 = H * 0.76;
        const step = (y1 - y0) / 3;
        let coil = `M 0 ${y0} L ${lx} ${y0}`;
        for (let i = 0; i < 3; i++) {
          const sy = y0 + i * step;
          coil += ` C ${lx + 12} ${sy + 1}, ${lx + 12} ${sy + step - 1}, ${lx} ${sy + step}`;
        }
        coil += ` L 0 ${y1}`;
        return (
          <g fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <path d={coil} />
            <line x1={lx + 10} y1={cy} x2={rx - 4} y2={cy} strokeDasharray="4 3" strokeWidth={1.6} />
            <line x1={rx} y1={0} x2={rx} y2={y0 + 2} />
            <line x1={rx} y1={y1 - 2} x2={rx} y2={H} />
            <line x1={rx - 10} y1={y0 + 8} x2={rx} y2={y1 - 6} />
            <circle cx={rx} cy={y0 + 2} r={3.6} fill="#FFFFFF" />
            <circle cx={rx} cy={y1 - 2} r={3.6} fill="#FFFFFF" />
          </g>
        );
      }

      case 'elec-fuse': {
        const boxW = Math.min(W * 0.52, 62);
        const boxH = Math.min(H * 0.44, 28);
        const bx = cx - boxW / 2;
        const by = cy - boxH / 2;
        return (
          <g fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <line x1={0} y1={cy} x2={bx} y2={cy} />
            <line x1={bx + boxW} y1={cy} x2={W} y2={cy} />
            <rect x={bx} y={by} width={boxW} height={boxH} fill="#FFFFFF" />
            <path
              d={`M ${bx} ${cy} C ${bx + boxW * 0.25} ${by - 3}, ${cx - 4} ${cy - boxH * 0.48}, ${cx} ${cy} S ${bx + boxW * 0.78} ${by + boxH + 3}, ${bx + boxW} ${cy}`}
            />
          </g>
        );
      }

      case 'elec-bulb': {
        const lit = p('lit') === 1;
        const r = Math.min(W * 0.28, H * 0.36, 28);
        const k = r * Math.SQRT1_2;
        return (
          <g stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <line x1={0} y1={cy} x2={cx - r} y2={cy} />
            <line x1={cx + r} y1={cy} x2={W} y2={cy} />
            <circle cx={cx} cy={cy} r={r} fill={lit ? '#FEF08A' : '#FFFFFF'} />
            <line x1={cx - k} y1={cy - k} x2={cx + k} y2={cy + k} />
            <line x1={cx + k} y1={cy - k} x2={cx - k} y2={cy + k} />
          </g>
        );
      }

      case 'elec-voltmeter':
      case 'elec-ammeter':
      case 'elec-galvanometer': {
        const r = Math.min(W * 0.28, H * 0.37, 29);
        const letter = sid === 'elec-voltmeter' ? 'V' : sid === 'elec-ammeter' ? 'A' : 'G';
        const showDefl = sid === 'elec-galvanometer' && p('deflection') !== 0;
        const defl = p('deflection') || 0;
        return (
          <g stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <line x1={0} y1={cy} x2={cx - r} y2={cy} />
            <line x1={cx + r} y1={cy} x2={W} y2={cy} />
            <circle cx={cx} cy={cy} r={r} fill="#FFFFFF" />
            {showDefl ? (
              <line
                x1={cx}
                y1={cy + r * 0.38}
                x2={cx + r * 0.62 * Math.sin((defl * Math.PI) / 180)}
                y2={cy + r * 0.38 - r * 0.85 * Math.cos((defl * Math.PI) / 180)}
                stroke="#DC2626"
                strokeWidth={2}
              />
            ) : (
              <text
                x={cx}
                y={cy + 1}
                fontSize={Math.max(14, r * 0.92)}
                fontWeight={700}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={stroke}
                stroke="none"
                fontFamily="IBM Plex Sans, sans-serif"
              >
                {letter}
              </text>
            )}
          </g>
        );
      }

      case 'elec-rheostat': {
        const boxW = Math.min(W * 0.56, 86);
        const boxH = Math.min(H * 0.28, 22);
        const bx = cx - boxW / 2;
        const wPct = Math.max(0.1, Math.min(0.9, (p('wiperPos') || 50) / 100));
        const wx = bx + wPct * boxW;
        return (
          <g fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <line x1={0} y1={cy + 6} x2={bx} y2={cy + 6} />
            <line x1={bx + boxW} y1={cy + 6} x2={W} y2={cy + 6} />
            <rect x={bx} y={cy + 6 - boxH / 2} width={boxW} height={boxH} fill="#FFFFFF" />
            <line x1={wx} y1={0} x2={wx} y2={cy + 6 - boxH / 2} stroke="#DC2626" strokeWidth={sw} />
            <polygon
              points={`${wx},${cy + 6 - boxH / 2} ${wx - 5.5},${cy + 6 - boxH / 2 - 9} ${wx + 5.5},${cy + 6 - boxH / 2 - 9}`}
              fill="#DC2626"
              stroke="none"
            />
          </g>
        );
      }

      case 'elec-gate-and':
      case 'elec-gate-nand': {
        const isNand = sid === 'elec-gate-nand';
        const gL = W * 0.24;
        const gW = W * 0.44;
        const gT = H * 0.16;
        const gB = H * 0.84;
        const r = (gB - gT) / 2;
        const bodyRight = gL + gW * 0.55;
        const outStart = bodyRight + r + (isNand ? 10 : 0);
        return (
          <g fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <line x1={0} y1={H * 0.32} x2={gL} y2={H * 0.32} />
            <line x1={0} y1={H * 0.68} x2={gL} y2={H * 0.68} />
            <line x1={outStart} y1={cy} x2={W} y2={cy} />
            <path
              d={`M ${gL} ${gT} L ${bodyRight} ${gT} A ${r} ${r} 0 0 1 ${bodyRight} ${gB} L ${gL} ${gB} Z`}
              fill="#FFFFFF"
            />
            {isNand && <circle cx={bodyRight + r + 5} cy={cy} r={4.5} fill="#FFFFFF" />}
          </g>
        );
      }

      case 'elec-gate-or':
      case 'elec-gate-xor': {
        const isXor = sid === 'elec-gate-xor';
        const gL = W * (isXor ? 0.28 : 0.22);
        const gR = W * 0.76;
        const gT = H * 0.16;
        const gB = H * 0.84;
        return (
          <g fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <line x1={0} y1={H * 0.32} x2={gL + (isXor ? 0 : 4)} y2={H * 0.32} />
            <line x1={0} y1={H * 0.68} x2={gL + (isXor ? 0 : 4)} y2={H * 0.68} />
            <line x1={gR} y1={cy} x2={W} y2={cy} />
            {isXor && (
              <path d={`M ${gL - 9} ${gT} Q ${gL + 1} ${cy} ${gL - 9} ${gB}`} />
            )}
            <path
              d={`M ${gL} ${gT} Q ${gL + 11} ${cy} ${gL} ${gB} Q ${(gL + gR) * 0.56} ${gB} ${gR} ${cy} Q ${(gL + gR) * 0.56} ${gT} ${gL} ${gT} Z`}
              fill="#FFFFFF"
            />
          </g>
        );
      }

      case 'elec-gate-not': {
        const gL = W * 0.22;
        const gR = W * 0.68;
        const gT = H * 0.18;
        const gB = H * 0.82;
        return (
          <g fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <line x1={0} y1={cy} x2={gL} y2={cy} />
            <line x1={gR + 10} y1={cy} x2={W} y2={cy} />
            <polygon points={`${gL},${gT} ${gL},${gB} ${gR},${cy}`} fill="#FFFFFF" />
            <circle cx={gR + 5} cy={cy} r={4.5} fill="#FFFFFF" />
          </g>
        );
      }

      case 'elec-antenna': {
        const vY = H * 0.42;
        const armX = Math.min(W * 0.34, 22);
        return (
          <g fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
            <line x1={cx} y1={H * 0.08} x2={cx} y2={H} />
            <line x1={cx - armX} y1={H * 0.1} x2={cx} y2={vY} />
            <line x1={cx + armX} y1={H * 0.1} x2={cx} y2={vY} />
          </g>
        );
      }

      case 'elec-node': {
        const ring = p('dotStyle') === 1;
        return (
          <g strokeLinecap="round">
            {/* Crosshair lines flush to edges so connected wires join seamlessly */}
            <line x1={0} y1={cy} x2={W} y2={cy} stroke={stroke} strokeWidth={sw} />
            <line x1={cx} y1={0} x2={cx} y2={H} stroke={stroke} strokeWidth={sw} />
            <circle
              cx={cx}
              cy={cy}
              r={ring ? 5.5 : 4.5}
              fill={ring ? '#FFFFFF' : stroke}
              stroke={ring ? '#D97706' : stroke}
              strokeWidth={ring ? 2.2 : 1}
            />
          </g>
        );
      }

      default:
        return null;
    }
  };

  // Single crisp SVG label for component symbol name (e.g. R, C, L, E) — NO duplicate floating pills!
  const visibleDims = element.showDimensions ? element.dimensions.filter((d) => d.visible) : [];
  const dimText = visibleDims.map((d) => `${d.symbol}=${d.value}${d.unit}`).join(' · ');
  const skipLabelIds = new Set(['elec-voltmeter', 'elec-ammeter', 'elec-galvanometer', 'elec-node', 'elec-ground']);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className="w-full h-full overflow-visible"
    >
      {renderBody()}
      {element.showLabels &&
        !skipLabelIds.has(sid) &&
        element.labels
          .filter((l) => !(sid === 'elec-battery' || sid === 'elec-cell') || (l.text !== '+' && l.text !== '−' && l.text !== '-'))
          .map((lbl) => (
            <text
              key={lbl.id}
              x={lbl.rx * W}
              y={lbl.ry * H}
              textAnchor={lbl.anchor || 'middle'}
              dominantBaseline="middle"
              fontSize={11}
              fontWeight={700}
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
          x={cx}
          y={H + 11}
          textAnchor="middle"
          fontSize={10}
          fontWeight={600}
          fontFamily="IBM Plex Mono, monospace"
          fill="#1D4ED8"
          stroke="#FFFFFF"
          strokeWidth={2.5}
          paintOrder="stroke"
        >
          {dimText}
        </text>
      )}
    </svg>
  );
};
