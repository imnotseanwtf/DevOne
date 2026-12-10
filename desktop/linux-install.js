// Installs a downloaded .deb or .rpm update without blocking the app. electron-updater does the
// same with spawnSync, which freezes the whole app while the password prompt is up and the
// package installs, and the desktop then offers to force-quit it. Same package managers, same
// order as electron-updater (LinuxUpdater, RpmUpdater, DebUpdater).
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const BIN_DIRS = ['/usr/bin', '/bin', '/usr/sbin', '/sbin', '/usr/local/bin'];
// pkexec: 126 when the person closes the password prompt, 127 when they can't authenticate.
const PKEXEC_DISMISSED = new Set([126, 127]);
const MAX_OUTPUT = 20_000;

class InstallCancelled extends Error {}

function findBin(name) {
  for (const dir of BIN_DIRS) {
    const file = path.join(dir, name);
    try {
      fs.accessSync(file, fs.constants.X_OK);
      return file;
    } catch {
      // not here
    }
  }
  return null;
}

/** The command that installs `file`, as `[program, ...args]` with absolute paths. */
function installCommand(type, file, find = findBin) {
  if (type === 'rpm') {
    const zypper = find('zypper');
    if (zypper) {
      return [
        zypper,
        '--non-interactive',
        '--no-refresh',
        'install',
        '--allow-unsigned-rpm',
        '-f',
        file
      ];
    }
    for (const manager of ['dnf', 'yum']) {
      const bin = find(manager);
      if (bin) return [bin, 'install', '--nogpgcheck', '-y', file];
    }
    const rpm = find('rpm');
    if (rpm) return [rpm, '-Uvh', '--replacepkgs', '--replacefiles', '--nodeps', file];
    throw new Error('No package manager for .rpm files was found.');
  }
  if (type === 'deb') {
    const dpkg = find('dpkg');
    const sh = find('sh');
    if (!dpkg || !sh) throw new Error('dpkg was not found.');
    const aptGet = find('apt-get');
    // One password prompt: dpkg, then apt-get to fetch any missing dependencies. The file is a
    // positional argument, never part of the script.
    const script = aptGet ? `"${dpkg}" -i "$1" || "${aptGet}" install -f -y` : `"${dpkg}" -i "$1"`;
    return [sh, '-c', script, 'devone-update', file];
  }
  throw new Error(`Can't install a .${type} package.`);
}

/**
 * Runs the install through pkexec and resolves when it's done. Rejects with InstallCancelled when
 * the password prompt was closed, or an Error with the package manager's last lines.
 */
function installPackage({ type, file, log }) {
  const pkexec = findBin('pkexec');
  if (!pkexec) {
    return Promise.reject(
      new Error('pkexec was not found, so DevOne can’t ask for your password.')
    );
  }
  if (!fs.existsSync(file)) return Promise.reject(new Error('The downloaded update is missing.'));
  const command = installCommand(type, file);
  log(`[updates] Installing with ${path.basename(command[0])} through pkexec`);
  return new Promise((resolve, reject) => {
    const child = spawn(pkexec, command, { stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    const collect = (chunk) => {
      output = (output + chunk.toString()).slice(-MAX_OUTPUT);
    };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    child.once('error', reject);
    child.once('close', (code) => {
      if (output.trim()) log(`[updates] ${output.trim()}`);
      if (code === 0) return resolve();
      if (PKEXEC_DISMISSED.has(code)) return reject(new InstallCancelled('Cancelled'));
      const last = output.trim().split('\n').slice(-3).join(' ').slice(0, 300);
      reject(new Error(last || `The installer exited with code ${code}.`));
    });
  });
}

module.exports = { installPackage, installCommand, InstallCancelled };
