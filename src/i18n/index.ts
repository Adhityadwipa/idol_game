import { en } from './locales/en';
import { id, type MessageKey } from './locales/id';
import { idGame } from './locales/id.game';
import { ko } from './locales/ko';
import { enGame } from './locales/en.game';
import { koGame } from './locales/ko.game';

export type Locale = 'id' | 'en' | 'ko';
export const LOCALES: { code: Locale; label: string }[] = [
  { code: 'id', label: 'Bahasa Indonesia' },
  { code: 'en', label: 'English' },
  { code: 'ko', label: '한국어' },
];
export const DEFAULT_LOCALE: Locale = 'id';

/** Kamus per bahasa. Bahasa Indonesia lengkap; en/ko jatuh ke id bila kunci belum diterjemahkan. */
const base: Record<string, string> = { ...id, ...idGame };
const dictionaries: Record<Locale, Record<string, string>> = { id: base, en: { ...en, ...enGame }, ko: { ...ko, ...koGame } };

export function registerMessages(locale: Locale, messages: Record<string, string>): void {
  Object.assign(dictionaries[locale], messages);
}

export function hasKey(key: string): boolean {
  return key in base;
}

export function translate(locale: Locale, key: MessageKey | string, vars?: Record<string, string | number>): string {
  const template = dictionaries[locale][key] ?? base[key] ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));
}

export type { MessageKey };
export { dictionaries };
