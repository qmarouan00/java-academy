/* ==========================================================================
   Java Academy — Language Server Protocol bridge
   WebSocket endpoint: /lsp/java
   - Spawns jdtls (Eclipse JDT Language Server) per connection.
   - Proxies JSON-RPC 2.0 frames between the WebSocket and LSP stdio.
   - Mirrors the browser's virtual workspace to a temporary directory so
     jdtls can resolve cross-file symbols and report real diagnostics.
   ========================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');
const { acceptUpgrade } = require('./ws');
const { getClientIp } = require('../rate-limit');
const { isAuthRequired, verifyRequestAuth } = require('../auth');

const LSP_PATH = '/lsp/java';
const VIRTUAL_ROOT = 'file:///workspace';
const MAX_CLIENT_MESSAGE = 8 * 1024 * 1024;
const MAX_LSP_SESSIONS = Math.max(1, Number(process.env.LSP_MAX_SESSIONS) || 4);
const MAX_LSP_PER_IP = Math.max(1, Number(process.env.LSP_MAX_PER_IP) || 1);
const LSP_IDLE_TIMEOUT_MS = Math.max(30000, Number(process.env.LSP_IDLE_TIMEOUT_MS) || 10 * 60 * 1000);
const LSP_JVM_XMX = process.env.LSP_JVM_XMX || '512m';
const LSP_WARM_STANDBY = process.env.LSP_WARM_STANDBY !== '0';
const sessions = new Set();
const draining = new Set();
let cachedBinary;
let warmStandby = null;
let warmTimer = null;
let shuttingDown = false;

function isExecutable(file) {
  if (!file) return false;
  try {
    fs.accessSync(file, fs.constants.X_OK);
    return fs.statSync(file).isFile();
  } catch (_e) {
    return false;
  }
}

function findInPath(name) {
  const dirs = String(process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of dirs) {
    const candidate = path.join(dir, name);
    if (isExecutable(candidate)) return candidate;
  }
  return null;
}

function resolveJdtls() {
  const home = os.homedir();
  const candidates = [
    process.env.JDTLS_BIN,
    findInPath('jdtls'),
    home && path.join(home, '.local/share/nvim/mason/bin/jdtls'),
    home && path.join(home, '.local/bin/jdtls'),
    '/usr/local/bin/jdtls',
    '/opt/jdtls/bin/jdtls'
  ];
  for (const candidate of candidates) {
    if (candidate && isExecutable(candidate)) return path.resolve(candidate);
  }
  return null;
}

function lspStatus() {
  if (!cachedBinary || !isExecutable(cachedBinary)) cachedBinary = resolveJdtls();
  return {
    available: !!cachedBinary,
    binary: cachedBinary || null,
    endpoint: LSP_PATH,
    activeSessions: sessions.size,
    maxSessions: MAX_LSP_SESSIONS,
    warmStandbyReady: Boolean(warmStandby && warmStandby.proc && !warmStandby.dead),
    idleTimeoutMs: LSP_IDLE_TIMEOUT_MS,
    hint: cachedBinary ? null : 'Installez jdtls (Eclipse JDT Language Server) ou définissez JDTLS_BIN.'
  };
}

function buildDirectEquinoxLaunch(bin, rootDir, dataDir) {
  const jdtlsHome = path.resolve(path.dirname(bin), '..');
  const pluginsDir = path.join(jdtlsHome, 'plugins');
  const cfgName = process.platform === 'darwin' ? 'config_mac' : (process.platform === 'win32' ? 'config_win' : 'config_linux');
  const srcConfigDir = path.join(jdtlsHome, cfgName);
  try {
    if (!fs.existsSync(pluginsDir) || !fs.existsSync(srcConfigDir)) return null;
    const jar = fs.readdirSync(pluginsDir).find(function (f) {
      return /^org\.eclipse\.equinox\.launcher_.*\.jar$/.test(f);
    });
    if (!jar) return null;
    const sessionConfigDir = path.join(rootDir, 'config');
    fs.mkdirSync(sessionConfigDir, { recursive: true });
    const templateDataDir = path.join(jdtlsHome, 'template-data');
    if (fs.existsSync(templateDataDir)) {
      try {
        fs.cpSync(templateDataDir, dataDir, { recursive: true });
        fs.rmSync(path.join(dataDir, '.metadata', '.lock'), { force: true });
      } catch (_e) { /* fallback to empty dataDir */ }
    }
    const cdsArchive = path.join(jdtlsHome, 'jdtls.jsa');
    const jvmArgs = [
      '-Declipse.application=org.eclipse.jdt.ls.core.id1',
      '-Dosgi.bundles.defaultStartLevel=4',
      '-Declipse.product=org.eclipse.jdt.ls.core.product',
      '-Dosgi.sharedConfiguration.area=' + srcConfigDir,
      '-Dosgi.sharedConfiguration.area.readOnly=true',
      '-Dosgi.configuration.area=' + sessionConfigDir,
      '-Dlog.protocol=true',
      '-Dlog.level=ERROR',
      '-Xms128m',
      '-Xmx' + LSP_JVM_XMX
    ];
    if (fs.existsSync(cdsArchive)) {
      jvmArgs.push('-XX:SharedArchiveFile=' + cdsArchive);
    }
    jvmArgs.push(
      '--add-modules=ALL-SYSTEM',
      '--add-opens', 'java.base/java.util=ALL-UNNAMED',
      '--add-opens', 'java.base/java.lang=ALL-UNNAMED',
      '-jar', path.join(pluginsDir, jar),
      '-configuration', sessionConfigDir,
      '-data', dataDir
    );
    return { cmd: 'java', args: jvmArgs };
  } catch (_e) {
    return null;
  }
}

