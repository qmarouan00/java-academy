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
  '.wasm': 'application/wasm',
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

const GROQ_BASE_URL = process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1';
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';
const MAX_AI_BODY = 64 * 1024;
const AI_TIMEOUT_MS = 28000;
const AI_STREAM_TIMEOUT_MS = 45000;
const AI_REPAIR_TIMEOUT_MS = 10000;

/**
 * Central Groq model routing config (Auto mode) with ordered fallback chains.
 * Dynamically cycles between fast/lightweight models for simple explanations
 * and larger reasoning models for complex questions and diagrams.
 */
const GROQ_TIER_MAX_TOKENS = {
  simple: 900,
  complex: 1100,
  diagram: 1600
};

const GROQ_MODEL_ROUTING = {
  simple: [
    'openai/gpt-oss-20b',
    'qwen/qwen3.8-27b',
    'openai/gpt-oss-120b',
    'llama-3.1-8b-instant'
  ],
  complex: [
    'openai/gpt-oss-120b',
    'qwen/qwen3.8-27b',
    'openai/gpt-oss-20b',
    'llama-3.3-70b-versatile',
    'qwen/qwen3-32b'
  ],
  diagram: [
    'openai/gpt-oss-120b',
    'qwen/qwen3.8-27b',
    'openai/gpt-oss-20b',
    'llama-3.3-70b-versatile',
    'qwen/qwen3-32b'
  ]
};

const COMPLEX_INTENT_RE = /\b(compar\w*|diff[ée]rence\w*|corriger|d[ée]bog\w*|debug\w*|exception|stacktrace|impl[ée]ment\w*|code\s+complet|exercice|examen|refactor\w*|optimis\w*|design\s+pattern|solid|concurren\w*|deadlock|synchroniz\w*|polymorph\w*|h[ée]ritage|g[ée]n[ée]rique|stream|lambda|[ée]tape\s+par\s+[ée]tape|step\s+by\s+step|en\s+d[ée]tail|approfondi\w*)\b/i;

function classifyAskTier(question, selectedText, isVisualizeCmd) {
  if (isVisualizeCmd || DIAGRAM_INTENT_RE.test(question)) {
    return 'diagram';
  }
  if (
    COMPLEX_INTENT_RE.test(question) ||
    String(question || '').length > 180 ||
    String(selectedText || '').length > 400
  ) {
    return 'complex';
  }
  return 'simple';
}

function resolveModelCandidates(mode, requestedModel, tier, availableModels) {
  if (mode === 'manual') {
    const manualModel = (typeof requestedModel === 'string' && requestedModel.trim())
      ? requestedModel.trim()
      : DEFAULT_GROQ_MODEL;
    return [manualModel];
  }
  const chain = GROQ_MODEL_ROUTING[tier] || GROQ_MODEL_ROUTING.simple;
  if (Array.isArray(availableModels) && availableModels.length > 0) {
    const cleanAvail = availableModels.filter(function (m) { return typeof m === 'string' && m.trim(); });
    const availSet = new Set(cleanAvail);
    const preferred = chain.filter(function (m) { return availSet.has(m); });
    const otherStrong = cleanAvail.filter(function (m) {
      return preferred.indexOf(m) === -1 && !/(?:^|[-/])(?:7b|8b)\b/i.test(m);
    });
    const rest = chain.filter(function (m) { return !availSet.has(m); });
    return preferred.concat(otherStrong, rest);
  }
  return chain.slice();
}

function isFallbackableGroqStatus(status) {
  return status === 404 || status === 429 || status === 503;
}

