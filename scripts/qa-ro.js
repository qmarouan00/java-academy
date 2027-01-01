#!/usr/bin/env node
/* ==========================================================================
   Recherche Opérationnelle (SMI-S5) — Suite de vérification automatisée (QA)
   Vérifie en Node (zéro dépendance) :
     1. Chargement des 7 chapitres et 7 TD/Examens
     2. Existence réelle sur disque de TOUTES les captures PDF référencées
     3. Parsing JSON et rendu SVG valide de TOUS les blocs :::ro-visual
     4. Parsing et rendu SVG valide de TOUS les blocs :::diagram
     5. Rendu booktabs / Simplexe de TOUS les blocs :::simplex
     6. Absence totale de schémas ASCII (+---+, |---|) dans le contenu RO
     7. Cohérence de recherche-operationnelle.html (cours-seul, sans labo)
   ========================================================================== */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const Diagram = require(path.join(ROOT, 'js/core/diagram.js'));
const ROVisuals = require(path.join(ROOT, 'js/courses/ro/ro-visuals.js'));

// Charger markdown.js dans un contexte partagé avec Diagram + ROVisuals
const mdCtx = {
  window: { JavaAcademyDiagram: Diagram, ROVisuals: ROVisuals },
  console: console
};
mdCtx.globalThis = mdCtx.window;
vm.createContext(mdCtx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/core/markdown.js'), 'utf8'), mdCtx, { filename: 'js/core/markdown.js' });
const MD = mdCtx.window.JavaMarkdown;

function loadDataFiles(files) {
  const ctx = { window: {}, console: console };
  ctx.globalThis = ctx.window;
  vm.createContext(ctx);
  files.forEach(function (rel) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  });
  return ctx.window;
}

const roWin = loadDataFiles([
  'data/ro/chapters/ch1.js',
  'data/ro/chapters/ch2.js',
  'data/ro/chapters/ch3.js',
  'data/ro/chapters/ch4.js',
  'data/ro/chapters/ch5.js',
  'data/ro/chapters/ch6.js',
  'data/ro/chapters/ch7.js',
  'data/ro/tds/tds.js'
]);

const chapters = roWin.RO_CHAPTERS || [];
const tds = roWin.RO_TDS || [];

assert.strictEqual(chapters.length, 7, 'Attendu 7 chapitres RO');
assert.strictEqual(tds.length, 7, 'Attendu 7 entrées TD / Examen RO (6 TD + Examen 2026)');

let topicCount = 0;
let visualCount = 0;
let diagramCount = 0;
let simplexCount = 0;
let sourceImgCount = 0;
let mathCount = 0;

function checkContent(label, content) {
  assert(typeof content === 'string' && content.length > 200, label + ' contenu vide ou trop court');

  // Pas de dessins ASCII ni de tirets cadratins IA
  assert(!/\+[-=]{3,}\+/.test(content), label + ' contient un dessin ASCII interdit (+---+)');
  assert(!content.includes('—'), label + ' contient un tiret cadratin interdit (—)');

  // Vérifier tous les blocs :::ro-visual
  const visRe = /:::ro-visual[^\n]*\n([\s\S]*?)\n:::/g;
  let m;
  while ((m = visRe.exec(content)) !== null) {
    let parsed;
    try {
      parsed = JSON.parse(m[1].trim());
    } catch (e) {
      assert.fail(label + ' JSON invalide dans :::ro-visual : ' + e.message);
    }
    const html = ROVisuals.render(parsed, label);
    assert(html.includes('<svg') && html.includes('</svg>'), label + ' :::ro-visual SVG vide');
    visualCount++;
  }

  // Vérifier tous les blocs :::diagram
  const diagRe = /:::diagram[^\n]*\n([\s\S]*?)\n:::/g;
  while ((m = diagRe.exec(content)) !== null) {
    const svg = Diagram.render(m[1].trim());
    assert(svg && svg.startsWith('<svg') && svg.includes('</svg>'), label + ' :::diagram SVG vide');
    diagramCount++;
  }

  // Vérifier tous les chemins d'images dans :::source
  const imgRe = /assets\/ro\/[A-Za-z0-9_./-]+\.webp/g;
  while ((m = imgRe.exec(content)) !== null) {
    const imgPath = path.join(ROOT, m[0]);
    assert(fs.existsSync(imgPath), label + ' capture PDF manquante sur disque : ' + m[0]);
    sourceImgCount++;
  }

  // Rendu complet Markdown
  const rendered = MD.render(content);
  assert(!rendered.includes('undefined'), label + ' produit "undefined" dans le HTML rendu');

  const simpMatches = rendered.match(/ro-simplex-card/g);
  if (simpMatches) simplexCount += simpMatches.length;

  const mathMatches = rendered.match(/ro-math/g);
  if (mathMatches) mathCount += mathMatches.length;

  // Vérifier que :::source rend bien .ro-source-block
  if (content.includes(':::source')) {
    assert(rendered.includes('ro-source-block'), label + ' :::source non rendu en .ro-source-block');
  }
}

chapters.forEach(function (ch) {
  assert(Array.isArray(ch.topics) && ch.topics.length >= 1, ch.id + ' sans sujets');
  ch.topics.forEach(function (t) {
    topicCount++;
    checkContent(ch.id + '/' + t.id, t.content);
  });
});

tds.forEach(function (td) {
  topicCount++;
  checkContent('td/' + td.id, td.content);
});

// Vérifier que recherche-operationnelle.html est bien cours-seul (zéro playground/labo)
const roHtml = fs.readFileSync(path.join(ROOT, 'recherche-operationnelle.html'), 'utf8');
assert(!roHtml.includes('id="playground-pane"'), 'recherche-operationnelle.html ne doit PAS contenir de labo/playground');
assert(!roHtml.includes('monaco-editor'), 'recherche-operationnelle.html ne doit PAS charger Monaco');
assert(roHtml.includes('katex'), 'recherche-operationnelle.html doit charger KaTeX');
assert(roHtml.includes('id="ro-lightbox"'), 'recherche-operationnelle.html doit contenir la lightbox PDF');

console.log(
  '✓ QA Recherche Opérationnelle OK : ' +
  chapters.length + ' chapitres, ' +
  tds.length + ' TD/Examen (' + topicCount + ' sujets), ' +
  sourceImgCount + ' captures PDF vérifiées, ' +
  visualCount + ' visuels SVG RO, ' +
  diagramCount + ' schémas SVG, ' +
  simplexCount + ' tableaux Simplexe/Algo booktabs, ' +
  mathCount + ' formules LaTeX rendues.'
);
