import type { NavSection } from '../types';

export interface WeatherStudyPrefs {
  showModalOnDashboardOpen: boolean;
  useGeolocation: boolean;
  cityName: string;
  latitude: number;
  longitude: number;
  tempUnit: 'C' | 'F';
  studyChronotype: 'balanced' | 'early-bird' | 'night-owl';
}

export const DEFAULT_WEATHER_PREFS: WeatherStudyPrefs = {
  showModalOnDashboardOpen: true,
  useGeolocation: true,
  cityName: 'New Delhi',
  latitude: 28.6139,
  longitude: 77.209,
  tempUnit: 'C',
  studyChronotype: 'balanced',
};

export interface LiveWeatherData {
  cityName: string;
  latitude: number;
  longitude: number;
  tempC: number;
  apparentTempC: number;
  humidityPct: number;
  windKmh: number;
  precipMm: number;
  weatherCode: number;
  isDay: boolean;
  dailyMaxC: number;
  dailyMinC: number;
  precipProbPct: number;
  fetchedAt: string;
  conditionLabel: string;
  conditionGroup: 'clear' | 'cloudy' | 'rain' | 'storm' | 'fog' | 'cold';
}

export interface WeatherStudyBriefing {
  focusPowerPct: number;
  estimatedProductiveHours: number;
  thermalZone: 'Optimal Thermal' | 'Chilly Alert' | 'Warm Caution' | 'Rainy Cozy';
  primaryStrategyTitle: string;
  primaryStrategyDetail: string;
  secondaryMicroTips: string[];
  universalStrategyTitle: string;
  universalStrategyDetail: string;
  quoteText: string;
  quoteAuthor: string;
  asanHighlight: {
    section: NavSection;
    title: string;
    reason: string;
    ctaLabel: string;
  };
}

export function decodeWmoCode(code: number, tempC: number): {
  label: string;
  group: LiveWeatherData['conditionGroup'];
} {
  if (code >= 95) return { label: 'Thunderstorm', group: 'storm' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: code >= 63 ? 'Rainy' : 'Light Drizzle / Rain', group: 'rain' };
  }
  if (code >= 71 && code <= 77) return { label: 'Snow / Frost', group: 'cold' };
  if (code === 45 || code === 48) return { label: 'Fog / Mist', group: 'fog' };
  if (code === 1 || code === 2 || code === 3) {
    return { label: code === 3 ? 'Overcast' : 'Partly Cloudy', group: 'cloudy' };
  }
  if (tempC <= 15) return { label: 'Crisp & Cool', group: 'cold' };
  return { label: 'Clear Sky', group: 'clear' };
}

export async function searchCityGeocode(query: string): Promise<
  Array<{ name: string; country: string; admin1?: string; latitude: number; longitude: number }>
> {
  const q = query.trim();
  if (!q) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('City lookup failed');
  const data = (await res.json()) as {
    results?: Array<{ name: string; country?: string; admin1?: string; latitude: number; longitude: number }>;
  };
  return (data.results || []).map((r) => ({
    name: r.name,
    country: r.country || '',
    admin1: r.admin1,
    latitude: r.latitude,
    longitude: r.longitude,
  }));
}

export async function fetchLiveWeather(
  latitude: number,
  longitude: number,
  cityName: string
): Promise<LiveWeatherData> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
    String(latitude)
  )}&longitude=${encodeURIComponent(
    String(longitude)
  )}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=1`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Weather API responded with ${res.status}`);
  }
  const json = (await res.json()) as {
    current?: {
      temperature_2m?: number;
      relative_humidity_2m?: number;
      apparent_temperature?: number;
      is_day?: number;
      precipitation?: number;
      weather_code?: number;
      wind_speed_10m?: number;
    };
    daily?: {
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
      precipitation_probability_max?: number[];
    };
  };

  const cur = json.current || {};
  const tempC = Number.isFinite(cur.temperature_2m) ? Number(cur.temperature_2m) : 24;
  const code = Number.isFinite(cur.weather_code) ? Number(cur.weather_code) : 0;
  const decoded = decodeWmoCode(code, tempC);

  return {
    cityName,
    latitude,
    longitude,
    tempC,
    apparentTempC: Number.isFinite(cur.apparent_temperature) ? Number(cur.apparent_temperature) : tempC,
    humidityPct: Number.isFinite(cur.relative_humidity_2m) ? Number(cur.relative_humidity_2m) : 50,
    windKmh: Number.isFinite(cur.wind_speed_10m) ? Number(cur.wind_speed_10m) : 8,
    precipMm: Number.isFinite(cur.precipitation) ? Number(cur.precipitation) : 0,
    weatherCode: code,
    isDay: cur.is_day !== 0,
    dailyMaxC: Number.isFinite(json.daily?.temperature_2m_max?.[0])
      ? Number(json.daily!.temperature_2m_max![0])
      : tempC + 4,
    dailyMinC: Number.isFinite(json.daily?.temperature_2m_min?.[0])
      ? Number(json.daily!.temperature_2m_min![0])
      : tempC - 4,
    precipProbPct: Number.isFinite(json.daily?.precipitation_probability_max?.[0])
      ? Number(json.daily!.precipitation_probability_max![0])
      : 10,
    fetchedAt: new Date().toISOString(),
    conditionLabel: decoded.label,
    conditionGroup: decoded.group,
  };
}

