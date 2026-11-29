import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Brush,
  Check,
  Crosshair,
  Grid,
  Layers,
  MousePointer2,
  PenLine,
  PenTool,
  Plus,
  RotateCcw,
  Shapes,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { evaluateObjectAtTime } from '../engine/blockInterpreter';
import {
  resolveMotionCurveColor,
  sampleObjectMotionCurve3D,
} from '../engine/motionEasing';
import {
  buildProceduralStructureGroup,
  disposeObject3DTree,
  getBrushedBumpTexture,
} from '../engine/proceduralGeometry';
import {
  getDefaultShapeParams,
  getDynamicShapeEquations,
} from '../engine/shapeEquations';
import {
  computeObjectSlice2D,
  getPlaneBasis,
  planeUVToWorld,
  SliceCrossSection2D,
  worldToPlaneUV,
} from '../engine/sliceMath';
import {
  ObjectEditAttachment,
  ObjectOverride,
  SceneObjectSpec,
  SHAPE_CATEGORIES,
  SHAPE_LABELS,
  ShapeKind,
  ShapeParams,
  SlicePlaneState,
  Vec2Tuple,
  Vec3Tuple,
} from '../types/studio';

type ToolMode2D = 'select' | 'draw_path' | 'ink_2d' | 'ink_3d' | 'stamp_shape';

interface ImprintPreset {
  id: string;
  label: string;
  subtitle: string;
  points: Vec2Tuple[];
  depth: number;
  color: string;
}

const IMPRINT_PRESETS: ImprintPreset[] = [
  {
    id: 'cylinder_lamina',
    label: 'Cylinder Transverse Lamina (Ø 3.0 m)',
    subtitle: 'Circular cross-section extruded along slice normal',
    points: Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      return [Number((Math.cos(a) * 1.5).toFixed(3)), Number((Math.sin(a) * 1.5).toFixed(3))] as Vec2Tuple;
    }),
    depth: 0.45,
    color: '#38bdf8',
  },
  {
    id: 'hex_flange',
    label: 'Hexagonal Structural Flange (2.6 m)',
    subtitle: '6-vertex regular architectural plate',
    points: Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      return [Number((Math.cos(a) * 1.3).toFixed(3)), Number((Math.sin(a) * 1.3).toFixed(3))] as Vec2Tuple;
    }),
    depth: 0.35,
    color: '#f59e0b',
  },
  {
    id: 'arch_rib',
    label: 'Parabolic Rib Section (2.4 × 2.0 m)',
    subtitle: 'Custom architectural arch profile',
    points: [
      [-1.2, -1.0],
      [-1.2, 0.2],
      [-0.85, 0.85],
      [0, 1.15],
      [0.85, 0.85],
      [1.2, 0.2],
      [1.2, -1.0],
      [0.65, -1.0],
      [0.55, 0.25],
      [0, 0.55],
      [-0.55, 0.25],
      [-0.65, -1.0],
    ],
    depth: 0.42,
    color: '#22d3ee',
  },
  {
    id: 'gear_star',
    label: '8-Point Kinetic Rotor (Ø 2.8 m)',
    subtitle: 'Star-toothed rotor contour',
    points: Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 === 0 ? 1.4 : 0.78;
      return [Number((Math.cos(a) * r).toFixed(3)), Number((Math.sin(a) * r).toFixed(3))] as Vec2Tuple;
    }),
    depth: 0.32,
    color: '#a78bfa',
  },
];

const STAMP_SHAPE_OPTIONS: { kind: ShapeKind; label: string }[] = [
  { kind: 'circular_lamina', label: '2D Circle Lamina' },
  { kind: 'ring', label: '2D Ring / Annulus' },
  { kind: 'rect_lamina', label: '2D Rectangle' },
  { kind: 'triangle_lamina', label: '2D Triangle' },
  { kind: 'polygon_lamina', label: '2D Polygon' },
  { kind: 'cube', label: '3D Cube' },
  { kind: 'sphere', label: '3D Sphere' },
  { kind: 'hollow_sphere', label: '3D Hollow Sphere' },
  { kind: 'cylinder', label: '3D Cylinder' },
  { kind: 'cone', label: '3D Cone' },
  { kind: 'torus', label: '3D Torus' },
];

interface OrthoSliceCanvas2DProps {
  objects: SceneObjectSpec[];
  overrides: Record<string, ObjectOverride>;
  slicePlane: SlicePlaneState;
  onUpdateSlicePlane: (patch: Partial<SlicePlaneState>) => void;
  selectedId: string | null;
  onSelectObject: (id: string | null) => void;
  simTime: number;
  onTranslateObjectInPlane: (objectId: string, deltaWorld: Vec3Tuple) => void;
  onRotateObjectAroundNormal: (objectId: string, deltaDeg: number) => void;
  onScaleObjectUniform: (objectId: string, scaleFactor: number) => void;
  onImprintPathTo3D: (name: string, pointsUV: Vec2Tuple[], extrudeDepth: number, color: string) => void;
  onUpdateCustomPathPoint: (objectId: string, pointIndex: number, newUV: Vec2Tuple) => void;
  editingObjectId: string | null;
  onAddAttachment: (objectId: string, attachment: ObjectEditAttachment) => void;
  onExitEditMode?: () => void;
  showMotionCurves?: boolean;
  compact?: boolean;
}

