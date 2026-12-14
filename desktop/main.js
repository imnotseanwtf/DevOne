// DevOne desktop: DevOne as a local application. The app runs its own Next.js
// server on 127.0.0.1 and, unless config.json names another database, its own
// PostgreSQL (database.js) with the data in the app's user data folder. Demo
// mode is always off.
//
// DEVONE_URL or "url" in config.json loads another DevOne instead; `bun desktop:dev`
// uses this against `bun dev` on localhost:3000.
//
// Settings live in config.json in the app's user data folder; see docs/desktop.md.
// File > Connection… changes the server or local database. A database URL is
// kept sealed like the other secrets.
const {
  app,
  BrowserWindow,
  WebContentsView,
  clipboard,
  dialog,
  ipcMain,
  Menu,
  nativeTheme,
  safeStorage,
  session,
  shell,
  utilityProcess,
  webFrameMain
} = require('electron');
const { spawnSync } = require('node:child_process');
const QRCode = require('qrcode');
const crypto = require('node:crypto');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { serverOrigin, partitionFor, probeServer } = require('./server-url');
const { startSignIn } = require('./sign-in');
const { migrate, startDatabase, testConnection } = require('./database');
const { relayEndpoint, seedScript, startPaseo } = require('./paseo');
const { startUpdater } = require('./updater');
const editors = require('./editors');

const DEFAULT_PORT = 31337;
// DevOne's shared sign-in for the built-in server: a public (PKCE) OAuth application in Clerk with
// the redirect URI http://127.0.0.1:31337/api/auth/clerk/callback. The client ID is not a secret.
const CLERK_ISSUER = 'https://clerk.dev-one.site';
const CLERK_CLIENT_ID = 'XZ4HujlbALyO9EmT';
const SESSION_COOKIE = 'devone_session';
// Tells the DevOne page where the built-in Paseo is (src/app/agents/page.tsx).
const AGENTS_COOKIE = 'devone_agents_local';
// A page asks for the Remote access dialog by opening this address.
const REMOTE_ACCESS_URL = 'devone-desktop:remote-access';
const ui = (name) => path.join(__dirname, 'ui', name + '.html');

let serverProcess = null;
let database = null;
let quitting = false;
// Set while the agents and database are shutting down; another quit must wait for that.
let stoppingServices = null;
// In-app updates (updater.js); only in the installed app.
let updater = null;
let choosingDatabase = false;

// The boot screen (ui/splash.html) shows what the app is really doing. Stages are
// kept so a screen that loads after the first one still gets them all.
const splashStages = [];
// The DevOne windows. They share one server, sign-in and set of agents.
const appWindows = new Set();
// Each window's sign-in state (connectWindow).
const connections = new WeakMap();
// Opens another window; set once the app has a server to show.
let openWindow = null;

/** The focused DevOne window, else the newest one. */
function currentWindow() {
  const focused = BrowserWindow.getFocusedWindow();
  return appWindows.has(focused) ? focused : ([...appWindows].at(-1) ?? null);
}

/** The DevOne window showing these web contents, if any. */
function windowOf(contents) {
  return [...appWindows].find((win) => pageContents(win) === contents) ?? null;
}

function stage(id, label) {
  const message = { id, label, at: Date.now() };
  splashStages.push(message);
  for (const win of appWindows) {
    if (displaying(win, 'splash')) pageContents(win).send('splash:stage', message);
  }
}

function displaying(win, name) {
  return Boolean(
    win && !win.isDestroyed() && pageContents(win).getURL() === pathToFileURL(ui(name)).href
  );
}

function fromPage(event, win, name) {
  return Boolean(
    win &&
    !win.isDestroyed() &&
    event.sender === pageContents(win) &&
    event.senderFrame &&
    !event.senderFrame.parent &&
    event.senderFrame.url === pathToFileURL(ui(name)).href
  );
}

ipcMain.handle('splash:stages', (event) =>
  fromPage(event, windowOf(event.sender), 'splash') ? splashStages : []
);

// Window background before the page paints, so there is no white flash.
const windowBackground = () => (nativeTheme.shouldUseDarkColors ? '#0a0a0b' : '#f4f4f5');

// DevOne draws the top of the window itself; only the minimize, maximize and close buttons are
// the system's, laid over the page's top right corner. macOS keeps its own title bar.
const OWN_TITLE_BAR = process.platform === 'win32';
const windowButtons = (dark) => ({
  color: '#00000000',
  symbolColor: dark ? '#ededee' : '#18181b',
  height: 40
});

function configPath() {
  return path.join(app.getPath('userData'), 'config.json');
}

// Everything the database and server print goes to devone.log in the data
// folder (rewritten on each launch), since a packaged app has no console.
function logPath() {
  return path.join(app.getPath('userData'), 'devone.log');
}

let logStream = null;
function log(message) {
  if (!logStream) {
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    logStream = fs.createWriteStream(logPath(), { flags: 'w' });
  }
  const line = `${new Date().toISOString()} ${String(message).trimEnd()}\n`;
  logStream.write(line);
  if (!app.isPackaged) process.stdout.write(line);
}

