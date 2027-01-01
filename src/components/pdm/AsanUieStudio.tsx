import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  Eye,
  FileCode2,
  FolderOpen,
  LayoutGrid,
  Maximize2,
  MoveHorizontal,
  MoveVertical,
  Pencil,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Smartphone,
  Square,
  Timer as TimerIcon,
  Trash2,
  Unplug,
  Upload,
  Wifi,
  X,
} from 'lucide-react';
import {
  ACTION_META,
  COMMON_FA5_ICONS,
  createInitialLiveState,
  DEFAULT_CUSTOM_CSS,
  DEFAULT_DOM_SCRIPT,
  executeUieProgramAsync,
  findComponentById,
  flattenComponents,
  generateNormalUieCode,
  getEffectiveArrayLength,
  getEffectiveMatrixDims,
  INITIAL_COMPONENTS,
  insertComponentInTree,
  isContainerKind,
  LANGUAGE_META,
  moveComponentInTree,
  PALETTE_ITEMS,
  removeComponentInTree,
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
  type UieRemoteEvent,
  type UieSyncSnapshot,
} from '../../lib/pdm/asanUieRuntime';
import { AsanUieMobileRenderer } from './AsanUieMobileRenderer';
import { AsanPackageDocsPanel } from './AsanPackageDocsPanel';
import { SyntaxHighlightedCodeEditor } from './SyntaxHighlightedCodeEditor';
import { simulateCompileErrors, type CodeDiagnostic } from '../../lib/pdm/errorLineDetector';
import {
  deleteUieAppFromStorage,
  downloadUieAppXml,
  loadSavedUieApps,
  makeSavedAppId,
  parseUieAppFromXml,
  saveUieAppToStorage,
  type SavedUieApp,
} from '../../lib/pdm/asanUieStorage';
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

