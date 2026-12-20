export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ProjectedFace {
  points: string;
  depth: number;
  shade: number;
  /** Optional explicit fill override (e.g., unit cell internal plane) */
  fill?: string;
  opacity?: number;
  strokeWidth?: number;
  isBack?: boolean;
}

export interface ProjectedEdge {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  depth: number;
  hidden: boolean;
  stroke?: string;
  strokeWidth?: number;
}

export interface ProjectedAtom {
  cx: number;
  cy: number;
  r: number;
  depth: number;
  fill: string;
  highlight: string;
  kind: 'corner' | 'body' | 'face';
}

export interface ProjectedPolyline {
  d: string;
  depth: number;
  hidden: boolean;
  stroke?: string;
  strokeWidth?: number;
  dash?: string;
}

export interface Solid3DRenderData {
  faces: ProjectedFace[];
  edges: ProjectedEdge[];
  atoms: ProjectedAtom[];
  curves: ProjectedPolyline[];
}

export const SOLID_3D_IDS = new Set<string>([
  'cube',
  'crystal-bcc',
  'crystal-fcc',
  'cuboid',
  'cylinder',
  'cone',
  'frustum',
  'sphere',
  'hemisphere',
  'triangular-prism',
  'square-pyramid',
  'tetrahedron',
  'octahedron',
]);

export function isSolid3DShape(shapeId: string): boolean {
  return SOLID_3D_IDS.has(shapeId);
}

export const DEFAULT_SOLID_ANGLES: Record<string, { yaw: number; pitch: number; roll: number }> = {
  cube: { yaw: 34, pitch: 22, roll: 0 },
  'crystal-bcc': { yaw: 32, pitch: 20, roll: 0 },
  'crystal-fcc': { yaw: 32, pitch: 20, roll: 0 },
  cuboid: { yaw: 36, pitch: 20, roll: 0 },
  cylinder: { yaw: 24, pitch: 20, roll: 0 },
  cone: { yaw: 24, pitch: 18, roll: 0 },
  frustum: { yaw: 24, pitch: 18, roll: 0 },
  sphere: { yaw: 28, pitch: 18, roll: 0 },
  hemisphere: { yaw: 26, pitch: 24, roll: 0 },
  'triangular-prism': { yaw: -38, pitch: 18, roll: 0 },
  'square-pyramid': { yaw: 30, pitch: 22, roll: 0 },
  tetrahedron: { yaw: 26, pitch: 18, roll: 0 },
  octahedron: { yaw: 32, pitch: 18, roll: 0 },
};

const DEG = Math.PI / 180;

function rotateVec(v: Vec3, yawDeg: number, pitchDeg: number, rollDeg: number): Vec3 {
  const cy = Math.cos(yawDeg * DEG);
  const sy = Math.sin(yawDeg * DEG);
  const cx = Math.cos(pitchDeg * DEG);
  const sx = Math.sin(pitchDeg * DEG);
  const cz = Math.cos(rollDeg * DEG);
  const sz = Math.sin(rollDeg * DEG);

  // Yaw around Y
  const x1 = v.x * cy + v.z * sy;
  const y1 = v.y;
  const z1 = -v.x * sy + v.z * cy;

  // Pitch around X (positive pitch tilts top toward viewer)
  const x2 = x1;
  const y2 = y1 * cx - z1 * sx;
  const z2 = y1 * sx + z1 * cx;

  // Roll around Z
  return {
    x: x2 * cz - y2 * sz,
    y: x2 * sz + y2 * cz,
    z: z2,
  };
}