function readConfig() {
  const file = configPath();
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const template = {
      url: '',
      databaseUrl: '',
      setupDone: false,
      port: DEFAULT_PORT,
      relay: '',
      env: {}
    };
    fs.writeFileSync(file, JSON.stringify(template, null, 2));
    return template;
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

// Random secrets the app creates once: DEVONE_ENCRYPTION_KEY, which protects stored
// provider tokens and SSH credentials, and the local database's password. They're
// kept with the OS keychain-backed safeStorage, never in the database or in
// config.json. Linux without a keyring (no gnome-keyring or KWallet) has no
// safeStorage, so they fall back to files only the user can read.
function sealedPaths(name) {
  const dir = app.getPath('userData');
  return { sealed: path.join(dir, `${name}.bin`), plain: path.join(dir, `${name}.txt`) };
}

function readSealed(name) {
  const { sealed, plain } = sealedPaths(name);
  if (fs.existsSync(sealed)) return safeStorage.decryptString(fs.readFileSync(sealed));
  if (fs.existsSync(plain)) return fs.readFileSync(plain, 'utf8').trim();
  return null;
}

function writeSealed(name, value) {
  const { sealed, plain } = sealedPaths(name);
  fs.mkdirSync(path.dirname(sealed), { recursive: true });
  removeSealed(name);
  if (safeStorage.isEncryptionAvailable()) {
    fs.writeFileSync(sealed, safeStorage.encryptString(value), { mode: 0o600 });
  } else {
    fs.writeFileSync(plain, value, { mode: 0o600 });
  }
}

function removeSealed(name) {
  const { sealed, plain } = sealedPaths(name);
  fs.rmSync(sealed, { force: true });
  fs.rmSync(plain, { force: true });
}

function secret(name) {
  const existing = readSealed(name);
  if (existing) return existing;
  const value = crypto.randomBytes(32).toString('base64');
  writeSealed(name, value);
  return value;
}

// The PostgreSQL the app should use instead of its built-in one: the URL saved
// from the app's settings, else "databaseUrl" in config.json, else none.
function customDatabaseUrl(config = readConfig()) {
  return readSealed('database-url') || config.databaseUrl || '';
}

// A new install asks where to keep its data before starting anything. An install
// that already has a built-in database, or a database URL, has chosen.
function needsDatabaseChoice(config) {
  if (config.setupDone || customDatabaseUrl(config)) return false;
  return !fs.existsSync(path.join(app.getPath('userData'), 'postgres', 'PG_VERSION'));
}

function maskUrl(databaseUrl) {
  try {
    const url = new URL(databaseUrl);
    if (url.password) url.password = '****';
    return url.toString();
  } catch {
    return '';
  }
}

function waitForPort(port, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const socket = net.connect(port, '127.0.0.1');
      socket.once('connect', () => {
        socket.end();
        resolve();
      });
      socket.once('error', () => {
        socket.destroy();
        if (Date.now() > deadline) reject(new Error(`DevOne server did not start on port ${port}`));
        else setTimeout(attempt, 250);
      });
    };
    attempt();
  });
}

async function startLocalServer(config) {
  const port = Number(config.port) || DEFAULT_PORT;
  const origin = `http://127.0.0.1:${port}`;
  const serverDir = app.isPackaged
    ? path.join(process.resourcesPath, 'server')
    : path.join(__dirname, 'server');

  let databaseUrl = customDatabaseUrl(config);
  // The built-in database is this person's alone; a PostgreSQL they connect may be shared.
  const singleOwner = !databaseUrl;
  stage('database', databaseUrl ? 'Connecting to database' : 'Starting database');
  if (!databaseUrl) {
    database = await startDatabase({
      dataDir: app.getPath('userData'),
      secret,
      log: (message) => log(`[postgres] ${message}`)
    });
    databaseUrl = database.url;
  }
  stage('migrate');
  await migrate(databaseUrl, path.join(serverDir, 'prisma', 'migrations'));
  stage('server');

  serverProcess = utilityProcess.fork(path.join(serverDir, 'server.js'), [], {
    cwd: serverDir,
    stdio: 'pipe',
    env: {
      // DevOne's own sign-in. A public client, so the app carries no secret. Set these in
      // config.json "env" to use another Clerk instance instead.
      ...(CLERK_CLIENT_ID
        ? { DEVONE_CLERK_ISSUER: CLERK_ISSUER, DEVONE_CLERK_CLIENT_ID: CLERK_CLIENT_ID }
        : {}),
      ...process.env,
      ...config.env,
      NODE_ENV: 'production',
      NEXT_TELEMETRY_DISABLED: '1',
      PORT: String(port),
      HOSTNAME: '127.0.0.1',
      DEVONE_APP_URL: origin,
      DATABASE_URL: databaseUrl,
      DEVONE_ENCRYPTION_KEY: secret('encryption-key'),
      // A local, single-owner app: the first person to sign in becomes its
      // administrator, and it's never the public demo.
      DEVONE_ALLOW_BOOTSTRAP: 'true',
      // Lets the owner of a database from before Clerk sign in with Clerk (clerk-service.ts).
      ...(singleOwner ? { DEVONE_SINGLE_OWNER: 'true' } : {}),
      DEVONE_DEMO_MODE: 'false',
      DEVONE_LANDING_PAGE: 'false'
    }
  });
  serverProcess.stdout?.on('data', (chunk) => log(`[server] ${chunk}`));
  serverProcess.stderr?.on('data', (chunk) => log(`[server] ${chunk}`));
  serverProcess.once('exit', (code) => {
    serverProcess = null;
    if (code !== 0 && !quitting) {
      quitting = true;
      dialog.showErrorBox(
        'DevOne server stopped',
        `The server exited with code ${code}. Details are in ${logPath()}`
      );
      app.quit();
    }
  });

  await waitForPort(port);
  stage('open');
  return origin;
}

const appPages = new WeakMap();

function pageContents(win) {
  return appPages.get(win) ?? win.webContents;
}

