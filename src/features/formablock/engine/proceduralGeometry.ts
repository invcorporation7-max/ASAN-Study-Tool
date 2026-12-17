import * as THREE from 'three';
import {
  MaterialParams,
  SceneObjectSpec,
  ShapeParams,
  Vec3Tuple,
} from '../types/studio';
import { getDefaultShapeParams, sampleEquationCurves } from './shapeEquations';

let cachedBrushBump: THREE.CanvasTexture | null = null;

function getBrushedMetalBump(): THREE.CanvasTexture {
  if (cachedBrushBump) return cachedBrushBump;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y++) {
      const shade = 110 + Math.round(Math.sin(y * 1.7) * 18 + (y % 5) * 6);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, 128, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  cachedBrushBump = tex;
  return tex;
}

export function createProceduralMaterial(
  mat: MaterialParams,
  forceWireframe = false
): THREE.MeshPhysicalMaterial {
  const material = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(mat.color || '#38bdf8'),
    metalness: mat.metalness ?? 0.65,
    roughness: mat.roughness ?? 0.3,
    clearcoat: mat.clearcoat ?? 0.3,
    transparent: (mat.opacity ?? 1) < 0.99,
    opacity: mat.opacity ?? 1,
    emissive: new THREE.Color(mat.emissive || mat.color || '#000000'),
    emissiveIntensity: mat.emissiveIntensity ?? 0.08,
    wireframe: Boolean(forceWireframe || mat.wireframe),
    flatShading: Boolean(mat.flatShading),
    side: mat.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    envMapIntensity: 1.05,
  });

  if (mat.finish === 'brushed_brass' && typeof document !== 'undefined') {
    material.bumpMap = getBrushedMetalBump();
    material.bumpScale = 0.015;
  }

  return material;
}

