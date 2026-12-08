import assert from 'node:assert/strict';
import { localAgentsAddress, paseoAddress } from '../src/features/agents/address';
import { deviceUrl } from '../src/features/agents/pairing';
import { probePaseo } from '../src/features/agents/probe';

const LOCAL = 'http://127.0.0.1:6767';
assert.equal(paseoAddress(LOCAL), LOCAL);

// What people type: no scheme, spaces, a trailing path.
assert.equal(paseoAddress('localhost:6767'), 'http://localhost:6767');
assert.equal(paseoAddress('  http://192.168.1.20:6767/  '), 'http://192.168.1.20:6767');
assert.equal(
  paseoAddress('https://paseo.example.com/h/abc?x=1#y'),
  'https://paseo.example.com'
);
// A password in the address is never kept.
assert.equal(paseoAddress('http://me:secret@localhost:6767'), 'http://localhost:6767');

// Only web addresses can be framed.
for (const refused of [
  '',
  '   ',
  'javascript:alert(1)',
  'javascript://%0aalert(1)',
  'data:text/html,hi',
  'file:///etc/passwd',
  'ws://localhost:6767',
  'http://',
  'not an address'
]) {
  assert.equal(paseoAddress(refused), null, JSON.stringify(refused));
}

// What answers at the address, using only what a page may ask of another site.
const asked: string[] = [];
function answer({ health, icon }: { health: boolean; icon: boolean | 'hangs' }) {
  asked.length = 0;
  Object.assign(globalThis, {
    fetch: async (url: string, init: RequestInit) => {
      asked.push(`${init.mode} ${url}`);
      if (!health) throw new TypeError('Failed to fetch');
      return new Response(null);
    },
    Image: class extends EventTarget {
      set src(url: string) {
        asked.push(`image ${url.replace(/\?.*/, '')}`);
        if (icon !== 'hangs')
          queueMicrotask(() => this.dispatchEvent(new Event(icon ? 'load' : 'error')));
      }
    }
  });
}
const probe = (signal = new AbortController().signal) => probePaseo(LOCAL, signal);

answer({ health: true, icon: true });
assert.equal(await probe(), 'ready');
assert.deepEqual(asked, [
  'no-cors http://127.0.0.1:6767/api/health',
  'image http://127.0.0.1:6767/favicon.ico'
]);

answer({ health: true, icon: false });
assert.equal(await probe(), 'noWebApp', 'the Paseo desktop app answers but has no web app');

answer({ health: false, icon: true });
assert.equal(await probe(), 'offline');
assert.equal(asked.length, 1, 'nothing more is asked when nothing answers');

// An icon that never arrives ends with the caller's timeout, not with a page that hangs.
answer({ health: true, icon: 'hangs' });
const controller = new AbortController();
const hanging = probe(controller.signal);
setTimeout(() => controller.abort(), 5);
assert.equal(await hanging, 'offline');

// DevOne Desktop names its built-in Paseo in a cookie; only this computer is accepted.
assert.equal(localAgentsAddress('http://127.0.0.1:31338'), 'http://127.0.0.1:31338');
assert.equal(localAgentsAddress('http%3A%2F%2F127.0.0.1%3A31338'), 'http://127.0.0.1:31338');
assert.equal(localAgentsAddress('http://localhost:31339/x'), 'http://localhost:31339');
for (const refused of [
  undefined,
  '',
  'https://evil.example.com',
  'http://127.0.0.1.evil.example.com:1',
  'http://192.168.1.20:31338',
  'https://127.0.0.1:31338',
  '%E0%A4%A'
]) {
  assert.equal(localAgentsAddress(refused), null, String(refused));
}

// A pasted pairing link opens in your own copy of Paseo's web page.
const WEB = 'https://paseo.example.com';
const offer = (extra: object = {}) =>
  'https://app.paseo.sh/#offer=' +
  Buffer.from(
    JSON.stringify({
      v: 2,
      serverId: 'srv_abc',
      daemonPublicKeyB64: 'a+b/c=',
      relay: { endpoint: 'relay.example.com:443', useTls: true },
      ...extra
    })
  ).toString('base64url');
const payload = offer().split('#')[1];

