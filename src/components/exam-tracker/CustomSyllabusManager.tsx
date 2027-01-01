import React, { useMemo, useState } from 'react';
import { BookOpen, Code2, Plus, Trash2, X, Layers, Check } from 'lucide-react';
import {
  BUILTIN_SYLLABUS_PACKAGES,
  SYLLABUS_STANDARD_LABELS,
  type CustomOptionsState,
  type SyllabusStandard,
  type UserSyllabusPackage,
} from './types';

interface CustomSyllabusManagerProps {
  open: boolean;
  options: CustomOptionsState;
  onUpdateOptions: (next: CustomOptionsState) => void;
  onClose: () => void;
  onSelectPackage?: (pkgId: string) => void;
}

const STANDARD_OPTIONS: { value: SyllabusStandard; label: string }[] = [
  { value: 'CUSTOM', label: 'Custom User Syllabus' },
  { value: 'ISC', label: 'ISC' },
  { value: 'CBSE', label: 'CBSE' },
  { value: 'JEE_MAIN', label: 'JEE Main std' },
  { value: 'JEE_ADV', label: 'JEE Adv std' },
  { value: 'DEFAULT', label: 'Default Package' },
];

export const CustomSyllabusManager: React.FC<CustomSyllabusManagerProps> = ({
  open,
  options,
  onUpdateOptions,
  onClose,
  onSelectPackage,
}) => {
  const customPackages = options.customSyllabusPackages || [];
  const allPackages = useMemo(
    () => [...BUILTIN_SYLLABUS_PACKAGES, ...customPackages],
    [customPackages]
  );

  const [selectedId, setSelectedId] = useState<string>(
    customPackages[0]?.id || BUILTIN_SYLLABUS_PACKAGES[0].id
  );
  const [newPkgLabel, setNewPkgLabel] = useState('');
  const [newPkgStandard, setNewPkgStandard] = useState<SyllabusStandard>('ISC');
  const [newPkgClasses, setNewPkgClasses] = useState<'11' | '12' | '11,12'>('11');

  const [activeSubject, setActiveSubject] = useState('Mathematics');
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newModuleName, setNewModuleName] = useState('');
  const [chapterInputByModule, setChapterInputByModule] = useState<Record<string, string>>({});
  const [jsonMode, setJsonMode] = useState(false);
  const [jsonDraft, setJsonDraft] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!open) return null;

  const activePkg = allPackages.find((p) => p.id === selectedId) || allPackages[0];
  const isCustomPkg = customPackages.some((p) => p.id === activePkg.id);
  const subjectKeys = Object.keys(activePkg.subjects);
  const effectiveSubject = subjectKeys.includes(activeSubject)
    ? activeSubject
    : subjectKeys[0] || activeSubject;
  const moduleMap: Record<string, string[]> = activePkg.subjects[effectiveSubject] || {};

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2600);
  };

  const updateCustomPackage = (pkgId: string, updater: (p: UserSyllabusPackage) => UserSyllabusPackage) => {
    const next = customPackages.map((p) => (p.id === pkgId ? updater(p) : p));
    onUpdateOptions({ ...options, customSyllabusPackages: next });
  };

  const handleCreatePackage = () => {
    const label = newPkgLabel.trim();
    if (!label) return;
    const classLevels = newPkgClasses === '11,12' ? ['11', '12'] : [newPkgClasses];
    const created: UserSyllabusPackage = {
      id: `custom-pkg-${Date.now().toString(36)}`,
      label,
      standard: newPkgStandard,
      classLevels,
      subjects: {
        Mathematics: {
          Algebra: ['Complex Numbers', 'Quadratic Equations'],
          Trigonometry: ['Trigonometric Functions'],
        },
      },
    };
    onUpdateOptions({
      ...options,
      customSyllabusPackages: [...customPackages, created],
    });
    setSelectedId(created.id);
    setActiveSubject('Mathematics');
    setNewPkgLabel('');
    flashNotice(`Created custom package "${label}".`);
  };

  const handleCloneAsCustom = (source: UserSyllabusPackage) => {
    const created: UserSyllabusPackage = {
      id: `custom-pkg-${Date.now().toString(36)}`,
      label: `${source.label} (My Copy)`,
      standard: source.standard === 'DEFAULT' ? 'CUSTOM' : source.standard,
      classLevels: [...source.classLevels],
      subjects: JSON.parse(JSON.stringify(source.subjects)) as Record<string, Record<string, string[]>>,
    };
    onUpdateOptions({
      ...options,
      customSyllabusPackages: [...customPackages, created],
    });
    setSelectedId(created.id);
    flashNotice(`Cloned "${source.label}" into your editable custom packages.`);
  };

  const handleDeletePackage = (pkgId: string) => {
    const next = customPackages.filter((p) => p.id !== pkgId);
    onUpdateOptions({ ...options, customSyllabusPackages: next });
    setSelectedId(next[0]?.id || BUILTIN_SYLLABUS_PACKAGES[0].id);
  };

  const handleAddSubject = () => {
    if (!isCustomPkg || !newSubjectName.trim()) return;
    const s = newSubjectName.trim();
    updateCustomPackage(activePkg.id, (p) => ({
      ...p,
      subjects: {
        ...p.subjects,
        [s]: p.subjects[s] || {},
      },
    }));
    setActiveSubject(s);
    setNewSubjectName('');
  };

  const handleAddModule = () => {
    if (!isCustomPkg || !newModuleName.trim()) return;
    const mod = newModuleName.trim();
    updateCustomPackage(activePkg.id, (p) => ({
      ...p,
      subjects: {
        ...p.subjects,
        [effectiveSubject]: {
          ...(p.subjects[effectiveSubject] || {}),
          [mod]: p.subjects[effectiveSubject]?.[mod] || [],
        },
      },
    }));
    setNewModuleName('');
  };

  const handleDeleteModule = (mod: string) => {
    if (!isCustomPkg) return;
    updateCustomPackage(activePkg.id, (p) => {
      const nextMods = { ...(p.subjects[effectiveSubject] || {}) };
      delete nextMods[mod];
      return {
        ...p,
        subjects: { ...p.subjects, [effectiveSubject]: nextMods },
      };
    });
  };

  const handleAddChapters = (mod: string) => {
    if (!isCustomPkg) return;
    const raw = (chapterInputByModule[mod] || '').trim();
    if (!raw) return;
    const additions = raw
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    updateCustomPackage(activePkg.id, (p) => {
      const existing = p.subjects[effectiveSubject]?.[mod] || [];
      const merged = Array.from(new Set([...existing, ...additions]));
      return {
        ...p,
        subjects: {
          ...p.subjects,
          [effectiveSubject]: {
            ...(p.subjects[effectiveSubject] || {}),
            [mod]: merged,
          },
        },
      };
    });
    setChapterInputByModule((prev) => ({ ...prev, [mod]: '' }));
  };

  const handleRemoveChapter = (mod: string, ch: string) => {
    if (!isCustomPkg) return;
    updateCustomPackage(activePkg.id, (p) => ({
      ...p,
      subjects: {
        ...p.subjects,
        [effectiveSubject]: {
          ...(p.subjects[effectiveSubject] || {}),
          [mod]: (p.subjects[effectiveSubject]?.[mod] || []).filter((x) => x !== ch),
        },
      },
    }));
  };

  const openJsonEditor = () => {
    setJsonDraft(JSON.stringify(moduleMap, null, 2));
    setJsonError(null);
    setJsonMode(true);
  };

  const handleApplyJson = () => {
    if (!isCustomPkg) return;
    try {
      const parsed = JSON.parse(jsonDraft);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setJsonError('Root value must be an object: { "algebra": ["ch1", "ch2"], ... }');
        return;
      }
      const normalized: Record<string, string[]> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (!Array.isArray(v)) {
          setJsonError(`Module "${k}" must map to an array of chapter strings.`);
          return;
        }
        normalized[k.trim()] = v.map((x) => String(x).trim()).filter(Boolean);
      }
      updateCustomPackage(activePkg.id, (p) => ({
        ...p,
        subjects: {
          ...p.subjects,
          [effectiveSubject]: normalized,
        },
      }));
      setJsonError(null);
      setJsonMode(false);
      flashNotice(`Updated module map for ${effectiveSubject}.`);
    } catch (err) {
      setJsonError(err instanceof Error ? err.message : 'Invalid JSON');
    }
  };

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/65 p-2 sm:p-5">
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="h-14 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Layers className="w-4 h-4 text-blue-600 dark:text-cyan-400 shrink-0" />
            <span className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
              Syllabus Packages &amp; Custom Module Division
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {notice && (
              <span className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                <Check className="w-3.5 h-3.5" /> {notice}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Package Directory */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 overflow-y-auto p-4 space-y-4 bg-slate-50/70 dark:bg-slate-950/50">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Create Custom User Package
              </div>
              <input
                value={newPkgLabel}
                onChange={(e) => setNewPkgLabel(e.target.value)}
                placeholder="e.g. My ISC 11 Maths Plan"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={newPkgStandard}
                  onChange={(e) => setNewPkgStandard(e.target.value as SyllabusStandard)}
                  className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  {STANDARD_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <select
                  value={newPkgClasses}
                  onChange={(e) => setNewPkgClasses(e.target.value as '11' | '12' | '11,12')}
                  className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value="11">Class 11</option>
                  <option value="12">Class 12</option>
                  <option value="11,12">Combo 11 + 12</option>
                </select>
              </div>
              <button
                type="button"
                onClick={handleCreatePackage}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white py-1.5 text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Custom Package
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Your Custom Packages ({customPackages.length})
              </div>
              {customPackages.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No custom packages yet. Create one above or clone a standard package.
                </p>
              ) : (
                customPackages.map((pkg) => {
                  const active = pkg.id === activePkg.id;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(pkg.id);
                        setJsonMode(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition ${
                        active
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-slate-900 dark:text-white'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-blue-400'
                      }`}
                    >
                      <div className="font-semibold truncate">{pkg.label}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {SYLLABUS_STANDARD_LABELS[pkg.standard]} · Class {pkg.classLevels.join('+')} · Custom
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Built-In Standard Packages ({BUILTIN_SYLLABUS_PACKAGES.length})
              </div>
              {BUILTIN_SYLLABUS_PACKAGES.map((pkg) => {
                const active = pkg.id === activePkg.id;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(pkg.id);
                      setJsonMode(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition ${
                      active
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-blue-400'
                    }`}
                  >
                    <div className="font-semibold truncate">{pkg.label}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {pkg.isDefault ? 'Default' : SYLLABUS_STANDARD_LABELS[pkg.standard]} · Class {pkg.classLevels.join('+')}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Active Package Module Map */}
          <div className="lg:col-span-8 overflow-y-auto p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {activePkg.isDefault ? 'Default Package' : SYLLABUS_STANDARD_LABELS[activePkg.standard]}
                  {' · '}
                  Class {activePkg.classLevels.join(' + ')}
                  {' · '}
                  {isCustomPkg ? 'Editable User Syllabus' : 'Read-only Preset'}
                </div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white truncate">
                  {activePkg.label}
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {onSelectPackage && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPackage(activePkg.id);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    Use in Exam Form
                  </button>
                )}
                {!isCustomPkg ? (
                  <button
                    type="button"
                    onClick={() => handleCloneAsCustom(activePkg)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 whitespace-nowrap"
                  >
                    Clone &amp; Customize
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => (jsonMode ? setJsonMode(false) : openJsonEditor())}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 whitespace-nowrap"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      {jsonMode ? 'Visual View' : 'JSON Key:Value Map'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePackage(activePkg.id)}
                      className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                      title="Delete custom package"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Subject Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              {subjectKeys.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setActiveSubject(s);
                    setJsonMode(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                    s === effectiveSubject
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {s}
                </button>
              ))}
              {isCustomPkg && (
                <div className="flex items-center gap-1.5">
                  <input
                    value={newSubjectName}
                    onChange={(e) => setNewSubjectName(e.target.value)}
                    placeholder="+ Subject"
                    className="w-32 px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddSubject}
                    className="px-2 py-1 rounded-md bg-slate-200 dark:bg-slate-800 text-xs font-semibold"
                  >
                    Add
                  </button>
                </div>
              )}
            </div>

            {jsonMode && isCustomPkg ? (
              <div className="space-y-2">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Edit modules for <strong>{effectiveSubject}</strong> as a key-value map of arrays — e.g.{' '}
                  <code className="font-mono">{`{"algebra": ["ch1", "ch2"], "trigonometry": ["ch7", "ch8"]}`}</code>
                </p>
                <textarea
                  value={jsonDraft}
                  onChange={(e) => setJsonDraft(e.target.value)}
                  rows={12}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs text-slate-900 dark:text-slate-100"
                />
                {jsonError && <div className="text-xs text-rose-600 dark:text-rose-400">{jsonError}</div>}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleApplyJson}
                    className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    Apply Module Map
                  </button>
                  <button
                    type="button"
                    onClick={() => setJsonMode(false)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {isCustomPkg && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={newModuleName}
                      onChange={(e) => setNewModuleName(e.target.value)}
                      placeholder="New module name (e.g. Algebra, Calculus)..."
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddModule}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Module
                    </button>
                  </div>
                )}

                {Object.keys(moduleMap).length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    <BookOpen className="w-5 h-5 mx-auto mb-1.5 opacity-60" />
                    No modules defined for {effectiveSubject} yet.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {Object.entries(moduleMap).map(([modName, chapters]) => (
                      <div
                        key={modName}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {modName}{' '}
                            <span className="font-mono font-normal text-slate-500 tabular-nums">
                              · {chapters.length} ch
                            </span>
                          </div>
                          {isCustomPkg && (
                            <button
                              type="button"
                              onClick={() => handleDeleteModule(modName)}
                              className="text-rose-600 dark:text-rose-400 hover:underline text-[11px]"
                            >
                              Remove module
                            </button>
                          )}
                        </div>
                        <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed flex flex-wrap gap-x-2 gap-y-1">
                          {chapters.length === 0 ? (
                            <span className="text-slate-400 italic">No chapters added yet</span>
                          ) : (
                            chapters.map((ch) => (
                              <span key={ch} className="inline-flex items-center gap-1">
                                <span>{ch}</span>
                                {isCustomPkg && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveChapter(modName, ch)}
                                    className="text-slate-400 hover:text-rose-500"
                                    title={`Remove ${ch}`}
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                                  ·
                                </span>
                              </span>
                            ))
                          )}
                        </div>
                        {isCustomPkg && (
                          <div className="flex items-center gap-1.5 pt-1">
                            <input
                              value={chapterInputByModule[modName] || ''}
                              onChange={(e) =>
                                setChapterInputByModule((prev) => ({ ...prev, [modName]: e.target.value }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddChapters(modName);
                                }
                              }}
                              placeholder="Add chapter(s), comma-separated..."
                              className="flex-1 px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddChapters(modName)}
                              className="px-2.5 py-1 rounded-md bg-blue-600 text-white text-xs font-semibold"
                            >
                              Add
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
