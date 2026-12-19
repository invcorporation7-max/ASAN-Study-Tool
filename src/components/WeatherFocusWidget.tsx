import React from 'react';
import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Compass,
  Flame,
  Lightbulb,
  MapPin,
  Quote,
  RefreshCw,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type { NavSection } from '../types';
import {
  formatTemp,
  type LiveWeatherData,
  type WeatherStudyBriefing,
  type WeatherStudyPrefs,
} from '../lib/weatherFocusEngine';

export function WeatherConditionIcon({
  group,
  className = 'h-5 w-5',
}: {
  group?: LiveWeatherData['conditionGroup'];
  className?: string;
}) {
  if (group === 'rain') return <CloudRain className={`${className} text-sky-500`} />;
  if (group === 'storm') return <CloudLightning className={`${className} text-amber-500`} />;
  if (group === 'cold') return <Snowflake className={`${className} text-cyan-400`} />;
  if (group === 'fog') return <CloudFog className={`${className} text-slate-400`} />;
  if (group === 'cloudy') return <Cloud className={`${className} text-slate-400`} />;
  return <Sun className={`${className} text-amber-500`} />;
}

interface WeatherFocusWidgetCardProps {
  weather: LiveWeatherData | null;
  briefing: WeatherStudyBriefing | null;
  prefs: WeatherStudyPrefs;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onOpenModal: () => void;
  onOpenSettings: () => void;
  onNavigate: (section: NavSection) => void;
}

export const WeatherFocusWidgetCard: React.FC<WeatherFocusWidgetCardProps> = ({
  weather,
  briefing,
  prefs,
  loading,
  error,
  onRefresh,
  onOpenModal,
  onOpenSettings,
  onNavigate,
}) => {
  return (
    <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200/80 dark:border-sky-800/60">
            <WeatherConditionIcon group={weather?.conditionGroup} className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Weather Focus &amp; Study Strategy
              </h2>
              {briefing && (
                <span className="rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {briefing.focusPowerPct}% Focus Power · {briefing.estimatedProductiveHours} hrs
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {weather?.cityName || prefs.cityName}
              </span>
              {weather && (
                <>
                  <span>·</span>
                  <span>
                    {formatTemp(weather.tempC, prefs.tempUnit)} ({weather.conditionLabel})
                  </span>
                  <span>·</span>
                  <span>Humidity {weather.humidityPct}%</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            title="Refresh live weather forecast"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            title="Weather & User Preferences"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenModal}
            className="rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
          >
            Open Briefing
          </button>
        </div>
      </div>

      {error && !weather ? (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-200">
          Could not load live forecast ({error}). Check network or adjust city in Settings.
        </div>
      ) : briefing && weather ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-cyan-400 flex items-center gap-1">
                <Flame className="h-3.5 w-3.5" /> Suggested Weather Strategy
              </span>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {briefing.thermalZone}
              </span>
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {briefing.primaryStrategyTitle}
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {briefing.primaryStrategyDetail}
            </p>
          </div>

          <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-800/60 bg-indigo-50/60 dark:bg-indigo-950/30 p-3.5 flex flex-col justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5" /> Best ASAN Tool Today
              </div>
              <div className="mt-1 text-xs font-bold text-slate-900 dark:text-slate-100">
                {briefing.asanHighlight.title}
              </div>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                {briefing.asanHighlight.reason}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(briefing.asanHighlight.section)}
              className="w-full rounded-lg border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/50 transition"
            >
              {briefing.asanHighlight.ctaLabel} →
            </button>
          </div>
        </div>
      ) : (
        <div className="py-4 text-xs text-slate-500 dark:text-slate-400">
          Fetching live local weather telemetry &amp; computing study focus strategy...
        </div>
      )}
    </div>
  );
};

interface WeatherMiniWidgetCardProps {
  weather: LiveWeatherData | null;
  prefs: WeatherStudyPrefs;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onOpenModal: () => void;
  onOpenSettings: () => void;
}

export const WeatherMiniWidgetCard: React.FC<WeatherMiniWidgetCardProps> = ({
  weather,
  prefs,
  loading,
  error,
  onRefresh,
  onOpenModal,
  onOpenSettings,
}) => {
  return (
    <div className="p-5 flex-1 flex flex-col justify-between gap-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200/80 dark:border-sky-800/60">
            <WeatherConditionIcon group={weather?.conditionGroup} className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
              Live Weather
            </div>
            <div className="flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="truncate">{weather?.cityName || prefs.cityName}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            title="Refresh live weather"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            title="Weather preferences"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {error && !weather ? (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-200">
          Could not load live weather ({error}).
        </div>
      ) : weather ? (
        <>
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white tabular-nums">
                {formatTemp(weather.tempC, prefs.tempUnit)}
              </div>
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {weather.conditionLabel} · Feels {formatTemp(weather.apparentTempC, prefs.tempUnit)}
              </div>
            </div>
            <div className="text-right font-mono text-[11px] text-slate-500 dark:text-slate-400">
              <div>H {formatTemp(weather.dailyMaxC, prefs.tempUnit)}</div>
              <div>L {formatTemp(weather.dailyMinC, prefs.tempUnit)}</div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 p-2.5 text-center font-mono text-[11px]">
            <div>
              <div className="text-[9.5px] uppercase text-slate-400">Humidity</div>
              <div className="font-bold text-slate-800 dark:text-slate-100">{weather.humidityPct}%</div>
            </div>
            <div>
              <div className="text-[9.5px] uppercase text-slate-400">Rain</div>
              <div className="font-bold text-sky-600 dark:text-sky-400">{weather.precipProbPct}%</div>
            </div>
            <div>
              <div className="text-[9.5px] uppercase text-slate-400">Wind</div>
              <div className="font-bold text-slate-800 dark:text-slate-100">{Math.round(weather.windKmh)} km/h</div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenModal}
            className="w-full rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50/80 dark:bg-sky-950/40 px-3 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/50 transition"
          >
            Open Full Weather Briefing →
          </button>
        </>
      ) : (
        <div className="py-5 text-xs text-slate-500 dark:text-slate-400">
          Loading live weather telemetry...
        </div>
      )}
    </div>
  );
};

