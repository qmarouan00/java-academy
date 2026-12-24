#!/usr/bin/env node
/* ==========================================================================
   Java Academy — Serveur local (zéro dépendance)
   - Sert les fichiers statiques de l'application
   - Expose POST /api/run : compile et exécute du Java avec le JDK local
     (javac + java) dans un répertoire temporaire isolé.
   - Expose GET /api/health : état du service et version du JDK.
   Usage : node server.js   (PORT=3333 par défaut, HOST=127.0.0.1)
   ========================================================================== */
'use strict';

const http = require('http');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const { spawn, execFile } = require('child_process');
const { attachLspBridge, lspStatus, shutdownLspSessions } = require('./lsp/bridge');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3333;
const HOST = process.env.HOST || '127.0.0.1';

const MAX_BODY = 640 * 1024;        // 640 Ko de JSON max
const MAX_SOURCE = 320 * 1024;      // 320 Ko de code Java total max
const MAX_FILES = 60;               // 60 fichiers max par projet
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
        cwd: options.cwd || undefined,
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

function sanitizeRelPath(raw) {
  if (typeof raw !== 'string') return null;
  let clean = raw.replace(/\\/g, '/').trim().replace(/^\/+|\/+$/g, '');
  if (!clean || clean.includes('\0')) return null;
  const parts = clean.split('/').filter(Boolean);
  if (!parts.length || parts.length > 10) return null;
  for (let i = 0; i < parts.length; i++) {
    const seg = parts[i];
    if (seg === '.' || seg === '..' || !/^[A-Za-z0-9._-]+$/.test(seg)) return null;
  }
  return parts.join('/');
}

