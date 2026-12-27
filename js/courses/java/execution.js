/* ==========================================================================
   Java Academy — Exécution Java : projet multi-fichiers natif (serveur local)
   et fusion de secours pour Judge0 CE / Piston / mode hors ligne.
   ========================================================================== */
(function (JA) {
  'use strict';

  /* ------------------------------ Fournisseurs ----------------------------- */
  function providerLabel(p) {
    switch (p) {
      case 'local': return 'Serveur local';
      case 'judge0': return 'Judge0 CE';
      case 'piston': return 'Piston';
      case 'offline': return 'Hors ligne';
      case 'auto': return 'Automatique';
      default: return String(p || 'Moteur');
    }
  }
  JA.providerLabel = providerLabel;

  function shortHost(url) {
    try { return new URL(url).host; } catch (_e) { return String(url || '').replace(/^https?:\/\//, '').split('/')[0] || 'non configuré'; }
  }

  async function fetchWithTimeout(url, options, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, timeoutMs);
    try {
      return await fetch(url, Object.assign({}, options || {}, { signal: controller.signal }));
    } catch (err) {
      if (err && err.name === 'AbortError') throw new Error('délai de connexion dépassé (' + Math.round(timeoutMs / 1000) + ' s)');
      throw new Error('connexion impossible (service injoignable ou réseau indisponible)');
    } finally {
      clearTimeout(timer);
    }
  }

  /* ---------------------- Fusion des fichiers (fallback) ------------------- */
  function stripJavaHeader(code) {
    const imports = [];
    const body = [];
    String(code).replace(/\r\n?/g, '\n').split('\n').forEach(function (line) {
      if (/^\s*package\s+[\w.]+\s*;\s*$/.test(line)) return;
      if (/^\s*import\s+(?:static\s+)?[\w.*]+\s*;\s*$/.test(line)) {
        imports.push(line.trim());
        return;
      }
      body.push(line);
    });
    return { imports: imports, body: body.join('\n') };
  }

  function stripTopLevelPublic(code) {
    return code.replace(/^public(\s+(?:(?:abstract|final|sealed|non-sealed)\s+)*(?:class|interface|enum|record)\b)/gm, '$1');
  }

  function mergeSources(files) {
    const javaOnly = (Array.isArray(files) ? files : []).filter(function (f) {
      return f && typeof f.content === 'string' && (!f.path || f.path.endsWith('.java')) && (!f.name || f.name.endsWith('.java'));
    });
    if (!javaOnly.length) return '';

    let mainIdx = javaOnly.findIndex(function (f) {
      const p = f.path || f.name || '';
      return /(^|\/)(Main|App)\.java$/.test(p) || /\bpublic\s+static\s+void\s+main\s*\(/.test(f.content);
    });
    if (mainIdx === -1) mainIdx = 0;

    const main = javaOnly[mainIdx];
    const ordered = [main].concat(javaOnly.filter(function (_f, i) { return i !== mainIdx; }));
    const imports = [];
    const bodies = [];
    const localPackages = new Set();

    ordered.forEach(function (file) {
      const m = String(file.content).match(/^\s*package\s+([\w.]+)\s*;/m);
      if (m) localPackages.add(m[1]);
    });

    ordered.forEach(function (file, index) {
      const header = stripJavaHeader(file.content);
      header.imports.forEach(function (imp) {
        // Ignore les imports pointant vers des packages internes lors d'une fusion cloud
        const pkgImp = imp.replace(/^import\s+(?:static\s+)?/, '').replace(/;\s*$/, '');
        const isInternal = Array.from(localPackages).some(function (lp) {
          return pkgImp === lp + '.*' || pkgImp.startsWith(lp + '.');
        });
        if (!isInternal && imports.indexOf(imp) === -1) imports.push(imp);
      });
      let body = header.body.trim();
      if (index > 0) body = stripTopLevelPublic(body);
      bodies.push('// ===== ' + (file.path || file.name || 'Fichier') + ' =====\n' + body);
    });

    return (imports.length ? imports.join('\n') + '\n\n' : '') + bodies.join('\n\n') + '\n';
  }
  JA.mergeSources = mergeSources;

  function getProjectFiles() {
    const st = JA.state;
    return st.filesOrder.map(function (filePath) {
      return {
        path: filePath,
        name: JA.baseName(filePath),
        content: st.codeByFile[filePath] != null ? st.codeByFile[filePath] : ''
      };
    });
  }

  function tauriInvoke(cmd, args) {
    if (window.__TAURI_INTERNALS__ && typeof window.__TAURI_INTERNALS__.invoke === 'function') {
      return window.__TAURI_INTERNALS__.invoke(cmd, args || {});
    }
    return null;
  }

  /* --------------------------- Exécution : local --------------------------- */
  async function runViaLocal(files, stdin) {
    const payload = {
      files: files.map(function (f) { return { path: f.path, content: f.content }; }),
      mainClass: JA.state.mainClass || '',
      activeFile: JA.state.activeTab || '',
      stdin: stdin || ''
    };
    const tauriPromise = tauriInvoke('run_java', { payload: payload });
    if (tauriPromise) {
      const data = await tauriPromise;
      return {
        provider: 'local',
        runner: data.runner || 'JDK local (Tauri)',
        mainClass: data.mainClass || '',
        stdout: data.stdout || '',
        stderr: data.stderr || '',
        compileOutput: data.compileOutput || '',
        exitCode: data.exitCode,
        timedOut: !!data.timedOut,
        signal: data.signal || null,
        timeMs: data.timeMs
      };
    }

    let authToken = '';
    if (JA.auth) {
      if (JA.env && JA.env.state && JA.env.state.authRequired && !JA.auth.isSignedIn()) {
        const ok = await JA.auth.ensureSignedIn();
        if (!ok) {
          const cancelErr = new Error('Connexion par email annulée.');
          cancelErr.stopFallback = true;
          throw cancelErr;
        }
      }
      authToken = await JA.auth.refreshIfNeeded();
    }

    let res;
    try {
      const runUrl = JA.env && JA.env.apiUrl ? JA.env.apiUrl('/api/run') : '/api/run';
      const headers = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = 'Bearer ' + authToken;
      res = await fetchWithTimeout(runUrl, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(payload)
      }, 28000);
    } catch (err) {
      throw new Error(err.message || 'serveur local injoignable');
    }
    let data = null;
    try { data = await res.json(); } catch (_e) { data = null; }
    if (res.status === 401 && data && data.authRequired && JA.auth) {
      const ok = await JA.auth.openLoginModal();
      if (ok) return runViaLocal(files, stdin);
      const authErr = new Error('Connexion par email requise pour exécuter le code.');
      authErr.stopFallback = true;
      throw authErr;
    }
    if (!res.ok) {
      const err = new Error((data && data.error) || ('réponse HTTP ' + res.status));
      const retrySec = Number((data && data.retryAfterSec) || res.headers.get('retry-after')) || 0;
      if (res.status === 429 && retrySec > 0) {
        err.retryAfterSec = retrySec;
        err.stopFallback = true;
      }
      throw err;
    }
    if (!data || typeof data !== 'object') throw new Error('réponse invalide du serveur local');
    return {
      provider: 'local',
      runner: data.runner || 'JDK local',
      mainClass: data.mainClass || '',
      stdout: data.stdout || '',
      stderr: data.stderr || '',
      compileOutput: data.compileOutput || '',
      exitCode: data.exitCode,
      timedOut: !!data.timedOut,
      signal: data.signal || null,
      timeMs: data.timeMs
    };
  }

  /* -------------------------- Exécution : Judge0 CE ------------------------ */
  async function runViaJudge0(source, stdin) {
    let res;
    try {
      res = await fetchWithTimeout('https://ce.judge0.com/submissions?base64_encoded=false&wait=true', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language_id: 91,
          source_code: source,
          stdin: stdin || '',
          cpu_time_limit: 6,
          cpu_extra_time: 1,
          wall_time_limit: 12
        })
      }, 32000);
    } catch (err) {
      throw new Error(err.message || 'connexion impossible');
    }
    let data = null;
    try { data = await res.json(); } catch (_e) { data = null; }
    if (!res.ok) {
      let msg = (data && (data.error || data.message)) || ('réponse HTTP ' + res.status);
      if (typeof msg !== 'string') msg = JSON.stringify(msg);
      if (res.status === 429) msg = 'limite de requêtes atteinte (HTTP 429)';
      throw new Error(msg);
    }
    if (!data || !data.status) throw new Error('réponse inattendue du service');
    const statusId = Number(data.status.id);
    if (statusId === 13) throw new Error('erreur interne du service');
    if (statusId === 1 || statusId === 2) throw new Error('exécution non terminée');

    const compileOutput = data.compile_output || '';
    const stdout = data.stdout || '';
    let stderr = data.stderr || '';
    const message = data.message || '';
    const timedOut = statusId === 5;
    let exitCode = 0;

    if (statusId !== 3) {
      if (compileOutput && !stdout && !stderr) exitCode = 1;
      else exitCode = timedOut ? 124 : 1;
      if (!stderr && !compileOutput && message) stderr = message;
    }

    let timeMs = null;
    if (data.time != null && !isNaN(parseFloat(data.time))) timeMs = Math.round(parseFloat(data.time) * 1000);

    return {
      provider: 'judge0',
      runner: 'Judge0 CE · JDK 17',
      stdout: stdout,
      stderr: stderr,
      compileOutput: compileOutput,
      exitCode: exitCode,
      timedOut: timedOut,
      signal: null,
      timeMs: timeMs
    };
  }

  /* --------------------------- Exécution : Piston -------------------------- */
  async function runViaPiston(source, stdin, cfgOverride) {
    const cfg = Object.assign({}, JA.state.settings, cfgOverride || {});
    const base = String(cfg.pistonUrl || '').trim().replace(/\/+$/, '');
    if (!base) throw new Error('URL Piston non configurée');
    const url = /\/execute$/i.test(base) ? base : base + '/execute';

    let res;
    try {
      res = await fetchWithTimeout(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: 'java',
          version: cfg.pistonVersion || '*',
          files: [{ name: 'Main.java', content: source }],
          stdin: stdin || '',
          compile_timeout: 15000,
          run_timeout: 8000
        })
      }, 32000);
    } catch (err) {
      throw new Error(err.message || 'connexion impossible');
    }

    let data = null;
    try { data = await res.json(); } catch (_e) { data = null; }
    if (!res.ok || (data && data.message && !data.run && !data.compile)) {
      let msg = (data && (data.message || data.error)) || ('réponse HTTP ' + res.status);
      if (typeof msg !== 'string') msg = JSON.stringify(msg);
      throw new Error(msg);
    }
    if (!data || !data.run) throw new Error('réponse inattendue du service');

    const compile = data.compile || {};
    const run = data.run || {};
    const compileFailed = compile.code != null && compile.code !== 0;
    const compileOutput = compileFailed ? String(compile.stderr || compile.output || compile.stdout || '') : '';
    const timedOut = !compileFailed && run.signal === 'SIGKILL';

    return {
      provider: 'piston',
      runner: 'Piston · Java ' + (data.version || cfg.pistonVersion || ''),
      stdout: run.stdout || '',
      stderr: run.stderr || '',
      compileOutput: compileOutput,
      exitCode: compileFailed ? compile.code : run.code,
      timedOut: timedOut,
      signal: run.signal || null,
      timeMs: null
    };
  }

  /* ----------------------------- Chaîne de moteurs ------------------------- */
  function providerChain() {
    const s = JA.state.settings;
    if (s.provider === 'offline') return [];
    if (s.provider === 'auto') {
      const chain = [];
      if (JA.runtime.localAvailable || /^https?:$/.test(location.protocol)) chain.push('local');
      chain.push('judge0');
      const url = String(s.pistonUrl || '');
      if (url && !/emkc\.org/i.test(url)) chain.push('piston');
      return chain;
    }
    return [s.provider];
  }

  async function executeJava(files, mergedSource, stdin) {
    const chain = providerChain();
    const attempts = [];
    if (!chain.length) {
      const err = new Error('Mode hors ligne sélectionné.');
      err.attempts = [{ provider: 'offline', message: 'mode hors ligne activé dans les paramètres' }];
      throw err;
    }
    for (let i = 0; i < chain.length; i++) {
      const p = chain[i];
      try {
        if (p === 'local') return await runViaLocal(files, stdin);
        if (p === 'judge0') return await runViaJudge0(mergedSource, stdin);
        if (p === 'piston') return await runViaPiston(mergedSource, stdin);
      } catch (err) {
        if (err && err.stopFallback) throw err;
        attempts.push({ provider: p, message: err && err.message ? err.message : String(err) });
      }
    }
    const error = new Error(attempts.map(function (a) { return providerLabel(a.provider) + ' : ' + a.message; }).join(' · '));
    error.attempts = attempts;
    throw error;
  }

  function baselineUnchanged(mergedSource, stdin) {
    const b = JA.state.baseline;
    if (!b || b.expected == null || b.expected === '') return false;
    if ((b.stdin || '') !== (stdin || '')) return false;
    const files = b.order.map(function (p) { return { path: p, content: b.files[p] || '' }; });
    try {
      return mergeSources(files) === mergedSource;
    } catch (_e) {
      return false;
    }
  }

  function expectedMatch(result) {
    const b = JA.state.baseline;
    if (!b || b.expected == null || b.expected === '') return null;
    if (result.exitCode !== 0 || result.timedOut) return false;
    function norm(s) { return String(s == null ? '' : s).replace(/\r\n/g, '\n').replace(/\s+$/, ''); }
    return norm(result.stdout) === norm(b.expected);
  }

  function setRunning(running) {
    JA.state.running = running;
    const btn = JA.$('#btn-run');
    const label = JA.$('#btn-run-label');
    if (btn) {
      btn.disabled = running;
      btn.classList.toggle('is-running', running);
    }
    if (label) label.textContent = running ? 'Compilation…' : 'Exécuter';
  }

  /* ------------------------------ Lancer le code --------------------------- */
  JA.runCode = async function () {
    if (JA.state.running) return;
    JA.syncEditorToState();
    const files = getProjectFiles();
    const hasJava = files.some(function (f) { return f.path.endsWith('.java') && f.content.trim(); });
    if (!hasJava) {
      JA.toast('Ajoutez du code Java dans un fichier .java avant d’exécuter.');
      return;
    }

    const mergedSource = mergeSources(files);
    const stdin = JA.state.stdin || '';

    if (JA.switchMobileView) JA.switchMobileView('playground');
    if (JA.state.workspaceMode === 'course' && JA.setWorkspaceMode) JA.setWorkspaceMode('split');
    if (JA.state.consoleCollapsed && JA.setConsoleCollapsed) JA.setConsoleCollapsed(false);
    if (JA.runtime.retryCountdownTimer) {
      clearInterval(JA.runtime.retryCountdownTimer);
      JA.runtime.retryCountdownTimer = null;
    }
    setRunning(true);
    JA.renderRunning(providerChain());
    JA.runtime.lastOutputText = '';

    const started = performance.now();
    let result = null;
    let error = null;
    try {
      result = await executeJava(files, mergedSource, stdin);
    } catch (err) {
      error = err;
    }
    const elapsed = performance.now() - started;

    if (result) {
      if (result.timeMs == null) result.timeMs = elapsed;
      JA.renderResult(result, { expectedMatch: expectedMatch(result) });
      updateProviderStatus(result, false);
    } else if (baselineUnchanged(mergedSource, stdin)) {
      JA.renderReferenceOutput(error);
      updateProviderStatus(null, true);
    } else {
      JA.renderFailure(error);
      updateProviderStatus(null, true);
      const retrySec = (error && error.retryAfterSec) ||
        (error && Array.isArray(error.attempts) && error.attempts.reduce(function (acc, a) {
          const m = String(a && a.reason || '').match(/(\d+)\s*s/);
          return acc || (m ? Number(m[1]) : 0);
        }, 0)) || 0;
      const outArea = JA.$('#output-area');
      if (retrySec > 0 && outArea) {
        let left = Math.ceil(retrySec);
        const banner = document.createElement('div');
        banner.className = 'output-hint';
        banner.style.marginTop = '8px';
        banner.style.fontVariantNumeric = 'tabular-nums';
        const fmt = function (s) {
          const m = Math.floor(s / 60);
          const r = s % 60;
          return m > 0 ? (m + ' min ' + String(r).padStart(2, '0') + ' s') : (r + ' s');
        };
        const tick = function () {
          if (left <= 0) {
            clearInterval(JA.runtime.retryCountdownTimer);
            JA.runtime.retryCountdownTimer = null;
            banner.textContent = 'Vous pouvez réessayer maintenant.';
            return;
          }
          banner.textContent = 'Prochaine tentative disponible dans ' + fmt(left) + '.';
        };
        tick();
        outArea.appendChild(banner);
        JA.runtime.retryCountdownTimer = setInterval(function () {
          left--;
          tick();
        }, 1000);
      }
    }

    setRunning(false);
    JA.saveState();
  };

  /* --------------------------- Barre de statut moteur ---------------------- */
  function updateProviderStatus(lastResult, failed) {
    const el = JA.$('#pg-provider-status');
    const txt = JA.$('#pg-provider-text');
    if (!el || !txt) return;
    const pref = JA.state.settings.provider;
    let cls = '';
    let text = '';

    if (lastResult) {
      if (lastResult.provider === 'local') {
        cls = 'is-local';
        const isRemote = Boolean(JA.env && JA.env.config && JA.env.config.apiBase);
        text = (isRemote ? 'Cloud JDK · ' : 'Serveur local · ') + (lastResult.runner || JA.runtime.localJavaVersion || 'JDK');
      } else if (lastResult.provider === 'judge0') {
        cls = 'is-ready';
        text = 'Judge0 CE · prêt';
      } else if (lastResult.provider === 'piston') {
        cls = 'is-ready';
        text = 'Piston · ' + (lastResult.runner || 'Java');
      }
    } else if (failed) {
      if (pref === 'offline') {
        cls = 'is-warn';
        text = 'Mode hors ligne';
      } else if (pref === 'local') {
        cls = 'is-error';
        text = 'Serveur local indisponible';
      } else if (pref === 'piston') {
        cls = 'is-warn';
        text = 'Piston inaccessible · ' + shortHost(JA.state.settings.pistonUrl);
      } else {
        cls = 'is-error';
        text = 'Moteurs indisponibles';
      }
    } else if (pref === 'offline') {
      cls = 'is-warn';
      text = 'Mode hors ligne';
    } else if (pref === 'local') {
      if (JA.runtime.localAvailable) {
        cls = 'is-local';
        text = 'Serveur local · ' + (JA.runtime.localJavaVersion || 'JDK prêt');
      } else {
        cls = 'is-error';
        text = 'Serveur local indisponible';
      }
    } else if (pref === 'judge0') {
      cls = 'is-ready';
      text = 'Judge0 CE · JDK 17';
    } else if (pref === 'piston') {
      cls = 'is-warn';
      text = 'Piston · ' + shortHost(JA.state.settings.pistonUrl);
    } else if (JA.runtime.localAvailable) {
      cls = 'is-local';
      const isRemote = Boolean(JA.env && JA.env.config && JA.env.config.apiBase);
      text = (isRemote ? 'Cloud JDK · ' : 'Serveur local · ') + (JA.runtime.localJavaVersion || 'JDK');
    } else {
      cls = 'is-ready';
      text = 'Judge0 CE · prêt';
    }

    el.className = 'provider-status' + (cls ? ' ' + cls : '');
    txt.textContent = text;
  }
  JA.updateProviderStatus = updateProviderStatus;

  JA.probeLocal = async function () {
    JA.runtime.localAvailable = false;
    JA.runtime.localMultiFile = false;
    JA.runtime.localJavaVersion = null;
    JA.runtime.localHealthError = null;
    const tauriHealth = tauriInvoke('health_check');
    if (tauriHealth) {
      try {
        const data = await tauriHealth;
        if (data && data.service === 'java-academy-local' && data.local === true) {
          JA.runtime.localAvailable = true;
          JA.runtime.localMultiFile = !!data.multiFile;
          JA.runtime.localJavaVersion = data.java || 'JDK local';
          return true;
        }
        if (data && data.service === 'java-academy-local') JA.runtime.localHealthError = data.error || null;
      } catch (_e) { /* erreur Tauri */ }
      return false;
    }
    if (!/^https?:$/.test(location.protocol)) return false;
    try {
      const healthUrl = JA.env && JA.env.apiUrl ? JA.env.apiUrl('/api/health') : '/api/health';
      const hasRemoteBase = Boolean(JA.env && JA.env.config && JA.env.config.apiBase);
      const res = await fetchWithTimeout(healthUrl, { headers: { Accept: 'application/json' } }, hasRemoteBase ? 6000 : 1800);
      if (!res.ok) return false;
      const ct = String(res.headers.get('content-type') || '').toLowerCase();
      if (ct.indexOf('application/json') === -1) return false;
      const data = await res.json();
      if (data && data.service === 'java-academy-local' && data.local === true) {
        JA.runtime.localAvailable = true;
        JA.runtime.localMultiFile = !!data.multiFile;
        JA.runtime.localJavaVersion = data.java || 'JDK local';
        JA.runtime.hasEnvGroqKey = !!data.hasEnvGroqKey;
        if (JA.AI && JA.AI.updateKeyStatus) JA.AI.updateKeyStatus();
        return true;
      }
      if (data && data.ok) {
        JA.runtime.localHealthError = data.error || null;
        JA.runtime.hasEnvGroqKey = !!data.hasEnvGroqKey;
        if (JA.AI && JA.AI.updateKeyStatus) JA.AI.updateKeyStatus();
      }
    } catch (_e) { /* pas de serveur local */ }
    return false;
  };

  /* ------------------------------- Paramètres ------------------------------ */
  function fillSettingsForm() {
    const s = JA.state.settings;
    const sel = JA.$('#setting-provider');
    const url = JA.$('#setting-piston-url');
    const ver = JA.$('#setting-piston-version');
    if (sel) sel.value = s.provider;
    if (url) url.value = s.pistonUrl || '';
    if (ver) ver.value = s.pistonVersion || '';
    const status = JA.$('#settings-status');
    if (status) {
      status.className = 'settings-status';
      status.textContent = 'Paramètres enregistrés localement. Cliquez sur Tester la connexion pour vérifier le moteur.';
    }
  }

  function openSettings() {
    const modal = JA.$('#settings-modal');
    if (!modal) return;
    fillSettingsForm();
    modal.hidden = false;
  }

  function closeSettings() {
    const modal = JA.$('#settings-modal');
    if (modal) modal.hidden = true;
  }

  async function testSettingsConnection() {
    const status = JA.$('#settings-status');
    if (!status) return;
    const provider = JA.$('#setting-provider').value;
    const cfg = {
      provider: provider,
      pistonUrl: JA.$('#setting-piston-url').value.trim(),
      pistonVersion: JA.$('#setting-piston-version').value.trim()
    };
    function setStatus(msg, cls) {
      status.textContent = msg;
      status.className = 'settings-status' + (cls ? ' ' + cls : '');
    }

    setStatus('Test en cours…', '');
    try {
      if (provider === 'offline') {
        setStatus('Mode hors ligne : les exemples non modifiés affichent leur sortie de référence.', 'ok');
        return;
      }

      let localPrefix = '';
      if (provider === 'auto' || provider === 'local') {
        const okLocal = await JA.probeLocal();
        if (okLocal) {
          setStatus('Serveur local opérationnel · ' + JA.runtime.localJavaVersion + '.', 'ok');
          updateProviderStatus();
          return;
        }
        localPrefix = 'Serveur local indisponible (' + (JA.runtime.localHealthError || 'lancez node server.js') + '). ';
        if (provider === 'local') {
          setStatus(localPrefix, 'err');
          updateProviderStatus();
          return;
        }
      }

      let result;
      if (provider === 'piston') {
        if (!cfg.pistonUrl) {
          setStatus('Renseignez l’URL de votre instance Piston.', 'err');
          return;
        }
        result = await runViaPiston(JA.TINY_PROGRAM, '', cfg);
      } else {
        result = await runViaJudge0(JA.TINY_PROGRAM, '');
      }

      if (result && String(result.stdout || '').indexOf('ok') !== -1) {
        setStatus(localPrefix + (provider === 'piston' ? 'Piston' : 'Judge0 CE') + ' opérationnel' + (result.timeMs != null ? ' (' + JA.formatTime(result.timeMs) + ')' : '') + '.', 'ok');
      } else {
        setStatus('Réponse inattendue du service.', 'err');
      }
    } catch (err) {
      setStatus('Échec : ' + (err && err.message ? err.message : String(err)), 'err');
    }
  }

  function saveSettings() {
    const provider = JA.$('#setting-provider').value;
    const pistonUrl = JA.$('#setting-piston-url').value.trim() || JA.DEFAULT_SETTINGS.pistonUrl;
    const pistonVersion = JA.$('#setting-piston-version').value.trim() || JA.DEFAULT_SETTINGS.pistonVersion;
    if (provider === 'piston' && !/^https?:\/\//i.test(pistonUrl)) {
      JA.toast('URL Piston invalide.');
      return;
    }
    JA.state.settings = { provider: provider, pistonUrl: pistonUrl, pistonVersion: pistonVersion };
    JA.saveState();
    closeSettings();
    updateProviderStatus();
    if (provider === 'auto' || provider === 'local') {
      JA.probeLocal().then(function () { updateProviderStatus(); });
    }
    JA.toast('Paramètres enregistrés.');
  }

  JA.openSettings = openSettings;
  JA.closeSettings = closeSettings;
  JA.isSettingsOpen = function () {
    const modal = JA.$('#settings-modal');
    return !!modal && !modal.hidden;
  };

  JA.initExecution = function () {
    const modal = JA.$('#settings-modal');
    const btnOpen = JA.$('#btn-settings');
    const btnClose = JA.$('#btn-settings-close');
    const btnSave = JA.$('#btn-settings-save');
    const btnTest = JA.$('#btn-settings-test');

    if (btnOpen) btnOpen.addEventListener('click', openSettings);
    if (btnClose) btnClose.addEventListener('click', closeSettings);
    if (btnSave) btnSave.addEventListener('click', saveSettings);
    if (btnTest) btnTest.addEventListener('click', testSettingsConnection);
    if (modal) {
      modal.addEventListener('click', function (event) {
        if (event.target === modal) closeSettings();
      });
    }

    updateProviderStatus();
    JA.probeLocal().then(function () { updateProviderStatus(); });
  };
})(window.JA = window.JA || {});
