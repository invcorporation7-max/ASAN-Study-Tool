import {
  evaluateChemObservationRules,
  type ChemObservationRule,
} from './contributorModules';

export interface SaltItem {
  id: string;
  name: string;
  formula: string;
  category: string;
  type: 'salt_sachet' | 'salt_bottle' | 'acid_beaker' | 'base_beaker';
  label: string;
  defaultColor: string;
  solubility: 'soluble' | 'sparingly' | 'insoluble';
  cation?: string;
  anion?: string;
  flameColor?: { name: string; hex: string } | null;
}

export const KNOWN_SALTS: SaltItem[] = [
  // Original core shelf salts (IDs preserved)
  { id: 'nacl', name: 'Sodium Chloride (Common Salt)', formula: 'NaCl', category: 'Group 0/Halide', type: 'salt_bottle', label: 'NaCl', defaultColor: 'rgba(241, 245, 249, 0.85)', solubility: 'soluble', cation: 'Na⁺', anion: 'Cl⁻', flameColor: { name: 'Golden Yellow', hex: '#facc15' } },
  { id: 'cuso4', name: 'Copper(II) Sulfate Pentahydrate', formula: 'CuSO₄·5H₂O', category: 'Group II · Transition Metal', type: 'salt_bottle', label: 'CuSO₄', defaultColor: 'rgba(37, 99, 235, 0.85)', solubility: 'soluble', cation: 'Cu²⁺', anion: 'SO₄²⁻', flameColor: { name: 'Bluish Green', hex: '#14b8a6' } },
  { id: 'feso4', name: 'Iron(II) Sulfate Heptahydrate', formula: 'FeSO₄·7H₂O', category: 'Group III · Ferrous Salt', type: 'salt_bottle', label: 'FeSO₄', defaultColor: 'rgba(52, 211, 153, 0.75)', solubility: 'soluble', cation: 'Fe²⁺', anion: 'SO₄²⁻' },
  { id: 'pbno32', name: 'Lead(II) Nitrate (Manual Ex. 2)', formula: 'Pb(NO₃)₂', category: 'Group I · Manual Ex. 2', type: 'salt_bottle', label: 'Pb(NO₃)₂', defaultColor: 'rgba(241, 245, 249, 0.92)', solubility: 'soluble', cation: 'Pb²⁺', anion: 'NO₃⁻' },
  { id: 'caco3', name: 'Calcium Carbonate', formula: 'CaCO₃', category: 'Group V · Carbonate', type: 'salt_bottle', label: 'CaCO₃', defaultColor: 'rgba(248, 250, 252, 0.96)', solubility: 'insoluble', cation: 'Ca²⁺', anion: 'CO₃²⁻', flameColor: { name: 'Brick Red', hex: '#ea580c' } },
  { id: 'nh4cl', name: 'Ammonium Chloride (Manual Ex. 4)', formula: 'NH₄Cl', category: 'Group 0 · Manual Ex. 4', type: 'salt_bottle', label: 'NH₄Cl', defaultColor: 'rgba(226, 232, 240, 0.88)', solubility: 'soluble', cation: 'NH₄⁺', anion: 'Cl⁻' },
  { id: 'znso4', name: 'Zinc Sulfate', formula: 'ZnSO₄·7H₂O', category: 'Group IV · Zinc Salt', type: 'salt_bottle', label: 'ZnSO₄', defaultColor: 'rgba(224, 242, 254, 0.85)', solubility: 'soluble', cation: 'Zn²⁺', anion: 'SO₄²⁻' },

  // Additional Manual Worked Single-Salt Examples (Pages 2–8 of PDF)
  { id: 'mgso4', name: 'Magnesium Sulfate (Manual Ex. 1)', formula: 'MgSO₄·7H₂O', category: 'Group VI · Manual Ex. 1', type: 'salt_bottle', label: 'MgSO₄', defaultColor: 'rgba(241, 245, 249, 0.86)', solubility: 'soluble', cation: 'Mg²⁺', anion: 'SO₄²⁻' },
  { id: 'pbac2', name: 'Lead(II) Acetate (Manual Ex. 3)', formula: 'Pb(CH₃COO)₂', category: 'Group I · Manual Ex. 3', type: 'salt_bottle', label: 'Pb(CH₃COO)₂', defaultColor: 'rgba(248, 250, 252, 0.9)', solubility: 'soluble', cation: 'Pb²⁺', anion: 'CH₃COO⁻' },
  { id: 'bacl2_salt', name: 'Barium Chloride (Manual Ex. 5)', formula: 'BaCl₂·2H₂O', category: 'Group V · Manual Ex. 5', type: 'salt_bottle', label: 'BaCl₂', defaultColor: 'rgba(241, 245, 249, 0.9)', solubility: 'soluble', cation: 'Ba²⁺', anion: 'Cl⁻', flameColor: { name: 'Grassy Green', hex: '#22c55e' } },
  { id: 'znac2', name: 'Zinc Acetate (Manual Ex. 6)', formula: 'Zn(CH₃COO)₂', category: 'Group IV · Manual Ex. 6', type: 'salt_bottle', label: 'Zn(CH₃COO)₂', defaultColor: 'rgba(241, 245, 249, 0.9)', solubility: 'soluble', cation: 'Zn²⁺', anion: 'CH₃COO⁻' },
  { id: 'al2so43', name: 'Aluminium Sulfate (Manual Ex. 7)', formula: 'Al₂(SO₄)₃', category: 'Group III · Manual Ex. 7', type: 'salt_bottle', label: 'Al₂(SO₄)₃', defaultColor: 'rgba(248, 250, 252, 0.92)', solubility: 'soluble', cation: 'Al³⁺', anion: 'SO₄²⁻' },

  // Remaining Manual Syllabus Anions & Cations (Pages 2–14 of PDF)
  { id: 'na2co3', name: 'Sodium Carbonate', formula: 'Na₂CO₃', category: 'Dil. H₂SO₄ Anion · CO₃²⁻', type: 'salt_bottle', label: 'Na₂CO₃', defaultColor: 'rgba(248, 250, 252, 0.9)', solubility: 'soluble', cation: 'Na⁺', anion: 'CO₃²⁻', flameColor: { name: 'Golden Yellow', hex: '#facc15' } },
  { id: 'na2so3', name: 'Sodium Sulfite', formula: 'Na₂SO₃', category: 'Dil. H₂SO₄ Anion · SO₃²⁻', type: 'salt_bottle', label: 'Na₂SO₃', defaultColor: 'rgba(241, 245, 249, 0.9)', solubility: 'soluble', cation: 'Na⁺', anion: 'SO₃²⁻' },
  { id: 'na2s', name: 'Sodium Sulfide', formula: 'Na₂S', category: 'Dil. H₂SO₄ Anion · S²⁻', type: 'salt_bottle', label: 'Na₂S', defaultColor: 'rgba(254, 249, 195, 0.85)', solubility: 'soluble', cation: 'Na⁺', anion: 'S²⁻' },
  { id: 'nano2', name: 'Sodium Nitrite', formula: 'NaNO₂', category: 'Dil. H₂SO₄ Anion · NO₂⁻', type: 'salt_bottle', label: 'NaNO₂', defaultColor: 'rgba(254, 243, 199, 0.85)', solubility: 'soluble', cation: 'Na⁺', anion: 'NO₂⁻' },
  { id: 'kbr', name: 'Potassium Bromide', formula: 'KBr', category: 'Conc. H₂SO₄ Anion · Br⁻', type: 'salt_bottle', label: 'KBr', defaultColor: 'rgba(248, 250, 252, 0.9)', solubility: 'soluble', cation: 'K⁺', anion: 'Br⁻' },
  { id: 'ki', name: 'Potassium Iodide', formula: 'KI', category: 'Conc. H₂SO₄ Anion · I⁻', type: 'salt_bottle', label: 'KI', defaultColor: 'rgba(248, 250, 252, 0.9)', solubility: 'soluble', cation: 'K⁺', anion: 'I⁻' },
  { id: 'na2c2o4', name: 'Sodium Oxalate', formula: 'Na₂C₂O₄', category: 'Conc. H₂SO₄ Anion · C₂O₄²⁻', type: 'salt_bottle', label: 'Na₂C₂O₄', defaultColor: 'rgba(248, 250, 252, 0.9)', solubility: 'soluble', cation: 'Na⁺', anion: 'C₂O₄²⁻' },
  { id: 'na3po4', name: 'Trisodium Phosphate', formula: 'Na₃PO₄', category: 'Special Anion · PO₄³⁻', type: 'salt_bottle', label: 'Na₃PO₄', defaultColor: 'rgba(241, 245, 249, 0.88)', solubility: 'soluble', cation: 'Na⁺', anion: 'PO₄³⁻' },
  { id: 'fecl3_salt', name: 'Iron(III) Chloride', formula: 'FeCl₃', category: 'Group III Cation · Fe³⁺', type: 'salt_bottle', label: 'FeCl₃', defaultColor: 'rgba(217, 119, 6, 0.8)', solubility: 'soluble', cation: 'Fe³⁺', anion: 'Cl⁻' },
  { id: 'cocl2', name: 'Cobalt(II) Chloride', formula: 'CoCl₂·6H₂O', category: 'Group IV Cation · Co²⁺', type: 'salt_bottle', label: 'CoCl₂', defaultColor: 'rgba(244, 63, 94, 0.78)', solubility: 'soluble', cation: 'Co²⁺', anion: 'Cl⁻' },
  { id: 'niso4', name: 'Nickel(II) Sulfate', formula: 'NiSO₄·6H₂O', category: 'Group IV Cation · Ni²⁺', type: 'salt_bottle', label: 'NiSO₄', defaultColor: 'rgba(16, 185, 129, 0.78)', solubility: 'soluble', cation: 'Ni²⁺', anion: 'SO₄²⁻' },
  { id: 'mnso4', name: 'Manganese(II) Sulfate', formula: 'MnSO₄·H₂O', category: 'Group IV Cation · Mn²⁺', type: 'salt_bottle', label: 'MnSO₄', defaultColor: 'rgba(251, 207, 232, 0.72)', solubility: 'soluble', cation: 'Mn²⁺', anion: 'SO₄²⁻' },
  { id: 'srcl2', name: 'Strontium Chloride', formula: 'SrCl₂·6H₂O', category: 'Group V Cation · Sr²⁺', type: 'salt_bottle', label: 'SrCl₂', defaultColor: 'rgba(241, 245, 249, 0.9)', solubility: 'soluble', cation: 'Sr²⁺', anion: 'Cl⁻', flameColor: { name: 'Crimson Red', hex: '#ef4444' } },
  { id: 'as2o3', name: 'Arsenic(III) Oxide', formula: 'As₂O₃', category: 'Group II Cation · As³⁺', type: 'salt_bottle', label: 'As₂O₃', defaultColor: 'rgba(241, 245, 249, 0.9)', solubility: 'sparingly', cation: 'As³⁺', anion: 'O²⁻' },
];

