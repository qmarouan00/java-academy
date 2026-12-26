import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const desktopDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(desktopDir, '..');
const distDir = path.join(desktopDir, 'dist');

const ITEMS = ['index.html', 'base-de-donnees.html', 'landing.html', 'projects.json', 'assets/favicon-L.svg', 'css', 'js', 'data', 'vendor'];

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

for (const item of ITEMS) {
  const src = path.join(repoRoot, item);
  const dst = path.join(distDir, item);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing web asset: ${src}`);
  }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.cpSync(src, dst, { recursive: true });
}

console.log(`Synced web assets to ${distDir}`);
