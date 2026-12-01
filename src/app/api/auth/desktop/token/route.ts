import { consumeDesktopCode } from '@/lib/auth/desktop-login';
import { getAppUrl } from '@/lib/auth/oauth';
import { createSession } from '@/lib/auth/session';
import { isDemoMode } from '@/lib/demo';

const respond = (status: number): Response =>
  new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get('origin');
  const contentType = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (isDemoMode() || contentType !== 'application/json') return respond(400);
  try {
    if (origin && origin !== new URL(getAppUrl() ?? request.url).origin) return respond(400);
    const body = await readDesktopJson(request);
    const userId = await consumeDesktopCode(body?.code, body?.verifier);
    if (!userId) return respond(400);
    await createSession(userId);
    return respond(204);
  } catch {
    return respond(400);
  }
}

async function readDesktopJson(
  request: Request
): Promise<{ code?: unknown; verifier?: unknown } | null> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 4096) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } finally {
    reader.releaseLock();
  }
}