// Keep the controls in a local document. The workspace gets its own sandboxed view.
function installLinuxTitleBar(win, webPreferences) {
  const page = new WebContentsView({ webPreferences });
  appPages.set(win, page.webContents);
  win.contentView.addChildView(page);
  const layout = () => {
    const [width, height] = win.getContentSize();
    page.setBounds({ x: 0, y: 32, width, height: Math.max(0, height - 32) });
  };
  layout();
  win.on('resize', layout);
  win.on('focus', () => page.webContents.focus());
  win.once('closed', () => {
    if (!page.webContents.isDestroyed()) page.webContents.close();
  });
  const controls = win.webContents;
  controls.setWindowOpenHandler(() => ({ action: 'deny' }));
  controls.on('will-navigate', (event, url) => {
    event.preventDefault();
    const titlebar = pathToFileURL(ui('titlebar')).href;
    if (controls.getURL() !== titlebar) return;
    if (url === `${titlebar}?close`) win.close();
    if (url === `${titlebar}?minimize`) win.minimize();
    if (url === `${titlebar}?fullscreen`) win.setFullScreen(!win.isFullScreen());
  });
  void controls.loadFile(ui('titlebar'));
}

function createWindow(partition) {
  const linux = process.platform === 'linux';
  const webPreferences = {
    preload: path.join(__dirname, 'splash-preload.js'),
    partition,
    contextIsolation: true,
    sandbox: true,
    nodeIntegration: false
  };
  // Offset from the window in front, so a new one doesn't hide it exactly.
  const previous = currentWindow();
  const [x, y] = previous && !previous.isMaximized() ? previous.getPosition() : [];
  const win = new BrowserWindow({
    ...(x !== undefined && { x: x + 32, y: y + 32 }),
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    show: false,
    frame: !linux,
    autoHideMenuBar: true,
    ...(OWN_TITLE_BAR && {
      titleBarStyle: 'hidden',
      titleBarOverlay: windowButtons(nativeTheme.shouldUseDarkColors)
    }),
    // The window and taskbar icon on Windows and Linux (macOS uses the app bundle's).
    icon: path.join(__dirname, 'icon.png'),
    backgroundColor: windowBackground(),
    webPreferences: linux
      ? { sandbox: true, contextIsolation: true, nodeIntegration: false }
      : webPreferences
  });
  if (linux) installLinuxTitleBar(win, webPreferences);
  win.once('ready-to-show', () => win.show());
  void pageContents(win)
    .loadFile(ui('splash'))
    .catch(() => {});
  appWindows.add(win);
  forwardCloseTab(pageContents(win));
  // Closing the last window quits (except on macOS), so it asks first, like Quit.
  win.on('close', (event) => {
    if (quitting || process.platform === 'darwin' || appWindows.size > 1) return;
    event.preventDefault();
    app.quit();
  });
  win.once('closed', () => {
    appWindows.delete(win);
    if (signInAttempt?.win === win) cancelSignIn();
  });
  return win;
}

// Paseo runs in a frame, so it uses its browser shortcuts, where closing a tab is Alt+Shift+W.
// Ctrl+W (Cmd+W on macOS) is passed to it as that, to close the terminal or session.
const CLOSE_TAB_SCRIPT = `(document.activeElement ?? document.body).dispatchEvent(
  new KeyboardEvent('keydown', {
    key: 'W', code: 'KeyW', altKey: true, shiftKey: true, bubbles: true, cancelable: true
  })
)`;

function forwardCloseTab(contents) {
  contents.on('before-input-event', (event, input) => {
    const mac = process.platform === 'darwin';
    if (
      input.type !== 'keyDown' ||
      input.code !== 'KeyW' ||
      !(mac ? input.meta : input.control) ||
      (mac ? input.control : input.meta) ||
      input.alt ||
      input.shift
    )
      return;
    const frame = contents.focusedFrame;
    if (!frame?.parent) return;
    event.preventDefault();
    if (input.isAutoRepeat) return;
    void frame.executeJavaScript(CLOSE_TAB_SCRIPT).catch((error) => log(`[agents] ${error}`));
  });
}

function parseUrl(address) {
  try {
    return new URL(address);
  } catch {
    return null;
  }
}

function openExternal(address) {
  const url = parseUrl(address);
  if (
    url &&
    ['https:', 'http:', 'mailto:', 'vscode:'].includes(url.protocol) &&
    !url.username &&
    !url.password
  ) {
    return shell.openExternal(url.href);
  }
}

// The built-in Paseo. DevOne still starts when it can't.
let agents = null;
let agentsStarting = null;

function startAgents(config) {
  const logAgents = (message) => log(`[agents] ${message}`);
  agentsStarting = Promise.resolve()
    .then(() =>
      startPaseo({
        dataDir: app.getPath('userData'),
        relay: relayEndpoint(config.relay),
        password: secret('paseo-password'),
        log: logAgents
      })
    )
    .then((running) => {
      agents = running;
      logAgents(`listening on ${running.origin}`);
      return running;
    })
    .catch((error) => {
      logAgents(error.message);
      return null;
    });
}

const watched = new WeakSet();

/** Points the DevOne page in this window at the built-in Paseo and signs its frame in. */
async function shareAgents(win, origin) {
  const running = await agentsStarting;
  if (win.isDestroyed()) return;
  const { cookies } = pageContents(win).session;
  if (!running) return cookies.remove(origin, AGENTS_COOKIE);
  await cookies.set({
    url: origin,
    name: AGENTS_COOKIE,
    value: encodeURIComponent(running.origin),
    httpOnly: true,
    sameSite: 'lax',
    secure: origin.startsWith('https:')
  });
  if (watched.has(win)) return;
  watched.add(win);
  pageContents(win).on('did-frame-finish-load', (_event, isMainFrame, processId, routingId) => {
    if (isMainFrame || !agents) return;
    const frame = webFrameMain.fromId(processId, routingId);
    // The password only goes into our own Paseo's page, shown by our DevOne.
    if (
      !frame ||
      parseUrl(frame.url)?.origin !== agents.origin ||
      parseUrl(pageContents(win).getURL())?.origin !== origin
    )
      return;
    const signIn = async () => {
      const dark = await pageContents(win).executeJavaScript(
        "document.documentElement.classList.contains('dark')"
      );
      // The frame reloads on a light/dark change, so the window buttons follow here too.
      if (OWN_TITLE_BAR) win.setTitleBarOverlay(windowButtons(dark));
      await frame.executeJavaScript(
        seedScript({ ...agents, mode: dark ? 'dark' : 'light', parentOrigin: origin })
      );
    };
    void signIn().catch((error) => log(`[agents] ${error}`));
  });
}

