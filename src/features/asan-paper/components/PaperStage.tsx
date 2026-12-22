import React, { useEffect, useRef, useState } from 'react';
import { Lock, Move, Move3d, RotateCcw, RotateCw, Trash2, Unlock, Layers } from 'lucide-react';
import type {
  ActiveTool,
  BoardElement,
  CollaboratorPresence,
  ConnectorElement,
  ConnectorKind,
  DiagramFrameElement,
  GeometryToolState,
  GraphElement,
  ImageElement,
  LaserMode,
  LaserTrail,
  PageData,
  PageViewMode,
  PenType,
  ShapeElement,
  Stroke,
  StrokePoint,
  TableElement,
  TextElement,
  WritingBoxState,
} from '../types/board';
import { renderPaperToCanvas, snapPointToPaperGrid } from '../utils/paperRenderer';
import {
  buildMagneticDotPolyline,
  drawStroke,
  eraseStrokesAtPoint,
  getPenBarrierPadding,
  smoothAndAutoDetectStroke,
  snapPointToGeometryTools,
  splitStrokePointsAroundLockedTools,
} from '../utils/inkRenderer';
import { getAllPortsWorld, getPortWorldPos } from '../utils/connectorPorts';
import { getConnectorWireGeometry } from '../utils/wireRouter';
import {
  createMechanicsDragSession,
  solveMechanicsDrag,
  type MechanicsDragSession,
} from '../utils/mechanicsPhysics';
import { strokeToCurvePathPoints } from '../utils/curvePathEngine';
import { DEFAULT_SOLID_ANGLES, isSolid3DShape } from '../utils/solid3DEngine';
import { isGraph3DType } from '../utils/graph3DEngine';
import {
  computePendulumUpdateFromDrag,
  computePhaseFromPhasorDrag,
  isPhasorShapeId,
} from '../utils/phasorSync';
import { DiagramSvgRenderer } from './DiagramSvgRenderer';
import { DiagramFrameView } from './DiagramFrameView';
import { TableElementView } from './TableElementView';
import { GraphElementView } from './GraphElementView';
import { ImageElementView } from './ImageElementView';
import { CurvePathElementView } from './CurvePathElementView';
import { VirtualGeometryOverlay } from './VirtualGeometryOverlay';
import { WritingBoxOverlay } from './WritingBoxOverlay';

interface PageSheetProps {
  page: PageData;
  pageIndex: number;
  totalPages: number;
  boardTitle: string;
  isActivePage: boolean;
  zoom: number;
  readOnly: boolean;
  activeTool: ActiveTool;
  penType: PenType;
  inkColor: string;
  inkWidth: number;
  inkOpacity: number;
  autoSmoothInk: boolean;
  eraserWidth: number;
  laserColor: string;
  laserMode: LaserMode;
  connectKind: ConnectorKind;
  pickPathMode: boolean;
  selectedIds: string[];
  selectedTableCell: { row: number; col: number } | null;
  cropModeId: string | null;
  geometryTools: GeometryToolState;
  setCenterMode: boolean;
  showWritingBox: boolean;
  writingBox: WritingBoxState;
  padConnected: boolean;
  remoteUsers: CollaboratorPresence[];
  remoteLasers: LaserTrail[];
  liveCompanionStroke: Stroke | null;
  onActivatePage: () => void;
  onSelectIds: (ids: string[]) => void;
  onSelectTableCell: (cell: { row: number; col: number } | null) => void;
  onBeginManualHistory: () => void;
  onAddStroke: (stroke: Stroke) => void;
  onReplaceStrokes: (strokes: Stroke[]) => void;
  onUpsertElement: (el: BoardElement, withAutoHistory?: string) => void;
  onDeleteElement: (id: string) => void;
  onConvertStrokeToPath: (points: { x: number; y: number }[]) => void;
  onChangeGeometryTools: (g: GeometryToolState) => void;
  onCancelSetCenter: () => void;
  onChangeWritingBox: (box: WritingBoxState) => void;
  onCloseWritingBox: () => void;
  onCursorMove: (cursor: { x: number; y: number } | null) => void;
  onLaserDraw: (trail: LaserTrail) => void;
  onEditDiagramFrame?: (frame: DiagramFrameElement) => void;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
}

