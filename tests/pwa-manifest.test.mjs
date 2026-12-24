import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function extractSwFiles(swSource) {
  const match = swSource.match(/const FILES = \[([\s\S]*?)\];/);
  assert.ok(match, 'sw.js must define const FILES = [...]');
  return Array.from(match[1].matchAll(/'([^']+)'|"([^"]+)"/g), m => m[1] || m[2]);
}

function extractRelativeAssetRefs(source, fromFile) {
  const refs = [];
  // Static and dynamic relative module imports resolve relative to the module file
  const importRegex = /(?:import\s+(?:[^'"]+?\s+from\s+)?|import\()\s*['"](\.[^'"]+)['"]/g;
  for (const m of source.matchAll(importRegex)) {
    refs.push({ ref: m[1], baseDir: path.posix.dirname(fromFile) });
  }
  // HTML / template relative refs (href, src) resolve relative to document root './'
  const attrRegex = /(?:src|href)=["'](\.[^"']+)["']/g;
  for (const m of source.matchAll(attrRegex)) {
    const val = m[1];
    if (val === './word-data-notice.txt' || /\.(?:js|css|svg|png|webp|jpg|webmanifest|txt)(?:\?|$)/.test(val)) {
      refs.push({ ref: val, baseDir: '.' });
    }
  }
  // SW registration in pwa.js is a worker script, not cached in FILES itself; ignore ./sw.js
  return refs
    .filter(({ ref }) => !ref.startsWith('./sw.js'))
    .map(({ ref, baseDir }) => {
      const [relPath, query] = ref.split('?');
      const resolved = path.posix.normalize(path.posix.join(baseDir, relPath));
      return {
        raw: ref,
        normalized: resolved.startsWith('./') || resolved === '.' ? resolved : `./${resolved}`,
        query: query || '',
        withQuery: `./${resolved}${query ? `?${query}` : ''}`
      };
    });
}

test('PWA sw.js FILES list covers all imported modules and assets with consistent versions', async () => {
  const swSource = await fs.readFile(path.join(ROOT_DIR, 'sw.js'), 'utf8');
  const swFiles = extractSwFiles(swSource);
  const swFileSet = new Set(swFiles);

  // Every listed file in sw.js must exist on disk
  for (const entry of swFiles) {
    if (entry === './') continue;
    const cleanRel = entry.split('?')[0].replace(/^\.\//, '');
    const stat = await fs.stat(path.join(ROOT_DIR, cleanRel));
    assert.ok(stat.isFile(), `sw.js entry must exist on disk: ${entry}`);
  }

  // Walk dependency graph from index.html + manifest.webmanifest + app modules
  const visitedFiles = new Set();
  const queue = ['./index.html'];
  const seenVersionsByPath = new Map();

  while (queue.length > 0) {
    const current = queue.shift();
    if (visitedFiles.has(current)) continue;
    visitedFiles.add(current);

    const diskPath = path.join(ROOT_DIR, current.replace(/^\.\//, ''));
    const source = await fs.readFile(diskPath, 'utf8');
    if (!/\.(html|js|mjs)$/.test(current)) continue;

    for (const ref of extractRelativeAssetRefs(source, current)) {
      const prevQuery = seenVersionsByPath.get(ref.normalized);
      if (prevQuery !== undefined) {
        assert.equal(
          ref.query,
          prevQuery,
          `Conflicting version queries for ${ref.normalized}: "${prevQuery}" vs "${ref.query}" (in ${current})`
        );
      } else {
        seenVersionsByPath.set(ref.normalized, ref.query);
      }

      assert.ok(
        swFileSet.has(ref.withQuery),
        `Asset ${ref.withQuery} referenced in ${current} is missing from sw.js FILES`
      );

      if (/\.(js|mjs)$/.test(ref.normalized)) {
        queue.push(ref.normalized);
      }
    }
  }

  // Ensure manifest icons are also cached
  const manifest = JSON.parse(await fs.readFile(path.join(ROOT_DIR, 'manifest.webmanifest'), 'utf8'));
  for (const icon of manifest.icons || []) {
    assert.ok(swFileSet.has(icon.src), `Manifest icon ${icon.src} missing from sw.js FILES`);
  }
});

test('App is branded consistently across index.html, manifest, and PWA while Alias game header remains intact', async () => {
  const indexHtml = await fs.readFile(path.join(ROOT_DIR, 'index.html'), 'utf8');
  const manifest = JSON.parse(await fs.readFile(path.join(ROOT_DIR, 'manifest.webmanifest'), 'utf8'));
  const pwaJs = await fs.readFile(path.join(ROOT_DIR, 'pwa.js'), 'utf8');
  const domJs = await fs.readFile(path.join(ROOT_DIR, 'src/ui/dom.js'), 'utf8');

  assert.match(indexHtml, /<title>Игролампа: Игры для компании<\/title>/);
  assert.match(indexHtml, /apple-mobile-web-app-title" content="Игролампа"/);
  assert.equal(manifest.name, 'Игролампа: Игры для компании');
  assert.equal(manifest.short_name, 'Игролампа');
  assert.match(pwaJs, /Игроламп/);
  assert.match(domJs, />Alias<\/span>/);
});
