import * as THREE from 'three';
import {
  EvaluatedObjectSpec,
  QuatTuple,
  SlicePlaneState,
  Vec2Tuple,
  Vec3Tuple,
} from '../types/studio';

export interface PlaneBasis {
  origin: THREE.Vector3;
  u: THREE.Vector3;
  v: THREE.Vector3;
  n: THREE.Vector3;
  threePlane: THREE.Plane;
}

export function eulerDegToQuatTuple(rotDeg: Vec3Tuple): QuatTuple {
  const euler = new THREE.Euler(
    THREE.MathUtils.degToRad(rotDeg[0]),
    THREE.MathUtils.degToRad(rotDeg[1]),
    THREE.MathUtils.degToRad(rotDeg[2]),
    'XYZ'
  );
  const q = new THREE.Quaternion().setFromEuler(euler);
  return [
    Number(q.x.toFixed(6)),
    Number(q.y.toFixed(6)),
    Number(q.z.toFixed(6)),
    Number(q.w.toFixed(6)),
  ];
}

export function quatTupleToEulerDeg(qt: QuatTuple): Vec3Tuple {
  const q = new THREE.Quaternion(qt[0], qt[1], qt[2], qt[3]).normalize();
  const euler = new THREE.Euler().setFromQuaternion(q, 'XYZ');
  return [
    Number(THREE.MathUtils.radToDeg(euler.x).toFixed(2)),
    Number(THREE.MathUtils.radToDeg(euler.y).toFixed(2)),
    Number(THREE.MathUtils.radToDeg(euler.z).toFixed(2)),
  ];
}

export function createInitialSlicePlane(): SlicePlaneState {
  const initialRot: Vec3Tuple = [0, 0, 0];
  const initialQuat = eulerDegToQuatTuple(initialRot);
  const initialPos: Vec3Tuple = [0, 1.3, 0];
  return {
    visible: true,
    clipEnabled: false,
    position: initialPos,
    rotation: initialRot,
    quaternion: initialQuat,
    planeSize: 9.0,
    sliceTolerance: 0.9,
    snapGrid: true,
    gridStep: 0.25,
    showNearbyProjections: true,
    showLineAxis: false,
    lineOrigin: [0, 1.3, 0],
    lineDirection: [1, 1, 0],
    lineAngle: 0,
    lineBasePosition: initialPos,
    lineBaseQuaternion: initialQuat,
  };
}

export function getPlaneBasis(sp: SlicePlaneState): PlaneBasis {
  const q = new THREE.Quaternion(
    sp.quaternion[0],
    sp.quaternion[1],
    sp.quaternion[2],
    sp.quaternion[3]
  ).normalize();
  const origin = new THREE.Vector3(sp.position[0], sp.position[1], sp.position[2]);
  const u = new THREE.Vector3(1, 0, 0).applyQuaternion(q).normalize();
  const v = new THREE.Vector3(0, 1, 0).applyQuaternion(q).normalize();
  const n = new THREE.Vector3(0, 0, 1).applyQuaternion(q).normalize();
  const threePlane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, origin);
  return { origin, u, v, n, threePlane };
}

export function worldToPlaneUV(
  pos: Vec3Tuple,
  basis: PlaneBasis
): { u: number; v: number; dist: number } {
  const rel = new THREE.Vector3(pos[0], pos[1], pos[2]).sub(basis.origin);
  return {
    u: Number(rel.dot(basis.u).toFixed(3)),
    v: Number(rel.dot(basis.v).toFixed(3)),
    dist: Number(rel.dot(basis.n).toFixed(3)),
  };
}

export function planeUVToWorld(
  u: number,
  v: number,
  basis: PlaneBasis,
  normalOffset = 0
): Vec3Tuple {
  const p = basis.origin
    .clone()
    .addScaledVector(basis.u, u)
    .addScaledVector(basis.v, v)
    .addScaledVector(basis.n, normalOffset);
  return [Number(p.x.toFixed(4)), Number(p.y.toFixed(4)), Number(p.z.toFixed(4))];
}

