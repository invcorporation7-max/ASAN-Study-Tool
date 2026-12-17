import type { AnalyzedFbdResult } from './fbdAnalyzer';

export type ObjectSilhouette =
  | 'car'
  | 'train'
  | 'bullet'
  | 'ball'
  | 'block'
  | 'person'
  | 'particle'
  | 'satellite'
  | 'boat'
  | 'cylinder'
  | 'disc'
  | 'rod';

export type PhysicalSceneKind =
  | 'horizontal-motion'
  | 'horizontal-pull-block'
  | 'connected-blocks'
  | 'hanging-ropes'
  | 'elevator'
  | 'banked-curve'
  | 'spring-shm'
  | 'pendulum'
  | 'collision'
  | 'optics-ray'
  | 'snell-refraction'
  | 'wave-ydse'
  | 'standing-wave'
  | 'thermo-gas'
  | 'carnot-engine'
  | 'fluid-buoyancy'
  | 'fluid-pipe'
  | 'gravitation-orbit'
  | 'rotation-torque'
  | 'magnetism-field'
  | 'capacitor-rlc'
  | 'photoelectric'
  | 'bohr-atom'
  | 'nuclear-decay'
  | 'galvanic-cell'
  | 'chem-vessel'
  | 'coord-geometry'
  | 'general-object-state';

export interface SceneBadge {
  symbol: string;
  label: string;
  value: string;
  isTarget: boolean;
  isSymbolic: boolean;
}

export interface SceneParamInput {
  symbol: string;
  label: string;
  value: string;
  unit?: string;
  mode: 'value' | 'variable' | 'target';
}

export interface AnalyzedPhysicalScene {
  kind: PhysicalSceneKind;
  title: string;
  conditionSummary: string;
  objectType: ObjectSilhouette;
  objectLabel: string;
  badges: Record<string, SceneBadge>;
  unplacedParams: SceneBadge[];
  meta: {
    anglesDeg: number[];
    isBraking: boolean;
    startsFromRest: boolean;
    opticsElement?: 'convex-lens' | 'concave-lens' | 'concave-mirror' | 'convex-mirror' | 'prism';
    uSign?: number;
    fSign?: number;
    vCalc?: number;
    mag?: number;
    imageNature?: string;
    thermoProcess?: 'isothermal' | 'adiabatic' | 'isobaric' | 'isochoric' | 'general';
    isSolenoid?: boolean;
    hasBField?: boolean;
    isHingedRod?: boolean;
    hasFbd?: boolean;
    waveMode?: 'open-pipe' | 'closed-pipe' | 'string';
    reactionSummary?: string;
  };
}

export function detectObjectEntity(lower: string): { type: ObjectSilhouette; label: string } {
  if (/\b(car|automobile|vehicle|jeep|truck|bus|taxi|scooter|bike|motorcycle)\b/.test(lower)) {
    return { type: 'car', label: 'Car / Vehicle' };
  }
  if (/\b(train|locomotive|metro|railway|coach|bogie)\b/.test(lower)) {
    return { type: 'train', label: 'Train / Coach' };
  }
  if (/\b(bullet|shell|arrow|rocket|missile)\b/.test(lower)) {
    return { type: 'bullet', label: 'Projectile / Bullet' };
  }
  if (/\b(ball|sphere|marble|stone|pebble|cricket|football|bob|pendulum)\b/.test(lower)) {
    return { type: 'ball', label: 'Ball / Sphere' };
  }
  if (/\b(electron|proton|alpha|neutron|photon|charge|ion|particle)\b/.test(lower)) {
    return { type: 'particle', label: 'Charged Particle' };
  }
  if (/\b(satellite|planet|moon|earth|orbit|spacecraft)\b/.test(lower)) {
    return { type: 'satellite', label: 'Satellite / Body' };
  }
  if (/\b(boat|ship|swimmer|raft|ferry|barge)\b/.test(lower)) {
    return { type: 'boat', label: 'Boat / Swimmer' };
  }
  if (/\b(man|person|boy|girl|runner|sprinter|cyclist|passenger|worker)\b/.test(lower)) {
    return { type: 'person', label: 'Person' };
  }
  if (/\b(disc|wheel|flywheel|pulley|ring|hoop)\b/.test(lower)) {
    return { type: 'disc', label: 'Disc / Wheel' };
  }
  if (/\b(rod|bar|beam|stick|ladder)\b/.test(lower)) {
    return { type: 'rod', label: 'Rod / Beam' };
  }
  if (/\b(cylinder|piston|tank|vessel|drum|flask|beaker)\b/.test(lower)) {
    return { type: 'cylinder', label: 'Cylinder / Vessel' };
  }
  return { type: 'block', label: 'Object / Block' };
}

