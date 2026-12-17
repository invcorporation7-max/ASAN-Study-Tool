import {
  balanceAndAnalyzeChemEquation,
  type BalancedChemEquation,
  type PhaseTag,
} from './chemEquation';

export interface SpeciesProperty {
  name: string;
  defaultPhase: PhaseTag;
  colorHex: string;
  colorName: string;
  odor?: string;
  precipitateNote?: string;
  gasNote?: string;
  solutionNote?: string;
  labTest?: string;
}

export const SPECIES_PROPERTIES_DB: Record<string, SpeciesProperty> = {
  // Gases (17)
  H2: { name: 'Hydrogen gas', defaultPhase: 'g', colorHex: '#E2E8F0', colorName: 'Colorless', gasNote: 'Brisk effervescence of colorless, odorless flammable gas.', labTest: 'Burns with a characteristic "pop" sound when a burning splinter is brought near.' },
  O2: { name: 'Oxygen gas', defaultPhase: 'g', colorHex: '#BAE6FD', colorName: 'Colorless', gasNote: 'Evolution of colorless, odorless gas that supports combustion.', labTest: 'Rekindles a glowing wooden splinter immediately.' },
  CO2: { name: 'Carbon dioxide gas', defaultPhase: 'g', colorHex: '#CBD5E1', colorName: 'Colorless', gasNote: 'Brisk effervescence of colorless, odorless acidic gas.', labTest: 'Turns clear lime water Ca(OH)₂ milky (CaCO₃); milkiness disappears in excess CO₂.' },
  NH3: { name: 'Ammonia gas', defaultPhase: 'g', colorHex: '#E0F2FE', colorName: 'Colorless', odor: 'Sharp pungent ammoniacal smell', gasNote: 'Evolution of colorless basic gas with a sharp pungent smell.', labTest: 'Turns moist red litmus paper blue; gives dense white fumes (NH₄Cl) with a glass rod dipped in conc. HCl; brown ppt with Nessler’s reagent.' },
  SO2: { name: 'Sulphur dioxide gas', defaultPhase: 'g', colorHex: '#FEF9C3', colorName: 'Colorless', odor: 'Suffocating smell of burning sulphur', gasNote: 'Evolution of colorless acidic gas with a pungent, suffocating burning-sulphur odor.', labTest: 'Turns acidified potassium dichromate (K₂Cr₂O₇) paper from orange to green (Cr³⁺) and decolorizes KMnO₄.' },
  SO3: { name: 'Sulphur trioxide fumes', defaultPhase: 'g', colorHex: '#F8FAFC', colorName: 'Dense white fumes', gasNote: 'Dense white choking fumes of SO₃ form mist in moist air.', labTest: 'Dissolves exothermically in water to form strongly acidic H₂SO₄.' },
  H2S: { name: 'Hydrogen sulphide gas', defaultPhase: 'g', colorHex: '#FEF08A', colorName: 'Colorless', odor: 'Rotten-egg odor', gasNote: 'Evolution of colorless gas with an unmistakable rotten-egg smell.', labTest: 'Turns moist lead acetate paper silvery-black (PbS) and gives violet color with sodium nitroprusside.' },
  NO2: { name: 'Nitrogen dioxide gas', defaultPhase: 'g', colorHex: '#B45309', colorName: 'Reddish-brown', odor: 'Sharp pungent choking fumes', gasNote: 'Evolution of dense reddish-brown pungent acidic fumes.', labTest: 'Turns moist blue litmus red and turns starch-KI paper deep blue-black.' },
  NO: { name: 'Nitric oxide gas', defaultPhase: 'g', colorHex: '#CBD5E1', colorName: 'Colorless → Reddish-brown in air', gasNote: 'Colorless gas evolved that turns reddish-brown (NO₂) immediately on contact with air.', labTest: 'Forms brown ring complex [Fe(H₂O)₅(NO)]²⁺ with freshly prepared FeSO₄ solution.' },
  N2O: { name: 'Nitrous oxide (Laughing gas)', defaultPhase: 'g', colorHex: '#E2E8F0', colorName: 'Colorless', gasNote: 'Colorless gas with a faint sweetish odor.', labTest: 'Rekindles a glowing splinter (unlike O₂, does not form brown fumes with NO).' },
  Cl2: { name: 'Chlorine gas', defaultPhase: 'g', colorHex: '#A3E635', colorName: 'Greenish-yellow', odor: 'Suffocating bleach-like smell', gasNote: 'Evolution of greenish-yellow pungent oxidizing gas.', labTest: 'Turns moist blue litmus red then bleaches it white; turns starch-KI paper blue-black.' },
  Br2: { name: 'Bromine vapors / liquid', defaultPhase: 'g', colorHex: '#9A3412', colorName: 'Reddish-brown', odor: 'Choking acrid odor', gasNote: 'Reddish-brown vapors / dark-red liquid formed.', solutionNote: 'Orange-brown aqueous solution (decolorized by unsaturated alkenes/alkynes).', labTest: 'Turns moist starch paper orange-yellow; dissolves in CCl₄/CHCl₃ giving orange-brown layer.' },
  I2: { name: 'Iodine vapors / solid', defaultPhase: 's', colorHex: '#7E22CE', colorName: 'Violet / Dark grey-black', gasNote: 'Dense violet/purple vapors sublime on gentle heating.', precipitateNote: 'Dark grey-violet crystalline solid (brown in aqueous KI).', labTest: 'Gives intense blue-black coloration with starch solution; violet organic layer in CCl₄.' },
  HCl: { name: 'Hydrogen chloride gas', defaultPhase: 'g', colorHex: '#F1F5F9', colorName: 'Colorless misty fumes', gasNote: 'Colorless sharp pungent fumes that mist in moist air.', labTest: 'Produces dense white fumes of NH₄Cl when a rod dipped in NH₄OH is held over it.' },
  CO: { name: 'Carbon monoxide gas', defaultPhase: 'g', colorHex: '#94A3B8', colorName: 'Colorless', gasNote: 'Colorless, odorless neutral toxic gas evolved.', labTest: 'Burns with a pale blue flame forming CO₂; reduces PdCl₂ paper to black Pd.' },
  PH3: { name: 'Phosphine gas', defaultPhase: 'g', colorHex: '#CBD5E1', colorName: 'Colorless', odor: 'Rotten fish odor', gasNote: 'Colorless gas with a rotten-fish odor; forms white vortex smoke rings in air.', labTest: 'Absorbed by CuSO₄ solution forming black Cu₃P₂ precipitate.' },
  N2: { name: 'Nitrogen gas', defaultPhase: 'g', colorHex: '#E2E8F0', colorName: 'Colorless inert gas', gasNote: 'Colorless, odorless inert gas evolved; extinguishes a burning splinter.' },

  // Precipitates & Solids
  AgCl: { name: 'Silver chloride', defaultPhase: 's', colorHex: '#F8FAFC', colorName: 'Curdy white', precipitateNote: 'Curdy white precipitate settles out immediately.', labTest: 'Soluble in excess aqueous NH₄OH (forms [Ag(NH₃)₂]⁺); turns greyish-violet in sunlight.' },
  AgBr: { name: 'Silver bromide', defaultPhase: 's', colorHex: '#FEF3C7', colorName: 'Pale yellow (cream)', precipitateNote: 'Pale yellow / cream-colored precipitate forms.', labTest: 'Sparingly soluble in dilute NH₄OH; dissolves in concentrated NH₄OH and Na₂S₂O₃.' },
  AgI: { name: 'Silver iodide', defaultPhase: 's', colorHex: '#FACC15', colorName: 'Bright canary yellow', precipitateNote: 'Bright yellow precipitate forms immediately.', labTest: 'Insoluble even in concentrated NH₄OH (distinguishes I⁻ from Cl⁻ and Br⁻).' },
  BaSO4: { name: 'Barium sulphate', defaultPhase: 's', colorHex: '#F8FAFC', colorName: 'Heavy white', precipitateNote: 'Heavy, dense white crystalline precipitate forms.', labTest: 'Completely insoluble in dilute or concentrated HCl / HNO₃ (confirmatory test for SO₄²⁻).' },
  BaCO3: { name: 'Barium carbonate', defaultPhase: 's', colorHex: '#F1F5F9', colorName: 'White', precipitateNote: 'White precipitate forms.', labTest: 'Dissolves in dilute HCl / CH₃COOH with brisk effervescence of CO₂.' },
  CaCO3: { name: 'Calcium carbonate', defaultPhase: 's', colorHex: '#F8FAFC', colorName: 'Milky white', precipitateNote: 'White precipitate / milkiness forms in solution.', labTest: 'Dissolves in dilute acids with CO₂ effervescence and clears in excess CO₂.' },
  PbI2: { name: 'Lead(II) iodide', defaultPhase: 's', colorHex: '#EAB308', colorName: 'Golden yellow', precipitateNote: 'Bright golden-yellow precipitate forms ("Golden Rain" upon recrystallization).', labTest: 'Dissolves in boiling hot water and recrystallizes as glistening golden spangles on cooling.' },
  PbSO4: { name: 'Lead(II) sulphate', defaultPhase: 's', colorHex: '#F8FAFC', colorName: 'White', precipitateNote: 'Heavy white precipitate forms.', labTest: 'Soluble in hot ammonium acetate solution.' },
  PbCl2: { name: 'Lead(II) chloride', defaultPhase: 's', colorHex: '#F8FAFC', colorName: 'White crystalline', precipitateNote: 'White precipitate forms in cold solution.', labTest: 'Soluble in hot water; re-precipitates as white needles on cooling.' },
  PbS: { name: 'Lead(II) sulphide', defaultPhase: 's', colorHex: '#1E293B', colorName: 'Black', precipitateNote: 'Jet-black precipitate forms.', labTest: 'Dissolves in hot dilute HNO₃ liberating sulphur.' },
  PbCrO4: { name: 'Lead(II) chromate', defaultPhase: 's', colorHex: '#FACC15', colorName: 'Chrome yellow', precipitateNote: 'Bright yellow precipitate forms.', labTest: 'Insoluble in acetic acid; soluble in NaOH forming plumbite.' },
  PbO: { name: 'Lead(II) oxide (Litharge)', defaultPhase: 's', colorHex: '#FDE047', colorName: 'Yellow residue', precipitateNote: 'Yellow solid residue (reddish-brown when hot, yellow on cooling) left behind.' },
  CuS: { name: 'Copper(II) sulphide', defaultPhase: 's', colorHex: '#0F172A', colorName: 'Black', precipitateNote: 'Black precipitate forms immediately.', labTest: 'Soluble in hot dilute HNO₃ giving a blue solution.' },
  Ag2S: { name: 'Silver sulphide', defaultPhase: 's', colorHex: '#1E293B', colorName: 'Black', precipitateNote: 'Black precipitate forms.' },
  CdS: { name: 'Cadmium sulphide', defaultPhase: 's', colorHex: '#FACC15', colorName: 'Bright yellow', precipitateNote: 'Canary-yellow precipitate forms.', labTest: 'Insoluble in yellow ammonium sulphide.' },
  ZnS: { name: 'Zinc sulphide', defaultPhase: 's', colorHex: '#F8FAFC', colorName: 'White', precipitateNote: 'Dirty white / white precipitate forms in ammoniacal medium.', labTest: 'Dissolves in dilute HCl evolving H₂S.' },
  MnS: { name: 'Manganese(II) sulphide', defaultPhase: 's', colorHex: '#FDA4AF', colorName: 'Buff / Flesh-pink', precipitateNote: 'Buff / flesh-pink precipitate forms.' },
  'Cu(OH)2': { name: 'Copper(II) hydroxide', defaultPhase: 's', colorHex: '#38BDF8', colorName: 'Pale blue', precipitateNote: 'Gelatinous pale blue precipitate forms.', labTest: 'Turns black (CuO) on heating; dissolves in excess NH₄OH to deep royal blue [Cu(NH₃)₄]²⁺.' },
  'Fe(OH)3': { name: 'Iron(III) hydroxide', defaultPhase: 's', colorHex: '#B45309', colorName: 'Reddish-brown', precipitateNote: 'Gelatinous reddish-brown precipitate forms.', labTest: 'Insoluble in excess NaOH or NH₄OH; dissolves in dilute HCl forming yellow FeCl₃.' },
  'Fe(OH)2': { name: 'Iron(II) hydroxide', defaultPhase: 's', colorHex: '#4D7C0F', colorName: 'Dirty green', precipitateNote: 'Dirty green precipitate forms (slowly turns reddish-brown on surface).' },
  'Zn(OH)2': { name: 'Zinc hydroxide', defaultPhase: 's', colorHex: '#F1F5F9', colorName: 'Gelatinous white', precipitateNote: 'Gelatinous white amphoteric precipitate forms.', labTest: 'Dissolves in excess NaOH (forming Na₂ZnO₂) as well as excess NH₄OH.' },
  'Al(OH)3': { name: 'Aluminium hydroxide', defaultPhase: 's', colorHex: '#F8FAFC', colorName: 'Gelatinous white', precipitateNote: 'Gelatinous white amphoteric precipitate forms.', labTest: 'Soluble in excess NaOH (forming NaAlO₂) but insoluble in excess NH₄OH.' },
  'Cr(OH)3': { name: 'Chromium(III) hydroxide', defaultPhase: 's', colorHex: '#15803D', colorName: 'Grey-green', precipitateNote: 'Greyish-green gelatinous precipitate forms.' },
  CuO: { name: 'Copper(II) oxide', defaultPhase: 's', colorHex: '#1E293B', colorName: 'Black solid', precipitateNote: 'Black solid residue forms.' },
  Cu2O: { name: 'Copper(I) oxide', defaultPhase: 's', colorHex: '#DC2626', colorName: 'Brick-red', precipitateNote: 'Brick-red precipitate forms (classic Fehling’s / Benedict’s positive test).' },
  Fe2O3: { name: 'Iron(III) oxide', defaultPhase: 's', colorHex: '#991B1B', colorName: 'Reddish-brown solid', precipitateNote: 'Reddish-brown solid residue forms.' },
  Cr2O3: { name: 'Chromium(III) oxide', defaultPhase: 's', colorHex: '#166534', colorName: 'Fluffy dark green', precipitateNote: 'Voluminous fluffy dark-green ash residue ("chemical volcano" product).' },
  Cu: { name: 'Metallic copper', defaultPhase: 's', colorHex: '#C2410C', colorName: 'Reddish-brown metal deposit', precipitateNote: 'Reddish-brown metallic copper deposits on the reacting surface.' },
  Ag: { name: 'Metallic silver', defaultPhase: 's', colorHex: '#E2E8F0', colorName: 'Silvery-grey deposit / mirror', precipitateNote: 'Shining silvery-white metallic silver deposits.' },
  MgO: { name: 'Magnesium oxide', defaultPhase: 's', colorHex: '#F8FAFC', colorName: 'White ash', precipitateNote: 'Dazzling white flame produces fine white powdery MgO ash.' },
  NH4Cl: { name: 'Ammonium chloride', defaultPhase: 's', colorHex: '#F8FAFC', colorName: 'Dense white fumes', precipitateNote: 'Dense white fumes / sublimate of NH₄Cl appear immediately.' },
  S: { name: 'Colloidal sulphur', defaultPhase: 's', colorHex: '#FDE047', colorName: 'Pale yellow turbidity', precipitateNote: 'Milky / pale-yellow colloidal sulphur turbidity appears.' },

  // Aqueous & Colored Ions/Solutions
  'MnO4-': { name: 'Permanganate ion', defaultPhase: 'aq', colorHex: '#9333EA', colorName: 'Deep purple / pink', solutionNote: 'Intense deep purple / magenta solution.' },
  KMnO4: { name: 'Potassium permanganate', defaultPhase: 'aq', colorHex: '#9333EA', colorName: 'Deep purple', solutionNote: 'Deep purple oxidizing solution.' },
  'Mn2+': { name: 'Manganese(II) ion', defaultPhase: 'aq', colorHex: '#FCE7F3', colorName: 'Colorless / very pale pink', solutionNote: 'Solution becomes virtually colorless.' },
  'Cr2O72-': { name: 'Dichromate ion', defaultPhase: 'aq', colorHex: '#EA580C', colorName: 'Bright orange', solutionNote: 'Bright orange oxidizing solution.' },
  K2Cr2O7: { name: 'Potassium dichromate', defaultPhase: 'aq', colorHex: '#EA580C', colorName: 'Bright orange', solutionNote: 'Bright orange solution.' },
  'Cr3+': { name: 'Chromium(III) ion', defaultPhase: 'aq', colorHex: '#16A34A', colorName: 'Emerald green', solutionNote: 'Solution turns characteristic green (Cr³⁺).' },
  'Cu2+': { name: 'Copper(II) ion', defaultPhase: 'aq', colorHex: '#0284C7', colorName: 'Sky blue', solutionNote: 'Characteristic sky-blue aqueous solution.' },
  CuSO4: { name: 'Copper(II) sulphate', defaultPhase: 'aq', colorHex: '#0284C7', colorName: 'Blue solution', solutionNote: 'Bright blue aqueous solution.' },
  'Fe2+': { name: 'Iron(II) ion', defaultPhase: 'aq', colorHex: '#84CC16', colorName: 'Pale green', solutionNote: 'Pale light-green aqueous solution.' },
  FeSO4: { name: 'Iron(II) sulphate', defaultPhase: 'aq', colorHex: '#84CC16', colorName: 'Pale green', solutionNote: 'Pale green solution.' },
  'Fe3+': { name: 'Iron(III) ion', defaultPhase: 'aq', colorHex: '#D97706', colorName: 'Yellow-brown', solutionNote: 'Yellowish-brown aqueous solution.' },
  FeCl3: { name: 'Iron(III) chloride', defaultPhase: 'aq', colorHex: '#D97706', colorName: 'Yellow-brown', solutionNote: 'Yellow-brown solution; gives blood-red [Fe(SCN)]²⁺ with KSCN.' },
  'Zn2+': { name: 'Zinc ion', defaultPhase: 'aq', colorHex: '#E2E8F0', colorName: 'Colorless', solutionNote: 'Colorless aqueous solution.' },
  ZnSO4: { name: 'Zinc sulphate', defaultPhase: 'aq', colorHex: '#E2E8F0', colorName: 'Colorless', solutionNote: 'Colorless aqueous solution.' },
  'Fe(SCN)3': { name: 'Iron(III) thiocyanate complex', defaultPhase: 'aq', colorHex: '#B91C1C', colorName: 'Blood-red', solutionNote: 'Intense blood-red coloration appears immediately (confirmatory test for Fe³⁺).' },
  'Cu(NH3)4SO4': { name: 'Tetraamminecopper(II) sulphate', defaultPhase: 'aq', colorHex: '#1D4ED8', colorName: 'Deep royal blue', solutionNote: 'Intense deep royal-blue solution forms (confirmatory test for Cu²⁺).' },
};