export const UNKNOWN_SALTS: SaltItem[] = [
  { id: 'c10', name: 'Unknown Salt C-10 (White Crystalline)', formula: 'C-10 (Salt Sachet)', category: 'Unknown Sachet', type: 'salt_sachet', label: 'C-10', defaultColor: 'rgba(226, 232, 240, 0.85)', solubility: 'soluble', cation: 'NH₄⁺', anion: 'Cl⁻' },
  { id: 'c11', name: 'Unknown Salt C-11 (Blue Crystals)', formula: 'C-11 (Salt Sachet)', category: 'Unknown Sachet', type: 'salt_sachet', label: 'C-11', defaultColor: 'rgba(59, 130, 246, 0.8)', solubility: 'soluble', cation: 'Cu²⁺', anion: 'SO₄²⁻', flameColor: { name: 'Bluish Green', hex: '#14b8a6' } },
  { id: 'c12', name: 'Unknown Salt C-12 (Chalky Powder)', formula: 'C-12 (Salt Sachet)', category: 'Unknown Sachet', type: 'salt_sachet', label: 'C-12', defaultColor: 'rgba(248, 250, 252, 0.95)', solubility: 'insoluble', cation: 'Ca²⁺', anion: 'CO₃²⁻', flameColor: { name: 'Brick Red', hex: '#ea580c' } },
  { id: 'c13', name: 'Unknown Salt C-13 (Heavy White Crystals)', formula: 'C-13 (Salt Sachet)', category: 'Unknown Sachet', type: 'salt_sachet', label: 'C-13', defaultColor: 'rgba(226, 232, 240, 0.9)', solubility: 'soluble', cation: 'Pb²⁺', anion: 'NO₃⁻' },
  { id: 'c14', name: 'Unknown Acid C-14 (Liquid in Beaker)', formula: 'C-14 (Acid in Beaker)', category: 'Unknown Acid', type: 'acid_beaker', label: 'C-14', defaultColor: 'rgba(224, 242, 254, 0.5)', solubility: 'soluble' },
  { id: 'c15', name: 'Unknown Base C-15 (Liquid in Beaker)', formula: 'C-15 (Base in Beaker)', category: 'Unknown Base', type: 'base_beaker', label: 'C-15', defaultColor: 'rgba(224, 242, 254, 0.5)', solubility: 'soluble' },
  { id: 'c16', name: 'Unknown Salt C-16 (White Powder, Vinegar Faint)', formula: 'C-16 (Salt Sachet)', category: 'Unknown Sachet', type: 'salt_sachet', label: 'C-16', defaultColor: 'rgba(241, 245, 249, 0.9)', solubility: 'soluble', cation: 'Zn²⁺', anion: 'CH₃COO⁻' },
  { id: 'c17', name: 'Unknown Salt C-17 (White Crystalline Needles)', formula: 'C-17 (Salt Sachet)', category: 'Unknown Sachet', type: 'salt_sachet', label: 'C-17', defaultColor: 'rgba(241, 245, 249, 0.9)', solubility: 'soluble', cation: 'Ba²⁺', anion: 'Cl⁻', flameColor: { name: 'Grassy Green', hex: '#22c55e' } },
  { id: 'c18', name: 'Unknown Salt C-18 (White Crystalline Solid)', formula: 'C-18 (Salt Sachet)', category: 'Unknown Sachet', type: 'salt_sachet', label: 'C-18', defaultColor: 'rgba(248, 250, 252, 0.92)', solubility: 'soluble', cation: 'Al³⁺', anion: 'SO₄²⁻' },
  { id: 'c19', name: 'Unknown Salt C-19 (Colorless Needle Crystals)', formula: 'C-19 (Salt Sachet)', category: 'Unknown Sachet', type: 'salt_sachet', label: 'C-19', defaultColor: 'rgba(241, 245, 249, 0.86)', solubility: 'soluble', cation: 'Mg²⁺', anion: 'SO₄²⁻' },
];

export const ALL_CHEM_SALTS: SaltItem[] = [...KNOWN_SALTS, ...UNKNOWN_SALTS];

export const STUDENT_REAGENTS = [
  { id: 'dst_h2o', name: 'Distilled Water', formula: 'DST H₂O', kind: 'wash' as const, desc: 'Pure wash bottle solvent for dissolving salts' },
  { id: 'dil_hcl', name: 'Dilute Hydrochloric Acid', formula: 'DIL. HCl', kind: 'liquid' as const, desc: 'Tests carbonates, sulfides & Group I cations' },
  { id: 'dil_naoh', name: 'Dilute Sodium Hydroxide', formula: 'DIL. NaOH', kind: 'liquid' as const, desc: 'Alkali test for Cu²⁺, Fe²⁺, Zn²⁺ & NH₄⁺' },
  { id: 'dil_nh4oh', name: 'Dilute Ammonium Hydroxide', formula: 'DIL. NH₄OH', kind: 'liquid' as const, desc: 'Dissolves AgCl, precipitates Group III Al³⁺/Fe³⁺ & [Cu(NH₃)₄]²⁺' },
  { id: 'agcl_soln', name: 'Silver Chloride Reagent', formula: 'AgCl', kind: 'solid' as const, desc: 'Curdy white chloride reference standard' },
  { id: 'dil_hno3', name: 'Dilute Nitric Acid', formula: 'DIL. HNO₃', kind: 'liquid' as const, desc: 'Acidifies solution prior to AgNO₃ / halide test' },
  { id: 'bacl2', name: 'Barium Chloride Solution', formula: 'BaCl₂', kind: 'liquid' as const, desc: 'Forms dense white BaSO₄ or BaSO₃ precipitate' },
  { id: 'fecl3', name: 'Neutral Iron(III) Chloride', formula: 'FeCl₃ (Neutral)', kind: 'liquid' as const, desc: 'Wine-red test for CH₃COO⁻ & Group III test' },
  { id: 'agno3', name: 'Silver Nitrate Solution', formula: 'AgNO₃', kind: 'liquid' as const, desc: 'Halide confirmatory reagent (AgCl / AgBr / AgI)' },
  { id: 'dil_h2so4', name: 'Dilute Sulfuric Acid', formula: 'Dil. H₂SO₄', kind: 'liquid' as const, desc: 'Dilute Acid Group test (CO₃²⁻, SO₃²⁻, S²⁻, NO₂⁻) & PbSO₄' },
  { id: 'acetic_acid', name: 'Acetic Acid', formula: 'CH₃COOH', kind: 'liquid' as const, desc: 'Group V dissolution & Chromyl Chloride acidifier' },
  { id: 'iodine', name: 'Iodine Solution', formula: 'I₂ in KI', kind: 'liquid' as const, desc: 'Forms golden yellow PbI₂ precipitate' },
  { id: 'lime_water', name: 'Lime Water', formula: 'Ca(OH)₂', kind: 'liquid' as const, desc: 'Turns milky with evolved CO₂ / SO₂ gas' },
  { id: 'ethanol', name: 'Ethanol', formula: 'C₂H₅OH', kind: 'liquid' as const, desc: 'Fruity ethyl acetate esterification test for acetate' },
  { id: 'feso4_fresh', name: 'Freshly Prepared FeSO₄ Soln', formula: 'FeSO₄ (Fresh)', kind: 'liquid' as const, desc: 'Brown Ring test for NO₃⁻ & dark brown NO₂⁻ test' },
  { id: 'k4fec6', name: 'Potassium Ferrocyanide', formula: 'K₄[Fe(CN)₆]', kind: 'liquid' as const, desc: 'Chocolate Cu²⁺, Prussian blue Fe³⁺ & bluish-white Zn²⁺' },
  { id: 'lead_acetate', name: 'Lead Acetate Solution', formula: '(CH₃COO)₂Pb', kind: 'liquid' as const, desc: 'Black PbS (S²⁻), yellow PbCrO₄ (Chromyl Cl⁻), white PbSO₄' },
  { id: 'h2s_water', name: 'Hydrogen Sulfide Gas / Water', formula: 'H₂S (aq)', kind: 'liquid' as const, desc: 'Group II (Pb²⁺, Cu²⁺, As³⁺) & Group IV (Co²⁺, Ni²⁺, Mn²⁺, Zn²⁺) ppt' },
  { id: 'na2hpo4', name: 'Disodium Hydrogen Phosphate', formula: 'Na₂HPO₄', kind: 'liquid' as const, desc: 'Group VI white crystalline Mg(NH₄)PO₄ test' },
  { id: 'nh4_2c2o4', name: 'Ammonium Oxalate Solution', formula: '(NH₄)₂C₂O₄', kind: 'liquid' as const, desc: 'Group V confirmatory white CaC₂O₄ test for Ca²⁺' },
  { id: 'nh4_2so4', name: 'Ammonium Sulfate Solution', formula: '(NH₄)₂SO₄', kind: 'liquid' as const, desc: 'Group V confirmatory white SrSO₄ test for Sr²⁺' },
  { id: 'cacl2', name: 'Calcium Chloride Solution', formula: 'CaCl₂', kind: 'liquid' as const, desc: 'White CaC₂O₄ confirmatory test for Oxalate (C₂O₄²⁻)' },
  { id: 'starch', name: 'Starch Solution / Paper', formula: 'Starch (aq)', kind: 'liquid' as const, desc: 'Blue with I₂/NO₂⁻+KI; yellow with Br₂ vapors' },
  { id: 'oxalic_acid', name: 'Oxalic Acid Crystals', formula: 'H₂C₂O₄', kind: 'solid' as const, desc: 'Palm-rubbing vinegar test for CH₃COO⁻' },
];