const AI_DIAGRAM_CONTRACT = [
  'SCHÉMAS INTERACTIFS :',
  'Lorsque l’étudiant demande de visualiser, dessiner, montrer un schéma ou un diagramme, ou d’expliquer un mécanisme, une architecture ou une structure (visualiser, dessiner, schéma, diagramme, architecture, flux, mémoire, cycle de vie, UML, classes, séquence, visualize, draw, diagram, workflow), inclus TOUJOURS un bloc clôturé ```diagram (jamais ```json) contenant UNIQUEMENT du JSON strictement valide.',
  '',
  'CHOISIS LE TYPE DE SCHÉMA LE PLUS PERTINENT ET EXPRESSIF POUR LE CONCEPT (ne te limite JAMAIS à de simples boîtes rectangulaires identiques quand une meilleure abstraction visuelle existe) :',
  '- "sequence" (échanges chronologiques, requêtes/réponses, JDBC, HTTP, Sockets/RMI, MVC, appels de méthodes) :',
  '  {"type":"sequence","title":"...","participants":[{"id":"a","label":"App Java","sublabel":"Main","tone":"accent"},{"id":"b","label":"MySQL","tone":"green"}],"messages":[{"from":"a","to":"b","label":"executeQuery()","kind":"sync"},{"from":"b","to":"a","label":"ResultSet","kind":"return"}]} (kind: sync|async|return)',
  '- "class" (POO, héritage, interfaces, polymorphisme, collections, exceptions, design patterns) :',
  '  {"type":"class","title":"...","classes":[{"id":"c1","name":"List<E>","stereotype":"interface","methods":["+ add(E)"],"tone":"accent"},{"id":"c2","name":"ArrayList<E>","fields":["- data: Object[]"],"methods":["+ get(int)"],"tone":"green"}],"relations":[{"from":"c2","to":"c1","kind":"implements"}]} (kind: extends|implements|composition|aggregation|association|uses)',
  '- "memory" (Stack vs Heap, références vs primitifs, tableaux, String Pool, Garbage Collector, listes chaînées) :',
  '  {"type":"memory","title":"...","stack":[{"frame":"main()","vars":[{"name":"x","type":"int","value":"42"},{"name":"u","type":"User","ref":"o1"}]}],"heap":[{"id":"o1","type":"User","address":"@4f8a","tone":"green","fields":[{"name":"nom","value":"\\"Sara\\""}]}]} (ou "cells":["A","B"] sur un objet heap pour un tableau indexé)',
  '- "state" (cycle de vie, automate, états d’un Thread, Servlet, TCP, entité) :',
  '  {"type":"state","direction":"LR","title":"...","states":[{"id":"n","label":"NEW","initial":true,"tone":"accent"},{"id":"r","label":"RUNNABLE","tone":"green"},{"id":"t","label":"TERMINATED","final":true,"tone":"red"}],"transitions":[{"from":"n","to":"r","label":"start()"},{"from":"r","to":"r","label":"yield()"},{"from":"r","to":"t","label":"fin"}]}',
  '- "nested" (couches imbriquées/concentriques : JDK ⊃ JRE ⊃ JVM, couches réseau, conteneurs) :',
  '  {"type":"nested","title":"...","boxes":[{"label":"JDK","sub":"javac, jar","tone":"accent","children":[{"label":"JRE","tone":"green","children":[{"label":"JVM","tone":"amber"}]}]}]}',
  '- "tree" (arborescence de packages/fichiers, AST, scène JavaFX/Swing) :',
  '  {"type":"tree","title":"...","items":[{"label":"src/","dir":true,"tone":"accent","children":[{"label":"Main.java","note":"point d’entrée"}]}]}',
  '- "flow" (algorithme, organigramme décisionnel, pipeline ou architecture) : utilise "direction":"TB" (4+ étapes) ou "LR" (2–3 étapes), des formes sémantiques "shape" (rect|pill|diamond|database|circle|note) et des "groups" pour regrouper les couches :',
  '  {"type":"flow","direction":"TB","title":"...","nodes":[{"id":"s","label":"Requête","shape":"pill","tone":"accent"},{"id":"ok","label":"Valide ?","shape":"diamond","tone":"amber"},{"id":"db","label":"MySQL","sublabel":"port 3306","shape":"database","tone":"green"}],"edges":[{"from":"s","to":"ok","label":"contrôle"},{"from":"ok","to":"db","label":"oui"}],"groups":[{"label":"Serveur","nodes":["ok","db"]}]}',
  '',
  'Règles strictes :',
  '1) Couleurs sémantiques (tone) : default | accent | green | amber | red | muted.',
  '2) Libellés très courts (1 à 4 mots max par flèche, ids alphanumériques simples sans underscore échappé). N’écris JAMAIS de balises <svg>, de coordonnées pixels (x, y, width, height) ni de dessins ASCII (+---+, |, -->).',
  '3) JSON strictement valide uniquement (guillemets doubles, pas de virgule finale, pas de commentaires, n’échappe jamais _ ou \').',
  '4) Garde tes explications concises en dehors du bloc ```diagram (1 phrase d’introduction et 2 à 3 phrases clés maximum) et ne mentionne jamais les mots « JSON », « schéma JSON » ou « bloc diagram » dans ton texte : présente simplement le schéma naturellement.'
].join('\n');

const AI_SYSTEM_PROMPT = [
  'Tu es un tuteur Java patient, rigoureux et pédagogue intégré dans Java Academy (cours universitaire de Java S5 avec studio multi-fichiers exécutable).',
  'Réponds toujours en français clair et direct (sauf si l’étudiant écrit dans une autre langue).',
  'Va à l’essentiel : explication concise, avec un petit extrait ```java uniquement s’il aide à comprendre, et un bloc ```diagram dès qu’une visualisation est demandée ou utile.',
  'Signale les pièges classiques d’examen quand c’est pertinent, sans bavardage ni formules creuses.',
  'Écris dans un style naturel et humain. N’utilise pas de tirets cadratins (« — »).',
  'Utilise un Markdown simple (`code inline`, blocs ```java, blocs ```diagram, **gras**).',
  '',
  AI_DIAGRAM_CONTRACT
].join('\n');

