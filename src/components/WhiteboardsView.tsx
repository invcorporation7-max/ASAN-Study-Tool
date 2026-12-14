import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Compass,
  Copy,
  Crosshair,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FileDown,
  FileText,
  FileUp,
  Hand,
  Home,
  ImagePlus,
  Layers,
  Link2,
  Lock,
  Minus,
  MousePointer2,
  PanelRightClose,
  PanelRightOpen,
  PenTool,
  Plus,
  Printer,
  Redo2,
  RotateCcw,
  RotateCw,
  Share2,
  Shapes,
  Table2,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useSuperNav } from '../context/SuperNavContext';
import { apiOptionalAuthFetch, uploadWorkspaceVaultFile } from '../lib/api';
import {
  WORKSPACE_STATES_HYDRATED_EVENT,
  getHydratedWorkspaceState,
  saveWorkspaceStateToDb,
} from '../lib/workspaceStateSync';
import type { NavSection, WhiteboardSharePermission } from '../types';
import { InlineAppDocsPanel } from './AppGuideModal';
import {
  useWorkspaceUtilityTools,
  WorkspaceUtilityBar,
  WorkspaceUtilityPopups,
} from './WorkspaceUtilityTools';
import {
  clipStrokeAgainstLockedTools,
  isPointInsideAnyLockedTool,
  snapPointToGeometryEdges,
} from './whiteboards/geometryBarrier';
import {
  computePhysicsReadout,
  getElementPortsWorld,
  LAB_PRESETS,
  PRESET_MAP,
  ShapeSvgRenderer,
  solveLiveKinematics,
} from './whiteboards/labCatalog';
import {
  compileMathExpression,
  evaluatePathPointAndTangent,
  sampleCurveToBoxPoints,
  solveLinearBestFit,
} from './whiteboards/mathParser';
import {
  A4_HEIGHT,
  A4_WIDTH,
  createBlankPage,
  createInitialWhiteboardState,
  PAPER_TINT_COLORS,
  type BoardConnector,
  type BoardElement,
  type ConnectorKind,
  type CurvePathElement,
  type GeometryToolInstance,
  type GeometryToolKind,
  type GraphElement,
  type ImageElement,
  type InkPoint,
  type InkStroke,
  type LaserBehavior,
  type LeftTool,
  type PaperTemplateId,
  type PaperTintId,
  type PenStyle,
  type ShapeElement,
  type ShapeRenderStyle,
  type StudioModeTab,
  type TableElement,
  type TextBoxElement,
  type TraversalMode,
  type WhiteboardPage,
  type WhiteboardState,
} from './whiteboards/types';
import { CollaborateShareModal } from './whiteboards/WhiteboardModals';

const DEFAULT_PEN_SWATCHES = [
  '#0F172A',
  '#1D4ED8',
  '#DC2626',
  '#16A34A',
  '#7C3AED',
  '#EA580C',
  '#0891B2',
  '#BE185D',
  '#CA8A04',
  '#475569',
];

const LASER_PRESETS = ['#EF4444', '#2563EB', '#22C55E', '#D946EF'];

const MATH_SYMBOLS = [
  'α', 'β', 'γ', 'δ', 'θ', 'λ', 'μ', 'π', 'Ω', 'Δ', 'Σ', '√', '∞',
  '≈', '≠', '≤', '≥', '→', '⇌', '°', '±', '·', '×', '÷', '²', '³',
  '₀', '₁', '₂', '⁺', '⁻',
];

