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

const page = path.join(staging, 'node_modules/@getpaseo/server/dist/server/web-ui/index.html');
if (!fs.existsSync(page)) throw new Error('The built runtime has no web page');

// Swapped in only now, so a failed build never leaves a half-made runtime behind.
fs.rmSync(runtime, { recursive: true, force: true });
fs.renameSync(staging, runtime);
process.stdout.write(`Paseo is ready in ${path.relative(root, runtime)}\n`);
