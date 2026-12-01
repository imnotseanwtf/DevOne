import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Agents',
  description: 'DevOne project workspace',
  robots: {
    index: false,
    follow: false
  }
};

export default function AgentsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
