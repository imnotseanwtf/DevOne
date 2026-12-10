// Editors, the file manager and a terminal on this computer, for Paseo's "Open in" menu. The
// Agents page runs in DevOne's window, not Paseo's own app, so DevOne finds and starts them.
// Only programs from the list below are ever started, with the path as a plain argument.
const { app, nativeImage, shell } = require('electron');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const HOME = os.homedir();
const IS_MAC = process.platform === 'darwin';
const IS_WINDOWS = process.platform === 'win32';
const LOCAL_APPDATA = process.env.LOCALAPPDATA || path.join(HOME, 'AppData', 'Local');
const PROGRAM_FILES = process.env.ProgramFiles || 'C:\\Program Files';

// `jump`: how the editor opens a file at a line. vscode: `-g file:line:col`, colon: `file:line:col`,
// jetbrains: `--line n file`.
const EDITORS = [
  {
    id: 'vscode',
    label: 'VS Code',
    bins: ['code', 'com.visualstudio.code'],
    desktop: ['code', 'com.visualstudio.code', 'visual-studio-code', 'code_code'],
    mac: 'Visual Studio Code',
    win: [path.join(LOCAL_APPDATA, 'Programs', 'Microsoft VS Code', 'Code.exe')],
    jump: 'vscode'
  },
  {
    id: 'vscode-insiders',
    label: 'VS Code Insiders',
    bins: ['code-insiders'],
    desktop: ['code-insiders', 'code-insiders_code-insiders'],
    mac: 'Visual Studio Code - Insiders',
    win: [
      path.join(LOCAL_APPDATA, 'Programs', 'Microsoft VS Code Insiders', 'Code - Insiders.exe')
    ],
    jump: 'vscode'
  },
  {
    id: 'cursor',
    label: 'Cursor',
    bins: ['cursor'],
    desktop: ['cursor', 'cursor-url-handler'],
    mac: 'Cursor',
    win: [path.join(LOCAL_APPDATA, 'Programs', 'cursor', 'Cursor.exe')],
    jump: 'vscode'
  },
  {
    id: 'windsurf',
    label: 'Windsurf',
    bins: ['windsurf'],
    desktop: ['windsurf'],
    mac: 'Windsurf',
    win: [path.join(LOCAL_APPDATA, 'Programs', 'Windsurf', 'Windsurf.exe')],
    jump: 'vscode'
  },
  {
    id: 'vscodium',
    label: 'VSCodium',
    bins: ['codium', 'com.vscodium.codium'],
    desktop: ['codium', 'com.vscodium.codium'],
    mac: 'VSCodium',
    win: [path.join(LOCAL_APPDATA, 'Programs', 'VSCodium', 'VSCodium.exe')],
    jump: 'vscode'
  },
  {
    id: 'zed',
    label: 'Zed',
    bins: ['zed', 'zeditor', 'dev.zed.Zed'],
    desktop: ['dev.zed.Zed', 'zed'],
    mac: 'Zed',
    win: [path.join(LOCAL_APPDATA, 'Programs', 'Zed', 'Zed.exe')],
    jump: 'colon'
  },
  {
    id: 'sublime',
    label: 'Sublime Text',
    bins: ['subl', 'com.sublimetext.three'],
    desktop: ['sublime_text', 'com.sublimetext.three'],
    mac: 'Sublime Text',
    win: [path.join(PROGRAM_FILES, 'Sublime Text', 'sublime_text.exe')],
    jump: 'colon'
  },
  ...[
    ['intellij', 'IntelliJ IDEA', 'idea', 'IntelliJ IDEA'],
    ['webstorm', 'WebStorm', 'webstorm', 'WebStorm'],
    ['phpstorm', 'PhpStorm', 'phpstorm', 'PhpStorm'],
    ['pycharm', 'PyCharm', 'pycharm', 'PyCharm']
  ].map(([id, label, bin, mac]) => ({
    id,
    label,
    bins: [bin],
    desktop: [`jetbrains-${bin}`, bin],
    mac,
    win: [],
    jump: 'jetbrains'
  }))
];

// Linux terminals and how each is told where to start.
const TERMINALS = [
  ['ptyxis', (dir) => ['--new-window', '-d', dir]],
  ['gnome-terminal', (dir) => [`--working-directory=${dir}`]],
  ['kgx', (dir) => [`--working-directory=${dir}`]],
  ['konsole', (dir) => ['--workdir', dir]],
  ['xfce4-terminal', (dir) => [`--working-directory=${dir}`]],
  ['tilix', (dir) => [`--working-directory=${dir}`]],
  ['kitty', (dir) => ['--directory', dir]],
  ['alacritty', (dir) => ['--working-directory', dir]],
  ['wezterm', (dir) => ['start', '--cwd', dir]],
  ['foot', (dir) => [`--working-directory=${dir}`]]
];

const SEARCH_DIRS = [
  path.join(HOME, '.local', 'bin'),
  '/usr/local/bin',
  '/usr/bin',
  '/opt/homebrew/bin',
  '/snap/bin',
  '/var/lib/flatpak/exports/bin',
  path.join(HOME, '.local', 'share', 'flatpak', 'exports', 'bin')
];

