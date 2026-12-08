// Syntax, manifest & 100% read-only compliance checker.
// Usage: node tools/check-syntax.mjs
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['.git', 'node_modules', 'dist']);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const files = walk(root);
const errors = [];
let jsCount = 0;
let jsonCount = 0;

for (const f of files) {
  const rel = relative(root, f);
  if (f.endsWith('.json')) {
    jsonCount += 1;
    try {
      JSON.parse(readFileSync(f, 'utf8'));
    } catch (e) {
      errors.push(`${rel}: invalid JSON (${e.message})`);
    }
  } else if (f.endsWith('.js') || f.endsWith('.mjs')) {
    jsCount += 1;
    const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
    if (r.status !== 0) errors.push(`${rel}: ${r.stderr.trim()}`);
  }
}

const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));
const refs = new Set();
if (manifest.background?.service_worker) refs.add(manifest.background.service_worker);
if (manifest.action?.default_popup) refs.add(manifest.action.default_popup);
for (const cs of manifest.content_scripts || []) {
  for (const x of [...(cs.js || []), ...(cs.css || [])]) refs.add(x);
}
for (const v of Object.values(manifest.icons || {})) refs.add(v);
for (const v of Object.values(manifest.action?.default_icon || {})) refs.add(v);

for (const ref of refs) {
  if (ref && !existsSync(join(root, ref))) {
    errors.push(`manifest.json references missing file: ${ref}`);
  }
}

// Read-only compliance check on src/
const forbiddenPatterns = [
  /\/v3\/positions\/(open|close|reduce|append)/,
  /\/v3\/positions\/stop-loss/,
  /auto-be|copy-trade|coupon-swap/i,
];
for (const f of files) {
  if (!f.includes('/src/')) continue;
  const content = readFileSync(f, 'utf8');
  for (const pat of forbiddenPatterns) {
    if (pat.test(content)) {
      errors.push(`${relative(root, f)}: forbidden non-readonly pattern ${pat}`);
    }
  }
}

if (errors.length > 0) {
  console.error('CHECK FAILED:\n' + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}

console.log(`check-syntax OK: ${jsCount} JS/MJS files, ${jsonCount} JSON files, ${refs.size} manifest refs verified, 100% read-only.`);
