import {
  CustomPathSpec,
  ShapeKind,
  ShapeParams,
  Vec2Tuple,
  Vec3Tuple,
} from '../types/studio';

const JAVA_MATH_SCOPE = {
  ...Math,
  pow: Math.pow,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  atan2: Math.atan2,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  abs: Math.abs,
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  log: Math.log,
  ln: Math.log,
  log10: Math.log10,
  log1p: Math.log1p,
  exp: Math.exp,
  expm1: Math.expm1,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  rint: Math.round,
  signum: Math.sign,
  hypot: Math.hypot,
  min: Math.min,
  max: Math.max,
  random: Math.random,
  toRadians: (deg: number) => (deg * Math.PI) / 180,
  toDegrees: (rad: number) => (rad * 180) / Math.PI,
  PI: Math.PI,
  E: Math.E,
};

function sanitizeVarIdentifier(key: string): boolean {
  return /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key) && key !== 'Math';
}

export function evalMathExpr(
  rawExpr: string | undefined,
  vars: Record<string, number> = {},
  fallback = 0,
  arrays: Record<string, number[]> = {}
): number {
  if (!rawExpr || !rawExpr.trim()) return fallback;
  try {
    let expr = rawExpr.trim();
    // Convert mathematical ^ exponentiation when used cleanly as power (unless bitwise xor helper bxor)
    expr = expr.replace(/\^/g, '**');
    // Implicit multiplication like 2x -> 2*x, 2( -> 2*(, )x -> )*x without touching identifiers like log10(x) or atan2(y,x)
    expr = expr.replace(/(?<![a-zA-Z0-9_$])(\d+(?:\.\d+)?)([a-zA-Z(])/g, '$1*$2');
    expr = expr.replace(/(\))(\d|[a-zA-Z(])/g, '$1*$2');

    const reservedNames = new Set([
      'Math', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2',
      'sinh', 'cosh', 'tanh', 'abs', 'sqrt', 'cbrt', 'pow', 'log', 'ln', 'log10',
      'exp', 'floor', 'ceil', 'round', 'rint', 'signum', 'hypot', 'min', 'max',
      'random', 'toRadians', 'toDegrees', 'bxor', 'pi', 'PI', 'tau', 'e', 'E',
      'true', 'false', 'time',
      ...Object.keys(vars),
      ...Object.keys(arrays),
    ]);
    expr = expr.replace(/\b([a-zA-Z]{2,3})\b/g, (tok) => {
      if (reservedNames.has(tok)) return tok;
      const chars = tok.split('');
      if (chars.every((c) => Object.prototype.hasOwnProperty.call(vars, c))) {
        return `(${chars.join('*')})`;
      }
      return tok;
    });

    const safeVarEntries = Object.entries(vars).filter(([k]) => sanitizeVarIdentifier(k));
    const safeArrEntries = Object.entries(arrays).filter(
      ([k]) => sanitizeVarIdentifier(k) && !Object.prototype.hasOwnProperty.call(vars, k)
    );

    const argNames = [
      'Math',
      'sin',
      'cos',
      'tan',
      'asin',
      'acos',
      'atan',
      'atan2',
      'sinh',
      'cosh',
      'tanh',
      'abs',
      'sqrt',
      'cbrt',
      'pow',
      'log',
      'ln',
      'log10',
      'exp',
      'floor',
      'ceil',
      'round',
      'rint',
      'signum',
      'hypot',
      'min',
      'max',
      'random',
      'toRadians',
      'toDegrees',
      'bxor',
      'pi',
      'PI',
      'tau',
      'e',
      'E',
      ...safeVarEntries.map(([k]) => k),
      ...safeArrEntries.map(([k]) => k),
    ];

    const argVals = [
      JAVA_MATH_SCOPE,
      Math.sin,
      Math.cos,
      Math.tan,
      Math.asin,
      Math.acos,
      Math.atan,
      Math.atan2,
      Math.sinh,
      Math.cosh,
      Math.tanh,
      Math.abs,
      Math.sqrt,
      Math.cbrt,
      Math.pow,
      Math.log10,
      Math.log,
      Math.log10,
      Math.exp,
      Math.floor,
      Math.ceil,
      Math.round,
      Math.round,
      Math.sign,
      Math.hypot,
      Math.min,
      Math.max,
      Math.random,
      (deg: number) => (deg * Math.PI) / 180,
      (rad: number) => (rad * 180) / Math.PI,
      (a: number, b: number) => a ^ b,
      Math.PI,
      Math.PI,
      Math.PI * 2,
      Math.E,
      Math.E,
      ...safeVarEntries.map(([, v]) => v),
      ...safeArrEntries.map(([, a]) => a),
    ];

    const fn = new Function(...argNames, `"use strict"; return Number(${expr});`);
    const res = Number(fn(...argVals));
    return Number.isFinite(res) ? res : fallback;
  } catch {
    const parsed = parseFloat(rawExpr);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
}

export function evalBoolCondition(
  rawCond: string | undefined,
  vars: Record<string, number> = {},
  arrays: Record<string, number[]> = {}
): boolean {
  if (!rawCond || !rawCond.trim()) return true;
  try {
    const cond = rawCond
      .trim()
      .replace(/(?<![<>!=])=(?!=)/g, '===')
      .replace(/\bAND\b/gi, '&&')
      .replace(/\bOR\b/gi, '||');

    const safeVarEntries = Object.entries(vars).filter(([k]) => sanitizeVarIdentifier(k));
    const safeArrEntries = Object.entries(arrays).filter(
      ([k]) => sanitizeVarIdentifier(k) && !Object.prototype.hasOwnProperty.call(vars, k)
    );

    const names = [
      'Math',
      'pi',
      'PI',
      'e',
      'E',
      'abs',
      'sin',
      'cos',
      'tan',
      'sqrt',
      'pow',
      'floor',
      'ceil',
      'round',
      'min',
      'max',
      ...safeVarEntries.map(([k]) => k),
      ...safeArrEntries.map(([k]) => k),
    ];
    const vals = [
      JAVA_MATH_SCOPE,
      Math.PI,
      Math.PI,
      Math.E,
      Math.E,
      Math.abs,
      Math.sin,
      Math.cos,
      Math.tan,
      Math.sqrt,
      Math.pow,
      Math.floor,
      Math.ceil,
      Math.round,
      Math.min,
      Math.max,
      ...safeVarEntries.map(([, v]) => v),
      ...safeArrEntries.map(([, a]) => a),
    ];

    const fn = new Function(...names, `"use strict"; return Boolean(${cond});`);
    return Boolean(fn(...vals));
  } catch {
    return false;
  }
}

export function sampleExplicitEquation2D(
  line: string,
  xMin = -2.2,
  xMax = 2.2,
  steps = 64
): Vec2Tuple[] {
  const clean = line.trim();
  if (!clean) return [];
  const xVertMatch = clean.match(/^x\s*=\s*(.+)$/i);
  if (xVertMatch) {
    const cx = evalMathExpr(xVertMatch[1], {}, 0);
    return [
      [cx, xMin],
      [cx, xMax],
    ];
  }
  const yMatch = clean.match(/^y\s*=\s*(.+)$/i);
  const rhs = yMatch ? yMatch[1] : clean;
  const pts: Vec2Tuple[] = [];
  for (let i = 0; i <= steps; i++) {
    const x = xMin + ((xMax - xMin) * i) / steps;
    const y = evalMathExpr(rhs, { x, t: x }, NaN);
    if (Number.isFinite(y) && Math.abs(y) < 50) {
      pts.push([x, y]);
    }
  }
  return pts;
}

export function sampleParametric2D(
  eqX: string,
  eqY: string,
  tMin = 0,
  tMax = Math.PI * 2,
  steps = 80
): Vec2Tuple[] {
  const pts: Vec2Tuple[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = tMin + ((tMax - tMin) * i) / steps;
    const x = evalMathExpr(eqX, { t, x: t }, 0);
    const y = evalMathExpr(eqY, { t, x: t }, 0);
    if (Number.isFinite(x) && Number.isFinite(y)) {
      pts.push([x, y]);
    }
  }
  return pts;
}

export function sampleParametric3D(
  eqX: string,
  eqY: string,
  eqZ: string,
  tMin = 0,
  tMax = Math.PI * 2,
  steps = 96
): Vec3Tuple[] {
  const pts: Vec3Tuple[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = tMin + ((tMax - tMin) * i) / steps;
    const x = evalMathExpr(eqX, { t, x: t }, 0);
    const y = evalMathExpr(eqY, { t, x: t }, 0);
    const z = evalMathExpr(eqZ, { t, x: t }, 0);
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
      pts.push([x, y, z]);
    }
  }
  return pts;
}

export function getDefaultShapeParams(kind: ShapeKind): ShapeParams {
  switch (kind) {
    case 'cube':
      return { side: 1.6 };
    case 'cuboid':
      return { width: 1.8, height: 1.2, depth: 1.4 };
    case 'sphere':
    case 'geodesic_sphere':
      return { radius: 1.2 };
    case 'hollow_sphere':
      return { radius: 1.3, innerRadius: 0.8, cutaway: true };
    case 'cylinder':
    case 'lathe_cylinder':
      return { radius: 0.9, height: 2.0 };
    case 'hollow_cylinder':
      return { radius: 1.1, innerRadius: 0.68, height: 2.0 };
    case 'cone':
      return { radius: 1.0, height: 2.1 };
    case 'torus':
      return { radius: 1.25, tubeRadius: 0.32 };
    case 'ellipsoid':
      return { rx: 1.4, ry: 0.95, rz: 1.1 };
    case 'pyramid':
      return { radius: 1.1, height: 1.9, sides: 4 };
    case 'prism':
    case 'extruded_hex':
      return { radius: 1.05, height: 1.9, sides: 6 };
    case 'circular_lamina':
      return { radius: 1.35 };
    case 'disc':
      return { radius: 1.4, thickness: 0.22 };
    case 'ring':
      return { radius: 1.4, innerRadius: 0.85, thickness: 0.14 };
    case 'rect_lamina':
    case 'triangle_lamina':
      return { width: 2.2, height: 1.6 };
    case 'polygon_lamina':
      return { radius: 1.35, sides: 6 };
    case 'ellipse_lamina':
      return { rx: 1.6, ry: 1.0 };
    case 'equation_shape':
      return {
        equationMode: 'explicit_2d',
        equationsText: 'y = 0.45 * x^2 - 0.8\ny = 1.2',
        eqX: '1.5*cos(t)',
        eqY: '1.1*sin(2*t)',
        eqZ: '1.5*sin(t)',
        tMin: -2.2,
        tMax: 2.2,
        closed: false,
      };
    default:
      return { width: 1.2, height: 1.6, depth: 1.0, radius: 1.0 };
  }
}

export interface ShapeParamField {
  key: keyof ShapeParams;
  label: string;
  min: number;
  max: number;
  step: number;
}

export function getShapeParamFields(kind: ShapeKind): ShapeParamField[] {
  switch (kind) {
    case 'cube':
      return [{ key: 'side', label: 'Side a (m)', min: 0.2, max: 6, step: 0.1 }];
    case 'sphere':
    case 'geodesic_sphere':
    case 'circular_lamina':
      return [{ key: 'radius', label: 'Radius R (m)', min: 0.2, max: 5, step: 0.1 }];
    case 'hollow_sphere':
      return [
        { key: 'radius', label: 'Outer R (m)', min: 0.3, max: 5, step: 0.1 },
        { key: 'innerRadius', label: 'Inner r (m)', min: 0.1, max: 4.5, step: 0.1 },
      ];
    case 'cylinder':
    case 'cone':
    case 'lathe_cylinder':
      return [
        { key: 'radius', label: 'Radius R (m)', min: 0.15, max: 4, step: 0.1 },
        { key: 'height', label: 'Height H (m)', min: 0.2, max: 8, step: 0.1 },
      ];
    case 'hollow_cylinder':
      return [
        { key: 'radius', label: 'Outer R (m)', min: 0.25, max: 4, step: 0.1 },
        { key: 'innerRadius', label: 'Inner r (m)', min: 0.1, max: 3.5, step: 0.1 },
        { key: 'height', label: 'Height H (m)', min: 0.2, max: 8, step: 0.1 },
      ];
    case 'torus':
      return [
        { key: 'radius', label: 'Major R (m)', min: 0.4, max: 4.5, step: 0.1 },
        { key: 'tubeRadius', label: 'Tube r (m)', min: 0.08, max: 1.5, step: 0.05 },
      ];
    case 'ellipsoid':
      return [
        { key: 'rx', label: 'Semi-a (m)', min: 0.2, max: 5, step: 0.1 },
        { key: 'ry', label: 'Semi-b (m)', min: 0.2, max: 5, step: 0.1 },
        { key: 'rz', label: 'Semi-c (m)', min: 0.2, max: 5, step: 0.1 },
      ];
    case 'pyramid':
    case 'prism':
    case 'extruded_hex':
      return [
        { key: 'radius', label: 'Radius R (m)', min: 0.2, max: 4, step: 0.1 },
        { key: 'height', label: 'Height H (m)', min: 0.2, max: 8, step: 0.1 },
        { key: 'sides', label: 'Sides n', min: 3, max: 16, step: 1 },
      ];
    case 'disc':
      return [
        { key: 'radius', label: 'Radius R (m)', min: 0.2, max: 5, step: 0.1 },
        { key: 'thickness', label: 'Thick t (m)', min: 0.05, max: 1.5, step: 0.05 },
      ];
    case 'ring':
      return [
        { key: 'radius', label: 'Outer R (m)', min: 0.3, max: 5, step: 0.1 },
        { key: 'innerRadius', label: 'Inner r (m)', min: 0.1, max: 4.5, step: 0.1 },
        { key: 'thickness', label: 'Thick t (m)', min: 0.04, max: 1.2, step: 0.04 },
      ];
    case 'rect_lamina':
    case 'triangle_lamina':
      return [
        { key: 'width', label: kind === 'triangle_lamina' ? 'Base (m)' : 'Width (m)', min: 0.2, max: 6, step: 0.1 },
        { key: 'height', label: 'Height (m)', min: 0.2, max: 6, step: 0.1 },
      ];
    case 'polygon_lamina':
      return [
        { key: 'radius', label: 'Radius R (m)', min: 0.2, max: 5, step: 0.1 },
        { key: 'sides', label: 'Sides n', min: 3, max: 20, step: 1 },
      ];
    case 'ellipse_lamina':
      return [
        { key: 'rx', label: 'Semi-a (m)', min: 0.2, max: 5, step: 0.1 },
        { key: 'ry', label: 'Semi-b (m)', min: 0.2, max: 5, step: 0.1 },
      ];
    case 'equation_shape':
      return [
        { key: 'tMin', label: 't / x min', min: -10, max: 10, step: 0.2 },
        { key: 'tMax', label: 't / x max', min: -10, max: 10, step: 0.2 },
      ];
    default:
      return [
        { key: 'width', label: 'Width (m)', min: 0.2, max: 6, step: 0.1 },
        { key: 'height', label: 'Height (m)', min: 0.2, max: 8, step: 0.1 },
        { key: 'depth', label: 'Depth (m)', min: 0.2, max: 6, step: 0.1 },
      ];
  }
}

export function resolveDimensionsFromParams(
  kind: ShapeKind,
  params: ShapeParams
): Vec3Tuple {
  switch (kind) {
    case 'cube': {
      const a = params.side ?? params.width ?? 1.6;
      return [a, a, a];
    }
    case 'sphere':
    case 'geodesic_sphere':
    case 'hollow_sphere': {
      const r = params.radius ?? 1.2;
      return [r * 2, r * 2, r * 2];
    }
    case 'cylinder':
    case 'hollow_cylinder':
    case 'cone':
    case 'pyramid':
    case 'prism':
    case 'lathe_cylinder':
    case 'extruded_hex': {
      const r = params.radius ?? 1.0;
      const h = params.height ?? 2.0;
      return [r * 2, h, r * 2];
    }
    case 'torus': {
      const r = params.radius ?? 1.25;
      const tr = params.tubeRadius ?? 0.32;
      return [(r + tr) * 2, tr * 2, (r + tr) * 2];
    }
    case 'ellipsoid': {
      const rx = params.rx ?? params.width ?? 1.4;
      const ry = params.ry ?? params.height ?? 1.0;
      const rz = params.rz ?? params.depth ?? 1.1;
      return [rx * 2, ry * 2, rz * 2];
    }
    case 'circular_lamina':
    case 'disc':
    case 'ring':
    case 'polygon_lamina': {
      const r = params.radius ?? 1.35;
      const t = params.thickness ?? 0.08;
      return [r * 2, t, r * 2];
    }
    case 'rect_lamina':
    case 'triangle_lamina': {
      const w = params.width ?? 2.0;
      const h = params.height ?? 1.5;
      return [w, h, 0.06];
    }
    case 'ellipse_lamina': {
      const rx = params.rx ?? params.width ?? 1.6;
      const ry = params.ry ?? params.height ?? 1.0;
      return [rx * 2, ry * 2, 0.06];
    }
    default:
      return [params.width ?? 1.2, params.height ?? 1.5, params.depth ?? 1.0];
  }
}

export function getDynamicShapeEquations(
  kind: ShapeKind,
  params: ShapeParams,
  dimensions: Vec3Tuple,
  position: Vec3Tuple,
  customPath?: CustomPathSpec
): { title: string; equations: string[]; metrics: string } {
  const [px, py, pz] = position.map((v) => Number(v.toFixed(2)));
  const shift = (axis: string, val: number) =>
    Math.abs(val) < 0.01 ? axis : val > 0 ? `(${axis} - ${val})` : `(${axis} + ${Math.abs(val)})`;

  const sx = shift('x', px);
  const sy = shift('y', py);
  const sz = shift('z', pz);

  switch (kind) {
    case 'cube': {
      const a = Number((params.side ?? dimensions[0]).toFixed(2));
      return {
        title: 'Cube Envelope',
        equations: [`max(|${sx}|, |y - ${(py + a / 2).toFixed(2)}|, |${sz}|) ≤ ${(a / 2).toFixed(2)}`],
        metrics: `a = ${a}m · V = ${(a ** 3).toFixed(2)}m³ · A = ${(6 * a * a).toFixed(2)}m²`,
      };
    }
    case 'sphere':
    case 'geodesic_sphere': {
      const r = Number((params.radius ?? dimensions[0] * 0.5).toFixed(2));
      return {
        title: 'Spherical Surface',
        equations: [`${sx}² + (y - ${(py + r).toFixed(2)})² + ${sz}² = ${(r * r).toFixed(2)}`],
        metrics: `R = ${r}m · V = ${((4 / 3) * Math.PI * r ** 3).toFixed(2)}m³`,
      };
    }
    case 'hollow_sphere': {
      const R = Number((params.radius ?? dimensions[0] * 0.5).toFixed(2));
      const r = Number(Math.min(R - 0.05, params.innerRadius ?? R * 0.62).toFixed(2));
      return {
        title: 'Concentric Spherical Shell',
        equations: [`${(r * r).toFixed(2)} ≤ ${sx}² + (y - ${(py + R).toFixed(2)})² + ${sz}² ≤ ${(R * R).toFixed(2)}`],
        metrics: `R=${R}m, r=${r}m · V=${(((4 / 3) * Math.PI) * (R ** 3 - r ** 3)).toFixed(2)}m³`,
      };
    }
    case 'cylinder':
    case 'lathe_cylinder': {
      const r = Number((params.radius ?? dimensions[0] * 0.5).toFixed(2));
      const h = Number((params.height ?? dimensions[1]).toFixed(2));
      return {
        title: 'Right Circular Cylinder',
        equations: [`${sx}² + ${sz}² = ${(r * r).toFixed(2)},  ${py} ≤ y ≤ ${(py + h).toFixed(2)}`],
        metrics: `R=${r}m, H=${h}m · V=${(Math.PI * r * r * h).toFixed(2)}m³`,
      };
    }
    case 'hollow_cylinder': {
      const R = Number((params.radius ?? dimensions[0] * 0.5).toFixed(2));
      const r = Number(Math.min(R - 0.05, params.innerRadius ?? R * 0.6).toFixed(2));
      const h = Number((params.height ?? dimensions[1]).toFixed(2));
      return {
        title: 'Annular Cylindrical Pipe',
        equations: [`${(r * r).toFixed(2)} ≤ ${sx}² + ${sz}² ≤ ${(R * R).toFixed(2)}, y ∈ [${py}, ${(py + h).toFixed(2)}]`],
        metrics: `R=${R}m, r=${r}m, H=${h}m · V=${(Math.PI * (R * R - r * r) * h).toFixed(2)}m³`,
      };
    }
    case 'cone': {
      const r = Number((params.radius ?? dimensions[0] * 0.5).toFixed(2));
      const h = Number((params.height ?? dimensions[1]).toFixed(2));
      const slope = Number((r / Math.max(0.1, h)).toFixed(2));
      return {
        title: 'Conical Surface',
        equations: [`√(${sx}² + ${sz}²) = ${slope}·(${(py + h).toFixed(2)} - y),  y ∈ [${py}, ${(py + h).toFixed(2)}]`],
        metrics: `R=${r}m, H=${h}m · V=${((Math.PI * r * r * h) / 3).toFixed(2)}m³`,
      };
    }
    case 'torus': {
      const R = Number((params.radius ?? dimensions[0] * 0.38).toFixed(2));
      const r = Number((params.tubeRadius ?? 0.32).toFixed(2));
      return {
        title: 'Toroidal Manifold',
        equations: [`(√(${sx}² + ${sz}²) - ${R})² + ${sy}² = ${(r * r).toFixed(2)}`],
        metrics: `R=${R}m, r=${r}m · V=${(2 * Math.PI * Math.PI * R * r * r).toFixed(2)}m³`,
      };
    }
    case 'ellipsoid': {
      const a = Number((params.rx ?? dimensions[0] * 0.5).toFixed(2));
      const b = Number((params.ry ?? dimensions[1] * 0.5).toFixed(2));
      const c = Number((params.rz ?? dimensions[2] * 0.5).toFixed(2));
      return {
        title: 'Triaxial Ellipsoid',
        equations: [`${sx}²/${(a * a).toFixed(2)} + ${sy}²/${(b * b).toFixed(2)} + ${sz}²/${(c * c).toFixed(2)} = 1`],
        metrics: `a=${a}, b=${b}, c=${c}m · V=${(((4 / 3) * Math.PI) * a * b * c).toFixed(2)}m³`,
      };
    }
    case 'circular_lamina':
    case 'disc': {
      const r = Number((params.radius ?? dimensions[0] * 0.5).toFixed(2));
      return {
        title: 'Planar Circular Lamina',
        equations: [`${sx}² + ${sz}² ≤ ${(r * r).toFixed(2)}  (y = ${py})`],
        metrics: `R=${r}m · Area=${(Math.PI * r * r).toFixed(2)}m²`,
      };
    }
    case 'ring': {
      const R = Number((params.radius ?? dimensions[0] * 0.5).toFixed(2));
      const r = Number((params.innerRadius ?? R * 0.6).toFixed(2));
      return {
        title: 'Annular Ring Lamina',
        equations: [`${(r * r).toFixed(2)} ≤ ${sx}² + ${sz}² ≤ ${(R * R).toFixed(2)}`],
        metrics: `R=${R}m, r=${r}m · Area=${(Math.PI * (R * R - r * r)).toFixed(2)}m²`,
      };
    }
    case 'ellipse_lamina': {
      const a = Number((params.rx ?? dimensions[0] * 0.5).toFixed(2));
      const b = Number((params.ry ?? dimensions[1] * 0.5).toFixed(2));
      return {
        title: 'Elliptical Lamina',
        equations: [`${sx}²/${(a * a).toFixed(2)} + ${sy}²/${(b * b).toFixed(2)} ≤ 1`],
        metrics: `a=${a}m, b=${b}m · Area=${(Math.PI * a * b).toFixed(2)}m²`,
      };
    }
    case 'equation_shape': {
      const mode = params.equationMode || 'explicit_2d';
      if (mode === 'explicit_2d' || mode === 'lines_2d') {
        const lines = (params.equationsText || 'y = 0.45 * x^2 - 0.8')
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);
        return {
          title: '2D Explicit Curve(s)',
          equations: lines.length > 0 ? lines : ['y = f(x)'],
          metrics: `Domain x ∈ [${params.tMin ?? -2.2}, ${params.tMax ?? 2.2}]`,
        };
      }
      return {
        title: mode === 'parametric_3d' ? '3D Parametric Curve' : '2D Parametric Curve',
        equations: [
          `r(t) = (${params.eqX || 'cos(t)'}, ${params.eqY || 'sin(t)'}${
            mode === 'parametric_3d' ? `, ${params.eqZ || 't/3'}` : ''
          })`,
        ],
        metrics: `t ∈ [${params.tMin ?? 0}, ${params.tMax ?? 6.28}]`,
      };
    }
    case 'custom_extrude': {
      const n = customPath?.points.length ?? 0;
      const d = customPath?.extrudeDepth ?? dimensions[2];
      return {
        title: 'Custom 2D Slice Extrusion',
        equations: [`P(u, v) extruded along N̂ · depth = ${d.toFixed(2)}m`],
        metrics: `${n} polygon vertices · thickness ${d.toFixed(2)}m`,
      };
    }
    default: {
      const [w, h, d] = dimensions.map((v) => Number(v.toFixed(2)));
      return {
        title: 'Parametric Solid Bounds',
        equations: [`${sx} ∈ [±${(w / 2).toFixed(2)}], y ∈ [${py}, ${(py + h).toFixed(2)}], ${sz} ∈ [±${(d / 2).toFixed(2)}]`],
        metrics: `${w} × ${h} × ${d} m`,
      };
    }
  }
}
