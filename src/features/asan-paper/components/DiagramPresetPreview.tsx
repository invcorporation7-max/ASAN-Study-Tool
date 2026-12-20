import React, { useMemo } from 'react';
import type { BoardElement, ConnectorElement, ShapeElement } from '../types/board';
import type { DiagramPreset } from '../data/diagramLibrary';
import { getDefaultParamsForShape } from '../data/setupParams';
import { getPortWorldPos } from '../utils/connectorPorts';
import { getConnectorWireGeometry } from '../utils/wireRouter';
import {
  buildAtwoodPulleyRig,
  buildChemDistillationRig,
  buildChemGasCollectionRig,
  buildChemHeatingRefluxRig,
  buildChemTitrationRig,
  buildCompoundPulleyRig,
  buildCustomCircuitRig,
  buildInclinedPlanePulleyRig,
  buildPendulumPhasorRig,
} from '../utils/customRigPresets';
import { DiagramSvgRenderer } from './DiagramSvgRenderer';

export type StarterRigKey =
  | 'atwood'
  | 'compound'
  | 'inclined-plane'
  | 'circuit'
  | 'pendulum-phasor'
  | 'chem-titration'
  | 'chem-distillation'
  | 'chem-gas'
  | 'chem-heating';

function buildPreviewElement(preset: DiagramPreset): ShapeElement {
  return {
    id: `preview-${preset.id}`,
    type: 'shape',
    shapeId: preset.id,
    category: preset.category,
    title: preset.title,
    x: 0,
    y: 0,
    width: preset.defaultWidth,
    height: preset.defaultHeight,
    rotation: 0,
    opacity: 1,
    locked: false,
    aboveInk: true,
    styleMode: 'solid',
    strokeColor: preset.defaultStroke || '#0F172A',
    fillColor: preset.defaultFill || '#DBEAFE',
    strokeWidth: 2.2,
    lineStyle: 'solid',
    showLabels: false,
    showDimensions: false,
    labels: preset.labels.map((l) => ({ ...l })),
    dimensions: preset.dimensions.map((d) => ({ ...d })),
    params: getDefaultParamsForShape(preset.id),
  };
}

interface PresetPreviewProps {
  preset: DiagramPreset;
  boxWidth?: number;
  boxHeight?: number;
}

/**
 * Renders the exact vector component that will be inserted onto the canvas,
 * cleanly scaled and centered inside a crisp thumbnail preview box.
 */
export const DiagramPresetPreview: React.FC<PresetPreviewProps> = ({
  preset,
  boxWidth = 96,
  boxHeight = 62,
}) => {
  const previewEl = useMemo(() => buildPreviewElement(preset), [preset]);
  const pad = 8;
  const availW = Math.max(24, boxWidth - pad * 2);
  const availH = Math.max(20, boxHeight - pad * 2);
  const scale = Math.min(availW / Math.max(1, previewEl.width), availH / Math.max(1, previewEl.height));

  return (
    <div
      style={{ width: '100%', height: boxHeight }}
      className="relative rounded-md bg-slate-50/90 border border-slate-100 flex items-center justify-center overflow-hidden pointer-events-none select-none"
    >
      <div
        style={{
          width: previewEl.width,
          height: previewEl.height,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
          flexShrink: 0,
        }}
      >
        <DiagramSvgRenderer element={previewEl} />
      </div>
    </div>
  );
};

interface RigPreviewProps {
  rig: StarterRigKey;
  boxWidth?: number;
  boxHeight?: number;
}

function buildRigElements(rig: StarterRigKey): BoardElement[] {
  if (rig === 'circuit') return buildCustomCircuitRig(20, 20);
  if (rig === 'atwood') return buildAtwoodPulleyRig(20, 20);
  if (rig === 'inclined-plane') return buildInclinedPlanePulleyRig(20, 20);
  if (rig === 'pendulum-phasor') return buildPendulumPhasorRig(20, 20);
  if (rig === 'chem-titration') return buildChemTitrationRig(20, 20);
  if (rig === 'chem-distillation') return buildChemDistillationRig(20, 20);
  if (rig === 'chem-gas') return buildChemGasCollectionRig(20, 20);
  if (rig === 'chem-heating') return buildChemHeatingRefluxRig(20, 20);
  return buildCompoundPulleyRig(20, 20);
}

/**
 * Renders a faithful scaled mini-diagram of a multi-node Starter Rig
 * (including wires, strings, springs, pulleys, blocks, and phasors).
 */