export const STRONG_REAGENTS = [
  { id: 'nh4cl_reagent', name: 'Ammonium Chloride Solid', formula: 'NH₄Cl (s)', kind: 'solid' as const, hazard: 'Common-Ion Group III/V/VI Buffer' },
  { id: 'nh4_2co3', name: 'Ammonium Carbonate', formula: '(NH₄)₂CO₃', kind: 'solid' as const, hazard: 'Group V Carbonate Precipitant (Ba²⁺, Sr²⁺, Ca²⁺)' },
  { id: 'k2cro4', name: 'Potassium Chromate Solution', formula: 'K₂CrO₄', kind: 'liquid' as const, hazard: 'Yellow PbCrO₄ / BaCrO₄ Confirmatory Test' },
  { id: 'ki_reagent', name: 'Potassium Iodide Solution', formula: 'KI', kind: 'liquid' as const, hazard: 'Golden Yellow PbI₂ & NO₂⁻ Starch-Iodide Test' },
  { id: 'nesslers', name: "Nessler's Reagent", formula: 'K₂HgI₄', kind: 'liquid' as const, hazard: 'Toxic Mercury Reagent · Brown NH₄⁺ Test' },
  { id: 'conc_hcl', name: 'Concentrated Hydrochloric Acid', formula: 'CONC. HCl', kind: 'liquid' as const, hazard: 'Flame Test Paste & White NH₄Cl Fumes' },
  { id: 'conc_h2so4', name: 'Concentrated Sulfuric Acid', formula: 'CONC. H₂SO₄', kind: 'liquid' as const, hazard: 'Conc. Acid Group & Brown Ring Junction Acid' },
  { id: 'conc_hno3', name: 'Concentrated Nitric Acid', formula: 'CONC. HNO₃', kind: 'liquid' as const, hazard: 'Fe²⁺→Fe³⁺ Oxidizer & Phosphate / Mn²⁺ Test' },
  { id: 'na2co3_reagent', name: 'Sodium Carbonate Salt', formula: 'Na₂CO₃', kind: 'solid' as const, hazard: 'Soda Extract Preparation Base' },
  { id: 'kmno4', name: 'Potassium Permanganate', formula: 'KMnO₄', kind: 'liquid' as const, hazard: 'Purple Oxidizer (SO₃²⁻, NO₂⁻, C₂O₄²⁻, Fe²⁺)' },
  { id: 'k2cr2o7', name: 'Potassium Dichromate', formula: 'K₂Cr₂O₇', kind: 'solid' as const, hazard: 'Turns Green w/ SO₂ · Red Vapors in Chromyl Cl⁻' },
  { id: 'mno2', name: 'Manganese Dioxide', formula: 'MnO₂', kind: 'solid' as const, hazard: 'Oxidizes Cl⁻(green), Br⁻(brown), I⁻(violet)' },
  { id: 'conc_naoh', name: 'Sodium Hydroxide (40%)', formula: 'Conc. NaOH', kind: 'liquid' as const, hazard: 'Strong Caustic Alkali (Zn²⁺ dissolves, NH₃ evolves)' },
  { id: 'nh4oh', name: 'Concentrated Ammonia Solution', formula: 'NH₄OH (conc)', kind: 'liquid' as const, hazard: 'Strong Ammonia Fumes' },
  { id: 'na_nitroprusside', name: 'Sodium Nitroprusside', formula: 'Na₂[Fe(CN)₅NO]', kind: 'liquid' as const, hazard: 'Purple/Violet Confirmatory Test for Sulfide (S²⁻)' },
  { id: 'nh4_molybdate', name: 'Ammonium Molybdate', formula: '(NH₄)₂MoO₄', kind: 'liquid' as const, hazard: 'Canary Yellow Confirmatory Test for PO₄³⁻' },
  { id: 'dmg', name: 'Dimethylglyoxime (DMG)', formula: 'DMG', kind: 'liquid' as const, hazard: 'Bright Rose-Red Confirmatory Test for Ni²⁺' },
  { id: 'kno2', name: 'Potassium Nitrite Crystals', formula: 'KNO₂', kind: 'solid' as const, hazard: 'Yellow K₃[Co(NO₂)₆] Confirmatory Test for Co²⁺' },
  { id: 'cl2_water', name: 'Chlorine Water', formula: 'Cl₂ (aq)', kind: 'liquid' as const, hazard: 'Oxidizing Layer Test for Br⁻ & I⁻' },
  { id: 'cs2', name: 'Carbon Disulfide', formula: 'CS₂', kind: 'liquid' as const, hazard: 'Organic Solvent Layer (Br⁻ Orange / I⁻ Violet)' },
  { id: 'br2_water', name: 'Bromine Water', formula: 'Br₂ (aq)', kind: 'liquid' as const, hazard: 'Group IV Black Co/Ni/Mn Hydroxide Oxidation' },
  { id: 'pbo2', name: 'Lead Dioxide', formula: 'PbO₂', kind: 'solid' as const, hazard: 'Permanganic Acid Pink Test for Mn²⁺' },
  { id: 'cu_turnings', name: 'Copper Turnings', formula: 'Cu (s)', kind: 'solid' as const, hazard: 'Intensifies NO₂ Brown Fumes in Nitrate Test' },
  { id: 'diphenylamine', name: 'Diphenylamine Reagent', formula: '(C₆H₅)₂NH', kind: 'liquid' as const, hazard: 'Dark Brown/Blue Oxidation Test for NO₂⁻' },
  { id: 'cdco3', name: 'Cadmium Carbonate Suspension', formula: 'CdCO₃', kind: 'solid' as const, hazard: 'Yellow CdS Precipitate Test for Sulfide (S²⁻)' },
  { id: 'cobalt_nitrate', name: 'Cobalt Nitrate Solution', formula: 'Co(NO₃)₂', kind: 'liquid' as const, hazard: 'Violet Co₃(PO₄)₂ Test for Phosphate (PO₄³⁻)' },
];

export const INDICATORS = [
  { id: 'phenolphthalein', name: 'Phenolphthalein', color: 'rgba(244, 114, 182, 0.8)', hint: 'Colorless in Acid · Pale/Vivid Pink in Alkali' },
  { id: 'methyl_orange', name: 'Methyl Orange', color: 'rgba(249, 115, 22, 0.85)', hint: 'Yellow in Alkali/Neutral · Permanent Light Pink at Endpoint · Red in Excess Acid' },
  { id: 'blue_litmus', name: 'Blue Litmus Soln', color: 'rgba(37, 99, 235, 0.85)', hint: 'Turns Red in Acid · Used in Al³⁺ Blue Lake Test' },
  { id: 'red_litmus', name: 'Red Litmus Soln', color: 'rgba(239, 68, 68, 0.85)', hint: 'Turns Blue in Alkali / NH₃ · Stays Red in Acid' },
];

export interface TitrationPreset {
  id: string;
  title: string;
  shortLabel: string;
  buretteTitrantLabel: string;
  flaskAnalyteLabel: string;
  flaskAnalyteReagentId: string;
  defaultIndicator: 'methyl_orange' | 'phenolphthalein';
  analyteMolarity: number;
  titrantMolarity: number;
  concordantMl: number;
  endpointMinMl: number;
  endpointMaxMl: number;
  formulaNote: string;
}

export const TITRATION_PRESETS: TitrationPreset[] = [
  {
    id: 'exp1_naoh_hcl',
    title: 'Manual Exp 1: Std NaOH (0.425 M, 17 g/L) vs Unknown HCl',
    shortLabel: 'Exp 1: NaOH vs HCl (28.2 mL)',
    buretteTitrantLabel: 'C-11: Dilute HCl (Unknown Strength)',
    flaskAnalyteLabel: 'C-10: NaOH (17 g/L = 0.425 M, 20 mL)',
    flaskAnalyteReagentId: 'dil_naoh',
    defaultIndicator: 'methyl_orange',
    analyteMolarity: 0.425,
    titrantMolarity: 0.301,
    concordantMl: 28.2,
    endpointMinMl: 28.05,
    endpointMaxMl: 28.35,
    formulaNote: 'NaOH + HCl → NaCl + H₂O · M₂ = (0.425 × 20)/28.2 = 0.301 M · Strength = 10.99 g/L',
  },
  {
    id: 'exp2_na2co3_h2so4',
    title: 'Manual Exp 2: Impure Na₂CO₃ (0.098 M, 10.4 g/L) vs Dil. H₂SO₄',
    shortLabel: 'Exp 2: Na₂CO₃ vs H₂SO₄ (21.1 mL)',
    buretteTitrantLabel: 'C-11: Dilute H₂SO₄',
    flaskAnalyteLabel: 'C-10: Na₂CO₃ (10.4 g/L = 0.098 M, 20 mL)',
    flaskAnalyteReagentId: 'na2co3_reagent',
    defaultIndicator: 'methyl_orange',
    analyteMolarity: 0.098,
    titrantMolarity: 0.093,
    concordantMl: 21.1,
    endpointMinMl: 20.95,
    endpointMaxMl: 21.25,
    formulaNote: 'Na₂CO₃ + H₂SO₄ → Na₂SO₄ + H₂O + CO₂ · M₂ = (0.098 × 20)/21.1 = 0.093 M · Pure Na₂CO₃ = 9.11 g/L (87.6%)',
  },
  {
    id: 'std_hcl_naoh',
    title: 'Standard Acid–Base: HCl (0.10 M, 20 mL) vs NaOH (0.10 M)',
    shortLabel: 'Std: HCl vs NaOH (20.0 mL)',
    buretteTitrantLabel: 'Dilute NaOH (0.10 M)',
    flaskAnalyteLabel: 'Dilute HCl (0.10 M, 20 mL)',
    flaskAnalyteReagentId: 'dil_hcl',
    defaultIndicator: 'phenolphthalein',
    analyteMolarity: 0.1,
    titrantMolarity: 0.1,
    concordantMl: 20.0,
    endpointMinMl: 19.85,
    endpointMaxMl: 20.15,
    formulaNote: 'HCl + NaOH → NaCl + H₂O · Concordant Titre = 20.00 mL (Colorless → Permanent Pale Pink)',
  },
];

export function evaluateTitrationFlaskState(
  presetId: string,
  indicatorId: string | null,
  deliveredMl: number
): {
  phase: 'before' | 'endpoint' | 'overshoot';
  liquidColor: string;
  label: string;
} {
  const preset = TITRATION_PRESETS.find((p) => p.id === presetId) || TITRATION_PRESETS[0];
  const min = preset.endpointMinMl;
  const max = preset.endpointMaxMl;

  if (indicatorId === 'methyl_orange') {
    if (deliveredMl < min) {
      return {
        phase: 'before',
        liquidColor: 'rgba(250, 204, 21, 0.72)',
        label: 'Methyl Orange (Alkaline Yellow)',
      };
    }
    if (deliveredMl <= max) {
      return {
        phase: 'endpoint',
        liquidColor: 'rgba(251, 146, 160, 0.72)',
        label: 'Permanent Light Pink Endpoint',
      };
    }
    return {
      phase: 'overshoot',
      liquidColor: 'rgba(239, 68, 68, 0.85)',
      label: 'Excess Acid (Crimson Red Overshoot)',
    };
  }

  if (indicatorId === 'phenolphthalein') {
    if (deliveredMl < min) {
      return {
        phase: 'before',
        liquidColor: 'rgba(224, 242, 254, 0.35)',
        label: 'Phenolphthalein (Colorless)',
      };
    }
    if (deliveredMl <= max) {
      return {
        phase: 'endpoint',
        liquidColor: 'rgba(244, 114, 182, 0.55)',
        label: 'Permanent Pale Pink Endpoint',
      };
    }
    return {
      phase: 'overshoot',
      liquidColor: 'rgba(219, 39, 119, 0.85)',
      label: 'Excess Alkali (Deep Magenta Overshoot)',
    };
  }

  return {
    phase: 'before',
    liquidColor: 'rgba(56, 189, 248, 0.4)',
    label: 'Aqueous Solution',
  };
}

export interface DefinedExperiment {
  id: string;
  title: string;
  aim: string;
  requiredApparatus: string[];
  suggestedSalt: string;
  suggestedReagent: string;
  expectedColor: string;
  precipitateSpec: string;
  gasSpec: string;
  principle: string;
}

