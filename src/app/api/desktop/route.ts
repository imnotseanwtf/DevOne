import { isDemoMode } from '@/lib/demo';

export function GET(): Response {
  return Response.json(
    { app: 'devone', desktopLogin: isDemoMode() ? 0 : 1 },
    {
      headers: { 'Cache-Control': 'no-store' }
    }
  );
}
