import fs from 'node:fs/promises';
import {pin} from './pin-offline.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

async function readSwFiles() {
  const swSource = await fs.readFile(path.join(ROOT_DIR, 'sw.js'), 'utf8');
  const match = swSource.match(/const FILES = \[([\s\S]*?)\];/);
  if (!match) throw new Error('sw.js does not define const FILES = [...]');
  return Array.from(match[1].matchAll(/'([^']+)'|"([^"]+)"/g), m => m[1] || m[2]);
}

async function build() {
  await pin(ROOT_DIR);
  const swFiles = await readSwFiles();
  const relSet = new Set(['sw.js', 'privacy.html']);

  for (const entry of swFiles) {
    if (entry === './') {
      relSet.add('index.html');
      continue;
    }
    const clean = entry.split('?')[0].replace(/^\.\//, '');
    if (clean) relSet.add(clean);
  }

  await fs.rm(DIST_DIR, { recursive: true, force: true });
  await fs.mkdir(DIST_DIR, { recursive: true });

  let totalBytes = 0;
  for (const rel of relSet) {
    const srcPath = path.join(ROOT_DIR, rel);
    const stat = await fs.stat(srcPath);
    if (!stat.isFile()) throw new Error(`Missing runtime file for dist: ${rel}`);
    const destPath = path.join(DIST_DIR, rel);
    await fs.mkdir(path.dirname(destPath), { recursive: true });
    await fs.copyFile(srcPath, destPath);
    totalBytes += stat.size;
  }

  const sizeMb = (totalBytes / (1024 * 1024)).toFixed(2);
  console.log(`[igrolampa-build] dist/ ready: ${relSet.size} files (${sizeMb} MB)`);
}

build().catch(err => {
  console.error(err);
  process.exit(1);
});
