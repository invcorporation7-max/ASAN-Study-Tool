import * as THREE from 'three';
import {
  BlockNode,
  EvaluatedObjectState,
  LineRotationSpec,
  MotionTrack,
  ObjectOverride,
  SceneObjectSpec,
  Vec3Tuple,
  createMaterialParams,
} from '../types/studio';
import { evalCondition, evalExpr } from './mathEval';
import {
  applyPingPongEasing,
  evaluateWaypointPathPoint,
  resolveEffectiveTracks,
} from './motionEasing';
import { getDefaultShapeParams, resolveDimensionsFromParams } from './shapeEquations';
import { rotateQuaternionAndPointAroundLine } from './sliceMath';

const MAX_GENERATED_OBJECTS = 120;

interface ExecutionScope {
  pos: Vec3Tuple;
  rot: Vec3Tuple;
  scale: Vec3Tuple;
  lineRot?: LineRotationSpec;
  tracks: MotionTrack[];
  vars: Record<string, number>;
  counter: { value: number };
}

function cloneScope(s: ExecutionScope): ExecutionScope {
  return {
    pos: [...s.pos],
    rot: [...s.rot],
    scale: [...s.scale],
    lineRot: s.lineRot
      ? {
          point: [...s.lineRot.point],
          direction: [...s.lineRot.direction],
          angleDeg: s.lineRot.angleDeg,
        }
      : undefined,
    tracks: s.tracks.map((t) => ({ ...t })),
    vars: { ...s.vars },
    counter: s.counter,
  };
}

