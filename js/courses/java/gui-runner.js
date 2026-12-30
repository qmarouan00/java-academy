/* ==========================================================================
   Java Academy — Exécuteur GUI Swing/AWT en WebAssembly (CheerpJ 5.1 · OpenJDK 17)
   Compile via /api/compile-jar (JDK --release 17) puis exécute le vrai .jar
   dans une iframe sandboxée à origine opaque (gui-sandbox.html).
   ========================================================================== */
(function (JA) {
  'use strict';

  function stripJavaCommentsAndStrings(src) {
    return String(src || '')
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/\/\/[^\n]*/g, ' ')
      .replace(/"(?:\\.|[^"\\])*"/g, '""')
      .replace(/'(?:\\.|[^'\\])*'/g, "''");
  }

  function isSwingGuiProject(files) {
    if (!Array.isArray(files)) return false;
    return files.some(function (f) {
      if (!f || !f.path || !f.path.endsWith('.java')) return false;
      const clean = stripJavaCommentsAndStrings(f.content);
      return /^\s*import\s+(?:static\s+)?javax\.swing\b/m.test(clean) ||
        /\b(?:javax\.swing\.J(?:Frame|Dialog|Panel|OptionPane|Window)|java\.awt\.Frame|new\s+(?:JFrame|JDialog|Frame)\s*\(|JOptionPane\.show|SwingUtilities\.invokeLater\s*\(|extends\s+(?:JFrame|JDialog|JPanel|Frame)\b)/.test(clean);
    });
  }
  JA.isSwingGuiProject = isSwingGuiProject;

  function isJavaFxProject(files) {
    if (!Array.isArray(files)) return false;
    return files.some(function (f) {
      if (!f || !f.path || !f.path.endsWith('.java')) return false;
      const clean = stripJavaCommentsAndStrings(f.content);
      return /^\s*import\s+javafx\./m.test(clean);
    });
  }
  JA.isJavaFxProject = isJavaFxProject;

  function hasStdinScannerUsage(files) {
    if (!Array.isArray(files)) return false;
    return files.some(function (f) {
      if (!f || !f.path || !f.path.endsWith('.java')) return false;
      const clean = stripJavaCommentsAndStrings(f.content);
      return /\bnew\s+Scanner\s*\(\s*System\.in\s*\)|\bSystem\.in\b/.test(clean);
    });
  }
  JA.hasStdinScannerUsage = hasStdinScannerUsage;

  let activeIframe = null;
  let activeRunToken = '';
  let activeSandboxOrigin = '';
  let expanded = false;
  let lastLaunch = null;
  let liveOutLines = [];
  let liveErrLines = [];
  let themeObserver = null;

  function el(id) { return document.getElementById(id); }

  function generateRunToken() {
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(16);
      window.crypto.getRandomValues(bytes);
      return Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    }
    return String(Date.now()) + '-' + Math.random().toString(36).slice(2);
  }

  function setStatus(text, tone) {
    const pill = el('jgui-status');
    if (!pill) return;
    pill.textContent = text;
    pill.title = text;
    pill.className = 'jgui-status' + (tone ? (' is-' + tone) : '');
  }

  function renderEmptyState(customTitle, customSub) {
    const stage = el('java-gui-stage');
    if (!stage) return;
    stage.innerHTML =
      '<div class="jgui-empty">' +
        '<div class="jgui-empty-icon" aria-hidden="true">' +
          '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><circle cx="7" cy="6.5" r="0.8" fill="currentColor"/><circle cx="10" cy="6.5" r="0.8" fill="currentColor"/></svg>' +
        '</div>' +
        '<strong>' + JA.escapeHtml(customTitle || 'Exécution GUI Java (WebAssembly · OpenJDK 17)') + '</strong>' +
        '<p>' + (customSub || 'Écrivez n’importe quelle fenêtre <code>JFrame</code>, <code>JPanel</code>, <code>JTable</code> ou <code>JOptionPane</code> dans l’éditeur puis cliquez sur <strong>Exécuter</strong>.') + '</p>' +
        '<button type="button" class="btn btn-primary jgui-start-tpl" id="btn-gui-load-tpl">Charger un projet Swing (JFrame)</button>' +
        '<span class="jgui-attribution">Propulsé par <a href="https://cheerpj.com" target="_blank" rel="noopener noreferrer">CheerpJ</a> (Édition Communautaire · usage éducatif)</span>' +
      '</div>';
    const tplBtn = el('btn-gui-load-tpl');
    if (tplBtn) {
      tplBtn.addEventListener('click', function () {
        if (JA.PROJECT_TEMPLATES && JA.PROJECT_TEMPLATES.swing && JA.loadProjectTemplate) {
          JA.loadProjectTemplate(JA.PROJECT_TEMPLATES.swing);
          if (JA.runCode) JA.runCode();
        }
      });
    }
  }

  function appendConsoleLog(kind, text) {
    if (kind === 'stderr') liveErrLines.push(text);
    else liveOutLines.push(text);
    if (liveOutLines.length > 200) liveOutLines.shift();
    if (liveErrLines.length > 200) liveErrLines.shift();

    const outArea = el('output-area');
    if (!outArea) return;
    let html = '';
    if (liveOutLines.length) {
      html += '<pre class="output-pre">' + JA.escapeHtml(liveOutLines.join('\n')) + '</pre>';
    }
    if (liveErrLines.length) {
      html += '<pre class="output-pre is-error">' + JA.escapeHtml(liveErrLines.join('\n')) + '</pre>';
    }
    if (html) {
      outArea.innerHTML = html;
      JA.runtime.lastOutputText = liveOutLines.concat(liveErrLines).join('\n');
    }
  }

  function resolveSandboxBase() {
    // 1) Origine sandbox dédiée configurée par le serveur (isolation SOP en production)
    const cfgOrigin = JA.env && JA.env.state && JA.env.state.guiSandboxOrigin;
    if (cfgOrigin && /^https?:\/\//i.test(cfgOrigin)) {
      return cfgOrigin.replace(/\/+$/, '') + '/gui-sandbox.html';
    }
    // 2) En local (127.0.0.1 <-> localhost), basculer sur l'hôte jumeau pour obtenir
    //    une vraie isolation inter-origine (Same-Origin Policy) tout en gardant IndexedDB pour CheerpJ.
    if (typeof location !== 'undefined' && /^https?:$/i.test(location.protocol)) {
      const portPart = location.port ? (':' + location.port) : '';
      if (location.hostname === '127.0.0.1') {
        return location.protocol + '//localhost' + portPart + '/gui-sandbox.html';
      }
      if (location.hostname === 'localhost') {
        return location.protocol + '//127.0.0.1' + portPart + '/gui-sandbox.html';
      }
    }
    return (JA.env && typeof JA.env.apiUrl === 'function') ? JA.env.apiUrl('/gui-sandbox.html') : '/gui-sandbox.html';
  }

  function buildSandboxUrl(opts, token) {
    const sandboxBase = resolveSandboxBase();
    const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    const qs = new URLSearchParams();
    qs.set('jar', opts.jarUrl);
    qs.set('main', opts.mainClass || 'Main');
    qs.set('theme', theme);
    qs.set('token', token);
    if (location && /^https?:$/i.test(location.protocol) && location.origin && location.origin !== 'null') {
      qs.set('parentOrigin', location.origin);
    }
    const apiBase = (JA.env && JA.env.config && JA.env.config.apiBase) ? String(JA.env.config.apiBase).trim().replace(/\/+$/, '') : '';
    if (apiBase && /^https?:\/\//i.test(apiBase)) {
      qs.set('apiOrigin', apiBase);
    }
    if (Array.isArray(opts.args) && opts.args.length) {
      qs.set('args', JSON.stringify(opts.args));
    }
    qs.set('t', String(Date.now()));
    return sandboxBase + '?' + qs.toString();
  }

  function syncThemeToIframe() {
    if (!activeIframe || !activeIframe.contentWindow || !activeRunToken) return;
    const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    try {
      activeIframe.contentWindow.postMessage({
        source: 'java-gui-host',
        token: activeRunToken,
        type: 'theme',
        theme: theme
      }, activeSandboxOrigin || '*');
    } catch (_e) {}
  }

  function stop(silent) {
    activeRunToken = '';
    activeSandboxOrigin = '';
    if (activeIframe) {
      try { activeIframe.src = 'about:blank'; } catch (_e) {}
      try { activeIframe.remove(); } catch (_e) {}
      activeIframe = null;
    }
    const stopBtn = el('btn-gui-stop');
    if (stopBtn) stopBtn.disabled = true;
    if (!silent) {
      setStatus('Arrêté', '');
      renderEmptyState();
    }
  }

  function prepareCompile(mainClass) {
    stop(true);
    liveOutLines = [];
    liveErrLines = [];
    if (window.innerWidth <= 900 && JA.toggleExplorer) JA.toggleExplorer(false);
    if (JA.switchMobileView) JA.switchMobileView('playground');
    if (JA.state.workspaceMode === 'course' && JA.setWorkspaceMode) JA.setWorkspaceMode('split');
    if (JA.switchConsoleTab) JA.switchConsoleTab('gui');
    ensureComfortableHeight();
    setStatus('Compilation…', 'loading');
    const stage = el('java-gui-stage');
    if (stage) {
      stage.innerHTML =
        '<div class="jgui-empty">' +
          '<div class="jgui-spinner" aria-hidden="true"></div>' +
          '<strong>Compilation Java 17 en cours…</strong>' +
          '<p>Empaquetage de <code>' + JA.escapeHtml(mainClass || 'Main') + '</code> en archive JAR pour la JVM WebAssembly.</p>' +
        '</div>';
    }
  }

  function setExpanded(on) {
    expanded = Boolean(on);
    const consoleView = el('console-view');
    const expBtn = el('btn-gui-expand');
    if (consoleView) consoleView.classList.toggle('is-gui-expanded', expanded);
    if (expBtn) {
      expBtn.setAttribute('aria-pressed', String(expanded));
      expBtn.classList.toggle('is-active', expanded);
      expBtn.title = expanded ? 'Quitter le plein écran GUI (Échap)' : 'Agrandir la fenêtre GUI (plein écran)';
    }
  }

  function ensureComfortableHeight() {
    const consoleView = el('console-view');
    if (!consoleView || expanded) return;
    const curH = consoleView.getBoundingClientRect().height || 0;
    if (curH < 320 && JA.state) {
      JA.state.consoleHeight = Math.max(360, Number(JA.state.consoleHeight) || 360);
      consoleView.style.flex = '';
      consoleView.style.height = JA.state.consoleHeight + 'px';
    }
  }

  function launch(opts) {
    lastLaunch = opts;
    liveOutLines = [];
    liveErrLines = [];
    stop(true);

    if (window.innerWidth <= 900 && JA.toggleExplorer) JA.toggleExplorer(false);
    if (JA.switchMobileView) JA.switchMobileView('playground');
    if (JA.state.workspaceMode === 'course' && JA.setWorkspaceMode) JA.setWorkspaceMode('split');
    if (JA.switchConsoleTab) JA.switchConsoleTab('gui');
    ensureComfortableHeight();

    const stage = el('java-gui-stage');
    if (!stage) return;
    stage.innerHTML = '';

    const token = generateRunToken();
    activeRunToken = token;
    const sandboxUrl = buildSandboxUrl(opts, token);
    try {
      activeSandboxOrigin = new URL(sandboxUrl, location.href).origin;
    } catch (_e) {
      activeSandboxOrigin = '';
    }

    const iframe = document.createElement('iframe');
    iframe.className = 'jgui-frame';
    iframe.title = 'Exécution Java Swing WebAssembly (' + (opts.mainClass || 'Main') + ')';
    // CheerpJ 5.1 nécessite IndexedDB (allow-same-origin) ; l'isolation DOM/localStorage
    // est assurée par une origine sandbox séparée (localhost<->127.0.0.1 en local, GUI_SANDBOX_ORIGIN en prod).
    iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-modals allow-popups');
    iframe.src = sandboxUrl;
    stage.appendChild(iframe);
    activeIframe = iframe;

    const stopBtn = el('btn-gui-stop');
    if (stopBtn) stopBtn.disabled = false;
    setStatus('Démarrage WASM…', 'loading');

    const outArea = el('output-area');
    if (outArea) {
      let hintHtml =
        '<div class="output-hint">Exécution GUI WebAssembly en cours (<code>' +
        JA.escapeHtml(opts.mainClass || 'Main') + '</code> · JAR ' + Math.max(1, Math.round((opts.jarSize || 0) / 1024)) +
        ' Ko compilé en ' + Math.round(opts.compileTimeMs || 0) + ' ms). Les sorties <code>System.out</code> apparaîtront ici.</div>';
      if (opts.usesStdin) {
        hintHtml +=
          '<div class="output-hint is-warn" style="margin-top:8px">' +
            '<strong>Note :</strong> <code>Scanner(System.in)</code> n’est pas relié au clavier console en mode fenêtre WebAssembly et peut bloquer le démarrage. ' +
            'Préférez <code>JOptionPane.showInputDialog(...)</code> ou un <code>JTextField</code> pour demander une saisie utilisateur.' +
          '</div>';
      }
      outArea.innerHTML = hintHtml;
    }

    if (JA.track) JA.track('java.gui_wasm', 'launch', { ok: true, ms: Math.round(opts.compileTimeMs || 0), meta: opts.mainClass || '' });
  }

  window.addEventListener('message', function (ev) {
    if (!activeIframe || ev.source !== activeIframe.contentWindow) return;
    if (activeSandboxOrigin && activeSandboxOrigin !== 'null' && ev.origin !== activeSandboxOrigin) return;
    const d = ev && ev.data;
    if (!d || d.source !== 'java-gui-wasm') return;
    if (!activeRunToken || d.token !== activeRunToken) return;

    if (d.type === 'status') {
      setStatus(d.title || 'Chargement…', 'loading');
    } else if (d.type === 'running') {
      setStatus((d.mainClass || 'Swing') + ' · WASM', 'ok');
    } else if (d.type === 'ready') {
      setStatus((d.mainClass || 'Swing') + ' · Actif', 'ok');
    } else if (d.type === 'stdout') {
      appendConsoleLog('stdout', d.text);
    } else if (d.type === 'stderr') {
      appendConsoleLog('stderr', d.text);
    } else if (d.type === 'rerun') {
      if (JA.runCode) JA.runCode();
    } else if (d.type === 'exit') {
      setStatus('Terminé (' + d.exitCode + ')', d.exitCode === 0 ? '' : 'err');
    } else if (d.type === 'error') {
      setStatus('Erreur WASM', 'err');
      if (JA.track) JA.track('java.gui_wasm', 'error', { ok: false, meta: String(d.message || '').slice(0, 100) });
    }
  });

  function initGuiRunner() {
    renderEmptyState();
    const stopBtn = el('btn-gui-stop');
    const rerunBtn = el('btn-gui-rerun');
    const expBtn = el('btn-gui-expand');
    if (stopBtn) stopBtn.addEventListener('click', function () { stop(false); });
    if (rerunBtn) rerunBtn.addEventListener('click', function () { if (JA.runCode) JA.runCode(); });
    if (expBtn) expBtn.addEventListener('click', function () { setExpanded(!expanded); });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && expanded) setExpanded(false);
    });

    if (!themeObserver && typeof MutationObserver !== 'undefined') {
      themeObserver = new MutationObserver(function () {
        syncThemeToIframe();
      });
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme']
      });
    }
  }

  JA.guiRunner = {
    init: initGuiRunner,
    prepareCompile: prepareCompile,
    launch: launch,
    stop: stop,
    setExpanded: setExpanded,
    isExpanded: function () { return expanded; },
    isRunning: function () { return Boolean(activeIframe); },
    getLastLaunch: function () { return lastLaunch; }
  };
})(window.JA = window.JA || {});
