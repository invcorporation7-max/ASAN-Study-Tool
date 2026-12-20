import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Eye,
  EyeOff,
  FlaskConical,
  Layers,
  Lock,
  Pencil,
  Scale,
  Search,
  Trash2,
  Type,
  Unlock,
  Waypoints,
  X,
  Zap,
} from 'lucide-react';
import type { BoardElement, ConnectorElement, ShapeElement, TextElement } from '../types/board';

interface Props {
  elements: BoardElement[];
  selectedIds: string[];
  onSelectIds: (ids: string[]) => void;
  onUpdateElement: (el: BoardElement) => void;
  onReorderElement: (id: string, dir: 'up' | 'down' | 'front' | 'back') => void;
  onDeleteIds: (ids: string[]) => void;
  onDuplicateIds: (ids: string[]) => void;
  onBatchVisibility: (ids: string[], visible: boolean) => void;
  onBatchLock: (ids: string[], locked: boolean) => void;
}

type KindFilter = 'all' | 'shape' | 'connector' | 'text';

function getDisplayName(el: BoardElement): string {
  if (el.type === 'shape') {
    return el.title || el.shapeId || 'Component';
  }
  if (el.type === 'connector') {
    const kindLabel =
      el.connectorKind === 'wire'
        ? 'Wire'
        : el.connectorKind === 'string'
        ? 'String'
        : el.connectorKind === 'spring'
        ? 'Spring'
        : 'Glass Tube';
    return el.label?.trim() ? `${kindLabel}: ${el.label}` : `${kindLabel} Connector`;
  }
  if (el.type === 'text') {
    return el.content?.trim() || 'Text Label';
  }
  if ('title' in el && typeof el.title === 'string' && el.title.trim()) {
    return el.title;
  }
  return el.type;
}

function getKindMeta(el: BoardElement): { icon: React.ReactNode; sub: string; badgeCls: string } {
  if (el.type === 'shape') {
    const sh = el as ShapeElement;
    if (sh.category === 'chemistry' || sh.shapeId.startsWith('chem-')) {
      return {
        icon: <FlaskConical className="w-3 h-3 text-teal-600" />,
        sub: 'Chemistry',
        badgeCls: 'bg-teal-50 text-teal-700 border-teal-200',
      };
    }
    if (sh.category === 'circuits' || sh.shapeId.startsWith('elec-')) {
      return {
        icon: <Zap className="w-3 h-3 text-amber-600" />,
        sub: 'Circuit',
        badgeCls: 'bg-amber-50 text-amber-700 border-amber-200',
      };
    }
    return {
      icon: <Scale className="w-3 h-3 text-blue-600" />,
      sub: 'Mechanics',
      badgeCls: 'bg-blue-50 text-blue-700 border-blue-200',
    };
  }
  if (el.type === 'connector') {
    const cn = el as ConnectorElement;
    return {
      icon: <Waypoints className="w-3 h-3 text-indigo-600" />,
      sub: cn.connectorKind === 'tube' ? 'Tube' : cn.connectorKind,
      badgeCls: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    };
  }
  if (el.type === 'text') {
    return {
      icon: <Type className="w-3 h-3 text-violet-600" />,
      sub: 'Label',
      badgeCls: 'bg-violet-50 text-violet-700 border-violet-200',
    };
  }
  return {
    icon: <Layers className="w-3 h-3 text-slate-600" />,
    sub: el.type,
    badgeCls: 'bg-slate-100 text-slate-700 border-slate-200',
  };
}

