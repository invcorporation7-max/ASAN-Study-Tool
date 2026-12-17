import type {
  PhysicalConstantDef,
  SavedSymbolPreferences,
  SolverPreset,
  StoredFormula,
} from '../engine/types';
import { RAW_FORMULAS_A, hydrateTuple } from './formulaDataA';
import { RAW_FORMULAS_B } from './formulaDataB';
import { workspaceStateSync } from '../../../lib/workspaceStateSync';

export const FORMULAS_KEY = 'ues_formula_vault_v5_jee';
export const CONTEXTS_KEY = 'ues_active_contexts_v5_jee';
export const SYMBOL_PREFS_KEY = 'ues_symbol_preferences_v1';
export const DEFAULT_ACTIVE_CONTEXTS = ['Kinematics', 'Energy'];

export const PHYSICAL_CONSTANTS: Record<string, PhysicalConstantDef> = {
  g: { symbol: 'g', value: 9.8, unit: 'm/s²', name: 'Standard Gravity' },
  R_gas: { symbol: 'R_gas', value: 8.314, unit: 'J/(mol·K)', name: 'Universal Gas Constant' },
  h_planck: { symbol: 'h_planck', value: 6.626e-34, unit: 'J·s', name: 'Planck Constant' },
  c_light: { symbol: 'c_light', value: 3e8, unit: 'm/s', name: 'Speed of Light' },
  k_e: { symbol: 'k_e', value: 8.9875e9, unit: 'N·m²/C²', name: 'Coulomb Constant' },
  eps0: { symbol: 'eps0', value: 8.854e-12, unit: 'F/m', name: 'Vacuum Permittivity' },
  mu0: { symbol: 'mu0', value: 1.256637e-6, unit: 'T·m/A', name: 'Vacuum Permeability' },
  G_grav: { symbol: 'G_grav', value: 6.674e-11, unit: 'N·m²/kg²', name: 'Gravitational Constant' },
  e_charge: { symbol: 'e_charge', value: 1.602e-19, unit: 'C', name: 'Elementary Charge' },
  F_faraday: { symbol: 'F_faraday', value: 96485, unit: 'C/mol', name: 'Faraday Constant' },
  N_A: { symbol: 'N_A', value: 6.022e23, unit: 'mol⁻¹', name: 'Avogadro Number' },
  sigma_sb: { symbol: 'sigma_sb', value: 5.67e-8, unit: 'W/(m²·K⁴)', name: 'Stefan-Boltzmann Constant' },
  k_B: { symbol: 'k_B', value: 1.3806e-23, unit: 'J/K', name: 'Boltzmann Constant' },
  h_bar: { symbol: 'h_bar', value: 1.05457e-34, unit: 'J·s', name: 'Reduced Planck Constant ħ' },
  m_e: { symbol: 'm_e', value: 9.1094e-31, unit: 'kg', name: 'Electron Rest Mass' },
  m_p: { symbol: 'm_p', value: 1.6726e-27, unit: 'kg', name: 'Proton Rest Mass' },
  m_n: { symbol: 'm_n', value: 1.6749e-27, unit: 'kg', name: 'Neutron Rest Mass' },
  R_ryd: { symbol: 'R_ryd', value: 1.097373e7, unit: 'm⁻¹', name: 'Rydberg Constant' },
  b_wien: { symbol: 'b_wien', value: 2.89777e-3, unit: 'm·K', name: 'Wien Displacement Constant' },
  mu_B: { symbol: 'mu_B', value: 9.274e-24, unit: 'J/T', name: 'Bohr Magneton' },
  u_amu: { symbol: 'u_amu', value: 1.66054e-27, unit: 'kg', name: 'Atomic Mass Unit' },
  P_atm: { symbol: 'P_atm', value: 101325, unit: 'Pa', name: 'Standard Atmosphere' },
};

export const QUICK_ASSUME_CHOICES: Record<string, Array<{ label: string; val: number }>> = {
  g: [
    { label: '9.80665 (SI)', val: 9.80665 },
    { label: '9.8', val: 9.8 },
    { label: '10 (JEE)', val: 10 },
  ],
  R_gas: [
    { label: '8.314', val: 8.314 },
    { label: '8.3', val: 8.3 },
    { label: '25/3', val: 25 / 3 },
  ],
  F_faraday: [
    { label: '96485', val: 96485 },
    { label: '96500', val: 96500 },
  ],
  N_A: [
    { label: '6.022e23', val: 6.022e23 },
    { label: '6e23', val: 6e23 },
  ],
  h_planck: [
    { label: '6.626e-34', val: 6.626e-34 },
    { label: '6.6e-34', val: 6.6e-34 },
  ],
  k_e: [
    { label: '8.9875e9', val: 8.9875e9 },
    { label: '9e9', val: 9e9 },
  ],
  G_grav: [
    { label: '6.674e-11', val: 6.674e-11 },
    { label: '6.67e-11', val: 6.67e-11 },
  ],
  P_atm: [
    { label: '101325', val: 101325 },
    { label: '1e5', val: 1e5 },
  ],
};

