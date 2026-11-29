import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { evaluateObjectAtTime } from '../engine/blockInterpreter';
import {
  resolveMotionCurveColor,
  sampleObjectMotionCurve3D,
} from '../engine/motionEasing';
import {
  buildProceduralStructureGroup,
  disposeObject3DTree,
  getBrushedBumpTexture,
  getContactShadowTexture,
  getSlicePlaneGridTexture,
  updateGroupMaterials,
} from '../engine/proceduralGeometry';
import { computeObjectSlice2D, getPlaneBasis, planeUVToWorld } from '../engine/sliceMath';
import {
  CameraPreset,
  ObjectOverride,
  SceneObjectSpec,
  ShapeParams,
  SlicePlaneState,
} from '../types/studio';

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
}

// Pre-allocated scratch math objects (zero GC in per-frame render loop)
const _scratchVec3 = new THREE.Vector3();
const _scratchVec3B = new THREE.Vector3();
const _scratchQuat = new THREE.Quaternion();
const _scratchEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _scratchBox = new THREE.Box3();
const _scratchSize = new THREE.Vector3();
const _scratchCenter = new THREE.Vector3();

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
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Mutable refs so Three.js loop stays mounted & never tears down on React state updates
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

  // Handle camera preset commands smoothly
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

    // Renderer setup (Three.js r160+ studio PBR + software-WebGL guard)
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

    // WebGL context loss safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Scene & Horizon-matched Atmosphere
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#060a14');
    scene.fog = new THREE.FogExp2('#060a14', 0.022);

    // Mandatory Studio PBR Environment Map (RoomEnvironment + PMREMGenerator)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Camera & OrbitControls
    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 200);
    camera.position.set(7.6, 5.4, 8.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.25, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.minDistance = 2.2;
    controls.maxDistance = 38;
    controls.maxPolarAngle = Math.PI * 0.88;

    controls.addEventListener('start', () => {
      cameraTargetAnimRef.current.active = false;
    });

    // 3-Point Warm/Cool Studio Lighting Rig (<= 2 shadow casters)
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

    // Studio Floor, Contact Grounding Shadow & Blueprint Grid (polygonOffset prevents Z-fighting)
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#080e1c',
      roughness: 0.86,
      metalness: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const floorMesh = new THREE.Mesh(new THREE.CircleGeometry(28, 64), floorMat);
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

    const gridHelper = new THREE.GridHelper(24, 24, '#1e4268', '#0f213b');
    gridHelper.position.y = 0.002;
    (gridHelper.material as THREE.Material).transparent = true;
    (gridHelper.material as THREE.Material).opacity = 0.68;
    scene.add(gridHelper);

    // Blueprint 3D Coordinate Axes with Directional Cones (matching crisp CAD style)
    const axesGroup = new THREE.Group();
    const makeAxis = (dir: THREE.Vector3, color: string, len = 5.5) => {
      const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.72 });
      const geo = new THREE.BufferGeometry().setFromPoints([
        dir.clone().multiplyScalar(-len * 0.45),
        dir.clone().multiplyScalar(len),
      ]);
      axesGroup.add(new THREE.Line(geo, mat));
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.34, 12),
        new THREE.MeshBasicMaterial({ color })
      );
      cone.position.copy(dir.clone().multiplyScalar(len + 0.12));
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      axesGroup.add(cone);
    };
    makeAxis(new THREE.Vector3(1, 0, 0), '#f43f5e', 5.6); // +X
    makeAxis(new THREE.Vector3(0, 1, 0), '#34d399', 4.6); // +Y
    makeAxis(new THREE.Vector3(0, 0, 1), '#38bdf8', 5.6); // +Z
    // Subtle Origin Halo ring
    const originHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.22, 32),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
    );
    originHalo.rotation.x = -Math.PI / 2;
    originHalo.position.y = 0.015;
    axesGroup.add(originHalo);
    scene.add(axesGroup);

    // Active Clipping Plane (toggled via slicePlane.clipEnabled)
    const activeClippingPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

    // Translucent Movable Slice Plane Assembly in 3D Scene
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

    // Crisp rim outline around slice plane
    const sliceBorderGeo = new THREE.EdgesGeometry(sliceQuadGeo);
    const sliceBorder = new THREE.LineSegments(
      sliceBorderGeo,
      new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.92 })
    );
    sliceBorder.renderOrder = 5;
    slicePlaneGroup.add(sliceBorder);

    // Local Normal arrow on slice plane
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

    // Live Cross-Section Contour Overlay drawn directly on the 3D Slice Plane!
    const sliceContoursGroup = new THREE.Group();
    scene.add(sliceContoursGroup);

    // Custom Rotation Line Axis Visualization (Amber dashed rod + Origin sphere + Direction cone)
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

    // Selection highlight bounding bracket
    const selectionBoxGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
    const selectionBoxMesh = new THREE.LineSegments(
      selectionBoxGeo,
      new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.95 })
    );
    selectionBoxMesh.visible = false;
    selectionBoxMesh.renderOrder = 6;
    scene.add(selectionBoxMesh);

    // Dynamic Procedural Object Container
    const objectsRoot = new THREE.Group();
    scene.add(objectsRoot);

    // Separate per-object dotted motion curve container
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

    // Raycasting Click-to-Select in 3D Viewport
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 5) return; // Ignore orbit drags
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

    // ResizeObserver for crisp responsive sizing when right pane collapses/expands
    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(container.clientWidth, 100);
      const h = Math.max(container.clientHeight, 100);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Pre-warm shaders once on hardware GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Software-WebGL-safe render loop pacing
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
      } = propsRef.current;

      // Advance simulation time
      if (playing) {
        simTimeRef.current += dt * speed;
      }
      const simT = simTimeRef.current;

      if (tickCb && nowMs - lastUiReport > 90) {
        lastUiReport = nowMs;
        tickCb(simT);
      }

      // Apply camera FOV zoom adjustment gently
      const targetFov = THREE.MathUtils.clamp(42 / Math.max(0.4, zScale), 20, 72);
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 8, dt);
        camera.updateProjectionMatrix();
      }

      // Smooth damped camera preset transitions
      if (cameraTargetAnimRef.current.active) {
        const lambda = 7.5;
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
          cameraTargetAnimRef.current.active = false;
        }
      }

      // Update Translucent Slice Plane transform & clipping plane
      slicePlaneGroup.visible = sp.visible;
      slicePlaneGroup.position.set(sp.position[0], sp.position[1], sp.position[2]);
      _scratchQuat.set(sp.quaternion[0], sp.quaternion[1], sp.quaternion[2], sp.quaternion[3]).normalize();
      slicePlaneGroup.quaternion.copy(_scratchQuat);
      sliceQuad.scale.set(sp.planeSize, sp.planeSize, 1);
      sliceBorder.scale.set(sp.planeSize, sp.planeSize, 1);

      const basis = getPlaneBasis(sp);
      activeClippingPlane.setFromNormalAndCoplanarPoint(basis.n, basis.origin);
      const activeClips = sp.clipEnabled ? [activeClippingPlane] : [];

      // Update Custom Rotation Line visualization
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

      // Reconcile procedural objects with Three.js mesh registry
      // In isolated 3D Edit Mode, display ONLY the edited object!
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
      }

      // Dispose removed objects cleanly
      for (const [id, entry] of meshRegistry.entries()) {
        if (!activeIds.has(id)) {
          objectsRoot.remove(entry.group);
          disposeObject3DTree(entry.group);
          meshRegistry.delete(id);
        }
      }

      // Reconcile separate dotted 3D motion curves per object
      const activeCurveIds = new Set<string>();
      for (let objIdx = 0; objIdx < evaluatedList.length; objIdx++) {
        const ev = evaluatedList[objIdx];
        const ov = ovMap[ev.id];
        const shouldShow =
          (editId ? true : ev.visible) &&
          ev.motionTracks.length > 0 &&
          ((showCurves && ev.showMotionCurve) || ov?.showMotionCurve === true);

        if (!shouldShow) continue;

        activeCurveIds.add(ev.id);
        const curveColor = resolveMotionCurveColor(ev.spec, ov, objIdx);
        const isSel = ev.id === selId || ev.id === editId;
        const curveKey = JSON.stringify({
          bp: ev.spec.basePosition,
          d: ev.spec.dimensions,
          s: ev.scale,
          abs: ov?.absolutePosition,
          off: ov?.positionOffset,
          tr: ev.motionTracks,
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

        // Move glowing anchor dot smoothly along this object's live position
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

      // Selection bounding bracket around selected object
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

      // Periodically refresh crisp glowing cross-section contours directly on the 3D slice plane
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

          // Render inner cavity contour for hollow spheres, hollow cylinders, and rings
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
      controls.update();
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
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();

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
