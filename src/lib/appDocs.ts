import type { NavSection } from '../types';

export interface AppDocGuide {
  id: NavSection;
  title: string;
  category:
    | 'Core Study'
    | 'STEM & Labs'
    | 'Community & Notes'
    | 'Workspace & Storage'
    | 'Account & Customization';
  tier: 'All Users' | 'Pro / Elite' | 'Elite' | 'Admin / Super';
  summary: string;
  steps: string[];
  features: string[];
}

export const APP_DOCS_CATALOG: AppDocGuide[] = [
  {
    id: 'dashboard',
    title: 'Dashboard & Smart Global Bar',
    category: 'Core Study',
    tier: 'All Users',
    summary:
      'Your command center showing daily login points, pending tasks, upcoming exams, notebooks, and live global search across all study items and @users.',
    steps: [
      'Sign in daily to automatically receive your +10 daily login reward points (credited strictly once per UTC calendar day).',
      'Use the top search bar to filter Notes, Tasks, Calendar events, Mail, Notifications, and @usernames or short UIDs.',
      'Click any stat tile or recent item to jump directly into that module through the ASAN Gateway transition.',
    ],
    features: [
      'Automatic newest-build detection banner when a new release deploys',
      'Unread notification bell popover & live point balance',
      'Theme-aware card animations & plan visual styling',
    ],
  },
  {
    id: 'all-apps',
    title: 'All Apps & Custom Sidebar Pins',
    category: 'Core Study',
    tier: 'All Users',
    summary:
      'Browse every study module, pin/unpin favorite apps to the left sidebar, and drag-and-drop or arrow-reorder their exact sequence.',
    steps: [
      'Open All Apps from the top of the sidebar.',
      'Toggle Pin to Sidebar on the modules you use most (or click Pin All / Reset Default).',
      'Drag chips in the Sidebar Order strip (or click the up/down arrows) to match your ideal study workflow.',
    ],
    features: [
      'Persistent sidebar order saved locally',
      'Clear tier indicators (All Users, Pro, Elite)',
      'Instant keyboard shortcut link to bind hotkeys',
    ],
  },
  {
    id: 'calendar',
    title: 'Infinite Monthly Calendar & Study Events',
    category: 'Core Study',
    tier: 'All Users',
    summary:
      'Navigate any month indefinitely, schedule single or multi-day study sessions, view exam dates alongside daily plans, and earn verified study-event points.',
    steps: [
      'Click any calendar day or use Add Event / Bulk Add to schedule revision blocks, deadlines, or mock exams.',
      'Verify study-related titles (e.g., Physics revision, JEE mock) to qualify for daily study event reward points.',
      'Export schedules as CSV snapshots or manage exam master entries from the Exam Master subview.',
    ],
    features: [
      'Color-coded Study, Exam, Deadline, and General events',
      'Linked exam dates and task deadlines on date cells',
      'Session & Local backup preservation',
    ],
  },
  {
    id: 'tasks',
    title: 'My Tasks & Priority Tracker',
    category: 'Core Study',
    tier: 'All Users',
    summary:
      'Organize subject-tagged assignments and revision goals with Low/Medium/High priority, due dates/times, and fast status filtering.',
    steps: [
      'Create a task with title, subject tag, priority level, and optional due date & time.',
      'Advance status from To-Do -> In Progress -> Done to track completion.',
      'Back up or export tasks as JSON locally or export snapshots into Encrypted Vault.',
    ],
    features: [
      'Subject & priority filtering',
      'Automatic sessionStorage anti-data-loss protection',
      'Instant global search indexing',
    ],
  },
  {
    id: 'notes',
    title: 'A4 Structured Notebooks & Pages',
    category: 'Community & Notes',
    tier: 'All Users',
    summary:
      'OneNote-style subject notebooks paired with ISO 210 x 297 mm print-ready A4 pages supporting headings, rich text, checklists, formula blocks, and images.',
    steps: [
      'Start from Notebooks Home to browse saved notebooks and documents, or click any page card to jump straight into the A4 Editor.',
      'Compose with Heading, Body Text, Checklist, Formula, and Image blocks formatted directly to A4 proportions.',
      'Click Print / Save PDF (uses 0.5 cm A4 margins) or click Share via Tool Mail to attach a note for a peer.',
    ],
    features: [
      'Strict A4 pagination with clean print stylesheet',
      'Checklist checkboxes and formula styling',
      'Notebooks Home overview + instant peer sharing in Tool Mail',
    ],
  },
  {
    id: 'timers',
    title: 'Test Timer, Countdowns & Stopwatch',
    category: 'Core Study',
    tier: 'All Users',
    summary:
      'Distraction-free fullscreen exam hall countdown timer, shared & personal exam countdowns, and a precision microsecond lap stopwatch.',
    steps: [
      'Pick a duration preset or custom exam length and enter Fullscreen Mode for realistic exam conditions.',
      'Complete verified 30+ minute study timer sessions to record study logs and earn reward points.',
      'Track upcoming board/competitive exam countdowns set by Admins or add personal milestones.',
    ],
    features: [
      'Fullscreen focus overlay with clean typography',
      'Microsecond-precision lap & split stopwatch',
      'Study log history saved in session/local backups',
    ],
  },
  {
    id: 'calculator',
    title: 'Casio fx-82MS Scientific Calculator',
    category: 'STEM & Labs',
    tier: 'All Users',
    summary:
      'Familiar fx-82MS key layout supporting trigonometric functions, logarithms, exponents, factorials, combinations/permutations, fractions, and degree/radian modes.',
    steps: [
      'Use SHIFT and ALPHA modifiers just like a physical fx-82MS scientific calculator.',
      'Toggle DEG/RAD angle modes and recall previous expressions or memory registers (M+, STO).',
    ],
    features: [
      'Dual-line dot-matrix style expression & result display',
      'Zero external network dependency — works 100% offline',
      'Full keyboard number-pad friendly buttons',
    ],
  },
  {
    id: 'formula-calculator',
    title: 'Auto-Detect Formula Calculator',
    category: 'STEM & Labs',
    tier: 'All Users',
    summary:
      'Enter Physics, Chemistry, or Mathematics equations and let ASAN auto-detect matching standard formulas, solve unknown variables, and show clean step-by-step substitution.',
    steps: [
      'Select a subject or enter known variables (e.g., u, a, t or P, V, n, T).',
      'Review auto-matched formulas, switch target variable to solve for, and read the unit-verified output.',
    ],
    features: [
      'Deterministic formula matching with zero guesswork',
      'Case-based equation variants across mechanics, electrostatics, thermo, and kinematics',
    ],
  },
  {
    id: 'specialized-calculators',
    title: 'Specialized STEM Calculators Suite',
    category: 'STEM & Labs',
    tier: 'Pro / Elite',
    summary:
      'Five dedicated deterministic math engines for Calculus, Coordinate Geometry, Algebra, Vectors & 3D Geometry, and Trigonometry.',
    steps: [
      'Choose a branch tab (Calculus, Co-ordinate Geometry, Algebra, Vectors & 3D, or Trigonometry).',
      'Input coefficients, functions, points, or matrices to compute exact roots, derivatives, integrals, dot/cross products, and conic properties.',
    ],
    features: [
      'Calculus: limits, symbolic derivatives, definite integrals',
      'Coordinate Geometry: line intersections, circles, parabolas, ellipses',
      'Vectors & 3D: magnitude, angles, planes, shortest skew-line distance',
    ],
  },
  {
    id: 'chemistry-lab',
    title: 'Virtual Chemistry Lab & 3D Code Blocks',
    category: 'STEM & Labs',
    tier: 'Elite',
    summary:
      'Interactive qualitative salt & volumetric analysis workbench with 10-slot test tube rack, C-10 salts, reagents, indicators, Bunsen burner, and 3D Studio Code Blocks.',
    steps: [
      'Start from Bench Sessions Home to open saved practical sessions or launch a preloaded salt/titration experiment.',
      'Dispense C-10 unknown or known salts into numbered test tubes, add dilute/concentrated reagents, or heat over the Bunsen burner.',
      'Inspect precipitate colors, effervescence, and indicator changes, or use Apparatus Code Blocks for scripted pours.',
    ],
    features: [
      'Saved bench sessions Home + quick practical launchers',
      'Divided Students’ Shelf & Teachers’ Shelf, 20 mL Pipette & 100 mL Burette',
      'Per-object Code Blocks with millisecond timing & local/cloud sync',
    ],
  },
  {
    id: 'physics-lab',
    title: 'Virtual Physics Lab & Experiments',
    category: 'STEM & Labs',
    tier: 'Elite',
    summary:
      'Visual interactive instruments for Simple Pendulum, Vernier Callipers, Screw Gauge, Spherometer, Hooke’s Law, Stokes’ Law, and Resonance Tube plus programmable Studio blocks.',
    steps: [
      'Browse saved observation sheets and the 7 apparatus rigs on Lab Projects Home, then click any card to enter the bench.',
      'Adjust physical parameters (length, mass, vernier pitch, frequency) and read optical magnifying loupes.',
      'Record 3-row manual observation tables or customize apparatus motion via Apparatus Code Blocks.',
    ],
    features: [
      'Saved practical project cards & persistent 3-row observation logs',
      'Authentic vernier, micrometer, and spherometer zero-error calibration',
      'Programmable Apparatus Code Blocks workspace',
    ],
  },
  {
    id: 'computer-lab',
    title: 'Computer Lab',
    category: 'STEM & Labs',
    tier: 'Elite',
    summary:
      'Academic Computer Science practical lab supporting Java, Python 3, QBasic/QB64, C, C++, JS, and Propositional Logic with Projects Home, ASAN UIE drag-and-drop builder, Progress Tracker, multi-class editors, IPO Dry-Run Debugger, Flowchart Studio, VDT extractor, IDE consoles, Lab Notebook, and PDF export.',
    steps: [
      'Open Projects Home to pick an existing record/practical or start a new Java, Python, or QBasic project.',
      'Follow the Computer Lab Java Specification & Requirements Guide (5+ comments rule, VDT groups, Depth selection, Gold-Standard Template).',
      'Run multi-class code in Section 02, build UIs in ASAN UIE using the virtual asan library, inspect Section 02b IPO & Dry-Run Debug, and export record PDFs.',
    ],
    features: [
      'Full Computer Lab Java Documentation Guide & ASAN UIE drag-and-drop studio built inside the lab',
      'IPO Cycle & Dry-Run Debugger with stepwise stdout & input mismatch checks',
      'Client + server sandboxed execution for Java, Python 3, and QBasic',
    ],
  },
  {
    id: 'motion-3d',
    title: '3D Motion Visualizer Extended · Plot Studio',
    category: 'STEM & Labs',
    tier: 'Pro / Elite',
    summary:
      'Renovated PRO 3D spatial CAD & kinematics arena with Plot Studio Extended (all 2D & 3D plot types: rotatable, movable, sliceable, editable, zoomable with thumbnails), OO Events, Non-Inertial Reference Frames, 2D Cross-Section Slice Editor, AI Context Interpreter, and Live Cross-Device Projection.',
    steps: [
      'Pick a thumbnail preset from 3D Projects Home, Reference Frame Labs, or Plot Studio to launch interactively.',
      'Switch between 2D/3D Plots, Reference Frames, AI Context, Easy Motion, 2D Slice, Slice Plane, Objects, Blocks, and Nodes.',
      'Project live simulations to another screen via ?project=ROOMCODE or export portable scene XML.',
    ],
    features: [
      'All-Types Plot Studio (3D surface, parametric, vector, Cartesian, polar, heatmap) with live slice cross-section',
      'Camera-mounted non-inertial & rotating reference frames with Coriolis/Centrifugal pseudoforces',
      'Cross-device WebSocket Live Projection, interactive 2D/3D waypoint paths & cloud-saved scenes',
    ],
  },
  {
    id: 'pdf-tool',
    title: 'PDF Tool · A4 Booklet & Imposition Studio',
    category: 'Workspace & Storage',
    tier: 'Pro / Elite',
    summary:
      'Design printable Full, Half, and Quarter A4 imposed duplex booklets with Projects Home, clipboard image pasting, 10pt text blocks, image crop/rotate, fold guides, and direct PDF/PNG export.',
    steps: [
      'Select a saved booklet project from PDF Projects Home or create a New Booklet / Blank PDF to open the editor.',
      'Choose imposition layout (Full A4, Half-A4 2-up, or Quarter-A4 4-up booklet).',
      'Paste images, crop/rotate scans, type crisp 10pt text blocks, toggle fold/cut lines, and export print-ready PDF or PNG sheets.',
    ],
    features: [
      'Saved PDF projects Home with automatic local & cloud sync',
      'Automatic duplex booklet page reordering',
      'Interactive crop/rotate modal & camera page scanner',
    ],
  },
  {
    id: 'forum',
    title: 'Real-Time Study Forum',
    category: 'Community & Notes',
    tier: 'All Users',
    summary:
      'Collaborate live across subject rooms over Socket.IO with rich question templates and moderator-awarded satisfactory answer points.',
    steps: [
      'Join a subject room, post doubts with structured competitive exam context, or answer peers.',
      'Earn +25 points when an Admin or Super marks your explanation as a Satisfactory Answer.',
    ],
    features: [
      'Real-time WebSocket message delivery',
      'Animated Elite/Admin avatar rings on member replies',
      'Direct peer doubt resolution',
    ],
  },
  {
    id: 'study-materials',
    title: 'Study Material Repository & Contributors',
    category: 'Community & Notes',
    tier: 'All Users',
    summary:
      'Browse multi-format curated study materials (PDFs, images, videos, audio, office docs, notes), rent hourly or buy lifetime with coupons, or manage uploads in the Contributors’ Console.',
    steps: [
      'Filter materials by subject or media format and preview details before renting hourly or buying permanently.',
      'Apply for Contributor access to upload structured subject folders and earn weekly contributor rewards & royalties.',
      'All repository uploads mirror safely into the centralized ASAN-Master-Folder archive.',
    ],
    features: [
      'Hourly rent & lifetime unlock with Super Console coupons',
      'Tier discounts (50% Elite, 5% Admin/Super) on paid packs',
      'Server + encrypted Master Vault storage',
    ],
  },
  {
    id: 'messages',
    title: 'Tool Mail & Instant Notifications',
    category: 'Community & Notes',
    tier: 'All Users',
    summary:
      'Send rich HTML internal study messages with attached A4 notes, view Elite animated rings when composing to Elite/Admin recipients, and track coupon/reward alerts.',
    steps: [
      'Search any user by @username or UID in Tool Mail, compose formatted HTML notes, and optionally attach a notebook page.',
      'Check Notifications for Admin/Super coupon announcements, weekly contributor grants, and plan updates.',
    ],
    features: [
      'Rich formatting & competitive question attachments',
      'Live recipient Elite/Admin ring preview before sending',
      'Real-time unread bell alerts',
    ],
  },
  {
    id: 'notifications',
    title: 'Notification Center & Announcements',
    category: 'Community & Notes',
    tier: 'All Users',
    summary:
      'Track incoming study announcements, coupon broadcasts, reward notifications, and peer alerts with instant read-state syncing.',
    steps: [
      'Review unread items and click into announcements for coupon codes or moderation actions.',
      'Use the top bell shortcut anytime to jump directly to your full Notification Center.',
    ],
    features: [
      'Live unread counter badges',
      'Read/unread acknowledgement syncing',
    ],
  },
  {
    id: 'workspace',
    title: 'Encrypted Vault + Offline/Session Storage',
    category: 'Workspace & Storage',
    tier: 'Pro / Elite',
    summary:
      'AES-256-GCM encrypted ASAN-Master-Folder file vault, CSV Sheets export, Docs writer, Instant Study Rooms — reinforced with sessionStorage anti-data-loss and full localStorage backup.',
    steps: [
      'Upload or save notes, PDFs, and exam files directly into your encrypted UID-scoped ASAN-Master-Folder.',
      'Every study task, event, notebook, exam blueprint, and Workspace draft auto-saves continuously so sudden refreshes never lose work.',
      'Use Save All to Local Storage or Download JSON Backup anytime.',
    ],
    features: [
      'AES-256-GCM APD- encrypted storage zero OAuth friction',
      'Local Docs draft archive, file cache, and JSON export',
      'Full offline resilience across Workspace & Study tools',
    ],
  },
  {
    id: 'plans',
    title: 'Settings, Colors, Shortcuts & 30-Pt Loading Studio',
    category: 'Account & Customization',
    tier: 'All Users',
    summary:
      'Customize display name, @username, password, bio, study goal, UI density, typography, 16+ visual color palettes, card animations, keyboard shortcuts, and the 30-pt Loading Screen Studio.',
    steps: [
      'In Personalize Account, set your Profile Bio, Study Goal, Status, UI Density (Comfortable/Compact), Font (Sans/Serif/Mono), and Card Radius.',
      'Select up to 2 free Card Animations or unlock a 3rd simultaneous slot for 20 points.',
      'Use Keyboard Shortcuts -> General & App-Specific (plus 3D Studio motion keys) to rebind any hotkey.',
    ],
    features: [
      '16 curated dual-tone color palettes + custom hex pickers',
      'Optional animated profile rings for Elite, Admin & Super',
      '30-Pt Loading Screen & Gateway Transition Studio with live preview',
    ],
  },
  {
    id: 'subscriptions',
    title: 'Subscriptions, Points, Coupons & Consoles',
    category: 'Account & Customization',
    tier: 'All Users',
    summary:
      'Upgrade to Pro or Elite (Monthly or Annual) using earned points and coupons, redeem 8/12-character license keys, or manage membership history.',
    steps: [
      'View your full Points Ledger, claim Pro/Elite plans, and enter Super Console coupon codes to discount upgrades.',
      'Redeem issued 8/12-character license keys instantly inside the Subscription screen.',
    ],
    features: [
      'Transparent itemized point breakdown & cancellation refund rules',
      'Pro / Elite tier badge & visual perks unlock',
    ],
  },
  {
    id: 'exam-tracker',
    title: 'ExamLedger · Offline Exam Tracker',
    category: 'Core Study',
    tier: 'All Users',
    summary:
      '7-screen ExamLedger system with offline IndexedDB vault, deterministic <=16-char exam codes (decode & similar-exam search), PDF cropper/uploader, teacher Test Plan sharing, and 5-signal priority ranking.',
    steps: [
      'Create an upcoming exam in Overview or Exam Records to generate its deterministic code (e.g. IS83-26LG-0AF1).',
      'Use Code Decoder & Search alongside New Exam to inspect any code or list same-date / same-subject exams.',
      'Attach question papers via Vault upload/crop or Google Drive link, and generate clean teacher Test Plan messages.',
    ],
    features: [
      '100% offline-ready IndexedDB vault storage',
      'Deterministic <=16-char exam code encoding & decoder',
      'Built-in PDF page uploader & cropper + teacher message generator',
    ],
  },
  {
    id: 'whiteboards',
    title: 'ASAN Paper · Scientific Whiteboards Studio (PRO)',
    category: 'STEM & Labs',
    tier: 'Pro / Elite',
    summary:
      'Pro multi-page A4 (794x1123px) scientific whiteboard with Whiteboards Home, 6 SuperNav studio modes, 5 pen styles, laser pointer, Virtual Geometry Box with Locked Ink Barrier, 65 lab presets, and Master Drive PDF export.',
    steps: [
      'Start from Whiteboards Home to open any saved notebook, create a blank/ruled notebook, or join a live collaborative room ID.',
      'Select a studio mode (Ink & Pen, Geometry Box, Shapes & Lab, Tables & Graphs, Insert & Printout, Paper Templates).',
      'Use the Virtual Geometry Box (Ruler, Protractor, Set Squares, Compass) or insert live physics/chemistry presets, then export PDF.',
    ],
    features: [
      'Whiteboards Home gallery for saved & live collaborative rooms',
      'Locked Geometry Tool Ink Barrier clipping strokes at exact physical tool edges',
      '65 STEM presets with live kinematics & Master Drive PDF export',
    ],
  },
  {
    id: 'contributor-console',
    title: "Contributors' Console",
    category: 'Community & Notes',
    tier: 'All Users',
    summary:
      'Modular publishing studio for approved contributors to author Calculator Equations, Exam Syllabus Packs, Study Material Notes, Chemistry Observations, Physics Practicals, and Computer Lab Problems.',
    steps: [
      'Open any contributor module tab from the Studio menu or SuperNav.',
      'Publish validated syllabus packs, coding problems, or observation rules that propagate directly into student labs and ExamLedger.',
    ],
    features: [
      'Live sync to Physics Lab, Chemistry Lab, Computer Lab, and ExamLedger',
      'Automatic contributor attribution and review tracking',
    ],
  },
  {
    id: 'admin',
    title: 'Admin Console',
    category: 'Account & Customization',
    tier: 'Admin / Super',
    summary:
      'Moderation and platform governance dashboard for managing official Exam Countdowns, refund approvals, contributor applications, and study material reviews.',
    steps: [
      'Use SuperNav or section cards to switch between Exam Countdowns, Refund Approvals, Users & Contributors, and Materials & Purchases.',
    ],
    features: [
      'Shared official exam countdown broadcaster',
      'Contributor approval & payout audit tools',
    ],
  },
  {
    id: 'super',
    title: 'Super Console',
    category: 'Account & Customization',
    tier: 'Admin / Super',
    summary:
      'Root-level platform control center for user roles, point reward rules, immutable audit ledgers, coupon code campaigns, and license key generation.',
    steps: [
      'Adjust user points/roles, configure daily reward limits, broadcast coupon campaigns, or mint single/batch license keys.',
    ],
    features: [
      'Audit ledger inspection',
      'Coupon & license key generator',
    ],
  },
  {
    id: 'my-schedules',
    title: 'My Schedules · Academic Event & Marks Database',
    category: 'Workspace & Storage',
    tier: 'Pro / Elite',
    summary:
      'Structured multi-table database to store Pre-Board Practical schedules, Sports Day event rosters, custom dated tables, and a live Marks & Best-of-N Percentage calculator.',
    steps: [
      'Pick a built-in table (Pre-Board Practicals or Sports Day) or create custom tables & columns.',
      'Add rows inline, filter records, export CSV, or switch to the Marks & % Calculator view.',
    ],
    features: [
      'Pre-Board Practicals & Sports Day Events Database templates',
      'Marks aggregate, weighted % & ISC/CBSE Best-of-N percentage calculator',
      'Cloud + offline workspace sync via my_schedules_db',
    ],
  },
  {
    id: 'biology-lab',
    title: 'Biology Virtual Lab · Class 9–12 Practicals',
    category: 'STEM & Labs',
    tier: 'Elite',
    summary:
      'Interactive microscopy and physiological benches covering Compound Microscope magnification, Onion Root Mitosis stages, Potato Osmoscope & Plasmolysis, Ganong Potometer transpiration, Photosynthesis light rate, and Biomolecule Food Tests.',
    steps: [
      'Select a Learning, Practice, or Exam mode and pick a Class 9–12 ICSE/CBSE/ISC experiment.',
      'Adjust microscope turret objectives, osmotic sucrose concentration, or environmental conditions and log three readings.',
    ],
    features: [
      'Guided Learning, Formula-Hint Practice & Strict Exam verification modes',
      'Live animated SVG biological specimens & transpiration bubble telemetry',
      '3-Row Observation Table with Print/PDF export and Mobile-Laptop Lab Linking',
    ],
  },
  {
    id: 'more',
    title: 'More Features & Roadmap',
    category: 'Account & Customization',
    tier: 'All Users',
    summary:
      'Preview upcoming ASAN-Study_tool v1.14+ roadmap modules including Specimen Paper Practice, Shared Classrooms, and Exam Timing Analytics.',
    steps: [
      'Filter upcoming features by tier and track what is currently in active development.',
    ],
    features: [
      'Clear release roadmap by Pro / Contributor / Exam capabilities',
    ],
  },
  {
    id: 'about',
    title: 'About the Creators & Full Reference',
    category: 'Account & Customization',
    tier: 'All Users',
    summary:
      'Attribution for ASAN-Study_tool creator Arham Imam, contributor roster, privacy standards, and a searchable cross-app catalog of all guides.',
    steps: [
      'Browse contributor credits or search any app manual — every app also embeds its own guide directly inside its workspace.',
    ],
    features: [
      'Searchable catalog across all ASAN modules',
      'Live contributor recognition list',
    ],
  },
  {
    id: 'contact',
    title: 'Contact & Support',
    category: 'Account & Customization',
    tier: 'All Users',
    summary:
      'Reach the ASAN-Study_tool maintainer team for bug reports, academic partnerships, or account inquiries.',
    steps: [
      'Use the contact form or support details to submit reproduction steps and your short UID if needed.',
    ],
    features: [
      'Direct feedback & issue reporting',
    ],
  },
];

export function getAppDocById(appId: NavSection): AppDocGuide | undefined {
  return APP_DOCS_CATALOG.find((doc) => doc.id === appId);
}