const PageSheet: React.FC<PageSheetProps> = (props) => {
  const { page, pageIndex, totalPages, boardTitle, zoom, activeTool, readOnly } = props;
  const paperCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const laserCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [activeStroke, setActiveStroke] = useState<Stroke | null>(null);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const [snapGuide, setSnapGuide] = useState<{ x: number; y: number; readout?: string } | null>(null);
  const [anchorRing, setAnchorRing] = useState<{ x: number; y: number; label?: string } | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [connectStart, setConnectStart] = useState<{
    elId?: string;
    portId?: string;
    x: number;
    y: number;
  } | null>(null);
  const [connectHover, setConnectHover] = useState<{ x: number; y: number } | null>(null);
  const [mechBadge, setMechBadge] = useState<string | null>(null);
  const [orbitActiveId, setOrbitActiveId] = useState<string | null>(null);
  const [orbitBadge, setOrbitBadge] = useState<string | null>(null);
  const [dragSyncActiveId, setDragSyncActiveId] = useState<string | null>(null);
  const [dragSyncBadge, setDragSyncBadge] = useState<string | null>(null);

  const localLasersRef = useRef<LaserTrail[]>([]);
  const activeLaserRef = useRef<LaserTrail | null>(null);
  const activeTouchCountRef = useRef(0);
  const panPrevRef = useRef<{ x: number; y: number } | null>(null);

  // Layer 1: Render Paper Canvas
  useEffect(() => {
    const c = paperCanvasRef.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(page.width * dpr);
    c.height = Math.round(page.height * dpr);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    renderPaperToCanvas(ctx, page, pageIndex, totalPages, boardTitle);
    ctx.restore();
  }, [page, pageIndex, totalPages, boardTitle]);

  // Layer 3: Render Ink Canvas
  useEffect(() => {
    const c = inkCanvasRef.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(page.width * dpr);
    c.height = Math.round(page.height * dpr);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    for (const s of page.strokes) drawStroke(ctx, s);
    if (activeStroke) drawStroke(ctx, activeStroke);
    if (props.liveCompanionStroke) drawStroke(ctx, props.liveCompanionStroke);
    ctx.restore();
  }, [page.width, page.height, page.strokes, activeStroke, props.liveCompanionStroke]);

  // Layer 6: Laser 60fps loop
  useEffect(() => {
    let raf = 0;
    const render = () => {
      const c = laserCanvasRef.current;
      if (c) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        if (c.width !== Math.round(page.width * dpr)) {
          c.width = Math.round(page.width * dpr);
          c.height = Math.round(page.height * dpr);
        }
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, page.width, page.height);
          const now = Date.now();
          const allTrails = [
            ...localLasersRef.current,
            ...(activeLaserRef.current ? [activeLaserRef.current] : []),
            ...props.remoteLasers,
          ];
          localLasersRef.current = localLasersRef.current.filter((t) => {
            if (t.mode === 'permanent') return true;
            const age = now - (t.releasedAt || t.createdAt);
            return age < 1600;
          });
          for (const tr of allTrails) {
            if (tr.points.length < 2) continue;
            const age = tr.mode === 'permanent' ? 0 : now - (tr.releasedAt || tr.createdAt);
            const alpha = tr.isHolding || tr.mode === 'permanent' ? 0.92 : Math.max(0, 1 - age / 1500);
            if (alpha <= 0.02) continue;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = tr.color || '#EF4444';
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.shadowColor = tr.color || '#EF4444';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.moveTo(tr.points[0].x, tr.points[0].y);
            for (let i = 1; i < tr.points.length; i++) ctx.lineTo(tr.points[i].x, tr.points[i].y);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [page.width, page.height, props.remoteLasers]);

  const toWorld = (clientX: number, clientY: number): { x: number; y: number } => {
    const rect = inkCanvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left) / zoom,
      y: (clientY - rect.top) / zoom,
    };
  };

  const applyDrawSnap = (
    rawX: number,
    rawY: number,
    startPt: StrokePoint | null
  ): { x: number; y: number; readout?: string; snapped: boolean } => {
    const pad = getPenBarrierPadding(props.penType === 'laser' ? 'ballpoint' : props.penType, props.inkWidth);
    const toolSnap = snapPointToGeometryTools(rawX, rawY, props.geometryTools, startPt, pad);
    if (toolSnap.snapped) {
      return { x: toolSnap.x, y: toolSnap.y, readout: toolSnap.readout, snapped: true };
    }
    const gridSnap = snapPointToPaperGrid(rawX, rawY, page);
    if (gridSnap.snapped) {
      return { x: gridSnap.x, y: gridSnap.y, readout: 'Grid Snap', snapped: true };
    }
    return { x: rawX, y: rawY, snapped: false };
  };

  const handleStagePointerDown = (e: React.PointerEvent) => {
    props.onActivatePage();
    if (e.pointerType === 'touch') {
      activeTouchCountRef.current += 1;
    }

    if (activeTouchCountRef.current >= 2 || activeTool === 'pan') {
      activeStrokeRef.current = null;
      setActiveStroke(null);
      panPrevRef.current = { x: e.clientX, y: e.clientY };
      return;
    }

    const pt = toWorld(e.clientX, e.clientY);
    if (readOnly && activeTool !== 'laser') return;

    if (props.pickPathMode) {
      // Find stroke nearest click
      const hit = page.strokes.find((s) =>
        s.points.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < 20)
      );
      if (hit) {
        const norm = strokeToCurvePathPoints(hit, 20, 20, 260, 160);
        props.onConvertStrokeToPath(norm);
      }
      return;
    }

    if (activeTool === 'select') {
      props.onSelectIds([]);
      setEditingTextId(null);
      return;
    }

    if (activeTool === 'text') {
      const newTxt: TextElement = {
        id: `txt-${Date.now().toString(36)}`,
        type: 'text',
        x: Math.max(16, Math.min(page.width - 220, pt.x)),
        y: Math.max(16, Math.min(page.height - 60, pt.y)),
        width: 220,
        height: 48,
        rotation: 0,
        opacity: 1,
        locked: false,
        content: 'New Note',
        fontSize: 16,
        fontFamily: 'sans',
        color: props.inkColor,
        backgroundColor: 'transparent',
        align: 'left',
        bold: false,
        italic: false,
      };
      props.onUpsertElement(newTxt);
      props.onSelectIds([newTxt.id]);
      setEditingTextId(newTxt.id);
      return;
    }

    if (activeTool === 'laser') {
      const trail: LaserTrail = {
        id: `lsr-${Date.now().toString(36)}`,
        color: props.laserColor,
        points: [{ x: pt.x, y: pt.y, t: Date.now() }],
        createdAt: Date.now(),
        mode: props.laserMode,
        isHolding: true,
      };
      activeLaserRef.current = trail;
      props.onLaserDraw(trail);
      return;
    }

    if (activeTool === 'eraser-stroke' || activeTool === 'eraser-point') {
      const res = eraseStrokesAtPoint(page.strokes, pt.x, pt.y, props.eraserWidth / 2, activeTool, page);
      if (res.changed) {
        props.onBeginManualHistory();
        props.onReplaceStrokes(res.nextStrokes);
      }
      return;
    }

    if (activeTool === 'pen') {
      const snapped = applyDrawSnap(pt.x, pt.y, null);
      if (snapped.snapped) setSnapGuide({ x: snapped.x, y: snapped.y, readout: snapped.readout });
      else setSnapGuide(null);

      const st: Stroke = {
        id: `str-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        penType: props.penType === 'laser' ? 'ballpoint' : props.penType,
        color: props.inkColor,
        width: props.inkWidth,
        opacity: props.inkOpacity,
        points: [{ x: snapped.x, y: snapped.y, p: e.pressure || 0.65, t: Date.now() }],
      };
      activeStrokeRef.current = st;
      setActiveStroke(st);
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    const pt = toWorld(e.clientX, e.clientY);
    props.onCursorMove(pt);

    if (panPrevRef.current && props.scrollContainerRef.current && (activeTouchCountRef.current >= 2 || (activeTool === 'pan' && e.buttons === 1))) {
      const dx = e.clientX - panPrevRef.current.x;
      const dy = e.clientY - panPrevRef.current.y;
      props.scrollContainerRef.current.scrollLeft -= dx;
      props.scrollContainerRef.current.scrollTop -= dy;
      panPrevRef.current = { x: e.clientX, y: e.clientY };
      return;
    }

    if (activeTool === 'connect' && connectStart) {
      setConnectHover(pt);
      return;
    }

    if (activeTool === 'laser' && activeLaserRef.current) {
      activeLaserRef.current = {
        ...activeLaserRef.current,
        points: [...activeLaserRef.current.points, { x: pt.x, y: pt.y, t: Date.now() }],
      };
      props.onLaserDraw(activeLaserRef.current);
      return;
    }

    if ((activeTool === 'eraser-stroke' || activeTool === 'eraser-point') && e.buttons === 1) {
      const res = eraseStrokesAtPoint(page.strokes, pt.x, pt.y, props.eraserWidth / 2, activeTool, page);
      if (res.changed) {
        props.onReplaceStrokes(res.nextStrokes);
      }
      return;
    }

    if (activeTool === 'pen' && activeStrokeRef.current) {
      const first = activeStrokeRef.current.points[0] || null;
      const snapped = applyDrawSnap(pt.x, pt.y, first);
      if (snapped.snapped) setSnapGuide({ x: snapped.x, y: snapped.y, readout: snapped.readout });
      else setSnapGuide(null);

      const isDotSheet =
        Boolean(page.magneticGrid) &&
        (page.template === 'isometric' || page.template === 'rectangular-dots');

      const nextPts =
        isDotSheet && first
          ? buildMagneticDotPolyline(first, { x: snapped.x, y: snapped.y, p: e.pressure || 0.65, t: Date.now() }, page)
          : [...activeStrokeRef.current.points, { x: snapped.x, y: snapped.y, p: e.pressure || 0.65, t: Date.now() }];

      const updated: Stroke = {
        ...activeStrokeRef.current,
        straightSegments: isDotSheet || activeStrokeRef.current.straightSegments,
        points: nextPts,
      };
      activeStrokeRef.current = updated;
      setActiveStroke(updated);
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') {
      activeTouchCountRef.current = Math.max(0, activeTouchCountRef.current - 1);
    }
    panPrevRef.current = null;
    setSnapGuide(null);

    if (activeLaserRef.current) {
      const done: LaserTrail = {
        ...activeLaserRef.current,
        isHolding: false,
        releasedAt: Date.now(),
      };
      activeLaserRef.current = null;
      localLasersRef.current.push(done);
      props.onLaserDraw(done);
    }

    if (activeStrokeRef.current) {
      let st = activeStrokeRef.current;
      activeStrokeRef.current = null;
      setActiveStroke(null);

      if (st.points.length >= 2) {
        const pad = getPenBarrierPadding(st.penType, st.width);
        const clippedRuns = splitStrokePointsAroundLockedTools(st.points, props.geometryTools, pad);
        for (let i = 0; i < clippedRuns.length; i++) {
          let finalStroke: Stroke = {
            ...st,
            id: i === 0 ? st.id : `${st.id}-c${i}`,
            points: clippedRuns[i],
          };
          if (props.autoSmoothInk && !finalStroke.straightSegments) {
            finalStroke = smoothAndAutoDetectStroke(finalStroke, true);
          }
          props.onAddStroke(finalStroke);
        }
      }
    }
  };

  const isElement3DRotatable = (el: BoardElement): boolean => {
    if (el.type === 'shape') return isSolid3DShape(el.shapeId);
    if (el.type === 'graph') return isGraph3DType(el.graphType);
    return false;
  };

  const wrapAngle180 = (deg: number) => {
    let v = ((deg + 180) % 360 + 360) % 360 - 180;
    if (v === -180 && deg > 0) v = 180;
    return v;
  };

  const startOrbit3D = (el: BoardElement, e: React.PointerEvent) => {
    if (el.locked || readOnly) return;
    e.stopPropagation();
    props.onActivatePage();
    props.onSelectIds([el.id]);
    props.onBeginManualHistory();

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    let moved = false;

    if (el.type === 'shape' && isSolid3DShape(el.shapeId)) {
      const defaults = DEFAULT_SOLID_ANGLES[el.shapeId] || { yaw: 32, pitch: 20, roll: 0 };
      const origYaw = el.params?.yaw ?? defaults.yaw;
      const origPitch = el.params?.pitch ?? defaults.pitch;

      const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startClientX;
        const dy = ev.clientY - startClientY;
        if (Math.hypot(dx, dy) > 3) moved = true;
        let nextYaw = wrapAngle180(origYaw + dx * 0.7);
        let nextPitch = Math.max(-85, Math.min(85, origPitch + dy * 0.6));
        if (ev.shiftKey) {
          nextYaw = Math.round(nextYaw / 15) * 15;
          nextPitch = Math.round(nextPitch / 15) * 15;
        }
        nextYaw = Math.round(nextYaw);
        nextPitch = Math.round(nextPitch);
        setOrbitBadge(`Yaw ${nextYaw}° · Pitch ${nextPitch}°`);
        props.onUpsertElement(
          {
            ...el,
            params: { ...(el.params || {}), yaw: nextYaw, pitch: nextPitch },
          },
          'orbit3d'
        );
      };

      const onUp = () => {
        setOrbitBadge(null);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
      void moved;
      return;
    }

    if (el.type === 'graph' && isGraph3DType(el.graphType)) {
      const g = el as GraphElement;
      const origAz = g.azimuth ?? 40;
      const origEl = g.elevation ?? 28;

      const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startClientX;
        const dy = ev.clientY - startClientY;
        if (Math.hypot(dx, dy) > 3) moved = true;
        let nextAz = wrapAngle180(origAz - dx * 0.7);
        let nextEl = Math.max(-85, Math.min(85, origEl + dy * 0.6));
        if (ev.shiftKey) {
          nextAz = Math.round(nextAz / 15) * 15;
          nextEl = Math.round(nextEl / 15) * 15;
        }
        nextAz = Math.round(nextAz);
        nextEl = Math.round(nextEl);
        setOrbitBadge(`Az ${nextAz}° · El ${nextEl}°`);
        props.onUpsertElement({ ...g, azimuth: nextAz, elevation: nextEl }, 'orbit3d');
      };

      const onUp = () => {
        setOrbitBadge(null);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
      void moved;
    }
  };

  const resetElement3D = (el: BoardElement) => {
    if (el.type === 'shape' && isSolid3DShape(el.shapeId)) {
      const d = DEFAULT_SOLID_ANGLES[el.shapeId] || { yaw: 32, pitch: 20, roll: 0 };
      props.onUpsertElement({
        ...el,
        params: { ...(el.params || {}), yaw: d.yaw, pitch: d.pitch, roll: d.roll },
      });
    } else if (el.type === 'graph' && isGraph3DType(el.graphType)) {
      props.onUpsertElement({ ...el, azimuth: 40, elevation: 28 });
    }
  };

  const isElementDragSyncable = (el: BoardElement): el is ShapeElement =>
    el.type === 'shape' && (isPhasorShapeId(el.shapeId) || el.shapeId === 'fbd-pendulum');

  const startPhasorPendulumDrag = (el: ShapeElement, e: React.PointerEvent) => {
    e.stopPropagation();
    props.onActivatePage();
    props.onSelectIds([el.id]);
    props.onBeginManualHistory();

    const applyAt = (clientX: number, clientY: number) => {
      const world = toWorld(clientX, clientY);
      const lx = world.x - el.x;
      const ly = world.y - el.y;
      if (isPhasorShapeId(el.shapeId)) {
        const deg = Math.round(computePhaseFromPhasorDrag(el, lx, ly));
        setDragSyncBadge(`ωt = ${deg}° ⇄ Syncing`);
        props.onUpsertElement({ ...el, params: { ...(el.params || {}), omegaT: deg } });
      } else if (el.shapeId === 'fbd-pendulum') {
        const nextEl = computePendulumUpdateFromDrag(el, lx, ly);
        setDragSyncBadge(`θ = ${nextEl.params?.angle ?? 0}° ⇄ Syncing`);
        props.onUpsertElement(nextEl);
      }
    };

    applyAt(e.clientX, e.clientY);
    const onMove = (ev: PointerEvent) => applyAt(ev.clientX, ev.clientY);
    const onUp = () => {
      setDragSyncBadge(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // Drag Element + XPBD Mechanics + Resize/Rotate
  const startElementDrag = (el: BoardElement, e: React.PointerEvent) => {
    if (el.locked || readOnly || activeTool === 'pen' || activeTool === 'eraser-stroke' || activeTool === 'eraser-point') {
      return;
    }
    if (orbitActiveId === el.id && isElement3DRotatable(el)) {
      startOrbit3D(el, e);
      return;
    }
    if (isElementDragSyncable(el) && (dragSyncActiveId === el.id || el.dragSyncEnabled)) {
      startPhasorPendulumDrag(el, e);
      return;
    }
    e.stopPropagation();
    props.onActivatePage();
    props.onSelectIds([el.id]);
    props.onBeginManualHistory();

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const origX = el.x;
    const origY = el.y;

    const isMech =
      el.type === 'shape' &&
      (el.shapeId.startsWith('mech-') || el.shapeId === 'inclined-pulley') &&
      page.elements.some((c) => c.type === 'connector' && (c.fromElementId === el.id || c.toElementId === el.id));

    const mechSession: MechanicsDragSession | null = isMech
      ? createMechanicsDragSession(el.id, page.elements)
      : null;

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startClientX) / zoom;
      const dy = (ev.clientY - startClientY) / zoom;

      if (mechSession) {
        const res = solveMechanicsDrag(mechSession, page.elements, dx, dy);
        setMechBadge(res.stateTag);
        for (const item of res.elements) {
          if (item.x !== page.elements.find((o) => o.id === item.id)?.x || item.y !== page.elements.find((o) => o.id === item.id)?.y) {
            props.onUpsertElement(item);
          }
        }
      } else {
        props.onUpsertElement({ ...el, x: origX + dx, y: origY + dy });
      }
    };

    const onUp = () => {
      setMechBadge(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const startResize = (el: BoardElement, corner: 'se' | 'ne' | 'sw' | 'nw', e: React.PointerEvent) => {
    e.stopPropagation();
    props.onBeginManualHistory();
    const sx = e.clientX;
    const sy = e.clientY;
    const orig = { x: el.x, y: el.y, w: el.width, h: el.height };
    const ratio = orig.w / Math.max(1, orig.h);

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - sx) / zoom;
      const dy = (ev.clientY - sy) / zoom;
      let nextW = corner.includes('e') ? orig.w + dx : orig.w - dx;
      let nextH = corner.includes('s') ? orig.h + dy : orig.h - dy;
      nextW = Math.max(30, nextW);
      nextH = el.lockAspectRatio ? Math.max(30, nextW / ratio) : Math.max(30, nextH);
      const nextX = corner.includes('w') ? orig.x + (orig.w - nextW) : orig.x;
      const nextY = corner.includes('n') ? orig.y + (orig.h - nextH) : orig.y;
      props.onUpsertElement({ ...el, x: nextX, y: nextY, width: nextW, height: nextH });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startRotate = (el: BoardElement, e: React.PointerEvent) => {
    e.stopPropagation();
    props.onBeginManualHistory();
    const rect = inkCanvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    const onMove = (ev: PointerEvent) => {
      const wx = (ev.clientX - rect.left) / zoom;
      const wy = (ev.clientY - rect.top) / zoom;
      let deg = (Math.atan2(wy - cy, wx - cx) * 180) / Math.PI + 90;
      if (ev.shiftKey) deg = Math.round(deg / 15) * 15;
      props.onUpsertElement({ ...el, rotation: deg });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const renderElementNode = (el: BoardElement, zIdx: number) => {
    if (el.visible === false || el.type === 'connector') return null;
    const isSel = props.selectedIds.includes(el.id);
    const isEditingText = el.type === 'text' && editingTextId === el.id;

    return (
      <div
        key={el.id}
        style={{
          left: el.x,
          top: el.y,
          width: el.width,
          height: el.height,
          opacity: el.opacity ?? 1,
          transform: `rotate(${el.rotation || 0}deg)`,
          zIndex: zIdx,
        }}
        onPointerDown={(e) => startElementDrag(el, e)}
        onDoubleClick={(e) => {
          if (el.type === 'text' && !readOnly) {
            e.stopPropagation();
            setEditingTextId(el.id);
          } else if (el.type === 'diagram-frame' && !readOnly) {
            e.stopPropagation();
            props.onEditDiagramFrame?.(el);
          }
        }}
        className={`absolute select-none ${
          activeTool === 'pen' || activeTool === 'laser' || activeTool.startsWith('eraser')
            ? 'pointer-events-none'
            : 'pointer-events-auto cursor-hc-move'
        } ${isSel ? 'ring-2 ring-blue-600 ring-offset-1' : ''}`}
      >
        {el.type === 'shape' && <DiagramSvgRenderer element={el} />}
        {el.type === 'diagram-frame' && (
          <DiagramFrameView
            element={el}
            selected={isSel}
            readOnly={readOnly}
            onEdit={() => props.onEditDiagramFrame?.(el)}
          />
        )}
        {el.type === 'table' && (
          <TableElementView
            element={el}
            selectedCell={isSel ? props.selectedTableCell : null}
            onSelectCell={(row, col) => {
              props.onSelectIds([el.id]);
              props.onSelectTableCell({ row, col });
            }}
            onEditCell={(row, col, val) => {
              const rows = el.rows.map((r, ri) =>
                ri === row ? r.map((v, ci) => (ci === col ? val : v)) : r
              );
              props.onUpsertElement({ ...el, rows }, 'table-cell');
            }}
          />
        )}
        {el.type === 'graph' && <GraphElementView element={el} />}
        {el.type === 'image' && <ImageElementView element={el} />}
        {el.type === 'curve-path' && <CurvePathElementView element={el} selected={isSel} />}
        {el.type === 'text' && !isEditingText && (
          <div
            style={{
              fontSize: el.fontSize,
              color: el.color,
              backgroundColor: el.backgroundColor,
              textAlign: el.align,
              fontWeight: el.bold ? 700 : 400,
              fontStyle: el.italic ? 'italic' : 'normal',
            }}
            className="w-full h-full p-2 whitespace-pre-wrap break-words"
          >
            {el.content}
          </div>
        )}

        {/* Shape labels */}
        {el.type === 'shape' &&
          el.showLabels !== false &&
          el.labels?.map((lbl) => (
            <div
              key={lbl.id}
              style={{
                left: `${(lbl.rx ?? 0.5) * 100}%`,
                top: `${(lbl.ry ?? 0.5) * 100}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute text-[11px] font-bold text-slate-900 px-1 rounded bg-white/80 pointer-events-none shadow-2xs"
            >
              {lbl.text}
            </div>
          ))}

        {/* Inline text editor */}
        {isEditingText && el.type === 'text' && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute inset-0 z-[265] asan-paper-stage-inline-editor bg-white/95 border-2 border-blue-600 rounded p-1 flex flex-col gap-1"
          >
            <textarea
              autoFocus
              value={el.content}
              onChange={(e) => props.onUpsertElement({ ...el, content: e.target.value }, 'txt-inline')}
              className="w-full flex-1 resize-none outline-none bg-transparent text-sm"
              style={{ color: el.color, fontSize: el.fontSize }}
            />
            <div className="flex items-center justify-between text-[10px]">
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => props.onUpsertElement({ ...el, content: `${el.content}_{n}` })}
                  className="px-1.5 py-0.5 rounded bg-slate-100 asan-font-mono"
                >
                  _&#123;sub&#125;
                </button>
                <button
                  type="button"
                  onClick={() => props.onUpsertElement({ ...el, content: `${el.content}^{2}` })}
                  className="px-1.5 py-0.5 rounded bg-slate-100 asan-font-mono"
                >
                  ^&#123;sup&#125;
                </button>
              </div>
              <button
                type="button"
                onClick={() => setEditingTextId(null)}
                className="px-2 py-0.5 rounded bg-blue-600 text-white font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {/* Selection handles */}
        {isSel && !readOnly && (
          <>
            {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
              <div
                key={corner}
                onPointerDown={(e) => startResize(el, corner, e)}
                style={{
                  left: corner.includes('w') ? -5 : undefined,
                  right: corner.includes('e') ? -5 : undefined,
                  top: corner.includes('n') ? -5 : undefined,
                  bottom: corner.includes('s') ? -5 : undefined,
                }}
                className="absolute w-3 h-3 rounded-full bg-white border-2 border-blue-600 shadow cursor-nwse-resize"
              />
            ))}
            <div
              onPointerDown={(e) => startRotate(el, e)}
              title="Rotate 2D Element"
              className="absolute -top-7 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shadow cursor-grab"
            >
              <RotateCw className="w-3 h-3" />
            </div>
            {isElement3DRotatable(el) && (
              <>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    const startX = e.clientX;
                    const startY = e.clientY;
                    let dragged = false;
                    const track = (ev: PointerEvent) => {
                      if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 4) dragged = true;
                    };
                    const done = () => {
                      window.removeEventListener('pointermove', track);
                      window.removeEventListener('pointerup', done);
                      if (!dragged) {
                        setOrbitActiveId((prev) => (prev === el.id ? null : el.id));
                      }
                    };
                    window.addEventListener('pointermove', track);
                    window.addEventListener('pointerup', done);
                    startOrbit3D(el, e);
                  }}
                  title="Drag to orbit in 3D (Shift = 15° snap), click to toggle box Orbit Mode"
                  className={`absolute -top-7 left-[calc(50%+20px)] h-5 px-2 rounded-full text-white text-[10px] font-bold flex items-center gap-1 shadow cursor-grab active:cursor-grabbing transition-colors ${
                    orbitActiveId === el.id
                      ? 'bg-fuchsia-600 ring-2 ring-fuchsia-300'
                      : 'bg-indigo-600 hover:bg-indigo-700'
                  }`}
                >
                  <Move3d className="w-3 h-3" />
                  <span>{orbitActiveId === el.id ? 'Orbit On' : '3D'}</span>
                </button>
                {(orbitBadge || orbitActiveId === el.id) && (
                  <div className="absolute top-1.5 right-1.5 pointer-events-none px-1.5 py-0.5 rounded bg-indigo-950/85 text-white text-[9px] font-mono font-semibold shadow">
                    {orbitBadge ||
                      (el.type === 'shape'
                        ? `Drag to orbit · ${Math.round(el.params?.yaw ?? (DEFAULT_SOLID_ANGLES[el.shapeId]?.yaw ?? 32))}°/${Math.round(el.params?.pitch ?? (DEFAULT_SOLID_ANGLES[el.shapeId]?.pitch ?? 20))}°`
                        : `Drag to orbit · ${Math.round((el as GraphElement).azimuth ?? 40)}°/${Math.round((el as GraphElement).elevation ?? 28)}°`)}
                  </div>
                )}
              </>
            )}
            {isElementDragSyncable(el) && (
              <>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const nextOn = dragSyncActiveId !== el.id && !el.dragSyncEnabled;
                    setDragSyncActiveId(nextOn ? el.id : null);
                    props.onUpsertElement({ ...el, dragSyncEnabled: nextOn });
                  }}
                  title="Toggle Drag Sync mode: drag directly on Phasor or Pendulum bob to move synced partners"
                  className={`absolute -top-7 left-[calc(50%+20px)] h-5 px-2 rounded-full text-white text-[10px] font-bold flex items-center gap-1 shadow transition-colors ${
                    dragSyncActiveId === el.id || el.dragSyncEnabled
                      ? 'bg-fuchsia-600 ring-2 ring-fuchsia-300'
                      : 'bg-violet-600 hover:bg-violet-700'
                  }`}
                >
                  <Move className="w-3 h-3" />
                  <span>{dragSyncActiveId === el.id || el.dragSyncEnabled ? 'Drag Sync On' : 'Drag Sync'}</span>
                </button>
                {(dragSyncBadge || dragSyncActiveId === el.id || el.dragSyncEnabled) && (
                  <div className="absolute top-1.5 right-1.5 pointer-events-none px-1.5 py-0.5 rounded bg-fuchsia-950/90 text-white text-[9px] font-mono font-semibold shadow">
                    {dragSyncBadge || 'Drag inside to adjust ωt / θ ⇄'}
                  </div>
                )}
              </>
            )}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute -bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-white border border-slate-200 rounded-md px-1.5 py-0.5 shadow-md text-[10px]"
            >
              {isElement3DRotatable(el) && (
                <button
                  type="button"
                  onClick={() => resetElement3D(el)}
                  title="Reset 3D Angle"
                  className="p-0.5 hover:bg-indigo-50 text-indigo-600 rounded"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => props.onUpsertElement({ ...el, lockAspectRatio: !el.lockAspectRatio })}
                title="Lock Aspect Ratio"
                className="p-0.5 hover:bg-slate-100 rounded"
              >
                {el.lockAspectRatio ? <Lock className="w-3 h-3 text-blue-600" /> : <Unlock className="w-3 h-3" />}
              </button>
              <button
                type="button"
                onClick={() => props.onUpsertElement({ ...el, aboveInk: !el.aboveInk })}
                title="Toggle Above/Under Ink"
                className="p-0.5 hover:bg-slate-100 rounded"
              >
                <Layers className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => props.onDeleteElement(el.id)}
                title="Delete"
                className="p-0.5 hover:bg-red-100 text-red-600 rounded"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </>
        )}
      </div>
    );
  };

  const cursorClass =
    activeTool === 'pen'
      ? 'cursor-hc-crosshair'
      : activeTool === 'laser'
        ? 'cursor-hc-laser'
        : activeTool.startsWith('eraser')
          ? 'cursor-hc-eraser'
          : activeTool === 'text'
            ? 'cursor-hc-text'
            : activeTool === 'pan'
              ? 'cursor-hc-grab'
              : 'cursor-hc-pointer';

  const underInk = page.elements.filter((e) => e.aboveInk !== true && e.type !== 'connector');
  const overInk = page.elements.filter((e) => e.aboveInk === true && e.type !== 'connector');
  const connectors = page.elements.filter((e): e is ConnectorElement => e.type === 'connector');

  return (
    <div
      style={{
        width: page.width * zoom,
        height: page.height * zoom,
      }}
      className={`relative shrink-0 mx-auto shadow-xl rounded-xs transition-shadow ${
        props.isActivePage ? 'ring-2 ring-blue-500/60' : 'ring-1 ring-slate-300'
      }`}
    >
      <div
        style={{
          width: page.width,
          height: page.height,
          transform: `scale(${zoom})`,
          transformOrigin: '0 0',
        }}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        onPointerLeave={() => props.onCursorMove(null)}
        className={`relative w-full h-full touch-none ${cursorClass}`}
      >
        {/* Layer 1: Paper background */}
        <canvas
          ref={paperCanvasRef}
          style={{ width: page.width, height: page.height }}
          className="absolute inset-0 z-0 pointer-events-none"
        />

        {/* Layer 2: Under-ink elements */}
        {underInk.map((el, i) => renderElementNode(el, 10 + i))}

        {/* Layer 2.5: Live SVG Connectors */}
        <svg
          width={page.width}
          height={page.height}
          className="absolute inset-0 z-[175] pointer-events-none overflow-visible"
        >
          {connectors.map((c) => {
            if (c.visible === false) return null;
            const fEl = c.fromElementId ? page.elements.find((e) => e.id === c.fromElementId) : undefined;
            const tEl = c.toElementId ? page.elements.find((e) => e.id === c.toElementId) : undefined;
            const p1 = fEl ? getPortWorldPos(fEl, c.fromPortId) : { x: c.fromX, y: c.fromY };
            const p2 = tEl ? getPortWorldPos(tEl, c.toPortId) : { x: c.toX, y: c.toY };

            let d = `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y}`;
            let labelX = (p1.x + p2.x) / 2;
            let labelY = (p1.y + p2.y) / 2 - 6;
            if (c.connectorKind === 'spring') {
              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const dist = Math.max(1, Math.hypot(dx, dy));
              const ux = dx / dist;
              const uy = dy / dist;
              const nx = -uy;
              const ny = ux;
              const lead = Math.min(14, dist * 0.14);
              const pts = [`M ${p1.x} ${p1.y}`, `L ${p1.x + ux * lead} ${p1.y + uy * lead}`];
              const body = Math.max(1, dist - lead * 2);
              for (let i = 1; i <= 18; i++) {
                const s = lead + (i / 18) * body;
                const amp = i % 2 === 1 ? 7 : -7;
                pts.push(`L ${p1.x + ux * s + nx * amp} ${p1.y + uy * s + ny * amp}`);
              }
              pts.push(`L ${p2.x} ${p2.y}`);
              d = pts.join(' ');
            } else if (c.connectorKind === 'string' && c.allowSlack && c.naturalLength) {
              const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
              if (dist < c.naturalLength - 2) {
                const droop = Math.min(48, (c.naturalLength - dist) * 0.55);
                d = `M ${p1.x} ${p1.y} Q ${(p1.x + p2.x) / 2} ${(p1.y + p2.y) / 2 + droop} ${p2.x} ${p2.y}`;
                labelY = (p1.y + p2.y) / 2 + droop * 0.5 - 6;
              }
            } else if (c.connectorKind === 'tube') {
              if (c.routeStyle === 'ortho' || c.orthogonal) {
                const geom = getConnectorWireGeometry(c, page.elements);
                d = geom.path;
                labelX = geom.mid.x;
                labelY = geom.mid.y - 8;
              }
              const wBase = c.strokeWidth || 2.4;
              return (
                <g
                  key={c.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    props.onSelectIds([c.id]);
                  }}
                  className="pointer-events-auto cursor-pointer"
                >
                  <path d={d} fill="none" stroke={c.strokeColor || '#334155'} strokeWidth={wBase + 3.4} strokeLinecap="round" strokeLinejoin="round" />
                  <path d={d} fill="none" stroke="#E0F2FE" strokeWidth={Math.max(1.6, wBase * 0.9)} strokeDasharray={c.dashed ? '6 4' : undefined} strokeLinecap="round" strokeLinejoin="round" />
                  {c.label && (
                    <text
                      x={labelX}
                      y={labelY}
                      fontSize={10}
                      fontWeight={700}
                      textAnchor="middle"
                      fill="#0F172A"
                      stroke="#FFFFFF"
                      strokeWidth={3}
                      paintOrder="stroke"
                    >
                      {c.label}
                    </text>
                  )}
                </g>
              );
            } else if (c.routeStyle === 'ortho' || c.orthogonal) {
              const geom = getConnectorWireGeometry(c, page.elements);
              d = geom.path;
              labelX = geom.mid.x;
              labelY = geom.mid.y - 6;
            }

            return (
              <g
                key={c.id}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  props.onSelectIds([c.id]);
                }}
                className="pointer-events-auto cursor-pointer"
              >
                <path
                  d={d}
                  fill="none"
                  stroke={c.strokeColor || '#0F172A'}
                  strokeWidth={c.strokeWidth || 2.1}
                  strokeDasharray={c.dashed ? '6 4' : undefined}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {c.label && (
                  <text
                    x={labelX}
                    y={labelY}
                    fontSize={10}
                    fontWeight={700}
                    textAnchor="middle"
                    fill="#0F172A"
                    stroke="#FFFFFF"
                    strokeWidth={3}
                    paintOrder="stroke"
                  >
                    {c.label}
                  </text>
                )}
              </g>
            );
          })}
          {connectStart && connectHover && (
            <line
              x1={connectStart.x}
              y1={connectStart.y}
              x2={connectHover.x}
              y2={connectHover.y}
              stroke="#1D4ED8"
              strokeWidth={2}
              strokeDasharray="5 4"
            />
          )}
        </svg>

        {/* Layer 3: Ink canvas */}
        <canvas
          ref={inkCanvasRef}
          style={{ width: page.width, height: page.height }}
          className="absolute inset-0 z-[180] pointer-events-none"
        />

        {/* Layer 4: Over-ink elements */}
        {overInk.map((el, i) => renderElementNode(el, 190 + i))}

        {/* Layer 5: Connect ports overlay */}
        {activeTool === 'connect' && (
          <div className="absolute inset-0 z-[270] pointer-events-none">
            <div className="sticky top-3 mx-auto w-fit px-3 py-1 rounded-full bg-slate-900/90 text-white text-[11px] font-semibold shadow-lg pointer-events-none">
              {connectStart
                ? `Click a destination port to finish ${props.connectKind}`
                : `Connect mode (${props.connectKind}) — click any port dot to start`}
            </div>
            {page.elements
              .filter((e) => e.type !== 'connector' && e.visible !== false)
              .flatMap((el) =>
                getAllPortsWorld(el).map((port) => {
                  const colorCls =
                    port.kind === 'terminal'
                      ? 'bg-amber-500'
                      : port.kind === 'mount'
                        ? 'bg-rose-600'
                        : port.kind === 'axle'
                          ? 'bg-violet-600'
                          : port.kind === 'rim'
                            ? 'bg-emerald-600'
                            : 'bg-blue-600';
                  const isStart = connectStart?.elId === el.id && connectStart?.portId === port.id;
                  return (
                    <button
                      key={`${el.id}-${port.id}`}
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        if (!connectStart) {
                          setConnectStart({ elId: el.id, portId: port.id, x: port.x, y: port.y });
                        } else {
                          const dist = Math.max(20, Math.hypot(port.x - connectStart.x, port.y - connectStart.y));
                          const conn: ConnectorElement = {
                            id: `conn-${Date.now().toString(36)}`,
                            type: 'connector',
                            x: Math.min(connectStart.x, port.x),
                            y: Math.min(connectStart.y, port.y),
                            width: Math.abs(port.x - connectStart.x),
                            height: Math.abs(port.y - connectStart.y),
                            rotation: 0,
                            opacity: 1,
                            locked: false,
                            fromX: connectStart.x,
                            fromY: connectStart.y,
                            toX: port.x,
                            toY: port.y,
                            fromElementId: connectStart.elId,
                            fromPortId: connectStart.portId,
                            toElementId: el.id,
                            toPortId: port.id,
                            connectorKind: props.connectKind,
                            routeStyle: props.connectKind === 'wire' || props.connectKind === 'tube' ? 'ortho' : 'straight',
                            arrowStart: false,
                            arrowEnd: false,
                            strokeColor: props.connectKind === 'spring' ? '#059669' : props.connectKind === 'tube' ? '#334155' : '#0F172A',
                            strokeWidth: props.connectKind === 'string' || props.connectKind === 'tube' ? 2.4 : 2.1,
                            dashed: false,
                            naturalLength: dist,
                            allowSlack: props.connectKind === 'string',
                          };
                          props.onUpsertElement(conn);
                          setConnectStart(null);
                          setConnectHover(null);
                        }
                      }}
                      style={{ left: port.x - 7, top: port.y - 7 }}
                      title={`${port.label} (${el.type === 'shape' ? el.title : el.type})`}
                      className={`pointer-events-auto absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow-md hover:scale-125 transition-transform ${colorCls} ${
                        isStart ? 'ring-2 ring-blue-400 scale-125' : ''
                      }`}
                    />
                  );
                })
              )}
          </div>
        )}

        {/* Layer 5b: Pick Path banner */}
        {props.pickPathMode && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[275] px-3 py-1.5 rounded-full bg-blue-600 text-white text-xs font-semibold shadow-lg pointer-events-none">
            Click any hand-drawn ink stroke to convert it into a Motion Path
          </div>
        )}

        {/* Layer 6: Laser pointer canvas */}
        <canvas
          ref={laserCanvasRef}
          style={{ width: page.width, height: page.height }}
          className="absolute inset-0 z-[280] pointer-events-none"
        />

        {/* Layer 6.5: Companion Writing Box overlay */}
        {props.showWritingBox && props.writingBox.pageId === page.id && (
          <WritingBoxOverlay
            box={props.writingBox}
            pageW={page.width}
            pageH={page.height}
            zoom={zoom}
            padConnected={props.padConnected}
            onChange={props.onChangeWritingBox}
            onClose={props.onCloseWritingBox}
          />
        )}

        {/* Layer 7: Virtual Geometry Box */}
        {props.isActivePage && (
          <VirtualGeometryOverlay
            page={page}
            zoom={zoom}
            tools={props.geometryTools}
            inkColor={props.inkColor}
            inkWidth={props.inkWidth}
            inkOpacity={props.inkOpacity}
            penType={props.penType}
            setCenterMode={props.setCenterMode}
            onCancelSetCenter={props.onCancelSetCenter}
            onChangeTools={props.onChangeGeometryTools}
            onCommitCompassStroke={(_pid, st) => props.onAddStroke(st)}
            onSnapRingChange={setAnchorRing}
          />
        )}

        {/* Layer 8: Remote Cursors, Snap Guide & Mech Badge */}
        {props.remoteUsers
          .filter((u) => u.pageId === page.id && u.cursor)
          .map((u) => (
            <div
              key={u.userId}
              style={{ left: u.cursor!.x, top: u.cursor!.y }}
              className="absolute z-[310] pointer-events-none -translate-x-1 -translate-y-1"
            >
              <div
                className="w-3 h-3 rounded-full border-2 border-white shadow"
                style={{ backgroundColor: u.color }}
              />
              <span
                className="ml-2 px-1.5 py-0.5 rounded text-[10px] font-semibold text-white shadow whitespace-nowrap"
                style={{ backgroundColor: u.color }}
              >
                {u.name}
              </span>
            </div>
          ))}

        {snapGuide && (
          <div
            style={{ left: snapGuide.x, top: snapGuide.y }}
            className="absolute z-[320] pointer-events-none -translate-x-1/2 -translate-y-1/2"
          >
            <div className="w-4 h-4 rounded-full border-2 border-blue-600 bg-blue-400/20" />
            {snapGuide.readout && (
              <div className="mt-1 px-1.5 py-0.5 rounded bg-slate-900 text-white text-[10px] asan-font-mono whitespace-nowrap">
                {snapGuide.readout}
              </div>
            )}
          </div>
        )}

        {anchorRing && (
          <div
            style={{ left: anchorRing.x, top: anchorRing.y }}
            className="absolute z-[320] pointer-events-none -translate-x-1/2 -translate-y-1/2"
          >
            <div className="w-5 h-5 rounded-full border-2 border-emerald-500 bg-emerald-400/20" />
          </div>
        )}

        {mechBadge && (
          <div className="absolute top-3 right-3 z-[325] px-2.5 py-1 rounded bg-emerald-700 text-white text-xs font-semibold shadow">
            Physics: {mechBadge}
          </div>
        )}
      </div>
    </div>
  );
};

