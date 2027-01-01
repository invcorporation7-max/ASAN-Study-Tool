import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LabNotebookPanel } from './LabNotebookPanel';
import { ConfirmActionModal } from './ConfirmActionModal';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Check,
  Code,
  Droplet,
  Droplets,
  FileText,
  Filter,
  Flame,
  FlaskConical,
  FolderOpen,
  Gauge,
  GraduationCap,
  Hand,
  Home,
  Lock,
  Pipette,
  Play,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  Shuffle,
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
import {
  AnswerBookletNotebook,
  AsanQuestionPaperCard,
  ExamProctorOverlay,
  FullMarksSetupModal,
  LabModeSwitcherBar,
  PracticeModeRunner,
  buildChemExamPaper,
  type LabExamQuestion,
  type LabMode,
} from './LabExamFramework';
import { setGlobalExamLock } from '../lib/examLock';
import { InlineAppDocsPanel } from './AppGuideModal';
import { useAuth } from '../context/AuthContext';
import { useSuperNav } from '../context/SuperNavContext';
import type { ChemistryLabSpecs } from '../types';
import {
  CHEM_LAB_SPECS_UPDATED_EVENT,
  DEFAULT_CHEM_LAB_SPECS,
  loadChemLabSpecs,
  matchesScopedStudioShortcut,
} from '../lib/workspacePrefs';
import {
  CONTRIBUTOR_MODULES_UPDATED_EVENT,
  fetchPublicContributorModules,
  formatChemInputLabel,
  type ChemObservationRule,
  type ContributorChemPractical,
  type ContributorModulesBundle,
  type ContributorPracticePrompt,
} from '../lib/contributorModules';
import {
  ALL_CHEM_SALTS,
  INDICATORS,
  KNOWN_SALTS,
  PREDEFINED_EXPERIMENTS,
  STRONG_REAGENTS,
  STUDENT_REAGENTS,
  TITRATION_PRESETS,
  UNKNOWN_SALTS,
  computeReaction,
  createSessionUnknownSaltMap,
  evaluateTitrationFlaskState,
  resolveSessionSaltItem,
  type DefinedExperiment,
  type SaltItem,
  type TubeSlot,
} from '../lib/chemistryManualData';

export {
  ALL_CHEM_SALTS,
  INDICATORS,
  KNOWN_SALTS,
  PREDEFINED_EXPERIMENTS,
  STRONG_REAGENTS,
  STUDENT_REAGENTS,
  TITRATION_PRESETS,
  UNKNOWN_SALTS,
  computeReaction,
  evaluateTitrationFlaskState,
  type DefinedExperiment,
  type SaltItem,
  type TubeSlot,
};
import {
  WORKSPACE_STATES_HYDRATED_EVENT,
  getHydratedWorkspaceState,
  saveWorkspaceStateToDb,
} from '../lib/workspaceStateSync';
import {
  formatCountdownReadout,
  formatStopwatchReadout,
  useWorkspaceUtilityTools,
  WorkspaceUtilityBar,
  WorkspaceUtilityPopups,
} from './WorkspaceUtilityTools';
import {
  INITIAL_CHEMISTRY_BLOCKS,
  LabBlockNode,
  LabBlockWorkspace,
  LabExecutionResult,
  nextLabBlockId,
} from './studio/LabBlockWorkspace';
import { useDevicePairSync } from '../lib/devicePairSync';
import { DualDeviceSplitShell } from './DualDeviceSplitShell';

// Core chemistry data & reaction engine imported and re-exported from ../lib/chemistryManualData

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
// Renovated v1.15 Types, Apparatus Catalog, Stations & Helpers
// ============================================================================

type StationCode = 'WS' | 'SS' | 'TS' | 'TL' | 'AP' | 'BN' | 'SK' | 'PT' | 'IN' | 'SM';
type HandSide = 'LHS' | 'RHS';
type PegDryness = 'DRY' | 'WET';
type ApparatusTypeId =
  | 'pipette'
  | 'burette'
  | 'funnel'
  | 'filter_paper'
  | 'utube_cork'
  | 'clamp_stand'
  | 'beaker'
  | 'conical_flask'
  | 'tube_holder';

interface InventorySlotItem {
  id: string;
  kind: 'apparatus' | 'reagent';
  name: string;
  shortCode: string;
  apparatusType?: ApparatusTypeId;
  reagentId?: string;
  reagentSource?: 'student' | 'teacher' | 'salt' | 'indicator';
  reagentFormula?: string;
  reagentKind?: 'liquid' | 'solid' | 'wash';
  bottleColor?: string;
}

function buildApparatusCatalog(specs: ChemistryLabSpecs = DEFAULT_CHEM_LAB_SPECS): InventorySlotItem[] {
  return [
    {
      id: 'pipette',
      kind: 'apparatus',
      name: `Volumetric Pipette (${specs.pipetteCapacityMl} mL)`,
      shortCode: `Pipette (${specs.pipetteCapacityMl} mL)`,
      apparatusType: 'pipette',
    },
    {
      id: 'burette',
      kind: 'apparatus',
      name: `Graduated Burette (${specs.buretteCapacityMl} mL)`,
      shortCode: `Burette (${specs.buretteCapacityMl} mL)`,
      apparatusType: 'burette',
    },
    {
      id: 'funnel',
      kind: 'apparatus',
      name: 'Glass Filtration Funnel',
      shortCode: 'Filtration Funnel',
      apparatusType: 'funnel',
    },
    {
      id: 'filter_paper',
      kind: 'apparatus',
      name: 'Filter Paper Sheet',
      shortCode: 'Filter Paper',
      apparatusType: 'filter_paper',
    },
    {
      id: 'utube_cork',
      kind: 'apparatus',
      name: 'U-Tube w/ Cork (Lime Water CO₂)',
      shortCode: 'U-Tube w/ Cork',
      apparatusType: 'utube_cork',
    },
    {
      id: 'clamp_stand',
      kind: 'apparatus',
      name: 'Retort Clamp & Stand',
      shortCode: 'Clamp & Stand',
      apparatusType: 'clamp_stand',
    },
    {
      id: 'beaker',
      kind: 'apparatus',
      name: `Borosilicate Beaker (${specs.beakerCapacityMl} mL)`,
      shortCode: `Beaker (${specs.beakerCapacityMl} mL)`,
      apparatusType: 'beaker',
    },
    {
      id: 'conical_flask',
      kind: 'apparatus',
      name: 'Erlenmeyer Conical Flask',
      shortCode: 'Conical Flask',
      apparatusType: 'conical_flask',
    },
    {
      id: 'tube_holder',
      kind: 'apparatus',
      name: 'Wooden Test-Tube Holder',
      shortCode: 'Tube Holder',
      apparatusType: 'tube_holder',
    },
  ];
}

const APPARATUS_TOOLKIT_CATALOG: InventorySlotItem[] = buildApparatusCatalog(DEFAULT_CHEM_LAB_SPECS);

type PtMode = 'pipette' | 'burette';
type VesselKind = 'none' | 'beaker' | 'conical_flask' | 'test_tube';

interface PtVesselState {
  kind: VesselKind;
  reagentId: string; // '' | 'water' | reagent id
  reagentLabel: string;
  volumeMl: number;
  indicatorId: string | null;
  shaken: boolean;
}

interface TableContainerSlot {
  slotNo: 1 | 2 | 3;
  roleLabel: string;
  kind: VesselKind;
  reagentId: string;
  reagentLabel: string;
  volumeMl: number;
  indicatorId: string | null;
  shaken: boolean;
}

const MAX_INVENTORY_SLOTS = 9;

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
  chemVersion?: number;
  uprightSlots: UprightSlot[];
  invertedPegs: InvertedPegSlot[];
  lhsTube: TubeSlot | null;
  rhsTube: TubeSlot | null;
  activeHand: HandSide;
  lhsSourceSlot: number | null;
  rhsSourceSlot: number | null;
  inventory: InventorySlotItem[];
  buretteVolumeMl: number;
  buretteFilledMl?: number;
  flaskAcidVolumeMl: number;
  titrationIndicator: string;
  pipetteDrawMl: number;
  pipetteReagentId: string;
  tableContainerSlots?: TableContainerSlot[];
  sessionUnknownMap?: Record<string, string>;
  notebookText: string;
  burnerFlameType: 'blue' | 'yellow';
  divideCount: number;
}

const DEFAULT_UPRIGHT_SLOTS = (): UprightSlot[] => [
  { slotNo: 1, tube: null },
  { slotNo: 2, tube: null },
  { slotNo: 3, tube: null },
  { slotNo: 4, tube: null },
  { slotNo: 5, tube: null },
];

const DEFAULT_INVERTED_PEGS = (): InvertedPegSlot[] => [
  { pegNo: 1, hasTube: true, dryness: 'DRY' },
  { pegNo: 2, hasTube: true, dryness: 'DRY' },
  { pegNo: 3, hasTube: true, dryness: 'DRY' },
  { pegNo: 4, hasTube: true, dryness: 'DRY' },
  { pegNo: 5, hasTube: true, dryness: 'DRY' },
];

const DEFAULT_INVENTORY = (): InventorySlotItem[] => [];

const DEFAULT_TABLE_SLOTS = (): TableContainerSlot[] => [
  {
    slotNo: 1,
    roleLabel: 'Below Burette',
    kind: 'none',
    reagentId: '',
    reagentLabel: '',
    volumeMl: 0,
    indicatorId: null,
    shaken: false,
  },
  {
    slotNo: 2,
    roleLabel: 'Table Center',
    kind: 'none',
    reagentId: '',
    reagentLabel: '',
    volumeMl: 0,
    indicatorId: null,
    shaken: false,
  },
  {
    slotNo: 3,
    roleLabel: 'Table Right',
    kind: 'none',
    reagentId: '',
    reagentLabel: '',
    volumeMl: 0,
    indicatorId: null,
    shaken: false,
  },
];

function sanitizeChemInventory(items: unknown): InventorySlotItem[] {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item): item is InventorySlotItem => {
      if (!item || typeof item !== 'object') return false;
      const obj = item as { id?: string; apparatusType?: string };
      return obj.id !== 'watch_glass' && obj.apparatusType !== 'watch_glass';
    })
    .slice(0, MAX_INVENTORY_SLOTS);
}

function sanitizeTableSlots(raw: unknown): TableContainerSlot[] {
  const base = DEFAULT_TABLE_SLOTS();
  if (!Array.isArray(raw)) return base;
  return base.map((def, idx) => {
    const entry = raw[idx] as Partial<TableContainerSlot> | undefined;
    if (!entry || typeof entry !== 'object') return def;
    const validKind: VesselKind =
      entry.kind === 'beaker' || entry.kind === 'conical_flask' || entry.kind === 'test_tube'
        ? entry.kind
        : 'none';
    return {
      slotNo: def.slotNo,
      roleLabel: def.roleLabel,
      kind: validKind,
      reagentId: typeof entry.reagentId === 'string' ? entry.reagentId : '',
      reagentLabel: typeof entry.reagentLabel === 'string' ? entry.reagentLabel : '',
      volumeMl: typeof entry.volumeMl === 'number' && Number.isFinite(entry.volumeMl) ? Math.max(0, entry.volumeMl) : 0,
      indicatorId: typeof entry.indicatorId === 'string' ? entry.indicatorId : null,
      shaken: Boolean(entry.shaken),
    };
  });
}

function createFreshEmptyTube(): TubeSlot {
  return {
    id: Date.now() + Math.floor(Math.random() * 1000),
    salt: null,
    waterMl: 0,
    reagents: [],
    reagentDrops: {},
    indicator: null,
    isHeating: false,
    burnerFlameType: 'blue',
    sealed: false,
    shaken: false,
    hasFunnel: false,
    hasFilterPaper: false,
    hasUTubeCork: false,
    notes: '',
  };
}