function compileNodes(
  nodes: BlockNode[],
  scope: ExecutionScope,
  out: SceneObjectSpec[]
) {
  for (const node of nodes) {
    if (!node.enabled) continue;
    if (out.length >= MAX_GENERATED_OBJECTS) return;

    switch (node.type) {
      case 'set_var': {
        if (node.varName) {
          scope.vars[node.varName] = evalExpr(node.varValue, scope.vars, 0);
        }
        break;
      }
      case 'move': {
        scope.pos = [
          evalExpr(node.x, scope.vars, scope.pos[0]),
          evalExpr(node.y, scope.vars, scope.pos[1]),
          evalExpr(node.z, scope.vars, scope.pos[2]),
        ];
        break;
      }
      case 'rotate': {
        scope.rot = [
          evalExpr(node.x, scope.vars, scope.rot[0]),
          evalExpr(node.y, scope.vars, scope.rot[1]),
          evalExpr(node.z, scope.vars, scope.rot[2]),
        ];
        break;
      }
      case 'rotate_line': {
        scope.lineRot = {
          point: node.linePoint ? [...node.linePoint] : [0, 1, 0],
          direction: node.lineDirection ? [...node.lineDirection] : [0, 1, 0],
          angleDeg: evalExpr(node.lineAngleDeg, scope.vars, 45),
        };
        break;
      }
      case 'scale': {
        scope.scale = [
          evalExpr(node.x, scope.vars, scope.scale[0]),
          evalExpr(node.y, scope.vars, scope.scale[1]),
          evalExpr(node.z, scope.vars, scope.scale[2]),
        ];
        break;
      }
      case 'anim_rotate': {
        scope.tracks.push({
          kind: 'rotate',
          axis: node.axis || 'y',
          speed: evalExpr(node.speed, scope.vars, 35),
          amplitude: 0,
          frequency: 1,
          radius: 0,
          minScale: 1,
          maxScale: 1,
          phase: evalExpr(node.phase, scope.vars, 0),
          easing: node.easing || 'linear',
        });
        break;
      }
      case 'anim_wave': {
        scope.tracks.push({
          kind: 'wave',
          axis: node.axis || 'y',
          speed: 1,
          amplitude: evalExpr(node.amplitude, scope.vars, 0.5),
          frequency: evalExpr(node.frequency, scope.vars, 2),
          radius: 0,
          minScale: 1,
          maxScale: 1,
          phase: evalExpr(node.phase, scope.vars, 0),
          easing: node.easing || 'linear',
        });
        break;
      }
      case 'anim_orbit': {
        scope.tracks.push({
          kind: 'orbit',
          plane: node.plane || 'xz',
          speed: evalExpr(node.speed, scope.vars, 1),
          amplitude: 0,
          frequency: 1,
          radius: evalExpr(node.radius, scope.vars, 3),
          minScale: 1,
          maxScale: 1,
          phase: evalExpr(node.phase, scope.vars, 0),
          easing: node.easing || 'linear',
        });
        break;
      }
      case 'anim_pulse': {
        scope.tracks.push({
          kind: 'pulse',
          speed: evalExpr(node.speed, scope.vars, 2),
          amplitude: 0,
          frequency: 1,
          radius: 0,
          minScale: evalExpr(node.minScale, scope.vars, 0.85),
          maxScale: evalExpr(node.maxScale, scope.vars, 1.2),
          phase: evalExpr(node.phase, scope.vars, 0),
          easing: node.easing || 'linear',
        });
        break;
      }
      case 'anim_kinematic': {
        scope.tracks.push({
          kind: 'kinematic',
          kinematicMode: node.kinematicMode || 'projectile',
          axis: node.axis || 'x',
          plane: node.plane || 'xz',
          speed: evalExpr(node.speed, scope.vars, 1.15),
          amplitude: evalExpr(node.amplitude, scope.vars, 1.2),
          frequency: evalExpr(node.frequency, scope.vars, 1),
          radius: evalExpr(node.radius, scope.vars, 3.5),
          minScale: 1,
          maxScale: 1,
          phase: evalExpr(node.phase, scope.vars, 0),
          easing: node.easing || 'linear',
          initialVelocity: [
            evalExpr(node.vx, scope.vars, 6),
            evalExpr(node.vy, scope.vars, 8),
            evalExpr(node.vz, scope.vars, 0),
          ],
          acceleration: [
            evalExpr(node.ax, scope.vars, 0),
            evalExpr(node.ay, scope.vars, 0),
            evalExpr(node.az, scope.vars, 0),
          ],
          gravity: evalExpr(node.gravity, scope.vars, 10),
          floorY: evalExpr(node.floorY, scope.vars, 0),
          restitution: evalExpr(node.restitution, scope.vars, 0.4),
          pendulumLength: evalExpr(node.pendulumLength, scope.vars, 3),
          thetaMaxDeg: evalExpr(node.thetaMaxDeg, scope.vars, 35),
          springOmega: evalExpr(node.springOmega, scope.vars, 3),
          duration: evalExpr(node.duration, scope.vars, 2),
          breakTime: evalExpr(node.breakTime, scope.vars, 2.4),
          loopMotion: node.loopMotion ?? true,
        });
        break;
      }
      case 'repeat': {
        const count = Math.min(60, Math.max(0, Math.round(evalExpr(node.count, scope.vars, 1))));
        const iterVar = node.iteratorVar || 'i';
        for (let k = 0; k < count; k++) {
          if (out.length >= MAX_GENERATED_OBJECTS) return;
          const childScope = cloneScope(scope);
          childScope.vars[iterVar] = k;
          compileNodes(node.children || [], childScope, out);
        }
        break;
      }
      case 'if_cond': {
        if (evalCondition(node.condition, scope.vars)) {
          compileNodes(node.children || [], cloneScope(scope), out);
        }
        break;
      }
      case 'shape': {
        const kind = node.shapeKind || 'arch_module';
        const w = evalExpr(node.width, scope.vars, 1.2);
        const h = evalExpr(node.height, scope.vars, 2.0);
        const d = evalExpr(node.depth, scope.vars, 0.8);
        const shapeParams = { ...getDefaultShapeParams(kind), ...(node.shapeParams || {}) };
        if (node.width !== undefined) shapeParams.width = w;
        if (node.height !== undefined) shapeParams.height = h;
        if (node.depth !== undefined) shapeParams.depth = d;
        const dims = resolveDimensionsFromParams(kind, shapeParams, [w, h, d]);
        scope.counter.value += 1;
        out.push({
          id: `blk_obj_${node.id}_${scope.counter.value}`,
          name: `${node.name || node.label || kind} ${scope.counter.value}`,
          source: 'blocks',
          shapeKind: kind,
          dimensions: dims,
          shapeParams,
          basePosition: [...scope.pos],
          baseRotation: [...scope.rot],
          baseScale: [...scope.scale],
          lineRotation: scope.lineRot
            ? {
                point: [...scope.lineRot.point],
                direction: [...scope.lineRot.direction],
                angleDeg: scope.lineRot.angleDeg,
              }
            : undefined,
          material: createMaterialParams(node.color || '#38bdf8', node.finish || 'anodized'),
          motionTracks: [],
          visible: true,
        });
        break;
      }
      default:
        break;
    }
  }
}

