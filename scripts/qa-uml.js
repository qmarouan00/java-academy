#!/usr/bin/env node
/* ==========================================================================
   COO en UML (M353) — Suite de vérification automatisée (QA & Modèles)
   Vérifie en Node (zéro dépendance) :
     1. Chargement des 6 chapitres, 4 TD, 5 TP et UML_MODELS
     2. Parsing, validation et rendu SVG de TOUS les blocs :::diagram et gabarits
     3. Conformité 100 % des solutions TD/TP face au UmlValidator déterministe
     4. Détection des pièges UML («extend» inversé, composition *-- invalide)
     5. Génération Squelette Java (UmlJavaExport) sur les diagrammes de classes
     6. Validité de chaque lien croisé java.html#<topicId> contre data/java/
     7. Présence de l'avertissement non officiel sur TD4 et TP3–TP5
   ========================================================================== */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const Diagram = require(path.join(ROOT, 'js/core/diagram.js'));
const Validator = require(path.join(ROOT, 'js/courses/uml/uml-validator.js'));
const JavaExport = require(path.join(ROOT, 'js/courses/uml/java-export.js'));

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

function extractDiagramBlocks(md) {
  const blocks = [];
  const re = /:::diagram\s*\n([\s\S]*?)\n:::/g;
  let m;
  while ((m = re.exec(String(md || ''))) !== null) {
    blocks.push(m[1]);
  }
  return blocks;
}

function extractJavaCrossLinks(md) {
  const links = [];
  const re = /\]\(java\.html#([a-z0-9-]+)\)/g;
  let m;
  while ((m = re.exec(String(md || ''))) !== null) {
    links.push(m[1]);
  }
  return links;
}

// 1. Charger tout le curriculum COO en UML
const umlWin = loadDataFiles([
  'data/coo-uml/chapters/ch1.js',
  'data/coo-uml/chapters/ch2.js',
  'data/coo-uml/chapters/ch3.js',
  'data/coo-uml/chapters/ch4.js',
  'data/coo-uml/chapters/ch5.js',
  'data/coo-uml/chapters/ch6.js',
  'data/coo-uml/labs/tds.js',
  'data/coo-uml/labs/tps.js',
  'data/coo-uml/models.js'
]);

const chapters = umlWin.UML_CHAPTERS || [];
const tds = umlWin.UML_TDS || [];
const tps = umlWin.UML_TPS || [];
const models = umlWin.UML_MODELS || {};

assert.strictEqual(chapters.length, 6, 'Attendu 6 chapitres UML');
assert.strictEqual(tds.length, 4, 'Attendu 4 TD UML');
assert.strictEqual(tps.length, 5, 'Attendu 5 TP UML');
assert.strictEqual((models.templates || []).length, 7, 'Attendu 7 gabarits UML');

// 2. Collecter tous les topic IDs valides de Java Avancé pour vérifier les cross-links
const javaFiles = fs.readdirSync(path.join(ROOT, 'data/java'))
  .filter(function (f) { return /^chapter\d+\.js$/.test(f); })
  .map(function (f) { return 'data/java/' + f; });
const javaWin = loadDataFiles(javaFiles);
const javaTopicIds = new Set();
(javaWin.JAVA_ACADEMY_CHAPTERS || []).forEach(function (ch) {
  javaTopicIds.add(ch.id);
  (ch.topics || []).forEach(function (t) { javaTopicIds.add(t.id); });
});

let diagramCount = 0;
let crossLinkCount = 0;

function checkMarkdown(label, md) {
  extractDiagramBlocks(md).forEach(function (src, i) {
    assert(Diagram.isStructuredSpec(src), label + ' diagram #' + (i + 1) + ' non reconnu');
    const spec = Diagram.parse(src);
    assert(spec, label + ' diagram #' + (i + 1) + ' parse null');
    const v = Diagram.validateSpec(spec);
    assert(v.valid, label + ' diagram #' + (i + 1) + ' invalide : ' + v.reason);
    const svg = Diagram.render(src);
    assert(svg.startsWith('<svg') && svg.includes('</svg>'), label + ' diagram #' + (i + 1) + ' SVG vide');
    diagramCount++;
  });
  extractJavaCrossLinks(md).forEach(function (anchor) {
    assert(javaTopicIds.has(anchor), label + ' lien croisé cassé vers java.html#' + anchor);
    crossLinkCount++;
  });
}

