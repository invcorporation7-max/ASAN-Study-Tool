import * as THREE from 'three';
import {
  BlockNode,
  createMaterialParams,
  EasingKind,
  EvaluatedObjectSpec,
  MotionTrack,
  ObjectOverride,
  ReferenceFrameSpec,
  SceneObjectSpec,
  SHAPE_LABELS,
  ShapeParams,
  Vec3Tuple,
} from '../types/studio';
import { applyEasing } from './motionEasing';
import {
  evalBoolCondition,
  evalMathExpr,
  getDefaultShapeParams,
  resolveDimensionsFromParams,
} from './shapeEquations';
import { applyLineRotationToEulerPose } from './sliceMath';

export interface CompiledStudioResult {
  objects: SceneObjectSpec[];
  referenceFrames: ReferenceFrameSpec[];
  variables: Record<string, number>;
  arrays: Record<string, number[]>;
  executionLog: string[];
}

function resolveVectorDelta(
  blk: BlockNode,
  vars: Record<string, number>,
  arrays: Record<string, number[]>
): Vec3Tuple {
  const mode = blk.moveMode || 'xyz';
  if (mode === 'polar') {
    const r = evalMathExpr(blk.r, vars, 0, arrays);
    const thetaRad = (evalMathExpr(blk.theta, vars, 0, arrays) * Math.PI) / 180;
    const phiRad = (evalMathExpr(blk.phi ?? '90', vars, 90, arrays) * Math.PI) / 180;
    return [
      r * Math.sin(phiRad) * Math.cos(thetaRad),
      r * Math.cos(phiRad),
      r * Math.sin(phiRad) * Math.sin(thetaRad),
    ];
  }
  if (mode === 'dist_dir') {
    const dist = evalMathExpr(blk.distance, vars, 0, arrays);
    const dx = evalMathExpr(blk.dx, vars, 1, arrays);
    const dy = evalMathExpr(blk.dy, vars, 0, arrays);
    const dz = evalMathExpr(blk.dz, vars, 0, arrays);
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-6) return [dist, 0, 0];
    return [(dx / len) * dist, (dy / len) * dist, (dz / len) * dist];
  }
  return [
    evalMathExpr(blk.x, vars, 0, arrays),
    evalMathExpr(blk.y, vars, 0, arrays),
    evalMathExpr(blk.z, vars, 0, arrays),
  ];
}

function directionToEulerDeg(dx: number, dy: number, dz: number): Vec3Tuple {
  const target = new THREE.Vector3(dx, dy, dz);
  if (target.lengthSq() < 1e-8) return [0, 0, 0];
  target.normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), target);
  const euler = new THREE.Euler().setFromQuaternion(quat, 'XYZ');
  return [
    Number(THREE.MathUtils.radToDeg(euler.x).toFixed(2)),
    Number(THREE.MathUtils.radToDeg(euler.y).toFixed(2)),
    Number(THREE.MathUtils.radToDeg(euler.z).toFixed(2)),
  ];
}

