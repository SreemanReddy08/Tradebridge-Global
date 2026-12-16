'use client';
import { Globe } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { LOCALES, LOCALE_COOKIE } from '@/lib/i18n';
import { useI18n } from '@/lib/i18n/provider';

export function LanguageSelect() {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <label className="relative inline-flex items-center gap-1.5 rounded-full px-2 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground">
      <Globe className="size-4" aria-hidden />
      <span className="sr-only">{t.language}</span>
      <select
        value={locale}
        disabled={pending}
        onChange={(e) => {
          document.cookie = `${LOCALE_COOKIE}=${e.target.value}; path=/; max-age=31536000; samesite=lax`;
          start(() => router.refresh());
        }}
        className="h-9 cursor-pointer appearance-none bg-transparent pr-1 outline-none"
      >
        {LOCALES.map((l) => (
          <option key={l.code} value={l.code}>{l.label}</option>
        ))}
      </select>
    </label>
  );
}
