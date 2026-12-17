import * as THREE from 'three';
import {
  EvaluatedObjectState,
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
  quaternion: THREE.Quaternion;
}

export function createInitialSlicePlane(): SlicePlaneState {
  return {
    position: [0, 1.4, 0],
    rotation: [0, 0, 0],
    quaternion: [0, 0, 0, 1],
    linePoint: [0, 1.4, 0],
    lineDirection: [1, 0, 0],
    lineAngle: 0,
    lineBasePosition: [0, 1.4, 0],
    lineBaseQuaternion: [0, 0, 0, 1],
    width: 9,
    height: 7,
    visible: false,
    clipEnabled: false,
  };
}

export function eulerDegToQuatTuple(rotDeg: Vec3Tuple): QuatTuple {
  const e = new THREE.Euler(
    THREE.MathUtils.degToRad(rotDeg[0]),
    THREE.MathUtils.degToRad(rotDeg[1]),
    THREE.MathUtils.degToRad(rotDeg[2]),
    'XYZ'
  );
  const q = new THREE.Quaternion().setFromEuler(e);
  return [q.x, q.y, q.z, q.w];
}

export function quatTupleToEulerDeg(quat: QuatTuple): Vec3Tuple {
  const q = new THREE.Quaternion(quat[0], quat[1], quat[2], quat[3]).normalize();
  const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
  return [
    Number(THREE.MathUtils.radToDeg(e.x).toFixed(2)),
    Number(THREE.MathUtils.radToDeg(e.y).toFixed(2)),
    Number(THREE.MathUtils.radToDeg(e.z).toFixed(2)),
  ];
}

export function getPlaneBasis(plane: SlicePlaneState): PlaneBasis {
  const q = new THREE.Quaternion(
    plane.quaternion[0],
    plane.quaternion[1],
    plane.quaternion[2],
    plane.quaternion[3]
  ).normalize();
  const origin = new THREE.Vector3(plane.position[0], plane.position[1], plane.position[2]);
  const u = new THREE.Vector3(1, 0, 0).applyQuaternion(q).normalize();
  const v = new THREE.Vector3(0, 1, 0).applyQuaternion(q).normalize();
  const n = new THREE.Vector3(0, 0, 1).applyQuaternion(q).normalize();
  return { origin, u, v, n, quaternion: q };
}

export function worldToPlaneUV(world: Vec3Tuple, basis: PlaneBasis): { u: number; v: number; dist: number } {
  const rel = new THREE.Vector3(
    world[0] - basis.origin.x,
    world[1] - basis.origin.y,
    world[2] - basis.origin.z
  );
  return {
    u: rel.dot(basis.u),
    v: rel.dot(basis.v),
    dist: rel.dot(basis.n),
  };
}

export function planeUVToWorld(u: number, v: number, basis: PlaneBasis, normalOffset = 0): Vec3Tuple {
  const pt = basis.origin
    .clone()
    .addScaledVector(basis.u, u)
    .addScaledVector(basis.v, v)
    .addScaledVector(basis.n, normalOffset);
  return [pt.x, pt.y, pt.z];
}

export interface ParsedLineEquation {
  valid: boolean;
  origin: Vec3Tuple;
  direction: Vec3Tuple;
  normalizedEquation: string;
  error?: string;
}

function parseLinearTerm(clause: string, varName: string): { offset: number; denom: number } | null {
  const clean = clause.replace(/\s+/g, '');
  const parts = clean.split('/');
  let numExpr = parts[0] || '';
  const denom = parts.length > 1 ? Number(parts[1]) : 1;
  if (!Number.isFinite(denom)) return null;

  if (numExpr.startsWith('(') && numExpr.endsWith(')')) {
    numExpr = numExpr.slice(1, -1);
  }
  const idx = numExpr.toLowerCase().indexOf(varName);
  if (idx === -1) return null;
  const rest = numExpr.slice(idx + 1);
  let offset = 0;
  if (rest) {
    const val = Number(rest);
    if (!Number.isFinite(val)) return null;
    offset = -val; // (x - x0) -> offset = x0
  }
  return { offset, denom };
}

