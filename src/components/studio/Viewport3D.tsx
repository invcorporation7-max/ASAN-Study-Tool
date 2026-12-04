import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  evaluateObjectAtTime,
  evaluateReferenceFrameAtTime,
} from '../../engine/blockInterpreter';
import {
  resolveMotionCurveColor,
  sampleObjectMotionCurve3D,
} from '../../engine/motionEasing';
import {
  buildProceduralStructureGroup,
  disposeObject3DTree,
  getBrushedBumpTexture,
  getContactShadowTexture,
  getSlicePlaneGridTexture,
  updateGroupMaterials,
} from '../../engine/proceduralGeometry';
import { computeObjectSlice2D, getPlaneBasis, planeUVToWorld } from '../../engine/sliceMath';
import {
  DEFAULT_STUDIO_SHORTCUTS,
  type StudioShortcutMap,
  isEditableTarget,
  matchesShortcutCombo,
  resolveKeyNameFromEvent,
} from '../../lib/workspacePrefs';
import {
  CameraPreset,
  ObjectOverride,
  ReferenceFrameSpec,
  SceneObjectSpec,
  ShapeParams,
  SlicePlaneState,
} from '../../types/studio';

interface Viewport3DProps {
  objects: SceneObjectSpec[];
  overrides: Record<string, ObjectOverride>;
  slicePlane: SlicePlaneState;
  selectedId: string | null;
  onSelectObject: (id: string | null) => void;
  isPlaying: boolean;
  timeSpeed: number;
  simTimeRef: React.MutableRefObject<number>;
  onTimeTick?: (t: number) => void;
  cameraCommand: { preset: CameraPreset; nonce: number } | null;
  zoomScale: number;
  editingObjectId: string | null;
  showMotionCurves: boolean;
  allowDragRotate?: boolean;
  solidifyGround?: boolean;
  activeViewFrame?: ReferenceFrameSpec | null;
  allFrames?: ReferenceFrameSpec[];
  lockCameraToFrame?: boolean;
  restartNonce?: number;
  cameraShortcuts?: StudioShortcutMap;
  showReferenceFrames?: boolean;
  hiddenFrameIds?: string[];
}

