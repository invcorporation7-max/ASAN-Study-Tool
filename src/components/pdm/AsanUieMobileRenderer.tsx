import React, { useMemo } from 'react';
import {
  AlertTriangle,
  GripVertical,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  flattenComponents,
  getArrayCellPlaceholder,
  getEffectiveArrayLength,
  getEffectiveMatrixDims,
  getMatrixCellPlaceholder,
  isContainerKind,
  parseSafeCustomCss,
  resolveArrayRawValues,
  type UieArrangement,
  type UieComponentItem,
  type UieLiveState,
} from '../../lib/pdm/asanUieRuntime';

export type UieInteractiveMode = 'edit' | 'preview' | 'mobile';

const PIE_COLORS = ['#2563eb', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

interface AsanUieMobileRendererProps {
  components: UieComponentItem[];
  arrangement: UieArrangement;
  gridCols: number;
  customCss?: string;
  live: UieLiveState;
  running?: boolean;
  interactiveMode: UieInteractiveMode;
  selectedId?: string;
  onSelectComponent?: (id: string) => void;
  onEditComponent?: (id: string) => void;
  onDeleteComponent?: (id: string) => void;
  onTextChange: (name: string, value: string) => void;
  onCheckChange: (name: string, checked: boolean) => void;
  onArrayCellChange: (name: string, index: number, value: string) => void;
  onMatrixCellChange: (name: string, row: number, col: number, value: string) => void;
  onButtonClick: (name: string) => void;
  onNavigate?: (targetPage: string) => void;
  onReset?: () => void;
  onOpenModal?: (name: string) => void;
  onCloseModal?: (name: string) => void;
  onDismissToast?: () => void;
  onDragStartItem?: (id: string) => void;
  onDropBeforeItem?: (parentId: string | null, index: number) => void;
  onDropInsideContainer?: (parentId: string | null) => void;
}

function getGapClass(gap?: 'tight' | 'normal' | 'loose'): string {
  if (gap === 'tight') return 'gap-1.5';
  if (gap === 'loose') return 'gap-4';
  return 'gap-2.5';
}

function getContainerLayoutStyle(
  comp: UieComponentItem
): { className: string; style?: React.CSSProperties } {
  const gap = getGapClass(comp.containerGap);
  if (comp.kind === 'HorizontalArrangement' || comp.kind === 'GridArrangement') {
    const cols = Math.max(1, Math.min(6, Math.round(comp.containerCols ?? 2)));
    return {
      className: `grid ${gap}`,
      style: { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` },
    };
  }
  return { className: `flex flex-col ${gap}` };
}

export const AsanUieMobileRenderer: React.FC<AsanUieMobileRendererProps> = ({
  components,
  arrangement,
  gridCols,
  customCss = '',
  live,
  running = false,
  interactiveMode,
  selectedId,
  onSelectComponent,
  onEditComponent,
  onDeleteComponent,
  onTextChange,
  onCheckChange,
  onArrayCellChange,
  onMatrixCellChange,
  onButtonClick,
  onNavigate,
  onReset,
  onOpenModal,
  onCloseModal,
  onDismissToast,
  onDragStartItem,
  onDropBeforeItem,
  onDropInsideContainer,
}) => {
  const isEdit = interactiveMode === 'edit';

  const parsedCss = useMemo(() => parseSafeCustomCss(customCss), [customCss]);
  const allFlat = useMemo(() => flattenComponents(components), [components]);
  const primaryArrayInput = useMemo(
    () => allFlat.find((c) => c.kind === 'ArrayInput') || null,
    [allFlat]
  );

  // Floating buttons render pinned bottom-right in preview/mobile modes
  const floatingButtons = useMemo(
    () => (isEdit ? [] : allFlat.filter((c) => c.kind === 'FloatingButton')),
    [allFlat, isEdit]
  );

  const openModalItems = useMemo(
    () =>
      allFlat.filter(
        (c) => c.kind === 'Modal' && Boolean(live.openModals?.[c.name])
      ),
    [allFlat, live.openModals]
  );

  const rootLayoutClass =
    arrangement === 'horizontal'
      ? 'flex flex-row flex-wrap items-start gap-2.5'
      : arrangement === 'grid'
        ? 'grid gap-2.5'
        : 'flex flex-col gap-2.5';

  const buildChartData = (comp: UieComponentItem) => {
    const labels = live.chartLabels?.[comp.name]?.length
      ? live.chartLabels[comp.name]
      : comp.chartLabels?.length
        ? comp.chartLabels
        : ['T1', 'T2', 'T3', 'T4'];

    const runtimeValues = live.chartData?.[comp.name];
    if (runtimeValues?.length) {
      return runtimeValues.map((value, i) => ({
        name: labels[i] || `P${i + 1}`,
        value,
      }));
    }

    if (comp.chartDataSource === 'array' && primaryArrayInput) {
      const vals = resolveArrayRawValues(primaryArrayInput, live).map((v) => Number(v) || 0);
      return vals.map((value, i) => ({
        name: labels[i] || `[${i}]`,
        value,
      }));
    }

    if (comp.chartData?.length) {
      return comp.chartData.map((value, i) => ({
        name: labels[i] || `P${i + 1}`,
        value,
      }));
    }

    if (primaryArrayInput) {
      const vals = resolveArrayRawValues(primaryArrayInput, live).map((v) => Number(v) || 0);
      return vals.map((value, i) => ({
        name: labels[i] || `[${i}]`,
        value,
      }));
    }

    const fallback = [40, 65, 52, 84];
    return fallback.map((value, i) => ({
      name: labels[i] || `P${i + 1}`,
      value,
    }));
  };

  const renderNode = (
    comp: UieComponentItem,
    parentId: string | null,
    idx: number
  ): React.ReactNode => {
    // Floating buttons are rendered as true bottom-right FABs outside the flow in preview/mobile
    if (comp.kind === 'FloatingButton' && !isEdit) return null;

    const ov = live.overrides[comp.name];
    const isVisible = ov?.visible ?? comp.visible ?? true;
    if (!isVisible && !isEdit) return null;

    const isEnabled = ov?.enabled ?? comp.enabled ?? true;
    const displayText =
      ov?.text ??
      (comp.kind === 'Label' || comp.kind === 'ResultDisplay' || comp.kind === 'Toast'
        ? comp.value || comp.label
        : comp.label);
    const textColor = ov?.textColor ?? comp.textColor;
    const bgColor = ov?.bgColor ?? comp.bgColor;
    const fontSize = ov?.fontSize ?? comp.fontSize ?? 'base';
    const isSelected = isEdit && comp.id === selectedId;
    const isContainer = isContainerKind(comp.kind);

    const cssStyle: React.CSSProperties = {
      ...(parsedCss.byKind[comp.kind] || {}),
      ...(parsedCss.byName[comp.name] || {}),
    };

    const fontSizeClass =
      fontSize === 'lg' ? 'text-base' : fontSize === 'sm' ? 'text-xs' : 'text-sm';

    const editToolbar = isEdit ? (
      <div className="flex items-center justify-between gap-1.5 mb-1.5 pb-1 border-b border-slate-100 dark:border-slate-800/80">
        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-500 truncate min-w-0">
          <GripVertical className="w-3 h-3 shrink-0 cursor-grab" />
          <span className="truncate">
            {comp.kind === 'HorizontalArrangement'
              ? `Row(${comp.containerCols ?? 2})`
              : comp.kind === 'GridArrangement'
                ? `Grid(${comp.containerCols ?? 2})`
                : comp.kind === 'VerticalArrangement'
                  ? 'Col'
                  : comp.kind}{' '}
            · {comp.name}
          </span>
          {!isVisible && <span className="text-amber-500">(hidden)</span>}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectComponent?.(comp.id);
              onEditComponent?.(comp.id);
            }}
            className="p-0.5 rounded text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50"
            title="Edit properties"
            aria-label={`Edit ${comp.name}`}
          >
            <Pencil className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDeleteComponent?.(comp.id);
            }}
            className="p-0.5 rounded text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
            title="Delete component"
            aria-label={`Delete ${comp.name}`}
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>
    ) : null;

    const dragProps = isEdit
      ? {
          draggable: true,
          onDragStart: (e: React.DragEvent) => {
            e.stopPropagation();
            onDragStartItem?.(comp.id);
          },
          onDragOver: (e: React.DragEvent) => {
            e.preventDefault();
            e.stopPropagation();
          },
          onDrop: (e: React.DragEvent) => {
            e.preventDefault();
            e.stopPropagation();
            if (isContainer) onDropInsideContainer?.(comp.id);
            else onDropBeforeItem?.(parentId, idx);
          },
          onClick: (e: React.MouseEvent) => {
            e.stopPropagation();
            onSelectComponent?.(comp.id);
          },
        }
      : {};

    if (isContainer) {
      const containerLayout = getContainerLayoutStyle(comp);
      const children = comp.children || [];
      return (
        <div
          key={comp.id}
          {...dragProps}
          className={`rounded-xl transition min-w-0 ${
            isEdit
              ? isSelected
                ? 'p-2 border border-dashed border-indigo-500 ring-1 ring-indigo-500/35 bg-indigo-50/40 dark:bg-indigo-950/20'
                : 'p-2 border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 hover:border-indigo-400'
              : ''
          } ${!isVisible ? 'opacity-40' : ''}`}
          style={{ ...(bgColor ? { backgroundColor: bgColor } : {}), ...cssStyle }}
        >
          {editToolbar}
          <div
            className={`${containerLayout.className} ${isEdit ? 'min-h-[44px]' : ''}`}
            style={containerLayout.style}
          >
            {children.map((child, childIdx) => renderNode(child, comp.id, childIdx))}
            {isEdit && children.length === 0 && (
              <div className="col-span-full rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-3 text-center text-[10px] text-slate-400">
                Drop widgets inside {comp.name}
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <div
        key={comp.id}
        {...dragProps}
        className={`rounded-xl transition min-w-0 ${
          isEdit
            ? isSelected
              ? 'p-2 border border-blue-600 ring-1 ring-blue-500/35 bg-white dark:bg-slate-900 cursor-pointer'
              : 'p-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400 cursor-pointer'
            : comp.kind === 'Label' ||
                comp.kind === 'Button' ||
                comp.kind === 'ResetButton' ||
                comp.kind === 'ResultDisplay' ||
                comp.kind === 'Toast' ||
                comp.kind === 'Modal' ||
                comp.kind === 'LoadingSpinner'
              ? ''
              : 'p-2.5 border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900'
        } ${!isVisible ? 'opacity-40 border-dashed' : ''} ${!isEnabled ? 'opacity-60' : ''}`}
        style={
          comp.kind !== 'Button' && comp.kind !== 'ResultDisplay' && comp.kind !== 'ResetButton'
            ? { ...(bgColor ? { backgroundColor: bgColor } : {}), ...cssStyle }
            : undefined
        }
      >
        {editToolbar}

        {comp.kind === 'Label' && (
          <div
            className={`font-bold text-slate-900 dark:text-white inline-flex items-center gap-2 ${fontSizeClass}`}
            style={{ ...(textColor ? { color: textColor } : {}), ...cssStyle }}
          >
            {comp.faIcon && <i className={comp.faIcon} aria-hidden="true" />}
            <span>{displayText}</span>
          </div>
        )}

        {comp.kind === 'TextBox' && (
          <div className="space-y-1">
            <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
              {displayText}
            </div>
            <input
              type="text"
              disabled={!isEnabled}
              value={live.textValues[comp.name] ?? comp.value ?? ''}
              onChange={(e) => onTextChange(comp.name, e.target.value)}
              onClick={(e) => e.stopPropagation()}
              placeholder={comp.placeholder}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
            />
          </div>
        )}

        {comp.kind === 'Dropdown' && (() => {
          const dynamicOpts = live.dropdownOptions?.[comp.name];
          const opts =
            dynamicOpts && dynamicOpts.length > 0
              ? dynamicOpts
              : comp.options?.length
                ? comp.options
                : ['Option A', 'Option B'];
          return (
            <div className="space-y-1" onClick={(e) => e.stopPropagation()}>
              <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                {displayText}
              </div>
              <select
                disabled={!isEnabled}
                value={
                  opts.includes(live.textValues[comp.name] ?? '')
                    ? live.textValues[comp.name]
                    : opts.includes(comp.value ?? '')
                      ? comp.value
                      : opts[0] ?? ''
                }
                onChange={(e) => onTextChange(comp.name, e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              >
                {opts.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          );
        })()}

        {comp.kind === 'Button' && (
          <button
            type="button"
            disabled={!isEnabled || running}
            onClick={(e) => {
              e.stopPropagation();
              if (comp.navigateToPage && !isEdit && onNavigate) {
                onNavigate(comp.navigateToPage);
              }
              onButtonClick(comp.name);
            }}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold transition shadow-xs"
            style={{
              ...(bgColor ? { backgroundColor: bgColor } : {}),
              ...(textColor ? { color: textColor } : {}),
              ...cssStyle,
            }}
          >
            {running ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : comp.faIcon ? (
              <i className={comp.faIcon} aria-hidden="true" />
            ) : null}
            {running ? 'Running...' : displayText}
          </button>
        )}

        {comp.kind === 'ResetButton' && (
          <button
            type="button"
            disabled={!isEnabled}
            onClick={(e) => {
              e.stopPropagation();
              onReset?.();
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold transition"
            style={{
              ...(bgColor ? { backgroundColor: bgColor } : {}),
              ...(textColor ? { color: textColor } : {}),
              ...cssStyle,
            }}
          >
            {comp.faIcon ? (
              <i className={comp.faIcon} aria-hidden="true" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5" />
            )}
            {displayText}
          </button>
        )}

        {comp.kind === 'FloatingButton' && isEdit && (
          <div className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-indigo-600 text-white text-xs font-bold">
            {comp.faIcon ? (
              <i className={comp.faIcon} aria-hidden="true" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            {displayText} (FAB corner in Preview)
          </div>
        )}

        {comp.kind === 'CheckBox' && (
          <label
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              type="checkbox"
              disabled={!isEnabled}
              checked={Boolean(live.checkValues[comp.name])}
              onChange={(e) => onCheckChange(comp.name, e.target.checked)}
            />
            <span style={textColor ? { color: textColor } : undefined}>{displayText}</span>
          </label>
        )}

        {comp.kind === 'Switch' && (() => {
          const checked = Boolean(live.checkValues[comp.name]);
          return (
            <button
              type="button"
              disabled={!isEnabled}
              role="switch"
              aria-checked={checked}
              onClick={(e) => {
                e.stopPropagation();
                onCheckChange(comp.name, !checked);
              }}
              className="w-full flex items-center justify-between gap-2 text-xs font-medium text-slate-800 dark:text-slate-200"
            >
              <span className="truncate">{displayText}</span>
              <span
                className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
                  checked ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform mt-0.5 ${
                    checked ? 'translate-x-4.5' : 'translate-x-0.5'
                  }`}
                />
              </span>
            </button>
          );
        })()}

        {comp.kind === 'LoadingSpinner' && (() => {
          const sizeClass =
            comp.spinnerSize === 'lg'
              ? 'w-7 h-7'
              : comp.spinnerSize === 'sm'
                ? 'w-3.5 h-3.5'
                : 'w-5 h-5';
          return (
            <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
              <Loader2
                className={`${sizeClass} animate-spin text-blue-600 dark:text-cyan-400`}
                style={textColor ? { color: textColor } : undefined}
              />
              <span>{displayText}</span>
            </div>
          );
        })()}

        {comp.kind === 'Modal' && (
          <button
            type="button"
            disabled={!isEnabled}
            onClick={(e) => {
              e.stopPropagation();
              onOpenModal?.(comp.name);
            }}
            className="w-full py-2 px-3 rounded-xl border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-semibold hover:border-indigo-500"
          >
            {displayText}
          </button>
        )}

        {comp.kind === 'Toast' && (
          <div className="rounded-xl bg-slate-900 dark:bg-slate-800 text-white px-3 py-2 text-[11px] font-medium flex items-center justify-between gap-2">
            <span>{ov?.text ?? displayText}</span>
            {isEdit && <span className="text-[9px] text-slate-400">toast</span>}
          </div>
        )}

        {comp.kind === 'ResultDisplay' && (
          <div
            className="rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2.5 font-mono text-xs font-semibold text-slate-900 dark:text-cyan-300 tabular-nums"
            style={{
              ...(bgColor ? { backgroundColor: bgColor } : {}),
              ...(textColor ? { color: textColor } : {}),
              ...cssStyle,
            }}
          >
            {ov?.text ?? live.outputText}
          </div>
        )}

        {comp.kind === 'Graph' && (() => {
          const data = buildChartData(comp);
          const cType = comp.chartType || 'bar';
          return (
            <div className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                <span className="truncate">{displayText}</span>
                {isEdit && (
                  <span className="font-mono text-[10px] text-slate-400 uppercase">{cType}</span>
                )}
              </div>
              <div className="h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {cType === 'line' ? (
                    <LineChart data={data}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.4} />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} width={28} />
                      <Tooltip />
                      <Line type="monotone" dataKey="value" stroke="#2563eb" strokeWidth={2} dot={{ r: 3 }} />
                    </LineChart>
                  ) : cType === 'area' ? (
                    <AreaChart data={data}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.4} />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} width={28} />
                      <Tooltip />
                      <Area type="monotone" dataKey="value" stroke="#06b6d4" fill="#06b6d4" fillOpacity={0.25} />
                    </AreaChart>
                  ) : cType === 'pie' ? (
                    <PieChart>
                      <Tooltip />
                      <Pie data={data} dataKey="value" nameKey="name" outerRadius={56} label={{ fontSize: 10 }}>
                        {data.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                    </PieChart>
                  ) : (
                    <BarChart data={data}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.4} />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} width={28} />
                      <Tooltip />
                      <Bar dataKey="value" fill="#2563eb" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>
          );
        })()}

        {comp.kind === 'ArrayInput' && (() => {
          const len = getEffectiveArrayLength(comp);
          const arrLayout = comp.arrayLayout || 'horizontal';
          const arrCols = Math.max(1, Math.min(6, comp.arrayCols || 2));
          const vals = live.arrayValues[comp.name] || [];
          return (
            <div className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                <span className="truncate">{displayText}</span>
                {isEdit && (
                  <span className="font-mono text-[10px] text-slate-400 tabular-nums shrink-0">
                    [{len}] · {arrLayout}
                  </span>
                )}
              </div>
              <div
                className={
                  arrLayout === 'vertical'
                    ? 'flex flex-col gap-1.5'
                    : arrLayout === 'grid'
                      ? 'grid gap-1.5'
                      : 'flex flex-row gap-1.5 overflow-x-auto pb-1'
                }
                style={
                  arrLayout === 'grid'
                    ? { gridTemplateColumns: `repeat(${arrCols}, minmax(0, 1fr))` }
                    : undefined
                }
              >
                {Array.from({ length: len }, (_, i) => (
                  <div
                    key={i}
                    className={`flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-1.5 py-1 ${
                      arrLayout === 'horizontal' ? 'min-w-[68px] shrink-0' : ''
                    }`}
                  >
                    <span className="font-mono text-[10px] text-slate-400 shrink-0 tabular-nums">
                      [{i}]
                    </span>
                    <input
                      type="text"
                      disabled={!isEnabled}
                      value={vals[i] ?? ''}
                      onChange={(e) => onArrayCellChange(comp.name, i, e.target.value)}
                      placeholder={getArrayCellPlaceholder(comp, i)}
                      className="w-full bg-transparent text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none tabular-nums"
                    />
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {comp.kind === 'ArrayOutput' && (() => {
          const len = getEffectiveArrayLength(comp);
          const arrLayout = comp.arrayLayout || 'horizontal';
          const arrCols = Math.max(1, Math.min(6, comp.arrayCols || 2));
          const outVals = live.outputArrays[comp.name] || [];
          return (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                {displayText}
              </div>
              <div
                className={
                  arrLayout === 'vertical'
                    ? 'flex flex-col gap-1.5'
                    : arrLayout === 'grid'
                      ? 'grid gap-1.5'
                      : 'flex flex-row gap-1.5 overflow-x-auto pb-1'
                }
                style={
                  arrLayout === 'grid'
                    ? { gridTemplateColumns: `repeat(${arrCols}, minmax(0, 1fr))` }
                    : undefined
                }
              >
                {Array.from({ length: outVals.length > 0 ? outVals.length : len }, (_, i) => (
                  <div
                    key={i}
                    className={`rounded-lg border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30 px-2 py-1.5 font-mono text-[11px] text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-1.5 tabular-nums ${
                      arrLayout === 'horizontal' ? 'min-w-[64px] shrink-0' : ''
                    }`}
                  >
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-500">[{i}]</span>
                    <span className="font-bold truncate">{outVals[i] ?? '—'}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {comp.kind === 'MatrixInput' && (() => {
          const { rows, cols } = getEffectiveMatrixDims(comp);
          const gridVals = live.matrixValues[comp.name] || [];
          return (
            <div className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                <span className="truncate">{displayText}</span>
                {isEdit && (
                  <span className="font-mono text-[10px] text-slate-400 tabular-nums shrink-0">
                    {rows}×{cols}
                  </span>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-separate border-spacing-1">
                  <thead>
                    <tr>
                      <th className="w-5 text-[9px] font-mono text-slate-400" />
                      {Array.from({ length: cols }, (_, c) => (
                        <th key={c} className="text-[9px] font-mono text-slate-400 font-medium tabular-nums">
                          c{c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: rows }, (_, r) => (
                      <tr key={r}>
                        <td className="text-[9px] font-mono text-slate-400 pr-1 tabular-nums">r{r}</td>
                        {Array.from({ length: cols }, (_, c) => (
                          <td key={c}>
                            <input
                              type="text"
                              disabled={!isEnabled}
                              value={gridVals[r]?.[c] ?? ''}
                              onChange={(e) => onMatrixCellChange(comp.name, r, c, e.target.value)}
                              placeholder={getMatrixCellPlaceholder(comp, r, c)}
                              className="w-full min-w-[40px] px-1.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono text-center text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 tabular-nums"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}

        {comp.kind === 'MatrixOutput' && (() => {
          const outMat = live.outputMatrices[comp.name];
          const dims = outMat?.length
            ? { rows: outMat.length, cols: outMat[0]?.length || 0 }
            : getEffectiveMatrixDims(comp);
          return (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                {displayText}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-separate border-spacing-1">
                  <tbody>
                    {Array.from({ length: dims.rows }, (_, r) => (
                      <tr key={r}>
                        {Array.from({ length: dims.cols }, (_, c) => (
                          <td
                            key={c}
                            className="rounded-md border border-cyan-200 dark:border-cyan-900/70 bg-cyan-50/70 dark:bg-cyan-950/30 px-2 py-1 text-center font-mono text-xs font-bold text-cyan-900 dark:text-cyan-200 tabular-nums"
                          >
                            {outMat?.[r]?.[c] ?? '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}
      </div>
    );
  };

  return (
    <div className="relative flex-1 min-h-full flex flex-col">
      <div
        onDragOver={isEdit ? (e) => e.preventDefault() : undefined}
        onDrop={
          isEdit
            ? (e) => {
                e.preventDefault();
                onDropInsideContainer?.(null);
              }
            : undefined
        }
        className={`flex-1 min-h-full ${rootLayoutClass} ${floatingButtons.length ? 'pb-14' : ''}`}
        style={
          arrangement === 'grid'
            ? { gridTemplateColumns: `repeat(${Math.max(1, gridCols)}, minmax(0, 1fr))` }
            : undefined
        }
      >
        {components.map((comp, idx) => renderNode(comp, null, idx))}

        {live.exceptionText && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-3 py-2 text-[11px] text-rose-800 dark:text-rose-200 font-mono">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span className="break-words">{live.exceptionText}</span>
          </div>
        )}
      </div>

      {/* Live Toast Overlay */}
      {live.toastText && (
        <div className="sticky bottom-2 mt-2 mx-auto max-w-xs rounded-xl bg-slate-900 text-white px-3 py-2 text-[11px] font-semibold shadow-lg flex items-center justify-between gap-2 z-20">
          <span className="truncate">{live.toastText}</span>
          {onDismissToast && (
            <button
              type="button"
              onClick={onDismissToast}
              className="text-slate-400 hover:text-white shrink-0"
              aria-label="Dismiss toast"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Corner Floating Action Buttons in Preview / Mobile Mode */}
      {!isEdit && floatingButtons.length > 0 && (
        <div className="sticky bottom-3 flex justify-end pointer-events-none z-20">
          <div className="flex flex-col gap-2 pointer-events-auto">
            {floatingButtons.map((fab) => {
              const ov = live.overrides[fab.name];
              if ((ov?.visible ?? fab.visible) === false) return null;
              return (
                <button
                  key={fab.id}
                  type="button"
                  onClick={() => onButtonClick(fab.name)}
                  className="h-12 px-4 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-lg inline-flex items-center gap-1.5"
                  style={{
                    ...(fab.bgColor ? { backgroundColor: fab.bgColor } : {}),
                    ...(fab.textColor ? { color: fab.textColor } : {}),
                  }}
                >
                  {fab.faIcon ? (
                    <i className={fab.faIcon} aria-hidden="true" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                  <span>{ov?.text ?? fab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Open Modal Overlays */}
      {openModalItems.map((m) => (
        <div
          key={m.id}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          onClick={() => onCloseModal?.(m.name)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                {m.modalTitle || m.label}
              </h4>
              <button
                type="button"
                onClick={() => onCloseModal?.(m.name)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {m.modalBody || 'This modal was opened by the ASAN UIE app.'}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onCloseModal?.(m.name)}
                className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
