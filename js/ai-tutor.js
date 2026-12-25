/* ==========================================================================
   Java Academy — Tuteur IA contextuel (Groq)
   - Sélection dans le cours ou la console -> bulle d'explication rapide
   - Panneau complet ancré dans le Studio (ou fenêtre flottante / agrandie)
   - Rendu Markdown natif (JA.md.render) avec coloration Java & bouton Copier
   ========================================================================== */
(function (JA) {
  'use strict';

  const STORAGE_KEY = 'java-academy:groq-key:v1';
  const STORAGE_MODEL = 'java-academy:groq-model:v1';
  const DEFAULT_MODEL = 'llama-3.3-70b-versatile';

  const $ = JA.$;
  const esc = JA.escapeHtml;

  let els = null;
  let activeContext = '';
  let quickSelection = '';
  let quickHasAnswered = false;
  let chatHistory = [];
  let isOpen = false;
  let isFloating = false;
  let isZoomed = false;
  let isBusy = false;

  function isMobile() {
    return window.matchMedia('(max-width: 1024px)').matches;
  }

  function isCourseOnlyMode() {
    return JA.state && JA.state.workspaceMode === 'course' && !isMobile();
  }

  function getSavedKey() {
    try { return localStorage.getItem(STORAGE_KEY) || ''; } catch (_e) { return ''; }
  }

  function saveKey(key) {
    try {
      if (key) localStorage.setItem(STORAGE_KEY, key);
      else localStorage.removeItem(STORAGE_KEY);
    } catch (_e) { /* stockage indisponible */ }
  }

  function getSavedModel() {
    try { return localStorage.getItem(STORAGE_MODEL) || DEFAULT_MODEL; } catch (_e) { return DEFAULT_MODEL; }
  }

  function saveModel(model) {
    try { localStorage.setItem(STORAGE_MODEL, model || DEFAULT_MODEL); } catch (_e) { /* ignoré */ }
  }

  function currentLessonLabel() {
    const ch = JA.currentChapter && JA.currentChapter();
    const topic = JA.currentTopic && JA.currentTopic();
    if (ch && topic) return 'CH' + ch.number + ' · ' + ch.title + ' — ' + topic.title;
    if (ch) return 'CH' + ch.number + ' · ' + ch.title;
    return 'Java Academy';
  }

  function hasKey() {
    const inputVal = els && els.keyInput ? els.keyInput.value.trim() : getSavedKey();
    return Boolean(inputVal || (JA.runtime && JA.runtime.hasEnvGroqKey));
  }

  function updateKeyStatus(customText, isError) {
    if (!els || !els.keyStatus) return;
    const keyVal = els.keyInput ? els.keyInput.value.trim() : '';
    const hasEnv = Boolean(JA.runtime && JA.runtime.hasEnvGroqKey);
    const configured = Boolean(keyVal || hasEnv);

    if (els.keyDot) {
      els.keyDot.classList.toggle('is-ok', configured);
      els.keyDot.title = configured
        ? (keyVal ? 'Clé Groq configurée' : 'Clé Groq serveur (GROQ_API_KEY)')
        : 'Clé Groq manquante';
    }

    els.keyStatus.classList.toggle('is-error', !!isError);
    if (customText) {
      els.keyStatus.textContent = customText;
      return;
    }
    if (keyVal) {
      els.keyStatus.textContent = 'Enregistrée';
    } else if (hasEnv) {
      els.keyStatus.textContent = 'GROQ_API_KEY actif';
    } else {
      els.keyStatus.textContent = 'Clé requise';
    }
  }

  function updateTopicMeta() {
    if (!els || !els.topicMeta) return;
    const ch = JA.currentChapter && JA.currentChapter();
    const topic = JA.currentTopic && JA.currentTopic();
    if (ch && topic) {
      els.topicMeta.textContent = 'CH' + ch.number + ' · ' + topic.title;
      els.topicMeta.title = currentLessonLabel();
    } else if (ch) {
      els.topicMeta.textContent = 'CH' + ch.number + ' · ' + ch.title;
      els.topicMeta.title = ch.title;
    } else {
      els.topicMeta.textContent = 'Cours Java S5';
    }
  }

  function renderMarkdown(md) {
    if (JA.md && typeof JA.md.render === 'function') {
      return JA.md.render(String(md || ''));
    }
    return '<p>' + esc(String(md || '')) + '</p>';
  }

  function setContext(text) {
    activeContext = String(text || '').trim();
    if (!els || !els.contextWrap || !els.contextText) return;
    if (activeContext) {
      els.contextText.textContent = activeContext;
      els.contextWrap.hidden = false;
    } else {
      els.contextText.textContent = '';
      els.contextWrap.hidden = true;
    }
  }

  function renderEmptyState() {
    return (
      '<div class="ai-empty">' +
        '<div class="ai-empty-icon">' + JA.icon('sparkles', 16) + '</div>' +
        '<p class="ai-empty-sub">Posez une question ou surlignez du texte.</p>' +
      '</div>'
    );
  }

  function renderHistory() {
    if (!els || !els.messages) return;
    if (els.panel) els.panel.classList.toggle('has-messages', chatHistory.length > 0);
    if (!chatHistory.length) {
      els.messages.innerHTML = renderEmptyState();
      return;
    }

    els.messages.innerHTML = chatHistory.map(function (msg) {
      if (msg.role === 'user') {
        const quoteHtml = msg.quote
          ? '<blockquote class="ai-msg-quote">' + esc(msg.quote.slice(0, 280)) + (msg.quote.length > 280 ? '…' : '') + '</blockquote>'
          : '';
        return '<div class="ai-msg is-user">' + quoteHtml + '<div class="ai-msg-text">' + esc(msg.text) + '</div></div>';
      }
      if (msg.error) {
        return '<div class="ai-msg is-assistant is-error"><p>' + esc(msg.text) + '</p></div>';
      }
      return '<div class="ai-msg is-assistant ai-prose">' + renderMarkdown(msg.text) + '</div>';
    }).join('');

    els.messages.scrollTop = els.messages.scrollHeight;
  }

  function syncPlacement() {
    if (!els || !els.panel) return;
    const playgroundPane = $('#playground-pane');
    const shouldFloat = isFloating || isMobile() || isCourseOnlyMode() || !playgroundPane;

    if (shouldFloat) {
      if (els.panel.parentElement !== document.body) {
        document.body.appendChild(els.panel);
      }
      els.panel.classList.add('is-floating');
      els.panel.classList.remove('is-docked');
    } else {
      if (els.panel.parentElement !== playgroundPane) {
        playgroundPane.appendChild(els.panel);
      }
      els.panel.classList.add('is-docked');
      els.panel.classList.remove('is-floating');
    }

    els.panel.classList.toggle('is-zoomed', isZoomed && shouldFloat);

    if (els.btnDock) {
      const floatingNow = shouldFloat;
      els.btnDock.hidden = isMobile() || isCourseOnlyMode();
      els.btnDock.innerHTML = JA.icon(floatingNow ? 'dock' : 'popout', 14);
      els.btnDock.title = floatingNow ? 'Ancrer dans le Studio' : 'Détacher en fenêtre flottante';
      els.btnDock.setAttribute('aria-label', els.btnDock.title);
    }

    if (els.btnZoom) {
      els.btnZoom.hidden = !shouldFloat || isMobile();
      els.btnZoom.innerHTML = JA.icon(isZoomed ? 'minimize' : 'maximize', 14);
      els.btnZoom.title = isZoomed ? 'Réduire la fenêtre' : 'Agrandir la fenêtre';
      els.btnZoom.setAttribute('aria-label', els.btnZoom.title);
    }
  }

  function openPanel(opts) {
    if (!els || !els.panel) return;
    opts = opts || {};
    hideQuickPopup();
    isOpen = true;
    els.panel.hidden = false;
    syncPlacement();
    updateTopicMeta();
    updateKeyStatus();
    renderHistory();

    if (els.toggleBtn) {
      els.toggleBtn.classList.add('active');
      els.toggleBtn.setAttribute('aria-expanded', 'true');
    }

    if (!hasKey() && els.keyDrawer) {
      els.keyDrawer.hidden = false;
      if (opts.focusKey && els.keyInput) {
        setTimeout(function () { els.keyInput.focus(); }, 30);
      }
    } else if (opts.focusInput !== false && els.input) {
      setTimeout(function () { els.input.focus(); }, 30);
    }
  }

  function closePanel() {
    if (!els || !els.panel) return;
    isOpen = false;
    isZoomed = false;
    els.panel.hidden = true;
    els.panel.classList.remove('is-zoomed');
    if (els.toggleBtn) {
      els.toggleBtn.classList.remove('active');
      els.toggleBtn.setAttribute('aria-expanded', 'false');
    }
  }

  function togglePanel() {
    if (isOpen) closePanel();
    else openPanel();
  }

  /* ----------------------- Sélection persistante --------------------------- */
  function setPersistentHighlight(range) {
    try {
      if (typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight !== 'undefined') {
        CSS.highlights.set('ai-selection', new Highlight(range.cloneRange()));
      }
    } catch (_e) { /* API non supportée */ }
  }

  function clearPersistentHighlight() {
    try {
      if (typeof CSS !== 'undefined' && CSS.highlights) {
        CSS.highlights.delete('ai-selection');
      }
    } catch (_e) { /* API non supportée */ }
  }

  function clampQuickPopup(anchorRect) {
    if (!els || !els.quickPopup || els.quickPopup.hidden) return;
    const pad = 12;
    const rect = els.quickPopup.getBoundingClientRect();
    const w = rect.width || Math.min(370, window.innerWidth - pad * 2);
    const h = rect.height || 100;

    let left = parseFloat(els.quickPopup.style.left) || pad;
    let top = parseFloat(els.quickPopup.style.top) || pad;

    if (anchorRect) {
      left = anchorRect.left + anchorRect.width / 2 - w / 2;
      const below = anchorRect.bottom + 10;
      const above = anchorRect.top - h - 10;
      top = below + h <= window.innerHeight - pad ? below : Math.max(pad, above);
    }

    left = JA.clamp(left, pad, window.innerWidth - w - pad);
    top = JA.clamp(top, pad, window.innerHeight - h - pad);

    els.quickPopup.style.left = Math.round(left) + 'px';
    els.quickPopup.style.top = Math.round(top) + 'px';
  }

  function hideQuickPopup() {
    clearPersistentHighlight();
    if (!els || !els.quickPopup) return;
    els.quickPopup.hidden = true;
    if (els.quickAnswerWrap) els.quickAnswerWrap.hidden = true;
    if (els.quickInput) els.quickInput.value = '';
    quickSelection = '';
    quickHasAnswered = false;
  }

  function openFullFromQuick() {
    if (quickSelection) setContext(quickSelection);
    openPanel({ focusInput: true });
  }

  /* ------------------------------ Appels API ------------------------------- */
  async function loadModels() {
    if (!els || !hasKey()) return;
    updateKeyStatus('Chargement des modèles Groq…');
    try {
      const res = await fetch('/api/groq-models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: els.keyInput ? els.keyInput.value.trim() : '' })
      });
      const data = await res.json().catch(function () { return {}; });
      if (!res.ok || !Array.isArray(data.models) || !data.models.length) {
        updateKeyStatus(data.error || 'Impossible de charger la liste des modèles.', true);
        return;
      }

      const preferred = getSavedModel();
      els.modelSelect.innerHTML = '';
      data.models.forEach(function (id) {
        const opt = document.createElement('option');
        opt.value = id;
        opt.textContent = id;
        els.modelSelect.appendChild(opt);
      });

      if (data.models.indexOf(preferred) !== -1) {
        els.modelSelect.value = preferred;
      } else {
        els.modelSelect.value = data.models[0];
        saveModel(data.models[0]);
      }
      updateKeyStatus(data.models.length + ' modèles disponibles.');
    } catch (err) {
      updateKeyStatus('Erreur réseau : ' + (err && err.message ? err.message : String(err)), true);
    }
  }

  async function requestAsk(payload) {
    const res = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        selectedText: payload.selectedText || '',
        question: payload.question || '',
        lessonTitle: currentLessonLabel(),
        history: payload.history || [],
        apiKey: els && els.keyInput ? els.keyInput.value.trim() : getSavedKey(),
        model: els && els.modelSelect ? els.modelSelect.value : getSavedModel()
      })
    });
    const data = await res.json().catch(function () { return {}; });
    if (!res.ok) {
      const err = new Error(data.error || ('Erreur (' + res.status + ')'));
      err.status = res.status;
      throw err;
    }
    return data.answer || 'Aucune réponse retournée.';
  }

  async function askFromQuick(questionText) {
    const q = String(questionText || '').trim() || 'Explique ce passage clairement et brièvement.';
    if (!hasKey()) {
      setContext(quickSelection);
      openPanel({ focusKey: true });
      return;
    }

    const selectionSnapshot = quickSelection;
    els.quickSend.disabled = true;
    els.quickAnswerWrap.hidden = false;
    els.quickAnswer.innerHTML = '<p class="ai-thinking">Réflexion en cours…</p>';
    quickHasAnswered = true;
    clampQuickPopup();

    try {
      const answer = await requestAsk({
        selectedText: selectionSnapshot,
        question: q,
        history: []
      });
      els.quickAnswer.innerHTML = renderMarkdown(answer);
      clampQuickPopup();

      chatHistory.push({ role: 'user', text: q, quote: selectionSnapshot });
      chatHistory.push({ role: 'assistant', text: answer });
      setContext(selectionSnapshot);
    } catch (err) {
      els.quickAnswer.innerHTML = '<p class="ai-error-text">' + esc(err && err.message ? err.message : String(err)) + '</p>';
      clampQuickPopup();
      if (err && err.status === 401 && els.keyDrawer) {
        els.keyDrawer.hidden = false;
      }
    } finally {
      els.quickSend.disabled = false;
    }
  }

  async function askFromPanel(questionText, overrideContext) {
    if (isBusy) return;
    const q = String(questionText || '').trim() || 'Explique ce passage clairement et brièvement.';
    const ctx = overrideContext !== undefined ? String(overrideContext || '').trim() : activeContext;

    if (!isOpen) openPanel({ focusInput: false });
    if (!hasKey()) {
      if (els.keyDrawer) els.keyDrawer.hidden = false;
      if (els.keyInput) els.keyInput.focus();
      updateKeyStatus('Ajoutez votre clé Groq pour interroger le tuteur.', true);
      return;
    }

    const historyForApi = chatHistory.filter(function (m) { return !m.error; }).slice(-6);
    chatHistory.push({ role: 'user', text: q, quote: ctx });
    renderHistory();

    const loadingEl = document.createElement('div');
    loadingEl.className = 'ai-msg is-assistant';
    loadingEl.innerHTML = '<p class="ai-thinking">Réflexion en cours…</p>';
    els.messages.appendChild(loadingEl);
    els.messages.scrollTop = els.messages.scrollHeight;

    isBusy = true;
    els.sendBtn.disabled = true;

    try {
      const answer = await requestAsk({
        selectedText: ctx,
        question: q,
        history: historyForApi
      });
      chatHistory.push({ role: 'assistant', text: answer });
      renderHistory();
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      chatHistory.push({ role: 'assistant', text: msg, error: true });
      renderHistory();
      if (err && err.status === 401 && els.keyDrawer) {
        els.keyDrawer.hidden = false;
      }
    } finally {
      isBusy = false;
      els.sendBtn.disabled = false;
    }
  }

  function explainConsoleOutput() {
    const outputText = (JA.runtime && JA.runtime.lastOutputText ? JA.runtime.lastOutputText : '').trim();
    if (!outputText) {
      JA.toast('Exécutez d’abord un programme pour analyser la console.');
      return;
    }
    setContext(outputText.slice(0, 2000));
    openPanel({ focusInput: false });
    askFromPanel('Explique cette sortie ou erreur Java et indique comment la corriger.', outputText.slice(0, 2000));
  }

  /* ------------------------- Copie de code Markdown ------------------------ */
  function handleCopyClick(event) {
    const btn = event.target.closest('[data-copy-code]');
    if (!btn) return;
    const block = btn.closest('.code-block');
    const code = block ? block.querySelector('pre code') : null;
    if (!code) return;
    JA.copyText(code.textContent || '').then(function (ok) {
      if (!ok) return;
      const prev = btn.textContent;
      btn.textContent = 'Copié';
      setTimeout(function () { btn.textContent = prev; }, 1400);
    });
  }

  /* ------------------------------- Init ------------------------------------ */
  function init() {
    const panel = $('#ai-panel');
    const quickPopup = $('#ai-quick-popup');
    if (!panel || !quickPopup) return;

    els = {
      toggleBtn: $('#btn-ai'),
      panel: panel,
      topicMeta: $('#ai-topic-meta'),
      keyDot: $('#ai-key-dot'),
      btnMenu: $('#ai-btn-menu'),
      menuPopover: $('#ai-menu-popover'),
      btnClear: $('#ai-btn-clear'),
      btnKey: $('#ai-btn-key'),
      btnDock: $('#ai-btn-dock'),
      btnZoom: $('#ai-btn-zoom'),
      btnClose: $('#ai-btn-close'),
      keyDrawer: $('#ai-key-drawer'),
      keyInput: $('#ai-key-input'),
      modelSelect: $('#ai-model-select'),
      keySave: $('#ai-key-save'),
      keyStatus: $('#ai-key-status'),
      contextWrap: $('#ai-context-wrap'),
      contextText: $('#ai-context-text'),
      contextClear: $('#ai-context-clear'),
      messages: $('#ai-messages'),
      form: $('#ai-form'),
      input: $('#ai-input'),
      sendBtn: $('#ai-send'),

      quickPopup: quickPopup,
      quickForm: $('#ai-quick-form'),
      quickInput: $('#ai-quick-input'),
      quickSend: $('#ai-quick-send'),
      quickAnswerWrap: $('#ai-quick-answer-wrap'),
      quickAnswer: $('#ai-quick-answer'),
      quickExpand: $('#ai-quick-expand')
    };

    const savedKey = getSavedKey();
    const savedModel = getSavedModel();
    if (els.keyInput) els.keyInput.value = savedKey;
    if (els.modelSelect) els.modelSelect.value = savedModel;
    if (els.btnMenu && els.menuPopover) {
      const setMenuOpen = function (open) {
        els.menuPopover.hidden = !open;
        els.btnMenu.setAttribute('aria-expanded', String(open));
      };
      els.btnMenu.addEventListener('click', function (event) {
        event.stopPropagation();
        setMenuOpen(els.menuPopover.hidden);
      });
      els.menuPopover.addEventListener('click', function () {
        setMenuOpen(false);
      });
      document.addEventListener('click', function (event) {
        if (!els.menuPopover.hidden && !els.menuPopover.contains(event.target) && event.target !== els.btnMenu) {
          setMenuOpen(false);
        }
      });
    }
    updateKeyStatus();
    updateTopicMeta();
    renderHistory();

    if (els.toggleBtn) {
      els.toggleBtn.addEventListener('click', togglePanel);
    }

    if (els.btnClose) {
      els.btnClose.addEventListener('click', closePanel);
    }

    if (els.btnDock) {
      els.btnDock.addEventListener('click', function () {
        isFloating = !isFloating;
        if (!isFloating) isZoomed = false;
        syncPlacement();
      });
    }

    if (els.btnZoom) {
      els.btnZoom.addEventListener('click', function () {
        isZoomed = !isZoomed;
        syncPlacement();
      });
    }

    if (els.btnClear) {
      els.btnClear.addEventListener('click', function () {
        chatHistory = [];
        renderHistory();
      });
    }

    if (els.btnKey) {
      els.btnKey.addEventListener('click', function () {
        const opening = els.keyDrawer.hidden;
        els.keyDrawer.hidden = !opening;
        updateKeyStatus();
        if (opening && hasKey()) loadModels();
      });
    }

    if (els.keySave) {
      els.keySave.addEventListener('click', async function () {
        const val = els.keyInput.value.trim();
        saveKey(val);
        saveModel(els.modelSelect.value);
        updateKeyStatus();
        if (hasKey()) {
          await loadModels();
        } else {
          JA.toast('Clé Groq supprimée.');
        }
      });
    }

    if (els.modelSelect) {
      els.modelSelect.addEventListener('change', function () {
        saveModel(els.modelSelect.value);
      });
    }

    if (els.contextClear) {
      els.contextClear.addEventListener('click', function () {
        setContext('');
      });
    }

    panel.addEventListener('click', handleCopyClick);
    quickPopup.addEventListener('click', handleCopyClick);

    JA.$$('[data-ai-prompt], [data-ai-action]', panel).forEach(function (chip) {
      chip.addEventListener('click', function () {
        const action = chip.getAttribute('data-ai-action');
        if (action === 'console') {
          explainConsoleOutput();
          return;
        }
        const prompt = chip.getAttribute('data-ai-prompt');
        if (prompt) askFromPanel(prompt);
      });
    });

    if (els.form) {
      els.form.addEventListener('submit', function (event) {
        event.preventDefault();
        const q = els.input.value.trim();
        if (!q && !activeContext) return;
        els.input.value = '';
        askFromPanel(q || 'Explique ce passage clairement et brièvement.');
      });
    }

    // Quick popup events
    if (els.quickForm) {
      els.quickForm.addEventListener('submit', function (event) {
        event.preventDefault();
        askFromQuick(els.quickInput.value);
      });
    }

    if (els.quickExpand) {
      els.quickExpand.addEventListener('click', openFullFromQuick);
    }

    if (els.quickInput) {
      els.quickInput.addEventListener('focus', function () {
        if (quickHasAnswered) openFullFromQuick();
      });
    }

    // Sélection de texte dans le cours ou la console
    document.addEventListener('mouseup', function (event) {
      if (quickPopup.contains(event.target) || panel.contains(event.target)) return;

      setTimeout(function () {
        const sel = window.getSelection();
        const text = sel ? sel.toString().trim() : '';
        if (!text || text.length < 3 || sel.rangeCount === 0) return;

        const range = sel.getRangeAt(0);
        const container = range.commonAncestorContainer;
        const coursePane = $('#course-pane');
        const outputArea = $('#output-area');
        const inCourse = coursePane && coursePane.contains(container);
        const inOutput = outputArea && outputArea.contains(container);
        if (!inCourse && !inOutput) return;

        const rect = range.getBoundingClientRect();
        if (!rect || (rect.width === 0 && rect.height === 0)) return;

        quickSelection = text.slice(0, 2000);
        quickHasAnswered = false;
        setPersistentHighlight(range);

        els.quickAnswerWrap.hidden = true;
        els.quickInput.value = '';
        quickPopup.hidden = false;
        clampQuickPopup(rect);
      }, 15);
    });

    document.addEventListener('mousedown', function (event) {
      if (!quickPopup.hidden && !quickPopup.contains(event.target)) {
        hideQuickPopup();
      }
    });

    window.addEventListener('resize', function () {
      clampQuickPopup();
      if (isOpen) syncPlacement();
    });

    if (savedKey) {
      loadModels();
    }
  }

  JA.AI = {
    init: init,
    open: openPanel,
    close: closePanel,
    toggle: togglePanel,
    isOpen: function () { return isOpen; },
    hasQuickPopupOpen: function () { return !!(els && els.quickPopup && !els.quickPopup.hidden); },
    hideQuickPopup: hideQuickPopup,
    updateKeyStatus: updateKeyStatus,
    updateTopicMeta: updateTopicMeta,
    syncPlacement: syncPlacement,
    explainConsole: explainConsoleOutput
  };
})(window.JA = window.JA || {});