export const PREDEFINED_EXPERIMENTS: DefinedExperiment[] = [
  {
    id: 'exp_manual_1_mgso4',
    title: 'Manual Ex. 1: Magnesium Sulfate (Mg²⁺, SO₄²⁻)',
    aim: 'Identify Mg²⁺ (Group VI) with NH₄Cl + NH₄OH + Na₂HPO₄ and SO₄²⁻ with BaCl₂.',
    requiredApparatus: ['Test Tube', 'Wash Bottle', 'Dropping Pipette'],
    suggestedSalt: 'mgso4',
    suggestedReagent: 'na2hpo4',
    expectedColor: 'rgba(241, 245, 249, 0.75)',
    precipitateSpec: 'White crystalline precipitate of Mg(NH₄)PO₄ (on scratching inner walls)',
    gasSpec: 'None',
    principle: 'Mg²⁺ + NH₄⁺ + PO₄³⁻ → Mg(NH₄)PO₄↓. With BaCl₂: Ba²⁺ + SO₄²⁻ → BaSO₄↓ (white insoluble).',
  },
  {
    id: 'exp_manual_2_pbno32',
    title: 'Manual Ex. 2: Lead(II) Nitrate (Pb²⁺, NO₃⁻)',
    aim: 'Confirm NO₃⁻ via Brown Ring test (FeSO₄ + conc. H₂SO₄) and Pb²⁺ with KI / K₂CrO₄.',
    requiredApparatus: ['Test Tube', 'Dropping Pipette', 'Bunsen Burner'],
    suggestedSalt: 'pbno32',
    suggestedReagent: 'ki_reagent',
    expectedColor: 'rgba(250, 204, 21, 0.85)',
    precipitateSpec: 'Golden Yellow Glistening Precipitate of PbI₂ (recrystallizes on cooling)',
    gasSpec: 'Reddish-brown NO₂ fumes on heating with conc. H₂SO₄ + Cu',
    principle: 'Pb²⁺ + 2I⁻ → PbI₂↓. Brown Ring: [Fe(H₂O)₅NO]SO₄ dark brown ring at junction.',
  },
  {
    id: 'exp_manual_3_pbac2',
    title: 'Manual Ex. 3: Lead(II) Acetate (Pb²⁺, CH₃COO⁻)',
    aim: 'Confirm CH₃COO⁻ with Neutral FeCl₃ (wine-red) & oxalic acid vinegar smell, plus Pb²⁺ with K₂CrO₄.',
    requiredApparatus: ['Test Tube', 'Dropping Pipette'],
    suggestedSalt: 'pbac2',
    suggestedReagent: 'fecl3',
    expectedColor: 'rgba(185, 28, 28, 0.86)',
    precipitateSpec: 'Deep wine-red solution with Neutral FeCl₃; Yellow PbCrO₄ with K₂CrO₄',
    gasSpec: 'Vinegar-like acetic acid odor on warming / rubbing',
    principle: '6CH₃COO⁻ + 3Fe³⁺ + 2H₂O → [Fe₃(OH)₂(CH₃COO)₆]⁺ (wine red) + 2H⁺.',
  },
  {
    id: 'exp_manual_4_nh4cl',
    title: 'Manual Ex. 4: Ammonium Chloride (NH₄⁺, Cl⁻)',
    aim: "Confirm NH₄⁺ (Group 0) using NaOH + Nessler's reagent and Cl⁻ with AgNO₃ / Chromyl Chloride.",
    requiredApparatus: ['Test Tube', 'Bunsen Burner', 'Test Tube Holder'],
    suggestedSalt: 'nh4cl',
    suggestedReagent: 'nesslers',
    expectedColor: 'rgba(153, 27, 27, 0.88)',
    precipitateSpec: "Reddish-brown precipitate with Nessler's reagent (K₂HgI₄); curdy white AgCl w/ AgNO₃",
    gasSpec: 'Pungent NH₃ gas (turns red litmus blue; dense white fumes w/ HCl)',
    principle: 'NH₄Cl + NaOH → NaCl + H₂O + NH₃↑. With K₂HgI₄: reddish-brown Millon base iodide.',
  },
  {
    id: 'exp_manual_5_bacl2',
    title: 'Manual Ex. 5: Barium Chloride (Ba²⁺, Cl⁻)',
    aim: 'Confirm Ba²⁺ (Group V) with (NH₄)₂CO₃ + K₂CrO₄ (yellow BaCrO₄) & Grassy Green flame test.',
    requiredApparatus: ['Test Tube', 'Platinum Wire', 'Bunsen Burner'],
    suggestedSalt: 'bacl2_salt',
    suggestedReagent: 'k2cro4',
    expectedColor: 'rgba(250, 204, 21, 0.9)',
    precipitateSpec: 'Pale yellow precipitate of BaCrO₄ (insoluble in CH₃COOH)',
    gasSpec: 'Grassy Green Flame color in Bunsen burner with conc. HCl',
    principle: 'Ba²⁺ + CrO₄²⁻ → BaCrO₄↓ (yellow); Cl⁻ + Ag⁺ → AgCl↓ (curdy white, soluble in NH₄OH).',
  },
  {
    id: 'exp_manual_6_znac2',
    title: 'Manual Ex. 6: Zinc Acetate (Zn²⁺, CH₃COO⁻)',
    aim: 'Confirm Zn²⁺ (Group IV) using K₄[Fe(CN)₆] (bluish-white) & excess NaOH, plus acetate wine-red.',
    requiredApparatus: ['Test Tube', 'Dropping Pipette'],
    suggestedSalt: 'znac2',
    suggestedReagent: 'k4fec6',
    expectedColor: 'rgba(191, 219, 254, 0.85)',
    precipitateSpec: 'Bluish-white precipitate of Zn₂[Fe(CN)₆]; Dirty white ZnS w/ H₂S',
    gasSpec: 'Vinegar smell on rubbing with moist oxalic acid',
    principle: '2Zn²⁺ + [Fe(CN)₆]⁴⁻ → Zn₂[Fe(CN)₆]↓. Zn(OH)₂ dissolves in excess NaOH as Na₂ZnO₂.',
  },
  {
    id: 'exp_manual_7_al2so43',
    title: 'Manual Ex. 7: Aluminium Sulfate (Al³⁺, SO₄²⁻)',
    aim: 'Confirm Al³⁺ (Group III) via white gelatinous Al(OH)₃ & Blue Lake test, plus SO₄²⁻ with BaCl₂.',
    requiredApparatus: ['Test Tube', 'Dropping Pipette'],
    suggestedSalt: 'al2so43',
    suggestedReagent: 'dil_nh4oh',
    expectedColor: 'rgba(241, 245, 249, 0.8)',
    precipitateSpec: 'White gelatinous Al(OH)₃ ppt (with Blue Litmus + NH₄OH gives floating Blue Lake)',
    gasSpec: 'None',
    principle: 'Al³⁺ + 3NH₄OH → Al(OH)₃↓ (adsorbs blue litmus forming floating blue lake); Ba²⁺ + SO₄²⁻ → BaSO₄↓.',
  },
  {
    id: 'exp_carbonate',
    title: '8. Carbonate Radical (CO₃²⁻) & Lime Water Test',
    aim: 'Test solid carbonate with dilute acid and confirm evolved CO₂ gas turns lime water milky.',
    requiredApparatus: ['Test Tube', 'Test Tube Holder', 'Lime Water'],
    suggestedSalt: 'caco3',
    suggestedReagent: 'dil_hcl',
    expectedColor: 'rgba(241, 245, 249, 0.5)',
    precipitateSpec: 'White CaCO₃ suspension dissolves with brisk CO₂ effervescence',
    gasSpec: 'Colorless odorless CO₂ turning lime water milky',
    principle: 'CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂↑; CO₂ + Ca(OH)₂ → CaCO₃↓ (milky) + H₂O.',
  },
  {
    id: 'exp_copper_complex',
    title: '9. Copper(II) Tetrammine & Ferrocyanide Test',
    aim: 'Observe deep royal blue [Cu(NH₃)₄]²⁺ complex with NH₄OH and chocolate-brown ppt with K₄[Fe(CN)₆].',
    requiredApparatus: ['Test Tube', 'Dropping Pipette'],
    suggestedSalt: 'cuso4',
    suggestedReagent: 'nh4oh',
    expectedColor: 'rgba(30, 58, 138, 0.9)',
    precipitateSpec: 'Pale blue Cu(OH)₂ dissolves in excess NH₄OH into deep royal blue',
    gasSpec: 'Slight ammonia vapor smell',
    principle: 'Cu²⁺ + 4NH₃ → [Cu(NH₃)₄]²⁺ (deep blue). 2Cu²⁺ + [Fe(CN)₆]⁴⁻ → Cu₂[Fe(CN)₆]↓ (chocolate brown).',
  },
  {
    id: 'exp_nickel_dmg',
    title: '10. Nickel(II) Rose-Red DMG Confirmatory Test',
    aim: 'Detect Ni²⁺ (Group IV) in ammoniacal medium using Dimethylglyoxime (DMG).',
    requiredApparatus: ['Test Tube', 'Dropping Pipette'],
    suggestedSalt: 'niso4',
    suggestedReagent: 'dmg',
    expectedColor: 'rgba(244, 63, 94, 0.85)',
    precipitateSpec: 'Bright rose-red / scarlet chelate precipitate of Ni(DMG)₂',
    gasSpec: 'None',
    principle: 'Ni²⁺ + 2DMGH + 2NH₄OH → [Ni(DMG)₂]↓ (bright rose red) + 2NH₄⁺ + 2H₂O.',
  },
];

export const SESSION_UNKNOWN_CANDIDATES: string[] = [
  'pbno32',
  'cuso4',
  'nh4cl',
  'caco3',
  'znso4',
  'bacl2_salt',
  'al2so43',
  'mgso4',
  'nacl',
  'feso4',
  'pbac2',
  'znac2',
  'na2co3',
  'na2so3',
  'na2s',
  'nano2',
  'kbr',
  'ki',
  'na2c2o4',
  'cocl2',
  'niso4',
  'mnso4',
  'srcl2',
];

export const UNKNOWN_SALT_CODES = ['c10', 'c11', 'c12', 'c13', 'c16', 'c17', 'c18', 'c19'] as const;

export function createSessionUnknownSaltMap(seedInput?: number): Record<string, string> {
  const pool = [...SESSION_UNKNOWN_CANDIDATES];
  let seed =
    typeof seedInput === 'number' && Number.isFinite(seedInput)
      ? Math.abs(Math.floor(seedInput)) || 1337
      : Math.floor(Math.random() * 1_000_000_000) + Date.now();
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const map: Record<string, string> = {};
  UNKNOWN_SALT_CODES.forEach((code, idx) => {
    map[code] = pool[idx % pool.length];
  });
  const acidPool = ['dil_hcl', 'dil_h2so4', 'dil_hno3', 'acetic_acid'];
  const basePool = ['dil_naoh', 'dil_nh4oh', 'na2co3_reagent'];
  map.c14 = acidPool[Math.floor(nextRand() * acidPool.length)];
  map.c15 = basePool[Math.floor(nextRand() * basePool.length)];
  return map;
}