function disposeWarmStandby(entry) {
  if (!entry || entry.disposed) return;
  entry.disposed = true;
  if (warmStandby === entry) warmStandby = null;
  if (entry.proc) {
    try { entry.proc.kill('SIGKILL'); } catch (_e) { /* ignore */ }
    entry.proc = null;
  }
  if (entry.rootDir) {
    const dir = entry.rootDir;
    entry.rootDir = null;
    setTimeout(function () {
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_e) { /* ignore */ }
    }, 1500).unref();
  }
}

function createWarmStandby() {
  if (!LSP_WARM_STANDBY || shuttingDown || warmStandby) return;
  // Ne garde un standby que si (sessions actives + 1 standby) <= plafond global
  if (sessions.size + 1 > MAX_LSP_SESSIONS) return;
  const bin = resolveJdtls();
  if (!bin) return;

  let rootDir;
  let workspaceDir;
  let dataDir;
  try {
    rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'java-academy-lsp-'));
    workspaceDir = path.join(rootDir, 'workspace');
    dataDir = path.join(rootDir, 'data');
    fs.mkdirSync(workspaceDir, { recursive: true });
    fs.mkdirSync(dataDir, { recursive: true });
  } catch (_e) {
    return;
  }

  const direct = buildDirectEquinoxLaunch(bin, rootDir, dataDir);
  const cmd = direct ? direct.cmd : bin;
  const args = direct ? direct.args : ['-data', dataDir];

  let proc;
  try {
    proc = spawn(cmd, args, {
      cwd: workspaceDir,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: process.env
    });
  } catch (_e) {
    try { fs.rmSync(rootDir, { recursive: true, force: true }); } catch (_e2) { /* ignore */ }
    return;
  }

  const entry = {
    bin: bin,
    rootDir: rootDir,
    workspaceDir: workspaceDir,
    dataDir: dataDir,
    actualRootUri: pathToFileURL(workspaceDir).href,
    proc: proc,
    stdoutChunks: [],
    stderrTail: '',
    claimed: false,
    dead: false,
    disposed: false
  };

  const onStdout = function (chunk) {
    if (!entry.claimed) entry.stdoutChunks.push(chunk);
  };
  const onStderr = function (chunk) {
    if (!entry.claimed) entry.stderrTail = (entry.stderrTail + chunk.toString('utf8')).slice(-2048);
  };
  const onExit = function () {
    if (entry.claimed) return;
    entry.dead = true;
    disposeWarmStandby(entry);
  };
  entry._listeners = { onStdout: onStdout, onStderr: onStderr, onExit: onExit };

  proc.stdout.on('data', onStdout);
  proc.stderr.on('data', onStderr);
  proc.stdin.on('error', function () {});
  proc.on('error', onExit);
  proc.on('exit', onExit);

  warmStandby = entry;
}

