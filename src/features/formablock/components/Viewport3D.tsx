import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraPreset,
  CustomReferenceFrame,
  FixedCameraGazeState,
  ObjectOverride,
  SceneObjectSpec,
  ShapeParams,
  SlicePlaneState,
  Vec3Tuple,
} from '../types/studio';
import { evaluateObjectAtTime } from '../engine/blockInterpreter';
import { resolveEffectiveTracks, sampleObjectMotionCurve3D } from '../engine/motionEasing';
import {
  buildProceduralStructureGroup,
  createProceduralMaterial,
  disposeObject3DTree,
} from '../engine/proceduralGeometry';
import {
  evaluateCustomFrameAtTime,
  checkSimulationBoundary,
  worldPointToFrameLocal,
} from '../engine/referenceFrameEngine';
import { getPlaneBasis } from '../engine/sliceMath';

export interface CameraCommand {
  preset: CameraPreset;
  nonce: number;
}

export interface CameraViewBasis {
  origin: Vec3Tuple;
  right: Vec3Tuple;
  up: Vec3Tuple;
  normal: Vec3Tuple;
}

export interface Viewport3DProps {
  objects: SceneObjectSpec[];
  overrides: Record<string, ObjectOverride>;
  slicePlane: SlicePlaneState;
  selectedId: string | null;
  onSelectObject: (id: string | null) => void;
  isPlaying: boolean;
  timeSpeed: number;
  simTimeRef: React.MutableRefObject<number>;
  onTimeTick?: (t: number) => void;
  cameraCommand: CameraCommand | null;
  zoomScale: number;
  editingObjectId: string | null;
  showMotionCurves: boolean;
  allowDragRotate?: boolean;
  solidifyGround?: boolean;
  activeViewFrame?: CustomReferenceFrame | null;
  allFrames?: CustomReferenceFrame[];
  cameraBehaviorMode?: 'orbit' | 'frame_orbit' | 'frame_gaze' | 'fixed_gaze';
  fixedCameraPose?: FixedCameraGazeState;
  onAdjustFixedCamera?: (patch: Partial<FixedCameraGazeState>) => void;
  onAdjustFrameGaze?: (yawDeg: number, pitchDeg: number) => void;
  restartNonce?: number;
  showReferenceFrames?: boolean;
  hiddenFrameIds?: string[];
  arenaRadius?: number;
  capturePoseRef?: React.MutableRefObject<(() => { position: Vec3Tuple; yawDeg: number; pitchDeg: number } | null) | null>;
  captureViewBasisRef?: React.MutableRefObject<(() => CameraViewBasis | null) | null>;
  pathEditMode?: boolean;
  onUpdateObjectWaypoints?: (id: string, waypoints: Vec3Tuple[]) => void;
  onBoundaryAutoPause?: (info: { reason: string; actorKind?: 'object' | 'frame'; dist: number; limit: number }) => void;
}

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software/i.test(renderer);
  } catch {
    return true;
  }
}

function getSpecGeometryKey(spec: SceneObjectSpec, ov?: ObjectOverride): string {
  return JSON.stringify({
    k: spec.shapeKind,
    d: ov?.dimensionsOverride ?? spec.dimensions,
    p: ov?.shapeParamsOverride ?? spec.shapeParams,
    cp: spec.customPath,
    att: spec.attachments,
    mat: {
      c: ov?.colorOverride ?? spec.material.color,
      f: ov?.finishOverride ?? spec.material.finish,
      op: ov?.opacityOverride ?? spec.material.opacity,
      w: ov?.wireframeOverride ?? spec.material.wireframe,
    },
  });
}

function makeFallbackEnv(renderer: THREE.WebGLRenderer): THREE.Texture | null {
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const rt = pmrem.fromScene(new RoomEnvironment(), 0.04);
    pmrem.dispose();
    return rt.texture;
  } catch {
    return null;
  }
}

function makeSliceGridTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(56,189,248,0.08)';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(56,189,248,0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 126, 126);
    ctx.strokeStyle = 'rgba(56,189,248,0.22)';
    ctx.lineWidth = 1;
    for (let i = 16; i < 128; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 128);
      ctx.moveTo(0, i);
      ctx.lineTo(128, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export const Viewport3D: React.FC<Viewport3DProps> = ({
  objects,
  overrides,
  slicePlane,
  selectedId,
  onSelectObject,
  isPlaying,
  timeSpeed,
  simTimeRef,
  onTimeTick,
  cameraCommand,
  zoomScale,
  editingObjectId,
  showMotionCurves,
  allowDragRotate = true,
  solidifyGround = false,
  activeViewFrame = null,
  allFrames = [],
  cameraBehaviorMode = 'orbit',
  fixedCameraPose = { enabled: false, position: [0, 2.2, 8], yawDeg: 0, pitchDeg: -8 },
  onAdjustFixedCamera,
  onAdjustFrameGaze,
  restartNonce = 0,
  showReferenceFrames = false,
  hiddenFrameIds = [],
  arenaRadius = 24,
  capturePoseRef,
  captureViewBasisRef,
  pathEditMode = false,
  onUpdateObjectWaypoints,
  onBoundaryAutoPause,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [isHovered, setIsHovered] = useState(false);

  const propsRef = useRef({
    objects,
    overrides,
    slicePlane,
    selectedId,
    isPlaying,
    timeSpeed,
    onTimeTick,
    zoomScale,
    editingObjectId,
    showMotionCurves,
    allowDragRotate,
    solidifyGround,
    activeViewFrame,
    allFrames,
    cameraBehaviorMode,
    fixedCameraPose,
    onAdjustFixedCamera,
    onAdjustFrameGaze,
    showReferenceFrames,
    hiddenFrameIds,
    arenaRadius,
    pathEditMode,
    onUpdateObjectWaypoints,
    onBoundaryAutoPause,
  });
  propsRef.current = {
    objects,
    overrides,
    slicePlane,
    selectedId,
    isPlaying,
    timeSpeed,
    onTimeTick,
    zoomScale,
    editingObjectId,
    showMotionCurves,
    allowDragRotate,
    solidifyGround,
    activeViewFrame,
    allFrames,
    cameraBehaviorMode,
    fixedCameraPose,
    onAdjustFixedCamera,
    onAdjustFrameGaze,
    showReferenceFrames,
    hiddenFrameIds,
    arenaRadius,
    pathEditMode,
    onUpdateObjectWaypoints,
    onBoundaryAutoPause,
  };

  const sceneDataRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    envTex: THREE.Texture | null;
    meshGroups: Map<string, { group: THREE.Group; geomKey: string }>;
    curveLines: Map<string, { line: THREE.Line; dot: THREE.Mesh; key: string }>;
    frameGroups: Map<string, { root: THREE.Group; trail: THREE.Line; trailPts: Vec3Tuple[] }>;
    sliceMesh: THREE.Mesh;
    arenaRing: THREE.LineLoop;
    floorDisc: THREE.Mesh;
    waypointGroup: THREE.Group;
    boundaryWarned: boolean;
  } | null>(null);

  const dragWpRef = useRef<{ objId: string; wpIdx: number; startY: number; startPos: Vec3Tuple; plane: THREE.Plane } | null>(null);
  const gazeDragRef = useRef<{
    startX: number;
    startY: number;
    startYaw: number;
    startPitch: number;
    mode: 'frame_gaze' | 'fixed_gaze';
    frameId?: string;
  } | null>(null);
  const localFrameGazeRef = useRef<Record<string, { yaw: number; pitch: number }>>({});

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !detectSoftwareGl(),
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL2/WebGL context could not be initialized on this display.');
      return;
    }

    const isSoft = detectSoftwareGl();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoft ? 1 : 2));
    renderer.setSize(Math.max(100, host.clientWidth), Math.max(100, host.clientHeight));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoft;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#070c16');
    const envTex = makeFallbackEnv(renderer);
    if (envTex) scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(44, Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight), 0.1, 450);
    camera.position.set(11.5, 8.2, 13.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 1.0, 0);

    scene.add(new THREE.HemisphereLight('#b7dcff', '#1e293b', 0.85));
    const dir = new THREE.DirectionalLight('#ffffff', 1.8);
    dir.position.set(12, 18, 10);
    dir.castShadow = !isSoft;
    scene.add(dir);
    const rim = new THREE.DirectionalLight('#38bdf8', 0.65);
    rim.position.set(-10, 6, -12);
    scene.add(rim);

    const floorMat = new THREE.MeshStandardMaterial({
      color: '#0b1322',
      roughness: 0.85,
      metalness: 0.1,
      transparent: true,
      opacity: 0.9,
    });
    const floorDisc = new THREE.Mesh(new THREE.CircleGeometry(28, 64), floorMat);
    floorDisc.rotation.x = -Math.PI / 2;
    floorDisc.position.y = -0.02;
    floorDisc.receiveShadow = true;
    scene.add(floorDisc);

    const gridHelper = new THREE.GridHelper(32, 32, '#1e3a5f', '#122136');
    gridHelper.position.y = -0.01;
    scene.add(gridHelper);
    scene.add(new THREE.AxesHelper(2.4));

    const ringPts: THREE.Vector3[] = [];
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      ringPts.push(new THREE.Vector3(Math.cos(a), 0.03, Math.sin(a)));
    }
    const arenaRing = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(ringPts),
      new THREE.LineBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.45 })
    );
    scene.add(arenaRing);

    const slicePlaneTex = makeSliceGridTexture();
    const sliceMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.MeshBasicMaterial({
        map: slicePlaneTex,
        color: '#38bdf8',
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    scene.add(sliceMesh);

    const waypointGroup = new THREE.Group();
    scene.add(waypointGroup);

    const meshGroups = new Map<string, { group: THREE.Group; geomKey: string }>();
    const curveLines = new Map<string, { line: THREE.Line; dot: THREE.Mesh; key: string }>();
    const frameGroups = new Map<string, { root: THREE.Group; trail: THREE.Line; trailPts: Vec3Tuple[] }>();

    sceneDataRef.current = {
      renderer,
      scene,
      camera,
      controls,
      envTex,
      meshGroups,
      curveLines,
      frameGroups,
      sliceMesh,
      arenaRing,
      floorDisc,
      waypointGroup,
      boundaryWarned: false,
    };

    if (capturePoseRef) {
      capturePoseRef.current = () => {
        const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
        return {
          position: [
            Number(camera.position.x.toFixed(2)),
            Number(camera.position.y.toFixed(2)),
            Number(camera.position.z.toFixed(2)),
          ],
          yawDeg: Number(THREE.MathUtils.radToDeg(euler.y).toFixed(1)),
          pitchDeg: Number(THREE.MathUtils.radToDeg(euler.x).toFixed(1)),
        };
      };
    }
    if (captureViewBasisRef) {
      captureViewBasisRef.current = () => {
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
        const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(camera.quaternion).normalize();
        return {
          origin: [controls.target.x, controls.target.y, controls.target.z],
          right: [right.x, right.y, right.z],
          up: [up.x, up.y, up.z],
          normal: [normal.x, normal.y, normal.z],
        };
      };
    }

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const getNdc = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const getWaypointsFor = (objId: string): Vec3Tuple[] => {
      const obj = propsRef.current.objects.find((o) => o.id === objId);
      if (!obj) return [];
      const tracks = resolveEffectiveTracks(obj, propsRef.current.overrides[objId]);
      const wpTrack = tracks.find((tr) => tr.kind === 'waypoint_path');
      return wpTrack?.waypoints || [];
    };

    const handlePointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
      getNdc(ev);
      raycaster.setFromCamera(pointerNdc, camera);
      const st = propsRef.current;

      if (st.pathEditMode) {
        const hits = raycaster.intersectObjects(waypointGroup.children, true);
        if (hits.length > 0) {
          const ud = hits[0].object.userData as { kind?: string; objId?: string; wpIdx?: number };
          if (ud.kind === 'wp_node' && ud.objId && typeof ud.wpIdx === 'number') {
            const wps = getWaypointsFor(ud.objId);
            const curPt = wps[ud.wpIdx];
            if (curPt) {
              dragWpRef.current = {
                objId: ud.objId,
                wpIdx: ud.wpIdx,
                startY: ev.clientY,
                startPos: [...curPt] as Vec3Tuple,
                plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -curPt[1]),
              };
              controls.enabled = false;
              return;
            }
          } else if (ud.kind === 'wp_mid' && ud.objId && typeof ud.wpIdx === 'number') {
            const wps = [...getWaypointsFor(ud.objId)];
            const a = wps[ud.wpIdx];
            const b = wps[ud.wpIdx + 1];
            if (a && b && st.onUpdateObjectWaypoints) {
              wps.splice(ud.wpIdx + 1, 0, [
                Number(((a[0] + b[0]) / 2).toFixed(2)),
                Number(((a[1] + b[1]) / 2).toFixed(2)),
                Number(((a[2] + b[2]) / 2).toFixed(2)),
              ]);
              st.onUpdateObjectWaypoints(ud.objId, wps);
            }
            return;
          }
        }
      }

      if (st.cameraBehaviorMode === 'frame_gaze' && st.activeViewFrame) {
        const fallback = localFrameGazeRef.current[st.activeViewFrame.id];
        gazeDragRef.current = {
          startX: ev.clientX,
          startY: ev.clientY,
          startYaw: st.activeViewFrame.cameraYawDeg ?? fallback?.yaw ?? 0,
          startPitch: st.activeViewFrame.cameraPitchDeg ?? fallback?.pitch ?? -4,
          mode: 'frame_gaze',
          frameId: st.activeViewFrame.id,
        };
      } else if (st.cameraBehaviorMode === 'fixed_gaze') {
        gazeDragRef.current = {
          startX: ev.clientX,
          startY: ev.clientY,
          startYaw: st.fixedCameraPose.yawDeg,
          startPitch: st.fixedCameraPose.pitchDeg,
          mode: 'fixed_gaze',
        };
      }
    };

    const handlePointerMove = (ev: PointerEvent) => {
      const gazeDrag = gazeDragRef.current;
      if (gazeDrag) {
        const st = propsRef.current;
        const nextYaw = Number((gazeDrag.startYaw - (ev.clientX - gazeDrag.startX) * 0.28).toFixed(1));
        const nextPitch = Number(
          Math.max(-85, Math.min(85, gazeDrag.startPitch - (ev.clientY - gazeDrag.startY) * 0.22)).toFixed(1)
        );
        if (gazeDrag.mode === 'frame_gaze' && gazeDrag.frameId) {
          localFrameGazeRef.current[gazeDrag.frameId] = { yaw: nextYaw, pitch: nextPitch };
          st.onAdjustFrameGaze?.(nextYaw, nextPitch);
        } else if (gazeDrag.mode === 'fixed_gaze') {
          st.onAdjustFixedCamera?.({ yawDeg: nextYaw, pitchDeg: nextPitch });
        }
        return;
      }

      const drag = dragWpRef.current;
      if (!drag) return;
      const st = propsRef.current;
      if (!st.onUpdateObjectWaypoints) return;
      const wps = [...getWaypointsFor(drag.objId)];
      if (wps.length <= drag.wpIdx) return;
      if (ev.shiftKey) {
        const dy = (drag.startY - ev.clientY) * 0.025;
        wps[drag.wpIdx] = [drag.startPos[0], Number((drag.startPos[1] + dy).toFixed(2)), drag.startPos[2]];
      } else {
        getNdc(ev);
        raycaster.setFromCamera(pointerNdc, camera);
        const pt = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(drag.plane, pt)) {
          wps[drag.wpIdx] = [Number(pt.x.toFixed(2)), drag.startPos[1], Number(pt.z.toFixed(2))];
        }
      }
      st.onUpdateObjectWaypoints(drag.objId, wps);
    };

    const handlePointerUp = (ev: PointerEvent) => {
      if (gazeDragRef.current) {
        gazeDragRef.current = null;
      }
      if (dragWpRef.current) {
        dragWpRef.current = null;
        controls.enabled = true;
        return;
      }
      if (Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y) > 5) return;
      getNdc(ev);
      raycaster.setFromCamera(pointerNdc, camera);
      const targets: THREE.Object3D[] = [];
      meshGroups.forEach((entry) => targets.push(entry.group));
      const hits = raycaster.intersectObjects(targets, true);
      if (hits.length > 0) {
        let cur: THREE.Object3D | null = hits[0].object;
        while (cur && !cur.userData?.studioObjectId) cur = cur.parent;
        if (cur?.userData?.studioObjectId) {
          onSelectObject(String(cur.userData.studioObjectId));
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    const resizeObs = new ResizeObserver(() => {
      if (!host) return;
      const w = Math.max(100, host.clientWidth);
      const h = Math.max(100, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObs.observe(host);

    let rafId = 0;
    let lastTs = performance.now();
    let lastTickEmit = 0;
    let lastFrameRender = 0;
    const minFrameMs = isSoft ? 48 : 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (minFrameMs > 0 && now - lastFrameRender < minFrameMs) return;
      lastFrameRender = now;

      const dt = Math.min(0.08, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const st = propsRef.current;

      if (st.isPlaying) {
        simTimeRef.current += dt * st.timeSpeed;
        if (now - lastTickEmit > 60) {
          lastTickEmit = now;
          st.onTimeTick?.(simTimeRef.current);
        }
      }
      const t = simTimeRef.current;
      const activeIds = new Set(st.objects.map((o) => o.id));

      for (const [id, entry] of meshGroups.entries()) {
        if (!activeIds.has(id)) {
          scene.remove(entry.group);
          disposeObject3DTree(entry.group);
          meshGroups.delete(id);
        }
      }

      const arenaLimit = Math.max(4, st.arenaRadius || 24);
      arenaRing.scale.set(arenaLimit, 1, arenaLimit);
      (floorDisc.material as THREE.MeshStandardMaterial).opacity = st.solidifyGround ? 0.98 : 0.72;

      const viewFrameEval = st.activeViewFrame
        ? evaluateCustomFrameAtTime(st.activeViewFrame, t, st.objects, st.overrides)
        : null;

      const evalStates = [];

      for (const spec of st.objects) {
        const ov = st.overrides[spec.id];
        const state = evaluateObjectAtTime(spec, ov, t);
        evalStates.push(state);
        const geomKey = getSpecGeometryKey(spec, ov);
        let entry = meshGroups.get(spec.id);
        if (!entry || entry.geomKey !== geomKey) {
          if (entry) {
            scene.remove(entry.group);
            disposeObject3DTree(entry.group);
          }
          const mat = createProceduralMaterial(state.material);
          const grp = buildProceduralStructureGroup(
            spec,
            state.dimensions,
            state.shapeParams as ShapeParams,
            mat,
            Boolean(state.material.wireframe)
          );
          grp.userData.studioObjectId = spec.id;
          scene.add(grp);
          entry = { group: grp, geomKey };
          meshGroups.set(spec.id, entry);
        }

        const isolated = st.editingObjectId !== null && st.editingObjectId !== spec.id;
        const visible = state.visible && !isolated;
        entry.group.visible = visible;

        let wx = state.position[0];
        let wy = state.position[1];
        let wz = state.position[2];

        const q = state.quaternion
          ? new THREE.Quaternion(state.quaternion[0], state.quaternion[1], state.quaternion[2], state.quaternion[3])
          : new THREE.Quaternion().setFromEuler(
              new THREE.Euler(
                THREE.MathUtils.degToRad(state.rotation[0]),
                THREE.MathUtils.degToRad(state.rotation[1]),
                THREE.MathUtils.degToRad(state.rotation[2]),
                'XYZ'
              )
            );

        if (viewFrameEval && st.cameraBehaviorMode === 'frame_orbit') {
          const fq = new THREE.Quaternion(
            viewFrameEval.quaternion[0],
            viewFrameEval.quaternion[1],
            viewFrameEval.quaternion[2],
            viewFrameEval.quaternion[3]
          ).invert();
          const rel = new THREE.Vector3(
            wx - viewFrameEval.origin[0],
            wy - viewFrameEval.origin[1],
            wz - viewFrameEval.origin[2]
          ).applyQuaternion(fq);
          wx = rel.x;
          wy = rel.y;
          wz = rel.z;
          q.premultiply(fq);
        }

        entry.group.position.set(wx, wy, wz);
        entry.group.quaternion.copy(q);
        entry.group.scale.set(state.scale[0], state.scale[1], state.scale[2]);

        // Motion curves (transformed into active reference frame when viewing relative orbit)
        let cEntry = curveLines.get(spec.id);
        const inRelativeFrame = Boolean(st.activeViewFrame && st.cameraBehaviorMode === 'frame_orbit');
        let curvePoints: Vec3Tuple[] | null = null;
        let curveColor = state.material.color || '#38bdf8';

        if (st.showMotionCurves && visible) {
          if (inRelativeFrame && st.activeViewFrame) {
            const steps = 64;
            const tEnd = Math.max(0.05, t);
            const tStart = Math.max(0, tEnd - 12);
            const pts: Vec3Tuple[] = [];
            for (let i = 0; i <= steps; i++) {
              const tau = tStart + ((tEnd - tStart) * i) / steps;
              const objPos = evaluateObjectAtTime(spec, ov, tau).position;
              const pastFrame = evaluateCustomFrameAtTime(st.activeViewFrame, tau, st.objects, st.overrides);
              pts.push(worldPointToFrameLocal(objPos, pastFrame));
            }
            if (pts.length > 1) {
              curvePoints = pts;
            }
          } else {
            const sampled = sampleObjectMotionCurve3D(spec, ov, evaluateObjectAtTime, t, 64);
            if (sampled && sampled.points.length > 1) {
              curvePoints = sampled.points;
              curveColor = sampled.color;
            }
          }
        }

        if (curvePoints && curvePoints.length > 1) {
          const cKey = JSON.stringify({
            n: curvePoints.length,
            c: curveColor,
            f: inRelativeFrame ? st.activeViewFrame?.id : 'world',
            t: inRelativeFrame ? Math.round(t * 10) : Math.round(t * 2),
          });
          if (!cEntry || cEntry.key !== cKey) {
            if (cEntry) {
              scene.remove(cEntry.line);
              scene.remove(cEntry.dot);
              cEntry.line.geometry.dispose();
              (cEntry.line.material as THREE.Material).dispose();
              cEntry.dot.geometry.dispose();
              (cEntry.dot.material as THREE.Material).dispose();
            }
            const line = new THREE.Line(
              new THREE.BufferGeometry().setFromPoints(curvePoints.map((p) => new THREE.Vector3(p[0], p[1], p[2]))),
              new THREE.LineBasicMaterial({ color: curveColor, transparent: true, opacity: 0.78 })
            );
            const dot = new THREE.Mesh(
              new THREE.SphereGeometry(0.11, 12, 12),
              new THREE.MeshBasicMaterial({ color: curveColor })
            );
            scene.add(line);
            scene.add(dot);
            cEntry = { line, dot, key: cKey };
            curveLines.set(spec.id, cEntry);
          }
          cEntry.line.visible = true;
          cEntry.dot.visible = true;
          cEntry.dot.position.set(wx, wy, wz);
        } else if (cEntry) {
          cEntry.line.visible = false;
          cEntry.dot.visible = false;
        }
      }

      if (st.isPlaying && !sceneDataRef.current?.boundaryWarned) {
        const hit = checkSimulationBoundary(
          st.objects,
          st.overrides,
          st.allFrames || [],
          t,
          arenaLimit
        );
        if (hit && sceneDataRef.current) {
          sceneDataRef.current.boundaryWarned = true;
          st.onBoundaryAutoPause?.({
            reason: `${hit.actorName} (${hit.actorKind}) reached ${hit.distance.toFixed(1)}m > ${hit.boundaryRadius}m`,
            actorKind: hit.actorKind,
            dist: hit.distance,
            limit: hit.boundaryRadius,
          });
        }
      }

      for (const [id, cEntry] of curveLines.entries()) {
        if (!activeIds.has(id)) {
          scene.remove(cEntry.line);
          scene.remove(cEntry.dot);
          cEntry.line.geometry.dispose();
          (cEntry.line.material as THREE.Material).dispose();
          cEntry.dot.geometry.dispose();
          (cEntry.dot.material as THREE.Material).dispose();
          curveLines.delete(id);
        }
      }

      // Reference frames gizmos
      const validFrames = new Set((st.allFrames || []).map((f) => f.id));
      for (const [fid, fg] of frameGroups.entries()) {
        if (!validFrames.has(fid)) {
          scene.remove(fg.root);
          scene.remove(fg.trail);
          disposeObject3DTree(fg.root);
          fg.trail.geometry.dispose();
          (fg.trail.material as THREE.Material).dispose();
          frameGroups.delete(fid);
        }
      }

      for (const fr of st.allFrames || []) {
        let fg = frameGroups.get(fr.id);
        if (!fg) {
          const root = new THREE.Group();
          root.add(new THREE.AxesHelper(1.8));
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.45, 0.54, 24),
            new THREE.MeshBasicMaterial({ color: fr.color || '#f59e0b', side: THREE.DoubleSide })
          );
          ring.rotation.x = -Math.PI / 2;
          root.add(ring);
          const trail = new THREE.Line(
            new THREE.BufferGeometry(),
            new THREE.LineBasicMaterial({ color: fr.color || '#f59e0b', transparent: true, opacity: 0.45 })
          );
          scene.add(root);
          scene.add(trail);
          fg = { root, trail, trailPts: [] };
          frameGroups.set(fr.id, fg);
        }
        const fShow = st.showReferenceFrames && fr.showAxes && !(st.hiddenFrameIds || []).includes(fr.id);
        fg.root.visible = Boolean(fShow);
        fg.trail.visible = Boolean(fShow);
        const fe = evaluateCustomFrameAtTime(fr, t, st.objects, st.overrides);
        fg.root.position.set(fe.origin[0], fe.origin[1], fe.origin[2]);
        fg.root.quaternion.set(fe.quaternion[0], fe.quaternion[1], fe.quaternion[2], fe.quaternion[3]);
        if (st.isPlaying) {
          const last = fg.trailPts[fg.trailPts.length - 1];
          if (!last || Math.hypot(fe.origin[0] - last[0], fe.origin[2] - last[2]) > 0.14) {
            fg.trailPts.push([...fe.origin] as Vec3Tuple);
            if (fg.trailPts.length > 90) fg.trailPts.shift();
            fg.trail.geometry.dispose();
            fg.trail.geometry = new THREE.BufferGeometry().setFromPoints(
              fg.trailPts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))
            );
          }
        }
      }

      // Slice plane
      sliceMesh.visible = Boolean(st.slicePlane.visible);
      if (st.slicePlane.visible) {
        const basis = getPlaneBasis(st.slicePlane);
        sliceMesh.position.copy(basis.origin);
        sliceMesh.quaternion.copy(basis.quaternion);
        sliceMesh.scale.set(st.slicePlane.width / 14, st.slicePlane.height / 14, 1);
      }

      // Waypoint handles in pathEditMode
      while (waypointGroup.children.length > 0) {
        waypointGroup.remove(waypointGroup.children[0]);
      }
      if (st.pathEditMode && st.selectedId) {
        const sel = st.objects.find((o) => o.id === st.selectedId);
        if (sel) {
          const wps = resolveEffectiveTracks(sel, st.overrides[sel.id]).find((tr) => tr.kind === 'waypoint_path')?.waypoints || [];
          wps.forEach((wp, idx) => {
            const sph = new THREE.Mesh(
              new THREE.SphereGeometry(0.18, 12, 12),
              new THREE.MeshBasicMaterial({ color: idx === 0 ? '#34d399' : '#f472b6' })
            );
            sph.position.set(wp[0], wp[1], wp[2]);
            sph.userData = { kind: 'wp_node', objId: sel.id, wpIdx: idx };
            waypointGroup.add(sph);

            if (idx < wps.length - 1) {
              const nxt = wps[idx + 1];
              const mid = new THREE.Mesh(
                new THREE.SphereGeometry(0.11, 10, 10),
                new THREE.MeshBasicMaterial({ color: '#fde047' })
              );
              mid.position.set((wp[0] + nxt[0]) / 2, (wp[1] + nxt[1]) / 2, (wp[2] + nxt[2]) / 2);
              mid.userData = { kind: 'wp_mid', objId: sel.id, wpIdx: idx };
              waypointGroup.add(mid);
            }
          });
        }
      }

      const targetFov = 44 / Math.max(0.35, Math.min(2.5, st.zoomScale));
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }

      if (st.cameraBehaviorMode === 'frame_gaze' && viewFrameEval && st.activeViewFrame) {
        controls.enabled = false;
        const off = st.activeViewFrame.cameraOffset || [0, 0.85, 0];
        const frameQ = new THREE.Quaternion(
          viewFrameEval.quaternion[0],
          viewFrameEval.quaternion[1],
          viewFrameEval.quaternion[2],
          viewFrameEval.quaternion[3]
        ).normalize();
        const rotatedOffset = new THREE.Vector3(off[0], off[1], off[2]).applyQuaternion(frameQ);
        camera.position.set(
          viewFrameEval.origin[0] + rotatedOffset.x,
          viewFrameEval.origin[1] + rotatedOffset.y,
          viewFrameEval.origin[2] + rotatedOffset.z
        );
        const fallback = localFrameGazeRef.current[st.activeViewFrame.id];
        const yawDeg = st.onAdjustFrameGaze
          ? (st.activeViewFrame.cameraYawDeg ?? 0)
          : (fallback?.yaw ?? st.activeViewFrame.cameraYawDeg ?? 0);
        const pitchDeg = st.onAdjustFrameGaze
          ? (st.activeViewFrame.cameraPitchDeg ?? -4)
          : (fallback?.pitch ?? st.activeViewFrame.cameraPitchDeg ?? -4);
        const yaw = THREE.MathUtils.degToRad(yawDeg);
        const pitch = THREE.MathUtils.degToRad(pitchDeg);
        const localEuler = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
        camera.quaternion.copy(frameQ.clone().multiply(localEuler));
      } else if (st.cameraBehaviorMode === 'fixed_gaze') {
        controls.enabled = false;
        const fp = st.fixedCameraPose;
        camera.position.set(fp.position[0], fp.position[1], fp.position[2]);
        camera.quaternion.setFromEuler(
          new THREE.Euler(THREE.MathUtils.degToRad(fp.pitchDeg), THREE.MathUtils.degToRad(fp.yawDeg), 0, 'YXZ')
        );
      } else {
        controls.enabled = st.allowDragRotate !== false;
        controls.update();
      }

      void evalStates;
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      meshGroups.forEach((e) => disposeObject3DTree(e.group));
      curveLines.forEach((c) => {
        c.line.geometry.dispose();
        (c.line.material as THREE.Material).dispose();
        c.dot.geometry.dispose();
        (c.dot.material as THREE.Material).dispose();
      });
      frameGroups.forEach((f) => {
        disposeObject3DTree(f.root);
        f.trail.geometry.dispose();
        (f.trail.material as THREE.Material).dispose();
      });
      envTex?.dispose();
      slicePlaneTex.dispose();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
      sceneDataRef.current = null;
    };
  }, [onSelectObject, simTimeRef, capturePoseRef, captureViewBasisRef]);

  useEffect(() => {
    const sd = sceneDataRef.current;
    if (!sd || !cameraCommand) return;
    const { camera, controls } = sd;
    if (cameraCommand.preset === 'front') {
      camera.position.set(0, 2.2, 14);
      controls.target.set(0, 1.2, 0);
    } else if (cameraCommand.preset === 'top') {
      camera.position.set(0, 16, 0.01);
      controls.target.set(0, 0, 0);
    } else if (cameraCommand.preset === 'side') {
      camera.position.set(14, 2.2, 0);
      controls.target.set(0, 1.2, 0);
    } else if (cameraCommand.preset === 'slice') {
      const basis = getPlaneBasis(propsRef.current.slicePlane);
      camera.position.copy(basis.origin).addScaledVector(basis.n, 12);
      controls.target.copy(basis.origin);
    } else {
      camera.position.set(11.5, 8.2, 13.5);
      controls.target.set(0, 1.0, 0);
    }
    controls.update();
  }, [cameraCommand]);

  useEffect(() => {
    if (sceneDataRef.current) sceneDataRef.current.boundaryWarned = false;
  }, [restartNonce, arenaRadius]);

  useEffect(() => {
    if (!isHovered) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const step = e.shiftKey ? 5 : 1;
      let dyaw = 0;
      let dpitch = 0;
      if (e.key === 'ArrowLeft') dyaw = step;
      else if (e.key === 'ArrowRight') dyaw = -step;
      else if (e.key === 'ArrowUp') dpitch = step;
      else if (e.key === 'ArrowDown') dpitch = -step;
      else return;
      e.preventDefault();

      const st = propsRef.current;
      if (st.cameraBehaviorMode === 'frame_gaze' && st.activeViewFrame && st.onAdjustFrameGaze) {
        st.onAdjustFrameGaze(
          (st.activeViewFrame.cameraYawDeg || 0) + dyaw,
          Math.max(-85, Math.min(85, (st.activeViewFrame.cameraPitchDeg || 0) + dpitch))
        );
      } else if (st.cameraBehaviorMode === 'fixed_gaze' && st.onAdjustFixedCamera) {
        st.onAdjustFixedCamera({
          yawDeg: st.fixedCameraPose.yawDeg + dyaw,
          pitchDeg: Math.max(-85, Math.min(85, st.fixedCameraPose.pitchDeg + dpitch)),
        });
      } else if (sceneDataRef.current) {
        const { camera, controls } = sceneDataRef.current;
        const offset = camera.position.clone().sub(controls.target);
        const sph = new THREE.Spherical().setFromVector3(offset);
        sph.theta += THREE.MathUtils.degToRad(dyaw);
        sph.phi = Math.max(0.08, Math.min(Math.PI - 0.08, sph.phi - THREE.MathUtils.degToRad(dpitch)));
        offset.setFromSpherical(sph);
        camera.position.copy(controls.target).add(offset);
        controls.update();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isHovered]);

  const activeModeBadge = useMemo(() => {
    if (cameraBehaviorMode === 'frame_gaze') return `Cart Ride Camera · ${activeViewFrame?.name || 'Frame'}`;
    if (cameraBehaviorMode === 'fixed_gaze') return 'Fixed Observer Gaze';
    if (cameraBehaviorMode === 'frame_orbit') return `Relative Coordinates · ${activeViewFrame?.name || 'World'}`;
    return 'World Orbit';
  }, [cameraBehaviorMode, activeViewFrame]);

  if (webglError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#070c16] text-slate-300 text-xs p-6 text-center">
        {webglError}
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`relative w-full h-full overflow-hidden select-none bg-[#070c16] ${
        cameraBehaviorMode === 'frame_gaze' ? 'cursor-grab active:cursor-grabbing' : ''
      }`}
    >
      <div className="pointer-events-none absolute top-2.5 left-3 flex flex-wrap items-center gap-1.5 z-10">
        <span className="px-2 py-0.5 rounded bg-slate-950/75 border border-cyan-500/30 text-[10px] font-mono text-cyan-300">
          {activeModeBadge}
        </span>
        {pathEditMode && (
          <span className="px-2 py-0.5 rounded bg-pink-950/80 border border-pink-400/40 text-[10px] font-semibold text-pink-200">
            Path Edit Active · Drag spheres · Shift+Drag for Y · Click yellow + to insert
          </span>
        )}
      </div>
      {cameraBehaviorMode === 'frame_gaze' && (
        <>
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
            <div className="w-2 h-2 rounded-full border border-cyan-300/60 bg-cyan-300/20" />
          </div>
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-10 px-2.5 py-1 rounded-full bg-slate-950/80 border border-cyan-400/30 text-[10px] text-cyan-200 whitespace-nowrap">
            Riding invisible reference frame · Drag or use Arrow keys to look around
          </div>
        </>
      )}
    </div>
  );
};
