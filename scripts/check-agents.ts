import assert from 'node:assert/strict';
import { localAgentsAddress, paseoAddress } from '../src/features/agents/address';
import { deviceUrl } from '../src/features/agents/pairing';
import { probePaseo } from '../src/features/agents/probe';
import {
  attachFolder,
  detachFolder,
  moveChat,
  parseAttachedFolders,
  parseMovedChats
} from '../src/features/agents/attached-folders';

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
  archiveMessage,
  isAllowedOrigin,
  isKnownOpenTarget,
  normalizeOrigin,
  parseFrameMessage,
  parseFrameRequest,
  chatsInProject,
  capabilitiesMessage,
  responseMessage,
  parsePaseoStateMessage,
  paseoStateMessage,
  MAX_USAGE,
  PASEO_OPEN_USAGE,
  parseUsage,
  type PaseoChat,
  type PaseoStateMessage,
  type PaseoUsage
} from '../src/features/agents/bridge';

// Messages DevOne sends.
assert.deepEqual(helloMessage(), { source: DEVONE_SOURCE, type: 'hello' });
assert.equal(DEVONE_SOURCE, 'devone');
assert.equal(PASEO_SOURCE, 'paseo');
assert.deepEqual(openMessage('chat-1'), { source: 'devone', type: 'open', target: 'chat-1' });
assert.deepEqual(archiveMessage('srv_1:agent-1'), { source: 'devone', type: 'archive', key: 'srv_1:agent-1' });
for (const key of ['', 'no-colon', ':agent-1', 'srv_1:', 'new', 42, null]) {
  assert.equal(archiveMessage(key), null, JSON.stringify(key));
}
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
  chats: [chat],
  usage: null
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

// Usage: each agent login's limits ride along with the chats.
const usage: PaseoUsage = {
  id: 'claude:work',
  source: 'Claude',
  account: 'dev@example.com',
  plan: 'Max 20x',
  status: 'ok',
  windows: [
    { label: 'Session', usedPct: 32, resetsAt: '2026-12-10T18:00:00.000Z' },
    { label: 'Weekly', usedPct: null, resetsAt: null }
  ],
  updatedAt: '2026-12-10T13:00:00.000Z'
};
assert.deepEqual(openMessage(PASEO_OPEN_USAGE), { source: 'devone', type: 'open', target: 'usage' });
assert.deepEqual(parsePaseoStateMessage({ ...goodState, usage: [usage] })?.usage, [usage]);
// An older Paseo sends no usage.
assert.equal(parsePaseoStateMessage({ ...goodState, usage: undefined })?.usage, null);
// A bad usage list is dropped, never the chats.
for (const bad of [
  [{ ...usage, status: 'fine' }],
  [{ ...usage, id: '' }],
  [{ ...usage, account: 7 }],
  [{ ...usage, windows: [{ label: 'Session', usedPct: 140, resetsAt: null }] }],
  [{ ...usage, windows: [{ label: 'Session', usedPct: 10, resetsAt: 'soon' }] }],
  'usage'
]) {
  const parsed = parsePaseoStateMessage({ ...goodState, usage: bad });
  assert.equal(parsed?.usage, null, `bad usage accepted: ${JSON.stringify(bad)}`);
  assert.equal(parsed?.chats.length, 1);
}
assert.equal(parseUsage(Array(MAX_USAGE + 5).fill(usage))?.length, MAX_USAGE);
assert.equal(parseUsage([{ ...usage, message: 'x'.repeat(2000) }])?.[0]?.message?.length, 500);

