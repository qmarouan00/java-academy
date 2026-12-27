/* ==========================================================================
   Java Academy — Compilation et exécution Java locale (JDK javac + java)
   ========================================================================== */
'use strict';

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const { spawn, execFile } = require('child_process');
const { sendJson, readBody } = require('./http');

const MAX_BODY = 640 * 1024;        // 640 Ko de JSON max
const MAX_SOURCE = 320 * 1024;      // 320 Ko de code Java total max
const MAX_FILES = 60;               // 60 fichiers max par projet
const MAX_STDIN = 24 * 1024;        // 24 Ko d'entrée standard max
const MAX_OUTPUT = 400 * 1024;      // 400 Ko de sortie max (par flux)
const COMPILE_TIMEOUT = 15000;
const RUN_TIMEOUT = 8000;
const MAX_CONCURRENT = 2;

const LIMITS = {
  sourceBytes: MAX_SOURCE,
  maxFiles: MAX_FILES,
  stdinBytes: MAX_STDIN,
  compileTimeoutMs: COMPILE_TIMEOUT,
  runTimeoutMs: RUN_TIMEOUT
};

let javaInfo = { ok: false, version: null, error: null };
let detectPromise = null;
let activeRuns = 0;

function detectJava() {
  if (detectPromise) return detectPromise;
  detectPromise = new Promise(function (resolve) {
    execFile('javac', ['-version'], { timeout: 15000 }, function (err, stdout, stderr) {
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
      detectPromise = null;
      resolve(javaInfo);
    });
  });
  return detectPromise;
}

function getJavaInfo() {
  return javaInfo;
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
    await detectJava();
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

module.exports = {
  LIMITS,
  MAX_OUTPUT,
  detectJava,
  getJavaInfo,
  handleRun
};