assert.equal(deviceUrl(WEB, `  ${offer()}\n`, ''), `${WEB}/#${payload}`);

/** The relay link inside a "#connect=" address. */
const inside = (url: string | null) => {
  assert.ok(url && url.startsWith(`${WEB}/#connect=`), String(url));
  return new URL(decodeURIComponent(url.split('#connect=')[1]));
};
const relay = inside(deviceUrl(WEB, offer(), 'p@ss &word#1'));
assert.equal(relay.protocol, 'relay:');
assert.equal(relay.host, 'relay.example.com:443');
assert.equal(relay.pathname, '/srv_abc');
assert.equal(relay.searchParams.get('key'), 'a+b/c=');
assert.equal(relay.searchParams.get('ssl'), 'true');
assert.equal(relay.searchParams.get('password'), 'p@ss &word#1');
assert.equal(relay.searchParams.get('security'), null);

const plain = inside(
  deviceUrl(
    WEB,
    offer({ relay: { endpoint: 'relay.local:4000' }, minimumSecurityMode: 'protected' }),
    'x'
  )
);
assert.equal(plain.searchParams.get('ssl'), null);
assert.equal(plain.searchParams.get('security'), 'protected');

for (const [link, password] of [
  ['', ''],
  ['https://example.com/', ''],
  ['javascript:alert(1)', ''],
  ['https://app.paseo.sh/#offer=', ''],
  ['https://app.paseo.sh/#offer=not-json', ''],
  [`https://app.paseo.sh/#offer=${Buffer.from('{"v":2}').toString('base64url')}`, ''],
  [`${offer()}<script>`, '']
]) {
  assert.equal(deviceUrl(WEB, link, password), null, link);
}

// --- DevOne ⇄ Paseo frame bridge (pure functions) ---
import {
  chatsInRepositories,
  repositoryKey,
  newChatTarget,
  isPaseoChat,
  chatAge,
  DEVONE_SOURCE,
  PASEO_SOURCE,
  MAX_CHATS,
  PASEO_OPEN_SPECIAL_TARGETS,
  helloMessage,
  openMessage,
  isAllowedOrigin,
  isKnownOpenTarget,
  normalizeOrigin,
  parseFrameMessage,
  parsePaseoStateMessage,
  paseoStateMessage,
  type PaseoChat,
  type PaseoStateMessage
} from '../src/features/agents/bridge';

// Messages DevOne sends.
assert.deepEqual(helloMessage(), { source: DEVONE_SOURCE, type: 'hello' });
assert.equal(DEVONE_SOURCE, 'devone');
assert.equal(PASEO_SOURCE, 'paseo');
assert.deepEqual(openMessage('chat-1'), { source: 'devone', type: 'open', target: 'chat-1' });
for (const target of PASEO_OPEN_SPECIAL_TARGETS) {
  assert.deepEqual(openMessage(target), { source: 'devone', type: 'open', target });
}
for (const target of ['new', 'add-project', 'schedules']) {
  assert.ok(isKnownOpenTarget(target, []), target);
}
assert.ok(!isKnownOpenTarget('nope', []));
assert.ok(!isKnownOpenTarget('', []));
for (const bad of [null, undefined, 1, '', '   ', {}, []]) {
  assert.equal(openMessage(bad), null, JSON.stringify(bad));
}

// A well-formed `state` message from the frame.
const chat: PaseoChat = {
  key: 'srv_1:agent_1',
  title: 'Fix the sign-in redirect',
  project: 'DevOne',
  branch: 'fix/sign-in-redirect',
  provider: 'claude',
  status: 'needs-input',
  updatedAt: '2026-12-01T10:00:00.000Z'
};
const goodState: PaseoStateMessage = {
  source: 'paseo',
  type: 'state',
  connected: true,
  activeKey: chat.key,
  chats: [chat]
};

const frameWindow = { name: 'paseo-frame' };
const frame = { source: frameWindow, origin: 'https://paseo.example.com' };

// Round trip.
assert.deepEqual(parseFrameMessage({ origin: frame.origin, source: frameWindow, data: goodState }, frame), goodState);

// Cap the list at 50.
const many = paseoStateMessage({ connected: true, activeKey: null, chats: Array(120).fill(chat) });
assert.equal(many.chats.length, MAX_CHATS);
assert.equal(MAX_CHATS, 50);
assert.ok(many.chats.length <= 50);

