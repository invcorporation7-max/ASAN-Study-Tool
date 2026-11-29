import React, { useCallback, useMemo, useRef, useState } from 'react';
import type { Edge } from '@xyflow/react';
import {
  Activity,
  Blocks,
  Box,
  Check,
  Compass,
  Download,
  Eraser,
  Layers,
  Network,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Scissors,
  Sigma,
  Sliders,
  SquareDashedBottomCode,
  Upload,
  ZoomIn,
} from 'lucide-react';
import { BlockWorkspace } from './components/BlockWorkspace';
import { NodeGraphWorkspace } from './components/NodeGraphWorkspace';
import { ObjectSelectionPanel } from './components/ObjectSelectionPanel';
import { OrthoSliceCanvas2D } from './components/OrthoSliceCanvas2D';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SliceControlsPanel } from './components/SliceControlsPanel';
import { Viewport3D } from './components/Viewport3D';
import { compileBlocksToObjects, evaluateObjectAtTime } from './engine/blockInterpreter';
import { STUDIO_PRESETS } from './engine/blockPresets';
import {
  compileNodeGraphToObjects,
  INITIAL_FLOW_EDGES,
  INITIAL_FLOW_NODES,
  StudioFlowNode,
} from './engine/nodeGraphEngine';
import { getDynamicShapeEquations } from './engine/shapeEquations';
import {
  createInitialSlicePlane,
  getPlaneBasis,
  quatTupleToEulerDeg,
  worldToPlaneUV,
} from './engine/sliceMath';
import { downloadStudioXML, parseStudioFromXML } from './engine/xmlSerializer';
import {
  BlockNode,
  CameraPreset,
  CoordDisplayMode,
  createMaterialParams,
  GeneratorSource,
  ObjectEditAttachment,
  ObjectOverride,
  RightTab,
  SceneObjectSpec,
  SlicePlaneState,
  Vec2Tuple,
  Vec3Tuple,
} from './types/studio';

const SPEED_PRESETS = [0.1, 0.5, 1, 2, 5];

