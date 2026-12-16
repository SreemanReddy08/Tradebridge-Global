import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '../lib/cn';

const badgeVariants = cva('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset', {
  variants: {
    tone: {
      neutral: 'bg-muted text-muted-foreground ring-border',
      accent: 'bg-accent/10 text-accent ring-accent/20',
      success: 'bg-[var(--color-success-500)]/10 text-[var(--color-success-500)] ring-[var(--color-success-500)]/25',
      warning: 'bg-[var(--color-warning-500)]/10 text-[var(--warning-text)] ring-[var(--color-warning-500)]/25',
      danger: 'bg-[var(--color-danger-500)]/10 text-[var(--color-danger-500)] ring-[var(--color-danger-500)]/25',
      demo: 'bg-[var(--color-warning-500)]/10 text-[var(--warning-text)] ring-[var(--color-warning-500)]/30 uppercase tracking-wide text-[0.65rem]',
    },
  },
  defaultVariants: { tone: 'neutral' },
});

export function Badge({ className, tone, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

/** Mandatory marker for illustrative content until real data exists. */
export function DemoBadge({ className }: { className?: string }) {
  return <Badge tone="demo" className={className}>Demo content</Badge>;
}