export function parse3DLineEquation(eq: string): ParsedLineEquation {
  const raw = String(eq || '').trim();
  if (!raw) {
    return {
      valid: false,
      origin: [0, 0, 0],
      direction: [0, 1, 0],
      normalizedEquation: 'x/0 = y/1 = z/0',
      error: 'Enter a symmetric or parametric 3D line equation.',
    };
  }

  // Parametric form: x=1+2t, y=2-t, z=3
  if (raw.includes(',') && /[xyz]\s*=/.test(raw.toLowerCase())) {
    const origin: Vec3Tuple = [0, 0, 0];
    const dir: Vec3Tuple = [0, 0, 0];
    const segs = raw.split(',');
    const axes: ('x' | 'y' | 'z')[] = ['x', 'y', 'z'];
    for (const seg of segs) {
      const m = seg.replace(/\s+/g, '').match(/^([xyz])=(.+)$/i);
      if (!m) continue;
      const axisIdx = axes.indexOf(m[1].toLowerCase() as 'x' | 'y' | 'z');
      const rhs = m[2];
      const tMatch = rhs.match(/([+-]?[0-9.]*)t/i);
      const tCoef = tMatch ? (tMatch[1] === '' || tMatch[1] === '+' ? 1 : tMatch[1] === '-' ? -1 : Number(tMatch[1])) : 0;
      const constStr = rhs.replace(/([+-]?[0-9.]*)t/i, '') || '0';
      const cVal = Number(constStr) || 0;
      origin[axisIdx] = cVal;
      dir[axisIdx] = tCoef;
    }
    const len = Math.hypot(dir[0], dir[1], dir[2]);
    if (len < 1e-6) {
      return {
        valid: false,
        origin,
        direction: [0, 1, 0],
        normalizedEquation: raw,
        error: 'Direction vector cannot be zero.',
      };
    }
    const norm: Vec3Tuple = [dir[0] / len, dir[1] / len, dir[2] / len];
    return {
      valid: true,
      origin,
      direction: norm,
      normalizedEquation: formatSymmetricLine(origin, norm),
    };
  }

  // Symmetric form: (x - x0)/a = (y - y0)/b = (z - z0)/c
  const clauses = raw.split('=').map((c) => c.trim()).filter(Boolean);
  if (clauses.length >= 2) {
    let px = 0, py = 0, pz = 0;
    let dx = 0, dy = 0, dz = 0;
    for (const cl of clauses) {
      const tx = parseLinearTerm(cl, 'x');
      if (tx) {
        px = tx.offset;
        dx = tx.denom;
        continue;
      }
      const ty = parseLinearTerm(cl, 'y');
      if (ty) {
        py = ty.offset;
        dy = ty.denom;
        continue;
      }
      const tz = parseLinearTerm(cl, 'z');
      if (tz) {
        pz = tz.offset;
        dz = tz.denom;
      }
    }
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-6) {
      return {
        valid: false,
        origin: [px, py, pz],
        direction: [0, 1, 0],
        normalizedEquation: raw,
        error: 'Direction components (a, b, c) cannot all be zero.',
      };
    }
    const norm: Vec3Tuple = [dx / len, dy / len, dz / len];
    return {
      valid: true,
      origin: [px, py, pz],
      direction: norm,
      normalizedEquation: formatSymmetricLine([px, py, pz], norm),
    };
  }

  return {
    valid: false,
    origin: [0, 0, 0],
    direction: [0, 1, 0],
    normalizedEquation: 'x/0 = y/1 = z/0',
    error: 'Use format: (x - 1)/0 = (y - 2)/1 = z/0 or x=1+t, y=2, z=3-t',
  };
}

function formatSymmetricLine(p: Vec3Tuple, d: Vec3Tuple): string {
  const fmtTerm = (v: string, c: number) =>
    Math.abs(c) < 1e-3 ? v : c > 0 ? `(${v} - ${c.toFixed(2)})` : `(${v} + ${Math.abs(c).toFixed(2)})`;
  return `${fmtTerm('x', p[0])}/${d[0].toFixed(2)} = ${fmtTerm('y', p[1])}/${d[1].toFixed(2)} = ${fmtTerm('z', p[2])}/${d[2].toFixed(2)}`;
}

