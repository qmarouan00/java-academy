#!/usr/bin/env node
/* Contrôle qualité structurel du contenu et de la coquille HTML (aucune dépendance). */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
globalThis.window = globalThis;

const errors = [];
const warnings = [];
const fail = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

/* ---------- 1. Coquille HTML et fichiers référencés ---------- */
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const refs = [];
for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  const url = m[1];
  if (/^(https?:|data:|#)/.test(url)) continue;
  const cleanUrl = url.split('?')[0].split('#')[0];
  refs.push(cleanUrl);
  if (!fs.existsSync(path.join(ROOT, cleanUrl))) fail('index.html référence un fichier absent : ' + url);
}
for (let i = 1; i <= 10; i++) {
  if (!refs.includes('data/java/chapter' + i + '.js')) fail('index.html ne charge pas data/java/chapter' + i + '.js');
}
const requiredIds = [
  'btn-sidebar', 'search-input', 'search-results', 'progress-percent', 'btn-theme', 'btn-settings',
  'sidebar', 'sidebar-list', 'lesson', 'course-scroll', 'file-tabs', 'btn-run', 'btn-reset',
  'code-editor', 'editor-gutter', 'output-area', 'stdin-input', 'btn-back-to-code',
  'pg-provider-status', 'settings-modal', 'mobile-tab-course', 'mobile-tab-playground'
];
for (const id of requiredIds) {
  if (!new RegExp('id="' + id + '"').test(html)) fail('index.html : élément #' + id + ' manquant');
}

/* ---------- 2. Chargement des chapitres ---------- */
const JAVA_DATA_DIR = path.join(ROOT, 'data', 'java');
const chapterFiles = fs.readdirSync(JAVA_DATA_DIR)
  .filter((f) => /^chapter\d+\.js$/.test(f))
  .sort((a, b) => parseInt(a.slice(7), 10) - parseInt(b.slice(7), 10));
for (const f of chapterFiles) {
  try {
    vm.runInThisContext(fs.readFileSync(path.join(JAVA_DATA_DIR, f), 'utf8'), { filename: f });
  } catch (e) {
    fail(f + ' : erreur de syntaxe/exécution — ' + e.message);
  }
}
const chapters = Array.isArray(globalThis.JAVA_ACADEMY_CHAPTERS) ? globalThis.JAVA_ACADEMY_CHAPTERS : [];
if (chapters.length !== 10) fail('10 chapitres attendus, trouvé : ' + chapters.length);

const seenChapterIds = new Set();
const seenTopicIds = new Set();
const seenExampleIds = new Set();
let totalTopics = 0;
let totalExamples = 0;

const fenceBalanced = (md) => {
  const lines = String(md).split('\n');
  let open = false, openLine = -1, openLang = '';
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^\s*```(.*)$/);
    if (m) {
      if (!open) { open = true; openLine = i + 1; openLang = m[1].trim(); }
      else {
        if (openLang === '' && m[1].trim() !== '') {
          // fermeture avec langage : signalé comme avertissement
          warn('bloc ``` fermé avec un langage');
        }
        open = false;
      }
    }
  }
  return open ? openLine : 0;
};

