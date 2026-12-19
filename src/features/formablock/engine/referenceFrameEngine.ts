import * as THREE from 'three';
import {
  BlockNode,
  BoundaryHitInfo,
  CustomReferenceFrame,
  EvaluatedReferenceFrame,
  ObjectOverride,
  QuatTuple,
  RelativeKinematicsReadout,
  SceneObjectSpec,
  Vec3Tuple,
  createMaterialParams,
} from '../types/studio';
import { evaluateObjectAtTime } from './blockInterpreter';

export const FRAME_COLORS = ['#f59e0b', '#34d399', '#a78bfa', '#f472b6', '#38bdf8'];

export type FrameLabPresetId =
  | 'string_break_pseudoforce'
  | 'planetary_retrograde'
  | 'projectile_moving_frame'
  | 'accelerating_elevator'
  | 'railway_cart_ride';

export interface FrameLabPresetBundle {
  id: FrameLabPresetId;
  label: string;
  description: string;
  boundaryRadius: number;
  objects: SceneObjectSpec[];
  objectScripts: Record<string, BlockNode[]>;
  frames: CustomReferenceFrame[];
  activeFrameId: string;
  cameraFrameId: string | null;
}

export function createInitialReferenceFrames(): CustomReferenceFrame[] {
  return [
    {
      id: 'frame_lab_inertial',
      name: 'World Inertial Frame (Lab)',
      color: '#38bdf8',
      motionKind: 'inertial_static',
      initialOrigin: [0, 0, 0],
      initialRotation: [0, 0, 0],
      velocity: [0, 0, 0],
      acceleration: [0, 0, 0],
      angularSpeed: 0,
      pivotPoint: [0, 0, 0],
      pivotAxis: [0, 1, 0],
      orbitRadius: 4,
      orbitPlane: 'xz',
      lockOrientationToMotion: false,
      cameraMode: 'orbit_in_frame',
      cameraYawDeg: 0,
      cameraPitchDeg: -10,
      cameraOffset: [0, 10, 11],
      cameraLookAt: 'origin',
      showAxes: false,
    },
    {
      id: 'frame_turntable',
      name: 'Rotating Turntable Frame',
      color: '#f59e0b',
      motionKind: 'rotating_turntable',
      initialOrigin: [0, 0, 0],
      initialRotation: [0, 0, 0],
      velocity: [0, 0, 0],
      acceleration: [0, 0, 0],
      angularSpeed: 1.0,
      pivotPoint: [0, 0, 0],
      pivotAxis: [0, 1, 0],
      orbitRadius: 4,
      orbitPlane: 'xz',
      lockOrientationToMotion: true,
      cameraMode: 'orbit_in_frame',
      cameraYawDeg: 0,
      cameraPitchDeg: -15,
      cameraOffset: [0, 11, 10],
      cameraLookAt: 'origin',
      showAxes: false,
    },
  ];
}