export type ObservationKind = 'precipitate' | 'gas' | 'color-change' | 'solution' | 'thermal' | 'confirmatory-test';

export interface EquationObservation {
  kind: ObservationKind;
  title: string;
  colorHex: string;
  colorName: string;
  detail: string;
  labTest?: string;
}

const canonicalSpeciesKey = (f: string) => f.replace(/\^/g, '');

export function analyzeEquationObservations(eq: BalancedChemEquation): EquationObservation[] {
  const obs: EquationObservation[] = [];
  const rKeys = new Set(eq.reactants.map((r) => canonicalSpeciesKey(r.formula)));
  const pKeys = new Set(eq.products.map((p) => canonicalSpeciesKey(p.formula)));
  const colorReported = new Set<string>();

  const hasAny = (set: Set<string>, keys: string[]) => keys.some((k) => set.has(k));

  if (hasAny(rKeys, ['MnO4-', 'KMnO4']) && hasAny(pKeys, ['Mn2+', 'MnSO4', 'MnCl2'])) {
    obs.push({ kind: 'color-change', title: 'Purple Permanganate Decolorization', colorHex: '#9333EA', colorName: 'Deep Purple → Colorless', detail: 'Oxidizing MnO₄⁻ is reduced to nearly colorless Mn²⁺.' });
    colorReported.add('Mn2+');
  }
  if (hasAny(rKeys, ['Cr2O72-', 'K2Cr2O7']) && hasAny(pKeys, ['Cr3+', 'Cr2(SO4)3', 'CrCl3'])) {
    obs.push({ kind: 'color-change', title: 'Orange Dichromate Turns Emerald Green', colorHex: '#16A34A', colorName: 'Orange → Emerald Green', detail: 'Cr₂O₇²⁻ (orange) is reduced to Cr³⁺ (emerald green).' });
    colorReported.add('Cr3+');
  }
  if (hasAny(rKeys, ['CuSO4', 'Cu2+', 'Cu(NO3)2', 'CuCl2']) && pKeys.has('Cu') && hasAny(pKeys, ['FeSO4', 'ZnSO4', 'MgSO4', 'Fe2+', 'Zn2+'])) {
    const paleGreen = hasAny(pKeys, ['FeSO4', 'Fe2+']);
    obs.push({ kind: 'color-change', title: 'Blue Solution Fades + Copper Deposit', colorHex: '#0284C7', colorName: paleGreen ? 'Blue → Pale Green' : 'Blue → Colorless', detail: 'More reactive metal displaces metallic reddish-brown Cu(s).' });
    colorReported.add('Cu');
  } else if (rKeys.has('Cu') && hasAny(pKeys, ['Cu(NO3)2', 'CuSO4', 'Cu2+'])) {
    obs.push({ kind: 'color-change', title: 'Solution Turns Sky Blue', colorHex: '#0284C7', colorName: 'Colorless → Sky Blue', detail: 'Metallic copper oxidizes to hydrated Cu²⁺(aq).' });
    colorReported.add('Cu2+');
  }
  if (hasAny(rKeys, ['Fe2+', 'FeSO4']) && hasAny(pKeys, ['Fe3+', 'Fe2(SO4)3', 'FeCl3'])) {
    obs.push({ kind: 'color-change', title: 'Pale Green Oxidizes to Yellow-Brown', colorHex: '#D97706', colorName: 'Pale Green → Yellow-Brown', detail: 'Fe²⁺ is oxidized to Fe³⁺.' });
    colorReported.add('Fe3+');
  }
  if (rKeys.has('Br2') && !pKeys.has('Br2')) {
    obs.push({ kind: 'color-change', title: 'Reddish-Brown Bromine Water Decolorized', colorHex: '#9A3412', colorName: 'Orange-Brown → Colorless', detail: 'Bromine is consumed during addition or displacement.' });
  }
  if (rKeys.has('I2') && hasAny(pKeys, ['I-', 'NaI', 'KI'])) {
    obs.push({ kind: 'color-change', title: 'Brown Iodine Solution Decolorized', colorHex: '#7E22CE', colorName: 'Brown → Colorless', detail: 'Iodine is reduced to colorless iodide I⁻.' });
  }

  for (const prod of eq.products) {
    const k = canonicalSpeciesKey(prod.formula);
    const prop = SPECIES_PROPERTIES_DB[k];
    const effPhase: PhaseTag = prod.phase !== 'unknown' ? prod.phase : prop?.defaultPhase || 'unknown';
    if (prop) {
      if (effPhase === 'g' || (prop.gasNote && effPhase === 'unknown' && prop.defaultPhase === 'g')) {
        obs.push({
          kind: 'gas',
          title: `${prop.name} (${prod.formula}) Evolved`,
          colorHex: prop.colorHex,
          colorName: prop.colorName,
          detail: prop.gasNote || 'Gas evolved.',
          labTest: prop.labTest,
        });
      } else if (effPhase === 's' || (prop.precipitateNote && effPhase !== 'aq')) {
        obs.push({
          kind: 'precipitate',
          title: `${prop.name} (${prod.formula}) Precipitate`,
          colorHex: prop.colorHex,
          colorName: prop.colorName,
          detail: prop.precipitateNote || 'Solid precipitate formed.',
          labTest: prop.labTest,
        });
      } else if (prop.solutionNote && !colorReported.has(k)) {
        obs.push({
          kind: 'solution',
          title: `${prop.name} Solution`,
          colorHex: prop.colorHex,
          colorName: prop.colorName,
          detail: prop.solutionNote,
          labTest: prop.labTest,
        });
      }
    } else if (prod.phase === 's') {
      obs.push({ kind: 'precipitate', title: `Solid ${prod.formula} Formed`, colorHex: '#E2E8F0', colorName: 'Solid phase', detail: `${prod.formula}(s) separates out as a solid.` });
    } else if (prod.phase === 'g') {
      obs.push({ kind: 'gas', title: `Gas ${prod.formula} Evolved`, colorHex: '#94A3B8', colorName: 'Gas phase', detail: `${prod.formula}(g) evolves from the reaction vessel.` });
    }
  }

  if (rKeys.has('O2') && pKeys.has('CO2') && (pKeys.has('H2O') || eq.products.some((p) => p.formula === 'H2O'))) {
    obs.push({ kind: 'thermal', title: 'Exothermic Combustion (ΔH < 0)', colorHex: '#F97316', colorName: 'Heat & Flame', detail: 'Combustion liberates significant thermal energy.' });
  }
  const acids = ['HCl', 'H2SO4', 'HNO3', 'CH3COOH', 'H3PO4', 'HBr', 'HI', 'H+'];
  const bases = ['NaOH', 'KOH', 'Ca(OH)2', 'Ba(OH)2', 'Mg(OH)2', 'NH4OH', 'OH-'];
  if (pKeys.has('H2O') && hasAny(rKeys, acids) && hasAny(rKeys, bases)) {
    obs.push({ kind: 'thermal', title: 'Exothermic Acid-Base Neutralization', colorHex: '#10B981', colorName: 'ΔH_neut ≈ −57.3 kJ/mol', detail: 'Reaction vessel warms slightly during neutralization.' });
  }

  if (obs.length === 0) {
    obs.push({ kind: 'solution', title: 'Homogeneous / Colorless Transformation', colorHex: '#64748B', colorName: 'Clear Solution', detail: 'Reaction proceeds smoothly without visible gas or colored precipitate.' });
  }
  return obs;
}

