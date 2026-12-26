import React, { createContext, useContext } from 'react';
import type { Language } from '../types';
import { en, type Translations } from './en';
import { hi } from './hi';

interface I18nContextValue {
  lang: Language;
  t: Translations;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'hi',
  t: hi,
  setLang: () => {},
  toggleLang: () => {},
});

export function I18nProvider({
  lang,
  setLang,
  children,
}: {
  lang: Language;
  setLang: (lang: Language) => void;
  children: React.ReactNode;
}) {
  const t = lang === 'hi' ? hi : en;
  const toggleLang = () => setLang(lang === 'hi' ? 'en' : 'hi');

  return <I18nContext.Provider value={{ lang, t, setLang, toggleLang }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}

export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}
