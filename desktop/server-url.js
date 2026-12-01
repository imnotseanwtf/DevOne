const { createHash } = require('node:crypto');

function serverOrigin(input) {
  const address = String(input ?? '').trim();
  const match = /^(?:([a-z]+):\/\/)?([^\s/?#\\@]+)\/?$/i.exec(address);
  if (!match) throw new Error('Enter a server URL without credentials, a path, query or fragment.');
  const [, scheme = 'https', authority] = match;
  let url;
  try {
    url = new URL(`${scheme}://${authority}`);
  } catch {
    throw new Error('Enter a valid DevOne server URL.');
  }
  const host = authority.replace(/:\d+$/, '').toLowerCase();
  if (
    url.protocol !== 'https:' &&
    !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(host))
  ) {
    throw new Error('DevOne servers must use HTTPS. HTTP is supported only on this computer.');
  }
  return url.origin;
}

function partitionFor(origin) {
  return 'persist:server-' + createHash('sha256').update(origin).digest('hex').slice(0, 32);
}

async function probeServer(origin) {
  const endpoint = new URL('/api/desktop', origin);
  const update = 'This server must be updated to support DevOne Desktop sign-in.';
  try {
    const response = await fetch(endpoint, {
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000)
    });
    if (response.status >= 300 && response.status < 400) {
      await response.body?.cancel();
      const location = response.headers.get('location');
      if (location) {
        const target = new URL(location, endpoint).origin;
        if (target !== origin && target !== 'null') {
          throw new Error(
            `The server redirects to ${target}. Enter that server address to connect.`
          );
        }
      }
      throw new Error(update);
    }
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      if (response.status === 404) throw new Error(update);
      throw new Error(`The server returned HTTP ${response.status}. Try again.`);
    }
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 4096) {
          await reader.cancel();
          throw new Error(update);
        }
        chunks.push(value);
      }
      const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (payload?.app !== 'devone' || payload.desktopLogin !== 1) throw new Error(update);
    } catch (error) {
      if (error instanceof SyntaxError) throw new Error(update, { cause: error });
      throw error;
    } finally {
      reader.releaseLock();
    }
  } catch (error) {
    if (error.name === 'TimeoutError') {
      throw new Error('The server took too long to respond.', { cause: error });
    }
    if (error instanceof TypeError)
      throw new Error(
        'Could not reach the server. Check its address, connection and TLS certificate.',
        { cause: error }
      );
    throw error;
  }
}

module.exports = { serverOrigin, partitionFor, probeServer };
