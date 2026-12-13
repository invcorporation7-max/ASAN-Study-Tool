import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calculator,
  Check,
  Code,
  Droplet,
  Droplets,
  FileText,
  Flame,
  FlaskConical,
  FolderOpen,
  Gauge,
  GripHorizontal,
  Hand,
  Home,
  Maximize2,
  Minimize2,
  Pause,
  Pipette,
  Play,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  Sparkles,
  Split,
  TestTube,
  Timer as TimerIcon,
  Trash2,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
  X,
} from 'lucide-react';
import { InlineAppDocsPanel } from './AppGuideModal';
import { useAuth } from '../context/AuthContext';
import { useSuperNav } from '../context/SuperNavContext';
import {
  CONTRIBUTOR_MODULES_UPDATED_EVENT,
  evaluateChemObservationRules,
  fetchPublicContributorModules,
  formatChemInputLabel,
  type ChemObservationRule,
  type ContributorModulesBundle,
} from '../lib/contributorModules';
import {
  WORKSPACE_STATES_HYDRATED_EVENT,
  getHydratedWorkspaceState,
  saveWorkspaceStateToDb,
} from '../lib/workspaceStateSync';
import { CasioFx82MsView } from './CasioFx82MsView';
import {
  INITIAL_CHEMISTRY_BLOCKS,
  LabBlockNode,
  LabBlockWorkspace,
  LabExecutionResult,
  nextLabBlockId,
} from './studio/LabBlockWorkspace';

export interface SaltItem {
  id: string;
  name: string;
  formula: string;
  category: string;
  type: 'salt_sachet' | 'salt_bottle' | 'acid_beaker' | 'base_beaker';
  label: string;
  defaultColor: string;
  solubility: 'soluble' | 'sparingly' | 'insoluble';
}

export const KNOWN_SALTS: SaltItem[] = [
  { id: 'nacl', name: 'Sodium Chloride (Common Salt)', formula: 'NaCl', category: 'Neutral Salt', type: 'salt_bottle', label: 'NaCl', defaultColor: 'rgba(241, 245, 249, 0.85)', solubility: 'soluble' },
  { id: 'cuso4', name: 'Copper Sulfate Pentahydrate', formula: 'CuSO₄·5H₂O', category: 'Transition Metal Salt', type: 'salt_bottle', label: 'CuSO₄', defaultColor: 'rgba(37, 99, 235, 0.85)', solubility: 'soluble' },
  { id: 'feso4', name: 'Iron(II) Sulfate Heptahydrate', formula: 'FeSO₄·7H₂O', category: 'Transition Metal Salt', type: 'salt_bottle', label: 'FeSO₄', defaultColor: 'rgba(52, 211, 153, 0.75)', solubility: 'soluble' },
  { id: 'pbno32', name: 'Lead(II) Nitrate', formula: 'Pb(NO₃)₂', category: 'Heavy Metal Salt', type: 'salt_bottle', label: 'Pb(NO₃)₂', defaultColor: 'rgba(241, 245, 249, 0.92)', solubility: 'soluble' },
  { id: 'caco3', name: 'Calcium Carbonate', formula: 'CaCO₃', category: 'Insoluble Salt', type: 'salt_bottle', label: 'CaCO₃', defaultColor: 'rgba(248, 250, 252, 0.96)', solubility: 'insoluble' },
  { id: 'nh4cl', name: 'Ammonium Chloride', formula: 'NH₄Cl', category: 'Acidic Salt', type: 'salt_bottle', label: 'NH₄Cl', defaultColor: 'rgba(226, 232, 240, 0.88)', solubility: 'soluble' },
  { id: 'znso4', name: 'Zinc Sulfate', formula: 'ZnSO₄', category: 'Transition Metal Salt', type: 'salt_bottle', label: 'ZnSO₄', defaultColor: 'rgba(224, 242, 254, 0.85)', solubility: 'soluble' },
];

export const UNKNOWN_SALTS: SaltItem[] = [
  { id: 'c10', name: 'Unknown Salt C-10 (White Powder)', formula: 'C-10 (Salt Sachet)', category: 'Unknown Sachet', type: 'salt_sachet', label: 'C-10', defaultColor: 'rgba(203, 213, 225, 0.85)', solubility: 'soluble' },
  { id: 'c11', name: 'Unknown Salt C-11 (Blue Crystals)', formula: 'C-11 (Salt Sachet)', category: 'Unknown Sachet', type: 'salt_sachet', label: 'C-11', defaultColor: 'rgba(59, 130, 246, 0.8)', solubility: 'soluble' },
  { id: 'c12', name: 'Unknown Salt C-12 (Chalky Powder)', formula: 'C-12 (Salt Sachet)', category: 'Unknown Sachet', type: 'salt_sachet', label: 'C-12', defaultColor: 'rgba(248, 250, 252, 0.95)', solubility: 'insoluble' },
  { id: 'c13', name: 'Unknown Salt C-13 (Heavy Crystals)', formula: 'C-13 (Salt Sachet)', category: 'Unknown Sachet', type: 'salt_sachet', label: 'C-13', defaultColor: 'rgba(226, 232, 240, 0.9)', solubility: 'soluble' },
  { id: 'c14', name: 'Unknown Acid C-14 (Liquid in Beaker)', formula: 'C-14 (Acid in Beaker)', category: 'Unknown Acid', type: 'acid_beaker', label: 'C-14', defaultColor: 'rgba(224, 242, 254, 0.5)', solubility: 'soluble' },
  { id: 'c15', name: 'Unknown Base C-15 (Liquid in Beaker)', formula: 'C-15 (Base in Beaker)', category: 'Unknown Base', type: 'base_beaker', label: 'C-15', defaultColor: 'rgba(224, 242, 254, 0.5)', solubility: 'soluble' },
];

export const STUDENT_REAGENTS = [
  { id: 'dst_h2o', name: 'Distilled Water', formula: 'DST H₂O', kind: 'wash' as const, desc: 'Pure wash bottle solvent for dissolving salts' },
  { id: 'dil_hcl', name: 'Dilute Hydrochloric Acid', formula: 'DIL. HCl', kind: 'liquid' as const, desc: 'Tests carbonates, sulfides & group I cations' },
  { id: 'dil_naoh', name: 'Dilute Sodium Hydroxide', formula: 'DIL. NaOH', kind: 'liquid' as const, desc: 'Alkali test for Cu²⁺, Fe²⁺, Zn²⁺ & NH₄⁺' },
  { id: 'dil_nh4oh', name: 'Dilute Ammonium Hydroxide', formula: 'DIL. NH₄OH', kind: 'liquid' as const, desc: 'Dissolves AgCl & forms [Cu(NH₃)₄]²⁺ complex' },
  { id: 'agcl_soln', name: 'Silver Chloride Reagent', formula: 'AgCl', kind: 'solid' as const, desc: 'Curdy white chloride reference standard' },
  { id: 'dil_hno3', name: 'Dilute Nitric Acid', formula: 'DIL. HNO₃', kind: 'liquid' as const, desc: 'Acidifies solution prior to AgNO₃ / halide test' },
  { id: 'bacl2', name: 'Barium Chloride Solution', formula: 'BaCl₂', kind: 'liquid' as const, desc: 'Forms dense white BaSO₄ precipitate' },
  { id: 'fecl3', name: 'Iron(III) Chloride Solution', formula: 'FeCl₃', kind: 'liquid' as const, desc: 'Neutral FeCl₃ test for acetate & phenolics' },
  { id: 'agno3', name: 'Silver Nitrate Solution', formula: 'AgNO₃', kind: 'liquid' as const, desc: 'Halide confirmatory reagent (AgCl / AgI)' },
  { id: 'dil_h2so4', name: 'Dilute Sulfuric Acid', formula: 'Dil. H₂SO₄', kind: 'liquid' as const, desc: 'Acid medium & sulfate group test' },
  { id: 'acetic_acid', name: 'Acetic Acid', formula: 'CH₃COOH', kind: 'liquid' as const, desc: 'Weak organic acid for esterification' },
  { id: 'iodine', name: 'Iodine Solution', formula: 'I₂ in KI', kind: 'liquid' as const, desc: 'Forms golden yellow PbI₂ precipitate' },
  { id: 'lime_water', name: 'Lime Water', formula: 'Ca(OH)₂', kind: 'liquid' as const, desc: 'Turns milky with evolved CO₂ gas' },
  { id: 'ethanol', name: 'Ethanol', formula: 'C₂H₅OH', kind: 'liquid' as const, desc: 'Organic solvent & fruity ester reagent' },
];

export const STRONG_REAGENTS = [
  { id: 'nh4cl_reagent', name: 'Ammonium Chloride Crystals', formula: 'NH₄Cl', kind: 'solid' as const, hazard: 'Common-Ion Group III Buffer' },
  { id: 'nh4_2co3', name: 'Ammonium Carbonate', formula: '(NH₄)₂CO₃', kind: 'solid' as const, hazard: 'Group V Carbonate Precipitant' },
  { id: 'k2cro4', name: 'Potassium Chromate Solution', formula: 'K₂CrO₄', kind: 'liquid' as const, hazard: 'Yellow PbCrO₄ / BaCrO₄ Test' },
  { id: 'ki_reagent', name: 'Potassium Iodide Solution', formula: 'KI', kind: 'liquid' as const, hazard: 'Golden Yellow PbI₂ Precipitate' },
  { id: 'nesslers', name: "Nessler's Reagent", formula: 'K₂HgI₄', kind: 'liquid' as const, hazard: 'Toxic Mercury Reagent · Brown NH₄⁺ Test' },
  { id: 'conc_hcl', name: 'Concentrated Hydrochloric Acid', formula: 'CONC. HCl', kind: 'liquid' as const, hazard: 'Fuming & Pungent Acid' },
  { id: 'conc_h2so4', name: 'Concentrated Sulfuric Acid', formula: 'CONC. H₂SO₄', kind: 'liquid' as const, hazard: 'Dehydrating & Corrosive (98%)' },
  { id: 'conc_hno3', name: 'Concentrated Nitric Acid', formula: 'CONC. HNO₃', kind: 'liquid' as const, hazard: 'Strong Oxidizing Acid' },
  { id: 'na2co3_reagent', name: 'Sodium Carbonate Salt', formula: 'Na₂CO₃', kind: 'solid' as const, hazard: 'Soda Extract Preparation Base' },
  { id: 'kmno4', name: 'Potassium Permanganate', formula: 'KMnO₄', kind: 'liquid' as const, hazard: 'Purple Oxidizing Titrant' },
  { id: 'mno2', name: 'Manganese Dioxide', formula: 'MnO₂', kind: 'solid' as const, hazard: 'Oxidizing Catalyst (Cl₂ w/ HCl)' },
  { id: 'conc_naoh', name: 'Sodium Hydroxide (40%)', formula: 'Conc. NaOH', kind: 'liquid' as const, hazard: 'Strong Caustic Alkali' },
  { id: 'nh4oh', name: 'Concentrated Ammonia Solution', formula: 'NH₄OH (conc)', kind: 'liquid' as const, hazard: 'Strong Ammonia Fumes' },
];

export const INDICATORS = [
  { id: 'phenolphthalein', name: 'Phenolphthalein', color: 'rgba(244, 114, 182, 0.8)', hint: 'Colorless in Acid · Vivid Pink in Alkali' },
  { id: 'methyl_orange', name: 'Methyl Orange', color: 'rgba(249, 115, 22, 0.85)', hint: 'Red in Acid (pH < 3.1) · Yellow in Alkali' },
  { id: 'blue_litmus', name: 'Blue Litmus Soln', color: 'rgba(37, 99, 235, 0.85)', hint: 'Turns Red in Acid · Stays Blue in Alkali' },
  { id: 'red_litmus', name: 'Red Litmus Soln', color: 'rgba(239, 68, 68, 0.85)', hint: 'Turns Blue in Alkali · Stays Red in Acid' },
];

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
    id: 'exp_carbonate',
    title: '1. Identification of Carbonate Radical (CO₃²⁻)',
    aim: 'Test solid sample for carbonate using dilute acid and confirm evolved gas with lime water.',
    requiredApparatus: ['Test Tube', 'Test Tube Holder', 'Pipette', 'Lime Water Beaker'],
    suggestedSalt: 'caco3',
    suggestedReagent: 'dil_hcl',
    expectedColor: 'rgba(241, 245, 249, 0.5)',
    precipitateSpec: 'White CaCO₃ suspended, then dissolves with effervescence',
    gasSpec: 'Brisk effervescence of CO₂ gas (turns lime water milky)',
    principle: 'CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂↑. CO₂ + Ca(OH)₂ → CaCO₃↓ (milky) + H₂O.',
  },
  {
    id: 'exp_sulfate',
    title: '2. Confirmation of Sulfate Radical (SO₄²⁻)',
    aim: 'Form a heavy white insoluble precipitate of barium sulfate upon adding BaCl₂.',
    requiredApparatus: ['Test Tube', 'Wash Bottle', 'Dropping Pipette'],
    suggestedSalt: 'cuso4',
    suggestedReagent: 'bacl2',
    expectedColor: 'rgba(56, 189, 248, 0.4)',
    precipitateSpec: 'Dense White Precipitate of BaSO₄ (insoluble in dil. HCl)',
    gasSpec: 'None',
    principle: 'SO₄²⁻ + Ba²⁺ → BaSO₄↓ (Dense white precipitate, insoluble in concentrated mineral acids).',
  },
  {
    id: 'exp_chloride',
    title: '3. Detection of Chloride Radical (Cl⁻)',
    aim: 'Reaction of chloride solution with silver nitrate yielding curdy white AgCl.',
    requiredApparatus: ['Test Tube', 'Wash Bottle', 'Dropping Pipette'],
    suggestedSalt: 'nacl',
    suggestedReagent: 'agno3',
    expectedColor: 'rgba(248, 250, 252, 0.6)',
    precipitateSpec: 'Curdy White Precipitate of AgCl (soluble in excess NH₄OH)',
    gasSpec: 'None',
    principle: 'Cl⁻ + Ag⁺ → AgCl↓ (Curdy white precipitate). AgCl + 2NH₄OH → [Ag(NH₃)₂]Cl + 2H₂O (complex dissolves).',
  },
  {
    id: 'exp_lead_iodide',
    title: '4. Golden Rain Test for Lead (Pb²⁺)',
    aim: 'Form glistening golden-yellow precipitate of lead(II) iodide using iodine/potassium iodide.',
    requiredApparatus: ['Test Tube', 'Bunsen Burner', 'Test Tube Holder'],
    suggestedSalt: 'pbno32',
    suggestedReagent: 'iodine',
    expectedColor: 'rgba(250, 204, 21, 0.85)',
    precipitateSpec: 'Golden Yellow Glistening Precipitate of PbI₂',
    gasSpec: 'None',
    principle: 'Pb²⁺ + 2I⁻ → PbI₂↓ (Golden yellow crystal precipitate that dissolves on boiling and recrystallizes).',
  },
  {
    id: 'exp_copper_complex',
    title: '5. Copper Tetrammine Complexation',
    aim: 'Observe pale blue Cu(OH)₂ forming first, then dissolving into intense deep royal azure blue [Cu(NH₃)₄]²⁺.',
    requiredApparatus: ['Test Tube', 'Dropping Pipette'],
    suggestedSalt: 'cuso4',
    suggestedReagent: 'nh4oh',
    expectedColor: 'rgba(30, 58, 138, 0.9)',
    precipitateSpec: 'Pale blue Cu(OH)₂ dissolves in excess NH₄OH',
    gasSpec: 'Slight ammonia vapor smell',
    principle: 'Cu²⁺ + 2NH₄OH → Cu(OH)₂↓ + 2NH₄⁺. Cu(OH)₂ + 4NH₃ → [Cu(NH₃)₄]²⁺ (Deep royal azure blue).',
  },
  {
    id: 'exp_ammonium_heat',
    title: '6. Sublimation of Ammonium Salt',
    aim: 'Dry heating of ammonium chloride producing dense white sublimed fumes and salt ring.',
    requiredApparatus: ['Test Tube', 'Test Tube Holder', 'Bunsen Burner'],
    suggestedSalt: 'nh4cl',
    suggestedReagent: '',
    expectedColor: 'rgba(226, 232, 240, 0.4)',
    precipitateSpec: 'White sublimed crystalline deposit on upper cooler test tube walls',
    gasSpec: 'Dense white fumes of NH₃ and HCl recombination',
    principle: 'NH₄Cl(s) ⇌ NH₃(g) + HCl(g). Thermal dissociation and reversible sublimation.',
  },
];

export interface TubeSlot {
  id: number;
  salt: SaltItem | null;
  waterMl: number; // 0 to 18
  reagents: string[];
  indicator: string | null;
  isHeating: boolean;
  burnerFlameType: 'blue' | 'yellow';
  sealed?: boolean;
  shaken?: boolean;
  customColor?: string;
  notes: string;
}