export const SOLVER_PRESETS: SolverPreset[] = [
  {
    id: 'kinematics-energy',
    label: 'Kinematics + Energy (K)',
    subject: 'Physics',
    category: 'DIFF',
    contexts: ['Kinematics', 'Energy'],
    input: 'm=2, u=5, a=2*t, s=24',
    output: 't, v, K',
    description: 'Integrates a(t)=2t twice, solves s(t)=24 for t, and evaluates Kinetic Energy K.',
  },
  {
    id: 'circular-omega',
    label: 'Circular Motion (ω Angular Velocity)',
    subject: 'Physics',
    category: 'ALG',
    contexts: ['Kinematics', 'Rotation'],
    input: 'ω = 10, R = 2, I_mom = 4',
    output: 'v, a_c, L, K_rot',
    description: 'Uses Angular Velocity ω to compute tangential speed v = ωR, centripetal acceleration ω²R, angular momentum L, and K_rot.',
  },
  {
    id: 'fluids-continuity-alias',
    label: 'Fluids Continuity (Area1 → A1)',
    subject: 'Physics',
    category: 'ALG',
    contexts: ['Fluids'],
    input: 'v1=5, Area1=8, v2=2',
    output: 'Area2',
    description: 'Demonstrates automatic symbol alias resolution: Area1 → A1 and Area2 → A2 in A1*v1 = A2*v2.',
  },
  {
    id: 'ambiguous-v-demo',
    label: 'Ideal Gas (V = Volume vs Voltage)',
    subject: 'Physics',
    category: 'ALG',
    contexts: ['Thermal Physics'],
    input: 'P=101325, V=0.0224, n=1',
    output: 'T',
    description: 'Switch V in the Symbol Override dropdown — your preference is remembered in localStorage!',
  },
  {
    id: 'super-hack-relaxation',
    label: '6-Chapter Super-Hack (RC/Decay)',
    subject: 'Physics',
    category: 'ALG',
    contexts: ['Universal Relaxation'],
    input: 'y0=0, y_inf=12, tau=2, t=2',
    output: 'y_t',
    description: 'Universal 1st-order relaxation y(t) = y_∞ + (y₀ - y_∞)e^(-t/τ) for RC, LR, Cooling, Decay & Kinetics.',
  },
  {
    id: 'ray-optics-snell',
    label: 'Ray Optics: Spherical & Lens',
    subject: 'Physics',
    category: 'ALG',
    contexts: ['Ray Optics'],
    input: 'mu1=1, mu2=1.5, u_obj=-30, R_curv=10',
    output: 'v_img',
    description: 'Master spherical surface refraction equation μ₂/v - μ₁/u = (μ₂ - μ₁)/R.',
  },
  {
    id: 'air-drag-rk4',
    label: 'Air Drag ODE (RK4)',
    subject: 'Physics',
    category: 'DIFF',
    contexts: ['Kinematics'],
    input: 'a=9.8 - 0.1*v^2, u=0, t=5',
    output: 's, v',
    description: 'Nonlinear drag differential equation solved via 4th-Order Runge-Kutta with live trajectory curves.',
  },
  {
    id: 'chem-nernst',
    label: 'Chem: Nernst & Gibbs Bridge',
    subject: 'Chemistry',
    category: 'ALG',
    contexts: ['Electrochemistry'],
    input: 'E0_cell=1.1, T=298, n_e=2, Q_rxn=10',
    output: 'E_cell, dG_cell',
    description: 'Evaluates cell EMF from Nernst Equation and computes ΔG = -nFE automatically using standard R and F.',
  },
  {
    id: 'chem-equilibrium',
    label: 'Chem: ΔG° = -RT ln(K)',
    subject: 'Chemistry',
    category: 'ALG',
    contexts: ['Equilibrium'],
    input: 'dG0=-11414, T=298',
    output: 'K',
    description: 'Inverts the natural log step-by-step to find Equilibrium Constant K from standard Gibbs free energy.',
  },
  {
    id: 'calculus-trig',
    label: 'Math: Derivative & Integral',
    subject: 'Mathematics',
    category: 'INT',
    contexts: ['Calculus Lab'],
    input: 'y = 3*x^2 + sin(2*x), x = 1.5',
    output: 'dy, Area',
    description: 'Step-by-step Power Rule, Sine Chain Rule, and linear u-Substitution integration with live graph.',
  },
  {
    id: 'coord-circle',
    label: 'Math: Circle Locus & Radius',
    subject: 'Mathematics',
    category: 'GEO',
    contexts: ['Coordinate Geometry'],
    input: 'h=1, k=-2, x=4, y=2',
    output: 'r',
    description: 'Solves (x - h)² + (y - k)² = r² for radius and renders the full 1:1 circle locus.',
  },
  {
    id: 'complex-map',
    label: 'Math: Complex f(z) Plane',
    subject: 'Mathematics',
    category: 'COMPLEX',
    contexts: ['Complex Analysis'],
    input: 'z = 2 + 1.5*i',
    output: 'w, mod_w',
    complexPlotExpr: '(z^2 - 1) * (z - 2 - i)^2 / (z^2 + 2 + 2*i)',
    description: 'Evaluates complex numbers and visualizes phase/modulus domain coloring in Graph Lab.',
  },
  {
    id: 'trigo-relations',
    label: 'Math: Trigo Relations (2θ, 3θ & Δ)',
    subject: 'Mathematics',
    category: 'ALG',
    contexts: ['Trigonometry'],
    input: 'theta_tr=0.5236, a_side=6, b_side=8, C_ang=1.0472',
    output: 'sin_2t, cos_2t, sin_3t, c_side, Delta_tri',
    description: 'Evaluates double/triple angle identities, Law of Cosines, and triangle area Δ = ½ab sin C.',
  },
];

