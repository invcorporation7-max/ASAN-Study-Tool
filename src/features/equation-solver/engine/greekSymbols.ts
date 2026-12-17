import type { Subject } from './types';

export interface GreekJeeMeaning {
  context: string;
  subject: Subject;
  meaning: string;
  canonicalSymbol: string;
  unit?: string;
}

export interface GreekSymbolDef {
  symbol: string;
  ascii: string;
  name: string;
  shortMeaning: string;
  primaryMeaning: string;
  primaryContext: string;
  unit?: string;
  aliases: string[];
  jeeMeanings: GreekJeeMeaning[];
}

export const GREEK_SYMBOL_DEFS: GreekSymbolDef[] = [
  {
    symbol: 'α', ascii: 'alpha', name: 'Alpha', shortMeaning: 'Ang. Accel',
    primaryMeaning: 'Angular Acceleration α (rad/s²)', primaryContext: 'Rotation', unit: 'rad/s²',
    aliases: ['alpha', 'angular_acceleration', 'angularacceleration', 'ang_accel', 'angaccel', 'alpha_th', 'alpha_dis'],
    jeeMeanings: [
      { context: 'Rotation', subject: 'Physics', meaning: 'Angular Acceleration α', canonicalSymbol: 'alpha', unit: 'rad/s²' },
      { context: 'Thermal Physics', subject: 'Physics', meaning: 'Linear Thermal Expansion Coeff α', canonicalSymbol: 'alpha_th', unit: 'K⁻¹' },
      { context: 'Equilibrium', subject: 'Chemistry', meaning: 'Degree of Dissociation α', canonicalSymbol: 'alpha_dis' },
      { context: 'Nuclear Physics', subject: 'Physics', meaning: 'Alpha Particle (⁴He²⁺)', canonicalSymbol: 'alpha' },
    ],
  },
  {
    symbol: 'β', ascii: 'beta', name: 'Beta', shortMeaning: 'Fringe / β',
    primaryMeaning: 'Fringe Width β (YDSE) / Area Expansion Coeff β', primaryContext: 'Wave Optics', unit: 'm',
    aliases: ['beta', 'beta_fringe', 'beta_therm', 'fringe_width'],
    jeeMeanings: [
      { context: 'Wave Optics', subject: 'Physics', meaning: 'YDSE Fringe Width β', canonicalSymbol: 'beta_fringe', unit: 'm' },
      { context: 'Thermal Physics', subject: 'Physics', meaning: 'Area Thermal Expansion Coeff β = 2α', canonicalSymbol: 'beta_therm', unit: 'K⁻¹' },
      { context: 'Semiconductors', subject: 'Physics', meaning: 'Transistor Current Gain β = Ic/Ib', canonicalSymbol: 'beta' },
    ],
  },
  {
    symbol: 'γ', ascii: 'gamma', name: 'Gamma', shortMeaning: 'Cp/Cv (γ)',
    primaryMeaning: 'Adiabatic Index γ (Cp / Cv)', primaryContext: 'Thermal Physics',
    aliases: ['gamma', 'adiabatic_index', 'gamma_therm', 'surface_tension'],
    jeeMeanings: [
      { context: 'Thermal Physics', subject: 'Physics', meaning: 'Adiabatic Index γ = Cp / Cv', canonicalSymbol: 'gamma' },
      { context: 'Thermal Physics', subject: 'Physics', meaning: 'Volume Expansion Coeff γ = 3α', canonicalSymbol: 'gamma_therm', unit: 'K⁻¹' },
      { context: 'Fluids', subject: 'Physics', meaning: 'Surface Tension γ', canonicalSymbol: 'T_surf', unit: 'N/m' },
    ],
  },
  {
    symbol: 'δ', ascii: 'delta', name: 'Delta (lowercase)', shortMeaning: 'Path Diff',
    primaryMeaning: 'Optical Path Difference δ / Angle of Deviation δ', primaryContext: 'Wave Optics', unit: 'm',
    aliases: ['delta', 'delta_path', 'path_difference', 'deviation'],
    jeeMeanings: [
      { context: 'Wave Optics', subject: 'Physics', meaning: 'Optical Path Difference δ = d sin θ', canonicalSymbol: 'delta_path', unit: 'm' },
      { context: 'Ray Optics', subject: 'Physics', meaning: 'Prism Angle of Deviation δ', canonicalSymbol: 'delta', unit: 'rad' },
    ],
  },
  {
    symbol: 'ε', ascii: 'eps', name: 'Epsilon', shortMeaning: 'EMF / Perm.',
    primaryMeaning: 'Permittivity ε / Induced EMF ε', primaryContext: 'Electrostatics', unit: 'F/m',
    aliases: ['eps', 'epsilon', 'permittivity', 'emf', 'eps0'],
    jeeMeanings: [
      { context: 'Electrostatics', subject: 'Physics', meaning: 'Permittivity ε (Vacuum ε₀)', canonicalSymbol: 'eps0', unit: 'F/m' },
      { context: 'Magnetism', subject: 'Physics', meaning: 'Induced EMF ε', canonicalSymbol: 'emf', unit: 'V' },
      { context: 'Mechanics', subject: 'Physics', meaning: 'Longitudinal Strain ε = ΔL/L', canonicalSymbol: 'eps' },
    ],
  },
  {
    symbol: 'ζ', ascii: 'zeta', name: 'Zeta', shortMeaning: 'Damping ζ',
    primaryMeaning: 'Damping Ratio ζ (Oscillations & Circuits)', primaryContext: 'SHM & Waves',
    aliases: ['zeta', 'damping_ratio'],
    jeeMeanings: [
      { context: 'SHM & Waves', subject: 'Physics', meaning: 'Damping Ratio ζ', canonicalSymbol: 'zeta' },
    ],
  },
  {
    symbol: 'η', ascii: 'eta', name: 'Eta', shortMeaning: 'Efficiency',
    primaryMeaning: 'Thermal Efficiency η / Coefficient of Viscosity η', primaryContext: 'Thermal Physics',
    aliases: ['eta', 'efficiency', 'eta_visc', 'viscosity'],
    jeeMeanings: [
      { context: 'Thermal Physics', subject: 'Physics', meaning: 'Carnot / Heat Engine Efficiency η', canonicalSymbol: 'eta' },
      { context: 'Fluids', subject: 'Physics', meaning: 'Coefficient of Viscosity η', canonicalSymbol: 'eta_visc', unit: 'Pa·s' },
    ],
  },
  {
    symbol: 'θ', ascii: 'theta', name: 'Theta', shortMeaning: 'Angle θ',
    primaryMeaning: 'Angle θ (Launch / Incline / Rotation / Phase)', primaryContext: 'Projectile Motion', unit: 'rad',
    aliases: ['theta', 'theta_tr', 'theta_rot', 'angle'],
    jeeMeanings: [
      { context: 'Projectile Motion', subject: 'Physics', meaning: 'Launch Angle θ', canonicalSymbol: 'theta', unit: 'rad' },
      { context: 'Mechanics', subject: 'Physics', meaning: 'Incline Plane Angle θ', canonicalSymbol: 'theta', unit: 'rad' },
      { context: 'Rotation', subject: 'Physics', meaning: 'Angular Displacement θ', canonicalSymbol: 'theta_rot', unit: 'rad' },
      { context: 'Trigonometry', subject: 'Mathematics', meaning: 'Trigonometric Angle θ', canonicalSymbol: 'theta_tr', unit: 'rad' },
    ],
  },
  {
    symbol: 'κ', ascii: 'kappa', name: 'Kappa', shortMeaning: 'Dielectric κ',
    primaryMeaning: 'Dielectric Constant κ / Electrical Conductivity κ', primaryContext: 'Electrostatics',
    aliases: ['kappa', 'kappa_d', 'kappa_cond', 'dielectric', 'conductivity'],
    jeeMeanings: [
      { context: 'Electrostatics', subject: 'Physics', meaning: 'Dielectric Constant κ', canonicalSymbol: 'kappa_d' },
      { context: 'Circuits', subject: 'Physics', meaning: 'Electrical Conductivity κ = 1/ρ', canonicalSymbol: 'kappa_cond', unit: 'S/m' },
      { context: 'Electrochemistry', subject: 'Chemistry', meaning: 'Specific Conductance κ', canonicalSymbol: 'kappa', unit: 'S/m' },
    ],
  },
  {
    symbol: 'λ', ascii: 'lam', name: 'Lambda', shortMeaning: 'Wavelength',
    primaryMeaning: 'Wavelength λ (m) / Radioactive Decay Constant λ', primaryContext: 'Modern Physics', unit: 'm',
    aliases: ['lam', 'lambda', 'wavelength', 'lam_dec', 'decay_constant'],
    jeeMeanings: [
      { context: 'Modern Physics', subject: 'Physics', meaning: 'Photon / de Broglie Wavelength λ', canonicalSymbol: 'lam', unit: 'm' },
      { context: 'Wave Optics', subject: 'Physics', meaning: 'Light Wavelength λ', canonicalSymbol: 'lam', unit: 'm' },
      { context: 'SHM & Waves', subject: 'Physics', meaning: 'Wave Wavelength λ', canonicalSymbol: 'lam', unit: 'm' },
      { context: 'Nuclear Physics', subject: 'Physics', meaning: 'Radioactive Decay Constant λ', canonicalSymbol: 'lam_dec', unit: 's⁻¹' },
    ],
  },
  {
    symbol: 'μ', ascii: 'mu', name: 'Mu', shortMeaning: 'Friction/μ',
    primaryMeaning: 'Coefficient of Friction μ / Refractive Index μ', primaryContext: 'Mechanics',
    aliases: ['mu', 'friction', 'refractive_index', 'mu1', 'mu2', 'mu_red'],
    jeeMeanings: [
      { context: 'Mechanics', subject: 'Physics', meaning: 'Coefficient of Friction μ', canonicalSymbol: 'mu' },
      { context: 'Ray Optics', subject: 'Physics', meaning: 'Refractive Index μ', canonicalSymbol: 'mu1' },
      { context: 'SHM & Waves', subject: 'Physics', meaning: 'Linear Mass Density μ (kg/m)', canonicalSymbol: 'mu_lin', unit: 'kg/m' },
      { context: 'Magnetism', subject: 'Physics', meaning: 'Magnetic Permeability μ', canonicalSymbol: 'mu0', unit: 'T·m/A' },
    ],
  },
  {
    symbol: 'ν', ascii: 'nu', name: 'Nu', shortMeaning: 'Frequency',
    primaryMeaning: 'Frequency ν (Hz)', primaryContext: 'Modern Physics', unit: 'Hz',
    aliases: ['nu', 'freq', 'frequency', 'f_freq'],
    jeeMeanings: [
      { context: 'Modern Physics', subject: 'Physics', meaning: 'Photon / Light Frequency ν', canonicalSymbol: 'nu', unit: 'Hz' },
      { context: 'SHM & Waves', subject: 'Physics', meaning: 'Wave Frequency ν / f', canonicalSymbol: 'f_freq', unit: 'Hz' },
    ],
  },
  {
    symbol: 'ξ', ascii: 'xi', name: 'Xi', shortMeaning: 'Extent ξ',
    primaryMeaning: 'Extent of Reaction ξ / Damping Parameter ξ', primaryContext: 'Equilibrium',
    aliases: ['xi', 'extent'],
    jeeMeanings: [
      { context: 'Equilibrium', subject: 'Chemistry', meaning: 'Extent of Chemical Reaction ξ', canonicalSymbol: 'xi', unit: 'mol' },
    ],
  },
  {
    symbol: 'π', ascii: 'pi', name: 'Pi', shortMeaning: '3.14159',
    primaryMeaning: 'Mathematical Constant π ≈ 3.14159265', primaryContext: 'Mathematics',
    aliases: ['pi'],
    jeeMeanings: [
      { context: 'Trigonometry', subject: 'Mathematics', meaning: 'Circle Ratio π ≈ 3.14159265', canonicalSymbol: 'pi' },
      { context: 'Solutions', subject: 'Chemistry', meaning: 'Osmotic Pressure Π = iCRT', canonicalSymbol: 'Pi_osm', unit: 'Pa' },
    ],
  },
  {
    symbol: 'ρ', ascii: 'rho', name: 'Rho', shortMeaning: 'Density ρ',
    primaryMeaning: 'Fluid / Mass Density ρ (kg/m³) / Electrical Resistivity ρ', primaryContext: 'Fluids', unit: 'kg/m³',
    aliases: ['rho', 'density', 'rho_res', 'resistivity'],
    jeeMeanings: [
      { context: 'Fluids', subject: 'Physics', meaning: 'Mass / Fluid Density ρ', canonicalSymbol: 'rho', unit: 'kg/m³' },
      { context: 'Circuits', subject: 'Physics', meaning: 'Electrical Resistivity ρ', canonicalSymbol: 'rho_res', unit: 'Ω·m' },
    ],
  },
  {
    symbol: 'σ', ascii: 'sigma', name: 'Sigma (lowercase)', shortMeaning: 'Charge σ',
    primaryMeaning: 'Surface Charge Density σ (C/m²) / Stress σ / Stefan-Boltzmann σ', primaryContext: 'Electrostatics', unit: 'C/m²',
    aliases: ['sigma', 'sigma_surf', 'sigma_sb', 'surface_charge_density', 'stress'],
    jeeMeanings: [
      { context: 'Electrostatics', subject: 'Physics', meaning: 'Surface Charge Density σ = q/A', canonicalSymbol: 'sigma_surf', unit: 'C/m²' },
      { context: 'Thermal Physics', subject: 'Physics', meaning: 'Stefan-Boltzmann Constant σ', canonicalSymbol: 'sigma_sb', unit: 'W/(m²·K⁴)' },
      { context: 'Mechanics', subject: 'Physics', meaning: 'Normal Mechanical Stress σ = F/A', canonicalSymbol: 'sigma' },
    ],
  },
  {
    symbol: 'τ', ascii: 'tau', name: 'Tau', shortMeaning: 'Torque τ',
    primaryMeaning: 'Torque τ (N·m) / Time Constant τ (s)', primaryContext: 'Rotation', unit: 'N·m',
    aliases: ['tau', 'torque', 'tau_rc', 'tau_dip', 'time_constant'],
    jeeMeanings: [
      { context: 'Rotation', subject: 'Physics', meaning: 'Torque τ = Iα = r × F', canonicalSymbol: 'tau', unit: 'N·m' },
      { context: 'Universal Relaxation', subject: 'Physics', meaning: 'Exponential Time Constant τ', canonicalSymbol: 'tau', unit: 's' },
      { context: 'Circuits', subject: 'Physics', meaning: 'RC Time Constant τ = RC', canonicalSymbol: 'tau_rc', unit: 's' },
      { context: 'Magnetism', subject: 'Physics', meaning: 'Dipole Torque τ = MB sin θ', canonicalSymbol: 'tau_dip', unit: 'N·m' },
    ],
  },
  {
    symbol: 'φ', ascii: 'phi', name: 'Phi (lowercase)', shortMeaning: 'Phase / φ₀',
    primaryMeaning: 'Phase Angle φ / Work Function φ₀', primaryContext: 'Modern Physics', unit: 'rad',
    aliases: ['phi', 'phi0', 'phi_ac', 'work_function', 'phase_angle'],
    jeeMeanings: [
      { context: 'Modern Physics', subject: 'Physics', meaning: 'Photoelectric Work Function φ₀', canonicalSymbol: 'phi0', unit: 'J' },
      { context: 'Circuits', subject: 'Physics', meaning: 'AC Phase Difference Angle φ', canonicalSymbol: 'phi_ac', unit: 'rad' },
      { context: 'Wave Optics', subject: 'Physics', meaning: 'Wave Phase Difference Δφ', canonicalSymbol: 'dphi', unit: 'rad' },
    ],
  },
  {
    symbol: 'χ', ascii: 'chi', name: 'Chi', shortMeaning: 'Mole Frac χ',
    primaryMeaning: 'Mole Fraction χ / Magnetic Susceptibility χ', primaryContext: 'Solutions',
    aliases: ['chi', 'mole_fraction', 'susceptibility'],
    jeeMeanings: [
      { context: 'Solutions', subject: 'Chemistry', meaning: 'Mole Fraction χ', canonicalSymbol: 'chi' },
      { context: 'Magnetism', subject: 'Physics', meaning: 'Magnetic Susceptibility χ', canonicalSymbol: 'chi' },
    ],
  },
  {
    symbol: 'ψ', ascii: 'psi', name: 'Psi (lowercase)', shortMeaning: 'Wavefn ψ',
    primaryMeaning: 'Quantum Wavefunction ψ', primaryContext: 'Modern Physics',
    aliases: ['psi', 'wavefunction'],
    jeeMeanings: [
      { context: 'Modern Physics', subject: 'Physics', meaning: 'Schrödinger Wavefunction ψ', canonicalSymbol: 'psi' },
    ],
  },
  {
    symbol: 'ω', ascii: 'omega', name: 'Omega (lowercase)', shortMeaning: 'Ang. Vel ω',
    primaryMeaning: 'Angular Velocity ω (rad/s)', primaryContext: 'Kinematics', unit: 'rad/s',
    aliases: [
      'omega', 'omega0', 'omega_0', 'omega_res', 'angular_velocity', 'angularvelocity',
      'angular_speed', 'angularspeed', 'ang_vel', 'angvel', 'angular_frequency', 'angularfrequency',
    ],
    jeeMeanings: [
      { context: 'Kinematics', subject: 'Physics', meaning: 'Angular Velocity ω (v = ωR, a_c = ω²R)', canonicalSymbol: 'omega', unit: 'rad/s' },
      { context: 'Rotation', subject: 'Physics', meaning: 'Angular Velocity ω (L = Iω, K = ½Iω²)', canonicalSymbol: 'omega', unit: 'rad/s' },
      { context: 'SHM & Waves', subject: 'Physics', meaning: 'Angular Frequency ω = 2π/T', canonicalSymbol: 'omega', unit: 'rad/s' },
      { context: 'Circuits', subject: 'Physics', meaning: 'AC Angular Frequency ω (X_L = ωL)', canonicalSymbol: 'omega', unit: 'rad/s' },
    ],
  },
  {
    symbol: 'Δ', ascii: 'Delta', name: 'Delta (uppercase)', shortMeaning: 'Change / Δ',
    primaryMeaning: 'Change Δ (e.g. Δx, ΔT, ΔG) / Triangle Area Δ', primaryContext: 'Trigonometry',
    aliases: ['Delta', 'Delta_tri', 'change', 'discriminant'],
    jeeMeanings: [
      { context: 'Trigonometry', subject: 'Mathematics', meaning: 'Area of Triangle Δ = ½ab sin C', canonicalSymbol: 'Delta_tri' },
      { context: 'Thermal Physics', subject: 'Physics', meaning: 'Change Prefix Δ (ΔT, ΔU, ΔH, ΔG)', canonicalSymbol: 'dT' },
    ],
  },
  {
    symbol: 'Θ', ascii: 'Theta', name: 'Theta (uppercase)', shortMeaning: 'Temp Diff Θ',
    primaryMeaning: 'Temperature Difference Θ / Angle Θ', primaryContext: 'Thermal Physics', unit: 'K',
    aliases: ['Theta'],
    jeeMeanings: [
      { context: 'Thermal Physics', subject: 'Physics', meaning: 'Temperature / Temperature Excess Θ', canonicalSymbol: 'Theta', unit: 'K' },
      { context: 'Projectile Motion', subject: 'Physics', meaning: 'Angle Θ (maps to θ)', canonicalSymbol: 'theta', unit: 'rad' },
    ],
  },
  {
    symbol: 'Λ', ascii: 'Lam', name: 'Lambda (uppercase)', shortMeaning: 'Molar Cond Λ',
    primaryMeaning: 'Molar Conductivity Λₘ (Electrochemistry)', primaryContext: 'Electrochemistry', unit: 'S·cm²/mol',
    aliases: ['Lam', 'Lam_m', 'Lam_m0', 'molar_conductivity'],
    jeeMeanings: [
      { context: 'Electrochemistry', subject: 'Chemistry', meaning: 'Molar Conductivity Λₘ', canonicalSymbol: 'Lam_m', unit: 'S·cm²/mol' },
      { context: 'Electrochemistry', subject: 'Chemistry', meaning: 'Limiting Molar Conductivity Λ°ₘ', canonicalSymbol: 'Lam_m0', unit: 'S·cm²/mol' },
    ],
  },
  {
    symbol: 'Σ', ascii: 'Sigma', name: 'Sigma (uppercase)', shortMeaning: 'Sum Σ',
    primaryMeaning: 'Summation Σ / Total', primaryContext: 'Mathematics',
    aliases: ['Sigma', 'sum'],
    jeeMeanings: [
      { context: 'Algebra', subject: 'Mathematics', meaning: 'Series Summation Σ', canonicalSymbol: 'Sigma' },
    ],
  },
  {
    symbol: 'Φ', ascii: 'Phi', name: 'Phi (uppercase)', shortMeaning: 'Flux Φ',
    primaryMeaning: 'Magnetic Flux Φ_B (Wb) / Electric Flux Φ_E', primaryContext: 'Magnetism', unit: 'Wb',
    aliases: ['Phi', 'Phi_B', 'Phi_E', 'flux', 'magnetic_flux', 'electric_flux'],
    jeeMeanings: [
      { context: 'Magnetism', subject: 'Physics', meaning: 'Magnetic Flux Φ_B = B·A cos θ', canonicalSymbol: 'Phi_B', unit: 'Wb' },
      { context: 'Electrostatics', subject: 'Physics', meaning: 'Electric Flux Φ_E = q / ε₀', canonicalSymbol: 'Phi_E', unit: 'N·m²/C' },
    ],
  },
  {
    symbol: 'Ψ', ascii: 'Psi', name: 'Psi (uppercase)', shortMeaning: 'Orbital Ψ',
    primaryMeaning: 'Total Quantum Wavefunction Ψ', primaryContext: 'Modern Physics',
    aliases: ['Psi'],
    jeeMeanings: [
      { context: 'Modern Physics', subject: 'Physics', meaning: 'Quantum State Wavefunction Ψ', canonicalSymbol: 'Psi' },
    ],
  },
  {
    symbol: 'Ω', ascii: 'Omega', name: 'Omega (uppercase)', shortMeaning: 'Ohm Ω / ω',
    primaryMeaning: 'Electrical Resistance (Ohm Ω) · or Angular Velocity ω', primaryContext: 'Circuits', unit: 'Ω',
    aliases: ['Omega', 'ohm', 'ohms'],
    jeeMeanings: [
      { context: 'Circuits', subject: 'Physics', meaning: 'Electrical Resistance R (Ohm Ω)', canonicalSymbol: 'R', unit: 'Ω' },
      { context: 'Kinematics', subject: 'Physics', meaning: 'Angular Velocity ω (when capitalized as Omega)', canonicalSymbol: 'omega', unit: 'rad/s' },
      { context: 'Rotation', subject: 'Physics', meaning: 'Angular Velocity ω (Rotation)', canonicalSymbol: 'omega', unit: 'rad/s' },
    ],
  },
  {
    symbol: 'ε₀', ascii: 'eps0', name: 'Epsilon-naught', shortMeaning: '8.85e-12',
    primaryMeaning: 'Vacuum Permittivity ε₀ = 8.854 × 10⁻¹² F/m', primaryContext: 'Electrostatics', unit: 'F/m',
    aliases: ['eps0', 'epsilon0', 'epsilon_0'],
    jeeMeanings: [
      { context: 'Electrostatics', subject: 'Physics', meaning: 'Permittivity of Free Space ε₀ = 8.854e-12 F/m', canonicalSymbol: 'eps0', unit: 'F/m' },
    ],
  },
  {
    symbol: 'μ₀', ascii: 'mu0', name: 'Mu-naught', shortMeaning: '4π×10⁻⁷',
    primaryMeaning: 'Vacuum Permeability μ₀ = 4π × 10⁻⁷ T·m/A', primaryContext: 'Magnetism', unit: 'T·m/A',
    aliases: ['mu0', 'mu_0'],
    jeeMeanings: [
      { context: 'Magnetism', subject: 'Physics', meaning: 'Permeability of Free Space μ₀ = 1.2566e-6 T·m/A', canonicalSymbol: 'mu0', unit: 'T·m/A' },
    ],
  },
];