export function buildFrameLabPreset(id: FrameLabPresetId): FrameLabPresetBundle {
  if (id === 'string_break_pseudoforce') {
    const post: SceneObjectSpec = {
      id: 'sb_post',
      name: 'Center Post',
      source: 'manual',
      shapeKind: 'cylinder',
      dimensions: [0.35, 1.8, 0.35],
      shapeParams: { radius: 0.18, height: 1.8 },
      basePosition: [0, 0.9, 0],
      baseRotation: [0, 0, 0],
      baseScale: [1, 1, 1],
      material: createMaterialParams('#94a3b8', 'matte_ceramic'),
      motionTracks: [],
      visible: true,
    };
    const ring: SceneObjectSpec = {
      id: 'sb_ring',
      name: 'String Anchor Ring',
      source: 'manual',
      shapeKind: 'torus',
      dimensions: [0.6, 0.16, 0.6],
      shapeParams: { radius: 0.25, tubeRadius: 0.06 },
      basePosition: [0, 1.0, 0],
      baseRotation: [0, 0, 0],
      baseScale: [1, 1, 1],
      material: createMaterialParams('#e2e8f0', 'anodized'),
      motionTracks: [],
      visible: true,
    };
    const tether: SceneObjectSpec = {
      id: 'sb_string',
      name: 'Tether String',
      source: 'manual',
      shapeKind: 'cuboid',
      dimensions: [3.5, 0.06, 0.06],
      shapeParams: { width: 3.5, height: 0.06, depth: 0.06 },
      basePosition: [0, 1.0, 0],
      baseRotation: [0, 0, 0],
      baseScale: [1, 1, 1],
      material: createMaterialParams('#f59e0b', 'anodized'),
      motionTracks: [],
      visible: true,
    };
    const particle: SceneObjectSpec = {
      id: 'sb_particle',
      name: 'Tethered Particle',
      source: 'manual',
      shapeKind: 'sphere',
      dimensions: [0.7, 0.7, 0.7],
      shapeParams: { radius: 0.35 },
      basePosition: [0, 1.0, 0],
      baseRotation: [0, 0, 0],
      baseScale: [1, 1, 1],
      material: createMaterialParams('#38bdf8', 'anodized'),
      motionTracks: [],
      visible: true,
    };
    const scripts: Record<string, BlockNode[]> = {
      sb_string: [
        {
          id: 'sbs_1',
          type: 'event_start',
          label: 'When Start Clicked',
          enabled: true,
          children: [
            {
              id: 'sbs_1a',
              type: 'anim_orbit',
              label: 'Orbit Midpoint',
              enabled: true,
              radius: 1.75,
              speed: 1.15,
              plane: 'xz',
              phase: 0,
            },
            {
              id: 'sbs_1b',
              type: 'anim_rotate',
              label: 'Align Radial',
              enabled: true,
              axis: 'y',
              speed: -65.89,
            },
            { id: 'sbs_1c', type: 'event_wait', label: 'Wait 2.4s', enabled: true, waitSec: 2.4 },
            { id: 'sbs_1d', type: 'event_broadcast', label: 'Broadcast Break', enabled: true, eventName: 'string_break' },
            { id: 'sbs_1e', type: 'action_visibility', label: 'Hide String', enabled: true, actionVisible: false },
          ],
        },
      ],
      sb_particle: [
        {
          id: 'sbp_1',
          type: 'event_start',
          label: 'When Start Clicked',
          enabled: true,
          children: [
            {
              id: 'sbp_1a',
              type: 'anim_kinematic',
              label: 'String Break Motion',
              enabled: true,
              kinematicMode: 'string_break',
              radius: 3.5,
              speed: 1.15,
              breakTime: 2.4,
              plane: 'xz',
              duration: 60,
              loopMotion: false,
            },
          ],
        },
        {
          id: 'sbp_2',
          type: 'event_listen',
          label: 'On string_break',
          enabled: true,
          eventName: 'string_break',
          children: [
            {
              id: 'sbp_2a',
              type: 'action_color',
              label: 'Turn Rose Red',
              enabled: true,
              actionColor: '#f43f5e',
              actionEmissiveIntensity: 0.45,
            },
          ],
        },
      ],
    };
    const frames: CustomReferenceFrame[] = [
      {
        id: 'frame_rot_cam',
        name: 'Co-Rotating Frame (ω = 1.15 rad/s)',
        color: '#f59e0b',
        motionKind: 'rotating_turntable',
        initialOrigin: [0, 0, 0],
        initialRotation: [0, 0, 0],
        velocity: [0, 0, 0],
        acceleration: [0, 0, 0],
        angularSpeed: 1.15,
        pivotPoint: [0, 0, 0],
        pivotAxis: [0, 1, 0],
        orbitRadius: 3.5,
        orbitPlane: 'xz',
        lockOrientationToMotion: true,
        cameraMode: 'orbit_in_frame',
        cameraYawDeg: 0,
        cameraPitchDeg: -22,
        cameraOffset: [0, 11.5, 9.5],
        cameraLookAt: 'origin',
        showAxes: false,
      },
      {
        id: 'frame_lab_world',
        name: 'Lab Inertial World',
        color: '#38bdf8',
        motionKind: 'inertial_static',
        initialOrigin: [0, 0, 0],
        initialRotation: [0, 0, 0],
        velocity: [0, 0, 0],
        acceleration: [0, 0, 0],
        angularSpeed: 0,
        pivotPoint: [0, 0, 0],
        pivotAxis: [0, 1, 0],
        orbitRadius: 4,
        orbitPlane: 'xz',
        lockOrientationToMotion: false,
        cameraMode: 'orbit_in_frame',
        cameraOffset: [0, 10, 12],
        cameraLookAt: 'origin',
        showAxes: false,
      },
    ];
    return {
      id,
      label: 'String Break (Pseudoforce)',
      description: 'Tethered particle snaps at t = 2.4s; straight tangent in Lab vs outward spiral in Rotating Frame.',
      boundaryRadius: 18,
      objects: [post, ring, tether, particle],
      objectScripts: scripts,
      frames,
      activeFrameId: 'frame_rot_cam',
      cameraFrameId: 'frame_rot_cam',
    };
  }

  if (id === 'planetary_retrograde') {
    const sun: SceneObjectSpec = {
      id: 'pr_sun',
      name: 'Sun',
      source: 'manual',
      shapeKind: 'geodesic_sphere',
      dimensions: [1.5, 1.5, 1.5],
      shapeParams: { width: 1.5, height: 1.5, depth: 1.5 },
      basePosition: [0, 1.2, 0],
      baseRotation: [0, 0, 0],
      baseScale: [1, 1, 1],
      material: createMaterialParams('#f59e0b', 'brushed_brass'),
      motionTracks: [
        { kind: 'pulse', speed: 2, amplitude: 0, frequency: 1, radius: 0, minScale: 0.94, maxScale: 1.06, phase: 0 },
      ],
      visible: true,
    };
    const earth: SceneObjectSpec = {
      id: 'earth',
      name: 'Earth',
      source: 'manual',
      shapeKind: 'sphere',
      dimensions: [0.65, 0.65, 0.65],
      shapeParams: { radius: 0.325 },
      basePosition: [0, 1.2, 0],
      baseRotation: [0, 0, 0],
      baseScale: [1, 1, 1],
      material: createMaterialParams('#38bdf8', 'anodized'),
      motionTracks: [
        { kind: 'orbit', plane: 'xz', speed: 1.15, amplitude: 0, frequency: 1, radius: 3.4, minScale: 1, maxScale: 1, phase: 0 },
      ],
      visible: true,
    };
    const mars: SceneObjectSpec = {
      id: 'mars',
      name: 'Mars (Retrograde Apparent Loop)',
      source: 'manual',
      shapeKind: 'sphere',
      dimensions: [0.52, 0.52, 0.52],
      shapeParams: { radius: 0.26 },
      basePosition: [0, 1.2, 0],
      baseRotation: [0, 0, 0],
      baseScale: [1, 1, 1],
      material: createMaterialParams('#f43f5e', 'anodized'),
      motionTracks: [
        { kind: 'orbit', plane: 'xz', speed: 0.52, amplitude: 0, frequency: 1, radius: 5.8, minScale: 1, maxScale: 1, phase: 0.3 },
      ],
      visible: true,
    };
    const frames: CustomReferenceFrame[] = [
      {
        id: 'frame_earth',
        name: 'Earth Geocentric Frame',
        color: '#38bdf8',
        motionKind: 'follow_object',
        attachObjectId: 'earth',
        initialOrigin: [0, 1.2, 0],
        initialRotation: [0, 0, 0],
        velocity: [0, 0, 0],
        acceleration: [0, 0, 0],
        angularSpeed: 0,
        pivotPoint: [0, 0, 0],
        pivotAxis: [0, 1, 0],
        orbitRadius: 3.4,
        orbitPlane: 'xz',
        lockOrientationToMotion: false,
        cameraMode: 'orbit_in_frame',
        cameraOffset: [0, 9.5, 11],
        cameraLookAt: 'origin',
        showAxes: false,
      },
      {
        id: 'frame_heliocentric',
        name: 'Heliocentric Sun Frame',
        color: '#f59e0b',
        motionKind: 'inertial_static',
        initialOrigin: [0, 0, 0],
        initialRotation: [0, 0, 0],
        velocity: [0, 0, 0],
        acceleration: [0, 0, 0],
        angularSpeed: 0,
        pivotPoint: [0, 0, 0],
        pivotAxis: [0, 1, 0],
        orbitRadius: 4,
        orbitPlane: 'xz',
        lockOrientationToMotion: false,
        cameraMode: 'orbit_in_frame',
        cameraOffset: [0, 14, 14],
        cameraLookAt: 'origin',
        showAxes: false,
      },
    ];
    return {
      id,
      label: 'Planetary Retrograde',
      description: 'Ride on Earth to watch Mars trace apparent retrograde loops in the relative frame.',
      boundaryRadius: 24,
      objects: [sun, earth, mars],
      objectScripts: {},
      frames,
      activeFrameId: 'frame_earth',
      cameraFrameId: 'frame_earth',
    };
  }

  if (id === 'accelerating_elevator') {
    const cab: SceneObjectSpec = {
      id: 'el_cab',
      name: 'Elevator Cab',
      source: 'manual',
      shapeKind: 'hollow_cylinder',
      dimensions: [4.2, 4.8, 4.2],
      shapeParams: { outerRadius: 2.1, innerRadius: 1.9, height: 4.8 },
      basePosition: [0, 2.4, 0],
      baseRotation: [0, 0, 0],
      baseScale: [1, 1, 1],
      material: createMaterialParams('#64748b', 'frosted_glass'),
      motionTracks: [
        {
          kind: 'kinematic',
          kinematicMode: 'linear_accel',
          initialVelocity: [0, 0, 0],
          acceleration: [0, 2.5, 0],
          duration: 0,
          loopMotion: false,
          speed: 1,
          amplitude: 0,
          frequency: 1,
          radius: 0,
          minScale: 1,
          maxScale: 1,
          phase: 0,
        },
      ],
      visible: true,
    };
    const ball: SceneObjectSpec = {
      id: 'el_ball',
      name: 'Dropped Ball',
      source: 'manual',
      shapeKind: 'sphere',
      dimensions: [0.5, 0.5, 0.5],
      shapeParams: { radius: 0.25 },
      basePosition: [0, 2.2, 0],
      baseRotation: [0, 0, 0],
      baseScale: [1, 1, 1],
      material: createMaterialParams('#f59e0b', 'anodized'),
      motionTracks: [
        {
          kind: 'kinematic',
          kinematicMode: 'linear_accel',
          initialVelocity: [0, 0, 0],
          acceleration: [0, -4.0, 0],
          duration: 0,
          loopMotion: false,
          speed: 1,
          amplitude: 0,
          frequency: 1,
          radius: 0,
          minScale: 1,
          maxScale: 1,
          phase: 0,
        },
      ],
      visible: true,
    };
    const frames: CustomReferenceFrame[] = [
      {
        id: 'frame_elevator',
        name: 'Accelerating Elevator (a = +2.5 m/s²)',
        color: '#a78bfa',
        motionKind: 'linear_accelerating',
        initialOrigin: [0, 0, 0],
        initialRotation: [0, 0, 0],
        velocity: [0, 0, 0],
        acceleration: [0, 2.5, 0],
        angularSpeed: 0,
        pivotPoint: [0, 0, 0],
        pivotAxis: [0, 1, 0],
        orbitRadius: 4,
        orbitPlane: 'xz',
        lockOrientationToMotion: false,
        cameraMode: 'orbit_in_frame',
        cameraOffset: [0, 2.4, 8.5],
        cameraLookAt: 'origin',
        showAxes: false,
      },
      {
        id: 'frame_ground',
        name: 'Ground Frame',
        color: '#38bdf8',
        motionKind: 'inertial_static',
        initialOrigin: [0, 0, 0],
        initialRotation: [0, 0, 0],
        velocity: [0, 0, 0],
        acceleration: [0, 0, 0],
        angularSpeed: 0,
        pivotPoint: [0, 0, 0],
        pivotAxis: [0, 1, 0],
        orbitRadius: 4,
        orbitPlane: 'xz',
        lockOrientationToMotion: false,
        cameraMode: 'orbit_in_frame',
        cameraOffset: [0, 5, 11],
        cameraLookAt: 'origin',
        showAxes: false,
      },
    ];
    return {
      id,
      label: 'Accelerating Elevator',
      description: 'Non-inertial elevator adds downward -m·a_frame pseudoforce to dropped ball.',
      boundaryRadius: 20,
      objects: [cab, ball],
      objectScripts: {},
      frames,
      activeFrameId: 'frame_elevator',
      cameraFrameId: 'frame_elevator',
    };
  }

  if (id === 'railway_cart_ride') {
    const objs: SceneObjectSpec[] = [
      {
        id: 'rc_track',
        name: 'Straight Railway Track',
        source: 'manual',
        shapeKind: 'cuboid',
        dimensions: [48, 0.14, 1.6],
        shapeParams: { width: 48, height: 0.14, depth: 1.6 },
        basePosition: [0, 0.07, 0],
        baseRotation: [0, 0, 0],
        baseScale: [1, 1, 1],
        material: createMaterialParams('#475569', 'carbon'),
        motionTracks: [],
        visible: true,
      },
    ];
    for (let i = 0; i < 6; i++) {
      objs.push({
        id: `tree_L_${i}`,
        name: `Trackside Tree L${i + 1}`,
        source: 'manual',
        shapeKind: 'cylinder',
        dimensions: [0.6, 2.8, 0.6],
        shapeParams: { radius: 0.3, height: 2.8 },
        basePosition: [-10 + i * 7, 1.4, -4.2],
        baseRotation: [0, 0, 0],
        baseScale: [1, 1, 1],
        material: createMaterialParams('#34d399', 'matte_ceramic'),
        motionTracks: [],
        visible: true,
      });
      objs.push({
        id: `beacon_R_${i}`,
        name: `Trackside Beacon R${i + 1}`,
        source: 'manual',
        shapeKind: 'crystal_prism',
        dimensions: [0.8, 2.6, 0.8],
        shapeParams: { width: 0.8, height: 2.6, depth: 0.8 },
        basePosition: [-10 + i * 7, 1.3, 4.2],
        baseRotation: [0, 0, 0],
        baseScale: [1, 1, 1],
        material: createMaterialParams('#f59e0b', 'anodized'),
        motionTracks: [],
        visible: true,
      });
    }
    objs.push({
      id: 'rc_cart',
      name: 'Railway Cart',
      source: 'manual',
      shapeKind: 'cuboid',
      dimensions: [2.4, 0.9, 1.5],
      shapeParams: { width: 2.4, height: 0.9, depth: 1.5 },
      basePosition: [-10, 0.65, 0],
      baseRotation: [0, 0, 0],
      baseScale: [1, 1, 1],
      material: createMaterialParams('#38bdf8', 'anodized'),
      motionTracks: [
        {
          kind: 'kinematic',
          kinematicMode: 'linear_accel',
          initialVelocity: [4.2, 0, 0],
          acceleration: [0, 0, 0],
          duration: 0,
          loopMotion: false,
          speed: 1,
          amplitude: 0,
          frequency: 1,
          radius: 0,
          minScale: 1,
          maxScale: 1,
          phase: 0,
        },
      ],
      visible: true,
    });
    const frames: CustomReferenceFrame[] = [
      {
        id: 'frame_cart_seat',
        name: 'Cart Seat Window (v = 4.2 m/s)',
        color: '#34d399',
        motionKind: 'constant_velocity',
        initialOrigin: [-10, 0.65, 0],
        initialRotation: [0, 0, 0],
        velocity: [4.2, 0, 0],
        acceleration: [0, 0, 0],
        angularSpeed: 0,
        pivotPoint: [0, 0, 0],
        pivotAxis: [0, 1, 0],
        orbitRadius: 4,
        orbitPlane: 'xz',
        lockOrientationToMotion: true,
        cameraMode: 'first_person_gaze',
        cameraYawDeg: 0,
        cameraPitchDeg: -4,
        cameraOffset: [0, 1.45, 0],
        cameraLookAt: 'forward',
        showAxes: false,
      },
      {
        id: 'frame_station_ground',
        name: 'Station Ground Frame',
        color: '#38bdf8',
        motionKind: 'inertial_static',
        initialOrigin: [0, 0, 0],
        initialRotation: [0, 0, 0],
        velocity: [0, 0, 0],
        acceleration: [0, 0, 0],
        angularSpeed: 0,
        pivotPoint: [0, 0, 0],
        pivotAxis: [0, 1, 0],
        orbitRadius: 4,
        orbitPlane: 'xz',
        lockOrientationToMotion: false,
        cameraMode: 'orbit_in_frame',
        cameraOffset: [0, 10, 15],
        cameraLookAt: 'origin',
        showAxes: false,
      },
    ];
    return {
      id,
      label: 'Railway Cart Ride (Peep)',
      description: 'First-person window gaze inside a moving train cart — use ±90° or 1° Arrow keys to peep left/right.',
      boundaryRadius: 34,
      objects: objs,
      objectScripts: {},
      frames,
      activeFrameId: 'frame_cart_seat',
      cameraFrameId: 'frame_cart_seat',
    };
  }

  // projectile_moving_frame
  const floor: SceneObjectSpec = {
    id: 'pmf_floor',
    name: 'Floor Strip',
    source: 'manual',
    shapeKind: 'rect_lamina',
    dimensions: [24, 0.1, 4],
    shapeParams: { width: 24, depth: 4, thickness: 0.1 },
    basePosition: [0, 0.05, 0],
    baseRotation: [0, 0, 0],
    baseScale: [1, 1, 1],
    material: createMaterialParams('#334155', 'carbon'),
    motionTracks: [],
    visible: true,
  };
  const proj: SceneObjectSpec = {
    id: 'pmf_ball',
    name: 'Projectile',
    source: 'manual',
    shapeKind: 'sphere',
    dimensions: [0.65, 0.65, 0.65],
    shapeParams: { radius: 0.325 },
    basePosition: [-6, 0.5, 0],
    baseRotation: [0, 0, 0],
    baseScale: [1, 1, 1],
    material: createMaterialParams('#f59e0b', 'anodized'),
    motionTracks: [
      {
        kind: 'kinematic',
        kinematicMode: 'projectile',
        initialVelocity: [5, 7.5, 0],
        acceleration: [0, 0, 0],
        gravity: 9.8,
        floorY: -25,
        duration: 1.53,
        loopMotion: true,
        speed: 1,
        amplitude: 0,
        frequency: 1,
        radius: 0,
        minScale: 1,
        maxScale: 1,
        phase: 0,
      },
    ],
    visible: true,
  };
  const cart: SceneObjectSpec = {
    id: 'pmf_cart',
    name: 'Tracking Cart',
    source: 'manual',
    shapeKind: 'cuboid',
    dimensions: [1.6, 0.4, 1.2],
    shapeParams: { width: 1.6, height: 0.4, depth: 1.2 },
    basePosition: [-6, 0.25, 0],
    baseRotation: [0, 0, 0],
    baseScale: [1, 1, 1],
    material: createMaterialParams('#38bdf8', 'anodized'),
    motionTracks: [
      {
        kind: 'kinematic',
        kinematicMode: 'linear_accel',
        initialVelocity: [5, 0, 0],
        acceleration: [0, 0, 0],
        duration: 1.53,
        loopMotion: true,
        speed: 1,
        amplitude: 0,
        frequency: 1,
        radius: 0,
        minScale: 1,
        maxScale: 1,
        phase: 0,
      },
    ],
    visible: true,
  };
  const frames: CustomReferenceFrame[] = [
    {
      id: 'frame_comoving',
      name: 'Co-Moving Cart Frame (vx = 5 m/s)',
      color: '#38bdf8',
      motionKind: 'constant_velocity',
      initialOrigin: [-6, 0.5, 0],
      initialRotation: [0, 0, 0],
      velocity: [5, 0, 0],
      acceleration: [0, 0, 0],
      angularSpeed: 0,
      pivotPoint: [0, 0, 0],
      pivotAxis: [0, 1, 0],
      orbitRadius: 4,
      orbitPlane: 'xz',
      lockOrientationToMotion: false,
      cameraMode: 'orbit_in_frame',
      cameraOffset: [0, 3.2, 11.5],
      cameraLookAt: 'origin',
      showAxes: false,
    },
    {
      id: 'frame_ground_lab',
      name: 'Ground Lab Frame',
      color: '#f59e0b',
      motionKind: 'inertial_static',
      initialOrigin: [0, 0, 0],
      initialRotation: [0, 0, 0],
      velocity: [0, 0, 0],
      acceleration: [0, 0, 0],
      angularSpeed: 0,
      pivotPoint: [0, 0, 0],
      pivotAxis: [0, 1, 0],
      orbitRadius: 4,
      orbitPlane: 'xz',
      lockOrientationToMotion: false,
      cameraMode: 'orbit_in_frame',
      cameraOffset: [0, 5, 13],
      cameraLookAt: 'origin',
      showAxes: false,
    },
  ];
  return {
    id,
    label: 'Projectile Moving Frame',
    description: 'Co-moving frame at vx = 5 m/s flattens the parabolic arc into a pure vertical 1D drop.',
    boundaryRadius: 18,
    objects: [floor, proj, cart],
    objectScripts: {},
    frames,
    activeFrameId: 'frame_comoving',
    cameraFrameId: 'frame_comoving',
  };
}

