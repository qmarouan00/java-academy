#!/usr/bin/env node
/* Test de bout en bout de Java Academy via WebDriver brut (geckodriver + Firefox headless). */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const BASE = process.env.JA_URL || 'http://127.0.0.1:3333/java.html';
const WD = process.env.WD_URL || 'http://127.0.0.1:4444';
const ROOT = path.join(__dirname, '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------- Prérequis : serveur applicatif + WebDriver ------------------- */
let geckoChild = null;

async function ping(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs || 1500);
  try {
    const res = await fetch(url, { signal: controller.signal });
    return res.ok;
  } catch (_e) {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function findExecutable(candidates) {
  for (const c of candidates) {
    if (!c) continue;
    if (c.indexOf('/') !== -1 || c.indexOf('\\') !== -1) {
      try { fs.accessSync(c, fs.constants.X_OK); return c; } catch (_e) { /* suivant */ }
      continue;
    }
    for (const dir of String(process.env.PATH || '').split(path.delimiter)) {
      if (!dir) continue;
      const p = path.join(dir, c);
      try { fs.accessSync(p, fs.constants.X_OK); return p; } catch (_e) { /* suivant */ }
    }
  }
  return null;
}

function findGeckodriver() {
  const home = os.homedir();
  return findExecutable([
    process.env.GECKODRIVER,
    'geckodriver',
    path.join(home, '.local', 'bin', 'geckodriver'),
    path.join(home, 'bin', 'geckodriver'),
    '/usr/local/bin/geckodriver',
    '/usr/bin/geckodriver'
  ]);
}

async function ensureAppServer() {
  if (await ping(BASE, 2500)) return;
  throw new Error(
    'Serveur Java Academy injoignable sur ' + BASE + '\n' +
    '  → Lancez d’abord le serveur dans un autre terminal : node server.js\n' +
    '    (ou définissez JA_URL pour cibler une autre instance).'
  );
}

async function ensureWebDriver() {
  if (await ping(WD + '/status', 1500)) return;
  let u;
  try { u = new URL(WD); } catch (_e) { u = null; }
  if (!u || !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname)) {
    throw new Error('WebDriver injoignable sur ' + WD + '\n  → Démarrez geckodriver à cette adresse ou vérifiez WD_URL.');
  }
  const bin = findGeckodriver();
  if (!bin) {
    throw new Error(
      'WebDriver injoignable sur ' + WD + ' et geckodriver introuvable.\n' +
      '  → Installez geckodriver (https://github.com/mozilla/geckodriver/releases) dans le PATH ou ~/.local/bin,\n' +
      '    ou définissez GECKODRIVER=/chemin/vers/geckodriver pour que ce script le démarre automatiquement\n' +
      '    (sinon démarrez-le manuellement : geckodriver --port 4444).'
    );
  }
  const port = u.port || '4444';
  console.log('Démarrage automatique de geckodriver (' + bin + ' --port ' + port + ')…');
  geckoChild = spawn(bin, ['--port', port], { stdio: 'ignore' });
  geckoChild.on('error', function () { /* signalé par le délai ci-dessous */ });
  const end = Date.now() + 10000;
  while (Date.now() < end) {
    if (await ping(WD + '/status', 800)) return;
    await sleep(150);
  }
  stopGeckodriver();
  throw new Error('geckodriver n’a pas répondu sur ' + WD + ' dans les 10 s.');
}

function stopGeckodriver() {
  if (geckoChild && !geckoChild.killed) {
    try { geckoChild.kill('SIGTERM'); } catch (_e) { /* ignoré */ }
  }
  geckoChild = null;
}

async function wd(method, p, body, raw) {
  const res = await fetch(WD + p, {
    method,
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await res.text();
  if (raw) return text;
  let json;
  try { json = JSON.parse(text); } catch (_e) { throw new Error('Réponse WebDriver illisible : ' + text.slice(0, 200)); }
  if (!res.ok || (json.value && json.value.error)) {
    throw new Error('WebDriver ' + method + ' ' + p + ' -> ' + res.status + ' ' + text.slice(0, 300));
  }
  // Les endpoints classiques renvoient { value: ... } ; /session renvoie { value: { sessionId, capabilities } }
  return json.value;
}

const HELPERS = `
window.__t = {
  q: function (s) { return document.querySelector(s); },
  qa: function (s) { return Array.from(document.querySelectorAll(s)); },
  txt: function (s) { var el = document.querySelector(s); return el ? (el.textContent || '').replace(/\\s+/g, ' ').trim() : ''; },
  click: function (s) { var el = document.querySelector(s); if (!el) throw new Error('élément absent : ' + s); el.click(); return true; },
  setEditor: function (code) { var ta = document.querySelector('#code-editor'); ta.value = code; ta.dispatchEvent(new Event('input', { bubbles: true })); return ta.value.length; },
  getEditor: function () { return document.querySelector('#code-editor').value; },
  setStdin: function (v) { var el = document.querySelector('#stdin-input'); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); return el.value; },
  setInput: function (sel, v, ev) { var el = document.querySelector(sel); el.value = v; el.dispatchEvent(new Event(ev || 'input', { bubbles: true })); return el.value; },
  setSelect: function (sel, v) { var el = document.querySelector(sel); el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); return el.value; },
  key: function (target, key, opts) { var el = typeof target === 'string' ? document.querySelector(target) : target; el.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: key, bubbles: true, cancelable: true }, opts || {}))); return true; },
  done: function () { return !JA.state.running && !!document.querySelector('#output-area .run-badge') && !document.querySelector('#output-area .run-badge.running'); }
};
true;`;

let sid = null;
let passed = 0;
const failures = [];

async function js(script, args) {
  return wd('POST', '/session/' + sid + '/execute/sync', { script, args: args || [] });
}
async function inject() { await js(HELPERS); }

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion échouée');
}

async function waitFor(desc, script, timeout, interval) {
  timeout = timeout || 15000;
  interval = interval || 120;
  const end = Date.now() + timeout;
  let last;
  while (Date.now() < end) {
    last = await js(script);
    if (last) return last;
    await sleep(interval);
  }
  throw new Error('délai dépassé en attendant : ' + desc + ' (dernier : ' + JSON.stringify(last) + ')');
}

async function waitLoaded() {
  await waitFor('chargement de l’application', "return document.readyState === 'complete' && !!window.JA && !!JA.COURSE && JA.COURSE.length === 10 && !!document.querySelector('#lesson') && document.querySelector('#lesson').textContent.length > 500;", 20000);
  await sleep(120);
  await inject();
}

async function reload() {
  await wd('POST', '/session/' + sid + '/refresh', {});
  await waitLoaded();
}

async function waitDone(timeout) {
  await waitFor('fin d’exécution', "return window.__t.done();", timeout || 20000, 150);
  return js("return window.__t.txt('#output-area');");
}

async function triggerRun(selector, timeout) {
  await js("window.__t.click(arguments[0]); return true;", [selector || '#btn-run']);
  await sleep(90);
  return waitDone(timeout);
}

async function screenshot() {
  const raw = await wd('GET', '/session/' + sid + '/screenshot', undefined, true);
  const json = JSON.parse(raw);
  if (!json.value) throw new Error('capture d’écran vide');
  return Buffer.from(json.value, 'base64');
}

let failed = 0;
let skipped = 0;
async function test(name, fn) {
  try {
    const res = await fn();
    if (res && res.skip) {
      skipped++;
      console.log('SKIP  ' + name + ' :: ' + res.skip);
      return;
    }
    passed++;
    console.log('PASS  ' + name);
  } catch (e) {
    failed++;
    failures.push({ name, error: e && e.message ? e.message : String(e) });
    console.log('FAIL  ' + name + ' :: ' + (e && e.message ? e.message : e));
  }
}

async function main() {
  await ensureAppServer();
  await ensureWebDriver();
  const sess = await wd('POST', '/session', {
    capabilities: {
      alwaysMatch: {
        browserName: 'firefox',
        'moz:firefoxOptions': { args: ['-headless', '--width=1440', '--height=900'] }
      }
    }
  });
  sid = sess.sessionId;
  console.log('Session WebDriver : ' + sid);

  await wd('POST', '/session/' + sid + '/url', { url: BASE });
  await waitLoaded();
  // Démarrage propre : purge du localStorage puis rechargement
  await js("localStorage.clear(); window.location.hash = ''; return true;");
  await reload();

  const COURSE_META = await js("return { total: JA.COURSE.reduce(function (n, c) { return n + c.topics.length; }, 0), ch1: JA.COURSE[0].topics.length, ch3: JA.COURSE[2].topics.length, dist: JA.COURSE.map(function (c) { return c.number + ':' + c.topics.length; }).join(',') };");

  /* ------------------------------------------------------------------ */
  await test('Coquille : titre, 10 modules, sujets, progression initiale', async () => {
    const r = await js(`return {
      title: document.title,
      modules: document.querySelectorAll('.module').length,
      topics: document.querySelectorAll('.topic-link').length,
      stats: __t.txt('#sidebar-stats'),
      fraction: __t.txt('#progress-fraction'),
      percent: __t.txt('#progress-percent'),
      sections: document.querySelectorAll('#lesson .topic-section').length,
      lessonTitle: __t.txt('#lesson h1')
    };`);
    assert(/Java Academy/.test(r.title), 'titre inattendu : ' + r.title);
    assert(r.modules === 10, 'modules = ' + r.modules);
    assert(r.topics === COURSE_META.total, 'sujets sidebar = ' + r.topics);
    assert(r.stats === COURSE_META.total + ' sujets · 10 modules', 'stats = ' + r.stats);
    assert(r.fraction === '0/' + COURSE_META.total, 'fraction = ' + r.fraction);
    assert(r.percent === '0%', 'percent = ' + r.percent);
    assert(r.sections === COURSE_META.ch1, 'sections ch1 = ' + r.sections);
    assert(/Fondamentaux de Java/.test(r.lessonTitle), 'titre leçon = ' + r.lessonTitle);
  });

  await test('Leçon Markdown rendue : titres, encadrés, blocs de code, tableaux', async () => {
    const r = await js(`return {
      h2: document.querySelectorAll('#lesson .topic-section h2').length,
      h3: document.querySelectorAll('#lesson .topic-section h3').length,
      callouts: document.querySelectorAll('#lesson .callout').length,
      exam: document.querySelectorAll('#lesson .callout-exam').length,
      code: document.querySelectorAll('#lesson .code-block').length,
      tables: document.querySelectorAll('#lesson table').length,
      lists: document.querySelectorAll('#lesson ul, #lesson ol').length,
      exampleCards: document.querySelectorAll('#lesson .example-card').length,
      rawFences: /\`\`\`/.test(__t.txt('#lesson')),
      rawCallouts: /:::(exam|piege|astuce|diagram)/.test(__t.txt('#lesson'))
    };`);
    assert(r.h2 === COURSE_META.ch1 && r.h3 >= 10, 'titres insuffisants : ' + JSON.stringify(r));
    assert(r.callouts >= 10, 'encadrés = ' + r.callouts);
    assert(r.exam >= 5, 'encadrés exam = ' + r.exam);
    assert(r.code >= 10, 'blocs de code = ' + r.code);
    assert(r.tables >= 2, 'tableaux = ' + r.tables);
    assert(r.lists >= 10, 'listes = ' + r.lists);
    assert(r.exampleCards === COURSE_META.ch1, 'cartes d’exemple ch1 = ' + r.exampleCards);
    assert(!r.rawFences, 'backticks ``` bruts visibles dans la leçon');
    assert(!r.rawCallouts, 'balises ::: brutes visibles dans la leçon');
  });

  await test('Onglets du playground : src/Main.java, src/DatabaseUtils.java et console', async () => {
    const r = await js(`return {
      tabs: __t.qa('#file-tabs .file-tab').map(function (b) { return { tab: b.dataset.tab, text: b.textContent.replace(/\\s+/g, ' ').trim(), active: b.classList.contains('is-active') }; }),
      editorHasScanner: __t.getEditor().indexOf('new Scanner(System.in)') !== -1,
      chip: __t.txt('#editor-example-label'),
      label: __t.txt('#editor-file-label'),
      stdin: __t.txt('#stdin-input'),
      consoleVisible: !!document.querySelector('#console-view') && !document.querySelector('#console-view').classList.contains('is-collapsed')
    };`);
    assert(r.tabs.length === 2, 'onglets = ' + r.tabs.length);
    assert(r.tabs[0].tab === 'src/Main.java' && r.tabs[0].active, 'src/Main.java non actif');
    assert(r.tabs[1].tab === 'src/DatabaseUtils.java', 'src/DatabaseUtils.java absent');
    assert(r.consoleVisible, 'console repliée au démarrage');
    assert(r.editorHasScanner, 'l’éditeur ne contient pas le code Scanner par défaut');
    assert(/Scanner & DatabaseUtils/.test(r.chip), 'chip exemple = ' + r.chip);
    assert(r.label === 'Main.java', 'label = ' + r.label);
  });

  await test('Détection du serveur local (/api/health) : statut « Serveur local »', async () => {
    const txt = await waitFor('statut serveur local', "return /Serveur local/.test(__t.txt('#pg-provider-text')) ? __t.txt('#pg-provider-text') : '';", 10000);
    const local = await js("return { ok: JA.runtime.localAvailable, java: JA.runtime.localJavaVersion };");
    assert(local.ok === true, 'localAvailable = ' + local.ok);
    assert(/javac|JDK|\d+/.test(txt), 'statut inattendu : ' + txt);
  });

  await test('Exécution de l’exemple par défaut (multi-fichiers + Scanner) : sortie conforme', async () => {
    const out = await triggerRun('#btn-run', 20000);
    assert(/Exécution réussie/.test(out), 'badge succès absent : ' + out.slice(0, 200));
    assert(/Conforme à l’attendu/.test(out), 'badge conformité absent');
    assert(/Bonjour, Yassine !/.test(out), 'stdout attendu absent');
    assert(/={42}/.test(out), 'DatabaseUtils.repeter non exécuté');
    const r = await js(`return {
      activeTab: JA.state.activeTab,
      editorHidden: document.querySelector('#editor-view').hidden,
      consoleHidden: document.querySelector('#console-view').hidden,
      consoleCollapsed: document.querySelector('#console-view').classList.contains('is-collapsed'),
      stdin: document.querySelector('#stdin-input').value,
      status: __t.txt('#output-area .run-status'),
      provider: __t.txt('#pg-provider-text')
    };`);
    assert(r.activeTab === 'src/Main.java', 'onglet actif = ' + r.activeTab);
    assert(r.editorHidden === false && r.consoleHidden === false && r.consoleCollapsed === false, 'éditeur et console non visibles');
    assert(r.stdin === 'Yassine', 'stdin = ' + r.stdin);
    assert(/javac|JDK/i.test(r.status), 'moteur affiché = ' + r.status);
  });

  await test('Navigation entre onglets et console : DatabaseUtils.java, Main.java, Console', async () => {
    await js("__t.click('[data-tab=\"src/DatabaseUtils.java\"]'); return true;");
    await sleep(80);
    let r = await js("return { v: __t.getEditor(), label: __t.txt('#editor-file-label'), active: JA.state.activeTab };");
    assert(r.label === 'DatabaseUtils.java' && r.active === 'src/DatabaseUtils.java', 'onglet DatabaseUtils non actif');
    assert(/class DatabaseUtils/.test(r.v), 'contenu DatabaseUtils.java inattendu');
    await js("__t.click('[data-tab=\"src/Main.java\"]'); return true;");
    await sleep(80);
    r = await js("return { v: __t.getEditor(), label: __t.txt('#editor-file-label'), active: JA.state.activeTab, gutter: __t.txt('#editor-gutter') };");
    assert(r.label === 'Main.java' && r.active === 'src/Main.java', 'onglet Main.java non actif');
    assert(/public class Main/.test(r.v), 'contenu Main.java inattendu');
    assert(/\n/.test(r.gutter) || r.gutter.split(/\s+/).length > 5, 'numéros de ligne absents');
    r = await js("return { editorVisible: !document.querySelector('#editor-view').hidden, consoleExists: !!document.querySelector('#console-view'), collapsed: document.querySelector('#console-view').classList.contains('is-collapsed') };");
    assert(r.editorVisible && r.consoleExists && !r.collapsed, 'éditeur ou console non visible');
    await js("__t.click('#btn-console-toggle'); return true;");
    await sleep(100);
    r = await js("return { collapsed: document.querySelector('#console-view').classList.contains('is-collapsed'), editorVisible: !document.querySelector('#editor-view').hidden };");
    assert(r.collapsed === true && r.editorVisible, 'repli de la console échoué');
    await js("__t.click('#btn-console-toggle'); return true;");
    await sleep(100);
    r = await js("return { collapsed: document.querySelector('#console-view').classList.contains('is-collapsed') };");
    assert(r.collapsed === false, 'dépli de la console échoué');
  });

  await test('Erreur de compilation : badge, rapport javac et indices', async () => {
    await js("__t.click('[data-tab=\"src/Main.java\"]'); return true;");
    await sleep(60);
    await js("__t.setEditor('public class Main {\\n    public static void main(String[] args) {\\n        int x = ;\\n    }\\n}\\n'); return true;");
    const out = await triggerRun('#btn-run', 20000);
    assert(/Erreur de compilation/.test(out), 'badge erreur de compilation absent : ' + out.slice(0, 200));
    assert(/\\berror\\b|erreur|illegal start|not a statement|';' expected/i.test(out), 'rapport javac absent');
    const r = await js("return { errBadge: !!document.querySelector('#output-area .run-badge.err'), compileLabel: __t.txt('#output-area .output-section-label.err'), dirty: !document.querySelector('#editor-dirty').hidden, status: __t.txt('#output-area .run-status') };");
    assert(r.errBadge, 'badge .err absent');
    assert(/Erreur de compilation|compile/i.test(r.compileLabel), 'libellé compilation = ' + r.compileLabel);
    assert(r.dirty, 'indicateur modifié non affiché');
    assert(/javac|JDK/i.test(r.status), 'statut moteur = ' + r.status);
  });

  await test('Réinitialiser : restaure le code, l’entrée standard et la console', async () => {
    await js("__t.click('#btn-reset'); return true;");
    await sleep(150);
    const r = await js(`return {
      editor: __t.getEditor(),
      activeTab: JA.state.activeTab,
      stdin: JA.state.stdin,
      stdinInput: document.querySelector('#stdin-input').value,
      dirtyHidden: document.querySelector('#editor-dirty').hidden,
      placeholder: !!document.querySelector('#output-area .output-empty'),
      tabCount: __t.qa('#file-tabs .file-tab').length
    };`);
    assert(/Scanner sc = new Scanner\(System\.in\)/.test(r.editor), 'code non restauré');
    assert(r.activeTab === 'src/Main.java', 'onglet actif = ' + r.activeTab);
    assert(r.stdin === 'Yassine' && r.stdinInput === 'Yassine', 'stdin non restauré');
    assert(r.dirtyHidden === true, 'indicateur modifié toujours visible');
    assert(r.placeholder === true, 'console non réinitialisée');
    assert(r.tabCount === 2, 'onglets = ' + r.tabCount);
  });

  await test('Erreur d’exécution : ArrayIndexOutOfBoundsException et conseil pédagogique', async () => {
    await js("__t.setEditor('public class Main {\\n    public static void main(String[] args) {\\n        int[] t = new int[2];\\n        System.out.println(t[3]);\\n    }\\n}\\n'); return true;");
    const out = await triggerRun('#btn-run', 20000);
    assert(/Erreur d[’']exécution/.test(out), 'badge erreur d’exécution absent : ' + out.slice(0, 200));
    assert(/ArrayIndexOutOfBoundsException/.test(out), 'stderr attendu absent');
    const r = await js("return { hint: __t.txt('#output-area .output-hint'), stderr: __t.txt('#output-area .output-pre.stderr') };");
    assert(r.hint.length > 10, 'indice pédagogique absent');
    assert(/ArrayIndexOutOfBoundsException/.test(r.stderr), 'bloc stderr absent');
    await js("__t.click('#btn-reset'); return true;");
    await sleep(150);
  });

  await test('Scanner : entrée modifiée → « Différente de l’attendu »', async () => {
    await js("__t.click('#btn-toggle-stdin'); return true;");
    await sleep(80);
    await js("__t.setStdin('Autre'); return true;");
    const out = await triggerRun('#btn-run', 20000);
    assert(/Bonjour, Autre !/.test(out), 'sortie avec l’entrée simulée absente');
    assert(/Exécution réussie/.test(out), 'badge succès absent');
    assert(/Différente de l’attendu/.test(out), 'badge de non-conformité absent');
    const r = await js("return { warn: !!document.querySelector('#output-area .run-badge.warn'), match: JA.runtime.lastOutputText };");
    assert(r.warn, 'badge .warn absent');
    await js("__t.click('#btn-reset'); return true;");
    await sleep(150);
    const st = await js("return { stdin: JA.state.stdin, input: document.querySelector('#stdin-input').value };");
    assert(st.stdin === 'Yassine' && st.input === 'Yassine', 'stdin non restauré après reset');
  });

  await test('Barre latérale : ouverture du chapitre 3 et navigation par sujet', async () => {
    await js("__t.click('.module-row[data-open-chapter=\"ch3\"]'); return true;");
    await waitFor('chapitre 3 rendu', "return JA.currentChapter().id === 'ch3' && /API Java et programmation avancée/i.test(document.querySelector('#lesson').textContent);", 8000);
    const r = await js(`return {
      title: __t.txt('#lesson h1'),
      activeModule: document.querySelector('.module[data-module=\"ch3\"]').classList.contains('is-active'),
      sections: document.querySelectorAll('#lesson .topic-section').length,
      ch3Links: document.querySelectorAll('.topic-link[data-topic-chapter=\"ch3\"]').length
    };`);
    assert(/API Java et programmation avancée/i.test(r.title), 'titre ch3 = ' + r.title);
    assert(r.activeModule, 'module ch3 non actif');
    assert(r.sections === COURSE_META.ch3, 'sections ch3 = ' + r.sections);
    assert(r.ch3Links === COURSE_META.ch3, 'liens ch3 = ' + r.ch3Links);
    await js("__t.click('[data-topic-link=\"ch3-generics\"]'); return true;");
    await waitFor('sujet ch3-generics actif', "return JA.state.activeTopicId === 'ch3-generics' && !!document.querySelector('#topic-ch3-generics');", 6000);
    const active = await js("return { link: document.querySelector('[data-topic-link=\"ch3-generics\"]').classList.contains('is-active'), pill: document.querySelector('[data-topic-pill=\"ch3-generics\"]').classList.contains('is-active') };");
    assert(active.link && active.pill, 'sujet actif non mis en évidence : ' + JSON.stringify(active));
  });

  await test('Exécuter un exemple depuis la leçon (ch3-generics-demo)', async () => {
    const out = await triggerRun('[data-run-example="ch3-generics-demo"]', 20000);
    assert(/Exécution réussie/.test(out), 'badge succès absent : ' + out.slice(0, 200));
    assert(/Boîte : Java/.test(out), 'sortie attendue absente');
    assert(/Somme des entiers : 60\.0/.test(out), 'sortie attendue incomplète');
    assert(/Conforme à l’attendu/.test(out), 'badge conformité absent');
    const r = await js(`return {
      tabs: __t.qa('#file-tabs .file-tab').map(function (b) { return b.dataset.tab; }),
      activeTab: JA.state.activeTab,
      exampleId: JA.state.baseline.exampleId,
      chipHidden: document.querySelector('#editor-example-label').hidden,
      chip: __t.txt('#editor-example-label'),
      provider: __t.txt('#output-area .run-status')
    };`);
    assert(r.tabs.length === 1 && r.tabs[0] === 'src/Main.java', 'onglets après chargement = ' + JSON.stringify(r.tabs));
    assert(r.activeTab === 'src/Main.java', 'onglet actif = ' + r.activeTab);
    assert(r.exampleId === 'ch3-generics-demo', 'exemple chargé = ' + r.exampleId);
    assert(r.chipHidden === false && /générique/i.test(r.chip), 'chip exemple = ' + r.chip);
    assert(/javac|JDK/i.test(r.provider), 'moteur = ' + r.provider);
  });

  await test('Raccourci Ctrl+Entrée : relance l’exécution depuis l’éditeur', async () => {
    await js("__t.click('[data-tab=\"src/Main.java\"]'); return true;");
    await sleep(80);
    const before = await js("return { v: __t.getEditor(), hasBoite: __t.getEditor().indexOf('class Boite') !== -1 };");
    assert(before.hasBoite, 'code de l’exemple non chargé dans l’éditeur');
    await js("__t.key(document.body, 'Enter', { ctrlKey: true }); return true;");
    await sleep(90);
    const out = await waitDone(20000);
    assert(/Boîte : Java/.test(out) && /Conforme à l’attendu/.test(out), 'exécution Ctrl+Entrée non conforme');
    assert(/javac|JDK/i.test(await js("return __t.txt('#output-area .run-status');")), 'moteur non local');
  });

  await test('Progression : marquer un sujet terminé puis persistance après rechargement', async () => {
    await js("__t.click('[data-toggle-topic=\"ch3-generics\"]'); return true;");
    await sleep(120);
    let r = await js("return { completed: JA.state.completed.slice(), fraction: __t.txt('#progress-fraction'), sidebarDone: document.querySelector('.topic-link[data-topic-link=\"ch3-generics\"]').classList.contains('is-done'), sectionBtn: __t.txt('#topic-ch3-generics [data-toggle-topic]') };");
    assert(r.completed.indexOf('ch3-generics') !== -1 && r.completed.length === 1, 'completed = ' + JSON.stringify(r.completed));
    assert(r.fraction === '1/' + COURSE_META.total, 'fraction = ' + r.fraction);
    assert(r.sidebarDone, 'lien sidebar non coché');
    assert(/Terminé/.test(r.sectionBtn), 'bouton du sujet = ' + r.sectionBtn);
    await reload();
    r = await js("return { chapter: JA.currentChapter().id, topic: JA.state.activeTopicId, completed: JA.state.completed.slice(), fraction: __t.txt('#progress-fraction'), heartDone: document.querySelector('.topic-link[data-topic-link=\"ch3-generics\"]').classList.contains('is-done'), lessonDone: document.querySelector('#topic-ch3-generics [data-toggle-topic]').classList.contains('is-done'), exampleId: JA.state.baseline.exampleId, theme: document.documentElement.dataset.theme, settings: JA.state.settings.provider };");
    assert(r.chapter === 'ch3' && r.topic === 'ch3-generics', 'navigation non restaurée : ' + JSON.stringify(r));
    assert(r.completed.indexOf('ch3-generics') !== -1 && r.fraction === '1/' + COURSE_META.total, 'progression non persistée : ' + r.fraction);
    assert(r.heartDone && r.lessonDone, 'état terminé non restauré dans l’UI');
    assert(r.exampleId === 'ch3-generics-demo', 'exemple du playground non restauré : ' + r.exampleId);
    assert(r.settings === 'auto', 'réglage fournisseur = ' + r.settings);
  });

  await test('Progression : « Marquer comme terminé » pour tout le chapitre puis démarquer', async () => {
    await js("__t.click('#btn-chapter-toggle'); return true;");
    await sleep(150);
    let r = await js("return { completed: JA.state.completed.length, fraction: __t.txt('#progress-fraction'), percent: __t.txt('#progress-percent'), complete: document.querySelector('.module[data-module=\"ch3\"]').classList.contains('is-complete'), meta: __t.txt('.module[data-module=\"ch3\"] .module-meta'), stats: __t.txt('#sidebar-stats') };");
    assert(r.completed === COURSE_META.ch3 && r.fraction === COURSE_META.ch3 + '/' + COURSE_META.total, 'progression chapitre = ' + r.fraction);
    assert(r.percent === Math.round((COURSE_META.ch3 / COURSE_META.total) * 100) + '%', 'pourcentage = ' + r.percent);
    assert(r.complete === true, 'module ch3 non marqué complet');
    assert(r.meta === COURSE_META.ch3 + '/' + COURSE_META.ch3, 'compteur module = ' + r.meta);
    assert(r.stats === COURSE_META.total + ' sujets · 10 modules', 'stats = ' + r.stats);
    await js("__t.click('#btn-chapter-toggle'); return true;");
    await sleep(150);
    r = await js("return { completed: JA.state.completed.length, fraction: __t.txt('#progress-fraction'), complete: document.querySelector('.module[data-module=\"ch3\"]').classList.contains('is-complete') };");
    assert(r.completed === 0 && r.fraction === '0/' + COURSE_META.total, 'démarquage chapitre = ' + r.fraction);
    assert(r.complete === false, 'module toujours complet');
  });

  await test('Progression : réinitialiser la progression', async () => {
    await js("__t.click('[data-toggle-topic=\"ch3-generics\"]'); window.confirm = function () { return true; }; return true;");
    await sleep(120);
    assert((await js("return __t.txt('#progress-fraction');")) === '1/' + COURSE_META.total, 'préparation reset');
    await js("__t.click('#btn-reset-progress'); return true;");
    await sleep(150);
    const r = await js("return { completed: JA.state.completed.length, fraction: __t.txt('#progress-fraction'), percent: __t.txt('#progress-percent'), toast: __t.txt('#toast') };");
    assert(r.completed === 0 && r.fraction === '0/' + COURSE_META.total && r.percent === '0%', 'progression non réinitialisée');
    assert(/réinitialisée/i.test(r.toast), 'toast = ' + r.toast);
  });

  await test('Recherche globale : insensible aux accents et à la casse', async () => {
    await js("__t.setInput('#search-input', 'heritage'); return true;");
    await waitFor('résultats pour heritage', "return !document.querySelector('#search-results').hidden && document.querySelectorAll('#search-results .search-result').length > 0;", 5000);
    const r = await js(`return {
      count: document.querySelectorAll('#search-results .search-result').length,
      texts: __t.qa('#search-results .search-result').map(function (b) { return b.textContent; }),
      head: __t.txt('#search-results .search-results-head')
    };`);
    assert(r.count > 0, 'aucun résultat pour « heritage »');
    assert(r.texts.some((t) => /Héritage/i.test(t)), '« Héritage » non trouvé par recherche sans accent');
    assert(/résultat/i.test(r.head), 'en-tête = ' + r.head);
  });

  await test('Recherche globale : navigation clavier (↓ + Entrée) et Échap', async () => {
    await js("__t.setInput('#search-input', 'savepoint'); return true;");
    await waitFor('résultats pour savepoint', "return !document.querySelector('#search-results').hidden && JA.runtime.searchResults.length > 0;", 5000);
    const target = await js("var r = JA.runtime.searchResults[0]; return { chapterId: r.chapterId, topicId: r.kind === 'chapter' ? null : r.topicId, title: r.title, kind: r.kind };");
    await js("__t.key('#search-input', 'ArrowDown'); return true;");
    await sleep(80);
    const sel = await js("return { selected: JA.runtime.searchSelected, marked: !!document.querySelector('#search-results .search-result.is-selected') };");
    assert(sel.selected === 0 && sel.marked, 'sélection clavier = ' + JSON.stringify(sel));
    await js("__t.key('#search-input', 'Enter'); return true;");
    await sleep(250);
    const nav = await js("return { chapter: JA.currentChapter().id, topic: JA.state.activeTopicId, hidden: document.querySelector('#search-results').hidden, value: document.querySelector('#search-input').value };");
    assert(nav.chapter === target.chapterId, 'chapitre après Entrée = ' + nav.chapter + ' (attendu ' + target.chapterId + ')');
    if (target.topicId) assert(nav.topic === target.topicId, 'sujet après Entrée = ' + nav.topic + ' (attendu ' + target.topicId + ')');
    assert(nav.hidden === true && nav.value === '', 'recherche non refermée');
    if (target.chapterId !== 'ch6') throw new Error('résultat inattendu pour « savepoint » : ' + JSON.stringify(target));
    // Échap
    await js("__t.setInput('#search-input', 'java'); return true;");
    await waitFor('résultats pour java', "return !document.querySelector('#search-results').hidden && document.querySelectorAll('#search-results .search-result').length > 0;", 5000);
    await js("__t.key('#search-input', 'Escape'); return true;");
    await sleep(100);
    const esc = await js("return { hidden: document.querySelector('#search-results').hidden, value: document.querySelector('#search-input').value };");
    assert(esc.hidden === true && esc.value === '', 'Échap ne ferme pas la recherche');
  });

  await test('Barre latérale : les 10 modules et leurs intitulés', async () => {
    const r = await js("return { titles: __t.qa('.module .module-title').map(function (e) { return e.textContent.trim(); }), meta: JA.COURSE.map(function (c) { return c.number + ':' + c.topics.length; }) };");
    const expected = ['Fondamentaux de Java', 'Programmation orientée objet en Java', 'API Java et programmation avancée', 'Bases de données et SQL', 'Manipulation de la base de données avec JDBC', 'Transactions et sécurité', 'Introduction aux IHM (GUI)', 'Composants Swing', 'Architecture MVC/DAO', 'JavaFX'];
    const titles = r.titles.map((t) => t.replace(/[’']/g, '’'));
    expected.forEach((t, i) => assert(titles[i] === t.replace(/[’']/g, '’'), 'module ' + (i + 1) + ' : « ' + titles[i] + ' »'));
    assert(r.meta.join(',') === COURSE_META.dist, 'répartition sujets = ' + r.meta.join(','));
  });

  await test('Chapitre 9 : diagramme et encadrés du sujet MVC/DAO correctement rendus', async () => {
    await js("__t.click('.module-row[data-open-chapter=\"ch9\"]'); return true;");
    await waitFor('chapitre 9 rendu', "return JA.currentChapter().id === 'ch9' && !!document.querySelector('#topic-ch9-pourquoi-mvc-dao');", 8000);
    await js("__t.click('[data-topic-link=\"ch9-pourquoi-mvc-dao\"]'); return true;");
    await waitFor('sujet ch9-pourquoi-mvc-dao actif', "return JA.state.activeTopicId === 'ch9-pourquoi-mvc-dao';", 6000);
    const r = await js(`var sec = document.getElementById('topic-ch9-pourquoi-mvc-dao'); return {
      diagrams: sec.querySelectorAll('.code-block.diagram').length,
      diagramText: (sec.querySelector('.code-block.diagram') || {}).textContent || '',
      callouts: sec.querySelectorAll('.callout').length,
      exam: sec.querySelectorAll('.callout-exam').length,
      listItems: sec.querySelectorAll('ul li').length,
      codeBlocks: __t.qa('#topic-ch9-pourquoi-mvc-dao .code-block').filter(function (b) { return !b.classList.contains('diagram'); }).length,
      rawColons: sec.textContent.indexOf(':::') !== -1,
      rawBackticks: sec.textContent.indexOf('\\u0060\\u0060\\u0060') !== -1,
      exampleBtn: !!sec.querySelector('[data-run-example="ch9-couches-architecture"]')
    };`);
    assert(r.diagrams === 1, 'diagrammes = ' + r.diagrams);
    assert(/View|Modèle|Controller/i.test(r.diagramText), 'texte du diagramme inattendu');
    assert(r.callouts >= 1 && r.exam >= 1, 'encadrés = ' + JSON.stringify(r));
    assert(r.listItems >= 4, 'éléments de liste = ' + r.listItems);
    assert(r.codeBlocks >= 1, 'blocs de code = ' + r.codeBlocks);
    assert(!r.rawColons, 'balises ::: brutes visibles dans le sujet');
    assert(!r.rawBackticks, 'backticks ``` bruts visibles dans le sujet');
    assert(r.exampleBtn, 'bouton d’exemple ch9-couches-architecture absent');
  });

  await test('Retour chapitre 3 : sujet ch3-generics actif pour la suite', async () => {
    await js("__t.click('.module-row[data-open-chapter=\"ch3\"]'); return true;");
    await waitFor('chapitre 3 rendu', "return JA.currentChapter().id === 'ch3';", 8000);
    await js("__t.click('[data-topic-link=\"ch3-generics\"]'); return true;");
    await waitFor('sujet ch3-generics actif', "return JA.state.activeTopicId === 'ch3-generics';", 6000);
    const r = await js("return { btn: !!document.querySelector('[data-load-example=\"ch3-generics-demo\"]') };");
    assert(r.btn, 'bouton « Ouvrir dans le playground » absent');
  });

  await test('Paramètres : modal, test de connexion au serveur local, enregistrement', async () => {
    await js("__t.click('#btn-settings'); return true;");
    await sleep(120);
    let r = await js("return { open: !document.querySelector('#settings-modal').hidden, provider: document.querySelector('#setting-provider').value, pistonUrl: document.querySelector('#setting-piston-url').value };");
    assert(r.open === true, 'modal non ouverte');
    assert(r.provider === 'auto', 'fournisseur par défaut = ' + r.provider);
    assert(/emkc\.org/.test(r.pistonUrl), 'URL Piston par défaut = ' + r.pistonUrl);
    await js("__t.setSelect('#setting-provider', 'local'); __t.click('#btn-settings-test'); return true;");
    const status = await waitFor('test de connexion local', "var s = document.querySelector('#settings-status'); return s && /opérationnel/.test(s.textContent) ? { text: s.textContent, cls: s.className } : '';", 12000, 150);
    assert(/Serveur local opérationnel/.test(status.text), 'statut = ' + status.text);
    assert(/\bok\b/.test(status.cls), 'classe statut = ' + status.cls);
    await js("__t.click('#btn-settings-save'); return true;");
    await sleep(400);
    r = await js("return { open: !document.querySelector('#settings-modal').hidden, provider: JA.state.settings.provider, stored: JSON.parse(localStorage.getItem('java-academy:state:v1')).settings.provider, status: __t.txt('#pg-provider-text') };");
    assert(r.open === false, 'modal non refermée');
    assert(r.provider === 'local' && r.stored === 'local', 'fournisseur non enregistré : ' + r.provider + '/' + r.stored);
    assert(/Serveur local/.test(r.status), 'statut barre = ' + r.status);
  });

  await test('Mode hors ligne : sortie de référence pour l’exemple non modifié', async () => {
    await js("__t.click('#btn-settings'); __t.setSelect('#setting-provider', 'offline'); __t.click('#btn-settings-save'); return true;");
    await waitFor('statut hors ligne', "return /Mode hors ligne/.test(__t.txt('#pg-provider-text'));", 5000);
    await js("__t.click('[data-load-example=\"ch3-generics-demo\"]'); return true;");
    await sleep(200);
    let r = await js("return { active: JA.state.activeTab, placeholder: !!document.querySelector('#output-area .output-empty'), toast: __t.txt('#toast') };");
    assert(r.active === 'src/Main.java' && r.placeholder, 'exemple non chargé : ' + JSON.stringify(r));
    const out = await triggerRun('#btn-run', 8000);
    assert(/Sortie de référence/.test(out), 'badge « Sortie de référence » absent : ' + out.slice(0, 200));
    assert(/Sortie attendue \(exemple non modifié\)/.test(out), 'libellé sortie attendue absent');
    assert(/Boîte : Java/.test(out), 'sortie de référence absente');
    r = await js("return { provider: __t.txt('#pg-provider-text'), status: __t.txt('#output-area .run-status'), active: JA.state.activeTab };");
    assert(/Mode hors ligne/.test(r.provider), 'statut = ' + r.provider);
    assert(/Sortie de référence/.test(r.status), 'moteur affiché = ' + r.status);
    assert(/Hors ligne/.test(await js("return __t.txt('#output-area .output-hint');")), 'détail fournisseur absent');
  });

  await test('Mode hors ligne : code modifié → échec détaillé et solutions, puis reset', async () => {
    await js("__t.click('[data-tab=\"src/Main.java\"]'); return true;");
    await sleep(100);
    const code = await js("return __t.getEditor();");
    await js("__t.setEditor(arguments[0] + '\\n// modification hors ligne\\n'); return true;", [code]);
    const out = await triggerRun('#btn-run', 8000);
    assert(/Exécution impossible/.test(out), 'badge « Exécution impossible » absent : ' + out.slice(0, 250));
    assert(/Aucun moteur disponible/.test(out), 'libellé échec absent');
    assert(/Hors ligne/.test(out), 'détail fournisseur absent');
    assert(/Réinitialiser|réinitialis|solution|Serveur local|Judge0/i.test(await js("return __t.txt('#output-area .output-hint');")), 'solutions absentes');
    await js("__t.click('#btn-reset'); return true;");
    await sleep(180);
    const r = await js("return { hasBoite: __t.getEditor().indexOf('class Boite') !== -1, placeholder: !!document.querySelector('#output-area .output-empty') };");
    assert(r.hasBoite && r.placeholder, 'reset hors ligne incomplet');
  });

  await test('Judge0 CE : requête et rendu validés avec un fetch simulé', async () => {
    await js("__t.click('#btn-settings'); __t.setSelect('#setting-provider', 'judge0'); __t.click('#btn-settings-save'); return true;");
    await sleep(250);
    await js("window.__origFetch = window.fetch; window.fetch = function (url, opts) {" +
      "  if (String(url).indexOf('ce.judge0.com') !== -1) {" +
      "    window.__judgeReq = JSON.parse(opts.body);" +
      "    return Promise.resolve(new Response(JSON.stringify({ status: { id: 3, description: 'Accepted' }, stdout: JA.state.baseline.expected, stderr: '', compile_output: '', time: '0.12', memory: 14000 }), { status: 200, headers: { 'content-type': 'application/json' } }));" +
      "  }" +
      "  return window.__origFetch(url, opts);" +
      "}; return true;");
    await js("JA.loadExample('ch3-generics-demo'); return true;");
    await sleep(180);
    const out = await triggerRun('#btn-run', 15000);
    assert(/Exécution réussie/.test(out), 'badge succès absent : ' + out.slice(0, 200));
    assert(/Boîte : Java/.test(out) && /Conforme à l’attendu/.test(out), 'sortie ou conformité absente');
    const r = await js("var q = window.__judgeReq; window.fetch = window.__origFetch; return { status: __t.txt('#output-area .run-status'), lang: q && q.language_id, src: q && q.source_code, stdin: q && q.stdin, cpu: q && q.cpu_time_limit, wall: q && q.wall_time_limit };");
    assert(r.lang === 91, 'language_id = ' + r.lang);
    assert(/public class Main/.test(r.src) && /class Boite/.test(r.src), 'source_code transmis inattendu');
    assert(r.stdin === '', 'stdin transmis = ' + JSON.stringify(r.stdin));
    assert(r.cpu === 6 && r.wall === 12, 'limites transmises = ' + r.cpu + '/' + r.wall);
    assert(/Judge0 CE · JDK 17/.test(r.status), 'moteur affiché = ' + r.status);
  });

  await test('Judge0 CE : test de connexion réel (service public, facultatif)', async () => {
    await js("__t.click('#btn-settings'); __t.setSelect('#setting-provider', 'judge0'); __t.click('#btn-settings-test'); return true;");
    const status = await waitFor('test de connexion Judge0', "var s = document.querySelector('#settings-status'); return s && !/en cours/.test(s.textContent) && s.textContent.length > 20 ? { text: s.textContent, cls: s.className } : '';", 45000, 250);
    if (!/Judge0 CE opérationnel/.test(status.text)) {
      await js("JA.closeSettings(); return true;");
      if (/Échec du test|inaccessible|HTTP 5\d\d|connexion impossible|délai|réponse HTTP|indisponible|bad gateway|Réponse inattendue du service/i.test(status.text)) {
        return { skip: 'service public indisponible : ' + status.text.replace(/\s+/g, ' ').slice(0, 170) };
      }
      throw new Error('test Judge0 inattendu : ' + status.text);
    }
    await js("__t.click('#btn-settings-save'); return true;");
    await sleep(250);
    const r = await js("return { provider: JA.state.settings.provider, modalHidden: document.querySelector('#settings-modal').hidden };");
    assert(r.provider === 'judge0' && r.modalHidden, 'paramètres Judge0 non enregistrés');
    await js("JA.loadExample('ch3-generics-demo'); return true;");
    await sleep(180);
    await js("__t.click('#btn-run'); return true;");
    await sleep(150);
    const out = await waitDone(90000);
    assert(/Exécution réussie/.test(out), 'badge succès absent : ' + out.slice(0, 250));
    assert(/Boîte : Java/.test(out), 'sortie Judge0 inattendue');
    assert(/Conforme à l’attendu/.test(out), 'badge conformité absent');
    const res = await js("return { status: __t.txt('#output-area .run-status'), bar: __t.txt('#pg-provider-text') };");
    assert(/Judge0 CE · JDK 17/.test(res.status), 'moteur affiché = ' + res.status);
    assert(/Judge0 CE/.test(res.bar), 'barre de statut = ' + res.bar);
  });

  await test('Retour au mode Automatique : serveur local réutilisé', async () => {
    await js("__t.click('#btn-settings'); __t.setSelect('#setting-provider', 'auto'); __t.click('#btn-settings-save'); return true;");
    const txt = await waitFor('statut serveur local rétabli', "return /Serveur local/.test(__t.txt('#pg-provider-text')) ? __t.txt('#pg-provider-text') : '';", 12000);
    assert(/Serveur local/.test(txt), 'statut = ' + txt);
    const r = await js("return { provider: JA.state.settings.provider, local: JA.runtime.localAvailable };");
    assert(r.provider === 'auto' && r.local === true, 'état = ' + JSON.stringify(r));
  });

  await test('Apparence : 20 palettes compactes (3 pastilles), sélection, bascule soleil et persistance', async () => {
    let r = await js("return { theme: document.documentElement.dataset.theme, palette: document.documentElement.dataset.palette, count: document.querySelectorAll('#theme-menu [data-palette-id]').length, swatches: Array.from(document.querySelectorAll('#theme-menu .theme-swatches')).map(function (s) { return s.children.length; }), hidden: document.querySelector('#palette-popover').hidden };");
    assert(r.theme === 'dark' && r.palette === 'obsidian', 'thème initial = ' + JSON.stringify(r));
    assert(r.count === 20, 'nombre de thèmes = ' + r.count);
    assert(r.swatches.length === 20 && r.swatches.every(function (n) { return n === 3; }), 'pastilles par thème = ' + JSON.stringify(r.swatches));
    assert(r.hidden === true, 'popover apparence déjà ouvert');
    await js("__t.click('#btn-palette'); return true;");
    await sleep(100);
    r = await js("return { hidden: document.querySelector('#palette-popover').hidden, expanded: document.querySelector('#btn-palette').getAttribute('aria-expanded') };");
    assert(r.hidden === false && r.expanded === 'true', 'popover apparence non ouvert : ' + JSON.stringify(r));
    await js("__t.click('#theme-menu [data-palette-id=\\\"daylight\\\"]'); return true;");
    await sleep(120);
    r = await js("return { theme: document.documentElement.dataset.theme, palette: document.documentElement.dataset.palette, stored: JSON.parse(localStorage.getItem('java-academy:state:v1')).palette, hidden: document.querySelector('#palette-popover').hidden };");
    assert(r.theme === 'light' && r.palette === 'daylight' && r.stored === 'daylight', 'sélection thème clair échouée : ' + JSON.stringify(r));
    assert(r.hidden === false, 'popover apparence refermé pendant la sélection');
    await js("__t.click('#btn-palette'); return true;");
    await sleep(80);
    r = await js("return { hidden: document.querySelector('#palette-popover').hidden };");
    assert(r.hidden === true, 'popover apparence non refermé');
    await reload();
    r = await js("return { theme: document.documentElement.dataset.theme, palette: document.documentElement.dataset.palette };");
    assert(r.theme === 'light' && r.palette === 'daylight', 'thème clair non persisté : ' + JSON.stringify(r));
    await js("__t.click('#btn-palette'); __t.click('#theme-menu [data-palette-id=\\\"ember\\\"]'); return true;");
    await sleep(120);
    await reload();
    r = await js("return { theme: document.documentElement.dataset.theme, palette: document.documentElement.dataset.palette };");
    assert(r.theme === 'dark' && r.palette === 'ember', 'thème sombre non persisté : ' + JSON.stringify(r));
    await js("__t.click('#btn-theme'); return true;");
    await sleep(120);
    r = await js("return { theme: document.documentElement.dataset.theme, palette: document.documentElement.dataset.palette, label: document.querySelector('#btn-theme').getAttribute('aria-label') };");
    assert(r.theme === 'light' && r.palette === 'daylight' && /sombre/.test(r.label), 'bascule soleil vers clair échouée : ' + JSON.stringify(r));
    await js("__t.click('#btn-theme'); return true;");
    await sleep(120);
    r = await js("return { theme: document.documentElement.dataset.theme, palette: document.documentElement.dataset.palette };");
    assert(r.theme === 'dark' && r.palette === 'obsidian', 'bascule soleil vers sombre échouée : ' + JSON.stringify(r));
    await js("__t.click('#btn-palette'); __t.click('#theme-menu [data-palette-id=\\\"obsidian\\\"]'); __t.click('#btn-palette'); return true;");
    await sleep(120);
  });

  await test('Responsive mobile : onglets Cours/Playground et tiroir latéral', async () => {
    await wd('POST', '/session/' + sid + '/window/rect', { width: 390, height: 844, x: 0, y: 0 });
    await waitFor('viewport mobile', "return window.matchMedia('(max-width: 1024px)').matches && window.innerWidth <= 500;", 6000);
    await sleep(250);
    let r = await js(`return {
      navDisplay: getComputedStyle(document.querySelector('.mobile-nav')).display,
      mobilePlayground: document.querySelector('#main').classList.contains('mobile-playground'),
      courseActive: document.querySelector('#mobile-tab-course').classList.contains('is-active')
    };`);
    assert(r.navDisplay !== 'none', 'barre mobile masquée : ' + r.navDisplay);
    assert(r.mobilePlayground === false && r.courseActive === true, 'vue mobile initiale inattendue');
    await js("__t.click('#mobile-tab-playground'); return true;");
    await sleep(150);
    r = await js("return { mobilePlayground: document.querySelector('#main').classList.contains('mobile-playground'), pgActive: document.querySelector('#mobile-tab-playground').classList.contains('is-active'), courseDisplay: getComputedStyle(document.querySelector('#course-pane')).display, pgDisplay: getComputedStyle(document.querySelector('#playground-pane')).display };");
    assert(r.mobilePlayground && r.pgActive, 'bascule vers Playground échouée');
    assert(r.courseDisplay === 'none' && r.pgDisplay !== 'none', 'panneaux mobiles : ' + JSON.stringify(r));
    await js("__t.click('#mobile-tab-course'); return true;");
    await sleep(150);
    r = await js("return { mobilePlayground: document.querySelector('#main').classList.contains('mobile-playground'), courseDisplay: getComputedStyle(document.querySelector('#course-pane')).display, pgDisplay: getComputedStyle(document.querySelector('#playground-pane')).display };");
    assert(!r.mobilePlayground && r.courseDisplay !== 'none' && r.pgDisplay === 'none', 'retour vue Cours échoué : ' + JSON.stringify(r));
    await js("__t.click('#btn-sidebar'); return true;");
    await waitFor('ouverture animée du tiroir', "return document.querySelector('#sidebar').getBoundingClientRect().left >= -0.5;", 3000, 80);
    r = await js("var s = document.querySelector('#sidebar').getBoundingClientRect(); return { open: document.querySelector('#app').classList.contains('sidebar-open'), scrim: !document.querySelector('#sidebar-scrim').hidden, left: s.left, width: s.width, visible: getComputedStyle(document.querySelector('#sidebar')).visibility };");
    assert(r.open && r.scrim, 'tiroir non ouvert');
    assert(r.left >= -0.5 && r.width > 200, 'tiroir hors écran : ' + JSON.stringify(r));
    await js("__t.click('#sidebar-scrim'); return true;");
    await waitFor('fermeture animée du tiroir', "return !document.querySelector('#app').classList.contains('sidebar-open');", 3000, 80);
    r = await js("return { open: document.querySelector('#app').classList.contains('sidebar-open'), scrimHidden: document.querySelector('#sidebar-scrim').hidden };");
    assert(!r.open && r.scrimHidden, 'tiroir non refermé');
    await wd('POST', '/session/' + sid + '/window/rect', { width: 1440, height: 900, x: 0, y: 0 });
    await waitFor('viewport bureau', "return !window.matchMedia('(max-width: 1024px)').matches && window.innerWidth >= 1200;", 6000);
    await sleep(200);
  });

  /* ------------------------- Captures finales ------------------------- */
  let shots = [];
  await test('Captures : etat neuf (sombre, clair, mobile) enregistrées dans assets/', async () => {
    fs.mkdirSync(ROOT + '/assets', { recursive: true });
    await wd('POST', '/session/' + sid + '/window/rect', { width: 1440, height: 900, x: 0, y: 0 });
    await js("localStorage.clear(); window.location.hash = ''; return true;");
    await reload();
    await waitFor('serveur local prêt pour capture', "return JA.runtime.localAvailable === true;", 10000);
    await triggerRun('#btn-run', 20000);
    await js("__t.click('[data-tab=\"src/Main.java\"]'); JA.setConsoleCollapsed(false); if (JA.scrollToTopic) JA.scrollToTopic('ch1-histoire', { instant: true }); var sc = document.querySelector('#course-scroll'); if (sc) sc.scrollTop = 0; return true;");
    await waitFor('polices prêtes', "return document.fonts && document.fonts.status === 'loaded';", 12000);
    await sleep(700);
    fs.writeFileSync(ROOT + '/assets/preview-dark.png', await screenshot());
    shots.push('preview-dark.png');
    await js("__t.click('#btn-palette'); __t.click('#theme-menu [data-palette-id=\\\"daylight\\\"]'); __t.click('#btn-palette'); return true;");
    await sleep(600);
    fs.writeFileSync(ROOT + '/assets/preview-light.png', await screenshot());
    shots.push('preview-light.png');
    await js("__t.click('#btn-palette'); __t.click('#theme-menu [data-palette-id=\\\"obsidian\\\"]'); __t.click('#btn-palette'); return true;");
    await sleep(300);
    await wd('POST', '/session/' + sid + '/window/rect', { width: 390, height: 844, x: 0, y: 0 });
    await waitFor('mobile pour capture', "return window.matchMedia('(max-width: 1024px)').matches;", 6000);
    await js("JA.switchMobileView('playground'); return true;");
    await sleep(700);
    fs.writeFileSync(ROOT + '/assets/preview-mobile.png', await screenshot());
    shots.push('preview-mobile.png');
    for (const f of shots) {
      const st = fs.statSync(ROOT + '/assets/' + f);
      assert(st.size > 25000, f + ' trop petite (' + st.size + ' octets)');
    }
    const dims = await js("return { w: window.innerWidth, h: window.innerHeight };");
    assert(dims.w >= 380 && dims.w <= 520 && dims.h >= 600, 'viewport capture mobile = ' + JSON.stringify(dims));
  });

  /* ------------------------------- Résumé ------------------------------- */
  console.log('\n===== RÉSUMÉ UI =====');
  if (shots.length) {
    for (const f of shots) {
      const st = fs.statSync(path.join(ROOT, 'assets', f));
      console.log('  📷 assets/' + f + ' (' + Math.round(st.size / 1024) + ' Ko)');
    }
  }
  console.log('Réussis : ' + passed + ' | Ignorés : ' + skipped + ' | Échecs : ' + failed);
  if (failures.length) {
    for (const f of failures) console.log('  ✗ ' + f.name + ' — ' + f.error);
  }
  try { await wd('DELETE', '/session/' + sid); } catch (_e) { /* ignoré */ }
  stopGeckodriver();
  process.exit(failures.length ? 1 : 0);
}

main().catch((e) => {
  console.error('\nErreur fatale du test UI :', e && e.message ? e.message : e);
  if (sid) {
    wd('GET', '/session/' + sid + '/screenshot', undefined, true).then((raw) => {
      try { fs.writeFileSync(path.join(os.tmpdir(), 'java-academy-ui-fatal.png'), Buffer.from(JSON.parse(raw).value, 'base64')); } catch (_e) { /* ignoré */ }
    }).catch(() => {}).finally(() => { stopGeckodriver(); process.exit(2); });
  } else {
    stopGeckodriver();
    process.exit(2);
  }
});
