import {
  BlockNode,
  EventSignalEdge,
  MotionTrack,
  ObjectOverride,
  ReferenceFrameState,
  SceneObjectSpec,
  ScheduledObjectAction,
} from '../types/studio';
import { evalExpr } from './mathEval';

export const DEFAULT_REFERENCE_FRAME: ReferenceFrameState = {
  id: 'frame_world_lab',
  name: 'World Inertial Lab',
  origin: [0, 0, 0],
  orientation: 'xz',
  units: 'm',
};

export interface ManualBroadcastRecord {
  id: string;
  eventName: string;
  time: number;
}

export interface ResolvedObjectEvents {
  motionTracks: MotionTrack[];
  actions: ScheduledObjectAction[];
  eventStartTime: number;
}

export interface EventNetworkResolution {
  byObjectId: Record<string, ResolvedObjectEvents>;
  edges: EventSignalEdge[];
  firedCount: number;
}

interface FiredBroadcast {
  eventName: string;
  time: number;
  senderId: string;
  senderName: string;
  depth: number;
}

function buildTrackFromBlock(b: BlockNode): MotionTrack | null {
  if (!b.enabled) return null;
  if (b.type === 'anim_rotate') {
    return {
      kind: 'rotate',
      axis: b.axis || 'y',
      speed: evalExpr(b.speed, {}, 35),
      amplitude: 0,
      frequency: 1,
      radius: 0,
      minScale: 1,
      maxScale: 1,
      phase: evalExpr(b.phase, {}, 0),
      easing: b.easing || 'linear',
    };
  }
  if (b.type === 'anim_wave') {
    return {
      kind: 'wave',
      axis: b.axis || 'y',
      speed: 1,
      amplitude: evalExpr(b.amplitude, {}, 0.5),
      frequency: evalExpr(b.frequency, {}, 2),
      radius: 0,
      minScale: 1,
      maxScale: 1,
      phase: evalExpr(b.phase, {}, 0),
      easing: b.easing || 'linear',
    };
  }
  if (b.type === 'anim_orbit') {
    return {
      kind: 'orbit',
      plane: b.plane || 'xz',
      speed: evalExpr(b.speed, {}, 1),
      amplitude: 0,
      frequency: 1,
      radius: evalExpr(b.radius, {}, 3),
      minScale: 1,
      maxScale: 1,
      phase: evalExpr(b.phase, {}, 0),
      easing: b.easing || 'linear',
    };
  }
  if (b.type === 'anim_pulse') {
    return {
      kind: 'pulse',
      speed: evalExpr(b.speed, {}, 2),
      amplitude: 0,
      frequency: 1,
      radius: 0,
      minScale: evalExpr(b.minScale, {}, 0.85),
      maxScale: evalExpr(b.maxScale, {}, 1.2),
      phase: evalExpr(b.phase, {}, 0),
      easing: b.easing || 'linear',
    };
  }
  if (b.type === 'anim_kinematic') {
    return {
      kind: 'kinematic',
      kinematicMode: b.kinematicMode || 'projectile',
      axis: b.axis || 'x',
      plane: b.plane || 'xz',
      speed: evalExpr(b.speed, {}, 1.15),
      amplitude: evalExpr(b.amplitude, {}, 1.2),
      frequency: evalExpr(b.frequency, {}, 1),
      radius: evalExpr(b.radius, {}, 3.5),
      minScale: 1,
      maxScale: 1,
      phase: evalExpr(b.phase, {}, 0),
      easing: b.easing || 'linear',
      initialVelocity: [evalExpr(b.vx, {}, 6), evalExpr(b.vy, {}, 8), evalExpr(b.vz, {}, 0)],
      acceleration: [evalExpr(b.ax, {}, 0), evalExpr(b.ay, {}, 0), evalExpr(b.az, {}, 0)],
      gravity: evalExpr(b.gravity, {}, 10),
      floorY: evalExpr(b.floorY, {}, 0),
      restitution: evalExpr(b.restitution, {}, 0.4),
      pendulumLength: evalExpr(b.pendulumLength, {}, 3),
      thetaMaxDeg: evalExpr(b.thetaMaxDeg, {}, 35),
      springOmega: evalExpr(b.springOmega, {}, 3),
      duration: evalExpr(b.duration, {}, 2),
      breakTime: evalExpr(b.breakTime, {}, 2.4),
      loopMotion: b.loopMotion ?? true,
    };
  }
  return null;
}

