import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Brain,
  Compass,
  MapPin,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Sliders,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useSuperNav } from '../context/SuperNavContext';
import {
  EXAM_LEDGER_UPDATED_EVENT,
  ddMmYyyyToIso,
  readCachedExamLedgerRecords,
} from '../lib/examLedgerSync';
import {
  WEATHER_PREFS_UPDATED_EVENT,
  loadWeatherPrefs,
  saveWeatherPrefs,
} from '../lib/workspacePrefs';
import {
  WORKSPACE_STATES_HYDRATED_EVENT,
  getHydratedWorkspaceState,
  registerWorkspaceLocalMirror,
  saveWorkspaceStateToDb,
} from '../lib/workspaceStateSync';
import type {
  CalendarEventItem,
  ExamCountdownItem,
  ExamScheduleItem,
  NavSection,
  StudyLogItem,
  StudyTask,
} from '../types';

import { StudyPulseTrendsSection } from './StudyPulseTrendsSection';
import { StudyAdvisorPanel } from './StudyAdvisorPanel';

export type StudyPulseTabId =
  | 'profile'
  | 'q'
  | 'blocks'
  | 'tests'
  | 'exams'
  | 'weather'
  | 'history'
  | 'trends';

type SeasonalTrait =
  | 'winter_slump'
  | 'winter_boost'
  | 'summer_slump'
  | 'both_sensitive'
  | 'neutral';
type RainTrait = 'rain_drain' | 'rain_boost' | 'neutral';
type HumidityTrait = 'humid_drain' | 'mild' | 'neutral';
type HolidayTrait = 'boost' | 'adverse' | 'neutral';
type StiffnessType = 'rigid' | 'semi' | 'flexible';
type ChronotypeType = 'early_bird' | 'daytime' | 'night_owl';
type PressureTrait = 'clutch' | 'balanced' | 'anxious';
type PlanningTrait =
  | 'overplanner'
  | 'procrastinator'
  | 'overrunner'
  | 'distractible'
  | 'disciplined';
type LearningStyle = 'practice_first' | 'concept_first' | 'mixed';
type CapacityTier = 'light' | 'standard' | 'intensive';
type DayTypeOption = 'auto' | 'regular' | 'holiday';

export interface StudyPulseProfile {
  calibrated: boolean;
  seasonalTrait: SeasonalTrait;
  rainTrait: RainTrait;
  humidityTrait: HumidityTrait;
  holidayTrait: HolidayTrait;
  stiffness: StiffnessType;
  defaultTravelMins: number;
  chronotype: ChronotypeType;
  pressureTrait: PressureTrait;
  planningTrait: PlanningTrait;
  learningStyle: LearningStyle;
  capacityTier: CapacityTier;
}

export interface StudyPulsePlanVsReality {
  plannedHours: number;
  plannedTasks: number;
  actualTasks: number;
  scheduleAdherence: number;
  tuitionTravelMins: number;
  stiffness: StiffnessType;
  dayType: DayTypeOption;
}

export interface StudyPulseAnswers {
  studyHours: number;
  distractionMins: number;
  syllabusCompletion: number;
  activeRecallPct: number;
  focusBlockMins: number;
  sleepHours: number;
  cognitiveClarity: number;
  emotionalReg: number;
  revisionPct: number;
  envErgonomics: number;
}

export interface StudyPulseTimeBlock {
  id: string;
  topic: string;
  plannedMins: number;
  actualMins: number;
  status:
    | 'Completed On Time'
    | 'Overran Time'
    | 'Cut Short'
    | 'Skipped'
    | 'Switched Task';
  reason: string;
}

export interface StudyPulseCustomCriterion {
  id: string;
  name: string;
  weight: number;
  type: 'positive' | 'negative';
  score: number;
}

export interface StudyPulseTestRecord {
  id: string;
  subject: string;
  chapter: string;
  date: string;
  obtained: number;
  max: number;
  errorType: string;
  source?: 'manual' | 'exam-ledger';
}

export interface StudyPulseExamPlan {
  id: string;
  name: string;
  date: string;
  readiness: number;
  weight: number;
  source?: 'manual' | 'workspace';
}

export interface StudyPulseWeatherDaily {
  date: string;
  maxT: number;
  minT: number;
  hum: number;
  rain: number;
  code: number;
}

export interface StudyPulseWeatherState {
  city: string;
  latitude?: number;
  longitude?: number;
  climateControlled: 'no' | 'yes';
  current: {
    temp: number;
    apparent: number;
    humidity: number;
    rain: number;
    code: number;
    wind: number;
  };
  daily: StudyPulseWeatherDaily[];
  liveLoaded: boolean;
}

export interface StudyPulseHistoryEntry {
  date: string;
  plannedHours: number;
  travelMins: number;
  studyHours: number;
  distractionMins: number;
  efficiency: number;
  effectiveness: number;
  tmq: number;
  pq: number;
  erq: number;
  piq: number;
  weather?: {
    temp: number;
    humidity: number;
    rain: number;
    code: number;
    comfort?: number;
  };
}

export interface StudyPulseState {
  profile: StudyPulseProfile;
  planVsReality: StudyPulsePlanVsReality;
  answers: StudyPulseAnswers;
  timeBlocks: StudyPulseTimeBlock[];
  customCriteria: StudyPulseCustomCriterion[];
  tests: StudyPulseTestRecord[];
  exams: StudyPulseExamPlan[];
  weather: StudyPulseWeatherState;
  history: StudyPulseHistoryEntry[];
}

interface StudyPulseViewProps {
  userKey: string;
  tasks: StudyTask[];
  events: CalendarEventItem[];
  exams: ExamScheduleItem[];
  countdowns: ExamCountdownItem[];
  studyLogs: StudyLogItem[];
  onNavigate: (section: NavSection) => void;
}

const clamp = (v: number, min = 0, max = 100) => Math.max(min, Math.min(max, v));
const round = (v: number, d = 0) => Number(v.toFixed(d));

function localDateStr(offsetDays = 0): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + offsetDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysBetween(dateStrA: string, dateStrB: string): number {
  const a = new Date(`${dateStrA}T00:00:00`);
  const b = new Date(`${dateStrB}T00:00:00`);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

function isWeekendDate(dateStr: string): boolean {
  const day = new Date(`${dateStr}T00:00:00`).getDay();
  return day === 0 || day === 6;
}

function dayNameShort(dateStr: string): string {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'short',
  });
}

function wmoDesc(code: number): string {
  const map: Record<number, string> = {
    0: 'Clear Sky',
    1: 'Mainly Clear',
    2: 'Partly Cloudy',
    3: 'Overcast',
    45: 'Fog',
    48: 'Rime Fog',
    51: 'Light Drizzle',
    53: 'Drizzle',
    55: 'Dense Drizzle',
    61: 'Light Rain',
    63: 'Moderate Rain',
    65: 'Heavy Rain',
    71: 'Light Snow',
    73: 'Snow',
    75: 'Heavy Snow',
    80: 'Rain Showers',
    81: 'Mod. Showers',
    82: 'Violent Showers',
    95: 'Thunderstorm',
    96: 'Storm + Hail',
    99: 'Severe Storm',
  };
  return map[code] || 'Mixed Conditions';
}

interface QuestionMeta {
  id: keyof StudyPulseAnswers;
  num: string;
  title: string;
  hint: string;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
}

const QUESTIONS_META: QuestionMeta[] = [
  {
    id: 'studyHours',
    num: 'Q1',
    title: 'Actual Focused Study Duration',
    hint: 'What realistically happened: pure focused hours today',
    min: 0,
    max: 14,
    step: 0.5,
    format: (v) => `${v} hrs`,
  },
  {
    id: 'distractionMins',
    num: 'Q2',
    title: 'Time Spent on Distraction',
    hint: 'Unplanned phone, social media & drift during intended blocks',
    min: 0,
    max: 300,
    step: 5,
    format: (v) => `${v} mins`,
  },
  {
    id: 'syllabusCompletion',
    num: 'Q3',
    title: 'Planned Syllabus / Target Depth Achieved',
    hint: "Realistic % of today's planned depth & deliverables met",
    min: 0,
    max: 100,
    step: 5,
    format: (v) => `${v}%`,
  },
  {
    id: 'activeRecallPct',
    num: 'Q4',
    title: 'Active Recall & Problem-Solving Share',
    hint: '% time spent solving/testing vs passive reading',
    min: 0,
    max: 100,
    step: 5,
    format: (v) => `${v}%`,
  },
  {
    id: 'focusBlockMins',
    num: 'Q5',
    title: 'Avg. Unbroken Deep-Focus Block',
    hint: 'Realistic continuous concentration span before break',
    min: 5,
    max: 120,
    step: 5,
    format: (v) => `${v} mins`,
  },
  {
    id: 'sleepHours',
    num: 'Q6',
    title: 'Restorative Sleep Last Night',
    hint: 'Optimal cognitive recovery sits around 7–8.5 hrs',
    min: 3,
    max: 11,
    step: 0.5,
    format: (v) => `${v} hrs`,
  },
  {
    id: 'cognitiveClarity',
    num: 'Q7',
    title: 'Cognitive Clarity & Mental Energy',
    hint: '1 = brain fog/exhausted, 10 = crisp & alert',
    min: 1,
    max: 10,
    step: 1,
    format: (v) => `${v}/10`,
  },
  {
    id: 'emotionalReg',
    num: 'Q8',
    title: 'Emotional & Stress Regulation',
    hint: '1 = anxious/avoidant, 10 = calm & composed on hard topics',
    min: 1,
    max: 10,
    step: 1,
    format: (v) => `${v}/10`,
  },
  {
    id: 'revisionPct',
    num: 'Q9',
    title: 'Revision & Error-Log Follow-Through',
    hint: '% of planned revision / past-mistake review completed',
    min: 0,
    max: 100,
    step: 5,
    format: (v) => `${v}%`,
  },
  {
    id: 'envErgonomics',
    num: 'Q10',
    title: 'Study Environment Ergonomics',
    hint: 'Desk lighting, noise control, posture & clutter-free setup',
    min: 1,
    max: 10,
    step: 1,
    format: (v) => `${v}/10`,
  },
];

function defaultState(): StudyPulseState {
  return {
    profile: {
      calibrated: false,
      seasonalTrait: 'winter_slump',
      rainTrait: 'rain_drain',
      humidityTrait: 'humid_drain',
      holidayTrait: 'adverse',
      stiffness: 'semi',
      defaultTravelMins: 60,
      chronotype: 'night_owl',
      pressureTrait: 'balanced',
      planningTrait: 'overplanner',
      learningStyle: 'practice_first',
      capacityTier: 'standard',
    },
    planVsReality: {
      plannedHours: 6.5,
      plannedTasks: 6,
      actualTasks: 4,
      scheduleAdherence: 68,
      tuitionTravelMins: 60,
      stiffness: 'semi',
      dayType: 'auto',
    },
    answers: {
      studyHours: 4.5,
      distractionMins: 50,
      syllabusCompletion: 70,
      activeRecallPct: 60,
      focusBlockMins: 40,
      sleepHours: 7.0,
      cognitiveClarity: 7,
      emotionalReg: 7,
      revisionPct: 55,
      envErgonomics: 8,
    },
    timeBlocks: [
      {
        id: 'b1',
        topic: 'Physics — Rotational Motion Drills',
        plannedMins: 90,
        actualMins: 65,
        status: 'Cut Short',
        reason: 'Tuition / Commute Delay',
      },
      {
        id: 'b2',
        topic: 'Mathematics — Definite Integrals',
        plannedMins: 90,
        actualMins: 95,
        status: 'Completed On Time',
        reason: 'On Target',
      },
      {
        id: 'b3',
        topic: 'Chemistry — Organic Mechanisms Review',
        plannedMins: 60,
        actualMins: 45,
        status: 'Switched Task',
        reason: 'Fatigue / Humidity Drain',
      },
    ],
    customCriteria: [
      {
        id: 'c1',
        name: 'Used tuition commute for flashcards/revision',
        weight: 1.5,
        type: 'positive',
        score: 50,
      },
      {
        id: 'c2',
        name: 'Phone kept outside study room',
        weight: 1.5,
        type: 'positive',
        score: 75,
      },
      {
        id: 'c3',
        name: 'Time-box overrun / unplanned drifting',
        weight: 1.5,
        type: 'negative',
        score: 35,
      },
    ],
    tests: [
      {
        id: 't1',
        subject: 'Mathematics',
        chapter: 'Integration & Applications',
        date: localDateStr(-6),
        obtained: 78,
        max: 100,
        errorType: 'Time Pressure',
      },
      {
        id: 't2',
        subject: 'Physics',
        chapter: 'Rotational Motion',
        date: localDateStr(-2),
        obtained: 56,
        max: 100,
        errorType: 'Concept Gap',
      },
    ],
    exams: [
      {
        id: 'e1',
        name: 'Physics Unit Assessment',
        date: localDateStr(7),
        readiness: 58,
        weight: 1.4,
      },
      {
        id: 'e2',
        name: 'Full Term Mock Exam',
        date: localDateStr(21),
        readiness: 68,
        weight: 1.8,
      },
    ],
    weather: {
      city: 'Baseline (Click GPS or Search)',
      climateControlled: 'no',
      current: {
        temp: 22,
        apparent: 23,
        humidity: 72,
        rain: 0,
        code: 2,
        wind: 9,
      },
      daily: [
        { date: localDateStr(0), maxT: 25, minT: 16, hum: 72, rain: 0.4, code: 2 },
        { date: localDateStr(1), maxT: 24, minT: 16, hum: 78, rain: 4.5, code: 61 },
        { date: localDateStr(2), maxT: 23, minT: 15, hum: 74, rain: 1.2, code: 51 },
        { date: localDateStr(3), maxT: 25, minT: 16, hum: 62, rain: 0, code: 1 },
      ],
      liveLoaded: false,
    },
    history: [],
  };
}

function getStorageKey(userKey: string): string {
  return `asan_study_pulse_v1_${userKey || 'guest'}`;
}

function mergeWithDefault(raw: Partial<StudyPulseState> | null): StudyPulseState {
  const def = defaultState();
  if (!raw || typeof raw !== 'object') return def;
  return {
    ...def,
    ...raw,
    profile: { ...def.profile, ...(raw.profile || {}) },
    planVsReality: { ...def.planVsReality, ...(raw.planVsReality || {}) },
    answers: { ...def.answers, ...(raw.answers || {}) },
    weather: {
      ...def.weather,
      ...(raw.weather || {}),
      current: { ...def.weather.current, ...(raw.weather?.current || {}) },
      daily:
        Array.isArray(raw.weather?.daily) && raw.weather.daily.length > 0
          ? raw.weather.daily
          : def.weather.daily,
    },
    timeBlocks: Array.isArray(raw.timeBlocks) ? raw.timeBlocks : def.timeBlocks,
    customCriteria: Array.isArray(raw.customCriteria)
      ? raw.customCriteria
      : def.customCriteria,
    tests: Array.isArray(raw.tests) ? raw.tests : def.tests,
    exams: Array.isArray(raw.exams) ? raw.exams : def.exams,
    history: Array.isArray(raw.history) ? raw.history : def.history,
  };
}

function loadStudyPulseState(userKey: string): StudyPulseState {
  try {
    const dbPayload = getHydratedWorkspaceState<Partial<StudyPulseState>>(
      userKey,
      'study_pulse_state'
    );
    if (dbPayload) return mergeWithDefault(dbPayload);
    const localRaw =
      localStorage.getItem(getStorageKey(userKey)) ||
      localStorage.getItem('studypulse_v4_full_state');
    if (localRaw) {
      return mergeWithDefault(JSON.parse(localRaw) as Partial<StudyPulseState>);
    }
  } catch {
    // ignore
  }
  return defaultState();
}

function mapChronoToWeatherPref(
  c: ChronotypeType
): 'early-bird' | 'balanced' | 'night-owl' {
  if (c === 'early_bird') return 'early-bird';
  if (c === 'night_owl') return 'night-owl';
  return 'balanced';
}

