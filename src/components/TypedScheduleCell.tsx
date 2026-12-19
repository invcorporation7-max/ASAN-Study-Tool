import React, { useState } from 'react';
import { Check, ChevronDown, Plus, X } from 'lucide-react';
import {
  formatListCell,
  getEffectiveColumnOptions,
  normalizeColumnType,
  parseListCell,
  SCHEDULE_COLUMN_TYPE_OPTIONS,
  validateCellValue,
  type ScheduleColumn,
  type ScheduleColumnType,
} from '../types/mySchedules';

interface TypedScheduleCellProps {
  column: ScheduleColumn;
  value: string;
  onChange: (nextVal: string) => void;
}

export const TypedScheduleCell: React.FC<TypedScheduleCellProps> = ({
  column,
  value,
  onChange,
}) => {
  const effType = normalizeColumnType(column.type);
  const [chipDraft, setChipDraft] = useState('');
  const [multiOpen, setMultiOpen] = useState(false);

  const validation = validateCellValue(column, value);

  if (effType === 'date') {
    return (
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full min-w-[125px] rounded border border-slate-200 bg-transparent px-2 py-1 text-xs dark:border-slate-700"
      />
    );
  }

  if (effType === 'time') {
    return (
      <input
        type="time"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full min-w-[95px] rounded border border-slate-200 bg-transparent px-2 py-1 text-xs dark:border-slate-700"
      />
    );
  }

  if (effType === 'integer') {
    return (
      <div className="min-w-[95px]">
        <input
          type="number"
          step={1}
          inputMode="numeric"
          value={value}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === '' || raw === '-' || /^-?\d+$/.test(raw)) {
              onChange(raw);
            } else {
              onChange(String(Math.trunc(Number(raw) || 0)));
            }
          }}
          placeholder="0"
          className={`w-full rounded border bg-transparent px-2 py-1 font-mono text-xs ${
            validation.valid ? 'border-slate-200 dark:border-slate-700' : 'border-rose-500 text-rose-600'
          }`}
        />
        {!validation.valid && (
          <div className="mt-0.5 text-[9px] text-rose-500">{validation.message}</div>
        )}
      </div>
    );
  }

  if (effType === 'float') {
    return (
      <div className="min-w-[105px]">
        <input
          type="number"
          step="any"
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="0.00"
          className={`w-full rounded border bg-transparent px-2 py-1 font-mono text-xs ${
            validation.valid ? 'border-slate-200 dark:border-slate-700' : 'border-rose-500 text-rose-600'
          }`}
        />
        {!validation.valid && (
          <div className="mt-0.5 text-[9px] text-rose-500">{validation.message}</div>
        )}
      </div>
    );
  }

  if (effType === 'singleSelect') {
    const opts = getEffectiveColumnOptions(column);
    return (
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full min-w-[130px] rounded border bg-white px-2 py-1 text-xs font-medium dark:bg-slate-900 ${
          validation.valid ? 'border-slate-200 dark:border-slate-700' : 'border-rose-500 text-rose-600'
        }`}
      >
        <option value="">— Select —</option>
        {opts.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
        {value && !opts.includes(value) && <option value={value}>{value} (custom)</option>}
      </select>
    );
  }

  if (effType === 'multiSelect') {
    const opts = getEffectiveColumnOptions(column);
    const chosen = parseListCell(value);
    const toggle = (opt: string) => {
      const next = chosen.includes(opt) ? chosen.filter((x) => x !== opt) : [...chosen, opt];
      onChange(formatListCell(next));
    };
    return (
      <div className="relative min-w-[155px]">
        <button
          type="button"
          onClick={() => setMultiOpen((v) => !v)}
          className="flex w-full items-center justify-between gap-1 rounded border border-slate-200 bg-transparent px-2 py-1 text-left text-xs dark:border-slate-700"
        >
          <span className="flex flex-wrap gap-1">
            {chosen.length === 0 ? (
              <span className="text-slate-400">Pick options…</span>
            ) : (
              chosen.map((item) => (
                <span
                  key={item}
                  className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold text-blue-800 dark:bg-blue-500/20 dark:text-cyan-200"
                >
                  {item}
                </span>
              ))
            )}
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        </button>

        {multiOpen && (
          <div className="absolute left-0 top-full z-30 mt-1 w-44 rounded-lg border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            {opts.map((opt) => {
              const checked = chosen.includes(opt);
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => toggle(opt)}
                  className="flex w-full items-center justify-between rounded px-2 py-1 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <span>{opt}</span>
                  {checked && <Check className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMultiOpen(false)}
              className="mt-1 w-full rounded bg-slate-100 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              Done
            </button>
          </div>
        )}
      </div>
    );
  }

  if (effType === 'array') {
    const items = parseListCell(value);
    const addChip = () => {
      const clean = chipDraft.trim();
      if (!clean) return;
      onChange(formatListCell([...items, clean]));
      setChipDraft('');
    };
    return (
      <div className="min-w-[165px] rounded border border-slate-200 bg-transparent px-1.5 py-1 dark:border-slate-700">
        <div className="flex flex-wrap items-center gap-1">
          {items.map((item, idx) => (
            <span
              key={`${item}-${idx}`}
              className="inline-flex items-center gap-0.5 rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-800 dark:bg-violet-500/20 dark:text-violet-200"
            >
              {item}
              <button
                type="button"
                onClick={() => onChange(formatListCell(items.filter((_, i) => i !== idx)))}
                className="hover:text-rose-500"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}
          <input
            value={chipDraft}
            onChange={(e) => setChipDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                addChip();
              }
            }}
            onBlur={addChip}
            placeholder="+ item"
            className="w-16 flex-1 min-w-[52px] bg-transparent text-[11px] focus:outline-none"
          />
        </div>
      </div>
    );
  }

  // Default: text
  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full min-w-[125px] rounded border border-slate-200 bg-transparent px-2 py-1 text-xs dark:border-slate-700"
    />
  );
};

interface ColumnSchemaEditorModalProps {
  column: ScheduleColumn;
  canDelete: boolean;
  onSave: (updated: ScheduleColumn) => void;
  onDelete: () => void;
  onClose: () => void;
}

export const ColumnSchemaEditorModal: React.FC<ColumnSchemaEditorModalProps> = ({
  column,
  canDelete,
  onSave,
  onDelete,
  onClose,
}) => {
  const [label, setLabel] = useState(column.label);
  const [type, setType] = useState<ScheduleColumnType>(normalizeColumnType(column.type));
  const [optionsText, setOptionsText] = useState(
    (column.options && column.options.length > 0 ? column.options : getEffectiveColumnOptions(column)).join(', ')
  );

  const selectedMeta = SCHEDULE_COLUMN_TYPE_OPTIONS.find((o) => o.id === type);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const opts = selectedMeta?.needsOptions
      ? Array.from(
          new Set(
            optionsText
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          )
        )
      : undefined;
    onSave({
      ...column,
      label: label.trim() || column.label,
      type,
      options: opts && opts.length > 0 ? opts : selectedMeta?.needsOptions ? ['Option 1', 'Option 2'] : undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Edit Column Schema &amp; Data Type
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-300">Column Name</span>
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-transparent px-3 py-1.5 dark:border-slate-700"
          />
        </label>

        <div className="space-y-1 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-300">Allowed Data Type</span>
          <div className="grid grid-cols-2 gap-1.5">
            {SCHEDULE_COLUMN_TYPE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setType(opt.id)}
                className={`rounded-lg border px-2.5 py-2 text-left transition ${
                  type === opt.id
                    ? 'border-blue-500 bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-cyan-200'
                    : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                }`}
              >
                <div className="font-bold">{opt.label}</div>
                <div className="text-[10px] opacity-75">{opt.hint}</div>
              </button>
            ))}
          </div>
        </div>

        {selectedMeta?.needsOptions && (
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Dropdown Options (comma-separated)
            </span>
            <textarea
              rows={2}
              value={optionsText}
              onChange={(e) => setOptionsText(e.target.value)}
              placeholder="Scheduled, Confirmed, Completed, Postponed"
              className="w-full rounded-lg border border-slate-300 bg-transparent px-3 py-1.5 text-xs dark:border-slate-700"
            />
          </label>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
          {canDelete ? (
            <button
              type="button"
              onClick={onDelete}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
            >
              Delete Column
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
            >
              <Plus className="h-3.5 w-3.5" /> Save Schema
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