export interface PaperStageProps {
  pages: PageData[];
  boardTitle: string;
  activePageId: string;
  pageViewMode: PageViewMode;
  zoom: number;
  readOnly: boolean;
  activeTool: ActiveTool;
  penType: PenType;
  inkColor: string;
  inkWidth: number;
  inkOpacity: number;
  autoSmoothInk: boolean;
  eraserWidth: number;
  laserColor: string;
  laserMode: LaserMode;
  connectKind: ConnectorKind;
  pickPathMode: boolean;
  selectedIds: string[];
  selectedTableCell: { row: number; col: number } | null;
  cropModeId: string | null;
  geometryTools: GeometryToolState;
  setCenterMode: boolean;
  showWritingBox: boolean;
  writingBox: WritingBoxState;
  padConnected: boolean;
  remoteUsers: CollaboratorPresence[];
  remoteLasers: Record<string, LaserTrail[]>;
  liveCompanionStroke: { pageId: string; stroke: Stroke | null } | null;
  onActivatePage: (pageId: string) => void;
  onSelectIds: (ids: string[]) => void;
  onSelectTableCell: (cell: { row: number; col: number } | null) => void;
  onBeginManualHistory: () => void;
  onAddStroke: (pageId: string, stroke: Stroke) => void;
  onReplaceStrokes: (pageId: string, strokes: Stroke[]) => void;
  onUpsertElement: (pageId: string, el: BoardElement, withAutoHistory?: string) => void;
  onDeleteElement: (pageId: string, id: string) => void;
  onConvertStrokeToPath: (pageId: string, points: { x: number; y: number }[]) => void;
  onChangeGeometryTools: (g: GeometryToolState) => void;
  onCancelSetCenter: () => void;
  onChangeWritingBox: (box: WritingBoxState) => void;
  onCloseWritingBox: () => void;
  onCursorMove: (pageId: string, cursor: { x: number; y: number } | null) => void;
  onLaserDraw: (pageId: string, trail: LaserTrail) => void;
  onEditDiagramFrame?: (pageId: string, frame: DiagramFrameElement) => void;
  onDropFiles?: (files: FileList) => void;
}

