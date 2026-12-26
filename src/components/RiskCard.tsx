import { AlertTriangle, Droplets, RefreshCw, ShieldCheck, Sun, Wind } from 'lucide-react';
import { getRiskStyle } from '../config/heatThresholds';
import { fmt, useI18n } from '../i18n/I18nProvider';
import { formatWeatherAge, getWeatherAgeMinutes, isWeatherStale } from '../lib/weather';
import type { WeatherReading } from '../types';

interface RiskCardProps {
  weather: WeatherReading | null;
  loading: boolean;
  errorMessage: string | null;
  isDemoMode: boolean;
  nowMs: number;
  onRefresh: () => void;
}

export function RiskCard({
  weather,
  loading,
  errorMessage,
  isDemoMode,
  nowMs,
  onRefresh,
}: RiskCardProps) {
  const { t } = useI18n();

  if (!weather) {
    return (
      <section className="rounded-3xl border-2 border-stone-300 bg-white p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-700" />
          <div className="flex-1">
            <p className="text-base font-bold text-stone-900">{t.weather.noCacheError}</p>
            {errorMessage && (
              <p className="mt-1 text-sm text-red-700">
                {fmt(t.weather.errorBanner, { reason: errorMessage })}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-stone-900 px-4 py-3 text-base font-bold text-white active:scale-[0.99] disabled:opacity-60"
        >
          <RefreshCw className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? t.weather.refreshing : t.weather.refresh}
        </button>
      </section>
    );
  }

  const style = getRiskStyle(weather.riskLevel);
  const levelText = t.risk.levels[weather.riskLevel];
  const ageMin = getWeatherAgeMinutes(weather.fetchedAt, nowMs);
  const stale = !isDemoMode && isWeatherStale(weather.fetchedAt, nowMs);
  const ageLabel = formatWeatherAge(ageMin, {
    ageMinShort: t.logs.ageMinShort,
    ageHrShort: t.logs.ageHrShort,
  });

  const isLightCard = weather.riskLevel === 'yellow';

  return (
    <section className={`rounded-3xl border-2 ${style.borderClass} ${style.bgClass} ${style.textClass} p-5 shadow-md`}>
      {isDemoMode && (
        <div className="mb-3 flex items-center gap-2 rounded-xl bg-black/80 px-3 py-2 text-xs font-extrabold uppercase tracking-wide text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{t.demo.banner}</span>
        </div>
      )}

      <div className="flex items-start justify-between gap-3">
        <div>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wide ${style.badgeClass}`}>
            {weather.riskLevel === 'green' ? (
              <ShieldCheck className="h-3.5 w-3.5" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5" />
            )}
            {t.risk.labelEstimated}
          </span>

          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-5xl font-black tracking-tight">
              {weather.estimatedWbgtC.toFixed(1)}°C
            </span>
            {isDemoMode && (
              <span className="rounded-md bg-amber-300 px-2 py-0.5 text-xs font-black text-stone-950">
                {t.demo.shortBadge}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          aria-label={t.weather.refresh}
          className={`flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-2xl border px-3 text-sm font-bold transition active:scale-95 disabled:opacity-60 ${
            isLightCard
              ? 'border-stone-900/30 bg-stone-900/10 text-stone-950'
              : 'border-white/30 bg-white/15 text-white'
          }`}
        >
          <RefreshCw className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <h2 className="mt-2 text-2xl font-black leading-tight">{levelText.title}</h2>
      <p className={`mt-1 text-base font-semibold leading-snug ${isLightCard ? 'text-stone-900' : 'text-white/95'}`}>
        {levelText.action}
      </p>

      <div
        className={`mt-4 grid grid-cols-4 gap-2 rounded-2xl p-3 text-center ${
          isLightCard ? 'bg-stone-950/10' : 'bg-black/20'
        }`}
      >
        <div>
          <p className="text-[11px] font-semibold opacity-85">{t.weather.temp}</p>
          <p className="text-sm font-black">{weather.temperatureC.toFixed(1)}°C</p>
        </div>
        <div>
          <p className="flex items-center justify-center gap-0.5 text-[11px] font-semibold opacity-85">
            <Droplets className="h-3 w-3" />
            {t.weather.humidity}
          </p>
          <p className="text-sm font-black">{weather.humidityPct}%</p>
        </div>
        <div>
          <p className="flex items-center justify-center gap-0.5 text-[11px] font-semibold opacity-85">
            <Wind className="h-3 w-3" />
            {t.weather.wind}
          </p>
          <p className="text-sm font-black">{weather.windSpeedKmh} km/h</p>
        </div>
        <div>
          <p className="flex items-center justify-center gap-0.5 text-[11px] font-semibold opacity-85">
            <Sun className="h-3 w-3" />
            {t.weather.solar}
          </p>
          <p className="text-sm font-black">{weather.solarRadiationWm2} W</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold opacity-95">
        <span>
          {isDemoMode
            ? t.demo.simulatedSource
            : `${t.weather.liveSource} • ${
                weather.locationLabel === 'area' ? t.weather.usingGps : t.weather.defaultCity
              }`}
        </span>
        <span
          className={`rounded-full px-2.5 py-0.5 font-bold ${
            stale ? 'bg-amber-200 text-stone-950' : isLightCard ? 'bg-stone-950/15' : 'bg-black/25'
          }`}
        >
          {ageMin === 0 ? t.weather.updatedJustNow : ageLabel}
        </span>
      </div>

      {stale && (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-100 px-3 py-2 text-xs font-bold text-stone-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" />
          <span>{fmt(t.weather.staleBanner, { age: ageLabel })}</span>
        </div>
      )}

      {errorMessage && !isDemoMode && (
        <div className="mt-2 flex items-start gap-2 rounded-xl bg-white/95 px-3 py-2 text-xs font-bold text-red-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
          <span>
            {fmt(t.weather.errorBanner, { reason: errorMessage })} {t.weather.errorFallback}
          </span>
        </div>
      )}

      <p className={`mt-2.5 text-[11px] font-medium ${isLightCard ? 'text-stone-900/85' : 'text-white/85'}`}>
        {t.risk.prototypeNote}
      </p>
    </section>
  );
}
