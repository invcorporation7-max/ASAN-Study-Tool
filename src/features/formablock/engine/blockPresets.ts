import { BlockCategory, BlockNode, BlockType } from '../types/studio';

export interface StudioPreset {
  id: string;
  name: string;
  description: string;
  accentColor: string;
  badge: string;
  blocks: BlockNode[];
}

export interface PaletteBlockDef {
  type: BlockType;
  category: BlockCategory;
  label: string;
  scopes: ('scene' | 'object')[];
}

export const PALETTE_BLOCKS: PaletteBlockDef[] = [
  { type: 'event_start', category: 'events', label: 'When Start Clicked', scopes: ['object'] },
  { type: 'event_broadcast', category: 'events', label: 'Broadcast Event', scopes: ['object'] },
  { type: 'event_listen', category: 'events', label: 'When I Receive', scopes: ['object'] },
  { type: 'event_wait', category: 'events', label: 'Wait (sec)', scopes: ['object'] },
  { type: 'shape', category: 'shape', label: '2D / 3D Shape', scopes: ['scene'] },
  { type: 'move', category: 'transform', label: 'Move (X, Y, Z)', scopes: ['scene', 'object'] },
  { type: 'rotate', category: 'transform', label: 'Rotate (X, Y, Z)', scopes: ['scene', 'object'] },
  { type: 'rotate_line', category: 'transform', label: 'Rotate About Line', scopes: ['scene', 'object'] },
  { type: 'scale', category: 'transform', label: 'Scale (X, Y, Z)', scopes: ['scene', 'object'] },
  { type: 'action_color', category: 'transform', label: 'Set Color / Glow', scopes: ['object'] },
  { type: 'action_visibility', category: 'transform', label: 'Show / Hide', scopes: ['object'] },
  { type: 'repeat', category: 'logic', label: 'Repeat Loop', scopes: ['scene', 'object'] },
  { type: 'if_cond', category: 'logic', label: 'If Condition', scopes: ['scene'] },
  { type: 'set_var', category: 'logic', label: 'Set Variable', scopes: ['scene', 'object'] },
  { type: 'anim_kinematic', category: 'motion', label: 'Physics Motion', scopes: ['scene', 'object'] },
  { type: 'anim_rotate', category: 'motion', label: 'Anim Rotate', scopes: ['scene', 'object'] },
  { type: 'anim_wave', category: 'motion', label: 'Anim Wave', scopes: ['scene', 'object'] },
  { type: 'anim_orbit', category: 'motion', label: 'Anim Orbit', scopes: ['scene', 'object'] },
  { type: 'anim_pulse', category: 'motion', label: 'Anim Pulse', scopes: ['scene', 'object'] },
];