function scheduleWarmStandby(delayMs) {
  if (!LSP_WARM_STANDBY || shuttingDown) return;
  if (warmTimer) clearTimeout(warmTimer);
  warmTimer = setTimeout(function () {
    warmTimer = null;
    createWarmStandby();
  }, delayMs || 0);
  if (warmTimer.unref) warmTimer.unref();
}

function claimWarmStandby() {
  const entry = warmStandby;
  if (!entry || entry.dead || entry.disposed || !entry.proc || entry.proc.exitCode !== null) {
    return null;
  }
  warmStandby = null;
  entry.claimed = true;
  // Détacher les listeners standby avant de passer le contrôle exclusif à la session
  if (entry._listeners && entry.proc) {
    entry.proc.stdout.removeListener('data', entry._listeners.onStdout);
    entry.proc.stderr.removeListener('data', entry._listeners.onStderr);
    entry.proc.removeListener('error', entry._listeners.onExit);
    entry.proc.removeListener('exit', entry._listeners.onExit);
  }
  // Démarrer un remplaçant après un court délai (sans concurrencer le CPU du initialize/1ère complétion)
  scheduleWarmStandby(4000);
  return entry;
}

// Échauffement : jdtls est lent (1 s et plus) sur ses premières complétions.
// On les exécute sur un fichier caché avant d'annoncer « prêt » à l'éditeur.
const WARMUP_FILE = 'JaWarmup.java';
const WARMUP_ID = 'ja-warmup-';
const WARMUP_TIMEOUT_MS = 12000;
const WARMUP_TYPED = ['name.', 'S', 'System.out.', 'new ArrayL', 'ma', 'name.'];
const WARMUP_HEAD = 'import java.util.*;\nclass JaWarmup { void f(String name) {\n';
const WARMUP_TAIL = '\n} }\n';

function safeRelPath(raw) {
  if (typeof raw !== 'string') return null;
  const clean = raw.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!clean) return null;
  const parts = clean.split('/');
  if (parts.some(function (p) { return !p || p === '.' || p === '..'; })) return null;
  return parts.join('/');
}

function encodeRelPath(rel) {
  return rel.split('/').map(encodeURIComponent).join('/');
}

function rewriteStrings(value, fromUri, toUri) {
  if (typeof value === 'string') {
    if (value === fromUri) return toUri;
    if (value.startsWith(fromUri + '/')) return toUri + value.slice(fromUri.length);
    return value;
  }
  if (Array.isArray(value)) return value.map(function (v) { return rewriteStrings(v, fromUri, toUri); });
  if (value && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value)) {
      // Avoid rewriting content payloads; only structure fields matter.
      if (key === 'text' || key === 'newText' || key === 'insertText' || key === 'documentation') out[key] = value[key];
      else out[key] = rewriteStrings(value[key], fromUri, toUri);
    }
    return out;
  }
  return value;
}

function mapIncoming(value, workspaceDir, actualRootUri) {
  if (typeof value === 'string') {
    if (value === '/workspace') return workspaceDir;
    if (value === VIRTUAL_ROOT) return actualRootUri;
    if (value.startsWith(VIRTUAL_ROOT + '/')) return actualRootUri + value.slice(VIRTUAL_ROOT.length);
    return value;
  }
  if (Array.isArray(value)) return value.map(function (v) { return mapIncoming(v, workspaceDir, actualRootUri); });
  if (value && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value)) {
      if (key === 'text' || key === 'newText' || key === 'insertText' || key === 'documentation' || key === 'javaAcademyFiles') {
        out[key] = value[key];
      } else {
        out[key] = mapIncoming(value[key], workspaceDir, actualRootUri);
      }
    }
    return out;
  }
  return value;
}

function mapOutgoing(value, actualRootUri) {
  return rewriteStrings(value, actualRootUri, VIRTUAL_ROOT);
}