export function resolveObjectEventNetwork(
  objects: SceneObjectSpec[],
  objectScripts: Record<string, BlockNode[]>,
  executionStarted: boolean,
  manualBroadcasts: ManualBroadcastRecord[] = []
): EventNetworkResolution {
  const byObjectId: Record<string, ResolvedObjectEvents> = {};
  const edges: EventSignalEdge[] = [];
  const objNameMap = new Map<string, string>();
  for (const obj of objects) {
    objNameMap.set(obj.id, obj.name);
    byObjectId[obj.id] = { motionTracks: [], actions: [], eventStartTime: 0 };
  }

  if (!executionStarted) {
    return { byObjectId, edges, firedCount: 0 };
  }

  const queue: FiredBroadcast[] = [];

  const runImperativeList = (
    ownerId: string,
    ownerName: string,
    list: BlockNode[],
    startTime: number,
    depth: number
  ) => {
    let cursorSec = startTime;
    const target = byObjectId[ownerId];
    if (!target) return;

    for (const blk of list) {
      if (!blk.enabled) continue;
      if (blk.type === 'event_wait') {
        cursorSec += Math.max(0, Number(blk.waitSec) || 0);
      } else if (blk.type === 'event_broadcast' && blk.eventName) {
        queue.push({
          eventName: blk.eventName.trim().toLowerCase(),
          time: cursorSec,
          senderId: ownerId,
          senderName: ownerName,
          depth: depth + 1,
        });
      } else if (blk.type === 'action_color') {
        target.actions.push({
          time: cursorSec,
          kind: 'color',
          color: blk.actionColor || '#f59e0b',
          emissiveIntensity: blk.actionEmissiveIntensity ?? 0.35,
        });
      } else if (blk.type === 'action_visibility') {
        target.actions.push({
          time: cursorSec,
          kind: 'visibility',
          visible: blk.actionVisible !== false,
        });
      } else {
        const track = buildTrackFromBlock(blk);
        if (track) {
          target.motionTracks.push(track);
          if (target.eventStartTime === 0 && startTime > 0) {
            target.eventStartTime = startTime;
          }
        }
      }
    }
  };

  for (const obj of objects) {
    const script = objectScripts[obj.id] || [];
    for (const blk of script) {
      if (!blk.enabled) continue;
      if (blk.type === 'event_start') {
        runImperativeList(obj.id, obj.name, blk.children || [], 0, 0);
      } else if (blk.type !== 'event_listen') {
        runImperativeList(obj.id, obj.name, [blk], 0, 0);
      }
    }
  }

  for (const mb of manualBroadcasts) {
    queue.push({
      eventName: mb.eventName.trim().toLowerCase(),
      time: mb.time,
      senderId: 'manual_user',
      senderName: 'User Trigger',
      depth: 1,
    });
  }

  let firedCount = 0;
  let head = 0;
  while (head < queue.length && head < 240) {
    const sig = queue[head++];
    firedCount++;
    if (sig.depth > 6) continue;

    for (const obj of objects) {
      const script = objectScripts[obj.id] || [];
      for (const blk of script) {
        if (
          blk.enabled &&
          blk.type === 'event_listen' &&
          blk.eventName &&
          blk.eventName.trim().toLowerCase() === sig.eventName
        ) {
          edges.push({
            id: `edge_${head}_${obj.id}_${blk.id}`,
            fromObjectId: sig.senderId,
            fromObjectName: sig.senderName,
            toObjectId: obj.id,
            toObjectName: objNameMap.get(obj.id) || obj.name,
            eventName: sig.eventName,
            triggerTime: sig.time,
          });
          runImperativeList(obj.id, obj.name, blk.children || [], sig.time, sig.depth);
        }
      }
    }
  }

  return { byObjectId, edges, firedCount };
}

export function mergeEventResolutionIntoOverrides(
  overrides: Record<string, ObjectOverride>,
  resolution: EventNetworkResolution
): Record<string, ObjectOverride> {
  const merged: Record<string, ObjectOverride> = { ...overrides };
  for (const [objId, res] of Object.entries(resolution.byObjectId)) {
    if (res.motionTracks.length === 0 && res.actions.length === 0) continue;
    const prev = merged[objId] || {};
    merged[objId] = {
      ...prev,
      eventMotionTracks: [
        ...(prev.eventMotionTracks || []),
        ...res.motionTracks,
      ],
      eventActions: [
        ...(prev.eventActions || []),
        ...res.actions,
      ].sort((a, b) => a.time - b.time),
      eventStartTime:
        prev.eventStartTime !== undefined ? prev.eventStartTime : res.eventStartTime,
    };
  }
  return merged;
}