function buildPolygonGeometry(
  spec: SceneObjectSpec,
  dims: Vec3Tuple,
  shapeParams: ShapeParams
): THREE.BufferGeometry {
  const p = { ...getDefaultShapeParams(spec.shapeKind), ...shapeParams };
  const [w, h, d] = dims;

  switch (spec.shapeKind) {
    case 'cube': {
      const a = Math.max(0.08, p.width ?? w);
      return new THREE.BoxGeometry(a, a, a);
    }
    case 'cuboid':
    case 'beveled_cube':
      return new THREE.BoxGeometry(Math.max(0.08, w), Math.max(0.08, h), Math.max(0.08, d));
    case 'sphere':
    case 'hollow_sphere':
      return new THREE.SphereGeometry(
        Math.max(0.08, p.outerRadius ?? p.radius ?? w / 2),
        p.radialSegments ?? 32,
        24
      );
    case 'ellipsoid': {
      const geo = new THREE.SphereGeometry(1, p.radialSegments ?? 32, 24);
      geo.scale(Math.max(0.08, p.rx ?? w / 2), Math.max(0.08, p.ry ?? h / 2), Math.max(0.08, p.rz ?? d / 2));
      return geo;
    }
    case 'cylinder':
      return new THREE.CylinderGeometry(
        Math.max(0.05, p.radius ?? w / 2),
        Math.max(0.05, p.radius ?? w / 2),
        Math.max(0.08, h),
        p.radialSegments ?? 32
      );
    case 'hollow_cylinder': {
      const rOut = Math.max(0.12, p.outerRadius ?? w / 2);
      const rIn = Math.min(rOut * 0.9, Math.max(0.04, p.innerRadius ?? rOut * 0.55));
      const shape = new THREE.Shape();
      shape.absarc(0, 0, rOut, 0, Math.PI * 2, false);
      const hole = new THREE.Path();
      hole.absarc(0, 0, rIn, 0, Math.PI * 2, true);
      shape.holes.push(hole);
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: Math.max(0.08, h),
        bevelEnabled: false,
        curveSegments: 32,
      });
      geo.rotateX(Math.PI / 2);
      geo.center();
      return geo;
    }
    case 'cone':
      return new THREE.ConeGeometry(Math.max(0.05, p.radius ?? w / 2), Math.max(0.08, h), p.radialSegments ?? 32);
    case 'torus':
    case 'kinetic_ring':
      return new THREE.TorusGeometry(
        Math.max(0.12, p.radius ?? w / 2),
        Math.max(0.03, p.tubeRadius ?? Math.min(0.28, w * 0.14)),
        18,
        p.radialSegments ?? 36
      );
    case 'pyramid':
      return new THREE.ConeGeometry(Math.max(0.05, p.radius ?? w / 2), Math.max(0.08, h), Math.max(3, Math.round(p.sides ?? 4)));
    case 'prism':
    case 'extruded_hex':
      return new THREE.CylinderGeometry(
        Math.max(0.05, p.radius ?? w / 2),
        Math.max(0.05, p.radius ?? w / 2),
        Math.max(0.08, h),
        spec.shapeKind === 'extruded_hex' ? 6 : Math.max(3, Math.round(p.sides ?? 6))
      );
    case 'circular_lamina':
    case 'disc':
      return new THREE.CylinderGeometry(
        Math.max(0.08, p.radius ?? w / 2),
        Math.max(0.08, p.radius ?? w / 2),
        Math.max(0.02, p.thickness ?? 0.04),
        p.radialSegments ?? 48
      );
    case 'ring': {
      const rOut = Math.max(0.12, p.outerRadius ?? w / 2);
      const rIn = Math.min(rOut * 0.9, Math.max(0.04, p.innerRadius ?? rOut * 0.55));
      const shape = new THREE.Shape();
      shape.absarc(0, 0, rOut, 0, Math.PI * 2, false);
      const hole = new THREE.Path();
      hole.absarc(0, 0, rIn, 0, Math.PI * 2, true);
      shape.holes.push(hole);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.02, p.thickness ?? 0.04), bevelEnabled: false, curveSegments: 40 });
      geo.rotateX(Math.PI / 2);
      geo.center();
      return geo;
    }
    case 'rect_lamina':
      return new THREE.BoxGeometry(Math.max(0.1, w), Math.max(0.02, p.thickness ?? 0.04), Math.max(0.1, d));
    case 'triangle_lamina':
    case 'polygon_lamina': {
      const sides = spec.shapeKind === 'triangle_lamina' ? 3 : Math.max(3, Math.round(p.sides ?? 6));
      return new THREE.CylinderGeometry(
        Math.max(0.1, p.radius ?? w / 2),
        Math.max(0.1, p.radius ?? w / 2),
        Math.max(0.02, p.thickness ?? 0.04),
        sides
      );
    }
    case 'ellipse_lamina': {
      const geo = new THREE.CylinderGeometry(1, 1, Math.max(0.02, p.thickness ?? 0.04), 48);
      geo.scale(Math.max(0.1, p.rx ?? w / 2), 1, Math.max(0.1, p.rz ?? d / 2));
      return geo;
    }
    case 'crystal_prism':
      return new THREE.OctahedronGeometry(Math.max(0.15, Math.min(w, h) * 0.52), 0);
    case 'geodesic_sphere':
      return new THREE.IcosahedronGeometry(Math.max(0.15, w / 2), 1);
    case 'equation_shape': {
      const rawPts = sampleEquationCurves(p);
      const vecs = rawPts.map((pt) => new THREE.Vector3(pt[0], pt[1], pt[2]));
      if (vecs.length < 2) return new THREE.BoxGeometry(0.4, 0.4, 0.4);
      const curve = new THREE.CatmullRomCurve3(vecs, Boolean(p.eqClosed));
      return new THREE.TubeGeometry(curve, Math.max(24, vecs.length), Math.max(0.02, p.eqTubeRadius ?? 0.08), 10, Boolean(p.eqClosed));
    }
    case 'arch_module': {
      const hw = Math.max(0.25, w / 2);
      const hh = Math.max(0.4, h);
      const thick = Math.min(hw * 0.55, 0.25);
      const shape = new THREE.Shape();
      shape.moveTo(-hw, -hh / 2);
      shape.lineTo(-hw, 0);
      shape.absarc(0, 0, hw, Math.PI, 0, true);
      shape.lineTo(hw, -hh / 2);
      shape.lineTo(hw - thick, -hh / 2);
      shape.lineTo(hw - thick, 0);
      shape.absarc(0, 0, Math.max(0.08, hw - thick), 0, Math.PI, false);
      shape.lineTo(-hw + thick, -hh / 2);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.1, d), bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 });
      geo.center();
      return geo;
    }
    case 'custom_extrude': {
      if (spec.customPath && spec.customPath.points.length >= 3) {
        const shape = new THREE.Shape();
        spec.customPath.points.forEach((pt, idx) => {
          if (idx === 0) shape.moveTo(pt[0], pt[1]);
          else shape.lineTo(pt[0], pt[1]);
        });
        if (spec.customPath.closed) shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, {
          depth: Math.max(0.05, spec.customPath.extrudeDepth || 0.3),
          bevelEnabled: true,
          bevelSize: 0.015,
          bevelThickness: 0.015,
        });
        geo.center();
        return geo;
      }
      return new THREE.BoxGeometry(w, h, d);
    }
    case 'helix_ribbon': {
      const pts: THREE.Vector3[] = [];
      const r = Math.max(0.2, w / 2);
      for (let i = 0; i <= 48; i++) {
        const t = i / 48;
        const th = t * Math.PI * 4;
        pts.push(new THREE.Vector3(Math.cos(th) * r, (t - 0.5) * h, Math.sin(th) * r));
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 56, 0.08, 8, false);
    }
    default:
      return new THREE.BoxGeometry(Math.max(0.1, w), Math.max(0.1, h), Math.max(0.1, d));
  }
}