function writeWorkspaceFile(workspaceDir, relPath, content) {
  const safe = safeRelPath(relPath);
  if (!safe) return null;
  const target = path.join(workspaceDir, safe);
  const resolved = path.resolve(target);
  if (resolved !== path.resolve(workspaceDir) && !resolved.startsWith(path.resolve(workspaceDir) + path.sep)) return null;
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  fs.writeFileSync(resolved, content == null ? '' : String(content), 'utf8');
  return safe;
}

function relPathFromVirtualUri(uri) {
  if (typeof uri !== 'string' || !uri.startsWith(VIRTUAL_ROOT)) return null;
  const suffix = uri === VIRTUAL_ROOT ? '' : uri.slice(VIRTUAL_ROOT.length).replace(/^\/+/, '');
  if (!suffix) return null;
  try { return safeRelPath(decodeURIComponent(suffix)); } catch (_e) { return null; }
}

function relPathFromActualUri(uri, workspaceDir) {
  if (typeof uri !== 'string' || !uri.startsWith('file://')) return null;
  try {
    const p = decodeURIComponent(new URL(uri).pathname);
    const root = path.resolve(workspaceDir);
    const resolved = path.resolve(p);
    if (!resolved.startsWith(root + path.sep)) return null;
    return safeRelPath(path.relative(root, resolved));
  } catch (_e) {
    return null;
  }
}

