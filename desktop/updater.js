// In-app updates from DevOne's GitHub Releases (electron-updater). The release workflow uploads
// latest.yml, latest-mac.yml and latest-linux.yml next to the installers; the app reads them,
// downloads a newer version in the background and installs it when the person clicks Update.
//
// Windows (NSIS) installs silently. Linux .deb/.rpm installs with dpkg/rpm and asks for the
// admin password. macOS only accepts updates into a Developer ID–signed app, so an unsigned
// Mac build reports the new version and opens its release page instead.
const { app, shell } = require('electron');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { installPackage, InstallCancelled } = require('./linux-install');

const RELEASES = 'https://github.com/imnotseanwtf/devone/releases';
const FIRST_CHECK_AFTER = 10 * 1000;
const CHECK_EVERY = 4 * 60 * 60 * 1000;

/** `deb` or `rpm` for an app installed from that package, else null. */
function linuxPackageType() {
  if (process.platform !== 'linux' || process.env.APPIMAGE) return null;
  try {
    const type = fs.readFileSync(path.join(process.resourcesPath, 'package-type'), 'utf8').trim();
    return ['deb', 'rpm'].includes(type) ? type : null;
  } catch {
    return null;
  }
}

function canInstallInApp() {
  if (process.platform === 'win32') return true;
  if (process.platform === 'linux') return Boolean(process.env.APPIMAGE || linuxPackageType());
  if (process.platform === 'darwin') {
    // DevOne.app/Contents/MacOS/DevOne → DevOne.app. Ad-hoc signatures have no team.
    const bundle = path.resolve(process.execPath, '..', '..', '..');
    const result = spawnSync('codesign', ['-dv', bundle], { encoding: 'utf8', timeout: 5000 });
    return result.status === 0 && /^TeamIdentifier=(?!not set)\S+/m.test(result.stderr ?? '');
  }
  return false;
}

function firstLine(error) {
  const message = error instanceof Error ? error.message : String(error);
  return message.split('\n')[0].slice(0, 300);
}

/**
 * Starts checking for updates. `onState` gets every state change; `beforeInstall` must stop the
 * server, agents and database before the app is replaced.
 *
 * States: idle, checking, current, available (download it from the release page), downloading,
 * ready (restart to install), installing, error.
 */
function startUpdater({ log, onState, beforeInstall }) {
  const { autoUpdater } = require('electron-updater');
  const inApp = canInstallInApp();
  const packageType = linuxPackageType();
  let downloadedFile = null;
  const write = (level) => (message) => log(`[updates] ${level}${String(message)}`);
  autoUpdater.logger = { info: write(''), warn: write('warning: '), error: write('error: ') };
  autoUpdater.autoDownload = inApp;
  // dpkg and rpm ask for a password, which shouldn't appear out of nowhere when quitting.
  autoUpdater.autoInstallOnAppQuit =
    inApp && (process.platform === 'win32' || Boolean(process.env.APPIMAGE));

  let state = { status: 'idle', current: app.getVersion(), version: null, percent: 0, error: '' };
  const set = (next) => {
    state = { ...state, ...next };
    onState(state);
  };

  autoUpdater.on('checking-for-update', () => {
    if (state.status !== 'ready') set({ status: 'checking', error: '' });
  });
  autoUpdater.on('update-not-available', () => set({ status: 'current', version: null }));
  autoUpdater.on('update-available', (info) =>
    set({ status: inApp ? 'downloading' : 'available', version: info.version, percent: 0 })
  );
  autoUpdater.on('download-progress', (progress) =>
    set({ status: 'downloading', percent: Math.floor(progress.percent) })
  );
  autoUpdater.on('update-downloaded', (info) => {
    downloadedFile = info.downloadedFile ?? null;
    set({ status: 'ready', version: info.version });
  });
  autoUpdater.on('error', (error) => {
    log(`[updates] ${error instanceof Error ? error.stack : error}`);
    if (state.status === 'installing') {
      // The server and database are already stopped; start again on the current version.
      app.relaunch();
      app.quit();
      return;
    }
    // A failed background check (offline, rate limited) keeps an update that is already known.
    if (state.status === 'available' || state.status === 'ready') return;
    set({ status: 'error', error: firstLine(error) });
  });

  async function check() {
    if (['ready', 'downloading', 'installing'].includes(state.status)) return state;
    try {
      await autoUpdater.checkForUpdates();
    } catch (error) {
      // Also reported through the "error" event.
      if (state.status === 'checking') set({ status: 'error', error: firstLine(error) });
    }
    return state;
  }

  async function install() {
    if (state.status === 'available' && state.version) {
      await shell.openExternal(`${RELEASES}/tag/v${state.version}`);
      return;
    }
    if (state.status !== 'ready') return;
    set({ status: 'installing', error: '' });
    if (packageType && downloadedFile) return installLinuxPackage(downloadedFile);
    await beforeInstall();
    // Silent: no installer wizard on Windows. Then start the new version.
    autoUpdater.quitAndInstall(true, true);
  }

  // .deb/.rpm: install while DevOne keeps running and stays responsive (linux-install.js), then
  // stop it and start the new version. Closing the password prompt leaves everything as it was.
  async function installLinuxPackage(file) {
    try {
      await installPackage({ type: packageType, file, log });
    } catch (error) {
      log(`[updates] ${error instanceof Error ? error.message : error}`);
      const cancelled = error instanceof InstallCancelled;
      set({ status: 'ready', error: cancelled ? 'cancelled' : firstLine(error) });
      return;
    }
    log('[updates] Installed; restarting on the new version');
    await beforeInstall();
    app.relaunch();
    app.quit();
  }

  setTimeout(() => void check(), FIRST_CHECK_AFTER);
  setInterval(() => void check(), CHECK_EVERY).unref?.();

  return { getState: () => state, check, install, inApp };
}

module.exports = { startUpdater };
