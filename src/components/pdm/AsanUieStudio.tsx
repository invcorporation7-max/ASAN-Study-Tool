import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  Eye,
  FileCode2,
  LayoutGrid,
  Link2,
  Maximize2,
  Pencil,
  Play,
  Plus,
  QrCode,
  Save,
  Settings2,
  Smartphone,
  Trash2,
  Unplug,
  Wifi,
  X,
} from 'lucide-react';
import {
  applyVarValueToLive,
  COMMON_FA5_ICONS,
  createInitialLiveState,
  createInitialPages,
  DEFAULT_CUSTOM_CSS,
  DEFAULT_DOM_SCRIPT,
  executeUieProgramAsync,
  findComponentById,
  flattenComponents,
  generateNormalUieCode,
  getEffectiveArrayLength,
  getEffectiveMatrixDims,
  INITIAL_LINKS,
  insertComponentInTree,
  isContainerKind,
  LANGUAGE_META,
  moveComponentInTree,
  PALETTE_ITEMS,
  removeComponentInTree,
  seedLiveFromLinks,
  syncFromComponentInput,
  updateComponentInTree,
  type UieActionMode,
  type UieArrangement,
  type UieArrayLayout,
  type UieChartType,
  type UieComponentItem,
  type UieComponentKind,
  type UieContainerGap,
  type UieDataType,
  type UieFontSize,
  type UieLanguage,
  type UieLiveState,
  type UiePage,
  type UieRemoteEvent,
  type UieSyncSnapshot,
  type UieVarLink,
} from '../../lib/pdm/asanUieRuntime';
import {
  cloneUieAppRecord,
  createStarterTemplateApp,
  deleteUieAppFromStorage,
  downloadUieAppXml,
  findPackageVersionConflict,
  loadSavedUieApps,
  makePackageSlug,
  makeSavedAppId,
  parseUieAppFromXml,
  saveUieAppToStorage,
  slugifyRoute,
  suggestNextVersion,
  type SavedUieApp,
} from '../../lib/pdm/asanUieStorage';
import { AsanUieMobileRenderer } from './AsanUieMobileRenderer';
import { AsanPackageDocsPanel } from './AsanPackageDocsPanel';
import { AsanUieLinksPanel } from './AsanUieLinksPanel';
import {
  AsanUieProjectsHome,
  ProjectSpecsModal,
  type ProjectSpecsDraft,
} from './AsanUieProjectsHome';
import { SyntaxHighlightedCodeEditor } from './SyntaxHighlightedCodeEditor';
import { simulateCompileErrors, type CodeDiagnostic } from '../../lib/pdm/errorLineDetector';
import type { ProgrammingLanguage } from '../../types/pdm';