function eulerDegToQuat(rot: Vec3Tuple): THREE.Quaternion {
  return new THREE.Quaternion().setFromEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(rot[0]),
      THREE.MathUtils.degToRad(rot[1]),
      THREE.MathUtils.degToRad(rot[2]),
      'XYZ'
    )
  );
}

function quatFacingVelocity(vel: Vec3Tuple, fallback: THREE.Quaternion): THREE.Quaternion {
  const vx = vel[0];
  const vy = vel[1];
  const vz = vel[2];
  const lenSq = vx * vx + vy * vy + vz * vz;
  if (lenSq < 1e-6) return fallback.clone();
  const fwd = new THREE.Vector3(vx, vy, vz).normalize();
  const up = Math.abs(fwd.y) > 0.96 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const m = new THREE.Matrix4().lookAt(new THREE.Vector3(0, 0, 0), fwd, up);
  return new THREE.Quaternion().setFromRotationMatrix(m).normalize();
}

export function evaluateCustomFrameAtTime(
  frame: CustomReferenceFrame,
  simTime: number,
  allObjects: SceneObjectSpec[],
  overrides: Record<string, ObjectOverride>
): EvaluatedReferenceFrame {
  const baseQ = eulerDegToQuat(frame.initialRotation);
  const t = Math.max(0, simTime);

  if (frame.motionKind === 'constant_velocity') {
    const origin: Vec3Tuple = [
      frame.initialOrigin[0] + frame.velocity[0] * t,
      frame.initialOrigin[1] + frame.velocity[1] * t,
      frame.initialOrigin[2] + frame.velocity[2] * t,
    ];
    const qFinal = frame.lockOrientationToMotion
      ? quatFacingVelocity(frame.velocity, baseQ)
      : baseQ;
    return {
      frame,
      origin,
      quaternion: [qFinal.x, qFinal.y, qFinal.z, qFinal.w],
      linearVelocity: [...frame.velocity],
      linearAcceleration: [0, 0, 0],
      angularVelocity: [0, 0, 0],
    };
  }

  if (frame.motionKind === 'linear_accelerating') {
    const origin: Vec3Tuple = [
      frame.initialOrigin[0] + frame.velocity[0] * t + 0.5 * frame.acceleration[0] * t * t,
      frame.initialOrigin[1] + frame.velocity[1] * t + 0.5 * frame.acceleration[1] * t * t,
      frame.initialOrigin[2] + frame.velocity[2] * t + 0.5 * frame.acceleration[2] * t * t,
    ];
    const lv: Vec3Tuple = [
      frame.velocity[0] + frame.acceleration[0] * t,
      frame.velocity[1] + frame.acceleration[1] * t,
      frame.velocity[2] + frame.acceleration[2] * t,
    ];
    const dirVel: Vec3Tuple =
      Math.hypot(lv[0], lv[1], lv[2]) > 1e-4 ? lv : frame.acceleration;
    const qFinal = frame.lockOrientationToMotion
      ? quatFacingVelocity(dirVel, baseQ)
      : baseQ;
    return {
      frame,
      origin,
      quaternion: [qFinal.x, qFinal.y, qFinal.z, qFinal.w],
      linearVelocity: lv,
      linearAcceleration: [...frame.acceleration],
      angularVelocity: [0, 0, 0],
    };
  }

  if (frame.motionKind === 'rotating_turntable') {
    const axis = new THREE.Vector3(
      frame.pivotAxis[0],
      frame.pivotAxis[1],
      frame.pivotAxis[2]
    );
    if (axis.lengthSq() < 1e-8) axis.set(0, 1, 0);
    axis.normalize();
    const angle = frame.angularSpeed * t;
    const qRot = new THREE.Quaternion().setFromAxisAngle(axis, angle);
    const piv = new THREE.Vector3(frame.pivotPoint[0], frame.pivotPoint[1], frame.pivotPoint[2]);
    const orig = new THREE.Vector3(
      frame.initialOrigin[0],
      frame.initialOrigin[1],
      frame.initialOrigin[2]
    )
      .sub(piv)
      .applyQuaternion(qRot)
      .add(piv);
    const qFinal = qRot.clone().multiply(baseQ).normalize();
    const omegaVec: Vec3Tuple = [
      axis.x * frame.angularSpeed,
      axis.y * frame.angularSpeed,
      axis.z * frame.angularSpeed,
    ];
    return {
      frame,
      origin: [orig.x, orig.y, orig.z],
      quaternion: [qFinal.x, qFinal.y, qFinal.z, qFinal.w],
      linearVelocity: [0, 0, 0],
      linearAcceleration: [0, 0, 0],
      angularVelocity: omegaVec,
    };
  }

  if (frame.motionKind === 'circular_orbit') {
    const R = frame.orbitRadius;
    const w = frame.angularSpeed;
    const th = w * t;
    const c = Math.cos(th);
    const s = Math.sin(th);
    let ox = frame.initialOrigin[0];
    let oy = frame.initialOrigin[1];
    let oz = frame.initialOrigin[2];
    let vx = 0, vy = 0, vz = 0;
    let ax = 0, ay = 0, az = 0;
    let yaw = 0;
    if (frame.orbitPlane === 'xy') {
      ox += R * c;
      oy += R * s;
      vx = -R * w * s;
      vy = R * w * c;
      ax = -R * w * w * c;
      ay = -R * w * w * s;
    } else if (frame.orbitPlane === 'yz') {
      oy += R * c;
      oz += R * s;
      vy = -R * w * s;
      vz = R * w * c;
      ay = -R * w * w * c;
      az = -R * w * w * s;
    } else {
      ox += R * c;
      oz += R * s;
      vx = -R * w * s;
      vz = R * w * c;
      ax = -R * w * w * c;
      az = -R * w * w * s;
      yaw = -th;
    }
    const qFinal = frame.lockOrientationToMotion
      ? quatFacingVelocity([vx, vy, vz], baseQ)
      : baseQ;
    const omegaVec: Vec3Tuple = !frame.lockOrientationToMotion
      ? [0, 0, 0]
      : frame.orbitPlane === 'xy'
      ? [0, 0, w]
      : frame.orbitPlane === 'yz'
      ? [w, 0, 0]
      : [0, w, 0];
    return {
      frame,
      origin: [ox, oy, oz],
      quaternion: [qFinal.x, qFinal.y, qFinal.z, qFinal.w],
      linearVelocity: [vx, vy, vz],
      linearAcceleration: [ax, ay, az],
      angularVelocity: omegaVec,
    };
  }

  if (frame.motionKind === 'follow_object' && frame.attachObjectId) {
    const target = allObjects.find((o) => o.id === frame.attachObjectId);
    if (target) {
      const ov = overrides[target.id];
      const evNow = evaluateObjectAtTime(target, ov, t);
      const dt = 0.02;
      const evPrev = evaluateObjectAtTime(target, ov, Math.max(0, t - dt));
      const evNext = evaluateObjectAtTime(target, ov, t + dt);
      const span = t >= dt ? 2 * dt : dt;
      const lv: Vec3Tuple = [
        (evNext.position[0] - evPrev.position[0]) / span,
        (evNext.position[1] - evPrev.position[1]) / span,
        (evNext.position[2] - evPrev.position[2]) / span,
      ];
      const la: Vec3Tuple =
        t >= dt
          ? [
              (evNext.position[0] - 2 * evNow.position[0] + evPrev.position[0]) / (dt * dt),
              (evNext.position[1] - 2 * evNow.position[1] + evPrev.position[1]) / (dt * dt),
              (evNext.position[2] - 2 * evNow.position[2] + evPrev.position[2]) / (dt * dt),
            ]
          : [0, 0, 0];
      const qRes: QuatTuple = frame.lockOrientationToMotion
        ? (() => {
            const qv = quatFacingVelocity(lv, baseQ);
            return [qv.x, qv.y, qv.z, qv.w];
          })()
        : [baseQ.x, baseQ.y, baseQ.z, baseQ.w];
      return {
        frame,
        origin: [...evNow.position],
        quaternion: qRes,
        linearVelocity: lv,
        linearAcceleration: la,
        angularVelocity: [0, 0, 0],
      };
    }
  }

  return {
    frame,
    origin: [...frame.initialOrigin],
    quaternion: [baseQ.x, baseQ.y, baseQ.z, baseQ.w],
    linearVelocity: [0, 0, 0],
    linearAcceleration: [0, 0, 0],
    angularVelocity: [0, 0, 0],
  };
}