class LspSession {
  constructor(socket, req, head) {
    this.clientIp = getClientIp(req);
    this.bin = resolveJdtls();
    this.rootDir = null;
    this.workspaceDir = null;
    this.dataDir = null;
    this.actualRootUri = null;
    this.proc = null;
    this.buffer = Buffer.alloc(0);
    this.knownFiles = new Map();
    this.closed = false;
    this.ws = null;
    this.ready = false;
    this.initRequestId = null;
    this.killTimer = null;
    this.idleTimer = null;
    this.createdAt = Date.now();
    this.lastActivityAt = Date.now();

    if (!this.bin) {
      this.ws = acceptUpgrade(req, socket, head, {
        onmessage: function () {},
        onclose: () => this.destroy()
      });
      if (this.ws) {
        this.ws.sendText(JSON.stringify({
          jsonrpc: '2.0',
          method: 'javaAcademy/error',
          params: { message: 'jdtls introuvable. Installez Eclipse JDT Language Server ou définissez JDTLS_BIN.' }
        }));
        this.ws.close(1011, 'jdtls missing');
      }
      return;
    }

    const standby = claimWarmStandby();
    if (standby) {
      this.rootDir = standby.rootDir;
      this.workspaceDir = standby.workspaceDir;
      this.dataDir = standby.dataDir;
      this.actualRootUri = standby.actualRootUri;
      this.claimedStandby = standby;
    } else {
      let rootDir;
      try {
        rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'java-academy-lsp-'));
        this.rootDir = rootDir;
        this.workspaceDir = path.join(rootDir, 'workspace');
        this.dataDir = path.join(rootDir, 'data');
        fs.mkdirSync(this.workspaceDir, { recursive: true });
        fs.mkdirSync(this.dataDir, { recursive: true });
        this.actualRootUri = pathToFileURL(this.workspaceDir).href;
      } catch (err) {
        try { socket.write('HTTP/1.1 500 Internal Server Error\r\nConnection: close\r\n\r\n'); } catch (_e) { /* ignore */ }
        socket.destroy();
        this.cleanupFiles();
        return;
      }
    }

    this.ws = acceptUpgrade(req, socket, head, {
      onmessage: (text) => {
        this.touchIdle();
        this.onClientMessage(text);
      },
      onclose: () => this.destroy()
    });
    if (!this.ws) {
      this.cleanupFiles();
      return;
    }
    this.touchIdle();
  }

  touchIdle() {
    this.lastActivityAt = Date.now();
    if (this.idleTimer) clearTimeout(this.idleTimer);
    if (this.closed) return;
    this.idleTimer = setTimeout(() => {
      if (this.closed) return;
      this.sendServerError('Session LSP mise en veille après inactivité.');
      this.closeSocket(1000, 'idle timeout');
    }, LSP_IDLE_TIMEOUT_MS);
    if (this.idleTimer.unref) this.idleTimer.unref();
  }

  spawnLsp() {
    if (this.proc || this.closed) return;
    let proc;
    let stderrTail = '';
    if (this.claimedStandby && this.claimedStandby.proc && this.claimedStandby.proc.exitCode === null) {
      proc = this.claimedStandby.proc;
      stderrTail = this.claimedStandby.stderrTail || '';
      const queued = this.claimedStandby.stdoutChunks || [];
      this.claimedStandby = null;
      this.proc = proc;
      this.buffer = Buffer.alloc(0);
      for (let i = 0; i < queued.length; i++) this.onProcessStdout(queued[i]);
    } else {
      this.claimedStandby = null;
      const direct = buildDirectEquinoxLaunch(this.bin, this.rootDir, this.dataDir);
      const cmd = direct ? direct.cmd : this.bin;
      const args = direct ? direct.args : ['-data', this.dataDir];
      try {
        proc = spawn(cmd, args, {
          cwd: this.workspaceDir,
          stdio: ['pipe', 'pipe', 'pipe'],
          env: process.env
        });
      } catch (err) {
        this.sendServerError('Impossible de lancer jdtls : ' + (err && err.message ? err.message : String(err)));
        this.closeSocket(1011, 'spawn failed');
        return;
      }
      this.proc = proc;
      this.buffer = Buffer.alloc(0);
    }

    proc.stdout.on('data', (chunk) => this.onProcessStdout(chunk));
    proc.stderr.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      stderrTail = (stderrTail + text).slice(-2048);
      if (process.env.LSP_DEBUG) process.stderr.write('[jdtls] ' + text);
    });
    proc.stdin.on('error', function () { /* process likely exited */ });
    proc.on('error', (err) => {
      this.sendServerError('Erreur du processus jdtls : ' + (err && err.message ? err.message : String(err)));
      this.closeSocket(1011, 'lsp error');
    });
    proc.on('exit', (code, signal) => {
      if (this.proc === proc) this.proc = null;
      if (this.closed) return;
      const detail = (stderrTail || this.buffer.toString('utf8')).trim();
      if (code !== 0 && detail) console.error('[jdtls exit ' + code + ']', detail);
      this.sendNotification('javaAcademy/lspExit', { code: code, signal: signal, detail: detail ? detail.slice(-400) : '' });
      this.closeSocket(1011, 'lsp exited');
    });
  }

  warmUp(initResponse) {
    const file = writeWorkspaceFile(this.workspaceDir, WARMUP_FILE, WARMUP_HEAD + WARMUP_TAIL);
    if (!file) return this.finishWarmUp(initResponse);
    this.warmup = {
      uri: this.actualRootUri + '/' + WARMUP_FILE,
      step: 0,
      response: initResponse,
      timer: setTimeout(() => this.finishWarmUp(initResponse), WARMUP_TIMEOUT_MS)
    };
    this.writeLsp({ jsonrpc: '2.0', method: 'initialized', params: {} });
    this.writeLsp({
      jsonrpc: '2.0',
      method: 'textDocument/didOpen',
      params: { textDocument: { uri: this.warmup.uri, languageId: 'java', version: 1, text: WARMUP_HEAD + WARMUP_TAIL } }
    });
    this.nextWarmUpStep();
  }

  nextWarmUpStep() {
    const w = this.warmup;
    if (w.step === WARMUP_TYPED.length) return this.finishWarmUp(w.response);
    const typed = WARMUP_TYPED[w.step];
    this.writeLsp({
      jsonrpc: '2.0',
      method: 'textDocument/didChange',
      params: { textDocument: { uri: w.uri, version: w.step + 2 }, contentChanges: [{ text: WARMUP_HEAD + typed + WARMUP_TAIL }] }
    });
    this.writeLsp({
      jsonrpc: '2.0',
      id: WARMUP_ID + w.step,
      method: 'textDocument/completion',
      params: { textDocument: { uri: w.uri }, position: { line: 2, character: typed.length } }
    });
  }

  finishWarmUp(initResponse) {
    if (this.warmup) {
      clearTimeout(this.warmup.timer);
      this.writeLsp({ jsonrpc: '2.0', method: 'textDocument/didClose', params: { textDocument: { uri: this.warmup.uri } } });
      this.warmup = null;
    }
    if (this.closed || !this.workspaceDir) return;
    try { fs.rmSync(path.join(this.workspaceDir, WARMUP_FILE), { force: true }); } catch (_e) { /* ignore */ }
    this.ready = true;
    if (this.ws) this.ws.sendText(JSON.stringify(mapOutgoing(initResponse, this.actualRootUri)));
  }

  sendServerError(message) {
    this.sendNotification('javaAcademy/error', { message: message });
  }

  sendNotification(method, params) {
    if (!this.ws) return;
    try { this.ws.sendText(JSON.stringify({ jsonrpc: '2.0', method: method, params: params })); } catch (_e) { /* ignore */ }
  }

  closeSocket(code, reason) {
    if (this.ws) this.ws.close(code || 1000, reason || '');
    this.destroy();
  }

  onClientMessage(text) {
    if (this.closed) return;
    if (text.length > MAX_CLIENT_MESSAGE) {
      this.closeSocket(1009, 'Message too big');
      return;
    }
    let msg;
    try { msg = JSON.parse(text); } catch (_e) { return; }
    if (!msg || typeof msg !== 'object') return;

    if (msg.method === 'javaAcademy/syncFiles' && !msg.id) {
      this.syncFiles((msg.params && msg.params.files) || []);
      return;
    }
    if (msg.method === 'javaAcademy/syncFiles' && msg.id != null) {
      const ok = this.syncFiles((msg.params && msg.params.files) || []);
      this.ws.sendText(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: ok }));
      return;
    }

    if (msg.method === 'initialize') {
      const rawInit = msg.params && msg.params.initializationOptions;
      if (rawInit && Array.isArray(rawInit.javaAcademyFiles)) {
        this.syncFiles(rawInit.javaAcademyFiles, true);
        delete rawInit.javaAcademyFiles;
        if (Object.keys(rawInit).length === 0) delete msg.params.initializationOptions;
      }
      this.initRequestId = msg.id != null ? msg.id : null;
      this.spawnLsp();
      if (!this.proc) return;
      const mapped = this.mapClientMessage(msg);
      this.writeLsp(mapped);
      return;
    }

    if (!this.proc) {
      if (msg.id != null) {
        this.ws.sendText(JSON.stringify({
          jsonrpc: '2.0',
          id: msg.id,
          error: { code: -32002, message: 'Language server not initialized.' }
        }));
      }
      return;
    }

    // Mirror open/edited document contents into the temporary workspace.
    if (msg.method === 'textDocument/didOpen' || msg.method === 'textDocument/didChange') {
      const td = msg.params && msg.params.textDocument;
      if (td && td.uri) {
        const rel = relPathFromVirtualUri(String(td.uri));
        if (rel) {
          let content = td.text;
          if (msg.method === 'textDocument/didChange') {
            const changes = (msg.params && msg.params.contentChanges) || [];
            if (changes.length) {
              const last = changes[changes.length - 1];
              if (typeof last.text === 'string') content = last.text;
            }
          }
          if (typeof content === 'string') {
            writeWorkspaceFile(this.workspaceDir, rel, content);
            this.knownFiles.set(rel, content);
          }
        }
      }
    }

    // Déjà envoyé à jdtls par l'échauffement.
    if (msg.method === 'initialized') return;

    this.writeLsp(this.mapClientMessage(msg));
  }

  mapClientMessage(msg) {
    let mapped = mapIncoming(msg, this.workspaceDir, this.actualRootUri);
    if (msg.method && msg.method !== 'initialize' && msg.params) {
      // Map didClose/didOpen/didChange virtual URIs to actual URIs too.
      const td = msg.params.textDocument;
      if (td && typeof td.uri === 'string' && td.uri.startsWith(VIRTUAL_ROOT)) {
        mapped.params.textDocument.uri = mapIncoming(td.uri, this.workspaceDir, this.actualRootUri);
      }
      if (msg.method === 'initialize') {
        mapped = mapIncoming(msg, this.workspaceDir, this.actualRootUri);
      }
    }
    return mapped;
  }

  /**
   * Update the temporary workspace from a [{path, content}] list.
   * Removes files that disappeared; returns true on success.
   */
  syncFiles(files, initial) {
    if (!this.workspaceDir || !Array.isArray(files)) return false;
    const next = new Map();
    try {
      for (const entry of files) {
        if (!entry || typeof entry.path !== 'string') continue;
        const rel = safeRelPath(entry.path);
        if (!rel) continue;
        const content = typeof entry.content === 'string' ? entry.content : '';
        writeWorkspaceFile(this.workspaceDir, rel, content);
        next.set(rel, content);
      }
      if (!initial) {
        for (const rel of Array.from(this.knownFiles.keys())) {
          if (!next.has(rel)) {
            try { fs.rmSync(path.join(this.workspaceDir, rel), { force: true }); } catch (_e) { /* ignore */ }
          }
        }
      }
    } catch (_e) {
      return false;
    }

    const changes = [];
    if (!initial && this.ready && this.proc) {
      for (const rel of next.keys()) {
        if (!this.knownFiles.has(rel)) changes.push({ uri: mapIncoming(VIRTUAL_ROOT + '/' + encodeRelPath(rel), this.workspaceDir, this.actualRootUri), type: 1 });
        else if (this.knownFiles.get(rel) !== next.get(rel)) changes.push({ uri: mapIncoming(VIRTUAL_ROOT + '/' + encodeRelPath(rel), this.workspaceDir, this.actualRootUri), type: 2 });
      }
      for (const rel of this.knownFiles.keys()) {
        if (!next.has(rel)) changes.push({ uri: mapIncoming(VIRTUAL_ROOT + '/' + encodeRelPath(rel), this.workspaceDir, this.actualRootUri), type: 3 });
      }
    }
    this.knownFiles = next;
    if (changes.length) {
      this.writeLsp({ jsonrpc: '2.0', method: 'workspace/didChangeWatchedFiles', params: { changes: changes } });
    }
    return true;
  }

  writeLsp(message) {
    if (!this.proc || !this.proc.stdin || this.proc.stdin.destroyed) return;
    const body = Buffer.from(JSON.stringify(message), 'utf8');
    try {
      this.proc.stdin.write('Content-Length: ' + body.length + '\r\n\r\n');
      this.proc.stdin.write(body);
    } catch (_e) { /* process likely exited */ }
  }

  onProcessStdout(chunk) {
    this.buffer = this.buffer.length ? Buffer.concat([this.buffer, chunk]) : chunk;
    while (true) {
      const headerEnd = this.buffer.indexOf('\r\n\r\n');
      if (headerEnd === -1) return;
      const header = this.buffer.subarray(0, headerEnd).toString('ascii');
      const match = /Content-Length:\s*(\d+)/i.exec(header);
      if (!match) {
        // Skip malformed header block.
        this.buffer = this.buffer.subarray(headerEnd + 4);
        continue;
      }
      const length = Number(match[1]);
      const bodyStart = headerEnd + 4;
      if (this.buffer.length < bodyStart + length) return;
      const body = this.buffer.subarray(bodyStart, bodyStart + length).toString('utf8');
      this.buffer = this.buffer.subarray(bodyStart + length);
      let msg;
      try { msg = JSON.parse(body); } catch (_e) { continue; }
      if (msg.id != null && this.initRequestId != null && msg.id === this.initRequestId && !msg.method) {
        this.initRequestId = null;
        if (!msg.error) {
          this.warmUp(msg);
          continue;
        }
      }
      if (typeof msg.id === 'string' && msg.id.startsWith(WARMUP_ID)) {
        if (this.warmup && msg.id === WARMUP_ID + this.warmup.step) {
          this.warmup.step++;
          this.nextWarmUpStep();
        }
        continue;
      }
      if (msg.params && typeof msg.params.uri === 'string' && msg.params.uri.endsWith('/' + WARMUP_FILE)) continue;
      if (msg.method === 'window/logMessage' && process.env.LSP_DEBUG) {
        console.error('[jdtls]', msg.params && msg.params.message);
      }
      const payload = JSON.stringify(mapOutgoing(msg, this.actualRootUri));
      if (this.ws && !this.closed) this.ws.sendText(payload);
    }
  }

  destroy() {
    if (this.closed) return;
    this.closed = true;
    if (this.warmup) clearTimeout(this.warmup.timer);
    sessions.delete(this);
    draining.add(this);
    setTimeout(() => { draining.delete(this); }, 1800).unref();
    if (this.claimedStandby && this.claimedStandby.proc && !this.proc) {
      this.proc = this.claimedStandby.proc;
      this.claimedStandby = null;
    }
    this.killProcess();
    this.cleanupFiles();
    scheduleWarmStandby(1500);
  }

  killProcess() {
    const proc = this.proc;
    if (!proc) return;
    this.proc = null;
    try { proc.stdin.end(); } catch (_e) { /* ignore */ }
    try { proc.kill('SIGTERM'); } catch (_e) { /* ignore */ }
    if (this.killTimer) clearTimeout(this.killTimer);
    this.killTimer = setTimeout(function () {
      try { proc.kill('SIGKILL'); } catch (_e) { /* ignore */ }
    }, 1500);
    this.killTimer.unref();
  }

  cleanupFiles() {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    const dir = this.rootDir;
    if (!dir) return;
    this.rootDir = null;
    const remove = function () {
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_e) { /* ignore */ }
    };
    // Remove immediately so a short-lived process shutdown leaves nothing behind,
    // then retry once the JVM has had time to release its data files.
    remove();
    setTimeout(remove, 1700).unref();
  }
}