export function rotateQuaternionAndPointAroundLine(
  basePos: Vec3Tuple,
  baseQuat: QuatTuple,
  lineOrigin: Vec3Tuple,
  lineDir: Vec3Tuple,
  angleDeg: number
): { position: Vec3Tuple; quaternion: QuatTuple } {
  const axis = new THREE.Vector3(lineDir[0], lineDir[1], lineDir[2]);
  if (axis.lengthSq() < 1e-8) axis.set(0, 1, 0);
  axis.normalize();

  const rad = THREE.MathUtils.degToRad(angleDeg);
  const qAxis = new THREE.Quaternion().setFromAxisAngle(axis, rad);

  const p0 = new THREE.Vector3(lineOrigin[0], lineOrigin[1], lineOrigin[2]);
  const pos = new THREE.Vector3(basePos[0], basePos[1], basePos[2]).sub(p0).applyQuaternion(qAxis).add(p0);
  const qOrig = new THREE.Quaternion(baseQuat[0], baseQuat[1], baseQuat[2], baseQuat[3]).normalize();
  const qFinal = qAxis.clone().multiply(qOrig).normalize();

  return {
    position: [pos.x, pos.y, pos.z],
    quaternion: [qFinal.x, qFinal.y, qFinal.z, qFinal.w],
  };
}

export function applyLineRotationToEulerPose(
  basePos: Vec3Tuple,
  baseRotDeg: Vec3Tuple,
  lineOrigin: Vec3Tuple,
  lineDir: Vec3Tuple,
  angleDeg: number
): { position: Vec3Tuple; rotation: Vec3Tuple } {
  const q0 = eulerDegToQuatTuple(baseRotDeg);
  const res = rotateQuaternionAndPointAroundLine(basePos, q0, lineOrigin, lineDir, angleDeg);
  return {
    position: res.position,
    rotation: quatTupleToEulerDeg(res.quaternion),
  };
}

export interface Slice2DProjection {
  objectId: string;
  name: string;
  color: string;
  centerUV: Vec2Tuple;
  signedDist: number;
  intersects: boolean;
  polygonsUV: Vec2Tuple[][];
  holesUV?: Vec2Tuple[][];
  radiusUV?: number;
  innerRadiusUV?: number;
  projectedOutlineUV: Vec2Tuple[];
}

