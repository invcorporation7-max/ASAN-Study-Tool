import { ddMmYyyyToIso } from '../../lib/examLedgerSync';

export type ExamLedgerTab =
  | 'overview'
  | 'records'
  | 'calendar'
  | 'analytics'
  | 'planner'
  | 'clock'
  | 'vault';

export type TypeScope =
  | 'CHAPTER'
  | 'MODULE'
  | 'SUBJECT'
  | 'HALF_SYLLABUS'
  | 'FULL_SYLLABUS';

export type StatusPhase = 'UPCOMING' | 'MISSED' | 'DONE';
export type StatusMode = 'ONLINE' | 'OFFLINE' | 'SELF_ASSESSMENT';
export type AttachmentSlot = 'qp' | 'as' | 'cf' | 'ak';

export interface FileAttachmentRef {
  fileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  uploadedAt: string;
  source?: 'upload' | 'scan';
}

export interface MistakeConceptRef {
  chapter: string;
  concept: string;
  isCustom?: boolean;
}

export interface ExamRecord {
  id: string;
  name: string;
  class: string[];
  typeBoard: string;
  typeScope: TypeScope;
  type: string;
  code: string;
  subject: string[];
  date: string; // DD-MM-YYYY
  time: string; // HH:MM
  readingTime: number;
  writingTime: number;
  statusPhase: StatusPhase;
  statusMode: StatusMode;
  status: string;
  centre: string;
  fullMarks: number | null;
  marksScored: number | null;
  syllabus: string[];
  chapterWeightages?: Record<string, number>;
  mistakeChapters?: string[];
  mistakeConcepts?: MistakeConceptRef[];
  syllabusPackageId?: string;
  syllabusPackageLabel?: string;
  moduleName?: string;
  qp: FileAttachmentRef | null;
  as: FileAttachmentRef | null;
  cf: FileAttachmentRef | null;
  ak: FileAttachmentRef | null;
  reminderMinutesBefore: number | null;
  notes: string;
}

export interface StudySession {
  id: string;
  subject: string;
  classLevel: string;
  chapter: string;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  durationMinutes: number;
  dateIso: string; // YYYY-MM-DD
  notes: string;
}

export interface StudyLogEntry {
  dateIso: string;
  minutesStudied: number;
  sessions: number;
}

export interface SyllabusTarget {
  id: string;
  label: string;
  typeBoard: string;
  classes: string[];
  subjects: string[];
  targetDate: string; // DD-MM-YYYY
  minTargetScore: number;
  minStudyMinutesPerChapter: number;
  completedChapters: string[];
  createdAt: string;
}

export interface ExamPresetCombo {
  id: string;
  label: string;
  typeBoard: string;
  typeScope: TypeScope;
  classes: string[];
  subjects: string[];
  readingTime: number;
  writingTime: number;
  statusMode: StatusMode;
  centre?: string;
  fullMarks?: number | null;
  custom?: boolean;
}

export type SyllabusStandard =
  | 'DEFAULT'
  | 'JEE_MAIN'
  | 'JEE_ADV'
  | 'ISC'
  | 'CBSE'
  | 'CUSTOM';

export interface UserSyllabusPackage {
  id: string;
  label: string;
  standard: SyllabusStandard;
  classLevels: string[]; // e.g. ['11'], ['12'], or ['11', '12']
  isDefault?: boolean;
  /** Subject -> { moduleName: [chapter1, chapter2, ...] } */
  subjects: Record<string, Record<string, string[]>>;
}

export interface CustomOptionsState {
  customBoards: string[];
  customCentres: string[];
  customSubjects: string[];
  syllabusCatalog: Record<string, string[]>;
  customSyllabusPackages?: UserSyllabusPackage[];
  chapterWeightages?: Record<string, number>;
  customPresets: ExamPresetCombo[];
  syllabusTargets: SyllabusTarget[];
}

export const SYLLABUS_STANDARD_LABELS: Record<SyllabusStandard, string> = {
  DEFAULT: 'Default Package',
  JEE_MAIN: 'JEE Main std',
  JEE_ADV: 'JEE Adv std',
  ISC: 'ISC',
  CBSE: 'CBSE',
  CUSTOM: 'Custom User Syllabus',
};