export function computeReaction(
  tube: TubeSlot,
  contribRules: ChemObservationRule[] = []
): {
  liquidColor: string;
  liquidVolumeMl: number;
  precipitate: string;
  precipitateColor: string;
  gas: string;
  smell: string;
  sound: string;
  observations: string[];
} {
  let liquidColor = 'rgba(186, 230, 253, 0.14)';
  let liquidVolumeMl = tube.waterMl + tube.reagents.length * 2.5;
  let precipitate = '';
  let precipitateColor = 'rgba(255, 255, 255, 0.9)';
  let gas = '';
  let smell = 'Odorless';
  let sound = 'Quiet';
  const observations: string[] = [];

  const hasSalt = tube.salt !== null;
  const hasWater = tube.waterMl > 0;
  const saltId = tube.salt?.id || '';

  if (hasSalt) {
    if (!hasWater && tube.reagents.length === 0) {
      observations.push(`Dry solid crystals of ${tube.salt?.name} inside test tube.`);
      liquidColor = 'rgba(255, 255, 255, 0.06)';
    } else if (tube.salt?.solubility === 'insoluble') {
      observations.push(
        tube.shaken
          ? `${tube.salt?.name} uniformly dispersed in suspension after shaking.`
          : `${tube.salt?.name} is insoluble; forms milky suspension.`
      );
      liquidColor = 'rgba(241, 245, 249, 0.72)';
      precipitate = `${tube.salt.formula} powder settles at bottom`;
    } else {
      liquidColor = tube.salt?.defaultColor || 'rgba(56, 189, 248, 0.35)';
      observations.push(
        `Dissolved ${tube.salt?.name} in aqueous medium${tube.shaken ? ' (thoroughly mixed)' : ''}.`
      );
    }
  } else if (hasWater && tube.reagents.length === 0 && !tube.indicator) {
    liquidColor = 'rgba(125, 211, 252, 0.42)';
    observations.push(`${tube.waterMl.toFixed(1)} mL clear distilled water (H₂O).`);
  }

  // Olfactory detection from volatile reagents
  if (tube.reagents.includes('acetic_acid')) {
    smell = 'Vinegar odor (CH₃COOH)';
  } else if (tube.reagents.includes('ethanol')) {
    smell = 'Sweet spirituous (Ethanol)';
  } else if (tube.reagents.includes('conc_hcl') || tube.reagents.includes('conc_hno3')) {
    smell = 'Pungent acidic fumes';
  } else if (tube.reagents.includes('nh4oh')) {
    smell = 'Sharp ammoniacal (NH₃)';
  }

  // Indicator color overrides
  if (tube.indicator) {
    const isAlkali =
      tube.reagents.includes('conc_naoh') ||
      tube.reagents.includes('dil_naoh') ||
      tube.reagents.includes('nh4oh') ||
      tube.reagents.includes('dil_nh4oh') ||
      saltId === 'c15';
    const isAcid =
      tube.reagents.includes('dil_hcl') ||
      tube.reagents.includes('dil_h2so4') ||
      tube.reagents.includes('dil_hno3') ||
      tube.reagents.includes('conc_hcl') ||
      tube.reagents.includes('conc_h2so4') ||
      tube.reagents.includes('conc_hno3') ||
      saltId === 'c14';

    if (tube.indicator === 'phenolphthalein') {
      if (isAlkali) {
        liquidColor = 'rgba(219, 39, 119, 0.85)';
        observations.push('Phenolphthalein gives intense magenta-pink in alkaline medium.');
      } else {
        liquidColor = 'rgba(241, 245, 249, 0.3)';
        observations.push('Phenolphthalein is colorless in acidic/neutral solution.');
      }
    } else if (tube.indicator === 'methyl_orange') {
      if (isAcid) {
        liquidColor = 'rgba(239, 68, 68, 0.85)';
        observations.push('Methyl orange turns crimson red in acidic solution.');
      } else {
        liquidColor = 'rgba(250, 204, 21, 0.85)';
        observations.push('Methyl orange remains yellow in neutral or alkaline solution.');
      }
    } else if (tube.indicator === 'blue_litmus') {
      if (isAcid || saltId === 'nh4cl') {
        liquidColor = 'rgba(239, 68, 68, 0.85)';
        observations.push('Blue litmus turns red confirming acidic hydronium ions.');
      } else {
        liquidColor = 'rgba(37, 99, 235, 0.85)';
        observations.push('Blue litmus solution remains blue.');
      }
    } else if (tube.indicator === 'red_litmus') {
      if (isAlkali) {
        liquidColor = 'rgba(37, 99, 235, 0.85)';
        observations.push('Red litmus turns blue confirming presence of hydroxide (OH⁻) ions.');
      } else {
        liquidColor = 'rgba(239, 68, 68, 0.85)';
        observations.push('Red litmus solution remains red.');
      }
    }
  }

  // Specific chemical reactions
  if ((saltId === 'caco3' || saltId === 'c12' || tube.reagents.includes('na2co3_reagent') || tube.reagents.includes('nh4_2co3')) && (tube.reagents.includes('dil_hcl') || tube.reagents.includes('dil_h2so4') || tube.reagents.includes('dil_hno3'))) {
    gas = 'CO₂ Gas Effervescence (Brisk Bubbling)';
    sound = 'Brisk effervescence fizz';
    observations.push('Brisk effervescence of colorless, odorless CO₂ gas: CO₃²⁻ + 2H⁺ → H₂O + CO₂↑.');
    if (tube.reagents.includes('lime_water')) {
      observations.push('Lime water turns milky due to insoluble calcium carbonate formation.');
    }
  }

  if ((saltId === 'cuso4' || saltId === 'feso4' || saltId === 'znso4' || saltId === 'c11') && tube.reagents.includes('bacl2')) {
    precipitate = 'Dense White Precipitate (BaSO₄)';
    precipitateColor = 'rgba(255, 255, 255, 0.96)';
    observations.push('Heavy white precipitate of BaSO₄ formed: SO₄²⁻ + Ba²⁺ → BaSO₄↓ (insoluble in dil. HCl/HNO₃).');
  }

  if ((saltId === 'nacl' || saltId === 'nh4cl' || saltId === 'c10') && tube.reagents.includes('agno3')) {
    if (tube.reagents.includes('nh4oh') || tube.reagents.includes('dil_nh4oh')) {
      precipitate = '';
      liquidColor = 'rgba(226, 232, 240, 0.38)';
      observations.push('Curdy white AgCl precipitate completely dissolves in excess NH₄OH forming [Ag(NH₃)₂]⁺.');
    } else {
      precipitate = 'Curdy White Precipitate (AgCl)';
      precipitateColor = 'rgba(250, 250, 250, 0.98)';
      observations.push('Curdy white precipitate of AgCl formed: Cl⁻ + Ag⁺ → AgCl↓ (soluble in NH₄OH).');
    }
  }

  if ((saltId === 'pbno32' || saltId === 'c13') && (tube.reagents.includes('iodine') || tube.reagents.includes('ki_reagent'))) {
    precipitate = 'Golden Yellow Precipitate (PbI₂)';
    precipitateColor = 'rgba(234, 179, 8, 0.95)';
    observations.push('Golden yellow glistening precipitate of Lead(II) Iodide: Pb²⁺ + 2I⁻ → PbI₂↓.');
  }

  if ((saltId === 'pbno32' || saltId === 'c13') && tube.reagents.includes('k2cro4')) {
    precipitate = 'Bright Yellow Precipitate (PbCrO₄)';
    precipitateColor = 'rgba(250, 204, 21, 0.96)';
    observations.push('Yellow precipitate of Lead(II) Chromate: Pb²⁺ + CrO₄²⁻ → PbCrO₄↓ (soluble in NaOH).');
  }

  if (tube.reagents.includes('kmno4')) {
    if (saltId === 'feso4') {
      liquidColor = 'rgba(254, 243, 199, 0.55)';
      observations.push('Fe²⁺ decolorizes violet KMnO₄ in acidic medium while oxidizing to pale yellow Fe³⁺.');
    } else {
      liquidColor = 'rgba(147, 51, 234, 0.85)';
      observations.push('Deep permanganate violet solution (MnO₄⁻ oxidizer).');
    }
  }

  if (tube.reagents.includes('fecl3')) {
    if (tube.reagents.includes('acetic_acid')) {
      liquidColor = 'rgba(185, 28, 28, 0.86)';
      observations.push('Deep blood-red coloration due to ferric acetate complex.');
    } else if (tube.reagents.includes('dil_naoh') || tube.reagents.includes('nh4oh') || tube.reagents.includes('dil_nh4oh')) {
      precipitate = 'Reddish-Brown Hydroxide Precipitate (Fe(OH)₃)';
      precipitateColor = 'rgba(180, 83, 9, 0.92)';
      observations.push('Reddish-brown gelatinous precipitate of Fe(OH)₃.');
    }
  }

  if ((saltId === 'nh4cl' || tube.reagents.includes('nh4cl_reagent')) && (tube.reagents.includes('conc_naoh') || tube.reagents.includes('dil_naoh')) && tube.reagents.includes('nesslers')) {
    precipitate = "Reddish-Brown Iodide Complex (Nessler's Test)";
    precipitateColor = 'rgba(153, 27, 27, 0.95)';
    observations.push("Confirmed NH₄⁺: reddish-brown precipitate of Millon's base iodide with Nessler's reagent (K₂HgI₄).");
  }

  if (tube.reagents.includes('mno2') && (tube.reagents.includes('conc_hcl') || tube.reagents.includes('dil_hcl'))) {
    gas = 'Greenish-Yellow Chlorine Gas (Cl₂)';
    smell = 'Pungent bleaching Cl₂ odor';
    observations.push('MnO₂ oxidizes HCl to liberate greenish-yellow Cl₂ gas.');
  }

  if (saltId === 'cuso4' || saltId === 'c11') {
    if (tube.reagents.includes('nh4oh') || tube.reagents.includes('dil_nh4oh')) {
      liquidColor = 'rgba(30, 58, 138, 0.9)';
      smell = 'Ammoniacal complex vapors';
      observations.push('Deep royal azure blue solution formed: [Cu(NH₃)₄]²⁺ complex.');
    } else if (tube.reagents.includes('conc_naoh') || tube.reagents.includes('dil_naoh')) {
      precipitate = 'Light Blue Gelatinous Precipitate (Cu(OH)₂)';
      precipitateColor = 'rgba(56, 189, 248, 0.85)';
      observations.push('Pale blue gelatinous precipitate of Copper(II) hydroxide Cu(OH)₂.');
    }
  }

  if (tube.isHeating) {
    sound = gas ? 'Brisk boil & fizz' : 'Gentle thermal simmer';
    observations.push(
      `Bunsen burner heating active (${tube.burnerFlameType === 'blue' ? 'Non-luminous Oxidizing' : 'Luminous'} flame).`
    );
    if (saltId === 'nh4cl') {
      gas = 'NH₃ + HCl Sublimation Vapor';
      smell = 'Sharp choking NH₃ / HCl';
      observations.push('Ammonium chloride decomposes and sublimes into white smoke: NH₄Cl(s) ⇌ NH₃(g) + HCl(g).');
    }
    if (tube.reagents.includes('conc_h2so4')) {
      gas = 'Choking Acidic SO₂/SO₃ Fumes';
      smell = 'Suffocating burnt sulfur';
      observations.push('Dense pungent acid fumes evolved upon strong boiling with conc. H₂SO₄.');
    }
    if (tube.reagents.includes('acetic_acid') && tube.reagents.includes('ethanol')) {
      smell = 'Fruity ethyl acetate aroma';
      observations.push('Warm esterification yields pleasant fruity smell of ethyl acetate.');
    }
  }

  if (tube.sealed && (gas || tube.isHeating)) {
    observations.push('Stopper seal active: evolved vapor pressure contained inside tube.');
    if (tube.isHeating) {
      sound = 'Pressurized rumble (unseal!)';
    }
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

  return { liquidColor, liquidVolumeMl, precipitate, precipitateColor, gas, smell, sound, observations };
}

export const CHEMISTRY_APPARATUS_PRESETS = [
  {
    id: 'copper_complex',
    name: '1. Copper Tetrammine Complexation',
    signature: 'workbench.testTubeStand.mountTube(1); workbench.addSalt("cuso4"); workbench.dispenseWater(8); workbench.addReagent("nh4oh");',
    desc: 'Forms pale blue Cu(OH)₂ precipitate which dissolves in excess NH₄OH into intense deep royal azure blue [Cu(NH₃)₄]²⁺ complex.',
    reaction: 'CuSO₄ + 4NH₄OH → [Cu(NH₃)₄]SO₄ + 4H₂O',
    payload: {
      apparatus: 'workbench.testTubeStand',
      action: 'mount_tube',
      slotId: 1,
      waterMl: 8,
      addSalt: 'cuso4',
      addReagents: ['nh4oh'],
      burner: { heating: false, flame: 'blue' },
    },
  },
  {
    id: 'golden_rain',
    name: '2. Lead Iodide Golden Rain Test',
    signature: 'workbench.takeEmptyTube(); workbench.addSalt("pbno32"); workbench.dispenseWater(8); workbench.addReagent("iodine"); workbench.bunsenBurner.setHeating(true);',
    desc: 'Reaction between Pb(NO₃)₂ and iodide forms glistening golden yellow PbI₂ crystals that dissolve on boiling and recrystallize.',
    reaction: 'Pb(NO₃)₂ + 2KI → PbI₂↓ (Golden Yellow) + 2KNO₃',
    payload: {
      apparatus: 'workbench',
      action: 'take_empty',
      waterMl: 8,
      addSalt: 'pbno32',
      addReagents: ['iodine'],
      burner: { heating: true, flame: 'blue' },
    },
  },
  {
    id: 'carbonate_effervescence',
    name: '3. Carbonate Radical & Effervescence',
    signature: 'workbench.takeEmptyTube(); workbench.addSalt("caco3"); workbench.dispenseWater(5); workbench.addReagent("dil_hcl");',
    desc: 'Calcium carbonate effervesces briskly releasing carbon dioxide gas which turns lime water milky.',
    reaction: 'CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂↑',
    payload: {
      apparatus: 'workbench',
      action: 'take_empty',
      waterMl: 5,
      addSalt: 'caco3',
      addReagents: ['dil_hcl'],
      burner: { heating: false, flame: 'blue' },
    },
  },
  {
    id: 'sulfate_test',
    name: '4. Sulfate Radical Insoluble Precipitate',
    signature: 'workbench.takeEmptyTube(); workbench.addSalt("cuso4"); workbench.dispenseWater(6); workbench.addReagent("bacl2");',
    desc: 'Barium chloride forms dense white barium sulfate precipitate insoluble in concentrated mineral acids.',
    reaction: 'CuSO₄ + BaCl₂ → BaSO₄↓ (White Dense) + CuCl₂',
    payload: {
      apparatus: 'workbench',
      action: 'take_empty',
      waterMl: 6,
      addSalt: 'cuso4',
      addReagents: ['bacl2'],
      burner: { heating: false, flame: 'blue' },
    },
  },
  {
    id: 'chloride_test',
    name: '5. Silver Chloride Curdy Precipitate',
    signature: 'workbench.takeEmptyTube(); workbench.addSalt("nacl"); workbench.dispenseWater(6); workbench.addReagent("agno3"); workbench.addReagent("nh4oh");',
    desc: 'Addition of AgNO₃ yields curdy white AgCl precipitate which dissolves in dilute ammonium hydroxide.',
    reaction: 'NaCl + AgNO₃ → AgCl↓ + NaNO₃; AgCl + 2NH₄OH → [Ag(NH₃)₂]Cl + 2H₂O',
    payload: {
      apparatus: 'workbench',
      action: 'take_empty',
      waterMl: 6,
      addSalt: 'nacl',
      addReagents: ['agno3', 'nh4oh'],
      burner: { heating: false, flame: 'blue' },
    },
  },
  {
    id: 'ammonium_sublimation',
    name: '6. Ammonium Salt Dry Heating Sublimation',
    signature: 'workbench.takeEmptyTube(); workbench.addSalt("nh4cl"); workbench.dispenseWater(0); workbench.bunsenBurner.setHeating(true);',
    desc: 'Dry heating of ammonium chloride causes reversible thermal decomposition and crystalline sublimation ring.',
    reaction: 'NH₄Cl(s) ⇌ NH₃(g) + HCl(g) (White Sublimation Ring)',
    payload: {
      apparatus: 'workbench',
      action: 'take_empty',
      waterMl: 0,
      addSalt: 'nh4cl',
      addReagents: [],
      burner: { heating: true, flame: 'blue' },
    },
  },
  {
    id: 'titration_run',
    name: '7. Acid-Base Neutralization Titration',
    signature: 'workbench.titrationApparatus.setBurette({ volumeMl: 18.5, stopcock: true }); workbench.addIndicator("phenolphthalein");',
    desc: 'Dispenses NaOH from burette into conical flask acid until persistent pink endpoint appears.',
    reaction: 'HCl + NaOH → NaCl + H₂O (Phenolphthalein colorless → magenta)',
    payload: {
      apparatus: 'workbench.titrationApparatus',
      action: 'titrate',
      titration: {
        buretteVolumeMl: 18.5,
        stopcockOpen: false,
        indicator: 'phenolphthalein',
      },
    },
  },
  {
    id: 'custom_contributor',
    name: '8. Contributor Custom Color & Reaction Override',
    signature: 'workbench.customReaction.override({ customColor: "#ec4899", precipitate: "Crystalline Rose Salt", pptColor: "#f43f5e" });',
    desc: 'Allows contributors to pick bespoke RGB/HEX solution tint, custom precipitate layer, and evolved gas type.',
    reaction: 'Custom Synthetic Formulation (Color Picker & Spectrophotometry)',
    payload: {
      apparatus: 'workbench.customReaction',
      action: 'custom_override',
      customAppearance: {
        customColor: '#ec4899',
        precipitate: 'Rose Crystalline Precipitate',
        pptColor: '#f43f5e',
        gas: 'Effervescent Vapor',
      },
    },
  },
];

// ============================================================================
// Renovated v1.14 Types, Apparatus Catalog, Stations & Helpers
// ============================================================================

type StationCode = 'WS' | 'SS' | 'TS' | 'TL' | 'AP' | 'BN' | 'SK' | 'PT' | 'IN';
type HandSide = 'LHS' | 'RHS';
type PegDryness = 'DRY' | 'WET';

interface InventorySlotItem {
  id: string;
  kind: 'apparatus' | 'reagent';
  name: string;
  shortCode: string;
  apparatusType?:
    | 'pipette'
    | 'burette'
    | 'funnel'
    | 'clamp_stand'
    | 'beaker'
    | 'watch_glass'
    | 'conical_flask'
    | 'tube_holder';
}

const APPARATUS_TOOLKIT_CATALOG: InventorySlotItem[] = [
  { id: 'pipette', kind: 'apparatus', name: 'Volumetric Pipette (20 mL)', shortCode: 'Pipette (20 mL)', apparatusType: 'pipette' },
  { id: 'burette', kind: 'apparatus', name: 'Graduated Burette (100 mL)', shortCode: 'Burette (100 mL)', apparatusType: 'burette' },
  { id: 'funnel', kind: 'apparatus', name: 'Glass Filtration Funnel', shortCode: 'Filtration Funnel', apparatusType: 'funnel' },
  { id: 'clamp_stand', kind: 'apparatus', name: 'Retort Clamp & Stand', shortCode: 'Clamp & Stand', apparatusType: 'clamp_stand' },
  { id: 'beaker', kind: 'apparatus', name: 'Borosilicate Beaker (250 mL)', shortCode: 'Beaker (250 mL)', apparatusType: 'beaker' },
  { id: 'watch_glass', kind: 'apparatus', name: 'Watch Glass Dish', shortCode: 'Watch Glass', apparatusType: 'watch_glass' },
  { id: 'conical_flask', kind: 'apparatus', name: 'Erlenmeyer Conical Flask', shortCode: 'Conical Flask', apparatusType: 'conical_flask' },
  { id: 'tube_holder', kind: 'apparatus', name: 'Wooden Test-Tube Holder', shortCode: 'Tube Holder', apparatusType: 'tube_holder' },
];

type PtMode = 'pipette' | 'burette';
type VesselKind = 'none' | 'beaker' | 'conical_flask';

interface PtVesselState {
  kind: VesselKind;
  reagentId: string; // '' | 'water' | reagent id
  reagentLabel: string;
  volumeMl: number;
  indicatorId: string | null;
  shaken: boolean;
}

const MAX_INVENTORY_SLOTS = 8;

interface UprightSlot {
  slotNo: number; // 1..5
  tube: TubeSlot | null;
}

interface InvertedPegSlot {
  pegNo: number; // 1..5
  hasTube: boolean;
  dryness: PegDryness;
}

interface PersistedChemLabState {
  uprightSlots: UprightSlot[];
  invertedPegs: InvertedPegSlot[];
  lhsTube: TubeSlot | null;
  rhsTube: TubeSlot | null;
  activeHand: HandSide;
  lhsSourceSlot: number | null;
  rhsSourceSlot: number | null;
  inventory: InventorySlotItem[];
  buretteVolumeMl: number;
  flaskAcidVolumeMl: number;
  titrationIndicator: string;
  pipetteDrawMl: number;
  pipetteReagentId: string;
  notebookText: string;
  burnerFlameType: 'blue' | 'yellow';
  divideCount: number;
}

const DEFAULT_UPRIGHT_SLOTS = (): UprightSlot[] => [
  {
    slotNo: 1,
    tube: {
      id: 1,
      salt: KNOWN_SALTS[1],
      waterMl: 6,
      reagents: ['nh4oh'],
      indicator: null,
      isHeating: false,
      burnerFlameType: 'blue',
      notes: 'CuSO4 + excess NH4OH complex',
    },
  },
  {
    slotNo: 2,
    tube: {
      id: 2,
      salt: UNKNOWN_SALTS[0],
      waterMl: 5,
      reagents: [],
      indicator: null,
      isHeating: false,
      burnerFlameType: 'blue',
      notes: 'Unknown sachet C-10 aqueous',
    },
  },
  {
    slotNo: 3,
    tube: {
      id: 3,
      salt: KNOWN_SALTS[4],
      waterMl: 5,
      reagents: ['dil_hcl'],
      indicator: null,
      isHeating: false,
      burnerFlameType: 'blue',
      notes: 'CaCO3 + dil. HCl effervescence',
    },
  },
  { slotNo: 4, tube: null },
  { slotNo: 5, tube: null },
];

const DEFAULT_INVERTED_PEGS = (): InvertedPegSlot[] => [
  { pegNo: 1, hasTube: true, dryness: 'DRY' },
  { pegNo: 2, hasTube: true, dryness: 'WET' },
  { pegNo: 3, hasTube: true, dryness: 'WET' },
  { pegNo: 4, hasTube: true, dryness: 'DRY' },
  { pegNo: 5, hasTube: true, dryness: 'WET' },
];

const DEFAULT_INVENTORY = (): InventorySlotItem[] => [
  APPARATUS_TOOLKIT_CATALOG[0], // Pipette
  APPARATUS_TOOLKIT_CATALOG[1], // Burette
  APPARATUS_TOOLKIT_CATALOG[2], // Funnel
  APPARATUS_TOOLKIT_CATALOG[3], // Clamp Stand
  APPARATUS_TOOLKIT_CATALOG[4], // Beaker
  APPARATUS_TOOLKIT_CATALOG[5], // Watch Glass
  APPARATUS_TOOLKIT_CATALOG[6], // Conical Flask
  APPARATUS_TOOLKIT_CATALOG[7], // Test-Tube Holder
];

function createFreshEmptyTube(): TubeSlot {
  return {
    id: Date.now() + Math.floor(Math.random() * 1000),
    salt: null,
    waterMl: 0,
    reagents: [],
    indicator: null,
    isHeating: false,
    burnerFlameType: 'blue',
    sealed: false,
    shaken: false,
    notes: '',
  };
}

function defaultPersistedChemState(): PersistedChemLabState {
  return {
    uprightSlots: DEFAULT_UPRIGHT_SLOTS(),
    invertedPegs: DEFAULT_INVERTED_PEGS(),
    lhsTube: {
      id: 101,
      salt: KNOWN_SALTS[3],
      waterMl: 6,
      reagents: ['iodine'],
      indicator: null,
      isHeating: false,
      burnerFlameType: 'blue',
      sealed: false,
      shaken: false,
      notes: 'Golden Rain sample in LHS',
    },
    rhsTube: null,
    activeHand: 'LHS',
    lhsSourceSlot: null,
    rhsSourceSlot: null,
    inventory: DEFAULT_INVENTORY(),
    buretteVolumeMl: 22.4,
    flaskAcidVolumeMl: 20.0,
    titrationIndicator: 'phenolphthalein',
    pipetteDrawMl: 2.0,
    pipetteReagentId: 'dil_hcl',
    notebookText:
      'v1.14 Practical Observation Log\n- Tube #1: Deep royal azure blue [Cu(NH3)4]2+ complex.\n- LHS Clamp: Pb(NO3)2 + I2 -> Golden Yellow PbI2 crystals.\n',
    burnerFlameType: 'blue',
    divideCount: 2,
  };
}

function readLocalChemState(storageKey: string): PersistedChemLabState | null {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedChemLabState>;
    if (!Array.isArray(parsed.uprightSlots) || !Array.isArray(parsed.invertedPegs)) {
      return null;
    }
    const base = defaultPersistedChemState();
    return {
      ...base,
      ...parsed,
      uprightSlots: parsed.uprightSlots.slice(0, 5),
      invertedPegs: parsed.invertedPegs.slice(0, 5),
      inventory: Array.isArray(parsed.inventory)
        ? parsed.inventory.slice(0, MAX_INVENTORY_SLOTS)
        : base.inventory,
    };
  } catch {
    return null;
  }
}

interface ChemSessionEntry {
  id: string;
  title: string;
  updatedAt: string;
  snapshot: PersistedChemLabState;
}