// Bad origin: nothing is accepted from another origin, a sub-origin, or '*'.
for (const origin of [
  'https://evil.example.com',
  'https://paseo.example.com.evil.example.com',
  'http://paseo.example.com', // scheme mismatch
  'https://paseo.example.com:8443', // port mismatch
  'https://paseo.example.com/', // trailing slash is fine, this one is normalized
  '*',
  'null',
  ''
]) {
  const event = { origin, source: frameWindow, data: goodState };
  const got = parseFrameMessage(event, frame);
  if (origin === 'https://paseo.example.com/') {
    assert.deepEqual(got, goodState, 'trailing slash on origin is the same origin');
  } else {
    assert.equal(got, null, `bad origin accepted: ${origin}`);
  }
}

// Bad source: not from the frame, not from a nested frame, not null.
for (const source of [null, undefined, {}, { name: 'other' }, 'https://paseo.example.com']) {
  assert.equal(
    parseFrameMessage({ origin: frame.origin, source, data: goodState }, frame),
    null,
    `bad source accepted: ${JSON.stringify(source)}`
  );
}
// A message from another window of the same origin is not from our frame.
assert.equal(
  parseFrameMessage({ origin: frame.origin, source: { name: 'paseo-frame' }, data: goodState }, frame),
  null
);
// The frame itself must have a real origin.
assert.equal(
  parseFrameMessage({ origin: frame.origin, source: frameWindow, data: goodState }, { source: frameWindow, origin: '' }),
  null
);

// Malformed payloads.
const malformed: unknown[] = [
  null,
  undefined,
  'state',
  42,
  {},
  { source: 'paseo' },
  { source: 'devone', type: 'state', connected: true, activeKey: null, chats: [] }, // wrong source
  { source: 'paseo', type: 'hello', connected: true, activeKey: null, chats: [] }, // wrong type
  { source: 'paseo', type: 'state', connected: 'yes', activeKey: null, chats: [] },
  { source: 'paseo', type: 'state', connected: true, chats: [] }, // missing activeKey
  { source: 'paseo', type: 'state', connected: true, activeKey: 1, chats: [] },
  { source: 'paseo', type: 'state', connected: true, activeKey: null }, // missing chats
  { source: 'paseo', type: 'state', connected: true, activeKey: null, chats: {} },
  { source: 'paseo', type: 'state', connected: true, activeKey: null, chats: [null] },
  { source: 'paseo', type: 'state', connected: true, activeKey: null, chats: ['x'] },
  { source: 'paseo', type: 'state', connected: true, activeKey: null, chats: [{ ...chat, key: '' }] },
  { source: 'paseo', type: 'state', connected: true, activeKey: null, chats: [{ ...chat, key: 1 }] },
  { source: 'paseo', type: 'state', connected: true, activeKey: null, chats: [{ ...chat, title: null }] },
  { source: 'paseo', type: 'state', connected: true, activeKey: null, chats: [{ ...chat, project: 1 }] },
  { source: 'paseo', type: 'state', connected: true, activeKey: null, chats: [{ ...chat, branch: null }] },
  { source: 'paseo', type: 'state', connected: true, activeKey: null, chats: [{ ...chat, provider: {} }] },
  { source: 'paseo', type: 'state', connected: true, activeKey: null, chats: [{ ...chat, status: 'needs_input' }] }, // Paseo name, not bridge name
  { source: 'paseo', type: 'state', connected: true, activeKey: null, chats: [{ ...chat, status: 'unknown' }] },
  { source: 'paseo', type: 'state', connected: true, activeKey: null, chats: [{ ...chat, status: 1 }] },
  { source: 'paseo', type: 'state', connected: true, activeKey: null, chats: [{ ...chat, updatedAt: 'not a date' }] },
  { source: 'paseo', type: 'state', connected: true, activeKey: null, chats: [{ ...chat, updatedAt: null }] }
];
for (const data of malformed) {
  assert.equal(parsePaseoStateMessage(data), null, `malformed accepted: ${JSON.stringify(data)}`);
  assert.equal(parseFrameMessage({ origin: frame.origin, source: frameWindow, data }, frame), null);
}
// Extra unknown fields don't invalidate a well-formed message.
const withExtra = { ...goodState, chats: [{ ...chat, extra: 1 }], other: 2 };
assert.ok(parsePaseoStateMessage(withExtra));