export const StarterRigPreview: React.FC<RigPreviewProps> = ({
  rig,
  boxWidth = 220,
  boxHeight = 82,
}) => {
  const { elements, bounds } = useMemo(() => {
    const els = buildRigElements(rig);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const el of els) {
      if (el.type === 'connector') continue;
      minX = Math.min(minX, el.x);
      minY = Math.min(minY, el.y);
      maxX = Math.max(maxX, el.x + el.width);
      maxY = Math.max(maxY, el.y + el.height);
    }
    if (!Number.isFinite(minX)) {
      return { elements: els, bounds: { minX: 0, minY: 0, w: 300, h: 200 } };
    }
    const padX = 18;
    const padY = 18;
    return {
      elements: els,
      bounds: {
        minX: minX - padX,
        minY: minY - padY,
        w: Math.max(60, maxX - minX + padX * 2),
        h: Math.max(60, maxY - minY + padY * 2),
      },
    };
  }, [rig]);

  const shapes = useMemo(
    () => elements.filter((e): e is ShapeElement => e.type === 'shape'),
    [elements]
  );
  const connectors = useMemo(
    () => elements.filter((e): e is ConnectorElement => e.type === 'connector'),
    [elements]
  );

  const scale = Math.min(
    (boxWidth - 12) / bounds.w,
    (boxHeight - 10) / bounds.h
  );

  return (
    <div
      style={{ width: '100%', height: boxHeight }}
      className="relative rounded-md bg-white/95 border border-slate-200/80 flex items-center justify-center overflow-hidden pointer-events-none select-none"
    >
      <div
        style={{
          position: 'relative',
          width: bounds.w,
          height: bounds.h,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
          flexShrink: 0,
        }}
      >
        {shapes.map((sh) => (
          <div
            key={sh.id}
            style={{
              position: 'absolute',
              left: sh.x - bounds.minX,
              top: sh.y - bounds.minY,
              width: sh.width,
              height: sh.height,
              transform: sh.rotation ? `rotate(${sh.rotation}deg)` : undefined,
            }}
          >
            <DiagramSvgRenderer element={{ ...sh, showLabels: false, showDimensions: false }} />
          </div>
        ))}
        <svg
          width={bounds.w}
          height={bounds.h}
          style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}
        >
          {connectors.map((c) => {
            const fEl = c.fromElementId ? elements.find((e) => e.id === c.fromElementId) : undefined;
            const tEl = c.toElementId ? elements.find((e) => e.id === c.toElementId) : undefined;
            const p1 = fEl ? getPortWorldPos(fEl, c.fromPortId) : { x: c.fromX, y: c.fromY };
            const p2 = tEl ? getPortWorldPos(tEl, c.toPortId) : { x: c.toX, y: c.toY };
            let d = `M ${p1.x - bounds.minX} ${p1.y - bounds.minY} L ${p2.x - bounds.minX} ${p2.y - bounds.minY}`;
            if (c.connectorKind === 'spring') {
              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const dist = Math.max(1, Math.hypot(dx, dy));
              const ux = dx / dist;
              const uy = dy / dist;
              const nx = -uy;
              const ny = ux;
              const lead = Math.min(12, dist * 0.14);
              const pts = [
                `M ${p1.x - bounds.minX} ${p1.y - bounds.minY}`,
                `L ${p1.x + ux * lead - bounds.minX} ${p1.y + uy * lead - bounds.minY}`,
              ];
              const body = Math.max(1, dist - lead * 2);
              for (let i = 1; i <= 14; i++) {
                const s = lead + (i / 14) * body;
                const amp = i % 2 === 1 ? 6 : -6;
                pts.push(`L ${p1.x + ux * s + nx * amp - bounds.minX} ${p1.y + uy * s + ny * amp - bounds.minY}`);
              }
              pts.push(`L ${p2.x - bounds.minX} ${p2.y - bounds.minY}`);
              d = pts.join(' ');
            } else if (c.connectorKind === 'tube') {
              const pathD =
                c.routeStyle === 'ortho' || c.orthogonal
                  ? getConnectorWireGeometry(c, elements).path
                  : `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y}`;
              return (
                <g key={c.id} transform={`translate(${-bounds.minX} ${-bounds.minY})`}>
                  <path
                    d={pathD}
                    fill="none"
                    stroke={c.strokeColor || '#334155'}
                    strokeWidth={6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#E0F2FE"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              );
            } else if (c.routeStyle === 'ortho' || c.orthogonal) {
              const geom = getConnectorWireGeometry(c, elements);
              return (
                <g key={c.id} transform={`translate(${-bounds.minX} ${-bounds.minY})`}>
                  <path
                    d={geom.path}
                    fill="none"
                    stroke={c.strokeColor || '#0F172A'}
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              );
            }
            return (
              <path
                key={c.id}
                d={d}
                fill="none"
                stroke={c.strokeColor || '#0F172A'}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
};
