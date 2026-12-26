import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ClipboardList,
  Globe,
  Home,
  Settings,
  Shield,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { BreakActionPanel } from './components/BreakActionPanel';
import { BreakHistory } from './components/BreakHistory';
import { FutureWorkList } from './components/FutureWorkList';
import { HonestyNote } from './components/HonestyNote';
import { RiskCard } from './components/RiskCard';
import { SettingsView } from './components/SettingsView';
import { WorkRestCard } from './components/WorkRestCard';
import { WEATHER_CONFIG } from './config/heatThresholds';
import { fmt, I18nProvider, useI18n } from './i18n/I18nProvider';
import {
  createLogId,
  DEFAULT_SETTINGS,
  deleteDemoLogs,
  getBreakLog,
  loadActiveBreak,
  loadBreakLogs,
  loadCachedWeather,
  loadSettings,
  markLocalLogsPending,
  putBreakLog,
  saveActiveBreak,
  saveCachedWeather,
  saveSettings,
} from './lib/db';
import { captureBreakLocation } from './lib/geo';
import { syncPendingLogs } from './lib/sync';
import { isVoiceSupported, listenOnce } from './lib/voice';
import {
  buildDemoRedAlertReading,
  fetchOpenMeteoWeather,
  getWeatherAgeMinutes,
} from './lib/weather';
import type {
  ActiveBreak,
  AppSettings,
  BreakLog,
  BreakSource,
  Language,
  WeatherReading,
} from './types';

type Tab = 'home' | 'logs' | 'settings';