async function showRemoteAccess() {
  const options = { type: 'info', title: 'Remote access', message: 'Remote access' };
  const show = (more) => {
    const parent = currentWindow() ?? undefined;
    const all = { ...options, ...more };
    return parent ? dialog.showMessageBox(parent, all) : dialog.showMessageBox(all);
  };
  if (!agents) {
    return show({ detail: `Agents aren’t running. Details are in ${logPath()}` });
  }
  // Without DevOne's "relay" setting, Paseo's Mobile switch turns relay on (to DevOne's relay).
  let link = '';
  try {
    link = await agents.pairingLink();
  } catch (error) {
    log(`[agents] ${error}`);
  }
  if (!link && !agents.relay) {
    return show({
      detail: `Remote access is off. Turn on relay under Settings, Mobile in the Agents page, or add "relay": "relay.example.com:443" to ${configPath()} and restart DevOne.`
    });
  }
  if (!link) return show({ detail: `Could not make a pairing link. Details are in ${logPath()}` });
  remoteAccess = { link, password: agents.password, relay: agents.relayEndpoint };
  openRemoteWindow();
}

// The Remote access window: the pairing link as a QR code for Paseo's phone app, and buttons
// that copy the link and password. Its page talks through remote-preload.js.
let remoteAccess = null;
let remoteWindow = null;

