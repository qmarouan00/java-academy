#!/usr/bin/env node
/* ==========================================================================
   Cohérence du socle commun des pages de cours.
   Ajouter un script partagé à UNE page et l'oublier sur les autres est la
   source classique d'incohérences : ce contrôle le détecte.

   Règle : chaque script/feuille de SHARED doit figurer dans chaque page de
   cours, dans cet ordre relatif. OPTIONAL liste les exceptions légitimes.
   ========================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const COURSE_PAGES = ['java.html', 'base-de-donnees.html', 'coo-uml.html', 'recherche-operationnelle.html'];

// Ordre réel et identique sur les 4 pages (monaco-theme est optionnel, voir plus bas).
const SHARED_SCRIPTS = [
  'js/core/diagram.js', 'js/core/markdown.js', 'js/core/icons.js', 'js/core/runtime.js', 'js/core/env.js',
  'js/core/auth.js', 'js/core/course.js', 'js/core/source-lightbox.js', 'js/core/source-stack.js',
  'js/core/search.js', 'js/core/ai-tutor.js', 'js/core/review-nudge.js', 'js/core/app.js', 'js/winter.js'
];
const SHARED_STYLES = ['css/styles.css'];
// Présent seulement là où il y a un éditeur Monaco.
const OPTIONAL_SCRIPTS = { 'js/core/monaco-theme.js': ['java.html', 'base-de-donnees.html', 'coo-uml.html'] };

const problems = [];
const strip = (u) => u.split('?')[0];

for (const page of COURSE_PAGES) {
  const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map((m) => strip(m[1]));
  const styles = [...html.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"/g)].map((m) => strip(m[1]));

  let last = -1;
  for (const s of SHARED_SCRIPTS) {
    const at = scripts.indexOf(s);
    if (at === -1) problems.push(`${page}: script partagé manquant → ${s}`);
    else if (at < last) problems.push(`${page}: ${s} est chargé dans le mauvais ordre`);
    else last = at;
  }
  for (const c of SHARED_STYLES) if (!styles.includes(c)) problems.push(`${page}: feuille de style partagée manquante → ${c}`);
  for (const [s, pages] of Object.entries(OPTIONAL_SCRIPTS)) {
    const has = scripts.includes(s);
    if (pages.includes(page) && !has) problems.push(`${page}: ${s} attendu`);
    if (!pages.includes(page) && has) problems.push(`${page}: ${s} ne devrait pas être chargé ici`);
  }
  for (const ref of [...scripts, ...styles]) {
    if (/^(https?:)?\/\//.test(ref)) continue;
    if (!fs.existsSync(path.join(ROOT, ref))) problems.push(`${page}: fichier référencé introuvable → ${ref}`);
  }
}

if (problems.length) {
  console.error(`Cohérence des pages : ${problems.length} problème(s)\n  - ` + problems.join('\n  - '));
  process.exit(1);
}
console.log(`Cohérence des pages OK (${COURSE_PAGES.length} pages de cours).`);
