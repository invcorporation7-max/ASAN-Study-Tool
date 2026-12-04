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
  TimedTransformStep,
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
  externalPatches: Record<string, ObjectOverride>;
  variables: Record<string, number>;
  objectVariables: Record<string, Record<string, number>>;
  arrays: Record<string, number[]>;
  executionLog: string[];
  totalDelayMs: number;
  defaultViewFrameId: string | null;
  usesTimeVar: boolean;
}

const TIME_REF_REGEX = /(\b(t|time)\b|\b[a-z]t\b)/;

export function blockTreeUsesTime(blocks: BlockNode[]): boolean {
  for (const b of blocks) {
    if (!b.enabled) continue;
    const fields = [
      b.expr,
      b.x,
      b.y,
      b.z,
      b.posX,
      b.posY,
      b.posZ,
      b.dx,
      b.dy,
      b.dz,
      b.r,
      b.theta,
      b.phi,
      b.distance,
      b.width,
      b.height,
      b.depth,
      b.radius,
      b.innerRadius,
      b.tubeRadius,
      b.condition,
      b.stepExpr,
    ];
    if (fields.some((f) => typeof f === 'string' && TIME_REF_REGEX.test(f))) {
      return true;
    }
    if (b.children && blockTreeUsesTime(b.children)) return true;
    if (b.elseChildren && blockTreeUsesTime(b.elseChildren)) return true;
    if (b.defaultChildren && blockTreeUsesTime(b.defaultChildren)) return true;
    if (b.elseIfBranches?.some((br) => (br.condition && TIME_REF_REGEX.test(br.condition)) || blockTreeUsesTime(br.children))) {
      return true;
    }
    if (b.switchCases?.some((sc) => blockTreeUsesTime(sc.children))) {
      return true;
    }
  }
  return false;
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

function compileBlocksInternal(
  blocks: BlockNode[],
  simTime = 0,
  usesTimeVar = false
): CompiledStudioResult {
  const out: SceneObjectSpec[] = [];
  const frames: ReferenceFrameSpec[] = [];
  const externalPatches: Record<string, ObjectOverride> = {};
  const globalVars: Record<string, number> = {
    t: Number(simTime.toFixed(4)),
    time: Number(simTime.toFixed(4)),
  };
  const globalArrays: Record<string, number[]> = {};
  const objectVariables: Record<string, Record<string, number>> = {};
  const executionLog: string[] = [];
  const delayCursorMs = { current: 0 };
  let defaultViewFrameId: string | null = null;
  let seq = 0;

  const ensureObjVars = (objId: string): Record<string, number> => {
    if (!objectVariables[objId]) objectVariables[objId] = {};
    return objectVariables[objId];
  };

  const extractVarTokensFromBlock = (b: BlockNode): string[] => {
    const raw = [
      b.x,
      b.y,
      b.z,
      b.posX,
      b.posY,
      b.posZ,
      b.dx,
      b.dy,
      b.dz,
      b.r,
      b.theta,
      b.phi,
      b.distance,
      b.width,
      b.height,
      b.depth,
      b.radius,
      b.innerRadius,
      b.tubeRadius,
      b.vx,
      b.vy,
      b.vz,
      b.ax,
      b.ay,
      b.az,
      b.speed,
      b.amplitude,
      b.frequency,
      b.phase,
    ]
      .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
      .join(' ');
    const matches = raw.match(/\b[A-Za-z_][A-Za-z0-9_]*\b/g) || [];
    return matches.filter(
      (tok) => !['Math', 'sin', 'cos', 'tan', 'abs', 'pow', 'sqrt', 'PI', 'E', 'min', 'max', 'floor', 'ceil', 'round', 'atan2'].includes(tok)
    );
  };

  const ensureExtPatch = (rawName: string): ObjectOverride => {
    const key = rawName.trim().toLowerCase();
    if (!externalPatches[key]) externalPatches[key] = {};
    return externalPatches[key];
  };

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
          if (blk.ownerObjectId) {
            const matchedOwners = out.filter((o) => o.id.startsWith(`blk_${blk.ownerObjectId}_`));
            for (const o of matchedOwners) {
              ensureObjVars(o.id)[vn] = val;
            }
          }
        }
        continue;
      }

      if (blk.type === 'capture_xyz') {
        const prefix = (blk.varName || 'cube').trim() || 'cube';
        const cScope = blk.targetScope || 'last';
        const cKey = (blk.targetName || '').trim().toLowerCase();
        let srcObj: SceneObjectSpec | null = null;
        if (blk.ownerObjectId) {
          srcObj = out.find((o) => o.id.startsWith(`blk_${blk.ownerObjectId}_`)) || null;
        }
        if (!srcObj && cScope === 'by_name' && cKey) {
          srcObj =
            out.find((o) => o.name.toLowerCase() === cKey) ||
            out.find((o) => o.name.toLowerCase().includes(cKey)) ||
            null;
        } else if (!srcObj) {
          srcObj = lastCreatedRef.current || out[out.length - 1] || null;
        }
        const [cx, cy, cz] = srcObj ? srcObj.basePosition : [0, 0, 0];
        vars[`${prefix}_x`] = Number(cx.toFixed(3));
        vars[`${prefix}_y`] = Number(cy.toFixed(3));
        vars[`${prefix}_z`] = Number(cz.toFixed(3));
        vars.pos_x = vars[`${prefix}_x`];
        vars.pos_y = vars[`${prefix}_y`];
        vars.pos_z = vars[`${prefix}_z`];
        globalVars[`${prefix}_x`] = vars[`${prefix}_x`];
        globalVars[`${prefix}_y`] = vars[`${prefix}_y`];
        globalVars[`${prefix}_z`] = vars[`${prefix}_z`];
        globalVars.pos_x = vars.pos_x;
        globalVars.pos_y = vars.pos_y;
        globalVars.pos_z = vars.pos_z;
        if (srcObj) {
          const ov = ensureObjVars(srcObj.id);
          ov[`${prefix}_x`] = vars[`${prefix}_x`];
          ov[`${prefix}_y`] = vars[`${prefix}_y`];
          ov[`${prefix}_z`] = vars[`${prefix}_z`];
          ov.x = vars[`${prefix}_x`];
          ov.y = vars[`${prefix}_y`];
          ov.z = vars[`${prefix}_z`];
        }
        executionLog.push(`Captured (${srcObj?.name || 'Origin'}) -> ${prefix}_x=${vars.pos_x}, ${prefix}_y=${vars.pos_y}, ${prefix}_z=${vars.pos_z}`);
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
        if (blk.ownerObjectId) {
          const matchedOwners = out.filter((o) => o.id.startsWith(`blk_${blk.ownerObjectId}_`));
          for (const o of matchedOwners) {
            ensureObjVars(o.id)[vn] = next;
          }
        }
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

      if (blk.type === 'delay_ms') {
        const ms = Math.max(0, evalMathExpr(blk.delayMs, vars, 500, arrays));
        delayCursorMs.current += ms;
        executionLog.push(`Delay(${ms} ms) [t=${delayCursorMs.current}ms]`);
        continue;
      }

      if (blk.type === 'ref_frame') {
        const kind = blk.frameKind || 'translational';
        frames.push({
          id: `frame_${blk.id}_${pathTag}_${idx}`,
          name: blk.label?.trim() || `Frame ${frames.length + 1}`,
          frameKind: kind,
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
            evalMathExpr(blk.ay, vars, kind === 'non_inertial' ? 9.81 : 0, arrays),
            evalMathExpr(blk.az, vars, 0, arrays),
          ],
          rotAxis: blk.axis || 'y',
          angularSpeedDeg: evalMathExpr(blk.speed, vars, kind === 'rotational' ? 35 : 0, arrays),
          oscAxis: blk.oscAxis || 'x',
          oscAmplitude: evalMathExpr(blk.oscAmplitude, vars, 0, arrays),
          oscFrequency: evalMathExpr(blk.oscFrequency, vars, 1, arrays),
          oscPhase: evalMathExpr(blk.oscPhase, vars, 0, arrays),
          startDelay: delayCursorMs.current > 0 ? delayCursorMs.current / 1000 : 0,
          curveRadius: evalMathExpr(blk.curveRadius, vars, 3.0, arrays),
          curveSpeed: evalMathExpr(blk.curveSpeed, vars, 0.85, arrays),
          curvePlane: blk.curvePlane || 'xz',
          curvePitch: evalMathExpr(blk.curvePitch, vars, 0.2, arrays),
          syncToSlice2D: Boolean(blk.syncToSlice2D),
          cyclePeriod: evalMathExpr(blk.cyclePeriod, vars, 0, arrays),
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
          spawnDelaySec: delayCursorMs.current > 0 ? delayCursorMs.current / 1000 : 0,
        };
        out.push(spec);
        lastCreatedRef.current = spec;
        const ov = ensureObjVars(spec.id);
        for (const tok of extractVarTokensFromBlock(blk)) {
          if (Object.prototype.hasOwnProperty.call(vars, tok)) {
            ov[tok] = vars[tok];
          }
        }
        continue;
      }

      const delaySec = delayCursorMs.current > 0 ? delayCursorMs.current / 1000 : 0;

      if (blk.type === 'frame_motion' && blk.frameMotionMode === 'view_frame') {
        const vx = evalMathExpr(blk.vx, vars, 0, arrays);
        const vy = evalMathExpr(blk.vy, vars, 0, arrays);
        const vz = evalMathExpr(blk.vz, vars, 0, arrays);
        const ax = evalMathExpr(blk.ax, vars, 0, arrays);
        const ay = evalMathExpr(blk.ay, vars, 9.81, arrays);
        const az = evalMathExpr(blk.az, vars, 0, arrays);
        const newFrame: ReferenceFrameSpec = {
          id: `vframe_${blk.id}_${pathTag}_${idx}`,
          name: blk.label?.trim() || `Frame Motion ${frames.length + 1}`,
          origin: [0, 0, 0],
          direction: [1, 0, 0],
          velocity: [vx, vy, vz],
          acceleration: [ax, ay, az],
          rotAxis: blk.axis || 'y',
          angularSpeedDeg: evalMathExpr(blk.speed, vars, 0, arrays),
          oscAxis: 'y',
          oscAmplitude: 0,
          oscFrequency: 1,
          oscPhase: 0,
          startDelay: delaySec,
        };
        frames.push(newFrame);
        defaultViewFrameId = newFrame.id;
        executionLog.push(`Frame Motion View(${newFrame.name}: a=[${ax}, ${ay}, ${az}])`);
        continue;
      }

      // Resolve explicit target: Last Shape, Specific Named Object, All Objects, or Reference Frame
      const scope = blk.targetScope || 'last';
      const targetKey = (blk.targetName || '').trim().toLowerCase();

      if (scope === 'ref_frame') {
        const matchedFrames = targetKey
          ? frames.filter((f) => f.name.toLowerCase() === targetKey || f.name.toLowerCase().includes(targetKey))
          : frames.length > 0
            ? [frames[frames.length - 1]]
            : [];
        for (const frame of matchedFrames) {
          if (delaySec > 0 && !frame.startDelay) {
            frame.startDelay = delaySec;
          }
          if (blk.type === 'move') {
            const delta = resolveVectorDelta(blk, vars, arrays);
            frame.origin = [
              frame.origin[0] + delta[0],
              frame.origin[1] + delta[1],
              frame.origin[2] + delta[2],
            ];
          } else if (blk.type === 'set_position') {
            frame.origin = resolveVectorDelta(blk, vars, arrays);
          } else if (blk.type === 'set_direction') {
            frame.direction = [
              evalMathExpr(blk.dx ?? blk.x, vars, 1, arrays),
              evalMathExpr(blk.dy ?? blk.y, vars, 0, arrays),
              evalMathExpr(blk.dz ?? blk.z, vars, 0, arrays),
            ];
          } else if (blk.type === 'rotate') {
            const rx = THREE.MathUtils.degToRad(evalMathExpr(blk.x, vars, 0, arrays));
            const ry = THREE.MathUtils.degToRad(evalMathExpr(blk.y, vars, 0, arrays));
            const rz = THREE.MathUtils.degToRad(evalMathExpr(blk.z, vars, 0, arrays));
            const v = new THREE.Vector3(frame.direction[0], frame.direction[1], frame.direction[2]).applyEuler(
              new THREE.Euler(rx, ry, rz, 'XYZ')
            );
            frame.direction = [Number(v.x.toFixed(4)), Number(v.y.toFixed(4)), Number(v.z.toFixed(4))];
          } else if (blk.type === 'anim_rotate') {
            frame.rotAxis = blk.axis || frame.rotAxis;
            frame.angularSpeedDeg += evalMathExpr(blk.speed, vars, 30, arrays);
          } else if (blk.type === 'anim_wave') {
            frame.oscAxis = blk.axis || frame.oscAxis;
            frame.oscAmplitude = evalMathExpr(blk.amplitude, vars, 0.35, arrays);
            frame.oscFrequency = evalMathExpr(blk.frequency, vars, 1.5, arrays);
            frame.oscPhase = evalMathExpr(blk.phase, vars, 0, arrays);
          } else if (blk.type === 'anim_accelerate' || blk.type === 'frame_motion') {
            frame.velocity = [
              frame.velocity[0] + evalMathExpr(blk.vx, vars, 0.5, arrays),
              frame.velocity[1] + evalMathExpr(blk.vy, vars, 0, arrays),
              frame.velocity[2] + evalMathExpr(blk.vz, vars, 0, arrays),
            ];
            frame.acceleration = [
              frame.acceleration[0] + evalMathExpr(blk.ax, vars, 0, arrays),
              frame.acceleration[1] + evalMathExpr(blk.ay, vars, blk.type === 'frame_motion' ? 9.81 : 0, arrays),
              frame.acceleration[2] + evalMathExpr(blk.az, vars, 0, arrays),
            ];
          }
        }
        continue;
      }

      const buildMotionTrackForBlock = (): MotionTrack | null => {
        if (blk.type === 'anim_rotate') {
          return {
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
            startDelay: delaySec,
          };
        }
        if (blk.type === 'anim_wave') {
          return {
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
            startDelay: delaySec,
          };
        }
        if (blk.type === 'anim_orbit') {
          return {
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
            startDelay: delaySec,
          };
        }
        if (blk.type === 'anim_pulse') {
          return {
            kind: 'pulse',
            speed: evalMathExpr(blk.speed, vars, 2.0, arrays),
            amplitude: 0,
            frequency: 0,
            radius: 0,
            minScale: evalMathExpr(blk.minScale, vars, 0.85, arrays),
            maxScale: evalMathExpr(blk.maxScale, vars, 1.15, arrays),
            phase: evalMathExpr(blk.phase, vars, 0, arrays),
            easing: 'linear',
            startDelay: delaySec,
          };
        }
        if (blk.type === 'anim_accelerate') {
          return {
            kind: 'accelerate',
            speed: 0,
            amplitude: 0,
            frequency: 0,
            radius: 0,
            minScale: 1,
            maxScale: 1,
            phase: 0,
            easing: 'linear',
            startDelay: delaySec,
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
          };
        }
        if (blk.type === 'frame_motion') {
          const isNonInertial = blk.frameMotionMode === 'non_inertial';
          const vx = evalMathExpr(blk.vx, vars, 2.2, arrays);
          const vy = evalMathExpr(blk.vy, vars, 5.5, arrays);
          const vz = evalMathExpr(blk.vz, vars, 0, arrays);
          const rawAx = evalMathExpr(blk.ax, vars, 0, arrays);
          const rawAy = evalMathExpr(blk.ay, vars, isNonInertial ? 9.81 : -9.81, arrays);
          const rawAz = evalMathExpr(blk.az, vars, 0, arrays);
          const effAcc: Vec3Tuple = isNonInertial
            ? [-rawAx, -rawAy, -rawAz]
            : [rawAx, rawAy, rawAz];
          return {
            kind: 'frame_motion',
            speed: 0,
            amplitude: 0,
            frequency: 0,
            radius: 0,
            minScale: 1,
            maxScale: 1,
            phase: 0,
            easing: 'linear',
            startDelay: delaySec,
            velocity: [vx, vy, vz],
            acceleration: effAcc,
            groundBounce: blk.groundBounce !== false,
            restitution: Math.max(0, Math.min(0.98, evalMathExpr(blk.restitution, vars, 0.78, arrays))),
            cyclePeriod: Math.max(1, evalMathExpr(blk.cyclePeriod, vars, 5.0, arrays)),
          };
        }
        return null;
      };

      const buildTimedStepForBlock = (): TimedTransformStep | null => {
        if (blk.type === 'move') {
          return { timeSec: delaySec, kind: 'move', delta: resolveVectorDelta(blk, vars, arrays) };
        }
        if (blk.type === 'set_position') {
          return { timeSec: delaySec, kind: 'set_position', absolute: resolveVectorDelta(blk, vars, arrays) };
        }
        if (blk.type === 'set_direction') {
          const dx = evalMathExpr(blk.dx ?? blk.x, vars, 0, arrays);
          const dy = evalMathExpr(blk.dy ?? blk.y, vars, 1, arrays);
          const dz = evalMathExpr(blk.dz ?? blk.z, vars, 0, arrays);
          return { timeSec: delaySec, kind: 'set_direction', rotAbs: directionToEulerDeg(dx, dy, dz) };
        }
        if (blk.type === 'rotate') {
          return {
            timeSec: delaySec,
            kind: 'rotate',
            rotDelta: [
              evalMathExpr(blk.x, vars, 0, arrays),
              evalMathExpr(blk.y, vars, 0, arrays),
              evalMathExpr(blk.z, vars, 0, arrays),
            ],
          };
        }
        if (blk.type === 'rotate_line') {
          return {
            timeSec: delaySec,
            kind: 'rotate_line',
            lineP: [
              evalMathExpr(blk.linePx, vars, 0, arrays),
              evalMathExpr(blk.linePy, vars, 0, arrays),
              evalMathExpr(blk.linePz, vars, 0, arrays),
            ],
            lineD: [
              evalMathExpr(blk.lineDx, vars, 1, arrays),
              evalMathExpr(blk.lineDy, vars, 1, arrays),
              evalMathExpr(blk.lineDz, vars, 0, arrays),
            ],
            lineAngle: evalMathExpr(blk.lineAngle, vars, 0, arrays),
          };
        }
        if (blk.type === 'scale') {
          return {
            timeSec: delaySec,
            kind: 'scale',
            scaleMult: [
              Math.max(0.05, evalMathExpr(blk.x, vars, 1, arrays)),
              Math.max(0.05, evalMathExpr(blk.y, vars, 1, arrays)),
              Math.max(0.05, evalMathExpr(blk.z, vars, 1, arrays)),
            ],
          };
        }
        return null;
      };

      let targetObjects: SceneObjectSpec[] = [];
      if (scope === 'all_objects') {
        targetObjects = [...out];
      } else if (
        blk.ownerObjectId &&
        out.some((o) => o.id.startsWith(`blk_${blk.ownerObjectId}_`))
      ) {
        targetObjects = out.filter((o) => o.id.startsWith(`blk_${blk.ownerObjectId}_`));
      } else if (scope === 'by_name' && targetKey) {
        const exact = out.filter((o) => o.name.toLowerCase() === targetKey);
        targetObjects =
          exact.length > 0 ? exact : out.filter((o) => o.name.toLowerCase().includes(targetKey));
      } else if (lastCreatedRef.current) {
        targetObjects = [lastCreatedRef.current];
      }

      // If user explicitly targeted an external object (e.g. from 2D Slice / Manual / Nodes)
      if (scope === 'by_name' && targetKey && targetObjects.length === 0) {
        const patch = ensureExtPatch(targetKey);
        const track = buildMotionTrackForBlock();
        if (track) {
          patch.extraMotionTracks = [...(patch.extraMotionTracks || []), track];
        } else if (delaySec > 0) {
          const step = buildTimedStepForBlock();
          if (step) patch.timedSteps = [...(patch.timedSteps || []), step];
        } else if (blk.type === 'move') {
          const delta = resolveVectorDelta(blk, vars, arrays);
          const prev = patch.positionOffset || [0, 0, 0];
          patch.positionOffset = [prev[0] + delta[0], prev[1] + delta[1], prev[2] + delta[2]];
        } else if (blk.type === 'set_position') {
          patch.absolutePosition = resolveVectorDelta(blk, vars, arrays);
        } else if (blk.type === 'set_direction') {
          const dx = evalMathExpr(blk.dx ?? blk.x, vars, 0, arrays);
          const dy = evalMathExpr(blk.dy ?? blk.y, vars, 1, arrays);
          const dz = evalMathExpr(blk.dz ?? blk.z, vars, 0, arrays);
          patch.rotationOffset = directionToEulerDeg(dx, dy, dz);
        } else if (blk.type === 'rotate') {
          const prev = patch.rotationOffset || [0, 0, 0];
          patch.rotationOffset = [
            prev[0] + evalMathExpr(blk.x, vars, 0, arrays),
            prev[1] + evalMathExpr(blk.y, vars, 0, arrays),
            prev[2] + evalMathExpr(blk.z, vars, 0, arrays),
          ];
        } else if (blk.type === 'scale') {
          const prev = patch.scaleMultiplier || [1, 1, 1];
          patch.scaleMultiplier = [
            prev[0] * Math.max(0.05, evalMathExpr(blk.x, vars, 1, arrays)),
            prev[1] * Math.max(0.05, evalMathExpr(blk.y, vars, 1, arrays)),
            prev[2] * Math.max(0.05, evalMathExpr(blk.z, vars, 1, arrays)),
          ];
        }
        continue;
      }

      if (targetObjects.length === 0) continue;

      const track = buildMotionTrackForBlock();
      const referencedToks = extractVarTokensFromBlock(blk);
      for (const targetObj of targetObjects) {
        const ov = ensureObjVars(targetObj.id);
        for (const tok of referencedToks) {
          if (Object.prototype.hasOwnProperty.call(vars, tok)) {
            ov[tok] = vars[tok];
          }
        }
        if (track) {
          targetObj.motionTracks.push({ ...track });
          continue;
        }
        // If a delay block preceded this transform, schedule it at delaySec
        if (delaySec > 0 && delaySec > (targetObj.spawnDelaySec || 0)) {
          const step = buildTimedStepForBlock();
          if (step) {
            targetObj.timedSteps = [...(targetObj.timedSteps || []), step];
            continue;
          }
        }
        if (blk.type === 'move') {
          const delta = resolveVectorDelta(blk, vars, arrays);
          targetObj.basePosition = [
            targetObj.basePosition[0] + delta[0],
            targetObj.basePosition[1] + delta[1],
            targetObj.basePosition[2] + delta[2],
          ];
        } else if (blk.type === 'set_position') {
          targetObj.basePosition = resolveVectorDelta(blk, vars, arrays);
        } else if (blk.type === 'set_direction') {
          const dx = evalMathExpr(blk.dx ?? blk.x, vars, 0, arrays);
          const dy = evalMathExpr(blk.dy ?? blk.y, vars, 1, arrays);
          const dz = evalMathExpr(blk.dz ?? blk.z, vars, 0, arrays);
          targetObj.baseRotation = directionToEulerDeg(dx, dy, dz);
        } else if (blk.type === 'rotate') {
          targetObj.baseRotation = [
            targetObj.baseRotation[0] + evalMathExpr(blk.x, vars, 0, arrays),
            targetObj.baseRotation[1] + evalMathExpr(blk.y, vars, 0, arrays),
            targetObj.baseRotation[2] + evalMathExpr(blk.z, vars, 0, arrays),
          ];
        } else if (blk.type === 'rotate_line') {
          const ang = evalMathExpr(blk.lineAngle, vars, 0, arrays);
          const posed = applyLineRotationToEulerPose(
            targetObj.basePosition,
            targetObj.baseRotation,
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
          targetObj.basePosition = posed.position;
          targetObj.baseRotation = posed.rotation;
        } else if (blk.type === 'scale') {
          targetObj.baseScale = [
            targetObj.baseScale[0] * Math.max(0.05, evalMathExpr(blk.x, vars, 1, arrays)),
            targetObj.baseScale[1] * Math.max(0.05, evalMathExpr(blk.y, vars, 1, arrays)),
            targetObj.baseScale[2] * Math.max(0.05, evalMathExpr(blk.z, vars, 1, arrays)),
          ];
        }
      }
    }
  }

  evalList(blocks, globalVars, globalArrays, 'root', { current: null });
  for (const obj of out) {
    const ov = ensureObjVars(obj.id);
    if (ov.x === undefined) ov.x = Number(obj.basePosition[0].toFixed(3));
    if (ov.y === undefined) ov.y = Number(obj.basePosition[1].toFixed(3));
    if (ov.z === undefined) ov.z = Number(obj.basePosition[2].toFixed(3));
  }
  return {
    objects: out,
    referenceFrames: frames,
    externalPatches,
    variables: globalVars,
    objectVariables,
    arrays: globalArrays,
    executionLog,
    totalDelayMs: delayCursorMs.current,
    defaultViewFrameId,
    usesTimeVar,
  };
}