function openRemoteWindow() {
  if (remoteWindow && !remoteWindow.isDestroyed()) {
    remoteWindow.focus();
    return;
  }
  remoteWindow = new BrowserWindow({
    width: 440,
    height: 780,
    resizable: false,
    title: 'Remote access',
    autoHideMenuBar: true,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0a0a0b' : '#f4f4f5',
    icon: path.join(__dirname, 'icon.png'),
    parent: currentWindow() ?? undefined,
    webPreferences: {
      preload: path.join(__dirname, 'remote-preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false
    }
  });
  remoteWindow.removeMenu();
  remoteWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  remoteWindow.webContents.on('will-navigate', (event) => event.preventDefault());
  remoteWindow.once('closed', () => {
    remoteWindow = null;
  });
  void remoteWindow.loadFile(ui('remote')).catch(() => {});
}

ipcMain.handle('remote:get', async (event) => {
  if (!fromPage(event, remoteWindow, 'remote') || !remoteAccess) return null;
  // Whole pixels per module, about 300px across, so the code stays sharp and scannable.
  const modules = QRCode.create(remoteAccess.link).modules.size + 2;
  const scale = Math.max(2, Math.floor(300 / modules));
  const qr = await QRCode.toDataURL(remoteAccess.link, { margin: 1, scale });
  return { qr, relay: remoteAccess.relay, password: remoteAccess.password };
});

ipcMain.handle('remote:copy', (event, what) => {
  if (!fromPage(event, remoteWindow, 'remote') || !remoteAccess) return false;
  if (what === 'link') return copyText(remoteAccess.link);
  if (what === 'password') return copyText(remoteAccess.password);
  return false;
});

// On Wayland, Electron's clipboard only takes text while one of its windows has focus, and a
// closing dialog leaves none focused; wl-copy has no such limit.
function copyText(text) {
  if (process.platform === 'linux' && process.env.WAYLAND_DISPLAY) {
    const result = spawnSync('wl-copy', {
      input: text,
      timeout: 3000,
      // wl-copy leaves a child serving the clipboard; don't wait on its output.
      stdio: ['pipe', 'ignore', 'ignore']
    });
    if (!result.error && result.status === 0) return true;
  }
  clipboard.writeText(text);
  return clipboard.readText() === text;
}

let signInAttempt = null;

function cancelSignIn() {
  const current = signInAttempt;
  signInAttempt = null;
  current?.controller.abort();
  current?.cancel();
  sendConnectionState();
}

function connectionState(win) {
  const current = connections.get(win);
  if (!current) return null;
  return {
    server: current.display,
    local: current.local,
    error: current.error,
    ready: current.ready,
    checking: current.checking,
    waiting: Boolean(signInAttempt),
    signInUrl: signInAttempt?.url ?? null,
    canChange: !process.env.DEVONE_URL
  };
}

function sendConnectionState() {
  for (const win of appWindows) {
    if (displaying(win, 'connect')) {
      pageContents(win).send('connection:state', connectionState(win));
    }
  }
}

function showConnection(win, connection, error = '') {
  if (win.isDestroyed() || connections.get(win) !== connection) return;
  connection.error = error;
  if (displaying(win, 'connect')) sendConnectionState();
  else
    void pageContents(win)
      .loadFile(ui('connect'))
      .catch(() => {});
}

async function hasSession(win, origin) {
  const cookies = await pageContents(win).session.cookies.get({
    url: origin,
    name: SESSION_COOKIE
  });
  return cookies.some((cookie) => cookie.httpOnly && cookie.path === '/');
}

async function openRemote(win, connection) {
  if (!connection.origin) {
    showConnection(win, connection, connection.invalid);
    return;
  }
  if (connection.checking) return;
  connection.checking = true;
  connection.error = '';
  sendConnectionState();
  try {
    await probeServer(connection.origin);
    if (win.isDestroyed() || connections.get(win) !== connection) return;
    await shareAgents(win, connection.origin).catch((error) => log(`[agents] ${error}`));
    if (win.isDestroyed() || connections.get(win) !== connection) return;
    connection.ready = true;
    if (await hasSession(win, connection.origin))
      await pageContents(win).loadURL(connection.origin);
    else showConnection(win, connection);
  } catch (error) {
    // ERR_ABORTED is normal when the navigation guard sends an expired session to connect.html.
    if (
      !win.isDestroyed() &&
      connections.get(win) === connection &&
      error.code !== 'ERR_ABORTED' &&
      error.errno !== -3
    ) {
      connection.ready = false;
      showConnection(win, connection, error.message);
    }
  } finally {
    connection.checking = false;
    sendConnectionState();
  }
}

function protectRemotePermissions(session, origin) {
  const permissions = new Set([
    'clipboard-read',
    'clipboard-sanitized-write',
    'fullscreen',
    'local-network',
    'local-network-access',
    'loopback-network'
  ]);
  const isTrustedFrame = (contents, address, isMainFrame) => {
    if (!contents || contents.isDestroyed() || parseUrl(contents.getURL())?.origin !== origin)
      return false;
    const url = parseUrl(address);
    return (
      url &&
      (url.origin === origin ||
        (!isMainFrame &&
          ['http:', 'https:'].includes(url.protocol) &&
          ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))
    );
  };
  session.setPermissionRequestHandler((contents, permission, callback, details) => {
    const allowed =
      isTrustedFrame(contents, details.requestingUrl, details.isMainFrame) &&
      (permissions.has(permission) ||
        (permission === 'media' &&
          details.mediaTypes?.length === 1 &&
          details.mediaTypes[0] === 'audio'));
    callback(Boolean(allowed));
  });
  session.setPermissionCheckHandler((contents, permission, requestingOrigin, details) =>
    Boolean(
      isTrustedFrame(contents, requestingOrigin, details.isMainFrame) &&
      (permissions.has(permission) || (permission === 'media' && details.mediaType === 'audio'))
    )
  );
}

function protectRemoteNavigation(win, connection, primary = true) {
  const contents = pageContents(win);
  const { origin } = connection;
  function classify(address) {
    const url = parseUrl(address);
    if (!origin || url?.origin !== origin) {
      void openExternal(address)?.catch(() => {});
      return false;
    }
    if (url.pathname.startsWith('/api/auth/')) {
      void openExternal(origin + '/account')?.catch(() => {});
      return false;
    }
    if (url.pathname === '/login' || url.pathname.startsWith('/login/')) {
      if (primary) showConnection(win, connection);
      else win.close();
      return false;
    }
    return true;
  }
  contents.setWindowOpenHandler(({ url }) => {
    if (url === REMOTE_ACCESS_URL) {
      void showRemoteAccess();
      return { action: 'deny' };
    }
    return { action: classify(url) ? 'allow' : 'deny' };
  });
  contents.on('did-create-window', (child) => protectRemoteNavigation(child, connection, false));
  contents.on('will-navigate', (event, address) => {
    if (!classify(event.url ?? address)) event.preventDefault();
  });
  contents.on('will-redirect', (event, address, _inPlace, mainFrame) => {
    if ((event.isMainFrame ?? mainFrame) && !classify(event.url ?? address)) event.preventDefault();
  });
  const afterNavigation = (address) => {
    if (parseUrl(address)?.origin === origin) classify(address);
  };
  contents.on('did-navigate', (_event, address) => afterNavigation(address));
  contents.on('did-navigate-in-page', (_event, address, mainFrame) => {
    if (mainFrame) afterNavigation(address);
  });
  contents.on('did-fail-load', (_event, errorCode, _description, address, mainFrame) => {
    if (primary && mainFrame && errorCode !== -3 && parseUrl(address)?.origin === origin) {
      connection.ready = false;
      showConnection(
        win,
        connection,
        'Could not load the server. Check your connection and retry.'
      );
    }
  });
}

function resolveOrigin(address) {
  try {
    return { origin: serverOrigin(address), invalid: '' };
  } catch (error) {
    return { origin: null, invalid: error.message };
  }
}

// Puts the sign-in screen and the server's pages into `win`. The built-in server is treated like
// any other server, so every mode signs in the same way: in the system browser.
function connectWindow(win, address, { label = '', local = false } = {}) {
  const { origin, invalid } = resolveOrigin(address);
  const connection = {
    origin,
    invalid,
    display: label || (origin ?? parseUrl(address)?.origin ?? ''),
    local,
    ready: false,
    checking: false,
    error: ''
  };
  connections.set(win, connection);
  protectRemotePermissions(pageContents(win).session, origin);
  protectRemoteNavigation(win, connection);
  void openRemote(win, connection);
  return win;
}

function createRemoteWindow(address) {
  const { origin } = resolveOrigin(address);
  return connectWindow(createWindow(origin ? partitionFor(origin) : 'remote-invalid'), address);
}

ipcMain.handle('connection:get', (event) => {
  const win = windowOf(event.sender);
  return fromPage(event, win, 'connect') ? connectionState(win) : null;
});
ipcMain.handle('connection:copy-link', (event) => {
  if (!fromPage(event, windowOf(event.sender), 'connect') || !signInAttempt?.url) return false;
  return copyText(signInAttempt.url);
});
ipcMain.handle('connection:settings', (event) => {
  const win = windowOf(event.sender);
  if (fromPage(event, win, 'connect') && !process.env.DEVONE_URL) void openSettings();
});
ipcMain.handle('connection:retry', (event) => {
  const win = windowOf(event.sender);
  const connection = connections.get(win);
  if (fromPage(event, win, 'connect') && connection && !signInAttempt) {
    void openRemote(win, connection);
  }
});
ipcMain.handle('connection:cancel', (event) => {
  if (fromPage(event, windowOf(event.sender), 'connect')) cancelSignIn();
});

ipcMain.handle('connection:sign-in', async (event) => {
  const win = windowOf(event.sender);
  const connection = connections.get(win);
  if (
    !fromPage(event, win, 'connect') ||
    !connection?.ready ||
    connection.checking ||
    signInAttempt
  )
    return;
  const { origin } = connection;
  // The link stays on the card while Desktop waits, to open in another browser on this computer.
  const attempt = { controller: new AbortController(), url: null, win };
  Object.assign(
    attempt,
    startSignIn({
      origin,
      openExternal: (address) => {
        attempt.url = address;
        sendConnectionState();
        return openExternal(address);
      }
    })
  );
  signInAttempt = attempt;
  connection.error = '';
  sendConnectionState();
  try {
    const { code, verifier } = await attempt.result;
    if (signInAttempt !== attempt || win.isDestroyed()) return;
    const response = await pageContents(win)
      .session.fetch(origin + '/api/auth/desktop/token', {
        method: 'POST',
        credentials: 'include',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, verifier }),
        signal: AbortSignal.any([attempt.controller.signal, AbortSignal.timeout(10_000)])
      })
      .catch(() => null);
    if (signInAttempt !== attempt || win.isDestroyed()) return;
    if (response?.status !== 204 || !(await hasSession(win, origin))) {
      throw new Error('DevOne could not finish sign-in. Try again.');
    }
    await pageContents(win).session.cookies.flushStore();
    if (signInAttempt !== attempt || win.isDestroyed()) return;
    await pageContents(win).loadURL(origin);
    win.focus();
    // Windows share the sign-in, so the others waiting on it can open the workspace too.
    for (const other of appWindows) {
      if (other !== win && displaying(other, 'connect')) {
        void pageContents(other)
          .loadURL(origin)
          .catch(() => {});
      }
    }
  } catch (error) {
    if (signInAttempt === attempt && !win.isDestroyed()) {
      const aborted = error.code === 'ERR_ABORTED' || error.errno === -3;
      if (!aborted) showConnection(win, connection, error.message);
    }
  } finally {
    if (signInAttempt === attempt) {
      signInAttempt = null;
      sendConnectionState();
    }
  }
});

