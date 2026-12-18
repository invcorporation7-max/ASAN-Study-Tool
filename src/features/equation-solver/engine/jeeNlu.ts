import { convertValueWithUnit } from './unitParser';

export interface JeeExtractedEntity {
  symbol: string;
  label: string;
  valueMode: 'number' | 'variable' | 'expression';
  value: string;
  unit: string;
  sourcePhrase: string;
  isImplicit?: boolean;
  contextHint?: string;
}

export interface JeeNluResult {
  extraContexts: string[];
  givens: JeeExtractedEntity[];
  outputs: Array<{ symbol: string; label: string; contextHint?: string; sourcePhrase: string }>;
}

const SUP_TO_ASCII: Record<string, string> = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '⁺': '+', '⁻': '-',
};

export function normalizeJeeQuestionText(raw: string): string {
  let s = raw.replace(/[–—−]/g, '-');
  s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g, (run) => '^' + run.split('').map((c) => SUP_TO_ASCII[c] || c).join(''));
  s = s.replace(/(\d+(?:\.\d+)?)\s*[×x*]\s*10\^?\(?([+-]?\d+)\)?/gi, '$1e$2');
  s = s.replace(/\b10\^?\(?([+-]?\d+)\)?/gi, '1e$1');
  s = s.replace(/[µμ](?=[A-Za-z])/g, 'u');
  s = s.replace(/(\d\s*[kKmMuUnNpP]?)Ω/g, '$1ohm');
  s = s.replace(/Ω/g, 'ohm');
  s = s.replace(/Å/g, 'angstrom');
  s = s.replace(/°\s*C\b/gi, ' C');
  s = s.replace(/°/g, ' deg');
  return s;
}

const EXTENDED_UNIT_MAP: Record<string, { siScale: number; kind: string }> = {
  '': { siScale: 1, kind: '' },
  C: { siScale: 1, kind: 'C' },
  mC: { siScale: 1e-3, kind: 'C' },
  uC: { siScale: 1e-6, kind: 'C' },
  nC: { siScale: 1e-9, kind: 'C' },
  pC: { siScale: 1e-12, kind: 'C' },
  m: { siScale: 1, kind: 'm' },
  cm: { siScale: 1e-2, kind: 'm' },
  mm: { siScale: 1e-3, kind: 'm' },
  um: { siScale: 1e-6, kind: 'm' },
  nm: { siScale: 1e-9, kind: 'm' },
  pm: { siScale: 1e-12, kind: 'm' },
  km: { siScale: 1e3, kind: 'm' },
  angstrom: { siScale: 1e-10, kind: 'm' },
  'm^2': { siScale: 1, kind: 'm^2' },
  'cm^2': { siScale: 1e-4, kind: 'm^2' },
  'mm^2': { siScale: 1e-6, kind: 'm^2' },
  'cm^3': { siScale: 1e-6, kind: 'm^3' },
  cc: { siScale: 1e-6, kind: 'm^3' },
  'm^3': { siScale: 1, kind: 'm^3' },
  L: { siScale: 1e-3, kind: 'm^3' },
  mL: { siScale: 1e-6, kind: 'm^3' },
  'kg/m^3': { siScale: 1, kind: 'kg/m^3' },
  'g/cm^3': { siScale: 1e3, kind: 'kg/m^3' },
  'g/cc': { siScale: 1e3, kind: 'kg/m^3' },
  T: { siScale: 1, kind: 'T' },
  tesla: { siScale: 1, kind: 'T' },
  mT: { siScale: 1e-3, kind: 'T' },
  uT: { siScale: 1e-6, kind: 'T' },
  gauss: { siScale: 1e-4, kind: 'T' },
  F: { siScale: 1, kind: 'F' },
  mF: { siScale: 1e-3, kind: 'F' },
  uF: { siScale: 1e-6, kind: 'F' },
  nF: { siScale: 1e-9, kind: 'F' },
  pF: { siScale: 1e-12, kind: 'F' },
  H: { siScale: 1, kind: 'H' },
  mH: { siScale: 1e-3, kind: 'H' },
  uH: { siScale: 1e-6, kind: 'H' },
  henry: { siScale: 1, kind: 'H' },
  Hz: { siScale: 1, kind: 'Hz' },
  kHz: { siScale: 1e3, kind: 'Hz' },
  MHz: { siScale: 1e6, kind: 'Hz' },
  GHz: { siScale: 1e9, kind: 'Hz' },
  's^-1': { siScale: 1, kind: 'Hz' },
  'min^-1': { siScale: 1 / 60, kind: 'Hz' },
  'rad/s': { siScale: 1, kind: 'rad/s' },
  rpm: { siScale: (2 * Math.PI) / 60, kind: 'rad/s' },
  eV: { siScale: 1.602176634e-19, kind: 'J' },
  keV: { siScale: 1.602176634e-16, kind: 'J' },
  MeV: { siScale: 1.602176634e-13, kind: 'J' },
  J: { siScale: 1, kind: 'J' },
  kJ: { siScale: 1e3, kind: 'J' },
  cal: { siScale: 4.184, kind: 'J' },
  kcal: { siScale: 4184, kind: 'J' },
  'kJ/mol': { siScale: 1e3, kind: 'J/mol' },
  'J/mol': { siScale: 1, kind: 'J/mol' },
  W: { siScale: 1, kind: 'W' },
  kW: { siScale: 1e3, kind: 'W' },
  MW: { siScale: 1e6, kind: 'W' },
  V: { siScale: 1, kind: 'V' },
  kV: { siScale: 1e3, kind: 'V' },
  mV: { siScale: 1e-3, kind: 'V' },
  A: { siScale: 1, kind: 'A' },
  mA: { siScale: 1e-3, kind: 'A' },
  uA: { siScale: 1e-6, kind: 'A' },
  ohm: { siScale: 1, kind: 'ohm' },
  kohm: { siScale: 1e3, kind: 'ohm' },
  Mohm: { siScale: 1e6, kind: 'ohm' },
  'N/m': { siScale: 1, kind: 'N/m' },
  'N/cm': { siScale: 100, kind: 'N/m' },
  Pa: { siScale: 1, kind: 'Pa' },
  kPa: { siScale: 1e3, kind: 'Pa' },
  MPa: { siScale: 1e6, kind: 'Pa' },
  atm: { siScale: 101325, kind: 'Pa' },
  mmHg: { siScale: 101325 / 760, kind: 'Pa' },
  torr: { siScale: 101325 / 760, kind: 'Pa' },
  'kg*m^2': { siScale: 1, kind: 'kg*m^2' },
};

