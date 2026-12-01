export type PaseoState = 'ready' | 'noWebApp' | 'offline';

function iconLoads(address: string, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    const icon = new Image();
    icon.addEventListener('load', () => resolve(true));
    icon.addEventListener('error', () => resolve(false));
    signal.addEventListener('abort', () => resolve(false), { once: true });
    // Never a cached copy: the web app may have been turned off since.
    icon.src = `${address}/favicon.ico?${Date.now()}`;
  });
}

/**
 * What answers at a Paseo address. A page can't read another site's responses, so this asks the
 * two things it can: does anything answer, and is the web app's icon there? The Paseo desktop app
 * answers but has no web app to show.
 */
export async function probePaseo(address: string, signal: AbortSignal): Promise<PaseoState> {
  try {
    await fetch(`${address}/api/health`, { mode: 'no-cors', cache: 'no-store', signal });
  } catch {
    return 'offline';
  }
  if (await iconLoads(address, signal)) return 'ready';
  return signal.aborted ? 'offline' : 'noWebApp';
}
