import React from 'react';
import { Pencil, Zap, Scale, Layers, FlaskConical } from 'lucide-react';
import type {
  ConnectorElement,
  DiagramFrameElement,
  ShapeElement,
  TextElement,
} from '../types/board';
import { getPortWorldPos } from '../utils/connectorPorts';
import { getConnectorWireGeometry } from '../utils/wireRouter';
import { computeGravityVectors } from '../utils/mechanicsPhysics';
import { formatGravity } from '../utils/gravity';
import { DiagramSvgRenderer } from './DiagramSvgRenderer';

interface Props {
  element: DiagramFrameElement;
  selected?: boolean;
  readOnly?: boolean;
  onEdit?: () => void;
}

export const DiagramFrameView: React.FC<Props> = ({
  element,
  selected = false,
  readOnly = false,
  onEdit,
}) => {
  const headerH = element.showHeader !== false ? 30 : 0;
  const cw = Math.max(120, element.canvasWidth || 600);
  const ch = Math.max(100, element.canvasHeight || 400);
  const innerW = Math.max(40, element.width);
  const innerH = Math.max(40, element.height - headerH);
  const scale = Math.min(innerW / cw, innerH / ch);
  const contentW = cw * scale;
  const contentH = ch * scale;
  const offsetX = (innerW - contentW) / 2;
  const offsetY = (innerH - contentH) / 2;

  const children = element.children || [];
  const connectors = children.filter((c): c is ConnectorElement => c.type === 'connector');
  const shapes = children.filter((c): c is ShapeElement => c.type === 'shape');
  const texts = children.filter((c): c is TextElement => c.type === 'text');
  const gravityVectors = computeGravityVectors(children, element.gravity ?? 9.81);

  const isCircuit = element.frameKind === 'circuit';
  const isChem = element.frameKind === 'chemistry';
  const kindLabel = isCircuit
    ? 'Circuit'
    : element.frameKind === 'pulley-fbd'
    ? 'Pulley / FBD'
    : isChem
    ? 'Chemistry'
    : 'Diagram';
  const accentBg = isCircuit
    ? 'bg-amber-50 border-amber-200/80 text-amber-800'
    : isChem
    ? 'bg-teal-50 border-teal-200/80 text-teal-800'
    : 'bg-blue-50 border-blue-200/80 text-blue-800';

  return (
    <div
      style={{
        backgroundColor: element.backgroundColor || '#FFFFFF',
        borderColor: element.borderColor || (isCircuit ? '#F59E0B' : isChem ? '#0D9488' : '#3B82F6'),
        borderWidth: element.borderWidth ?? 1.5,
        borderRadius: element.borderRadius ?? 12,
      }}
      className="group relative w-full h-full border overflow-hidden shadow-xs flex flex-col"
    >
      {/* Google Docs Drawing-style header strip */}
      {element.showHeader !== false && (
        <div
          className={`h-[30px] shrink-0 px-2.5 border-b border-slate-200/90 bg-slate-50/95 flex items-center justify-between gap-2`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`w-4.5 h-4.5 rounded flex items-center justify-center border shrink-0 ${accentBg}`}
            >
              {isCircuit ? (
                <Zap className="w-2.5 h-2.5" />
              ) : isChem ? (
                <FlaskConical className="w-2.5 h-2.5" />
              ) : element.frameKind === 'pulley-fbd' ? (
                <Scale className="w-2.5 h-2.5" />
              ) : (
                <Layers className="w-2.5 h-2.5" />
              )}
            </span>
            <span className="text-[11px] font-bold text-slate-800 truncate">
              {element.title || 'Drawing'}
            </span>
            <span className="text-[9.5px] font-semibold uppercase tracking-wide text-slate-400 hidden sm:inline">
              {kindLabel}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {element.showGravityBadge !== false && (
              <span
                className="px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200/70 text-[9.5px] font-mono font-bold text-indigo-700"
                title="Configured gravitational acceleration"
              >
                g = {formatGravity(element.gravity ?? 9.81)}
              </span>
            )}
            {!readOnly && onEdit && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit();
                }}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold inline-flex items-center gap-1 transition-all cursor-pointer ${
                  selected
                    ? 'bg-blue-600 text-white shadow-2xs hover:bg-blue-700'
                    : 'bg-white border border-slate-300 text-slate-700 hover:bg-blue-50 hover:border-blue-400 hover:text-blue-700'
                }`}
              >
                <Pencil className="w-2.5 h-2.5" />
                Edit
              </button>
            )}
          </div>
        </div>
      )}

      {/* Enclosed Drawing Viewport */}
      <div className="relative flex-1 overflow-hidden">
        {/* Subtle drafting grid */}
        {element.showGrid !== false && (
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <pattern
                id={`grid-${element.id}`}
                width={20}
                height={20}
                patternUnits="userSpaceOnUse"
              >
                <circle cx={1} cy={1} r={0.9} fill="#CBD5E1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#grid-${element.id})`} />
          </svg>
        )}

        {/* Scaled Inner Canvas */}
        <div
          style={{
            position: 'absolute',
            left: offsetX,
            top: offsetY,
            width: cw,
            height: ch,
            transform: `scale(${scale})`,
            transformOrigin: '0 0',
          }}
          className="pointer-events-none"
        >
          {/* Shapes */}
          {shapes.map((sh) => {
            if (sh.visible === false) return null;
            return (
              <div
                key={sh.id}
                style={{
                  position: 'absolute',
                  left: sh.x,
                  top: sh.y,
                  width: sh.width,
                  height: sh.height,
                  opacity: sh.opacity ?? 1,
                  transform: `rotate(${sh.rotation || 0}deg)`,
                }}
              >
                <DiagramSvgRenderer element={sh} />
              </div>
            );
          })}

          {/* Connectors SVG */}
          <svg
            width={cw}
            height={ch}
            className="absolute inset-0 overflow-visible"
          >
            {connectors.map((c) => {
              if (c.visible === false) return null;
              const fEl = c.fromElementId ? children.find((e) => e.id === c.fromElementId) : undefined;
              const tEl = c.toElementId ? children.find((e) => e.id === c.toElementId) : undefined;
              const p1 = fEl ? getPortWorldPos(fEl, c.fromPortId) : { x: c.fromX, y: c.fromY };
              const p2 = tEl ? getPortWorldPos(tEl, c.toPortId) : { x: c.toX, y: c.toY };

              let d = `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y}`;
              let labelX = (p1.x + p2.x) / 2;
              let labelY = (p1.y + p2.y) / 2 - 6;
              if (c.connectorKind === 'spring') {
                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const dist = Math.max(1, Math.hypot(dx, dy));
                const ux = dx / dist;
                const uy = dy / dist;
                const nx = -uy;
                const ny = ux;
                const lead = Math.min(14, dist * 0.14);
                const pts = [`M ${p1.x} ${p1.y}`, `L ${p1.x + ux * lead} ${p1.y + uy * lead}`];
                const body = Math.max(1, dist - lead * 2);
                for (let i = 1; i <= 18; i++) {
                  const s = lead + (i / 18) * body;
                  const amp = i % 2 === 1 ? 7 : -7;
                  pts.push(`L ${p1.x + ux * s + nx * amp} ${p1.y + uy * s + ny * amp}`);
                }
                pts.push(`L ${p2.x} ${p2.y}`);
                d = pts.join(' ');
              } else if (c.connectorKind === 'string' && c.allowSlack && c.naturalLength) {
                const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
                if (dist < c.naturalLength - 2) {
                  const droop = Math.min(48, (c.naturalLength - dist) * 0.55);
                  d = `M ${p1.x} ${p1.y} Q ${(p1.x + p2.x) / 2} ${(p1.y + p2.y) / 2 + droop} ${p2.x} ${p2.y}`;
                  labelY = (p1.y + p2.y) / 2 + droop * 0.5 - 6;
                }
              } else if (c.routeStyle === 'ortho' || c.orthogonal) {
                const geom = getConnectorWireGeometry(c, children);
                d = geom.path;
                labelX = geom.mid.x;
                labelY = geom.mid.y - 6;
              }

              if (c.connectorKind === 'tube') {
                if (c.routeStyle === 'ortho' || c.orthogonal) {
                  const geom = getConnectorWireGeometry(c, children);
                  d = geom.path;
                  labelX = geom.mid.x;
                  labelY = geom.mid.y - 8;
                }
                const wBase = c.strokeWidth || 2.4;
                return (
                  <g key={c.id}>
                    <path
                      d={d}
                      fill="none"
                      stroke={c.strokeColor || '#334155'}
                      strokeWidth={wBase + 3.4}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke="#E0F2FE"
                      strokeWidth={Math.max(1.6, wBase * 0.9)}
                      strokeDasharray={c.dashed ? '6 4' : undefined}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {c.label && (
                      <text
                        x={labelX}
                        y={labelY}
                        fontSize={11}
                        fontWeight={700}
                        textAnchor="middle"
                        fill="#0F172A"
                        stroke="#FFFFFF"
                        strokeWidth={3}
                        paintOrder="stroke"
                      >
                        {c.label}
                      </text>
                    )}
                  </g>
                );
              }

              return (
                <g key={c.id}>
                  <path
                    d={d}
                    fill="none"
                    stroke={c.strokeColor || '#0F172A'}
                    strokeWidth={c.strokeWidth || 2.1}
                    strokeDasharray={c.dashed ? '6 4' : undefined}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {c.label && (
                    <text
                      x={labelX}
                      y={labelY}
                      fontSize={11}
                      fontWeight={700}
                      textAnchor="middle"
                      fill="#0F172A"
                      stroke="#FFFFFF"
                      strokeWidth={3}
                      paintOrder="stroke"
                    >
                      {c.label}
                    </text>
                  )}
                </g>
              );
            })}
            {/* Live Gravity Force Vectors (mg ↓, T ↑, a) */}
            {gravityVectors.map((gv) => {
              if (gv.arrowLen <= 0) return null;
              const yEnd = gv.bottomY + gv.arrowLen;
              return (
                <g key={`gv-${gv.elId}`}>
                  {/* Downward mg weight arrow */}
                  <line x1={gv.cx} y1={gv.bottomY} x2={gv.cx} y2={yEnd} stroke="#DC2626" strokeWidth={2.4} strokeLinecap="round" />
                  <polygon
                    points={`${gv.cx},${yEnd + 6} ${gv.cx - 4.5},${yEnd - 2} ${gv.cx + 4.5},${yEnd - 2}`}
                    fill="#DC2626"
                  />
                  <text
                    x={gv.cx + 8}
                    y={yEnd - 2}
                    fontSize={10}
                    fontWeight={700}
                    fontFamily="IBM Plex Mono, monospace"
                    fill="#B91C1C"
                    stroke="#FFFFFF"
                    strokeWidth={3}
                    paintOrder="stroke"
                  >
                    {`mg=${gv.weightN.toFixed(1)}N`}
                  </text>
                  {/* Upward tension vector hint when hung from a pulley */}
                  {gv.tensionN !== undefined && (
                    <g>
                      <line
                        x1={gv.cx - 10}
                        y1={gv.topY}
                        x2={gv.cx - 10}
                        y2={Math.max(12, gv.topY - 26)}
                        stroke="#059669"
                        strokeWidth={2}
                        strokeLinecap="round"
                      />
                      <polygon
                        points={`${gv.cx - 10},${Math.max(6, gv.topY - 32)} ${gv.cx - 14},${Math.max(14, gv.topY - 24)} ${gv.cx - 6},${Math.max(14, gv.topY - 24)}`}
                        fill="#059669"
                      />
                    </g>
                  )}
                  {/* Acceleration direction indicator */}
                  {gv.accelMs2 !== undefined && Math.abs(gv.accelMs2) > 0.05 && (
                    <text
                      x={gv.cx - 10}
                      y={gv.cy + 4}
                      textAnchor="end"
                      fontSize={9.5}
                      fontWeight={700}
                      fontFamily="IBM Plex Mono, monospace"
                      fill="#4338CA"
                      stroke="#FFFFFF"
                      strokeWidth={3}
                      paintOrder="stroke"
                    >
                      {`${gv.accelMs2 > 0 ? '↓' : '↑'}a=${Math.abs(gv.accelMs2).toFixed(2)}`}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Texts */}
          {texts.map((tx) => {
            if (tx.visible === false) return null;
            return (
              <div
                key={tx.id}
                style={{
                  position: 'absolute',
                  left: tx.x,
                  top: tx.y,
                  width: tx.width,
                  height: tx.height,
                  fontSize: tx.fontSize,
                  color: tx.color,
                  backgroundColor: tx.backgroundColor,
                  textAlign: tx.align,
                  fontWeight: tx.bold ? 700 : 400,
                  fontStyle: tx.italic ? 'italic' : 'normal',
                }}
                className="p-1 whitespace-pre-wrap break-words"
              >
                {tx.content}
              </div>
            );
          })}
        </div>

        {/* Empty state prompt */}
        {children.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 gap-1 pointer-events-none">
            <span className="text-xs font-semibold">Empty Drawing Enclosure</span>
            <span className="text-[10px]">Double-click or press Edit to add nodes & wires</span>
          </div>
        )}

        {/* Double-click hint overlay when hovered and header hidden */}
        {element.showHeader === false && !readOnly && onEdit && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity px-2 py-1 rounded-md bg-slate-900/85 text-white text-[10px] font-semibold inline-flex items-center gap-1 shadow"
          >
            <Pencil className="w-2.5 h-2.5" />
            Edit Drawing
          </button>
        )}
      </div>
    </div>
  );
};