export type ReactionCategory =
  | 'Acid-Base Neutralization'
  | 'Precipitation / Double Displacement'
  | 'Single Displacement'
  | 'Metal + Acid / Water / Base'
  | 'Acid + Carbonate / Sulfide / Sulfite'
  | 'Thermal Decomposition'
  | 'Combination / Synthesis'
  | 'Redox Reaction'
  | 'Combustion'
  | 'Organic Reaction'
  | 'No Reaction';

export interface CuratedReactionEntry {
  id: string;
  name: string;
  category: ReactionCategory;
  equation: string;
  conditions?: string;
  summary: string;
}

export const CHEM_REACTION_DATASET: CuratedReactionEntry[] = [
  // Acid-Base Neutralization (10)
  { id: 'ab-1', name: 'Strong Acid + Strong Base', category: 'Acid-Base Neutralization', equation: 'HCl + NaOH -> NaCl(aq) + H2O(l)', summary: 'Complete neutralization: H⁺ + OH⁻ → H₂O (ΔH = −57.3 kJ/mol).' },
  { id: 'ab-2', name: 'Sulphuric Acid + Sodium Hydroxide', category: 'Acid-Base Neutralization', equation: 'H2SO4 + NaOH -> Na2SO4(aq) + H2O(l)', summary: 'Diprotic acid reacts with 2 equivalents of NaOH to form neutral sodium sulphate and water.' },
  { id: 'ab-3', name: 'Sulphuric Acid + Potassium Hydroxide', category: 'Acid-Base Neutralization', equation: 'H2SO4 + KOH -> K2SO4(aq) + H2O(l)', summary: 'Complete neutralization of H₂SO₄ by KOH.' },
  { id: 'ab-4', name: 'Nitric Acid + Calcium Hydroxide', category: 'Acid-Base Neutralization', equation: 'HNO3 + Ca(OH)2 -> Ca(NO3)2(aq) + H2O(l)', summary: 'Neutralization forming soluble calcium nitrate and water.' },
  { id: 'ab-5', name: 'Hydrochloric Acid + Calcium Hydroxide', category: 'Acid-Base Neutralization', equation: 'HCl + Ca(OH)2 -> CaCl2(aq) + H2O(l)', summary: 'Slaked lime neutralized by dilute HCl.' },
  { id: 'ab-6', name: 'Acetic Acid + Sodium Hydroxide', category: 'Acid-Base Neutralization', equation: 'CH3COOH + NaOH -> CH3COONa(aq) + H2O(l)', summary: 'Weak acid + strong base yields slightly basic sodium acetate solution (pH > 7).' },
  { id: 'ab-7', name: 'Ammonia + HCl Gas', category: 'Acid-Base Neutralization', equation: 'NH3 + HCl -> NH4Cl(s)', summary: 'Gas-phase Brønsted acid-base reaction producing dense white fumes of NH₄Cl.' },
  { id: 'ab-8', name: 'Ammonium Hydroxide + HCl', category: 'Acid-Base Neutralization', equation: 'NH4OH + HCl -> NH4Cl(aq) + H2O(l)', summary: 'Weak base + strong acid forms acidic salt NH₄Cl (pH < 7).' },
  { id: 'ab-9', name: 'Phosphoric Acid + NaOH', category: 'Acid-Base Neutralization', equation: 'H3PO4 + NaOH -> Na3PO4(aq) + H2O(l)', summary: 'Complete tribasic neutralization of phosphoric acid.' },
  { id: 'ab-10', name: 'Copper Oxide + Sulphuric Acid', category: 'Acid-Base Neutralization', equation: 'CuO + H2SO4 -> CuSO4(aq) + H2O(l)', summary: 'Basic black CuO dissolves in acid forming blue CuSO₄ solution.' },

  // Precipitation / Double Displacement (20)
  { id: 'ppt-1', name: 'Halide Test: Chloride (AgCl)', category: 'Precipitation / Double Displacement', equation: 'AgNO3 + NaCl -> AgCl(s) + NaNO3(aq)', summary: 'Ag⁺ + Cl⁻ → AgCl(s) curdy white ppt (Ksp = 1.8×10⁻¹⁰).' },
  { id: 'ppt-2', name: 'Halide Test: Chloride with HCl', category: 'Precipitation / Double Displacement', equation: 'AgNO3 + HCl -> AgCl(s) + HNO3(aq)', summary: 'Immediate curdy white AgCl precipitate insoluble in HNO₃.' },
  { id: 'ppt-3', name: 'Halide Test: Bromide (AgBr)', category: 'Precipitation / Double Displacement', equation: 'AgNO3 + KBr -> AgBr(s) + KNO3(aq)', summary: 'Ag⁺ + Br⁻ → AgBr(s) pale yellow / cream precipitate.' },
  { id: 'ppt-4', name: 'Halide Test: Iodide (AgI)', category: 'Precipitation / Double Displacement', equation: 'AgNO3 + KI -> AgI(s) + KNO3(aq)', summary: 'Ag⁺ + I⁻ → AgI(s) bright canary-yellow ppt insoluble in NH₄OH.' },
  { id: 'ppt-5', name: 'Sulphate Confirmatory Test (BaSO₄)', category: 'Precipitation / Double Displacement', equation: 'BaCl2 + Na2SO4 -> BaSO4(s) + NaCl(aq)', summary: 'Ba²⁺ + SO₄²⁻ → BaSO₄(s) dense white ppt insoluble in conc. acids.' },
  { id: 'ppt-6', name: 'Barium Chloride + Sulphuric Acid', category: 'Precipitation / Double Displacement', equation: 'BaCl2 + H2SO4 -> BaSO4(s) + HCl(aq)', summary: 'Instant heavy white BaSO₄ precipitate.' },
  { id: 'ppt-7', name: 'Golden Rain Reaction (PbI₂)', category: 'Precipitation / Double Displacement', equation: 'Pb(NO3)2 + KI -> PbI2(s) + KNO3(aq)', summary: 'Pb²⁺ + 2I⁻ → PbI₂(s) bright golden-yellow crystalline precipitate.' },
  { id: 'ppt-8', name: 'Lead(II) + Chromate Test', category: 'Precipitation / Double Displacement', equation: 'Pb(NO3)2 + K2CrO4 -> PbCrO4(s) + KNO3(aq)', summary: 'Chrome-yellow PbCrO₄ precipitate confirms Pb²⁺.' },
  { id: 'ppt-9', name: 'Lead(II) + Sulphate', category: 'Precipitation / Double Displacement', equation: 'Pb(NO3)2 + Na2SO4 -> PbSO4(s) + NaNO3(aq)', summary: 'Heavy white PbSO₄ precipitate.' },
  { id: 'ppt-10', name: 'Copper(II) + Hydroxide', category: 'Precipitation / Double Displacement', equation: 'CuSO4 + NaOH -> Cu(OH)2(s) + Na2SO4(aq)', summary: 'Pale blue gelatinous Cu(OH)₂ precipitate.' },
  { id: 'ppt-11', name: 'Iron(III) + Hydroxide', category: 'Precipitation / Double Displacement', equation: 'FeCl3 + NaOH -> Fe(OH)3(s) + NaCl(aq)', summary: 'Reddish-brown gelatinous Fe(OH)₃ precipitate.' },
  { id: 'ppt-12', name: 'Iron(II) + Hydroxide', category: 'Precipitation / Double Displacement', equation: 'FeSO4 + NaOH -> Fe(OH)2(s) + Na2SO4(aq)', summary: 'Dirty green Fe(OH)₂ precipitate.' },
  { id: 'ppt-13', name: 'Zinc + Hydroxide', category: 'Precipitation / Double Displacement', equation: 'ZnSO4 + NaOH -> Zn(OH)2(s) + Na2SO4(aq)', summary: 'Gelatinous white amphoteric Zn(OH)₂ precipitate (dissolves in excess NaOH).' },
  { id: 'ppt-14', name: 'Aluminium + Hydroxide', category: 'Precipitation / Double Displacement', equation: 'AlCl3 + NaOH -> Al(OH)3(s) + NaCl(aq)', summary: 'Gelatinous white Al(OH)₃ precipitate.' },
  { id: 'ppt-15', name: 'Group II Cation Test (CuS)', category: 'Precipitation / Double Displacement', equation: 'CuSO4 + H2S -> CuS(s) + H2SO4(aq)', summary: 'Black CuS precipitates even in acidic medium due to ultra-low Ksp.' },
  { id: 'ppt-16', name: 'Lead(II) + H₂S Test', category: 'Precipitation / Double Displacement', equation: 'Pb(NO3)2 + H2S -> PbS(s) + HNO3(aq)', summary: 'Jet-black PbS precipitate.' },
  { id: 'ppt-17', name: 'Lime Water Test for CO₂', category: 'Precipitation / Double Displacement', equation: 'Ca(OH)2 + CO2 -> CaCO3(s) + H2O(l)', summary: 'Clear lime water turns milky due to insoluble CaCO₃.' },
  { id: 'ppt-18', name: 'Ammonium Salt + Alkali Test', category: 'Precipitation / Double Displacement', equation: 'NH4Cl + NaOH -> NaCl(aq) + NH3(g) + H2O(l)', conditions: 'Warm / Δ', summary: 'Heating any NH₄⁺ salt with NaOH liberates pungent NH₃ gas.' },
  { id: 'ppt-19', name: 'Iron(III) Thiocyanate Blood-Red Test', category: 'Precipitation / Double Displacement', equation: 'FeCl3 + KSCN -> Fe(SCN)3(aq) + KCl(aq)', summary: 'Confirmatory test for Fe³⁺ forming blood-red complex.' },
  { id: 'ppt-20', name: 'Schweizer’s Deep Blue Complex', category: 'Precipitation / Double Displacement', equation: 'CuSO4 + NH3 -> Cu(NH3)4SO4(aq)', conditions: 'Excess aq. NH₃', summary: 'Forms deep royal-blue tetraamminecopper(II) complex.' },

  // Acid + Carbonate / Sulfide / Sulfite (7)
  { id: 'ac-1', name: 'Calcium Carbonate + HCl', category: 'Acid + Carbonate / Sulfide / Sulfite', equation: 'CaCO3 + HCl -> CaCl2(aq) + H2O(l) + CO2(g)', summary: 'Carbonate + acid liberates CO₂ gas with brisk effervescence.' },
  { id: 'ac-2', name: 'Sodium Carbonate + HCl', category: 'Acid + Carbonate / Sulfide / Sulfite', equation: 'Na2CO3 + HCl -> NaCl(aq) + H2O(l) + CO2(g)', summary: 'Brisk CO₂ effervescence and soluble NaCl.' },
  { id: 'ac-3', name: 'Sodium Bicarbonate + HCl', category: 'Acid + Carbonate / Sulfide / Sulfite', equation: 'NaHCO3 + HCl -> NaCl(aq) + H2O(l) + CO2(g)', summary: 'Baking soda + acid rapidly evolves CO₂ gas.' },
  { id: 'ac-4', name: 'Sodium Bicarbonate + Acetic Acid', category: 'Acid + Carbonate / Sulfide / Sulfite', equation: 'NaHCO3 + CH3COOH -> CH3COONa(aq) + H2O(l) + CO2(g)', summary: 'Carboxylic acid confirmatory effervescence test with NaHCO₃.' },
  { id: 'ac-5', name: 'Sodium Sulphite + HCl', category: 'Acid + Carbonate / Sulfide / Sulfite', equation: 'Na2SO3 + HCl -> NaCl(aq) + H2O(l) + SO2(g)', summary: 'Sulphite + dilute acid evolves suffocating SO₂ gas.' },
  { id: 'ac-6', name: 'Iron(II) Sulphide + H₂SO₄ (Kipp’s)', category: 'Acid + Carbonate / Sulfide / Sulfite', equation: 'FeS + H2SO4 -> FeSO4(aq) + H2S(g)', summary: 'Lab preparation of rotten-egg smelling H₂S gas.' },
  { id: 'ac-7', name: 'Zinc Sulphide + HCl', category: 'Acid + Carbonate / Sulfide / Sulfite', equation: 'ZnS + HCl -> ZnCl2(aq) + H2S(g)', summary: 'Sulphide salt + acid yields H₂S gas.' },

  // Metal + Acid / Water / Base & Conc Acid Redox (11)
  { id: 'ma-1', name: 'Zinc + Dilute HCl', category: 'Metal + Acid / Water / Base', equation: 'Zn + HCl -> ZnCl2(aq) + H2(g)', summary: 'Zn lies above H in the reactivity series and displaces H₂ gas.' },
  { id: 'ma-2', name: 'Zinc + Dilute H₂SO₄', category: 'Metal + Acid / Water / Base', equation: 'Zn + H2SO4 -> ZnSO4(aq) + H2(g)', summary: 'Classic lab preparation of H₂ gas.' },
  { id: 'ma-3', name: 'Magnesium + HCl', category: 'Metal + Acid / Water / Base', equation: 'Mg + HCl -> MgCl2(aq) + H2(g)', summary: 'Vigorous effervescence of H₂ gas.' },
  { id: 'ma-4', name: 'Iron + Dilute HCl', category: 'Metal + Acid / Water / Base', equation: 'Fe + HCl -> FeCl2(aq) + H2(g)', summary: 'Forms pale green FeCl₂ (H₂ prevents oxidation to Fe³⁺).' },
  { id: 'ma-5', name: 'Aluminium + HCl', category: 'Metal + Acid / Water / Base', equation: 'Al + HCl -> AlCl3(aq) + H2(g)', summary: 'Amphoteric Al dissolves vigorously in HCl liberating H₂.' },
  { id: 'ma-6', name: 'Sodium + Water', category: 'Metal + Acid / Water / Base', equation: 'Na + H2O -> NaOH(aq) + H2(g)', summary: 'Violently exothermic reaction; Na darts on water.' },
  { id: 'ma-7', name: 'Potassium + Water', category: 'Metal + Acid / Water / Base', equation: 'K + H2O -> KOH(aq) + H2(g)', summary: 'Extremely vigorous exothermic reaction burning with lilac flame.' },
  { id: 'ma-8', name: 'Calcium + Water', category: 'Metal + Acid / Water / Base', equation: 'Ca + H2O -> Ca(OH)2(aq) + H2(g)', summary: 'Calcium sinks then floats on H₂ bubbles; solution turns cloudy white.' },
  { id: 'ma-9', name: 'Zinc + Hot NaOH (Amphoteric)', category: 'Metal + Acid / Water / Base', equation: 'Zn + NaOH -> Na2ZnO2(aq) + H2(g)', conditions: 'Warm aq. NaOH', summary: 'Amphoteric Zn reacts with strong alkali forming sodium zincate + H₂.' },
  { id: 'ma-10', name: 'Copper + Conc. Nitric Acid', category: 'Redox Reaction', equation: 'Cu + HNO3 -> Cu(NO3)2(aq) + NO2(g) + H2O(l)', conditions: 'Conc. HNO₃', summary: 'Oxidizing conc. HNO₃ dissolves Cu giving blue Cu(NO₃)₂ and reddish-brown NO₂ fumes.' },
  { id: 'ma-11', name: 'Copper + Hot Conc. H₂SO₄', category: 'Redox Reaction', equation: 'Cu + H2SO4 -> CuSO4(aq) + SO2(g) + H2O(l)', conditions: 'Hot Conc. H₂SO₄', summary: 'Hot conc. H₂SO₄ acts as an oxidizing agent, forming blue CuSO₄ and pungent SO₂ gas.' },

  // Single Displacement (7)
  { id: 'sd-1', name: 'Iron Nail in Copper Sulphate', category: 'Single Displacement', equation: 'Fe + CuSO4 -> FeSO4(aq) + Cu(s)', summary: 'Fe > Cu in activity series: blue solution turns pale green with reddish-brown Cu coating.' },
  { id: 'sd-2', name: 'Zinc in Copper Sulphate', category: 'Single Displacement', equation: 'Zn + CuSO4 -> ZnSO4(aq) + Cu(s)', summary: 'Zn > Cu: blue solution becomes colorless; reddish-brown Cu precipitates (Daniell cell).' },
  { id: 'sd-3', name: 'Copper Wire in Silver Nitrate', category: 'Single Displacement', equation: 'Cu + AgNO3 -> Cu(NO3)2(aq) + Ag(s)', summary: 'Cu > Ag: colorless solution turns blue as shining silver crystals grow.' },
  { id: 'sd-4', name: 'Thermite Reaction', category: 'Single Displacement', equation: 'Al + Fe2O3 -> Al2O3(s) + Fe(l)', conditions: 'Ignition (Δ)', summary: 'Highly exothermic aluminothermic reduction producing molten iron for rail welding.' },
  { id: 'sd-5', name: 'Halogen Displacement (Cl₂ + KBr)', category: 'Single Displacement', equation: 'Cl2 + KBr -> KCl(aq) + Br2(aq)', summary: 'Cl₂ is a stronger oxidizer than Br₂; colorless solution turns orange-brown.' },
  { id: 'sd-6', name: 'Halogen Displacement (Cl₂ + KI)', category: 'Single Displacement', equation: 'Cl2 + KI -> KCl(aq) + I2(s)', summary: 'Cl₂ oxidizes I⁻ to I₂ (violet/brown; blue-black with starch).' },
  { id: 'sd-7', name: 'Halogen Displacement (Br₂ + KI)', category: 'Single Displacement', equation: 'Br2 + KI -> KBr(aq) + I2(s)', summary: 'Br₂ oxidizes I⁻ to I₂.' },

  // Thermal Decomposition (11)
  { id: 'td-1', name: 'Limestone Calcination', category: 'Thermal Decomposition', equation: 'CaCO3 <=> CaO(s) + CO2(g)', conditions: 'Heat (1100 K)', summary: 'Thermal decomposition of limestone into quicklime and CO₂.' },
  { id: 'td-2', name: 'Potassium Chlorate Decomposition', category: 'Thermal Decomposition', equation: 'KClO3 -> KCl(s) + O2(g)', conditions: 'Heat / MnO₂ catalyst', summary: 'Laboratory preparation of O₂ gas.' },
  { id: 'td-3', name: 'Lead(II) Nitrate Thermal Decomposition', category: 'Thermal Decomposition', equation: 'Pb(NO3)2 -> PbO(s) + NO2(g) + O2(g)', conditions: 'Strong Heat (Δ)', summary: 'Decrepitation leaving yellow PbO residue, reddish-brown NO₂ fumes, and O₂.' },
  { id: 'td-4', name: 'Ferrous Sulphate Thermal Decomposition', category: 'Thermal Decomposition', equation: 'FeSO4 -> Fe2O3(s) + SO2(g) + SO3(g)', conditions: 'Strong Heat (Δ)', summary: 'Green crystals turn reddish-brown Fe₂O₃ evolving suffocating SO₂ & white SO₃ fumes.' },
  { id: 'td-5', name: 'Ammonium Dichromate Volcano', category: 'Thermal Decomposition', equation: '(NH4)2Cr2O7 -> Cr2O3(s) + N2(g) + H2O(g)', conditions: 'Ignition (Δ)', summary: 'Orange crystals decompose violently into fluffy dark-green Cr₂O₃ ash, N₂, and steam.' },
  { id: 'td-6', name: 'Hydrogen Peroxide Decomposition', category: 'Thermal Decomposition', equation: 'H2O2 -> H2O(l) + O2(g)', conditions: 'MnO₂ catalyst / Light', summary: 'Disproportionation of H₂O₂ liberating O₂ bubbles.' },
  { id: 'td-7', name: 'Baking Soda Thermal Decomposition', category: 'Thermal Decomposition', equation: 'NaHCO3 -> Na2CO3(s) + H2O(g) + CO2(g)', conditions: 'Heat (Δ)', summary: 'Releases CO₂ that makes baked dough rise.' },
  { id: 'td-8', name: 'Copper Carbonate Decomposition', category: 'Thermal Decomposition', equation: 'CuCO3 -> CuO(s) + CO2(g)', conditions: 'Heat (Δ)', summary: 'Green CuCO₃ turns black CuO and evolves CO₂.' },
  { id: 'td-9', name: 'PCl₅ Dissociation', category: 'Thermal Decomposition', equation: 'PCl5 <=> PCl3(g) + Cl2(g)', conditions: 'Heat (500 K)', summary: 'Reversible gas-phase dissociation with Δn_g = +1.' },
  { id: 'td-10', name: 'Mercuric Oxide Decomposition', category: 'Thermal Decomposition', equation: 'HgO -> Hg(l) + O2(g)', conditions: 'Heat (Δ)', summary: 'Red HgO decomposes to silvery liquid mercury droplets and O₂.' },
  { id: 'td-11', name: 'Silver Nitrate Thermal Decomposition', category: 'Thermal Decomposition', equation: 'AgNO3 -> Ag(s) + NO2(g) + O2(g)', conditions: 'Strong Heat (Δ)', summary: 'Decomposes to metallic silver, brown NO₂ fumes, and O₂.' },

  // Combination / Synthesis (8)
  { id: 'syn-1', name: 'Haber-Bosch Process', category: 'Combination / Synthesis', equation: 'N2 + H2 <=> NH3(g)', conditions: 'Fe catalyst, 700 K, 200 atm', summary: 'Exothermic synthesis of ammonia (Δn_g = −2).' },
  { id: 'syn-2', name: 'Contact Process (SO₃)', category: 'Combination / Synthesis', equation: 'SO2 + O2 <=> SO3(g)', conditions: 'V₂O₅ catalyst, 720 K', summary: 'Catalytic oxidation of SO₂ to SO₃.' },
  { id: 'syn-3', name: 'Hydrogen + Oxygen', category: 'Combination / Synthesis', equation: 'H2 + O2 -> H2O(l)', conditions: 'Spark / Ignition', summary: 'Explosive exothermic combination forming water.' },
  { id: 'syn-4', name: 'Magnesium Ribbon Burning', category: 'Combination / Synthesis', equation: 'Mg + O2 -> MgO(s)', conditions: 'Ignition', summary: 'Burns with a dazzling white flame leaving white MgO ash.' },
  { id: 'syn-5', name: 'Slaking of Quicklime', category: 'Combination / Synthesis', equation: 'CaO + H2O -> Ca(OH)2(aq)', summary: 'Vigorously exothermic hydration with hissing sound forming slaked lime.' },
  { id: 'syn-6', name: 'Sodium + Chlorine', category: 'Combination / Synthesis', equation: 'Na + Cl2 -> NaCl(s)', summary: 'Vigorous synthesis forming white ionic NaCl crystals.' },
  { id: 'syn-7', name: 'Nitric Oxide + Oxygen', category: 'Combination / Synthesis', equation: 'NO + O2 -> NO2(g)', summary: 'Colorless NO immediately turns reddish-brown NO₂ in air.' },
  { id: 'syn-8', name: 'Iron + Sulphur', category: 'Combination / Synthesis', equation: 'Fe + S -> FeS(s)', conditions: 'Heat', summary: 'Exothermic glow forming non-magnetic black iron(II) sulphide.' },

  // Classic JEE Redox (6)
  { id: 'rx-1', name: 'Permanganate + Fe²⁺ (Acidic)', category: 'Redox Reaction', equation: 'MnO4- + Fe2+ + H+ -> Mn2+(aq) + Fe3+(aq) + H2O(l)', summary: 'n-factor: MnO₄⁻ = 5, Fe²⁺ = 1. Deep purple discharges to pale yellow/colorless.' },
  { id: 'rx-2', name: 'Permanganate + Oxalate (Acidic)', category: 'Redox Reaction', equation: 'MnO4- + C2O42- + H+ -> Mn2+(aq) + CO2(g) + H2O(l)', conditions: 'Warm (60 °C)', summary: 'Autocatalytic redox titration (Mn²⁺ catalyzes); purple discharges with CO₂ bubbles.' },
  { id: 'rx-3', name: 'Dichromate + Fe²⁺ (Acidic)', category: 'Redox Reaction', equation: 'Cr2O72- + Fe2+ + H+ -> Cr3+(aq) + Fe3+(aq) + H2O(l)', summary: 'n-factor: Cr₂O₇²⁻ = 6. Bright orange turns green.' },
  { id: 'rx-4', name: 'Dichromate + SO₂ (Acidic)', category: 'Redox Reaction', equation: 'Cr2O72- + SO2 + H+ -> Cr3+(aq) + SO4^2-(aq) + H2O(l)', summary: 'Confirmatory test for SO₂: orange acidified dichromate turns emerald green.' },
  { id: 'rx-5', name: 'Lab Preparation of Cl₂ (MnO₂ + HCl)', category: 'Redox Reaction', equation: 'MnO2 + HCl -> MnCl2(aq) + Cl2(g) + H2O(l)', conditions: 'Warm', summary: 'Black MnO₂ oxidizes conc. HCl to greenish-yellow Cl₂ gas.' },
  { id: 'rx-6', name: 'Iodometric Thiosulphate Titration', category: 'Redox Reaction', equation: 'I2 + S2O32- -> I-(aq) + S4O6^2-(aq)', summary: 'Brown iodine reduced to colorless I⁻; tetrathionate S₄O₆²⁻ formed.' },

  // Organic & Combustion (10)
  { id: 'org-1', name: 'Methane Combustion', category: 'Combustion', equation: 'CH4 + O2 -> CO2(g) + H2O(g)', conditions: 'Ignition', summary: 'Complete combustion with clean blue flame.' },
  { id: 'org-2', name: 'Propane Combustion', category: 'Combustion', equation: 'C3H8 + O2 -> CO2(g) + H2O(g)', conditions: 'Ignition', summary: 'Complete alkane combustion.' },
  { id: 'org-3', name: 'Ethanol Combustion', category: 'Combustion', equation: 'C2H5OH + O2 -> CO2(g) + H2O(g)', conditions: 'Ignition', summary: 'Clean pale blue flame forming CO₂ and water.' },
  { id: 'org-4', name: 'Glucose Cellular Respiration', category: 'Combustion', equation: 'C6H12O6 + O2 -> CO2(g) + H2O(l)', summary: 'Complete oxidation of glucose releasing 2880 kJ/mol.' },
  { id: 'org-5', name: 'Ethanol + Sodium Test', category: 'Organic Reaction', equation: 'C2H5OH + Na -> C2H5ONa(aq) + H2(g)', summary: 'Active −OH group test: brisk effervescence of H₂ gas (burns with pop).' },
  { id: 'org-6', name: 'Ethene + Bromine (Unsaturation)', category: 'Organic Reaction', equation: 'C2H4 + Br2 -> C2H4Br2(l)', conditions: 'CCl₄', summary: 'Electrophilic anti-addition decolorizes reddish-brown Br₂ immediately.' },
  { id: 'org-7', name: 'Hydrogenation of Ethene', category: 'Organic Reaction', equation: 'C2H4 + H2 -> C2H6(g)', conditions: 'Ni / Pd / Pt catalyst', summary: 'Syn-addition of H₂ across C=C double bond.' },
  { id: 'org-8', name: 'Fischer Esterification', category: 'Organic Reaction', equation: 'CH3COOH + C2H5OH <=> CH3COOC2H5(l) + H2O(l)', conditions: 'Conc. H₂SO₄, Δ', summary: 'Fruity sweet-smelling ethyl acetate ester forms.' },
  { id: 'org-9', name: 'Chlorination of Methane', category: 'Organic Reaction', equation: 'CH4 + Cl2 -> CH3Cl(g) + HCl(g)', conditions: 'UV light (hν)', summary: 'Free-radical substitution forming chloromethane and HCl fumes.' },
  { id: 'org-10', name: 'Nitration of Benzene', category: 'Organic Reaction', equation: 'C6H6 + HNO3 -> C6H5NO2(l) + H2O(l)', conditions: 'Conc. H₂SO₄, 330 K', summary: 'Electrophilic aromatic substitution (NO₂⁺) forming pale yellow oily nitrobenzene.' },
];

