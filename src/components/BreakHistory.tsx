import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CloudOff,
  Download,
  Lock,
  MapPin,
  RefreshCw,
  Share2,
  Trash2,
} from 'lucide-react';
import { getRiskStyle } from '../config/heatThresholds';
import { fmt, useI18n } from '../i18n/I18nProvider';
import { downloadPdfBlob, generateWeeklyPdf } from '../lib/pdf';
import { formatWeatherAge } from '../lib/weather';
import type { BreakLog, JobType } from '../types';

interface BreakHistoryProps {
  logs: BreakLog[];
  allowSync: boolean;
  includeLocationInPdf: boolean;
  currentJobType: JobType;
  isOnline: boolean;
  syncing: boolean;
  onSyncNow: () => void;
  onEnableSync: () => void;
  onClearDemoLogs: () => void;
  onToast: (msg: string) => void;
}

export function BreakHistory({
  logs,
  allowSync,
  includeLocationInPdf,
  currentJobType,
  isOnline,
  syncing,
  onSyncNow,
  onEnableSync,
  onClearDemoLogs,
  onToast,
}: BreakHistoryProps) {
  const { lang, t } = useI18n();
  const [pdfBusy, setPdfBusy] = useState(false);

  const weeklyLogs = useMemo(() => {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return logs.filter((l) => new Date(l.startTime).getTime() >= cutoff);
  }, [logs]);

  const totalMinutes = weeklyLogs.reduce((sum, l) => sum + l.durationMinutes, 0);
  const totalSeconds = weeklyLogs.reduce((sum, l) => sum + l.durationSeconds, 0);
  const pendingCount = logs.filter((l) => l.syncStatus === 'pending').length;
  const localCount = logs.filter((l) => l.syncStatus === 'local').length;
  const hasDemoLogs = logs.some((l) => l.isDemoData);

  const totalRestDisplay =
    totalSeconds > 0 && totalMinutes === 0
      ? `${totalSeconds}s`
      : `${totalMinutes} ${t.logs.minUnit}`;

  const handleDownloadPdf = () => {
    setPdfBusy(true);
    try {
      const pdf = generateWeeklyPdf({
        logs,
        lang,
        t,
        currentJobType,
        includeLocation: includeLocationInPdf,
      });
      downloadPdfBlob(pdf);
      onToast(t.logs.pdfSuccess);
    } catch {
      onToast(t.logs.pdfError);
    } finally {
      setPdfBusy(false);
    }
  };

  /**
   * Builds PDF synchronously before invoking navigator.share so the browser
   * preserves transient user activation and never blocks the share sheet.
   */
  const handleSharePdf = () => {
    let pdf;
    try {
      pdf = generateWeeklyPdf({
        logs,
        lang,
        t,
        currentJobType,
        includeLocation: includeLocationInPdf,
      });
    } catch {
      onToast(t.logs.pdfError);
      return;
    }

    const file = new File([pdf.blob], pdf.filename, { type: 'application/pdf' });
    const nav = navigator as Navigator & {
      canShare?: (data?: ShareData) => boolean;
    };

    if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
      nav
        .share({
          title: t.pdf.title,
          text: t.honestyNote,
          files: [file],
        })
        .catch(() => {
          downloadPdfBlob(pdf);
          onToast(t.logs.shareFallback);
        });
      return;
    }

    downloadPdfBlob(pdf);
    onToast(t.logs.shareFallback);
  };

  return (
    <div className="space-y-4">
      {!allowSync && (
        <section className="rounded-3xl border border-stone-300 bg-stone-50 p-4">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-stone-800" />
            <div className="flex-1">
              <p className="text-sm font-extrabold text-stone-950">{t.sync.enableHintTitle}</p>
              <p className="mt-1 text-xs font-medium text-stone-700">{t.sync.enableHintBody}</p>
              <button
                type="button"
                onClick={onEnableSync}
                className="mt-3 min-h-[44px] rounded-xl bg-stone-950 px-4 py-2 text-xs font-extrabold text-white active:scale-95"
              >
                {t.sync.enableQuickBtn}
              </button>
            </div>
          </div>
        </section>
      )}

      <section className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-black text-stone-950">{t.logs.title}</h2>
            <p className="text-xs font-semibold text-stone-600">{t.logs.weeklySummary}</p>
          </div>
          {allowSync && (
            <button
              type="button"
              onClick={onSyncNow}
              disabled={syncing || !isOnline || pendingCount === 0}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-stone-300 bg-stone-100 px-3 py-2 text-xs font-extrabold text-stone-900 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? t.sync.syncing : t.sync.syncNow}
            </button>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-stone-100 p-3 text-center">
            <p className="text-xs font-bold text-stone-600">{t.logs.totalBreaks}</p>
            <p className="mt-0.5 text-2xl font-black text-stone-950">{weeklyLogs.length}</p>
          </div>
          <div className="rounded-2xl bg-stone-100 p-3 text-center">
            <p className="text-xs font-bold text-stone-600">{t.logs.totalRest}</p>
            <p className="mt-0.5 text-2xl font-black text-stone-950">{totalRestDisplay}</p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-bold">
          {pendingCount > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-amber-950">
              <CloudOff className="h-3.5 w-3.5" />
              {fmt(t.sync.pendingCount, { n: pendingCount })}
            </span>
          )}
          {!allowSync && localCount > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-200 px-3 py-1 text-stone-900">
              <Lock className="h-3.5 w-3.5" />
              {fmt(t.sync.localOnlyCount, { n: localCount })}
            </span>
          )}
          {allowSync && pendingCount === 0 && logs.length > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-emerald-950">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {t.sync.allSynced}
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={pdfBusy}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-red-700 px-4 py-3 text-sm font-black text-white shadow-sm active:scale-[0.98] disabled:opacity-60"
          >
            <Download className="h-5 w-5" />
            {pdfBusy ? t.logs.generatingPdf : t.logs.downloadPdf}
          </button>

          <button
            type="button"
            onClick={handleSharePdf}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-stone-900 bg-white px-4 py-3 text-sm font-black text-stone-950 active:scale-[0.98]"
          >
            <Share2 className="h-5 w-5" />
            {t.logs.sharePdf}
          </button>
        </div>

        {hasDemoLogs && (
          <button
            type="button"
            onClick={() => {
              if (window.confirm(t.logs.clearConfirm)) {
                onClearDemoLogs();
              }
            }}
            className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-extrabold text-amber-950"
          >
            <Trash2 className="h-4 w-4" />
            {t.logs.clearDemo}
          </button>
        )}
      </section>

      {logs.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-stone-300 bg-white p-8 text-center">
          <Clock className="mx-auto h-8 w-8 text-stone-400" />
          <p className="mt-2 text-sm font-semibold text-stone-600">{t.logs.empty}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {logs.map((log) => {
            const style = getRiskStyle(log.riskLevel);
            const startDate = new Date(log.startTime).toLocaleString(
              lang === 'hi' ? 'hi-IN' : 'en-IN',
              { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' },
            );
            const ageStr = log.isDemoData
              ? t.demo.shortBadge
              : formatWeatherAge(log.weatherAgeMinutes, {
                  ageMinShort: t.logs.ageMinShort,
                  ageHrShort: t.logs.ageHrShort,
                });

            return (
              <li
                key={log.id}
                className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-black uppercase ${style.bgClass} ${style.textClass}`}
                      >
                        {t.risk.levels[log.riskLevel].short} • {log.estimatedWbgtC.toFixed(1)}°C
                      </span>
                      {log.isDemoData && (
                        <span className="rounded-full bg-amber-300 px-2 py-0.5 text-[11px] font-black text-stone-950">
                          {t.demo.logBadge}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-sm font-extrabold text-stone-950">{startDate}</p>
                    <p className="text-xs font-semibold text-stone-600">
                      {t.workRest.jobs[log.jobType]} •{' '}
                      {log.source === 'voice'
                        ? t.breakAction.sourceVoice
                        : t.breakAction.sourceTap}{' '}
                      • {fmt(t.logs.weatherAge, { age: ageStr })}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-lg font-black text-stone-950">
                      {log.durationSeconds < 60
                        ? `${Math.max(1, log.durationSeconds)}s`
                        : `${log.durationMinutes} ${t.logs.minUnit}`}
                    </p>
                    <span
                      className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                        log.syncStatus === 'synced'
                          ? 'bg-emerald-100 text-emerald-950'
                          : log.syncStatus === 'pending'
                            ? 'bg-amber-100 text-amber-950'
                            : 'bg-stone-200 text-stone-900'
                      }`}
                    >
                      {log.syncStatus === 'synced' && t.sync.statusSynced}
                      {log.syncStatus === 'pending' && t.sync.statusPending}
                      {log.syncStatus === 'local' && t.sync.statusLocal}
                    </span>
                  </div>
                </div>

                {log.location && (
                  <p className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-stone-600">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {t.logs.locationRecorded} ({log.location.lat.toFixed(4)},{' '}
                      {log.location.lng.toFixed(4)})
                      {!includeLocationInPdf ? ` — ${t.logs.locationHiddenPdf}` : ''}
                    </span>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
