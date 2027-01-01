import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  Archive,
  BarChart3,
  Beaker,
  Blocks,
  BookOpen,
  Box,
  Braces,
  Bug,
  Calendar,
  CalendarClock,
  Camera,
  CheckCircle2,
  CheckSquare,
  CircleDot,
  Clock,
  Cloud,
  Code2,
  Coins,
  Compass,
  CreditCard,
  Crown,
  Database,
  Download,
  Droplets,
  FileCode2,
  FileSpreadsheet,
  FileStack,
  FileText,
  FileUp,
  Filter,
  Flame,
  FlaskConical,
  FolderOpen,
  FunctionSquare,
  Gauge,
  GitBranch,
  HelpCircle,
  History,
  Image,
  Inbox,
  KeyRound,
  Keyboard,
  Layers,
  LayoutDashboard,
  LayoutList,
  Library,
  ListChecks,
  Mail,
  MessageSquare,
  Microscope,
  Network,
  Palette,
  PanelLeft,
  PenTool,
  Pipette,
  PlayCircle,
  PlusSquare,
  Receipt,
  Ruler,
  ScrollText,
  Send,
  Settings2,
  Shapes,
  Share2,
  Shield,
  ShieldCheck,
  Sigma,
  Sliders,
  Sparkles,
  SquareDashedBottomCode,
  Table2,
  Target,
  Terminal,
  Ticket,
  Timer,
  TrendingUp,
  Triangle,
  Users,
  Video,
  Volume2,
  Waves,
  Wrench,
} from 'lucide-react';
import type { NavSection } from '../types';

export interface SuperNavMenuItem {
  id: string;
  label: string;
  shortHint?: string;
  icon: LucideIcon;
  group?: string;
  scrollTargetId?: string;
}

export interface SuperNavMenuConfig {
  appId: NavSection;
  title: string;
  subtitle?: string;
  defaultSubView: string;
  items: SuperNavMenuItem[];
}

