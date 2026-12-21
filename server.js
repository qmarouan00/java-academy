#!/usr/bin/env node
/* ==========================================================================
   Java Academy — Serveur local (zéro dépendance)
   - Sert les fichiers statiques de l'application
   - Expose POST /api/run : compile et exécute du Java avec le JDK local
     (javac + java) dans un répertoire temporaire isolé.
   - Expose GET /api/health : état du service et version du JDK.
   Usage : node server.js   (PORT=3000 par défaut, HOST=127.0.0.1)
   ========================================================================== */
'use strict';

const http = require('http');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const { spawn, execFile } = require('child_process');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3333;
const HOST = process.env.HOST || '127.0.0.1';

const MAX_BODY = 320 * 1024;        // 320 Ko de JSON max
const MAX_SOURCE = 160 * 1024;      // 160 Ko de code Java max
const MAX_STDIN = 24 * 1024;        // 24 Ko d'entrée standard max
const MAX_OUTPUT = 400 * 1024;      // 400 Ko de sortie max (par flux)
const COMPILE_TIMEOUT = 15000;
const RUN_TIMEOUT = 8000;
const MAX_CONCURRENT = 2;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

let javaInfo = { ok: false, version: null, error: null };
let activeRuns = 0;

/* ----------------------------- Détection JDK ----------------------------- */
function detectJava() {
  return new Promise(function (resolve) {
    execFile('javac', ['-version'], { timeout: 5000 }, function (err, stdout, stderr) {
      const out = String(stderr || stdout || '').trim().split('\n')[0];
      if (err) {
        javaInfo = {
          ok: false,
          version: null,
          error: 'javac introuvable. Installez un JDK (17+) et vérifiez que « javac » est dans le PATH.'
        };
      } else {
        javaInfo = { ok: true, version: out || 'javac détecté', error: null };
      }
      resolve(javaInfo);
    });
  });
}

/* ------------------------------ Utilitaires ------------------------------ */
function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(body);
}

