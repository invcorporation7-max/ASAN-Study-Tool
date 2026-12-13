import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Edge } from '@xyflow/react';
import {
  Activity,
  Blocks,
  BookOpen,
  Box,
  Check,
  Compass,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FolderOpen,
  Home,
  Layers,
  Lock,
  Network,
  Pause,
  Pencil,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Scissors,
  ShieldCheck,
  Sigma,
  Sliders,
  Sparkles,
  SquareDashedBottomCode,
  Trash2,
  Undo2,
  Upload,
  Video,
  ZoomIn,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSuperNav } from '../context/SuperNavContext';
import { InlineAppDocsPanel } from './AppGuideModal';
import {
  WORKSPACE_STATES_HYDRATED_EVENT,
  getHydratedWorkspaceState,
  saveWorkspaceStateToDb,
} from '../lib/workspaceStateSync';
import {
  DEFAULT_STUDIO_SHORTCUTS,
  STUDIO_SHORTCUT_UPDATED_EVENT,
  type StudioShortcutMap,
  isEditableTarget,
  loadStudioShortcuts,
  matchesShortcutCombo,
  resolveKeyNameFromEvent,
} from '../lib/workspacePrefs';
import { BlockWorkspace } from './studio/BlockWorkspace';
import { FrameDefinitionPanel } from './studio/FrameDefinitionPanel';
import { KinematicsGraphPanel } from './studio/KinematicsGraphPanel';
import { NodeGraphWorkspace } from './studio/NodeGraphWorkspace';
import { ObjectSelectionPanel } from './studio/ObjectSelectionPanel';
import { OrthoSliceCanvas2D } from './studio/OrthoSliceCanvas2D';
import { PWAInstallButton } from './studio/PWAInstallButton';
import { SliceControlsPanel } from './studio/SliceControlsPanel';
import { Viewport3D } from './studio/Viewport3D';
import {
  compileBlocksFull,
  evaluateCoordsInFrame,
  evaluateObjectAtTime,
  evaluateReferenceFrameAtTime,
} from '../engine/blockInterpreter';
import { STUDIO_PRESETS } from '../engine/blockPresets';
import {
  compileNodeGraphToObjects,
  INITIAL_FLOW_EDGES,
  INITIAL_FLOW_NODES,
  StudioFlowNode,
} from '../engine/nodeGraphEngine';
import { getDynamicShapeEquations } from '../engine/shapeEquations';
import {
  createInitialSlicePlane,
  getPlaneBasis,
  quatTupleToEulerDeg,
  worldToPlaneUV,
} from '../engine/sliceMath';
import {
  downloadStudioXML,
  parseStudioFromXML,
  serializeStudioToXML,
  StudioXMLPayload,
} from '../engine/xmlSerializer';
import {
  BlockNode,
  CameraPreset,
  CoordDisplayMode,
  createMaterialParams,
  GeneratorSource,
  ObjectEditAttachment,
  ObjectOverride,
  ReferenceFrameSpec,
  SceneObjectSpec,
  SlicePlaneState,
  Vec2Tuple,
  Vec3Tuple,
} from '../types/studio';

type LabSection =
  | 'home'
  | 'view3d'
  | 'slice2d'
  | 'plane'
  | 'blocks'
  | 'nodes'
  | 'graph'
  | 'objects'
  | 'frames'
  | 'docs';

const VALID_LAB_SECTIONS: LabSection[] = [
  'home',
  'view3d',
  'slice2d',
  'plane',
  'blocks',
  'nodes',
  'graph',
  'objects',
  'frames',
  'docs',
];

const STUDIO_SECTIONS: { id: LabSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'view3d', label: '3D Viewport', icon: Box },
  { id: 'slice2d', label: '2D Slice', icon: SquareDashedBottomCode },
  { id: 'plane', label: 'Slice Plane', icon: Compass },
  { id: 'blocks', label: 'Motion Blocks', icon: Blocks },
  { id: 'nodes', label: 'Node Flow', icon: Network },
  { id: 'graph', label: 'Telemetry Graph', icon: Activity },
  { id: 'objects', label: '3D Objects', icon: Sliders },
  { id: 'frames', label: 'Reference Frames', icon: Compass },
  { id: 'docs', label: 'Docs', icon: BookOpen },
];

const SPEED_PRESETS = [0.05, 0.1, 0.5, 1, 2, 5, 10, 20];

const QUICK_OBSERVER_FRAMES: ReferenceFrameSpec[] = [
  {
    id: 'observer_rotational_y',
    name: 'Rotating Frame (Y · ω=35°/s)',
    frameKind: 'rotational',
    origin: [0, 0, 0],
    direction: [1, 0, 0],
    velocity: [0, 0, 0],
    acceleration: [0, 0, 0],
    rotAxis: 'y',
    angularSpeedDeg: 35,
    oscAxis: 'y',
    oscAmplitude: 0,
    oscFrequency: 1,
    oscPhase: 0,
    cyclePeriod: 12,
  },
  {
    id: 'observer_rotational_x',
    name: 'Rotating Roll Frame (X · ω=25°/s)',
    frameKind: 'rotational',
    origin: [0, 0, 0],
    direction: [1, 0, 0],
    velocity: [0, 0, 0],
    acceleration: [0, 0, 0],
    rotAxis: 'x',
    angularSpeedDeg: 25,
    oscAxis: 'y',
    oscAmplitude: 0,
    oscFrequency: 1,
    oscPhase: 0,
    cyclePeriod: 12,
  },
  {
    id: 'observer_translational',
    name: 'Translating Frame (vx=2.0 m/s)',
    frameKind: 'translational',
    origin: [0, 0, 0],
    direction: [1, 0, 0],
    velocity: [2.0, 0, 0],
    acceleration: [0, 0, 0],
    rotAxis: 'y',
    angularSpeedDeg: 0,
    oscAxis: 'y',
    oscAmplitude: 0,
    oscFrequency: 1,
    oscPhase: 0,
    cyclePeriod: 8,
  },
  {
    id: 'observer_curvilinear',
    name: 'Curvilinear Helix Frame (R=4m)',
    frameKind: 'curvilinear',
    origin: [0, 0, 0],
    direction: [1, 0, 0],
    velocity: [0, 0.35, 0],
    acceleration: [0, 0, 0],
    rotAxis: 'y',
    angularSpeedDeg: 25,
    curveRadius: 4,
    curveSpeed: 0.45,
    curvePlane: 'xz',
    curvePitch: 0.35,
    oscAxis: 'y',
    oscAmplitude: 0,
    oscFrequency: 1,
    oscPhase: 0,
    cyclePeriod: 12,
  },
];

const SESSION_XML_KEY = 'asan_3d_studio_session_xml_v1';
const LOCAL_AUTOSAVE_XML_KEY = 'asan_3d_studio_autosave_xml_v1';
const AUTOSAVE_ENABLED_KEY = 'asan_3d_studio_autosave_enabled_v1';
const SAVED_MODELS_KEY = 'asan_3d_studio_models_v1';

interface SavedModelEntry {
  id: string;
  name: string;
  updatedAt: string;
  presetBase?: string;
  objectCount: number;
  xml: string;
}

interface StudioSnapshot {
  activePresetId: string;
  generatorSource: GeneratorSource;
  blocks: BlockNode[];
  flowNodes: StudioFlowNode[];
  flowEdges: Edge[];
  sliceObjects: SceneObjectSpec[];
  manualObjects: SceneObjectSpec[];
  overrides: Record<string, ObjectOverride>;
  objectAttachments: Record<string, ObjectEditAttachment[]>;
  deletedIds: string[];
  slicePlane: SlicePlaneState;
  customFrames: ReferenceFrameSpec[];
}