// The side panel: DevOne pages in tabs beside the chat.
{
  const {
    EMPTY_PANEL,
    MAX_PANEL_TABS,
    MIN_CHAT_WIDTH,
    MIN_PANEL_WIDTH,
    PANEL_DETECT_SCRIPT,
    activatePanelTab,
    activePanelHref,
    clampPanelWidth,
    closePanelTab,
    isPanelHref,
    openPanelTab,
    parseStoredPanel,
    tabTitle,
    updatePanelTab
  } = await import('../src/features/agents/side-panel');
  let id = 0;
  const newId = () => `t${id++}`;

  // Only paths on this DevOne.
  for (const bad of ['https://evil.example.com', '//evil.example.com', '/\\evil', 'javascript:alert(1)', '', 7]) {
    assert.equal(isPanelHref(bad), false, String(bad));
  }
  assert.ok(isPanelHref('/projects/p1/issues?view=board'));
  assert.equal(openPanelTab(EMPTY_PANEL, '//evil.example.com', newId), EMPTY_PANEL);

  // Opening shows the page, reusing its tab even with another query.
  let panel = openPanelTab(EMPTY_PANEL, '/projects/p1/issues', newId);
  panel = openPanelTab(panel, '/projects/p1/database', newId);
  assert.equal(panel.tabs.length, 2);
  assert.equal(activePanelHref(panel), '/projects/p1/database');
  panel = openPanelTab(panel, '/projects/p1/issues?view=list', newId);
  assert.equal(panel.tabs.length, 2);
  assert.equal(activePanelHref(panel), '/projects/p1/issues');

  // Too many tabs drops the oldest.
  let many = EMPTY_PANEL;
  for (let i = 0; i < MAX_PANEL_TABS + 3; i++) many = openPanelTab(many, `/page/${i}`, newId);
  assert.equal(many.tabs.length, MAX_PANEL_TABS);
  assert.equal(many.tabs[0]?.href, '/page/3');

  // Closing the active tab activates its neighbour; the last one closes the panel.
  const [first, second] = panel.tabs;
  panel = activatePanelTab(panel, first!.id);
  panel = closePanelTab(panel, first!.id);
  assert.equal(panel.activeId, second!.id);
  panel = closePanelTab(panel, second!.id);
  assert.equal(panel.open, false);
  assert.equal(activePanelHref(panel), null);

  // Navigation inside a tab is remembered; leaving DevOne isn't.
  let moved = openPanelTab(EMPTY_PANEL, '/projects/p1/issues', newId);
  const tabId = moved.tabs[0]!.id;
  moved = updatePanelTab(moved, tabId, { href: '/projects/p1/issues/ISS-4', title: 'ISS-4' });
  assert.deepEqual(moved.tabs[0], { id: tabId, href: '/projects/p1/issues/ISS-4', title: 'ISS-4' });
  assert.equal(updatePanelTab(moved, tabId, { href: 'https://evil.example.com' }).tabs[0]?.href, '/projects/p1/issues/ISS-4');
  assert.equal(updatePanelTab(moved, tabId, { title: 'ISS-4' }), moved);

  // The chat always keeps room.
  assert.equal(clampPanelWidth(100, 1400), MIN_PANEL_WIDTH);
  assert.equal(clampPanelWidth(5000, 1400), 1400 - MIN_CHAT_WIDTH);
  assert.equal(clampPanelWidth(600, 1400), 600);

  // Saved state is checked.
  const saved = JSON.stringify({ ...moved, width: 640 });
  assert.deepEqual(parseStoredPanel(saved), { ...moved, width: 640 });
  for (const bad of [null, '', '{', '[]', '{"tabs":[{"id":"a","href":"//evil"}],"open":true}']) {
    const parsed = parseStoredPanel(bad);
    assert.equal(parsed.open, false, String(bad));
    assert.equal(parsed.tabs.length, 0, String(bad));
  }

  assert.equal(tabTitle('Board | DevOne'), 'Board');
  assert.equal(tabTitle('DevOne · Database'), 'Database');
  assert.equal(tabTitle('Settings'), 'Settings');

  // The inline script marks only a page inside a panel frame.
  const mark = (inFrame: boolean, name: string) => {
    const attributes = new Map<string, string>();
    const self = {};
    const window = { self, top: inFrame ? {} : self, name };
    const document = { documentElement: { setAttribute: (k: string, v: string) => attributes.set(k, v) } };
    new Function('window', 'document', PANEL_DETECT_SCRIPT)(window, document);
    return attributes.has('data-panel');
  };
  assert.equal(mark(true, 'devone-panel'), true);
  assert.equal(mark(false, 'devone-panel'), false);
  assert.equal(mark(true, 'other'), false);
}

