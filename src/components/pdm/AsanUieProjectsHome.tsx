import React, { useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Download,
  FolderOpen,
  LayoutGrid,
  MoveHorizontal,
  MoveVertical,
  Plus,
  RefreshCw,
  Settings2,
  Smartphone,
  Timer as TimerIcon,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ACTION_META,
  flattenComponents,
  LANGUAGE_META,
  type UieActionMode,
  type UieArrangement,
  type UieLanguage,
} from '../../lib/pdm/asanUieRuntime';
import {
  findPackageVersionConflict,
  makePackageSlug,
  suggestNextVersion,
  type SavedUieApp,
} from '../../lib/pdm/asanUieStorage';

export interface ProjectSpecsDraft {
  name: string;
  packageName: string;
  version: string;
  description: string;
  language: UieLanguage;
  arrangement: UieArrangement;
  gridCols: number;
  actionMode: UieActionMode;
  timerIntervalMs: number;
  timerEnabled: boolean;
}

interface AsanUieProjectsHomeProps {
  savedApps: SavedUieApp[];
  notice: { kind: 'ok' | 'error'; text: string } | null;
  onDismissNotice: () => void;
  onCreateApp: (draft: ProjectSpecsDraft) => void;
  onUpdateAppSpecs: (appId: string, draft: ProjectSpecsDraft) => void;
  onDuplicateApp: (source: SavedUieApp, draft: ProjectSpecsDraft) => void;
  onOpenApp: (app: SavedUieApp) => void;
  onExportXml: (app: SavedUieApp) => void;
  onImportXmlClick: () => void;
  onDeleteApp: (appId: string) => void;
  onOpenDemoApp: () => void;
}

const DEFAULT_DRAFT: ProjectSpecsDraft = {
  name: '',
  packageName: '',
  version: '1.0.0',
  description: '',
  language: 'java',
  arrangement: 'vertical',
  gridCols: 2,
  actionMode: 'arrayStats',
  timerIntervalMs: 2000,
  timerEnabled: false,
};