export const DEFAULT_FORMULAS: StoredFormula[] = [...RAW_FORMULAS_A, ...RAW_FORMULAS_B].map(hydrateTuple);

export function loadFormulas(): StoredFormula[] {
  try {
    const raw = localStorage.getItem(FORMULAS_KEY);
    if (!raw) return DEFAULT_FORMULAS.map((f) => ({ ...f, varDefs: { ...f.varDefs } }));
    const saved = JSON.parse(raw) as StoredFormula[];
    if (!Array.isArray(saved)) return DEFAULT_FORMULAS.map((f) => ({ ...f, varDefs: { ...f.varDefs } }));

    const defaultMap = new Map(DEFAULT_FORMULAS.map((d) => [d.id, d]));
    const seenIds = new Set<number>();
    const merged: StoredFormula[] = saved.map((f) => {
      seenIds.add(f.id);
      const def = defaultMap.get(f.id);
      if (def && def.expr === f.expr) {
        return { ...f, varDefs: { ...def.varDefs, ...(f.varDefs || {}) } };
      }
      return f;
    });

    for (const def of DEFAULT_FORMULAS) {
      if (!seenIds.has(def.id)) {
        merged.push({ ...def, varDefs: { ...def.varDefs } });
      }
    }
    return merged;
  } catch {
    return DEFAULT_FORMULAS.map((f) => ({ ...f, varDefs: { ...f.varDefs } }));
  }
}

export function saveFormulas(formulas: StoredFormula[], syncToCloud = false): void {
  try {
    const customOnly = formulas.filter((f) => f.id > 10000 || !DEFAULT_FORMULAS.some((d) => d.id === f.id));
    localStorage.setItem(FORMULAS_KEY, JSON.stringify(formulas));
    if (syncToCloud) {
      void workspaceStateSync.save('ues_formula_vault', customOnly);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function loadActiveContexts(): string[] {
  try {
    const raw = localStorage.getItem(CONTEXTS_KEY);
    if (!raw) return [...DEFAULT_ACTIVE_CONTEXTS];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [...DEFAULT_ACTIVE_CONTEXTS];
  } catch {
    return [...DEFAULT_ACTIVE_CONTEXTS];
  }
}

export function saveActiveContexts(contexts: string[], syncToCloud = false): void {
  try {
    localStorage.setItem(CONTEXTS_KEY, JSON.stringify(contexts));
    if (syncToCloud) {
      void workspaceStateSync.save('ues_active_contexts', contexts);
    }
  } catch {
    // ignore
  }
}

export function loadSymbolPreferences(): SavedSymbolPreferences {
  try {
    const raw = localStorage.getItem(SYMBOL_PREFS_KEY);
    if (!raw) {
      return {
        contextBySymbol: {},
        aliasToCanonical: {},
        customMeaningBySymbol: {},
        constantOverrides: {},
        customConstants: {},
        preferredUnitSystem: 'SI',
        outputUnitsBySymbol: {},
        dismissOverlapBanner: false,
      };
    }
    const parsed = JSON.parse(raw) as SavedSymbolPreferences;
    return {
      contextBySymbol: parsed.contextBySymbol || {},
      aliasToCanonical: parsed.aliasToCanonical || {},
      customMeaningBySymbol: parsed.customMeaningBySymbol || {},
      constantOverrides: parsed.constantOverrides || {},
      customConstants: parsed.customConstants || {},
      preferredUnitSystem: parsed.preferredUnitSystem || 'SI',
      outputUnitsBySymbol: parsed.outputUnitsBySymbol || {},
      dismissOverlapBanner: Boolean(parsed.dismissOverlapBanner),
    };
  } catch {
    return {
      contextBySymbol: {},
      aliasToCanonical: {},
      customMeaningBySymbol: {},
      constantOverrides: {},
      customConstants: {},
      preferredUnitSystem: 'SI',
      outputUnitsBySymbol: {},
      dismissOverlapBanner: false,
    };
  }
}

export function saveSymbolPreferences(prefs: SavedSymbolPreferences, syncToCloud = false): void {
  try {
    localStorage.setItem(SYMBOL_PREFS_KEY, JSON.stringify(prefs));
    if (syncToCloud) {
      void workspaceStateSync.save('ues_symbol_prefs', prefs);
    }
  } catch {
    // ignore
  }
}
