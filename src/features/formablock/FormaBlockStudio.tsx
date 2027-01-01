import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Edge, OnEdgesChange, OnNodesChange } from '@xyflow/react';
const applyNodeChanges = (changes: any, nodes: any[]) => nodes;
const applyEdgeChanges = (changes: any, edges: any[]) => edges;
import { FolderOpen, Play, RotateCcw, Trash2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import {
  BlockNode,
  BoundaryHitInfo,
  CameraPreset,
  CameraProjection,
  CoordDisplayMode,
  CustomReferenceFrame,
  FixedCameraGazeState,
  ObjectOverride,
  ProjectedScenePayload,
  ReferenceFrameState,
  RightTab,
  SavedFormaModel,
  SceneObjectSpec,
  ShapeKind,
  SlicePlaneState,
  Vec2Tuple,
  Vec3Tuple,
} from './types/studio';
import { compileBlocksToObjects, evaluateObjectAtTime } from './engine/blockInterpreter';
import { STUDIO_PRESETS } from './engine/blockPresets';
import { ManualBroadcastRecord, mergeEventResolutionIntoOverrides, resolveObjectEventNetwork } from './engine/eventEngine';
import {
  compileNodeGraphToObjects,
  INITIAL_FLOW_EDGES,
  INITIAL_FLOW_NODES,
  StudioFlowNode,
} from './engine/nodeGraphEngine';
import { createInitialReferenceFrames } from './engine/referenceFrameEngine';
import { getDefaultShapeParams } from './engine/shapeEquations';
import { createInitialSlicePlane, eulerDegToQuatTuple, parse3DLineEquation, planeUVToWorld, getPlaneBasis } from './engine/sliceMath';
import { downloadStudioXML, parseStudioFromXML, serializeStudioToXML, StudioSnapshot } from './engine/xmlSerializer';
import { BlockWorkspace } from './components/BlockWorkspace';
import { ContextInterpreterPanel } from './components/ContextInterpreterPanel';
import { EasyMotionPanel } from './components/EasyMotionPanel';
import { FeatureThumbnailRail } from './components/FeatureThumbnailRail';
import { NodeGraphWorkspace } from './components/NodeGraphWorkspace';
import { ObjectSelectionPanel } from './components/ObjectSelectionPanel';
import { OrthoSliceCanvas2D } from './components/OrthoSliceCanvas2D';
import { PlotStudioPanel } from './components/PlotStudioPanel';
import { PresetThumbnailCard } from './components/PresetThumbnailCard';
import { ProjectionModal } from './components/ProjectionModal';
import { ProjectorReceiverView } from './components/ProjectorReceiverView';
import { ReferenceFramesPanel } from './components/ReferenceFramesPanel';
import { SliceControlsPanel } from './components/SliceControlsPanel';
import { StudioRibbon } from './components/StudioRibbon';
import { CameraCommand, CameraViewBasis, Viewport3D } from './components/Viewport3D';

export interface FormaBlockStudioProps {
  externalSubView?: string;
  onSubViewChange?: (sv: string) => void;
  savedModels?: SavedFormaModel[];
  onSaveModelToCloud?: (model: SavedFormaModel) => void;
  onDeleteSavedModel?: (id: string) => void;
  autosaveXml?: string | null;
  onAutosaveXml?: (xml: string) => void;
  docsContent?: React.ReactNode;
}

function mapSubViewToTab(sv?: string): RightTab {
  switch (sv) {
    case 'plot-studio':
      return 'plot-studio';
    case 'slice2d':
      return 'slice2d';
    case 'plane':
      return 'slice_ctrl';
    case 'blocks':
      return 'blocks';
    case 'nodes':
      return 'nodes';
    case 'objects':
      return 'objects';
    case 'frames':
      return 'frames';
    case 'interpret':
      return 'interpret';
    case 'motion':
      return 'motion';
    case 'home':
      return 'home';
    default:
      return 'frames';
  }
}

export const FormaBlockStudio: React.FC<FormaBlockStudioProps> = ({
  externalSubView,
  onSubViewChange,
  savedModels = [],
  onSaveModelToCloud,
  onDeleteSavedModel,
  autosaveXml,
  onAutosaveXml,
  docsContent,
}) => {
  const initialProjectCode = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('project')?.toUpperCase() || null;
    } catch {
      return null;
    }
  }, []);
  const [projectorRoomCode, setProjectorRoomCode] = useState<string | null>(initialProjectCode);

  const [blocks, setBlocks] = useState<BlockNode[]>(STUDIO_PRESETS[0]?.blocks || []);
  const [objectScripts, setObjectScripts] = useState<Record<string, BlockNode[]>>({});
  const [manualObjects, setManualObjects] = useState<SceneObjectSpec[]>([]);
  const [deletedObjects, setDeletedObjects] = useState<SceneObjectSpec[]>([]);
  const [deletedIds, setDeletedIds] = useState<Set<string>>(new Set());
  const [overrides, setOverrides] = useState<Record<string, ObjectOverride>>({});
  const [flowNodes, setFlowNodes] = useState<StudioFlowNode[]>(INITIAL_FLOW_NODES);
  const [flowEdges, setFlowEdges] = useState<Edge[]>(INITIAL_FLOW_EDGES);

  const [frames, setFrames] = useState<CustomReferenceFrame[]>(() => createInitialReferenceFrames());
  const [activeFrameId, setActiveFrameId] = useState<string>('frame_lab_inertial');
  const [cameraFrameId, setCameraFrameId] = useState<string | null>(null);
  const [fixedCameraGaze, setFixedCameraGaze] = useState<FixedCameraGazeState>({
    enabled: false,
    position: [0, 2.2, 8],
    yawDeg: 0,
    pitchDeg: -8,
  });
  const [boundaryRadius, setBoundaryRadius] = useState(24);
  const [boundaryHit, setBoundaryHit] = useState<BoundaryHitInfo | null>(null);

  const [slicePlane, setSlicePlane] = useState<SlicePlaneState>(() => createInitialSlicePlane());
  const [refFrameState, setRefFrameState] = useState<ReferenceFrameState>({
    id: 'world',
    name: 'World Cartesian',
    origin: [0, 0, 0],
    orientation: 'xz',
    units: 'm',
  });
  const [slabHalfDepth, setSlabHalfDepth] = useState(0.8);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingObjectId, setEditingObjectId] = useState<string | null>(null);
  const [pathEditMode, setPathEditMode] = useState(false);

  const [isPlaying, setIsPlaying] = useState(true);
  const [timeSpeed, setTimeSpeed] = useState(1);
  const [simTime, setSimTime] = useState(0);
  const simTimeRef = useRef(0);
  const [restartNonce, setRestartNonce] = useState(0);

  const [executionStarted, setExecutionStarted] = useState(true);
  const [manualBroadcasts, setManualBroadcasts] = useState<ManualBroadcastRecord[]>([]);

  const [rightTab, setRightTab] = useState<RightTab>(() => mapSubViewToTab(externalSubView));
  const [rightPaneOpen, setRightPaneOpen] = useState(true);
  const [showMotionCurves, setShowMotionCurves] = useState(true);
  const [cameraProjection, setCameraProjection] = useState<CameraProjection>('perspective');
  const [zoomScale, setZoomScale] = useState(1);
  const [coordMode, setCoordMode] = useState<CoordDisplayMode>('cartesian');
  const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);

  const [projectionModalOpen, setProjectionModalOpen] = useState(false);
  const [isHostingProjection, setIsHostingProjection] = useState(false);
  const [hostRoomCode, setHostRoomCode] = useState<string | null>(null);
  const [projectionViewerCount, setProjectionViewerCount] = useState(0);
  const [hostError, setHostError] = useState<string | null>(null);
  const [editorOnlyMode, setEditorOnlyMode] = useState(false);
  const [cloudSaving, setCloudSaving] = useState(false);

  const wsHostRef = useRef<WebSocket | null>(null);
  const xmlInputRef = useRef<HTMLInputElement | null>(null);
  const capturePoseRef = useRef<(() => { position: Vec3Tuple; yawDeg: number; pitchDeg: number } | null) | null>(null);
  const captureViewBasisRef = useRef<(() => CameraViewBasis | null) | null>(null);
  const restoredRef = useRef(false);

  useEffect(() => {
    if (externalSubView && externalSubView !== 'docs' && externalSubView !== 'view3d') {
      setRightTab(mapSubViewToTab(externalSubView));
      setRightPaneOpen(true);
    } else if (externalSubView === 'view3d') {
      setRightPaneOpen(false);
    }
  }, [externalSubView]);

  const handleSelectTab = (tab: RightTab) => {
    setRightTab(tab);
    setRightPaneOpen(true);
    if (onSubViewChange) {
      onSubViewChange(tab === 'slice_ctrl' ? 'plane' : tab);
    }
  };

  // Restore autosaved XML once if provided
  useEffect(() => {
    if (restoredRef.current || !autosaveXml) return;
    restoredRef.current = true;
    const snap = parseStudioFromXML(autosaveXml);
    if (snap && snap.objects && snap.objects.length > 0) {
      setBlocks(snap.blocks || []);
      setManualObjects(snap.objects || []);
      if (snap.overrides) setOverrides(snap.overrides);
      if (snap.slicePlane) setSlicePlane(snap.slicePlane);
      if (snap.frames && snap.frames.length > 0) setFrames(snap.frames);
    }
  }, [autosaveXml]);

  const compiledFromBlocks = useMemo(() => compileBlocksToObjects(blocks), [blocks]);
  const compiledFromNodes = useMemo(() => compileNodeGraphToObjects(flowNodes, flowEdges), [flowNodes, flowEdges]);

  const rawObjects = useMemo(() => {
    const merged = [...manualObjects, ...compiledFromBlocks, ...compiledFromNodes];
    const seen = new Set<string>();
    return merged.filter((o) => {
      if (deletedIds.has(o.id) || seen.has(o.id)) return false;
      seen.add(o.id);
      return true;
    });
  }, [manualObjects, compiledFromBlocks, compiledFromNodes, deletedIds]);

  const eventResolution = useMemo(
    () =>
      resolveObjectEventNetwork(
        rawObjects,
        objectScripts,
        executionStarted,
        manualBroadcasts
      ),
    [rawObjects, objectScripts, executionStarted, manualBroadcasts]
  );

  const effectiveOverrides = useMemo(
    () => mergeEventResolutionIntoOverrides(overrides, eventResolution),
    [overrides, eventResolution]
  );

  const selectedEvaluated = useMemo(() => {
    const target = rawObjects.find((o) => o.id === selectedId) || rawObjects[0];
    return target ? evaluateObjectAtTime(target, effectiveOverrides[target.id], simTime) : null;
  }, [rawObjects, effectiveOverrides, selectedId, simTime]);

  const buildSnapshot = useCallback((): StudioSnapshot => ({
    version: '1.16',
    savedAt: new Date().toISOString(),
    generatorSource: 'both',
    blocks,
    objectScripts,
    nodes: flowNodes,
    edges: flowEdges,
    objects: rawObjects,
    overrides,
    slicePlane,
    referenceFrame: refFrameState,
    frames,
    activeFrameId,
    cameraFrameId,
    fixedCameraGaze,
    boundaryRadius,
  }), [blocks, objectScripts, flowNodes, flowEdges, rawObjects, overrides, slicePlane, refFrameState, frames, activeFrameId, cameraFrameId, fixedCameraGaze, boundaryRadius]);

  // Auto-save XML periodically when callback exists
  useEffect(() => {
    if (!onAutosaveXml) return;
    const t = window.setTimeout(() => {
      onAutosaveXml(serializeStudioToXML(buildSnapshot()));
    }, 1500);
    return () => window.clearTimeout(t);
  }, [buildSnapshot, onAutosaveXml]);

  // Live Projection Host Sender
  useEffect(() => {
    if (!isHostingProjection || !wsHostRef.current || wsHostRef.current.readyState !== WebSocket.OPEN) return;
    const payload: ProjectedScenePayload = {
      objects: rawObjects,
      overrides: effectiveOverrides,
      slicePlane,
      referenceFrame: refFrameState,
      frames,
      activeFrameId,
      cameraFrameId,
      fixedCameraGaze,
      boundaryRadius,
      selectedId,
      selectedIds,
      editingObjectId,
      isPlaying,
      timeSpeed,
      simTime: simTimeRef.current,
      showMotionCurves,
      zoomScale,
      cameraProjection,
      sentAt: Date.now(),
    };
    wsHostRef.current.send(JSON.stringify({ type: 'state_update', payload }));
  }, [
    isHostingProjection,
    rawObjects,
    effectiveOverrides,
    slicePlane,
    refFrameState,
    frames,
    activeFrameId,
    cameraFrameId,
    fixedCameraGaze,
    boundaryRadius,
    selectedId,
    selectedIds,
    editingObjectId,
    isPlaying,
    timeSpeed,
    simTime,
    showMotionCurves,
    zoomScale,
    cameraProjection,
  ]);

  const handleStartHosting = async () => {
    setHostError(null);
    try {
      const res = await apiFetch<{ roomCode: string; hostToken: string }>('/api/projection/create', {
        method: 'POST',
      });
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(
        `${proto}//${window.location.host}/ws/project?room=${encodeURIComponent(res.roomCode)}&role=host&token=${encodeURIComponent(res.hostToken)}`
      );
      wsHostRef.current = ws;
      ws.onopen = () => {
        setHostRoomCode(res.roomCode);
        setIsHostingProjection(true);
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as { type?: string; viewerCount?: number };
          if (msg.type === 'room_status' && typeof msg.viewerCount === 'number') {
            setProjectionViewerCount(msg.viewerCount);
          }
        } catch {
          // ignore
        }
      };
      ws.onerror = () => setHostError('Projection WebSocket connection failed.');
      ws.onclose = () => {
        setIsHostingProjection(false);
        wsHostRef.current = null;
      };
    } catch (err) {
      setHostError(err instanceof Error ? err.message : 'Unable to start projection room.');
    }
  };

  const handleStopHosting = () => {
    wsHostRef.current?.close();
    wsHostRef.current = null;
    setIsHostingProjection(false);
    setHostRoomCode(null);
    setProjectionViewerCount(0);
  };

  const handleNodesChange: OnNodesChange<StudioFlowNode> = useCallback(
    (changes) => setFlowNodes((nds) => applyNodeChanges(changes, nds) as StudioFlowNode[]),
    []
  );
  const handleEdgesChange: OnEdgesChange = useCallback(
    (changes) => setFlowEdges((eds) => applyEdgeChanges(changes, eds)),
    []
  );

  const handleQuickAddShape = (kind: ShapeKind) => {
    const id = `manual_${kind}_${Date.now().toString(36)}`;
    const newObj: SceneObjectSpec = {
      id,
      name: `${kind.replace(/_/g, ' ')} #${manualObjects.length + 1}`,
      source: 'manual',
      shapeKind: kind,
      dimensions: [1.4, 1.4, 1.4],
      shapeParams: getDefaultShapeParams(kind),
      basePosition: [0, 1, 0],
      baseRotation: [0, 0, 0],
      baseScale: [1, 1, 1],
      material: {
        color: '#38bdf8',
        finish: 'anodized',
        metalness: 0.65,
        roughness: 0.3,
        clearcoat: 0.3,
        emissive: '#0c4a6e',
        emissiveIntensity: 0.08,
        opacity: 1,
        wireframe: false,
        flatShading: false,
        doubleSided: true,
      },
      motionTracks: [],
      visible: true,
    };
    setManualObjects((prev) => [...prev, newObj]);
    setSelectedId(id);
  };

  const activeViewFrame = useMemo(() => frames.find((f) => f.id === cameraFrameId) || null, [frames, cameraFrameId]);

  const cameraBehaviorMode = fixedCameraGaze.enabled
    ? 'fixed_gaze'
    : activeViewFrame?.cameraMode === 'first_person_gaze'
    ? 'frame_gaze'
    : activeViewFrame
    ? 'frame_orbit'
    : 'orbit';

  const handleSaveCloudModel = async () => {
    if (!onSaveModelToCloud) return;
    setCloudSaving(true);
    try {
      const xml = serializeStudioToXML(buildSnapshot());
      onSaveModelToCloud({
        id: `model_${Date.now().toString(36)}`,
        name: `3D Motion Visualizer Scene (${rawObjects.length} parts)`,
        presetId: 'custom',
        objectCount: rawObjects.length,
        updatedAt: new Date().toLocaleTimeString(),
        xml,
      });
    } finally {
      window.setTimeout(() => setCloudSaving(false), 450);
    }
  };

  if (projectorRoomCode) {
    return (
      <ProjectorReceiverView
        roomCode={projectorRoomCode}
        onExit={() => {
          setProjectorRoomCode(null);
          try {
            const url = new URL(window.location.href);
            url.searchParams.delete('project');
            window.history.replaceState({}, '', url.toString());
          } catch {
            // ignore
          }
        }}
      />
    );
  }

  if (externalSubView === 'docs' && docsContent) {
    return <div className="p-4">{docsContent}</div>;
  }

  return (
    <div className="relative w-full h-[calc(100dvh-11rem)] min-h-[700px] flex flex-col bg-[#060a14] text-slate-100 rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
      <input
        ref={xmlInputRef}
        type="file"
        accept=".xml,text/xml"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = () => {
            const snap = parseStudioFromXML(String(r.result || ''));
            if (snap) {
              setBlocks(snap.blocks || []);
              setManualObjects(snap.objects || []);
              setOverrides(snap.overrides || {});
              if (snap.frames) setFrames(snap.frames);
              if (snap.slicePlane) setSlicePlane(snap.slicePlane);
            }
          };
          r.readAsText(f);
        }}
      />

      {/* Top Ribbon */}
      <StudioRibbon
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        onRestartSim={() => {
          setSimTime(0);
          simTimeRef.current = 0;
          setRestartNonce((n) => n + 1);
          setBoundaryHit(null);
        }}
        timeSpeed={timeSpeed}
        onSetSpeed={setTimeSpeed}
        showMotionCurves={showMotionCurves}
        onToggleCurves={() => setShowMotionCurves((c) => !c)}
        executionStarted={executionStarted}
        onStartExecution={() => setExecutionStarted(true)}
        onQuickAddShape={handleQuickAddShape}
        onQuickApplyMotion={(pid) => {
          const target = selectedId || rawObjects[0]?.id;
          if (!target) return;
          handleSelectTab('motion');
          void pid;
        }}
        onOpenTab={handleSelectTab}
        onCameraPreset={(preset) => setCameraCommand({ preset, nonce: Date.now() })}
        cameraProjection={cameraProjection}
        onToggleProjection={() => setCameraProjection((p) => (p === 'perspective' ? 'orthographic' : 'perspective'))}
        zoomScale={zoomScale}
        onZoomChange={setZoomScale}
        coordMode={coordMode}
        onCoordModeChange={setCoordMode}
        sliceVisible={slicePlane.visible}
        sliceClip={slicePlane.clipEnabled}
        onToggleSliceVisible={() => setSlicePlane((s) => ({ ...s, visible: !s.visible }))}
        onToggleSliceClip={() => setSlicePlane((s) => ({ ...s, clipEnabled: !s.clipEnabled }))}
        onSnapSliceToSelected={() => {
          if (selectedEvaluated) setSlicePlane((s) => ({ ...s, position: [...selectedEvaluated.position], visible: true }));
        }}
        onResetSlicePlane={() => setSlicePlane(createInitialSlicePlane())}
        editingObjectId={editingObjectId}
        onToggleEditObject={() => setEditingObjectId((cur) => (cur ? null : selectedId || rawObjects[0]?.id || null))}
        onImprintDefault={() => handleSelectTab('slice2d')}
        pathEditMode={pathEditMode}
        onTogglePathEdit={() => setPathEditMode((p) => !p)}
        onDownloadXML={() => downloadStudioXML(buildSnapshot())}
        onTriggerImportXML={() => xmlInputRef.current?.click()}
        onSaveToCloud={onSaveModelToCloud ? handleSaveCloudModel : undefined}
        cloudSaving={cloudSaving}
        onClearScreen={() => {
          setBlocks([]);
          setManualObjects([]);
          setDeletedIds(new Set());
        }}
        onResetAll={() => {
          setBlocks(STUDIO_PRESETS[0]?.blocks || []);
          setManualObjects([]);
          setDeletedIds(new Set());
          setOverrides({});
          setFrames(createInitialReferenceFrames());
          setSimTime(0);
          simTimeRef.current = 0;
          setRestartNonce((n) => n + 1);
          setBoundaryHit(null);
        }}
        isHostingProjection={isHostingProjection}
        projectionViewerCount={projectionViewerCount}
        onOpenProjectionModal={() => setProjectionModalOpen(true)}
        rightPaneOpen={rightPaneOpen}
        onToggleRightPane={() => setRightPaneOpen((o) => !o)}
      />

      {/* Main Split Arena */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left: 3D Simulation Viewport OR Plot Studio OR 2D Slice Full Focus */}
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex-1 min-h-0 relative">
            {editorOnlyMode ? (
              <div className="w-full h-full flex flex-col items-center justify-center bg-[#050912] text-slate-400 text-xs p-6 text-center space-y-2">
                <p className="font-semibold text-cyan-300">Editor-Only Mode Active (Projecting to Viewer Device)</p>
                <button
                  type="button"
                  onClick={() => setEditorOnlyMode(false)}
                  className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                >
                  Show Local Preview
                </button>
              </div>
            ) : rightTab === 'plot-studio' ? (
              <PlotStudioPanel />
            ) : (
              <Viewport3D
                objects={rawObjects}
                overrides={effectiveOverrides}
                slicePlane={slicePlane}
                selectedId={selectedId}
                onSelectObject={setSelectedId}
                isPlaying={isPlaying}
                timeSpeed={timeSpeed}
                simTimeRef={simTimeRef}
                onTimeTick={setSimTime}
                cameraCommand={cameraCommand}
                zoomScale={zoomScale}
                editingObjectId={editingObjectId}
                showMotionCurves={showMotionCurves}
                activeViewFrame={activeViewFrame}
                allFrames={frames}
                cameraBehaviorMode={cameraBehaviorMode}
                fixedCameraPose={fixedCameraGaze}
                onAdjustFixedCamera={(patch) => setFixedCameraGaze((f) => ({ ...f, ...patch }))}
                onAdjustFrameGaze={(yaw, pitch) => {
                  if (!activeViewFrame) return;
                  setFrames((prev) =>
                    prev.map((f) => (f.id === activeViewFrame.id ? { ...f, cameraYawDeg: yaw, cameraPitchDeg: pitch } : f))
                  );
                }}
                restartNonce={restartNonce}
                showReferenceFrames={false}
                arenaRadius={boundaryRadius}
                capturePoseRef={capturePoseRef}
                captureViewBasisRef={captureViewBasisRef}
                pathEditMode={pathEditMode}
                onUpdateObjectWaypoints={(objId, wps) => {
                  setOverrides((prev) => ({
                    ...prev,
                    [objId]: {
                      ...(prev[objId] || {}),
                      extraMotionTracks: [
                        {
                          kind: 'waypoint_path',
                          speed: 1,
                          amplitude: 0,
                          frequency: 0,
                          radius: 0,
                          minScale: 1,
                          maxScale: 1,
                          phase: 0,
                          duration: 4,
                          waypoints: wps,
                          pathSmooth: true,
                        },
                      ],
                    },
                  }));
                }}
                onBoundaryAutoPause={(info) => {
                  setIsPlaying(false);
                  setBoundaryHit({
                    time: simTimeRef.current,
                    actorName: info.reason,
                    actorKind: info.actorKind || 'object',
                    distance: info.dist,
                    boundaryRadius: info.limit,
                    position: [0, 0, 0],
                  });
                }}
              />
            )}
          </div>

          {/* Bottom Timeline & Readout Strip */}
          <div className="px-3 py-1.5 border-t border-slate-800 bg-[#050a14] flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  simTimeRef.current = 0;
                  setSimTime(0);
                  setRestartNonce((n) => n + 1);
                  setBoundaryHit(null);
                  setIsPlaying(true);
                }}
                className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 hover:border-cyan-400 flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> t=0
              </button>
              <span className="text-cyan-300">t = {simTime.toFixed(2)}s</span>
              <span className="text-slate-500">|</span>
              <span className="text-slate-300">{rawObjects.length} Objects · {frames.length} Frames</span>
            </div>

            {selectedEvaluated && (
              <div className="text-emerald-300 truncate">
                {selectedEvaluated.spec.name}: [{selectedEvaluated.position.map((v) => v.toFixed(2)).join(', ')}] m
              </div>
            )}
          </div>
        </div>

        {/* Right Interactive Inspector Drawer */}
        {rightPaneOpen && (
          <div className="w-[380px] xl:w-[430px] shrink-0 border-l border-slate-800 bg-[#070c18] overflow-y-auto p-3">
            {rightTab === 'home' && (
              <div className="space-y-3 text-xs">
                <div className="font-bold text-cyan-300 flex items-center gap-1.5">
                  <FolderOpen className="w-4 h-4" />
                  3D Motion Visualizer Extended · Gallery &amp; Saved Scenes
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {STUDIO_PRESETS.slice(0, 6).map((p) => (
                    <PresetThumbnailCard
                      key={p.id}
                      title={p.name}
                      subtitle={p.description}
                      badge={p.badge}
                      kind="scene"
                      accentColor={p.accentColor}
                      onClick={() => {
                        setBlocks(p.blocks);
                        setManualObjects([]);
                        setDeletedIds(new Set());
                        setOverrides({});
                        setIsPlaying(true);
                      }}
                    />
                  ))}
                </div>
                {savedModels.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-slate-800">
                    <div className="font-bold text-[11px] uppercase tracking-wider text-slate-400">
                      Cloud-Saved Scenes ({savedModels.length})
                    </div>
                    {savedModels.map((m) => (
                      <div key={m.id} className="p-2 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{m.name}</div>
                          <div className="text-[10px] text-slate-400">{m.objectCount} parts · {m.updatedAt}</div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const snap = parseStudioFromXML(m.xml);
                              if (snap) {
                                setBlocks(snap.blocks || []);
                                setManualObjects(snap.objects || []);
                                setOverrides(snap.overrides || {});
                                if (snap.frames) setFrames(snap.frames);
                              }
                            }}
                            className="px-2 py-1 rounded bg-cyan-600 text-white text-[10px] font-semibold flex items-center gap-1"
                          >
                            <Play className="w-3 h-3" /> Load
                          </button>
                          {onDeleteSavedModel && (
                            <button
                              type="button"
                              onClick={() => onDeleteSavedModel(m.id)}
                              className="p-1 rounded hover:bg-rose-500/20 text-rose-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {rightTab === 'plot-studio' && (
              <div className="space-y-2 text-xs text-slate-300">
                <div className="font-bold text-cyan-300">Plot Engine Active on Main Stage</div>
                <p className="text-[11px] text-slate-400">
                  Use the main canvas controls to switch thumbnails (3D Wave, Saddle, Trefoil Knot, Vector Field, Cartesian, Polar Rose, Heatmap), drag to orbit, pan XYZ offset, enable X/Y/Z live cross-section slice cuts, or edit formulas live.
                </p>
                <button
                  type="button"
                  onClick={() => handleSelectTab('frames')}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-200 font-semibold"
                >
                  Return to 3D Physics Arena
                </button>
              </div>
            )}

            {rightTab === 'interpret' && (
              <ContextInterpreterPanel
                onCommitArrangement={(bundle) => {
                  setManualObjects(bundle.objects);
                  setBlocks([]);
                  setObjectScripts(bundle.objectScripts);
                  setFrames(bundle.frames);
                  if (bundle.activeFrameId) setActiveFrameId(bundle.activeFrameId);
                  setCameraFrameId(bundle.cameraFrameId);
                  setOverrides({});
                  simTimeRef.current = 0;
                  setSimTime(0);
                  setIsPlaying(true);
                }}
              />
            )}

            {rightTab === 'frames' && (
              <ReferenceFramesPanel
                frames={frames}
                activeFrameId={activeFrameId}
                cameraFrameId={cameraFrameId}
                onChangeFrames={setFrames}
                onSelectActiveFrame={setActiveFrameId}
                onMountCameraFrame={setCameraFrameId}
                onLoadFrameLabPreset={(bundle) => {
                  setManualObjects(bundle.objects);
                  setBlocks([]);
                  setObjectScripts(bundle.objectScripts);
                  setFrames(bundle.frames);
                  setActiveFrameId(bundle.activeFrameId);
                  setCameraFrameId(bundle.cameraFrameId);
                  setBoundaryRadius(bundle.boundaryRadius);
                  setOverrides({});
                  simTimeRef.current = 0;
                  setSimTime(0);
                  setBoundaryHit(null);
                  setIsPlaying(true);
                }}
                objects={rawObjects}
                overrides={effectiveOverrides}
                selectedId={selectedId}
                simTime={simTime}
                fixedCameraGaze={fixedCameraGaze}
                onChangeFixedCameraGaze={setFixedCameraGaze}
                onCaptureCurrentCameraPose={() => capturePoseRef.current?.() || null}
                boundaryRadius={boundaryRadius}
                onChangeBoundaryRadius={setBoundaryRadius}
                boundaryHit={boundaryHit}
                onRestartFromBoundary={() => {
                  simTimeRef.current = 0;
                  setSimTime(0);
                  setBoundaryHit(null);
                  setRestartNonce((n) => n + 1);
                  setIsPlaying(true);
                }}
              />
            )}

            {rightTab === 'motion' && (
              <EasyMotionPanel
                objects={rawObjects}
                overrides={effectiveOverrides}
                selectedId={selectedId}
                onSelectObject={setSelectedId}
                onApplyPreset={() => setIsPlaying(true)}
                onUpdateObjectOverride={(oid, patch) =>
                  setOverrides((prev) => ({ ...prev, [oid]: { ...(prev[oid] || {}), ...patch } }))
                }
                onEnterPathEdit={() => {
                  setPathEditMode(true);
                  handleSelectTab('slice2d');
                }}
              />
            )}

            {rightTab === 'slice2d' && (
              <div className="h-[540px] rounded-xl overflow-hidden border border-slate-800">
                <OrthoSliceCanvas2D
                  objects={rawObjects}
                  overrides={effectiveOverrides}
                  slicePlane={slicePlane}
                  selectedId={selectedId}
                  onSelectObject={setSelectedId}
                  simTimeRef={simTimeRef}
                  editingObjectId={editingObjectId}
                  pathEditMode={pathEditMode}
                  onChangeSlicePlane={setSlicePlane}
                  onCommitMotionPath={(oid, wps) =>
                    setOverrides((prev) => ({
                      ...prev,
                      [oid]: {
                        ...(prev[oid] || {}),
                        extraMotionTracks: [
                          {
                            kind: 'waypoint_path',
                            speed: 1,
                            amplitude: 0,
                            frequency: 0,
                            radius: 0,
                            minScale: 1,
                            maxScale: 1,
                            phase: 0,
                            duration: 4,
                            waypoints: wps,
                            pathSmooth: true,
                          },
                        ],
                      },
                    }))
                  }
                  onCommitDrawnPath={(pts, closed, depth, name) => {
                    const id = `extrude_${Date.now().toString(36)}`;
                    const sp: SceneObjectSpec = {
                      id,
                      name,
                      source: 'slice2d',
                      shapeKind: 'custom_extrude',
                      dimensions: [2, depth, 2],
                      basePosition: [...slicePlane.position],
                      baseRotation: [...slicePlane.rotation],
                      baseScale: [1, 1, 1],
                      material: {
                        color: '#22d3ee',
                        finish: 'anodized',
                        metalness: 0.5,
                        roughness: 0.35,
                        clearcoat: 0.3,
                        emissive: '#0c4a6e',
                        emissiveIntensity: 0.1,
                        opacity: 1,
                        wireframe: false,
                        flatShading: false,
                        doubleSided: true,
                      },
                      motionTracks: [],
                      customPath: {
                        points: pts,
                        extrudeDepth: depth,
                        closed,
                        planeQuaternion: [...slicePlane.quaternion],
                        planeOrigin: [...slicePlane.position],
                      },
                      visible: true,
                    };
                    setManualObjects((prev) => [...prev, sp]);
                    setSelectedId(id);
                  }}
                  onCommitShapeStamp={(kind, uv) => {
                    const world = planeUVToWorld(uv[0], uv[1], getPlaneBasis(slicePlane));
                    const id = `stamp_${Date.now().toString(36)}`;
                    setManualObjects((prev) => [
                      ...prev,
                      {
                        id,
                        name: `${kind} Stamp`,
                        source: 'slice2d',
                        shapeKind: kind,
                        dimensions: [1.1, 1.1, 1.1],
                        basePosition: world,
                        baseRotation: [0, 0, 0],
                        baseScale: [1, 1, 1],
                        material: {
                          color: '#a78bfa',
                          finish: 'anodized',
                          metalness: 0.6,
                          roughness: 0.35,
                          clearcoat: 0.25,
                          emissive: '#2e1065',
                          emissiveIntensity: 0.08,
                          opacity: 1,
                          wireframe: false,
                          flatShading: false,
                          doubleSided: true,
                        },
                        motionTracks: [],
                        visible: true,
                      },
                    ]);
                  }}
                  onCommitImprint={(targetId, pts, depth) => {
                    setManualObjects((prev) =>
                      prev.map((o) =>
                        o.id === targetId
                          ? {
                              ...o,
                              attachments: [
                                ...(o.attachments || []),
                                {
                                  id: `att_${Date.now().toString(36)}`,
                                  kind: 'ink_3d',
                                  pointsLocal: pts.map((p) => [p[0], p[1], depth * 0.2] as Vec3Tuple),
                                  localPosition: [0, 0, 0],
                                  localQuaternion: [0, 0, 0, 1],
                                  dimensions: [1, 1, 1],
                                  tubeRadius: 0.06,
                                  color: '#f59e0b',
                                  finish: 'anodized',
                                },
                              ],
                            }
                          : o
                      )
                    );
                  }}
                />
              </div>
            )}

            {rightTab === 'slice_ctrl' && (
              <SliceControlsPanel
                slicePlane={slicePlane}
                onChangeSlicePlane={setSlicePlane}
                onResetSlicePlane={() => setSlicePlane(createInitialSlicePlane())}
                onAlignSliceToCamera={() => {
                  const vb = captureViewBasisRef.current?.();
                  if (!vb) return;
                  const rot: Vec3Tuple = [0, 0, 0];
                  setSlicePlane((s) => ({
                    ...s,
                    position: vb.origin,
                    rotation: rot,
                    quaternion: eulerDegToQuatTuple(rot),
                    visible: true,
                  }));
                }}
                referenceFrame={refFrameState}
                onChangeReferenceFrame={setRefFrameState}
                selectedObject={selectedEvaluated}
                slabHalfDepth={slabHalfDepth}
                onChangeSlabHalfDepth={setSlabHalfDepth}
              />
            )}

            {rightTab === 'objects' && (
              <ObjectSelectionPanel
                objects={rawObjects}
                overrides={effectiveOverrides}
                selectedId={selectedId}
                selectedIds={selectedIds}
                onSelectObject={setSelectedId}
                onToggleMultiSelect={(id) =>
                  setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
                }
                onAddShape={handleQuickAddShape}
                onDeleteObject={(id) => {
                  const found = rawObjects.find((o) => o.id === id);
                  if (found) setDeletedObjects((prev) => [...prev, found]);
                  setDeletedIds((prev) => new Set(prev).add(id));
                }}
                onRestoreObjects={() => {
                  setDeletedIds(new Set());
                  setDeletedObjects([]);
                }}
                deletedCount={deletedObjects.length}
                onUpdateOverride={(id, patch) =>
                  setOverrides((prev) => ({ ...prev, [id]: { ...(prev[id] || {}), ...patch } }))
                }
                onApplyLineRotation={(ids, eq, angleDeg) => {
                  const parsed = parse3DLineEquation(eq);
                  if (!parsed.valid) return;
                  setManualObjects((prev) =>
                    prev.map((o) =>
                      ids.includes(o.id)
                        ? { ...o, lineRotation: { point: parsed.origin, direction: parsed.direction, angleDeg } }
                        : o
                    )
                  );
                }}
              />
            )}

            {rightTab === 'blocks' && (
              <BlockWorkspace
                blocks={blocks}
                onChangeBlocks={setBlocks}
                objects={rawObjects}
                selectedObjectId={selectedId}
                objectScripts={objectScripts}
                onChangeObjectScript={(oid, next) =>
                  setObjectScripts((prev) => ({ ...prev, [oid]: next }))
                }
                executionStarted={executionStarted}
                onStartExecution={() => setExecutionStarted(true)}
                onStopExecution={() => setExecutionStarted(false)}
                onManualBroadcast={(eventName) =>
                  setManualBroadcasts((prev) => [
                    ...prev,
                    { id: `mb_${Date.now()}_${prev.length}`, eventName, time: simTimeRef.current },
                  ])
                }
                signalEdges={eventResolution.edges}
                onLoadStudioPreset={(pid) => {
                  const found = STUDIO_PRESETS.find((p) => p.id === pid);
                  if (found) {
                    setBlocks(found.blocks);
                    setManualObjects([]);
                    setDeletedIds(new Set());
                  }
                }}
              />
            )}

            {rightTab === 'nodes' && (
              <div className="h-[520px]">
                <NodeGraphWorkspace
                  nodes={flowNodes}
                  edges={flowEdges}
                  onNodesChange={handleNodesChange}
                  onEdgesChange={handleEdgesChange}
                  onChangeNodes={setFlowNodes}
                  onChangeEdges={setFlowEdges}
                  compiledCount={compiledFromNodes.length}
                />
              </div>
            )}
          </div>
        )}

        {/* Right Feature Thumbnail Rail */}
        <FeatureThumbnailRail
          rightPaneOpen={rightPaneOpen}
          onToggleRightPane={() => setRightPaneOpen((o) => !o)}
          activeTab={rightTab}
          onSelectTab={handleSelectTab}
          objectCount={rawObjects.length}
          editingActive={Boolean(editingObjectId)}
        />
      </div>

      {/* Cross-Device Projection Modal */}
      <ProjectionModal
        open={projectionModalOpen}
        onClose={() => setProjectionModalOpen(false)}
        isHosting={isHostingProjection}
        roomCode={hostRoomCode}
        viewerCount={projectionViewerCount}
        hostError={hostError}
        editorOnlyMode={editorOnlyMode}
        onToggleEditorOnly={() => setEditorOnlyMode((e) => !e)}
        onStartHosting={handleStartHosting}
        onStopHosting={handleStopHosting}
        onJoinCode={(code) => {
          setProjectionModalOpen(false);
          setProjectorRoomCode(code);
        }}
      />
    </div>
  );
};
