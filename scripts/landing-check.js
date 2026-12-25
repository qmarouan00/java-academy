#!/usr/bin/env node
/* Vérifie que landing.html tient dans un seul écran (aucun défilement) sur plusieurs viewports,
   que la police NewBlack est câblée (ou signale le repli), et sauvegarde des captures.
   Usage : node scripts/landing-check.js [--shots shared/ui-audit/raw/shots] */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const args = process.argv.slice(2);
const SHOTS = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : path.join(__dirname, '..', 'shared', 'ui-audit', 'raw', 'shots');
const SP = 3412, CP = 9334, BASE = 'http://127.0.0.1:' + SP + '/landing.html';

function findChrome() {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  const root = path.join(os.homedir(), '.cache', 'ms-playwright');
  for (const d of fs.readdirSync(root).sort().reverse()) {
    const p = path.join(root, d, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
    if (d.startsWith('chromium_headless_shell') && fs.existsSync(p)) return p;
  }
  throw new Error('Chrome headless introuvable');
}
const VPS = [[360, 740, true], [375, 667, true], [768, 1024, true], [1024, 768, false], [1280, 800, false], [1920, 1080, false], [1280, 360, false], [320, 480, true]];
const PALS = ['obsidian', 'cahier', 'daylight'];

(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: Object.assign({}, process.env, { PORT: String(SP) }), stdio: 'ignore' });
  for (let i = 0; i < 40; i++) { await sleep(250); try { if ((await fetch(BASE)).ok) break; } catch (_e) { /* attendre */ } }
  const chrome = spawn(findChrome(), ['--no-sandbox', '--disable-gpu', '--remote-debugging-port=' + CP, '--user-data-dir=' + fs.mkdtempSync(path.join(os.tmpdir(), 'ja-lp-')), 'about:blank'], { stdio: 'ignore' });
  let tabs = null;
  for (let i = 0; i < 40 && !tabs; i++) { await sleep(250); try { tabs = await (await fetch('http://127.0.0.1:' + CP + '/json')).json(); } catch (_e) { /* attendre */ } }
  const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0; const cb = new Map();
  ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.id && cb.has(d.id)) { cb.get(d.id)(d); cb.delete(d.id); } });
  const send = (method, params) => new Promise((res) => { const i = ++id; cb.set(i, res); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  const ev = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result.result.value;
  fs.mkdirSync(SHOTS, { recursive: true });
  let failed = 0;
  const rows = [];
  for (const [w, h, mobile] of VPS) {
    for (const pal of PALS) {
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
      await send('Page.navigate', { url: BASE });
      await sleep(700);
      await ev('document.documentElement.dataset.palette="' + pal + '";document.documentElement.dataset.theme=' + (pal === 'obsidian' ? '"dark"' : '"light"') + ';0');
      const r = await ev(`(function(){const d=document.documentElement;const rows=[...document.querySelectorAll('.lp-link')];
        const clipped=[...document.querySelectorAll('.lp-name,.lp-aside,.lp-foot span,.lp-foot a')].filter(e=>e.offsetParent&&e.scrollWidth>e.clientWidth+1).map(e=>e.className);
        const out=[...document.querySelectorAll('.lp *')].filter(e=>{const b=e.getBoundingClientRect();return b.width&&(b.bottom>innerHeight+1||b.right>innerWidth+1)}).map(e=>e.className||e.tagName);
        return {sx:d.scrollWidth-d.clientWidth, sy:d.scrollHeight-d.clientHeight, bodyY:document.body.scrollHeight-innerHeight, rows:rows.length, out:out.slice(0,4), clipped, font:getComputedStyle(document.querySelector('.lp-name')||document.body).fontFamily.split(',')[0], newblack:document.fonts.check('16px NewBlack'), fs:parseFloat(getComputedStyle(document.querySelector('.lp-link')||document.body).fontSize)};})()`);
      const ok = r.sx <= 0 && r.sy <= 0 && r.bodyY <= 0 && !r.out.length && !r.clipped.length && r.rows > 0;
      if (!ok) failed++;
      rows.push({ vp: w + 'x' + h, pal, ok, ...r });
      if (pal === 'obsidian' || w === 1280) {
        const shot = await send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(SHOTS, `landing-${w}x${h}-${pal}.png`), Buffer.from(shot.result.data, 'base64'));
      }
    }
  }
  console.log(JSON.stringify(rows, null, 1));
  console.log(failed ? `ÉCHEC : ${failed} cas hors écran` : 'OK : aucun défilement ni débordement sur ' + rows.length + ' cas');
  ws.close(); chrome.kill('SIGKILL'); server.kill('SIGKILL');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