export const SUPERNAV_MENUS: Partial<Record<NavSection, SuperNavMenuConfig>> = {
  'computer-lab': {
    appId: 'computer-lab',
    title: 'Computer Lab',
    subtitle: 'Virtual Lab · ASAN UIE & Java/Python',
    defaultSubView: 'home',
    items: [
      {
        id: 'home',
        label: 'Projects Home',
        icon: FolderOpen,
        group: 'Workspace',
      },
      {
        id: 'workbench',
        label: 'Custom Workbench',
        shortHint: 'User-Ordered & Sized Panels',
        icon: LayoutDashboard,
        group: 'Workspace',
      },
      {
        id: 'progress',
        label: 'Progress Tracker',
        icon: ListChecks,
        group: 'Workspace',
      },
      {
        id: '01',
        label: '01 Question',
        icon: HelpCircle,
        group: 'Workspace',
      },
      {
        id: '02',
        label: '02 Program',
        icon: Code2,
        group: 'Workspace',
      },
      {
        id: 'debug',
        label: '02b IPO & Dry-Run Debug',
        shortHint: 'Logic Errors & Jumps',
        icon: Bug,
        group: 'Workspace',
      },
      {
        id: '03',
        label: '03 Algorithm',
        icon: ScrollText,
        group: 'Workspace',
      },
      {
        id: '04',
        label: '04 Flowchart',
        icon: GitBranch,
        group: 'Workspace',
      },
      {
        id: '05',
        label: '05 Variable Declaration Table',
        icon: Table2,
        group: 'Workspace',
      },
      {
        id: '06',
        label: '06 Output',
        icon: Terminal,
        group: 'Workspace',
      },
      {
        id: 'uie',
        label: 'ASAN UIE',
        shortHint: 'Drag-and-Drop UI Studio',
        icon: LayoutDashboard,
        group: 'Workspace',
      },
      {
        id: 'notebook',
        label: 'Lab Notebook',
        shortHint: 'Linked to ASAN Paper',
        icon: ScrollText,
        group: 'Workspace',
      },
      {
        id: 'docs',
        label: 'Java Guide',
        shortHint: 'Spec & Requirements',
        icon: BookOpen,
        group: 'Documentation',
      },
      {
        id: 'save',
        label: 'Save',
        icon: Download,
        group: 'Share and Export',
      },
      {
        id: 'share',
        label: 'Share',
        icon: Share2,
        group: 'Share and Export',
      },
    ],
  },
  'physics-lab': {
    appId: 'physics-lab',
    title: 'Physics Virtual Lab',
    subtitle: '7 Apparatus Bench',
    defaultSubView: 'home',
    items: [
      {
        id: 'home',
        label: 'Lab Projects Home',
        icon: FolderOpen,
        group: 'Workspace',
      },
      {
        id: 'vernier',
        label: 'Vernier Callipers',
        icon: Ruler,
        group: 'Experiments',
      },
      {
        id: 'screw_gauge',
        label: 'Screw Gauge',
        icon: Gauge,
        group: 'Experiments',
      },
      {
        id: 'spherometer',
        label: 'Spherometer',
        icon: CircleDot,
        group: 'Experiments',
      },
      {
        id: 'pendulum',
        label: 'Simple Pendulum',
        icon: Clock,
        group: 'Experiments',
      },
      {
        id: 'hookes_law',
        label: "Hooke's Law",
        icon: Activity,
        group: 'Experiments',
      },
      {
        id: 'stokes_law',
        label: "Stokes' Law",
        icon: FlaskConical,
        group: 'Experiments',
      },
      {
        id: 'resonance_tube',
        label: 'Resonance Tube',
        icon: Waves,
        group: 'Experiments',
      },
      {
        id: 'mode:apparatus',
        label: 'Apparatus Bench',
        icon: Microscope,
        group: 'Workspace Mode',
      },
      {
        id: 'mode:codeblocks',
        label: 'Code Block Script',
        icon: Blocks,
        group: 'Workspace Mode',
      },
      {
        id: 'docs',
        label: 'Lab Documentation',
        icon: BookOpen,
        group: 'Documentation',
      },
    ],
  },
  'chemistry-lab': {
    appId: 'chemistry-lab',
    title: 'Chemistry Virtual Lab',
    subtitle: 'v1.15 · Qualitative & Titration',
    defaultSubView: 'home',
    items: [
      {
        id: 'home',
        label: 'Bench Sessions Home',
        shortHint: 'Saved & Quick Labs',
        icon: FolderOpen,
        group: 'Workspace',
      },
      {
        id: 'station:ws',
        label: 'Work Area (Bench)',
        shortHint: 'Rack, Hands & Table Slots',
        icon: FlaskConical,
        group: 'Stations',
      },
      {
        id: 'station:ss',
        label: "Students' Reagent Shelf",
        shortHint: 'Dilute Reagents & Distilled H₂O',
        icon: Beaker,
        group: 'Stations',
      },
      {
        id: 'station:ts',
        label: 'Reactive Reagent Shelf',
        shortHint: 'Conc. Acids & Confirmatory',
        icon: ShieldCheck,
        group: 'Stations',
      },
      {
        id: 'station:tl',
        label: 'Apparatus Area',
        shortHint: 'Pipette, Burette, Funnel, Filter Paper, U-Tube',
        icon: Wrench,
        group: 'Stations',
      },
      {
        id: 'station:ap',
        label: 'Lab Inventory',
        shortHint: 'Apparatus & Reagent Slots',
        icon: Layers,
        group: 'Stations',
      },
      {
        id: 'station:bn',
        label: 'Bunsen Burner',
        shortHint: 'Flame Test & Thermal Control',
        icon: Flame,
        group: 'Stations',
      },
      {
        id: 'station:sk',
        label: 'Sink & Rinse',
        shortHint: 'Wash LHS & RHS Tubes',
        icon: Droplets,
        group: 'Stations',
      },
      {
        id: 'station:pt',
        label: 'Pipette & Burette',
        shortHint: 'Volumetric Setup & Titration',
        icon: Pipette,
        group: 'Stations',
      },
      {
        id: 'station:in',
        label: 'Indicators Shelf',
        shortHint: 'Acid-Base Indicators',
        icon: Sparkles,
        group: 'Stations',
      },
      {
        id: 'samples',
        label: 'Samples Area',
        shortHint: 'Known Salts / Unknown Sachets',
        icon: ScrollText,
        group: 'Samples & Practicals',
      },
      {
        id: 'experiments',
        label: 'Practical Guides',
        shortHint: 'Worked Manual Examples',
        icon: ScrollText,
        group: 'Samples & Practicals',
      },
      {
        id: 'codeblocks',
        label: 'Apparatus Code Blocks',
        shortHint: 'Programmable Lab',
        icon: Blocks,
        group: 'Samples & Practicals',
      },
      {
        id: 'docs',
        label: 'Lab Documentation',
        shortHint: 'Workflow & Reference',
        icon: BookOpen,
        group: 'Documentation',
      },
    ],
  },
  'motion-3d': {
    appId: 'motion-3d',
    title: '3D Motion Visualizer Extended',
    subtitle: '3D Scene & Plot Studio (PRO)',
    defaultSubView: 'frames',
    items: [
      { id: 'home', label: '3D Projects Home', icon: FolderOpen, group: 'Studio' },
      { id: 'view3d', label: '3D Viewport', icon: Box, group: 'Individual Views' },
      { id: 'plot-studio', label: '2D/3D Plot Engine', icon: Activity, group: 'Individual Views' },
      { id: 'frames', label: 'Reference Frames', icon: Compass, group: 'Individual Views' },
      { id: 'interpret', label: 'AI Context Split', icon: Sparkles, group: 'Individual Views' },
      { id: 'motion', label: 'Easy Motion & Paths', icon: PlayCircle, group: 'Individual Views' },
      { id: 'slice2d', label: '2D Cross-Section', icon: SquareDashedBottomCode, group: 'Individual Views' },
      { id: 'plane', label: 'Slice Plane', icon: Compass, group: 'Individual Views' },
      { id: 'blocks', label: 'Motion Blocks', icon: Blocks, group: 'Individual Views' },
      { id: 'nodes', label: 'Node Flow', icon: Network, group: 'Individual Views' },
      { id: 'objects', label: '3D Scene Objects', icon: Sliders, group: 'Individual Views' },
      { id: 'docs', label: 'Documentation', icon: BookOpen, group: 'Documentation' },
    ],
  },
  calendar: {
    appId: 'calendar',
    title: 'Academic Calendar',
    subtitle: 'Schedule & Test Dates',
    defaultSubView: 'calendar',
    items: [
      {
        id: 'calendar',
        label: 'Monthly Calendar',
        shortHint: 'Grid & Recurrences',
        icon: Calendar,
        group: 'Views',
      },
      {
        id: 'exam-master',
        label: 'Exam Master',
        shortHint: 'Official Test Dates',
        icon: CalendarClock,
        group: 'Views',
      },
      {
        id: 'attendance',
        label: 'Attendance Calculator',
        shortHint: 'Holidays & Future Planner',
        icon: CheckSquare,
        group: 'Views',
      },
    ],
  },
  'my-schedules': {
    appId: 'my-schedules',
    title: 'My Schedules · DB',
    subtitle: 'Events, Practicals & Marks (PRO)',
    defaultSubView: 'tables',
    items: [
      { id: 'tables', label: 'All Schedule Tables', icon: Table2, group: 'Databases' },
      { id: 'practical', label: 'Pre-Board Practicals', icon: FlaskConical, group: 'Quick Views' },
      { id: 'sports', label: 'Sports Day Events', icon: Target, group: 'Quick Views' },
      { id: 'marks-calc', label: 'Marks & % Calculator', icon: Sigma, group: 'Calculators' },
    ],
  },
  'biology-lab': {
    appId: 'biology-lab',
    title: 'Biology Virtual Lab',
    subtitle: 'Class 9–12 & Microscopy',
    defaultSubView: 'bench',
    items: [
      { id: 'bench', label: 'Bio Lab Stage', icon: Microscope, group: 'Benches' },
      { id: 'observations', label: '3-Row Observation Log', icon: Table2, group: 'Benches' },
      { id: 'docs', label: 'Biology Practical Guide', icon: BookOpen, group: 'Documentation' },
    ],
  },
  'exam-tracker': {
    appId: 'exam-tracker',
    title: 'ExamLedger',
    subtitle: 'Exam Tracker & Priority',
    defaultSubView: 'overview',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'Workspace' },
      { id: 'records', label: 'Exam Records', icon: FileStack, group: 'Workspace' },
      { id: 'calendar', label: 'Calendar', icon: Calendar, group: 'Workspace' },
      { id: 'analytics', label: 'Analytics', icon: BarChart3, group: 'Workspace' },
      { id: 'planner', label: 'Study Planner', icon: Target, group: 'Workspace' },
      { id: 'clock', label: 'Study Clock', icon: Clock, group: 'Workspace' },
      { id: 'vault', label: 'Study Vault', icon: FolderOpen, group: 'Workspace' },
    ],
  },
  whiteboards: {
    appId: 'whiteboards',
    title: 'ASAN Paper',
    subtitle: 'Scientific Whiteboard (PRO)',
    defaultSubView: 'home',
    items: [
      { id: 'home', label: 'Whiteboards Home', icon: FolderOpen, group: 'Workspace' },
      { id: 'ink', label: 'Ink & Pen', icon: PenTool, group: 'Studio Modes' },
      { id: 'geometry', label: 'Geometry Box', icon: Compass, group: 'Studio Modes' },
      { id: 'shapes', label: 'Shapes & Lab', icon: Shapes, group: 'Studio Modes' },
      { id: 'tables', label: 'Tables & Graphs', icon: Table2, group: 'Studio Modes' },
      { id: 'insert', label: 'Insert & Printout', icon: FileUp, group: 'Studio Modes' },
      { id: 'paper', label: 'Paper Templates', icon: FileText, group: 'Studio Modes' },
      { id: 'docs', label: 'Whiteboard Guide', icon: BookOpen, group: 'Documentation' },
    ],
  },
  tasks: {
    appId: 'tasks',
    title: 'My Tasks',
    subtitle: 'Study Task Filters',
    defaultSubView: 'all',
    items: [
      { id: 'all', label: 'All Tasks', icon: LayoutList, group: 'Status Filter' },
      { id: 'todo', label: 'To Do', icon: CheckSquare, group: 'Status Filter' },
      { id: 'in_progress', label: 'In Progress', icon: PlayCircle, group: 'Status Filter' },
      { id: 'done', label: 'Completed', icon: CheckCircle2, group: 'Status Filter' },
    ],
  },
  notes: {
    appId: 'notes',
    title: 'My Notes',
    subtitle: 'OneNote A4 Studio',
    defaultSubView: 'home',
    items: [
      {
        id: 'home',
        label: 'Notebooks Home',
        icon: FolderOpen,
        group: 'Workspace',
      },
      {
        id: 'notebooks',
        label: 'Notebooks & Pages',
        icon: BookOpen,
        group: 'Workspace',
        scrollTargetId: 'supernav-notes-notebooks',
      },
      {
        id: 'editor',
        label: 'A4 Page Editor',
        icon: PenTool,
        group: 'Workspace',
        scrollTargetId: 'supernav-notes-editor',
      },
      {
        id: 'export',
        label: 'PDF & Vault Export',
        icon: Share2,
        group: 'Workspace',
        scrollTargetId: 'supernav-notes-actions',
      },
      {
        id: 'docs',
        label: 'Notes Guide',
        icon: BookOpen,
        group: 'Documentation',
      },
    ],
  },
  timers: {
    appId: 'timers',
    title: 'Focus Timers',
    subtitle: 'Exams, Stopwatch & Logs',
    defaultSubView: 'test',
    items: [
      { id: 'test', label: 'Test Timers', icon: Timer, group: 'Modes' },
      { id: 'countdowns', label: 'Exam Countdowns', icon: CalendarClock, group: 'Modes' },
      { id: 'basic', label: 'Basic Timers', icon: Clock, group: 'Modes' },
      { id: 'stopwatch', label: 'Stopwatch (µs)', icon: Gauge, group: 'Modes' },
      { id: 'study-logger', label: 'Study Time Logger', icon: BarChart3, group: 'Modes' },
    ],
  },
  'formula-calculator': {
    appId: 'formula-calculator',
    title: 'Universal Equation Solver',
    subtitle: '488 Formulas · CAS · Multi-Step',
    defaultSubView: 'solver',
    items: [
      { id: 'solver', label: 'Main Solver', icon: FunctionSquare, group: 'Solver Studio' },
      { id: 'multistep', label: 'Multi-Step Generator', icon: Layers, group: 'Solver Studio' },
      { id: 'diagram', label: 'Diagram & FBD', icon: Compass, group: 'Solver Studio' },
      { id: 'blocks', label: 'Scratch Blocks', icon: Blocks, group: 'Solver Studio' },
      { id: 'graph-vectors', label: 'Graphs & Vectors', icon: Activity, group: 'Tools' },
      { id: 'iupac-quiz', label: 'IUPAC & 3D Lab', icon: FlaskConical, group: 'Tools' },
      { id: 'jee-patterns', label: 'JEE Patterns', icon: Sparkles, group: 'Tools' },
      { id: 'vault', label: 'Formula Vault', icon: Library, group: 'Reference' },
      { id: 'docs', label: 'Docs & Root Book', icon: BookOpen, group: 'Reference' },
      { id: 'library', label: 'Contributor Library', icon: Database, group: 'Reference' },
    ],
  },
  'specialized-calculators': {
    appId: 'specialized-calculators',
    title: 'Specialized Equation Solver',
    subtitle: 'Experimental · 6 Engines',
    defaultSubView: 'calculus',
    items: [
      { id: 'calculus', label: 'Calculus', icon: Sigma, group: 'Domains' },
      { id: 'coordinate', label: 'Coordinate Geometry', icon: Compass, group: 'Domains' },
      { id: 'algebra', label: 'Algebra & Matrices', icon: Braces, group: 'Domains' },
      { id: 'vector3d', label: 'Vector & 3D Geometry', icon: Box, group: 'Domains' },
      { id: 'trigonometry', label: 'Trigonometry', icon: Triangle, group: 'Domains' },
      { id: 'param-extended', label: 'Param Calculator (Extended)', icon: Sliders, group: 'Experimental' },
    ],
  },
  forum: {
    appId: 'forum',
    title: 'Study Forum',
    subtitle: 'Q&A Arena & Study Groups',
    defaultSubView: 'all',
    items: [
      { id: 'all', label: 'All Room Posts', icon: Users, group: 'Post Filter' },
      { id: 'question', label: 'Questions Only', icon: HelpCircle, group: 'Post Filter' },
      { id: 'message', label: 'Discussions', icon: MessageSquare, group: 'Post Filter' },
      { id: 'unsolved', label: 'Unsolved Arena', icon: Filter, group: 'Resolution' },
    ],
  },
  messages: {
    appId: 'messages',
    title: 'Tool Mail',
    subtitle: 'In-App Study Mail',
    defaultSubView: 'inbox',
    items: [
      { id: 'inbox', label: 'Inbox', icon: Inbox, group: 'Mailboxes' },
      { id: 'public', label: 'Public Board', icon: Users, group: 'Mailboxes' },
      { id: 'self', label: 'Self Archive', icon: Archive, group: 'Mailboxes' },
      { id: 'sent', label: 'Sent Mail', icon: Send, group: 'Mailboxes' },
      { id: 'compose', label: 'Compose Mail', icon: PlusSquare, group: 'Actions' },
    ],
  },
  'study-materials': {
    appId: 'study-materials',
    title: 'Study Material Notes',
    subtitle: 'Repository & Media',
    defaultSubView: 'all',
    items: [
      { id: 'all', label: 'All Materials', icon: FolderOpen, group: 'Media Filter' },
      { id: 'pdf', label: 'PDF & Booklets', icon: FileText, group: 'Media Filter' },
      { id: 'photo', label: 'Photos & Scans', icon: Image, group: 'Media Filter' },
      { id: 'video', label: 'Video Lectures', icon: Video, group: 'Media Filter' },
      { id: 'recording', label: 'Audio Recordings', icon: Volume2, group: 'Media Filter' },
      { id: 'word', label: 'Word Docs', icon: FileText, group: 'Media Filter' },
      { id: 'excel', label: 'Excel Sheets', icon: FileSpreadsheet, group: 'Media Filter' },
      { id: 'ppt', label: 'Presentations', icon: Layers, group: 'Media Filter' },
      { id: 'text', label: 'Text Notes', icon: ScrollText, group: 'Media Filter' },
    ],
  },
  'pdf-tool': {
    appId: 'pdf-tool',
    title: 'PDF Booklet Studio',
    subtitle: 'A4 Imposition & Scans',
    defaultSubView: 'home',
    items: [
      { id: 'home', label: 'PDF Projects Home', icon: FolderOpen, group: 'Workspace' },
      { id: 'scroll', label: 'Continuous Sheet View', icon: Layers, group: 'Layout' },
      { id: 'single', label: 'Single Sheet Focus', icon: FileText, group: 'Layout' },
      { id: 'camera', label: 'Camera / Page Scan', icon: Camera, group: 'Import' },
      { id: 'docs', label: 'Studio Documentation', icon: BookOpen, group: 'Documentation' },
    ],
  },
  workspace: {
    appId: 'workspace',
    title: 'Encrypted Vault',
    subtitle: 'AES-256-GCM Storage',
    defaultSubView: 'vault',
    items: [
      {
        id: 'vault',
        label: 'Encrypted Files',
        icon: Cloud,
        group: 'Sections',
        scrollTargetId: 'supernav-workspace-vault',
      },
      {
        id: 'sheets',
        label: 'CSV Sheets & Schedules',
        icon: FileSpreadsheet,
        group: 'Sections',
        scrollTargetId: 'supernav-workspace-sheets',
      },
      {
        id: 'rooms',
        label: 'Instant Study Room',
        icon: Video,
        group: 'Sections',
        scrollTargetId: 'supernav-workspace-rooms',
      },
      {
        id: 'docs',
        label: 'Document Writer',
        icon: FileText,
        group: 'Sections',
        scrollTargetId: 'supernav-workspace-docs',
      },
    ],
  },
  subscriptions: {
    appId: 'subscriptions',
    title: 'Subscriptions & Plans',
    subtitle: 'Membership & Keys',
    defaultSubView: 'plans',
    items: [
      {
        id: 'plans',
        label: 'Pro & Elite Plans',
        icon: Sparkles,
        group: 'Sections',
        scrollTargetId: 'supernav-subscriptions-plans',
      },
      {
        id: 'apps',
        label: 'Repository & App Access',
        icon: CreditCard,
        group: 'Sections',
        scrollTargetId: 'supernav-subscriptions-apps',
      },
      {
        id: 'history',
        label: 'Refunds & Point Ledger',
        icon: History,
        group: 'Sections',
        scrollTargetId: 'supernav-subscriptions-history',
      },
    ],
  },
  plans: {
    appId: 'plans',
    title: 'Settings & Studio',
    subtitle: 'Account & Preferences',
    defaultSubView: 'account',
    items: [
      {
        id: 'navigation',
        label: 'Sidenav & Animations',
        icon: PanelLeft,
        group: 'Preferences',
        scrollTargetId: 'supernav-plans-navigation',
      },
      {
        id: 'dashboard',
        label: 'Dashboard Layout',
        icon: LayoutDashboard,
        group: 'Preferences',
        scrollTargetId: 'supernav-plans-dashboard',
      },
      {
        id: 'labs',
        label: 'Lab Layouts & Tools',
        icon: FlaskConical,
        group: 'Preferences',
        scrollTargetId: 'supernav-plans-labs',
      },
      {
        id: 'account',
        label: 'Personalize Account',
        icon: Palette,
        group: 'Preferences',
        scrollTargetId: 'supernav-plans-account',
      },
      {
        id: 'tiers',
        label: 'Plan Overview & Keys',
        icon: KeyRound,
        group: 'Preferences',
        scrollTargetId: 'supernav-plans-tiers',
      },
      {
        id: 'permissions',
        label: 'Vault Permissions',
        icon: Shield,
        group: 'Preferences',
        scrollTargetId: 'supernav-plans-permissions',
      },
      {
        id: 'devices',
        label: 'Stopwatch & Least Counts',
        icon: Gauge,
        group: 'Preferences',
        scrollTargetId: 'supernav-plans-devices',
      },
      {
        id: 'shortcuts',
        label: 'Keyboard Shortcuts',
        icon: Keyboard,
        group: 'Preferences',
        scrollTargetId: 'supernav-plans-shortcuts',
      },
    ],
  },
  'contributor-console': {
    appId: 'contributor-console',
    title: "Contributors' Console",
    subtitle: 'Modular Content Studio',
    defaultSubView: 'hub',
    items: [
      { id: 'hub', label: 'Contribution Hub', icon: LayoutDashboard, group: 'Studio' },
      { id: 'calculator-equations', label: 'Calculator Equations', icon: Sigma, group: 'Modules' },
      { id: 'exam-syllabus', label: 'Exam Syllabus Packs', icon: CalendarClock, group: 'Modules' },
      { id: 'study-notes', label: 'Study Material Notes', icon: FolderOpen, group: 'Modules' },
      { id: 'chem-observations', label: 'Chemistry Observations', icon: FlaskConical, group: 'Modules' },
      { id: 'physics-lab', label: 'Physics Lab Practicals', icon: Microscope, group: 'Modules' },
      { id: 'computer-lab', label: 'Computer Lab Problems', icon: Code2, group: 'Modules' },
      { id: 'questions-base', label: 'Questions Base (Dev)', icon: HelpCircle, group: 'Drafting (vNext)' },
    ],
  },
  admin: {
    appId: 'admin',
    title: 'Admin Console',
    subtitle: 'Moderation & Approvals',
    defaultSubView: 'countdowns',
    items: [
      {
        id: 'countdowns',
        label: 'Exam Countdowns',
        icon: CalendarClock,
        group: 'Admin Panels',
        scrollTargetId: 'supernav-admin-countdowns',
      },
      {
        id: 'refunds',
        label: 'Refund Approvals',
        icon: Coins,
        group: 'Admin Panels',
        scrollTargetId: 'supernav-admin-refunds',
      },
      {
        id: 'users',
        label: 'Users & Contributors',
        icon: ShieldCheck,
        group: 'Admin Panels',
        scrollTargetId: 'supernav-admin-users',
      },
      {
        id: 'materials',
        label: 'Materials & Purchases',
        icon: Receipt,
        group: 'Admin Panels',
        scrollTargetId: 'supernav-admin-materials',
      },
    ],
  },
  super: {
    appId: 'super',
    title: 'Super Console',
    subtitle: 'System Controls & Economy',
    defaultSubView: 'users',
    items: [
      {
        id: 'users',
        label: 'Users & Points',
        icon: Crown,
        group: 'Super Controls',
        scrollTargetId: 'supernav-super-users',
      },
      {
        id: 'rewards',
        label: 'Reward Rules',
        icon: Settings2,
        group: 'Super Controls',
        scrollTargetId: 'supernav-super-rewards',
      },
      {
        id: 'ledger',
        label: 'Audit Ledger',
        icon: Database,
        group: 'Super Controls',
        scrollTargetId: 'supernav-super-ledger',
      },
      {
        id: 'coupons',
        label: 'Coupons Manager',
        icon: Ticket,
        group: 'Super Controls',
        scrollTargetId: 'supernav-super-coupons',
      },
      {
        id: 'keys',
        label: 'License Keys',
        icon: KeyRound,
        group: 'Super Controls',
        scrollTargetId: 'supernav-super-keys',
      },
    ],
  },
  'study-pulse': {
    appId: 'study-pulse',
    title: 'StudyPulse',
    subtitle: 'Telemetry & Forecast',
    defaultSubView: 'q',
    items: [
      { id: 'profile', label: 'Student Profile', shortHint: '11-Trait Calibration', icon: Sliders, group: 'Calibration' },
      { id: 'q', label: 'Plan vs Reality', shortHint: '10 Questions & Habits', icon: ListChecks, group: 'Daily Log' },
      { id: 'blocks', label: 'Time-Block Ledger', shortHint: 'Planned vs Actual Slots', icon: Clock, group: 'Daily Log' },
      { id: 'tests', label: 'Recent Tests', shortHint: 'MRQ & Error Log', icon: BarChart3, group: 'Assessments' },
      { id: 'exams', label: 'Future Exams', shortHint: 'APF Pressure Load', icon: Compass, group: 'Assessments' },
      { id: 'weather', label: 'Weather & Climate', shortHint: 'Open-Meteo Index', icon: Cloud, group: 'Context' },
      { id: 'history', label: 'Regularity Log', shortHint: 'CRQ & Streaks', icon: History, group: 'Context' },
      { id: 'trends', label: 'Trends & Graphs', shortHint: 'PQ & Weather Charts', icon: TrendingUp, group: 'Context' },
    ],
  },
  more: {
    appId: 'more',
    title: 'More Features',
    subtitle: 'Upcoming Roadmap',
    defaultSubView: 'All',
    items: [
      { id: 'All', label: 'All Roadmap Modules', icon: Sparkles, group: 'Roadmap Tier' },
      { id: 'Pro', label: 'Pro Modules', icon: Crown, group: 'Roadmap Tier' },
      { id: 'Contributor', label: 'Contributor Tools', icon: Users, group: 'Roadmap Tier' },
    ],
  },
};