export function computeObjectSlice2D(
  ev: EvaluatedObjectState,
  basis: PlaneBasis
): Slice2DProjection {
  const { u, v, dist } = worldToPlaneUV(ev.position, basis);
  const [w, h, d] = [
    ev.dimensions[0] * ev.scale[0],
    ev.dimensions[1] * ev.scale[1],
    ev.dimensions[2] * ev.scale[2],
  ];
  const color = ev.material.color || '#38bdf8';

  const makeCirclePoly = (cx: number, cy: number, r: number, segs = 28): Vec2Tuple[] => {
    const pts: Vec2Tuple[] = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return pts;
  };

  const makeBoxPoly = (cx: number, cy: number, bw: number, bh: number): Vec2Tuple[] => {
    const hw = bw / 2;
    const hh = bh / 2;
    return [
      [cx - hw, cy - hh],
      [cx + hw, cy - hh],
      [cx + hw, cy + hh],
      [cx - hw, cy + hh],
    ];
  };

  const outlinePoly =
    ev.spec.shapeKind.includes('sphere') ||
    ev.spec.shapeKind.includes('ring') ||
    ev.spec.shapeKind.includes('circular') ||
    ev.spec.shapeKind === 'disc'
      ? makeCirclePoly(u, v, Math.max(w, d) / 2, 28)
      : makeBoxPoly(u, v, Math.max(0.2, w), Math.max(0.2, Math.max(h, d)));

  if (ev.spec.shapeKind === 'sphere' || ev.spec.shapeKind === 'hollow_sphere') {
    const outerR = (ev.shapeParams.outerRadius ?? ev.shapeParams.radius ?? w / 2) * Math.max(ev.scale[0], ev.scale[1]);
    const innerR = ev.spec.shapeKind === 'hollow_sphere' ? (ev.shapeParams.innerRadius ?? outerR * 0.58) * Math.max(ev.scale[0], ev.scale[1]) : 0;
    const absD = Math.abs(dist);
    if (absD < outerR) {
      const sliceR = Math.sqrt(Math.max(0, outerR * outerR - absD * absD));
      const polys = [makeCirclePoly(u, v, sliceR, 32)];
      const holes: Vec2Tuple[][] = [];
      let sliceInnerR = 0;
      if (innerR > 0 && absD < innerR) {
        sliceInnerR = Math.sqrt(Math.max(0, innerR * innerR - absD * absD));
        holes.push(makeCirclePoly(u, v, sliceInnerR, 28));
      }
      return {
        objectId: ev.id,
        name: ev.spec.name,
        color,
        centerUV: [u, v],
        signedDist: dist,
        intersects: true,
        polygonsUV: polys,
        holesUV: holes,
        radiusUV: sliceR,
        innerRadiusUV: sliceInnerR > 0 ? sliceInnerR : undefined,
        projectedOutlineUV: outlinePoly,
      };
    }
    return {
      objectId: ev.id,
      name: ev.spec.name,
      color,
      centerUV: [u, v],
      signedDist: dist,
      intersects: false,
      polygonsUV: [],
      projectedOutlineUV: outlinePoly,
    };
  }

  // Oriented bounding box / general shape intersection with plane
  const objQuat = ev.quaternion
    ? new THREE.Quaternion(ev.quaternion[0], ev.quaternion[1], ev.quaternion[2], ev.quaternion[3])
    : new THREE.Quaternion().setFromEuler(
        new THREE.Euler(
          THREE.MathUtils.degToRad(ev.rotation[0]),
          THREE.MathUtils.degToRad(ev.rotation[1]),
          THREE.MathUtils.degToRad(ev.rotation[2]),
          'XYZ'
        )
      );
  const hx = Math.max(0.04, w / 2);
  const hy = Math.max(0.04, h / 2);
  const hz = Math.max(0.04, d / 2);
  const center = new THREE.Vector3(ev.position[0], ev.position[1], ev.position[2]);

  const corners: THREE.Vector3[] = [];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        corners.push(new THREE.Vector3(sx * hx, sy * hy, sz * hz).applyQuaternion(objQuat).add(center));
      }
    }
  }

  const edges: [number, number][] = [
    [0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3],
    [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7],
  ];

  const dists = corners.map((c) => c.clone().sub(basis.origin).dot(basis.n));
  const hitPts: Vec2Tuple[] = [];
  for (const [a, b] of edges) {
    const da = dists[a];
    const db = dists[b];
    if ((da <= 0 && db >= 0) || (da >= 0 && db <= 0)) {
      const span = db - da;
      const t = Math.abs(span) < 1e-6 ? 0.5 : -da / span;
      const p = corners[a].clone().lerp(corners[b], Math.min(1, Math.max(0, t)));
      const uv = worldToPlaneUV([p.x, p.y, p.z], basis);
      hitPts.push([uv.u, uv.v]);
    }
  }

  if (hitPts.length >= 3) {
    const cx = hitPts.reduce((s, p) => s + p[0], 0) / hitPts.length;
    const cy = hitPts.reduce((s, p) => s + p[1], 0) / hitPts.length;
    hitPts.sort((p1, p2) => Math.atan2(p1[1] - cy, p1[0] - cx) - Math.atan2(p2[1] - cy, p2[0] - cx));
    return {
      objectId: ev.id,
      name: ev.spec.name,
      color,
      centerUV: [u, v],
      signedDist: dist,
      intersects: true,
      polygonsUV: [hitPts],
      projectedOutlineUV: outlinePoly,
    };
  }

  return {
    objectId: ev.id,
    name: ev.spec.name,
    color,
    centerUV: [u, v],
    signedDist: dist,
    intersects: false,
    polygonsUV: [],
    projectedOutlineUV: outlinePoly,
  };
}