export const EnclosureSelectionPane: React.FC<Props> = ({
  elements,
  selectedIds,
  onSelectIds,
  onUpdateElement,
  onReorderElement,
  onDeleteIds,
  onDuplicateIds,
  onBatchVisibility,
  onBatchLock,
}) => {
  const [filter, setFilter] = useState<KindFilter>('all');
  const [query, setQuery] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  // Render topmost layers first (PowerPoint Selection Pane order)
  const stacked = useMemo(() => [...elements].reverse(), [elements]);

  const counts = useMemo(
    () => ({
      all: elements.length,
      shape: elements.filter((e) => e.type === 'shape').length,
      connector: elements.filter((e) => e.type === 'connector').length,
      text: elements.filter((e) => e.type === 'text').length,
    }),
    [elements]
  );

  const visibleList = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stacked.filter((el) => {
      if (filter !== 'all' && el.type !== filter) return false;
      if (!q) return true;
      const name = getDisplayName(el).toLowerCase();
      return name.includes(q) || el.id.toLowerCase().includes(q);
    });
  }, [stacked, filter, query]);

  const hiddenCount = useMemo(
    () => elements.filter((e) => e.visible === false).length,
    [elements]
  );

  const startRename = (el: BoardElement) => {
    setRenamingId(el.id);
    if (el.type === 'shape') setRenameText(el.title || '');
    else if (el.type === 'connector') setRenameText(el.label || '');
    else if (el.type === 'text') setRenameText((el as TextElement).content || '');
    else setRenameText(getDisplayName(el));
  };

  const commitRename = (el: BoardElement) => {
    const val = renameText.trim();
    if (el.type === 'shape') {
      if (val) onUpdateElement({ ...el, title: val });
    } else if (el.type === 'connector') {
      onUpdateElement({ ...el, label: val || undefined });
    } else if (el.type === 'text') {
      if (val) onUpdateElement({ ...el, content: val });
    }
    setRenamingId(null);
  };

  const toggleSelectRow = (elId: string, additive: boolean) => {
    if (additive) {
      if (selectedIds.includes(elId)) {
        onSelectIds(selectedIds.filter((id) => id !== elId));
      } else {
        onSelectIds([...selectedIds, elId]);
      }
    } else {
      onSelectIds([elId]);
    }
  };

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allFilteredSelected =
    visibleList.length > 0 && visibleList.every((el) => selectedSet.has(el.id));

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Header Controls */}
      <div className="pb-2 border-b border-slate-200 space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            Selection Pane ({elements.length})
          </span>
          <div className="flex items-center gap-1">
            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={() =>
                  onBatchVisibility(
                    elements.map((e) => e.id),
                    true
                  )
                }
                className="px-1.5 py-0.5 rounded bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-[10px] font-semibold"
                title="Show all hidden elements"
              >
                Show All ({hiddenCount})
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (allFilteredSelected) {
                  onSelectIds([]);
                } else {
                  onSelectIds(visibleList.map((e) => e.id));
                }
              }}
              className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-semibold"
            >
              {allFilteredSelected ? 'None' : 'Select All'}
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter layers, connectors, labels..."
            className="w-full h-7 pl-6 pr-6 rounded-md border border-slate-200 bg-slate-50 focus:bg-white text-[11px] outline-none focus:border-blue-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Type Filter Chips */}
        <div className="grid grid-cols-4 gap-1">
          {(
            [
              { id: 'all', label: `All (${counts.all})` },
              { id: 'shape', label: `Nodes (${counts.shape})` },
              { id: 'connector', label: `Links (${counts.connector})` },
              { id: 'text', label: `Text (${counts.text})` },
            ] as Array<{ id: KindFilter; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`py-1 px-1 rounded text-[9.5px] font-semibold truncate border transition-colors ${
                filter === t.id
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Layer Stack List */}
      <div className="flex-1 overflow-y-auto py-2 space-y-1 min-h-0">
        {visibleList.length === 0 ? (
          <div className="py-8 text-center text-[11px] text-slate-400">
            {elements.length === 0
              ? 'No items in drawing yet.'
              : 'No items match current filter.'}
          </div>
        ) : (
          visibleList.map((el) => {
            const isSel = selectedSet.has(el.id);
            const isHidden = el.visible === false;
            const meta = getKindMeta(el);
            const displayName = getDisplayName(el);
            const isRenaming = renamingId === el.id;

            return (
              <div
                key={el.id}
                onClick={(e) => {
                  if (isRenaming) return;
                  toggleSelectRow(el.id, e.shiftKey || e.metaKey || e.ctrlKey);
                }}
                onDoubleClick={() => startRename(el)}
                className={`group rounded-lg border px-1.5 py-1.5 flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isSel
                    ? 'border-blue-500 bg-blue-50/90 shadow-2xs'
                    : 'border-slate-200/80 bg-white hover:bg-slate-50'
                } ${isHidden ? 'opacity-55' : ''}`}
              >
                {/* Multi-select checkbox */}
                <input
                  type="checkbox"
                  checked={isSel}
                  onClick={(e) => e.stopPropagation()}
                  onChange={() => toggleSelectRow(el.id, true)}
                  aria-label={`Select ${displayName}`}
                  className="w-3.5 h-3.5 rounded accent-blue-600 shrink-0 cursor-pointer"
                />

                {/* Icon */}
                <span className="w-5 h-5 rounded bg-slate-100 flex items-center justify-center shrink-0">
                  {meta.icon}
                </span>

                {/* Name or Inline Rename */}
                <div className="flex-1 min-w-0">
                  {isRenaming ? (
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <input
                        autoFocus
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename(el);
                          if (e.key === 'Escape') setRenamingId(null);
                        }}
                        onBlur={() => commitRename(el)}
                        className="w-full px-1 py-0.5 text-[11px] bg-white border border-blue-500 rounded outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => commitRename(el)}
                        className="p-0.5 text-emerald-600 hover:bg-emerald-50 rounded"
                      >
                        <Check className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="text-[11px] font-semibold text-slate-800 truncate leading-tight">
                        {displayName}
                      </div>
                      <div className="flex items-center gap-1 mt-0.5">
                        <span
                          className={`text-[9px] font-semibold px-1 py-0 rounded border ${meta.badgeCls}`}
                        >
                          {meta.sub}
                        </span>
                        {el.locked && (
                          <span className="text-[9px] font-semibold text-amber-700 bg-amber-50 px-1 rounded border border-amber-200">
                            Locked
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {/* Row Quick Actions */}
                {!isRenaming && (
                  <div
                    className="flex items-center gap-0.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => startRename(el)}
                      title="Rename"
                      className="p-1 rounded hover:bg-slate-200 text-slate-400 hover:text-slate-700 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onReorderElement(el.id, 'up')}
                      title="Bring Forward"
                      className="p-1 rounded hover:bg-slate-200 text-slate-400 hover:text-slate-700 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onReorderElement(el.id, 'down')}
                      title="Send Backward"
                      className="p-1 rounded hover:bg-slate-200 text-slate-400 hover:text-slate-700 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateElement({ ...el, visible: el.visible === false ? true : false })
                      }
                      title={isHidden ? 'Show element' : 'Hide element'}
                      className={`p-1 rounded hover:bg-slate-200 ${
                        isHidden ? 'text-rose-500' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateElement({ ...el, locked: !el.locked })}
                      title={el.locked ? 'Unlock element' : 'Lock element'}
                      className={`p-1 rounded hover:bg-slate-200 ${
                        el.locked ? 'text-amber-600' : 'text-slate-400 hover:text-slate-700'
                      }`}
                    >
                      {el.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteIds([el.id])}
                      title="Delete element"
                      className="p-1 rounded hover:bg-red-100 text-slate-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Batch Action Bar */}
      {selectedIds.length > 0 && (
        <div className="pt-2 border-t border-slate-200 shrink-0 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-bold text-slate-600 px-0.5">
            <span>{selectedIds.length} selected</span>
            <button
              type="button"
              onClick={() => onSelectIds([])}
              className="text-blue-600 hover:underline font-semibold"
            >
              Clear
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() => onBatchVisibility(selectedIds, true)}
              className="py-1 px-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[10px] font-semibold inline-flex items-center justify-center gap-1"
            >
              <Eye className="w-3 h-3 text-slate-600" />
              Show
            </button>
            <button
              type="button"
              onClick={() => onBatchVisibility(selectedIds, false)}
              className="py-1 px-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[10px] font-semibold inline-flex items-center justify-center gap-1"
            >
              <EyeOff className="w-3 h-3 text-slate-600" />
              Hide
            </button>
            <button
              type="button"
              onClick={() => onDuplicateIds(selectedIds)}
              className="py-1 px-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[10px] font-semibold inline-flex items-center justify-center gap-1"
            >
              <Copy className="w-3 h-3 text-slate-600" />
              Duplicate
            </button>
            <button
              type="button"
              onClick={() => onBatchLock(selectedIds, true)}
              className="py-1 px-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[10px] font-semibold inline-flex items-center justify-center gap-1"
            >
              <Lock className="w-3 h-3 text-amber-600" />
              Lock
            </button>
            <button
              type="button"
              onClick={() => onBatchLock(selectedIds, false)}
              className="py-1 px-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[10px] font-semibold inline-flex items-center justify-center gap-1"
            >
              <Unlock className="w-3 h-3 text-slate-600" />
              Unlock
            </button>
            <button
              type="button"
              onClick={() => onDeleteIds(selectedIds)}
              className="py-1 px-1.5 rounded border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[10px] font-bold inline-flex items-center justify-center gap-1"
            >
              <Trash2 className="w-3 h-3" />
              Delete
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
