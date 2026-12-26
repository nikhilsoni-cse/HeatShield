import { Bike, Clock, HardHat, Sprout } from 'lucide-react';
import { getWorkRestRule, JOB_TYPES } from '../config/workRestRules';
import { useI18n } from '../i18n/I18nProvider';
import type { JobType, RiskLevel } from '../types';

interface WorkRestCardProps {
  jobType: JobType;
  riskLevel: RiskLevel;
  onJobTypeChange: (job: JobType) => void;
}

const JOB_ICONS = {
  rider: Bike,
  construction: HardHat,
  farming: Sprout,
};

export function WorkRestCard({ jobType, riskLevel, onJobTypeChange }: WorkRestCardProps) {
  const { t } = useI18n();
  const cycle = getWorkRestRule(jobType, riskLevel);

  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-stone-700" />
          <h3 className="text-base font-extrabold text-stone-950">{t.workRest.title}</h3>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2" role="radiogroup" aria-label={t.workRest.title}>
        {JOB_TYPES.map((job) => {
          const Icon = JOB_ICONS[job];
          const selected = job === jobType;
          return (
            <button
              key={job}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onJobTypeChange(job)}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 py-2 text-center text-xs font-extrabold transition active:scale-95 ${
                selected
                  ? 'border-stone-950 bg-stone-950 text-white shadow-sm'
                  : 'border-stone-200 bg-stone-50 text-stone-800 hover:border-stone-400'
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" />
              <span className="leading-tight">{t.workRest.jobs[job]}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3 text-center">
          <p className="text-xs font-bold uppercase tracking-wide text-stone-600">
            {t.workRest.workLabel}
          </p>
          <p className="mt-0.5 text-2xl font-black text-stone-950">
            {cycle.workMinutes}{' '}
            <span className="text-sm font-bold text-stone-600">{t.workRest.minutes}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-center">
          <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">
            {t.workRest.restLabel}
          </p>
          <p className="mt-0.5 text-2xl font-black text-emerald-900">
            {cycle.restMinutes}{' '}
            <span className="text-sm font-bold text-emerald-800">{t.workRest.minutes}</span>
          </p>
        </div>
      </div>

      <p className="mt-2.5 text-[11px] font-medium text-stone-600">{t.workRest.subtitle}</p>
    </section>
  );
}
