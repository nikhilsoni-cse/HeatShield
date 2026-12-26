import { classifyRisk } from '../config/heatThresholds';
import type { RiskLevel } from '../types';

export interface WbgtInputs {
  temperatureC: number;
  humidityPct: number;
  windSpeedKmh: number;
  solarRadiationWm2: number;
}

export interface WbgtResult {
  estimatedWbgtC: number;
  wetBulbC: number;
  globeTempC: number;
  riskLevel: RiskLevel;
}

/**
 * Stull (2011) empirical formula for wet-bulb temperature (°C).
 * Valid roughly for RH 5%–99% and Ta -20°C to 50°C.
 * NOTE: Unvalidated prototype approximation for awareness only.
 */
function estimateWetBulbC(tempC: number, rhPct: number): number {
  const rh = Math.max(5, Math.min(99, rhPct));
  return (
    tempC * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) +
    Math.atan(tempC + rh) -
    Math.atan(rh - 1.676331) +
    0.00391838 * Math.pow(rh, 1.5) * Math.atan(0.023101 * rh) -
    4.686035
  );
}

/**
 * Simplified black-globe temperature estimate from air temperature,
 * incoming shortwave solar radiation (W/m²), and wind speed (m/s).
 * This is a rough prototype approximation (not a Liljegren or ISO 7243 solver)
 * and requires independent field validation before operational use.
 */
function estimateGlobeTempC(tempC: number, solarWm2: number, windMs: number): number {
  const solar = Math.max(0, solarWm2);
  const effectiveWind = Math.max(0.5, windMs);
  const radiantBoost = (0.0155 * solar) / Math.pow(effectiveWind, 0.35);
  return tempC + Math.min(18, radiantBoost);
}

/**
 * Computes an outdoor **estimated** WBGT using:
 *   WBGT_est = 0.7 * Tw + 0.2 * Tg + 0.1 * Ta
 *
 * Always label output as "estimated" in the UI and reports.
 */
export function calculateEstimatedWbgt(inputs: WbgtInputs): WbgtResult {
  const tempC = Number.isFinite(inputs.temperatureC) ? inputs.temperatureC : 30;
  const rh = Number.isFinite(inputs.humidityPct) ? inputs.humidityPct : 50;
  const windMs = Math.max(0, (Number.isFinite(inputs.windSpeedKmh) ? inputs.windSpeedKmh : 5) / 3.6);
  const solar = Math.max(0, Number.isFinite(inputs.solarRadiationWm2) ? inputs.solarRadiationWm2 : 0);

  const wetBulbC = estimateWetBulbC(tempC, rh);
  const globeTempC = estimateGlobeTempC(tempC, solar, windMs);
  const rawWbgt = 0.7 * wetBulbC + 0.2 * globeTempC + 0.1 * tempC;
  const estimatedWbgtC = Math.round(rawWbgt * 10) / 10;

  return {
    estimatedWbgtC,
    wetBulbC: Math.round(wetBulbC * 10) / 10,
    globeTempC: Math.round(globeTempC * 10) / 10,
    riskLevel: classifyRisk(estimatedWbgtC),
  };
}