export function compileBlocksToObjects(blocks: BlockNode[]): SceneObjectSpec[] {
  const out: SceneObjectSpec[] = [];
  // Two-pass inside scope: shapes queued in current flat block sequence inherit sibling transforms/animations defined in same scope!
  const attachInheritedTracks = (nodes: BlockNode[], scope: ExecutionScope) => {
    const startIdx = out.length;
    compileNodes(nodes, scope, out);
    // Attach trailing tracks in top-level/loop scope to objects emitted in that scope
    for (let idx = startIdx; idx < out.length; idx++) {
      if (out[idx].motionTracks.length === 0 && scope.tracks.length > 0) {
        out[idx].motionTracks = scope.tracks.map((t) => ({ ...t }));
      }
    }
  };

  // Better ordered pass for FormaBlock blocks where `shape` comes BEFORE `move`/`rotate`/`anim_*` at the same level:
  const walkOrdered = (nodes: BlockNode[], parentScope: ExecutionScope) => {
    const scope = cloneScope(parentScope);
    const localStart = out.length;
    const localTracks: MotionTrack[] = [];
    let localPosDelta: Vec3Tuple | null = null;
    let localRotDelta: Vec3Tuple | null = null;
    const localLineRots: LineRotationSpec[] = [];

    for (const node of nodes) {
      if (!node.enabled) continue;
      if (out.length >= MAX_GENERATED_OBJECTS) break;
      if (node.type === 'set_var' && node.varName) {
        scope.vars[node.varName] = evalExpr(node.varValue, scope.vars, 0);
      } else if (node.type === 'shape') {
        const kind = node.shapeKind || 'arch_module';
        const w = evalExpr(node.width, scope.vars, 1.2);
        const h = evalExpr(node.height, scope.vars, 2.0);
        const d = evalExpr(node.depth, scope.vars, 0.8);
        const sp = { ...getDefaultShapeParams(kind), ...(node.shapeParams || {}) };
        if (node.width !== undefined) sp.width = w;
        if (node.height !== undefined) sp.height = h;
        if (node.depth !== undefined) sp.depth = d;
        const dims = resolveDimensionsFromParams(kind, sp, [w, h, d]);
        scope.counter.value += 1;
        out.push({
          id: `blk_obj_${node.id}_${scope.counter.value}`,
          name: `${node.name || node.label || kind} ${scope.counter.value}`,
          source: 'blocks',
          shapeKind: kind,
          dimensions: dims,
          shapeParams: sp,
          basePosition: [...scope.pos],
          baseRotation: [...scope.rot],
          baseScale: [...scope.scale],
          material: createMaterialParams(node.color || '#38bdf8', node.finish || 'anodized'),
          motionTracks: scope.tracks.map((t) => ({ ...t })),
          visible: true,
        });
      } else if (node.type === 'move') {
        localPosDelta = [
          evalExpr(node.x, scope.vars, 0),
          evalExpr(node.y, scope.vars, 0),
          evalExpr(node.z, scope.vars, 0),
        ];
        for (let k = localStart; k < out.length; k++) {
          out[k].basePosition = [
            out[k].basePosition[0] + localPosDelta[0],
            out[k].basePosition[1] + localPosDelta[1],
            out[k].basePosition[2] + localPosDelta[2],
          ];
        }
        scope.pos = [
          scope.pos[0] + localPosDelta[0],
          scope.pos[1] + localPosDelta[1],
          scope.pos[2] + localPosDelta[2],
        ];
      } else if (node.type === 'rotate') {
        localRotDelta = [
          evalExpr(node.x, scope.vars, 0),
          evalExpr(node.y, scope.vars, 0),
          evalExpr(node.z, scope.vars, 0),
        ];
        for (let k = localStart; k < out.length; k++) {
          out[k].baseRotation = [
            out[k].baseRotation[0] + localRotDelta[0],
            out[k].baseRotation[1] + localRotDelta[1],
            out[k].baseRotation[2] + localRotDelta[2],
          ];
        }
        scope.rot = [
          scope.rot[0] + localRotDelta[0],
          scope.rot[1] + localRotDelta[1],
          scope.rot[2] + localRotDelta[2],
        ];
      } else if (node.type === 'rotate_line') {
        const lr: LineRotationSpec = {
          point: node.linePoint ? [...node.linePoint] : [0, 1, 0],
          direction: node.lineDirection ? [...node.lineDirection] : [0, 1, 0],
          angleDeg: evalExpr(node.lineAngleDeg, scope.vars, 45),
        };
        localLineRots.push(lr);
        for (let k = localStart; k < out.length; k++) {
          out[k].lineRotation = lr;
        }
      } else if (
        node.type === 'anim_rotate' ||
        node.type === 'anim_wave' ||
        node.type === 'anim_orbit' ||
        node.type === 'anim_pulse' ||
        node.type === 'anim_kinematic'
      ) {
        const tmpScope = cloneScope(scope);
        tmpScope.tracks = [];
        compileNodes([node], tmpScope, []);
        if (tmpScope.tracks.length > 0) {
          const tr = tmpScope.tracks[0];
          localTracks.push(tr);
          for (let k = localStart; k < out.length; k++) {
            out[k].motionTracks.push({ ...tr });
          }
        }
      } else if (node.type === 'repeat') {
        const count = Math.min(60, Math.max(0, Math.round(evalExpr(node.count, scope.vars, 1))));
        const iterVar = node.iteratorVar || 'i';
        for (let idx = 0; idx < count; idx++) {
          if (out.length >= MAX_GENERATED_OBJECTS) break;
          const iterScope = cloneScope(scope);
          iterScope.vars[iterVar] = idx;
          walkOrdered(node.children || [], iterScope);
        }
      } else if (node.type === 'if_cond') {
        if (evalCondition(node.condition, scope.vars)) {
          walkOrdered(node.children || [], scope);
        }
      }
    }
    void localLineRots;
    void localTracks;
  };

  void attachInheritedTracks;
  walkOrdered(blocks, {
    pos: [0, 0, 0],
    rot: [0, 0, 0],
    scale: [1, 1, 1],
    tracks: [],
    vars: {},
    counter: { value: 0 },
  });

  return out;
}