export const BUILTIN_SYLLABUS_PACKAGES: UserSyllabusPackage[] = [
  {
    id: 'default-std-11-12',
    label: 'Default Standard (Class 11 & 12)',
    standard: 'DEFAULT',
    classLevels: ['11', '12'],
    isDefault: true,
    subjects: {
      Physics: {
        Mechanics: ['Kinematics', 'Laws of Motion', 'Work, Energy & Power', 'Rotational Motion'],
        'Thermal & Waves': ['Thermodynamics', 'Oscillations & Waves'],
        Electromagnetism: ['Electrostatics', 'Current Electricity', 'Magnetism & EMI'],
        'Optics & Modern': ['Ray Optics', 'Wave Optics', 'Modern Physics'],
      },
      Chemistry: {
        'Physical Chemistry': ['Mole Concept', 'Chemical Thermodynamics', 'Equilibrium', 'Electrochemistry'],
        'Inorganic Chemistry': ['Chemical Bonding', 'Coordination Compounds', 'p-Block Elements'],
        'Organic Chemistry': ['GOC & Hydrocarbons', 'Haloalkanes & Haloarenes', 'Aldehydes, Ketones & Acids'],
      },
      Mathematics: {
        Algebra: ['Complex Numbers', 'Quadratic Equations', 'Matrices & Determinants'],
        Trigonometry: ['Trigonometric Functions', 'Inverse Trigonometry'],
        Calculus: ['Limits & Derivatives', 'Continuity & Differentiability', 'Integrals', 'Differential Equations'],
        Geometry: ['Straight Lines & Circles', 'Conic Sections', 'Vectors & 3D Geometry'],
      },
    },
  },
  {
    id: 'isc-11',
    label: 'ISC 11',
    standard: 'ISC',
    classLevels: ['11'],
    subjects: {
      Mathematics: {
        Algebra: ['Sets & Functions', 'Complex Numbers', 'Quadratic Equations', 'Permutations & Combinations', 'Binomial Theorem', 'Sequences & Series'],
        Trigonometry: ['Trigonometric Functions', 'Trigonometric Equations', 'Properties of Triangles'],
        'Coordinate Geometry': ['Straight Lines', 'Circles', 'Conic Sections'],
        Calculus: ['Limits', 'Differentiation'],
        Statistics: ['Measures of Dispersion', 'Probability'],
      },
      Physics: {
        'Mechanics I': ['Physical World & Measurement', 'Kinematics', 'Laws of Motion'],
        'Mechanics II': ['Work, Power & Energy', 'System of Particles & Rotation', 'Gravitation'],
        'Properties & Heat': ['Elasticity & Fluids', 'Thermal Properties', 'Thermodynamics', 'Kinetic Theory'],
        'Oscillations & Waves': ['Simple Harmonic Motion', 'Waves'],
      },
      Chemistry: {
        'Physical Chemistry': ['Some Basic Concepts', 'Structure of Atom', 'Thermodynamics', 'Equilibrium'],
        'Inorganic Chemistry': ['Periodicity', 'Chemical Bonding', 'Redox Reactions'],
        'Organic Chemistry': ['Organic Principles & IUPAC', 'Hydrocarbons'],
      },
    },
  },
  {
    id: 'isc-12',
    label: 'ISC 12',
    standard: 'ISC',
    classLevels: ['12'],
    subjects: {
      Mathematics: {
        'Relations & Algebra': ['Relations & Functions', 'Inverse Trigonometry', 'Matrices', 'Determinants'],
        Calculus: ['Continuity & Differentiability', 'Applications of Derivatives', 'Integrals', 'Differential Equations'],
        'Vectors & 3D': ['Vectors', '3D Geometry', 'Linear Programming'],
        Probability: ['Conditional Probability', 'Bayes Theorem'],
      },
      Physics: {
        Electromagnetism: ['Electrostatics', 'Current Electricity', 'Moving Charges & Magnetism', 'EMI & AC'],
        Optics: ['Ray Optics', 'Wave Optics'],
        'Modern Physics': ['Dual Nature', 'Atoms & Nuclei', 'Semiconductors'],
      },
      Chemistry: {
        Physical: ['Solutions', 'Electrochemistry', 'Chemical Kinetics'],
        Inorganic: ['d & f Block Elements', 'Coordination Compounds'],
        Organic: ['Haloalkanes', 'Alcohols, Phenols & Ethers', 'Aldehydes & Ketones', 'Amines', 'Biomolecules'],
      },
    },
  },
  {
    id: 'isc-11-12',
    label: 'ISC 11 + 12 (Combo)',
    standard: 'ISC',
    classLevels: ['11', '12'],
    subjects: {
      Mathematics: {
        'Class 11 Algebra & Trig': ['Sets & Functions', 'Complex Numbers', 'Quadratic Equations', 'Trigonometric Functions'],
        'Class 11 Geometry': ['Straight Lines', 'Circles', 'Conic Sections'],
        'Class 12 Calculus': ['Continuity & Differentiability', 'Integrals', 'Differential Equations'],
        'Class 12 Vectors & Prob': ['Matrices & Determinants', 'Vectors & 3D Geometry', 'Probability'],
      },
    },
  },
  {
    id: 'cbse-11',
    label: 'CBSE 11',
    standard: 'CBSE',
    classLevels: ['11'],
    subjects: {
      Physics: {
        Mechanics: ['Units & Measurements', 'Motion in a Straight Line', 'Motion in a Plane', 'Laws of Motion', 'Work, Energy & Power'],
        'Bulk & Heat': ['Rotational Motion', 'Gravitation', 'Mechanical Properties', 'Thermodynamics'],
        Waves: ['Oscillations', 'Waves'],
      },
      Chemistry: {
        Physical: ['Some Basic Concepts', 'Structure of Atom', 'Thermodynamics', 'Equilibrium'],
        Inorganic: ['Classification of Elements', 'Chemical Bonding', 'Redox Reactions'],
        Organic: ['GOC', 'Hydrocarbons'],
      },
      Mathematics: {
        'Sets & Algebra': ['Sets', 'Relations & Functions', 'Complex Numbers', 'Permutations & Combinations', 'Binomial Theorem'],
        'Trig & Geometry': ['Trigonometric Functions', 'Straight Lines', 'Conic Sections', '3D Geometry Intro'],
        'Calculus & Stats': ['Limits & Derivatives', 'Statistics', 'Probability'],
      },
    },
  },
  {
    id: 'cbse-12',
    label: 'CBSE 12',
    standard: 'CBSE',
    classLevels: ['12'],
    subjects: {
      Physics: {
        Electrostatics: ['Electric Charges & Fields', 'Electrostatic Potential & Capacitance', 'Current Electricity'],
        Magnetism: ['Moving Charges & Magnetism', 'Magnetism & Matter', 'EMI', 'Alternating Current'],
        'Optics & Modern': ['EM Waves', 'Ray Optics', 'Wave Optics', 'Dual Nature', 'Atoms', 'Nuclei', 'Semiconductors'],
      },
      Chemistry: {
        Physical: ['Solutions', 'Electrochemistry', 'Chemical Kinetics'],
        Inorganic: ['d & f Block Elements', 'Coordination Compounds'],
        Organic: ['Haloalkanes & Haloarenes', 'Alcohols, Phenols & Ethers', 'Aldehydes, Ketones & Acids', 'Amines', 'Biomolecules'],
      },
      Mathematics: {
        Algebra: ['Relations & Functions', 'Inverse Trig', 'Matrices', 'Determinants'],
        Calculus: ['Continuity & Differentiability', 'Applications of Derivatives', 'Integrals', 'Applications of Integrals', 'Differential Equations'],
        Applied: ['Vector Algebra', '3D Geometry', 'Linear Programming', 'Probability'],
      },
    },
  },
  {
    id: 'cbse-11-12',
    label: 'CBSE 11 + 12 (Combo)',
    standard: 'CBSE',
    classLevels: ['11', '12'],
    subjects: {
      Physics: {
        'Class 11 Core': ['Kinematics', 'Laws of Motion', 'Work, Energy & Power', 'Rotational Motion', 'Thermodynamics', 'SHM & Waves'],
        'Class 12 Core': ['Electrostatics', 'Current Electricity', 'Magnetism & EMI', 'Optics', 'Modern Physics'],
      },
    },
  },
  {
    id: 'jee-main-11',
    label: 'JEE Main 11',
    standard: 'JEE_MAIN',
    classLevels: ['11'],
    subjects: {
      Physics: {
        'Mechanics A': ['Kinematics', 'NLM & Friction', 'Circular Motion', 'WPE'],
        'Mechanics B': ['COM & Collisions', 'Rotational Dynamics', 'Gravitation', 'SHM'],
        'Thermal & Fluids': ['Fluids', 'Elasticity', 'Thermodynamics', 'KTG', 'Waves'],
      },
      Chemistry: {
        Physical: ['Mole Concept', 'Atomic Structure', 'Thermodynamics', 'Chemical & Ionic Equilibrium'],
        Inorganic: ['Periodic Table', 'Chemical Bonding', 'Redox'],
        Organic: ['IUPAC & Isomerism', 'GOC', 'Hydrocarbons'],
      },
      Mathematics: {
        Algebra: ['Quadratic Equations', 'Sequence & Series', 'Binomial Theorem', 'P&C', 'Complex Numbers'],
        'Trig & Coordinate': ['Trigonometry', 'Straight Lines', 'Circles', 'Conic Sections'],
      },
    },
  },
  {
    id: 'jee-main-12',
    label: 'JEE Main 12',
    standard: 'JEE_MAIN',
    classLevels: ['12'],
    subjects: {
      Physics: {
        EM: ['Electrostatics', 'Capacitance', 'Current Electricity', 'Magnetism', 'EMI', 'AC'],
        OpticsModern: ['Ray Optics', 'Wave Optics', 'Modern Physics', 'Semiconductors'],
      },
      Chemistry: {
        Physical: ['Solutions', 'Electrochemistry', 'Chemical Kinetics'],
        Inorganic: ['d & f Block', 'Coordination Compounds', 'Salt Analysis'],
        Organic: ['Haloalkanes', 'Alcohols & Phenols', 'Carbonyl Compounds', 'Amines', 'Biomolecules'],
      },
      Mathematics: {
        Calculus: ['Functions', 'Limits & Continuity', 'Differentiability', 'AOD', 'Indefinite & Definite Integration', 'Differential Equations'],
        AlgebraGeom: ['Matrices & Determinants', 'Vectors & 3D', 'Probability', 'Statistics'],
      },
    },
  },
  {
    id: 'jee-main-11-12',
    label: 'JEE Main 11 + 12 (Combo)',
    standard: 'JEE_MAIN',
    classLevels: ['11', '12'],
    subjects: {
      Physics: {
        'Class 11 Mechanics & Thermal': ['Kinematics', 'NLM', 'WPE', 'Rotation', 'Thermodynamics', 'SHM & Waves'],
        'Class 12 EM, Optics & Modern': ['Electrostatics', 'Current Electricity', 'Magnetism & EMI', 'Optics', 'Modern Physics'],
      },
      Chemistry: {
        Physical: ['Mole Concept', 'Thermodynamics', 'Equilibrium', 'Electrochemistry', 'Kinetics'],
        Inorganic: ['Chemical Bonding', 'Coordination Compounds', 'd & f Block', 'p-Block'],
        Organic: ['GOC', 'Hydrocarbons', 'Carbonyls', 'Amines', 'Biomolecules'],
      },
      Mathematics: {
        Algebra: ['Quadratic', 'Sequence & Series', 'Matrices', 'Determinants', 'P&C', 'Binomial'],
        'Coordinate & Vectors': ['Straight Lines', 'Circles', 'Conics', 'Vectors & 3D'],
        Calculus: ['Limits', 'Differentiation', 'Integration', 'Differential Equations'],
      },
    },
  },
  {
    id: 'jee-adv-11',
    label: 'JEE ADV 11',
    standard: 'JEE_ADV',
    classLevels: ['11'],
    subjects: {
      Physics: {
        'Adv Mechanics': ['Relative & Constrained Motion', 'Variable Mass & COM', 'Rigid Body Rotation', 'Gravitation'],
        'Adv Fluids & Heat': ['Fluid Dynamics', 'Multi-Stage Thermodynamics', 'Heat Transfer', 'Wave Superposition'],
      },
      Chemistry: {
        'Adv Physical': ['Stoichiometry', 'Quantum Model', 'Ionic Equilibrium', 'Real Gases'],
        'Adv Organic': ['Stereochemistry', 'Reaction Mechanisms', 'Advanced Hydrocarbons'],
      },
      Mathematics: {
        'Adv Algebra': ['Complex Geometry', 'Theory of Equations', 'Advanced P&C & Multinomial'],
        'Adv Coordinate': ['Family of Lines & Circles', 'Tangent & Normal Properties of Conics'],
      },
    },
  },
  {
    id: 'jee-adv-12',
    label: 'JEE ADV 12',
    standard: 'JEE_ADV',
    classLevels: ['12'],
    subjects: {
      Physics: {
        'Adv Electromagnetism': ['Gauss & Conductors', 'RC Circuits', 'Induced Electric Fields', 'LC Oscillations'],
        'Adv Optics & Modern': ['Prism & Aberration', 'Interference', 'Photoelectric & Nuclear'],
      },
      Chemistry: {
        'Adv Inorganic': ['Coordination Isomerism & CFT', 'Qualitative Salt Analysis', 'Metallurgy'],
        'Adv Organic': ['Carbonyl Condensations', 'Aromaticity & Named Reactions', 'Biomolecules'],
      },
      Mathematics: {
        'Adv Calculus': ['Functional Equations', 'Leibniz & Reduction Integrals', 'Area & Diff Eqns'],
        'Adv Vectors & 3D': ['Vector Triple Products', 'Skew Lines & Planes', 'Conditional Probability'],
      },
    },
  },
  {
    id: 'jee-adv-11-12',
    label: 'JEE ADV 11 + 12 (Combo)',
    standard: 'JEE_ADV',
    classLevels: ['11', '12'],
    subjects: {
      Physics: {
        'Mechanics & Fluids': ['Constrained Motion', 'Rotation', 'Fluids', 'SHM & Waves'],
        'Thermal & EM': ['Thermodynamics', 'Conductors & Dielectrics', 'EMI & Circuits'],
        'Optics & Modern': ['Geometric & Wave Optics', 'Nuclear & Quantum'],
      },
      Mathematics: {
        Algebra: ['Complex Numbers', 'Matrices', 'Quadratic & Series', 'Probability'],
        Coordinate: ['Lines', 'Circles', 'Parabola/Ellipse/Hyperbola', 'Vectors & 3D'],
        Calculus: ['Limits & Differentiability', 'AOD', 'Definite Integrals', 'Diff Equations'],
      },
    },
  },
];