type StudioTab = 'designer' | 'code' | 'css' | 'docs';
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
  const [studioTab, setStudioTab] = useState<StudioTab>('designer');
  const [canvasMode, setCanvasMode] = useState<CanvasMode>('edit');
  const [appName, setAppName] = useState('Marks & Matrix Lab');
  const [language, setLanguage] = useState<UieLanguage>('java');
  const [arrangement, setArrangement] = useState<UieArrangement>('vertical');
  const [gridCols, setGridCols] = useState<number>(2);
  const [actionMode, setActionMode] = useState<UieActionMode>('arrayStats');
  const [components, setComponents] = useState<UieComponentItem[]>(INITIAL_COMPONENTS);
  const [selectedId, setSelectedId] = useState<string>('c-graph');
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [customCss, setCustomCss] = useState<string>(DEFAULT_CUSTOM_CSS);
  const [domScript, setDomScript] = useState<string>(DEFAULT_DOM_SCRIPT);
  const [userCodeByLang, setUserCodeByLang] = useState<Partial<Record<UieLanguage, string>>>({});
  const [codeDiags, setCodeDiags] = useState<CodeDiagnostic[]>([]);
  const [codeCompileStatus, setCodeCompileStatus] = useState<'idle' | 'ok' | 'error'>('idle');
  const [codeFocusLine, setCodeFocusLine] = useState<number | null>(null);
  const [live, setLive] = useState<UieLiveState>(() => createInitialLiveState());
  const [running, setRunning] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedCss, setCopiedCss] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [draggingPaletteKind, setDraggingPaletteKind] = useState<UieComponentKind | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  // useTimer live repeating updates
  const [timerEnabled, setTimerEnabled] = useState(false);
  const [timerIntervalMs, setTimerIntervalMs] = useState(2000);

  // localStorage saved apps & XML export/import state
  const [currentAppId, setCurrentAppId] = useState<string | null>(null);
  const [savedApps, setSavedApps] = useState<SavedUieApp[]>(() => loadSavedUieApps());
  const [savedModalOpen, setSavedModalOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [storageNotice, setStorageNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const xmlFileInputRef = useRef<HTMLInputElement | null>(null);

  // Mobile pairing state (uses existing /ws/pair relay)
  const [pairModalOpen, setPairModalOpen] = useState(false);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [wsStatus, setWsStatus] = useState<'idle' | 'connecting' | 'connected'>('idle');
  const [peerCount, setPeerCount] = useState(0);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const clientIdRef = useRef(
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `host-${Math.random().toString(36).slice(2, 9)}`
  );
  const latestStateRef = useRef({
    appName,
    language,
    arrangement,
    gridCols,
    actionMode,
    components,
    customCss,
    live,
    domScript,
    timerIntervalMs,
  });
  latestStateRef.current = {
    appName,
    language,
    arrangement,
    gridCols,
    actionMode,
    components,
    customCss,
    live,
    domScript,
    timerIntervalMs,
  };

  const allFlat = useMemo(() => flattenComponents(components), [components]);
  const selected = useMemo(
    () => (selectedId ? findComponentById(components, selectedId) : null),
    [components, selectedId]
  );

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

  const showStorageNotice = useCallback((kind: 'ok' | 'error', text: string) => {
    setStorageNotice({ kind, text });
    window.setTimeout(() => {
      setStorageNotice((curr) => (curr?.text === text ? null : curr));
    }, 3200);
  }, []);

  const buildCurrentAppRecord = useCallback(
    (overrideId?: string): SavedUieApp => ({
      id: overrideId ?? currentAppId ?? makeSavedAppId(),
      name: appName.trim() || 'Untitled ASAN App',
      language,
      arrangement,
      gridCols,
      actionMode,
      components,
      customCss,
      domScript,
      userCodeByLang,
      timerIntervalMs,
      updatedAt: Date.now(),
    }),
    [
      currentAppId,
      appName,
      language,
      arrangement,
      gridCols,
      actionMode,
      components,
      customCss,
      domScript,
      userCodeByLang,
      timerIntervalMs,
    ]
  );

  const handleSaveApp = useCallback(
    (saveAsNew = false) => {
      const record = buildCurrentAppRecord(saveAsNew ? makeSavedAppId() : undefined);
      setCurrentAppId(record.id);
      const next = saveUieAppToStorage(record);
      setSavedApps(next);
      showStorageNotice('ok', `Saved "${record.name}" to browser storage.`);
    },
    [buildCurrentAppRecord, showStorageNotice]
  );

  const handleLoadApp = useCallback(
    (app: SavedUieApp) => {
      setTimerEnabled(false);
      setCurrentAppId(app.id);
      setAppName(app.name);
      setLanguage(app.language);
      setArrangement(app.arrangement);
      setGridCols(app.gridCols);
      setActionMode(app.actionMode);
      setComponents(app.components);
      setCustomCss(app.customCss);
      setDomScript(app.domScript);
      setUserCodeByLang(app.userCodeByLang || {});
      setTimerIntervalMs(app.timerIntervalMs || 2000);
      setSelectedId(app.components[0]?.id || '');
      setCodeDiags([]);
      setCodeCompileStatus('idle');
      setLive(createInitialLiveState());
      setSavedModalOpen(false);
      showStorageNotice('ok', `Loaded "${app.name}".`);
    },
    [showStorageNotice]
  );

  const handleDownloadXml = useCallback(
    (target?: SavedUieApp) => {
      const record = target ?? buildCurrentAppRecord();
      downloadUieAppXml(record);
      showStorageNotice('ok', `Downloaded XML for "${record.name}".`);
    },
    [buildCurrentAppRecord, showStorageNotice]
  );

  const handleImportXmlFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const imported = parseUieAppFromXml(text);
        const next = saveUieAppToStorage(imported);
        setSavedApps(next);
        handleLoadApp(imported);
        showStorageNotice('ok', `Imported & saved "${imported.name}" from XML.`);
      } catch (err) {
        showStorageNotice(
          'error',
          err instanceof Error ? err.message : 'Failed to import XML file.'
        );
      }
    },
    [handleLoadApp, showStorageNotice]
  );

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
      language: s.language,
      arrangement: s.arrangement,
      gridCols: s.gridCols,
      actionMode: s.actionMode,
      components: s.components,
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
        const result = await executeUieProgramAsync(
          s.components,
          baseLive ?? s.live,
          s.actionMode,
          scriptToRun,
          (partial) => {
            setLive(partial);
            pushSnapshotToPhone(partial);
          }
        );
        setLive(result);
        pushSnapshotToPhone(result);
      } finally {
        setRunning(false);
      }
    },
    [pushSnapshotToPhone, userCodeByLang]
  );

  // Live useTimer(intervalMs, body) execution loop
  useEffect(() => {
    if (!timerEnabled) return;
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
  }, [timerEnabled, timerIntervalMs, pushSnapshotToPhone, runAsyncHandler]);

  useEffect(() => {
    if (wsStatus === 'connected' && roomCode) {
      pushSnapshotToPhone();
    }
  }, [appName, language, arrangement, gridCols, actionMode, components, customCss, live, wsStatus, roomCode, pushSnapshotToPhone]);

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
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'ping' }));
      }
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
          if (event.type === 'text' && event.name) {
            setLive((prev) => ({
              ...prev,
              textValues: { ...prev.textValues, [event.name!]: String(event.value ?? '') },
            }));
          } else if (event.type === 'check' && event.name) {
            setLive((prev) => ({
              ...prev,
              checkValues: { ...prev.checkValues, [event.name!]: Boolean(event.value) },
            }));
          } else if (event.type === 'array_cell' && event.name && typeof event.index === 'number') {
            setLive((prev) => {
              const copy = [...(prev.arrayValues[event.name!] || [])];
              copy[event.index!] = String(event.value ?? '');
              return { ...prev, arrayValues: { ...prev.arrayValues, [event.name!]: copy } };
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
          } else if (event.type === 'button_click') {
            void runAsyncHandler();
          } else if (event.type === 'reset') {
            const resetState = createInitialLiveState();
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
  }, [roomCode, pushSnapshotToPhone, runAsyncHandler]);

  const createNewComponent = (kind: UieComponentKind): UieComponentItem => {
    const count = allFlat.filter((c) => c.kind === kind).length + 1;
    return {
      id: `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      kind,
      name: `${kind.charAt(0).toLowerCase()}${kind.slice(1)}${count}`,
      label:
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
                                    : `${kind} ${count}`,
      placeholder: kind === 'TextBox' ? '0' : '',
      options: kind === 'Dropdown' ? ['Option A', 'Option B', 'Option C'] : undefined,
      chartType: kind === 'Graph' ? 'bar' : undefined,
      chartLabels: kind === 'Graph' ? ['A', 'B', 'C', 'D'] : undefined,
      chartData: kind === 'Graph' ? [45, 78, 62, 91] : undefined,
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
    setComponents((prev) => insertComponentInTree(prev, parentId, item, insertIndex));
    setSelectedId(item.id);
  };

  const updateSelected = (patch: Partial<UieComponentItem>) => {
    if (!selected) return;
    setComponents((prev) => updateComponentInTree(prev, selected.id, patch));
  };

  const removeComponent = (id: string) => {
    setComponents((prev) => removeComponentInTree(prev, id).next);
    if (selectedId === id) {
      setSelectedId('');
      setEditModalOpen(false);
    }
  };

  const handleResetRuntime = () => {
    setTimerEnabled(false);
    const reset = createInitialLiveState();
    setLive(reset);
    pushSnapshotToPhone(reset);
  };

  const corePalette = PALETTE_ITEMS.filter((p) => p.group === 'core');
  const layoutPalette = PALETTE_ITEMS.filter((p) => p.group === 'layout');
  const dataPalette = PALETTE_ITEMS.filter((p) => p.group === 'data');
  const feedbackPalette = PALETTE_ITEMS.filter((p) => p.group === 'feedback');

  const renderInspectorFields = (comp: UieComponentItem) => (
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

      {(comp.kind === 'Label' ||
        comp.kind === 'Button' ||
        comp.kind === 'ResetButton' ||
        comp.kind === 'FloatingButton') && (
        <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[10px] text-slate-500">
              Font Awesome 5 Icon (e.g. <code className="font-mono">fas fa-play</code>)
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
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            In Java code: <code className="font-mono">int[] vals = {'{'}82, 91, 76, 95{'}'}; {comp.name}.setData(vals);</code>
          </p>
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

      {comp.kind === 'TextBox' && (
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
                onChange={(e) => updateSelected({ arrayLayout: e.target.value as UieArrayLayout })}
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
              <label className="block text-[10px] text-slate-500 mb-1">Row Placeholders (CSV)</label>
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
    </div>
  );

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

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
            <span>ASAN UIE · Mobile App UI Studio</span>
            {roomCode && (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                <Wifi className="w-3.5 h-3.5" />
                {roomCode} ({peerCount})
              </span>
            )}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Graphs, modals, toasts, FABs, custom <code className="font-mono">styles.css</code>, separate <code className="font-mono">Asyn</code> / <code className="font-mono">Await</code>, and live <code className="font-mono">useTimer</code>.
          </p>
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
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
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
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <Eye className="w-3.5 h-3.5" /> Preview
              </button>
            </div>
          )}

          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => setStudioTab('designer')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold whitespace-nowrap ${
                studioTab === 'designer'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" /> Studio
            </button>
            <button
              type="button"
              onClick={() => setStudioTab('code')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold whitespace-nowrap ${
                studioTab === 'code'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" /> Code Editor
            </button>
            <button
              type="button"
              onClick={() => setStudioTab('css')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold whitespace-nowrap ${
                studioTab === 'css'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              <FileCode2 className="w-3.5 h-3.5" /> styles.css
            </button>
            <button
              type="button"
              onClick={() => setStudioTab('docs')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold whitespace-nowrap ${
                studioTab === 'docs'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" /> Docs
            </button>
          </div>

          <input
            ref={xmlFileInputRef}
            type="file"
            accept=".xml,.asan.xml,text/xml,application/xml"
            onChange={(e) => void handleImportXmlFile(e)}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => handleSaveApp(false)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5 text-blue-600" /> Save
          </button>

          <button
            type="button"
            onClick={() => setSavedModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold whitespace-nowrap tabular-nums"
          >
            <FolderOpen className="w-3.5 h-3.5 text-amber-600" /> Apps ({savedApps.length})
          </button>

          <button
            type="button"
            onClick={() => {
              if (!roomCode) setRoomCode(makeRoomCode());
              setPairModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-semibold whitespace-nowrap"
          >
            <QrCode className="w-3.5 h-3.5" />
            {roomCode ? 'Paired' : 'Connect Phone'}
          </button>

          {(studioTab === 'designer' || studioTab === 'code') && (
            <button
              type="button"
              onClick={() => void runAsyncHandler()}
              disabled={running}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" /> {running ? 'Running...' : 'Run UI'}
            </button>
          )}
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
      ) : studioTab === 'code' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <Code2 className="w-4 h-4 text-blue-600" />
                  UIE Code Editor
                </h3>
                <select
                  value={language}
                  onChange={(e) => {
                    setLanguage(e.target.value as UieLanguage);
                    setCodeCompileStatus('idle');
                    setCodeDiags([]);
                  }}
                  aria-label="Target language"
                  className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                >
                  {LANGUAGE_META.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label} ({l.ext})
                    </option>
                  ))}
                </select>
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
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset from UI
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
              Edit your full UIE program directly. Use <code className="font-mono">methodName()</code> for event listener and timer body arguments, then click <strong>Compile</strong> or <strong>Run UI</strong> to apply UI updates live.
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

          <div className="lg:col-span-5 flex flex-col items-center gap-2">
            <div className="w-full max-w-[380px] rounded-[2rem] border-4 border-slate-900 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 shadow-xl overflow-hidden">
              <div className="bg-slate-900 text-white px-5 py-2 flex items-center justify-between text-[10px] font-mono">
                <span>9:41</span>
                <div className="h-3.5 w-20 rounded-full bg-slate-800" />
                <span>CODE LIVE</span>
              </div>
              <div className="px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {appName}
                </span>
                <button
                  type="button"
                  onClick={handleResetRuntime}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white"
                >
                  <RefreshCw className="w-3 h-3" /> Reset
                </button>
              </div>
              <div className="p-3.5 max-h-[600px] overflow-y-auto">
                <AsanUieMobileRenderer
                  components={components}
                  arrangement={arrangement}
                  gridCols={gridCols}
                  customCss={customCss}
                  live={live}
                  running={running}
                  interactiveMode="preview"
                  onTextChange={(name, value) =>
                    setLive((p) => ({ ...p, textValues: { ...p.textValues, [name]: value } }))
                  }
                  onCheckChange={(name, checked) =>
                    setLive((p) => ({ ...p, checkValues: { ...p.checkValues, [name]: checked } }))
                  }
                  onArrayCellChange={(name, index, value) =>
                    setLive((prev) => {
                      const copy = [...(prev.arrayValues[name] || [])];
                      copy[index] = value;
                      return { ...prev, arrayValues: { ...prev.arrayValues, [name]: copy } };
                    })
                  }
                  onMatrixCellChange={(name, row, col, value) =>
                    setLive((prev) => {
                      const grid = (prev.matrixValues[name] || []).map((r) => [...r]);
                      if (!grid[row]) grid[row] = [];
                      grid[row][col] = value;
                      return { ...prev, matrixValues: { ...prev.matrixValues, [name]: grid } };
                    })
                  }
                  onButtonClick={() => void runAsyncHandler()}
                  onReset={handleResetRuntime}
                  onOpenModal={(name) =>
                    setLive((p) => ({ ...p, openModals: { ...p.openModals, [name]: true } }))
                  }
                  onCloseModal={(name) =>
                    setLive((p) => ({ ...p, openModals: { ...p.openModals, [name]: false } }))
                  }
                  onDismissToast={() => setLive((p) => ({ ...p, toastText: null }))}
                />
              </div>
            </div>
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
                  Target any component by <code className="font-mono">#name</code> or <code className="font-mono">.asan-Kind</code> (safe style subset, synced to mobile).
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
            <div className="w-full max-w-[380px] rounded-[2rem] border-4 border-slate-900 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 shadow-xl overflow-hidden">
              <div className="bg-slate-900 text-white px-5 py-2 flex items-center justify-between text-[10px] font-mono">
                <span>9:41</span>
                <div className="h-3.5 w-20 rounded-full bg-slate-800" />
                <span>CSS LIVE</span>
              </div>
              <div className="p-3.5 max-h-[560px] overflow-y-auto">
                <AsanUieMobileRenderer
                  components={components}
                  arrangement={arrangement}
                  gridCols={gridCols}
                  customCss={customCss}
                  live={live}
                  interactiveMode="preview"
                  onTextChange={(name, value) =>
                    setLive((p) => ({ ...p, textValues: { ...p.textValues, [name]: value } }))
                  }
                  onCheckChange={(name, checked) =>
                    setLive((p) => ({ ...p, checkValues: { ...p.checkValues, [name]: checked } }))
                  }
                  onArrayCellChange={() => {}}
                  onMatrixCellChange={() => {}}
                  onButtonClick={() => void runAsyncHandler()}
                  onReset={handleResetRuntime}
                  onOpenModal={(name) =>
                    setLive((p) => ({ ...p, openModals: { ...p.openModals, [name]: true } }))
                  }
                  onCloseModal={(name) =>
                    setLive((p) => ({ ...p, openModals: { ...p.openModals, [name]: false } }))
                  }
                  onDismissToast={() => setLive((p) => ({ ...p, toastText: null }))}
                />
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Secondary Controls Strip (includes live useTimer controller) */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2.5 flex flex-wrap items-center gap-2 text-xs">
            <input
              type="text"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              aria-label="Mobile App Name"
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-semibold w-36"
            />

            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as UieLanguage)}
              aria-label="Target language"
              className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
            >
              {LANGUAGE_META.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label} ({l.ext})
                </option>
              ))}
            </select>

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
                  onClick={() => setArrangement(id)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md font-semibold ${
                    arrangement === id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {lbl}
                </button>
              ))}
            </div>

            {arrangement === 'grid' && (
              <select
                value={gridCols}
                onChange={(e) => setGridCols(Number(e.target.value))}
                className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
              >
                <option value={2}>2 cols</option>
                <option value={3}>3 cols</option>
                <option value={4}>4 cols</option>
              </select>
            )}

            <select
              value={actionMode}
              onChange={(e) => setActionMode(e.target.value as UieActionMode)}
              className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {ACTION_META.map((a) => (
                <option key={a.id} value={a.id}>
                  Action: {a.label}
                </option>
              ))}
            </select>

            {/* useTimer live interval control */}
            <div className="inline-flex items-center gap-1.5 pl-2 border-l border-slate-200 dark:border-slate-700">
              <TimerIcon className="w-3.5 h-3.5 text-cyan-600" />
              <input
                type="number"
                min={500}
                max={30000}
                step={250}
                value={timerIntervalMs}
                onChange={(e) => setTimerIntervalMs(Math.max(500, Number(e.target.value) || 2000))}
                aria-label="Timer interval in ms"
                className="w-16 px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono text-[11px] tabular-nums"
              />
              <span className="text-[10px] text-slate-500">ms</span>
              <button
                type="button"
                onClick={() => setTimerEnabled((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap ${
                  timerEnabled
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-cyan-600 hover:bg-cyan-700 text-white'
                }`}
              >
                {timerEnabled ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {timerEnabled ? `Stop Timer (#${live.timerTick || 0})` : 'useTimer'}
              </button>
            </div>

            <button
              type="button"
              onClick={handleResetRuntime}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold ml-auto"
            >
              <RefreshCw className="w-3 h-3" /> Reset
            </button>
          </div>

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
              <div className="w-full max-w-[400px] rounded-[2rem] border-4 border-slate-900 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 shadow-xl overflow-hidden">
                <div className="bg-slate-900 text-white px-5 py-2 flex items-center justify-between text-[10px] font-mono">
                  <span>9:41</span>
                  <div className="h-3.5 w-20 rounded-full bg-slate-800" />
                  <span>{canvasMode === 'preview' ? 'PREVIEW' : 'EDIT'}</span>
                </div>

                <div className="px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {appName}
                  </span>
                  {canvasMode === 'edit' && (
                    <span className="text-[10px] font-mono text-slate-500 tabular-nums">
                      {allFlat.length} widgets
                    </span>
                  )}
                </div>

                <div className="p-3.5 max-h-[680px] overflow-y-auto">
                  <AsanUieMobileRenderer
                    components={components}
                    arrangement={arrangement}
                    gridCols={gridCols}
                    customCss={customCss}
                    live={live}
                    running={running}
                    interactiveMode={canvasMode}
                    selectedId={selectedId}
                    onSelectComponent={setSelectedId}
                    onEditComponent={(id) => {
                      setSelectedId(id);
                      setEditModalOpen(true);
                    }}
                    onDeleteComponent={removeComponent}
                    onTextChange={(name, value) =>
                      setLive((prev) => ({
                        ...prev,
                        textValues: { ...prev.textValues, [name]: value },
                      }))
                    }
                    onCheckChange={(name, checked) =>
                      setLive((prev) => ({
                        ...prev,
                        checkValues: { ...prev.checkValues, [name]: checked },
                      }))
                    }
                    onArrayCellChange={(name, index, value) =>
                      setLive((prev) => {
                        const copy = [...(prev.arrayValues[name] || [])];
                        copy[index] = value;
                        return { ...prev, arrayValues: { ...prev.arrayValues, [name]: copy } };
                      })
                    }
                    onMatrixCellChange={(name, row, col, value) =>
                      setLive((prev) => {
                        const grid = (prev.matrixValues[name] || []).map((r) => [...r]);
                        if (!grid[row]) grid[row] = [];
                        grid[row][col] = value;
                        return { ...prev, matrixValues: { ...prev.matrixValues, [name]: grid } };
                      })
                    }
                    onButtonClick={() => void runAsyncHandler()}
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
                        setComponents((prev) => moveComponentInTree(prev, draggingId, parentId, idx));
                        setDraggingId(null);
                      }
                    }}
                    onDropInsideContainer={(parentId) => {
                      if (draggingPaletteKind) {
                        addComponent(draggingPaletteKind, parentId);
                        setDraggingPaletteKind(null);
                      } else if (draggingId) {
                        setComponents((prev) => moveComponentInTree(prev, draggingId, parentId));
                        setDraggingId(null);
                      }
                    }}
                  />
                </div>
              </div>
              {canvasMode === 'preview' && (
                <p className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Preview Mode shows the true mobile UI (no drag, edit, or delete controls).
                </p>
              )}
            </div>

            <div className={`${canvasMode === 'preview' ? 'lg:col-span-5' : 'lg:col-span-4'} space-y-4`}>
              {canvasMode === 'edit' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      Component Properties
                    </span>
                    {selected && (
                      <button
                        type="button"
                        onClick={() => setEditModalOpen(true)}
                        className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                      >
                        Open Editor
                      </button>
                    )}
                  </div>
                  {!selected ? (
                    <p className="text-xs text-slate-500">
                      Select any component or click its Edit button to customize its properties.
                    </p>
                  ) : (
                    renderInspectorFields(selected)
                  )}
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Asyn / Await / Delay Script (<code className="font-mono">asan.util</code>)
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
                    {LANGUAGE_META.find((l) => l.id === language)?.label} Code Editor
                    {isCodeEdited && (
                      <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                        Edited
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {isCodeEdited && (
                      <button
                        type="button"
                        onClick={handleRegenerateCode}
                        title="Reset code from visual layout"
                        className="inline-flex items-center gap-1 px-1.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[10px] font-semibold"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleCompileCode}
                      title="Simulate compile check"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[10px] font-semibold"
                    >
                      <CheckCircle2 className="w-3 h-3" /> Compile
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudioTab('code')}
                      title="Open full Code Editor"
                      className="inline-flex items-center gap-1 px-1.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[10px] font-semibold"
                    >
                      <Maximize2 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          void navigator.clipboard.writeText(activeCode);
                          setCopied(true);
                          window.setTimeout(() => setCopied(false), 1800);
                        } catch {
                          // ignore
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[10px] font-semibold"
                    >
                      {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
                <SyntaxHighlightedCodeEditor
                  code={activeCode}
                  language={toHighlighterLang(language)}
                  onChange={handleCodeChange}
                  errorLines={codeErrorLines}
                  focusLine={codeFocusLine}
                  rows={10}
                />
                {codeCompileStatus === 'ok' && (
                  <div className="text-[11px] text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> No syntax errors found.
                  </div>
                )}
                {codeDiags.length > 0 && (
                  <div className="space-y-1 max-h-24 overflow-y-auto">
                    {codeDiags.map((d, i) => (
                      <button
                        key={`mini-${d.line}-${i}`}
                        type="button"
                        onClick={() => {
                          setCodeFocusLine(d.line);
                          window.setTimeout(() => setCodeFocusLine(null), 50);
                        }}
                        className="w-full text-left flex items-center gap-1.5 text-[11px] text-rose-600 dark:text-rose-400 hover:underline"
                      >
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span className="font-mono font-semibold">L{d.line}</span>
                        <span className="truncate">{d.message}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Edit Component Customization Modal */}
      {editModalOpen && selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          onClick={() => setEditModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Edit {selected.kind}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Customize widget name, chart/dropdown/modal options, columns, and styling.
                </p>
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
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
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
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Scan this QR code on your phone to test your UI, charts, CSS, and timers live.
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

      {/* Saved Apps (localStorage) & XML Share Modal */}
      {savedModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          onClick={() => {
            setSavedModalOpen(false);
            setDeleteConfirmId(null);
          }}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Saved Apps & XML Share
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Save apps locally in this browser or download/import <code className="font-mono">.asan.xml</code> files to back up and share.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSavedModalOpen(false);
                  setDeleteConfirmId(null);
                }}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <button
                type="button"
                onClick={() => handleSaveApp(false)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                <Save className="w-3.5 h-3.5" /> Save
              </button>
              <button
                type="button"
                onClick={() => handleSaveApp(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Save Copy
              </button>
              <button
                type="button"
                onClick={() => handleDownloadXml()}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold"
              >
                <Download className="w-3.5 h-3.5" /> Export XML
              </button>
              <button
                type="button"
                onClick={() => xmlFileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-indigo-300 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-semibold"
              >
                <Upload className="w-3.5 h-3.5" /> Import XML
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {savedApps.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
                  No saved apps yet. Click <strong>Save</strong> to store this app in your browser, or <strong>Import XML</strong> to load a shared file.
                </div>
              ) : (
                savedApps.map((item) => {
                  const widgetCount = flattenComponents(item.components).length;
                  const isCurrent = item.id === currentAppId;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 text-xs ${
                        isCurrent
                          ? 'border-blue-400 dark:border-blue-700 bg-blue-50/50 dark:bg-blue-950/30'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-slate-900 dark:text-white truncate">
                          {item.name}
                          {isCurrent && (
                            <span className="ml-2 text-[10px] font-mono text-blue-600 dark:text-cyan-400">
                              open
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono tabular-nums">
                          {item.language.toUpperCase()} · {widgetCount} widgets ·{' '}
                          {new Date(item.updatedAt).toLocaleDateString()}
                        </div>
                      </div>

                      {deleteConfirmId === item.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const next = deleteUieAppFromStorage(item.id);
                              setSavedApps(next);
                              if (currentAppId === item.id) setCurrentAppId(null);
                              setDeleteConfirmId(null);
                              showStorageNotice('ok', `Deleted "${item.name}".`);
                            }}
                            className="px-2 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(null)}
                            className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 text-[11px]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleLoadApp(item)}
                            className="px-2.5 py-1 rounded-md bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-semibold"
                          >
                            Load
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadXml(item)}
                            title="Download XML"
                            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-emerald-600 dark:text-emerald-400"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(item.id)}
                            title="Delete saved app"
                            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