export function convertExtendedJeeUnit(
  value: number,
  rawUnit: string
): { siValue: number; siUnit: string; converted: boolean } {
  const clean = rawUnit.trim();
  const hit = EXTENDED_UNIT_MAP[clean];
  if (hit) {
    return { siValue: value * hit.siScale, siUnit: hit.kind, converted: Math.abs(hit.siScale - 1) > 1e-12 };
  }
  const conv = convertValueWithUnit(value, clean);
  return {
    siValue: conv.siValue,
    siUnit: conv.targetUnit,
    converted: Math.abs(conv.siValue - value) > 1e-12 || conv.targetUnit !== clean,
  };
}

export function extractJeeDomainEntities(rawText: string, givenText: string, findText: string): JeeNluResult {
  const lower = rawText.toLowerCase();
  const givenLower = givenText.toLowerCase();
  const findLower = findText.toLowerCase();
  const extraContexts = new Set<string>();
  const givens: JeeExtractedEntity[] = [];
  const outputs: JeeNluResult['outputs'] = [];

  const isOptics = /\b(lens|mirror|focal\s+length|convex|concave|refractive\s+index|snell|prism|magnification)\b/i.test(lower);
  const isWaveOptics = /\b(ydse|double\s+slit|fringe\s+width|slit\s+separation|diffraction|brewster|malus)\b/i.test(lower);
  const isMagnetism = /\b(magnetic|tesla|lorentz|cyclotron|solenoid|toroid|biot|ampere|flux|faraday)\b/i.test(lower);
  const isCapacitor = /\b(capacitor|capacitance|dielectric|rc\s+circuit|farad)\b/i.test(lower);
  const isAC = /\b(inductor|inductance|rlc|impedance|resonance|rms|power\s+factor|transformer)\b/i.test(lower);
  const isModern = /\b(photoelectric|work\s+function|threshold|stopping\s+potential|de\s+broglie|bohr|rydberg|half[\s-]*life|radioactive|photon)\b/i.test(lower);
  const isGravitation = /\b(satellite|escape\s+velocity|orbital|kepler|gravitational|earth)\b/i.test(lower);
  const isFluids = /\b(bernoulli|venturi|continuity|viscosity|stokes|terminal\s+velocity|reynolds|surface\s+tension|capillary|archimedes|buoyant|efflux)\b/i.test(lower);
  const isRotation = /\b(torque|moment\s+of\s+inertia|angular\s+momentum|rolling|flywheel|gyration|rad\/s|rpm)\b/i.test(lower);
  const isSprings = /\b(spring|shm|hooke|pendulum|oscillat|amplitude|stiffness)\b/i.test(lower);
  const isThermoAdv = /\b(carnot|isothermal|adiabatic|isobaric|isochoric|monatomic|diatomic|calorimetry|stefan|wien|specific\s+heat|latent\s+heat)\b/i.test(lower);
  const isChem = /\b(buffer|pka|pkb|ph\b|poh\b|henderson|molarity|molality|nernst|faraday|half\s+life|rate\s+constant|arrhenius|osmotic|boil|freeze|vant\s+hoff|gibbs|enthalpy|entropy)\b/i.test(lower);
  const isCoordGeo = /\b(slope|intercept|distance\s+between\s+points|circle|parabola|ellipse|hyperbola|latus\s+rectum|eccentricity|directrix|perpendicular\s+distance)\b/i.test(lower);
  const isVectors = /\b(dot\s+product|cross\s+product|magnitude\s+of\s+vector|plane|direction\s+cosine)\b/i.test(lower);
  const isSeq = /\b(arithmetic\s+progression|geometric\s+progression|a\.p\.|g\.p\.|nth\s+term|common\s+difference|common\s+ratio)\b/i.test(lower);
  const isProb = /\b(probability|bayes|conditional\s+probability|binomial\s+distribution|variance|standard\s+deviation)\b/i.test(lower);
  const isCalc = /\b(derivative|differentiate|integral|integrate|slope\s+of\s+tangent)\b/i.test(lower);
  const isAlgebraMeans = /\b(am|gm|hm|arithmetic\s+mean|geometric\s+mean|harmonic\s+mean)\b/i.test(lower);

  const pushCtx = (c: string) => extraContexts.add(c);
  if (isOptics) pushCtx('Ray Optics');
  if (isWaveOptics) pushCtx('Wave Optics');
  if (isMagnetism) pushCtx('Magnetism & EMI');
  if (isCapacitor) pushCtx('Capacitors');
  if (isAC) pushCtx('AC Circuits');
  if (isModern) pushCtx('Modern Physics');
  if (isGravitation) pushCtx('Gravitation');
  if (isFluids) pushCtx('Fluids');
  if (isRotation) pushCtx('Rotation');
  if (isSprings) pushCtx('SHM & Waves');
  if (isThermoAdv) pushCtx('Thermal Physics');
  if (isChem) pushCtx(lower.includes('buffer') || lower.includes('ph') ? 'Equilibrium' : lower.includes('nernst') ? 'Electrochemistry' : 'Chemical Kinetics');
  if (isCoordGeo) pushCtx('Coordinate Geometry');
  if (isVectors) pushCtx('Vectors & 3D');
  if (isSeq) pushCtx('Sequences & Series');
  if (isProb) pushCtx('Probability');
  if (isCalc) pushCtx('Calculus Lab');
  if (isAlgebraMeans) pushCtx('Algebra Means');

  // Implicit particles
  if (/\bproton\b/i.test(givenLower)) {
    givens.push({ symbol: 'm', label: 'Proton mass', valueMode: 'number', value: '1.6726e-27', unit: 'kg', sourcePhrase: 'proton', isImplicit: true });
    givens.push({ symbol: 'q', label: 'Proton charge', valueMode: 'number', value: '1.6022e-19', unit: 'C', sourcePhrase: 'proton', isImplicit: true });
  } else if (/\belectron\b/i.test(givenLower)) {
    givens.push({ symbol: 'm', label: 'Electron mass', valueMode: 'number', value: '9.1094e-31', unit: 'kg', sourcePhrase: 'electron', isImplicit: true });
    givens.push({ symbol: 'q', label: 'Electron charge', valueMode: 'number', value: '1.6022e-19', unit: 'C', sourcePhrase: 'electron', isImplicit: true });
  } else if (/\balpha\s+particle\b/i.test(givenLower)) {
    givens.push({ symbol: 'm', label: 'Alpha mass', valueMode: 'number', value: '6.6447e-27', unit: 'kg', sourcePhrase: 'alpha particle', isImplicit: true });
    givens.push({ symbol: 'q', label: 'Alpha charge', valueMode: 'number', value: '3.2044e-19', unit: 'C', sourcePhrase: 'alpha particle', isImplicit: true });
  }

  if (isMagnetism && /\bperpendicular\b/i.test(givenLower)) {
    givens.push({ symbol: 'theta', label: 'Field angle θ', valueMode: 'number', value: '90', unit: 'deg', sourcePhrase: 'perpendicular', isImplicit: true });
  }
  if (/\bhydrogen\s+atom\b/i.test(lower)) {
    givens.push({ symbol: 'Z_atom', label: 'Atomic number Z', valueMode: 'number', value: '1', unit: '', sourcePhrase: 'hydrogen atom', isImplicit: true, contextHint: 'Modern Physics' });
  } else if (/\bhe\+\b/i.test(lower)) {
    givens.push({ symbol: 'Z_atom', label: 'Atomic number Z', valueMode: 'number', value: '2', unit: '', sourcePhrase: 'He+', isImplicit: true, contextHint: 'Modern Physics' });
  } else if (/\bli2\+\b/i.test(lower)) {
    givens.push({ symbol: 'Z_atom', label: 'Atomic number Z', valueMode: 'number', value: '3', unit: '', sourcePhrase: 'Li2+', isImplicit: true, contextHint: 'Modern Physics' });
  }

  const orbMatch = lower.match(/\b(ground\s+state|1st|first|2nd|second|3rd|third|4th|fourth|5th|fifth)\s+(?:orbit|state|level|shell)\b/);
  if (orbMatch && isModern) {
    const map: Record<string, string> = { 'ground state': '1', '1st': '1', first: '1', '2nd': '2', second: '2', '3rd': '3', third: '3', '4th': '4', fourth: '4', '5th': '5', fifth: '5' };
    const nVal = map[orbMatch[1].replace(/\s+/g, ' ')] || '1';
    givens.push({ symbol: 'n_orb', label: 'Orbit n', valueMode: 'number', value: nVal, unit: '', sourcePhrase: orbMatch[0], contextHint: 'Modern Physics' });
  }

  if (isGravitation && /\bearth\b/i.test(givenLower)) {
    givens.push({ symbol: 'M', label: 'Earth mass M', valueMode: 'number', value: '5.972e24', unit: 'kg', sourcePhrase: 'Earth', isImplicit: true, contextHint: 'Gravitation' });
    givens.push({ symbol: 'R_planet', label: 'Earth radius R', valueMode: 'number', value: '6.371e6', unit: 'm', sourcePhrase: 'Earth', isImplicit: true, contextHint: 'Gravitation' });
  }
  if (isFluids && /\bwater\b/i.test(givenLower)) {
    givens.push({ symbol: 'rho', label: 'Water density ρ', valueMode: 'number', value: '1000', unit: 'kg/m^3', sourcePhrase: 'water', isImplicit: true, contextHint: 'Fluids' });
  }

  // Two 2D points
  const pts2d = Array.from(rawText.matchAll(/\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/g));
  if (pts2d.length >= 2 && isCoordGeo) {
    givens.push({ symbol: 'x1', label: 'x₁', valueMode: 'number', value: pts2d[0][1], unit: '', sourcePhrase: pts2d[0][0], contextHint: 'Coordinate Geometry' });
    givens.push({ symbol: 'y1', label: 'y₁', valueMode: 'number', value: pts2d[0][2], unit: '', sourcePhrase: pts2d[0][0], contextHint: 'Coordinate Geometry' });
    givens.push({ symbol: 'x2', label: 'x₂', valueMode: 'number', value: pts2d[1][1], unit: '', sourcePhrase: pts2d[1][0], contextHint: 'Coordinate Geometry' });
    givens.push({ symbol: 'y2', label: 'y₂', valueMode: 'number', value: pts2d[1][2], unit: '', sourcePhrase: pts2d[1][0], contextHint: 'Coordinate Geometry' });
  }

  // Ray Optics u_obj, f_lens, v_img
  if (isOptics) {
    const objM = rawText.match(/object\s+(?:is\s+)?(?:placed|kept|at)?\s*(?:distance\s*(?:of|=)?\s*)?(-?\d+(?:\.\d+)?)\s*(cm|mm|m)\b/i);
    if (objM) {
      const val = -Math.abs(Number(objM[1]));
      givens.push({ symbol: 'u_obj', label: 'Object distance u', valueMode: 'number', value: String(val), unit: objM[2], sourcePhrase: objM[0], contextHint: 'Ray Optics' });
    }
    const focM = rawText.match(/focal\s+length\s*(?:of|is|=)?\s*(-?\d+(?:\.\d+)?)\s*(cm|mm|m)\b/i);
    if (focM) {
      const isConcave = /\bconcave\b/i.test(lower);
      const val = isConcave ? -Math.abs(Number(focM[1])) : Math.abs(Number(focM[1]));
      givens.push({ symbol: 'f_lens', label: 'Focal length f', valueMode: 'number', value: String(val), unit: focM[2], sourcePhrase: focM[0], contextHint: 'Ray Optics' });
    }
    if (/image\s+distance/i.test(findLower)) {
      outputs.push({ symbol: 'v_img', label: 'Image distance v', contextHint: 'Ray Optics', sourcePhrase: 'image distance' });
    }
    if (/magnification/i.test(findLower)) {
      outputs.push({ symbol: 'm_opt', label: 'Magnification m', contextHint: 'Ray Optics', sourcePhrase: 'magnification' });
    }
  }

  // Wave Optics YDSE
  if (isWaveOptics) {
    const slitM = rawText.match(/slit\s+(?:separation|width|distance)\s*(?:is|of|=)?\s*(\d+(?:\.\d+)?)\s*(mm|cm|um|m)\b/i);
    if (slitM) givens.push({ symbol: 'd_slit', label: 'Slit separation d', valueMode: 'number', value: slitM[1], unit: slitM[2], sourcePhrase: slitM[0], contextHint: 'Wave Optics' });
    const scrM = rawText.match(/screen\s+(?:distance|is\s+at)?\s*(?:is|of|=)?\s*(\d+(?:\.\d+)?)\s*(m|cm|mm)\b/i);
    if (scrM) givens.push({ symbol: 'D_scr', label: 'Screen distance D', valueMode: 'number', value: scrM[1], unit: scrM[2], sourcePhrase: scrM[0], contextHint: 'Wave Optics' });
    const wlM = rawText.match(/wavelength\s*(?:is|of|=)?\s*(\d+(?:\.\d+)?)\s*(nm|angstrom|um|cm|m)\b/i);
    if (wlM) givens.push({ symbol: 'lam', label: 'Wavelength λ', valueMode: 'number', value: wlM[1], unit: wlM[2], sourcePhrase: wlM[0], contextHint: 'Wave Optics' });
    if (/fringe\s+width/i.test(findLower)) {
      outputs.push({ symbol: 'beta_fringe', label: 'Fringe width β', contextHint: 'Wave Optics', sourcePhrase: 'fringe width' });
    }
  }

  // Buffer / Equilibrium pH
  if (isChem) {
    const pkaM = rawText.match(/\bpka\s*(?:=|is|of)?\s*(\d+(?:\.\d+)?)/i);
    if (pkaM) givens.push({ symbol: 'pKa', label: 'pKa', valueMode: 'number', value: pkaM[1], unit: '', sourcePhrase: pkaM[0], contextHint: 'Equilibrium' });
    const saltM = rawText.match(/salt\s+(?:concentration|conc\.?)?\s*(?:=|is|of)?\s*(\d+(?:\.\d+)?)/i);
    if (saltM) givens.push({ symbol: 'C_salt', label: '[Salt]', valueMode: 'number', value: saltM[1], unit: '', sourcePhrase: saltM[0], contextHint: 'Equilibrium' });
    const acidM = rawText.match(/acid\s+(?:concentration|conc\.?)?\s*(?:=|is|of)?\s*(\d+(?:\.\d+)?)/i);
    if (acidM) givens.push({ symbol: 'C_acid', label: '[Acid]', valueMode: 'number', value: acidM[1], unit: '', sourcePhrase: acidM[0], contextHint: 'Equilibrium' });
    if (/\bph\b/i.test(findLower)) {
      outputs.push({ symbol: 'pH', label: 'pH', contextHint: 'Equilibrium', sourcePhrase: 'pH' });
    }
  }

  return { extraContexts: Array.from(extraContexts), givens, outputs };
}
