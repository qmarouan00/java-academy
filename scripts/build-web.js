#!/usr/bin/env node
/* ==========================================================================
   Java Academy — Build Web Statique de Production (→ dist/)
   Copie uniquement les fichiers publics sûrs (exclut server/, desktop/,
   resources/, scripts/, db/ et .data/), génère _headers, _redirects,
   robots.txt et .nojekyll, puis vérifie l'intégrité du bundle.
   ========================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const PUBLIC_FILES = [
  'index.html',
  'java.html',
  'base-de-donnees.html',
  'coo-uml.html',
  'recherche-operationnelle.html',
  'reviews.html',
  'gui-sandbox.html',
  'projects.json',
  'manifest.webmanifest',
  'favicon.ico',
  'coi-sw.js'
];

const PUBLIC_DIRS = [
  'css',
  'js',
  'data',
  'assets',
  'vendor'
];

const FORBIDDEN_SEGMENTS = new Set(['server', 'desktop', 'resources', 'scripts', 'db', '.data', '.git', 'node_modules', 'admin']);

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function writeEdgeMetadata() {
  const headers = [
    '/*',
    '  X-Content-Type-Options: nosniff',
    '  X-Frame-Options: SAMEORIGIN',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
    '',
    '/vendor/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/assets/*',
    '  Cache-Control: public, max-age=604800',
    ''
  ].join('\n');

  const redirects = [
    '/java /java.html 200',
    '/bdd /base-de-donnees.html 200',
    '/uml /coo-uml.html 200',
    '/coo-uml /coo-uml.html 200',
    '/ro /recherche-operationnelle.html 200',
    '/recherche-operationnelle /recherche-operationnelle.html 200',
    '/reviews /reviews.html 200',
    '/avis /reviews.html 200',
    '/landing /index.html 200',
    '/accueil /index.html 200',
    ''
  ].join('\n');

  const robots = [
    'User-agent: *',
    'Allow: /',
    ''
  ].join('\n');

  fs.writeFileSync(path.join(DIST, '_headers'), headers, 'utf8');
  fs.writeFileSync(path.join(DIST, '_redirects'), redirects, 'utf8');
  fs.writeFileSync(path.join(DIST, 'robots.txt'), robots, 'utf8');
  fs.writeFileSync(path.join(DIST, '.nojekyll'), '', 'utf8');
}

function verifyDist() {
  const errors = [];

  for (const forbidden of FORBIDDEN_SEGMENTS) {
    if (fs.existsSync(path.join(DIST, forbidden))) {
      errors.push('Dossier interdit présent dans dist/ : ' + forbidden);
    }
  }
  if (fs.existsSync(path.join(DIST, 'server.js'))) {
    errors.push('Fichier serveur interdit présent dans dist/ : server.js');
  }

  const htmlFiles = PUBLIC_FILES.filter((f) => f.endsWith('.html'));
  for (const htmlFile of htmlFiles) {
    const abs = path.join(DIST, htmlFile);
    if (!fs.existsSync(abs)) {
      errors.push('Fichier HTML manquant dans dist/ : ' + htmlFile);
      continue;
    }
    const content = fs.readFileSync(abs, 'utf8');
    for (const m of content.matchAll(/(?:src|href)="([^"]+)"/g)) {
      const rawUrl = m[1];
      if (/^(https?:|data:|mailto:|#)/.test(rawUrl)) continue;
      const clean = rawUrl.split('?')[0].split('#')[0];
      if (!clean) continue;
      if (!fs.existsSync(path.join(DIST, clean))) {
        errors.push(htmlFile + ' référence un fichier absent de dist/ : ' + rawUrl);
      }
    }
  }

  return errors;
}

function countFiles(dir) {
  let count = 0;
  let bytes = 0;
  const stack = [dir];
  while (stack.length) {
    const cur = stack.pop();
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.isFile()) {
        count++;
        bytes += fs.statSync(full).size;
      }
    }
  }
  return { count, bytes };
}

function main() {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  for (const file of PUBLIC_FILES) {
    const src = path.join(ROOT, file);
    if (!fs.existsSync(src)) {
      console.error('Fichier public introuvable :', file);
      process.exit(1);
    }
    fs.copyFileSync(src, path.join(DIST, file));
  }

  for (const dir of PUBLIC_DIRS) {
    const src = path.join(ROOT, dir);
    if (!fs.existsSync(src)) {
      console.error('Dossier public introuvable :', dir);
      process.exit(1);
    }
    copyDir(src, path.join(DIST, dir));
  }

  writeEdgeMetadata();

  const errors = verifyDist();
  if (errors.length) {
    console.error('Échec de vérification du build dist/ :');
    errors.forEach((e) => console.error('  ✗ ' + e));
    process.exit(1);
  }

  const stats = countFiles(DIST);
  const mb = (stats.bytes / (1024 * 1024)).toFixed(2);
  console.log('✓ Build web statique prêt dans dist/ (' + stats.count + ' fichiers, ' + mb + ' Mo)');
  console.log('  • Aucun fichier serveur, archive resources/ ou binaire Tauri inclus.');
  console.log('  • Prêt pour Cloudflare Pages (dist/ + functions/) ou GitHub Pages (dist/).');
}

main();
