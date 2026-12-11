import React from 'react';
import type { BoardConnector, BoardElement, ShapeElement } from './types';

export interface ShapePresetDef {
  id: string;
  title: string;
  category: ShapeElement['category'];
  examTag: string;
  defaultWidth: number;
  defaultHeight: number;
  lockSquare?: boolean;
  defaultLabels: Record<string, string>;
  defaultDimensions: Record<string, string>;
  defaultParams: Record<string, number>;
  controls?: {
    key: string;
    label: string;
    min: number;
    max: number;
    step: number;
    unit?: string;
    isToggle?: boolean;
  }[];
  ports?: { id: string; label: string; normX: number; normY: number }[];
}

export const LAB_PRESETS: ShapePresetDef[] = [
  // --- 1. 2D GEOMETRY (12) ---
  { id: '2d-circle', title: 'Circle (Radius & Chord)', category: '2D', examTag: 'ISC · CBSE', defaultWidth: 160, defaultHeight: 160, defaultLabels: { c: 'O', r: 'r' }, defaultDimensions: { R: '5 cm' }, defaultParams: {} },
  { id: '2d-right-tri', title: 'Right Triangle (90°)', category: '2D', examTag: 'ICSE · JEE', defaultWidth: 170, defaultHeight: 140, defaultLabels: { a: 'A', b: 'B', c: 'C' }, defaultDimensions: { θ: '90°' }, defaultParams: {} },
  { id: '2d-eq-tri', title: 'Equilateral Triangle', category: '2D', examTag: 'ISC · CBSE', defaultWidth: 160, defaultHeight: 145, defaultLabels: { side: 'a' }, defaultDimensions: { '∠': '60°' }, defaultParams: {} },
  { id: '2d-rect', title: 'Rectangle / Square', category: '2D', examTag: 'ICSE · CBSE', defaultWidth: 180, defaultHeight: 120, defaultLabels: { l: 'l', b: 'b' }, defaultDimensions: { area: 'l×b' }, defaultParams: {} },
  { id: '2d-parallelogram', title: 'Parallelogram', category: '2D', examTag: 'CBSE · JEE', defaultWidth: 190, defaultHeight: 120, defaultLabels: { b: 'b', h: 'h' }, defaultDimensions: { A: 'b·h' }, defaultParams: {} },
  { id: '2d-trapezium', title: 'Trapezium', category: '2D', examTag: 'ICSE · CBSE', defaultWidth: 180, defaultHeight: 120, defaultLabels: { a: 'a', b: 'b' }, defaultDimensions: { h: 'h' }, defaultParams: {} },
  { id: '2d-hexagon', title: 'Regular Hexagon', category: '2D', examTag: 'JEE · ISC', defaultWidth: 160, defaultHeight: 150, defaultLabels: { s: 'a' }, defaultDimensions: { int: '120°' }, defaultParams: {} },
  { id: '2d-pentagon', title: 'Regular Pentagon', category: '2D', examTag: 'CBSE', defaultWidth: 160, defaultHeight: 155, defaultLabels: { s: 'a' }, defaultDimensions: { int: '108°' }, defaultParams: {} },
  { id: '2d-ellipse', title: 'Ellipse (Conic Section)', category: '2D', examTag: 'ISC · JEE', defaultWidth: 200, defaultHeight: 130, defaultLabels: { f1: 'S₁', f2: 'S₂' }, defaultDimensions: { eq: 'x²/a²+y²/b²=1' }, defaultParams: { ecc: 70 }, controls: [{ key: 'ecc', label: 'Semi-Minor Ratio', min: 30, max: 95, step: 5, unit: '%' }] },
  { id: '2d-parabola', title: 'Parabola (y² = 4ax)', category: '2D', examTag: 'ISC · JEE', defaultWidth: 180, defaultHeight: 150, defaultLabels: { f: 'S(a,0)' }, defaultDimensions: { lr: '4a' }, defaultParams: {} },
  { id: '2d-hyperbola', title: 'Hyperbola & Asymptotes', category: '2D', examTag: 'JEE Main', defaultWidth: 190, defaultHeight: 150, defaultLabels: { f1: 'S₁', f2: 'S₂' }, defaultDimensions: { e: 'e > 1' }, defaultParams: {} },
  { id: '2d-argand', title: 'Argand Plane / Vector', category: '2D', examTag: 'ISC · JEE', defaultWidth: 180, defaultHeight: 150, defaultLabels: { z: 'z = x+iy' }, defaultDimensions: { r: '|z|, θ' }, defaultParams: { angle: 35 }, controls: [{ key: 'angle', label: 'Vector Arg θ', min: 10, max: 80, step: 5, unit: '°' }] },

  // --- 2. 3D SOLIDS & CRYSTALS (13) ---
  { id: '3d-cube', title: 'Cube (3D)', category: '3D', examTag: 'ISC · JEE', defaultWidth: 155, defaultHeight: 155, defaultLabels: { a: 'a' }, defaultDimensions: { V: 'a³' }, defaultParams: {} },
  { id: '3d-cuboid', title: 'Cuboid (Rectangular Prism)', category: '3D', examTag: 'CBSE · ICSE', defaultWidth: 190, defaultHeight: 145, defaultLabels: { l: 'l', b: 'b', h: 'h' }, defaultDimensions: { V: 'lbh' }, defaultParams: {} },
  { id: '3d-cylinder', title: 'Right Circular Cylinder', category: '3D', examTag: 'ISC · JEE', defaultWidth: 140, defaultHeight: 180, defaultLabels: { r: 'r', h: 'h' }, defaultDimensions: { V: 'πr²h' }, defaultParams: {} },
  { id: '3d-cone', title: 'Right Circular Cone', category: '3D', examTag: 'CBSE · JEE', defaultWidth: 150, defaultHeight: 180, defaultLabels: { r: 'r', h: 'h', l: 'l' }, defaultDimensions: { V: '⅓πr²h' }, defaultParams: {} },
  { id: '3d-frustum', title: 'Frustum of Cone', category: '3D', examTag: 'CBSE · JEE', defaultWidth: 160, defaultHeight: 165, defaultLabels: { R: 'R', r: 'r' }, defaultDimensions: { h: 'h' }, defaultParams: {} },
  { id: '3d-sphere', title: 'Sphere (3D)', category: '3D', examTag: 'ISC · JEE', defaultWidth: 160, defaultHeight: 160, defaultLabels: { r: 'R' }, defaultDimensions: { V: '⁴⁄₃πR³' }, defaultParams: {} },
  { id: '3d-hemisphere', title: 'Hemisphere (3D)', category: '3D', examTag: 'ICSE · CBSE', defaultWidth: 170, defaultHeight: 130, defaultLabels: { r: 'r' }, defaultDimensions: { V: '⅔πr³' }, defaultParams: {} },
  { id: '3d-tri-prism', title: 'Triangular Prism (3D)', category: '3D', examTag: 'ISC · CBSE', defaultWidth: 185, defaultHeight: 145, defaultLabels: { A: '60°' }, defaultDimensions: { l: 'L' }, defaultParams: {} },
  { id: '3d-sq-pyramid', title: 'Square Pyramid', category: '3D', examTag: 'JEE', defaultWidth: 165, defaultHeight: 175, defaultLabels: { b: 'a', h: 'h' }, defaultDimensions: { V: '⅓a²h' }, defaultParams: {} },
  { id: '3d-tetrahedron', title: 'Regular Tetrahedron', category: '3D', examTag: 'JEE Chem', defaultWidth: 160, defaultHeight: 165, defaultLabels: { a: '109.5°' }, defaultDimensions: { sp3: 'CH₄' }, defaultParams: {} },
  { id: '3d-octahedron', title: 'Regular Octahedron', category: '3D', examTag: 'JEE Chem', defaultWidth: 165, defaultHeight: 165, defaultLabels: { s: '90°' }, defaultDimensions: { sp3d2: 'SF₆' }, defaultParams: {} },
  { id: '3d-bcc', title: 'BCC Unit Cell (Crystal)', category: '3D', examTag: 'ISC · NEET · JEE', defaultWidth: 165, defaultHeight: 165, defaultLabels: { Z: 'Z=2' }, defaultDimensions: { pack: '68%' }, defaultParams: {} },
  { id: '3d-fcc', title: 'FCC Unit Cell (Crystal)', category: '3D', examTag: 'ISC · NEET · JEE', defaultWidth: 165, defaultHeight: 165, defaultLabels: { Z: 'Z=4' }, defaultDimensions: { pack: '74%' }, defaultParams: {} },

  // --- 3. PHYSICS SETUPS (11) ---
  {
    id: 'phy-convex-lens',
    title: 'Convex Lens Ray Diagram',
    category: 'Physics',
    examTag: 'ISC · JEE · NEET',
    defaultWidth: 340,
    defaultHeight: 195,
    defaultLabels: { O: 'O', F1: 'F₁', F2: 'F₂', obj: 'AB', img: "A'B'" },
    defaultDimensions: { formula: '1/f = 1/v - 1/u' },
    defaultParams: { lensOffset: 0, focalLen: 55, objDist: 95, objHeight: 36 },
    controls: [
      { key: 'lensOffset', label: 'Lens Position', min: -60, max: 60, step: 2, unit: 'px' },
      { key: 'focalLen', label: 'Focal Length f', min: 30, max: 90, step: 2, unit: 'px' },
      { key: 'objDist', label: 'Object Dist |u|', min: 25, max: 140, step: 2, unit: 'px' },
      { key: 'objHeight', label: 'Object Size (h₀)', min: 16, max: 52, step: 2, unit: 'px' },
    ],
  },
  {
    id: 'phy-concave-lens',
    title: 'Concave Lens Ray Diagram',
    category: 'Physics',
    examTag: 'ISC · CBSE',
    defaultWidth: 340,
    defaultHeight: 195,
    defaultLabels: { O: 'O', F1: 'F₁', F2: 'F₂', img: 'Virtual Image' },
    defaultDimensions: { f: '-20 cm' },
    defaultParams: { lensOffset: 0, focalLen: 50, objDist: 85, objHeight: 36 },
    controls: [
      { key: 'lensOffset', label: 'Lens Position', min: -60, max: 60, step: 2, unit: 'px' },
      { key: 'focalLen', label: 'Focal Length |f|', min: 30, max: 90, step: 2, unit: 'px' },
      { key: 'objDist', label: 'Object Distance |u|', min: 20, max: 140, step: 2, unit: 'px' },
      { key: 'objHeight', label: 'Object Size (h₀)', min: 16, max: 54, step: 2, unit: 'px' },
    ],
  },
  {
    id: 'phy-concave-mirror',
    title: 'Concave Mirror Ray Diagram',
    category: 'Physics',
    examTag: 'ISC · JEE · NEET',
    defaultWidth: 300,
    defaultHeight: 170,
    defaultLabels: { P: 'P', F: 'F', C: 'C' },
    defaultDimensions: { formula: '1/f = 1/v + 1/u' },
    defaultParams: { focalLen: 55, objDist: 95 },
    controls: [
      { key: 'focalLen', label: 'Focal Length f', min: 30, max: 85, step: 2 },
      { key: 'objDist', label: 'Object Dist |u|', min: 25, max: 145, step: 2 },
    ],
  },
  { id: 'phy-convex-mirror', title: 'Convex Mirror (Diverging)', category: 'Physics', examTag: 'CBSE · NEET', defaultWidth: 280, defaultHeight: 160, defaultLabels: { F: 'F', C: 'C' }, defaultDimensions: { img: 'Diminished' }, defaultParams: {} },
  {
    id: 'phy-prism',
    title: 'Glass Prism Refraction',
    category: 'Physics',
    examTag: 'ISC · JEE',
    defaultWidth: 260,
    defaultHeight: 200,
    defaultLabels: { A: 'A', delta: 'δ' },
    defaultDimensions: { law: 'Snell Law' },
    defaultParams: { apexAngle: 60, incidenceDeg: 45, muX100: 150 },
    controls: [
      { key: 'apexAngle', label: 'Prism Angle A', min: 30, max: 75, step: 1, unit: '°' },
      { key: 'incidenceDeg', label: 'Incidence i', min: 15, max: 75, step: 1, unit: '°' },
      { key: 'muX100', label: 'Refractive μ×100', min: 120, max: 190, step: 2 },
    ],
  },
  { id: 'phy-ydse', title: "Young's Double Slit (YDSE)", category: 'Physics', examTag: 'JEE · NEET', defaultWidth: 280, defaultHeight: 170, defaultLabels: { d: 'd', D: 'D' }, defaultDimensions: { beta: 'β=λD/d' }, defaultParams: { slitD: 40 }, controls: [{ key: 'slitD', label: 'Slit Gap d', min: 20, max: 65, step: 5 }] },
  { id: 'phy-wheatstone', title: 'Wheatstone Bridge Circuit', category: 'Physics', examTag: 'ISC · JEE', defaultWidth: 220, defaultHeight: 190, defaultLabels: { P: 'P', Q: 'Q', R: 'R', S: 'S' }, defaultDimensions: { cond: 'P/Q = R/S' }, defaultParams: { rP: 10, rQ: 10, rR: 20, rS: 20 }, controls: [{ key: 'rP', label: 'P (Ω)', min: 5, max: 50, step: 5 }, { key: 'rQ', label: 'Q (Ω)', min: 5, max: 50, step: 5 }] },
  { id: 'phy-lcr', title: 'Series LCR AC Circuit', category: 'Physics', examTag: 'ISC · JEE', defaultWidth: 260, defaultHeight: 140, defaultLabels: { L: 'L', C: 'C', R: 'R' }, defaultDimensions: { f0: '1/2π√LC' }, defaultParams: {} },
  { id: 'phy-incline-fbd', title: 'Inclined Plane & Pulley FBD', category: 'Physics', examTag: 'JEE · NEET', defaultWidth: 240, defaultHeight: 170, defaultLabels: { N: 'N', mg: 'mg', f: 'f' }, defaultDimensions: { θ: 'θ' }, defaultParams: { angle: 32 }, controls: [{ key: 'angle', label: 'Incline θ', min: 15, max: 60, step: 1, unit: '°' }] },
  { id: 'phy-solenoid', title: 'Solenoid & Magnetic Field', category: 'Physics', examTag: 'ISC · JEE', defaultWidth: 240, defaultHeight: 140, defaultLabels: { B: 'B = μ₀nI' }, defaultDimensions: { N: 'Turns' }, defaultParams: {} },
  { id: 'phy-pn-diode', title: 'P-N Junction Diode / Transistor', category: 'Physics', examTag: 'CBSE · NEET', defaultWidth: 220, defaultHeight: 140, defaultLabels: { P: 'P', N: 'N' }, defaultDimensions: { Vb: '0.7V' }, defaultParams: {} },

  // --- 4. MODULAR PULLEY & MECHANICS PARTS (6) ---
  {
    id: 'mech-pulley',
    title: 'Pulley Wheel (Frictionless)',
    category: 'Pulley/Mech',
    examTag: 'JEE · Physics',
    defaultWidth: 96,
    defaultHeight: 96,
    lockSquare: true,
    defaultLabels: { T: 'P' },
    defaultDimensions: { R: 'r' },
    defaultParams: { radiusPct: 38, mountType: 1 },
    controls: [
      { key: 'radiusPct', label: 'Wheel Radius', min: 26, max: 44, step: 2, unit: '%' },
      { key: 'mountType', label: 'Fixed Mount (1=Fixed, 0=Movable)', min: 0, max: 1, step: 1, isToggle: true },
    ],
    ports: [
      { id: 'left', label: 'Left Rim', normX: 0.12, normY: 0.5 },
      { id: 'right', label: 'Right Rim', normX: 0.88, normY: 0.5 },
      { id: 'top', label: 'Top Rim', normX: 0.5, normY: 0.12 },
      { id: 'bottom', label: 'Bottom Hook', normX: 0.5, normY: 0.88 },
      { id: 'center', label: 'Axle', normX: 0.5, normY: 0.5 },
    ],
  },
  {
    id: 'mech-string',
    title: 'String / Rope (Tension T)',
    category: 'Pulley/Mech',
    examTag: 'JEE · Mechanics',
    defaultWidth: 20,
    defaultHeight: 120,
    defaultLabels: { T: 'T' },
    defaultDimensions: { L: 'L' },
    defaultParams: {},
    ports: [
      { id: 'start', label: 'Top End', normX: 0.5, normY: 0.04 },
      { id: 'end', label: 'Bottom End', normX: 0.5, normY: 0.96 },
    ],
  },
  {
    id: 'mech-weight',
    title: 'Mass / Weight Block (m)',
    category: 'Pulley/Mech',
    examTag: 'JEE · NEET',
    defaultWidth: 88,
    defaultHeight: 88,
    defaultLabels: { m: 'm' },
    defaultDimensions: { kg: '5 kg' },
    defaultParams: { massKg: 5, hasHook: 1 },
    controls: [
      { key: 'massKg', label: 'Mass m', min: 1, max: 50, step: 1, unit: 'kg' },
      { key: 'hasHook', label: 'Top Hook', min: 0, max: 1, step: 1, isToggle: true },
    ],
    ports: [
      { id: 'top', label: 'Top Hook', normX: 0.5, normY: 0.06 },
      { id: 'bottom', label: 'Bottom Hook', normX: 0.5, normY: 0.96 },
    ],
  },
  {
    id: 'mech-wedge',
    title: 'Inclined Wedge (θ)',
    category: 'Pulley/Mech',
    examTag: 'JEE · Mechanics',
    defaultWidth: 190,
    defaultHeight: 130,
    defaultLabels: { theta: 'θ' },
    defaultDimensions: { angle: '30°' },
    defaultParams: { angleDeg: 35, flip: 0 },
    controls: [
      { key: 'angleDeg', label: 'Slope Angle θ', min: 15, max: 65, step: 1, unit: '°' },
      { key: 'flip', label: 'Flip Slope Left/Right', min: 0, max: 1, step: 1, isToggle: true },
    ],
    ports: [
      { id: 'apex', label: 'Apex', normX: 0.1, normY: 0.14 },
      { id: 'slope', label: 'Slope Mid', normX: 0.5, normY: 0.52 },
      { id: 'base', label: 'Base Right', normX: 0.92, normY: 0.9 },
    ],
  },
  {
    id: 'mech-rod',
    title: 'Rigid Rod / Beam & Pivot',
    category: 'Pulley/Mech',
    examTag: 'JEE · Torque',
    defaultWidth: 210,
    defaultHeight: 70,
    defaultLabels: { L: 'L, M' },
    defaultDimensions: { pivot: 'O' },
    defaultParams: { pivotPct: 50, thickness: 12 },
    controls: [
      { key: 'pivotPct', label: 'Pivot Position', min: 15, max: 85, step: 5, unit: '%' },
      { key: 'thickness', label: 'Beam Thickness', min: 6, max: 20, step: 2, unit: 'px' },
    ],
    ports: [
      { id: 'left', label: 'Left End', normX: 0.05, normY: 0.45 },
      { id: 'pivot', label: 'Pivot', normX: 0.5, normY: 0.5 },
      { id: 'right', label: 'Right End', normX: 0.95, normY: 0.45 },
    ],
  },
  {
    id: 'mech-spring',
    title: 'Helical Spring (k)',
    category: 'Pulley/Mech',
    examTag: 'JEE · SHM',
    defaultWidth: 58,
    defaultHeight: 140,
    defaultLabels: { k: 'k' },
    defaultDimensions: { F: '-kx' },
    defaultParams: { coils: 7, coilWidth: 50 },
    controls: [
      { key: 'coils', label: 'Coils Count', min: 4, max: 12, step: 1 },
      { key: 'coilWidth', label: 'Coil Width', min: 25, max: 85, step: 5, unit: '%' },
    ],
    ports: [
      { id: 'start', label: 'Top End', normX: 0.5, normY: 0.04 },
      { id: 'end', label: 'Bottom End', normX: 0.5, normY: 0.96 },
    ],
  },

  // --- 5. MODULAR CIRCUIT & MAGNETISM PARTS (12) ---
  {
    id: 'cir-galv',
    title: 'Galvanometer (G)',
    category: 'Circuits',
    examTag: 'ISC · CBSE',
    defaultWidth: 100,
    defaultHeight: 84,
    defaultLabels: { g: 'G' },
    defaultDimensions: { defl: '0°' },
    defaultParams: { deflection: 0 },
    controls: [{ key: 'deflection', label: 'Needle Deflection', min: -45, max: 45, step: 1, unit: '°' }],
    ports: [
      { id: 'left', label: 'Left Lead', normX: 0.06, normY: 0.5 },
      { id: 'right', label: 'Right Lead', normX: 0.94, normY: 0.5 },
    ],
  },
  {
    id: 'cir-voltmeter',
    title: 'Voltmeter (V)',
    category: 'Circuits',
    examTag: 'ISC · CBSE',
    defaultWidth: 100,
    defaultHeight: 84,
    defaultLabels: { v: 'V' },
    defaultDimensions: { V: '5.0V' },
    defaultParams: { deflection: 18 },
    controls: [{ key: 'deflection', label: 'Reading Angle', min: -45, max: 45, step: 1, unit: '°' }],
    ports: [
      { id: 'left', label: '+', normX: 0.06, normY: 0.5 },
      { id: 'right', label: '-', normX: 0.94, normY: 0.5 },
    ],
  },
  {
    id: 'cir-ammeter',
    title: 'Ammeter (A)',
    category: 'Circuits',
    examTag: 'ISC · CBSE',
    defaultWidth: 100,
    defaultHeight: 84,
    defaultLabels: { a: 'A' },
    defaultDimensions: { I: '1.2A' },
    defaultParams: { deflection: 22 },
    controls: [{ key: 'deflection', label: 'Current Angle', min: -45, max: 45, step: 1, unit: '°' }],
    ports: [
      { id: 'left', label: '+', normX: 0.06, normY: 0.5 },
      { id: 'right', label: '-', normX: 0.94, normY: 0.5 },
    ],
  },
  {
    id: 'cir-resistor',
    title: 'Resistor (R)',
    category: 'Circuits',
    examTag: 'ISC · JEE',
    defaultWidth: 130,
    defaultHeight: 60,
    defaultLabels: { R: 'R' },
    defaultDimensions: { ohm: '10 Ω' },
    defaultParams: { peaks: 6 },
    controls: [{ key: 'peaks', label: 'Zigzag Peaks', min: 3, max: 10, step: 1 }],
    ports: [
      { id: 'left', label: 'Left Lead', normX: 0.04, normY: 0.5 },
      { id: 'right', label: 'Right Lead', normX: 0.96, normY: 0.5 },
    ],
  },
  {
    id: 'cir-switch',
    title: 'Toggle Switch (S)',
    category: 'Circuits',
    examTag: 'ISC · CBSE',
    defaultWidth: 120,
    defaultHeight: 64,
    defaultLabels: { s: 'S' },
    defaultDimensions: {},
    defaultParams: { closed: 0 },
    controls: [{ key: 'closed', label: 'Switch Closed', min: 0, max: 1, step: 1, isToggle: true }],
    ports: [
      { id: 'left', label: 'Left', normX: 0.06, normY: 0.65 },
      { id: 'right', label: 'Right', normX: 0.94, normY: 0.65 },
    ],
  },
  {
    id: 'cir-plug-key',
    title: 'Plug Key (K)',
    category: 'Circuits',
    examTag: 'CBSE · ISC',
    defaultWidth: 110,
    defaultHeight: 64,
    defaultLabels: { k: 'K' },
    defaultDimensions: {},
    defaultParams: { closed: 1 },
    controls: [{ key: 'closed', label: 'Key Plugged', min: 0, max: 1, step: 1, isToggle: true }],
    ports: [
      { id: 'left', label: 'Left', normX: 0.06, normY: 0.55 },
      { id: 'right', label: 'Right', normX: 0.94, normY: 0.55 },
    ],
  },
  {
    id: 'cir-battery',
    title: 'Battery (Multi-Cell)',
    category: 'Circuits',
    examTag: 'ISC · JEE',
    defaultWidth: 130,
    defaultHeight: 74,
    defaultLabels: { E: 'E' },
    defaultDimensions: { V: '6V' },
    defaultParams: { cells: 3 },
    controls: [{ key: 'cells', label: 'Cells Count', min: 2, max: 5, step: 1 }],
    ports: [
      { id: 'left', label: '+ Terminal', normX: 0.05, normY: 0.5 },
      { id: 'right', label: '- Terminal', normX: 0.95, normY: 0.5 },
    ],
  },
  {
    id: 'cir-cell',
    title: 'Electric Cell (E, r)',
    category: 'Circuits',
    examTag: 'ISC · CBSE',
    defaultWidth: 100,
    defaultHeight: 74,
    defaultLabels: { E: 'E, r' },
    defaultDimensions: { V: '1.5V' },
    defaultParams: {},
    ports: [
      { id: 'left', label: '+', normX: 0.06, normY: 0.5 },
      { id: 'right', label: '-', normX: 0.94, normY: 0.5 },
    ],
  },
  {
    id: 'cir-bulb',
    title: 'Light Bulb / Lamp',
    category: 'Circuits',
    examTag: 'CBSE · ICSE',
    defaultWidth: 96,
    defaultHeight: 96,
    defaultLabels: { b: 'L' },
    defaultDimensions: {},
    defaultParams: { lit: 1 },
    controls: [{ key: 'lit', label: 'Lamp Lit', min: 0, max: 1, step: 1, isToggle: true }],
    ports: [
      { id: 'left', label: 'Left Lead', normX: 0.08, normY: 0.72 },
      { id: 'right', label: 'Right Lead', normX: 0.92, normY: 0.72 },
    ],
  },
  {
    id: 'cir-rheostat',
    title: 'Rheostat (Variable R)',
    category: 'Circuits',
    examTag: 'ISC · Practical',
    defaultWidth: 150,
    defaultHeight: 82,
    defaultLabels: { rh: 'Rh' },
    defaultDimensions: {},
    defaultParams: { wiperPct: 50 },
    controls: [{ key: 'wiperPct', label: 'Jockey Position', min: 12, max: 88, step: 2, unit: '%' }],
    ports: [
      { id: 'left', label: 'Left End', normX: 0.06, normY: 0.65 },
      { id: 'right', label: 'Right End', normX: 0.94, normY: 0.65 },
      { id: 'wiper', label: 'Jockey Wiper', normX: 0.5, normY: 0.14 },
    ],
  },
  {
    id: 'cir-inductor',
    title: 'Inductor / Coil (L)',
    category: 'Circuits',
    examTag: 'JEE · ISC',
    defaultWidth: 135,
    defaultHeight: 68,
    defaultLabels: { L: 'L' },
    defaultDimensions: {},
    defaultParams: { loops: 4, ironCore: 1 },
    controls: [
      { key: 'loops', label: 'Loop Turns', min: 3, max: 7, step: 1 },
      { key: 'ironCore', label: 'Iron Core Bar', min: 0, max: 1, step: 1, isToggle: true },
    ],
    ports: [
      { id: 'left', label: 'Left', normX: 0.05, normY: 0.6 },
      { id: 'right', label: 'Right', normX: 0.95, normY: 0.6 },
    ],
  },
  {
    id: 'cir-magnet',
    title: 'Bar Magnet (N-S)',
    category: 'Circuits',
    examTag: 'ISC · CBSE',
    defaultWidth: 170,
    defaultHeight: 110,
    defaultLabels: { N: 'N', S: 'S' },
    defaultDimensions: {},
    defaultParams: { showField: 1 },
    controls: [{ key: 'showField', label: 'Field Lines', min: 0, max: 1, step: 1, isToggle: true }],
    ports: [
      { id: 'left', label: 'N Pole', normX: 0.12, normY: 0.5 },
      { id: 'right', label: 'S Pole', normX: 0.88, normY: 0.5 },
    ],
  },

  // --- 6. CHEMISTRY LAB APPARATUS & STRUCTURES (8) ---
  { id: 'chem-burette', title: 'Burette & Titration Setup', category: 'Chem Lab', examTag: 'ISC · CBSE Lab', defaultWidth: 160, defaultHeight: 240, defaultLabels: { tit: 'Titre' }, defaultDimensions: { vol: '24.5 mL' }, defaultParams: { buretteLvl: 65, flaskLvl: 45, tapOpen: 0 }, controls: [{ key: 'buretteLvl', label: 'Burette Level', min: 15, max: 90, step: 5, unit: '%' }, { key: 'flaskLvl', label: 'Flask Level', min: 20, max: 75, step: 5, unit: '%' }, { key: 'tapOpen', label: 'Stopcock Flow', min: 0, max: 1, step: 1, isToggle: true }] },
  { id: 'chem-conical', title: 'Conical Flask (Erlenmeyer)', category: 'Chem Lab', examTag: 'ISC · CBSE', defaultWidth: 120, defaultHeight: 150, defaultLabels: { sol: '250 mL' }, defaultDimensions: {}, defaultParams: { level: 45 }, controls: [{ key: 'level', label: 'Liquid Level', min: 10, max: 85, step: 5, unit: '%' }] },
  { id: 'chem-beaker', title: 'Graduated Beaker', category: 'Chem Lab', examTag: 'ICSE · CBSE', defaultWidth: 115, defaultHeight: 140, defaultLabels: { b: '100 mL' }, defaultDimensions: {}, defaultParams: { level: 55 }, controls: [{ key: 'level', label: 'Liquid Level', min: 10, max: 85, step: 5, unit: '%' }] },
  { id: 'chem-rb-burner', title: 'Round-Bottom Flask & Burner', category: 'Chem Lab', examTag: 'ISC · JEE', defaultWidth: 140, defaultHeight: 200, defaultLabels: { heat: 'Δ' }, defaultDimensions: {}, defaultParams: { level: 50, flame: 60 }, controls: [{ key: 'level', label: 'Liquid Level', min: 15, max: 80, step: 5, unit: '%' }, { key: 'flame', label: 'Burner Flame', min: 0, max: 100, step: 10, unit: '%' }] },
  { id: 'chem-distill', title: 'Distillation & Liebig Condenser', category: 'Chem Lab', examTag: 'ISC · CBSE', defaultWidth: 260, defaultHeight: 180, defaultLabels: { in: 'Water In', out: 'Out' }, defaultDimensions: {}, defaultParams: {} },
  { id: 'chem-galvanic', title: 'Daniel / Galvanic Cell', category: 'Chem Lab', examTag: 'ISC · JEE · NEET', defaultWidth: 230, defaultHeight: 165, defaultLabels: { anode: 'Zn (-)', cathode: 'Cu (+)' }, defaultDimensions: { E: '1.10 V' }, defaultParams: { level: 55 }, controls: [{ key: 'level', label: 'Electrolyte Level', min: 25, max: 80, step: 5, unit: '%' }] },
  { id: 'chem-benzene', title: 'Benzene Ring (Aromatic)', category: 'Chem Lab', examTag: 'Organic · JEE', defaultWidth: 130, defaultHeight: 140, defaultLabels: { c: 'C₆H₆' }, defaultDimensions: {}, defaultParams: {} },
  { id: 'chem-chair', title: 'Cyclohexane Chair Conformer', category: 'Chem Lab', examTag: 'JEE Organic', defaultWidth: 180, defaultHeight: 125, defaultLabels: { eq: 'eq', ax: 'ax' }, defaultDimensions: {}, defaultParams: {} },

  // --- 7. BIOLOGY (3) ---
  { id: 'bio-dna', title: 'DNA Double Helix Segment', category: 'Biology', examTag: 'NEET · ISC', defaultWidth: 150, defaultHeight: 220, defaultLabels: { bp: 'A=T · G≡C' }, defaultDimensions: { pitch: '3.4 nm' }, defaultParams: {} },
  { id: 'bio-neuron', title: 'Neuron (Nerve Cell)', category: 'Biology', examTag: 'NEET · ICSE', defaultWidth: 260, defaultHeight: 140, defaultLabels: { soma: 'Cyton', axon: 'Axon' }, defaultDimensions: {}, defaultParams: {} },
  { id: 'bio-plant-cell', title: 'Plant Cell Schematic', category: 'Biology', examTag: 'NEET · CBSE', defaultWidth: 185, defaultHeight: 165, defaultLabels: { vac: 'Vacuole', nuc: 'Nucleus' }, defaultDimensions: {}, defaultParams: {} },
];

