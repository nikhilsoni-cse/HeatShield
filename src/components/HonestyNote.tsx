import { Info } from 'lucide-react';
import { useI18n } from '../i18n/I18nProvider';

export function HonestyNote() {
  const { t } = useI18n();
  return (
    <aside className="rounded-2xl border border-stone-300 bg-stone-50 p-3.5 text-xs font-medium leading-relaxed text-stone-800">
      <div className="flex items-start gap-2">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-stone-700" />
        <p>{t.honestyNote}</p>
      </div>
    </aside>
  );
}