export const OrthoSliceCanvas2D: React.FC<OrthoSliceCanvas2DProps> = ({
  objects,
  overrides,
  slicePlane,
  onUpdateSlicePlane,
  selectedId,
  onSelectObject,
  simTime,
  onTranslateObjectInPlane,
  onRotateObjectAroundNormal,
  onScaleObjectUniform,
  onImprintPathTo3D,
  onUpdateCustomPathPoint,
  editingObjectId,
  onAddAttachment,
  onExitEditMode,
  showMotionCurves = false,
  compact = false,
}) => {
  const glContainerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const orthoCamRef = useRef<THREE.OrthographicCamera | null>(null);
  const raycasterRef = useRef(new THREE.Raycaster());

  const [viewSize, setViewSize] = useState({ w: 420, h: 320 });
  const [zoom, setZoom] = useState(1.0);
  const [panUV, setPanUV] = useState<Vec2Tuple>([0, 0]);
  const [toolMode, setToolMode] = useState<ToolMode2D>('select');
  const [draftPoints, setDraftPoints] = useState<Vec2Tuple[]>([]);
  const [activeInkUV, setActiveInkUV] = useState<Vec2Tuple[]>([]);
  const [inkColor, setInkColor] = useState('#f59e0b');
  const [inkTubeRadius, setInkTubeRadius] = useState(0.06);
  const [stampKind, setStampKind] = useState<ShapeKind>('sphere');
  const [stampSize, setStampSize] = useState(0.55);
  const [extrudeDepth, setExtrudeDepth] = useState(0.42);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(IMPRINT_PRESETS[0].id);
  const [cursorUV, setCursorUV] = useState<Vec2Tuple | null>(null);

  // Reset edit-only tools cleanly if user exits 3D Edit Mode
  useEffect(() => {
    if (!editingObjectId && (toolMode === 'ink_2d' || toolMode === 'ink_3d' || toolMode === 'stamp_shape')) {
      setToolMode('select');
      setActiveInkUV([]);
    }
  }, [editingObjectId, toolMode]);

  const dragStateRef = useRef<
    | null
    | { kind: 'move'; objectId: string; lastUV: Vec2Tuple }
    | { kind: 'rotate'; objectId: string; centerUV: Vec2Tuple; lastAngle: number }
    | { kind: 'scale'; objectId: string; centerUV: Vec2Tuple; lastDist: number }
    | { kind: 'vertex'; objectId: string; pointIndex: number }
    | { kind: 'pan'; lastClientX: number; lastClientY: number }
    | { kind: 'ink'; mode: 'ink_2d' | 'ink_3d'; pointsUV: Vec2Tuple[] }
  >(null);

  const basis = useMemo(() => getPlaneBasis(slicePlane), [slicePlane]);

  // Half-extent of the 2D orthographic frustum in world units
  const frustumHalfV = useMemo(() => (slicePlane.planeSize * 0.54) / zoom, [slicePlane.planeSize, zoom]);
  const aspect = Math.max(0.35, viewSize.w / Math.max(1, viewSize.h));
  const frustumHalfU = frustumHalfV * aspect;

  // Evaluate visible objects (isolated to editingObjectId when 3D Edit Mode is active!)
  const activeSpecs = useMemo(
    () => (editingObjectId ? objects.filter((o) => o.id === editingObjectId) : objects),
    [objects, editingObjectId]
  );

  const evaluatedObjects = useMemo(
    () => activeSpecs.map((spec) => evaluateObjectAtTime(spec, overrides[spec.id], simTime)),
    [activeSpecs, overrides, simTime]
  );

  const crossSections: SliceCrossSection2D[] = useMemo(() => {
    return evaluatedObjects
      .filter((ev) => editingObjectId !== null || ev.visible)
      .map((ev) => computeObjectSlice2D(ev, basis, slicePlane.sliceTolerance));
  }, [evaluatedObjects, basis, slicePlane.sliceTolerance, editingObjectId]);

  // Projected separate dotted motion curves per animated object
  const projectedMotionCurves = useMemo(() => {
    const out: { id: string; color: string; ptsUV: Vec2Tuple[]; isSel: boolean }[] = [];
    for (let idx = 0; idx < evaluatedObjects.length; idx++) {
      const ev = evaluatedObjects[idx];
      const ov = overrides[ev.id];
      const visible = editingObjectId !== null || ev.visible;
      const shouldShow =
        visible &&
        ev.motionTracks.length > 0 &&
        ((showMotionCurves && ev.showMotionCurve) || ov?.showMotionCurve === true);
      if (!shouldShow) continue;
      const sampled = sampleObjectMotionCurve3D(ev.spec, ov, evaluateObjectAtTime, 48);
      if (sampled.points.length < 2) continue;
      const ptsUV: Vec2Tuple[] = sampled.points.map((p) => {
        const uv = worldToPlaneUV(p, basis);
        return [uv.u, uv.v];
      });
      out.push({
        id: ev.id,
        color: resolveMotionCurveColor(ev.spec, ov, idx),
        ptsUV,
        isSel: ev.id === (editingObjectId || selectedId),
      });
    }
    return out;
  }, [evaluatedObjects, overrides, showMotionCurves, editingObjectId, selectedId, basis]);

  const activeFocusId = editingObjectId || selectedId;

  const selectedObject = useMemo(
    () => evaluatedObjects.find((e) => e.id === activeFocusId) || null,
    [evaluatedObjects, activeFocusId]
  );

  const selectedSection = useMemo(
    () => crossSections.find((s) => s.objectId === activeFocusId) || null,
    [crossSections, activeFocusId]
  );

  const liveEquationInfo = useMemo(() => {
    if (!selectedObject) return null;
    return getDynamicShapeEquations(
      selectedObject.spec.shapeKind,
      selectedObject.shapeParams,
      selectedObject.spec.dimensions,
      selectedObject.position,
      selectedObject.spec.customPath
    );
  }, [selectedObject]);

  // Helper: map a 2D slice plane point (u, v) into the target object's local 3D coordinate space
  const planeUVToObjectLocal3D = (
    u: number,
    v: number,
    targetEv: NonNullable<typeof selectedObject>
  ): Vec3Tuple => {
    const worldPt = planeUVToWorld(u, v, basis, 0);
    const objQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(
        THREE.MathUtils.degToRad(targetEv.rotation[0]),
        THREE.MathUtils.degToRad(targetEv.rotation[1]),
        THREE.MathUtils.degToRad(targetEv.rotation[2]),
        'XYZ'
      )
    );
    const localPt = new THREE.Vector3(worldPt[0], worldPt[1], worldPt[2])
      .sub(new THREE.Vector3(targetEv.position[0], targetEv.position[1], targetEv.position[2]))
      .applyQuaternion(objQuat.invert());
    const sx = Math.max(0.05, targetEv.scale[0]);
    const sy = Math.max(0.05, targetEv.scale[1]);
    const sz = Math.max(0.05, targetEv.scale[2]);
    return [
      Number((localPt.x / sx).toFixed(3)),
      Number((localPt.y / sy).toFixed(3)),
      Number((localPt.z / sz).toFixed(3)),
    ];
  };

  // Helper: project a local 3D point on an object onto the 2D slice plane (u, v)
  const objectLocal3DToPlaneUV = (
    localPt: Vec3Tuple,
    targetEv: NonNullable<typeof selectedObject>
  ): Vec2Tuple => {
    const objQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(
        THREE.MathUtils.degToRad(targetEv.rotation[0]),
        THREE.MathUtils.degToRad(targetEv.rotation[1]),
        THREE.MathUtils.degToRad(targetEv.rotation[2]),
        'XYZ'
      )
    );
    const worldVec = new THREE.Vector3(
      localPt[0] * targetEv.scale[0],
      localPt[1] * targetEv.scale[1],
      localPt[2] * targetEv.scale[2]
    )
      .applyQuaternion(objQuat)
      .add(new THREE.Vector3(targetEv.position[0], targetEv.position[1], targetEv.position[2]));
    const uv = worldToPlaneUV([worldVec.x, worldVec.y, worldVec.z], basis);
    return [uv.u, uv.v];
  };

  // Synchronized Three.js Orthographic Camera backdrop renderer aligned directly to the Slice Plane!
  const orthoSceneRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.OrthographicCamera;
    objectsGroup: THREE.Group;
    clipNear: THREE.Plane;
    clipFar: THREE.Plane;
    bumpMap: THREE.CanvasTexture;
    meshMap: Map<string, { group: THREE.Group; key: string }>;
  } | null>(null);

  useEffect(() => {
    const container = glContainerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
    renderer.setPixelRatio(1);
    renderer.localClippingEnabled = true;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const w = Math.max(container.clientWidth, 240);
    const h = Math.max(container.clientHeight, 200);
    renderer.setSize(w, h);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    setViewSize({ w, h });

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#07101e');
    scene.add(new THREE.HemisphereLight('#bae6fd', '#0f172a', 1.4));
    const dir = new THREE.DirectionalLight('#ffffff', 1.3);
    dir.position.set(5, 8, 10);
    scene.add(dir);

    const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.05, 80);
    orthoCamRef.current = camera;

    const objectsGroup = new THREE.Group();
    scene.add(objectsGroup);

    const clipNear = new THREE.Plane();
    const clipFar = new THREE.Plane();
    const bumpMap = getBrushedBumpTexture(2);

    orthoSceneRef.current = {
      renderer,
      scene,
      camera,
      objectsGroup,
      clipNear,
      clipFar,
      bumpMap,
      meshMap: new Map(),
    };

    const ro = new ResizeObserver(() => {
      const nw = Math.max(container.clientWidth, 160);
      const nh = Math.max(container.clientHeight, 140);
      renderer.setSize(nw, nh);
      setViewSize({ w: nw, h: nh });
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      if (orthoSceneRef.current) {
        for (const entry of orthoSceneRef.current.meshMap.values()) {
          disposeObject3DTree(entry.group);
        }
        orthoSceneRef.current.meshMap.clear();
        orthoSceneRef.current.renderer.dispose();
        orthoSceneRef.current = null;
      }
      orthoCamRef.current = null;
    };
  }, []);

  // Sync the 2D Orthographic Three.js Camera & Sliced Meshes whenever plane, zoom, pan, or objects update
  useEffect(() => {
    const ctx = orthoSceneRef.current;
    if (!ctx) return;

    const { renderer, scene, camera, objectsGroup, clipNear, clipFar, bumpMap, meshMap } = ctx;

    const camCenter = basis.origin
      .clone()
      .addScaledVector(basis.u, panUV[0])
      .addScaledVector(basis.v, panUV[1]);

    camera.position.copy(camCenter).addScaledVector(basis.n, 16);
    camera.up.copy(basis.v);
    camera.lookAt(camCenter);
    camera.left = -frustumHalfU;
    camera.right = frustumHalfU;
    camera.top = frustumHalfV;
    camera.bottom = -frustumHalfV;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    // Thin slab clipping around the slice plane so the orthographic camera shows the true physical slice
    const halfSlab = Math.max(0.35, slicePlane.sliceTolerance * 0.75);
    clipNear.setFromNormalAndCoplanarPoint(
      basis.n.clone().negate(),
      basis.origin.clone().addScaledVector(basis.n, halfSlab)
    );
    clipFar.setFromNormalAndCoplanarPoint(
      basis.n.clone(),
      basis.origin.clone().addScaledVector(basis.n, -halfSlab)
    );
    const slabClips = [clipNear, clipFar];

    const seen = new Set<string>();
    for (const ev of evaluatedObjects) {
      seen.add(ev.id);
      const cpKey = ev.spec.customPath
        ? ev.spec.customPath.points.map((p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(';')
        : '';
      const spKey = JSON.stringify(ev.shapeParams || {});
      const attKey = ev.spec.attachments && ev.spec.attachments.length > 0 ? JSON.stringify(ev.spec.attachments) : '';
      const key = `${ev.spec.shapeKind}_${ev.spec.dimensions.join('_')}_${ev.material.color}_${cpKey}_${spKey}_${attKey}`;

      let entry = meshMap.get(ev.id);
      if (!entry || entry.key !== key) {
        if (entry) {
          objectsGroup.remove(entry.group);
          disposeObject3DTree(entry.group);
        }
        const grp = buildProceduralStructureGroup(
          ev.spec.shapeKind,
          ev.spec.dimensions,
          { ...ev.material, opacity: Math.min(ev.material.opacity, 0.58), transparent: true, doubleSided: true },
          slabClips,
          bumpMap,
          ev.spec.customPath,
          ev.shapeParams,
          ev.spec.attachments
        );
        objectsGroup.add(grp);
        entry = { group: grp, key };
        meshMap.set(ev.id, entry);
      }

      entry.group.visible = editingObjectId ? true : ev.visible;
      entry.group.position.set(ev.position[0], ev.position[1], ev.position[2]);
      entry.group.rotation.set(
        THREE.MathUtils.degToRad(ev.rotation[0]),
        THREE.MathUtils.degToRad(ev.rotation[1]),
        THREE.MathUtils.degToRad(ev.rotation[2]),
        'XYZ'
      );
      entry.group.scale.set(ev.scale[0], ev.scale[1], ev.scale[2]);
    }

    for (const [id, entry] of meshMap.entries()) {
      if (!seen.has(id)) {
        objectsGroup.remove(entry.group);
        disposeObject3DTree(entry.group);
        meshMap.delete(id);
      }
    }

    renderer.render(scene, camera);
  }, [evaluatedObjects, basis, frustumHalfU, frustumHalfV, panUV, slicePlane.sliceTolerance, editingObjectId]);

  // Coordinate mapping between 2D SVG pixels <-> Plane (U, V) using Three.js Orthographic Raycaster
  const uvToScreen = (u: number, v: number): [number, number] => {
    const nx = (u - panUV[0]) / frustumHalfU;
    const ny = (v - panUV[1]) / frustumHalfV;
    return [(nx * 0.5 + 0.5) * viewSize.w, (-ny * 0.5 + 0.5) * viewSize.h];
  };

  const clientToPlaneUV = (clientX: number, clientY: number, snap = false): Vec2Tuple => {
    const svg = svgRef.current;
    if (!svg) return [0, 0];
    const rect = svg.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ndcY = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;

    let u = panUV[0] + ndcX * frustumHalfU;
    let v = panUV[1] + ndcY * frustumHalfV;

    if (orthoCamRef.current) {
      const raycaster = raycasterRef.current;
      raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), orthoCamRef.current);
      const hit = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(basis.threePlane, hit)) {
        const rel = hit.sub(basis.origin);
        u = rel.dot(basis.u);
        v = rel.dot(basis.v);
      }
    }

    if (snap && slicePlane.snapGrid && slicePlane.gridStep > 0) {
      const st = slicePlane.gridStep;
      u = Math.round(u / st) * st;
      v = Math.round(v / st) * st;
    }

    return [Number(u.toFixed(3)), Number(v.toFixed(3))];
  };

  // Build scaled shapeParams for Stamp 2D/3D tool
  const buildStampParams = (kind: ShapeKind, size: number): ShapeParams => {
    const base = getDefaultShapeParams(kind);
    const s = Math.max(0.15, size);
    switch (kind) {
      case 'cube':
        return { ...base, side: s };
      case 'sphere':
      case 'circular_lamina':
      case 'disc':
      case 'polygon_lamina':
        return { ...base, radius: s * 0.5 };
      case 'hollow_sphere':
      case 'ring':
        return { ...base, radius: s * 0.5, innerRadius: s * 0.28 };
      case 'cylinder':
      case 'cone':
        return { ...base, radius: s * 0.35, height: s };
      case 'torus':
        return { ...base, radius: s * 0.45, tubeRadius: s * 0.14 };
      case 'rect_lamina':
      case 'triangle_lamina':
        return { ...base, width: s, height: s * 0.8 };
      default:
        return { ...base, width: s, height: s, depth: s };
    }
  };

  // Pointer handlers for editing paths, drawing 2D/3D ink, stamping shapes, and transforming geometry
  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      dragStateRef.current = { kind: 'pan', lastClientX: e.clientX, lastClientY: e.clientY };
      (e.target as Element).setPointerCapture?.(e.pointerId);
      return;
    }

    // 3D Edit Mode: Freehand 2D Line Ink or 3D Cylindrical Ink
    if ((toolMode === 'ink_2d' || toolMode === 'ink_3d') && editingObjectId && selectedObject) {
      const pt = clientToPlaneUV(e.clientX, e.clientY, false);
      dragStateRef.current = { kind: 'ink', mode: toolMode, pointsUV: [pt] };
      setActiveInkUV([pt]);
      (e.target as Element).setPointerCapture?.(e.pointerId);
      return;
    }

    // 3D Edit Mode: Stamp 2D or 3D Shape onto the edited object at clicked slice coordinates
    if (toolMode === 'stamp_shape' && editingObjectId && selectedObject) {
      const pt = clientToPlaneUV(e.clientX, e.clientY, slicePlane.snapGrid);
      const localPos = planeUVToObjectLocal3D(pt[0], pt[1], selectedObject);

      // Compute relative rotation so stamped shape aligns with the current slice plane orientation
      const objQuat = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(
          THREE.MathUtils.degToRad(selectedObject.rotation[0]),
          THREE.MathUtils.degToRad(selectedObject.rotation[1]),
          THREE.MathUtils.degToRad(selectedObject.rotation[2]),
          'XYZ'
        )
      );
      const planeQuat = new THREE.Quaternion(
        slicePlane.quaternion[0],
        slicePlane.quaternion[1],
        slicePlane.quaternion[2],
        slicePlane.quaternion[3]
      ).normalize();
      const relQuat = objQuat.clone().invert().multiply(planeQuat);
      const relEuler = new THREE.Euler().setFromQuaternion(relQuat, 'XYZ');

      const is2D = SHAPE_CATEGORIES[stampKind] === 'lamina2d';
      const att: ObjectEditAttachment = {
        id: `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        kind: is2D ? 'shape_2d' : 'shape_3d',
        label: `${SHAPE_LABELS[stampKind]} (${stampSize.toFixed(2)}m)`,
        color: inkColor,
        shapeKind: stampKind,
        shapeParams: buildStampParams(stampKind, stampSize),
        localPosition: localPos,
        localRotation: [
          Number(THREE.MathUtils.radToDeg(relEuler.x).toFixed(1)),
          Number(THREE.MathUtils.radToDeg(relEuler.y).toFixed(1)),
          Number(THREE.MathUtils.radToDeg(relEuler.z).toFixed(1)),
        ],
      };
      onAddAttachment(editingObjectId, att);
      return;
    }

    if (toolMode === 'draw_path') {
      const pt = clientToPlaneUV(e.clientX, e.clientY, true);
      if (draftPoints.length >= 3) {
        const first = draftPoints[0];
        if (Math.hypot(pt[0] - first[0], pt[1] - first[1]) < 0.32 / zoom) {
          onImprintPathTo3D('Custom 2D Slice Path', draftPoints, extrudeDepth, '#38bdf8');
          setDraftPoints([]);
          setToolMode('select');
          return;
        }
      }
      setDraftPoints((prev) => [...prev, pt]);
      return;
    }

    if (e.target === svgRef.current && !editingObjectId) {
      onSelectObject(null);
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const uv = clientToPlaneUV(e.clientX, e.clientY, toolMode === 'draw_path' || toolMode === 'stamp_shape');
    setCursorUV(uv);

    const drag = dragStateRef.current;
    if (!drag) return;

    if (drag.kind === 'ink') {
      const pt = clientToPlaneUV(e.clientX, e.clientY, false);
      const last = drag.pointsUV[drag.pointsUV.length - 1];
      if (!last || Math.hypot(pt[0] - last[0], pt[1] - last[1]) >= 0.06 / Math.max(0.5, zoom)) {
        drag.pointsUV.push(pt);
        setActiveInkUV([...drag.pointsUV]);
      }
      return;
    }

    if (drag.kind === 'pan') {
      const dxPx = e.clientX - drag.lastClientX;
      const dyPx = e.clientY - drag.lastClientY;
      drag.lastClientX = e.clientX;
      drag.lastClientY = e.clientY;
      setPanUV(([pu, pv]) => [
        pu - (dxPx / Math.max(1, viewSize.w)) * frustumHalfU * 2,
        pv + (dyPx / Math.max(1, viewSize.h)) * frustumHalfV * 2,
      ]);
      return;
    }

    if (drag.kind === 'move') {
      const curUV = clientToPlaneUV(e.clientX, e.clientY, slicePlane.snapGrid);
      const du = curUV[0] - drag.lastUV[0];
      const dv = curUV[1] - drag.lastUV[1];
      if (Math.abs(du) > 1e-4 || Math.abs(dv) > 1e-4) {
        const deltaWorld = basis.u
          .clone()
          .multiplyScalar(du)
          .addScaledVector(basis.v, dv);
        onTranslateObjectInPlane(drag.objectId, [deltaWorld.x, deltaWorld.y, deltaWorld.z]);
        drag.lastUV = curUV;
      }
      return;
    }

    if (drag.kind === 'rotate') {
      const curUV = clientToPlaneUV(e.clientX, e.clientY, false);
      const ang = Math.atan2(curUV[1] - drag.centerUV[1], curUV[0] - drag.centerUV[0]);
      let deltaRad = ang - drag.lastAngle;
      if (deltaRad > Math.PI) deltaRad -= Math.PI * 2;
      if (deltaRad < -Math.PI) deltaRad += Math.PI * 2;
      const deltaDeg = THREE.MathUtils.radToDeg(deltaRad);
      if (Math.abs(deltaDeg) > 0.2) {
        onRotateObjectAroundNormal(drag.objectId, deltaDeg);
        drag.lastAngle = ang;
      }
      return;
    }

    if (drag.kind === 'scale') {
      const curUV = clientToPlaneUV(e.clientX, e.clientY, false);
      const dist = Math.max(0.15, Math.hypot(curUV[0] - drag.centerUV[0], curUV[1] - drag.centerUV[1]));
      const ratio = dist / Math.max(0.15, drag.lastDist);
      if (Math.abs(ratio - 1) > 0.01) {
        onScaleObjectUniform(drag.objectId, ratio);
        drag.lastDist = dist;
      }
      return;
    }

    if (drag.kind === 'vertex') {
      const curUV = clientToPlaneUV(e.clientX, e.clientY, slicePlane.snapGrid);
      const targetObj = objects.find((o) => o.id === drag.objectId);
      if (targetObj && targetObj.customPath) {
        const ev = evaluatedObjects.find((x) => x.id === drag.objectId);
        if (ev) {
          const localPt = planeUVToObjectLocal3D(curUV[0], curUV[1], ev);
          onUpdateCustomPathPoint(drag.objectId, drag.pointIndex, [localPt[0], localPt[1]]);
        }
      }
    }
  };

  const commitActiveInk = () => {
    const drag = dragStateRef.current;
    if (drag && drag.kind === 'ink' && editingObjectId && selectedObject) {
      if (drag.pointsUV.length >= 2) {
        const points3D = drag.pointsUV.map(([u, v]) => planeUVToObjectLocal3D(u, v, selectedObject));
        const att: ObjectEditAttachment = {
          id: `ink_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          kind: drag.mode,
          label: drag.mode === 'ink_2d' ? '2D Line Ink' : `3D Cylindrical Ink (r=${inkTubeRadius.toFixed(2)}m)`,
          color: inkColor,
          points3D,
          tubeRadius: drag.mode === 'ink_3d' ? inkTubeRadius : undefined,
        };
        onAddAttachment(editingObjectId, att);
      }
      setActiveInkUV([]);
    }
    dragStateRef.current = null;
  };

  // Compute blueprint grid lines in SVG coordinates
  const gridLines = useMemo(() => {
    const step = zoom > 1.8 ? 0.5 : 1.0;
    const minU = Math.floor((panUV[0] - frustumHalfU) / step) * step;
    const maxU = Math.ceil((panUV[0] + frustumHalfU) / step) * step;
    const minV = Math.floor((panUV[1] - frustumHalfV) / step) * step;
    const maxV = Math.ceil((panUV[1] + frustumHalfV) / step) * step;

    const verticals: { x: number; major: boolean; val: number }[] = [];
    for (let u = minU; u <= maxU + 1e-4; u += step) {
      const [sx] = uvToScreen(u, 0);
      verticals.push({ x: sx, major: Math.abs(u) < 1e-4, val: u });
    }
    const horizontals: { y: number; major: boolean; val: number }[] = [];
    for (let v = minV; v <= maxV + 1e-4; v += step) {
      const [, sy] = uvToScreen(0, v);
      horizontals.push({ y: sy, major: Math.abs(v) < 1e-4, val: v });
    }
    return { verticals, horizontals };
  }, [panUV, frustumHalfU, frustumHalfV, zoom, viewSize]);

  const activePreset = IMPRINT_PRESETS.find((p) => p.id === selectedPresetId) || IMPRINT_PRESETS[0];

  const handleBakePreset = () => {
    onImprintPathTo3D(activePreset.label.split('(')[0].trim(), activePreset.points, extrudeDepth, activePreset.color);
  };

  const handleCommitDraft = () => {
    if (draftPoints.length < 3) return;
    onImprintPathTo3D('2D Slice Extrusion', draftPoints, extrudeDepth, '#38bdf8');
    setDraftPoints([]);
    setToolMode('select');
  };

  // Build SVG path string supporting optional hollow inner ring via evenodd fill rule
  const buildSectionPathD = (outer: Vec2Tuple[], inner?: Vec2Tuple[]): string => {
    const toLoop = (pts: Vec2Tuple[]) =>
      pts
        .map(([u, v], idx) => {
          const [sx, sy] = uvToScreen(u, v);
          return `${idx === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
        })
        .join(' ') + ' Z';
    if (inner && inner.length >= 3) {
      return `${toLoop(outer)} ${toLoop(inner)}`;
    }
    return toLoop(outer);
  };

  const intersectingCount = crossSections.filter((s) => s.intersects).length;

  return (
    <div className="flex flex-col h-full gap-2 text-slate-200 select-none">
      {/* Header & Mode Controls */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-xs font-semibold text-sky-300 truncate">
            {editingObjectId && selectedObject
              ? `3D Edit Slice · ${selectedObject.spec.name}`
              : '2D Orthographic Slice Canvas'}
          </h3>
          <p className="text-[11px] text-slate-400 truncate">
            {editingObjectId
              ? 'Draw 2D line ink, 3D cylindrical ink, or stamp 2D/3D shapes onto this cross-section'
              : 'Drag cross-sections or edit 2D path vertices to update 3D geometry live'}
          </p>
        </div>
        {editingObjectId && onExitEditMode ? (
          <button
            type="button"
            onClick={onExitEditMode}
            className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Check className="w-3.5 h-3.5" />
            Done
          </button>
        ) : (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setToolMode('select')}
              className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${
                toolMode === 'select'
                  ? 'bg-sky-600 text-white'
                  : 'bg-[#10192b] text-slate-300 hover:bg-[#17233b] border border-sky-500/20'
              }`}
              title="Select, move, rotate, or drag vertices on 2D slice"
            >
              <MousePointer2 className="w-3 h-3" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => {
                setToolMode(toolMode === 'draw_path' ? 'select' : 'draw_path');
                setDraftPoints([]);
              }}
              className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${
                toolMode === 'draw_path'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#10192b] text-slate-300 hover:bg-[#17233b] border border-sky-500/20'
              }`}
              title="Click points on 2D canvas to sketch a new 3D extruded shape"
            >
              <PenTool className="w-3 h-3" />
              Sketch
            </button>
          </div>
        )}
      </div>

      {/* Isolated 3D Edit Mode Toolkit (Ink 2D Line, Ink 3D Cylinder, Stamp 2D/3D Shapes) */}
      {editingObjectId && selectedObject ? (
        <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/35 space-y-2">
          <div className="flex items-center gap-1 flex-wrap">
            {(
              [
                { id: 'select', label: 'Move', icon: MousePointer2 },
                { id: 'ink_2d', label: 'Ink 2D (Line)', icon: PenLine },
                { id: 'ink_3d', label: 'Ink 3D (Tube)', icon: Brush },
                { id: 'stamp_shape', label: 'Add 2D/3D', icon: Shapes },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = toolMode === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setToolMode(t.id)}
                  className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-[#0b1322] text-slate-200 hover:bg-[#16233b] border border-sky-500/20'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  {t.label}
                </button>
              );
            })}

            <input
              type="color"
              value={inkColor}
              onChange={(e) => setInkColor(e.target.value)}
              className="w-6 h-6 rounded cursor-pointer bg-transparent border border-white/25 ml-auto"
              title="Ink / Stamped Shape Color"
            />
          </div>

          {toolMode === 'ink_3d' && (
            <div className="flex items-center gap-2 text-[11px]">
              <span className="text-amber-200 whitespace-nowrap">Cylinder Ink Radius</span>
              <input
                type="range"
                min={0.02}
                max={0.25}
                step={0.01}
                value={inkTubeRadius}
                onChange={(e) => setInkTubeRadius(parseFloat(e.target.value))}
                className="cad-slider amber flex-1"
              />
              <span className="font-mono-tabular text-amber-300 w-11 text-right">
                {inkTubeRadius.toFixed(2)}m
              </span>
            </div>
          )}

          {toolMode === 'stamp_shape' && (
            <div className="flex items-center gap-2 text-[11px]">
              <select
                value={stampKind}
                onChange={(e) => setStampKind(e.target.value as ShapeKind)}
                className="flex-1 min-w-0 bg-[#0b1322] border border-amber-500/30 rounded px-2 py-1 text-[11px] text-slate-100"
              >
                {STAMP_SHAPE_OPTIONS.map((opt) => (
                  <option key={opt.kind} value={opt.kind}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <span className="text-slate-300 whitespace-nowrap">Size</span>
              <input
                type="range"
                min={0.2}
                max={2.2}
                step={0.05}
                value={stampSize}
                onChange={(e) => setStampSize(parseFloat(e.target.value))}
                className="cad-slider amber w-16"
              />
              <span className="font-mono-tabular text-amber-300 w-10 text-right">
                {stampSize.toFixed(2)}m
              </span>
            </div>
          )}

          {(toolMode === 'ink_2d' || toolMode === 'ink_3d') && (
            <div className="text-[10px] text-amber-200/85">
              Drag directly across the cross-section below to draw{' '}
              {toolMode === 'ink_2d' ? 'a crisp 2D vector line' : 'a 3D cylindrical tube stroke'}.
            </div>
          )}
          {toolMode === 'stamp_shape' && (
            <div className="text-[10px] text-amber-200/85">
              Click anywhere on the cross-section below to attach a {SHAPE_LABELS[stampKind]} to this object.
            </div>
          )}
        </div>
      ) : (
        /* Normal mode: Geometric Shape Imprint Preset Bar */
        !compact && (
          <div className="flex items-center gap-1.5">
            <select
              value={selectedPresetId}
              onChange={(e) => setSelectedPresetId(e.target.value)}
              className="flex-1 min-w-0 bg-[#0b1322] border border-sky-500/25 rounded-md px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-400"
            >
              {IMPRINT_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleBakePreset}
              className="px-2.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
              title="Imprint selected 2D geometric shape onto the current 3D slice plane"
            >
              <Layers className="w-3.5 h-3.5" />
              Imprint 3D
            </button>
          </div>
        )
      )}

      {/* Main Synchronized 2D Orthographic WebGL + Interactive SVG CAD Canvas */}
      <div className="relative flex-1 min-h-[240px] rounded-lg border border-sky-500/25 bg-[#07101e] overflow-hidden">
        {/* Live Three.js Orthographic Camera WebGL layer */}
        <div ref={glContainerRef} className="absolute inset-0 pointer-events-none opacity-75" />

        {/* Interactive Blueprint Grid, Cross-Sections, Attachments & Direct-Manipulation Handles */}
        <svg
          ref={svgRef}
          className={`absolute inset-0 w-full h-full ${
            toolMode === 'select' ? 'cursor-default' : 'cursor-crosshair'
          }`}
          onPointerDown={handleSvgPointerDown}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={commitActiveInk}
          onPointerLeave={() => {
            setCursorUV(null);
            commitActiveInk();
          }}
        >
          <defs>
            <pattern id="sliceHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(56,189,248,0.28)" strokeWidth="1.5" />
            </pattern>
            <pattern id="sliceHatchSel" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="7" stroke="rgba(245,158,11,0.42)" strokeWidth="1.5" />
            </pattern>
          </defs>

          {/* Blueprint Grid Lines */}
          {gridLines.verticals.map((g, idx) => (
            <line
              key={`v_${idx}`}
              x1={g.x}
              y1={0}
              x2={g.x}
              y2={viewSize.h}
              stroke={g.major ? 'rgba(56,189,248,0.5)' : 'rgba(56,189,248,0.12)'}
              strokeWidth={g.major ? 1.4 : 1}
            />
          ))}
          {gridLines.horizontals.map((g, idx) => (
            <line
              key={`h_${idx}`}
              x1={0}
              y1={g.y}
              x2={viewSize.w}
              y2={g.y}
              stroke={g.major ? 'rgba(52,211,153,0.5)' : 'rgba(56,189,248,0.12)'}
              strokeWidth={g.major ? 1.4 : 1}
            />
          ))}

          {/* Separate Per-Object Dotted Motion Curves Projected on 2D Slice Plane */}
          {projectedMotionCurves.map((mc) => (
            <polyline
              key={`mc_${mc.id}`}
              points={mc.ptsUV
                .map(([u, v]) => {
                  const [sx, sy] = uvToScreen(u, v);
                  return `${sx.toFixed(1)},${sy.toFixed(1)}`;
                })
                .join(' ')}
              fill="none"
              stroke={mc.color}
              strokeWidth={mc.isSel ? 2.1 : 1.4}
              strokeDasharray="3 4"
              strokeLinecap="round"
              opacity={mc.isSel ? 0.95 : 0.72}
              pointerEvents="none"
            />
          ))}

          {/* Cross-Section Polygons & Hollow Annuli from Live 3D Geometry */}
          {crossSections.map((sec) => {
            if (!sec.intersects && !slicePlane.showNearbyProjections && !editingObjectId) return null;
            if (sec.polygonUV.length < 3) return null;

            const isSel = sec.objectId === activeFocusId;
            const pathD = buildSectionPathD(sec.polygonUV, sec.innerPolygonUV);
            const [cx, cy] = uvToScreen(sec.centerUV[0], sec.centerUV[1]);

            return (
              <g key={sec.objectId}>
                <path
                  d={pathD}
                  fillRule="evenodd"
                  fill={
                    sec.intersects
                      ? isSel
                        ? 'url(#sliceHatchSel)'
                        : 'url(#sliceHatch)'
                      : 'rgba(56,189,248,0.03)'
                  }
                  stroke={isSel ? '#f59e0b' : sec.intersects ? '#38bdf8' : 'rgba(148,163,184,0.32)'}
                  strokeWidth={isSel ? 2.2 : sec.intersects ? 1.6 : 1}
                  strokeDasharray={sec.intersects ? undefined : '4 4'}
                  className={toolMode === 'select' ? 'cursor-move' : ''}
                  onPointerDown={(e) => {
                    if (toolMode !== 'select') return;
                    e.stopPropagation();
                    onSelectObject(sec.objectId);
                    const startUV = clientToPlaneUV(e.clientX, e.clientY, slicePlane.snapGrid);
                    dragStateRef.current = { kind: 'move', objectId: sec.objectId, lastUV: startUV };
                    (e.target as Element).setPointerCapture?.(e.pointerId);
                  }}
                />

                {/* Blueprint Dimension Annotation on Selected Cross-Section */}
                {isSel && (
                  <g pointerEvents="none">
                    <line
                      x1={cx - 32}
                      y1={cy}
                      x2={cx + 32}
                      y2={cy}
                      stroke="#f59e0b"
                      strokeWidth="1.2"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={cx}
                      y={cy - 7}
                      textAnchor="middle"
                      fill="#fbbf24"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="600"
                    >
                      {`${sec.spanU.toFixed(2)} × ${sec.spanV.toFixed(2)} m`}
                    </text>
                  </g>
                )}

                {/* Direct-Manipulation Handles for Selected Object */}
                {isSel && toolMode === 'select' && (() => {
                  const handleRadiusPx = Math.max(
                    36,
                    Math.min(72, (sec.spanV / (frustumHalfV * 2)) * viewSize.h * 0.55 + 22)
                  );
                  const rotX = cx;
                  const rotY = cy - handleRadiusPx;
                  const scaleX = cx + handleRadiusPx * 0.78;
                  const scaleY = cy + handleRadiusPx * 0.78;

                  return (
                    <g>
                      <circle cx={cx} cy={cy} r={3.5} fill="#f59e0b" pointerEvents="none" />
                      <line x1={cx} y1={cy} x2={rotX} y2={rotY} stroke="#f59e0b" strokeWidth={1.2} strokeDasharray="2 2" />
                      <circle
                        cx={rotX}
                        cy={rotY}
                        r={6.5}
                        fill="#0f172a"
                        stroke="#f59e0b"
                        strokeWidth={2}
                        className="cursor-grab active:cursor-grabbing"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          const uv = clientToPlaneUV(e.clientX, e.clientY, false);
                          dragStateRef.current = {
                            kind: 'rotate',
                            objectId: sec.objectId,
                            centerUV: sec.centerUV,
                            lastAngle: Math.atan2(uv[1] - sec.centerUV[1], uv[0] - sec.centerUV[0]),
                          };
                          (e.target as Element).setPointerCapture?.(e.pointerId);
                        }}
                      />
                      <rect
                        x={scaleX - 5}
                        y={scaleY - 5}
                        width={10}
                        height={10}
                        rx={2}
                        fill="#0f172a"
                        stroke="#38bdf8"
                        strokeWidth={2}
                        className="cursor-nwse-resize"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          const uv = clientToPlaneUV(e.clientX, e.clientY, false);
                          dragStateRef.current = {
                            kind: 'scale',
                            objectId: sec.objectId,
                            centerUV: sec.centerUV,
                            lastDist: Math.max(0.15, Math.hypot(uv[0] - sec.centerUV[0], uv[1] - sec.centerUV[1])),
                          };
                          (e.target as Element).setPointerCapture?.(e.pointerId);
                        }}
                      />
                      {sec.isCustomPath &&
                        sec.polygonUV.map(([vu, vv], pIdx) => {
                          const [vx, vy] = uvToScreen(vu, vv);
                          return (
                            <circle
                              key={`vtx_${pIdx}`}
                              cx={vx}
                              cy={vy}
                              r={5}
                              fill="#38bdf8"
                              stroke="#060a14"
                              strokeWidth={1.8}
                              className="cursor-pointer"
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                dragStateRef.current = {
                                  kind: 'vertex',
                                  objectId: sec.objectId,
                                  pointIndex: pIdx,
                                };
                                (e.target as Element).setPointerCapture?.(e.pointerId);
                              }}
                            />
                          );
                        })}
                    </g>
                  );
                })()}
              </g>
            );
          })}

          {/* Existing 2D Line Ink & 3D Cylindrical Ink Attachments Projected onto 2D Slice */}
          {selectedObject &&
            selectedObject.spec.attachments &&
            selectedObject.spec.attachments.map((att) => {
              if ((att.kind === 'ink_2d' || att.kind === 'ink_3d') && att.points3D && att.points3D.length >= 2) {
                const ptsStr = att.points3D
                  .map((pt3) => {
                    const [u, v] = objectLocal3DToPlaneUV(pt3, selectedObject);
                    const [sx, sy] = uvToScreen(u, v);
                    return `${sx.toFixed(1)},${sy.toFixed(1)}`;
                  })
                  .join(' ');
                const strokePx =
                  att.kind === 'ink_3d'
                    ? Math.max(3.5, ((att.tubeRadius || 0.06) * 2 / (frustumHalfV * 2)) * viewSize.h)
                    : 2;
                return (
                  <polyline
                    key={att.id}
                    points={ptsStr}
                    fill="none"
                    stroke={att.color}
                    strokeWidth={strokePx}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={att.kind === 'ink_3d' ? 0.88 : 1}
                    pointerEvents="none"
                  />
                );
              }
              return null;
            })}

          {/* Live Ink Stroke Preview while dragging in 3D Edit Mode */}
          {activeInkUV.length >= 2 && (
            <polyline
              points={activeInkUV
                .map(([u, v]) => {
                  const [sx, sy] = uvToScreen(u, v);
                  return `${sx.toFixed(1)},${sy.toFixed(1)}`;
                })
                .join(' ')}
              fill="none"
              stroke={inkColor}
              strokeWidth={
                toolMode === 'ink_3d'
                  ? Math.max(4, ((inkTubeRadius * 2) / (frustumHalfV * 2)) * viewSize.h)
                  : 2.2
              }
              strokeLinecap="round"
              strokeLinejoin="round"
              pointerEvents="none"
            />
          )}

          {/* Active Sketching Path Draft */}
          {toolMode === 'draw_path' && draftPoints.length > 0 && (
            <g pointerEvents="none">
              <polyline
                points={[...draftPoints, ...(cursorUV ? [cursorUV] : [])]
                  .map(([u, v]) => {
                    const [sx, sy] = uvToScreen(u, v);
                    return `${sx.toFixed(1)},${sy.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="rgba(245,158,11,0.12)"
                stroke="#f59e0b"
                strokeWidth={2}
                strokeDasharray="4 3"
              />
              {draftPoints.map(([u, v], i) => {
                const [sx, sy] = uvToScreen(u, v);
                return (
                  <circle
                    key={`dp_${i}`}
                    cx={sx}
                    cy={sy}
                    r={i === 0 ? 6 : 4}
                    fill={i === 0 ? '#f59e0b' : '#38bdf8'}
                    stroke="#060a14"
                    strokeWidth={1.5}
                  />
                );
              })}
            </g>
          )}
        </svg>

        {/* Top-Left Blueprint Telemetry & Live Dynamic Equation Callout */}
        <div className="absolute top-2 left-2.5 right-2.5 pointer-events-none">
          <div className="inline-block max-w-full px-2 py-1 rounded bg-[#060c18]/85 border border-sky-500/20">
            <div className="text-[11px] font-semibold tracking-wide text-sky-400 font-mono-tabular truncate">
              {selectedSection
                ? `${selectedSection.name.toUpperCase()} · SECTION`
                : 'SLICE PLANE · ORTHOGRAPHIC SECTION'}
            </div>
            <div className="text-[10px] text-slate-400 font-mono-tabular truncate">
              {selectedSection
                ? `Span ${selectedSection.spanU.toFixed(2)}×${selectedSection.spanV.toFixed(2)} m · Area ${selectedSection.areaEstimate.toFixed(2)} m²`
                : `${intersectingCount} intersecting · ${crossSections.length} visible objects`}
            </div>
            {liveEquationInfo && liveEquationInfo.equations[0] && (
              <div className="text-[10px] text-amber-300/95 font-mono-tabular truncate mt-0.5">
                {liveEquationInfo.equations[0]}
              </div>
            )}
          </div>
        </div>

        {/* Bottom-Left Cursor Coordinates */}
        <div className="absolute bottom-2 left-2.5 px-2 py-0.5 rounded bg-[#060a14]/90 border border-sky-500/20 text-[10px] font-mono-tabular text-slate-300 pointer-events-none">
          {cursorUV
            ? `U: ${cursorUV[0].toFixed(2)} m  ·  V: ${cursorUV[1].toFixed(2)} m`
            : `Plane Pos (${slicePlane.position.map((v) => v.toFixed(1)).join(', ')})`}
        </div>

        {/* Bottom-Right Zoom & Grid Controls */}
        <div className="absolute bottom-2 right-2 flex items-center gap-1">
          <button
            type="button"
            onClick={() => onUpdateSlicePlane({ snapGrid: !slicePlane.snapGrid })}
            className={`p-1.5 rounded border text-xs transition-colors ${
              slicePlane.snapGrid
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                : 'bg-[#0b1322]/90 border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
            title="Toggle Grid Snap"
          >
            <Grid className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4, Number((z * 1.25).toFixed(2))))}
            className="p-1.5 rounded bg-[#0b1322]/90 border border-slate-700 text-slate-300 hover:text-white"
            title="Zoom In 2D Slice"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.4, Number((z / 1.25).toFixed(2))))}
            className="p-1.5 rounded bg-[#0b1322]/90 border border-slate-700 text-slate-300 hover:text-white"
            title="Zoom Out 2D Slice"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPanUV([0, 0]);
            }}
            className="p-1.5 rounded bg-[#0b1322]/90 border border-slate-700 text-slate-300 hover:text-white"
            title="Reset 2D View"
          >
            <Crosshair className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Sketch Commit Toolbar (when drawing custom 2D path) */}
      {toolMode === 'draw_path' && (
        <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-md bg-amber-500/10 border border-amber-500/30">
          <div className="text-[11px] text-amber-200">
            Click canvas to add vertices ({draftPoints.length} pts). Click first orange dot or Extrude.
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setDraftPoints([])}
              className="px-2 py-1 rounded bg-[#101829] text-slate-300 hover:text-white text-[11px]"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
            <button
              type="button"
              disabled={draftPoints.length < 3}
              onClick={handleCommitDraft}
              className="px-2.5 py-1 rounded bg-amber-500 disabled:opacity-40 text-slate-950 font-semibold text-[11px] flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              Extrude 3D
            </button>
          </div>
        </div>
      )}

      {/* Bottom Controls Strip */}
      <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] text-slate-400">
        {editingObjectId ? (
          <div className="text-[11px] text-amber-300/90 truncate">
            Isolated 3D Edit · Attachments: {selectedObject?.spec.attachments?.length || 0}
          </div>
        ) : (
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={slicePlane.showNearbyProjections}
              onChange={(e) => onUpdateSlicePlane({ showNearbyProjections: e.target.checked })}
              className="accent-sky-500 rounded"
            />
            <span>Nearby projections</span>
          </label>
        )}

        {!editingObjectId && (
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Extrude</span>
            <input
              type="range"
              min={0.12}
              max={1.8}
              step={0.04}
              value={extrudeDepth}
              onChange={(e) => setExtrudeDepth(parseFloat(e.target.value))}
              className="cad-slider amber w-16"
            />
            <span className="font-mono-tabular text-amber-300 w-9 text-right">
              {extrudeDepth.toFixed(2)}m
            </span>
          </div>
        )}

        {selectedObject?.spec.shapeKind === 'custom_extrude' && !editingObjectId && (
          <span className="text-sky-400 flex items-center gap-1 whitespace-nowrap">
            <Sparkles className="w-3 h-3" />
            Drag blue vertices
          </span>
        )}
      </div>
    </div>
  );
};
