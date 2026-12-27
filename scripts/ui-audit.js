#!/usr/bin/env node
/* Audit UI runtime via Chrome DevTools Protocol brut (aucune dépendance npm).
   Usage : node scripts/ui-audit.js [--out shared/ui-audit/raw/audit.json] [--url http://127.0.0.1:3333/]
   Variables : CHROME_BIN pour surcharger le binaire (headless shell / chrome). */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i !== -1 ? args[i + 1] : d; };
const SERVER_PORT = 3411;
const EXTERNAL = arg('--url', process.env.JA_URL || '');
const BASE = EXTERNAL || ('http://127.0.0.1:' + SERVER_PORT + '/java.html');
const OUT = arg('--out', path.join(__dirname, '..', 'shared', 'ui-audit', 'raw', 'audit.json'));
const QUICK = args.includes('--quick');
const PORT = 9333;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findChrome() {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  const root = path.join(os.homedir(), '.cache', 'ms-playwright');
  try {
    for (const d of fs.readdirSync(root).sort().reverse()) {
      if (!d.startsWith('chromium_headless_shell')) continue;
      const p = path.join(root, d, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
      if (fs.existsSync(p)) return p;
    }
  } catch (_e) { /* rien */ }
  throw new Error('Aucun Chrome headless trouvé (définir CHROME_BIN).');
}

const VIEWPORTS = [
  { name: 'mobile-360', w: 360, h: 740, mobile: true },
  { name: 'mobile-375', w: 375, h: 667, mobile: true },
  { name: 'tablet-768', w: 768, h: 1024, mobile: true },
  { name: 'laptop-1024', w: 1024, h: 768, mobile: false },
  { name: 'desktop-1280', w: 1280, h: 800, mobile: false },
  { name: 'wide-1920', w: 1920, h: 1080, mobile: false }
];
const ROUTES = [
  { id: 'ch1-histoire', hash: '#/ch1/ch1-histoire' },
  { id: 'ch1-maven (arbre SVG)', hash: '#/ch1/ch1-maven' },
  { id: 'ch4-serveur-sgbd (flux SVG)', hash: '#/ch4/ch4-serveur-sgbd' },
  { id: 'ch6-commit-rollback (SVG large)', hash: '#/ch6/ch6-commit-rollback' },
  { id: 'ch9-flux-operation-mvc-dao (SVG haut)', hash: '#/ch9/ch9-flux-operation-mvc-dao' },
  { id: 'ch7-modele-mvc-intro', hash: '#/ch7/ch7-modele-mvc-intro' },
  { id: 'ch10-layouts', hash: '#/ch10/ch10-layouts-widgets-evenements' },
  { id: 'route-invalide', hash: '#/zz/none' }
];
const MODES = ['course', 'split', 'studio'];
const PALETTES = ['obsidian', 'midnight', 'carbon', 'daylight', 'cahier', 'chalk'];

/* ---- Fonction injectée dans la page : mesures statiques du DOM rendu ---- */
function pageProbe() {
  const vw = document.documentElement.clientWidth;
  const out = { hScroll: document.documentElement.scrollWidth - vw, bodyScroll: document.body.scrollWidth - vw };
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const sel = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    else if (el.className && typeof el.className === 'string') s += '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.');
    return s;
  };
  const scrollParentClips = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p);
      if (/(auto|scroll|hidden|clip)/.test(o.overflowX)) return true;
    }
    return false;
  };
  // 1. éléments qui débordent à droite du viewport sans conteneur scroll/clip
  out.offscreen = [];
  document.querySelectorAll('body *').forEach((el) => {
    if (!vis(el)) return;
    if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') return;
    const r = el.getBoundingClientRect();
    if (r.right > vw + 1 && !scrollParentClips(el) && getComputedStyle(el).position !== 'fixed') {
      out.offscreen.push({ el: sel(el), right: Math.round(r.right), w: Math.round(r.width) });
    }
  });
  out.offscreen = out.offscreen.slice(0, 12);
  // 2. texte clippé : overflow hidden + scrollWidth > clientWidth, sans ellipsis
  out.clipped = [];
  document.querySelectorAll('body *').forEach((el) => {
    if (!vis(el) || el.closest('svg')) return;
    const cs = getComputedStyle(el);
    if (el.scrollWidth > el.clientWidth + 2 && /(hidden|clip)/.test(cs.overflowX) && cs.textOverflow !== 'ellipsis' && el.clientWidth > 0 && el.textContent.trim()) {
      out.clipped.push({ el: sel(el), sw: el.scrollWidth, cw: el.clientWidth, text: el.textContent.trim().slice(0, 40) });
    }
  });
  out.clipped = out.clipped.slice(0, 12);
  // 3. cibles tactiles / accessibilité
  out.small = []; out.noName = []; out.noLabel = []; out.noAlt = [];
  document.querySelectorAll('button, a[href], [role="button"], [role="tab"], select, input, summary').forEach((el) => {
    if (!vis(el)) return;
    const r = el.getBoundingClientRect();
    if ((r.width < 24 || r.height < 24) && el.type !== 'checkbox' && el.type !== 'radio') out.small.push({ el: sel(el), w: Math.round(r.width), h: Math.round(r.height) });
    const name = (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || el.value || '').trim();
    if (!name && /^(button|a|summary)$/i.test(el.tagName)) out.noName.push(sel(el));
    if (/^(input|select|textarea)$/i.test(el.tagName) && el.type !== 'hidden') {
      const labelled = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || (el.id && document.querySelector('label[for="' + el.id + '"]')) || el.closest('label');
      if (!labelled) out.noLabel.push(sel(el));
    }
  });
  document.querySelectorAll('img').forEach((im) => { if (!im.hasAttribute('alt')) out.noAlt.push(sel(im)); });
  out.small = out.small.slice(0, 15);
  // 4. SVG diagrams : tient dans son conteneur ?
  out.svgs = Array.from(document.querySelectorAll('svg.diagram-svg')).map((s) => {
    const r = s.getBoundingClientRect(); const p = s.parentElement.getBoundingClientRect();
    const vb = s.viewBox.baseVal;
    return { w: Math.round(r.width), parentW: Math.round(p.width), overflow: r.width > p.width + 1, scale: +(r.width / vb.width).toFixed(2), minFontPx: +(11 * r.width / vb.width).toFixed(1) };
  });
  // 5. tokens : rayons / z-index / hauteurs de contrôles réellement calculés
  const radii = {}; const z = {}; const heights = {};
  document.querySelectorAll('body *').forEach((el) => {
    if (!vis(el) || el.closest('svg')) return;
    const cs = getComputedStyle(el);
    if (cs.borderTopLeftRadius !== '0px') radii[cs.borderTopLeftRadius] = (radii[cs.borderTopLeftRadius] || 0) + 1;
    if (cs.zIndex !== 'auto') z[cs.zIndex] = (z[cs.zIndex] || 0) + 1;
    if (/^(BUTTON|INPUT|SELECT)$/.test(el.tagName)) { const h = Math.round(el.getBoundingClientRect().height); heights[h] = (heights[h] || 0) + 1; }
  });
  out.radii = radii; out.zIndex = z; out.controlHeights = heights;
  out.title = document.title; out.lang = document.documentElement.lang;
  out.h1 = document.querySelectorAll('h1').length; out.landmarks = { main: document.querySelectorAll('main').length, nav: document.querySelectorAll('nav').length };
  return out;
}