export function worldPointToFrameLocal(
  worldPt: Vec3Tuple,
  evalFrame: EvaluatedReferenceFrame
): Vec3Tuple {
  const qInv = new THREE.Quaternion(
    evalFrame.quaternion[0],
    evalFrame.quaternion[1],
    evalFrame.quaternion[2],
    evalFrame.quaternion[3]
  )
    .normalize()
    .invert();
  const v = new THREE.Vector3(
    worldPt[0] - evalFrame.origin[0],
    worldPt[1] - evalFrame.origin[1],
    worldPt[2] - evalFrame.origin[2]
  ).applyQuaternion(qInv);
  return [v.x, v.y, v.z];
}

export function frameLocalToWorldPoint(
  localPt: Vec3Tuple,
  evalFrame: EvaluatedReferenceFrame
): Vec3Tuple {
  const q = new THREE.Quaternion(
    evalFrame.quaternion[0],
    evalFrame.quaternion[1],
    evalFrame.quaternion[2],
    evalFrame.quaternion[3]
  ).normalize();
  const v = new THREE.Vector3(localPt[0], localPt[1], localPt[2])
    .applyQuaternion(q)
    .add(new THREE.Vector3(evalFrame.origin[0], evalFrame.origin[1], evalFrame.origin[2]));
  return [v.x, v.y, v.z];
}