export interface SuperNavAction {
  appId: NavSection;
  subId: string;
  nonce: number;
}

interface SuperNavContextValue {
  subViewByApp: Partial<Record<string, string>>;
  lastAction: SuperNavAction | null;
  forceExpandAppsRail: boolean;
  setForceExpandAppsRail: React.Dispatch<React.SetStateAction<boolean>>;
  getActiveSubView: (appId: NavSection) => string;
  isSubItemActive: (appId: NavSection, itemId: string) => boolean;
  setAppSubView: (appId: NavSection, subId: string, opts?: { triggerAction?: boolean }) => void;
  ensureDefaultSubView: (appId: NavSection) => void;
}

const SuperNavContext = createContext<SuperNavContextValue | null>(null);

export const SuperNavProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [subViewByApp, setSubViewByApp] = useState<Partial<Record<string, string>>>({
    'computer-lab': 'home',
    'physics-lab': 'home',
    'physics-lab:mode': 'apparatus',
    'chemistry-lab': 'home',
    'motion-3d': 'home',
    'pdf-tool': 'home',
    'exam-tracker': 'overview',
    whiteboards: 'home',
    notes: 'home',
    'contributor-console': 'hub',
    'study-pulse': 'q',
  });
  const [lastAction, setLastAction] = useState<SuperNavAction | null>(null);
  const [forceExpandAppsRail, setForceExpandAppsRail] = useState(false);

  const getActiveSubView = useCallback(
    (appId: NavSection) => {
      return subViewByApp[appId] ?? SUPERNAV_MENUS[appId]?.defaultSubView ?? '';
    },
    [subViewByApp]
  );

  const isSubItemActive = useCallback(
    (appId: NavSection, itemId: string) => {
      if (appId === 'physics-lab' && itemId.startsWith('mode:')) {
        const currentMode = subViewByApp['physics-lab:mode'] || 'apparatus';
        return itemId === `mode:${currentMode}`;
      }
      const active = subViewByApp[appId] ?? SUPERNAV_MENUS[appId]?.defaultSubView ?? '';
      return active === itemId;
    },
    [subViewByApp]
  );

  const setAppSubView = useCallback(
    (appId: NavSection, subId: string, opts?: { triggerAction?: boolean }) => {
      if (appId === 'physics-lab' && subId.startsWith('mode:')) {
        const mode = subId.slice(5) || 'apparatus';
        setSubViewByApp((prev) => ({
          ...prev,
          'physics-lab:mode': mode,
          'physics-lab': prev['physics-lab'] === 'home' || prev['physics-lab'] === 'docs' ? 'vernier' : prev['physics-lab'] || 'vernier',
        }));
      } else {
        setSubViewByApp((prev) => ({ ...prev, [appId]: subId }));
      }
      const menu = SUPERNAV_MENUS[appId];
      const item = menu?.items.find((i) => i.id === subId);
      if (item?.scrollTargetId && typeof document !== 'undefined') {
        requestAnimationFrame(() => {
          const el = document.getElementById(item.scrollTargetId!);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      }
      if (opts?.triggerAction !== false) {
        setLastAction({ appId, subId, nonce: Date.now() + Math.random() });
      }
    },
    []
  );

  const ensureDefaultSubView = useCallback((appId: NavSection) => {
    const cfg = SUPERNAV_MENUS[appId];
    if (!cfg) return;
    setSubViewByApp((prev) => {
      if (prev[appId]) return prev;
      return { ...prev, [appId]: cfg.defaultSubView };
    });
    // Collapse apps rail to icon thumbnail when a multi-function app is selected
    setForceExpandAppsRail(false);
  }, []);

  const value = useMemo<SuperNavContextValue>(
    () => ({
      subViewByApp,
      lastAction,
      forceExpandAppsRail,
      setForceExpandAppsRail,
      getActiveSubView,
      isSubItemActive,
      setAppSubView,
      ensureDefaultSubView,
    }),
    [
      subViewByApp,
      lastAction,
      forceExpandAppsRail,
      getActiveSubView,
      isSubItemActive,
      setAppSubView,
      ensureDefaultSubView,
    ]
  );

  return <SuperNavContext.Provider value={value}>{children}</SuperNavContext.Provider>;
};

export function useSuperNav(): SuperNavContextValue {
  const ctx = useContext(SuperNavContext);
  if (!ctx) {
    throw new Error('useSuperNav must be used inside SuperNavProvider');
  }
  return ctx;
}
