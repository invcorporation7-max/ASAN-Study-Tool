import type { SetupParameterDef } from '../types/board';
import { DEFAULT_SOLID_ANGLES, isSolid3DShape } from '../utils/solid3DEngine';

function makeSolid3DParams(shapeId: string): SetupParameterDef[] {
  const d = DEFAULT_SOLID_ANGLES[shapeId] || { yaw: 32, pitch: 20, roll: 0 };
  return [
    { key: 'yaw', label: 'Yaw (Y-Rot)', unit: '°', min: -180, max: 180, step: 1, defaultValue: d.yaw, control: 'dial' },
    { key: 'pitch', label: 'Pitch (X-Rot)', unit: '°', min: -85, max: 85, step: 1, defaultValue: d.pitch, control: 'dial' },
    { key: 'roll', label: 'Roll (Z-Rot)', unit: '°', min: -180, max: 180, step: 1, defaultValue: d.roll, control: 'dial' },
    { key: 'perspective', label: 'Perspective', unit: '%', min: 0, max: 80, step: 2, defaultValue: 32, control: 'slider' },
    { key: 'showHidden', label: 'Hidden Edges', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
  ];
}

export const SETUP_PARAMS_REGISTRY: Record<string, SetupParameterDef[]> = {
  cube: makeSolid3DParams('cube'),
  'crystal-bcc': makeSolid3DParams('crystal-bcc'),
  'crystal-fcc': makeSolid3DParams('crystal-fcc'),
  cuboid: makeSolid3DParams('cuboid'),
  cylinder: makeSolid3DParams('cylinder'),
  cone: makeSolid3DParams('cone'),
  frustum: makeSolid3DParams('frustum'),
  sphere: makeSolid3DParams('sphere'),
  hemisphere: makeSolid3DParams('hemisphere'),
  'triangular-prism': makeSolid3DParams('triangular-prism'),
  'square-pyramid': makeSolid3DParams('square-pyramid'),
  tetrahedron: makeSolid3DParams('tetrahedron'),
  octahedron: makeSolid3DParams('octahedron'),
  'phasor-diagram': [
    { key: 'vr', label: 'V_R (Resistive)', unit: 'V', min: 10, max: 120, step: 2, defaultValue: 60, control: 'slider' },
    { key: 'vl', label: 'V_L (Inductive)', unit: 'V', min: 0, max: 140, step: 2, defaultValue: 96, control: 'slider' },
    { key: 'vc', label: 'V_C (Capacitive)', unit: 'V', min: 0, max: 140, step: 2, defaultValue: 48, control: 'slider' },
    { key: 'omegaT', label: 'Phase Angle ωt', unit: '°', min: 0, max: 360, step: 1, defaultValue: 28, control: 'dial' },
    { key: 'showProjections', label: 'Projections & Arc', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
    { key: 'showResultant', label: 'Resultant V', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
    { key: 'showAxes', label: 'Grid & Orbit Circle', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
  ],
  'linear-phasor': [
    { key: 'vr', label: 'V_R (Resistive)', unit: 'V', min: 10, max: 120, step: 2, defaultValue: 60, control: 'slider' },
    { key: 'vl', label: 'V_L (Inductive)', unit: 'V', min: 0, max: 140, step: 2, defaultValue: 96, control: 'slider' },
    { key: 'vc', label: 'V_C (Capacitive)', unit: 'V', min: 0, max: 140, step: 2, defaultValue: 48, control: 'slider' },
    { key: 'omegaT', label: 'Phase Angle ωt', unit: '°', min: 0, max: 360, step: 1, defaultValue: 28, control: 'dial' },
    { key: 'showProjections', label: 'Projections & Arc', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
    { key: 'showResultant', label: 'Resultant V', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
    { key: 'showAxes', label: 'Track & Axes', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
  ],
  'convex-lens': [
    { key: 'lensPos', label: 'Lens Position', unit: '%', min: 25, max: 75, step: 1, defaultValue: 50, control: 'slider' },
    { key: 'focalLength', label: 'Focal Length', unit: 'px', min: 16, max: 54, step: 1, defaultValue: 28, control: 'slider' },
    { key: 'objectDist', label: 'Object Dist u', unit: 'px', min: 12, max: 86, step: 1, defaultValue: 52, control: 'slider' },
    { key: 'objectHeight', label: 'Object Height', unit: 'px', min: 16, max: 58, step: 1, defaultValue: 34, control: 'slider' },
  ],
  'concave-lens': [
    { key: 'lensPos', label: 'Lens Position', unit: '%', min: 25, max: 75, step: 1, defaultValue: 50, control: 'slider' },
    { key: 'focalLength', label: 'Focal Length', unit: 'px', min: 18, max: 54, step: 1, defaultValue: 32, control: 'slider' },
    { key: 'objectDist', label: 'Object Dist u', unit: 'px', min: 14, max: 82, step: 1, defaultValue: 48, control: 'slider' },
    { key: 'objectHeight', label: 'Object Height', unit: 'px', min: 16, max: 56, step: 1, defaultValue: 34, control: 'slider' },
  ],
  'concave-mirror': [
    { key: 'mirrorPos', label: 'Mirror Pole Pos', unit: '%', min: 48, max: 88, step: 1, defaultValue: 78, control: 'slider' },
    { key: 'focalLength', label: 'Focal Length', unit: 'px', min: 18, max: 55, step: 1, defaultValue: 34, control: 'slider' },
    { key: 'objectDist', label: 'Object Dist u', unit: 'px', min: 14, max: 125, step: 1, defaultValue: 88, control: 'slider' },
    { key: 'objectHeight', label: 'Object Height', unit: 'px', min: 16, max: 54, step: 1, defaultValue: 34, control: 'slider' },
  ],
  'convex-mirror': [
    { key: 'mirrorPos', label: 'Mirror Pole Pos', unit: '%', min: 28, max: 64, step: 1, defaultValue: 44, control: 'slider' },
    { key: 'focalLength', label: 'Focal Length', unit: 'px', min: 18, max: 50, step: 1, defaultValue: 30, control: 'slider' },
    { key: 'objectDist', label: 'Object Dist u', unit: 'px', min: 16, max: 74, step: 1, defaultValue: 48, control: 'slider' },
    { key: 'objectHeight', label: 'Object Height', unit: 'px', min: 16, max: 54, step: 1, defaultValue: 34, control: 'slider' },
  ],
  'glass-prism': [
    { key: 'prismAngle', label: 'Prism Angle A', unit: '°', min: 30, max: 85, step: 1, defaultValue: 60, control: 'dial' },
    { key: 'incidentAngle', label: 'Incidence i', unit: '°', min: 15, max: 80, step: 1, defaultValue: 45, control: 'dial' },
    { key: 'refractiveIndex', label: 'Refractive Index μ', unit: '', min: 1.2, max: 2.2, step: 0.05, defaultValue: 1.5, control: 'slider' },
  ],
  'ydse-setup': [
    { key: 'slitSep', label: 'Slit Sep d', unit: 'px', min: 18, max: 80, step: 2, defaultValue: 44, control: 'slider' },
    { key: 'screenDist', label: 'Screen Dist D', unit: 'px', min: 110, max: 176, step: 2, defaultValue: 162, control: 'slider' },
    { key: 'pointY', label: 'Screen Pt P_y', unit: 'px', min: 26, max: 174, step: 2, defaultValue: 44, control: 'slider' },
  ],
  'inclined-pulley': [
    { key: 'inclineAngle', label: 'Incline θ', unit: '°', min: 15, max: 68, step: 1, defaultValue: 34, control: 'dial' },
    { key: 'stringSlide', label: 'String Slide', unit: 'px', min: -42, max: 42, step: 1, defaultValue: 0, control: 'dial' },
    { key: 'mass1', label: 'Mass m₁', unit: 'kg', min: 1, max: 20, step: 1, defaultValue: 5, control: 'slider' },
    { key: 'mass2', label: 'Mass m₂', unit: 'kg', min: 1, max: 20, step: 1, defaultValue: 8, control: 'slider' },
    { key: 'frictionMu', label: 'Friction μ', unit: '', min: 0, max: 0.8, step: 0.05, defaultValue: 0.15, control: 'slider' },
    { key: 'showComponents', label: 'mg sinθ / cosθ', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
  ],
  'fbd-atwood': [
    { key: 'mass1', label: 'Mass m₁', unit: 'kg', min: 1, max: 20, step: 1, defaultValue: 4, control: 'slider' },
    { key: 'mass2', label: 'Mass m₂', unit: 'kg', min: 1, max: 20, step: 1, defaultValue: 7, control: 'slider' },
    { key: 'stringSlide', label: 'Rope Offset', unit: 'px', min: -32, max: 32, step: 1, defaultValue: 0, control: 'dial' },
  ],
  'fbd-stacked-blocks': [
    { key: 'mass1', label: 'Top Mass m₁', unit: 'kg', min: 1, max: 15, step: 1, defaultValue: 3, control: 'slider' },
    { key: 'mass2', label: 'Bottom Mass m₂', unit: 'kg', min: 1, max: 20, step: 1, defaultValue: 6, control: 'slider' },
    { key: 'pullForce', label: 'Applied F', unit: 'N', min: 0, max: 100, step: 2, defaultValue: 40, control: 'slider' },
    {
      key: 'pullTarget',
      label: 'Force Applied To',
      unit: '',
      min: 0,
      max: 1,
      step: 1,
      defaultValue: 0,
      control: 'choice',
      choices: [
        { value: 0, label: 'Pull Bottom m₂' },
        { value: 1, label: 'Pull Top m₁' },
      ],
    },
    { key: 'mu1', label: 'Interface μ₁', unit: '', min: 0, max: 0.8, step: 0.05, defaultValue: 0.3, control: 'slider' },
    { key: 'mu2', label: 'Floor μ₂', unit: '', min: 0, max: 0.8, step: 0.05, defaultValue: 0.15, control: 'slider' },
    { key: 'slidePos', label: 'Relative Shift', unit: 'px', min: -28, max: 30, step: 1, defaultValue: 0, control: 'slider' },
  ],
  'fbd-angled-pull': [
    { key: 'pullForce', label: 'Pull Force F', unit: 'N', min: 10, max: 100, step: 2, defaultValue: 50, control: 'slider' },
    { key: 'pullAngle', label: 'Angle α', unit: '°', min: -45, max: 75, step: 1, defaultValue: 37, control: 'dial' },
    { key: 'mass', label: 'Block Mass m', unit: 'kg', min: 1, max: 20, step: 1, defaultValue: 6, control: 'slider' },
    { key: 'frictionMu', label: 'Friction μ', unit: '', min: 0, max: 0.8, step: 0.05, defaultValue: 0.2, control: 'slider' },
    { key: 'slidePos', label: 'Block Pos', unit: 'px', min: -32, max: 32, step: 1, defaultValue: 0, control: 'slider' },
    { key: 'showComponents', label: 'F cosα / F sinα', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
  ],
  'fbd-banked-road': [
    { key: 'bankAngle', label: 'Bank Angle θ', unit: '°', min: 10, max: 55, step: 1, defaultValue: 28, control: 'dial' },
    { key: 'speed', label: 'Speed v', unit: 'm/s', min: 5, max: 40, step: 1, defaultValue: 15, control: 'slider' },
    { key: 'radius', label: 'Turn Radius R', unit: 'm', min: 20, max: 120, step: 5, defaultValue: 50, control: 'slider' },
    { key: 'frictionMu', label: 'Friction μ', unit: '', min: 0, max: 0.8, step: 0.05, defaultValue: 0.25, control: 'slider' },
    { key: 'showComponents', label: 'Show N Components', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
  ],
  'fbd-pendulum': [
    { key: 'angle', label: 'Angle θ', unit: '°', min: 5, max: 52, step: 1, defaultValue: 26, control: 'dial' },
    { key: 'phaseAngle', label: 'Orbit / Swing Phase', unit: '°', min: 0, max: 360, step: 5, defaultValue: 0, control: 'dial' },
    {
      key: 'conicalMode',
      label: 'Pendulum Mode',
      unit: '',
      min: 0,
      max: 1,
      step: 1,
      defaultValue: 0,
      control: 'choice',
      choices: [
        { value: 0, label: 'Simple SHM' },
        { value: 1, label: '3D Conical Orbit' },
      ],
    },
    { key: 'showComponents', label: 'Force Vectors', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
  ],
  'fbd-elevator': [
    { key: 'accel', label: 'Lift Accel a (+Up)', unit: 'm/s²', min: -9.8, max: 10, step: 0.5, defaultValue: 3, control: 'slider' },
    { key: 'mass', label: 'Person Mass', unit: 'kg', min: 10, max: 100, step: 5, defaultValue: 50, control: 'slider' },
    {
      key: 'nonInertial',
      label: 'Reference Frame',
      unit: '',
      min: 0,
      max: 1,
      step: 1,
      defaultValue: 1,
      control: 'choice',
      choices: [
        { value: 0, label: 'Ground Frame' },
        { value: 1, label: 'Lift (Pseudo ma)' },
      ],
    },
  ],
  'fbd-ladder': [
    { key: 'angle', label: 'Floor Angle θ', unit: '°', min: 25, max: 78, step: 1, defaultValue: 55, control: 'dial' },
    { key: 'climberPos', label: 'COM / Climber', unit: '%', min: 0, max: 100, step: 5, defaultValue: 65, control: 'slider' },
    { key: 'frictionMu', label: 'Floor Friction μ', unit: '', min: 0.1, max: 0.9, step: 0.05, defaultValue: 0.4, control: 'slider' },
  ],
  'fbd-spring-mass': [
    { key: 'displacement', label: 'Extension x', unit: 'cm', min: -24, max: 34, step: 1, defaultValue: 14, control: 'slider' },
    { key: 'stiffness', label: 'Spring k', unit: 'N/m', min: 50, max: 500, step: 25, defaultValue: 200, control: 'slider' },
    { key: 'mass', label: 'Mass m', unit: 'kg', min: 0.5, max: 10, step: 0.5, defaultValue: 3, control: 'slider' },
  ],
  'fbd-buoyancy': [
    { key: 'objDensity', label: 'Object Density ρ', unit: 'kg/m³', min: 200, max: 2500, step: 50, defaultValue: 650, control: 'slider' },
    { key: 'liqDensity', label: 'Liquid Density ρ_L', unit: 'kg/m³', min: 600, max: 1600, step: 50, defaultValue: 1000, control: 'slider' },
    {
      key: 'tetherMode',
      label: 'Tethering Mode',
      unit: '',
      min: 0,
      max: 2,
      step: 1,
      defaultValue: 0,
      control: 'choice',
      choices: [
        { value: 0, label: 'Free Body' },
        { value: 1, label: 'Top String' },
        { value: 2, label: 'Floor Anchor' },
      ],
    },
  ],
  'fbd-lorentz': [
    {
      key: 'chargeSign',
      label: 'Charge Polarity',
      unit: '',
      min: -1,
      max: 1,
      step: 2,
      defaultValue: 1,
      control: 'choice',
      choices: [
        { value: 1, label: '+q Positive' },
        { value: -1, label: '-q Negative' },
      ],
    },
    { key: 'velAngle', label: 'Velocity Angle', unit: '°', min: -180, max: 180, step: 5, defaultValue: 20, control: 'dial' },
    { key: 'eField', label: 'Electric Field E', unit: 'V/m', min: 0, max: 100, step: 5, defaultValue: 0, control: 'slider' },
    {
      key: 'bDir',
      label: 'B-Field Direction',
      unit: '',
      min: 0,
      max: 1,
      step: 1,
      defaultValue: 0,
      control: 'choice',
      choices: [
        { value: 0, label: 'B ⊗ Into Page' },
        { value: 1, label: 'B ⊙ Out of Page' },
      ],
    },
  ],
  solenoid: [
    { key: 'coilTurns', label: 'Coil Turns N', unit: '', min: 4, max: 12, step: 1, defaultValue: 6, control: 'slider' },
    { key: 'fieldSpread', label: 'Field Spread', unit: 'px', min: 8, max: 46, step: 2, defaultValue: 24, control: 'slider' },
  ],
  'pn-diode': [
    { key: 'depletionWidth', label: 'Depletion Width', unit: 'px', min: 6, max: 64, step: 2, defaultValue: 24, control: 'slider' },
  ],
  'mech-pulley': [
    { key: 'radius', label: 'Wheel Radius', unit: 'px', min: 24, max: 64, step: 2, defaultValue: 46, control: 'slider' },
    {
      key: 'mountType',
      label: 'Anchor Mount',
      unit: '',
      min: 0,
      max: 2,
      step: 1,
      defaultValue: 1,
      control: 'choice',
      choices: [
        { value: 0, label: 'Free (Movable)' },
        { value: 1, label: 'Fixed Ceiling' },
        { value: 2, label: 'Fixed Floor' },
      ],
    },
    { key: 'wheelAngle', label: 'Wheel Spin', unit: '°', min: -3600, max: 3600, step: 5, defaultValue: 0, control: 'dial' },
  ],
  'mech-string': [
    { key: 'tensionArrows', label: 'Tension Arrows', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
    { key: 'thickness', label: 'Rope Thickness', unit: 'px', min: 1.5, max: 6, step: 0.5, defaultValue: 2.6, control: 'slider' },
  ],
  'mech-weight': [
    { key: 'mass', label: 'Mass m', unit: 'kg', min: 1, max: 50, step: 0.5, defaultValue: 5, control: 'slider' },
    { key: 'hasHook', label: 'Top Hook Ring', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
    { key: 'widthRatio', label: 'Block Width', unit: '%', min: 50, max: 100, step: 5, defaultValue: 80, control: 'slider' },
  ],
  'mech-mass-multi': [
    { key: 'mass', label: 'Mass m', unit: 'kg', min: 0.5, max: 50, step: 0.5, defaultValue: 5, control: 'slider' },
    { key: 'showHooks', label: 'Hook Lugs', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
    { key: 'showWeight', label: 'Show mg Label', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
  ],
  'mech-wedge': [
    { key: 'inclineAngle', label: 'Slope θ', unit: '°', min: 15, max: 65, step: 1, defaultValue: 30, control: 'dial' },
    { key: 'mass', label: 'Wedge Mass M', unit: 'kg', min: 1, max: 80, step: 1, defaultValue: 10, control: 'slider' },
    { key: 'frictionMu', label: 'Friction μ', unit: '', min: 0, max: 1, step: 0.05, defaultValue: 0, control: 'slider' },
    { key: 'flipped', label: 'Flip Slope', unit: '', min: 0, max: 1, step: 1, defaultValue: 0, control: 'toggle' },
  ],
  'mech-inclined-plane': [
    { key: 'inclineAngle', label: 'Slope θ', unit: '°', min: 15, max: 65, step: 1, defaultValue: 30, control: 'dial' },
    { key: 'frictionMu', label: 'Friction μ', unit: '', min: 0, max: 1, step: 0.05, defaultValue: 0.15, control: 'slider' },
    { key: 'showFloor', label: 'Hatched Floor', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
    { key: 'flipped', label: 'Flip Slope', unit: '', min: 0, max: 1, step: 1, defaultValue: 0, control: 'toggle' },
  ],
  'mech-rod': [
    { key: 'pivotPos', label: 'Fulcrum Pos', unit: '%', min: 10, max: 90, step: 2, defaultValue: 50, control: 'slider' },
    { key: 'showPivot', label: 'Show Pivot Wedge', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
    { key: 'rodThickness', label: 'Rod Thickness', unit: 'px', min: 8, max: 28, step: 2, defaultValue: 14, control: 'slider' },
  ],
  'mech-spring': [
    { key: 'coils', label: 'Helical Coils', unit: '', min: 4, max: 12, step: 1, defaultValue: 6, control: 'slider' },
    { key: 'amplitude', label: 'Coil Width', unit: 'px', min: 14, max: 42, step: 2, defaultValue: 26, control: 'slider' },
    { key: 'extension', label: 'Extension', unit: '%', min: 55, max: 100, step: 1, defaultValue: 88, control: 'slider' },
  ],
  'elec-galvanometer': [
    { key: 'deflection', label: 'Needle Angle', unit: '°', min: -45, max: 45, step: 1, defaultValue: 0, control: 'dial' },
  ],
  'elec-voltmeter': [
    { key: 'needlePos', label: 'Reading %', unit: '%', min: 0, max: 100, step: 2, defaultValue: 45, control: 'slider' },
  ],
  'elec-ammeter': [
    { key: 'needlePos', label: 'Reading %', unit: '%', min: 0, max: 100, step: 2, defaultValue: 45, control: 'slider' },
  ],
  'elec-resistor': [
    { key: 'zigzags', label: 'Zigzag Peaks', unit: '', min: 4, max: 8, step: 1, defaultValue: 6, control: 'slider' },
  ],
  'elec-switch': [
    { key: 'closed', label: 'Switch Closed', unit: '', min: 0, max: 1, step: 1, defaultValue: 0, control: 'toggle' },
  ],
  'elec-plug-key': [
    { key: 'closed', label: 'Plug Inserted', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
  ],
  'elec-battery': [
    { key: 'cells', label: 'Cell Pairs', unit: '', min: 2, max: 4, step: 1, defaultValue: 2, control: 'slider' },
  ],
  'elec-bulb': [
    { key: 'lit', label: 'Glow On', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
  ],
  'elec-rheostat': [
    { key: 'wiperPos', label: 'Jockey Pos', unit: '%', min: 10, max: 90, step: 2, defaultValue: 50, control: 'slider' },
  ],
  'elec-coil': [
    { key: 'turns', label: 'Turns', unit: '', min: 3, max: 7, step: 1, defaultValue: 4, control: 'slider' },
    { key: 'hasCore', label: 'Iron Core', unit: '', min: 0, max: 1, step: 1, defaultValue: 0, control: 'toggle' },
  ],
  'elec-magnet': [
    { key: 'showField', label: 'Field Lines', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
    { key: 'fieldSpread', label: 'Loop Spread', unit: 'px', min: 10, max: 48, step: 2, defaultValue: 26, control: 'slider' },
  ],
  'titration-burette': [
    { key: 'buretteLevel', label: 'Burette Level', unit: '%', min: 10, max: 95, step: 2, defaultValue: 62, control: 'slider' },
    { key: 'flaskLevel', label: 'Flask Level', unit: '%', min: 15, max: 85, step: 2, defaultValue: 45, control: 'slider' },
    { key: 'stopcockOpen', label: 'Stopcock Open', unit: '', min: 0, max: 1, step: 1, defaultValue: 0, control: 'toggle' },
  ],
  'conical-flask': [
    { key: 'liquidLevel', label: 'Liquid Level', unit: '%', min: 10, max: 90, step: 2, defaultValue: 52, control: 'slider' },
  ],
  'graduated-beaker': [
    { key: 'liquidLevel', label: 'Liquid Level', unit: '%', min: 10, max: 90, step: 2, defaultValue: 52, control: 'slider' },
  ],
  'round-bottom-flask': [
    { key: 'liquidLevel', label: 'Liquid Level', unit: '%', min: 15, max: 80, step: 2, defaultValue: 50, control: 'slider' },
    { key: 'flameHeight', label: 'Burner Flame', unit: '%', min: 0, max: 100, step: 5, defaultValue: 65, control: 'slider' },
  ],
  'galvanic-cell': [
    { key: 'electrolyteLevel', label: 'Electrolyte Level', unit: '%', min: 30, max: 90, step: 2, defaultValue: 68, control: 'slider' },
    { key: 'electrodeDepth', label: 'Electrode Depth', unit: '%', min: 30, max: 95, step: 2, defaultValue: 72, control: 'slider' },
  ],
  'mech-anchor': [
    {
      key: 'mountSide',
      label: 'Anchor Orientation',
      unit: '',
      min: 0,
      max: 2,
      step: 1,
      defaultValue: 0,
      control: 'choice',
      choices: [
        { value: 0, label: 'Ceiling' },
        { value: 1, label: 'Floor' },
        { value: 2, label: 'Left Wall' },
      ],
    },
  ],
  'mech-knot': [
    { key: 'ringRadius', label: 'Ring Radius', unit: 'px', min: 18, max: 62, step: 2, defaultValue: 34, control: 'slider' },
  ],
  'mech-fixed-support': [
    { key: 'beamThickness', label: 'Beam Height', unit: 'px', min: 28, max: 70, step: 2, defaultValue: 44, control: 'slider' },
  ],
  'elec-node': [
    {
      key: 'dotStyle',
      label: 'Node Style',
      unit: '',
      min: 0,
      max: 1,
      step: 1,
      defaultValue: 0,
      control: 'choice',
      choices: [
        { value: 0, label: 'Solid Dot' },
        { value: 1, label: 'Terminal Ring' },
      ],
    },
  ],
  'elec-ground': [
    { key: 'bars', label: 'Earth Bars', unit: '', min: 2, max: 4, step: 1, defaultValue: 3, control: 'slider' },
  ],
  'elec-capacitor': [
    { key: 'polarized', label: 'Polarized (+ / Curved)', unit: '', min: 0, max: 1, step: 1, defaultValue: 0, control: 'toggle' },
    { key: 'plateGap', label: 'Plate Gap', unit: 'px', min: 16, max: 44, step: 2, defaultValue: 24, control: 'slider' },
  ],
  'elec-diode-sym': [
    { key: 'reversed', label: 'Reverse Direction', unit: '', min: 0, max: 1, step: 1, defaultValue: 0, control: 'toggle' },
  ],
  'elec-led': [
    { key: 'reversed', label: 'Reverse Direction', unit: '', min: 0, max: 1, step: 1, defaultValue: 0, control: 'toggle' },
  ],
  'elec-zener': [
    { key: 'reversed', label: 'Reverse Direction', unit: '', min: 0, max: 1, step: 1, defaultValue: 0, control: 'toggle' },
  ],
  'elec-ac-source': [
    { key: 'phaseDeg', label: 'Wave Phase', unit: '°', min: 0, max: 360, step: 5, defaultValue: 0, control: 'dial' },
  ],
  'chem-retort-stand': [
    { key: 'clampY', label: 'Clamp Height', unit: '%', min: 20, max: 82, step: 2, defaultValue: 38, control: 'slider' },
    { key: 'clampArm', label: 'Arm Reach', unit: '%', min: 35, max: 88, step: 2, defaultValue: 64, control: 'slider' },
  ],
  'chem-bunsen-burner': [
    { key: 'flameHeight', label: 'Flame Height', unit: '%', min: 0, max: 100, step: 5, defaultValue: 75, control: 'slider' },
    { key: 'blueFlame', label: 'Air Hole Open (Blue)', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
  ],
  'chem-test-tube': [
    { key: 'liquidLevel', label: 'Liquid Level', unit: '%', min: 0, max: 85, step: 2, defaultValue: 48, control: 'slider' },
    { key: 'hasStopper', label: 'Rubber Stopper', unit: '', min: 0, max: 1, step: 1, defaultValue: 0, control: 'toggle' },
  ],
  'chem-boiling-tube': [
    { key: 'liquidLevel', label: 'Liquid Level', unit: '%', min: 0, max: 85, step: 2, defaultValue: 45, control: 'slider' },
    { key: 'showBubbles', label: 'Effervescence / Boil', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
  ],
  'chem-separating-funnel': [
    { key: 'liquidLevel', label: 'Liquid Level', unit: '%', min: 10, max: 90, step: 2, defaultValue: 58, control: 'slider' },
    { key: 'stopcockOpen', label: 'Stopcock Open', unit: '', min: 0, max: 1, step: 1, defaultValue: 0, control: 'toggle' },
  ],
  'chem-liebig-condenser': [
    { key: 'jacketFlow', label: 'Cooling Water Jacket', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
  ],
  'chem-gas-jar': [
    { key: 'gasLevel', label: 'Collected Gas %', unit: '%', min: 10, max: 95, step: 2, defaultValue: 64, control: 'slider' },
    { key: 'inverted', label: 'Inverted (Over Water)', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
  ],
  'chem-water-trough': [
    { key: 'waterLevel', label: 'Water Level', unit: '%', min: 25, max: 88, step: 2, defaultValue: 68, control: 'slider' },
    { key: 'hasBeehive', label: 'Beehive Shelf', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, control: 'toggle' },
  ],
  'chem-measuring-cylinder': [
    { key: 'liquidLevel', label: 'Reading Level', unit: '%', min: 10, max: 95, step: 2, defaultValue: 60, control: 'slider' },
  ],
  'chem-thermometer': [
    { key: 'tempC', label: 'Temperature', unit: '°C', min: 0, max: 150, step: 1, defaultValue: 78, control: 'slider' },
  ],
  'chem-evaporating-dish': [
    { key: 'liquidLevel', label: 'Sample Level', unit: '%', min: 0, max: 85, step: 2, defaultValue: 52, control: 'slider' },
  ],
};

export function getSetupParamDefs(shapeId: string): SetupParameterDef[] {
  return SETUP_PARAMS_REGISTRY[shapeId] || [];
}

export function getDefaultParamsForShape(shapeId: string): Record<string, number> {
  const defs = getSetupParamDefs(shapeId);
  const out: Record<string, number> = {};
  for (const d of defs) out[d.key] = d.defaultValue;
  return out;
}

export function getSetupParam(
  shapeId: string,
  params: Record<string, number> | undefined,
  key: string
): number {
  if (params && typeof params[key] === 'number' && Number.isFinite(params[key])) {
    return params[key];
  }
  const def = getSetupParamDefs(shapeId).find((d) => d.key === key);
  return def ? def.defaultValue : 0;
}

export interface ComputedFormulaReadout {
  formula: string;
  lines: { label: string; value: string; highlight?: boolean }[];
}

export function getSetupComputedSummary(
  shapeId: string,
  params?: Record<string, number>,
  gravityOverride?: number
): ComputedFormulaReadout | null {
  const p = (k: string) => getSetupParam(shapeId, params, k);
  const g =
    typeof gravityOverride === 'number' && Number.isFinite(gravityOverride)
      ? Math.max(0, gravityOverride)
      : typeof params?.gravity === 'number' && Number.isFinite(params.gravity)
        ? Math.max(0, params.gravity)
        : 9.81;

  if (shapeId === 'convex-lens' || shapeId === 'concave-lens') {
    const fSigned = shapeId === 'convex-lens' ? p('focalLength') : -p('focalLength');
    const u = -p('objectDist');
    const denom = 1 / fSigned + 1 / u;
    if (Math.abs(denom) < 1e-5) {
      return {
        formula: '1/f = 1/v − 1/u',
        lines: [
          { label: 'Image Dist v', value: '∞ (At Focus)', highlight: true },
          { label: 'Nature', value: 'Parallel Emergent Rays' },
        ],
      };
    }
    const v = 1 / denom;
    const m = v / u;
    const nature = v > 0 ? 'Real, Inverted' : 'Virtual, Erect';
    return {
      formula: '1/f = 1/v − 1/u   |   m = v/u',
      lines: [
        { label: 'Image v', value: `${v.toFixed(1)} px`, highlight: true },
        { label: 'Mag m', value: `${m.toFixed(2)}×` },
        { label: 'Nature', value: nature },
      ],
    };
  }

  if (shapeId === 'concave-mirror' || shapeId === 'convex-mirror') {
    const fSigned = shapeId === 'concave-mirror' ? -p('focalLength') : p('focalLength');
    const u = -p('objectDist');
    const denom = 1 / fSigned - 1 / u;
    if (Math.abs(denom) < 1e-5) {
      return {
        formula: '1/f = 1/v + 1/u',
        lines: [
          { label: 'Image v', value: '∞ (At Focus)', highlight: true },
          { label: 'Nature', value: 'Parallel Reflected Rays' },
        ],
      };
    }
    const v = 1 / denom;
    const m = -v / u;
    const nature = v < 0 ? 'Real, Inverted' : 'Virtual, Erect';
    return {
      formula: '1/f = 1/v + 1/u   |   m = −v/u',
      lines: [
        { label: 'Image v', value: `${v.toFixed(1)} px`, highlight: true },
        { label: 'Mag m', value: `${m.toFixed(2)}×` },
        { label: 'Nature', value: nature },
      ],
    };
  }

  if (shapeId === 'glass-prism') {
    const A = p('prismAngle');
    const i = p('incidentAngle');
    const mu = p('refractiveIndex');
    const r1 = (Math.asin(Math.min(1, Math.sin((i * Math.PI) / 180) / mu)) * 180) / Math.PI;
    const r2 = A - r1;
    const sinE = mu * Math.sin((r2 * Math.PI) / 180);
    if (Math.abs(sinE) > 1) {
      return {
        formula: 'δ = i + e − A   (TIR Check)',
        lines: [
          { label: 'r₁ / r₂', value: `${r1.toFixed(1)}° / ${r2.toFixed(1)}°` },
          { label: 'Second Face', value: 'Total Internal Reflection!', highlight: true },
        ],
      };
    }
    const e = (Math.asin(sinE) * 180) / Math.PI;
    const delta = i + e - A;
    const minDev = Math.abs(r1 - r2) <= 1.2;
    return {
      formula: 'μ sin r = sin i  |  δ = i + e − A',
      lines: [
        { label: 'r₁ / r₂', value: `${r1.toFixed(1)}° / ${r2.toFixed(1)}°` },
        { label: 'Emergent e', value: `${e.toFixed(1)}°` },
        {
          label: minDev ? 'Deviation δ_min' : 'Deviation δ',
          value: `${delta.toFixed(1)}°${minDev ? ' (Min Dev!)' : ''}`,
          highlight: true,
        },
      ],
    };
  }

  if (shapeId === 'inclined-pulley') {
    const th = (p('inclineAngle') * Math.PI) / 180;
    const m1 = p('mass1');
    const m2 = p('mass2');
    const mu = p('frictionMu');
    const drive = m2 - m1 * Math.sin(th);
    const fMax = mu * m1 * g * Math.cos(th);
    if (Math.abs(drive) * g <= fMax) {
      const T = m2 * g;
      return {
        formula: 'Static Equilibrium (|drive| ≤ μ N)',
        lines: [
          { label: 'Accel a', value: '0.00 m/s²', highlight: true },
          { label: 'Tension T', value: `${T.toFixed(1)} N` },
          { label: 'f_max', value: `${fMax.toFixed(1)} N` },
        ],
      };
    }
    const dir = drive > 0 ? 1 : -1;
    const a = Math.abs((m2 * g - m1 * g * Math.sin(th) - dir * fMax) / (m1 + m2));
    const T = dir > 0 ? m2 * (g - a) : m2 * (g + a);
    return {
      formula: 'a = (m₂g − m₁g sinθ ± μ m₁g cosθ)/(m₁+m₂)',
      lines: [
        { label: 'Accel a', value: `${a.toFixed(2)} m/s² (${dir > 0 ? 'm₂ ↓' : 'm₁ ↓'})`, highlight: true },
        { label: 'Tension T', value: `${T.toFixed(1)} N` },
      ],
    };
  }

  if (shapeId === 'fbd-atwood') {
    const m1 = p('mass1');
    const m2 = p('mass2');
    const a = (Math.abs(m2 - m1) * g) / (m1 + m2);
    const T = (2 * m1 * m2 * g) / (m1 + m2);
    return {
      formula: 'a = |m₂−m₁|g/(m₁+m₂)   |   T = 2m₁m₂g/(m₁+m₂)',
      lines: [
        { label: 'Accel a', value: `${a.toFixed(2)} m/s²`, highlight: true },
        { label: 'Tension T', value: `${T.toFixed(1)} N` },
      ],
    };
  }

  if (shapeId === 'fbd-stacked-blocks') {
    const m1 = p('mass1');
    const m2 = p('mass2');
    const F = p('pullForce');
    const topTarget = p('pullTarget') === 1;
    const mu1 = p('mu1');
    const mu2 = p('mu2');
    const f1Max = mu1 * m1 * g;
    const f2Max = mu2 * (m1 + m2) * g;
    if (F <= f2Max && (!topTarget || F <= f1Max)) {
      return {
        formula: 'f₁_max = μ₁m₁g  |  f₂_max = μ₂(m₁+m₂)g',
        lines: [
          { label: 'Regime', value: 'At Rest (Both Blocks Static)', highlight: true },
          { label: 'a₁ / a₂', value: '0.00 / 0.00 m/s²' },
        ],
      };
    }
    const fDrive = topTarget ? Math.min(F, f1Max) : F;
    const aComm = Math.max(0, (F - f2Max) / (m1 + m2));
    if (!topTarget && m1 * aComm <= f1Max) {
      return {
        formula: 'Common Accel (No Relative Slip)',
        lines: [
          { label: 'Regime', value: 'Moving Together', highlight: true },
          { label: 'a₁ = a₂', value: `${aComm.toFixed(2)} m/s²` },
        ],
      };
    }
    if (topTarget && (F - f1Max) / m1 <= Math.max(0, (f1Max - f2Max) / m2)) {
      return {
        formula: 'Common Accel (No Relative Slip)',
        lines: [
          { label: 'Regime', value: 'Moving Together', highlight: true },
          { label: 'a₁ = a₂', value: `${aComm.toFixed(2)} m/s²` },
        ],
      };
    }
    const a1 = topTarget ? Math.max(0, (F - f1Max) / m1) : f1Max / m1;
    const a2 = topTarget ? Math.max(0, (fDrive - f2Max) / m2) : Math.max(0, (F - f1Max - f2Max) / m2);
    return {
      formula: 'Relative Slippage Regime',
      lines: [
        { label: 'Regime', value: topTarget ? 'Top Block Slips Ahead' : 'Top Block Lags Behind', highlight: true },
        { label: 'a₁ / a₂', value: `${a1.toFixed(2)} / ${a2.toFixed(2)} m/s²` },
      ],
    };
  }

  if (shapeId === 'fbd-angled-pull') {
    const F = p('pullForce');
    const al = (p('pullAngle') * Math.PI) / 180;
    const m = p('mass');
    const mu = p('frictionMu');
    const N = Math.max(0, m * g - F * Math.sin(al));
    const liftOff = F * Math.sin(al) >= m * g;
    const a = Math.max(0, (F * Math.cos(al) - mu * N) / m);
    return {
      formula: 'N = mg − F sinα  |  a = (F cosα − μN)/m',
      lines: [
        { label: 'Normal N', value: liftOff ? '0.0 N (Lift-Off!)' : `${N.toFixed(1)} N` },
        { label: 'Accel a', value: `${a.toFixed(2)} m/s²`, highlight: true },
      ],
    };
  }

  if (shapeId === 'fbd-banked-road') {
    const th = (p('bankAngle') * Math.PI) / 180;
    const R = p('radius');
    const mu = p('frictionMu');
    const vOpt = Math.sqrt(R * g * Math.tan(th));
    const minNum = Math.max(0, Math.sin(th) - mu * Math.cos(th));
    const minDen = Math.cos(th) + mu * Math.sin(th);
    const vMin = Math.sqrt((R * g * minNum) / minDen);
    const maxNum = Math.sin(th) + mu * Math.cos(th);
    const maxDen = Math.cos(th) - mu * Math.sin(th);
    const vMax = maxDen > 0.05 ? Math.sqrt((R * g * maxNum) / maxDen) : Infinity;
    return {
      formula: 'v_opt = √(Rg tanθ)  |  Banking ± Friction',
      lines: [
        { label: 'v_opt', value: `${vOpt.toFixed(1)} m/s`, highlight: true },
        { label: 'Safe Range', value: `${vMin.toFixed(1)} – ${Number.isFinite(vMax) ? vMax.toFixed(1) : '∞'} m/s` },
      ],
    };
  }

  if (shapeId === 'fbd-pendulum') {
    const thDeg = p('angle');
    const th = (thDeg * Math.PI) / 180;
    const conical = p('conicalMode') === 1;
    const L = 1.0;
    if (conical) {
      const omega = Math.sqrt(g / (L * Math.cos(th)));
      return {
        formula: 'T cosθ = mg   |   ω = √(g / L cosθ)',
        lines: [
          { label: 'Conical ω', value: `${omega.toFixed(2)} rad/s`, highlight: true },
          { label: 'T / mg', value: `${(1 / Math.cos(th)).toFixed(2)}` },
        ],
      };
    }
    return {
      formula: 'T = mg cosθ + mv²/L',
      lines: [
        { label: 'Angle θ', value: `${thDeg}°`, highlight: true },
        { label: 'T_stat / mg', value: `${Math.cos(th).toFixed(3)}` },
      ],
    };
  }

  if (shapeId === 'fbd-elevator') {
    const a = p('accel');
    const m = p('mass');
    if (a <= -9.79) {
      return {
        formula: 'N = m(g + a)',
        lines: [
          { label: 'Apparent Wt', value: '0.0 N (Weightlessness!)', highlight: true },
        ],
      };
    }
    const N = m * (g + a);
    return {
      formula: 'N = m(g + a)   [+a Upward]',
      lines: [
        { label: 'Normal N', value: `${N.toFixed(1)} N`, highlight: true },
        { label: 'Scale kg', value: `${(N / g).toFixed(1)} kgf` },
      ],
    };
  }

  if (shapeId === 'fbd-spring-mass') {
    const xM = p('displacement') / 100;
    const k = p('stiffness');
    const F = Math.abs(k * xM);
    return {
      formula: 'F = −k x   |   T = 2π√(m/k)',
      lines: [
        { label: 'Restoring F', value: `${F.toFixed(2)} N`, highlight: true },
        { label: 'Energy ½kx²', value: `${(0.5 * k * xM * xM).toFixed(3)} J` },
      ],
    };
  }

  if (shapeId === 'fbd-buoyancy') {
    const rho = p('objDensity');
    const rhoL = p('liqDensity');
    const mode = p('tetherMode');
    const ratio = rho / rhoL;
    if (mode === 1) {
      const T = rho > rhoL ? 1 - rhoL / rho : 0;
      return {
        formula: 'T_top = mg(1 − ρ_L/ρ)',
        lines: [
          { label: 'Ratio ρ/ρ_L', value: ratio.toFixed(2) },
          { label: 'String T', value: T > 0 ? `${(T * 100).toFixed(0)}% of mg` : '0 (Slack - Floats)', highlight: true },
        ],
      };
    }
    if (mode === 2) {
      const T = rho < rhoL ? rhoL / rho - 1 : 0;
      return {
        formula: 'T_floor = F_B − mg',
        lines: [
          { label: 'Ratio ρ/ρ_L', value: ratio.toFixed(2) },
          { label: 'Anchor T', value: T > 0 ? `${(T * 100).toFixed(0)}% of mg` : '0 (Slack - Sinks)', highlight: true },
        ],
      };
    }
    return {
      formula: 'F_B = ρ_L V_sub g',
      lines: [
        { label: 'Ratio ρ/ρ_L', value: ratio.toFixed(2) },
        { label: 'State', value: ratio <= 1 ? `Floats (${(ratio * 100).toFixed(0)}% sub)` : 'Sinks (ρ > ρ_L)', highlight: true },
      ],
    };
  }

  if (shapeId === 'phasor-diagram' || shapeId === 'linear-phasor') {
    const vr = p('vr');
    const vl = p('vl');
    const vc = p('vc');
    const vNet = vl - vc;
    const vRes = Math.hypot(vr, vNet);
    const phiDeg = (Math.atan2(vNet, vr) * 180) / Math.PI;
    const pf = Math.cos((phiDeg * Math.PI) / 180);
    const regime = Math.abs(vNet) < 1 ? 'Resonance (X_L = X_C)' : vNet > 0 ? 'Inductive (V leads I)' : 'Capacitive (V lags I)';
    return {
      formula: 'V = √(V_R² + (V_L − V_C)²)  |  tan φ = (V_L − V_C)/V_R',
      lines: [
        { label: 'Resultant V', value: `${vRes.toFixed(1)} V`, highlight: true },
        { label: 'Net V_L − V_C', value: `${vNet >= 0 ? '+' : ''}${vNet.toFixed(1)} V` },
        { label: 'Phase φ / cos φ', value: `${phiDeg.toFixed(1)}° · ${pf.toFixed(2)}` },
        { label: 'Nature', value: regime },
      ],
    };
  }

  if (shapeId === 'mech-weight' || shapeId === 'mech-mass-multi') {
    const m = p('mass');
    const W = m * g;
    return {
      formula: 'W = m · g',
      lines: [
        { label: 'Gravity g', value: `${g.toFixed(2)} m/s²` },
        { label: 'Weight mg', value: `${W.toFixed(2)} N`, highlight: true },
        ...(shapeId === 'mech-mass-multi'
          ? [{ label: 'Hook Ports', value: '12 active tie points' }]
          : []),
      ],
    };
  }

  if (shapeId === 'mech-inclined-plane' || shapeId === 'mech-wedge') {
    const deg = p('inclineAngle');
    const th = (deg * Math.PI) / 180;
    const mu = p('frictionMu');
    const slideNet = Math.max(0, g * (Math.sin(th) - mu * Math.cos(th)));
    const criticalMu = Math.tan(th);
    return {
      formula: 'a = g(sinθ − μcosθ)  |  tanθ_c = μ',
      lines: [
        { label: 'Slope g sinθ', value: `${(g * Math.sin(th)).toFixed(2)} m/s²` },
        { label: 'Normal g cosθ', value: `${(g * Math.cos(th)).toFixed(2)} m/s²` },
        { label: 'Net slide a', value: slideNet > 0.01 ? `${slideNet.toFixed(2)} m/s²` : '0 (Holds)', highlight: true },
        { label: 'Critical μ_s', value: criticalMu.toFixed(2) },
      ],
    };
  }

  if (shapeId === 'fbd-ladder') {
    const th = (p('angle') * Math.PI) / 180;
    const mu = p('frictionMu');
    const pos = p('climberPos') / 100;
    const minMu = pos / Math.max(0.15, Math.tan(th));
    const safe = mu >= minMu;
    return {
      formula: 'N₁ = mg  |  f = N₂ = (mg·x/L)/tanθ',
      lines: [
        { label: 'Min μ_s', value: minMu.toFixed(2), highlight: true },
        { label: 'Status', value: safe ? 'Equilibrium (Safe)' : 'Will Slip!' },
        { label: 'Gravity g', value: `${g.toFixed(2)} m/s²` },
      ],
    };
  }

  if (isSolid3DShape(shapeId)) {
    const yaw = Math.round(p('yaw'));
    const pitch = Math.round(p('pitch'));
    const roll = Math.round(p('roll'));
    return {
      formula: 'Drag the purple 3D Orbit handle on canvas to rotate freely',
      lines: [
        { label: 'Yaw / Pitch', value: `${yaw}° / ${pitch}°`, highlight: true },
        { label: 'Roll', value: `${roll}°` },
      ],
    };
  }

  return null;
}