export const PRESET_MAP: Record<string, ShapePresetDef> = Object.fromEntries(
  LAB_PRESETS.map((p) => [p.id, p])
);

export function getElementPortsWorld(
  el: BoardElement
): { id: string; label: string; x: number; y: number }[] {
  if (el.kind !== 'shape') return [];
  const def = PRESET_MAP[el.presetId];
  if (!def?.ports) return [];
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  const rad = ((el.rotation || 0) * Math.PI) / 180;
  return def.ports.map((port) => {
    let normX = port.normX;
    let normY = port.normY;
    if (el.presetId === 'cir-rheostat' && port.id === 'wiper') {
      normX = (el.params.wiperPct ?? 50) / 100;
    }
    if (el.presetId === 'mech-rod' && port.id === 'pivot') {
      normX = (el.params.pivotPct ?? 50) / 100;
    }
    if (el.presetId === 'mech-pulley') {
      const rNorm = Math.min(0.45, Math.max(0.24, (el.params.radiusPct ?? 38) / 100));
      if (port.id === 'left') normX = 0.5 - rNorm;
      if (port.id === 'right') normX = 0.5 + rNorm;
      if (port.id === 'top') normY = 0.5 - rNorm;
      if (port.id === 'bottom') normY = 0.5 + rNorm;
    }
    const lx = el.x + normX * el.width - cx;
    const ly = el.y + normY * el.height - cy;
    return {
      id: port.id,
      label: port.label,
      x: cx + lx * Math.cos(rad) - ly * Math.sin(rad),
      y: cy + lx * Math.sin(rad) + ly * Math.cos(rad),
    };
  });
}