export function getAllSyllabusPackages(custom?: UserSyllabusPackage[]): UserSyllabusPackage[] {
  return [...BUILTIN_SYLLABUS_PACKAGES, ...(custom || [])];
}

export function getModulesForPackageAndSubjects(
  pkg: UserSyllabusPackage | undefined,
  subjects: string[]
): { moduleName: string; subject: string; chapters: string[] }[] {
  if (!pkg) return [];
  const out: { moduleName: string; subject: string; chapters: string[] }[] = [];
  const keys = subjects.length > 0 ? subjects : Object.keys(pkg.subjects);
  for (const subj of keys) {
    const subjModules = pkg.subjects[subj];
    if (!subjModules) continue;
    for (const [modName, chs] of Object.entries(subjModules)) {
      out.push({ moduleName: modName, subject: subj, chapters: chs });
    }
  }
  return out;
}

export function getFullChaptersForPackageAndSubjects(
  pkg: UserSyllabusPackage | undefined,
  subjects: string[]
): string[] {
  if (!pkg) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  const keys = subjects.length > 0 ? subjects : Object.keys(pkg.subjects);
  for (const subj of keys) {
    const subjModules = pkg.subjects[subj];
    if (!subjModules) continue;
    for (const chs of Object.values(subjModules)) {
      for (const ch of chs) {
        const clean = ch.trim();
        if (clean && !seen.has(clean)) {
          seen.add(clean);
          out.push(clean);
        }
      }
    }
  }
  return out;
}

