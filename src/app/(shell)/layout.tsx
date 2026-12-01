import DashboardShell from '@/components/layout/dashboard-shell';

export const dynamic = 'force-dynamic';

/**
 * One shell for every in-app route. URLs are unchanged; a single DashboardShell mounts once
 * so the persistent agent frame is not remounted when moving between sections.
 */
export default async function ShellLayout({
  children,
  settings
}: {
  children: React.ReactNode;
  settings: React.ReactNode;
}) {
  return (
    <DashboardShell>
      {children}
      {settings}
    </DashboardShell>
  );
}
