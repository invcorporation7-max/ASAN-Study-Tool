import React, { useState } from 'react';
import { Link2, Plus, Trash2 } from 'lucide-react';
import type {
  UieComponentItem,
  UieLinkDirection,
  UieLinkProp,
  UieLinkVarType,
  UieLiveState,
  UieVarLink,
} from '../../lib/pdm/asanUieRuntime';

const VAR_TYPES: UieLinkVarType[] = [
  'String',
  'int',
  'double',
  'boolean',
  'int[]',
  'double[]',
  'String[]',
];

const LINK_PROPS: UieLinkProp[] = [
  'value',
  'text',
  'label',
  'options',
  'data',
  'visible',
  'enabled',
  'textColor',
  'bgColor',
];

interface AsanUieLinksPanelProps {
  links: UieVarLink[];
  allComponents: UieComponentItem[];
  live: UieLiveState;
  onAddLink: (link: UieVarLink) => void;
  onUpdateLink: (id: string, patch: Partial<UieVarLink>) => void;
  onDeleteLink: (id: string) => void;
  onSetLiveVar: (varName: string, rawValue: string) => void;
}

export const AsanUieLinksPanel: React.FC<AsanUieLinksPanelProps> = ({
  links,
  allComponents,
  live,
  onAddLink,
  onUpdateLink,
  onDeleteLink,
  onSetLiveVar,
}) => {
  const [varName, setVarName] = useState('myVar');
  const [varType, setVarType] = useState<UieLinkVarType>('String');
  const [initialValue, setInitialValue] = useState('Hello ASAN');
  const [componentName, setComponentName] = useState(allComponents[0]?.name || 'headingLbl');
  const [property, setProperty] = useState<UieLinkProp>('text');
  const [direction, setDirection] = useState<UieLinkDirection>('two-way');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = varName.trim().replace(/[^a-zA-Z0-9_]/g, '');
    if (!cleanName || !componentName) return;
    onAddLink({
      id: `lnk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      varName: cleanName,
      varType,
      initialValue,
      componentName,
      property,
      direction,
    });
    setVarName('var' + (links.length + 1));
  };

  const generatedSnippet =
    links.length === 0
      ? '// Add a binding above to generate asan.link.Link code'
      : [
          'Link link = new Link();',
          ...links.map(
            (l) =>
              `link.bind("${l.varName}", "${l.componentName}", "${l.property}"); // ${l.varType} (${l.direction})`
          ),
        ].join('\n');

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Link2 className="w-4 h-4 text-blue-600" />
            Reactive Data Bindings (<code className="font-mono">asan.link.Link</code>)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Link primitive types, <code className="font-mono">String</code>, or arrays directly to any UI component property. Changing a linked input updates its variable; changing a variable immediately updates all linked outputs.
          </p>
        </div>

        <form onSubmit={handleAdd} className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs items-end">
          <div>
            <label className="block text-[10px] text-slate-500 mb-1">Var Name</label>
            <input
              value={varName}
              onChange={(e) => setVarName(e.target.value)}
              placeholder="marksArr"
              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
            />
          </div>
          <div>
            <label className="block text-[10px] text-slate-500 mb-1">Data Type</label>
            <select
              value={varType}
              onChange={(e) => setVarType(e.target.value as UieLinkVarType)}
              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            >
              {VAR_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] text-slate-500 mb-1">Component</label>
            <select
              value={componentName}
              onChange={(e) => setComponentName(e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            >
              {allComponents.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name} ({c.kind})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] text-slate-500 mb-1">Property</label>
            <select
              value={property}
              onChange={(e) => setProperty(e.target.value as UieLinkProp)}
              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            >
              {LINK_PROPS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] text-slate-500 mb-1">Direction</label>
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value as UieLinkDirection)}
              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="two-way">Two-way</option>
              <option value="input">UI → Var</option>
              <option value="output">Var → UI</option>
            </select>
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> Bind
          </button>

          <div className="col-span-2 sm:col-span-6">
            <label className="block text-[10px] text-slate-500 mb-1">
              Initial / Live Value (CSV for arrays like <code className="font-mono">82, 91, 76, 95</code>)
            </label>
            <input
              value={initialValue}
              onChange={(e) => setInitialValue(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
            />
          </div>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
        <div className="text-xs font-bold text-slate-900 dark:text-white">
          Active Variable Bindings ({links.length})
        </div>
        {links.length === 0 ? (
          <div className="text-xs text-slate-500 py-4 text-center">
            No bindings yet. Add one above to link variables with UI components.
          </div>
        ) : (
          <div className="space-y-2">
            {links.map((l) => {
              const liveVal = live.linkedVars?.[l.varName] ?? l.initialValue ?? '';
              return (
                <div
                  key={l.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 flex flex-wrap items-center gap-2 text-xs"
                >
                  <div className="min-w-[140px]">
                    <div className="font-mono font-bold text-blue-700 dark:text-cyan-400">
                      {l.varType} {l.varName}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500">
                      ↔ {l.componentName}.{l.property} ({l.direction})
                    </div>
                  </div>
                  <input
                    value={liveVal}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      onUpdateLink(l.id, { initialValue: nextVal });
                      onSetLiveVar(l.varName, nextVal);
                    }}
                    placeholder="Edit value to update linked UI live..."
                    className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => onDeleteLink(l.id)}
                    title="Delete binding"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
        <div className="text-xs font-bold text-slate-900 dark:text-white">
          Generated <code className="font-mono">asan.link.Link</code> Code
        </div>
        <pre className="rounded-xl bg-slate-950 text-cyan-200 p-3 text-[11px] font-mono overflow-x-auto leading-relaxed">
          <code>{generatedSnippet}</code>
        </pre>
      </div>
    </div>
  );
};
