import {
  Activity,
  Building2,
  Droplet,
  HeartPulse,
  IndianRupee,
  Lock,
  MessageSquare,
  PhoneCall,
  ServerCog,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nProvider';

const ICON_MAP: Record<string, typeof Activity> = {
  earnings: IndianRupee,
  emergency: PhoneCall,
  'water-shade': Droplet,
  whatsapp: MessageSquare,
  'platform-api': ServerCog,
  'city-dashboard': Building2,
  smartwatch: HeartPulse,
  symptom: Activity,
};

/**
 * Disabled UI placeholders ONLY — none of these features are built in the MVP.
 */
export function FutureWorkList() {
  const { t } = useI18n();

  return (
    <section
      className="rounded-3xl border border-dashed border-stone-300 bg-stone-50 p-4"
      aria-label={t.settings.futureTitle}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-black text-stone-800">{t.settings.futureTitle}</h3>
        <Lock className="h-4 w-4 text-stone-500" />
      </div>
      <p className="mt-1 text-xs font-medium text-stone-600">{t.settings.futureSubtitle}</p>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {t.futureItems.map((item) => {
          const Icon = ICON_MAP[item.id] ?? Lock;
          return (
            <div
              key={item.id}
              aria-disabled="true"
              className="flex items-start gap-2.5 rounded-2xl border border-stone-200 bg-white/70 p-3 opacity-65 select-none"
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-stone-500" />
              <div>
                <p className="text-xs font-extrabold text-stone-800">{item.title}</p>
                <p className="mt-0.5 text-[11px] font-medium text-stone-500">{item.desc}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
