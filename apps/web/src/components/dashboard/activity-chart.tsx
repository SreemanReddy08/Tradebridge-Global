'use client';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { AuditLogView } from '@tradebridge/types';

/** Single-series bar chart of real audit events per day (last 14 days). One hue, no legend. */
export function ActivityChart({ logs }: { logs: AuditLogView[] }) {
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (13 - i));
    return d;
  });
  const data = days.map((d) => {
    const key = d.toISOString().slice(0, 10);
    return {
      day: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      events: logs.filter((l) => l.occurredAt.slice(0, 10) === key).length,
    };
  });
  const total = data.reduce((s, d) => s + d.events, 0);
  return (
    <figure>
      <div className="h-56" role="img" aria-label={`Bar chart: ${total} recorded events across the last 14 days`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -24 }} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} interval="preserveStartEnd" minTickGap={16} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} />
            <Tooltip
              cursor={{ fill: 'var(--muted)' }}
              contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 10, boxShadow: 'var(--shadow-soft)', fontSize: 12, color: 'var(--foreground)' }}
              labelStyle={{ color: 'var(--muted-foreground)' }}
              formatter={(v) => [String(v), 'Events']}
            />
            <Bar dataKey="events" fill="var(--accent)" radius={[4, 4, 0, 0]} maxBarSize={22} animationDuration={900} animationEasing="ease-out" />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="sr-only">The Activity page lists every event shown here.</figcaption>
    </figure>
  );
}
