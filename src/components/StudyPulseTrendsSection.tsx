import React, { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  RefreshCw,
  Sparkles,
  Sun,
  Thermometer,
  TrendingDown,
  TrendingUp,
  Wind,
} from 'lucide-react';
import type {
  StudyPulseHistoryEntry,
  StudyPulseWeatherDaily,
  StudyPulseWeatherState,
} from './StudyPulseView';

export interface TrendsForecastPoint {
  date: string;
  dayName: string;
  efficiency: number;
  effectiveness: number;
  pq: number;
  erq: number;
  piq: number;
  tmq: number;
  realisticHrs: number;
  fc: StudyPulseWeatherDaily;
  comfort: number;
}

export interface TrendsCurrentMetrics {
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
  travelMins: number;
  weatherComfortToday: number;
}

interface StudyPulseTrendsSectionProps {
  logDate: string;
  history: StudyPulseHistoryEntry[];
  weather: StudyPulseWeatherState;
  current: TrendsCurrentMetrics;
  predictions: TrendsForecastPoint[];
  weatherSyncing: boolean;
  onRefreshWeather: () => void;
  onLoadSampleHistory: () => void;
  wmoDesc: (code: number) => string;
  computeComfort: (
    tempC: number,
    humidity: number,
    rainMm: number,
    weatherCode: number
  ) => number;
}

interface ChartDatum {
  key: string;
  date: string;
  label: string;
  isToday: boolean;
  isForecast: boolean;
  pq: number;
  erq: number;
  piq: number;
  tmq: number;
  efficiency: number;
  effectiveness: number;
  plannedHours: number;
  studyHours: number;
  distractionHrs: number;
  temp: number | null;
  humidity: number | null;
  rain: number | null;
  weatherCode: number | null;
  weatherText: string;
  comfort: number | null;
}

type RangeFilter = '7d' | '14d' | 'all';
type WeatherOverlayKey = 'rain' | 'humidity' | 'comfort';

const METRIC_META = [
  { key: 'pq' as const, label: 'PQ', name: 'Progress Quotient', color: '#10b981' },
  { key: 'erq' as const, label: 'ERQ', name: 'Emotion & Regulation', color: '#a855f7' },
  { key: 'piq' as const, label: 'PIQ', name: 'Implementation', color: '#0ea5e9' },
  { key: 'tmq' as const, label: 'TMQ', name: 'Time Management', color: '#06b6d4' },
  { key: 'efficiency' as const, label: 'Eff%', name: 'Efficiency', color: '#38bdf8' },
  { key: 'effectiveness' as const, label: 'Eft%', name: 'Effectiveness', color: '#f59e0b' },
];

function WeatherIcon({ code, className = 'h-4 w-4' }: { code: number | null; className?: string }) {
  if (code === null || code === undefined) return <Cloud className={`${className} text-slate-400`} />;
  if (code === 0 || code === 1) return <Sun className={`${className} text-amber-400`} />;
  if (code === 2) return <CloudSun className={`${className} text-sky-400`} />;
  if (code === 3) return <Cloud className={`${className} text-slate-400`} />;
  if (code === 45 || code === 48) return <CloudFog className={`${className} text-slate-400`} />;
  if (code >= 51 && code <= 57) return <CloudDrizzle className={`${className} text-cyan-400`} />;
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82))
    return <CloudRain className={`${className} text-sky-500`} />;
  if (code >= 71 && code <= 77) return <CloudSnow className={`${className} text-indigo-300`} />;
  if (code >= 95) return <CloudLightning className={`${className} text-amber-500`} />;
  return <CloudSun className={`${className} text-sky-400`} />;
}

function formatDelta(val: number): string {
  const r = Math.round(val * 10) / 10;
  return r > 0 ? `+${r}` : `${r}`;
}