export const PaperStage: React.FC<PaperStageProps> = (props) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [draggingOver, setDraggingOver] = useState(false);

  const visiblePages =
    props.pageViewMode === 'single'
      ? props.pages.filter((p) => p.id === props.activePageId)
      : props.pages;

  return (
    <div
      ref={scrollRef}
      onDragOver={(e) => {
        e.preventDefault();
        setDraggingOver(true);
      }}
      onDragLeave={() => setDraggingOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDraggingOver(false);
        if (e.dataTransfer.files?.length) props.onDropFiles?.(e.dataTransfer.files);
      }}
      className="flex-1 min-w-0 overflow-auto relative bg-[#F1F4F8] p-4 sm:p-6"
    >
      <div
        className={`min-h-full min-w-full flex items-start justify-center gap-6 ${
          props.pageViewMode === 'lr' ? 'flex-row w-max mx-auto' : 'flex-col w-full items-center'
        }`}
      >
        {visiblePages.map((pg) => {
          const pIdx = props.pages.findIndex((item) => item.id === pg.id);
          return (
            <PageSheet
              key={pg.id}
              page={pg}
              pageIndex={pIdx}
              totalPages={props.pages.length}
              boardTitle={props.boardTitle}
              isActivePage={pg.id === props.activePageId}
              zoom={props.zoom}
              readOnly={props.readOnly}
              activeTool={props.activeTool}
              penType={props.penType}
              inkColor={props.inkColor}
              inkWidth={props.inkWidth}
              inkOpacity={props.inkOpacity}
              autoSmoothInk={props.autoSmoothInk}
              eraserWidth={props.eraserWidth}
              laserColor={props.laserColor}
              laserMode={props.laserMode}
              connectKind={props.connectKind}
              pickPathMode={props.pickPathMode}
              selectedIds={pg.id === props.activePageId ? props.selectedIds : []}
              selectedTableCell={pg.id === props.activePageId ? props.selectedTableCell : null}
              cropModeId={props.cropModeId}
              geometryTools={props.geometryTools}
              setCenterMode={props.setCenterMode}
              showWritingBox={props.showWritingBox}
              writingBox={props.writingBox}
              padConnected={props.padConnected}
              remoteUsers={props.remoteUsers}
              remoteLasers={props.remoteLasers[pg.id] || []}
              liveCompanionStroke={
                props.liveCompanionStroke?.pageId === pg.id ? props.liveCompanionStroke.stroke : null
              }
              onActivatePage={() => props.onActivatePage(pg.id)}
              onSelectIds={(ids) => {
                props.onActivatePage(pg.id);
                props.onSelectIds(ids);
              }}
              onSelectTableCell={props.onSelectTableCell}
              onBeginManualHistory={props.onBeginManualHistory}
              onAddStroke={(s) => props.onAddStroke(pg.id, s)}
              onReplaceStrokes={(st) => props.onReplaceStrokes(pg.id, st)}
              onUpsertElement={(el, bk) => props.onUpsertElement(pg.id, el, bk)}
              onDeleteElement={(id) => props.onDeleteElement(pg.id, id)}
              onConvertStrokeToPath={(pts) => props.onConvertStrokeToPath(pg.id, pts)}
              onChangeGeometryTools={props.onChangeGeometryTools}
              onCancelSetCenter={props.onCancelSetCenter}
              onChangeWritingBox={props.onChangeWritingBox}
              onCloseWritingBox={props.onCloseWritingBox}
              onCursorMove={(c) => props.onCursorMove(pg.id, c)}
              onLaserDraw={(t) => props.onLaserDraw(pg.id, t)}
              onEditDiagramFrame={(frm) => props.onEditDiagramFrame?.(pg.id, frm)}
              scrollContainerRef={scrollRef}
            />
          );
        })}
      </div>

      {draggingOver && (
        <div className="fixed inset-0 z-[330] pointer-events-none bg-blue-600/15 border-4 border-dashed border-blue-600 flex items-center justify-center">
          <div className="px-5 py-3 rounded-xl bg-white shadow-xl font-bold text-blue-700 text-sm">
            Drop Image, PDF Printout, or .asan.json Notebook to Import
          </div>
        </div>
      )}
    </div>
  );
};