const LINUX_APP_DIRS = [
  path.join(HOME, '.local', 'share', 'applications'),
  '/usr/local/share/applications',
  '/usr/share/applications',
  '/var/lib/flatpak/exports/share/applications',
  path.join(HOME, '.local', 'share', 'flatpak', 'exports', 'share', 'applications'),
  '/var/lib/snapd/desktop/applications'
];
const LINUX_ICON_DIRS = [
  path.join(HOME, '.local', 'share', 'icons'),
  '/usr/share/icons',
  '/var/lib/flatpak/exports/share/icons',
  path.join(HOME, '.local', 'share', 'flatpak', 'exports', 'share', 'icons')
];
const ICON_SIZES = ['64x64', '48x48', '128x128', '256x256', '32x32', '512x512', 'scalable'];
const MAX_ICON_BYTES = 200 * 1024;
const CACHE_MS = 60_000;

function isFile(file) {
  try {
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
}

function isDirectory(dir) {
  try {
    return fs.statSync(dir).isDirectory();
  } catch {
    return false;
  }
}

function findBin(names) {
  const dirs = [...(process.env.PATH || '').split(path.delimiter).filter(Boolean), ...SEARCH_DIRS];
  const extensions = IS_WINDOWS ? ['.exe'] : [''];
  for (const name of names) {
    for (const dir of dirs) {
      for (const extension of extensions) {
        const file = path.join(dir, name + extension);
        if (!isFile(file)) continue;
        if (IS_WINDOWS) return file;
        try {
          fs.accessSync(file, fs.constants.X_OK);
          return file;
        } catch {
          // not executable
        }
      }
    }
  }
  return null;
}

function macApp(name) {
  for (const dir of ['/Applications', path.join(HOME, 'Applications')]) {
    const bundle = path.join(dir, `${name}.app`);
    if (isDirectory(bundle)) return bundle;
  }
  return null;
}

function desktopEntries() {
  const entries = [];
  for (const dir of LINUX_APP_DIRS) {
    let names = [];
    try {
      names = fs.readdirSync(dir).filter((name) => name.endsWith('.desktop'));
    } catch {
      continue;
    }
    for (const name of names) {
      try {
        const text = fs.readFileSync(path.join(dir, name), 'utf8');
        const icon = /^Icon=(.+)$/m.exec(text)?.[1].trim();
        const exec = /^Exec=(.+)$/m.exec(text)?.[1].trim() ?? '';
        if (icon) entries.push({ id: name.slice(0, -'.desktop'.length), icon, exec });
      } catch {
        // unreadable entry
      }
    }
  }
  return entries;
}

/** The program a desktop entry starts: its command, or the app id after `flatpak run`. */
function execProgram(exec) {
  const words = exec.split(/\s+/).map((word) => word.replace(/^"|"$/g, ''));
  if (path.basename(words[0] ?? '') === 'flatpak') {
    return words.slice(1).find((word) => !word.startsWith('-') && word !== 'run') ?? '';
  }
  return path.basename(words[0] ?? '');
}

// An editor's entry by its usual ids, else any entry that starts one of its programs (VSCodium's
// package, for one, names its entry com.visualstudio.CodeOSS).
function desktopIconName(editor, entries) {
  for (const id of editor.desktop) {
    const entry = entries.find((candidate) => candidate.id === id);
    if (entry) return entry.icon;
  }
  return entries.find((entry) => editor.bins.includes(execProgram(entry.exec)))?.icon ?? null;
}

function linuxIconFile(name) {
  if (path.isAbsolute(name)) return isFile(name) ? name : null;
  for (const base of LINUX_ICON_DIRS) {
    for (const size of ICON_SIZES) {
      for (const extension of ['png', 'svg']) {
        const file = path.join(base, 'hicolor', size, 'apps', `${name}.${extension}`);
        if (isFile(file)) return file;
      }
    }
  }
  for (const extension of ['png', 'svg']) {
    const file = path.join('/usr/share/pixmaps', `${name}.${extension}`);
    if (isFile(file)) return file;
  }
  return null;
}

function fileDataUrl(file) {
  try {
    if (fs.statSync(file).size > MAX_ICON_BYTES * 4) return null;
    if (file.endsWith('.svg')) {
      const data = fs.readFileSync(file);
      if (data.length > MAX_ICON_BYTES) return null;
      return `data:image/svg+xml;base64,${data.toString('base64')}`;
    }
    const image = nativeImage.createFromPath(file);
    if (image.isEmpty()) return null;
    const url = image.resize({ width: 32, height: 32, quality: 'best' }).toDataURL();
    return url.length > MAX_ICON_BYTES ? null : url;
  } catch {
    return null;
  }
}

async function iconFor(editor, location, entries) {
  try {
    if (IS_MAC || IS_WINDOWS) {
      const image = await app.getFileIcon(location.app ?? location.bin, { size: 'normal' });
      if (!image.isEmpty()) return { kind: 'image', dataUrl: image.toDataURL() };
      return null;
    }
    const name = desktopIconName(editor, entries);
    const file = name ? linuxIconFile(name) : null;
    const dataUrl = file ? fileDataUrl(file) : null;
    return dataUrl ? { kind: 'image', dataUrl } : null;
  } catch {
    return null;
  }
}

function locate(editor) {
  if (IS_WINDOWS) {
    const exe = editor.win.find(isFile);
    return exe ? { bin: exe } : null;
  }
  const bin = findBin(editor.bins);
  if (bin) return { bin, app: IS_MAC ? macApp(editor.mac) : null };
  const bundle = IS_MAC ? macApp(editor.mac) : null;
  return bundle ? { bin: null, app: bundle } : null;
}

function locateTerminal() {
  if (IS_MAC) return { args: (dir) => ['-a', 'Terminal', dir], bin: '/usr/bin/open' };
  if (IS_WINDOWS) {
    const bin = findBin(['wt']);
    return bin ? { bin, args: (dir) => ['-d', dir] } : null;
  }
  for (const [name, args] of TERMINALS) {
    const bin = findBin([name]);
    if (bin) return { bin, args };
  }
  return null;
}

let cache = null;

async function detect() {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.found;
  const found = new Map();
  const entries = IS_MAC || IS_WINDOWS ? [] : desktopEntries();
  for (const editor of EDITORS) {
    const location = locate(editor);
    if (!location) continue;
    found.set(editor.id, {
      editor,
      location,
      target: {
        id: editor.id,
        label: editor.label,
        kind: 'editor',
        icon: (await iconFor(editor, location, entries)) ?? { kind: 'symbol', name: 'terminal' }
      }
    });
  }
  const terminal = locateTerminal();
  if (terminal) {
    found.set('terminal', {
      terminal,
      target: {
        id: 'terminal',
        label: 'Terminal',
        kind: 'editor',
        icon: { kind: 'symbol', name: 'terminal' }
      }
    });
  }
  let fileManager = 'Files';
  if (IS_MAC) fileManager = 'Finder';
  else if (IS_WINDOWS) fileManager = 'File Explorer';
  found.set('file-manager', {
    target: {
      id: 'file-manager',
      label: fileManager,
      kind: 'file-manager',
      icon: { kind: 'symbol', name: 'folder' }
    }
  });
  cache = { at: Date.now(), found };
  return found;
}

async function listTargets() {
  return [...(await detect()).values()].map((entry) => entry.target);
}

function positiveInt(value) {
  return Number.isInteger(value) && value > 0 && value < 10_000_000 ? value : null;
}

/** Checks an open request from the page; returns null for anything off. */
function parseOpenInput(input) {
  if (typeof input !== 'object' || input === null) return null;
  const { editorId, workspacePath, filePath } = input;
  if (typeof editorId !== 'string' || editorId.length > 100) return null;
  if (typeof workspacePath !== 'string' || !path.isAbsolute(workspacePath)) return null;
  if (!isDirectory(workspacePath) && !isFile(workspacePath)) return null;
  if (filePath !== undefined && (typeof filePath !== 'string' || !path.isAbsolute(filePath))) {
    return null;
  }
  return {
    editorId,
    workspacePath: path.resolve(workspacePath),
    filePath: filePath && isFile(filePath) ? path.resolve(filePath) : null,
    line: positiveInt(input.line),
    column: positiveInt(input.column)
  };
}

function editorArgs(editor, { workspacePath, filePath, line, column }) {
  if (!filePath) return [workspacePath];
  const at = line ? `${filePath}:${line}${column ? `:${column}` : ''}` : filePath;
  if (editor.jump === 'vscode') return [workspacePath, '-g', at];
  if (editor.jump === 'jetbrains') {
    return line ? [workspacePath, '--line', String(line), filePath] : [workspacePath, filePath];
  }
  return [workspacePath, at];
}

function start(command, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, detached: true, stdio: 'ignore' });
    child.once('error', reject);
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
  });
}

async function openTarget(raw) {
  const input = parseOpenInput(raw);
  if (!input) throw new Error('That folder can’t be opened.');
  const entry = (await detect()).get(input.editorId);
  if (!entry) throw new Error('That app isn’t installed.');
  const folder = isDirectory(input.workspacePath)
    ? input.workspacePath
    : path.dirname(input.workspacePath);
  if (entry.target.kind === 'file-manager') {
    if (input.filePath) return shell.showItemInFolder(input.filePath);
    const error = await shell.openPath(input.workspacePath);
    if (error) throw new Error(error);
    return;
  }
  if (entry.terminal) return start(entry.terminal.bin, entry.terminal.args(folder), folder);
  const { editor, location } = entry;
  if (location.bin) return start(location.bin, editorArgs(editor, input), folder);
  // A macOS app without its command-line tool: opens the folder or file, without the line.
  return start(
    '/usr/bin/open',
    ['-a', location.app, input.filePath ?? input.workspacePath],
    folder
  );
}

module.exports = { listTargets, openTarget, parseOpenInput, editorArgs };
