// Builds clean Chrome MV3 package into dist/ (unpacked folder + .zip).
// Usage: node tools/build-packages.mjs
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const RUNTIME_ENTRIES = ['manifest.json', 'src', 'icons', 'LICENSE', 'PRIVACY.md'];

// Content scripts cannot dynamically import extension modules (Chrome blocks it),
// so the ES-module graph is bundled into one classic script before packaging.
const bundle = spawnSync(process.execPath, [join(ROOT, 'tools/bundle-content.mjs')], {
  cwd: ROOT,
  encoding: 'utf8',
});
if (bundle.status !== 0) throw new Error(`bundle failed: ${bundle.stderr || bundle.stdout}`);
process.stdout.write(bundle.stdout);

const manifest = JSON.parse(readFileSync(join(ROOT, 'manifest.json'), 'utf8'));
const version = manifest.version;
const unpackedDir = join(DIST, 'vest-journal-pro-chrome');
const zipPath = join(DIST, `vest-journal-pro-v${version}-chrome.zip`);

rmSync(unpackedDir, { recursive: true, force: true });
rmSync(zipPath, { force: true });
mkdirSync(unpackedDir, { recursive: true });

for (const entry of RUNTIME_ENTRIES) {
  const srcPath = join(ROOT, entry);
  if (!existsSync(srcPath)) throw new Error(`Missing runtime entry: ${entry}`);
  cpSync(srcPath, join(unpackedDir, entry), {
    recursive: true,
    filter: (p) => !basename(p).startsWith('.'),
  });
}

const zipRes = spawnSync('zip', ['-r', '-q', '-X', zipPath, '.'], { cwd: unpackedDir, encoding: 'utf8' });
if (zipRes.status !== 0) {
  throw new Error(`zip failed: ${zipRes.stderr || zipRes.stdout}`);
}

const zipKb = (statSync(zipPath).size / 1024).toFixed(1);
console.log(`Built unpacked Chrome MV3: ${unpackedDir}`);
console.log(`Built Chrome MV3 zip:      ${zipPath} (${zipKb} KB)`);