function extractJavaMeta(relPath, content) {
  const pkgMatch = content.match(/^\s*package\s+([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*;/m);
  const pkg = pkgMatch ? pkgMatch[1] : '';
  const hasMain = /\bpublic\s+static\s+void\s+main\s*\(/.test(content) || /\bstatic\s+public\s+void\s+main\s*\(/.test(content);
  const baseName = path.basename(relPath, '.java');
  const pubClassMatch = content.match(/\bpublic\s+(?:(?:abstract|final|sealed|non-sealed)\s+)*(?:class|record|enum)\s+([A-Za-z_$][\w$]*)\b/);
  const className = pubClassMatch ? pubClassMatch[1] : baseName;
  const fqcn = pkg ? (pkg + '.' + className) : className;
  return { relPath: relPath, pkg: pkg, className: className, fqcn: fqcn, hasMain: hasMain };
}

function classFileExists(outDir, fqcn) {
  if (!fqcn || !/^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)*$/.test(fqcn)) return false;
  const rel = fqcn.split('.').join(path.sep) + '.class';
  try {
    return fs.existsSync(path.join(outDir, rel));
  } catch (_e) {
    return false;
  }
}

function pickEntryClass(javaMetas, outDir, requestedMain, activeFile) {
  if (requestedMain && classFileExists(outDir, requestedMain)) return requestedMain;
  if (activeFile) {
    const activeMeta = javaMetas.find(function (m) { return m.relPath === activeFile && m.hasMain; });
    if (activeMeta && classFileExists(outDir, activeMeta.fqcn)) return activeMeta.fqcn;
  }
  const mainCandidates = javaMetas.filter(function (m) { return m.hasMain; });
  const preferred = mainCandidates.find(function (m) { return /(^|\/)(Main|App)\.java$/.test(m.relPath); }) || mainCandidates[0];
  if (preferred && classFileExists(outDir, preferred.fqcn)) return preferred.fqcn;
  if (classFileExists(outDir, 'Main')) return 'Main';
  const fallback = javaMetas.find(function (m) { return classFileExists(outDir, m.fqcn); });
  return fallback ? fallback.fqcn : 'Main';
}

function cleanWorkDirPaths(text, projectDir) {
  if (!text) return '';
  const prefix = projectDir.endsWith(path.sep) ? projectDir : (projectDir + path.sep);
  return text.split(prefix).join('').split(projectDir).join('.');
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

  const stdin = typeof payload.stdin === 'string' ? normalizeNewlines(payload.stdin) : '';
  if (stdin.length > MAX_STDIN) {
    sendJson(res, 413, { error: 'Entrée standard trop volumineuse (limite : 24 Ko).' });
    return;
  }

  // Supporte à la fois le format projet multi-fichiers ({ files: [{ path, content }], mainClass })
  // et le format historique fichier unique ({ source }).
  const normalizedFiles = [];
  let totalBytes = 0;

  if (Array.isArray(payload.files) && payload.files.length > 0) {
    if (payload.files.length > MAX_FILES) {
      sendJson(res, 400, { error: 'Trop de fichiers dans le projet (limite : ' + MAX_FILES + ').' });
      return;
    }
    const seenPaths = new Set();
    for (let i = 0; i < payload.files.length; i++) {
      const f = payload.files[i];
      if (!f || typeof f.content !== 'string') continue;
      const rel = sanitizeRelPath(f.path || f.name);
      if (!rel) {
        sendJson(res, 400, { error: 'Chemin de fichier invalide : ' + String(f.path || f.name || '') });
        return;
      }
      if (seenPaths.has(rel)) continue;
      seenPaths.add(rel);
      const content = normalizeNewlines(f.content);
      totalBytes += content.length;
      if (totalBytes > MAX_SOURCE) {
        sendJson(res, 413, { error: 'Projet trop volumineux (limite : 320 Ko).' });
        return;
      }
      normalizedFiles.push({ path: rel, content: content });
    }
  } else {
    const source = typeof payload.source === 'string' ? normalizeNewlines(payload.source) : '';
    if (!source.trim()) {
      sendJson(res, 400, { error: 'Aucun code à exécuter.' });
      return;
    }
    if (source.length > MAX_SOURCE) {
      sendJson(res, 413, { error: 'Code trop volumineux (limite : 320 Ko).' });
      return;
    }
    normalizedFiles.push({ path: 'Main.java', content: source });
  }

  const javaFiles = normalizedFiles.filter(function (f) { return f.path.endsWith('.java'); });
  if (!javaFiles.length) {
    sendJson(res, 400, { error: 'Aucun fichier .java à compiler dans le projet.' });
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
    const projectDir = path.join(workDir, 'project');
    const outDir = path.join(workDir, 'out');
    await fsp.mkdir(projectDir, { recursive: true });
    await fsp.mkdir(outDir, { recursive: true });

    const javaAbsPaths = [];
    const javaMetas = [];

    for (let i = 0; i < normalizedFiles.length; i++) {
      const f = normalizedFiles[i];
      const abs = path.join(projectDir, f.path);
      await fsp.mkdir(path.dirname(abs), { recursive: true });
      await fsp.writeFile(abs, f.content, 'utf8');
      if (f.path.endsWith('.java')) {
        javaAbsPaths.push(abs);
        javaMetas.push(extractJavaMeta(f.path, f.content));
      }
    }

    // 1) Compilation de tous les fichiers .java du projet
    const compileArgs = ['-encoding', 'UTF-8', '-J-Xmx256m', '-d', outDir].concat(javaAbsPaths);
    const compile = await runProcess('javac', compileArgs, {
      timeout: COMPILE_TIMEOUT,
      input: '',
      cwd: projectDir
    });

    if (compile.spawnError) {
      sendJson(res, 503, { error: 'Impossible de lancer javac : ' + compile.spawnError });
      return;
    }

    const compileOutput = cleanWorkDirPaths((compile.stdout + compile.stderr).trim(), projectDir);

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

    const requestedMain = typeof payload.mainClass === 'string' ? payload.mainClass.trim() : '';
    const activeFile = typeof payload.activeFile === 'string' ? sanitizeRelPath(payload.activeFile) : '';
    const entryClass = pickEntryClass(javaMetas, outDir, requestedMain, activeFile);

    // 2) Exécution
    const run = await runProcess(
      'java',
      ['-Xmx256m', '-Xss512k', '-Dfile.encoding=UTF-8', '-Dstdout.encoding=UTF-8', '-Dstderr.encoding=UTF-8', '-cp', outDir, entryClass],
      { timeout: RUN_TIMEOUT, input: stdin, cwd: projectDir }
    );

    if (run.spawnError) {
      sendJson(res, 503, { error: 'Impossible de lancer java : ' + run.spawnError });
      return;
    }

    sendJson(res, 200, {
      provider: 'local',
      runner: javaInfo.version,
      mainClass: entryClass,
      stdout: run.stdout,
      stderr: cleanWorkDirPaths(run.stderr, projectDir),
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

const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile';
const MAX_AI_BODY = 64 * 1024;
const AI_TIMEOUT_MS = 25000;

function hasEnvGroqKey() {
  return Boolean(process.env.GROQ_API_KEY && String(process.env.GROQ_API_KEY).trim());
}

function resolveGroqKey(body) {
  const clientKey = body && typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
  return clientKey || String(process.env.GROQ_API_KEY || '').trim();
}

async function handleGroqModels(req, res) {
  let raw;
  try {
    raw = await readBody(req, MAX_AI_BODY);
  } catch (err) {
    return sendJson(res, err.statusCode || 400, { error: err.message });
  }

  let body;
  try {
    body = JSON.parse(raw || '{}');
  } catch (_e) {
    return sendJson(res, 400, { error: 'JSON invalide.' });
  }

  const apiKey = resolveGroqKey(body);
  if (!apiKey) {
    return sendJson(res, 401, { error: 'Clé API Groq manquante.' });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, AI_TIMEOUT_MS);
    let groqRes;
    try {
      groqRes = await fetch(GROQ_BASE_URL + '/models', {
        headers: { Authorization: 'Bearer ' + apiKey },
        signal: controller.signal
      });
    } finally {
      clearTimeout(timer);
    }

    const data = await groqRes.json().catch(function () { return {}; });
    if (!groqRes.ok) {
      return sendJson(res, groqRes.status, {
        error: (data && data.error && data.error.message) || ('Erreur Groq (' + groqRes.status + ')')
      });
    }

    const excluded = /whisper|tts|playai|guard|prompt-guard|safeguard|orpheus/i;
    const models = (Array.isArray(data && data.data) ? data.data : [])
      .map(function (m) { return m && m.id; })
      .filter(function (id) { return typeof id === 'string' && !excluded.test(id); })
      .sort();

    return sendJson(res, 200, { models: models });
  } catch (err) {
    const msg = err && err.name === 'AbortError' ? 'Délai dépassé en contactant Groq.' : (err && err.message ? err.message : String(err));
    return sendJson(res, 502, { error: 'Impossible de charger les modèles Groq : ' + msg });
  }
}

async function handleAskAI(req, res) {
  let raw;
  try {
    raw = await readBody(req, MAX_AI_BODY);
  } catch (err) {
    return sendJson(res, err.statusCode || 400, { error: err.message });
  }

  let body;
  try {
    body = JSON.parse(raw || '{}');
  } catch (_e) {
    return sendJson(res, 400, { error: 'JSON invalide.' });
  }

  const apiKey = resolveGroqKey(body);
  if (!apiKey) {
    return sendJson(res, 401, {
      error: 'Clé API Groq manquante. Ajoutez-la dans le panneau Tuteur IA ou définissez GROQ_API_KEY dans votre environnement.'
    });
  }

  const selectedText = typeof body.selectedText === 'string' ? body.selectedText.trim() : '';
  const question = typeof body.question === 'string' ? body.question.trim() : '';
  const lessonTitle = typeof body.lessonTitle === 'string' ? body.lessonTitle.trim() : '';
  const model = typeof body.model === 'string' && body.model.trim()
    ? body.model.trim()
    : DEFAULT_GROQ_MODEL;

  if (!selectedText && !question) {
    return sendJson(res, 400, { error: 'Surlignez un passage ou posez une question.' });
  }

  const systemPrompt = [
    'Tu es un tuteur Java patient, rigoureux et pédagogue intégré dans Java Academy (cours universitaire de Java S5 avec studio multi-fichiers exécutable).',
    'Réponds toujours en français clair et direct (sauf si l’étudiant écrit dans une autre langue).',
    'Va à l’essentiel : 2 à 6 phrases ou une courte liste à puces, avec un petit extrait ```java uniquement s’il aide à comprendre.',
    'Signale les pièges classiques d’examen quand c’est pertinent, sans bavardage ni formules creuses.',
    'Écris dans un style naturel et humain. N’utilise pas de tirets cadratins (« — »).',
    'Utilise un Markdown simple (`code inline`, blocs ```java, **gras**).'
  ].join(' ');

  const userParts = [];
  if (lessonTitle) userParts.push('Chapitre / sujet actuel : ' + lessonTitle.slice(0, 240));
  if (selectedText) userParts.push('Passage ou sortie sélectionné :\n"""\n' + selectedText.slice(0, 2500) + '\n"""');
  userParts.push('Question : ' + (question || 'Explique ce passage clairement et brièvement.'));

  const history = Array.isArray(body.history) ? body.history.slice(-6) : [];
  const messages = [{ role: 'system', content: systemPrompt }];
  history.forEach(function (msg) {
    if (!msg || (msg.role !== 'user' && msg.role !== 'assistant') || typeof msg.text !== 'string') return;
    const text = msg.text.trim().slice(0, 1200);
    if (text) messages.push({ role: msg.role, content: text });
  });
  messages.push({ role: 'user', content: userParts.join('\n\n') });

  try {
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, AI_TIMEOUT_MS);
    let groqRes;
    try {
      groqRes = await fetch(GROQ_BASE_URL + '/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + apiKey
        },
        body: JSON.stringify({
          model: model,
          temperature: 0.3,
          max_tokens: 700,
          messages: messages
        }),
        signal: controller.signal
      });
    } finally {
      clearTimeout(timer);
    }

    const data = await groqRes.json().catch(function () { return {}; });
    if (!groqRes.ok) {
      return sendJson(res, groqRes.status, {
        error: (data && data.error && data.error.message) || ('Erreur Groq (' + groqRes.status + ')')
      });
    }

    const choice = data && Array.isArray(data.choices) ? data.choices[0] : null;
    const answer = choice && choice.message && typeof choice.message.content === 'string'
      ? choice.message.content.trim()
      : 'Aucune réponse retournée.';

    return sendJson(res, 200, { answer: answer, model: model });
  } catch (err) {
    const msg = err && err.name === 'AbortError' ? 'Délai dépassé en contactant Groq.' : (err && err.message ? err.message : String(err));
    return sendJson(res, 502, { error: 'Impossible de joindre l’API Groq : ' + msg });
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
      multiFile: true,
      java: javaInfo.version,
      error: javaInfo.error,
      service: 'java-academy-local',
      hasEnvGroqKey: hasEnvGroqKey(),
      lsp: lspStatus(),
      limits: {
        sourceBytes: MAX_SOURCE,
        maxFiles: MAX_FILES,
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

  if (pathname === '/api/groq-models') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    handleGroqModels(req, res).catch(function (err) {
      if (!res.headersSent) sendJson(res, 500, { error: 'Erreur interne : ' + (err && err.message ? err.message : String(err)) });
      else res.end();
    });
    return;
  }

  if (pathname === '/api/ask') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    handleAskAI(req, res).catch(function (err) {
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
attachLspBridge(server);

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
    if (HOST === '0.0.0.0' || HOST === '::') {
      const lan = [];
      const ifaces = os.networkInterfaces();
      Object.keys(ifaces).forEach(function (name) {
        (ifaces[name] || []).forEach(function (addr) {
          if (addr && addr.family === 'IPv4' && !addr.internal) lan.push(addr.address);
        });
      });
      console.log('      Écoute : toutes les interfaces (' + HOST + ') · réseau local : ' + (lan.length ? lan.map(function (ip) { return 'http://' + ip + ':' + PORT; }).join(', ') : 'aucune interface IPv4 externe'));
    }
    console.log('      JDK    : ' + (javaInfo.ok ? javaInfo.version : 'indisponible — ' + javaInfo.error));
    const lsp = lspStatus();
    console.log('      LSP    : ' + (lsp.available ? 'jdtls · ' + lsp.endpoint : 'indisponible — ' + lsp.hint));
    console.log('      Arrêt  : Ctrl + C');
    console.log('');
  });
});

function shutdown() {
  const active = shutdownLspSessions();
  let exited = false;
  function finish() {
    if (exited) return;
    exited = true;
    process.exit(0);
  }
  server.close(finish);
  // Laisse le temps à jdtls de s'arrêter et aux répertoires temporaires
  // d'être supprimés avant de quitter.
  if (active > 0) setTimeout(finish, 1900);
  else setTimeout(finish, 200).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
