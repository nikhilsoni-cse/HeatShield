import type React from 'react';
import { Flame, Globe, Lock, MapPin, ShieldAlert } from 'lucide-react';
import { useI18n } from '../i18n/I18nProvider';
import type { AppSettings } from '../types';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdate: (patch: Partial<AppSettings>) => void;
  futureSection?: React.ReactNode;
}

function ToggleRow({
  id,
  checked,
  onChange,
  icon,
  title,
  desc,
  highlight,
}: {
  id: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  icon: React.ReactNode;
  title: string;
  desc: string;
  highlight?: boolean;
}) {
  return (
    <label
      htmlFor={id}
      className={`flex min-h-[64px] cursor-pointer items-start justify-between gap-3 rounded-2xl border p-3.5 transition ${
        highlight && checked
          ? 'border-red-600 bg-red-50'
          : 'border-stone-200 bg-stone-50 hover:border-stone-300'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 shrink-0">{icon}</span>
        <span>
          <span className="block text-sm font-extrabold text-stone-950">{title}</span>
          <span className="mt-0.5 block text-xs font-medium leading-snug text-stone-600">
            {desc}
          </span>
        </span>
      </div>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-6 w-6 shrink-0 accent-red-700"
      />
    </label>
  );
}

export function SettingsView({ settings, onUpdate, futureSection }: SettingsViewProps) {
  const { lang, t, setLang } = useI18n();

  return (
    <div className="space-y-4">
      <section className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm">
        <h2 className="text-lg font-black text-stone-950">{t.settings.title}</h2>

        <h3 className="mt-4 text-xs font-black uppercase tracking-wide text-red-800">
          {t.settings.demoSection}
        </h3>
        <div className="mt-2">
          <ToggleRow
            id="simulate-red-alert"
            checked={settings.simulateRedAlert}
            onChange={(next) => onUpdate({ simulateRedAlert: next })}
            icon={<Flame className="h-5 w-5 text-red-700" />}
            title={t.settings.simulateRed}
            desc={t.settings.simulateRedDesc}
            highlight
          />
        </div>

        <h3 className="mt-5 text-xs font-black uppercase tracking-wide text-stone-600">
          {t.settings.privacySection}
        </h3>
        <div className="mt-2 space-y-2.5">
          <ToggleRow
            id="allow-sync"
            checked={settings.allowSync}
            onChange={(next) => onUpdate({ allowSync: next })}
            icon={<Lock className="h-5 w-5 text-stone-800" />}
            title={t.settings.allowSync}
            desc={t.settings.allowSyncDesc}
          />
          <ToggleRow
            id="include-gps-pdf"
            checked={settings.includeLocationInPdf}
            onChange={(next) => onUpdate({ includeLocationInPdf: next })}
            icon={<MapPin className="h-5 w-5 text-stone-800" />}
            title={t.settings.includeGpsPdf}
            desc={t.settings.includeGpsPdfDesc}
          />
        </div>

        <h3 className="mt-5 text-xs font-black uppercase tracking-wide text-stone-600">
          {t.settings.languageSection}
        </h3>
        <p className="mt-1 text-xs font-medium text-stone-600">{t.settings.languageDesc}</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setLang('hi')}
            className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 px-4 py-2 text-sm font-extrabold ${
              lang === 'hi'
                ? 'border-stone-950 bg-stone-950 text-white'
                : 'border-stone-300 bg-white text-stone-900'
            }`}
          >
            <Globe className="h-4 w-4" />
            हिन्दी
          </button>
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 px-4 py-2 text-sm font-extrabold ${
              lang === 'en'
                ? 'border-stone-950 bg-stone-950 text-white'
                : 'border-stone-300 bg-white text-stone-900'
            }`}
          >
            <Globe className="h-4 w-4" />
            English
          </button>
        </div>

        <div className="mt-5 rounded-2xl border border-stone-200 bg-stone-50 p-3.5">
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-stone-700" />
            <div>
              <h4 className="text-xs font-extrabold text-stone-950">
                {t.settings.thresholdsSection}
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-stone-700">
                {t.settings.thresholdsNote}
              </p>
            </div>
          </div>
        </div>
      </section>

      {futureSection}
    </div>
  );
}