const UNIVERSAL_STRATEGIES = [
  {
    title: 'Active Recall Before Re-Reading',
    detail:
      'Close your book and write down every formula, diagram, or definition from memory first, then fill gaps in a second ink color.',
  },
  {
    title: '50 / 10 Ultradian Focus Cycles',
    detail:
      'Work at full cognitive intensity on a single problem set for 50 minutes, followed by a screen-free 10-minute movement break.',
  },
  {
    title: 'Interleaved Concept Mixing',
    detail:
      'Alternate between 2 related chapters (e.g. Mechanics + Calculus or Organic + Kinetics) to strengthen exam pattern recognition.',
  },
  {
    title: 'Two-Pass Mock Exam Strategy',
    detail:
      'Solve all 100% certain questions in Pass 1 for rapid momentum, then allocate deep analytical time to flagged questions in Pass 2.',
  },
  {
    title: 'Mistake-Ledger Loop',
    detail:
      'Tag every solved question with why an error happened (concept gap, sign flip, or unit slip) and retest only flagged topics 48 hours later.',
  },
];

const SUCCESS_QUOTES = [
  {
    text: 'Discipline is choosing between what you want now and what you want most.',
    author: 'Abraham Lincoln',
  },
  {
    text: 'Success is the sum of small efforts, repeated day in and day out.',
    author: 'Robert Collier',
  },
  {
    text: 'It is not that I am so smart; I just stay with problems longer.',
    author: 'Albert Einstein',
  },
  {
    text: 'Focus on the process of mastering one concept today; scores are simply the echo of clarity.',
    author: 'ASAN Study Principle',
  },
  {
    text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.',
    author: 'Will Durant',
  },
];

