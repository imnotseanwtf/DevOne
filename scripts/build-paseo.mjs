// Builds Paseo from paseo/ and installs it into desktop/paseo-runtime, which DevOne Desktop
// runs and packages (docs/desktop.md). `--web` stops after building the web page.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const source = path.join(root, 'paseo');
const runtime = path.join(root, 'desktop', 'paseo-runtime');
const staging = `${runtime}.tmp`;
// Bundling the web page needs more memory than Node allows by default.
const env = {
  ...process.env,
  NODE_OPTIONS: `--max-old-space-size=4096 ${process.env.NODE_OPTIONS ?? ''}`.trim()
};
const run = (command, cwd = source) => execSync(command, { cwd, env, stdio: 'inherit' });

run('npm ci --no-audit --no-fund');
if (process.argv.includes('--web')) {
  run('npm run build:daemon-web-ui');
  process.exit(0);
}
run('npm run build:server');
run('npm run build:daemon-web-ui');

// Everything the daemon needs from this source, as npm would publish it.
fs.rmSync(staging, { recursive: true, force: true });
const packs = path.join(staging, 'packs');
fs.mkdirSync(packs, { recursive: true });
const dependencies = {};
for (const name of ['highlight', 'protocol', 'client', 'plugin', 'relay', 'server', 'cli']) {
  // The scripts these skip would only build again.
  run(`npm pack --ignore-scripts --workspace=@getpaseo/${name} --pack-destination "${packs}"`);
  const file = fs.readdirSync(packs).find((f) => f.startsWith(`getpaseo-${name}-`));
  if (!file) throw new Error(`npm pack made no file for @getpaseo/${name}`);
  dependencies[`@getpaseo/${name}`] = `file:packs/${file}`;
}

const { overrides } = JSON.parse(fs.readFileSync(path.join(source, 'package.json'), 'utf8'));
fs.writeFileSync(
  path.join(staging, 'package.json'),
  JSON.stringify({ name: 'devone-paseo-runtime', private: true, dependencies, overrides }, null, 2)
);
// Starting from Paseo's lockfile keeps the dependency versions it was built and tested with.
fs.copyFileSync(path.join(source, 'package-lock.json'), path.join(staging, 'package-lock.json'));
run('npm install --omit=dev --no-audit --no-fund', staging);
fs.rmSync(packs, { recursive: true, force: true });

// The agents use the Claude Code the person installed, so the copies of it that come with
// Anthropic's SDK (about 350 MB each) are never run.
const scope = path.join(staging, 'node_modules', '@anthropic-ai');
for (const name of fs.existsSync(scope) ? fs.readdirSync(scope) : []) {
  if (/^claude-agent-sdk-(darwin|linux|win32)-/.test(name)) {
    fs.rmSync(path.join(scope, name), { recursive: true, force: true });
  }
}

// npm also installs @getpaseo/plugin's optional React Native peer, and with it Metro, Babel and
// Hermes (about 190 MB). The daemon never loads them: remove every top-level package that no
// Paseo package reaches through its dependencies, optional dependencies or required peers.
const modules = path.join(staging, 'node_modules');
const readPackage = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
/** Where Node finds `name` from the package in `from`: its own node_modules first, then up. */
function resolvePackage(name, from) {
  for (let dir = from; dir.startsWith(staging); dir = path.dirname(dir)) {
    const candidate = path.join(dir, 'node_modules', name);
    if (fs.existsSync(path.join(candidate, 'package.json'))) return candidate;
  }
  return null;
}
const reached = new Set();
const pending = Object.keys(dependencies).map((name) => [name, staging]);
while (pending.length > 0) {
  const [name, from] = pending.pop();
  const dir = resolvePackage(name, from);
  if (!dir || reached.has(dir)) continue;
  reached.add(dir);
  const pkg = readPackage(dir);
  const peers = Object.keys(pkg.peerDependencies ?? {}).filter(
    (peer) => !pkg.peerDependenciesMeta?.[peer]?.optional
  );
  for (const next of [
    ...Object.keys(pkg.dependencies ?? {}),
    ...Object.keys(pkg.optionalDependencies ?? {}),
    ...peers
  ]) {
    pending.push([next, dir]);
  }
}
for (const entry of fs.readdirSync(modules)) {
  if (entry.startsWith('.')) continue;
  const dirs = entry.startsWith('@')
    ? fs.readdirSync(path.join(modules, entry)).map((name) => path.join(modules, entry, name))
    : [path.join(modules, entry)];
  for (const dir of dirs) {
    if (!reached.has(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
  if (entry.startsWith('@') && fs.readdirSync(path.join(modules, entry)).length === 0) {
    fs.rmdirSync(path.join(modules, entry));
  }
}
const bin = path.join(modules, '.bin');
for (const name of fs.existsSync(bin) ? fs.readdirSync(bin) : []) {
  if (!fs.existsSync(path.join(bin, name))) fs.rmSync(path.join(bin, name)); // its package is gone
}

const page = path.join(staging, 'node_modules/@getpaseo/server/dist/server/web-ui/index.html');
if (!fs.existsSync(page)) throw new Error('The built runtime has no web page');

// Swapped in only now, so a failed build never leaves a half-made runtime behind.
fs.rmSync(runtime, { recursive: true, force: true });
fs.renameSync(staging, runtime);
process.stdout.write(`Paseo is ready in ${path.relative(root, runtime)}\n`);