export function compileBlocksFull(blocks: BlockNode[]): CompiledStudioResult {
  const out: SceneObjectSpec[] = [];
  const frames: ReferenceFrameSpec[] = [];
  const globalVars: Record<string, number> = {};
  const globalArrays: Record<string, number[]> = {};
  const executionLog: string[] = [];
  let seq = 0;

  function evalList(
    list: BlockNode[],
    vars: Record<string, number>,
    arrays: Record<string, number[]>,
    pathTag: string,
    lastCreatedRef: { current: SceneObjectSpec | null }
  ) {
    for (let idx = 0; idx < list.length; idx++) {
      const blk = list[idx];
      if (!blk.enabled) continue;

      if (blk.type === 'set_var' || blk.type === 'math_eval') {
        const vn = (blk.varName || 'v').trim();
        if (vn) {
          const val = evalMathExpr(blk.expr, vars, 0, arrays);
          vars[vn] = val;
          globalVars[vn] = val;
        }
        continue;
      }

      if (blk.type === 'unary_op') {
        const vn = (blk.varName || 'v').trim();
        if (!vn) continue;
        const cur = vars[vn] ?? 0;
        const operand = evalMathExpr(blk.expr, vars, 1, arrays);
        let next = cur;
        switch (blk.unaryOp || 'inc') {
          case 'inc':
            next = cur + 1;
            break;
          case 'dec':
            next = cur - 1;
            break;
          case 'neg':
            next = -cur;
            break;
          case 'not':
            next = cur ? 0 : 1;
            break;
          case 'bitnot':
            next = ~(cur | 0);
            break;
          case 'add_assign':
            next = cur + operand;
            break;
          case 'sub_assign':
            next = cur - operand;
            break;
          case 'mul_assign':
            next = cur * operand;
            break;
          case 'div_assign':
            next = Math.abs(operand) > 1e-8 ? cur / operand : cur;
            break;
        }
        vars[vn] = next;
        globalVars[vn] = next;
        continue;
      }

      if (blk.type === 'create_array') {
        const an = (blk.varName || 'arr').trim();
        if (!an) continue;
        const parsed = (blk.arrayValues || '3, 1, 4, 2')
          .split(',')
          .map((s) => evalMathExpr(s.trim(), vars, 0, arrays));
        arrays[an] = parsed;
        globalArrays[an] = [...parsed];
        vars[`${an}_len`] = parsed.length;
        globalVars[`${an}_len`] = parsed.length;
        continue;
      }

      if (blk.type === 'sort_array') {
        const an = (blk.varName || 'arr').trim();
        const cur = arrays[an] ? [...arrays[an]] : [];
        cur.sort((a, b) => (blk.sortOrder === 'desc' ? b - a : a - b));
        arrays[an] = cur;
        globalArrays[an] = [...cur];
        if (cur.length > 0) {
          vars[`${an}_min`] = blk.sortOrder === 'desc' ? cur[cur.length - 1] : cur[0];
          vars[`${an}_max`] = blk.sortOrder === 'desc' ? cur[0] : cur[cur.length - 1];
          globalVars[`${an}_min`] = vars[`${an}_min`];
          globalVars[`${an}_max`] = vars[`${an}_max`];
        }
        continue;
      }

      if (blk.type === 'search_array') {
        const an = (blk.varName || 'arr').trim();
        const target = evalMathExpr(blk.targetExpr, vars, 0, arrays);
        const resVar = (blk.resultVar || 'foundIdx').trim() || 'foundIdx';
        const arr = arrays[an] || [];
        let found = -1;
        if (blk.searchAlgo === 'binary') {
          const sorted = [...arr].sort((a, b) => a - b);
          let lo = 0;
          let hi = sorted.length - 1;
          while (lo <= hi) {
            const mid = Math.floor((lo + hi) / 2);
            if (Math.abs(sorted[mid] - target) < 1e-6) {
              found = mid;
              break;
            }
            if (sorted[mid] < target) lo = mid + 1;
            else hi = mid - 1;
          }
        } else {
          found = arr.findIndex((v) => Math.abs(v - target) < 1e-6);
        }
        vars[resVar] = found;
        globalVars[resVar] = found;
        executionLog.push(`Search ${an} (${blk.searchAlgo || 'linear'}) for ${target} => ${resVar}=${found}`);
        continue;
      }

      if (blk.type === 'repeat') {
        const count = Math.max(1, Math.min(48, Math.round(evalMathExpr(blk.count, vars, 4, arrays))));
        const varName = (blk.varName || 'i').trim() || 'i';
        for (let i = 0; i < count; i++) {
          vars[varName] = i;
          globalVars[varName] = i;
          evalList(blk.children || [], vars, arrays, `${pathTag}_${idx}_${i}`, lastCreatedRef);
        }
        continue;
      }

      if (blk.type === 'for_loop') {
        const initVar = (blk.initVar || blk.varName || 'i').trim() || 'i';
        vars[initVar] = evalMathExpr(blk.initExpr ?? '0', vars, 0, arrays);
        globalVars[initVar] = vars[initVar];
        let guard = 0;
        while (guard < 60 && evalBoolCondition(blk.condition || `${initVar} < 4`, vars, arrays)) {
          evalList(blk.children || [], vars, arrays, `${pathTag}_${idx}_for_${guard}`, lastCreatedRef);
          const nextVal = evalMathExpr(blk.stepExpr || `${initVar} + 1`, vars, vars[initVar] + 1, arrays);
          vars[initVar] = nextVal;
          globalVars[initVar] = nextVal;
          guard += 1;
        }
        continue;
      }

      if (blk.type === 'while_loop') {
        let guard = 0;
        while (guard < 60 && evalBoolCondition(blk.condition || 'i < 3', vars, arrays)) {
          evalList(blk.children || [], vars, arrays, `${pathTag}_${idx}_whl_${guard}`, lastCreatedRef);
          guard += 1;
        }
        continue;
      }

      if (blk.type === 'do_while') {
        let guard = 0;
        do {
          evalList(blk.children || [], vars, arrays, `${pathTag}_${idx}_do_${guard}`, lastCreatedRef);
          guard += 1;
        } while (guard < 60 && evalBoolCondition(blk.condition || 'false', vars, arrays));
        continue;
      }

      if (blk.type === 'if_cond') {
        if (evalBoolCondition(blk.condition, vars, arrays)) {
          evalList(blk.children || [], vars, arrays, `${pathTag}_${idx}_if`, lastCreatedRef);
        } else {
          let matchedLadder = false;
          if (blk.ifMode === 'ladder' && Array.isArray(blk.elseIfBranches)) {
            for (let bIdx = 0; bIdx < blk.elseIfBranches.length; bIdx++) {
              const branch = blk.elseIfBranches[bIdx];
              if (evalBoolCondition(branch.condition, vars, arrays)) {
                evalList(branch.children || [], vars, arrays, `${pathTag}_${idx}_elif_${bIdx}`, lastCreatedRef);
                matchedLadder = true;
                break;
              }
            }
          }
          if (!matchedLadder && (blk.ifMode === 'if_else' || blk.ifMode === 'ladder') && Array.isArray(blk.elseChildren)) {
            evalList(blk.elseChildren, vars, arrays, `${pathTag}_${idx}_else`, lastCreatedRef);
          }
        }
        continue;
      }

      if (blk.type === 'switch_case') {
        const swVal = evalMathExpr(blk.switchExpr, vars, 0, arrays);
        let matched = false;
        const cases = blk.switchCases || [];
        for (let cIdx = 0; cIdx < cases.length; cIdx++) {
          const caseVal = evalMathExpr(cases[cIdx].matchValue, vars, NaN, arrays);
          if (Math.abs(swVal - caseVal) < 1e-6) {
            evalList(cases[cIdx].children || [], vars, arrays, `${pathTag}_${idx}_case_${cIdx}`, lastCreatedRef);
            matched = true;
            break;
          }
        }
        if (!matched && Array.isArray(blk.defaultChildren)) {
          evalList(blk.defaultChildren, vars, arrays, `${pathTag}_${idx}_default`, lastCreatedRef);
        }
        continue;
      }

      if (blk.type === 'ref_frame') {
        frames.push({
          id: `frame_${blk.id}_${pathTag}_${idx}`,
          name: blk.label?.trim() || `Frame ${frames.length + 1}`,
          origin: [
            evalMathExpr(blk.posX, vars, 0, arrays),
            evalMathExpr(blk.posY, vars, 0, arrays),
            evalMathExpr(blk.posZ, vars, 0, arrays),
          ],
          direction: [
            evalMathExpr(blk.dx, vars, 1, arrays),
            evalMathExpr(blk.dy, vars, 0, arrays),
            evalMathExpr(blk.dz, vars, 0, arrays),
          ],
          velocity: [
            evalMathExpr(blk.vx, vars, 0, arrays),
            evalMathExpr(blk.vy, vars, 0, arrays),
            evalMathExpr(blk.vz, vars, 0, arrays),
          ],
          acceleration: [
            evalMathExpr(blk.ax, vars, 0, arrays),
            evalMathExpr(blk.ay, vars, 0, arrays),
            evalMathExpr(blk.az, vars, 0, arrays),
          ],
          rotAxis: blk.axis || 'y',
          angularSpeedDeg: evalMathExpr(blk.speed, vars, 0, arrays),
          oscAxis: blk.oscAxis || 'x',
          oscAmplitude: evalMathExpr(blk.oscAmplitude, vars, 0, arrays),
          oscFrequency: evalMathExpr(blk.oscFrequency, vars, 1, arrays),
          oscPhase: evalMathExpr(blk.oscPhase, vars, 0, arrays),
        });
        continue;
      }

      if (blk.type === 'shape') {
        const kind = blk.shapeKind || 'arch_module';
        const def = getDefaultShapeParams(kind);
        const w = evalMathExpr(blk.width, vars, def.width ?? 1.2, arrays);
        const h = evalMathExpr(blk.height, vars, def.height ?? 1.5, arrays);
        const d = evalMathExpr(blk.depth, vars, def.depth ?? 1.0, arrays);
        const r = evalMathExpr(blk.radius, vars, def.radius ?? w * 0.5, arrays);
        const rIn = evalMathExpr(blk.innerRadius, vars, def.innerRadius ?? r * 0.6, arrays);
        const tr = evalMathExpr(blk.tubeRadius, vars, def.tubeRadius ?? 0.32, arrays);
        const sides = Math.max(3, Math.round(evalMathExpr(blk.sides, vars, def.sides ?? 6, arrays)));
        const thick = evalMathExpr(blk.thickness, vars, def.thickness ?? 0.2, arrays);

        const shapeParams: ShapeParams = {
          ...def,
          side: w,
          width: w,
          height: h,
          depth: d,
          radius: r,
          innerRadius: rIn,
          tubeRadius: tr,
          sides,
          thickness: thick,
          rx: w,
          ry: h,
          rz: d,
          equationMode: blk.equationMode || def.equationMode,
          equationsText: blk.equationsText ?? def.equationsText,
          eqX: blk.eqX ?? def.eqX,
          eqY: blk.eqY ?? def.eqY,
          eqZ: blk.eqZ ?? def.eqZ,
          tMin: evalMathExpr(blk.tMin, vars, def.tMin ?? -2.2, arrays),
          tMax: evalMathExpr(blk.tMax, vars, def.tMax ?? 2.2, arrays),
        };

        const dims = resolveDimensionsFromParams(kind, shapeParams);
        let basePos: Vec3Tuple = blk.useInlinePose
          ? [
              evalMathExpr(blk.posX, vars, 0, arrays),
              evalMathExpr(blk.posY, vars, 0, arrays),
              evalMathExpr(blk.posZ, vars, 0, arrays),
            ]
          : [0, 0, 0];
        let baseRot: Vec3Tuple = [0, 0, 0];

        if (blk.useInlinePose) {
          const ang = evalMathExpr(blk.lineAngle, vars, 0, arrays);
          if (Math.abs(ang) > 1e-4) {
            const posed = applyLineRotationToEulerPose(
              basePos,
              baseRot,
              [
                evalMathExpr(blk.linePx, vars, 0, arrays),
                evalMathExpr(blk.linePy, vars, 0, arrays),
                evalMathExpr(blk.linePz, vars, 0, arrays),
              ],
              [
                evalMathExpr(blk.lineDx, vars, 0, arrays),
                evalMathExpr(blk.lineDy, vars, 1, arrays),
                evalMathExpr(blk.lineDz, vars, 0, arrays),
              ],
              ang
            );
            basePos = posed.position;
            baseRot = posed.rotation;
          }
        }

        seq += 1;
        const spec: SceneObjectSpec = {
          id: `blk_${blk.id}_${pathTag}_${seq}`,
          name: blk.label?.trim() || `${SHAPE_LABELS[kind]} ${seq}`,
          source: 'blocks',
          shapeKind: kind,
          dimensions: dims,
          shapeParams,
          basePosition: basePos,
          baseRotation: baseRot,
          baseScale: [1, 1, 1],
          material: createMaterialParams(blk.color || '#38bdf8', blk.finish || 'anodized'),
          motionTracks: [],
          visible: true,
        };
        out.push(spec);
        lastCreatedRef.current = spec;
        continue;
      }

      const lastCreated = lastCreatedRef.current;
      if (!lastCreated) continue;

      if (blk.type === 'move') {
        const delta = resolveVectorDelta(blk, vars, arrays);
        lastCreated.basePosition = [
          lastCreated.basePosition[0] + delta[0],
          lastCreated.basePosition[1] + delta[1],
          lastCreated.basePosition[2] + delta[2],
        ];
      } else if (blk.type === 'set_position') {
        lastCreated.basePosition = resolveVectorDelta(blk, vars, arrays);
      } else if (blk.type === 'set_direction') {
        const dx = evalMathExpr(blk.dx ?? blk.x, vars, 0, arrays);
        const dy = evalMathExpr(blk.dy ?? blk.y, vars, 1, arrays);
        const dz = evalMathExpr(blk.dz ?? blk.z, vars, 0, arrays);
        lastCreated.baseRotation = directionToEulerDeg(dx, dy, dz);
      } else if (blk.type === 'rotate') {
        lastCreated.baseRotation = [
          lastCreated.baseRotation[0] + evalMathExpr(blk.x, vars, 0, arrays),
          lastCreated.baseRotation[1] + evalMathExpr(blk.y, vars, 0, arrays),
          lastCreated.baseRotation[2] + evalMathExpr(blk.z, vars, 0, arrays),
        ];
      } else if (blk.type === 'rotate_line') {
        const ang = evalMathExpr(blk.lineAngle, vars, 0, arrays);
        const posed = applyLineRotationToEulerPose(
          lastCreated.basePosition,
          lastCreated.baseRotation,
          [
            evalMathExpr(blk.linePx, vars, 0, arrays),
            evalMathExpr(blk.linePy, vars, 0, arrays),
            evalMathExpr(blk.linePz, vars, 0, arrays),
          ],
          [
            evalMathExpr(blk.lineDx, vars, 1, arrays),
            evalMathExpr(blk.lineDy, vars, 1, arrays),
            evalMathExpr(blk.lineDz, vars, 0, arrays),
          ],
          ang
        );
        lastCreated.basePosition = posed.position;
        lastCreated.baseRotation = posed.rotation;
      } else if (blk.type === 'scale') {
        lastCreated.baseScale = [
          lastCreated.baseScale[0] * Math.max(0.05, evalMathExpr(blk.x, vars, 1, arrays)),
          lastCreated.baseScale[1] * Math.max(0.05, evalMathExpr(blk.y, vars, 1, arrays)),
          lastCreated.baseScale[2] * Math.max(0.05, evalMathExpr(blk.z, vars, 1, arrays)),
        ];
      } else if (blk.type === 'anim_rotate') {
        lastCreated.motionTracks.push({
          kind: 'rotate',
          axis: blk.axis || 'y',
          speed: evalMathExpr(blk.speed, vars, 30, arrays),
          amplitude: 0,
          frequency: 0,
          radius: 0,
          minScale: 1,
          maxScale: 1,
          phase: evalMathExpr(blk.phase, vars, 0, arrays),
          easing: 'linear',
        });
      } else if (blk.type === 'anim_wave') {
        lastCreated.motionTracks.push({
          kind: 'wave',
          axis: blk.axis || 'y',
          speed: 0,
          amplitude: evalMathExpr(blk.amplitude, vars, 0.35, arrays),
          frequency: evalMathExpr(blk.frequency, vars, 1.5, arrays),
          radius: 0,
          minScale: 1,
          maxScale: 1,
          phase: evalMathExpr(blk.phase, vars, 0, arrays),
          easing: 'linear',
        });
      } else if (blk.type === 'anim_orbit') {
        lastCreated.motionTracks.push({
          kind: 'orbit',
          plane: blk.plane || 'xz',
          speed: evalMathExpr(blk.speed, vars, 0.8, arrays),
          amplitude: 0,
          frequency: 0,
          radius: evalMathExpr(blk.radius, vars, 2.5, arrays),
          minScale: 1,
          maxScale: 1,
          phase: evalMathExpr(blk.phase, vars, 0, arrays),
          easing: 'linear',
        });
      } else if (blk.type === 'anim_pulse') {
        lastCreated.motionTracks.push({
          kind: 'pulse',
          speed: evalMathExpr(blk.speed, vars, 2.0, arrays),
          amplitude: 0,
          frequency: 0,
          radius: 0,
          minScale: evalMathExpr(blk.minScale, vars, 0.85, arrays),
          maxScale: evalMathExpr(blk.maxScale, vars, 1.15, arrays),
          phase: evalMathExpr(blk.phase, vars, 0, arrays),
          easing: 'linear',
        });
      } else if (blk.type === 'anim_accelerate') {
        lastCreated.motionTracks.push({
          kind: 'accelerate',
          speed: 0,
          amplitude: 0,
          frequency: 0,
          radius: 0,
          minScale: 1,
          maxScale: 1,
          phase: 0,
          easing: 'linear',
          velocity: [
            evalMathExpr(blk.vx, vars, 0.5, arrays),
            evalMathExpr(blk.vy, vars, 0, arrays),
            evalMathExpr(blk.vz, vars, 0, arrays),
          ],
          acceleration: [
            evalMathExpr(blk.ax, vars, 0.2, arrays),
            evalMathExpr(blk.ay, vars, 0, arrays),
            evalMathExpr(blk.az, vars, 0, arrays),
          ],
        });
      }
    }
  }

  evalList(blocks, globalVars, globalArrays, 'root', { current: null });
  return {
    objects: out,
    referenceFrames: frames,
    variables: globalVars,
    arrays: globalArrays,
    executionLog,
  };
}

