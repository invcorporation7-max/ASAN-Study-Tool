import * as THREE from 'three';
import {
  CustomPathSpec,
  MaterialParams,
  ObjectEditAttachment,
  ShapeKind,
  ShapeParams,
  Vec3Tuple,
} from '../types/studio';
import {
  sampleExplicitEquation2D,
  sampleParametric2D,
  sampleParametric3D,
} from './shapeEquations';

let cachedBumpTex: THREE.CanvasTexture | null = null;
let cachedShadowTex: THREE.CanvasTexture | null = null;
let cachedSliceTex: THREE.CanvasTexture | null = null;

export function getBrushedBumpTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  if (cachedBumpTex) return cachedBumpTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const shade = 116 + Math.floor(Math.sin(y * 0.65) * 14 + (y % 4) * 3);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, 256, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  cachedBumpTex = tex;
  return tex;
}

export function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTex) return cachedShadowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
    grad.addColorStop(0, 'rgba(2, 6, 16, 0.85)');
    grad.addColorStop(0.55, 'rgba(2, 6, 16, 0.42)');
    grad.addColorStop(1, 'rgba(2, 6, 16, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedShadowTex = tex;
  return tex;
}

export function getSlicePlaneGridTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  if (cachedSliceTex) return cachedSliceTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(14, 116, 144, 0.14)';
    ctx.fillRect(0, 0, 512, 512);
    const step = 32;
    for (let i = 0; i <= 512; i += step) {
      const isCenter = i === 256;
      ctx.strokeStyle = isCenter ? 'rgba(56, 189, 248, 0.72)' : 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = isCenter ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  cachedSliceTex = tex;
  return tex;
}

function createPBRMaterial(
  matParams: MaterialParams,
  clippingPlanes: THREE.Plane[],
  bumpMap: THREE.Texture
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(matParams.color),
    metalness: matParams.metalness,
    roughness: matParams.roughness,
    clearcoat: matParams.clearcoat,
    clearcoatRoughness: 0.18,
    bumpMap,
    bumpScale: 0.008,
    emissive: new THREE.Color(matParams.emissive || '#000000'),
    emissiveIntensity: matParams.emissiveIntensity || 0,
    wireframe: matParams.wireframe,
    flatShading: matParams.flatShading,
    transparent: matParams.transparent || matParams.opacity < 0.99,
    opacity: matParams.opacity,
    side: matParams.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    clippingPlanes,
    clipShadows: true,
  });
}

export function updateGroupMaterials(
  group: THREE.Group,
  matParams: MaterialParams,
  clippingPlanes: THREE.Plane[]
) {
  group.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = matParams.castShadow;
      mesh.receiveShadow = true;
      const mat = mesh.material as THREE.MeshPhysicalMaterial;
      if (mat && mat.isMeshPhysicalMaterial && !mesh.userData.preserveColor) {
        mat.color.set(matParams.color);
        mat.metalness = matParams.metalness;
        mat.roughness = matParams.roughness;
        mat.clearcoat = matParams.clearcoat;
        mat.emissive.set(matParams.emissive || '#000000');
        mat.emissiveIntensity = matParams.emissiveIntensity || 0;
        mat.wireframe = matParams.wireframe;
        mat.flatShading = matParams.flatShading;
        mat.transparent = matParams.transparent || matParams.opacity < 0.99;
        mat.opacity = matParams.opacity;
        mat.side = matParams.doubleSided ? THREE.DoubleSide : THREE.FrontSide;
        mat.clippingPlanes = clippingPlanes;
        mat.needsUpdate = true;
      }
    }
  });
}

export function disposeObject3DTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m.dispose());
    } else if (mat) {
      mat.dispose();
    }
  });
}

function addCrispEdges(mesh: THREE.Mesh, opacity = 0.24) {
  if (!mesh.geometry) return;
  const edges = new THREE.EdgesGeometry(mesh.geometry, 28);
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity,
    })
  );
  mesh.add(line);
}

