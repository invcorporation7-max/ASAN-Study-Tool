import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Compass,
  Crosshair,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FileDown,
  FileText,
  FileUp,
  Hand,
  ImagePlus,
  Layers,
  Link2,
  Lock,
  MousePointer2,
  PanelRightClose,
  PanelRightOpen,
  PenTool,
  Plus,
  Printer,
  Redo2,
  Share2,
  Shapes,
  Table2,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useSuperNav } from '../context/SuperNavContext';
import { uploadWorkspaceVaultFile } from '../lib/api';
import type { NavSection } from '../types';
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

  if (page.template === 'ruled' || page.template === 'single-line') {
    for (let y = 78; y < A4_HEIGHT - 24; y += spacing) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(A4_WIDTH, y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, 76);
    ctx.lineTo(A4_WIDTH, 76);
    ctx.stroke();
  } else if (page.template === 'four-line') {
    for (let y = 78; y < A4_HEIGHT - 36; y += spacing * 2) {
      [0, spacing * 0.38, spacing * 0.85, spacing * 1.25].forEach((off, idx) => {
        ctx.strokeStyle = idx === 1 || idx === 2 ? '#FCA5A5' : lineColor;
        ctx.beginPath();
        ctx.moveTo(0, y + off);
        ctx.lineTo(A4_WIDTH, y + off);
        ctx.stroke();
      });
    }
  } else if (page.template === 'checkline' || page.template === 'graph') {
    const step = page.template === 'graph' ? Math.max(14, Math.round(spacing * 0.65)) : spacing;
    for (let x = step; x < A4_WIDTH; x += step) {
      ctx.lineWidth = page.template === 'graph' && (x / step) % 5 === 0 ? 1.25 : 0.6;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, A4_HEIGHT);
      ctx.stroke();
    }
    for (let y = step; y < A4_HEIGHT; y += step) {
      ctx.lineWidth = page.template === 'graph' && (y / step) % 5 === 0 ? 1.25 : 0.6;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(A4_WIDTH, y);
      ctx.stroke();
    }
  } else if (page.template === 'isometric') {
    const dx = spacing;
    const dy = spacing * 0.866;
    for (let r = 0; r * dy < A4_HEIGHT; r++) {
      const xOff = r % 2 === 0 ? 0 : dx / 2;
      for (let x = 20 + xOff; x < A4_WIDTH - 20; x += dx) {
        ctx.beginPath();
        ctx.arc(x, 24 + r * dy, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  if (page.showMargin && page.template !== 'blank' && page.template !== 'interleaf') {
    ctx.strokeStyle = '#F87171';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(74, 0);
    ctx.lineTo(74, A4_HEIGHT);
    ctx.stroke();
  }
}

function drawInkCanvas(
  canvas: HTMLCanvasElement,
  strokes: InkStroke[],
  tools: GeometryToolInstance[],
  geometryLocked: boolean
) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = A4_WIDTH * dpr;
  canvas.height = A4_HEIGHT * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, A4_WIDTH, A4_HEIGHT);

  for (const stroke of strokes) {
    const segments = clipStrokeAgainstLockedTools(stroke.points, tools, geometryLocked);
    for (const seg of segments) {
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
    const mx = (ax + bx) / 2;
    return `M ${ax} ${ay} L ${mx} ${ay} L ${mx} ${by} L ${bx} ${by}`;
  }
  if (kind === 'spring') {
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const px = -uy * 8;
    const py = ux * 8;
    const n = Math.max(4, coils || 7);
    const pts: string[] = [`M ${ax} ${ay}`];
    for (let i = 1; i < n; i++) {
      const f = i / n;
      const side = i % 2 === 0 ? 1 : -1;
      pts.push(`L ${(ax + dx * f + px * side).toFixed(1)} ${(ay + dy * f + py * side).toFixed(1)}`);
    }
    pts.push(`L ${bx} ${by}`);
    return pts.join(' ');
  }
  if (kind === 'string' && isSlack) {
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2 + 24;
    return `M ${ax} ${ay} Q ${mx} ${my} ${bx} ${by}`;
  }
  return `M ${ax} ${ay} L ${bx} ${by}`;
}

export const WhiteboardsView: React.FC<{
  userKey?: string;
  displayName?: string;
  isSignedIn?: boolean;
  onNavigate?: (section: NavSection) => void;
}> = ({ displayName: propDisplayName, isSignedIn = false }) => {
  const { getActiveSubView, setAppSubView } = useSuperNav();
  const modeRaw = getActiveSubView('whiteboards') as StudioModeTab;
  const activeMode: StudioModeTab = ['ink', 'geometry', 'shapes', 'tables', 'insert', 'paper'].includes(
    modeRaw
  )
    ? modeRaw
    : 'ink';
  const setMode = (m: StudioModeTab) => setAppSubView('whiteboards', m);

  const initialRoomId = useMemo(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const r = sp.get('room');
      if (r && r.trim()) return r.trim().slice(0, 64);
    }
    return 'asan-studio-room';
  }, []);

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
  const [leftTool, setLeftTool] = useState<LeftTool>('pen');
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

  // Laser state
  const [laserPts, setLaserPts] = useState<{ pageId: string; x: number; y: number; ts: number }[]>([]);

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

  const undo = () => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const last = past[past.length - 1];
      setHistoryFuture((f) => [state, ...f]);
      setState(last);
      return past.slice(0, -1);
    });
  };

  const redo = () => {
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
    if (isRemoteUpdateRef.current) {
      isRemoteUpdateRef.current = false;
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
        await fetch(`/api/whiteboard/rooms/${encodeURIComponent(state.roomId)}/snapshot`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: state.title, state, senderId: clientIdRef.current }),
        });
        window.localStorage.removeItem(`asan_paper_offline_queue_v1_${state.roomId}`);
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
  }, [state]);

  // Flush offline queue on reconnect & load initial room snapshot
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/whiteboard/rooms/${encodeURIComponent(state.roomId)}`);
        if (res.ok) {
          const data = (await res.json()) as { exists?: boolean; state?: WhiteboardState };
          if (!cancelled && data.exists && data.state && Array.isArray(data.state.pages)) {
            isRemoteUpdateRef.current = true;
            setState(data.state);
          }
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
          await fetch(`/api/whiteboard/rooms/${encodeURIComponent(state.roomId)}/snapshot`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: parsed.title || 'Untitled Notebook',
              state: parsed.state,
              senderId: clientIdRef.current,
            }),
          });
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
    const out = document.createElement('canvas');
    out.width = A4_WIDTH * 1.5;
    out.height = A4_HEIGHT * 1.5;
    const ctx = out.getContext('2d')!;
    ctx.scale(1.5, 1.5);

    const bgC = document.createElement('canvas');
    drawPaperTemplate(bgC, page);
    ctx.drawImage(bgC, 0, 0, A4_WIDTH, A4_HEIGHT);

    // Elements boxes & labels cleanly rasterized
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
    drawInkCanvas(inkC, page.strokes, state.geometryTools, state.geometryLocked);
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
          <img src="/icon.svg" alt="ASAN Paper" className="w-6 h-6 shrink-0" />
          <span className="font-semibold text-sm tracking-tight hidden sm:inline">ASAN Paper</span>
          <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">/</span>
          <input
            value={state.title}
            onChange={(e) => commitState((prev) => ({ ...prev, title: e.target.value }), false)}
            className="px-2 py-1 rounded-md border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-blue-500 bg-transparent text-xs sm:text-sm font-medium outline-none w-36 sm:w-48 truncate"
          />
        </div>

        {/* 2. CENTER ZONE (6 Studio Mode Tabs) */}
        <div className="hidden lg:flex items-center gap-1 overflow-x-auto">
          {(
            [
              ['ink', 'Ink & Pen'],
              ['geometry', 'Geometry Box'],
              ['shapes', 'Shapes & Lab'],
              ['tables', 'Tables & Graphs'],
              ['insert', 'Insert & Printout'],
              ['paper', 'Paper'],
            ] as [StudioModeTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                activeMode === id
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

      {/* B. CONTEXTUAL RIBBON BAR (h-12) */}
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
        <main className="flex-1 overflow-auto p-6 sm:p-10 relative flex justify-center items-start whiteboard-print-root">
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
                liveMotion={state.liveMotion}
                vhStrings={state.vhStrings}
                selectedElementId={pg.id === activePage.id ? selectedElementId : null}
                selectedConnectorId={pg.id === activePage.id ? selectedConnectorId : null}
                pendingPort={pendingPort?.pageId === pg.id ? pendingPort : null}
                connectCursor={connectCursor}
                remoteCursors={Object.values(remoteCursors).filter((c) => !c.pageId || c.pageId === pg.id)}
                onFocusPage={() => commitState((prev) => ({ ...prev, activePageId: pg.id }), false)}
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
                onResizeElement={(elId, nw, nh) => {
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
                                return { ...e, width: finalW, height: finalH };
                              }),
                            }
                          : p
                      ),
                    }),
                    false
                  );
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
                              rotation: (g.rotation + (rotDelta || 0)) % 360,
                            }
                          : g
                      ),
                    }),
                    false
                  );
                }}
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
                if (idx > 0) commitState((p) => ({ ...p, activePageId: p.pages[idx - 1].id }), false);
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
                  commitState((p) => ({ ...p, activePageId: p.pages[idx + 1].id }), false);
                }
              }}
              className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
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
                onClick={() => commitState((p) => ({ ...p, traversal: tr }), false)}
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
                    return (
                      <div className="space-y-3">
                        <div className="font-semibold text-sm">{selectedElement.title}</div>
                        {readout && (
                          <div className="p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 font-mono text-[11px] text-blue-800 dark:text-blue-200">
                            {readout}
                          </div>
                        )}
                        {def?.controls && def.controls.length > 0 && (
                          <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                            <div className="font-semibold text-[11px] uppercase text-slate-500">
                              Editable Setup Controls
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

                        <div className="grid grid-cols-2 gap-2">
                          <label className="block">
                            Outline
                            <input
                              type="color"
                              value={selectedElement.strokeColor}
                              onChange={(e) =>
                                updateSelectedElement((el) =>
                                  el.kind === 'shape' ? { ...el, strokeColor: e.target.value } : el
                                )
                              }
                              className="w-full h-7 mt-1"
                            />
                          </label>
                          <label className="block font-mono">
                            Rotation ({selectedElement.rotation}°)
                            <input
                              type="range"
                              min={0}
                              max={360}
                              value={selectedElement.rotation}
                              onChange={(e) =>
                                updateSelectedElement((el) => ({ ...el, rotation: Number(e.target.value) }))
                              }
                              className="w-full mt-2"
                            />
                          </label>
                        </div>

                        {def?.ports && (
                          <button
                            type="button"
                            onClick={() => setLeftTool('connect')}
                            className="w-full py-1.5 rounded-lg border border-blue-300 dark:border-blue-800 text-blue-600 font-medium"
                          >
                            Connect Terminals / Strings
                          </button>
                        )}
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
                    <div className="space-y-2">
                      <div className="font-semibold">{selectedElement.title}</div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedElement((el) =>
                              el.kind === 'table'
                                ? { ...el, rows: [...el.rows, new Array(el.headers.length).fill('0')] }
                                : el
                            )
                          }
                          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700"
                        >
                          + Row
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const pts = selectedElement.rows
                              .map((r) => ({ x: Number(r[1] ?? r[0]), y: Number(r[2] ?? r[1]) }))
                              .filter((pt) => Number.isFinite(pt.x) && Number.isFinite(pt.y));
                            insertGraphPreset('bestfit', pts);
                          }}
                          className="px-2 py-1 rounded bg-blue-600 text-white font-medium"
                        >
                          Plot Table as Graph
                        </button>
                      </div>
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
                        {fit && (
                          <div className="p-2 rounded bg-emerald-50 dark:bg-emerald-950/30 font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                            Best-Fit: y = {fit.m.toFixed(3)}x + {fit.c.toFixed(3)} · R² = {fit.r2.toFixed(4)}
                          </div>
                        )}
                        <label className="flex items-center gap-2">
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
                        {selectedElement.equations.map((fn, idx) => (
                          <div key={fn.id} className="flex gap-1">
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
                              className="flex-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 font-mono"
                            />
                            <button
                              type="button"
                              onClick={() => insertCurvePathPreset(`y = ${fn.equation}`)}
                              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700"
                              title="Convert to Curve Path"
                            >
                              →Path
                            </button>
                          </div>
                        ))}
                      </div>
                    );
                  })()}

                  {selectedElement?.kind === 'curve-path' && (
                    <div className="space-y-2">
                      <div className="font-semibold">Curve Path</div>
                      <label className="block">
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
                          className="w-full mt-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 font-mono"
                        />
                      </label>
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
                    <div className="space-y-2">
                      <div className="font-semibold">Image / Printout</div>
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
                      <div className="space-y-3">
                        <div className="font-semibold">Connector ({selectedConnector.kind})</div>
                        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 font-mono text-[11px] space-y-1">
                          <div>
                            L = {curLen}px · L₀ = {selectedConnector.restLength}px · ΔL = {deltaL}px
                          </div>
                          <div className="text-blue-600">
                            {deltaL < 0 && selectedConnector.allowSlack
                              ? 'Slack / Sagging'
                              : `Taut · Force F = k·|ΔL| = ${force} N`}
                          </div>
                        </div>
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
                <div className="space-y-1.5">
                  {activePage.elements.map((el, idx) => (
                    <div
                      key={el.id}
                      onClick={() => {
                        setSelectedElementId(el.id);
                        setSelectedConnectorId(null);
                      }}
                      className={`p-2 rounded-lg border flex items-center justify-between gap-1.5 cursor-pointer ${
                        selectedElementId === el.id
                          ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/20'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <span className="truncate font-medium">
                        {el.kind === 'shape'
                          ? el.title
                          : el.kind === 'table'
                            ? el.title
                            : el.kind === 'graph'
                              ? el.title
                              : el.kind === 'curve-path'
                                ? el.name
                                : el.kind}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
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
                          className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono"
                        >
                          {el.renderLayer === 'over-ink' ? 'Over' : 'Under'}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateActivePage((p) => ({
                              ...p,
                              elements: p.elements.map((item) =>
                                item.id === el.id ? { ...item, visible: !item.visible } : item
                              ),
                            }));
                          }}
                        >
                          {el.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (idx < activePage.elements.length - 1) {
                              updateActivePage((p) => {
                                const next = [...p.elements];
                                [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                                return { ...p, elements: next };
                              });
                            }
                          }}
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (idx > 0) {
                              updateActivePage((p) => {
                                const next = [...p.elements];
                                [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                return { ...p, elements: next };
                              });
                            }
                          }}
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateActivePage((p) => ({
                              ...p,
                              elements: p.elements.filter((item) => item.id !== el.id),
                            }));
                          }}
                          className="text-rose-600"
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
                        const np = createBlankPage('ruled', activePage.tint);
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
                  <div className="space-y-2">
                    {state.pages.map((pg, idx) => (
                      <div
                        key={pg.id}
                        onClick={() => commitState((p) => ({ ...p, activePageId: pg.id }), false)}
                        className={`p-2.5 rounded-lg border cursor-pointer flex items-center justify-between ${
                          pg.id === activePage.id
                            ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/20'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div>
                          <div className="font-semibold">
                            Page {idx + 1} · {pg.template}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {pg.elements.length} items · {pg.strokes.length} strokes
                          </div>
                        </div>
                        {state.pages.length > 1 && (
                          <button
                            type="button"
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
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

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
        onJoinRoom={(nextRoom) => commitState((p) => ({ ...p, roomId: nextRoom }), false)}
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
    </div>
  );
};

// ============================================================================
// SINGLE A4 PAGE 9-LAYER INTERACTIVE CANVAS COMPONENT
// ============================================================================
const A4SheetCanvas: React.FC<{
  page: WhiteboardPage;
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
  onResizeElement: (id: string, w: number, h: number) => void;
  onDropPreset: (presetId: string, x: number, y: number) => void;
  onDropExternalFile: (file: File) => void;
  onStartOrFinishPort: (elId: string, portId: string, x: number, y: number) => void;
  onUpdateConnectCursor: (x: number, y: number) => void;
  onMoveGeometryTool: (toolId: string, dx: number, dy: number, rotDelta?: number) => void;
  onCreateTextAt: (x: number, y: number) => void;
  onCursorMove: (x: number, y: number) => void;
}> = (props) => {
  const { page, zoom, leftTool, geometryTools, geometryLocked, geometryGuides } = props;
  const paperCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [liveStroke, setLiveStroke] = useState<InkPoint[] | null>(null);

  useEffect(() => {
    if (paperCanvasRef.current) drawPaperTemplate(paperCanvasRef.current, page);
  }, [page.template, page.tint, page.bgColor, page.lineColor, page.spacing, page.showMargin]);

  useEffect(() => {
    if (!inkCanvasRef.current) return;
    const strokes = liveStroke
      ? [
          ...page.strokes,
          {
            id: 'live',
            style: props.penStyle === 'laser' ? 'ballpoint' : props.penStyle,
            color: props.penColor,
            width: props.penWidth,
            opacity: props.penOpacity,
            points: liveStroke,
          } as InkStroke,
        ]
      : page.strokes;
    drawInkCanvas(inkCanvasRef.current, strokes, geometryTools, geometryLocked);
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
    if (e.target !== sheetRef.current && e.target !== inkCanvasRef.current) return;
    const raw = toPaperCoords(e.clientX, e.clientY);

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
      const snapped = snapPointToGeometryEdges(raw, geometryTools, geometryGuides);
      setLiveStroke([snapped]);
      return;
    }
    props.onSelectElement(null);
    props.onSelectConnector(null);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const raw = toPaperCoords(e.clientX, e.clientY);
    props.onCursorMove(raw.x, raw.y);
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
      const snapped = snapPointToGeometryEdges(raw, geometryTools, geometryGuides);
      setLiveStroke((prev) => (prev ? [...prev, snapped] : [snapped]));
    }
  };

  const handlePointerUp = () => {
    if ((leftTool === 'laser' || props.penStyle === 'laser') && props.laserBehavior === 'hold') {
      props.onLaserPoint(0, 0, true);
    }
    if (liveStroke && liveStroke.length > 0) {
      props.onAddStroke({
        id: `stk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        style: props.penStyle === 'laser' ? 'ballpoint' : props.penStyle,
        color: props.penColor,
        width: props.penWidth,
        opacity: props.penOpacity,
        points: liveStroke,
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
    <div
      style={{ width: A4_WIDTH * zoom, height: A4_HEIGHT * zoom }}
      className={`relative shrink-0 shadow-md transition-shadow whiteboard-a4-sheet ${
        props.isActive ? 'ring-2 ring-blue-500/60' : ''
      }`}
    >
      <div
        ref={sheetRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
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
        className="relative overflow-hidden bg-white"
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
              }}
              onPointerDown={(e) => {
                if (leftTool === 'pen' || leftTool === 'laser') return;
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
              className={`group cursor-move ${selected ? 'ring-2 ring-blue-600 rounded' : ''}`}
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

              {selected && !el.locked && (
                <div
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    let sx = e.clientX;
                    let sy = e.clientY;
                    const startW = el.width;
                    const startH = el.height;
                    const onMv = (mv: PointerEvent) => {
                      props.onResizeElement(
                        el.id,
                        startW + (mv.clientX - sx) / zoom,
                        startH + (mv.clientY - sy) / zoom
                      );
                    };
                    const onUp = () => {
                      window.removeEventListener('pointermove', onMv);
                      window.removeEventListener('pointerup', onUp);
                    };
                    window.addEventListener('pointermove', onMv);
                    window.addEventListener('pointerup', onUp);
                  }}
                  className="absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 rounded-full bg-blue-600 border-2 border-white cursor-nwse-resize"
                />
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
            return (
              <g key={c.id} className="pointer-events-auto cursor-pointer" onClick={() => props.onSelectConnector(c.id)}>
                <path d={d} fill="none" stroke="transparent" strokeWidth={12} />
                <path
                  d={d}
                  fill="none"
                  stroke={isSel ? '#2563EB' : c.color}
                  strokeWidth={c.strokeWidth + (isSel ? 1 : 0)}
                />
                {c.label && (
                  <text
                    x={(pa.x + pb.x) / 2 + 8}
                    y={(pa.y + pb.y) / 2}
                    fontSize={11}
                    fontFamily="monospace"
                    fill="#0F172A"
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
                    className={`pointer-events-auto absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow ${
                      isStart ? 'bg-emerald-500 scale-125' : 'bg-blue-600 hover:bg-emerald-500 hover:scale-125'
                    }`}
                  />
                );
              })
            )}
          </div>
        )}

        {/* Layer 7: Ephemeral Laser Overlay (z: 280) */}
        {props.laserPts.length > 0 && (
          <svg width={A4_WIDTH} height={A4_HEIGHT} className="absolute inset-0 pointer-events-none" style={{ zIndex: 280 }}>
            <polyline
              points={props.laserPts.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke={props.laserColor}
              strokeWidth={4}
              strokeLinecap="round"
              opacity={props.laserBehavior === 'hold' ? 0.35 : 0.85}
            />
          </svg>
        )}

        {/* Layer 8: Virtual Geometry Box Overlay (z: 290) */}
        <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 290 }}>
          {geometryTools
            .filter((t) => t.visible)
            .map((tool) => (
              <div
                key={tool.id}
                style={{
                  position: 'absolute',
                  left: tool.x,
                  top: tool.y,
                  transform: `rotate(${tool.rotation}deg) scale(${tool.scale})`,
                  transformOrigin: 'top left',
                }}
                onPointerDown={(e) => {
                  if (geometryLocked) return;
                  e.stopPropagation();
                  let lx = e.clientX;
                  let ly = e.clientY;
                  const onMove = (mv: PointerEvent) => {
                    props.onMoveGeometryTool(tool.id, (mv.clientX - lx) / zoom, (mv.clientY - ly) / zoom);
                    lx = mv.clientX;
                    ly = mv.clientY;
                  };
                  const onUp = () => {
                    window.removeEventListener('pointermove', onMove);
                    window.removeEventListener('pointerup', onUp);
                  };
                  window.addEventListener('pointermove', onMove);
                  window.addEventListener('pointerup', onUp);
                }}
                className={`pointer-events-auto ${geometryLocked ? 'cursor-not-allowed' : 'cursor-grab'}`}
              >
                {tool.toolKind === 'ruler-15' && (
                  <svg width={360} height={58}>
                    <rect x={0} y={0} width={360} height={58} rx={4} fill="rgba(226,232,240,0.82)" stroke="#334155" strokeWidth={1.5} />
                    {Array.from({ length: 31 }, (_, i) => (
                      <line key={i} x1={12 + i * 11} y1={0} x2={12 + i * 11} y2={i % 2 === 0 ? 16 : 9} stroke="#0F172A" strokeWidth={1} />
                    ))}
                    <text x={180} y={38} fontSize={10} textAnchor="middle" fontFamily="monospace" fill="#0F172A">
                      Scale 15cm {geometryLocked ? '🔒' : ''}
                    </text>
                  </svg>
                )}
                {tool.toolKind === 'protractor' && (
                  <svg width={220} height={114}>
                    <path d="M 0 110 A 110 110 0 0 1 220 110 Z" fill="rgba(226,232,240,0.78)" stroke="#334155" strokeWidth={1.5} />
                    <line x1={102} y1={110} x2={118} y2={110} stroke="#DC2626" strokeWidth={1.4} />
                    <line x1={110} y1={102} x2={110} y2={114} stroke="#DC2626" strokeWidth={1.4} />
                  </svg>
                )}
                {tool.toolKind === 'set-square-45' && (
                  <svg width={190} height={190}>
                    <polygon points="0,0 0,190 190,190" fill="rgba(226,232,240,0.78)" stroke="#334155" strokeWidth={1.5} />
                    <polygon points="34,66 34,158 126,158" fill="rgba(255,255,255,0.45)" stroke="#64748B" />
                  </svg>
                )}
                {tool.toolKind === 'set-square-30' && (
                  <svg width={130} height={220}>
                    <polygon points="0,0 0,220 127,220" fill="rgba(226,232,240,0.78)" stroke="#334155" strokeWidth={1.5} />
                    <polygon points="24,74 24,190 90,190" fill="rgba(255,255,255,0.45)" stroke="#64748B" />
                  </svg>
                )}
                {tool.toolKind === 'compass' && (() => {
                  const r = tool.compassRadiusPx || 90;
                  return (
                    <div className="relative">
                      <svg width={140} height={120} className="overflow-visible">
                        <line x1={0} y1={0} x2={4} y2={-95} stroke="#1E293B" strokeWidth={4} />
                        <line x1={r} y1={0} x2={4} y2={-95} stroke="#2563EB" strokeWidth={4} />
                        <circle cx={4} cy={-95} r={7} fill="#0F172A" />
                        <text x={r / 2} y={-28} fontSize={10} fontFamily="monospace" fill="#0F172A">
                          r={(r / 22).toFixed(1)}cm
                        </text>
                      </svg>
                      {!geometryLocked && (
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={() => {
                            // Draw 360-degree true circular arc directly onto Ink canvas (passes through Locked Barrier clip filter!)
                            const pts: InkPoint[] = [];
                            for (let a = 0; a <= 360; a += 6) {
                              pts.push({
                                x: tool.x + Math.cos((a * Math.PI) / 180) * r,
                                y: tool.y + Math.sin((a * Math.PI) / 180) * r,
                              });
                            }
                            props.onAddStroke({
                              id: `cmp-${Date.now()}`,
                              style: 'pencil',
                              color: '#0F172A',
                              width: 2,
                              opacity: 1,
                              points: pts,
                            });
                          }}
                          className="px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] font-semibold"
                        >
                          Sweep Arc
                        </button>
                      )}
                    </div>
                  );
                })()}
                {!geometryLocked && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => props.onMoveGeometryTool(tool.id, 0, 0, 15)}
                    className="mt-1 px-1.5 py-0.5 rounded bg-slate-900/80 text-white text-[10px] font-mono"
                    title="Rotate +15°"
                  >
                    +15°
                  </button>
                )}
              </div>
            ))}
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
  );
};
