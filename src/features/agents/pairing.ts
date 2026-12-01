import { z } from 'zod';

const offerSchema = z.object({
  v: z.literal(2),
  serverId: z.string().min(1),
  daemonPublicKeyB64: z.string().min(1),
  relay: z.object({
    endpoint: z.string().regex(/^[^\s/@?#]+:\d+$/),
    useTls: z.boolean().optional()
  }),
  minimumSecurityMode: z.literal('protected').optional()
});

const MARKER = '#offer=';

function readOffer(payload: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(payload)) return null;
  try {
    const json: unknown = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    return offerSchema.safeParse(json).data ?? null;
  } catch {
    return null;
  }
}

/**
 * Where to point the frame so Paseo's web page pairs with a pasted link, or null when it isn't a
 * pairing link. Only the part after "#" is used, so it opens in this installation's copy of the
 * page, and browsers never send that part to a server. Paseo takes a password only in its relay
 * link form, so one is built when a password is given.
 */
export function deviceUrl(webUrl: string, link: string, password: string): string | null {
  const typed = link.trim();
  const at = typed.indexOf(MARKER);
  if (at < 0) return null;
  const payload = typed.slice(at + MARKER.length);
  const offer = readOffer(payload);
  if (!offer) return null;
  if (!password) return `${webUrl}/${MARKER}${payload}`;

  const { endpoint, useTls } = offer.relay;
  const relay = new URL(`relay://${endpoint}/${encodeURIComponent(offer.serverId)}`);
  relay.searchParams.set('key', offer.daemonPublicKeyB64);
  if (useTls ?? endpoint.endsWith(':443')) relay.searchParams.set('ssl', 'true');
  if (offer.minimumSecurityMode) relay.searchParams.set('security', offer.minimumSecurityMode);
  relay.searchParams.set('password', password);
  return `${webUrl}/#connect=${encodeURIComponent(relay.toString())}`;
}