export function buildProceduralStructureGroup(
  shapeKind: ShapeKind,
  dimensions: Vec3Tuple,
  matParams: MaterialParams,
  clippingPlanes: THREE.Plane[],
  bumpMap: THREE.Texture,
  customPath?: CustomPathSpec,
  shapeParams?: ShapeParams,
  attachments?: ObjectEditAttachment[]
): THREE.Group {
  const group = new THREE.Group();
  const mat = createPBRMaterial(matParams, clippingPlanes, bumpMap);
  const [w, h, d] = dimensions;
  const p = shapeParams || {};

  const makeMesh = (geo: THREE.BufferGeometry, yOffset = 0, shadow = matParams.castShadow) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = yOffset;
    m.castShadow = shadow;
    m.receiveShadow = true;
    return m;
  };

  if (shapeKind === 'custom_extrude' && customPath && customPath.points.length >= 3) {
    const shape = new THREE.Shape();
    customPath.points.forEach(([x, y], i) => {
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
    if (customPath.closed) shape.closePath();
    const depth = Math.max(0.06, customPath.extrudeDepth || d);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: Math.min(0.04, depth * 0.12),
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    geo.translate(0, 0, -depth * 0.5);
    const mesh = makeMesh(geo, 0);
    addCrispEdges(mesh, 0.35);
    group.add(mesh);
  } else if (shapeKind === 'equation_shape') {
    const mode = p.equationMode || 'explicit_2d';
    const tMin = p.tMin ?? -2.2;
    const tMax = p.tMax ?? 2.2;
    const lineMat = new THREE.LineBasicMaterial({ color: matParams.color });

    if (mode === 'explicit_2d' || mode === 'lines_2d') {
      const lines = (p.equationsText || 'y = 0.45 * x^2 - 0.8\ny = 1.2')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      lines.forEach((ln) => {
        const pts2 = sampleExplicitEquation2D(ln, tMin, tMax, 72);
        if (pts2.length >= 2) {
          const pts3 = pts2.map(([x, y]) => new THREE.Vector3(x, y + 1.2, 0));
          const curve = new THREE.CatmullRomCurve3(pts3);
          const tube = makeMesh(new THREE.TubeGeometry(curve, 64, 0.045, 10, false), 0);
          group.add(tube);
        }
      });
    } else if (mode === 'parametric_2d') {
      const pts2 = sampleParametric2D(p.eqX || '1.5*cos(t)', p.eqY || '1.1*sin(2*t)', tMin, tMax, 96);
      if (pts2.length >= 3) {
        if (p.closed) {
          const sh = new THREE.Shape();
          pts2.forEach(([x, y], i) => (i === 0 ? sh.moveTo(x, y) : sh.lineTo(x, y)));
          sh.closePath();
          const mesh = makeMesh(new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: false }), 1.2);
          group.add(mesh);
        } else {
          const pts3 = pts2.map(([x, y]) => new THREE.Vector3(x, y + 1.2, 0));
          const curve = new THREE.CatmullRomCurve3(pts3);
          group.add(makeMesh(new THREE.TubeGeometry(curve, 72, 0.048, 10, false), 0));
        }
      }
    } else {
      const pts3Raw = sampleParametric3D(
        p.eqX || '1.4*cos(t)',
        p.eqY || '1.2 + 0.5*sin(2*t)',
        p.eqZ || '1.4*sin(t)',
        tMin,
        tMax,
        96
      );
      if (pts3Raw.length >= 2) {
        const curve = new THREE.CatmullRomCurve3(pts3Raw.map((v) => new THREE.Vector3(v[0], v[1], v[2])));
        group.add(makeMesh(new THREE.TubeGeometry(curve, 84, 0.055, 12, false), 0));
      }
    }
    void lineMat;
  } else if (shapeKind === 'cube' || shapeKind === 'cuboid' || shapeKind === 'beveled_cube') {
    const geo = new THREE.BoxGeometry(w, h, d, 2, 2, 2);
    const mesh = makeMesh(geo, h * 0.5);
    addCrispEdges(mesh, 0.28);
    group.add(mesh);
  } else if (shapeKind === 'sphere' || shapeKind === 'geodesic_sphere') {
    const r = p.radius ?? w * 0.5;
    const geo =
      shapeKind === 'geodesic_sphere'
        ? new THREE.IcosahedronGeometry(r, 2)
        : new THREE.SphereGeometry(r, 36, 24);
    const mesh = makeMesh(geo, r);
    if (shapeKind === 'geodesic_sphere') addCrispEdges(mesh, 0.35);
    group.add(mesh);
  } else if (shapeKind === 'hollow_sphere') {
    const R = Math.max(0.25, p.radius ?? w * 0.5);
    const r = Math.max(0.1, Math.min(R - 0.08, p.innerRadius ?? R * 0.62));
    const phiLen = p.cutaway === false ? Math.PI * 2 : Math.PI * 1.5;
    const outer = makeMesh(new THREE.SphereGeometry(R, 36, 24, 0, phiLen), R);
    const innerMat = mat.clone();
    innerMat.side = THREE.BackSide;
    innerMat.color = new THREE.Color('#f59e0b');
    const inner = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20, 0, phiLen), innerMat);
    inner.position.y = R;
    inner.userData.preserveColor = true;
    group.add(outer, inner);
    if (p.cutaway !== false) {
      const capGeo = new THREE.RingGeometry(r, R, 32, 1, 0, Math.PI);
      const capMat = mat.clone();
      capMat.side = THREE.DoubleSide;
      const cap1 = new THREE.Mesh(capGeo, capMat);
      cap1.position.y = R;
      cap1.rotation.z = -Math.PI / 2;
      const cap2 = new THREE.Mesh(capGeo.clone(), capMat.clone());
      cap2.position.y = R;
      cap2.rotation.z = -Math.PI / 2;
      cap2.rotation.y = phiLen;
      group.add(cap1, cap2);
    }
  } else if (shapeKind === 'cylinder' || shapeKind === 'lathe_cylinder') {
    const r = p.radius ?? w * 0.5;
    const geo = new THREE.CylinderGeometry(r, r, h, 36);
    const mesh = makeMesh(geo, h * 0.5);
    addCrispEdges(mesh, 0.2);
    group.add(mesh);
  } else if (shapeKind === 'hollow_cylinder') {
    const R = Math.max(0.2, p.radius ?? w * 0.5);
    const r = Math.max(0.08, Math.min(R - 0.06, p.innerRadius ?? R * 0.6));
    const pts = [
      new THREE.Vector2(r, 0),
      new THREE.Vector2(R, 0),
      new THREE.Vector2(R, h),
      new THREE.Vector2(r, h),
      new THREE.Vector2(r, 0),
    ];
    const geo = new THREE.LatheGeometry(pts, 40);
    const mesh = makeMesh(geo, 0);
    addCrispEdges(mesh, 0.22);
    group.add(mesh);
  } else if (shapeKind === 'cone') {
    const r = p.radius ?? w * 0.5;
    const mesh = makeMesh(new THREE.ConeGeometry(r, h, 36), h * 0.5);
    addCrispEdges(mesh, 0.2);
    group.add(mesh);
  } else if (shapeKind === 'torus' || shapeKind === 'kinetic_ring') {
    const R = p.radius ?? w * 0.36;
    const tr = p.tubeRadius ?? 0.28;
    const mesh = makeMesh(new THREE.TorusGeometry(R, tr, 20, 48), 0);
    mesh.rotation.x = Math.PI / 2;
    group.add(mesh);
    if (shapeKind === 'kinetic_ring') {
      const innerT = makeMesh(new THREE.TorusGeometry(R * 0.62, tr * 0.72, 16, 40), 0);
      group.add(innerT);
    }
  } else if (shapeKind === 'ellipsoid') {
    const mesh = makeMesh(new THREE.SphereGeometry(0.5, 32, 22), 0);
    mesh.scale.set(w, h, d);
    group.add(mesh);
  } else if (shapeKind === 'pyramid' || shapeKind === 'crystal_prism') {
    const r = p.radius ?? w * 0.5;
    const sides = Math.max(3, Math.round(p.sides ?? (shapeKind === 'crystal_prism' ? 6 : 4)));
    const mesh = makeMesh(new THREE.ConeGeometry(r, h, sides), h * 0.5);
    addCrispEdges(mesh, 0.32);
    group.add(mesh);
  } else if (shapeKind === 'prism' || shapeKind === 'extruded_hex') {
    const r = p.radius ?? w * 0.5;
    const sides = Math.max(3, Math.round(p.sides ?? 6));
    const mesh = makeMesh(new THREE.CylinderGeometry(r, r, h, sides), h * 0.5);
    addCrispEdges(mesh, 0.3);
    group.add(mesh);
  } else if (shapeKind === 'circular_lamina' || shapeKind === 'disc') {
    const r = p.radius ?? w * 0.5;
    const t = shapeKind === 'disc' ? p.thickness ?? 0.22 : 0.04;
    const mesh = makeMesh(new THREE.CylinderGeometry(r, r, t, 40), 0);
    addCrispEdges(mesh, 0.28);
    group.add(mesh);
  } else if (shapeKind === 'ring') {
    const R = Math.max(0.25, p.radius ?? w * 0.5);
    const r = Math.max(0.08, Math.min(R - 0.06, p.innerRadius ?? R * 0.6));
    const t = p.thickness ?? 0.12;
    const sh = new THREE.Shape();
    sh.absarc(0, 0, R, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, r, 0, Math.PI * 2, true);
    sh.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, -t * 0.5, 0);
    const mesh = makeMesh(geo, 0);
    addCrispEdges(mesh, 0.25);
    group.add(mesh);
  } else if (shapeKind === 'rect_lamina') {
    const mesh = makeMesh(new THREE.BoxGeometry(w, h, 0.045), h * 0.5);
    addCrispEdges(mesh, 0.35);
    group.add(mesh);
  } else if (shapeKind === 'triangle_lamina') {
    const sh = new THREE.Shape();
    sh.moveTo(-w * 0.5, 0);
    sh.lineTo(w * 0.5, 0);
    sh.lineTo(0, h);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.045, bevelEnabled: false });
    geo.translate(0, 0, -0.0225);
    const mesh = makeMesh(geo, 0);
    addCrispEdges(mesh, 0.35);
    group.add(mesh);
  } else if (shapeKind === 'polygon_lamina') {
    const r = p.radius ?? w * 0.5;
    const sides = Math.max(3, Math.round(p.sides ?? 6));
    const mesh = makeMesh(new THREE.CylinderGeometry(r, r, 0.05, sides), 0.025);
    addCrispEdges(mesh, 0.32);
    group.add(mesh);
  } else if (shapeKind === 'ellipse_lamina') {
    const mesh = makeMesh(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 40), 0.025);
    mesh.scale.set(w, 1, d);
    addCrispEdges(mesh, 0.3);
    group.add(mesh);
  } else if (shapeKind === 'truss_column') {
    const postR = Math.max(0.04, Math.min(w, d) * 0.12);
    const offX = w * 0.36;
    const offZ = d * 0.36;
    const corners: [number, number][] = [
      [-offX, -offZ],
      [offX, -offZ],
      [offX, offZ],
      [-offX, offZ],
    ];
    corners.forEach(([cx, cz]) => {
      const post = makeMesh(new THREE.CylinderGeometry(postR, postR, h, 10), h * 0.5);
      post.position.x = cx;
      post.position.z = cz;
      group.add(post);
    });
    const capBot = makeMesh(new THREE.BoxGeometry(w, postR * 1.4, d), postR * 0.7);
    const capTop = makeMesh(new THREE.BoxGeometry(w, postR * 1.4, d), h - postR * 0.7);
    const midRing = makeMesh(new THREE.BoxGeometry(w * 0.9, postR * 1.1, d * 0.9), h * 0.5);
    group.add(capBot, capTop, midRing);
  } else if (shapeKind === 'stepped_tower') {
    for (let s = 0; s < 4; s++) {
      const f = 1 - s * 0.2;
      const stepH = h / 4;
      const m = makeMesh(new THREE.BoxGeometry(w * f, stepH * 0.96, d * f), stepH * (s + 0.5));
      addCrispEdges(m, 0.25);
      group.add(m);
    }
  } else if (shapeKind === 'helix_ribbon') {
    const pts: THREE.Vector3[] = [];
    const r = Math.max(0.25, w * 0.45);
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 4;
      pts.push(new THREE.Vector3(Math.cos(a) * r, (i / 48) * h, Math.sin(a) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    group.add(makeMesh(new THREE.TubeGeometry(curve, 64, Math.max(0.05, r * 0.16), 10, false), 0));
  } else {
    // arch_module & architectural fallback
    const sh = new THREE.Shape();
    sh.moveTo(-w * 0.5, 0);
    sh.lineTo(-w * 0.5, h * 0.55);
    sh.absarc(0, h * 0.55, w * 0.5, Math.PI, 0, true);
    sh.lineTo(w * 0.5, 0);
    sh.lineTo(w * 0.26, 0);
    sh.lineTo(w * 0.26, h * 0.52);
    sh.absarc(0, h * 0.52, w * 0.26, 0, Math.PI, false);
    sh.lineTo(-w * 0.26, 0);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 });
    geo.translate(0, 0, -d * 0.5);
    const mesh = makeMesh(geo, 0);
    addCrispEdges(mesh, 0.26);
    group.add(mesh);
  }

  // Render Isolated 3D Edit Mode attachments (ink_2d, ink_3d cylindrical tubes, and stamped shapes)
  if (attachments && attachments.length > 0) {
    for (const att of attachments) {
      if (att.kind === 'ink_2d' && att.points3D && att.points3D.length >= 2) {
        const pts = att.points3D.map((pt) => new THREE.Vector3(pt[0], pt[1], pt[2]));
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({ color: att.color })
        );
        group.add(line);
      } else if (att.kind === 'ink_3d' && att.points3D && att.points3D.length >= 2) {
        const pts = att.points3D.map((pt) => new THREE.Vector3(pt[0], pt[1], pt[2]));
        const curve = new THREE.CatmullRomCurve3(pts);
        const tubeMat = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(att.color),
          metalness: 0.35,
          roughness: 0.28,
          clearcoat: 0.5,
          clippingPlanes,
        });
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, Math.max(12, pts.length * 2), att.tubeRadius || 0.06, 10, false),
          tubeMat
        );
        tube.castShadow = true;
        tube.userData.preserveColor = true;
        group.add(tube);
      } else if ((att.kind === 'shape_2d' || att.kind === 'shape_3d') && att.shapeKind) {
        const subDims: Vec3Tuple = [
          att.shapeParams?.width || (att.shapeParams?.radius ? att.shapeParams.radius * 2 : 0.5),
          att.shapeParams?.height || (att.shapeParams?.radius ? att.shapeParams.radius * 2 : 0.5),
          att.shapeParams?.depth || (att.shapeParams?.radius ? att.shapeParams.radius * 2 : 0.5),
        ];
        const subMat: MaterialParams = {
          ...matParams,
          color: att.color,
        };
        const sub = buildProceduralStructureGroup(
          att.shapeKind,
          subDims,
          subMat,
          clippingPlanes,
          bumpMap,
          undefined,
          att.shapeParams
        );
        if (att.localPosition) {
          sub.position.set(att.localPosition[0], att.localPosition[1], att.localPosition[2]);
        }
        if (att.localRotation) {
          sub.rotation.set(
            THREE.MathUtils.degToRad(att.localRotation[0]),
            THREE.MathUtils.degToRad(att.localRotation[1]),
            THREE.MathUtils.degToRad(att.localRotation[2]),
            'XYZ'
          );
        }
        sub.traverse((c) => {
          c.userData.preserveColor = true;
        });
        group.add(sub);
      }
    }
  }

  return group;
}