export function compileBlocksFull(blocks: BlockNode[], simTime = 0): CompiledStudioResult {
  const usesTimeVar = blockTreeUsesTime(blocks);
  const res = compileBlocksInternal(blocks, simTime, usesTimeVar);

  if (usesTimeVar && res.objects.length > 0) {
    let cachedT = NaN;
    let cachedPoseMap = new Map<
      string,
      { position: Vec3Tuple; rotation: Vec3Tuple; scale: Vec3Tuple; visible: boolean }
    >();

    const getDynamicPoseForId = (objId: string, t: number) => {
      const qt = Math.round(t * 1000) / 1000;
      if (qt !== cachedT) {
        cachedT = qt;
        const dyn = compileBlocksInternal(blocks, qt, false);
        cachedPoseMap = new Map();
        for (const o of dyn.objects) {
          cachedPoseMap.set(o.id, {
            position: o.basePosition,
            rotation: o.baseRotation,
            scale: o.baseScale,
            visible: o.visible,
          });
        }
      }
      return cachedPoseMap.get(objId);
    };

    for (const obj of res.objects) {
      const oid = obj.id;
      obj.evalDynamicAtTime = (t: number) =>
        getDynamicPoseForId(oid, t) || {
          position: obj.basePosition,
          rotation: obj.baseRotation,
          scale: obj.baseScale,
          visible: obj.visible,
        };
    }
  }

  return res;
}

