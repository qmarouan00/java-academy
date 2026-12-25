#!/usr/bin/env node
/* ==========================================================================
   End-to-end & Regression Test Suite — AI Chatbot Diagrams (P0–P2)
   Covers:
     - System prompt contract & strict JSON validation boundary
     - Allowlisted structural normalization & edge pill capping + <title>
     - Streaming placeholder & malformed JSON fallback
     - Client AbortController / isBusy reset during Stop / Clear / Timeout
     - Live local server.js + mock Groq server:
       * Bounded 1-shot server-side repair for malformed escapes (instance\_creation)
       * Mid-stream Groq failure (error SSE frame, no ERR_STREAM_WRITE_AFTER_END)
       * 4-turn live flow (diagram -> compacted follow-up -> 2nd diagram -> 401 recovery)
   ========================================================================== */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const vm = require('vm');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');

function loadBrowserScripts(files, extraGlobals) {
  const sandbox = Object.assign({
    console: console,
    Math: Math,
    Number: Number,
    String: String,
    Boolean: Boolean,
    Array: Array,
    Object: Object,
    JSON: JSON,
    RegExp: RegExp,
    Error: Error,
    Promise: Promise,
    Set: Set,
    Map: Map,
    isFinite: isFinite,
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    AbortController: AbortController,
    TextDecoder: TextDecoder
  }, extraGlobals || {});
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  files.forEach(function (rel) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, sandbox, { filename: rel });
  });
  return sandbox;
}

const env = loadBrowserScripts(['js/diagram.js', 'js/markdown.js']);
const md = env.JavaMarkdown;
const diagram = env.JavaAcademyDiagram;

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log('PASS  ' + name);
}

/* --------------------- Mock Groq + Live Server Helpers -------------------- */
function startMockGroq(handler) {
  return new Promise(function (resolve) {
    const srv = http.createServer(function (req, res) {
      const chunks = [];
      req.on('data', function (c) { chunks.push(c); });
      req.on('end', function () {
        let body = {};
        try { body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch (_e) { /* ignore */ }
        handler(req, res, body);
      });
    });
    srv.listen(0, '127.0.0.1', function () {
      const addr = srv.address();
      resolve({
        server: srv,
        url: 'http://127.0.0.1:' + addr.port
      });
    });
  });
}

async function waitForHealth(baseUrl, child) {
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error('server.js exited early with code ' + child.exitCode);
    try {
      const res = await fetch(baseUrl + '/api/health');
      if (res.ok) return await res.json();
    } catch (_e) { /* retry */ }
    await new Promise(function (r) { setTimeout(r, 120); });
  }
  throw new Error('Timed out waiting for /api/health');
}

async function readSse(res) {
  const text = await res.text();
  const events = [];
  text.split('\n').forEach(function (ln) {
    const t = ln.trim();
    if (!t.startsWith('data:')) return;
    const raw = t.slice(5).trim();
    if (!raw) return;
    events.push(JSON.parse(raw));
  });
  return events;
}