function mapWeatherPrefToChrono(
  c: 'early-bird' | 'balanced' | 'night-owl'
): ChronotypeType {
  if (c === 'early-bird') return 'early_bird';
  if (c === 'night-owl') return 'night_owl';
  return 'daytime';
}

function computePersonalizedClimateComfort(
  tempC: number,
  humidity: number,
  rainMm: number,
  weatherCode: number,
  climateControlled: 'yes' | 'no',
  prof: StudyPulseProfile
): number {
  const coldGap = Math.max(0, 19 - tempC);
  const heatGap = Math.max(0, tempC - 24);
  let tempPenalty = (coldGap + heatGap) * 2.5;
  let bonus = 0;

  if (prof.seasonalTrait === 'winter_slump') {
    tempPenalty = coldGap * 4.2 + heatGap * 2.0;
  } else if (prof.seasonalTrait === 'winter_boost') {
    tempPenalty = Math.max(0, 12 - tempC) * 1.8 + heatGap * 4.0;
    if (tempC >= 12 && tempC <= 22) bonus += 4;
  } else if (prof.seasonalTrait === 'summer_slump') {
    tempPenalty = coldGap * 1.5 + heatGap * 4.3;
  } else if (prof.seasonalTrait === 'both_sensitive') {
    tempPenalty = coldGap * 3.8 + heatGap * 3.8;
  } else if (prof.seasonalTrait === 'neutral') {
    tempPenalty *= 0.35;
  }

  let humPenalty = 0;
  if (prof.humidityTrait === 'humid_drain') {
    humPenalty = Math.max(0, humidity - 60) * 0.92;
  } else if (prof.humidityTrait === 'mild') {
    humPenalty = Math.max(0, humidity - 68) * 0.65;
  } else {
    humPenalty = Math.max(0, humidity - 78) * 0.25;
  }

  const isRainyCode =
    (weatherCode >= 51 && weatherCode <= 67) ||
    (weatherCode >= 80 && weatherCode <= 99);
  const effectiveRain = Math.max(rainMm || 0, isRainyCode ? 1.5 : 0);
  let rainPenalty = 0;

  if (prof.rainTrait === 'rain_drain') {
    if (effectiveRain > 0.2) {
      rainPenalty = 4 + Math.min(14, effectiveRain * 1.6);
    }
  } else if (prof.rainTrait === 'rain_boost') {
    if (effectiveRain > 0.2 && effectiveRain < 12) bonus += 4.5;
    else if (effectiveRain >= 12) rainPenalty = 3;
  } else {
    if (effectiveRain > 4) rainPenalty = Math.min(9, effectiveRain * 0.7);
  }
  if (weatherCode >= 95) rainPenalty += 6;

  let indoorDiscomfort = tempPenalty + humPenalty;
  if (climateControlled === 'yes') {
    indoorDiscomfort *= prof.seasonalTrait === 'winter_slump' ? 0.45 : 0.3;
  }

  const totalDiscomfort = indoorDiscomfort + rainPenalty;
  return round(clamp(100 - totalDiscomfort + bonus, 20, 100), 1);
}

function getArchetypeSummary(p: StudyPulseProfile): string {
  const stf: Record<StiffnessType, string> = {
    rigid: 'Rigid Sched',
    semi: 'Semi-Flex',
    flexible: 'Flexible',
  };
  const hum =
    p.humidityTrait === 'humid_drain'
      ? 'Humid-Sens'
      : p.rainTrait === 'rain_drain'
      ? 'Rain-Sens'
      : 'Climate-Steady';
  const hol: Record<HolidayTrait, string> = {
    boost: 'Holiday+',
    adverse: 'Holiday-',
    neutral: 'Holiday=',
  };
  return `${stf[p.stiffness]} · ${p.defaultTravelMins}m Commute · ${hum} · ${hol[p.holidayTrait]}`;
}

type TagTone = 'good' | 'warn' | 'bad' | 'info' | 'purple';

interface SuggestionItem {
  severity: 'crit' | 'warn' | 'good' | 'info';
  title: string;
  badge: string;
  body: string;
  actionLabel?: string;
  actionNav?: NavSection;
}

interface PredictionDay {
  dayOffset: number;
  date: string;
  dayName: string;
  isWknd: boolean;
  efficiency: number;
  effectiveness: number;
  pq: number;
  erq: number;
  piq: number;
  tmq: number;
  realisticHrs: number;
  apf: number;
  fcComfort: number;
  fc: StudyPulseWeatherDaily;
  outlook: string;
  outlookTone: TagTone;
}

interface ModelEvaluation {
  efficiency: number;
  effectiveness: number;
  pq: number;
  erq: number;
  piq: number;
  tmq: number;
  crq: number;
  mrq: number;
  pri: number;
  esq: number;
  apf: number;
  plannedHrs: number;
  actualHrs: number;
  distHrs: number;
  travelHrs: number;
  travelMins: number;
  stiffness: StiffnessType;
  isTodayHoliday: boolean;
  hourFulfillPct: number;
  taskFulfillPct: number;
  timeEstAccuracy: number;
  planningBias: string;
  biasTone: TagTone;
  calibratedCapacityHrs: number;
  distractionRatio: number;
  customScore: number;
  weatherComfortToday: number;
  streak: number;
  predConfidence: number;
  predictions: PredictionDay[];
  suggestions: SuggestionItem[];
}