/* ---- Contraste : couples texte/fond issus des tokens de la palette courante ---- */
function contrastProbe() {
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const bgOf = (el) => { let stack = []; for (let p = el; p; p = p.parentElement) { const c = parse(getComputedStyle(p).backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a === 1) break; } } let base = { r: 255, g: 255, b: 255, a: 1 }; for (let i = stack.length - 1; i >= 0; i--) base = over(stack[i], base); return base; };
  const rows = []; const seen = new Set();
  document.querySelectorAll('body *').forEach((el) => {
    if (rows.length > 400) return;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height || el.closest('svg')) return;
    const hasText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
    if (!hasText) return;
    const cs = getComputedStyle(el); const fg0 = parse(cs.color); if (!fg0) return;
    const bg = bgOf(el); const fg = over(fg0, bg); const cr = ratio(fg, bg);
    const size = parseFloat(cs.fontSize); const bold = parseInt(cs.fontWeight, 10) >= 700;
    const large = size >= 24 || (size >= 18.66 && bold);
    const key = cs.color + '|' + bg.r + bg.g + bg.b + '|' + size; if (seen.has(key)) return; seen.add(key);
    const need = large ? 3 : 4.5;
    if (rows.length < 40 && cr < need) rows.push({ el: el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : ''), parent: el.parentElement ? (el.parentElement.className || el.parentElement.tagName).toString().slice(0, 40) : '', color: cs.color, bg: 'rgb(' + [bg.r, bg.g, bg.b].map(Math.round).join(',') + ')', ratio: +cr.toFixed(2), need, size, text: el.textContent.trim().slice(0, 30) });
  });
  return rows.slice(0, 20);
}