function drawPaperTemplate(canvas: HTMLCanvasElement, page: WhiteboardPage) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = A4_WIDTH * dpr;
  canvas.height = A4_HEIGHT * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ctx.fillStyle = page.bgColor || '#FFFFFF';
  ctx.fillRect(0, 0, A4_WIDTH, A4_HEIGHT);

  const spacing = Math.max(14, page.spacing || 28);
  const lineColor = page.lineColor || '#CBD5E1';
  ctx.strokeStyle = lineColor;
  ctx.fillStyle = lineColor;
  ctx.lineWidth = 1;

  if (page.template === 'ruled') {
    // Double horizontal red top header rule
    ctx.strokeStyle = '#F87171';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 72);
    ctx.lineTo(A4_WIDTH, 72);
    ctx.moveTo(0, 76);
    ctx.lineTo(A4_WIDTH, 76);
    ctx.stroke();

    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 0.95;
    for (let y = 76 + spacing; y < A4_HEIGHT - 20; y += spacing) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(A4_WIDTH, y);
      ctx.stroke();
    }

    if (page.showMargin) {
      ctx.strokeStyle = '#F87171';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(72, 0);
      ctx.lineTo(72, A4_HEIGHT);
      ctx.moveTo(76, 0);
      ctx.lineTo(76, A4_HEIGHT);
      ctx.stroke();
    }
  } else if (page.template === 'single-line') {
    ctx.strokeStyle = '#F87171';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 76);
    ctx.lineTo(A4_WIDTH, 76);
    ctx.stroke();

    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 0.95;
    for (let y = 76 + spacing; y < A4_HEIGHT - 20; y += spacing) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(A4_WIDTH, y);
      ctx.stroke();
    }

    if (page.showMargin) {
      ctx.strokeStyle = '#F87171';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(74, 0);
      ctx.lineTo(74, A4_HEIGHT);
      ctx.stroke();
    }
  } else if (page.template === 'four-line') {
    ctx.strokeStyle = '#F87171';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 74);
    ctx.lineTo(A4_WIDTH, 74);
    ctx.stroke();

    const bandHeight = spacing * 1.26;
    const gap = Math.max(18, spacing * 0.82);
    for (let y = 92; y < A4_HEIGHT - bandHeight - 16; y += bandHeight + gap) {
      [0, spacing * 0.42, spacing * 0.84, spacing * 1.26].forEach((off, idx) => {
        ctx.strokeStyle = idx === 1 || idx === 2 ? '#60A5FA' : '#F87171';
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(0, y + off);
        ctx.lineTo(A4_WIDTH, y + off);
        ctx.stroke();
      });
    }

    if (page.showMargin) {
      ctx.strokeStyle = '#F87171';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(74, 0);
      ctx.lineTo(74, A4_HEIGHT);
      ctx.stroke();
    }
  } else if (page.template === 'checkline') {
    ctx.strokeStyle = page.lineColor === '#CBD5E1' ? '#BFDBFE' : lineColor;
    ctx.lineWidth = 0.85;
    for (let x = spacing; x < A4_WIDTH; x += spacing) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, A4_HEIGHT);
      ctx.stroke();
    }
    for (let y = spacing; y < A4_HEIGHT; y += spacing) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(A4_WIDTH, y);
      ctx.stroke();
    }
    if (page.showMargin) {
      ctx.strokeStyle = '#F87171';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(74, 0);
      ctx.lineTo(74, A4_HEIGHT);
      ctx.stroke();
    }
  } else if (page.template === 'graph') {
    const pad = 20;
    const gw = A4_WIDTH - pad * 2;
    const gh = A4_HEIGHT - pad * 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad, pad, gw, gh);
    ctx.clip();

    const step1 = 5;
    for (let x = pad; x <= A4_WIDTH - pad + 0.1; x += step1) {
      const idx = Math.round((x - pad) / step1);
      const is10 = idx % 10 === 0;
      const is5 = idx % 5 === 0;
      ctx.strokeStyle = is10 ? '#16A34A' : is5 ? 'rgba(22, 163, 74, 0.62)' : 'rgba(22, 163, 74, 0.36)';
      ctx.lineWidth = is10 ? 1.15 : is5 ? 0.8 : 0.55;
      ctx.beginPath();
      ctx.moveTo(x, pad);
      ctx.lineTo(x, A4_HEIGHT - pad);
      ctx.stroke();
    }
    for (let y = pad; y <= A4_HEIGHT - pad + 0.1; y += step1) {
      const idx = Math.round((y - pad) / step1);
      const is10 = idx % 10 === 0;
      const is5 = idx % 5 === 0;
      ctx.strokeStyle = is10 ? '#16A34A' : is5 ? 'rgba(22, 163, 74, 0.62)' : 'rgba(22, 163, 74, 0.36)';
      ctx.lineWidth = is10 ? 1.15 : is5 ? 0.8 : 0.55;
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(A4_WIDTH - pad, y);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = '#16A34A';
    ctx.lineWidth = 1.3;
    ctx.strokeRect(pad, pad, gw, gh);
  } else if (page.template === 'isometric') {
    ctx.fillStyle = page.lineColor === '#CBD5E1' ? '#94A3B8' : lineColor;
    const dx = Math.max(18, spacing);
    const dy = (dx * Math.sqrt(3)) / 2;
    const startX = 24;
    const startY = 24;
    let rowIdx = 0;
    for (let y = startY; y <= A4_HEIGHT - 20; y += dy) {
      const xOffset = rowIdx % 2 === 1 ? dx / 2 : 0;
      for (let x = startX + xOffset; x <= A4_WIDTH - 20; x += dx) {
        ctx.beginPath();
        ctx.arc(x, y, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      rowIdx += 1;
    }
  }
}

function drawInkCanvas(
  canvas: HTMLCanvasElement,
  strokes: InkStroke[]
) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = A4_WIDTH * dpr;
  canvas.height = A4_HEIGHT * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, A4_WIDTH, A4_HEIGHT);

  for (const stroke of strokes) {
    const seg = stroke.points;
    {
      if (seg.length === 0) continue;
      ctx.save();
      ctx.lineCap = stroke.style === 'highlighter' ? 'butt' : 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = stroke.style === 'highlighter' ? Math.min(0.45, stroke.opacity) : stroke.opacity;

      if (stroke.style === 'galaxy' && seg.length > 1) {
        const first = seg[0];
        const last = seg[seg.length - 1];
        const grad = ctx.createLinearGradient(first.x, first.y, last.x, last.y);
        grad.addColorStop(0, '#EC4899');
        grad.addColorStop(0.35, '#8B5CF6');
        grad.addColorStop(0.7, '#06B6D4');
        grad.addColorStop(1, '#10B981');
        ctx.strokeStyle = grad;
      } else {
        ctx.strokeStyle = stroke.color;
      }

      if (stroke.style === 'fountain' && seg.length > 2) {
        for (let i = 1; i < seg.length; i++) {
          const p0 = seg[i - 1];
          const p1 = seg[i];
          const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
          const wFactor = Math.max(0.55, Math.min(1.5, 1.35 - dist * 0.03));
          ctx.lineWidth = stroke.width * wFactor;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
      } else {
        ctx.lineWidth =
          stroke.style === 'highlighter'
            ? stroke.width * 3.2
            : stroke.style === 'pencil'
              ? Math.max(1, stroke.width * 0.85)
              : stroke.width;
        if (stroke.style === 'pencil') {
          ctx.setLineDash([2, 0.7]);
        }
        ctx.beginPath();
        ctx.moveTo(seg[0].x, seg[0].y);
        for (let i = 1; i < seg.length; i++) {
          ctx.lineTo(seg[i].x, seg[i].y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

function buildConnectorSvgPath(
  kind: ConnectorKind,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  coils: number,
  isSlack: boolean
): string {
  if (kind === 'wire-ortho') {
    const dx = Math.abs(bx - ax);
    const dy = Math.abs(by - ay);
    if (dx < 8 || dy < 8) {
      return `M ${ax} ${ay} L ${bx} ${by}`;
    }
    if (dx >= dy) {
      const mx = (ax + bx) / 2;
      return `M ${ax} ${ay} L ${mx} ${ay} L ${mx} ${by} L ${bx} ${by}`;
    }
    const my = (ay + by) / 2;
    return `M ${ax} ${ay} L ${ax} ${my} L ${bx} ${my} L ${bx} ${by}`;
  }
  if (kind === 'spring') {
    const dx = bx - ax;
    const dy = by - ay;
    const dist = Math.hypot(dx, dy);
    if (dist < 18) {
      return `M ${ax} ${ay} L ${bx} ${by}`;
    }
    const ux = dx / dist;
    const uy = dy / dist;
    const nx = -uy;
    const ny = ux;
    const lead = Math.min(16, dist * 0.14);
    const coilSpan = dist - lead * 2;
    const count = Math.max(4, Math.min(18, Math.round(coils || 8)));
    const pitch = coilSpan / count;
    const amp = Math.min(13, Math.max(4.5, 11.5 - (pitch - 12) * 0.18));
    const pts: string[] = [
      `M ${ax} ${ay}`,
      `L ${(ax + ux * lead).toFixed(1)} ${(ay + uy * lead).toFixed(1)}`,
    ];
    for (let i = 0; i < count; i++) {
      const d1 = lead + ((i + 0.25) / count) * coilSpan;
      const d2 = lead + ((i + 0.75) / count) * coilSpan;
      pts.push(`L ${(ax + ux * d1 + nx * amp).toFixed(1)} ${(ay + uy * d1 + ny * amp).toFixed(1)}`);
      pts.push(`L ${(ax + ux * d2 - nx * amp).toFixed(1)} ${(ay + uy * d2 - ny * amp).toFixed(1)}`);
    }
    pts.push(`L ${(bx - ux * lead).toFixed(1)} ${(by - uy * lead).toFixed(1)}`);
    pts.push(`L ${bx} ${by}`);
    return pts.join(' ');
  }
  if (kind === 'string' && isSlack) {
    const dx = bx - ax;
    const dy = by - ay;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const sag = Math.min(64, Math.sqrt(Math.max(0, 0.375 * dist * 28)) + 8);
    const isNearVertical = Math.abs(dx) < Math.abs(dy) * 0.35;
    const ctrlX = (ax + bx) / 2 + (isNearVertical ? sag : 0);
    const ctrlY = (ay + by) / 2 + (isNearVertical ? 0 : sag);
    return `M ${ax} ${ay} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${bx} ${by}`;
  }
  return `M ${ax} ${ay} L ${bx} ${by}`;
}

export interface SavedWhiteboardRoomSummary {
  roomId: string;
  title: string;
  updatedAt: string;
  pageCount?: number;
}

export const WhiteboardsView: React.FC<{
  userKey?: string;
  displayName?: string;
  isSignedIn?: boolean;
  onNavigate?: (section: NavSection) => void;
}> = ({ userKey = 'guest', displayName: propDisplayName, isSignedIn = false }) => {
  const { getActiveSubView, setAppSubView } = useSuperNav();
  const modeRaw = getActiveSubView('whiteboards');
  const wbSection: 'home' | 'docs' | StudioModeTab =
    modeRaw === 'home' || modeRaw === 'docs'
      ? modeRaw
      : ['ink', 'geometry', 'shapes', 'tables', 'insert', 'paper'].includes(modeRaw)
        ? (modeRaw as StudioModeTab)
        : 'home';
  const activeMode: StudioModeTab = ['ink', 'geometry', 'shapes', 'tables', 'insert', 'paper'].includes(
    wbSection
  )
    ? (wbSection as StudioModeTab)
    : 'ink';
  const setMode = (m: 'home' | 'docs' | StudioModeTab) => setAppSubView('whiteboards', m);

  const initialRoomId = useMemo(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const r = sp.get('room');
      if (r && r.trim()) return r.trim().slice(0, 64);
    }
    return 'asan-studio-room';
  }, []);

  const initialRoomAccess = useMemo<WhiteboardSharePermission>(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('access') === 'view') return 'view';
    }
    return 'collab';
  }, []);

  const [roomAccess, setRoomAccess] = useState<WhiteboardSharePermission>(initialRoomAccess);
  const isViewOnly = roomAccess === 'view';
  const isViewOnlyRef = useRef(isViewOnly);
  isViewOnlyRef.current = isViewOnly;

  const [state, setState] = useState<WhiteboardState>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = window.sessionStorage.getItem(`asan_paper_session_v1_${initialRoomId}`);
        if (raw) return JSON.parse(raw) as WhiteboardState;
      } catch {
        // ignore
      }
    }
    return createInitialWhiteboardState(initialRoomId);
  });

  const [historyPast, setHistoryPast] = useState<WhiteboardState[]>([]);
  const [historyFuture, setHistoryFuture] = useState<WhiteboardState[]>([]);
  const isRemoteUpdateRef = useRef(false);
  const wsRef = useRef<WebSocket | null>(null);
  const clientIdRef = useRef(`wb-${Math.random().toString(36).slice(2, 9)}`);

  // Studio UI tool state
  const [leftTool, setLeftTool] = useState<LeftTool>(() =>
    initialRoomAccess === 'view' ? 'pan' : 'pen'
  );
  const [penStyle, setPenStyle] = useState<PenStyle>('ballpoint');
  const [penColor, setPenColor] = useState('#0F172A');
  const [customSwatches, setCustomSwatches] = useState<string[]>([]);
  const [penWidth, setPenWidth] = useState(3);
  const [penOpacity, setPenOpacity] = useState(1);
  const [laserColor, setLaserColor] = useState('#EF4444');
  const [laserBehavior, setLaserBehavior] = useState<LaserBehavior>('fade');
  const [pickLineMode, setPickLineMode] = useState(false);

  const [renderStyle, setRenderStyle] = useState<ShapeRenderStyle>('solid');
  const [shapeOutline, setShapeOutline] = useState('#0F172A');
  const [shapeFill, setShapeFill] = useState('rgba(29,78,216,0.12)');
  const [connectorKind, setConnectorKind] = useState<ConnectorKind>('wire-ortho');
  const [pendingPort, setPendingPort] = useState<{
    pageId: string;
    elementId: string;
    portId: string;
    x: number;
    y: number;
  } | null>(null);
  const [connectCursor, setConnectCursor] = useState<{ x: number; y: number } | null>(null);

  const [rightOpen, setRightOpen] = useState(true);
  const [rightTab, setRightTab] = useState<'library' | 'inspector' | 'selection' | 'pages'>('library');
  const [shapeSearch, setShapeSearch] = useState('');
  const [shapeCat, setShapeCat] = useState<string>('All');
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [selectedConnectorId, setSelectedConnectorId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0.92);
  const [exportOpen, setExportOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [userName, setUserName] = useState(propDisplayName || 'Student');
  const [collaborators, setCollaborators] = useState<{ userId: string; name: string; color: string }[]>([]);
  const [remoteCursors, setRemoteCursors] = useState<
    Record<string, { name: string; color: string; x: number; y: number; pageId?: string }>
  >({});
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const utilityTools = useWorkspaceUtilityTools(300_000);
  const [joinRoomInput, setJoinRoomInput] = useState('');
  const [savedRooms, setSavedRooms] = useState<SavedWhiteboardRoomSummary[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(`asan_whiteboard_rooms_v1_${userKey}`);
      const parsed = raw ? (JSON.parse(raw) as SavedWhiteboardRoomSummary[]) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  // Sync saved rooms index from workspace state sync & backend
  useEffect(() => {
    const syncRooms = () => {
      try {
        const dbRooms = getHydratedWorkspaceState<SavedWhiteboardRoomSummary[]>(
          userKey,
          'whiteboard_rooms'
        );
        const raw = window.localStorage.getItem(`asan_whiteboard_rooms_v1_${userKey}`);
        const localRooms = raw ? (JSON.parse(raw) as SavedWhiteboardRoomSummary[]) : [];
        const mergedMap = new Map<string, SavedWhiteboardRoomSummary>();
        [...(Array.isArray(dbRooms) ? dbRooms : []), ...(Array.isArray(localRooms) ? localRooms : [])].forEach(
          (r) => {
            if (r?.roomId) mergedMap.set(r.roomId, r);
          }
        );
        if (!mergedMap.has(state.roomId)) {
          mergedMap.set(state.roomId, {
            roomId: state.roomId,
            title: state.title || 'Untitled Notebook',
            updatedAt: new Date().toISOString(),
            pageCount: state.pages.length,
          });
        }
        setSavedRooms(
          Array.from(mergedMap.values()).sort((a, b) =>
            (b.updatedAt || '').localeCompare(a.updatedAt || '')
          )
        );
      } catch {
        // ignore
      }
    };
    syncRooms();
    window.addEventListener(WORKSPACE_STATES_HYDRATED_EVENT, syncRooms);
    return () => window.removeEventListener(WORKSPACE_STATES_HYDRATED_EVENT, syncRooms);
  }, [userKey, state.roomId, state.title, state.pages.length]);

  const openOrCreateNotebook = useCallback(
    async (
      targetRoomId: string,
      preset?: { title: string; template: PaperTemplateId; interleaf?: boolean }
    ) => {
      const cleanRoom = targetRoomId.trim().slice(0, 64) || `asan-board-${Date.now().toString(36)}`;
      // Check session/offline storage first unless explicit fresh preset requested
      if (!preset) {
        try {
          const sess = window.sessionStorage.getItem(`asan_paper_session_v1_${cleanRoom}`);
          if (sess) {
            const parsed = JSON.parse(sess) as WhiteboardState;
            if (Array.isArray(parsed.pages)) {
              isRemoteUpdateRef.current = true;
              setState(parsed);
              setMode('ink');
              return;
            }
          }
          const qRaw = window.localStorage.getItem(`asan_paper_offline_queue_v1_${cleanRoom}`);
          if (qRaw) {
            const qParsed = JSON.parse(qRaw) as { state?: WhiteboardState };
            if (qParsed?.state && Array.isArray(qParsed.state.pages)) {
              isRemoteUpdateRef.current = true;
              setState(qParsed.state);
              setMode('ink');
              return;
            }
          }
        } catch {
          // ignore
        }
        try {
          const remote = await apiOptionalAuthFetch<{ exists?: boolean; state?: WhiteboardState }>(
            `/api/whiteboard/rooms/${encodeURIComponent(cleanRoom)}`
          );
          if (remote?.exists && remote.state && Array.isArray(remote.state.pages)) {
            isRemoteUpdateRef.current = true;
            setState(remote.state);
            setMode('ink');
            return;
          }
        } catch {
          // fallback to fresh state
        }
      }

      const fresh = createInitialWhiteboardState(cleanRoom);
      if (preset) {
        fresh.title = preset.title;
        if (preset.interleaf) {
          const p1 = createBlankPage('blank', 'white');
          const p2 = createBlankPage('ruled', 'white');
          fresh.pages = [p1, p2];
          fresh.activePageId = p1.id;
        } else {
          const p1 = createBlankPage(preset.template, 'white');
          fresh.pages = [p1];
          fresh.activePageId = p1.id;
        }
      }
      isRemoteUpdateRef.current = true;
      setState(fresh);
      setHistoryPast([]);
      setHistoryFuture([]);
      setSelectedElementId(null);
      setSelectedConnectorId(null);
      setMode('ink');
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    const onOpenWhiteboard = (evt: Event) => {
      const detail = (evt as CustomEvent<{ roomId?: string; permission?: WhiteboardSharePermission }>)
        .detail;
      if (!detail?.roomId) return;
      const perm: WhiteboardSharePermission = detail.permission === 'view' ? 'view' : 'collab';
      setRoomAccess(perm);
      setLeftTool(perm === 'view' ? 'pan' : 'pen');
      void openOrCreateNotebook(detail.roomId);
    };
    window.addEventListener('asan-open-whiteboard', onOpenWhiteboard);
    return () => window.removeEventListener('asan-open-whiteboard', onOpenWhiteboard);
  }, [openOrCreateNotebook]);

  // Laser state & scroll/pan ref
  const [laserPts, setLaserPts] = useState<{ pageId: string; x: number; y: number; ts: number }[]>([]);
  const mainScrollRef = useRef<HTMLElement | null>(null);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const printoutInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const activePage = useMemo(
    () => state.pages.find((p) => p.id === state.activePageId) || state.pages[0],
    [state.pages, state.activePageId]
  );

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const commitState = useCallback(
    (updater: (prev: WhiteboardState) => WhiteboardState, recordUndo = true) => {
      if (isViewOnlyRef.current) return;
      setState((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        if (recordUndo && !isRemoteUpdateRef.current) {
          setHistoryPast((hp) => [...hp.slice(-29), prev]);
          setHistoryFuture([]);
        }
        return next;
      });
    },
    []
  );

  const selectActivePage = useCallback((pageId: string) => {
    if (isViewOnlyRef.current) {
      isRemoteUpdateRef.current = true;
      setState((prev) => (prev.activePageId === pageId ? prev : { ...prev, activePageId: pageId }));
      return;
    }
    commitState((prev) => ({ ...prev, activePageId: pageId }), false);
  }, [commitState]);

  const handleDuplicateAsEditableCopy = useCallback(() => {
    const nextRoomId = `wb-copy-${Date.now().toString(36)}`;
    const cloned: WhiteboardState = {
      ...JSON.parse(JSON.stringify(state)),
      roomId: nextRoomId,
      title: `${state.title || 'Shared Board'} (Copy)`,
    };
    setRoomAccess('collab');
    isViewOnlyRef.current = false;
    setLeftTool('pen');
    setHistoryPast([]);
    setHistoryFuture([]);
    setState(cloned);
    if (typeof window !== 'undefined') {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('room', nextRoomId);
      nextUrl.searchParams.set('access', 'collab');
      window.history.replaceState({}, '', `${nextUrl.pathname}${nextUrl.search}`);
    }
    notify('Editable copy created in your workspace.');
  }, [state]);

  const undo = () => {
    if (isViewOnlyRef.current) return;
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const last = past[past.length - 1];
      setHistoryFuture((f) => [state, ...f]);
      setState(last);
      return past.slice(0, -1);
    });
  };

  const redo = () => {
    if (isViewOnlyRef.current) return;
    setHistoryFuture((fut) => {
      if (fut.length === 0) return fut;
      const next = fut[0];
      setHistoryPast((p) => [...p, state]);
      setState(next);
      return fut.slice(1);
    });
  };

  // Tier 1 (sessionStorage) + Tier 2 (localStorage offline queue) + Tier 3 (Supabase/REST + WS)
  useEffect(() => {
    try {
      window.sessionStorage.setItem(`asan_paper_session_v1_${state.roomId}`, JSON.stringify(state));
    } catch {
      // ignore quota
    }
    try {
      const listKey = `asan_whiteboard_rooms_v1_${userKey}`;
      const prevRaw = window.localStorage.getItem(listKey);
      const prevList: SavedWhiteboardRoomSummary[] = prevRaw ? JSON.parse(prevRaw) : [];
      const nextList: SavedWhiteboardRoomSummary[] = [
        {
          roomId: state.roomId,
          title: state.title || 'Untitled Notebook',
          updatedAt: new Date().toISOString(),
          pageCount: state.pages.length,
        },
        ...prevList.filter((r) => r.roomId !== state.roomId),
      ].slice(0, 25);
      window.localStorage.setItem(listKey, JSON.stringify(nextList));
      setSavedRooms(nextList);
    } catch {
      // ignore room list error
    }

    if (isRemoteUpdateRef.current) {
      isRemoteUpdateRef.current = false;
      return;
    }

    if (isViewOnly) {
      return;
    }

    const timer = window.setTimeout(async () => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'state', state }));
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        try {
          window.localStorage.setItem(
            `asan_paper_offline_queue_v1_${state.roomId}`,
            JSON.stringify({ title: state.title, state, queuedAt: Date.now() })
          );
        } catch {
          // ignore
        }
        return;
      }
      try {
        await apiOptionalAuthFetch(
          `/api/whiteboard/rooms/${encodeURIComponent(state.roomId)}/snapshot`,
          {
            method: 'POST',
            body: JSON.stringify({ title: state.title, state, senderId: clientIdRef.current }),
          }
        );
        window.localStorage.removeItem(`asan_paper_offline_queue_v1_${state.roomId}`);
        if (isSignedIn && userKey && userKey !== 'guest') {
          try {
            const listKey = `asan_whiteboard_rooms_v1_${userKey}`;
            const prevRaw = window.localStorage.getItem(listKey);
            const prevList: SavedWhiteboardRoomSummary[] = prevRaw ? JSON.parse(prevRaw) : [];
            saveWorkspaceStateToDb(userKey, 'whiteboard_rooms', prevList, { isGuest: !isSignedIn });
          } catch {
            // ignore room list sync error
          }
        }
      } catch {
        try {
          window.localStorage.setItem(
            `asan_paper_offline_queue_v1_${state.roomId}`,
            JSON.stringify({ title: state.title, state, queuedAt: Date.now() })
          );
        } catch {
          // ignore
        }
      }
    }, 650);

    return () => window.clearTimeout(timer);
  }, [state, isSignedIn, userKey]);

  // Flush offline queue on reconnect & load initial room snapshot
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const data = await apiOptionalAuthFetch<{ exists?: boolean; state?: WhiteboardState }>(
          `/api/whiteboard/rooms/${encodeURIComponent(state.roomId)}`
        );
        if (!cancelled && data?.exists && data.state && Array.isArray(data.state.pages)) {
          isRemoteUpdateRef.current = true;
          setState(data.state);
        }
      } catch {
        // stay local
      }
    })();

    const flushOffline = async () => {
      const qKey = `asan_paper_offline_queue_v1_${state.roomId}`;
      const raw = window.localStorage.getItem(qKey);
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw) as { title?: string; state?: WhiteboardState };
        if (parsed.state) {
          await apiOptionalAuthFetch(
            `/api/whiteboard/rooms/${encodeURIComponent(state.roomId)}/snapshot`,
            {
              method: 'POST',
              body: JSON.stringify({
                title: parsed.title || 'Untitled Notebook',
                state: parsed.state,
                senderId: clientIdRef.current,
              }),
            }
          );
          window.localStorage.removeItem(qKey);
        }
      } catch {
        // retry later
      }
    };
    window.addEventListener('online', flushOffline);
    return () => {
      cancelled = true;
      window.removeEventListener('online', flushOffline);
    };
  }, [state.roomId]);

  // WebSocket live connection (/ws/whiteboard)
  useEffect(() => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws/whiteboard?room=${encodeURIComponent(
      state.roomId
    )}&userId=${encodeURIComponent(clientIdRef.current)}&name=${encodeURIComponent(
      userName
    )}&color=${encodeURIComponent('#1D4ED8')}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as {
          type?: string;
          users?: { userId: string; name: string; color: string }[];
          userId?: string;
          name?: string;
          color?: string;
          x?: number;
          y?: number;
          pageId?: string;
          senderId?: string;
          state?: WhiteboardState;
        };
        if (msg.type === 'presence' || msg.type === 'ready') {
          if (Array.isArray(msg.users)) setCollaborators(msg.users);
        } else if (msg.type === 'cursor' && msg.userId && msg.userId !== clientIdRef.current) {
          setRemoteCursors((prev) => ({
            ...prev,
            [msg.userId!]: {
              name: msg.name || 'Peer',
              color: msg.color || '#1D4ED8',
              x: msg.x || 0,
              y: msg.y || 0,
              pageId: msg.pageId,
            },
          }));
        } else if (
          msg.type === 'state' &&
          msg.state &&
          msg.senderId !== clientIdRef.current &&
          Array.isArray(msg.state.pages)
        ) {
          isRemoteUpdateRef.current = true;
          setState(msg.state);
        }
      } catch {
        // ignore
      }
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [state.roomId, userName]);

  // Fade laser trail timer
  useEffect(() => {
    if (laserBehavior !== 'fade' || laserPts.length === 0) return;
    const t = window.setInterval(() => {
      const now = Date.now();
      setLaserPts((prev) => prev.filter((p) => now - p.ts < 1200));
    }, 80);
    return () => window.clearInterval(t);
  }, [laserBehavior, laserPts.length]);

  // Global keyboard shortcuts (Ctrl+Z, Ctrl+Y, Ctrl+V image paste)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      }
    };
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (!blob) continue;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              insertImageOnPage(reader.result, 'Pasted Image');
            }
          };
          reader.readAsDataURL(blob);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('paste', onPaste);
    };
  });

  // --- ELEMENT & PAGE MUTATORS ---
  const updateActivePage = useCallback(
    (fn: (page: WhiteboardPage) => WhiteboardPage, recordUndo = true) => {
      commitState(
        (prev) => ({
          ...prev,
          pages: prev.pages.map((p) => (p.id === prev.activePageId ? fn(p) : p)),
        }),
        recordUndo
      );
    },
    [commitState]
  );

  const insertPresetShape = (presetId: string, dropX?: number, dropY?: number) => {
    const def = PRESET_MAP[presetId];
    if (!def) return;
    const x = dropX !== undefined ? Math.max(12, dropX - def.defaultWidth / 2) : 220 + Math.random() * 60;
    const y = dropY !== undefined ? Math.max(12, dropY - def.defaultHeight / 2) : 220 + Math.random() * 60;
    const el: ShapeElement = {
      id: `el-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'shape',
      presetId: def.id,
      title: def.title,
      category: def.category,
      x,
      y,
      width: def.defaultWidth,
      height: def.defaultHeight,
      rotation: 0,
      visible: true,
      locked: false,
      renderLayer: 'over-ink',
      renderStyle,
      strokeColor: shapeOutline,
      fillColor: shapeFill,
      strokeWidth: 2,
      lineStyle: 'solid',
      showLabels: true,
      showDimensions: true,
      labels: { ...def.defaultLabels },
      dimensions: { ...def.defaultDimensions },
      params: { ...def.defaultParams },
      opacity: 1,
      wheelAngle: 0,
    };
    updateActivePage((p) => ({ ...p, elements: [...p.elements, el] }));
    setSelectedElementId(el.id);
    setSelectedConnectorId(null);
    setLeftTool('select');
  };

  const insertTablePreset = (kind: 'custom' | 'titration' | 'ohms' | 'prism') => {
    const map: Record<typeof kind, { title: string; headers: string[]; rows: string[][] }> = {
      custom: {
        title: 'Data Table (4×4)',
        headers: ['Col 1', 'Col 2', 'Col 3', 'Col 4'],
        rows: [
          ['1', '10', '20', '30'],
          ['2', '15', '25', '40'],
          ['3', '20', '30', '50'],
        ],
      },
      titration: {
        title: 'Titration (Burette Reading)',
        headers: ['S.No', 'Initial (mL)', 'Final (mL)', 'Titre (mL)'],
        rows: [
          ['1', '0.0', '24.6', '24.6'],
          ['2', '0.0', '24.5', '24.5'],
          ['3', '0.0', '24.5', '24.5'],
        ],
      },
      ohms: {
        title: "Ohm's Law (V–I Observation)",
        headers: ['Trial', 'V (Volt)', 'I (Amp)', 'R = V/I (Ω)'],
        rows: [
          ['1', '1.5', '0.30', '5.0'],
          ['2', '3.0', '0.60', '5.0'],
          ['3', '4.5', '0.90', '5.0'],
        ],
      },
      prism: {
        title: 'Prism i–δ Observation',
        headers: ['S.No', 'Incidence i (°)', 'Deviation δ (°)'],
        rows: [
          ['1', '35', '41.5'],
          ['2', '45', '37.2'],
          ['3', '55', '39.4'],
        ],
      },
    };
    const spec = map[kind];
    const el: TableElement = {
      id: `tbl-${Date.now().toString(36)}`,
      kind: 'table',
      title: spec.title,
      headers: spec.headers,
      rows: spec.rows,
      hasHeaderRow: true,
      summaryMode: 'mean',
      x: 110,
      y: 160,
      width: 480,
      height: 185,
      rotation: 0,
      visible: true,
      locked: false,
      renderLayer: 'over-ink',
    };
    updateActivePage((p) => ({ ...p, elements: [...p.elements, el] }));
    setSelectedElementId(el.id);
    setRightTab('inspector');
    setLeftTool('select');
  };

  const insertGraphPreset = (kind: '4q' | 'calc' | 'bestfit', customPts?: { x: number; y: number }[]) => {
    const el: GraphElement = {
      id: `grp-${Date.now().toString(36)}`,
      kind: 'graph',
      title:
        kind === 'bestfit'
          ? 'Lab Practical Graph (Best-Fit)'
          : kind === 'calc'
            ? 'Calculus / Quadratic Plot'
            : '4-Quadrant Function Graph',
      mode: kind === 'bestfit' ? 'q1' : '4-quadrant',
      xLabel: 'x',
      yLabel: 'y',
      xMin: kind === 'bestfit' ? 0 : -6,
      xMax: kind === 'bestfit' ? 6 : 6,
      yMin: kind === 'bestfit' ? 0 : -6,
      yMax: kind === 'bestfit' ? 12 : 6,
      equations:
        kind === 'bestfit'
          ? []
          : [
              {
                id: `fn-${Date.now()}`,
                equation: kind === 'calc' ? '0.4*x^2 - 2' : '2*sin(x)',
                color: '#1D4ED8',
              },
            ],
      points:
        customPts ||
        (kind === 'bestfit'
          ? [
              { x: 1, y: 2.1 },
              { x: 2, y: 4.0 },
              { x: 3, y: 6.2 },
              { x: 4, y: 8.1 },
              { x: 5, y: 9.8 },
            ]
          : []),
      showBestFit: kind === 'bestfit',
      x: 140,
      y: 220,
      width: 340,
      height: 270,
      rotation: 0,
      visible: true,
      locked: false,
      renderLayer: 'over-ink',
    };
    updateActivePage((p) => ({ ...p, elements: [...p.elements, el] }));
    setSelectedElementId(el.id);
    setRightTab('inspector');
    setLeftTool('select');
  };

  const insertCurvePathPreset = (equation: string, customPts?: { x: number; y: number }[]) => {
    const w = 320;
    const h = 240;
    const pts =
      customPts ||
      sampleCurveToBoxPoints({
        equation,
        xMin: -6,
        xMax: 6,
        yMin: -6,
        yMax: 6,
        boxWidth: w,
        boxHeight: h,
      });
    const el: CurvePathElement = {
      id: `pth-${Date.now().toString(36)}`,
      kind: 'curve-path',
      name: equation,
      equation,
      xMin: -6,
      xMax: 6,
      yMin: -6,
      yMax: 6,
      color: '#1D4ED8',
      strokeWidth: 2.5,
      lineStyle: 'solid',
      showEquationLabel: true,
      showEndpoints: true,
      points: pts,
      x: 160,
      y: 200,
      width: w,
      height: h,
      rotation: 0,
      visible: true,
      locked: false,
      renderLayer: 'over-ink',
    };
    updateActivePage((p) => ({ ...p, elements: [...p.elements, el] }));
    setSelectedElementId(el.id);
    setRightTab('inspector');
    setLeftTool('select');
  };

  const convertStrokeToCurvePath = (stroke: InkStroke) => {
    if (!stroke.points.length) return;
    const xs = stroke.points.map((p) => p.x);
    const ys = stroke.points.map((p) => p.y);
    const minX = Math.min(...xs) - 10;
    const minY = Math.min(...ys) - 10;
    const maxX = Math.max(...xs) + 10;
    const maxY = Math.max(...ys) + 10;
    const el: CurvePathElement = {
      id: `pth-${Date.now().toString(36)}`,
      kind: 'curve-path',
      name: 'Hand Path',
      equation: 'hand-drawn',
      xMin: -6,
      xMax: 6,
      yMin: -6,
      yMax: 6,
      color: stroke.color || '#1D4ED8',
      strokeWidth: stroke.width || 2.5,
      lineStyle: 'solid',
      showEquationLabel: false,
      showEndpoints: true,
      points: stroke.points.map((p) => ({ x: p.x - minX, y: p.y - minY })),
      x: minX,
      y: minY,
      width: Math.max(40, maxX - minX),
      height: Math.max(40, maxY - minY),
      rotation: 0,
      visible: true,
      locked: false,
      renderLayer: 'over-ink',
    };
    updateActivePage((p) => ({
      ...p,
      strokes: p.strokes.filter((s) => s.id !== stroke.id),
      elements: [...p.elements, el],
    }));
    setSelectedElementId(el.id);
    setPickLineMode(false);
    setRightTab('inspector');
    notify('Converted ink line to editable Curve Path.');
  };

  const insertTextBoxAt = (x = 180, y = 200) => {
    const el: TextBoxElement = {
      id: `txt-${Date.now().toString(36)}`,
      kind: 'text',
      text: 'E = m·c^{2}   |   H_{2}O ⇌ H^{+} + OH^{-}',
      fontFamily: 'DM Sans, sans-serif',
      fontSize: 16,
      align: 'left',
      color: '#0F172A',
      highlightColor: 'transparent',
      showBorder: false,
      x,
      y,
      width: 300,
      height: 54,
      rotation: 0,
      visible: true,
      locked: false,
      renderLayer: 'over-ink',
    };
    updateActivePage((p) => ({ ...p, elements: [...p.elements, el] }));
    setSelectedElementId(el.id);
    setRightTab('inspector');
    setLeftTool('select');
  };

  const insertImageOnPage = (src: string, caption = 'Inserted Image') => {
    const el: ImageElement = {
      id: `img-${Date.now().toString(36)}`,
      kind: 'image',
      src,
      caption,
      opacity: 1,
      showBorder: true,
      x: 90,
      y: 90,
      width: 440,
      height: 310,
      rotation: 0,
      visible: true,
      locked: false,
      renderLayer: 'over-ink',
    };
    updateActivePage((p) => ({ ...p, elements: [...p.elements, el] }));
    setSelectedElementId(el.id);
    setLeftTool('select');
  };

  const handleAppendPrintoutFile = async (file: File) => {
    const lower = file.name.toLowerCase();
    if (file.type.startsWith('image/')) {
      const r = new FileReader();
      r.onload = () => typeof r.result === 'string' && insertImageOnPage(r.result, file.name);
      r.readAsDataURL(file);
      return;
    }
    if (lower.endsWith('.csv')) {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length === 0) return;
      const parsed = lines.map((l) => l.split(',').map((c) => c.trim()));
      const el: TableElement = {
        id: `tbl-${Date.now().toString(36)}`,
        kind: 'table',
        title: file.name,
        headers: parsed[0],
        rows: parsed.slice(1, 18),
        hasHeaderRow: true,
        summaryMode: 'mean',
        x: 70,
        y: 90,
        width: 560,
        height: Math.min(480, 90 + parsed.slice(1, 18).length * 28),
        rotation: 0,
        visible: true,
        locked: false,
        renderLayer: 'over-ink',
      };
      updateActivePage((p) => ({ ...p, elements: [...p.elements, el] }));
      setSelectedElementId(el.id);
      notify(`Imported CSV table: ${file.name}`);
      return;
    }
    if (lower.endsWith('.txt')) {
      const text = await file.text();
      const el: TextBoxElement = {
        id: `txt-${Date.now().toString(36)}`,
        kind: 'text',
        text: text.slice(0, 3500),
        fontFamily: 'IBM Plex Mono, monospace',
        fontSize: 13,
        align: 'left',
        color: '#0F172A',
        highlightColor: 'rgba(248,250,252,0.85)',
        showBorder: true,
        x: 60,
        y: 70,
        width: 660,
        height: 460,
        rotation: 0,
        visible: true,
        locked: false,
        renderLayer: 'over-ink',
      };
      updateActivePage((p) => ({ ...p, elements: [...p.elements, el] }));
      notify(`Appended TXT printout: ${file.name}`);
      return;
    }
    if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
        const ab = await file.arrayBuffer();
        const pdf = await pdfjs.getDocument({ data: ab }).promise;
        const maxPages = Math.min(pdf.numPages, 6);
        const newPages: WhiteboardPage[] = [];
        for (let i = 1; i <= maxPages; i++) {
          const pg = await pdf.getPage(i);
          const vp = pg.getViewport({ scale: 1.35 });
          const canvas = document.createElement('canvas');
          canvas.width = vp.width;
          canvas.height = vp.height;
          await pg.render({ canvasContext: canvas.getContext('2d')!, viewport: vp, canvas }).promise;
          const imgUrl = canvas.toDataURL('image/png');
          const blank = createBlankPage('blank', 'white');
          blank.elements.push({
            id: `pdf-img-${Date.now()}-${i}`,
            kind: 'image',
            src: imgUrl,
            caption: `${file.name} · Page ${i}`,
            opacity: 1,
            showBorder: false,
            x: 24,
            y: 24,
            width: A4_WIDTH - 48,
            height: Math.min(A4_HEIGHT - 48, Math.round(((A4_WIDTH - 48) * vp.height) / vp.width)),
            rotation: 0,
            visible: true,
            locked: false,
            renderLayer: 'under-ink',
          });
          newPages.push(blank);
        }
        commitState((prev) => ({
          ...prev,
          pages: [...prev.pages, ...newPages],
          activePageId: newPages[0]?.id || prev.activePageId,
        }));
        notify(`Appended ${newPages.length} PDF page printout(s) from ${file.name}`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'PDF printout import failed.');
      }
    }
  };

  // --- PDF & PNG EXPORTS + SAVE PDF TO MASTER DRIVE ---
  const renderPageCompositeCanvas = async (page: WhiteboardPage): Promise<HTMLCanvasElement> => {
    const sheetNode = document.querySelector(`[data-asan-sheet-id="${page.id}"]`) as HTMLElement | null;
    if (sheetNode) {
      try {
        const { toCanvas } = await import('html-to-image');
        const rendered = await toCanvas(sheetNode, {
          width: A4_WIDTH,
          height: A4_HEIGHT,
          pixelRatio: 1.5,
          backgroundColor: page.bgColor || '#FFFFFF',
          style: { transform: 'none', transformOrigin: 'top left' },
          filter: (node) => {
            if (node instanceof HTMLElement && node.classList.contains('no-print')) return false;
            return true;
          },
        });
        return rendered;
      } catch {
        // fallback below if DOM snapshot fails for off-screen traversal page
      }
    }

    const out = document.createElement('canvas');
    out.width = A4_WIDTH * 1.5;
    out.height = A4_HEIGHT * 1.5;
    const ctx = out.getContext('2d')!;
    ctx.scale(1.5, 1.5);

    const bgC = document.createElement('canvas');
    drawPaperTemplate(bgC, page);
    ctx.drawImage(bgC, 0, 0, A4_WIDTH, A4_HEIGHT);

    for (const el of page.elements) {
      if (!el.visible) continue;
      ctx.save();
      ctx.translate(el.x + el.width / 2, el.y + el.height / 2);
      ctx.rotate(((el.rotation || 0) * Math.PI) / 180);
      ctx.translate(-el.width / 2, -el.height / 2);
      if (el.kind === 'image') {
        const img = new Image();
        img.src = el.src;
        await new Promise<void>((r) => {
          if (img.complete) return r();
          img.onload = () => r();
          img.onerror = () => r();
        });
        ctx.globalAlpha = el.opacity;
        ctx.drawImage(img, 0, 0, el.width, el.height);
      } else if (el.kind === 'text') {
        ctx.fillStyle = el.color;
        ctx.font = `${el.fontSize}px sans-serif`;
        ctx.fillText(el.text.replace(/[_^{}]/g, ''), 6, el.fontSize + 6, el.width - 12);
      } else {
        ctx.strokeStyle = '#1D4ED8';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(2, 2, el.width - 4, el.height - 4);
        ctx.fillStyle = '#0F172A';
        ctx.font = '11px monospace';
        const label =
          el.kind === 'shape'
            ? el.title
            : el.kind === 'table'
              ? el.title
              : el.kind === 'graph'
                ? el.title
                : el.equation;
        ctx.fillText(label, 8, 18, el.width - 16);
      }
      ctx.restore();
    }

    const inkC = document.createElement('canvas');
    drawInkCanvas(inkC, page.strokes);
    ctx.drawImage(inkC, 0, 0, A4_WIDTH, A4_HEIGHT);
    return out;
  };

  const buildPdfBlob = async (onePageMode = false): Promise<{ blob: Blob; fileName: string }> => {
    const { jsPDF } = await import('jspdf');
    const safeTitle = (state.title || 'ASAN-Paper').replace(/[^a-zA-Z0-9_-]/g, '_');
    if (onePageMode) {
      const totalH = A4_HEIGHT * state.pages.length;
      const doc = new jsPDF({ unit: 'px', format: [A4_WIDTH, totalH] });
      for (let i = 0; i < state.pages.length; i++) {
        const c = await renderPageCompositeCanvas(state.pages[i]);
        doc.addImage(c.toDataURL('image/png'), 'PNG', 0, i * A4_HEIGHT, A4_WIDTH, A4_HEIGHT);
      }
      return { blob: doc.output('blob'), fileName: `${safeTitle}-OnePage.pdf` };
    }
    const doc = new jsPDF({ unit: 'px', format: [A4_WIDTH, A4_HEIGHT] });
    for (let i = 0; i < state.pages.length; i++) {
      if (i > 0) doc.addPage([A4_WIDTH, A4_HEIGHT]);
      const c = await renderPageCompositeCanvas(state.pages[i]);
      doc.addImage(c.toDataURL('image/png'), 'PNG', 0, 0, A4_WIDTH, A4_HEIGHT);
    }
    return { blob: doc.output('blob'), fileName: `${safeTitle}.pdf` };
  };

  const handleSavePdfToMasterDrive = async () => {
    if (!isSignedIn) {
      notify('Sign in to save PDFs to your Master Drive folder.');
      return;
    }
    notify('Rendering A4 PDF & uploading to Master Drive...');
    const { blob, fileName } = await buildPdfBlob(false);
    const file = new File([blob], fileName, { type: 'application/pdf' });
    const res = await uploadWorkspaceVaultFile(file, 'drive_file');
    notify(`Saved ${fileName} to ${res.status.masterFolderPath || 'ASAN-Master-Folder'}!`);
  };

  const handleDownloadPdf = async (onePageMode: boolean) => {
    const { blob, fileName } = await buildPdfBlob(onePageMode);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    setExportOpen(false);
  };

  const handleSharePdf = async () => {
    const { blob, fileName } = await buildPdfBlob(false);
    const file = new File([blob], fileName, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ title: state.title, files: [file] });
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  // --- PORT CONNECTION COMPLETION ---
  const finishPortConnection = (targetPageId: string, toElementId: string, toPortId: string) => {
    if (!pendingPort || pendingPort.pageId !== targetPageId || pendingPort.elementId === toElementId) {
      setPendingPort(null);
      return;
    }
    const targetPg = state.pages.find((p) => p.id === targetPageId);
    if (!targetPg) return;
    const fromEl = targetPg.elements.find((e) => e.id === pendingPort.elementId);
    const toEl = targetPg.elements.find((e) => e.id === toElementId);
    const pa = fromEl && getElementPortsWorld(fromEl).find((p) => p.id === pendingPort.portId);
    const pb = toEl && getElementPortsWorld(toEl).find((p) => p.id === toPortId);
    const dist = pa && pb ? Math.round(Math.hypot(pb.x - pa.x, pb.y - pa.y)) : 120;

    const conn: BoardConnector = {
      id: `con-${Date.now().toString(36)}`,
      kind: connectorKind,
      fromElementId: pendingPort.elementId,
      fromPortId: pendingPort.portId,
      toElementId,
      toPortId,
      color: connectorKind === 'string' ? '#0F172A' : connectorKind === 'spring' ? '#7C3AED' : '#1D4ED8',
      strokeWidth: 2,
      coils: 8,
      restLength: Math.max(20, dist),
      extensible: connectorKind === 'spring',
      compressible: connectorKind === 'spring',
      allowSlack: connectorKind === 'string',
      orthoStrings: state.vhStrings,
      stiffness: 120,
      minCompressionRatio: 0.4,
      maxStretchRatio: 2.2,
      showArrow: false,
      label: connectorKind === 'string' ? 'T' : '',
    };
    updateActivePage((p) => ({ ...p, connectors: [...p.connectors, conn] }));
    setSelectedConnectorId(conn.id);
    setSelectedElementId(null);
    setPendingPort(null);
    setConnectCursor(null);
  };

  // Inspector selection references
  const selectedElement = activePage.elements.find((e) => e.id === selectedElementId) || null;
  const selectedConnector = activePage.connectors.find((c) => c.id === selectedConnectorId) || null;
  const curvePaths = activePage.elements.filter((e): e is CurvePathElement => e.kind === 'curve-path');

  const updateSelectedElement = (fn: (el: BoardElement) => BoardElement) => {
    if (!selectedElementId) return;
    updateActivePage((p) => ({
      ...p,
      elements: p.elements.map((e) => (e.id === selectedElementId ? fn(e) : e)),
    }));
  };

  return (
    <div className="h-[calc(100vh-5.5rem)] min-h-[620px] flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F1F4F8] dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden select-none">
      {/* A. TOP HEADER BAR (3 Horizontal Zones) */}
      <header className="h-13 px-3 sm:px-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 no-print">
        {/* 1. LEFT ZONE */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMode('home')}
            className={`px-2 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 shrink-0 transition-colors ${
              wbSection === 'home'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title="Whiteboards Home"
          >
            <Home className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Home</span>
          </button>
          <span className="font-semibold text-sm tracking-tight hidden xl:inline">ASAN Paper</span>
          <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">/</span>
          <input
            value={state.title}
            onChange={(e) => commitState((prev) => ({ ...prev, title: e.target.value }), false)}
            className="px-2 py-1 rounded-md border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-blue-500 bg-transparent text-xs sm:text-sm font-medium outline-none w-32 sm:w-44 truncate"
          />
        </div>

        {/* 2. CENTER ZONE (Studio Mode Tabs + Docs) */}
        <div className="hidden lg:flex items-center gap-1 overflow-x-auto">
          {(
            [
              ['ink', 'Ink & Pen'],
              ['geometry', 'Geometry Box'],
              ['shapes', 'Shapes & Lab'],
              ['tables', 'Tables & Graphs'],
              ['insert', 'Insert & Printout'],
              ['paper', 'Paper'],
              ['docs', 'Docs'],
            ] as ['ink' | 'geometry' | 'shapes' | 'tables' | 'insert' | 'paper' | 'docs', string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                wbSection === id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* 3. RIGHT ZONE */}
        <div className="flex items-center gap-1.5 relative">
          <WorkspaceUtilityBar tools={utilityTools} compact />
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Users className="w-3.5 h-3.5 text-blue-600" />
            <span className="font-mono text-[11px]">
              {collaborators.length > 0 ? `${collaborators.length} live` : 'offline'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            title="Direct Print"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Share</span>
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              Export PDF
            </button>
            {exportOpen && (
              <div className="absolute right-0 mt-1.5 w-60 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl py-1.5 z-50 text-xs">
                {isSignedIn && (
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      void handleSavePdfToMasterDrive();
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-blue-50 dark:hover:bg-blue-950/30 font-semibold text-blue-600 flex items-center gap-2"
                  >
                    <CloudUpload className="w-3.5 h-3.5" /> Save PDF to Master Drive
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf(false)}
                  className="w-full px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Save as A4 Pages PDF
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf(true)}
                  className="w-full px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Save as One-Page PDF
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setExportOpen(false);
                    const c = await renderPageCompositeCanvas(activePage);
                    const a = document.createElement('a');
                    a.href = c.toDataURL('image/png');
                    a.download = `${state.title || 'Page'}.png`;
                    a.click();
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Export Current Page (PNG)
                </button>
                <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${(state.title || 'Notebook').replace(/\s+/g, '_')}.asan.json`;
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(url), 4000);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Save Notebook (.asan.json)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    jsonInputRef.current?.click();
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Open Notebook (.asan.json)
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {isViewOnly && (
        <div className="px-3 sm:px-4 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800/60 flex flex-wrap items-center justify-between gap-2 text-xs no-print">
          <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-medium">
            <Eye className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              <strong>View-Only Mode</strong> — You can pan, zoom, flip pages, and export PDFs, while edits to Room{' '}
              <span className="font-mono">{state.roomId}</span> are locked.
            </span>
          </div>
          <button
            type="button"
            onClick={handleDuplicateAsEditableCopy}
            className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold inline-flex items-center gap-1.5 shrink-0"
          >
            <Copy className="w-3.5 h-3.5" />
            Duplicate as Editable Copy
          </button>
        </div>
      )}

      {/* HOME VIEW: SAVED WHITEBOARD NOTEBOOKS & ROOMS */}
      {wbSection === 'home' && (
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 select-text">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-cyan-400">
                ASAN Paper Whiteboards · Notebooks &amp; Rooms Home
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                Open a Whiteboard Notebook or Create a New Sheet
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Resume any local or synchronized collaborative room below, start a blank/ruled/interleaf/graph A4 notebook, or import an exported .asan.json file.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setMode('ink')}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <PenTool className="w-4 h-4" />
                Resume Active Board
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoomAccess('collab');
                  void openOrCreateNotebook(`board-${Date.now().toString(36)}`, {
                    title: `Blank A4 Notebook`,
                    template: 'blank',
                  });
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                New Blank
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoomAccess('collab');
                  void openOrCreateNotebook(`ruled-${Date.now().toString(36)}`, {
                    title: `Ruled Register`,
                    template: 'ruled',
                  });
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                + Ruled
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoomAccess('collab');
                  void openOrCreateNotebook(`interleaf-${Date.now().toString(36)}`, {
                    title: `Practical Interleaf Notebook`,
                    template: 'blank',
                    interleaf: true,
                  });
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                + Interleaf
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoomAccess('collab');
                  void openOrCreateNotebook(`graph-${Date.now().toString(36)}`, {
                    title: `Millimeter Graph Book`,
                    template: 'graph',
                  });
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                + Graph
              </button>
              <button
                type="button"
                onClick={() => jsonInputRef.current?.click()}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-500 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Import .asan.json
              </button>
              <button
                type="button"
                onClick={() => setMode('docs')}
                className="px-3.5 py-2 rounded-xl border border-blue-200 dark:border-cyan-800 bg-blue-50 dark:bg-cyan-950/40 text-xs font-semibold text-blue-700 dark:text-cyan-300 flex items-center gap-1.5"
              >
                <BookOpen className="w-4 h-4" />
                Docs
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Join or Open Room by ID:
            </span>
            <input
              type="text"
              value={joinRoomInput}
              onChange={(e) => setJoinRoomInput(e.target.value)}
              placeholder="Enter room code (e.g. physics-batch-a)"
              className="flex-1 min-w-[200px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                if (!joinRoomInput.trim()) return;
                setRoomAccess('collab');
                void openOrCreateNotebook(joinRoomInput.trim());
                setJoinRoomInput('');
              }}
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
            >
              Open Room Canvas
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedRooms.map((rm) => {
              const isCurrent = rm.roomId === state.roomId;
              return (
                <button
                  key={rm.roomId}
                  type="button"
                  onClick={() => {
                    setRoomAccess('collab');
                    void openOrCreateNotebook(rm.roomId);
                  }}
                  className={`text-left rounded-2xl border p-4 space-y-2 transition-colors ${
                    isCurrent
                      ? 'border-blue-500 dark:border-cyan-400 bg-white dark:bg-slate-900'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400 dark:hover:border-cyan-500/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                      {rm.title || 'Untitled Notebook'}
                    </div>
                    <span className="text-[11px] font-mono text-blue-600 dark:text-cyan-400 shrink-0">
                      {rm.pageCount || 1} pg
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                    Room: {rm.roomId}
                  </div>
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 dark:text-slate-400">
                      {rm.updatedAt ? new Date(rm.updatedAt).toLocaleDateString() : 'Local'}
                    </span>
                    <span className="font-semibold text-blue-600 dark:text-cyan-400">
                      Open Ink Canvas →
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* DOCS VIEW */}
      {wbSection === 'docs' && (
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 select-text">
          <InlineAppDocsPanel
            appId="whiteboards"
            onBackToHome={() => setMode('home')}
            onOpenEditor={() => setMode('ink')}
            editorButtonLabel="Open Ink Canvas"
          />
        </div>
      )}

      {/* B. CONTEXTUAL RIBBON BAR (h-12) */}
      {wbSection !== 'home' && wbSection !== 'docs' && (
      <>
      <div className="min-h-12 px-3 py-1.5 bg-slate-50 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto text-xs shrink-0 no-print">
        {activeMode === 'ink' && (
          <>
            <div className="flex items-center gap-1 shrink-0">
              {(
                [
                  ['ballpoint', 'Ballpoint'],
                  ['fountain', 'Fountain'],
                  ['pencil', 'Pencil'],
                  ['highlighter', 'Highlighter'],
                  ['galaxy', 'Galaxy Ink'],
                  ['laser', 'Laser Pointer'],
                ] as [PenStyle, string][]
              ).map(([st, lbl]) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setPenStyle(st);
                    setLeftTool(st === 'laser' ? 'laser' : 'pen');
                  }}
                  className={`px-2 py-1 rounded-md font-medium whitespace-nowrap ${
                    penStyle === st
                      ? 'bg-blue-600 text-white'
                      : 'hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="h-5 w-px bg-slate-300 dark:bg-slate-700 shrink-0" />
            {penStyle === 'laser' ? (
              <div className="flex items-center gap-1.5 shrink-0">
                {LASER_PRESETS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setLaserColor(c)}
                    className={`w-4 h-4 rounded-full border ${
                      laserColor === c ? 'ring-2 ring-blue-500' : 'border-slate-300'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <input
                  type="color"
                  value={laserColor}
                  onChange={(e) => setLaserColor(e.target.value)}
                  className="w-5 h-5 cursor-pointer bg-transparent"
                  title="Custom Laser Color"
                />
                <div className="flex items-center gap-1 ml-1 rounded-md border border-slate-200 dark:border-slate-700 p-0.5">
                  <button
                    type="button"
                    onClick={() => setLaserBehavior('fade')}
                    className={`px-2 py-0.5 rounded ${
                      laserBehavior === 'fade' ? 'bg-blue-600 text-white' : ''
                    }`}
                  >
                    Fade Trail
                  </button>
                  <button
                    type="button"
                    onClick={() => setLaserBehavior('hold')}
                    className={`px-2 py-0.5 rounded ${
                      laserBehavior === 'hold' ? 'bg-blue-600 text-white' : ''
                    }`}
                  >
                    Hold & Dim
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-1 shrink-0">
                {[...DEFAULT_PEN_SWATCHES, ...customSwatches].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setPenColor(c);
                      setLeftTool('pen');
                    }}
                    className={`w-4 h-4 rounded-full border ${
                      penColor === c ? 'ring-2 ring-blue-500 scale-110' : 'border-slate-300'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <label className="inline-flex items-center gap-0.5 cursor-pointer ml-1" title="Save custom color">
                  <input
                    type="color"
                    value={penColor}
                    onChange={(e) => setPenColor(e.target.value)}
                    className="w-5 h-5 bg-transparent cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setCustomSwatches((prev) => (prev.includes(penColor) ? prev : [...prev, penColor]))
                    }
                    className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-bold"
                  >
                    +
                  </button>
                </label>
              </div>
            )}
            <div className="h-5 w-px bg-slate-300 dark:bg-slate-700 shrink-0" />
            <label className="inline-flex items-center gap-1.5 shrink-0 font-mono">
              Tip
              <input
                type="range"
                min={1}
                max={16}
                value={penWidth}
                onChange={(e) => setPenWidth(Number(e.target.value))}
                className="w-16"
              />
              <span>{penWidth}px</span>
            </label>
            <label className="inline-flex items-center gap-1.5 shrink-0 font-mono">
              Opacity
              <input
                type="range"
                min={15}
                max={100}
                value={Math.round(penOpacity * 100)}
                onChange={(e) => setPenOpacity(Number(e.target.value) / 100)}
                className="w-14"
              />
              <span>{Math.round(penOpacity * 100)}%</span>
            </label>
            <div className="h-5 w-px bg-slate-300 dark:bg-slate-700 shrink-0" />
            <button
              type="button"
              onClick={() => {
                const last = activePage.strokes[activePage.strokes.length - 1];
                if (last) convertStrokeToCurvePath(last);
              }}
              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 hover:border-blue-500 whitespace-nowrap"
            >
              Last Line → Path
            </button>
            <button
              type="button"
              onClick={() => setPickLineMode((v) => !v)}
              className={`px-2 py-1 rounded border whitespace-nowrap ${
                pickLineMode ? 'bg-blue-600 text-white border-blue-600' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              Pick Line
            </button>
            <button
              type="button"
              onClick={() => updateActivePage((p) => ({ ...p, strokes: [] }))}
              className="px-2 py-1 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 whitespace-nowrap"
            >
              Clear Ink
            </button>
          </>
        )}

        {activeMode === 'geometry' && (
          <>
            {(
              [
                ['ruler-15', 'Scale 15cm'],
                ['protractor', 'Protractor'],
                ['set-square-45', '45°-45°-90°'],
                ['set-square-30', '30°-60°-90°'],
                ['compass', 'Compass'],
              ] as [GeometryToolKind, string][]
            ).map(([k, lbl]) => {
              const t = state.geometryTools.find((g) => g.toolKind === k);
              const active = Boolean(t?.visible);
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() =>
                    commitState(
                      (prev) => ({
                        ...prev,
                        geometryTools: prev.geometryTools.map((g) =>
                          g.toolKind === k ? { ...g, visible: !g.visible } : g
                        ),
                      }),
                      false
                    )
                  }
                  className={`px-2.5 py-1 rounded-md border font-medium whitespace-nowrap ${
                    active ? 'bg-blue-600 text-white border-blue-600' : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {lbl}
                </button>
              );
            })}
            <div className="h-5 w-px bg-slate-300 dark:bg-slate-700 shrink-0" />
            <button
              type="button"
              onClick={() => commitState((p) => ({ ...p, geometryGuides: !p.geometryGuides }), false)}
              className={`px-2.5 py-1 rounded-md border whitespace-nowrap ${
                state.geometryGuides ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              Guides
            </button>
            <button
              type="button"
              onClick={() => commitState((p) => ({ ...p, geometrySnap: !p.geometrySnap }), false)}
              className={`px-2.5 py-1 rounded-md border whitespace-nowrap ${
                state.geometrySnap ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              Snap Endpoints
            </button>
            <button
              type="button"
              onClick={() => commitState((p) => ({ ...p, geometryLocked: !p.geometryLocked }), false)}
              className={`px-2.5 py-1 rounded-md border font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
                state.geometryLocked
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              {state.geometryLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              {state.geometryLocked ? 'Unlock Tools' : 'Lock Tools'}
            </button>
          </>
        )}

        {activeMode === 'shapes' && (
          <>
            <span className="text-slate-500">Render Style:</span>
            {(
              [
                ['solid', 'Solid Shaded'],
                ['hollow', 'Hollow (Hidden Edges)'],
                ['margin', 'Margin Only'],
              ] as [ShapeRenderStyle, string][]
            ).map(([st, lbl]) => (
              <button
                key={st}
                type="button"
                onClick={() => setRenderStyle(st)}
                className={`px-2 py-1 rounded border whitespace-nowrap ${
                  renderStyle === st ? 'bg-blue-600 text-white border-blue-600' : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                {lbl}
              </button>
            ))}
            <label className="inline-flex items-center gap-1 shrink-0">
              Outline
              <input type="color" value={shapeOutline} onChange={(e) => setShapeOutline(e.target.value)} className="w-5 h-5" />
            </label>
            <label className="inline-flex items-center gap-1 shrink-0">
              Fill
              <input
                type="color"
                value={shapeFill.startsWith('#') ? shapeFill : '#1D4ED8'}
                onChange={(e) => setShapeFill(`${e.target.value}22`)}
                className="w-5 h-5"
              />
            </label>
            <div className="h-5 w-px bg-slate-300 dark:bg-slate-700 shrink-0" />
            <button
              type="button"
              onClick={() => setLeftTool((t) => (t === 'connect' ? 'select' : 'connect'))}
              className={`px-2.5 py-1 rounded border font-medium whitespace-nowrap ${
                leftTool === 'connect' ? 'bg-blue-600 text-white border-blue-600' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              Connect Parts
            </button>
            <button
              type="button"
              onClick={() => commitState((p) => ({ ...p, liveMotion: !p.liveMotion }), false)}
              className={`px-2 py-1 rounded border whitespace-nowrap ${
                state.liveMotion ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              Live Motion: {state.liveMotion ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => commitState((p) => ({ ...p, vhStrings: !p.vhStrings }), false)}
              className={`px-2 py-1 rounded border whitespace-nowrap ${
                state.vhStrings ? 'bg-blue-600 text-white border-blue-600' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              V/H Strings: {state.vhStrings ? 'ON' : 'OFF'}
            </button>
            {(
              [
                ['wire-ortho', 'Wire 90°'],
                ['wire', 'Wire'],
                ['string', 'String'],
                ['spring', 'Spring'],
              ] as [ConnectorKind, string][]
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setConnectorKind(k);
                  setLeftTool('connect');
                }}
                className={`px-2 py-1 rounded border whitespace-nowrap ${
                  connectorKind === k ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                {lbl}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setRightOpen(true);
                setRightTab('library');
              }}
              className="px-2.5 py-1 rounded bg-blue-600 text-white font-semibold whitespace-nowrap"
            >
              Browse Lab Parts
            </button>
          </>
        )}

        {activeMode === 'tables' && (
          <>
            <span className="text-slate-500">Tabulate:</span>
            <button type="button" onClick={() => insertTablePreset('custom')} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 whitespace-nowrap">
              Custom 4×4 Table
            </button>
            <button type="button" onClick={() => insertTablePreset('titration')} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 whitespace-nowrap">
              Titration (Burette Reading)
            </button>
            <button type="button" onClick={() => insertTablePreset('ohms')} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 whitespace-nowrap">
              Ohm&apos;s Law (V–I Table)
            </button>
            <button type="button" onClick={() => insertTablePreset('prism')} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 whitespace-nowrap">
              Prism i–δ Observation
            </button>
            <div className="h-5 w-px bg-slate-300 dark:bg-slate-700 shrink-0" />
            <span className="text-slate-500">Graph:</span>
            <button type="button" onClick={() => insertGraphPreset('4q')} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 whitespace-nowrap">
              4-Quadrant Function
            </button>
            <button type="button" onClick={() => insertGraphPreset('calc')} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 whitespace-nowrap">
              Calculus Plot
            </button>
            <button type="button" onClick={() => insertGraphPreset('bestfit')} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 whitespace-nowrap">
              Lab Practical (Best-Fit)
            </button>
            <div className="h-5 w-px bg-slate-300 dark:bg-slate-700 shrink-0" />
            <span className="text-slate-500">Curve Path:</span>
            {[
              ['ax+by+c=0', '2*x + 3*y - 6 = 0'],
              ['y=mx+c', 'y = 0.8*x + 1'],
              ['x²+y²=25', 'x^2 + y^2 = 25'],
              ['Parabola', 'y = 0.3*x^2 - 2'],
              ['Ellipse', '(x/4)^2 + (y/2)^2 = 1'],
              ['sin(x)', 'y = 3*sin(x)'],
            ].map(([lbl, eq]) => (
              <button
                key={lbl}
                type="button"
                onClick={() => insertCurvePathPreset(eq)}
                className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 font-mono whitespace-nowrap"
              >
                {lbl}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                const last = activePage.strokes[activePage.strokes.length - 1];
                if (last) {
                  convertStrokeToCurvePath(last);
                } else {
                  setPickLineMode((v) => !v);
                }
              }}
              className="px-2 py-1 rounded bg-slate-900 dark:bg-white dark:text-slate-900 text-white font-medium whitespace-nowrap"
            >
              Pen → Path
            </button>
          </>
        )}

        {activeMode === 'insert' && (
          <>
            <button
              type="button"
              onClick={() => printoutInputRef.current?.click()}
              className="px-3 py-1 rounded bg-blue-600 text-white font-semibold whitespace-nowrap inline-flex items-center gap-1"
            >
              <FileUp className="w-3.5 h-3.5" /> Append File Printout (PDF / TXT / CSV)
            </button>
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="px-3 py-1 rounded border border-slate-300 dark:border-slate-700 whitespace-nowrap inline-flex items-center gap-1"
            >
              <ImagePlus className="w-3.5 h-3.5" /> Insert Image
            </button>
            <button
              type="button"
              onClick={() => insertTextBoxAt()}
              className="px-3 py-1 rounded border border-slate-300 dark:border-slate-700 whitespace-nowrap inline-flex items-center gap-1"
            >
              <Type className="w-3.5 h-3.5" /> Type Text Anywhere
            </button>
            <span className="text-slate-500 whitespace-nowrap ml-2">
              Tip: Ctrl+V to paste images or drag &amp; drop PDF/PNG/TXT onto the sheet
            </span>
          </>
        )}

        {activeMode === 'paper' && (
          <>
            {(
              [
                ['ruled', 'Ruled'],
                ['interleaf', 'Interleaf'],
                ['single-line', 'Single Line'],
                ['four-line', 'Four Line'],
                ['checkline', 'Checkline'],
                ['graph', 'Graph Sheet'],
                ['isometric', 'Isometric Dots'],
                ['blank', 'Blank'],
              ] as [PaperTemplateId, string][]
            ).map(([tId, lbl]) => (
              <button
                key={tId}
                type="button"
                onClick={() => updateActivePage((p) => ({ ...p, template: tId }))}
                className={`px-2 py-1 rounded border whitespace-nowrap ${
                  activePage.template === tId
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                {lbl}
              </button>
            ))}
            <div className="h-5 w-px bg-slate-300 dark:bg-slate-700 shrink-0" />
            {(Object.keys(PAPER_TINT_COLORS) as PaperTintId[]).map((tintId) => (
              <button
                key={tintId}
                type="button"
                title={PAPER_TINT_COLORS[tintId].label}
                onClick={() =>
                  updateActivePage((p) => ({
                    ...p,
                    tint: tintId,
                    bgColor: PAPER_TINT_COLORS[tintId].bg,
                    lineColor: PAPER_TINT_COLORS[tintId].line,
                  }))
                }
                className={`w-4 h-4 rounded-full border shrink-0 ${
                  activePage.tint === tintId ? 'ring-2 ring-blue-500' : 'border-slate-400'
                }`}
                style={{ backgroundColor: PAPER_TINT_COLORS[tintId].bg }}
              />
            ))}
            <label className="inline-flex items-center gap-1 shrink-0">
              Bg
              <input
                type="color"
                value={activePage.bgColor}
                onChange={(e) => updateActivePage((p) => ({ ...p, bgColor: e.target.value }))}
                className="w-5 h-5"
              />
            </label>
            <label className="inline-flex items-center gap-1 shrink-0">
              Line
              <input
                type="color"
                value={activePage.lineColor}
                onChange={(e) => updateActivePage((p) => ({ ...p, lineColor: e.target.value }))}
                className="w-5 h-5"
              />
            </label>
            <label className="inline-flex items-center gap-1 shrink-0 font-mono">
              Spacing
              <input
                type="range"
                min={16}
                max={48}
                value={activePage.spacing}
                onChange={(e) => updateActivePage((p) => ({ ...p, spacing: Number(e.target.value) }))}
                className="w-16"
              />
            </label>
            <label className="inline-flex items-center gap-1 shrink-0">
              <input
                type="checkbox"
                checked={activePage.showMargin}
                onChange={(e) => updateActivePage((p) => ({ ...p, showMargin: e.target.checked }))}
              />
              Margin
            </label>
            <button
              type="button"
              onClick={() => {
                const pA = createBlankPage('blank', activePage.tint);
                const pB = createBlankPage('ruled', activePage.tint);
                commitState((prev) => ({ ...prev, pages: [...prev.pages, pA, pB], activePageId: pA.id }));
              }}
              className="px-2.5 py-1 rounded bg-slate-900 dark:bg-white dark:text-slate-900 text-white font-medium whitespace-nowrap"
            >
              + Interleaf Pair
            </button>
          </>
        )}
      </div>

      {/* C. MAIN 3-COLUMN STUDIO BODY */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* 1. LEFT SLIM TOOL RAIL */}
        <aside className="w-12 sm:w-13 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col items-center py-2 gap-1.5 shrink-0 no-print">
          {(
            [
              ['select', MousePointer2, 'Select & Move'],
              ['pen', PenTool, 'Ink Pen'],
              ['laser', Crosshair, 'Laser Pointer'],
              ['eraser', Eraser, 'Stroke Eraser'],
              ['text', Type, 'Type Text Anywhere'],
              ['pan', Hand, 'Pan Canvas'],
              ['connect', Link2, 'Connect Ports'],
            ] as [LeftTool, React.ComponentType<{ className?: string }>, string][]
          ).map(([id, Icon, title]) => (
            <button
              key={id}
              type="button"
              title={title}
              onClick={() => {
                setLeftTool(id);
                if (id === 'pen') setMode('ink');
                if (id === 'laser') {
                  setPenStyle('laser');
                  setMode('ink');
                }
              }}
              className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                leftTool === id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
            </button>
          ))}
          <div className="w-7 h-px bg-slate-200 dark:bg-slate-800 my-1" />
          <button
            type="button"
            title="Geometry Box"
            onClick={() => setMode('geometry')}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Compass className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Shapes & Lab Library"
            onClick={() => {
              setMode('shapes');
              setRightOpen(true);
              setRightTab('library');
            }}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Shapes className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Insert Image"
            onClick={() => imageInputRef.current?.click()}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ImagePlus className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Append File Printout"
            onClick={() => printoutInputRef.current?.click()}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <FileUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Selection Pane (Layers)"
            onClick={() => {
              setRightOpen(true);
              setRightTab('selection');
            }}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Layers className="w-4 h-4" />
          </button>

          <div className="mt-auto flex flex-col gap-1">
            <button
              type="button"
              title="Undo (Ctrl+Z)"
              disabled={historyPast.length === 0}
              onClick={undo}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Redo (Ctrl+Y)"
              disabled={historyFuture.length === 0}
              onClick={redo}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>
        </aside>

        {/* 2. CENTER A4 PAPER VIEWPORT */}
        <main
          ref={mainScrollRef}
          onPointerDown={(e) => {
            if (leftTool !== 'pan' && e.button !== 1) return;
            const scroller = mainScrollRef.current;
            if (!scroller) return;
            e.preventDefault();
            let lx = e.clientX;
            let ly = e.clientY;
            const onMv = (mv: PointerEvent) => {
              scroller.scrollLeft -= mv.clientX - lx;
              scroller.scrollTop -= mv.clientY - ly;
              lx = mv.clientX;
              ly = mv.clientY;
            };
            const onUp = () => {
              window.removeEventListener('pointermove', onMv);
              window.removeEventListener('pointerup', onUp);
            };
            window.addEventListener('pointermove', onMv);
            window.addEventListener('pointerup', onUp);
          }}
          className={`flex-1 overflow-auto p-6 sm:p-10 relative flex justify-center items-start whiteboard-print-root ${
            leftTool === 'pan' ? 'cursor-hc-grab' : ''
          }`}
        >
          <div
            className={`flex gap-8 ${
              state.traversal === 'vertical'
                ? 'flex-col items-center'
                : state.traversal === 'horizontal'
                  ? 'flex-row items-start'
                  : 'flex-col items-center'
            }`}
          >
            {(state.traversal === 'single' ? [activePage] : state.pages).map((pg) => (
              <A4SheetCanvas
                key={pg.id}
                page={pg}
                readOnly={isViewOnly}
                pageIndex={state.pages.findIndex((p) => p.id === pg.id)}
                isActive={pg.id === activePage.id}
                zoom={zoom}
                leftTool={leftTool}
                penStyle={penStyle}
                penColor={penColor}
                penWidth={penWidth}
                penOpacity={penOpacity}
                laserColor={laserColor}
                laserBehavior={laserBehavior}
                laserPts={laserPts.filter((p) => p.pageId === pg.id)}
                pickLineMode={pickLineMode}
                geometryTools={pg.id === activePage.id ? state.geometryTools : []}
                geometryLocked={state.geometryLocked}
                geometryGuides={state.geometryGuides}
                geometrySnap={state.geometrySnap}
                liveMotion={state.liveMotion}
                vhStrings={state.vhStrings}
                selectedElementId={pg.id === activePage.id ? selectedElementId : null}
                selectedConnectorId={pg.id === activePage.id ? selectedConnectorId : null}
                pendingPort={pendingPort?.pageId === pg.id ? pendingPort : null}
                connectCursor={connectCursor}
                remoteCursors={Object.values(remoteCursors).filter((c) => !c.pageId || c.pageId === pg.id)}
                onFocusPage={() => selectActivePage(pg.id)}
                onAddStroke={(st) => {
                  commitState((prev) => ({
                    ...prev,
                    pages: prev.pages.map((p) =>
                      p.id === pg.id ? { ...p, strokes: [...p.strokes, st] } : p
                    ),
                  }));
                }}
                onEraseStroke={(strokeId) => {
                  commitState((prev) => ({
                    ...prev,
                    pages: prev.pages.map((p) =>
                      p.id === pg.id
                        ? { ...p, strokes: p.strokes.filter((s) => s.id !== strokeId) }
                        : p
                    ),
                  }));
                }}
                onPickLine={convertStrokeToCurvePath}
                onLaserPoint={(x, y, clear) => {
                  if (clear) {
                    setLaserPts((prev) => prev.filter((pt) => pt.pageId !== pg.id));
                  } else {
                    setLaserPts((prev) => [...prev.slice(-60), { pageId: pg.id, x, y, ts: Date.now() }]);
                  }
                }}
                onSelectElement={(id) => {
                  setSelectedElementId(id);
                  setSelectedConnectorId(null);
                  if (id) setRightTab('inspector');
                }}
                onSelectConnector={(id) => {
                  setSelectedConnectorId(id);
                  setSelectedElementId(null);
                  if (id) setRightTab('inspector');
                }}
                onMoveElement={(elId, dx, dy, bypassPhysics) => {
                  commitState(
                    (prev) => ({
                      ...prev,
                      pages: prev.pages.map((p) => {
                        if (p.id !== pg.id) return p;
                        if (prev.liveMotion && !bypassPhysics) {
                          return {
                            ...p,
                            elements: solveLiveKinematics({
                              movedId: elId,
                              dx,
                              dy,
                              elements: p.elements,
                              connectors: p.connectors,
                              vhStrings: prev.vhStrings,
                            }),
                          };
                        }
                        return {
                          ...p,
                          elements: p.elements.map((e) =>
                            e.id === elId ? { ...e, x: e.x + dx, y: e.y + dy } : e
                          ),
                        };
                      }),
                    }),
                    false
                  );
                }}
                onResizeElement={(elId, nw, nh, nx, ny) => {
                  commitState(
                    (prev) => ({
                      ...prev,
                      pages: prev.pages.map((p) =>
                        p.id === pg.id
                          ? {
                              ...p,
                              elements: p.elements.map((e) => {
                                if (e.id !== elId) return e;
                                const isPulley = e.kind === 'shape' && e.presetId === 'mech-pulley';
                                const finalW = Math.max(28, nw);
                                const finalH = isPulley ? finalW : Math.max(28, nh);
                                return {
                                  ...e,
                                  x: nx !== undefined ? nx : e.x,
                                  y: ny !== undefined ? ny : e.y,
                                  width: finalW,
                                  height: finalH,
                                };
                              }),
                            }
                          : p
                      ),
                    }),
                    false
                  );
                }}
                onReorderElement={(elId, dir) => {
                  commitState((prev) => ({
                    ...prev,
                    pages: prev.pages.map((p) => {
                      if (p.id !== pg.id) return p;
                      const i = p.elements.findIndex((item) => item.id === elId);
                      if (i < 0) return p;
                      const next = [...p.elements];
                      if (dir === 'up' && i < next.length - 1) {
                        [next[i], next[i + 1]] = [next[i + 1], next[i]];
                      } else if (dir === 'down' && i > 0) {
                        [next[i - 1], next[i]] = [next[i], next[i - 1]];
                      }
                      return { ...p, elements: next };
                    }),
                  }));
                }}
                onDuplicateElement={(elId) => {
                  commitState((prev) => ({
                    ...prev,
                    pages: prev.pages.map((p) => {
                      if (p.id !== pg.id) return p;
                      const found = p.elements.find((item) => item.id === elId);
                      if (!found) return p;
                      const copy: BoardElement = {
                        ...JSON.parse(JSON.stringify(found)),
                        id: `el-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
                        x: found.x + 24,
                        y: found.y + 24,
                      };
                      setSelectedElementId(copy.id);
                      return { ...p, elements: [...p.elements, copy] };
                    }),
                  }));
                }}
                onRotateElement={(elId, delta) => {
                  commitState((prev) => ({
                    ...prev,
                    pages: prev.pages.map((p) =>
                      p.id === pg.id
                        ? {
                            ...p,
                            elements: p.elements.map((e) =>
                              e.id === elId ? { ...e, rotation: (e.rotation + delta + 360) % 360 } : e
                            ),
                          }
                        : p
                    ),
                  }));
                }}
                onToggleLockElement={(elId) => {
                  commitState((prev) => ({
                    ...prev,
                    pages: prev.pages.map((p) =>
                      p.id === pg.id
                        ? {
                            ...p,
                            elements: p.elements.map((e) =>
                              e.id === elId ? { ...e, locked: !e.locked } : e
                            ),
                          }
                        : p
                    ),
                  }));
                }}
                onDeleteElement={(elId) => {
                  commitState((prev) => ({
                    ...prev,
                    pages: prev.pages.map((p) =>
                      p.id === pg.id
                        ? { ...p, elements: p.elements.filter((e) => e.id !== elId) }
                        : p
                    ),
                  }));
                  if (selectedElementId === elId) setSelectedElementId(null);
                }}
                onDropPreset={(presetId, x, y) => {
                  commitState((prev) => ({ ...prev, activePageId: pg.id }), false);
                  insertPresetShape(presetId, x, y);
                }}
                onDropExternalFile={(file) => void handleAppendPrintoutFile(file)}
                onStartOrFinishPort={(elementId, portId, x, y) => {
                  if (!pendingPort) {
                    setPendingPort({ pageId: pg.id, elementId, portId, x, y });
                    setConnectCursor({ x, y });
                  } else {
                    finishPortConnection(pg.id, elementId, portId);
                  }
                }}
                onUpdateConnectCursor={(x, y) => setConnectCursor({ x, y })}
                onMoveGeometryTool={(toolId, dx, dy, rotDelta) => {
                  if (state.geometryLocked) return;
                  commitState(
                    (prev) => ({
                      ...prev,
                      geometryTools: prev.geometryTools.map((g) =>
                        g.id === toolId
                          ? {
                              ...g,
                              x: g.x + dx,
                              y: g.y + dy,
                              rotation: (g.rotation + (rotDelta || 0) + 360) % 360,
                            }
                          : g
                      ),
                    }),
                    false
                  );
                }}
                onUpdateGeometryTool={(toolId, updater) => {
                  commitState(
                    (prev) => ({
                      ...prev,
                      geometryTools: prev.geometryTools.map((g) => (g.id === toolId ? updater(g) : g)),
                    }),
                    false
                  );
                }}
                onToggleGeometryLock={() =>
                  commitState((prev) => ({ ...prev, geometryLocked: !prev.geometryLocked }), false)
                }
                onCreateTextAt={insertTextBoxAt}
                onCursorMove={(x, y) => {
                  if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                    wsRef.current.send(
                      JSON.stringify({ type: 'cursor', x, y, pageId: pg.id, name: userName })
                    );
                  }
                }}
              />
            ))}
          </div>

          {/* BOTTOM FLOATING NAVIGATION BAR */}
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30 px-3 py-1.5 rounded-full bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-lg flex items-center gap-2 text-xs no-print">
            <button
              type="button"
              onClick={() => {
                const idx = state.pages.findIndex((p) => p.id === activePage.id);
                if (idx > 0) selectActivePage(state.pages[idx - 1].id);
              }}
              className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono whitespace-nowrap">
              Page {state.pages.findIndex((p) => p.id === activePage.id) + 1} / {state.pages.length}
            </span>
            <button
              type="button"
              onClick={() => {
                const idx = state.pages.findIndex((p) => p.id === activePage.id);
                if (idx < state.pages.length - 1) {
                  selectActivePage(state.pages[idx + 1].id);
                }
              }}
              className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            {!isViewOnly && (
              <button
                type="button"
                onClick={() => {
                  const np = createBlankPage(activePage.template, activePage.tint);
                  commitState((p) => ({ ...p, pages: [...p.pages, np], activePageId: np.id }));
                }}
                className="px-2 py-0.5 rounded-full bg-blue-600 text-white font-medium whitespace-nowrap"
              >
                + Add
              </button>
            )}
            <div className="h-4 w-px bg-slate-200 dark:bg-slate-700" />
            {(
              [
                ['single', 'Single'],
                ['horizontal', 'L ↔ R'],
                ['vertical', 'Up ↓ Down'],
              ] as [TraversalMode, string][]
            ).map(([tr, lbl]) => (
              <button
                key={tr}
                type="button"
                onClick={() => {
                  if (isViewOnly) {
                    isRemoteUpdateRef.current = true;
                    setState((p) => ({ ...p, traversal: tr }));
                  } else {
                    commitState((p) => ({ ...p, traversal: tr }), false);
                  }
                }}
                className={`px-2 py-0.5 rounded-full whitespace-nowrap hidden sm:inline-block ${
                  state.traversal === tr ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : ''
                }`}
              >
                {lbl}
              </button>
            ))}
            <div className="h-4 w-px bg-slate-200 dark:bg-slate-700" />
            <button type="button" onClick={() => setZoom((z) => Math.max(0.45, z - 0.1))} className="p-1">
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => setZoom(1)} className="font-mono w-10 text-center">
              {Math.round(zoom * 100)}%
            </button>
            <button type="button" onClick={() => setZoom((z) => Math.min(1.8, z + 0.1))} className="p-1">
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <div className="h-4 w-px bg-slate-200 dark:bg-slate-700" />
            <button
              type="button"
              onClick={() => setRightOpen((o) => !o)}
              className="p-1"
              title="Toggle Studio Drawer"
            >
              {rightOpen ? <PanelRightClose className="w-3.5 h-3.5" /> : <PanelRightOpen className="w-3.5 h-3.5" />}
            </button>
          </div>
        </main>

        {/* 3. RIGHT STUDIO DRAWER (w-80, Collapsible, 4 Tabs) */}
        {rightOpen && (
          <aside className="w-76 sm:w-80 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col shrink-0 no-print">
            <div className="grid grid-cols-4 border-b border-slate-200 dark:border-slate-800 text-xs font-medium">
              {(
                [
                  ['library', 'Shapes'],
                  ['inspector', 'Inspect'],
                  ['selection', 'Layers'],
                  ['pages', 'Pages'],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRightTab(id)}
                  className={`py-2.5 border-b-2 transition-colors ${
                    rightTab === id
                      ? 'border-blue-600 text-blue-600 font-semibold'
                      : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
              {/* --- SHAPES TAB --- */}
              {rightTab === 'library' && (
                <>
                  <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-200 dark:border-slate-700 p-0.5">
                    {(
                      [
                        ['solid', 'Solid'],
                        ['hollow', 'Hollow'],
                        ['margin', 'Margin'],
                      ] as [ShapeRenderStyle, string][]
                    ).map(([st, lbl]) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setRenderStyle(st)}
                        className={`py-1 rounded text-[11px] font-medium ${
                          renderStyle === st ? 'bg-blue-600 text-white' : ''
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <input
                    value={shapeSearch}
                    onChange={(e) => setShapeSearch(e.target.value)}
                    placeholder="Search shapes, lab gear..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                  />
                  <div className="flex flex-wrap gap-1">
                    {['All', '2D', '3D', 'Physics', 'Pulley/Mech', 'Circuits', 'Chem Lab', 'Biology'].map(
                      (cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setShapeCat(cat)}
                          className={`px-2 py-0.5 rounded text-[11px] border ${
                            shapeCat === cat
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {cat}
                        </button>
                      )
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {LAB_PRESETS.filter((p) => {
                      if (shapeCat !== 'All' && p.category !== shapeCat) return false;
                      if (shapeSearch && !p.title.toLowerCase().includes(shapeSearch.toLowerCase())) return false;
                      return true;
                    }).map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('application/x-asan-preset', preset.id);
                        }}
                        onClick={() => insertPresetShape(preset.id)}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left space-y-1 bg-slate-50 dark:bg-slate-950"
                      >
                        <div className="h-12 flex items-center justify-center overflow-hidden">
                          <div className="scale-[0.42] origin-center pointer-events-none">
                            <ShapeSvgRenderer
                              el={{
                                id: 'preview',
                                kind: 'shape',
                                presetId: preset.id,
                                title: preset.title,
                                category: preset.category,
                                x: 0,
                                y: 0,
                                width: preset.defaultWidth,
                                height: preset.defaultHeight,
                                rotation: 0,
                                visible: true,
                                locked: false,
                                renderLayer: 'over-ink',
                                renderStyle,
                                strokeColor: '#1E293B',
                                fillColor: 'rgba(29,78,216,0.14)',
                                strokeWidth: 2,
                                lineStyle: 'solid',
                                showLabels: false,
                                showDimensions: false,
                                labels: preset.defaultLabels,
                                dimensions: preset.defaultDimensions,
                                params: preset.defaultParams,
                              }}
                            />
                          </div>
                        </div>
                        <div className="font-medium text-[11px] truncate">{preset.title}</div>
                        <div className="text-[10px] font-mono text-slate-400">{preset.examTag}</div>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {/* --- INSPECT TAB --- */}
              {rightTab === 'inspector' && (
                <>
                  {selectedElement?.kind === 'shape' && (() => {
                    const def = PRESET_MAP[selectedElement.presetId];
                    const readout = computePhysicsReadout(selectedElement);
                    const outlineSwatches = ['#0F172A', '#1D4ED8', '#DC2626', '#16A34A', '#7C3AED', '#D97706', '#0891B2', '#64748B'];
                    const fillSwatches = ['rgba(29,78,216,0.14)', 'rgba(220,38,38,0.14)', 'rgba(22,163,74,0.14)', 'rgba(124,58,237,0.14)', 'rgba(217,119,6,0.14)', 'rgba(56,189,248,0.2)', 'rgba(15,23,42,0.1)', 'transparent'];
                    return (
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                          <div>
                            <div className="font-semibold text-sm leading-tight">{selectedElement.title}</div>
                            <div className="text-[11px] font-mono text-slate-400 mt-0.5 tabular-nums">
                              {(selectedElement.width / 37.795).toFixed(1)} × {(selectedElement.height / 37.795).toFixed(1)} cm
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              title="Duplicate Shape"
                              onClick={() => {
                                const copy: ShapeElement = {
                                  ...JSON.parse(JSON.stringify(selectedElement)),
                                  id: `el-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
                                  x: selectedElement.x + 24,
                                  y: selectedElement.y + 24,
                                };
                                updateActivePage((p) => ({ ...p, elements: [...p.elements, copy] }));
                                setSelectedElementId(copy.id);
                              }}
                              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Delete Shape"
                              onClick={() => {
                                updateActivePage((p) => ({
                                  ...p,
                                  elements: p.elements.filter((item) => item.id !== selectedElement.id),
                                  connectors: p.connectors.filter(
                                    (c) =>
                                      c.fromElementId !== selectedElement.id &&
                                      c.toElementId !== selectedElement.id
                                  ),
                                }));
                                setSelectedElementId(null);
                              }}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {readout && (
                          <div className="p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 font-mono text-[11px] text-blue-800 dark:text-blue-200">
                            {readout}
                          </div>
                        )}

                        <div className="space-y-1.5">
                          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                            Shape Render Style
                          </div>
                          <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-200 dark:border-slate-700 p-0.5">
                            {(
                              [
                                ['solid', 'Solid'],
                                ['hollow', 'Hollow'],
                                ['margin', 'Margin'],
                              ] as [ShapeRenderStyle, string][]
                            ).map(([st, lbl]) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() =>
                                  updateSelectedElement((el) =>
                                    el.kind === 'shape' ? { ...el, renderStyle: st } : el
                                  )
                                }
                                className={`py-1 rounded text-[11px] font-medium ${
                                  selectedElement.renderStyle === st ? 'bg-blue-600 text-white' : ''
                                }`}
                              >
                                {lbl}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                          <div>
                            <div className="flex items-center justify-between text-[11px] font-medium mb-1">
                              <span>Outline Color</span>
                              <span className="font-mono text-[10px] text-slate-400">{selectedElement.strokeColor}</span>
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <input
                                type="color"
                                value={selectedElement.strokeColor.startsWith('#') ? selectedElement.strokeColor : '#0F172A'}
                                onChange={(e) =>
                                  updateSelectedElement((el) =>
                                    el.kind === 'shape' ? { ...el, strokeColor: e.target.value } : el
                                  )
                                }
                                className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                              />
                              {outlineSwatches.map((swColor) => (
                                <button
                                  key={swColor}
                                  type="button"
                                  onClick={() =>
                                    updateSelectedElement((el) =>
                                      el.kind === 'shape' ? { ...el, strokeColor: swColor } : el
                                    )
                                  }
                                  className={`w-4 h-4 rounded-full border ${
                                    selectedElement.strokeColor === swColor ? 'ring-2 ring-blue-500 scale-110' : 'border-slate-300'
                                  }`}
                                  style={{ backgroundColor: swColor }}
                                />
                              ))}
                            </div>
                          </div>

                          <div>
                            <div className="flex items-center justify-between text-[11px] font-medium mb-1">
                              <span>Fill Color</span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateSelectedElement((el) =>
                                    el.kind === 'shape' ? { ...el, fillColor: 'transparent' } : el
                                  )
                                }
                                className="text-[10px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline"
                              >
                                Clear
                              </button>
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <input
                                type="color"
                                value={selectedElement.fillColor.startsWith('#') ? selectedElement.fillColor.slice(0, 7) : '#38BDF8'}
                                onChange={(e) =>
                                  updateSelectedElement((el) =>
                                    el.kind === 'shape' ? { ...el, fillColor: `${e.target.value}28` } : el
                                  )
                                }
                                className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                              />
                              {fillSwatches.map((fColor) => (
                                <button
                                  key={fColor}
                                  type="button"
                                  onClick={() =>
                                    updateSelectedElement((el) =>
                                      el.kind === 'shape' ? { ...el, fillColor: fColor } : el
                                    )
                                  }
                                  className={`w-4 h-4 rounded-full border ${
                                    selectedElement.fillColor === fColor ? 'ring-2 ring-blue-500 scale-110' : 'border-slate-300'
                                  }`}
                                  style={{ backgroundColor: fColor === 'transparent' ? '#FFFFFF' : fColor }}
                                />
                              ))}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2 pt-1">
                            <label className="block font-mono text-[11px]">
                              <div className="flex justify-between">
                                <span>Line Weight</span>
                                <span>{selectedElement.strokeWidth}px</span>
                              </div>
                              <input
                                type="range"
                                min={1}
                                max={8}
                                step={0.5}
                                value={selectedElement.strokeWidth}
                                onChange={(e) =>
                                  updateSelectedElement((el) =>
                                    el.kind === 'shape' ? { ...el, strokeWidth: Number(e.target.value) } : el
                                  )
                                }
                                className="w-full mt-1"
                              />
                            </label>
                            <label className="block font-mono text-[11px]">
                              <div className="flex justify-between">
                                <span>Rotation</span>
                                <span>{selectedElement.rotation}°</span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={360}
                                value={selectedElement.rotation}
                                onChange={(e) =>
                                  updateSelectedElement((el) => ({ ...el, rotation: Number(e.target.value) }))
                                }
                                className="w-full mt-1"
                              />
                            </label>
                          </div>

                          <div className="grid grid-cols-3 gap-1 pt-0.5">
                            {(['solid', 'dashed', 'dotted'] as const).map((ls) => (
                              <button
                                key={ls}
                                type="button"
                                onClick={() =>
                                  updateSelectedElement((el) =>
                                    el.kind === 'shape' ? { ...el, lineStyle: ls } : el
                                  )
                                }
                                className={`py-1 rounded border text-[11px] capitalize ${
                                  selectedElement.lineStyle === ls
                                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                                    : 'border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                {ls}
                              </button>
                            ))}
                          </div>

                          <div className="flex items-center gap-1 pt-0.5">
                            {[0, 45, 90, 180].map((deg) => (
                              <button
                                key={deg}
                                type="button"
                                onClick={() =>
                                  updateSelectedElement((el) => ({ ...el, rotation: deg }))
                                }
                                className={`flex-1 py-0.5 rounded border font-mono text-[10px] ${
                                  Math.round(selectedElement.rotation) === deg
                                    ? 'bg-blue-600 text-white border-blue-600'
                                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                                }`}
                              >
                                {deg}°
                              </button>
                            ))}
                          </div>

                          <label className="block font-mono text-[11px] pt-1">
                            <div className="flex justify-between">
                              <span>Opacity</span>
                              <span>{Math.round((selectedElement.opacity ?? 1) * 100)}%</span>
                            </div>
                            <input
                              type="range"
                              min={10}
                              max={100}
                              step={5}
                              value={Math.round((selectedElement.opacity ?? 1) * 100)}
                              onChange={(e) =>
                                updateSelectedElement((el) =>
                                  el.kind === 'shape' ? { ...el, opacity: Number(e.target.value) / 100 } : el
                                )
                              }
                              className="w-full mt-1"
                            />
                          </label>

                          <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
                            <label className="block">
                              <span className="text-[10px] text-slate-500">Width (px)</span>
                              <input
                                type="number"
                                min={28}
                                max={760}
                                value={Math.round(selectedElement.width)}
                                onChange={(e) => {
                                  const w = Math.max(28, Math.min(760, Number(e.target.value) || 28));
                                  updateSelectedElement((el) =>
                                    el.kind === 'shape'
                                      ? {
                                          ...el,
                                          width: w,
                                          height: el.presetId === 'mech-pulley' ? w : el.height,
                                        }
                                      : el
                                  );
                                }}
                                className="w-full mt-0.5 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                              />
                            </label>
                            <label className="block">
                              <span className="text-[10px] text-slate-500">
                                Height {selectedElement.presetId === 'mech-pulley' ? '(1:1)' : '(px)'}
                              </span>
                              <input
                                type="number"
                                min={28}
                                max={1080}
                                value={Math.round(selectedElement.height)}
                                onChange={(e) => {
                                  const h = Math.max(28, Math.min(1080, Number(e.target.value) || 28));
                                  updateSelectedElement((el) =>
                                    el.kind === 'shape'
                                      ? {
                                          ...el,
                                          height: h,
                                          width: el.presetId === 'mech-pulley' ? h : el.width,
                                        }
                                      : el
                                  );
                                }}
                                className="w-full mt-0.5 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                              />
                            </label>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                updateSelectedElement((el) => ({
                                  ...el,
                                  renderLayer: el.renderLayer === 'over-ink' ? 'under-ink' : 'over-ink',
                                }))
                              }
                              className="py-1 px-2 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                            >
                              {selectedElement.renderLayer === 'over-ink' ? 'Layer: Over Ink' : 'Layer: Under Ink'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateSelectedElement((el) => ({ ...el, locked: !el.locked }))
                              }
                              className={`py-1 px-2 rounded border text-[11px] font-medium inline-flex items-center justify-center gap-1 ${
                                selectedElement.locked
                                  ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300'
                                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                              }`}
                            >
                              {selectedElement.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                              {selectedElement.locked ? 'Locked' : 'Unlocked'}
                            </button>
                          </div>
                        </div>

                        {def?.controls && def.controls.length > 0 && (
                          <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-[11px] uppercase text-slate-500">
                                Editable Setup Controls
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateSelectedElement((el) =>
                                    el.kind === 'shape' ? { ...el, params: { ...def.defaultParams } } : el
                                  )
                                }
                                className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-[10px] hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                              >
                                <RotateCcw className="w-2.5 h-2.5" /> Reset
                              </button>
                            </div>
                            {def.controls.map((ctrl) => {
                              const val = selectedElement.params[ctrl.key] ?? ctrl.min;
                              return ctrl.isToggle ? (
                                <label key={ctrl.key} className="flex items-center justify-between gap-2">
                                  <span>{ctrl.label}</span>
                                  <input
                                    type="checkbox"
                                    checked={val === 1}
                                    onChange={(e) =>
                                      updateSelectedElement((el) =>
                                        el.kind === 'shape'
                                          ? { ...el, params: { ...el.params, [ctrl.key]: e.target.checked ? 1 : 0 } }
                                          : el
                                      )
                                    }
                                  />
                                </label>
                              ) : (
                                <label key={ctrl.key} className="block space-y-0.5">
                                  <div className="flex justify-between font-mono text-[11px]">
                                    <span>{ctrl.label}</span>
                                    <span>
                                      {val}
                                      {ctrl.unit || ''}
                                    </span>
                                  </div>
                                  <input
                                    type="range"
                                    min={ctrl.min}
                                    max={ctrl.max}
                                    step={ctrl.step}
                                    value={val}
                                    onChange={(e) =>
                                      updateSelectedElement((el) =>
                                        el.kind === 'shape'
                                          ? { ...el, params: { ...el.params, [ctrl.key]: Number(e.target.value) } }
                                          : el
                                      )
                                    }
                                    className="w-full"
                                  />
                                </label>
                              );
                            })}
                          </div>
                        )}

                        {/* Dimensions Section */}
                        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="inline-flex items-center gap-1.5 font-semibold text-[11px] uppercase text-slate-500">
                              <input
                                type="checkbox"
                                checked={selectedElement.showDimensions}
                                onChange={(e) =>
                                  updateSelectedElement((el) =>
                                    el.kind === 'shape' ? { ...el, showDimensions: e.target.checked } : el
                                  )
                                }
                              />
                              Dimensions
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                const k = `d${Object.keys(selectedElement.dimensions).length + 1}`;
                                updateSelectedElement((el) =>
                                  el.kind === 'shape'
                                    ? { ...el, showDimensions: true, dimensions: { ...el.dimensions, [k]: '10 cm' } }
                                    : el
                                );
                              }}
                              className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-600 text-[10px] font-semibold"
                            >
                              + Add
                            </button>
                          </div>
                          {Object.entries(selectedElement.dimensions).map(([dimKey, dimVal]) => (
                            <div key={dimKey} className="flex items-center gap-1">
                              <input
                                value={dimKey}
                                onChange={(e) => {
                                  const nextKey = e.target.value;
                                  if (!nextKey || nextKey === dimKey) return;
                                  updateSelectedElement((el) => {
                                    if (el.kind !== 'shape') return el;
                                    const entries = Object.entries(el.dimensions).map(([k, v]) =>
                                      k === dimKey ? [nextKey, v] : [k, v]
                                    );
                                    return { ...el, dimensions: Object.fromEntries(entries) };
                                  });
                                }}
                                className="w-16 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 font-mono text-[11px] bg-transparent"
                              />
                              <input
                                value={dimVal}
                                onChange={(e) =>
                                  updateSelectedElement((el) =>
                                    el.kind === 'shape'
                                      ? { ...el, dimensions: { ...el.dimensions, [dimKey]: e.target.value } }
                                      : el
                                  )
                                }
                                className="flex-1 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 font-mono text-[11px] bg-transparent"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateSelectedElement((el) => {
                                    if (el.kind !== 'shape') return el;
                                    const copy = { ...el.dimensions };
                                    delete copy[dimKey];
                                    return { ...el, dimensions: copy };
                                  })
                                }
                                className="p-1 text-slate-400 hover:text-rose-600"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>

                        {/* Customizable Labels Section */}
                        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="inline-flex items-center gap-1.5 font-semibold text-[11px] uppercase text-slate-500">
                              <input
                                type="checkbox"
                                checked={selectedElement.showLabels}
                                onChange={(e) =>
                                  updateSelectedElement((el) =>
                                    el.kind === 'shape' ? { ...el, showLabels: e.target.checked } : el
                                  )
                                }
                              />
                              Customizable Labels
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                const k = `L${Object.keys(selectedElement.labels).length + 1}`;
                                updateSelectedElement((el) =>
                                  el.kind === 'shape'
                                    ? { ...el, showLabels: true, labels: { ...el.labels, [k]: k } }
                                    : el
                                );
                              }}
                              className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-600 text-[10px] font-semibold"
                            >
                              + Add Label
                            </button>
                          </div>
                          {Object.entries(selectedElement.labels).map(([lblKey, lblVal]) => {
                            const off = selectedElement.labelPositions?.[lblKey] || { x: 0, y: 0 };
                            return (
                              <div key={lblKey} className="p-2 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
                                <div className="flex items-center gap-1">
                                  <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono text-[10px] text-slate-600 dark:text-slate-300">
                                    {lblKey}
                                  </span>
                                  <input
                                    value={lblVal}
                                    onChange={(e) =>
                                      updateSelectedElement((el) =>
                                        el.kind === 'shape'
                                          ? { ...el, labels: { ...el.labels, [lblKey]: e.target.value } }
                                          : el
                                      )
                                    }
                                    className="flex-1 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 font-mono text-[11px] bg-white dark:bg-slate-900"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateSelectedElement((el) => {
                                        if (el.kind !== 'shape') return el;
                                        const nextLabels = { ...el.labels };
                                        delete nextLabels[lblKey];
                                        return { ...el, labels: nextLabels };
                                      })
                                    }
                                    className="p-0.5 text-slate-400 hover:text-rose-600"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                                <div className="grid grid-cols-2 gap-2 font-mono text-[10px] text-slate-500">
                                  <label className="flex items-center gap-1">
                                    <span>X</span>
                                    <input
                                      type="range"
                                      min={-120}
                                      max={120}
                                      value={off.x}
                                      onChange={(e) => {
                                        const nx = Number(e.target.value);
                                        updateSelectedElement((el) =>
                                          el.kind === 'shape'
                                            ? {
                                                ...el,
                                                labelPositions: {
                                                  ...(el.labelPositions || {}),
                                                  [lblKey]: { ...off, x: nx },
                                                },
                                              }
                                            : el
                                        );
                                      }}
                                      className="w-full"
                                    />
                                  </label>
                                  <label className="flex items-center gap-1">
                                    <span>Y</span>
                                    <input
                                      type="range"
                                      min={-120}
                                      max={120}
                                      value={off.y}
                                      onChange={(e) => {
                                        const ny = Number(e.target.value);
                                        updateSelectedElement((el) =>
                                          el.kind === 'shape'
                                            ? {
                                                ...el,
                                                labelPositions: {
                                                  ...(el.labelPositions || {}),
                                                  [lblKey]: { ...off, y: ny },
                                                },
                                              }
                                            : el
                                        );
                                      }}
                                      className="w-full"
                                    />
                                  </label>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Connect Parts Quick Modes */}
                        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                          <div className="font-semibold text-[11px] uppercase text-slate-500">
                            Connect Parts (Visual Link Mode)
                          </div>
                          <div className="grid grid-cols-4 gap-1">
                            {(
                              [
                                ['wire-ortho', 'Wire 90°'],
                                ['wire', 'Wire'],
                                ['string', 'String'],
                                ['spring', 'Spring'],
                              ] as [ConnectorKind, string][]
                            ).map(([k, lbl]) => (
                              <button
                                key={k}
                                type="button"
                                onClick={() => {
                                  setConnectorKind(k);
                                  setLeftTool('connect');
                                }}
                                className={`py-1 px-1 rounded border text-[10px] font-medium ${
                                  connectorKind === k && leftTool === 'connect'
                                    ? 'bg-blue-600 text-white border-blue-600'
                                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                                }`}
                              >
                                {lbl}
                              </button>
                            ))}
                          </div>
                          {(() => {
                            const attached = activePage.connectors.filter(
                              (c) =>
                                c.fromElementId === selectedElement.id ||
                                c.toElementId === selectedElement.id
                            );
                            if (attached.length === 0) {
                              return def?.ports ? (
                                <div className="text-[10px] text-slate-400">
                                  Click a port mode above, then click ports on two shapes to link them.
                                </div>
                              ) : null;
                            }
                            return (
                              <div className="space-y-1 pt-1 border-t border-slate-200 dark:border-slate-800">
                                <div className="text-[10px] font-semibold text-slate-500">
                                  Attached Links ({attached.length})
                                </div>
                                {attached.map((c) => {
                                  const otherId =
                                    c.fromElementId === selectedElement.id
                                      ? c.toElementId
                                      : c.fromElementId;
                                  const otherEl = activePage.elements.find((e) => e.id === otherId);
                                  const otherTitle =
                                    otherEl?.kind === 'shape' ? otherEl.title : otherEl?.kind || 'Part';
                                  return (
                                    <div key={c.id} className="flex items-center justify-between gap-1 text-[10px]">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedConnectorId(c.id);
                                          setSelectedElementId(null);
                                        }}
                                        className="flex-1 text-left truncate px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:text-blue-600 font-mono"
                                      >
                                        {c.kind} → {otherTitle}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateActivePage((p) => ({
                                            ...p,
                                            connectors: p.connectors.filter((x) => x.id !== c.id),
                                          }))
                                        }
                                        className="p-0.5 text-slate-400 hover:text-rose-600"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Common usePath Pairing Card for Shape / Text */}
                  {selectedElement && (selectedElement.kind === 'shape' || selectedElement.kind === 'text') && (
                    <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                      <div className="font-semibold text-[11px] uppercase text-slate-500">
                        Path Pairing (usePath)
                      </div>
                      <select
                        value={selectedElement.usePath?.pathId || ''}
                        onChange={(e) => {
                          const pid = e.target.value;
                          if (!pid) {
                            updateSelectedElement((el) => ({ ...el, usePath: null }));
                            return;
                          }
                          const pathEl = curvePaths.find((cp) => cp.id === pid);
                          const evalPt = pathEl && evaluatePathPointAndTangent(pathEl.points, 0);
                          updateSelectedElement((el) => ({
                            ...el,
                            usePath: { pathId: pid, t: 0, alignRotation: false },
                            x: evalPt ? pathEl.x + evalPt.x - el.width / 2 : el.x,
                            y: evalPt ? pathEl.y + evalPt.y - el.height / 2 : el.y,
                          }));
                        }}
                        className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        <option value="">None (Free Position)</option>
                        {curvePaths.map((cp) => (
                          <option key={cp.id} value={cp.id}>
                            {cp.name || cp.equation}
                          </option>
                        ))}
                      </select>
                      {selectedElement.usePath && (
                        <>
                          <label className="block font-mono text-[11px]">
                            <div className="flex justify-between">
                              <span>Init (0%) → Final (100%)</span>
                              <span>{Math.round(selectedElement.usePath.t * 100)}%</span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={Math.round(selectedElement.usePath.t * 100)}
                              onChange={(e) => {
                                const t = Number(e.target.value) / 100;
                                const pid = selectedElement.usePath!.pathId;
                                const pathEl = curvePaths.find((cp) => cp.id === pid);
                                const pt = pathEl && evaluatePathPointAndTangent(pathEl.points, t);
                                updateSelectedElement((el) => ({
                                  ...el,
                                  usePath: el.usePath ? { ...el.usePath, t } : null,
                                  x: pt && pathEl ? pathEl.x + pt.x - el.width / 2 : el.x,
                                  y: pt && pathEl ? pathEl.y + pt.y - el.height / 2 : el.y,
                                  rotation:
                                    pt && el.usePath?.alignRotation ? Math.round(pt.angleDeg) : el.rotation,
                                }));
                              }}
                              className="w-full"
                            />
                          </label>
                          <label className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={selectedElement.usePath.alignRotation}
                              onChange={(e) =>
                                updateSelectedElement((el) => ({
                                  ...el,
                                  usePath: el.usePath ? { ...el.usePath, alignRotation: e.target.checked } : null,
                                }))
                              }
                            />
                            Align rotation to curve tangent
                          </label>
                        </>
                      )}
                    </div>
                  )}

                  {selectedElement?.kind === 'table' && (
                    <div className="space-y-2.5">
                      <div className="font-semibold">{selectedElement.title}</div>
                      <div className="flex flex-wrap gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedElement((el) =>
                              el.kind === 'table'
                                ? { ...el, rows: [...el.rows, new Array(el.headers.length).fill('0')] }
                                : el
                            )
                          }
                          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px]"
                        >
                          + Row
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedElement((el) =>
                              el.kind === 'table' && el.rows.length > 1
                                ? { ...el, rows: el.rows.slice(0, -1) }
                                : el
                            )
                          }
                          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px]"
                        >
                          - Row
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedElement((el) =>
                              el.kind === 'table'
                                ? {
                                    ...el,
                                    headers: [...el.headers, `Col ${el.headers.length + 1}`],
                                    rows: el.rows.map((r) => [...r, '0']),
                                  }
                                : el
                            )
                          }
                          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px]"
                        >
                          + Col
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedElement((el) =>
                              el.kind === 'table' && el.headers.length > 1
                                ? {
                                    ...el,
                                    headers: el.headers.slice(0, -1),
                                    rows: el.rows.map((r) => r.slice(0, -1)),
                                  }
                                : el
                            )
                          }
                          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px]"
                        >
                          - Col
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const pts = selectedElement.rows
                              .map((r) => ({ x: Number(r[1] ?? r[0]), y: Number(r[2] ?? r[1]) }))
                              .filter((pt) => Number.isFinite(pt.x) && Number.isFinite(pt.y));
                            insertGraphPreset('bestfit', pts);
                          }}
                          className="px-2 py-1 rounded bg-blue-600 text-white font-medium text-[11px]"
                        >
                          Plot Table as Graph
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={selectedElement.hasHeaderRow}
                            onChange={(e) =>
                              updateSelectedElement((el) =>
                                el.kind === 'table' ? { ...el, hasHeaderRow: e.target.checked } : el
                              )
                            }
                          />
                          Header Row
                        </label>
                        <div className="flex items-center gap-1">
                          {(['none', 'mean', 'sum'] as const).map((sm) => (
                            <button
                              key={sm}
                              type="button"
                              onClick={() =>
                                updateSelectedElement((el) =>
                                  el.kind === 'table' ? { ...el, summaryMode: sm } : el
                                )
                              }
                              className={`px-1.5 py-0.5 rounded border text-[10px] capitalize ${
                                selectedElement.summaryMode === sm
                                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-slate-900'
                                  : 'border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {sm}
                            </button>
                          ))}
                        </div>
                      </div>

                      {selectedElement.hasHeaderRow && (
                        <div className="flex gap-1">
                          {selectedElement.headers.map((hdr, hIdx) => (
                            <input
                              key={hIdx}
                              value={hdr}
                              onChange={(e) => {
                                const nextHeaders = selectedElement.headers.map((h, i) =>
                                  i === hIdx ? e.target.value : h
                                );
                                updateSelectedElement((el) =>
                                  el.kind === 'table' ? { ...el, headers: nextHeaders } : el
                                );
                              }}
                              className="w-full px-1.5 py-1 rounded border border-blue-200 dark:border-blue-800 bg-blue-50/40 dark:bg-blue-950/20 font-semibold text-[11px]"
                            />
                          ))}
                        </div>
                      )}

                      <div className="space-y-1 max-h-60 overflow-y-auto">
                        {selectedElement.rows.map((row, rIdx) => (
                          <div key={rIdx} className="flex gap-1">
                            {row.map((cell, cIdx) => (
                              <input
                                key={cIdx}
                                value={cell}
                                onChange={(e) => {
                                  const nextRows = selectedElement.rows.map((r, i) =>
                                    i === rIdx ? r.map((v, j) => (j === cIdx ? e.target.value : v)) : r
                                  );
                                  updateSelectedElement((el) =>
                                    el.kind === 'table' ? { ...el, rows: nextRows } : el
                                  );
                                }}
                                className="w-full px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono text-[11px]"
                              />
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedElement?.kind === 'graph' && (() => {
                    const fit = selectedElement.showBestFit
                      ? solveLinearBestFit(selectedElement.points)
                      : null;
                    return (
                      <div className="space-y-2.5">
                        <div className="font-semibold">{selectedElement.title}</div>
                        <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 text-[11px]">
                          {(
                            [
                              ['4-quadrant', '4-Quadrant'],
                              ['q1', 'Q1 Practical'],
                            ] as const
                          ).map(([gm, lbl]) => (
                            <button
                              key={gm}
                              type="button"
                              onClick={() =>
                                updateSelectedElement((el) =>
                                  el.kind === 'graph'
                                    ? {
                                        ...el,
                                        mode: gm,
                                        xMin: gm === 'q1' ? 0 : -6,
                                        yMin: gm === 'q1' ? 0 : -6,
                                      }
                                    : el
                                )
                              }
                              className={`py-1 rounded font-medium ${
                                selectedElement.mode === gm ? 'bg-blue-600 text-white' : ''
                              }`}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                          <label className="block">
                            X Label
                            <input
                              value={selectedElement.xLabel}
                              onChange={(e) =>
                                updateSelectedElement((el) =>
                                  el.kind === 'graph' ? { ...el, xLabel: e.target.value } : el
                                )
                              }
                              className="w-full mt-0.5 px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                            />
                          </label>
                          <label className="block">
                            Y Label
                            <input
                              value={selectedElement.yLabel}
                              onChange={(e) =>
                                updateSelectedElement((el) =>
                                  el.kind === 'graph' ? { ...el, yLabel: e.target.value } : el
                                )
                              }
                              className="w-full mt-0.5 px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-4 gap-1 font-mono text-[10px]">
                          {(
                            [
                              ['xMin', 'Xmin'],
                              ['xMax', 'Xmax'],
                              ['yMin', 'Ymin'],
                              ['yMax', 'Ymax'],
                            ] as const
                          ).map(([key, lbl]) => (
                            <label key={key} className="block">
                              {lbl}
                              <input
                                type="number"
                                value={selectedElement[key]}
                                onChange={(e) =>
                                  updateSelectedElement((el) =>
                                    el.kind === 'graph'
                                      ? { ...el, [key]: Number(e.target.value) }
                                      : el
                                  )
                                }
                                className="w-full mt-0.5 px-1 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                              />
                            </label>
                          ))}
                        </div>

                        {fit && (
                          <div className="p-2 rounded bg-emerald-50 dark:bg-emerald-950/30 font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                            Best-Fit: y = {fit.m.toFixed(3)}x + {fit.c.toFixed(3)} · R² = {fit.r2.toFixed(4)}
                          </div>
                        )}
                        <label className="flex items-center gap-2 text-[11px]">
                          <input
                            type="checkbox"
                            checked={selectedElement.showBestFit}
                            onChange={(e) =>
                              updateSelectedElement((el) =>
                                el.kind === 'graph' ? { ...el, showBestFit: e.target.checked } : el
                              )
                            }
                          />
                          Linear Best-Fit Line
                        </label>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                            <span>Functions</span>
                            <button
                              type="button"
                              onClick={() =>
                                updateSelectedElement((el) =>
                                  el.kind === 'graph'
                                    ? {
                                        ...el,
                                        equations: [
                                          ...el.equations,
                                          { id: `fn-${Date.now()}`, equation: 'x', color: '#DC2626' },
                                        ],
                                      }
                                    : el
                                )
                              }
                              className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-600 text-[10px]"
                            >
                              + Function
                            </button>
                          </div>
                          {selectedElement.equations.map((fn, idx) => (
                            <div key={fn.id} className="flex items-center gap-1">
                              <input
                                type="color"
                                value={fn.color}
                                onChange={(e) =>
                                  updateSelectedElement((el) =>
                                    el.kind === 'graph'
                                      ? {
                                          ...el,
                                          equations: el.equations.map((eq, i) =>
                                            i === idx ? { ...eq, color: e.target.value } : eq
                                          ),
                                        }
                                      : el
                                  )
                                }
                                className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer shrink-0"
                              />
                              <input
                                value={fn.equation}
                                onChange={(e) =>
                                  updateSelectedElement((el) =>
                                    el.kind === 'graph'
                                      ? {
                                          ...el,
                                          equations: el.equations.map((eq, i) =>
                                            i === idx ? { ...eq, equation: e.target.value } : eq
                                          ),
                                        }
                                      : el
                                  )
                                }
                                className="flex-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 font-mono text-[11px]"
                              />
                              <button
                                type="button"
                                onClick={() => insertCurvePathPreset(`y = ${fn.equation}`)}
                                className="px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-[10px]"
                                title="Convert to Curve Path"
                              >
                                →Path
                              </button>
                            </div>
                          ))}
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                            <span>Data Points ({selectedElement.points.length})</span>
                            <button
                              type="button"
                              onClick={() =>
                                updateSelectedElement((el) =>
                                  el.kind === 'graph'
                                    ? {
                                        ...el,
                                        points: [...el.points, { x: el.points.length + 1, y: el.points.length + 1 }],
                                      }
                                    : el
                                )
                              }
                              className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-600 text-[10px]"
                            >
                              + Point
                            </button>
                          </div>
                          <div className="max-h-36 overflow-y-auto space-y-1">
                            {selectedElement.points.map((pt, pIdx) => (
                              <div key={pIdx} className="flex items-center gap-1 font-mono text-[11px]">
                                <input
                                  type="number"
                                  step="0.1"
                                  value={pt.x}
                                  onChange={(e) =>
                                    updateSelectedElement((el) =>
                                      el.kind === 'graph'
                                        ? {
                                            ...el,
                                            points: el.points.map((p, i) =>
                                              i === pIdx ? { ...p, x: Number(e.target.value) } : p
                                            ),
                                          }
                                        : el
                                    )
                                  }
                                  className="w-full px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                                />
                                <input
                                  type="number"
                                  step="0.1"
                                  value={pt.y}
                                  onChange={(e) =>
                                    updateSelectedElement((el) =>
                                      el.kind === 'graph'
                                        ? {
                                            ...el,
                                            points: el.points.map((p, i) =>
                                              i === pIdx ? { ...p, y: Number(e.target.value) } : p
                                            ),
                                          }
                                        : el
                                    )
                                  }
                                  className="w-full px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateSelectedElement((el) =>
                                      el.kind === 'graph'
                                        ? { ...el, points: el.points.filter((_, i) => i !== pIdx) }
                                        : el
                                    )
                                  }
                                  className="p-0.5 text-slate-400 hover:text-rose-600"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {selectedElement?.kind === 'curve-path' && (
                    <div className="space-y-2.5">
                      <div className="font-semibold">Curve Path</div>
                      <label className="block text-[11px]">
                        Path Name
                        <input
                          value={selectedElement.name}
                          onChange={(e) =>
                            updateSelectedElement((el) =>
                              el.kind === 'curve-path' ? { ...el, name: e.target.value } : el
                            )
                          }
                          className="w-full mt-0.5 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                        />
                      </label>
                      <label className="block text-[11px]">
                        Equation
                        <input
                          value={selectedElement.equation}
                          onChange={(e) => {
                            const eq = e.target.value;
                            const pts = sampleCurveToBoxPoints({
                              equation: eq,
                              xMin: selectedElement.xMin,
                              xMax: selectedElement.xMax,
                              yMin: selectedElement.yMin,
                              yMax: selectedElement.yMax,
                              boxWidth: selectedElement.width,
                              boxHeight: selectedElement.height,
                            });
                            updateSelectedElement((el) =>
                              el.kind === 'curve-path' ? { ...el, equation: eq, name: eq, points: pts } : el
                            );
                          }}
                          className="w-full mt-0.5 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 font-mono"
                        />
                      </label>
                      <div className="flex flex-wrap gap-1">
                        {['2*x + 3*y - 6 = 0', 'y = 0.8*x + 1', 'x^2 + y^2 = 25', 'y = 0.4*x^2 - 2'].map(
                          (presetEq) => (
                            <button
                              key={presetEq}
                              type="button"
                              onClick={() => {
                                const pts = sampleCurveToBoxPoints({
                                  equation: presetEq,
                                  xMin: selectedElement.xMin,
                                  xMax: selectedElement.xMax,
                                  yMin: selectedElement.yMin,
                                  yMax: selectedElement.yMax,
                                  boxWidth: selectedElement.width,
                                  boxHeight: selectedElement.height,
                                });
                                updateSelectedElement((el) =>
                                  el.kind === 'curve-path'
                                    ? { ...el, equation: presetEq, name: presetEq, points: pts }
                                    : el
                                );
                              }}
                              className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 font-mono text-[10px] hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              {presetEq}
                            </button>
                          )
                        )}
                      </div>
                      <div className="grid grid-cols-4 gap-1 font-mono text-[10px]">
                        {(
                          [
                            ['xMin', 'Xmin'],
                            ['xMax', 'Xmax'],
                            ['yMin', 'Ymin'],
                            ['yMax', 'Ymax'],
                          ] as const
                        ).map(([k, lbl]) => (
                          <label key={k} className="block">
                            {lbl}
                            <input
                              type="number"
                              value={selectedElement[k]}
                              onChange={(e) => {
                                const v = Number(e.target.value);
                                const nextBounds = {
                                  xMin: k === 'xMin' ? v : selectedElement.xMin,
                                  xMax: k === 'xMax' ? v : selectedElement.xMax,
                                  yMin: k === 'yMin' ? v : selectedElement.yMin,
                                  yMax: k === 'yMax' ? v : selectedElement.yMax,
                                };
                                const pts = sampleCurveToBoxPoints({
                                  equation: selectedElement.equation,
                                  ...nextBounds,
                                  boxWidth: selectedElement.width,
                                  boxHeight: selectedElement.height,
                                });
                                updateSelectedElement((el) =>
                                  el.kind === 'curve-path' ? { ...el, ...nextBounds, points: pts } : el
                                );
                              }}
                              className="w-full mt-0.5 px-1 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                            />
                          </label>
                        ))}
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <label className="flex items-center gap-1.5">
                          <span>Color</span>
                          <input
                            type="color"
                            value={selectedElement.color}
                            onChange={(e) =>
                              updateSelectedElement((el) =>
                                el.kind === 'curve-path' ? { ...el, color: e.target.value } : el
                              )
                            }
                            className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                          />
                        </label>
                        <label className="flex items-center gap-1.5 font-mono">
                          <span>Width</span>
                          <input
                            type="range"
                            min={1}
                            max={6}
                            step={0.5}
                            value={selectedElement.strokeWidth}
                            onChange={(e) =>
                              updateSelectedElement((el) =>
                                el.kind === 'curve-path'
                                  ? { ...el, strokeWidth: Number(e.target.value) }
                                  : el
                              )
                            }
                            className="w-20"
                          />
                        </label>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {(['solid', 'dashed', 'dotted'] as const).map((ls) => (
                          <button
                            key={ls}
                            type="button"
                            onClick={() =>
                              updateSelectedElement((el) =>
                                el.kind === 'curve-path' ? { ...el, lineStyle: ls } : el
                              )
                            }
                            className={`py-1 rounded border text-[10px] capitalize ${
                              selectedElement.lineStyle === ls
                                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-slate-900'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {ls}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={selectedElement.showEquationLabel}
                            onChange={(e) =>
                              updateSelectedElement((el) =>
                                el.kind === 'curve-path'
                                  ? { ...el, showEquationLabel: e.target.checked }
                                  : el
                              )
                            }
                          />
                          Equation Label
                        </label>
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={selectedElement.showEndpoints}
                            onChange={(e) =>
                              updateSelectedElement((el) =>
                                el.kind === 'curve-path' ? { ...el, showEndpoints: e.target.checked } : el
                              )
                            }
                          />
                          Init/Final Dots
                        </label>
                      </div>
                      {(() => {
                        const paired = activePage.elements.filter(
                          (o) => o.usePath?.pathId === selectedElement.id
                        );
                        if (paired.length === 0) return null;
                        return (
                          <div className="p-2 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                            <div className="text-[10px] font-semibold uppercase text-slate-500">
                              Paired Objects ({paired.length})
                            </div>
                            {paired.map((po) => (
                              <button
                                key={po.id}
                                type="button"
                                onClick={() => setSelectedElementId(po.id)}
                                className="w-full text-left text-[11px] font-mono text-blue-600 hover:underline truncate"
                              >
                                {po.kind === 'shape' ? po.title : po.kind} · {Math.round((po.usePath?.t || 0) * 100)}%
                              </button>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {selectedElement?.kind === 'text' && (
                    <div className="space-y-2.5">
                      <div className="font-semibold">Text Box Formatting</div>
                      <textarea
                        rows={4}
                        value={selectedElement.text}
                        onChange={(e) =>
                          updateSelectedElement((el) =>
                            el.kind === 'text' ? { ...el, text: e.target.value } : el
                          )
                        }
                        className="w-full p-2 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
                      />
                      <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                        <select
                          value={selectedElement.fontFamily}
                          onChange={(e) =>
                            updateSelectedElement((el) =>
                              el.kind === 'text' ? { ...el, fontFamily: e.target.value } : el
                            )
                          }
                          className="px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          <option value="DM Sans, sans-serif">DM Sans</option>
                          <option value="Plus Jakarta Sans, sans-serif">Jakarta Sans</option>
                          <option value="IBM Plex Mono, monospace">Plex Mono</option>
                          <option value="Georgia, serif">Academic Serif</option>
                        </select>
                        <label className="flex items-center gap-1.5 font-mono">
                          <span>{selectedElement.fontSize}px</span>
                          <input
                            type="range"
                            min={10}
                            max={42}
                            value={selectedElement.fontSize}
                            onChange={(e) =>
                              updateSelectedElement((el) =>
                                el.kind === 'text' ? { ...el, fontSize: Number(e.target.value) } : el
                              )
                            }
                            className="w-full"
                          />
                        </label>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {(['left', 'center', 'right'] as const).map((al) => (
                          <button
                            key={al}
                            type="button"
                            onClick={() =>
                              updateSelectedElement((el) =>
                                el.kind === 'text' ? { ...el, align: al } : el
                              )
                            }
                            className={`py-1 rounded border text-[11px] capitalize ${
                              selectedElement.align === al
                                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-slate-900'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {al}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <label className="flex items-center gap-1.5">
                          <span>Ink</span>
                          <input
                            type="color"
                            value={selectedElement.color}
                            onChange={(e) =>
                              updateSelectedElement((el) =>
                                el.kind === 'text' ? { ...el, color: e.target.value } : el
                              )
                            }
                            className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                          />
                        </label>
                        <label className="flex items-center gap-1.5">
                          <span>Highlight</span>
                          <input
                            type="color"
                            value={
                              selectedElement.highlightColor.startsWith('#')
                                ? selectedElement.highlightColor
                                : '#FEF08A'
                            }
                            onChange={(e) =>
                              updateSelectedElement((el) =>
                                el.kind === 'text' ? { ...el, highlightColor: e.target.value } : el
                              )
                            }
                            className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedElement((el) =>
                              el.kind === 'text' ? { ...el, highlightColor: 'transparent' } : el
                            )
                          }
                          className="text-[10px] underline text-slate-500"
                        >
                          Clear
                        </button>
                      </div>
                      <label className="flex items-center gap-1.5 text-[11px]">
                        <input
                          type="checkbox"
                          checked={selectedElement.showBorder}
                          onChange={(e) =>
                            updateSelectedElement((el) =>
                              el.kind === 'text' ? { ...el, showBorder: e.target.checked } : el
                            )
                          }
                        />
                        Show Box Border
                      </label>
                      <div className="text-[11px] text-slate-500">
                        Use <code className="font-mono">{'_{sub}'}</code> and{' '}
                        <code className="font-mono">{'^{sup}'}</code> for chem/math scripts
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {MATH_SYMBOLS.map((sym) => (
                          <button
                            key={sym}
                            type="button"
                            onClick={() =>
                              updateSelectedElement((el) =>
                                el.kind === 'text' ? { ...el, text: `${el.text}${sym}` } : el
                              )
                            }
                            className="w-6 h-6 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-mono"
                          >
                            {sym}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedElement?.kind === 'image' && (
                    <div className="space-y-2.5">
                      <div className="font-semibold">Image / Printout</div>
                      <label className="block text-[11px]">
                        Caption
                        <input
                          value={selectedElement.caption}
                          onChange={(e) =>
                            updateSelectedElement((el) =>
                              el.kind === 'image' ? { ...el, caption: e.target.value } : el
                            )
                          }
                          className="w-full mt-0.5 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                        />
                      </label>
                      <label className="block font-mono text-[11px]">
                        <div className="flex justify-between">
                          <span>Opacity</span>
                          <span>{Math.round(selectedElement.opacity * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={10}
                          max={100}
                          step={5}
                          value={Math.round(selectedElement.opacity * 100)}
                          onChange={(e) =>
                            updateSelectedElement((el) =>
                              el.kind === 'image' ? { ...el, opacity: Number(e.target.value) / 100 } : el
                            )
                          }
                          className="w-full mt-1"
                        />
                      </label>
                      <div className="flex items-center justify-between text-[11px]">
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={selectedElement.showBorder}
                            onChange={(e) =>
                              updateSelectedElement((el) =>
                                el.kind === 'image' ? { ...el, showBorder: e.target.checked } : el
                              )
                            }
                          />
                          Show Border
                        </label>
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={selectedElement.locked}
                            onChange={(e) =>
                              updateSelectedElement((el) => ({ ...el, locked: e.target.checked }))
                            }
                          />
                          Lock Position
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateSelectedElement((el) => ({
                            ...el,
                            x: 24,
                            y: 24,
                            width: A4_WIDTH - 48,
                            height: Math.min(A4_HEIGHT - 48, el.height * ((A4_WIDTH - 48) / el.width)),
                          }))
                        }
                        className="w-full py-1.5 rounded bg-blue-600 text-white font-medium"
                      >
                        Fit to A4
                      </button>
                    </div>
                  )}

                  {selectedConnector && (() => {
                    const fromEl = activePage.elements.find((e) => e.id === selectedConnector.fromElementId);
                    const toEl = activePage.elements.find((e) => e.id === selectedConnector.toElementId);
                    const pa = fromEl && getElementPortsWorld(fromEl).find((p) => p.id === selectedConnector.fromPortId);
                    const pb = toEl && getElementPortsWorld(toEl).find((p) => p.id === selectedConnector.toPortId);
                    const curLen = pa && pb ? Math.round(Math.hypot(pb.x - pa.x, pb.y - pa.y)) : selectedConnector.restLength;
                    const deltaL = curLen - selectedConnector.restLength;
                    const force = Math.round(selectedConnector.stiffness * Math.abs(deltaL) * 0.1);
                    const updateConn = (fn: (c: BoardConnector) => BoardConnector) => {
                      updateActivePage((p) => ({
                        ...p,
                        connectors: p.connectors.map((c) => (c.id === selectedConnector.id ? fn(c) : c)),
                      }));
                    };
                    return (
                      <div className="space-y-2.5">
                        <div className="font-semibold">Connector Inspector</div>
                        <div className="grid grid-cols-4 gap-1">
                          {(
                            [
                              ['wire-ortho', 'Wire 90°'],
                              ['wire', 'Wire'],
                              ['string', 'String'],
                              ['spring', 'Spring'],
                            ] as [ConnectorKind, string][]
                          ).map(([k, lbl]) => (
                            <button
                              key={k}
                              type="button"
                              onClick={() => updateConn((c) => ({ ...c, kind: k }))}
                              className={`py-1 px-1 rounded border text-[10px] font-medium ${
                                selectedConnector.kind === k
                                  ? 'bg-blue-600 text-white border-blue-600'
                                  : 'border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 font-mono text-[11px] space-y-1.5">
                          <div>
                            L = {curLen}px · L₀ = {selectedConnector.restLength}px · ΔL = {deltaL}px
                          </div>
                          <div className="text-blue-600">
                            {deltaL < 0 && selectedConnector.allowSlack
                              ? 'Slack / Sagging'
                              : `Taut · Force F = k·|ΔL| = ${force} N`}
                          </div>
                          <div className="flex items-center gap-1.5 pt-1">
                            <span>Rest L₀:</span>
                            <input
                              type="number"
                              min={15}
                              max={900}
                              value={selectedConnector.restLength}
                              onChange={(e) =>
                                updateConn((c) => ({
                                  ...c,
                                  restLength: Math.max(15, Number(e.target.value) || 20),
                                }))
                              }
                              className="w-18 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                            />
                            <button
                              type="button"
                              onClick={() => updateConn((c) => ({ ...c, restLength: Math.max(15, curLen) }))}
                              className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-600 text-[10px] font-sans font-semibold"
                            >
                              Set = L
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1 text-[11px]">
                          <label className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={selectedConnector.extensible}
                              onChange={(e) => updateConn((c) => ({ ...c, extensible: e.target.checked }))}
                            />
                            Extensible (Can Stretch)
                          </label>
                          <label className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={selectedConnector.compressible}
                              onChange={(e) => updateConn((c) => ({ ...c, compressible: e.target.checked }))}
                            />
                            Compressible
                          </label>
                          <label className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={selectedConnector.allowSlack}
                              onChange={(e) => updateConn((c) => ({ ...c, allowSlack: e.target.checked }))}
                            />
                            Allow Slack / Sag
                          </label>
                          <label className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={selectedConnector.orthoStrings}
                              onChange={(e) => updateConn((c) => ({ ...c, orthoStrings: e.target.checked }))}
                            />
                            Keep Vertical / Horizontal (V/H)
                          </label>
                          <label className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={selectedConnector.showArrow}
                              onChange={(e) => updateConn((c) => ({ ...c, showArrow: e.target.checked }))}
                            />
                            Show Tension / Current Arrow
                          </label>
                        </div>

                        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2 font-mono text-[11px]">
                          <label className="block">
                            <div className="flex justify-between">
                              <span>Stiffness (k)</span>
                              <span>{selectedConnector.stiffness} N/m</span>
                            </div>
                            <input
                              type="range"
                              min={20}
                              max={400}
                              step={10}
                              value={selectedConnector.stiffness}
                              onChange={(e) => updateConn((c) => ({ ...c, stiffness: Number(e.target.value) }))}
                              className="w-full"
                            />
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <label className="block">
                              <span>Min Comp {Math.round(selectedConnector.minCompressionRatio * 100)}%</span>
                              <input
                                type="range"
                                min={20}
                                max={95}
                                step={5}
                                value={Math.round(selectedConnector.minCompressionRatio * 100)}
                                onChange={(e) =>
                                  updateConn((c) => ({ ...c, minCompressionRatio: Number(e.target.value) / 100 }))
                                }
                                className="w-full"
                              />
                            </label>
                            <label className="block">
                              <span>Max Str {Math.round(selectedConnector.maxStretchRatio * 100)}%</span>
                              <input
                                type="range"
                                min={110}
                                max={350}
                                step={10}
                                value={Math.round(selectedConnector.maxStretchRatio * 100)}
                                onChange={(e) =>
                                  updateConn((c) => ({ ...c, maxStretchRatio: Number(e.target.value) / 100 }))
                                }
                                className="w-full"
                              />
                            </label>
                          </div>
                          {selectedConnector.kind === 'spring' && (
                            <label className="block">
                              <div className="flex justify-between">
                                <span>Spring Coils</span>
                                <span>{selectedConnector.coils}</span>
                              </div>
                              <input
                                type="range"
                                min={4}
                                max={16}
                                value={selectedConnector.coils}
                                onChange={(e) => updateConn((c) => ({ ...c, coils: Number(e.target.value) }))}
                                className="w-full"
                              />
                            </label>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <label className="block">
                            Label
                            <input
                              value={selectedConnector.label}
                              onChange={(e) => updateConn((c) => ({ ...c, label: e.target.value }))}
                              placeholder="T, I, k..."
                              className="w-full mt-0.5 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 font-mono bg-transparent"
                            />
                          </label>
                          <div className="flex items-end gap-2">
                            <label className="block">
                              Color
                              <input
                                type="color"
                                value={selectedConnector.color}
                                onChange={(e) => updateConn((c) => ({ ...c, color: e.target.value }))}
                                className="block mt-0.5 w-8 h-7 rounded border-0 bg-transparent cursor-pointer"
                              />
                            </label>
                            <label className="flex-1 block font-mono">
                              Wt {selectedConnector.strokeWidth}px
                              <input
                                type="range"
                                min={1}
                                max={6}
                                step={0.5}
                                value={selectedConnector.strokeWidth}
                                onChange={(e) =>
                                  updateConn((c) => ({ ...c, strokeWidth: Number(e.target.value) }))
                                }
                                className="w-full mt-1"
                              />
                            </label>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            updateActivePage((p) => ({
                              ...p,
                              connectors: p.connectors.filter((c) => c.id !== selectedConnector.id),
                            }));
                            setSelectedConnectorId(null);
                          }}
                          className="w-full py-1.5 rounded border border-rose-300 text-rose-600 font-medium"
                        >
                          Delete Connector
                        </button>
                      </div>
                    );
                  })()}

                  {!selectedElement && !selectedConnector && (
                    <div className="py-10 text-center text-slate-400">
                      Click any shape, table, graph, path, or connector on the A4 sheet to inspect &amp; edit properties.
                    </div>
                  )}
                </>
              )}

              {/* --- LAYERS TAB --- */}
              {rightTab === 'selection' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-500 pb-1 border-b border-slate-200 dark:border-slate-800">
                    <span>Selection Pane · {activePage.elements.length} object(s)</span>
                  </div>
                  {[...activePage.elements]
                    .map((el, origIdx) => ({ el, origIdx }))
                    .reverse()
                    .map(({ el, origIdx }, visualIdx) => (
                      <div
                        key={el.id}
                        onClick={() => {
                          setSelectedElementId(el.id);
                          setSelectedConnectorId(null);
                        }}
                        className={`p-2 rounded-lg border flex flex-col gap-1.5 cursor-pointer ${
                          selectedElementId === el.id
                            ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/20'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-500">
                              #{visualIdx + 1}
                              {visualIdx === 0 ? ' Front' : ''}
                            </span>
                            <span className="truncate font-medium">
                              {el.kind === 'shape'
                                ? el.title
                                : el.kind === 'table'
                                  ? el.title
                                  : el.kind === 'graph'
                                    ? el.title
                                    : el.kind === 'curve-path'
                                      ? el.name
                                      : el.kind === 'text'
                                        ? el.text.slice(0, 22)
                                        : el.caption || el.kind}
                            </span>
                          </div>
                          <button
                            type="button"
                            title="Toggle Under/Over Ink"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateActivePage((p) => ({
                                ...p,
                                elements: p.elements.map((item) =>
                                  item.id === el.id
                                    ? { ...item, renderLayer: item.renderLayer === 'over-ink' ? 'under-ink' : 'over-ink' }
                                    : item
                                ),
                              }));
                            }}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono shrink-0 ${
                              el.renderLayer === 'over-ink'
                                ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600'
                                : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700'
                            }`}
                          >
                            {el.renderLayer === 'over-ink' ? 'Over Ink' : 'Under Ink'}
                          </button>
                        </div>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            title={el.visible ? 'Hide' : 'Show'}
                            onClick={(e) => {
                              e.stopPropagation();
                              updateActivePage((p) => ({
                                ...p,
                                elements: p.elements.map((item) =>
                                  item.id === el.id ? { ...item, visible: !item.visible } : item
                                ),
                              }));
                            }}
                            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            {el.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
                          </button>
                          <button
                            type="button"
                            title={el.locked ? 'Unlock' : 'Lock'}
                            onClick={(e) => {
                              e.stopPropagation();
                              updateActivePage((p) => ({
                                ...p,
                                elements: p.elements.map((item) =>
                                  item.id === el.id ? { ...item, locked: !item.locked } : item
                                ),
                              }));
                            }}
                            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            {el.locked ? <Lock className="w-3.5 h-3.5 text-amber-600" /> : <Unlock className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            title="Bring Forward"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (origIdx < activePage.elements.length - 1) {
                                updateActivePage((p) => {
                                  const next = [...p.elements];
                                  [next[origIdx], next[origIdx + 1]] = [next[origIdx + 1], next[origIdx]];
                                  return { ...p, elements: next };
                                });
                              }
                            }}
                            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Send Backward"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (origIdx > 0) {
                                updateActivePage((p) => {
                                  const next = [...p.elements];
                                  [next[origIdx - 1], next[origIdx]] = [next[origIdx], next[origIdx - 1]];
                                  return { ...p, elements: next };
                                });
                              }
                            }}
                            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Delete"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateActivePage((p) => ({
                                ...p,
                                elements: p.elements.filter((item) => item.id !== el.id),
                              }));
                            }}
                            className="p-1 rounded hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  {activePage.elements.length === 0 && (
                    <div className="py-8 text-center text-slate-400">No objects on this page yet.</div>
                  )}
                </div>
              )}

              {/* --- PAGES TAB --- */}
              {rightTab === 'pages' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const np = createBlankPage(activePage.template, activePage.tint);
                        commitState((p) => ({ ...p, pages: [...p.pages, np], activePageId: np.id }));
                      }}
                      className="py-1.5 rounded bg-blue-600 text-white font-semibold"
                    >
                      + New Page
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const p1 = createBlankPage('blank', activePage.tint);
                        const p2 = createBlankPage('ruled', activePage.tint);
                        commitState((p) => ({ ...p, pages: [...p.pages, p1, p2], activePageId: p1.id }));
                      }}
                      className="py-1.5 rounded border border-slate-300 dark:border-slate-700 font-medium"
                    >
                      + Interleaf Pair
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        ['ruled', '+ Ruled'],
                        ['interleaf', '+ Interleaf'],
                        ['single-line', '+ Single Line'],
                        ['four-line', '+ Four Line'],
                        ['checkline', '+ Checkline'],
                        ['graph', '+ Graph Sheet'],
                        ['isometric', '+ Isometric Dots'],
                        ['blank', '+ Blank'],
                      ] as [PaperTemplateId, string][]
                    ).map(([tpl, lbl]) => (
                      <button
                        key={tpl}
                        type="button"
                        onClick={() => {
                          const np = createBlankPage(tpl, activePage.tint);
                          commitState((p) => ({ ...p, pages: [...p.pages, np], activePageId: np.id }));
                        }}
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/30 text-[10.5px] font-medium"
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-2">
                    {state.pages.map((pg, idx) => (
                      <div
                        key={pg.id}
                        onClick={() => selectActivePage(pg.id)}
                        className={`p-2.5 rounded-lg border cursor-pointer flex items-center justify-between ${
                          pg.id === activePage.id
                            ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/20'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div>
                          <div className="font-semibold flex items-center gap-1.5">
                            <span
                              className="w-3 h-3 rounded-sm border border-slate-300 inline-block shrink-0"
                              style={{ backgroundColor: pg.bgColor || '#FFFFFF' }}
                            />
                            Page {idx + 1} · {pg.template}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {pg.elements.length} items · {pg.strokes.length} strokes
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            title="Duplicate Page"
                            onClick={(e) => {
                              e.stopPropagation();
                              const copy: WhiteboardPage = {
                                ...JSON.parse(JSON.stringify(pg)),
                                id: `pg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
                              };
                              commitState((p) => ({
                                ...p,
                                pages: [...p.pages, copy],
                                activePageId: copy.id,
                              }));
                            }}
                            className="p-1 text-slate-500 hover:text-blue-600"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          {state.pages.length > 1 && (
                            <button
                              type="button"
                              title="Delete Page"
                              onClick={(e) => {
                                e.stopPropagation();
                                commitState((p) => {
                                  const rem = p.pages.filter((x) => x.id !== pg.id);
                                  return {
                                    ...p,
                                    pages: rem,
                                    activePageId: p.activePageId === pg.id ? rem[0].id : p.activePageId,
                                  };
                                });
                              }}
                              className="p-1 text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
      </>
      )}

      {/* Hidden file inputs */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleAppendPrintoutFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={printoutInputRef}
        type="file"
        accept=".pdf,.txt,.csv,image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleAppendPrintoutFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={jsonInputRef}
        type="file"
        accept=".json,.asan.json"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try {
            const parsed = JSON.parse(await f.text()) as WhiteboardState;
            if (Array.isArray(parsed.pages)) setState(parsed);
          } catch {
            notify('Invalid .asan.json file.');
          }
          e.target.value = '';
        }}
      />

      <CollaborateShareModal
        open={shareOpen}
        roomId={state.roomId}
        boardTitle={state.title}
        displayName={userName}
        pageCount={state.pages.length}
        collaborators={collaborators}
        isSignedIn={isSignedIn}
        onChangeDisplayName={setUserName}
        onJoinRoom={(nextRoom) => {
          setRoomAccess('collab');
          void openOrCreateNotebook(nextRoom);
        }}
        onSharePdf={handleSharePdf}
        onSavePdfToMasterDrive={handleSavePdfToMasterDrive}
        onDirectPrint={() => window.print()}
        onClose={() => setShareOpen(false)}
      />

      {toastMsg && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium shadow-lg no-print">
          {toastMsg}
        </div>
      )}

      <WorkspaceUtilityPopups tools={utilityTools} scopeLabel="Whiteboard" />
    </div>
  );
};

// ============================================================================
// SINGLE A4 PAGE 9-LAYER INTERACTIVE CANVAS COMPONENT
// ============================================================================
const A4SheetCanvas: React.FC<{
  page: WhiteboardPage;
  readOnly?: boolean;
  pageIndex: number;
  isActive: boolean;
  zoom: number;
  leftTool: LeftTool;
  penStyle: PenStyle;
  penColor: string;
  penWidth: number;
  penOpacity: number;
  laserColor: string;
  laserBehavior: LaserBehavior;
  laserPts: { x: number; y: number; ts: number }[];
  pickLineMode: boolean;
  geometryTools: GeometryToolInstance[];
  geometryLocked: boolean;
  geometryGuides: boolean;
  geometrySnap: boolean;
  liveMotion: boolean;
  vhStrings: boolean;
  selectedElementId: string | null;
  selectedConnectorId: string | null;
  pendingPort: { elementId: string; portId: string; x: number; y: number } | null;
  connectCursor: { x: number; y: number } | null;
  remoteCursors: { name: string; color: string; x: number; y: number }[];
  onFocusPage: () => void;
  onAddStroke: (s: InkStroke) => void;
  onEraseStroke: (id: string) => void;
  onPickLine: (s: InkStroke) => void;
  onLaserPoint: (x: number, y: number, clear?: boolean) => void;
  onSelectElement: (id: string | null) => void;
  onSelectConnector: (id: string | null) => void;
  onMoveElement: (id: string, dx: number, dy: number, bypassPhysics: boolean) => void;
  onResizeElement: (id: string, w: number, h: number, nx?: number, ny?: number) => void;
  onReorderElement: (id: string, dir: 'up' | 'down') => void;
  onDuplicateElement: (id: string) => void;
  onRotateElement: (id: string, deltaDeg: number) => void;
  onToggleLockElement: (id: string) => void;
  onDeleteElement: (id: string) => void;
  onDropPreset: (presetId: string, x: number, y: number) => void;
  onDropExternalFile: (file: File) => void;
  onStartOrFinishPort: (elId: string, portId: string, x: number, y: number) => void;
  onUpdateConnectCursor: (x: number, y: number) => void;
  onMoveGeometryTool: (toolId: string, dx: number, dy: number, rotDelta?: number) => void;
  onUpdateGeometryTool: (toolId: string, updater: (g: GeometryToolInstance) => GeometryToolInstance) => void;
  onToggleGeometryLock: () => void;
  onCreateTextAt: (x: number, y: number) => void;
  onCursorMove: (x: number, y: number) => void;
}> = (props) => {
  const { page, pageIndex, zoom, leftTool, geometryTools, geometryLocked, geometryGuides, geometrySnap } = props;
  const paperCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [liveStroke, setLiveStroke] = useState<InkPoint[] | null>(null);
  const [compassPickCenterId, setCompassPickCenterId] = useState<string | null>(null);
  const [compassArcPreview, setCompassArcPreview] = useState<{ toolId: string; pts: InkPoint[] } | null>(null);

  const extraEndpoints = useMemo(() => {
    const pts: { x: number; y: number }[] = [];
    for (const st of page.strokes) {
      if (st.points.length > 0) {
        pts.push(st.points[0]);
        if (st.points.length > 1) pts.push(st.points[st.points.length - 1]);
      }
    }
    for (const el of page.elements) {
      if (!el.visible) continue;
      if (el.kind === 'curve-path' && el.points.length > 0) {
        pts.push({ x: el.x + el.points[0].x, y: el.y + el.points[0].y });
        const last = el.points[el.points.length - 1];
        pts.push({ x: el.x + last.x, y: el.y + last.y });
      }
      for (const p of getElementPortsWorld(el)) {
        pts.push({ x: p.x, y: p.y });
      }
    }
    return pts;
  }, [page.strokes, page.elements]);

  const sheetCursorClass = compassPickCenterId
    ? 'cursor-hc-crosshair'
    : props.pickLineMode
      ? 'cursor-hc-crosshair'
      : leftTool === 'pen' || leftTool === 'connect'
        ? 'cursor-hc-crosshair'
        : leftTool === 'laser' || props.penStyle === 'laser'
          ? 'cursor-hc-laser'
          : leftTool === 'eraser'
            ? 'cursor-hc-eraser'
            : leftTool === 'text'
              ? 'cursor-hc-text'
              : leftTool === 'pan'
                ? 'cursor-hc-grab'
                : 'cursor-hc-pointer';

  const passThroughElements =
    leftTool === 'pen' ||
    leftTool === 'laser' ||
    leftTool === 'eraser' ||
    leftTool === 'text' ||
    leftTool === 'pan' ||
    props.pickLineMode ||
    Boolean(compassPickCenterId);

  useEffect(() => {
    if (paperCanvasRef.current) drawPaperTemplate(paperCanvasRef.current, page);
  }, [page.template, page.tint, page.bgColor, page.lineColor, page.spacing, page.showMargin]);

  useEffect(() => {
    if (!inkCanvasRef.current) return;
    const liveSegs: InkStroke[] = liveStroke
      ? clipStrokeAgainstLockedTools(liveStroke, geometryTools, geometryLocked).map((pts, idx) => ({
          id: `live-${idx}`,
          style: props.penStyle === 'laser' ? 'ballpoint' : props.penStyle,
          color: props.penColor,
          width: props.penWidth,
          opacity: props.penOpacity,
          points: pts,
        }))
      : [];
    drawInkCanvas(inkCanvasRef.current, [...page.strokes, ...liveSegs]);
  }, [page.strokes, liveStroke, geometryTools, geometryLocked, props.penStyle, props.penColor, props.penWidth, props.penOpacity]);

  const toPaperCoords = (clientX: number, clientY: number) => {
    const rect = sheetRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(A4_WIDTH, (clientX - rect.left) / zoom)),
      y: Math.max(0, Math.min(A4_HEIGHT, (clientY - rect.top) / zoom)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    props.onFocusPage();
    if (leftTool === 'pan' || e.button === 1) return;
    if (props.readOnly) return;
    if (e.target !== sheetRef.current && e.target !== inkCanvasRef.current) return;
    const raw = toPaperCoords(e.clientX, e.clientY);

    if (compassPickCenterId) {
      const snappedCenter = geometrySnap
        ? snapPointToGeometryEdges(raw, geometryTools, false, true, extraEndpoints)
        : raw;
      props.onUpdateGeometryTool(compassPickCenterId, (g) => ({
        ...g,
        x: snappedCenter.x,
        y: snappedCenter.y,
      }));
      setCompassPickCenterId(null);
      return;
    }

    if (props.pickLineMode) {
      const hit = page.strokes.find((st) =>
        st.points.some((pt) => Math.hypot(pt.x - raw.x, pt.y - raw.y) < 14)
      );
      if (hit) props.onPickLine(hit);
      return;
    }
    if (leftTool === 'text') {
      props.onCreateTextAt(raw.x, raw.y);
      return;
    }
    if (leftTool === 'eraser') {
      const hit = page.strokes.find((st) =>
        st.points.some((pt) => Math.hypot(pt.x - raw.x, pt.y - raw.y) < 14)
      );
      if (hit) props.onEraseStroke(hit.id);
      return;
    }
    if (leftTool === 'laser' || props.penStyle === 'laser') {
      props.onLaserPoint(raw.x, raw.y);
      return;
    }
    if (leftTool === 'pen') {
      if (isPointInsideAnyLockedTool(raw, geometryTools, geometryLocked)) return;
      const snapped = snapPointToGeometryEdges(raw, geometryTools, geometryGuides, geometrySnap, extraEndpoints);
      setLiveStroke([snapped]);
      return;
    }
    props.onSelectElement(null);
    props.onSelectConnector(null);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const raw = toPaperCoords(e.clientX, e.clientY);
    props.onCursorMove(raw.x, raw.y);
    if (props.readOnly) return;
    if (props.pendingPort) {
      props.onUpdateConnectCursor(raw.x, raw.y);
    }
    if (e.buttons !== 1) return;

    if (leftTool === 'laser' || props.penStyle === 'laser') {
      props.onLaserPoint(raw.x, raw.y);
      return;
    }
    if (leftTool === 'eraser') {
      const hit = page.strokes.find((st) =>
        st.points.some((pt) => Math.hypot(pt.x - raw.x, pt.y - raw.y) < 14)
      );
      if (hit) props.onEraseStroke(hit.id);
      return;
    }
    if (leftTool === 'pen' && liveStroke) {
      const snapped = snapPointToGeometryEdges(raw, geometryTools, geometryGuides, geometrySnap, extraEndpoints);
      setLiveStroke((prev) => (prev ? [...prev, snapped] : [snapped]));
    }
  };

  const handlePointerUp = () => {
    if (props.readOnly) {
      setLiveStroke(null);
      return;
    }
    if ((leftTool === 'laser' || props.penStyle === 'laser') && props.laserBehavior === 'hold') {
      props.onLaserPoint(0, 0, true);
    }
    if (liveStroke && liveStroke.length > 0) {
      const segments = clipStrokeAgainstLockedTools(liveStroke, geometryTools, geometryLocked);
      segments.forEach((seg, idx) => {
        if (seg.length === 0) return;
        props.onAddStroke({
          id: `stk-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          style: props.penStyle === 'laser' ? 'ballpoint' : props.penStyle,
          color: props.penColor,
          width: props.penWidth,
          opacity: props.penOpacity,
          points: seg,
        });
      });
      setLiveStroke(null);
    }
  };

  const renderRichText = (txt: string) => {
    const parts = txt.split(/(_\{[^}]+\}|\^\{[^}]+\})/g);
    return parts.map((part, i) => {
      if (part.startsWith('_{') && part.endsWith('}')) {
        return <sub key={i}>{part.slice(2, -1)}</sub>;
      }
      if (part.startsWith('^{') && part.endsWith('}')) {
        return <sup key={i}>{part.slice(2, -1)}</sup>;
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
  };

  return (
    <div className="flex flex-col gap-1.5 shrink-0">
      <div className="flex items-center justify-between text-[11px] font-medium px-0.5 no-print">
        <span className="text-slate-400">
          Page {pageIndex + 1} · Page {pageIndex + 1}
        </span>
        {props.isActive && <span className="text-blue-600 font-semibold">Active Sheet</span>}
      </div>
      <div
        style={{ width: A4_WIDTH * zoom, height: A4_HEIGHT * zoom }}
        className={`relative shrink-0 shadow-md transition-shadow whiteboard-a4-sheet ${
          props.isActive ? 'ring-2 ring-blue-500/60' : ''
        }`}
      >
        <div
          ref={sheetRef}
          data-asan-sheet-id={page.id}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (props.readOnly) return;
            const pt = toPaperCoords(e.clientX, e.clientY);
            const presetId = e.dataTransfer.getData('application/x-asan-preset');
            if (presetId) {
              props.onDropPreset(presetId, pt.x, pt.y);
              return;
            }
            const f = e.dataTransfer.files?.[0];
            if (f) props.onDropExternalFile(f);
          }}
          style={{
            width: A4_WIDTH,
            height: A4_HEIGHT,
            transform: `scale(${zoom})`,
            transformOrigin: 'top left',
          }}
          className={`relative overflow-hidden bg-white ${sheetCursorClass}`}
        >
        {/* Layer 1: Paper Template Canvas */}
        <canvas ref={paperCanvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

        {/* Layer 2 & 5: Under-Ink & Over-Ink Elements */}
        {page.elements.map((el, idx) => {
          if (!el.visible) return null;
          const selected = props.selectedElementId === el.id;
          const z = el.renderLayer === 'under-ink' ? 10 + idx : 190 + idx;
          return (
            <div
              key={el.id}
              style={{
                position: 'absolute',
                left: el.x,
                top: el.y,
                width: el.width,
                height: el.height,
                transform: `rotate(${el.rotation || 0}deg)`,
                zIndex: z,
                opacity: el.kind === 'shape' ? el.opacity ?? 1 : 1,
                pointerEvents: passThroughElements ? 'none' : 'auto',
              }}
              onPointerDown={(e) => {
                if (passThroughElements) return;
                e.stopPropagation();
                props.onSelectElement(el.id);
                if (el.locked) return;
                let lastX = e.clientX;
                let lastY = e.clientY;
                const onMove = (mv: PointerEvent) => {
                  const dx = (mv.clientX - lastX) / zoom;
                  const dy = (mv.clientY - lastY) / zoom;
                  lastX = mv.clientX;
                  lastY = mv.clientY;
                  props.onMoveElement(el.id, dx, dy, mv.shiftKey);
                };
                const onUp = () => {
                  window.removeEventListener('pointermove', onMove);
                  window.removeEventListener('pointerup', onUp);
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
              }}
              className={`group ${el.locked ? 'cursor-hc-pointer' : 'cursor-hc-move'} ${
                selected ? 'ring-2 ring-blue-600 rounded' : ''
              }`}
            >
              {el.kind === 'shape' && <ShapeSvgRenderer el={el} />}

              {el.kind === 'curve-path' && (
                <svg width={el.width} height={el.height} className="overflow-visible">
                  <polyline
                    points={el.points.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="none"
                    stroke={el.color}
                    strokeWidth={el.strokeWidth}
                    strokeDasharray={el.lineStyle === 'dashed' ? '6 4' : undefined}
                  />
                  {el.showEndpoints && el.points.length >= 2 && (
                    <>
                      <circle cx={el.points[0].x} cy={el.points[0].y} r={4} fill="#16A34A" />
                      <circle
                        cx={el.points[el.points.length - 1].x}
                        cy={el.points[el.points.length - 1].y}
                        r={4}
                        fill="#DC2626"
                      />
                    </>
                  )}
                  {el.showEquationLabel && (
                    <text x={8} y={14} fontSize={11} fontFamily="monospace" fill={el.color}>
                      {el.equation}
                    </text>
                  )}
                </svg>
              )}

              {el.kind === 'table' && (
                <div className="w-full h-full bg-white/95 border border-slate-300 rounded overflow-hidden text-[11px] text-slate-900">
                  <div className="px-2 py-1 bg-slate-100 font-semibold border-b border-slate-300 truncate">
                    {el.title}
                  </div>
                  <table className="w-full border-collapse text-center font-mono">
                    {el.hasHeaderRow && (
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200">
                          {el.headers.map((h, hi) => (
                            <th key={hi} className="p-1 border-r border-slate-200 last:border-r-0">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                    )}
                    <tbody>
                      {el.rows.map((row, ri) => (
                        <tr key={ri} className="border-b border-slate-100">
                          {row.map((c, ci) => (
                            <td key={ci} className="p-1 border-r border-slate-100 last:border-r-0">
                              {c}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                    {el.summaryMode !== 'none' && (
                      <tfoot>
                        <tr className="bg-blue-50/80 border-t border-slate-300 font-semibold text-blue-900">
                          {el.headers.map((_, ci) => {
                            if (ci === 0) {
                              return (
                                <td key={ci} className="p-1 border-r border-slate-200 uppercase text-[10px]">
                                  {el.summaryMode}
                                </td>
                              );
                            }
                            const nums = el.rows.map((r) => Number(r[ci])).filter((n) => Number.isFinite(n));
                            if (nums.length === 0) {
                              return (
                                <td key={ci} className="p-1 border-r border-slate-200 last:border-r-0">
                                  —
                                </td>
                              );
                            }
                            const total = nums.reduce((a, b) => a + b, 0);
                            const out = el.summaryMode === 'mean' ? total / nums.length : total;
                            return (
                              <td key={ci} className="p-1 border-r border-slate-200 last:border-r-0">
                                {out.toFixed(2)}
                              </td>
                            );
                          })}
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              )}

              {el.kind === 'graph' && (() => {
                const pad = 26;
                const gw = el.width - pad * 2;
                const gh = el.height - pad * 2;
                const mapX = (x: number) => pad + ((x - el.xMin) / (el.xMax - el.xMin || 1)) * gw;
                const mapY = (y: number) => pad + gh - ((y - el.yMin) / (el.yMax - el.yMin || 1)) * gh;
                const fit = el.showBestFit ? solveLinearBestFit(el.points) : null;
                return (
                  <svg width={el.width} height={el.height} className="bg-white/90 border border-slate-300 rounded">
                    <rect x={pad} y={pad} width={gw} height={gh} fill="none" stroke="#CBD5E1" />
                    <line x1={pad} y1={mapY(0)} x2={pad + gw} y2={mapY(0)} stroke="#475569" strokeWidth={1.2} />
                    <line x1={mapX(0)} y1={pad} x2={mapX(0)} y2={pad + gh} stroke="#475569" strokeWidth={1.2} />
                    {el.equations.map((eqItem) => {
                      const fn = compileMathExpression(eqItem.equation);
                      if (!fn) return null;
                      const pts: string[] = [];
                      for (let i = 0; i <= 60; i++) {
                        const x = el.xMin + (i / 60) * (el.xMax - el.xMin);
                        const y = fn(x, 0);
                        if (Number.isFinite(y) && y >= el.yMin && y <= el.yMax) {
                          pts.push(`${mapX(x).toFixed(1)},${mapY(y).toFixed(1)}`);
                        }
                      }
                      return (
                        <polyline key={eqItem.id} points={pts.join(' ')} fill="none" stroke={eqItem.color} strokeWidth={2} />
                      );
                    })}
                    {el.points.map((pt, pi) => (
                      <circle key={pi} cx={mapX(pt.x)} cy={mapY(pt.y)} r={3.5} fill="#DC2626" />
                    ))}
                    {fit && (
                      <line
                        x1={mapX(el.xMin)}
                        y1={mapY(fit.m * el.xMin + fit.c)}
                        x2={mapX(el.xMax)}
                        y2={mapY(fit.m * el.xMax + fit.c)}
                        stroke="#16A34A"
                        strokeWidth={1.8}
                        strokeDasharray="5 3"
                      />
                    )}
                    <text x={el.width / 2} y={14} fontSize={10} textAnchor="middle" fill="#0F172A" fontWeight={600}>
                      {el.title}
                    </text>
                  </svg>
                );
              })()}

              {el.kind === 'text' && (
                <div
                  style={{
                    fontFamily: el.fontFamily,
                    fontSize: el.fontSize,
                    color: el.color,
                    backgroundColor: el.highlightColor,
                    textAlign: el.align,
                  }}
                  className={`w-full h-full p-1.5 overflow-auto whitespace-pre-wrap ${
                    el.showBorder ? 'border border-slate-300 rounded' : ''
                  }`}
                >
                  {renderRichText(el.text)}
                </div>
              )}

              {el.kind === 'image' && (
                <img
                  src={el.src}
                  alt={el.caption}
                  style={{ opacity: el.opacity }}
                  className={`w-full h-full object-contain pointer-events-none ${
                    el.showBorder ? 'border border-slate-300 rounded' : ''
                  }`}
                />
              )}

              {selected && (
                <>
                  {/* Floating dark quick action toolbar above selected element */}
                  <div
                    onPointerDown={(e) => e.stopPropagation()}
                    className="absolute -top-10 left-1/2 -translate-x-1/2 px-1.5 py-1 rounded-lg bg-slate-900 text-white shadow-xl flex items-center gap-0.5 text-[11px] whitespace-nowrap z-50"
                  >
                    <button
                      type="button"
                      title="Bring Forward"
                      onClick={() => props.onReorderElement(el.id, 'up')}
                      className="p-1 rounded hover:bg-slate-700"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Send Backward"
                      onClick={() => props.onReorderElement(el.id, 'down')}
                      className="p-1 rounded hover:bg-slate-700"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Duplicate"
                      onClick={() => props.onDuplicateElement(el.id)}
                      className="p-1 rounded hover:bg-slate-700"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Rotate +45°"
                      onClick={() => props.onRotateElement(el.id, 45)}
                      className="p-1 rounded hover:bg-slate-700"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title={el.locked ? 'Unlock' : 'Lock'}
                      onClick={() => props.onToggleLockElement(el.id)}
                      className="p-1 rounded hover:bg-slate-700"
                    >
                      {el.locked ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Unlock className="w-3.5 h-3.5" />}
                    </button>
                    <div className="w-px h-3.5 bg-slate-700 mx-0.5" />
                    <button
                      type="button"
                      title="Delete"
                      onClick={() => props.onDeleteElement(el.id)}
                      className="p-1 rounded hover:bg-rose-600/30 text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* On-canvas direct rotation handle */}
                  {!el.locked && (
                    <button
                      type="button"
                      title="Drag to Rotate Element"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        const rect = sheetRef.current?.getBoundingClientRect();
                        if (!rect) return;
                        const cx = rect.left + (el.x + el.width / 2) * zoom;
                        const cy = rect.top + (el.y + el.height / 2) * zoom;
                        const base = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;
                        const startRot = el.rotation || 0;
                        const onMv = (mv: PointerEvent) => {
                          const cur = (Math.atan2(mv.clientY - cy, mv.clientX - cx) * 180) / Math.PI;
                          const target = Math.round(((startRot + cur - base) % 360 + 360) % 360);
                          props.onRotateElement(el.id, target - (el.rotation || 0));
                        };
                        const onUp = () => {
                          window.removeEventListener('pointermove', onMv);
                          window.removeEventListener('pointerup', onUp);
                        };
                        window.addEventListener('pointermove', onMv);
                        window.addEventListener('pointerup', onUp);
                      }}
                      className="absolute -bottom-7 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-blue-600 text-white border-2 border-white shadow flex items-center justify-center cursor-hc-crosshair"
                    >
                      <RotateCw className="w-2.5 h-2.5" />
                    </button>
                  )}

                  {/* 4 corner circular resize handles */}
                  {!el.locked &&
                    (['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
                      <div
                        key={corner}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          const sx = e.clientX;
                          const sy = e.clientY;
                          const startX = el.x;
                          const startY = el.y;
                          const startW = el.width;
                          const startH = el.height;
                          const onMv = (mv: PointerEvent) => {
                            const dx = (mv.clientX - sx) / zoom;
                            const dy = (mv.clientY - sy) / zoom;
                            const nw = corner.includes('w') ? startW - dx : startW + dx;
                            const nh = corner.includes('n') ? startH - dy : startH + dy;
                            const nx = corner.includes('w') ? startX + Math.min(dx, startW - 28) : startX;
                            const ny = corner.includes('n') ? startY + Math.min(dy, startH - 28) : startY;
                            props.onResizeElement(el.id, nw, nh, nx, ny);
                          };
                          const onUp = () => {
                            window.removeEventListener('pointermove', onMv);
                            window.removeEventListener('pointerup', onUp);
                          };
                          window.addEventListener('pointermove', onMv);
                          window.addEventListener('pointerup', onUp);
                        }}
                        className={`absolute w-3 h-3 rounded-full bg-white border-2 border-blue-600 shadow ${
                          corner === 'nw'
                            ? '-top-1.5 -left-1.5 cursor-nwse-resize'
                            : corner === 'ne'
                              ? '-top-1.5 -right-1.5 cursor-nesw-resize'
                              : corner === 'sw'
                                ? '-bottom-1.5 -left-1.5 cursor-nesw-resize'
                                : '-bottom-1.5 -right-1.5 cursor-nwse-resize'
                        }`}
                      />
                    ))}
                </>
              )}

              {/* Bottom dimension callout bar */}
              {el.kind === 'shape' && el.showDimensions && Object.keys(el.dimensions).length > 0 && (
                <div className="absolute -bottom-5 left-0 right-0 flex items-center justify-center pointer-events-none">
                  <div className="flex items-center gap-1 w-full px-1 text-[10px] font-mono text-rose-600">
                    <span className="text-[8px]">◀</span>
                    <span className="flex-1 h-px bg-rose-500/80" />
                    <span className="px-1 bg-white/85 rounded text-rose-700 font-semibold whitespace-nowrap">
                      {Object.entries(el.dimensions)
                        .map(([k, v]) => `${k}=${v}`)
                        .join(' · ')}
                    </span>
                    <span className="flex-1 h-px bg-rose-500/80" />
                    <span className="text-[8px]">▶</span>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {/* Layer 3: Dynamic Connectors SVG (z: 175) */}
        <svg width={A4_WIDTH} height={A4_HEIGHT} className="absolute inset-0 pointer-events-none" style={{ zIndex: 175 }}>
          {page.connectors.map((c) => {
            const fromEl = page.elements.find((e) => e.id === c.fromElementId);
            const toEl = page.elements.find((e) => e.id === c.toElementId);
            if (!fromEl || !toEl) return null;
            const pa = getElementPortsWorld(fromEl).find((p) => p.id === c.fromPortId);
            const pb = getElementPortsWorld(toEl).find((p) => p.id === c.toPortId);
            if (!pa || !pb) return null;
            const len = Math.hypot(pb.x - pa.x, pb.y - pa.y);
            const isSlack = c.allowSlack && len < c.restLength - 4;
            const d = buildConnectorSvgPath(c.kind, pa.x, pa.y, pb.x, pb.y, c.coils, isSlack);
            const isSel = props.selectedConnectorId === c.id;
            const strokeClr = isSel ? '#2563EB' : c.color;
            const ang = (Math.atan2(pb.y - pa.y, pb.x - pa.x) * 180) / Math.PI;
            const mx = (pa.x + pb.x) / 2;
            const my = (pa.y + pb.y) / 2 + (isSlack ? 12 : 0);
            return (
              <g
                key={c.id}
                className={passThroughElements ? 'pointer-events-none' : 'pointer-events-auto cursor-hc-pointer'}
                onClick={() => props.onSelectConnector(c.id)}
              >
                <path d={d} fill="none" stroke="transparent" strokeWidth={12} />
                <path
                  d={d}
                  fill="none"
                  stroke={strokeClr}
                  strokeWidth={c.strokeWidth + (isSel ? 1 : 0)}
                />
                {c.showArrow && (
                  <polygon
                    points="-6,-4 6,0 -6,4"
                    fill={strokeClr}
                    transform={`translate(${mx},${my}) rotate(${ang})`}
                  />
                )}
                {c.label && (
                  <text
                    x={mx + 8}
                    y={my - 4}
                    fontSize={11}
                    fontFamily="monospace"
                    fill="#0F172A"
                    fontWeight={600}
                  >
                    {c.label}
                  </text>
                )}
              </g>
            );
          })}
          {props.pendingPort && props.connectCursor && (
            <line
              x1={props.pendingPort.x}
              y1={props.pendingPort.y}
              x2={props.connectCursor.x}
              y2={props.connectCursor.y}
              stroke="#10B981"
              strokeWidth={2}
              strokeDasharray="5 3"
            />
          )}
          {compassArcPreview && compassArcPreview.pts.length > 1 && (
            <polyline
              points={compassArcPreview.pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
              fill="none"
              stroke="#2563EB"
              strokeWidth={2}
              strokeDasharray="3 2"
            />
          )}
        </svg>

        {/* Layer 4: High-DPI Ink Canvas (z: 180) */}
        <canvas ref={inkCanvasRef} className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 180 }} />

        {/* Layer 6: Interactive Connect Ports Overlay (z: 270) */}
        {(leftTool === 'connect' || props.pendingPort) && (
          <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 270 }}>
            {page.elements.flatMap((el) =>
              getElementPortsWorld(el).map((port) => {
                const isStart =
                  props.pendingPort?.elementId === el.id && props.pendingPort?.portId === port.id;
                return (
                  <button
                    key={`${el.id}-${port.id}`}
                    type="button"
                    title={port.label}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      props.onStartOrFinishPort(el.id, port.id, port.x, port.y);
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      if (props.pendingPort && props.pendingPort.elementId !== el.id) {
                        props.onStartOrFinishPort(el.id, port.id, port.x, port.y);
                      }
                    }}
                    style={{ left: port.x - 7, top: port.y - 7 }}
                    className={`pointer-events-auto cursor-hc-crosshair absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow ${
                      isStart ? 'bg-emerald-500 scale-125' : 'bg-blue-600 hover:bg-emerald-500 hover:scale-125'
                    }`}
                  />
                );
              })
            )}
          </div>
        )}

        {/* Layer 7: Ephemeral Laser Overlay (z: 280) */}
        {props.laserPts.length > 0 && (() => {
          const head = props.laserPts[props.laserPts.length - 1];
          const now = Date.now();
          return (
            <svg width={A4_WIDTH} height={A4_HEIGHT} className="absolute inset-0 pointer-events-none" style={{ zIndex: 280 }}>
              {props.laserBehavior === 'hold' ? (
                <polyline
                  points={props.laserPts.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke={props.laserColor}
                  strokeWidth={4}
                  strokeLinecap="round"
                  opacity={0.35}
                />
              ) : (
                props.laserPts.slice(1).map((pt, i) => {
                  const prev = props.laserPts[i];
                  const age = Math.max(0, Math.min(1, (now - pt.ts) / 1200));
                  return (
                    <line
                      key={i}
                      x1={prev.x}
                      y1={prev.y}
                      x2={pt.x}
                      y2={pt.y}
                      stroke={props.laserColor}
                      strokeWidth={4}
                      strokeLinecap="round"
                      opacity={0.9 * (1 - age)}
                    />
                  );
                })
              )}
              <circle
                cx={head.x}
                cy={head.y}
                r={7}
                fill={props.laserColor}
                opacity={props.laserBehavior === 'hold' ? 0.25 : 0.45}
              />
              <circle
                cx={head.x}
                cy={head.y}
                r={3.8}
                fill="#FFFFFF"
                stroke={props.laserColor}
                strokeWidth={2}
                opacity={props.laserBehavior === 'hold' ? 0.5 : 0.95}
              />
            </svg>
          );
        })()}

        {/* Layer 8: Virtual Geometry Box Overlay (z: 290) */}
        <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 290 }}>
          {geometryTools
            .filter((t) => t.visible)
            .map((tool) => {
              const startDragMove = (e: React.PointerEvent) => {
                if (geometryLocked) return;
                e.stopPropagation();
                const sx = e.clientX;
                const sy = e.clientY;
                const origX = tool.x;
                const origY = tool.y;
                const onMove = (mv: PointerEvent) => {
                  const dx = (mv.clientX - sx) / zoom;
                  const dy = (mv.clientY - sy) / zoom;
                  const rawX = origX + dx;
                  const rawY = origY + dy;
                  const nextX = geometrySnap ? Math.round(rawX / 12) * 12 : rawX;
                  const nextY = geometrySnap ? Math.round(rawY / 12) * 12 : rawY;
                  props.onUpdateGeometryTool(tool.id, (g) => ({
                    ...g,
                    x: Number(nextX.toFixed(1)),
                    y: Number(nextY.toFixed(1)),
                  }));
                };
                const onUp = () => {
                  window.removeEventListener('pointermove', onMove);
                  window.removeEventListener('pointerup', onUp);
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
              };

              const startRotateDrag = (e: React.PointerEvent, pivotX: number, pivotY: number) => {
                if (geometryLocked) return;
                e.stopPropagation();
                const rect = sheetRef.current?.getBoundingClientRect();
                if (!rect) return;
                const cx = rect.left + pivotX * zoom;
                const cy = rect.top + pivotY * zoom;
                const startAngle = Math.atan2(e.clientY - cy, e.clientX - cx);
                const origRot = tool.rotation || 0;
                const onMove = (mv: PointerEvent) => {
                  const curAngle = Math.atan2(mv.clientY - cy, mv.clientX - cx);
                  const degDelta = ((curAngle - startAngle) * 180) / Math.PI;
                  const rawDeg = (origRot + degDelta + 360) % 360;
                  const snappedDeg = geometrySnap ? Math.round(rawDeg / 5) * 5 : Number(rawDeg.toFixed(1));
                  props.onUpdateGeometryTool(tool.id, (g) => ({ ...g, rotation: snappedDeg }));
                };
                const onUp = () => {
                  window.removeEventListener('pointermove', onMove);
                  window.removeEventListener('pointerup', onUp);
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
              };

              const startScaleDrag = (e: React.PointerEvent) => {
                if (geometryLocked) return;
                e.stopPropagation();
                const sx = e.clientX;
                const startScale = tool.scale || 1;
                const onMove = (mv: PointerEvent) => {
                  const ds = (mv.clientX - sx) / (220 * zoom);
                  const nextScale = Math.max(0.65, Math.min(1.75, Number((startScale + ds).toFixed(2))));
                  props.onUpdateGeometryTool(tool.id, (g) => ({ ...g, scale: nextScale }));
                };
                const onUp = () => {
                  window.removeEventListener('pointermove', onMove);
                  window.removeEventListener('pointerup', onUp);
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
              };

              const cmRadius = ((tool.compassRadiusPx || 90) / 37.795).toFixed(2);

              return (
                <div
                  key={tool.id}
                  style={{
                    position: 'absolute',
                    left: tool.x,
                    top: tool.y,
                    transform:
                      tool.toolKind === 'compass'
                        ? 'none'
                        : `rotate(${tool.rotation}deg) scale(${tool.scale})`,
                    transformOrigin: 'top left',
                  }}
                  onPointerDown={startDragMove}
                  className={`pointer-events-auto ${geometryLocked ? 'cursor-hc-pointer' : 'cursor-hc-move'}`}
                >
                  {tool.toolKind === 'ruler-15' && (
                    <div className="relative">
                      {geometryGuides && (
                        <svg width={520} height={58} className="absolute -left-20 top-0 pointer-events-none overflow-visible">
                          <line x1={0} y1={0} x2={520} y2={0} stroke="#3B82F6" strokeWidth={1} strokeDasharray="4 4" opacity={0.65} />
                        </svg>
                      )}
                      <svg width={360} height={58} className="drop-shadow-sm">
                        <rect
                          x={0}
                          y={0}
                          width={360}
                          height={58}
                          rx={4}
                          fill="rgba(254, 252, 232, 0.92)"
                          stroke="#94A3B8"
                          strokeWidth={1.3}
                        />
                        {Array.from({ length: 76 }, (_, i) => {
                          const x = 14 + i * 4.42;
                          const isCm = i % 5 === 0;
                          const isHalf = i % 5 === 2;
                          return (
                            <g key={i}>
                              <line
                                x1={x}
                                y1={0}
                                x2={x}
                                y2={isCm ? 14 : isHalf ? 9 : 6}
                                stroke="#334155"
                                strokeWidth={isCm ? 1.1 : 0.7}
                              />
                              {isCm && (
                                <text x={x} y={24} fontSize={8.5} textAnchor="middle" fontFamily="monospace" fill="#1E293B">
                                  {i / 5}
                                </text>
                              )}
                            </g>
                          );
                        })}
                        <text x={320} y={48} fontSize={9.5} textAnchor="end" fontFamily="monospace" fill="#64748B">
                          {Math.round(tool.rotation)}°
                        </text>
                      </svg>
                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        className="absolute right-6 bottom-1.5 flex items-center gap-1"
                      >
                        <button
                          type="button"
                          onClick={props.onToggleGeometryLock}
                          className="p-0.5 rounded bg-white/80 border border-slate-300 text-slate-600 hover:text-slate-900"
                          title={geometryLocked ? 'Unlock Tools' : 'Lock Tools'}
                        >
                          {geometryLocked ? <Lock className="w-3 h-3 text-rose-600" /> : <Unlock className="w-3 h-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => props.onUpdateGeometryTool(tool.id, (g) => ({ ...g, visible: false }))}
                          className="p-0.5 rounded bg-white/80 border border-slate-300 text-slate-600 hover:text-rose-600"
                          title="Hide Scale"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      {!geometryLocked && (
                        <>
                          <button
                            type="button"
                            onPointerDown={(e) => startRotateDrag(e, tool.x, tool.y)}
                            title="Drag to Rotate Scale"
                            className="absolute -right-2 -top-2 w-4.5 h-4.5 rounded-full bg-blue-600 text-white border-2 border-white shadow flex items-center justify-center cursor-hc-crosshair"
                          >
                            <RotateCw className="w-2.5 h-2.5" />
                          </button>
                          <div
                            onPointerDown={startScaleDrag}
                            title="Drag to Resize Scale"
                            className="absolute -right-1.5 -bottom-1.5 w-3 h-3 rounded-full bg-white border-2 border-blue-600 shadow cursor-nwse-resize"
                          />
                        </>
                      )}
                    </div>
                  )}

                  {tool.toolKind === 'protractor' && (
                    <div className="relative">
                      {geometryGuides && (
                        <svg width={220} height={114} className="absolute inset-0 pointer-events-none overflow-visible">
                          <line x1={-40} y1={110} x2={260} y2={110} stroke="#3B82F6" strokeWidth={1} strokeDasharray="4 4" opacity={0.6} />
                          <line x1={110} y1={-35} x2={110} y2={135} stroke="#3B82F6" strokeWidth={1} strokeDasharray="4 4" opacity={0.6} />
                        </svg>
                      )}
                      <svg width={220} height={114} className="drop-shadow-sm">
                        <path
                          d="M 2 110 A 108 108 0 0 1 218 110 Z"
                          fill="rgba(219, 234, 254, 0.48)"
                          stroke="#3B82F6"
                          strokeWidth={1.3}
                        />
                        {Array.from({ length: 19 }, (_, i) => {
                          const deg = i * 10;
                          const rad = (deg * Math.PI) / 180;
                          const x1 = 110 - Math.cos(rad) * 108;
                          const y1 = 110 - Math.sin(rad) * 108;
                          const len = deg % 20 === 0 ? 11 : 6;
                          const x2 = 110 - Math.cos(rad) * (108 - len);
                          const y2 = 110 - Math.sin(rad) * (108 - len);
                          const tx = 110 - Math.cos(rad) * 84;
                          const ty = 110 - Math.sin(rad) * 84;
                          return (
                            <g key={deg}>
                              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#1E3A8A" strokeWidth={deg % 20 === 0 ? 1.1 : 0.7} />
                              {deg % 20 === 0 && deg > 0 && deg < 180 && (
                                <text x={tx} y={ty + 3} fontSize={7.5} textAnchor="middle" fontFamily="monospace" fill="#1E3A8A">
                                  {deg}
                                </text>
                              )}
                            </g>
                          );
                        })}
                        <circle cx={110} cy={110} r={3} fill="#DC2626" />
                        <line x1={102} y1={110} x2={118} y2={110} stroke="#DC2626" strokeWidth={1.2} />
                        <line x1={110} y1={102} x2={110} y2={114} stroke="#DC2626" strokeWidth={1.2} />
                      </svg>
                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        className="absolute right-2 bottom-2 flex items-center gap-1"
                      >
                        <button
                          type="button"
                          onClick={props.onToggleGeometryLock}
                          className="p-0.5 rounded bg-white/85 border border-slate-300 text-slate-600"
                          title={geometryLocked ? 'Unlock Tools' : 'Lock Tools'}
                        >
                          {geometryLocked ? <Lock className="w-3 h-3 text-rose-600" /> : <Unlock className="w-3 h-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => props.onUpdateGeometryTool(tool.id, (g) => ({ ...g, visible: false }))}
                          className="p-0.5 rounded bg-white/85 border border-slate-300 text-slate-600 hover:text-rose-600"
                          title="Hide Protractor"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      {!geometryLocked && (
                        <>
                          <button
                            type="button"
                            onPointerDown={(e) => startRotateDrag(e, tool.x + 110, tool.y + 110)}
                            title="Drag to Rotate Protractor"
                            className="absolute right-0 top-0 w-4.5 h-4.5 rounded-full bg-blue-600 text-white border-2 border-white shadow flex items-center justify-center cursor-hc-crosshair"
                          >
                            <RotateCw className="w-2.5 h-2.5" />
                          </button>
                          <div
                            onPointerDown={startScaleDrag}
                            title="Drag to Resize Protractor"
                            className="absolute -right-1.5 bottom-0 w-3 h-3 rounded-full bg-white border-2 border-blue-600 shadow cursor-nwse-resize"
                          />
                        </>
                      )}
                    </div>
                  )}

                  {tool.toolKind === 'set-square-45' && (
                    <div className="relative">
                      <svg width={190} height={190}>
                        <g transform={tool.flipped ? 'translate(190,0) scale(-1,1)' : undefined}>
                          <polygon points="0,0 0,190 190,190" fill="rgba(226,232,240,0.68)" stroke="#334155" strokeWidth={1.5} />
                          <polygon points="34,66 34,158 126,158" fill="rgba(255,255,255,0.45)" stroke="#64748B" />
                        </g>
                      </svg>
                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        className="absolute left-2 bottom-2 flex items-center gap-1"
                      >
                        {!geometryLocked && (
                          <button
                            type="button"
                            onClick={() => props.onUpdateGeometryTool(tool.id, (g) => ({ ...g, flipped: !g.flipped }))}
                            className="px-1.5 py-0.5 rounded bg-white/90 border border-slate-300 text-[9px] font-semibold text-slate-700 hover:text-blue-600"
                            title="Flip Set Square"
                          >
                            Flip
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => props.onUpdateGeometryTool(tool.id, (g) => ({ ...g, visible: false }))}
                          className="p-0.5 rounded bg-white/85 border border-slate-300 text-slate-600 hover:text-rose-600"
                          title="Hide Set Square"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      {!geometryLocked && (
                        <>
                          <button
                            type="button"
                            onPointerDown={(e) => startRotateDrag(e, tool.x, tool.y + 190)}
                            title="Drag to Rotate Set Square"
                            className="absolute -right-2 top-0 w-4.5 h-4.5 rounded-full bg-blue-600 text-white border-2 border-white shadow flex items-center justify-center cursor-hc-crosshair"
                          >
                            <RotateCw className="w-2.5 h-2.5" />
                          </button>
                          <div
                            onPointerDown={startScaleDrag}
                            title="Drag to Resize Set Square"
                            className="absolute -right-1.5 -bottom-1.5 w-3 h-3 rounded-full bg-white border-2 border-blue-600 shadow cursor-nwse-resize"
                          />
                        </>
                      )}
                    </div>
                  )}

                  {tool.toolKind === 'set-square-30' && (
                    <div className="relative">
                      <svg width={130} height={220}>
                        <g transform={tool.flipped ? 'translate(130,0) scale(-1,1)' : undefined}>
                          <polygon points="0,0 0,220 127,220" fill="rgba(226,232,240,0.68)" stroke="#334155" strokeWidth={1.5} />
                          <polygon points="24,74 24,190 90,190" fill="rgba(255,255,255,0.45)" stroke="#64748B" />
                        </g>
                      </svg>
                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        className="absolute left-2 bottom-2 flex items-center gap-1"
                      >
                        {!geometryLocked && (
                          <button
                            type="button"
                            onClick={() => props.onUpdateGeometryTool(tool.id, (g) => ({ ...g, flipped: !g.flipped }))}
                            className="px-1.5 py-0.5 rounded bg-white/90 border border-slate-300 text-[9px] font-semibold text-slate-700 hover:text-blue-600"
                            title="Flip Set Square"
                          >
                            Flip
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => props.onUpdateGeometryTool(tool.id, (g) => ({ ...g, visible: false }))}
                          className="p-0.5 rounded bg-white/85 border border-slate-300 text-slate-600 hover:text-rose-600"
                          title="Hide Set Square"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      {!geometryLocked && (
                        <>
                          <button
                            type="button"
                            onPointerDown={(e) => startRotateDrag(e, tool.x, tool.y + 220)}
                            title="Drag to Rotate Set Square"
                            className="absolute -right-2 top-0 w-4.5 h-4.5 rounded-full bg-blue-600 text-white border-2 border-white shadow flex items-center justify-center cursor-hc-crosshair"
                          >
                            <RotateCw className="w-2.5 h-2.5" />
                          </button>
                          <div
                            onPointerDown={startScaleDrag}
                            title="Drag to Resize Set Square"
                            className="absolute -right-1.5 -bottom-1.5 w-3 h-3 rounded-full bg-white border-2 border-blue-600 shadow cursor-nwse-resize"
                          />
                        </>
                      )}
                    </div>
                  )}

                  {tool.toolKind === 'compass' && (() => {
                    const r = tool.compassRadiusPx || 90;
                    const apexX = r * 0.45;
                    const apexY = -102;
                    const cutCompassArc = (startDeg: number, sweepDeg: number) => {
                      const pts: InkPoint[] = [];
                      const step = sweepDeg >= 120 ? 4 : 2;
                      for (let d = 0; d <= sweepDeg; d += step) {
                        const rad = ((startDeg + d) * Math.PI) / 180;
                        pts.push({
                          x: tool.x + Math.cos(rad) * r,
                          y: tool.y + Math.sin(rad) * r,
                        });
                      }
                      const finalRad = ((startDeg + sweepDeg) * Math.PI) / 180;
                      pts.push({
                        x: tool.x + Math.cos(finalRad) * r,
                        y: tool.y + Math.sin(finalRad) * r,
                      });
                      const clipped = clipStrokeAgainstLockedTools(
                        pts,
                        geometryTools,
                        geometryLocked,
                        'compass'
                      );
                      clipped.forEach((seg, idx) => {
                        if (seg.length === 0) return;
                        props.onAddStroke({
                          id: `cmp-${Date.now().toString(36)}-${idx}`,
                          style: 'pencil',
                          color: props.penColor || '#0F172A',
                          width: 1.8,
                          opacity: 1,
                          points: seg,
                        });
                      });
                    };

                    const startPencilArcSweep = (e: React.PointerEvent) => {
                      e.stopPropagation();
                      const rect = sheetRef.current?.getBoundingClientRect();
                      if (!rect) return;
                      const cx = rect.left + tool.x * zoom;
                      const cy = rect.top + tool.y * zoom;
                      let prevAngle = Math.atan2(e.clientY - cy, e.clientX - cx);
                      let unwrapped = (tool.rotation * Math.PI) / 180;
                      const sweepPts: InkPoint[] = [
                        {
                          x: tool.x + Math.cos(unwrapped) * r,
                          y: tool.y + Math.sin(unwrapped) * r,
                        },
                      ];
                      setCompassArcPreview({ toolId: tool.id, pts: [...sweepPts] });

                      const onMove = (mv: PointerEvent) => {
                        const cur = Math.atan2(mv.clientY - cy, mv.clientX - cx);
                        let delta = cur - prevAngle;
                        while (delta > Math.PI) delta -= Math.PI * 2;
                        while (delta < -Math.PI) delta += Math.PI * 2;
                        prevAngle = cur;
                        if (Math.abs(delta) < 0.002) return;

                        const subSteps = Math.max(1, Math.ceil(Math.abs(delta) / 0.035));
                        for (let s = 1; s <= subSteps; s++) {
                          const a = unwrapped + (delta * s) / subSteps;
                          sweepPts.push({
                            x: tool.x + Math.cos(a) * r,
                            y: tool.y + Math.sin(a) * r,
                          });
                        }
                        unwrapped += delta;
                        const rotDeg = ((unwrapped * 180) / Math.PI) % 360;
                        props.onUpdateGeometryTool(tool.id, (g) => ({
                          ...g,
                          rotation: (rotDeg + 360) % 360,
                        }));
                        setCompassArcPreview({ toolId: tool.id, pts: [...sweepPts] });
                      };

                      const onUp = () => {
                        window.removeEventListener('pointermove', onMove);
                        window.removeEventListener('pointerup', onUp);
                        setCompassArcPreview(null);
                        if (sweepPts.length > 1) {
                          const clipped = clipStrokeAgainstLockedTools(
                            sweepPts,
                            geometryTools,
                            geometryLocked,
                            'compass'
                          );
                          clipped.forEach((seg, idx) => {
                            if (seg.length < 2) return;
                            props.onAddStroke({
                              id: `cmp-arc-${Date.now().toString(36)}-${idx}`,
                              style: 'pencil',
                              color: props.penColor || '#0F172A',
                              width: 1.8,
                              opacity: 1,
                              points: seg,
                            });
                          });
                        }
                      };
                      window.addEventListener('pointermove', onMove);
                      window.addEventListener('pointerup', onUp);
                    };

                    return (
                      <div className="relative">
                        {/* Un-rotated Floating Compass Control Bar */}
                        <div
                          onPointerDown={(e) => e.stopPropagation()}
                          className="absolute -top-36 -left-14 px-2 py-1 rounded-lg bg-slate-900 text-white shadow-xl flex items-center gap-1 text-[11px] whitespace-nowrap z-20"
                        >
                          <button
                            type="button"
                            disabled={geometryLocked}
                            onClick={() =>
                              props.onUpdateGeometryTool(tool.id, (g) => ({
                                ...g,
                                compassRadiusPx: Math.max(20, (g.compassRadiusPx || 90) - 8),
                              }))
                            }
                            className="p-0.5 rounded hover:bg-slate-700 disabled:opacity-40"
                            title="Decrease Radius"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-mono text-[11px]">r={cmRadius}cm</span>
                          <button
                            type="button"
                            disabled={geometryLocked}
                            onClick={() =>
                              props.onUpdateGeometryTool(tool.id, (g) => ({
                                ...g,
                                compassRadiusPx: Math.min(260, (g.compassRadiusPx || 90) + 8),
                              }))
                            }
                            className="p-0.5 rounded hover:bg-slate-700 disabled:opacity-40"
                            title="Increase Radius"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <div className="w-px h-3.5 bg-slate-700" />
                          <button
                            type="button"
                            disabled={geometryLocked}
                            onClick={() => setCompassPickCenterId((id) => (id === tool.id ? null : tool.id))}
                            className={`px-2 py-0.5 rounded font-medium disabled:opacity-40 ${
                              compassPickCenterId === tool.id ? 'bg-amber-500 text-slate-950' : 'bg-slate-700 hover:bg-slate-600'
                            }`}
                          >
                            {compassPickCenterId === tool.id ? 'Click Sheet...' : 'Set Center'}
                          </button>
                          <button
                            type="button"
                            onClick={() => cutCompassArc(tool.rotation - 15, 30)}
                            className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                            title="Cut 30° Construction Arc"
                          >
                            ◠ Arc
                          </button>
                          <button
                            type="button"
                            onClick={() => cutCompassArc(0, 360)}
                            className="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                            title="Draw Full 360° Circle"
                          >
                            360°
                          </button>
                          <button
                            type="button"
                            onClick={props.onToggleGeometryLock}
                            className="p-0.5 rounded hover:bg-slate-700"
                            title="Toggle Geometry Lock"
                          >
                            {geometryLocked ? <Lock className="w-3 h-3 text-rose-400" /> : <Unlock className="w-3 h-3" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => props.onUpdateGeometryTool(tool.id, (g) => ({ ...g, visible: false }))}
                            className="p-0.5 rounded hover:bg-rose-600/30 text-rose-400"
                            title="Hide Compass"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Rotatable Compass Arms SVG around Needle Pivot (0, 0) */}
                        <div
                          style={{
                            transform: `rotate(${tool.rotation}deg) scale(${tool.scale})`,
                            transformOrigin: '0 0',
                          }}
                        >
                          <svg width={180} height={140} className="overflow-visible">
                            {/* Dashed preview orbit & red dashed radius line */}
                            <circle
                              cx={0}
                              cy={0}
                              r={r}
                              fill="none"
                              stroke="#3B82F6"
                              strokeWidth={1.1}
                              strokeDasharray="4 4"
                              opacity={0.75}
                            />
                            <line x1={0} y1={0} x2={r} y2={0} stroke="#EF4444" strokeWidth={1.2} strokeDasharray="3 3" />
                            {/* Hinged legs */}
                            <line x1={apexX} y1={apexY - 14} x2={apexX} y2={apexY} stroke="#1E293B" strokeWidth={4} strokeLinecap="round" />
                            <line x1={0} y1={0} x2={apexX} y2={apexY} stroke="#334155" strokeWidth={4.5} strokeLinecap="round" />
                            <line x1={r} y1={0} x2={apexX} y2={apexY} stroke="#2563EB" strokeWidth={4.5} strokeLinecap="round" />
                            <circle cx={apexX} cy={apexY} r={7} fill="#0F172A" stroke="#94A3B8" strokeWidth={1.5} />
                            <circle cx={0} cy={0} r={4.5} fill="#DC2626" stroke="#FFFFFF" strokeWidth={1.2} />
                            <text x={r / 2} y={14} fontSize={10} textAnchor="middle" fontFamily="monospace" fill="#DC2626" fontWeight={600}>
                              r={cmRadius}cm
                            </text>
                            {/* Interactive Pencil Tip Drag Handle (Sweeps Smooth Small/Full Arcs) */}
                            <g
                              onPointerDown={startPencilArcSweep}
                              className="cursor-hc-crosshair"
                            >
                              <circle cx={r} cy={0} r={14} fill="transparent" />
                              <circle cx={r} cy={0} r={8.5} fill="#2563EB" stroke="#FFFFFF" strokeWidth={1.8} />
                              <text x={r} y={3.5} fontSize={10} textAnchor="middle" fill="#FFFFFF" fontWeight={700}>
                                ✎
                              </text>
                            </g>
                          </svg>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              );
            })}
        </div>

        {/* Layer 9: Live Collaborator Cursors Overlay (z: 310) */}
        <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 310 }}>
          {props.remoteCursors.map((rc) => (
            <div
              key={rc.name}
              style={{ left: rc.x, top: rc.y }}
              className="absolute -translate-x-1 -translate-y-1 flex items-center gap-1"
            >
              <span className="w-2.5 h-2.5 rounded-full border border-white" style={{ backgroundColor: rc.color }} />
              <span className="px-1.5 py-0.5 rounded text-[10px] text-white font-medium" style={{ backgroundColor: rc.color }}>
                {rc.name}
              </span>
            </div>
          ))}
        </div>
        </div>
      </div>
    </div>
  );
};