export const PREDICTOR_QUICK_PRESETS: Array<{ label: string; reactants: string }> = [
  { label: 'AgNO₃ + NaCl', reactants: 'AgNO3 + NaCl' },
  { label: 'Pb(NO₃)₂ + KI', reactants: 'Pb(NO3)2 + KI' },
  { label: 'Fe + CuSO₄', reactants: 'Fe + CuSO4' },
  { label: 'CaCO₃ + HCl', reactants: 'CaCO3 + HCl' },
  { label: 'Cu + conc. HNO₃', reactants: 'Cu + HNO3' },
  { label: 'MnO₄⁻ + Fe²⁺ + H⁺', reactants: 'MnO4- + Fe2+ + H+' },
  { label: 'CuSO₄ + NaOH', reactants: 'CuSO4 + NaOH' },
  { label: '(NH₄)₂Cr₂O₇ (Δ)', reactants: '(NH4)2Cr2O7' },
  { label: 'C₄H₁₀ + O₂', reactants: 'C4H10 + O2' },
  { label: 'BaCl₂ + Na₂SO₄', reactants: 'BaCl2 + Na2SO4' },
  { label: 'Cu + HCl (Activity)', reactants: 'Cu + HCl' },
];

const REACTIVITY_ORDER = ['K', 'Na', 'Ba', 'Ca', 'Mg', 'Al', 'Mn', 'Zn', 'Cr', 'Fe', 'Co', 'Ni', 'Sn', 'Pb', 'H', 'Cu', 'Hg', 'Ag', 'Pt', 'Au'];

