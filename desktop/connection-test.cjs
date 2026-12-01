const assert = require('node:assert/strict');
const { createHash, randomBytes } = require('node:crypto');
const { createServer, get } = require('node:http');
const { connect } = require('node:net');
const { serverOrigin, partitionFor, probeServer } = require('./server-url');
const { startSignIn } = require('./sign-in');

const base = 'https://devone.example.test';

async function attempt(timeoutMs = 5000, origin = base) {
  let started;
  const browser = new Promise((resolve) => {
    started = resolve;
  });
  const signIn = startSignIn({ origin, timeoutMs, openExternal: started });
  signIn.result.catch(() => {});
  const url = new URL(await browser);
  assert.equal(url.origin, origin);
  assert.equal(url.pathname, '/api/auth/desktop');
  const callback = new URL(`http://127.0.0.1:${url.searchParams.get('port')}/callback`);
  callback.searchParams.set('state', url.searchParams.get('state'));
  callback.searchParams.set('code', randomBytes(32).toString('base64url'));
  return { ...signIn, callback, challenge: url.searchParams.get('challenge') };
}

async function fixture(handler) {
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolve) => server.close(resolve))
  };
}

async function run() {
  for (const [input, expected] of [
    [' devone.example.test ', base],
    ['https://DevOne.example.test:443/', base],
    ['devone.example.test:8443', base + ':8443'],
    ['http://localhost:3000/', 'http://localhost:3000'],
    ['http://127.0.0.1:3000', 'http://127.0.0.1:3000'],
    ['http://[::1]:3000', 'http://[::1]:3000']
  ])
    assert.equal(serverOrigin(input), expected);
  for (const input of [
    '',
    'http://devone.example.test',
    'http://192.168.1.2',
    'http://127.1',
    'file:///tmp',
    'https://user:pass@devone.example.test',
    'https://@devone.example.test',
    'https://host.test/?',
    'https://host.test#',
    'https://host.test/board',
    'https://host.test/a/..',
    'https://host.test\\board',
    'https://host.test//',
    'https://host.test\n.attacker.test'
  ])
    assert.throws(() => serverOrigin(input), Error);

  assert.match(partitionFor(base), /^persist:server-[a-f0-9]+$/);
  assert.equal(partitionFor(base), partitionFor(serverOrigin('DevOne.example.test/')));
  assert.notEqual(partitionFor(base), partitionFor(base + ':8443'));

  const signIn = await attempt();
  const wrong = new URL(signIn.callback);
  wrong.searchParams.set('state', randomBytes(32).toString('base64url'));
  assert.equal((await fetch(wrong)).status, 400);
  assert.equal((await fetch(new URL('/wrong', wrong))).status, 400);
  const wrongHost = await new Promise((resolve, reject) => {
    get(signIn.callback, { headers: { Host: 'localhost:' + signIn.callback.port } }, (response) => {
      response.resume();
      resolve(response.statusCode);
    }).on('error', reject);
  });
  assert.equal(wrongHost, 400);
  assert.equal((await fetch(signIn.callback, { method: 'POST' })).status, 400);
  const completed = await fetch(signIn.callback);
  assert.equal(completed.status, 200);
  assert.equal(completed.headers.get('cache-control'), 'no-store');
  assert.equal(completed.headers.get('referrer-policy'), 'no-referrer');
  assert.match(await completed.text(), /Return to DevOne/);
  const { code, verifier } = await signIn.result;
  assert.equal(code, signIn.callback.searchParams.get('code'));
  assert.equal(createHash('sha256').update(verifier).digest('base64url'), signIn.challenge);
  await assert.rejects(() => fetch(signIn.callback));
  const cancelled = await attempt();
  const idleSocket = connect(Number(cancelled.callback.port), '127.0.0.1');
  await new Promise((resolve, reject) => idleSocket.once('connect', resolve).once('error', reject));
  const idleClosed = new Promise((resolve) => idleSocket.once('close', resolve));
  cancelled.cancel();
  await assert.rejects(cancelled.result, /cancel/i);
  await Promise.race([
    idleClosed,
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Cancelled listener kept a connection open')), 250).unref();
    })
  ]).finally(() => idleSocket.destroy());
  await assert.rejects(() => fetch(cancelled.callback));
  const timedOut = await attempt(100);
  await assert.rejects(timedOut.result, /timed out/i);
  await assert.rejects(() => fetch(timedOut.callback));
  const denied = await attempt();
  denied.callback.searchParams.delete('code');
  denied.callback.searchParams.set('error', 'access_denied');
  assert.equal((await fetch(denied.callback)).status, 200);
  await assert.rejects(denied.result, /declined/i);

  const mapping = await fixture((req, res) => {
    assert.equal(req.url, '/api/desktop');
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ app: 'devone', desktopLogin: 1 }));
  });
  const oldServer = await fixture((_req, res) => {
    res.writeHead(404).end();
  });
  const redirected = await fixture((_req, res) => {
    res.writeHead(302, { Location: base }).end();
  });
  const serverB = await fixture(async (req, res) => {
    assert.equal(req.url, '/api/auth/desktop/token');
    for await (const _ of req) {
      /* the fixture has no issued codes */
    }
    res.writeHead(400).end();
  });
  try {
    await probeServer(mapping.origin);
    await assert.rejects(() => probeServer(oldServer.origin), /updated/i);
    await assert.rejects(() => probeServer(redirected.origin), /https:\/\/devone\.example\.test/);
    assert.equal(
      (
        await fetch(serverB.origin + '/api/auth/desktop/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, verifier })
        })
      ).status,
      400
    );
  } finally {
    await Promise.all([mapping, oldServer, redirected, serverB].map((server) => server.close()));
  }
  process.stdout.write(
    'Desktop URL, server probe, partition and loopback sign-in checks passed.\n'
  );
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
