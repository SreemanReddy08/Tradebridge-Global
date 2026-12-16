import { cookies, headers } from 'next/headers';
import { getMessages, isLocale, LOCALE_COOKIE, type Locale } from './index';

export async function resolveLocale(): Promise<Locale> {
  const fromCookie = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(fromCookie)) return fromCookie;
  const accept = (await headers()).get('accept-language') ?? '';
  return accept.toLowerCase().startsWith('hi') ? 'hi' : 'en';
}

export async function loadI18n() {
  const locale = await resolveLocale();
  return { locale, messages: getMessages(locale) };
}