export function computePhysicsReadout(el: ShapeElement): string | null {
  const p = el.params || {};
  if (el.presetId === 'phy-convex-lens') {
    const f = p.focalLen || 55;
    const u = -(p.objDist || 95);
    const denom = 1 / f + 1 / u;
    if (Math.abs(denom) < 1e-6) return `f=${f}, |u|=${-u} · Image at ∞`;
    const v = 1 / denom;
    const m = v / u;
    return `v = ${v.toFixed(1)} · m = ${m >= 0 ? `+${m.toFixed(2)}` : m.toFixed(2)}× · ${v > 0 ? 'Real & Inverted' : 'Virtual & Erect'}`;
  }
  if (el.presetId === 'phy-concave-lens') {
    const f = -(p.focalLen || 50);
    const u = -(p.objDist || 85);
    const v = 1 / (1 / f + 1 / u);
    const m = v / u;
    return `v = ${v.toFixed(1)}u · m = +${m.toFixed(2)}× · Virtual & Diminished`;
  }
  if (el.presetId === 'phy-concave-mirror') {
    const f = -(p.focalLen || 55);
    const u = -(p.objDist || 95);
    const denom = 1 / f - 1 / u;
    if (Math.abs(denom) < 1e-6) return `f=${-f}, |u|=${-u}: Image at ∞`;
    const v = 1 / denom;
    const m = -v / u;
    return `v = ${v.toFixed(1)} · m = ${m.toFixed(2)} (${v < 0 ? 'Real' : 'Virtual'})`;
  }
  if (el.presetId === 'phy-prism') {
    const A = p.apexAngle ?? 60;
    const i = p.incidenceDeg ?? 45;
    const mu = (p.muX100 ?? 150) / 100;
    const sinR1 = Math.sin((i * Math.PI) / 180) / mu;
    const r1 = (Math.asin(Math.min(1, sinR1)) * 180) / Math.PI;
    const r2 = A - r1;
    const sinE = mu * Math.sin((r2 * Math.PI) / 180);
    if (sinE > 1) return `A=${A}°, i=${i}°, μ=${mu.toFixed(2)} · r₁=${r1.toFixed(1)}°, r₂=${r2.toFixed(1)}° → Total Internal Reflection (TIR)`;
    const e = (Math.asin(sinE) * 180) / Math.PI;
    const delta = i + e - A;
    return `r₁=${r1.toFixed(1)}°, r₂=${r2.toFixed(1)}°, e=${e.toFixed(1)}°, δ=${delta.toFixed(1)}° (μ=${mu.toFixed(2)})`;
  }
  if (el.presetId === 'mech-pulley') {
    return `${(p.mountType ?? 1) === 1 ? 'Fixed Pulley (MA = 1)' : 'Movable Pulley (MA = 2)'} · Wheel ${Math.round(el.wheelAngle || 0)}°`;
  }
  if (el.presetId === 'cir-galv') {
    const d = p.deflection ?? 0;
    return d === 0 ? 'Balanced · Null Deflection (0°)' : `Needle Deflection: ${d > 0 ? `+${d}` : d}°`;
  }
  if (el.presetId === 'cir-switch' || el.presetId === 'cir-plug-key') {
    return (p.closed ?? 0) === 1 ? 'Circuit Closed (Conducting)' : 'Circuit Open (No Current)';
  }
  if (el.presetId === 'phy-wheatstone') {
    const balanced = (p.rP || 10) * (p.rS || 20) === (p.rQ || 10) * (p.rR || 20);
    return balanced ? 'Bridge Balanced (P·S = Q·R → Ig = 0)' : 'Unbalanced Bridge (Ig ≠ 0)';
  }
  return null;
}