export function resolveSessionSaltItem(
  salt: SaltItem | null,
  unknownMap?: Record<string, string>
): SaltItem | null {
  if (!salt) return null;
  const mappedId = unknownMap?.[salt.id];
  if (!mappedId) return salt;
  const actual = KNOWN_SALTS.find((s) => s.id === mappedId);
  if (!actual) return salt;
  return {
    ...actual,
    id: actual.id,
    label: salt.label,
    type: salt.type,
    name: `${salt.label} (${actual.name})`,
  };
}

export interface TubeSlot {
  id: number;
  salt: SaltItem | null;
  waterMl: number;
  reagents: string[];
  reagentDrops?: Record<string, number>;
  indicator: string | null;
  isHeating: boolean;
  burnerFlameType: 'blue' | 'yellow';
  sealed?: boolean;
  shaken?: boolean;
  hasFunnel?: boolean;
  hasFilterPaper?: boolean;
  hasUTubeCork?: boolean;
  filteredPrecipitate?: string;
  customColor?: string;
  notes: string;
}

export interface ComputedReactionResult {
  liquidColor: string;
  liquidVolumeMl: number;
  precipitate: string;
  precipitateColor: string;
  gas: string;
  smell: string;
  sound: string;
  flameTestColor?: { name: string; hex: string } | null;
  observations: string[];
}

export interface ComputeReactionOptions {
  unknownMap?: Record<string, string>;
  concealIdentity?: boolean;
  dropVolumeMl?: number;
}