export function compileBlocksToObjects(blocks: BlockNode[]): SceneObjectSpec[] {
  return compileBlocksFull(blocks).objects;
}

export function evaluateReferenceFrameAtTime(
  frame: ReferenceFrameSpec,
  rawSimTime: number
): {
  origin: Vec3Tuple;
  basisX: Vec3Tuple;
  basisY: Vec3Tuple;
  basisZ: Vec3Tuple;
  quaternion: THREE.Quaternion;
} {
  const rawElapsed = Math.max(0, rawSimTime - (frame.startDelay || 0));
  const simTime =
    frame.cyclePeriod && frame.cyclePeriod > 0.25 ? rawElapsed % frame.cyclePeriod : rawElapsed;
  const kind = frame.frameKind || 'translational';

  const oscVal =
    Math.abs(frame.oscAmplitude) > 1e-6
      ? frame.oscAmplitude * Math.sin(simTime * (frame.oscFrequency || 1) + (frame.oscPhase || 0))
      : 0;

  let ox = frame.origin[0] + (frame.oscAxis === 'x' ? oscVal : 0);
  let oy = frame.origin[1] + (frame.oscAxis === 'y' ? oscVal : 0);
  let oz = frame.origin[2] + (frame.oscAxis === 'z' ? oscVal : 0);

  if (kind === 'inertial') {
    ox += frame.velocity[0] * simTime;
    oy += frame.velocity[1] * simTime;
    oz += frame.velocity[2] * simTime;
  } else if (kind === 'curvilinear') {
    const R = frame.curveRadius ?? 3.0;
    const w = frame.curveSpeed ?? 0.85;
    const pitch = frame.curvePitch ?? 0.2;
    const plane = frame.curvePlane || 'xz';
    const ang = w * simTime;
    const c = Math.cos(ang);
    const s = Math.sin(ang);

    if (plane === 'xy') {
      ox += R * c;
      oy += R * s;
      oz += pitch * simTime;
    } else if (plane === 'yz') {
      oy += R * c;
      oz += R * s;
      ox += pitch * simTime;
    } else {
      ox += R * c;
      oz += R * s;
      oy += pitch * simTime;
    }

    // Frenet-Serret orthonormal basis: basisX along tangent velocity, basisZ radial outward, basisY binormal
    let tx = -R * w * s;
    let ty = pitch;
    let tz = R * w * c;
    let rx = c;
    let ry = 0;
    let rz = s;

    if (plane === 'xy') {
      tx = -R * w * s;
      ty = R * w * c;
      tz = pitch;
      rx = c;
      ry = s;
      rz = 0;
    } else if (plane === 'yz') {
      tx = pitch;
      ty = -R * w * s;
      tz = R * w * c;
      rx = 0;
      ry = c;
      rz = s;
    }

    const ex = new THREE.Vector3(tx, ty, tz);
    if (ex.lengthSq() < 1e-8) ex.set(1, 0, 0);
    ex.normalize();
    const ez = new THREE.Vector3(rx, ry, rz).normalize();
    const ey = new THREE.Vector3().crossVectors(ez, ex).normalize();
    ez.crossVectors(ex, ey).normalize();

    const mat = new THREE.Matrix4().makeBasis(ex, ey, ez);
    const quat = new THREE.Quaternion().setFromRotationMatrix(mat);
    return {
      origin: [ox, oy, oz],
      basisX: [ex.x, ex.y, ex.z],
      basisY: [ey.x, ey.y, ey.z],
      basisZ: [ez.x, ez.y, ez.z],
      quaternion: quat,
    };
  } else {
    // translational, non_inertial, rotational
    ox += frame.velocity[0] * simTime + 0.5 * frame.acceleration[0] * simTime * simTime;
    oy += frame.velocity[1] * simTime + 0.5 * frame.acceleration[1] * simTime * simTime;
    oz += frame.velocity[2] * simTime + 0.5 * frame.acceleration[2] * simTime * simTime;
  }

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
    quaternion: totalQuat,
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

export function evaluateObjectInFramePose(
  worldPos: Vec3Tuple,
  worldRotDeg: Vec3Tuple,
  frame: ReferenceFrameSpec | null,
  simTime: number
): { position: Vec3Tuple; rotation: Vec3Tuple } {
  if (!frame) return { position: worldPos, rotation: worldRotDeg };
  const fState = evaluateReferenceFrameAtTime(frame, simTime);
  const dx = worldPos[0] - fState.origin[0];
  const dy = worldPos[1] - fState.origin[1];
  const dz = worldPos[2] - fState.origin[2];
  const relPos: Vec3Tuple = [
    dx * fState.basisX[0] + dy * fState.basisX[1] + dz * fState.basisX[2],
    dx * fState.basisY[0] + dy * fState.basisY[1] + dz * fState.basisY[2],
    dx * fState.basisZ[0] + dy * fState.basisZ[1] + dz * fState.basisZ[2],
  ];

  const objQuat = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(worldRotDeg[0]),
      THREE.MathUtils.degToRad(worldRotDeg[1]),
      THREE.MathUtils.degToRad(worldRotDeg[2]),
      'XYZ'
    )
  );
  const relQuat = fState.quaternion.clone().invert().multiply(objQuat);
  const relEuler = new THREE.Euler().setFromQuaternion(relQuat, 'XYZ');
  return {
    position: relPos,
    rotation: [
      THREE.MathUtils.radToDeg(relEuler.x),
      THREE.MathUtils.radToDeg(relEuler.y),
      THREE.MathUtils.radToDeg(relEuler.z),
    ],
  };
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