const _scratchVec3 = new THREE.Vector3();
const _scratchVec3B = new THREE.Vector3();
const _scratchVec3C = new THREE.Vector3();
const _scratchQuat = new THREE.Quaternion();
const _scratchQuatB = new THREE.Quaternion();
const _scratchEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _scratchBox = new THREE.Box3();
const _scratchSize = new THREE.Vector3();
const _scratchCenter = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _camAxis = new THREE.Vector3();
const _camRotQuat = new THREE.Quaternion();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function getSpecGeometryKey(spec: SceneObjectSpec, shapeParams: ShapeParams): string {
  const pathKey = spec.customPath
    ? `${spec.customPath.extrudeDepth.toFixed(3)}_${spec.customPath.closed}_${spec.customPath.points
        .map((p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`)
        .join(';')}`
    : '';
  const paramsKey = JSON.stringify(shapeParams || {});
  const attKey = spec.attachments && spec.attachments.length > 0 ? JSON.stringify(spec.attachments) : '';
  return `${spec.shapeKind}_${spec.dimensions.map((v) => v.toFixed(3)).join('_')}_${pathKey}_${paramsKey}_${attKey}`;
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
  lockCameraToFrame = true,
  restartNonce = 0,
  cameraShortcuts = DEFAULT_STUDIO_SHORTCUTS,
  showReferenceFrames = true,
  hiddenFrameIds = [],
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const propsRef = useRef({
    objects,
    overrides,
    slicePlane,
    selectedId,
    onSelectObject,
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
    lockCameraToFrame,
    restartNonce,
    cameraShortcuts,
    showReferenceFrames,
    hiddenFrameIds,
  });
  propsRef.current = {
    objects,
    overrides,
    slicePlane,
    selectedId,
    onSelectObject,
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
    lockCameraToFrame,
    restartNonce,
    cameraShortcuts,
    showReferenceFrames,
    hiddenFrameIds,
  };

  const cameraTargetAnimRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(7.5, 5.4, 8.2),
    target: new THREE.Vector3(0, 1.2, 0),
  });

  useEffect(() => {
    if (!cameraCommand) return;
    const { preset } = cameraCommand;
    const { slicePlane: sp, selectedId: selId, objects: objs, overrides: ovs } = propsRef.current;

    if (preset === 'iso') {
      cameraTargetAnimRef.current = {
        active: true,
        pos: new THREE.Vector3(7.6, 5.4, 8.2),
        target: new THREE.Vector3(0, 1.25, 0),
      };
    } else if (preset === 'front') {
      cameraTargetAnimRef.current = {
        active: true,
        pos: new THREE.Vector3(0, 1.8, 11.2),
        target: new THREE.Vector3(0, 1.25, 0),
      };
    } else if (preset === 'top') {
      cameraTargetAnimRef.current = {
        active: true,
        pos: new THREE.Vector3(0, 13.5, 0.01),
        target: new THREE.Vector3(0, 0, 0),
      };
    } else if (preset === 'side') {
      cameraTargetAnimRef.current = {
        active: true,
        pos: new THREE.Vector3(11.2, 1.8, 0),
        target: new THREE.Vector3(0, 1.25, 0),
      };
    } else if (preset === 'slice') {
      const basis = getPlaneBasis(sp);
      cameraTargetAnimRef.current = {
        active: true,
        pos: basis.origin.clone().addScaledVector(basis.n, 9.5),
        target: basis.origin.clone(),
      };
    } else if (preset === 'focus' && (selId || propsRef.current.editingObjectId)) {
      const targetId = propsRef.current.editingObjectId || selId;
      const found = objs.find((o) => o.id === targetId);
      if (found) {
        const evalObj = evaluateObjectAtTime(found, ovs[found.id], simTimeRef.current);
        const center = new THREE.Vector3(
          evalObj.position[0],
          evalObj.position[1] + (found.dimensions[1] * evalObj.scale[1]) * 0.45,
          evalObj.position[2]
        );
        cameraTargetAnimRef.current = {
          active: true,
          pos: center.clone().add(new THREE.Vector3(4.2, 2.8, 4.6)),
          target: center,
        };
      }
    }
  }, [cameraCommand, simTimeRef]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;

    const initW = Math.max(container.clientWidth, 320);
    const initH = Math.max(container.clientHeight, 240);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#060a14');
    scene.fog = new THREE.FogExp2('#060a14', 0.0014);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 4000);
    camera.position.set(7.6, 5.4, 8.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.25, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.enableRotate = Boolean(propsRef.current.allowDragRotate);
    controls.enablePan = true;
    controls.enableZoom = true;
    controls.minDistance = 0.5;
    controls.maxDistance = 1200;
    controls.maxPolarAngle = Math.PI * 0.96;

    // Frame-local camera & OrbitControls used when camera is fixed to a moving/rotating reference frame
    const localFrameCamera = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 4000);
    localFrameCamera.position.set(7.2, 4.9, 7.8);
    const localFrameControls = new OrbitControls(localFrameCamera, renderer.domElement);
    localFrameControls.target.set(0, 1.0, 0);
    localFrameControls.enableDamping = !isSoftwareGl;
    localFrameControls.dampingFactor = 0.065;
    localFrameControls.enableRotate = Boolean(propsRef.current.allowDragRotate);
    localFrameControls.enablePan = true;
    localFrameControls.enableZoom = true;
    localFrameControls.minDistance = 0.5;
    localFrameControls.maxDistance = 1200;
    localFrameControls.maxPolarAngle = Math.PI * 0.96;
    localFrameControls.enabled = false;

    controls.addEventListener('start', () => {
      cameraTargetAnimRef.current.active = false;
    });
    localFrameControls.addEventListener('start', () => {
      cameraTargetAnimRef.current.active = false;
    });

    const heldKeys = new Set<string>();
    const keyMods = { ctrl: false, alt: false, shift: false, meta: false };

    const syncModsFromEvent = (e: KeyboardEvent) => {
      keyMods.ctrl = e.ctrlKey;
      keyMods.alt = e.altKey;
      keyMods.shift = e.shiftKey;
      keyMods.meta = e.metaKey;
    };

    const isAnyCamShortcutMatched = (shortcuts: StudioShortcutMap): boolean => {
      const bindings = [
        shortcuts.cameraForward,
        shortcuts.cameraBackward,
        shortcuts.cameraLeft,
        shortcuts.cameraRight,
        shortcuts.cameraUp,
        shortcuts.cameraDown,
        shortcuts.cameraRotXCW,
        shortcuts.cameraRotXCCW,
        shortcuts.cameraRotYCW,
        shortcuts.cameraRotYCCW,
        shortcuts.cameraRotZCW,
        shortcuts.cameraRotZCCW,
      ];
      return bindings.some((combo) => matchesShortcutCombo(heldKeys, keyMods, combo));
    };

    const onWindowKeyDown = (e: KeyboardEvent) => {
      if (document.body?.dataset.recordingShortcut === '1') return;
      if (isEditableTarget(e.target)) return;
      syncModsFromEvent(e);
      const k = resolveKeyNameFromEvent(e);
      if (k) heldKeys.add(k);
      const shortcuts = propsRef.current.cameraShortcuts || DEFAULT_STUDIO_SHORTCUTS;
      if (isAnyCamShortcutMatched(shortcuts)) {
        e.preventDefault();
        cameraTargetAnimRef.current.active = false;
      }
    };

    const onWindowKeyUp = (e: KeyboardEvent) => {
      syncModsFromEvent(e);
      const k = resolveKeyNameFromEvent(e);
      if (k) heldKeys.delete(k);
    };

    const onWindowBlurOrHide = () => {
      heldKeys.clear();
      keyMods.ctrl = false;
      keyMods.alt = false;
      keyMods.shift = false;
      keyMods.meta = false;
    };

    window.addEventListener('keydown', onWindowKeyDown);
    window.addEventListener('keyup', onWindowKeyUp);
    window.addEventListener('blur', onWindowBlurOrHide);
    document.addEventListener('visibilitychange', onWindowBlurOrHide);

    const applyCameraKeyboardControls = (
      activeCam: THREE.PerspectiveCamera,
      activeCtrl: OrbitControls,
      dtSec: number,
      shortcuts: StudioShortcutMap
    ) => {
      if (heldKeys.size === 0) return;
      const moveFwd = matchesShortcutCombo(heldKeys, keyMods, shortcuts.cameraForward);
      const moveBwd = matchesShortcutCombo(heldKeys, keyMods, shortcuts.cameraBackward);
      const moveLeft = matchesShortcutCombo(heldKeys, keyMods, shortcuts.cameraLeft);
      const moveRight = matchesShortcutCombo(heldKeys, keyMods, shortcuts.cameraRight);
      const moveUp = matchesShortcutCombo(heldKeys, keyMods, shortcuts.cameraUp);
      const moveDown = matchesShortcutCombo(heldKeys, keyMods, shortcuts.cameraDown);

      const rotXCW = matchesShortcutCombo(heldKeys, keyMods, shortcuts.cameraRotXCW);
      const rotXCCW = matchesShortcutCombo(heldKeys, keyMods, shortcuts.cameraRotXCCW);
      const rotYCW = matchesShortcutCombo(heldKeys, keyMods, shortcuts.cameraRotYCW);
      const rotYCCW = matchesShortcutCombo(heldKeys, keyMods, shortcuts.cameraRotYCCW);
      const rotZCW = matchesShortcutCombo(heldKeys, keyMods, shortcuts.cameraRotZCW);
      const rotZCCW = matchesShortcutCombo(heldKeys, keyMods, shortcuts.cameraRotZCCW);

      const hasMove = moveFwd || moveBwd || moveLeft || moveRight || moveUp || moveDown;
      const hasRot = rotXCW || rotXCCW || rotYCW || rotYCCW || rotZCW || rotZCCW;
      if (!hasMove && !hasRot) return;

      const moveSpeed = 7.0 * dtSec;
      const rotSpeed = THREE.MathUtils.degToRad(75) * dtSec;

      _camForward.subVectors(activeCtrl.target, activeCam.position);
      const dist = _camForward.length();
      if (dist < 1e-4) _camForward.set(0, 0, -1);
      else _camForward.divideScalar(dist);

      _camRight.crossVectors(_camForward, activeCam.up);
      if (_camRight.lengthSq() < 1e-6) _camRight.set(1, 0, 0);
      else _camRight.normalize();

      _camUp.crossVectors(_camRight, _camForward).normalize();

      if (hasMove) {
        _scratchVec3.set(0, 0, 0);
        if (moveFwd) _scratchVec3.addScaledVector(_camForward, moveSpeed);
        if (moveBwd) _scratchVec3.addScaledVector(_camForward, -moveSpeed);
        if (moveRight) _scratchVec3.addScaledVector(_camRight, moveSpeed);
        if (moveLeft) _scratchVec3.addScaledVector(_camRight, -moveSpeed);
        if (moveUp) _scratchVec3.addScaledVector(_camUp, moveSpeed);
        if (moveDown) _scratchVec3.addScaledVector(_camUp, -moveSpeed);

        activeCam.position.add(_scratchVec3);
        activeCtrl.target.add(_scratchVec3);
      }

      if (hasRot) {
        _scratchVec3B.subVectors(activeCam.position, activeCtrl.target);

        if (rotXCW || rotXCCW) {
          const angle = (rotXCCW ? 1 : 0) * rotSpeed - (rotXCW ? 1 : 0) * rotSpeed;
          if (angle !== 0) {
            _camRotQuat.setFromAxisAngle(_camRight, angle);
            const candidate = _scratchVec3.copy(_scratchVec3B).applyQuaternion(_camRotQuat);
            const len = candidate.length();
            if (len > 1e-4 && Math.abs(candidate.y / len) < 0.985) {
              _scratchVec3B.copy(candidate);
            }
          }
        }

        if (rotYCW || rotYCCW) {
          const angle = (rotYCCW ? 1 : 0) * rotSpeed - (rotYCW ? 1 : 0) * rotSpeed;
          if (angle !== 0) {
            _camRotQuat.setFromAxisAngle(_camUp, angle);
            _scratchVec3B.applyQuaternion(_camRotQuat);
          }
        }

        if (rotZCW || rotZCCW) {
          const angle = (rotZCCW ? 1 : 0) * rotSpeed - (rotZCW ? 1 : 0) * rotSpeed;
          if (angle !== 0) {
            _camAxis.copy(_camForward).negate();
            _camRotQuat.setFromAxisAngle(_camAxis, angle);
            _scratchVec3B.applyQuaternion(_camRotQuat);
            activeCam.up.applyQuaternion(_camRotQuat).normalize();
          }
        }

        activeCam.position.copy(activeCtrl.target).add(_scratchVec3B);
      }
    };

    const hemiLight = new THREE.HemisphereLight('#8ec5fc', '#0b1220', 0.78);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff4e6', 2.25);
    keyLight.position.set(8.5, 13.5, 7.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 36;
    const dShadow = 9.5;
    keyLight.shadow.camera.left = -dShadow;
    keyLight.shadow.camera.right = dShadow;
    keyLight.shadow.camera.top = dShadow;
    keyLight.shadow.camera.bottom = -dShadow;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#38bdf8', 1.15);
    rimLight.position.set(-9, 6.5, -8.5);
    scene.add(rimLight);

    const floorMat = new THREE.MeshStandardMaterial({
      color: '#070d19',
      roughness: 0.88,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.02;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 11.5),
      new THREE.MeshBasicMaterial({
        map: getContactShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = -0.005;
    scene.add(contactShadow);

    const gridHelper = new THREE.GridHelper(320, 160, '#1e4268', '#0f213b');
    gridHelper.position.y = 0.002;
    (gridHelper.material as THREE.Material).transparent = true;
    (gridHelper.material as THREE.Material).opacity = 0.62;
    scene.add(gridHelper);

    const axesGroup = new THREE.Group();
    const makeAxis = (dir: THREE.Vector3, color: string, lineLen = 400, coneDist = 5.6) => {
      const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.58 });
      const geo = new THREE.BufferGeometry().setFromPoints([
        dir.clone().multiplyScalar(-lineLen),
        dir.clone().multiplyScalar(lineLen),
      ]);
      axesGroup.add(new THREE.Line(geo, mat));
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.34, 12),
        new THREE.MeshBasicMaterial({ color })
      );
      cone.position.copy(dir.clone().multiplyScalar(coneDist));
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      axesGroup.add(cone);
    };
    makeAxis(new THREE.Vector3(1, 0, 0), '#f43f5e', 400, 5.6);
    makeAxis(new THREE.Vector3(0, 1, 0), '#34d399', 400, 4.6);
    makeAxis(new THREE.Vector3(0, 0, 1), '#38bdf8', 400, 5.6);

    const originHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.22, 32),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
    );
    originHalo.rotation.x = -Math.PI / 2;
    originHalo.position.y = 0.015;
    axesGroup.add(originHalo);
    scene.add(axesGroup);

    const frameAxesGroup = new THREE.Group();
    scene.add(frameAxesGroup);
    const frameTriadMap = new Map<string, THREE.Group>();

    const activeClippingPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

    const slicePlaneGroup = new THREE.Group();
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const sliceTex = getSlicePlaneGridTexture(maxAniso);

    const sliceQuadGeo = new THREE.PlaneGeometry(1, 1);
    const sliceQuadMat = new THREE.MeshBasicMaterial({
      map: sliceTex,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const sliceQuad = new THREE.Mesh(sliceQuadGeo, sliceQuadMat);
    sliceQuad.renderOrder = 4;
    slicePlaneGroup.add(sliceQuad);

    const sliceBorderGeo = new THREE.EdgesGeometry(sliceQuadGeo);
    const sliceBorder = new THREE.LineSegments(
      sliceBorderGeo,
      new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.92 })
    );
    sliceBorder.renderOrder = 5;
    slicePlaneGroup.add(sliceBorder);

    const normalArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(0, 0, 0),
      1.35,
      0xf59e0b,
      0.24,
      0.14
    );
    slicePlaneGroup.add(normalArrow);
    scene.add(slicePlaneGroup);

    const sliceContoursGroup = new THREE.Group();
    scene.add(sliceContoursGroup);

    const customLineGroup = new THREE.Group();
    const linePts = [new THREE.Vector3(0, -6, 0), new THREE.Vector3(0, 6, 0)];
    const customLineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
    const customLineMat = new THREE.LineDashedMaterial({
      color: '#f59e0b',
      dashSize: 0.3,
      gapSize: 0.16,
      transparent: true,
      opacity: 0.95,
    });
    const customLineRod = new THREE.Line(customLineGeo, customLineMat);
    customLineRod.computeLineDistances();
    customLineGroup.add(customLineRod);

    const lineOriginSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 16, 16),
      new THREE.MeshBasicMaterial({ color: '#f59e0b' })
    );
    customLineGroup.add(lineOriginSphere);

    const lineDirCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.36, 12),
      new THREE.MeshBasicMaterial({ color: '#fbbf24' })
    );
    customLineGroup.add(lineDirCone);
    scene.add(customLineGroup);

    const selectionBoxGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
    const selectionBoxMesh = new THREE.LineSegments(
      selectionBoxGeo,
      new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.95 })
    );
    selectionBoxMesh.visible = false;
    selectionBoxMesh.renderOrder = 6;
    scene.add(selectionBoxMesh);

    const objectsRoot = new THREE.Group();
    scene.add(objectsRoot);

    const motionCurvesGroup = new THREE.Group();
    scene.add(motionCurvesGroup);
    const motionCurveRegistry = new Map<
      string,
      { group: THREE.Group; curveKey: string; marker: THREE.Mesh }
    >();

    const bumpMap = getBrushedBumpTexture(maxAniso);
    const meshRegistry = new Map<
      string,
      { group: THREE.Group; geoKey: string; matKey: string }
    >();

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 5) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(objectsRoot.children, true);
      if (hits.length > 0) {
        let cur: THREE.Object3D | null = hits[0].object;
        while (cur && cur.parent && cur.parent !== objectsRoot) {
          cur = cur.parent;
        }
        if (cur && typeof cur.userData.objectId === 'string') {
          propsRef.current.onSelectObject(cur.userData.objectId);
          return;
        }
      }
      propsRef.current.onSelectObject(null);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(container.clientWidth, 100);
      const h = Math.max(container.clientHeight, 100);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      localFrameCamera.aspect = w / h;
      localFrameCamera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    let lastNow = performance.now();
    let lastUiReport = 0;
    let lastContourRebuild = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    let prevCamLockActive = false;
    let prevCamLockFrameId: string | null = null;
    let prevRestartNonce = propsRef.current.restartNonce;

    function reconcileAndUpdate(dt: number, nowMs: number) {
      const {
        objects: specs,
        overrides: ovMap,
        slicePlane: sp,
        selectedId: selId,
        isPlaying: playing,
        timeSpeed: speed,
        onTimeTick: tickCb,
        zoomScale: zScale,
        editingObjectId: editId,
        showMotionCurves: showCurves,
        allowDragRotate: dragRot,
        solidifyGround: solidGround,
        activeViewFrame: viewFrame,
        allFrames: sceneFrames,
        lockCameraToFrame: lockCam,
        restartNonce: curRestartNonce,
        cameraShortcuts: camShortcuts,
        showReferenceFrames: showRefFrames,
        hiddenFrameIds: hiddenFrameList,
      } = propsRef.current;

      const isCamLockedToFrame = Boolean(lockCam && viewFrame);

      controls.enableRotate = Boolean(dragRot);
      localFrameControls.enableRotate = Boolean(dragRot);

      if (Boolean(floorMesh.userData.solidGround) !== Boolean(solidGround)) {
        floorMesh.userData.solidGround = Boolean(solidGround);
        if (solidGround) {
          floorMat.color.set('#0f1d34');
          floorMat.roughness = 0.62;
          floorMat.metalness = 0.18;
          (gridHelper.material as THREE.Material).opacity = 0.85;
          (contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.78;
        } else {
          floorMat.color.set('#070d19');
          floorMat.roughness = 0.88;
          floorMat.metalness = 0.1;
          (gridHelper.material as THREE.Material).opacity = 0.62;
          (contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.65;
        }
      }

      if (playing) {
        simTimeRef.current += dt * speed;
      }
      const simT = simTimeRef.current;

      if (tickCb && nowMs - lastUiReport > 90) {
        lastUiReport = nowMs;
        tickCb(simT);
      }

      const targetFov = THREE.MathUtils.clamp(42 / Math.max(0.4, zScale), 20, 72);
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 8, dt);
        camera.updateProjectionMatrix();
        localFrameCamera.fov = camera.fov;
        localFrameCamera.updateProjectionMatrix();
      }

      const restarted = curRestartNonce !== prevRestartNonce;
      if (restarted) {
        prevRestartNonce = curRestartNonce;
        camera.up.set(0, 1, 0);
        localFrameCamera.up.set(0, 1, 0);
      }

      if (isCamLockedToFrame && viewFrame) {
        const fs = evaluateReferenceFrameAtTime(viewFrame, simT);
        _scratchVec3C.set(fs.origin[0], fs.origin[1], fs.origin[2]);
        _scratchQuatB.copy(fs.quaternion).invert();

        if (!prevCamLockActive || prevCamLockFrameId !== viewFrame.id || restarted) {
          if (restarted || !prevCamLockActive || prevCamLockFrameId !== viewFrame.id) {
            if (restarted) {
              localFrameCamera.position.set(7.2, 4.9, 7.8);
              localFrameControls.target.set(0, 1.0, 0);
              localFrameCamera.up.set(0, 1, 0);
            } else {
              // Convert current camera vantage into frame-local coordinates so lock feels seamless
              localFrameCamera.position
                .copy(camera.position)
                .sub(_scratchVec3C)
                .applyQuaternion(_scratchQuatB);
              localFrameControls.target
                .copy(controls.target)
                .sub(_scratchVec3C)
                .applyQuaternion(_scratchQuatB);
              localFrameCamera.up
                .copy(camera.up)
                .applyQuaternion(_scratchQuatB)
                .normalize();
              if (localFrameCamera.position.distanceTo(localFrameControls.target) < 0.8) {
                localFrameCamera.position.set(7.2, 4.9, 7.8);
                localFrameControls.target.set(0, 1.0, 0);
                localFrameCamera.up.set(0, 1, 0);
              }
            }
          }
          localFrameCamera.lookAt(localFrameControls.target);
          localFrameControls.update();
          prevCamLockActive = true;
          prevCamLockFrameId = viewFrame.id;
        }

        controls.enabled = false;
        localFrameControls.enabled = true;

        if (cameraTargetAnimRef.current.active) {
          const lambda = 7.5;
          localFrameCamera.up.lerp(_scratchVec3.set(0, 1, 0), Math.min(1, lambda * dt)).normalize();
          localFrameCamera.position.x = THREE.MathUtils.damp(
            localFrameCamera.position.x,
            cameraTargetAnimRef.current.pos.x,
            lambda,
            dt
          );
          localFrameCamera.position.y = THREE.MathUtils.damp(
            localFrameCamera.position.y,
            cameraTargetAnimRef.current.pos.y,
            lambda,
            dt
          );
          localFrameCamera.position.z = THREE.MathUtils.damp(
            localFrameCamera.position.z,
            cameraTargetAnimRef.current.pos.z,
            lambda,
            dt
          );
          localFrameControls.target.x = THREE.MathUtils.damp(
            localFrameControls.target.x,
            cameraTargetAnimRef.current.target.x,
            lambda,
            dt
          );
          localFrameControls.target.y = THREE.MathUtils.damp(
            localFrameControls.target.y,
            cameraTargetAnimRef.current.target.y,
            lambda,
            dt
          );
          localFrameControls.target.z = THREE.MathUtils.damp(
            localFrameControls.target.z,
            cameraTargetAnimRef.current.target.z,
            lambda,
            dt
          );
          if (
            localFrameCamera.position.distanceTo(cameraTargetAnimRef.current.pos) < 0.04 &&
            localFrameControls.target.distanceTo(cameraTargetAnimRef.current.target) < 0.04
          ) {
            localFrameCamera.up.set(0, 1, 0);
            cameraTargetAnimRef.current.active = false;
          }
        }

        applyCameraKeyboardControls(
          localFrameCamera,
          localFrameControls,
          dt,
          camShortcuts || DEFAULT_STUDIO_SHORTCUTS
        );
        localFrameControls.update();
        camera.position.copy(localFrameCamera.position).applyQuaternion(fs.quaternion).add(_scratchVec3C);
        camera.quaternion.copy(fs.quaternion).multiply(localFrameCamera.quaternion);
        camera.up.copy(localFrameCamera.up).applyQuaternion(fs.quaternion).normalize();
      } else {
        if (prevCamLockActive) {
          if (prevCamLockFrameId) {
            const lastFrame = sceneFrames.find((f) => f.id === prevCamLockFrameId);
            if (lastFrame) {
              const fs = evaluateReferenceFrameAtTime(lastFrame, simT);
              controls.target
                .copy(localFrameControls.target)
                .applyQuaternion(fs.quaternion)
                .add(_scratchVec3C.set(fs.origin[0], fs.origin[1], fs.origin[2]));
              camera.up.copy(localFrameCamera.up).applyQuaternion(fs.quaternion).normalize();
            } else {
              camera.up.set(0, 1, 0);
            }
          } else {
            camera.up.set(0, 1, 0);
          }
          prevCamLockActive = false;
          prevCamLockFrameId = null;
        }
        localFrameControls.enabled = false;
        controls.enabled = true;

        if (cameraTargetAnimRef.current.active) {
          const lambda = 7.5;
          camera.up.lerp(_scratchVec3.set(0, 1, 0), Math.min(1, lambda * dt)).normalize();
          camera.position.x = THREE.MathUtils.damp(camera.position.x, cameraTargetAnimRef.current.pos.x, lambda, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, cameraTargetAnimRef.current.pos.y, lambda, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, cameraTargetAnimRef.current.pos.z, lambda, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, cameraTargetAnimRef.current.target.x, lambda, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, cameraTargetAnimRef.current.target.y, lambda, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, cameraTargetAnimRef.current.target.z, lambda, dt);
          if (
            camera.position.distanceTo(cameraTargetAnimRef.current.pos) < 0.04 &&
            controls.target.distanceTo(cameraTargetAnimRef.current.target) < 0.04
          ) {
            camera.up.set(0, 1, 0);
            cameraTargetAnimRef.current.active = false;
          }
        }
        applyCameraKeyboardControls(
          camera,
          controls,
          dt,
          camShortcuts || DEFAULT_STUDIO_SHORTCUTS
        );
        controls.update();
      }

      // Infinite work-area floor & grid snapping around active anchor
      const anchorX = isCamLockedToFrame ? camera.position.x : controls.target.x;
      const anchorZ = isCamLockedToFrame ? camera.position.z : controls.target.z;
      const snapX = Math.round(anchorX / 2) * 2;
      const snapZ = Math.round(anchorZ / 2) * 2;
      gridHelper.position.x = snapX;
      gridHelper.position.z = snapZ;
      floorMesh.position.x = anchorX;
      floorMesh.position.z = anchorZ;

      slicePlaneGroup.visible = sp.visible;
      slicePlaneGroup.position.set(sp.position[0], sp.position[1], sp.position[2]);
      _scratchQuat.set(sp.quaternion[0], sp.quaternion[1], sp.quaternion[2], sp.quaternion[3]).normalize();
      slicePlaneGroup.quaternion.copy(_scratchQuat);
      sliceQuad.scale.set(sp.planeSize, sp.planeSize, 1);
      sliceBorder.scale.set(sp.planeSize, sp.planeSize, 1);

      const basis = getPlaneBasis(sp);
      activeClippingPlane.setFromNormalAndCoplanarPoint(basis.n, basis.origin);
      const activeClips = sp.clipEnabled ? [activeClippingPlane] : [];

      customLineGroup.visible = sp.showLineAxis;
      if (sp.showLineAxis) {
        _scratchVec3.set(sp.lineDirection[0], sp.lineDirection[1], sp.lineDirection[2]);
        if (_scratchVec3.lengthSq() < 1e-6) _scratchVec3.set(0, 1, 0);
        else _scratchVec3.normalize();

        _scratchVec3B.set(sp.lineOrigin[0], sp.lineOrigin[1], sp.lineOrigin[2]);
        lineOriginSphere.position.copy(_scratchVec3B);

        const posAttr = customLineGeo.getAttribute('position') as THREE.BufferAttribute;
        posAttr.setXYZ(
          0,
          _scratchVec3B.x - _scratchVec3.x * 6.5,
          _scratchVec3B.y - _scratchVec3.y * 6.5,
          _scratchVec3B.z - _scratchVec3.z * 6.5
        );
        posAttr.setXYZ(
          1,
          _scratchVec3B.x + _scratchVec3.x * 6.5,
          _scratchVec3B.y + _scratchVec3.y * 6.5,
          _scratchVec3B.z + _scratchVec3.z * 6.5
        );
        posAttr.needsUpdate = true;
        customLineRod.computeLineDistances();

        lineDirCone.position
          .copy(_scratchVec3B)
          .addScaledVector(_scratchVec3, 3.4);
        lineDirCone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _scratchVec3);
      }

      // Render moving coordinate triads for visible/enabled reference frames in world space
      const framesVisibleMaster = showRefFrames !== false;
      const hiddenFrameSet = new Set(hiddenFrameList || []);
      frameAxesGroup.visible = framesVisibleMaster;
      const activeFrameIds = new Set<string>();
      const candidateFrames = viewFrame
        ? Array.from(new Map([...sceneFrames, viewFrame].map((rf) => [rf.id, rf])).values())
        : sceneFrames;
      const visibleFrames = framesVisibleMaster
        ? candidateFrames.filter((rf) => rf.visible !== false && !hiddenFrameSet.has(rf.id))
        : [];
      if (visibleFrames.length > 0) {
        for (const rf of visibleFrames) {
          activeFrameIds.add(rf.id);
          let triad = frameTriadMap.get(rf.id);
          if (!triad) {
            triad = new THREE.Group();
            const addF = (dir: THREE.Vector3, color: string) => {
              const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), dir.multiplyScalar(1.3)]);
              triad!.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 })));
            };
            addF(new THREE.Vector3(1, 0, 0), '#fb7185');
            addF(new THREE.Vector3(0, 1, 0), '#34d399');
            addF(new THREE.Vector3(0, 0, 1), '#38bdf8');
            const ring = new THREE.Mesh(
              new THREE.RingGeometry(0.18, 0.24, 24),
              new THREE.MeshBasicMaterial({ color: '#a78bfa', side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
            );
            ring.rotation.x = -Math.PI / 2;
            triad.add(ring);
            frameAxesGroup.add(triad);
            frameTriadMap.set(rf.id, triad);
          }
          const fs = evaluateReferenceFrameAtTime(rf, simT);
          triad.position.set(fs.origin[0], fs.origin[1], fs.origin[2]);
          triad.quaternion.copy(fs.quaternion);
        }
      }
      for (const [fid, triad] of frameTriadMap.entries()) {
        if (!activeFrameIds.has(fid)) {
          frameAxesGroup.remove(triad);
          disposeObject3DTree(triad);
          frameTriadMap.delete(fid);
        }
      }

      const visibleSpecs = editId ? specs.filter((s) => s.id === editId) : specs;
      const activeIds = new Set<string>();
      const evaluatedList = [];

      for (const spec of visibleSpecs) {
        activeIds.add(spec.id);
        const ev = evaluateObjectAtTime(spec, ovMap[spec.id], simT);
        evaluatedList.push(ev);

        const geoKey = getSpecGeometryKey(spec, ev.shapeParams);
        const matKey = `${ev.material.color}_${ev.material.metalness.toFixed(2)}_${ev.material.roughness.toFixed(2)}_${ev.material.opacity.toFixed(2)}_${ev.material.wireframe}_${ev.material.flatShading}_${ev.material.castShadow}_${ev.material.doubleSided}_${ev.material.transparent}_${ev.material.clearcoat.toFixed(2)}_${ev.material.emissive}_${ev.material.emissiveIntensity.toFixed(2)}_${sp.clipEnabled}`;

        let entry = meshRegistry.get(spec.id);
        if (!entry || entry.geoKey !== geoKey) {
          if (entry) {
            objectsRoot.remove(entry.group);
            disposeObject3DTree(entry.group);
          }
          const grp = buildProceduralStructureGroup(
            spec.shapeKind,
            spec.dimensions,
            ev.material,
            activeClips,
            bumpMap,
            spec.customPath,
            ev.shapeParams,
            spec.attachments
          );
          grp.userData.objectId = spec.id;
          objectsRoot.add(grp);
          entry = { group: grp, geoKey, matKey };
          meshRegistry.set(spec.id, entry);
        } else if (entry.matKey !== matKey) {
          updateGroupMaterials(entry.group, ev.material, activeClips);
          entry.matKey = matKey;
        }

        entry.group.visible = editId ? true : ev.visible;
        entry.group.position.set(ev.position[0], ev.position[1], ev.position[2]);
        _scratchEuler.set(
          THREE.MathUtils.degToRad(ev.rotation[0]),
          THREE.MathUtils.degToRad(ev.rotation[1]),
          THREE.MathUtils.degToRad(ev.rotation[2]),
          'XYZ'
        );
        entry.group.rotation.copy(_scratchEuler);
        entry.group.scale.set(ev.scale[0], ev.scale[1], ev.scale[2]);
        if (solidGround) {
          entry.group.updateMatrixWorld(true);
          _scratchBox.setFromObject(entry.group);
          if (!_scratchBox.isEmpty() && _scratchBox.min.y < 0) {
            entry.group.position.y += -_scratchBox.min.y;
          }
        }
      }

      for (const [id, entry] of meshRegistry.entries()) {
        if (!activeIds.has(id)) {
          objectsRoot.remove(entry.group);
          disposeObject3DTree(entry.group);
          meshRegistry.delete(id);
        }
      }

      const activeCurveIds = new Set<string>();
      for (let objIdx = 0; objIdx < evaluatedList.length; objIdx++) {
        const ev = evaluatedList[objIdx];
        const ov = ovMap[ev.id];
        const shouldShow =
          (editId ? true : ev.visible) &&
          (ev.motionTracks.length > 0 || Boolean(ev.spec.evalDynamicAtTime)) &&
          ((showCurves && ev.showMotionCurve) || ov?.showMotionCurve === true);

        if (!shouldShow) continue;

        activeCurveIds.add(ev.id);
        const curveColor = resolveMotionCurveColor(ev.spec, ov, objIdx);
        const isSel = ev.id === selId || ev.id === editId;
        const curveKey = JSON.stringify({
          bp: ev.spec.basePosition,
          dynSample: ev.spec.evalDynamicAtTime ? ev.spec.evalDynamicAtTime(1.5).position : null,
          d: ev.spec.dimensions,
          s: ev.scale,
          abs: ov?.absolutePosition,
          off: ov?.positionOffset,
          tr: ev.motionTracks,
          ts: ev.spec.timedSteps,
          ots: ov?.timedSteps,
          solid: Boolean(solidGround),
          c: curveColor,
          sel: isSel,
        });

        let cEntry = motionCurveRegistry.get(ev.id);
        if (!cEntry || cEntry.curveKey !== curveKey) {
          if (cEntry) {
            motionCurvesGroup.remove(cEntry.group);
            disposeObject3DTree(cEntry.group);
          }
          const sampled = sampleObjectMotionCurve3D(ev.spec, ov, evaluateObjectAtTime, 84);
          const grp = new THREE.Group();
          let marker: THREE.Mesh;

          if (sampled.points.length >= 2) {
            const pts3 = sampled.points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
            const geo = new THREE.BufferGeometry().setFromPoints(pts3);
            const mat = new THREE.LineDashedMaterial({
              color: curveColor,
              dashSize: 0.14,
              gapSize: 0.14,
              transparent: true,
              opacity: isSel ? 1.0 : 0.82,
            });
            const dottedLine = new THREE.Line(geo, mat);
            dottedLine.computeLineDistances();
            dottedLine.renderOrder = 5;
            grp.add(dottedLine);
          }

          marker = new THREE.Mesh(
            new THREE.SphereGeometry(isSel ? 0.095 : 0.065, 12, 12),
            new THREE.MeshBasicMaterial({ color: curveColor })
          );
          marker.renderOrder = 6;
          grp.add(marker);

          motionCurvesGroup.add(grp);
          cEntry = { group: grp, curveKey, marker };
          motionCurveRegistry.set(ev.id, cEntry);
        }

        const yOff = ev.spec.dimensions[1] * ev.scale[1] * 0.45;
        cEntry.marker.position.set(ev.position[0], ev.position[1] + yOff, ev.position[2]);
      }

      for (const [id, cEntry] of motionCurveRegistry.entries()) {
        if (!activeCurveIds.has(id)) {
          motionCurvesGroup.remove(cEntry.group);
          disposeObject3DTree(cEntry.group);
          motionCurveRegistry.delete(id);
        }
      }

      if (selId && meshRegistry.has(selId)) {
        const targetGrp = meshRegistry.get(selId)!.group;
        if (targetGrp.visible) {
          targetGrp.updateMatrixWorld(true);
          _scratchBox.setFromObject(targetGrp);
          if (!_scratchBox.isEmpty()) {
            _scratchBox.getSize(_scratchSize);
            _scratchBox.getCenter(_scratchCenter);
            selectionBoxMesh.position.copy(_scratchCenter);
            selectionBoxMesh.scale.set(
              Math.max(0.25, _scratchSize.x + 0.14),
              Math.max(0.25, _scratchSize.y + 0.14),
              Math.max(0.25, _scratchSize.z + 0.14)
            );
            selectionBoxMesh.visible = true;
          } else {
            selectionBoxMesh.visible = false;
          }
        } else {
          selectionBoxMesh.visible = false;
        }
      } else {
        selectionBoxMesh.visible = false;
      }

      if (sp.visible && nowMs - lastContourRebuild > 65) {
        lastContourRebuild = nowMs;
        while (sliceContoursGroup.children.length > 0) {
          const ch = sliceContoursGroup.children.pop()!;
          disposeObject3DTree(ch);
        }

        for (const ev of evaluatedList) {
          if (!ev.visible && !editId) continue;
          const sec = computeObjectSlice2D(ev, basis, sp.sliceTolerance);
          if (!sec.intersects || sec.polygonUV.length < 3) continue;

          const pts3d = sec.polygonUV.map(([u, v]) => {
            const wp = planeUVToWorld(u, v, basis, 0.015);
            return new THREE.Vector3(wp[0], wp[1], wp[2]);
          });
          pts3d.push(pts3d[0].clone());

          const geo = new THREE.BufferGeometry().setFromPoints(pts3d);
          const isSel = ev.id === selId || ev.id === editId;
          const line = new THREE.Line(
            geo,
            new THREE.LineBasicMaterial({
              color: isSel ? '#f59e0b' : '#38bdf8',
              transparent: true,
              opacity: isSel ? 1.0 : 0.85,
            })
          );
          line.renderOrder = 7;
          sliceContoursGroup.add(line);

          if (sec.innerPolygonUV && sec.innerPolygonUV.length >= 3) {
            const inner3d = sec.innerPolygonUV.map(([u, v]) => {
              const wp = planeUVToWorld(u, v, basis, 0.016);
              return new THREE.Vector3(wp[0], wp[1], wp[2]);
            });
            inner3d.push(inner3d[0].clone());
            const innerLine = new THREE.Line(
              new THREE.BufferGeometry().setFromPoints(inner3d),
              new THREE.LineBasicMaterial({
                color: isSel ? '#fde68a' : '#7dd3fc',
                transparent: true,
                opacity: 0.9,
              })
            );
            innerLine.renderOrder = 7;
            sliceContoursGroup.add(innerLine);
          }
        }
      } else if (!sp.visible && sliceContoursGroup.children.length > 0) {
        while (sliceContoursGroup.children.length > 0) {
          const ch = sliceContoursGroup.children.pop()!;
          disposeObject3DTree(ch);
        }
      }
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      reconcileAndUpdate(dt, now);
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onWindowKeyDown);
      window.removeEventListener('keyup', onWindowKeyUp);
      window.removeEventListener('blur', onWindowBlurOrHide);
      document.removeEventListener('visibilitychange', onWindowBlurOrHide);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      localFrameControls.dispose();

      for (const entry of meshRegistry.values()) {
        disposeObject3DTree(entry.group);
      }
      meshRegistry.clear();
      for (const cEntry of motionCurveRegistry.values()) {
        disposeObject3DTree(cEntry.group);
      }
      motionCurveRegistry.clear();
      while (sliceContoursGroup.children.length > 0) {
        disposeObject3DTree(sliceContoursGroup.children.pop()!);
      }
      disposeObject3DTree(axesGroup);
      disposeObject3DTree(frameAxesGroup);
      disposeObject3DTree(slicePlaneGroup);
      disposeObject3DTree(customLineGroup);
      selectionBoxGeo.dispose();
      floorMesh.geometry.dispose();
      floorMat.dispose();
      contactShadow.geometry.dispose();
      (contactShadow.material as THREE.Material).dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, [simTimeRef]);

  return (
    <div className="relative w-full h-full bg-[#060a14] overflow-hidden">
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#060a14]/95 text-slate-200 z-20">
          <div className="text-center space-y-2 max-w-xs px-4">
            <p className="text-sm font-semibold text-sky-400">WebGL Context Paused</p>
            <p className="text-xs text-slate-400">
              Your graphics driver reset the 3D viewport. Waiting for automatic recovery.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