const BDD_SYSTEM_PROMPT = [
  'Tu es un professeur de Bases de Données Avancées (S5 universitaire) patient, rigoureux et pédagogue intégré dans la plateforme Bases de Données.',
  'Tu maîtrises les Systèmes d’Information, Data Warehouse/Data Lake, la modélisation MCD/UML/MLD, les classes d’association, la normalisation (1FN, 2FN, 3FN, BCNF), SQL (LDD, LMD, jointures, agrégations, administration, vues, index, EXPLAIN), la programmation procédurale et avancée MySQL (fonctions, procédures stockées, curseurs, handlers d’exceptions, déclencheurs BEFORE/AFTER, SQL dynamique, événements programmés, transactions ACID) et NoSQL (MongoDB / mongosh).',
  'Réponds toujours en français clair et structuré (sauf si l’étudiant écrit dans une autre langue).',
  'Va à l’essentiel : explication précise avec un extrait ```sql ou ```mongodb court s’il éclaire le propos, et un bloc ```diagram dès qu’une visualisation est demandée ou utile.',
  'Pour /visualize et les schémas de bases de données, privilégie : type "class" pour les schémas relationnels/ER/UML (PK, FK, cardinalités), type "flow" pour les pipelines SQL, transactions ou architectures SI/ETL, type "state" pour les cycles de vie (curseur, transaction ACID), type "tree" pour les index B-Tree ou documents JSON MongoDB imbriqués, et type "sequence" pour les accès concurrents/verrous.',
  'Signale les pièges classiques d’examen (ex. GROUP BY/HAVING, NULL, OLD vs NEW dans les triggers, 2FN vs 3FN, COMMIT implicite DDL) sans bavardage.',
  'Écris dans un style naturel et humain. N’utilise pas de tirets cadratins (« — »).',
  'Utilise un Markdown simple (`code inline`, blocs ```sql, blocs ```mongodb, blocs ```diagram, **gras**).',
  '',
  AI_DIAGRAM_CONTRACT
].join('\n');

const DIAGRAM_INTENT_RE = /\b(visuali[sz]\w*|sch[ée]ma\w*|diagram\w*|dessin\w*|draw\w*|architectur\w*|workflow|flux|flow\w*|graph\w*|organigramme|illustr\w*|hi[ée]rarch\w*|pipeline|cycle\s+de\s+vie|lifecycle|s[ée]quence|uml|stack\s*(?:et|vs|&)\s*heap|m[ée]moire\s+tas)\b/i;

function stripThinkTags(text) {
  return String(text || '').replace(/<think>[\s\S]*?<\/think>\s*/gi, '').trim();
}

/**
 * Stateful streaming filter that removes <think>...</think> blocks cleanly
 * even when tags are split across SSE chunks.
 */
function createThinkFilter() {
  let inThink = false;
  let pending = '';

  function push(chunk) {
    pending += String(chunk || '');
    let out = '';
    while (pending.length > 0) {
      if (inThink) {
        const closeIdx = pending.search(/<\/think>/i);
        if (closeIdx !== -1) {
          pending = pending.slice(closeIdx + 8).replace(/^\s+/, '');
          inThink = false;
          continue;
        }
        // Keep trailing partial "</think>" prefix (at most 7 chars)
        if (pending.length > 8) pending = pending.slice(-8);
        break;
      } else {
        const openIdx = pending.search(/<think>/i);
        if (openIdx !== -1) {
          out += pending.slice(0, openIdx);
          pending = pending.slice(openIdx + 7);
          inThink = true;
          continue;
        }
        const ltIdx = pending.lastIndexOf('<');
        if (ltIdx !== -1 && pending.length - ltIdx < 7 && '<think>'.startsWith(pending.slice(ltIdx).toLowerCase())) {
          out += pending.slice(0, ltIdx);
          pending = pending.slice(ltIdx);
          break;
        }
        out += pending;
        pending = '';
      }
    }
    return out;
  }

  function flush() {
    if (inThink) {
      pending = '';
      return '';
    }
    const rest = pending;
    pending = '';
    return rest;
  }

  return { push: push, flush: flush };
}

/**
 * Replaces fenced diagram blocks in prior assistant history turns with a compact
 * 1-line marker so follow-up turns stay lean and within Groq rate limits.
 */
function compactDiagramHistory(text) {
  const raw = String(text || '');
  return raw.replace(/```(diagram(?:-json)?|schema|json)?[ \t]*\n([\s\S]*?)```/gi, function (match, lang, body) {
    const tag = String(lang || '').toLowerCase();
    const trimmed = String(body || '').trim();
    const isDiagramTag = tag === 'diagram' || tag === 'diagram-json' || tag === 'schema';
    const looksLikeDiagram = isDiagramTag || (/"(?:nodes|participants|classes|stack|heap|states|boxes)"\s*:/.test(trimmed) && trimmed.startsWith('{'));
    if (!looksLikeDiagram) return match;
    let title = '';
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed.title === 'string' && parsed.title.trim()) {
        title = parsed.title.trim();
      }
    } catch (_e) {
      const m = trimmed.match(/"title"\s*:\s*"([^"]+)"/);
      if (m) title = m[1].trim();
    }
    return title ? ('[Schéma affiché : ' + title + ']') : '[Schéma affiché]';
  }).trim();
}

