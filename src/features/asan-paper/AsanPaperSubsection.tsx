import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Code2,
  Compass,
  Copy,
  Download,
  Eraser,
  FileText,
  Film,
  FolderOpen,
  Hand,
  Image as ImageIcon,
  Layers,
  MousePointer2,
  Pen,
  Plus,
  Printer,
  Redo2,
  Share2,
  Shapes,
  Smartphone,
  Sparkles,
  Type,
  Undo2,
  Waypoints,
  Workflow,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  A4_HEIGHT,
  A4_WIDTH,
  createDefaultPage,
  type ActiveTool,
  type AsanPaperSubsectionProps,
  type BoardDocument,
  type BoardElement,
  type ConnectorKind,
  type CurvePathElement,
  type DiagramFrameElement,
  type DiagramStyleMode,
  type GeometryToolState,
  type GraphElement,
  type InkToolTab,
  type LaserMode,
  type PageData,
  type PageViewMode,
  type PaperTemplate,
  type PaperTint,
  type PenType,
  type ShapeElement,
  type SideDrawerTab,
  type Stroke,
  type TableElement,
  type TextElement,
  type WritingBoxState,
} from './types/board';
import type { DiagramPreset } from './data/diagramLibrary';
import { getDefaultParamsForShape } from './data/setupParams';
import { CURVE_PATH_PRESETS, GRAPH_PRESETS, TABLE_PRESETS } from './data/tableGraphPresets';
import { useCollaboration } from './hooks/useCollaboration';
import { alignMechanicalStringsOrtho } from './utils/mechanicsPhysics';
import {
  buildAtwoodEnclosure,
  buildChemDistillationEnclosure,
  buildChemGasCollectionEnclosure,
  buildChemRefluxEnclosure,
  buildChemTitrationEnclosure,
  buildCircuitEnclosure,
  buildCompoundPulleyEnclosure,
  buildDiagramFrame,
  buildInclinedPlaneEnclosure,
  buildPendulumPhasorEnclosure,
  buildShapeEnclosure,
} from './utils/customRigPresets';
import { isEnclosureRecommendedShape } from './utils/gravity';
import {
  isPhasorSyncCompatible,
  linkShapesBidirectionally,
  propagatePhasorSync,
  propagatePhasorSyncFromFrameDiff,
  toggleSyncPartnerBidirectionally,
} from './utils/phasorSync';
import {
  DEFAULT_ANIMATION_CHANNELS,
  evaluatePageAnimationAtTime,
  getAutoActiveChannels,
  type AnimationChannelKey,
  type AnimationChannels,
} from './utils/pageAnimationEngine';
import {
  buildImageElementForPage,
  importPdfAsPages,
  importTextFileAsPages,
  processImageFile,
} from './utils/printoutImport';
import {
  buildBoardPdfBlob,
  exportBoardToPdf,
  exportBoardToSingleContinuousPdf,
  exportPageToPng,
  triggerDirectPrint,
} from './utils/pdfExporter';
import {
  exportBoardAsFile,
  importBoardFromFile,
  loadAsanUserProfile,
  loadPersistedUiState,
  saveAsanUserProfile,
  savePersistedUiState,
} from './utils/storageSync';
import { FeatureTooltip } from './components/FeatureTooltip';
import { StudioRibbon } from './components/StudioRibbon';
import { PaperStage } from './components/PaperStage';
import { InspectorAndLibrary } from './components/InspectorAndLibrary';
import { CompanionPairModal } from './components/CompanionPairModal';
import { DiagramMotionStudio } from './components/DiagramMotionStudio';
import { DrawingEnclosureModal } from './components/DrawingEnclosureModal';
import { SharePrintModal } from './components/SharePrintModal';
import { MobileStylusPad } from './components/MobileStylusPad';
import { PWAInstallButton } from './components/PWAInstallButton';
import { useAuth } from '../../context/AuthContext';
import { matchesScopedStudioShortcut } from '../../lib/workspacePrefs';

interface HistorySnapshot {
  title: string;
  pages: PageData[];
}

function cloneSnap(b: BoardDocument): HistorySnapshot {
  return structuredClone({ title: b.title, pages: b.pages });
}

function getSnapSig(s: HistorySnapshot): string {
  return JSON.stringify(s);
}

const DEFAULT_GEOMETRY_TOOLS: GeometryToolState = {
  ruler: { visible: false, locked: false, x: 110, y: 200, angle: 0, lengthCm: 16, unit: 'cm' },
  protractor: { visible: false, locked: false, x: 380, y: 420, angle: 0, radius: 135 },
  setSquare: { visible: false, locked: false, x: 160, y: 520, angle: 0, variant: '45-45-90', size: 190 },
  setSquare3060: { visible: false, locked: false, x: 420, y: 640, angle: 0, size: 160, flipped: false },
  compass: { visible: false, locked: false, pivotX: 380, pivotY: 360, radiusPx: 115, angleDeg: -25, penDown: true },
  snapToTools: true,
  snapToEndpoints: true,
};

