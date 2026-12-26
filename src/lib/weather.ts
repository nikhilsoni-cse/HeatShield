import { WEATHER_CONFIG } from '../config/heatThresholds';
import type { WeatherReading } from '../types';
import { calculateEstimatedWbgt } from './wbgt';

export interface WeatherFetchResult {
  reading: WeatherReading;
}

export function getWeatherAgeMinutes(fetchedAtIso: string, nowMs = Date.now()): number {
  const ts = new Date(fetchedAtIso).getTime();
  if (!Number.isFinite(ts)) return 9999;
  return Math.max(0, Math.round((nowMs - ts) / 60000));
}

export function isWeatherStale(fetchedAtIso: string, nowMs = Date.now()): boolean {
  return getWeatherAgeMinutes(fetchedAtIso, nowMs) >= WEATHER_CONFIG.staleAfterMinutes;
}

export function formatWeatherAge(
  minutes: number,
  labels: { ageMinShort: string; ageHrShort: string },
): string {
  if (minutes >= 120) {
    const hours = Math.round(minutes / 60);
    return labels.ageHrShort.replace('{n}', String(hours));
  }
  return labels.ageMinShort.replace('{n}', String(Math.max(0, minutes)));
}

export function buildDemoRedAlertReading(): WeatherReading {
  const { demoRedAlert } = WEATHER_CONFIG;
  const result = calculateEstimatedWbgt(demoRedAlert);
  return {
    ...demoRedAlert,
    estimatedWbgtC: result.estimatedWbgtC,
    riskLevel: 'red',
    fetchedAt: new Date().toISOString(),
    source: 'demo',
    locationLabel: 'DEMO',
  };
}

export async function fetchOpenMeteoWeather(
  coords = WEATHER_CONFIG.defaultCoords,
  hasUserArea = false,
): Promise<WeatherReading> {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', coords.lat.toFixed(4));
  url.searchParams.set('longitude', coords.lng.toFixed(4));
  url.searchParams.set(
    'current',
    'temperature_2m,relative_humidity_2m,wind_speed_10m,shortwave_radiation',
  );
  url.searchParams.set('timezone', 'auto');

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), WEATHER_CONFIG.requestTimeoutMs);

  try {
    const response = await fetch(url.toString(), {
      signal: controller.signal,
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    const current = data?.current;
    if (
      !current ||
      typeof current.temperature_2m !== 'number' ||
      typeof current.relative_humidity_2m !== 'number'
    ) {
      throw new Error('Incomplete weather data');
    }

    const temperatureC = current.temperature_2m;
    const humidityPct = current.relative_humidity_2m;
    const windSpeedKmh = typeof current.wind_speed_10m === 'number' ? current.wind_speed_10m : 5;
    const solarRadiationWm2 =
      typeof current.shortwave_radiation === 'number' ? current.shortwave_radiation : 0;

    const wbgt = calculateEstimatedWbgt({
      temperatureC,
      humidityPct,
      windSpeedKmh,
      solarRadiationWm2,
    });

    return {
      temperatureC: Math.round(temperatureC * 10) / 10,
      humidityPct: Math.round(humidityPct),
      windSpeedKmh: Math.round(windSpeedKmh * 10) / 10,
      solarRadiationWm2: Math.round(solarRadiationWm2),
      estimatedWbgtC: wbgt.estimatedWbgtC,
      riskLevel: wbgt.riskLevel,
      fetchedAt: new Date().toISOString(),
      source: 'open-meteo',
      locationLabel: hasUserArea ? 'area' : 'default',
      coords,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Request timed out');
    }
    throw err instanceof Error ? err : new Error('Network error');
  } finally {
    window.clearTimeout(timeout);
  }
}