export const ASCII_BASE_TO_GLYPH: Record<string, string> = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  eps: 'ε',
  epsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  kappa: 'κ',
  lam: 'λ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  pi: 'π',
  rho: 'ρ',
  sigma: 'σ',
  tau: 'τ',
  phi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
  Delta: 'Δ',
  Theta: 'Θ',
  Lam: 'Λ',
  Sigma: 'Σ',
  Phi: 'Φ',
  Psi: 'Ψ',
  Omega: 'Ω',
};

const BY_EXACT = new Map<string, GreekSymbolDef>();
const BY_LOWER = new Map<string, GreekSymbolDef>();

for (const def of GREEK_SYMBOL_DEFS) {
  BY_EXACT.set(def.symbol, def);
  BY_EXACT.set(def.ascii, def);
  for (const al of def.aliases) {
    BY_EXACT.set(al, def);
    BY_LOWER.set(al.toLowerCase(), def);
  }
  BY_LOWER.set(def.ascii.toLowerCase(), def);
}

export function getGreekSymbolDef(token: string): GreekSymbolDef | undefined {
  const clean = token.includes('.') ? token.slice(token.lastIndexOf('.') + 1) : token;
  if (BY_EXACT.has(clean)) return BY_EXACT.get(clean);
  if (clean.includes('_')) {
    const base = clean.split('_')[0];
    if (BY_EXACT.has(base)) return BY_EXACT.get(base);
    if (BY_LOWER.has(base.toLowerCase())) return BY_LOWER.get(base.toLowerCase());
  }
  const strippedDigits = clean.replace(/\d+$/, '');
  if (BY_EXACT.has(strippedDigits)) return BY_EXACT.get(strippedDigits);
  if (BY_LOWER.has(strippedDigits.toLowerCase())) return BY_LOWER.get(strippedDigits.toLowerCase());
  return BY_LOWER.get(clean.toLowerCase());
}

export function splitGreekDisplay(symbol: string): { base: string; sub?: string; isGreek: boolean } {
  if (symbol === 'eps0') return { base: 'ε', sub: '0', isGreek: true };
  if (symbol === 'mu0') return { base: 'μ', sub: '0', isGreek: true };
  if (symbol.includes('_')) {
    const idx = symbol.indexOf('_');
    const rawBase = symbol.slice(0, idx);
    const sub = symbol.slice(idx + 1);
    const glyph = ASCII_BASE_TO_GLYPH[rawBase];
    return { base: glyph || rawBase, sub, isGreek: Boolean(glyph) };
  }
  if (ASCII_BASE_TO_GLYPH[symbol]) {
    return { base: ASCII_BASE_TO_GLYPH[symbol], isGreek: true };
  }
  const m = symbol.match(/^([a-zA-Z]+)(\d+)$/);
  if (m && ASCII_BASE_TO_GLYPH[m[1]]) {
    return { base: ASCII_BASE_TO_GLYPH[m[1]], sub: m[2], isGreek: true };
  }
  return { base: symbol, isGreek: false };
}