function projectPoint(v: Vec3, cx: number, cy: number, scale: number, perspAmount: number) {
  const dist = 4.6 - perspAmount * 0.024; // perspAmount 0..80 => softer..stronger perspective
  const factor = perspAmount <= 1 ? 1 : dist / Math.max(1.2, dist - v.z);
  return {
    sx: cx + v.x * scale * factor,
    sy: cy - v.y * scale * factor,
    z: v.z,
    factor,
  };
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

// Directional light slightly from top-left-front
const LIGHT_DIR = normalize({ x: -0.45, y: 0.72, z: 0.85 });

function shadeFromNormal(n: Vec3): number {
  const nn = normalize(n);
  const diff = Math.max(0, dot(nn, LIGHT_DIR));
  return 0.62 + diff * 0.52; // 0.62 .. 1.14
}

/** Lighten/darken a hex color safely by multiplying luminance */
export function shadeHexColor(hex: string, factor: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return hex;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(full.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(full.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(full.slice(4, 6), 16) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

interface MeshDef {
  verts: Vec3[];
  /** Each face is vertex indices ordered CCW when viewed from outside */
  faces: number[][];
  edges?: [number, number][];
}

function ensureOutwardWinding(verts: Vec3[], faces: number[][]): number[][] {
  return faces.map((face) => {
    if (face.length < 3) return face;
    const cx = face.reduce((s, i) => s + verts[i].x, 0) / face.length;
    const cy = face.reduce((s, i) => s + verts[i].y, 0) / face.length;
    const cz = face.reduce((s, i) => s + verts[i].z, 0) / face.length;
    const n = cross(sub(verts[face[1]], verts[face[0]]), sub(verts[face[2]], verts[face[0]]));
    if (dot(n, { x: cx, y: cy, z: cz }) < 0) {
      return [...face].reverse();
    }
    return face;
  });
}

function buildBoxMesh(hx: number, hy: number, hz: number): MeshDef {
  const verts: Vec3[] = [
    { x: -hx, y: -hy, z: -hz }, // 0
    { x: hx, y: -hy, z: -hz },  // 1
    { x: hx, y: hy, z: -hz },   // 2
    { x: -hx, y: hy, z: -hz },  // 3
    { x: -hx, y: -hy, z: hz },  // 4
    { x: hx, y: -hy, z: hz },   // 5
    { x: hx, y: hy, z: hz },    // 6
    { x: -hx, y: hy, z: hz },   // 7
  ];
  const faces = ensureOutwardWinding(verts, [
    [4, 5, 6, 7], // front
    [0, 3, 2, 1], // back
    [3, 7, 6, 2], // top
    [0, 1, 5, 4], // bottom
    [1, 2, 6, 5], // right
    [0, 4, 7, 3], // left
  ]);
  return { verts, faces };
}

function buildCylinderMesh(rTop: number, rBot: number, halfH: number, segs = 28): MeshDef {
  const verts: Vec3[] = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    verts.push({ x: rBot * Math.cos(a), y: -halfH, z: rBot * Math.sin(a) });
  }
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    verts.push({ x: rTop * Math.cos(a), y: halfH, z: rTop * Math.sin(a) });
  }
  const faces: number[][] = [];
  for (let i = 0; i < segs; i++) {
    const next = (i + 1) % segs;
    faces.push([i, next, segs + next, segs + i]);
  }
  // bottom & top caps
  faces.push(Array.from({ length: segs }, (_, i) => i));
  faces.push(Array.from({ length: segs }, (_, i) => segs + i));
  return { verts, faces: ensureOutwardWinding(verts, faces), edges: [] };
}

function buildConeMesh(radius: number, halfH: number, segs = 28): MeshDef {
  const verts: Vec3[] = [{ x: 0, y: halfH, z: 0 }]; // 0 = apex
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    verts.push({ x: radius * Math.cos(a), y: -halfH, z: radius * Math.sin(a) });
  }
  const faces: number[][] = [];
  for (let i = 0; i < segs; i++) {
    const next = (i + 1) % segs;
    faces.push([0, 1 + next, 1 + i]);
  }
  faces.push(Array.from({ length: segs }, (_, i) => 1 + i));
  return { verts, faces: ensureOutwardWinding(verts, faces), edges: [] };
}

function extractEdgesFromFaces(faces: number[][]): [number, number][] {
  const seen = new Set<string>();
  const edges: [number, number][] = [];
  for (const f of faces) {
    for (let i = 0; i < f.length; i++) {
      const a = f[i];
      const b = f[(i + 1) % f.length];
      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
      if (!seen.has(key)) {
        seen.add(key);
        edges.push([a, b]);
      }
    }
  }
  return edges;
}

export function buildSolid3DRenderData(
  shapeId: string,
  yawDeg: number,
  pitchDeg: number,
  rollDeg: number,
  perspective = 32,
  showHidden = true,
  cx = 100,
  cy = 100,
  scale = 58
): Solid3DRenderData {
  const rot = (v: Vec3) => rotateVec(v, yawDeg, pitchDeg, rollDeg);
  const proj = (v: Vec3) => projectPoint(v, cx, cy, scale, perspective);

  const faces: ProjectedFace[] = [];
  const edges: ProjectedEdge[] = [];
  const atoms: ProjectedAtom[] = [];
  const curves: ProjectedPolyline[] = [];

  const addCurve = (pts: Vec3[], opts?: { stroke?: string; strokeWidth?: number; dash?: string; closed?: boolean }) => {
    const rotated = pts.map(rot);
    const projected = rotated.map(proj);
    // Break into front and back segments for accurate dashed hidden-back rendering
    let currFront: string[] = [];
    let currBack: string[] = [];
    const flushFront = () => {
      if (currFront.length >= 2) {
        curves.push({
          d: `M ${currFront.join(' L ')}`,
          depth: 0.5,
          hidden: false,
          stroke: opts?.stroke,
          strokeWidth: opts?.strokeWidth,
          dash: opts?.dash,
        });
      }
      currFront = [];
    };
    const flushBack = () => {
      if (currBack.length >= 2) {
        curves.push({
          d: `M ${currBack.join(' L ')}`,
          depth: -0.5,
          hidden: true,
          stroke: opts?.stroke,
          strokeWidth: opts?.strokeWidth,
          dash: opts?.dash || '4 3',
        });
      }
      currBack = [];
    };

    const count = opts?.closed ? projected.length : projected.length;
    for (let i = 0; i < count; i++) {
      const p = projected[i];
      const next = projected[(i + 1) % projected.length];
      const ptStr = `${p.sx.toFixed(1)} ${p.sy.toFixed(1)}`;
      const isFront = p.z >= -0.02;
      if (isFront) {
        if (currBack.length > 0) {
          currBack.push(ptStr);
          flushBack();
        }
        currFront.push(ptStr);
      } else {
        if (currFront.length > 0) {
          currFront.push(ptStr);
          flushFront();
        }
        currBack.push(ptStr);
      }
      if (i === count - 1 && opts?.closed && next) {
        const nStr = `${next.sx.toFixed(1)} ${next.sy.toFixed(1)}`;
        if (currFront.length > 0) currFront.push(nStr);
        if (currBack.length > 0) currBack.push(nStr);
      }
    }
    flushFront();
    flushBack();
  };

  // --- SPHERE ---
  if (shapeId === 'sphere') {
    const r = 1.18;
    // Latitude rings (-60°, -30°, 0°, 30°, 60°)
    for (const latDeg of [-55, -28, 0, 28, 55]) {
      const lat = latDeg * DEG;
      const ry = Math.sin(lat) * r;
      const rr = Math.cos(lat) * r;
      const pts: Vec3[] = [];
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        pts.push({ x: rr * Math.cos(a), y: ry, z: rr * Math.sin(a) });
      }
      addCurve(pts, {
        strokeWidth: latDeg === 0 ? 1.5 : 0.85,
        dash: latDeg === 0 ? undefined : '2 2',
        closed: true,
      });
    }
    // Longitude meridians
    for (const lonDeg of [0, 60, 120]) {
      const lon = lonDeg * DEG;
      const pts: Vec3[] = [];
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const x0 = r * Math.cos(a);
        const y0 = r * Math.sin(a);
        pts.push({ x: x0 * Math.cos(lon), y: y0, z: x0 * Math.sin(lon) });
      }
      addCurve(pts, { strokeWidth: 0.9, closed: true });
    }
    // Radius vector along +X
    const p0 = proj(rot({ x: 0, y: 0, z: 0 }));
    const pr = proj(rot({ x: r, y: 0, z: 0 }));
    edges.push({
      x1: p0.sx,
      y1: p0.sy,
      x2: pr.sx,
      y2: pr.sy,
      depth: 10,
      hidden: false,
      stroke: '#DC2626',
      strokeWidth: 1.8,
    });
    atoms.push({ cx: p0.sx, cy: p0.sy, r: 3, depth: 10, fill: '#0F172A', highlight: '#FFFFFF', kind: 'corner' });
    atoms.push({ cx: pr.sx, cy: pr.sy, r: 3, depth: 10, fill: '#DC2626', highlight: '#FCA5A5', kind: 'body' });
    return { faces, edges, atoms, curves };
  }

  // --- HEMISPHERE ---
  if (shapeId === 'hemisphere') {
    const r = 1.18;
    const segs = 32;
    const verts: Vec3[] = [];
    const latSteps = 8;
    for (let il = 0; il <= latSteps; il++) {
      // 0 = equator (y=0.25), latSteps = bottom pole (y=-r+0.25)
      const phi = (il / latSteps) * (Math.PI / 2);
      const y = 0.35 - Math.sin(phi) * r;
      const rr = Math.cos(phi) * r;
      for (let is = 0; is < segs; is++) {
        const th = (is / segs) * Math.PI * 2;
        verts.push({ x: rr * Math.cos(th), y, z: rr * Math.sin(th) });
      }
    }
    const rVerts = verts.map(rot);
    const pVerts = rVerts.map(proj);
    for (let il = 0; il < latSteps; il++) {
      for (let is = 0; is < segs; is++) {
        const next = (is + 1) % segs;
        const i0 = il * segs + is;
        const i1 = il * segs + next;
        const i2 = (il + 1) * segs + next;
        const i3 = (il + 1) * segs + is;
        const n = cross(sub(rVerts[i1], rVerts[i0]), sub(rVerts[i3], rVerts[i0]));
        const avgZ = (rVerts[i0].z + rVerts[i1].z + rVerts[i2].z + rVerts[i3].z) / 4;
        // Outer normal points outward
        const sign = n.z;
        if (sign >= -0.05) {
          faces.push({
            points: `${pVerts[i0].sx.toFixed(1)},${pVerts[i0].sy.toFixed(1)} ${pVerts[i1].sx.toFixed(1)},${pVerts[i1].sy.toFixed(1)} ${pVerts[i2].sx.toFixed(1)},${pVerts[i2].sy.toFixed(1)} ${pVerts[i3].sx.toFixed(1)},${pVerts[i3].sy.toFixed(1)}`,
            depth: avgZ,
            shade: shadeFromNormal(n),
            strokeWidth: 0.15,
          });
        }
      }
    }
    // Flat circular top cap
    const capIdx = Array.from({ length: segs }, (_, i) => i);
    const capAvgZ = capIdx.reduce((s, i) => s + rVerts[i].z, 0) / segs;
    const capN = cross(sub(rVerts[1], rVerts[0]), sub(rVerts[2], rVerts[0]));
    faces.push({
      points: capIdx.map((i) => `${pVerts[i].sx.toFixed(1)},${pVerts[i].sy.toFixed(1)}`).join(' '),
      depth: capAvgZ,
      shade: capN.z >= 0 ? shadeFromNormal(capN) : 0.72,
      strokeWidth: 1.5,
      isBack: capN.z < 0,
    });
    // Crisp equator rim
    const rimPts = Array.from({ length: segs }, (_, i) => ({
      x: r * Math.cos((i / segs) * Math.PI * 2),
      y: 0.35,
      z: r * Math.sin((i / segs) * Math.PI * 2),
    }));
    addCurve(rimPts, { strokeWidth: 1.8, closed: true });
    // Center & radius vector
    const cPt = proj(rot({ x: 0, y: 0.35, z: 0 }));
    const rPt = proj(rot({ x: r, y: 0.35, z: 0 }));
    edges.push({
      x1: cPt.sx,
      y1: cPt.sy,
      x2: rPt.sx,
      y2: rPt.sy,
      depth: 8,
      hidden: false,
      stroke: '#DC2626',
      strokeWidth: 1.7,
    });
    atoms.push({ cx: cPt.sx, cy: cPt.sy, r: 2.8, depth: 8, fill: '#0F172A', highlight: '#fff', kind: 'corner' });
    faces.sort((a, b) => a.depth - b.depth);
    return { faces, edges, atoms, curves };
  }

  // --- POLYHEDRA & EXTRUDED SOLIDS ---
  let mesh: MeshDef;
  let extraAxis: [Vec3, Vec3] | null = null;
  let curvedRings: Vec3[][] = [];

  switch (shapeId) {
    case 'cube':
    case 'crystal-bcc':
    case 'crystal-fcc':
      mesh = buildBoxMesh(0.86, 0.86, 0.86);
      break;
    case 'cuboid':
      mesh = buildBoxMesh(1.12, 0.72, 0.72);
      break;
    case 'cylinder': {
      const segs = 30;
      mesh = buildCylinderMesh(0.78, 0.78, 0.92, segs);
      curvedRings = [
        Array.from({ length: segs }, (_, i) => ({
          x: 0.78 * Math.cos((i / segs) * Math.PI * 2),
          y: 0.92,
          z: 0.78 * Math.sin((i / segs) * Math.PI * 2),
        })),
        Array.from({ length: segs }, (_, i) => ({
          x: 0.78 * Math.cos((i / segs) * Math.PI * 2),
          y: -0.92,
          z: 0.78 * Math.sin((i / segs) * Math.PI * 2),
        })),
      ];
      extraAxis = [{ x: 0, y: 0.92, z: 0 }, { x: 0, y: -0.92, z: 0 }];
      break;
    }
    case 'cone': {
      const segs = 30;
      mesh = buildConeMesh(0.88, 0.98, segs);
      curvedRings = [
        Array.from({ length: segs }, (_, i) => ({
          x: 0.88 * Math.cos((i / segs) * Math.PI * 2),
          y: -0.98,
          z: 0.88 * Math.sin((i / segs) * Math.PI * 2),
        })),
      ];
      extraAxis = [{ x: 0, y: 0.98, z: 0 }, { x: 0, y: -0.98, z: 0 }];
      break;
    }
    case 'frustum': {
      const segs = 30;
      mesh = buildCylinderMesh(0.52, 0.96, 0.92, segs);
      curvedRings = [
        Array.from({ length: segs }, (_, i) => ({
          x: 0.52 * Math.cos((i / segs) * Math.PI * 2),
          y: 0.92,
          z: 0.52 * Math.sin((i / segs) * Math.PI * 2),
        })),
        Array.from({ length: segs }, (_, i) => ({
          x: 0.96 * Math.cos((i / segs) * Math.PI * 2),
          y: -0.92,
          z: 0.96 * Math.sin((i / segs) * Math.PI * 2),
        })),
      ];
      extraAxis = [{ x: 0, y: 0.92, z: 0 }, { x: 0, y: -0.92, z: 0 }];
      break;
    }
    case 'triangular-prism': {
      const verts: Vec3[] = [
        { x: -1.0, y: 0.82, z: 0 },
        { x: -1.0, y: -0.68, z: -0.82 },
        { x: -1.0, y: -0.68, z: 0.82 },
        { x: 1.0, y: 0.82, z: 0 },
        { x: 1.0, y: -0.68, z: -0.82 },
        { x: 1.0, y: -0.68, z: 0.82 },
      ];
      mesh = {
        verts,
        faces: ensureOutwardWinding(verts, [
          [0, 1, 2],
          [3, 5, 4],
          [0, 3, 4, 1],
          [1, 4, 5, 2],
          [2, 5, 3, 0],
        ]),
      };
      break;
    }
    case 'square-pyramid': {
      const verts: Vec3[] = [
        { x: 0, y: 1.02, z: 0 },
        { x: -0.86, y: -0.78, z: -0.86 },
        { x: 0.86, y: -0.78, z: -0.86 },
        { x: 0.86, y: -0.78, z: 0.86 },
        { x: -0.86, y: -0.78, z: 0.86 },
      ];
      mesh = {
        verts,
        faces: ensureOutwardWinding(verts, [
          [1, 2, 3, 4],
          [0, 1, 2],
          [0, 2, 3],
          [0, 3, 4],
          [0, 4, 1],
        ]),
      };
      extraAxis = [{ x: 0, y: 1.02, z: 0 }, { x: 0, y: -0.78, z: 0 }];
      break;
    }
    case 'tetrahedron': {
      const s = 0.72;
      const verts: Vec3[] = [
        { x: 0, y: 1.08, z: 0 },
        { x: -1.0 * s, y: -0.58, z: -0.72 * s },
        { x: 1.0 * s, y: -0.58, z: -0.72 * s },
        { x: 0, y: -0.58, z: 1.38 * s },
      ];
      // Center centroid nicely at origin
      const avgY = verts.reduce((acc, v) => acc + v.y, 0) / 4;
      const centered = verts.map((v) => ({ x: v.x * 1.18, y: (v.y - avgY) * 1.18, z: v.z * 1.18 }));
      mesh = {
        verts: centered,
        faces: ensureOutwardWinding(centered, [
          [0, 1, 2],
          [0, 2, 3],
          [0, 3, 1],
          [1, 3, 2],
        ]),
      };
      break;
    }
    case 'octahedron': {
      const s = 1.14;
      const verts: Vec3[] = [
        { x: 0, y: s * 1.08, z: 0 },
        { x: 0, y: -s * 1.08, z: 0 },
        { x: -s * 0.85, y: 0, z: -s * 0.85 },
        { x: s * 0.85, y: 0, z: -s * 0.85 },
        { x: s * 0.85, y: 0, z: s * 0.85 },
        { x: -s * 0.85, y: 0, z: s * 0.85 },
      ];
      mesh = {
        verts,
        faces: ensureOutwardWinding(verts, [
          [0, 2, 3],
          [0, 3, 4],
          [0, 4, 5],
          [0, 5, 2],
          [1, 3, 2],
          [1, 4, 3],
          [1, 5, 4],
          [1, 2, 5],
        ]),
      };
      break;
    }
    default:
      mesh = buildBoxMesh(0.86, 0.86, 0.86);
  }

  const rVerts = mesh.verts.map(rot);
  const pVerts = rVerts.map(proj);

  const isCurved = shapeId === 'cylinder' || shapeId === 'cone' || shapeId === 'frustum';

  const faceFrontFlags = mesh.faces.map((f) => {
    const n = cross(sub(rVerts[f[1]], rVerts[f[0]]), sub(rVerts[f[2]], rVerts[f[0]]));
    return { normal: n, front: n.z >= 0 };
  });

  mesh.faces.forEach((f, idx) => {
    const avgZ = f.reduce((s, i) => s + rVerts[i].z, 0) / f.length;
    const { normal, front } = faceFrontFlags[idx];
    const shade = front ? shadeFromNormal(normal) : 0.62;
    faces.push({
      points: f.map((i) => `${pVerts[i].sx.toFixed(1)},${pVerts[i].sy.toFixed(1)}`).join(' '),
      depth: avgZ,
      shade,
      strokeWidth: isCurved ? 0.18 : 0,
      isBack: !front,
    });
  });

  // Sort painter's order (back to front)
  faces.sort((a, b) => a.depth - b.depth);

  // Polyhedron edges with exact hidden-line detection
  if (!isCurved) {
    const allEdges = mesh.edges ?? extractEdgesFromFaces(mesh.faces);
    const edgeFrontCount = new Map<string, number>();
    mesh.faces.forEach((f, fi) => {
      if (!faceFrontFlags[fi].front) return;
      for (let i = 0; i < f.length; i++) {
        const a = f[i];
        const b = f[(i + 1) % f.length];
        const key = a < b ? `${a}-${b}` : `${b}-${a}`;
        edgeFrontCount.set(key, (edgeFrontCount.get(key) || 0) + 1);
      }
    });

    for (const [a, b] of allEdges) {
      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
      const isHidden = (edgeFrontCount.get(key) || 0) === 0;
      if (isHidden && !showHidden) continue;
      edges.push({
        x1: pVerts[a].sx,
        y1: pVerts[a].sy,
        x2: pVerts[b].sx,
        y2: pVerts[b].sy,
        depth: (rVerts[a].z + rVerts[b].z) / 2,
        hidden: isHidden,
      });
    }
  } else {
    // Draw crisp silhouette side generators + top/bottom rims
    for (const ring of curvedRings) {
      addCurve(ring, { strokeWidth: 1.7, closed: true });
    }
    // Add left/right silhouette edges for cylinder / frustum / cone
    if (shapeId === 'cone') {
      const apex = pVerts[0];
      let minX = pVerts[1];
      let maxX = pVerts[1];
      for (let i = 2; i < pVerts.length; i++) {
        if (pVerts[i].sx < minX.sx) minX = pVerts[i];
        if (pVerts[i].sx > maxX.sx) maxX = pVerts[i];
      }
      edges.push({ x1: apex.sx, y1: apex.sy, x2: minX.sx, y2: minX.sy, depth: 8, hidden: false });
      edges.push({ x1: apex.sx, y1: apex.sy, x2: maxX.sx, y2: maxX.sy, depth: 8, hidden: false });
    } else {
      const segs = 30;
      let minBot = 0;
      let maxBot = 0;
      let minTop = segs;
      let maxTop = segs;
      for (let i = 0; i < segs; i++) {
        if (pVerts[i].sx < pVerts[minBot].sx) minBot = i;
        if (pVerts[i].sx > pVerts[maxBot].sx) maxBot = i;
        if (pVerts[segs + i].sx < pVerts[minTop].sx) minTop = segs + i;
        if (pVerts[segs + i].sx > pVerts[maxTop].sx) maxTop = segs + i;
      }
      edges.push({ x1: pVerts[minBot].sx, y1: pVerts[minBot].sy, x2: pVerts[minTop].sx, y2: pVerts[minTop].sy, depth: 8, hidden: false });
      edges.push({ x1: pVerts[maxBot].sx, y1: pVerts[maxBot].sy, x2: pVerts[maxTop].sx, y2: pVerts[maxTop].sy, depth: 8, hidden: false });
    }
  }

  // Optional dashed altitude/axis line
  if (extraAxis && showHidden) {
    const pA = proj(rot(extraAxis[0]));
    const pB = proj(rot(extraAxis[1]));
    edges.push({
      x1: pA.sx,
      y1: pA.sy,
      x2: pB.sx,
      y2: pB.sy,
      depth: 0,
      hidden: true,
      strokeWidth: 1.25,
    });
  }

  // Crystal lattice atoms (depth-sorted)
  if (shapeId === 'crystal-bcc' || shapeId === 'crystal-fcc') {
    const h = 0.86;
    const cornerCoords: Vec3[] = [
      { x: -h, y: -h, z: -h },
      { x: h, y: -h, z: -h },
      { x: h, y: h, z: -h },
      { x: -h, y: h, z: -h },
      { x: -h, y: -h, z: h },
      { x: h, y: -h, z: h },
      { x: h, y: h, z: h },
      { x: -h, y: h, z: h },
    ];
    for (const c of cornerCoords) {
      const rv = rot(c);
      const pv = proj(rv);
      atoms.push({
        cx: pv.sx,
        cy: pv.sy,
        r: (shapeId === 'crystal-bcc' ? 6.2 : 5.6) * pv.factor,
        depth: rv.z,
        fill: shapeId === 'crystal-bcc' ? '#1D4ED8' : '#059669',
        highlight: shapeId === 'crystal-bcc' ? '#93C5FD' : '#6EE7B7',
        kind: 'corner',
      });
    }
    if (shapeId === 'crystal-bcc') {
      const rv = rot({ x: 0, y: 0, z: 0 });
      const pv = proj(rv);
      atoms.push({
        cx: pv.sx,
        cy: pv.sy,
        r: 10.5 * pv.factor,
        depth: rv.z,
        fill: '#DC2626',
        highlight: '#FCA5A5',
        kind: 'body',
      });
      // Body diagonal guide
      if (showHidden) {
        const d0 = proj(rot(cornerCoords[0]));
        const d1 = proj(rot(cornerCoords[6]));
        edges.push({
          x1: d0.sx,
          y1: d0.sy,
          x2: d1.sx,
          y2: d1.sy,
          depth: 0,
          hidden: true,
          stroke: '#DC2626',
          strokeWidth: 1.15,
        });
      }
    } else {
      const faceCenters: Vec3[] = [
        { x: 0, y: 0, z: h },
        { x: 0, y: 0, z: -h },
        { x: h, y: 0, z: 0 },
        { x: -h, y: 0, z: 0 },
        { x: 0, y: h, z: 0 },
        { x: 0, y: -h, z: 0 },
      ];
      for (const fc of faceCenters) {
        const rv = rot(fc);
        const pv = proj(rv);
        atoms.push({
          cx: pv.sx,
          cy: pv.sy,
          r: 7.4 * pv.factor,
          depth: rv.z,
          fill: '#F59E0B',
          highlight: '#FDE68A',
          kind: 'face',
        });
      }
    }
    atoms.sort((a, b) => a.depth - b.depth);
  }

  return { faces, edges, atoms, curves };
}