let blockSeq = 1;
export function createDefaultBlock(type: BlockType): BlockNode {
  const id = `blk_${Date.now()}_${blockSeq++}`;
  switch (type) {
    case 'event_start':
      return { id, type, label: 'When Start Clicked', enabled: true, children: [] };
    case 'event_broadcast':
      return { id, type, label: 'Broadcast Event', enabled: true, eventName: 'event_1' };
    case 'event_listen':
      return { id, type, label: 'When I Receive', enabled: true, eventName: 'event_1', children: [] };
    case 'event_wait':
      return { id, type, label: 'Wait (sec)', enabled: true, waitSec: 1.0 };
    case 'shape':
      return {
        id,
        type,
        label: 'Create Shape',
        enabled: true,
        shapeKind: 'arch_module',
        width: 1.2,
        height: 2.0,
        depth: 0.6,
        color: '#38bdf8',
        finish: 'anodized',
        name: 'Module',
      };
    case 'move':
      return { id, type, label: 'Move (X, Y, Z)', enabled: true, x: 0, y: 0, z: 0 };
    case 'rotate':
      return { id, type, label: 'Rotate (X, Y, Z)', enabled: true, x: 0, y: 0, z: 0 };
    case 'rotate_line':
      return {
        id,
        type,
        label: 'Rotate About Line',
        enabled: true,
        linePoint: [0, 1, 0],
        lineDirection: [0, 1, 0],
        lineAngleDeg: 45,
      };
    case 'scale':
      return { id, type, label: 'Scale (X, Y, Z)', enabled: true, x: 1, y: 1, z: 1 };
    case 'action_color':
      return {
        id,
        type,
        label: 'Set Color / Glow',
        enabled: true,
        actionColor: '#f59e0b',
        actionEmissiveIntensity: 0.35,
      };
    case 'action_visibility':
      return { id, type, label: 'Show / Hide Object', enabled: true, actionVisible: true };
    case 'repeat':
      return { id, type, label: 'Repeat Loop', enabled: true, count: 6, iteratorVar: 'i', children: [] };
    case 'if_cond':
      return { id, type, label: 'If Condition', enabled: true, condition: 'i % 2 == 0', children: [] };
    case 'set_var':
      return { id, type, label: 'Set Variable', enabled: true, varName: 'radius', varValue: 3 };
    case 'anim_rotate':
      return { id, type, label: 'Anim Rotate', enabled: true, axis: 'y', speed: 35 };
    case 'anim_wave':
      return {
        id,
        type,
        label: 'Anim Wave',
        enabled: true,
        axis: 'y',
        amplitude: 0.5,
        frequency: 2.0,
        phase: 'i * 0.5',
      };
    case 'anim_orbit':
      return {
        id,
        type,
        label: 'Anim Orbit',
        enabled: true,
        radius: 3.0,
        speed: 1.0,
        plane: 'xz',
        phase: 'i * 0.8',
      };
    case 'anim_pulse':
      return {
        id,
        type,
        label: 'Anim Pulse',
        enabled: true,
        minScale: 0.85,
        maxScale: 1.2,
        speed: 2.0,
        phase: 0,
      };
    case 'anim_kinematic':
    default:
      return {
        id,
        type: 'anim_kinematic',
        label: 'Physics Motion',
        enabled: true,
        kinematicMode: 'projectile',
        vx: 6,
        vy: 8,
        vz: 0,
        ax: 0,
        ay: 0,
        az: 0,
        gravity: 10,
        floorY: 0,
        restitution: 0.4,
        pendulumLength: 3.0,
        thetaMaxDeg: 35,
        springOmega: 3.0,
        amplitude: 1.2,
        axis: 'x',
        duration: 2.0,
        breakTime: 2.4,
        radius: 3.5,
        speed: 1.15,
        plane: 'xz',
        loopMotion: true,
        phase: 0,
      };
  }
}

