export type Language = 'hi' | 'en';

export type RiskLevel = 'green' | 'yellow' | 'orange' | 'red';

export type JobType = 'rider' | 'construction' | 'farming';

export type BreakSource = 'tap' | 'voice';

export type SyncStatus = 'pending' | 'synced' | 'local';

export interface GeoLocation {
  lat: number;
  lng: number;
  accuracyMeters?: number;
  capturedAt: string;
}

export interface WeatherReading {
  temperatureC: number;
  humidityPct: number;
  windSpeedKmh: number;
  solarRadiationWm2: number;
  estimatedWbgtC: number;
  riskLevel: RiskLevel;
  fetchedAt: string; // ISO string
  source: 'open-meteo' | 'demo';
  locationLabel?: string;
  coords?: {
    lat: number;
    lng: number;
  };
}

export interface ActiveBreak {
  id: string;
  startTime: string; // ISO string
  riskLevel: RiskLevel;
  estimatedWbgtC: number;
  weatherFetchedAt: string;
  weatherAgeMinutes: number;
  jobType: JobType;
  isDemoData: boolean;
  source: BreakSource;
  location?: GeoLocation;
  locationStatus: 'pending' | 'captured' | 'denied' | 'unavailable';
}

export interface BreakLog {
  id: string;
  startTime: string; // ISO string
  endTime: string; // ISO string
  durationSeconds: number;
  durationMinutes: number;
  riskLevel: RiskLevel;
  estimatedWbgtC: number;
  weatherFetchedAt: string;
  weatherAgeMinutes: number;
  weatherSource: 'open-meteo' | 'demo';
  jobType: JobType;
  isDemoData: boolean;
  source: BreakSource;
  location?: GeoLocation;
  syncStatus: SyncStatus;
  revision: number;
  updatedAt: number; // epoch ms
  syncedAt?: string;
}

export interface AppSettings {
  language: Language;
  jobType: JobType;
  simulateRedAlert: boolean;
  allowSync: boolean; // Privacy: OFF by default
  includeLocationInPdf: boolean; // Privacy: OFF by default
}