function readBody(req, limit) {
  return new Promise(function (resolve, reject) {
    const chunks = [];
    let size = 0;
    let done = false;
    req.on('data', function (chunk) {
      if (done) return;
      size += chunk.length;
      if (size > limit) {
        done = true;
        const err = new Error('Corps de requête trop volumineux.');
        err.statusCode = 413;
        reject(err);
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', function () {
      if (!done) resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', function (err) {
      if (!done) reject(err);
    });
  });
}

/**
 * Lance un processus fils sans shell, avec timeout et plafond de sortie.
 */
function runProcess(command, args, options) {
  return new Promise(function (resolve) {
    const startedAt = Date.now();
    let child;
    try {
      child = spawn(command, args, {
        stdio: ['pipe', 'pipe', 'pipe'],
        detached: process.platform !== 'win32',
        env: Object.assign({}, process.env, { LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' })
      });
    } catch (err) {
      resolve({ spawnError: err.message, stdout: '', stderr: '', exitCode: null, timedOut: false, timeMs: 0 });
      return;
    }

    let stdout = '';
    let stderr = '';
    let outTruncated = false;
    let errTruncated = false;
    let timedOut = false;
    let settled = false;

    function append(current, chunk, truncatedFlag) {
      if (current.length >= MAX_OUTPUT) return { text: current, truncated: true };
      const next = current + chunk.toString('utf8');
      if (next.length > MAX_OUTPUT) {
        return { text: next.slice(0, MAX_OUTPUT), truncated: true };
      }
      return { text: next, truncated: truncatedFlag };
    }

    child.stdout.on('data', function (chunk) {
      const r = append(stdout, chunk, outTruncated);
      stdout = r.text;
      outTruncated = r.truncated;
    });
    child.stderr.on('data', function (chunk) {
      const r = append(stderr, chunk, errTruncated);
      stderr = r.text;
      errTruncated = r.truncated;
    });

    child.stdin.on('error', function () { /* le programme peut ne pas lire stdin */ });
    if (options.input) child.stdin.write(options.input);
    child.stdin.end();

    const timer = setTimeout(function () {
      timedOut = true;
      killTree(child);
    }, options.timeout || RUN_TIMEOUT);

    function finish(extra) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (timedOut) killTree(child);
      resolve(Object.assign({
        stdout: stdout,
        stderr: stderr,
        exitCode: null,
        signal: null,
        timedOut: timedOut,
        outTruncated: outTruncated,
        errTruncated: errTruncated,
        timeMs: Date.now() - startedAt
      }, extra || {}));
    }

    child.on('error', function (err) {
      finish({ spawnError: err.message });
    });
    child.on('close', function (code, signal) {
      finish({ exitCode: code, signal: signal });
    });
  });
}

function killTree(child) {
  if (!child || !child.pid) return;
  try {
    if (process.platform !== 'win32') process.kill(-child.pid, 'SIGKILL');
    else child.kill('SIGKILL');
  } catch (_e) {
    try { child.kill('SIGKILL'); } catch (_e2) { /* ignoré */ }
  }
}

function normalizeNewlines(text) {
  return String(text == null ? '' : text).replace(/\r\n?/g, '\n');
}

/* ------------------------- Exécution d'un code Java ---------------------- */
async function handleRun(req, res) {
  let raw;
  try {
    raw = await readBody(req, MAX_BODY);
  } catch (err) {
    sendJson(res, err.statusCode || 400, { error: err.message });
    return;
  }

  let payload;
  try {
    payload = JSON.parse(raw || '{}');
  } catch (_e) {
    sendJson(res, 400, { error: 'JSON invalide.' });
    return;
  }

  const source = typeof payload.source === 'string' ? normalizeNewlines(payload.source) : '';
  const stdin = typeof payload.stdin === 'string' ? normalizeNewlines(payload.stdin) : '';

  if (!source.trim()) {
    sendJson(res, 400, { error: 'Aucun code à exécuter.' });
    return;
  }
  if (source.length > MAX_SOURCE) {
    sendJson(res, 413, { error: 'Code trop volumineux (limite : 160 Ko).' });
    return;
  }
  if (stdin.length > MAX_STDIN) {
    sendJson(res, 413, { error: 'Entrée standard trop volumineuse (limite : 24 Ko).' });
    return;
  }

  if (!javaInfo.ok) {
    sendJson(res, 503, { error: javaInfo.error || 'JDK indisponible sur ce serveur.' });
    return;
  }
  if (activeRuns >= MAX_CONCURRENT) {
    sendJson(res, 429, { error: 'Le serveur exécute déjà plusieurs programmes. Réessayez dans un instant.' });
    return;
  }

  activeRuns++;
  let workDir = null;

  try {
    workDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'java-academy-'));
    const mainFile = path.join(workDir, 'Main.java');
    await fsp.writeFile(mainFile, source, 'utf8');

    // 1) Compilation
    const compile = await runProcess(
      'javac',
      ['-encoding', 'UTF-8', '-J-Xmx256m', '-d', workDir, mainFile],
      { timeout: COMPILE_TIMEOUT, input: '' }
    );

    if (compile.spawnError) {
      sendJson(res, 503, { error: 'Impossible de lancer javac : ' + compile.spawnError });
      return;
    }

    const compileOutput = (compile.stdout + compile.stderr).trim();

    if (compile.timedOut) {
      sendJson(res, 200, {
        provider: 'local',
        runner: javaInfo.version,
        stdout: '',
        stderr: '',
        compileOutput: (compileOutput ? compileOutput + '\n' : '') + 'Compilation interrompue : délai dépassé (' + (COMPILE_TIMEOUT / 1000) + ' s).',
        exitCode: null,
        timedOut: true,
        timeMs: compile.timeMs
      });
      return;
    }

    if (compile.exitCode !== 0 || compileOutput) {
      // javac peut écrire des avertissements tout en réussissant.
      if (compile.exitCode !== 0) {
        sendJson(res, 200, {
          provider: 'local',
          runner: javaInfo.version,
          stdout: '',
          stderr: '',
          compileOutput: compileOutput || 'Erreur de compilation.',
          exitCode: compile.exitCode,
          timedOut: false,
          timeMs: compile.timeMs
        });
        return;
      }
    }

    // 2) Exécution
    const run = await runProcess(
      'java',
      ['-Xmx256m', '-Xss512k', '-Dfile.encoding=UTF-8', '-Dstdout.encoding=UTF-8', '-Dstderr.encoding=UTF-8', '-cp', workDir, 'Main'],
      { timeout: RUN_TIMEOUT, input: stdin }
    );

    if (run.spawnError) {
      sendJson(res, 503, { error: 'Impossible de lancer java : ' + run.spawnError });
      return;
    }

    sendJson(res, 200, {
      provider: 'local',
      runner: javaInfo.version,
      stdout: run.stdout,
      stderr: run.stderr,
      compileOutput: compile.exitCode === 0 && compileOutput ? compileOutput : '',
      exitCode: run.exitCode,
      signal: run.signal,
      timedOut: run.timedOut,
      outTruncated: run.outTruncated,
      timeMs: run.timeMs
    });
  } catch (err) {
    sendJson(res, 500, { error: 'Erreur interne du serveur : ' + (err && err.message ? err.message : String(err)) });
  } finally {
    activeRuns--;
    if (workDir) fsp.rm(workDir, { recursive: true, force: true }).catch(function () {});
  }
}

