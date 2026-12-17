import {
  CustomSlicePathData,
  ShapeKind,
  ShapeParams,
  Vec3Tuple,
} from '../types/studio';
import { evalExpr } from './mathEval';

export interface ShapeParamFieldDef {
  key: keyof ShapeParams;
  label: string;
  min?: number;
  max?: number;
  step?: number;
  kind: 'number' | 'text' | 'select' | 'checkbox';
  options?: { value: string; label: string }[];
}

export function getDefaultShapeParams(kind: ShapeKind): ShapeParams {
  switch (kind) {
    case 'cube':
      return { width: 1.2 };
    case 'cuboid':
      return { width: 1.5, height: 2.0, depth: 1.0 };
    case 'sphere':
      return { radius: 0.9, radialSegments: 32 };
    case 'hollow_sphere':
      return { outerRadius: 1.1, innerRadius: 0.65, radialSegments: 32 };
    case 'cylinder':
      return { radius: 0.7, height: 2.0, radialSegments: 32 };
    case 'hollow_cylinder':
      return { outerRadius: 0.9, innerRadius: 0.55, height: 2.0, radialSegments: 32 };
    case 'cone':
      return { radius: 0.85, height: 2.1, radialSegments: 32 };
    case 'torus':
      return { radius: 0.95, tubeRadius: 0.28, radialSegments: 36 };
    case 'ellipsoid':
      return { rx: 1.1, ry: 0.75, rz: 0.85, radialSegments: 32 };
    case 'pyramid':
      return { radius: 0.95, height: 1.9, sides: 4 };
    case 'prism':
      return { radius: 0.85, height: 1.9, sides: 6 };
    case 'circular_lamina':
    case 'disc':
      return { radius: 1.1, thickness: 0.04, radialSegments: 48 };
    case 'ring':
      return { outerRadius: 1.15, innerRadius: 0.62, thickness: 0.04, radialSegments: 48 };
    case 'rect_lamina':
      return { width: 2.0, depth: 1.3, thickness: 0.04 };
    case 'triangle_lamina':
      return { radius: 1.1, thickness: 0.04, sides: 3 };
    case 'polygon_lamina':
      return { radius: 1.1, sides: 6, thickness: 0.04 };
    case 'ellipse_lamina':
      return { rx: 1.35, rz: 0.8, thickness: 0.04, radialSegments: 48 };
    case 'equation_shape':
      return {
        equationMode: 'parametric_3d',
        eqX: '1.6 * cos(t)',
        eqY: '0.45 * sin(2 * t)',
        eqZ: '1.6 * sin(t)',
        eqTMin: 0,
        eqTMax: 6.283,
        eqSteps: 64,
        eqTubeRadius: 0.09,
        eqClosed: true,
      };
    default:
      return { width: 1.2, height: 2.0, depth: 0.8 };
  }
}