// Status vocabulary.
for (const status of ['needs-input', 'working', 'done', 'idle'] as const) {
  assert.ok(parsePaseoStateMessage({ ...goodState, chats: [{ ...chat, status }] }), status);
}

// Origin allow-list.
assert.ok(isAllowedOrigin('https://devone.example.com', ['https://devone.example.com']));
assert.ok(isAllowedOrigin('https://devone.example.com/', ['https://devone.example.com']));
assert.ok(isAllowedOrigin('https://devone.example.com', ['https://devone.example.com/']));
assert.ok(!isAllowedOrigin('https://evil.example.com', ['https://devone.example.com']));
assert.ok(!isAllowedOrigin('https://devone.example.com.evil.example.com', ['https://devone.example.com']));
assert.ok(!isAllowedOrigin('https://devone.example.com', ['https://devone.example.com:8443']));
assert.ok(!isAllowedOrigin('*', ['*']));
assert.ok(!isAllowedOrigin('null', ['null']));
assert.ok(!isAllowedOrigin('', ['']));
assert.ok(!isAllowedOrigin('https://devone.example.com', []));
assert.ok(!isAllowedOrigin('javascript:alert(1)', ['javascript:alert(1)']));
// Local desktop origins.
assert.ok(isAllowedOrigin('http://127.0.0.1:31337', ['http://127.0.0.1:31337']));
assert.ok(!isAllowedOrigin('http://127.0.0.1:31337', ['http://localhost:31337']));

// normalizeOrigin.
assert.equal(normalizeOrigin('https://Example.com:443/x'), 'https://example.com');
assert.equal(normalizeOrigin('http://example.com:80'), 'http://example.com');
assert.equal(normalizeOrigin('http://example.com:8080'), 'http://example.com:8080');
assert.equal(normalizeOrigin('https://example.com/'), 'https://example.com');
assert.equal(normalizeOrigin('ftp://example.com'), null);
assert.equal(normalizeOrigin('not a url'), null);
assert.equal(normalizeOrigin(''), null);
assert.equal(normalizeOrigin('*'), null);

// Short ages for the sidebar.
const now = Date.parse('2026-12-01T12:00:00Z');
assert.equal(chatAge('2026-12-01T11:59:40Z', now), '1m');
assert.equal(chatAge('2026-12-01T11:15:00Z', now), '45m');
assert.equal(chatAge('2026-12-01T09:00:00Z', now), '3h');
assert.equal(chatAge('2026-11-29T12:00:00Z', now), '2d');
for (const target of ['new', 'add-project', 'schedules', 'settings', 'history']) {
  assert.ok(isKnownOpenTarget(target, []), `special target: ${target}`);
}

// Which chats belong to a project: its repositories against each chat's Git remote.
assert.equal(repositoryKey('https://GitHub.com/Acme/Shop.git'), 'github.com/acme/shop');
assert.equal(repositoryKey('remote:github.com/acme/shop#subdir:web'), 'github.com/acme/shop');
assert.equal(repositoryKey('remote:git.example.com:2222/team/shop'), 'git.example.com/team/shop');
assert.equal(repositoryKey('/home/someone/shop'), null);
assert.equal(newChatTarget(['https://github.com/Acme/Shop']), 'new:github.com/acme/shop');
assert.equal(newChatTarget([]), 'new');
assert.equal(repositoryKey('https://github.com/'), null);
const inShop = { ...chat, key: 'a', repo: 'remote:github.com/acme/shop' };
assert.deepEqual(
  chatsInRepositories(
    [inShop, { ...chat, key: 'b', repo: 'remote:github.com/acme/other' }, chat],
    ['https://github.com/acme/shop']
  ),
  [inShop]
);
assert.deepEqual(chatsInRepositories([chat, inShop], []), []);
assert.equal(isPaseoChat({ ...chat, repo: 7 }), false);

process.stdout.write(
  'Agents checks passed: address parsing, probing, pairing links and bridge messages\n'
);