export interface OverviewWidgetConfig {
  id:
    | 'priority'
    | 'upcoming'
    | 'performance'
    | 'weak-topics'
    | 'streaks'
    | 'pending-papers'
    | 'vault-recent';
  label: string;
  visible: boolean;
}

export const DEFAULT_OVERVIEW_WIDGETS: OverviewWidgetConfig[] = [
  { id: 'priority', label: 'Chapter Priority Hierarchy', visible: true },
  { id: 'upcoming', label: 'Upcoming Exam Countdowns', visible: true },
  { id: 'performance', label: 'Performance Over Time', visible: true },
  { id: 'weak-topics', label: 'Weak Topics Radar', visible: true },
  { id: 'streaks', label: 'Study Streaks & 12-Week Consistency', visible: true },
  { id: 'pending-papers', label: 'Pending Marks & Papers', visible: true },
  { id: 'vault-recent', label: 'Offline Study Vault', visible: true },
];

export const BUILTIN_BOARDS = [
  'ICSE(SUBJECTIVE)',
  'ISC(SUBJECTIVE)',
  'CBSE(SUBJECTIVE)',
  'JEE Main(OBJECTIVE)',
  'JEE Advanced(OBJECTIVE)',
  'NEET UG(OBJECTIVE)',
  'ISC(PRACTICAL)',
  'CBSE(PRACTICAL)',
];

export const TYPE_SCOPES: { id: TypeScope; label: string }[] = [
  { id: 'CHAPTER', label: 'Chapter' },
  { id: 'MODULE', label: 'Module' },
  { id: 'SUBJECT', label: 'Subject' },
  { id: 'HALF_SYLLABUS', label: 'Half Syllabus' },
  { id: 'FULL_SYLLABUS', label: 'Full Syllabus' },
];