export const ProjectSpecsModal: React.FC<{
  title: string;
  submitLabel: string;
  initial: ProjectSpecsDraft;
  existingApps?: SavedUieApp[];
  excludeAppId?: string;
  onClose: () => void;
  onSubmit: (draft: ProjectSpecsDraft) => void;
  onResetRuntime?: () => void;
}> = ({
  title,
  submitLabel,
  initial,
  existingApps = [],
  excludeAppId,
  onClose,
  onSubmit,
  onResetRuntime,
}) => {
  const [draft, setDraft] = useState<ProjectSpecsDraft>(initial);
  const [pkgTouched, setPkgTouched] = useState(Boolean(initial.packageName));

  const update = <K extends keyof ProjectSpecsDraft>(k: K, v: ProjectSpecsDraft[K]) => {
    setDraft((prev) => ({ ...prev, [k]: v }));
  };

  const resolvedPackage = draft.packageName.trim() || makePackageSlug(draft.name.trim() || 'Untitled ASAN App');
  const resolvedVersion = draft.version.trim() || '1.0.0';
  const conflictApp = findPackageVersionConflict(
    existingApps,
    resolvedPackage,
    resolvedVersion,
    excludeAppId
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (conflictApp) return;
    const cleanName = draft.name.trim() || 'Untitled ASAN App';
    onSubmit({
      ...draft,
      name: cleanName,
      packageName: draft.packageName.trim() || makePackageSlug(cleanName),
      version: resolvedVersion,
      timerIntervalMs: Math.max(500, Math.min(30000, Number(draft.timerIntervalMs) || 2000)),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure app specifications, root layout, default action, and timer.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-semibold text-slate-500 mb-1">App Name</label>
            <input
              required
              value={draft.name}
              placeholder="Marks & Matrix Lab"
              onChange={(e) => {
                const v = e.target.value;
                update('name', v);
                if (!pkgTouched) update('packageName', makePackageSlug(v));
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-medium"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold text-slate-500 mb-1">Version</label>
            <input
              value={draft.version}
              placeholder="1.0.0"
              onChange={(e) => update('version', e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-[10px] font-semibold text-slate-500 mb-1">Package Name</label>
            <input
              value={draft.packageName}
              placeholder="com.asan.marksapp"
              onChange={(e) => {
                setPkgTouched(true);
                update('packageName', e.target.value);
              }}
              className={`w-full px-3 py-2 rounded-lg border bg-transparent font-mono ${
                conflictApp
                  ? 'border-rose-500 focus:outline-none'
                  : 'border-slate-300 dark:border-slate-700'
              }`}
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold text-slate-500 mb-1">Target Language</label>
            <select
              value={draft.language}
              onChange={(e) => update('language', e.target.value as UieLanguage)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
            >
              {LANGUAGE_META.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label} ({l.ext})
                </option>
              ))}
            </select>
          </div>
        </div>

        {conflictApp && (
          <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-[11px] text-rose-700 dark:text-rose-300 flex items-start gap-2">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              <strong className="font-mono">{resolvedPackage}</strong> at version{' '}
              <strong className="font-mono">v{resolvedVersion}</strong> is already used by{' '}
              <strong>&ldquo;{conflictApp.name}&rdquo;</strong>. Change the package name or version to continue.
            </span>
          </div>
        )}

        <div className="text-xs">
          <label className="block text-[10px] font-semibold text-slate-500 mb-1">Description</label>
          <textarea
            rows={2}
            value={draft.description}
            placeholder="Brief description of what this mobile app does..."
            onChange={(e) => update('description', e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
          />
        </div>

        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3 text-xs">
          <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200">
            Workspace Defaults & Runtime Controls
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-950">
              {(
                [
                  ['vertical', 'Col', MoveVertical],
                  ['horizontal', 'Row', MoveHorizontal],
                  ['grid', 'Grid', LayoutGrid],
                ] as Array<[UieArrangement, string, React.ComponentType<{ className?: string }>]>
              ).map(([id, lbl, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => update('arrangement', id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-semibold ${
                    draft.arrangement === id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {lbl}
                </button>
              ))}
            </div>

            {draft.arrangement === 'grid' && (
              <select
                value={draft.gridCols}
                onChange={(e) => update('gridCols', Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
              >
                <option value={2}>2 cols</option>
                <option value={3}>3 cols</option>
                <option value={4}>4 cols</option>
              </select>
            )}

            <select
              value={draft.actionMode}
              onChange={(e) => update('actionMode', e.target.value as UieActionMode)}
              className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {ACTION_META.map((a) => (
                <option key={a.id} value={a.id}>
                  Action: {a.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-3 py-2.5">
            <div className="inline-flex items-center gap-2">
              <TimerIcon className="w-4 h-4 text-cyan-600" />
              <input
                type="number"
                min={500}
                max={30000}
                step={250}
                value={draft.timerIntervalMs}
                onChange={(e) =>
                  update('timerIntervalMs', Math.max(500, Number(e.target.value) || 2000))
                }
                aria-label="Timer interval in milliseconds"
                className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px] tabular-nums"
              />
              <span className="text-[11px] text-slate-500">ms</span>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer ml-2">
                <input
                  type="checkbox"
                  checked={draft.timerEnabled}
                  onChange={(e) => update('timerEnabled', e.target.checked)}
                />
                Enable useTimer
              </label>
            </div>
            {onResetRuntime && (
              <button
                type="button"
                onClick={onResetRuntime}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-[11px]"
              >
                <RefreshCw className="w-3 h-3" /> Reset Runtime
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={Boolean(conflictApp)}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold"
          >
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
};

export const AsanUieProjectsHome: React.FC<AsanUieProjectsHomeProps> = ({
  savedApps,
  notice,
  onDismissNotice,
  onCreateApp,
  onUpdateAppSpecs,
  onDuplicateApp,
  onOpenApp,
  onExportXml,
  onImportXmlClick,
  onDeleteApp,
  onOpenDemoApp,
}) => {
  const [createOpen, setCreateOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<SavedUieApp | null>(null);
  const [duplicatingApp, setDuplicatingApp] = useState<SavedUieApp | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const getSuggestedDuplicateVersion = (app: SavedUieApp): string => {
    let ver = suggestNextVersion(app.version);
    let guard = 0;
    while (findPackageVersionConflict(savedApps, app.packageName, ver) && guard < 100) {
      ver = suggestNextVersion(ver);
      guard += 1;
    }
    return ver;
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-blue-600" />
            ASAN UIE · Projects Home
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Create standalone multi-page apps with package specifications, reactive <code className="font-mono">Link</code> bindings, <code className="font-mono">asan.redirect</code>, localStorage saving, and XML sharing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={onImportXmlClick}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-semibold"
          >
            <Upload className="w-3.5 h-3.5" /> Import XML
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> New App
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-xl px-3.5 py-2 text-xs font-medium flex items-center justify-between gap-2 border ${
            notice.kind === 'ok'
              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={onDismissNotice} className="opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {savedApps.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-cyan-400 flex items-center justify-center">
            <FolderOpen className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Start your first ASAN UIE workspace
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Create a blank app with custom package specs, open the starter Marks &amp; Matrix Lab, or import a shared <code className="font-mono">.asan.xml</code> file.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Create New App
            </button>
            <button
              type="button"
              onClick={onOpenDemoApp}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
            >
              <Smartphone className="w-3.5 h-3.5" /> Open Starter Demo
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {savedApps.map((app) => {
            const totalWidgets = app.pages.reduce(
              (acc, p) => acc + flattenComponents(p.components).length,
              0
            );
            return (
              <div
                key={app.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3 hover:border-blue-400 transition"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {app.name}
                      </h3>
                      <div className="text-[11px] font-mono text-slate-500 truncate">
                        {app.packageName} · v{app.version}
                      </div>
                    </div>
                    <span className="shrink-0 text-[10px] font-mono font-bold uppercase text-blue-600 dark:text-cyan-400">
                      {app.language}
                    </span>
                  </div>
                  {app.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                      {app.description}
                    </p>
                  )}
                  <div className="text-[10px] font-mono text-slate-500 tabular-nums">
                    {app.pages.length} page{app.pages.length === 1 ? '' : 's'} · {totalWidgets} widgets · {app.links?.length || 0} links · {app.arrangement}
                  </div>
                </div>

                {confirmDeleteId === app.id ? (
                  <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteApp(app.id);
                        setConfirmDeleteId(null);
                      }}
                      className="px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 text-[11px]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => onOpenApp(app)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold"
                    >
                      Open Workspace
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setDuplicatingApp(app)}
                        title="Duplicate / create a copy"
                        className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-blue-600 dark:text-cyan-400"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingApp(app)}
                        title="Edit app specs & settings"
                        className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                      >
                        <Settings2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onExportXml(app)}
                        title="Export XML"
                        className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(app.id)}
                        title="Delete app"
                        className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {createOpen && (
        <ProjectSpecsModal
          title="Create New ASAN UIE App"
          submitLabel="Create & Open Workspace"
          initial={DEFAULT_DRAFT}
          existingApps={savedApps}
          onClose={() => setCreateOpen(false)}
          onSubmit={(draft) => {
            setCreateOpen(false);
            onCreateApp(draft);
          }}
        />
      )}

      {editingApp && (
        <ProjectSpecsModal
          title={`App Specs — ${editingApp.name}`}
          submitLabel="Save Specs"
          existingApps={savedApps}
          excludeAppId={editingApp.id}
          initial={{
            name: editingApp.name,
            packageName: editingApp.packageName,
            version: editingApp.version,
            description: editingApp.description,
            language: editingApp.language,
            arrangement: editingApp.arrangement,
            gridCols: editingApp.gridCols,
            actionMode: editingApp.actionMode,
            timerIntervalMs: editingApp.timerIntervalMs,
            timerEnabled: Boolean(editingApp.timerEnabled),
          }}
          onClose={() => setEditingApp(null)}
          onSubmit={(draft) => {
            const id = editingApp.id;
            setEditingApp(null);
            onUpdateAppSpecs(id, draft);
          }}
        />
      )}

      {duplicatingApp && (
        <ProjectSpecsModal
          title={`Duplicate App — ${duplicatingApp.name}`}
          submitLabel="Create Copy"
          existingApps={savedApps}
          initial={{
            name: `${duplicatingApp.name} (Copy)`,
            packageName: duplicatingApp.packageName,
            version: getSuggestedDuplicateVersion(duplicatingApp),
            description: duplicatingApp.description,
            language: duplicatingApp.language,
            arrangement: duplicatingApp.arrangement,
            gridCols: duplicatingApp.gridCols,
            actionMode: duplicatingApp.actionMode,
            timerIntervalMs: duplicatingApp.timerIntervalMs,
            timerEnabled: Boolean(duplicatingApp.timerEnabled),
          }}
          onClose={() => setDuplicatingApp(null)}
          onSubmit={(draft) => {
            const src = duplicatingApp;
            setDuplicatingApp(null);
            onDuplicateApp(src, draft);
          }}
        />
      )}
    </div>
  );
};