const METAL_VALENCY: Record<string, number> = {
  Li: 1, Na: 1, K: 1, Ag: 1, NH4: 1, Be: 2, Mg: 2, Ca: 2, Ba: 2, Zn: 2,
  Cu: 2, Fe: 2, Pb: 2, Ni: 2, Sn: 2, Mn: 2, Hg: 2, Co: 2, Al: 3, Cr: 3,
};

const KNOWN_ANIONS: Array<{ sym: string; charge: number }> = [
  { sym: 'CH3COO', charge: 1 }, { sym: 'HCO3', charge: 1 }, { sym: 'Cr2O7', charge: 2 },
  { sym: 'CrO4', charge: 2 }, { sym: 'C2O4', charge: 2 }, { sym: 'MnO4', charge: 1 },
  { sym: 'SO4', charge: 2 }, { sym: 'SO3', charge: 2 }, { sym: 'CO3', charge: 2 },
  { sym: 'PO4', charge: 3 }, { sym: 'NO3', charge: 1 }, { sym: 'NO2', charge: 1 },
  { sym: 'ClO3', charge: 1 }, { sym: 'SCN', charge: 1 }, { sym: 'OH', charge: 1 },
  { sym: 'CN', charge: 1 }, { sym: 'Cl', charge: 1 }, { sym: 'Br', charge: 1 },
  { sym: 'I', charge: 1 }, { sym: 'F', charge: 1 }, { sym: 'S', charge: 2 },
  { sym: 'O', charge: 2 },
];

