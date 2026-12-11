import { promises as fs } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const STANDALONE = process.env.STANDALONE === '1';

const RUNTIME_ENTRIES = [
  'index.html',
  'style.css',
  'tokens.css',
  'themes.js',
  'favicon.svg',
  'favicon-32.png',
  'apple-touch-icon.png',
  'logo.svg',
  'src',
  'levels',
];

async function copyIfExists(relPath) {
  const src = path.join(ROOT, relPath);
  try {
    await fs.access(src);
  } catch {
    return;
  }
  const dest = path.join(DIST, relPath);
  await fs.cp(src, dest, { recursive: true });
}

async function main() {
  await fs.rm(DIST, { recursive: true, force: true });
  await fs.mkdir(DIST, { recursive: true });

  for (const entry of RUNTIME_ENTRIES) {
    await copyIfExists(entry);
  }

  const indexPath = path.join(DIST, 'index.html');
  let html = await fs.readFile(indexPath, 'utf8');
  if (STANDALONE) {
    html = html.replace(
      /[ \t]*<!--\s*cognotik:game-bar:start[\s\S]*?cognotik:game-bar:end\s*-->\r?\n?/gi,
      ''
    );
    await fs.writeFile(indexPath, html, 'utf8');
  }

  await fs.writeFile(path.join(DIST, '.nojekyll'), '', 'utf8');
  console.log(`Built ${STANDALONE ? 'standalone ' : ''}dist/ in ${DIST}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
