import { en } from './locales/en';
import { id, type MessageKey, type Messages } from './locales/id';
import { ko } from './locales/ko';

export type Locale = 'id' | 'en' | 'ko';
export const LOCALES: { code: Locale; label: string }[] = [
  { code: 'id', label: 'Bahasa Indonesia' },
  { code: 'en', label: 'English' },
  { code: 'ko', label: '한국어' },
];
export const DEFAULT_LOCALE: Locale = 'id';

const dictionaries: Record<Locale, Messages> = { id, en, ko };

export function translate(locale: Locale, key: MessageKey, vars?: Record<string, string | number>): string {
  const template = dictionaries[locale][key] ?? id[key];
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));
}

export type { MessageKey };
export { dictionaries };
