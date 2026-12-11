const assert = require('node:assert/strict');
const vm = require('node:vm');
const {
  relayEndpoint,
  paseoEnv,
  seedScript,
  pairingLink,
  freePort,
  withThemePlugin,
  DEVONE_RELAY,
  DEVONE_PASEO_WEB
} = require('./paseo');

// The relay setting is "host:port"; anything else means remote access is off.
assert.equal(relayEndpoint(' relay.example.com:443 '), 'relay.example.com:443');
for (const off of [undefined, '', 'relay.example.com', 'https://relay.example.com:443', 'a b:1']) {
  assert.equal(relayEndpoint(off), '', String(off));
}

const base = { PATH: '/usr/bin', PASEO_HOST: 'elsewhere:1', PASEO_HOME: '/home/other/.paseo' };
const common = { baseEnv: base, home: '/data/paseo', port: 31338, password: 'pw' };
const off = paseoEnv({ ...common, relay: '' });
assert.equal(off.ELECTRON_RUN_AS_NODE, '1');
assert.equal(off.PASEO_HOME, '/data/paseo');
assert.equal(off.PASEO_LISTEN, '127.0.0.1:31338', 'this computer only');
assert.equal(off.PASEO_PASSWORD, 'pw');
assert.equal(off.PASEO_WEB_UI_ENABLED, 'true');
assert.equal(off.PASEO_RELAY_ENABLED, undefined, "Paseo's own relay switch stays usable");
assert.equal(off.PASEO_DICTATION_ENABLED, 'false');
assert.equal(off.PASEO_VOICE_MODE_ENABLED, 'false');
assert.equal(off.PASEO_HOST, undefined, "another Paseo's settings don't leak in");
assert.equal(off.PATH, '/usr/bin');

const on = paseoEnv({ ...common, relay: 'relay.example.com:443' });
assert.equal(on.PASEO_RELAY_ENABLED, 'true');
assert.equal(on.PASEO_RELAY_ENDPOINT, 'relay.example.com:443');
assert.equal(on.PASEO_RELAY_USE_TLS, 'true');
assert.equal(paseoEnv({ ...common, relay: '127.0.0.1:8787' }).PASEO_RELAY_USE_TLS, 'false');

// The parts of the browser's storage the saved-connection script uses.
function asStorage(map) {
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value))
  };
}

// The script that saves the connection inside Paseo's own page.
function page(stored) {
  const storage = new Map(stored ? [['@paseo:daemon-registry', stored]] : []);
  const session = new Map();
  const state = { reloads: 0 };
  const run = (script) =>
    vm.runInNewContext(script, {
      localStorage: asStorage(storage),
      sessionStorage: asStorage(session),
      location: { reload: () => state.reloads++ }
    });
  return { run, state, storage, saved: () => JSON.parse(storage.get('@paseo:daemon-registry')) };
}
const script = seedScript({ serverId: 'srv_1', port: 31338, password: `p'"\\</script>` });
const fresh = page();
fresh.run(script);
assert.equal(fresh.state.reloads, 1);
const [host] = fresh.saved();
assert.equal(host.serverId, 'srv_1');
assert.equal(host.password, `p'"\\</script>`);
assert.deepEqual(host.connections, [
  { id: 'direct:127.0.0.1:31338', type: 'directTcp', endpoint: '127.0.0.1:31338', useTls: false }
]);
assert.equal(host.preferredConnectionId, 'direct:127.0.0.1:31338');
fresh.run(script);
assert.equal(fresh.state.reloads, 1, 'already saved: no reload loop');

// Other computers the person added are kept, and a changed password or port is updated.
const other = { serverId: 'srv_2', password: 'x', connections: [] };
const mine = { serverId: 'srv_1', label: 'Mine', password: 'old', connections: [] };
const existing = page(JSON.stringify([other, mine]));
existing.run(script);
assert.equal(existing.saved().length, 2);
assert.deepEqual(existing.saved()[0], other);
assert.equal(existing.saved()[1].label, 'Mine');
assert.equal(existing.saved()[1].password, `p'"\\</script>`);
assert.equal(existing.state.reloads, 1);
const broken = page('not json');
broken.run(script);
assert.equal(broken.saved().length, 1);

// DevOne's colours: chosen for a new window, followed when DevOne switches light and dark,
// and never forced over a theme the person picked in Paseo.
const settings = (p) => JSON.parse(p.storage.get('@paseo:app-settings'));
const withMode = (mode) => seedScript({ serverId: 'srv_1', port: 31338, password: 'pw', mode });
const themed = page();
themed.run(withMode('dark'));
assert.deepEqual(settings(themed), { theme: 'plugin', pluginThemeId: 'devone/theme/dark' });
assert.equal(themed.state.reloads, 1, 'one reload for connection and colours together');
themed.run(withMode('dark'));
assert.equal(themed.state.reloads, 1);
themed.run(withMode('light'));
assert.equal(settings(themed).pluginThemeId, 'devone/theme/light');
assert.equal(themed.state.reloads, 2);
themed.run(withMode('dark'));
assert.equal(themed.state.reloads, 3, 'switching back works too');
themed.storage.set(
  '@paseo:app-settings',
  JSON.stringify({ theme: 'midnight', pluginThemeId: null, sendBehavior: 'queue' })
);
themed.run(withMode('light'));
assert.equal(settings(themed).theme, 'midnight', "the person's own choice stays");
assert.equal(themed.state.reloads, 3);