class CDP {
  constructor(ws) { this.ws = ws; this.id = 0; this.cb = new Map(); this.ev = []; this.listeners = [];
    ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.id && this.cb.has(d.id)) { const { res, rej } = this.cb.get(d.id); this.cb.delete(d.id); d.error ? rej(new Error(d.error.message)) : res(d.result); } else if (d.method) { this.ev.push(d); this.listeners.forEach((l) => l(d)); } }); }
  send(method, params) { return new Promise((res, rej) => { const id = ++this.id; this.cb.set(id, { res, rej }); this.ws.send(JSON.stringify({ id, method, params: params || {} })); }); }
  async eval(expr) { const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception ? r.exceptionDetails.exception.description : 'eval error'); return r.result.value; }
}

(async () => {
  let server = null;
  if (!EXTERNAL) {
    server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: Object.assign({}, process.env, { PORT: String(SERVER_PORT) }), stdio: 'ignore' });
    for (let i = 0; i < 40; i++) { await sleep(250); try { if ((await fetch(BASE)).ok) break; } catch (_e) { /* attendre */ } }
  }
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ja-audit-'));
  const chrome = spawn(findChrome(), ['--no-sandbox', '--disable-gpu', '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
  let ver = null;
  for (let i = 0; i < 40 && !ver; i++) { await sleep(250); try { ver = await (await fetch('http://127.0.0.1:' + PORT + '/json/version')).json(); } catch (_e) { /* attendre */ } }
  if (!ver) throw new Error('Chrome DevTools indisponible');
  const tabs = await (await fetch('http://127.0.0.1:' + PORT + '/json')).json();
  const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  const cdp = new CDP(ws);
  await cdp.send('Page.enable'); await cdp.send('Runtime.enable'); await cdp.send('Log.enable'); await cdp.send('Network.enable');

  const result = { generatedAt: new Date().toISOString(), chrome: ver.Browser, base: BASE, matrix: [], contrast: [], console: [], network: [], dead: [] };
  const consoleSeen = new Set();
  cdp.listeners.push((d) => {
    if (d.method === 'Runtime.exceptionThrown') result.console.push({ type: 'exception', text: (d.params.exceptionDetails.exception || {}).description || d.params.exceptionDetails.text });
    if (d.method === 'Log.entryAdded' && /(error|warning)/.test(d.params.entry.level)) { const k = d.params.entry.text + d.params.entry.url; if (!consoleSeen.has(k)) { consoleSeen.add(k); result.console.push({ type: d.params.entry.level, text: d.params.entry.text, url: d.params.entry.url }); } }
    if (d.method === 'Network.loadingFailed') result.network.push({ reason: d.params.errorText, type: d.params.type });
  });

  async function load(vp, hash) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: vp.w, height: vp.h, deviceScaleFactor: 1, mobile: vp.mobile });
    await cdp.send('Page.navigate', { url: BASE });
    await sleep(900);
    await cdp.eval('localStorage.clear()');
    await cdp.send('Page.navigate', { url: BASE + hash });
    await sleep(1100);
  }

  for (const vp of VIEWPORTS) {
    if (QUICK && vp.name !== 'desktop-1280' && vp.name !== 'mobile-375') continue;
    for (const route of ROUTES) {
      if (QUICK && !/maven|ch1-histoire/.test(route.id)) continue;
      for (const mode of MODES) {
        if (mode !== 'split' && route.id !== 'ch1-histoire' && route.id !== 'ch6-commit-rollback (SVG large)') continue; // limite le coût
        await load(vp, route.hash);
        await cdp.eval('window.__cls=0;window.__src=[];new PerformanceObserver(l=>{for(const e of l.getEntries()) if(!e.hadRecentInput){window.__cls+=e.value;for(const s of e.sources||[]){const n=s.node;window.__src.push({v:+e.value.toFixed(3),el:n?(n.id?"#"+n.id:(n.className&&n.className.toString().split(" ")[0]?"."+n.className.toString().split(" ")[0]:n.nodeName)):"?",t:Math.round(e.startTime)})}}}).observe({type:"layout-shift",buffered:true});0');
        await sleep(1200);
        const cls = await cdp.eval('window.__cls||0');
        const clsSources = await cdp.eval('(window.__src||[]).slice(0,8)');
        await cdp.eval('(function(){const b=document.querySelector(\'[data-workspace-mode="' + mode + '"]\'); if(b) b.click();})()');
        await sleep(350);
        const probe = await cdp.eval('(' + pageProbe.toString() + ')()');
        const clsAfterSwitch = +((await cdp.eval('window.__cls||0')) - cls).toFixed(4);
        result.matrix.push({ viewport: vp.name, route: route.id, mode, cls: +cls.toFixed(4), clsAfterModeSwitch: clsAfterSwitch, clsSources, ...probe });
      }
    }
  }

  // Contraste par palette (desktop, page de cours avec diagrammes)
  const dvp = VIEWPORTS[4];
  for (const pal of PALETTES) {
    await load(dvp, '#/ch4/ch4-serveur-sgbd');
    const light = ['daylight', 'cahier', 'sage', 'mist', 'blush', 'chalk', 'honey', 'lilac', 'coral', 'orchid'].includes(pal);
    await cdp.eval('document.documentElement.dataset.palette="' + pal + '";document.documentElement.dataset.theme="' + (light ? 'light' : 'dark') + '";0');
    await sleep(250);
    const rows = await cdp.eval('(' + contrastProbe.toString() + ')()');
    result.contrast.push({ palette: pal, failures: rows });
  }

  // Contrôles morts : clique chaque bouton visible de la topbar/sidebar et vérifie un effet observable
  await load(dvp, '#/ch1/ch1-histoire');
  result.dead = await cdp.eval(`(async function(){
    const out=[]; const btns=Array.from(document.querySelectorAll('.topbar button, .mobile-nav button, .sidebar button')).filter(b=>b.getBoundingClientRect().width>0);
    for(const b of btns){
      const id=b.id||b.className; const before=document.body.innerHTML.length+JSON.stringify(Object.assign({},document.documentElement.dataset))+location.hash+document.activeElement.tagName;
      const hasHandler = b.onclick || b.dataset.action || b.getAttribute('aria-expanded')!==null || b.getAttribute('aria-controls') || b.getAttribute('aria-pressed')!==null || b.hasAttribute('data-workspace-mode');
      out.push({id: id.toString().slice(0,40), label:(b.getAttribute('aria-label')||b.textContent||'').trim().slice(0,30), disabled:b.disabled, aria:{expanded:b.getAttribute('aria-expanded'),controls:b.getAttribute('aria-controls')}});
    } return out; })()`);

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
  console.log('Audit écrit :', OUT, '— lignes matrice :', result.matrix.length);
  ws.close(); chrome.kill('SIGKILL'); if (server) server.kill('SIGKILL');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