export function evaluateObjectAtTime(
  spec: SceneObjectSpec,
  override: ObjectOverride | undefined,
  simTime: number
): EvaluatedObjectState {
  let visible = override?.visible ?? spec.visible;

  let pos: Vec3Tuple = override?.absolutePosition
    ? [...override.absolutePosition]
    : [
        spec.basePosition[0] + (override?.positionOffset?.[0] ?? 0),
        spec.basePosition[1] + (override?.positionOffset?.[1] ?? 0),
        spec.basePosition[2] + (override?.positionOffset?.[2] ?? 0),
      ];

  let rot: Vec3Tuple = [
    spec.baseRotation[0] + (override?.rotationOffset?.[0] ?? 0),
    spec.baseRotation[1] + (override?.rotationOffset?.[1] ?? 0),
    spec.baseRotation[2] + (override?.rotationOffset?.[2] ?? 0),
  ];

  const baseScale = override?.scaleMultiplier
    ? ([
        spec.baseScale[0] * override.scaleMultiplier[0],
        spec.baseScale[1] * override.scaleMultiplier[1],
        spec.baseScale[2] * override.scaleMultiplier[2],
      ] as Vec3Tuple)
    : ([...spec.baseScale] as Vec3Tuple);

  const dims: Vec3Tuple = override?.dimensionsOverride
    ? [...override.dimensionsOverride]
    : [...spec.dimensions];

  const shapeParams = {
    ...getDefaultShapeParams(spec.shapeKind),
    ...(spec.shapeParams || {}),
    ...(override?.shapeParamsOverride || {}),
  };

  const material = {
    ...spec.material,
    color: override?.colorOverride ?? spec.material.color,
    finish: override?.finishOverride ?? spec.material.finish,
    emissive: override?.colorOverride ?? spec.material.emissive,
    emissiveIntensity: override?.emissiveIntensityOverride ?? spec.material.emissiveIntensity,
    opacity: override?.opacityOverride ?? spec.material.opacity,
    wireframe: override?.wireframeOverride ?? spec.material.wireframe,
    flatShading: override?.flatShadingOverride ?? spec.material.flatShading,
    doubleSided: override?.doubleSidedOverride ?? spec.material.doubleSided,
  };

  let quat = override?.baseQuaternion ?? spec.baseQuaternion;
  if (spec.lineRotation && !override?.baseQuaternion) {
    const startQ = quat ?? (() => {
      const q = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(
          THREE.MathUtils.degToRad(rot[0]),
          THREE.MathUtils.degToRad(rot[1]),
          THREE.MathUtils.degToRad(rot[2]),
          'XYZ'
        )
      );
      return [q.x, q.y, q.z, q.w] as [number, number, number, number];
    })();
    const rotated = rotateQuaternionAndPointAroundLine(
      pos,
      startQ,
      spec.lineRotation.point,
      spec.lineRotation.direction,
      spec.lineRotation.angleDeg
    );
    pos = rotated.position;
    quat = rotated.quaternion;
  }

  if (override?.eventActions && override.eventActions.length > 0) {
    for (const act of override.eventActions) {
      if (act.time <= simTime) {
        if (act.kind === 'color' && act.color) {
          material.color = act.color;
          material.emissive = act.color;
          if (act.emissiveIntensity !== undefined) {
            material.emissiveIntensity = act.emissiveIntensity;
          }
        } else if (act.kind === 'visibility' && act.visible !== undefined) {
          visible = act.visible;
        }
      }
    }
  }

  const tracks = resolveEffectiveTracks(spec, override);
  const localT = Math.max(0, simTime - (override?.eventStartTime ?? 0));
  let pulseMult = 1;

  for (let idx = 0; idx < tracks.length; idx++) {
    const tr = tracks[idx];
    const easing = override?.trackEasings?.[idx] ?? tr.easing ?? override?.defaultEasing ?? 'linear';

    if (tr.kind === 'waypoint_path' && tr.waypoints && tr.waypoints.length >= 2) {
      const wp = evaluateWaypointPathPoint(
        tr.waypoints,
        localT,
        tr.duration || 4,
        Boolean(tr.pathClosed),
        tr.pathSmooth !== false,
        easing
      );
      pos = [...wp];
      continue;
    }

    if (tr.kind === 'rotate') {
      const deltaDeg = tr.speed * localT;
      if (tr.axis === 'x') rot[0] += deltaDeg;
      else if (tr.axis === 'z') rot[2] += deltaDeg;
      else rot[1] += deltaDeg;
    } else if (tr.kind === 'pivot_rotate') {
      const pivotPt = tr.pivotPoint || [0, 0, 0];
      const pivotAx = tr.pivotAxis || [0, 1, 0];
      const angleDeg = tr.speed * localT;
      const curQ = quat ?? (() => {
        const q = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(
            THREE.MathUtils.degToRad(rot[0]),
            THREE.MathUtils.degToRad(rot[1]),
            THREE.MathUtils.degToRad(rot[2]),
            'XYZ'
          )
        );
        return [q.x, q.y, q.z, q.w] as [number, number, number, number];
      })();
      const res = rotateQuaternionAndPointAroundLine(pos, curQ, pivotPt, pivotAx, angleDeg);
      pos = res.position;
      quat = res.quaternion;
    } else if (tr.kind === 'wave') {
      const disp = tr.amplitude * applyPingPongEasing(localT * tr.frequency * Math.PI * 2 + tr.phase, easing);
      if (tr.axis === 'x') pos[0] += disp;
      else if (tr.axis === 'z') pos[2] += disp;
      else pos[1] += disp;
    } else if (tr.kind === 'orbit') {
      const theta = localT * tr.speed + tr.phase;
      const c = Math.cos(theta) * tr.radius;
      const s = Math.sin(theta) * tr.radius;
      if (tr.plane === 'xy') {
        pos[0] += c;
        pos[1] += s;
      } else if (tr.plane === 'yz') {
        pos[1] += c;
        pos[2] += s;
      } else {
        pos[0] += c;
        pos[2] += s;
      }
    } else if (tr.kind === 'pulse') {
      const u = 0.5 + 0.5 * applyPingPongEasing(localT * tr.speed + tr.phase, easing);
      pulseMult *= tr.minScale + (tr.maxScale - tr.minScale) * u;
    } else if (tr.kind === 'kinematic') {
      const mode = tr.kinematicMode || 'projectile';
      const [vx0, vy0, vz0] = tr.initialVelocity || [0, 0, 0];
      const [ax, ay, az] = tr.acceleration || [0, 0, 0];
      const g = tr.gravity ?? 10;
      const floorY = tr.floorY ?? 0;

      if (mode === 'projectile') {
        const dy0 = Math.max(0, pos[1] - floorY);
        const flightTime =
          tr.duration && tr.duration > 0
            ? tr.duration
            : Math.max(0.5, (vy0 + Math.sqrt(Math.max(0, vy0 * vy0 + 2 * g * dy0))) / Math.max(0.1, g));
        const tEff =
          tr.loopMotion !== false && flightTime > 0
            ? localT % Math.max(0.25, flightTime)
            : tr.duration === 0 || floorY < -10
              ? localT
              : Math.min(localT, flightTime);
        pos[0] += vx0 * tEff + 0.5 * ax * tEff * tEff;
        pos[1] += vy0 * tEff - 0.5 * g * tEff * tEff;
        pos[2] += vz0 * tEff + 0.5 * az * tEff * tEff;
        if (pos[1] < floorY && (tr.restitution ?? 0) > 0 && floorY > -15) {
          pos[1] = floorY;
        }
      } else if (mode === 'freefall') {
        const yLift = tr.startYOffset ?? 0;
        const startY = pos[1] + yLift;
        const dropH = Math.max(0.2, startY - floorY);
        const tDrop = Math.sqrt((2 * dropH) / Math.max(0.1, g));
        const rest = Math.min(0.92, Math.max(0, tr.restitution ?? 0.35));
        const period = tDrop * (1 + rest * 2 + 0.45);
        const tEff = tr.loopMotion !== false ? localT % Math.max(0.5, period) : Math.min(localT, period);
        if (tEff <= tDrop) {
          pos[1] = Math.max(floorY, startY - 0.5 * g * tEff * tEff);
        } else if (rest > 0.05) {
          const vImp = g * tDrop * rest;
          const tB = tEff - tDrop;
          const bDur = (2 * vImp) / Math.max(0.1, g);
          if (tB <= bDur) {
            pos[1] = Math.max(floorY, floorY + vImp * tB - 0.5 * g * tB * tB);
          } else {
            pos[1] = floorY;
          }
        } else {
          pos[1] = floorY;
        }
      } else if (mode === 'pendulum') {
        const L = Math.max(0.3, tr.pendulumLength ?? 3);
        const omega = Math.sqrt(Math.max(0.1, g) / L);
        const thetaMax = THREE.MathUtils.degToRad(tr.thetaMaxDeg ?? 35);
        const theta = thetaMax * Math.cos(omega * localT + (tr.phase || 0));
        pos[0] += L * Math.sin(theta);
        pos[1] += L * (1 - Math.cos(theta));
        rot[2] += THREE.MathUtils.radToDeg(theta);
      } else if (mode === 'spring_shm') {
        const omega = tr.springOmega ?? 3;
        const disp = tr.amplitude * Math.cos(omega * localT + (tr.phase || 0));
        if (tr.axis === 'y') pos[1] += disp;
        else if (tr.axis === 'z') pos[2] += disp;
        else pos[0] += disp;
      } else if (mode === 'linear_accel') {
        const dur = tr.duration ?? 0;
        const tEff =
          dur > 0
            ? tr.loopMotion !== false
              ? localT % dur
              : Math.min(localT, dur)
            : localT;
        pos[0] += vx0 * tEff + 0.5 * ax * tEff * tEff;
        pos[1] += vy0 * tEff + 0.5 * ay * tEff * tEff;
        pos[2] += vz0 * tEff + 0.5 * az * tEff * tEff;
      } else if (mode === 'string_break') {
        const R = tr.radius || 3.5;
        const omega = tr.speed || 1.15;
        const tBreak = tr.breakTime ?? 2.4;
        const phase = tr.phase || 0;
        if (localT <= tBreak) {
          const theta = omega * localT + phase;
          if (tr.plane === 'xy') {
            pos[0] += R * Math.cos(theta);
            pos[1] += R * Math.sin(theta);
          } else {
            pos[0] += R * Math.cos(theta);
            pos[2] += R * Math.sin(theta);
          }
        } else {
          const thetaB = omega * tBreak + phase;
          const dt = localT - tBreak;
          if (tr.plane === 'xy') {
            const xb = R * Math.cos(thetaB);
            const yb = R * Math.sin(thetaB);
            const vxB = -R * omega * Math.sin(thetaB);
            const vyB = R * omega * Math.cos(thetaB);
            pos[0] += xb + vxB * dt;
            pos[1] += yb + vyB * dt;
          } else {
            const xb = R * Math.cos(thetaB);
            const zb = R * Math.sin(thetaB);
            const vxB = -R * omega * Math.sin(thetaB);
            const vzB = R * omega * Math.cos(thetaB);
            pos[0] += xb + vxB * dt;
            pos[2] += zb + vzB * dt;
          }
        }
      }
    }
  }

  const finalScale: Vec3Tuple = [
    baseScale[0] * pulseMult,
    baseScale[1] * pulseMult,
    baseScale[2] * pulseMult,
  ];

  return {
    id: spec.id,
    spec,
    visible,
    position: pos,
    rotation: rot,
    quaternion: quat,
    scale: finalScale,
    dimensions: dims,
    shapeParams,
    material,
    motionTracks: tracks,
    hasOverride: Boolean(override),
    showMotionCurve: override?.showMotionCurve ?? true,
    motionCurveColor: override?.motionCurveColor ?? tracks.find((t) => t.curveColor)?.curveColor,
    sourceTime: simTime,
  };
}
