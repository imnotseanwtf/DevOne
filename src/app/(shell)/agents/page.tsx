import { isDemoMode } from '@/lib/demo';
import { notFound } from 'next/navigation';
import AgentsArea from '@/features/agents/components/agents-area';

export const dynamic = 'force-dynamic';

export default async function AgentsPage() {
  if (isDemoMode()) notFound();
  return <AgentsArea />;
}