function readInitialXMLPayload(): Partial<StudioXMLPayload> | null {
  try {
    const sess = sessionStorage.getItem(SESSION_XML_KEY);
    if (sess) {
      const p = parseStudioFromXML(sess);
      if (p) return p;
    }
    const loc = localStorage.getItem(LOCAL_AUTOSAVE_XML_KEY);
    if (loc) {
      const p = parseStudioFromXML(loc);
      if (p) return p;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export const MotionVisualizer3D: React.FC = () => {
  const { dbUser, isGuest } = useAuth();
  const userKey = isGuest ? 'guest' : dbUser?.uid || 'user';
  const initialSaved = useMemo(() => readInitialXMLPayload(), []);

  const [studioShortcuts, setStudioShortcuts] = useState<StudioShortcutMap>(() =>
    loadStudioShortcuts(userKey)
  );

  useEffect(() => {
    setStudioShortcuts(loadStudioShortcuts(userKey));
    const onUpdated = () => setStudioShortcuts(loadStudioShortcuts(userKey));
    window.addEventListener(STUDIO_SHORTCUT_UPDATED_EVENT, onUpdated);
    window.addEventListener('storage', onUpdated);
    return () => {
      window.removeEventListener(STUDIO_SHORTCUT_UPDATED_EVENT, onUpdated);
      window.removeEventListener('storage', onUpdated);
    };
  }, [userKey]);

  // Active procedural generation state
  const [modelName, setModelName] = useState<string>('Kinetic Orbital Pavilion');
  const [activePresetId, setActivePresetId] = useState<string>(
    initialSaved?.activePresetId || STUDIO_PRESETS[0].id
  );
  const [blocks, setBlocks] = useState<BlockNode[]>(
    Array.isArray(initialSaved?.blocks) ? initialSaved.blocks : STUDIO_PRESETS[0].blocks
  );
  const [flowNodes, setFlowNodes] = useState<StudioFlowNode[]>(
    Array.isArray(initialSaved?.flowNodes) ? initialSaved.flowNodes : INITIAL_FLOW_NODES
  );
  const [flowEdges, setFlowEdges] = useState<Edge[]>(
    Array.isArray(initialSaved?.flowEdges) ? initialSaved.flowEdges : INITIAL_FLOW_EDGES
  );
  const [generatorSource, setGeneratorSource] = useState<GeneratorSource>(
    initialSaved?.generatorSource || 'blocks'
  );

  // Objects created directly via 2D Slice View or via Objects List Creator
  const [sliceObjects, setSliceObjects] = useState<SceneObjectSpec[]>(
    Array.isArray(initialSaved?.sliceObjects) ? initialSaved.sliceObjects : []
  );
  const [manualObjects, setManualObjects] = useState<SceneObjectSpec[]>(
    Array.isArray(initialSaved?.manualObjects) ? initialSaved.manualObjects : []
  );
  const [deletedIds, setDeletedIds] = useState<string[]>(
    Array.isArray(initialSaved?.deletedIds) ? initialSaved.deletedIds : []
  );
  const [objectAttachments, setObjectAttachments] = useState<Record<string, ObjectEditAttachment[]>>(
    initialSaved?.objectAttachments || {}
  );
  const [editingObjectId, setEditingObjectId] = useState<string | null>(null);

  // Per-object manual overrides & custom invisible reference frames
  const [overrides, setOverrides] = useState<Record<string, ObjectOverride>>(
    initialSaved?.overrides || {}
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [customFrames, setCustomFrames] = useState<ReferenceFrameSpec[]>(
    Array.isArray(initialSaved?.customFrames) ? initialSaved.customFrames : []
  );

  // Translucent 3D Slice Plane state
  const [slicePlane, setSlicePlane] = useState<SlicePlaneState>(
    initialSaved?.slicePlane || createInitialSlicePlane()
  );

  // Simulation time & playback controls
  const [isPlaying, setIsPlaying] = useState(
    typeof initialSaved?.isPlaying === 'boolean' ? initialSaved.isPlaying : true
  );
  const [timeSpeed, setTimeSpeed] = useState(
    typeof initialSaved?.timeSpeed === 'number' ? initialSaved.timeSpeed : 1.0
  );
  const [displayTime, setDisplayTime] = useState(
    typeof initialSaved?.simTime === 'number' ? initialSaved.simTime : 0
  );
  const simTimeRef = useRef(typeof initialSaved?.simTime === 'number' ? initialSaved.simTime : 0);

  // Viewport & UI layout state (Drag Rotate ON by default)
  const [dragRotateEnabled, setDragRotateEnabled] = useState(true);
  const [sceneGravityEnabled, setSceneGravityEnabled] = useState(false);
  const [sceneSolidifyGround, setSceneSolidifyGround] = useState(false);
  const { subViewByApp, setAppSubView } = useSuperNav();
  const [activeSection, setActiveSection] = useState<LabSection>(() => {
    const sv = subViewByApp['motion-3d'] as LabSection | undefined;
    return sv && VALID_LAB_SECTIONS.includes(sv) ? sv : 'home';
  });
  const [cameraCommand, setCameraCommand] = useState<{ preset: CameraPreset; nonce: number } | null>(
    null
  );
  const [restartNonce, setRestartNonce] = useState(0);
  const [zoomScale, setZoomScale] = useState(
    typeof initialSaved?.zoomScale === 'number' ? initialSaved.zoomScale : 1.0
  );
  const [coordMode, setCoordMode] = useState<CoordDisplayMode>('cartesian');
  const [selectedViewFrameId, setSelectedViewFrameId] = useState<string>('auto');
  const [cameraLockToFrame, setCameraLockToFrame] = useState(true);
  const [showMotionCurves, setShowMotionCurves] = useState(
    typeof initialSaved?.showMotionCurves === 'boolean' ? initialSaved.showMotionCurves : true
  );
  const [showReferenceFrames, setShowReferenceFrames] = useState<boolean>(
    typeof initialSaved?.showReferenceFrames === 'boolean'
      ? initialSaved.showReferenceFrames
      : true
  );
  const [hiddenFrameIds, setHiddenFrameIds] = useState<string[]>(
    Array.isArray(initialSaved?.hiddenFrameIds) ? initialSaved.hiddenFrameIds : []
  );
  const handleToggleFrameVisibility = useCallback((frameId: string) => {
    setHiddenFrameIds((prev) =>
      prev.includes(frameId) ? prev.filter((id) => id !== frameId) : [...prev, frameId]
    );
  }, []);
  const xmlInputRef = useRef<HTMLInputElement | null>(null);

  // AutoSave, Undo/Redo, & Models Manager state
  const [autoSaveEnabled, setAutoSaveEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(AUTOSAVE_ENABLED_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [modelsModalOpen, setModelsModalOpen] = useState(false);
  const [newModelNameInput, setNewModelNameInput] = useState('');
  const [newModelTemplateId, setNewModelTemplateId] = useState<string>('blank');
  const [savedModels, setSavedModels] = useState<SavedModelEntry[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_MODELS_KEY);
      return raw ? (JSON.parse(raw) as SavedModelEntry[]) : [];
    } catch {
      return [];
    }
  });

  // Undo/Redo stacks
  const [undoStack, setUndoStack] = useState<StudioSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<StudioSnapshot[]>([]);
  const lastCommittedSnapRef = useRef<string>('');
  const isApplyingHistoryRef = useRef(false);

  // Compile active procedural structures in real time
  const compiledBlocks = useMemo(() => compileBlocksFull(blocks, 0), [blocks]);
  const liveCompiledVars = useMemo(
    () => (compiledBlocks.usesTimeVar ? compileBlocksFull(blocks, displayTime) : compiledBlocks),
    [compiledBlocks, blocks, displayTime]
  );
  const blockObjects = compiledBlocks.objects;
  const nodeObjects = useMemo(
    () => compileNodeGraphToObjects(flowNodes, flowEdges),
    [flowNodes, flowEdges]
  );

  const allObjects = useMemo<SceneObjectSpec[]>(() => {
    const generated =
      generatorSource === 'blocks'
        ? blockObjects
        : generatorSource === 'nodes'
          ? nodeObjects
          : [...blockObjects, ...nodeObjects];
    const deletedSet = new Set(deletedIds);
    return [...generated, ...sliceObjects, ...manualObjects]
      .filter((obj) => !deletedSet.has(obj.id))
      .map((obj) => {
        const atts = objectAttachments[obj.id];
        return atts && atts.length > 0 ? { ...obj, attachments: atts } : obj;
      });
  }, [generatorSource, blockObjects, nodeObjects, sliceObjects, manualObjects, deletedIds, objectAttachments]);

  const effectiveOverrides = useMemo<Record<string, ObjectOverride>>(() => {
    const patches = compiledBlocks.externalPatches;
    const merged: Record<string, ObjectOverride> = { ...overrides };
    if (patches && Object.keys(patches).length > 0) {
      for (const obj of allObjects) {
        const key = obj.name.trim().toLowerCase();
        const ext =
          patches[key] ||
          Object.entries(patches).find(([k]) => key.includes(k))?.[1];
        if (ext) {
          const base = merged[obj.id] || {};
          merged[obj.id] = {
            ...base,
            ...ext,
            positionOffset: [
              (base.positionOffset?.[0] ?? 0) + (ext.positionOffset?.[0] ?? 0),
              (base.positionOffset?.[1] ?? 0) + (ext.positionOffset?.[1] ?? 0),
              (base.positionOffset?.[2] ?? 0) + (ext.positionOffset?.[2] ?? 0),
            ],
            rotationOffset: [
              (base.rotationOffset?.[0] ?? 0) + (ext.rotationOffset?.[0] ?? 0),
              (base.rotationOffset?.[1] ?? 0) + (ext.rotationOffset?.[1] ?? 0),
              (base.rotationOffset?.[2] ?? 0) + (ext.rotationOffset?.[2] ?? 0),
            ],
            scaleMultiplier: [
              (base.scaleMultiplier?.[0] ?? 1) * (ext.scaleMultiplier?.[0] ?? 1),
              (base.scaleMultiplier?.[1] ?? 1) * (ext.scaleMultiplier?.[1] ?? 1),
              (base.scaleMultiplier?.[2] ?? 1) * (ext.scaleMultiplier?.[2] ?? 1),
            ],
            extraMotionTracks: [
              ...(base.extraMotionTracks || []),
              ...(ext.extraMotionTracks || []),
            ],
            timedSteps: [
              ...(base.timedSteps || []),
              ...(ext.timedSteps || []),
            ],
          };
        }
      }
    }

    if (sceneGravityEnabled) {
      for (const obj of allObjects) {
        const cur = merged[obj.id] || {};
        const hasExplicitGravity =
          Boolean(obj.evalDynamicAtTime) ||
          obj.motionTracks.some((t) => t.kind === 'frame_motion') ||
          (cur.extraMotionTracks || []).some((t) => t.kind === 'frame_motion');
        if (!hasExplicitGravity) {
          merged[obj.id] = {
            ...cur,
            extraMotionTracks: [
              ...(cur.extraMotionTracks || []),
              {
                kind: 'frame_motion',
                speed: 0,
                amplitude: 0,
                frequency: 0,
                radius: 0,
                minScale: 1,
                maxScale: 1,
                phase: 0,
                easing: 'linear',
                velocity: [0, 0, 0],
                acceleration: [0, -9.81, 0],
                groundBounce: true,
                restitution: 0.78,
                cyclePeriod: 5.0,
              },
            ],
          };
        }
      }
    }

    if (sceneSolidifyGround) {
      for (const obj of allObjects) {
        const cur = merged[obj.id] || {};
        merged[obj.id] = {
          ...cur,
          solidifyGround: true,
        };
      }
    }

    return merged;
  }, [overrides, compiledBlocks.externalPatches, allObjects, sceneGravityEnabled, sceneSolidifyGround]);

  const allFrames = useMemo(
    () => [...compiledBlocks.referenceFrames, ...customFrames],
    [compiledBlocks.referenceFrames, customFrames]
  );

  const allObserverFrames = useMemo(
    () => [...allFrames, ...QUICK_OBSERVER_FRAMES],
    [allFrames]
  );

  const activeViewFrame = useMemo<ReferenceFrameSpec | null>(() => {
    if (selectedViewFrameId === 'world') return null;
    if (selectedViewFrameId === 'auto') {
      if (!compiledBlocks.defaultViewFrameId) return null;
      return allObserverFrames.find((f) => f.id === compiledBlocks.defaultViewFrameId) || null;
    }
    return allObserverFrames.find((f) => f.id === selectedViewFrameId) || null;
  }, [selectedViewFrameId, compiledBlocks.defaultViewFrameId, allObserverFrames]);

  const availableObjectNames = useMemo(
    () => Array.from(new Set(allObjects.map((o) => o.name).filter(Boolean))),
    [allObjects]
  );

  const availableFrameNames = useMemo(
    () => Array.from(new Set(allFrames.map((f) => f.name).filter(Boolean))),
    [allFrames]
  );

  const currentSnapshot: StudioSnapshot = useMemo(
    () => ({
      activePresetId,
      generatorSource,
      blocks,
      flowNodes,
      flowEdges,
      sliceObjects,
      manualObjects,
      overrides,
      objectAttachments,
      deletedIds,
      slicePlane,
      customFrames,
    }),
    [
      activePresetId,
      generatorSource,
      blocks,
      flowNodes,
      flowEdges,
      sliceObjects,
      manualObjects,
      overrides,
      objectAttachments,
      deletedIds,
      slicePlane,
      customFrames,
    ]
  );

  const applySnapshot = useCallback((snap: StudioSnapshot) => {
    isApplyingHistoryRef.current = true;
    setActivePresetId(snap.activePresetId);
    setGeneratorSource(snap.generatorSource);
    setBlocks(snap.blocks);
    setFlowNodes(snap.flowNodes);
    setFlowEdges(snap.flowEdges);
    setSliceObjects(snap.sliceObjects);
    setManualObjects(snap.manualObjects);
    setOverrides(snap.overrides);
    setObjectAttachments(snap.objectAttachments);
    setDeletedIds(snap.deletedIds);
    setSlicePlane(snap.slicePlane);
    setCustomFrames(snap.customFrames || []);
    lastCommittedSnapRef.current = JSON.stringify(snap);
    setTimeout(() => {
      isApplyingHistoryRef.current = false;
    }, 0);
  }, []);

  // Track history stack on meaningful structural edits
  useEffect(() => {
    const serialized = JSON.stringify(currentSnapshot);
    if (!lastCommittedSnapRef.current) {
      lastCommittedSnapRef.current = serialized;
      return;
    }
    if (isApplyingHistoryRef.current || serialized === lastCommittedSnapRef.current) return;
    const prevParsed = JSON.parse(lastCommittedSnapRef.current) as StudioSnapshot;
    setUndoStack((prev) => [...prev.slice(-24), prevParsed]);
    setRedoStack([]);
    lastCommittedSnapRef.current = serialized;
  }, [currentSnapshot]);

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const target = prev[prev.length - 1];
      setRedoStack((r) => [...r.slice(-24), currentSnapshot]);
      applySnapshot(target);
      return prev.slice(0, -1);
    });
  }, [applySnapshot, currentSnapshot]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const target = prev[prev.length - 1];
      setUndoStack((u) => [...u.slice(-24), currentSnapshot]);
      applySnapshot(target);
      return prev.slice(0, -1);
    });
  }, [applySnapshot, currentSnapshot]);

  const buildXMLPayload = useCallback(
    (): StudioXMLPayload => ({
      activePresetId,
      generatorSource,
      blocks,
      flowNodes,
      flowEdges,
      sliceObjects,
      manualObjects,
      overrides,
      objectAttachments,
      deletedIds,
      slicePlane,
      simTime: simTimeRef.current,
      timeSpeed,
      isPlaying,
      zoomScale,
      showMotionCurves,
      showReferenceFrames,
      hiddenFrameIds,
      customFrames,
      allObjects,
    }),
    [
      activePresetId,
      generatorSource,
      blocks,
      flowNodes,
      flowEdges,
      sliceObjects,
      manualObjects,
      overrides,
      objectAttachments,
      deletedIds,
      slicePlane,
      timeSpeed,
      isPlaying,
      zoomScale,
      showMotionCurves,
      showReferenceFrames,
      hiddenFrameIds,
      customFrames,
      allObjects,
    ]
  );

  // Persist AutoSave preference
  useEffect(() => {
    try {
      localStorage.setItem(AUTOSAVE_ENABLED_KEY, String(autoSaveEnabled));
    } catch {
      // ignore
    }
    saveWorkspaceStateToDb(userKey, 'motion_3d_prefs', String(autoSaveEnabled), { isGuest });
  }, [autoSaveEnabled, isGuest, userKey]);

  // Save XML to sessionStorage & localStorage periodically when AutoSave is ON (plus debounced on state change)
  const persistXMLToStorage = useCallback(() => {
    try {
      const xml = serializeStudioToXML(buildXMLPayload());
      sessionStorage.setItem(SESSION_XML_KEY, xml);
      if (autoSaveEnabled) {
        localStorage.setItem(LOCAL_AUTOSAVE_XML_KEY, xml);
        saveWorkspaceStateToDb(userKey, 'motion_3d_autosave', xml, { isGuest, debounceMs: 900 });
      }
      setLastSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    } catch {
      // ignore quota errors
    }
  }, [autoSaveEnabled, buildXMLPayload, isGuest, userKey]);

  useEffect(() => {
    const timer = window.setTimeout(persistXMLToStorage, 900);
    return () => window.clearTimeout(timer);
  }, [persistXMLToStorage]);

  useEffect(() => {
    if (!autoSaveEnabled) return;
    const interval = window.setInterval(persistXMLToStorage, 15000);
    return () => window.clearInterval(interval);
  }, [autoSaveEnabled, persistXMLToStorage]);

  const persistSavedModelsList = (next: SavedModelEntry[]) => {
    setSavedModels(next);
    try {
      localStorage.setItem(SAVED_MODELS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    saveWorkspaceStateToDb(userKey, 'motion_3d_models', next, { isGuest });
  };

  const handleSaveCurrentToModels = () => {
    const cleanName = newModelNameInput.trim() || modelName || `Model ${savedModels.length + 1}`;
    const xml = serializeStudioToXML(buildXMLPayload());
    const entry: SavedModelEntry = {
      id: `mdl_${Date.now().toString(36)}`,
      name: cleanName,
      updatedAt: new Date().toLocaleString(),
      presetBase: activePresetId,
      objectCount: allObjects.length,
      xml,
    };
    const next = [entry, ...savedModels.filter((m) => m.name !== cleanName)];
    persistSavedModelsList(next);
    setModelName(cleanName);
    setNewModelNameInput('');
  };

  const applyParsedXML = useCallback((parsed: Partial<StudioXMLPayload>) => {
    if (parsed.activePresetId) setActivePresetId(parsed.activePresetId);
    if (parsed.generatorSource) setGeneratorSource(parsed.generatorSource);
    if (Array.isArray(parsed.blocks)) setBlocks(parsed.blocks);
    if (Array.isArray(parsed.flowNodes)) setFlowNodes(parsed.flowNodes);
    if (Array.isArray(parsed.flowEdges)) setFlowEdges(parsed.flowEdges);
    if (Array.isArray(parsed.sliceObjects)) setSliceObjects(parsed.sliceObjects);
    if (Array.isArray(parsed.manualObjects)) setManualObjects(parsed.manualObjects);
    if (parsed.overrides) setOverrides(parsed.overrides);
    if (parsed.objectAttachments) setObjectAttachments(parsed.objectAttachments);
    if (Array.isArray(parsed.deletedIds)) setDeletedIds(parsed.deletedIds);
    if (parsed.slicePlane) setSlicePlane(parsed.slicePlane);
    if (Array.isArray(parsed.customFrames)) setCustomFrames(parsed.customFrames);
    if (typeof parsed.simTime === 'number') {
      simTimeRef.current = parsed.simTime;
      setDisplayTime(parsed.simTime);
    }
    if (typeof parsed.timeSpeed === 'number') setTimeSpeed(parsed.timeSpeed);
    if (typeof parsed.isPlaying === 'boolean') setIsPlaying(parsed.isPlaying);
    if (typeof parsed.zoomScale === 'number') setZoomScale(parsed.zoomScale);
    if (typeof parsed.showMotionCurves === 'boolean') setShowMotionCurves(parsed.showMotionCurves);
    if (typeof parsed.showReferenceFrames === 'boolean') {
      setShowReferenceFrames(parsed.showReferenceFrames);
    }
    if (Array.isArray(parsed.hiddenFrameIds)) {
      setHiddenFrameIds(parsed.hiddenFrameIds);
    }
    setEditingObjectId(null);
    setSelectedId(null);
  }, []);

  // Rehydrate 3D saved models & autosave when DB workspace state syncs
  useEffect(() => {
    const onHydrated = () => {
      const dbModels = getHydratedWorkspaceState<SavedModelEntry[]>(userKey, 'motion_3d_models');
      if (Array.isArray(dbModels) && dbModels.length > 0) {
        setSavedModels(dbModels);
      }
      const dbAutoPref = getHydratedWorkspaceState<string | boolean>(userKey, 'motion_3d_prefs');
      if (dbAutoPref !== null && dbAutoPref !== undefined) {
        setAutoSaveEnabled(dbAutoPref === true || dbAutoPref === 'true');
      }
      const dbXml = getHydratedWorkspaceState<string>(userKey, 'motion_3d_autosave');
      if (typeof dbXml === 'string' && dbXml.trim() && !sessionStorage.getItem(SESSION_XML_KEY)) {
        const parsed = parseStudioFromXML(dbXml);
        if (parsed) applyParsedXML(parsed);
      }
    };
    window.addEventListener(WORKSPACE_STATES_HYDRATED_EVENT, onHydrated);
    return () => window.removeEventListener(WORKSPACE_STATES_HYDRATED_EVENT, onHydrated);
  }, [userKey, applyParsedXML]);

  const selectSection = useCallback(
    (section: LabSection) => {
      setActiveSection(section);
      setAppSubView('motion-3d', section, { triggerAction: false });
      if (section === 'blocks' && generatorSource === 'nodes') {
        setGeneratorSource('blocks');
      } else if (section === 'nodes' && generatorSource === 'blocks') {
        setGeneratorSource('nodes');
      }
    },
    [generatorSource, setAppSubView]
  );

  const handleLoadSavedModel = (entry: SavedModelEntry) => {
    const parsed = parseStudioFromXML(entry.xml);
    if (parsed) {
      applyParsedXML(parsed);
      setModelName(entry.name);
      setModelsModalOpen(false);
      selectSection('view3d');
    }
  };

  const handleCreateNewModel = () => {
    const cleanName = newModelNameInput.trim() || `Model ${savedModels.length + 1}`;
    if (newModelTemplateId === 'blank') {
      setBlocks([]);
      setFlowNodes([]);
      setFlowEdges([]);
      setActivePresetId('blank');
    } else {
      const preset = STUDIO_PRESETS.find((p) => p.id === newModelTemplateId) || STUDIO_PRESETS[0];
      setActivePresetId(preset.id);
      setBlocks(preset.blocks);
      setFlowNodes(INITIAL_FLOW_NODES);
      setFlowEdges(INITIAL_FLOW_EDGES);
      setGeneratorSource('blocks');
    }
    setSliceObjects([]);
    setManualObjects([]);
    setOverrides({});
    setObjectAttachments({});
    setDeletedIds([]);
    setCustomFrames([]);
    setEditingObjectId(null);
    setSelectedId(null);
    setSlicePlane(createInitialSlicePlane());
    simTimeRef.current = 0;
    setDisplayTime(0);
    setModelName(cleanName);
    setNewModelNameInput('');
    setModelsModalOpen(false);
    selectSection('view3d');
  };

  const triggerCamera = useCallback((preset: CameraPreset) => {
    setCameraCommand((prev) => ({ preset, nonce: (prev?.nonce || 0) + 1 }));
  }, []);

  const handleLoadPreset = useCallback(
    (presetId: string) => {
      const preset = STUDIO_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      setActivePresetId(preset.id);
      setModelName(preset.name);
      setBlocks(preset.blocks);
      setOverrides({});
      setDeletedIds([]);
      setEditingObjectId(null);
      setSelectedId(null);
      simTimeRef.current = 0;
      setDisplayTime(0);
      setIsPlaying(true);
      if (generatorSource === 'nodes') {
        setGeneratorSource('blocks');
      }
      selectSection('view3d');
    },
    [generatorSource, selectSection]
  );

  const superMotionSub = subViewByApp['motion-3d'] as LabSection | undefined;
  useEffect(() => {
    if (superMotionSub && VALID_LAB_SECTIONS.includes(superMotionSub)) {
      setActiveSection(superMotionSub);
    }
  }, [superMotionSub]);

  const handleUpdateOverride = useCallback((id: string, patch: ObjectOverride | null) => {
    setOverrides((prev) => {
      if (patch === null) {
        const next = { ...prev };
        delete next[id];
        return next;
      }
      return { ...prev, [id]: patch };
    });
  }, []);

  const handleTranslateObjectInPlane = useCallback((objectId: string, deltaWorld: Vec3Tuple) => {
    setOverrides((prev) => {
      const cur = prev[objectId] || {};
      if (cur.absolutePosition) {
        return {
          ...prev,
          [objectId]: {
            ...cur,
            absolutePosition: [
              Number((cur.absolutePosition[0] + deltaWorld[0]).toFixed(3)),
              Number((cur.absolutePosition[1] + deltaWorld[1]).toFixed(3)),
              Number((cur.absolutePosition[2] + deltaWorld[2]).toFixed(3)),
            ],
          },
        };
      }
      const off = cur.positionOffset || [0, 0, 0];
      return {
        ...prev,
        [objectId]: {
          ...cur,
          positionOffset: [
            Number((off[0] + deltaWorld[0]).toFixed(3)),
            Number((off[1] + deltaWorld[1]).toFixed(3)),
            Number((off[2] + deltaWorld[2]).toFixed(3)),
          ],
        },
      };
    });
  }, []);

  const handleRotateObjectAroundNormal = useCallback(
    (objectId: string, deltaDeg: number) => {
      const basis = getPlaneBasis(slicePlane);
      setOverrides((prev) => {
        const cur = prev[objectId] || {};
        const rot = cur.rotationOffset || [0, 0, 0];
        return {
          ...prev,
          [objectId]: {
            ...cur,
            rotationOffset: [
              Number((rot[0] + basis.n.x * deltaDeg).toFixed(2)),
              Number((rot[1] + basis.n.y * deltaDeg).toFixed(2)),
              Number((rot[2] + basis.n.z * deltaDeg).toFixed(2)),
            ],
          },
        };
      });
    },
    [slicePlane]
  );

  const handleScaleObjectUniform = useCallback((objectId: string, ratio: number) => {
    setOverrides((prev) => {
      const cur = prev[objectId] || {};
      const sc = cur.scaleMultiplier || [1, 1, 1];
      return {
        ...prev,
        [objectId]: {
          ...cur,
          scaleMultiplier: [
            Math.max(0.15, Math.min(6, Number((sc[0] * ratio).toFixed(3)))),
            Math.max(0.15, Math.min(6, Number((sc[1] * ratio).toFixed(3)))),
            Math.max(0.15, Math.min(6, Number((sc[2] * ratio).toFixed(3)))),
          ],
        },
      };
    });
  }, []);

  const handleImprintPathTo3D = useCallback(
    (name: string, pointsUV: Vec2Tuple[], extrudeDepth: number, color: string) => {
      const id = `slice2d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const eulerDeg = quatTupleToEulerDeg(slicePlane.quaternion);
      const newObj: SceneObjectSpec = {
        id,
        name: `${name} ${sliceObjects.length + 1}`,
        source: 'slice2d',
        shapeKind: 'custom_extrude',
        dimensions: [2.4, 2.4, extrudeDepth],
        basePosition: [...slicePlane.position],
        baseRotation: eulerDeg,
        baseScale: [1, 1, 1],
        material: createMaterialParams(color, 'anodized'),
        motionTracks: [],
        visible: true,
        customPath: {
          points: pointsUV,
          extrudeDepth,
          closed: true,
          planeQuaternion: [...slicePlane.quaternion],
          planeOrigin: [...slicePlane.position],
        },
      };
      setSliceObjects((prev) => [...prev, newObj]);
      setSelectedId(id);
    },
    [sliceObjects.length, slicePlane]
  );

  const handleUpdateCustomPathPoint = useCallback(
    (objectId: string, pointIndex: number, newUV: Vec2Tuple) => {
      setSliceObjects((prev) =>
        prev.map((obj) => {
          if (obj.id !== objectId || !obj.customPath) return obj;
          const nextPts = obj.customPath.points.map((pt, idx) =>
            idx === pointIndex ? newUV : pt
          );
          return {
            ...obj,
            customPath: {
              ...obj.customPath,
              points: nextPts,
            },
          };
        })
      );
    },
    []
  );

  const handleCreateManualObject = useCallback((spec: SceneObjectSpec) => {
    setManualObjects((prev) => [...prev, spec]);
    setSelectedId(spec.id);
  }, []);

  const handleDeleteObject = useCallback(
    (id: string) => {
      const isSlice = sliceObjects.some((o) => o.id === id);
      const isManual = manualObjects.some((o) => o.id === id);
      if (isSlice) {
        setSliceObjects((prev) => prev.filter((o) => o.id !== id));
      }
      if (isManual) {
        setManualObjects((prev) => prev.filter((o) => o.id !== id));
      }
      if (!isSlice && !isManual) {
        setDeletedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      }
      setSelectedId((cur) => (cur === id ? null : cur));
      setEditingObjectId((cur) => (cur === id ? null : cur));
    },
    [sliceObjects, manualObjects]
  );

  const handleRestoreDeleted = useCallback(() => {
    setDeletedIds([]);
  }, []);

  const handleToggleEditMode = useCallback(
    (id: string | null) => {
      setEditingObjectId(id);
      if (id) {
        setSelectedId(id);
        selectSection('slice2d');
        const spec = allObjects.find((o) => o.id === id);
        if (spec) {
          const ev = evaluateObjectAtTime(spec, overrides[id], simTimeRef.current);
          const centerY = ev.position[1] + spec.dimensions[1] * ev.scale[1] * 0.45;
          const snapped: Vec3Tuple = [
            Number(ev.position[0].toFixed(3)),
            Number(centerY.toFixed(3)),
            Number(ev.position[2].toFixed(3)),
          ];
          setSlicePlane((prev) => ({
            ...prev,
            position: snapped,
            lineBasePosition: snapped,
            lineAngle: 0,
            visible: true,
          }));
        }
        triggerCamera('focus');
      }
    },
    [allObjects, overrides, triggerCamera, selectSection]
  );

  const handleAddAttachment = useCallback((objectId: string, att: ObjectEditAttachment) => {
    setObjectAttachments((prev) => ({
      ...prev,
      [objectId]: [...(prev[objectId] || []), att],
    }));
  }, []);

  const handleDeleteAttachment = useCallback((objectId: string, attachmentId: string) => {
    setObjectAttachments((prev) => ({
      ...prev,
      [objectId]: (prev[objectId] || []).filter((a) => a.id !== attachmentId),
    }));
  }, []);

  const handleClearAttachments = useCallback((objectId: string) => {
    setObjectAttachments((prev) => {
      const next = { ...prev };
      delete next[objectId];
      return next;
    });
  }, []);

  const handleClearScreen = useCallback(() => {
    setBlocks([]);
    setFlowNodes([]);
    setFlowEdges([]);
    setSliceObjects([]);
    setManualObjects([]);
    setOverrides({});
    setObjectAttachments({});
    setDeletedIds([]);
    setCustomFrames([]);
    setEditingObjectId(null);
    setSelectedId(null);
    simTimeRef.current = 0;
    setDisplayTime(0);
  }, []);

  const handleDownloadXML = useCallback(() => {
    downloadStudioXML(buildXMLPayload());
  }, [buildXMLPayload]);

  const handleImportXMLFile = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        const parsed = parseStudioFromXML(text);
        if (!parsed) return;
        applyParsedXML(parsed);
      };
      reader.readAsText(file);
      e.target.value = '';
    },
    [applyParsedXML]
  );

  const handleRestartViewer = useCallback(() => {
    simTimeRef.current = 0;
    setDisplayTime(0);
    setIsPlaying(true);
    setRestartNonce((n) => n + 1);
  }, []);

  // Customizable 3D studio action shortcuts (Undo, Redo, Play/Pause, Restart)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.body?.dataset.recordingShortcut === '1') return;
      if (isEditableTarget(e.target)) return;
      const k = resolveKeyNameFromEvent(e);
      if (!k) return;
      const held = new Set([k]);
      const mods = { ctrl: e.ctrlKey, alt: e.altKey, shift: e.shiftKey, meta: e.metaKey };
      const targetEl = e.target as HTMLElement | null;
      const tag = targetEl?.tagName;

      if (matchesShortcutCombo(held, mods, studioShortcuts.studioUndo)) {
        e.preventDefault();
        handleUndo();
      } else if (matchesShortcutCombo(held, mods, studioShortcuts.studioRedo)) {
        e.preventDefault();
        handleRedo();
      } else if (matchesShortcutCombo(held, mods, studioShortcuts.studioRestart)) {
        e.preventDefault();
        handleRestartViewer();
      } else if (
        matchesShortcutCombo(held, mods, studioShortcuts.studioPlayPause) &&
        tag !== 'BUTTON' &&
        tag !== 'A' &&
        tag !== 'SUMMARY'
      ) {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [studioShortcuts, handleUndo, handleRedo, handleRestartViewer]);

  const handleResetAll = () => {
    simTimeRef.current = 0;
    setDisplayTime(0);
    setTimeSpeed(1.0);
    setZoomScale(1.0);
    setRestartNonce((n) => n + 1);
    const defaultPreset = STUDIO_PRESETS.find((p) => p.id === activePresetId) || STUDIO_PRESETS[0];
    setBlocks(defaultPreset.blocks);
    setFlowNodes(INITIAL_FLOW_NODES);
    setFlowEdges(INITIAL_FLOW_EDGES);
    setOverrides({});
    setSliceObjects([]);
    setManualObjects([]);
    setDeletedIds([]);
    setObjectAttachments({});
    setCustomFrames([]);
    setEditingObjectId(null);
    setSelectedId(null);
    setSlicePlane(createInitialSlicePlane());
    triggerCamera('iso');
  };

  const selectedEvaluated = useMemo(() => {
    const targetId = editingObjectId || selectedId;
    const spec = allObjects.find((o) => o.id === targetId);
    if (!spec) return null;
    return evaluateObjectAtTime(spec, effectiveOverrides[spec.id], displayTime);
  }, [allObjects, selectedId, editingObjectId, effectiveOverrides, displayTime]);

  const selectedEquationSummary = useMemo(() => {
    if (!selectedEvaluated) return null;
    return getDynamicShapeEquations(
      selectedEvaluated.spec.shapeKind,
      selectedEvaluated.shapeParams,
      selectedEvaluated.spec.dimensions,
      selectedEvaluated.position,
      selectedEvaluated.spec.customPath
    );
  }, [selectedEvaluated]);

  const activeCoords = useMemo(() => {
    const rawPos: Vec3Tuple = selectedEvaluated ? selectedEvaluated.position : slicePlane.position;
    const pos: Vec3Tuple = activeViewFrame
      ? evaluateCoordsInFrame(rawPos, activeViewFrame, displayTime)
      : rawPos;
    const rot: Vec3Tuple = selectedEvaluated ? selectedEvaluated.rotation : slicePlane.rotation;
    const basis = getPlaneBasis(slicePlane);
    const uv = worldToPlaneUV(pos, basis);
    const r = Math.hypot(pos[0], pos[1], pos[2]);
    const theta = (Math.atan2(pos[2], pos[0]) * 180) / Math.PI;
    const phi = r > 1e-5 ? (Math.acos(Math.max(-1, Math.min(1, pos[1] / r))) * 180) / Math.PI : 0;
    return {
      label: selectedEvaluated ? selectedEvaluated.spec.name : 'Translucent Slice Plane',
      pos,
      rot,
      uv,
      r,
      theta,
      phi,
    };
  }, [selectedEvaluated, slicePlane, activeViewFrame, displayTime]);

  const handleToggleGravityFrame = () => {
    const existing = customFrames.find((f) => f.id === 'gravity_frame_preset');
    if (existing) {
      setSelectedViewFrameId((prev) => {
        const next = prev === existing.id ? 'world' : existing.id;
        if (next !== 'world') setCameraLockToFrame(true);
        return next;
      });
      simTimeRef.current = 0;
      setDisplayTime(0);
      setRestartNonce((n) => n + 1);
      return;
    }
    const gravFrame: ReferenceFrameSpec = {
      id: 'gravity_frame_preset',
      name: 'Non-Inertial Gravity Frame (ay=+9.81)',
      frameKind: 'non_inertial',
      origin: [0, 0, 0],
      direction: [1, 0, 0],
      velocity: [0, 0, 0],
      acceleration: [0, 9.81, 0],
      rotAxis: 'y',
      angularSpeedDeg: 0,
      oscAxis: 'y',
      oscAmplitude: 0,
      oscFrequency: 1,
      oscPhase: 0,
      cyclePeriod: 5.0,
    };
    setCustomFrames((prev) => [...prev, gravFrame]);
    setSelectedViewFrameId(gravFrame.id);
    setCameraLockToFrame(true);
    simTimeRef.current = 0;
    setDisplayTime(0);
    setIsPlaying(true);
    setRestartNonce((n) => n + 1);
  };

  const handleToggleCameraFrameLock = () => {
    if (!cameraLockToFrame && !activeViewFrame) {
      // Automatically choose user/block frame if available, otherwise quick rotating frame
      const fallbackFrameId =
        allFrames[0]?.id || QUICK_OBSERVER_FRAMES[0].id;
      setSelectedViewFrameId(fallbackFrameId);
      setCameraLockToFrame(true);
      return;
    }
    setCameraLockToFrame((v) => !v);
  };

  const syncSliceToFrame = useCallback(
    (frame: ReferenceFrameSpec, simT: number) => {
      const fs = evaluateReferenceFrameAtTime(frame, simT);
      const q: [number, number, number, number] = [
        fs.quaternion.x,
        fs.quaternion.y,
        fs.quaternion.z,
        fs.quaternion.w,
      ];
      const euler = quatTupleToEulerDeg(q);
      setSlicePlane((prev) => ({
        ...prev,
        visible: true,
        position: [
          Number(fs.origin[0].toFixed(3)),
          Number(fs.origin[1].toFixed(3)),
          Number(fs.origin[2].toFixed(3)),
        ],
        quaternion: q,
        rotation: euler,
        lineBasePosition: [...fs.origin],
        lineBaseQuaternion: q,
        lineAngle: 0,
      }));
      selectSection('slice2d');
    },
    [selectSection]
  );

  // Automatically track any block-defined frame marked with "2D Slice" (`syncToSlice2D`)
  const syncedSliceFrame = useMemo(
    () => allFrames.find((f) => f.syncToSlice2D) || null,
    [allFrames]
  );

  useEffect(() => {
    if (!syncedSliceFrame) return;
    const fs = evaluateReferenceFrameAtTime(syncedSliceFrame, displayTime);
    const q: [number, number, number, number] = [
      fs.quaternion.x,
      fs.quaternion.y,
      fs.quaternion.z,
      fs.quaternion.w,
    ];
    const euler = quatTupleToEulerDeg(q);
    setSlicePlane((prev) => ({
      ...prev,
      visible: true,
      position: [
        Number(fs.origin[0].toFixed(3)),
        Number(fs.origin[1].toFixed(3)),
        Number(fs.origin[2].toFixed(3)),
      ],
      quaternion: q,
      rotation: euler,
    }));
  }, [syncedSliceFrame, displayTime]);

  const handleQuickBakeFrom3D = () => {
    const pts: Vec2Tuple[] = Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      return [Number((Math.cos(a) * 1.45).toFixed(3)), Number((Math.sin(a) * 1.45).toFixed(3))];
    });
    handleImprintPathTo3D('Transverse Slice Layer', pts, 0.36, '#38bdf8');
  };

  return (
    <div className="w-full space-y-3">
      {/* Top Studio Header & Controls Bar */}
      <header className="asan-tool-top-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Title & Active Model Info */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-cyan-500/15 border border-blue-200 dark:border-cyan-400/35 flex items-center justify-center shrink-0">
              <Box className="w-5 h-5 text-blue-600 dark:text-cyan-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="asan-elite-badge rounded px-2 py-0.5 text-[10px] font-bold">
                  3D STUDIO
                </span>
                <span className="text-xs font-mono text-blue-700 dark:text-cyan-400 truncate max-w-[200px]">
                  {modelName}
                </span>
              </div>
              <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate">
                3D Motion &amp; Slice Studio
              </h1>
            </div>
          </div>

          {/* Engine Mode Switch */}
          <div className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            {(
              [
                { id: 'blocks', label: 'Code Blocks' },
                { id: 'nodes', label: 'Node Graph' },
                { id: 'combined', label: 'Combined' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  setGeneratorSource(mode.id);
                  if (mode.id === 'blocks') selectSection('blocks');
                  if (mode.id === 'nodes') selectSection('nodes');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  generatorSource === mode.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {/* Action Strip: Undo, Redo, AutoSave, Models, XML, Reset */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors"
              title="Redo (Ctrl+Y)"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setAutoSaveEnabled((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap ${
                autoSaveEnabled
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
              }`}
              title={lastSavedAt ? `AutoSave XML to session & local storage (Last: ${lastSavedAt})` : 'Toggle XML AutoSave'}
            >
              <Save className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{autoSaveEnabled ? 'AutoSave On' : 'AutoSave Off'}</span>
            </button>

            <button
              type="button"
              onClick={() => setModelsModalOpen(true)}
              className="px-2.5 py-1.5 rounded-lg border border-blue-200 dark:border-cyan-800 bg-blue-50 dark:bg-cyan-950/40 text-blue-700 dark:text-cyan-300 text-xs font-semibold flex items-center gap-1.5 hover:bg-blue-100 dark:hover:bg-cyan-900/50 transition-colors whitespace-nowrap"
              title="Manage saved models or create a new model (Blank or Template)"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Save / Models ({savedModels.length})</span>
            </button>

            <div className="hidden xl:flex items-center gap-2 px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <ZoomIn className="w-3.5 h-3.5 text-blue-600 dark:text-cyan-400" />
              <input
                type="range"
                min={0.6}
                max={2.0}
                step={0.05}
                value={zoomScale}
                onChange={(e) => setZoomScale(parseFloat(e.target.value))}
                className="cad-slider w-14"
                title="3D Camera Optical Zoom"
              />
              <span className="text-[11px] font-mono-tabular text-slate-700 dark:text-cyan-300 w-7 text-right">
                {zoomScale.toFixed(1)}x
              </span>
            </div>

            <input
              ref={xmlInputRef}
              type="file"
              accept=".xml,application/xml,text/xml"
              onChange={handleImportXMLFile}
              className="hidden"
            />

            <button
              type="button"
              onClick={handleDownloadXML}
              className="px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-500/15 hover:bg-amber-100 dark:hover:bg-amber-500/25 border border-amber-300 dark:border-amber-400/40 text-xs font-semibold text-amber-800 dark:text-amber-200 flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
              title="Download full studio scene as XML"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">XML</span>
            </button>

            <button
              type="button"
              onClick={() => xmlInputRef.current?.click()}
              className="p-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 transition-colors shrink-0"
              title="Import XML project"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handleClearScreen}
              className="px-2 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-500/12 hover:bg-rose-100 dark:hover:bg-rose-500/25 border border-rose-200 dark:border-rose-500/30 text-xs font-medium text-rose-700 dark:text-rose-200 flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
              title="Clear canvas"
            >
              <Eraser className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handleResetAll}
              className="px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
              title="Reset preset"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <PWAInstallButton />
          </div>
        </div>

        {/* Individual Studio Section Navigation Strip */}
        <nav
          aria-label="3D Studio sections"
          className="flex items-center gap-1 pt-2 border-t border-slate-200 dark:border-slate-800 overflow-x-auto studio-scroll-x"
        >
          {STUDIO_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const active = activeSection === sec.id;
            const suffix =
              sec.id === 'objects'
                ? ` (${allObjects.length})`
                : sec.id === 'frames'
                  ? ` (${allObserverFrames.length})`
                  : '';
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => selectSection(sec.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {sec.label}
                  {suffix}
                </span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* SECTION: PROJECTS HOME */}
      {activeSection === 'home' && (
        <section className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-cyan-400">
                3D Projects Home · Active Scene: {modelName}
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                Launch a 3D Simulation or Resume Your Saved Models
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Click any saved model or kinematics example below to open it directly inside the full-screen 3D Viewport, or switch individually into 2D Slice, Motion Blocks, Node Flow, Telemetry Graph, or Reference Frames.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => selectSection('view3d')}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
              >
                <Box className="w-4 h-4" />
                Open Active 3D Viewport
              </button>
              <button
                type="button"
                onClick={() => {
                  handleClearScreen();
                  setModelName('Blank Studio Model');
                  selectSection('view3d');
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                New Blank Model
              </button>
              <button
                type="button"
                onClick={() => selectSection('docs')}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
              >
                <BookOpen className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
                Documentation
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Saved 3D Models */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Your Saved 3D Models ({savedModels.length})
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Synced across sessions as XML models
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModelsModalOpen(true)}
                  className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                >
                  Save Current
                </button>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newModelNameInput}
                  onChange={(e) => setNewModelNameInput(e.target.value)}
                  placeholder="Save current scene as..."
                  className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleSaveCurrentToModels}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1 shrink-0"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save
                </button>
              </div>

              {savedModels.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 text-center">
                  No saved 3D models yet. Save your active scene above or launch any preset on the right.
                </div>
              ) : (
                <div className="space-y-2 max-h-[420px] overflow-y-auto studio-scroll pr-1">
                  {savedModels.map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 flex items-center justify-between gap-2 hover:border-blue-400 dark:hover:border-cyan-500/60 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => handleLoadSavedModel(m)}
                        className="text-left min-w-0 flex-1"
                      >
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {m.name}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                          {m.objectCount} objects · {m.updatedAt}
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleLoadSavedModel(m)}
                          className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            persistSavedModelsList(savedModels.filter((item) => item.id !== m.id))
                          }
                          className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          title="Delete saved model"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Built-in Kinematics & Physics Examples */}
            <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-sky-500" />
                    Built-in Kinematics &amp; 3D Physics Presets ({STUDIO_PRESETS.length})
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Click any preset card to load its blocks and open the 3D Viewport
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {STUDIO_PRESETS.map((preset) => {
                  const isActive = preset.id === activePresetId;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleLoadPreset(preset.id)}
                      className={`text-left p-3.5 rounded-xl border transition-all ${
                        isActive
                          ? 'bg-blue-50 dark:bg-sky-500/15 border-blue-500 dark:border-sky-400 text-slate-900 dark:text-white'
                          : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-sky-500/60 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="text-xs font-bold line-clamp-2">{preset.name}</div>
                      <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {preset.blocks.length} kinematic scene blocks · Ready for 3D simulation
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[10px] font-mono text-blue-600 dark:text-sky-400">
                        <span>{preset.blocks.length} root blocks</span>
                        <span>Open 3D Viewport →</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SECTION: ONLY 3D VIEWPORT + TIMELINE / KINEMATICS BAR */}
      {activeSection === 'view3d' && (
        <div className="w-full h-auto lg:h-[calc(100dvh-13rem)] lg:min-h-[600px] rounded-2xl border border-slate-200 dark:border-sky-400/25 bg-[#060a14] text-slate-100 flex flex-col p-2.5 gap-2.5">
          <div className="relative flex-1 min-h-[380px] sm:min-h-[440px] rounded-xl border border-sky-400/25 bg-[#060a14] overflow-hidden">
            <Viewport3D
              objects={allObjects}
              overrides={effectiveOverrides}
              slicePlane={slicePlane}
              selectedId={selectedId}
              onSelectObject={setSelectedId}
              isPlaying={isPlaying}
              timeSpeed={timeSpeed}
              simTimeRef={simTimeRef}
              onTimeTick={setDisplayTime}
              cameraCommand={cameraCommand}
              zoomScale={zoomScale}
              editingObjectId={editingObjectId}
              showMotionCurves={showMotionCurves}
              allowDragRotate={dragRotateEnabled}
              solidifyGround={sceneSolidifyGround}
              activeViewFrame={activeViewFrame}
              allFrames={allObserverFrames}
              lockCameraToFrame={cameraLockToFrame}
              restartNonce={restartNonce}
              cameraShortcuts={studioShortcuts}
              showReferenceFrames={showReferenceFrames}
              hiddenFrameIds={hiddenFrameIds}
            />

            {/* Isolated 3D Edit Mode Banner */}
            {editingObjectId && selectedEvaluated && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-lg bg-[#1c1306]/95 border border-amber-400/60 flex items-center gap-2.5 shadow-lg">
                <Pencil className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="text-xs font-semibold text-amber-200 whitespace-nowrap">
                  3D Edit Mode · {selectedEvaluated.spec.name}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSlicePlane((prev) => ({ ...prev, clipEnabled: !prev.clipEnabled }))
                  }
                  className={`px-2 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 whitespace-nowrap ${
                    slicePlane.clipEnabled
                      ? 'bg-sky-600 text-white'
                      : 'bg-[#0b1322] text-slate-300 border border-sky-500/30'
                  }`}
                >
                  <Scissors className="w-3 h-3" />
                  {slicePlane.clipEnabled ? 'Cut On' : 'Cut Off'}
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleEditMode(null)}
                  className="px-2.5 py-0.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
                >
                  <Check className="w-3 h-3" />
                  Done Editing
                </button>
              </div>
            )}

            {/* Top-Left Minimal Spatial Overlay */}
            <div className="absolute top-3 left-3 z-10 px-3 py-2 rounded-lg bg-[#070d1a]/92 border border-sky-500/25 pointer-events-none max-w-[270px]">
              <div className="text-xs font-semibold text-sky-300 font-mono-tabular">
                {editingObjectId ? 'Isolated 3D Object View' : 'Origin (0, 0, 0) · +X Right · +Y Up · +Z Fwd'}
              </div>
              <div className="mt-1 space-y-0.5 text-[11px] font-mono-tabular text-slate-300">
                <div>
                  Objects: <span className="text-white">{editingObjectId ? 1 : allObjects.length}</span> · Imprints:{' '}
                  <span className="text-amber-300">{sliceObjects.length}</span>
                </div>
                <div>
                  Plane: ({slicePlane.position.map((v) => v.toFixed(1)).join(', ')}) ·{' '}
                  {slicePlane.clipEnabled ? 'Clip On' : 'Translucent'}
                  {sceneSolidifyGround ? ' · Ground Solid' : ''}
                  {cameraLockToFrame && activeViewFrame ? ` · Cam→${activeViewFrame.name}` : ''}
                </div>
                <div className="text-[10px] text-slate-400 pt-0.5 border-t border-white/10 truncate">
                  Cam Move: {(studioShortcuts.cameraForward || DEFAULT_STUDIO_SHORTCUTS.cameraForward)}/
                  {(studioShortcuts.cameraBackward || DEFAULT_STUDIO_SHORTCUTS.cameraBackward)}/
                  {(studioShortcuts.cameraLeft || DEFAULT_STUDIO_SHORTCUTS.cameraLeft)}/
                  {(studioShortcuts.cameraRight || DEFAULT_STUDIO_SHORTCUTS.cameraRight)} ·{' '}
                  {(studioShortcuts.cameraUp || DEFAULT_STUDIO_SHORTCUTS.cameraUp)}/
                  {(studioShortcuts.cameraDown || DEFAULT_STUDIO_SHORTCUTS.cameraDown)} · Rot:{' '}
                  {(studioShortcuts.cameraRotXCW || DEFAULT_STUDIO_SHORTCUTS.cameraRotXCW)}/
                  {(studioShortcuts.cameraRotYCW || DEFAULT_STUDIO_SHORTCUTS.cameraRotYCW)}/
                  {(studioShortcuts.cameraRotZCW || DEFAULT_STUDIO_SHORTCUTS.cameraRotZCW)}
                </div>
              </div>
            </div>

            {/* Top-Right Compact Camera Preset Strip + Opt-in Drag-to-Rotate */}
            <div className="absolute top-3 right-3 z-10 flex items-center gap-1 p-1 rounded-lg bg-[#070d1a]/92 border border-sky-500/25">
              {(
                [
                  { id: 'iso', label: 'Iso' },
                  { id: 'front', label: 'Front' },
                  { id: 'top', label: 'Top' },
                  { id: 'slice', label: 'Slice' },
                ] as const
              ).map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => triggerCamera(cam.id)}
                  className="px-2 py-1 rounded text-[11px] font-medium text-slate-300 hover:text-white hover:bg-sky-500/20 transition-colors whitespace-nowrap"
                >
                  {cam.label}
                </button>
              ))}
              <label
                className={`ml-1 pl-2 pr-1.5 py-1 border-l border-sky-500/20 flex items-center gap-1.5 text-[11px] font-medium cursor-pointer whitespace-nowrap rounded-r ${
                  dragRotateEnabled ? 'text-amber-300' : 'text-slate-300'
                }`}
                title="Drag mouse to orbit/rotate 3D scene (enabled by default)"
              >
                <input
                  type="checkbox"
                  checked={dragRotateEnabled}
                  onChange={(e) => setDragRotateEnabled(e.target.checked)}
                  className="accent-amber-500 rounded"
                />
                Drag Rotate
              </label>
            </div>

            {/* Bottom Action Dock inside 3D Viewport */}
            <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
              <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg transition-colors whitespace-nowrap"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? 'Pause' : 'Play'}
                </button>

                <button
                  type="button"
                  onClick={handleRestartViewer}
                  className="px-3 py-1.5 rounded-lg bg-[#070d1a]/92 hover:bg-sky-950/90 border border-sky-400/40 text-sky-200 hover:text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg transition-colors whitespace-nowrap"
                  title="Restart 3D simulation playback from t = 0.00s without discarding your changes"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restart
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSceneGravityEnabled((g) => {
                      const next = !g;
                      if (next) {
                        simTimeRef.current = 0;
                        setDisplayTime(0);
                        setIsPlaying(true);
                      }
                      return next;
                    });
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-lg transition-colors whitespace-nowrap border ${
                    sceneGravityEnabled
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : 'bg-[#070d1a]/92 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                  title="Apply real gravitational free-fall & bounce (g = 9.81 m/s²) to objects"
                >
                  Gravity g=9.81
                </button>

                <button
                  type="button"
                  onClick={() => setSceneSolidifyGround((s) => !s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-lg transition-colors whitespace-nowrap border ${
                    sceneSolidifyGround
                      ? 'bg-sky-600 border-sky-400 text-white'
                      : 'bg-[#070d1a]/92 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                  title="Make the y = 0 ground reference plane impenetrable so objects cannot pass below ground"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Solidify Ground
                </button>

                <button
                  type="button"
                  onClick={handleQuickBakeFrom3D}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 shadow-lg transition-colors whitespace-nowrap"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Imprint Slice to 3D
                </button>

                <button
                  type="button"
                  onClick={() => setShowMotionCurves((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-lg transition-colors whitespace-nowrap border ${
                    showMotionCurves
                      ? 'bg-[#0c1a30]/95 border-sky-400/60 text-sky-300'
                      : 'bg-[#070d1a]/92 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5" />
                  Motion Curves
                </button>

                <button
                  type="button"
                  onClick={() => setShowReferenceFrames((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-lg transition-colors whitespace-nowrap border ${
                    showReferenceFrames
                      ? 'bg-[#171230]/95 border-violet-400/60 text-violet-200'
                      : 'bg-[#070d1a]/92 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                  title="Show or hide reference frame coordinate triads & rings in 3D view"
                >
                  {showReferenceFrames ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                  {showReferenceFrames ? 'Frames On' : 'Frames Off'}
                </button>
              </div>

              {/* Time Speed Segmented Selector */}
              <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#070d1a]/92 border border-sky-500/25 pointer-events-auto overflow-x-auto studio-scroll-x max-w-full">
                <span className="text-[11px] text-slate-400 mr-1 whitespace-nowrap">Speed:</span>
                {SPEED_PRESETS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setTimeSpeed(spd)}
                    className={`px-1.5 py-0.5 rounded text-[11px] font-mono-tabular transition-colors whitespace-nowrap ${
                      Math.abs(timeSpeed - spd) < 0.005
                        ? 'bg-sky-500 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom Time Controller & Synchronized Kinematics Readout Bar */}
          <div className="rounded-xl border border-sky-400/20 bg-[#0a1222] px-4 py-2.5 flex flex-col gap-2 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-1 min-w-[200px]">
                <button
                  type="button"
                  onClick={handleRestartViewer}
                  className="p-1 rounded bg-[#060b16] hover:bg-sky-500/20 border border-sky-500/30 text-sky-300 hover:text-white transition-colors shrink-0"
                  title="Restart 3D simulation from t = 0s"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
                <span className="text-xs font-semibold text-sky-300 whitespace-nowrap">
                  Motion Timeline
                </span>
                <input
                  type="range"
                  min={0}
                  max={60}
                  step={0.05}
                  value={displayTime % 60}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    simTimeRef.current = v;
                    setDisplayTime(v);
                  }}
                  className="cad-slider flex-1"
                  title="Scrub animation time"
                />
                <span className="text-xs font-mono-tabular text-sky-200 whitespace-nowrap w-16 text-right">
                  t = {displayTime.toFixed(2)}s
                </span>
              </div>

              {/* Camera / Observation Frame Motion Selector */}
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-violet-300 whitespace-nowrap">
                  Camera Frame:
                </span>
                <select
                  value={selectedViewFrameId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedViewFrameId(nextId);
                    if (nextId !== 'world') {
                      setCameraLockToFrame(true);
                    }
                  }}
                  className="bg-[#060b16] border border-violet-500/35 rounded px-2 py-0.5 text-[11px] text-violet-100 max-w-[175px]"
                  title="Select the reference frame that holds the camera and defines its state of motion (objects and their paths remain unaffected)"
                >
                  <option value="auto">
                    {compiledBlocks.defaultViewFrameId ? 'Auto (Block Frame)' : 'World (Inertial)'}
                  </option>
                  <option value="world">World (Inertial)</option>
                  {allFrames.length > 0 && (
                    <optgroup label="Scene & Custom Frames">
                      {allFrames.map((f) => (
                        <option key={f.id} value={f.id}>
                          Frame: {f.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label="Observer Reference Frames (Camera / View)">
                    {QUICK_OBSERVER_FRAMES.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </optgroup>
                </select>
                <button
                  type="button"
                  onClick={handleToggleCameraFrameLock}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold border flex items-center gap-1 whitespace-nowrap transition-colors ${
                    cameraLockToFrame && activeViewFrame
                      ? 'bg-amber-500 border-amber-300 text-slate-950'
                      : 'bg-[#060b16] border-violet-500/30 text-violet-200 hover:bg-violet-500/20'
                  }`}
                  title="Mount the 3D camera on the selected reference frame"
                >
                  {cameraLockToFrame && activeViewFrame ? (
                    <Lock className="w-3 h-3" />
                  ) : (
                    <Video className="w-3 h-3" />
                  )}
                  {cameraLockToFrame && activeViewFrame
                    ? 'Cam on Frame'
                    : activeViewFrame
                      ? 'World Cam'
                      : 'Mount Cam'}
                </button>
                <button
                  type="button"
                  onClick={handleToggleGravityFrame}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold border whitespace-nowrap transition-colors ${
                    activeViewFrame?.id === 'gravity_frame_preset'
                      ? 'bg-violet-600 border-violet-400 text-white'
                      : 'bg-[#060b16] border-violet-500/30 text-violet-300 hover:bg-violet-500/20'
                  }`}
                  title="Toggle an upward-accelerating reference frame (ay = +9.81 m/s²)"
                >
                  g Frame
                </button>
                <button
                  type="button"
                  onClick={() => selectSection('frames')}
                  className="px-2 py-0.5 rounded text-[10px] font-semibold border bg-[#060b16] border-sky-500/30 text-sky-300 hover:bg-sky-500/20 flex items-center gap-1 whitespace-nowrap transition-colors"
                  title="Open Reference Frames section"
                >
                  <Compass className="w-3 h-3" />
                  Define Frame
                </button>
              </div>

              <div className="flex items-center gap-1 p-0.5 rounded-md bg-[#060b16] border border-sky-500/20 shrink-0">
                {(
                  [
                    { id: 'cartesian', label: 'Cartesian' },
                    { id: 'vector', label: 'Vector îĵk̂' },
                    { id: 'polar', label: 'Polar' },
                    { id: 'slice_uv', label: 'Slice UV' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setCoordMode(m.id)}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                      coordMode === m.id
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono-tabular">
              <div className="px-3 py-1.5 rounded-lg bg-[#060c18] border border-sky-500/25 flex items-center justify-between gap-2">
                <span className="text-sky-400 truncate">
                  {activeViewFrame ? `In ${activeViewFrame.name}` : 'World'} · {activeCoords.label}
                </span>
                <span className="text-slate-100 whitespace-nowrap">
                  {coordMode === 'cartesian' ? (
                    <>
                      <span className="text-rose-300">x:</span> {activeCoords.pos[0].toFixed(2)} ·{' '}
                      <span className="text-emerald-300">y:</span> {activeCoords.pos[1].toFixed(2)} ·{' '}
                      <span className="text-sky-300">z:</span> {activeCoords.pos[2].toFixed(2)}
                    </>
                  ) : coordMode === 'vector' ? (
                    <>
                      r⃗ = {activeCoords.pos[0].toFixed(2)} <span className="text-rose-300">î</span>{' '}
                      {activeCoords.pos[1] >= 0 ? '+' : '-'}{' '}
                      {Math.abs(activeCoords.pos[1]).toFixed(2)}{' '}
                      <span className="text-emerald-300">ĵ</span>{' '}
                      {activeCoords.pos[2] >= 0 ? '+' : '-'}{' '}
                      {Math.abs(activeCoords.pos[2]).toFixed(2)}{' '}
                      <span className="text-sky-300">k̂</span>
                    </>
                  ) : coordMode === 'polar' ? (
                    <>
                      <span className="text-amber-300">r:</span> {activeCoords.r.toFixed(2)} ·{' '}
                      <span className="text-sky-300">θ:</span> {activeCoords.theta.toFixed(1)}° ·{' '}
                      <span className="text-emerald-300">φ:</span> {activeCoords.phi.toFixed(1)}°
                    </>
                  ) : (
                    <>
                      u: {activeCoords.uv.u.toFixed(2)} · v: {activeCoords.uv.v.toFixed(2)} · d:{' '}
                      {activeCoords.uv.dist.toFixed(2)}
                    </>
                  )}
                </span>
              </div>

              <div className="px-3 py-1.5 rounded-lg bg-[#060c18] border border-amber-500/25 flex items-center justify-between gap-2 min-w-0">
                {selectedEquationSummary ? (
                  <>
                    <span className="text-amber-300 flex items-center gap-1 shrink-0">
                      <Sigma className="w-3 h-3" />
                      Eq
                    </span>
                    <span
                      className="text-sky-200 truncate"
                      title={selectedEquationSummary.equations.join(' | ')}
                    >
                      {selectedEquationSummary.equations[0]}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-amber-300 truncate">Rotation State</span>
                    <span className="text-slate-100 whitespace-nowrap">
                      rx: {(((activeCoords.rot[0] % 360) + 540) % 360 - 180).toFixed(1)}° · ry:{' '}
                      {(((activeCoords.rot[1] % 360) + 540) % 360 - 180).toFixed(1)}° · rz:{' '}
                      {(((activeCoords.rot[2] % 360) + 540) % 360 - 180).toFixed(1)}°
                    </span>
                  </>
                )}
              </div>
            </div>

            {selectedEvaluated && (() => {
              const scoped = liveCompiledVars.objectVariables?.[selectedEvaluated.id] || {};
              const mergedVars: Record<string, number> = {
                t: Number(displayTime.toFixed(2)),
                x: Number(activeCoords.pos[0].toFixed(2)),
                y: Number(activeCoords.pos[1].toFixed(2)),
                z: Number(activeCoords.pos[2].toFixed(2)),
                ...scoped,
              };
              const extraGlobal = Object.entries(liveCompiledVars.variables).filter(
                ([k]) => !(k in mergedVars) && k !== 'time'
              );
              const entries = [...Object.entries(mergedVars), ...extraGlobal];
              return (
                <div className="px-3 py-1 rounded-lg bg-[#060c18] border border-fuchsia-500/25 flex items-center gap-2 overflow-x-auto studio-scroll-x text-[10px] font-mono-tabular">
                  <span className="text-fuchsia-300 font-semibold shrink-0">
                    {selectedEvaluated.spec.name} Vars:
                  </span>
                  <div className="flex items-center gap-1.5">
                    {entries.map(([k, v]) => (
                      <span
                        key={k}
                        className="px-1.5 py-0.5 rounded bg-fuchsia-950/45 border border-fuchsia-400/25 text-fuchsia-100 whitespace-nowrap"
                      >
                        {k}: {Number.isFinite(v) ? Number(v.toFixed(2)) : String(v)}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* INDIVIDUAL WORKSPACE SECTIONS (slice2d, plane, blocks, nodes, graph, objects, frames) */}
      {(activeSection === 'slice2d' ||
        activeSection === 'plane' ||
        activeSection === 'blocks' ||
        activeSection === 'nodes' ||
        activeSection === 'graph' ||
        activeSection === 'objects' ||
        activeSection === 'frames') && (
        <div className="w-full h-auto lg:h-[calc(100dvh-13rem)] lg:min-h-[600px] rounded-2xl border border-slate-200 dark:border-sky-400/25 bg-[#0a1222] text-slate-100 flex flex-col overflow-hidden">
          <div className="px-4 py-2.5 bg-[#070d1a] border-b border-sky-500/20 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                {STUDIO_SECTIONS.find((s) => s.id === activeSection)?.label}
              </span>
              <span className="text-xs text-slate-400 truncate">· {modelName} · t = {displayTime.toFixed(2)}s</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="px-2.5 py-1 rounded-lg bg-[#0d1930] hover:bg-sky-900/50 border border-sky-500/30 text-[11px] font-semibold text-sky-200 flex items-center gap-1"
              >
                {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {isPlaying ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                onClick={() => selectSection('view3d')}
                className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold flex items-center gap-1"
              >
                <Box className="w-3.5 h-3.5" />
                Open 3D Viewport
              </button>
            </div>
          </div>

          <div
            className={`flex-1 min-h-0 flex flex-col ${
              activeSection === 'nodes'
                ? 'p-3 overflow-hidden'
                : activeSection === 'blocks' || activeSection === 'objects' || activeSection === 'frames'
                  ? 'p-4 overflow-hidden'
                  : 'p-4 overflow-y-auto studio-scroll'
            }`}
          >
            {activeSection === 'slice2d' && (
              <OrthoSliceCanvas2D
                objects={allObjects}
                overrides={effectiveOverrides}
                slicePlane={slicePlane}
                onUpdateSlicePlane={(patch) =>
                  setSlicePlane((prev) => ({ ...prev, ...patch }))
                }
                selectedId={selectedId}
                onSelectObject={setSelectedId}
                simTime={displayTime}
                onTranslateObjectInPlane={handleTranslateObjectInPlane}
                onRotateObjectAroundNormal={handleRotateObjectAroundNormal}
                onScaleObjectUniform={handleScaleObjectUniform}
                onImprintPathTo3D={handleImprintPathTo3D}
                onUpdateCustomPathPoint={handleUpdateCustomPathPoint}
                editingObjectId={editingObjectId}
                onAddAttachment={handleAddAttachment}
                onExitEditMode={() => handleToggleEditMode(null)}
                showMotionCurves={showMotionCurves}
              />
            )}

            {activeSection === 'plane' && (
              <SliceControlsPanel
                slicePlane={slicePlane}
                onChangeSlicePlane={setSlicePlane}
                selectedObjectPos={selectedEvaluated ? selectedEvaluated.position : null}
                onAlignCameraToSlice={() => {
                  triggerCamera('slice');
                  selectSection('view3d');
                }}
              />
            )}

            {activeSection === 'blocks' && (
              <BlockWorkspace
                blocks={blocks}
                onChangeBlocks={setBlocks}
                activePresetId={activePresetId}
                onLoadPreset={handleLoadPreset}
                generatedCount={blockObjects.length}
                compiledVars={liveCompiledVars.variables}
                compiledArrays={liveCompiledVars.arrays}
                executionLog={liveCompiledVars.executionLog}
                availableObjectNames={availableObjectNames}
                availableFrameNames={availableFrameNames}
                sceneObjects={allObjects}
                selectedObjectId={selectedId}
                onSelectObjectId={setSelectedId}
              />
            )}

            {activeSection === 'nodes' && (
              <NodeGraphWorkspace
                nodes={flowNodes}
                edges={flowEdges}
                onChangeGraph={(n, e) => {
                  setFlowNodes(n);
                  setFlowEdges(e);
                }}
                generatedCount={nodeObjects.length}
              />
            )}

            {activeSection === 'graph' && (
              <KinematicsGraphPanel
                objects={allObjects}
                overrides={effectiveOverrides}
                blockFrames={compiledBlocks.referenceFrames}
                customFrames={customFrames}
                onChangeCustomFrames={setCustomFrames}
                simTime={displayTime}
                selectedFrameId={
                  selectedViewFrameId === 'auto'
                    ? compiledBlocks.defaultViewFrameId || 'world'
                    : selectedViewFrameId
                }
                onSelectFrameId={(fid) => setSelectedViewFrameId(fid)}
                onSyncSliceToFrame={syncSliceToFrame}
              />
            )}

            {activeSection === 'objects' && (
              <ObjectSelectionPanel
                objects={allObjects}
                overrides={effectiveOverrides}
                selectedId={selectedId}
                onSelectObject={setSelectedId}
                onUpdateOverride={handleUpdateOverride}
                onCreateManualObject={handleCreateManualObject}
                onDeleteObject={handleDeleteObject}
                deletedCount={deletedIds.length}
                onRestoreDeleted={handleRestoreDeleted}
                editingObjectId={editingObjectId}
                onToggleEditMode={handleToggleEditMode}
                onDeleteAttachment={handleDeleteAttachment}
                onClearAttachments={handleClearAttachments}
                onFocusSelected={() => {
                  triggerCamera('focus');
                  selectSection('view3d');
                }}
                onSnapSliceToObject={(pos) =>
                  setSlicePlane((prev) => ({
                    ...prev,
                    position: [
                      Number(pos[0].toFixed(3)),
                      Number(pos[1].toFixed(3)),
                      Number(pos[2].toFixed(3)),
                    ],
                    lineBasePosition: [
                      Number(pos[0].toFixed(3)),
                      Number(pos[1].toFixed(3)),
                      Number(pos[2].toFixed(3)),
                    ],
                    lineAngle: 0,
                    visible: true,
                  }))
                }
                showMotionCurves={showMotionCurves}
                simTime={displayTime}
                compiledVars={liveCompiledVars.variables}
                compiledArrays={liveCompiledVars.arrays}
                objectVariables={liveCompiledVars.objectVariables}
                coordMode={coordMode}
                onChangeCoordMode={setCoordMode}
                activeViewFrameName={activeViewFrame?.name || 'World'}
              />
            )}

            {activeSection === 'frames' && (
              <FrameDefinitionPanel
                blockFrames={compiledBlocks.referenceFrames}
                customFrames={customFrames}
                observerFrames={QUICK_OBSERVER_FRAMES}
                onChangeCustomFrames={setCustomFrames}
                selectedFrameId={selectedViewFrameId}
                activeFrame={activeViewFrame}
                onSelectFrameId={(fid) => setSelectedViewFrameId(fid)}
                cameraLockToFrame={cameraLockToFrame}
                onSetCameraLock={setCameraLockToFrame}
                onSyncSliceToFrame={syncSliceToFrame}
                simTime={displayTime}
                showReferenceFrames={showReferenceFrames}
                onToggleShowReferenceFrames={() => setShowReferenceFrames((v) => !v)}
                hiddenFrameIds={hiddenFrameIds}
                onToggleFrameVisibility={handleToggleFrameVisibility}
              />
            )}
          </div>
        </div>
      )}

      {/* SECTION: IN-APP DOCUMENTATION */}
      {activeSection === 'docs' && (
        <InlineAppDocsPanel
          appId="motion-3d"
          onBackToHome={() => selectSection('home')}
          onOpenEditor={() => selectSection('view3d')}
          editorButtonLabel="Open 3D Viewport"
        />
      )}

      {/* Saved Models Library & Create New Model Modal */}
      {modelsModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-bold">Saved 3D Models &amp; Templates</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Save your active scene as XML, load past models, or start blank / from an existing template.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModelsModalOpen(false)}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Close
              </button>
            </div>

            <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto studio-scroll">
              {/* Save Current / Create New */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Save Current or Create New Model
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={newModelNameInput}
                    onChange={(e) => setNewModelNameInput(e.target.value)}
                    placeholder="Enter model name (e.g. Harmonic Pendulum Rig)"
                    className="flex-1 min-w-[190px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleSaveCurrentToModels}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save Current
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                  <select
                    value={newModelTemplateId}
                    onChange={(e) => setNewModelTemplateId(e.target.value)}
                    className="flex-1 min-w-[190px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                  >
                    <option value="blank">Start Blank (Empty Scene)</option>
                    {STUDIO_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        Template: {p.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleCreateNewModel}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Create New Model
                  </button>
                </div>
              </div>

              {/* Saved Models List */}
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Your Saved Models ({savedModels.length})
                </div>
                {savedModels.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">
                    No saved models yet. Click &quot;Save Current&quot; above to store your work here.
                  </div>
                ) : (
                  savedModels.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{m.name}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {m.objectCount} objects · Saved {m.updatedAt}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleLoadSavedModel(m)}
                          className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            persistSavedModelsList(savedModels.filter((item) => item.id !== m.id))
                          }
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          title="Delete saved model"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