function restart() {
  quitting = true;
  app.relaunch();
  app.quit();
}

// The database connection settings: a small modal window (settings.html) that
// talks to the handlers below through settings-preload.js.
let settingsWindow = null;
let settingsFirstRun = false;

function openSettings({ firstRun = false } = {}) {
  if (process.env.DEVONE_URL) return Promise.resolve();
  cancelSignIn();
  if (settingsWindow) {
    settingsWindow.focus();
    return new Promise((resolve) => settingsWindow.once('closed', resolve));
  }
  settingsFirstRun = firstRun;
  const parent = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
  settingsWindow = new BrowserWindow({
    width: 760,
    height: 540,
    useContentSize: true,
    backgroundColor: windowBackground(),
    parent,
    modal: Boolean(parent),
    resizable: false,
    minimizable: false,
    maximizable: false,
    autoHideMenuBar: true,
    title: firstRun ? 'Welcome to DevOne' : 'Connection',
    // The window's own title bar and frame follow the OS; the content is ours.
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'settings-preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false
    }
  });
  settingsWindow.removeMenu();
  settingsWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  settingsWindow.webContents.on('will-navigate', (event) => event.preventDefault());
  void settingsWindow.loadFile(ui('settings')).catch(() => {});
  return new Promise((resolve) =>
    settingsWindow.once('closed', () => {
      settingsWindow = null;
      resolve();
    })
  );
}

function fromSettingsWindow(event) {
  return !process.env.DEVONE_URL && fromPage(event, settingsWindow, 'settings');
}

ipcMain.handle('database:get', (event) => {
  if (!fromSettingsWindow(event)) return null;
  const config = readConfig();
  // Opening a remote connection never needs to unlock local secrets.
  const databaseUrl = config.url ? '' : customDatabaseUrl(config);
  return {
    custom: Boolean(databaseUrl),
    url: maskUrl(databaseUrl),
    server: config.url,
    firstRun: settingsFirstRun
  };
});