// Inextensible string / movable pulley / V-H string constraint / wheel rotation live kinematics
export function solveLiveKinematics(params: {
  movedId: string;
  dx: number;
  dy: number;
  elements: BoardElement[];
  connectors: BoardConnector[];
  vhStrings: boolean;
}): BoardElement[] {
  const { movedId, dx, dy, elements, connectors, vhStrings } = params;
  const elMap = new Map(elements.map((e) => [e.id, { ...e }]));
  const root = elMap.get(movedId);
  if (!root) return elements;

  root.x += dx;
  root.y += dy;

  const mechConns = connectors.filter((c) => c.kind === 'string' || c.kind === 'spring');
  const visited = new Set<string>([movedId]);
  const queue: { id: string; shiftY: number; shiftX: number }[] = [{ id: movedId, shiftY: dy, shiftX: dx }];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const currEl = elMap.get(curr.id);
    if (!currEl) continue;

    for (const c of mechConns) {
      const neighborId =
        c.fromElementId === curr.id
          ? c.toElementId
          : c.toElementId === curr.id
            ? c.fromElementId
            : null;
      if (!neighborId || visited.has(neighborId)) continue;
      const neighbor = elMap.get(neighborId);
      if (!neighbor) continue;

      if (neighbor.kind === 'shape' && neighbor.presetId === 'mech-pulley') {
        const isFixed = (neighbor.params.mountType ?? 1) === 1;
        const rPx = Math.max(18, ((neighbor.params.radiusPct ?? 38) / 100) * neighbor.width);
        const angleDelta = (curr.shiftY / rPx) * (180 / Math.PI);
        neighbor.wheelAngle = (neighbor.wheelAngle || 0) + angleDelta;

        if (!isFixed) {
          // Movable pulley halves travel (2:1 MA)
          neighbor.y += curr.shiftY * 0.5;
        }

        // Propagate opposite vertical displacement across pulley rim counterparts
        const otherConns = mechConns.filter(
          (oc) =>
            oc.id !== c.id &&
            (oc.fromElementId === neighbor.id || oc.toElementId === neighbor.id)
        );
        for (const oc of otherConns) {
          const oppId = oc.fromElementId === neighbor.id ? oc.toElementId : oc.fromElementId;
          if (!visited.has(oppId)) {
            const oppEl = elMap.get(oppId);
            if (oppEl) {
              const oppShiftY = isFixed && !oc.extensible ? -curr.shiftY : curr.shiftY * 0.5;
              oppEl.y += oppShiftY;
              visited.add(oppId);
              queue.push({ id: oppId, shiftY: oppShiftY, shiftX: 0 });
            }
          }
        }
        visited.add(neighbor.id);
      } else if (neighbor.kind === 'shape' && neighbor.presetId === 'mech-weight') {
        if (currEl.kind === 'shape' && currEl.presetId === 'mech-pulley' && (currEl.params.mountType ?? 1) === 0) {
          neighbor.y += curr.shiftY * 2;
        } else if (!c.extensible && c.kind === 'string') {
          neighbor.y += curr.shiftY;
        }
        if (vhStrings || c.orthoStrings) {
          const portsA = getElementPortsWorld(currEl);
          const pa = portsA[0];
          if (pa && currEl.kind === 'shape' && currEl.presetId === 'mech-pulley') {
            neighbor.x += pa.x - (neighbor.x + neighbor.width / 2);
          }
        }
        visited.add(neighbor.id);
      }
    }
  }

  return elements.map((e) => elMap.get(e.id) || e);
}

