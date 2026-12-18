export interface Vec3D {
  x: number;
  y: number;
  z: number;
}

export type Vec3 = Vec3D;

export interface VectorAnalysis {
  vector: Vec3D;
  magnitude: number;
  unitVector: Vec3D;
  unit?: Vec3D;
  alphaDeg: number;
  betaDeg: number;
  gammaDeg: number;
  azimuthDeg: number;
  elevationDeg: number;
  compassLabel: string;
}

export interface VectorPairAnalysis {
  a: VectorAnalysis;
  b: VectorAnalysis;
  sum: Vec3D;
  diff: Vec3D;
  dot: number;
  cross: Vec3D;
  crossMagnitude: number;
  angleBetweenDeg: number;
  scalarProjAonB: number;
  vectorProjAonB: Vec3D;
}

export interface VectorPreset {
  id: string;
  label: string;
  mode: '2d' | '3d';
  vecA: string;
  vecB: string;
  a?: string;
  b?: string;
}

export const VECTOR_PRESETS: VectorPreset[] = [
  { id: '2d-ortho', label: '2D 3-4-5 & Orthogonal', mode: '2d', vecA: '3i + 4j', vecB: '-4i + 3j' },
  { id: '3d-diag', label: '3D Cube Diagonal', mode: '3d', vecA: 'i + j + k', vecB: '2i - j + 3k' },
  { id: 'torque', label: 'Torque τ = r × F', mode: '3d', vecA: '2i + 3j - k', vecB: '-i + 4j + 2k' },
  { id: 'lorentz', label: 'Lorentz Force v × B', mode: '3d', vecA: '4i - 2j + 0k', vecB: '0i + 0j + 3k' },
];

export function parseVectorString(raw: string): Vec3D {
  const s = raw.trim().replace(/[()[\]]/g, '').replace(/[îĵǩĥ]/g, (c) => (c === 'î' ? 'i' : c === 'ĵ' ? 'j' : 'k'));
  if (!s) return { x: 0, y: 0, z: 0 };

  if (/^[-+]?\d*\.?\d+(?:e[-+]?\d+)?(\s*,\s*[-+]?\d*\.?\d+(?:e[-+]?\d+)?){1,2}$/i.test(s)) {
    const parts = s.split(',').map((p) => parseFloat(p.trim()) || 0);
    return { x: parts[0] || 0, y: parts[1] || 0, z: parts[2] || 0 };
  }

  let x = 0;
  let y = 0;
  let z = 0;
  const cleaned = s.replace(/\s+/g, '').replace(/\*/g, '');
  const regex = /([+-]?(?:\d+(?:\.\d+)?|\.\d+)?)(i|j|k)/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(cleaned)) !== null) {
    const numStr = match[1];
    const axis = match[2].toLowerCase();
    const val = numStr === '' || numStr === '+' ? 1 : numStr === '-' ? -1 : parseFloat(numStr);
    if (!Number.isFinite(val)) continue;
    if (axis === 'i') x += val;
    if (axis === 'j') y += val;
    if (axis === 'k') z += val;
  }
  return { x, y, z };
}

function fmtComp(v: number, axis: string, isFirst: boolean): string {
  const abs = Math.abs(v);
  if (abs < 1e-9) return '';
  const sign = v < 0 ? (isFirst ? '-' : ' - ') : isFirst ? '' : ' + ';
  const coeff = Math.abs(abs - 1) < 1e-6 ? '' : Number(abs.toFixed(3)).toString();
  return `${sign}${coeff}${axis}`;
}

export function formatVector(v: Vec3D): string {
  const parts = [
    fmtComp(v.x, 'î', true),
    fmtComp(v.y, 'ĵ', Math.abs(v.x) < 1e-9),
    fmtComp(v.z, 'k̂', Math.abs(v.x) < 1e-9 && Math.abs(v.y) < 1e-9),
  ].join('');
  return parts || '0';
}

export function analyzeVector(v: Vec3D): VectorAnalysis {
  const mag = Math.hypot(v.x, v.y, v.z);
  const u: Vec3D = mag > 1e-12 ? { x: v.x / mag, y: v.y / mag, z: v.z / mag } : { x: 0, y: 0, z: 0 };
  const alphaDeg = mag > 1e-12 ? (Math.acos(Math.max(-1, Math.min(1, u.x))) * 180) / Math.PI : 0;
  const betaDeg = mag > 1e-12 ? (Math.acos(Math.max(-1, Math.min(1, u.y))) * 180) / Math.PI : 0;
  const gammaDeg = mag > 1e-12 ? (Math.acos(Math.max(-1, Math.min(1, u.z))) * 180) / Math.PI : 0;
  const azimuthDeg = (Math.atan2(v.y, v.x) * 180) / Math.PI;
  const xyMag = Math.hypot(v.x, v.y);
  const elevationDeg = mag > 1e-12 ? (Math.atan2(v.z, xyMag) * 180) / Math.PI : 0;
  const q = v.x >= 0 ? (v.y >= 0 ? 'Q1' : 'Q4') : v.y >= 0 ? 'Q2' : 'Q3';
  const compassLabel = `${Math.abs(azimuthDeg).toFixed(1)}° (${q}), ${Math.abs(elevationDeg).toFixed(1)}° ${
    elevationDeg >= 0 ? 'above' : 'below'
  } XY-plane`;

  return {
    vector: v,
    magnitude: mag,
    unitVector: u,
    unit: u,
    alphaDeg,
    betaDeg,
    gammaDeg,
    azimuthDeg,
    elevationDeg,
    compassLabel,
  };
}

export function analyzeVectorPair(va: Vec3D, vb: Vec3D): VectorPairAnalysis {
  const a = analyzeVector(va);
  const b = analyzeVector(vb);
  const sum: Vec3D = { x: va.x + vb.x, y: va.y + vb.y, z: va.z + vb.z };
  const diff: Vec3D = { x: va.x - vb.x, y: va.y - vb.y, z: va.z - vb.z };
  const dot = va.x * vb.x + va.y * vb.y + va.z * vb.z;
  const cross: Vec3D = {
    x: va.y * vb.z - va.z * vb.y,
    y: va.z * vb.x - va.x * vb.z,
    z: va.x * vb.y - va.y * vb.x,
  };
  const crossMagnitude = Math.hypot(cross.x, cross.y, cross.z);
  const denom = a.magnitude * b.magnitude;
  const angleBetweenDeg = denom > 1e-12 ? (Math.acos(Math.max(-1, Math.min(1, dot / denom))) * 180) / Math.PI : 0;
  const scalarProjAonB = b.magnitude > 1e-12 ? dot / b.magnitude : 0;
  const bSq = vb.x * vb.x + vb.y * vb.y + vb.z * vb.z;
  const scale = bSq > 1e-12 ? dot / bSq : 0;
  const vectorProjAonB: Vec3D = { x: vb.x * scale, y: vb.y * scale, z: vb.z * scale };

  return {
    a,
    b,
    sum,
    diff,
    dot,
    cross,
    crossMagnitude,
    angleBetweenDeg,
    scalarProjAonB,
    vectorProjAonB,
  };
}
