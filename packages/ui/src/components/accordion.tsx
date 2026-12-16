'use client';
import { Accordion as A } from 'radix-ui';
import { Plus } from 'lucide-react';
import * as React from 'react';
import { cn } from '../lib/cn';

export const Accordion = A.Root;

export function AccordionItem({ question, children, value, className }: { question: string; children: React.ReactNode; value: string; className?: string }) {
  return (
    <A.Item value={value} className={cn('border-b border-border', className)}>
      <A.Header>
        <A.Trigger className="group flex w-full items-center justify-between gap-6 py-5 text-left text-[1.02rem] font-medium tracking-tight transition hover:text-accent">
          {question}
          <Plus className="size-4 shrink-0 text-muted-foreground transition-transform duration-300 group-data-[state=open]:rotate-45" aria-hidden />
        </A.Trigger>
      </A.Header>
      <A.Content className="overflow-hidden text-[0.95rem] leading-relaxed text-muted-foreground data-[state=closed]:animate-[tb-collapse_220ms_ease-out] data-[state=open]:animate-[tb-expand_260ms_var(--ease-out-expo)]">
        <div className="pb-5 pr-10">{children}</div>
      </A.Content>
    </A.Item>
  );
}
