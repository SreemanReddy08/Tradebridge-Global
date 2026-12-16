import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { DashboardShell } from '@/components/dashboard/shell';

/** Cheap server-side gate for UX only; every API call is authorised by the backend. */
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const hasSession = ['tb_at', '__Host-tb_at', 'tb_rt', '__Secure-tb_rt'].some((n) => jar.has(n));
  if (!hasSession) redirect('/login?next=/dashboard');
  return <DashboardShell>{children}</DashboardShell>;
}
