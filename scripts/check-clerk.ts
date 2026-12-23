import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  buildClerkAuthorizeUrl,
  createClerkState,
  exchangeClerkCode,
  getClerkConfig,
  readClerkState,
  sealClerkState
} from '../src/lib/auth/clerk';
import { getAllowedEmails, isEmailAllowed } from '../src/lib/auth/email-policy';

const env = {
  DEVONE_APP_URL: 'https://devone.example.test',
  DEVONE_CLERK_ISSUER: 'https://clerk.example.test/',
  DEVONE_CLERK_CLIENT_ID: 'id :+',
  DEVONE_CLERK_CLIENT_SECRET: 'secret +:'
};
const config = getClerkConfig(env)!;
assert.equal(config.issuer, 'https://clerk.example.test');
for (const key of Object.keys(env).filter((key) => key !== 'DEVONE_CLERK_CLIENT_SECRET')) {
  assert.equal(getClerkConfig({ ...env, [key]: '' }), null);
}
assert.equal(getClerkConfig({ ...env, DEVONE_CLERK_CLIENT_SECRET: '' })?.clientSecret, undefined);
assert.equal(getClerkConfig({ ...env, DEVONE_DEMO_MODE: '1' }), null);
assert.equal(getClerkConfig({ ...env, DEVONE_CLERK_ISSUER: 'https://clerk.example.test/oauth' }), null);
assert.equal(getClerkConfig({ ...env, DEVONE_CLERK_ISSUER: 'https://clerk.example.test/oauth/..' }), null);
assert.equal(getClerkConfig({ ...env, DEVONE_CLERK_ISSUER: 'https://clerk.example.test/?' }), null);
assert.ok(getClerkConfig({ ...env, DEVONE_CLERK_ISSUER: 'http://127.0.0.1:3459' }));
assert.equal(getClerkConfig({ ...env, NODE_ENV: 'production', DEVONE_CLERK_ISSUER: 'http://127.0.0.1:3459' }), null);

process.env.DEVONE_ENCRYPTION_KEY = Buffer.alloc(32, 255).toString('base64');
const state = createClerkState(config, 'link', 'local-user');
const sealed = sealClerkState(state);
assert.deepEqual(readClerkState(sealed, config), state);
assert.equal(readClerkState(sealed, { ...config, issuer: 'https://elsewhere.example.test' }), null);
assert.equal(readClerkState(sealClerkState({ ...state, expiresAt: 0 }), config), null);
assert.equal(readClerkState(sealed + 'x', config), null);
const redirectUri = env.DEVONE_APP_URL + '/api/auth/clerk/callback';
const authorization = new URL(buildClerkAuthorizeUrl(config, redirectUri, state));
assert.equal(authorization.pathname, '/oauth/authorize');
assert.equal(authorization.searchParams.get('scope'), 'openid profile');
assert.equal(authorization.searchParams.get('state'), state.state);
assert.match(state.state, /^[\w-]{43}$/);
assert.equal(authorization.searchParams.get('code_challenge_method'), 'S256');
assert.equal(authorization.searchParams.get('code_challenge'), createHash('sha256').update(state.verifier).digest('base64url'));

const input = { code: 'fake-code', verifier: state.verifier, redirectUri };
let calls = 0;
const profile = { sub: 'clerk-fake', preferred_username: 'test', name: 'Test', picture: null };
const identity = await exchangeClerkCode(config, input, async (url, init) => {
  calls++;
  assert.equal(init?.redirect, 'error');
  assert.equal(init?.cache, 'no-store');
  assert.ok(init?.signal);
  const headers = new Headers(init?.headers);
  if (url === config.issuer + '/oauth/token') {
    const credentials = Buffer.from(headers.get('authorization')!.slice(6), 'base64').toString();
    assert.equal(credentials, 'id+%3A%2B:secret+%2B%3A');
    assert.equal(new URLSearchParams(String(init?.body)).get('code_verifier'), state.verifier);
    return Response.json({ access_token: 'fake-access', refresh_token: 'fake-refresh' });
  }
  assert.equal(url, config.issuer + '/oauth/userinfo');
  assert.equal(headers.get('authorization'), 'Bearer fake-access');
  return Response.json(profile);
});
assert.equal(calls, 2);
assert.deepEqual(identity, { issuer: config.issuer, sub: profile.sub, username: profile.preferred_username, name: profile.name, avatarUrl: null, email: null });
process.env.DEVONE_ALLOWED_EMAILS = ' Owner@Example.test, ,second@example.test';
assert.equal(new URL(buildClerkAuthorizeUrl(config, redirectUri, state)).searchParams.get('scope'), 'openid profile email');
delete process.env.DEVONE_ALLOWED_EMAILS;
for (const [email_verified, expected] of [[true, 'owner@example.test'], [false, null], [undefined, null]] as const) {
  const result = await exchangeClerkCode(config, input, async (url) =>
    Response.json(url.endsWith('/token') ? { access_token: 'fake-access' } : { ...profile, email: 'owner@example.test', email_verified })
  );
  assert.equal(result.email, expected);
}
const allowed = getAllowedEmails({ DEVONE_ALLOWED_EMAILS: ' Owner@Example.test, ,second@example.test' });
assert.deepEqual(allowed, ['owner@example.test', 'second@example.test']);
assert.equal(isEmailAllowed('OWNER@example.test', allowed), true);
assert.equal(isEmailAllowed('stranger@example.test', allowed), false);
assert.equal(isEmailAllowed(null, allowed), false);
assert.equal(isEmailAllowed(null, getAllowedEmails({})), true);
const publicConfig = getClerkConfig({ ...env, DEVONE_CLERK_CLIENT_SECRET: '' })!;
await exchangeClerkCode(publicConfig, input, async (url, init) => {
  if (url === publicConfig.issuer + '/oauth/token') {
    const headers = new Headers(init?.headers);
    const body = new URLSearchParams(String(init?.body));
    assert.equal(headers.get('authorization'), null);
    assert.equal(body.get('client_id'), 'id :+');
    assert.equal(body.get('code_verifier'), state.verifier);
    return Response.json({ access_token: 'fake-access' });
  }
  return Response.json(profile);
});
await assert.rejects(() => exchangeClerkCode(config, input, async () => new Response(null, { status: 401 })));
await assert.rejects(() => exchangeClerkCode(config, input, async (url) =>
  String(url).endsWith('/token') ? Response.json({ access_token: 'fake-access' }) : Response.json({ name: 'missing sub' })
));
await assert.rejects(() => exchangeClerkCode(config, input, async () =>
  Response.json({ access_token: 'x'.repeat(128 * 1024) })
));

console.log('Clerk configuration, encrypted state, PKCE and exchange checks passed.');