export const ShapeSvgRenderer: React.FC<{ el: ShapeElement }> = ({ el }) => {
  const w = el.width;
  const h = el.height;
  const stroke = el.strokeColor || '#0F172A';
  const fill =
    el.renderStyle === 'margin'
      ? 'none'
      : el.renderStyle === 'hollow'
        ? 'rgba(255,255,255,0.06)'
        : el.fillColor || 'rgba(29,78,216,0.12)';
  const sw = el.strokeWidth || 2;
  const dash = el.lineStyle === 'dashed' ? '6 4' : el.lineStyle === 'dotted' ? '2 3' : undefined;
  const hiddenDash = el.renderStyle === 'hollow' ? '4 4' : undefined;
  const p = el.params || {};
  const id = el.presetId;

  const labelPos = (key: string, dx: number, dy: number) => {
    const off = el.labelPositions?.[key];
    return { x: dx + (off?.x || 0), y: dy + (off?.y || 0) };
  };

  const txt = (x: number, y: number, val: string, size = 11, color = stroke, key?: string) => {
    if (!el.showLabels || !val) return null;
    const pt = key ? labelPos(key, x, y) : { x, y };
    return (
      <text
        x={pt.x}
        y={pt.y}
        fill={color}
        fontSize={size}
        fontFamily="IBM Plex Mono, monospace"
        fontWeight={600}
        textAnchor="middle"
      >
        {val}
      </text>
    );
  };

  const renderExtraCustomLabels = (handledKeys: string[]) => {
    if (!el.showLabels) return null;
    const extras = Object.entries(el.labels || {}).filter(([k, val]) => !handledKeys.includes(k) && val);
    return extras.map(([k, val], idx) => {
      const pt = labelPos(k, w * 0.5, 22 + idx * 14);
      return (
        <text
          key={k}
          x={pt.x}
          y={pt.y}
          fill={stroke}
          fontSize={10.5}
          fontFamily="IBM Plex Mono, monospace"
          fontWeight={600}
          textAnchor="middle"
        >
          {val}
        </text>
      );
    });
  };

  // Special interactive optics/mechanics/circuits renderers + clean parametric SVGs for all 65 parts
  if (id === 'mech-pulley') {
    const r = Math.min(w, h) * ((p.radiusPct ?? 38) / 100);
    const cx = w / 2;
    const cy = h / 2;
    const rot = el.wheelAngle || 0;
    const isFixed = (p.mountType ?? 1) === 1;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        {isFixed && <line x1={cx - 18} y1={4} x2={cx + 18} y2={4} stroke={stroke} strokeWidth={3} />}
        {isFixed && <line x1={cx} y1={4} x2={cx} y2={cy} stroke={stroke} strokeWidth={sw} />}
        <g transform={`rotate(${rot} ${cx} ${cy})`}>
          <circle cx={cx} cy={cy} r={r} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
          <circle cx={cx} cy={cy} r={r * 0.72} fill="none" stroke={stroke} strokeWidth={1} opacity={0.5} />
          {[0, 60, 120].map((a) => (
            <line
              key={a}
              x1={cx - r * 0.72 * Math.cos((a * Math.PI) / 180)}
              y1={cy - r * 0.72 * Math.sin((a * Math.PI) / 180)}
              x2={cx + r * 0.72 * Math.cos((a * Math.PI) / 180)}
              y2={cy + r * 0.72 * Math.sin((a * Math.PI) / 180)}
              stroke={stroke}
              strokeWidth={1.3}
            />
          ))}
        </g>
        <circle cx={cx} cy={cy} r={4} fill={stroke} />
        {renderExtraCustomLabels([])}
      </svg>
    );
  }

  if (id === 'mech-weight') {
    const hook = (p.hasHook ?? 1) === 1;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        {hook && <path d={`M ${w / 2} 14 A 6 6 0 1 1 ${w / 2 + 0.1} 14`} fill="none" stroke={stroke} strokeWidth={sw} />}
        <rect x={10} y={16} width={w - 20} height={h - 24} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
        {txt(w / 2, h / 2 + 7, el.labels.m ? `${el.labels.m} = ${p.massKg ?? 5} kg` : `${p.massKg ?? 5} kg`, 11, stroke, 'm')}
        {renderExtraCustomLabels(['m'])}
      </svg>
    );
  }

  if (id === 'mech-spring') {
    const coils = Math.max(4, Math.round(p.coils ?? 7));
    const amp = (w * ((p.coilWidth ?? 50) / 100)) * 0.5;
    const pts: string[] = [`${w / 2},4`, `${w / 2},16`];
    const bodyH = h - 32;
    for (let i = 0; i < coils; i++) {
      const y1 = 16 + ((i + 0.25) / coils) * bodyH;
      const y2 = 16 + ((i + 0.75) / coils) * bodyH;
      pts.push(`${w / 2 - amp},${y1.toFixed(1)}`, `${w / 2 + amp},${y2.toFixed(1)}`);
    }
    pts.push(`${w / 2},${h - 16}`, `${w / 2},${h - 4}`);
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <polyline points={pts.join(' ')} fill="none" stroke={stroke} strokeWidth={sw} />
        {el.labels.k && txt(w - 8, h / 2, el.labels.k, 11, stroke, 'k')}
        {renderExtraCustomLabels(['k'])}
      </svg>
    );
  }

  if (id === 'phy-convex-lens' || id === 'phy-concave-lens') {
    const isConvex = id === 'phy-convex-lens';
    const cx = w / 2 + (p.lensOffset ?? 0);
    const cy = h / 2;
    const f = p.focalLen ?? 50;
    const u = -(p.objDist ?? 85);
    const oh = p.objHeight ?? 36;
    const invF = isConvex ? 1 / f : -1 / f;
    const denom = invF + 1 / u;
    const v = Math.abs(denom) < 1e-4 ? (isConvex ? 999 : -f) : 1 / denom;
    const ih = Math.max(-h * 0.45, Math.min(h * 0.45, (v / u) * oh));
    const lensFill = el.renderStyle === 'margin' ? 'none' : 'rgba(56,189,248,0.22)';
    const objX = cx + u;
    const rayRightEndX = w - 10;
    const parallelRayEndY = isConvex
      ? cy + ((rayRightEndX - cx) / f) * oh
      : cy - oh - ((rayRightEndX - cx) / f) * oh;
    const centerRaySlope = oh / Math.abs(u);
    const centerRayEndY = cy + (rayRightEndX - cx) * centerRaySlope;

    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        {/* Principal & vertical axis */}
        <line x1={8} y1={cy} x2={w - 8} y2={cy} stroke="#475569" strokeWidth={1.1} />
        <line x1={cx} y1={10} x2={cx} y2={h - 10} stroke="#64748B" strokeWidth={1} strokeDasharray="3 3" />

        {/* Lens shape */}
        {isConvex ? (
          <path
            d={`M ${cx} 14 Q ${cx + 22} ${cy} ${cx} ${h - 14} Q ${cx - 22} ${cy} ${cx} 14 Z`}
            fill={lensFill}
            stroke={stroke}
            strokeWidth={sw}
          />
        ) : (
          <path
            d={`M ${cx - 12} 14 Q ${cx - 2} ${cy} ${cx - 12} ${h - 14} L ${cx + 12} ${h - 14} Q ${cx + 2} ${cy} ${cx + 12} 14 Z`}
            fill={lensFill}
            stroke={stroke}
            strokeWidth={sw}
          />
        )}

        {/* Focal points */}
        <circle cx={cx - f} cy={cy} r={2.8} fill="#DC2626" />
        <circle cx={cx + f} cy={cy} r={2.8} fill="#DC2626" />
        <circle cx={cx} cy={cy} r={2.5} fill="#0F172A" />

        {/* Object Arrow */}
        <line x1={objX} y1={cy} x2={objX} y2={cy - oh} stroke="#1D4ED8" strokeWidth={2.4} />
        <polygon points={`${objX},${cy - oh - 4} ${objX - 4},${cy - oh + 4} ${objX + 4},${cy - oh + 4}`} fill="#1D4ED8" />

        {/* Incident + refracted ray 1 (parallel -> focus) */}
        <line x1={objX} y1={cy - oh} x2={cx} y2={cy - oh} stroke="#EF4444" strokeWidth={1.5} />
        {isConvex ? (
          <>
            <line x1={cx} y1={cy - oh} x2={v > 0 ? cx + v : rayRightEndX} y2={v > 0 ? cy - ih : cy + ((rayRightEndX - cx) / f) * oh} stroke="#EF4444" strokeWidth={1.5} />
            {v < 0 && (
              <line x1={cx} y1={cy - oh} x2={cx + v} y2={cy - ih} stroke="#EF4444" strokeWidth={1.3} strokeDasharray="4 3" />
            )}
          </>
        ) : (
          <>
            <line x1={cx} y1={cy - oh} x2={rayRightEndX} y2={parallelRayEndY} stroke="#EF4444" strokeWidth={1.5} />
            <line x1={cx} y1={cy - oh} x2={cx - f} y2={cy} stroke="#EF4444" strokeWidth={1.3} strokeDasharray="4 3" />
          </>
        )}

        {/* Optical center straight ray */}
        <line x1={objX} y1={cy - oh} x2={v > 0 && isConvex ? cx + v : rayRightEndX} y2={v > 0 && isConvex ? cy - ih : centerRayEndY} stroke="#16A34A" strokeWidth={1.4} />
        {v < 0 && isConvex && (
          <line x1={objX} y1={cy - oh} x2={cx + v} y2={cy - ih} stroke="#16A34A" strokeWidth={1.3} strokeDasharray="4 3" />
        )}

        {/* Image arrow */}
        {Math.abs(v) < 600 && (
          <>
            <line
              x1={cx + v}
              y1={cy}
              x2={cx + v}
              y2={cy - ih}
              stroke="#7C3AED"
              strokeWidth={2.2}
              strokeDasharray={v < 0 ? '4 2.5' : undefined}
            />
            {ih >= 0 ? (
              <polygon points={`${cx + v},${cy - ih - 4} ${cx + v - 3.5},${cy - ih + 3} ${cx + v + 3.5},${cy - ih + 3}`} fill="#7C3AED" />
            ) : (
              <polygon points={`${cx + v},${cy - ih + 4} ${cx + v - 3.5},${cy - ih - 3} ${cx + v + 3.5},${cy - ih - 3}`} fill="#7C3AED" />
            )}
          </>
        )}

        {txt(cx + 8, cy + 13, el.labels.O ?? 'O', 10, '#0F172A', 'O')}
        {txt(cx - f, cy + 14, el.labels.F1 ?? el.labels.f ?? 'F₁', 10, '#DC2626', 'F1')}
        {txt(cx + f, cy + 14, el.labels.F2 ?? 'F₂', 10, '#DC2626', 'F2')}
        {el.labels.obj && txt(objX - 10, cy - oh / 2, el.labels.obj, 10, '#1D4ED8', 'obj')}
        {txt(
          cx + v,
          cy + (ih >= 0 ? -ih - 9 : -ih + 14),
          el.labels.img ?? (v < 0 ? 'Virtual Image' : "A'B'"),
          9.5,
          '#7C3AED',
          'img'
        )}
        {renderExtraCustomLabels(['O', 'F1', 'F2', 'f', 'obj', 'img'])}
      </svg>
    );
  }

  if (id === 'phy-prism') {
    const A = ((p.apexAngle ?? 60) * Math.PI) / 180;
    const incDeg = p.incidenceDeg ?? 45;
    const mu = (p.muX100 ?? 150) / 100;
    const apex = { x: w / 2, y: 18 };
    const halfBase = Math.tan(A / 2) * (h - 40);
    const bl = { x: w / 2 - halfBase, y: h - 22 };
    const br = { x: w / 2 + halfBase, y: h - 22 };
    const p1 = { x: (apex.x + bl.x) / 2, y: (apex.y + bl.y) / 2 };
    const faceAngleLeft = Math.atan2(bl.y - apex.y, bl.x - apex.x);
    const normalLeftOut = faceAngleLeft + Math.PI / 2;
    const incRad = (incDeg * Math.PI) / 180;
    const rayInStart = {
      x: p1.x + Math.cos(normalLeftOut - incRad) * 65,
      y: p1.y + Math.sin(normalLeftOut - incRad) * 65,
    };
    const r1 = Math.asin(Math.min(1, Math.sin(incRad) / mu));
    const internalAngle = normalLeftOut + Math.PI + r1;
    // Ray hit right face (apex -> br)
    const rayEndProbe = { x: p1.x + Math.cos(internalAngle) * 300, y: p1.y + Math.sin(internalAngle) * 300 };
    const denom = (rayEndProbe.x - p1.x) * (br.y - apex.y) - (rayEndProbe.y - p1.y) * (br.x - apex.x) || 1;
    const tHit = ((apex.x - p1.x) * (br.y - apex.y) - (apex.y - p1.y) * (br.x - apex.x)) / denom;
    const p2 = { x: p1.x + tHit * (rayEndProbe.x - p1.x), y: p1.y + tHit * (rayEndProbe.y - p1.y) };
    const r2 = A - r1;
    const sinE = mu * Math.sin(r2);
    const tir = sinE > 1;
    const faceAngleRight = Math.atan2(br.y - apex.y, br.x - apex.x);
    const normalRightOut = faceAngleRight - Math.PI / 2;
    const outAngle = tir ? internalAngle - Math.PI / 2 : normalRightOut + Math.asin(sinE);
    const rayOutEnd = { x: p2.x + Math.cos(outAngle) * 65, y: p2.y + Math.sin(outAngle) * 65 };
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <polygon points={`${apex.x},${apex.y} ${bl.x},${bl.y} ${br.x},${br.y}`} fill={fill} stroke={stroke} strokeWidth={sw} />
        <line x1={rayInStart.x} y1={rayInStart.y} x2={p1.x} y2={p1.y} stroke="#DC2626" strokeWidth={2} />
        <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#2563EB" strokeWidth={2} />
        <line x1={p2.x} y1={p2.y} x2={rayOutEnd.x} y2={rayOutEnd.y} stroke={tir ? '#D97706' : '#16A34A'} strokeWidth={2} />
        {txt(apex.x, apex.y - 4, `${el.labels.A || 'A'}=${p.apexAngle ?? 60}°`, 10, stroke, 'A')}
        {renderExtraCustomLabels(['A'])}
      </svg>
    );
  }

  if (id === 'cir-galv' || id === 'cir-voltmeter' || id === 'cir-ammeter') {
    const lblKey = id === 'cir-galv' ? 'g' : id === 'cir-voltmeter' ? 'v' : 'a';
    const sym = el.labels[lblKey] || (id === 'cir-galv' ? 'G' : id === 'cir-voltmeter' ? 'V' : 'A');
    const defl = p.deflection ?? 0;
    const cx = w / 2;
    const cy = h / 2;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <line x1={6} y1={cy} x2={cx - 24} y2={cy} stroke={stroke} strokeWidth={sw} />
        <line x1={cx + 24} y1={cy} x2={w - 6} y2={cy} stroke={stroke} strokeWidth={sw} />
        <circle cx={cx} cy={cy} r={24} fill={fill} stroke={stroke} strokeWidth={sw} />
        <line
          x1={cx}
          y1={cy + 8}
          x2={cx + Math.sin((defl * Math.PI) / 180) * 18}
          y2={cy - Math.cos((defl * Math.PI) / 180) * 18}
          stroke="#DC2626"
          strokeWidth={1.8}
        />
        {txt(cx, cy + 16, sym, 12, stroke, lblKey)}
        {renderExtraCustomLabels([lblKey])}
      </svg>
    );
  }

  if (id === 'cir-resistor') {
    const peaks = p.peaks ?? 6;
    const step = (w - 36) / peaks;
    const pts = [`6,${h / 2}`, `18,${h / 2}`];
    for (let i = 0; i < peaks; i++) {
      pts.push(`${18 + (i + 0.5) * step},${i % 2 === 0 ? h / 2 - 12 : h / 2 + 12}`);
    }
    pts.push(`${w - 18},${h / 2}`, `${w - 6},${h / 2}`);
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <polyline points={pts.join(' ')} fill="none" stroke={stroke} strokeWidth={sw} />
        {txt(w / 2, 14, el.labels.R || 'R', 11, stroke, 'R')}
        {renderExtraCustomLabels(['R'])}
      </svg>
    );
  }

  if (id === 'cir-rheostat') {
    const wx = ((p.wiperPct ?? 50) / 100) * w;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <rect x={16} y={h * 0.45} width={w - 32} height={22} rx={3} fill={fill} stroke={stroke} strokeWidth={sw} />
        <line x1={6} y1={h * 0.65} x2={16} y2={h * 0.65} stroke={stroke} strokeWidth={sw} />
        <line x1={w - 16} y1={h * 0.65} x2={w - 6} y2={h * 0.65} stroke={stroke} strokeWidth={sw} />
        <polyline points={`${wx},10 ${wx},${h * 0.45}`} fill="none" stroke="#DC2626" strokeWidth={2} />
        <polygon points={`${wx - 5},${h * 0.36} ${wx + 5},${h * 0.36} ${wx},${h * 0.45}`} fill="#DC2626" />
        {txt(w / 2, h - 4, el.labels.rh || 'Rh', 10, stroke, 'rh')}
        {renderExtraCustomLabels(['rh'])}
      </svg>
    );
  }

  // Generic crisp scientific SVG covering remaining 2D, 3D (with hidden dashed back edges in hollow), Circuits, Chem & Bio parts
  if (el.category === '3D') {
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        {id === '3d-cylinder' || id === '3d-cone' || id === '3d-frustum' ? (
          <>
            <ellipse cx={w / 2} cy={26} rx={w * 0.32} ry={12} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            <ellipse cx={w / 2} cy={h - 24} rx={id === '3d-cone' ? w * 0.36 : w * 0.32} ry={12} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={hiddenDash || dash} />
            <line x1={id === '3d-cone' ? w / 2 : w / 2 - w * 0.32} y1={26} x2={w / 2 - (id === '3d-cone' ? w * 0.36 : w * 0.32)} y2={h - 24} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            <line x1={id === '3d-cone' ? w / 2 : w / 2 + w * 0.32} y1={26} x2={w / 2 + (id === '3d-cone' ? w * 0.36 : w * 0.32)} y2={h - 24} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
          </>
        ) : id === '3d-sphere' || id === '3d-hemisphere' ? (
          <>
            <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) * 0.38} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            <ellipse cx={w / 2} cy={h / 2} rx={Math.min(w, h) * 0.38} ry={14} fill="none" stroke={stroke} strokeWidth={1.2} strokeDasharray={hiddenDash || '4 3'} />
          </>
        ) : (
          <>
            <rect x={20} y={34} width={w - 58} height={h - 56} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            <rect x={38} y={18} width={w - 58} height={h - 56} fill="none" stroke={stroke} strokeWidth={sw} strokeDasharray={hiddenDash || dash} />
            <line x1={20} y1={34} x2={38} y2={18} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            <line x1={w - 38} y1={34} x2={w - 20} y2={18} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            <line x1={w - 38} y1={h - 22} x2={w - 20} y2={h - 38} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            <line x1={20} y1={h - 22} x2={38} y2={h - 38} stroke={stroke} strokeWidth={1.5} strokeDasharray={hiddenDash || '4 3'} />
            {(id === '3d-bcc' || id === '3d-fcc') && (
              <circle cx={w / 2} cy={h / 2} r={7} fill="#DC2626" />
            )}
          </>
        )}
        {txt(w / 2, h - 5, el.title.split(' ')[0], 10)}
        {renderExtraCustomLabels([])}
      </svg>
    );
  }

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
      {id === '2d-circle' || id === 'bio-plant-cell' ? (
        <>
          <ellipse cx={w / 2} cy={h / 2} rx={w * 0.4} ry={h * 0.4} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
          {id === '2d-circle' && (
            <>
              <circle cx={w / 2} cy={h / 2} r={3} fill={stroke} />
              <line x1={w / 2} y1={h / 2} x2={w * 0.9} y2={h / 2} stroke={stroke} strokeWidth={1.4} strokeDasharray="4 2" />
              {el.labels.c && txt(w / 2 - 10, h / 2 - 4, el.labels.c, 11, stroke, 'c')}
              {el.labels.r && txt(w * 0.7, h / 2 - 6, el.labels.r, 11, stroke, 'r')}
            </>
          )}
        </>
      ) : id === 'chem-benzene' ? (
        <>
          <polygon
            points={`${w / 2},12 ${w - 16},${h * 0.33} ${w - 16},${h * 0.67} ${w / 2},${h - 12} 16,${h * 0.67} 16,${h * 0.33}`}
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dash}
          />
          <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) * 0.22} fill="none" stroke={stroke} strokeWidth={1.6} />
        </>
      ) : id.startsWith('chem-') ? (
        <>
          <path d={`M ${w * 0.35} 14 L ${w * 0.65} 14 L ${w * 0.65} ${h * 0.35} L ${w * 0.84} ${h - 16} L ${w * 0.16} ${h - 16} L ${w * 0.35} ${h * 0.35} Z`} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
          <rect x={w * 0.25} y={h * 0.64} width={w * 0.5} height={h * 0.22} fill="#38BDF8" opacity={0.45} />
        </>
      ) : id.startsWith('2d-') && id.includes('tri') ? (
        <polygon points={`${w / 2},14 ${w - 14},${h - 16} 14,${h - 16}`} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
      ) : (
        <rect x={10} y={14} width={w - 20} height={h - 32} rx={6} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
      )}
      {id !== '2d-circle' && txt(w / 2, h / 2 + 4, el.title.split('(')[0].trim().slice(0, 18), 10)}
      {renderExtraCustomLabels(id === '2d-circle' ? ['c', 'r'] : [])}
    </svg>
  );
};