export default function App() {
  // Active procedural generation state
  const [activePresetId, setActivePresetId] = useState<string>(STUDIO_PRESETS[0].id);
  const [blocks, setBlocks] = useState<BlockNode[]>(STUDIO_PRESETS[0].blocks);
  const [flowNodes, setFlowNodes] = useState<StudioFlowNode[]>(INITIAL_FLOW_NODES);
  const [flowEdges, setFlowEdges] = useState<Edge[]>(INITIAL_FLOW_EDGES);
  const [generatorSource, setGeneratorSource] = useState<GeneratorSource>('blocks');

  // Objects created directly via 2D Slice View or via Objects List Creator
  const [sliceObjects, setSliceObjects] = useState<SceneObjectSpec[]>([]);
  const [manualObjects, setManualObjects] = useState<SceneObjectSpec[]>([]);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [objectAttachments, setObjectAttachments] = useState<Record<string, ObjectEditAttachment[]>>({});
  const [editingObjectId, setEditingObjectId] = useState<string | null>(null);

  // Per-object manual overrides (2D Slice edits + Object Inspector edits)
  const [overrides, setOverrides] = useState<Record<string, ObjectOverride>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Translucent 3D Slice Plane state
  const [slicePlane, setSlicePlane] = useState<SlicePlaneState>(() => createInitialSlicePlane());

  // Simulation time & playback controls
  const [isPlaying, setIsPlaying] = useState(true);
  const [timeSpeed, setTimeSpeed] = useState(1.0);
  const [displayTime, setDisplayTime] = useState(0);
  const simTimeRef = useRef(0);

  // Viewport & UI layout state
  const [rightPaneOpen, setRightPaneOpen] = useState(true);
  const [rightTab, setRightTab] = useState<RightTab>('slice2d');
  const [cameraCommand, setCameraCommand] = useState<{ preset: CameraPreset; nonce: number } | null>(
    null
  );
  const [zoomScale, setZoomScale] = useState(1.0);
  const [coordMode, setCoordMode] = useState<CoordDisplayMode>('cartesian');
  const [showMotionCurves, setShowMotionCurves] = useState(true);
  const xmlInputRef = useRef<HTMLInputElement | null>(null);

  // Compile active procedural structures in real time
  const blockObjects = useMemo(() => compileBlocksToObjects(blocks), [blocks]);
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

  // Trigger damped 3D camera transition
  const triggerCamera = useCallback((preset: CameraPreset) => {
    setCameraCommand((prev) => ({ preset, nonce: (prev?.nonce || 0) + 1 }));
  }, []);

  // Load a Scratch-like block preset
  const handleLoadPreset = useCallback((presetId: string) => {
    const preset = STUDIO_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setBlocks(preset.blocks);
    setOverrides({});
    setDeletedIds([]);
    setEditingObjectId(null);
    setSelectedId(null);
    if (generatorSource === 'nodes') {
      setGeneratorSource('blocks');
    }
  }, [generatorSource]);

  // Handle switching right pane tabs (syncs generator source seamlessly when editing Blocks or Nodes)
  const handleSelectRightTab = (tab: RightTab) => {
    setRightTab(tab);
    setRightPaneOpen(true);
    if (tab === 'blocks' && generatorSource === 'nodes') {
      setGeneratorSource('blocks');
    } else if (tab === 'nodes' && generatorSource === 'blocks') {
      setGeneratorSource('nodes');
    }
  };

  // Update per-object manual override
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

  // 2D Slice View -> 3D Scene: Translate object along slice plane (U, V)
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

  // 2D Slice View -> 3D Scene: Rotate object around slice plane normal axis N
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

  // 2D Slice View -> 3D Scene: Scale object uniformly from 2D handle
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

  // 2D Slice View -> 3D Scene: Imprint/Extrude a 2D path or shape directly onto the 3D slice plane!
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

  // 2D Slice View -> 3D Scene: Dragging an individual vertex of an extruded 2D path reshapes 3D mesh live!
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

  const handleDeleteObject = useCallback((id: string) => {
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
  }, [sliceObjects, manualObjects]);

  const handleRestoreDeleted = useCallback(() => {
    setDeletedIds([]);
  }, []);

  const handleToggleEditMode = useCallback(
    (id: string | null) => {
      setEditingObjectId(id);
      if (id) {
        setSelectedId(id);
        setRightPaneOpen(true);
        setRightTab('slice2d');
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
    [allObjects, overrides, triggerCamera]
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
    setEditingObjectId(null);
    setSelectedId(null);
    simTimeRef.current = 0;
    setDisplayTime(0);
  }, []);

  const handleDownloadXML = useCallback(() => {
    downloadStudioXML({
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
      allObjects,
    });
  }, [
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
    allObjects,
  ]);

  const handleImportXMLFile = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseStudioFromXML(text);
      if (!parsed) return;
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
      if (typeof parsed.simTime === 'number') {
        simTimeRef.current = parsed.simTime;
        setDisplayTime(parsed.simTime);
      }
      if (typeof parsed.timeSpeed === 'number') setTimeSpeed(parsed.timeSpeed);
      if (typeof parsed.isPlaying === 'boolean') setIsPlaying(parsed.isPlaying);
      if (typeof parsed.zoomScale === 'number') setZoomScale(parsed.zoomScale);
      if (typeof parsed.showMotionCurves === 'boolean') setShowMotionCurves(parsed.showMotionCurves);
      setEditingObjectId(null);
      setSelectedId(null);
    };
    reader.readAsText(file);
    e.target.value = '';
  }, []);

  const handleResetAll = () => {
    simTimeRef.current = 0;
    setDisplayTime(0);
    setTimeSpeed(1.0);
    setZoomScale(1.0);
    const defaultPreset = STUDIO_PRESETS.find((p) => p.id === activePresetId) || STUDIO_PRESETS[0];
    setBlocks(defaultPreset.blocks);
    setFlowNodes(INITIAL_FLOW_NODES);
    setFlowEdges(INITIAL_FLOW_EDGES);
    setOverrides({});
    setSliceObjects([]);
    setManualObjects([]);
    setDeletedIds([]);
    setObjectAttachments({});
    setEditingObjectId(null);
    setSelectedId(null);
    setSlicePlane(createInitialSlicePlane());
    triggerCamera('iso');
  };

  // Compute live kinematics & dynamic equation readout for the bottom telemetry bar
  const selectedEvaluated = useMemo(() => {
    const targetId = editingObjectId || selectedId;
    const spec = allObjects.find((o) => o.id === targetId);
    if (!spec) return null;
    return evaluateObjectAtTime(spec, overrides[spec.id], displayTime);
  }, [allObjects, selectedId, editingObjectId, overrides, displayTime]);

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
    const pos: Vec3Tuple = selectedEvaluated ? selectedEvaluated.position : slicePlane.position;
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
  }, [selectedEvaluated, slicePlane]);

  // Quick bake default circular lamina directly from 3D Viewport toolbar
  const handleQuickBakeFrom3D = () => {
    const pts: Vec2Tuple[] = Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      return [Number((Math.cos(a) * 1.45).toFixed(3)), Number((Math.sin(a) * 1.45).toFixed(3))];
    });
    handleImprintPathTo3D('Transverse Slice Layer', pts, 0.36, '#38bdf8');
  };

  return (
    <div className="w-screen h-screen bg-[#060a14] text-slate-100 flex flex-col overflow-hidden p-2.5 gap-2.5">
      {/* Top Studio Header Bar (3-zone contract, crisp midnight-navy + cyan border matching reference) */}
      <header className="flex items-center justify-between gap-6 px-4 py-2.5 rounded-xl bg-[#0a1222] border border-sky-400/25 shrink-0">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <div className="w-7 h-7 rounded-lg bg-sky-500/15 border border-sky-400/40 flex items-center justify-center">
            <Box className="w-4 h-4 text-sky-400" />
          </div>
          <span className="text-base font-bold tracking-tight text-white">FormaBlock</span>
        </div>

        {/* Zone 2: Generator Engine Switch */}
        <div className="hidden md:flex items-center gap-1 p-1 rounded-lg bg-[#060b16] border border-sky-500/20">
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
                if (mode.id === 'blocks') setRightTab('blocks');
                if (mode.id === 'nodes') setRightTab('nodes');
              }}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                generatorSource === mode.id
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        {/* Zone 3: Zoom, XML Export/Import, Clear Screen, Reset, PWA Install, Right Pane Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden xl:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#060b16] border border-sky-500/20">
            <ZoomIn className="w-3.5 h-3.5 text-sky-400" />
            <input
              type="range"
              min={0.6}
              max={2.0}
              step={0.05}
              value={zoomScale}
              onChange={(e) => setZoomScale(parseFloat(e.target.value))}
              className="cad-slider w-16"
              title="3D Camera Optical Zoom"
            />
            <span className="text-[11px] font-mono-tabular text-sky-300 w-8 text-right">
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
            className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-xs font-semibold text-amber-200 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            title="Download full studio scene, blocks, nodes, equations, and motion curves as XML"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">XML</span>
          </button>

          <button
            type="button"
            onClick={() => xmlInputRef.current?.click()}
            className="p-1.5 rounded-lg bg-[#0f192d] hover:bg-[#172542] border border-sky-500/25 text-slate-300 hover:text-white transition-colors shrink-0"
            title="Import previously exported FormaBlock XML project"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleClearScreen}
            className="px-2.5 py-1.5 rounded-lg bg-rose-500/12 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-medium text-rose-200 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            title="Clear all objects, blocks, and paths from the 3D canvas"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Clear</span>
          </button>

          <button
            type="button"
            onClick={handleResetAll}
            className="px-2.5 py-1.5 rounded-lg bg-[#0f192d] hover:bg-[#172542] border border-sky-500/25 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            title="Restore default scene preset, camera, time, and slice plane"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Reset</span>
          </button>

          <PWAInstallButton />

          <button
            type="button"
            onClick={() => setRightPaneOpen((v) => !v)}
            className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            title={rightPaneOpen ? 'Collapse right studio pane' : 'Expand right studio pane'}
          >
            {rightPaneOpen ? (
              <>
                <PanelRightClose className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Hide Pane</span>
              </>
            ) : (
              <>
                <PanelRightOpen className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Studio Pane</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Two-Column Synchronized Dual-View Workspace */}
      <div className="flex-1 flex gap-2.5 min-h-0 overflow-hidden">
        {/* Left / Primary Column: 3D Scene Viewport + Time & Kinematics Deck */}
        <div className="flex-1 flex flex-col gap-2.5 min-w-0 min-h-0">
          {/* 3D WebGL Viewport Card */}
          <div className="relative flex-1 min-h-[260px] rounded-xl border border-sky-400/25 bg-[#060a14] overflow-hidden">
            <Viewport3D
              objects={allObjects}
              overrides={overrides}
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
            />

            {/* Isolated 3D Edit Mode Banner (solid dark rgba, zero backdrop-filter over WebGL) */}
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
                  title="Toggle live 3D cross-section clipping cut"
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

            {/* Top-Left Minimal Spatial Overlay (solid dark rgba, zero backdrop-filter over WebGL) */}
            <div className="absolute top-3 left-3 z-10 px-3 py-2 rounded-lg bg-[#070d1a]/92 border border-sky-500/25 pointer-events-none max-w-[260px]">
              <div className="text-xs font-semibold text-sky-300 font-mono-tabular">
                {editingObjectId ? 'Isolated 3D Object View' : 'Origin (0, 0, 0) · Studio Frame'}
              </div>
              <div className="mt-1 space-y-0.5 text-[11px] font-mono-tabular text-slate-300">
                <div>
                  Objects: <span className="text-white">{editingObjectId ? 1 : allObjects.length}</span> · Imprints:{' '}
                  <span className="text-amber-300">{sliceObjects.length}</span>
                </div>
                <div>
                  Plane: ({slicePlane.position.map((v) => v.toFixed(1)).join(', ')}) ·{' '}
                  {slicePlane.clipEnabled ? 'Clip On' : 'Translucent'}
                </div>
              </div>
            </div>

            {/* Top-Right Compact Camera Preset Strip */}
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
            </div>

            {/* Bottom Action Dock inside 3D Viewport (matches reference screenshot!) */}
            <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
              <div className="flex items-center gap-2 pointer-events-auto">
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
                  onClick={handleQuickBakeFrom3D}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 shadow-lg transition-colors whitespace-nowrap"
                  title="Imprint a 3D cross-section layer directly on the active slice plane"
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
                  title="Toggle separate dotted motion curves for each animated object"
                >
                  <Activity className="w-3.5 h-3.5" />
                  Motion Curves
                </button>
              </div>

              {/* Time Speed Segmented Selector */}
              <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#070d1a]/92 border border-sky-500/25 pointer-events-auto">
                <span className="text-[11px] text-slate-400 mr-1 whitespace-nowrap">Speed:</span>
                {SPEED_PRESETS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setTimeSpeed(spd)}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono-tabular transition-colors whitespace-nowrap ${
                      Math.abs(timeSpeed - spd) < 0.01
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
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-1 min-w-0">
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

              {/* Coordinate Format Toggle */}
              <div className="flex items-center gap-1 p-0.5 rounded-md bg-[#060b16] border border-sky-500/20 shrink-0">
                {(
                  [
                    { id: 'cartesian', label: 'Cartesian' },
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

            {/* Dual Coordinate Cards (World Origin vs Slice Plane Reference) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono-tabular">
              <div className="px-3 py-1.5 rounded-lg bg-[#060c18] border border-sky-500/25 flex items-center justify-between gap-2">
                <span className="text-sky-400 truncate">World · {activeCoords.label}</span>
                <span className="text-slate-100 whitespace-nowrap">
                  {coordMode === 'cartesian'
                    ? `x: ${activeCoords.pos[0].toFixed(2)} · y: ${activeCoords.pos[1].toFixed(2)} · z: ${activeCoords.pos[2].toFixed(2)}`
                    : coordMode === 'polar'
                      ? `r: ${activeCoords.r.toFixed(2)} · θ: ${activeCoords.theta.toFixed(1)}° · φ: ${activeCoords.phi.toFixed(1)}°`
                      : `u: ${activeCoords.uv.u.toFixed(2)} · v: ${activeCoords.uv.v.toFixed(2)} · d: ${activeCoords.uv.dist.toFixed(2)}`}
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
                    <span className="text-amber-300 truncate">Rotation &amp; Axis State</span>
                    <span className="text-slate-100 whitespace-nowrap">
                      rx: {(((activeCoords.rot[0] % 360) + 540) % 360 - 180).toFixed(1)}° · ry:{' '}
                      {(((activeCoords.rot[1] % 360) + 540) % 360 - 180).toFixed(1)}° · rz:{' '}
                      {(((activeCoords.rot[2] % 360) + 540) % 360 - 180).toFixed(1)}°
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Collapsible Right Studio Side Pane (2D Slice View, Slice Plane Controls, Scratch Code Blocks, React Flow Node Graph, Objects Inspector) */}
        {rightPaneOpen && (
          <aside className="w-[410px] xl:w-[465px] shrink-0 flex flex-col rounded-xl border border-sky-400/25 bg-[#0a1222] overflow-hidden min-h-0">
            {/* 5-Tab Studio Switcher */}
            <div className="flex items-center gap-1 p-1.5 bg-[#070d1a] border-b border-sky-500/20 overflow-x-auto shrink-0">
              {(
                [
                  { id: 'slice2d', label: '2D Slice', icon: SquareDashedBottomCode },
                  { id: 'plane', label: 'Plane', icon: Compass },
                  { id: 'blocks', label: 'Blocks', icon: Blocks },
                  { id: 'nodes', label: 'Nodes', icon: Network },
                  { id: 'objects', label: `Objects (${allObjects.length})`, icon: Sliders },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = rightTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSelectRightTab(tab.id)}
                    className={`flex-1 min-w-fit px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Active Right Pane Body */}
            <div className="flex-1 p-3 overflow-y-auto min-h-0 flex flex-col">
              {rightTab === 'slice2d' && (
                <OrthoSliceCanvas2D
                  objects={allObjects}
                  overrides={overrides}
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

              {rightTab === 'plane' && (
                <SliceControlsPanel
                  slicePlane={slicePlane}
                  onChangeSlicePlane={setSlicePlane}
                  selectedObjectPos={selectedEvaluated ? selectedEvaluated.position : null}
                  onAlignCameraToSlice={() => triggerCamera('slice')}
                />
              )}

              {rightTab === 'blocks' && (
                <BlockWorkspace
                  blocks={blocks}
                  onChangeBlocks={setBlocks}
                  activePresetId={activePresetId}
                  onLoadPreset={handleLoadPreset}
                  generatedCount={blockObjects.length}
                />
              )}

              {rightTab === 'nodes' && (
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

              {rightTab === 'objects' && (
                <ObjectSelectionPanel
                  objects={allObjects}
                  overrides={overrides}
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
                  onFocusSelected={() => triggerCamera('focus')}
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
                />
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
