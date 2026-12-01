/**
 * The built-in Paseo that DevOne Desktop names in a cookie, or null. Only an address on the
 * person's own computer is taken from there.
 */
export function localAgentsAddress(value: string | undefined): string | null {
  if (!value) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return null;
  }
  const address = paseoAddress(decoded);
  if (!address) return null;
  const url = new URL(address);
  return url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
    ? address
    : null;
}

/**
 * The web origin of a typed Paseo address, or null when it can't be framed.
 * Only http and https get through; paths and any password in the address are dropped.
 */
export function paseoAddress(input: string): string | null {
  const typed = input.trim();
  if (!typed) return null;
  try {
    const url = new URL(typed.includes('://') ? typed : `http://${typed}`);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.origin : null;
  } catch {
    return null;
  }
}