interface WeatherBriefingModalProps {
  open: boolean;
  weather: LiveWeatherData | null;
  briefing: WeatherStudyBriefing | null;
  prefs: WeatherStudyPrefs;
  onClose: () => void;
  onToggleShowOnOpen: (nextVal: boolean) => void;
  onOpenSettings: () => void;
  onNavigate: (section: NavSection) => void;
}

export const WeatherBriefingModal: React.FC<WeatherBriefingModalProps> = ({
  open,
  weather,
  briefing,
  prefs,
  onClose,
  onToggleShowOnOpen,
  onOpenSettings,
  onNavigate,
}) => {
  if (!open || !weather || !briefing) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Daily Weather Study Strategy Briefing"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-5 sm:p-6 space-y-5">
        {/* Top Weather Forecast Strip */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-50 dark:bg-sky-950/70 border border-sky-200 dark:border-sky-800">
              <WeatherConditionIcon group={weather.conditionGroup} className="h-7 w-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
                  {formatTemp(weather.tempC, prefs.tempUnit)} · {weather.conditionLabel}
                </h2>
                <span className="rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {briefing.focusPowerPct}% Focus · ~{briefing.estimatedProductiveHours} hrs capacity
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {weather.cityName} · Range {formatTemp(weather.dailyMinC, prefs.tempUnit)} –{' '}
                {formatTemp(weather.dailyMaxC, prefs.tempUnit)} · Feels like{' '}
                {formatTemp(weather.apparentTempC, prefs.tempUnit)} · Rain {weather.precipProbPct}% · Wind{' '}
                {Math.round(weather.windKmh)} km/h
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close briefing"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 1. Weather-Specific Study Strategy */}
        <div className="rounded-xl border border-sky-200 dark:border-sky-800/70 bg-sky-50/70 dark:bg-sky-950/30 p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
              <Compass className="h-4 w-4" /> Weather-Specific Study Strategy
            </span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-white/80 dark:bg-slate-900/80 text-slate-700 dark:text-slate-200 border border-sky-200 dark:border-sky-800">
              {briefing.thermalZone}
            </span>
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {briefing.primaryStrategyTitle}
          </h3>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            {briefing.primaryStrategyDetail}
          </p>
          <ul className="space-y-1 pt-1 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
            {briefing.secondaryMicroTips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </div>

        {/* 2. Universal Strategy + 3. Quote */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-4 space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <Lightbulb className="h-4 w-4" /> Universal Strategy for Success
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {briefing.universalStrategyTitle}
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {briefing.universalStrategyDetail}
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/60 dark:bg-amber-950/25 p-4 flex flex-col justify-between gap-2">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
              <Quote className="h-4 w-4" /> Quote of Success
            </div>
            <blockquote className="text-xs sm:text-sm italic font-medium leading-relaxed text-slate-800 dark:text-slate-200">
              &ldquo;{briefing.quoteText}&rdquo;
            </blockquote>
            <div className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 text-right">
              — {briefing.quoteAuthor}
            </div>
          </div>
        </div>

        {/* 4. ASAN Feature Highlight Most Suitable Today */}
        <div className="rounded-xl border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50/70 dark:bg-indigo-950/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
              <Sparkles className="h-4 w-4" /> Best ASAN Feature for This Weather
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {briefing.asanHighlight.title}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {briefing.asanHighlight.reason}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate(briefing.asanHighlight.section);
            }}
            className="shrink-0 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs font-semibold text-white transition"
          >
            {briefing.asanHighlight.ctaLabel} →
          </button>
        </div>

        {/* Footer Preferences & Launch */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={prefs.showModalOnDashboardOpen}
              onChange={(e) => onToggleShowOnOpen(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            <span>Open weather strategy modal on Dashboard load</span>
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              Preferences
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white"
            >
              Start Studying
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