function toHighlighterLang(lang: UieLanguage): ProgrammingLanguage {
  if (lang === 'python') return 'python';
  if (lang === 'qbasic') return 'qbasic';
  return 'java';
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeRoomCode(): string {
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return out;
}

type StudioTab = 'designer' | 'links' | 'code' | 'css' | 'docs';
type CanvasMode = 'edit' | 'preview';

const CsvNumberInput: React.FC<{
  values: number[];
  placeholder?: string;
  onChangeValues: (nums: number[]) => void;
  className?: string;
}> = ({ values, placeholder, onChangeValues, className }) => {
  const [draft, setDraft] = useState(() => values.join(', '));
  const [focused, setFocused] = useState(false);

  const key = values.join(',');
  useEffect(() => {
    if (!focused) setDraft(values.join(', '));
  }, [key, focused]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <input
      value={draft}
      placeholder={placeholder}
      onFocus={() => setFocused(true)}
      onBlur={() => {
        setFocused(false);
        setDraft(values.join(', '));
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        const nums = raw
          .split(',')
          .map((s) => s.trim())
          .filter((s) => s !== '' && s !== '-' && !s.endsWith('.'))
          .map(Number)
          .filter(Number.isFinite);
        onChangeValues(nums);
      }}
      className={className}
    />
  );
};

export const AsanUieStudio: React.FC = () => {
  // Projects Home vs Standalone Workspace view
  const [viewMode, setViewMode] = useState<'home' | 'workspace'>('home');
  const [savedApps, setSavedApps] = useState<SavedUieApp[]>(() => loadSavedUieApps());
  const [currentAppId, setCurrentAppId] = useState<string | null>(null);
  const [storageNotice, setStorageNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(
    null
  );
  const [specsModalOpen, setSpecsModalOpen] = useState(false);
  const [duplicateModalOpen, setDuplicateModalOpen] = useState(false);
  const xmlFileInputRef = useRef<HTMLInputElement | null>(null);

  // App specifications (managed from Projects Home / Specs modal)
  const [appName, setAppName] = useState('Marks & Matrix Lab');
  const [packageName, setPackageName] = useState('com.asan.marksmatrixlab');
  const [appVersion, setAppVersion] = useState('1.0.0');
  const [appDescription, setAppDescription] = useState(
    'Multi-page student marks visualizer with reactive Link bindings and Java primitive array charts.'
  );
  const [language, setLanguage] = useState<UieLanguage>('java');
  const [arrangement, setArrangement] = useState<UieArrangement>('vertical');
  const [gridCols, setGridCols] = useState<number>(2);
  const [actionMode, setActionMode] = useState<UieActionMode>('arrayStats');
  const [timerEnabled, setTimerEnabled] = useState(false);
  const [timerIntervalMs, setTimerIntervalMs] = useState(2000);

  // Multi-page workspace state
  const [pages, setPages] = useState<UiePage[]>(() => createInitialPages());
  const [activePageId, setActivePageId] = useState<string>('page-home');
  const [newPageModalOpen, setNewPageModalOpen] = useState(false);
  const [newPageName, setNewPageName] = useState('');

  // Reactive Link bindings (asan.link.Link)
  const [links, setLinks] = useState<UieVarLink[]>(() => INITIAL_LINKS);

  // Workspace tabs & editors
  const [studioTab, setStudioTab] = useState<StudioTab>('designer');
  const [canvasMode, setCanvasMode] = useState<CanvasMode>('edit');
  const [selectedId, setSelectedId] = useState<string>('c-graph');
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [customCss, setCustomCss] = useState<string>(DEFAULT_CUSTOM_CSS);
  const [domScript, setDomScript] = useState<string>(DEFAULT_DOM_SCRIPT);
  const [userCodeByLang, setUserCodeByLang] = useState<Partial<Record<UieLanguage, string>>>({});
  const [codeDiags, setCodeDiags] = useState<CodeDiagnostic[]>([]);
  const [codeCompileStatus, setCodeCompileStatus] = useState<'idle' | 'ok' | 'error'>('idle');
  const [codeFocusLine, setCodeFocusLine] = useState<number | null>(null);
  const [live, setLive] = useState<UieLiveState>(() =>
    seedLiveFromLinks(createInitialLiveState(), INITIAL_LINKS)
  );
  const [running, setRunning] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedCss, setCopiedCss] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [draggingPaletteKind, setDraggingPaletteKind] = useState<UieComponentKind | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  // Mobile pairing state (uses existing /ws/pair relay)
  const [pairModalOpen, setPairModalOpen] = useState(false);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [wsStatus, setWsStatus] = useState<'idle' | 'connecting' | 'connected'>('idle');
  const [peerCount, setPeerCount] = useState(0);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const activePage = useMemo(
    () => pages.find((p) => p.id === activePageId) || pages[0],
    [pages, activePageId]
  );
  const components = activePage?.components || [];

  const setComponentsForActivePage = useCallback(
    (updater: UieComponentItem[] | ((prev: UieComponentItem[]) => UieComponentItem[])) => {
      setPages((prevPages) =>
        prevPages.map((pg) => {
          if (pg.id !== activePageId) return pg;
          const nextComps = typeof updater === 'function' ? updater(pg.components) : updater;
          return { ...pg, components: nextComps };
        })
      );
    },
    [activePageId]
  );

  const allFlat = useMemo(() => flattenComponents(components), [components]);
  const allComponentsAcrossPages = useMemo(
    () => pages.flatMap((p) => flattenComponents(p.components)),
    [pages]
  );
  const selected = useMemo(
    () => (selectedId ? findComponentById(components, selectedId) : null),
    [components, selectedId]
  );

  const wsRef = useRef<WebSocket | null>(null);
  const clientIdRef = useRef(
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `host-${Math.random().toString(36).slice(2, 9)}`
  );

  const latestStateRef = useRef({
    appName,
    packageName,
    appVersion,
    language,
    arrangement,
    gridCols,
    actionMode,
    components,
    pages,
    activePageId,
    links,
    customCss,
    live,
    domScript,
    timerIntervalMs,
  });
  latestStateRef.current = {
    appName,
    packageName,
    appVersion,
    language,
    arrangement,
    gridCols,
    actionMode,
    components,
    pages,
    activePageId,
    links,
    customCss,
    live,
    domScript,
    timerIntervalMs,
  };

  const showNotice = useCallback((kind: 'ok' | 'error', text: string) => {
    setStorageNotice({ kind, text });
    window.setTimeout(() => {
      setStorageNotice((curr) => (curr?.text === text ? null : curr));
    }, 3200);
  }, []);

  const generatedCode = useMemo(
    () =>
      generateNormalUieCode(
        language,
        arrangement,
        gridCols,
        components,
        actionMode,
        domScript,
        timerIntervalMs
      ),
    [language, arrangement, gridCols, components, actionMode, domScript, timerIntervalMs]
  );

  const activeCode = userCodeByLang[language] ?? generatedCode;
  const isCodeEdited = userCodeByLang[language] !== undefined;
  const codeErrorLines = useMemo(
    () => Array.from(new Set(codeDiags.map((d) => d.line))),
    [codeDiags]
  );

  const handleCodeChange = useCallback(
    (next: string) => {
      setUserCodeByLang((prev) => ({ ...prev, [language]: next }));
      setCodeCompileStatus('idle');
      setCodeDiags([]);
    },
    [language]
  );

  const handleRegenerateCode = useCallback(() => {
    setUserCodeByLang((prev) => {
      const copy = { ...prev };
      delete copy[language];
      return copy;
    });
    setCodeCompileStatus('idle');
    setCodeDiags([]);
    setCodeFocusLine(null);
  }, [language]);

  const handleCompileCode = useCallback(() => {
    const diags = simulateCompileErrors(activeCode, language);
    setCodeDiags(diags);
    setCodeCompileStatus(diags.length === 0 ? 'ok' : 'error');
    if (diags.length > 0) {
      setCodeFocusLine(diags[0].line);
      window.setTimeout(() => setCodeFocusLine(null), 50);
    }
  }, [activeCode, language]);

  const buildCurrentAppRecord = useCallback(
    (overrideId?: string): SavedUieApp => ({
      id: overrideId ?? currentAppId ?? makeSavedAppId(),
      name: appName.trim() || 'Untitled ASAN App',
      packageName: packageName.trim() || makePackageSlug(appName),
      version: appVersion.trim() || '1.0.0',
      description: appDescription.trim(),
      language,
      arrangement,
      gridCols,
      actionMode,
      components,
      pages,
      activePageId,
      links,
      customCss,
      domScript,
      userCodeByLang,
      timerIntervalMs,
      timerEnabled,
      updatedAt: Date.now(),
    }),
    [
      currentAppId,
      appName,
      packageName,
      appVersion,
      appDescription,
      language,
      arrangement,
      gridCols,
      actionMode,
      components,
      pages,
      activePageId,
      links,
      customCss,
      domScript,
      userCodeByLang,
      timerIntervalMs,
      timerEnabled,
    ]
  );

  const handleSaveCurrentApp = useCallback((): boolean => {
    const record = buildCurrentAppRecord();
    const conflict = findPackageVersionConflict(
      savedApps,
      record.packageName,
      record.version,
      record.id
    );
    if (conflict) {
      showNotice(
        'error',
        `Cannot save: "${conflict.name}" already uses ${record.packageName} v${record.version}.`
      );
      return false;
    }
    setCurrentAppId(record.id);
    const next = saveUieAppToStorage(record);
    setSavedApps(next);
    showNotice('ok', `Saved "${record.name}" (v${record.version}) to browser storage.`);
    return true;
  }, [buildCurrentAppRecord, savedApps, showNotice]);

  const openAppInWorkspace = useCallback(
    (app: SavedUieApp) => {
      setCurrentAppId(app.id);
      setAppName(app.name);
      setPackageName(app.packageName || makePackageSlug(app.name));
      setAppVersion(app.version || '1.0.0');
      setAppDescription(app.description || '');
      setLanguage(app.language);
      setArrangement(app.arrangement);
      setGridCols(app.gridCols);
      setActionMode(app.actionMode);
      setTimerIntervalMs(app.timerIntervalMs || 2000);
      setTimerEnabled(Boolean(app.timerEnabled));
      const appPages =
        app.pages && app.pages.length > 0
          ? app.pages
          : [{ id: 'page-home', name: 'Home', route: '/home', components: app.components }];
      setPages(appPages);
      const nextPageId =
        app.activePageId && appPages.some((p) => p.id === app.activePageId)
          ? app.activePageId
          : appPages[0].id;
      setActivePageId(nextPageId);
      const appLinks = app.links || [];
      setLinks(appLinks);
      setCustomCss(app.customCss || '');
      setDomScript(app.domScript || '');
      setUserCodeByLang(app.userCodeByLang || {});
      const firstWidgetId = appPages.find((p) => p.id === nextPageId)?.components[0]?.id || '';
      setSelectedId(firstWidgetId);
      setCodeDiags([]);
      setCodeCompileStatus('idle');
      const seeded = seedLiveFromLinks(
        {
          ...createInitialLiveState(),
          activePageRoute: appPages.find((p) => p.id === nextPageId)?.route || '/home',
        },
        appLinks
      );
      setLive(seeded);
      setStudioTab('designer');
      setCanvasMode('edit');
      setViewMode('workspace');
    },
    []
  );

  const handleCreateNewApp = useCallback(
    (draft: ProjectSpecsDraft) => {
      const conflict = findPackageVersionConflict(savedApps, draft.packageName, draft.version);
      if (conflict) {
        showNotice(
          'error',
          `"${conflict.name}" already uses ${draft.packageName} v${draft.version}.`
        );
        return;
      }
      const app = createStarterTemplateApp({
        name: draft.name,
        packageName: draft.packageName,
        version: draft.version,
        description: draft.description,
        language: draft.language,
        arrangement: draft.arrangement,
        gridCols: draft.gridCols,
        actionMode: draft.actionMode,
        timerIntervalMs: draft.timerIntervalMs,
        timerEnabled: draft.timerEnabled,
      });
      const next = saveUieAppToStorage(app);
      setSavedApps(next);
      openAppInWorkspace(app);
      showNotice('ok', `Created "${app.name}" workspace.`);
    },
    [savedApps, openAppInWorkspace, showNotice]
  );

  const handleDuplicateApp = useCallback(
    (source: SavedUieApp, draft: ProjectSpecsDraft) => {
      const conflict = findPackageVersionConflict(savedApps, draft.packageName, draft.version);
      if (conflict) {
        showNotice(
          'error',
          `Cannot duplicate: "${conflict.name}" already uses ${draft.packageName} v${draft.version}.`
        );
        return;
      }
      const copy = cloneUieAppRecord(source, savedApps, {
        name: draft.name,
        packageName: draft.packageName,
        version: draft.version,
        description: draft.description,
        language: draft.language,
        arrangement: draft.arrangement,
        gridCols: draft.gridCols,
        actionMode: draft.actionMode,
        timerIntervalMs: draft.timerIntervalMs,
        timerEnabled: draft.timerEnabled,
      });
      const next = saveUieAppToStorage(copy);
      setSavedApps(next);
      showNotice('ok', `Created copy "${copy.name}" (${copy.packageName} v${copy.version}).`);
    },
    [savedApps, showNotice]
  );

  const handleDuplicateCurrentApp = useCallback(
    (draft: ProjectSpecsDraft) => {
      const source = buildCurrentAppRecord();
      const conflict = findPackageVersionConflict(savedApps, draft.packageName, draft.version);
      if (conflict) {
        showNotice(
          'error',
          `Cannot duplicate: "${conflict.name}" already uses ${draft.packageName} v${draft.version}.`
        );
        return;
      }
      const copy = cloneUieAppRecord(source, savedApps, {
        name: draft.name,
        packageName: draft.packageName,
        version: draft.version,
        description: draft.description,
        language: draft.language,
        arrangement: draft.arrangement,
        gridCols: draft.gridCols,
        actionMode: draft.actionMode,
        timerIntervalMs: draft.timerIntervalMs,
        timerEnabled: draft.timerEnabled,
      });
      const next = saveUieAppToStorage(copy);
      setSavedApps(next);
      setDuplicateModalOpen(false);
      openAppInWorkspace(copy);
      showNotice('ok', `Duplicated to "${copy.name}" (${copy.packageName} v${copy.version}).`);
    },
    [buildCurrentAppRecord, savedApps, openAppInWorkspace, showNotice]
  );

  const handleOpenDemoApp = useCallback(() => {
    const demoPages = createInitialPages();
    const demo = createStarterTemplateApp({
      name: 'Marks & Matrix Lab',
      packageName: 'com.asan.marksmatrixlab',
      version: '1.0.0',
      description: 'Multi-page student marks visualizer with reactive Link bindings and Java primitive array charts.',
      language: 'java',
      arrangement: 'vertical',
      gridCols: 2,
      actionMode: 'arrayStats',
      pages: demoPages,
      links: INITIAL_LINKS,
      customCss: DEFAULT_CUSTOM_CSS,
      domScript: DEFAULT_DOM_SCRIPT,
      timerIntervalMs: 2000,
      timerEnabled: false,
    });
    const next = saveUieAppToStorage(demo);
    setSavedApps(next);
    openAppInWorkspace(demo);
  }, [openAppInWorkspace]);

  const handleUpdateSpecsOnHome = useCallback(
    (appId: string, draft: ProjectSpecsDraft) => {
      const target = savedApps.find((a) => a.id === appId);
      if (!target) return;
      const conflict = findPackageVersionConflict(
        savedApps,
        draft.packageName,
        draft.version,
        appId
      );
      if (conflict) {
        showNotice(
          'error',
          `"${conflict.name}" already uses ${draft.packageName} v${draft.version}.`
        );
        return;
      }
      const updated: SavedUieApp = {
        ...target,
        name: draft.name,
        packageName: draft.packageName,
        version: draft.version,
        description: draft.description,
        language: draft.language,
        arrangement: draft.arrangement,
        gridCols: draft.gridCols,
        actionMode: draft.actionMode,
        timerIntervalMs: draft.timerIntervalMs,
        timerEnabled: draft.timerEnabled,
        updatedAt: Date.now(),
      };
      setSavedApps(saveUieAppToStorage(updated));
      showNotice('ok', `Updated specs for "${updated.name}".`);
    },
    [savedApps, showNotice]
  );

  const handleApplyWorkspaceSpecs = useCallback(
    (draft: ProjectSpecsDraft) => {
      const conflict = findPackageVersionConflict(
        savedApps,
        draft.packageName,
        draft.version,
        currentAppId ?? undefined
      );
      if (conflict) {
        showNotice(
          'error',
          `"${conflict.name}" already uses ${draft.packageName} v${draft.version}.`
        );
        return;
      }
      setAppName(draft.name);
      setPackageName(draft.packageName);
      setAppVersion(draft.version);
      setAppDescription(draft.description);
      setLanguage(draft.language);
      setArrangement(draft.arrangement);
      setGridCols(draft.gridCols);
      setActionMode(draft.actionMode);
      setTimerIntervalMs(draft.timerIntervalMs);
      setTimerEnabled(draft.timerEnabled);
      setSpecsModalOpen(false);
      showNotice('ok', `Updated app specifications for "${draft.name}".`);
    },
    [savedApps, currentAppId, showNotice]
  );

  const handleImportXmlFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const imported = parseUieAppFromXml(text);
        const conflict = findPackageVersionConflict(
          savedApps,
          imported.packageName,
          imported.version
        );
        if (conflict) {
          showNotice(
            'error',
            `Import blocked: "${conflict.name}" already uses ${imported.packageName} v${imported.version}. Change package name or version first.`
          );
          return;
        }
        const next = saveUieAppToStorage(imported);
        setSavedApps(next);
        openAppInWorkspace(imported);
        showNotice('ok', `Imported "${imported.name}" from XML.`);
      } catch (err) {
        showNotice('error', err instanceof Error ? err.message : 'Failed to import XML file.');
      }
    },
    [savedApps, openAppInWorkspace, showNotice]
  );

  const handleNavigateToPage = useCallback((target: string) => {
    const s = latestStateRef.current;
    const clean = target.trim().toLowerCase();
    const matched = s.pages.find(
      (p) =>
        p.route.toLowerCase() === clean ||
        p.name.toLowerCase() === clean ||
        p.id === target
    );
    if (!matched) {
      showNotice('error', `Page "${target}" not found for asan.redirect.`);
      return;
    }
    const prevRoute = s.pages.find((p) => p.id === s.activePageId)?.route || '/home';
    setActivePageId(matched.id);
    setSelectedId(matched.components[0]?.id || '');
    setLive((prev) => ({
      ...prev,
      activePageRoute: matched.route,
      pageHistory: prevRoute !== matched.route ? [...(prev.pageHistory || []), prevRoute] : prev.pageHistory,
      toastText: `Redirected to ${matched.name} (${matched.route})`,
      pendingRedirect: null,
      pendingBack: false,
    }));
  }, [showNotice]);

  const handleNavigateBack = useCallback(() => {
    setLive((prev) => {
      const hist = [...(prev.pageHistory || [])];
      const targetRoute = hist.pop();
      if (!targetRoute) return { ...prev, pendingBack: false };
      const s = latestStateRef.current;
      const matched = s.pages.find((p) => p.route === targetRoute);
      if (matched) {
        setActivePageId(matched.id);
        setSelectedId(matched.components[0]?.id || '');
      }
      return {
        ...prev,
        activePageRoute: targetRoute,
        pageHistory: hist,
        pendingBack: false,
      };
    });
  }, []);

  const handleAddPage = useCallback(() => {
    const clean = newPageName.trim() || `Page ${pages.length + 1}`;
    const route = slugifyRoute(clean);
    const id = `page-${Date.now().toString(36)}`;
    const newPage: UiePage = {
      id,
      name: clean,
      route,
      components: [
        {
          id: `lbl-${Date.now().toString(36)}`,
          kind: 'Label',
          name: `${clean.toLowerCase().replace(/[^a-z0-9]/g, '') || 'page'}Title`,
          label: clean,
          value: clean,
          placeholder: '',
          dataType: 'String',
          fontSize: 'lg',
          visible: true,
          enabled: true,
        },
        {
          id: `btn-back-${Date.now().toString(36)}`,
          kind: 'Button',
          name: `backFrom${clean.replace(/[^a-zA-Z0-9]/g, '') || 'Page'}`,
          label: 'Back to Home',
          faIcon: 'fas fa-home',
          navigateToPage: pages[0]?.route || '/home',
          placeholder: '',
          dataType: 'String',
          bgColor: '#0f172a',
          textColor: '#ffffff',
          visible: true,
          enabled: true,
        },
      ],
    };
    setPages((prev) => [...prev, newPage]);
    setActivePageId(id);
    setSelectedId(newPage.components[0].id);
    setNewPageName('');
    setNewPageModalOpen(false);
    showNotice('ok', `Added page "${clean}" (${route}).`);
  }, [newPageName, pages, showNotice]);

  const handleDeleteCurrentPage = useCallback(() => {
    if (pages.length <= 1) return;
    const remaining = pages.filter((p) => p.id !== activePageId);
    setPages(remaining);
    setActivePageId(remaining[0].id);
    setSelectedId(remaining[0].components[0]?.id || '');
    showNotice('ok', `Deleted page "${activePage?.name}".`);
  }, [pages, activePageId, activePage, showNotice]);

  const mobileJoinUrl = useMemo(() => {
    if (!roomCode || typeof window === 'undefined') return '';
    return `${window.location.origin}/?uieRoom=${encodeURIComponent(roomCode)}`;
  }, [roomCode]);

  useEffect(() => {
    if (!mobileJoinUrl) {
      setQrDataUrl(null);
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(mobileJoinUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [mobileJoinUrl]);

  const pushSnapshotToPhone = useCallback((overrideLive?: UieLiveState) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    const s = latestStateRef.current;
    const snapshot: UieSyncSnapshot = {
      appName: s.appName,
      packageName: s.packageName,
      version: s.appVersion,
      language: s.language,
      arrangement: s.arrangement,
      gridCols: s.gridCols,
      actionMode: s.actionMode,
      components: s.components,
      pages: s.pages,
      activePageId: s.activePageId,
      customCss: s.customCss,
      live: overrideLive ?? s.live,
      updatedAt: Date.now(),
      lastActor: 'host',
    };
    ws.send(
      JSON.stringify({
        type: 'state_sync',
        appKey: 'uie-mobile',
        senderId: clientIdRef.current,
        seq: Date.now(),
        state: snapshot,
      })
    );
  }, []);

  const runAsyncHandler = useCallback(
    async (baseLive?: UieLiveState) => {
      const s = latestStateRef.current;
      const scriptToRun =
        userCodeByLang[s.language] !== undefined
          ? `${s.domScript}\n${userCodeByLang[s.language]}`
          : s.domScript;
      setRunning(true);
      try {
        let result = await executeUieProgramAsync(
          s.components,
          baseLive ?? s.live,
          s.actionMode,
          scriptToRun,
          (partial) => {
            setLive(partial);
            pushSnapshotToPhone(partial);
          }
        );

        // Cascade any linked variable changes emitted by Link.set(...) in code
        const prevVars = (baseLive ?? s.live).linkedVars || {};
        const nextVars = result.linkedVars || {};
        for (const [varName, val] of Object.entries(nextVars)) {
          if (val !== prevVars[varName]) {
            result = applyVarValueToLive(result, s.links, varName, val);
          }
        }

        const redirectTarget = result.pendingRedirect;
        const doBack = result.pendingBack;
        result = { ...result, pendingRedirect: null, pendingBack: false };

        setLive(result);
        pushSnapshotToPhone(result);

        if (doBack) handleNavigateBack();
        else if (redirectTarget) handleNavigateToPage(redirectTarget);
      } finally {
        setRunning(false);
      }
    },
    [pushSnapshotToPhone, userCodeByLang, handleNavigateBack, handleNavigateToPage]
  );

  // Live useTimer(intervalMs, methodName()) loop (configured in Projects Home / App Specs)
  useEffect(() => {
    if (!timerEnabled || viewMode !== 'workspace') return;
    const ms = Math.max(500, Math.min(30000, Number(timerIntervalMs) || 2000));
    const id = window.setInterval(() => {
      setLive((prev) => {
        const nextTick = (prev.timerTick || 0) + 1;
        const next: UieLiveState = {
          ...prev,
          timerTick: nextTick,
          toastText: `useTimer tick #${nextTick} (${ms} ms)`,
        };
        pushSnapshotToPhone(next);
        return next;
      });
      void runAsyncHandler();
    }, ms);
    return () => window.clearInterval(id);
  }, [timerEnabled, timerIntervalMs, viewMode, pushSnapshotToPhone, runAsyncHandler]);

  useEffect(() => {
    if (wsStatus === 'connected' && roomCode) {
      pushSnapshotToPhone();
    }
  }, [
    appName,
    packageName,
    appVersion,
    language,
    arrangement,
    gridCols,
    actionMode,
    components,
    pages,
    activePageId,
    customCss,
    live,
    wsStatus,
    roomCode,
    pushSnapshotToPhone,
  ]);

  useEffect(() => {
    if (!roomCode) {
      wsRef.current?.close();
      wsRef.current = null;
      setWsStatus('idle');
      setPeerCount(0);
      return;
    }

    setWsStatus('connecting');
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(
      `${proto}//${window.location.host}/ws/pair?room=${encodeURIComponent(
        roomCode
      )}&half=left&app=uie-mobile&clientId=${encodeURIComponent(clientIdRef.current)}`
    );
    wsRef.current = ws;

    const ping = window.setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'ping' }));
    }, 20_000);

    ws.onopen = () => {
      setWsStatus('connected');
      window.setTimeout(() => pushSnapshotToPhone(), 120);
    };
    ws.onclose = () => {
      setWsStatus('idle');
      setPeerCount(0);
    };
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data || '{}')) as {
          type?: string;
          peerCount?: number;
          appKey?: string;
          state?: unknown;
        };
        if (typeof msg.peerCount === 'number') setPeerCount(msg.peerCount);
        if (msg.type === 'state_sync' && msg.appKey === 'uie-mobile-event' && msg.state) {
          const event = msg.state as UieRemoteEvent;
          const currentLinks = latestStateRef.current.links;
          if (event.type === 'text' && event.name) {
            const val = String(event.value ?? '');
            setLive((prev) =>
              syncFromComponentInput(
                { ...prev, textValues: { ...prev.textValues, [event.name!]: val } },
                currentLinks,
                event.name!,
                val
              )
            );
          } else if (event.type === 'check' && event.name) {
            const checked = Boolean(event.value);
            setLive((prev) =>
              syncFromComponentInput(
                { ...prev, checkValues: { ...prev.checkValues, [event.name!]: checked } },
                currentLinks,
                event.name!,
                String(checked)
              )
            );
          } else if (event.type === 'array_cell' && event.name && typeof event.index === 'number') {
            setLive((prev) => {
              const copy = [...(prev.arrayValues[event.name!] || [])];
              copy[event.index!] = String(event.value ?? '');
              return syncFromComponentInput(
                { ...prev, arrayValues: { ...prev.arrayValues, [event.name!]: copy } },
                currentLinks,
                event.name!,
                copy.join(', ')
              );
            });
          } else if (
            event.type === 'matrix_cell' &&
            event.name &&
            typeof event.row === 'number' &&
            typeof event.col === 'number'
          ) {
            setLive((prev) => {
              const grid = (prev.matrixValues[event.name!] || []).map((r) => [...r]);
              if (!grid[event.row!]) grid[event.row!] = [];
              grid[event.row!][event.col!] = String(event.value ?? '');
              return { ...prev, matrixValues: { ...prev.matrixValues, [event.name!]: grid } };
            });
          } else if (event.type === 'open_modal' && event.name) {
            setLive((prev) => ({
              ...prev,
              openModals: { ...prev.openModals, [event.name!]: true },
            }));
          } else if (event.type === 'close_modal' && event.name) {
            setLive((prev) => ({
              ...prev,
              openModals: { ...prev.openModals, [event.name!]: false },
            }));
          } else if (event.type === 'navigate' && event.route) {
            handleNavigateToPage(event.route);
          } else if (event.type === 'button_click') {
            void runAsyncHandler();
          } else if (event.type === 'reset') {
            const resetState = seedLiveFromLinks(createInitialLiveState(), currentLinks);
            setLive(resetState);
            pushSnapshotToPhone(resetState);
          }
        }
      } catch {
        // ignore malformed packet
      }
    };

    return () => {
      window.clearInterval(ping);
      ws.close();
      wsRef.current = null;
    };
  }, [roomCode, pushSnapshotToPhone, runAsyncHandler, handleNavigateToPage]);

  const handleLiveTextChange = useCallback((name: string, value: string) => {
    setLive((prev) =>
      syncFromComponentInput(
        { ...prev, textValues: { ...prev.textValues, [name]: value } },
        latestStateRef.current.links,
        name,
        value
      )
    );
  }, []);

  const handleLiveCheckChange = useCallback((name: string, checked: boolean) => {
    setLive((prev) =>
      syncFromComponentInput(
        { ...prev, checkValues: { ...prev.checkValues, [name]: checked } },
        latestStateRef.current.links,
        name,
        String(checked)
      )
    );
  }, []);

  const handleLiveArrayCellChange = useCallback((name: string, index: number, value: string) => {
    setLive((prev) => {
      const comp = flattenComponents(latestStateRef.current.components).find((c) => c.name === name);
      const len = comp ? getEffectiveArrayLength(comp) : index + 1;
      const existing = Array.from(
        { length: len },
        (_, i) => prev.arrayValues[name]?.[i] ?? comp?.arrayPlaceholders?.[i] ?? ''
      );
      existing[index] = value;
      return syncFromComponentInput(
        { ...prev, arrayValues: { ...prev.arrayValues, [name]: existing } },
        latestStateRef.current.links,
        name,
        existing.join(', ')
      );
    });
  }, []);

  const handleLiveMatrixCellChange = useCallback(
    (name: string, row: number, col: number, value: string) => {
      setLive((prev) => {
        const grid = (prev.matrixValues[name] || []).map((r) => [...r]);
        if (!grid[row]) grid[row] = [];
        grid[row][col] = value;
        return { ...prev, matrixValues: { ...prev.matrixValues, [name]: grid } };
      });
    },
    []
  );

  const handleResetRuntime = useCallback(() => {
    const reset = seedLiveFromLinks(
      {
        ...createInitialLiveState(),
        activePageRoute: activePage?.route || '/home',
      },
      latestStateRef.current.links
    );
    setLive(reset);
    pushSnapshotToPhone(reset);
  }, [activePage, pushSnapshotToPhone]);

  const createNewComponent = (kind: UieComponentKind): UieComponentItem => {
    const count = allFlat.filter((c) => c.kind === kind).length + 1;
    const defaultLabel =
      kind === 'Button'
        ? 'Run Action'
        : kind === 'ResetButton'
          ? 'Reset'
          : kind === 'FloatingButton'
            ? 'Quick Run'
            : kind === 'ResultDisplay'
              ? 'Output Area'
              : kind === 'CheckBox'
                ? `Option ${count}`
                : kind === 'Switch'
                  ? `Toggle ${count}`
                  : kind === 'Dropdown'
                    ? `Select ${count}`
                    : kind === 'Graph'
                      ? `Live Chart ${count}`
                      : kind === 'LoadingSpinner'
                        ? 'Loading data...'
                        : kind === 'Modal'
                          ? 'Open Info Modal'
                          : kind === 'Toast'
                            ? 'Saved successfully!'
                            : kind === 'HorizontalArrangement'
                              ? `Horizontal Row ${count}`
                              : kind === 'VerticalArrangement'
                                ? `Vertical Column ${count}`
                                : kind === 'GridArrangement'
                                  ? `Grid Box ${count}`
                                  : `${kind} ${count}`;
    return {
      id: `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      kind,
      name: `${kind.charAt(0).toLowerCase()}${kind.slice(1)}${count}`,
      label: defaultLabel,
      value: kind === 'Label' || kind === 'ResultDisplay' || kind === 'Toast' ? defaultLabel : '',
      placeholder: kind === 'TextBox' ? '0' : '',
      options: kind === 'Dropdown' ? ['Option A', 'Option B', 'Option C'] : undefined,
      chartType: kind === 'Graph' ? 'bar' : undefined,
      chartLabels: kind === 'Graph' ? ['A', 'B', 'C', 'D'] : undefined,
      chartData: kind === 'Graph' ? [45, 78, 62, 91] : undefined,
      chartDataSource: kind === 'Graph' ? 'manual' : undefined,
      modalTitle: kind === 'Modal' ? 'Information Dialog' : undefined,
      modalBody: kind === 'Modal' ? 'Customize this modal message in the Edit panel.' : undefined,
      spinnerSize: kind === 'LoadingSpinner' ? 'md' : undefined,
      dataType:
        kind === 'CheckBox' || kind === 'Switch'
          ? 'boolean'
          : kind === 'TextBox' ||
              kind === 'ArrayInput' ||
              kind === 'ArrayOutput' ||
              kind === 'MatrixInput' ||
              kind === 'MatrixOutput' ||
              kind === 'Graph'
            ? 'double'
            : 'String',
      arrayLength: kind === 'ArrayInput' || kind === 'ArrayOutput' ? 4 : undefined,
      arrayLayout: kind === 'ArrayInput' || kind === 'ArrayOutput' ? 'grid' : undefined,
      arrayCols: kind === 'ArrayInput' || kind === 'ArrayOutput' ? 2 : undefined,
      arrayPlaceholders: kind === 'ArrayInput' ? ['10', '20', '30', '40'] : undefined,
      matrixRows: kind === 'MatrixInput' || kind === 'MatrixOutput' ? 2 : undefined,
      matrixCols: kind === 'MatrixInput' || kind === 'MatrixOutput' ? 2 : undefined,
      matrixPlaceholders:
        kind === 'MatrixInput'
          ? [
              ['1', '2'],
              ['3', '4'],
            ]
          : undefined,
      containerCols:
        kind === 'HorizontalArrangement' || kind === 'GridArrangement' ? 2 : undefined,
      containerGap: isContainerKind(kind) ? 'normal' : undefined,
      children: isContainerKind(kind) ? [] : undefined,
      visible: true,
      enabled: true,
    };
  };

  const addComponent = (
    kind: UieComponentKind,
    parentId: string | null = null,
    insertIndex?: number
  ) => {
    const item = createNewComponent(kind);
    setComponentsForActivePage((prev) => insertComponentInTree(prev, parentId, item, insertIndex));
    setSelectedId(item.id);
  };

  const updateSelected = (patch: Partial<UieComponentItem>) => {
    if (!selected) return;
    setComponentsForActivePage((prev) => updateComponentInTree(prev, selected.id, patch));
    // If user edits pre-filled `value` in customization pane, reflect it immediately in live preview
    if (patch.value !== undefined) {
      if (selected.kind === 'TextBox' || selected.kind === 'Dropdown') {
        handleLiveTextChange(selected.name, patch.value);
      } else if (selected.kind === 'Label' || selected.kind === 'ResultDisplay' || selected.kind === 'Toast') {
        setLive((prev) => ({
          ...prev,
          overrides: {
            ...prev.overrides,
            [selected.name]: { ...(prev.overrides[selected.name] || {}), text: patch.value },
          },
        }));
      }
    }
  };

  const removeComponent = (id: string) => {
    setComponentsForActivePage((prev) => removeComponentInTree(prev, id).next);
    if (selectedId === id) {
      setSelectedId('');
      setEditModalOpen(false);
    }
  };

  const corePalette = PALETTE_ITEMS.filter((p) => p.group === 'core');
  const layoutPalette = PALETTE_ITEMS.filter((p) => p.group === 'layout');
  const dataPalette = PALETTE_ITEMS.filter((p) => p.group === 'data');
  const feedbackPalette = PALETTE_ITEMS.filter((p) => p.group === 'feedback');

  // ALL properties visible inside customization pane (including pre-filled `value`, `navigateToPage`, and bound Links)
  const renderInspectorFields = (comp: UieComponentItem) => {
    const compLinks = links.filter((l) => l.componentName === comp.name);
    return (
      <div className="space-y-2.5 text-xs">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[10px] text-slate-500 mb-1">Component Name</label>
            <input
              value={comp.name}
              onChange={(e) => updateSelected({ name: e.target.value })}
              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
            />
          </div>
          <div>
            <label className="block text-[10px] text-slate-500 mb-1">Display Label</label>
            <input
              value={comp.label}
              onChange={(e) => updateSelected({ label: e.target.value })}
              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
            />
          </div>
        </div>

        {/* Pre-filled Value property (user input or content) — shown for all components */}
        <div>
          <label className="block text-[10px] font-semibold text-blue-600 dark:text-cyan-400 mb-1">
            Value (Pre-filled input / content)
          </label>
          <input
            value={comp.value ?? ''}
            placeholder={
              comp.kind === 'TextBox'
                ? 'Pre-filled text or number...'
                : 'Displayed content value...'
            }
            onChange={(e) => updateSelected({ value: e.target.value })}
            className="w-full px-2 py-1.5 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-blue-950/20 font-mono"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[10px] text-slate-500 mb-1">Placeholder</label>
            <input
              value={comp.placeholder}
              onChange={(e) => updateSelected({ placeholder: e.target.value })}
              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
            />
          </div>
          <div>
            <label className="block text-[10px] text-slate-500 mb-1">Data Type</label>
            <select
              value={comp.dataType}
              onChange={(e) => updateSelected({ dataType: e.target.value as UieDataType })}
              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            >
              <option value="int">int</option>
              <option value="double">double</option>
              <option value="String">String</option>
              <option value="boolean">boolean</option>
            </select>
          </div>
        </div>

        {(comp.kind === 'Button' ||
          comp.kind === 'FloatingButton' ||
          comp.kind === 'Label') && (
          <div>
            <label className="block text-[10px] text-slate-500 mb-1">
              Redirect Page (<code className="font-mono">asan.redirect</code>)
            </label>
            <select
              value={comp.navigateToPage || ''}
              onChange={(e) => updateSelected({ navigateToPage: e.target.value })}
              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            >
              <option value="">None (stay on page)</option>
              {pages.map((pg) => (
                <option key={pg.id} value={pg.route}>
                  {pg.name} ({pg.route})
                </option>
              ))}
            </select>
          </div>
        )}

        {(comp.kind === 'Label' ||
          comp.kind === 'Button' ||
          comp.kind === 'ResetButton' ||
          comp.kind === 'FloatingButton') && (
          <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[10px] text-slate-500">
                Font Awesome 5 Icon (<code className="font-mono">fas fa-play</code>)
              </label>
              {comp.faIcon && (
                <button
                  type="button"
                  onClick={() => updateSelected({ faIcon: '' })}
                  className="text-[10px] text-rose-500 hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
            <input
              value={comp.faIcon || ''}
              onChange={(e) => updateSelected({ faIcon: e.target.value })}
              placeholder="fas fa-calculator"
              className="w-full px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono text-[11px]"
            />
            <div className="flex flex-wrap gap-1">
              {COMMON_FA5_ICONS.map((ic) => (
                <button
                  key={ic.cls}
                  type="button"
                  title={`${ic.label} (${ic.cls})`}
                  onClick={() => updateSelected({ faIcon: ic.cls })}
                  className={`h-6 w-6 rounded border inline-flex items-center justify-center text-[11px] transition ${
                    comp.faIcon === ic.cls
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-cyan-400'
                      : 'border-slate-200 dark:border-slate-700 hover:border-blue-400 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <i className={ic.cls} aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        )}

        {isContainerKind(comp.kind) && (
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            {(comp.kind === 'HorizontalArrangement' || comp.kind === 'GridArrangement') && (
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">
                  Columns ({comp.kind === 'HorizontalArrangement' ? 'Horizontal' : 'Grid'})
                </label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={comp.containerCols ?? 2}
                  onChange={(e) =>
                    updateSelected({
                      containerCols: Math.max(1, Math.min(6, Number(e.target.value) || 2)),
                    })
                  }
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums"
                />
              </div>
            )}
            <div>
              <label className="block text-[10px] text-slate-500 mb-1">Spacing Gap</label>
              <select
                value={comp.containerGap || 'normal'}
                onChange={(e) => updateSelected({ containerGap: e.target.value as UieContainerGap })}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="tight">Tight</option>
                <option value="normal">Normal</option>
                <option value="loose">Loose</option>
              </select>
            </div>
          </div>
        )}

        {comp.kind === 'Dropdown' && (
          <div>
            <label className="block text-[10px] text-slate-500 mb-1">
              Options (comma-separated)
            </label>
            <input
              value={(comp.options || []).join(', ')}
              onChange={(e) =>
                updateSelected({
                  options: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                })
              }
              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
            />
          </div>
        )}

        {comp.kind === 'Graph' && (
          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">Chart Type</label>
                <select
                  value={comp.chartType || 'bar'}
                  onChange={(e) => updateSelected({ chartType: e.target.value as UieChartType })}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="bar">Bar Chart</option>
                  <option value="line">Line Chart</option>
                  <option value="area">Area Chart</option>
                  <option value="pie">Pie Chart</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">Data Source</label>
                <select
                  value={comp.chartDataSource || 'manual'}
                  onChange={(e) => {
                    const src = e.target.value as 'manual' | 'array';
                    updateSelected({ chartDataSource: src });
                    if (src === 'array') {
                      setLive((prev) => {
                        const nextData = { ...(prev.chartData || {}) };
                        delete nextData[comp.name];
                        return { ...prev, chartData: nextData };
                      });
                    }
                  }}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="manual">Manual / Code</option>
                  <option value="array">Link ArrayInput</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[10px] text-slate-500 mb-1">
                Values (comma-separated numbers)
              </label>
              <CsvNumberInput
                values={live.chartData?.[comp.name] ?? comp.chartData ?? []}
                placeholder="82, 91, 76, 95"
                onChangeValues={(nums) => {
                  updateSelected({ chartData: nums, chartDataSource: 'manual' });
                  setLive((prev) => ({
                    ...prev,
                    chartData: { ...(prev.chartData || {}), [comp.name]: nums },
                  }));
                }}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-500 mb-1">Labels (CSV)</label>
              <input
                value={(live.chartLabels?.[comp.name] ?? comp.chartLabels ?? []).join(', ')}
                placeholder="T1, T2, T3, T4"
                onChange={(e) => {
                  const labels = e.target.value.split(',').map((s) => s.trim());
                  updateSelected({ chartLabels: labels });
                  setLive((prev) => ({
                    ...prev,
                    chartLabels: { ...(prev.chartLabels || {}), [comp.name]: labels },
                  }));
                }}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
              />
            </div>
          </div>
        )}

        {comp.kind === 'Modal' && (
          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div>
              <label className="block text-[10px] text-slate-500 mb-1">Modal Title</label>
              <input
                value={comp.modalTitle || ''}
                onChange={(e) => updateSelected({ modalTitle: e.target.value })}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-500 mb-1">Modal Body</label>
              <textarea
                rows={2}
                value={comp.modalBody || ''}
                onChange={(e) => updateSelected({ modalBody: e.target.value })}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
          </div>
        )}

        {comp.kind === 'LoadingSpinner' && (
          <div>
            <label className="block text-[10px] text-slate-500 mb-1">Spinner Size</label>
            <select
              value={comp.spinnerSize || 'md'}
              onChange={(e) =>
                updateSelected({ spinnerSize: e.target.value as 'sm' | 'md' | 'lg' })
              }
              className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="sm">Small</option>
              <option value="md">Medium</option>
              <option value="lg">Large</option>
            </select>
          </div>
        )}

        {(comp.kind === 'ArrayInput' || comp.kind === 'ArrayOutput') && (
          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">Length</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={getEffectiveArrayLength(comp)}
                  onChange={(e) =>
                    updateSelected({
                      arrayLength: Math.max(1, Math.min(12, Number(e.target.value) || 1)),
                    })
                  }
                  className="w-full px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">Layout</label>
                <select
                  value={comp.arrayLayout || 'horizontal'}
                  onChange={(e) =>
                    updateSelected({ arrayLayout: e.target.value as UieArrayLayout })
                  }
                  className="w-full px-1.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="horizontal">Row</option>
                  <option value="vertical">Column</option>
                  <option value="grid">Grid</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">Cols</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={comp.arrayCols ?? 2}
                  onChange={(e) =>
                    updateSelected({
                      arrayCols: Math.max(1, Math.min(6, Number(e.target.value) || 2)),
                    })
                  }
                  className="w-full px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums"
                />
              </div>
            </div>
            {comp.kind === 'ArrayInput' && (
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">Placeholders (CSV)</label>
                <input
                  value={(comp.arrayPlaceholders || []).join(', ')}
                  onChange={(e) =>
                    updateSelected({
                      arrayPlaceholders: e.target.value.split(',').map((s) => s.trim()),
                    })
                  }
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                />
              </div>
            )}
          </div>
        )}

        {(comp.kind === 'MatrixInput' || comp.kind === 'MatrixOutput') && (
          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">Rows</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={getEffectiveMatrixDims(comp).rows}
                  onChange={(e) =>
                    updateSelected({
                      matrixRows: Math.max(1, Math.min(6, Number(e.target.value) || 1)),
                    })
                  }
                  className="w-full px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">Cols</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={getEffectiveMatrixDims(comp).cols}
                  onChange={(e) =>
                    updateSelected({
                      matrixCols: Math.max(1, Math.min(6, Number(e.target.value) || 1)),
                    })
                  }
                  className="w-full px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums"
                />
              </div>
            </div>
            {comp.kind === 'MatrixInput' && (
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">
                  Row Placeholders (CSV)
                </label>
                <textarea
                  rows={Math.max(2, getEffectiveMatrixDims(comp).rows)}
                  value={(comp.matrixPlaceholders || []).map((r) => r.join(', ')).join('\n')}
                  onChange={(e) =>
                    updateSelected({
                      matrixPlaceholders: e.target.value
                        .split(/\r?\n/)
                        .map((line) => line.split(',').map((s) => s.trim())),
                    })
                  }
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                />
              </div>
            )}
          </div>
        )}

        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] text-slate-500 mb-1">Text Color</label>
              <input
                type="color"
                value={comp.textColor || '#0f172a'}
                onChange={(e) => updateSelected({ textColor: e.target.value })}
                className="w-full h-7 rounded border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-500 mb-1">Background</label>
              <input
                type="color"
                value={comp.bgColor || '#ffffff'}
                onChange={(e) => updateSelected({ bgColor: e.target.value })}
                className="w-full h-7 rounded border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-500 mb-1">Text Size</label>
              <select
                value={comp.fontSize || 'base'}
                onChange={(e) => updateSelected({ fontSize: e.target.value as UieFontSize })}
                className="w-full h-7 px-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="sm">Small</option>
                <option value="base">Base</option>
                <option value="lg">Large</option>
              </select>
            </div>
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={comp.visible !== false}
                onChange={(e) => updateSelected({ visible: e.target.checked })}
              />
              Visible
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={comp.enabled !== false}
                onChange={(e) => updateSelected({ enabled: e.target.checked })}
              />
              Enabled
            </label>
          </div>
        </div>

        {/* Linked variables summary for this component */}
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold text-slate-500">
              Linked Vars ({compLinks.length})
            </span>
            <button
              type="button"
              onClick={() => {
                setEditModalOpen(false);
                setStudioTab('links');
              }}
              className="text-[10px] font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
            >
              Manage Links
            </button>
          </div>
          {compLinks.map((lk) => (
            <div
              key={lk.id}
              className="text-[10px] font-mono text-slate-600 dark:text-slate-300 flex items-center justify-between gap-1"
            >
              <span>
                {lk.varType} {lk.varName} ↔ .{lk.property}
              </span>
              <span className="text-blue-600 dark:text-cyan-400 truncate max-w-[100px]">
                {live.linkedVars?.[lk.varName] ?? lk.initialValue}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderPaletteGroup = (
    title: string,
    items: typeof PALETTE_ITEMS,
    accentClass: string,
    plusClass: string
  ) => (
    <div className="space-y-1.5">
      <div className="text-xs font-bold text-slate-900 dark:text-white">{title}</div>
      {items.map((item) => (
        <button
          key={item.kind}
          type="button"
          draggable
          onDragStart={() => {
            setDraggingPaletteKind(item.kind);
            setDraggingId(null);
          }}
          onDragEnd={() => setDraggingPaletteKind(null)}
          onClick={() =>
            addComponent(
              item.kind,
              selected && isContainerKind(selected.kind) ? selected.id : null
            )
          }
          className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-left transition ${accentClass}`}
        >
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {item.label}
            </div>
            <div className="text-[10px] text-slate-500 truncate">{item.hint}</div>
          </div>
          <Plus className={`w-3.5 h-3.5 shrink-0 ${plusClass}`} />
        </button>
      ))}
    </div>
  );

  const renderPhonePreview = (badge: string) => (
    <div className="w-full max-w-[356px] aspect-[9/19] shrink-0 rounded-[2.6rem] border-[6px] border-slate-900 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 shadow-2xl overflow-hidden flex flex-col">
      {/* Status Bar & Dynamic Island */}
      <div className="shrink-0 bg-slate-900 text-white px-5 pt-2.5 pb-2 flex items-center justify-between text-[10px] font-mono">
        <span className="w-12">9:41</span>
        <div className="h-4 w-20 rounded-full bg-black/90 ring-1 ring-slate-800" />
        <span className="w-16 text-right truncate">{badge}</span>
      </div>
      {/* App Bar */}
      <div className="shrink-0 px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
          {appName}
        </span>
        <span className="text-[10px] font-mono text-blue-600 dark:text-cyan-400 shrink-0">
          {activePage?.route}
        </span>
      </div>
      {/* Scrollable Screen Viewport */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3.5 flex flex-col">
        <AsanUieMobileRenderer
          components={components}
          arrangement={arrangement}
          gridCols={gridCols}
          customCss={customCss}
          live={live}
          running={running}
          interactiveMode={studioTab === 'designer' ? canvasMode : 'preview'}
          selectedId={selectedId}
          onSelectComponent={setSelectedId}
          onEditComponent={(id) => {
            setSelectedId(id);
            setEditModalOpen(true);
          }}
          onDeleteComponent={removeComponent}
          onTextChange={handleLiveTextChange}
          onCheckChange={handleLiveCheckChange}
          onArrayCellChange={handleLiveArrayCellChange}
          onMatrixCellChange={handleLiveMatrixCellChange}
          onButtonClick={() => void runAsyncHandler()}
          onNavigate={handleNavigateToPage}
          onReset={handleResetRuntime}
          onOpenModal={(name) =>
            setLive((prev) => ({
              ...prev,
              openModals: { ...prev.openModals, [name]: true },
            }))
          }
          onCloseModal={(name) =>
            setLive((prev) => ({
              ...prev,
              openModals: { ...prev.openModals, [name]: false },
            }))
          }
          onDismissToast={() => setLive((prev) => ({ ...prev, toastText: null }))}
          onDragStartItem={(id) => {
            setDraggingId(id);
            setDraggingPaletteKind(null);
          }}
          onDropBeforeItem={(parentId, idx) => {
            if (draggingPaletteKind) {
              addComponent(draggingPaletteKind, parentId, idx);
              setDraggingPaletteKind(null);
            } else if (draggingId) {
              setComponentsForActivePage((prev) =>
                moveComponentInTree(prev, draggingId, parentId, idx)
              );
              setDraggingId(null);
            }
          }}
          onDropInsideContainer={(parentId) => {
            if (draggingPaletteKind) {
              addComponent(draggingPaletteKind, parentId);
              setDraggingPaletteKind(null);
            } else if (draggingId) {
              setComponentsForActivePage((prev) =>
                moveComponentInTree(prev, draggingId, parentId)
              );
              setDraggingId(null);
            }
          }}
        />
      </div>
      {/* Bottom Gesture / Home Indicator Bar */}
      <div className="shrink-0 h-6 bg-white/90 dark:bg-slate-900/90 border-t border-slate-200/70 dark:border-slate-800/70 flex items-center justify-center">
        <div className="w-28 h-1 rounded-full bg-slate-900/80 dark:bg-slate-300/60" />
      </div>
    </div>
  );

  // Render Projects Home when not inside a standalone workspace
  if (viewMode === 'home') {
    return (
      <>
        <input
          ref={xmlFileInputRef}
          type="file"
          accept=".xml,.asan.xml,text/xml,application/xml"
          onChange={(e) => void handleImportXmlFile(e)}
          className="hidden"
        />
        <AsanUieProjectsHome
          savedApps={savedApps}
          notice={storageNotice}
          onDismissNotice={() => setStorageNotice(null)}
          onCreateApp={handleCreateNewApp}
          onUpdateAppSpecs={handleUpdateSpecsOnHome}
          onDuplicateApp={handleDuplicateApp}
          onOpenApp={openAppInWorkspace}
          onExportXml={(app) => {
            downloadUieAppXml(app);
            showNotice('ok', `Downloaded XML for "${app.name}".`);
          }}
          onImportXmlClick={() => xmlFileInputRef.current?.click()}
          onDeleteApp={(id) => {
            const target = savedApps.find((a) => a.id === id);
            setSavedApps(deleteUieAppFromStorage(id));
            if (currentAppId === id) setCurrentAppId(null);
            if (target) showNotice('ok', `Deleted "${target.name}".`);
          }}
          onOpenDemoApp={handleOpenDemoApp}
        />
      </>
    );
  }

  // Standalone App Workspace
  return (
    <div className="space-y-4">
      <input
        ref={xmlFileInputRef}
        type="file"
        accept=".xml,.asan.xml,text/xml,application/xml"
        onChange={(e) => void handleImportXmlFile(e)}
        className="hidden"
      />

      {/* Clean Standalone Workspace Header (no screenshot bar inside editor) */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              handleSaveCurrentApp();
              setTimerEnabled(false);
              setViewMode('home');
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Projects
          </button>

          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
              <span className="truncate">{appName}</span>
              <span className="text-[10px] font-mono font-normal text-slate-500">
                {packageName} · v{appVersion}
              </span>
              {roomCode && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                  <Wifi className="w-3.5 h-3.5" />
                  {roomCode} ({peerCount})
                </span>
              )}
            </h2>
          </div>

          {/* Pages Dropdown for editing UI per page */}
          <div className="inline-flex items-center gap-1.5 pl-2 border-l border-slate-200 dark:border-slate-700 text-xs">
            <span className="text-[10px] font-semibold text-slate-500">Page:</span>
            <select
              value={activePageId}
              aria-label="Active page"
              onChange={(e) => {
                const pg = pages.find((p) => p.id === e.target.value);
                if (!pg) return;
                setActivePageId(pg.id);
                setSelectedId(pg.components[0]?.id || '');
                setLive((prev) => ({ ...prev, activePageRoute: pg.route }));
              }}
              className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold font-mono text-[11px]"
            >
              {pages.map((pg) => (
                <option key={pg.id} value={pg.id}>
                  {pg.name} ({pg.route})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setNewPageModalOpen(true)}
              title="Add new page"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-blue-300 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-cyan-300 font-semibold text-[11px]"
            >
              <Plus className="w-3 h-3" /> Page
            </button>
            {pages.length > 1 && (
              <button
                type="button"
                onClick={handleDeleteCurrentPage}
                title="Delete current page"
                className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {studioTab === 'designer' && (
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => setCanvasMode('edit')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold whitespace-nowrap ${
                  canvasMode === 'edit'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" /> Edit
              </button>
              <button
                type="button"
                onClick={() => setCanvasMode('preview')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold whitespace-nowrap ${
                  canvasMode === 'preview'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Eye className="w-3.5 h-3.5" /> Preview
              </button>
            </div>
          )}

          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-950">
            {(
              [
                ['designer', 'Studio', Smartphone],
                ['links', 'Links', Link2],
                ['code', 'Code', Code2],
                ['css', 'CSS', FileCode2],
                ['docs', 'Docs', BookOpen],
              ] as Array<[StudioTab, string, React.ComponentType<{ className?: string }>]>
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setStudioTab(id)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold whitespace-nowrap ${
                  studioTab === id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setDuplicateModalOpen(true)}
            title="Duplicate this app with a new package name or version"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
          >
            <Copy className="w-3.5 h-3.5" /> Duplicate
          </button>

          <button
            type="button"
            onClick={() => setSpecsModalOpen(true)}
            title="App specifications, layout & timer"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
          >
            <Settings2 className="w-3.5 h-3.5" /> Specs
          </button>

          <button
            type="button"
            onClick={handleSaveCurrentApp}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
          >
            <Save className="w-3.5 h-3.5 text-blue-600" /> Save
          </button>

          <button
            type="button"
            onClick={() => {
              const rec = buildCurrentAppRecord();
              downloadUieAppXml(rec);
              showNotice('ok', `Downloaded XML for "${rec.name}".`);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold"
          >
            <Download className="w-3.5 h-3.5" /> XML
          </button>

          <button
            type="button"
            onClick={() => {
              if (!roomCode) setRoomCode(makeRoomCode());
              setPairModalOpen(true);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-semibold"
          >
            <QrCode className="w-3.5 h-3.5" /> {roomCode ? 'Paired' : 'Phone'}
          </button>

          <button
            type="button"
            onClick={() => void runAsyncHandler()}
            disabled={running}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold"
          >
            <Play className="w-3.5 h-3.5" /> {running ? 'Running...' : 'Run UI'}
          </button>
        </div>
      </div>

      {storageNotice && (
        <div
          className={`rounded-xl px-3.5 py-2 text-xs font-medium flex items-center justify-between gap-2 border ${
            storageNotice.kind === 'ok'
              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span>{storageNotice.text}</span>
          <button
            type="button"
            onClick={() => setStorageNotice(null)}
            className="opacity-70 hover:opacity-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {studioTab === 'docs' ? (
        <AsanPackageDocsPanel />
      ) : studioTab === 'links' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7">
            <AsanUieLinksPanel
              links={links}
              allComponents={allComponentsAcrossPages}
              live={live}
              onAddLink={(lnk) => {
                const next = [...links, lnk];
                setLinks(next);
                setLive((prev) => applyVarValueToLive(prev, next, lnk.varName, lnk.initialValue));
              }}
              onUpdateLink={(id, patch) => {
                setLinks((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
              }}
              onDeleteLink={(id) => setLinks((prev) => prev.filter((l) => l.id !== id))}
              onSetLiveVar={(varName, rawValue) => {
                setLive((prev) => applyVarValueToLive(prev, links, varName, rawValue));
              }}
            />
          </div>
          <div className="lg:col-span-5 flex justify-center">
            {renderPhonePreview('LINK LIVE')}
          </div>
        </div>
      ) : studioTab === 'code' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <Code2 className="w-4 h-4 text-blue-600" />
                  UIE Code Editor ({LANGUAGE_META.find((l) => l.id === language)?.label})
                </h3>
                {isCodeEdited && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                    Edited
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={handleCompileCode}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-semibold"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Compile
                </button>
                {isCodeEdited && (
                  <button
                    type="button"
                    onClick={handleRegenerateCode}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
                  >
                    Reset from UI
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    try {
                      void navigator.clipboard.writeText(activeCode);
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1600);
                    } catch {
                      // ignore
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Use <code className="font-mono">methodName()</code> for body args, primitive arrays (<code className="font-mono">int[] marks = {'{'}82,91{'}'};</code>), <code className="font-mono">link.set(&quot;var&quot;, val)</code>, and <code className="font-mono">redirect.go(&quot;/details&quot;)</code>.
            </p>
            <SyntaxHighlightedCodeEditor
              code={activeCode}
              language={toHighlighterLang(language)}
              onChange={handleCodeChange}
              errorLines={codeErrorLines}
              focusLine={codeFocusLine}
              rows={22}
            />
            {codeCompileStatus === 'ok' && (
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Compile simulation passed with no syntax errors.
              </div>
            )}
            {codeDiags.length > 0 && (
              <div className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-2.5 space-y-1">
                {codeDiags.map((d, i) => (
                  <button
                    key={`${d.line}-${i}`}
                    type="button"
                    onClick={() => {
                      setCodeFocusLine(d.line);
                      window.setTimeout(() => setCodeFocusLine(null), 50);
                    }}
                    className="w-full text-left flex items-start gap-2 px-2 py-1 rounded hover:bg-rose-100/70 dark:hover:bg-rose-900/40 text-xs text-rose-700 dark:text-rose-300"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span className="font-mono font-semibold shrink-0">L{d.line}</span>
                    <span>{d.message}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="lg:col-span-5 flex justify-center">
            {renderPhonePreview('CODE LIVE')}
          </div>
        </div>
      ) : studioTab === 'css' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white font-mono">
                  styles.css
                </h3>
                <p className="text-xs text-slate-500">
                  Target any component by <code className="font-mono">#name</code> or{' '}
                  <code className="font-mono">.asan-Kind</code> (safe style subset, synced to mobile).
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  try {
                    void navigator.clipboard.writeText(customCss);
                    setCopiedCss(true);
                    window.setTimeout(() => setCopiedCss(false), 1600);
                  } catch {
                    // ignore
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                {copiedCss ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCss ? 'Copied' : 'Copy CSS'}
              </button>
            </div>
            <textarea
              rows={18}
              value={customCss}
              onChange={(e) => setCustomCss(e.target.value)}
              spellCheck={false}
              className="w-full rounded-xl bg-slate-950 text-emerald-200 p-4 text-xs font-mono leading-relaxed focus:outline-none"
            />
          </div>
          <div className="lg:col-span-5 flex justify-center">
            {renderPhonePreview('CSS LIVE')}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {canvasMode === 'edit' && (
            <div className="lg:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-3.5 max-h-[760px] overflow-y-auto">
              {renderPaletteGroup(
                'Core UI & Inputs',
                corePalette,
                'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:border-blue-500',
                'text-blue-600'
              )}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                {renderPaletteGroup(
                  'Nested Layouts',
                  layoutPalette,
                  'border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/50 dark:bg-indigo-950/30 hover:border-indigo-500',
                  'text-indigo-600'
                )}
              </div>
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                {renderPaletteGroup(
                  'Graphs, Arrays & Matrices',
                  dataPalette,
                  'border-cyan-200 dark:border-cyan-900/70 bg-cyan-50/50 dark:bg-cyan-950/30 hover:border-cyan-500',
                  'text-cyan-600'
                )}
              </div>
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                {renderPaletteGroup(
                  'Feedback & Overlays',
                  feedbackPalette,
                  'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/30 hover:border-emerald-500',
                  'text-emerald-600'
                )}
              </div>
            </div>
          )}

          <div
            className={`${
              canvasMode === 'preview' ? 'lg:col-span-7' : 'lg:col-span-5'
            } flex flex-col items-center`}
          >
            {renderPhonePreview(canvasMode === 'preview' ? 'PREVIEW' : 'EDIT')}
            {canvasMode === 'preview' && (
              <p className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                Preview Mode shows the true mobile UI (no drag, edit, or delete controls).
              </p>
            )}
          </div>

          <div
            className={`${canvasMode === 'preview' ? 'lg:col-span-5' : 'lg:col-span-4'} space-y-4`}
          >
            {canvasMode === 'edit' && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                    <LayoutGrid className="w-3.5 h-3.5 text-blue-600" />
                    Component Properties
                  </span>
                  {selected && (
                    <button
                      type="button"
                      onClick={() => setEditModalOpen(true)}
                      className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                    >
                      Popout
                    </button>
                  )}
                </div>
                {!selected ? (
                  <p className="text-xs text-slate-500">
                    Select any component on <strong>{activePage?.name}</strong> to edit all its properties.
                  </p>
                ) : (
                  renderInspectorFields(selected)
                )}
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Action Script (<code className="font-mono">asan.util / link / redirect</code>)
                </div>
              </div>
              <textarea
                rows={4}
                value={domScript}
                onChange={(e) => setDomScript(e.target.value)}
                className="w-full rounded-lg bg-slate-950 text-cyan-200 p-2.5 text-[11px] font-mono leading-relaxed focus:outline-none"
              />
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                  <Code2 className="w-3.5 h-3.5 text-blue-600" />
                  {LANGUAGE_META.find((l) => l.id === language)?.label} Code
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleCompileCode}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[10px] font-semibold"
                  >
                    <CheckCircle2 className="w-3 h-3" /> Compile
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudioTab('code')}
                    title="Expand Code Editor"
                    className="p-1 rounded-md border border-slate-200 dark:border-slate-700"
                  >
                    <Maximize2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <SyntaxHighlightedCodeEditor
                code={activeCode}
                language={toHighlighterLang(language)}
                onChange={handleCodeChange}
                errorLines={codeErrorLines}
                focusLine={codeFocusLine}
                rows={8}
              />
            </div>
          </div>
        </div>
      )}

      {/* App Specifications Modal (layout, action, timer, package specs) */}
      {specsModalOpen && (
        <ProjectSpecsModal
          title={`App Specs — ${appName}`}
          submitLabel="Apply Specs"
          existingApps={savedApps}
          excludeAppId={currentAppId ?? undefined}
          initial={{
            name: appName,
            packageName,
            version: appVersion,
            description: appDescription,
            language,
            arrangement,
            gridCols,
            actionMode,
            timerIntervalMs,
            timerEnabled,
          }}
          onClose={() => setSpecsModalOpen(false)}
          onSubmit={handleApplyWorkspaceSpecs}
          onResetRuntime={() => {
            handleResetRuntime();
            showNotice('ok', 'Runtime state reset.');
          }}
        />
      )}

      {/* Duplicate Current App Modal */}
      {duplicateModalOpen && (() => {
        let suggestedVer = suggestNextVersion(appVersion);
        let guard = 0;
        while (
          findPackageVersionConflict(savedApps, packageName, suggestedVer) &&
          guard < 100
        ) {
          suggestedVer = suggestNextVersion(suggestedVer);
          guard += 1;
        }
        return (
          <ProjectSpecsModal
            title={`Duplicate App — ${appName}`}
            submitLabel="Create Copy & Open"
            existingApps={savedApps}
            initial={{
              name: `${appName} (Copy)`,
              packageName,
              version: suggestedVer,
              description: appDescription,
              language,
              arrangement,
              gridCols,
              actionMode,
              timerIntervalMs,
              timerEnabled,
            }}
            onClose={() => setDuplicateModalOpen(false)}
            onSubmit={handleDuplicateCurrentApp}
          />
        );
      })()}

      {/* Add New Page Modal */}
      {newPageModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          onClick={() => setNewPageModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
          >
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Add New App Page</h3>
              <p className="text-xs text-slate-500">
                Use <code className="font-mono">asan.redirect.go(&quot;{slugifyRoute(newPageName || 'NewPage')}&quot;)</code> to navigate here.
              </p>
            </div>
            <input
              autoFocus
              value={newPageName}
              placeholder="Results"
              onChange={(e) => setNewPageName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddPage();
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs font-medium"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewPageModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddPage}
                className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                Add Page
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Component Popout Customization Modal */}
      {editModalOpen && selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          onClick={() => setEditModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Edit {selected.kind}
                </h3>
                <p className="text-xs text-slate-500">All properties including pre-filled value and redirects.</p>
              </div>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderInspectorFields(selected)}
            <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Connect Phone QR Modal */}
      {pairModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          onClick={() => setPairModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Connect Mobile Device
                </h3>
                <p className="text-xs text-slate-500">
                  Scan this QR code to test all pages, links, CSS, and timers live.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPairModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {qrDataUrl && (
              <div className="flex justify-center">
                <img
                  src={qrDataUrl}
                  alt="Mobile test QR code"
                  className="w-48 h-48 rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-2"
                />
              </div>
            )}
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-2 text-xs">
              <div>
                <div className="text-[10px] text-slate-500">Room Code</div>
                <div className="font-mono font-bold text-base tracking-widest text-slate-900 dark:text-white">
                  {roomCode}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-slate-500">Status</div>
                <div className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {wsStatus} · {peerCount} device{peerCount === 1 ? '' : 's'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!mobileJoinUrl) return;
                  try {
                    void navigator.clipboard.writeText(mobileJoinUrl);
                    setCopiedLink(true);
                    window.setTimeout(() => setCopiedLink(false), 1800);
                  } catch {
                    // ignore
                  }
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLink ? 'Link Copied' : 'Copy Phone Link'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoomCode(null);
                  setPairModalOpen(false);
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-xs font-semibold"
              >
                <Unplug className="w-3.5 h-3.5" /> Stop
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