/* ------------------------------ Fichiers statiques ----------------------- */
async function handleStatic(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { error: 'Méthode non autorisée.' });
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent((req.url || '/').split('?')[0]);
  } catch (_e) {
    sendJson(res, 400, { error: 'URL invalide.' });
    return;
  }

  if (pathname === '/') pathname = '/index.html';
  const target = path.normalize(path.join(ROOT, pathname));

  // Empêche toute sortie du dossier de l'application
  if (target !== ROOT && !target.startsWith(ROOT + path.sep)) {
    sendJson(res, 403, { error: 'Accès interdit.' });
    return;
  }
  // Ne pas exposer les fichiers sensibles
  const base = path.basename(target);
  if (base === 'server.js' || base === 'package.json' || base.startsWith('.') || target.includes(path.sep + '.git' + path.sep)) {
    sendJson(res, 404, { error: 'Introuvable.' });
    return;
  }

  try {
    const stat = await fsp.stat(target);
    if (stat.isDirectory()) {
      const index = path.join(target, 'index.html');
      const content = await fsp.readFile(index);
      res.writeHead(200, { 'Content-Type': MIME['.html'], 'Content-Length': content.length });
      res.end(req.method === 'HEAD' ? undefined : content);
      return;
    }
    const ext = path.extname(target).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': stat.size,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(target).pipe(res);
  } catch (_e) {
    sendJson(res, 404, { error: 'Ressource introuvable.' });
  }
}

/* --------------------------------- Serveur ------------------------------- */
const server = http.createServer(function (req, res) {
  const pathname = (req.url || '/').split('?')[0];

  if (pathname === '/api/health') {
    if (req.method !== 'GET') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    return sendJson(res, 200, {
      ok: true,
      local: javaInfo.ok,
      java: javaInfo.version,
      error: javaInfo.error,
      service: 'java-academy-local',
      limits: {
        sourceBytes: MAX_SOURCE,
        stdinBytes: MAX_STDIN,
        compileTimeoutMs: COMPILE_TIMEOUT,
        runTimeoutMs: RUN_TIMEOUT
      }
    });
  }

  if (pathname === '/api/run') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    handleRun(req, res).catch(function (err) {
      if (!res.headersSent) sendJson(res, 500, { error: 'Erreur interne : ' + (err && err.message ? err.message : String(err)) });
      else res.end();
    });
    return;
  }

  handleStatic(req, res).catch(function () {
    if (!res.headersSent) sendJson(res, 500, { error: 'Erreur interne.' });
    else res.end();
  });
});

server.requestTimeout = 30000;
server.headersTimeout = 15000;
server.keepAliveTimeout = 5000;

const DISPLAY_HOST = HOST === '0.0.0.0' ? 'localhost' : HOST;

detectJava().then(function () {
  server.on('error', function (err) {
    if (err && err.code === 'EADDRINUSE') {
      console.error('');
      console.error('  ⚠  Le port ' + PORT + ' est déjà utilisé sur ' + HOST + '.');
      console.error('     Java Academy est peut-être déjà lancé : ouvrez http://' + DISPLAY_HOST + ':' + PORT);
      console.error('     Pour lancer une seconde instance : PORT=3001 node server.js');
      console.error('');
      process.exit(1);
    }
    if (err && err.code === 'EACCES') {
      console.error('');
      console.error('  ⚠  Permission refusée pour écouter sur ' + HOST + ':' + PORT + '.');
      console.error('     Essayez un port supérieur à 1024 : PORT=3001 node server.js');
      console.error('');
      process.exit(1);
    }
    console.error('Erreur du serveur :', err && err.message ? err.message : err);
    process.exit(1);
  });

  server.listen(PORT, HOST, function () {
    console.log('');
    console.log('  ☕  Java Academy est lancé !');
    console.log('      URL    : http://' + DISPLAY_HOST + ':' + PORT);
    console.log('      JDK    : ' + (javaInfo.ok ? javaInfo.version : 'indisponible — ' + javaInfo.error));
    console.log('      Arrêt  : Ctrl + C');
    console.log('');
  });
});

function shutdown() {
  server.close(function () { process.exit(0); });
  setTimeout(function () { process.exit(0); }, 1500).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