export function compileBlocksToObjects(blocks: BlockNode[]): SceneObjectSpec[] {
  return compileBlocksFull(blocks).objects;
}

export function evaluateReferenceFrameAtTime(
  frame: ReferenceFrameSpec,
  simTime: number
): {
  origin: Vec3Tuple;
  basisX: Vec3Tuple;
  basisY: Vec3Tuple;
  basisZ: Vec3Tuple;
} {
  const oscVal =
    Math.abs(frame.oscAmplitude) > 1e-6
      ? frame.oscAmplitude * Math.sin(simTime * (frame.oscFrequency || 1) + (frame.oscPhase || 0))
      : 0;

  const ox =
    frame.origin[0] +
    frame.velocity[0] * simTime +
    0.5 * frame.acceleration[0] * simTime * simTime +
    (frame.oscAxis === 'x' ? oscVal : 0);
  const oy =
    frame.origin[1] +
    frame.velocity[1] * simTime +
    0.5 * frame.acceleration[1] * simTime * simTime +
    (frame.oscAxis === 'y' ? oscVal : 0);
  const oz =
    frame.origin[2] +
    frame.velocity[2] * simTime +
    0.5 * frame.acceleration[2] * simTime * simTime +
    (frame.oscAxis === 'z' ? oscVal : 0);

  const dirVec = new THREE.Vector3(frame.direction[0], frame.direction[1], frame.direction[2]);
  if (dirVec.lengthSq() < 1e-8) dirVec.set(1, 0, 0);
  dirVec.normalize();

  const baseQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dirVec);
  const rotAxisVec =
    frame.rotAxis === 'x'
      ? new THREE.Vector3(1, 0, 0)
      : frame.rotAxis === 'z'
        ? new THREE.Vector3(0, 0, 1)
        : new THREE.Vector3(0, 1, 0);
  const spinQuat = new THREE.Quaternion().setFromAxisAngle(
    rotAxisVec,
    THREE.MathUtils.degToRad(frame.angularSpeedDeg * simTime)
  );
  const totalQuat = spinQuat.multiply(baseQuat);

  const ex = new THREE.Vector3(1, 0, 0).applyQuaternion(totalQuat).normalize();
  const ey = new THREE.Vector3(0, 1, 0).applyQuaternion(totalQuat).normalize();
  const ez = new THREE.Vector3(0, 0, 1).applyQuaternion(totalQuat).normalize();

  return {
    origin: [ox, oy, oz],
    basisX: [ex.x, ex.y, ex.z],
    basisY: [ey.x, ey.y, ey.z],
    basisZ: [ez.x, ez.y, ez.z],
  };
}