export const AsanPaperSubsection: React.FC<AsanPaperSubsectionProps> = ({
  defaultRoomId = 'asan-paper-default',
  initialTitle = 'ASAN Paper Notebook',
  apiBasePath = '/api/asan-paper',
  wsPath = '/ws/asan-paper',
  sizingMode = 'fill',
  readOnly = false,
  initialActiveTab = 'ink',
  onActiveTabChange,
  onClose,
  onDuplicateEditable,
  onSavePdfToDrive,
  onBoardSummaryChange,
  userProfile,
  className = '',
}) => {
  const [roomId, setRoomId] = useState(defaultRoomId);
  useEffect(() => {
    setRoomId(defaultRoomId);
  }, [defaultRoomId]);

  const { dbUser, isGuest } = useAuth();
  const userKey = isGuest ? 'guest' : dbUser?.uid || String(dbUser?.id || 'guest');

  const initialUi = useMemo(() => loadPersistedUiState(roomId), [roomId]);
  const [storedProfile, setStoredProfile] = useState(() => loadAsanUserProfile());
  const effectiveName = userProfile?.name || storedProfile.name;
  const effectiveColor = userProfile?.color || storedProfile.color;

  // Deterministic 80-step Undo/Redo state
  const undoStackRef = useRef<HistorySnapshot[]>([]);
  const redoStackRef = useRef<HistorySnapshot[]>([]);
  const manualHistoryBatchActiveRef = useRef(false);
  const autoHistoryTimerRef = useRef<number | null>(null);
  const lastAutoHistoryKeyRef = useRef<string | null>(null);
  const [historyCounts, setHistoryCounts] = useState({ undo: 0, redo: 0 });

  const syncHistoryCounts = useCallback(() => {
    setHistoryCounts({
      undo: undoStackRef.current.length,
      redo: redoStackRef.current.length,
    });
  }, []);

  const pushHistoryImmediate = useCallback(
    (b: BoardDocument) => {
      const snap = cloneSnap(b);
      const top = undoStackRef.current[undoStackRef.current.length - 1];
      if (top && getSnapSig(top) === getSnapSig(snap)) return;
      undoStackRef.current = [...undoStackRef.current.slice(-79), snap];
      redoStackRef.current = [];
      syncHistoryCounts();
    },
    [syncHistoryCounts]
  );

  const collab = useCollaboration({
    roomId,
    initialTitle,
    apiBasePath,
    wsPath,
    userId: storedProfile.userId,
    userName: effectiveName,
    userColor: effectiveColor,
    readOnly,
    onBeforeRemoteMutation: () => {
      pushHistoryImmediate(collab.board);
    },
  });

  const { board } = collab;

  // Report summary to host wrapper if requested
  useEffect(() => {
    onBoardSummaryChange?.({
      roomId: board.roomId,
      title: board.title,
      pageCount: board.pages.length,
    });
  }, [board.roomId, board.title, board.pages.length, onBoardSummaryChange]);

  const [activePageId, setActivePageId] = useState<string>(
    () => initialUi.activePageId || board.pages[0]?.id || ''
  );
  useEffect(() => {
    if (!board.pages.some((p) => p.id === activePageId) && board.pages[0]) {
      setActivePageId(board.pages[0].id);
    }
  }, [activePageId, board.pages]);

  const activePage = useMemo(
    () => board.pages.find((p) => p.id === activePageId) || board.pages[0],
    [activePageId, board.pages]
  );
  const activePageIndex = useMemo(
    () => Math.max(0, board.pages.findIndex((p) => p.id === activePage.id)),
    [activePage.id, board.pages]
  );

  // Studio Ribbon & Tool states
  const [activeTab, setActiveTabState] = useState<InkToolTab>(initialUi.inkTab || initialActiveTab);
  useEffect(() => {
    setActiveTabState(initialActiveTab);
  }, [initialActiveTab]);

  const changeTab = (t: InkToolTab) => {
    setActiveTabState(t);
    onActiveTabChange?.(t);
  };

  const [activeTool, setActiveTool] = useState<ActiveTool>(initialUi.activeTool || 'pen');
  const [penType, setPenType] = useState<PenType>('ballpoint');
  const [inkColor, setInkColor] = useState('#1D4ED8');
  const [inkWidth, setInkWidth] = useState(2.5);
  const [inkOpacity, setInkOpacity] = useState(1);
  const [autoSmoothInk, setAutoSmoothInk] = useState(true);
  const [eraserWidth, setEraserWidth] = useState(18);
  const [laserColor, setLaserColor] = useState('#EF4444');
  const [laserMode, setLaserMode] = useState<LaserMode>('fade');

  const [defaultShapeMode, setDefaultShapeMode] = useState<DiagramStyleMode>('solid');
  const [defaultShapeStroke, setDefaultShapeStroke] = useState('#0F172A');
  const [defaultShapeFill, setDefaultShapeFill] = useState('#DBEAFE');
  const [connectKind, setConnectKind] = useState<ConnectorKind>('wire');
  const [pickPathMode, setPickPathMode] = useState(false);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedTableCell, setSelectedTableCell] = useState<{ row: number; col: number } | null>(null);
  const [cropModeId, setCropModeId] = useState<string | null>(null);

  const [drawerTab, setDrawerTab] = useState<SideDrawerTab>(initialUi.drawerTab || 'library');
  const [drawerExpanded, setDrawerExpanded] = useState<boolean>(initialUi.drawerExpanded ?? false);
  const [zoom, setZoom] = useState<number>(initialUi.zoom || 1);
  const [pageViewMode, setPageViewMode] = useState<PageViewMode>(initialUi.pageViewMode || 'single');

  const [geometryTools, setGeometryTools] = useState<GeometryToolState>(DEFAULT_GEOMETRY_TOOLS);
  const [setCenterMode, setSetCenterMode] = useState(false);
  const [showWritingBox, setShowWritingBox] = useState(false);
  const [writingBox, setWritingBox] = useState<WritingBoxState>({
    pageId: activePage.id,
    x: 80,
    y: 120,
    width: 520,
    height: 360,
  });

  // Companion pad & Modals
  const [isPadMode, setIsPadMode] = useState(false);
  const [padConnected, setPadConnected] = useState(false);
  const [connectionMode, setConnectionMode] = useState<'ws-relay' | 'webrtc-lan' | 'webrtc-offline'>('ws-relay');
  const [liveCompanionStroke, setLiveCompanionStroke] = useState<{ pageId: string; stroke: Stroke | null } | null>(
    null
  );
  const [companionModalOpen, setCompanionModalOpen] = useState(false);
  const [motionStudioOpen, setMotionStudioOpen] = useState(false);
  const [canvasAnimPlaying, setCanvasAnimPlaying] = useState(false);
  const [animChannels, setAnimChannels] = useState<AnimationChannels>(DEFAULT_ANIMATION_CHANNELS);
  const [animPageOverride, setAnimPageOverride] = useState<PageData | null>(null);
  const [editingFrame, setEditingFrame] = useState<{ pageId: string; frame: DiagramFrameElement } | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [isSavingDrive, setIsSavingDrive] = useState(false);
  const [driveStatus, setDriveStatus] = useState<string | null>(null);

  const [pendingPrintoutFiles, setPendingPrintoutFiles] = useState<File[] | null>(null);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const printoutInputRef = useRef<HTMLInputElement | null>(null);
  const asanOpenInputRef = useRef<HTMLInputElement | null>(null);
  const exportBtnRef = useRef<HTMLButtonElement | null>(null);
  const [exportCoords, setExportCoords] = useState({ left: 0, top: 0 });

  // Persist UI preferences cleanly
  useEffect(() => {
    savePersistedUiState(roomId, {
      activePageId,
      activeTool,
      inkTab: activeTab,
      drawerTab,
      drawerExpanded,
      zoom,
      pageViewMode,
    });
  }, [activePageId, activeTab, activeTool, drawerExpanded, drawerTab, pageViewMode, roomId, zoom]);

  // Stop live canvas animation when switching pages
  useEffect(() => {
    setCanvasAnimPlaying(false);
    setAnimPageOverride(null);
  }, [activePageId]);

  // Live non-destructive on-canvas animation loop (unified with Motion Studio GIF export)
  useEffect(() => {
    if (!canvasAnimPlaying) {
      setAnimPageOverride(null);
      return;
    }
    const basePage = activePage;
    const baseElements = structuredClone(basePage.elements);
    const gravity = basePage.gravity ?? 9.81;
    const bounds = { width: basePage.width, height: basePage.height };
    const focusId = selectedIds[0] ?? null;
    const startTs = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const elapsed = (now - startTs) / 1000;
      const cycleT = elapsed % 3.0;
      const { elements: nextElements } = evaluatePageAnimationAtTime(
        baseElements,
        gravity,
        bounds,
        cycleT,
        3.0,
        animChannels,
        '',
        focusId
      );
      setAnimPageOverride({ ...basePage, elements: nextElements });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [canvasAnimPlaying, animChannels]); // eslint-disable-line react-hooks/exhaustive-deps

  // History helpers
  const beginManualHistoryBatch = useCallback(() => {
    if (manualHistoryBatchActiveRef.current) return;
    pushHistoryImmediate(board);
    manualHistoryBatchActiveRef.current = true;
    const end = () => {
      manualHistoryBatchActiveRef.current = false;
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('blur', end);
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    window.addEventListener('blur', end);
  }, [board, pushHistoryImmediate]);

  const pushAutoHistory = useCallback(
    (batchKey: string) => {
      if (manualHistoryBatchActiveRef.current) return;
      if (lastAutoHistoryKeyRef.current !== batchKey) {
        pushHistoryImmediate(board);
        lastAutoHistoryKeyRef.current = batchKey;
      }
      if (autoHistoryTimerRef.current) window.clearTimeout(autoHistoryTimerRef.current);
      autoHistoryTimerRef.current = window.setTimeout(() => {
        lastAutoHistoryKeyRef.current = null;
      }, 280);
    },
    [board, pushHistoryImmediate]
  );

  const handleUndo = useCallback(() => {
    if (readOnly || undoStackRef.current.length === 0) return;
    const prevSnap = undoStackRef.current[undoStackRef.current.length - 1];
    undoStackRef.current = undoStackRef.current.slice(0, -1);
    redoStackRef.current = [...redoStackRef.current.slice(-79), cloneSnap(board)];
    syncHistoryCounts();
    collab.replaceBoard({
      roomId: board.roomId,
      title: prevSnap.title,
      pages: prevSnap.pages,
      updatedAt: Date.now(),
    });
  }, [board, collab, readOnly, syncHistoryCounts]);

  const handleRedo = useCallback(() => {
    if (readOnly || redoStackRef.current.length === 0) return;
    const nextSnap = redoStackRef.current[redoStackRef.current.length - 1];
    redoStackRef.current = redoStackRef.current.slice(0, -1);
    undoStackRef.current = [...undoStackRef.current.slice(-79), cloneSnap(board)];
    syncHistoryCounts();
    collab.replaceBoard({
      roomId: board.roomId,
      title: nextSnap.title,
      pages: nextSnap.pages,
      updatedAt: Date.now(),
    });
  }, [board, collab, readOnly, syncHistoryCounts]);

  // Companion listeners
  useEffect(() => {
    collab.listeners.onStrokeLiveRef.current = (pageId, stroke) => {
      setPadConnected(true);
      setLiveCompanionStroke(stroke ? { pageId, stroke } : null);
    };
    collab.listeners.onBoxUpdateRef.current = (box) => {
      setPadConnected(true);
      setWritingBox(box);
      setShowWritingBox(true);
    };
    collab.listeners.onCompanionUndoRef.current = () => {
      handleUndo();
    };
    collab.listeners.onCompanionRedoRef.current = () => {
      handleRedo();
    };
  }, [collab.listeners, handleRedo, handleUndo]);

  // Scoped Keyboard shortcuts
  const handlePasteClipboard = useCallback(async () => {
    if (readOnly) return;
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          const blob = await item.getType(imgType);
          const file = new File([blob], 'clipboard-image.png', { type: imgType });
          const res = await processImageFile(file);
          const el = buildImageElementForPage(
            res.dataUrl,
            res.width,
            res.height,
            activePage.width,
            activePage.height,
            'Pasted Image'
          );
          pushHistoryImmediate(board);
          collab.upsertElement(activePage.id, el);
          setSelectedIds([el.id]);
          return;
        }
        if (item.types.includes('text/plain')) {
          const blob = await item.getType('text/plain');
          const txt = await blob.text();
          if (txt.trim()) {
            const el: TextElement = {
              id: `txt-${Date.now().toString(36)}`,
              type: 'text',
              x: 70,
              y: 90,
              width: 320,
              height: 90,
              rotation: 0,
              opacity: 1,
              locked: false,
              content: txt.trim(),
              fontSize: 15,
              fontFamily: 'sans',
              color: inkColor,
              backgroundColor: 'transparent',
              align: 'left',
              bold: false,
              italic: false,
            };
            pushHistoryImmediate(board);
            collab.upsertElement(activePage.id, el);
            setSelectedIds([el.id]);
            return;
          }
        }
      }
    } catch {
      // Clipboard API permission unavailable
    }
  }, [activePage.height, activePage.id, activePage.width, board, collab, inkColor, pushHistoryImmediate, readOnly]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const ae = document.activeElement as HTMLElement | null;
      const insideInline = Boolean(ae?.closest('.asan-paper-stage-inline-editor'));
      const isInput =
        ae &&
        (ae.tagName === 'INPUT' ||
          ae.tagName === 'TEXTAREA' ||
          ae.tagName === 'SELECT' ||
          ae.isContentEditable);

      if (isInput || insideInline) {
        if (e.key === 'Escape') {
          ae?.blur();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        e.preventDefault();
        handleRedo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0 && !readOnly) {
        e.preventDefault();
        pushHistoryImmediate(board);
        collab.deleteElements(activePage.id, selectedIds);
        setSelectedIds([]);
      } else if (e.key === 'Escape') {
        setSelectedIds([]);
        setPickPathMode(false);
        setSetCenterMode(false);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        void handlePasteClipboard();
      } else if (matchesScopedStudioShortcut(e, 'wbToolPen', userKey)) {
        e.preventDefault();
        setActiveTool('pen');
      } else if (matchesScopedStudioShortcut(e, 'wbToolEraser', userKey)) {
        e.preventDefault();
        setActiveTool('eraser-stroke');
      } else if (matchesScopedStudioShortcut(e, 'wbToolLaser', userKey)) {
        e.preventDefault();
        setActiveTool('laser');
      } else if (matchesScopedStudioShortcut(e, 'wbToolSelect', userKey)) {
        e.preventDefault();
        setActiveTool('select');
      } else if (matchesScopedStudioShortcut(e, 'wbPrevPage', userKey)) {
        e.preventDefault();
        if (activePageIndex > 0 && board.pages[activePageIndex - 1]) {
          setActivePageId(board.pages[activePageIndex - 1].id);
        }
      } else if (matchesScopedStudioShortcut(e, 'wbNextPage', userKey)) {
        e.preventDefault();
        if (activePageIndex < board.pages.length - 1 && board.pages[activePageIndex + 1]) {
          setActivePageId(board.pages[activePageIndex + 1].id);
        }
      } else if (matchesScopedStudioShortcut(e, 'wbAddPage', userKey) && !readOnly) {
        e.preventDefault();
        const pg = createDefaultPage(board.pages.length, activePage.template || 'blank', activePage.tint);
        pg.width = activePage.width || A4_WIDTH;
        pg.height = activePage.height || A4_HEIGHT;
        pushHistoryImmediate(board);
        collab.addPage(pg);
        setActivePageId(pg.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activePage.height,
    activePage.id,
    activePage.template,
    activePage.tint,
    activePage.width,
    activePageIndex,
    board,
    collab,
    handlePasteClipboard,
    handleRedo,
    handleUndo,
    pushHistoryImmediate,
    readOnly,
    selectedIds,
    userKey,
  ]);

  // Insertion Handlers
  const handleInsertDiagram = (preset: DiagramPreset) => {
    if (readOnly) return;
    const w = preset.defaultWidth;
    const h = preset.defaultHeight;
    const el: ShapeElement = {
      id: `shp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      type: 'shape',
      shapeId: preset.id,
      category: preset.category,
      title: preset.title,
      x: Math.round((activePage.width - w) / 2),
      y: Math.round((activePage.height - h) / 2),
      width: w,
      height: h,
      rotation: 0,
      opacity: 1,
      locked: false,
      styleMode: defaultShapeMode,
      strokeColor: preset.defaultStroke || defaultShapeStroke,
      fillColor: preset.defaultFill || defaultShapeFill,
      strokeWidth: 2,
      lineStyle: 'solid',
      showLabels: true,
      showDimensions: false,
      labels: preset.labels,
      dimensions: preset.dimensions,
      params: getDefaultParamsForShape(preset.id),
      ...(preset.id === 'linear-phasor' ? { phasorMode: 'both' as const } : {}),
    };
    pushHistoryImmediate(board);
    if (isEnclosureRecommendedShape(preset.category, preset.id)) {
      const enclosed = buildShapeEnclosure(
        el,
        activePage.width,
        activePage.height,
        activePage.gravity ?? 9.81
      );
      collab.upsertElement(activePage.id, enclosed);
      setSelectedIds([enclosed.id]);
    } else {
      collab.upsertElement(activePage.id, el);
      setSelectedIds([el.id]);
    }
    setDrawerTab('inspector');
    setDrawerExpanded(true);
    setActiveTool('select');
  };

  const handleInsertTable = (presetId: string) => {
    if (readOnly) return;
    const pr = TABLE_PRESETS.find((t) => t.id === presetId) || TABLE_PRESETS[0];
    const el: TableElement = {
      id: `tbl-${Date.now().toString(36)}`,
      type: 'table',
      x: 90,
      y: 120,
      width: 520,
      height: 240,
      rotation: 0,
      opacity: 1,
      locked: false,
      ...structuredClone(pr.data),
    };
    pushHistoryImmediate(board);
    collab.upsertElement(activePage.id, el);
    setSelectedIds([el.id]);
    setDrawerTab('inspector');
    setDrawerExpanded(true);
    setActiveTool('select');
  };

  const handleInsertGraph = (presetId: string) => {
    if (readOnly) return;
    const pr = GRAPH_PRESETS.find((g) => g.id === presetId) || GRAPH_PRESETS[0];
    const el: GraphElement = {
      id: `grp-${Date.now().toString(36)}`,
      type: 'graph',
      x: 110,
      y: 130,
      width: 440,
      height: 330,
      rotation: 0,
      opacity: 1,
      locked: false,
      ...structuredClone(pr.data),
    };
    pushHistoryImmediate(board);
    collab.upsertElement(activePage.id, el);
    setSelectedIds([el.id]);
    setDrawerTab('inspector');
    setDrawerExpanded(true);
    setActiveTool('select');
  };

  const handleInsertCurvePath = (presetId: string) => {
    if (readOnly) return;
    const pr = CURVE_PATH_PRESETS.find((c) => c.id === presetId) || CURVE_PATH_PRESETS[0];
    const el: CurvePathElement = {
      id: `crv-${Date.now().toString(36)}`,
      type: 'curve-path',
      x: 160,
      y: 220,
      width: 300,
      height: 180,
      rotation: 0,
      opacity: 1,
      locked: false,
      ...structuredClone(pr.data),
    };
    pushHistoryImmediate(board);
    collab.upsertElement(activePage.id, el);
    setSelectedIds([el.id]);
    setActiveTool('select');
  };

  const handleInsertTextBox = (initialText = 'Write notes or equations...') => {
    if (readOnly) return;
    const el: TextElement = {
      id: `txt-${Date.now().toString(36)}`,
      type: 'text',
      x: 90,
      y: 120,
      width: 260,
      height: 64,
      rotation: 0,
      opacity: 1,
      locked: false,
      content: initialText,
      fontSize: 16,
      fontFamily: 'sans',
      color: inkColor,
      backgroundColor: 'transparent',
      align: 'left',
      bold: false,
      italic: false,
    };
    pushHistoryImmediate(board);
    collab.upsertElement(activePage.id, el);
    setSelectedIds([el.id]);
    setActiveTool('select');
  };

  const handlePlotTableOnGraph = (tbl: TableElement) => {
    if (readOnly) return;
    const startR = tbl.hasHeader ? 1 : 0;
    const pts = [];
    for (let r = startR; r < tbl.rows.length; r++) {
      const xv = Number(tbl.rows[r]?.[1] ?? tbl.rows[r]?.[0]);
      const yv = Number(tbl.rows[r]?.[2] ?? tbl.rows[r]?.[1]);
      if (Number.isFinite(xv) && Number.isFinite(yv)) {
        pts.push({ id: `p-${r}`, x: xv, y: yv });
      }
    }
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const xMin = xs.length ? Math.min(0, ...xs) : 0;
    const xMax = xs.length ? Math.max(...xs) * 1.15 : 10;
    const yMin = ys.length ? Math.min(0, ...ys) : 0;
    const yMax = ys.length ? Math.max(...ys) * 1.15 : 10;
    const g: GraphElement = {
      id: `grp-${Date.now().toString(36)}`,
      type: 'graph',
      x: Math.min(activePage.width - 380, tbl.x + 20),
      y: Math.min(activePage.height - 300, tbl.y + tbl.height + 16),
      width: 380,
      height: 280,
      rotation: 0,
      opacity: 1,
      locked: false,
      title: `${tbl.title || 'Table'} Plot`,
      graphType: 'scatter',
      xLabel: tbl.rows[0]?.[1] || 'X',
      yLabel: tbl.rows[0]?.[2] || 'Y',
      xMin,
      xMax,
      yMin,
      yMax,
      showGrid: true,
      showAxisNumbers: true,
      showZeroAxes: true,
      showBestFitLine: true,
      equations: [],
      points: pts,
      connectPoints: 'line',
      pointColor: '#1D4ED8',
    };
    pushHistoryImmediate(board);
    collab.upsertElement(activePage.id, g);
    setSelectedIds([g.id]);
  };

  // Handle Images & Printouts
  const handleFilesProcess = async (files: FileList | File[], pasteCurrentOnly = false) => {
    if (readOnly) return;
    const list = Array.from(files);
    for (const file of list) {
      if (file.name.endsWith('.asan.json') || file.name.endsWith('.json')) {
        const imported = await importBoardFromFile(file, roomId);
        pushHistoryImmediate(board);
        collab.replaceBoard(imported);
        setActivePageId(imported.pages[0]?.id || '');
        continue;
      }
      if (file.type.startsWith('image/')) {
        const res = await processImageFile(file);
        const imgEl = buildImageElementForPage(
          res.dataUrl,
          res.width,
          res.height,
          activePage.width,
          activePage.height,
          file.name
        );
        pushHistoryImmediate(board);
        collab.upsertElement(activePage.id, imgEl);
        setSelectedIds([imgEl.id]);
        continue;
      }
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        const pages = await importPdfAsPages(file, board.pages.length);
        if (pasteCurrentOnly && pages[0]?.elements[0]) {
          pushHistoryImmediate(board);
          collab.upsertElement(activePage.id, pages[0].elements[0]);
        } else if (pages.length > 0) {
          pushHistoryImmediate(board);
          collab.replaceBoard({
            ...board,
            pages: [...board.pages, ...pages],
            updatedAt: Date.now(),
          });
          setActivePageId(pages[0].id);
        }
        continue;
      }
      if (/\.(txt|md|csv)$/i.test(file.name)) {
        const pages = await importTextFileAsPages(file, board.pages.length);
        if (pasteCurrentOnly && pages[0]?.elements[0]) {
          pushHistoryImmediate(board);
          collab.upsertElement(activePage.id, pages[0].elements[0]);
        } else if (pages.length > 0) {
          pushHistoryImmediate(board);
          collab.replaceBoard({
            ...board,
            pages: [...board.pages, ...pages],
            updatedAt: Date.now(),
          });
          setActivePageId(pages[0].id);
        }
      }
    }
  };

  if (isPadMode) {
    return (
      <MobileStylusPad
        board={board}
        activePageId={activePage.id}
        onExitPadMode={() => setIsPadMode(false)}
        onAddStroke={(pid, st) => {
          pushHistoryImmediate(board);
          collab.addStroke(pid, st);
        }}
        onReplaceStrokes={(pid, sts) => {
          pushHistoryImmediate(board);
          collab.replacePageStrokes(pid, sts);
        }}
        onUndo={(pid) => {
          handleUndo();
          collab.sendCompanionUndo(pid);
        }}
        onRedo={(pid) => {
          handleRedo();
          collab.sendCompanionRedo(pid);
        }}
        onSendLiveStroke={collab.sendCompanionStrokeLive}
        onSendBoxUpdate={(box) => {
          setWritingBox(box);
          collab.sendCompanionBoxUpdate(box);
        }}
      />
    );
  }

  return (
    <div
      className={`asan-paper-root relative flex flex-col overflow-hidden bg-[#F1F4F8] text-[#0F172A] select-none ${
        sizingMode === 'viewport' ? 'h-[100dvh] w-screen' : 'h-full w-full min-h-[600px]'
      } ${className}`}
    >
      {/* Hidden File Inputs */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void handleFilesProcess(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={printoutInputRef}
        type="file"
        accept=".pdf,.txt,.md,.csv,application/pdf,text/plain"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            setPendingPrintoutFiles(Array.from(e.target.files));
          }
          e.target.value = '';
        }}
      />
      <input
        ref={asanOpenInputRef}
        type="file"
        accept=".json,.asan.json"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void handleFilesProcess(e.target.files);
          e.target.value = '';
        }}
      />

      {/* A. TOP HEADER BAR */}
      <header className="h-[52px] shrink-0 bg-white border-b border-slate-200 z-30 px-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700"
              title="Back to Notebooks"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center font-extrabold text-xs shadow-xs">
              AP
            </div>
            <span className="font-bold text-sm tracking-tight asan-font-display hidden sm:inline">
              ASAN Paper
            </span>
          </div>
          <span className="text-slate-300 hidden sm:inline">/</span>
          <input
            value={board.title}
            disabled={readOnly}
            onChange={(e) => collab.setBoardTitle(e.target.value)}
            className="text-xs sm:text-sm font-semibold text-slate-800 bg-transparent hover:bg-slate-50 focus:bg-white border border-transparent focus:border-blue-500 rounded px-2 py-1 min-w-[110px] max-w-[200px] truncate outline-none"
          />
        </div>

        {/* Studio Mode Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'ink', label: 'Ink & Pen' },
              { id: 'geometry', label: 'Geometry Box' },
              { id: 'shapes', label: 'Shapes & Lab' },
              { id: 'data', label: 'Tables & Graphs' },
              { id: 'insert', label: 'Insert & Printout' },
              { id: 'paper', label: 'Paper' },
            ] as { id: InkToolTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => changeTab(t.id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === t.id
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            className="h-8 px-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium inline-flex items-center gap-1.5"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                collab.connected ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            <span className="hidden md:inline">
              {collab.connected ? `${Math.max(1, collab.users.length)} live` : 'Offline'}
            </span>
          </button>

          <PWAInstallButton />

          <button
            type="button"
            onClick={() => void triggerDirectPrint(board)}
            title="Direct Print Sheet"
            className="h-8 px-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 inline-flex items-center gap-1 text-xs font-medium"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            disabled={readOnly}
            onClick={() => {
              if (readOnly) return;
              pushHistoryImmediate(board);
              const blank = buildDiagramFrame({
                title: 'FBD / Circuit Builder',
                frameKind: 'mixed',
                children: [],
                x: 110,
                y: 120,
                canvasWidth: 640,
                canvasHeight: 420,
                width: 580,
                height: 414,
                gravity: activePage.gravity ?? 9.81,
              });
              collab.upsertElement(activePage.id, blank);
              setSelectedIds([blank.id]);
              setEditingFrame({ pageId: activePage.id, frame: blank });
              setActiveTool('select');
            }}
            title="Open Node-Based Circuit / Pulley / FBD Builder Modal"
            className="h-8 px-2.5 rounded-lg border border-blue-300 bg-blue-50 hover:bg-blue-100 disabled:opacity-40 text-blue-700 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Workflow className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Build FBD / Circuit</span>
          </button>

          <button
            type="button"
            onClick={() => setMotionStudioOpen(true)}
            title="Open Programmable Motion Codeblocks (Animate diagrams, export PNG / Motion GIF & direct share)"
            className="h-8 px-2.5 rounded-lg border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Code2 className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Animate / GIF</span>
          </button>

          <button
            type="button"
            onClick={() => setCompanionModalOpen(true)}
            className="h-8 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1.5"
          >
            <Smartphone className="w-3.5 h-3.5 text-blue-600" />
            <span className="hidden lg:inline">Stylus Pad</span>
            {padConnected && <span className="w-2 h-2 rounded-full bg-emerald-500" />}
          </button>

          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            className="h-8 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Share</span>
          </button>

          <button
            ref={exportBtnRef}
            type="button"
            onClick={() => {
              const r = exportBtnRef.current?.getBoundingClientRect();
              if (r) {
                setExportCoords({
                  left: Math.max(8, Math.min(r.right - 220, window.innerWidth - 230)),
                  top: r.bottom + 6,
                });
              }
              setExportMenuOpen((v) => !v);
            }}
            className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export PDF</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Export Portal Menu */}
      {exportMenuOpen &&
        typeof document !== 'undefined' &&
        ReactDOM.createPortal(
          <>
            <div onClick={() => setExportMenuOpen(false)} className="fixed inset-0 z-[990]" />
            <div
              style={{ left: exportCoords.left, top: exportCoords.top }}
              className="fixed z-[1000] w-56 rounded-xl bg-white border border-slate-200 shadow-2xl p-1.5 text-xs text-slate-800 space-y-0.5"
            >
              <button
                type="button"
                onClick={() => {
                  setExportMenuOpen(false);
                  void exportBoardToPdf(board);
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-blue-50 font-semibold text-blue-700 flex items-center gap-2"
              >
                <Download className="w-3.5 h-3.5" /> Save as A4 Pages PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportMenuOpen(false);
                  void exportBoardToSingleContinuousPdf(board);
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 flex items-center gap-2"
              >
                <FileText className="w-3.5 h-3.5" /> Save as One-Page PDF
              </button>
              {onSavePdfToDrive && (
                <button
                  type="button"
                  disabled={isSavingDrive}
                  onClick={async () => {
                    setExportMenuOpen(false);
                    setIsSavingDrive(true);
                    setDriveStatus(null);
                    try {
                      const blob = await buildBoardPdfBlob(board, false);
                      await onSavePdfToDrive(blob, `${board.title || 'asan-paper'}.pdf`);
                      setDriveStatus('Saved PDF to Master Drive');
                      setTimeout(() => setDriveStatus(null), 3200);
                    } finally {
                      setIsSavingDrive(false);
                    }
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-emerald-50 text-emerald-700 font-semibold flex items-center gap-2"
                >
                  <FileText className="w-3.5 h-3.5" /> Save PDF to Master Drive
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setExportMenuOpen(false);
                  void exportPageToPng(activePage, activePageIndex, board.pages.length, board.title);
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 flex items-center gap-2"
              >
                <ImageIcon className="w-3.5 h-3.5" /> Export Page (PNG)
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportMenuOpen(false);
                  setMotionStudioOpen(true);
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-indigo-50 text-indigo-700 font-semibold flex items-center gap-2"
              >
                <Film className="w-3.5 h-3.5" /> Animate / Export Motion GIF
              </button>
              <hr className="border-slate-200 my-1" />
              <button
                type="button"
                onClick={() => {
                  setExportMenuOpen(false);
                  exportBoardAsFile(board);
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 flex items-center gap-2"
              >
                <Download className="w-3.5 h-3.5" /> Save Notebook (.asan.json)
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportMenuOpen(false);
                  asanOpenInputRef.current?.click();
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 flex items-center gap-2"
              >
                <FolderOpen className="w-3.5 h-3.5" /> Open Notebook (.asan.json)
              </button>
            </div>
          </>,
          document.body
        )}

      {/* Read-only banner */}
      {readOnly && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-1.5 flex items-center justify-between text-xs text-amber-900 z-20">
          <span className="font-medium">
            Viewing shared notebook in Read-Only mode. Edits are disabled.
          </span>
          {onDuplicateEditable && (
            <button
              type="button"
              onClick={() => onDuplicateEditable(board)}
              className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white font-semibold inline-flex items-center gap-1"
            >
              <Copy className="w-3 h-3" /> Duplicate Editable Copy
            </button>
          )}
        </div>
      )}

      {driveStatus && (
        <div className="bg-emerald-600 text-white text-xs font-semibold px-4 py-1.5 text-center z-20">
          {driveStatus}
        </div>
      )}

      {/* B. CONTEXTUAL RIBBON BAR */}
      <StudioRibbon
        activeTab={activeTab}
        activeTool={activeTool}
        onSelectTool={setActiveTool}
        penType={penType}
        onChangePenType={setPenType}
        inkColor={inkColor}
        onChangeInkColor={setInkColor}
        inkWidth={inkWidth}
        onChangeInkWidth={setInkWidth}
        inkOpacity={inkOpacity}
        onChangeInkOpacity={setInkOpacity}
        autoSmoothInk={autoSmoothInk}
        onToggleAutoSmoothInk={() => setAutoSmoothInk((v) => !v)}
        eraserWidth={eraserWidth}
        onChangeEraserWidth={setEraserWidth}
        laserColor={laserColor}
        onChangeLaserColor={setLaserColor}
        laserMode={laserMode}
        onChangeLaserMode={setLaserMode}
        onClearLaser={() => collab.sendLaserClear(activePage.id)}
        onClearPageInk={() => {
          if (readOnly) return;
          pushHistoryImmediate(board);
          collab.clearPageInk(activePage.id);
        }}
        geometryTools={geometryTools}
        onChangeGeometryTools={setGeometryTools}
        setCenterMode={setCenterMode}
        onToggleSetCenterMode={() => setSetCenterMode((v) => !v)}
        showWritingBox={showWritingBox}
        onToggleWritingBox={() => {
          setWritingBox((b) => ({ ...b, pageId: activePage.id }));
          setShowWritingBox((v) => !v);
        }}
        defaultShapeMode={defaultShapeMode}
        onChangeDefaultShapeMode={setDefaultShapeMode}
        defaultShapeStroke={defaultShapeStroke}
        onChangeDefaultShapeStroke={setDefaultShapeStroke}
        defaultShapeFill={defaultShapeFill}
        onChangeDefaultShapeFill={setDefaultShapeFill}
        onInsertDiagram={handleInsertDiagram}
        connectKind={connectKind}
        onStartConnectKind={(k) => {
          setConnectKind(k);
          setActiveTool('connect');
        }}
        onAlignMechStringsOrtho={() => {
          if (readOnly) return;
          pushHistoryImmediate(board);
          const aligned = alignMechanicalStringsOrtho(activePage.elements);
          collab.updatePage(activePage.id, { elements: aligned });
        }}
        onInsertCustomRig={(rig) => {
          if (readOnly) return;
          pushHistoryImmediate(board);
          const enclosed =
            rig === 'circuit'
              ? buildCircuitEnclosure(100, 120)
              : rig === 'atwood'
                ? buildAtwoodEnclosure(130, 110)
                : rig === 'inclined-plane'
                  ? buildInclinedPlaneEnclosure(95, 115)
                  : rig === 'pendulum-phasor'
                    ? buildPendulumPhasorEnclosure(90, 120)
                    : rig === 'chem-titration'
                      ? buildChemTitrationEnclosure(100, 115)
                      : rig === 'chem-distillation'
                        ? buildChemDistillationEnclosure(95, 115)
                        : rig === 'chem-gas'
                          ? buildChemGasCollectionEnclosure(95, 115)
                          : rig === 'chem-heating'
                            ? buildChemRefluxEnclosure(110, 115)
                            : buildCompoundPulleyEnclosure(115, 100);
          collab.upsertElement(activePage.id, enclosed);
          setSelectedIds([enclosed.id]);
          setDrawerTab('inspector');
          setDrawerExpanded(true);
          setActiveTool('select');
        }}
        onCreateEnclosure={(kind) => {
          if (readOnly) return;
          pushHistoryImmediate(board);
          const blank = buildDiagramFrame({
            title:
              kind === 'circuit'
                ? 'Circuit Drawing'
                : kind === 'chemistry'
                  ? 'Chemistry Apparatus Setup'
                  : 'Pulley & FBD Drawing',
            frameKind: kind,
            children: [],
            x: 110,
            y: 120,
            canvasWidth: 620,
            canvasHeight: 420,
            width: 560,
            height: 410,
            gravity: activePage.gravity ?? 9.81,
          });
          collab.upsertElement(activePage.id, blank);
          setSelectedIds([blank.id]);
          setEditingFrame({ pageId: activePage.id, frame: blank });
          setActiveTool('select');
        }}
        onOpenMotionStudio={() => setMotionStudioOpen(true)}
        canvasAnimPlaying={canvasAnimPlaying}
        onToggleCanvasAnim={() => {
          setCanvasAnimPlaying((prev) => {
            if (!prev) {
              const anyOn = Object.values(animChannels).some(Boolean);
              if (!anyOn) {
                setAnimChannels(getAutoActiveChannels(activePage.elements));
              }
            }
            return !prev;
          });
        }}
        animChannels={animChannels}
        onToggleAnimChannel={(key: AnimationChannelKey) =>
          setAnimChannels((prev) => ({ ...prev, [key]: !prev[key] }))
        }
        onInsertCurvePath={handleInsertCurvePath}
        pickPathMode={pickPathMode}
        onTogglePickPathMode={() => setPickPathMode((v) => !v)}
        onInsertTable={handleInsertTable}
        onInsertGraph={handleInsertGraph}
        onInsertTextBox={handleInsertTextBox}
        onInsertMathSymbol={(sym) => {
          if (selectedIds.length === 1) {
            const el = activePage.elements.find((item) => item.id === selectedIds[0]);
            if (el?.type === 'text') {
              pushHistoryImmediate(board);
              collab.upsertElement(activePage.id, { ...el, content: `${el.content}${sym}` });
              return;
            }
          }
          handleInsertTextBox(sym);
        }}
        onTriggerImageUpload={() => imageInputRef.current?.click()}
        onTriggerPrintoutUpload={() => printoutInputRef.current?.click()}
        onPasteClipboard={() => void handlePasteClipboard()}
        activePage={activePage}
        onUpdatePage={(patch) => {
          if (readOnly) return;
          pushAutoHistory('page-style');
          collab.updatePage(activePage.id, patch);
        }}
        onApplyHeaderFooterAll={() => {
          if (readOnly) return;
          pushHistoryImmediate(board);
          const nextPages = board.pages.map((p) => ({
            ...p,
            showPageNumber: activePage.showPageNumber,
            pageNumberFormat: activePage.pageNumberFormat,
            pageNumberPosition: activePage.pageNumberPosition,
            showFileTitle: activePage.showFileTitle,
            fileTitlePosition: activePage.fileTitlePosition,
          }));
          collab.replaceBoard({ ...board, pages: nextPages, updatedAt: Date.now() });
        }}
        onAddPage={(tpl, tint) => {
          if (readOnly) return;
          const pg = createDefaultPage(board.pages.length, tpl, tint || activePage.tint);
          pg.width = activePage.width || A4_WIDTH;
          pg.height = activePage.height || A4_HEIGHT;
          pushHistoryImmediate(board);
          collab.addPage(pg);
          setActivePageId(pg.id);
        }}
        onAddInterleafPair={() => {
          if (readOnly) return;
          const pBlank = createDefaultPage(board.pages.length, 'blank', 'pure-white');
          pBlank.title = 'Diagram Sheet';
          const pRuled = createDefaultPage(board.pages.length + 1, 'ruled', activePage.tint);
          pRuled.title = 'Notes Sheet';
          pushHistoryImmediate(board);
          collab.replaceBoard({
            ...board,
            pages: [...board.pages, pBlank, pRuled],
            updatedAt: Date.now(),
          });
          setActivePageId(pBlank.id);
        }}
      />

      {/* C. MAIN WORKSPACE BODY */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        {/* Left Slim Tool Rail */}
        <aside className="w-12 shrink-0 bg-white border-r border-slate-200 z-20 flex flex-col items-center py-2 gap-1 overflow-y-auto no-scrollbar">
          {[
            { id: 'select' as ActiveTool, label: 'Select Object', icon: <MousePointer2 className="w-4 h-4" /> },
            { id: 'pen' as ActiveTool, label: 'Ink Pen', icon: <Pen className="w-4 h-4" /> },
            { id: 'laser' as ActiveTool, label: 'Laser Pointer', icon: <Sparkles className="w-4 h-4" /> },
            { id: 'eraser-stroke' as ActiveTool, label: 'Stroke Eraser', icon: <Eraser className="w-4 h-4" /> },
            { id: 'eraser-point' as ActiveTool, label: 'Point Eraser', icon: <Eraser className="w-4 h-4 opacity-70" /> },
            { id: 'text' as ActiveTool, label: 'Type Text Anywhere', icon: <Type className="w-4 h-4" /> },
            { id: 'pan' as ActiveTool, label: 'Pan Desk', icon: <Hand className="w-4 h-4" /> },
            { id: 'connect' as ActiveTool, label: 'Connect Ports', icon: <Waypoints className="w-4 h-4" /> },
          ].map((btn) => (
            <FeatureTooltip key={btn.id} label={btn.label} placement="right">
              <button
                type="button"
                onClick={() => setActiveTool(btn.id)}
                className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                  activeTool === btn.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {btn.icon}
              </button>
            </FeatureTooltip>
          ))}

          <FeatureTooltip label="Paste Clipboard" shortcut="Ctrl+V" placement="right">
            <button
              type="button"
              onClick={() => void handlePasteClipboard()}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100"
            >
              <ClipboardPaste className="w-4 h-4" />
            </button>
          </FeatureTooltip>

          <div className="w-7 h-px bg-slate-200 my-1" />

          <FeatureTooltip label="Geometry Box" placement="right">
            <button
              type="button"
              onClick={() => changeTab('geometry')}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100"
            >
              <Compass className="w-4 h-4" />
            </button>
          </FeatureTooltip>
          <FeatureTooltip label="Shapes & Diagrams Library" placement="right">
            <button
              type="button"
              onClick={() => {
                setDrawerTab('library');
                setDrawerExpanded(true);
              }}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100"
            >
              <Shapes className="w-4 h-4" />
            </button>
          </FeatureTooltip>
          <FeatureTooltip label="Node-Based FBD / Circuit Builder" placement="right">
            <button
              type="button"
              disabled={readOnly}
              onClick={() => {
                if (readOnly) return;
                pushHistoryImmediate(board);
                const blank = buildDiagramFrame({
                  title: 'FBD / Circuit Builder',
                  frameKind: 'mixed',
                  children: [],
                  x: 110,
                  y: 120,
                  canvasWidth: 640,
                  canvasHeight: 420,
                  width: 580,
                  height: 414,
                  gravity: activePage.gravity ?? 9.81,
                });
                collab.upsertElement(activePage.id, blank);
                setSelectedIds([blank.id]);
                setEditingFrame({ pageId: activePage.id, frame: blank });
                setActiveTool('select');
              }}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-blue-600 hover:bg-blue-50 disabled:opacity-35"
            >
              <Workflow className="w-4 h-4" />
            </button>
          </FeatureTooltip>
          <FeatureTooltip label="Insert Image" placement="right">
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100"
            >
              <ImageIcon className="w-4 h-4" />
            </button>
          </FeatureTooltip>
          <FeatureTooltip label="Append PDF / Printout" placement="right">
            <button
              type="button"
              onClick={() => printoutInputRef.current?.click()}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100"
            >
              <FileText className="w-4 h-4" />
            </button>
          </FeatureTooltip>
          <FeatureTooltip label="Layers & Selection" placement="right">
            <button
              type="button"
              onClick={() => {
                setDrawerTab('selection');
                setDrawerExpanded(true);
              }}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100"
            >
              <Layers className="w-4 h-4" />
            </button>
          </FeatureTooltip>

          <div className="flex-1" />

          <FeatureTooltip label="Undo" shortcut="Ctrl+Z" placement="right">
            <button
              type="button"
              disabled={historyCounts.undo === 0 || readOnly}
              onClick={handleUndo}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-35"
            >
              <Undo2 className="w-4 h-4" />
            </button>
          </FeatureTooltip>
          <FeatureTooltip label="Redo" shortcut="Ctrl+Y" placement="right">
            <button
              type="button"
              disabled={historyCounts.redo === 0 || readOnly}
              onClick={handleRedo}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-35"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </FeatureTooltip>
        </aside>

        {/* Center Paper Desk Stage */}
        <PaperStage
          pages={
            animPageOverride
              ? board.pages.map((p) => (p.id === animPageOverride.id ? animPageOverride : p))
              : board.pages
          }
          boardTitle={board.title}
          activePageId={activePage.id}
          pageViewMode={pageViewMode}
          zoom={zoom}
          readOnly={readOnly}
          activeTool={activeTool}
          penType={penType}
          inkColor={inkColor}
          inkWidth={inkWidth}
          inkOpacity={inkOpacity}
          autoSmoothInk={autoSmoothInk}
          eraserWidth={eraserWidth}
          laserColor={laserColor}
          laserMode={laserMode}
          connectKind={connectKind}
          pickPathMode={pickPathMode}
          selectedIds={selectedIds}
          selectedTableCell={selectedTableCell}
          cropModeId={cropModeId}
          geometryTools={geometryTools}
          setCenterMode={setCenterMode}
          showWritingBox={showWritingBox}
          writingBox={writingBox}
          padConnected={padConnected}
          remoteUsers={collab.users}
          remoteLasers={collab.remoteLasers}
          liveCompanionStroke={liveCompanionStroke}
          onActivatePage={setActivePageId}
          onSelectIds={setSelectedIds}
          onSelectTableCell={setSelectedTableCell}
          onBeginManualHistory={beginManualHistoryBatch}
          onAddStroke={(pid, st) => {
            pushHistoryImmediate(board);
            collab.addStroke(pid, st);
          }}
          onReplaceStrokes={(pid, sts) => {
            collab.replacePageStrokes(pid, sts);
          }}
          onUpsertElement={(pid, el, batchKey) => {
            if (batchKey) pushAutoHistory(batchKey);
            if (el.type === 'shape' && isPhasorSyncCompatible(el.shapeId)) {
              const targetPage = board.pages.find((p) => p.id === pid);
              const old = targetPage?.elements.find((item) => item.id === el.id);
              const paramsChanged =
                old?.type === 'shape' && JSON.stringify(old.params) !== JSON.stringify(el.params);
              if (targetPage && paramsChanged) {
                collab.updatePage(pid, {
                  elements: propagatePhasorSync(targetPage.elements, el),
                });
                return;
              }
            }
            collab.upsertElement(pid, el);
          }}
          onDeleteElement={(pid, id) => {
            pushHistoryImmediate(board);
            collab.deleteElements(pid, [id]);
            setSelectedIds((prev) => prev.filter((item) => item !== id));
          }}
          onConvertStrokeToPath={(pid, pts) => {
            setPickPathMode(false);
            const pathEl: CurvePathElement = {
              id: `crv-${Date.now().toString(36)}`,
              type: 'curve-path',
              title: 'Ink Trajectory Path',
              x: 40,
              y: 40,
              width: activePage.width - 80,
              height: activePage.height - 80,
              rotation: 0,
              opacity: 1,
              locked: false,
              dimension: '2d',
              preset: 'custom',
              pathMode: 'points',
              xExpr: 't',
              yExpr: '0.5',
              zExpr: '0',
              tMin: 0,
              tMax: 1,
              azimuth: 35,
              elevation: 24,
              points: pts,
              strokeColor: '#1D4ED8',
              strokeWidth: 2.5,
              dashed: true,
              closed: false,
              showArrowheads: true,
              showControlPoints: true,
              showDirectionMarkers: true,
              speedMultiplier: 1,
            };
            pushHistoryImmediate(board);
            collab.upsertElement(pid, pathEl);
            setSelectedIds([pathEl.id]);
          }}
          onChangeGeometryTools={setGeometryTools}
          onCancelSetCenter={() => setSetCenterMode(false)}
          onChangeWritingBox={(box) => {
            setWritingBox(box);
            collab.sendCompanionBoxUpdate(box);
          }}
          onCloseWritingBox={() => setShowWritingBox(false)}
          onCursorMove={collab.sendCursorMove}
          onLaserDraw={collab.sendLaserDraw}
          onEditDiagramFrame={(pid, frame) => setEditingFrame({ pageId: pid, frame })}
          onDropFiles={(files) => void handleFilesProcess(files)}
        />

        {/* Right Studio Drawer */}
        <InspectorAndLibrary
          expanded={drawerExpanded}
          onToggleExpand={() => setDrawerExpanded((v) => !v)}
          activeTab={drawerTab}
          onChangeTab={setDrawerTab}
          board={board}
          activePage={activePage}
          activePageId={activePage.id}
          selectedIds={selectedIds}
          selectedTableCell={selectedTableCell}
          cropModeId={cropModeId}
          onToggleCropMode={setCropModeId}
          onSelectPage={setActivePageId}
          onAddPage={() => {
            if (readOnly) return;
            const pg = createDefaultPage(board.pages.length, activePage.template, activePage.tint);
            pushHistoryImmediate(board);
            collab.addPage(pg);
            setActivePageId(pg.id);
          }}
          onAddInterleafPair={() => {
            if (readOnly) return;
            const pBlank = createDefaultPage(board.pages.length, 'blank', 'pure-white');
            const pRuled = createDefaultPage(board.pages.length + 1, 'ruled', activePage.tint);
            pushHistoryImmediate(board);
            collab.replaceBoard({
              ...board,
              pages: [...board.pages, pBlank, pRuled],
              updatedAt: Date.now(),
            });
          }}
          onDuplicatePage={(pid) => {
            if (readOnly) return;
            const src = board.pages.find((p) => p.id === pid);
            if (!src) return;
            const copy: PageData = {
              ...structuredClone(src),
              id: `page-${Date.now().toString(36)}`,
              title: `${src.title} Copy`,
            };
            pushHistoryImmediate(board);
            collab.addPage(copy);
            setActivePageId(copy.id);
          }}
          onDeletePage={(pid) => {
            if (readOnly) return;
            pushHistoryImmediate(board);
            collab.deletePage(pid);
          }}
          onInsertDiagram={handleInsertDiagram}
          onInsertTable={handleInsertTable}
          onInsertGraph={handleInsertGraph}
          onInsertCurvePath={handleInsertCurvePath}
          onSelectElement={(id) => {
            setSelectedIds([id]);
            setDrawerTab('inspector');
          }}
          onUpdateElement={(el, batchKey) => {
            if (readOnly) return;
            if (batchKey) pushAutoHistory(batchKey);
            else pushHistoryImmediate(board);
            if (el.type === 'shape' && isPhasorSyncCompatible(el.shapeId)) {
              const old = activePage.elements.find((item) => item.id === el.id);
              const paramsChanged =
                old?.type === 'shape' && JSON.stringify(old.params) !== JSON.stringify(el.params);
              if (paramsChanged) {
                collab.updatePage(activePage.id, {
                  elements: propagatePhasorSync(activePage.elements, el),
                });
                return;
              }
            }
            collab.upsertElement(activePage.id, el);
          }}
          onLinkPhasorSync={(shapeId, partnerId) => {
            if (readOnly) return;
            pushHistoryImmediate(board);
            collab.updatePage(activePage.id, {
              elements: linkShapesBidirectionally(activePage.elements, shapeId, partnerId),
            });
          }}
          onTogglePhasorSyncPartner={(shapeId, partnerId) => {
            if (readOnly) return;
            pushHistoryImmediate(board);
            collab.updatePage(activePage.id, {
              elements: toggleSyncPartnerBidirectionally(activePage.elements, shapeId, partnerId),
            });
          }}
          onDuplicateElement={(id) => {
            if (readOnly) return;
            const src = activePage.elements.find((e) => e.id === id);
            if (!src) return;
            const copy = {
              ...structuredClone(src),
              id: `el-${Date.now().toString(36)}`,
              x: src.x + 24,
              y: src.y + 24,
            } as BoardElement;
            pushHistoryImmediate(board);
            collab.upsertElement(activePage.id, copy);
            setSelectedIds([copy.id]);
          }}
          onDeleteElements={(ids) => {
            if (readOnly) return;
            pushHistoryImmediate(board);
            collab.deleteElements(activePage.id, ids);
            setSelectedIds([]);
          }}
          onReorderElements={(ids) => {
            if (readOnly) return;
            pushHistoryImmediate(board);
            collab.reorderElements(activePage.id, ids);
          }}
          onPlotTableOnGraph={handlePlotTableOnGraph}
          onEditDiagramFrame={(frame) => setEditingFrame({ pageId: activePage.id, frame })}
          onEncloseShape={(shape) => {
            if (readOnly) return;
            pushHistoryImmediate(board);
            const enclosed = buildShapeEnclosure(
              shape,
              activePage.width,
              activePage.height,
              typeof shape.params?.gravity === 'number' ? shape.params.gravity : activePage.gravity ?? 9.81
            );
            const nextEls = activePage.elements.map((item) => (item.id === shape.id ? enclosed : item));
            collab.updatePage(activePage.id, { elements: nextEls });
            setSelectedIds([enclosed.id]);
            setEditingFrame({ pageId: activePage.id, frame: enclosed });
          }}
        />

        {/* D. FLOATING BOTTOM NAVIGATION BAR */}
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 bg-white/95 backdrop-blur border border-slate-200 rounded-xl shadow-lg px-2.5 py-1.5 flex items-center gap-1.5 text-xs">
          <button
            type="button"
            disabled={activePageIndex === 0}
            onClick={() => setActivePageId(board.pages[Math.max(0, activePageIndex - 1)].id)}
            className="p-1 rounded hover:bg-slate-100 disabled:opacity-35"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-1.5 font-semibold asan-font-mono">
            Page {activePageIndex + 1} / {board.pages.length}
          </span>
          <button
            type="button"
            disabled={activePageIndex >= board.pages.length - 1}
            onClick={() =>
              setActivePageId(board.pages[Math.min(board.pages.length - 1, activePageIndex + 1)].id)
            }
            className="p-1 rounded hover:bg-slate-100 disabled:opacity-35"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={readOnly}
            onClick={() => {
              const pg = createDefaultPage(board.pages.length, activePage.template, activePage.tint);
              pushHistoryImmediate(board);
              collab.addPage(pg);
              setActivePageId(pg.id);
            }}
            className="px-2 py-1 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold inline-flex items-center gap-0.5 disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" /> Add
          </button>

          <div className="h-4 w-px bg-slate-200 mx-0.5" />

          <div className="flex items-center bg-slate-100 rounded-lg p-0.5 text-[11px] font-medium">
            {(
              [
                { id: 'single', label: 'Single' },
                { id: 'lr', label: 'L → R' },
                { id: 'vertical', label: 'Vertical' },
              ] as { id: PageViewMode; label: string }[]
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPageViewMode(m.id)}
                className={`px-2 py-0.5 rounded-md ${
                  pageViewMode === m.id ? 'bg-white text-slate-900 shadow-2xs font-semibold' : 'text-slate-600'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="h-4 w-px bg-slate-200 mx-0.5" />

          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
            className="p-1 rounded hover:bg-slate-100"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="px-1.5 py-0.5 rounded hover:bg-slate-100 asan-font-mono font-semibold"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.0, Number((z + 0.1).toFixed(2))))}
            className="p-1 rounded hover:bg-slate-100"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Printout Destination Prompt */}
      {pendingPrintoutFiles && (
        <div className="fixed inset-0 z-[1100] bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl p-5 max-w-sm w-full space-y-3">
            <h4 className="font-bold text-sm text-slate-900">Append Printout</h4>
            <p className="text-xs text-slate-600">
              How should {pendingPrintoutFiles[0]?.name} be placed into this notebook?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const files = pendingPrintoutFiles;
                  setPendingPrintoutFiles(null);
                  void handleFilesProcess(files, false);
                }}
                className="flex-1 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
              >
                Insert on New Pages
              </button>
              <button
                type="button"
                onClick={() => {
                  const files = pendingPrintoutFiles;
                  setPendingPrintoutFiles(null);
                  void handleFilesProcess(files, true);
                }}
                className="flex-1 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold"
              >
                Paste on Current Page
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <CompanionPairModal
        open={companionModalOpen}
        roomId={roomId}
        connectionMode={connectionMode}
        padConnected={padConnected}
        onClose={() => setCompanionModalOpen(false)}
        onSwitchToPadMode={() => {
          setCompanionModalOpen(false);
          setIsPadMode(true);
        }}
        onAttachOfflineDataChannel={(dc) => {
          setPadConnected(true);
          setConnectionMode('webrtc-offline');
          dc.onmessage = (ev) => {
            try {
              const parsed = JSON.parse(String(ev.data)) as { type?: string; pageId?: string; stroke?: Stroke };
              if (parsed.type === 'stroke:add' && parsed.pageId && parsed.stroke) {
                pushHistoryImmediate(board);
                collab.addStroke(parsed.pageId, parsed.stroke);
              }
            } catch {
              // ignore
            }
          };
        }}
      />

      <SharePrintModal
        open={shareModalOpen}
        roomId={roomId}
        board={board}
        connected={collab.connected}
        hasPendingOffline={collab.hasPendingOffline}
        userName={effectiveName}
        userColor={effectiveColor}
        onClose={() => setShareModalOpen(false)}
        onSwitchRoom={(nextRoom) => setRoomId(nextRoom)}
        onUpdateProfile={(name, color) => {
          const next = { ...storedProfile, name, color };
          setStoredProfile(next);
          saveAsanUserProfile(next);
        }}
        onForceSync={() => collab.flushOfflineSnapshotNow()}
      />

      <DiagramMotionStudio
        open={motionStudioOpen}
        page={activePage}
        pageIndex={activePageIndex}
        totalPages={board.pages.length}
        boardTitle={board.title}
        selectedId={selectedIds.length === 1 ? selectedIds[0] : null}
        channels={animChannels}
        onChangeChannels={setAnimChannels}
        onClose={() => setMotionStudioOpen(false)}
        onApplyFrameToPage={(nextElements) => {
          if (readOnly) return;
          pushHistoryImmediate(board);
          collab.updatePage(activePage.id, { elements: nextElements });
        }}
      />

      <DrawingEnclosureModal
        open={Boolean(editingFrame)}
        frame={editingFrame?.frame || null}
        onClose={() => setEditingFrame(null)}
        onSave={(updated) => {
          if (readOnly || !editingFrame) return;
          pushHistoryImmediate(board);
          const targetPage = board.pages.find((p) => p.id === editingFrame.pageId);
          if (targetPage) {
            const nextEls = propagatePhasorSyncFromFrameDiff(
              targetPage.elements,
              editingFrame.frame,
              updated
            );
            collab.updatePage(editingFrame.pageId, { elements: nextEls });
          } else {
            collab.upsertElement(editingFrame.pageId, updated);
          }
          setSelectedIds([updated.id]);
          setEditingFrame(null);
        }}
      />
    </div>
  );
};