export function rotatePoseAroundLine(
  basePos: Vec3Tuple,
  baseQuat: QuatTuple,
  lineOrigin: Vec3Tuple,
  lineDir: Vec3Tuple,
  angleDeg: number
): { position: Vec3Tuple; rotation: Vec3Tuple; quaternion: QuatTuple } {
  const dir = new THREE.Vector3(lineDir[0], lineDir[1], lineDir[2]);
  if (dir.lengthSq() < 1e-6) dir.set(0, 1, 0);
  else dir.normalize();

  const origin = new THREE.Vector3(lineOrigin[0], lineOrigin[1], lineOrigin[2]);
  const rotQuat = new THREE.Quaternion().setFromAxisAngle(
    dir,
    THREE.MathUtils.degToRad(angleDeg)
  );

  const pos = new THREE.Vector3(basePos[0], basePos[1], basePos[2])
    .sub(origin)
    .applyQuaternion(rotQuat)
    .add(origin);

  const bq = new THREE.Quaternion(
    baseQuat[0],
    baseQuat[1],
    baseQuat[2],
    baseQuat[3]
  ).normalize();
  const nextQ = rotQuat.multiply(bq).normalize();
  const nextQuat: QuatTuple = [
    Number(nextQ.x.toFixed(6)),
    Number(nextQ.y.toFixed(6)),
    Number(nextQ.z.toFixed(6)),
    Number(nextQ.w.toFixed(6)),
  ];
  return {
    position: [Number(pos.x.toFixed(3)), Number(pos.y.toFixed(3)), Number(pos.z.toFixed(3))],
    rotation: quatTupleToEulerDeg(nextQuat),
    quaternion: nextQuat,
  };
}

export function applyLineRotationToEulerPose(
  pos: Vec3Tuple,
  rotDeg: Vec3Tuple,
  lineOrigin: Vec3Tuple,
  lineDir: Vec3Tuple,
  angleDeg: number
): { position: Vec3Tuple; rotation: Vec3Tuple } {
  const q = eulerDegToQuatTuple(rotDeg);
  const res = rotatePoseAroundLine(pos, q, lineOrigin, lineDir, angleDeg);
  return { position: res.position, rotation: res.rotation };
}

export interface SliceCrossSection2D {
  objectId: string;
  name: string;
  intersects: boolean;
  polygonUV: Vec2Tuple[];
  innerPolygonUV?: Vec2Tuple[];
  centerUV: Vec2Tuple;
  spanU: number;
  spanV: number;
  areaEstimate: number;
  isCustomPath: boolean;
}

function makeCircleUV(cx: number, cy: number, rx: number, ry: number, segs = 28): Vec2Tuple[] {
  return Array.from({ length: segs }, (_, i) => {
    const a = (i / segs) * Math.PI * 2;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as Vec2Tuple;
  });
}

function computePolygonMetrics(pts: Vec2Tuple[]): {
  centerUV: Vec2Tuple;
  spanU: number;
  spanV: number;
  areaEstimate: number;
} {
  if (pts.length === 0) {
    return { centerUV: [0, 0], spanU: 0, spanV: 0, areaEstimate: 0 };
  }
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const [u1, v1] = pts[i];
    const [u2, v2] = pts[(i + 1) % pts.length];
    minU = Math.min(minU, u1);
    maxU = Math.max(maxU, u1);
    minV = Math.min(minV, v1);
    maxV = Math.max(maxV, v1);
    area += u1 * v2 - u2 * v1;
  }
  return {
    centerUV: [(minU + maxU) * 0.5, (minV + maxV) * 0.5],
    spanU: Math.max(0.02, maxU - minU),
    spanV: Math.max(0.02, maxV - minV),
    areaEstimate: Math.abs(area) * 0.5,
  };
}

