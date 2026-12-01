// Write `devone.json` next to Paseo's built web page: the allowed parent origins for the
// embedded bridge. `{ "parents": ["https://devone.example.com"] }`. `DEVONE_APP_URL` sets it.
import fs from 'node:fs';
import path from 'node:path';

/** Serialized http(s) origin, or null. */
function originOf(value) {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed.includes('://') ? trimmed : `https://${trimmed}`);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.origin.toLowerCase();
  } catch {
    return null;
  }
}

const targetDir = process.argv[2];
if (!targetDir) {
  process.stderr.write('usage: write-devone-json.mjs <web-ui-dir>\n');
  process.exit(1);
}

const origin = originOf(process.env.DEVONE_APP_URL);
const parents = origin ? [origin] : [];
fs.mkdirSync(targetDir, { recursive: true });
fs.writeFileSync(path.join(targetDir, 'devone.json'), JSON.stringify({ parents }, null, 2));
process.stdout.write(`devone.json parents=${JSON.stringify(parents)}\n`);