export function computeReaction(
  tube: TubeSlot,
  contribRules: ChemObservationRule[] = [],
  options: ComputeReactionOptions = {}
): ComputedReactionResult {
  const { unknownMap, concealIdentity = false, dropVolumeMl = 0.05 } = options;
  const resolvedSalt = resolveSessionSaltItem(tube.salt, unknownMap);
  const isUnknownSample = Boolean(
    tube.salt &&
      (tube.salt.type === 'salt_sachet' ||
        tube.salt.type === 'acid_beaker' ||
        tube.salt.type === 'base_beaker' ||
        UNKNOWN_SALTS.some((u) => u.id === tube.salt?.id))
  );
  const displaySampleName =
    concealIdentity && isUnknownSample && tube.salt
      ? `Unknown Sample ${tube.salt.label}`
      : resolvedSalt?.name || tube.salt?.name || 'Sample';

  let liquidColor = 'rgba(186, 230, 253, 0.14)';
  const extraDropMl = Object.values(tube.reagentDrops || {}).reduce(
    (sum, drops) => sum + drops * dropVolumeMl,
    0
  );
  const hasDropTrack = Object.keys(tube.reagentDrops || {}).length > 0;
  const untrackedReagents = tube.reagents.filter((r) => !(tube.reagentDrops && tube.reagentDrops[r] > 0));
  const liquidVolumeMl = Number(
    (tube.waterMl + (hasDropTrack ? extraDropMl : 0) + untrackedReagents.length * 1.5).toFixed(2)
  );
  let precipitate = '';
  let precipitateColor = 'rgba(255, 255, 255, 0.9)';
  let gas = '';
  let smell = 'Odorless';
  let sound = 'Quiet';
  let flameTestColor: { name: string; hex: string } | null = null;
  const observations: string[] = [];

  const hasSalt = resolvedSalt !== null;
  const hasWater = tube.waterMl > 0;
  const rawSaltId = tube.salt?.id || '';
  const saltId = resolvedSalt?.id || rawSaltId;
  const mappedLiquidReagent =
    rawSaltId === 'c14' || rawSaltId === 'c15' ? unknownMap?.[rawSaltId] || '' : '';
  const has = (id: string) => tube.reagents.includes(id) || mappedLiquidReagent === id;
  const hasDilAcid = has('dil_hcl') || has('dil_h2so4') || has('dil_hno3');
  const hasAnyNaoh = has('dil_naoh') || has('conc_naoh');
  const hasAnyNh4oh = has('dil_nh4oh') || has('nh4oh');
  const hasAmmoniacalBuffer = has('nh4cl_reagent') || hasAnyNh4oh;

  const isSalt = (ids: string[]) => ids.includes(saltId);

  // Anion / Cation classification from manual
  const hasCarbonate = isSalt(['caco3', 'na2co3', 'c12']) || has('na2co3_reagent') || has('nh4_2co3');
  const hasSulfite = isSalt(['na2so3']);
  const hasSulfide = isSalt(['na2s']);
  const hasNitrite = isSalt(['nano2']);
  const hasChloride =
    isSalt(['nacl', 'nh4cl', 'bacl2_salt', 'fecl3_salt', 'srcl2', 'c10', 'c17', 'c20']) ||
    mappedLiquidReagent === 'dil_hcl';
  const hasBromide = isSalt(['kbr']);
  const hasNitrate = isSalt(['pbno32', 'c13']) || mappedLiquidReagent === 'dil_hno3';
  const hasIodide = isSalt(['ki']);
  const hasAcetate = isSalt(['pbac2', 'znac2', 'c16']) || has('acetic_acid');
  const hasOxalate = isSalt(['na2c2o4']);
  const hasSulfate =
    isSalt(['cuso4', 'feso4', 'znso4', 'mgso4', 'al2so43', 'niso4', 'mnso4', 'c11', 'c18', 'c19']) ||
    mappedLiquidReagent === 'dil_h2so4';
  const hasPhosphate = isSalt(['na3po4']);

  const hasNh4 = isSalt(['nh4cl', 'c10', 'c20']) || has('nh4cl_reagent');
  const hasPb = isSalt(['pbno32', 'pbac2', 'c13']);
  const hasCu = isSalt(['cuso4', 'c11']);
  const hasAs = isSalt(['as2o3']);
  const hasFe2 = isSalt(['feso4']);
  const hasFe3 = isSalt(['fecl3_salt']);
  const hasAl = isSalt(['al2so43', 'c18']);
  const hasCo = isSalt(['cocl2']);
  const hasNi = isSalt(['niso4']);
  const hasMn = isSalt(['mnso4']);
  const hasZn = isSalt(['znso4', 'znac2', 'c16']);
  const hasBa = isSalt(['bacl2_salt', 'c17']);
  const hasSr = isSalt(['srcl2']);
  const hasCa = isSalt(['caco3', 'c12']);
  const hasMg = isSalt(['mgso4', 'c19']);

  if (hasSalt) {
    if (!hasWater && tube.reagents.length === 0) {
      observations.push(`Dry solid crystals of ${displaySampleName} inside test tube.`);
      liquidColor = 'rgba(255, 255, 255, 0.06)';
    } else if (resolvedSalt?.solubility === 'insoluble' && !hasDilAcid) {
      observations.push(
        tube.shaken
          ? `${displaySampleName} uniformly dispersed in suspension after shaking.`
          : `${displaySampleName} is insoluble in cold water; forms suspension.`
      );
      liquidColor = 'rgba(241, 245, 249, 0.72)';
      precipitate = concealIdentity && isUnknownSample ? 'Insoluble white residue settles at bottom' : `${resolvedSalt.formula} residue settles at bottom`;
    } else {
      liquidColor = resolvedSalt?.defaultColor || 'rgba(56, 189, 248, 0.35)';
      observations.push(
        `Aqueous solution of ${displaySampleName}${tube.shaken ? ' (thoroughly mixed)' : ''}.`
      );
    }
  } else if (hasWater && tube.reagents.length === 0 && !tube.indicator) {
    liquidColor = 'rgba(125, 211, 252, 0.42)';
    observations.push(`${tube.waterMl.toFixed(1)} mL clear distilled water (H₂O).`);
  }

  // Olfactory notes
  if (has('acetic_acid')) smell = 'Vinegar odor (CH₃COOH)';
  else if (has('ethanol')) smell = 'Sweet spirituous (Ethanol)';
  else if (has('conc_hcl') || has('conc_hno3')) smell = 'Pungent acidic fumes';
  else if (has('nh4oh') || has('dil_nh4oh')) smell = 'Ammoniacal odor (NH₃)';
  else if (has('h2s_water')) smell = 'Rotten egg smell (H₂S)';

  // Indicators
  if (tube.indicator) {
    const isAlkali = hasAnyNaoh || hasAnyNh4oh || saltId === 'c15';
    const isAcid = hasDilAcid || has('conc_hcl') || has('conc_h2so4') || has('conc_hno3') || saltId === 'c14';

    if (tube.indicator === 'phenolphthalein') {
      if (isAlkali || hasCarbonate) {
        liquidColor = 'rgba(219, 39, 119, 0.85)';
        observations.push('Phenolphthalein turns deep magenta-pink in alkaline / soluble carbonate medium.');
      } else {
        liquidColor = 'rgba(241, 245, 249, 0.3)';
        observations.push('Phenolphthalein remains colorless in acidic / neutral solution.');
      }
    } else if (tube.indicator === 'methyl_orange') {
      if (isAcid) {
        liquidColor = 'rgba(239, 68, 68, 0.85)';
        observations.push('Methyl orange turns crimson red in acidic solution.');
      } else {
        liquidColor = 'rgba(250, 204, 21, 0.85)';
        observations.push('Methyl orange turns yellow in neutral / alkaline solution.');
      }
    } else if (tube.indicator === 'blue_litmus') {
      if (hasAl && hasDilAcid && hasAnyNh4oh) {
        // Handled explicitly in Al3+ Blue Lake test below
      } else if (isAcid || saltId === 'nh4cl' || saltId === 'al2so43') {
        liquidColor = 'rgba(239, 68, 68, 0.85)';
        observations.push('Blue litmus turns red in acidic solution.');
      } else {
        liquidColor = 'rgba(37, 99, 235, 0.85)';
        observations.push('Blue litmus remains blue.');
      }
    } else if (tube.indicator === 'red_litmus') {
      if (isAlkali) {
        liquidColor = 'rgba(37, 99, 235, 0.85)';
        observations.push('Red litmus turns blue confirming basic / ammoniacal medium.');
      } else {
        liquidColor = 'rgba(239, 68, 68, 0.85)';
        observations.push('Red litmus remains red.');
      }
    }
  }

  // =========================================================================
  // PART A: DILUTE H2SO4 / DILUTE ACID GROUP ANIONS (CO3^2-, SO3^2-, S^2-, NO2^-)
  // =========================================================================
  if (hasCarbonate && (hasDilAcid || has('conc_h2so4'))) {
    gas = 'CO₂ Gas (Brisk Effervescence)';
    sound = 'Brisk effervescence fizz';
    liquidColor = 'rgba(241, 245, 249, 0.45)';
    observations.push('Brisk effervescence of colourless, odourless CO₂ gas: CO₃²⁻ + 2H⁺ → H₂O + CO₂↑.');
    if (has('lime_water')) {
      precipitate = 'Milky CaCO₃ Suspension';
      precipitateColor = 'rgba(255, 255, 255, 0.96)';
      observations.push('Gas turns lime water milky (CaCO₃↓); milkiness disappears on passing excess CO₂.');
    }
  }

  if (hasSulfite && (hasDilAcid || has('conc_h2so4'))) {
    gas = 'SO₂ Gas (Suffocating Burning Sulfur)';
    smell = 'Suffocating burning sulfur (SO₂)';
    sound = 'Gentle effervescence';
    observations.push('Colourless SO₂ gas with suffocating smell of burning sulphur evolved: SO₃²⁻ + 2H⁺ → H₂O + SO₂↑.');
    if (has('k2cr2o7')) {
      liquidColor = 'rgba(22, 163, 74, 0.86)';
      observations.push('SO₂ turns acidified orange K₂Cr₂O₇ paper/solution green due to Cr₂(SO₄)₃.');
    }
    if (has('kmno4')) {
      liquidColor = 'rgba(241, 245, 249, 0.35)';
      observations.push('SO₂ decolorizes pink/purple KMnO₄ solution.');
    }
  }
  if (hasSulfite && has('bacl2')) {
    if (has('dil_hcl')) {
      precipitate = '';
      observations.push('White BaSO₃ precipitate dissolves cleanly in dilute HCl (unlike BaSO₄).');
    } else {
      precipitate = 'White Precipitate (BaSO₃)';
      precipitateColor = 'rgba(255, 255, 255, 0.95)';
      observations.push('White precipitate of Barium Sulfite BaSO₃ formed (soluble in dil. HCl).');
    }
  }

  if (hasSulfide && (hasDilAcid || has('conc_h2so4'))) {
    gas = 'H₂S Gas (Rotten Egg Smell)';
    smell = 'Rotten egg smell (H₂S)';
    sound = 'Light bubbling';
    observations.push('Colourless H₂S gas with characteristic rotten egg smell: S²⁻ + 2H⁺ → H₂S↑.');
    if (has('lead_acetate')) {
      precipitate = 'Silvery Black PbS Stain/Ppt';
      precipitateColor = 'rgba(15, 23, 42, 0.96)';
      observations.push('H₂S turns lead acetate paper/solution shiny black (PbS↓).');
    }
  }
  if (hasSulfide && has('na_nitroprusside')) {
    liquidColor = 'rgba(126, 34, 206, 0.88)';
    observations.push('Confirmatory test for S²⁻: Deep purple/violet colour with sodium nitroprusside Na₄[Fe(CN)₅NOS].');
  }
  if (hasSulfide && has('cdco3')) {
    precipitate = 'Yellow Precipitate (CdS)';
    precipitateColor = 'rgba(250, 204, 21, 0.95)';
    observations.push('Yellow precipitate of Cadmium Sulfide (CdS) formed with CdCO₃.');
  }

  if (hasNitrite && (hasDilAcid || has('conc_h2so4'))) {
    gas = 'Reddish-Brown NO₂ Fumes';
    smell = 'Pungent brown NO₂ fumes';
    liquidColor = 'rgba(186, 230, 253, 0.5)';
    observations.push('Dilute acid liberates pale blue HNO₂ decomposing to reddish-brown NO₂ fumes even in Dil. H₂SO₄.');
  }
  if (hasNitrite && has('feso4_fresh') && (hasDilAcid || has('conc_h2so4'))) {
    liquidColor = 'rgba(69, 26, 3, 0.92)';
    observations.push('Nitrite turns acidified FeSO₄ dark brown/black due to [Fe(H₂O)₅NO]²⁺.');
  }
  if (hasNitrite && has('ki_reagent') && has('starch')) {
    liquidColor = 'rgba(30, 58, 138, 0.92)';
    observations.push('NO₂⁻ liberates I₂ from acidified KI turning starch paper/solution deep blue.');
  }
  if (hasNitrite && has('diphenylamine')) {
    liquidColor = 'rgba(30, 41, 59, 0.92)';
    observations.push('Deep blue-black / dark brown coloration with Diphenylamine confirming Nitrite (NO₂⁻).');
  }

  // =========================================================================
  // PART B: CONC. H2SO4 GROUP ANIONS (Cl-, Br-, NO3-, I-, CH3COO-, C2O4^2-)
  // =========================================================================
  if (hasChloride && has('conc_h2so4') && !has('k2cr2o7') && !has('mno2')) {
    gas = 'Colourless Pungent HCl Gas';
    smell = 'Pungent acidic HCl';
    observations.push('Conc. H₂SO₄ evolves colourless pungent HCl gas: Cl⁻ + H₂SO₄ → HSO₄⁻ + HCl↑.');
    if (hasAnyNh4oh) {
      gas = 'Dense White NH₄Cl Fumes';
      observations.push('Glass rod dipped in NH₄OH gives dense white fumes of NH₄Cl.');
    }
  }
  if (hasChloride && has('mno2') && (has('conc_h2so4') || has('conc_hcl') || has('dil_hcl'))) {
    gas = 'Greenish-Yellow Chlorine Gas (Cl₂)';
    smell = 'Pungent bleaching Cl₂ odor';
    observations.push('Heating with MnO₂ liberates greenish-yellow Cl₂ gas (bleaches moist litmus).');
  }
  if (hasChloride && has('k2cr2o7') && has('conc_h2so4')) {
    if (hasAnyNaoh && has('acetic_acid') && has('lead_acetate')) {
      precipitate = 'Bright Yellow Precipitate (PbCrO₄)';
      precipitateColor = 'rgba(250, 204, 21, 0.96)';
      observations.push('Chromyl Chloride confirmed: yellow Na₂CrO₄ acidified with CH₃COOH + lead acetate gives yellow PbCrO₄↓.');
    } else if (hasAnyNaoh) {
      liquidColor = 'rgba(250, 204, 21, 0.85)';
      observations.push('Red CrO₂Cl₂ vapors absorbed in NaOH produce a yellow Na₂CrO₄ solution.');
    } else {
      gas = 'Reddish-Orange Chromyl Chloride (CrO₂Cl₂) Vapors';
      liquidColor = 'rgba(220, 38, 38, 0.78)';
      observations.push('Chromyl Chloride Test: K₂Cr₂O₇ + conc. H₂SO₄ + Cl⁻ evolves deep red CrO₂Cl₂ vapors.');
    }
  }
  if (hasChloride && has('agno3')) {
    if (hasAnyNh4oh) {
      precipitate = '';
      liquidColor = 'rgba(226, 232, 240, 0.38)';
      observations.push('Curdy white AgCl dissolves completely in excess NH₄OH forming [Ag(NH₃)₂]⁺ (reappears with HNO₃).');
    } else {
      precipitate = 'Curdy White Precipitate (AgCl)';
      precipitateColor = 'rgba(250, 250, 250, 0.98)';
      observations.push('Curdy white precipitate of AgCl formed: Cl⁻ + Ag⁺ → AgCl↓ (insoluble in dil. HNO₃, soluble in NH₄OH).');
    }
  }

  if (hasBromide && has('conc_h2so4')) {
    gas = 'Reddish-Brown Bromine Vapors (Br₂)';
    smell = 'Sharp irritating bromine vapor';
    liquidColor = 'rgba(180, 83, 9, 0.78)';
    observations.push('Conc. H₂SO₄ (+ MnO₂) evolves heavy yellowish-brown Br₂ vapors.');
    if (has('starch')) {
      observations.push('Br₂ vapors turn starch paper/solution orange-yellow.');
    }
  }
  if (hasBromide && has('agno3')) {
    precipitate = 'Pale Yellow Precipitate (AgBr)';
    precipitateColor = 'rgba(254, 240, 138, 0.95)';
    observations.push('Pale yellow curdy precipitate of AgBr (sparingly soluble in NH₄OH).');
  }
  if (hasBromide && has('cl2_water')) {
    liquidColor = has('cs2') ? 'rgba(234, 88, 12, 0.85)' : 'rgba(245, 158, 11, 0.75)';
    observations.push(
      has('cs2')
        ? 'Layer Test: Cl₂ water displaces Br₂ which dissolves in lower CS₂ layer with orange-brown colour.'
        : 'Cl₂ water oxidizes Br⁻ to reddish-brown Br₂.'
    );
  }

  if (hasNitrate && has('conc_h2so4') && !has('feso4_fresh')) {
    if (tube.isHeating || has('cu_turnings')) {
      gas = 'Dense Reddish-Brown NO₂ Vapors';
      smell = 'Pungent brown NO₂ fumes';
      if (has('cu_turnings')) liquidColor = 'rgba(37, 99, 235, 0.72)';
      observations.push(
        has('cu_turnings')
          ? 'Heating with conc. H₂SO₄ and Cu turnings evolves dense reddish-brown NO₂ fumes; solution turns greenish-blue Cu(NO₃)₂.'
          : 'Heating with conc. H₂SO₄ evolves reddish-brown NO₂ vapors.'
      );
    } else {
      observations.push('Warm gently or add Cu turnings / FeSO₄ for Nitrate (NO₃⁻) Brown Ring confirmation.');
    }
  }
  if (hasNitrate && has('feso4_fresh') && has('conc_h2so4')) {
    precipitate = 'Dark Brown Ring [Fe(H₂O)₅NO]SO₄ at Junction';
    precipitateColor = 'rgba(120, 53, 15, 0.96)';
    observations.push('Brown Ring Test Positive: Dark brown nitrosoferrous sulfate ring formed at the acid–aqueous junction.');
  }

  if (hasIodide && (has('conc_h2so4') || (has('mno2') && has('conc_h2so4')))) {
    gas = 'Deep Violet Iodine Vapors (I₂)';
    smell = 'Sharp iodine vapor';
    observations.push('Conc. H₂SO₄ liberates violet I₂ vapors condensing as dark scales.');
    if (has('starch')) {
      liquidColor = 'rgba(30, 58, 138, 0.94)';
      observations.push('Violet iodine vapors turn starch paste/solution intense blue-black.');
    }
  }
  if (hasIodide && has('agno3')) {
    precipitate = 'Deep Yellow Precipitate (AgI)';
    precipitateColor = 'rgba(250, 204, 21, 0.95)';
    observations.push('Bright deep yellow AgI precipitate (completely insoluble even in excess NH₄OH).');
  }
  if (hasIodide && has('cl2_water')) {
    liquidColor = has('cs2') ? 'rgba(126, 34, 206, 0.88)' : 'rgba(161, 98, 7, 0.78)';
    observations.push(
      has('cs2')
        ? 'Layer Test: Displaced I₂ dissolves in lower CS₂ organic layer giving a vivid violet colour.'
        : 'Cl₂ water liberates free I₂ (brownish aqueous solution; turns starch blue).'
    );
  }

  if (hasAcetate && (has('oxalic_acid') || has('conc_h2so4') || has('dil_h2so4'))) {
    smell = 'Characteristic vinegar odor (CH₃COOH)';
    observations.push('Vinegar smell of acetic acid evolved: CH₃COO⁻ + H⁺ → CH₃COOH.');
  }
  if (hasAcetate && has('fecl3')) {
    if (tube.isHeating) {
      precipitate = 'Reddish-Brown Basic Ferric Acetate Ppt';
      precipitateColor = 'rgba(180, 83, 9, 0.92)';
      observations.push('Boiling the wine-red ferric acetate solution produces reddish-brown precipitate.');
    } else {
      liquidColor = 'rgba(185, 28, 28, 0.88)';
      observations.push('Neutral FeCl₃ Test Positive: Deep wine-red / blood-red coloration [Fe₃(OH)₂(CH₃COO)₆]⁺.');
    }
  }
  if (hasAcetate && has('ethanol') && (has('conc_h2so4') || tube.isHeating)) {
    gas = 'Ester Vapor (CH₃COOC₂H₅)';
    smell = 'Pleasant fruity ethyl acetate aroma';
    observations.push('Ester Test Positive: Pleasant fruity smell of Ethyl Acetate (CH₃COOC₂H₅).');
  }

  if (hasOxalate && has('conc_h2so4') && tube.isHeating) {
    gas = 'CO + CO₂ Gas Mixture (Burns Blue)';
    observations.push('Conc. H₂SO₄ dehydrates oxalate on heating to evolve CO₂ (turns lime water milky) + CO (burns blue).');
  }
  if (hasOxalate && has('cacl2')) {
    precipitate = 'White Precipitate (CaC₂O₄)';
    precipitateColor = 'rgba(255, 255, 255, 0.96)';
    observations.push('White CaC₂O₄ precipitate formed (insoluble in CH₃COOH; soluble in dil. HCl).');
  }
  if (hasOxalate && has('kmno4') && (has('dil_h2so4') || tube.isHeating)) {
    liquidColor = 'rgba(241, 245, 249, 0.35)';
    gas = 'CO₂ Effervescence';
    observations.push('Hot acidified oxalate completely decolorizes violet KMnO₄ with brisk CO₂ evolution.');
  }

  // =========================================================================
  // PART C: SPECIAL GROUP ANIONS (SO4^2-, PO4^3-)
  // =========================================================================
  if (hasSulfate && has('bacl2')) {
    precipitate = 'Dense White Precipitate (BaSO₄)';
    precipitateColor = 'rgba(255, 255, 255, 0.98)';
    observations.push('Heavy white BaSO₄ precipitate formed (insoluble in conc. HCl and HNO₃).');
  }
  if (hasSulfate && has('lead_acetate')) {
    precipitate = 'White Precipitate (PbSO₄)';
    precipitateColor = 'rgba(255, 255, 255, 0.96)';
    observations.push('White PbSO₄ precipitate soluble in excess hot ammonium acetate.');
  }
  if (hasPhosphate && has('conc_hno3') && has('nh4_molybdate')) {
    precipitate = 'Canary Yellow Precipitate (NH₄)₃PO₄·12MoO₃';
    precipitateColor = 'rgba(250, 204, 21, 0.96)';
    observations.push('Canary yellow crystalline Ammonium Phosphomolybdate precipitate confirms PO₄³⁻.');
  }
  if (hasPhosphate && has('cobalt_nitrate')) {
    precipitate = 'Violet Precipitate Co₃(PO₄)₂';
    precipitateColor = 'rgba(139, 92, 246, 0.88)';
    observations.push('Violet precipitate of Cobalt Phosphate (soluble in acetic acid).');
  }

  // =========================================================================
  // PART D: GENERAL KMnO4 / FeCl3 BEHAVIOR
  // =========================================================================
  if (has('kmno4') && !hasSulfite && !hasOxalate && !hasNitrite) {
    if (hasFe2) {
      liquidColor = 'rgba(254, 243, 199, 0.55)';
      observations.push('Fe²⁺ decolorizes violet KMnO₄ in acidic medium while oxidizing to pale yellow Fe³⁺.');
    } else {
      liquidColor = 'rgba(147, 51, 234, 0.85)';
      observations.push('Deep permanganate violet color persists.');
    }
  }
  if (has('fecl3') && !hasAcetate && (hasAnyNaoh || hasAnyNh4oh)) {
    precipitate = 'Reddish-Brown Gelatinous Precipitate Fe(OH)₃';
    precipitateColor = 'rgba(180, 83, 9, 0.92)';
    observations.push('Reddish-brown gelatinous precipitate of Fe(OH)₃.');
  }

  // =========================================================================
  // PART E: ALL 14 CATIONS (GROUPS 0 – VI) + FLAME TESTS
  // =========================================================================
  // Group 0: NH4+
  if (hasNh4 && hasAnyNaoh && has('nesslers')) {
    precipitate = "Reddish-Brown Iodide Complex (Nessler's Test)";
    precipitateColor = 'rgba(153, 27, 27, 0.95)';
    observations.push("Confirmed NH₄⁺: reddish-brown precipitate of Millon's base iodide with Nessler's reagent (K₂HgI₄).");
  } else if (hasNh4 && hasAnyNaoh && (tube.isHeating || !has('agno3'))) {
    gas = 'Ammonia Gas (NH₃)';
    smell = 'Sharp pungent ammoniacal (NH₃)';
    observations.push('NH₄⁺ + OH⁻ → NH₃↑ + H₂O (turns red litmus blue; dense white fumes with conc. HCl).');
    if (has('conc_hcl')) {
      gas = 'Dense White NH₄Cl Fumes';
      observations.push('Glass rod dipped in conc. HCl yields dense white NH₄Cl fumes at tube mouth.');
    }
  }

  // Group I & II: Pb2+
  if (hasPb && has('dil_hcl')) {
    if (tube.isHeating) {
      precipitate = '';
      observations.push('White PbCl₂ precipitate dissolves on boiling and needle crystals reappear upon cooling.');
    } else {
      precipitate = 'White Precipitate (PbCl₂)';
      precipitateColor = 'rgba(255, 255, 255, 0.96)';
      observations.push('Group I: White precipitate of PbCl₂ (soluble in hot water).');
    }
  }
  if (hasPb && (has('iodine') || has('ki_reagent'))) {
    precipitate = tube.isHeating ? '' : 'Golden Yellow Glistening Precipitate (PbI₂)';
    precipitateColor = 'rgba(234, 179, 8, 0.96)';
    observations.push(
      tube.isHeating
        ? 'Golden yellow PbI₂ dissolves on boiling and forms golden spangles on cooling.'
        : 'Golden yellow glistening precipitate of Lead(II) Iodide: Pb²⁺ + 2I⁻ → PbI₂↓.'
    );
  }
  if (hasPb && has('k2cro4')) {
    precipitate = 'Bright Yellow Precipitate (PbCrO₄)';
    precipitateColor = 'rgba(250, 204, 21, 0.96)';
    observations.push('Yellow precipitate of Lead(II) Chromate: Pb²⁺ + CrO₄²⁻ → PbCrO₄↓ (soluble in NaOH).');
  }
  if (hasPb && has('h2s_water')) {
    precipitate = 'Black Precipitate (PbS)';
    precipitateColor = 'rgba(15, 23, 42, 0.96)';
    observations.push('Black precipitate of Lead(II) Sulfide (PbS) soluble in dil. HNO₃.');
  }

  // Group II: Cu2+, As3+
  if (hasCu) {
    if (has('k4fec6')) {
      precipitate = 'Chocolate-Brown Precipitate Cu₂[Fe(CN)₆]';
      precipitateColor = 'rgba(120, 53, 15, 0.95)';
      observations.push('Confirmatory Cu²⁺: Chocolate-brown precipitate with Potassium Ferrocyanide.');
    } else if (has('ki_reagent')) {
      precipitate = 'White Cu₂I₂ in Brown I₂ Suspension';
      precipitateColor = 'rgba(254, 243, 199, 0.92)';
      liquidColor = 'rgba(146, 64, 14, 0.85)';
      observations.push('Confirmatory Cu²⁺: White Cu₂I₂ precipitate formed in brown liberated I₂.');
    } else if (has('h2s_water')) {
      precipitate = 'Black Precipitate (CuS)';
      precipitateColor = 'rgba(15, 23, 42, 0.96)';
      observations.push('Group II: Black CuS precipitate soluble in 50% HNO₃.');
    } else if (hasAnyNh4oh) {
      liquidColor = 'rgba(30, 58, 138, 0.9)';
      smell = 'Ammoniacal complex vapors';
      observations.push('Deep royal azure blue solution formed: [Cu(NH₃)₄]²⁺ complex.');
    } else if (hasAnyNaoh) {
      precipitate = 'Pale Blue Gelatinous Precipitate Cu(OH)₂';
      precipitateColor = 'rgba(56, 189, 248, 0.85)';
      observations.push('Pale blue gelatinous Cu(OH)₂ precipitate (turns black CuO on boiling).');
    }
  }
  if (hasAs && has('h2s_water')) {
    precipitate = 'Canary Yellow Precipitate (As₂S₃)';
    precipitateColor = 'rgba(250, 204, 21, 0.96)';
    observations.push('Group II: Canary yellow As₂S₃ precipitate (insoluble in conc. HCl, soluble in yellow (NH₄)₂S₂).');
  }

  // Group III: Fe3+, Fe2+, Al3+
  if (hasFe3) {
    if (has('k4fec6')) {
      liquidColor = 'rgba(29, 78, 216, 0.92)';
      precipitate = 'Prussian Blue Precipitate Fe₄[Fe(CN)₆]₃';
      precipitateColor = 'rgba(30, 58, 138, 0.96)';
      observations.push('Confirmatory Fe³⁺: Intense Prussian Blue precipitate with Potassium Ferrocyanide.');
    } else if (hasAnyNh4oh || hasAnyNaoh) {
      precipitate = 'Reddish-Brown Gelatinous Ppt Fe(OH)₃';
      precipitateColor = 'rgba(180, 83, 9, 0.92)';
      observations.push('Group III: Reddish-brown gelatinous Fe(OH)₃ precipitate (insoluble in excess NaOH).');
    }
  }
  if (hasFe2) {
    if (has('k4fec6')) {
      precipitate = 'Light Blue Precipitate K₂Fe[Fe(CN)₆]';
      precipitateColor = 'rgba(59, 130, 246, 0.88)';
      observations.push('Fe²⁺ forms light blue ferrocyanide precipitate (darkening to Prussian blue on oxidation).');
    } else if (hasAnyNaoh || hasAnyNh4oh) {
      precipitate = 'Dirty Green Gelatinous Ppt Fe(OH)₂';
      precipitateColor = 'rgba(21, 128, 61, 0.88)';
      observations.push('Dirty green Fe(OH)₂ precipitate (turns brown on air exposure).');
    }
  }
  if (hasAl) {
    if (tube.indicator === 'blue_litmus' && hasAnyNh4oh) {
      liquidColor = 'rgba(241, 245, 249, 0.32)';
      precipitate = 'Floating Blue Lake (Al(OH)₃ + Blue Litmus)';
      precipitateColor = 'rgba(37, 99, 235, 0.96)';
      observations.push('Blue Lake Test Positive for Al³⁺: Floating blue Al(OH)₃ lake in a colourless supernatant.');
    } else if (hasAnyNh4oh) {
      precipitate = 'White Gelatinous Precipitate Al(OH)₃';
      precipitateColor = 'rgba(248, 250, 252, 0.96)';
      observations.push('Group III: White gelatinous Al(OH)₃ precipitate with NH₄Cl + NH₄OH.');
    } else if (has('conc_naoh')) {
      precipitate = '';
      observations.push('White gelatinous Al(OH)₃ dissolves in excess conc. NaOH forming NaAlO₂.');
    } else if (has('dil_naoh')) {
      precipitate = 'White Gelatinous Precipitate Al(OH)₃';
      precipitateColor = 'rgba(248, 250, 252, 0.96)';
      observations.push('White gelatinous Al(OH)₃ precipitate (soluble in excess NaOH).');
    }
  }

  // Group IV: Co2+, Ni2+, Mn2+, Zn2+
  if (hasCo) {
    if (has('kno2') && has('acetic_acid')) {
      precipitate = 'Yellow Crystalline Ppt K₃[Co(NO₂)₆]';
      precipitateColor = 'rgba(250, 204, 21, 0.95)';
      observations.push('Confirmatory Co²⁺: Yellow crystalline Potassium Cobaltinitrite precipitate.');
    } else if (has('h2s_water')) {
      precipitate = 'Black Precipitate (CoS)';
      precipitateColor = 'rgba(15, 23, 42, 0.95)';
      observations.push('Group IV: Black CoS precipitate (insoluble in dil. HCl, soluble in aqua regia).');
    } else if (hasAnyNaoh && has('br2_water')) {
      precipitate = 'Brownish-Black Co(OH)₃';
      precipitateColor = 'rgba(30, 41, 59, 0.94)';
      observations.push('Blue Co(OH)₂ oxidized to brownish-black Co(OH)₃ by Br₂ water.');
    }
  }
  if (hasNi) {
    if (has('dmg') && hasAnyNh4oh) {
      precipitate = 'Bright Rose-Red Precipitate Ni(DMG)₂';
      precipitateColor = 'rgba(244, 63, 94, 0.96)';
      liquidColor = 'rgba(244, 63, 94, 0.25)';
      observations.push('Confirmatory Ni²⁺: Bright rose-red / scarlet chelate Ni(DMG)₂ with Dimethylglyoxime.');
    } else if (has('h2s_water')) {
      precipitate = 'Black Precipitate (NiS)';
      precipitateColor = 'rgba(15, 23, 42, 0.95)';
      observations.push('Group IV: Black NiS precipitate.');
    } else if (hasAnyNaoh && has('br2_water')) {
      precipitate = 'Black Precipitate Ni(OH)₃';
      precipitateColor = 'rgba(15, 23, 42, 0.95)';
      observations.push('Apple green Ni(OH)₂ turns black Ni(OH)₃ with Br₂ water + excess NaOH.');
    } else if (hasAnyNaoh) {
      precipitate = 'Apple Green Precipitate Ni(OH)₂';
      precipitateColor = 'rgba(34, 197, 94, 0.88)';
      observations.push('Apple green Ni(OH)₂ precipitate.');
    }
  }
  if (hasMn) {
    if (has('conc_hno3') && has('pbo2')) {
      liquidColor = 'rgba(219, 39, 119, 0.85)';
      observations.push('Confirmatory Mn²⁺: Permanganic acid (HMnO₄) gives violet-pink supernatant with PbO₂ + conc. HNO₃.');
    } else if (has('h2s_water')) {
      precipitate = 'Buff / Flesh-Coloured Ppt (MnS)';
      precipitateColor = 'rgba(253, 186, 116, 0.92)';
      observations.push('Group IV: Characteristic buff / flesh-pink MnS precipitate.');
    } else if (hasAnyNaoh) {
      precipitate = has('br2_water') ? 'Dark Brown MnO(OH)₂' : 'White Mn(OH)₂ (Oxidizes Brown)';
      precipitateColor = has('br2_water') ? 'rgba(120, 53, 15, 0.92)' : 'rgba(245, 245, 244, 0.92)';
      observations.push('White Mn(OH)₂ rapidly darkens to brown with Br₂ water.');
    }
  }
  if (hasZn) {
    if (has('k4fec6')) {
      precipitate = 'Bluish-White Precipitate Zn₂[Fe(CN)₆]';
      precipitateColor = 'rgba(191, 219, 254, 0.96)';
      observations.push('Confirmatory Zn²⁺: Bluish-white precipitate with Potassium Ferrocyanide K₄[Fe(CN)₆].');
    } else if (has('h2s_water')) {
      if (has('dil_hcl')) {
        precipitate = '';
        observations.push('Dirty white ZnS dissolves in dilute HCl.');
      } else {
        precipitate = 'Dirty White Precipitate (ZnS)';
        precipitateColor = 'rgba(226, 232, 240, 0.95)';
        observations.push('Group IV: Dirty white ZnS precipitate formed in ammoniacal NH₄Cl + NH₄OH.');
      }
    } else if (has('conc_naoh')) {
      precipitate = '';
      observations.push('White gelatinous Zn(OH)₂ dissolves in excess NaOH forming sodium zincate Na₂ZnO₂.');
    } else if (has('dil_naoh')) {
      precipitate = 'White Gelatinous Precipitate Zn(OH)₂';
      precipitateColor = 'rgba(248, 250, 252, 0.96)';
      observations.push('White gelatinous Zn(OH)₂ precipitate (soluble in excess NaOH & HCl).');
    }
  }

  // Group V: Ba2+, Sr2+, Ca2+
  if ((hasBa || hasSr || hasCa) && has('nh4_2co3') && hasAmmoniacalBuffer) {
    precipitate = 'White Carbonate Precipitate (Group V)';
    precipitateColor = 'rgba(255, 255, 255, 0.97)';
    observations.push('Group V: White carbonate precipitate with (NH₄)₂CO₃ in presence of NH₄Cl + NH₄OH (soluble in CH₃COOH).');
  }
  if (hasBa && has('k2cro4')) {
    precipitate = 'Pale Yellow Precipitate (BaCrO₄)';
    precipitateColor = 'rgba(250, 204, 21, 0.96)';
    observations.push('Confirmatory Ba²⁺: Pale yellow precipitate of BaCrO₄ (insoluble in acetic acid).');
  }
  if (hasSr && has('nh4_2so4')) {
    precipitate = 'White Precipitate (SrSO₄)';
    precipitateColor = 'rgba(255, 255, 255, 0.97)';
    observations.push('Confirmatory Sr²⁺: Fine white precipitate of SrSO₄ on warming with (NH₄)₂SO₄.');
  }
  if (hasCa && has('nh4_2c2o4')) {
    precipitate = 'White Precipitate (CaC₂O₄)';
    precipitateColor = 'rgba(255, 255, 255, 0.97)';
    observations.push('Confirmatory Ca²⁺: White Calcium Oxalate precipitate insoluble in acetic acid.');
  }

  // Group VI: Mg2+
  if (hasMg && has('na2hpo4') && hasAmmoniacalBuffer) {
    precipitate = 'White Crystalline Ppt Mg(NH₄)PO₄';
    precipitateColor = 'rgba(255, 255, 255, 0.98)';
    observations.push('Group VI Confirmatory Mg²⁺: White crystalline Mg(NH₄)PO₄ precipitate on scratching inner tube walls.');
  }

  // =========================================================================
  // PART F: BUNSEN HEATING & FLAME TEST COLORS
  // =========================================================================
  if (tube.isHeating) {
    sound = gas ? 'Brisk boil & fizz' : 'Gentle thermal simmer';
    observations.push(
      `Bunsen burner heating active (${tube.burnerFlameType === 'blue' ? 'Non-luminous Oxidizing' : 'Luminous'} flame).`
    );
    if (resolvedSalt?.flameColor) {
      flameTestColor = resolvedSalt.flameColor;
      if (has('conc_hcl') || !hasWater) {
        observations.push(
          concealIdentity && isUnknownSample
            ? `Flame Test (${tube.salt?.label || 'Unknown'}): ${resolvedSalt.flameColor.name} flame observed in non-luminous Bunsen zone.`
            : `Flame Test (${resolvedSalt.cation}): ${resolvedSalt.flameColor.name} flame observed in non-luminous Bunsen zone.`
        );
      }
    }
    if (saltId === 'nh4cl') {
      gas = 'NH₃ + HCl Sublimation Vapor';
      smell = 'Sharp choking NH₃ / HCl';
      observations.push(
        concealIdentity && isUnknownSample
          ? 'White sublimate forms on upper cooler walls of the test tube on dry heating.'
          : 'Ammonium chloride decomposes and sublimes into white crystalline ring on upper cooler walls.'
      );
    }
    if (has('conc_h2so4') && !gas && !(hasAcetate && has('ethanol'))) {
      gas = 'Choking Acidic SO₂/SO₃ Fumes';
      smell = 'Suffocating burnt sulfur';
      observations.push('Dense pungent acid fumes evolved upon boiling with conc. H₂SO₄.');
    }
  }

  if (tube.hasUTubeCork) {
    if (gas.includes('CO₂') || gas.includes('SO₂')) {
      observations.push(
        'U-Tube Delivery w/ Cork (Lime Water Ca(OH)₂): Gas bubbled into lime water turns it milky white (CaCO₃↓ / CaSO₃↓).'
      );
    } else {
      observations.push(
        'U-Tube Delivery w/ Cork connected: Lime water Ca(OH)₂ remains clear (no CO₂/SO₂ stream detected yet).'
      );
    }
  }

  if (tube.hasFunnel && tube.hasFilterPaper) {
    if (precipitate) {
      observations.push(
        `Funnel + Filter Paper mounted: ${precipitate} retained as solid residue on filter paper; clear filtrate passes into tube.`
      );
      precipitate = `${precipitate} (Filtered on Paper)`;
    } else {
      observations.push(
        'Funnel + Filter Paper mounted over test tube mouth — ready to filter suspended precipitates.'
      );
    }
  } else if (tube.hasFunnel) {
    observations.push('Glass Filtration Funnel placed on test tube mouth.');
  }

  if (tube.sealed && (gas || tube.isHeating)) {
    observations.push('Stopper seal active: evolved vapor pressure contained inside tube.');
    if (tube.isHeating) sound = 'Pressurized rumble (unseal!)';
  }

  if (tube.customColor) {
    liquidColor = tube.customColor;
  }

  if (contribRules.length > 0 && !tube.customColor) {
    const evalRes = evaluateChemObservationRules(contribRules, {
      saltId,
      waterMl: tube.waterMl,
      reagents: tube.reagents,
      indicator: tube.indicator,
      isHeating: tube.isHeating,
    });
    if (evalRes.matchedRule) {
      const eff = evalRes.matchedRule.outputEffect;
      if (eff.liquidColor) liquidColor = eff.liquidColor;
      if (eff.precipitate) precipitate = eff.precipitate;
      if (eff.precipitateColor) precipitateColor = eff.precipitateColor;
      if (eff.gas) gas = eff.gas;
      evalRes.observations.forEach((obs) => {
        if (!observations.includes(obs)) {
          observations.push(`[Contributed Rule: ${evalRes.matchedRule!.title}] ${obs}`);
        }
      });
    }
  }

  return {
    liquidColor,
    liquidVolumeMl,
    precipitate,
    precipitateColor,
    gas,
    smell,
    sound,
    flameTestColor,
    observations,
  };
}
