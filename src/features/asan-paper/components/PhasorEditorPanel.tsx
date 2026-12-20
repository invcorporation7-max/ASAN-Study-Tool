import React, { useState } from 'react';
import { Eye, EyeOff, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { PhasorCustomLabels, PhasorPoint, ShapeElement } from '../types/board';
import { LinearNumberInput } from './LinearNumberInput';

interface Props {
  shape: ShapeElement;
  onUpdate: (next: ShapeElement) => void;
}

const POINT_COLORS = ['#7C3AED', '#0284C7', '#059669', '#EA580C', '#DC2626', '#0F172A'];

/**
 * Modular editor for Phasor Diagrams:
 *  - Mode switcher: Circular / Linear / Both (side-by-side projection)
 *  - Editable custom labels (title, V_R, V_L, V_C, V, P, axes, ±A, O)
 *  - Editable plotted points (add, rename, angle, magnitude, color, toggle visibility, delete)
 */
export const PhasorEditorPanel: React.FC<Props> = ({ shape, onUpdate }) => {
  const [labelsOpen, setLabelsOpen] = useState(false);
  const mode = shape.phasorMode || (shape.shapeId === 'linear-phasor' ? 'both' : 'circular');
  const cLbl: PhasorCustomLabels = shape.phasorCustomLabels || {};
  const pts: PhasorPoint[] = shape.phasorPoints || [];

  const updateLabel = (key: keyof PhasorCustomLabels, value: string) => {
    onUpdate({
      ...shape,
      phasorCustomLabels: { ...cLbl, [key]: value },
    });
  };

  const addPoint = () => {
    const idx = pts.length + 1;
    const nextPt: PhasorPoint = {
      id: `pt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      label: `P${idx}`,
      angleDeg: (idx * 60) % 360,
      magnitude: 75,
      color: POINT_COLORS[(idx - 1) % POINT_COLORS.length],
      visible: true,
    };
    onUpdate({
      ...shape,
      phasorPoints: [...pts, nextPt],
    });
  };

  const updatePoint = (id: string, patch: Partial<PhasorPoint>) => {
    onUpdate({
      ...shape,
      phasorPoints: pts.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    });
  };

  const removePoint = (id: string) => {
    onUpdate({
      ...shape,
      phasorPoints: pts.filter((p) => p.id !== id),
    });
  };

  return (
    <div className="space-y-2.5">
      {/* Mode Switcher: Circular / Linear / Circ → Lin ↓ */}
      <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Phasor Display Mode
        </div>
        <div className="grid grid-cols-3 gap-1">
          {(
            [
              { id: 'circular', label: 'Circular' },
              { id: 'linear', label: 'Linear' },
              { id: 'both', label: 'Circ → Lin ↓' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onUpdate({ ...shape, phasorMode: opt.id })}
              className={`py-1 rounded-md text-[10px] font-bold border transition-colors ${
                mode === opt.id
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Editable Labels */}
      <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setLabelsOpen((v) => !v)}
            className="text-[10.5px] font-bold uppercase tracking-wider text-slate-600 hover:text-blue-700"
          >
            {labelsOpen ? '▾ Edit Phasor Labels' : '▸ Edit Phasor Labels'}
          </button>
          {shape.phasorCustomLabels && Object.keys(shape.phasorCustomLabels).length > 0 && (
            <button
              type="button"
              onClick={() => onUpdate({ ...shape, phasorCustomLabels: undefined })}
              className="text-[9.5px] font-semibold text-slate-500 hover:text-rose-600 inline-flex items-center gap-0.5"
              title="Reset labels to default"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              Reset
            </button>
          )}
        </div>
        {labelsOpen && (
          <div className="grid grid-cols-2 gap-1.5 text-[10px]">
            {(
              [
                { key: 'title', label: 'Title', ph: 'LCR / Linear Phasor' },
                { key: 'projection', label: 'Point P', ph: 'P' },
                { key: 'vr', label: 'V_R Arm', ph: 'V_R' },
                { key: 'vl', label: 'V_L Arm', ph: 'V_L' },
                { key: 'vc', label: 'V_C Arm', ph: 'V_C' },
                { key: 'resultant', label: 'Resultant', ph: 'V' },
                { key: 'axisX', label: 'X-Axis', ph: 'Re (+x)' },
                { key: 'axisY', label: 'Y-Axis', ph: '+j' },
                { key: 'negAmp', label: '−Amp', ph: '−A' },
                { key: 'posAmp', label: '+Amp', ph: '+A' },
                { key: 'origin', label: 'Origin', ph: 'O' },
              ] as { key: keyof PhasorCustomLabels; label: string; ph: string }[]
            ).map((field) => (
              <label key={field.key} className="flex flex-col gap-0.5">
                <span className="font-semibold text-slate-500">{field.label}</span>
                <input
                  type="text"
                  value={cLbl[field.key] ?? ''}
                  placeholder={field.ph}
                  onChange={(e) => updateLabel(field.key, e.target.value)}
                  className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10.5px] font-medium text-slate-800 outline-none focus:border-blue-500"
                />
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Custom Points on Phasor */}
      <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-600">
            Phasor Points ({pts.length})
          </span>
          <button
            type="button"
            onClick={addPoint}
            className="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold inline-flex items-center gap-0.5"
          >
            <Plus className="w-2.5 h-2.5" />
            Add Point
          </button>
        </div>

        {pts.length === 0 ? (
          <div className="text-[10px] text-slate-400 py-1">
            Add custom labeled points to plot on both circular orbit and linear SHM track.
          </div>
        ) : (
          <div className="space-y-1.5">
            {pts.map((pt) => (
              <div key={pt.id} className="p-1.5 rounded-lg bg-white border border-slate-200 space-y-1.5">
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={pt.label}
                    onChange={(e) => updatePoint(pt.id, { label: e.target.value })}
                    className="flex-1 min-w-0 rounded border border-slate-200 px-1.5 py-0.5 text-[10.5px] font-bold text-slate-800 outline-none focus:border-blue-500"
                    placeholder="Label"
                  />
                  <input
                    type="color"
                    value={pt.color}
                    onChange={(e) => updatePoint(pt.id, { color: e.target.value })}
                    className="w-5 h-5 rounded border border-slate-200 cursor-pointer p-0 shrink-0"
                    title="Point color"
                  />
                  <button
                    type="button"
                    onClick={() => updatePoint(pt.id, { visible: pt.visible === false })}
                    className="p-1 rounded hover:bg-slate-100 text-slate-500"
                    title={pt.visible === false ? 'Show point' : 'Hide point'}
                  >
                    {pt.visible === false ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => removePoint(pt.id)}
                    className="p-1 rounded hover:bg-rose-50 text-rose-500"
                    title="Delete point"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                <LinearNumberInput
                  compact
                  label="Angle"
                  unit="°"
                  min={0}
                  max={360}
                  step={1}
                  value={pt.angleDeg}
                  accentClass="accent-indigo-600"
                  onChange={(v) => updatePoint(pt.id, { angleDeg: v })}
                />
                <LinearNumberInput
                  compact
                  label="Mag"
                  unit="V"
                  min={10}
                  max={140}
                  step={2}
                  value={pt.magnitude}
                  accentClass="accent-indigo-600"
                  onChange={(v) => updatePoint(pt.id, { magnitude: v })}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