export function evaluateCoordsInFrame(
  worldPos: Vec3Tuple,
  frame: ReferenceFrameSpec | null,
  simTime: number
): Vec3Tuple {
  if (!frame) return worldPos;
  const fState = evaluateReferenceFrameAtTime(frame, simTime);
  const dx = worldPos[0] - fState.origin[0];
  const dy = worldPos[1] - fState.origin[1];
  const dz = worldPos[2] - fState.origin[2];
  return [
    dx * fState.basisX[0] + dy * fState.basisX[1] + dz * fState.basisX[2],
    dx * fState.basisY[0] + dy * fState.basisY[1] + dz * fState.basisY[2],
    dx * fState.basisZ[0] + dy * fState.basisZ[1] + dz * fState.basisZ[2],
  ];
}

function shapedWavePhase(
  t: number,
  freq: number,
  phase: number,
  easing: EasingKind = 'linear'
): number {
  const period = Math.max(0.25, (Math.PI * 2) / Math.max(0.05, freq));
  const raw = (t * freq + phase) / (Math.PI * 2);
  const cyc = ((raw % 1) + 1) % 1;
  if (easing === 'linear') {
    return Math.sin(t * freq + phase);
  }
  const tri = cyc < 0.5 ? cyc * 2 : (1 - cyc) * 2;
  const eased = applyEasing(tri, easing);
  void period;
  return eased * 2 - 1;
}

