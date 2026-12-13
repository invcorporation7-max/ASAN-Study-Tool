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
    defaultDimensions: { formula: '1/v - 1/u = 1/f' },
    defaultParams: { lensPct: 50, focalLen: 30, objDist: 52, objHeight: 34 },
    controls: [
      { key: 'lensPct', label: 'Lens Position', min: 34, max: 66, step: 1, unit: '%' },
      { key: 'focalLen', label: 'Focal Length f', min: 18, max: 46, step: 1, unit: 'u' },
      { key: 'objDist', label: 'Object Dist |u|', min: 14, max: 82, step: 1, unit: 'u' },
      { key: 'objHeight', label: 'Object Size (h₀)', min: 14, max: 56, step: 2, unit: 'px' },
    ],
  },
  {
    id: 'phy-concave-lens',
    title: 'Concave Lens (Diverging)',
    category: 'Physics',
    examTag: 'ISC · CBSE',
    defaultWidth: 340,
    defaultHeight: 195,
    defaultLabels: { O: 'O', F1: 'F₁', F2: 'F₂', obj: 'AB', img: "A'B'" },
    defaultDimensions: { formula: '1/v - 1/u = 1/f' },
    defaultParams: { lensPct: 54, focalLen: 32, objDist: 56, objHeight: 36 },
    controls: [
      { key: 'lensPct', label: 'Lens Position', min: 34, max: 66, step: 1, unit: '%' },
      { key: 'focalLen', label: 'Focal Length |f|', min: 18, max: 48, step: 1, unit: 'u' },
      { key: 'objDist', label: 'Object Distance |u|', min: 14, max: 82, step: 1, unit: 'u' },
      { key: 'objHeight', label: 'Object Size (h₀)', min: 14, max: 56, step: 2, unit: 'px' },
    ],
  },
  {
    id: 'phy-concave-mirror',
    title: 'Concave Mirror Ray Diagram',
    category: 'Physics',
    examTag: 'ISC · JEE · NEET',
    defaultWidth: 320,
    defaultHeight: 185,
    defaultLabels: { P: 'P', F: 'F', C: 'C', obj: 'AB', img: "A'B'" },
    defaultDimensions: { formula: '1/v + 1/u = 1/f' },
    defaultParams: { mirrorPct: 72, focalLen: 34, objDist: 68, objHeight: 34 },
    controls: [
      { key: 'mirrorPct', label: 'Mirror Position P', min: 52, max: 84, step: 1, unit: '%' },
      { key: 'focalLen', label: 'Focal Length |f|', min: 18, max: 46, step: 1, unit: 'u' },
      { key: 'objDist', label: 'Object Dist |u|', min: 14, max: 86, step: 1, unit: 'u' },
      { key: 'objHeight', label: 'Object Size (h₀)', min: 14, max: 52, step: 2, unit: 'px' },
    ],
  },
  {
    id: 'phy-convex-mirror',
    title: 'Convex Mirror (Diverging)',
    category: 'Physics',
    examTag: 'CBSE · NEET',
    defaultWidth: 310,
    defaultHeight: 180,
    defaultLabels: { P: 'P', F: 'F', C: 'C', obj: 'AB', img: "A'B'" },
    defaultDimensions: { img: 'Virtual Erect' },
    defaultParams: { mirrorPct: 58, focalLen: 34, objDist: 56, objHeight: 34 },
    controls: [
      { key: 'mirrorPct', label: 'Mirror Position P', min: 45, max: 72, step: 1, unit: '%' },
      { key: 'focalLen', label: 'Focal Length f', min: 18, max: 46, step: 1, unit: 'u' },
      { key: 'objDist', label: 'Object Dist |u|', min: 14, max: 80, step: 1, unit: 'u' },
      { key: 'objHeight', label: 'Object Size (h₀)', min: 14, max: 52, step: 2, unit: 'px' },
    ],
  },
  {
    id: 'phy-prism',
    title: 'Glass Prism Refraction',
    category: 'Physics',
    examTag: 'ISC · JEE',
    defaultWidth: 260,
    defaultHeight: 200,
    defaultLabels: { A: 'A', delta: 'δ' },
    defaultDimensions: { law: 'μ = sin((A+δₘ)/2)/sin(A/2)' },
    defaultParams: { apexAngle: 60, incidenceDeg: 45, muX100: 150 },
    controls: [
      { key: 'apexAngle', label: 'Prism Angle A', min: 36, max: 78, step: 1, unit: '°' },
      { key: 'incidenceDeg', label: 'Incidence Angle i', min: 22, max: 74, step: 1, unit: '°' },
      { key: 'muX100', label: 'Refractive Index μ×100', min: 120, max: 200, step: 2 },
    ],
  },
  {
    id: 'phy-ydse',
    title: "Young's Double Slit (YDSE)",
    category: 'Physics',
    examTag: 'JEE · NEET',
    defaultWidth: 300,
    defaultHeight: 195,
    defaultLabels: { s: 'S', s1: 'S₁', s2: 'S₂', d: 'd', D: 'D' },
    defaultDimensions: { beta: 'β = λD/d' },
    defaultParams: { slitD: 42, screenDist: 155, screenY: 62 },
    controls: [
      { key: 'slitD', label: 'Slit Separation d', min: 22, max: 78, step: 2, unit: 'u' },
      { key: 'screenDist', label: 'Screen Distance D', min: 128, max: 180, step: 2, unit: 'u' },
      { key: 'screenY', label: 'Point P(y)', min: 24, max: 174, step: 2, unit: 'u' },
    ],
  },
  {
    id: 'phy-wheatstone',
    title: 'Wheatstone Bridge Circuit',
    category: 'Physics',
    examTag: 'ISC · JEE',
    defaultWidth: 240,
    defaultHeight: 205,
    defaultLabels: { P: 'P', Q: 'Q', R: 'R', S: 'S', G: 'G' },
    defaultDimensions: { cond: 'P/Q = R/S' },
    defaultParams: { rP: 10, rQ: 10, rR: 20, rS: 20 },
    controls: [
      { key: 'rP', label: 'P (Ω)', min: 5, max: 50, step: 5, unit: 'Ω' },
      { key: 'rQ', label: 'Q (Ω)', min: 5, max: 50, step: 5, unit: 'Ω' },
      { key: 'rR', label: 'R (Ω)', min: 5, max: 50, step: 5, unit: 'Ω' },
      { key: 'rS', label: 'S (Ω)', min: 5, max: 50, step: 5, unit: 'Ω' },
    ],
  },
  {
    id: 'phy-lcr',
    title: 'Series LCR AC Circuit',
    category: 'Physics',
    examTag: 'ISC · JEE',
    defaultWidth: 270,
    defaultHeight: 155,
    defaultLabels: { L: 'L', C: 'C', R: 'R', ac: 'V = V₀sinωt' },
    defaultDimensions: { f0: '1 / 2π√LC' },
    defaultParams: {},
  },
  {
    id: 'phy-incline-fbd',
    title: 'Inclined Plane & Pulley FBD',
    category: 'Physics',
    examTag: 'JEE · NEET',
    defaultWidth: 260,
    defaultHeight: 260,
    defaultLabels: { m1: 'm₁', m2: 'm₂', N: 'N', T: 'T', f: 'f = μN' },
    defaultDimensions: { θ: 'θ = 32°' },
    defaultParams: {
      angle: 32,
      stringSlide: 0,
      m1: 5,
      m2: 4,
      mu: 0.2,
      showResolved: 1,
    },
    controls: [
      { key: 'angle', label: 'Incline Angle θ', min: 15, max: 60, step: 1, unit: '°' },
      { key: 'stringSlide', label: 'Pulley String Position Δs', min: -30, max: 30, step: 1, unit: 'px' },
      { key: 'm1', label: 'Mass m₁', min: 1, max: 20, step: 0.5, unit: 'kg' },
      { key: 'm2', label: 'Mass m₂', min: 1, max: 20, step: 0.5, unit: 'kg' },
      { key: 'mu', label: 'Friction Coefficient μ', min: 0, max: 0.8, step: 0.05 },
      { key: 'showResolved', label: 'Show Resolved Components (0/1)', min: 0, max: 1, step: 1 },
    ],
  },
  {
    id: 'phy-solenoid',
    title: 'Solenoid & Magnetic Field',
    category: 'Physics',
    examTag: 'ISC · JEE',
    defaultWidth: 260,
    defaultHeight: 155,
    defaultLabels: { B: 'B = μ₀nI' },
    defaultDimensions: { pole: 'N ← → S' },
    defaultParams: { turns: 7, fieldSpread: 40 },
    controls: [
      { key: 'turns', label: 'Coil Windings', min: 4, max: 11, step: 1 },
      { key: 'fieldSpread', label: 'Magnetic Loop Spread', min: 18, max: 66, step: 2, unit: 'u' },
    ],
  },
  {
    id: 'phy-pn-diode',
    title: 'P-N Junction Diode / Transistor',
    category: 'Physics',
    examTag: 'CBSE · NEET',
    defaultWidth: 245,
    defaultHeight: 150,
    defaultLabels: { P: 'P-Type (+)', N: 'N-Type (-)' },
    defaultDimensions: { Vb: '0.7V Si' },
    defaultParams: { biasWidth: 32 },
    controls: [{ key: 'biasWidth', label: 'Depletion Width / Bias', min: 10, max: 72, step: 2, unit: 'u' }],
  },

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
    defaultParams: { radiusPx: 38, mountType: 1 },
    controls: [
      { key: 'radiusPx', label: 'Wheel Radius', min: 24, max: 46, step: 2, unit: 'px' },
      { key: 'mountType', label: 'Mount (0 Free / 1 Ceiling / 2 Floor)', min: 0, max: 2, step: 1 },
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
    defaultWidth: 26,
    defaultHeight: 120,
    defaultLabels: { T: 'T' },
    defaultDimensions: { L: 'L' },
    defaultParams: { showTension: 1, gauge: 2.5 },
    controls: [
      { key: 'showTension', label: 'Tension Arrows', min: 0, max: 1, step: 1, isToggle: true },
      { key: 'gauge', label: 'Rope Gauge', min: 1.5, max: 5, step: 0.5, unit: 'px' },
    ],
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
    defaultParams: { massKg: 5, hasHook: 1, aspectPct: 80 },
    controls: [
      { key: 'massKg', label: 'Mass m', min: 1, max: 50, step: 1, unit: 'kg' },
      { key: 'hasHook', label: 'Top Hook', min: 0, max: 1, step: 1, isToggle: true },
      { key: 'aspectPct', label: 'Block Aspect Ratio', min: 55, max: 100, step: 5, unit: '%' },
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
    defaultDimensions: { angle: '35°' },
    defaultParams: { angleDeg: 35, flip: 0 },
    controls: [
      { key: 'angleDeg', label: 'Wedge Angle θ', min: 15, max: 65, step: 1, unit: '°' },
      { key: 'flip', label: 'Flip Slope Left/Right', min: 0, max: 1, step: 1, isToggle: true },
    ],
    ports: [
      { id: 'apex', label: 'Apex', normX: 0.1, normY: 0.14 },
      { id: 'slope', label: 'Slope Mid', normX: 0.5, normY: 0.52 },
      { id: 'base', label: 'Base Corner', normX: 0.92, normY: 0.9 },
    ],
  },
  {
    id: 'mech-rod',
    title: 'Rigid Rod / Beam & Pivot',
    category: 'Pulley/Mech',
    examTag: 'JEE · Torque',
    defaultWidth: 215,
    defaultHeight: 74,
    defaultLabels: { L: 'L, M' },
    defaultDimensions: { pivot: 'O' },
    defaultParams: { pivotPct: 50, showPivot: 1, thickness: 12 },
    controls: [
      { key: 'pivotPct', label: 'Pivot / Hinge Position', min: 0, max: 100, step: 5, unit: '%' },
      { key: 'showPivot', label: 'Show Pivot Fulcrum', min: 0, max: 1, step: 1, isToggle: true },
      { key: 'thickness', label: 'Rod Thickness', min: 6, max: 22, step: 2, unit: 'px' },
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
    defaultParams: { coils: 7, coilWidth: 18, stretchPct: 100 },
    controls: [
      { key: 'coils', label: 'Spring Coils', min: 4, max: 14, step: 1 },
      { key: 'coilWidth', label: 'Coil Width', min: 10, max: 32, step: 2, unit: 'px' },
      { key: 'stretchPct', label: 'Stretch / Length', min: 50, max: 100, step: 5, unit: '%' },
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
    defaultParams: { deflection: 60 },
    controls: [{ key: 'deflection', label: 'Needle Deflection', min: 0, max: 100, step: 2, unit: '%' }],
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
    defaultParams: { deflection: 55 },
    controls: [{ key: 'deflection', label: 'Needle Deflection', min: 0, max: 100, step: 2, unit: '%' }],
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
    defaultParams: { peaks: 5 },
    controls: [{ key: 'peaks', label: 'Resistor Peaks', min: 3, max: 7, step: 1 }],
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
    controls: [{ key: 'closed', label: 'Switch State (Closed)', min: 0, max: 1, step: 1, isToggle: true }],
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
    controls: [{ key: 'closed', label: 'Plug Key (Plugged)', min: 0, max: 1, step: 1, isToggle: true }],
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
    controls: [{ key: 'cells', label: 'Number of Cells', min: 2, max: 5, step: 1 }],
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
    controls: [{ key: 'lit', label: 'Bulb Glow (Lit)', min: 0, max: 1, step: 1, isToggle: true }],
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
    controls: [{ key: 'wiperPct', label: 'Sliding Jockey Position', min: 12, max: 88, step: 2, unit: '%' }],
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
      { key: 'loops', label: 'Number of Loops', min: 3, max: 8, step: 1 },
      { key: 'ironCore', label: 'Iron Core', min: 0, max: 1, step: 1, isToggle: true },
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
    defaultWidth: 175,
    defaultHeight: 120,
    defaultLabels: { N: 'N', S: 'S' },
    defaultDimensions: {},
    defaultParams: { showField: 1, fieldSpread: 38 },
    controls: [
      { key: 'showField', label: 'Field Lines', min: 0, max: 1, step: 1, isToggle: true },
      { key: 'fieldSpread', label: 'Field Arc Spread', min: 16, max: 62, step: 2, unit: 'u' },
    ],
    ports: [
      { id: 'left', label: 'N Pole', normX: 0.12, normY: 0.5 },
      { id: 'right', label: 'S Pole', normX: 0.88, normY: 0.5 },
    ],
  },

  // --- 6. CHEMISTRY LAB APPARATUS & STRUCTURES (8) ---
  {
    id: 'chem-burette',
    title: 'Burette & Titration Setup',
    category: 'Chem Lab',
    examTag: 'ISC · CBSE Lab',
    defaultWidth: 170,
    defaultHeight: 255,
    defaultLabels: { tit: 'Burette', flask: 'Analyte' },
    defaultDimensions: { vol: '24.5 mL' },
    defaultParams: { buretteLvl: 72, flaskLvl: 45, tapOpen: 0 },
    controls: [
      { key: 'buretteLvl', label: 'Burette Titrant Level', min: 10, max: 95, step: 5, unit: '%' },
      { key: 'flaskLvl', label: 'Flask Solution Level', min: 15, max: 85, step: 5, unit: '%' },
      { key: 'tapOpen', label: 'Stopcock Flow', min: 0, max: 1, step: 1, isToggle: true },
    ],
  },
  {
    id: 'chem-conical',
    title: 'Conical Flask (Erlenmeyer)',
    category: 'Chem Lab',
    examTag: 'ISC · CBSE',
    defaultWidth: 120,
    defaultHeight: 150,
    defaultLabels: { sol: '250 mL' },
    defaultDimensions: {},
    defaultParams: { level: 55 },
    controls: [{ key: 'level', label: 'Liquid Level', min: 12, max: 85, step: 5, unit: '%' }],
  },
  {
    id: 'chem-beaker',
    title: 'Graduated Beaker',
    category: 'Chem Lab',
    examTag: 'ICSE · CBSE',
    defaultWidth: 115,
    defaultHeight: 140,
    defaultLabels: { b: '100 mL' },
    defaultDimensions: {},
    defaultParams: { level: 58 },
    controls: [{ key: 'level', label: 'Liquid Level', min: 12, max: 88, step: 4, unit: '%' }],
  },
  {
    id: 'chem-rb-burner',
    title: 'Round-Bottom Flask & Burner',
    category: 'Chem Lab',
    examTag: 'ISC · JEE',
    defaultWidth: 145,
    defaultHeight: 210,
    defaultLabels: { heat: 'Δ Heat' },
    defaultDimensions: {},
    defaultParams: { level: 50, flame: 70 },
    controls: [
      { key: 'level', label: 'Liquid Level', min: 15, max: 82, step: 5, unit: '%' },
      { key: 'flame', label: 'Burner Flame', min: 0, max: 100, step: 5, unit: '%' },
    ],
  },
  {
    id: 'chem-distill',
    title: 'Distillation & Liebig Condenser',
    category: 'Chem Lab',
    examTag: 'ISC · CBSE',
    defaultWidth: 265,
    defaultHeight: 185,
    defaultLabels: { in: 'Water In', out: 'Out' },
    defaultDimensions: {},
    defaultParams: {},
  },
  {
    id: 'chem-galvanic',
    title: 'Daniel / Galvanic Cell',
    category: 'Chem Lab',
    examTag: 'ISC · JEE · NEET',
    defaultWidth: 245,
    defaultHeight: 175,
    defaultLabels: { anode: 'Zn (-)', cathode: 'Cu (+)' },
    defaultDimensions: { E: '1.10 V' },
    defaultParams: { level: 68, electrodeDepth: 66 },
    controls: [
      { key: 'level', label: 'Electrolyte Level', min: 30, max: 88, step: 4, unit: '%' },
      { key: 'electrodeDepth', label: 'Electrode Dip Depth', min: 25, max: 82, step: 3, unit: '%' },
    ],
  },
  { id: 'chem-benzene', title: 'Benzene Ring (Aromatic)', category: 'Chem Lab', examTag: 'Organic · JEE', defaultWidth: 130, defaultHeight: 140, defaultLabels: { c: 'C₆H₆' }, defaultDimensions: {}, defaultParams: {} },
  { id: 'chem-chair', title: 'Cyclohexane Chair Conformer', category: 'Chem Lab', examTag: 'JEE Organic', defaultWidth: 180, defaultHeight: 130, defaultLabels: { eq: 'eq', ax: 'ax' }, defaultDimensions: {}, defaultParams: {} },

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
      const pct = el.params.wiperPct ?? 50;
      normX = 0.12 + 0.76 * (pct / 100);
      normY = 0.14;
    }
    if (el.presetId === 'mech-rod' && port.id === 'pivot') {
      normX = 0.08 + 0.84 * ((el.params.pivotPct ?? 50) / 100);
    }
    if (el.presetId === 'mech-pulley') {
      const mt = el.params.mountType ?? 1;
      const cyNorm = mt === 1 ? 0.54 : mt === 2 ? 0.46 : 0.5;
      const rNorm = Math.min(0.42, Math.max(0.22, (el.params.radiusPx ?? 38) / Math.max(40, el.width)));
      if (port.id === 'left') {
        normX = 0.5 - rNorm;
        normY = cyNorm;
      }
      if (port.id === 'right') {
        normX = 0.5 + rNorm;
        normY = cyNorm;
      }
      if (port.id === 'top') {
        normY = mt === 1 ? 0.05 : cyNorm - rNorm;
      }
      if (port.id === 'bottom') {
        normY = mt === 2 ? 0.95 : cyNorm + rNorm;
      }
    }
    if (el.presetId === 'mech-wedge') {
      const flip = (el.params.flip ?? 0) === 1;
      const deg = el.params.angleDeg ?? 35;
      const slopeRise = Math.min(0.78, Math.max(0.24, Math.tan((deg * Math.PI) / 180) * 0.65));
      const topY = 0.9 - slopeRise;
      if (port.id === 'apex') {
        normX = flip ? 0.9 : 0.1;
        normY = topY;
      } else if (port.id === 'slope') {
        normX = 0.5;
        normY = (topY + 0.9) / 2;
      } else if (port.id === 'base') {
        normX = flip ? 0.1 : 0.9;
        normY = 0.9;
      }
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
    const f = p.focalLen || 30;
    const u = -(p.objDist || 52);
    const denom = 1 / f + 1 / u;
    if (Math.abs(denom) < 1e-6) return `f=+${f}u · |u|=${-u}u · Image at ∞`;
    const v = 1 / denom;
    const m = v / u;
    return `v = ${v >= 0 ? `+${v.toFixed(1)}` : v.toFixed(1)}u · m = ${m >= 0 ? `+${m.toFixed(2)}` : m.toFixed(2)}× · ${v > 0 ? 'Real & Inverted' : 'Virtual & Erect'}`;
  }
  if (el.presetId === 'phy-concave-lens') {
    const f = -(p.focalLen || 32);
    const u = -(p.objDist || 56);
    const v = 1 / (1 / f + 1 / u);
    const m = v / u;
    return `v = ${v.toFixed(1)}u · m = +${m.toFixed(2)}× · Virtual & Diminished`;
  }
  if (el.presetId === 'phy-concave-mirror') {
    const f = -(p.focalLen || 34);
    const u = -(p.objDist || 68);
    const denom = 1 / f - 1 / u;
    if (Math.abs(denom) < 1e-6) return `f=${f}u · |u|=${-u}u · Image at ∞`;
    const v = 1 / denom;
    const m = -v / u;
    return `v = ${v.toFixed(1)}u · m = ${m >= 0 ? `+${m.toFixed(2)}` : m.toFixed(2)}× · ${v < 0 ? 'Real & Inverted' : 'Virtual & Erect'}`;
  }
  if (el.presetId === 'phy-convex-mirror') {
    const f = p.focalLen || 34;
    const u = -(p.objDist || 56);
    const v = 1 / (1 / f - 1 / u);
    const m = -v / u;
    return `v = +${v.toFixed(1)}u · m = +${m.toFixed(2)}× · Virtual & Diminished`;
  }
  if (el.presetId === 'phy-prism') {
    const A = p.apexAngle ?? 60;
    const i = p.incidenceDeg ?? 45;
    const mu = (p.muX100 ?? 150) / 100;
    const sinR1 = Math.sin((i * Math.PI) / 180) / mu;
    const r1 = (Math.asin(Math.min(1, sinR1)) * 180) / Math.PI;
    const r2 = A - r1;
    const sinE = mu * Math.sin((r2 * Math.PI) / 180);
    if (sinE > 1) return `r₁=${r1.toFixed(1)}° · r₂=${r2.toFixed(1)}° → Total Internal Reflection (TIR)`;
    const e = (Math.asin(sinE) * 180) / Math.PI;
    const delta = i + e - A;
    return `r₁=${r1.toFixed(1)}° · r₂=${r2.toFixed(1)}° · e=${e.toFixed(1)}° · δ=${delta.toFixed(1)}°`;
  }
  if (el.presetId === 'phy-ydse') {
    const d = p.slitD ?? 42;
    const D = p.screenDist ?? 155;
    const y = (p.screenY ?? 62) - 97;
    const pathDiff = (y * d) / (D || 1);
    return `d=${d}u · D=${D}u · Δx ≈ ${pathDiff.toFixed(2)}u`;
  }
  if (el.presetId === 'phy-wheatstone') {
    const balanced = (p.rP || 10) * (p.rS || 20) === (p.rQ || 10) * (p.rR || 20);
    return balanced ? 'Null Deflection (Balanced Bridge! P/Q = R/S)' : `Unbalanced Bridge (P·S=${(p.rP || 10) * (p.rS || 20)}, Q·R=${(p.rQ || 10) * (p.rR || 20)})`;
  }
  if (el.presetId === 'phy-pn-diode') {
    const w = p.biasWidth ?? 32;
    return w < 24 ? 'Forward Bias (Barrier Narrowed)' : w > 42 ? 'Reverse Bias (Depletion Widened)' : 'Unbiased Equilibrium (V₀ ≈ 0.7V)';
  }
  if (el.presetId === 'mech-pulley') {
    const mt = p.mountType ?? 1;
    const lbl = mt === 0 ? 'Movable Pulley (MA = 2)' : mt === 2 ? 'Fixed Floor Mount (MA = 1)' : 'Fixed Ceiling Mount (MA = 1)';
    return `${lbl} · Wheel ${Math.round(el.wheelAngle || 0)}°`;
  }
  if (el.presetId === 'cir-galv') {
    const d = p.deflection ?? 0;
    return d === 0 ? 'Null Deflection (Balanced Bridge!)' : `Needle Deflection: ${d > 0 ? `+${d}` : d}°`;
  }
  if (el.presetId === 'cir-voltmeter') {
    return `Reading: ${(((p.deflection ?? 60) / 100) * 10).toFixed(1)} V`;
  }
  if (el.presetId === 'cir-ammeter') {
    return `Current: ${(((p.deflection ?? 55) / 100) * 5).toFixed(2)} A`;
  }
  if (el.presetId === 'cir-switch' || el.presetId === 'cir-plug-key') {
    return (p.closed ?? 0) === 1 ? 'Circuit CLOSED' : 'Circuit OPEN';
  }
  if (el.presetId === 'cir-bulb') {
    return (p.lit ?? 1) === 1 ? 'Lamp ON (Incandescent Glow)' : 'Lamp OFF';
  }
  return null;
}

// Live multi-object pulley-wedge-weight-spring kinematics (full 2D string-constraint solver)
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

  const isPulleyEl = (el: BoardElement): el is ShapeElement =>
    el.kind === 'shape' && el.presetId === 'mech-pulley';
  const isWedgeEl = (el: BoardElement): el is ShapeElement =>
    el.kind === 'shape' && el.presetId === 'mech-wedge';

  const getWedgeSlopeInfo = (el: BoardElement): { ux: number; uy: number } | null => {
    if (isPulleyEl(el) || isWedgeEl(el)) return null;
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    const halfDiag = Math.hypot(el.width, el.height) * 0.55;

    for (const candidate of elMap.values()) {
      if (!isWedgeEl(candidate)) continue;
      const ports = getElementPortsWorld(candidate);
      const apex = ports.find((p) => p.id === 'apex');
      const base = ports.find((p) => p.id === 'base');
      if (!apex || !base) continue;

      const sx = apex.x - base.x;
      const sy = apex.y - base.y;
      const sLen = Math.hypot(sx, sy);
      if (sLen < 1e-3) continue;
      const ux = sx / sLen;
      const uy = sy / sLen;

      // Signed projection along hypotenuse from base -> apex and perpendicular distance
      const relX = cx - base.x;
      const relY = cy - base.y;
      const proj = relX * ux + relY * uy;
      const perp = Math.abs(relX * -uy + relY * ux);

      if (proj >= -36 && proj <= sLen + 36 && perp <= halfDiag + 28) {
        return { ux, uy };
      }
    }
    return null;
  };

  const applyDelta = (el: BoardElement, ddx: number, ddy: number) => {
    if (el.locked) return { dx: 0, dy: 0 };
    el.x += ddx;
    el.y += ddy;
    return { dx: ddx, dy: ddy };
  };

  const rootApplied = applyDelta(root, dx, dy);
  const mechConns = connectors.filter((c) => c.kind === 'string' || c.kind === 'spring');
  const visited = new Set<string>([movedId]);
  const queue: { id: string; shiftX: number; shiftY: number }[] = [
    { id: movedId, shiftX: rootApplied.dx, shiftY: rootApplied.dy },
  ];

  // If moving a wedge directly, carry any pulley mounted on its apex / connected via rigid bracket
  if (isWedgeEl(root) && (rootApplied.dx !== 0 || rootApplied.dy !== 0)) {
    const wedgePorts = getElementPortsWorld(root);
    const apexPort = wedgePorts.find((p) => p.id === 'apex');
    for (const candidate of elMap.values()) {
      if (visited.has(candidate.id) || candidate.locked) continue;
      const rigidlyLinked = connectors.some(
        (c) =>
          (c.kind === 'wire' || c.kind === 'wire-ortho') &&
          ((c.fromElementId === root.id && c.toElementId === candidate.id) ||
            (c.toElementId === root.id && c.fromElementId === candidate.id))
      );
      let mountedAtApex = false;
      if (isPulleyEl(candidate) && apexPort) {
        const pcx = candidate.x + candidate.width / 2;
        const pcy = candidate.y + candidate.height / 2;
        mountedAtApex = Math.hypot(pcx - apexPort.x, pcy - apexPort.y) <= Math.max(46, candidate.width * 0.75);
      }
      if (rigidlyLinked || mountedAtApex) {
        const applied = applyDelta(candidate, rootApplied.dx, rootApplied.dy);
        visited.add(candidate.id);
        queue.push({ id: candidate.id, shiftX: applied.dx, shiftY: applied.dy });
      }
    }
  }

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const currEl = elMap.get(curr.id);
    if (!currEl) continue;

    // Special handling when currEl IS a moving pulley (movable pulley or wedge-mounted pulley)
    if (isPulleyEl(currEl)) {
      const attached = mechConns.filter(
        (c) => c.fromElementId === currEl.id || c.toElementId === currEl.id
      );
      const lockedAnchor = attached.find((c) => {
        const otherId = c.fromElementId === currEl.id ? c.toElementId : c.fromElementId;
        const other = elMap.get(otherId);
        return Boolean(other?.locked);
      });

      let anchorDeltaLen = 0;
      if (lockedAnchor) {
        const anchorId =
          lockedAnchor.fromElementId === currEl.id ? lockedAnchor.toElementId : lockedAnchor.fromElementId;
        const anchorEl = elMap.get(anchorId);
        if (anchorEl) {
          const pPulleyNew = getElementPortsWorld(currEl).find(
            (p) => p.id === (lockedAnchor.fromElementId === currEl.id ? lockedAnchor.fromPortId : lockedAnchor.toPortId)
          );
          const pAnchor = getElementPortsWorld(anchorEl).find(
            (p) => p.id === (lockedAnchor.toElementId === anchorEl.id ? lockedAnchor.toPortId : lockedAnchor.fromPortId)
          );
          if (pPulleyNew && pAnchor) {
            const pPulleyOld = { x: pPulleyNew.x - curr.shiftX, y: pPulleyNew.y - curr.shiftY };
            const oldDist = Math.hypot(pAnchor.x - pPulleyOld.x, pAnchor.y - pPulleyOld.y);
            const newDist = Math.hypot(pAnchor.x - pPulleyNew.x, pAnchor.y - pPulleyNew.y);
            anchorDeltaLen = newDist - oldDist;
          }
        }
      }

      for (const c of attached) {
        const neighborId = c.fromElementId === currEl.id ? c.toElementId : c.fromElementId;
        if (visited.has(neighborId)) continue;
        const neighbor = elMap.get(neighborId);
        if (!neighbor || neighbor.locked) continue;

        const pPulleyNew = getElementPortsWorld(currEl).find(
          (p) => p.id === (c.fromElementId === currEl.id ? c.fromPortId : c.toPortId)
        );
        const pNeighbor = getElementPortsWorld(neighbor).find(
          (p) => p.id === (c.toElementId === neighbor.id ? c.toPortId : c.fromPortId)
        );
        if (!pPulleyNew || !pNeighbor) continue;

        const pulleyPortId = c.fromElementId === currEl.id ? c.fromPortId : c.toPortId;
        const pPulleyOld = { x: pPulleyNew.x - curr.shiftX, y: pPulleyNew.y - curr.shiftY };
        const vx = pPulleyOld.x - pNeighbor.x;
        const vy = pPulleyOld.y - pNeighbor.y;
        const vLen = Math.hypot(vx, vy) || 1;
        const ux = vx / vLen;
        const uy = vy / vLen;

        const compliance = c.extensible
          ? Math.max(0.25, Math.min(0.95, 100 / Math.max(40, c.stiffness)))
          : 1;

        let targetDx = 0;
        let targetDy = 0;

        if ((currEl.params.mountType ?? 1) === 0 && (pulleyPortId === 'bottom' || pulleyPortId === 'center')) {
          // Load suspended from movable pulley axle moves 1:1 with pulley
          targetDx = curr.shiftX * compliance;
          targetDy = curr.shiftY * compliance;
        } else if (lockedAnchor) {
          // Conserve total string length L1 + L2 = const around a moving pulley:
          // neighbor follows pulley translation PLUS compensates anchorDeltaLen toward pulley
          const slope = getWedgeSlopeInfo(neighbor);
          if (slope) {
            const pStart = { x: pNeighbor.x, y: pNeighbor.y };
            const curDist = Math.hypot(pPulleyNew.x - pStart.x, pPulleyNew.y - pStart.y);
            const targetDist = Math.max(12, Math.hypot(pPulleyOld.x - pStart.x, pPulleyOld.y - pStart.y) - anchorDeltaLen);
            const deltaDist = curDist - targetDist;
            const dot = slope.ux * ux + slope.uy * uy;
            const sMove = Math.abs(dot) > 0.15 ? (deltaDist / dot) * compliance : 0;
            targetDx = slope.ux * sMove;
            targetDy = slope.uy * sMove;
          } else {
            targetDx = (curr.shiftX + ux * anchorDeltaLen) * compliance;
            targetDy = (curr.shiftY + uy * anchorDeltaLen) * compliance;
          }
        } else {
          // Pulley carries its non-anchored string end when displaced rigidly (e.g. wedge mount)
          const slope = getWedgeSlopeInfo(neighbor);
          if (slope) {
            const proj = curr.shiftX * slope.ux + curr.shiftY * slope.uy;
            targetDx = slope.ux * proj * compliance;
            targetDy = slope.uy * proj * compliance;
          } else {
            targetDx = curr.shiftX * compliance;
            targetDy = curr.shiftY * compliance;
          }
        }

        const applied = applyDelta(neighbor, targetDx, targetDy);
        visited.add(neighbor.id);
        queue.push({ id: neighbor.id, shiftX: applied.dx, shiftY: applied.dy });
      }
      continue;
    }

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

      const paNew = getElementPortsWorld(currEl).find((p) =>
        p.id === (c.fromElementId === curr.id ? c.fromPortId : c.toPortId)
      );
      const pb = getElementPortsWorld(neighbor).find((p) =>
        p.id === (c.toElementId === neighbor.id ? c.toPortId : c.fromPortId)
      );
      if (!paNew || !pb) continue;

      const paOld = { x: paNew.x - curr.shiftX, y: paNew.y - curr.shiftY };
      const vx = pb.x - paOld.x;
      const vy = pb.y - paOld.y;
      const oldDist = Math.hypot(vx, vy);
      const ux = oldDist > 1e-3 ? vx / oldDist : 0;
      const uy = oldDist > 1e-3 ? vy / oldDist : -1;

      // Positive pulledLen => curr moved AWAY from neighbor (pulling rope taut across pulley/spring)
      const pulledLen = -(curr.shiftX * ux + curr.shiftY * uy);
      const newDist = Math.hypot(pb.x - paNew.x, pb.y - paNew.y);
      const slackCondition = c.kind === 'string' && c.allowSlack && newDist < c.restLength - 4 && pulledLen < 0;
      const compliance = c.extensible ? Math.max(0.25, Math.min(0.95, 100 / Math.max(40, c.stiffness))) : 1;

      if (isPulleyEl(neighbor)) {
        const isFixed = (neighbor.params.mountType ?? 1) !== 0;
        const rPx = Math.max(18, neighbor.params.radiusPx ?? 38);
        const pulleyCx = neighbor.x + neighbor.width / 2;
        const sideSign = paNew.x < pulleyCx ? -1 : 1;
        const angleDelta = ((pulledLen * compliance) / rPx) * (180 / Math.PI) * sideSign;
        neighbor.wheelAngle = (neighbor.wheelAngle || 0) + angleDelta;

        let pulleyDx = 0;
        let pulleyDy = 0;
        if (!isFixed && !neighbor.locked && !slackCondition) {
          // Movable pulley MA = 2 moves along string axis when pulled from a rim strand
          const pulleyPortId = c.toElementId === neighbor.id ? c.toPortId : c.fromPortId;
          if (pulleyPortId === 'bottom' || pulleyPortId === 'center') {
            const applied = applyDelta(neighbor, curr.shiftX * compliance, curr.shiftY * compliance);
            pulleyDx = applied.dx;
            pulleyDy = applied.dy;
          } else {
            const applied = applyDelta(
              neighbor,
              -ux * pulledLen * 0.5 * compliance,
              -uy * pulledLen * 0.5 * compliance
            );
            pulleyDx = applied.dx;
            pulleyDy = applied.dy;
          }
        }

        // Conserve total string length across all other rim segments of this pulley
        const otherConns = mechConns.filter(
          (oc) =>
            oc.id !== c.id &&
            (oc.fromElementId === neighbor.id || oc.toElementId === neighbor.id)
        );
        for (const oc of otherConns) {
          const oppId = oc.fromElementId === neighbor.id ? oc.toElementId : oc.fromElementId;
          if (visited.has(oppId)) continue;
          const oppEl = elMap.get(oppId);
          if (!oppEl || oppEl.locked) continue;

          const pRim = getElementPortsWorld(neighbor).find((p) =>
            p.id === (oc.fromElementId === neighbor.id ? oc.fromPortId : oc.toPortId)
          );
          const pOpp = getElementPortsWorld(oppEl).find((p) =>
            p.id === (oc.toElementId === oppEl.id ? oc.toPortId : oc.fromPortId)
          );
          if (!pRim || !pOpp) continue;

          const oppCompliance = oc.extensible ? 0.65 : 1;
          const ox = pRim.x - pOpp.x;
          const oy = pRim.y - pOpp.y;
          const oDist = Math.hypot(ox, oy);
          const wx = oDist > 1e-3 ? ox / oDist : 0;
          const wy = oDist > 1e-3 ? oy / oDist : -1;

          // If fixed pulley and curr moved toward pulley with allowSlack, string stays taut only if pulledLen >= 0
          const effectivePull = isFixed ? pulledLen : pulledLen * 0.5;
          if (slackCondition && oc.kind === 'string' && oc.allowSlack && effectivePull < 0) {
            continue;
          }

          let oppDx = pulleyDx;
          let oppDy = pulleyDy;

          // Project motion onto supporting wedge incline if oppEl rests on a wedge!
          const wedgeSlope = getWedgeSlopeInfo(oppEl);
          if (wedgeSlope) {
            const dot = wedgeSlope.ux * wx + wedgeSlope.uy * wy;
            const signProj = Math.abs(dot) > 0.15 ? Math.sign(dot) : 1;
            const denom = Math.max(0.25, Math.abs(dot));
            const slideDist = ((effectivePull * oppCompliance) / denom) * signProj;
            oppDx += wedgeSlope.ux * slideDist;
            oppDy += wedgeSlope.uy * slideDist;
          } else {
            oppDx += wx * effectivePull * oppCompliance;
            oppDy += wy * effectivePull * oppCompliance;
          }

          // Optional V/H string alignment ONLY when nearly vertical or horizontal & not on wedge
          if ((vhStrings || oc.orthoStrings) && !wedgeSlope) {
            if (Math.abs(ox) < 24 && Math.abs(oy) >= Math.abs(ox)) {
              oppDx += ox;
            } else if (Math.abs(oy) < 24 && Math.abs(ox) > Math.abs(oy)) {
              oppDy += oy;
            }
          }

          const oppApplied = applyDelta(oppEl, oppDx, oppDy);
          visited.add(oppId);
          queue.push({ id: oppId, shiftX: oppApplied.dx, shiftY: oppApplied.dy });
        }

        visited.add(neighbor.id);
      } else if (!slackCondition && !neighbor.locked) {
        let moveLen = pulledLen * compliance;
        if (c.kind === 'spring') {
          const minLen = c.restLength * (c.minCompressionRatio || 0.4);
          const maxLen = c.restLength * (c.maxStretchRatio || 2.2);
          if (newDist >= minLen && newDist <= maxLen) {
            moveLen *= 0.35;
          }
        }

        // Move neighbor directly along the string/spring axis (-u pulls neighbor toward curr)
        let targetDx = -ux * moveLen;
        let targetDy = -uy * moveLen;

        const wedgeSlope = getWedgeSlopeInfo(neighbor);
        if (wedgeSlope) {
          const proj = targetDx * wedgeSlope.ux + targetDy * wedgeSlope.uy;
          targetDx = wedgeSlope.ux * proj;
          targetDy = wedgeSlope.uy * proj;
        } else if (vhStrings || c.orthoStrings) {
          const dxPort = Math.abs(paNew.x - pb.x);
          const dyPort = Math.abs(paNew.y - pb.y);
          if (dxPort < 24 && dyPort >= dxPort) {
            targetDx += paNew.x - pb.x;
          } else if (dyPort < 24 && dxPort > dyPort) {
            targetDy += paNew.y - pb.y;
          }
        }

        const applied = applyDelta(neighbor, targetDx, targetDy);
        visited.add(neighbor.id);
        queue.push({ id: neighbor.id, shiftX: applied.dx, shiftY: applied.dy });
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
  const isMargin = el.renderStyle === 'margin';
  const hiddenDash = el.renderStyle === 'hollow' ? '4 3' : undefined;
  const p = el.params || {};
  const id = el.presetId;

  const labelPos = (key: string, dx: number, dy: number) => {
    const off = el.labelPositions?.[key];
    return { x: dx + (off?.x || 0), y: dy + (off?.y || 0) };
  };

  const txt = (x: number, y: number, val: string, size = 10.5, color = stroke, key?: string) => {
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
      const pt = labelPos(k, w * 0.5, 20 + idx * 13);
      return (
        <text
          key={k}
          x={pt.x}
          y={pt.y}
          fill={stroke}
          fontSize={10}
          fontFamily="IBM Plex Mono, monospace"
          fontWeight={600}
          textAnchor="middle"
        >
          {val}
        </text>
      );
    });
  };

  // --- MODULAR MECHANICS ---
  if (id === 'mech-pulley') {
    const mt = p.mountType ?? 1; // 0 movable, 1 ceiling, 2 floor
    const r = Math.min(w, h) * Math.min(0.42, Math.max(0.22, (p.radiusPx ?? 38) / Math.max(40, w)));
    const cx = w / 2;
    const cy = mt === 1 ? h * 0.54 : mt === 2 ? h * 0.46 : h * 0.5;
    const rot = el.wheelAngle || 0;
    const innerR = Math.max(8, r * 0.72);
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        {!isMargin && mt === 1 && (
          <>
            <line x1={cx - 24} y1={5} x2={cx + 24} y2={5} stroke={stroke} strokeWidth={3.2} />
            {[cx - 18, cx - 9, cx, cx + 9, cx + 18].map((hx) => (
              <line key={hx} x1={hx} y1={5} x2={hx + 5} y2={0} stroke="#64748B" strokeWidth={1.1} />
            ))}
            <line x1={cx} y1={5} x2={cx} y2={cy} stroke={stroke} strokeWidth={sw} />
          </>
        )}
        {!isMargin && mt === 2 && (
          <>
            <line x1={cx - 24} y1={h - 5} x2={cx + 24} y2={h - 5} stroke={stroke} strokeWidth={3.2} />
            <line x1={cx} y1={h - 5} x2={cx} y2={cy} stroke={stroke} strokeWidth={sw} />
          </>
        )}
        {!isMargin && mt === 0 && (
          <path d={`M ${cx} ${h - 6} L ${cx} ${cy}`} stroke={stroke} strokeWidth={sw} strokeDasharray="3 2" />
        )}
        <circle cx={cx} cy={cy} r={r} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
        {!isMargin && (
          <>
            <g transform={`rotate(${rot} ${cx} ${cy})`}>
              <circle cx={cx} cy={cy} r={innerR} fill="none" stroke={stroke} strokeWidth={1.1} strokeDasharray="4 3" opacity={0.6} />
              {[0, 120, 240].map((a) => (
                <line
                  key={a}
                  x1={cx}
                  y1={cy}
                  x2={cx + (innerR - 1) * Math.cos((a * Math.PI) / 180)}
                  y2={cy + (innerR - 1) * Math.sin((a * Math.PI) / 180)}
                  stroke={stroke}
                  strokeWidth={1.2}
                  opacity={0.4}
                />
              ))}
            </g>
            <circle cx={cx} cy={cy} r={5.5} fill="#FFFFFF" stroke={stroke} strokeWidth={1.8} />
            <circle cx={cx} cy={cy} r={2.2} fill={stroke} />
          </>
        )}
        {!isMargin && renderExtraCustomLabels([])}
      </svg>
    );
  }

  if (id === 'mech-string') {
    const gauge = p.gauge ?? 2.5;
    const showTension = (p.showTension ?? 1) === 1;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <line x1={w / 2} y1={4} x2={w / 2} y2={h - 4} stroke={stroke} strokeWidth={gauge} strokeDasharray={dash} />
        {!isMargin && (
          <>
            <circle cx={w / 2} cy={5} r={2.5} fill={stroke} />
            <circle cx={w / 2} cy={h - 5} r={2.5} fill={stroke} />
            {showTension && (
              <>
                <polygon points={`${w / 2},${h * 0.28} ${w / 2 - 4},${h * 0.36} ${w / 2 + 4},${h * 0.36}`} fill="#DC2626" />
                <polygon points={`${w / 2},${h * 0.72} ${w / 2 - 4},${h * 0.64} ${w / 2 + 4},${h * 0.64}`} fill="#DC2626" />
                {txt(w / 2 + 12, h / 2 + 3, el.labels.T || 'T', 10.5, '#DC2626', 'T')}
              </>
            )}
            {renderExtraCustomLabels(['T'])}
          </>
        )}
      </svg>
    );
  }

  if (id === 'mech-weight') {
    const hook = (p.hasHook ?? 1) === 1;
    const asp = (p.aspectPct ?? 80) / 100;
    const bw = Math.max(24, (w - 16) * asp);
    const bx = (w - bw) / 2;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        {hook && <path d={`M ${w / 2} 14 A 6 6 0 1 1 ${w / 2 + 0.1} 14`} fill="none" stroke={stroke} strokeWidth={sw} />}
        <rect x={bx} y={16} width={bw} height={h - 24} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
        {txt(w / 2, h / 2 + 6, `${el.labels.m || 'm'}=${p.massKg ?? 5}kg`, 10.5, stroke, 'm')}
        {renderExtraCustomLabels(['m'])}
      </svg>
    );
  }

  if (id === 'mech-wedge') {
    const deg = p.angleDeg ?? 35;
    const flip = (p.flip ?? 0) === 1;
    const slopeRise = Math.min(0.78, Math.max(0.24, Math.tan((deg * Math.PI) / 180) * 0.65));
    const topY = h * (0.9 - slopeRise);
    const baseY = h * 0.9;
    const lx = w * 0.1;
    const rx = w * 0.9;
    const pts = flip ? `${rx},${topY} ${rx},${baseY} ${lx},${baseY}` : `${lx},${topY} ${lx},${baseY} ${rx},${baseY}`;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <polygon points={pts} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
        <path
          d={
            flip
              ? `M ${lx + 24} ${baseY} A 24 24 0 0 0 ${lx + 19} ${baseY - 14}`
              : `M ${rx - 24} ${baseY} A 24 24 0 0 1 ${rx - 19} ${baseY - 14}`
          }
          fill="none"
          stroke="#DC2626"
          strokeWidth={1.4}
        />
        {txt(flip ? lx + 34 : rx - 34, baseY - 7, `${el.labels.theta || 'θ'}=${deg}°`, 10, '#DC2626', 'theta')}
        {renderExtraCustomLabels(['theta'])}
      </svg>
    );
  }

  if (id === 'mech-rod') {
    const pivX = w * (0.08 + 0.84 * ((p.pivotPct ?? 50) / 100));
    const thick = p.thickness ?? 12;
    const showPivot = (p.showPivot ?? 1) === 1;
    const by = h * 0.45 - thick / 2;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <rect x={w * 0.05} y={by} width={w * 0.9} height={thick} rx={3} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
        {showPivot && (
          <>
            <polygon
              points={`${pivX},${by + thick} ${pivX - 10},${by + thick + 18} ${pivX + 10},${by + thick + 18}`}
              fill="#F59E0B"
              stroke={stroke}
              strokeWidth={1.5}
            />
            <circle cx={pivX} cy={by + thick / 2} r={3.5} fill="#0F172A" />
          </>
        )}
        {txt(w / 2, by - 6, el.labels.L || 'L, M', 10.5, stroke, 'L')}
        {renderExtraCustomLabels(['L'])}
      </svg>
    );
  }

  if (id === 'mech-spring') {
    const coils = Math.max(4, Math.round(p.coils ?? 7));
    const amp = Math.min(w * 0.45, Math.max(6, (p.coilWidth ?? 18) * 0.7));
    const effH = Math.max(45, (h - 28) * ((p.stretchPct ?? 100) / 100));
    const pts: string[] = [`${w / 2},4`, `${w / 2},14`];
    for (let i = 0; i < coils; i++) {
      const y1 = 14 + ((i + 0.25) / coils) * effH;
      const y2 = 14 + ((i + 0.75) / coils) * effH;
      pts.push(`${w / 2 - amp},${y1.toFixed(1)}`, `${w / 2 + amp},${y2.toFixed(1)}`);
    }
    pts.push(`${w / 2},${14 + effH}`, `${w / 2},${Math.min(h - 4, 24 + effH)}`);
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <polyline points={pts.join(' ')} fill="none" stroke={stroke} strokeWidth={sw} />
        {txt(w - 6, h / 2, el.labels.k || 'k', 10.5, stroke, 'k')}
        {renderExtraCustomLabels(['k'])}
      </svg>
    );
  }

  // --- PHYSICS RAY OPTICS ---
  if (id === 'phy-convex-lens' || id === 'phy-concave-lens') {
    const isConvex = id === 'phy-convex-lens';
    const cx = w * ((p.lensPct ?? (isConvex ? 50 : 54)) / 100);
    const cy = h / 2;
    const f = p.focalLen ?? 30;
    const u = -(p.objDist ?? 52);
    const oh = p.objHeight ?? 34;
    const invF = isConvex ? 1 / f : -1 / f;
    const denom = invF + 1 / u;
    const v = Math.abs(denom) < 1e-4 ? (isConvex ? 999 : -f) : 1 / denom;
    const ih = Math.max(-h * 0.44, Math.min(h * 0.44, (v / u) * oh));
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
        {!isMargin && (
          <>
            <line x1={8} y1={cy} x2={w - 8} y2={cy} stroke="#475569" strokeWidth={1.1} />
            <line x1={cx} y1={10} x2={cx} y2={h - 10} stroke="#64748B" strokeWidth={1} strokeDasharray="3 3" />
          </>
        )}
        {isConvex ? (
          <path d={`M ${cx} 14 Q ${cx + 22} ${cy} ${cx} ${h - 14} Q ${cx - 22} ${cy} ${cx} 14 Z`} fill={lensFill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
        ) : (
          <path d={`M ${cx - 12} 14 Q ${cx - 2} ${cy} ${cx - 12} ${h - 14} L ${cx + 12} ${h - 14} Q ${cx + 2} ${cy} ${cx + 12} 14 Z`} fill={lensFill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
        )}
        {!isMargin && (
          <>
            <circle cx={cx - f} cy={cy} r={2.8} fill="#DC2626" />
            <circle cx={cx + f} cy={cy} r={2.8} fill="#DC2626" />
            <circle cx={cx} cy={cy} r={2.5} fill="#0F172A" />
            <line x1={objX} y1={cy} x2={objX} y2={cy - oh} stroke="#1D4ED8" strokeWidth={2.4} />
            <polygon points={`${objX},${cy - oh - 4} ${objX - 4},${cy - oh + 4} ${objX + 4},${cy - oh + 4}`} fill="#1D4ED8" />
            <line x1={objX} y1={cy - oh} x2={cx} y2={cy - oh} stroke="#EF4444" strokeWidth={1.5} />
            {isConvex ? (
              <>
                <line x1={cx} y1={cy - oh} x2={v > 0 ? cx + v : rayRightEndX} y2={v > 0 ? cy - ih : cy + ((rayRightEndX - cx) / f) * oh} stroke="#EF4444" strokeWidth={1.5} />
                {v < 0 && <line x1={cx} y1={cy - oh} x2={cx + v} y2={cy - ih} stroke="#EF4444" strokeWidth={1.3} strokeDasharray="4 3" />}
              </>
            ) : (
              <>
                <line x1={cx} y1={cy - oh} x2={rayRightEndX} y2={parallelRayEndY} stroke="#EF4444" strokeWidth={1.5} />
                <line x1={cx} y1={cy - oh} x2={cx - f} y2={cy} stroke="#EF4444" strokeWidth={1.3} strokeDasharray="4 3" />
              </>
            )}
            <line x1={objX} y1={cy - oh} x2={v > 0 && isConvex ? cx + v : rayRightEndX} y2={v > 0 && isConvex ? cy - ih : centerRayEndY} stroke="#16A34A" strokeWidth={1.4} />
            {v < 0 && isConvex && <line x1={objX} y1={cy - oh} x2={cx + v} y2={cy - ih} stroke="#16A34A" strokeWidth={1.3} strokeDasharray="4 3" />}
            {Math.abs(v) < 550 && (
              <>
                <line x1={cx + v} y1={cy} x2={cx + v} y2={cy - ih} stroke="#7C3AED" strokeWidth={2.2} strokeDasharray={v < 0 ? '4 2.5' : undefined} />
                {ih >= 0 ? (
                  <polygon points={`${cx + v},${cy - ih - 4} ${cx + v - 3.5},${cy - ih + 3} ${cx + v + 3.5},${cy - ih + 3}`} fill="#7C3AED" />
                ) : (
                  <polygon points={`${cx + v},${cy - ih + 4} ${cx + v - 3.5},${cy - ih - 3} ${cx + v + 3.5},${cy - ih - 3}`} fill="#7C3AED" />
                )}
              </>
            )}
            {txt(cx + 8, cy + 13, el.labels.O ?? 'O', 9.5, '#0F172A', 'O')}
            {txt(cx - f, cy + 14, el.labels.F1 ?? 'F₁', 9.5, '#DC2626', 'F1')}
            {txt(cx + f, cy + 14, el.labels.F2 ?? 'F₂', 9.5, '#DC2626', 'F2')}
            {txt(objX - 10, cy - oh / 2, el.labels.obj ?? 'AB', 9.5, '#1D4ED8', 'obj')}
            {Math.abs(v) < 550 && txt(cx + v, cy + (ih >= 0 ? -ih - 9 : -ih + 14), el.labels.img ?? "A'B'", 9.5, '#7C3AED', 'img')}
            {renderExtraCustomLabels(['O', 'F1', 'F2', 'obj', 'img'])}
          </>
        )}
      </svg>
    );
  }

  if (id === 'phy-concave-mirror' || id === 'phy-convex-mirror') {
    const isConcave = id === 'phy-concave-mirror';
    const px = w * ((p.mirrorPct ?? (isConcave ? 72 : 58)) / 100);
    const cy = h / 2;
    const fMag = p.focalLen ?? 34;
    const f = isConcave ? -fMag : fMag;
    const u = -(p.objDist ?? (isConcave ? 68 : 56));
    const oh = p.objHeight ?? 34;
    const denom = 1 / f - 1 / u;
    const v = Math.abs(denom) < 1e-4 ? -999 : 1 / denom;
    const ih = Math.max(-h * 0.44, Math.min(h * 0.44, (-v / u) * oh));
    const objX = px + u;
    const imgX = px + v;
    const curveDir = isConcave ? 16 : -16;

    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        {!isMargin && <line x1={8} y1={cy} x2={w - 8} y2={cy} stroke="#475569" strokeWidth={1.1} />}
        <path d={`M ${px - curveDir * 0.4} 18 Q ${px + curveDir} ${cy} ${px - curveDir * 0.4} ${h - 18}`} fill="none" stroke={stroke} strokeWidth={3} strokeDasharray={dash} />
        {!isMargin && (
          <>
            {[26, 44, 62, 80, 98, 116, 134, 152].filter((y) => y < h - 22).map((yy) => (
              <line key={yy} x1={px + 2} y1={yy} x2={px + 8} y2={yy - 5} stroke="#64748B" strokeWidth={1.2} />
            ))}
            <circle cx={px + f} cy={cy} r={2.8} fill="#DC2626" />
            <circle cx={px + 2 * f} cy={cy} r={2.8} fill="#0F172A" />
            <circle cx={px} cy={cy} r={2.5} fill="#0F172A" />
            <line x1={objX} y1={cy} x2={objX} y2={cy - oh} stroke="#1D4ED8" strokeWidth={2.4} />
            <polygon points={`${objX},${cy - oh - 4} ${objX - 4},${cy - oh + 4} ${objX + 4},${cy - oh + 4}`} fill="#1D4ED8" />
            <line x1={objX} y1={cy - oh} x2={px} y2={cy - oh} stroke="#EF4444" strokeWidth={1.5} />
            {v < 0 ? (
              <line x1={px} y1={cy - oh} x2={imgX} y2={cy - ih} stroke="#EF4444" strokeWidth={1.5} />
            ) : (
              <>
                <line x1={px} y1={cy - oh} x2={px - 90} y2={cy - oh - ((90) / Math.abs(f)) * oh * (isConcave ? -1 : 1)} stroke="#EF4444" strokeWidth={1.5} />
                <line x1={px} y1={cy - oh} x2={imgX} y2={cy - ih} stroke="#EF4444" strokeWidth={1.3} strokeDasharray="4 3" />
              </>
            )}
            <line x1={objX} y1={cy - oh} x2={px} y2={cy} stroke="#16A34A" strokeWidth={1.4} />
            <line x1={px} y1={cy} x2={v < 0 ? imgX : px - 80} y2={v < 0 ? cy - ih : cy + (80 / Math.abs(u)) * oh} stroke="#16A34A" strokeWidth={1.4} />
            {v > 0 && <line x1={px} y1={cy} x2={imgX} y2={cy - ih} stroke="#16A34A" strokeWidth={1.3} strokeDasharray="4 3" />}
            {Math.abs(v) < 400 && (
              <>
                <line x1={imgX} y1={cy} x2={imgX} y2={cy - ih} stroke="#7C3AED" strokeWidth={2.2} strokeDasharray={v > 0 ? '4 2.5' : undefined} />
                {ih >= 0 ? (
                  <polygon points={`${imgX},${cy - ih - 4} ${imgX - 3.5},${cy - ih + 3} ${imgX + 3.5},${cy - ih + 3}`} fill="#7C3AED" />
                ) : (
                  <polygon points={`${imgX},${cy - ih + 4} ${imgX - 3.5},${cy - ih - 3} ${imgX + 3.5},${cy - ih - 3}`} fill="#7C3AED" />
                )}
              </>
            )}
            {txt(px + 9, cy + 13, el.labels.P || 'P', 9.5, '#0F172A', 'P')}
            {txt(px + f, cy + 13, el.labels.F || 'F', 9.5, '#DC2626', 'F')}
            {txt(px + 2 * f, cy + 13, el.labels.C || 'C', 9.5, '#0F172A', 'C')}
            {renderExtraCustomLabels(['P', 'F', 'C', 'obj', 'img'])}
          </>
        )}
      </svg>
    );
  }

  if (id === 'phy-prism') {
    const A = p.apexAngle ?? 60;
    const incDeg = p.incidenceDeg ?? 45;
    const mu = (p.muX100 ?? 150) / 100;
    const halfARad = ((A / 2) * Math.PI) / 180;
    const tanHalfA = Math.max(0.15, Math.tan(halfARad));
    const prismHeight = Math.min(h - 34, Math.min(132, (w * 0.34) / tanHalfA));
    const halfBase = prismHeight * tanHalfA;

    const apexX = w / 2;
    const baseY = h - 22;
    const apexY = baseY - prismHeight;
    const leftX = apexX - halfBase;
    const rightX = apexX + halfBase;

    const tIn = 0.56;
    const pInX = apexX + (leftX - apexX) * tIn;
    const pInY = apexY + (baseY - apexY) * tIn;

    const normalLeftOut = Math.PI + halfARad;
    const normalLeftIn = halfARad;
    const normalRightOut = -halfARad;
    const normalRightIn = Math.PI - halfARad;

    const iRad = (incDeg * Math.PI) / 180;
    const incOriginAngle = normalLeftOut - iRad;
    const incForwardAngle = normalLeftIn - iRad;
    const rayStartX = pInX + Math.cos(incOriginAngle) * 56;
    const rayStartY = pInY + Math.sin(incOriginAngle) * 56;

    const r1Rad = Math.asin(Math.max(-0.99, Math.min(0.99, Math.sin(iRad) / mu)));
    const internalAngle = normalLeftIn - r1Rad;
    const dxR = Math.cos(internalAngle);
    const dyR = Math.sin(internalAngle);

    const fx = rightX - apexX;
    const fy = baseY - apexY;
    const crossRF = dxR * fy - dyR * fx;
    const tRightFace = Math.abs(crossRF) > 1e-4 ? ((apexX - pInX) * fy - (apexY - pInY) * fx) / crossRF : 1e6;
    const sRightFace = Math.abs(crossRF) > 1e-4 ? ((apexX - pInX) * dyR - (apexY - pInY) * dxR) / crossRF : -1;
    const hitsRightFace = tRightFace > 1 && sRightFace >= 0.04 && sRightFace <= 0.99;

    let pOutX = pInX + dxR * 50;
    let pOutY = pInY + dyR * 50;
    let rayEndX = pOutX + 50;
    let rayEndY = pOutY + 20;
    let isTir = false;
    let emergentAngle = internalAngle;
    let showRightNormal = true;

    if (hitsRightFace) {
      pOutX = pInX + dxR * tRightFace;
      pOutY = pInY + dyR * tRightFace;
      const r2Rad = (A * Math.PI) / 180 - r1Rad;
      const sinE = mu * Math.sin(r2Rad);
      isTir = Math.abs(sinE) > 1;
      if (!isTir) {
        const eRad = Math.asin(sinE);
        emergentAngle = normalRightOut + eRad;
        rayEndX = pOutX + Math.cos(emergentAngle) * 56;
        rayEndY = pOutY + Math.sin(emergentAngle) * 56;
      } else {
        const reflectedAngle = normalRightIn - r2Rad;
        emergentAngle = reflectedAngle;
        const rdx = Math.cos(reflectedAngle);
        const rdy = Math.sin(reflectedAngle);
        const tBase = rdy > 0.05 ? (baseY - pOutY) / rdy : 55;
        const segLen = Math.max(20, Math.min(72, tBase + 14));
        rayEndX = pOutX + rdx * segLen;
        rayEndY = pOutY + rdy * segLen;
      }
    } else {
      showRightNormal = false;
      const tBase = dyR > 0.05 ? (baseY - pInY) / dyR : 45;
      pOutX = Math.max(leftX + 4, Math.min(rightX - 4, pInX + dxR * tBase));
      pOutY = baseY;
      rayEndX = pOutX + dxR * 28;
      rayEndY = pOutY + Math.max(12, dyR * 28);
    }

    let devX = pInX + Math.cos(incForwardAngle) * 60;
    let devY = pInY + Math.sin(incForwardAngle) * 60;
    let hasDevIntersection = false;
    if (hitsRightFace && !isTir) {
      const d1x = Math.cos(incForwardAngle);
      const d1y = Math.sin(incForwardAngle);
      const d2x = Math.cos(emergentAngle);
      const d2y = Math.sin(emergentAngle);
      const det = d1x * -d2y - d1y * -d2x;
      if (Math.abs(det) > 1e-3) {
        const rhsX = pOutX - pInX;
        const rhsY = pOutY - pInY;
        const t1 = (rhsX * -d2y - rhsY * -d2x) / det;
        if (t1 > 8 && t1 < 130) {
          devX = pInX + d1x * t1;
          devY = pInY + d1y * t1;
          hasDevIntersection = true;
        }
      }
    }

    const rayArrowPoints = (x1: number, y1: number, x2: number, y2: number, frac = 0.52) => {
      const mx = x1 + (x2 - x1) * frac;
      const my = y1 + (y2 - y1) * frac;
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const len = 6.2;
      const spread = 0.48;
      const ax = mx - Math.cos(ang - spread) * len;
      const ay = my - Math.sin(ang - spread) * len;
      const bx = mx - Math.cos(ang + spread) * len;
      const by = my - Math.sin(ang + spread) * len;
      return `${ax.toFixed(1)},${ay.toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}`;
    };

    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <polygon points={`${apexX},${apexY} ${leftX},${baseY} ${rightX},${baseY}`} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
        {!isMargin && (
          <>
            <polyline
              points={`${rayStartX},${rayStartY} ${pInX},${pInY} ${pOutX},${pOutY} ${rayEndX},${rayEndY}`}
              fill="none"
              stroke="#DC2626"
              strokeWidth={2}
              strokeLinejoin="round"
            />
            <polyline points={rayArrowPoints(rayStartX, rayStartY, pInX, pInY, 0.55)} fill="none" stroke="#DC2626" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={rayArrowPoints(pInX, pInY, pOutX, pOutY, 0.52)} fill="none" stroke="#DC2626" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={rayArrowPoints(pOutX, pOutY, rayEndX, rayEndY, 0.56)} fill="none" stroke="#DC2626" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
            <line
              x1={pInX}
              y1={pInY}
              x2={hasDevIntersection ? devX + Math.cos(incForwardAngle) * 24 : pInX + Math.cos(incForwardAngle) * 60}
              y2={hasDevIntersection ? devY + Math.sin(incForwardAngle) * 24 : pInY + Math.sin(incForwardAngle) * 60}
              stroke="#DC2626"
              strokeWidth={1.15}
              strokeDasharray="4 3"
              opacity={0.72}
            />
            {hitsRightFace && !isTir && (
              <line
                x1={pOutX}
                y1={pOutY}
                x2={hasDevIntersection ? devX : pOutX - Math.cos(emergentAngle) * 50}
                y2={hasDevIntersection ? devY : pOutY - Math.sin(emergentAngle) * 50}
                stroke="#DC2626"
                strokeWidth={1.15}
                strokeDasharray="4 3"
                opacity={0.72}
              />
            )}
            {hasDevIntersection && <circle cx={devX} cy={devY} r={2.3} fill="#DC2626" opacity={0.85} />}
            <line x1={pInX + Math.cos(normalLeftOut) * 25} y1={pInY + Math.sin(normalLeftOut) * 25} x2={pInX + Math.cos(normalLeftIn) * 27} y2={pInY + Math.sin(normalLeftIn) * 27} stroke="#64748B" strokeWidth={1.1} strokeDasharray="3 3" />
            {showRightNormal && (
              <line x1={pOutX + Math.cos(normalRightOut) * 25} y1={pOutY + Math.sin(normalRightOut) * 25} x2={pOutX + Math.cos(normalRightIn) * 27} y2={pOutY + Math.sin(normalRightIn) * 27} stroke="#64748B" strokeWidth={1.1} strokeDasharray="3 3" />
            )}
            {txt(apexX, Math.max(11, apexY - 4), `${el.labels.A || 'A'}=${A}°`, 10, stroke, 'A')}
            {renderExtraCustomLabels(['A'])}
          </>
        )}
      </svg>
    );
  }

  if (id === 'phy-ydse') {
    const sd = p.slitD ?? 42;
    const scrX = Math.min(w - 22, 60 + (p.screenDist ?? 155));
    const py = p.screenY ?? 62;
    const slitX = 85;
    const s1y = h / 2 - sd / 2;
    const s2y = h / 2 + sd / 2;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <circle cx={26} cy={h / 2} r={5} fill="#F59E0B" />
        <line x1={26} y1={h / 2} x2={slitX} y2={s1y} stroke="#F59E0B" strokeWidth={1.3} strokeDasharray="3 3" />
        <line x1={26} y1={h / 2} x2={slitX} y2={s2y} stroke="#F59E0B" strokeWidth={1.3} strokeDasharray="3 3" />
        {/* Slits wall */}
        <line x1={slitX} y1={16} x2={slitX} y2={s1y - 4} stroke={stroke} strokeWidth={3} />
        <line x1={slitX} y1={s1y + 4} x2={slitX} y2={s2y - 4} stroke={stroke} strokeWidth={3} />
        <line x1={slitX} y1={s2y + 4} x2={slitX} y2={h - 16} stroke={stroke} strokeWidth={3} />
        {/* Screen */}
        <line x1={scrX} y1={14} x2={scrX} y2={h - 14} stroke={stroke} strokeWidth={3} />
        {/* Interfering rays */}
        <line x1={slitX} y1={s1y} x2={scrX} y2={py} stroke="#2563EB" strokeWidth={1.6} />
        <line x1={slitX} y1={s2y} x2={scrX} y2={py} stroke="#DC2626" strokeWidth={1.6} />
        <circle cx={scrX} cy={py} r={4} fill="#7C3AED" />
        {txt(slitX - 12, s1y, 'S₁', 9.5)}
        {txt(slitX - 12, s2y + 6, 'S₂', 9.5)}
        {txt(scrX + 12, py + 3, 'P(y)', 9.5, '#7C3AED')}
        {renderExtraCustomLabels(['s', 's1', 's2', 'd', 'D'])}
      </svg>
    );
  }

  if (id === 'phy-wheatstone') {
    const cx = w / 2;
    const cy = h / 2;
    const dx = w * 0.34;
    const dy = h * 0.34;
    const bal = (p.rP || 10) * (p.rS || 20) - (p.rQ || 10) * (p.rR || 20);
    const needle = Math.max(-35, Math.min(35, bal * 0.15));
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <polygon points={`${cx},${cy - dy} ${cx + dx},${cy} ${cx},${cy + dy} ${cx - dx},${cy}`} fill="none" stroke={stroke} strokeWidth={sw} />
        <line x1={cx} y1={cy - dy} x2={cx} y2={cy + dy} stroke={stroke} strokeWidth={1.5} />
        <circle cx={cx} cy={cy} r={14} fill={fill} stroke={stroke} strokeWidth={sw} />
        <line x1={cx} y1={cy + 6} x2={cx + Math.sin((needle * Math.PI) / 180) * 10} y2={cy - Math.cos((needle * Math.PI) / 180) * 10} stroke="#DC2626" strokeWidth={1.8} />
        {txt(cx - dx * 0.56, cy - dy * 0.56, `P=${p.rP ?? 10}`, 9.5)}
        {txt(cx + dx * 0.56, cy - dy * 0.56, `Q=${p.rQ ?? 10}`, 9.5)}
        {txt(cx - dx * 0.56, cy + dy * 0.65, `R=${p.rR ?? 20}`, 9.5)}
        {txt(cx + dx * 0.56, cy + dy * 0.65, `S=${p.rS ?? 20}`, 9.5)}
        {renderExtraCustomLabels(['P', 'Q', 'R', 'S', 'G'])}
      </svg>
    );
  }

  if (id === 'phy-lcr') {
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <rect x={24} y={32} width={w - 48} height={h - 62} fill="none" stroke={stroke} strokeWidth={sw} />
        {/* L coil */}
        <path d="M 48 32 Q 56 18 64 32 Q 72 18 80 32 Q 88 18 96 32" fill="none" stroke="#2563EB" strokeWidth={2.2} />
        {/* C plates */}
        <line x1={w * 0.48} y1={20} x2={w * 0.48} y2={44} stroke="#16A34A" strokeWidth={2.5} />
        <line x1={w * 0.53} y1={20} x2={w * 0.53} y2={44} stroke="#16A34A" strokeWidth={2.5} />
        {/* R zigzag */}
        <polyline points={`${w * 0.65},32 ${w * 0.68},24 ${w * 0.72},40 ${w * 0.76},24 ${w * 0.8},32`} fill="none" stroke="#DC2626" strokeWidth={2} />
        {/* AC source bottom */}
        <circle cx={w / 2} cy={h - 30} r={14} fill="#FFFFFF" stroke={stroke} strokeWidth={2} />
        <path d={`M ${w / 2 - 7} ${h - 30} Q ${w / 2 - 3.5} ${h - 36} ${w / 2} ${h - 30} T ${w / 2 + 7} ${h - 30}`} fill="none" stroke={stroke} strokeWidth={1.6} />
        {txt(72, 14, el.labels.L || 'L', 10, '#2563EB', 'L')}
        {txt(w * 0.505, 14, el.labels.C || 'C', 10, '#16A34A', 'C')}
        {txt(w * 0.725, 14, el.labels.R || 'R', 10, '#DC2626', 'R')}
        {renderExtraCustomLabels(['L', 'C', 'R', 'ac'])}
      </svg>
    );
  }

  if (id === 'phy-incline-fbd') {
    const thetaDeg = Math.max(15, Math.min(60, p.angle ?? 32));
    const rad = (thetaDeg * Math.PI) / 180;
    const sinT = Math.sin(rad);
    const cosT = Math.cos(rad);
    const tanT = Math.tan(rad);
    const deltaS = Math.max(-30, Math.min(30, p.stringSlide ?? p.stringPos ?? 0));
    const m1 = Math.max(1, p.m1 ?? 5);
    const m2 = Math.max(1, p.m2 ?? 4);
    const mu = Math.max(0, Math.min(0.8, p.mu ?? 0.2));
    const showResolved = (p.showResolved ?? 1) > 0;

    // Wedge Geometry: Right-angled wedge from bottom-left (20, 174) to bottom-right (152, 174) and apex (152, apexY)
    // where apexY = 174 - clamp(132 * tan(θ), 46, 138)
    const run = 132;
    const rawH = run * tanT;
    const wedgeH = Math.max(46, Math.min(138, rawH));
    const apexY = 174 - wedgeH;

    // Exact Slope & Normal Unit Vectors:
    // Up-slope unit vector: u = (run / L, -wedgeH / L)
    // Outward normal unit vector: n = (uy, -ux) (points up-left)
    const L = Math.hypot(run, wedgeH);
    const ux = run / L;
    const uy = -wedgeH / L;
    const nx = uy;
    const ny = -ux;

    // Block m1 Aligned Flush to Slope:
    // Place block center at contact + n * (m1H / 2) where contact = bottomLeft + u * sCenter,
    // and rotate rectangle by -θ degrees around center (m1Cx, m1Cy)
    const m1W = 24;
    const m1H = 14;
    const sCenterBase = L * 0.48;
    const sCenter = Math.max(16, Math.min(L - 26, sCenterBase + deltaS));
    const contactX = 20 + ux * sCenter;
    const contactY = 174 + uy * sCenter;
    const m1Cx = contactX + nx * (m1H / 2);
    const m1Cy = contactY + ny * (m1H / 2);

    const m1FrontX = m1Cx + ux * (m1W / 2);
    const m1FrontY = m1Cy + uy * (m1W / 2);

    // Apex Pulley & Inextensible String Coupling:
    // Mount frictionless pulley wheel (r = 9.5) on bracket slightly above-right of wedge apex (158, apexY - 6)
    const pulleyX = 158;
    const pulleyY = apexY - 6;
    const r = 9.5;
    const pulleyTanX = pulleyX + nx * r;
    const pulleyTanY = pulleyY + ny * r;
    const pulleyRightX = pulleyX + r;
    const pulleyRightY = pulleyY;

    // Hanging block m2
    const m2W = 18;
    const m2H = 18;
    const drop0 = apexY - 6 + 36;
    const m2TopY = Math.max(apexY + 8, Math.min(174 - m2H, drop0 + deltaS));
    const m2TopX = pulleyRightX;
    const m2Cx = m2TopX;
    const m2Cy = m2TopY + m2H / 2;

    const spokeRot = (deltaS / r) * (180 / Math.PI);

    // Live computed physics
    const g = 9.8;
    const N = m1 * g * cosT;
    const w1Par = m1 * g * sinT;
    const w2 = m2 * g;
    const fMax = mu * N;
    const netDrive = w2 - w1Par;
    let accel = 0;
    let tension = 0;
    let motionDir = 'Static Equilibrium';
    let fDir = 0;

    if (Math.abs(netDrive) <= fMax) {
      accel = 0;
      tension = w2;
      motionDir = 'Static Equilibrium';
      fDir = netDrive > 0 ? -1 : netDrive < 0 ? 1 : 0;
    } else if (netDrive > fMax) {
      accel = ((m2 - m1 * (sinT + mu * cosT)) * g) / (m1 + m2);
      tension = m2 * (g - accel);
      motionDir = 'm₁ up / m₂ down';
      fDir = -1;
    } else {
      accel = ((m1 * (sinT - mu * cosT) - m2) * g) / (m1 + m2);
      tension = m2 * (g + accel);
      motionDir = 'm₁ down / m₂ up';
      fDir = 1;
    }

    const lenN = 22;
    const lenT = 22;
    const lenW1 = 26;
    const lenW1Cos = lenW1 * cosT;
    const lenW1Sin = lenW1 * sinT;
    const lenF = 16;
    const lenM2T = 20;
    const lenM2W = 22;

    return (
      <svg width={w} height={h} viewBox="0 0 200 200" className="overflow-visible select-none">
        <defs>
          <marker id="fbd-arr-em" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#10b981" />
          </marker>
          <marker id="fbd-arr-bl" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#3b82f6" />
          </marker>
          <marker id="fbd-arr-sl" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#334155" />
          </marker>
          <marker id="fbd-arr-rd" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#ef4444" />
          </marker>
          <marker id="fbd-arr-am" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#f59e0b" />
          </marker>
        </defs>

        {/* Live computed physics banner */}
        <rect x="8" y="5" width="184" height="15" rx="3" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.8" />
        <text x="11" y="16" fontSize="5.2" fontWeight="bold" fill="#0f172a" fontFamily="monospace">
          a={accel.toFixed(2)}m/s² T={tension.toFixed(1)}N N={N.toFixed(1)}N [{motionDir}]
        </text>

        {/* Ground baseline */}
        <line x1="8" y1="174" x2="192" y2="174" stroke="#94a3b8" strokeWidth="1" strokeDasharray="3 3" />

        {/* Right-angled wedge from bottom-left (20, 174) to bottom-right (152, 174) and apex (152, apexY) */}
        <polygon points={`20,174 152,174 152,${apexY}`} fill={fill || 'rgba(56,189,248,0.12)'} stroke={stroke} strokeWidth={sw} />

        {/* 90° square marker at bottom-right corner */}
        <path d="M 142 174 L 142 164 L 152 164" fill="none" stroke="#64748b" strokeWidth="1" />

        {/* Angle arc θ at bottom-left corner */}
        <path d={`M ${20 + 26} 174 A 26 26 0 0 0 ${20 + ux * 26} ${174 + uy * 26}`} fill="none" stroke="#f59e0b" strokeWidth="1.2" />
        <text x={20 + 28} y={174 - 4} fontSize="7" fill="#d97706" fontWeight="bold" fontFamily="monospace">
          θ={Math.round(thetaDeg)}°
        </text>

        {/* Pulley Bracket */}
        <line x1="152" y1={apexY} x2={pulleyX} y2={pulleyY} stroke="#64748b" strokeWidth="2.2" strokeLinecap="round" />

        {/* Pulley Wheel & Spoke rotation */}
        <circle cx={pulleyX} cy={pulleyY} r={r} fill="#f1f5f9" stroke="#334155" strokeWidth="1.3" />
        <g transform={`rotate(${spokeRot}, ${pulleyX}, ${pulleyY})`}>
          <line x1={pulleyX - r + 1} y1={pulleyY} x2={pulleyX + r - 1} y2={pulleyY} stroke="#94a3b8" strokeWidth="0.8" />
          <line x1={pulleyX} y1={pulleyY - r + 1} x2={pulleyX} y2={pulleyY + r - 1} stroke="#94a3b8" strokeWidth="0.8" />
        </g>
        <circle cx={pulleyX} cy={pulleyY} r="1.6" fill="#0284c7" />

        {/* String Segment 1 & Arc & Segment 2 */}
        <line x1={m1FrontX} y1={m1FrontY} x2={pulleyTanX} y2={pulleyTanY} stroke="#0f172a" strokeWidth="1.3" />
        <path d={`M ${pulleyTanX} ${pulleyTanY} A ${r} ${r} 0 0 1 ${pulleyRightX} ${pulleyRightY}`} fill="none" stroke="#0f172a" strokeWidth="1.3" />
        <line x1={pulleyRightX} y1={pulleyRightY} x2={m2TopX} y2={m2TopY} stroke="#0f172a" strokeWidth="1.3" />

        {/* Block m1 Aligned Flush to Slope */}
        <g transform={`rotate(${-thetaDeg}, ${m1Cx}, ${m1Cy})`}>
          <rect x={m1Cx - m1W / 2} y={m1Cy - m1H / 2} width={m1W} height={m1H} rx="2" fill="rgba(37,99,235,0.2)" stroke="#2563eb" strokeWidth="1.4" />
          <text x={m1Cx} y={m1Cy + 2.5} textAnchor="middle" fontSize="6.5" fontWeight="bold" fill="#1e40af" fontFamily="monospace">
            {el.labels.m1 || `m₁=${m1}`}
          </text>
        </g>

        {/* Hanging Block m2 */}
        <rect x={m2TopX - m2W / 2} y={m2TopY} width={m2W} height={m2H} rx="2" fill="rgba(239,68,68,0.18)" stroke="#dc2626" strokeWidth="1.4" />
        <text x={m2Cx} y={m2Cy + 2.5} textAnchor="middle" fontSize="6.5" fontWeight="bold" fill="#b91c1c" fontFamily="monospace">
          {el.labels.m2 || `m₂=${m2}`}
        </text>

        {/* Force Vectors on m1 */}
        <line x1={m1Cx} y1={m1Cy} x2={m1Cx + nx * lenN} y2={m1Cy + ny * lenN} stroke="#10b981" strokeWidth="1.4" markerEnd="url(#fbd-arr-em)" />
        <text x={m1Cx + nx * (lenN + 5)} y={m1Cy + ny * (lenN + 5)} fontSize="6.5" fill="#059669" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
          {el.labels.N || 'N'}
        </text>

        <line x1={m1Cx} y1={m1Cy} x2={m1Cx + ux * lenT} y2={m1Cy + uy * lenT} stroke="#3b82f6" strokeWidth="1.4" markerEnd="url(#fbd-arr-bl)" />
        <text x={m1Cx + ux * (lenT + 5) + nx * 4} y={m1Cy + uy * (lenT + 5) + ny * 4} fontSize="6.5" fill="#2563eb" fontWeight="bold" fontFamily="monospace">
          {el.labels.T || 'T'}
        </text>

        <line x1={m1Cx} y1={m1Cy} x2={m1Cx} y2={m1Cy + lenW1} stroke="#334155" strokeWidth="1.4" markerEnd="url(#fbd-arr-sl)" />
        <text x={m1Cx + 3} y={m1Cy + lenW1 + 6} fontSize="6" fill="#334155" fontWeight="bold" fontFamily="monospace">
          m₁g
        </text>

        {showResolved && (
          <>
            <line x1={m1Cx} y1={m1Cy} x2={m1Cx - nx * lenW1Cos} y2={m1Cy - ny * lenW1Cos} stroke="#64748b" strokeWidth="1.1" strokeDasharray="2 2" markerEnd="url(#fbd-arr-sl)" />
            <text x={m1Cx - nx * (lenW1Cos + 4)} y={m1Cy - ny * (lenW1Cos + 4)} fontSize="5" fill="#475569" fontFamily="monospace">
              m₁g cosθ
            </text>
            <line x1={m1Cx} y1={m1Cy} x2={m1Cx - ux * lenW1Sin} y2={m1Cy - uy * lenW1Sin} stroke="#ef4444" strokeWidth="1.1" strokeDasharray="2 2" markerEnd="url(#fbd-arr-rd)" />
            <text x={m1Cx - ux * (lenW1Sin + 4)} y={m1Cy - uy * (lenW1Sin + 4)} fontSize="5" fill="#dc2626" fontFamily="monospace">
              m₁g sinθ
            </text>
          </>
        )}

        {fDir !== 0 && (
          <>
            <line x1={m1Cx} y1={m1Cy} x2={m1Cx + (fDir > 0 ? ux : -ux) * lenF} y2={m1Cy + (fDir > 0 ? uy : -uy) * lenF} stroke="#f59e0b" strokeWidth="1.4" markerEnd="url(#fbd-arr-am)" />
            <text x={m1Cx + (fDir > 0 ? ux : -ux) * (lenF + 5) + nx * 5} y={m1Cy + (fDir > 0 ? uy : -uy) * (lenF + 5) + ny * 5} fontSize="5.5" fill="#d97706" fontWeight="bold" fontFamily="monospace">
              {el.labels.f || 'f=μN'}
            </text>
          </>
        )}

        {/* Force Vectors on m2 */}
        <line x1={m2Cx} y1={m2Cy} x2={m2Cx} y2={m2Cy - lenM2T} stroke="#3b82f6" strokeWidth="1.4" markerEnd="url(#fbd-arr-bl)" />
        <text x={m2Cx + 3} y={m2Cy - lenM2T + 3} fontSize="6" fill="#2563eb" fontWeight="bold" fontFamily="monospace">
          T
        </text>

        <line x1={m2Cx} y1={m2Cy} x2={m2Cx} y2={m2Cy + lenM2W} stroke="#ef4444" strokeWidth="1.4" markerEnd="url(#fbd-arr-rd)" />
        <text x={m2Cx + 3} y={m2Cy + lenM2W} fontSize="6" fill="#dc2626" fontWeight="bold" fontFamily="monospace">
          m₂g
        </text>

        {renderExtraCustomLabels(['m1', 'm2', 'N', 'T', 'f'])}
      </svg>
    );
  }

  if (id === 'phy-solenoid') {
    const turns = Math.round(p.turns ?? 7);
    const spread = p.fieldSpread ?? 40;
    const step = (w - 60) / turns;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        {/* Field loops */}
        <ellipse cx={w / 2} cy={h / 2} rx={w * 0.44} ry={spread} fill="none" stroke="#3B82F6" strokeWidth={1.2} strokeDasharray="4 3" />
        <ellipse cx={w / 2} cy={h / 2} rx={w * 0.42} ry={spread * 0.55} fill="none" stroke="#3B82F6" strokeWidth={1.2} strokeDasharray="4 3" />
        <line x1={12} y1={h / 2} x2={w - 12} y2={h / 2} stroke="#DC2626" strokeWidth={1.6} />
        <rect x={28} y={h / 2 - 14} width={w - 56} height={28} rx={3} fill={fill} stroke={stroke} strokeWidth={1.4} />
        {Array.from({ length: turns }, (_, i) => (
          <ellipse key={i} cx={32 + (i + 0.5) * step} cy={h / 2} rx={step * 0.36} ry={20} fill="none" stroke={stroke} strokeWidth={2} />
        ))}
        {txt(w / 2, 14, el.labels.B || 'B = μ₀nI', 10, '#2563EB', 'B')}
        {renderExtraCustomLabels(['B'])}
      </svg>
    );
  }

  if (id === 'phy-pn-diode') {
    const dep = p.biasWidth ?? 32;
    const cx = w / 2;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <rect x={28} y={24} width={cx - 28 - dep / 2} height={h - 60} fill="rgba(59,130,246,0.22)" stroke={stroke} strokeWidth={sw} />
        <rect x={cx - dep / 2} y={24} width={dep} height={h - 60} fill="rgba(245,158,11,0.28)" stroke="#D97706" strokeWidth={1.5} strokeDasharray="3 2" />
        <rect x={cx + dep / 2} y={24} width={w - 28 - (cx + dep / 2)} height={h - 60} fill="rgba(16,185,129,0.22)" stroke={stroke} strokeWidth={sw} />
        <line x1={10} y1={h / 2 - 6} x2={28} y2={h / 2 - 6} stroke={stroke} strokeWidth={2} />
        <line x1={w - 28} y1={h / 2 - 6} x2={w - 10} y2={h / 2 - 6} stroke={stroke} strokeWidth={2} />
        {txt(54, h / 2 - 2, 'P (+)', 11, '#1D4ED8', 'P')}
        {txt(w - 54, h / 2 - 2, 'N (-)', 11, '#047857', 'N')}
        {txt(cx, h - 14, 'Depletion Layer', 9.5, '#B45309')}
        {renderExtraCustomLabels(['P', 'N'])}
      </svg>
    );
  }

  // --- MODULAR CIRCUITS & MAGNETISM ---
  if (id === 'cir-galv' || id === 'cir-voltmeter' || id === 'cir-ammeter') {
    const lblKey = id === 'cir-galv' ? 'g' : id === 'cir-voltmeter' ? 'v' : 'a';
    const sym = el.labels[lblKey] || (id === 'cir-galv' ? 'G' : id === 'cir-voltmeter' ? 'V' : 'A');
    const rawVal = p.deflection ?? (id === 'cir-galv' ? 0 : 55);
    const angleDeg = id === 'cir-galv' ? rawVal : -45 + (rawVal / 100) * 90;
    const cx = w / 2;
    const cy = h / 2;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <line x1={6} y1={cy} x2={cx - 24} y2={cy} stroke={stroke} strokeWidth={sw} />
        <line x1={cx + 24} y1={cy} x2={w - 6} y2={cy} stroke={stroke} strokeWidth={sw} />
        <circle cx={cx} cy={cy} r={24} fill={fill} stroke={stroke} strokeWidth={sw} />
        <line x1={cx} y1={cy + 8} x2={cx + Math.sin((angleDeg * Math.PI) / 180) * 18} y2={cy - Math.cos((angleDeg * Math.PI) / 180) * 18} stroke="#DC2626" strokeWidth={1.9} />
        {txt(cx, cy + 16, sym, 11.5, stroke, lblKey)}
        {renderExtraCustomLabels([lblKey])}
      </svg>
    );
  }

  if (id === 'cir-resistor') {
    const peaks = p.peaks ?? 5;
    const step = (w - 36) / peaks;
    const pts = [`6,${h / 2}`, `18,${h / 2}`];
    for (let i = 0; i < peaks; i++) {
      pts.push(`${18 + (i + 0.5) * step},${i % 2 === 0 ? h / 2 - 12 : h / 2 + 12}`);
    }
    pts.push(`${w - 18},${h / 2}`, `${w - 6},${h / 2}`);
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <polyline points={pts.join(' ')} fill="none" stroke={stroke} strokeWidth={sw} />
        {txt(w / 2, 13, el.labels.R || 'R', 11, stroke, 'R')}
        {renderExtraCustomLabels(['R'])}
      </svg>
    );
  }

  if (id === 'cir-switch') {
    const closed = (p.closed ?? 0) === 1;
    const cy = h * 0.65;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <line x1={6} y1={cy} x2={w * 0.3} y2={cy} stroke={stroke} strokeWidth={sw} />
        <line x1={w * 0.7} y1={cy} x2={w - 6} y2={cy} stroke={stroke} strokeWidth={sw} />
        <circle cx={w * 0.3} cy={cy} r={3.5} fill={stroke} />
        <circle cx={w * 0.7} cy={cy} r={3.5} fill={stroke} />
        <line x1={w * 0.3} y1={cy} x2={w * 0.7} y2={closed ? cy : cy - 22} stroke="#2563EB" strokeWidth={2.5} strokeLinecap="round" />
        {txt(w / 2, 16, el.labels.s || 'S', 11, stroke, 's')}
        {renderExtraCustomLabels(['s'])}
      </svg>
    );
  }

  if (id === 'cir-plug-key') {
    const closed = (p.closed ?? 1) === 1;
    const cy = h * 0.55;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <line x1={6} y1={cy} x2={w * 0.28} y2={cy} stroke={stroke} strokeWidth={sw} />
        <line x1={w * 0.72} y1={cy} x2={w - 6} y2={cy} stroke={stroke} strokeWidth={sw} />
        <path d={`M ${w * 0.28} ${cy - 8} A 18 14 0 0 1 ${w * 0.28} ${cy + 8}`} fill="none" stroke={stroke} strokeWidth={sw} />
        <path d={`M ${w * 0.72} ${cy - 8} A 18 14 0 0 0 ${w * 0.72} ${cy + 8}`} fill="none" stroke={stroke} strokeWidth={sw} />
        {closed ? (
          <circle cx={w / 2} cy={cy} r={5} fill="#D97706" stroke={stroke} strokeWidth={1.5} />
        ) : (
          <circle cx={w / 2} cy={cy - 18} r={4.5} fill="#FDE68A" stroke="#D97706" strokeWidth={1.3} />
        )}
        {txt(w / 2, h - 4, el.labels.k || 'K', 10.5, stroke, 'k')}
        {renderExtraCustomLabels(['k'])}
      </svg>
    );
  }

  if (id === 'cir-battery' || id === 'cir-cell') {
    const cells = id === 'cir-cell' ? 1 : Math.round(p.cells ?? 3);
    const cy = h / 2;
    const startX = w / 2 - (cells * 14) / 2;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <line x1={6} y1={cy} x2={startX} y2={cy} stroke={stroke} strokeWidth={sw} />
        <line x1={startX + cells * 14 - 4} y1={cy} x2={w - 6} y2={cy} stroke={stroke} strokeWidth={sw} />
        {Array.from({ length: cells }, (_, i) => {
          const x = startX + i * 14;
          return (
            <g key={i}>
              <line x1={x} y1={cy - 18} x2={x} y2={cy + 18} stroke={stroke} strokeWidth={2} />
              <line x1={x + 8} y1={cy - 9} x2={x + 8} y2={cy + 9} stroke={stroke} strokeWidth={3.5} />
            </g>
          );
        })}
        {txt(w / 2, 13, el.labels.E || 'E', 10.5, stroke, 'E')}
        {renderExtraCustomLabels(['E'])}
      </svg>
    );
  }

  if (id === 'cir-bulb') {
    const lit = (p.lit ?? 1) === 1;
    const cx = w / 2;
    const cy = h * 0.44;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        {lit && (
          <>
            <circle cx={cx} cy={cy} r={30} fill="rgba(250, 204, 21, 0.28)" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
              <line key={a} x1={cx + Math.cos((a * Math.PI) / 180) * 21} y1={cy + Math.sin((a * Math.PI) / 180) * 21} x2={cx + Math.cos((a * Math.PI) / 180) * 29} y2={cy + Math.sin((a * Math.PI) / 180) * 29} stroke="#F59E0B" strokeWidth={1.8} strokeLinecap="round" />
            ))}
          </>
        )}
        <circle cx={cx} cy={cy} r={18} fill={lit ? 'rgba(254, 240, 138, 0.7)' : fill} stroke={stroke} strokeWidth={sw} />
        <polyline points={`${cx - 10},${cy + 16} ${cx - 6},${cy - 4} ${cx},${cy + 4} ${cx + 6},${cy - 4} ${cx + 10},${cy + 16}`} fill="none" stroke={lit ? '#D97706' : stroke} strokeWidth={1.6} />
        <line x1={6} y1={h * 0.72} x2={cx - 10} y2={h * 0.72} stroke={stroke} strokeWidth={sw} />
        <line x1={cx + 10} y1={h * 0.72} x2={w - 6} y2={h * 0.72} stroke={stroke} strokeWidth={sw} />
        {renderExtraCustomLabels(['b'])}
      </svg>
    );
  }

  if (id === 'cir-rheostat') {
    const pct = p.wiperPct ?? 50;
    const wx = w * (0.12 + 0.76 * (pct / 100));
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

  if (id === 'cir-inductor') {
    const loops = Math.round(p.loops ?? 4);
    const iron = (p.ironCore ?? 1) === 1;
    const cy = h * 0.6;
    const span = w - 36;
    const step = span / loops;
    let d = `M 6 ${cy} L 18 ${cy}`;
    for (let i = 0; i < loops; i++) {
      d += ` A ${step / 2} ${step * 0.55} 0 0 1 ${18 + (i + 1) * step} ${cy}`;
    }
    d += ` L ${w - 6} ${cy}`;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        {iron && (
          <>
            <line x1={18} y1={cy - 18} x2={w - 18} y2={cy - 18} stroke={stroke} strokeWidth={2} />
            <line x1={18} y1={cy - 23} x2={w - 18} y2={cy - 23} stroke={stroke} strokeWidth={2} />
          </>
        )}
        <path d={d} fill="none" stroke={stroke} strokeWidth={sw} />
        {txt(w / 2, 13, el.labels.L || 'L', 10.5, stroke, 'L')}
        {renderExtraCustomLabels(['L'])}
      </svg>
    );
  }

  if (id === 'cir-magnet') {
    const showField = (p.showField ?? 1) === 1;
    const spread = p.fieldSpread ?? 38;
    const cy = h / 2;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        {showField && (
          <>
            <ellipse cx={w / 2} cy={cy} rx={w * 0.44} ry={spread} fill="none" stroke="#3B82F6" strokeWidth={1.2} strokeDasharray="4 3" />
            <ellipse cx={w / 2} cy={cy} rx={w * 0.42} ry={spread * 0.52} fill="none" stroke="#3B82F6" strokeWidth={1.2} strokeDasharray="4 3" />
          </>
        )}
        <rect x={22} y={cy - 16} width={(w - 44) / 2} height={32} fill="rgba(220,38,38,0.28)" stroke={stroke} strokeWidth={sw} />
        <rect x={w / 2} y={cy - 16} width={(w - 44) / 2} height={32} fill="rgba(59,130,246,0.24)" stroke={stroke} strokeWidth={sw} />
        {txt(22 + (w - 44) / 4, cy + 4, el.labels.N || 'N', 12, '#991B1B', 'N')}
        {txt(w / 2 + (w - 44) / 4, cy + 4, el.labels.S || 'S', 12, '#1E3A8A', 'S')}
        {renderExtraCustomLabels(['N', 'S'])}
      </svg>
    );
  }

  // --- CHEMISTRY LAB APPARATUS ---
  if (id === 'chem-burette') {
    const bLvl = p.buretteLvl ?? 72;
    const fLvl = p.flaskLvl ?? 45;
    const tapOpen = (p.tapOpen ?? 0) === 1;
    const tubeX = w * 0.52;
    const tubeTop = 22;
    const tubeBot = h * 0.56;
    const bLiqTop = tubeBot - ((tubeBot - tubeTop) * bLvl) / 100;
    const flaskTopY = h * 0.72;
    const flaskBotY = h - 14;
    const fLiqTopY = flaskBotY - ((flaskBotY - flaskTopY) * fLvl) / 100;
    const fFrac = (flaskBotY - fLiqTopY) / (flaskBotY - flaskTopY);
    const halfTopW = 36 - fFrac * 24;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        {/* Retort Stand */}
        <line x1={26} y1={10} x2={26} y2={h - 8} stroke="#334155" strokeWidth={3} />
        <line x1={12} y1={h - 8} x2={w - 14} y2={h - 8} stroke="#334155" strokeWidth={4} />
        <line x1={26} y1={h * 0.28} x2={tubeX - 7} y2={h * 0.28} stroke="#475569" strokeWidth={2.5} />
        {/* Burette Titrant */}
        <rect x={tubeX - 6} y={bLiqTop} width={12} height={tubeBot - bLiqTop} fill="rgba(56,189,248,0.55)" />
        <ellipse cx={tubeX} cy={bLiqTop} rx={6} ry={2.2} fill="#0284C7" opacity={0.65} />
        <rect x={tubeX - 7} y={tubeTop} width={14} height={tubeBot - tubeTop} rx={2} fill="none" stroke={stroke} strokeWidth={1.8} />
        {[0, 1, 2, 3, 4, 5].map((t) => (
          <line key={t} x1={tubeX - 7} y1={tubeTop + 14 + t * 18} x2={tubeX - 1} y2={tubeTop + 14 + t * 18} stroke={stroke} strokeWidth={1} />
        ))}
        {/* Stopcock */}
        <path d={`M ${tubeX - 2} ${tubeBot} L ${tubeX + 2} ${tubeBot} L ${tubeX + 1} ${tubeBot + 24} L ${tubeX - 1} ${tubeBot + 24} Z`} fill="none" stroke={stroke} strokeWidth={1.5} />
        <line x1={tapOpen ? tubeX : tubeX - 11} y1={tapOpen ? tubeBot + 4 : tubeBot + 10} x2={tapOpen ? tubeX : tubeX + 11} y2={tapOpen ? tubeBot + 18 : tubeBot + 10} stroke="#DC2626" strokeWidth={3} strokeLinecap="round" />
        {tapOpen && (
          <>
            <circle cx={tubeX} cy={tubeBot + 31} r={2.2} fill="#0284C7" />
            <circle cx={tubeX} cy={tubeBot + 42} r={2.4} fill="#0284C7" />
          </>
        )}
        {/* Conical flask below */}
        <polygon points={`${tubeX - halfTopW},${fLiqTopY} ${tubeX + halfTopW},${fLiqTopY} ${tubeX + 38},${flaskBotY - 8} ${tubeX - 38},${flaskBotY - 8}`} fill="rgba(236,72,153,0.45)" />
        <path d={`M ${tubeX - 12} ${flaskTopY} L ${tubeX + 12} ${flaskTopY} L ${tubeX + 12} ${flaskTopY + 12} L ${tubeX + 40} ${flaskBotY - 8} L ${tubeX - 40} ${flaskBotY - 8} L ${tubeX - 12} ${flaskTopY + 12} Z`} fill="none" stroke={stroke} strokeWidth={1.8} />
        {renderExtraCustomLabels(['tit', 'flask'])}
      </svg>
    );
  }

  if (id === 'chem-conical') {
    const lvl = p.level ?? 55;
    const botY = h - 14;
    const topBodyY = h * 0.34;
    const liqTopY = botY - ((botY - topBodyY) * lvl) / 100;
    const frac = (botY - liqTopY) / (botY - topBodyY);
    const halfW = w * (0.36 - frac * 0.21);
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <polygon points={`${w / 2 - halfW},${liqTopY} ${w / 2 + halfW},${liqTopY} ${w * 0.86},${botY} ${w * 0.14},${botY}`} fill="rgba(56,189,248,0.45)" />
        <ellipse cx={w / 2} cy={liqTopY} rx={halfW} ry={3.5} fill="#0284C7" opacity={0.55} />
        <path d={`M ${w * 0.35} 14 L ${w * 0.65} 14 L ${w * 0.65} ${topBodyY} L ${w * 0.87} ${botY} L ${w * 0.13} ${botY} L ${w * 0.35} ${topBodyY} Z`} fill={el.renderStyle === 'margin' ? 'none' : fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
        {renderExtraCustomLabels(['sol'])}
      </svg>
    );
  }

  if (id === 'chem-beaker') {
    const lvl = p.level ?? 58;
    const topY = 18;
    const botY = h - 14;
    const liqY = botY - ((botY - topY - 8) * lvl) / 100;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <rect x={w * 0.19} y={liqY} width={w * 0.62} height={botY - liqY} fill="rgba(16,185,129,0.38)" />
        <ellipse cx={w / 2} cy={liqY} rx={w * 0.31} ry={3.5} fill="#059669" opacity={0.5} />
        <path d={`M ${w * 0.14} ${topY} L ${w * 0.18} ${topY + 6} L ${w * 0.18} ${botY} L ${w * 0.82} ${botY} L ${w * 0.82} ${topY}`} fill="none" stroke={stroke} strokeWidth={sw} />
        {[0, 1, 2, 3].map((i) => (
          <line key={i} x1={w * 0.25} y1={topY + 26 + i * 20} x2={w * 0.4} y2={topY + 26 + i * 20} stroke={stroke} strokeWidth={1.1} />
        ))}
        {renderExtraCustomLabels(['b'])}
      </svg>
    );
  }

  if (id === 'chem-rb-burner') {
    const lvl = p.level ?? 50;
    const flame = p.flame ?? 70;
    const cy = h * 0.42;
    const r = Math.min(w, h) * 0.24;
    const liqH = (r * 2 * lvl) / 100;
    const clipId = `rb-${el.id}`;
    const flameScale = flame / 100;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <defs>
          <clipPath id={clipId}>
            <circle cx={w / 2} cy={cy} r={r - 2} />
          </clipPath>
        </defs>
        <rect x={w / 2 - r} y={cy + r - liqH} width={r * 2} height={liqH + 4} fill="rgba(56,189,248,0.48)" clipPath={`url(#${clipId})`} />
        <circle cx={w / 2} cy={cy} r={r} fill="none" stroke={stroke} strokeWidth={sw} />
        <rect x={w / 2 - 11} y={12} width={22} height={cy - r - 8} fill="none" stroke={stroke} strokeWidth={sw} />
        {/* Tripod */}
        <line x1={w * 0.25} y1={cy + r + 8} x2={w * 0.75} y2={cy + r + 8} stroke="#475569" strokeWidth={2.5} />
        <line x1={w * 0.28} y1={cy + r + 8} x2={w * 0.2} y2={h - 6} stroke="#475569" strokeWidth={2} />
        <line x1={w * 0.72} y1={cy + r + 8} x2={w * 0.8} y2={h - 6} stroke="#475569" strokeWidth={2} />
        {/* Bunsen Burner */}
        <rect x={w / 2 - 5} y={h - 38} width={10} height={32} fill="#64748B" />
        <rect x={w / 2 - 14} y={h - 8} width={28} height={6} rx={2} fill="#334155" />
        {flame > 0 && (
          <>
            <path d={`M ${w / 2 - 7} ${h - 38} Q ${w / 2} ${h - 38 - 28 * flameScale} ${w / 2 + 7} ${h - 38} Z`} fill="#F97316" opacity={0.85} />
            <path d={`M ${w / 2 - 4} ${h - 38} Q ${w / 2} ${h - 38 - 18 * flameScale} ${w / 2 + 4} ${h - 38} Z`} fill="#38BDF8" />
          </>
        )}
        {renderExtraCustomLabels(['heat'])}
      </svg>
    );
  }

  if (id === 'chem-distill') {
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <circle cx={46} cy={112} r={28} fill="rgba(56,189,248,0.28)" stroke={stroke} strokeWidth={sw} />
        <rect x={38} y={36} width={16} height={50} fill="none" stroke={stroke} strokeWidth={sw} />
        <line x1={46} y1={14} x2={46} y2={76} stroke="#DC2626" strokeWidth={2} />
        {/* Liebig condenser */}
        <line x1={54} y1={62} x2={w - 58} y2={116} stroke={stroke} strokeWidth={3} />
        <polygon points={`78,64 ${w - 76},98 ${w - 84},114 70,80`} fill="rgba(186,230,253,0.45)" stroke="#0284C7" strokeWidth={1.5} />
        {/* Receiver */}
        <path d={`M ${w - 60} 116 L ${w - 46} 116 L ${w - 32} ${h - 14} L ${w - 74} ${h - 14} Z`} fill="rgba(56,189,248,0.28)" stroke={stroke} strokeWidth={sw} />
        {txt(w * 0.56, 56, el.labels.out || 'Out', 9, '#0284C7', 'out')}
        {txt(w * 0.65, 130, el.labels.in || 'Water In', 9, '#0284C7', 'in')}
        {renderExtraCustomLabels(['in', 'out'])}
      </svg>
    );
  }

  if (id === 'chem-galvanic') {
    const lvl = p.level ?? 68;
    const dip = p.electrodeDepth ?? 66;
    const topY = 58;
    const botY = h - 18;
    const liqY = botY - ((botY - topY) * lvl) / 100;
    const dipBot = 36 + ((botY - 40) * dip) / 100;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        {/* Left ZnSO4 beaker */}
        <rect x={18} y={liqY} width={72} height={botY - liqY} fill="rgba(148,163,184,0.3)" />
        <path d={`M 18 ${topY} L 18 ${botY} L 90 ${botY} L 90 ${topY}`} fill="none" stroke={stroke} strokeWidth={sw} />
        {/* Right CuSO4 beaker */}
        <rect x={w - 90} y={liqY} width={72} height={botY - liqY} fill="rgba(59,130,246,0.35)" />
        <path d={`M ${w - 90} ${topY} L ${w - 90} ${botY} L ${w - 18} ${botY} L ${w - 18} ${topY}`} fill="none" stroke={stroke} strokeWidth={sw} />
        {/* Salt Bridge */}
        <path d={`M 74 ${botY - 22} L 74 42 Q ${w / 2} 28 ${w - 74} 42 L ${w - 74} ${botY - 22}`} fill="none" stroke="#F59E0B" strokeWidth={10} opacity={0.55} />
        <path d={`M 74 ${botY - 22} L 74 42 Q ${w / 2} 28 ${w - 74} 42 L ${w - 74} ${botY - 22}`} fill="none" stroke={stroke} strokeWidth={1.3} />
        {/* Zn & Cu Electrodes */}
        <rect x={32} y={32} width={14} height={dipBot - 32} fill="#94A3B8" stroke={stroke} strokeWidth={1.5} />
        <rect x={w - 46} y={32} width={14} height={dipBot - 32} fill="#EA580C" stroke={stroke} strokeWidth={1.5} />
        {/* Wire + Voltmeter */}
        <polyline points={`39,32 39,14 ${w - 39},14 ${w - 39},32`} fill="none" stroke={stroke} strokeWidth={1.6} />
        <circle cx={w / 2} cy={14} r={11} fill="#FFFFFF" stroke={stroke} strokeWidth={1.6} />
        {txt(w / 2, 17, 'V', 10, '#1D4ED8')}
        {txt(48, botY + 12, el.labels.anode || 'Zn (-)', 9.5, stroke, 'anode')}
        {txt(w - 48, botY + 12, el.labels.cathode || 'Cu (+)', 9.5, '#C2410C', 'cathode')}
        {renderExtraCustomLabels(['anode', 'cathode'])}
      </svg>
    );
  }

  if (id === 'chem-benzene' || id === 'chem-chair') {
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        {id === 'chem-benzene' ? (
          <>
            <polygon points={`${w / 2},12 ${w - 16},${h * 0.33} ${w - 16},${h * 0.67} ${w / 2},${h - 12} 16,${h * 0.67} 16,${h * 0.33}`} fill={fill} stroke={stroke} strokeWidth={sw} />
            <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) * 0.22} fill="none" stroke={stroke} strokeWidth={1.6} />
            {txt(w / 2, h / 2 + 4, el.labels.c || 'C₆H₆', 11)}
          </>
        ) : (
          <>
            <polygon points={`${w * 0.28},${h * 0.36} ${w * 0.56},${h * 0.36} ${w * 0.78},${h * 0.56} ${w * 0.68},${h * 0.78} ${w * 0.42},${h * 0.78} ${w * 0.18},${h * 0.56}`} fill={fill} stroke={stroke} strokeWidth={sw} />
            <line x1={w * 0.28} y1={h * 0.36} x2={w * 0.28} y2={h * 0.14} stroke="#DC2626" strokeWidth={1.6} />
            <line x1={w * 0.78} y1={h * 0.56} x2={w * 0.94} y2={h * 0.48} stroke="#2563EB" strokeWidth={1.6} />
            {txt(w * 0.28, h * 0.1, el.labels.ax || 'ax', 10, '#DC2626', 'ax')}
            {txt(w * 0.92, h * 0.42, el.labels.eq || 'eq', 10, '#2563EB', 'eq')}
          </>
        )}
        {renderExtraCustomLabels(['c', 'ax', 'eq'])}
      </svg>
    );
  }

  // --- BIOLOGY (3) ---
  if (id === 'bio-dna') {
    const ptsA: string[] = [];
    const ptsB: string[] = [];
    for (let i = 0; i <= 30; i++) {
      const f = i / 30;
      const y = 16 + f * (h - 32);
      const x1 = w / 2 + Math.sin(f * Math.PI * 3) * (w * 0.28);
      const x2 = w / 2 - Math.sin(f * Math.PI * 3) * (w * 0.28);
      ptsA.push(`${x1.toFixed(1)},${y.toFixed(1)}`);
      ptsB.push(`${x2.toFixed(1)},${y.toFixed(1)}`);
    }
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        {[1, 3, 5, 7, 9].map((k) => {
          const f = k / 10;
          const y = 16 + f * (h - 32);
          const x1 = w / 2 + Math.sin(f * Math.PI * 3) * (w * 0.28);
          const x2 = w / 2 - Math.sin(f * Math.PI * 3) * (w * 0.28);
          return <line key={k} x1={x1} y1={y} x2={x2} y2={y} stroke="#16A34A" strokeWidth={2} />;
        })}
        <polyline points={ptsA.join(' ')} fill="none" stroke="#2563EB" strokeWidth={2.8} />
        <polyline points={ptsB.join(' ')} fill="none" stroke="#DC2626" strokeWidth={2.8} />
        {txt(w / 2, h - 4, el.labels.bp || 'A=T · G≡C', 9.5)}
        {renderExtraCustomLabels(['bp'])}
      </svg>
    );
  }

  if (id === 'bio-neuron') {
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <path d={`M 45 ${h / 2} L 20 ${h * 0.25} M 45 ${h / 2} L 12 ${h * 0.5} M 45 ${h / 2} L 22 ${h * 0.78}`} stroke={stroke} strokeWidth={1.6} />
        <circle cx={62} cy={h / 2} r={22} fill={fill} stroke={stroke} strokeWidth={sw} />
        <circle cx={62} cy={h / 2} r={7} fill="#2563EB" opacity={0.5} />
        <line x1={84} y1={h / 2} x2={w - 34} y2={h / 2} stroke={stroke} strokeWidth={2.5} />
        {[0.4, 0.54, 0.68].map((f, idx) => (
          <rect key={idx} x={w * f} y={h / 2 - 8} width={22} height={16} rx={5} fill="#FDE68A" stroke="#D97706" strokeWidth={1.3} />
        ))}
        <path d={`M ${w - 34} ${h / 2} L ${w - 10} ${h * 0.3} M ${w - 34} ${h / 2} L ${w - 10} ${h * 0.7}`} stroke={stroke} strokeWidth={1.8} />
        {txt(62, h / 2 + 34, el.labels.soma || 'Cyton', 9.5)}
        {txt(w * 0.58, h / 2 - 14, el.labels.axon || 'Axon', 9.5)}
        {renderExtraCustomLabels(['soma', 'axon'])}
      </svg>
    );
  }

  if (id === 'bio-plant-cell') {
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <rect x={14} y={14} width={w - 28} height={h - 28} rx={18} fill="rgba(34,197,94,0.16)" stroke="#16A34A" strokeWidth={3} />
        <ellipse cx={w * 0.55} cy={h * 0.55} rx={w * 0.22} ry={h * 0.24} fill="rgba(56,189,248,0.35)" stroke="#0284C7" strokeWidth={1.5} />
        <circle cx={w * 0.26} cy={h * 0.34} r={14} fill="rgba(124,58,237,0.35)" stroke="#7C3AED" strokeWidth={1.5} />
        {txt(w * 0.55, h * 0.58, el.labels.vac || 'Vacuole', 9.5, '#0369A1')}
        {txt(w * 0.26, h * 0.37, el.labels.nuc || 'Nucleus', 8.5, '#5B21B6')}
        {renderExtraCustomLabels(['vac', 'nuc'])}
      </svg>
    );
  }

  // --- 3D SOLIDS & CRYSTALS (with Hollow hidden dashed lines) ---
  if (el.category === '3D') {
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        {id === '3d-cylinder' || id === '3d-cone' || id === '3d-frustum' ? (
          <>
            <ellipse
              cx={w / 2}
              cy={26}
              rx={id === '3d-cone' ? 2 : id === '3d-frustum' ? w * 0.2 : w * 0.32}
              ry={id === '3d-cone' ? 2 : 10}
              fill={fill}
              stroke={stroke}
              strokeWidth={sw}
              strokeDasharray={dash}
            />
            <ellipse
              cx={w / 2}
              cy={h - 24}
              rx={w * 0.34}
              ry={12}
              fill={fill}
              stroke={stroke}
              strokeWidth={sw}
              strokeDasharray={hiddenDash || dash}
            />
            <line
              x1={id === '3d-cone' ? w / 2 : w / 2 - (id === '3d-frustum' ? w * 0.2 : w * 0.32)}
              y1={26}
              x2={w / 2 - w * 0.34}
              y2={h - 24}
              stroke={stroke}
              strokeWidth={sw}
              strokeDasharray={dash}
            />
            <line
              x1={id === '3d-cone' ? w / 2 : w / 2 + (id === '3d-frustum' ? w * 0.2 : w * 0.32)}
              y1={26}
              x2={w / 2 + w * 0.34}
              y2={h - 24}
              stroke={stroke}
              strokeWidth={sw}
              strokeDasharray={dash}
            />
            {hiddenDash && (
              <line x1={w / 2} y1={26} x2={w / 2} y2={h - 24} stroke={stroke} strokeWidth={1.2} strokeDasharray={hiddenDash} opacity={0.65} />
            )}
          </>
        ) : id === '3d-sphere' || id === '3d-hemisphere' ? (
          id === '3d-sphere' ? (
            <>
              <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) * 0.38} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
              {!isMargin && (
                <ellipse cx={w / 2} cy={h / 2} rx={Math.min(w, h) * 0.38} ry={14} fill="none" stroke={stroke} strokeWidth={1.2} strokeDasharray={hiddenDash || '4 3'} />
              )}
            </>
          ) : (
            <>
              <path d={`M ${w * 0.14} ${h * 0.45} A ${w * 0.36} ${h * 0.42} 0 0 0 ${w * 0.86} ${h * 0.45} Z`} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
              <ellipse cx={w / 2} cy={h * 0.45} rx={w * 0.36} ry={12} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={hiddenDash} />
            </>
          )
        ) : id === '3d-tetrahedron' || id === '3d-sq-pyramid' ? (
          <>
            <polygon points={`${w / 2},16 ${w * 0.14},${h - 28} ${w * 0.86},${h - 28}`} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            {id === '3d-sq-pyramid' ? (
              <>
                <polyline points={`${w * 0.14},${h - 28} ${w * 0.28},${h - 14} ${w * 0.86},${h - 28}`} fill="none" stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
                {!isMargin && (
                  <line x1={w / 2} y1={16} x2={w * 0.28} y2={h - 14} stroke={stroke} strokeWidth={1.5} strokeDasharray={hiddenDash || '4 3'} />
                )}
              </>
            ) : (
              !isMargin && <line x1={w / 2} y1={16} x2={w * 0.56} y2={h - 14} stroke={stroke} strokeWidth={1.5} strokeDasharray={hiddenDash || '4 3'} />
            )}
          </>
        ) : (
          <>
            <rect x={20} y={34} width={w - 58} height={h - 56} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            <rect x={38} y={18} width={w - 58} height={h - 56} fill="none" stroke={stroke} strokeWidth={sw} strokeDasharray={hiddenDash || dash} />
            <line x1={20} y1={34} x2={38} y2={18} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            <line x1={w - 38} y1={34} x2={w - 20} y2={18} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            <line x1={w - 38} y1={h - 22} x2={w - 20} y2={h - 38} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            <line x1={20} y1={h - 22} x2={38} y2={h - 38} stroke={stroke} strokeWidth={1.5} strokeDasharray={hiddenDash || '4 3'} />
            {!isMargin && (id === '3d-bcc' || id === '3d-fcc') && (
              <>
                {[
                  [20, 34], [w - 38, 34], [20, h - 22], [w - 38, h - 22],
                  [38, 18], [w - 20, 18], [38, h - 38], [w - 20, h - 38],
                ].map(([ax, ay], i) => (
                  <circle key={i} cx={ax} cy={ay} r={4.5} fill="#2563EB" />
                ))}
                {id === '3d-bcc' && <circle cx={w / 2} cy={h / 2} r={7.5} fill="#DC2626" />}
                {id === '3d-fcc' &&
                  [
                    [(20 + w - 38) / 2, (34 + h - 22) / 2],
                    [(38 + w - 20) / 2, (18 + h - 38) / 2],
                    [w / 2, 26],
                    [w / 2, h - 30],
                  ].map(([fx, fy], i) => <circle key={i} cx={fx} cy={fy} r={5} fill="#16A34A" />)}
              </>
            )}
          </>
        )}
        {!isMargin && txt(w / 2, h - 4, el.title.split('(')[0].trim(), 9.5)}
        {!isMargin && renderExtraCustomLabels([])}
      </svg>
    );
  }

  // --- 2D GEOMETRY (12) ---
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
      {id === '2d-circle' ? (
        <>
          <ellipse cx={w / 2} cy={h / 2} rx={w * 0.4} ry={h * 0.4} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
          {!isMargin && (
            <>
              <circle cx={w / 2} cy={h / 2} r={3} fill={stroke} />
              <line x1={w / 2} y1={h / 2} x2={w * 0.9} y2={h / 2} stroke={stroke} strokeWidth={1.4} strokeDasharray="4 2" />
              {txt(w / 2 - 10, h / 2 - 4, el.labels.c || 'O', 11, stroke, 'c')}
              {txt(w * 0.7, h / 2 - 6, el.labels.r || 'r', 11, stroke, 'r')}
            </>
          )}
        </>
      ) : id === '2d-right-tri' ? (
        <>
          <polygon points={`20,16 20,${h - 18} ${w - 20},${h - 18}`} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
          {!isMargin && <rect x={20} y={h - 32} width={14} height={14} fill="none" stroke="#DC2626" strokeWidth={1.3} />}
        </>
      ) : id === '2d-eq-tri' ? (
        <polygon points={`${w / 2},14 ${w - 16},${h - 16} 16,${h - 16}`} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
      ) : id === '2d-parallelogram' ? (
        <polygon points={`46,20 ${w - 14},20 ${w - 46},${h - 20} 14,${h - 20}`} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
      ) : id === '2d-trapezium' ? (
        <polygon points={`${w * 0.28},20 ${w * 0.72},20 ${w - 16},${h - 20} 16,${h - 20}`} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
      ) : id === '2d-hexagon' ? (
        <polygon points={`${w * 0.28},14 ${w * 0.72},14 ${w - 14},${h / 2} ${w * 0.72},${h - 14} ${w * 0.28},${h - 14} 14,${h / 2}`} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
      ) : id === '2d-pentagon' ? (
        <polygon points={`${w / 2},12 ${w - 14},${h * 0.42} ${w * 0.78},${h - 14} ${w * 0.22},${h - 14} 14,${h * 0.42}`} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
      ) : id === '2d-ellipse' ? (
        <ellipse cx={w / 2} cy={h / 2} rx={w * 0.42} ry={h * 0.42 * ((p.ecc ?? 70) / 100)} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
      ) : id === '2d-parabola' ? (
        <>
          {!isMargin && (
            <>
              <line x1={16} y1={h / 2} x2={w - 12} y2={h / 2} stroke="#94A3B8" strokeWidth={1} />
              <line x1={38} y1={14} x2={38} y2={h - 14} stroke="#94A3B8" strokeWidth={1} />
            </>
          )}
          <path d={`M ${w - 22} 20 Q 12 ${h / 2} ${w - 22} ${h - 20}`} fill="none" stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
          {!isMargin && (
            <>
              <circle cx={68} cy={h / 2} r={3} fill="#DC2626" />
              {txt(68, h / 2 + 13, el.labels.f || 'S(a,0)', 9.5, '#DC2626', 'f')}
            </>
          )}
        </>
      ) : id === '2d-hyperbola' ? (
        <>
          {!isMargin && (
            <>
              <line x1={16} y1={16} x2={w - 16} y2={h - 16} stroke="#94A3B8" strokeWidth={1} strokeDasharray="4 3" />
              <line x1={16} y1={h - 16} x2={w - 16} y2={16} stroke="#94A3B8" strokeWidth={1} strokeDasharray="4 3" />
            </>
          )}
          <path d={`M 22 20 Q ${w * 0.45} ${h / 2} 22 ${h - 20}`} fill="none" stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
          <path d={`M ${w - 22} 20 Q ${w * 0.55} ${h / 2} ${w - 22} ${h - 20}`} fill="none" stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
        </>
      ) : id === '2d-argand' ? (
        <>
          <line x1={18} y1={h - 24} x2={w - 14} y2={h - 24} stroke="#475569" strokeWidth={1.3} />
          <line x1={32} y1={14} x2={32} y2={h - 12} stroke="#475569" strokeWidth={1.3} />
          <line
            x1={32}
            y1={h - 24}
            x2={32 + Math.cos(((p.angle ?? 35) * Math.PI) / 180) * 105}
            y2={h - 24 - Math.sin(((p.angle ?? 35) * Math.PI) / 180) * 105}
            stroke="#2563EB"
            strokeWidth={2.5}
          />
          {!isMargin && txt(w * 0.6, 26, el.labels.z || 'z = x+iy', 10, '#2563EB', 'z')}
        </>
      ) : (
        <rect x={14} y={18} width={w - 28} height={h - 36} rx={3} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
      )}
      {!isMargin && id !== '2d-circle' && id !== '2d-argand' && txt(w / 2, h - 4, el.title.split('(')[0].trim().slice(0, 18), 9.5)}
      {!isMargin && renderExtraCustomLabels(id === '2d-circle' ? ['c', 'r'] : [])}
    </svg>
  );
};