function buildBadgeMap(params: SceneParamInput[]) {
  const map: Record<string, SceneBadge> = {};
  const list: SceneBadge[] = params.map((p) => {
    const b: SceneBadge = {
      symbol: p.symbol,
      label: p.label,
      value: p.mode === 'target' ? '?' : `${p.value}${p.unit ? ` ${p.unit}` : ''}`.trim(),
      isTarget: p.mode === 'target',
      isSymbolic: p.mode === 'variable',
    };
    map[p.symbol] = b;
    return b;
  });
  return { map, list };
}

export function analyzePhysicalScene(
  question: string,
  params: SceneParamInput[],
  _contexts: string[],
  fbd?: AnalyzedFbdResult | null
): AnalyzedPhysicalScene {
  const raw = question.trim();
  const s = raw.toLowerCase();
  const entity = detectObjectEntity(s);
  const { map: badgeMap, list: allBadges } = buildBadgeMap(params);
  const anglesDeg = Array.from(raw.matchAll(/(\d+(?:\.\d+)?)\s*(?:deg|degree|degrees|°)/gi)).map((m) =>
    parseFloat(m[1])
  );
  const isBraking = /brak|retard|decel|stop|stops/.test(s);
  const startsFromRest = /starts from rest|initial velocity.*0|u\s*=\s*0/.test(s);

  const pickUnplaced = (usedSymbols: Set<string>) =>
    allBadges.filter((b) => !usedSymbols.has(b.symbol)).slice(0, 4);

  const makeScene = (
    kind: PhysicalSceneKind,
    title: string,
    conditionSummary: string,
    usedSymbols: string[],
    extraMeta: Partial<AnalyzedPhysicalScene['meta']> = {},
    overrideObj?: { type: ObjectSilhouette; label: string }
  ): AnalyzedPhysicalScene => ({
    kind,
    title,
    conditionSummary,
    objectType: overrideObj?.type ?? entity.type,
    objectLabel: overrideObj?.label ?? entity.label,
    badges: badgeMap,
    unplacedParams: pickUnplaced(new Set(usedSymbols)),
    meta: {
      anglesDeg,
      isBraking,
      startsFromRest,
      hasFbd: Boolean(fbd),
      ...extraMeta,
    },
  });

  // 1. Optics Ray
  if (/lens|mirror|focal length|convex|concave|magnification|image distance/.test(s)) {
    const isMirror = /mirror/.test(s);
    const isConcave = /concave/.test(s);
    const opticsElement: AnalyzedPhysicalScene['meta']['opticsElement'] = isMirror
      ? isConcave
        ? 'concave-mirror'
        : 'convex-mirror'
      : isConcave
        ? 'concave-lens'
        : 'convex-lens';
    const uRaw = Math.abs(parseFloat(badgeMap.u_obj?.value || badgeMap.u?.value || '30') || 30);
    const fRaw = Math.abs(parseFloat(badgeMap.f_lens?.value || badgeMap.f?.value || '15') || 15);
    const uSign = -uRaw;
    const fSign = isMirror ? (isConcave ? -fRaw : fRaw) : isConcave ? -fRaw : fRaw;
    const denom = isMirror ? uSign - fSign : uSign + fSign;
    const vCalc = denom !== 0 ? (fSign * uSign) / denom : 1e6;
    const mag = isMirror ? -vCalc / uSign : vCalc / uSign;
    const imageNature =
      (isMirror && vCalc < 0) || (!isMirror && vCalc > 0)
        ? `Real & ${mag < 0 ? 'Inverted' : 'Erect'} (m = ${mag.toFixed(2)})`
        : `Virtual & ${mag >= 0 ? 'Erect' : 'Inverted'} (m = ${mag.toFixed(2)})`;
    return makeScene(
      'optics-ray',
      `Ray Optics — ${opticsElement.replace('-', ' ').toUpperCase()}`,
      `Principal axis, focal points F & 2F, chief rays & ${imageNature}`,
      ['u_obj', 'u', 'f_lens', 'f', 'v_img', 'v'],
      { opticsElement, uSign, fSign, vCalc, mag, imageNature }
    );
  }

  // 2. Snell Refraction
  if (/refractive index|snell|critical angle|total internal|prism/.test(s)) {
    return makeScene(
      'snell-refraction',
      /prism/.test(s) ? 'Prism Deviation & Dispersion' : "Snell's Law & Refraction",
      'Incident/refracted rays across n₁ → n₂ interface',
      ['n1', 'n2', 'theta1', 'theta2', 'A_prism', 'delta']
    );
  }

  // 3. YDSE
  if (/ydse|double slit|fringe width|interference|diffraction/.test(s)) {
    return makeScene(
      'wave-ydse',
      "Young's Double Slit Interference (YDSE)",
      'Coherent wavefronts S₁, S₂ forming bright/dark fringes β on screen',
      ['lambda', 'd_slit', 'D_screen', 'beta']
    );
  }

  // 4. Standing Wave / Organ Pipe
  if (/organ pipe|standing wave|harmonic|doppler|beat/.test(s)) {
    const waveMode = /closed/.test(s) ? 'closed-pipe' : /open/.test(s) ? 'open-pipe' : 'string';
    return makeScene(
      'standing-wave',
      `Standing Waves (${waveMode.replace('-', ' ')})`,
      'Nodes & antinodes stationary harmonic envelope',
      ['L', 'f', 'lambda', 'v_wave'],
      { waveMode }
    );
  }

  // 5. Carnot Engine
  if (/carnot|heat engine|sink temperature|refrigerator/.test(s)) {
    return makeScene(
      'carnot-engine',
      'Carnot Heat Engine Cycle',
      'Source T_H → Work W_out → Sink T_C energy flow',
      ['T_H', 'T_C', 'eta', 'Q_H', 'W']
    );
  }

  // 6. Thermo Gas Piston
  if (/piston|isothermal|adiabatic|isobaric|isochoric|ideal gas|\bcv\b|\bcp\b/.test(s)) {
    const thermoProcess: AnalyzedPhysicalScene['meta']['thermoProcess'] = /isothermal/.test(s)
      ? 'isothermal'
      : /adiabatic/.test(s)
        ? 'adiabatic'
        : /isobaric/.test(s)
          ? 'isobaric'
          : /isochoric/.test(s)
            ? 'isochoric'
            : 'general';
    return makeScene(
      'thermo-gas',
      `Thermodynamic Piston (${thermoProcess.toUpperCase()})`,
      'Gas expansion/compression inside insulated piston-cylinder',
      ['P', 'V', 'n', 'T', 'W', 'Q'],
      { thermoProcess },
      { type: 'cylinder', label: 'Piston Cylinder' }
    );
  }

  // 7. Fluid Pipe
  if (/venturi|bernoulli|continuity|cross section|efflux/.test(s)) {
    return makeScene(
      'fluid-pipe',
      "Bernoulli & Continuity Venturi Pipe",
      'Incompressible fluid streamlines accelerating through constriction',
      ['A1', 'A2', 'v1', 'v2', 'P1', 'P2']
    );
  }

  // 8. Fluid Buoyancy / Stokes
  if (/buoyant|archimedes|submerged|immersed|terminal velocity|viscosity|stokes/.test(s)) {
    return makeScene(
      'fluid-buoyancy',
      'Archimedes Buoyancy & Viscous Drag',
      'Fluid vessel with upthrust F_B, weight mg & viscous drag',
      ['rho', 'V_sub', 'F_B', 'eta', 'v_t']
    );
  }

  // 9. Gravitation Orbit
  if (/satellite|escape velocity|orbital|kepler|altitude|radius of earth/.test(s)) {
    return makeScene(
      'gravitation-orbit',
      'Orbital Mechanics & Gravitation',
      'Satellite revolving along circular/elliptical orbit around central planet',
      ['M', 'm', 'r', 'v_o', 'T'],
      {},
      { type: 'satellite', label: 'Orbiting Satellite' }
    );
  }

  // 10. Spring SHM
  if (/spring|shm|hooke|stiffness|spring constant|amplitude/.test(s)) {
    return makeScene(
      'spring-shm',
      'Spring-Mass Simple Harmonic Motion',
      'Oscillating mass about equilibrium x = 0 with restoring force −kx',
      ['m', 'k', 'A', 'omega', 'T'],
      {},
      { type: 'block', label: 'Oscillating Block' }
    );
  }

  // 11. Pendulum
  if (/pendulum|simple pendulum|conical/.test(s)) {
    return makeScene(
      'pendulum',
      'Simple / Conical Pendulum Oscillation',
      'Swinging bob of string length L under gravity g',
      ['L', 'g', 'T', 'theta'],
      {},
      { type: 'ball', label: 'Pendulum Bob' }
    );
  }

  // 12. Collision
  if (/collide|collision|restitution|recoil|explosion/.test(s)) {
    return makeScene(
      'collision',
      '1D Momentum Collision & Restitution',
      'Approaching masses m₁, m₂ transferring impulse',
      ['m1', 'm2', 'u1', 'u2', 'v1', 'v2', 'e']
    );
  }

  // 13. Capacitor / RLC
  if (/capacitor|rc circuit|inductor|rlc|impedance|transformer|wheatstone/.test(s)) {
    return makeScene(
      'capacitor-rlc',
      'Capacitor / RLC Transient Circuit',
      'AC/DC series R-L-C loop with voltage source and phasor impedance',
      ['V', 'R', 'C', 'L_ind', 'I', 'tau', 'Z']
    );
  }

  // 14. Magnetism / Solenoid
  if (/solenoid|magnetic field|cyclotron|lorentz|biot|faraday|\bemf\b/.test(s)) {
    const isSolenoid = /solenoid/.test(s);
    return makeScene(
      'magnetism-field',
      isSolenoid ? 'Current-Carrying Solenoid Field' : 'Charged Particle in Magnetic Field B',
      isSolenoid ? 'Axial uniform magnetic field lines inside coiled turns' : 'Lorentz circular cyclotron deflection in perpendicular B-field',
      ['B', 'q', 'v', 'r', 'I', 'n_turns'],
      { isSolenoid, hasBField: true },
      { type: 'particle', label: 'Charged Particle' }
    );
  }

  // 15. Photoelectric
  if (/photoelectric|work function|threshold frequency|stopping potential|de broglie/.test(s)) {
    return makeScene(
      'photoelectric',
      'Photoelectric Effect Vacuum Tube',
      'Incident photons hν ejecting photoelectrons K_max from emitter plate',
      ['phi', 'nu', 'lambda', 'V_s', 'K_max']
    );
  }

  // 16. Bohr Atom
  if (/bohr|hydrogen atom|orbit n=|rydberg|balmer|lyman/.test(s)) {
    return makeScene(
      'bohr-atom',
      'Bohr Atomic Shell Transitions',
      'Quantized electron shells n = 1, 2, 3 emitting ΔE = hν',
      ['Z', 'n1', 'n2', 'E_n', 'lambda']
    );
  }

  // 17. Nuclear Decay
  if (/half life|half-life|radioactive|decay|binding energy|activity/.test(s)) {
    return makeScene(
      'nuclear-decay',
      'Radioactive Decay & Half-Life',
      'Exponential nuclear population N(t) = N₀·e^(−λt)',
      ['N0', 'N', 't_half', 'lambda_dec', 't']
    );
  }

  // 18. Galvanic Cell
  if (/nernst|galvanic|electrode potential|cell emf|electrolysis|\bph\b/.test(s)) {
    return makeScene(
      'galvanic-cell',
      'Electrochemical Galvanic Cell (Zn | Cu)',
      'Anode oxidation, salt bridge ion migration & cathode reduction',
      ['E_cell', 'E0_cell', 'n_e', 'Q', 'pH']
    );
  }

  // 19. Chemistry Vessel
  if (/reaction|moles|molarity|titration|rate constant|arrhenius/.test(s)) {
    return makeScene(
      'chem-vessel',
      'Reaction Vessel & Kinetics',
      'Stirred solution flask with molarity/rate equilibrium telemetry',
      ['n', 'M', 'V', 'k', 'Ea', 'T'],
      { reactionSummary: raw.slice(0, 80) },
      { type: 'cylinder', label: 'Reaction Flask' }
    );
  }

  // 20. Rotation Torque
  if (/torque|moment of inertia|angular momentum|rolling|flywheel|hinged rod/.test(s)) {
    return makeScene(
      'rotation-torque',
      'Rigid Body Rotation & Torque',
      'Rotating body about pivot axis under external torque τ = Iα',
      ['I_mom', 'tau', 'alpha', 'omega', 'L_ang'],
      { isHingedRod: /hinged rod|rod/.test(s) },
      { type: /rod/.test(s) ? 'rod' : 'disc', label: /rod/.test(s) ? 'Pivoted Rod' : 'Rotating Disc' }
    );
  }

  // 21. FBD-delegated mechanics scenes
  if (fbd) {
    if (fbd.scene === 'connected-blocks' || fbd.scene === 'pulley-atwood') {
      return makeScene(
        'connected-blocks',
        fbd.title,
        fbd.subtitle,
        ['m1', 'm2', 'F', 'T', 'a']
      );
    }
    if (fbd.scene === 'hanging-equilibrium') {
      return makeScene('hanging-ropes', fbd.title, fbd.subtitle, ['m', 'T1', 'T2']);
    }
    if (fbd.scene === 'elevator') {
      return makeScene('elevator', fbd.title, fbd.subtitle, ['m', 'a', 'g', 'N']);
    }
    if (fbd.scene === 'circular-banked') {
      return makeScene('banked-curve', fbd.title, fbd.subtitle, ['m', 'theta', 'R', 'v_ideal', 'N']);
    }
    if (fbd.scene === 'horizontal-force' && anglesDeg.length > 0) {
      return makeScene('horizontal-pull-block', fbd.title, fbd.subtitle, ['m', 'F', 'mu', 'N', 'a']);
    }
  }

  if (/\b(boat|river|swimmer|stream)\b/.test(s)) {
    return makeScene(
      'horizontal-motion',
      'River-Boat Relative Velocity Crossing',
      'Boat heading across river current u with resultant drift velocity',
      ['v_b', 'v_r', 'd', 't'],
      {},
      { type: 'boat', label: 'River Boat' }
    );
  }

  // 22. Coordinate Geometry or Kinematics / General fallback
  if (/parabola|ellipse|hyperbola|circle|tangent|focus|directrix/.test(s)) {
    return makeScene(
      'coord-geometry',
      'Coordinate Geometry Locus',
      'Cartesian conic / circle / tangent locus on XY axes',
      ['a_conic', 'b_conic', 'e_ecc', 'h', 'k', 'r']
    );
  }

  if (/accel|retard|brak|velocity|speed|distance|displacement|train|car/.test(s)) {
    return makeScene(
      'horizontal-motion',
      isBraking ? `Rectilinear Braking (${entity.label})` : `Linear Kinematics (${entity.label})`,
      `${startsFromRest ? 'Starts from rest · ' : ''}${isBraking ? 'Uniform deceleration to stop' : 'Accelerated motion along +x datum'}`,
      ['u', 'v', 'a', 't', 's']
    );
  }

  return makeScene(
    'general-object-state',
    `Physical System Schematic (${entity.label})`,
    'Reference datum plane with active known parameters & target variables',
    params.slice(0, 3).map((p) => p.symbol)
  );
}