function cross(a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function computeRelativeKinematicsInFrame(
  spec: SceneObjectSpec,
  override: ObjectOverride | undefined,
  frame: CustomReferenceFrame,
  simTime: number,
  allObjects: SceneObjectSpec[],
  overrides: Record<string, ObjectOverride>
): RelativeKinematicsReadout {
  const dt = 0.02;
  const t0 = Math.max(0, simTime - dt);
  const t1 = simTime;
  const t2 = simTime + dt;

  const w0 = evaluateObjectAtTime(spec, override, t0).position;
  const w1 = evaluateObjectAtTime(spec, override, t1).position;
  const w2 = evaluateObjectAtTime(spec, override, t2).position;

  const f0 = evaluateCustomFrameAtTime(frame, t0, allObjects, overrides);
  const f1 = evaluateCustomFrameAtTime(frame, t1, allObjects, overrides);
  const f2 = evaluateCustomFrameAtTime(frame, t2, allObjects, overrides);

  const r0 = worldPointToFrameLocal(w0, f0);
  const r1 = worldPointToFrameLocal(w1, f1);
  const r2 = worldPointToFrameLocal(w2, f2);

  const span = Math.max(dt, t2 - t0);
  const worldVel: Vec3Tuple = [(w2[0] - w0[0]) / span, (w2[1] - w0[1]) / span, (w2[2] - w0[2]) / span];
  const worldAccel: Vec3Tuple =
    simTime >= dt
      ? [
          (w2[0] - 2 * w1[0] + w0[0]) / (dt * dt),
          (w2[1] - 2 * w1[1] + w0[1]) / (dt * dt),
          (w2[2] - 2 * w1[2] + w0[2]) / (dt * dt),
        ]
      : [0, 0, 0];

  const relVel: Vec3Tuple = [(r2[0] - r0[0]) / span, (r2[1] - r0[1]) / span, (r2[2] - r0[2]) / span];
  const relAccel: Vec3Tuple =
    simTime >= dt
      ? [
          (r2[0] - 2 * r1[0] + r0[0]) / (dt * dt),
          (r2[1] - 2 * r1[1] + r0[1]) / (dt * dt),
          (r2[2] - 2 * r1[2] + r0[2]) / (dt * dt),
        ]
      : [0, 0, 0];

  const qInv = new THREE.Quaternion(
    f1.quaternion[0],
    f1.quaternion[1],
    f1.quaternion[2],
    f1.quaternion[3]
  )
    .normalize()
    .invert();
  const aLinLocal = new THREE.Vector3(
    f1.linearAcceleration[0],
    f1.linearAcceleration[1],
    f1.linearAcceleration[2]
  ).applyQuaternion(qInv);
  const omegaLocal = new THREE.Vector3(
    f1.angularVelocity[0],
    f1.angularVelocity[1],
    f1.angularVelocity[2]
  ).applyQuaternion(qInv);
  const wVec: Vec3Tuple = [omegaLocal.x, omegaLocal.y, omegaLocal.z];

  const linearPseudoPerKg: Vec3Tuple = [-aLinLocal.x, -aLinLocal.y, -aLinLocal.z];
  const wxr = cross(wVec, r1);
  const wxwxr = cross(wVec, wxr);
  const centrifugalPerKg: Vec3Tuple = [-wxwxr[0], -wxwxr[1], -wxwxr[2]];
  const wxv = cross(wVec, relVel);
  const coriolisPerKg: Vec3Tuple = [-2 * wxv[0], -2 * wxv[1], -2 * wxv[2]];
  const eulerFictitiousPerKg: Vec3Tuple = [0, 0, 0];
  const totalPseudoforcePerKg: Vec3Tuple = [
    linearPseudoPerKg[0] + centrifugalPerKg[0] + coriolisPerKg[0],
    linearPseudoPerKg[1] + centrifugalPerKg[1] + coriolisPerKg[1],
    linearPseudoPerKg[2] + centrifugalPerKg[2] + coriolisPerKg[2],
  ];

  return {
    frameId: frame.id,
    frameName: frame.name,
    objectId: spec.id,
    objectName: spec.name,
    worldPos: w1,
    worldVel,
    worldAccel,
    relPos: r1,
    relVel,
    relAccel,
    eulerFictitiousPerKg,
    centrifugalPerKg,
    coriolisPerKg,
    linearPseudoPerKg,
    totalPseudoforcePerKg,
  };
}

export function sampleRelativeTrailInFrame(
  spec: SceneObjectSpec,
  override: ObjectOverride | undefined,
  frame: CustomReferenceFrame,
  simTime: number,
  allObjects: SceneObjectSpec[],
  overrides: Record<string, ObjectOverride>,
  steps = 64
): Vec3Tuple[] {
  const tEnd = Math.max(0.05, simTime);
  const tStart = Math.max(0, tEnd - 14);
  const currentFrame = evaluateCustomFrameAtTime(frame, simTime, allObjects, overrides);
  const points: Vec3Tuple[] = [];
  for (let i = 0; i <= steps; i++) {
    const tau = tStart + ((tEnd - tStart) * i) / steps;
    const objPos = evaluateObjectAtTime(spec, override, tau).position;
    const pastFrame = evaluateCustomFrameAtTime(frame, tau, allObjects, overrides);
    const localPos = worldPointToFrameLocal(objPos, pastFrame);
    points.push(frameLocalToWorldPoint(localPos, currentFrame));
  }
  return points;
}

export function checkSimulationBoundary(
  objects: SceneObjectSpec[],
  overrides: Record<string, ObjectOverride>,
  frames: CustomReferenceFrame[],
  simTime: number,
  boundaryRadius: number
): BoundaryHitInfo | null {
  for (const obj of objects) {
    const ev = evaluateObjectAtTime(obj, overrides[obj.id], simTime);
    if (!ev.visible) continue;
    const dist = Math.hypot(ev.position[0], ev.position[1], ev.position[2]);
    if (dist > boundaryRadius) {
      return {
        time: simTime,
        actorName: obj.name,
        actorKind: 'object',
        distance: dist,
        boundaryRadius,
        position: ev.position,
      };
    }
  }
  for (const fr of frames) {
    if (fr.motionKind === 'inertial_static') continue;
    const ef = evaluateCustomFrameAtTime(fr, simTime, objects, overrides);
    const dist = Math.hypot(ef.origin[0], ef.origin[1], ef.origin[2]);
    if (dist > boundaryRadius) {
      return {
        time: simTime,
        actorName: fr.name,
        actorKind: 'frame',
        distance: dist,
        boundaryRadius,
        position: ef.origin,
      };
    }
  }
  return null;
}