export const STUDIO_PRESETS: StudioPreset[] = [
  {
    id: 'kinetic_helix',
    name: 'Kinetic Helix Pavilion',
    description: 'Twisting anodized arches rotating around a pulsing crystal core',
    accentColor: '#38bdf8',
    badge: 'CAD Architecture',
    blocks: [
      {
        id: 'kh_1',
        type: 'shape',
        label: 'Crystal Core',
        enabled: true,
        shapeKind: 'crystal_prism',
        width: 1.5,
        height: 4.8,
        depth: 1.5,
        color: '#22d3ee',
        finish: 'frosted_glass',
        name: 'Crystal Core',
      },
      { id: 'kh_2', type: 'anim_rotate', label: 'Spin Core', enabled: true, axis: 'y', speed: 28 },
      {
        id: 'kh_3',
        type: 'shape',
        label: 'Gyro Ring',
        enabled: true,
        shapeKind: 'kinetic_ring',
        width: 4.4,
        height: 0.35,
        depth: 4.4,
        color: '#a78bfa',
        finish: 'anodized',
        name: 'Gyro Ring',
      },
      { id: 'kh_4', type: 'move', label: 'Lift Ring', enabled: true, x: 0, y: 2.3, z: 0 },
      { id: 'kh_5', type: 'anim_rotate', label: 'Tilt Spin', enabled: true, axis: 'x', speed: 42 },
      {
        id: 'kh_6',
        type: 'repeat',
        label: 'Helix Array (10)',
        enabled: true,
        count: 10,
        iteratorVar: 'i',
        children: [
          {
            id: 'kh_6a',
            type: 'shape',
            label: 'Helix Rib',
            enabled: true,
            shapeKind: 'arch_module',
            width: 1.15,
            height: 2.2,
            depth: 0.45,
            color: '#38bdf8',
            finish: 'anodized',
            name: 'Helix Rib',
          },
          {
            id: 'kh_6b',
            type: 'if_cond',
            label: 'Odd Brass Strut',
            enabled: true,
            condition: 'i % 2 == 1',
            children: [
              {
                id: 'kh_6b1',
                type: 'shape',
                label: 'Brass Truss',
                enabled: true,
                shapeKind: 'truss_column',
                width: 0.72,
                height: 2.8,
                depth: 0.72,
                color: '#f59e0b',
                finish: 'brushed_brass',
                name: 'Brass Truss',
              },
            ],
          },
          {
            id: 'kh_6c',
            type: 'move',
            label: 'Polar Spiral',
            enabled: true,
            x: 'cos(i * 0.628) * 3.4',
            y: 'i * 0.28',
            z: 'sin(i * 0.628) * 3.4',
          },
          { id: 'kh_6d', type: 'rotate', label: 'Face Outward', enabled: true, x: 0, y: '-i * 36', z: 0 },
          {
            id: 'kh_6e',
            type: 'anim_wave',
            label: 'Vertical Harmonic',
            enabled: true,
            axis: 'y',
            amplitude: 0.4,
            frequency: 1.8,
            phase: 'i * 0.55',
          },
        ],
      },
    ],
  },
  {
    id: 'geometric_solids',
    name: 'Regular Solids & Equations Lab',
    description: 'Hollow shells, parametric 3D curves & arbitrary line rotations',
    accentColor: '#f59e0b',
    badge: 'Analytical Math',
    blocks: [
      {
        id: 'gs_1',
        type: 'shape',
        label: 'Hollow Shell Core',
        enabled: true,
        shapeKind: 'hollow_sphere',
        width: 2.7,
        height: 2.7,
        depth: 2.7,
        shapeParams: { outerRadius: 1.35, innerRadius: 0.85, radialSegments: 36 },
        color: '#38bdf8',
        finish: 'frosted_glass',
        name: 'Hollow Shell Core',
      },
      { id: 'gs_2', type: 'move', label: 'Elevate Core', enabled: true, x: 0, y: 1.35, z: 0 },
      { id: 'gs_3', type: 'anim_rotate', label: 'Rotate Shell', enabled: true, axis: 'y', speed: 20 },
      {
        id: 'gs_4',
        type: 'shape',
        label: 'Lissajous Curve 3D',
        enabled: true,
        shapeKind: 'equation_shape',
        width: 4.5,
        height: 2.6,
        depth: 4.5,
        shapeParams: {
          equationMode: 'parametric_3d',
          eqX: '2.2 * cos(t)',
          eqY: '1.4 + 0.5 * sin(2 * t)',
          eqZ: '2.2 * sin(t)',
          eqTMin: 0,
          eqTMax: 6.283,
          eqSteps: 72,
          eqTubeRadius: 0.08,
          eqClosed: true,
        },
        color: '#f59e0b',
        finish: 'brushed_brass',
        name: 'Lissajous Curve 3D',
      },
      {
        id: 'gs_5',
        type: 'repeat',
        label: 'Satellite Ring (4)',
        enabled: true,
        count: 4,
        iteratorVar: 'i',
        children: [
          {
            id: 'gs_5a',
            type: 'shape',
            label: 'Satellite Cube',
            enabled: true,
            shapeKind: 'cube',
            width: 0.9,
            height: 0.9,
            depth: 0.9,
            color: '#34d399',
            finish: 'anodized',
            name: 'Satellite Cube',
          },
          { id: 'gs_5b', type: 'move', label: 'Offset Radius', enabled: true, x: 3.2, y: 0.95, z: 0 },
          {
            id: 'gs_5c',
            type: 'rotate_line',
            label: 'Ring Placement',
            enabled: true,
            linePoint: [0, 1.35, 0],
            lineDirection: [0, 1, 0],
            lineAngleDeg: 'i * 90',
          },
          {
            id: 'gs_5d',
            type: 'rotate_line',
            label: 'Diagonal Tilt',
            enabled: true,
            linePoint: [3.2, 1.35, 0],
            lineDirection: [1, 1, 0],
            lineAngleDeg: 35,
          },
        ],
      },
    ],
  },
  {
    id: 'orbital_astrolabe',
    name: 'Orbital Gyroscope Astrolabe',
    description: 'Multi-axis rotating rings surrounding a luminous geodesic sun',
    accentColor: '#a78bfa',
    badge: 'Gyroscope Physics',
    blocks: [
      {
        id: 'oa_1',
        type: 'shape',
        label: 'Geodesic Sun',
        enabled: true,
        shapeKind: 'geodesic_sphere',
        width: 1.9,
        height: 1.9,
        depth: 1.9,
        color: '#f59e0b',
        finish: 'brushed_brass',
        name: 'Geodesic Sun',
      },
      { id: 'oa_2', type: 'move', label: 'Center Elevation', enabled: true, x: 0, y: 2.2, z: 0 },
      { id: 'oa_3', type: 'anim_pulse', label: 'Solar Pulse', enabled: true, minScale: 0.9, maxScale: 1.14, speed: 2.2 },
      {
        id: 'oa_4',
        type: 'repeat',
        label: 'Nested Gimbals (4)',
        enabled: true,
        count: 4,
        iteratorVar: 'i',
        children: [
          {
            id: 'oa_4a',
            type: 'shape',
            label: 'Gimbal Ring',
            enabled: true,
            shapeKind: 'kinetic_ring',
            width: '2.8 + i * 1.15',
            height: 0.28,
            depth: '2.8 + i * 1.15',
            color: '#38bdf8',
            finish: 'anodized',
            name: 'Gimbal Ring',
          },
          { id: 'oa_4b', type: 'move', label: 'Elevate Ring', enabled: true, x: 0, y: 2.2, z: 0 },
          { id: 'oa_4c', type: 'rotate', label: 'Precess Tilt', enabled: true, x: 'i * 35', y: 'i * 22', z: 'i * 15' },
          { id: 'oa_4d', type: 'anim_rotate', label: 'Gimbal Spin', enabled: true, axis: 'y', speed: '18 + i * 11' },
        ],
      },
      {
        id: 'oa_5',
        type: 'repeat',
        label: 'Orbital Nodes (6)',
        enabled: true,
        count: 6,
        iteratorVar: 'j',
        children: [
          {
            id: 'oa_5a',
            type: 'shape',
            label: 'Satellite Node',
            enabled: true,
            shapeKind: 'crystal_prism',
            width: 0.65,
            height: 1.15,
            depth: 0.65,
            color: '#34d399',
            finish: 'frosted_glass',
            name: 'Satellite Node',
          },
          { id: 'oa_5b', type: 'move', label: 'Orbit Plane Height', enabled: true, x: 0, y: 2.2, z: 0 },
          {
            id: 'oa_5c',
            type: 'anim_orbit',
            label: 'Kepler Orbit',
            enabled: true,
            radius: 3.6,
            speed: 0.85,
            plane: 'xz',
            phase: 'j * 1.047',
          },
        ],
      },
    ],
  },
  {
    id: 'harmonic_lattice',
    name: 'Harmonic Wave Lattice',
    description: 'Nested 4×4 matrix of stepped towers with phase-shifted sinusoidal ripples',
    accentColor: '#34d399',
    badge: 'Wave Matrix',
    blocks: [
      {
        id: 'hl_1',
        type: 'repeat',
        label: 'Row I (4)',
        enabled: true,
        count: 4,
        iteratorVar: 'i',
        children: [
          {
            id: 'hl_1a',
            type: 'repeat',
            label: 'Col J (4)',
            enabled: true,
            count: 4,
            iteratorVar: 'j',
            children: [
              {
                id: 'hl_1a1',
                type: 'shape',
                label: 'Stepped Column',
                enabled: true,
                shapeKind: 'stepped_tower',
                width: 0.9,
                height: 1.6,
                depth: 0.9,
                color: '#38bdf8',
                finish: 'matte_ceramic',
                name: 'Stepped Column',
              },
              {
                id: 'hl_1a2',
                type: 'if_cond',
                label: 'Checkerboard Hex',
                enabled: true,
                condition: '(i + j) % 2 == 0',
                children: [
                  {
                    id: 'hl_1a2b',
                    type: 'shape',
                    label: 'Hex Node',
                    enabled: true,
                    shapeKind: 'extruded_hex',
                    width: 0.95,
                    height: 1.3,
                    depth: 0.95,
                    color: '#f59e0b',
                    finish: 'anodized',
                    name: 'Hex Node',
                  },
                ],
              },
              {
                id: 'hl_1a3',
                type: 'move',
                label: 'Lattice Grid',
                enabled: true,
                x: '(i - 1.5) * 1.65',
                y: 0,
                z: '(j - 1.5) * 1.65',
              },
              {
                id: 'hl_1a4',
                type: 'anim_wave',
                label: 'Ripple Phase',
                enabled: true,
                axis: 'y',
                amplitude: 0.75,
                frequency: 2.0,
                phase: '(i + j) * 0.65',
              },
            ],
          },
        ],
      },
    ],
  },
];