export function getShapeParamFields(kind: ShapeKind): ShapeParamFieldDef[] {
  switch (kind) {
    case 'cube':
      return [{ key: 'width', label: 'Edge (a)', min: 0.1, max: 12, step: 0.1, kind: 'number' }];
    case 'cuboid':
      return [
        { key: 'width', label: 'Width (W)', min: 0.1, max: 16, step: 0.1, kind: 'number' },
        { key: 'height', label: 'Height (H)', min: 0.1, max: 16, step: 0.1, kind: 'number' },
        { key: 'depth', label: 'Depth (D)', min: 0.1, max: 16, step: 0.1, kind: 'number' },
      ];
    case 'sphere':
      return [{ key: 'radius', label: 'Radius (R)', min: 0.1, max: 10, step: 0.05, kind: 'number' }];
    case 'hollow_sphere':
      return [
        { key: 'outerRadius', label: 'Outer R', min: 0.2, max: 10, step: 0.05, kind: 'number' },
        { key: 'innerRadius', label: 'Inner r', min: 0.05, max: 9.5, step: 0.05, kind: 'number' },
      ];
    case 'cylinder':
      return [
        { key: 'radius', label: 'Radius (R)', min: 0.1, max: 8, step: 0.05, kind: 'number' },
        { key: 'height', label: 'Height (H)', min: 0.1, max: 16, step: 0.1, kind: 'number' },
      ];
    case 'hollow_cylinder':
      return [
        { key: 'outerRadius', label: 'Outer R', min: 0.2, max: 8, step: 0.05, kind: 'number' },
        { key: 'innerRadius', label: 'Inner r', min: 0.05, max: 7.5, step: 0.05, kind: 'number' },
        { key: 'height', label: 'Height (H)', min: 0.1, max: 16, step: 0.1, kind: 'number' },
      ];
    case 'cone':
      return [
        { key: 'radius', label: 'Base R', min: 0.1, max: 8, step: 0.05, kind: 'number' },
        { key: 'height', label: 'Height (H)', min: 0.1, max: 16, step: 0.1, kind: 'number' },
      ];
    case 'torus':
      return [
        { key: 'radius', label: 'Major R', min: 0.2, max: 8, step: 0.05, kind: 'number' },
        { key: 'tubeRadius', label: 'Tube r', min: 0.05, max: 3, step: 0.02, kind: 'number' },
      ];
    case 'ellipsoid':
      return [
        { key: 'rx', label: 'Semi-a (X)', min: 0.1, max: 10, step: 0.05, kind: 'number' },
        { key: 'ry', label: 'Semi-b (Y)', min: 0.1, max: 10, step: 0.05, kind: 'number' },
        { key: 'rz', label: 'Semi-c (Z)', min: 0.1, max: 10, step: 0.05, kind: 'number' },
      ];
    case 'pyramid':
    case 'prism':
      return [
        { key: 'radius', label: 'Radius (R)', min: 0.1, max: 8, step: 0.05, kind: 'number' },
        { key: 'height', label: 'Height (H)', min: 0.1, max: 16, step: 0.1, kind: 'number' },
        { key: 'sides', label: 'Sides (N)', min: 3, max: 24, step: 1, kind: 'number' },
      ];
    case 'circular_lamina':
    case 'disc':
      return [
        { key: 'radius', label: 'Radius (R)', min: 0.1, max: 10, step: 0.05, kind: 'number' },
        { key: 'thickness', label: 'Thickness', min: 0.01, max: 0.5, step: 0.01, kind: 'number' },
      ];
    case 'ring':
      return [
        { key: 'outerRadius', label: 'Outer R', min: 0.2, max: 10, step: 0.05, kind: 'number' },
        { key: 'innerRadius', label: 'Inner r', min: 0.05, max: 9.5, step: 0.05, kind: 'number' },
        { key: 'thickness', label: 'Thickness', min: 0.01, max: 0.5, step: 0.01, kind: 'number' },
      ];
    case 'rect_lamina':
      return [
        { key: 'width', label: 'Width (W)', min: 0.1, max: 16, step: 0.1, kind: 'number' },
        { key: 'depth', label: 'Depth (D)', min: 0.1, max: 16, step: 0.1, kind: 'number' },
        { key: 'thickness', label: 'Thickness', min: 0.01, max: 0.5, step: 0.01, kind: 'number' },
      ];
    case 'triangle_lamina':
    case 'polygon_lamina':
      return [
        { key: 'radius', label: 'Radius (R)', min: 0.1, max: 10, step: 0.05, kind: 'number' },
        { key: 'sides', label: 'Sides (N)', min: 3, max: 20, step: 1, kind: 'number' },
        { key: 'thickness', label: 'Thickness', min: 0.01, max: 0.5, step: 0.01, kind: 'number' },
      ];
    case 'ellipse_lamina':
      return [
        { key: 'rx', label: 'Semi-a (X)', min: 0.1, max: 10, step: 0.05, kind: 'number' },
        { key: 'rz', label: 'Semi-b (Z)', min: 0.1, max: 10, step: 0.05, kind: 'number' },
        { key: 'thickness', label: 'Thickness', min: 0.01, max: 0.5, step: 0.01, kind: 'number' },
      ];
    case 'equation_shape':
      return [
        {
          key: 'equationMode',
          label: 'Mode',
          kind: 'select',
          options: [
            { value: 'parametric_3d', label: 'Parametric 3D (x(t), y(t), z(t))' },
            { value: 'parametric_2d', label: 'Parametric 2D (x(t), z(t))' },
            { value: 'explicit_2d', label: 'Explicit y = f(x) (t as x)' },
          ],
        },
        { key: 'eqX', label: 'x(t)', kind: 'text' },
        { key: 'eqY', label: 'y(t)', kind: 'text' },
        { key: 'eqZ', label: 'z(t)', kind: 'text' },
        { key: 'eqTMin', label: 't min', min: -100, max: 100, step: 0.25, kind: 'number' },
        { key: 'eqTMax', label: 't max', min: -100, max: 100, step: 0.25, kind: 'number' },
        { key: 'eqTubeRadius', label: 'Tube r', min: 0.02, max: 0.5, step: 0.01, kind: 'number' },
        { key: 'eqClosed', label: 'Closed Loop', kind: 'checkbox' },
      ];
    default:
      return [
        { key: 'width', label: 'Width', min: 0.1, max: 16, step: 0.1, kind: 'number' },
        { key: 'height', label: 'Height', min: 0.1, max: 16, step: 0.1, kind: 'number' },
        { key: 'depth', label: 'Depth', min: 0.1, max: 16, step: 0.1, kind: 'number' },
      ];
  }
}

