// The agents built into DevOne Desktop: Paseo, built from paseo/ into paseo-runtime/, run
// on the app's own engine, listening on this computer only. See docs/desktop.md.
const { execFile, spawn } = require('node:child_process');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');

const DEFAULT_PORT = 31338;
const START_TIMEOUT_MS = 45_000;

// DevOne's own relay and Paseo web page (deploy/cloudflare). The built-in Paseo connects through
// them instead of Paseo's public relay, and its pairing links open DevOne's page. Paseo's Mobile
// switch still turns relay on and off; a "relay" in config.json overrides the address.
const DEVONE_RELAY = 'relay.dev-one.site:443';
const DEVONE_PASEO_WEB = 'https://paseo.dev-one.site';

/** The "relay" setting as "host:port", or '' when remote access is off. */
function relayEndpoint(value) {
  const typed = typeof value === 'string' ? value.trim() : '';
  return /^[A-Za-z0-9.-]+:\d{1,5}$/.test(typed) ? typed : '';
}

function paseoEnv({ baseEnv, home, port, password, relay }) {
  // A Paseo the person set up themselves must not change how this one runs.
  const env = Object.fromEntries(
    Object.entries(baseEnv).filter(([name]) => !name.startsWith('PASEO_'))
  );
  Object.assign(env, {
    ELECTRON_RUN_AS_NODE: '1',
    PASEO_HOME: home,
    PASEO_LISTEN: `127.0.0.1:${port}`,
    PASEO_PASSWORD: password,
    PASEO_WEB_UI_ENABLED: 'true',
    // Voice would download speech models.
    PASEO_DICTATION_ENABLED: 'false',
    PASEO_VOICE_MODE_ENABLED: 'false'
  });
  // Without a "relay" setting, relay stays Paseo's own choice (off until turned on in its
  // Mobile settings). Setting PASEO_RELAY_ENABLED would lock that switch.
  if (relay) {
    env.PASEO_RELAY_ENABLED = 'true';
    env.PASEO_RELAY_ENDPOINT = relay;
    env.PASEO_RELAY_USE_TLS = relay.endsWith(':443') ? 'true' : 'false';
  }
  return env;
}

// Runs inside Paseo's page. Saves this computer, with its password, the way Paseo stores
// its connections, keeping any other computers. Relies on Paseo's storage format: check it
// when taking a new Paseo release or changing its storage.
function saveConnection({ serverId, endpoint, password, mode, parentOrigin }) {
  // The embedded-bridge allowed-parent list: only this DevOne origin may frame us and talk.
  if (parentOrigin) {
    // Serialized origin `scheme://host[:port]`, http(s) only; no `*`, no `null`.
    const match = /^(https?):\/\/([a-z0-9.-]+|\[[a-f0-9:]+\])(:\d{1,5})?$/i.exec(
      String(parentOrigin).trim()
    );
    const origin = match
      ? `${match[1].toLowerCase()}://${match[2].toLowerCase()}${match[3] || ''}`
      : null;
    if (origin && origin !== '*' && origin !== 'null') {
      const key = '@paseo:embedded-parents';
      let parents = [];
      try {
        const stored = JSON.parse(localStorage.getItem(key) || '{}');
        if (Array.isArray(stored.parents)) parents = stored.parents;
      } catch {}
      parents = parents.filter((value) => value !== origin && value !== '*');
      parents.push(origin);
      localStorage.setItem(key, JSON.stringify({ parents }));
    }
  }
  // DevOne's colours, unless the person chose another theme in Paseo.
  let recolored = false;
  if (mode) {
    const settingsKey = '@paseo:app-settings';
    let settings = {};
    try {
      settings = JSON.parse(localStorage.getItem(settingsKey)) || {};
    } catch {}
    const wanted = 'devone/theme/' + mode;
    const ours =
      !settings.theme ||
      settings.theme === 'auto' ||
      (settings.theme === 'plugin' && String(settings.pluginThemeId).startsWith('devone/theme/'));
    if (ours && (settings.theme !== 'plugin' || settings.pluginThemeId !== wanted)) {
      localStorage.setItem(
        settingsKey,
        JSON.stringify({ ...settings, theme: 'plugin', pluginThemeId: wanted })
      );
      recolored = true;
    }
  }
  const key = '@paseo:daemon-registry';
  let hosts = [];
  try {
    const stored = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(stored)) hosts = stored;
  } catch {}
  const id = 'direct:' + endpoint;
  const index = hosts.findIndex((host) => host && host.serverId === serverId);
  const old = hosts[index];
  const connected =
    old && old.password === password && (old.connections || []).some((c) => c.id === id);
  // Save a connection at most once per window, whatever Paseo does with the entry.
  if (connected || sessionStorage.getItem('devone:saved') === id + password) {
    if (recolored) location.reload();
    return;
  }
  sessionStorage.setItem('devone:saved', id + password);
  const now = new Date().toISOString();
  const entry = {
    serverId,
    label: (old && old.label) || 'This computer',
    password,
    appearance: (old && old.appearance) || { color: 'none', badgeDisplay: null },
    lifecycle: (old && old.lifecycle) || {},
    connections: [
      { id, type: 'directTcp', endpoint, useTls: false },
      ...((old && old.connections) || []).filter((c) => c.type !== 'directTcp')
    ],
    preferredConnectionId: id,
    createdAt: (old && old.createdAt) || now,
    updatedAt: now
  };
  if (index < 0) hosts.push(entry);
  else hosts[index] = entry;
  localStorage.setItem(key, JSON.stringify(hosts));
  location.reload();
}