// Paseo's requests to the desktop app: only from the frame, only known methods.
{
  const request = { source: 'paseo', type: 'request', id: 'r1', method: 'editors.open', params: { a: 1 } };
  assert.deepEqual(parseFrameRequest({ origin: frame.origin, source: frameWindow, data: request }, frame), request);
  assert.equal(parseFrameRequest({ origin: frame.origin, source: {}, data: request }, frame), null);
  assert.equal(
    parseFrameRequest({ origin: 'https://evil.example.com', source: frameWindow, data: request }, frame),
    null
  );
  for (const bad of [
    { ...request, method: 'shell.run' },
    { ...request, id: '' },
    { ...request, id: 'x'.repeat(65) },
    { ...request, source: 'devone' },
    { ...request, type: 'state' }
  ]) {
    assert.equal(parseFrameRequest({ origin: frame.origin, source: frameWindow, data: bad }, frame), null);
  }
  // A request is never mistaken for state, and state never for a request.
  assert.equal(parseFrameMessage({ origin: frame.origin, source: frameWindow, data: request }, frame), null);
  assert.equal(parseFrameRequest({ origin: frame.origin, source: frameWindow, data: goodState }, frame), null);
  assert.deepEqual(capabilitiesMessage(null), { source: DEVONE_SOURCE, type: 'capabilities', capabilities: null });
  assert.deepEqual(responseMessage('r1', { ok: false, error: 'no' }), {
    source: DEVONE_SOURCE,
    type: 'response',
    id: 'r1',
    ok: false,
    error: 'no'
  });
}

// Folders attached to DevOne projects.
{
  const base = { title: '', project: 'p', branch: '', provider: 'claude', status: 'idle' as const, updatedAt: '2026-12-01T00:00:00.000Z' };
  const viaRepo = { ...base, key: 's:1', repo: 'remote:github.com/acme/shop', folder: '/w/shop' };
  const viaFolder = { ...base, key: 's:2', folder: '/w/notes' };
  const other = { ...base, key: 's:3', folder: '/w/other' };
  const chats = [viaRepo, viaFolder, other];
  assert.deepEqual(
    chatsInProject(chats, ['https://github.com/acme/shop'], ['/w/notes']).map((chat) => chat.key),
    ['s:1', 's:2']
  );
  assert.deepEqual(chatsInProject(chats, [], []), []);
  assert.equal(newChatTarget([], ['/w/my notes']), 'new-folder:/w/my notes');
  assert.equal(newChatTarget(['https://github.com/acme/shop'], []), 'new:github.com/acme/shop');
  assert.equal(isPaseoChat({ ...viaFolder, folder: '' }), false);
  assert.equal(isPaseoChat({ ...viaFolder, folder: 7 }), false);
  assert.equal(isPaseoChat(viaFolder), true);

  let all = attachFolder({}, 'a', '/w/notes');
  all = attachFolder(all, 'a', '/w/shop');
  assert.deepEqual(all, { a: ['/w/shop', '/w/notes'] });
  // A folder belongs to one project at a time.
  all = attachFolder(all, 'b', '/w/notes');
  assert.deepEqual(all, { a: ['/w/shop'], b: ['/w/notes'] });
  assert.deepEqual(detachFolder(all, '/w/shop'), { b: ['/w/notes'] });
  assert.deepEqual(parseAttachedFolders(JSON.stringify({ a: ['/x', '/x', 3, ''], b: 'no', c: [] })), { a: ['/x'] });
  assert.deepEqual(parseAttachedFolders('not json'), {});
  assert.deepEqual(parseAttachedFolders(JSON.stringify(['/x'])), {});

  // A chat moved by hand belongs to that project only.
  const moved = moveChat(moveChat({}, 's:3', 'a'), 's:1', 'b');
  assert.deepEqual(moved, { 's:3': 'a', 's:1': 'b' });
  const inA = chatsInProject(chats, ['https://github.com/acme/shop'], ['/w/notes'], {
    chats: moved,
    projectId: 'a'
  });
  assert.deepEqual(inA.map((chat) => chat.key), ['s:2', 's:3']);
  assert.deepEqual(chatsInProject(chats, [], [], { chats: moved, projectId: 'b' }).map((chat) => chat.key), ['s:1']);
  assert.deepEqual(moveChat(moved, 's:1', null), { 's:3': 'a' });
  assert.deepEqual(parseMovedChats(JSON.stringify({ 's:1': 'a', 's:2': 4, 's:3': '' })), { 's:1': 'a' });
  assert.deepEqual(parseMovedChats('[1]'), {});
}

process.stdout.write(
  'Agents checks passed: address parsing, probing, pairing links, bridge messages and requests, attached folders, moved chats, usage and the side panel\n'
);