// 3. Vérifier chapitres, sampleUml, TD et TP
chapters.forEach(function (ch) {
  assert(ch.topics && ch.topics.length >= 3, ch.id + ' doit contenir au moins 3 sujets');
  ch.topics.forEach(function (t) {
    checkMarkdown(ch.id + '/' + t.id, t.content);
    if (t.sampleUml) {
      const svg = Diagram.render(t.sampleUml);
      assert(svg.startsWith('<svg'), ch.id + '/' + t.id + ' sampleUml SVG vide');
      diagramCount++;
    }
  });
});

tds.forEach(function (td) {
  (td.exercises || []).forEach(function (ex) {
    checkMarkdown(td.id + '/' + ex.id, ex.statement + '\n' + ex.correction);
    if (!td.official) {
      assert(/non officielle/i.test(ex.correction), td.id + '/' + ex.id + ' doit afficher un avertissement non officiel');
    }
  });
});

tps.forEach(function (tp) {
  (tp.tasks || []).forEach(function (task) {
    checkMarkdown(tp.id + '/' + task.id, task.statement + '\n' + task.correction);
    if (!tp.official) {
      assert(/non officielle/i.test(task.correction), tp.id + '/' + task.id + ' doit afficher un avertissement non officiel');
    }
  });
});

// 4. Vérifier les 7 gabarits UML
(models.templates || []).forEach(function (tpl) {
  const svg = Diagram.render(tpl.code);
  assert(svg.startsWith('<svg'), 'Gabarit ' + tpl.id + ' SVG vide');
  diagramCount++;
});

// 5. Vérifier tous les exercices TD/TP (starter + solution 100% conforme + export Java sur class)
const exMap = models.exercises || {};
const exKeys = Object.keys(exMap);
assert(exKeys.length >= 16, 'Attendu au moins 16 exercices vérifiables');
let javaExportTested = 0;

exKeys.forEach(function (id) {
  const ex = exMap[id];
  const svgStart = Diagram.render(ex.starter);
  assert(svgStart.startsWith('<svg'), 'Starter ' + id + ' SVG vide');
  const svgSol = Diagram.render(ex.solution);
  assert(svgSol.startsWith('<svg'), 'Solution ' + id + ' SVG vide');
  const report = Validator.validate(ex.solution, ex);
  assert.strictEqual(report.ok, true, 'Solution ' + id + ' échoue le validateur :\n' + report.summaryText);
  if (ex.expectedType === 'class') {
    const j = JavaExport.generate(ex.solution);
    assert.strictEqual(j.supported, true, 'JavaExport doit supporter ' + id);
    assert(j.code.includes('public '), 'JavaExport ' + id + ' code Java vide');
    javaExportTested++;
  }
});

// 6. Tests anti-faux-positifs du validateur (pièges d'examen)
const badExtend = [
  'type: usecase',
  'system "Borne"',
  'actor Client',
  'uc cmd "Commander sur place"',
  'uc retirer "Retirer produits"',
  'uc code "Saisir code client"',
  'uc payer "Procéder au paiement"',
  'Client -- cmd',
  'Client -- retirer',
  'retirer ..> code : «include»',
  'retirer ..> payer : «extend»' // INVERSÉ !
].join('\n');
const badExtReport = Validator.validate(badExtend, exMap['td1-ex1-borne']);
assert.strictEqual(badExtReport.ok, false, 'Un «extend» inversé doit échouer le validateur');
assert(/invers/i.test(badExtReport.summaryText), 'Le validateur doit signaler le sens inversé du «extend»');

const badComp = 'type: class\nclass A\nclass B\nA "*" *-- "1..*" B';
const badCompReport = Validator.validate(badComp, null);
assert.strictEqual(badCompReport.ok, false, 'Une composition avec multiplicité "*" côté composite doit être rejetée');

const nonClassJava = JavaExport.generate(exMap['td1-ex1-borne'].solution);
assert.strictEqual(nonClassJava.supported, false, 'JavaExport ne doit pas traduire un diagramme de cas d’utilisation');

console.log(
  '✓ QA COO en UML OK : ' +
  chapters.length + ' chapitres, ' +
  tds.length + ' TD, ' +
  tps.length + ' TP, ' +
  diagramCount + ' schémas SVG vérifiés, ' +
  exKeys.length + ' exercices validés à 100%, ' +
  javaExportTested + ' exports Java vérifiés, ' +
  crossLinkCount + ' liens croisés Java vérifiés.'
);