function seedScript({ serverId, port, password, mode, parentOrigin }) {
  const data = JSON.stringify({
    serverId,
    endpoint: `127.0.0.1:${port}`,
    password,
    mode,
    parentOrigin: parentOrigin ?? null
  });
  return `(${saveConnection})(${data})`;
}

/** Paseo's config.json with DevOne's theme plugin switched on and DevOne's relay. */
function withThemePlugin(config, pluginDir) {
  const relay = config.daemon?.relay ?? {};
  return {
    version: 1,
    ...config,
    daemon: {
      ...config.daemon,
      relay: {
        ...relay,
        // Paseo treats a missing value as "on"; start with relay off until the person enables it.
        enabled: relay.enabled ?? false,
        endpoint: DEVONE_RELAY,
        useTls: DEVONE_RELAY.endsWith(':443')
      }
    },
    app: { ...config.app, baseUrl: DEVONE_PASEO_WEB },
    pluginsEnabled: true,
    plugins: {
      ...config.plugins,
      devone: { source: 'directory', path: pluginDir, enabled: true }
    }
  };
}

// Copied beside Paseo's data, because the app's own folder can be read-only.
function installTheme(home) {
  const target = path.join(home, 'devone-theme');
  fs.cpSync(path.join(__dirname, 'theme-plugin'), target, { recursive: true });
  const file = path.join(home, 'config.json');
  const config = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  fs.writeFileSync(file, JSON.stringify(withThemePlugin(config, target), null, 2), { mode: 0o600 });
}

function pairingLink(output) {
  return /https?:\/\/[^\s"]+#offer=[A-Za-z0-9_-]+/.exec(output)?.[0] ?? '';
}

function freePort(from) {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', (error) => {
      if (from >= 65535) reject(error);
      else resolve(freePort(from + 1));
    });
    probe.listen(from, '127.0.0.1', () => probe.close(() => resolve(from)));
  });
}

// Apps started from a menu don't get the shell's PATH, where claude, codex and friends live.
function shellPath(env) {
  if (process.platform === 'win32') return Promise.resolve(env.PATH);
  const mark = '__DEVONE_PATH__';
  return new Promise((resolve) => {
    execFile(
      env.SHELL || '/bin/sh',
      ['-ilc', `printf '${mark}%s${mark}' "$PATH"`],
      { env, timeout: 8000 },
      (_error, stdout) => resolve(String(stdout).split(mark)[1] || env.PATH)
    );
  });
}

/** Starts the built-in Paseo and resolves once it answers. */
async function startPaseo({ dataDir, relay, password, log }) {
  const cli = path.join(__dirname, 'paseo-runtime/node_modules/@getpaseo/cli/bin/paseo');
  if (!fs.existsSync(cli)) throw new Error('Paseo is not part of this build');
  const home = path.join(dataDir, 'paseo');
  fs.mkdirSync(home, { recursive: true, mode: 0o700 });
  const baseEnv = { ...process.env, PATH: await shellPath(process.env) };

  let env = paseoEnv({ baseEnv, home, port: DEFAULT_PORT, password, relay });
  const command = (args) =>
    new Promise((resolve, reject) => {
      execFile(process.execPath, [cli, ...args], { env, timeout: 20_000 }, (error, stdout) =>
        error ? reject(error) : resolve(stdout)
      );
    });

  // One left running by a DevOne that crashed would still hold the folder.
  await command(['daemon', 'stop', '--home', home]).catch(() => {});
  try {
    installTheme(home);
  } catch (error) {
    log(`Could not add DevOne's colours: ${error.message}`);
  }
  const port = await freePort(DEFAULT_PORT);
  env = paseoEnv({ baseEnv, home, port, password, relay });

  const child = spawn(process.execPath, [cli, 'daemon', 'run'], {
    env,
    stdio: ['ignore', 'ignore', 'pipe']
  });
  let failure = '';
  child.stderr.on('data', (chunk) => (failure = (failure + chunk).slice(-2000)));
  let exited = false;
  child.once('exit', (code) => {
    exited = true;
    log(`stopped with code ${code}. Details are in ${path.join(home, 'daemon.log')}`);
  });
  child.once('error', (error) => {
    exited = true;
    failure = error.message;
  });

  const stop = async () => {
    if (exited) return;
    // Paseo's own stop also ends its terminals; the signal is the fallback.
    await command(['daemon', 'stop', '--home', home]).catch((error) => log(error.message));
    if (!exited) child.kill();
  };

  const origin = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + START_TIMEOUT_MS;
  for (;;) {
    if (exited) throw new Error(`Paseo did not start. ${failure}`.trim());
    const response = await fetch(`${origin}/api/health`, {
      signal: AbortSignal.timeout(2000)
    }).catch(() => null);
    if (response?.ok) break;
    if (Date.now() > deadline) {
      await stop();
      throw new Error('Paseo did not answer in time');
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  return {
    origin,
    port,
    password,
    relay,
    /** Where relay connects when on: the config.json override, else DevOne's relay. */
    relayEndpoint: relay || DEVONE_RELAY,
    serverId: fs.readFileSync(path.join(home, 'server-id'), 'utf8').trim(),
    pairingLink: async () =>
      pairingLink(await command(['daemon', 'pair', '--relay', '--json', '--home', home])),
    stop
  };
}

module.exports = {
  relayEndpoint,
  DEVONE_RELAY,
  DEVONE_PASEO_WEB,
  paseoEnv,
  seedScript,
  pairingLink,
  freePort,
  withThemePlugin,
  startPaseo
};