function evaluateModel(state: StudyPulseState, refDate = localDateStr(0)): ModelEvaluation {
  const a = state.answers;
  const pvr = state.planVsReality;
  const prof = state.profile;

  const isTodayHoliday =
    pvr.dayType === 'holiday'
      ? true
      : pvr.dayType === 'regular'
      ? false
      : isWeekendDate(refDate);

  const stiffness = pvr.stiffness || prof.stiffness || 'semi';
  const travelMins = Math.max(0, Number(pvr.tuitionTravelMins) || 0);
  const travelHrs = round(travelMins / 60, 2);
  const tierRefHours =
    prof.capacityTier === 'light' ? 4.0 : prof.capacityTier === 'intensive' ? 8.5 : 6.0;

  const plannedHrs = Math.max(0.5, Number(pvr.plannedHours) || 0.5);
  const actualHrs = Number(a.studyHours) || 0;
  const distHrs = (Number(a.distractionMins) || 0) / 60;
  const plannedTasks = Math.max(1, Number(pvr.plannedTasks) || 1);
  const actualTasks = clamp(Number(pvr.actualTasks) || 0, 0, plannedTasks * 1.5);
  const scheduleAdherence = clamp(Number(pvr.scheduleAdherence) || 0, 0, 100);

  const hourFulfillPct = round(clamp((actualHrs / plannedHrs) * 100, 0, 135), 1);
  const taskFulfillPct = round(clamp((actualTasks / plannedTasks) * 100, 0, 125), 1);

  const hrDiffRatio = Math.abs(actualHrs - plannedHrs) / plannedHrs;
  let macroEstAccuracy = clamp(100 - hrDiffRatio * 100, 10, 100);
  if (
    plannedHrs > Math.max(2, tierRefHours + 2.0 - travelHrs * 0.6) &&
    actualHrs < plannedHrs * 0.8
  ) {
    macroEstAccuracy = Math.max(10, macroEstAccuracy - 10);
  }

  let blockEstAcc = macroEstAccuracy;
  let blockExecutionScore = taskFulfillPct;
  const overranBlocks: StudyPulseTimeBlock[] = [];
  const cutShortBlocks: StudyPulseTimeBlock[] = [];

  if (state.timeBlocks.length > 0) {
    let sumAcc = 0;
    let sumExec = 0;
    state.timeBlocks.forEach((b) => {
      const pm = Math.max(10, Number(b.plannedMins) || 10);
      const am = Math.max(0, Number(b.actualMins) || 0);
      const diff = Math.abs(am - pm) / pm;
      const bAcc = clamp(100 - diff * 95, 5, 100);
      let statusFactor = 1.0;
      if (b.status === 'Skipped') statusFactor = 0.15;
      else if (b.status === 'Cut Short') statusFactor = 0.65;
      else if (b.status === 'Switched Task') statusFactor = 0.55;
      else if (b.status === 'Overran Time') statusFactor = 0.82;

      sumAcc += bAcc;
      sumExec += clamp((am / pm) * 100, 0, 105) * statusFactor;
      if (b.status === 'Overran Time' || am > pm * 1.2) overranBlocks.push(b);
      if (b.status === 'Cut Short' || b.status === 'Skipped' || am < pm * 0.65) {
        cutShortBlocks.push(b);
      }
    });
    blockEstAcc = sumAcc / state.timeBlocks.length;
    blockExecutionScore = clamp(sumExec / state.timeBlocks.length, 0, 100);
  }

  const timeEstAccuracy = round(macroEstAccuracy * 0.55 + blockEstAcc * 0.45, 1);

  const gapHrs = round(plannedHrs - actualHrs, 1);
  let planningBias = 'Calibrated';
  let biasTone: TagTone = 'good';
  if (gapHrs > 1.2) {
    planningBias = `Over-Planned (+${gapHrs}h gap)`;
    biasTone = 'bad';
  } else if (gapHrs > 0.5) {
    planningBias = `Slightly Optimistic (+${gapHrs}h)`;
    biasTone = 'warn';
  } else if (gapHrs < -1.0) {
    planningBias = `Under-Scheduled (${Math.abs(gapHrs)}h extra)`;
    biasTone = 'info';
  }

  let stiffnessTMQAdjust = 0;
  if (stiffness === 'rigid') {
    if (scheduleAdherence < 75) stiffnessTMQAdjust -= (75 - scheduleAdherence) * 0.18;
    if (overranBlocks.length > 0) stiffnessTMQAdjust -= 3.0;
  } else if (stiffness === 'flexible') {
    if (
      (prof.planningTrait === 'procrastinator' || prof.holidayTrait === 'adverse') &&
      scheduleAdherence < 70
    ) {
      stiffnessTMQAdjust -= 4.5;
    } else if (scheduleAdherence >= 75) {
      stiffnessTMQAdjust += 2.5;
    }
  }

  const tmq = round(
    clamp(
      timeEstAccuracy * 0.32 +
        clamp(taskFulfillPct, 0, 100) * 0.28 +
        scheduleAdherence * 0.24 +
        blockExecutionScore * 0.16 +
        stiffnessTMQAdjust,
      5,
      100
    ),
    1
  );

  const wCurr = state.weather.current;
  const wTodayDaily = state.weather.daily[0] || {
    date: refDate,
    maxT: wCurr.temp,
    minT: wCurr.temp - 4,
    rain: 0,
    hum: wCurr.humidity,
    code: wCurr.code,
  };
  const rainTodayMm = Math.max(wCurr.rain || 0, wTodayDaily.rain || 0);
  const weatherComfortToday = computePersonalizedClimateComfort(
    wCurr.temp,
    wCurr.humidity,
    rainTodayMm,
    wCurr.code,
    state.weather.climateControlled,
    prof
  );

  const commuteBaseFatigue = travelMins > 30 ? (travelMins - 30) * 0.09 : 0;
  const rainCommuteCrunch =
    travelMins >= 30 && rainTodayMm >= 1.5
      ? Math.min(9, (travelMins / 30) * 2.1 + (rainTodayMm > 8 ? 2.5 : 0))
      : 0;

  const flexClimateBonus =
    stiffness === 'flexible'
      ? 2.0
      : stiffness === 'rigid' && rainCommuteCrunch > 0
      ? -3.0
      : 0;
  const esq = round(
    clamp(a.envErgonomics * 10 * 0.58 + weatherComfortToday * 0.42 + flexClimateBonus, 10, 100),
    1
  );

  const studyMins = Math.max(30, actualHrs * 60);
  const distractionRatio = clamp(
    (a.distractionMins / (studyMins + a.distractionMins)) * 100,
    0,
    100
  );
  const distPenaltyMult = prof.planningTrait === 'distractible' ? 1.6 : 1.45;
  const distractionResistance = clamp(100 - distractionRatio * distPenaltyMult, 0, 100);

  const sleepScore =
    a.sleepHours >= 7 && a.sleepHours <= 8.5
      ? 100
      : clamp(100 - Math.abs(a.sleepHours - 7.75) * 18, 15, 100);

  const effectiveTargetHrs = Math.max(2.0, tierRefHours - travelHrs * 0.45);
  const hoursScore =
    actualHrs <= effectiveTargetHrs + 1.5
      ? clamp((actualHrs / effectiveTargetHrs) * 100, 0, 100)
      : clamp(100 - (actualHrs - (effectiveTargetHrs + 1.5)) * 7, 55, 100);

  const focusBlockScore = clamp(((a.focusBlockMins - 10) / 65) * 100, 10, 100);

  let critSum = 0;
  let critW = 0;
  state.customCriteria.forEach((c) => {
    const w = Number(c.weight) || 1;
    const val = c.type === 'positive' ? Number(c.score) : 100 - Number(c.score);
    critSum += clamp(val, 0, 100) * w;
    critW += w;
  });
  const customScore = critW > 0 ? critSum / critW : 75;

  let weightedTestSum = 0;
  let testW = 0;
  const weakChapters: (StudyPulseTestRecord & { pct: number; ageDays: number })[] = [];
  const sortedTests = [...state.tests].sort((x, y) => x.date.localeCompare(y.date));
  sortedTests.forEach((t) => {
    const pct = clamp((t.obtained / Math.max(1, t.max)) * 100, 0, 100);
    const ageDays = Math.max(0, daysBetween(t.date, refDate));
    const recencyW = Math.exp(-ageDays / 18);
    weightedTestSum += pct * recencyW;
    testW += recencyW;
    if (pct < 68 || t.errorType !== 'Strong Mastery') {
      weakChapters.push({ ...t, pct: round(pct, 1), ageDays });
    }
  });
  const mrq = testW > 0 ? round(weightedTestSum / testW, 1) : 70;
  let testTrend = 0;
  if (sortedTests.length >= 2) {
    const first = (sortedTests[0].obtained / Math.max(1, sortedTests[0].max)) * 100;
    const last =
      (sortedTests[sortedTests.length - 1].obtained /
        Math.max(1, sortedTests[sortedTests.length - 1].max)) *
      100;
    testTrend = clamp(last - first, -25, 25);
  }

  type UrgentExamInfo = StudyPulseExamPlan & { daysLeft: number; gap: number };
  const calcPressureForDate = (
    targetDate: string
  ): { apf: number; urgentExam: UrgentExamInfo | null } => {
    let totalPressure = 0;
    let urgentExam: UrgentExamInfo | null = null;
    let maxUrgency = -1;
    state.exams.forEach((ex) => {
      const daysLeft = daysBetween(targetDate, ex.date);
      if (daysLeft >= 0) {
        const gap = 100 - clamp(Number(ex.readiness), 0, 100);
        const urgency = (Number(ex.weight) * (gap + 18)) / (daysLeft + 3.5);
        totalPressure += urgency * 2.2;
        if (urgency > maxUrgency) {
          maxUrgency = urgency;
          urgentExam = { ...ex, daysLeft, gap };
        }
      }
    });
    return { apf: round(clamp(totalPressure, 0, 100), 1), urgentExam };
  };

  const todayPressure = calcPressureForDate(refDate);
  const apf = todayPressure.apf;

  const hist = [...state.history].sort((x, y) => x.date.localeCompare(y.date));
  const recent14 = hist.filter((h) => {
    const d = daysBetween(h.date, refDate);
    return d >= 0 && d <= 13;
  });
  const logDensity = clamp((recent14.length / 10) * 100, 0, 100);

  const dateSet = new Set(hist.map((h) => h.date));
  let streak = 0;
  let cursor = dateSet.has(refDate) ? 0 : -1;
  while (dateSet.has(localDateStr(cursor))) {
    streak++;
    cursor--;
  }
  const streakScore = clamp((streak / 7) * 100, 0, 100);

  let stabilityScore = 65;
  if (recent14.length >= 3) {
    const hrsArr = recent14.map((h) => h.studyHours ?? 5);
    const mean = hrsArr.reduce((s, v) => s + v, 0) / hrsArr.length;
    const std = Math.sqrt(
      hrsArr.reduce((s, v) => s + (v - mean) ** 2, 0) / hrsArr.length
    );
    stabilityScore = clamp(100 - std * 18, 25, 100);
  }

  const crq =
    hist.length === 0
      ? 42
      : round(logDensity * 0.45 + streakScore * 0.3 + stabilityScore * 0.25, 1);

  const histWithPlans = recent14.filter((h) => h.plannedHours > 0);
  const avgFulfillRatio =
    histWithPlans.length > 0
      ? histWithPlans.reduce(
          (s, h) => s + clamp(h.studyHours / h.plannedHours, 0.25, 1.25),
          0
        ) / histWithPlans.length
      : clamp(actualHrs / plannedHrs, 0.35, 1.15);

  const avgRealisticHours =
    recent14.length > 0
      ? (recent14.reduce((s, h) => s + h.studyHours, 0) + actualHrs) /
        (recent14.length + 1)
      : actualHrs;

  const travelCapacityDrag = travelHrs * 0.5;
  const calibratedCapacityHrs = round(
    clamp(
      avgRealisticHours * 0.55 +
        plannedHrs * avgFulfillRatio * 0.25 +
        (tierRefHours - travelCapacityDrag) * 0.2,
      1.5,
      11.0
    ),
    1
  );

  const driftPenalty = gapHrs > 2.0 ? (gapHrs - 2.0) * 3.5 : 0;
  const erq = round(
    clamp(
      distractionResistance * 0.26 +
        sleepScore * 0.23 +
        a.emotionalReg * 10 * 0.25 +
        a.cognitiveClarity * 10 * 0.17 +
        scheduleAdherence * 0.09 -
        driftPenalty -
        commuteBaseFatigue -
        rainCommuteCrunch * 0.7,
      8,
      100
    ),
    1
  );

  let pressureSweetSpot = 55;
  let distressSlope = 0.32;
  if (prof.pressureTrait === 'clutch') {
    pressureSweetSpot = 70;
    distressSlope = 0.2;
  } else if (prof.pressureTrait === 'anxious') {
    pressureSweetSpot = 42;
    distressSlope = 0.48;
  }

  const stiffnessPressureDrag = stiffness === 'rigid' && apf > 55 ? 3.5 : 0;
  const eustressBonus =
    apf <= pressureSweetSpot
      ? apf * 0.15
      : pressureSweetSpot * 0.15 - (apf - pressureSweetSpot) * distressSlope;
  const pri = round(
    clamp(erq * 0.72 + (100 - apf) * 0.28 + eustressBonus - stiffnessPressureDrag, 10, 100),
    1
  );

  const recallWeight =
    prof.learningStyle === 'practice_first'
      ? 0.28
      : prof.learningStyle === 'concept_first'
      ? 0.18
      : 0.24;
  const focusWeight = prof.learningStyle === 'concept_first' ? 0.26 : 0.2;
  const piq = round(
    clamp(
      a.activeRecallPct * recallWeight +
        focusBlockScore * focusWeight +
        customScore * 0.22 +
        tmq * 0.2 +
        esq * (1 - recallWeight - focusWeight - 0.42),
      5,
      100
    ),
    1
  );

  const pq = round(
    clamp(
      a.syllabusCompletion * 0.26 +
        clamp(taskFulfillPct, 0, 100) * 0.18 +
        mrq * 0.26 +
        a.revisionPct * 0.18 +
        hoursScore * 0.12 +
        testTrend * 0.22,
      0,
      100
    ),
    1
  );

  const efficiency = round(
    clamp(
      distractionResistance * 0.21 +
        focusBlockScore * 0.16 +
        a.cognitiveClarity * 10 * 0.16 +
        timeEstAccuracy * 0.15 +
        scheduleAdherence * 0.1 +
        esq * 0.12 +
        a.activeRecallPct * 0.1 +
        eustressBonus * 0.35 -
        rainCommuteCrunch * 0.65,
      5,
      99.5
    ),
    1
  );

  const effectiveness = round(
    clamp(
      clamp(taskFulfillPct, 0, 100) * 0.2 +
        a.syllabusCompletion * 0.18 +
        mrq * 0.22 +
        a.revisionPct * 0.14 +
        customScore * 0.14 +
        pri * 0.12,
      5,
      99.5
    ),
    1
  );

  let effSlope = 0;
  let eftSlope = 0;
  let tmqSlope = 0;
  if (hist.length >= 3) {
    const lastN = hist.slice(-6);
    const n = lastN.length;
    const meanX = (n - 1) / 2;
    const meanEff = lastN.reduce((s, r) => s + r.efficiency, 0) / n;
    const meanEft = lastN.reduce((s, r) => s + r.effectiveness, 0) / n;
    const meanTmq = lastN.reduce((s, r) => s + (r.tmq ?? tmq), 0) / n;
    let numEff = 0;
    let numEft = 0;
    let numTmq = 0;
    let den = 0;
    for (let i = 0; i < n; i++) {
      numEff += (i - meanX) * (lastN[i].efficiency - meanEff);
      numEft += (i - meanX) * (lastN[i].effectiveness - meanEft);
      numTmq += (i - meanX) * ((lastN[i].tmq ?? tmq) - meanTmq);
      den += (i - meanX) ** 2;
    }
    if (den > 0) {
      effSlope = clamp(numEff / den, -3.5, 3.5);
      eftSlope = clamp(numEft / den, -3.5, 3.5);
      tmqSlope = clamp(numTmq / den, -3.5, 3.5);
    }
  }

  const fatigueDrag =
    (a.sleepHours < 6 ? (6 - a.sleepHours) * 4.5 : 0) +
    (actualHrs > effectiveTargetHrs + 2.5
      ? (actualHrs - (effectiveTargetHrs + 2.5)) * 2.5
      : 0);
  const regMomentum = (crq - 50) * 0.06;
  const planCalibrationEffect =
    avgFulfillRatio < 0.72 ? -((0.72 - avgFulfillRatio) * 10) : (avgFulfillRatio - 0.75) * 4;

  const predictions: PredictionDay[] = [1, 2, 3].map((d) => {
    const futureDate = localDateStr(d);
    const isWknd = isWeekendDate(futureDate);
    const fc =
      state.weather.daily[d] ||
      state.weather.daily[state.weather.daily.length - 1] || {
        date: futureDate,
        maxT: 24,
        minT: 16,
        hum: 70,
        rain: 0,
        code: 1,
      };
    const avgFcTemp = (fc.maxT + fc.minT) / 2;
    const fcComfort = computePersonalizedClimateComfort(
      avgFcTemp,
      fc.hum ?? 65,
      fc.rain ?? 0,
      fc.code ?? 1,
      state.weather.climateControlled,
      prof
    );
    const weatherDelta = (fcComfort - weatherComfortToday) * 0.16;

    const fcRain = fc.rain ?? 0;
    const futureRainCrunch =
      travelMins >= 30 && fcRain >= 1.5 ? Math.min(8, (travelMins / 30) * 1.9) : 0;
    const futureStiffnessDrag = stiffness === 'rigid' && futureRainCrunch > 0 ? 2.5 : 0;

    let holidayEffShift = 0;
    let holidayHrsShift = 0;
    let holidayTag = '';
    if (isWknd) {
      if (prof.holidayTrait === 'boost') {
        holidayEffShift = 4.5;
        holidayHrsShift = 0.8;
        holidayTag = 'Weekend Boost';
      } else if (prof.holidayTrait === 'adverse') {
        holidayEffShift = -6.5;
        holidayHrsShift = -0.9;
        holidayTag = 'Weekend Slump Risk';
      }
    } else if (isTodayHoliday && !isWknd && prof.holidayTrait === 'adverse') {
      holidayEffShift = 2.5;
    }

    const pInfo = calcPressureForDate(futureDate);
    const pressureDelta = pInfo.apf - apf;
    const pressureEffect =
      pInfo.apf > pressureSweetSpot + 15 || erq < 60
        ? -Math.abs(pressureDelta) * 0.35 - (pInfo.apf > pressureSweetSpot + 18 ? 2.2 : 0)
        : pressureDelta * 0.24;

    const decay = d === 1 ? 1.0 : d === 2 ? 0.65 : 0.4;
    const predEff = round(
      clamp(
        efficiency +
          effSlope * d * 0.65 +
          regMomentum +
          weatherDelta +
          holidayEffShift -
          fatigueDrag * decay +
          pressureEffect +
          planCalibrationEffect * 0.4 -
          futureRainCrunch * 0.4 -
          futureStiffnessDrag,
        12,
        99
      ),
      1
    );

    const predEft = round(
      clamp(
        effectiveness +
          eftSlope * d * 0.65 +
          regMomentum * 1.15 +
          weatherDelta * 0.65 +
          holidayEffShift * 0.85 -
          fatigueDrag * 0.55 * decay +
          pressureEffect * 0.7 +
          planCalibrationEffect * 0.7 -
          futureRainCrunch * 0.25,
        12,
        99
      ),
      1
    );

    const predTMQ = round(
      clamp(
        tmq +
          tmqSlope * d * 0.6 +
          regMomentum * 0.9 +
          holidayEffShift * 0.8 -
          fatigueDrag * 0.3 * decay -
          futureStiffnessDrag,
        10,
        99
      ),
      0
    );
    const predPQ = round(clamp(pq + (predEft - effectiveness) * 0.75, 10, 99), 0);
    const predERQ = round(
      clamp(
        erq +
          weatherDelta * 0.8 -
          fatigueDrag * 0.7 * decay +
          pressureEffect * 0.5 -
          futureRainCrunch * 0.5,
        10,
        99
      ),
      0
    );
    const predPIQ = round(clamp(piq + (predEff - efficiency) * 0.7, 10, 99), 0);

    const predRealisticHrs = round(
      clamp(
        calibratedCapacityHrs +
          holidayHrsShift +
          (predEff - efficiency) * 0.025 -
          fatigueDrag * 0.08 * decay -
          (futureRainCrunch > 0 ? 0.3 : 0),
        1.5,
        11.0
      ),
      1
    );

    let outlook = 'Balanced Flow';
    let outlookTone: TagTone = 'good';
    if (fatigueDrag > 6 && d === 1) {
      outlook = 'Fatigue Risk';
      outlookTone = 'bad';
    } else if (futureRainCrunch >= 3) {
      outlook = 'Rain + Commute Drag';
      outlookTone = 'bad';
    } else if (holidayTag === 'Weekend Slump Risk') {
      outlook = 'Weekend Slump Risk';
      outlookTone = 'bad';
    } else if (fcComfort < 62) {
      outlook =
        (fc.hum ?? 55) > 72 && prof.humidityTrait === 'humid_drain'
          ? 'Humid Fatigue Risk'
          : fcRain > 1.5
          ? 'Rainy Day Drag'
          : 'Weather Drag';
      outlookTone = 'warn';
    } else if (pInfo.apf > pressureSweetSpot + 15) {
      outlook = 'High Exam Pressure';
      outlookTone = 'warn';
    } else if (holidayTag === 'Weekend Boost') {
      outlook = 'Weekend Deep-Study';
      outlookTone = 'good';
    } else if (predEff >= 78 && predEft >= 78) {
      outlook = 'Peak Window';
      outlookTone = 'good';
    }

    return {
      dayOffset: d,
      date: futureDate,
      dayName: dayNameShort(futureDate),
      isWknd,
      efficiency: predEff,
      effectiveness: predEft,
      pq: predPQ,
      erq: predERQ,
      piq: predPIQ,
      tmq: predTMQ,
      realisticHrs: predRealisticHrs,
      apf: pInfo.apf,
      fcComfort,
      fc,
      outlook,
      outlookTone,
    };
  });

  const predConfidence = round(
    clamp(
      45 +
        Math.min(hist.length, 10) * 3.2 +
        (state.weather.liveLoaded ? 9 : 0) +
        (prof.calibrated ? 6 : 0) +
        crq * 0.1,
      45,
      97
    ),
    0
  );

  const suggestions: SuggestionItem[] = [];
  const rainyPred = predictions.find((p) => (p.fc.rain ?? 0) >= 1.5);
  if (rainCommuteCrunch > 0 || (rainyPred && travelMins >= 30)) {
    const targetRainDay =
      rainCommuteCrunch > 0
        ? 'Today'
        : `${rainyPred?.dayName} (${rainyPred?.fc.rain}mm rain)`;
    suggestions.push({
      severity: 'crit',
      title: `Rain × Tuition Commute Crunch (${targetRainDay}, ${travelMins}m travel)`,
      badge: 'Commute Guard',
      body: `Rainy travel delays and energy drain reduce self-study output. Leave 15 mins early, carry pocket flashcards for transit, and trim planned self-study by 0.5–1.0h to keep TMQ realistic.`,
    });
  }

  if (
    prof.humidityTrait === 'humid_drain' &&
    wCurr.humidity >= 68 &&
    state.weather.climateControlled !== 'yes'
  ) {
    suggestions.push({
      severity: 'warn',
      title: `High Humidity Energy Drain (${wCurr.humidity}% RH)`,
      badge: 'Climate Comfort',
      body: `Muggy air without AC/dehumidification speeds up brain fog. Use high-airflow ventilation, hydrate with electrolytes, and do active problem-solving rather than passive reading.`,
    });
  }

  if (stiffness === 'rigid' && (scheduleAdherence < 75 || gapHrs > 1.0)) {
    suggestions.push({
      severity: 'warn',
      title: `Rigid Timetable Bottleneck (Adherence ${scheduleAdherence}%, ${travelMins}m commute)`,
      badge: 'Stiff Schedule',
      body: `With fixed school/tuition blocks, missed tasks cascade fast. Switch to 30-min micro-blocks between classes and leave a mandatory 30-min catch-up buffer at night.`,
      actionLabel: 'Open My Schedules',
      actionNav: 'my-schedules',
    });
  } else if (stiffness === 'flexible' && scheduleAdherence < 65) {
    suggestions.push({
      severity: 'warn',
      title: `Unstructured Drift on Flexible Schedule (${scheduleAdherence}% adherence)`,
      badge: 'Structure Needed',
      body: `High flexibility without fixed external anchors is causing drift. Lock two non-negotiable start times matching your ${
        prof.chronotype === 'night_owl' ? 'evening' : 'morning'
      } peak.`,
      actionLabel: 'Open Timers',
      actionNav: 'timers',
    });
  }

  const wkndPred = predictions.find((p) => p.isWknd);
  if (wkndPred && prof.holidayTrait === 'adverse') {
    suggestions.push({
      severity: 'crit',
      title: `Upcoming ${wkndPred.dayName} (${wkndPred.date.slice(5)}) Routine Protection`,
      badge: 'Holiday Trait',
      body: `Weekends usually hurt your momentum (${wkndPred.realisticHrs}h predicted). Pre-commit a morning anchor block outside your bedroom to prevent weekend slippage.`,
    });
  } else if (wkndPred && prof.holidayTrait === 'boost') {
    suggestions.push({
      severity: 'good',
      title: `Upcoming ${wkndPred.dayName} (${wkndPred.date.slice(5)}) Deep-Work Opportunity`,
      badge: 'Holiday Boost',
      body: `Holidays amplify your capacity (~${wkndPred.realisticHrs}h). Front-load weak chapters or a timed mock paper onto ${wkndPred.dayName}.`,
    });
  }

  if (gapHrs > 1.2 || avgFulfillRatio < 0.75) {
    suggestions.push({
      severity: gapHrs > 2.0 ? 'crit' : 'warn',
      title: `Correct Over-Planning (Planned ${plannedHrs}h vs Realistic ${actualHrs}h)`,
      badge: `TMQ ${round(tmq, 0)}`,
      body: `Accounting for your ${travelMins}m tuition travel, realistic capacity is ~${calibratedCapacityHrs}h/day. Plan ${calibratedCapacityHrs}h tomorrow so fulfillment rises above 85%.`,
    });
  }

  if (overranBlocks.length > 0 || cutShortBlocks.length > 0) {
    const sampleBlk = cutShortBlocks[0] || overranBlocks[0];
    suggestions.push({
      severity: cutShortBlocks.length > 0 ? 'warn' : 'info',
      title: `Block Variance: "${sampleBlk.topic}" (${sampleBlk.plannedMins}m → ${sampleBlk.actualMins}m)`,
      badge: sampleBlk.status,
      body: `Cause: "${sampleBlk.reason}". ${
        sampleBlk.actualMins < sampleBlk.plannedMins
          ? 'Break 90m sessions into two 45m timed sprints.'
          : 'Add a +20% time-box buffer.'
      }`,
    });
  }

  if (distractionRatio > 15) {
    suggestions.push({
      severity: distractionRatio > 28 ? 'crit' : 'warn',
      title: `Plug Distraction Leakage (${round(distractionRatio, 1)}% of study window)`,
      badge: 'Efficiency Drain',
      body: `You lost ${a.distractionMins} mins to unplanned drift vs ${actualHrs}h focused study. Phone-free 45m sprints lift ERQ & Efficiency immediately.`,
      actionLabel: 'Launch Focus Timer',
      actionNav: 'timers',
    });
  }

  if (weakChapters.length > 0) {
    const worst = [...weakChapters].sort((x, y) => x.pct - y.pct)[0];
    suggestions.push({
      severity: worst.pct < 60 ? 'crit' : 'warn',
      title: `Priority Chapter Repair: ${worst.subject} — ${worst.chapter} (${worst.pct}%)`,
      badge: worst.errorType,
      body: `Scored ${worst.obtained}/${worst.max} (${worst.ageDays}d ago). ${
        prof.learningStyle === 'concept_first'
          ? 'Review derivations briefly, then solve 15 targeted problems.'
          : `Run timed error-log drills to fix '${worst.errorType}'.`
      }`,
      actionLabel: 'Open Equation Solver',
      actionNav: 'formula-calculator',
    });
  }

  const ue = todayPressure.urgentExam;
  if (ue && ue.daysLeft <= 10 && ue.gap > 25) {
    suggestions.push({
      severity: 'crit',
      title: `Exam Gap Alert: ${ue.name} in ${ue.daysLeft}d (${ue.readiness}% ready)`,
      badge: `APF ${apf}`,
      body:
        prof.pressureTrait === 'anxious'
          ? `Break the remaining ${ue.gap}% into small daily checklists.`
          : 'Channel exam urgency into timed past-paper sprints.',
      actionLabel: 'Open Exam Tracker',
      actionNav: 'exam-tracker',
    });
  }

  if (a.sleepHours < 6.5 || (apf > pressureSweetSpot + 10 && erq < 65)) {
    suggestions.push({
      severity: 'crit',
      title: `Recovery Guard (Sleep ${a.sleepHours}h, PRI ${pri})`,
      badge: 'ERQ Guard',
      body: 'Low sleep paired with commute/exam stress degrades Day+1 focus. Protect 7.5h sleep tonight.',
    });
  }

  if (suggestions.length === 0) {
    suggestions.push({
      severity: 'good',
      title: 'Profile, Climate, Commute & Plan Synchronized',
      badge: 'Peak Sync',
      body: `Efficiency (${efficiency}%), Effectiveness (${effectiveness}%), and TMQ (${tmq}) are well calibrated to your daily constraints.`,
    });
  }

  return {
    efficiency,
    effectiveness,
    pq,
    erq,
    piq,
    tmq,
    crq,
    mrq,
    pri,
    esq,
    apf,
    plannedHrs,
    actualHrs,
    distHrs,
    travelHrs,
    travelMins,
    stiffness,
    isTodayHoliday,
    hourFulfillPct,
    taskFulfillPct,
    timeEstAccuracy,
    planningBias,
    biasTone,
    calibratedCapacityHrs,
    distractionRatio: round(distractionRatio, 1),
    customScore: round(customScore, 1),
    weatherComfortToday,
    streak,
    predConfidence,
    predictions,
    suggestions,
  };
}

