import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignHorizontalJustifyCenter,
  Check,
  Copy,
  EyeOff,
  FlaskConical,
  Grid,
  Layers,
  Link2,
  ListChecks,
  Lock,
  MousePointer2,
  Move,
  Pause,
  Pipette,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Scale,
  Search,
  SlidersHorizontal,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Waypoints,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  BoardElement,
  ConnectorElement,
  ConnectorKind,
  DiagramFrameElement,
  DiagramFrameKind,
  ShapeElement,
  TextElement,
} from '../types/board';
import { DIAGRAM_LIBRARY, type DiagramPreset } from '../data/diagramLibrary';
import {
  getDefaultParamsForShape,
  getSetupComputedSummary,
  getSetupParam,
  getSetupParamDefs,
} from '../data/setupParams';
import { getAllPortsWorld, getPortWorldPos } from '../utils/connectorPorts';
import { getConnectorWireGeometry } from '../utils/wireRouter';
import {
  alignMechanicalStringsOrtho,
  computeGravityVectors,
  createGravitySimState,
  createMechanicsDragSession,
  solveMechanicsDrag,
  stepGravitySimulation,
  type GravitySimState,
  type MechanicsDragSession,
} from '../utils/mechanicsPhysics';
import {
  buildAtwoodPulleyRig,
  buildChemDistillationRig,
  buildChemGasCollectionRig,
  buildChemHeatingRefluxRig,
  buildChemTitrationRig,
  buildCompoundPulleyRig,
  buildCustomCircuitRig,
  buildInclinedPlanePulleyRig,
  buildPendulumPhasorRig,
} from '../utils/customRigPresets';
import {
  applyPhaseDegToShape,
  computePendulumUpdateFromDrag,
  computePhaseFromPhasorDrag,
  getDefaultSyncAmplitude,
  getPhaseDegFromShape,
  getSyncPartnerIds,
  isPhasorShapeId,
  isPhasorSyncCompatible,
  propagatePhasorSync,
  toggleSyncPartnerBidirectionally,
} from '../utils/phasorSync';
import {
  clampGravity,
  formatGravity,
  GRAVITY_PRESETS,
} from '../utils/gravity';
import { DiagramSvgRenderer } from './DiagramSvgRenderer';
import {
  DiagramPresetPreview,
  StarterRigPreview,
  type StarterRigKey,
} from './DiagramPresetPreview';
import { EnclosureSelectionPane } from './EnclosureSelectionPane';
import { PhasorEditorPanel } from './PhasorEditorPanel';
import { LinearNumberInput } from './LinearNumberInput';

interface Props {
  open: boolean;
  frame: DiagramFrameElement | null;
  onSave: (updated: DiagramFrameElement) => void;
  onClose: () => void;
}

type ModalTool = 'select' | 'sync-drag' | 'wire' | 'string' | 'spring' | 'tube';

const CIRCUIT_PALETTE_IDS = [
  'elec-node',
  'elec-ground',
  'elec-battery',
  'elec-dc-source',
  'elec-ac-source',
  'elec-resistor',
  'elec-capacitor',
  'elec-coil',
  'elec-transformer',
  'elec-diode-sym',
  'elec-led',
  'elec-zener',
  'elec-npn',
  'elec-nmos',
  'elec-pmos',
  'elec-opamp',
  'elec-switch',
  'elec-plug-key',
  'elec-pushbutton',
  'elec-relay',
  'elec-fuse',
  'elec-gate-and',
  'elec-gate-or',
  'elec-gate-not',
  'elec-gate-nand',
  'elec-gate-xor',
  'elec-antenna',
  'elec-voltmeter',
  'elec-ammeter',
  'elec-galvanometer',
  'elec-bulb',
  'elec-rheostat',
  'phasor-diagram',
  'linear-phasor',
];

const PULLEY_PALETTE_IDS = [
  'mech-fixed-support',
  'mech-anchor',
  'mech-pulley',
  'mech-knot',
  'mech-weight',
  'mech-mass-multi',
  'mech-spring',
  'mech-wedge',
  'mech-inclined-plane',
  'mech-rod',
  'fbd-atwood',
  'inclined-pulley',
  'fbd-pendulum',
  'fbd-spring-mass',
  'fbd-stacked-blocks',
  'fbd-angled-pull',
  'fbd-banked-road',
  'fbd-elevator',
  'fbd-ladder',
  'fbd-buoyancy',
];

const CHEMISTRY_PALETTE_IDS = [
  'chem-retort-stand',
  'chem-bunsen-burner',
  'chem-tripod-gauze',
  'titration-burette',
  'conical-flask',
  'round-bottom-flask',
  'graduated-beaker',
  'chem-test-tube',
  'chem-boiling-tube',
  'chem-separating-funnel',
  'chem-liebig-condenser',
  'chem-measuring-cylinder',
  'chem-gas-jar',
  'chem-water-trough',
  'chem-thermometer',
  'chem-evaporating-dish',
  'distillation-setup',
  'galvanic-cell',
  'benzene-ring',
  'cyclohexane-chair',
];

function cloneElements(els: BoardElement[]): BoardElement[] {
  return structuredClone(els);
}

