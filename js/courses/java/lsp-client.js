/* ==========================================================================
   Java Academy — Client LSP minimal (WebSocket → pont stdio jdtls)
   Protocole LSP 3.17 sur JSON-RPC 2.0. Aucun greffon Monaco/VS Code.
   ========================================================================== */
(function (JA) {
  'use strict';

  const VIRTUAL_ROOT = 'file:///workspace';
  const CONNECT_TIMEOUT = 60000;
  const MAX_RECONNECT = 3;

  function uriForPath(filePath) {
    const rel = String(filePath || '').replace(/\\/g, '/').replace(/^\/+/, '');
    return VIRTUAL_ROOT + '/' + rel.split('/').map(encodeURIComponent).join('/');
  }

  function pathForUri(uri) {
    if (typeof uri !== 'string' || !uri.startsWith(VIRTUAL_ROOT)) return null;
    const rel = uri.slice(VIRTUAL_ROOT.length).replace(/^\/+/, '');
    if (!rel) return null;
    try { return decodeURIComponent(rel); } catch (_e) { return rel; }
  }

  function fullEnd(text) {
    const lines = String(text || '').split('\n');
    return { line: lines.length - 1, character: lines[lines.length - 1].length };
  }

  function offsetToPosition(text, offset) {
    const before = text.slice(0, offset);
    const lines = before.split('\n');
    return { line: lines.length - 1, character: lines[lines.length - 1].length };
  }

  /** One content change covering only the edited region (incremental LSP sync). */
  function diffChange(oldText, newText) {
    const a = String(oldText || '');
    const b = String(newText || '');
    let start = 0;
    const max = Math.min(a.length, b.length);
    while (start < max && a.charCodeAt(start) === b.charCodeAt(start)) start++;
    let oldEnd = a.length;
    let newEnd = b.length;
    while (oldEnd > start && newEnd > start && a.charCodeAt(oldEnd - 1) === b.charCodeAt(newEnd - 1)) {
      oldEnd--;
      newEnd--;
    }
    if (start === oldEnd && start === newEnd) return null;
    return {
      range: {
        start: offsetToPosition(a, start),
        end: offsetToPosition(a, oldEnd)
      },
      text: b.slice(start, newEnd)
    };
  }

  class LspClient {
    constructor() {
      this.ws = null;
      this.state = 'idle';
      this.detail = '';
      this.nextId = 1;
      this.pending = new Map();
      this.readyPromise = null;
      this.resolveReady = null;
      this.rejectReady = null;
      this.ready = false;
      this.closedManually = false;
      this.fatal = false;
      this.reconnectAttempts = 0;
      this.reconnectTimer = null;
      this.incremental = true;
      this.openDocs = new Map(); // filePath -> { version, text }
      this.diagnostics = new Map(); // filePath -> Diagnostic[]
      this.diagListeners = new Set();
      this.statusListeners = new Set();
      this.syncing = false;
      this.syncTimer = null;
      this.activeFile = null;
      this.serverInfo = null;
    }

    endpoint() {
      let base = null;
      if (JA.env && typeof JA.env.wsUrl === 'function') {
        base = JA.env.wsUrl('/lsp/java');
      } else if (/^https?:$/.test(location.protocol)) {
        base = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/lsp/java';
      }
      if (!base) return null;
      const token = JA.auth && typeof JA.auth.getAccessToken === 'function' ? JA.auth.getAccessToken() : '';
      return token ? (base + '?token=' + encodeURIComponent(token)) : base;
    }

    onDiagnostics(fn) {
      this.diagListeners.add(fn);
      return () => this.diagListeners.delete(fn);
    }

    onStatus(fn) {
      this.statusListeners.add(fn);
      fn(this.state, this.detail);
      return () => this.statusListeners.delete(fn);
    }

    isReady() {
      return this.ready && this.ws && this.ws.readyState === WebSocket.OPEN;
    }

    setStatus(state, detail) {
      this.state = state;
      this.detail = detail || '';
      this.renderStatus();
      this.statusListeners.forEach(function (fn) {
        try { fn(state, detail); } catch (_e) { /* ignore */ }
      });
    }

    renderStatus() {
      const el = document.getElementById('lsp-status');
      if (!el) return;
      const dot = el.querySelector('.status-dot');
      const text = el.querySelector('#lsp-status-text');
      const labels = {
        idle: 'LSP inactif',
        connecting: 'LSP démarrage…',
        ready: 'LSP Java prêt',
        error: 'LSP indisponible',
        disconnected: 'LSP hors ligne'
      };
      if (dot) dot.hidden = false;
      if (text) text.textContent = labels[this.state] || 'LSP';
      el.dataset.state = this.state;
      el.title = this.detail || labels[this.state] || '';
    }

    connect() {
      if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;
      const url = this.endpoint();
      if (!url) {
        this.fatal = true;
        this.setStatus('error', 'LSP indisponible : ouvrez l’application via le serveur local (node server.js).');
        return;
      }
      if (typeof WebSocket !== 'function') {
        this.fatal = true;
        this.setStatus('error', 'WebSocket non pris en charge par ce navigateur.');
        return;
      }
      this.closedManually = false;
      this.ready = false;
      this.openDocs.clear();
      this.pending.forEach(function (p) { p.reject(new Error('LSP reconnecté')); });
      this.pending.clear();
      clearTimeout(this.reconnectTimer);
      this.setStatus('connecting', 'Connexion au serveur de langage Java…');

      let ws;
      try {
        ws = new WebSocket(url);
      } catch (err) {
        this.setStatus('error', 'Connexion LSP impossible : ' + err.message);
        this.scheduleReconnect();
        return;
      }
      this.ws = ws;
      this.readyPromise = new Promise((resolve, reject) => {
        this.resolveReady = resolve;
        this.rejectReady = reject;
      });
      // Avoid unhandled rejection when no caller awaits it.
      this.readyPromise.catch(function () {});

      const initTimeout = setTimeout(() => {
        if (this.ws === ws && !this.ready) {
          this.setStatus('error', 'Délai dépassé en attendant jdtls.');
          try { ws.close(); } catch (_e) { /* ignore */ }
        }
      }, CONNECT_TIMEOUT);

      ws.onopen = () => {
        if (this.ws !== ws) return;
        this.initialize(ws);
      };
      ws.onmessage = (event) => {
        if (this.ws !== ws) return;
        let msg;
        try { msg = JSON.parse(typeof event.data === 'string' ? event.data : String(event.data)); } catch (_e) { return; }
        if (msg && msg.id != null && msg.method != null) {
          this.answerServerRequest(msg);
          return;
        }
        this.handleMessage(msg);
      };
      ws.onerror = () => {
        if (this.ws !== ws) return;
        // onclose follows and handles state/reconnect.
      };
      ws.onclose = () => {
        clearTimeout(initTimeout);
        if (this.ws !== ws) return;
        this.ws = null;
        const wasReady = this.ready;
        this.ready = false;
        if (this.fatal) {
          this.setStatus('error', this.detail || 'LSP indisponible.');
          return;
        }
        if (this.closedManually) {
          this.setStatus('idle');
          return;
        }
        this.setStatus(wasReady ? 'disconnected' : 'error', this.detail || 'Connexion au serveur de langage interrompue.');
        this.scheduleReconnect();
      };
    }

    scheduleReconnect() {
      if (this.fatal || this.closedManually) return;
      if (this.reconnectAttempts >= MAX_RECONNECT) {
        this.setStatus('error', 'LSP Java indisponible après plusieurs tentatives. Lancez node server.js et vérifiez jdtls.');
        return;
      }
      this.reconnectAttempts++;
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = setTimeout(() => {
        if (!this.fatal && !this.closedManually) this.connect();
      }, 1200 * this.reconnectAttempts);
    }

    currentFiles() {
      const st = JA.state || {};
      const order = Array.isArray(st.filesOrder) ? st.filesOrder : [];
      const code = st.codeByFile || {};
      const files = [];
      const seen = new Set();
      order.forEach(function (p) {
        if (typeof p !== 'string' || seen.has(p)) return;
        seen.add(p);
        files.push({ path: p, content: typeof code[p] === 'string' ? code[p] : '' });
      });
      return files;
    }

    initialize(ws) {
      const files = this.currentFiles();
      const params = {
        processId: null,
        clientInfo: { name: 'java-academy', version: '1.0' },
        rootUri: VIRTUAL_ROOT,
        rootPath: '/workspace',
        workspaceFolders: [{ uri: VIRTUAL_ROOT, name: 'java-academy' }],
        capabilities: {
          workspace: { workspaceFolders: true, configuration: true, didChangeWatchedFiles: { dynamicRegistration: false } },
          textDocument: {
            synchronization: { didSave: false, willSave: false, dynamicRegistration: false },
            completion: {
              dynamicRegistration: false,
              completionItem: {
                snippetSupport: true,
                commitCharactersSupport: false,
                documentationFormat: ['markdown', 'plaintext'],
                deprecatedSupport: true,
                preselectSupport: true,
                insertReplaceSupport: false,
                resolveSupport: { properties: ['documentation', 'detail', 'additionalTextEdits'] },
                labelDetailsSupport: false
              },
              contextSupport: true
            },
            hover: { dynamicRegistration: false, contentFormat: ['markdown', 'plaintext'] },
            formatting: { dynamicRegistration: false },
            publishDiagnostics: { relatedInformation: true, tagSupport: { valueSet: [1, 2] } },
            codeAction: { dynamicRegistration: false },
            signatureHelp: { dynamicRegistration: false }
          },
          general: { positionEncodings: ['utf-16'] }
        },
        initializationOptions: {
          settings: {
            java: {
              autobuild: { enabled: true },
              completion: { enabled: true, maxResults: 60 },
              hover: { enabled: true },
              format: { enabled: true },
              signatureHelp: { enabled: true },
              referencesCodeLens: { enabled: false },
              implementationsCodeLens: { enabled: false },
              configuration: { updateBuildConfiguration: 'off' }
            }
          },
          javaAcademyFiles: files
        }
      };
      this.sendRequest('initialize', params, CONNECT_TIMEOUT).then(
        (result) => { if (this.resolveReady) this.resolveReady(result); },
        (err) => { if (this.rejectReady) this.rejectReady(err); }
      );
      this.readyPromise.then((result) => {
        if (this.ws !== ws) return;
        this.incremental = true;
        const sync = result && result.capabilities && result.capabilities.textDocumentSync;
        if (sync === 0) this.incremental = false;
        else if (sync === 1) this.incremental = false;
        else if (sync && typeof sync === 'object') this.incremental = sync.change !== 1;
        this.serverInfo = (result && result.serverInfo) || null;
        this.notify('initialized', {});
        this.ready = true;
        this.reconnectAttempts = 0;
        const detail = this.serverInfo ? (this.serverInfo.name || 'jdtls') + (this.serverInfo.version ? ' ' + this.serverInfo.version : '') : 'jdtls';
        this.setStatus('ready', detail);
        // Open all project documents so diagnostics cover the whole workspace.
        this.syncAll(true);
      }).catch((err) => {
        if (this.ws === ws) this.setStatus('error', (err && err.message) || 'Initialisation LSP impossible');
      });
    }

    sendRaw(obj) {
      const ws = this.ws;
      if (!ws || ws.readyState !== WebSocket.OPEN) return false;
      try { ws.send(JSON.stringify(obj)); return true; } catch (_e) { return false; }
    }

    notify(method, params) {
      if (method === 'initialized' || this.isReady() || method === 'exit' || method === '$/cancelRequest') {
        this.sendRaw({ jsonrpc: '2.0', method: method, params: params == null ? null : params });
      }
    }

    cancelRequest(id) {
      if (id == null) return;
      const entry = this.pending.get(id);
      if (entry) {
        this.pending.delete(id);
        entry.resolve(null);
      }
      this.notify('$/cancelRequest', { id: id });
    }

    _sendRequestWithId(method, params, timeoutMs) {
      const id = this.nextId++;
      const ms = timeoutMs || 15000;
      const promise = new Promise((resolve, reject) => {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
          reject(new Error('LSP non connecté'));
          return;
        }
        const timer = setTimeout(() => {
          if (this.pending.has(id)) {
            this.pending.delete(id);
            reject(new Error('Délai LSP dépassé pour ' + method));
          }
        }, ms);
        this.pending.set(id, {
          promise: null,
          resolve: (val) => { clearTimeout(timer); resolve(val); },
          reject: (err) => { clearTimeout(timer); reject(err); }
        });
        this.sendRaw({ jsonrpc: '2.0', id: id, method: method, params: params == null ? null : params });
      });
      if (this.pending.has(id)) this.pending.get(id).promise = promise;
      return { id: id, promise: promise };
    }

    sendRequest(method, params, timeoutMs) {
      return this._sendRequestWithId(method, params, timeoutMs).promise;
    }

    answerServerRequest(msg) {
      let result = null;
      if (msg.method === 'workspace/configuration') {
        const items = (msg.params && msg.params.items) || [];
        result = items.map(function () { return {}; });
      } else if (msg.method === 'workspace/workspaceFolders') {
        result = [{ uri: VIRTUAL_ROOT, name: 'java-academy' }];
      } else if (msg.method === 'workspace/applyEdit') {
        result = { applied: false };
      }
      this.sendRaw({ jsonrpc: '2.0', id: msg.id, result: result });
    }

    handleMessage(msg) {
      if (!msg || typeof msg !== 'object') return;
      if (msg.id != null && msg.method == null) {
        const pending = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (!pending) return;
        if (msg.error) {
          pending.reject(new Error(msg.error.message || 'Erreur LSP'));
        } else {
          pending.resolve(msg.result);
        }
        return;
      }
      if (msg.method === 'textDocument/publishDiagnostics') {
        const p = msg.params || {};
        const filePath = pathForUri(p.uri);
        if (!filePath) return;
        const list = Array.isArray(p.diagnostics) ? p.diagnostics : [];
        this.diagnostics.set(filePath, list);
        const info = { filePath: filePath, uri: p.uri, diagnostics: list };
        this.diagListeners.forEach(function (fn) {
          try { fn(info); } catch (_e) { /* ignore */ }
        });
        return;
      }
      if (msg.method === 'javaAcademy/error') {
        const text = (msg.params && msg.params.message) || 'LSP indisponible.';
        this.fatal = true;
        this.detail = text;
        this.setStatus('error', text);
        if (this.rejectReady) this.rejectReady(new Error(text));
        return;
      }
      if (msg.method === 'javaAcademy/lspExit') {
        // Wait for the socket close to schedule reconnect; keep details for the status.
        this.detail = 'Le serveur de langage jdtls s’est arrêté. Redémarrage…';
        return;
      }
    }

    scheduleSync() {
      clearTimeout(this.syncTimer);
      this.syncTimer = setTimeout(() => { this.syncAll(false); }, 280);
    }

    /** Reconcile project files with the language server (didOpen/didChange/didClose). */
    syncAll(initial) {
      if (!this.isReady()) return;
      const files = this.currentFiles();
      const byPath = new Map();
      files.forEach(function (f) { byPath.set(f.path, f.content); });
      const serverPaths = new Set(this.openDocs.keys());

      // Structural changes (file created/deleted/renamed): mirror workspace on disk.
      let structureChanged = serverPaths.size !== byPath.size;
      if (!structureChanged) {
        for (const p of byPath.keys()) {
          if (!serverPaths.has(p)) { structureChanged = true; break; }
        }
      }
      if (structureChanged && !initial) {
        this.notify('javaAcademy/syncFiles', { files: files });
      }

      // Close removed documents.
      for (const p of Array.from(this.openDocs.keys())) {
        if (!byPath.has(p)) {
          const doc = this.openDocs.get(p);
          this.notify('textDocument/didClose', { textDocument: { uri: uriForPath(p) } });
          this.openDocs.delete(p);
          void doc;
        }
      }

      // Open new documents / update changed ones.
      byPath.forEach((text, p) => {
        const uri = uriForPath(p);
        const doc = this.openDocs.get(p);
        if (!doc) {
          this.notify('textDocument/didOpen', {
            textDocument: { uri: uri, languageId: p.endsWith('.java') ? 'java' : 'plaintext', version: 1, text: text }
          });
          this.openDocs.set(p, { version: 1, text: text });
        } else if (doc.text !== text) {
          this.pushChange(p, doc, text);
        }
      });
    }

    pushChange(filePath, doc, text) {
      const uri = uriForPath(filePath);
      const version = doc.version + 1;
      let change;
      if (this.incremental) {
        const d = diffChange(doc.text, text);
        if (!d) { doc.version = version; doc.text = text; return; }
        change = d;
      } else {
        change = { text: text };
      }
      this.notify('textDocument/didChange', {
        textDocument: { uri: uri, version: version },
        contentChanges: [change]
      });
      doc.version = version;
      doc.text = text;
    }

    didChange(filePath, text) {
      if (!filePath || !this.isReady()) return;
      const p = String(filePath);
      const t = String(text == null ? '' : text);
      // If the file isn't open yet (e.g. newly created), reconcile everything.
      if (!this.openDocs.has(p)) {
        this.scheduleSync();
        return;
      }
      const doc = this.openDocs.get(p);
      if (doc.text === t) return;
      this.pushChange(p, doc, t);
      // Ensure the temporary workspace on disk mirrors the edited file.
      // (didChange above also writes the file on the bridge side.)
    }

    setActiveFile(filePath) {
      this.activeFile = filePath || null;
    }

    async ensureDoc(filePath, text) {
      if (!this.isReady()) return false;
      const p = String(filePath || this.activeFile || '');
      if (!p) return false;
      if (!this.openDocs.has(p)) {
        this.syncAll(false);
        if (!this.openDocs.has(p)) {
          const t = typeof text === 'string' ? text : '';
          this.notify('textDocument/didOpen', {
            textDocument: { uri: uriForPath(p), languageId: p.endsWith('.java') ? 'java' : 'plaintext', version: 1, text: t }
          });
          this.openDocs.set(p, { version: 1, text: t });
        }
      }
      return true;
    }

    async complete(filePath, line, character, cancelToken) {
      if (!this.isReady()) return null;
      if (cancelToken && cancelToken.isCancellationRequested) return null;
      const p = String(filePath || this.activeFile || '');
      if (!p) return null;
      await this.ensureDoc(p);
      if (cancelToken && cancelToken.isCancellationRequested) return null;
      if (this.activeCompletionId != null) {
        this.cancelRequest(this.activeCompletionId);
        this.activeCompletionId = null;
      }
      const req = this._sendRequestWithId('textDocument/completion', {
        textDocument: { uri: uriForPath(p) },
        position: { line: Math.max(0, line), character: Math.max(0, character) },
        context: { triggerKind: 1 }
      });
      this.activeCompletionId = req.id;
      let cancelSub = null;
      if (cancelToken && typeof cancelToken.onCancellationRequested === 'function') {
        cancelSub = cancelToken.onCancellationRequested(() => {
          if (this.activeCompletionId === req.id) this.activeCompletionId = null;
          this.cancelRequest(req.id);
        });
      }
      try {
        return await req.promise;
      } catch (_e) {
        return null;
      } finally {
        if (this.activeCompletionId === req.id) this.activeCompletionId = null;
        if (cancelSub && typeof cancelSub.dispose === 'function') cancelSub.dispose();
      }
    }

    async resolveCompletion(item) {
      if (!this.isReady() || !item) return null;
      try {
        return await this.sendRequest('completionItem/resolve', item);
      } catch (_e) {
        return null;
      }
    }

    async hover(filePath, line, character, cancelToken) {
      if (!this.isReady()) return null;
      if (cancelToken && cancelToken.isCancellationRequested) return null;
      const p = String(filePath || this.activeFile || '');
      if (!p) return null;
      await this.ensureDoc(p);
      if (cancelToken && cancelToken.isCancellationRequested) return null;
      if (this.activeHoverId != null) {
        this.cancelRequest(this.activeHoverId);
        this.activeHoverId = null;
      }
      const req = this._sendRequestWithId('textDocument/hover', {
        textDocument: { uri: uriForPath(p) },
        position: { line: Math.max(0, line), character: Math.max(0, character) }
      });
      this.activeHoverId = req.id;
      let cancelSub = null;
      if (cancelToken && typeof cancelToken.onCancellationRequested === 'function') {
        cancelSub = cancelToken.onCancellationRequested(() => {
          if (this.activeHoverId === req.id) this.activeHoverId = null;
          this.cancelRequest(req.id);
        });
      }
      try {
        return await req.promise;
      } catch (_e) {
        return null;
      } finally {
        if (this.activeHoverId === req.id) this.activeHoverId = null;
        if (cancelSub && typeof cancelSub.dispose === 'function') cancelSub.dispose();
      }
    }

    async formatDocument(filePath, text, options) {
      if (!this.isReady()) return null;
      const p = String(filePath || this.activeFile || '');
      if (!p) return null;
      await this.ensureDoc(p, text);
      if (typeof text === 'string') {
        this.didChange(p, text);
      }
      const opts = options || {};
      try {
        const res = await this.sendRequest('textDocument/formatting', {
          textDocument: { uri: uriForPath(p) },
          options: {
            tabSize: Number(opts.tabSize) || 4,
            insertSpaces: opts.insertSpaces !== false,
            trimTrailingWhitespace: true,
            insertFinalNewline: true,
            trimFinalNewlines: true
          }
        }, 8000);
        return Array.isArray(res) ? res : null;
      } catch (_e) {
        return null;
      }
    }

    getDiagnostics(filePath) {
      return this.diagnostics.get(filePath) || [];
    }

    async retry() {
      this.disconnect();
      this.fatal = false;
      this.closedManually = false;
      this.reconnectAttempts = 0;
      if (JA.env && typeof JA.env.probe === 'function') {
        const info = await JA.env.probe(true);
        if (!info || !info.lspAvailable) {
          this.setStatus('error', 'Serveur LSP indisponible.');
          return;
        }
        if (info.authRequired && JA.auth) {
          const ok = await JA.auth.ensureSignedIn();
          if (!ok) {
            this.setStatus('idle', 'Connectez-vous par email pour activer LSP Java.');
            return;
          }
        }
      }
      this.connect();
    }

    disconnect() {
      this.closedManually = true;
      clearTimeout(this.reconnectTimer);
      clearTimeout(this.syncTimer);
      if (this.ws) {
        try { this.ws.close(1000, 'client closing'); } catch (_e) { /* ignore */ }
        this.ws = null;
      }
      this.ready = false;
      this.openDocs.clear();
      this.setStatus('idle');
    }
  }

  JA.LSP = new LspClient();

  JA.initLsp = function () {
    if (!JA.LSP) return;
    const retryBtn = document.getElementById('btn-lsp-retry');
    if (retryBtn && !retryBtn.dataset.bound) {
      retryBtn.dataset.bound = '1';
      retryBtn.addEventListener('click', function () {
        JA.LSP.retry();
      });
    }
    function hideLspBadge() {
      const el = document.getElementById('lsp-status');
      if (el) el.hidden = true;
    }
    if (JA.env && typeof JA.env.probe === 'function') {
      JA.env.probe().then(async function (info) {
        if (info && info.lspAvailable) {
          if (info.authRequired && JA.auth) {
            const token = await JA.auth.refreshIfNeeded();
            if (!token) {
              JA.LSP.setStatus('idle', 'Connectez-vous par email pour activer LSP Java.');
              return;
            }
          }
          const el = document.getElementById('lsp-status');
          if (el) el.hidden = false;
          JA.LSP.fatal = false;
          JA.LSP.connect();
        } else {
          JA.LSP.fatal = true;
          hideLspBadge();
        }
      });
      return;
    }
    JA.LSP.connect();
  };

  window.addEventListener('pagehide', function () {
    if (JA.LSP) JA.LSP.disconnect();
  });
})(window.JA = window.JA || {});