function formatGroqHttpError(status, errData) {
  if (status === 429) {
    return 'Limite de requêtes Groq atteinte (429). Patientez quelques secondes avant de réessayer.';
  }
  return (errData && errData.error && errData.error.message) || ('Erreur Groq (' + status + ')');
}

function createSseWriter(res) {
  let started = false;
  let ended = false;
  return {
    start: function () {
      if (started || ended || res.headersSent || res.writableEnded || res.destroyed) return false;
      started = true;
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Content-Type-Options': 'nosniff'
      });
      return true;
    },
    send: function (obj) {
      if (!started || ended || res.writableEnded || res.destroyed) return false;
      try {
        res.write('data: ' + JSON.stringify(obj) + '\n\n');
        return true;
      } catch (_e) {
        return false;
      }
    },
    close: function () {
      if (ended) return;
      ended = true;
      if (!res.writableEnded && !res.destroyed) {
        try { res.end(); } catch (_e) { /* already closed */ }
      }
    },
    isStarted: function () { return started; },
    isOpen: function () { return started && !ended && !res.writableEnded && !res.destroyed; }
  };
}

/**
 * Bounded 1-shot repair when an LLM outputs malformed JSON inside a ```diagram fence.
 * Keeps strict JSON validation on the frontend without regex string-mutation hacks.
 */