export const DrawingEnclosureModal: React.FC<Props> = ({
  open,
  frame,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<DiagramFrameElement | null>(null);
  const [tool, setTool] = useState<ModalTool>('select');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [paletteTab, setPaletteTab] = useState<'circuit' | 'pulley' | 'chemistry'>('pulley');
  const [rightTab, setRightTab] = useState<'inspector' | 'selection'>('inspector');
  const [paletteSearch, setPaletteSearch] = useState('');
  const [zoom, setZoom] = useState(1);
  const [connectStart, setConnectStart] = useState<{ elId: string; portId: string; x: number; y: number } | null>(null);
  const [connectHover, setConnectHover] = useState<{ x: number; y: number } | null>(null);
  const [marqueeRect, setMarqueeRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [mechBadge, setMechBadge] = useState<string | null>(null);
  const [simPlaying, setSimPlaying] = useState(false);
  const [syncPlaying, setSyncPlaying] = useState(false);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);

  const selectedId = selectedIds.length > 0 ? selectedIds[selectedIds.length - 1] : null;
  const setSelectedId = useCallback((id: string | null) => {
    setSelectedIds(id ? [id] : []);
  }, []);

  const undoStackRef = useRef<BoardElement[][]>([]);
  const redoStackRef = useRef<BoardElement[][]>([]);
  const [histCount, setHistCount] = useState({ u: 0, r: 0 });
  const simSnapshotRef = useRef<BoardElement[] | null>(null);
  const simStateRef = useRef<GravitySimState | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && frame) {
      const cloned = structuredClone(frame);
      setDraft(cloned);
      setPaletteTab(
        cloned.frameKind === 'circuit'
          ? 'circuit'
          : cloned.frameKind === 'chemistry'
          ? 'chemistry'
          : 'pulley'
      );
      setRightTab('inspector');
      setSelectedIds(cloned.children[0]?.id ? [cloned.children[0].id] : []);
      setTool('select');
      setConnectStart(null);
      setMarqueeRect(null);
      setSimPlaying(false);
      setSyncPlaying(false);
      setEditingTextId(null);
      setZoom(1);
      undoStackRef.current = [];
      redoStackRef.current = [];
      setHistCount({ u: 0, r: 0 });
      simSnapshotRef.current = null;
      simStateRef.current = null;
    } else if (!open) {
      setSimPlaying(false);
      setSyncPlaying(false);
      setEditingTextId(null);
      setMarqueeRect(null);
    }
  }, [open, frame?.id]);

  // Ref mirroring latest draft for rAF gravity simulation
  const draftRef = useRef<DiagramFrameElement | null>(null);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  // Real-time Gravity Physics Simulation Loop
  useEffect(() => {
    if (!simPlaying || !open) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.004, (now - last) / 1000));
      last = now;
      const cur = draftRef.current;
      if (cur && simStateRef.current) {
        const nextChildren = stepGravitySimulation(
          cur.children,
          simStateRef.current,
          cur.gravity ?? 9.81,
          dt,
          { width: cur.canvasWidth, height: cur.canvasHeight }
        );
        setDraft((prev) => (prev ? { ...prev, children: nextChildren } : prev));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [simPlaying, open]);

  // Real-time Multi-Pendulum & Bidirectional Phasor ↔ Oscillator Sync Loop
  useEffect(() => {
    if (!syncPlaying || !open) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.005, (now - last) / 1000));
      last = now;
      setDraft((prev) => {
        if (!prev) return prev;
        let next = prev.children;
        const hasLink = (c: ShapeElement) =>
          c.syncEnabled !== false && getSyncPartnerIds(c).length > 0;

        // 1. Advance every active Phasor driver and propagate to ALL linked pendulums/oscillators
        const visited = new Set<string>();
        const phasors = next.filter(
          (c): c is ShapeElement => c.type === 'shape' && isPhasorShapeId(c.shapeId)
        );
        for (const ph of phasors) {
          if (visited.has(ph.id)) continue;
          const speed = Math.max(0.2, Math.min(4, ph.syncSpeed ?? 1));
          const nextPhase = (getPhaseDegFromShape(ph) + dt * 95 * speed) % 360;
          const updated = applyPhaseDegToShape(ph, nextPhase - (ph.syncPhaseOffsetDeg ?? 0));
          if (hasLink(ph)) {
            next = propagatePhasorSync(next, updated);
            visited.add(ph.id);
            for (const pid of getSyncPartnerIds(ph)) visited.add(pid);
          } else {
            next = next.map((c) => (c.id === ph.id ? updated : c));
            visited.add(ph.id);
          }
        }

        // 2. Also animate every remaining pendulum / spring independently (multiple pendulums can move!)
        const others = next.filter(
          (c): c is ShapeElement =>
            c.type === 'shape' &&
            !visited.has(c.id) &&
            isPhasorSyncCompatible(c.shapeId) &&
            (c.shapeId === 'fbd-pendulum' || c.shapeId === 'fbd-spring-mass' || hasLink(c))
        );
        for (const osc of others) {
          if (visited.has(osc.id)) continue;
          const speed = Math.max(0.2, Math.min(4, osc.syncSpeed ?? 1));
          const nextPhase = (getPhaseDegFromShape(osc) + dt * 95 * speed) % 360;
          const updated = applyPhaseDegToShape(osc, nextPhase - (osc.syncPhaseOffsetDeg ?? 0));
          if (hasLink(osc)) {
            next = propagatePhasorSync(next, updated);
            visited.add(osc.id);
            for (const pid of getSyncPartnerIds(osc)) visited.add(pid);
          } else {
            next = next.map((c) => (c.id === osc.id ? updated : c));
            visited.add(osc.id);
          }
        }

        return { ...prev, children: next };
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [syncPlaying, open]);

  const pushHistory = useCallback((els: BoardElement[]) => {
    undoStackRef.current = [...undoStackRef.current.slice(-49), cloneElements(els)];
    redoStackRef.current = [];
    setHistCount({ u: undoStackRef.current.length, r: 0 });
  }, []);

  const handleUndo = () => {
    if (!draft || undoStackRef.current.length === 0) return;
    setSimPlaying(false);
    redoStackRef.current = [...redoStackRef.current, cloneElements(draft.children)];
    const prev = undoStackRef.current[undoStackRef.current.length - 1];
    undoStackRef.current = undoStackRef.current.slice(0, -1);
    setDraft({ ...draft, children: prev });
    setHistCount({ u: undoStackRef.current.length, r: redoStackRef.current.length });
  };

  const handleRedo = () => {
    if (!draft || redoStackRef.current.length === 0) return;
    setSimPlaying(false);
    undoStackRef.current = [...undoStackRef.current, cloneElements(draft.children)];
    const next = redoStackRef.current[redoStackRef.current.length - 1];
    redoStackRef.current = redoStackRef.current.slice(0, -1);
    setDraft({ ...draft, children: next });
    setHistCount({ u: undoStackRef.current.length, r: redoStackRef.current.length });
  };

  const toggleSim = () => {
    if (!draft) return;
    if (!simPlaying) {
      if (!simSnapshotRef.current) {
        simSnapshotRef.current = cloneElements(draft.children);
      }
      simStateRef.current = createGravitySimState(draft.children);
      setSimPlaying(true);
    } else {
      setSimPlaying(false);
    }
  };

  const resetSim = () => {
    setSimPlaying(false);
    if (draft && simSnapshotRef.current) {
      setDraft({ ...draft, children: cloneElements(simSnapshotRef.current) });
    }
    simSnapshotRef.current = null;
    simStateRef.current = null;
  };

  const updateChild = useCallback((el: BoardElement) => {
    setDraft((prev) => {
      if (!prev) return prev;
      if (el.type === 'shape' && isPhasorSyncCompatible(el.shapeId)) {
        const old = prev.children.find((c) => c.id === el.id);
        const paramsChanged =
          old?.type === 'shape' && JSON.stringify(old.params) !== JSON.stringify(el.params);
        if (paramsChanged) {
          return {
            ...prev,
            children: propagatePhasorSync(prev.children, el),
          };
        }
      }
      return {
        ...prev,
        children: prev.children.map((c) => (c.id === el.id ? el : c)),
      };
    });
  }, []);

  const addNode = (preset: DiagramPreset) => {
    if (!draft) return;
    setSimPlaying(false);
    pushHistory(draft.children);
    const x = Math.round(Math.max(16, (draft.canvasWidth - preset.defaultWidth) / 2 + (Math.random() * 40 - 20)));
    const y = Math.round(Math.max(16, (draft.canvasHeight - preset.defaultHeight) / 2 + (Math.random() * 40 - 20)));
    const el: ShapeElement = {
      id: `${preset.id}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      type: 'shape',
      shapeId: preset.id,
      category: preset.category,
      title: preset.title,
      x,
      y,
      width: preset.defaultWidth,
      height: preset.defaultHeight,
      rotation: 0,
      opacity: 1,
      locked: preset.id === 'mech-fixed-support' || preset.id === 'mech-anchor',
      aboveInk: true,
      styleMode: 'solid',
      strokeColor: preset.defaultStroke || '#0F172A',
      fillColor: preset.defaultFill || '#DBEAFE',
      strokeWidth: 2,
      lineStyle: 'solid',
      showLabels: true,
      showDimensions: false,
      labels: preset.labels.map((l) => ({ ...l, id: `lbl-${Math.random().toString(36).slice(2, 6)}` })),
      dimensions: preset.dimensions.map((d) => ({ ...d })),
      params: getDefaultParamsForShape(preset.id),
      ...(preset.id === 'linear-phasor' ? { phasorMode: 'both' as const } : {}),
    };
    setDraft({ ...draft, children: [...draft.children, el] });
    setSelectedId(el.id);
    setTool('select');
  };

  const addStarterRig = (rig: StarterRigKey) => {
    if (!draft) return;
    setSimPlaying(false);
    setSyncPlaying(false);
    pushHistory(draft.children);
    const built =
      rig === 'circuit'
        ? buildCustomCircuitRig(36, 28)
        : rig === 'atwood'
          ? buildAtwoodPulleyRig(120, 22)
          : rig === 'inclined-plane'
            ? buildInclinedPlanePulleyRig(52, 46)
            : rig === 'pendulum-phasor'
              ? buildPendulumPhasorRig(24, 34)
              : rig === 'chem-titration'
                ? buildChemTitrationRig(78, 22)
                : rig === 'chem-distillation'
                  ? buildChemDistillationRig(36, 28)
                  : rig === 'chem-gas'
                    ? buildChemGasCollectionRig(44, 30)
                    : rig === 'chem-heating'
                      ? buildChemHeatingRefluxRig(98, 22)
                      : buildCompoundPulleyRig(105, 18);
    simSnapshotRef.current = null;
    simStateRef.current = null;
    const isChemRig = rig.startsWith('chem-');
    const nextKind: DiagramFrameKind =
      rig === 'circuit'
        ? 'circuit'
        : isChemRig
          ? 'chemistry'
          : rig === 'pendulum-phasor'
            ? 'mixed'
            : 'pulley-fbd';
    setDraft({
      ...draft,
      frameKind: nextKind,
      borderColor:
        nextKind === 'circuit'
          ? '#F59E0B'
          : nextKind === 'chemistry'
            ? '#0D9488'
            : '#3B82F6',
      showGravityBadge: nextKind !== 'circuit' && nextKind !== 'chemistry',
      children: [...draft.children, ...built],
    });
    setSelectedId(built[0]?.id || null);
    setTool('select');
  };

  const addTextLabel = () => {
    if (!draft) return;
    pushHistory(draft.children);
    const tx: TextElement = {
      id: `txt-${Date.now().toString(36)}`,
      type: 'text',
      x: 32,
      y: 28,
      width: 180,
      height: 36,
      rotation: 0,
      opacity: 1,
      locked: false,
      content: 'Note / Label',
      fontSize: 13,
      fontFamily: 'sans',
      color: '#0F172A',
      backgroundColor: 'transparent',
      align: 'left',
      bold: true,
      italic: false,
    };
    setDraft({ ...draft, children: [...draft.children, tx] });
    setSelectedId(tx.id);
    setTool('select');
  };

  const deleteIds = (ids: string[]) => {
    if (!draft || ids.length === 0) return;
    const delSet = new Set(ids);
    setSimPlaying(false);
    pushHistory(draft.children);
    setDraft({
      ...draft,
      children: draft.children.filter(
        (c) =>
          !delSet.has(c.id) &&
          !(
            c.type === 'connector' &&
            ((c.fromElementId && delSet.has(c.fromElementId)) ||
              (c.toElementId && delSet.has(c.toElementId)))
          )
      ),
    });
    setSelectedIds((prev) => prev.filter((id) => !delSet.has(id)));
  };

  const duplicateIds = (ids: string[]) => {
    if (!draft || ids.length === 0) return;
    const srcSet = new Set(ids);
    const sources = draft.children.filter((c) => srcSet.has(c.id) && c.type !== 'connector');
    if (sources.length === 0) return;
    pushHistory(draft.children);
    const copies = sources.map((src, idx) => ({
      ...structuredClone(src),
      id: `${src.type}-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      x: Math.min(draft.canvasWidth - src.width, src.x + 20),
      y: Math.min(draft.canvasHeight - src.height, src.y + 20),
    })) as BoardElement[];
    setDraft({ ...draft, children: [...draft.children, ...copies] });
    setSelectedIds(copies.map((c) => c.id));
  };

  const reorderElement = (id: string, dir: 'up' | 'down' | 'front' | 'back') => {
    if (!draft) return;
    const idx = draft.children.findIndex((c) => c.id === id);
    if (idx === -1) return;
    const next = [...draft.children];
    const [item] = next.splice(idx, 1);
    let target = idx;
    if (dir === 'up') target = Math.min(next.length, idx + 1);
    else if (dir === 'down') target = Math.max(0, idx - 1);
    else if (dir === 'front') target = next.length;
    else if (dir === 'back') target = 0;
    if (target === idx) return;
    pushHistory(draft.children);
    next.splice(target, 0, item);
    setDraft({ ...draft, children: next });
  };

  const batchVisibility = (ids: string[], visible: boolean) => {
    if (!draft || ids.length === 0) return;
    const set = new Set(ids);
    pushHistory(draft.children);
    setDraft({
      ...draft,
      children: draft.children.map((c) => (set.has(c.id) ? { ...c, visible } : c)),
    });
  };

  const batchLock = (ids: string[], locked: boolean) => {
    if (!draft || ids.length === 0) return;
    const set = new Set(ids);
    pushHistory(draft.children);
    setDraft({
      ...draft,
      children: draft.children.map((c) => (set.has(c.id) ? { ...c, locked } : c)),
    });
  };

  const deleteSelected = () => {
    if (selectedIds.length > 0) deleteIds(selectedIds);
  };

  const duplicateSelected = () => {
    if (selectedIds.length > 0) duplicateIds(selectedIds);
  };

  const selectedEl = useMemo(
    () => draft?.children.find((c) => c.id === selectedId) || null,
    [draft?.children, selectedId]
  );

  // Gravity system summary for hanging weights & multi-port masses inside the enclosure
  const systemGravityInfo = useMemo(() => {
    if (!draft) return null;
    const g = draft.gravity ?? 9.81;
    const weights = draft.children.filter(
      (c): c is ShapeElement =>
        c.type === 'shape' && (c.shapeId === 'mech-weight' || c.shapeId === 'mech-mass-multi')
    );
    if (weights.length === 0) return null;
    const masses = weights.map((w) => getSetupParam(w.shapeId, w.params, 'mass'));
    const totalMass = masses.reduce((a, b) => a + b, 0);
    const hasPulley = draft.children.some((c) => c.type === 'shape' && c.shapeId === 'mech-pulley');
    let atwoodLine: { a: number; T: number } | null = null;
    if (hasPulley && weights.length === 2) {
      const [m1, m2] = masses;
      const a = (Math.abs(m2 - m1) * g) / Math.max(0.5, m1 + m2);
      const T = (2 * m1 * m2 * g) / Math.max(0.5, m1 + m2);
      atwoodLine = { a, T };
    }
    return { count: weights.length, totalMass, totalWeight: totalMass * g, atwoodLine };
  }, [draft]);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left) / zoom,
      y: (clientY - rect.top) / zoom,
    };
  };

  const startDrag = (el: BoardElement, e: React.PointerEvent) => {
    if (!draft || (tool !== 'select' && tool !== 'sync-drag') || el.type === 'connector') return;
    e.stopPropagation();

    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      setSelectedIds((prev) =>
        prev.includes(el.id) ? prev.filter((id) => id !== el.id) : [...prev, el.id]
      );
      return;
    }

    // Direct interactive Phasor ↔ Pendulum drag-sync editing!
    if (
      (tool === 'sync-drag' || (el.type === 'shape' && el.dragSyncEnabled)) &&
      el.type === 'shape' &&
      (isPhasorShapeId(el.shapeId) || el.shapeId === 'fbd-pendulum')
    ) {
      setSimPlaying(false);
      setSyncPlaying(false);
      setSelectedId(el.id);
      pushHistory(draft.children);
      const applyPointer = (clientX: number, clientY: number) => {
        const pt = toCanvasCoords(clientX, clientY);
        const lx = pt.x - el.x;
        const ly = pt.y - el.y;
        setDraft((prev) => {
          if (!prev) return prev;
          const liveShape = prev.children.find((c): c is ShapeElement => c.id === el.id && c.type === 'shape');
          if (!liveShape) return prev;
          if (isPhasorShapeId(liveShape.shapeId)) {
            const newDeg = computePhaseFromPhasorDrag(liveShape, lx, ly);
            const updated: ShapeElement = {
              ...liveShape,
              params: { ...(liveShape.params || {}), omegaT: Math.round(newDeg) },
            };
            setMechBadge(`Phasor ωt = ${Math.round(newDeg)}° → syncing linked pendulums`);
            return { ...prev, children: propagatePhasorSync(prev.children, updated) };
          }
          if (liveShape.shapeId === 'fbd-pendulum') {
            const updated = computePendulumUpdateFromDrag(liveShape, lx, ly);
            setMechBadge(`Pendulum θ = ${updated.params?.angle ?? 0}° → syncing phasor`);
            return { ...prev, children: propagatePhasorSync(prev.children, updated) };
          }
          return prev;
        });
      };
      applyPointer(e.clientX, e.clientY);
      const onMove = (ev: PointerEvent) => applyPointer(ev.clientX, ev.clientY);
      const onUp = () => {
        setMechBadge(null);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
      return;
    }

    const activeGroup = selectedIds.includes(el.id) && selectedIds.length > 1 ? selectedIds : [el.id];
    if (!selectedIds.includes(el.id)) {
      setSelectedIds([el.id]);
    }
    if (el.locked) return;
    setSimPlaying(false);
    pushHistory(draft.children);

    const sx = e.clientX;
    const sy = e.clientY;
    const baseChildren = draft.children;
    const origPosMap = new Map<string, { x: number; y: number }>();
    for (const item of baseChildren) {
      if (activeGroup.includes(item.id) && !item.locked && item.type !== 'connector') {
        origPosMap.set(item.id, { x: item.x, y: item.y });
      }
    }

    const isMech =
      activeGroup.length === 1 &&
      el.type === 'shape' &&
      (el.shapeId.startsWith('mech-') || el.shapeId === 'inclined-pulley') &&
      baseChildren.some(
        (c) => c.type === 'connector' && (c.fromElementId === el.id || c.toElementId === el.id)
      );
    const mechSession: MechanicsDragSession | null = isMech
      ? createMechanicsDragSession(el.id, baseChildren)
      : null;

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - sx) / zoom;
      const dy = (ev.clientY - sy) / zoom;
      if (mechSession) {
        const res = solveMechanicsDrag(mechSession, baseChildren, dx, dy);
        setMechBadge(res.stateTag);
        setDraft((prev) => (prev ? { ...prev, children: res.elements } : prev));
      } else {
        setDraft((prev) =>
          prev
            ? {
                ...prev,
                children: prev.children.map((item) => {
                  const orig = origPosMap.get(item.id);
                  if (!orig) return item;
                  return {
                    ...item,
                    x: Math.max(0, Math.min(prev.canvasWidth - item.width, orig.x + dx)),
                    y: Math.max(0, Math.min(prev.canvasHeight - item.height, orig.y + dy)),
                  };
                }),
              }
            : prev
        );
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

  const handlePortClick = (el: BoardElement, portId: string, px: number, py: number) => {
    if (!draft || tool === 'select' || tool === 'sync-drag') return;
    if (!connectStart) {
      setConnectStart({ elId: el.id, portId, x: px, y: py });
      return;
    }
    if (connectStart.elId === el.id && connectStart.portId === portId) {
      setConnectStart(null);
      return;
    }
    pushHistory(draft.children);
    const kind: ConnectorKind = tool;
    const dist = Math.max(20, Math.hypot(px - connectStart.x, py - connectStart.y));
    const conn: ConnectorElement = {
      id: `conn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      type: 'connector',
      x: Math.min(connectStart.x, px),
      y: Math.min(connectStart.y, py),
      width: Math.max(4, Math.abs(px - connectStart.x)),
      height: Math.max(4, Math.abs(py - connectStart.y)),
      rotation: 0,
      opacity: 1,
      locked: false,
      fromX: connectStart.x,
      fromY: connectStart.y,
      toX: px,
      toY: py,
      fromElementId: connectStart.elId,
      fromPortId: connectStart.portId,
      toElementId: el.id,
      toPortId: portId,
      connectorKind: kind,
      routeStyle: kind === 'wire' || kind === 'tube' ? 'ortho' : 'straight',
      arrowStart: false,
      arrowEnd: false,
      strokeColor: kind === 'spring' ? '#059669' : kind === 'tube' ? '#334155' : '#0F172A',
      strokeWidth: kind === 'string' || kind === 'tube' ? 2.4 : 2.1,
      dashed: false,
      naturalLength: dist,
      allowSlack: kind === 'string',
      stiffness: 120,
    };
    setDraft({ ...draft, children: [...draft.children, conn] });
    setSelectedId(conn.id);
    setConnectStart(null);
    setConnectHover(null);
  };

  if (!open || !draft) return null;

  const isCircuit = draft.frameKind === 'circuit';
  const isChem = draft.frameKind === 'chemistry';
  const paletteIds =
    paletteTab === 'circuit'
      ? CIRCUIT_PALETTE_IDS
      : paletteTab === 'chemistry'
        ? CHEMISTRY_PALETTE_IDS
        : PULLEY_PALETTE_IDS;
  const q = paletteSearch.trim().toLowerCase();
  const paletteItems = paletteIds
    .map((id) => DIAGRAM_LIBRARY.find((d) => d.id === id))
    .filter((d): d is DiagramPreset => Boolean(d))
    .filter((d) => !q || d.title.toLowerCase().includes(q) || d.id.toLowerCase().includes(q) || d.examScope.toLowerCase().includes(q));

  const connectors = draft.children.filter((c): c is ConnectorElement => c.type === 'connector');
  const shapes = draft.children.filter((c): c is ShapeElement => c.type === 'shape');
  const texts = draft.children.filter((c): c is TextElement => c.type === 'text');

  return (
    <div className="fixed inset-0 z-[1200] bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-[1260px] h-[92vh] flex flex-col overflow-hidden">
        {/* Google Docs Drawing-style Top Header Bar */}
        <header className="h-14 shrink-0 px-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                isCircuit
                  ? 'bg-amber-100 text-amber-700'
                  : isChem
                    ? 'bg-teal-100 text-teal-700'
                    : 'bg-blue-100 text-blue-700'
              }`}
            >
              {isCircuit ? (
                <Zap className="w-4 h-4" />
              ) : isChem ? (
                <FlaskConical className="w-4 h-4" />
              ) : (
                <Scale className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <input
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  className="text-sm font-bold text-slate-900 bg-transparent hover:bg-white focus:bg-white border border-transparent focus:border-blue-500 rounded px-1.5 py-0.5 outline-none min-w-[150px] max-w-[280px] truncate"
                  placeholder="Drawing Title..."
                />
                <span className="hidden md:inline text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-600">
                  Drawing Enclosure
                </span>
              </div>
              <div className="text-[10px] text-slate-500 px-1.5">
                Double-click anytime to edit ·{' '}
                {isChem
                  ? 'Glassware, Stand & Delivery Tube Lab'
                  : isCircuit
                    ? 'Schematic Nodes & Orthogonal Wires'
                    : `g = ${formatGravity(draft.gravity ?? 9.81)}`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSimPlaying(false);
                onClose();
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setSimPlaying(false);
                onSave(draft);
              }}
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
            >
              <Check className="w-3.5 h-3.5" />
              Save &amp; Close
            </button>
          </div>
        </header>

        {/* Drawing Toolbar */}
        <div className="h-11 shrink-0 px-3 border-b border-slate-200 bg-white flex items-center gap-1.5 overflow-x-auto text-xs">
          {(
            [
              { id: 'select' as ModalTool, label: 'Select', icon: <MousePointer2 className="w-3.5 h-3.5" /> },
              { id: 'sync-drag' as ModalTool, label: 'Drag Sync', icon: <Move className="w-3.5 h-3.5 text-fuchsia-600" /> },
              { id: 'wire' as ModalTool, label: 'Wire', icon: <Zap className="w-3.5 h-3.5 text-amber-600" /> },
              { id: 'string' as ModalTool, label: 'String', icon: <Waypoints className="w-3.5 h-3.5 text-slate-700" /> },
              { id: 'spring' as ModalTool, label: 'Spring', icon: <Scale className="w-3.5 h-3.5 text-emerald-600" /> },
              { id: 'tube' as ModalTool, label: 'Tube', icon: <Pipette className="w-3.5 h-3.5 text-teal-600" /> },
            ]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTool(t.id);
                setConnectStart(null);
              }}
              className={`h-7 px-2.5 rounded-md border font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                tool === t.id
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}

          <div className="h-5 w-px bg-slate-200 mx-1" />

          <button
            type="button"
            onClick={() => {
              pushHistory(draft.children);
              setDraft({ ...draft, children: alignMechanicalStringsOrtho(draft.children) });
            }}
            className="h-7 px-2 rounded-md border border-slate-200 hover:bg-slate-100 font-medium inline-flex items-center gap-1 shrink-0"
            title="Auto-align strings vertically & horizontally"
          >
            <AlignHorizontalJustifyCenter className="w-3.5 h-3.5 text-emerald-600" />
            V/H Align
          </button>

          <button
            type="button"
            onClick={addTextLabel}
            className="h-7 px-2 rounded-md border border-slate-200 hover:bg-slate-100 font-medium inline-flex items-center gap-1 shrink-0"
          >
            <Type className="w-3.5 h-3.5 text-indigo-600" />
            Label
          </button>

          <button
            type="button"
            onClick={() => setDraft({ ...draft, showGrid: !draft.showGrid })}
            className={`h-7 px-2 rounded-md border font-medium inline-flex items-center gap-1 shrink-0 ${
              draft.showGrid ? 'border-slate-400 bg-slate-100 text-slate-900' : 'border-slate-200 text-slate-600'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            Grid
          </button>

          <button
            type="button"
            onClick={() => setRightTab((t) => (t === 'selection' ? 'inspector' : 'selection'))}
            className={`h-7 px-2.5 rounded-md border font-semibold inline-flex items-center gap-1 shrink-0 transition-colors ${
              rightTab === 'selection'
                ? 'border-blue-600 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
            title="Toggle Selection Pane (layers, visibility, lock, z-order)"
          >
            <ListChecks className="w-3.5 h-3.5" />
            Selection Pane ({draft.children.length})
          </button>

          <div className="h-5 w-px bg-slate-200 mx-1" />

          {/* Gravity Simulation Controls */}
          <button
            type="button"
            onClick={toggleSim}
            className={`h-7 px-2.5 rounded-md border font-bold inline-flex items-center gap-1 shrink-0 transition-colors ${
              simPlaying
                ? 'border-rose-500 bg-rose-50 text-rose-700'
                : 'border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-700'
            }`}
          >
            {simPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {simPlaying ? 'Pause Gravity' : 'Simulate Gravity'}
          </button>
          {simSnapshotRef.current && (
            <button
              type="button"
              onClick={resetSim}
              className="h-7 px-2 rounded-md border border-slate-200 hover:bg-slate-100 font-medium inline-flex items-center gap-1 shrink-0"
              title="Reset to pre-simulation positions"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}

          <div className="flex-1" />

          <button
            type="button"
            disabled={histCount.u === 0}
            onClick={handleUndo}
            className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30"
            title="Undo"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={histCount.r === 0}
            onClick={handleRedo}
            className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30"
            title="Redo"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <div className="h-5 w-px bg-slate-200 mx-0.5" />

          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
            className="p-1.5 rounded hover:bg-slate-100"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[11px] font-semibold w-10 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(2))))}
            className="p-1.5 rounded hover:bg-slate-100"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Main 3-Column Body */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Left Visual Component Library */}
          <aside className="w-[260px] sm:w-[286px] shrink-0 border-r border-slate-200 bg-slate-50/80 flex flex-col min-h-0">
            <div className="p-2 border-b border-slate-200 space-y-1.5">
              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={() => setPaletteTab('pulley')}
                  className={`py-1.5 px-1 rounded-md text-[10.5px] font-bold transition-colors truncate ${
                    paletteTab === 'pulley' ? 'bg-blue-600 text-white shadow-xs' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Pulley / FBD
                </button>
                <button
                  type="button"
                  onClick={() => setPaletteTab('circuit')}
                  className={`py-1.5 px-1 rounded-md text-[10.5px] font-bold transition-colors truncate ${
                    paletteTab === 'circuit' ? 'bg-amber-500 text-white shadow-xs' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Circuit
                </button>
                <button
                  type="button"
                  onClick={() => setPaletteTab('chemistry')}
                  className={`py-1.5 px-1 rounded-md text-[10.5px] font-bold transition-colors truncate ${
                    paletteTab === 'chemistry' ? 'bg-teal-600 text-white shadow-xs' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Chemistry
                </button>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={paletteSearch}
                  onChange={(e) => setPaletteSearch(e.target.value)}
                  placeholder={`Search ${
                    paletteTab === 'circuit'
                      ? 'circuit symbols'
                      : paletteTab === 'chemistry'
                        ? 'chemistry apparatus'
                        : 'FBD parts'
                  }...`}
                  className="w-full h-7 pl-7 pr-6 rounded-md border border-slate-200 bg-white text-[11px] text-slate-800 placeholder:text-slate-400 outline-none focus:border-blue-500"
                />
                {paletteSearch && (
                  <button
                    type="button"
                    onClick={() => setPaletteSearch('')}
                    aria-label="Clear search"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-3">
              {paletteItems.length === 0 ? (
                <div className="py-6 text-center text-[11px] text-slate-400">
                  No components match &ldquo;{paletteSearch}&rdquo;
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  {paletteItems.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => addNode(preset)}
                      title={`Add ${preset.title}`}
                      className="group p-1.5 rounded-lg border border-slate-200 bg-white hover:border-blue-500 hover:bg-blue-50/40 hover:shadow-xs text-center flex flex-col gap-1 transition-all relative"
                    >
                      <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-blue-600 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center shadow-xs transition-opacity z-10 pointer-events-none">
                        <Plus className="w-2.5 h-2.5" />
                      </span>
                      <DiagramPresetPreview preset={preset} boxWidth={108} boxHeight={60} />
                      <span className="text-[10px] font-semibold text-slate-700 group-hover:text-blue-700 leading-tight line-clamp-2 min-h-[24px] flex items-center justify-center px-0.5">
                        {preset.title}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div className="border-t border-slate-200 pt-2.5 space-y-1.5">
                <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 px-1">
                  {paletteTab === 'chemistry' ? 'Chemistry Apparatus Setups' : 'Starter Setups & Rigs'}
                </div>
                {(() => {
                  const chemRigs = [
                    {
                      rig: 'chem-titration' as StarterRigKey,
                      label: 'Acid-Base Titration Setup',
                      cls: 'border-teal-200 hover:border-teal-400 bg-teal-50/60 hover:bg-teal-50 text-teal-950',
                    },
                    {
                      rig: 'chem-distillation' as StarterRigKey,
                      label: 'Liebig Distillation Setup',
                      cls: 'border-cyan-200 hover:border-cyan-400 bg-cyan-50/60 hover:bg-cyan-50 text-cyan-950',
                    },
                    {
                      rig: 'chem-gas' as StarterRigKey,
                      label: 'Gas Collection (Water Trough)',
                      cls: 'border-sky-200 hover:border-sky-400 bg-sky-50/60 hover:bg-sky-50 text-sky-950',
                    },
                    {
                      rig: 'chem-heating' as StarterRigKey,
                      label: 'Heating & Reflux Setup',
                      cls: 'border-rose-200 hover:border-rose-400 bg-rose-50/60 hover:bg-rose-50 text-rose-950',
                    },
                  ];
                  const physicsCircuitRigs = [
                    {
                      rig: 'atwood' as StarterRigKey,
                      label: 'Atwood Pulley',
                      cls: 'border-sky-200 hover:border-sky-400 bg-sky-50/60 hover:bg-sky-50 text-sky-950',
                    },
                    {
                      rig: 'compound' as StarterRigKey,
                      label: 'Compound Pulley',
                      cls: 'border-emerald-200 hover:border-emerald-400 bg-emerald-50/60 hover:bg-emerald-50 text-emerald-950',
                    },
                    {
                      rig: 'inclined-plane' as StarterRigKey,
                      label: 'Inclined Plane & Pulley',
                      cls: 'border-indigo-200 hover:border-indigo-400 bg-indigo-50/60 hover:bg-indigo-50 text-indigo-950',
                    },
                    {
                      rig: 'circuit' as StarterRigKey,
                      label: 'Circuit Node Loop',
                      cls: 'border-amber-200 hover:border-amber-400 bg-amber-50/60 hover:bg-amber-50 text-amber-950',
                    },
                    {
                      rig: 'pendulum-phasor' as StarterRigKey,
                      label: 'Pendulum ↔ Phasor Sync',
                      cls: 'border-fuchsia-200 hover:border-fuchsia-400 bg-fuchsia-50/60 hover:bg-fuchsia-50 text-fuchsia-950',
                    },
                  ];
                  const ordered =
                    paletteTab === 'chemistry'
                      ? [...chemRigs, ...physicsCircuitRigs]
                      : paletteTab === 'circuit'
                        ? [physicsCircuitRigs[3], physicsCircuitRigs[4], ...chemRigs, ...physicsCircuitRigs.slice(0, 3)]
                        : [...physicsCircuitRigs, ...chemRigs];
                  return ordered.map((item) => (
                    <button
                      key={item.rig}
                      type="button"
                      onClick={() => addStarterRig(item.rig)}
                      title={`Insert ${item.label}`}
                      className={`group w-full p-1.5 rounded-lg border text-left flex flex-col gap-1 transition-all hover:shadow-xs ${item.cls}`}
                    >
                      <StarterRigPreview rig={item.rig} boxWidth={242} boxHeight={74} />
                      <div className="flex items-center justify-between px-1">
                        <span className="text-[10.5px] font-bold">{item.label}</span>
                        <span className="text-[9.5px] font-semibold opacity-60 group-hover:opacity-100 inline-flex items-center gap-0.5">
                          <Plus className="w-2.5 h-2.5" />
                          Add
                        </span>
                      </div>
                    </button>
                  ));
                })()}
              </div>
            </div>
          </aside>

          {/* Center Enclosed Canvas */}
          <main
            className="flex-1 overflow-auto bg-[#E8EEF5] p-6 flex items-center justify-center relative"
            onPointerDown={() => {
              setSelectedIds([]);
              setConnectStart(null);
              setEditingTextId(null);
            }}
          >
            {tool !== 'select' && (
              <div className="fixed top-[120px] left-1/2 -translate-x-1/2 z-[1220] px-3.5 py-1.5 rounded-full bg-slate-900/95 text-white text-[11px] font-semibold shadow-lg pointer-events-none flex items-center gap-3">
                {tool === 'sync-drag' ? (
                  <span>
                    Drag directly on a <b>Phasor</b> tip/track to swing pendulums, or drag a <b>Pendulum bob</b> to rotate phasors
                  </span>
                ) : (
                  <>
                    <span>
                      {connectStart
                        ? `Click a destination port dot to complete ${tool}`
                        : `Connect (${tool}) — click any port dot to start`}
                    </span>
                    <span className="hidden sm:inline-flex items-center gap-2 text-[10px] font-normal text-slate-300 border-l border-white/20 pl-2.5">
                      <span className="inline-flex items-center gap-1"><i className="w-2 h-2 rounded-full bg-amber-400 inline-block" />Terminal</span>
                      <span className="inline-flex items-center gap-1"><i className="w-2 h-2 rounded-full bg-rose-400 inline-block" />Mount</span>
                      <span className="inline-flex items-center gap-1"><i className="w-2 h-2 rounded-full bg-violet-400 inline-block" />Axle</span>
                      <span className="inline-flex items-center gap-1"><i className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />Rim</span>
                    </span>
                  </>
                )}
              </div>
            )}
            {(mechBadge || simPlaying) && (
              <div className="absolute top-3 right-3 z-20 px-2.5 py-1 rounded-full bg-indigo-950/90 text-white text-[10.5px] font-mono font-bold shadow">
                {simPlaying ? `SIMULATING · g = ${formatGravity(draft.gravity ?? 9.81)}` : mechBadge}
              </div>
            )}

            <div
              ref={canvasRef}
              onPointerDown={(e) => {
                if (tool !== 'select') return;
                e.stopPropagation();
                setConnectStart(null);
                setEditingTextId(null);
                const additive = e.shiftKey || e.metaKey || e.ctrlKey;
                const baseSelection = additive ? [...selectedIds] : [];
                const startPt = toCanvasCoords(e.clientX, e.clientY);
                let latestRect: { x: number; y: number; w: number; h: number } | null = null;
                const onMove = (ev: PointerEvent) => {
                  const curPt = toCanvasCoords(ev.clientX, ev.clientY);
                  const x = Math.min(startPt.x, curPt.x);
                  const y = Math.min(startPt.y, curPt.y);
                  const w = Math.abs(curPt.x - startPt.x);
                  const h = Math.abs(curPt.y - startPt.y);
                  if (w > 4 || h > 4) {
                    latestRect = { x, y, w, h };
                    setMarqueeRect(latestRect);
                  }
                };
                const onUp = () => {
                  window.removeEventListener('pointermove', onMove);
                  window.removeEventListener('pointerup', onUp);
                  window.removeEventListener('pointercancel', onUp);
                  setMarqueeRect(null);
                  if (latestRect && draft) {
                    const r = latestRect;
                    const hitIds = draft.children
                      .filter((c) => {
                        if (c.visible === false || c.type === 'connector') return false;
                        return (
                          c.x + c.width >= r.x &&
                          c.x <= r.x + r.w &&
                          c.y + c.height >= r.y &&
                          c.y <= r.y + r.h
                        );
                      })
                      .map((c) => c.id);
                    const merged = additive
                      ? Array.from(new Set([...baseSelection, ...hitIds]))
                      : hitIds;
                    setSelectedIds(merged);
                  } else if (!additive) {
                    setSelectedIds([]);
                  }
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
                window.addEventListener('pointercancel', onUp);
              }}
              onPointerMove={(e) => {
                if (connectStart) {
                  setConnectHover(toCanvasCoords(e.clientX, e.clientY));
                }
              }}
              style={{
                width: draft.canvasWidth,
                height: draft.canvasHeight,
                backgroundColor: draft.backgroundColor || '#FFFFFF',
                borderColor: draft.borderColor || '#3B82F6',
                borderWidth: draft.borderWidth ?? 1.5,
                borderRadius: draft.borderRadius ?? 12,
                transform: `scale(${zoom})`,
                transformOrigin: 'center center',
              }}
              className="relative shrink-0 border shadow-xl overflow-hidden"
            >
              {/* Grid Background */}
              {draft.showGrid !== false && (
                <svg className="absolute inset-0 w-full h-full pointer-events-none">
                  <defs>
                    <pattern id="enclosure-modal-grid" width={20} height={20} patternUnits="userSpaceOnUse">
                      <circle cx={1} cy={1} r={0.95} fill="#CBD5E1" />
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#enclosure-modal-grid)" />
                </svg>
              )}

              {/* Empty-canvas quick start templates */}
              {draft.children.length === 0 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center pointer-events-none">
                  <div className="text-xs font-bold text-slate-600">
                    Add nodes from the left panel and connect ports with Wire, String, Spring, or Tube — or pick a starter:
                  </div>
                  <div className="flex flex-wrap justify-center gap-2 pointer-events-auto">
                    <button
                      type="button"
                      onClick={() => addStarterRig('circuit')}
                      className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold shadow-xs"
                    >
                      Circuit Node Loop
                    </button>
                    <button
                      type="button"
                      onClick={() => addStarterRig('atwood')}
                      className="px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-900 text-[11px] font-bold shadow-xs"
                    >
                      Atwood Pulley
                    </button>
                    <button
                      type="button"
                      onClick={() => addStarterRig('compound')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 text-[11px] font-bold shadow-xs"
                    >
                      Compound Pulley
                    </button>
                    <button
                      type="button"
                      onClick={() => addStarterRig('inclined-plane')}
                      className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-900 text-[11px] font-bold shadow-xs"
                    >
                      Inclined Plane &amp; Pulley
                    </button>
                    <button
                      type="button"
                      onClick={() => addStarterRig('pendulum-phasor')}
                      className="px-3 py-1.5 rounded-lg bg-fuchsia-50 hover:bg-fuchsia-100 border border-fuchsia-300 text-fuchsia-900 text-[11px] font-bold shadow-xs"
                    >
                      Pendulum ↔ Phasor Sync
                    </button>
                    <button
                      type="button"
                      onClick={() => addStarterRig('chem-titration')}
                      className="px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 border border-teal-300 text-teal-900 text-[11px] font-bold shadow-xs"
                    >
                      Titration Setup
                    </button>
                    <button
                      type="button"
                      onClick={() => addStarterRig('chem-distillation')}
                      className="px-3 py-1.5 rounded-lg bg-cyan-50 hover:bg-cyan-100 border border-cyan-300 text-cyan-900 text-[11px] font-bold shadow-xs"
                    >
                      Distillation Rig
                    </button>
                    <button
                      type="button"
                      onClick={() => addStarterRig('chem-gas')}
                      className="px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 border border-teal-300 text-teal-900 text-[11px] font-bold shadow-xs"
                    >
                      Gas Collection
                    </button>
                  </div>
                </div>
              )}

              {/* Shapes */}
              {shapes.map((sh) => {
                if (sh.visible === false) return null;
                const isSel = selectedIds.includes(sh.id);
                return (
                  <div
                    key={sh.id}
                    style={{
                      position: 'absolute',
                      left: sh.x,
                      top: sh.y,
                      width: sh.width,
                      height: sh.height,
                      opacity: sh.opacity ?? 1,
                      transform: `rotate(${sh.rotation || 0}deg)`,
                      zIndex: isSel ? 20 : 10,
                    }}
                    onPointerDown={(e) => startDrag(sh, e)}
                    className={`select-none ${
                      (tool === 'sync-drag' || sh.dragSyncEnabled) && (isPhasorShapeId(sh.shapeId) || sh.shapeId === 'fbd-pendulum')
                        ? 'cursor-crosshair ring-2 ring-fuchsia-400/70 rounded-lg'
                        : tool === 'select'
                          ? 'cursor-grab active:cursor-grabbing'
                          : 'pointer-events-none'
                    } ${
                      isSel ? 'ring-2 ring-blue-600 ring-offset-1 rounded' : ''
                    }`}
                  >
                    <DiagramSvgRenderer element={sh} />
                  </div>
                );
              })}

              {/* Connectors */}
              <svg
                width={draft.canvasWidth}
                height={draft.canvasHeight}
                className="absolute inset-0 z-[15] pointer-events-none overflow-visible"
              >
                {connectors.map((c) => {
                  if (c.visible === false) return null;
                  const fEl = c.fromElementId ? draft.children.find((e) => e.id === c.fromElementId) : undefined;
                  const tEl = c.toElementId ? draft.children.find((e) => e.id === c.toElementId) : undefined;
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
                  } else if (c.routeStyle === 'ortho' || c.orthogonal) {
                    const geom = getConnectorWireGeometry(c, draft.children);
                    d = geom.path;
                    labelX = geom.mid.x;
                    labelY = geom.mid.y - (c.connectorKind === 'tube' ? 8 : 6);
                  }
                  const isSel = selectedIds.includes(c.id);
                  const wBase = c.strokeWidth || (c.connectorKind === 'tube' ? 2.4 : 2.1);
                  return (
                    <g
                      key={c.id}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        if (e.shiftKey || e.metaKey || e.ctrlKey) {
                          setSelectedIds((prev) =>
                            prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                          );
                        } else {
                          setSelectedId(c.id);
                        }
                      }}
                      className="pointer-events-auto cursor-pointer"
                    >
                      <path
                        d={d}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={12}
                      />
                      {c.connectorKind === 'tube' ? (
                        <>
                          <path
                            d={d}
                            fill="none"
                            stroke={isSel ? '#2563EB' : c.strokeColor || '#334155'}
                            strokeWidth={isSel ? wBase + 4.4 : wBase + 3.4}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <path
                            d={d}
                            fill="none"
                            stroke="#E0F2FE"
                            strokeWidth={Math.max(1.6, wBase * 0.9)}
                            strokeDasharray={c.dashed ? '6 4' : undefined}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </>
                      ) : (
                        <path
                          d={d}
                          fill="none"
                          stroke={isSel ? '#2563EB' : c.strokeColor || '#0F172A'}
                          strokeWidth={isSel ? wBase + 1.2 : wBase}
                          strokeDasharray={c.dashed ? '6 4' : undefined}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                      {c.label && (
                        <text
                          x={labelX}
                          y={labelY}
                          fontSize={11}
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
                {/* Live Gravity Action Force Vectors (mg ↓, T ↑, a) */}
                {computeGravityVectors(draft.children, draft.gravity ?? 9.81).map((gv) => {
                  if (gv.arrowLen <= 0) return null;
                  const yEnd = gv.bottomY + gv.arrowLen;
                  return (
                    <g key={`mg-${gv.elId}`} className="pointer-events-none">
                      <line x1={gv.cx} y1={gv.bottomY} x2={gv.cx} y2={yEnd} stroke="#DC2626" strokeWidth={2.4} strokeLinecap="round" />
                      <polygon
                        points={`${gv.cx},${yEnd + 6} ${gv.cx - 4.5},${yEnd - 2} ${gv.cx + 4.5},${yEnd - 2}`}
                        fill="#DC2626"
                      />
                      <text
                        x={gv.cx + 8}
                        y={yEnd - 2}
                        fontSize={10.5}
                        fontWeight={700}
                        fontFamily="IBM Plex Mono, monospace"
                        fill="#B91C1C"
                        stroke="#FFFFFF"
                        strokeWidth={3}
                        paintOrder="stroke"
                      >
                        {`mg=${gv.weightN.toFixed(1)}N`}
                      </text>
                      {gv.tensionN !== undefined && (
                        <g>
                          <line
                            x1={gv.cx - 10}
                            y1={gv.topY}
                            x2={gv.cx - 10}
                            y2={Math.max(12, gv.topY - 26)}
                            stroke="#059669"
                            strokeWidth={2}
                            strokeLinecap="round"
                          />
                          <polygon
                            points={`${gv.cx - 10},${Math.max(6, gv.topY - 32)} ${gv.cx - 14},${Math.max(14, gv.topY - 24)} ${gv.cx - 6},${Math.max(14, gv.topY - 24)}`}
                            fill="#059669"
                          />
                        </g>
                      )}
                      {gv.accelMs2 !== undefined && Math.abs(gv.accelMs2) > 0.05 && (
                        <text
                          x={gv.cx - 10}
                          y={gv.cy + 4}
                          textAnchor="end"
                          fontSize={10}
                          fontWeight={700}
                          fontFamily="IBM Plex Mono, monospace"
                          fill="#4338CA"
                          stroke="#FFFFFF"
                          strokeWidth={3}
                          paintOrder="stroke"
                        >
                          {`${gv.accelMs2 > 0 ? '↓' : '↑'}a=${Math.abs(gv.accelMs2).toFixed(2)}`}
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

              {/* Texts (double-click to edit inline) */}
              {texts.map((tx) => {
                if (tx.visible === false) return null;
                const isSel = selectedIds.includes(tx.id);
                const isEditing = editingTextId === tx.id;
                return (
                  <div
                    key={tx.id}
                    style={{
                      position: 'absolute',
                      left: tx.x,
                      top: tx.y,
                      width: tx.width,
                      height: tx.height,
                      fontSize: tx.fontSize,
                      color: tx.color,
                      fontWeight: tx.bold ? 700 : 400,
                      zIndex: isSel || isEditing ? 25 : 18,
                    }}
                    onPointerDown={(e) => {
                      if (isEditing) {
                        e.stopPropagation();
                        return;
                      }
                      startDrag(tx, e);
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(tx.id);
                      setEditingTextId(tx.id);
                    }}
                    className={`p-1 whitespace-pre-wrap break-words ${isEditing ? 'cursor-text' : 'cursor-grab'} ${
                      isSel ? 'ring-2 ring-blue-600 rounded bg-blue-50/40' : ''
                    }`}
                  >
                    {isEditing ? (
                      <textarea
                        autoFocus
                        value={tx.content}
                        onChange={(e) => updateChild({ ...tx, content: e.target.value })}
                        onBlur={() => setEditingTextId(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') setEditingTextId(null);
                        }}
                        className="w-full h-full bg-white/95 outline-none resize-none rounded p-0.5 text-inherit font-inherit"
                      />
                    ) : (
                      tx.content
                    )}
                  </div>
                );
              })}

              {/* Marquee Selection Box */}
              {marqueeRect && (
                <div
                  style={{
                    position: 'absolute',
                    left: marqueeRect.x,
                    top: marqueeRect.y,
                    width: marqueeRect.w,
                    height: marqueeRect.h,
                  }}
                  className="z-[45] pointer-events-none border border-blue-500 bg-blue-500/12 rounded-xs"
                />
              )}

              {/* Color-coded Port Overlay in Connect Mode */}
              {tool !== 'select' && tool !== 'sync-drag' && (
                <div className="absolute inset-0 z-[40] pointer-events-none">
                  {shapes
                    .filter((sh) => sh.visible !== false)
                    .flatMap((sh) =>
                      getAllPortsWorld(sh).map((port) => {
                        const colorCls =
                          port.kind === 'terminal'
                            ? 'bg-amber-500 border-white'
                            : port.kind === 'mount'
                              ? 'bg-rose-500 border-white'
                              : port.kind === 'axle'
                                ? 'bg-violet-600 border-white'
                                : port.kind === 'rim'
                                  ? 'bg-emerald-500 border-white'
                                  : 'bg-blue-600 border-white';
                        const isStart = connectStart?.elId === sh.id && connectStart?.portId === port.id;
                        return (
                          <button
                            key={`${sh.id}-${port.id}`}
                            type="button"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              handlePortClick(sh, port.id, port.x, port.y);
                            }}
                            style={{ left: port.x - 7, top: port.y - 7 }}
                            title={`${sh.title} · ${port.id} (${port.kind})`}
                            className={`absolute w-3.5 h-3.5 rounded-full border-2 shadow pointer-events-auto transition-transform hover:scale-125 ${colorCls} ${
                              isStart ? 'ring-4 ring-blue-300 scale-125' : ''
                            }`}
                          />
                        );
                      })
                    )}
                </div>
              )}
            </div>
          </main>

          {/* Right Parameter Inspector & Selection Pane */}
          <aside className="w-[322px] shrink-0 border-l border-slate-200 bg-white flex flex-col min-h-0 text-xs">
            {/* Switchable Properties / Selection Pane Header */}
            <div className="p-2 border-b border-slate-200 bg-slate-50/70 shrink-0 grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => setRightTab('inspector')}
                className={`py-1.5 px-2 rounded-md text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  rightTab === 'inspector'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Properties
              </button>
              <button
                type="button"
                onClick={() => setRightTab('selection')}
                className={`py-1.5 px-2 rounded-md text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  rightTab === 'selection'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <ListChecks className="w-3.5 h-3.5" />
                Selection ({draft.children.length})
              </button>
            </div>

            {rightTab === 'selection' ? (
              <div className="flex-1 min-h-0 p-3 flex flex-col">
                <EnclosureSelectionPane
                  elements={draft.children}
                  selectedIds={selectedIds}
                  onSelectIds={setSelectedIds}
                  onUpdateElement={updateChild}
                  onReorderElement={reorderElement}
                  onDeleteIds={deleteIds}
                  onDuplicateIds={duplicateIds}
                  onBatchVisibility={batchVisibility}
                  onBatchLock={batchLock}
                />
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-3 space-y-3">
                {/* Gravity Control Card */}
                <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-indigo-900 flex items-center gap-1.5">
                      <Scale className="w-3.5 h-3.5 text-indigo-600" />
                      Gravity (g)
                    </span>
                    <span className="font-mono font-bold text-indigo-700 text-[11px]">
                      {formatGravity(draft.gravity ?? 9.81)}
                    </span>
                  </div>
                  <LinearNumberInput
                    min={0}
                    max={30}
                    step={0.01}
                    value={draft.gravity ?? 9.81}
                    accentClass="accent-indigo-600"
                    onChange={(v) => setDraft({ ...draft, gravity: clampGravity(v) })}
                  />
                  <div className="flex flex-wrap gap-1">
                    {GRAVITY_PRESETS.map((gp) => {
                      const active = Math.abs((draft.gravity ?? 9.81) - gp.value) < 0.05;
                      return (
                        <button
                          key={gp.id}
                          type="button"
                          onClick={() => setDraft({ ...draft, gravity: gp.value })}
                          title={`${gp.label}: ${gp.value} m/s² (${gp.description})`}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border transition-colors ${
                            active
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-100'
                          }`}
                        >
                          {gp.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                  {systemGravityInfo && (
                    <div className="pt-1.5 border-t border-indigo-200/80 space-y-0.5 text-[10.5px]">
                      <div className="flex justify-between">
                        <span className="text-indigo-800/80">Total Load ({systemGravityInfo.count} masses)</span>
                        <span className="font-mono font-bold text-indigo-900">
                          {systemGravityInfo.totalMass.toFixed(1)} kg · {systemGravityInfo.totalWeight.toFixed(1)} N
                        </span>
                      </div>
                      {systemGravityInfo.atwoodLine && (
                        <>
                          <div className="flex justify-between">
                            <span className="text-indigo-800/80">Atwood Accel a</span>
                            <span className="font-mono font-bold text-indigo-700">
                              {systemGravityInfo.atwoodLine.a.toFixed(2)} m/s²
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-indigo-800/80">String Tension T</span>
                            <span className="font-mono font-bold text-indigo-700">
                              {systemGravityInfo.atwoodLine.T.toFixed(1)} N
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Batch Multi-Selection Card */}
                {selectedIds.length > 1 && (
                  <div className="p-2.5 rounded-xl bg-blue-50/80 border border-blue-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-blue-900 text-[11px]">
                        {selectedIds.length} Elements Selected
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedIds([])}
                        className="text-[10px] font-semibold text-blue-700 hover:underline"
                      >
                        Clear
                      </button>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      <button
                        type="button"
                        onClick={() => duplicateIds(selectedIds)}
                        className="py-1 px-1 rounded border border-blue-200 bg-white hover:bg-blue-50 text-[10px] font-semibold inline-flex items-center justify-center gap-0.5"
                      >
                        <Copy className="w-3 h-3" />
                        Dup
                      </button>
                      <button
                        type="button"
                        onClick={() => batchVisibility(selectedIds, false)}
                        className="py-1 px-1 rounded border border-blue-200 bg-white hover:bg-blue-50 text-[10px] font-semibold inline-flex items-center justify-center gap-0.5"
                      >
                        <EyeOff className="w-3 h-3" />
                        Hide
                      </button>
                      <button
                        type="button"
                        onClick={() => batchLock(selectedIds, true)}
                        className="py-1 px-1 rounded border border-blue-200 bg-white hover:bg-blue-50 text-[10px] font-semibold inline-flex items-center justify-center gap-0.5"
                      >
                        <Lock className="w-3 h-3" />
                        Lock
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteIds(selectedIds)}
                        className="py-1 px-1 rounded border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[10px] font-bold inline-flex items-center justify-center gap-0.5"
                      >
                        <Trash2 className="w-3 h-3" />
                        Del
                      </button>
                    </div>
                  </div>
                )}

                {/* Selected Element Inspector */}
                {selectedEl ? (
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold text-slate-800 text-[11px] truncate">
                        {'title' in selectedEl && selectedEl.title ? selectedEl.title : selectedEl.type.toUpperCase()}
                      </span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {selectedEl.type !== 'connector' && (
                          <>
                            <button
                              type="button"
                              onClick={duplicateSelected}
                              className="p-1 rounded hover:bg-slate-200"
                              title="Duplicate"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateChild({ ...selectedEl, locked: !selectedEl.locked })}
                              className="p-1 rounded hover:bg-slate-200"
                              title={selectedEl.locked ? 'Unlock' : 'Lock'}
                            >
                              {selectedEl.locked ? (
                                <Lock className="w-3.5 h-3.5 text-amber-600" />
                              ) : (
                                <Unlock className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={deleteSelected}
                          className="p-1 rounded hover:bg-red-100 text-red-600"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                {/* Shape Parameters (ALL with Linear Slider + Numerical Input) */}
                {selectedEl.type === 'shape' && (() => {
                  const sh = selectedEl as ShapeElement;
                  const defs = getSetupParamDefs(sh.shapeId);
                  const summary = getSetupComputedSummary(sh.shapeId, sh.params, draft.gravity ?? 9.81);
                  return (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <LinearNumberInput
                          compact
                          label="Width"
                          unit="px"
                          min={28}
                          max={draft.canvasWidth}
                          step={2}
                          value={Math.round(sh.width)}
                          onChange={(v) => updateChild({ ...sh, width: v })}
                        />
                        <LinearNumberInput
                          compact
                          label="Height"
                          unit="px"
                          min={28}
                          max={draft.canvasHeight}
                          step={2}
                          value={Math.round(sh.height)}
                          onChange={(v) => updateChild({ ...sh, height: v })}
                        />
                      </div>

                      <LinearNumberInput
                        compact
                        label="Rotation"
                        unit="°"
                        min={-180}
                        max={180}
                        step={1}
                        value={Math.round(sh.rotation || 0)}
                        onChange={(v) => updateChild({ ...sh, rotation: v })}
                      />

                      {defs.length > 0 && (
                        <div className="pt-2 border-t border-slate-200 space-y-2">
                          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                            Parameters (Linear + Number)
                          </div>
                          {defs.map((d) => {
                            const curVal = getSetupParam(sh.shapeId, sh.params, d.key);
                            const setVal = (v: number) =>
                              updateChild({ ...sh, params: { ...(sh.params || {}), [d.key]: v } });
                            if (d.control === 'toggle') {
                              return (
                                <label key={d.key} className="flex items-center justify-between text-[11px]">
                                  <span>{d.label}</span>
                                  <input
                                    type="checkbox"
                                    checked={curVal === 1}
                                    onChange={(e) => setVal(e.target.checked ? 1 : 0)}
                                  />
                                </label>
                              );
                            }
                            if (d.control === 'choice' && d.choices) {
                              return (
                                <div key={d.key} className="space-y-1">
                                  <div className="text-[11px] font-medium text-slate-700">{d.label}</div>
                                  <div className="flex flex-wrap gap-1">
                                    {d.choices.map((ch) => (
                                      <button
                                        key={ch.value}
                                        type="button"
                                        onClick={() => setVal(ch.value)}
                                        className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                          curVal === ch.value
                                            ? 'border-blue-600 bg-blue-50 text-blue-700'
                                            : 'border-slate-200 bg-white'
                                        }`}
                                      >
                                        {ch.label}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              );
                            }
                            return (
                              <LinearNumberInput
                                key={d.key}
                                label={d.label}
                                unit={d.unit}
                                min={d.min}
                                max={d.max}
                                step={d.step}
                                value={curVal}
                                onChange={setVal}
                              />
                            );
                          })}
                        </div>
                      )}

                      {summary && (
                        <div className="p-2 rounded-lg bg-blue-50 border border-blue-200 space-y-1">
                          <div className="text-[10px] font-bold text-blue-800 font-mono">
                            {summary.formula}
                          </div>
                          {summary.lines.map((ln, idx) => (
                            <div key={idx} className="flex justify-between text-[10.5px]">
                              <span className="text-slate-600">{ln.label}</span>
                              <span className={`font-mono font-bold ${ln.highlight ? 'text-blue-700' : 'text-slate-800'}`}>
                                {ln.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Linear / Circular Phasor Type, Labels & Custom Points Editor */}
                      {isPhasorShapeId(sh.shapeId) && (
                        <PhasorEditorPanel
                          shape={sh}
                          onUpdate={(next) => {
                            pushHistory(draft.children);
                            updateChild(next);
                          }}
                        />
                      )}

                      {/* Bidirectional Multi-Pendulum / Phasor Sync Controls */}
                      {isPhasorSyncCompatible(sh.shapeId) && (() => {
                        const partners = draft.children.filter(
                          (c): c is ShapeElement =>
                            c.type === 'shape' && c.id !== sh.id && isPhasorSyncCompatible(c.shapeId)
                        );
                        const linkedIds = getSyncPartnerIds(sh);
                        const linkedPartners = partners.filter((p) => linkedIds.includes(p.id));
                        return (
                          <div className="p-2.5 rounded-xl bg-fuchsia-50/70 border border-fuchsia-200 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-fuchsia-900 text-[11px] flex items-center gap-1.5">
                                <Link2 className="w-3.5 h-3.5 text-fuchsia-600" />
                                Sync Phasor / Pendulums ({linkedPartners.length})
                              </span>
                              {linkedIds.length > 0 && (
                                <input
                                  type="checkbox"
                                  checked={sh.syncEnabled !== false}
                                  onChange={(e) =>
                                    updateChild({ ...sh, syncEnabled: e.target.checked })
                                  }
                                  title="Enable/disable live sync"
                                />
                              )}
                            </div>

                            {partners.length === 0 ? (
                              <div className="text-[10px] text-fuchsia-800/80">
                                Add a Phasor Diagram or one or more Pendulums from the left panel to link bidirectionally.
                              </div>
                            ) : (
                              <div className="space-y-1 max-h-32 overflow-y-auto pr-0.5">
                                {partners.map((p) => {
                                  const checked = linkedIds.includes(p.id) || getSyncPartnerIds(p).includes(sh.id);
                                  return (
                                    <label
                                      key={p.id}
                                      className={`flex items-center gap-2 px-2 py-1 rounded-md border text-[10.5px] cursor-pointer transition-colors ${
                                        checked
                                          ? 'border-fuchsia-400 bg-white text-fuchsia-950 font-semibold'
                                          : 'border-fuchsia-100 bg-white/60 text-slate-600 hover:bg-white'
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => {
                                          pushHistory(draft.children);
                                          setDraft((prev) =>
                                            prev
                                              ? {
                                                  ...prev,
                                                  children: toggleSyncPartnerBidirectionally(prev.children, sh.id, p.id),
                                                }
                                              : prev
                                          );
                                        }}
                                      />
                                      <span className="truncate flex-1">{p.title}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            )}

                            <div className="space-y-2 pt-0.5">
                              <LinearNumberInput
                                compact
                                label="Swing Amplitude"
                                unit={sh.shapeId === 'fbd-spring-mass' ? 'cm' : '°'}
                                min={5}
                                max={sh.shapeId === 'fbd-pendulum' ? 55 : 180}
                                step={1}
                                value={sh.syncAmplitude ?? getDefaultSyncAmplitude(sh.shapeId)}
                                accentClass="accent-fuchsia-600"
                                onChange={(v) => updateChild({ ...sh, syncAmplitude: v })}
                              />
                              <LinearNumberInput
                                compact
                                label="Phase Offset"
                                unit="°"
                                min={-180}
                                max={180}
                                step={1}
                                value={sh.syncPhaseOffsetDeg ?? 0}
                                accentClass="accent-fuchsia-600"
                                onChange={(v) => updateChild({ ...sh, syncPhaseOffsetDeg: v })}
                              />
                              <LinearNumberInput
                                compact
                                label="Speed (ω)"
                                unit="×"
                                min={0.2}
                                max={3.5}
                                step={0.1}
                                value={sh.syncSpeed ?? 1}
                                accentClass="accent-fuchsia-600"
                                onChange={(v) => updateChild({ ...sh, syncSpeed: v })}
                              />
                              <button
                                type="button"
                                onClick={() => setTool((t) => (t === 'sync-drag' ? 'select' : 'sync-drag'))}
                                className={`w-full py-1.5 rounded-lg text-[10.5px] font-bold border inline-flex items-center justify-center gap-1.5 transition-colors ${
                                  tool === 'sync-drag'
                                    ? 'border-fuchsia-600 bg-fuchsia-100 text-fuchsia-900'
                                    : 'border-fuchsia-300 bg-white hover:bg-fuchsia-50 text-fuchsia-800'
                                }`}
                              >
                                <Move className="w-3.5 h-3.5" />
                                {tool === 'sync-drag' ? 'Exit Drag Sync Mode' : 'Drag Phasor ↔ Pendulum'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSimPlaying(false);
                                  setSyncPlaying((p) => !p);
                                }}
                                className={`w-full py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                                  syncPlaying
                                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                    : 'bg-fuchsia-600 hover:bg-fuchsia-700 text-white'
                                }`}
                              >
                                {syncPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                                {syncPlaying ? 'Pause Synced Motion' : 'Play Synced Motion'}
                              </button>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })()}

                {/* Connector Parameters */}
                {selectedEl.type === 'connector' && (() => {
                  const cn = selectedEl as ConnectorElement;
                  return (
                    <div className="space-y-2">
                      <select
                        value={cn.connectorKind}
                        onChange={(e) =>
                          updateChild({ ...cn, connectorKind: e.target.value as ConnectorKind })
                        }
                        className="w-full border border-slate-300 rounded px-2 py-1 bg-white"
                      >
                        <option value="wire">Electrical Wire</option>
                        <option value="string">String / Rope</option>
                        <option value="spring">Spring</option>
                        <option value="tube">Glass Delivery Tube</option>
                      </select>
                      <input
                        value={cn.label || ''}
                        onChange={(e) => updateChild({ ...cn, label: e.target.value })}
                        placeholder="Label (e.g. T₁, I, k=120 N/m)"
                        className="w-full border border-slate-300 rounded px-2 py-1 bg-white"
                      />
                      <LinearNumberInput
                        label="Rest Length"
                        unit="px"
                        min={20}
                        max={520}
                        step={1}
                        value={Math.round(cn.naturalLength || 100)}
                        onChange={(v) => updateChild({ ...cn, naturalLength: v })}
                      />
                      {cn.connectorKind === 'spring' && (
                        <LinearNumberInput
                          label="Spring Stiffness k"
                          unit="N/m"
                          min={10}
                          max={400}
                          step={5}
                          value={cn.stiffness ?? 120}
                          onChange={(v) => updateChild({ ...cn, stiffness: v })}
                        />
                      )}
                      <label className="flex items-center justify-between text-[11px]">
                        <span>Allow Slack</span>
                        <input
                          type="checkbox"
                          checked={Boolean(cn.allowSlack)}
                          onChange={(e) => updateChild({ ...cn, allowSlack: e.target.checked })}
                        />
                      </label>
                    </div>
                  );
                })()}

                {/* Text Label Parameters */}
                {selectedEl.type === 'text' && (() => {
                  const tx = selectedEl as TextElement;
                  return (
                    <div className="space-y-2">
                      <textarea
                        rows={2}
                        value={tx.content}
                        onChange={(e) => updateChild({ ...tx, content: e.target.value })}
                        className="w-full border border-slate-300 rounded p-1.5 bg-white"
                      />
                      <LinearNumberInput
                        label="Font Size"
                        unit="px"
                        min={9}
                        max={36}
                        step={1}
                        value={tx.fontSize}
                        onChange={(v) => updateChild({ ...tx, fontSize: v })}
                      />
                      <label className="flex items-center justify-between">
                        <span>Text Color</span>
                        <input
                          type="color"
                          value={tx.color}
                          onChange={(e) => updateChild({ ...tx, color: e.target.value })}
                        />
                      </label>
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div className="p-3 rounded-xl border border-dashed border-slate-300 text-center text-slate-500 text-[11px]">
                Select any node, wire, or string inside the enclosure to tune its parameters with both sliders and exact numbers.
              </div>
            )}

            {/* Enclosure Frame Styling */}
            <div className="p-2.5 rounded-xl border border-slate-200 space-y-2">
              <div className="font-bold text-[11px] text-slate-700 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-slate-500" />
                Enclosure Settings
              </div>
              <div className="grid grid-cols-2 gap-1">
                {(['circuit', 'pulley-fbd', 'chemistry', 'mixed'] as DiagramFrameKind[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        frameKind: k,
                        borderColor:
                          k === 'circuit'
                            ? '#F59E0B'
                            : k === 'pulley-fbd'
                              ? '#3B82F6'
                              : k === 'chemistry'
                                ? '#0D9488'
                                : '#64748B',
                        showGravityBadge: k !== 'circuit' && k !== 'chemistry',
                      })
                    }
                    className={`py-1 rounded text-[10px] font-semibold border ${
                      draft.frameKind === k
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    {k === 'circuit'
                      ? 'Circuit'
                      : k === 'pulley-fbd'
                        ? 'Pulley/FBD'
                        : k === 'chemistry'
                          ? 'Chemistry'
                          : 'Mixed'}
                  </button>
                ))}
              </div>
              <LinearNumberInput
                compact
                label="Canvas Width"
                unit="px"
                min={320}
                max={1000}
                step={10}
                value={draft.canvasWidth}
                onChange={(v) => setDraft({ ...draft, canvasWidth: v })}
              />
              <LinearNumberInput
                compact
                label="Canvas Height"
                unit="px"
                min={240}
                max={800}
                step={10}
                value={draft.canvasHeight}
                onChange={(v) => setDraft({ ...draft, canvasHeight: v })}
              />
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center justify-between border border-slate-200 rounded px-2 py-1">
                  <span>BG</span>
                  <input
                    type="color"
                    value={draft.backgroundColor || '#FFFFFF'}
                    onChange={(e) => setDraft({ ...draft, backgroundColor: e.target.value })}
                  />
                </label>
                <label className="flex items-center justify-between border border-slate-200 rounded px-2 py-1">
                  <span>Border</span>
                  <input
                    type="color"
                    value={draft.borderColor || '#3B82F6'}
                    onChange={(e) => setDraft({ ...draft, borderColor: e.target.value })}
                  />
                </label>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={draft.showHeader !== false}
                    onChange={(e) => setDraft({ ...draft, showHeader: e.target.checked })}
                  />
                  Header Bar
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={draft.showGravityBadge !== false}
                    onChange={(e) => setDraft({ ...draft, showGravityBadge: e.target.checked })}
                  />
                  Show g Badge
                </label>
              </div>
            </div>
            </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};