ipcMain.handle('database:test', async (event, url) => {
  if (!fromSettingsWindow(event)) return { ok: false, error: 'Not allowed' };
  try {
    await testConnection(String(url).trim());
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
});

ipcMain.handle('server:save', async (event, url) => {
  if (!fromSettingsWindow(event)) return { ok: false, error: 'Not allowed' };
  try {
    const origin = serverOrigin(url);
    await probeServer(origin);
    if (!fromSettingsWindow(event)) return { ok: false, error: 'Connection settings closed' };
    fs.writeFileSync(
      configPath(),
      JSON.stringify({ ...readConfig(), url: origin, setupDone: true }, null, 2)
    );
    setImmediate(restart);
    return { ok: true, restart: true };
  } catch (error) {
    return { ok: false, error: error.message };
  }
});

// mode "builtin" goes back to the app's own PostgreSQL; "custom" uses `url`, or the
// URL already saved when `url` is empty. Either way the app restarts to apply it.
ipcMain.handle('database:save', async (event, { mode, url }) => {
  if (!fromSettingsWindow(event) || !['builtin', 'custom'].includes(mode)) {
    return { ok: false, error: 'Not allowed' };
  }
  try {
    if (mode === 'custom') {
      const next = String(url ?? '').trim() || customDatabaseUrl();
      if (!next) return { ok: false, error: 'Enter a PostgreSQL connection URL.' };
      await testConnection(next);
      if (!fromSettingsWindow(event)) return { ok: false, error: 'Connection settings closed' };
      writeSealed('database-url', next);
    } else {
      removeSealed('database-url');
    }
    const config = { ...readConfig(), url: '', databaseUrl: '', setupDone: true };
    fs.writeFileSync(configPath(), JSON.stringify(config, null, 2));
    log(
      `Database connection changed to ${mode === 'custom' ? 'a custom PostgreSQL' : 'the built-in database'}`
    );
    if (settingsFirstRun) {
      // First launch: nothing is running yet, so carry on starting instead of restarting.
      setImmediate(() => settingsWindow?.close());
      return { ok: true, restart: false };
    }
    setImmediate(restart);
    return { ok: true, restart: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
});

// Reset forgets the saved connection, database settings and every sign-in. It only runs at the
// next start, once the database and agents have stopped, so nothing is deleted while in use.
const resetPath = () => path.join(app.getPath('userData'), 'reset-pending.json');

ipcMain.handle('app:reset', async (event) => {
  if (!fromSettingsWindow(event)) return { ok: false, error: 'Not allowed' };
  const { response, checkboxChecked } = await dialog.showMessageBox(settingsWindow, {
    type: 'warning',
    title: 'Reset DevOne',
    message: 'Reset DevOne on this computer?',
    detail:
      'This signs you out and forgets the saved server, database connection and settings. DevOne restarts and asks where to keep your data again.\n\nYour local data stays unless you tick the box below.',
    checkboxLabel:
      'Also delete my local data: built-in database, projects and agents. This cannot be undone.',
    checkboxChecked: false,
    buttons: ['Reset', 'Cancel'],
    defaultId: 1,
    cancelId: 1,
    noLink: true
  });
  if (response !== 0) return { ok: false, cancelled: true };
  fs.writeFileSync(resetPath(), JSON.stringify({ deleteData: Boolean(checkboxChecked) }), {
    mode: 0o600
  });
  setImmediate(restart);
  return { ok: true };
});

async function applyPendingReset() {
  let pending;
  try {
    pending = JSON.parse(fs.readFileSync(resetPath(), 'utf8'));
  } catch {
    return;
  }
  const dir = app.getPath('userData');
  try {
    fs.rmSync(configPath(), { force: true });
    removeSealed('database-url');
    // Sign-ins live in the app's own sessions: the default one and one per server.
    fs.rmSync(path.join(dir, 'Partitions'), { recursive: true, force: true });
    await session.defaultSession.clearStorageData();
    if (pending.deleteData) {
      for (const name of ['postgres', 'paseo']) {
        fs.rmSync(path.join(dir, name), { recursive: true, force: true });
      }
      for (const name of ['encryption-key', 'database-password', 'paseo-password']) {
        removeSealed(name);
      }
    }
    log(`Reset${pending.deleteData ? ', including local data' : ''}`);
  } catch (error) {
    log(`Reset failed: ${error}`);
  }
  fs.rmSync(resetPath(), { force: true });
}

// The DevOne page in one of the app's windows, served by the server it is connected to.
function fromWorkspace(event) {
  const origin = connections.get(windowOf(event.sender))?.origin;
  return Boolean(
    origin &&
    event.senderFrame &&
    !event.senderFrame.parent &&
    parseUrl(event.senderFrame.url)?.origin === origin
  );
}

// The workspace page shows an Update button from this state (desktop-update-button.tsx).
ipcMain.handle('updates:get', (event) =>
  fromWorkspace(event) && updater ? updater.getState() : null
);
ipcMain.handle('updates:install', async (event) => {
  if (fromWorkspace(event) && updater) await updater.install();
});

// The Agents page's "Open in" menu and Add project's Browse button (editors.js). Paseo asks the
// DevOne page, which asks here. Its workspaces are on this computer: the built-in Paseo runs here.
ipcMain.handle('host:capabilities', async (event) => {
  if (!fromWorkspace(event)) return null;
  const running = await agentsStarting;
  return running ? { serverId: running.serverId, editors: true, pickDirectory: true } : null;
});
ipcMain.handle('host:editors', (event) => (fromWorkspace(event) ? editors.listTargets() : []));
ipcMain.handle('host:open-editor', async (event, input) => {
  if (!fromWorkspace(event)) throw new Error('Not allowed.');
  await editors.openTarget(input);
});
ipcMain.handle('host:pick-directory', async (event) => {
  if (!fromWorkspace(event)) return null;
  const result = await dialog.showOpenDialog(windowOf(event.sender), {
    properties: ['openDirectory', 'createDirectory']
  });
  return result.canceled ? null : (result.filePaths[0] ?? null);
});

function sendUpdateState(state) {
  for (const win of appWindows) pageContents(win).send('updates:state', state);
}

function messageBox(options) {
  const parent = currentWindow();
  return parent ? dialog.showMessageBox(parent, options) : dialog.showMessageBox(options);
}

async function checkForUpdates() {
  const title = 'Check for Updates';
  const current = app.getVersion();
  if (!updater) {
    return messageBox({
      type: 'info',
      title,
      message: `DevOne ${current}`,
      detail: 'Updates are checked in the installed app only.'
    });
  }
  const state = await updater.check();
  if (state.status === 'ready' || state.status === 'available') {
    const ready = state.status === 'ready';
    const { response } = await messageBox({
      type: 'info',
      title,
      message: `DevOne ${state.version} is available`,
      detail: ready
        ? `You have ${current}. Restart DevOne to finish updating.`
        : `You have ${current}. Download the new version from its release page.`,
      buttons: [ready ? 'Restart now' : 'Download', 'Later'],
      defaultId: 0,
      cancelId: 1
    });
    if (response === 0) await updater.install();
    return;
  }
  if (state.status === 'downloading') {
    return messageBox({
      type: 'info',
      title,
      message: `Downloading DevOne ${state.version}`,
      detail: 'An Update button appears in the top bar when it is ready to install.'
    });
  }
  if (state.status === 'error') {
    return messageBox({
      type: 'error',
      title,
      message: 'Could not check for updates',
      detail: `${state.error}\n\nDetails are in ${logPath()}`
    });
  }
  return messageBox({
    type: 'info',
    title,
    message: 'DevOne is up to date',
    detail: `You have the latest version, ${current}.`
  });
}

/** Stops the server, the agents and the database; resolves when the database has shut down. */
function stopServices() {
  serverProcess?.kill();
  if (stoppingServices) return stoppingServices;
  if (!database && !agentsStarting) return Promise.resolve();
  const pending = agentsStarting;
  const stopDatabase = database?.stop;
  database = null;
  agentsStarting = null;
  agents = null;
  stoppingServices = Promise.all([
    pending
      ?.then((running) => running?.stop())
      .catch((error) => log(`[agents] could not stop cleanly: ${error}`)),
    stopDatabase?.().catch((error) => log(`[postgres] could not stop cleanly: ${error}`))
  ]).finally(() => {
    stoppingServices = null;
  });
  return stoppingServices;
}

function confirmQuit() {
  const options = {
    type: 'question',
    title: 'Quit DevOne',
    message: 'Quit DevOne?',
    detail: 'Agents and terminals running on this computer will stop.',
    buttons: ['Quit', 'Cancel'],
    defaultId: 1,
    cancelId: 1,
    noLink: true
  };
  const parent = currentWindow();
  return (
    (parent ? dialog.showMessageBoxSync(parent, options) : dialog.showMessageBoxSync(options)) === 0
  );
}

function buildMenu(canEditConnection) {
  const isMac = process.platform === 'darwin';
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(isMac ? [{ role: 'appMenu' }] : []),
      {
        label: 'File',
        submenu: [
          {
            label: 'New Window',
            accelerator: 'CmdOrCtrl+Shift+N',
            click: () => openWindow?.()
          },
          {
            label: 'Connection…',
            enabled: canEditConnection,
            click: () => void openSettings()
          },
          { type: 'separator' },
          // Not Ctrl/Cmd+W: that closes the terminal or session on the Agents page.
          { role: 'close', accelerator: 'CmdOrCtrl+Shift+W' },
          ...(isMac ? [] : [{ role: 'quit' }])
        ]
      },
      {
        label: 'Agents',
        submenu: [{ label: 'Remote access…', click: () => void showRemoteAccess() }]
      },
      { role: 'editMenu' },
      { role: 'viewMenu' },
      // Electron's own Window menu closes the window with Ctrl+W outside macOS.
      isMac
        ? { role: 'windowMenu' }
        : { label: 'Window', submenu: [{ role: 'minimize' }, { role: 'zoom' }] },
      {
        role: 'help',
        submenu: [{ label: 'Check for Updates…', click: () => void checkForUpdates() }]
      }
    ])
  );
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  // Opening DevOne again opens another window of the running app.
  app.on('second-instance', () => {
    if (openWindow) return void openWindow();
    const [win] = BrowserWindow.getAllWindows();
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(async () => {
    let win = null;
    let config = null;
    try {
      await applyPendingReset();
      config = readConfig();
      buildMenu(!process.env.DEVONE_URL);
      if (!(process.env.DEVONE_URL || config.url) && needsDatabaseChoice(config)) {
        choosingDatabase = true;
        await openSettings({ firstRun: true });
        choosingDatabase = false;
        if (quitting) return;
        config = readConfig();
      }
      startAgents(config);
      if (app.isPackaged) {
        updater = startUpdater({
          log,
          onState: sendUpdateState,
          beforeInstall: () => {
            quitting = true;
            cancelSignIn();
            return stopServices();
          }
        });
      }
      const remote = process.env.DEVONE_URL || config.url;
      if (remote) {
        openWindow = () => createRemoteWindow(remote);
        win = openWindow();
        app.on('activate', () => {
          if (!appWindows.size) openWindow();
        });
      } else {
        win = createWindow();
        const origin = await startLocalServer(config);
        const label = customDatabaseUrl(config) ? 'This computer, your database' : 'This computer';
        connectWindow(win, origin, { label, local: true });
        openWindow = () => connectWindow(createWindow(), origin, { label, local: true });
        app.on('activate', () => {
          if (!appWindows.size) openWindow();
        });
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      log(`Startup failed: ${error instanceof Error ? error.stack : detail}`);
      const message = `${detail}\n\nFull log: ${logPath()}`;
      const remote = process.env.DEVONE_URL || config?.url;
      if (!remote && win) {
        // Let the person fix the database connection (a wrong URL, a server that
        // is down) without editing config.json by hand.
        const { response } = await dialog.showMessageBox(win, {
          type: 'error',
          title: 'DevOne could not start',
          message: 'DevOne could not start',
          detail: message,
          buttons: ['Connection…', 'Quit'],
          defaultId: 0,
          cancelId: 1
        });
        if (response === 0) await openSettings();
      } else {
        dialog.showErrorBox('DevOne could not start', message);
      }
      quitting = true;
      app.quit();
    }
  });

  app.on('window-all-closed', () => {
    // The first-launch window is the only one until the app has started.
    if (choosingDatabase) return;
    if (process.platform !== 'darwin') app.quit();
  });

  // Stop the agents and the server, then shut the database down cleanly before quitting.
  app.on('before-quit', (event) => {
    // Quits the app asks for itself (restart, update, failure) set `quitting` first.
    if (!quitting && !confirmQuit()) return event.preventDefault();
    quitting = true;
    cancelSignIn();
    serverProcess?.kill();
    if (!stoppingServices && !database && !agentsStarting) return;
    event.preventDefault();
    void stopServices().then(() => app.quit());
  });
}