function HeatShieldShell({
  settings,
  onUpdateSettings,
}: {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}) {
  const { lang, t, toggleLang } = useI18n();
  const [tab, setTab] = useState<Tab>('home');
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [nowMs, setNowMs] = useState<number>(Date.now());

  const [cachedWeather, setCachedWeather] = useState<WeatherReading | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const [activeBreak, setActiveBreak] = useState<ActiveBreak | null>(null);
  const [logs, setLogs] = useState<BreakLog[]>([]);
  const [syncing, setSyncing] = useState(false);

  const [listening, setListening] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const activeBreakRef = useRef(activeBreak);
  activeBreakRef.current = activeBreak;

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // 1-second timer keeps active break elapsed clock & weather age fresh
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Update <html lang="..."> and <title> when switching language
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title =
      lang === 'hi'
        ? 'HeatShield — गर्मी से सुरक्षा'
        : 'HeatShield — Heat Alerts & Break Log';
  }, [lang]);

  const displayedWeather = settings.simulateRedAlert
    ? buildDemoRedAlertReading()
    : cachedWeather;

  const refreshWeather = useCallback(async () => {
    if (settingsRef.current.simulateRedAlert) {
      setWeatherError(null);
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setWeatherError(t.network.offline);
      return;
    }
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const reading = await fetchOpenMeteoWeather(WEATHER_CONFIG.defaultCoords, false);
      setCachedWeather(reading);
      await saveCachedWeather(reading);
    } catch (err) {
      setWeatherError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setWeatherLoading(false);
    }
  }, [t.network.offline]);

  const runSync = useCallback(
    async (silent = false) => {
      if (!settingsRef.current.allowSync) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;

      setSyncing(true);
      try {
        const result = await syncPendingLogs();
        const freshLogs = await loadBreakLogs();
        setLogs(freshLogs);
        if (result.syncedCount > 0) {
          showToast(fmt(t.sync.syncSuccess, { n: result.syncedCount }));
        } else if (result.failed && !silent) {
          showToast(t.sync.syncFailed);
        }
      } finally {
        setSyncing(false);
      }
    },
    [showToast, t.sync.syncFailed, t.sync.syncSuccess],
  );

  // Hydrate persisted state from IndexedDB on load
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [storedWeather, storedActive, storedLogs] = await Promise.all([
        loadCachedWeather(),
        loadActiveBreak(),
        loadBreakLogs(),
      ]);
      if (!mounted) return;
      if (storedWeather) setCachedWeather(storedWeather);
      if (storedActive) setActiveBreak(storedActive);
      setLogs(storedLogs);
      setHydrated(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Once hydrated, fetch live weather (unless demo mode) and sync pending logs if permitted
  useEffect(() => {
    if (!hydrated) return;
    if (!settingsRef.current.simulateRedAlert) {
      void refreshWeather();
    }
    if (settingsRef.current.allowSync && navigator.onLine) {
      void runSync(true);
    }
  }, [hydrated, refreshWeather, runSync]);

  // Listen to browser online / offline events
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (!settingsRef.current.simulateRedAlert) {
        void refreshWeather();
      }
      if (settingsRef.current.allowSync) {
        void runSync(false);
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refreshWeather, runSync]);

  const handleStartBreak = useCallback(
    async (source: BreakSource) => {
      if (activeBreakRef.current) return;
      const weather = settingsRef.current.simulateRedAlert
        ? buildDemoRedAlertReading()
        : cachedWeather;
      if (!weather) return;

      const id = createLogId();
      const startTime = new Date().toISOString();
      const weatherAgeMinutes =
        weather.source === 'demo' ? 0 : getWeatherAgeMinutes(weather.fetchedAt);

      const newActive: ActiveBreak = {
        id,
        startTime,
        riskLevel: weather.riskLevel,
        estimatedWbgtC: weather.estimatedWbgtC,
        weatherFetchedAt: weather.fetchedAt,
        weatherAgeMinutes,
        jobType: settingsRef.current.jobType,
        isDemoData: weather.source === 'demo',
        source,
        locationStatus: 'pending',
      };

      setActiveBreak(newActive);
      activeBreakRef.current = newActive;
      await saveActiveBreak(newActive);

      if (source === 'voice') {
        setVoiceFeedback(t.breakAction.voiceStarted);
      }

      // One-shot GPS capture ONLY when a break is logged
      void captureBreakLocation().then(async (res) => {
        const currentActive = activeBreakRef.current;

        if (currentActive && currentActive.id === id) {
          const updatedActive: ActiveBreak = {
            ...currentActive,
            location: res.status === 'captured' ? res.location : undefined,
            locationStatus: res.status,
          };
          setActiveBreak(updatedActive);
          activeBreakRef.current = updatedActive;
          await saveActiveBreak(updatedActive);
          return;
        }

        // Break already ended before GPS resolved (possibly already synced!):
        // Update saved record and re-queue for sync so GPS reaches the server.
        if (res.status === 'captured') {
          const savedLog = await getBreakLog(id);
          if (savedLog) {
            const shouldQueue = settingsRef.current.allowSync;
            const patched: BreakLog = {
              ...savedLog,
              location: res.location,
              revision: savedLog.revision + 1,
              updatedAt: Date.now(),
              syncStatus: shouldQueue ? 'pending' : 'local',
            };
            await putBreakLog(patched);
            const allLogs = await loadBreakLogs();
            setLogs(allLogs);
            if (shouldQueue) {
              showToast(t.breakAction.gpsLateSync);
              if (navigator.onLine) {
                void runSync(true);
              }
            }
          }
        }
      });
    },
    [cachedWeather, runSync, showToast, t.breakAction.gpsLateSync, t.breakAction.voiceStarted],
  );

  const handleStopBreak = useCallback(
    async (source: BreakSource) => {
      const current = activeBreakRef.current;
      if (!current) return;

      const endMs = Date.now();
      const startMs = new Date(current.startTime).getTime();
      const durationSeconds = Math.max(1, Math.round((endMs - startMs) / 1000));
      const durationMinutes =
        durationSeconds < 60 ? 0 : Math.max(1, Math.round(durationSeconds / 60));

      const allowSync = settingsRef.current.allowSync;
      const completed: BreakLog = {
        id: current.id,
        startTime: current.startTime,
        endTime: new Date(endMs).toISOString(),
        durationSeconds,
        durationMinutes,
        riskLevel: current.riskLevel,
        estimatedWbgtC: current.estimatedWbgtC,
        weatherFetchedAt: current.weatherFetchedAt,
        weatherAgeMinutes: current.weatherAgeMinutes,
        weatherSource: current.isDemoData ? 'demo' : 'open-meteo',
        jobType: current.jobType,
        isDemoData: current.isDemoData,
        source: current.source,
        location: current.location,
        syncStatus: allowSync ? 'pending' : 'local',
        revision: 1,
        updatedAt: endMs,
      };

      setActiveBreak(null);
      activeBreakRef.current = null;
      await saveActiveBreak(null);
      await putBreakLog(completed);

      const allLogs = await loadBreakLogs();
      setLogs(allLogs);

      if (source === 'voice') {
        setVoiceFeedback(t.breakAction.voiceStopped);
      }

      if (!allowSync) {
        showToast(t.breakAction.savedToast);
      } else if (!navigator.onLine) {
        showToast(t.breakAction.savedPendingToast);
      } else {
        showToast(t.breakAction.savedToast);
        void runSync(true);
      }
    },
    [runSync, showToast, t.breakAction.savedPendingToast, t.breakAction.savedToast, t.breakAction.voiceStopped],
  );

  const handleVoiceClick = useCallback(async () => {
    if (listening) return;
    if (!isVoiceSupported()) {
      setVoiceFeedback(t.breakAction.voiceUnsupported);
      return;
    }

    setListening(true);
    setVoiceFeedback(null);
    try {
      const result = await listenOnce(lang);
      if (result.intent === 'start_rest') {
        if (activeBreakRef.current) {
          setVoiceFeedback(t.breakAction.voiceAlreadyResting);
        } else {
          await handleStartBreak('voice');
        }
      } else if (result.intent === 'end_rest') {
        if (!activeBreakRef.current) {
          setVoiceFeedback(t.breakAction.voiceNotResting);
        } else {
          await handleStopBreak('voice');
        }
      } else {
        setVoiceFeedback(t.breakAction.voiceNotUnderstood);
      }
    } catch {
      setVoiceFeedback(t.breakAction.voiceError);
    } finally {
      setListening(false);
    }
  }, [
    handleStartBreak,
    handleStopBreak,
    lang,
    listening,
    t.breakAction.voiceAlreadyResting,
    t.breakAction.voiceError,
    t.breakAction.voiceNotResting,
    t.breakAction.voiceNotUnderstood,
    t.breakAction.voiceUnsupported,
  ]);

  const handleEnableSync = useCallback(async () => {
    onUpdateSettings({ allowSync: true });
    await markLocalLogsPending();
    const fresh = await loadBreakLogs();
    setLogs(fresh);
    if (navigator.onLine) {
      setSyncing(true);
      try {
        const result = await syncPendingLogs();
        setLogs(await loadBreakLogs());
        if (result.syncedCount > 0) {
          showToast(fmt(t.sync.syncSuccess, { n: result.syncedCount }));
        }
      } finally {
        setSyncing(false);
      }
    }
  }, [onUpdateSettings, showToast, t.sync.syncSuccess]);

  const handleClearDemoLogs = useCallback(async () => {
    await deleteDemoLogs();
    setLogs(await loadBreakLogs());
  }, []);

  const handleSettingsPatch = useCallback(
    (patch: Partial<AppSettings>) => {
      if (patch.allowSync === true && !settings.allowSync) {
        void handleEnableSync();
        return;
      }
      onUpdateSettings(patch);
      if (patch.simulateRedAlert === false && navigator.onLine) {
        window.setTimeout(() => {
          void refreshWeather();
        }, 0);
      }
    },
    [handleEnableSync, onUpdateSettings, refreshWeather, settings.allowSync],
  );

  const pendingCount = logs.filter((l) => l.syncStatus === 'pending').length;
  const activeRisk = displayedWeather?.riskLevel ?? 'green';

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-stone-100 shadow-lg">
      {/* Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-stone-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-700 text-white shadow-sm">
            <Shield className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-base font-black leading-none text-stone-950">{t.appName}</h1>
            <p className="mt-0.5 text-[11px] font-semibold text-stone-600">{t.tagline}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
              isOnline
                ? 'bg-emerald-100 text-emerald-950'
                : 'bg-amber-200 text-stone-950'
            }`}
          >
            {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {isOnline ? t.network.online : t.network.offline}
          </span>

          <button
            type="button"
            onClick={toggleLang}
            className="flex min-h-[40px] items-center gap-1 rounded-xl border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-xs font-black text-stone-950 active:scale-95"
          >
            <Globe className="h-3.5 w-3.5" />
            {t.langToggle}
          </button>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 space-y-4 px-4 pb-28 pt-4">
        {pendingCount > 0 && tab === 'home' && (
          <button
            type="button"
            onClick={() => setTab('logs')}
            className="flex w-full items-center justify-between rounded-2xl border border-amber-400 bg-amber-100 px-4 py-2.5 text-left text-xs font-extrabold text-stone-950"
          >
            <span>{fmt(t.sync.pendingCount, { n: pendingCount })}</span>
            <span className="underline">{t.nav.logs}</span>
          </button>
        )}

        {tab === 'home' && (
          <>
            <RiskCard
              weather={displayedWeather}
              loading={weatherLoading}
              errorMessage={weatherError}
              isDemoMode={settings.simulateRedAlert}
              nowMs={nowMs}
              onRefresh={() => void refreshWeather()}
            />

            <BreakActionPanel
              activeBreak={activeBreak}
              nowMs={nowMs}
              listening={listening}
              voiceFeedback={voiceFeedback}
              canStart={Boolean(displayedWeather)}
              onStartBreak={(src) => void handleStartBreak(src)}
              onStopBreak={(src) => void handleStopBreak(src)}
              onVoiceClick={() => void handleVoiceClick()}
            />

            <WorkRestCard
              jobType={settings.jobType}
              riskLevel={activeRisk}
              onJobTypeChange={(jobType) => onUpdateSettings({ jobType })}
            />

            <HonestyNote />
          </>
        )}

        {tab === 'logs' && (
          <>
            <BreakHistory
              logs={logs}
              allowSync={settings.allowSync}
              includeLocationInPdf={settings.includeLocationInPdf}
              currentJobType={settings.jobType}
              isOnline={isOnline}
              syncing={syncing}
              onSyncNow={() => void runSync(false)}
              onEnableSync={() => void handleEnableSync()}
              onClearDemoLogs={() => void handleClearDemoLogs()}
              onToast={showToast}
            />
            <HonestyNote />
          </>
        )}

        {tab === 'settings' && (
          <>
            <SettingsView
              settings={settings}
              onUpdate={handleSettingsPatch}
              futureSection={<FutureWorkList />}
            />
            <HonestyNote />
          </>
        )}
      </main>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-30 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl bg-stone-950 px-4 py-3 text-center text-xs font-extrabold text-white shadow-xl"
        >
          {toast}
        </div>
      )}

      {/* Bottom one-handed navigation */}
      <nav
        aria-label="Primary navigation"
        className="safe-bottom fixed bottom-0 left-1/2 z-20 grid w-full max-w-md -translate-x-1/2 grid-cols-3 border-t border-stone-200 bg-white/95 pt-2 backdrop-blur"
      >
        <button
          type="button"
          onClick={() => setTab('home')}
          className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-xs font-extrabold ${
            tab === 'home' ? 'text-red-700' : 'text-stone-600'
          }`}
        >
          <Home className="h-5 w-5" />
          <span>{t.nav.home}</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('logs')}
          className={`relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-xs font-extrabold ${
            tab === 'logs' ? 'text-red-700' : 'text-stone-600'
          }`}
        >
          <div className="relative">
            <ClipboardList className="h-5 w-5" />
            {pendingCount > 0 && (
              <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-black text-stone-950">
                {pendingCount}
              </span>
            )}
          </div>
          <span>{t.nav.logs}</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('settings')}
          className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-xs font-extrabold ${
            tab === 'settings' ? 'text-red-700' : 'text-stone-600'
          }`}
        >
          <Settings className="h-5 w-5" />
          <span>{t.nav.settings}</span>
        </button>
      </nav>
    </div>
  );
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void loadSettings().then((loaded) => {
      setSettings(loaded);
      setReady(true);
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void saveSettings(next);
      return next;
    });
  }, []);

  const setLang = useCallback(
    (language: Language) => {
      updateSettings({ language });
    },
    [updateSettings],
  );

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-100 text-sm font-bold text-stone-700">
        HeatShield…
      </div>
    );
  }

  return (
    <I18nProvider lang={settings.language} setLang={setLang}>
      <HeatShieldShell settings={settings} onUpdateSettings={updateSettings} />
    </I18nProvider>
  );
}
