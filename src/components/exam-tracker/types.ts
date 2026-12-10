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

export interface CustomOptionsState {
  customBoards: string[];
  customCentres: string[];
  customSubjects: string[];
  syllabusCatalog: Record<string, string[]>;
  customPresets: ExamPresetCombo[];
  syllabusTargets: SyllabusTarget[];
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
    'Kinematics 1D & 2D',
    'Laws of Motion',
    'Work, Energy & Power',
    'Rotational Motion',
    'Gravitation',
    'Properties of Matter',
    'Thermodynamics',
    'Kinetic Theory of Gases',
    'Oscillations & Waves',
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
    'Chemical Thermodynamics',
    'Equilibrium (Chemical & Ionic)',
    'Redox Reactions',
    'GOC & Isomerism',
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
    'Complex Numbers & Quadratics',
    'Permutations & Combinations',
    'Binomial Theorem & Sequences',
    'Straight Lines & Circles',
    'Conic Sections (Parabola/Ellipse)',
    'Limits & Derivatives',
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
  catalog: Record<string, string[]>
): { chapter: string; subject: string; classLevel: string }[] {
  const out: { chapter: string; subject: string; classLevel: string }[] = [];
  const seen = new Set<string>();
  for (const subj of subjects) {
    for (const cls of classes) {
      const list = catalog[`${subj}::${cls}`] || [];
      for (const ch of list) {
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
  return [
    {
      id: 'target-isc-11',
      label: 'Class 11 ISC Completion',
      typeBoard: 'ISC(SUBJECTIVE)',
      classes: ['11'],
      subjects: ['Physics', 'Chemistry', 'Mathematics', 'Computer Science'],
      targetDate: formatOffsetDate(75),
      minTargetScore: 85,
      minStudyMinutesPerChapter: 120,
      completedChapters: ['Units & Dimensions', 'Mole Concept & Stoichiometry', 'Sets, Relations & Functions'],
      createdAt: new Date().toISOString(),
    },
    {
      id: 'target-jee-main',
      label: 'JEE Main Complete',
      typeBoard: 'JEE Main(OBJECTIVE)',
      classes: ['11', '12'],
      subjects: ['Physics', 'Chemistry', 'Mathematics'],
      targetDate: formatOffsetDate(140),
      minTargetScore: 80,
      minStudyMinutesPerChapter: 150,
      completedChapters: ['Units & Dimensions', 'Kinematics 1D & 2D', 'Mole Concept & Stoichiometry'],
      createdAt: new Date().toISOString(),
    },
  ];
}

export function createSeedExams(): ExamRecord[] {
  return [
    {
      id: 'seed-exam-1',
      name: 'ISC Term-2 Mechanics & Bonding Module',
      class: ['11'],
      typeBoard: 'ISC(SUBJECTIVE)',
      typeScope: 'MODULE',
      type: 'ISC(SUBJECTIVE) MODULE',
      code: 'ISM11PC261218F1',
      subject: ['Physics', 'Chemistry'],
      date: formatOffsetDate(4),
      time: '09:30',
      readingTime: 15,
      writingTime: 180,
      statusPhase: 'UPCOMING',
      statusMode: 'OFFLINE',
      status: 'UPCOMING OFFLINE',
      centre: 'School Examination Hall',
      fullMarks: 100,
      marksScored: null,
      syllabus: ['Rotational Motion', 'Work, Energy & Power', 'Chemical Bonding & VSEPR'],
      qp: null,
      as: null,
      cf: null,
      ak: null,
      reminderMinutesBefore: 1440,
      notes: 'Focus on moment of inertia derivations and VSEPR hybridization tables.',
    },
    {
      id: 'seed-exam-2',
      name: 'JEE Main CBT Full PCM Mock #07',
      class: ['11', '12'],
      typeBoard: 'JEE Main(OBJECTIVE)',
      typeScope: 'FULL_SYLLABUS',
      type: 'JEE Main(OBJECTIVE) FULL_SYLLABUS',
      code: 'JMFBC261224O1',
      subject: ['Physics', 'Chemistry', 'Mathematics'],
      date: formatOffsetDate(11),
      time: '14:30',
      readingTime: 10,
      writingTime: 180,
      statusPhase: 'UPCOMING',
      statusMode: 'ONLINE',
      status: 'UPCOMING ONLINE',
      centre: 'Allen / FIITJEE CBT Lab',
      fullMarks: 300,
      marksScored: null,
      syllabus: [
        'Rotational Motion',
        'Electrostatics & Capacitance',
        'Chemical Thermodynamics',
        'Straight Lines & Circles',
      ],
      qp: null,
      as: null,
      cf: null,
      ak: null,
      reminderMinutesBefore: 360,
      notes: 'Target 210+ with <8 negative marks across Physics numerical section.',
    },
    {
      id: 'seed-exam-3',
      name: 'Electrostatics & Rotational Timed Drill',
      class: ['11', '12'],
      typeBoard: 'JEE Main(OBJECTIVE)',
      typeScope: 'MODULE',
      type: 'JEE Main(OBJECTIVE) MODULE',
      code: 'JMMBC261128O1',
      subject: ['Physics'],
      date: formatOffsetDate(-6),
      time: '10:00',
      readingTime: 10,
      writingTime: 90,
      statusPhase: 'DONE',
      statusMode: 'ONLINE',
      status: 'DONE ONLINE',
      centre: 'Online Proctored Portal',
      fullMarks: 120,
      marksScored: 74,
      syllabus: ['Rotational Motion', 'Electrostatics & Capacitance'],
      qp: null,
      as: null,
      cf: null,
      ak: null,
      reminderMinutesBefore: 60,
      notes: 'Lost 16 marks on rolling without slipping and Gauss law flux signs.',
    },
    {
      id: 'seed-exam-4',
      name: 'Chemistry Bonding & Equilibrium Unit Test',
      class: ['11'],
      typeBoard: 'ISC(SUBJECTIVE)',
      typeScope: 'MODULE',
      type: 'ISC(SUBJECTIVE) MODULE',
      code: 'ISM11C261120F1',
      subject: ['Chemistry'],
      date: formatOffsetDate(-14),
      time: '09:00',
      readingTime: 15,
      writingTime: 120,
      statusPhase: 'DONE',
      statusMode: 'OFFLINE',
      status: 'DONE OFFLINE',
      centre: 'School Examination Hall',
      fullMarks: 70,
      marksScored: 61,
      syllabus: ['Chemical Bonding & VSEPR', 'Equilibrium (Chemical & Ionic)'],
      qp: null,
      as: null,
      cf: null,
      ak: null,
      reminderMinutesBefore: null,
      notes: 'Strong MOT diagrams; revise ionic pH buffer approximations.',
    },
    {
      id: 'seed-exam-5',
      name: 'Calculus & Conics Half-Syllabus CBT',
      class: ['11', '12'],
      typeBoard: 'JEE Main(OBJECTIVE)',
      typeScope: 'HALF_SYLLABUS',
      type: 'JEE Main(OBJECTIVE) HALF_SYLLABUS',
      code: 'JMHBC261112S1',
      subject: ['Mathematics'],
      date: formatOffsetDate(-22),
      time: '16:00',
      readingTime: 5,
      writingTime: 90,
      statusPhase: 'DONE',
      statusMode: 'SELF_ASSESSMENT',
      status: 'DONE SELF_ASSESSMENT',
      centre: 'Home Study Desk',
      fullMarks: 100,
      marksScored: 82,
      syllabus: ['Straight Lines & Circles', 'Conic Sections (Parabola/Ellipse)', 'Limits & Derivatives'],
      qp: null,
      as: null,
      cf: null,
      ak: null,
      reminderMinutesBefore: null,
      notes: 'Good speed in tangent problems; watch modulus signs in limits.',
    },
    {
      id: 'seed-exam-6',
      name: 'ISC Kinematics & Laws Assessment',
      class: ['11'],
      typeBoard: 'ISC(SUBJECTIVE)',
      typeScope: 'CHAPTER',
      type: 'ISC(SUBJECTIVE) CHAPTER',
      code: 'ISC11P261102F1',
      subject: ['Physics'],
      date: formatOffsetDate(-30),
      time: '08:30',
      readingTime: 15,
      writingTime: 90,
      statusPhase: 'DONE',
      statusMode: 'OFFLINE',
      status: 'DONE OFFLINE',
      centre: 'School Examination Hall',
      fullMarks: 50,
      marksScored: 44,
      syllabus: ['Kinematics 1D & 2D', 'Laws of Motion'],
      qp: null,
      as: null,
      cf: null,
      ak: null,
      reminderMinutesBefore: null,
      notes: 'Clean FBD diagrams; double-check pulley constraint acceleration signs.',
    },
  ];
}

export function createSeedStudySessions(): StudySession[] {
  const now = Date.now();
  return [
    {
      id: 'seed-sess-1',
      subject: 'Physics',
      classLevel: '11',
      chapter: 'Rotational Motion',
      startedAt: new Date(now - 86400000 * 1 - 5400000).toISOString(),
      endedAt: new Date(now - 86400000 * 1).toISOString(),
      durationSeconds: 5400,
      durationMinutes: 90,
      dateIso: formatOffsetIso(-1),
      notes: 'Solved angular momentum & rolling friction PYQs.',
    },
    {
      id: 'seed-sess-2',
      subject: 'Chemistry',
      classLevel: '11',
      chapter: 'Chemical Bonding & VSEPR',
      startedAt: new Date(now - 86400000 * 2 - 4200000).toISOString(),
      endedAt: new Date(now - 86400000 * 2).toISOString(),
      durationSeconds: 4200,
      durationMinutes: 70,
      dateIso: formatOffsetIso(-2),
      notes: 'MO theory bond order & dipole moment exceptions.',
    },
    {
      id: 'seed-sess-3',
      subject: 'Mathematics',
      classLevel: '11',
      chapter: 'Conic Sections (Parabola/Ellipse)',
      startedAt: new Date(now - 86400000 * 3 - 4800000).toISOString(),
      endedAt: new Date(now - 86400000 * 3).toISOString(),
      durationSeconds: 4800,
      durationMinutes: 80,
      dateIso: formatOffsetIso(-3),
      notes: 'Parametric normal chords & focal property drills.',
    },
  ];
}

export function createSeedStudyLogs(): StudyLogEntry[] {
  const out: StudyLogEntry[] = [];
  for (let i = 0; i < 20; i++) {
    if (i % 3 === 0 || i <= 5) {
      out.push({
        dateIso: formatOffsetIso(-i),
        minutesStudied: i === 0 ? 45 : 60 + ((i * 19) % 75),
        sessions: i === 0 ? 1 : 1 + (i % 2),
      });
    }
  }
  return out;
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
}): PriorityChapterItem[] {
  const { exams, sessions, catalog, activeTarget } = params;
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

    const rawScore = marksGap + upcomingUrgency + studyDeficit + testCoverage + deadlinePressure + completionAdj;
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
    if (nearestUpcomingDays !== null && nearestUpcomingDays <= 7) {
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