export function resolveDimensionsFromParams(
  kind: ShapeKind,
  params: ShapeParams,
  fallback: Vec3Tuple = [1.2, 1.8, 1.2]
): Vec3Tuple {
  const def = getDefaultShapeParams(kind);
  const p = { ...def, ...params };
  switch (kind) {
    case 'cube': {
      const a = p.width ?? fallback[0];
      return [a, a, a];
    }
    case 'sphere': {
      const d = (p.radius ?? 0.9) * 2;
      return [d, d, d];
    }
    case 'hollow_sphere': {
      const d = (p.outerRadius ?? 1.1) * 2;
      return [d, d, d];
    }
    case 'cylinder':
    case 'cone': {
      const d = (p.radius ?? 0.7) * 2;
      return [d, p.height ?? fallback[1], d];
    }
    case 'hollow_cylinder': {
      const d = (p.outerRadius ?? 0.9) * 2;
      return [d, p.height ?? fallback[1], d];
    }
    case 'torus': {
      const R = p.radius ?? 0.95;
      const r = p.tubeRadius ?? 0.28;
      return [(R + r) * 2, r * 2, (R + r) * 2];
    }
    case 'ellipsoid':
      return [(p.rx ?? 1) * 2, (p.ry ?? 0.75) * 2, (p.rz ?? 0.85) * 2];
    case 'pyramid':
    case 'prism': {
      const d = (p.radius ?? 0.85) * 2;
      return [d, p.height ?? 1.9, d];
    }
    case 'circular_lamina':
    case 'disc':
    case 'triangle_lamina':
    case 'polygon_lamina': {
      const d = (p.radius ?? 1.1) * 2;
      return [d, p.thickness ?? 0.04, d];
    }
    case 'ring': {
      const d = (p.outerRadius ?? 1.15) * 2;
      return [d, p.thickness ?? 0.04, d];
    }
    case 'rect_lamina':
      return [p.width ?? 2.0, p.thickness ?? 0.04, p.depth ?? 1.3];
    case 'ellipse_lamina':
      return [(p.rx ?? 1.35) * 2, p.thickness ?? 0.04, (p.rz ?? 0.8) * 2];
    default:
      return [p.width ?? fallback[0], p.height ?? fallback[1], p.depth ?? fallback[2]];
  }
}

export function sampleEquationCurves(params: ShapeParams): Vec3Tuple[] {
  const mode = params.equationMode || 'parametric_3d';
  const tMin = params.eqTMin ?? 0;
  const tMax = params.eqTMax ?? Math.PI * 2;
  const steps = Math.max(12, Math.min(180, Math.round(params.eqSteps ?? 64)));
  const pts: Vec3Tuple[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = tMin + ((tMax - tMin) * i) / steps;
    const vars = { t, x: t };
    if (mode === 'explicit_2d') {
      const y = evalExpr(params.eqY || 'sin(t)', vars, 0);
      pts.push([t, y, 0]);
    } else if (mode === 'parametric_2d') {
      const x = evalExpr(params.eqX || 'cos(t)', vars, 0);
      const z = evalExpr(params.eqZ || 'sin(t)', vars, 0);
      pts.push([x, 0, z]);
    } else {
      const x = evalExpr(params.eqX || 'cos(t)', vars, 0);
      const y = evalExpr(params.eqY || '0', vars, 0);
      const z = evalExpr(params.eqZ || 'sin(t)', vars, 0);
      pts.push([x, y, z]);
    }
  }
  return pts;
}

export interface DynamicShapeEquationSummary {
  categoryTitle: string;
  equations: string[];
  cartesianEq: string;
  parametricEq: string;
  volumeOrAreaLabel: string;
  summary: string;
}