export function evaluateObjectAtTime(
  spec: SceneObjectSpec,
  override: ObjectOverride | undefined,
  simTime: number
): EvaluatedObjectSpec {
  const pos: Vec3Tuple = override?.absolutePosition
    ? [...override.absolutePosition]
    : [
        spec.basePosition[0] + (override?.positionOffset?.[0] ?? 0),
        spec.basePosition[1] + (override?.positionOffset?.[1] ?? 0),
        spec.basePosition[2] + (override?.positionOffset?.[2] ?? 0),
      ];

  const rot: Vec3Tuple = [
    spec.baseRotation[0] + (override?.rotationOffset?.[0] ?? 0),
    spec.baseRotation[1] + (override?.rotationOffset?.[1] ?? 0),
    spec.baseRotation[2] + (override?.rotationOffset?.[2] ?? 0),
  ];

  const scale: Vec3Tuple = [
    spec.baseScale[0] * (override?.scaleMultiplier?.[0] ?? 1),
    spec.baseScale[1] * (override?.scaleMultiplier?.[1] ?? 1),
    spec.baseScale[2] * (override?.scaleMultiplier?.[2] ?? 1),
  ];

  const baseTracks: MotionTrack[] = [
    ...spec.motionTracks,
    ...(override?.extraMotionTracks || []),
  ].map((tr, idx) => ({
    ...tr,
    easing: override?.trackEasings?.[idx] || override?.defaultEasing || tr.easing || 'linear',
  }));

  for (const tr of baseTracks) {
    const easing = tr.easing || 'linear';
    if (tr.kind === 'rotate') {
      const cycPeriod = 6.0;
      const frac = (((simTime / cycPeriod) % 1) + 1) % 1;
      const effTime =
        easing === 'linear'
          ? simTime
          : (Math.floor(simTime / cycPeriod) + applyEasing(frac, easing)) * cycPeriod;
      const deg = tr.speed * effTime + tr.phase * (180 / Math.PI);
      if (tr.axis === 'x') rot[0] += deg;
      else if (tr.axis === 'z') rot[2] += deg;
      else rot[1] += deg;
    } else if (tr.kind === 'wave') {
      const offset = tr.amplitude * shapedWavePhase(simTime, tr.frequency || 1.2, tr.phase || 0, easing);
      if (tr.axis === 'x') pos[0] += offset;
      else if (tr.axis === 'z') pos[2] += offset;
      else pos[1] += offset;
    } else if (tr.kind === 'orbit') {
      const cyc = 8.0;
      const frac = (((simTime / cyc) % 1) + 1) % 1;
      const effT =
        easing === 'linear'
          ? simTime
          : (Math.floor(simTime / cyc) + applyEasing(frac, easing)) * cyc;
      const ang = effT * tr.speed + tr.phase;
      const dx = Math.cos(ang) * tr.radius;
      const dy = Math.sin(ang) * tr.radius;
      if (tr.plane === 'xy') {
        pos[0] += dx;
        pos[1] += dy;
      } else if (tr.plane === 'yz') {
        pos[1] += dx;
        pos[2] += dy;
      } else {
        pos[0] += dx;
        pos[2] += dy;
      }
    } else if (tr.kind === 'pulse') {
      const u = (shapedWavePhase(simTime, tr.speed || 1.5, tr.phase || 0, easing) + 1) * 0.5;
      const factor = tr.minScale + (tr.maxScale - tr.minScale) * u;
      scale[0] *= factor;
      scale[1] *= factor;
      scale[2] *= factor;
    } else if (tr.kind === 'accelerate') {
      const cycPeriod = 12.0;
      const tLocal = simTime % cycPeriod;
      const v = tr.velocity || [0, 0, 0];
      const a = tr.acceleration || [0, 0, 0];
      pos[0] += v[0] * tLocal + 0.5 * a[0] * tLocal * tLocal;
      pos[1] += v[1] * tLocal + 0.5 * a[1] * tLocal * tLocal;
      pos[2] += v[2] * tLocal + 0.5 * a[2] * tLocal * tLocal;
    }
  }

  const shapeParams: ShapeParams = {
    ...(spec.shapeParams || {}),
    ...(override?.shapeParams || {}),
  };

  const material = {
    ...spec.material,
    ...(override?.material || {}),
  };

  return {
    id: spec.id,
    spec,
    shapeParams,
    position: pos,
    rotation: rot,
    scale,
    material,
    motionTracks: baseTracks,
    visible: override?.visible !== undefined ? override.visible : spec.visible,
    showMotionCurve:
      override?.showMotionCurve !== undefined ? override.showMotionCurve : true,
    hasOverride: Boolean(override),
  };
}
