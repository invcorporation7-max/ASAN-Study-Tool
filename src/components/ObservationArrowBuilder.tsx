import React from 'react';
import { ArrowRight, Droplets, Flame, Sparkles, Wind } from 'lucide-react';

export interface StructuredObservationArrow {
  id: string;
  inputLabel: string;
  heatNeeded: boolean;
  waterNeeded: boolean;
  outputName: string;
  outputColor: string;
  isPptFormed: boolean;
  isGasEvolved: boolean;
  colorOfResidue: string;
  colorOfLiquid: string;
  colorOfGasEvolved: string;
  isBubbleShow: boolean;
  note?: string;
  createdAt?: string;
}

export function createEmptyObservationArrow(): StructuredObservationArrow {
  return {
    id: `obs-${Date.now().toString(36)}`,
    inputLabel: '',
    heatNeeded: false,
    waterNeeded: false,
    outputName: '',
    outputColor: '#38bdf8',
    isPptFormed: false,
    isGasEvolved: false,
    colorOfResidue: '#e2e8f0',
    colorOfLiquid: '#38bdf8',
    colorOfGasEvolved: '#cbd5e1',
    isBubbleShow: false,
    note: '',
  };
}

export const ObservationArrowDiagram: React.FC<{
  data: StructuredObservationArrow;
  compact?: boolean;
}> = ({ data, compact = false }) => {
  return (
    <div
      className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 ${
        compact ? 'p-3' : 'p-4'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        {/* Input */}
        <div className="sm:w-[30%] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5">
          <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            Input / Reactant
          </div>
          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-0.5 break-words">
            {data.inputLabel || 'Not specified'}
          </div>
        </div>

        {/* Arrow with Heat / Water badges */}
        <div className="flex flex-col items-center justify-center sm:w-[22%] gap-1 shrink-0">
          <div className="flex items-center gap-2 text-[11px] font-medium">
            {data.heatNeeded && (
              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                <Flame className="w-3.5 h-3.5" /> Δ Heat
              </span>
            )}
            {data.waterNeeded && (
              <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400">
                <Droplets className="w-3.5 h-3.5" /> H₂O
              </span>
            )}
            {!data.heatNeeded && !data.waterNeeded && (
              <span className="text-slate-400 text-[10px]">Room temp</span>
            )}
          </div>
          <div className="w-full flex items-center gap-1 text-blue-600 dark:text-cyan-400">
            <div className="h-[2px] flex-1 bg-current rounded-full" />
            <ArrowRight className="w-4 h-4 shrink-0" />
          </div>
        </div>

        {/* Output */}
        <div className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                Output / Observation
              </div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {data.outputName || 'Observed product'}
              </div>
            </div>
            <span
              className="h-5 w-5 rounded-md border border-slate-300 dark:border-slate-600 shrink-0"
              style={{ backgroundColor: data.outputColor || '#38bdf8' }}
              title={`Output color: ${data.outputColor}`}
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1">
              <span
                className="inline-block h-2.5 w-2.5 rounded-sm border border-slate-300 dark:border-slate-600"
                style={{ backgroundColor: data.colorOfLiquid }}
              />
              Liquid
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className="inline-block h-2.5 w-2.5 rounded-sm border border-slate-300 dark:border-slate-600"
                style={{ backgroundColor: data.colorOfResidue }}
              />
              Residue
            </span>
            {data.isPptFormed && (
              <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                · PPT Formed
              </span>
            )}
            {data.isGasEvolved && (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                <Wind className="w-3 h-3" />
                Gas Evolved
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm border border-slate-300 dark:border-slate-600"
                  style={{ backgroundColor: data.colorOfGasEvolved }}
                />
              </span>
            )}
            {data.isBubbleShow && (
              <span className="inline-flex items-center gap-1 font-semibold text-cyan-700 dark:text-cyan-300">
                <Sparkles className="w-3 h-3" />
                Bubbles Shown
              </span>
            )}
          </div>
          {data.note && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {data.note}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const ObservationArrowEditor: React.FC<{
  value: StructuredObservationArrow;
  onChange: (next: StructuredObservationArrow) => void;
  showInputField?: boolean;
}> = ({ value, onChange, showInputField = true }) => {
  const patch = (partial: Partial<StructuredObservationArrow>) =>
    onChange({ ...value, ...partial });

  return (
    <div className="space-y-3">
      <ObservationArrowDiagram data={value} compact />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        {showInputField && (
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
              Input / Specimen / Reagents
            </label>
            <input
              type="text"
              value={value.inputLabel}
              onChange={(e) => patch({ inputLabel: e.target.value })}
              placeholder="e.g. CuSO₄ + NH₄OH (excess)"
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </div>
        )}
        <div>
          <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
            Output Name
          </label>
          <input
            type="text"
            value={value.outputName}
            onChange={(e) => patch({ outputName: e.target.value })}
            placeholder="e.g. Deep Blue [Cu(NH₃)₄]²⁺"
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
        </div>
      </div>

      {/* Arrow conditions + boolean observation flags */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-700 dark:text-slate-200">
        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={value.heatNeeded}
            onChange={(e) => patch({ heatNeeded: e.target.checked })}
            className="rounded border-slate-300"
          />
          <Flame className="w-3.5 h-3.5 text-amber-500" /> Heat Needed
        </label>
        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={value.waterNeeded}
            onChange={(e) => patch({ waterNeeded: e.target.checked })}
            className="rounded border-slate-300"
          />
          <Droplets className="w-3.5 h-3.5 text-sky-500" /> Water Needed
        </label>
        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={value.isPptFormed}
            onChange={(e) => patch({ isPptFormed: e.target.checked })}
            className="rounded border-slate-300"
          />
          isPptFormed
        </label>
        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={value.isGasEvolved}
            onChange={(e) => patch({ isGasEvolved: e.target.checked })}
            className="rounded border-slate-300"
          />
          isGasEvolved
        </label>
        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={value.isBubbleShow}
            onChange={(e) => patch({ isBubbleShow: e.target.checked })}
            className="rounded border-slate-300"
          />
          isBubbleShow
        </label>
      </div>

      {/* Color pickers (swatches only — clean & compact) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 bg-white dark:bg-slate-900">
          <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate">Output</span>
          <input
            type="color"
            value={value.outputColor.startsWith('#') ? value.outputColor : '#38bdf8'}
            onChange={(e) => patch({ outputColor: e.target.value })}
            className="h-6 w-8 rounded cursor-pointer border-0 bg-transparent"
          />
        </label>
        <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 bg-white dark:bg-slate-900">
          <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate">Liquid</span>
          <input
            type="color"
            value={value.colorOfLiquid.startsWith('#') ? value.colorOfLiquid : '#38bdf8'}
            onChange={(e) => patch({ colorOfLiquid: e.target.value })}
            className="h-6 w-8 rounded cursor-pointer border-0 bg-transparent"
          />
        </label>
        <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 bg-white dark:bg-slate-900">
          <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate">Residue</span>
          <input
            type="color"
            value={value.colorOfResidue.startsWith('#') ? value.colorOfResidue : '#e2e8f0'}
            onChange={(e) => patch({ colorOfResidue: e.target.value })}
            className="h-6 w-8 rounded cursor-pointer border-0 bg-transparent"
          />
        </label>
        <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 bg-white dark:bg-slate-900">
          <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate">Gas</span>
          <input
            type="color"
            value={value.colorOfGasEvolved.startsWith('#') ? value.colorOfGasEvolved : '#cbd5e1'}
            onChange={(e) => patch({ colorOfGasEvolved: e.target.value })}
            className="h-6 w-8 rounded cursor-pointer border-0 bg-transparent"
          />
        </label>
      </div>
    </div>
  );
};