export function getDynamicShapeEquations(
  kind: ShapeKind,
  shapeParams: ShapeParams,
  dims: Vec3Tuple,
  pos: Vec3Tuple,
  customPath?: CustomSlicePathData
): DynamicShapeEquationSummary {
  const p = { ...getDefaultShapeParams(kind), ...shapeParams };
  const cx = pos[0].toFixed(2);
  const cy = pos[1].toFixed(2);
  const cz = pos[2].toFixed(2);

  if (kind === 'equation_shape') {
    const cartesianEq = `r(t) = (${p.eqX || 't'}, ${p.eqY || '0'}, ${p.eqZ || '0'})`;
    const parametricEq = `t in [${(p.eqTMin ?? 0).toFixed(2)}, ${(p.eqTMax ?? 6.28).toFixed(2)}]`;
    return {
      categoryTitle: 'Parametric / Algebraic Curve',
      equations: [cartesianEq, parametricEq],
      cartesianEq,
      parametricEq,
      volumeOrAreaLabel: `Samples: ${p.eqSteps ?? 64} pts`,
      summary: `${cartesianEq} · ${parametricEq}`,
    };
  }

  if (kind === 'sphere' || kind === 'hollow_sphere') {
    const r = p.outerRadius ?? p.radius ?? dims[0] / 2;
    const rIn = p.innerRadius ?? 0;
    const cartesianEq =
      kind === 'hollow_sphere'
        ? `${rIn.toFixed(2)}² ≤ (x-${cx})² + (y-${cy})² + (z-${cz})² ≤ ${r.toFixed(2)}²`
        : `(x-${cx})² + (y-${cy})² + (z-${cz})² = ${r.toFixed(2)}²`;
    const parametricEq = `r=${r.toFixed(2)}, center=(${cx}, ${cy}, ${cz})`;
    const vol =
      kind === 'hollow_sphere'
        ? (4 / 3) * Math.PI * (r ** 3 - rIn ** 3)
        : (4 / 3) * Math.PI * r ** 3;
    return {
      categoryTitle: kind === 'hollow_sphere' ? 'Spherical Shell' : 'Sphere',
      equations: [cartesianEq, parametricEq],
      cartesianEq,
      parametricEq,
      volumeOrAreaLabel: `Volume = ${vol.toFixed(2)} m³`,
      summary: cartesianEq,
    };
  }

  if (kind === 'cylinder' || kind === 'hollow_cylinder') {
    const r = p.outerRadius ?? p.radius ?? dims[0] / 2;
    const h = p.height ?? dims[1];
    const cartesianEq = `(x-${cx})² + (z-${cz})² = ${r.toFixed(2)}², |y-${cy}| ≤ ${(h / 2).toFixed(2)}`;
    const parametricEq = `R=${r.toFixed(2)}m, H=${h.toFixed(2)}m`;
    const vol =
      kind === 'hollow_cylinder'
        ? Math.PI * ((r ** 2) - (p.innerRadius ?? 0) ** 2) * h
        : Math.PI * r * r * h;
    return {
      categoryTitle: kind === 'hollow_cylinder' ? 'Hollow Pipe' : 'Cylinder',
      equations: [cartesianEq, parametricEq],
      cartesianEq,
      parametricEq,
      volumeOrAreaLabel: `Volume = ${vol.toFixed(2)} m³`,
      summary: cartesianEq,
    };
  }

  if (kind === 'custom_extrude' && customPath) {
    const cartesianEq = `Extruded 2D Polygon (${customPath.points.length} vertices, d=${customPath.extrudeDepth.toFixed(2)}m)`;
    return {
      categoryTitle: '2D Slice Extrusion',
      equations: [cartesianEq],
      cartesianEq,
      parametricEq: `Origin=(${cx}, ${cy}, ${cz})`,
      volumeOrAreaLabel: `${customPath.points.length} vertices`,
      summary: cartesianEq,
    };
  }

  const cartesianEq = `|x-${cx}| ≤ ${(dims[0] / 2).toFixed(2)}, |y-${cy}| ≤ ${(dims[1] / 2).toFixed(2)}, |z-${cz}| ≤ ${(dims[2] / 2).toFixed(2)}`;
  const parametricEq = `Dims = ${dims[0].toFixed(2)} × ${dims[1].toFixed(2)} × ${dims[2].toFixed(2)} m`;
  return {
    categoryTitle: kind.replace(/_/g, ' '),
    equations: [cartesianEq, parametricEq],
    cartesianEq,
    parametricEq,
    volumeOrAreaLabel: `BBox Vol = ${(dims[0] * dims[1] * dims[2]).toFixed(2)} m³`,
    summary: cartesianEq,
  };
}
