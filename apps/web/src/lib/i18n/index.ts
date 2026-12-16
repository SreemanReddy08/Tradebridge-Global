import en from './messages/en.json';
import hi from './messages/hi.json';

/**
 * Translation catalog. To add a language: add messages/<code>.json (any missing keys fall
 * back to English) and register it here. Hindi is the second launch language.
 */
export const LOCALES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
] as const;
export type Locale = (typeof LOCALES)[number]['code'];
export type Messages = typeof en;

const catalogs: Record<Locale, unknown> = { en, hi };

function merge<T>(base: T, override: unknown): T {
  if (!override || typeof override !== 'object') return base;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(override as Record<string, unknown>)) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) ? merge(out[k], v) : v;
  }
  return out as T;
}

export function isLocale(v: string | undefined): v is Locale {
  return LOCALES.some((l) => l.code === v);
}

export function getMessages(locale: Locale): Messages {
  return merge(en, catalogs[locale]);
}

export const LOCALE_COOKIE = 'tb_lang';