function loadChemSessions(userKey: string): ChemSessionEntry[] {
  try {
    const raw = localStorage.getItem(`asan_chem_sessions_v1_${userKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// ============================================================================
// Crisp SVG Illustrations matching Sketch AP Visual Grid
// ============================================================================
const ApparatusSvg: React.FC<{
  type?: InventorySlotItem['apparatusType'];
  kind: InventorySlotItem['kind'];
  className?: string;
}> = ({ type, kind, className = 'h-12 w-10' }) => {
  if (kind === 'reagent') {
    return (
      <svg viewBox="0 0 48 64" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <rect x="17" y="6" width="14" height="7" rx="1.5" />
        <path d="M18 13V19L12 25V54A3 3 0 0 0 15 57H33A3 3 0 0 0 36 54V25L30 19V13" />
        <rect x="16" y="31" width="16" height="14" rx="1" strokeDasharray="3 2" />
      </svg>
    );
  }
  switch (type) {
    case 'pipette':
      return (
        <svg viewBox="0 0 48 64" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 4V11" />
          <path d="M19 11H29V15H19Z" />
          <path d="M21 15V22C17 25 17 37 21 40V52L24 61L27 52V40C31 37 31 25 27 22V15" />
          <line x1="20" y1="31" x2="28" y2="31" strokeOpacity="0.6" />
        </svg>
      );
    case 'burette':
      return (
        <svg viewBox="0 0 48 64" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 7H30" />
          <path d="M19 7V46L24 59L29 46V7" />
          <line x1="19" y1="15" x2="24" y2="15" />
          <line x1="19" y1="22" x2="23" y2="22" />
          <line x1="19" y1="29" x2="24" y2="29" />
          <line x1="19" y1="36" x2="23" y2="36" />
          <rect x="26" y="42" width="8" height="4" rx="1" />
          <line x1="30" y1="39" x2="30" y2="49" />
        </svg>
      );
    case 'funnel':
      return (
        <svg viewBox="0 0 48 64" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 12H38L27 33V56L21 53V33L10 12Z" />
          <ellipse cx="24" cy="12" rx="14" ry="2.2" />
        </svg>
      );
    case 'clamp_stand':
      return (
        <svg viewBox="0 0 48 64" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <line x1="12" y1="56" x2="24" y2="56" />
          <path d="M15 56V14H34V22" />
          <path d="M29 22H39L36 33H32L29 22Z" />
        </svg>
      );
    case 'beaker':
      return (
        <svg viewBox="0 0 48 64" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 13L13 18V51C13 54 35 54 35 51V18L37 13" />
          <ellipse cx="24" cy="15" rx="11" ry="2.5" />
          <line x1="29" y1="24" x2="35" y2="24" />
          <line x1="31" y1="31" x2="35" y2="31" />
          <line x1="29" y1="38" x2="35" y2="38" />
          <line x1="31" y1="45" x2="35" y2="45" />
        </svg>
      );
    case 'watch_glass':
      return (
        <svg viewBox="0 0 48 64" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="24" cy="34" r="14" />
          <path d="M24 34L35 26" strokeOpacity="0.65" />
        </svg>
      );
    case 'conical_flask':
      return (
        <svg viewBox="0 0 48 64" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 10H29" />
          <path d="M20 10V23L10 49C9.5 52 12 54 15 54H33C36 54 38.5 52 38 49L28 23V10" />
          <line x1="15" y1="42" x2="33" y2="42" strokeOpacity="0.45" />
        </svg>
      );
    case 'tube_holder':
    default:
      return (
        <svg viewBox="0 0 64 40" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="6" y="16" width="28" height="8" rx="4" />
          <line x1="34" y1="19" x2="50" y2="19" />
          <line x1="34" y1="21" x2="50" y2="21" />
          <path d="M56 14C51 14 50 18 50 20C50 22 51 26 56 26" />
        </svg>
      );
  }
};

// ============================================================================
// Reusable Resizable & Draggable Floating Tool Window (Calculator / Timer)
// ============================================================================
interface FloatingToolWindowProps {
  title: string;
  icon: React.ReactNode;
  initialPos: { x: number; y: number };
  initialSize: { w: number; h: number };
  minSize: { w: number; h: number };
  maxSize: { w: number; h: number };
  onClose: () => void;
  children: React.ReactNode;
}

const FloatingToolWindow: React.FC<FloatingToolWindowProps> = ({
  title,
  icon,
  initialPos,
  initialSize,
  minSize,
  maxSize,
  onClose,
  children,
}) => {
  const [pos, setPos] = useState(initialPos);
  const [size, setSize] = useState(initialSize);
  const [minimized, setMinimized] = useState(false);

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...pos };

    const onMove = (ev: PointerEvent) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setPos({
        x: Math.max(8, Math.min(vw - 180, orig.x + (ev.clientX - startX))),
        y: Math.max(8, Math.min(vh - 64, orig.y + (ev.clientY - startY))),
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...size };

    const onMove = (ev: PointerEvent) => {
      setSize({
        w: Math.max(minSize.w, Math.min(maxSize.w, orig.w + (ev.clientX - startX))),
        h: Math.max(minSize.h, Math.min(maxSize.h, orig.h + (ev.clientY - startY))),
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  return (
    <div
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        width: `${size.w}px`,
        height: minimized ? 'auto' : `${size.h}px`,
      }}
      className="fixed z-[65] flex flex-col rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
    >
      <div
        onPointerDown={startDrag}
        className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 cursor-move select-none"
      >
        <div className="flex items-center gap-2 min-w-0 text-xs font-semibold text-slate-800 dark:text-slate-100">
          {icon}
          <span className="truncate font-mono">{title}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setMinimized((m) => !m)}
            title={minimized ? 'Restore window' : 'Minimize window'}
            className="rounded p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
          >
            {minimized ? <Maximize2 className="h-3.5 w-3.5" /> : <Minimize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close popup"
            className="rounded p-1 text-slate-500 hover:bg-rose-100 dark:hover:bg-rose-950/60 hover:text-rose-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {!minimized && (
        <div className="relative flex-1 min-h-0 overflow-auto p-2.5 bg-slate-50 dark:bg-slate-950/70">
          {children}
          <div
            onPointerDown={startResize}
            title="Drag corner to resize popup"
            className="sticky bottom-0 left-full ml-auto -mr-1 -mb-1 flex h-5 w-5 cursor-nwse-resize items-end justify-end p-0.5 text-slate-400 hover:text-blue-600 dark:hover:text-cyan-400"
          >
            <GripHorizontal className="h-3.5 w-3.5 -rotate-45" />
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Main Chemistry Lab Workbench v1.14
// ============================================================================
export const ChemistryLabView: React.FC = () => {
  const { dbUser, isGuest } = useAuth();
  const userKey = isGuest ? 'guest' : dbUser?.uid || 'guest';
  const storageKey = `asan_chem_lab_v1_${userKey}`;
  const { subViewByApp, setAppSubView } = useSuperNav();

  // Top Studio View Section ('home' | 'bench' | 'docs')
  const [chemSection, setChemSection] = useState<'home' | 'bench' | 'docs'>(() => {
    const sv = subViewByApp['chemistry-lab'];
    if (sv === 'docs') return 'docs';
    if (!sv || sv === 'home') return 'home';
    return 'bench';
  });

  // Left-Rail Station Navigation (WS, SS, TS, TL, AP, BN, SK, PT, IN)
  const [station, setStation] = useState<StationCode>('WS');
  // Aux secondary modal/drawer views (Question Paper / Experiments / Code Blocks / Notebook / Customizer)
  const [modalMode, setModalMode] = useState<
    null | 'notebook' | 'question_paper' | 'codeblocks' | 'contributor_fx'
  >(null);

  const [savedChemSessions, setSavedChemSessions] = useState<ChemSessionEntry[]>(() => {
    const hydrated = getHydratedWorkspaceState<ChemSessionEntry[]>(userKey, 'chem_sessions');
    return Array.isArray(hydrated) ? hydrated : loadChemSessions(userKey);
  });

  const initialState = useMemo(
    () => readLocalChemState(storageKey) || defaultPersistedChemState(),
    [storageKey]
  );

  const [uprightSlots, setUprightSlots] = useState<UprightSlot[]>(initialState.uprightSlots);
  const [invertedPegs, setInvertedPegs] = useState<InvertedPegSlot[]>(initialState.invertedPegs);
  const [lhsTube, setLhsTube] = useState<TubeSlot | null>(initialState.lhsTube);
  const [rhsTube, setRhsTube] = useState<TubeSlot | null>(initialState.rhsTube);
  const [activeHand, setActiveHand] = useState<HandSide>(initialState.activeHand);
  const [lhsSourceSlot, setLhsSourceSlot] = useState<number | null>(initialState.lhsSourceSlot);
  const [rhsSourceSlot, setRhsSourceSlot] = useState<number | null>(initialState.rhsSourceSlot);
  const [inventory, setInventory] = useState<InventorySlotItem[]>(initialState.inventory);
  const [selectedInventoryId, setSelectedInventoryId] = useState<string | null>(
    initialState.inventory[0]?.id || null
  );

  // Titration / 20 mL Pipette & 100 mL Burette workflow state
  const [ptTab, setPtTab] = useState<PtMode>('pipette');
  const [buretteVolumeMl, setBuretteVolumeMl] = useState<number>(initialState.buretteVolumeMl);
  const [buretteValveDeg, setBuretteValveDeg] = useState<number>(0); // 0 = closed, up to 90 deg capped flow
  const [buretteReagentId, setBuretteReagentId] = useState<string>('dil_naoh');
  const [buretteVessel, setBuretteVessel] = useState<PtVesselState>({
    kind: 'conical_flask',
    reagentId: 'dil_hcl',
    reagentLabel: 'Dilute HCl (Analyte)',
    volumeMl: 20.0,
    indicatorId: 'phenolphthalein',
    shaken: false,
  });
  const [buretteVesselMenuOpen, setBuretteVesselMenuOpen] = useState(false);

  const [flaskAcidVolumeMl, setFlaskAcidVolumeMl] = useState<number>(initialState.flaskAcidVolumeMl);
  const [titrationIndicator, setTitrationIndicator] = useState<string>(initialState.titrationIndicator);
  const [buretteStopcockOpen, setBuretteStopcockOpen] = useState<boolean>(false);
  const [pipetteDrawMl, setPipetteDrawMl] = useState<number>(initialState.pipetteDrawMl);
  const [pipetteReagentId, setPipetteReagentId] = useState<string>(initialState.pipetteReagentId);
  const [pipetteHeld, setPipetteHeld] = useState<boolean>(false);
  const [pipetteVessel, setPipetteVessel] = useState<PtVesselState>({
    kind: 'beaker',
    reagentId: 'dil_hcl',
    reagentLabel: 'Dilute HCl (0.1 M)',
    volumeMl: 60.0,
    indicatorId: null,
    shaken: false,
  });
  const [pipetteVesselMenuOpen, setPipetteVesselMenuOpen] = useState(false);
  const [ptShakeAnim, setPtShakeAnim] = useState(false);

  // Divided Students' Shelf & Teachers' Shelf selection + refill levels + Drop Wise hold timer
  const [selectedShelfItem, setSelectedShelfItem] = useState<{
    source: 'student' | 'teacher' | 'salt';
    id: string;
    label: string;
    kind: 'liquid' | 'solid' | 'wash';
  }>({ source: 'student', id: 'dil_hcl', label: 'Dilute HCl', kind: 'liquid' });
  const [shelfFillPct, setShelfFillPct] = useState<Record<string, number>>({});
  const dropHoldTimerRef = useRef<number | null>(null);
  const pipettePressTimerRef = useRef<number | null>(null);

  const [notebookText, setNotebookText] = useState<string>(initialState.notebookText);
  const [burnerFlameType, setBurnerFlameType] = useState<'blue' | 'yellow'>(
    initialState.burnerFlameType
  );
  const [divideCount, setDivideCount] = useState<number>(initialState.divideCount || 2);

  // Floating popups from Apparatus Toolkit (Casio fx-82MS + Timer)
  const [calcPopupOpen, setCalcPopupOpen] = useState(false);
  const [timerPopupOpen, setTimerPopupOpen] = useState(false);

  // Lab Timer Popup State
  const [timerMode, setTimerMode] = useState<'stopwatch' | 'countdown'>('stopwatch');
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerElapsedMs, setTimerElapsedMs] = useState(0);
  const [countdownTargetMs, setCountdownTargetMs] = useState(120_000);

  // Sound & Animation Feedback
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [shakingActive, setShakingActive] = useState(false);
  const [benchNotice, setBenchNotice] = useState<string>(
    'Workspace Ready — Select any station in the full-form left navigation or right action matrix.'
  );
  const [sourceChoiceForPour, setSourceChoiceForPour] = useState<string>('water');
  const [pourAnim, setPourAnim] = useState<{
    active: boolean;
    color: string;
    label: string;
  }>({ active: false, color: 'rgba(125,211,252,0.6)', label: '' });

  // Contributor Rules + Code Blocks
  const [contribChemRules, setContribChemRules] = useState<ChemObservationRule[]>([]);
  const [chemistryBlocks, setChemistryBlocks] = useState<LabBlockNode[]>(INITIAL_CHEMISTRY_BLOCKS);
  const [chemistryCodeScript, setChemistryCodeScript] = useState<string>(() =>
    JSON.stringify(CHEMISTRY_APPARATUS_PRESETS[0].payload, null, 2)
  );
  const [chemistryCodeStatus, setChemistryCodeStatus] = useState<string | null>(null);
  const [contributorCustomColor, setContributorCustomColor] = useState<string>('#38bdf8');
  const [contributorPptName, setContributorPptName] = useState<string>('Dense White Precipitate');
  const [contributorPptColor, setContributorPptColor] = useState<string>('#ffffff');
  const [contributorGasType, setContributorGasType] = useState<string>('Brisk Effervescence');

  const hydratingRef = useRef(false);
  const pourTimeoutRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Conditional Pipette & Burette visibility: shown when pipette OR burette is in Apparatus Inventory
  const hasPipetteOrBurette = useMemo(
    () =>
      inventory.some(
        (item) => item.apparatusType === 'pipette' || item.apparatusType === 'burette'
      ),
    [inventory]
  );

  // Auto-hide Pipette & Burette station if both pipette and burette are dropped from Apparatus Inventory
  useEffect(() => {
    if (station === 'PT' && !hasPipetteOrBurette) {
      setStation('WS');
      setBenchNotice('Pipette & Burette removed from Apparatus Inventory — station hidden.');
    }
  }, [station, hasPipetteOrBurette]);

  // Sync with SuperNav secondary drawer commands cleanly (both Stations and Workstations)
  const superChemSub = subViewByApp['chemistry-lab'];
  useEffect(() => {
    if (superChemSub === 'home') {
      setChemSection('home');
    } else if (superChemSub === 'docs') {
      setChemSection('docs');
    } else if (superChemSub === 'station:ws' || superChemSub === 'bench') {
      setStation('WS');
      setModalMode(null);
      setChemSection('bench');
    } else if (superChemSub === 'station:ss') {
      setStation('SS');
      setModalMode(null);
      setChemSection('bench');
    } else if (superChemSub === 'station:ts') {
      setStation('TS');
      setModalMode(null);
      setChemSection('bench');
    } else if (superChemSub === 'station:tl') {
      setStation('TL');
      setModalMode(null);
      setChemSection('bench');
    } else if (superChemSub === 'station:ap') {
      setStation('AP');
      setModalMode(null);
      setChemSection('bench');
    } else if (superChemSub === 'station:bn') {
      setStation('BN');
      setModalMode(null);
      setChemSection('bench');
    } else if (superChemSub === 'station:sk') {
      setStation('SK');
      setModalMode(null);
      setChemSection('bench');
    } else if (superChemSub === 'station:pt' || superChemSub === 'apparatus') {
      setStation(hasPipetteOrBurette ? 'PT' : 'TL');
      setModalMode(null);
      setChemSection('bench');
    } else if (superChemSub === 'station:in') {
      setStation('IN');
      setModalMode(null);
      setChemSection('bench');
    } else if (superChemSub === 'experiments') {
      setModalMode('question_paper');
      setChemSection('bench');
    } else if (superChemSub === 'codeblocks') {
      setModalMode('codeblocks');
      setChemSection('bench');
    }
  }, [superChemSub, hasPipetteOrBurette]);

  // Contributed observation table rules listener
  useEffect(() => {
    let active = true;
    void fetchPublicContributorModules().then((bundle) => {
      if (active) setContribChemRules(bundle.chemRules || []);
    });
    const onUpdated = (evt: Event) => {
      const detail = (evt as CustomEvent<ContributorModulesBundle>).detail;
      if (detail && Array.isArray(detail.chemRules)) {
        setContribChemRules(detail.chemRules);
      }
    };
    window.addEventListener(CONTRIBUTOR_MODULES_UPDATED_EVENT, onUpdated);
    return () => {
      active = false;
      window.removeEventListener(CONTRIBUTOR_MODULES_UPDATED_EVENT, onUpdated);
    };
  }, []);

  // Apply hydrated workspace state from Supabase / Postgres when user logs in
  const applyHydratedChemState = useCallback(
    (st: PersistedChemLabState) => {
      hydratingRef.current = true;
      setUprightSlots((st.uprightSlots || DEFAULT_UPRIGHT_SLOTS()).slice(0, 5));
      setInvertedPegs((st.invertedPegs || DEFAULT_INVERTED_PEGS()).slice(0, 5));
      setLhsTube(st.lhsTube ?? null);
      setRhsTube(st.rhsTube ?? null);
      setActiveHand(st.activeHand === 'RHS' ? 'RHS' : 'LHS');
      setLhsSourceSlot(st.lhsSourceSlot ?? null);
      setRhsSourceSlot(st.rhsSourceSlot ?? null);
      setInventory((st.inventory || DEFAULT_INVENTORY()).slice(0, MAX_INVENTORY_SLOTS));
      if (typeof st.buretteVolumeMl === 'number') setBuretteVolumeMl(st.buretteVolumeMl);
      if (typeof st.flaskAcidVolumeMl === 'number') setFlaskAcidVolumeMl(st.flaskAcidVolumeMl);
      if (st.titrationIndicator) setTitrationIndicator(st.titrationIndicator);
      if (typeof st.pipetteDrawMl === 'number') setPipetteDrawMl(st.pipetteDrawMl);
      if (st.pipetteReagentId) setPipetteReagentId(st.pipetteReagentId);
      if (typeof st.notebookText === 'string') setNotebookText(st.notebookText);
      if (st.burnerFlameType === 'yellow' || st.burnerFlameType === 'blue') {
        setBurnerFlameType(st.burnerFlameType);
      }
      if (typeof st.divideCount === 'number') setDivideCount(st.divideCount);
      window.setTimeout(() => {
        hydratingRef.current = false;
      }, 60);
    },
    []
  );

  useEffect(() => {
    const hydrated = getHydratedWorkspaceState<PersistedChemLabState>(userKey, 'chem_lab_state');
    if (hydrated && Array.isArray(hydrated.uprightSlots)) {
      applyHydratedChemState(hydrated);
    } else {
      const local = readLocalChemState(storageKey);
      if (local) applyHydratedChemState(local);
    }
    const hydratedSessions = getHydratedWorkspaceState<ChemSessionEntry[]>(userKey, 'chem_sessions');
    if (Array.isArray(hydratedSessions)) {
      setSavedChemSessions(hydratedSessions);
    } else {
      setSavedChemSessions(loadChemSessions(userKey));
    }
    const onHydrated = () => {
      const remote = getHydratedWorkspaceState<PersistedChemLabState>(userKey, 'chem_lab_state');
      if (remote && Array.isArray(remote.uprightSlots)) {
        applyHydratedChemState(remote);
      }
      const remoteSessions = getHydratedWorkspaceState<ChemSessionEntry[]>(userKey, 'chem_sessions');
      if (Array.isArray(remoteSessions)) {
        setSavedChemSessions(remoteSessions);
      }
    };
    window.addEventListener(WORKSPACE_STATES_HYDRATED_EVENT, onHydrated);
    return () => window.removeEventListener(WORKSPACE_STATES_HYDRATED_EVENT, onHydrated);
  }, [userKey, storageKey, applyHydratedChemState]);

  const persistChemSessions = useCallback(
    (next: ChemSessionEntry[]) => {
      setSavedChemSessions(next);
      try {
        localStorage.setItem(`asan_chem_sessions_v1_${userKey}`, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      saveWorkspaceStateToDb(userKey, 'chem_sessions', next, { isGuest });
    },
    [userKey, isGuest]
  );

  const handleSaveChemSessionSnapshot = () => {
    const snapshot: PersistedChemLabState = {
      uprightSlots,
      invertedPegs,
      lhsTube,
      rhsTube,
      activeHand,
      lhsSourceSlot,
      rhsSourceSlot,
      inventory,
      buretteVolumeMl,
      flaskAcidVolumeMl,
      titrationIndicator,
      pipetteDrawMl,
      pipetteReagentId,
      notebookText,
      burnerFlameType,
      divideCount,
    };
    const activeSaltName = lhsTube?.salt?.label || rhsTube?.salt?.label || 'Bench';
    const entry: ChemSessionEntry = {
      id: `chem-${Date.now()}`,
      title: `${activeSaltName} · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      updatedAt: new Date().toISOString(),
      snapshot,
    };
    persistChemSessions([entry, ...savedChemSessions].slice(0, 20));
    setBenchNotice(`Saved bench snapshot "${entry.title}" to Bench Sessions Home.`);
  };

  const handleLoadPredefinedExperiment = (exp: DefinedExperiment) => {
    const salt = [...KNOWN_SALTS, ...UNKNOWN_SALTS].find((s) => s.id === exp.suggestedSalt) || null;
    setLhsTube({
      id: Date.now(),
      salt,
      waterMl: 5,
      reagents: [],
      indicator: null,
      isHeating: false,
      burnerFlameType: 'blue',
      notes: exp.title,
    });
    setActiveHand('LHS');
    setStation('WS');
    setModalMode(null);
    setChemSection('bench');
    setAppSubView('chemistry-lab', 'station:ws', { triggerAction: false });
    setBenchNotice(`Loaded ${exp.title} into LHS test tube.`);
  };

  const handleLoadUnknownSalt = (salt: SaltItem) => {
    setLhsTube({
      id: Date.now(),
      salt,
      waterMl: salt.type === 'acid_beaker' || salt.type === 'base_beaker' ? 8 : 5,
      reagents: [],
      indicator: null,
      isHeating: false,
      burnerFlameType: 'blue',
      notes: `Qualitative practical: ${salt.label}`,
    });
    setActiveHand('LHS');
    setStation('WS');
    setModalMode(null);
    setChemSection('bench');
    setAppSubView('chemistry-lab', 'station:ws', { triggerAction: false });
    setBenchNotice(`Mounted ${salt.name} into LHS holder.`);
  };

  // Persist Chemistry Lab state to localStorage + DB
  useEffect(() => {
    if (hydratingRef.current) return;
    const snapshot: PersistedChemLabState = {
      uprightSlots,
      invertedPegs,
      lhsTube,
      rhsTube,
      activeHand,
      lhsSourceSlot,
      rhsSourceSlot,
      inventory,
      buretteVolumeMl,
      flaskAcidVolumeMl,
      titrationIndicator,
      pipetteDrawMl,
      pipetteReagentId,
      notebookText,
      burnerFlameType,
      divideCount,
    };
    try {
      localStorage.setItem(storageKey, JSON.stringify(snapshot));
    } catch {
      // ignore quota errors
    }
    saveWorkspaceStateToDb(userKey, 'chem_lab_state', snapshot, { isGuest });
  }, [
    uprightSlots,
    invertedPegs,
    lhsTube,
    rhsTube,
    activeHand,
    lhsSourceSlot,
    rhsSourceSlot,
    inventory,
    buretteVolumeMl,
    flaskAcidVolumeMl,
    titrationIndicator,
    pipetteDrawMl,
    pipetteReagentId,
    notebookText,
    burnerFlameType,
    divideCount,
    storageKey,
    userKey,
    isGuest,
  ]);

  // Popup Timer ticker
  useEffect(() => {
    if (!timerRunning) return;
    let last = Date.now();
    const id = window.setInterval(() => {
      const now = Date.now();
      const dt = Math.max(0, now - last);
      last = now;
      setTimerElapsedMs((prev) => {
        const next = prev + dt;
        if (timerMode === 'countdown' && next >= countdownTargetMs) {
          setTimerRunning(false);
          return countdownTargetMs;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [timerRunning, timerMode, countdownTargetMs]);

  useEffect(() => {
    return () => {
      if (pourTimeoutRef.current) window.clearTimeout(pourTimeoutRef.current);
      if (dropHoldTimerRef.current) window.clearInterval(dropHoldTimerRef.current);
      if (pipettePressTimerRef.current) window.clearInterval(pipettePressTimerRef.current);
    };
  }, []);

  // Controlled Burette Rotary Stopcock Flow (100 mL max-rate capped trickle)
  useEffect(() => {
    if (buretteValveDeg <= 0) return;
    // Controlled flow: max cap ~0.40 mL/tick even at 90 deg so titrations remain realistic and controllable
    const intervalMs = buretteValveDeg < 30 ? 360 : buretteValveDeg < 60 ? 220 : 140;
    const dropMl = buretteValveDeg < 30 ? 0.05 : buretteValveDeg < 60 ? 0.1 : 0.2;
    const id = window.setInterval(() => {
      setBuretteVolumeMl((prev) => {
        if (prev >= 100) {
          setBuretteValveDeg(0);
          return 100;
        }
        const nextDelivered = Math.min(100, Number((prev + dropMl).toFixed(2)));
        const actualAdded = Number((nextDelivered - prev).toFixed(2));
        if (actualAdded > 0) {
          setBuretteVessel((v) =>
            v.kind === 'none'
              ? v
              : {
                  ...v,
                  volumeMl: Number(Math.min(250, v.volumeMl + actualAdded).toFixed(2)),
                  shaken: false,
                }
          );
        }
        return nextDelivered;
      });
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [buretteValveDeg]);

  const playSoundTone = useCallback(
    (kind: 'clink' | 'fizz' | 'pour') => {
      if (!soundEnabled || typeof window === 'undefined') return;
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = audioCtxRef.current || new AudioCtx();
        audioCtxRef.current = ctx;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = kind === 'fizz' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(kind === 'clink' ? 1180 : kind === 'pour' ? 520 : 340, ctx.currentTime);
        gain.gain.setValueAtTime(0.035, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
      } catch {
        // audio blocked before gesture
      }
    },
    [soundEnabled]
  );

  // Active Hand helpers
  const activeTube = activeHand === 'LHS' ? lhsTube : rhsTube;
  const activeSourceSlot = activeHand === 'LHS' ? lhsSourceSlot : rhsSourceSlot;
  const setActiveTubeState = useCallback(
    (updater: TubeSlot | null | ((prev: TubeSlot | null) => TubeSlot | null)) => {
      if (activeHand === 'LHS') {
        setLhsTube((prev) => (typeof updater === 'function' ? updater(prev) : updater));
      } else {
        setRhsTube((prev) => (typeof updater === 'function' ? updater(prev) : updater));
      }
    },
    [activeHand]
  );
  const setActiveSourceSlot = useCallback(
    (slotNo: number | null) => {
      if (activeHand === 'LHS') setLhsSourceSlot(slotNo);
      else setRhsSourceSlot(slotNo);
    },
    [activeHand]
  );

  const activeReaction = useMemo(
    () => (activeTube ? computeReaction(activeTube, contribChemRules) : null),
    [activeTube, contribChemRules]
  );
  const lhsReaction = useMemo(
    () => (lhsTube ? computeReaction(lhsTube, contribChemRules) : null),
    [lhsTube, contribChemRules]
  );
  const rhsReaction = useMemo(
    () => (rhsTube ? computeReaction(rhsTube, contribChemRules) : null),
    [rhsTube, contribChemRules]
  );

  const triggerPourFx = (color: string, label: string) => {
    if (pourTimeoutRef.current) window.clearTimeout(pourTimeoutRef.current);
    setPourAnim({ active: true, color, label });
    playSoundTone('pour');
    pourTimeoutRef.current = window.setTimeout(() => {
      setPourAnim((p) => ({ ...p, active: false }));
    }, 1350);
  };

  // Ensure an active hand holds a tube (takes a DRY inverted tube if empty)
  const ensureActiveTubeOrTakeDry = (): TubeSlot | null => {
    if (activeTube) return activeTube;
    const dryIdx = invertedPegs.findIndex((p) => p.hasTube && p.dryness === 'DRY');
    if (dryIdx >= 0) {
      const peg = invertedPegs[dryIdx];
      const fresh = createFreshEmptyTube();
      setInvertedPegs((prev) =>
        prev.map((p) => (p.pegNo === peg.pegNo ? { ...p, hasTube: false } : p))
      );
      setActiveTubeState(fresh);
      setActiveSourceSlot(null);
      setBenchNotice(`Picked DRY test tube from Drying Peg #${peg.pegNo} into ${activeHand}.`);
      return fresh;
    }
    const freshFallback = createFreshEmptyTube();
    setActiveTubeState(freshFallback);
    setActiveSourceSlot(null);
    setBenchNotice(`Prepared a clean empty test tube in ${activeHand}.`);
    return freshFallback;
  };

  const updateActiveTube = (updater: (prev: TubeSlot) => TubeSlot) => {
    const current = activeTube || ensureActiveTubeOrTakeDry();
    if (!current) return;
    const next = updater(current);
    setActiveTubeState(next);
  };

  // Take dry tube explicitly into active hand
  const handleTakeDryTubeIntoActiveHand = (preferredPegNo?: number) => {
    if (activeTube) {
      setBenchNotice(
        `${activeHand} already holds a test tube. Press KEEP to rack it, CLEAN to rinse it, or switch to ${activeHand === 'LHS' ? 'RHS' : 'LHS'}.`
      );
      return;
    }
    const peg =
      preferredPegNo !== undefined
        ? invertedPegs.find((p) => p.pegNo === preferredPegNo && p.hasTube)
        : invertedPegs.find((p) => p.hasTube && p.dryness === 'DRY');
    if (!peg) {
      const anyWet = invertedPegs.find((p) => p.hasTube && p.dryness === 'WET');
      if (anyWet) {
        setBenchNotice('Remaining inverted tubes are WET — press DRY button first to dry pegs before using.');
      } else {
        setBenchNotice('All 5 drying pegs are empty (all tubes are mounted upright or in hands).');
      }
      return;
    }
    if (peg.dryness === 'WET') {
      setBenchNotice(`Peg #${peg.pegNo} is currently WET! Press DRY first to heat-dry it cleanly.`);
      return;
    }
    setInvertedPegs((prev) =>
      prev.map((p) => (p.pegNo === peg.pegNo ? { ...p, hasTube: false } : p))
    );
    setActiveTubeState(createFreshEmptyTube());
    setActiveSourceSlot(null);
    playSoundTone('clink');
    setBenchNotice(`Mounted DRY empty tube from Peg #${peg.pegNo} into ${activeHand}.`);
  };

  // Pick up an upright rack tube into active hand
  const handlePickUprightSlot = (slotNo: number) => {
    const slot = uprightSlots.find((s) => s.slotNo === slotNo);
    if (!slot) return;
    if (!slot.tube) {
      if (activeTube) {
        handleKeepActiveTubeToSlot(slotNo);
      } else {
        setBenchNotice(`Upright Slot #${slotNo} is empty. Pick a DRY inverted tube first.`);
      }
      return;
    }
    if (activeTube) {
      // Swap active tube into slot if it came empty, or ask to switch/keep
      const otherHand: HandSide = activeHand === 'LHS' ? 'RHS' : 'LHS';
      const otherTube = otherHand === 'LHS' ? lhsTube : rhsTube;
      if (!otherTube) {
        setActiveHand(otherHand);
        if (otherHand === 'LHS') {
          setLhsTube({ ...slot.tube });
          setLhsSourceSlot(slotNo);
        } else {
          setRhsTube({ ...slot.tube });
          setRhsSourceSlot(slotNo);
        }
        setUprightSlots((prev) =>
          prev.map((s) => (s.slotNo === slotNo ? { ...s, tube: null } : s))
        );
        playSoundTone('clink');
        setBenchNotice(`Picked Upright Tube #${slotNo} into ${otherHand} (since ${activeHand} was occupied).`);
        return;
      }
      setBenchNotice('Both LHS and RHS hands hold tubes! Press KEEP or CLEAN to free a hand.');
      return;
    }
    setActiveTubeState({ ...slot.tube });
    setActiveSourceSlot(slotNo);
    setUprightSlots((prev) =>
      prev.map((s) => (s.slotNo === slotNo ? { ...s, tube: null } : s))
    );
    playSoundTone('clink');
    setBenchNotice(`Picked Upright Tube #${slotNo} into ${activeHand}.`);
  };

  // Action: KEEP — places active hand's tube back onto an upright rack slot
  const handleKeepActiveTubeToSlot = (preferredSlotNo?: number) => {
    if (!activeTube) {
      setBenchNotice(`${activeHand} is empty — nothing to place in rack.`);
      return;
    }
    const target =
      (preferredSlotNo !== undefined
        ? uprightSlots.find((s) => s.slotNo === preferredSlotNo && !s.tube)
        : activeSourceSlot !== null
          ? uprightSlots.find((s) => s.slotNo === activeSourceSlot && !s.tube)
          : undefined) || uprightSlots.find((s) => !s.tube);
    if (!target) {
      setBenchNotice('All 5 upright rack slots are occupied! Clean or pick up one upright tube first.');
      return;
    }
    const racked: TubeSlot = { ...activeTube, id: target.slotNo, isHeating: false };
    setUprightSlots((prev) =>
      prev.map((s) => (s.slotNo === target.slotNo ? { ...s, tube: racked } : s))
    );
    setActiveTubeState(null);
    setActiveSourceSlot(null);
    playSoundTone('clink');
    setBenchNotice(`Placed ${activeHand} tube neatly into Upright Rack Slot #${target.slotNo}.`);
  };

  // Action: CLEAN (or SK Sink) — rinses active hand's tube & places inverted on drying peg marked WET
  const handleCleanTube = (targetHand?: HandSide) => {
    const hand = targetHand || activeHand;
    const tubeToClean = hand === 'LHS' ? lhsTube : rhsTube;
    if (!tubeToClean) {
      setBenchNotice(`${hand} holds no tube to wash at sink.`);
      return;
    }
    const emptyPeg = invertedPegs.find((p) => !p.hasTube);
    if (emptyPeg) {
      setInvertedPegs((prev) =>
        prev.map((p) =>
          p.pegNo === emptyPeg.pegNo ? { ...p, hasTube: true, dryness: 'WET' } : p
        )
      );
      if (hand === 'LHS') {
        setLhsTube(null);
        setLhsSourceSlot(null);
      } else {
        setRhsTube(null);
        setRhsSourceSlot(null);
      }
      playSoundTone('pour');
      setBenchNotice(
        `Rinsed ${hand} tube in Sink (SK) & hung inverted on Drying Peg #${emptyPeg.pegNo} marked WET.`
      );
    } else {
      // Keep rinsed empty tube in hand if all 5 pegs already have tubes
      const cleaned = createFreshEmptyTube();
      if (hand === 'LHS') setLhsTube(cleaned);
      else setRhsTube(cleaned);
      playSoundTone('pour');
      setBenchNotice(`Rinsed ${hand} tube clean at Sink (SK) (all 5 drying pegs already full).`);
    }
  };

  // Action: DRY — heat-dries WET inverted pegs into DRY state (or dries peg specifically clicked)
  const handleDryPegs = (pegNo?: number) => {
    const hasWet = invertedPegs.some((p) => p.hasTube && p.dryness === 'WET');
    if (!hasWet) {
      setBenchNotice('All inverted drying-peg tubes are already DRY!');
      return;
    }
    setInvertedPegs((prev) =>
      prev.map((p) => {
        if (!p.hasTube) return p;
        if (pegNo !== undefined && p.pegNo !== pegNo) return p;
        return { ...p, dryness: 'DRY' };
      })
    );
    playSoundTone('clink');
    setBenchNotice(
      pegNo !== undefined
        ? `Dried Peg #${pegNo} — now marked DRY & ready to pick up.`
        : 'Hot-air dried all WET inverted pegs — ready for reaction use (DRY).'
    );
  };

  // Action: SHAKE — agitates active hand's tube
  const handleShakeActiveTube = () => {
    if (!activeTube) {
      setBenchNotice(`Hold a test tube in ${activeHand} to shake.`);
      return;
    }
    setShakingActive(true);
    updateActiveTube((t) => ({ ...t, shaken: true }));
    playSoundTone('fizz');
    window.setTimeout(() => setShakingActive(false), 650);
    setBenchNotice(`Agitated ${activeHand} test tube — reactants thoroughly mixed.`);
  };

  // Action: SEAL — toggle rubber stopper cork
  const handleToggleSealActiveTube = () => {
    if (!activeTube) {
      setBenchNotice(`Hold a test tube in ${activeHand} to seal/unseal.`);
      return;
    }
    updateActiveTube((t) => ({ ...t, sealed: !t.sealed }));
    playSoundTone('clink');
    setBenchNotice(
      !activeTube.sealed
        ? `Sealed ${activeHand} test tube with rubber stopper.`
        : `Removed rubber stopper from ${activeHand} test tube.`
    );
  };

  // Action: POUR — transfer between LHS <-> RHS, or pour selected water/source into active tube
  const handlePourAction = () => {
    const receiver = activeTube || ensureActiveTubeOrTakeDry();
    if (!receiver) return;
    if (receiver.sealed) {
      setBenchNotice(`Unseal ${activeHand} tube first before pouring liquid into it!`);
      return;
    }
    const otherHand: HandSide = activeHand === 'LHS' ? 'RHS' : 'LHS';
    const otherTube = otherHand === 'LHS' ? lhsTube : rhsTube;

    // If user explicitly picked both hands occupied & sourceChoiceForPour is 'other_hand' or auto when both held:
    if (sourceChoiceForPour === 'other_hand' && otherTube) {
      if (otherTube.sealed) {
        setBenchNotice(`${otherHand} source tube is sealed — unseal ${otherHand} before pouring.`);
        return;
      }
      const otherRx = computeReaction(otherTube, contribChemRules);
      const transferMl = Math.min(5, Math.max(1, Number((otherTube.waterMl / 2 || 2.5).toFixed(1))));
      const nextOther: TubeSlot = {
        ...otherTube,
        waterMl: Math.max(0, Number((otherTube.waterMl - transferMl).toFixed(1))),
      };
      if (otherHand === 'LHS') setLhsTube(nextOther);
      else setRhsTube(nextOther);

      updateActiveTube((t) => ({
        ...t,
        salt: t.salt || otherTube.salt,
        waterMl: Math.min(18, Number((t.waterMl + transferMl).toFixed(1))),
        reagents: Array.from(new Set([...t.reagents, ...otherTube.reagents])),
        indicator: t.indicator || otherTube.indicator,
      }));
      triggerPourFx(otherRx.liquidColor, `${otherHand} → ${activeHand}`);
      setBenchNotice(`Poured ${transferMl.toFixed(1)} mL from ${otherHand} into ${activeHand}.`);
      return;
    }

    if (sourceChoiceForPour.startsWith('slot_')) {
      const slotNo = Number(sourceChoiceForPour.slice(5));
      const src = uprightSlots.find((s) => s.slotNo === slotNo)?.tube;
      if (!src) {
        setBenchNotice(`Upright Slot #${slotNo} is empty.`);
        return;
      }
      const srcRx = computeReaction(src, contribChemRules);
      const transferMl = Math.min(4, Math.max(1, Number((src.waterMl / 2 || 2).toFixed(1))));
      setUprightSlots((prev) =>
        prev.map((s) =>
          s.slotNo === slotNo && s.tube
            ? {
                ...s,
                tube: {
                  ...s.tube,
                  waterMl: Math.max(0, Number((s.tube.waterMl - transferMl).toFixed(1))),
                },
              }
            : s
        )
      );
      updateActiveTube((t) => ({
        ...t,
        salt: t.salt || src.salt,
        waterMl: Math.min(18, Number((t.waterMl + transferMl).toFixed(1))),
        reagents: Array.from(new Set([...t.reagents, ...src.reagents])),
        indicator: t.indicator || src.indicator,
      }));
      triggerPourFx(srcRx.liquidColor, `Rack #${slotNo} → ${activeHand}`);
      setBenchNotice(`Poured ${transferMl.toFixed(1)} mL from Upright Slot #${slotNo} into ${activeHand}.`);
      return;
    }

    // Default: pour Distilled Water (4 mL) or both-hands transfer if receiver empty and otherTube has liquid
    if (sourceChoiceForPour === 'water') {
      handleAddWater(4);
    }
  };

  // Action: DIVIDE — split solution inside active tube across upright rack slots
  const handleDivideSolution = (partsInput?: number) => {
    if (!activeTube) {
      setBenchNotice(`Hold a test tube with solution in ${activeHand} before dividing.`);
      return;
    }
    const n = Math.max(2, Math.min(5, Math.round(partsInput ?? divideCount)));
    const hasContent =
      activeTube.waterMl > 0 || activeTube.salt !== null || activeTube.reagents.length > 0;
    if (!hasContent) {
      setBenchNotice(`${activeHand} tube is empty — add water, salt, or reagents before dividing.`);
      return;
    }
    const openUpright = uprightSlots.filter((s) => !s.tube);
    const neededRack = n - 1;
    if (openUpright.length < neededRack) {
      setBenchNotice(
        `Need ${neededRack} empty upright rack slots to divide into ${n} parts (${openUpright.length} free).`
      );
      return;
    }
    const perMl = Number((activeTube.waterMl / n).toFixed(2));
    const template: Omit<TubeSlot, 'id'> = {
      salt: activeTube.salt,
      waterMl: perMl,
      reagents: [...activeTube.reagents],
      indicator: activeTube.indicator,
      isHeating: false,
      burnerFlameType: activeTube.burnerFlameType,
      customColor: activeTube.customColor,
      notes: '',
    };
    const targets = openUpright.slice(0, neededRack).map((s) => s.slotNo);
    setUprightSlots((prev) =>
      prev.map((s) => {
        const idx = targets.indexOf(s.slotNo);
        if (idx < 0) return s;
        return {
          ...s,
          tube: { ...template, id: s.slotNo, notes: `Divided part ${idx + 2}/${n}` },
        };
      })
    );
    updateActiveTube((t) => ({
      ...t,
      waterMl: perMl,
      isHeating: false,
      notes: `Divided part 1/${n}`,
    }));
    triggerPourFx(activeReaction?.liquidColor || 'rgba(125,211,252,0.5)', `Dividing ÷${n}`);
    setBenchNotice(`Divided ${activeHand} solution evenly into ${n} tubes (${perMl.toFixed(2)} mL each).`);
  };

  // Reagent / Salt / Water / Indicator operations on active hand
  const handleAddSalt = (salt: SaltItem) => {
    const isLiquid = salt.type === 'acid_beaker' || salt.type === 'base_beaker';
    updateActiveTube((t) => ({
      ...t,
      salt,
      waterMl: isLiquid ? Math.min(18, t.waterMl + 4) : t.waterMl,
    }));
    triggerPourFx(salt.defaultColor, `${salt.label} → ${activeHand}`);
    setBenchNotice(`Added ${salt.name} to ${activeHand} test tube.`);
  };

  const handleAddWater = (ml: number) => {
    updateActiveTube((t) => ({ ...t, waterMl: Math.min(18, Number((t.waterMl + ml).toFixed(1))) }));
    triggerPourFx('rgba(125,211,252,0.6)', `+${ml} mL H₂O`);
    setBenchNotice(`Added ${ml} mL distilled H₂O to ${activeHand} tube.`);
  };

  const handleAddReagent = (reagentId: string) => {
    const info =
      STUDENT_REAGENTS.find((r) => r.id === reagentId) ||
      STRONG_REAGENTS.find((r) => r.id === reagentId);
    updateActiveTube((t) => ({
      ...t,
      reagents: t.reagents.includes(reagentId) ? t.reagents : [...t.reagents, reagentId],
    }));
    triggerPourFx(
      reagentId === 'iodine' ? 'rgba(217,119,6,0.78)' : 'rgba(186,230,253,0.65)',
      `${info?.formula || reagentId} → ${activeHand}`
    );
    setBenchNotice(`Dispensed ${info?.name || reagentId} into ${activeHand}.`);
  };

  const handleSetIndicator = (indicatorId: string) => {
    const indInfo = INDICATORS.find((i) => i.id === indicatorId);
    updateActiveTube((t) => ({
      ...t,
      indicator: t.indicator === indicatorId ? null : indicatorId,
    }));
    if (indInfo) {
      triggerPourFx(indInfo.color, `${indInfo.name}`);
      setBenchNotice(`Applied ${indInfo.name} indicator to ${activeHand}.`);
    }
  };

  // Inventory AP (Max 8 slots) management
  const handleToggleInventoryItem = (item: InventorySlotItem) => {
    const exists = inventory.some((i) => i.id === item.id);
    if (exists) {
      setInventory((prev) => prev.filter((i) => i.id !== item.id));
      if (selectedInventoryId === item.id) setSelectedInventoryId(null);
      setBenchNotice(`Returned ${item.name} from AP inventory.`);
      return;
    }
    if (inventory.length >= MAX_INVENTORY_SLOTS) {
      setBenchNotice(`AP inventory full (${MAX_INVENTORY_SLOTS}/${MAX_INVENTORY_SLOTS} slots). Remove one item first.`);
      return;
    }
    setInventory((prev) => [...prev, item]);
    setSelectedInventoryId(item.id);
    playSoundTone('clink');
    setBenchNotice(`Added ${item.name} to AP inventory (${inventory.length + 1}/${MAX_INVENTORY_SLOTS}).`);
  };

  const handleLoadDefinedExperiment = (exp: DefinedExperiment) => {
    const saltObj =
      KNOWN_SALTS.find((s) => s.id === exp.suggestedSalt) ||
      UNKNOWN_SALTS.find((s) => s.id === exp.suggestedSalt);
    const fresh: TubeSlot = {
      ...createFreshEmptyTube(),
      salt: saltObj || null,
      waterMl: 6,
      reagents: exp.suggestedReagent ? [exp.suggestedReagent] : [],
      isHeating: exp.id.includes('heat') || exp.id.includes('iodide'),
      notes: exp.title,
    };
    setActiveTubeState(fresh);
    setActiveSourceSlot(null);
    setModalMode(null);
    setStation('WS');
    setBenchNotice(`Loaded Experiment: ${exp.title} into ${activeHand}.`);
  };

  // Code Blocks / JSON integration handlers
  const handleRunChemistryCode = (overrideJson?: string) => {
    try {
      const parsed = JSON.parse(overrideJson ?? chemistryCodeScript);
      if (parsed.action === 'take_empty') {
        setActiveTubeState(createFreshEmptyTube());
        setActiveSourceSlot(null);
      } else if (parsed.action === 'mount_tube' && typeof parsed.slotId === 'number') {
        handlePickUprightSlot(parsed.slotId);
      }
      if (parsed.addSalt) {
        const sObj =
          KNOWN_SALTS.find((s) => s.id === parsed.addSalt) ||
          UNKNOWN_SALTS.find((s) => s.id === parsed.addSalt);
        if (sObj) updateActiveTube((t) => ({ ...t, salt: sObj }));
      }
      if (typeof parsed.waterMl === 'number') {
        updateActiveTube((t) => ({ ...t, waterMl: Math.max(0, Math.min(18, parsed.waterMl)) }));
      }
      if (Array.isArray(parsed.addReagents)) {
        updateActiveTube((t) => ({
          ...t,
          reagents: Array.from(new Set([...t.reagents, ...parsed.addReagents])),
        }));
      }
      if (parsed.addIndicator !== undefined) {
        updateActiveTube((t) => ({ ...t, indicator: parsed.addIndicator || null }));
      }
      if (parsed.burner) {
        updateActiveTube((t) => ({
          ...t,
          isHeating: typeof parsed.burner.heating === 'boolean' ? parsed.burner.heating : t.isHeating,
          burnerFlameType:
            parsed.burner.flame === 'yellow' || parsed.burner.flame === 'blue'
              ? parsed.burner.flame
              : t.burnerFlameType,
        }));
      }
      if (parsed.titration) {
        if (typeof parsed.titration.buretteVolumeMl === 'number') {
          setBuretteVolumeMl(parsed.titration.buretteVolumeMl);
        }
        if (typeof parsed.titration.stopcockOpen === 'boolean') {
          setBuretteStopcockOpen(parsed.titration.stopcockOpen);
        }
        if (parsed.titration.indicator) {
          setTitrationIndicator(parsed.titration.indicator);
        }
      }
      if (parsed.customAppearance?.customColor) {
        updateActiveTube((t) => ({ ...t, customColor: parsed.customAppearance.customColor }));
        setContributorCustomColor(parsed.customAppearance.customColor);
      }
      setChemistryCodeStatus('Apparatus JSON executed successfully! Workbench updated.');
      setTimeout(() => setChemistryCodeStatus(null), 4000);
    } catch (err) {
      setChemistryCodeStatus(`Script Execution Error: ${(err as Error).message}`);
    }
  };

  const handleExecuteChemistryBlocks = (res: LabExecutionResult) => {
    const c = res.chemistryPatch;
    if (c.tubeAction === 'take_empty') {
      setActiveTubeState(createFreshEmptyTube());
      setActiveSourceSlot(null);
    } else if (c.tubeAction === 'mount_tube' && c.slotId !== undefined) {
      handlePickUprightSlot(c.slotId);
    }
    if (c.addSalt) {
      const sMap: Record<string, string> = {
        cu: 'cuso4',
        fe2: 'feso4',
        pb: 'pbno32',
        zn: 'znso4',
        c10: 'c10',
        c11: 'c11',
        c12: 'c12',
      };
      const lookup = sMap[c.addSalt] || c.addSalt;
      const sObj = KNOWN_SALTS.find((s) => s.id === lookup) || UNKNOWN_SALTS.find((s) => s.id === lookup);
      if (sObj) updateActiveTube((t) => ({ ...t, salt: sObj }));
    }
    if (c.waterMl !== undefined) {
      updateActiveTube((t) => ({ ...t, waterMl: Math.max(0, Math.min(18, c.waterMl || 0)) }));
    }
    if (c.addReagents && c.addReagents.length > 0) {
      updateActiveTube((t) => ({
        ...t,
        reagents: Array.from(new Set([...t.reagents, ...(c.addReagents || [])])),
      }));
    }
    if (c.addIndicator !== undefined) {
      updateActiveTube((t) => ({ ...t, indicator: c.addIndicator || null }));
    }
    if (c.burner) {
      updateActiveTube((t) => ({
        ...t,
        isHeating: c.burner?.heating ?? t.isHeating,
        burnerFlameType: c.burner?.flame ?? t.burnerFlameType,
      }));
    }
    if (c.titration) {
      if (c.titration.buretteVolumeMl !== undefined) setBuretteVolumeMl(c.titration.buretteVolumeMl);
      if (c.titration.stopcockOpen !== undefined) setBuretteStopcockOpen(c.titration.stopcockOpen);
      if (c.titration.indicator) setTitrationIndicator(c.titration.indicator);
    }
    if (c.customAppearance?.customColor) {
      updateActiveTube((t) => ({ ...t, customColor: c.customAppearance?.customColor }));
    }
    if (c.divideIntoParts && c.divideIntoParts >= 2) {
      setDivideCount(c.divideIntoParts);
      window.setTimeout(() => handleDivideSolution(c.divideIntoParts), 60);
    }
    setChemistryCodeStatus(`Executed ${res.logs.length} chemistry step(s)!`);
    setTimeout(() => setChemistryCodeStatus(null), 4000);
  };

  const mapChemPresetToBlocks = (preset: (typeof CHEMISTRY_APPARATUS_PRESETS)[number]): LabBlockNode[] => {
    const out: LabBlockNode[] = [];
    const pl = preset.payload as {
      action?: string;
      slotId?: number;
      addSalt?: string;
      waterMl?: number;
      addReagents?: string[];
      addIndicator?: string;
      burner?: { heating?: boolean; flame?: string };
      titration?: { buretteVolumeMl?: number; indicator?: string; stopcockOpen?: boolean };
    };
    if (pl.action === 'take_empty' || pl.action === 'mount_tube') {
      out.push({ id: nextLabBlockId('c'), type: 'chem_tube_action', enabled: true, param1: pl.action, param2: String(pl.slotId || 1) });
    }
    if (pl.addSalt) out.push({ id: nextLabBlockId('c'), type: 'chem_add_salt', enabled: true, param1: pl.addSalt });
    if (pl.waterMl !== undefined) out.push({ id: nextLabBlockId('c'), type: 'chem_add_water', enabled: true, param1: String(pl.waterMl) });
    (pl.addReagents || []).forEach((reg) => out.push({ id: nextLabBlockId('c'), type: 'chem_add_reagent', enabled: true, param1: reg }));
    if (pl.addIndicator) out.push({ id: nextLabBlockId('c'), type: 'chem_indicator', enabled: true, param1: pl.addIndicator });
    if (pl.burner) out.push({ id: nextLabBlockId('c'), type: 'chem_burner', enabled: true, boolFlag: Boolean(pl.burner.heating), param1: pl.burner.flame || 'blue' });
    if (pl.titration) out.push({ id: nextLabBlockId('c'), type: 'chem_titration', enabled: true, param1: String(pl.titration.buretteVolumeMl || 22.4), param2: pl.titration.indicator || 'phenolphthalein', boolFlag: pl.titration.stopcockOpen !== false });
    return out;
  };

  // Counters matching sketch SN 22/22 telemetry
  const uprightCount = uprightSlots.filter((s) => s.tube !== null).length;
  const dryPegCount = invertedPegs.filter((p) => p.hasTube && p.dryness === 'DRY').length;
  const totalBenchUnits =
    uprightCount +
    invertedPegs.filter((p) => p.hasTube).length +
    (lhsTube ? 1 : 0) +
    (rhsTube ? 1 : 0) +
    inventory.length +
    KNOWN_SALTS.length;

  const leftStations: { code: StationCode; fullLabel: string; badge?: string }[] = [
    { code: 'WS', fullLabel: 'Workspace*' },
    { code: 'SS', fullLabel: "Students' Shelf" },
    { code: 'TS', fullLabel: "Teachers' Shelf" },
    { code: 'TL', fullLabel: 'Apparatus Toolkit' },
    { code: 'AP', fullLabel: 'Apparatus Inventory', badge: `${inventory.length}/${MAX_INVENTORY_SLOTS}` },
    { code: 'BN', fullLabel: 'Bunsen Burner' },
    { code: 'SK', fullLabel: 'Sink & Rinse' },
    ...(hasPipetteOrBurette ? [{ code: 'PT' as StationCode, fullLabel: 'Pipette & Burette' }] : []),
    { code: 'IN', fullLabel: 'Indicators Shelf' },
  ];

  // Helpers for Shelf REFILL / DROP WISE (HOLD) / PINCH
  const stopDropWiseHold = () => {
    if (dropHoldTimerRef.current) {
      window.clearInterval(dropHoldTimerRef.current);
      dropHoldTimerRef.current = null;
    }
  };

  const stopPipettePress = () => {
    if (pipettePressTimerRef.current) {
      window.clearInterval(pipettePressTimerRef.current);
      pipettePressTimerRef.current = null;
    }
  };

  const dispenseSelectedShelfSingleStep = (mode: 'drop' | 'pinch') => {
    const { id, source, label } = selectedShelfItem;
    const currentLevel = shelfFillPct[id] ?? 100;
    if (currentLevel <= 0) {
      stopDropWiseHold();
      setBenchNotice(`${label} bottle is empty — press REFILL to top it back up.`);
      return;
    }
    setShelfFillPct((prev) => ({
      ...prev,
      [id]: Math.max(0, Number(((prev[id] ?? 100) - (mode === 'drop' ? 2.5 : 4)).toFixed(1))),
    }));
    if (id === 'dst_h2o') {
      handleAddWater(0.25);
      return;
    }
    if (source === 'salt') {
      const saltObj = KNOWN_SALTS.find((s) => s.id === id) || UNKNOWN_SALTS.find((s) => s.id === id);
      if (saltObj) {
        if (mode === 'pinch') {
          updateActiveTube((t) => ({ ...t, salt: saltObj }));
          triggerPourFx(saltObj.defaultColor, `Pinch: ${saltObj.label}`);
          setBenchNotice(`Added a pinch of ${saltObj.name} into ${activeHand}.`);
        } else {
          handleAddSalt(saltObj);
        }
      }
      return;
    }
    if (mode === 'drop') {
      updateActiveTube((t) => ({
        ...t,
        waterMl: Math.min(18, Number((t.waterMl + 0.25).toFixed(2))),
        reagents: t.reagents.includes(id) ? t.reagents : [...t.reagents, id],
      }));
      triggerPourFx('rgba(186,230,253,0.65)', `+0.25 mL ${label}`);
      setBenchNotice(`Added drop-wise +0.25 mL ${label} into ${activeHand}.`);
    } else {
      handleAddReagent(id);
    }
  };

  const startDropWiseHold = () => {
    dispenseSelectedShelfSingleStep('drop');
    stopDropWiseHold();
    dropHoldTimerRef.current = window.setInterval(() => {
      dispenseSelectedShelfSingleStep('drop');
    }, 220);
  };

  const startPipetteDrawStep = () => {
    if (pipetteVessel.kind === 'none' || pipetteVessel.volumeMl <= 0.1) {
      stopPipettePress();
      setBenchNotice('Place a beaker or flask with reagent below the 20 mL Pipette before drawing.');
      return;
    }
    setPipetteDrawMl((prev) => {
      if (prev >= 20) {
        stopPipettePress();
        return 20;
      }
      const delta = Math.min(0.25, Number((20 - prev).toFixed(2)), pipetteVessel.volumeMl);
      const next = Number((prev + delta).toFixed(2));
      setPipetteReagentId(pipetteVessel.reagentId || 'water');
      setPipetteVessel((v) => ({
        ...v,
        volumeMl: Math.max(0, Number((v.volumeMl - delta).toFixed(2))),
      }));
      return next;
    });
  };

  const startPipettePress = () => {
    startPipetteDrawStep();
    stopPipettePress();
    pipettePressTimerRef.current = window.setInterval(() => {
      startPipetteDrawStep();
    }, 110);
  };

  const togglePipetteHoldOrRelease = () => {
    if (pipetteHeld) {
      // Clicking HOLD/Release releases the held liquid into the placed vessel below!
      if (pipetteDrawMl <= 0) {
        setPipetteHeld(false);
        return;
      }
      if (pipetteVessel.kind === 'none') {
        setBenchNotice('Place an Empty Beaker or Conical Flask below the pipette before releasing!');
        return;
      }
      const releasedMl = pipetteDrawMl;
      setPipetteVessel((v) => ({
        ...v,
        reagentId: v.reagentId || pipetteReagentId || 'water',
        reagentLabel:
          v.reagentId && v.reagentId !== pipetteReagentId
            ? `${v.reagentLabel} + ${pipetteReagentId}`
            : pipetteReagentId === 'water'
              ? 'Distilled H₂O'
              : ([...STUDENT_REAGENTS, ...STRONG_REAGENTS].find((r) => r.id === pipetteReagentId)?.formula || pipetteReagentId),
        volumeMl: Number(Math.min(250, v.volumeMl + releasedMl).toFixed(2)),
      }));
      setPipetteDrawMl(0);
      setPipetteHeld(false);
      playSoundTone('pour');
      setBenchNotice(`Released ${releasedMl.toFixed(2)} mL cleanly from Pipette into ${pipetteVessel.kind === 'conical_flask' ? 'Conical Flask' : 'Beaker'} below.`);
    } else {
      setPipetteHeld(true);
      setBenchNotice(`Holding thumb over pipette (${pipetteDrawMl.toFixed(2)} mL locked). Click vessel below to swap beaker/flask.`);
    }
  };

  // Format Popup Timer readout
  const timerDisplayMs =
    timerMode === 'countdown'
      ? Math.max(0, countdownTargetMs - timerElapsedMs)
      : timerElapsedMs;
  const formatClock = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    const tenths = Math.floor((ms % 1000) / 100);
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${tenths}`;
  };

  // Helper to render detailed test tube graphic
  const renderTestTubeVisual = (
    tube: TubeSlot | null,
    rx: ReturnType<typeof computeReaction> | null,
    size: 'stage' | 'rack' | 'mini',
    isActiveFocus = false
  ) => {
    const w = size === 'stage' ? 58 : size === 'rack' ? 38 : 30;
    const h = size === 'stage' ? 148 : size === 'rack' ? 98 : 76;
    const fillPct = tube && rx ? Math.min(86, Math.max(tube.salt ? 14 : 0, (rx.liquidVolumeMl / 18) * 85)) : 0;

    return (
      <div
        className={`relative flex flex-col items-center select-none ${
          isActiveFocus ? 'drop-shadow-[0_0_8px_rgba(37,99,235,0.28)]' : ''
        } ${shakingActive && isActiveFocus ? 'animate-bounce' : ''}`}
      >
        {/* Evolved Gas / Fumes above lip */}
        {tube && rx?.gas && (
          <div className="mb-1 flex items-center gap-0.5 text-[10px] font-mono text-amber-600 dark:text-amber-300 animate-pulse">
            <Wind className="h-3 w-3" />
            {size === 'stage' && <span className="max-w-[120px] truncate">{rx.gas}</span>}
          </div>
        )}

        {/* Rubber Stopper when sealed */}
        {tube?.sealed && (
          <div
            style={{ width: `${Math.round(w * 0.72)}px` }}
            className="h-2.5 -mb-1 rounded-t-sm border border-slate-700 bg-slate-600 dark:bg-slate-500 z-10"
            title="Rubber Stopper Seal Active"
          />
        )}

        {/* Tube Glass Body */}
        <div
          style={{ width: `${w}px`, height: `${h}px` }}
          className={`relative rounded-b-full border-2 overflow-hidden transition-colors ${
            isActiveFocus
              ? 'border-blue-600 dark:border-cyan-400 bg-white/80 dark:bg-slate-900/80'
              : 'border-slate-500 dark:border-slate-500 bg-white/60 dark:bg-slate-900/60'
          }`}
        >
          {/* Top Rim highlight */}
          <div className="absolute top-0 inset-x-0 h-1 bg-slate-300/70 dark:bg-slate-600/70" />

          {/* Liquid Volume */}
          {tube && rx && fillPct > 0 && (
            <div
              style={{
                height: `${fillPct}%`,
                backgroundColor: rx.liquidColor,
              }}
              className="absolute bottom-0 inset-x-0 border-t border-white/60 dark:border-slate-300/40 transition-all duration-500"
            >
              {/* Effervescent bubbles */}
              {(rx.gas.includes('CO₂') || rx.gas.includes('Effervescent') || tube.isHeating) && (
                <div className="absolute inset-0 overflow-hidden">
                  <span className="absolute left-2 bottom-2 h-1.5 w-1.5 rounded-full bg-white/85 animate-ping" />
                  <span className="absolute right-2.5 bottom-5 h-1 w-1 rounded-full bg-white/90 animate-bounce" />
                  <span className="absolute left-1/2 bottom-8 h-1 w-1 rounded-full bg-white/80 animate-pulse" />
                </div>
              )}
            </div>
          )}

          {/* Precipitate / Salt Solid Layer at bottom */}
          {tube && rx && (rx.precipitate || (tube.salt && tube.waterMl === 0)) && (
            <div
              style={{
                backgroundColor: rx.precipitate
                  ? rx.precipitateColor
                  : tube.salt?.defaultColor || 'rgba(241,245,249,0.9)',
              }}
              className="absolute bottom-0 inset-x-0 h-3.5 rounded-b-full border-t border-slate-400/50 opacity-95"
              title={rx.precipitate || tube.salt?.name}
            />
          )}
        </div>

        {/* Bunsen Flame under Stage Tube */}
        {size === 'stage' && tube?.isHeating && (
          <div className="mt-1 flex flex-col items-center">
            <div
              className={`h-6 w-4 rounded-t-full animate-pulse blur-[0.4px] ${
                tube.burnerFlameType === 'blue'
                  ? 'bg-gradient-to-t from-blue-600 via-cyan-400 to-sky-100'
                  : 'bg-gradient-to-t from-orange-600 via-amber-400 to-yellow-100'
              }`}
            />
            <div className="h-2.5 w-2.5 bg-slate-500 rounded-t-xs" />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {/* Studio Top Bar: Sessions Home | Live Workbench | Save Snapshot | Docs */}
      <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <FlaskConical className="h-4 w-4 text-blue-600 dark:text-cyan-400 shrink-0" />
          <span className="font-mono text-xs font-bold text-slate-900 dark:text-white truncate">
            ASAN Chemistry Lab v1.14
          </span>
          <span className="hidden sm:inline text-[11px] text-slate-500 dark:text-slate-400">
            · Qualitative Salt Analysis &amp; Volumetric Titration
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setChemSection('home');
              setAppSubView('chemistry-lab', 'home', { triggerAction: false });
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              chemSection === 'home'
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500'
            }`}
          >
            <Home className="h-3.5 w-3.5" />
            Sessions Home
          </button>
          <button
            type="button"
            onClick={() => {
              setChemSection('bench');
              setAppSubView('chemistry-lab', 'station:ws', { triggerAction: false });
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              chemSection === 'bench'
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Lab Workbench
          </button>
          <button
            type="button"
            onClick={handleSaveChemSessionSnapshot}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
            Save Snapshot
          </button>
          <button
            type="button"
            onClick={() => {
              setChemSection('docs');
              setAppSubView('chemistry-lab', 'docs', { triggerAction: false });
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              chemSection === 'docs'
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Docs
          </button>
        </div>
      </div>

      {chemSection === 'home' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FolderOpen className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
                  Saved Bench Sessions ({savedChemSessions.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Resume a saved test-tube rack snapshot or enter the live chemistry bench directly.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setChemSection('bench');
                  setAppSubView('chemistry-lab', 'station:ws', { triggerAction: false });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white"
              >
                Open Active Bench
              </button>
            </div>

            {savedChemSessions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50 p-5 text-center text-xs text-slate-500 dark:text-slate-400">
                No saved bench snapshots yet. Click &ldquo;Save Snapshot&rdquo; while mixing solutions to bookmark your test-tube rack, titration state, and observation notes.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {savedChemSessions.map((sess) => {
                  const occupied = (sess.snapshot.uprightSlots || []).filter((s) => Boolean(s.tube)).length;
                  return (
                    <div
                      key={sess.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 flex flex-col justify-between gap-3 hover:border-blue-500 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          applyHydratedChemState(sess.snapshot);
                          setChemSection('bench');
                          setStation('WS');
                          setAppSubView('chemistry-lab', 'station:ws', { triggerAction: false });
                        }}
                        className="text-left space-y-1"
                      >
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          {sess.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {occupied}/5 upright tubes · Burette {sess.snapshot.buretteVolumeMl?.toFixed(1) ?? '0.0'} mL
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {new Date(sess.updatedAt).toLocaleDateString()}
                        </div>
                      </button>
                      <div className="flex items-center justify-between border-t border-slate-200/70 dark:border-slate-800 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            applyHydratedChemState(sess.snapshot);
                            setChemSection('bench');
                            setStation('WS');
                            setAppSubView('chemistry-lab', 'station:ws', { triggerAction: false });
                          }}
                          className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                        >
                          Restore to Bench →
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            persistChemSessions(savedChemSessions.filter((item) => item.id !== sess.id))
                          }
                          aria-label={`Delete ${sess.title}`}
                          className="text-slate-400 hover:text-rose-600 p-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Predefined Qualitative Practicals
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Launch any syllabus radical confirmation practical directly on the LHS bench clamp.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {PREDEFINED_EXPERIMENTS.map((exp) => (
                <button
                  key={exp.id}
                  type="button"
                  onClick={() => handleLoadPredefinedExperiment(exp)}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 text-left hover:border-blue-500 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 transition-colors flex flex-col justify-between gap-2"
                >
                  <div className="space-y-1">
                    <div className="text-sm font-bold text-slate-900 dark:text-white">{exp.title}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{exp.aim}</div>
                  </div>
                  <div className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400 pt-1">
                    Mount on Bench →
                  </div>
                </button>
              ))}
            </div>

            <div className="pt-2 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Unknown Sample Sachets (C-10 to C-15)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {UNKNOWN_SALTS.map((salt) => (
                  <button
                    key={salt.id}
                    type="button"
                    onClick={() => handleLoadUnknownSalt(salt)}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-left hover:border-blue-500 transition-colors space-y-1"
                  >
                    <div className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                      {salt.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {salt.category}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {chemSection === 'docs' && (
        <InlineAppDocsPanel
          appId="chemistry-lab"
          onBackToHome={() => {
            setChemSection('home');
            setAppSubView('chemistry-lab', 'home', { triggerAction: false });
          }}
          onOpenEditor={() => {
            setChemSection('bench');
            setAppSubView('chemistry-lab', 'station:ws', { triggerAction: false });
          }}
          editorButtonLabel="Open Lab Workbench"
        />
      )}

      {chemSection === 'bench' && (
      <>
      {/* Main Workbench Grid Container matching the v1.14 Architectural Wireframe */}
      <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[680px]">
          {/* ================= LEFT COLUMN: STATION NAVIGATION (FULL FORM) ================= */}
          <div className="lg:col-span-3 xl:col-span-2 border-b lg:border-b-0 lg:border-r border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/70 flex flex-col">
            {/* Top-left Station Navigation Box */}
            <div className="border-b border-slate-300 dark:border-slate-700 px-3 py-2 flex items-center justify-between lg:flex-col lg:items-start lg:gap-0.5">
              <div className="font-mono text-[11px] font-bold tracking-wide text-slate-800 dark:text-slate-100">
                Station Navigation
              </div>
              <div className="font-mono text-xs font-semibold tabular-nums text-blue-700 dark:text-cyan-400">
                {Math.min(22, totalBenchUnits)}/22 Units
              </div>
            </div>

            {/* Full-Form Station Rail List */}
            <nav
              aria-label="Chemistry Lab Stations"
              className="flex lg:flex-col overflow-x-auto lg:overflow-x-visible p-1.5 gap-1 flex-1"
            >
              {leftStations.map((st) => {
                const isActive = station === st.code;
                return (
                  <button
                    key={st.code}
                    type="button"
                    onClick={() => {
                      setStation(st.code);
                      const mapSub: Record<StationCode, string> = {
                        WS: 'station:ws',
                        SS: 'station:ss',
                        TS: 'station:ts',
                        TL: 'station:tl',
                        AP: 'station:ap',
                        BN: 'station:bn',
                        SK: 'station:sk',
                        PT: 'station:pt',
                        IN: 'station:in',
                      };
                      setAppSubView('chemistry-lab', mapSub[st.code], { triggerAction: false });
                    }}
                    title={st.fullLabel}
                    className={`flex items-center justify-between gap-1.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition-colors shrink-0 whitespace-nowrap ${
                      isActive
                        ? 'bg-slate-900 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="truncate">{st.fullLabel}</span>
                    {st.badge && (
                      <span className="text-[10px] opacity-85 tabular-nums font-mono">
                        {st.badge}
                      </span>
                    )}
                    {st.code === 'BN' && activeTube?.isHeating && (
                      <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
                    )}
                    {st.code === 'PT' && (
                      <span className="h-2 w-2 rounded-full bg-cyan-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Quick Popups indicators at bottom of rail */}
            <div className="hidden lg:flex flex-col gap-1 border-t border-slate-200 dark:border-slate-800 p-1.5">
              <button
                type="button"
                onClick={() => setCalcPopupOpen((v) => !v)}
                className={`flex items-center justify-between rounded-md px-2 py-1.5 font-mono text-[10px] font-bold border transition-colors ${
                  calcPopupOpen
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-cyan-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span>Casio fx-82MS</span>
                <Calculator className="h-3 w-3 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => setTimerPopupOpen((v) => !v)}
                className={`flex items-center justify-between rounded-md px-2 py-1.5 font-mono text-[10px] font-bold border transition-colors ${
                  timerPopupOpen
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-cyan-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="tabular-nums">{formatClock(timerDisplayMs)}</span>
                <TimerIcon className="h-3 w-3 shrink-0" />
              </button>
            </div>
          </div>

          {/* ================= CENTER COLUMN: HEADER + STATION VIEW + RACK ================= */}
          <div className="lg:col-span-5 xl:col-span-6 border-b lg:border-b-0 lg:border-r border-slate-300 dark:border-slate-700 flex flex-col min-w-0">
            {/* Top Ribbon: ASAN / WORKSPACE* + Coordinates & Auxiliary Switchers */}
            <div className="border-b border-slate-300 dark:border-slate-700 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-slate-50/40 dark:bg-slate-900">
              <div className="flex items-center gap-3 min-w-0">
                <h1 className="font-mono text-sm sm:text-base font-bold tracking-wide text-slate-900 dark:text-white truncate">
                  ASAN / {station === 'WS' ? 'WORKSPACE*' : station === 'SS' ? "STUDENTS' SHELF" : station === 'TS' ? "TEACHERS' SHELF" : station === 'TL' ? 'APPARATUS TOOLKIT' : station === 'AP' ? 'APPARATUS INVENTORY' : station === 'BN' ? 'BUNSEN BURNER' : station === 'SK' ? 'SINK & RINSE' : station === 'PT' ? 'PIPETTE & BURETTE' : 'INDICATORS SHELF'}
                </h1>
                <span className="hidden sm:inline-flex items-center rounded border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-700 dark:text-cyan-400">
                  v1.14
                </span>
              </div>

              <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                <span className="text-slate-500 dark:text-slate-400">
                  {uprightCount}/5 UP · {dryPegCount}/5 DRY
                </span>
                <button
                  type="button"
                  onClick={() => setModalMode((m) => (m === 'codeblocks' ? null : 'codeblocks'))}
                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold transition-colors ${
                    modalMode === 'codeblocks'
                      ? 'border-cyan-600 bg-cyan-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Code className="h-3 w-3" />
                  Blocks
                </button>
                <button
                  type="button"
                  onClick={() => setModalMode((m) => (m === 'contributor_fx' ? null : 'contributor_fx'))}
                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold transition-colors ${
                    modalMode === 'contributor_fx'
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  Custom Spec
                </button>
              </div>
            </div>

            {/* Active Station Content */}
            <div className="flex-1 flex flex-col justify-between p-4 space-y-4 min-h-0">
              {/* -------- STATION WS: WORKSPACE (MAIN BENCH) -------- */}
              {station === 'WS' && (
                <>
                  {/* Top Bar of Main Stage: To REAGENT SHELF ⊕ | SMELL & SOUND telemetry */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setStation('SS')}
                        className="inline-flex items-center gap-2 rounded-lg border-2 border-slate-800 dark:border-slate-200 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono text-xs font-bold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <span>To REAGENT SHELF</span>
                        <span className="flex h-4 w-4 items-center justify-center rounded-full border border-slate-800 dark:border-slate-200 text-[11px]">
                          +
                        </span>
                      </button>

                      {/* Hand Indicator & quick Pour Source selector */}
                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-1 font-mono text-[11px]">
                        <Hand className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
                        <span className="font-bold text-slate-800 dark:text-slate-100">
                          ACTIVE: {activeHand}
                        </span>
                      </div>
                    </div>

                    {/* SMELL and SOUND Cards matching sketch top-right of center */}
                    <div className="flex flex-col gap-1.5 items-end">
                      <div className="flex items-center gap-2 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 font-mono text-[11px] min-w-[190px] justify-between">
                        <span className="font-bold text-slate-500 dark:text-slate-400">SMELL</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[140px]">
                          {activeReaction?.smell || 'None'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSoundEnabled((s) => !s)}
                        title="Click to toggle lab acoustic sound effects"
                        className="flex items-center gap-2 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 font-mono text-[11px] min-w-[190px] justify-between hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <span className="font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          SOUND
                          {soundEnabled ? (
                            <Volume2 className="h-3 w-3 text-blue-600 dark:text-cyan-400" />
                          ) : (
                            <VolumeX className="h-3 w-3 text-slate-400" />
                          )}
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[130px]">
                          {activeReaction?.sound || 'Quiet'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Center Active Clamped Tube(s) Stage on Datum Line */}
                  <div className="relative flex flex-col items-center justify-center py-2">
                    {/* Pour Animation Overlay */}
                    {pourAnim.active && (
                      <div className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-blue-300 dark:border-cyan-700 bg-blue-50 dark:bg-cyan-950/60 px-2.5 py-0.5 font-mono text-[10px] font-bold text-blue-700 dark:text-cyan-300 animate-pulse">
                        <Droplets className="h-3 w-3" />
                        <span>{pourAnim.label}</span>
                      </div>
                    )}

                    {/* Clamped Hands Display */}
                    <div className="flex items-end justify-center gap-10 min-h-[168px]">
                      {/* LHS Holder */}
                      <div
                        onClick={() => setActiveHand('LHS')}
                        className={`flex flex-col items-center cursor-pointer rounded-xl px-4 py-2 transition-all ${
                          activeHand === 'LHS'
                            ? 'ring-2 ring-blue-500/50 bg-blue-50/40 dark:bg-cyan-950/20'
                            : 'opacity-80 hover:opacity-100'
                        }`}
                      >
                        <div className="mb-1 font-mono text-[10px] font-bold tracking-wider text-slate-500 dark:text-slate-400">
                          LHS {activeHand === 'LHS' ? '★' : ''}
                        </div>
                        {lhsTube ? (
                          renderTestTubeVisual(lhsTube, lhsReaction, 'stage', activeHand === 'LHS')
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveHand('LHS');
                              handleTakeDryTubeIntoActiveHand();
                            }}
                            className="flex h-[148px] w-[58px] flex-col items-center justify-center rounded-b-full border-2 border-dashed border-slate-300 dark:border-slate-700 text-slate-400 hover:border-blue-500 hover:text-blue-600 transition-colors"
                          >
                            <Plus className="h-4 w-4" />
                            <span className="mt-1 font-mono text-[9px] font-bold text-center px-1">
                              TAKE DRY
                            </span>
                          </button>
                        )}
                      </div>

                      {/* RHS Holder */}
                      <div
                        onClick={() => setActiveHand('RHS')}
                        className={`flex flex-col items-center cursor-pointer rounded-xl px-4 py-2 transition-all ${
                          activeHand === 'RHS'
                            ? 'ring-2 ring-blue-500/50 bg-blue-50/40 dark:bg-cyan-950/20'
                            : 'opacity-80 hover:opacity-100'
                        }`}
                      >
                        <div className="mb-1 font-mono text-[10px] font-bold tracking-wider text-slate-500 dark:text-slate-400">
                          RHS {activeHand === 'RHS' ? '★' : ''}
                        </div>
                        {rhsTube ? (
                          renderTestTubeVisual(rhsTube, rhsReaction, 'stage', activeHand === 'RHS')
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveHand('RHS');
                              handleTakeDryTubeIntoActiveHand();
                            }}
                            className="flex h-[148px] w-[58px] flex-col items-center justify-center rounded-b-full border-2 border-dashed border-slate-300 dark:border-slate-700 text-slate-400 hover:border-blue-500 hover:text-blue-600 transition-colors"
                          >
                            <Plus className="h-4 w-4" />
                            <span className="mt-1 font-mono text-[9px] font-bold text-center px-1">
                              TAKE DRY
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Horizontal Workbench Datum Line (matching sketch under clamped test tube) */}
                    <div className="w-64 sm:w-80 border-b-2 border-slate-700 dark:border-slate-400 mt-0.5" />

                    {/* Active Tube Live Composition & Reaction Readout */}
                    <div className="mt-2.5 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 px-3 py-2 text-xs">
                      {activeTube ? (
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {activeHand}: {activeTube.salt ? `${activeTube.salt.label} (${activeTube.salt.name})` : 'No Salt'}{' '}
                              · {(activeReaction?.liquidVolumeMl || 0).toFixed(1)} mL
                            </span>
                            <span className="text-[11px] text-blue-700 dark:text-cyan-400">
                              {activeTube.reagents.length > 0
                                ? activeTube.reagents.join(', ')
                                : 'No extra reagent'}
                              {activeTube.indicator ? ` · ${activeTube.indicator}` : ''}
                            </span>
                          </div>
                          {activeReaction && activeReaction.observations.length > 0 && (
                            <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
                              {activeReaction.observations[activeReaction.observations.length - 1]}
                            </p>
                          )}
                          {activeReaction?.precipitate && (
                            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                              Precipitate: {activeReaction.precipitate}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {activeHand} is currently empty. Click TAKE DRY above, pick a DRY inverted peg below, or pick an upright rack tube.
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* -------- STATION SS: STUDENTS' REAGENTS SHELF (DIVIDED 3-TIER RACK + ACTION RAIL) -------- */}
              {station === 'SS' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                    <div>
                      <h2 className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                        Students&apos; Shelf — Divided Reagent &amp; Unknown Samples Rack
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Select any bottle/beaker/salt jar, then dispense into {activeHand} using Drop Wise, Pinch, or Refill.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setStation('TS');
                        setAppSubView('chemistry-lab', 'station:ts', { triggerAction: false });
                      }}
                      className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1.5 font-mono text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100"
                    >
                      Teachers&apos; Shelf →
                    </button>
                  </div>

                  {/* Divided Grid: Left 3-Tier Lab Bench Rack + Right Action Column */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    <div className="md:col-span-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-3">
                      {/* Top Corner Wash Bottle: DST H2O */}
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedShelfItem({ source: 'student', id: 'dst_h2o', label: 'Distilled H₂O', kind: 'wash' });
                            handleAddWater(4);
                          }}
                          className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 font-mono text-xs font-bold transition-colors ${
                            selectedShelfItem.id === 'dst_h2o'
                              ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-200'
                              : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
                          }`}
                        >
                          <Droplets className="h-4 w-4 text-sky-500" />
                          <span>DST H₂O</span>
                          <span className="text-[10px] opacity-75 tabular-nums">({shelfFillPct.dst_h2o ?? 100}%)</span>
                        </button>
                        <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                          Selected: <strong className="text-slate-900 dark:text-white">{selectedShelfItem.label}</strong>
                        </span>
                      </div>

                      {/* Tier 1: DIL. HCl, DIL. NaOH, DIL. NH4OH, AgCl */}
                      <div className="border-b-2 border-slate-400 dark:border-slate-600 pb-2">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {['dil_hcl', 'dil_naoh', 'dil_nh4oh', 'agcl_soln'].map((id) => {
                            const reg = STUDENT_REAGENTS.find((r) => r.id === id)!;
                            const isSel = selectedShelfItem.id === reg.id;
                            const pct = shelfFillPct[reg.id] ?? 100;
                            return (
                              <button
                                key={reg.id}
                                type="button"
                                onClick={() => {
                                  setSelectedShelfItem({ source: 'student', id: reg.id, label: reg.formula, kind: reg.kind });
                                  handleAddReagent(reg.id);
                                }}
                                className={`flex flex-col items-center rounded-lg border p-2 transition-colors ${
                                  isSel
                                    ? 'border-blue-600 bg-blue-50/80 dark:bg-blue-950/50 ring-1 ring-blue-500/30'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-400'
                                }`}
                              >
                                <div className="relative h-12 w-9 rounded-b-md border-2 border-slate-600 dark:border-slate-400 overflow-hidden bg-slate-100/70 dark:bg-slate-800/60">
                                  <div style={{ height: `${Math.max(8, pct * 0.85)}%` }} className="absolute bottom-0 inset-x-0 bg-sky-300/45 dark:bg-cyan-500/30" />
                                  <span className="relative z-10 flex h-full items-center justify-center font-mono text-[9px] font-extrabold text-slate-900 dark:text-white px-0.5 text-center leading-tight">
                                    {reg.formula}
                                  </span>
                                </div>
                                <span className="mt-1 font-mono text-[9px] text-slate-500 tabular-nums">{pct.toFixed(0)}%</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Tier 2: DIL. HNO3, BaCl2, FeCl3, AgNO3 */}
                      <div className="border-b-2 border-slate-400 dark:border-slate-600 pb-2">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {['dil_hno3', 'bacl2', 'fecl3', 'agno3'].map((id) => {
                            const reg = STUDENT_REAGENTS.find((r) => r.id === id)!;
                            const isSel = selectedShelfItem.id === reg.id;
                            const pct = shelfFillPct[reg.id] ?? 100;
                            return (
                              <button
                                key={reg.id}
                                type="button"
                                onClick={() => {
                                  setSelectedShelfItem({ source: 'student', id: reg.id, label: reg.formula, kind: reg.kind });
                                  handleAddReagent(reg.id);
                                }}
                                className={`flex flex-col items-center rounded-lg border p-2 transition-colors ${
                                  isSel
                                    ? 'border-blue-600 bg-blue-50/80 dark:bg-blue-950/50 ring-1 ring-blue-500/30'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-400'
                                }`}
                              >
                                <div className="relative h-12 w-9 rounded-b-md border-2 border-slate-600 dark:border-slate-400 overflow-hidden bg-slate-100/70 dark:bg-slate-800/60">
                                  <div style={{ height: `${Math.max(8, pct * 0.85)}%` }} className={`absolute bottom-0 inset-x-0 ${id === 'fecl3' ? 'bg-amber-400/55' : 'bg-sky-300/45 dark:bg-cyan-500/30'}`} />
                                  <span className="relative z-10 flex h-full items-center justify-center font-mono text-[9px] font-extrabold text-slate-900 dark:text-white px-0.5 text-center leading-tight">
                                    {reg.formula}
                                  </span>
                                </div>
                                <span className="mt-1 font-mono text-[9px] text-slate-500 tabular-nums">{pct.toFixed(0)}%</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Tier 3: Unknown Jars & Beakers (C-14, C-15, C-10, C-11) */}
                      <div className="border-b-2 border-slate-400 dark:border-slate-600 pb-2">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {['c14', 'c15', 'c10', 'c11'].map((sid) => {
                            const salt = UNKNOWN_SALTS.find((s) => s.id === sid)!;
                            const isSel = selectedShelfItem.id === salt.id;
                            const pct = shelfFillPct[salt.id] ?? 100;
                            const isBeaker = salt.type === 'acid_beaker' || salt.type === 'base_beaker';
                            return (
                              <button
                                key={salt.id}
                                type="button"
                                onClick={() => {
                                  setSelectedShelfItem({ source: 'salt', id: salt.id, label: salt.label, kind: isBeaker ? 'liquid' : 'solid' });
                                  handleAddSalt(salt);
                                }}
                                className={`flex flex-col items-center rounded-lg border p-2 transition-colors ${
                                  isSel
                                    ? 'border-blue-600 bg-blue-50/80 dark:bg-blue-950/50 ring-1 ring-blue-500/30'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-400'
                                }`}
                              >
                                <div className={`relative h-12 w-10 border-2 border-slate-600 dark:border-slate-400 overflow-hidden ${isBeaker ? 'rounded-b-md border-t-0' : 'rounded-sm'} bg-slate-100/70 dark:bg-slate-800/60`}>
                                  <div style={{ height: `${Math.max(12, pct * 0.45)}%`, backgroundColor: salt.defaultColor }} className="absolute bottom-0 inset-x-0 opacity-75" />
                                  <span className="relative z-10 flex h-full items-center justify-center font-mono text-[10px] font-extrabold text-slate-900 dark:text-white">
                                    {salt.label}
                                  </span>
                                </div>
                                <span className="mt-1 font-mono text-[9px] text-slate-500 truncate max-w-full">
                                  {isBeaker ? 'Beaker' : 'Solid Jar'} · {pct.toFixed(0)}%
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Additional Bench Reagents & Known Salts */}
                      <details className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2">
                        <summary className="cursor-pointer font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300">
                          Additional Known Salts &amp; Student Bench Reagents ({KNOWN_SALTS.length + 7})
                        </summary>
                        <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                          {STUDENT_REAGENTS.filter((r) => !['dst_h2o', 'dil_hcl', 'dil_naoh', 'dil_nh4oh', 'agcl_soln', 'dil_hno3', 'bacl2', 'fecl3', 'agno3'].includes(r.id)).map((reg) => (
                            <button
                              key={reg.id}
                              type="button"
                              onClick={() => {
                                setSelectedShelfItem({ source: 'student', id: reg.id, label: reg.formula, kind: reg.kind });
                                handleAddReagent(reg.id);
                              }}
                              className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-left font-mono text-[10px] font-bold hover:bg-blue-50 dark:hover:bg-slate-800"
                            >
                              {reg.formula}
                            </button>
                          ))}
                          {[...KNOWN_SALTS, ...UNKNOWN_SALTS.filter((s) => s.id === 'c12' || s.id === 'c13')].map((salt) => (
                            <button
                              key={salt.id}
                              type="button"
                              onClick={() => {
                                setSelectedShelfItem({ source: 'salt', id: salt.id, label: salt.label, kind: 'solid' });
                                handleAddSalt(salt);
                              }}
                              className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-left font-mono text-[10px] font-bold hover:bg-blue-50 dark:hover:bg-slate-800 truncate"
                            >
                              {salt.label} · {salt.name}
                            </button>
                          ))}
                        </div>
                      </details>
                    </div>

                    {/* Right Side Shelf Action Controls matching Sketch: TO WORKSPACE / REFILL / DROP WISE (HOLD) / PINCH */}
                    <div className="md:col-span-3 flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setStation('WS');
                          setAppSubView('chemistry-lab', 'station:ws', { triggerAction: false });
                        }}
                        className="rounded-lg border-2 border-slate-800 dark:border-slate-200 bg-slate-900 dark:bg-cyan-500 px-3 py-2.5 font-mono text-xs font-extrabold text-white dark:text-slate-950 hover:opacity-90"
                      >
                        TO WORKSPACE
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShelfFillPct((prev) => ({ ...prev, [selectedShelfItem.id]: 100 }));
                          setBenchNotice(`Refilled ${selectedShelfItem.label} to 100%.`);
                        }}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 font-mono text-xs font-extrabold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        REFILL
                      </button>
                      <button
                        type="button"
                        onPointerDown={startDropWiseHold}
                        onPointerUp={stopDropWiseHold}
                        onPointerLeave={stopDropWiseHold}
                        onPointerCancel={stopDropWiseHold}
                        className="rounded-lg border border-sky-600 bg-sky-600 px-3 py-3 font-mono text-xs font-extrabold text-white hover:bg-sky-700 select-none active:scale-95 transition-transform"
                      >
                        DROP WISE (HOLD)
                      </button>
                      <button
                        type="button"
                        onClick={() => dispenseSelectedShelfSingleStep('pinch')}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 font-mono text-xs font-extrabold text-slate-900 dark:text-white hover:bg-amber-50 dark:hover:bg-slate-800"
                      >
                        PINCH (SOLID)
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* -------- STATION TS: TEACHERS' SHELF (SEPARATE DIVIDED 3-TIER RACK + ACTION RAIL) -------- */}
              {station === 'TS' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                    <div>
                      <h2 className="font-mono text-sm font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                        <ShieldAlert className="h-4 w-4" />
                        Teachers&apos; Shelf — Concentrated &amp; Special Reagents
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Separate upper/fume bench section dispensing directly into {activeHand}.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setStation('SS');
                        setAppSubView('chemistry-lab', 'station:ss', { triggerAction: false });
                      }}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 font-mono text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      ← Students&apos; Shelf
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    <div className="md:col-span-9 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-3">
                      {/* Tier 1: NH4Cl, (NH4)2CO3, K2CrO4, KI */}
                      <div className="border-b-2 border-slate-400 dark:border-slate-600 pb-2">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {['nh4cl_reagent', 'nh4_2co3', 'k2cro4', 'ki_reagent'].map((id) => {
                            const reg = STRONG_REAGENTS.find((r) => r.id === id)!;
                            const isSel = selectedShelfItem.id === reg.id;
                            const pct = shelfFillPct[reg.id] ?? 100;
                            return (
                              <button
                                key={reg.id}
                                type="button"
                                onClick={() => {
                                  setSelectedShelfItem({ source: 'teacher', id: reg.id, label: reg.formula, kind: reg.kind });
                                  handleAddReagent(reg.id);
                                }}
                                title={`${reg.name} — ${reg.hazard}`}
                                className={`flex flex-col items-center rounded-lg border p-2 transition-colors ${
                                  isSel
                                    ? 'border-rose-600 bg-rose-50/80 dark:bg-rose-950/50 ring-1 ring-rose-500/30'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-rose-400'
                                }`}
                              >
                                <div className="relative h-12 w-9 rounded-b-md border-2 border-slate-600 dark:border-slate-400 overflow-hidden bg-slate-100/70 dark:bg-slate-800/60">
                                  <div style={{ height: `${Math.max(10, pct * 0.8)}%` }} className={`absolute bottom-0 inset-x-0 ${id === 'k2cro4' ? 'bg-yellow-400/60' : 'bg-rose-300/35'}`} />
                                  <span className="relative z-10 flex h-full items-center justify-center font-mono text-[9px] font-extrabold text-slate-900 dark:text-white px-0.5 text-center leading-tight">
                                    {reg.formula}
                                  </span>
                                </div>
                                <span className="mt-1 font-mono text-[9px] text-slate-500 tabular-nums">{pct.toFixed(0)}%</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Tier 2: K2HgI4 (Nessler's), CONC. HCl, CONC. H2SO4, CONC. HNO3 */}
                      <div className="border-b-2 border-slate-400 dark:border-slate-600 pb-2">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {['nesslers', 'conc_hcl', 'conc_h2so4', 'conc_hno3'].map((id) => {
                            const reg = STRONG_REAGENTS.find((r) => r.id === id)!;
                            const isSel = selectedShelfItem.id === reg.id;
                            const pct = shelfFillPct[reg.id] ?? 100;
                            return (
                              <button
                                key={reg.id}
                                type="button"
                                onClick={() => {
                                  setSelectedShelfItem({ source: 'teacher', id: reg.id, label: reg.formula, kind: reg.kind });
                                  handleAddReagent(reg.id);
                                }}
                                title={`${reg.name} — ${reg.hazard}`}
                                className={`flex flex-col items-center rounded-lg border p-2 transition-colors ${
                                  isSel
                                    ? 'border-rose-600 bg-rose-50/80 dark:bg-rose-950/50 ring-1 ring-rose-500/30'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-rose-400'
                                }`}
                              >
                                <div className="relative h-12 w-9 rounded-b-md border-2 border-slate-600 dark:border-slate-400 overflow-hidden bg-slate-100/70 dark:bg-slate-800/60">
                                  <div style={{ height: `${Math.max(10, pct * 0.8)}%` }} className="absolute bottom-0 inset-x-0 bg-amber-300/40" />
                                  <span className="relative z-10 flex h-full items-center justify-center font-mono text-[9px] font-extrabold text-slate-900 dark:text-white px-0.5 text-center leading-tight">
                                    {reg.formula}
                                  </span>
                                </div>
                                <span className="mt-1 font-mono text-[9px] text-slate-500 tabular-nums">{pct.toFixed(0)}%</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Tier 3: Na2CO3, KMnO4, MnO2, Conc. NaOH */}
                      <div className="border-b-2 border-slate-400 dark:border-slate-600 pb-2">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {['na2co3_reagent', 'kmno4', 'mno2', 'conc_naoh'].map((id) => {
                            const reg = STRONG_REAGENTS.find((r) => r.id === id)!;
                            const isSel = selectedShelfItem.id === reg.id;
                            const pct = shelfFillPct[reg.id] ?? 100;
                            return (
                              <button
                                key={reg.id}
                                type="button"
                                onClick={() => {
                                  setSelectedShelfItem({ source: 'teacher', id: reg.id, label: reg.formula, kind: reg.kind });
                                  handleAddReagent(reg.id);
                                }}
                                title={`${reg.name} — ${reg.hazard}`}
                                className={`flex flex-col items-center rounded-lg border p-2 transition-colors ${
                                  isSel
                                    ? 'border-rose-600 bg-rose-50/80 dark:bg-rose-950/50 ring-1 ring-rose-500/30'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-rose-400'
                                }`}
                              >
                                <div className="relative h-12 w-9 rounded-b-md border-2 border-slate-600 dark:border-slate-400 overflow-hidden bg-slate-100/70 dark:bg-slate-800/60">
                                  <div
                                    style={{ height: `${Math.max(10, pct * 0.8)}%` }}
                                    className={`absolute bottom-0 inset-x-0 ${
                                      id === 'kmno4'
                                        ? 'bg-purple-600/65'
                                        : id === 'mno2'
                                          ? 'bg-slate-700/80'
                                          : 'bg-slate-300/60'
                                    }`}
                                  />
                                  <span className="relative z-10 flex h-full items-center justify-center font-mono text-[9px] font-extrabold text-slate-900 dark:text-white px-0.5 text-center leading-tight">
                                    {reg.formula}
                                  </span>
                                </div>
                                <span className="mt-1 font-mono text-[9px] text-slate-500 tabular-nums">{pct.toFixed(0)}%</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Right Side Shelf Action Controls: TO WORKSPACE / REFILL / DROP WISE (HOLD) / PINCH */}
                    <div className="md:col-span-3 flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setStation('WS');
                          setAppSubView('chemistry-lab', 'station:ws', { triggerAction: false });
                        }}
                        className="rounded-lg border-2 border-slate-800 dark:border-slate-200 bg-slate-900 dark:bg-cyan-500 px-3 py-2.5 font-mono text-xs font-extrabold text-white dark:text-slate-950 hover:opacity-90"
                      >
                        TO WORKSPACE
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShelfFillPct((prev) => ({ ...prev, [selectedShelfItem.id]: 100 }));
                          setBenchNotice(`Refilled ${selectedShelfItem.label} to 100%.`);
                        }}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 font-mono text-xs font-extrabold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        REFILL
                      </button>
                      <button
                        type="button"
                        onPointerDown={startDropWiseHold}
                        onPointerUp={stopDropWiseHold}
                        onPointerLeave={stopDropWiseHold}
                        onPointerCancel={stopDropWiseHold}
                        className="rounded-lg border border-rose-600 bg-rose-600 px-3 py-3 font-mono text-xs font-extrabold text-white hover:bg-rose-700 select-none active:scale-95 transition-transform"
                      >
                        DROP WISE (HOLD)
                      </button>
                      <button
                        type="button"
                        onClick={() => dispenseSelectedShelfSingleStep('pinch')}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 font-mono text-xs font-extrabold text-slate-900 dark:text-white hover:bg-amber-50 dark:hover:bg-slate-800"
                      >
                        PINCH (SOLID)
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* -------- STATION TL: TOOLKIT (APPARATUS + RESIZABLE CASIO FX-82MS + TIMER POPUPS) -------- */}
              {station === 'TL' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                    <div>
                      <h2 className="font-mono text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Wrench className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
                        Apparatus Toolkit &amp; Precision Popups
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Equip apparatus into Apparatus Inventory (max 8 slots) or open resizable Casio fx-82MS &amp; Timer popups.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStation('WS')}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-mono text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Back to Workspace
                    </button>
                  </div>

                  {/* Popup Launchers: Calculator & Timer */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setCalcPopupOpen((v) => !v)}
                      className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition-all ${
                        calcPopupOpen
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white">
                          <Calculator className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                            Casio fx-82MS Calculator Popup
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Full fx-82MS engine · Drag &amp; resize corner
                          </div>
                        </div>
                      </div>
                      <span className="rounded bg-blue-600 px-2.5 py-1 font-mono text-[10px] font-bold text-white">
                        {calcPopupOpen ? 'CLOSE' : 'OPEN'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTimerPopupOpen((v) => !v)}
                      className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition-all ${
                        timerPopupOpen
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-600 text-white">
                          <TimerIcon className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                            Lab Reaction Timer Popup
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Stopwatch &amp; reaction countdown · Resizable
                          </div>
                        </div>
                      </div>
                      <span className="rounded bg-amber-600 px-2.5 py-1 font-mono text-[10px] font-bold text-white">
                        {timerPopupOpen ? 'CLOSE' : 'OPEN'}
                      </span>
                    </button>
                  </div>

                  {/* Take Apparatus Catalog (adds to AP max 8 slots) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <span>Take / Return Laboratory Apparatus</span>
                      <span>
                        AP Used: {inventory.length}/{MAX_INVENTORY_SLOTS}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {APPARATUS_TOOLKIT_CATALOG.map((item) => {
                        const taken = inventory.some((i) => i.id === item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleToggleInventoryItem(item)}
                            className={`flex flex-col items-center justify-between rounded-lg border p-2.5 text-center transition-colors ${
                              taken
                                ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                                : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                            }`}
                          >
                            <ApparatusSvg
                              type={item.apparatusType}
                              kind={item.kind}
                              className="h-10 w-9 text-slate-800 dark:text-slate-200"
                            />
                            <div className="mt-1 font-mono text-[10px] font-bold leading-tight">
                              {item.name}
                            </div>
                            <span
                              className={`mt-1.5 rounded px-2 py-0.5 font-mono text-[9px] font-bold ${
                                taken
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {taken ? 'IN AP ✓' : '+ TAKE'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* -------- STATION AP: INVENTORY FULL INSPECTOR (MAX 8 SLOTS) -------- */}
              {station === 'AP' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                    <div>
                      <h2 className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                        Apparatus Inventory ({inventory.length}/{MAX_INVENTORY_SLOTS} Max Slots)
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Equipping Pipette or Burette unlocks Pipette &amp; Burette setup in the left rail.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setStation('TL')}
                        className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                      >
                        + Add from Toolkit
                      </button>
                      <button
                        type="button"
                        onClick={() => setStation('WS')}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-mono text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Back to Workspace
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {Array.from({ length: MAX_INVENTORY_SLOTS }, (_, idx) => {
                      const item = inventory[idx];
                      const isSel = item && selectedInventoryId === item.id;
                      if (!item) {
                        return (
                          <button
                            key={`empty-ap-${idx}`}
                            type="button"
                            onClick={() => setStation('TL')}
                            className="flex h-28 flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-700 text-slate-400 hover:border-blue-500 hover:text-blue-600 transition-colors"
                          >
                            <Plus className="h-4 w-4" />
                            <span className="mt-1 font-mono text-[10px] font-bold">
                              Slot {idx + 1} Empty
                            </span>
                          </button>
                        );
                      }
                      return (
                        <div
                          key={item.id}
                          onClick={() => {
                            setSelectedInventoryId(item.id);
                            if (item.apparatusType === 'pipette' || item.apparatusType === 'burette') {
                              setStation('PT');
                            }
                          }}
                          className={`relative flex h-28 flex-col items-center justify-between rounded-lg border p-2 cursor-pointer transition-colors ${
                            isSel
                              ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleInventoryItem(item);
                            }}
                            title="Remove from inventory"
                            className="absolute right-1 top-1 rounded p-0.5 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                          <ApparatusSvg
                            type={item.apparatusType}
                            kind={item.kind}
                            className="h-12 w-10 text-slate-800 dark:text-slate-100"
                          />
                          <div className="font-mono text-[10px] font-bold text-center text-slate-800 dark:text-slate-200 leading-tight">
                            {item.name}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* -------- STATION BN: BUNSEN BURNER -------- */}
              {station === 'BN' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                    <h2 className="font-mono text-sm font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                      <Flame className="h-4 w-4" />
                      Bunsen Burner Thermal Station ({activeHand})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setStation('WS')}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-mono text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Back to Workspace
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4">
                    <div className="flex flex-col items-center justify-center py-2">
                      {activeTube ? (
                        renderTestTubeVisual(activeTube, activeReaction, 'stage', true)
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleTakeDryTubeIntoActiveHand()}
                          className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white"
                        >
                          Mount DRY Tube into {activeHand}
                        </button>
                      )}
                    </div>

                    <div className="space-y-3">
                      <div className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100">
                        Active Hand Tube: {activeHand} ({activeTube?.salt?.name || 'Empty / Water'})
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveTube((t) => ({
                            ...t,
                            isHeating: !t.isHeating,
                            burnerFlameType,
                          }))
                        }
                        className={`w-full flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 font-mono text-xs font-bold text-white transition-colors ${
                          activeTube?.isHeating
                            ? 'bg-rose-600 hover:bg-rose-700'
                            : 'bg-amber-600 hover:bg-amber-700'
                        }`}
                      >
                        <Flame className="h-4 w-4" />
                        {activeTube?.isHeating ? 'EXTINGUISH BURNER' : 'IGNITE BUNSEN BURNER'}
                      </button>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setBurnerFlameType('blue');
                            if (activeTube) {
                              updateActiveTube((t) => ({ ...t, burnerFlameType: 'blue' }));
                            }
                          }}
                          className={`rounded-lg border px-3 py-2 font-mono text-[11px] font-bold ${
                            burnerFlameType === 'blue'
                              ? 'border-cyan-500 bg-cyan-50 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          Air Hole Open (Blue)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBurnerFlameType('yellow');
                            if (activeTube) {
                              updateActiveTube((t) => ({ ...t, burnerFlameType: 'yellow' }));
                            }
                          }}
                          className={`rounded-lg border px-3 py-2 font-mono text-[11px] font-bold ${
                            burnerFlameType === 'yellow'
                              ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          Safety Luminous (Yellow)
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Use blue oxidizing flame for NH₄Cl sublimation ring, PbI₂ recrystallization, and boiling H₂SO₄ vapor tests.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* -------- STATION SK: SINK (CLEAN LHS OR RHS TUBE -> HANGS INVERTED WET) -------- */}
              {station === 'SK' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                    <h2 className="font-mono text-sm font-bold text-sky-700 dark:text-cyan-400 flex items-center gap-1.5">
                      <Droplets className="h-4 w-4" />
                      Laboratory Sink &amp; Washing Basin
                    </h2>
                    <button
                      type="button"
                      onClick={() => setStation('WS')}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-mono text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Back to Workspace
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {(['LHS', 'RHS'] as HandSide[]).map((hand) => {
                      const tube = hand === 'LHS' ? lhsTube : rhsTube;
                      return (
                        <div
                          key={hand}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between font-mono text-xs font-bold">
                            <span>{hand} Hand Test Tube</span>
                            <span className={tube ? 'text-blue-600' : 'text-slate-400'}>
                              {tube ? (tube.salt?.label || 'Liquid/Empty') : 'Empty Hand'}
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={!tube}
                            onClick={() => handleCleanTube(hand)}
                            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-sky-600 px-3 py-2 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-40"
                          >
                            <Droplet className="h-4 w-4" />
                            Wash {hand} Tube → Rack Peg (WET)
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Washing flushes waste solutions cleanly and places the emptied tube inverted onto an available drying peg labeled WET. Press DRY in the action panel to dry WET tubes before reuse.
                  </p>
                </div>
              )}

              {/* -------- STATION PT: PIPETTE (20 mL) & BURETTE (100 mL) WORKFLOWS -------- */}
              {station === 'PT' && hasPipetteOrBurette && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                    <div>
                      <h2 className="font-mono text-sm font-bold text-blue-700 dark:text-cyan-400 flex items-center gap-1.5">
                        <Pipette className="h-4 w-4" />
                        Pipette &amp; Burette Precision Setup
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Exact calibrated volumetric scaling: 20.00 mL Pipette &amp; 100.00 mL Burette.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {inventory.some((i) => i.apparatusType === 'pipette') && (
                        <button
                          type="button"
                          onClick={() => setPtTab('pipette')}
                          className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold transition-colors ${
                            ptTab === 'pipette'
                              ? 'bg-emerald-600 text-white'
                              : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          Pipette (20 mL)
                        </button>
                      )}
                      {inventory.some((i) => i.apparatusType === 'burette') && (
                        <button
                          type="button"
                          onClick={() => setPtTab('burette')}
                          className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold transition-colors ${
                            ptTab === 'burette'
                              ? 'bg-blue-600 text-white'
                              : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          Burette (100 mL)
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setStation('WS')}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 font-mono text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Workspace
                      </button>
                    </div>
                  </div>

                  {/* PIPETTE WORKFLOW (20 mL) */}
                  {ptTab === 'pipette' && inventory.some((i) => i.apparatusType === 'pipette') && (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4">
                      {/* Visual Scaled 20 mL Pipette + Dipping Clickable Vessel Below */}
                      <div className="md:col-span-6 flex flex-col items-center justify-between py-2 relative">
                        <div className="font-mono text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mb-2">
                          Pipette Column: {pipetteDrawMl.toFixed(2)} / 20.00 mL {pipetteHeld ? '· HELD' : ''}
                        </div>

                        {/* Vertical 20 mL Volumetric Pipette */}
                        <div className="relative flex flex-col items-center z-10">
                          {pipetteHeld && (
                            <span className="mb-1 rounded bg-amber-500 px-2 py-0.5 font-mono text-[9px] font-bold text-white">
                              THUMB HOLD ON TOP
                            </span>
                          )}
                          {/* Upper suction tube */}
                          <div className="w-2.5 h-8 border-x-2 border-t-2 border-slate-700 dark:border-slate-300 bg-white/70 dark:bg-slate-900" />
                          {/* 20 mL Bulb body */}
                          <div className="relative w-12 h-28 rounded-xl border-2 border-slate-800 dark:border-slate-200 bg-slate-900/90 overflow-hidden flex items-center justify-center">
                            <div
                              style={{ height: `${Math.min(100, (pipetteDrawMl / 20) * 100)}%` }}
                              className="absolute bottom-0 inset-x-0 bg-cyan-500/55 transition-all duration-150"
                            />
                            {/* Calibration mark */}
                            <div className="absolute top-2 inset-x-1 border-t border-dashed border-amber-300" />
                            <span className="relative z-10 font-mono text-xs font-extrabold text-white text-center leading-tight">
                              20
                              <br />
                              mL
                            </span>
                          </div>
                          {/* Lower stem dipping into vessel */}
                          <div className="w-2 h-16 border-x-2 border-slate-700 dark:border-slate-300 bg-cyan-400/25 -mb-5 z-10" />
                        </div>

                        {/* Clickable Lower Vessel (Beaker / Conical Flask / Remove) */}
                        <button
                          type="button"
                          onClick={() => setPipetteVesselMenuOpen((v) => !v)}
                          title="Click vessel below to remove or swap Beaker / Conical Flask"
                          className="relative flex flex-col items-center justify-end w-36 h-24 rounded-lg border border-dashed border-slate-400 dark:border-slate-600 p-2 hover:border-blue-500 transition-colors"
                        >
                          {pipetteVessel.kind === 'none' ? (
                            <span className="font-mono text-[10px] text-slate-400 text-center">
                              No Vessel Placed
                              <br />
                              (Click to place)
                            </span>
                          ) : (
                            <div
                              className={`relative w-20 h-16 border-2 border-blue-700 dark:border-cyan-400 overflow-hidden ${
                                pipetteVessel.kind === 'conical_flask'
                                  ? 'rounded-b-xl [clip-path:polygon(30%_0%,70%_0%,100%_100%,0%_100%)]'
                                  : 'rounded-b-md border-t-0'
                              } bg-white/40 dark:bg-slate-900/60`}
                            >
                              <div
                                style={{ height: `${Math.min(92, (pipetteVessel.volumeMl / 100) * 100)}%` }}
                                className="absolute bottom-0 inset-x-0 bg-amber-700/45 dark:bg-sky-500/45 transition-all duration-150"
                              />
                              <span className="relative z-10 flex h-full items-center justify-center font-mono text-[9px] font-bold text-slate-900 dark:text-white px-1 text-center">
                                {pipetteVessel.volumeMl.toFixed(2)} mL
                              </span>
                            </div>
                          )}
                        </button>
                        <div className="mt-1 font-mono text-[10px] text-slate-600 dark:text-slate-300 text-center">
                          Click vessel: {pipetteVessel.kind === 'none' ? 'Empty Stand' : `${pipetteVessel.kind === 'conical_flask' ? 'Conical Flask' : 'Beaker'} · ${pipetteVessel.reagentLabel || 'Empty'}`}
                        </div>
                      </div>

                      {/* Right Controls: Press (Draw) + HOLD (Hold / Release) + Vessel Swap Picker */}
                      <div className="md:col-span-6 flex flex-col justify-between space-y-3">
                        <div className="flex flex-wrap items-center gap-3">
                          {/* Circular Press Button */}
                          <button
                            type="button"
                            onPointerDown={startPipettePress}
                            onPointerUp={stopPipettePress}
                            onPointerLeave={stopPipettePress}
                            onPointerCancel={stopPipettePress}
                            className="flex h-20 w-20 flex-col items-center justify-center rounded-full bg-slate-900 dark:bg-emerald-600 text-white font-mono text-xs font-extrabold shadow-md hover:opacity-95 active:scale-95 transition-transform select-none"
                          >
                            <span>Press</span>
                            <span className="text-[9px] font-normal opacity-80">Draw ↑</span>
                          </button>

                          {/* Square HOLD / Release Button */}
                          <button
                            type="button"
                            onClick={togglePipetteHoldOrRelease}
                            className={`flex h-20 w-24 flex-col items-center justify-center rounded-xl border-2 font-mono text-xs font-extrabold transition-colors ${
                              pipetteHeld
                                ? 'border-amber-600 bg-amber-500 text-white'
                                : 'border-emerald-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white hover:bg-emerald-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span>{pipetteHeld ? 'RELEASE ↓' : 'HOLD'}</span>
                            <span className="text-[9px] font-normal opacity-75">
                              {pipetteHeld ? 'Drain to vessel' : 'Retain level'}
                            </span>
                          </button>
                        </div>

                        <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                          1. Hold <strong>Press</strong> to draw liquid up into the 20.00 mL pipette.<br />
                          2. Click <strong>HOLD</strong> to retain level, then click the vessel below to swap to an Empty Conical Flask or Beaker.<br />
                          3. Click <strong>RELEASE ↓</strong> to drain accurately into the vessel below.
                        </p>

                        {pipetteVesselMenuOpen && (
                          <div className="rounded-lg border border-blue-200 dark:border-cyan-800 bg-white dark:bg-slate-900 p-2.5 space-y-2">
                            <div className="font-mono text-[10px] font-bold text-slate-700 dark:text-slate-200">
                              Select Vessel Below Pipette:
                            </div>
                            <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                              <button
                                type="button"
                                onClick={() => {
                                  setPipetteVessel({ kind: 'none', reagentId: '', reagentLabel: '', volumeMl: 0, indicatorId: null, shaken: false });
                                  setPipetteVesselMenuOpen(false);
                                }}
                                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                Remove Vessel
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPipetteVessel({ kind: 'beaker', reagentId: '', reagentLabel: 'Empty Beaker', volumeMl: 0, indicatorId: null, shaken: false });
                                  setPipetteVesselMenuOpen(false);
                                }}
                                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                Empty Beaker
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPipetteVessel({ kind: 'conical_flask', reagentId: '', reagentLabel: 'Empty Conical Flask', volumeMl: 0, indicatorId: 'phenolphthalein', shaken: false });
                                  setPipetteVesselMenuOpen(false);
                                }}
                                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                Empty Conical Flask
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPipetteVessel({ kind: 'beaker', reagentId: 'dil_hcl', reagentLabel: 'Dilute HCl (60 mL)', volumeMl: 60, indicatorId: null, shaken: false });
                                  setPipetteVesselMenuOpen(false);
                                }}
                                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                Beaker w/ Dil. HCl
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPipetteVessel({ kind: 'conical_flask', reagentId: 'dil_naoh', reagentLabel: 'Dilute NaOH (25 mL)', volumeMl: 25, indicatorId: 'phenolphthalein', shaken: false });
                                  setPipetteVesselMenuOpen(false);
                                }}
                                className="col-span-2 rounded border border-slate-200 dark:border-slate-700 px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                Conical Flask w/ Reagent + Phenolphthalein
                              </button>
                            </div>
                          </div>
                        )}

                        {inventory.some((i) => i.apparatusType === 'burette') && pipetteVessel.kind !== 'none' && pipetteVessel.volumeMl > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setBuretteVessel({ ...pipetteVessel });
                              setPtTab('burette');
                              setBenchNotice(`Moved ${pipetteVessel.volumeMl.toFixed(2)} mL vessel under the 100 mL Burette for titration.`);
                            }}
                            className="rounded-lg bg-blue-600 px-3 py-1.5 font-mono text-[11px] font-bold text-white hover:bg-blue-700"
                          >
                            Move Filled Vessel Under 100 mL Burette →
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* BURETTE WORKFLOW (100 mL) */}
                  {ptTab === 'burette' && inventory.some((i) => i.apparatusType === 'burette') && (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4">
                      {/* Left: 100 mL Graduated Burette + Drop Stream + Receiving Vessel */}
                      <div className="md:col-span-6 flex flex-col items-center justify-between py-1">
                        <div className="font-mono text-xs font-bold tabular-nums text-blue-700 dark:text-cyan-400 mb-2">
                          Delivered: {buretteVolumeMl.toFixed(2)} mL · Left: {(100 - buretteVolumeMl).toFixed(2)} mL
                        </div>

                        {/* 100 mL Vertical Burette */}
                        <div className="relative flex flex-col items-center">
                          <div className="relative w-12 h-36 rounded-lg border-2 border-slate-800 dark:border-slate-200 bg-slate-900 overflow-hidden flex items-center justify-center">
                            <div
                              style={{ height: `${Math.max(0, 100 - buretteVolumeMl)}%` }}
                              className="absolute bottom-0 inset-x-0 bg-sky-500/60 transition-all duration-150"
                            />
                            {/* Tick marks */}
                            {[20, 40, 60, 80].map((pct) => (
                              <div key={pct} style={{ top: `${pct}%` }} className="absolute left-0 w-2.5 border-t border-white/60" />
                            ))}
                            <span className="relative z-10 font-mono text-xs font-extrabold text-white text-center leading-tight">
                              100
                              <br />
                              mL
                            </span>
                          </div>
                          {/* Narrow burette nozzle tip */}
                          <div className="w-1.5 h-5 bg-slate-800 dark:bg-slate-200" />
                          {/* Animated drop stream when valve rotated open */}
                          <div className="h-5 flex flex-col items-center justify-center">
                            {buretteValveDeg > 0 && buretteVolumeMl < 100 && (
                              <span className="h-2 w-2 rounded-full bg-sky-500 animate-ping" />
                            )}
                          </div>
                        </div>

                        {/* Clickable Collecting Beaker / Conical Flask below Burette */}
                        <button
                          type="button"
                          onClick={() => setBuretteVesselMenuOpen((v) => !v)}
                          title="Click collecting vessel to remove or place a different Beaker / Conical Flask"
                          className={`relative flex flex-col items-center justify-end w-36 h-24 rounded-lg border border-dashed border-slate-400 dark:border-slate-600 p-2 hover:border-blue-500 transition-transform ${
                            ptShakeAnim ? 'animate-bounce' : ''
                          }`}
                        >
                          {buretteVessel.kind === 'none' ? (
                            <span className="font-mono text-[10px] text-slate-400 text-center">
                              No Vessel Placed
                              <br />
                              (Click to place)
                            </span>
                          ) : (
                            <div
                              className={`relative w-24 h-16 border-2 border-blue-700 dark:border-cyan-400 overflow-hidden ${
                                buretteVessel.kind === 'conical_flask'
                                  ? 'rounded-b-xl [clip-path:polygon(28%_0%,72%_0%,100%_100%,0%_100%)]'
                                  : 'rounded-b-md border-t-0'
                              } bg-white/40 dark:bg-slate-900/60`}
                            >
                              <div
                                style={{
                                  height: `${Math.min(92, (buretteVessel.volumeMl / 120) * 100)}%`,
                                  backgroundColor:
                                    buretteVessel.indicatorId === 'phenolphthalein' && buretteVolumeMl >= 19.8
                                      ? buretteVolumeMl <= 21.2
                                        ? 'rgba(244, 114, 182, 0.55)'
                                        : 'rgba(219, 39, 119, 0.85)'
                                      : 'rgba(56, 189, 248, 0.4)',
                                }}
                                className="absolute bottom-0 inset-x-0 transition-all duration-200"
                              />
                              <span className="relative z-10 flex h-full items-center justify-center font-mono text-[9px] font-bold text-slate-900 dark:text-white px-1 text-center">
                                {buretteVessel.volumeMl.toFixed(2)} mL
                              </span>
                            </div>
                          )}
                        </button>
                        <div className="mt-1 font-mono text-[10px] text-slate-600 dark:text-slate-300 text-center">
                          {buretteVessel.kind === 'none'
                            ? 'Click vessel box above to place flask/beaker'
                            : `${buretteVessel.kind === 'conical_flask' ? 'Conical Flask' : 'Beaker'} · ${
                                buretteVessel.indicatorId === 'phenolphthalein' && buretteVolumeMl >= 19.8 && buretteVolumeMl <= 21.2
                                  ? 'Pale Pink Endpoint!'
                                  : buretteVessel.reagentLabel
                              }`}
                        </div>
                      </div>

                      {/* Right Controls: Rotate Stopcock Flow Control + Shake + Vessel Chooser */}
                      <div className="md:col-span-6 flex flex-col justify-between space-y-3">
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2.5">
                          <div className="flex items-center justify-between font-mono text-xs font-bold">
                            <span>Rotate to open / close burette mouth</span>
                            <span className="tabular-nums text-blue-600 dark:text-cyan-400">
                              {buretteValveDeg === 0 ? 'Closed (0°)' : `Open ${buretteValveDeg}°`}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            {/* Visual Rotary Valve Dial */}
                            <button
                              type="button"
                              onClick={() => setBuretteValveDeg((d) => (d === 0 ? 30 : d < 60 ? 60 : d < 90 ? 90 : 0))}
                              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-slate-950 text-white border-2 border-cyan-500 shadow-sm hover:scale-105 transition-transform"
                              title="Click to step rotary stopcock angle (0° -> 30° -> 60° -> 90° capped)"
                            >
                              <div
                                style={{ transform: `rotate(${buretteValveDeg}deg)` }}
                                className="w-10 h-2 rounded-full bg-cyan-400 transition-transform"
                              />
                            </button>
                            <div className="flex-1 space-y-1">
                              <input
                                type="range"
                                min={0}
                                max={90}
                                step={15}
                                value={buretteValveDeg}
                                onChange={(e) => setBuretteValveDeg(Number(e.target.value))}
                                className="w-full accent-blue-600"
                              />
                              <div className="flex justify-between font-mono text-[9px] text-slate-500">
                                <span>Closed</span>
                                <span>Slow Drops</span>
                                <span>Max (Capped)</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setPtShakeAnim(true);
                              setBuretteVessel((v) => ({ ...v, shaken: true }));
                              playSoundTone('fizz');
                              window.setTimeout(() => setPtShakeAnim(false), 600);
                              setBenchNotice('Swirled vessel under burette to mix incoming titrant drops.');
                            }}
                            className="rounded-xl border border-emerald-600 bg-white dark:bg-slate-900 py-2.5 font-mono text-xs font-extrabold text-slate-900 dark:text-white hover:bg-emerald-50 dark:hover:bg-slate-800"
                          >
                            Shake Vessel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setBuretteValveDeg(0);
                              setBuretteVolumeMl(0);
                              setBuretteStopcockOpen(false);
                              setBenchNotice('Refilled 100.00 mL Burette to zero mark (0.00 mL).');
                            }}
                            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 py-2.5 font-mono text-xs font-extrabold hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            Refill / Zero 0.00
                          </button>
                        </div>

                        {buretteVesselMenuOpen && (
                          <div className="rounded-lg border border-blue-200 dark:border-cyan-800 bg-white dark:bg-slate-900 p-2.5 space-y-2">
                            <div className="font-mono text-[10px] font-bold">Swap Collecting Vessel:</div>
                            <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                              <button
                                type="button"
                                onClick={() => {
                                  setBuretteValveDeg(0);
                                  setBuretteVessel({ kind: 'none', reagentId: '', reagentLabel: '', volumeMl: 0, indicatorId: null, shaken: false });
                                  setBuretteVesselMenuOpen(false);
                                }}
                                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1"
                              >
                                Remove Vessel
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setBuretteVessel({ kind: 'conical_flask', reagentId: 'dil_hcl', reagentLabel: '20 mL HCl + Indicator', volumeMl: 20, indicatorId: 'phenolphthalein', shaken: false });
                                  setBuretteVesselMenuOpen(false);
                                }}
                                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1"
                              >
                                Conical Flask (Analyte)
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setBuretteVessel({ kind: 'beaker', reagentId: '', reagentLabel: 'Empty Beaker', volumeMl: 0, indicatorId: null, shaken: false });
                                  setBuretteVesselMenuOpen(false);
                                }}
                                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1"
                              >
                                Empty Beaker
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setBuretteVessel({ kind: 'conical_flask', reagentId: '', reagentLabel: 'Empty Conical Flask', volumeMl: 0, indicatorId: null, shaken: false });
                                  setBuretteVesselMenuOpen(false);
                                }}
                                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1"
                              >
                                Empty Conical Flask
                              </button>
                            </div>
                          </div>
                        )}

                        {buretteStopcockOpen && (
                          <span className="text-[10px] font-mono text-amber-600">Calibrated {buretteReagentId} titrant ready</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* -------- STATION IN: INDICATORS SHELF -------- */}
              {station === 'IN' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                    <h2 className="font-mono text-sm font-bold text-purple-700 dark:text-purple-400 flex items-center gap-1.5">
                      <FlaskConical className="h-4 w-4" />
                      Acid-Base Indicators Shelf ({activeHand})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setStation('WS')}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-mono text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Back to Workspace
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {INDICATORS.map((ind) => {
                      const active = activeTube?.indicator === ind.id;
                      return (
                        <button
                          key={ind.id}
                          type="button"
                          onClick={() => handleSetIndicator(ind.id)}
                          className={`flex items-center justify-between rounded-xl border p-3 text-left transition-colors ${
                            active
                              ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/40'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              style={{ backgroundColor: ind.color }}
                              className="h-4 w-4 rounded-full border border-slate-400 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                                {ind.name}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {ind.hint}
                              </div>
                            </div>
                          </div>
                          <span className="shrink-0 rounded bg-purple-600 px-2.5 py-1 text-[10px] font-bold text-white">
                            {active ? 'Remove' : '1 Drop'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ================= LOWER SECTION (ALWAYS VISIBLE IN WS): 2-TIER 5-SLOT TEST TUBE RACK ================= */}
              <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-3">
                {/* Status Banner */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="text-slate-700 dark:text-slate-300 truncate">{benchNotice}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <label className="text-slate-500 dark:text-slate-400">Pour src:</label>
                    <select
                      value={sourceChoiceForPour}
                      onChange={(e) => setSourceChoiceForPour(e.target.value)}
                      className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[11px] font-semibold"
                    >
                      <option value="water">Wash Beaker H₂O</option>
                      {lhsTube && rhsTube && (
                        <option value="other_hand">
                          {activeHand === 'LHS' ? 'RHS' : 'LHS'} → {activeHand}
                        </option>
                      )}
                      {uprightSlots
                        .filter((s) => s.tube)
                        .map((s) => (
                          <option key={s.slotNo} value={`slot_${s.slotNo}`}>
                            Upright #{s.slotNo} ({s.tube?.salt?.label || 'Soln'})
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                {/* TIER 1: 5 UPRIGHT SLOTS HOLDING REAGENTS / REACTIONS */}
                <div className="relative pt-2">
                  <div className="absolute left-2 right-2 top-8 h-1.5 rounded-full border border-slate-500 dark:border-slate-500 bg-slate-300 dark:bg-slate-700 pointer-events-none" />
                  <div className="relative z-10 grid grid-cols-5 gap-2 items-end">
                    {uprightSlots.map((slot) => {
                      const rx = slot.tube ? computeReaction(slot.tube, contribChemRules) : null;
                      return (
                        <button
                          key={slot.slotNo}
                          type="button"
                          onClick={() => handlePickUprightSlot(slot.slotNo)}
                          title={
                            slot.tube
                              ? `Slot #${slot.slotNo}: ${slot.tube.salt?.name || 'Solution'} — Click to pick into ${activeHand}`
                              : `Empty upright slot #${slot.slotNo} — Click to rack ${activeHand} tube here`
                          }
                          className="group flex flex-col items-center justify-end min-h-[118px] pb-1 rounded-lg hover:bg-white/80 dark:hover:bg-slate-900/80 transition-colors"
                        >
                          {slot.tube ? (
                            <>
                              {renderTestTubeVisual(slot.tube, rx, 'rack', false)}
                              <span className="mt-1 font-mono text-[9px] font-bold text-slate-700 dark:text-slate-300 truncate max-w-full px-1">
                                #{slot.slotNo} {slot.tube.salt?.label || 'SOLN'}
                              </span>
                            </>
                          ) : (
                            <div className="flex flex-col items-center justify-center h-[98px] w-[38px] rounded-b-full border border-dashed border-slate-300 dark:border-slate-700 text-slate-400">
                              <TestTube className="h-3.5 w-3.5 opacity-40" />
                              <span className="font-mono text-[9px]">#{slot.slotNo}</span>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* HORIZONTAL SHELF DIVIDER LINE */}
                <div className="border-t-2 border-slate-600 dark:border-slate-500" />

                {/* TIER 2: 5 INVERTED EMPTY TUBES ON DRYING PEGS (EXPLICIT DRY / WET LABELS) */}
                <div className="space-y-1.5">
                  <div className="grid grid-cols-5 gap-2 items-end">
                    {invertedPegs.map((peg) => (
                      <div key={peg.pegNo} className="flex flex-col items-center">
                        <button
                          type="button"
                          onClick={() => {
                            if (!peg.hasTube) return;
                            if (peg.dryness === 'WET') {
                              handleDryPegs(peg.pegNo);
                            } else {
                              handleTakeDryTubeIntoActiveHand(peg.pegNo);
                            }
                          }}
                          title={
                            !peg.hasTube
                              ? `Peg #${peg.pegNo}: Empty Peg`
                              : peg.dryness === 'DRY'
                                ? `Peg #${peg.pegNo}: DRY empty tube — Click to take into ${activeHand}`
                                : `Peg #${peg.pegNo}: WET washed tube — Click to dry cleanly`
                          }
                          className={`group flex flex-col items-center justify-end h-[88px] w-full rounded-lg transition-colors ${
                            peg.hasTube
                              ? 'hover:bg-white/80 dark:hover:bg-slate-900/80'
                              : 'opacity-45 cursor-default'
                          }`}
                        >
                          {peg.hasTube ? (
                            /* Inverted test tube dome facing UP, mouth facing DOWN on peg */
                            <div
                              className={`relative h-[74px] w-[34px] rounded-t-full border-2 overflow-hidden transition-colors ${
                                peg.dryness === 'DRY'
                                  ? 'border-slate-600 dark:border-slate-300 bg-white/85 dark:bg-slate-900/85'
                                  : 'border-sky-600 dark:border-cyan-400 bg-sky-50/75 dark:bg-cyan-950/35'
                              }`}
                            >
                              {peg.dryness === 'WET' && (
                                <div className="absolute inset-0 pointer-events-none">
                                  <span className="absolute left-1.5 top-3 h-1.5 w-1.5 rounded-full bg-sky-500/80" />
                                  <span className="absolute right-2 top-6 h-1.5 w-1.5 rounded-full bg-sky-400/80" />
                                  <span className="absolute left-2.5 bottom-4 h-1 w-1 rounded-full bg-sky-500/80" />
                                </div>
                              )}
                              {/* Inner peg rod */}
                              <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1.5 h-6 bg-slate-400/70 rounded-t-full" />
                            </div>
                          ) : (
                            /* Bare drying peg rod */
                            <div className="flex flex-col items-center justify-end h-[74px]">
                              <div className="w-1.5 h-10 bg-slate-400 dark:bg-slate-600 rounded-t-full" />
                            </div>
                          )}
                        </button>

                        {/* Explicit DRY / WET Baseplate Label matching sketch */}
                        <div className="w-full border-t-2 border-slate-500 dark:border-slate-500 pt-1 text-center">
                          <span
                            className={`inline-block font-mono text-[10px] font-extrabold tracking-widest ${
                              !peg.hasTube
                                ? 'text-slate-400'
                                : peg.dryness === 'DRY'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-sky-700 dark:text-cyan-400'
                            }`}
                          >
                            {peg.hasTube ? peg.dryness : 'EMPTY'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ================= RIGHT COLUMN: 10-BUTTON ACTION MATRIX + AP VISUAL INVENTORY ================= */}
          <div className="lg:col-span-4 xl:col-span-4 flex flex-col bg-slate-50/40 dark:bg-slate-950/40">
            {/* Top Action Matrix matching exact 10 commands in sketch */}
            <div className="border-b border-slate-300 dark:border-slate-700 p-3.5 space-y-2.5">
              <div className="grid grid-cols-4 gap-1.5 font-mono">
                <button
                  type="button"
                  onClick={() => handleCleanTube()}
                  className="rounded border border-slate-800 dark:border-slate-300 bg-white dark:bg-slate-900 py-2 text-[11px] font-extrabold text-slate-900 dark:text-white hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors"
                >
                  CLEAN
                </button>
                <button
                  type="button"
                  onClick={() => handleKeepActiveTubeToSlot()}
                  className="rounded border border-slate-800 dark:border-slate-300 bg-white dark:bg-slate-900 py-2 text-[11px] font-extrabold text-slate-900 dark:text-white hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors"
                >
                  KEEP
                </button>
                <button
                  type="button"
                  onClick={handlePourAction}
                  className="rounded border border-slate-800 dark:border-slate-300 bg-white dark:bg-slate-900 py-2 text-[11px] font-extrabold text-slate-900 dark:text-white hover:bg-cyan-50 dark:hover:bg-slate-800 transition-colors"
                >
                  POUR
                </button>
                <button
                  type="button"
                  onClick={() => setModalMode((m) => (m === 'notebook' ? null : 'notebook'))}
                  className={`rounded border py-2 text-[10px] font-extrabold transition-colors ${
                    modalMode === 'notebook'
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-800 dark:border-slate-300 bg-white dark:bg-slate-900 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  NOTEBOOK
                </button>

                <button
                  type="button"
                  onClick={() => handleDryPegs()}
                  className="rounded border border-slate-800 dark:border-slate-300 bg-white dark:bg-slate-900 py-2 text-[11px] font-extrabold text-slate-900 dark:text-white hover:bg-amber-50 dark:hover:bg-slate-800 transition-colors"
                >
                  DRY
                </button>
                <button
                  type="button"
                  onClick={handleShakeActiveTube}
                  className="rounded border border-slate-800 dark:border-slate-300 bg-white dark:bg-slate-900 py-2 text-[11px] font-extrabold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  SHAKE
                </button>
                <button
                  type="button"
                  onClick={handleToggleSealActiveTube}
                  className={`rounded border py-2 text-[11px] font-extrabold transition-colors ${
                    activeTube?.sealed
                      ? 'border-amber-600 bg-amber-500 text-white'
                      : 'border-slate-800 dark:border-slate-300 bg-white dark:bg-slate-900 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {activeTube?.sealed ? 'SEALED' : 'SEAL'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveHand((h) => (h === 'LHS' ? 'RHS' : 'LHS'))}
                  className="rounded border border-slate-800 dark:border-slate-300 bg-slate-900 dark:bg-cyan-500 py-2 text-[10px] font-extrabold text-white dark:text-slate-950 hover:opacity-90 transition-opacity"
                >
                  LHS / RHS
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setModalMode((m) => (m === 'question_paper' ? null : 'question_paper'))
                  }
                  className={`col-span-2 rounded border py-2 text-[10px] font-extrabold leading-tight transition-colors ${
                    modalMode === 'question_paper'
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-800 dark:border-slate-300 bg-white dark:bg-slate-900 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  QUESTION PAPER
                </button>
                <button
                  type="button"
                  onClick={() => handleDivideSolution()}
                  className="col-span-2 flex items-center justify-center gap-1 rounded border border-slate-800 dark:border-slate-300 bg-white dark:bg-slate-900 py-2 text-[11px] font-extrabold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Split className="h-3 w-3" />
                  <span>DIVIDE ÷{divideCount}</span>
                </button>
              </div>

              {/* Compact Divider Factor selector */}
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400">
                <span>Split aliquots into empty upright slots:</span>
                <div className="flex items-center gap-1">
                  {[2, 3, 4].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setDivideCount(n)}
                      className={`rounded px-1.5 py-0.5 font-bold ${
                        divideCount === n
                          ? 'bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950'
                          : 'border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {n}x
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom Right Apparatus Inventory Visual Panel (Max 8 slots, Full Forms) */}
            <div className="flex-1 p-3.5 flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-1.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-extrabold underline decoration-2 underline-offset-4 text-slate-900 dark:text-white">
                    Apparatus Inventory ({inventory.length}/{MAX_INVENTORY_SLOTS})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setStation('TL')}
                  className="font-mono text-[10px] font-bold text-blue-600 dark:text-cyan-400 hover:underline"
                >
                  Edit in Toolkit
                </button>
              </div>

              {/* 4x2 SVG Grid matching sketch visual apparatus slots */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1 items-center">
                {Array.from({ length: MAX_INVENTORY_SLOTS }, (_, idx) => {
                  const item = inventory[idx];
                  const isSel = item && selectedInventoryId === item.id;
                  if (!item) {
                    return (
                      <button
                        key={`ap-mini-empty-${idx}`}
                        type="button"
                        onClick={() => setStation('TL')}
                        className="flex h-24 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-slate-400 hover:border-blue-500"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span className="font-mono text-[9px]">Slot #{idx + 1}</span>
                      </button>
                    );
                  }
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedInventoryId(item.id);
                        if (item.apparatusType === 'pipette') {
                          setPtTab('pipette');
                          setStation('PT');
                          setAppSubView('chemistry-lab', 'station:pt', { triggerAction: false });
                          setBenchNotice(`Opened Pipette (20 mL) volumetric bench.`);
                        } else if (item.apparatusType === 'burette') {
                          setPtTab('burette');
                          setStation('PT');
                          setAppSubView('chemistry-lab', 'station:pt', { triggerAction: false });
                          setBenchNotice(`Opened Burette (100 mL) titration bench.`);
                        } else if (item.apparatusType === 'tube_holder') {
                          setStation('BN');
                          setBenchNotice('Selected Test-Tube Holder — switch to Bunsen Burner for safe heating.');
                        } else if (item.apparatusType === 'beaker') {
                          handleAddWater(4);
                        } else {
                          setBenchNotice(`Equipped ${item.name} from Apparatus Inventory.`);
                        }
                      }}
                      title={`${item.name} — Click to use`}
                      className={`group flex h-24 flex-col items-center justify-between rounded-lg border p-1.5 transition-all ${
                        isSel
                          ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 ring-1 ring-blue-500/30'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-400'
                      }`}
                    >
                      <ApparatusSvg
                        type={item.apparatusType}
                        kind={item.kind}
                        className="h-12 w-10 text-slate-800 dark:text-slate-100 group-hover:scale-105 transition-transform"
                      />
                      <span className="font-mono text-[9px] font-bold text-slate-700 dark:text-slate-200 text-center leading-tight line-clamp-2">
                        {item.shortCode}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-2">
                <span>
                  {hasPipetteOrBurette
                    ? 'Click Pipette or Burette to open setup'
                    : 'Take Pipette or Burette in Apparatus Toolkit'}
                </span>
                <button
                  type="button"
                  onClick={() => setStation('AP')}
                  className="font-bold text-slate-700 dark:text-slate-200 hover:underline shrink-0"
                >
                  Inspect Inventory →
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      </>
      )}

      {/* ================= AUXILIARY PANELS: NOTEBOOK / QUESTION PAPER / CODE BLOCKS / CUSTOM SPEC ================= */}
      {modalMode === 'notebook' && (
        <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-blue-600" />
              Laboratory Observation Notebook (Synced to Cloud DB)
            </h2>
            <button
              type="button"
              onClick={() => setModalMode(null)}
              className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <textarea
            rows={5}
            value={notebookText}
            onChange={(e) => setNotebookText(e.target.value)}
            placeholder="Record salt identification tests, effervescence odors, precipitate colors, and titration readings..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs text-slate-900 dark:text-slate-100"
          />
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>Auto-saved to your account workspace state.</span>
            {activeReaction && activeTube && (
              <button
                type="button"
                onClick={() =>
                  setNotebookText(
                    (prev) =>
                      `${prev.trimEnd()}\n[${activeHand}] ${activeTube.salt?.name || 'Sample'}: ${activeReaction.observations.join(' ')}`
                  )
                }
                className="rounded-lg bg-blue-600 px-3 py-1.5 font-mono text-xs font-bold text-white hover:bg-blue-700"
              >
                + Log Active Reaction
              </button>
            )}
          </div>
        </div>
      )}

      {modalMode === 'question_paper' && (
        <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="h-4 w-4 text-blue-600" />
                Practical Question Paper &amp; Qualitative Analysis Experiments
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Load any predefined salt radical test directly into {activeHand}, or review community observation rules.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModalMode(null)}
              className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {PREDEFINED_EXPERIMENTS.map((exp) => (
              <div
                key={exp.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <h3 className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                    {exp.title}
                  </h3>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {exp.aim}
                  </p>
                  <div className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 py-1 font-mono text-[10px] text-blue-700 dark:text-cyan-400">
                    {exp.principle}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleLoadDefinedExperiment(exp)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 font-mono text-xs font-bold text-white hover:bg-blue-700"
                >
                  <Play className="h-3.5 w-3.5" />
                  Load into {activeHand}
                </button>
              </div>
            ))}
          </div>

          {contribChemRules.length > 0 && (
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2">
              <div className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                Published Contributor Observation Table Rules ({contribChemRules.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {contribChemRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-xs space-y-1"
                  >
                    <div className="font-bold text-slate-900 dark:text-white">{rule.title}</div>
                    <div className="font-mono text-[10px] text-slate-500">
                      {formatChemInputLabel(rule.inputA)} + {formatChemInputLabel(rule.inputB)} (
                      {rule.operationFunction})
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {modalMode === 'codeblocks' && (
        <div className="space-y-4">
          <LabBlockWorkspace
            mode="chemistry"
            blocks={chemistryBlocks}
            onChangeBlocks={setChemistryBlocks}
            onExecute={handleExecuteChemistryBlocks}
            jsonPreview={chemistryCodeScript}
            onImportJson={(raw) => handleRunChemistryCode(raw)}
            statusMessage={chemistryCodeStatus}
            presets={CHEMISTRY_APPARATUS_PRESETS.map((p) => ({
              id: p.id,
              name: p.name,
              signature: p.signature,
              onLoadBlocks: () => mapChemPresetToBlocks(p),
            }))}
          />
          <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                Direct JSON Apparatus Runner
              </span>
              <button
                type="button"
                onClick={() => handleRunChemistryCode()}
                className="rounded-lg bg-cyan-600 px-3 py-1.5 font-mono text-xs font-bold text-white hover:bg-cyan-700"
              >
                Run JSON
              </button>
            </div>
            <textarea
              rows={7}
              value={chemistryCodeScript}
              onChange={(e) => setChemistryCodeScript(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs"
            />
            {chemistryCodeStatus && (
              <div className="font-mono text-xs text-emerald-700 dark:text-emerald-400">
                {chemistryCodeStatus}
              </div>
            )}
          </div>
        </div>
      )}

      {modalMode === 'contributor_fx' && (
        <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-sm font-bold text-slate-900 dark:text-white">
              Custom Solution &amp; Precipitate Spec ({activeHand})
            </h2>
            <button
              type="button"
              onClick={() => setModalMode(null)}
              className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1 font-mono">
              <span>Liquid Color</span>
              <input
                type="color"
                value={contributorCustomColor}
                onChange={(e) => setContributorCustomColor(e.target.value)}
                className="block h-9 w-full rounded border border-slate-200 dark:border-slate-700"
              />
            </label>
            <label className="space-y-1 font-mono">
              <span>Precipitate Label</span>
              <input
                type="text"
                value={contributorPptName}
                onChange={(e) => setContributorPptName(e.target.value)}
                className="w-full rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
              />
            </label>
            <label className="space-y-1 font-mono">
              <span>Precipitate Color</span>
              <input
                type="color"
                value={contributorPptColor}
                onChange={(e) => setContributorPptColor(e.target.value)}
                className="block h-9 w-full rounded border border-slate-200 dark:border-slate-700"
              />
            </label>
            <label className="space-y-1 font-mono">
              <span>Gas Description</span>
              <input
                type="text"
                value={contributorGasType}
                onChange={(e) => setContributorGasType(e.target.value)}
                className="w-full rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={() => {
              updateActiveTube((t) => ({
                ...t,
                customColor: contributorCustomColor,
                notes: `${contributorPptName} | ${contributorGasType}`,
              }));
              setBenchNotice(`Applied custom appearance spec to ${activeHand}.`);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 font-mono text-xs font-bold text-white hover:bg-indigo-700"
          >
            <Check className="h-3.5 w-3.5" />
            Apply to {activeHand}
          </button>
        </div>
      )}

      {/* ================= FLOATING RESIZABLE POPUP: CASIO FX-82MS CALCULATOR ================= */}
      {calcPopupOpen && (
        <FloatingToolWindow
          title="Casio fx-82MS Scientific Calculator"
          icon={<Calculator className="h-4 w-4 text-blue-600 dark:text-cyan-400" />}
          initialPos={{ x: 96, y: 76 }}
          initialSize={{ w: 390, h: 590 }}
          minSize={{ w: 320, h: 420 }}
          maxSize={{ w: 540, h: 740 }}
          onClose={() => setCalcPopupOpen(false)}
        >
          <CasioFx82MsView compactPopup />
        </FloatingToolWindow>
      )}

      {/* ================= FLOATING RESIZABLE POPUP: LAB REACTION TIMER ================= */}
      {timerPopupOpen && (
        <FloatingToolWindow
          title="Chemistry Lab Precision Timer"
          icon={<TimerIcon className="h-4 w-4 text-amber-600 dark:text-amber-400" />}
          initialPos={{ x: 520, y: 96 }}
          initialSize={{ w: 300, h: 250 }}
          minSize={{ w: 250, h: 210 }}
          maxSize={{ w: 460, h: 420 }}
          onClose={() => setTimerPopupOpen(false)}
        >
          <div className="space-y-3 text-slate-900 dark:text-white">
            <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-white dark:bg-slate-900 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setTimerMode('stopwatch');
                  setTimerRunning(false);
                  setTimerElapsedMs(0);
                }}
                className={`flex-1 rounded py-1 font-bold ${
                  timerMode === 'stopwatch'
                    ? 'bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950'
                    : 'text-slate-500'
                }`}
              >
                Stopwatch
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerMode('countdown');
                  setTimerRunning(false);
                  setTimerElapsedMs(0);
                }}
                className={`flex-1 rounded py-1 font-bold ${
                  timerMode === 'countdown'
                    ? 'bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950'
                    : 'text-slate-500'
                }`}
              >
                Countdown
              </button>
            </div>

            <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-900 text-emerald-400 py-3 text-center font-mono text-3xl font-bold tracking-widest tabular-nums">
              {formatClock(timerDisplayMs)}
            </div>

            {timerMode === 'countdown' && (
              <div className="grid grid-cols-4 gap-1 font-mono text-[10px]">
                {[60_000, 120_000, 300_000, 600_000].map((ms) => (
                  <button
                    key={ms}
                    type="button"
                    onClick={() => {
                      setTimerRunning(false);
                      setCountdownTargetMs(ms);
                      setTimerElapsedMs(0);
                    }}
                    className={`rounded border py-1 font-bold ${
                      countdownTargetMs === ms
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {ms / 60000}m
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2 font-mono text-xs">
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 font-bold text-white ${
                  timerRunning ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {timerRunning ? 'Pause' : 'Start'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerElapsedMs(0);
                }}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 font-bold hover:bg-slate-200/70 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          </div>
        </FloatingToolWindow>
      )}
    </div>
  );
};