function defaultPersistedChemState(): PersistedChemLabState {
  return {
    chemVersion: 115,
    uprightSlots: DEFAULT_UPRIGHT_SLOTS(),
    invertedPegs: DEFAULT_INVERTED_PEGS(),
    lhsTube: null,
    rhsTube: null,
    activeHand: 'LHS',
    lhsSourceSlot: null,
    rhsSourceSlot: null,
    inventory: DEFAULT_INVENTORY(),
    buretteVolumeMl: 0,
    buretteFilledMl: 0,
    flaskAcidVolumeMl: 0,
    titrationIndicator: 'phenolphthalein',
    pipetteDrawMl: 0,
    pipetteReagentId: '',
    tableContainerSlots: DEFAULT_TABLE_SLOTS(),
    sessionUnknownMap: createSessionUnknownSaltMap(),
    notebookText: 'v1.15 Practical Observation Log\n',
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
    // Migrate legacy v1.14 prefilled default workspaces into clean v1.15 bench state
    if (!parsed.chemVersion || parsed.chemVersion < 115) {
      return base;
    }
    return {
      ...base,
      ...parsed,
      chemVersion: 115,
      uprightSlots: parsed.uprightSlots.slice(0, 5),
      invertedPegs: parsed.invertedPegs.slice(0, 5),
      inventory: sanitizeChemInventory(parsed.inventory),
      tableContainerSlots: sanitizeTableSlots(parsed.tableContainerSlots),
      sessionUnknownMap:
        parsed.sessionUnknownMap && typeof parsed.sessionUnknownMap === 'object'
          ? parsed.sessionUnknownMap
          : base.sessionUnknownMap,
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
  bottleColor?: string;
  className?: string;
}> = ({ type, kind, bottleColor, className = 'h-12 w-10' }) => {
  if (kind === 'reagent') {
    return (
      <svg viewBox="0 0 48 64" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <rect x="17" y="6" width="14" height="7" rx="1.5" />
        <path d="M18 13V19L12 25V54A3 3 0 0 0 15 57H33A3 3 0 0 0 36 54V25L30 19V13" />
        <path
          d="M13 38H35V53A2.5 2.5 0 0 1 32.5 55.5H15.5A2.5 2.5 0 0 1 13 53V38Z"
          fill={bottleColor || 'rgba(56, 189, 248, 0.35)'}
          stroke="none"
        />
        <rect x="16" y="30" width="16" height="14" rx="1" strokeDasharray="3 2" />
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
    case 'filter_paper':
      return (
        <svg viewBox="0 0 48 64" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="24" cy="34" r="15" />
          <path d="M12 25L24 34L36 25" strokeDasharray="3 2" />
          <path d="M24 19V49" strokeOpacity="0.45" />
        </svg>
      );
    case 'utube_cork':
      return (
        <svg viewBox="0 0 48 64" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          {/* U-Tube delivery legs & bottom curve */}
          <path d="M14 14V41A10 10 0 0 0 34 41V16" />
          <path d="M19 14V41A5 5 0 0 0 29 41V16" />
          {/* Rubber cork on left mouth */}
          <path d="M11 9H22L20.5 16H12.5L11 9Z" fill="currentColor" fillOpacity="0.22" />
          {/* Lime water level inside U-bend */}
          <path d="M15 38H33" strokeOpacity="0.6" strokeDasharray="2 2" />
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

function getChemLeastCountDecimals(lc: number): number {
  if (lc < 0.05) return 2;
  if (lc < 0.5) return 2;
  return 1;
}

function quantizeChemValue(val: number, leastCount: number): number {
  const safeLc = Math.max(0.01, leastCount);
  return Number((Math.round(val / safeLc) * safeLc).toFixed(2));
}

// ============================================================================
// Main Chemistry Lab Workbench v1.15
// ============================================================================
export const ChemistryLabView: React.FC = () => {
  const { dbUser, isGuest } = useAuth();
  const userKey = isGuest ? 'guest' : dbUser?.uid || 'guest';
  const storageKey = `asan_chem_lab_v1_${userKey}`;
  const { subViewByApp, setAppSubView } = useSuperNav();

  // Apparatus Specs (Capacities & Least Counts configurable via Settings)
  const [chemSpecs, setChemSpecs] = useState<ChemistryLabSpecs>(() => loadChemLabSpecs(userKey));
  useEffect(() => {
    setChemSpecs(loadChemLabSpecs(userKey));
    const onSpecsUpdated = (evt: Event) => {
      const detail = (evt as CustomEvent<{ userKey?: string; specs?: ChemistryLabSpecs }>).detail;
      if (!detail || !detail.userKey || detail.userKey === userKey) {
        setChemSpecs(detail?.specs || loadChemLabSpecs(userKey));
      }
    };
    const onHydratedSpecs = () => setChemSpecs(loadChemLabSpecs(userKey));
    window.addEventListener(CHEM_LAB_SPECS_UPDATED_EVENT, onSpecsUpdated);
    window.addEventListener(WORKSPACE_STATES_HYDRATED_EVENT, onHydratedSpecs);
    return () => {
      window.removeEventListener(CHEM_LAB_SPECS_UPDATED_EVENT, onSpecsUpdated);
      window.removeEventListener(WORKSPACE_STATES_HYDRATED_EVENT, onHydratedSpecs);
    };
  }, [userKey]);

  const apparatusCatalog = useMemo(() => buildApparatusCatalog(chemSpecs), [chemSpecs]);

  // Top Studio View Section ('home' | 'bench' | 'docs')
  const [chemSection, setChemSection] = useState<'home' | 'bench' | 'docs'>(() => {
    const sv = subViewByApp['chemistry-lab'];
    if (sv === 'docs') return 'docs';
    if (!sv || sv === 'home') return 'home';
    return 'bench';
  });

  // Active Station (WS, SS, TS, TL, AP, BN, SK, PT, IN, SM)
  const [station, setStation] = useState<StationCode>('WS');
  // Aux secondary modal/drawer views (Question Paper / Experiments / Code Blocks / Notebook / Customizer)
  const [modalMode, setModalMode] = useState<
    null | 'notebook' | 'question_paper' | 'codeblocks' | 'contributor_fx'
  >(null);
  const [labNotebookOpen, setLabNotebookOpen] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    action: () => void;
  } | null>(null);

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
  const [inventory, setInventory] = useState<InventorySlotItem[]>(() =>
    sanitizeChemInventory(initialState.inventory)
  );
  const [selectedInventoryId, setSelectedInventoryId] = useState<string | null>(
    initialState.inventory[0]?.id || null
  );

  // Per-session randomized mapping of Unknown reagents/salts/acids/bases (C-10..C-19, C-14, C-15)
  const [sessionUnknownMap, setSessionUnknownMap] = useState<Record<string, string>>(
    () => initialState.sessionUnknownMap || createSessionUnknownSaltMap()
  );

  // 3 Table Container Slots (Slot 1 = Below Burette, Slot 2 = Center, Slot 3 = Right) — all empty by default
  const [tableContainerSlots, setTableContainerSlots] = useState<TableContainerSlot[]>(() =>
    sanitizeTableSlots(initialState.tableContainerSlots)
  );
  const [activeTableMenuSlot, setActiveTableMenuSlot] = useState<1 | 2 | 3 | null>(null);

  // Titration / Pipette & Burette workflow state (Empty by default!)
  const [ptTab, setPtTab] = useState<PtMode>('pipette');
  const [titrationPresetId, setTitrationPresetId] = useState<string>('exp1_naoh_hcl');
  const [flameTestReadout, setFlameTestReadout] = useState<{ name: string; hex: string } | null>(null);
  const [buretteVolumeMl, setBuretteVolumeMl] = useState<number>(initialState.buretteVolumeMl);
  const [buretteFilledMl, setBuretteFilledMl] = useState<number>(initialState.buretteFilledMl ?? 0);
  const [buretteValveDeg, setBuretteValveDeg] = useState<number>(0); // 0 = closed, up to 90 deg capped flow
  const [buretteReagentId, setBuretteReagentId] = useState<string>('dil_hcl');
  const buretteVessel: PtVesselState = tableContainerSlots[0];
  const setBuretteVessel = useCallback(
    (updater: PtVesselState | ((prev: PtVesselState) => PtVesselState)) => {
      setTableContainerSlots((prev) =>
        prev.map((slot, idx) => {
          if (idx !== 0) return slot;
          const nextVal = typeof updater === 'function' ? updater(slot) : updater;
          return { ...slot, ...nextVal };
        })
      );
    },
    []
  );
  const [buretteVesselMenuOpen, setBuretteVesselMenuOpen] = useState(false);

  const [flaskAcidVolumeMl, setFlaskAcidVolumeMl] = useState<number>(initialState.flaskAcidVolumeMl);
  const [titrationIndicator, setTitrationIndicator] = useState<string>(initialState.titrationIndicator);
  const [buretteStopcockOpen, setBuretteStopcockOpen] = useState<boolean>(false);
  const [pipetteDrawMl, setPipetteDrawMl] = useState<number>(initialState.pipetteDrawMl);
  const [pipetteReagentId, setPipetteReagentId] = useState<string>(initialState.pipetteReagentId);
  const [pipetteHeld, setPipetteHeld] = useState<boolean>(false);
  const [pipettePressActive, setPipettePressActive] = useState<boolean>(false);
  const [pipetteVessel, setPipetteVessel] = useState<PtVesselState>({
    kind: 'none',
    reagentId: '',
    reagentLabel: '',
    volumeMl: 0,
    indicatorId: null,
    shaken: false,
  });
  const [pipetteVesselMenuOpen, setPipetteVesselMenuOpen] = useState(false);
  const [ptShakeAnim, setPtShakeAnim] = useState(false);

  // Test Tube Pouring Fraction selector (By Tube Capacity or By Liquid in Tube)
  const [pourBasis, setPourBasis] = useState<'liquid' | 'capacity'>('liquid');
  const [pourFraction, setPourFraction] = useState<number>(0.5);

  // Reagent Bottle-Over-Tube dropwise dispenser & drop counter (all 3 modes)
  const [bottleOverTubeOpen, setBottleOverTubeOpen] = useState<boolean>(false);
  const [isDroppingHold, setIsDroppingHold] = useState<boolean>(false);
  const [sessionDropCounts, setSessionDropCounts] = useState<Record<string, number>>({});

  // Divided Students' Shelf & Teachers' Shelf selection + refill levels + Drop Wise hold timer
  const [selectedShelfItem, setSelectedShelfItem] = useState<{
    source: 'student' | 'teacher' | 'salt';
    id: string;
    label: string;
    kind: 'liquid' | 'solid' | 'wash';
  }>({ source: 'student', id: 'dil_hcl', label: 'DIL. HCl', kind: 'liquid' });
  const [shelfFillPct, setShelfFillPct] = useState<Record<string, number>>({});
  const dropHoldTimerRef = useRef<number | null>(null);
  const pipettePressTimerRef = useRef<number | null>(null);

  const [notebookText, setNotebookText] = useState<string>(initialState.notebookText);
  const [burnerFlameType, setBurnerFlameType] = useState<'blue' | 'yellow'>(
    initialState.burnerFlameType
  );
  const [divideCount, setDivideCount] = useState<number>(initialState.divideCount || 2);

  // Floating popups (Casio fx-82MS Calculator, Precision Stopwatch & Countdown Timer)
  const utilityTools = useWorkspaceUtilityTools(120_000);

  // Sound & Animation Feedback
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [shakingActive, setShakingActive] = useState(false);
  const [benchNotice, setBenchNotice] = useState<string>(
    'Clean Bench Ready — Take DRY upside-down tubes from the drying rack, collect samples from Samples Area, and equip apparatus from Apparatus Area.'
  );
  const [sourceChoiceForPour, setSourceChoiceForPour] = useState<string>('water');

  const chemPairController = useDevicePairSync({
    appKey: 'chemistry-lab',
    getSnapshot: () => ({
      chemSection,
      station,
      uprightSlots,
      invertedPegs,
      lhsTube,
      rhsTube,
      activeHand,
      tableContainerSlots,
      buretteVolumeMl,
      buretteFilledMl,
      buretteReagentId,
      flaskAcidVolumeMl,
      titrationIndicator,
      selectedShelfItem,
      burnerFlameType,
      notebookText,
    }),
    applySnapshot: (snap) => {
      if (!snap || typeof snap !== 'object') return;
      if (snap.chemSection) setChemSection(snap.chemSection);
      if (snap.station) setStation(snap.station);
      if (Array.isArray(snap.uprightSlots)) setUprightSlots(snap.uprightSlots);
      if (Array.isArray(snap.invertedPegs)) setInvertedPegs(snap.invertedPegs);
      if ('lhsTube' in snap) setLhsTube(snap.lhsTube);
      if ('rhsTube' in snap) setRhsTube(snap.rhsTube);
      if (snap.activeHand) setActiveHand(snap.activeHand);
      if (Array.isArray(snap.tableContainerSlots)) setTableContainerSlots(snap.tableContainerSlots);
      if (typeof snap.buretteVolumeMl === 'number') setBuretteVolumeMl(snap.buretteVolumeMl);
      if (typeof snap.buretteFilledMl === 'number') setBuretteFilledMl(snap.buretteFilledMl);
      if (snap.buretteReagentId) setBuretteReagentId(snap.buretteReagentId);
      if (typeof snap.flaskAcidVolumeMl === 'number') setFlaskAcidVolumeMl(snap.flaskAcidVolumeMl);
      if (typeof snap.titrationIndicator === 'string') setTitrationIndicator(snap.titrationIndicator);
      if (snap.selectedShelfItem) setSelectedShelfItem(snap.selectedShelfItem);
      if (snap.burnerFlameType) setBurnerFlameType(snap.burnerFlameType);
      if (typeof snap.notebookText === 'string') setNotebookText(snap.notebookText);
    },
    stateDeps: [
      chemSection,
      station,
      uprightSlots,
      invertedPegs,
      lhsTube,
      rhsTube,
      activeHand,
      tableContainerSlots,
      buretteVolumeMl,
      buretteFilledMl,
      buretteReagentId,
      flaskAcidVolumeMl,
      titrationIndicator,
      selectedShelfItem,
      burnerFlameType,
      notebookText,
    ],
  });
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

  // 3-Mode Virtual Practical Lab Suite: Learning, Practice, Exam
  const [labMode, setLabMode] = useState<LabMode>('learning');
  const [fullMarksPromptOpen, setFullMarksPromptOpen] = useState(false);
  const [examConfig, setExamConfig] = useState<{ fullMarks: number; durationMin: number } | null>(null);
  const [examPaper, setExamPaper] = useState<LabExamQuestion[]>([]);
  const [examSubTab, setExamSubTab] = useState<'paper' | 'bench' | 'booklet'>('paper');
  const [practiceElapsedSec, setPracticeElapsedSec] = useState(0);
  const [practiceSubTab, setPracticeSubTab] = useState<'bench' | 'drills'>('bench');
  const [contribChemPracticals, setContribChemPracticals] = useState<ContributorChemPractical[]>([]);
  const [contribPracticePrompts, setContribPracticePrompts] = useState<ContributorPracticePrompt[]>([]);

  // Practice mode active stopwatch counter
  useEffect(() => {
    if (labMode !== 'practice') return;
    const interval = setInterval(() => {
      setPracticeElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [labMode]);

  const handleResetFreshBench = () => {
    const fresh = defaultPersistedChemState();
    setUprightSlots(fresh.uprightSlots);
    setInvertedPegs(fresh.invertedPegs);
    setLhsTube(null);
    setRhsTube(null);
    setActiveHand('LHS');
    setLhsSourceSlot(null);
    setRhsSourceSlot(null);
    setInventory([]);
    setSelectedInventoryId(null);
    setBuretteVolumeMl(0);
    setBuretteFilledMl(0);
    setBuretteValveDeg(0);
    setPipetteDrawMl(0);
    setPipetteReagentId('');
    setPipetteHeld(false);
    setPipetteVessel({ kind: 'none', reagentId: '', reagentLabel: '', volumeMl: 0, indicatorId: null, shaken: false });
    setTableContainerSlots(DEFAULT_TABLE_SLOTS());
    setSessionDropCounts({});
    setBenchNotice('Bench reset to clean v1.15 state: 5 DRY upside-down tubes, empty hands, empty inventory, 3 empty table slots.');
  };

  const handleSelectLabMode = (next: LabMode) => {
    if (next === 'exam') {
      setFullMarksPromptOpen(true);
      return;
    }
    if (labMode === 'exam') {
      setGlobalExamLock(false);
    }
    setLabMode(next);
    setExamConfig(null);
    setExamPaper([]);
    if (next === 'practice') {
      setPracticeElapsedSec(0);
      setPracticeSubTab('bench');
      setChemSection('bench');
    }
  };

  const handleApplyTitrationPreset = (presetId: string) => {
    const preset = TITRATION_PRESETS.find((p) => p.id === presetId) || TITRATION_PRESETS[0];
    setTitrationPresetId(preset.id);
    setBuretteValveDeg(0);
    setBuretteVolumeMl(0);
    setBuretteFilledMl(chemSpecs.buretteCapacityMl);
    setBuretteReagentId(preset.id === 'std_hcl_naoh' ? 'dil_naoh' : 'dil_hcl');
    setBuretteVessel({
      kind: 'conical_flask',
      reagentId: preset.flaskAnalyteReagentId,
      reagentLabel: preset.flaskAnalyteLabel,
      volumeMl: 20.0,
      indicatorId: preset.defaultIndicator,
      shaken: false,
    });
    setTitrationIndicator(preset.defaultIndicator);
    setBenchNotice(`Titration apparatus configured: ${preset.title}`);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (matchesScopedStudioShortcut(e, 'labModeLearning', userKey)) {
        e.preventDefault();
        handleSelectLabMode('learning');
      } else if (matchesScopedStudioShortcut(e, 'labModePractice', userKey)) {
        e.preventDefault();
        handleSelectLabMode('practice');
      } else if (matchesScopedStudioShortcut(e, 'labModeExam', userKey)) {
        e.preventDefault();
        handleSelectLabMode('exam');
      } else if (matchesScopedStudioShortcut(e, 'labResetBench', userKey)) {
        e.preventDefault();
        handleResetFreshBench();
      } else if (matchesScopedStudioShortcut(e, 'labToggleNotebook', userKey)) {
        e.preventDefault();
        if (labMode === 'exam') {
          setExamSubTab((prev) => (prev === 'booklet' ? 'bench' : 'booklet'));
        } else {
          setModalMode((prev) => (prev === 'notebook' ? null : 'notebook'));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleConfirmExamSetup = (fullMarks: number, durationMin: number) => {
    setFullMarksPromptOpen(false);
    setLabMode('exam');
    setExamConfig({ fullMarks, durationMin });
    const freshUnknownMap = createSessionUnknownSaltMap();
    setSessionUnknownMap(freshUnknownMap);
    const variant = Math.floor(Math.random() * 6);
    const rawPaper = buildChemExamPaper(fullMarks, contribChemPracticals, variant);

    // Sync unknown salt question with the session's randomized unknown mapping
    const paper = rawPaper.map((q) => {
      if (q.kind !== 'salt_analysis') return q;
      const targetId = q.expectedSaltId || 'c10';
      const baseUnknown = UNKNOWN_SALTS.find((u) => u.id === targetId) || UNKNOWN_SALTS[0];
      const resolved = resolveSessionSaltItem(baseUnknown, freshUnknownMap);
      return {
        ...q,
        expectedSaltId: baseUnknown.id,
        expectedRadicals: resolved
          ? `${resolved.cation || ''}${resolved.cation && resolved.anion ? ', ' : ''}${resolved.anion || ''}`
          : q.expectedRadicals,
      };
    });

    setExamPaper(paper);
    setExamSubTab('paper');
    setChemSection('bench');
    setModalMode(null);

    // Sync assigned titration preset & unknown salt onto the bench cleanly
    const q1 = paper.find((q) => q.kind === 'titration');
    if (q1?.concordantTitreMl === 21.1) {
      handleApplyTitrationPreset('exp2_na2co3_h2so4');
    } else if (q1?.concordantTitreMl === 20.0) {
      handleApplyTitrationPreset('std_hcl_naoh');
    } else {
      handleApplyTitrationPreset('exp1_naoh_hcl');
    }

    const q2 = paper.find((q) => q.kind === 'salt_analysis');
    const assignedSalt = q2?.expectedSaltId
      ? UNKNOWN_SALTS.find((s) => s.id === q2.expectedSaltId) || ALL_CHEM_SALTS.find((s) => s.id === q2.expectedSaltId)
      : UNKNOWN_SALTS[0];
    if (assignedSalt) {
      setLhsTube({
        ...createFreshEmptyTube(),
        salt: assignedSalt,
        waterMl: 5,
        notes: `Exam Sample ${assignedSalt.label}`,
      });
      setActiveHand('LHS');
    }

    setGlobalExamLock(true, 'Chemistry Virtual Lab');
  };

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

  // Sync with SuperNav secondary drawer commands cleanly (Stations, Samples Area, Practicals)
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
    } else if (superChemSub === 'samples') {
      setStation('SM');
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

  // Contributed observation table rules & practicals listener
  useEffect(() => {
    let active = true;
    void fetchPublicContributorModules().then((bundle) => {
      if (active) {
        setContribChemRules(bundle.chemRules || []);
        setContribChemPracticals(bundle.chemPracticals || []);
        setContribPracticePrompts(bundle.practicePrompts || []);
      }
    });
    const onUpdated = (evt: Event) => {
      const detail = (evt as CustomEvent<ContributorModulesBundle>).detail;
      if (detail) {
        if (Array.isArray(detail.chemRules)) setContribChemRules(detail.chemRules);
        if (Array.isArray(detail.chemPracticals)) setContribChemPracticals(detail.chemPracticals);
        if (Array.isArray(detail.practicePrompts)) setContribPracticePrompts(detail.practicePrompts);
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
      if (!st.chemVersion || st.chemVersion < 115) {
        return;
      }
      hydratingRef.current = true;
      setUprightSlots((st.uprightSlots || DEFAULT_UPRIGHT_SLOTS()).slice(0, 5));
      setInvertedPegs((st.invertedPegs || DEFAULT_INVERTED_PEGS()).slice(0, 5));
      setLhsTube(st.lhsTube ?? null);
      setRhsTube(st.rhsTube ?? null);
      setActiveHand(st.activeHand === 'RHS' ? 'RHS' : 'LHS');
      setLhsSourceSlot(st.lhsSourceSlot ?? null);
      setRhsSourceSlot(st.rhsSourceSlot ?? null);
      setInventory(sanitizeChemInventory(st.inventory));
      if (typeof st.buretteVolumeMl === 'number') setBuretteVolumeMl(st.buretteVolumeMl);
      if (typeof st.buretteFilledMl === 'number') setBuretteFilledMl(st.buretteFilledMl);
      if (typeof st.flaskAcidVolumeMl === 'number') setFlaskAcidVolumeMl(st.flaskAcidVolumeMl);
      if (st.titrationIndicator) setTitrationIndicator(st.titrationIndicator);
      if (typeof st.pipetteDrawMl === 'number') setPipetteDrawMl(st.pipetteDrawMl);
      if (typeof st.pipetteReagentId === 'string') setPipetteReagentId(st.pipetteReagentId);
      if (st.tableContainerSlots) setTableContainerSlots(sanitizeTableSlots(st.tableContainerSlots));
      if (st.sessionUnknownMap) setSessionUnknownMap(st.sessionUnknownMap);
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
    if (hydrated && Array.isArray(hydrated.uprightSlots) && hydrated.chemVersion && hydrated.chemVersion >= 115) {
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
      if (remote && Array.isArray(remote.uprightSlots) && remote.chemVersion && remote.chemVersion >= 115) {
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
      chemVersion: 115,
      uprightSlots,
      invertedPegs,
      lhsTube,
      rhsTube,
      activeHand,
      lhsSourceSlot,
      rhsSourceSlot,
      inventory,
      buretteVolumeMl,
      buretteFilledMl,
      flaskAcidVolumeMl,
      titrationIndicator,
      pipetteDrawMl,
      pipetteReagentId,
      tableContainerSlots,
      sessionUnknownMap,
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
      reagentDrops: {},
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
      reagentDrops: {},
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
    setBenchNotice(
      labMode === 'exam'
        ? `Mounted ${salt.label} into LHS holder.`
        : `Mounted ${salt.label} into LHS holder.`
    );
  };

  // Persist Chemistry Lab state to localStorage + DB
  useEffect(() => {
    if (hydratingRef.current) return;
    const snapshot: PersistedChemLabState = {
      chemVersion: 115,
      uprightSlots,
      invertedPegs,
      lhsTube,
      rhsTube,
      activeHand,
      lhsSourceSlot,
      rhsSourceSlot,
      inventory,
      buretteVolumeMl,
      buretteFilledMl,
      flaskAcidVolumeMl,
      titrationIndicator,
      pipetteDrawMl,
      pipetteReagentId,
      tableContainerSlots,
      sessionUnknownMap,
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
    buretteFilledMl,
    flaskAcidVolumeMl,
    titrationIndicator,
    pipetteDrawMl,
    pipetteReagentId,
    tableContainerSlots,
    sessionUnknownMap,
    notebookText,
    burnerFlameType,
    divideCount,
    storageKey,
    userKey,
    isGuest,
  ]);

  useEffect(() => {
    return () => {
      if (pourTimeoutRef.current) window.clearTimeout(pourTimeoutRef.current);
      if (dropHoldTimerRef.current) window.clearInterval(dropHoldTimerRef.current);
      if (pipettePressTimerRef.current) window.clearInterval(pipettePressTimerRef.current);
    };
  }, []);

  // Pipette gravity drain: if user releases Press without clicking HOLD, liquid drains slowly down
  useEffect(() => {
    if (pipettePressActive || pipetteHeld || pipetteDrawMl <= 0) return;
    const drainStep = Math.max(0.05, Number((chemSpecs.pipetteCapacityMl * 0.015).toFixed(2)));
    const id = window.setInterval(() => {
      setPipetteDrawMl((prev) => {
        if (prev <= 0) return 0;
        const next = Math.max(0, Number((prev - drainStep).toFixed(2)));
        const delta = Number((prev - next).toFixed(2));
        if (delta > 0) {
          setPipetteVessel((v) =>
            v.kind === 'none'
              ? v
              : {
                  ...v,
                  volumeMl: Number(Math.min(chemSpecs.beakerCapacityMl, v.volumeMl + delta).toFixed(2)),
                }
          );
        }
        return next;
      });
    }, 140);
    return () => window.clearInterval(id);
  }, [pipettePressActive, pipetteHeld, pipetteDrawMl, chemSpecs.pipetteCapacityMl, chemSpecs.beakerCapacityMl]);

  // Controlled Burette Rotary Stopcock Flow (quantized by chemSpecs.buretteLeastCountMl)
  useEffect(() => {
    if (buretteValveDeg <= 0) return;
    if (buretteFilledMl <= 0) {
      setBuretteValveDeg(0);
      setBenchNotice('Burette is empty — fill titrant first before opening stopcock.');
      return;
    }
    const lc = chemSpecs.buretteLeastCountMl;
    const intervalMs = buretteValveDeg < 30 ? 360 : buretteValveDeg < 60 ? 220 : 140;
    const stepMult = buretteValveDeg < 30 ? 1 : buretteValveDeg < 60 ? 2 : 4;
    const dropMl = Number((lc * stepMult).toFixed(2));
    const maxDeliverable = buretteFilledMl;
    const id = window.setInterval(() => {
      setBuretteVolumeMl((prev) => {
        if (prev >= maxDeliverable) {
          setBuretteValveDeg(0);
          return maxDeliverable;
        }
        const nextDelivered = Math.min(maxDeliverable, quantizeChemValue(prev + dropMl, lc));
        const actualAdded = Number((nextDelivered - prev).toFixed(2));
        if (actualAdded > 0) {
          setBuretteVessel((v) =>
            v.kind === 'none'
              ? v
              : {
                  ...v,
                  volumeMl: Number(Math.min(chemSpecs.beakerCapacityMl, v.volumeMl + actualAdded).toFixed(2)),
                  shaken: false,
                }
          );
        }
        return nextDelivered;
      });
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [buretteValveDeg, buretteFilledMl, chemSpecs.buretteLeastCountMl, chemSpecs.beakerCapacityMl, setBuretteVessel]);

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

  const rxOptions = useMemo(
    () => ({
      unknownMap: sessionUnknownMap,
      concealIdentity: labMode === 'exam' || labMode === 'practice',
      dropVolumeMl: chemSpecs.dropVolumeMl,
    }),
    [sessionUnknownMap, labMode, chemSpecs.dropVolumeMl]
  );

  const activeReaction = useMemo(
    () => (activeTube ? computeReaction(activeTube, contribChemRules, rxOptions) : null),
    [activeTube, contribChemRules, rxOptions]
  );
  const lhsReaction = useMemo(
    () => (lhsTube ? computeReaction(lhsTube, contribChemRules, rxOptions) : null),
    [lhsTube, contribChemRules, rxOptions]
  );
  const rhsReaction = useMemo(
    () => (rhsTube ? computeReaction(rhsTube, contribChemRules, rxOptions) : null),
    [rhsTube, contribChemRules, rxOptions]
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

  // Action: POUR — transfer between LHS <-> RHS, upright rack slots, or 3 table slots using capacity or liquid fraction
  const handlePourAction = () => {
    const receiver = activeTube || ensureActiveTubeOrTakeDry();
    if (!receiver) return;
    if (receiver.sealed) {
      setBenchNotice(`Unseal ${activeHand} tube first before pouring liquid into it!`);
      return;
    }
    const maxTubeCap = chemSpecs.testTubeCapacityMl;
    const receiverRx = computeReaction(receiver, contribChemRules, rxOptions);
    const remainingCap = Math.max(0, Number((maxTubeCap - receiverRx.liquidVolumeMl).toFixed(2)));
    if (remainingCap <= 0.05 && sourceChoiceForPour !== 'water') {
      setBenchNotice(`${activeHand} test tube is full (${maxTubeCap} mL capacity). Clean or divide first.`);
      return;
    }

    const otherHand: HandSide = activeHand === 'LHS' ? 'RHS' : 'LHS';
    const otherTube = otherHand === 'LHS' ? lhsTube : rhsTube;

    const calcTransferVolume = (availableMl: number) => {
      const rawDesired =
        pourBasis === 'capacity'
          ? Number((maxTubeCap * pourFraction).toFixed(2))
          : Number((availableMl * pourFraction).toFixed(2));
      return Math.min(availableMl, Math.max(0.1, rawDesired), Math.max(0.25, remainingCap || maxTubeCap));
    };

    if (sourceChoiceForPour === 'other_hand' && otherTube) {
      if (otherTube.sealed) {
        setBenchNotice(`${otherHand} source tube is sealed — unseal ${otherHand} before pouring.`);
        return;
      }
      const otherRx = computeReaction(otherTube, contribChemRules, rxOptions);
      const availMl = Math.max(0, otherRx.liquidVolumeMl);
      if (availMl <= 0.05) {
        setBenchNotice(`${otherHand} tube has no liquid to pour — add water or reagent first.`);
        return;
      }
      const transferMl = calcTransferVolume(availMl);
      const nextWater = Math.max(0, Number((otherTube.waterMl - transferMl).toFixed(2)));
      const nextOther: TubeSlot = { ...otherTube, waterMl: nextWater };
      if (otherHand === 'LHS') setLhsTube(nextOther);
      else setRhsTube(nextOther);

      updateActiveTube((t) => ({
        ...t,
        salt: t.salt || otherTube.salt,
        waterMl: Math.min(maxTubeCap, Number((t.waterMl + transferMl).toFixed(2))),
        reagents: Array.from(new Set([...t.reagents, ...otherTube.reagents])),
        indicator: t.indicator || otherTube.indicator,
      }));
      triggerPourFx(otherRx.liquidColor, `${otherHand} → ${activeHand} (${Math.round(pourFraction * 100)}%)`);
      setBenchNotice(
        `Poured ${transferMl.toFixed(2)} mL (${Math.round(pourFraction * 100)}% of ${pourBasis === 'capacity' ? `${maxTubeCap} mL tube` : 'liquid'}) from ${otherHand} into ${activeHand}.`
      );
      return;
    }

    if (sourceChoiceForPour.startsWith('slot_')) {
      const slotNo = Number(sourceChoiceForPour.slice(5));
      const src = uprightSlots.find((s) => s.slotNo === slotNo)?.tube;
      if (!src) {
        setBenchNotice(`Upright Slot #${slotNo} is empty.`);
        return;
      }
      const srcRx = computeReaction(src, contribChemRules, rxOptions);
      const availMl = Math.max(0, srcRx.liquidVolumeMl);
      if (availMl <= 0.05) {
        setBenchNotice(`Upright Slot #${slotNo} has no liquid to pour.`);
        return;
      }
      const transferMl = calcTransferVolume(availMl);
      setUprightSlots((prev) =>
        prev.map((s) =>
          s.slotNo === slotNo && s.tube
            ? {
                ...s,
                tube: {
                  ...s.tube,
                  waterMl: Math.max(0, Number((s.tube.waterMl - transferMl).toFixed(2))),
                },
              }
            : s
        )
      );
      updateActiveTube((t) => ({
        ...t,
        salt: t.salt || src.salt,
        waterMl: Math.min(maxTubeCap, Number((t.waterMl + transferMl).toFixed(2))),
        reagents: Array.from(new Set([...t.reagents, ...src.reagents])),
        indicator: t.indicator || src.indicator,
      }));
      triggerPourFx(srcRx.liquidColor, `Rack #${slotNo} → ${activeHand}`);
      setBenchNotice(
        `Poured ${transferMl.toFixed(2)} mL (${Math.round(pourFraction * 100)}% of ${pourBasis === 'capacity' ? 'tube cap' : 'liquid'}) from Upright Slot #${slotNo} into ${activeHand}.`
      );
      return;
    }

    if (sourceChoiceForPour.startsWith('table_')) {
      const tNo = Number(sourceChoiceForPour.slice(6));
      const tSlot = tableContainerSlots.find((ts) => ts.slotNo === tNo);
      if (!tSlot || tSlot.kind === 'none' || tSlot.volumeMl <= 0.05) {
        setBenchNotice(`Table Slot #${tNo} has no liquid vessel to pour from.`);
        return;
      }
      const transferMl = calcTransferVolume(tSlot.volumeMl);
      setTableContainerSlots((prev) =>
        prev.map((ts) =>
          ts.slotNo === tNo
            ? { ...ts, volumeMl: Math.max(0, Number((ts.volumeMl - transferMl).toFixed(2))) }
            : ts
        )
      );
      updateActiveTube((t) => ({
        ...t,
        waterMl: Math.min(maxTubeCap, Number((t.waterMl + transferMl).toFixed(2))),
        reagents:
          tSlot.reagentId && tSlot.reagentId !== 'water' && !t.reagents.includes(tSlot.reagentId)
            ? [...t.reagents, tSlot.reagentId]
            : t.reagents,
        indicator: t.indicator || tSlot.indicatorId,
      }));
      triggerPourFx('rgba(125,211,252,0.65)', `Table #${tNo} → ${activeHand}`);
      setBenchNotice(`Poured ${transferMl.toFixed(2)} mL from Table Slot #${tNo} into ${activeHand}.`);
      return;
    }

    if (sourceChoiceForPour === 'water') {
      const waterStep = Math.max(0.5, Number((maxTubeCap * pourFraction).toFixed(1)));
      handleAddWater(waterStep);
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
      reagentDrops: activeTube.reagentDrops ? { ...activeTube.reagentDrops } : {},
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
    const maxTubeCap = chemSpecs.testTubeCapacityMl;
    const isLiquid = salt.type === 'acid_beaker' || salt.type === 'base_beaker';
    const isUnknown =
      salt.type === 'salt_sachet' || salt.type === 'acid_beaker' || salt.type === 'base_beaker';
    const hideIdentity = (labMode === 'exam' || labMode === 'practice') && isUnknown;
    updateActiveTube((t) => ({
      ...t,
      salt,
      waterMl: isLiquid ? Math.min(maxTubeCap, Number((t.waterMl + Math.min(4, maxTubeCap * 0.25)).toFixed(2))) : t.waterMl,
    }));
    triggerPourFx(salt.defaultColor, `${salt.label} → ${activeHand}`);
    setBenchNotice(`Added ${hideIdentity ? `Sample ${salt.label}` : salt.name} to ${activeHand} test tube.`);
  };

  const handleAddWater = (ml: number) => {
    const maxTubeCap = chemSpecs.testTubeCapacityMl;
    updateActiveTube((t) => ({
      ...t,
      waterMl: Math.min(maxTubeCap, Number((t.waterMl + ml).toFixed(2))),
    }));
    triggerPourFx('rgba(125,211,252,0.6)', `+${ml} mL H₂O`);
    setBenchNotice(`Added ${ml} mL distilled H₂O to ${activeHand} tube (max ${maxTubeCap} mL).`);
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

  // Inventory AP (Max 9 slots) management — supports Apparatus AND Shelf Reagents/Indicators/Salts
  const makeReagentInventoryId = (
    source: 'student' | 'teacher' | 'salt' | 'indicator',
    reagentId: string
  ) => `reagent:${source}:${reagentId}`;

  const isReagentInInventory = (
    source: 'student' | 'teacher' | 'salt' | 'indicator',
    reagentId: string
  ) => inventory.some((i) => i.id === makeReagentInventoryId(source, reagentId));

  const buildShelfReagentInventoryItem = (
    source: 'student' | 'teacher' | 'salt' | 'indicator',
    reagentId: string
  ): InventorySlotItem | null => {
    if (source === 'student') {
      const reg = STUDENT_REAGENTS.find((r) => r.id === reagentId);
      if (!reg) return null;
      return {
        id: makeReagentInventoryId('student', reg.id),
        kind: 'reagent',
        name: reg.name,
        shortCode: reg.formula,
        reagentId: reg.id,
        reagentSource: 'student',
        reagentFormula: reg.formula,
        reagentKind: reg.kind,
        bottleColor:
          reg.id === 'fecl3'
            ? 'rgba(245, 158, 11, 0.5)'
            : reg.id === 'dst_h2o'
              ? 'rgba(56, 189, 248, 0.35)'
              : 'rgba(14, 165, 233, 0.38)',
      };
    }
    if (source === 'teacher') {
      const reg = STRONG_REAGENTS.find((r) => r.id === reagentId);
      if (!reg) return null;
      return {
        id: makeReagentInventoryId('teacher', reg.id),
        kind: 'reagent',
        name: reg.name,
        shortCode: reg.formula,
        reagentId: reg.id,
        reagentSource: 'teacher',
        reagentFormula: reg.formula,
        reagentKind: reg.kind,
        bottleColor:
          reg.id === 'kmno4'
            ? 'rgba(147, 51, 234, 0.55)'
            : reg.id === 'k2cro4' || reg.id === 'k2cr2o7'
              ? 'rgba(250, 204, 21, 0.55)'
              : reg.id === 'mno2'
                ? 'rgba(51, 65, 85, 0.65)'
                : 'rgba(244, 63, 94, 0.36)',
      };
    }
    if (source === 'indicator') {
      const ind = INDICATORS.find((i) => i.id === reagentId);
      if (!ind) return null;
      return {
        id: makeReagentInventoryId('indicator', ind.id),
        kind: 'reagent',
        name: ind.name,
        shortCode: ind.name,
        reagentId: ind.id,
        reagentSource: 'indicator',
        reagentFormula: ind.name,
        reagentKind: 'liquid',
        bottleColor: ind.color,
      };
    }
    const salt =
      KNOWN_SALTS.find((s) => s.id === reagentId) ||
      UNKNOWN_SALTS.find((s) => s.id === reagentId);
    if (!salt) return null;
    const isUnknown =
      salt.type === 'salt_sachet' ||
      salt.type === 'acid_beaker' ||
      salt.type === 'base_beaker';
    const hideIdentity = (labMode === 'exam' || labMode === 'practice') && isUnknown;
    return {
      id: makeReagentInventoryId('salt', salt.id),
      kind: 'reagent',
      name: hideIdentity ? `Sample ${salt.label}` : salt.name,
      shortCode: salt.label,
      reagentId: salt.id,
      reagentSource: 'salt',
      reagentFormula: salt.label,
      reagentKind: salt.type === 'acid_beaker' || salt.type === 'base_beaker' ? 'liquid' : 'solid',
      bottleColor: 'rgba(245, 158, 11, 0.42)',
    };
  };

  const handleToggleInventoryItem = (item: InventorySlotItem) => {
    const exists = inventory.some((i) => i.id === item.id);
    if (exists) {
      setInventory((prev) => prev.filter((i) => i.id !== item.id));
      if (selectedInventoryId === item.id) setSelectedInventoryId(null);
      setBenchNotice(`Returned ${item.name} from Inventory.`);
      return;
    }
    if (inventory.length >= MAX_INVENTORY_SLOTS) {
      setBenchNotice(
        `Lab Inventory full (${MAX_INVENTORY_SLOTS}/${MAX_INVENTORY_SLOTS} slots). Return one item first.`
      );
      return;
    }
    setInventory((prev) => [...prev, item]);
    setSelectedInventoryId(item.id);
    playSoundTone('clink');
    setBenchNotice(
      `Placed ${item.shortCode} into Inventory (${inventory.length + 1}/${MAX_INVENTORY_SLOTS}).`
    );
  };

  const handleToggleShelfReagentInInventory = (
    source: 'student' | 'teacher' | 'salt' | 'indicator',
    reagentId: string
  ) => {
    const built = buildShelfReagentInventoryItem(source, reagentId);
    if (!built) return;
    handleToggleInventoryItem(built);
  };

  const handleUseInventoryItem = (item: InventorySlotItem, navigateToWsForReagent = false) => {
    setSelectedInventoryId(item.id);
    if (item.kind === 'reagent' && item.reagentId) {
      if (item.reagentSource === 'indicator') {
        handleSetIndicator(item.reagentId);
        if (navigateToWsForReagent) setStation('WS');
        return;
      }
      if (item.reagentSource === 'salt') {
        const saltObj =
          KNOWN_SALTS.find((s) => s.id === item.reagentId) ||
          UNKNOWN_SALTS.find((s) => s.id === item.reagentId);
        if (saltObj) {
          handleAddSalt(saltObj);
          if (navigateToWsForReagent) setStation('WS');
        }
        return;
      }
      const src = item.reagentSource === 'teacher' ? 'teacher' : 'student';
      setSelectedShelfItem({
        source: src,
        id: item.reagentId,
        label: item.reagentFormula || item.shortCode,
        kind: item.reagentKind || 'liquid',
      });
      setBottleOverTubeOpen(true);
      if (navigateToWsForReagent) {
        setStation('WS');
        setAppSubView('chemistry-lab', 'station:ws', { triggerAction: false });
      }
      setBenchNotice(
        `Holding ${item.shortCode} from Inventory over ${activeHand} tube — press & hold DROP WISE.`
      );
      return;
    }
    if (item.apparatusType === 'pipette') {
      setPtTab('pipette');
      setStation('PT');
      setAppSubView('chemistry-lab', 'station:pt', { triggerAction: false });
      setBenchNotice(`Opened Pipette (${chemSpecs.pipetteCapacityMl} mL) volumetric bench.`);
    } else if (item.apparatusType === 'burette') {
      setPtTab('burette');
      setStation('PT');
      setAppSubView('chemistry-lab', 'station:pt', { triggerAction: false });
      setBenchNotice(`Opened Burette (${chemSpecs.buretteCapacityMl} mL) titration bench.`);
    } else if (item.apparatusType === 'tube_holder') {
      setStation('BN');
      setBenchNotice('Selected Test-Tube Holder — switch to Bunsen Burner for safe heating.');
    } else if (item.apparatusType === 'funnel') {
      handleToggleTubeFunnel();
    } else if (item.apparatusType === 'filter_paper') {
      handleToggleTubeFilterPaper();
    } else if (item.apparatusType === 'utube_cork') {
      handleToggleTubeUTubeCork();
    } else if (item.apparatusType === 'beaker') {
      handleAddWater(Math.min(4, chemSpecs.testTubeCapacityMl));
    } else {
      setBenchNotice(`Selected ${item.name} from Inventory.`);
    }
  };

  // Customize any of the 3 Table Container Slots (Slot 1 below Burette, Slot 2 center, Slot 3 right)
  // Swaps vessels cleanly with Apparatus Inventory (one removed from inventory and old one returned)
  const handleCustomizeTableSlotVessel = (
    slotNo: 1 | 2 | 3,
    nextKind: VesselKind,
    preset?: { reagentId?: string; reagentLabel?: string; volumeMl?: number; indicatorId?: string | null }
  ) => {
    const curSlot = tableContainerSlots.find((s) => s.slotNo === slotNo);
    if (!curSlot) return;
    if (slotNo === 1) setBuretteValveDeg(0);

    // Build updated inventory when swapping beaker / conical_flask
    let nextInv = [...inventory];
    const prevKind = curSlot.kind;

    if (nextKind === 'beaker' || nextKind === 'conical_flask') {
      const neededInInv = nextKind !== prevKind;
      if (neededInInv) {
        const hasNeeded = nextInv.some((i) => i.apparatusType === nextKind);
        if (!hasNeeded) {
          setBenchNotice(
            `Equip ${nextKind === 'conical_flask' ? 'Conical Flask' : 'Beaker'} in Apparatus Area first before placing it on the table.`
          );
          return;
        }
        // Remove the new vessel from inventory
        let removedOnce = false;
        nextInv = nextInv.filter((i) => {
          if (!removedOnce && i.apparatusType === nextKind) {
            removedOnce = true;
            return false;
          }
          return true;
        });
        // Return previous beaker/conical_flask to inventory if space allows
        if (prevKind === 'beaker' || prevKind === 'conical_flask') {
          const catItem = apparatusCatalog.find((a) => a.apparatusType === prevKind);
          if (catItem && nextInv.length < MAX_INVENTORY_SLOTS && !nextInv.some((i) => i.id === catItem.id)) {
            nextInv.push(catItem);
          }
        }
      }
    } else if (nextKind === 'none') {
      if (prevKind === 'beaker' || prevKind === 'conical_flask') {
        const catItem = apparatusCatalog.find((a) => a.apparatusType === prevKind);
        if (catItem && nextInv.length < MAX_INVENTORY_SLOTS && !nextInv.some((i) => i.id === catItem.id)) {
          nextInv.push(catItem);
        }
      }
    } else if (nextKind === 'test_tube') {
      if (prevKind === 'beaker' || prevKind === 'conical_flask') {
        const catItem = apparatusCatalog.find((a) => a.apparatusType === prevKind);
        if (catItem && nextInv.length < MAX_INVENTORY_SLOTS && !nextInv.some((i) => i.id === catItem.id)) {
          nextInv.push(catItem);
        }
      }
    }

    setInventory(nextInv);
    setTableContainerSlots((prev) =>
      prev.map((s) =>
        s.slotNo === slotNo
          ? {
              ...s,
              kind: nextKind,
              reagentId: preset?.reagentId ?? '',
              reagentLabel:
                preset?.reagentLabel ??
                (nextKind === 'none'
                  ? ''
                  : nextKind === 'conical_flask'
                    ? 'Empty Conical Flask'
                    : nextKind === 'beaker'
                      ? 'Empty Beaker'
                      : 'Empty Test Tube'),
              volumeMl: preset?.volumeMl ?? 0,
              indicatorId: preset?.indicatorId ?? null,
              shaken: false,
            }
          : s
      )
    );
    setActiveTableMenuSlot(null);
    setBuretteVesselMenuOpen(false);
    playSoundTone('clink');
    setBenchNotice(
      nextKind === 'none'
        ? `Removed vessel from Table Slot #${slotNo} and returned to inventory.`
        : `Placed ${nextKind === 'conical_flask' ? 'Conical Flask' : nextKind === 'beaker' ? 'Beaker' : 'Test Tube'} in Table Slot #${slotNo}.`
    );
  };

  // Mount / Unmount Funnel, Filter Paper, or U-Tube w/ Cork on active test tube
  const handleToggleTubeFunnel = () => {
    if (!activeTube) {
      setBenchNotice(`Hold a test tube in ${activeHand} before mounting a funnel.`);
      return;
    }
    if (!activeTube.hasFunnel && !inventory.some((i) => i.apparatusType === 'funnel')) {
      setBenchNotice('Take Glass Filtration Funnel from Apparatus Area into Inventory first.');
      return;
    }
    updateActiveTube((t) => ({
      ...t,
      hasFunnel: !t.hasFunnel,
      hasFilterPaper: !t.hasFunnel ? t.hasFilterPaper : false,
    }));
    playSoundTone('clink');
    setBenchNotice(
      !activeTube.hasFunnel
        ? `Mounted Glass Funnel on ${activeHand} reagent test tube.`
        : `Removed Glass Funnel from ${activeHand} test tube.`
    );
  };

  const handleToggleTubeFilterPaper = () => {
    if (!activeTube) {
      setBenchNotice(`Hold a test tube in ${activeHand} before folding filter paper.`);
      return;
    }
    if (!activeTube.hasFilterPaper && !inventory.some((i) => i.apparatusType === 'filter_paper')) {
      setBenchNotice('Take Filter Paper Sheet from Apparatus Area into Inventory first.');
      return;
    }
    if (!activeTube.hasFunnel && !inventory.some((i) => i.apparatusType === 'funnel')) {
      setBenchNotice('Take Filtration Funnel & Filter Paper from Apparatus Area first.');
      return;
    }
    updateActiveTube((t) => ({
      ...t,
      hasFunnel: true,
      hasFilterPaper: !t.hasFilterPaper,
    }));
    playSoundTone('clink');
    setBenchNotice(
      !activeTube.hasFilterPaper
        ? `Folded Filter Paper cone into ${activeHand} funnel for residue filtration.`
        : `Removed Filter Paper from ${activeHand} funnel.`
    );
  };

  const handleToggleTubeUTubeCork = () => {
    if (!activeTube) {
      setBenchNotice(`Hold a test tube in ${activeHand} before attaching U-Tube w/ Cork.`);
      return;
    }
    if (!activeTube.hasUTubeCork && !inventory.some((i) => i.apparatusType === 'utube_cork')) {
      setBenchNotice('Take U-Tube w/ Cork (Lime Water CO₂) from Apparatus Area first.');
      return;
    }
    updateActiveTube((t) => ({
      ...t,
      hasUTubeCork: !t.hasUTubeCork,
    }));
    playSoundTone('clink');
    setBenchNotice(
      !activeTube.hasUTubeCork
        ? `Connected U-Tube w/ Cork (Lime Water Ca(OH)₂) to ${activeHand} mouth for CO₂ gas test.`
        : `Detached U-Tube delivery tube from ${activeHand}.`
    );
  };

  const handleLoadDefinedExperiment = (exp: DefinedExperiment) => {
    const saltObj =
      KNOWN_SALTS.find((s) => s.id === exp.suggestedSalt) ||
      UNKNOWN_SALTS.find((s) => s.id === exp.suggestedSalt);
    const fresh: TubeSlot = {
      ...createFreshEmptyTube(),
      salt: saltObj || null,
      waterMl: Math.min(chemSpecs.testTubeCapacityMl, 6),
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
        updateActiveTube((t) => ({
          ...t,
          waterMl: Math.max(0, Math.min(chemSpecs.testTubeCapacityMl, parsed.waterMl)),
        }));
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
      updateActiveTube((t) => ({
        ...t,
        waterMl: Math.max(0, Math.min(chemSpecs.testTubeCapacityMl, c.waterMl || 0)),
      }));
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

  // Counters
  const uprightCount = uprightSlots.filter((s) => s.tube !== null).length;
  const dryPegCount = invertedPegs.filter((p) => p.hasTube && p.dryness === 'DRY').length;

  const examQuickStations: { code: StationCode; shortLabel: string }[] = [
    { code: 'WS', shortLabel: 'Work Area' },
    { code: 'SS', shortLabel: "Students' Shelf" },
    { code: 'TS', shortLabel: 'Reactive Shelf' },
    { code: 'SM', shortLabel: 'Samples' },
    { code: 'TL', shortLabel: 'Apparatus' },
    { code: 'AP', shortLabel: `Inventory (${inventory.length}/${MAX_INVENTORY_SLOTS})` },
    { code: 'BN', shortLabel: 'Burner' },
    { code: 'SK', shortLabel: 'Sink' },
    ...(hasPipetteOrBurette ? [{ code: 'PT' as StationCode, shortLabel: 'Pipette & Burette' }] : []),
    { code: 'IN', shortLabel: 'Indicators' },
  ];

  // Helpers for Shelf REFILL / DROP WISE (HOLD) / PINCH
  const stopDropWiseHold = () => {
    setIsDroppingHold(false);
    if (dropHoldTimerRef.current) {
      window.clearInterval(dropHoldTimerRef.current);
      dropHoldTimerRef.current = null;
    }
  };

  const stopPipettePress = () => {
    setPipettePressActive(false);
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
    const maxTubeCap = chemSpecs.testTubeCapacityMl;
    const dropMl = chemSpecs.dropVolumeMl;
    setShelfFillPct((prev) => ({
      ...prev,
      [id]: Math.max(0, Number(((prev[id] ?? 100) - (mode === 'drop' ? 1.5 : 4)).toFixed(1))),
    }));
    if (id === 'dst_h2o') {
      const nextCount = (sessionDropCounts[id] || 0) + 1;
      setSessionDropCounts((prev) => ({ ...prev, [id]: nextCount }));
      handleAddWater(dropMl);
      return;
    }
    if (source === 'salt') {
      const saltObj = KNOWN_SALTS.find((s) => s.id === id) || UNKNOWN_SALTS.find((s) => s.id === id);
      if (saltObj) {
        if (mode === 'pinch') {
          const isUnknown =
            saltObj.type === 'salt_sachet' || saltObj.type === 'acid_beaker' || saltObj.type === 'base_beaker';
          const hideId = (labMode === 'exam' || labMode === 'practice') && isUnknown;
          updateActiveTube((t) => ({ ...t, salt: saltObj }));
          triggerPourFx(saltObj.defaultColor, `Pinch: ${saltObj.label}`);
          setBenchNotice(`Added a pinch of ${hideId ? `Sample ${saltObj.label}` : saltObj.name} into ${activeHand}.`);
        } else {
          handleAddSalt(saltObj);
        }
      }
      return;
    }
    if (mode === 'drop') {
      const nextCount = (sessionDropCounts[id] || 0) + 1;
      setSessionDropCounts((prev) => ({ ...prev, [id]: nextCount }));
      updateActiveTube((t) => {
        const curDrops = t.reagentDrops?.[id] || 0;
        const nextDrops = curDrops + 1;
        return {
          ...t,
          waterMl: Math.min(maxTubeCap, Number((t.waterMl + dropMl).toFixed(2))),
          reagents: t.reagents.includes(id) ? t.reagents : [...t.reagents, id],
          reagentDrops: { ...(t.reagentDrops || {}), [id]: nextDrops },
        };
      });
      triggerPourFx('rgba(186,230,253,0.65)', `Drop #${nextCount}: +${dropMl.toFixed(2)} mL ${label}`);
      setBenchNotice(`Dropwise (${nextCount} drops · +${dropMl.toFixed(2)} mL/drop) ${label} added to ${activeHand}.`);
    } else {
      handleAddReagent(id);
    }
  };

  const startDropWiseHold = () => {
    setIsDroppingHold(true);
    dispenseSelectedShelfSingleStep('drop');
    stopDropWiseHold();
    setIsDroppingHold(true);
    dropHoldTimerRef.current = window.setInterval(() => {
      dispenseSelectedShelfSingleStep('drop');
    }, 240);
  };

  const startPipetteDrawStep = () => {
    if (pipetteVessel.kind === 'none' || pipetteVessel.volumeMl <= 0.05) {
      stopPipettePress();
      setBenchNotice(`Place a beaker, conical flask, or test tube with reagent below the ${chemSpecs.pipetteCapacityMl} mL Pipette before drawing.`);
      return;
    }
    const maxPipCap = chemSpecs.pipetteCapacityMl;
    setPipetteDrawMl((prev) => {
      if (prev >= maxPipCap) {
        stopPipettePress();
        return maxPipCap;
      }
      const delta = Math.min(0.25, Number((maxPipCap - prev).toFixed(2)), pipetteVessel.volumeMl);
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
    setPipettePressActive(true);
    startPipetteDrawStep();
    if (pipettePressTimerRef.current) {
      window.clearInterval(pipettePressTimerRef.current);
      pipettePressTimerRef.current = null;
    }
    pipettePressTimerRef.current = window.setInterval(() => {
      startPipetteDrawStep();
    }, 110);
  };

  const togglePipetteHoldOrRelease = () => {
    if (pipetteHeld) {
      if (pipetteDrawMl <= 0) {
        setPipetteHeld(false);
        return;
      }
      if (pipetteVessel.kind === 'none') {
        setBenchNotice('Place an Empty Beaker, Conical Flask, or Test Tube below the pipette before releasing!');
        return;
      }
      const releasedMl = pipetteDrawMl;
      const maxVesselCap =
        pipetteVessel.kind === 'test_tube' ? chemSpecs.testTubeCapacityMl : chemSpecs.beakerCapacityMl;
      setPipetteVessel((v) => ({
        ...v,
        reagentId: v.reagentId || pipetteReagentId || 'water',
        reagentLabel:
          v.reagentId && v.reagentId !== pipetteReagentId
            ? `${v.reagentLabel} + ${pipetteReagentId}`
            : pipetteReagentId === 'water'
              ? 'Distilled H₂O'
              : ([...STUDENT_REAGENTS, ...STRONG_REAGENTS].find((r) => r.id === pipetteReagentId)?.formula || pipetteReagentId),
        volumeMl: Number(Math.min(maxVesselCap, v.volumeMl + releasedMl).toFixed(2)),
      }));
      setPipetteDrawMl(0);
      setPipetteHeld(false);
      playSoundTone('pour');
      setBenchNotice(
        `Released ${releasedMl.toFixed(2)} mL cleanly from Pipette into ${
          pipetteVessel.kind === 'conical_flask' ? 'Conical Flask' : pipetteVessel.kind === 'test_tube' ? 'Test Tube' : 'Beaker'
        } below.`
      );
    } else {
      setPipetteHeld(true);
      setBenchNotice(`Holding thumb over pipette (${pipetteDrawMl.toFixed(2)} mL locked against gravity drain).`);
    }
  };

  // Helper to render detailed test tube graphic (supports Funnel, Filter Paper, U-Tube w/ Cork, dynamic capacity)
  const renderTestTubeVisual = (
    tube: TubeSlot | null,
    rx: ReturnType<typeof computeReaction> | null,
    size: 'stage' | 'rack' | 'mini',
    isActiveFocus = false
  ) => {
    const w = size === 'stage' ? 58 : size === 'rack' ? 38 : 30;
    const h = size === 'stage' ? 148 : size === 'rack' ? 98 : 76;
    const tubeCap = Math.max(5, chemSpecs.testTubeCapacityMl);
    const fillPct = tube && rx ? Math.min(86, Math.max(tube.salt ? 14 : 0, (rx.liquidVolumeMl / tubeCap) * 85)) : 0;
    const limeMilky = Boolean(rx && (rx.gas.includes('CO₂') || rx.gas.includes('SO₂')));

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

        {/* Funnel + optional Filter Paper cone mounted above mouth */}
        {size === 'stage' && tube?.hasFunnel && (
          <div className="relative flex flex-col items-center -mb-2 z-20" title="Filtration Funnel">
            <svg viewBox="0 0 48 34" className="h-9 w-12 text-slate-600 dark:text-cyan-300" fill="none" stroke="currentColor" strokeWidth="1.9">
              {tube.hasFilterPaper && (
                <path d="M10 6L24 23L38 6" fill="rgba(255,255,255,0.9)" stroke="#94a3b8" strokeDasharray="2 2" />
              )}
              <path d="M6 6H42L27 24V34H21V24L6 6Z" />
            </svg>
          </div>
        )}

        {/* U-Tube w/ Cork (Lime Water CO₂ detector) */}
        {size === 'stage' && tube?.hasUTubeCork && (
          <div
            className="absolute -right-14 top-1 flex flex-col items-center z-20"
            title={limeMilky ? 'Lime water turned MILKY WHITE (CO₂/SO₂)' : 'U-Tube w/ Cork (Clear Lime Water)'}
          >
            <svg viewBox="0 0 56 64" className="h-14 w-14 text-slate-600 dark:text-slate-300" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 12H15L13 18H6L4 12Z" fill="#64748b" />
              <path d="M10 18V42A12 12 0 0 0 34 42V14" />
              <path d="M16 18V42A6 6 0 0 0 28 42V14" />
              <path
                d="M11 38A11 11 0 0 0 33 38Z"
                fill={limeMilky ? 'rgba(255,255,255,0.96)' : 'rgba(186,230,253,0.45)'}
                stroke="none"
              />
            </svg>
            <span className={`font-mono text-[8px] font-bold px-1 rounded ${limeMilky ? 'bg-white text-slate-900 border border-slate-300' : 'text-sky-600 dark:text-cyan-400'}`}>
              {limeMilky ? 'Milky CaCO₃' : 'Lime H₂O'}
            </span>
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
              title={
                (labMode === 'exam' || labMode === 'practice') &&
                (tube.salt?.type === 'salt_sachet' || tube.salt?.type === 'acid_beaker' || tube.salt?.type === 'base_beaker')
                  ? rx.precipitate || `Sample ${tube.salt?.label}`
                  : rx.precipitate || tube.salt?.name
              }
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
      {/* Studio Top Bar: Modes | Sessions Home | Live Workbench | Save Snapshot | Docs */}
      <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <FlaskConical className="h-4 w-4 text-blue-600 dark:text-cyan-400 shrink-0" />
          <span className="font-mono text-xs font-bold text-slate-900 dark:text-white truncate">
            ASAN Chemistry Lab v1.15
          </span>

          <LabModeSwitcherBar
            mode={labMode}
            onSelectMode={handleSelectLabMode}
            examActive={labMode === 'exam' && Boolean(examConfig)}
          />

          {labMode === 'exam' && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 font-bold text-xs">
              <Lock className="w-3.5 h-3.5 text-amber-600" />
              <span>Exam Mode: Compulsory Paper ({examConfig?.fullMarks || 30} Marks)</span>
            </div>
          )}

          {labMode === 'practice' && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 font-semibold text-xs">
              <TimerIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Practice Time: {Math.floor(practiceElapsedSec / 60)}m {practiceElapsedSec % 60}s</span>
              <button
                type="button"
                onClick={() => setPracticeElapsedSec(0)}
                title="Reset stopwatch"
                className="text-emerald-600 dark:text-emerald-400 hover:text-emerald-800 ml-1"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <WorkspaceUtilityBar tools={utilityTools} compact />

          {labMode === 'exam' ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setExamSubTab('paper')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  examSubTab === 'paper'
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-500'
                }`}
              >
                Question Paper
              </button>
              <button
                type="button"
                onClick={() => setExamSubTab('bench')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  examSubTab === 'bench'
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-500'
                }`}
              >
                Lab Workbench
              </button>
              <button
                type="button"
                onClick={() => setExamSubTab('booklet')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  examSubTab === 'booklet'
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-500'
                }`}
              >
                Answer Booklet Notebook
              </button>
              <button
                type="button"
                onClick={() => handleSelectLabMode('learning')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/60 px-2.5 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-100 whitespace-nowrap"
              >
                Exit Exam
              </button>
            </div>
          ) : labMode === 'practice' ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPracticeSubTab('bench')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  practiceSubTab === 'bench'
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-500'
                }`}
              >
                Workbench
              </button>
              <button
                type="button"
                onClick={() => setPracticeSubTab('drills')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  practiceSubTab === 'drills'
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-500'
                }`}
              >
                Objective Drills
              </button>
            </div>
          ) : (
            <>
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
                onClick={() => setLabNotebookOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition-colors whitespace-nowrap"
              >
                <BookOpen className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Lab Notebook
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
            </>
          )}
        </div>
      </div>

      <DualDeviceSplitShell
        controller={chemPairController}
        labTitle="Chemistry Virtual Lab"
        leftHalfLabel="Work Bench & Stations"
        rightHalfLabel="Action Matrix & Apparatus"
      />

      {/* EXAM MODE: COMPULSORY QUESTION PAPER (TITRATION + SALT ANALYSIS) */}
      {labMode === 'exam' && examConfig && examSubTab === 'paper' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-mono text-xs font-bold text-blue-700 dark:text-cyan-400 uppercase tracking-wider">
                ISC Chemistry Practical Examination · Compulsory Question Paper
              </span>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                All questions are compulsory (Question 1: Volumetric Titration · Question 2: Qualitative Salt Analysis). Record all readings in the Answer Booklet.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setExamSubTab('bench')}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-xs"
              >
                Go to Lab Workbench <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setExamSubTab('booklet')}
                className="px-4 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-cyan-300 font-semibold text-xs flex items-center gap-1.5"
              >
                Open Answer Booklet Notebook
              </button>
            </div>
          </div>

          <AsanQuestionPaperCard
            subjectTitle="CHEMISTRY (PRACTICAL) PAPER 2"
            setCode="ISC-CHEM-2026"
            fullMarks={examConfig.fullMarks}
            durationMinutes={examConfig.durationMin}
            directive="Attempt all questions (Volumetric Titration & Qualitative Salt Analysis)"
            questions={examPaper}
          />
        </div>
      )}

      {/* EXAM MODE: DIGITAL ANSWER BOOKLET WITH CONCORDANCE & ±2% ERROR TOLERANCE */}
      {labMode === 'exam' && examConfig && examSubTab === 'booklet' && (
        <AnswerBookletNotebook
          questions={examPaper}
          isChemistryWithTitration={true}
          defaultTablePreset="titration"
        />
      )}

      {/* PRACTICE MODE: OBJECTIVE DRILLS RUNNER */}
      {labMode === 'practice' && practiceSubTab === 'drills' && (
        <PracticeModeRunner
          lab="chemistry"
          contributorPrompts={contribPracticePrompts}
        />
      )}

      {/* SESSIONS HOME (Hidden during Exam Mode or Practice Drills) */}
      {labMode !== 'exam' && !(labMode === 'practice' && practiceSubTab === 'drills') && chemSection === 'home' && (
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
                            setPendingConfirm({
                              title: 'Delete Chemistry Lab Session',
                              message: `Are you sure you want to delete "${sess.title}"? This cannot be undone.`,
                              confirmLabel: 'Delete Session',
                              action: () =>
                                persistChemSessions(savedChemSessions.filter((item) => item.id !== sess.id)),
                            })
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {labMode === 'learning'
                    ? `Known Salts Reference (One Aliased as Unknown C-10)`
                    : 'Unknown Sample Sachets (C-10 to C-19, C-14, C-15)'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setChemSection('bench');
                    setStation('SM');
                    setAppSubView('chemistry-lab', 'samples', { triggerAction: false });
                  }}
                  className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                >
                  Open Full Samples Area →
                </button>
              </div>
              {labMode === 'learning' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {KNOWN_SALTS.slice(0, 12).map((salt) => {
                    const isC10Alias = sessionUnknownMap.c10 === salt.id;
                    return (
                      <button
                        key={salt.id}
                        type="button"
                        onClick={() => handleLoadUnknownSalt(salt)}
                        className={`rounded-lg border p-3 text-left transition-colors space-y-1 ${
                          isC10Alias
                            ? 'border-amber-400 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-blue-500'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                            {salt.label}
                          </span>
                          {isC10Alias && (
                            <span className="rounded bg-amber-500 px-1 py-0.5 font-mono text-[9px] font-bold text-white">
                              C-10
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {salt.name}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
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
                        {salt.type === 'acid_beaker'
                          ? 'Unknown Acid'
                          : salt.type === 'base_beaker'
                            ? 'Unknown Base'
                            : 'Unknown Sachet'}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {labMode !== 'exam' && chemSection === 'docs' && (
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

      {!(labMode === 'exam' && examSubTab !== 'bench') &&
        !(labMode === 'practice' && practiceSubTab === 'drills') &&
        (labMode === 'exam' || chemSection === 'bench') && (
      <>
      {/* Main Workbench Grid Container (Station Navigation merged into single left SuperNav) */}
      <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[540px] lg:min-h-[680px]">
          {/* ================= CENTER COLUMN: HEADER + STATION VIEW + RACK ================= */}
          {chemPairController.half !== 'right' && (
          <div className={`${chemPairController.half === 'left' ? 'lg:col-span-12' : 'lg:col-span-8 xl:col-span-8 lg:border-r'} border-b lg:border-b-0 border-slate-300 dark:border-slate-700 flex flex-col min-w-0`}>
            {/* Top Ribbon: ASAN / WORKSPACE* + Coordinates & Auxiliary Switchers */}
            <div className="border-b border-slate-300 dark:border-slate-700 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-slate-50/40 dark:bg-slate-900">
              <div className="flex items-center gap-3 min-w-0">
                <h1 className="font-mono text-sm sm:text-base font-bold tracking-wide text-slate-900 dark:text-white truncate">
                  ASAN / {station === 'WS' ? 'WORK AREA' : station === 'SS' ? "STUDENTS' REAGENT SHELF" : station === 'TS' ? 'REACTIVE REAGENT SHELF' : station === 'SM' ? 'SAMPLES AREA' : station === 'TL' ? 'APPARATUS AREA' : station === 'AP' ? 'APPARATUS INVENTORY' : station === 'BN' ? 'BUNSEN BURNER' : station === 'SK' ? 'SINK & RINSE' : station === 'PT' ? 'PIPETTE & BURETTE' : 'INDICATORS SHELF'}
                </h1>
                <span className="hidden sm:inline-flex items-center rounded border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-700 dark:text-cyan-400">
                  v1.15
                </span>
              </div>

              <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                <span className="text-slate-500 dark:text-slate-400">
                  {uprightCount}/5 UP · {dryPegCount}/5 DRY · Cap {chemSpecs.testTubeCapacityMl} mL
                </span>
                {labMode !== 'exam' && (
                  <>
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
                  </>
                )}
              </div>
            </div>

            {/* Compact Station Switcher bar shown ONLY during Exam Mode (since SuperNav locks during Exam Mode) */}
            {labMode === 'exam' && (
              <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-3 py-1.5 flex items-center gap-1 overflow-x-auto">
                {examQuickStations.map((st) => (
                  <button
                    key={st.code}
                    type="button"
                    onClick={() => setStation(st.code)}
                    className={`rounded-md px-2.5 py-1 font-mono text-[10px] font-bold whitespace-nowrap transition-colors ${
                      station === st.code
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-blue-400'
                    }`}
                  >
                    {st.shortLabel}
                  </button>
                ))}
              </div>
            )}

            {/* Active Station Content */}
            <div className="flex-1 flex flex-col justify-between p-4 space-y-4 min-h-0">
              {/* -------- STATION WS: WORKSPACE (MAIN BENCH) -------- */}
              {station === 'WS' && (
                <>
                  {/* Top Bar of Main Stage: Quick Area Shortcuts | SMELL & SOUND telemetry */}
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setStation('SS');
                          setAppSubView('chemistry-lab', 'station:ss', { triggerAction: false });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border-2 border-slate-800 dark:border-slate-200 bg-white dark:bg-slate-900 px-2.5 py-1 font-mono text-[11px] font-bold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <span>Reagent Shelf</span>
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStation('SM');
                          setAppSubView('chemistry-lab', 'samples', { triggerAction: false });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-400 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 font-mono text-[11px] font-bold text-amber-800 dark:text-amber-200 hover:bg-amber-100"
                      >
                        Samples Area
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStation('TL');
                          setAppSubView('chemistry-lab', 'station:tl', { triggerAction: false });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-300 dark:border-cyan-700 bg-blue-50 dark:bg-cyan-950/40 px-2.5 py-1 font-mono text-[11px] font-bold text-blue-800 dark:text-cyan-200 hover:bg-blue-100"
                      >
                        Apparatus Area
                      </button>
                      <button
                        type="button"
                        onClick={handleResetFreshBench}
                        title="Reset to clean dry bench"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-1 font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reset
                      </button>
                    </div>

                    {/* SMELL and SOUND Cards */}
                    <div className="flex flex-col gap-1 items-end">
                      <div className="flex items-center gap-2 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 font-mono text-[11px] min-w-[180px] justify-between">
                        <span className="font-bold text-slate-500 dark:text-slate-400">SMELL</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[130px]">
                          {activeReaction?.smell || 'None'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSoundEnabled((s) => !s)}
                        title="Click to toggle lab acoustic sound effects"
                        className="flex items-center gap-2 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 font-mono text-[11px] min-w-[180px] justify-between hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <span className="font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          SOUND
                          {soundEnabled ? (
                            <Volume2 className="h-3 w-3 text-blue-600 dark:text-cyan-400" />
                          ) : (
                            <VolumeX className="h-3 w-3 text-slate-400" />
                          )}
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[120px]">
                          {activeReaction?.sound || 'Quiet'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Bottle-Over-Tube Dropwise Dispenser Bar (All 3 Modes: Learning / Practice / Exam) */}
                  <div className="rounded-xl border border-sky-200 dark:border-cyan-900/60 bg-sky-50/50 dark:bg-cyan-950/20 px-3 py-2 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-mono text-[11px]">
                        <Droplet className="h-3.5 w-3.5 text-sky-600 dark:text-cyan-400" />
                        <span className="font-bold text-slate-800 dark:text-slate-100">
                          Bottle Over {activeHand} Tube:
                        </span>
                        <select
                          value={`${selectedShelfItem.source}:${selectedShelfItem.id}`}
                          onChange={(e) => {
                            const [src, rid] = e.target.value.split(':');
                            const st = STUDENT_REAGENTS.find((r) => r.id === rid);
                            const tg = STRONG_REAGENTS.find((r) => r.id === rid);
                            const lbl = st?.formula || tg?.formula || rid;
                            const kind = st?.kind || tg?.kind || 'liquid';
                            setSelectedShelfItem({
                              source: src === 'teacher' ? 'teacher' : 'student',
                              id: rid,
                              label: lbl,
                              kind,
                            });
                            setBottleOverTubeOpen(true);
                          }}
                          className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[11px] font-bold"
                        >
                          {inventory.some(
                            (inv) =>
                              inv.kind === 'reagent' &&
                              (inv.reagentSource === 'student' || inv.reagentSource === 'teacher') &&
                              inv.reagentId
                          ) && (
                            <optgroup label="Taken in Inventory">
                              {inventory
                                .filter(
                                  (inv) =>
                                    inv.kind === 'reagent' &&
                                    (inv.reagentSource === 'student' || inv.reagentSource === 'teacher') &&
                                    inv.reagentId
                                )
                                .map((inv) => (
                                  <option key={inv.id} value={`${inv.reagentSource}:${inv.reagentId}`}>
                                    ★ {inv.shortCode} ({inv.name})
                                  </option>
                                ))}
                            </optgroup>
                          )}
                          <optgroup label="Students' Reagent Shelf">
                            {STUDENT_REAGENTS.map((r) => (
                              <option key={r.id} value={`student:${r.id}`}>
                                {r.formula} ({r.name})
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Reactive Shelf">
                            {STRONG_REAGENTS.map((r) => (
                              <option key={r.id} value={`teacher:${r.id}`}>
                                {r.formula} ({r.name})
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="rounded bg-white dark:bg-slate-900 border border-sky-300 dark:border-cyan-700 px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums text-sky-800 dark:text-cyan-300">
                          Drops: {activeTube?.reagentDrops?.[selectedShelfItem.id] ?? sessionDropCounts[selectedShelfItem.id] ?? 0}
                          {' · '}
                          {(((activeTube?.reagentDrops?.[selectedShelfItem.id] ?? sessionDropCounts[selectedShelfItem.id] ?? 0) * chemSpecs.dropVolumeMl)).toFixed(2)} mL
                        </span>
                        <button
                          type="button"
                          onClick={() => setBottleOverTubeOpen((v) => !v)}
                          className={`rounded-md px-2.5 py-1 font-mono text-[10px] font-extrabold transition-colors ${
                            bottleOverTubeOpen
                              ? 'bg-sky-600 text-white'
                              : 'border border-sky-500 bg-white dark:bg-slate-900 text-sky-700 dark:text-cyan-300'
                          }`}
                        >
                          {bottleOverTubeOpen ? 'Hide Bottle' : 'Hold Bottle Over Tube'}
                        </button>
                      </div>
                    </div>

                    {bottleOverTubeOpen && (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sky-300/80 dark:border-cyan-800 bg-white/85 dark:bg-slate-900/90 px-3 py-2">
                        <div className="flex items-center gap-3">
                          {/* Tilted Bottle visual above active tube */}
                          <div className="relative flex flex-col items-center">
                            <div className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-sky-600 bg-sky-100 dark:bg-cyan-950 font-mono text-[9px] font-extrabold text-sky-900 dark:text-cyan-200 -rotate-45">
                              {selectedShelfItem.label}
                            </div>
                            {isDroppingHold && (
                              <span className="mt-0.5 h-2.5 w-1.5 rounded-b-full bg-sky-500 animate-bounce" />
                            )}
                          </div>
                          <div className="font-mono text-[11px]">
                            <div className="font-bold text-slate-900 dark:text-white">
                              {selectedShelfItem.label} → {activeHand}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                              1 drop = {chemSpecs.dropVolumeMl.toFixed(2)} mL · Total drops added:{' '}
                              <strong>
                                {activeTube?.reagentDrops?.[selectedShelfItem.id] ?? sessionDropCounts[selectedShelfItem.id] ?? 0}
                              </strong>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onPointerDown={startDropWiseHold}
                            onPointerUp={stopDropWiseHold}
                            onPointerLeave={stopDropWiseHold}
                            onPointerCancel={stopDropWiseHold}
                            className="rounded-lg bg-sky-600 hover:bg-sky-700 px-3.5 py-2 font-mono text-[11px] font-extrabold text-white select-none active:scale-95 transition-transform"
                          >
                            PRESS &amp; HOLD (DROPWISE)
                          </button>
                          <button
                            type="button"
                            onClick={() => dispenseSelectedShelfSingleStep('pinch')}
                            className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-2 font-mono text-[10px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            Single Dose
                          </button>
                        </div>
                      </div>
                    )}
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

                    {/* Horizontal Workbench Datum Line */}
                    <div className="w-64 sm:w-80 border-b-2 border-slate-700 dark:border-slate-400 mt-0.5" />

                    {/* Active Tube Mount Controls: Funnel, Filter Paper, U-Tube w/ Cork */}
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 font-mono text-[10px]">
                      <button
                        type="button"
                        onClick={handleToggleTubeFunnel}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-bold transition-colors ${
                          activeTube?.hasFunnel
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <Filter className="h-3 w-3" />
                        {activeTube?.hasFunnel ? 'Funnel Mounted' : 'Use Funnel'}
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleTubeFilterPaper}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-bold transition-colors ${
                          activeTube?.hasFilterPaper
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {activeTube?.hasFilterPaper ? 'Filter Paper ✓' : 'Add Filter Paper'}
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleTubeUTubeCork}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-bold transition-colors ${
                          activeTube?.hasUTubeCork
                            ? 'border-cyan-600 bg-cyan-600 text-white'
                            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {activeTube?.hasUTubeCork ? 'U-Tube Cork ✓' : 'U-Tube w/ Cork (CO₂)'}
                      </button>
                    </div>

                    {/* 3 Table Container Slots (Slot 1 Below Burette, Slot 2 Center, Slot 3 Right) */}
                    <div className="mt-3 w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-2.5 space-y-2">
                      <div className="flex items-center justify-between font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        <span className="font-bold uppercase tracking-wider">
                          Table Container Slots (Up to 3 Vessels · Empty by Default)
                        </span>
                        <span>Click any slot to place/swap from Inventory</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {tableContainerSlots.map((slot) => (
                          <div key={slot.slotNo} className="relative">
                            <button
                              type="button"
                              onClick={() =>
                                setActiveTableMenuSlot((cur) => (cur === slot.slotNo ? null : slot.slotNo))
                              }
                              className={`w-full rounded-lg border p-2 text-center font-mono transition-colors ${
                                slot.kind !== 'none'
                                  ? 'border-blue-400 dark:border-cyan-600 bg-white dark:bg-slate-900'
                                  : 'border-dashed border-slate-300 dark:border-slate-700 bg-white/40 dark:bg-slate-900/40 hover:border-blue-500'
                              }`}
                            >
                              <div className="text-[9px] font-bold text-slate-500 dark:text-slate-400">
                                Slot #{slot.slotNo} · {slot.roleLabel}
                              </div>
                              <div className="mt-0.5 text-[10px] font-extrabold text-slate-800 dark:text-slate-100 truncate">
                                {slot.kind === 'none'
                                  ? 'Empty (+ Place)'
                                  : `${
                                      slot.kind === 'conical_flask'
                                        ? 'Conical Flask'
                                        : slot.kind === 'beaker'
                                          ? 'Beaker'
                                          : 'Test Tube'
                                    } (${slot.volumeMl.toFixed(1)} mL)`}
                              </div>
                            </button>

                            {activeTableMenuSlot === slot.slotNo && (
                              <div className="mt-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 space-y-1 font-mono text-[10px] shadow-md z-30">
                                <button
                                  type="button"
                                  onClick={() => handleCustomizeTableSlotVessel(slot.slotNo, 'none')}
                                  className="w-full rounded border border-slate-200 dark:border-slate-700 px-2 py-1 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  Clear / Return Vessel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCustomizeTableSlotVessel(slot.slotNo, 'conical_flask')}
                                  className="w-full rounded border border-slate-200 dark:border-slate-700 px-2 py-1 text-left hover:bg-blue-50 dark:hover:bg-slate-800"
                                >
                                  Place Conical Flask
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCustomizeTableSlotVessel(slot.slotNo, 'beaker')}
                                  className="w-full rounded border border-slate-200 dark:border-slate-700 px-2 py-1 text-left hover:bg-blue-50 dark:hover:bg-slate-800"
                                >
                                  Place Beaker
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCustomizeTableSlotVessel(slot.slotNo, 'test_tube')}
                                  className="w-full rounded border border-slate-200 dark:border-slate-700 px-2 py-1 text-left hover:bg-blue-50 dark:hover:bg-slate-800"
                                >
                                  Place Test Tube
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Active Tube Live Composition & Reaction Readout */}
                    <div className="mt-2.5 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 px-3 py-2 text-xs">
                      {activeTube ? (() => {
                        const isUnknown = Boolean(
                          activeTube.salt &&
                            (activeTube.salt.type === 'salt_sachet' ||
                              activeTube.salt.type === 'acid_beaker' ||
                              activeTube.salt.type === 'base_beaker')
                        );
                        const maskSalt = (labMode === 'exam' || labMode === 'practice') && isUnknown;
                        return (
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {activeHand}:{' '}
                              {activeTube.salt
                                ? maskSalt
                                  ? `${activeTube.salt.label} (Unknown Sample)`
                                  : `${activeTube.salt.label} (${activeTube.salt.name})`
                                : 'No Salt'}{' '}
                              · {(activeReaction?.liquidVolumeMl || 0).toFixed(2)} / {chemSpecs.testTubeCapacityMl} mL
                            </span>
                            <span className="text-[11px] text-blue-700 dark:text-cyan-400">
                              {activeTube.reagents.length > 0
                                ? activeTube.reagents
                                    .map((r) => {
                                      const drops = activeTube.reagentDrops?.[r];
                                      return drops ? `${r}(${drops}d)` : r;
                                    })
                                    .join(', ')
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
                        );
                      })() : (
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {activeHand} is currently empty. Click TAKE DRY above or pick a DRY inverted tube below.
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* -------- STATION SS: STUDENTS' REAGENT SHELF (BOTTLE-OVER-TUBE DROPWISE + RACK) -------- */}
              {station === 'SS' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                    <div>
                      <h2 className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                        Students&apos; Reagent Shelf — Dilute Reagents &amp; Distilled H₂O
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Select a bottle to position it over {activeHand}, then press &amp; hold Dropwise ({chemSpecs.dropVolumeMl} mL/drop).
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setStation('SM');
                          setAppSubView('chemistry-lab', 'samples', { triggerAction: false });
                        }}
                        className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1.5 font-mono text-[11px] font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100"
                      >
                        Samples Area →
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStation('TS');
                          setAppSubView('chemistry-lab', 'station:ts', { triggerAction: false });
                        }}
                        className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1.5 font-mono text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100"
                      >
                        Reactive Shelf →
                      </button>
                    </div>
                  </div>

                  {/* Divided Grid: Left Rack + Right Bottle-Over-Tube Action Column */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    <div className="md:col-span-8 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-3">
                      {/* Wash Bottle: DST H2O */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedShelfItem({ source: 'student', id: 'dst_h2o', label: 'Distilled H₂O', kind: 'wash' });
                              setBenchNotice('Positioned Distilled H₂O bottle over active tube. Hold DROP WISE to add.');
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
                          <button
                            type="button"
                            onClick={() => handleToggleShelfReagentInInventory('student', 'dst_h2o')}
                            className={`rounded-lg border px-2 py-1.5 font-mono text-[10px] font-bold transition-colors ${
                              isReagentInInventory('student', 'dst_h2o')
                                ? 'border-emerald-500 bg-emerald-600 text-white'
                                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-blue-500'
                            }`}
                          >
                            {isReagentInInventory('student', 'dst_h2o') ? 'In Inv ✓' : '+ Inv'}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAddWater(Math.min(4, chemSpecs.testTubeCapacityMl))}
                          className="rounded border border-sky-300 dark:border-cyan-800 bg-sky-50 dark:bg-cyan-950/40 px-2 py-1 font-mono text-[10px] font-bold text-sky-700 dark:text-cyan-300"
                        >
                          +4 mL Rinse
                        </button>
                      </div>

                      {/* Tier 1: DIL. HCl, DIL. NaOH, DIL. NH4OH, AgCl */}
                      <div className="border-b-2 border-slate-400 dark:border-slate-600 pb-2">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {['dil_hcl', 'dil_naoh', 'dil_nh4oh', 'agcl_soln'].map((id) => {
                            const reg = STUDENT_REAGENTS.find((r) => r.id === id)!;
                            const isSel = selectedShelfItem.id === reg.id;
                            const pct = shelfFillPct[reg.id] ?? 100;
                            const inInv = isReagentInInventory('student', reg.id);
                            return (
                              <div
                                key={reg.id}
                                className={`flex flex-col items-center rounded-lg border p-2 transition-colors ${
                                  isSel
                                    ? 'border-blue-600 bg-blue-50/80 dark:bg-blue-950/50 ring-1 ring-blue-500/30'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-400'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedShelfItem({ source: 'student', id: reg.id, label: reg.formula, kind: reg.kind });
                                    setBenchNotice(`Positioned ${reg.formula} bottle over ${activeHand} tube — hold DROP WISE.`);
                                  }}
                                  className="flex flex-col items-center w-full"
                                >
                                  <div className="relative h-12 w-9 rounded-b-md border-2 border-slate-600 dark:border-slate-400 overflow-hidden bg-slate-100/70 dark:bg-slate-800/60">
                                    <div style={{ height: `${Math.max(8, pct * 0.85)}%` }} className="absolute bottom-0 inset-x-0 bg-sky-300/45 dark:bg-cyan-500/30" />
                                    <span className="relative z-10 flex h-full items-center justify-center font-mono text-[9px] font-extrabold text-slate-900 dark:text-white px-0.5 text-center leading-tight">
                                      {reg.formula}
                                    </span>
                                  </div>
                                  <span className="mt-1 font-mono text-[9px] text-slate-500 tabular-nums">{pct.toFixed(0)}%</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleShelfReagentInInventory('student', reg.id)}
                                  className={`mt-1 w-full rounded py-0.5 font-mono text-[9px] font-bold transition-colors ${
                                    inInv
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-100 dark:hover:bg-blue-900/40'
                                  }`}
                                >
                                  {inInv ? 'In Inv ✓' : '+ Take to Inv'}
                                </button>
                              </div>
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
                            const inInv = isReagentInInventory('student', reg.id);
                            return (
                              <div
                                key={reg.id}
                                className={`flex flex-col items-center rounded-lg border p-2 transition-colors ${
                                  isSel
                                    ? 'border-blue-600 bg-blue-50/80 dark:bg-blue-950/50 ring-1 ring-blue-500/30'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-400'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedShelfItem({ source: 'student', id: reg.id, label: reg.formula, kind: reg.kind });
                                    setBenchNotice(`Positioned ${reg.formula} bottle over ${activeHand} tube — hold DROP WISE.`);
                                  }}
                                  className="flex flex-col items-center w-full"
                                >
                                  <div className="relative h-12 w-9 rounded-b-md border-2 border-slate-600 dark:border-slate-400 overflow-hidden bg-slate-100/70 dark:bg-slate-800/60">
                                    <div style={{ height: `${Math.max(8, pct * 0.85)}%` }} className={`absolute bottom-0 inset-x-0 ${id === 'fecl3' ? 'bg-amber-400/55' : 'bg-sky-300/45 dark:bg-cyan-500/30'}`} />
                                    <span className="relative z-10 flex h-full items-center justify-center font-mono text-[9px] font-extrabold text-slate-900 dark:text-white px-0.5 text-center leading-tight">
                                      {reg.formula}
                                    </span>
                                  </div>
                                  <span className="mt-1 font-mono text-[9px] text-slate-500 tabular-nums">{pct.toFixed(0)}%</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleShelfReagentInInventory('student', reg.id)}
                                  className={`mt-1 w-full rounded py-0.5 font-mono text-[9px] font-bold transition-colors ${
                                    inInv
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-100 dark:hover:bg-blue-900/40'
                                  }`}
                                >
                                  {inInv ? 'In Inv ✓' : '+ Take to Inv'}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Additional Student Bench Reagents */}
                      <details className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2" open>
                        <summary className="cursor-pointer font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300">
                          Additional Dilute Reagents (Dil. H₂SO₄, CH₃COOH, Lime Water, H₂S, K₄[Fe(CN)₆]...)
                        </summary>
                        <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
                          {STUDENT_REAGENTS.filter((r) => !['dst_h2o', 'dil_hcl', 'dil_naoh', 'dil_nh4oh', 'agcl_soln', 'dil_hno3', 'bacl2', 'fecl3', 'agno3'].includes(r.id)).map((reg) => {
                            const inInv = isReagentInInventory('student', reg.id);
                            return (
                              <div
                                key={reg.id}
                                className={`flex items-center justify-between gap-1 rounded border px-2 py-1 ${
                                  selectedShelfItem.id === reg.id
                                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50'
                                    : 'border-slate-200 dark:border-slate-700 hover:bg-blue-50/50 dark:hover:bg-slate-800/70'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedShelfItem({ source: 'student', id: reg.id, label: reg.formula, kind: reg.kind });
                                    setBenchNotice(`Positioned ${reg.formula} bottle over ${activeHand} tube — hold DROP WISE.`);
                                  }}
                                  title={reg.desc}
                                  className="min-w-0 flex-1 text-left font-mono text-[10px] font-bold truncate"
                                >
                                  {reg.formula}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleShelfReagentInInventory('student', reg.id)}
                                  className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                                    inInv
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-100'
                                  }`}
                                >
                                  {inInv ? 'In Inv ✓' : '+ Inv'}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </details>
                    </div>

                    {/* Bottle-Over-Tube Dropwise Dispenser Column */}
                    <div className="md:col-span-4 flex flex-col gap-2">
                      <div className="rounded-xl border border-sky-300 dark:border-cyan-800 bg-sky-50/60 dark:bg-cyan-950/20 p-3 flex flex-col items-center gap-2 text-center">
                        <span className="font-mono text-[10px] font-bold uppercase text-sky-700 dark:text-cyan-300">
                          Bottle Over {activeHand} Tube
                        </span>
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 items-center justify-center rounded-lg border-2 border-sky-600 bg-white dark:bg-slate-900 font-mono text-[9px] font-extrabold -rotate-45">
                            {selectedShelfItem.label}
                          </div>
                          {isDroppingHold && (
                            <Droplet className="h-4 w-4 text-sky-600 animate-bounce" />
                          )}
                        </div>
                        <div className="font-mono text-[10px] font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                          Drops: {activeTube?.reagentDrops?.[selectedShelfItem.id] ?? sessionDropCounts[selectedShelfItem.id] ?? 0}
                          {' · '}
                          {(
                            (activeTube?.reagentDrops?.[selectedShelfItem.id] ?? sessionDropCounts[selectedShelfItem.id] ?? 0) *
                            chemSpecs.dropVolumeMl
                          ).toFixed(2)}{' '}
                          mL
                        </div>
                      </div>

                      <button
                        type="button"
                        onPointerDown={startDropWiseHold}
                        onPointerUp={stopDropWiseHold}
                        onPointerLeave={stopDropWiseHold}
                        onPointerCancel={stopDropWiseHold}
                        className="rounded-lg border border-sky-600 bg-sky-600 px-3 py-3 font-mono text-xs font-extrabold text-white hover:bg-sky-700 select-none active:scale-95 transition-transform"
                      >
                        DROP WISE (PRESS &amp; HOLD)
                      </button>
                      <button
                        type="button"
                        onClick={() => dispenseSelectedShelfSingleStep('pinch')}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs font-extrabold text-slate-900 dark:text-white hover:bg-amber-50 dark:hover:bg-slate-800"
                      >
                        SINGLE DOSE / PINCH
                      </button>
                      {selectedShelfItem.source !== 'salt' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleShelfReagentInInventory(selectedShelfItem.source, selectedShelfItem.id)
                          }
                          className={`rounded-lg border px-3 py-2 font-mono text-xs font-extrabold transition-colors ${
                            isReagentInInventory(selectedShelfItem.source, selectedShelfItem.id)
                              ? 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-cyan-300 hover:bg-blue-100'
                          }`}
                        >
                          {isReagentInInventory(selectedShelfItem.source, selectedShelfItem.id)
                            ? `IN INVENTORY ✓ (${inventory.length}/${MAX_INVENTORY_SLOTS})`
                            : `TAKE TO INVENTORY (${inventory.length}/${MAX_INVENTORY_SLOTS})`}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setShelfFillPct((prev) => ({ ...prev, [selectedShelfItem.id]: 100 }));
                          setBenchNotice(`Refilled ${selectedShelfItem.label} to 100%.`);
                        }}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs font-extrabold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        REFILL BOTTLE
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStation('WS');
                          setAppSubView('chemistry-lab', 'station:ws', { triggerAction: false });
                        }}
                        className="rounded-lg border-2 border-slate-800 dark:border-slate-200 bg-slate-900 dark:bg-cyan-500 px-3 py-2 font-mono text-xs font-extrabold text-white dark:text-slate-950 hover:opacity-90"
                      >
                        TO WORK AREA
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* -------- STATION TS: REACTIVE REAGENT SHELF (BOTTLE-OVER-TUBE DROPWISE) -------- */}
              {station === 'TS' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                    <div>
                      <h2 className="font-mono text-sm font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                        <ShieldAlert className="h-4 w-4" />
                        Reactive Reagent Shelf — Concentrated &amp; Confirmatory
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Select a reactive bottle to hold over {activeHand}, then press &amp; hold DROP WISE.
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
                    <div className="md:col-span-8 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-3">
                      {/* Tier 1: NH4Cl, (NH4)2CO3, K2CrO4, KI */}
                      <div className="border-b-2 border-slate-400 dark:border-slate-600 pb-2">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {['nh4cl_reagent', 'nh4_2co3', 'k2cro4', 'ki_reagent'].map((id) => {
                            const reg = STRONG_REAGENTS.find((r) => r.id === id)!;
                            const isSel = selectedShelfItem.id === reg.id;
                            const pct = shelfFillPct[reg.id] ?? 100;
                            const inInv = isReagentInInventory('teacher', reg.id);
                            return (
                              <div
                                key={reg.id}
                                title={`${reg.name} — ${reg.hazard}`}
                                className={`flex flex-col items-center rounded-lg border p-2 transition-colors ${
                                  isSel
                                    ? 'border-rose-600 bg-rose-50/80 dark:bg-rose-950/50 ring-1 ring-rose-500/30'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-rose-400'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedShelfItem({ source: 'teacher', id: reg.id, label: reg.formula, kind: reg.kind });
                                    setBenchNotice(`Positioned ${reg.formula} over ${activeHand} — hold DROP WISE.`);
                                  }}
                                  className="flex flex-col items-center w-full"
                                >
                                  <div className="relative h-12 w-9 rounded-b-md border-2 border-slate-600 dark:border-slate-400 overflow-hidden bg-slate-100/70 dark:bg-slate-800/60">
                                    <div style={{ height: `${Math.max(10, pct * 0.8)}%` }} className={`absolute bottom-0 inset-x-0 ${id === 'k2cro4' ? 'bg-yellow-400/60' : 'bg-rose-300/35'}`} />
                                    <span className="relative z-10 flex h-full items-center justify-center font-mono text-[9px] font-extrabold text-slate-900 dark:text-white px-0.5 text-center leading-tight">
                                      {reg.formula}
                                    </span>
                                  </div>
                                  <span className="mt-1 font-mono text-[9px] text-slate-500 tabular-nums">{pct.toFixed(0)}%</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleShelfReagentInInventory('teacher', reg.id)}
                                  className={`mt-1 w-full rounded py-0.5 font-mono text-[9px] font-bold transition-colors ${
                                    inInv
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-rose-100 dark:hover:bg-rose-950/40'
                                  }`}
                                >
                                  {inInv ? 'In Inv ✓' : '+ Take to Inv'}
                                </button>
                              </div>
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
                            const inInv = isReagentInInventory('teacher', reg.id);
                            return (
                              <div
                                key={reg.id}
                                title={`${reg.name} — ${reg.hazard}`}
                                className={`flex flex-col items-center rounded-lg border p-2 transition-colors ${
                                  isSel
                                    ? 'border-rose-600 bg-rose-50/80 dark:bg-rose-950/50 ring-1 ring-rose-500/30'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-rose-400'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedShelfItem({ source: 'teacher', id: reg.id, label: reg.formula, kind: reg.kind });
                                    setBenchNotice(`Positioned ${reg.formula} over ${activeHand} — hold DROP WISE.`);
                                  }}
                                  className="flex flex-col items-center w-full"
                                >
                                  <div className="relative h-12 w-9 rounded-b-md border-2 border-slate-600 dark:border-slate-400 overflow-hidden bg-slate-100/70 dark:bg-slate-800/60">
                                    <div style={{ height: `${Math.max(10, pct * 0.8)}%` }} className="absolute bottom-0 inset-x-0 bg-amber-300/40" />
                                    <span className="relative z-10 flex h-full items-center justify-center font-mono text-[9px] font-extrabold text-slate-900 dark:text-white px-0.5 text-center leading-tight">
                                      {reg.formula}
                                    </span>
                                  </div>
                                  <span className="mt-1 font-mono text-[9px] text-slate-500 tabular-nums">{pct.toFixed(0)}%</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleShelfReagentInInventory('teacher', reg.id)}
                                  className={`mt-1 w-full rounded py-0.5 font-mono text-[9px] font-bold transition-colors ${
                                    inInv
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-rose-100 dark:hover:bg-rose-950/40'
                                  }`}
                                >
                                  {inInv ? 'In Inv ✓' : '+ Take to Inv'}
                                </button>
                              </div>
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
                            const inInv = isReagentInInventory('teacher', reg.id);
                            return (
                              <div
                                key={reg.id}
                                title={`${reg.name} — ${reg.hazard}`}
                                className={`flex flex-col items-center rounded-lg border p-2 transition-colors ${
                                  isSel
                                    ? 'border-rose-600 bg-rose-50/80 dark:bg-rose-950/50 ring-1 ring-rose-500/30'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-rose-400'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedShelfItem({ source: 'teacher', id: reg.id, label: reg.formula, kind: reg.kind });
                                    setBenchNotice(`Positioned ${reg.formula} over ${activeHand} — hold DROP WISE.`);
                                  }}
                                  className="flex flex-col items-center w-full"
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
                                <button
                                  type="button"
                                  onClick={() => handleToggleShelfReagentInInventory('teacher', reg.id)}
                                  className={`mt-1 w-full rounded py-0.5 font-mono text-[9px] font-bold transition-colors ${
                                    inInv
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-rose-100 dark:hover:bg-rose-950/40'
                                  }`}
                                >
                                  {inInv ? 'In Inv ✓' : '+ Take to Inv'}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Special Confirmatory Reagents */}
                      <details className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 px-3 py-2">
                        <summary className="cursor-pointer font-mono text-[11px] font-bold text-rose-700 dark:text-rose-300">
                          Special Confirmatory Reagents (DMG, Molybdate, Nitroprusside, K₂Cr₂O₇, CS₂...)
                        </summary>
                        <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
                          {STRONG_REAGENTS.filter(
                            (r) =>
                              ![
                                'nh4cl_reagent',
                                'nh4_2co3',
                                'k2cro4',
                                'ki_reagent',
                                'nesslers',
                                'conc_hcl',
                                'conc_h2so4',
                                'conc_hno3',
                                'na2co3_reagent',
                                'kmno4',
                                'mno2',
                                'conc_naoh',
                              ].includes(r.id)
                          ).map((reg) => {
                            const inInv = isReagentInInventory('teacher', reg.id);
                            return (
                              <div
                                key={reg.id}
                                className={`flex items-center justify-between gap-1 rounded border px-2 py-1 ${
                                  selectedShelfItem.id === reg.id
                                    ? 'border-rose-600 bg-rose-50 dark:bg-rose-950/40'
                                    : 'border-rose-200 dark:border-rose-800/70 hover:bg-rose-50/50 dark:hover:bg-rose-950/20'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedShelfItem({ source: 'teacher', id: reg.id, label: reg.formula, kind: reg.kind });
                                    setBenchNotice(`Positioned ${reg.formula} over ${activeHand} — hold DROP WISE.`);
                                  }}
                                  title={`${reg.name} — ${reg.hazard}`}
                                  className="min-w-0 flex-1 text-left font-mono text-[10px] font-bold truncate"
                                >
                                  {reg.formula}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleShelfReagentInInventory('teacher', reg.id)}
                                  className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                                    inInv
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-rose-100'
                                  }`}
                                >
                                  {inInv ? 'In Inv ✓' : '+ Inv'}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </details>
                    </div>

                    {/* Bottle-Over-Tube Dropwise Dispenser Column */}
                    <div className="md:col-span-4 flex flex-col gap-2">
                      <div className="rounded-xl border border-rose-300 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/20 p-3 flex flex-col items-center gap-2 text-center">
                        <span className="font-mono text-[10px] font-bold uppercase text-rose-700 dark:text-rose-300">
                          Bottle Over {activeHand} Tube
                        </span>
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 items-center justify-center rounded-lg border-2 border-rose-600 bg-white dark:bg-slate-900 font-mono text-[9px] font-extrabold -rotate-45">
                            {selectedShelfItem.label}
                          </div>
                          {isDroppingHold && (
                            <Droplet className="h-4 w-4 text-rose-600 animate-bounce" />
                          )}
                        </div>
                        <div className="font-mono text-[10px] font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                          Drops: {activeTube?.reagentDrops?.[selectedShelfItem.id] ?? sessionDropCounts[selectedShelfItem.id] ?? 0}
                          {' · '}
                          {(
                            (activeTube?.reagentDrops?.[selectedShelfItem.id] ?? sessionDropCounts[selectedShelfItem.id] ?? 0) *
                            chemSpecs.dropVolumeMl
                          ).toFixed(2)}{' '}
                          mL
                        </div>
                      </div>

                      <button
                        type="button"
                        onPointerDown={startDropWiseHold}
                        onPointerUp={stopDropWiseHold}
                        onPointerLeave={stopDropWiseHold}
                        onPointerCancel={stopDropWiseHold}
                        className="rounded-lg border border-rose-600 bg-rose-600 px-3 py-3 font-mono text-xs font-extrabold text-white hover:bg-rose-700 select-none active:scale-95 transition-transform"
                      >
                        DROP WISE (PRESS &amp; HOLD)
                      </button>
                      <button
                        type="button"
                        onClick={() => dispenseSelectedShelfSingleStep('pinch')}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs font-extrabold text-slate-900 dark:text-white hover:bg-amber-50 dark:hover:bg-slate-800"
                      >
                        SINGLE DOSE / PINCH
                      </button>
                      {selectedShelfItem.source !== 'salt' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleShelfReagentInInventory(selectedShelfItem.source, selectedShelfItem.id)
                          }
                          className={`rounded-lg border px-3 py-2 font-mono text-xs font-extrabold transition-colors ${
                            isReagentInInventory(selectedShelfItem.source, selectedShelfItem.id)
                              ? 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100'
                          }`}
                        >
                          {isReagentInInventory(selectedShelfItem.source, selectedShelfItem.id)
                            ? `IN INVENTORY ✓ (${inventory.length}/${MAX_INVENTORY_SLOTS})`
                            : `TAKE TO INVENTORY (${inventory.length}/${MAX_INVENTORY_SLOTS})`}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setShelfFillPct((prev) => ({ ...prev, [selectedShelfItem.id]: 100 }));
                          setBenchNotice(`Refilled ${selectedShelfItem.label} to 100%.`);
                        }}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs font-extrabold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        REFILL BOTTLE
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStation('WS');
                          setAppSubView('chemistry-lab', 'station:ws', { triggerAction: false });
                        }}
                        className="rounded-lg border-2 border-slate-800 dark:border-slate-200 bg-slate-900 dark:bg-cyan-500 px-3 py-2 font-mono text-xs font-extrabold text-white dark:text-slate-950 hover:opacity-90"
                      >
                        TO WORK AREA
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* -------- STATION SM: SAMPLES AREA (KNOWN SALTS W/ C-10 ALIAS IN LEARNING vs UNKNOWN SACHETS IN EXAM/PRACTICE) -------- */}
              {station === 'SM' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                    <div>
                      <h2 className="font-mono text-sm font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                        <FlaskConical className="h-4 w-4" />
                        Samples Area — {labMode === 'learning' ? 'Known Syllabus Salts' : 'Unknown Sachets & Reagents'}
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {labMode === 'learning'
                          ? 'Learning Mode shows Known Salts (with one salt mapped dynamically as Unknown C-10 for this session).'
                          : 'Practice/Exam Mode provides only coded Unknown Sachets (C-10..C-19, C-14, C-15) mapped uniquely per session.'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {labMode === 'learning' && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextMap = createSessionUnknownSaltMap(Date.now());
                            setSessionUnknownMap(nextMap);
                            setBenchNotice('Shuffled per-session unknown sample mapping (C-10..C-19, C-14, C-15).');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1.5 font-mono text-[11px] font-bold text-amber-800 dark:text-amber-200"
                        >
                          <Shuffle className="h-3 w-3" />
                          Shuffle C-10 Map
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setStation('WS')}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-mono text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Work Area
                      </button>
                    </div>
                  </div>

                  {labMode === 'learning' ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                      {KNOWN_SALTS.map((salt) => {
                        const isC10Alias = sessionUnknownMap.c10 === salt.id;
                        const inInv = isReagentInInventory('salt', salt.id);
                        return (
                          <div
                            key={salt.id}
                            className={`rounded-xl border p-3 transition-colors space-y-2 ${
                              isC10Alias
                                ? 'border-amber-500 bg-amber-50/80 dark:bg-amber-950/40 ring-1 ring-amber-400/40'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:border-blue-500'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                handleAddSalt(salt);
                                setStation('WS');
                                setAppSubView('chemistry-lab', 'station:ws', { triggerAction: false });
                              }}
                              className="w-full text-left space-y-1"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-mono text-xs font-extrabold text-slate-900 dark:text-white">
                                  {salt.label}
                                </span>
                                {isC10Alias && (
                                  <span className="rounded bg-amber-600 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
                                    Session C-10
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                                {salt.name}
                              </div>
                              <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                                {salt.cation || ''} {salt.anion ? `· ${salt.anion}` : ''}
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleShelfReagentInInventory('salt', salt.id)}
                              className={`w-full rounded py-1 font-mono text-[9px] font-bold transition-colors ${
                                inInv
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500'
                              }`}
                            >
                              {inInv ? 'In Inventory ✓' : '+ Take to Inventory'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {UNKNOWN_SALTS.map((salt) => {
                        const inInv = isReagentInInventory('salt', salt.id);
                        return (
                          <div
                            key={salt.id}
                            className="rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/20 p-3 hover:border-blue-500 transition-colors space-y-2"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                handleAddSalt(salt);
                                setStation('WS');
                                setAppSubView('chemistry-lab', 'station:ws', { triggerAction: false });
                              }}
                              className="w-full text-left space-y-1"
                            >
                              <div className="font-mono text-sm font-extrabold text-slate-900 dark:text-white">
                                {salt.label}
                              </div>
                              <div className="font-mono text-[10px] text-amber-800 dark:text-amber-300">
                                {salt.type === 'acid_beaker'
                                  ? 'Coded Acid Beaker'
                                  : salt.type === 'base_beaker'
                                    ? 'Coded Base Beaker'
                                    : 'Coded Salt Sachet'}
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                Dispense into {activeHand} →
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleShelfReagentInInventory('salt', salt.id)}
                              className={`w-full rounded py-1 font-mono text-[9px] font-bold transition-colors ${
                                inInv
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200 hover:border-blue-500'
                              }`}
                            >
                              {inInv ? 'In Inventory ✓' : '+ Take to Inventory'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* -------- STATION TL: APPARATUS AREA + POPUPS -------- */}
              {station === 'TL' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                    <div>
                      <h2 className="font-mono text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Wrench className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
                        Apparatus Area &amp; Precision Popups
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Equip Pipette, Burette, Funnel, Filter Paper, U-Tube w/ Cork, Beaker, or Flask into Inventory (max {MAX_INVENTORY_SLOTS} slots).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStation('WS')}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-mono text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Work Area
                    </button>
                  </div>

                  {/* Popup Launchers: Calculator, Stopwatch & Timer */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => utilityTools.setCalcOpen((v) => !v)}
                      className={`flex items-center justify-between rounded-xl border p-3 text-left transition-all ${
                        utilityTools.calcOpen
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white">
                          <Calculator className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-bold text-slate-900 dark:text-white truncate">
                            Casio fx-82MS
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            Resizable Popup
                          </div>
                        </div>
                      </div>
                      <span className="rounded bg-blue-600 px-2 py-0.5 font-mono text-[10px] font-bold text-white shrink-0">
                        {utilityTools.calcOpen ? 'CLOSE' : 'OPEN'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => utilityTools.setStopwatchOpen((v) => !v)}
                      className={`flex items-center justify-between rounded-xl border p-3 text-left transition-all ${
                        utilityTools.stopwatchOpen
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                          <Gauge className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-bold text-slate-900 dark:text-white truncate">
                            Stopwatch
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
                            {formatStopwatchReadout(utilityTools.stopwatchElapsedMs)}
                          </div>
                        </div>
                      </div>
                      <span className="rounded bg-emerald-600 px-2 py-0.5 font-mono text-[10px] font-bold text-white shrink-0">
                        {utilityTools.stopwatchOpen ? 'CLOSE' : 'OPEN'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => utilityTools.setTimerOpen((v) => !v)}
                      className={`flex items-center justify-between rounded-xl border p-3 text-left transition-all ${
                        utilityTools.timerOpen
                          ? 'border-amber-600 bg-amber-50 dark:bg-amber-950/40'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-600 text-white">
                          <TimerIcon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-bold text-slate-900 dark:text-white truncate">
                            Timer
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
                            {formatCountdownReadout(utilityTools.timerRemainingMs)}
                          </div>
                        </div>
                      </div>
                      <span className="rounded bg-amber-600 px-2 py-0.5 font-mono text-[10px] font-bold text-white shrink-0">
                        {utilityTools.timerOpen ? 'CLOSE' : 'OPEN'}
                      </span>
                    </button>
                  </div>

                  {/* Take Apparatus Catalog (adds to AP max 9 slots, NO watch_glass) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <span>Take / Return Laboratory Apparatus</span>
                      <span>
                        Inventory Used: {inventory.length}/{MAX_INVENTORY_SLOTS}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {apparatusCatalog.map((item) => {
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
                              {taken ? 'IN INVENTORY ✓' : '+ TAKE'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* -------- STATION AP: LAB INVENTORY FULL INSPECTOR (MAX 9 SLOTS, 3x3 GRID) -------- */}
              {station === 'AP' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                    <div>
                      <h2 className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                        Lab Inventory — Apparatus &amp; Shelf Reagents ({inventory.length}/{MAX_INVENTORY_SLOTS} Max Slots)
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Holds apparatus from Apparatus Area plus reagent bottles, indicators, and sample sachets taken from shelves.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setStation('TL')}
                        className="rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                      >
                        + Apparatus
                      </button>
                      <button
                        type="button"
                        onClick={() => setStation('SS')}
                        className="rounded-lg border border-sky-400 dark:border-cyan-700 bg-sky-50 dark:bg-cyan-950/30 px-2.5 py-1.5 text-xs font-bold text-sky-700 dark:text-cyan-300 hover:bg-sky-100"
                      >
                        + Reagents
                      </button>
                      <button
                        type="button"
                        onClick={() => setStation('WS')}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 font-mono text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Work Area
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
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
                          onClick={() => handleUseInventoryItem(item, item.kind === 'reagent')}
                          className={`relative flex h-28 flex-col items-center justify-between rounded-lg border p-2 cursor-pointer transition-colors ${
                            isSel
                              ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <span
                            className={`absolute left-1.5 top-1.5 rounded px-1 py-0.5 font-mono text-[8px] font-bold uppercase ${
                              item.kind === 'reagent'
                                ? 'bg-sky-100 dark:bg-cyan-950 text-sky-700 dark:text-cyan-300'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {item.kind === 'reagent' ? 'Reagent' : 'Tool'}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPendingConfirm({
                                title: 'Remove Item from Bench Inventory',
                                message: `Remove "${item.name}" from your active Chemistry Lab inventory?`,
                                confirmLabel: 'Remove',
                                action: () => handleToggleInventoryItem(item),
                              });
                            }}
                            title="Return from inventory"
                            className="absolute right-1 top-1 rounded p-0.5 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                          <ApparatusSvg
                            type={item.apparatusType}
                            kind={item.kind}
                            bottleColor={item.bottleColor}
                            className="h-12 w-10 mt-1 text-slate-800 dark:text-slate-100"
                          />
                          <div className="font-mono text-[10px] font-bold text-center text-slate-800 dark:text-slate-200 leading-tight line-clamp-2">
                            {item.kind === 'reagent' ? item.shortCode : item.name}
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
                        Active Hand Tube: {activeHand} (
                        {activeTube?.salt
                          ? (labMode === 'exam' || labMode === 'practice') &&
                            (activeTube.salt.type === 'salt_sachet' ||
                              activeTube.salt.type === 'acid_beaker' ||
                              activeTube.salt.type === 'base_beaker')
                            ? `Sample ${activeTube.salt.label}`
                            : activeTube.salt.name
                          : 'Empty / Water'}
                        )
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
                      <button
                        type="button"
                        onClick={() => {
                          if (!activeTube?.salt) {
                            setBenchNotice('Mount a salt sample in active hand before performing Flame Test.');
                            return;
                          }
                          const fc = activeTube.salt.flameColor || {
                            name: 'Non-luminous Pale Blue (No characteristic flame)',
                            hex: '#38bdf8',
                          };
                          setFlameTestReadout(fc);
                          if (!activeTube.isHeating) {
                            updateActiveTube((t) => ({ ...t, isHeating: true, burnerFlameType: 'blue' }));
                          }
                          setBenchNotice(`Flame Test observed: ${fc.name}`);
                        }}
                        className="w-full flex items-center justify-center gap-2 rounded-lg border border-cyan-600 bg-cyan-50 dark:bg-cyan-950/40 px-3 py-2 font-mono text-xs font-bold text-cyan-800 dark:text-cyan-200 hover:bg-cyan-100 dark:hover:bg-cyan-900/50"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Perform Flame Test (Conc. HCl + Pt Wire)
                      </button>

                      {flameTestReadout && (
                        <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs">
                          <span
                            className="h-4 w-4 rounded-full border border-slate-400 shrink-0 shadow-xs"
                            style={{ backgroundColor: flameTestReadout.hex }}
                          />
                          <span className="font-bold text-slate-900 dark:text-white">
                            {flameTestReadout.name}
                            {labMode !== 'exam' && activeTube?.salt?.flameColor && activeTube.salt.cation
                              ? ` (${activeTube.salt.cation})`
                              : ''}
                          </span>
                        </div>
                      )}

                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Use blue oxidizing flame for NH₄Cl sublimation ring, PbI₂ recrystallization, flame tests (Ba²⁺ Grassy Green, Sr²⁺ Crimson Red, Ca²⁺ Brick Red, Cu²⁺ Bluish Green), and boiling H₂SO₄ vapor tests.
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

              {/* -------- STATION PT: PIPETTE & BURETTE (EMPTY DEFAULTS + GRAVITY DRAIN + SETTINGS SPECS) -------- */}
              {station === 'PT' && hasPipetteOrBurette && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                    <div>
                      <h2 className="font-mono text-sm font-bold text-blue-700 dark:text-cyan-400 flex items-center gap-1.5">
                        <Pipette className="h-4 w-4" />
                        Pipette &amp; Burette Precision Setup
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {chemSpecs.pipetteCapacityMl} mL Pipette · {chemSpecs.buretteCapacityMl} mL Burette (LC {chemSpecs.buretteLeastCountMl} mL) · {chemSpecs.beakerCapacityMl} mL Beaker.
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
                          Pipette ({chemSpecs.pipetteCapacityMl} mL)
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
                          Burette ({chemSpecs.buretteCapacityMl} mL)
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setStation('WS')}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 font-mono text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Work Area
                      </button>
                    </div>
                  </div>

                  {/* PIPETTE WORKFLOW (EMPTY BY DEFAULT + GRAVITY DRAIN UNLESS HELD) */}
                  {ptTab === 'pipette' && inventory.some((i) => i.apparatusType === 'pipette') && (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4">
                      <div className="md:col-span-6 flex flex-col items-center justify-between py-2 relative">
                        <div className="font-mono text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mb-2 text-center">
                          Pipette Column: {pipetteDrawMl.toFixed(2)} / {chemSpecs.pipetteCapacityMl.toFixed(2)} mL{' '}
                          {pipetteHeld
                            ? '· HELD'
                            : !pipettePressActive && pipetteDrawMl > 0
                              ? '· DRAINING ↓'
                              : ''}
                        </div>

                        <div className="relative flex flex-col items-center z-10">
                          {pipetteHeld && (
                            <span className="mb-1 rounded bg-amber-500 px-2 py-0.5 font-mono text-[9px] font-bold text-white">
                              THUMB HOLD ON TOP
                            </span>
                          )}
                          {!pipettePressActive && !pipetteHeld && pipetteDrawMl > 0 && (
                            <span className="mb-1 rounded bg-sky-600 px-2 py-0.5 font-mono text-[9px] font-bold text-white animate-pulse">
                              Gravity Draining ↓ (Click HOLD to lock!)
                            </span>
                          )}
                          <div className="w-2.5 h-8 border-x-2 border-t-2 border-slate-700 dark:border-slate-300 bg-white/70 dark:bg-slate-900" />
                          <div className="relative w-12 h-28 rounded-xl border-2 border-slate-800 dark:border-slate-200 bg-slate-900/90 overflow-hidden flex items-center justify-center">
                            <div
                              style={{
                                height: `${Math.min(100, (pipetteDrawMl / Math.max(1, chemSpecs.pipetteCapacityMl)) * 100)}%`,
                              }}
                              className="absolute bottom-0 inset-x-0 bg-cyan-500/55 transition-all duration-150"
                            />
                            <div className="absolute top-2 inset-x-1 border-t border-dashed border-amber-300" />
                            <span className="relative z-10 font-mono text-xs font-extrabold text-white text-center leading-tight">
                              {chemSpecs.pipetteCapacityMl}
                              <br />
                              mL
                            </span>
                          </div>
                          <div className="w-2 h-16 border-x-2 border-slate-700 dark:border-slate-300 bg-cyan-400/25 -mb-5 z-10" />
                        </div>

                        <button
                          type="button"
                          onClick={() => setPipetteVesselMenuOpen((v) => !v)}
                          title="Click vessel below to place, remove, or swap Beaker / Conical Flask / Test Tube"
                          className="relative flex flex-col items-center justify-end w-36 h-24 rounded-lg border border-dashed border-slate-400 dark:border-slate-600 p-2 hover:border-blue-500 transition-colors"
                        >
                          {pipetteVessel.kind === 'none' ? (
                            <span className="font-mono text-[10px] text-slate-400 text-center">
                              No Vessel Placed
                              <br />
                              (Empty by Default)
                            </span>
                          ) : (
                            <div
                              className={`relative border-2 border-blue-700 dark:border-cyan-400 overflow-hidden ${
                                pipetteVessel.kind === 'conical_flask'
                                  ? 'w-20 h-16 rounded-b-xl [clip-path:polygon(30%_0%,70%_0%,100%_100%,0%_100%)]'
                                  : pipetteVessel.kind === 'test_tube'
                                    ? 'w-9 h-16 rounded-b-full'
                                    : 'w-20 h-16 rounded-b-md border-t-0'
                              } bg-white/40 dark:bg-slate-900/60`}
                            >
                              <div
                                style={{
                                  height: `${Math.min(
                                    92,
                                    (pipetteVessel.volumeMl /
                                      Math.max(
                                        10,
                                        pipetteVessel.kind === 'test_tube'
                                          ? chemSpecs.testTubeCapacityMl
                                          : chemSpecs.beakerCapacityMl
                                      )) *
                                      100
                                  )}%`,
                                }}
                                className="absolute bottom-0 inset-x-0 bg-amber-700/45 dark:bg-sky-500/45 transition-all duration-150"
                              />
                              <span className="relative z-10 flex h-full items-center justify-center font-mono text-[9px] font-bold text-slate-900 dark:text-white px-1 text-center">
                                {pipetteVessel.volumeMl.toFixed(2)} mL
                              </span>
                            </div>
                          )}
                        </button>
                        <div className="mt-1 font-mono text-[10px] text-slate-600 dark:text-slate-300 text-center">
                          {pipetteVessel.kind === 'none'
                            ? 'Click stand above to place vessel'
                            : `${
                                pipetteVessel.kind === 'conical_flask'
                                  ? 'Conical Flask'
                                  : pipetteVessel.kind === 'test_tube'
                                    ? 'Test Tube'
                                    : 'Beaker'
                              } · ${pipetteVessel.reagentLabel || 'Empty'}`}
                        </div>
                      </div>

                      <div className="md:col-span-6 flex flex-col justify-between space-y-3">
                        <div className="flex flex-wrap items-center gap-3">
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
                              {pipetteHeld ? 'Drain to vessel' : 'Lock meniscus'}
                            </span>
                          </button>
                        </div>

                        <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                          1. Hold <strong>Press</strong> to draw into the {chemSpecs.pipetteCapacityMl} mL pipette. Releasing without <strong>HOLD</strong> lets liquid drain back down slowly.<br />
                          2. Click <strong>HOLD</strong> to retain meniscus, swap vessel below if needed, then click <strong>RELEASE ↓</strong>.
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
                                  setPipetteVessel({ kind: 'test_tube', reagentId: '', reagentLabel: 'Empty Test Tube', volumeMl: 0, indicatorId: null, shaken: false });
                                  setPipetteVesselMenuOpen(false);
                                }}
                                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                Empty Test Tube
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPipetteVessel({
                                    kind: 'beaker',
                                    reagentId: 'dil_hcl',
                                    reagentLabel: `Dil. HCl (${Math.min(60, chemSpecs.beakerCapacityMl)} mL)`,
                                    volumeMl: Math.min(60, chemSpecs.beakerCapacityMl),
                                    indicatorId: null,
                                    shaken: false,
                                  });
                                  setPipetteVesselMenuOpen(false);
                                }}
                                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                Beaker w/ Dil. HCl
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPipetteVessel({
                                    kind: 'conical_flask',
                                    reagentId: 'dil_naoh',
                                    reagentLabel: 'Dil. NaOH (25 mL)',
                                    volumeMl: Math.min(25, chemSpecs.beakerCapacityMl),
                                    indicatorId: 'phenolphthalein',
                                    shaken: false,
                                  });
                                  setPipetteVesselMenuOpen(false);
                                }}
                                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                Flask w/ NaOH + Ind.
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
                              setBenchNotice(`Moved ${pipetteVessel.volumeMl.toFixed(2)} mL vessel under the ${chemSpecs.buretteCapacityMl} mL Burette.`);
                            }}
                            className="rounded-lg bg-blue-600 px-3 py-1.5 font-mono text-[11px] font-bold text-white hover:bg-blue-700"
                          >
                            Move Filled Vessel Under {chemSpecs.buretteCapacityMl} mL Burette →
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* BURETTE WORKFLOW (EMPTY BY DEFAULT + LEAST COUNT QUANTIZATION + CUSTOMIZABLE VESSEL) */}
                  {ptTab === 'burette' && inventory.some((i) => i.apparatusType === 'burette') && (() => {
                    const activeTitrationPreset =
                      TITRATION_PRESETS.find((p) => p.id === titrationPresetId) || TITRATION_PRESETS[0];
                    const flaskEval = evaluateTitrationFlaskState(
                      titrationPresetId,
                      buretteVessel.indicatorId,
                      buretteVolumeMl
                    );
                    const bCap = chemSpecs.buretteCapacityMl;
                    const lc = chemSpecs.buretteLeastCountMl;
                    const decimals = getChemLeastCountDecimals(lc);
                    const leftInBurette = Math.max(0, buretteFilledMl - buretteVolumeMl);
                    const fillPctBurette = bCap > 0 ? Math.max(0, Math.min(100, (leftInBurette / bCap) * 100)) : 0;

                    return (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2">
                        <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200">
                          Titration System:
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {TITRATION_PRESETS.map((preset) => (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => handleApplyTitrationPreset(preset.id)}
                              className={`rounded-lg px-2.5 py-1 font-mono text-[10px] font-bold border transition-colors ${
                                titrationPresetId === preset.id
                                  ? 'border-blue-600 bg-blue-600 text-white'
                                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              {labMode === 'exam'
                                ? preset.shortLabel.replace(/\s*\([^)]*\)/g, '')
                                : preset.shortLabel}
                            </button>
                          ))}
                        </div>
                      </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4">
                      {/* Left: Graduated Burette + Drop Stream + Receiving Vessel (Table Slot #1) */}
                      <div className="md:col-span-6 flex flex-col items-center justify-between py-1">
                        <div className="font-mono text-xs font-bold tabular-nums text-blue-700 dark:text-cyan-400 mb-2 text-center">
                          {buretteFilledMl <= 0
                            ? `Burette Empty (0.00 / ${bCap.toFixed(decimals)} mL · LC ${lc} mL)`
                            : `Delivered: ${buretteVolumeMl.toFixed(decimals)} mL · Left: ${leftInBurette.toFixed(decimals)} mL`}
                        </div>

                        <div className="relative flex flex-col items-center">
                          <div className="relative w-12 h-36 rounded-lg border-2 border-slate-800 dark:border-slate-200 bg-slate-900 overflow-hidden flex items-center justify-center">
                            <div
                              style={{ height: `${fillPctBurette}%` }}
                              className="absolute bottom-0 inset-x-0 bg-sky-500/60 transition-all duration-150"
                            />
                            {[20, 40, 60, 80].map((pct) => (
                              <div key={pct} style={{ top: `${pct}%` }} className="absolute left-0 w-2.5 border-t border-white/60" />
                            ))}
                            <span className="relative z-10 font-mono text-xs font-extrabold text-white text-center leading-tight">
                              {bCap}
                              <br />
                              mL
                            </span>
                          </div>
                          <div className="w-1.5 h-5 bg-slate-800 dark:bg-slate-200" />
                          <div className="h-5 flex flex-col items-center justify-center">
                            {buretteValveDeg > 0 && leftInBurette > 0 && (
                              <span className="h-2 w-2 rounded-full bg-sky-500 animate-ping" />
                            )}
                          </div>
                        </div>

                        {/* Clickable Table Slot #1 below Burette */}
                        <button
                          type="button"
                          onClick={() => setBuretteVesselMenuOpen((v) => !v)}
                          title="Click Table Slot #1 to remove, add, or swap Conical Flask / Beaker / Test Tube"
                          className={`relative flex flex-col items-center justify-end w-36 h-24 rounded-lg border border-dashed border-slate-400 dark:border-slate-600 p-2 hover:border-blue-500 transition-transform ${
                            ptShakeAnim ? 'animate-bounce' : ''
                          }`}
                        >
                          {buretteVessel.kind === 'none' ? (
                            <span className="font-mono text-[10px] text-slate-400 text-center">
                              Table Slot #1 Empty
                              <br />
                              (Click to place vessel)
                            </span>
                          ) : (
                            <div
                              className={`relative border-2 border-blue-700 dark:border-cyan-400 overflow-hidden ${
                                buretteVessel.kind === 'conical_flask'
                                  ? 'w-24 h-16 rounded-b-xl [clip-path:polygon(28%_0%,72%_0%,100%_100%,0%_100%)]'
                                  : buretteVessel.kind === 'test_tube'
                                    ? 'w-10 h-16 rounded-b-full'
                                    : 'w-24 h-16 rounded-b-md border-t-0'
                              } bg-white/40 dark:bg-slate-900/60`}
                            >
                              <div
                                style={{
                                  height: `${Math.min(
                                    92,
                                    (buretteVessel.volumeMl /
                                      Math.max(
                                        10,
                                        buretteVessel.kind === 'test_tube'
                                          ? chemSpecs.testTubeCapacityMl
                                          : chemSpecs.beakerCapacityMl
                                      )) *
                                      100
                                  )}%`,
                                  backgroundColor: flaskEval.liquidColor,
                                }}
                                className="absolute bottom-0 inset-x-0 transition-all duration-200"
                              />
                              <span className="relative z-10 flex h-full items-center justify-center font-mono text-[9px] font-bold text-slate-900 dark:text-white px-1 text-center">
                                {buretteVessel.volumeMl.toFixed(decimals)} mL
                              </span>
                            </div>
                          )}
                        </button>
                        <div className="mt-1 font-mono text-[10px] text-slate-600 dark:text-slate-300 text-center">
                          {buretteVessel.kind === 'none'
                            ? 'Click slot above to place flask/beaker/test tube'
                            : `${
                                buretteVessel.kind === 'conical_flask'
                                  ? 'Conical Flask'
                                  : buretteVessel.kind === 'test_tube'
                                    ? 'Test Tube'
                                    : 'Beaker'
                              } · ${
                                labMode === 'exam'
                                  ? `${buretteVessel.reagentLabel} (${
                                      buretteVessel.indicatorId === 'methyl_orange'
                                        ? 'Methyl Orange'
                                        : buretteVessel.indicatorId === 'phenolphthalein'
                                          ? 'Phenolphthalein'
                                          : 'No Indicator'
                                    })`
                                  : flaskEval.label
                              }`}
                        </div>
                      </div>

                      {/* Right Controls: Rotate Stopcock Flow + Shake + Fill + Inventory Swap */}
                      <div className="md:col-span-6 flex flex-col justify-between space-y-3">
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2.5">
                          <div className="flex items-center justify-between font-mono text-xs font-bold">
                            <span>Stopcock Flow (LC {lc} mL)</span>
                            <span className="tabular-nums text-blue-600 dark:text-cyan-400">
                              {buretteValveDeg === 0 ? 'Closed (0°)' : `Open ${buretteValveDeg}°`}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setBuretteValveDeg((d) => (d === 0 ? 30 : d < 60 ? 60 : d < 90 ? 90 : 0))}
                              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-slate-950 text-white border-2 border-cyan-500 shadow-sm hover:scale-105 transition-transform"
                              title="Click to step rotary stopcock angle"
                            >
                              <div
                                style={{ transform: `rotate(${buretteValveDeg}deg)` }}
                                className="w-8 h-2 rounded-full bg-cyan-400 transition-transform"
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
                                <span>Fast Flow</span>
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
                              setBuretteFilledMl(bCap);
                              setBuretteStopcockOpen(false);
                              setBenchNotice(`Filled ${bCap.toFixed(decimals)} mL Burette to zero mark (0.00 mL).`);
                            }}
                            className="rounded-xl border border-blue-600 bg-blue-600 py-2.5 font-mono text-xs font-extrabold text-white hover:bg-blue-700"
                          >
                            {buretteFilledMl <= 0 ? `Fill ${bCap} mL` : 'Refill / Zero 0.00'}
                          </button>
                        </div>

                        {buretteVesselMenuOpen && (
                          <div className="rounded-lg border border-blue-200 dark:border-cyan-800 bg-white dark:bg-slate-900 p-2.5 space-y-2">
                            <div className="font-mono text-[10px] font-bold">
                              Customize Table Slot #1 (Swap w/ Inventory):
                            </div>
                            <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                              <button
                                type="button"
                                onClick={() => handleCustomizeTableSlotVessel(1, 'none')}
                                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                Remove &amp; Return Vessel
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCustomizeTableSlotVessel(1, 'conical_flask', {
                                    reagentId: activeTitrationPreset.flaskAnalyteReagentId,
                                    reagentLabel: activeTitrationPreset.flaskAnalyteLabel,
                                    volumeMl: 20,
                                    indicatorId: activeTitrationPreset.defaultIndicator,
                                  })
                                }
                                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1 hover:bg-blue-50 dark:hover:bg-slate-800"
                              >
                                Conical Flask (Analyte)
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCustomizeTableSlotVessel(1, 'beaker')}
                                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1 hover:bg-blue-50 dark:hover:bg-slate-800"
                              >
                                Swap Beaker (Inventory)
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCustomizeTableSlotVessel(1, 'test_tube')}
                                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1 hover:bg-blue-50 dark:hover:bg-slate-800"
                              >
                                Place Test Tube
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                          Titrant: <strong>{activeTitrationPreset.buretteTitrantLabel}</strong>
                          {labMode !== 'exam' ? ` · ${activeTitrationPreset.formulaNote}` : ''}
                        </div>
                        {buretteStopcockOpen && (
                          <span className="text-[10px] font-mono text-amber-600">Calibrated {buretteReagentId} titrant ready</span>
                        )}
                      </div>
                    </div>
                    </div>
                    );
                  })()}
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
                      const inInv = isReagentInInventory('indicator', ind.id);
                      return (
                        <div
                          key={ind.id}
                          className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition-colors ${
                            active
                              ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/40'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSetIndicator(ind.id)}
                            className="flex flex-1 items-center gap-2.5 min-w-0 text-left"
                          >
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
                          </button>
                          <div className="flex flex-col gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleSetIndicator(ind.id)}
                              className="rounded bg-purple-600 px-2.5 py-1 text-[10px] font-bold text-white"
                            >
                              {active ? 'Remove' : '1 Drop'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleShelfReagentInInventory('indicator', ind.id)}
                              className={`rounded px-2 py-0.5 font-mono text-[9px] font-bold ${
                                inInv
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {inInv ? 'In Inv ✓' : '+ Inv'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ================= LOWER SECTION (ALWAYS VISIBLE IN WS): 2-TIER 5-SLOT TEST TUBE RACK ================= */}
              <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-3">
                {/* Status Banner + Pour Source & Fraction Selectors */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="text-slate-700 dark:text-slate-300 truncate max-w-[320px]">{benchNotice}</span>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <select
                      value={sourceChoiceForPour}
                      onChange={(e) => setSourceChoiceForPour(e.target.value)}
                      aria-label="Pour source"
                      className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[10px] font-semibold"
                    >
                      <option value="water">Wash H₂O</option>
                      {lhsTube && rhsTube && (
                        <option value="other_hand">
                          {activeHand === 'LHS' ? 'RHS' : 'LHS'} → {activeHand}
                        </option>
                      )}
                      {uprightSlots
                        .filter((s) => s.tube)
                        .map((s) => (
                          <option key={s.slotNo} value={`slot_${s.slotNo}`}>
                            Rack #{s.slotNo} ({s.tube?.salt?.label || 'Soln'})
                          </option>
                        ))}
                      {tableContainerSlots
                        .filter((ts) => ts.kind !== 'none' && ts.volumeMl > 0)
                        .map((ts) => (
                          <option key={ts.slotNo} value={`table_${ts.slotNo}`}>
                            Table #{ts.slotNo} ({ts.volumeMl.toFixed(1)} mL)
                          </option>
                        ))}
                    </select>
                    <select
                      value={pourBasis}
                      onChange={(e) => setPourBasis(e.target.value === 'capacity' ? 'capacity' : 'liquid')}
                      aria-label="Pour fraction basis"
                      className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold"
                    >
                      <option value="liquid">of Liquid</option>
                      <option value="capacity">of {chemSpecs.testTubeCapacityMl}mL Cap</option>
                    </select>
                    <select
                      value={String(pourFraction)}
                      onChange={(e) => setPourFraction(Number(e.target.value))}
                      aria-label="Pour fraction"
                      className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold"
                    >
                      <option value="0.25">1/4</option>
                      <option value="0.33">1/3</option>
                      <option value="0.5">1/2</option>
                      <option value="0.75">3/4</option>
                      <option value="1">1/1</option>
                    </select>
                  </div>
                </div>

                {/* TIER 1: 5 UPRIGHT SLOTS HOLDING REAGENTS / REACTIONS */}
                <div className="relative pt-2">
                  <div className="absolute left-2 right-2 top-8 h-1.5 rounded-full border border-slate-500 dark:border-slate-500 bg-slate-300 dark:bg-slate-700 pointer-events-none" />
                  <div className="relative z-10 grid grid-cols-5 gap-2 items-end">
                    {uprightSlots.map((slot) => {
                      const rx = slot.tube ? computeReaction(slot.tube, contribChemRules, rxOptions) : null;
                      const isUnknown = Boolean(
                        slot.tube?.salt &&
                          (slot.tube.salt.type === 'salt_sachet' ||
                            slot.tube.salt.type === 'acid_beaker' ||
                            slot.tube.salt.type === 'base_beaker')
                      );
                      const hideRackName = (labMode === 'exam' || labMode === 'practice') && isUnknown;
                      return (
                        <button
                          key={slot.slotNo}
                          type="button"
                          onClick={() => handlePickUprightSlot(slot.slotNo)}
                          title={
                            slot.tube
                              ? `Slot #${slot.slotNo}: ${hideRackName ? `Sample ${slot.tube.salt?.label}` : slot.tube.salt?.name || 'Solution'} — Click to pick into ${activeHand}`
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
          )}

          {/* ================= RIGHT COLUMN: 10-BUTTON ACTION MATRIX + AP VISUAL INVENTORY ================= */}
          {chemPairController.half !== 'left' && (
          <div className={`${chemPairController.half === 'right' ? 'lg:col-span-12' : 'lg:col-span-4 xl:col-span-4'} flex flex-col bg-slate-50/40 dark:bg-slate-950/40`}>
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
                  onClick={() => {
                    if (labMode === 'exam') {
                      setExamSubTab('paper');
                    } else {
                      setModalMode((m) => (m === 'question_paper' ? null : 'question_paper'));
                    }
                  }}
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

            {/* Bottom Right Lab Inventory Visual Panel (Max 9 slots, 3x3 Grid: Apparatus + Shelf Reagents) */}
            <div className="flex-1 p-3.5 flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-1.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-extrabold underline decoration-2 underline-offset-4 text-slate-900 dark:text-white">
                    Lab Inventory ({inventory.length}/{MAX_INVENTORY_SLOTS})
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setStation('SS')}
                    className="text-sky-600 dark:text-cyan-400 hover:underline"
                  >
                    + Reagent
                  </button>
                  <button
                    type="button"
                    onClick={() => setStation('TL')}
                    className="text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    + Apparatus
                  </button>
                </div>
              </div>

              {/* 3x3 SVG Grid */}
              <div className="grid grid-cols-3 gap-2 flex-1 items-center">
                {Array.from({ length: MAX_INVENTORY_SLOTS }, (_, idx) => {
                  const item = inventory[idx];
                  const isSel = item && selectedInventoryId === item.id;
                  if (!item) {
                    return (
                      <button
                        key={`ap-mini-empty-${idx}`}
                        type="button"
                        onClick={() => setStation('TL')}
                        className="flex h-20 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-slate-400 hover:border-blue-500"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span className="font-mono text-[9px]">Slot #{idx + 1}</span>
                      </button>
                    );
                  }
                  return (
                    <div
                      key={item.id}
                      onClick={() => handleUseInventoryItem(item, station !== 'WS' && item.kind === 'reagent')}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleUseInventoryItem(item, station !== 'WS' && item.kind === 'reagent');
                        }
                      }}
                      title={`${item.name} — Click to ${item.kind === 'reagent' ? 'use/position over active tube' : 'use'}`}
                      className={`group relative flex h-20 cursor-pointer flex-col items-center justify-between rounded-lg border p-1.5 transition-all ${
                        isSel
                          ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 ring-1 ring-blue-500/30'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-400'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleInventoryItem(item);
                        }}
                        title="Return from Inventory"
                        className="absolute right-0.5 top-0.5 rounded p-0.5 text-slate-400 opacity-0 group-hover:opacity-100 hover:text-rose-600 transition-opacity"
                      >
                        <X className="h-3 w-3" />
                      </button>
                      <ApparatusSvg
                        type={item.apparatusType}
                        kind={item.kind}
                        bottleColor={item.bottleColor}
                        className="h-10 w-9 text-slate-800 dark:text-slate-100 group-hover:scale-105 transition-transform"
                      />
                      <span className="font-mono text-[9px] font-bold text-slate-700 dark:text-slate-200 text-center leading-tight line-clamp-2">
                        {item.shortCode}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-2">
                <span>
                  {inventory.some((i) => i.kind === 'reagent')
                    ? 'Click any reagent or apparatus to use'
                    : hasPipetteOrBurette
                      ? 'Click Pipette or Burette to open setup'
                      : 'Take apparatus or shelf reagents'}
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
          )}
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
                onClick={() => {
                  const isUnknown = Boolean(
                    activeTube.salt &&
                      (activeTube.salt.type === 'salt_sachet' ||
                        activeTube.salt.type === 'acid_beaker' ||
                        activeTube.salt.type === 'base_beaker')
                  );
                  const sampleTitle =
                    (labMode === 'exam' || labMode === 'practice') && isUnknown
                      ? `Sample ${activeTube.salt?.label}`
                      : activeTube.salt?.name || 'Sample';
                  setNotebookText(
                    (prev) =>
                      `${prev.trimEnd()}\n[${activeHand}] ${sampleTitle}: ${activeReaction.observations.join(' ')}`
                  );
                }}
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

      {fullMarksPromptOpen && (
        <FullMarksSetupModal
          open={fullMarksPromptOpen}
          onCancel={() => setFullMarksPromptOpen(false)}
          onConfirm={handleConfirmExamSetup}
          defaultMarks={30}
          defaultDurationMin={180}
          labTitle="ISC Chemistry Practical"
        />
      )}

      {labMode === 'exam' && examConfig && (
        <ExamProctorOverlay
          active={labMode === 'exam' && Boolean(examConfig)}
          labName="Chemistry Practical"
          durationMinutes={examConfig.durationMin}
          onOpenCalculator={() => utilityTools.setCalcOpen(true)}
          onExitExam={() => handleSelectLabMode('learning')}
        />
      )}

      {/* ================= FLOATING RESIZABLE UTILITY POPUPS: CALCULATOR, STOPWATCH & TIMER ================= */}
      <WorkspaceUtilityPopups tools={utilityTools} scopeLabel="Chemistry Lab" />

      {labNotebookOpen && (
        <LabNotebookPanel
          modal
          labId="chemistry"
          userKey={userKey}
          supportsObservationArrow={false}
          onClose={() => setLabNotebookOpen(false)}
          onOpenInAsanPaper={() => setLabNotebookOpen(false)}
        />
      )}

      <ConfirmActionModal
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title || 'Confirm Delete'}
        message={pendingConfirm?.message || ''}
        confirmLabel={pendingConfirm?.confirmLabel || 'Delete'}
        danger
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          pendingConfirm?.action();
          setPendingConfirm(null);
        }}
      />
    </div>
  );
};