function numGcd(a: number, b: number): number {
  return b === 0 ? a : numGcd(b, a % b);
}

function buildIonicFormula(cation: string, cCharge: number, anion: string, aCharge: number): string {
  const g = numGcd(cCharge, aCharge);
  const cCount = aCharge / g;
  const aCount = cCharge / g;
  const isPolyCat = cation === 'NH4';
  const isPolyAn = /[A-Z].*[A-Z]|[A-Z]\d/.test(anion) && anion.length > 1;
  const cPart = cCount > 1 ? (isPolyCat ? `(${cation})${cCount}` : `${cation}${cCount}`) : cation;
  const aPart = aCount > 1 ? (isPolyAn ? `(${anion})${aCount}` : `${anion}${aCount}`) : anion;
  return `${cPart}${aPart}`;
}

function splitIonicCompound(formula: string): { cation: string; cCharge: number; anion: string; aCharge: number } | null {
  const clean = formula.replace(/\((g|aq|l|s)\)$/i, '').trim();
  if (clean === 'CH3COOH') return { cation: 'H', cCharge: 1, anion: 'CH3COO', aCharge: 1 };
  if (clean === 'H2O') return { cation: 'H', cCharge: 1, anion: 'OH', aCharge: 1 };
  if (/^\(?NH4\)?/.test(clean)) {
    const rest = clean.replace(/^\(?NH4\)?\d*/, '');
    for (const an of KNOWN_ANIONS) {
      if (rest.startsWith(an.sym) || rest.startsWith(`(${an.sym})`)) {
        return { cation: 'NH4', cCharge: 1, anion: an.sym, aCharge: an.charge };
      }
    }
  }
  const leadH = clean.match(/^H(\d*)(.+)$/);
  if (leadH) {
    for (const an of KNOWN_ANIONS) {
      if (leadH[2] === an.sym) return { cation: 'H', cCharge: 1, anion: an.sym, aCharge: an.charge };
    }
  }
  const catM = clean.match(/^([A-Z][a-z]?)(\d*)(.+)$/);
  if (!catM || !METAL_VALENCY[catM[1]]) return null;
  const cation = catM[1];
  const catCount = catM[2] ? Number(catM[2]) : 1;
  const rest = catM[3];
  for (const an of KNOWN_ANIONS) {
    const polyRe = new RegExp(`^\\(${an.sym}\\)(\\d*)$`);
    const simpRe = new RegExp(`^${an.sym}(\\d*)$`);
    const pm = rest.match(polyRe);
    const sm = rest.match(simpRe);
    if (pm || sm) {
      const aCount = Number((pm?.[1] || sm?.[1]) || '1');
      const inferredCCharge = Math.round((aCount * an.charge) / catCount);
      return {
        cation,
        cCharge: inferredCCharge || METAL_VALENCY[cation],
        anion: an.sym,
        aCharge: an.charge,
      };
    }
  }
  return null;
}