export function buildProceduralStructureGroup(
  spec: SceneObjectSpec,
  dims: Vec3Tuple,
  shapeParams: ShapeParams,
  material: THREE.Material,
  forceWireframe = false
): THREE.Group {
  const group = new THREE.Group();

  if (spec.shapeKind === 'stepped_tower') {
    const tiers = 3;
    for (let i = 0; i < tiers; i++) {
      const frac = 1 - i * 0.24;
      const tierH = dims[1] / tiers;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(dims[0] * frac, tierH * 0.94, dims[2] * frac),
        material
      );
      mesh.position.y = (i - 1) * tierH;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  } else if (spec.shapeKind === 'truss_column') {
    const [w, h, d] = dims;
    const colR = Math.min(w, d) * 0.08;
    const offs = [
      [-w * 0.4, -d * 0.4],
      [w * 0.4, -d * 0.4],
      [-w * 0.4, d * 0.4],
      [w * 0.4, d * 0.4],
    ];
    for (const [ox, oz] of offs) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(colR, colR, h, 8), material);
      m.position.set(ox, 0, oz);
      m.castShadow = true;
      group.add(m);
    }
    const ringGeo = new THREE.BoxGeometry(w * 0.9, colR * 1.4, d * 0.9);
    for (const ry of [-h * 0.35, 0, h * 0.35]) {
      const rm = new THREE.Mesh(ringGeo, material);
      rm.position.y = ry;
      group.add(rm);
    }
  } else {
    const geo = buildPolygonGeometry(spec, dims, shapeParams);
    const mainMesh = new THREE.Mesh(geo, material);
    mainMesh.castShadow = true;
    mainMesh.receiveShadow = true;
    group.add(mainMesh);

    if (spec.shapeKind === 'hollow_sphere') {
      const rIn = Math.max(0.08, shapeParams.innerRadius ?? (dims[0] / 2) * 0.58);
      const innerMat = new THREE.MeshStandardMaterial({
        color: '#0f172a',
        side: THREE.BackSide,
        roughness: 0.5,
        wireframe: forceWireframe,
      });
      const innerMesh = new THREE.Mesh(new THREE.SphereGeometry(rIn, 24, 18), innerMat);
      group.add(innerMesh);
    }
  }

  // Render isolated 3D edit attachments
  if (spec.attachments && spec.attachments.length > 0) {
    for (const att of spec.attachments) {
      const attMat = new THREE.MeshStandardMaterial({
        color: att.color || '#f59e0b',
        roughness: 0.35,
        metalness: 0.4,
        wireframe: forceWireframe,
      });
      if ((att.kind === 'ink_2d' || att.kind === 'ink_3d') && att.pointsLocal && att.pointsLocal.length >= 2) {
        const pts = att.pointsLocal.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
        if (att.kind === 'ink_2d') {
          const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
          const line = new THREE.Line(
            lineGeo,
            new THREE.LineBasicMaterial({ color: att.color || '#f59e0b' })
          );
          group.add(line);
        } else {
          const curve = new THREE.CatmullRomCurve3(pts);
          const tube = new THREE.Mesh(
            new THREE.TubeGeometry(curve, Math.max(12, pts.length * 2), att.tubeRadius ?? 0.05, 8, false),
            attMat
          );
          group.add(tube);
        }
      } else if (att.kind === 'stamp_shape' && att.shapeKind) {
        const dummySpec: SceneObjectSpec = {
          ...spec,
          id: att.id,
          shapeKind: att.shapeKind,
          dimensions: att.dimensions,
          shapeParams: getDefaultShapeParams(att.shapeKind),
          attachments: undefined,
        };
        const subMesh = new THREE.Mesh(
          buildPolygonGeometry(dummySpec, att.dimensions, getDefaultShapeParams(att.shapeKind)),
          attMat
        );
        subMesh.position.set(att.localPosition[0], att.localPosition[1], att.localPosition[2]);
        subMesh.quaternion.set(
          att.localQuaternion[0],
          att.localQuaternion[1],
          att.localQuaternion[2],
          att.localQuaternion[3]
        );
        group.add(subMesh);
      }
    }
  }

  return group;
}

export function disposeObject3DTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        if (std.bumpMap && std.bumpMap !== cachedBrushBump) std.bumpMap.dispose();
        m.dispose();
      }
    }
  });
}
