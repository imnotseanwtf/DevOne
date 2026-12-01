const { createHash, randomBytes, timingSafeEqual } = require('node:crypto');
const { createServer } = require('node:http');

const RANDOM_VALUE = /^[A-Za-z0-9_-]{43}$/;

function startSignIn({ origin, openExternal, timeoutMs = 5 * 60 * 1000 }) {
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  let settled = false;
  let resolve;
  let reject;
  const result = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });

  function finish(error, value, response) {
    if (settled) return;
    settled = true;
    clearTimeout(timeout);
    server.close();
    if (response && !response.writableFinished) {
      response.once('finish', () => server.closeAllConnections());
      response.once('close', () => server.closeAllConnections());
    } else {
      server.closeAllConnections();
    }
    if (error) reject(error);
    else resolve(value);
  }

  const server = createServer(
    { requestTimeout: 5000, headersTimeout: 5000 },
    (request, response) => {
      const host = `127.0.0.1:${server.address()?.port}`;
      const answer = (status, message) => {
        response.writeHead(status, {
          'Cache-Control': 'no-store',
          'Referrer-Policy': 'no-referrer',
          'Content-Type': 'text/plain; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
          Connection: 'close'
        });
        response.end(message);
      };
      if (
        settled ||
        request.method !== 'GET' ||
        request.headers.host !== host ||
        !request.url?.startsWith('/callback?')
      ) {
        answer(400, 'Invalid DevOne sign-in response.');
        return;
      }
      const query = new URLSearchParams(request.url.slice('/callback?'.length));
      const supplied = query.get('state');
      if (
        !RANDOM_VALUE.test(supplied ?? '') ||
        !timingSafeEqual(Buffer.from(state), Buffer.from(supplied))
      ) {
        answer(400, 'Invalid DevOne sign-in response.');
        return;
      }
      const code = query.get('code');
      const denied = query.get('error') === 'access_denied';
      if (!denied && !RANDOM_VALUE.test(code ?? '')) {
        answer(400, 'Invalid DevOne sign-in response.');
        return;
      }
      answer(200, 'Return to DevOne. You can close this tab.');
      if (denied)
        finish(new Error('Desktop sign-in was declined in the browser.'), undefined, response);
      else finish(null, { code, verifier }, response);
    }
  );
  const timeout = setTimeout(
    () => finish(new Error('Browser sign-in timed out. Try again.')),
    timeoutMs
  );
  server.on('error', () => finish(new Error('Could not start the local sign-in listener.')));
  server.listen(0, '127.0.0.1', async () => {
    if (settled) {
      server.close();
      return;
    }
    try {
      const url = new URL('/api/auth/desktop', origin);
      url.search = new URLSearchParams({
        state,
        challenge,
        port: String(server.address().port)
      }).toString();
      await openExternal(url.href);
    } catch {
      finish(new Error('Could not open the browser. Try again.'));
    }
  });
  return { result, cancel: () => finish(new Error('Browser sign-in cancelled.')) };
}

module.exports = { startSignIn };