function predictPhaseBySolubility(cation: string, anion: string): PhaseTag {
  if (['Na', 'K', 'Li', 'NH4'].includes(cation)) return 'aq';
  if (['NO3', 'CH3COO', 'ClO3'].includes(anion)) return 'aq';
  if (['Cl', 'Br', 'I'].includes(anion)) return ['Ag', 'Pb', 'Hg'].includes(cation) ? 's' : 'aq';
  if (anion === 'SO4') return ['Ba', 'Pb', 'Ca', 'Ag'].includes(cation) ? 's' : 'aq';
  if (['CO3', 'PO4', 'SO3', 'CrO4', 'C2O4'].includes(anion)) return 's';
  if (anion === 'S') return ['Ca', 'Ba', 'Mg'].includes(cation) ? 'aq' : 's';
  if (anion === 'OH') return ['Ba', 'Ca'].includes(cation) ? 'aq' : 's';
  return 'aq';
}

export interface ProductPredictionResult {
  matchedRule: string;
  category: ReactionCategory;
  rawEquation: string;
  balanced: BalancedChemEquation | null;
  observations: EquationObservation[];
  conditions?: string;
  explanation: string;
  noReaction?: boolean;
}

export function predictProductsFromReactants(reactantsInput: string): ProductPredictionResult {
  const lhsClean = reactantsInput
    .trim()
    .replace(/(<=>|⇌|->|=>|=).*$/, '')
    .trim();
  const rParts = lhsClean
    .split(/\s+\+\s+|(?<=[a-zA-Z0-9)\]])\+(?=[A-Z(])/)
    .map((x) => x.replace(/^\d+\s*/, '').replace(/\((g|aq|l|s)\)$/i, '').trim())
    .filter(Boolean);

  if (rParts.length === 0) {
    return {
      matchedRule: 'Empty Input',
      category: 'No Reaction',
      rawEquation: '',
      balanced: null,
      observations: [],
      explanation: 'Enter one or more chemical reactants separated by "+".',
      noReaction: true,
    };
  }

  const inputSig = [...rParts].map((r) => r.toLowerCase()).sort().join('|');

  // Tier 1: Curated 80-reaction dataset match
  for (const entry of CHEM_REACTION_DATASET) {
    const lhs = entry.equation.split(/<=>|->/)[0];
    const eParts = lhs
      .split(/\s+\+\s+/)
      .map((x) => x.replace(/^\d+\s*/, '').replace(/\((g|aq|l|s)\)$/i, '').trim().toLowerCase())
      .sort()
      .join('|');
    if (eParts === inputSig) {
      let balanced: BalancedChemEquation | null = null;
      let observations: EquationObservation[] = [];
      try {
        balanced = balanceAndAnalyzeChemEquation(entry.equation);
        observations = analyzeEquationObservations(balanced);
      } catch {
        // ignore
      }
      return {
        matchedRule: entry.name,
        category: entry.category,
        rawEquation: entry.equation,
        balanced,
        observations,
        conditions: entry.conditions,
        explanation: entry.summary,
      };
    }
  }

  // Tier 2: Rule-based Inorganic/Combustion predictor
  let predictedEq = '';
  let category: ReactionCategory = 'Combination / Synthesis';
  let matchedRule = 'Rule Engine';
  let conditions: string | undefined;
  let explanation = '';
  let noReaction = false;

  if (rParts.length === 1) {
    const m = rParts[0].match(/^([A-Z][a-z]?)CO3$/);
    if (m && !['Na', 'K', 'Li'].includes(m[1]) && METAL_VALENCY[m[1]]) {
      const oxide = buildIonicFormula(m[1], METAL_VALENCY[m[1]], 'O', 2);
      predictedEq = `${rParts[0]} -> ${oxide}(s) + CO2(g)`;
      category = 'Thermal Decomposition';
      matchedRule = 'Thermal Carbonate Decomposition';
      conditions = 'Heat (Δ)';
      explanation = 'Metal carbonate decomposes upon heating into metal oxide and carbon dioxide gas.';
    }
  } else if (rParts.length === 2) {
    const [a, b] = rParts;
    // Rule 2A Combustion
    if (a === 'O2' || b === 'O2') {
      const fuel = a === 'O2' ? b : a;
      if (/^C\d*H\d+(?:O\d*)?$/.test(fuel) || /^C\d*H\d+OH$/.test(fuel)) {
        predictedEq = `${fuel} + O2 -> CO2(g) + H2O(g)`;
        category = 'Combustion';
        matchedRule = 'Hydrocarbon Combustion';
        conditions = 'Ignition / Excess O₂';
        explanation = 'Complete combustion of hydrocarbon/alcohol produces CO₂ and H₂O vapor.';
      } else if (METAL_VALENCY[fuel]) {
        const oxide = buildIonicFormula(fuel, METAL_VALENCY[fuel], 'O', 2);
        predictedEq = `${fuel} + O2 -> ${oxide}(s)`;
        category = 'Combination / Synthesis';
        matchedRule = 'Metal Oxidation';
        explanation = 'Direct combination of metal with oxygen forming metal oxide.';
      }
    }

    // Rule 2B Halogenation & Halogen Displacement
    if (!predictedEq && (['F2', 'Cl2', 'Br2', 'I2'].includes(a) || ['F2', 'Cl2', 'Br2', 'I2'].includes(b))) {
      const hal = ['F2', 'Cl2', 'Br2', 'I2'].includes(a) ? a : b;
      const other = hal === a ? b : a;
      const halEl = hal.slice(0, -1);
      const halRank = ['F', 'Cl', 'Br', 'I'].indexOf(halEl);
      if (METAL_VALENCY[other]) {
        const halide = buildIonicFormula(other, METAL_VALENCY[other], halEl, 1);
        predictedEq = `${other} + ${hal} -> ${halide}(s)`;
        matchedRule = 'Direct Halogenation';
      } else {
        const parsedSalt = splitIonicCompound(other);
        if (parsedSalt && ['F', 'Cl', 'Br', 'I'].includes(parsedSalt.anion)) {
          const anRank = ['F', 'Cl', 'Br', 'I'].indexOf(parsedSalt.anion);
          if (halRank < anRank) {
            const newSalt = buildIonicFormula(parsedSalt.cation, parsedSalt.cCharge, halEl, 1);
            const dispHal = `${parsedSalt.anion}2(${parsedSalt.anion === 'I' ? 's' : parsedSalt.anion === 'Br' ? 'aq' : 'g'})`;
            predictedEq = `${hal} + ${other} -> ${newSalt}(aq) + ${dispHal}`;
            category = 'Single Displacement';
            matchedRule = 'Halogen Displacement';
            explanation = `${hal} is a stronger oxidizing agent than ${parsedSalt.anion}₂ and displaces ${parsedSalt.anion}⁻.`;
          } else {
            noReaction = true;
            category = 'No Reaction';
            matchedRule = 'No Halogen Displacement';
            explanation = `${hal} cannot displace ${parsedSalt.anion}⁻ because oxidizing power follows F₂ > Cl₂ > Br₂ > I₂.`;
          }
        }
      }
    }

    // Rule 2C Metal + Acid or Metal + Salt
    if (!predictedEq && !noReaction && (METAL_VALENCY[a] || METAL_VALENCY[b])) {
      const metal = METAL_VALENCY[a] ? a : b;
      const comp = metal === a ? b : a;
      const parsedComp = splitIonicCompound(comp);
      if (parsedComp) {
        const mRank = REACTIVITY_ORDER.indexOf(metal);
        const cRank = REACTIVITY_ORDER.indexOf(parsedComp.cation);
        if (mRank !== -1 && cRank !== -1) {
          if (mRank < cRank) {
            const salt = buildIonicFormula(metal, METAL_VALENCY[metal], parsedComp.anion, parsedComp.aCharge);
            const saltPhase = predictPhaseBySolubility(metal, parsedComp.anion);
            const tail = parsedComp.cation === 'H' ? 'H2(g)' : `${parsedComp.cation}(s)`;
            predictedEq = `${metal} + ${comp} -> ${salt}(${saltPhase}) + ${tail}`;
            category = parsedComp.cation === 'H' ? 'Metal + Acid / Water / Base' : 'Single Displacement';
            matchedRule = 'Activity Series Displacement';
            explanation = `${metal} lies above ${parsedComp.cation} in the reactivity series and displaces it.`;
          } else {
            noReaction = true;
            category = 'No Reaction';
            matchedRule = 'No Displacement (Reactivity Series)';
            explanation = `${metal} lies below ${parsedComp.cation} in the metal activity series — no spontaneous reaction.`;
          }
        }
      }
    }

    // Rule 2D Metathesis & Acid-Base
    if (!predictedEq && !noReaction) {
      const pA = splitIonicCompound(a);
      const pB = splitIonicCompound(b);
      if (pA && pB) {
        if ((pA.cation === 'H' && (pB.anion === 'OH' || pB.anion === 'O')) || (pB.cation === 'H' && (pA.anion === 'OH' || pA.anion === 'O'))) {
          const acid = pA.cation === 'H' ? pA : pB;
          const base = pA.cation === 'H' ? pB : pA;
          const salt = buildIonicFormula(base.cation, base.cCharge, acid.anion, acid.aCharge);
          const phase = predictPhaseBySolubility(base.cation, acid.anion);
          predictedEq = `${a} + ${b} -> ${salt}(${phase}) + H2O(l)`;
          category = 'Acid-Base Neutralization';
          matchedRule = 'Acid-Base Neutralization';
          explanation = 'Proton transfer forms ionic salt and liquid water.';
        } else if ((pA.cation === 'H' && (pB.anion === 'CO3' || pB.anion === 'HCO3')) || (pB.cation === 'H' && (pA.anion === 'CO3' || pA.anion === 'HCO3'))) {
          const acid = pA.cation === 'H' ? pA : pB;
          const carb = pA.cation === 'H' ? pB : pA;
          const salt = buildIonicFormula(carb.cation, carb.cCharge, acid.anion, acid.aCharge);
          const phase = predictPhaseBySolubility(carb.cation, acid.anion);
          predictedEq = `${a} + ${b} -> ${salt}(${phase}) + H2O(l) + CO2(g)`;
          category = 'Acid + Carbonate / Sulfide / Sulfite';
          matchedRule = 'Acid + Carbonate';
          explanation = 'Acid decomposes carbonate/bicarbonate to liberate CO₂ gas.';
        } else {
          const s1 = buildIonicFormula(pA.cation, pA.cCharge, pB.anion, pB.aCharge);
          const ph1 = predictPhaseBySolubility(pA.cation, pB.anion);
          const s2 = buildIonicFormula(pB.cation, pB.cCharge, pA.anion, pA.aCharge);
          const ph2 = predictPhaseBySolubility(pB.cation, pA.anion);
          predictedEq = `${a} + ${b} -> ${s1}(${ph1}) + ${s2}(${ph2})`;
          category = 'Precipitation / Double Displacement';
          matchedRule = ph1 === 's' || ph2 === 's' ? 'Precipitation Metathesis' : 'Double Ion Exchange';
          explanation = ph1 === 's' || ph2 === 's' ? 'Insoluble precipitate drives double displacement.' : 'Double displacement ion exchange in solution.';
        }
      }
    }
  }

  if (!predictedEq && !noReaction) {
    return {
      matchedRule: 'Not in Rule Engine',
      category: 'No Reaction',
      rawEquation: '',
      balanced: null,
      observations: [],
      explanation: 'Try specifying products directly or select a reaction from the 80-Reaction Dataset.',
      noReaction: true,
    };
  }

  let balanced: BalancedChemEquation | null = null;
  let observations: EquationObservation[] = [];
  if (predictedEq) {
    try {
      balanced = balanceAndAnalyzeChemEquation(predictedEq);
      observations = analyzeEquationObservations(balanced);
    } catch {
      // ignore
    }
  }

  return {
    matchedRule,
    category,
    rawEquation: predictedEq,
    balanced,
    observations,
    conditions,
    explanation,
    noReaction,
  };
}
