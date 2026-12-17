import React from 'react';
import type { CurvePathElement } from '../types/board';
import { sampleCurvePathLocalPoints } from '../utils/curvePathEngine';

interface Props {
  element: CurvePathElement;
  selected?: boolean;
  onDragControlPoint?: (index: number, e: React.PointerEvent) => void;
}

export const CurvePathElementView: React.FC<Props> = ({
  element,
  selected,
  onDragControlPoint,
}) => {
  const pts = sampleCurvePathLocalPoints(element, 140);
  const pathD =
    pts.length >= 2
      ? `M ${pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L ')}${element.closed ? ' Z' : ''}`
      : '';

  const arrowAngle =
    pts.length >= 2
      ? (Math.atan2(
          pts[pts.length - 1].y - pts[pts.length - 2].y,
          pts[pts.length - 1].x - pts[pts.length - 2].x
        ) *
          180) /
        Math.PI
      : 0;
  const endPt = pts[pts.length - 1];

  return (
    <svg
      viewBox={`0 0 ${Math.max(20, element.width)} ${Math.max(20, element.height)}`}
      className="w-full h-full overflow-visible"
    >
      {pathD && (
        <path
          d={pathD}
          fill="none"
          stroke={element.strokeColor || '#1D4ED8'}
          strokeWidth={element.strokeWidth || 2.5}
          strokeDasharray={element.dashed ? '7 5' : undefined}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {element.showArrowheads && endPt && (
        <polygon
          points="0,-5 11,0 0,5"
          fill={element.strokeColor || '#1D4ED8'}
          transform={`translate(${endPt.x},${endPt.y}) rotate(${arrowAngle})`}
        />
      )}
      {element.showDirectionMarkers &&
        pts.length > 10 &&
        [0.25, 0.5, 0.75].map((frac) => {
          const i = Math.min(pts.length - 2, Math.floor(frac * pts.length));
          const a = pts[i];
          const b = pts[i + 1];
          const deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
          return (
            <polyline
              key={frac}
              points="-4,-3.5 3,0 -4,3.5"
              fill="none"
              stroke={element.strokeColor || '#1D4ED8'}
              strokeWidth={1.6}
              transform={`translate(${a.x},${a.y}) rotate(${deg})`}
            />
          );
        })}
      {selected &&
        element.showControlPoints &&
        element.pathMode === 'points' &&
        element.points.map((cp, idx) => (
          <circle
            key={idx}
            cx={cp.x * element.width}
            cy={cp.y * element.height}
            r={5.5}
            fill="#FFFFFF"
            stroke="#1D4ED8"
            strokeWidth={2}
            className="cursor-hc-move"
            onPointerDown={(e) => {
              e.stopPropagation();
              onDragControlPoint?.(idx, e);
            }}
          />
        ))}
    </svg>
  );
};
