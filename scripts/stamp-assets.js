#!/usr/bin/env node
/* ==========================================================================
   Stamp les paramètres de cache (?v=…) des ressources locales avec un hash de
   leur contenu. Fini les numéros de version à incrémenter à la main dans
   chaque page : le hash change si, et seulement si, le fichier change.

     node scripts/stamp-assets.js          met à jour les pages HTML
     node scripts/stamp-assets.js --check  échoue si un stamp est périmé (CI)
   ========================================================================== */
'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CHECK = process.argv.includes('--check');
const PAGES = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'));
const REF = /\b(href|src)="((?:css|js|assets|vendor)\/[^"?#]+)\?v=([^"]*)"/g;

const hashCache = new Map();
function hashOf(rel) {
  if (!hashCache.has(rel)) {
    const file = path.join(ROOT, rel);
    hashCache.set(rel, fs.existsSync(file)
      ? crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 8)
      : null);
  }
  return hashCache.get(rel);
}

const stale = [];
const missing = [];
let changed = 0;

for (const page of PAGES) {
  const file = path.join(ROOT, page);
  const before = fs.readFileSync(file, 'utf8');
  const after = before.replace(REF, (whole, attr, rel, current) => {
    const next = hashOf(rel);
    if (!next) { missing.push(`${page}: ${rel}`); return whole; }
    if (next === current) return whole;
    stale.push(`${page}: ${rel}  ?v=${current} -> ?v=${next}`);
    return `${attr}="${rel}?v=${next}"`;
  });
  if (after !== before && !CHECK) { fs.writeFileSync(file, after); changed++; }
}

if (missing.length) {
  console.error('Fichiers référencés introuvables :\n  - ' + missing.join('\n  - '));
  process.exit(1);
}
if (CHECK && stale.length) {
  console.error(`Stamps périmés (${stale.length}) — lancez « npm run stamp » :\n  - ` + stale.join('\n  - '));
  process.exit(1);
}
console.log(CHECK ? 'Stamps à jour.' : `Stamps à jour (${changed} page(s) modifiée(s), ${stale.length} référence(s) mise(s) à jour).`);