export function buildWeatherStudyBriefing(
  weather: LiveWeatherData,
  prefs: WeatherStudyPrefs,
  nowDate: Date = new Date()
): WeatherStudyBriefing {
  const hour = nowDate.getHours();
  const isMorning = hour >= 5 && hour < 12;
  const isAfternoon = hour >= 12 && hour < 17;

  // Focus power score grounded in ergonomic thermal comfort (21.5C optimal) + humidity + condition
  const tempDiff = Math.abs(weather.tempC - 21.5);
  let focusScore = 94 - tempDiff * 1.35;
  if (weather.humidityPct > 72) focusScore -= (weather.humidityPct - 72) * 0.35;
  if (weather.conditionGroup === 'rain' || weather.conditionGroup === 'cloudy') focusScore += 3;
  if (weather.conditionGroup === 'storm') focusScore -= 4;
  if (isMorning && prefs.studyChronotype !== 'night-owl') focusScore += 4;
  if (!isMorning && !isAfternoon && prefs.studyChronotype === 'night-owl') focusScore += 4;

  const focusPowerPct = Math.round(Math.max(58, Math.min(97, focusScore)));
  const estimatedProductiveHours = Number((3.5 + ((focusPowerPct - 55) / 42) * 4.5).toFixed(1));

  let thermalZone: WeatherStudyBriefing['thermalZone'] = 'Optimal Thermal';
  let primaryStrategyTitle = 'Focus on New Concept Mastery';
  let primaryStrategyDetail =
    'Mild, balanced weather supports sustained prefrontal alertness. Tackle unfamiliar derivations and core new concepts now.';
  let secondaryMicroTips = [
    'Keep a full water bottle on your desk and maintain upright posture.',
    'Schedule difficult numerical sets while energy peaks.',
  ];
  let asanHighlight: WeatherStudyBriefing['asanHighlight'] = {
    section: 'formula-calculator',
    title: 'Universal Equation Solver (UES)',
    reason: 'Ideal weather alertness makes this the best window for multi-step Physics/Maths problem solving.',
    ctaLabel: 'Open Equation Solver',
  };

  if (weather.tempC <= 18 || weather.conditionGroup === 'cold') {
    thermalZone = 'Chilly Alert';
    primaryStrategyTitle = isMorning
      ? 'Make the Most of Morning Time & Skip the Blanket'
      : 'Focus on Writing & Active Problem Drills';
    primaryStrategyDetail =
      "Cool temperatures trigger drowsiness if you curl up. Don't wear a blanket as you study — wear layers at a proper desk and focus on vigorous handwritten practice or derivations.";
    secondaryMicroTips = [
      'Sit upright away from your bed; keep feet covered with warm socks instead of using a blanket.',
      'Do 20 minutes of fast handwritten numericals before reading theory.',
      isMorning ? 'Use morning alertness for highest-weightage chapters.' : 'Use warm lighting and short active breaks.',
    ];
    asanHighlight = {
      section: 'whiteboards',
      title: 'ASAN Paper Whiteboard Studio',
      reason: 'Active handwriting & vector sketching keeps your mind alert and beats cold-weather sluggishness.',
      ctaLabel: 'Open Whiteboards',
    };
  } else if (weather.conditionGroup === 'rain' || weather.conditionGroup === 'storm') {
    thermalZone = 'Rainy Cozy';
    primaryStrategyTitle = 'Focus on Writing & Deep Derivation Blocks';
    primaryStrategyDetail =
      'Rain and overcast skies naturally filter outdoor distractions. Channel this calm acoustic atmosphere into focused writing, structured note synthesis, and full-length mock sets.';
    secondaryMicroTips = [
      'Silence phone notifications and lock in a 50-minute writing block.',
      'Try to make the most out of morning or cool calm windows for dense topics.',
    ];
    asanHighlight = {
      section: 'notes',
      title: 'A4 Structured Notebooks',
      reason: 'Cozy rainy weather is unmatched for drafting clean revision notes and solved derivations.',
      ctaLabel: 'Open My Notes',
    };
  } else if (weather.tempC >= 30 || (isAfternoon && weather.humidityPct >= 68)) {
    thermalZone = 'Warm Caution';
    primaryStrategyTitle = isAfternoon
      ? 'Focus on Active Revision & Short Recall Sprints'
      : 'Try to Make the Most Out of Morning Time';
    primaryStrategyDetail = isAfternoon
      ? 'Afternoon heat lowers sustained heavy reading endurance. Pivot to rapid formula revision, error-log flashcards, and interactive visual labs instead of passive chapters.'
      : 'Temperatures rise later today — finish your heaviest new concepts this morning and save light revision for afternoon.';
    secondaryMicroTips = [
      'Stay hydrated with electrolytes and use 30–35 min timed sprint blocks.',
      'Save heavy theorem proofs for cooler morning or late evening windows.',
    ];
    asanHighlight = {
      section: 'timers',
      title: 'Focus & Exam Hall Timers',
      reason: 'Short structured timer sprints prevent heat fatigue and keep pace crisp.',
      ctaLabel: 'Open Timers',
    };
  } else if (isMorning) {
    thermalZone = 'Optimal Thermal';
    primaryStrategyTitle = 'Morning Peak: New Concept + Revision Pair';
    primaryStrategyDetail =
      'Clean morning conditions give top cognitive bandwidth. Try to make the most out of morning time by pairing 1 new concept module with a quick 15-minute revision sweep.';
    secondaryMicroTips = [
      "Don't wear a blanket as you study even if morning air feels crisp — sit upright at your study table.",
      'Lock 1 flagship exam target in Exam Tracker right now.',
    ];
    asanHighlight = {
      section: 'exam-tracker',
      title: 'Exam Tracker & Question Vault',
      reason: 'Audit your upcoming exam targets and lock today’s highest-priority chapter.',
      ctaLabel: 'Open Exam Tracker',
    };
  } else {
    thermalZone = 'Optimal Thermal';
    primaryStrategyTitle = 'Focus on Revision & Visual Experimentation';
    primaryStrategyDetail =
      'Comfortable ambient weather supports balanced conceptual revision, visual checks, and steady evening recall.';
    secondaryMicroTips = [
      'Spend the final 20 minutes summarizing today’s key formulas without notes.',
      'Review weak topics before wrapping up.',
    ];
    asanHighlight = {
      section: 'physics-lab',
      title: 'ASAN Virtual Labs',
      reason: 'Reinforce revision concepts through hands-on interactive apparatus and instant readouts.',
      ctaLabel: 'Open Physics Lab',
    };
  }

  const dayIndex = Math.floor(nowDate.getTime() / 86400000);
  const strat = UNIVERSAL_STRATEGIES[dayIndex % UNIVERSAL_STRATEGIES.length];
  const quote = SUCCESS_QUOTES[dayIndex % SUCCESS_QUOTES.length];

  return {
    focusPowerPct,
    estimatedProductiveHours,
    thermalZone,
    primaryStrategyTitle,
    primaryStrategyDetail,
    secondaryMicroTips,
    universalStrategyTitle: strat.title,
    universalStrategyDetail: strat.detail,
    quoteText: quote.text,
    quoteAuthor: quote.author,
    asanHighlight,
  };
}

export function formatTemp(tempC: number, unit: 'C' | 'F'): string {
  if (unit === 'F') {
    return `${Math.round((tempC * 9) / 5 + 32)}°F`;
  }
  return `${Math.round(tempC)}°C`;
}
