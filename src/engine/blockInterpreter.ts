import {
  BlockNode,
  createMaterialParams,
  EasingKind,
  EvaluatedObjectSpec,
  MotionTrack,
  ObjectOverride,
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

export function compileBlocksToObjects(blocks: BlockNode[]): SceneObjectSpec[] {
  const out: SceneObjectSpec[] = [];
  let seq = 0;

  function evalList(
    list: BlockNode[],
    vars: Record<string, number>,
    pathTag: string
  ) {
    let lastCreated: SceneObjectSpec | null = null;

    for (let idx = 0; idx < list.length; idx++) {
      const blk = list[idx];
      if (!blk.enabled) continue;

      if (blk.type === 'set_var') {
        const vn = (blk.varName || 'v').trim();
        if (vn) {
          vars[vn] = evalMathExpr(blk.expr, vars, 0);
        }
        continue;
      }

      if (blk.type === 'repeat') {
        const count = Math.max(1, Math.min(36, Math.round(evalMathExpr(blk.count, vars, 4))));
        const varName = (blk.varName || 'i').trim() || 'i';
        for (let i = 0; i < count; i++) {
          const childVars = { ...vars, [varName]: i };
          evalList(blk.children || [], childVars, `${pathTag}_${idx}_${i}`);
        }
        continue;
      }

      if (blk.type === 'if_cond') {
        if (evalBoolCondition(blk.condition, vars)) {
          evalList(blk.children || [], { ...vars }, `${pathTag}_${idx}_if`);
        }
        continue;
      }

      if (blk.type === 'shape') {
        const kind = blk.shapeKind || 'arch_module';
        const def = getDefaultShapeParams(kind);
        const w = evalMathExpr(blk.width, vars, def.width ?? 1.2);
        const h = evalMathExpr(blk.height, vars, def.height ?? 1.5);
        const d = evalMathExpr(blk.depth, vars, def.depth ?? 1.0);
        const r = evalMathExpr(blk.radius, vars, def.radius ?? w * 0.5);
        const rIn = evalMathExpr(blk.innerRadius, vars, def.innerRadius ?? r * 0.6);
        const tr = evalMathExpr(blk.tubeRadius, vars, def.tubeRadius ?? 0.32);
        const sides = Math.max(3, Math.round(evalMathExpr(blk.sides, vars, def.sides ?? 6)));
        const thick = evalMathExpr(blk.thickness, vars, def.thickness ?? 0.2);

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
          tMin: evalMathExpr(blk.tMin, vars, def.tMin ?? -2.2),
          tMax: evalMathExpr(blk.tMax, vars, def.tMax ?? 2.2),
        };

        const dims = resolveDimensionsFromParams(kind, shapeParams);
        let basePos: Vec3Tuple = blk.useInlinePose
          ? [
              evalMathExpr(blk.posX, vars, 0),
              evalMathExpr(blk.posY, vars, 0),
              evalMathExpr(blk.posZ, vars, 0),
            ]
          : [0, 0, 0];
        let baseRot: Vec3Tuple = [0, 0, 0];

        if (blk.useInlinePose) {
          const ang = evalMathExpr(blk.lineAngle, vars, 0);
          if (Math.abs(ang) > 1e-4) {
            const posed = applyLineRotationToEulerPose(
              basePos,
              baseRot,
              [
                evalMathExpr(blk.linePx, vars, 0),
                evalMathExpr(blk.linePy, vars, 0),
                evalMathExpr(blk.linePz, vars, 0),
              ],
              [
                evalMathExpr(blk.lineDx, vars, 0),
                evalMathExpr(blk.lineDy, vars, 1),
                evalMathExpr(blk.lineDz, vars, 0),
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
        lastCreated = spec;
        continue;
      }

      if (!lastCreated) continue;

      if (blk.type === 'move') {
        lastCreated.basePosition = [
          lastCreated.basePosition[0] + evalMathExpr(blk.x, vars, 0),
          lastCreated.basePosition[1] + evalMathExpr(blk.y, vars, 0),
          lastCreated.basePosition[2] + evalMathExpr(blk.z, vars, 0),
        ];
      } else if (blk.type === 'rotate') {
        lastCreated.baseRotation = [
          lastCreated.baseRotation[0] + evalMathExpr(blk.x, vars, 0),
          lastCreated.baseRotation[1] + evalMathExpr(blk.y, vars, 0),
          lastCreated.baseRotation[2] + evalMathExpr(blk.z, vars, 0),
        ];
      } else if (blk.type === 'rotate_line') {
        const ang = evalMathExpr(blk.lineAngle, vars, 0);
        const posed = applyLineRotationToEulerPose(
          lastCreated.basePosition,
          lastCreated.baseRotation,
          [
            evalMathExpr(blk.linePx, vars, 0),
            evalMathExpr(blk.linePy, vars, 0),
            evalMathExpr(blk.linePz, vars, 0),
          ],
          [
            evalMathExpr(blk.lineDx, vars, 1),
            evalMathExpr(blk.lineDy, vars, 1),
            evalMathExpr(blk.lineDz, vars, 0),
          ],
          ang
        );
        lastCreated.basePosition = posed.position;
        lastCreated.baseRotation = posed.rotation;
      } else if (blk.type === 'scale') {
        lastCreated.baseScale = [
          lastCreated.baseScale[0] * Math.max(0.05, evalMathExpr(blk.x, vars, 1)),
          lastCreated.baseScale[1] * Math.max(0.05, evalMathExpr(blk.y, vars, 1)),
          lastCreated.baseScale[2] * Math.max(0.05, evalMathExpr(blk.z, vars, 1)),
        ];
      } else if (blk.type === 'anim_rotate') {
        lastCreated.motionTracks.push({
          kind: 'rotate',
          axis: blk.axis || 'y',
          speed: evalMathExpr(blk.speed, vars, 30),
          amplitude: 0,
          frequency: 0,
          radius: 0,
          minScale: 1,
          maxScale: 1,
          phase: evalMathExpr(blk.phase, vars, 0),
          easing: 'linear',
        });
      } else if (blk.type === 'anim_wave') {
        lastCreated.motionTracks.push({
          kind: 'wave',
          axis: blk.axis || 'y',
          speed: 0,
          amplitude: evalMathExpr(blk.amplitude, vars, 0.35),
          frequency: evalMathExpr(blk.frequency, vars, 1.5),
          radius: 0,
          minScale: 1,
          maxScale: 1,
          phase: evalMathExpr(blk.phase, vars, 0),
          easing: 'linear',
        });
      } else if (blk.type === 'anim_orbit') {
        lastCreated.motionTracks.push({
          kind: 'orbit',
          plane: blk.plane || 'xz',
          speed: evalMathExpr(blk.speed, vars, 0.8),
          amplitude: 0,
          frequency: 0,
          radius: evalMathExpr(blk.radius, vars, 2.5),
          minScale: 1,
          maxScale: 1,
          phase: evalMathExpr(blk.phase, vars, 0),
          easing: 'linear',
        });
      } else if (blk.type === 'anim_pulse') {
        lastCreated.motionTracks.push({
          kind: 'pulse',
          speed: evalMathExpr(blk.speed, vars, 2.0),
          amplitude: 0,
          frequency: 0,
          radius: 0,
          minScale: evalMathExpr(blk.minScale, vars, 0.85),
          maxScale: evalMathExpr(blk.maxScale, vars, 1.15),
          phase: evalMathExpr(blk.phase, vars, 0),
          easing: 'linear',
        });
      }
    }
  }

  evalList(blocks, {}, 'root');
  return out;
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