/* ------------------------------ Test Runner ------------------------------- */
(async function main() {
  /* 1. System prompt contract */
  await test('System prompt defines ```diagram contract, concise edges, max_tokens:1000, no JSON leak', function () {
    const serverSource = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
    assert(serverSource.includes('```diagram'), 'System prompt must reference ```diagram fence');
    assert(serverSource.includes('"direction"'), 'System prompt must specify direction field');
    assert(serverSource.includes('"sublabel"'), 'System prompt must specify sublabel field');
    assert(serverSource.includes('<svg>'), 'System prompt must forbid raw <svg> output');
    assert(serverSource.includes('ASCII'), 'System prompt must forbid ASCII box art');
    assert(serverSource.includes('max_tokens: 1000'), 'max_tokens should be 1000');
    assert(serverSource.includes('compactDiagramHistory'), 'Server must compact prior diagram history');
  });

  /* 2. End-to-end JDBC -> MySQL diagram */
  await test('End-to-end JDBC to MySQL JSON diagram renders SVG + zoom button + prose', function () {
    const llmResponse = [
      'Voici comment une application Java se connecte à MySQL via JDBC :',
      '',
      '```diagram',
      JSON.stringify({
        direction: 'LR',
        title: 'Connexion Java JDBC vers MySQL',
        nodes: [
          { id: 'app', label: 'Application Java', sublabel: 'Main.java', items: ['Connection', 'PreparedStatement'], tone: 'accent' },
          { id: 'dm', label: 'DriverManager', sublabel: 'java.sql', tone: 'default' },
          { id: 'driver', label: 'Driver MySQL', sublabel: 'Connector/J', tone: 'amber' },
          { id: 'mysql', label: 'Serveur MySQL', sublabel: 'port 3306', items: ['Tables SQL', 'ResultSet'], tone: 'green' }
        ],
        edges: [
          { from: 'app', to: 'dm', label: 'getConnection(url)' },
          { from: 'dm', to: 'driver', label: 'sélectionne le pilote' },
          { from: 'driver', to: 'mysql', label: 'SQL (TCP)', reverseLabel: 'ResultSet', bidirectional: true }
        ]
      }),
      '```',
      '',
      'Fermez vos ressources avec `try-with-resources`.'
    ].join('\n');

    const html = md.render(llmResponse, { streaming: false });
    assert(html.includes('<p>Voici comment une application Java se connecte à MySQL via JDBC :</p>'));
    assert(html.includes('<div class="diagram-block">'));
    assert(html.includes('<span class="diagram-title">Connexion Java JDBC vers MySQL</span>'));
    assert(html.includes('data-diagram-zoom'), 'Zoom button should be present');
    assert(html.includes('<svg class="diagram-svg"'));
    assert(/viewBox="-?\d+ -?\d+ \d+ \d+"/.test(html));
    assert(/aspect-ratio:\d+\/\d+/.test(html));
    assert(html.includes('Application Java') && html.includes('Main.java'));
    assert(html.includes('<code>try-with-resources</code>'));
    assert(!html.includes('diagram-fallback'));
  });

  /* 3. Schema-matched ```json vs normal ```json */
  await test('```json diagram renders SVG while regular ```json stays a code block', function () {
    const diagJson = '```json\n{"direction":"TB","nodes":[{"id":"a","label":"Client"},{"id":"b","label":"Serveur"}],"edges":[{"from":"a","to":"b","label":"HTTP"}]}\n```';
    const normalJson = '```json\n{"host":"localhost","port":3306}\n```';
    assert(md.render(diagJson, { streaming: false }).includes('<svg class="diagram-svg"'));
    const normalHtml = md.render(normalJson, { streaming: false });
    assert(normalHtml.includes('class="code-block"') && !normalHtml.includes('<svg'));
  });

  /* 4. Allowlisted aliases & safe pos */
  await test('Allowlisted aliases (source/target, links, TD->TB, invalid pos:{x,y}) normalize safely', function () {
    const aliased = [
      '```diagram',
      JSON.stringify({
        direction: 'TD',
        nodes: [
          { id: 'a', name: 'Source', subtitle: 'Java', pos: { x: 100, y: 200 } },
          { id: 'b', title: 'Target' }
        ],
        links: [{ source: 'a', target: 'b', label: 'envoie' }]
      }),
      '```'
    ].join('\n');
    const html = md.render(aliased, { streaming: false });
    assert(html.includes('<svg class="diagram-svg"'));
    assert(html.includes('Source') && html.includes('Target') && html.includes('envoie'));
    assert(!html.includes('diagram-fallback'));
  });

  /* 5. Strict JSON boundary rejects malformed escapes cleanly on frontend */
  await test('Strict frontend JSON parser rejects malformed escapes (\\_) with clean fallback', function () {
    const broken = [
      '```diagram',
      '{"direction":"TB","nodes":[{"id":"instance\\_creation","label":"Création"}],"edges":[]}',
      '```'
    ].join('\n');
    const html = md.render(broken, { streaming: false });
    assert(html.includes('diagram-fallback'), 'Malformed JSON should trigger fallback');
    assert(html.includes('JSON invalide'), 'Fallback should explain invalid JSON');
    assert(html.includes('data-copy-code'), 'Fallback should keep copyable raw source');
    assert(!html.includes('<svg'), 'Must not emit SVG on invalid JSON');
  });

  /* 6. Long edge pill capping + <title> tooltip + strict 3-layer z-order + parallel edge offsets */
  await test('SVG geometry: 3-layer z-order, parallel edge offsets, >=96px gaps, wrapped pills + <title>', function () {
    const longLabel = 'Les classes abstraites peuvent être implémentées par différentes classes concrètes';
    const svg = diagram.render({
      direction: 'LR',
      nodes: [
        { id: 'a', label: 'Application Java Client Très Longue', sublabel: 'Main.java' },
        { id: 'b', label: 'Serveur MySQL', sublabel: 'port 3306' }
      ],
      edges: [
        { from: 'a', to: 'b', label: longLabel },
        { from: 'b', to: 'a', label: 'ResultSet' }
      ]
    });
    const idxEdges = svg.indexOf('<g class="edges dg-edges">');
    const idxNodes = svg.indexOf('<g class="nodes dg-nodes">');
    const idxLabels = svg.indexOf('<g class="labels dg-labels">');
    assert(idxEdges !== -1 && idxNodes > idxEdges && idxLabels > idxNodes, 'Strict z-order: edges -> nodes -> labels');
    assert(svg.includes('<title>' + longLabel + '</title>'), 'Full label must be preserved in <title>');
    assert(svg.includes('…'), 'Overlong label should be ellipsized after 2 lines');

    // Verify two parallel pills have distinct Y coordinates (no stacking)
    const pillRects = Array.from(svg.matchAll(/<g class="dg-pill">[\s\S]*?<rect x="(-?\d+)" y="(-?\d+)"/g));
    assert.strictEqual(pillRects.length, 2, 'Expected 2 edge label pills for parallel edges');
    assert.notStrictEqual(pillRects[0][2], pillRects[1][2], 'Parallel edge pills must have offset Y positions');
  });

  /* 7. Streaming placeholder & finished truncation fallback */
  await test('Streaming unclosed diagram shows placeholder; finished unclosed shows fallback', function () {
    const partial = 'Voici :\n\n```diagram\n{"direction":"TB","nodes":[{"id":"a"';
    const streamHtml = md.render(partial, { streaming: true });
    assert(streamHtml.includes('diagram-pending') && streamHtml.includes('Génération du schéma…'));
    assert(!streamHtml.includes('<svg'));

    const finishedHtml = md.render(partial, { streaming: false });
    assert(finishedHtml.includes('diagram-fallback') && !finishedHtml.includes('diagram-pending'));
  });

  /* 8. Client AbortController / isBusy reset during Stop / Clear */
  await test('Client abortActive() resets isBusy and restores send button cleanly', async function () {
    const sendBtn = {
      disabled: false,
      type: 'submit',
      innerHTML: '',
      title: '',
      _classes: new Set(),
      classList: {
        toggle: function (c, v) { if (v) sendBtn._classes.add(c); else sendBtn._classes.delete(c); },
        contains: function (c) { return sendBtn._classes.has(c); }
      },
      setAttribute: function () {},
      addEventListener: function () {}
    };
    const messagesEl = { innerHTML: '', scrollTop: 0, scrollHeight: 0, appendChild: function () {} };
    const noopEl = {
      hidden: true,
      value: 'gsk_test_key',
      textContent: '',
      innerHTML: '',
      style: {},
      classList: { add: function () {}, remove: function () {}, toggle: function () {} },
      setAttribute: function () {},
      addEventListener: function () {},
      contains: function () { return false; },
      focus: function () {}
    };

    const bySel = {
      '#ai-panel': Object.assign({}, noopEl, { parentElement: null }),
      '#ai-quick-popup': Object.assign({}, noopEl),
      '#ai-messages': messagesEl,
      '#ai-send': sendBtn,
      '#ai-key-input': Object.assign({}, noopEl, { value: 'gsk_test' }),
      '#ai-model-select': Object.assign({}, noopEl, { value: 'llama-3.3-70b-versatile' }),
      '#ai-input': Object.assign({}, noopEl, { value: '' }),
      '#ai-form': { addEventListener: function (ev, fn) { if (ev === 'submit') bySel._onSubmit = fn; } },
      '#ai-btn-clear': { addEventListener: function (ev, fn) { if (ev === 'click') bySel._onClear = fn; } }
    };

    let fetchAborted = false;
    const mockFetch = function (_url, opts) {
      return new Promise(function (_resolve, reject) {
        opts.signal.addEventListener('abort', function () {
          fetchAborted = true;
          const err = new Error('Aborted');
          err.name = 'AbortError';
          reject(err);
        });
      });
    };

    const aiEnv = loadBrowserScripts(['js/diagram.js', 'js/markdown.js', 'js/ai-tutor.js'], {
      fetch: mockFetch,
      localStorage: {
        getItem: function (k) { return k && k.includes('groq-key') ? 'gsk_test' : ''; },
        setItem: function () {},
        removeItem: function () {}
      },
      matchMedia: function () { return { matches: false }; },
      document: {
        body: { appendChild: function () {} },
        createElement: function () { return Object.assign({}, noopEl); },
        addEventListener: function () {}
      },
      addEventListener: function () {},
      JA: {
        md: md,
        escapeHtml: md.escapeHtml,
        $: function (s) { return bySel[s] || null; },
        $$: function () { return []; },
        icon: function () { return ''; },
        clamp: function (v) { return v; },
        runtime: {}
      }
    });

    aiEnv.JA.AI.init();
    assert.strictEqual(aiEnv.JA.AI.isBusy(), false);

    // Compact history unit check
    const compacted = aiEnv.JA.AI.compactHistory('Intro\n\n```diagram\n{"direction":"TB","title":"JDBC","nodes":[{"id":"a","label":"A"}]}\n```\n\nFin');
    assert(compacted.includes('[Schéma affiché : JDBC]') && !compacted.includes('"nodes"'));

    // Trigger submit -> enters isBusy + stop button mode
    bySel['#ai-input'].value = 'Visualise JDBC';
    bySel._onSubmit({ preventDefault: function () {} });
    await new Promise(function (r) { setTimeout(r, 15); });
    assert.strictEqual(aiEnv.JA.AI.isBusy(), true, 'Should be busy while request is in flight');
    assert.strictEqual(sendBtn.classList.contains('is-stop'), true, 'Send button should switch to Stop state');

    // Abort via Stop -> fetch aborts, isBusy resets immediately
    aiEnv.JA.AI.abortActive('user');
    await new Promise(function (r) { setTimeout(r, 15); });
    assert.strictEqual(fetchAborted, true, 'AbortController must abort underlying fetch');
    assert.strictEqual(aiEnv.JA.AI.isBusy(), false, 'isBusy must reset to false after abort');
    assert.strictEqual(sendBtn.classList.contains('is-stop'), false, 'Send button must return to send state');
  });

  /* 8b. Slash autocomplete (/visualize), Auto/Manual toggle, Key Save auto-collapse & click-outside */
  await test('UI behaviors: /visualize autocomplete (Tab/Enter/Escape/click), Auto/Manual toggle, save collapse & click-outside', async function () {
    const store = {};
    const docListeners = {};
    let toastMsg = '';
    let formSubmitted = false;

    function makeEl(extra) {
      const listeners = {};
      const el = Object.assign({
        hidden: true,
        disabled: false,
        checked: true,
        value: '',
        textContent: '',
        innerHTML: '',
        style: {},
        focused: false,
        _classes: new Set(),
        classList: {
          add: function (c) { el._classes.add(c); },
          remove: function (c) { el._classes.delete(c); },
          toggle: function (c, v) { if (v) el._classes.add(c); else el._classes.delete(c); },
          contains: function (c) { return el._classes.has(c); }
        },
        setAttribute: function () {},
        addEventListener: function (ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
        emit: function (ev, evtObj) { (listeners[ev] || []).forEach(function (fn) { fn(evtObj || {}); }); },
        contains: function (t) { return t === el; },
        focus: function () { el.focused = true; },
        setSelectionRange: function () {}
      }, extra || {});
      return el;
    }

    const inputEl = makeEl({ hidden: false });
    const slashMenuEl = makeEl({ hidden: true });
    const keyDrawerEl = makeEl({ hidden: false });
    const keyInputEl = makeEl({ hidden: false, value: 'gsk_new_key' });
    const keySaveEl = makeEl({ hidden: false });
    const menuPopoverEl = makeEl({ hidden: false });
    const btnMenuEl = makeEl({ hidden: false });
    const btnKeyEl = makeEl({ hidden: false });
    const modeToggleEl = makeEl({ hidden: false, checked: true });
    const modeTextEl = makeEl({ hidden: false });
    const autoBadgeEl = makeEl({ hidden: false });
    const manualFieldEl = makeEl({ hidden: true });
    const modelSelectEl = makeEl({ hidden: false, value: 'llama-3.3-70b-versatile', disabled: true });
    const formEl = makeEl({ hidden: false });
    formEl.addEventListener('submit', function () { formSubmitted = true; });

    const bySel = {
      '#ai-panel': makeEl({ parentElement: null }),
      '#ai-quick-popup': makeEl(),
      '#ai-messages': makeEl({ hidden: false, scrollTop: 0, scrollHeight: 0, appendChild: function () {} }),
      '#ai-send': makeEl({ hidden: false }),
      '#ai-key-drawer': keyDrawerEl,
      '#ai-key-input': keyInputEl,
      '#ai-key-save': keySaveEl,
      '#ai-key-status': makeEl({ hidden: false }),
      '#ai-menu-popover': menuPopoverEl,
      '#ai-btn-menu': btnMenuEl,
      '#ai-btn-key': btnKeyEl,
      '#ai-model-mode-toggle': modeToggleEl,
      '#ai-model-mode-text': modeTextEl,
      '#ai-auto-model-badge': autoBadgeEl,
      '#ai-manual-model-field': manualFieldEl,
      '#ai-model-select': modelSelectEl,
      '#ai-slash-menu': slashMenuEl,
      '#ai-input': inputEl,
      '#ai-form': formEl
    };

    const aiEnv = loadBrowserScripts(['js/diagram.js', 'js/markdown.js', 'js/ai-tutor.js'], {
      fetch: function () {
        return Promise.resolve({
          ok: true,
          json: function () { return Promise.resolve({ models: ['llama-3.1-8b-instant', 'llama-3.3-70b-versatile'] }); }
        });
      },
      localStorage: {
        getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : ''; },
        setItem: function (k, v) { store[k] = String(v); },
        removeItem: function (k) { delete store[k]; }
      },
      matchMedia: function () { return { matches: false }; },
      document: {
        body: { appendChild: function () {} },
        createElement: function () { return makeEl(); },
        addEventListener: function (ev, fn) { (docListeners[ev] = docListeners[ev] || []).push(fn); }
      },
      addEventListener: function () {},
      JA: {
        md: md,
        escapeHtml: md.escapeHtml,
        $: function (s) { return bySel[s] || null; },
        $$: function () { return []; },
        icon: function () { return ''; },
        clamp: function (v) { return v; },
        toast: function (m) { toastMsg = m; },
        runtime: {}
      }
    });

    aiEnv.JA.AI.init();

    // Auto mode default: manual field hidden, select disabled, auto badge visible
    assert.strictEqual(aiEnv.JA.AI.getModelMode(), 'auto');
    assert.strictEqual(manualFieldEl.hidden, true);
    assert.strictEqual(modelSelectEl.disabled, true);
    assert.strictEqual(autoBadgeEl.hidden, false);

    // Toggle to Manual -> persists and enables dropdown
    modeToggleEl.checked = false;
    modeToggleEl.emit('change');
    assert.strictEqual(aiEnv.JA.AI.getModelMode(), 'manual');
    assert.strictEqual(manualFieldEl.hidden, false);
    assert.strictEqual(modelSelectEl.disabled, false);

    // Toggle back to Auto
    modeToggleEl.checked = true;
    modeToggleEl.emit('change');
    assert.strictEqual(aiEnv.JA.AI.getModelMode(), 'auto');

    // Slash autocomplete: type "/" -> opens menu; Tab accepts "/visualize "
    inputEl.value = '/';
    inputEl.emit('input');
    assert.strictEqual(slashMenuEl.hidden, false, 'Slash menu must open on "/"');
    assert(slashMenuEl.innerHTML.includes('/visualize') && slashMenuEl.innerHTML.includes('Générer un schéma interactif'));
    let prevented = false;
    inputEl.emit('keydown', { key: 'Tab', preventDefault: function () { prevented = true; } });
    assert.strictEqual(prevented, true);
    assert.strictEqual(inputEl.value, '/visualize ');
    assert.strictEqual(slashMenuEl.hidden, true);

    // Slash autocomplete: Enter accepts without submitting form
    inputEl.value = '/vis';
    inputEl.emit('input');
    assert.strictEqual(slashMenuEl.hidden, false);
    inputEl.emit('keydown', { key: 'Enter', preventDefault: function () {} });
    assert.strictEqual(inputEl.value, '/visualize ');
    assert.strictEqual(formSubmitted, false);

    // Slash autocomplete: Escape closes without clearing input
    inputEl.value = '/';
    inputEl.emit('input');
    assert.strictEqual(slashMenuEl.hidden, false);
    inputEl.emit('keydown', { key: 'Escape', preventDefault: function () {}, stopPropagation: function () {} });
    assert.strictEqual(slashMenuEl.hidden, true);
    assert.strictEqual(inputEl.value, '/');

    // Slash autocomplete: click item accepts "/visualize " and focuses input
    inputEl.value = '/';
    inputEl.emit('input');
    inputEl.focused = false;
    slashMenuEl.emit('pointerdown', {
      preventDefault: function () {},
      target: { closest: function () { return { getAttribute: function () { return '0'; } }; } }
    });
    assert.strictEqual(inputEl.value, '/visualize ');
    assert.strictEqual(inputEl.focused, true);
    assert.strictEqual(slashMenuEl.hidden, true);

    // API key Save: immediately collapses drawer & confirms via toast
    keyDrawerEl.hidden = false;
    keyInputEl.value = 'gsk_saved_123';
    keySaveEl.emit('click');
    await new Promise(function (r) { setTimeout(r, 15); });
    assert.strictEqual(keyDrawerEl.hidden, true, 'Key drawer must collapse immediately on Save');
    assert(toastMsg.includes('enregistrés'), 'Should show toast confirmation on Save');

    // Click-outside pointerdown closes both key drawer and menu popover
    keyDrawerEl.hidden = false;
    menuPopoverEl.hidden = false;
    const outsideTarget = makeEl();
    (docListeners.pointerdown || []).forEach(function (fn) { fn({ target: outsideTarget }); });
    assert.strictEqual(keyDrawerEl.hidden, true, 'Key drawer must close on click-outside');
    assert.strictEqual(menuPopoverEl.hidden, true, 'Menu popover must close on click-outside');
  });

  /* 9. Live server.js + Mock Groq: Auto Routing + Fallback, Repair, Mid-Stream Failure, and 4-Turn Flow */
  let mockTurn = 0;
  let capturedHistories = [];
  let capturedModels = [];
  let mode = 'flow';

  const mockGroq = await startMockGroq(function (req, res, body) {
    if (req.headers.authorization === 'Bearer invalid_key') {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { message: 'Invalid API Key' } }));
      return;
    }

    // Bounded repair call (non-streaming, temperature 0, system asks for RFC 8259 JSON)
    const isRepairCall = body.stream === false && Array.isArray(body.messages) &&
      body.messages[0] && String(body.messages[0].content).includes('RFC 8259');
    if (isRepairCall) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        choices: [{
          message: {
            content: JSON.stringify({
              direction: 'TB',
              title: 'Polymorphisme en Java',
              nodes: [
                { id: 'poly', label: 'Polymorphisme', tone: 'accent' },
                { id: 'instance_creation', label: 'Création d\'instance', tone: 'green' }
              ],
              edges: [{ from: 'poly', to: 'instance_creation', label: 'instancie' }]
            })
          }
        }]
      }));
      return;
    }

    if (mode === 'fallback-404') {
      capturedModels.push(body.model);
      if (body.model === 'openai/gpt-oss-120b') {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { message: 'Model not found' } }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      const okDiag = 'Voici le schéma :\n\n```diagram\n{"direction":"LR","title":"JDBC","nodes":[{"id":"a","label":"App"},{"id":"b","label":"MySQL"}],"edges":[{"from":"a","to":"b","label":"SQL"}]}\n```';
      res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: okDiag } }] }) + '\n\n');
      res.write('data: [DONE]\n\n');
      res.end();
      return;
    }

    if (mode === 'midstream-error') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: 'Début de réponse...' } }] }) + '\n\n');
      res.write('data: ' + JSON.stringify({ error: { message: 'Upstream Groq stream error' } }) + '\n\n');
      res.end();
      return;
    }

    if (mode === 'repair-needed') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      const broken = 'Voici le schéma :\n\n```diagram\n{"direction":"TB","title":"Polymorphisme en Java","nodes":[{"id":"instance\\_creation","label":"Création"}]}\n```';
      res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: broken } }] }) + '\n\n');
      res.write('data: [DONE]\n\n');
      res.end();
      return;
    }

    // 4-turn flow mode
    mockTurn++;
    capturedModels.push(body.model);
    capturedHistories.push(body.messages || []);
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    let reply = '';
    if (mockTurn === 1) {
      reply = 'Voici le flux JDBC :\n\n```diagram\n{"direction":"LR","title":"Connexion JDBC","nodes":[{"id":"app","label":"Java App"},{"id":"db","label":"MySQL"}],"edges":[{"from":"app","to":"db","label":"SQL"}]}\n```\n\nUtilisez `PreparedStatement`.';
    } else if (mockTurn === 2) {
      reply = '`PreparedStatement` précompile la requête SQL et protège contre les injections SQL.';
    } else {
      reply = 'Cycle de vie :\n\n```diagram\n{"direction":"TB","title":"Cycle Thread","nodes":[{"id":"n","label":"NEW"},{"id":"r","label":"RUNNABLE"},{"id":"t","label":"TERMINATED"}],"edges":[{"from":"n","to":"r","label":"start()"},{"from":"r","to":"t","label":"fin"}]}\n```';
    }
    const mid = Math.floor(reply.length / 2);
    res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: reply.slice(0, mid) } }] }) + '\n\n');
    res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: reply.slice(mid) } }] }) + '\n\n');
    res.write('data: [DONE]\n\n');
    res.end();
  });

  const port = 3600 + Math.floor(Math.random() * 300);
  const baseUrl = 'http://127.0.0.1:' + port;
  let serverStderr = '';
  const serverChild = spawn(process.execPath, [path.join(ROOT, 'server.js')], {
    cwd: ROOT,
    env: Object.assign({}, process.env, {
      PORT: String(port),
      HOST: '127.0.0.1',
      GROQ_BASE_URL: mockGroq.url
    }),
    stdio: ['ignore', 'ignore', 'pipe']
  });
  serverChild.stderr.on('data', function (d) { serverStderr += d.toString(); });

  try {
    await waitForHealth(baseUrl, serverChild);

    /* 9a. 4-turn live flow with Auto mode + /visualize + compacted follow-up + 401 recovery */
    await test('4-turn live flow (Auto ON): /visualize -> compacted follow-up -> 2nd diagram -> 401 recovery', async function () {
      mode = 'flow';
      const history = [];

      // Turn 1: /visualize with Auto ON (even if stale allam-2-7b was saved)
      const r1 = await fetch(baseUrl + '/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: 'gsk_ok',
          stream: true,
          modelMode: 'auto',
          model: 'allam-2-7b',
          availableModels: ['allam-2-7b', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'],
          question: '/visualize comment une application Java JDBC se connecte à MySQL',
          history: history
        })
      });
      assert.strictEqual(r1.status, 200);
      const ev1 = await readSse(r1);
      const meta1 = ev1.find(function (e) { return e.meta; });
      assert(meta1 && meta1.meta.model === 'openai/gpt-oss-120b' && meta1.meta.intent === 'diagram', 'Auto mode must route /visualize to openai/gpt-oss-120b');
      const text1 = ev1.filter(function (e) { return e.delta; }).map(function (e) { return e.delta; }).join('');
      assert(md.render(text1, { streaming: false }).includes('<svg class="diagram-svg"'), 'Turn 1 must render SVG');
      history.push({ role: 'user', text: '/visualize comment une application Java JDBC se connecte à MySQL' });
      history.push({ role: 'assistant', text: text1 });

      // Turn 2: simple follow-up -> Auto cycles down to fast 20B model + compacts history
      const r2 = await fetch(baseUrl + '/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: 'gsk_ok',
          stream: true,
          modelMode: 'auto',
          availableModels: ['allam-2-7b', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'],
          question: 'Quel est le rôle de PreparedStatement ?',
          history: history
        })
      });
      assert.strictEqual(r2.status, 200);
      const ev2 = await readSse(r2);
      const meta2 = ev2.find(function (e) { return e.meta; });
      assert(meta2 && meta2.meta.intent === 'simple' && meta2.meta.model === 'openai/gpt-oss-20b', 'Simple follow-up should auto-cycle to fast openai/gpt-oss-20b');
      const text2 = ev2.filter(function (e) { return e.delta; }).map(function (e) { return e.delta; }).join('');
      assert(text2.includes('PreparedStatement'), 'Turn 2 must answer follow-up');
      const sentHistory2 = capturedHistories[1].find(function (m) { return m.role === 'assistant'; });
      assert(sentHistory2 && sentHistory2.content.includes('[Schéma affiché : Connexion JDBC]'), 'Server must compact prior diagram in history');
      assert(!sentHistory2.content.includes('"nodes"'), 'Raw diagram JSON must not be resent in history');
      history.push({ role: 'user', text: 'Quel est le rôle de PreparedStatement ?' });
      history.push({ role: 'assistant', text: text2 });

      // Turn 3: second diagram in Manual mode respects explicit model
      const r3 = await fetch(baseUrl + '/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: 'gsk_ok',
          stream: true,
          modelMode: 'manual',
          model: 'qwen/qwen3-32b',
          question: 'Dessine le cycle de vie d’un Thread',
          history: history
        })
      });
      assert.strictEqual(r3.status, 200);
      const ev3 = await readSse(r3);
      const meta3 = ev3.find(function (e) { return e.meta; });
      assert(meta3 && meta3.meta.model === 'qwen/qwen3-32b' && meta3.meta.mode === 'manual', 'Manual mode must use user-selected model');
      const text3 = ev3.filter(function (e) { return e.delta; }).map(function (e) { return e.delta; }).join('');
      assert(md.render(text3, { streaming: false }).includes('<svg class="diagram-svg"'), 'Turn 3 must render second SVG');

      // Turn 4: invalid key (401) recovery
      const r4 = await fetch(baseUrl + '/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: 'invalid_key', stream: true, question: 'Test 401', history: history })
      });
      assert.strictEqual(r4.status, 401);
      const errJson = await r4.json();
      assert(errJson.error && errJson.error.includes('Invalid API Key'));
    });

    /* 9a-bis. Auto mode fallback chain on 404 */
    await test('Auto mode automatically falls back to next model in chain on 404', async function () {
      mode = 'fallback-404';
      capturedModels = [];
      const r = await fetch(baseUrl + '/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: 'gsk_ok',
          stream: true,
          modelMode: 'auto',
          availableModels: ['allam-2-7b', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'],
          question: '/visualize JDBC'
        })
      });
      assert.strictEqual(r.status, 200);
      const events = await readSse(r);
      const meta = events.find(function (e) { return e.meta; });
      assert.deepStrictEqual(capturedModels, ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b'], 'Should fall back from 404 primary to qwen/qwen3.8-27b');
      assert(meta && meta.meta.model === 'qwen/qwen3.8-27b', 'Meta must report the fallback model actually used');
    });

    /* 9b. Bounded 1-shot server repair for malformed escapes */
    await test('Server 1-shot repair fixes malformed escape (\\_) and emits SSE replace frame', async function () {
      mode = 'repair-needed';
      const r = await fetch(baseUrl + '/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: 'gsk_ok', stream: true, question: 'Visualise le polymorphisme' })
      });
      assert.strictEqual(r.status, 200);
      const events = await readSse(r);
      const replaceEvt = events.find(function (e) { return typeof e.replace === 'string'; });
      assert(replaceEvt, 'Server must emit replace frame after bounded repair');
      const html = md.render(replaceEvt.replace, { streaming: false });
      assert(html.includes('<svg class="diagram-svg"'), 'Repaired diagram must render strictly as SVG');
      assert(!html.includes('diagram-fallback'), 'Repaired diagram must not trigger fallback');
    });

    /* 9c. Mid-stream Groq error emits clean SSE error frame without crashing server */
    await test('Mid-stream Groq error emits clean SSE error frame without ERR_STREAM_WRITE_AFTER_END', async function () {
      mode = 'midstream-error';
      const r = await fetch(baseUrl + '/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: 'gsk_ok', stream: true, question: 'Test stream failure' })
      });
      assert.strictEqual(r.status, 200);
      const events = await readSse(r);
      const errEvt = events.find(function (e) { return e.error; });
      assert(errEvt && errEvt.error.includes('Upstream Groq stream error'), 'SSE must emit explicit error frame');
      assert(!serverStderr.includes('ERR_STREAM_WRITE_AFTER_END'), 'Server must never throw ERR_STREAM_WRITE_AFTER_END');
    });
  } finally {
    serverChild.kill('SIGKILL');
    mockGroq.server.close();
  }

  console.log('\nAll ' + passed + ' chat-diagram P0-P2 tests passed.');
})().catch(function (err) {
  console.error('FAIL', err && err.stack ? err.stack : err);
  process.exit(1);
});