export const StudyPulseTrendsSection: React.FC<StudyPulseTrendsSectionProps> = ({
  logDate,
  history,
  weather,
  current,
  predictions,
  weatherSyncing,
  onRefreshWeather,
  onLoadSampleHistory,
  wmoDesc,
  computeComfort,
}) => {
  const [range, setRange] = useState<RangeFilter>('all');
  const [showForecast, setShowForecast] = useState(true);
  const [activeMetrics, setActiveMetrics] = useState<Array<'pq' | 'erq' | 'piq' | 'tmq' | 'efficiency' | 'effectiveness'>>([
    'pq',
    'erq',
    'piq',
    'tmq',
  ]);
  const [weatherOverlay, setWeatherOverlay] = useState<WeatherOverlayKey>('rain');

  const toggleMetric = (k: 'pq' | 'erq' | 'piq' | 'tmq' | 'efficiency' | 'effectiveness') => {
    setActiveMetrics((prev) =>
      prev.includes(k) ? (prev.length > 1 ? prev.filter((x) => x !== k) : prev) : [...prev, k]
    );
  };

  const trendData = useMemo<ChartDatum[]>(() => {
    const sorted = [...history]
      .filter((h) => h.date !== logDate)
      .sort((a, b) => a.date.localeCompare(b.date));
    const sliced =
      range === '7d' ? sorted.slice(-6) : range === '14d' ? sorted.slice(-13) : sorted;

    const histRows: ChartDatum[] = sliced.map((h) => {
      const w = h.weather;
      const temp = w ? w.temp : null;
      const humidity = w ? w.humidity : null;
      const rain = w ? w.rain : null;
      const code = w ? w.code : null;
      const comfort = w
        ? w.comfort ?? computeComfort(w.temp, w.humidity, w.rain, w.code)
        : null;
      return {
        key: `h-${h.date}`,
        date: h.date,
        label: h.date.slice(5),
        isToday: false,
        isForecast: false,
        pq: Math.round(h.pq),
        erq: Math.round(h.erq),
        piq: Math.round(h.piq),
        tmq: Math.round(h.tmq),
        efficiency: Math.round(h.efficiency),
        effectiveness: Math.round(h.effectiveness),
        plannedHours: Number((h.plannedHours ?? h.studyHours).toFixed(1)),
        studyHours: Number(h.studyHours.toFixed(1)),
        distractionHrs: Number((h.distractionMins / 60).toFixed(2)),
        temp,
        humidity,
        rain,
        weatherCode: code,
        weatherText: code !== null ? wmoDesc(code) : 'Not recorded',
        comfort,
      };
    });

    const todayRow: ChartDatum = {
      key: `t-${logDate}`,
      date: logDate,
      label: 'Today',
      isToday: true,
      isForecast: false,
      pq: Math.round(current.pq),
      erq: Math.round(current.erq),
      piq: Math.round(current.piq),
      tmq: Math.round(current.tmq),
      efficiency: Math.round(current.efficiency),
      effectiveness: Math.round(current.effectiveness),
      plannedHours: Number(current.plannedHrs.toFixed(1)),
      studyHours: Number(current.actualHrs.toFixed(1)),
      distractionHrs: Number(current.distHrs.toFixed(2)),
      temp: weather.current.temp,
      humidity: weather.current.humidity,
      rain: weather.current.rain ?? 0,
      weatherCode: weather.current.code,
      weatherText: wmoDesc(weather.current.code),
      comfort: Math.round(current.weatherComfortToday),
    };

    const fcRows: ChartDatum[] = showForecast
      ? predictions.map((p) => {
          const avgT = Number(((p.fc.maxT + p.fc.minT) / 2).toFixed(1));
          return {
            key: `f-${p.date}`,
            date: p.date,
            label: `${p.dayName} (F)`,
            isToday: false,
            isForecast: true,
            pq: Math.round(p.pq),
            erq: Math.round(p.erq),
            piq: Math.round(p.piq),
            tmq: Math.round(p.tmq),
            efficiency: Math.round(p.efficiency),
            effectiveness: Math.round(p.effectiveness),
            plannedHours: Number(p.realisticHrs.toFixed(1)),
            studyHours: Number(p.realisticHrs.toFixed(1)),
            distractionHrs: 0,
            temp: avgT,
            humidity: p.fc.hum,
            rain: p.fc.rain ?? 0,
            weatherCode: p.fc.code,
            weatherText: wmoDesc(p.fc.code),
            comfort: Math.round(p.comfort),
          };
        })
      : [];

    return [...histRows, todayRow, ...fcRows];
  }, [history, logDate, range, showForecast, current, weather, predictions, wmoDesc, computeComfort]);

  const historicalPlusToday = useMemo(
    () => trendData.filter((d) => !d.isForecast),
    [trendData]
  );

  const deltas = useMemo(() => {
    const first = historicalPlusToday[0];
    const last = historicalPlusToday[historicalPlusToday.length - 1];
    if (!first || !last || historicalPlusToday.length < 2) return null;
    return {
      pq: last.pq - first.pq,
      erq: last.erq - first.erq,
      piq: last.piq - first.piq,
      tmq: last.tmq - first.tmq,
      efficiency: last.efficiency - first.efficiency,
      effectiveness: last.effectiveness - first.effectiveness,
    };
  }, [historicalPlusToday]);

  const periodAverages = useMemo(() => {
    if (historicalPlusToday.length === 0) return null;
    const sum = (fn: (d: ChartDatum) => number) =>
      historicalPlusToday.reduce((acc, d) => acc + fn(d), 0) / historicalPlusToday.length;
    return {
      pq: Math.round(sum((d) => d.pq)),
      erq: Math.round(sum((d) => d.erq)),
      piq: Math.round(sum((d) => d.piq)),
      tmq: Math.round(sum((d) => d.tmq)),
      efficiency: Math.round(sum((d) => d.efficiency)),
      effectiveness: Math.round(sum((d) => d.effectiveness)),
    };
  }, [historicalPlusToday]);

  const radarData = useMemo(
    () => [
      { metric: 'PQ', value: Math.round(current.pq), avg: periodAverages?.pq ?? Math.round(current.pq) },
      { metric: 'ERQ', value: Math.round(current.erq), avg: periodAverages?.erq ?? Math.round(current.erq) },
      { metric: 'PIQ', value: Math.round(current.piq), avg: periodAverages?.piq ?? Math.round(current.piq) },
      { metric: 'TMQ', value: Math.round(current.tmq), avg: periodAverages?.tmq ?? Math.round(current.tmq) },
      { metric: 'CRQ', value: Math.round(current.crq), avg: Math.round(current.crq) },
      { metric: 'MRQ', value: Math.round(current.mrq), avg: Math.round(current.mrq) },
      { metric: 'PRI', value: Math.round(current.pri), avg: Math.round(current.pri) },
      { metric: 'ESQ', value: Math.round(current.esq), avg: Math.round(current.esq) },
    ],
    [current, periodAverages]
  );

  const weatherChartSummary = useMemo(() => {
    const withRain = historicalPlusToday.filter((d) => d.rain !== null);
    if (withRain.length < 2) return null;
    const rainy = withRain.filter((d) => (d.rain ?? 0) >= 0.5);
    const dry = withRain.filter((d) => (d.rain ?? 0) < 0.5);
    if (rainy.length === 0 || dry.length === 0) return null;
    const avgPqRain = rainy.reduce((a, b) => a + b.pq, 0) / rainy.length;
    const avgPqDry = dry.reduce((a, b) => a + b.pq, 0) / dry.length;
    return {
      rainyDays: rainy.length,
      dryDays: dry.length,
      avgPqRain: Math.round(avgPqRain),
      avgPqDry: Math.round(avgPqDry),
      diff: Math.round(avgPqRain - avgPqDry),
    };
  }, [historicalPlusToday]);

  const allQuotientsList = [
    { code: 'PQ', name: 'Progress Quotient', val: Math.round(current.pq), avg: periodAverages?.pq },
    { code: 'ERQ', name: 'Emotion & Regulation', val: Math.round(current.erq), avg: periodAverages?.erq },
    { code: 'PIQ', name: 'Personal Implementation', val: Math.round(current.piq), avg: periodAverages?.piq },
    { code: 'TMQ', name: 'Time Mgmt & Planning', val: Math.round(current.tmq), avg: periodAverages?.tmq },
    { code: 'CRQ', name: 'Regularity & Streak', val: Math.round(current.crq), avg: undefined },
    { code: 'MRQ', name: 'Mastery & Retention', val: Math.round(current.mrq), avg: undefined },
    { code: 'PRI', name: 'Pressure Resilience', val: Math.round(current.pri), avg: undefined },
    { code: 'ESQ', name: 'Environment & Climate', val: Math.round(current.esq), avg: undefined },
    { code: 'APF', name: 'Exam Pressure Load', val: Math.round(current.apf), avg: undefined, invert: true },
  ];

  const renderTooltip = ({
    active,
    payload,
  }: {
    active?: boolean;
    payload?: ReadonlyArray<{
      payload?: ChartDatum;
      color?: string;
      name?: string | number;
      value?: string | number | ReadonlyArray<string | number>;
    }>;
  }) => {
    if (!active || !payload || payload.length === 0 || !payload[0].payload) return null;
    const d = payload[0].payload;
    return (
      <div className="min-w-[195px] rounded-xl border border-slate-700 bg-slate-950/95 p-3 text-xs text-slate-100 shadow-xl">
        <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-slate-800 pb-1">
          <span className="font-bold text-white">
            {d.label} <span className="font-mono text-[10px] font-normal text-slate-400">({d.date})</span>
          </span>
          {d.isForecast && (
            <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-sky-300">
              Forecast
            </span>
          )}
        </div>

        <div className="mb-2 flex items-center gap-1.5 rounded-lg bg-slate-900 px-2 py-1 text-[10.5px]">
          <WeatherIcon code={d.weatherCode} className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate font-medium text-slate-200">{d.weatherText}</span>
          {d.temp !== null && (
            <span className="ml-auto font-mono text-amber-300">{d.temp}°C</span>
          )}
        </div>
        {d.humidity !== null && (
          <div className="mb-2 flex items-center justify-between font-mono text-[10px] text-slate-400">
            <span>Humidity {Math.round(d.humidity)}%</span>
            <span>Rain {(d.rain ?? 0).toFixed(1)}mm</span>
            {d.comfort !== null && <span className="text-emerald-300">Cmf {d.comfort}</span>}
          </div>
        )}

        <div className="space-y-1 font-mono text-[11px]">
          {payload.map((entry, i) => (
            <div key={`${String(entry.name)}-${i}`} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color || '#38bdf8' }} />
                {entry.name}
              </span>
              <span className="font-bold text-white">
                {Array.isArray(entry.value) ? entry.value.join(', ') : entry.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* HEADER + CONTROLS */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <TrendingUp className="h-4 w-4 text-sky-500" />
            Quotient Trends &amp; Weather Correlation
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track PQ, ERQ, PIQ, TMQ, Efficiency, Effectiveness &amp; study hours alongside live and recorded weather conditions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['7d', '14d', 'all'] as RangeFilter[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                range === r
                  ? 'border-sky-500/40 bg-sky-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {r === '7d' ? '7 Days' : r === '14d' ? '14 Days' : 'All Logs'}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowForecast((v) => !v)}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
              showForecast
                ? 'border-emerald-500/40 bg-emerald-600 text-white'
                : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {showForecast ? '+3d Forecast On' : '+3d Forecast Off'}
          </button>
          {history.length === 0 && (
            <button
              type="button"
              onClick={onLoadSampleHistory}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Load 10-Day Sample
            </button>
          )}
        </div>
      </div>

      {/* WEATHER STATUS STRIP ALONGSIDE TRENDS */}
      <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-r from-sky-50 via-white to-cyan-50/70 p-3.5 dark:border-sky-500/25 dark:from-slate-900 dark:via-slate-900 dark:to-sky-950/30">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/15">
              <WeatherIcon code={weather.current.code} className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {weather.city} — {wmoDesc(weather.current.code)}
                </span>
                <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                  Comfort {Math.round(current.weatherComfortToday)}/100
                </span>
                <span className="rounded-md border border-slate-200 bg-white/80 px-2 py-0.5 text-[10.5px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {weather.liveLoaded ? 'Live Open-Meteo' : 'Cached / Default'}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <Thermometer className="h-3.5 w-3.5 text-amber-500" />
                  {weather.current.temp}°C (feels {weather.current.apparent}°C)
                </span>
                <span className="inline-flex items-center gap-1">
                  <Droplets className="h-3.5 w-3.5 text-cyan-500" />
                  {weather.current.humidity}% RH
                </span>
                <span className="inline-flex items-center gap-1">
                  <CloudRain className="h-3.5 w-3.5 text-sky-500" />
                  {(weather.current.rain ?? 0).toFixed(1)} mm
                </span>
                <span className="inline-flex items-center gap-1">
                  <Wind className="h-3.5 w-3.5 text-slate-400" />
                  {weather.current.wind} km/h
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {weather.daily.slice(0, 4).map((d, idx) => {
              const comfort = computeComfort((d.maxT + d.minT) / 2, d.hum, d.rain, d.code);
              return (
                <div
                  key={d.date}
                  className={`rounded-xl border px-2.5 py-1.5 text-[10px] ${
                    idx === 0
                      ? 'border-sky-300 bg-sky-50 dark:border-sky-500/40 dark:bg-sky-500/15'
                      : 'border-slate-200 bg-white/80 dark:border-slate-700/80 dark:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-semibold text-slate-700 dark:text-slate-200">
                    <span>{idx === 0 ? 'Today' : d.date.slice(5)}</span>
                    <WeatherIcon code={d.code} className="h-3.5 w-3.5" />
                  </div>
                  <div className="mt-0.5 font-mono text-slate-500 dark:text-slate-400">
                    {Math.round(d.minT)}°/{Math.round(d.maxT)}° · {(d.rain ?? 0).toFixed(1)}mm
                  </div>
                  <div className="font-mono text-[9.5px] text-emerald-600 dark:text-emerald-400">
                    {d.hum}% RH · Cmf {comfort}
                  </div>
                </div>
              );
            })}
            <button
              type="button"
              disabled={weatherSyncing}
              onClick={onRefreshWeather}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              title="Refresh live weather"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${weatherSyncing ? 'animate-spin' : ''}`} />
              Sync
            </button>
          </div>
        </div>
      </div>

      {/* DELTA KPI STRIP */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {METRIC_META.map((m) => {
          const val = Math.round(current[m.key]);
          const d = deltas ? deltas[m.key] : null;
          const active = activeMetrics.includes(m.key);
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => toggleMetric(m.key)}
              className={`rounded-xl border p-3 text-left transition ${
                active
                  ? 'border-slate-300 bg-white shadow-xs dark:border-slate-700 dark:bg-slate-800/80'
                  : 'border-slate-200/70 bg-slate-50/50 opacity-65 hover:opacity-100 dark:border-slate-800 dark:bg-slate-900/40'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: m.color }} />
                  {m.label}
                </span>
                {d !== null && (
                  <span
                    className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[9.5px] font-semibold ${
                      d >= 0
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                    }`}
                  >
                    {d >= 0 ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
                    {formatDelta(d)}
                  </span>
                )}
              </div>
              <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {val}
                {m.key === 'efficiency' || m.key === 'effectiveness' ? '%' : ''}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {m.name} {periodAverages ? `· Avg ${periodAverages[m.key]}` : ''}
              </div>
            </button>
          );
        })}
      </div>

      {/* MAIN CHARTS GRID */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* CHART 1: PQ / ERQ / PIQ / TMQ / Eff / Eft LINE TREND */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 dark:border-slate-800 dark:bg-slate-950/50 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Core Quotients Trend (Click KPI cards above to toggle)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Hover any date to view quotient scores together with that day&apos;s weather status.
              </p>
            </div>
            <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
              {trendData.length} points
            </span>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <Tooltip content={renderTooltip} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <ReferenceLine x="Today" stroke="#38bdf8" strokeDasharray="4 4" label={{ value: 'Today', fill: '#38bdf8', fontSize: 10, position: 'insideTopRight' }} />
                {METRIC_META.filter((m) => activeMetrics.includes(m.key)).map((m) => (
                  <Line
                    key={m.key}
                    type="monotone"
                    dataKey={m.key}
                    name={m.label}
                    stroke={m.color}
                    strokeWidth={2.4}
                    dot={{ r: 3.5, strokeWidth: 1.5 }}
                    activeDot={{ r: 5.5 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* CHART 2: 9-QUOTIENT RADAR SNAPSHOT */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 dark:border-slate-800 dark:bg-slate-950/50 lg:col-span-5">
          <div className="mb-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              All Quotients Profile (Today vs. Period Avg)
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Balance across PQ, ERQ, PIQ, TMQ, CRQ, MRQ, PRI &amp; ESQ.
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} outerRadius="72%">
                <PolarGrid stroke="rgba(148,163,184,0.28)" />
                <PolarAngleAxis dataKey="metric" tick={{ fontSize: 11, fill: '#cbd5e1' }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9, fill: '#94a3b8' }} />
                <Radar name="Period Avg" dataKey="avg" stroke="#94a3b8" fill="#64748b" fillOpacity={0.18} />
                <Radar name="Today" dataKey="value" stroke="#0ea5e9" fill="#0ea5e9" fillOpacity={0.35} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#020617',
                    borderColor: '#334155',
                    borderRadius: '0.75rem',
                    fontSize: '11px',
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* CHART 3: PERFORMANCE vs WEATHER OVERLAY */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 dark:border-slate-800 dark:bg-slate-950/50 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Performance vs. Weather Conditions
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Compare Efficiency, Effectiveness &amp; PQ against rainfall, humidity, or climate comfort.
              </p>
            </div>
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'rain', label: 'Rain (mm)' },
                  { id: 'humidity', label: 'Humidity %' },
                  { id: 'comfort', label: 'Comfort' },
                ] as const
              ).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setWeatherOverlay(o.id)}
                  className={`rounded-md border px-2 py-0.5 text-[10.5px] font-semibold transition ${
                    weatherOverlay === o.id
                      ? 'border-cyan-500/40 bg-cyan-600 text-white'
                      : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={trendData} margin={{ top: 10, right: 10, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis yAxisId="left" domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={weatherOverlay === 'rain' ? [0, 'auto'] : [0, 100]}
                  tick={{ fontSize: 11, fill: '#38bdf8' }}
                />
                <Tooltip content={renderTooltip} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <ReferenceLine yAxisId="left" x="Today" stroke="#38bdf8" strokeDasharray="4 4" />
                {weatherOverlay === 'rain' && (
                  <Bar yAxisId="right" dataKey="rain" name="Rain (mm)" fill="#38bdf8" fillOpacity={0.38} radius={[4, 4, 0, 0]} />
                )}
                {weatherOverlay === 'humidity' && (
                  <Bar yAxisId="right" dataKey="humidity" name="Humidity %" fill="#06b6d4" fillOpacity={0.32} radius={[4, 4, 0, 0]} />
                )}
                {weatherOverlay === 'comfort' && (
                  <Bar yAxisId="right" dataKey="comfort" name="Comfort Score" fill="#10b981" fillOpacity={0.3} radius={[4, 4, 0, 0]} />
                )}
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="pq"
                  name="PQ"
                  stroke="#10b981"
                  fill="#10b981"
                  fillOpacity={0.14}
                  strokeWidth={2.2}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="efficiency"
                  name="Efficiency %"
                  stroke="#0ea5e9"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="tmq"
                  name="TMQ"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {weatherChartSummary && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] dark:border-slate-800 dark:bg-slate-900">
              <span className="text-slate-600 dark:text-slate-300">
                Recorded Rainy ({weatherChartSummary.rainyDays}d):{' '}
                <strong className="font-mono text-sky-600 dark:text-sky-400">
                  PQ {weatherChartSummary.avgPqRain}
                </strong>{' '}
                vs. Dry ({weatherChartSummary.dryDays}d):{' '}
                <strong className="font-mono text-emerald-600 dark:text-emerald-400">
                  PQ {weatherChartSummary.avgPqDry}
                </strong>
              </span>
              <span
                className={`rounded-md px-2 py-0.5 font-mono text-[10.5px] font-semibold ${
                  weatherChartSummary.diff >= 0
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                }`}
              >
                Rain impact: {formatDelta(weatherChartSummary.diff)} PQ
              </span>
            </div>
          )}
        </div>

        {/* CHART 4: PLANNED vs ACTUAL HOURS & DISTRACTION */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 dark:border-slate-800 dark:bg-slate-950/50 lg:col-span-5">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Planned vs. Actual Study Hours
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Compare target capacity against focused output &amp; distraction drift.
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData} margin={{ top: 10, right: 10, left: -16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <Tooltip content={renderTooltip} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="plannedHours" name="Planned (h)" fill="#64748b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="studyHours" name="Focused (h)" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="distractionHrs" name="Distraction (h)" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* ALL 9 QUOTIENTS BREAKDOWN ROW */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9">
        {allQuotientsList.map((q) => {
          const badge = q.invert
            ? q.val > 70
              ? 'High Load'
              : q.val > 35
              ? 'Eustress'
              : 'Calm'
            : q.val >= 78
            ? 'Strong'
            : q.val >= 58
            ? 'Moderate'
            : 'Care';
          return (
            <div
              key={q.code}
              className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-[10.5px] font-bold text-slate-600 dark:text-slate-300">
                  {q.code}
                </span>
                <span className="rounded bg-slate-100 px-1 py-0.5 text-[9px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {badge}
                </span>
              </div>
              <div className="mt-1 font-mono text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {q.val}
              </div>
              <div className="truncate text-[10px] text-slate-500 dark:text-slate-400" title={q.name}>
                {q.name}
              </div>
            </div>
          );
        })}
      </div>

      {/* DAILY METRICS + WEATHER TABLE */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Daily Quotients &amp; Weather Log
          </h3>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Save daily records to record live weather alongside your scores.
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="bg-slate-50 font-mono text-[10.5px] text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-3.5 py-2">Date</th>
                <th className="px-3 py-2">Weather</th>
                <th className="px-3 py-2 text-right">Temp / RH / Rain</th>
                <th className="px-3 py-2 text-right">Hours (F/P)</th>
                <th className="px-3 py-2 text-right">PQ</th>
                <th className="px-3 py-2 text-right">ERQ</th>
                <th className="px-3 py-2 text-right">PIQ</th>
                <th className="px-3 py-2 text-right">TMQ</th>
                <th className="px-3 py-2 text-right">Eff%</th>
                <th className="px-3 py-2 text-right">Eft%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono text-[11px] dark:divide-slate-800">
              {[...trendData].reverse().map((d) => (
                <tr
                  key={d.key}
                  className={
                    d.isToday
                      ? 'bg-sky-50/70 dark:bg-sky-500/10'
                      : d.isForecast
                      ? 'bg-slate-50/50 text-slate-500 dark:bg-slate-800/20 dark:text-slate-400'
                      : ''
                  }
                >
                  <td className="px-3.5 py-2 font-sans font-semibold text-slate-800 dark:text-slate-200">
                    {d.date}{' '}
                    {d.isToday && (
                      <span className="ml-1 rounded bg-sky-600 px-1.5 py-0.5 text-[9px] text-white">
                        Today
                      </span>
                    )}
                    {d.isForecast && (
                      <span className="ml-1 rounded bg-slate-200 px-1.5 py-0.5 text-[9px] text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                        Forecast
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 font-sans">
                    <span className="inline-flex items-center gap-1.5">
                      <WeatherIcon code={d.weatherCode} className="h-3.5 w-3.5 shrink-0" />
                      <span>{d.weatherText}</span>
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right text-slate-600 dark:text-slate-300">
                    {d.temp !== null
                      ? `${d.temp}°C · ${Math.round(d.humidity ?? 0)}% · ${(d.rain ?? 0).toFixed(1)}mm`
                      : '—'}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {d.studyHours}h / {d.plannedHours}h
                  </td>
                  <td className="px-3 py-2 text-right font-bold text-emerald-600 dark:text-emerald-400">
                    {d.pq}
                  </td>
                  <td className="px-3 py-2 text-right text-purple-600 dark:text-purple-400">
                    {d.erq}
                  </td>
                  <td className="px-3 py-2 text-right text-sky-600 dark:text-sky-400">
                    {d.piq}
                  </td>
                  <td className="px-3 py-2 text-right text-cyan-600 dark:text-cyan-400">
                    {d.tmq}
                  </td>
                  <td className="px-3 py-2 text-right">{d.efficiency}%</td>
                  <td className="px-3 py-2 text-right">{d.effectiveness}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