export const ALL_CLASSES = ['3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

export const BUILTIN_SUBJECTS = [
  'Physics',
  'Chemistry',
  'Mathematics',
  'Biology',
  'English',
  'Computer Science',
  'Economics',
  'History',
  'Geography',
  'Science',
  'Social Studies',
];

export const BUILTIN_CENTRES = [
  'Home Study Desk',
  'School Examination Hall',
  'Allen / FIITJEE CBT Lab',
  'NTA Test Centre',
  'Online Proctored Portal',
  'Coaching Classroom B2',
];

export const REMINDER_OPTIONS: { value: number | null; label: string }[] = [
  { value: null, label: 'No Reminder' },
  { value: 15, label: '15 minutes before' },
  { value: 60, label: '1 hour before' },
  { value: 360, label: '6 hours before' },
  { value: 1440, label: '1 day before' },
  { value: 4320, label: '3 days before' },
];

export const SLOT_META: Record<
  AttachmentSlot,
  { short: 'QP' | 'AS' | 'CF' | 'AK'; label: string; token: string }
> = {
  qp: { short: 'QP', label: 'Question Paper', token: 'Question_Paper' },
  as: { short: 'AS', label: 'Answer Sheet', token: 'Answer_Sheet' },
  cf: { short: 'CF', label: 'Corrections File', token: 'Corrections_File' },
  ak: { short: 'AK', label: 'Answer Key', token: 'Answer_Key' },
};

export const BUILTIN_EXAM_PRESETS: ExamPresetCombo[] = [
  {
    id: 'jee-main-cbt',
    label: 'JEE Main PCM CBT',
    typeBoard: 'JEE Main(OBJECTIVE)',
    typeScope: 'FULL_SYLLABUS',
    classes: ['11', '12'],
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
    readingTime: 10,
    writingTime: 180,
    statusMode: 'ONLINE',
    centre: 'NTA Test Centre',
    fullMarks: 300,
  },
  {
    id: 'jee-adv-pcm',
    label: 'JEE Adv PCM Paper',
    typeBoard: 'JEE Advanced(OBJECTIVE)',
    typeScope: 'FULL_SYLLABUS',
    classes: ['11', '12'],
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
    readingTime: 15,
    writingTime: 180,
    statusMode: 'ONLINE',
    centre: 'Allen / FIITJEE CBT Lab',
    fullMarks: 180,
  },
  {
    id: 'neet-pcb',
    label: 'NEET UG PCB Full',
    typeBoard: 'NEET UG(OBJECTIVE)',
    typeScope: 'FULL_SYLLABUS',
    classes: ['11', '12'],
    subjects: ['Physics', 'Chemistry', 'Biology'],
    readingTime: 15,
    writingTime: 200,
    statusMode: 'OFFLINE',
    centre: 'NTA Test Centre',
    fullMarks: 720,
  },
  {
    id: 'isc-subj',
    label: 'ISC Cl 11-12 Subj',
    typeBoard: 'ISC(SUBJECTIVE)',
    typeScope: 'MODULE',
    classes: ['11'],
    subjects: ['Physics'],
    readingTime: 15,
    writingTime: 180,
    statusMode: 'OFFLINE',
    centre: 'School Examination Hall',
    fullMarks: 70,
  },
  {
    id: 'cbse-board',
    label: 'CBSE Full Board',
    typeBoard: 'CBSE(SUBJECTIVE)',
    typeScope: 'FULL_SYLLABUS',
    classes: ['12'],
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
    readingTime: 15,
    writingTime: 180,
    statusMode: 'OFFLINE',
    centre: 'School Examination Hall',
    fullMarks: 80,
  },
  {
    id: 'icse-sci',
    label: 'ICSE Cl 10 Science',
    typeBoard: 'ICSE(SUBJECTIVE)',
    typeScope: 'HALF_SYLLABUS',
    classes: ['10'],
    subjects: ['Physics', 'Chemistry', 'Biology'],
    readingTime: 15,
    writingTime: 120,
    statusMode: 'OFFLINE',
    centre: 'School Examination Hall',
    fullMarks: 80,
  },
  {
    id: 'lab-practical',
    label: 'Lab Practical',
    typeBoard: 'ISC(PRACTICAL)',
    typeScope: 'SUBJECT',
    classes: ['11', '12'],
    subjects: ['Physics'],
    readingTime: 15,
    writingTime: 180,
    statusMode: 'OFFLINE',
    centre: 'School Examination Hall',
    fullMarks: 30,
  },
  {
    id: 'sprint-drill',
    label: '1h Self Chapter Drill',
    typeBoard: 'JEE Main(OBJECTIVE)',
    typeScope: 'CHAPTER',
    classes: ['11'],
    subjects: ['Physics'],
    readingTime: 5,
    writingTime: 55,
    statusMode: 'SELF_ASSESSMENT',
    centre: 'Home Study Desk',
    fullMarks: 100,
  },
];

export const INITIAL_SYLLABUS_CATALOG: Record<string, string[]> = {
  'Physics::11': [
    'Units & Dimensions',
    'Kinematics',
    'Kinematics 1D & 2D',
    'Laws of Motion',
    'Work, Energy & Power',
    'Rotational Motion',
    'Gravitation',
    'Properties of Matter',
    'Thermodynamics',
    'Kinetic Theory of Gases',
    'Oscillations & Waves',
    'Oscillations',
    'Waves',
  ],
  'Physics::12': [
    'Electrostatics & Capacitance',
    'Current Electricity',
    'Moving Charges & Magnetism',
    'Electromagnetic Induction & AC',
    'Ray & Wave Optics',
    'Dual Nature & Atoms',
    'Semiconductor Electronics',
  ],
  'Chemistry::11': [
    'Mole Concept & Stoichiometry',
    'Atomic Structure',
    'Chemical Bonding & VSEPR',
    'Chemical Bonding',
    'Chemical Thermodynamics',
    'Thermodynamics',
    'Equilibrium (Chemical & Ionic)',
    'Equilibrium',
    'Redox Reactions',
    'GOC & Isomerism',
    'GOC',
    'Hydrocarbons',
  ],
  'Chemistry::12': [
    'Solutions & Colligative Properties',
    'Electrochemistry',
    'Chemical Kinetics',
    'd & f Block Elements',
    'Coordination Compounds',
    'Haloalkanes & Alcohols',
    'Aldehydes, Ketones & Acids',
    'Biomolecules',
  ],
  'Mathematics::11': [
    'Sets, Relations & Functions',
    'Trigonometric Functions',
    'Complex Numbers',
    'Quadratic Equations',
    'Complex Numbers & Quadratics',
    'Permutations & Combinations',
    'Binomial Theorem',
    'Sequences & Series',
    'Binomial Theorem & Sequences',
    'Straight Lines',
    'Circles',
    'Straight Lines & Circles',
    'Conic Sections (Parabola/Ellipse)',
    'Conic Sections (Parabola/Ellipse/Hyperbola)',
    'Parabola',
    'Ellipse',
    'Hyperbola',
    'Limits & Derivatives',
    'Limits',
    'Derivatives',
  ],
  'Mathematics::12': [
    'Matrices & Determinants',
    'Continuity & Differentiability',
    'Applications of Derivatives',
    'Indefinite & Definite Integration',
    'Differential Equations',
    'Vectors & 3D Geometry',
    'Probability & Bayes Theorem',
  ],
  'Biology::11': [
    'Biological Classification',
    'Cell Cycle & Division',
    'Biomolecules',
    'Plant Physiology & Photosynthesis',
    'Human Digestion & Breathing',
    'Body Fluids & Circulation',
  ],
  'Biology::12': [
    'Molecular Basis of Inheritance',
    'Principles of Inheritance',
    'Biotechnology Principles',
    'Human Reproduction',
    'Organisms & Populations',
  ],
  'Computer Science::11': [
    'Number Systems & Boolean Logic',
    'Propositional Calculus',
    'Java OOP & Classes',
    'Strings & Recursion',
    'Arrays & Searching/Sorting',
  ],
  'Computer Science::12': [
    'Boolean Algebra & K-Maps',
    'Inheritance & Interfaces',
    'Stacks, Queues & Linked Lists',
    'Binary Trees & Complexity',
  ],
  'Physics::10': ['Force, Work & Machines', 'Refraction & Lenses', 'Calorimetry', 'Current & Household Circuits'],
  'Chemistry::10': ['Periodic Properties', 'Chemical Bonding', 'Acids, Bases & Salts', 'Mole Concept', 'Organic Chemistry'],
  'Mathematics::10': ['Quadratic Equations', 'Arithmetic Progression', 'Circles & Tangents', 'Trigonometric Identities', 'Mensuration'],
  'Science::9': ['Motion & Gravitation', 'Atoms & Molecules', 'Cell Biology'],
  'Science::8': ['Force & Pressure', 'Light & Sound', 'Metals & Non-Metals'],
  'Mathematics::9': ['Number Systems', 'Polynomials', 'Triangles & Congruence'],
  'Mathematics::7': ['Integers & Fractions', 'Simple Equations', 'Lines & Angles'],
  'Science::6': ['Separation of Substances', 'Electricity & Circuits', 'Magnets'],
  'Mathematics::5': ['Factors & Multiples', 'Fractions & Decimals', 'Area & Perimeter'],
  'Mathematics::3': ['Place Value', 'Multiplication & Division', 'Time & Money'],
};

export function getFilteredChapters(
  subjects: string[],
  classes: string[],
  catalog: Record<string, string[]>,
  boardOrExam?: string,
  contribSyllabusPacks?: Array<{
    boardOrExam: string;
    subject: string;
    classLevel: string;
    chapters: string[];
    entryKind?: 'chapters' | 'subject-list' | 'chapter-concepts';
    mode?: 'replace' | 'append';
  }>
): { chapter: string; subject: string; classLevel: string }[] {
  const out: { chapter: string; subject: string; classLevel: string }[] = [];
  const seen = new Set<string>();
  const normBoard = (raw: string) => {
    const s = (raw || '').trim().toLowerCase();
    if (!s) return 'general';
    if (s.includes('jee') && s.includes('adv')) return 'jee_advanced';
    if (s.includes('jee')) return 'jee_main';
    if (s.includes('neet')) return 'neet_ug';
    if (s.includes('isc') && s.includes('pract')) return 'isc_practical';
    if (s.includes('cbse') && s.includes('pract')) return 'cbse_practical';
    if (s.includes('isc')) return 'isc';
    if (s.includes('icse')) return 'icse';
    if (s.includes('cbse')) return 'cbse';
    return s.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  };
  const targetBoardKey = boardOrExam ? normBoard(boardOrExam) : '';

  for (const subj of subjects) {
    for (const cls of classes) {
      let baseList = [...(catalog[`${subj}::${cls}`] || [])];
      if (targetBoardKey && Array.isArray(contribSyllabusPacks) && contribSyllabusPacks.length > 0) {
        const chapterPacks = contribSyllabusPacks.filter(
          (p) =>
            p.entryKind !== 'subject-list' &&
            p.entryKind !== 'chapter-concepts' &&
            p.subject.trim().toLowerCase() === subj.trim().toLowerCase() &&
            (p.classLevel.trim() === cls.trim() || p.classLevel.trim().toLowerCase() === 'all')
        );
        const exactBoardReplace = chapterPacks.find(
          (p) => p.mode !== 'append' && normBoard(p.boardOrExam) === targetBoardKey
        );
        if (exactBoardReplace) {
          baseList = [...exactBoardReplace.chapters];
        } else {
          const genericReplace = chapterPacks.find(
            (p) =>
              p.mode !== 'append' &&
              (normBoard(p.boardOrExam) === 'general' ||
                normBoard(p.boardOrExam).includes(targetBoardKey) ||
                targetBoardKey.includes(normBoard(p.boardOrExam)))
          );
          if (genericReplace) {
            baseList = [...genericReplace.chapters];
          }
        }
        const appendMatches = chapterPacks.filter(
          (p) =>
            p.mode === 'append' &&
            (normBoard(p.boardOrExam) === targetBoardKey || normBoard(p.boardOrExam) === 'general')
        );
        const existingSet = new Set(baseList.map((c) => c.trim().toLowerCase()));
        for (const ap of appendMatches) {
          for (const ch of ap.chapters) {
            const clean = ch.trim();
            if (clean && !existingSet.has(clean.toLowerCase())) {
              existingSet.add(clean.toLowerCase());
              baseList.push(clean);
            }
          }
        }
      }

      for (const ch of baseList) {
        const key = `${subj}::${cls}::${ch}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push({ chapter: ch, subject: subj, classLevel: cls });
        }
      }
    }
  }
  return out;
}

export function formatOffsetDate(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export function formatOffsetIso(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

export function daysUntilExam(ddMmYyyy: string): number {
  const iso = ddMmYyyyToIso(ddMmYyyy);
  if (!iso) return 999;
  const target = new Date(`${iso}T00:00:00`).getTime();
  const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00`).getTime();
  return Math.round((target - today) / 86400000);
}

export function parseExamDateTimeMs(ddMmYyyy: string, hhMm: string): number {
  const iso = ddMmYyyyToIso(ddMmYyyy);
  if (!iso) return Number.NaN;
  const cleanTime = /^\d{2}:\d{2}$/.test(hhMm) ? hhMm : '09:00';
  return new Date(`${iso}T${cleanTime}:00`).getTime();
}

export function createDefaultSyllabusTargets(): SyllabusTarget[] {
  return [];
}

export function createSeedExams(): ExamRecord[] {
  return [];
}

export function createSeedStudySessions(): StudySession[] {
  return [];
}

export function createSeedStudyLogs(): StudyLogEntry[] {
  return [];
}

export interface PriorityChapterItem {
  key: string;
  chapter: string;
  subject: string;
  classLevel: string;
  avgScore: number | null;
  latestScore: number | null;
  testsTaken: number;
  upcomingTests: number;
  nearestUpcomingDays: number | null;
  minutesStudied: number;
  targetMinutes: number;
  priorityScore: number;
  tier: 'Critical Now' | 'High Priority' | 'Build Depth' | 'Maintain';
  driverReason: string;
  manuallyCompleted: boolean;
  autoMastered: boolean;
  isCompleted: boolean;
  weightagePct?: number;
  mistakeCount?: number;
  mistakeConcepts?: string[];
  breakdown: {
    marksGap: number;
    upcomingUrgency: number;
    studyDeficit: number;
    testCoverage: number;
    deadlinePressure: number;
    completionAdj: number;
  };
  coveringExams: ExamRecord[];
  sessions: StudySession[];
}

export function computePriorityHierarchy(params: {
  exams: ExamRecord[];
  sessions: StudySession[];
  catalog: Record<string, string[]>;
  activeTarget: SyllabusTarget | null;
  chapterWeightages?: Record<string, number>;
}): PriorityChapterItem[] {
  const { exams, sessions, catalog, activeTarget, chapterWeightages = {} } = params;
  const targetGoal = activeTarget?.minTargetScore ?? 80;
  const targetMins = activeTarget?.minStudyMinutesPerChapter ?? 120;
  const deadlineDays = activeTarget ? Math.max(0, daysUntilExam(activeTarget.targetDate)) : 90;
  const completedSet = new Set(activeTarget?.completedChapters || []);

  // Build chapter universe filtered by active target (or all catalog chapters if null)
  const chapterMap = new Map<string, { chapter: string; subject: string; classLevel: string }>();
  for (const [k, list] of Object.entries(catalog)) {
    const [subject, classLevel] = k.split('::');
    if (!subject || !classLevel) continue;
    if (activeTarget) {
      if (activeTarget.subjects.length && !activeTarget.subjects.includes(subject)) continue;
      if (activeTarget.classes.length && !activeTarget.classes.includes(classLevel)) continue;
    }
    for (const chapter of list) {
      chapterMap.set(`${subject}::${classLevel}::${chapter}`, { chapter, subject, classLevel });
    }
  }
  // Ensure any exam syllabus chapters are included if matching target
  for (const ex of exams) {
    for (const ch of ex.syllabus || []) {
      const subj = ex.subject[0] || 'General';
      const cls = ex.class[0] || '11';
      if (activeTarget) {
        if (activeTarget.subjects.length && !ex.subject.some((s) => activeTarget.subjects.includes(s))) continue;
        if (activeTarget.classes.length && !ex.class.some((c) => activeTarget.classes.includes(c))) continue;
      }
      const existing = Array.from(chapterMap.values()).find((v) => v.chapter === ch);
      if (!existing) {
        chapterMap.set(`${subj}::${cls}::${ch}`, { chapter: ch, subject: subj, classLevel: cls });
      }
    }
  }

  const results: PriorityChapterItem[] = [];
  for (const [key, info] of chapterMap.entries()) {
    const coveringExams = exams.filter((ex) => {
      const direct = (ex.syllabus || []).includes(info.chapter);
      const fullMatch =
        ex.typeScope === 'FULL_SYLLABUS' &&
        ex.subject.includes(info.subject) &&
        ex.class.includes(info.classLevel);
      return direct || fullMatch;
    });

    const graded = coveringExams
      .filter((ex) => ex.statusPhase === 'DONE' && ex.fullMarks && ex.marksScored !== null)
      .sort((a, b) => parseExamDateTimeMs(a.date, a.time) - parseExamDateTimeMs(b.date, b.time));

    const pcts = graded.map((ex) => ((ex.marksScored || 0) / (ex.fullMarks || 1)) * 100);
    const avgScore = pcts.length ? pcts.reduce((a, b) => a + b, 0) / pcts.length : null;
    const latestScore = pcts.length ? pcts[pcts.length - 1] : null;

    const upcoming = coveringExams.filter((ex) => ex.statusPhase === 'UPCOMING');
    const upcomingDaysList = upcoming.map((ex) => daysUntilExam(ex.date)).filter((d) => d >= -1);
    const nearestUpcomingDays = upcomingDaysList.length ? Math.min(...upcomingDaysList) : null;

    const chSessions = sessions.filter((s) => s.chapter === info.chapter && s.subject === info.subject);
    const minutesStudied = chSessions.reduce((sum, s) => sum + (s.durationMinutes || 0), 0);

    // 1) Marks & Mastery Gap (0-35)
    let marksGap = 16;
    if (avgScore !== null && latestScore !== null) {
      const blended = avgScore * 0.65 + latestScore * 0.35;
      marksGap = Math.max(0, Math.min(35, Math.round(((targetGoal - blended) / Math.max(20, targetGoal)) * 35)));
    }

    // 2) Upcoming Tests Urgency (0-30)
    let upcomingUrgency = 0;
    if (nearestUpcomingDays !== null) {
      const base =
        nearestUpcomingDays <= 3
          ? 24
          : nearestUpcomingDays <= 7
            ? 20
            : nearestUpcomingDays <= 14
              ? 14
              : nearestUpcomingDays <= 30
                ? 8
                : 4;
      const multiBonus = Math.min(6, Math.max(0, upcoming.length - 1) * 3);
      upcomingUrgency = Math.min(30, base + multiBonus);
    }

    // 3) Time Studied Deficit (0-20)
    const timeRatio = Math.min(1, minutesStudied / Math.max(30, targetMins));
    let studyDeficit = Math.round((1 - timeRatio) * 20);
    if (minutesStudied >= targetMins && avgScore !== null && avgScore < 70) {
      studyDeficit = Math.max(studyDeficit, 10); // needs timed drills
    }

    // 4) Tests Taken Coverage (0-10)
    const testCoverage =
      graded.length === 0 ? 10 : graded.length === 1 ? 6 : graded.length === 2 ? 3 : 1;

    // 5) Target Deadline Pressure (0-15)
    const deadlinePressure =
      deadlineDays <= 14 ? 15 : deadlineDays <= 30 ? 11 : deadlineDays <= 60 ? 8 : deadlineDays <= 120 ? 5 : 2;

    // 6) Completion Adjustment
    const manuallyCompleted = completedSet.has(info.chapter);
    const autoMastered = avgScore !== null && avgScore >= targetGoal && minutesStudied >= targetMins;
    const isCompleted = manuallyCompleted || autoMastered;
    let completionAdj = 0;
    if (isCompleted) {
      completionAdj = nearestUpcomingDays !== null && nearestUpcomingDays <= 7 ? -14 : -36;
    }

    // 7) Chapter Weightage & Mistake History signals
    const chNorm = info.chapter.trim().toLowerCase();
    let examWeightSum = 0;
    let examWeightCnt = 0;
    let mistakeCount = 0;
    const mistakeConceptSet = new Set<string>();
    for (const ex of exams) {
      const exW = ex.chapterWeightages?.[info.chapter];
      if (typeof exW === 'number' && Number.isFinite(exW) && exW > 0) {
        examWeightSum += exW;
        examWeightCnt += 1;
      }
      if ((ex.mistakeChapters || []).some((m) => m.trim().toLowerCase() === chNorm)) {
        mistakeCount += 1;
      }
      for (const mc of ex.mistakeConcepts || []) {
        if (mc.chapter.trim().toLowerCase() === chNorm && mc.concept.trim()) {
          mistakeConceptSet.add(mc.concept.trim());
          mistakeCount += 0.5;
        }
      }
    }
    const baseWeightage =
      chapterWeightages[info.chapter] ??
      chapterWeightages[`${info.subject}::${info.chapter}`] ??
      (examWeightCnt > 0 ? Math.round((examWeightSum / examWeightCnt) * 10) / 10 : undefined);
    const weightageBoost =
      typeof baseWeightage === 'number' && baseWeightage > 0
        ? Math.min(18, Math.round(baseWeightage * 0.9))
        : 0;
    const mistakeBoost = Math.min(20, Math.round(mistakeCount * 6));
    const mistakeConcepts = Array.from(mistakeConceptSet);

    const rawScore =
      marksGap +
      upcomingUrgency +
      studyDeficit +
      testCoverage +
      deadlinePressure +
      completionAdj +
      weightageBoost +
      mistakeBoost;
    const priorityScore = Math.max(0, Math.min(100, rawScore));

    const tier: PriorityChapterItem['tier'] =
      priorityScore >= 68
        ? 'Critical Now'
        : priorityScore >= 48
          ? 'High Priority'
          : priorityScore >= 28
            ? 'Build Depth'
            : 'Maintain';

    let driverReason = 'Balanced coverage; maintain periodic revision';
    if (mistakeConcepts.length > 0) {
      driverReason = `Mistake concepts: ${mistakeConcepts.slice(0, 2).join(', ')}${baseWeightage ? ` · ${baseWeightage}% wt` : ''}`;
    } else if (mistakeCount > 0) {
      driverReason = `Logged in ${Math.ceil(mistakeCount)} mistake record(s)${baseWeightage ? ` · ${baseWeightage}% wt` : ''}`;
    } else if (nearestUpcomingDays !== null && nearestUpcomingDays <= 7) {
      driverReason = `Upcoming test in ${Math.max(0, nearestUpcomingDays)}d · ${graded.length ? `Avg ${avgScore?.toFixed(0)}%` : 'Untested so far'}`;
    } else if (avgScore !== null && avgScore < 70) {
      driverReason =
        minutesStudied >= targetMins
          ? `High study (${minutesStudied}m) but ${avgScore.toFixed(0)}% avg — needs timed drills`
          : `Low score (${avgScore.toFixed(0)}%) & ${minutesStudied}m/${targetMins}m logged`;
    } else if (graded.length === 0 && minutesStudied < 30) {
      driverReason = `Not tested yet · ${minutesStudied}m studied toward ${targetMins}m goal`;
    } else if (isCompleted) {
      driverReason = 'Marked complete · periodic retention review only';
    } else if (typeof baseWeightage === 'number' && baseWeightage >= 8) {
      driverReason = `High exam weightage (${baseWeightage}%) · keep sharp`;
    }

    results.push({
      key,
      chapter: info.chapter,
      subject: info.subject,
      classLevel: info.classLevel,
      avgScore,
      latestScore,
      testsTaken: graded.length,
      upcomingTests: upcoming.length,
      nearestUpcomingDays,
      minutesStudied,
      targetMinutes: targetMins,
      priorityScore,
      tier,
      driverReason,
      manuallyCompleted,
      autoMastered,
      isCompleted,
      ...(typeof baseWeightage === 'number' ? { weightagePct: baseWeightage } : {}),
      mistakeCount: Math.ceil(mistakeCount),
      mistakeConcepts,
      breakdown: {
        marksGap,
        upcomingUrgency,
        studyDeficit,
        testCoverage,
        deadlinePressure,
        completionAdj,
      },
      coveringExams,
      sessions: chSessions,
    });
  }

  return results.sort((a, b) => b.priorityScore - a.priorityScore || a.chapter.localeCompare(b.chapter));
}
