import type { RiskLevel } from '../types';

export interface RiskThresholdConfig {
  level: RiskLevel;
  /** Inclusive lower bound in °C estimated WBGT. Unvalidated prototype values. */
  minWbgtC: number;
  /** High-contrast Tailwind styling classes */
  bgClass: string;
  borderClass: string;
  textClass: string;
  badgeClass: string;
  pillHex: string;
  textHex: string;
  barHex: string;
}

/**
 * Editable WBGT risk thresholds (PROTOTYPE ONLY — NOT A CERTIFIED STANDARD).
 * Thresholds are ordered from highest to lowest for classification.
 */
export const WBGT_THRESHOLDS: RiskThresholdConfig[] = [
  {
    level: 'red',
    minWbgtC: 31.0,
    bgClass: 'bg-red-700',
    borderClass: 'border-red-900',
    textClass: 'text-white',
    badgeClass: 'bg-red-950 text-red-50',
    pillHex: '#b91c1c',
    textHex: '#ffffff',
    barHex: '#dc2626',
  },
  {
    level: 'orange',
    minWbgtC: 28.5,
    bgClass: 'bg-orange-600',
    borderClass: 'border-orange-900',
    textClass: 'text-white',
    badgeClass: 'bg-orange-950 text-orange-50',
    pillHex: '#c2410c',
    textHex: '#ffffff',
    barHex: '#ea580c',
  },
  {
    level: 'yellow',
    minWbgtC: 25.0,
    bgClass: 'bg-amber-400',
    borderClass: 'border-amber-700',
    textClass: 'text-stone-950',
    badgeClass: 'bg-amber-950 text-amber-50',
    pillHex: '#a16207',
    textHex: '#ffffff',
    barHex: '#f59e0b',
  },
  {
    level: 'green',
    minWbgtC: -Infinity,
    bgClass: 'bg-emerald-700',
    borderClass: 'border-emerald-900',
    textClass: 'text-white',
    badgeClass: 'bg-emerald-950 text-emerald-50',
    pillHex: '#047857',
    textHex: '#ffffff',
    barHex: '#10b981',
  },
];

export const WEATHER_CONFIG = {
  /** Cached weather readings older than this are clearly flagged as stale/old. */
  staleAfterMinutes: 30,
  /** Request timeout for Open-Meteo calls (ms). */
  requestTimeoutMs: 8000,
  /** Default coordinates used when geolocation is unavailable (New Delhi, India). */
  defaultCoords: {
    lat: 28.6139,
    lng: 77.209,
  },
  /** Simulated extreme-heat reading used only when "Simulate red alert" is toggled ON. */
  demoRedAlert: {
    temperatureC: 44.2,
    humidityPct: 48,
    windSpeedKmh: 7.5,
    solarRadiationWm2: 890,
  },
};

export function getRiskStyle(level: RiskLevel): RiskThresholdConfig {
  return WBGT_THRESHOLDS.find((item) => item.level === level) ?? WBGT_THRESHOLDS[WBGT_THRESHOLDS.length - 1];
}

export function classifyRisk(estimatedWbgtC: number): RiskLevel {
  for (const threshold of WBGT_THRESHOLDS) {
    if (estimatedWbgtC >= threshold.minWbgtC) {
      return threshold.level;
    }
  }
  return 'green';
}