// Allowed-parent origin seeding for the embedded bridge.
const parentsOf = (p) => {
  try {
    return JSON.parse(p.storage.get('@paseo:embedded-parents') || '{}');
  } catch {
    return {};
  }
};
const seeded = page();
seeded.run(
  seedScript({
    serverId: 'srv_1',
    port: 31338,
    password: 'pw',
    parentOrigin: 'http://127.0.0.1:31337'
  })
);
assert.deepEqual(parentsOf(seeded).parents, ['http://127.0.0.1:31337'], 'DevOne origin seeded');
// Re-seeding keeps one entry, normalizes case/trailing slash, drops wildcards.
seeded.run(
  seedScript({
    serverId: 'srv_1',
    port: 31338,
    password: 'pw',
    parentOrigin: 'http://127.0.0.1:31337/'
  })
);
assert.deepEqual(parentsOf(seeded).parents, ['http://127.0.0.1:31337']);
// A different DevOne origin is added; nothing untrusted is seeded.
seeded.run(
  seedScript({
    serverId: 'srv_1',
    port: 31338,
    password: 'pw',
    parentOrigin: 'https://devone.example.com'
  })
);
assert.deepEqual(parentsOf(seeded).parents, [
  'http://127.0.0.1:31337',
  'https://devone.example.com'
]);
for (const bad of [
  '*',
  'null',
  'not a url',
  'javascript:alert(1)',
  'ftp://x',
  null,
  undefined,
  ''
]) {
  const p = page();
  p.run(seedScript({ serverId: 'srv_1', port: 31338, password: 'pw', parentOrigin: bad }));
  assert.ok(p.storage.get('@paseo:embedded-parents') == null, `untrusted parent seeded: ${bad}`);
}
// Seeding preserves unrelated storage and other saved connections.
const keep = page(JSON.stringify([{ serverId: 'srv_2', password: 'x', connections: [] }]));
keep.run(
  seedScript({
    serverId: 'srv_1',
    port: 31338,
    password: 'pw',
    parentOrigin: 'http://127.0.0.1:31337'
  })
);
assert.equal(keep.saved().length, 2);
assert.ok(keep.storage.get('@paseo:embedded-parents'));

// The plugin is added to the built-in Paseo's settings without losing anything there.
const config = withThemePlugin(
  { version: 1, daemon: { listen: 'x' }, plugins: { mine: { enabled: true } } },
  '/data/theme'
);
assert.equal(config.pluginsEnabled, true);
assert.deepEqual(config.plugins.devone, {
  source: 'directory',
  path: '/data/theme',
  enabled: true
});
assert.deepEqual(config.plugins.mine, { enabled: true });
assert.deepEqual(
  config.daemon,
  { listen: 'x', relay: { enabled: false, endpoint: DEVONE_RELAY, useTls: true } },
  "relay starts off, and goes to DevOne's relay"
);
assert.deepEqual(config.app, { baseUrl: DEVONE_PASEO_WEB }, "pairing links open DevOne's page");
// The Mobile switch's choice is kept; an old Paseo relay address is replaced.
assert.deepEqual(
  withThemePlugin(
    { daemon: { relay: { enabled: true, endpoint: 'relay.paseo.sh:443', useTls: true } } },
    '/t'
  ).daemon.relay,
  { enabled: true, endpoint: DEVONE_RELAY, useTls: true }
);
assert.equal(withThemePlugin({}, '/t').version, 1);
assert.equal(
  withThemePlugin({ daemon: { relay: { enabled: true } } }, '/t').daemon.relay.enabled,
  true,
  'relay turned on in Paseo stays on'
);

assert.equal(
  pairingLink('{"url":"https://app.paseo.sh/#offer=eyJ2Ijoy-_9"}\n'),
  'https://app.paseo.sh/#offer=eyJ2Ijoy-_9'
);
assert.equal(pairingLink('Error: relay is off'), '');

(async () => {
  const net = require('node:net');
  const busy = net.createServer().listen(0, '127.0.0.1');
  await new Promise((resolve) => busy.once('listening', resolve));
  const taken = busy.address().port;
  const port = await freePort(taken);
  assert.ok(port > taken, 'skips a port that is in use');
  busy.close();
  process.stdout.write(
    'Desktop agents checks passed: settings, environment, saved connection and ports\n'
  );
})();