function attachLspBridge(server, opts) {
  const isEnabled = (opts && typeof opts.isEnabled === 'function') ? opts.isEnabled : function () { return true; };
  // Pré-chauffer une instance jdtls unique après detectJava() pour éviter toute contention CPU au boot
  scheduleWarmStandby(3000);

  server.on('upgrade', async function (req, socket, head) {
    let pathname = '';
    try { pathname = new URL(req.url || '/', 'http://localhost').pathname; } catch (_e) { pathname = ''; }
    if (pathname !== LSP_PATH) {
      try { socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n'); } catch (_e) { /* ignore */ }
      socket.destroy();
      return;
    }
    if (!isEnabled()) {
      try { socket.write('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n'); } catch (_e) { /* ignore */ }
      socket.destroy();
      return;
    }

    let ownerKey = getClientIp(req);
    if (isAuthRequired()) {
      const user = await verifyRequestAuth(req);
      if (!user) {
        try { socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n'); } catch (_e) { /* ignore */ }
        socket.destroy();
        return;
      }
      ownerKey = 'user:' + user.id;
    }

    // Si le même utilisateur/IP ouvre un nouvel onglet, fermer sa plus ancienne session LSP
    const sameOwner = Array.from(sessions).filter(function (s) { return s.clientIp === ownerKey; });
    if (sameOwner.length >= MAX_LSP_PER_IP) {
      sameOwner.sort(function (a, b) { return a.lastActivityAt - b.lastActivityAt; });
      while (sameOwner.length >= MAX_LSP_PER_IP) {
        const old = sameOwner.shift();
        try { old.closeSocket(1000, 'replaced by newer tab'); } catch (_e) { /* ignore */ }
      }
    }

    // Plafond global de sessions jdtls pour protéger la RAM du serveur
    if (sessions.size >= MAX_LSP_SESSIONS) {
      try {
        socket.write('HTTP/1.1 429 Too Many Requests\r\nRetry-After: 30\r\nConnection: close\r\n\r\n');
      } catch (_e) { /* ignore */ }
      socket.destroy();
      return;
    }

    const session = new LspSession(socket, req, head);
    session.clientIp = ownerKey;
    sessions.add(session);
  });
}

function shutdownLspSessions() {
  shuttingDown = true;
  if (warmTimer) {
    clearTimeout(warmTimer);
    warmTimer = null;
  }
  const hasStandby = warmStandby ? 1 : 0;
  if (warmStandby) disposeWarmStandby(warmStandby);
  const count = sessions.size + draining.size + hasStandby;
  const list = Array.from(sessions);
  for (const session of list) {
    try { session.closeSocket(1001, 'server shutdown'); } catch (_e) { /* ignore */ }
  }
  return count;
}

module.exports = { attachLspBridge, lspStatus, shutdownLspSessions, LSP_PATH };
