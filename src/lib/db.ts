import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { ActiveBreak, AppSettings, BreakLog, WeatherReading } from '../types';

interface HeatShieldDB extends DBSchema {
  breaks: {
    key: string;
    value: BreakLog;
    indexes: { 'by-startTime': string; 'by-syncStatus': string };
  };
  kv: {
    key: string;
    value: unknown;
  };
}

const DB_NAME = 'heatshield-db';
const DB_VERSION = 1;

const KV_KEYS = {
  activeBreak: 'activeBreak',
  weatherCache: 'weatherCache',
  settings: 'settings',
} as const;

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'hi',
  jobType: 'rider',
  simulateRedAlert: false,
  allowSync: false, // Privacy: OFF by default
  includeLocationInPdf: false, // Privacy: OFF by default
};

let dbPromise: Promise<IDBPDatabase<HeatShieldDB>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<HeatShieldDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('breaks')) {
          const store = db.createObjectStore('breaks', { keyPath: 'id' });
          store.createIndex('by-startTime', 'startTime');
          store.createIndex('by-syncStatus', 'syncStatus');
        }
        if (!db.objectStoreNames.contains('kv')) {
          db.createObjectStore('kv');
        }
      },
    });
  }
  return dbPromise;
}

export function createLogId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `hs-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function loadSettings(): Promise<AppSettings> {
  const db = await getDb();
  const saved = (await db.get('kv', KV_KEYS.settings)) as Partial<AppSettings> | undefined;
  return { ...DEFAULT_SETTINGS, ...(saved ?? {}) };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await getDb();
  await db.put('kv', settings, KV_KEYS.settings);
}

export async function loadCachedWeather(): Promise<WeatherReading | null> {
  const db = await getDb();
  return ((await db.get('kv', KV_KEYS.weatherCache)) as WeatherReading | undefined) ?? null;
}

export async function saveCachedWeather(reading: WeatherReading): Promise<void> {
  const db = await getDb();
  await db.put('kv', reading, KV_KEYS.weatherCache);
}

export async function loadActiveBreak(): Promise<ActiveBreak | null> {
  const db = await getDb();
  return ((await db.get('kv', KV_KEYS.activeBreak)) as ActiveBreak | undefined) ?? null;
}

export async function saveActiveBreak(active: ActiveBreak | null): Promise<void> {
  const db = await getDb();
  if (active === null) {
    await db.delete('kv', KV_KEYS.activeBreak);
  } else {
    await db.put('kv', active, KV_KEYS.activeBreak);
  }
}

export async function loadBreakLogs(): Promise<BreakLog[]> {
  const db = await getDb();
  const all = await db.getAll('breaks');
  return all.sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
}

export async function getBreakLog(id: string): Promise<BreakLog | undefined> {
  const db = await getDb();
  return db.get('breaks', id);
}

export async function putBreakLog(log: BreakLog): Promise<void> {
  const db = await getDb();
  await db.put('breaks', log);
}

export async function deleteDemoLogs(): Promise<void> {
  const db = await getDb();
  const all = await db.getAll('breaks');
  const tx = db.transaction('breaks', 'readwrite');
  for (const log of all) {
    if (log.isDemoData) {
      await tx.store.delete(log.id);
    }
  }
  await tx.done;
}

export async function markLocalLogsPending(): Promise<BreakLog[]> {
  const db = await getDb();
  const all = await db.getAll('breaks');
  const updated: BreakLog[] = [];
  const tx = db.transaction('breaks', 'readwrite');
  for (const log of all) {
    if (log.syncStatus === 'local') {
      const next: BreakLog = {
        ...log,
        syncStatus: 'pending',
        updatedAt: Date.now(),
      };
      await tx.store.put(next);
      updated.push(next);
    }
  }
  await tx.done;
  return updated;
}