function computeBounceY(y0: number, vy0: number, g: number, e: number, t: number): number {
  const startY = Math.max(0, y0);
  const disc = Math.max(0, vy0 * vy0 + 2 * g * startY);
  const tFirstHit = (vy0 + Math.sqrt(disc)) / g;
  if (t <= tFirstHit) {
    return Math.max(0, startY + vy0 * t - 0.5 * g * t * t);
  }
  let rem = t - tFirstHit;
  let u = e * Math.sqrt(disc);
  for (let bounce = 0; bounce < 28; bounce++) {
    if (u < 0.04) return 0;
    const tFlight = (2 * u) / g;
    if (rem <= tFlight) {
      return Math.max(0, u * rem - 0.5 * g * rem * rem);
    }
    rem -= tFlight;
    u *= e;
  }
  return 0;
}

export function evaluateObjectAtTime(
  spec: SceneObjectSpec,
  override: ObjectOverride | undefined,
  simTime: number
): EvaluatedObjectSpec {
  const dynPose = spec.evalDynamicAtTime ? spec.evalDynamicAtTime(simTime) : null;
  const spawnReady = !(spec.spawnDelaySec && simTime < spec.spawnDelaySec);

  const rawPos = dynPose ? dynPose.position : spec.basePosition;
  const rawRot = dynPose ? dynPose.rotation : spec.baseRotation;
  const rawScale = dynPose ? dynPose.scale : spec.baseScale;

  const pos: Vec3Tuple = override?.absolutePosition
    ? [...override.absolutePosition]
    : [
        rawPos[0] + (override?.positionOffset?.[0] ?? 0),
        rawPos[1] + (override?.positionOffset?.[1] ?? 0),
        rawPos[2] + (override?.positionOffset?.[2] ?? 0),
      ];

  const rot: Vec3Tuple = [
    rawRot[0] + (override?.rotationOffset?.[0] ?? 0),
    rawRot[1] + (override?.rotationOffset?.[1] ?? 0),
    rawRot[2] + (override?.rotationOffset?.[2] ?? 0),
  ];

  const scale: Vec3Tuple = [
    rawScale[0] * (override?.scaleMultiplier?.[0] ?? 1),
    rawScale[1] * (override?.scaleMultiplier?.[1] ?? 1),
    rawScale[2] * (override?.scaleMultiplier?.[2] ?? 1),
  ];

  const allTimedSteps = [...(spec.timedSteps || []), ...(override?.timedSteps || [])];
  for (const step of allTimedSteps) {
    if (simTime < step.timeSec) continue;
    if (step.kind === 'move' && step.delta) {
      pos[0] += step.delta[0];
      pos[1] += step.delta[1];
      pos[2] += step.delta[2];
    } else if (step.kind === 'set_position' && step.absolute) {
      pos[0] = step.absolute[0];
      pos[1] = step.absolute[1];
      pos[2] = step.absolute[2];
    } else if (step.kind === 'set_direction' && step.rotAbs) {
      rot[0] = step.rotAbs[0];
      rot[1] = step.rotAbs[1];
      rot[2] = step.rotAbs[2];
    } else if (step.kind === 'rotate' && step.rotDelta) {
      rot[0] += step.rotDelta[0];
      rot[1] += step.rotDelta[1];
      rot[2] += step.rotDelta[2];
    } else if (step.kind === 'rotate_line' && step.lineP && step.lineD) {
      const posed = applyLineRotationToEulerPose(
        pos,
        rot,
        step.lineP,
        step.lineD,
        step.lineAngle || 0
      );
      pos[0] = posed.position[0];
      pos[1] = posed.position[1];
      pos[2] = posed.position[2];
      rot[0] = posed.rotation[0];
      rot[1] = posed.rotation[1];
      rot[2] = posed.rotation[2];
    } else if (step.kind === 'scale' && step.scaleMult) {
      scale[0] *= step.scaleMult[0];
      scale[1] *= step.scaleMult[1];
      scale[2] *= step.scaleMult[2];
    }
  }

  const baseTracks: MotionTrack[] = [
    ...spec.motionTracks,
    ...(override?.extraMotionTracks || []),
  ].map((tr, idx) => ({
    ...tr,
    easing: override?.trackEasings?.[idx] || override?.defaultEasing || tr.easing || 'linear',
  }));

  for (const tr of baseTracks) {
    const startDelay = tr.startDelay || 0;
    if (simTime < startDelay) continue;
    const trTime = simTime - startDelay;
    const easing = tr.easing || 'linear';

    if (tr.kind === 'rotate') {
      const cycPeriod = 6.0;
      const frac = (((trTime / cycPeriod) % 1) + 1) % 1;
      const effTime =
        easing === 'linear'
          ? trTime
          : (Math.floor(trTime / cycPeriod) + applyEasing(frac, easing)) * cycPeriod;
      const deg = tr.speed * effTime + tr.phase * (180 / Math.PI);
      if (tr.axis === 'x') rot[0] += deg;
      else if (tr.axis === 'z') rot[2] += deg;
      else rot[1] += deg;
    } else if (tr.kind === 'wave') {
      const offset = tr.amplitude * shapedWavePhase(trTime, tr.frequency || 1.2, tr.phase || 0, easing);
      if (tr.axis === 'x') pos[0] += offset;
      else if (tr.axis === 'z') pos[2] += offset;
      else pos[1] += offset;
    } else if (tr.kind === 'orbit') {
      const cyc = 8.0;
      const frac = (((trTime / cyc) % 1) + 1) % 1;
      const effT =
        easing === 'linear'
          ? trTime
          : (Math.floor(trTime / cyc) + applyEasing(frac, easing)) * cyc;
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
      const u = (shapedWavePhase(trTime, tr.speed || 1.5, tr.phase || 0, easing) + 1) * 0.5;
      const factor = tr.minScale + (tr.maxScale - tr.minScale) * u;
      scale[0] *= factor;
      scale[1] *= factor;
      scale[2] *= factor;
    } else if (tr.kind === 'accelerate') {
      const cycPeriod = 12.0;
      const tLocal = trTime % cycPeriod;
      const v = tr.velocity || [0, 0, 0];
      const a = tr.acceleration || [0, 0, 0];
      pos[0] += v[0] * tLocal + 0.5 * a[0] * tLocal * tLocal;
      pos[1] += v[1] * tLocal + 0.5 * a[1] * tLocal * tLocal;
      pos[2] += v[2] * tLocal + 0.5 * a[2] * tLocal * tLocal;
    } else if (tr.kind === 'frame_motion') {
      const cycPeriod = Math.max(1.0, tr.cyclePeriod || 5.0);
      const tLocal = trTime % cycPeriod;
      const v = tr.velocity || [0, 0, 0];
      const a = tr.acceleration || [0, -9.81, 0];
      pos[0] += v[0] * tLocal + 0.5 * a[0] * tLocal * tLocal;
      pos[2] += v[2] * tLocal + 0.5 * a[2] * tLocal * tLocal;
      if (tr.groundBounce && a[1] < -0.05) {
        pos[1] = computeBounceY(pos[1], v[1], -a[1], tr.restitution ?? 0.78, tLocal);
      } else {
        pos[1] += v[1] * tLocal + 0.5 * a[1] * tLocal * tLocal;
      }
    }
  }

  if (override?.solidifyGround && pos[1] < 0) {
    pos[1] = 0;
  }

  const shapeParams: ShapeParams = {
    ...(spec.shapeParams || {}),
    ...(override?.shapeParams || {}),
  };

  const material = {
    ...spec.material,
    ...(override?.material || {}),
  };

  const baseVisible = override?.visible !== undefined ? override.visible : spec.visible;

  return {
    id: spec.id,
    spec,
    shapeParams,
    position: pos,
    rotation: rot,
    scale,
    material,
    motionTracks: baseTracks,
    visible: spawnReady && baseVisible,
    showMotionCurve:
      override?.showMotionCurve !== undefined ? override.showMotionCurve : true,
    hasOverride: Boolean(override),
  };
}