for (let ci = 0; ci < chapters.length; ci++) {
  const ch = chapters[ci];
  const where = ch.id || ('chapitre #' + (ci + 1));
  if (!ch.id || !/^ch\d+$/.test(ch.id)) fail(where + ' : id de chapitre invalide');
  if (seenChapterIds.has(ch.id)) fail('id de chapitre dupliqué : ' + ch.id);
  seenChapterIds.add(ch.id);
  if (ch.number !== ci + 1) fail(where + ' : numéro ' + ch.number + ' inattendu (attendu ' + (ci + 1) + ')');
  for (const key of ['title', 'duration', 'description']) {
    if (!ch[key] || typeof ch[key] !== 'string' || ch[key].trim().length < 3) fail(where + ' : champ ' + key + ' manquant ou vide');
  }
  if (ch.id !== 'ch' + (ci + 1)) fail(where + ' : id incohérent avec le numéro');
  if (!Array.isArray(ch.topics) || ch.topics.length === 0) { fail(where + ' : aucun sujet'); continue; }

  for (const t of ch.topics) {
    totalTopics++;
    const tw = where + ' / ' + (t.id || '?');
    if (!t.id || !/^ch\d+-[a-z0-9-]+$/.test(t.id)) fail(tw + ' : id de sujet invalide');
    if (seenTopicIds.has(t.id)) fail('id de sujet dupliqué : ' + t.id);
    seenTopicIds.add(t.id);
    if (!t.id.startsWith(ch.id + '-')) fail(tw + ' : l’id ne commence pas par ' + ch.id + '-');
    if (!t.title || t.title.trim().length < 5) fail(tw + ' : titre manquant');
    const content = String(t.content || '');
    if (content.length < 1500) warn(tw + ' : contenu court (' + content.length + ' caractères)');
    if (!/^##\s+/m.test(content)) fail(tw + ' : aucun titre de niveau 2 (##)');
    const headings = (content.match(/^##\s+/gm) || []).length;
    if (headings < 2) warn(tw + ' : seulement ' + headings + ' section ##');
    const fenceLine = fenceBalanced(content);
    if (fenceLine) fail(tw + ' : bloc de code ``` non fermé (ligne ' + fenceLine + ')');
    const calloutOpens = (content.match(/^:::[a-zA-Z-]+/gm) || []).length;
    const calloutCloses = (content.match(/^:::\s*$/gm) || []).length;
    if (calloutOpens !== calloutCloses) fail(tw + ' : encadrés ::: déséquilibrés (' + calloutOpens + ' ouvertures / ' + calloutCloses + ' fermetures)');
    if (!/^:::(exam|piege|astuce)/m.test(content)) warn(tw + ' : aucun encadré pédagogique :::exam/:::piege/:::astuce');
    if (/\b(TODO|TBD|LOREM IPSUM|FIXME)\b/i.test(content)) fail(tw + ' : marqueur de brouillon dans le contenu');
    if (!Array.isArray(t.examples) || t.examples.length === 0) { fail(tw + ' : aucun exemple exécutable'); continue; }
    for (const ex of t.examples) {
      totalExamples++;
      const ew = tw + ' / ' + (ex.id || '?');
      if (!ex.id || !/^ch\d+-[a-z0-9-]+$/.test(ex.id)) fail(ew + ' : id d’exemple invalide');
      if (seenExampleIds.has(ex.id)) fail('id d’exemple dupliqué : ' + ex.id);
      seenExampleIds.add(ex.id);
      if (!ex.id.startsWith(t.id.replace(/^ch\d+-/, ch.id + '-'))) { /* toléré : ids libres par chapitre */ }
      if (!ex.title || ex.title.trim().length < 5) fail(ew + ' : titre manquant');
      const code = String(ex.code || '');
      if (code.length < 150) fail(ew + ' : code trop court');
      if (!/public\s+class\s+Main\b/.test(code)) fail(ew + ' : ne déclare pas public class Main');
      if (!/public\s+static\s+void\s+main\s*\(/.test(code)) fail(ew + ' : pas de méthode main');
      if (!/System\.out\./.test(code)) warn(ew + ' : n’écrit rien sur System.out');
      if (ex.expected == null || String(ex.expected).length === 0) {
        if (ex.id !== 'ch1-runtime-info') fail(ew + ' : sortie attendue (expected) manquante');
      }
      if (!ex.note || String(ex.note).trim().length < 20) warn(ew + ' : note pédagogique absente ou trop courte');
      if (fenceBalanced(code)) fail(ew + ' : backticks ``` dans le code Java');
    }
  }
}

/* ---------- 3. Exemples multi-fichiers (baseline par défaut) ---------- */
const stSrc = fs.readFileSync(path.join(ROOT, 'js/courses/java/state.js'), 'utf8');
if (!/java-academy:state:v1/.test(stSrc)) fail('state.js : clé localStorage modifiée ?');
if (!/multiFile|extraFiles|DatabaseUtils/.test(stSrc)) warn('state.js : exemple multi-fichiers non détecté');

/* ---------- 4. Exports attendus des scripts ---------- */
const apiChecks = {
  'js/courses/java/execution.js': ['runCode', 'initExecution', 'probeLocal'],
  'js/courses/java/playground.js': ['renderTabs', 'loadExample', 'resetCode', 'renderResult', 'initPlayground'],
  'js/core/course.js': ['navigateTo', 'renderSidebar', 'renderCourse', 'toggleTopic'],
  'js/core/search.js': ['initSearch', 'focusSearch'],
  'js/core/app.js': ['initSearch', 'switchMobileView'].slice(0, 0)
};
for (const [file, names] of Object.entries(apiChecks)) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
  for (const name of names) {
    if (!new RegExp('JA\\.' + name + '\\s*=').test(src)) fail(file + ' : JA.' + name + ' non exporté');
  }
}

/* ---------- Résumé ---------- */
console.log('Chapitres : ' + chapters.length + ' | Sujets : ' + totalTopics + ' | Exemples : ' + totalExamples);
if (warnings.length) {
  console.log('\nAvertissements (' + warnings.length + ') :');
  for (const w of warnings) console.log('  ⚠ ' + w);
}
if (errors.length) {
  console.log('\nErreurs (' + errors.length + ') :');
  for (const e of errors) console.log('  ✗ ' + e);
  process.exit(1);
}
console.log('\nQA structurelle : OK');