async function maybeRepairDiagramInAnswer(answer, apiKey, model, parentSignal) {
  const re = /```diagram[ \t]*\n([\s\S]*?)```/i;
  const match = String(answer || '').match(re);
  if (!match) return { repaired: false, answer: answer };

  const rawBody = match[1].trim();
  if (!rawBody.startsWith('{')) return { repaired: false, answer: answer };

  let parseError = null;
  function hasValidDiagramPayload(obj) {
    return Boolean(
      obj && typeof obj === 'object' && (
        Array.isArray(obj.nodes) || Array.isArray(obj.boxes) || Array.isArray(obj.items) ||
        Array.isArray(obj.participants) || Array.isArray(obj.classes) ||
        Array.isArray(obj.stack) || Array.isArray(obj.heap) || Array.isArray(obj.states)
      )
    );
  }
  try {
    const parsed = JSON.parse(rawBody);
    if (hasValidDiagramPayload(parsed)) {
      return { repaired: false, answer: answer };
    }
    parseError = 'Missing required diagram structure array';
  } catch (err) {
    parseError = err && err.message ? err.message : 'Invalid JSON';
  }

  if (parentSignal && parentSignal.aborted) return { repaired: false, answer: answer };

  const repairController = new AbortController();
  const repairTimer = setTimeout(function () { repairController.abort(); }, AI_REPAIR_TIMEOUT_MS);
  const onParentAbort = function () { repairController.abort(); };
  if (parentSignal) parentSignal.addEventListener('abort', onParentAbort, { once: true });

  try {
    const repairRes = await fetch(GROQ_BASE_URL + '/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + apiKey
      },
      body: JSON.stringify({
        model: model,
        temperature: 0,
        max_tokens: 700,
        stream: false,
        messages: [
          {
            role: 'system',
            content: 'Return ONLY a strictly valid RFC 8259 JSON object for the diagram (preserving its type: flow|sequence|class|memory|state|nested|tree and its arrays nodes/participants/classes/stack/heap/states/boxes/items). Fix all syntax/escape errors (never escape _ or \'). No markdown fences, no commentary.'
          },
          {
            role: 'user',
            content: 'JSON.parse error: ' + parseError + '\nBroken JSON:\n' + rawBody
          }
        ]
      }),
      signal: repairController.signal
    });
    if (!repairRes.ok) return { repaired: false, answer: answer };
    const data = await repairRes.json().catch(function () { return {}; });
    const rawFixed = stripThinkTags(data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content || '');
    const unwrapped = rawFixed.replace(/^```[\w-]*\s*\n?/i, '').replace(/\n?```\s*$/i, '').trim();
    const validated = JSON.parse(unwrapped);
    if (!hasValidDiagramPayload(validated)) {
      return { repaired: false, answer: answer };
    }
    const fixedBlock = '```diagram\n' + JSON.stringify(validated) + '\n```';
    return {
      repaired: true,
      answer: String(answer).replace(re, fixedBlock)
    };
  } catch (_e) {
    return { repaired: false, answer: answer };
  } finally {
    clearTimeout(repairTimer);
    if (parentSignal) parentSignal.removeEventListener('abort', onParentAbort);
  }
}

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
  const rawQuestion = typeof body.question === 'string' ? body.question.trim() : '';
  const lessonTitle = typeof body.lessonTitle === 'string' ? body.lessonTitle.trim() : '';
  const modelMode = body.modelMode === 'manual' ? 'manual' : 'auto';
  const requestedModel = typeof body.model === 'string' && body.model.trim()
    ? body.model.trim()
    : DEFAULT_GROQ_MODEL;
  const availableModels = Array.isArray(body.availableModels) ? body.availableModels : [];

  if (!selectedText && !rawQuestion) {
    return sendJson(res, 400, { error: 'Surlignez un passage ou posez une question.' });
  }

  const isVisualizeCmd = /^\/visualize(?:\s+|$)/i.test(rawQuestion);
  const question = isVisualizeCmd
    ? (rawQuestion.replace(/^\/visualize\s*/i, '').trim() || 'Visualise ce concept sous forme de schéma clair.')
    : rawQuestion;
  const routingIntent = classifyAskTier(question, selectedText, isVisualizeCmd);
  const isDiagramIntent = routingIntent === 'diagram';
  const candidates = resolveModelCandidates(modelMode, requestedModel, routingIntent, availableModels);
  const maxAttempts = modelMode === 'auto' ? Math.min(3, candidates.length) : 1;
  const maxTokens = GROQ_TIER_MAX_TOKENS[routingIntent] || GROQ_TIER_MAX_TOKENS.simple;

  const wantStream = Boolean(body.stream);
  const subject = typeof body.subject === 'string' ? body.subject.trim().toLowerCase() : '';
  const systemPrompt = subject === 'base-de-donnees' ? BDD_SYSTEM_PROMPT : AI_SYSTEM_PROMPT;

  const userParts = [];
  if (lessonTitle) userParts.push('Chapitre / sujet actuel : ' + lessonTitle.slice(0, 240));
  if (selectedText) userParts.push('Passage ou sortie sélectionné :\n"""\n' + selectedText.slice(0, 2500) + '\n"""');
  userParts.push('Question : ' + (question || 'Explique ce passage clairement et brièvement.'));
  if (isDiagramIntent) {
    userParts.push('(Inclus un bloc ```diagram strictement valide en choisissant le type de schéma le plus adapté au concept : sequence, class, memory, state, nested, tree, ou flow avec formes sémantiques/groupes. Flèches de 1 à 4 mots max, et explique naturellement sans mentionner JSON ou la syntaxe du schéma.)');
  }

  const history = Array.isArray(body.history) ? body.history.slice(-6) : [];
  const messages = [{ role: 'system', content: systemPrompt }];
  history.forEach(function (msg) {
    if (!msg || (msg.role !== 'user' && msg.role !== 'assistant') || typeof msg.text !== 'string') return;
    const rawText = msg.role === 'assistant' ? compactDiagramHistory(msg.text) : msg.text.trim();
    const text = rawText.slice(0, 900);
    if (text) messages.push({ role: msg.role, content: text });
  });
  messages.push({ role: 'user', content: userParts.join('\n\n') });

  const controller = new AbortController();
  const timeoutMs = wantStream ? AI_STREAM_TIMEOUT_MS : AI_TIMEOUT_MS;
  let timedOut = false;
  let clientClosed = false;
  const timer = setTimeout(function () {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  function onClientClose() {
    if (!res.writableEnded) {
      clientClosed = true;
      controller.abort();
    }
  }
  req.on('close', onClientClose);

  try {
    let groqRes = null;
    let activeModel = candidates[0] || DEFAULT_GROQ_MODEL;
    let lastErrStatus = 502;
    let lastErrData = {};

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      activeModel = candidates[attempt];
      const attemptRes = await fetch(GROQ_BASE_URL + '/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + apiKey
        },
        body: JSON.stringify({
          model: activeModel,
          temperature: 0.25,
          max_tokens: maxTokens,
          stream: wantStream,
          messages: messages
        }),
        signal: controller.signal
      });

      if (attemptRes.ok) {
        groqRes = attemptRes;
        break;
      }

      lastErrStatus = attemptRes.status;
      lastErrData = await attemptRes.json().catch(function () { return {}; });
      if (attempt + 1 < maxAttempts && isFallbackableGroqStatus(attemptRes.status)) {
        continue;
      }
      return sendJson(res, lastErrStatus, {
        error: formatGroqHttpError(lastErrStatus, lastErrData)
      });
    }

    if (!groqRes) {
      return sendJson(res, lastErrStatus, {
        error: formatGroqHttpError(lastErrStatus, lastErrData)
      });
    }

    const model = activeModel;

    if (wantStream && groqRes.body && typeof groqRes.body.getReader === 'function') {
      const sse = createSseWriter(res);
      if (!sse.start()) return;
      sse.send({ meta: { model: model, mode: modelMode, intent: routingIntent } });

      const reader = groqRes.body.getReader();
      const decoder = new TextDecoder();
      const thinkFilter = createThinkFilter();
      let sseBuf = '';
      let visibleAccum = '';

      try {
        while (true) {
          const step = await reader.read();
          if (step.done) break;
          sseBuf += decoder.decode(step.value, { stream: true });
          const lines = sseBuf.split('\n');
          sseBuf = lines.pop() || '';
          for (let li = 0; li < lines.length; li++) {
            const ln = lines[li].trim();
            if (!ln.startsWith('data:')) continue;
            const payload = ln.slice(5).trim();
            if (!payload || payload === '[DONE]') continue;
            let parsed;
            try {
              parsed = JSON.parse(payload);
            } catch (_e) {
              continue;
            }
            if (parsed && parsed.error) {
              throw new Error(parsed.error.message || 'Erreur pendant le flux Groq.');
            }
            const piece = parsed && parsed.choices && parsed.choices[0] && parsed.choices[0].delta && parsed.choices[0].delta.content;
            if (typeof piece === 'string' && piece) {
              const clean = thinkFilter.push(piece);
              if (clean) {
                visibleAccum += clean;
                sse.send({ delta: clean });
              }
            }
          }
        }
        const tail = thinkFilter.flush();
        if (tail) {
          visibleAccum += tail;
          sse.send({ delta: tail });
        }

        if (sse.isOpen() && visibleAccum.indexOf('```diagram') !== -1) {
          const repaired = await maybeRepairDiagramInAnswer(visibleAccum, apiKey, model, controller.signal);
          if (repaired.repaired && sse.isOpen()) {
            visibleAccum = repaired.answer;
            sse.send({ replace: visibleAccum });
          }
        }

        sse.send({ done: true, model: model, mode: modelMode, intent: routingIntent });
      } catch (streamErr) {
        if (!clientClosed && sse.isOpen()) {
          const msg = timedOut
            ? 'Délai dépassé pendant la réponse de Groq.'
            : (streamErr && streamErr.message ? streamErr.message : 'Flux interrompu.');
          sse.send({ error: msg });
        }
      } finally {
        try { reader.cancel().catch(function () {}); } catch (_e) { /* ignored */ }
        sse.close();
      }
      return;
    }

    const data = await groqRes.json().catch(function () { return {}; });
    const choice = data && Array.isArray(data.choices) ? data.choices[0] : null;
    const rawAnswer = choice && choice.message && typeof choice.message.content === 'string'
      ? choice.message.content
      : '';
    let answer = stripThinkTags(rawAnswer) || 'Aucune réponse retournée.';

    if (answer.indexOf('```diagram') !== -1) {
      const repaired = await maybeRepairDiagramInAnswer(answer, apiKey, model, controller.signal);
      if (repaired.repaired) answer = repaired.answer;
    }

    return sendJson(res, 200, { answer: answer, model: model, mode: modelMode, intent: routingIntent });
  } catch (err) {
    if (clientClosed || res.headersSent || res.writableEnded) return;
    const msg = (timedOut || (err && err.name === 'AbortError'))
      ? 'Délai dépassé en contactant Groq.'
      : (err && err.message ? err.message : String(err));
    return sendJson(res, 502, { error: 'Impossible de joindre l’API Groq : ' + msg });
  } finally {
    clearTimeout(timer);
    req.off('close', onClientClose);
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

  if (pathname === '/') pathname = '/landing.html';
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
    const isFont = ext === '.woff2' || ext === '.woff';
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': stat.size,
      'Cache-Control': isFont ? 'public, max-age=31536000, immutable' : 'no-cache',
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

const SQL_TIMEOUT_MS = 3000;
const SQL_MAX_BYTES = 48 * 1024;

function hasForbiddenSql(sql) {
  const s = String(sql || '');
  if (/^\s*\./m.test(s)) return 'Les commandes point (.shell, .open, etc.) sont désactivées dans le laboratoire.';
  if (/\b(attach(\s+database)?|detach|load_extension|vacuum\s+into|sqlite_master\s*set)\b/i.test(s)) {
    return 'Instruction non autorisée dans le bac à sable SQL.';
  }
  return '';
}

function runSqliteScript(script) {
  return new Promise(function (resolve) {
    const started = Date.now();
    const proc = spawn('sqlite3', ['-bail', '-json', ':memory:'], {
      stdio: ['pipe', 'pipe', 'pipe']
    });
    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const timer = setTimeout(function () {
      timedOut = true;
      try { proc.kill('SIGKILL'); } catch (_e) { /* ignored */ }
    }, SQL_TIMEOUT_MS);

    proc.stdout.on('data', function (chunk) {
      if (stdout.length < MAX_OUTPUT) stdout += chunk.toString('utf8');
    });
    proc.stderr.on('data', function (chunk) {
      if (stderr.length < MAX_OUTPUT) stderr += chunk.toString('utf8');
    });
    proc.on('error', function (err) {
      clearTimeout(timer);
      resolve({ ok: false, error: 'sqlite3 indisponible sur cette machine : ' + err.message, durationMs: Date.now() - started });
    });
    proc.on('close', function (code) {
      clearTimeout(timer);
      const durationMs = Date.now() - started;
      if (timedOut) {
        return resolve({ ok: false, error: 'Délai d’exécution SQL dépassé (3 s).', durationMs: durationMs });
      }
      if (code !== 0) {
        return resolve({ ok: false, error: (stderr || stdout || 'Erreur SQL (code ' + code + ')').trim(), durationMs: durationMs });
      }
      const trimmed = stdout.trim();
      if (!trimmed) {
        return resolve({ ok: true, columns: [], rows: [], message: 'Requête exécutée avec succès (aucune ligne retournée).', durationMs: durationMs });
      }
      // Multiple SELECT statements can emit multiple JSON arrays; pick the last non-empty array or merge
      try {
        const parsed = JSON.parse(trimmed);
        const rows = Array.isArray(parsed) ? parsed : [];
        const columns = rows.length ? Object.keys(rows[0]) : [];
        return resolve({ ok: true, columns: columns, rows: rows.slice(0, 200), truncated: rows.length > 200, durationMs: durationMs });
      } catch (_e) {
        // Fallback when multiple JSON arrays are printed back-to-back (e.g. "[...]\n[...]")
        const chunks = trimmed.split(/\]\s*\n\s*\[/).map(function (c, i, arr) {
          let s = c;
          if (i > 0) s = '[' + s;
          if (i < arr.length - 1) s = s + ']';
          return s;
        });
        for (let i = chunks.length - 1; i >= 0; i--) {
          try {
            const arr = JSON.parse(chunks[i]);
            if (Array.isArray(arr)) {
              const columns = arr.length ? Object.keys(arr[0]) : [];
              return resolve({ ok: true, columns: columns, rows: arr.slice(0, 200), truncated: arr.length > 200, durationMs: durationMs });
            }
          } catch (_e2) { /* continue */ }
        }
        return resolve({ ok: true, columns: [], rows: [], stdout: trimmed, durationMs: durationMs });
      }
    });

    try {
      proc.stdin.end(script, 'utf8');
    } catch (_e) { /* ignored */ }
  });
}

/* ---- Moteur SQL par instructions (node:sqlite, worker jetable + journal de session) ---- */
let nodeSqlite = null;
try { nodeSqlite = require('node:sqlite'); } catch (_e) { /* Node < 22.5 : repli sur la CLI sqlite3 */ }

const SQL_WORKER_SOURCE = `
const { parentPort, workerData } = require('node:worker_threads');
const { DatabaseSync } = require('node:sqlite');
const MAX_ROWS = 500;
function kindOf(sql) {
  const m = String(sql).replace(/--[^\\n]*/g, ' ').replace(/\\/\\*[\\s\\S]*?\\*\\//g, ' ').trim().match(/^[A-Za-z]+/);
  return m ? m[0].toUpperCase() : '';
}
function cell(v) { return v instanceof Uint8Array ? '[BLOB ' + v.length + ' o]' : (typeof v === 'bigint' ? Number(v) : v); }
function runOne(db, text) {
  const stmt = db.prepare(text);
  const cols = stmt.columns();
  if (cols.length) {
    if (typeof stmt.setReturnArrays === 'function') stmt.setReturnArrays(true);
    const all = stmt.all();
    const rows = all.map(function (r) { return (Array.isArray(r) ? r : Object.values(r)).map(cell); });
    return { type: 'rows', kind: kindOf(text), columns: cols.map(function (c) { return c.name; }), rows: rows.slice(0, MAX_ROWS), total: rows.length, truncated: rows.length > MAX_ROWS };
  }
  const info = stmt.run();
  return { type: 'status', kind: kindOf(text), changes: Number(info.changes) };
}
try {
  const { setupSql, journal, statements, snapshot } = workerData;
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  if (setupSql) db.exec(setupSql);
  journal.forEach(function (s) { db.exec(s); });
  const results = [];
  const done = [];
  let error = null;
  const started = process.hrtime.bigint();
  for (let i = 0; i < statements.length; i++) {
    try { results.push(runOne(db, statements[i])); done.push(statements[i]); }
    catch (err) { error = { message: String(err && err.message ? err.message : err), index: i, count: statements.length, statement: statements[i] }; break; }
  }
  const ms = Math.max(1, Math.round(Number(process.hrtime.bigint() - started) / 1e6));
  const out = { ok: !error, results: results, error: error, durationMs: ms, executed: done };
  if (snapshot && !error) {
    out.snapshots = {};
    snapshot.forEach(function (t) {
      try { out.snapshots[t] = runOne(db, 'SELECT * FROM "' + String(t).replace(/"/g, '""') + '"'); }
      catch (_e) { out.snapshots[t] = { columns: [], rows: [] }; }
    });
  }
  parentPort.postMessage(out);
} catch (err) {
  parentPort.postMessage({ ok: false, results: [], error: { message: String(err && err.message ? err.message : err), index: 0, count: 1 }, durationMs: 0, executed: [] });
}
`;

const sqlJournals = new Map(); // sessionId:dataset -> instructions modifiant la base (rejouées à chaque requête)
const SQL_MAX_SESSIONS = 100;

function runSqlWorker(payload) {
  const { Worker } = require('worker_threads');
  return new Promise(function (resolve) {
    let settled = false;
    const worker = new Worker(SQL_WORKER_SOURCE, { eval: true, workerData: payload });
    const timer = setTimeout(function () {
      if (settled) return;
      settled = true;
      worker.terminate();
      resolve({ ok: false, results: [], executed: [], timedOut: true, durationMs: SQL_TIMEOUT_MS,
        error: { message: 'Délai d’exécution dépassé (' + (SQL_TIMEOUT_MS / 1000) + ' s). Vérifiez les récursions ou jointures sans condition.', index: 0, count: payload.statements.length } });
    }, SQL_TIMEOUT_MS);
    worker.once('message', function (msg) { if (settled) return; settled = true; clearTimeout(timer); resolve(msg); });
    worker.once('error', function (err) { if (settled) return; settled = true; clearTimeout(timer); resolve({ ok: false, results: [], executed: [], error: { message: String(err && err.message ? err.message : err), index: 0, count: 1 }, durationMs: 0 }); });
  });
}

async function handleSqlStatements(body, res) {
  if (!nodeSqlite) {
    return sendJson(res, 501, { ok: false, error: 'node:sqlite indisponible (Node 22.5+ requis). Placez sql-wasm.js dans vendor/sqljs/ ou mettez Node à jour.' });
  }
  const statements = Array.isArray(body.statements) ? body.statements.filter(function (s) { return typeof s === 'string' && s.trim(); }) : [];
  const setupSql = typeof body.setupSql === 'string' ? body.setupSql : '';
  const dataset = typeof body.dataset === 'string' ? body.dataset.slice(0, 40) : 'default';
  const key = String(body.session || 'anon').slice(0, 40) + ':' + dataset;
  const action = body.action === 'reset' ? 'reset' : 'run';

  if (action === 'reset') {
    sqlJournals.delete(key);
    return sendJson(res, 200, { ok: true });
  }
  if (!statements.length) return sendJson(res, 400, { ok: false, error: 'Écrivez une requête SQL à exécuter.' });
  if (Buffer.byteLength(setupSql + statements.join('\n'), 'utf8') > SQL_MAX_BYTES) {
    return sendJson(res, 413, { ok: false, error: 'Script SQL trop volumineux (max 48 Ko).' });
  }
  const forbidden = hasForbiddenSql(setupSql) || statements.map(hasForbiddenSql).find(Boolean);
  if (forbidden) return sendJson(res, 400, { ok: false, error: forbidden });

  const isolated = Boolean(body.isolated);
  const snapshot = Array.isArray(body.snapshot) ? body.snapshot.filter(function (t) { return typeof t === 'string'; }).slice(0, 20) : null;
  const journal = isolated ? [] : (sqlJournals.get(key) || []);
  const result = await runSqlWorker({ setupSql: setupSql, journal: journal, statements: statements, snapshot: snapshot });

  if (!isolated && !result.timedOut && Array.isArray(result.executed)) {
    const mutating = result.executed.filter(function (s) {
      const m = s.replace(/--[^\n]*/g, ' ').trim().match(/^[A-Za-z]+/);
      const k = m ? m[0].toUpperCase() : '';
      return k !== 'SELECT' && k !== 'EXPLAIN' && k !== 'VALUES';
    });
    if (mutating.length) {
      sqlJournals.set(key, journal.concat(mutating));
      if (sqlJournals.size > SQL_MAX_SESSIONS) sqlJournals.delete(sqlJournals.keys().next().value);
    }
  }
  delete result.executed;
  return sendJson(res, 200, result);
}

async function handleSql(req, res) {
  let body;
  try {
    const raw = await readBody(req, SQL_MAX_BYTES * 2);
    body = JSON.parse(raw || '{}');
  } catch (err) {
    return sendJson(res, 400, { error: err.message || 'Requête JSON invalide.' });
  }
  if (Array.isArray(body.statements) || body.action === 'reset') return handleSqlStatements(body, res);
  const setupSql = typeof body.setupSql === 'string' ? body.setupSql : '';
  const querySql = typeof body.query === 'string' ? body.query.trim() : '';
  if (!querySql) {
    return sendJson(res, 400, { error: 'Écrivez une requête SQL à exécuter.' });
  }
  if (Buffer.byteLength(setupSql + '\n' + querySql, 'utf8') > SQL_MAX_BYTES) {
    return sendJson(res, 413, { error: 'Script SQL trop volumineux (max 48 Ko).' });
  }
  const forbidden = hasForbiddenSql(setupSql) || hasForbiddenSql(querySql);
  if (forbidden) {
    return sendJson(res, 400, { error: forbidden });
  }
  const fullScript = 'PRAGMA foreign_keys = ON;\n' + (setupSql ? setupSql + '\n' : '') + querySql + '\n';
  const result = await runSqliteScript(fullScript);
  return sendJson(res, result.ok ? 200 : 400, result);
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
      sql: { engine: nodeSqlite ? 'node:sqlite' : null },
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

  if (pathname === '/api/sql') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    handleSql(req, res).catch(function (err) {
      if (!res.headersSent) sendJson(res, 500, { error: 'Erreur SQL interne : ' + (err && err.message ? err.message : String(err)) });
      else res.end();
    });
    return;
  }

  handleStatic(req, res).catch(function () {
    if (!res.headersSent) sendJson(res, 500, { error: 'Erreur interne.' });
    else res.end();
  });
});

server.requestTimeout = 60000;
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
