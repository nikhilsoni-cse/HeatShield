import { CheckCircle2, MapPin, Mic, MicOff, Pause, Play } from 'lucide-react';
import { useI18n } from '../i18n/I18nProvider';
import { isVoiceSupported } from '../lib/voice';
import type { ActiveBreak } from '../types';

interface BreakActionPanelProps {
  activeBreak: ActiveBreak | null;
  nowMs: number;
  listening: boolean;
  voiceFeedback: string | null;
  canStart: boolean;
  onStartBreak: (source: 'tap' | 'voice') => void;
  onStopBreak: (source: 'tap' | 'voice') => void;
  onVoiceClick: () => void;
}

function formatElapsed(startIso: string, nowMs: number): string {
  const startMs = new Date(startIso).getTime();
  const totalSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

export function BreakActionPanel({
  activeBreak,
  nowMs,
  listening,
  voiceFeedback,
  canStart,
  onStartBreak,
  onStopBreak,
  onVoiceClick,
}: BreakActionPanelProps) {
  const { lang, t } = useI18n();
  const voiceSupported = isVoiceSupported();

  const startedLabel = activeBreak
    ? new Date(activeBreak.startTime).toLocaleTimeString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm">
      {activeBreak ? (
        <div className="space-y-3">
          <div className="rounded-2xl border-2 border-emerald-600 bg-emerald-50 p-4 text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-800 px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-white">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {t.breakAction.restingTitle}
              {activeBreak.isDemoData && (
                <span className="ml-1 rounded bg-amber-300 px-1.5 py-0.5 text-[10px] text-stone-950">
                  {t.demo.shortBadge}
                </span>
              )}
            </div>

            <p className="mt-2 font-mono text-5xl font-black tracking-tight text-emerald-950">
              {formatElapsed(activeBreak.startTime, nowMs)}
            </p>
            <p className="mt-1 text-xs font-bold text-emerald-900">
              {t.breakAction.startedAt}: {startedLabel}
            </p>

            <p className="mt-2 flex items-center justify-center gap-1 text-xs font-semibold text-stone-700">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              {activeBreak.locationStatus === 'pending' && t.breakAction.gpsCapturing}
              {activeBreak.locationStatus === 'captured' && t.breakAction.gpsSaved}
              {activeBreak.locationStatus === 'denied' && t.breakAction.gpsDenied}
              {activeBreak.locationStatus === 'unavailable' && t.breakAction.gpsUnavailable}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onStopBreak('tap')}
            className="flex min-h-[76px] w-full flex-col items-center justify-center rounded-2xl bg-stone-950 px-5 py-4 text-white shadow-md transition active:scale-[0.98]"
          >
            <span className="flex items-center gap-2 text-2xl font-black">
              <Play className="h-6 w-6 fill-current" />
              {t.breakAction.stopBtn}
            </span>
            <span className="mt-0.5 text-xs font-semibold text-stone-300">
              {t.breakAction.stopSub}
            </span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => onStartBreak('tap')}
          disabled={!canStart}
          className="flex min-h-[84px] w-full flex-col items-center justify-center rounded-2xl bg-emerald-700 px-5 py-4 text-white shadow-md transition hover:bg-emerald-800 active:scale-[0.98] disabled:opacity-50"
        >
          <span className="flex items-center gap-2.5 text-2xl font-black">
            <Pause className="h-7 w-7 fill-current" />
            {t.breakAction.startBtn}
          </span>
          <span className="mt-1 text-xs font-semibold text-emerald-100">
            {t.breakAction.startSub}
          </span>
        </button>
      )}

      <button
        type="button"
        onClick={onVoiceClick}
        className={`mt-3 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-2 px-4 py-3 text-base font-extrabold transition active:scale-[0.98] ${
          listening
            ? 'border-red-700 bg-red-50 text-red-900'
            : voiceSupported
              ? 'border-stone-300 bg-stone-100 text-stone-950 hover:border-stone-500'
              : 'border-dashed border-stone-300 bg-stone-50 text-stone-700'
        }`}
      >
        {listening ? (
          <Mic className="h-5 w-5 animate-pulse text-red-700" />
        ) : voiceSupported ? (
          <Mic className="h-5 w-5 text-stone-800" />
        ) : (
          <MicOff className="h-5 w-5 text-stone-500" />
        )}
        <span>{listening ? t.breakAction.voiceListening : t.breakAction.voiceBtn}</span>
      </button>

      {voiceFeedback ? (
        <p className="mt-2 rounded-xl bg-stone-100 px-3 py-2 text-xs font-bold text-stone-800">
          {voiceFeedback}
        </p>
      ) : (
        <p className="mt-2 text-center text-[11px] font-medium text-stone-500">
          {t.breakAction.voiceFallback}
        </p>
      )}
    </section>
  );
}