const TONE_CLASSES: Record<TagTone, string> = {
  good: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  warn: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  bad: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  info: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  purple: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30',
};

const SEV_CLASSES: Record<SuggestionItem['severity'], string> = {
  crit: 'border-rose-200 bg-rose-50/60 dark:border-rose-500/30 dark:bg-rose-950/25',
  warn: 'border-amber-200 bg-amber-50/60 dark:border-amber-500/30 dark:bg-amber-950/25',
  good: 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-500/30 dark:bg-emerald-950/25',
  info: 'border-sky-200 bg-sky-50/60 dark:border-sky-500/30 dark:bg-sky-950/25',
};

export const StudyPulseView: React.FC<StudyPulseViewProps> = ({
  userKey,
  tasks,
  events,
  exams: workspaceExams,
  countdowns,
  studyLogs,
  onNavigate,
}) => {
  const { subViewByApp, setAppSubView } = useSuperNav();
  const [state, setState] = useState<StudyPulseState>(() => loadStudyPulseState(userKey));
  const [activeTab, setActiveTab] = useState<StudyPulseTabId>(() =>
    loadStudyPulseState(userKey).profile.calibrated ? 'q' : 'profile'
  );
  const [logDate, setLogDate] = useState(() => localDateStr(0));
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [weatherSyncing, setWeatherSyncing] = useState(false);

  // Sub-forms
  const [critName, setCritName] = useState('');
  const [critWeight, setCritWeight] = useState('1.5');
  const [critType, setCritType] = useState<'positive' | 'negative'>('positive');

  const [blkTopic, setBlkTopic] = useState('');
  const [blkPlanned, setBlkPlanned] = useState('90');
  const [blkActual, setBlkActual] = useState('65');
  const [blkStatus, setBlkStatus] =
    useState<StudyPulseTimeBlock['status']>('Completed On Time');
  const [blkReason, setBlkReason] = useState('On Target');

  const [testSubject, setTestSubject] = useState('');
  const [testChapter, setTestChapter] = useState('');
  const [testDate, setTestDate] = useState(() => localDateStr(0));
  const [testObtained, setTestObtained] = useState('');
  const [testMax, setTestMax] = useState('100');
  const [testError, setTestError] = useState('Concept Gap');

  const [examName, setExamName] = useState('');
  const [examDate, setExamDate] = useState(() => localDateStr(10));
  const [examReadiness, setExamReadiness] = useState('60');
  const [examWeight, setExamWeight] = useState('1.0');

  const [cityQuery, setCityQuery] = useState('');
  const [hoveredChartIdx, setHoveredChartIdx] = useState<number | null>(null);

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 2600);
  }, []);

  // Register workspace mirror + persist helper
  useEffect(() => {
    registerWorkspaceLocalMirror(userKey, 'study_pulse_state', getStorageKey(userKey));
  }, [userKey]);

  const commitState = useCallback(
    (updater: StudyPulseState | ((prev: StudyPulseState) => StudyPulseState)) => {
      setState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        try {
          localStorage.setItem(getStorageKey(userKey), JSON.stringify(next));
        } catch {
          // ignore quota error
        }
        saveWorkspaceStateToDb(userKey, 'study_pulse_state', next, {
          isGuest: userKey === 'guest',
        });
        return next;
      });
    },
    [userKey]
  );

  // Hydrate when user changes or workspace states sync from DB
  useEffect(() => {
    const loaded = loadStudyPulseState(userKey);
    setState(loaded);
  }, [userKey]);

  useEffect(() => {
    const onHydrated = () => {
      const dbPayload = getHydratedWorkspaceState<Partial<StudyPulseState>>(
        userKey,
        'study_pulse_state'
      );
      if (dbPayload) {
        setState(mergeWithDefault(dbPayload));
      }
    };
    window.addEventListener(WORKSPACE_STATES_HYDRATED_EVENT, onHydrated);
    return () => window.removeEventListener(WORKSPACE_STATES_HYDRATED_EVENT, onHydrated);
  }, [userKey]);

  // Sync with SuperNav subViewByApp['study-pulse']
  useEffect(() => {
    const navTab = subViewByApp['study-pulse'] as StudyPulseTabId | undefined;
    if (
      navTab &&
      ['profile', 'q', 'blocks', 'tests', 'exams', 'weather', 'history', 'trends'].includes(navTab) &&
      navTab !== activeTab
    ) {
      setActiveTab(navTab);
    }
  }, [subViewByApp, activeTab]);

  const selectTab = useCallback(
    (tabId: StudyPulseTabId) => {
      setActiveTab(tabId);
      setAppSubView('study-pulse', tabId, { triggerAction: false });
    },
    [setAppSubView]
  );

  // Fetch Open-Meteo 4-day weather
  const fetchWeatherByCoords = useCallback(
    async (
      lat: number,
      lon: number,
      labelName: string,
      opts?: { silent?: boolean; syncPrefs?: boolean }
    ) => {
      setWeatherSyncing(true);
      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,relative_humidity_2m_mean,precipitation_sum,weather_code&timezone=auto&forecast_days=4`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('Open-Meteo unavailable');
        const data = (await res.json()) as {
          current: {
            temperature_2m: number;
            apparent_temperature: number;
            relative_humidity_2m: number;
            precipitation?: number;
            weather_code: number;
            wind_speed_10m: number;
          };
          daily: {
            time: string[];
            temperature_2m_max: number[];
            temperature_2m_min: number[];
            relative_humidity_2m_mean?: number[];
            precipitation_sum: number[];
            weather_code: number[];
          };
        };

        const curr = data.current;
        const d = data.daily;
        const dailyArr: StudyPulseWeatherDaily[] = d.time.map((dt, i) => ({
          date: dt,
          maxT: d.temperature_2m_max[i],
          minT: d.temperature_2m_min[i],
          hum: d.relative_humidity_2m_mean
            ? d.relative_humidity_2m_mean[i]
            : curr.relative_humidity_2m,
          rain: d.precipitation_sum[i],
          code: d.weather_code[i],
        }));

        commitState((prev) => ({
          ...prev,
          weather: {
            ...prev.weather,
            city: labelName,
            latitude: lat,
            longitude: lon,
            current: {
              temp: curr.temperature_2m,
              apparent: curr.apparent_temperature,
              humidity: curr.relative_humidity_2m,
              rain: curr.precipitation ?? 0,
              code: curr.weather_code,
              wind: curr.wind_speed_10m,
            },
            daily: dailyArr,
            liveLoaded: true,
          },
        }));

        if (opts?.syncPrefs !== false) {
          saveWeatherPrefs(userKey, {
            cityName: labelName.split(',')[0].trim() || labelName,
            latitude: lat,
            longitude: lon,
          });
        }

        if (!opts?.silent) {
          notify(`Weather synced for ${labelName}`);
        }
      } catch {
        if (!opts?.silent) {
          notify('Could not reach Open-Meteo (using fallback).');
        }
      } finally {
        setWeatherSyncing(false);
      }
    },
    [commitState, notify, userKey]
  );

  // Synchronize initial weather & chronotype from Dashboard WeatherPrefs
  useEffect(() => {
    const syncFromWeatherPrefs = () => {
      const wp = loadWeatherPrefs(userKey);
      const mappedChrono = mapWeatherPrefToChrono(wp.studyChronotype);
      commitState((prev) => {
        if (prev.profile.chronotype === mappedChrono) return prev;
        return {
          ...prev,
          profile: { ...prev.profile, chronotype: mappedChrono },
        };
      });
      if (!state.weather.liveLoaded && wp.latitude && wp.longitude) {
        void fetchWeatherByCoords(wp.latitude, wp.longitude, wp.cityName, {
          silent: true,
          syncPrefs: false,
        });
      }
    };
    syncFromWeatherPrefs();
    window.addEventListener(WEATHER_PREFS_UPDATED_EVENT, syncFromWeatherPrefs);
    return () =>
      window.removeEventListener(WEATHER_PREFS_UPDATED_EVENT, syncFromWeatherPrefs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userKey]);

  const handleSearchCityWeather = async () => {
    const city = cityQuery.trim();
    if (!city) {
      notify('Enter a city name first.');
      return;
    }
    setWeatherSyncing(true);
    try {
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        city
      )}&count=1&language=en&format=json`;
      const res = await fetch(geoUrl);
      const data = (await res.json()) as {
        results?: Array<{ name: string; country?: string; latitude: number; longitude: number }>;
      };
      if (!data.results || data.results.length === 0) {
        notify('City not found.');
        setWeatherSyncing(false);
        return;
      }
      const r = data.results[0];
      await fetchWeatherByCoords(
        r.latitude,
        r.longitude,
        `${r.name}${r.country ? `, ${r.country}` : ''}`,
        { syncPrefs: true }
      );
    } catch {
      notify('Geocoding error. Check internet connection.');
      setWeatherSyncing(false);
    }
  };

  const handleUseGeoWeather = () => {
    if (!navigator.geolocation) {
      notify('Geolocation not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        saveWeatherPrefs(userKey, {
          useGeolocation: true,
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          cityName: 'My Current Location',
        });
        void fetchWeatherByCoords(
          pos.coords.latitude,
          pos.coords.longitude,
          'My Current Location',
          { syncPrefs: false }
        );
      },
      () => notify('Location permission denied. Try searching your city.')
    );
  };

  // Workspace Live Sync: pulls tasks, studyLogs, exams, countdowns, and Exam Tracker Ledger
  const syncFromWorkspace = useCallback(
    (silent = false) => {
      const todayIso = localDateStr(0);
      const ledgerItems = readCachedExamLedgerRecords();

      // 1. Study hours for logDate from Timers (studyLogs)
      const dateLogsSecs = studyLogs
        .filter((l) => String(l.createdAt || '').slice(0, 10) === logDate)
        .reduce((acc, l) => acc + Math.max(0, Number(l.durationSeconds) || 0), 0);
      const loggedHours =
        dateLogsSecs > 0 ? round(clamp(dateLogsSecs / 3600, 0.5, 14), 1) : null;

      // 2. Tasks planned vs done (prioritize tasks due on logDate, else active sprint)
      const dueTasks = tasks.filter((t) => t.dueDate === logDate);
      const scopedTasks = dueTasks.length > 0 ? dueTasks : tasks;
      const doneCount = scopedTasks.filter((t) => t.status === 'done').length;

      // 3. Calendar study events count for today (optional boost context)
      const todayEventsCount = events.filter((e) => e.eventDate === logDate).length;

      // 4. Upcoming Exams from Workspace Exams, Countdowns, & Exam Ledger
      const importedExams: StudyPulseExamPlan[] = [];
      const seenExamIds = new Set<string>();

      workspaceExams.forEach((ex) => {
        const iso = String(ex.seatingTime || '').slice(0, 10);
        if (!iso || iso < todayIso) return;
        const id = `ws-ex-${ex.id}`;
        seenExamIds.add(id);
        const existing = state.exams.find((e) => e.id === id);
        importedExams.push({
          id,
          name: `${ex.subject} · ${ex.paperName}`.trim(),
          date: iso,
          readiness: existing?.readiness ?? (ex.status === 'completed' ? 95 : 62),
          weight: existing?.weight ?? 1.4,
          source: 'workspace',
        });
      });

      countdowns.forEach((cd) => {
        if (!cd.targetDate || cd.targetDate < todayIso) return;
        const id = `ws-cd-${cd.id}`;
        seenExamIds.add(id);
        const existing = state.exams.find((e) => e.id === id);
        importedExams.push({
          id,
          name: cd.title,
          date: cd.targetDate,
          readiness: existing?.readiness ?? 60,
          weight: existing?.weight ?? 1.8,
          source: 'workspace',
        });
      });

      ledgerItems.forEach((li) => {
        const iso = ddMmYyyyToIso(li.date);
        if (li.statusPhase === 'UPCOMING' && iso && iso >= todayIso) {
          const id = `ws-led-${li.id}`;
          seenExamIds.add(id);
          const existing = state.exams.find((e) => e.id === id);
          importedExams.push({
            id,
            name: `${li.subject.join('/')} · ${li.name}`,
            date: iso,
            readiness: existing?.readiness ?? 64,
            weight: existing?.weight ?? (li.typeScope === 'FULL' ? 1.8 : 1.4),
            source: 'workspace',
          });
        }
      });

      // 5. Completed Exam Ledger tests -> StudyPulse tests
      const importedTests: StudyPulseTestRecord[] = [];
      const seenTestIds = new Set<string>();
      ledgerItems.forEach((li) => {
        if (
          li.statusPhase === 'DONE' &&
          typeof li.fullMarks === 'number' &&
          li.fullMarks > 0 &&
          typeof li.marksScored === 'number'
        ) {
          const iso = ddMmYyyyToIso(li.date) || todayIso;
          const id = `ws-ltest-${li.id}`;
          seenTestIds.add(id);
          const pct = (li.marksScored / li.fullMarks) * 100;
          importedTests.push({
            id,
            subject: li.subject[0] || 'General',
            chapter: li.syllabus[0] || li.name,
            date: iso,
            obtained: li.marksScored,
            max: li.fullMarks,
            errorType:
              pct >= 85
                ? 'Strong Mastery'
                : pct >= 70
                ? 'Time Pressure'
                : 'Concept Gap',
            source: 'exam-ledger',
          });
        }
      });

      commitState((prev) => {
        const manualExams = prev.exams.filter(
          (e) => e.source !== 'workspace' && !seenExamIds.has(e.id)
        );
        const manualTests = prev.tests.filter(
          (t) => t.source !== 'exam-ledger' && !seenTestIds.has(t.id)
        );

        const nextPlannedTasks =
          scopedTasks.length > 0
            ? Math.max(1, scopedTasks.length)
            : prev.planVsReality.plannedTasks;
        const nextActualTasks =
          scopedTasks.length > 0 ? doneCount : prev.planVsReality.actualTasks;

        return {
          ...prev,
          planVsReality: {
            ...prev.planVsReality,
            plannedTasks: nextPlannedTasks,
            actualTasks: nextActualTasks,
          },
          answers: {
            ...prev.answers,
            studyHours: loggedHours !== null ? loggedHours : prev.answers.studyHours,
          },
          exams: [...manualExams, ...importedExams],
          tests: [...manualTests, ...importedTests],
        };
      });

      if (!silent) {
        notify(
          `Synced ${scopedTasks.length} tasks, ${importedExams.length} exams, ${importedTests.length} tests${
            loggedHours !== null ? `, ${loggedHours}h logged` : ''
          }${todayEventsCount > 0 ? `, ${todayEventsCount} calendar slots` : ''}`
        );
      }
    },
    [commitState, countdowns, events, logDate, notify, state.exams, studyLogs, tasks, workspaceExams]
  );

  // Auto-refresh Exam Ledger imports when Exam Tracker updates
  useEffect(() => {
    const onLedgerUpdated = () => {
      syncFromWorkspace(true);
    };
    window.addEventListener(EXAM_LEDGER_UPDATED_EVENT, onLedgerUpdated);
    return () => window.removeEventListener(EXAM_LEDGER_UPDATED_EVENT, onLedgerUpdated);
  }, [syncFromWorkspace]);

  const model = useMemo(() => evaluateModel(state, logDate), [state, logDate]);
  const archetypeStr = useMemo(
    () => getArchetypeSummary(state.profile),
    [state.profile]
  );

  const updateProfileField = <K extends keyof StudyPulseProfile>(
    key: K,
    val: StudyPulseProfile[K]
  ) => {
    commitState((prev) => {
      const nextPlanVsReality = { ...prev.planVsReality };
      if (key === 'defaultTravelMins') {
        nextPlanVsReality.tuitionTravelMins = Number(val);
      }
      if (key === 'stiffness') {
        nextPlanVsReality.stiffness = val as StiffnessType;
      }
      return {
        ...prev,
        profile: { ...prev.profile, [key]: val, calibrated: true },
        planVsReality: nextPlanVsReality,
      };
    });
    if (key === 'chronotype') {
      saveWeatherPrefs(userKey, {
        studyChronotype: mapChronoToWeatherPref(val as ChronotypeType),
      });
    }
  };

  const updatePvrField = <K extends keyof StudyPulsePlanVsReality>(
    key: K,
    val: StudyPulsePlanVsReality[K]
  ) => {
    commitState((prev) => ({
      ...prev,
      planVsReality: { ...prev.planVsReality, [key]: val },
    }));
  };

  const updateAnswerField = (key: keyof StudyPulseAnswers, val: number) => {
    commitState((prev) => ({
      ...prev,
      answers: { ...prev.answers, [key]: val },
    }));
  };

  const handleSaveDailyRecord = () => {
    const entry: StudyPulseHistoryEntry = {
      date: logDate,
      plannedHours: state.planVsReality.plannedHours,
      travelMins: state.planVsReality.tuitionTravelMins,
      studyHours: state.answers.studyHours,
      distractionMins: state.answers.distractionMins,
      efficiency: model.efficiency,
      effectiveness: model.effectiveness,
      tmq: round(model.tmq, 0),
      pq: round(model.pq, 0),
      erq: round(model.erq, 0),
      piq: round(model.piq, 0),
      weather: {
        temp: state.weather.current.temp,
        humidity: state.weather.current.humidity,
        rain: state.weather.current.rain ?? 0,
        code: state.weather.current.code,
        comfort: Math.round(model.weatherComfortToday),
      },
    };
    commitState((prev) => ({
      ...prev,
      history: [...prev.history.filter((h) => h.date !== logDate), entry],
    }));
    notify(`Saved record & weather snapshot for ${logDate}!`);
  };

  const handleLoadSampleHistory = () => {
    const sampleWeatherProfiles = [
      { temp: 24, hum: 58, rain: 0, code: 0 },
      { temp: 25, hum: 64, rain: 0, code: 1 },
      { temp: 23, hum: 78, rain: 4.2, code: 61 },
      { temp: 22, hum: 82, rain: 7.5, code: 63 },
      { temp: 24, hum: 68, rain: 0.4, code: 2 },
      { temp: 26, hum: 60, rain: 0, code: 0 },
      { temp: 27, hum: 56, rain: 0, code: 1 },
      { temp: 25, hum: 72, rain: 2.1, code: 53 },
      { temp: 23, hum: 62, rain: 0, code: 2 },
      { temp: 22, hum: 59, rain: 0, code: 0 },
    ];
    const sample: StudyPulseHistoryEntry[] = [];
    for (let i = 10; i >= 1; i--) {
      const idx = 10 - i;
      const dt = localDateStr(-i);
      const wknd = isWeekendDate(dt);
      const wp = sampleWeatherProfiles[idx % sampleWeatherProfiles.length];
      const comfort = computePersonalizedClimateComfort(
        wp.temp,
        wp.hum,
        wp.rain,
        wp.code,
        state.weather.climateControlled,
        state.profile
      );
      const wxShift = (comfort - 75) * 0.14;
      const planned = 6.5;
      const wkndShift = wknd
        ? state.profile.holidayTrait === 'adverse'
          ? -0.9
          : state.profile.holidayTrait === 'boost'
          ? 0.8
          : 0
        : 0;
      const actual = round(clamp(4.6 + idx * 0.16 + wkndShift + wxShift * 0.08, 2.5, 9), 1);
      const eff = round(clamp(60 + idx * 1.4 + wkndShift * 4 + wxShift, 40, 94), 1);
      const eft = round(clamp(58 + idx * 1.5 + wkndShift * 3.5 + wxShift * 0.85, 40, 94), 1);
      const tmqVal = round(clamp(56 + idx * 1.8 + wkndShift * 5 + wxShift * 0.6, 35, 95), 0);
      sample.push({
        date: dt,
        plannedHours: planned,
        travelMins: wknd ? 30 : state.profile.defaultTravelMins,
        studyHours: actual,
        distractionMins: Math.max(25, 80 - idx * 4),
        efficiency: eff,
        effectiveness: eft,
        tmq: tmqVal,
        pq: round(clamp(eft + 2, 10, 99), 0),
        erq: round(clamp(eff - 1, 10, 99), 0),
        piq: round(clamp((eff + eft + tmqVal) / 3, 10, 99), 0),
        weather: {
          temp: wp.temp,
          humidity: wp.hum,
          rain: wp.rain,
          code: wp.code,
          comfort: Math.round(comfort),
        },
      });
    }
    commitState((prev) => ({ ...prev, history: sample }));
    notify('10-day sample history + weather logs loaded!');
  };

  const handleResetData = () => {
    const def = defaultState();
    commitState(def);
    setActiveTab('profile');
    notify('Data reset to baseline.');
  };

  const handleAddBlock = () => {
    const topic = blkTopic.trim();
    const pm = Number(blkPlanned);
    const am = Number(blkActual);
    if (!topic || Number.isNaN(pm) || pm <= 0 || Number.isNaN(am)) {
      notify('Enter topic and valid planned/actual minutes.');
      return;
    }
    commitState((prev) => ({
      ...prev,
      timeBlocks: [
        ...prev.timeBlocks,
        {
          id: `b_${Date.now()}`,
          topic,
          plannedMins: pm,
          actualMins: am,
          status: blkStatus,
          reason: blkReason,
        },
      ],
    }));
    setBlkTopic('');
    notify('Study block logged!');
  };

  const handleAddCriterion = () => {
    const name = critName.trim();
    if (!name) {
      notify('Enter a criterion name.');
      return;
    }
    commitState((prev) => ({
      ...prev,
      customCriteria: [
        ...prev.customCriteria,
        {
          id: `c_${Date.now()}`,
          name,
          weight: Number(critWeight) || 1.5,
          type: critType,
          score: 70,
        },
      ],
    }));
    setCritName('');
    notify('Criterion added.');
  };

  const handleAddTest = () => {
    const sub = testSubject.trim();
    const chap = testChapter.trim();
    const obt = Number(testObtained);
    const max = Number(testMax);
    if (!sub || !chap || Number.isNaN(obt) || Number.isNaN(max) || max <= 0) {
      notify('Fill subject, chapter, and valid marks.');
      return;
    }
    commitState((prev) => ({
      ...prev,
      tests: [
        ...prev.tests,
        {
          id: `t_${Date.now()}`,
          subject: sub,
          chapter: chap,
          date: testDate || localDateStr(0),
          obtained: obt,
          max,
          errorType: testError,
          source: 'manual',
        },
      ],
    }));
    setTestSubject('');
    setTestChapter('');
    setTestObtained('');
    notify('Test logged!');
  };

  const handleAddExam = () => {
    const name = examName.trim();
    if (!name || !examDate) {
      notify('Enter exam name and target date.');
      return;
    }
    commitState((prev) => ({
      ...prev,
      exams: [
        ...prev.exams,
        {
          id: `e_${Date.now()}`,
          name,
          date: examDate,
          readiness: clamp(Number(examReadiness) || 60, 0, 100),
          weight: Number(examWeight) || 1.0,
          source: 'manual',
        },
      ],
    }));
    setExamName('');
    notify('Exam plan added.');
  };

  // Stacked bar widths
  const totalDenom = Math.max(
    model.plannedHrs,
    model.actualHrs + model.travelHrs + model.distHrs,
    0.5
  );
  const focusW = clamp((model.actualHrs / totalDenom) * 100, 0, 100);
  const travelW = clamp((model.travelHrs / totalDenom) * 100, 0, 100 - focusW);
  const distW = clamp((model.distHrs / totalDenom) * 100, 0, 100 - focusW - travelW);
  const driftW = clamp(100 - focusW - travelW - distW, 0, 100);

  // Trend SVG points
  const chartPoints = useMemo(() => {
    const recentHist = [...state.history]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-7)
      .map((h) => ({
        label: h.date.slice(5),
        eff: h.efficiency,
        eft: h.effectiveness,
        tmq: h.tmq ?? model.tmq,
        future: false,
      }));
    return [
      ...recentHist,
      {
        label: 'Today',
        eff: model.efficiency,
        eft: model.effectiveness,
        tmq: model.tmq,
        future: false,
      },
      ...model.predictions.map((p) => ({
        label: p.dayName,
        eff: p.efficiency,
        eft: p.effectiveness,
        tmq: p.tmq,
        future: true,
      })),
    ];
  }, [state.history, model]);

  const quotientCards: Array<{
    code: string;
    name: string;
    val: number;
    accent: string;
    badge: string;
    badgeTone: TagTone;
    tooltip: string;
  }> = [
    {
      code: 'PQ',
      name: 'Progress Quotient',
      val: round(model.pq, 0),
      accent: 'text-emerald-600 dark:text-emerald-400',
      badge: model.pq >= 78 ? 'Strong' : model.pq >= 58 ? 'Moderate' : 'Needs Care',
      badgeTone: model.pq >= 78 ? 'good' : model.pq >= 58 ? 'warn' : 'bad',
      tooltip: 'Syllabus velocity, planned task execution, test trajectory & revision',
    },
    {
      code: 'ERQ',
      name: 'Emotional & Effort Reg.',
      val: round(model.erq, 0),
      accent: 'text-violet-600 dark:text-violet-400',
      badge: model.erq >= 78 ? 'Strong' : model.erq >= 58 ? 'Moderate' : 'Needs Care',
      badgeTone: model.erq >= 78 ? 'good' : model.erq >= 58 ? 'warn' : 'bad',
      tooltip: 'Distraction control, sleep, commute fatigue & schedule stress',
    },
    {
      code: 'PIQ',
      name: 'Personal Implementation',
      val: round(model.piq, 0),
      accent: 'text-sky-600 dark:text-sky-400',
      badge: model.piq >= 78 ? 'Strong' : model.piq >= 58 ? 'Moderate' : 'Needs Care',
      badgeTone: model.piq >= 78 ? 'good' : model.piq >= 58 ? 'warn' : 'bad',
      tooltip: 'Active recall, focus blocks, time-boxing & custom criteria',
    },
    {
      code: 'TMQ',
      name: 'Time Mgmt & Planning',
      val: round(model.tmq, 0),
      accent: 'text-cyan-600 dark:text-cyan-400',
      badge: model.tmq >= 78 ? 'Strong' : model.tmq >= 58 ? 'Moderate' : 'Needs Care',
      badgeTone: model.tmq >= 78 ? 'good' : model.tmq >= 58 ? 'warn' : 'bad',
      tooltip: 'Planned vs Actual accuracy, stiffness resilience & schedule adherence',
    },
    {
      code: 'CRQ',
      name: 'Regularity & Streak',
      val: round(model.crq, 0),
      accent: 'text-amber-600 dark:text-amber-400',
      badge: model.crq >= 78 ? 'Strong' : model.crq >= 58 ? 'Moderate' : 'Needs Care',
      badgeTone: model.crq >= 78 ? 'good' : model.crq >= 58 ? 'warn' : 'bad',
      tooltip: '14-day logging density, streak & study-hour stability',
    },
    {
      code: 'MRQ',
      name: 'Mastery & Retention',
      val: round(model.mrq, 0),
      accent: 'text-slate-900 dark:text-slate-100',
      badge: model.mrq >= 78 ? 'Strong' : model.mrq >= 58 ? 'Moderate' : 'Needs Care',
      badgeTone: model.mrq >= 78 ? 'good' : model.mrq >= 58 ? 'warn' : 'bad',
      tooltip: 'Recency-weighted test scores & error control',
    },
    {
      code: 'PRI',
      name: 'Pressure Resilience',
      val: round(model.pri, 0),
      accent: 'text-slate-900 dark:text-slate-100',
      badge: model.pri >= 78 ? 'Strong' : model.pri >= 58 ? 'Moderate' : 'Needs Care',
      badgeTone: model.pri >= 78 ? 'good' : model.pri >= 58 ? 'warn' : 'bad',
      tooltip: 'Personalized Yerkes-Dodson balance vs exam pressure & stiffness',
    },
    {
      code: 'ESQ',
      name: 'Environment & Climate',
      val: round(model.esq, 0),
      accent: 'text-slate-900 dark:text-slate-100',
      badge: model.esq >= 78 ? 'Strong' : model.esq >= 58 ? 'Moderate' : 'Needs Care',
      badgeTone: model.esq >= 78 ? 'good' : model.esq >= 58 ? 'warn' : 'bad',
      tooltip: 'Ergonomics + Rain/Humidity/Temp weighted by your traits',
    },
    {
      code: 'APF',
      name: 'Exam Pressure Load',
      val: round(model.apf, 0),
      accent: 'text-slate-900 dark:text-slate-100',
      badge: model.apf > 70 ? 'High' : model.apf > 35 ? 'Eustress' : 'Calm',
      badgeTone: model.apf > 70 ? 'bad' : model.apf > 35 ? 'info' : 'good',
      tooltip: 'Academic Pressure Factor computed from upcoming exam proximity & syllabus gap',
    },
  ];

  const sortedTests = useMemo(
    () => [...state.tests].sort((a, b) => b.date.localeCompare(a.date)),
    [state.tests]
  );
  const sortedExams = useMemo(
    () => [...state.exams].sort((a, b) => a.date.localeCompare(b.date)),
    [state.exams]
  );
  const sortedHistory = useMemo(
    () => [...state.history].sort((a, b) => b.date.localeCompare(a.date)),
    [state.history]
  );

  // SVG chart dimensions
  const svgW = 540;
  const svgH = 195;
  const padL = 36;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const xFor = (i: number) =>
    chartPoints.length <= 1
      ? padL + plotW / 2
      : padL + (i / (chartPoints.length - 1)) * plotW;
  const yFor = (v: number) => padT + plotH * (1 - clamp(v, 0, 100) / 100);
  const todayIdx = chartPoints.findIndex((p) => p.label === 'Today');

  const tabsList: Array<{ id: StudyPulseTabId; label: string }> = [
    { id: 'profile', label: '0. Student Profile (1-Time)' },
    { id: 'q', label: '1. Plan vs. Reality & 10 Questions' },
    { id: 'blocks', label: '2. Time-Block Ledger' },
    { id: 'tests', label: '3. Recent Tests' },
    { id: 'exams', label: '4. Future Exams' },
    { id: 'weather', label: '5. Weather' },
    { id: 'history', label: '6. Regularity Log' },
    { id: 'trends', label: '7. Trends & Weather Graphs' },
  ];

  return (
    <div className="space-y-4 pb-8">
      {/* HEADER */}
      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
                <Activity className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  StudyPulse Telemetry
                </h1>
                <p className="max-w-3xl text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Personalized to your traits (rain, humidity, winter/summer, holidays, tuition
                  commute &amp; schedule stiffness), contrasting{' '}
                  <strong className="font-semibold text-slate-700 dark:text-slate-200">
                    planned vs. realistic execution
                  </strong>
                  . Synced across ASAN Tasks, Timers, Exam Tracker &amp; Weather.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:justify-end">
              <span className="whitespace-nowrap rounded-md border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300">
                Plan vs. Reality · PQ · ERQ · PIQ · TMQ
              </span>
              <button
                type="button"
                onClick={() => selectTab('profile')}
                title="Click to edit your One-Time Student Profile"
                className="whitespace-nowrap rounded-md border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700 transition hover:bg-violet-100 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300 dark:hover:bg-violet-500/25"
              >
                Profile: {archetypeStr}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-3.5 dark:border-slate-800/80">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800/70">
              <label
                htmlFor="sp-logDate"
                className="text-[11px] font-semibold text-slate-500 dark:text-slate-400"
              >
                Log Date
              </label>
              <input
                id="sp-logDate"
                type="date"
                value={logDate}
                onChange={(e) => setLogDate(e.target.value || localDateStr(0))}
                className="bg-transparent font-mono text-xs font-semibold text-slate-800 outline-none dark:text-slate-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => syncFromWorkspace(false)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-cyan-200 bg-cyan-50 px-3 py-1.5 text-xs font-semibold text-cyan-700 transition hover:bg-cyan-100 dark:border-cyan-500/30 dark:bg-cyan-500/15 dark:text-cyan-300 dark:hover:bg-cyan-500/25"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Sync ASAN Data
              </button>
              <button
                type="button"
                onClick={handleSaveDailyRecord}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700"
              >
                <Save className="h-3.5 w-3.5" />
                Save Daily Record
              </button>
              <button
                type="button"
                onClick={handleLoadSampleHistory}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Load 10-Day Sample
              </button>
              <button
                type="button"
                onClick={handleResetData}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Data
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* TOP KPI & 9-QUOTIENT STRIP */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 md:col-span-6 2xl:col-span-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Study Efficiency
            </span>
            <div className="mt-1.5 font-mono text-3xl font-extrabold tabular-nums text-sky-600 dark:text-sky-400">
              {model.efficiency}%
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Realized output vs climate, commute &amp; distraction
            </p>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-sky-500 transition-all duration-300"
              style={{ width: `${model.efficiency}%` }}
            />
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 md:col-span-6 2xl:col-span-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Study Effectiveness
            </span>
            <div className="mt-1.5 font-mono text-3xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
              {model.effectiveness}%
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Plan fulfillment, mastery &amp; exam alignment
            </p>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${model.effectiveness}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-3 md:col-span-12 2xl:col-span-6">
          {quotientCards.map((q) => (
            <div
              key={q.code}
              title={q.tooltip}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold tracking-wide text-slate-600 dark:text-slate-300">
                  {q.code}
                </span>
                <span
                  className={`shrink-0 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${TONE_CLASSES[q.badgeTone]}`}
                >
                  {q.badge}
                </span>
              </div>
              <div className={`my-1.5 font-mono text-2xl font-extrabold tabular-nums ${q.accent}`}>
                {q.val}
              </div>
              <div className="text-[11px] font-medium leading-snug text-slate-600 dark:text-slate-400">
                {q.name}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* MAIN 12-COL WORKSPACE */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* LEFT INPUT PANEL (7 COLS, OR FULL 12 COLS ON TRENDS) */}
        <section
          className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 ${
            activeTab === 'trends' ? 'xl:col-span-12' : 'xl:col-span-7'
          }`}
        >
          {/* TABS */}
          <div className="mb-4 flex flex-wrap gap-1.5 border-b border-slate-200 pb-3 dark:border-slate-800">
            {tabsList.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => selectTab(tab.id)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? tab.id === 'profile'
                        ? 'border-violet-500/40 bg-violet-600 text-white'
                        : 'border-sky-500/40 bg-sky-600 text-white'
                      : tab.id === 'profile'
                      ? 'border-violet-200 bg-violet-50/70 text-violet-700 hover:bg-violet-100 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300 dark:hover:bg-violet-500/20'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* TAB 0: STUDENT PROFILE */}
          {activeTab === 'profile' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-200 bg-violet-50/70 p-3.5 dark:border-violet-500/30 dark:bg-violet-950/25">
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    Active Archetype: {archetypeStr}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    One-time setup so the engine adapts to how rain, humidity, seasons,
                    holidays, tuition travel &amp; schedule stiffness affect you.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    commitState((prev) => ({
                      ...prev,
                      profile: { ...prev.profile, calibrated: true },
                    }));
                    selectTab('q');
                    notify('Student profile calibrated! Model updated.');
                  }}
                  className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700"
                >
                  Confirm &amp; Calibrate Profile
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] text-sky-700 dark:text-sky-300">
                      P1
                    </span>
                    Seasonal / Temperature Effect
                  </label>
                  <select
                    value={state.profile.seasonalTrait}
                    onChange={(e) =>
                      updateProfileField('seasonalTrait', e.target.value as SeasonalTrait)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="winter_slump">
                      Winter slows me down (cold lethargy / shorter days reduce study)
                    </option>
                    <option value="winter_boost">
                      Winter helps me focus (cool weather boosts stamina; heat drains me)
                    </option>
                    <option value="summer_slump">
                      Summer heat drains me heavily (winter is mostly fine)
                    </option>
                    <option value="both_sensitive">
                      Both extreme cold &amp; extreme heat disrupt my concentration
                    </option>
                    <option value="neutral">
                      Temperature-Neutral (seasons rarely change my study output)
                    </option>
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Weights temperature deviations in ESQ &amp; 3-day forecasts.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] text-sky-700 dark:text-sky-300">
                      P2
                    </span>
                    Rain &amp; Monsoon Impact
                  </label>
                  <select
                    value={state.profile.rainTrait}
                    onChange={(e) =>
                      updateProfileField('rainTrait', e.target.value as RainTrait)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="rain_drain">
                      Rain disrupts my day (sleepiness, gloom, or tuition traffic delays)
                    </option>
                    <option value="rain_boost">
                      Rain helps me focus indoors (cozy atmosphere, fewer distractions)
                    </option>
                    <option value="neutral">
                      Rain-Neutral (only heavy storms/commute delays affect me)
                    </option>
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Interacts with live Open-Meteo precipitation (mm) and tuition travel time.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] text-sky-700 dark:text-sky-300">
                      P3
                    </span>
                    Humid / Muggy Climate Impact
                  </label>
                  <select
                    value={state.profile.humidityTrait}
                    onChange={(e) =>
                      updateProfileField('humidityTrait', e.target.value as HumidityTrait)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="humid_drain">
                      High humidity (&gt;70%) drains me (sticky fatigue &amp; brain fog)
                    </option>
                    <option value="mild">
                      Moderately affected by extreme mugginess (&gt;78%)
                    </option>
                    <option value="neutral">
                      Humidity-Adapted (high humidity rarely bothers my study)
                    </option>
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Uses live humidity % (dampened if studying in an AC/dehumidified room).
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] text-sky-700 dark:text-sky-300">
                      P4
                    </span>
                    Holiday &amp; Weekend Effect
                  </label>
                  <select
                    value={state.profile.holidayTrait}
                    onChange={(e) =>
                      updateProfileField('holidayTrait', e.target.value as HolidayTrait)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="boost">
                      Holidays boost my study (free hours = deep uninterrupted progress)
                    </option>
                    <option value="adverse">
                      Holidays have an adverse effect (routine breaks &amp; lower hours)
                    </option>
                    <option value="neutral">
                      Neutral (my study pace stays steady on holidays &amp; weekdays)
                    </option>
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Auto-applied to Saturdays/Sundays in Today &amp; 3-Day forecasts.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] text-sky-700 dark:text-sky-300">
                      P5
                    </span>
                    Default Schedule Stiffness
                  </label>
                  <select
                    value={state.profile.stiffness}
                    onChange={(e) =>
                      updateProfileField('stiffness', e.target.value as StiffnessType)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="rigid">
                      Rigid / Tightly Packed (Fixed school + tuitions; hard to shift misses)
                    </option>
                    <option value="semi">
                      Semi-Flexible (Fixed classes, flexible evening self-study slots)
                    </option>
                    <option value="flexible">
                      Highly Flexible (Self-paced / online; easy to shift blocks)
                    </option>
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Determines overrun cascade penalty in TMQ &amp; flexibility of suggestions.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] text-sky-700 dark:text-sky-300">
                      P6
                    </span>
                    Typical Daily Tuition / Coaching Travel
                  </label>
                  <select
                    value={state.profile.defaultTravelMins}
                    onChange={(e) =>
                      updateProfileField('defaultTravelMins', Number(e.target.value))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value={0}>0 mins (Self-study / Online / Walking distance)</option>
                    <option value={30}>~30 mins/day round-trip</option>
                    <option value={60}>~60 mins/day round-trip</option>
                    <option value={90}>~90 mins/day round-trip</option>
                    <option value={120}>120+ mins/day heavy commute</option>
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Pre-fills daily tuition travel fatigue &amp; rain-commute risk checks.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] text-sky-700 dark:text-sky-300">
                      P7
                    </span>
                    Chronotype (Synced with Weather Focus)
                  </label>
                  <select
                    value={state.profile.chronotype}
                    onChange={(e) =>
                      updateProfileField('chronotype', e.target.value as ChronotypeType)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="early_bird">Early Bird (Sharpest 5 AM – 11 AM)</option>
                    <option value="daytime">Balanced Daytime (Sharpest 10 AM – 6 PM)</option>
                    <option value="night_owl">Night Owl (Sharpest 8 PM – 2 AM)</option>
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Shapes sleep guidance &amp; syncs with your ASAN Dashboard chronotype.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] text-sky-700 dark:text-sky-300">
                      P8
                    </span>
                    Exam Pressure Response Type
                  </label>
                  <select
                    value={state.profile.pressureTrait}
                    onChange={(e) =>
                      updateProfileField('pressureTrait', e.target.value as PressureTrait)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="clutch">
                      Clutch Performer (Approaching deadlines sharpen focus)
                    </option>
                    <option value="balanced">
                      Balanced (Moderate pressure helps, extreme pressure tires me)
                    </option>
                    <option value="anxious">
                      Steady Planner (High deadline pressure triggers anxiety &amp; freeze)
                    </option>
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Personalizes the Yerkes–Dodson pressure curve in PRI.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] text-sky-700 dark:text-sky-300">
                      P9
                    </span>
                    Primary Time-Management Bottleneck
                  </label>
                  <select
                    value={state.profile.planningTrait}
                    onChange={(e) =>
                      updateProfileField('planningTrait', e.target.value as PlanningTrait)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="overplanner">
                      Optimistic Over-Planner (I plan too much &amp; finish less)
                    </option>
                    <option value="procrastinator">
                      Late Starter (Hardest part is starting the first block)
                    </option>
                    <option value="overrunner">
                      Perfectionist / Overrunner (Stuck too long on single topics)
                    </option>
                    <option value="distractible">
                      Distraction-Prone (Phone/notifications break concentration)
                    </option>
                    <option value="disciplined">
                      Mostly Calibrated (Rarely suffer major time breakdowns)
                    </option>
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Targets realistic capacity &amp; TMQ diagnostics to your habit bottleneck.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] text-sky-700 dark:text-sky-300">
                      P10
                    </span>
                    Dominant Learning &amp; Retention Style
                  </label>
                  <select
                    value={state.profile.learningStyle}
                    onChange={(e) =>
                      updateProfileField('learningStyle', e.target.value as LearningStyle)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="practice_first">
                      Practice-First (Learn fastest through problems &amp; error logs)
                    </option>
                    <option value="concept_first">
                      Concept-First (Need thorough theory clarity before solving)
                    </option>
                    <option value="mixed">
                      Balanced Spaced-Repetition (Equal blend of notes &amp; drills)
                    </option>
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Adjusts Active Recall weighting in PIQ &amp; chapter repair advice.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40 md:col-span-2">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] text-sky-700 dark:text-sky-300">
                      P11
                    </span>
                    Realistic Daily Self-Study Baseline Tier
                  </label>
                  <select
                    value={state.profile.capacityTier}
                    onChange={(e) =>
                      updateProfileField('capacityTier', e.target.value as CapacityTier)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="light">
                      Light / Heavy-School Schedule (Realistic self-study: 3.0 – 4.5 hrs/day)
                    </option>
                    <option value="standard">
                      Standard Balanced Schedule (Realistic self-study: 5.0 – 6.5 hrs/day)
                    </option>
                    <option value="intensive">
                      Intensive Exam / Dropper Prep (Realistic self-study: 7.5 – 10.0 hrs/day)
                    </option>
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Anchors capacity calculations fairly alongside your tuition travel time.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 1: PLAN VS REALITY + 10 QUESTIONS + CUSTOM CRITERIA */}
          {activeTab === 'q' && (
            <div className="space-y-5">
              {/* PLAN VS REALITY CARD */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    What Was Planned vs. What Realistically Happened
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${TONE_CLASSES.purple}`}
                    >
                      {model.isTodayHoliday
                        ? `Holiday/Wknd (${
                            state.profile.holidayTrait === 'boost'
                              ? '+Boost'
                              : state.profile.holidayTrait === 'adverse'
                              ? 'Slump Risk'
                              : 'Neutral'
                          })`
                        : `Regular Day (${dayNameShort(logDate)})`}
                    </span>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${TONE_CLASSES[model.biasTone]}`}
                    >
                      {model.planningBias}
                    </span>
                  </div>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Contrasts intended plan, tuition travel, schedule stiffness, and realistic
                  execution (synced with Q1 Hours &amp; Q2 Distraction).
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Planned Study Hours
                    </label>
                    <input
                      type="number"
                      min={0.5}
                      max={16}
                      step={0.5}
                      value={state.planVsReality.plannedHours}
                      onChange={(e) =>
                        updatePvrField('plannedHours', Number(e.target.value) || 0.5)
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Planned Tasks
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      step={1}
                      value={state.planVsReality.plannedTasks}
                      onChange={(e) =>
                        updatePvrField('plannedTasks', Number(e.target.value) || 1)
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Finished Tasks
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      step={1}
                      value={state.planVsReality.actualTasks}
                      onChange={(e) =>
                        updatePvrField('actualTasks', Number(e.target.value) || 0)
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Adherence (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={5}
                      value={state.planVsReality.scheduleAdherence}
                      onChange={(e) =>
                        updatePvrField('scheduleAdherence', Number(e.target.value) || 0)
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Tuition Travel (mins)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={300}
                      step={10}
                      value={state.planVsReality.tuitionTravelMins}
                      onChange={(e) =>
                        updatePvrField('tuitionTravelMins', Number(e.target.value) || 0)
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Schedule Stiffness
                    </label>
                    <select
                      value={state.planVsReality.stiffness}
                      onChange={(e) =>
                        updatePvrField('stiffness', e.target.value as StiffnessType)
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      <option value="rigid">Rigid (Zero buffer)</option>
                      <option value="semi">Semi-Flexible</option>
                      <option value="flexible">Highly Flexible</option>
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Today's Day Type
                    </label>
                    <select
                      value={state.planVsReality.dayType}
                      onChange={(e) =>
                        updatePvrField('dayType', e.target.value as DayTypeOption)
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      <option value="auto">Auto-Detect (Weekday / Weekend)</option>
                      <option value="regular">Regular School / Tuition Day</option>
                      <option value="holiday">Holiday / Off-Day</option>
                    </select>
                  </div>
                </div>

                {/* 4-segment stacked breakdown bar */}
                <div className="mt-3.5 space-y-1.5 rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900/80">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                    <span className="font-mono text-slate-700 dark:text-slate-200">
                      Plan: {model.plannedHrs}h | Focus: {model.actualHrs}h | Travel:{' '}
                      {model.travelMins}m | Dist: {round(model.distHrs, 1)}h
                    </span>
                    <span className="font-mono text-cyan-600 dark:text-cyan-400">
                      Fulfillment: {model.hourFulfillPct}%
                    </span>
                  </div>
                  <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="bg-emerald-500 transition-all duration-300"
                      style={{ width: `${focusW}%` }}
                      title="Actual Focused Study"
                    />
                    <div
                      className="bg-violet-500 transition-all duration-300"
                      style={{ width: `${travelW}%` }}
                      title="Tuition Travel Time"
                    />
                    <div
                      className="bg-rose-500 transition-all duration-300"
                      style={{ width: `${distW}%` }}
                      title="Distraction Loss"
                    />
                    <div
                      className="bg-amber-400 transition-all duration-300"
                      style={{ width: `${driftW}%` }}
                      title="Unaccounted Drift / Shortfall"
                    />
                  </div>
                  <div className="flex flex-wrap gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-xs bg-emerald-500" />
                      Focused Output
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-xs bg-violet-500" />
                      Tuition Travel
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-xs bg-rose-500" />
                      Distraction Loss
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-xs bg-amber-400" />
                      Unaccounted / Shortfall
                    </span>
                  </div>
                </div>
              </div>

              {/* 10 OBJECTIVE QUESTIONS */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    10 Objective Study Questions
                  </h3>
                  <span
                    className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                      model.distractionRatio > 22
                        ? TONE_CLASSES.bad
                        : model.distractionRatio > 12
                        ? TONE_CLASSES.warn
                        : TONE_CLASSES.good
                    }`}
                  >
                    Distraction Ratio: {model.distractionRatio}%
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Log realistic actuals below. Q1 (Actual Hours) and Q2 (Distraction Mins) feed
                  directly into Plan vs. Reality.
                </p>

                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {QUESTIONS_META.map((q) => {
                    const val = state.answers[q.id];
                    return (
                      <div
                        key={q.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-start gap-1.5">
                            <span className="mt-0.5 shrink-0 rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-700 dark:text-sky-300">
                              {q.num}
                            </span>
                            <span className="text-xs font-semibold leading-snug text-slate-800 dark:text-slate-100">
                              {q.title}
                            </span>
                          </div>
                          <span className="shrink-0 whitespace-nowrap rounded-md bg-white px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-sky-600 shadow-2xs dark:bg-slate-900 dark:text-sky-400">
                            {q.format(val)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={q.min}
                          max={q.max}
                          step={q.step}
                          value={val}
                          onChange={(e) => updateAnswerField(q.id, Number(e.target.value))}
                          className="mt-2.5 h-1.5 w-full cursor-pointer accent-sky-600"
                        />
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          {q.hint}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* USER-DEFINED CRITERIA */}
              <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    User-Defined Criteria
                  </h3>
                  <span
                    className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${TONE_CLASSES.good}`}
                  >
                    Criteria Score: {model.customScore}%
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Add personal habits or commute/time-management rules (e.g., revised flashcards
                  during tuition travel).
                </p>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Criterion Name
                    </label>
                    <input
                      type="text"
                      value={critName}
                      onChange={(e) => setCritName(e.target.value)}
                      placeholder="e.g., Used tuition transit for flashcards"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Weight
                    </label>
                    <select
                      value={critWeight}
                      onChange={(e) => setCritWeight(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      <option value="1">1.0x</option>
                      <option value="1.5">1.5x</option>
                      <option value="2">2.0x</option>
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Type
                    </label>
                    <select
                      value={critType}
                      onChange={(e) =>
                        setCritType(e.target.value as 'positive' | 'negative')
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      <option value="positive">Positive Habit (+)</option>
                      <option value="negative">Negative Drag (-)</option>
                    </select>
                  </div>
                  <div className="flex items-end sm:col-span-2">
                    <button
                      type="button"
                      onClick={handleAddCriterion}
                      className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </div>
                </div>

                <div className="mt-3 space-y-2">
                  {state.customCriteria.map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          {c.name}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span
                            className={`rounded-md border px-1.5 py-0.5 font-semibold ${
                              c.type === 'positive' ? TONE_CLASSES.good : TONE_CLASSES.bad
                            }`}
                          >
                            {c.type === 'positive' ? 'Positive Habit' : 'Negative Drag'}
                          </span>
                          <span>Weight: {c.weight}x</span>
                          <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                            Level: {c.score}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={c.score}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            commitState((prev) => ({
                              ...prev,
                              customCriteria: prev.customCriteria.map((x) =>
                                x.id === c.id ? { ...x, score: val } : x
                              ),
                            }));
                          }}
                          className="h-1.5 w-full cursor-pointer accent-sky-600"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          commitState((prev) => ({
                            ...prev,
                            customCriteria: prev.customCriteria.filter((x) => x.id !== c.id),
                          }))
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: TIME-BLOCK LEDGER */}
          {activeTab === 'blocks' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Time-Block Ledger: Planned vs. Realistically Happened
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Record planned study slots and what actually happened to catch overruns,
                    rigid-schedule collisions, and commute delays.
                  </p>
                </div>
                <span
                  className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${TONE_CLASSES.info}`}
                >
                  Time-Est. Accuracy: {model.timeEstAccuracy}%
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40 sm:grid-cols-12">
                <div className="sm:col-span-6">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Planned Subject / Topic Block
                  </label>
                  <input
                    type="text"
                    value={blkTopic}
                    onChange={(e) => setBlkTopic(e.target.value)}
                    placeholder="e.g., Physics — Rotational Motion Problems"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Planned Mins
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={480}
                    step={5}
                    value={blkPlanned}
                    onChange={(e) => setBlkPlanned(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Actual Focused Mins
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={480}
                    step={5}
                    value={blkActual}
                    onChange={(e) => setBlkActual(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Realistic Outcome
                  </label>
                  <select
                    value={blkStatus}
                    onChange={(e) =>
                      setBlkStatus(e.target.value as StudyPulseTimeBlock['status'])
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="Completed On Time">Completed On Time</option>
                    <option value="Overran Time">Overran Planned Time</option>
                    <option value="Cut Short">Cut Short / Interrupted</option>
                    <option value="Skipped">Skipped / Deferred</option>
                    <option value="Switched Task">Switched to Easier Task</option>
                  </select>
                </div>
                <div className="sm:col-span-5">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Variance Cause
                  </label>
                  <select
                    value={blkReason}
                    onChange={(e) => setBlkReason(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="On Target">On Target</option>
                    <option value="Tuition / Commute Delay">Tuition / Commute Delay</option>
                    <option value="Rain / Weather Disruption">Rain / Weather Disruption</option>
                    <option value="Underestimated Difficulty">Underestimated Difficulty</option>
                    <option value="Phone / Social Distraction">Phone / Social Distraction</option>
                    <option value="Late Start / Procrastination">Late Start / Procrastination</option>
                    <option value="Fatigue / Humidity Drain">Fatigue / Humidity Drain</option>
                  </select>
                </div>
                <div className="flex items-end sm:col-span-2">
                  <button
                    type="button"
                    onClick={handleAddBlock}
                    className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {state.timeBlocks.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    No time blocks logged yet.
                  </p>
                ) : (
                  state.timeBlocks.map((b) => {
                    const pm = Math.max(1, Number(b.plannedMins));
                    const am = Number(b.actualMins);
                    const pct = round((am / pm) * 100, 0);
                    const tone: TagTone =
                      b.status === 'Completed On Time'
                        ? 'good'
                        : b.status === 'Skipped' || b.status === 'Cut Short'
                        ? 'bad'
                        : 'warn';
                    return (
                      <div
                        key={b.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            {b.topic}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Planned: <strong className="font-mono">{pm}m</strong> → Actual:{' '}
                            <strong className="font-mono">{am}m</strong> ({pct}%) · Cause:{' '}
                            {b.reason}
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                            <div
                              className={`h-full rounded-full ${
                                pct >= 85 && pct <= 115
                                  ? 'bg-emerald-500'
                                  : pct > 115
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500'
                              }`}
                              style={{ width: `${clamp(pct, 0, 100)}%` }}
                            />
                          </div>
                        </div>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${TONE_CLASSES[tone]}`}
                        >
                          {b.status}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            commitState((prev) => ({
                              ...prev,
                              timeBlocks: prev.timeBlocks.filter((x) => x.id !== b.id),
                            }))
                          }
                          className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                          title="Delete block"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB 3: RECENT TESTS */}
          {activeTab === 'tests' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Recent Test Marks, Chapters &amp; Subjects
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Recency-weighted in MRQ &amp; PQ. Completed ASAN Exam Tracker papers auto-sync
                    here. Weak chapters (&lt;65%) trigger targeted suggestions.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${TONE_CLASSES.info}`}
                  >
                    {state.tests.length} Tests Logged
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('exam-tracker')}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    Open Exam Tracker
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-white dark:bg-slate-900">
                <StudyAdvisorPanel
                  userKey={userKey}
                  tasks={tasks}
                  notebooks={[]}
                  notePages={[]}
                  exams={workspaceExams}
                  countdowns={countdowns}
                  studyLogs={studyLogs}
                  onNavigate={onNavigate}
                  compact
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40 sm:grid-cols-12">
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Subject
                  </label>
                  <input
                    type="text"
                    value={testSubject}
                    onChange={(e) => setTestSubject(e.target.value)}
                    placeholder="Physics"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Chapter(s) / Topic
                  </label>
                  <input
                    type="text"
                    value={testChapter}
                    onChange={(e) => setTestChapter(e.target.value)}
                    placeholder="Rotational Motion"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Test Date
                  </label>
                  <input
                    type="date"
                    value={testDate}
                    onChange={(e) => setTestDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Marks
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={testObtained}
                    onChange={(e) => setTestObtained(e.target.value)}
                    placeholder="68"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Max Marks
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={0.5}
                    value={testMax}
                    onChange={(e) => setTestMax(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="sm:col-span-6">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Primary Error Cause
                  </label>
                  <select
                    value={testError}
                    onChange={(e) => setTestError(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="Concept Gap">Concept Gap</option>
                    <option value="Silly Mistakes">Silly Mistakes</option>
                    <option value="Time Pressure">Time Pressure</option>
                    <option value="Lack of Revision">Lack of Revision</option>
                    <option value="Strong Mastery">Strong Mastery (Minimal Errors)</option>
                  </select>
                </div>
                <div className="flex items-end sm:col-span-3">
                  <button
                    type="button"
                    onClick={handleAddTest}
                    className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Log Test
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {sortedTests.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    No test records yet.
                  </p>
                ) : (
                  sortedTests.map((t) => {
                    const pct = round((t.obtained / Math.max(1, t.max)) * 100, 1);
                    const tone: TagTone = pct >= 80 ? 'good' : pct >= 62 ? 'warn' : 'bad';
                    return (
                      <div
                        key={t.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                            <span>
                              {t.subject} — {t.chapter}
                            </span>
                            {t.source === 'exam-ledger' && (
                              <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-700 dark:text-cyan-300">
                                Exam Tracker Sync
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Date: {t.date} · Score:{' '}
                            <strong className="font-mono">
                              {t.obtained}/{t.max}
                            </strong>{' '}
                            · Focus Note: {t.errorType}
                          </div>
                        </div>
                        <span
                          className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${TONE_CLASSES[tone]}`}
                        >
                          {pct}%
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            commitState((prev) => ({
                              ...prev,
                              tests: prev.tests.filter((x) => x.id !== t.id),
                            }))
                          }
                          className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB 4: FUTURE EXAMS */}
          {activeTab === 'exams' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Future Exam Plans &amp; Pressure Modeling
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Models Academic Pressure Factor (APF) calibrated to your Pressure Response
                    &amp; Schedule Stiffness. Countdowns &amp; Exam Tracker schedules sync in one
                    click.
                  </p>
                </div>
                <span
                  className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${TONE_CLASSES.warn}`}
                >
                  Pressure Load: {round(model.apf, 0)}/100
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Exam / Subject Name
                  </label>
                  <input
                    type="text"
                    value={examName}
                    onChange={(e) => setExamName(e.target.value)}
                    placeholder="e.g., Physics Unit Exam"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Target Date
                  </label>
                  <input
                    type="date"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Readiness %
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={examReadiness}
                    onChange={(e) => setExamReadiness(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Stakes / Weight
                  </label>
                  <select
                    value={examWeight}
                    onChange={(e) => setExamWeight(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="0.7">Low (0.7x Quiz)</option>
                    <option value="1.0">Medium (1.0x Term)</option>
                    <option value="1.4">High (1.4x Mock)</option>
                    <option value="1.8">Critical (1.8x Final)</option>
                  </select>
                </div>
                <div className="flex justify-end sm:col-span-12">
                  <button
                    type="button"
                    onClick={handleAddExam}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Exam Plan
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {sortedExams.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    No upcoming exams added.
                  </p>
                ) : (
                  sortedExams.map((ex) => {
                    const dLeft = daysBetween(localDateStr(0), ex.date);
                    const tone: TagTone =
                      dLeft <= 7 && ex.readiness < 70
                        ? 'bad'
                        : dLeft <= 14
                        ? 'warn'
                        : 'info';
                    return (
                      <div
                        key={ex.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                            <span>{ex.name}</span>
                            {ex.source === 'workspace' && (
                              <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                                ASAN Sync
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Date: {ex.date} · Readiness:{' '}
                            <strong className="font-mono">{ex.readiness}%</strong> · Stakes:{' '}
                            {ex.weight}x
                          </div>
                        </div>
                        <span
                          className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${TONE_CLASSES[tone]}`}
                        >
                          {dLeft >= 0 ? `${dLeft}d left` : 'Passed'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            commitState((prev) => ({
                              ...prev,
                              exams: prev.exams.filter((x) => x.id !== ex.id),
                            }))
                          }
                          className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB 5: WEATHER & ENVIRONMENT */}
          {activeTab === 'weather' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Live Weather, Rain &amp; Humidity Forecast (Open-Meteo API)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Combines temperature, rain (mm) &amp; humidity (%) with your P1–P3 climate
                    traits and syncs directly with your ASAN Dashboard location.
                  </p>
                </div>
                <span
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                    state.weather.liveLoaded ? TONE_CLASSES.good : TONE_CLASSES.info
                  }`}
                >
                  {weatherSyncing
                    ? 'Syncing Open-Meteo...'
                    : state.weather.liveLoaded
                    ? 'Live Open-Meteo Synced'
                    : 'Baseline Mode'}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40 sm:grid-cols-12">
                <div className="sm:col-span-6">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Search City
                  </label>
                  <input
                    type="text"
                    value={cityQuery}
                    onChange={(e) => setCityQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && void handleSearchCityWeather()}
                    placeholder="e.g., Mumbai, Chennai, Bengaluru, Delhi"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="flex items-end sm:col-span-3">
                  <button
                    type="button"
                    disabled={weatherSyncing}
                    onClick={() => void handleSearchCityWeather()}
                    className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700 disabled:opacity-60"
                  >
                    <Search className="h-3.5 w-3.5" />
                    Fetch City
                  </button>
                </div>
                <div className="flex items-end sm:col-span-3">
                  <button
                    type="button"
                    disabled={weatherSyncing}
                    onClick={handleUseGeoWeather}
                    className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    Use GPS
                  </button>
                </div>
                <div className="sm:col-span-12">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Indoor Climate Control (AC / Dehumidifier / Heater)
                  </label>
                  <select
                    value={state.weather.climateControlled}
                    onChange={(e) =>
                      commitState((prev) => ({
                        ...prev,
                        weather: {
                          ...prev.weather,
                          climateControlled: e.target.value as 'yes' | 'no',
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="no">
                      No — Exposed to Ambient Humidity &amp; Temperature
                    </option>
                    <option value="yes">
                      Yes — Climate-Controlled Room (buffers heat/humidity by 65–70%)
                    </option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 dark:border-sky-500/30 dark:bg-sky-950/25">
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {state.weather.city} — {wmoDesc(state.weather.current.code)}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    Temp: {state.weather.current.temp}°C (Feels{' '}
                    {state.weather.current.apparent}°C) · Humidity:{' '}
                    {state.weather.current.humidity}% · Rain:{' '}
                    {state.weather.current.rain ?? 0}mm · Wind:{' '}
                    {state.weather.current.wind} km/h
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-2xl font-extrabold tabular-nums text-sky-600 dark:text-sky-400">
                    {model.weatherComfortToday}/100
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Personalized Climate Index
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {state.weather.daily.slice(0, 4).map((d, idx) => {
                  const avgT = (d.maxT + d.minT) / 2;
                  const cScore = computePersonalizedClimateComfort(
                    avgT,
                    d.hum ?? 65,
                    d.rain ?? 0,
                    d.code ?? 1,
                    state.weather.climateControlled,
                    state.profile
                  );
                  return (
                    <div
                      key={d.date}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center dark:border-slate-800 dark:bg-slate-800/40"
                    >
                      <div className="text-xs font-bold text-sky-600 dark:text-sky-400">
                        {idx === 0 ? 'Today' : dayNameShort(d.date)}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400">{d.date}</div>
                      <div className="my-1 font-mono text-sm font-bold text-slate-900 dark:text-white">
                        {round(d.minT, 0)}° / {round(d.maxT, 0)}°C
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {wmoDesc(d.code)}
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-cyan-600 dark:text-cyan-400">
                        {round(d.hum ?? 65, 0)}% RH · {round(d.rain ?? 0, 1)}mm
                      </div>
                      <span
                        className={`mt-2 inline-block rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          cScore >= 75 ? TONE_CLASSES.good : TONE_CLASSES.warn
                        }`}
                      >
                        Index {round(cScore, 0)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 6: REGULARITY & HISTORY LOG */}
          {activeTab === 'history' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Daily Log History &amp; Planning Regularity
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Tracks logging regularity (CRQ) and historical Plan-to-Reality Fulfillment
                    ratio to calibrate future predictions.
                  </p>
                </div>
                <span
                  className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${TONE_CLASSES.good}`}
                >
                  Streak: {model.streak} day(s)
                </span>
              </div>

              <div className="space-y-2">
                {sortedHistory.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    No daily logs saved yet. Click &quot;Save Daily Record&quot; or &quot;Load
                    10-Day Sample&quot;.
                  </p>
                ) : (
                  sortedHistory.map((h) => {
                    const pH = h.plannedHours ?? h.studyHours;
                    const fulf = round((h.studyHours / Math.max(0.5, pH)) * 100, 0);
                    return (
                      <div
                        key={h.date}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                            {h.date} — Eff: {h.efficiency}% | Eft: {h.effectiveness}% | TMQ:{' '}
                            {h.tmq ?? '--'}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Plan: {pH}h → Focus: {h.studyHours}h ({fulf}%) · Travel:{' '}
                            {h.travelMins ?? 0}m · Distraction: {h.distractionMins}m · PQ {h.pq}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            commitState((prev) => ({
                              ...prev,
                              history: prev.history.filter((x) => x.date !== h.date),
                            }))
                          }
                          className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
          {/* TAB 7: TRENDS & WEATHER GRAPHS */}
          {activeTab === 'trends' && (
            <StudyPulseTrendsSection
              logDate={logDate}
              history={state.history}
              weather={state.weather}
              current={{
                efficiency: model.efficiency,
                effectiveness: model.effectiveness,
                pq: model.pq,
                erq: model.erq,
                piq: model.piq,
                tmq: model.tmq,
                crq: model.crq,
                mrq: model.mrq,
                pri: model.pri,
                esq: model.esq,
                apf: model.apf,
                plannedHrs: model.plannedHrs,
                actualHrs: model.actualHrs,
                distHrs: model.distHrs,
                travelMins: model.travelMins,
                weatherComfortToday: model.weatherComfortToday,
              }}
              predictions={model.predictions.map((p) => ({
                date: p.date,
                dayName: p.dayName,
                efficiency: p.efficiency,
                effectiveness: p.effectiveness,
                pq: p.pq,
                erq: p.erq,
                piq: p.piq,
                tmq: p.tmq,
                realisticHrs: p.realisticHrs,
                fc: p.fc,
                comfort: p.fcComfort,
              }))}
              weatherSyncing={weatherSyncing}
              onRefreshWeather={() => {
                if (state.weather.latitude && state.weather.longitude) {
                  void fetchWeatherByCoords(
                    state.weather.latitude,
                    state.weather.longitude,
                    state.weather.city
                  );
                } else {
                  handleUseGeoWeather();
                }
              }}
              onLoadSampleHistory={handleLoadSampleHistory}
              wmoDesc={wmoDesc}
              computeComfort={(tempC, humidity, rainMm, weatherCode) =>
                computePersonalizedClimateComfort(
                  tempC,
                  humidity,
                  rainMm,
                  weatherCode,
                  state.weather.climateControlled,
                  state.profile
                )
              }
            />
          )}
        </section>

        {/* RIGHT DASHBOARD ANALYTICS COLUMN (5 COLS, HIDDEN WHEN TRENDS IS FULL-WIDTH) */}
        {activeTab !== 'trends' && (
        <aside className="space-y-4 xl:col-span-5">
          {/* DIAGNOSTICS */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                <Sliders className="h-4 w-4 text-sky-500" />
                Planning, Commute &amp; Stiffness Diagnostics
              </h2>
              <span
                className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${TONE_CLASSES[model.biasTone]}`}
              >
                {model.planningBias}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Plan Fulfillment (Hours)
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-cyan-600 dark:text-cyan-400">
                  {model.hourFulfillPct}%
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Task Completion Ratio
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {model.taskFulfillPct}%
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Time-Estimation Accuracy
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-sky-600 dark:text-sky-400">
                  {model.timeEstAccuracy}%
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Calibrated Capacity
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
                  {model.calibratedCapacityHrs} hrs/day
                </div>
              </div>
            </div>
          </div>

          {/* NEXT 3 DAYS PREDICTION + TRAJECTORY CHART */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                <Compass className="h-4 w-4 text-emerald-500" />
                Next 3 Days’ Record Prediction
              </h2>
              <span
                className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${TONE_CLASSES.info}`}
              >
                Confidence: {model.predConfidence}%
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Incorporates Rain, Humidity, Tuition Commute, Schedule Stiffness, Holiday Traits,
              CRQ &amp; Exam Pressure.
            </p>

            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1 2xl:grid-cols-3">
              {model.predictions.map((p) => (
                <div
                  key={p.date}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {p.dayName} ({p.date.slice(5)})
                    </span>
                    <span
                      className={`shrink-0 whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-semibold ${TONE_CLASSES[p.outlookTone]}`}
                    >
                      {p.outlook}
                    </span>
                  </div>
                  <div className="my-2 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] text-slate-400">Efficiency</div>
                      <div className="font-mono text-base font-extrabold tabular-nums text-sky-600 dark:text-sky-400">
                        {p.efficiency}%
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-slate-400">Effectiveness</div>
                      <div className="font-mono text-base font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {p.effectiveness}%
                      </div>
                    </div>
                  </div>
                  <div className="space-y-0.5 border-t border-slate-200 pt-1.5 text-[10px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    <div className="flex justify-between font-mono">
                      <span>
                        Cap: <strong>{p.realisticHrs}h</strong>
                        {p.isWknd ? ' (Wknd)' : ''}
                      </span>
                      <span>
                        {round(p.fc.rain ?? 0, 1)}mm · {round(p.fc.hum ?? 65, 0)}%RH
                      </span>
                    </div>
                    <div className="font-mono">
                      PQ {p.pq} · ERQ {p.erq} · PIQ {p.piq} · TMQ {p.tmq}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* SVG TRAJECTORY CHART */}
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  <strong className="text-slate-700 dark:text-slate-200">Trajectory:</strong>{' '}
                  History → Today → 3-Day Forecast
                </span>
                <span className="flex items-center gap-2.5 font-mono">
                  <span className="text-sky-600 dark:text-sky-400">● Eff</span>
                  <span className="text-emerald-600 dark:text-emerald-400">● Eft</span>
                  <span className="text-cyan-600 dark:text-cyan-400">● TMQ</span>
                </span>
              </div>

              <div className="relative">
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="h-48 w-full overflow-visible select-none"
                >
                  {[25, 50, 75, 100].map((val) => {
                    const y = yFor(val);
                    return (
                      <g key={val}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={svgW - padR}
                          y2={y}
                          className="stroke-slate-200 dark:stroke-slate-800"
                          strokeWidth={1}
                        />
                        <text
                          x={2}
                          y={y + 3.5}
                          className="fill-slate-400 font-mono text-[10px]"
                        >
                          {val}%
                        </text>
                      </g>
                    );
                  })}

                  {todayIdx >= 0 && (
                    <rect
                      x={xFor(todayIdx)}
                      y={padT}
                      width={Math.max(0, svgW - padR - xFor(todayIdx))}
                      height={plotH}
                      className="fill-sky-500/8 dark:fill-sky-400/10"
                    />
                  )}

                  {(
                    [
                      { key: 'eff' as const, stroke: '#0284c7' },
                      { key: 'eft' as const, stroke: '#059669' },
                      { key: 'tmq' as const, stroke: '#0891b2' },
                    ] as const
                  ).map((series) => (
                    <g key={series.key}>
                      {chartPoints.slice(0, -1).map((pt, i) => {
                        const nxt = chartPoints[i + 1];
                        return (
                          <line
                            key={`${series.key}-${i}`}
                            x1={xFor(i)}
                            y1={yFor(pt[series.key])}
                            x2={xFor(i + 1)}
                            y2={yFor(nxt[series.key])}
                            stroke={series.stroke}
                            strokeWidth={2.2}
                            strokeDasharray={nxt.future ? '5 4' : undefined}
                          />
                        );
                      })}
                      {chartPoints.map((pt, i) => (
                        <circle
                          key={`${series.key}-dot-${i}`}
                          cx={xFor(i)}
                          cy={yFor(pt[series.key])}
                          r={pt.future ? 4 : 3.2}
                          stroke={series.stroke}
                          strokeWidth={2}
                          fill={pt.future ? '#ffffff' : series.stroke}
                          className="dark:fill-slate-900"
                        />
                      ))}
                    </g>
                  ))}

                  {chartPoints.map((pt, i) => (
                    <g
                      key={`lbl-${pt.label}-${i}`}
                      onMouseEnter={() => setHoveredChartIdx(i)}
                      onMouseLeave={() => setHoveredChartIdx(null)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={xFor(i) - 18}
                        y={padT}
                        width={36}
                        height={plotH + padB}
                        fill="transparent"
                      />
                      <text
                        x={xFor(i)}
                        y={svgH - 7}
                        textAnchor="middle"
                        className={`font-mono text-[10px] ${
                          pt.label === 'Today'
                            ? 'fill-sky-600 font-bold dark:fill-sky-400'
                            : 'fill-slate-400'
                        }`}
                      >
                        {pt.label}
                      </text>
                    </g>
                  ))}
                </svg>

                {hoveredChartIdx !== null && chartPoints[hoveredChartIdx] && (
                  <div className="mt-1 flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                    <span>
                      {chartPoints[hoveredChartIdx].label}
                      {chartPoints[hoveredChartIdx].future ? ' (Forecast)' : ''}
                    </span>
                    <span>
                      Eff {chartPoints[hoveredChartIdx].eff}% · Eft{' '}
                      {chartPoints[hoveredChartIdx].eft}% · TMQ{' '}
                      {chartPoints[hoveredChartIdx].tmq}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* PERSONALIZED FOCUS SUGGESTIONS */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                <Brain className="h-4 w-4 text-amber-500" />
                Personalized Focus Area Suggestions
              </h2>
              <span
                className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${TONE_CLASSES.warn}`}
              >
                {model.suggestions.length} Insights
              </span>
            </div>

            <div className="mt-3 space-y-2.5">
              {model.suggestions.map((s, idx) => {
                const badgeTone: TagTone =
                  s.severity === 'crit'
                    ? 'bad'
                    : s.severity === 'warn'
                    ? 'warn'
                    : s.severity === 'info'
                    ? 'info'
                    : 'good';
                return (
                  <div
                    key={`${s.title}-${idx}`}
                    className={`rounded-xl border p-3 ${SEV_CLASSES[s.severity]}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {s.title}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${TONE_CLASSES[badgeTone]}`}
                      >
                        {s.badge}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {s.body}
                    </p>
                    {s.actionNav && s.actionLabel && (
                      <button
                        type="button"
                        onClick={() => onNavigate(s.actionNav!)}
                        className="mt-2 inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        {s.actionLabel}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
        )}
      </div>

      {/* FLOATING TOAST */}
      {toastMsg && (
        <div className="fixed right-5 bottom-5 z-50 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-lg dark:border-slate-600 dark:bg-slate-800">
          {toastMsg}
        </div>
      )}
    </div>
  );
};