export function computeObjectSlice2D(
  ev: EvaluatedObjectSpec,
  basis: PlaneBasis,
  tolerance: number
): SliceCrossSection2D {
  const [sx, sy, sz] = ev.scale;
  const [dw, dh, dd] = ev.spec.dimensions;
  const w = dw * sx;
  const h = dh * sy;
  const d = dd * sz;

  const isBottomAnchored =
    ev.spec.shapeKind !== 'custom_extrude' &&
    ev.spec.shapeKind !== 'torus' &&
    ev.spec.shapeKind !== 'ellipsoid' &&
    ev.spec.shapeKind !== 'circular_lamina' &&
    ev.spec.shapeKind !== 'disc' &&
    ev.spec.shapeKind !== 'ring';

  const objQuat = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(ev.rotation[0]),
      THREE.MathUtils.degToRad(ev.rotation[1]),
      THREE.MathUtils.degToRad(ev.rotation[2]),
      'XYZ'
    )
  );
  const objBase = new THREE.Vector3(ev.position[0], ev.position[1], ev.position[2]);

  const toWorld = (lx: number, ly: number, lz: number): Vec3Tuple => {
    const p = new THREE.Vector3(lx, ly, lz).applyQuaternion(objQuat).add(objBase);
    return [p.x, p.y, p.z];
  };

  // Custom 2D extruded path exposes exact vertices in 2D slice plane
  if (ev.spec.shapeKind === 'custom_extrude' && ev.spec.customPath) {
    const ptsUV: Vec2Tuple[] = ev.spec.customPath.points.map(([lx, ly]) => {
      const wp = toWorld(lx * sx, ly * sy, 0);
      const uv = worldToPlaneUV(wp, basis);
      return [uv.u, uv.v];
    });
    const centerUV = worldToPlaneUV(ev.position, basis);
    const metrics = computePolygonMetrics(ptsUV);
    const intersects = Math.abs(centerUV.dist) <= tolerance + d * 0.5;
    return {
      objectId: ev.id,
      name: ev.spec.name,
      intersects,
      polygonUV: ptsUV,
      centerUV: metrics.centerUV,
      spanU: metrics.spanU,
      spanV: metrics.spanV,
      areaEstimate: metrics.areaEstimate,
      isCustomPath: true,
    };
  }

  const centerLocalY = isBottomAnchored ? h * 0.5 : 0;
  const worldCenter = toWorld(0, centerLocalY, 0);
  const uvCenter = worldToPlaneUV(worldCenter, basis);
  const dist = Math.abs(uvCenter.dist);
  const halfExtent = Math.max(w, h, d) * 0.52;
  const intersects = dist <= halfExtent + tolerance * 0.35;

  // Spherical / hollow spherical true circle cut
  if (
    ev.spec.shapeKind === 'sphere' ||
    ev.spec.shapeKind === 'hollow_sphere' ||
    ev.spec.shapeKind === 'geodesic_sphere'
  ) {
    const R = (ev.shapeParams.radius ?? dw * 0.5) * Math.max(sx, sz);
    const planeDist = Math.abs(uvCenter.dist);
    const hitSphere = planeDist <= R;
    const sliceR = hitSphere ? Math.sqrt(Math.max(0.01, R * R - planeDist * planeDist)) : R * 0.4;
    const poly = makeCircleUV(uvCenter.u, uvCenter.v, sliceR, sliceR, 28);
    let inner: Vec2Tuple[] | undefined;
    if (ev.spec.shapeKind === 'hollow_sphere') {
      const rIn = (ev.shapeParams.innerRadius ?? R * 0.62) * Math.max(sx, sz);
      if (planeDist < rIn) {
        const innerSliceR = Math.sqrt(Math.max(0.01, rIn * rIn - planeDist * planeDist));
        inner = makeCircleUV(uvCenter.u, uvCenter.v, innerSliceR, innerSliceR, 24);
      }
    }
    const m = computePolygonMetrics(poly);
    return {
      objectId: ev.id,
      name: ev.spec.name,
      intersects: hitSphere || dist <= halfExtent + tolerance,
      polygonUV: poly,
      innerPolygonUV: inner,
      centerUV: m.centerUV,
      spanU: m.spanU,
      spanV: m.spanV,
      areaEstimate: inner ? Math.max(0, m.areaEstimate - computePolygonMetrics(inner).areaEstimate) : m.areaEstimate,
      isCustomPath: false,
    };
  }

  // Hollow cylinder / ring / cylinder / disc / circular lamina
  if (
    ev.spec.shapeKind === 'cylinder' ||
    ev.spec.shapeKind === 'hollow_cylinder' ||
    ev.spec.shapeKind === 'ring' ||
    ev.spec.shapeKind === 'disc' ||
    ev.spec.shapeKind === 'circular_lamina'
  ) {
    const objN = new THREE.Vector3(0, 1, 0).applyQuaternion(objQuat).normalize();
    const alignDot = Math.abs(objN.dot(basis.n));
    const R = (ev.shapeParams.radius ?? dw * 0.5) * Math.max(sx, sz);
    if (alignDot > 0.65) {
      // Transverse circular cut
      const poly = makeCircleUV(uvCenter.u, uvCenter.v, R, R, 28);
      let inner: Vec2Tuple[] | undefined;
      if (ev.spec.shapeKind === 'hollow_cylinder' || ev.spec.shapeKind === 'ring') {
        const rIn = (ev.shapeParams.innerRadius ?? R * 0.6) * Math.max(sx, sz);
        inner = makeCircleUV(uvCenter.u, uvCenter.v, rIn, rIn, 24);
      }
      const m = computePolygonMetrics(poly);
      return {
        objectId: ev.id,
        name: ev.spec.name,
        intersects,
        polygonUV: poly,
        innerPolygonUV: inner,
        centerUV: m.centerUV,
        spanU: m.spanU,
        spanV: m.spanV,
        areaEstimate: inner ? Math.max(0, m.areaEstimate - computePolygonMetrics(inner).areaEstimate) : m.areaEstimate,
        isCustomPath: false,
      };
    }
  }

  // General bounding-box projection intersection polygon in UV plane
  const yMin = isBottomAnchored ? 0 : -h * 0.5;
  const yMax = isBottomAnchored ? h : h * 0.5;
  const hw = w * 0.5;
  const hd = d * 0.5;
  const cornersLocal: Vec3Tuple[] = [
    [-hw, yMin, -hd],
    [hw, yMin, -hd],
    [hw, yMin, hd],
    [-hw, yMin, hd],
    [-hw, yMax, -hd],
    [hw, yMax, -hd],
    [hw, yMax, hd],
    [-hw, yMax, hd],
  ];
  const edges: [number, number][] = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];

  const cornersUV = cornersLocal.map((c) => worldToPlaneUV(toWorld(c[0], c[1], c[2]), basis));
  const cutPts: Vec2Tuple[] = [];
  for (const [a, b] of edges) {
    const ca = cornersUV[a];
    const cb = cornersUV[b];
    if ((ca.dist <= 0 && cb.dist >= 0) || (ca.dist >= 0 && cb.dist <= 0)) {
      const denom = cb.dist - ca.dist;
      const t = Math.abs(denom) < 1e-6 ? 0.5 : -ca.dist / denom;
      cutPts.push([ca.u + (cb.u - ca.u) * t, ca.v + (cb.v - ca.v) * t]);
    }
  }

  let poly: Vec2Tuple[];
  let didIntersect = intersects;
  if (cutPts.length >= 3) {
    didIntersect = true;
    // Sort angularly around centroid to form clean convex polygon
    const cx = cutPts.reduce((s, p) => s + p[0], 0) / cutPts.length;
    const cy = cutPts.reduce((s, p) => s + p[1], 0) / cutPts.length;
    poly = [...cutPts].sort(
      (p1, p2) => Math.atan2(p1[1] - cy, p1[0] - cx) - Math.atan2(p2[1] - cy, p2[0] - cx)
    );
  } else {
    // Fallback orthographic footprint box
    let minU = Infinity;
    let maxU = -Infinity;
    let minV = Infinity;
    let maxV = -Infinity;
    for (const c of cornersUV) {
      minU = Math.min(minU, c.u);
      maxU = Math.max(maxU, c.u);
      minV = Math.min(minV, c.v);
      maxV = Math.max(maxV, c.v);
    }
    poly = [
      [minU, minV],
      [maxU, minV],
      [maxU, maxV],
      [minU, maxV],
    ];
  }

  const metrics = computePolygonMetrics(poly);
  return {
    objectId: ev.id,
    name: ev.spec.name,
    intersects: didIntersect,
    polygonUV: poly,
    centerUV: metrics.centerUV,
    spanU: metrics.spanU,
    spanV: metrics.spanV,
    areaEstimate: metrics.areaEstimate,
    isCustomPath: false,
  };
}
