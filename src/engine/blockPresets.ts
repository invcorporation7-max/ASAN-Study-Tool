import { BlockNode, BlockType } from '../types/studio';

let blockCounter = 100;

export function nextBlockId(prefix = 'blk'): string {
  blockCounter += 1;
  return `${prefix}_${blockCounter}_${Math.random().toString(36).slice(2, 5)}`;
}

export function createDefaultBlock(type: BlockType): BlockNode {
  const id = nextBlockId(type);
  switch (type) {
    case 'shape':
      return {
        id,
        type: 'shape',
        enabled: true,
        shapeKind: 'cylinder',
        label: 'Cylinder',
        color: '#38bdf8',
        finish: 'anodized',
        radius: '0.7',
        height: '1.8',
        width: '1.2',
        depth: '1.2',
      };
    case 'move':
      return { id, type: 'move', enabled: true, x: '0', y: '0.5', z: '0' };
    case 'rotate':
      return { id, type: 'rotate', enabled: true, x: '0', y: '30', z: '0' };
    case 'rotate_line':
      return {
        id,
        type: 'rotate_line',
        enabled: true,
        linePx: '0',
        linePy: '0',
        linePz: '0',
        lineDx: '1',
        lineDy: '1',
        lineDz: '0',
        lineAngle: '35',
      };
    case 'scale':
      return { id, type: 'scale', enabled: true, x: '1', y: '1', z: '1' };
    case 'repeat':
      return { id, type: 'repeat', enabled: true, count: '6', varName: 'i', children: [] };
    case 'if_cond':
      return { id, type: 'if_cond', enabled: true, condition: 'i % 2 == 0', children: [] };
    case 'set_var':
      return { id, type: 'set_var', enabled: true, varName: 'r', expr: 'i * 0.45' };
    case 'anim_rotate':
      return { id, type: 'anim_rotate', enabled: true, axis: 'y', speed: '35', phase: '0' };
    case 'anim_wave':
      return {
        id,
        type: 'anim_wave',
        enabled: true,
        axis: 'y',
        amplitude: '0.4',
        frequency: '1.4',
        phase: 'i * 0.5',
      };
    case 'anim_orbit':
      return {
        id,
        type: 'anim_orbit',
        enabled: true,
        plane: 'xz',
        radius: '2.6',
        speed: '0.8',
        phase: '0',
      };
    case 'anim_pulse':
      return {
        id,
        type: 'anim_pulse',
        enabled: true,
        minScale: '0.85',
        maxScale: '1.15',
        speed: '2.0',
        phase: '0',
      };
  }
}

export const STUDIO_PRESETS: { id: string; name: string; blocks: BlockNode[] }[] = [
  {
    id: 'kinetic_pavilion',
    name: 'Kinetic Orbital Pavilion',
    blocks: [
      {
        id: 'p1_core',
        type: 'shape',
        enabled: true,
        shapeKind: 'hollow_sphere',
        label: 'Central Shell',
        color: '#38bdf8',
        finish: 'anodized',
        radius: '1.15',
        innerRadius: '0.72',
      },
      {
        id: 'p1_core_spin',
        type: 'anim_rotate',
        enabled: true,
        axis: 'y',
        speed: '28',
        phase: '0',
      },
      {
        id: 'p1_loop',
        type: 'repeat',
        enabled: true,
        count: '6',
        varName: 'i',
        children: [
          {
            id: 'p1_col',
            type: 'shape',
            enabled: true,
            shapeKind: 'truss_column',
            label: 'Pylon',
            color: '#f59e0b',
            finish: 'brushed_brass',
            width: '0.55',
            height: '2.1',
            depth: '0.55',
          },
          {
            id: 'p1_mv',
            type: 'move',
            enabled: true,
            x: '2.8 * cos(i * pi / 3)',
            y: '0',
            z: '2.8 * sin(i * pi / 3)',
          },
          {
            id: 'p1_wave',
            type: 'anim_wave',
            enabled: true,
            axis: 'y',
            amplitude: '0.45',
            frequency: '1.3',
            phase: 'i * 0.9',
          },
        ],
      },
    ],
  },
  {
    id: 'projectile_helix',
    name: 'Helix & Cylindrical Printer Stack',
    blocks: [
      {
        id: 'p2_base',
        type: 'shape',
        enabled: true,
        shapeKind: 'hollow_cylinder',
        label: 'Hollow Cylinder',
        color: '#22d3ee',
        finish: 'anodized',
        radius: '1.1',
        innerRadius: '0.68',
        height: '2.2',
      },
      {
        id: 'p2_loop',
        type: 'repeat',
        enabled: true,
        count: '8',
        varName: 'i',
        children: [
          {
            id: 'p2_sat',
            type: 'shape',
            enabled: true,
            shapeKind: 'sphere',
            label: 'Node Sphere',
            color: '#a78bfa',
            finish: 'matte_ceramic',
            radius: '0.32',
          },
          {
            id: 'p2_mv',
            type: 'move',
            enabled: true,
            x: '2.4 * cos(i * 0.785)',
            y: 'i * 0.32',
            z: '2.4 * sin(i * 0.785)',
          },
          {
            id: 'p2_orb',
            type: 'anim_orbit',
            enabled: true,
            plane: 'xz',
            radius: '0.65',
            speed: '1.4',
            phase: 'i * 0.7',
          },
        ],
      },
    ],
  },
  {
    id: 'equation_lab',
    name: 'Parabolic & Lissajous Curve Lab',
    blocks: [
      {
        id: 'p3_eq',
        type: 'shape',
        enabled: true,
        shapeKind: 'equation_shape',
        label: 'Parabola + Line',
        color: '#34d399',
        finish: 'anodized',
        equationMode: 'explicit_2d',
        equationsText: 'y = 0.45 * x^2 - 0.8\ny = 1.2',
        tMin: '-2.2',
        tMax: '2.2',
      },
      {
        id: 'p3_ring',
        type: 'shape',
        enabled: true,
        shapeKind: 'torus',
        label: 'Gyro Torus',
        color: '#f59e0b',
        finish: 'brushed_brass',
        radius: '1.4',
        tubeRadius: '0.24',
        useInlinePose: true,
        posX: '0',
        posY: '1.4',
        posZ: '0',
        linePx: '0',
        linePy: '1.4',
        linePz: '0',
        lineDx: '1',
        lineDy: '1',
        lineDz: '0',
        lineAngle: '35',
      },
      {
        id: 'p3_rot',
        type: 'anim_rotate',
        enabled: true,
        axis: 'x',
        speed: '24',
        phase: '0',
      },
    ],
  },
];
