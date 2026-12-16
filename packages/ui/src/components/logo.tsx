import { cn } from '../lib/cn';

/** Original TradeBridge mark: two arcs meeting over a meridian (a bridge between markets). */
export function Logo({ className, withWordmark = true }: { className?: string; withWordmark?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <rect width="32" height="32" rx="9" className="fill-[var(--color-navy-900)] dark:fill-white" />
        <path d="M6 21c3.5-8 16.5-8 20 0" fill="none" strokeWidth="2.4" strokeLinecap="round" className="stroke-white dark:stroke-[var(--color-navy-900)]" />
        <path d="M9.5 21c2.4-4.6 10.6-4.6 13 0" fill="none" strokeWidth="2.4" strokeLinecap="round" className="stroke-[var(--color-accent-400)] dark:stroke-[var(--color-accent-600)]" />
        <circle cx="16" cy="11" r="1.8" className="fill-[var(--color-accent-400)] dark:fill-[var(--color-accent-600)]" />
      </svg>
      {withWordmark && (
        <span className="text-[0.98rem] font-semibold tracking-[-0.02em]">
          TradeBridge<span className="font-normal text-muted-foreground"> Global</span>
        </span>
      )}
    </span>
  );
}
