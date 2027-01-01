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
  const STORAGE_MODEL_MODE = 'java-academy:groq-model-mode:v1';
  let storageChatKey = 'java-academy:ai-chat:v1';
  let aiConfig = {
    subject: 'java-academy',
    defaultTitle: 'Java Academy',
    getLessonLabel: null,
    getTopicMeta: null,
    courseSelector: '#course-pane',
    outputSelector: '#output-area'
  };
  const DEFAULT_MODEL = 'openai/gpt-oss-120b';
  const PREFERRED_MANUAL_MODELS = [
    'openai/gpt-oss-120b',
    'qwen/qwen3.8-27b',
    'openai/gpt-oss-20b',
    'llama-3.3-70b-versatile',
    'qwen/qwen3-32b'
  ];
  const SLASH_COMMANDS = [
    { command: '/visualize', hint: 'Générer un schéma interactif' }
  ];
  const CLIENT_ASK_TIMEOUT_MS = 35000;

  const SEND_ICON_SVG = '<svg class="icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg>';
  const STOP_ICON_SVG = '<svg class="icon" viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2"/></svg>';

  const $ = JA.$;
  const esc = JA.escapeHtml;

  let els = null;
  let activeContext = '';
  let quickSelection = '';
  let quickHasAnswered = false;
  function loadChatHistory() {
    try {
      const raw = JA.auth && JA.auth.readScoped
        ? JA.auth.readScoped(sessionStorage, storageChatKey)
        : sessionStorage.getItem(storageChatKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(function (m) { return m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string'; })
        .slice(-60)
        .map(function (m) {
          const item = { role: m.role, text: m.text };
          if (m.quote) item.quote = String(m.quote);
          if (m.error) item.error = true;
          return item;
        });
    } catch (_e) {
      return [];
    }
  }

  function saveChatHistory() {
    try {
      if (!chatHistory.length) {
        if (JA.auth && JA.auth.removeScoped) JA.auth.removeScoped(sessionStorage, storageChatKey);
        else sessionStorage.removeItem(storageChatKey);
        return;
      }
      const clean = chatHistory
        .filter(function (m) { return m && !m.streaming && typeof m.text === 'string'; })
        .slice(-60);
      if (JA.auth && JA.auth.writeScoped) JA.auth.writeScoped(sessionStorage, storageChatKey, JSON.stringify(clean));
      else sessionStorage.setItem(storageChatKey, JSON.stringify(clean));
    } catch (_e) { /* quota or storage unavailable */ }
  }

  let chatHistory = loadChatHistory();
  let availableModels = [];
  let lastRoutedModel = DEFAULT_MODEL;
  let lastRoutedIntent = '';
  let slashMatches = [];
  let slashSelected = 0;
  let isOpen = false;
  let isFloating = true;
  let isZoomed = false;
  let isBusy = false;
  let activeRequest = null;
  let diagramModalEl = null;

  function compactDiagramHistory(text) {
    return String(text || '').replace(/```(diagram(?:-json)?|schema|json)?[ \t]*\n([\s\S]*?)```/gi, function (match, lang, body) {
      const tag = String(lang || '').toLowerCase();
      const trimmed = String(body || '').trim();
      const isDiagramTag = tag === 'diagram' || tag === 'diagram-json' || tag === 'schema';
      if (!isDiagramTag && !(/"(?:nodes|participants|classes|stack|heap|states|boxes)"\s*:/.test(trimmed) && trimmed.startsWith('{'))) return match;
      let title = '';
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed.title === 'string' && parsed.title.trim()) title = parsed.title.trim();
      } catch (_e) { /* ignore */ }
      return title ? ('[Schéma affiché : ' + title + ']') : '[Schéma affiché]';
    }).trim();
  }

  function setBusyState(busy) {
    isBusy = Boolean(busy);
    if (!els || !els.sendBtn) return;
    els.sendBtn.disabled = false;
    els.sendBtn.classList.toggle('is-stop', isBusy);
    els.sendBtn.type = isBusy ? 'button' : 'submit';
    els.sendBtn.innerHTML = isBusy ? STOP_ICON_SVG : SEND_ICON_SVG;
    els.sendBtn.title = isBusy ? 'Arrêter la génération' : 'Envoyer';
    els.sendBtn.setAttribute('aria-label', isBusy ? 'Arrêter la génération' : 'Envoyer la question');
  }

  function abortActiveRequest(reason) {
    if (!activeRequest) {
      if (isBusy) setBusyState(false);
      return false;
    }
    const req = activeRequest;
    req.abortReason = reason || 'user';
    clearTimeout(req.timer);
    activeRequest = null;
    try { req.controller.abort(); } catch (_e) { /* ignored */ }
    setBusyState(false);
    return true;
  }

  function isMobile() {
    return window.matchMedia('(max-width: 1024px)').matches;
  }

  function isCourseOnlyMode() {
    return JA.state && JA.state.workspaceMode === 'course' && !isMobile();
  }

  function getSavedKey() {
    try {
      const val = JA.auth && JA.auth.readScoped ? JA.auth.readScoped(localStorage, STORAGE_KEY) : localStorage.getItem(STORAGE_KEY);
      return val || '';
    } catch (_e) { return ''; }
  }

  function saveKey(key) {
    try {
      if (key) {
        if (JA.auth && JA.auth.writeScoped) JA.auth.writeScoped(localStorage, STORAGE_KEY, key);
        else localStorage.setItem(STORAGE_KEY, key);
      } else {
        if (JA.auth && JA.auth.removeScoped) JA.auth.removeScoped(localStorage, STORAGE_KEY);
        else localStorage.removeItem(STORAGE_KEY);
      }
    } catch (_e) { /* stockage indisponible */ }
  }

  function getSavedModel() {
    try {
      const val = JA.auth && JA.auth.readScoped ? JA.auth.readScoped(localStorage, STORAGE_MODEL) : localStorage.getItem(STORAGE_MODEL);
      return val || DEFAULT_MODEL;
    } catch (_e) { return DEFAULT_MODEL; }
  }

  function saveModel(model) {
    try {
      if (JA.auth && JA.auth.writeScoped) JA.auth.writeScoped(localStorage, STORAGE_MODEL, model || DEFAULT_MODEL);
      else localStorage.setItem(STORAGE_MODEL, model || DEFAULT_MODEL);
    } catch (_e) { /* ignoré */ }
  }

  function getSavedModelMode() {
    try {
      const val = JA.auth && JA.auth.readScoped ? JA.auth.readScoped(localStorage, STORAGE_MODEL_MODE) : localStorage.getItem(STORAGE_MODEL_MODE);
      return val === 'manual' ? 'manual' : 'auto';
    } catch (_e) {
      return 'auto';
    }
  }

  function saveModelMode(mode) {
    try {
      const val = mode === 'manual' ? 'manual' : 'auto';
      if (JA.auth && JA.auth.writeScoped) JA.auth.writeScoped(localStorage, STORAGE_MODEL_MODE, val);
      else localStorage.setItem(STORAGE_MODEL_MODE, val);
    } catch (_e) { /* ignoré */ }
  }

  window.addEventListener('academy:auth-change', function () {
    chatHistory = loadChatHistory();
    if (els && els.keyInput) els.keyInput.value = getSavedKey();
    syncModelModeUI();
    updateKeyStatus();
    renderHistory();
  });

  function syncModelModeUI() {
    if (!els) return;
    const isAuto = getSavedModelMode() !== 'manual';
    if (els.modelModeToggle) els.modelModeToggle.checked = isAuto;
    if (els.modelModeText) els.modelModeText.textContent = isAuto ? 'Auto' : 'Manuel';
    if (els.manualModelField) els.manualModelField.hidden = isAuto;
    if (els.modelSelect) els.modelSelect.disabled = isAuto;
    if (els.autoModelBadge) {
      els.autoModelBadge.hidden = !isAuto;
      const tierLabel = lastRoutedIntent ? (' (' + lastRoutedIntent + ')') : '';
      els.autoModelBadge.textContent = 'Auto' + tierLabel + ' · ' + (lastRoutedModel || DEFAULT_MODEL);
    }
  }

  function pickStrongDefaultModel(models) {
    for (let i = 0; i < PREFERRED_MANUAL_MODELS.length; i++) {
      if (models.indexOf(PREFERRED_MANUAL_MODELS[i]) !== -1) return PREFERRED_MANUAL_MODELS[i];
    }
    const nonSmall = models.find(function (m) { return !/(?:^|[-/])(?:7b|8b)\b/i.test(m); });
    return nonSmall || models[0] || DEFAULT_MODEL;
  }

  /* ----------------------- Slash command autocomplete ---------------------- */
  function hideSlashMenu() {
    slashMatches = [];
    slashSelected = 0;
    if (els && els.slashMenu) {
      els.slashMenu.hidden = true;
      els.slashMenu.innerHTML = '';
    }
  }

  function renderSlashMenu() {
    if (!els || !els.slashMenu) return;
    if (!slashMatches.length) {
      hideSlashMenu();
      return;
    }
    els.slashMenu.innerHTML = slashMatches.map(function (item, idx) {
      const active = idx === slashSelected;
      return (
        '<button type="button" class="ai-slash-item' + (active ? ' is-active' : '') + '"' +
          ' role="option" aria-selected="' + String(active) + '" data-slash-idx="' + idx + '">' +
          '<span class="ai-slash-cmd">' + esc(item.command) + '</span>' +
          '<span class="ai-slash-hint">' + esc(item.hint) + '</span>' +
        '</button>'
      );
    }).join('');
    els.slashMenu.hidden = false;
  }

  function updateSlashAutocomplete() {
    if (!els || !els.input || !els.slashMenu) return;
    const val = String(els.input.value || '');
    if (val.charAt(0) !== '/' || /\s/.test(val)) {
      hideSlashMenu();
      return;
    }
    const query = val.toLowerCase();
    slashMatches = SLASH_COMMANDS.filter(function (c) {
      return c.command.toLowerCase().startsWith(query);
    });
    if (!slashMatches.length) {
      hideSlashMenu();
      return;
    }
    if (slashSelected >= slashMatches.length) slashSelected = 0;
    renderSlashMenu();
  }

  function acceptSlashCommand(idx) {
    const item = slashMatches[idx != null ? idx : slashSelected];
    if (!item || !els || !els.input) return false;
    els.input.value = item.command + ' ';
    hideSlashMenu();
    els.input.focus();
    try {
      const len = els.input.value.length;
      els.input.setSelectionRange(len, len);
    } catch (_e) { /* ignored */ }
    return true;
  }

  function dismissPopovers() {
    let closedAny = false;
    if (els && els.slashMenu && !els.slashMenu.hidden) {
      hideSlashMenu();
      closedAny = true;
    }
    if (els && els.menuPopover && !els.menuPopover.hidden) {
      els.menuPopover.hidden = true;
      if (els.btnMenu) els.btnMenu.setAttribute('aria-expanded', 'false');
      closedAny = true;
    }
    if (els && els.keyDrawer && !els.keyDrawer.hidden) {
      els.keyDrawer.hidden = true;
      closedAny = true;
    }
    if (diagramModalEl && !diagramModalEl.hidden) {
      closeDiagramZoom();
      closedAny = true;
    }
    return closedAny;
  }

  function currentLessonLabel() {
    if (typeof aiConfig.getLessonLabel === 'function') {
      const custom = aiConfig.getLessonLabel();
      if (custom) return custom;
    }
    const ch = JA.currentChapter && JA.currentChapter();
    const topic = JA.currentTopic && JA.currentTopic();
    if (ch && topic) return 'CH' + ch.number + ' · ' + ch.title + ' — ' + topic.title;
    if (ch) return 'CH' + ch.number + ' · ' + ch.title;
    return aiConfig.defaultTitle || 'Java Academy';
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
    if (typeof aiConfig.getTopicMeta === 'function') {
      const meta = aiConfig.getTopicMeta();
      if (meta) {
        els.topicMeta.textContent = meta;
        els.topicMeta.title = currentLessonLabel();
        return;
      }
    }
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

  function renderMarkdown(md, opts) {
    if (JA.md && typeof JA.md.render === 'function') {
      return JA.md.render(String(md || ''), opts || {});
    }
    return '<p>' + esc(String(md || '')) + '</p>';
  }

  /* -------------- Indexation du cours & liens directs IA (#goto) ----------- */
  function slugifyHeading(str) {
    return String(str || '')
      .replace(/\$[^$]*\$/g, ' ')
      .replace(/[*_`]/g, '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64);
  }

  function normTokens(str) {
    const stop = {
      le: 1, la: 1, les: 1, un: 1, une: 1, des: 1, de: 1, du: 1, au: 1, aux: 1,
      et: 1, ou: 1, ouest: 1, est: 1, sont: 1, dans: 1, sur: 1, pour: 1, par: 1,
      avec: 1, sans: 1, que: 1, qui: 1, quoi: 1, quel: 1, quelle: 1, quels: 1,
      ce: 1, cet: 1, cette: 1, ces: 1, mon: 1, ma: 1, mes: 1, se: 1, trouve: 1,
      where: 1, is: 1, are: 1, the: 1, in: 1, of: 1, to: 1, for: 1, this: 1, that: 1,
      part: 1, located: 1, show: 1, me: 1, find: 1, link: 1, snapshot: 1, capture: 1,
      extrait: 1, pdf: 1, slide: 1, diapo: 1, page: 1, cours: 1, module: 1, chapitre: 1
    };
    return String(str || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().split(/[^a-z0-9]+/)
      .filter(function (w) { return w.length >= 2 && !stop[w]; });
  }

  function buildCourseNavIndex() {
    const course = Array.isArray(JA.COURSE) ? JA.COURSE : [];
    const topics = [];
    const headings = [];
    const snapshots = [];

    course.forEach(function (ch) {
      (ch.topics || []).forEach(function (t) {
        topics.push({
          chapterId: ch.id,
          chapterNum: ch.number,
          chapterTitle: ch.title || '',
          topicId: t.id,
          topicTitle: t.title || ''
        });
        const lines = String(t.content || '').replace(/\r\n?/g, '\n').split('\n');
        let inSource = false;
        let sourceTitle = '';
        for (let i = 0; i < lines.length; i++) {
          const tr = lines[i].trim();
          const srcOpen = tr.match(/^:::\s*source(?:\s+(.*))?$/i);
          if (srcOpen) {
            inSource = true;
            sourceTitle = (srcOpen[1] || 'Extrait PDF').trim();
            continue;
          }
          if (inSource) {
            if (/^:::\s*$/.test(tr)) {
              inSource = false;
              sourceTitle = '';
              continue;
            }
            const imgM = tr.match(/^[-*]?\s*(assets\/[^\s|]+)(?:\s*\|\s*(.*))?$/);
            if (imgM) {
              snapshots.push({
                chapterId: ch.id,
                chapterNum: ch.number,
                topicId: t.id,
                topicTitle: t.title || '',
                sourceTitle: sourceTitle,
                src: imgM[1].trim(),
                caption: (imgM[2] || '').trim()
              });
            }
            continue;
          }
          const hm = tr.match(/^(#{2,3})\s+(.*)$/);
          if (hm) {
            const rawH = hm[2].replace(/\s+#+\s*$/, '').trim();
            const cleanH = rawH.replace(/[*_`]/g, '').trim();
            const slug = slugifyHeading(rawH);
            if (slug && !/^l-essentiel$/i.test(slug)) {
              headings.push({
                chapterId: ch.id,
                chapterNum: ch.number,
                topicId: t.id,
                topicTitle: t.title || '',
                heading: cleanH,
                slug: slug
              });
            }
          }
        }
      });
    });

    return { topics: topics, headings: headings, snapshots: snapshots };
  }

  function buildCourseMapForPrompt(question, selectedText) {
    if (JA.env && typeof JA.env.isFlagEnabled === 'function' && !JA.env.isFlagEnabled('aiDeepLinks')) {
      return '';
    }
    const idx = buildCourseNavIndex();
    if (!idx.topics.length) return '';

    const qTokens = normTokens(String(question || '') + ' ' + String(selectedText || '').slice(0, 200));
    const curCh = JA.currentChapter && JA.currentChapter();
    const curChId = curCh ? curCh.id : '';

    function scoreText(haystack, sameCh) {
      const h = String(haystack || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      let sc = sameCh ? 0.5 : 0;
      for (let i = 0; i < qTokens.length; i++) {
        if (h.indexOf(qTokens[i]) !== -1) sc += (qTokens[i].length >= 5 ? 3 : 2);
      }
      return sc;
    }

    const lines = [];
    lines.push('Sujets du module actif (' + (aiConfig.defaultTitle || aiConfig.subject) + ') :');
    idx.topics.forEach(function (t) {
      lines.push('- CH' + t.chapterNum + ' | #goto:topic=' + t.topicId + ' | ' + t.topicTitle.slice(0, 72));
    });

    const rankedHeadings = idx.headings
      .map(function (h) {
        return { item: h, score: scoreText(h.heading + ' ' + h.topicTitle, h.chapterId === curChId) };
      })
      .sort(function (a, b) { return b.score - a.score; })
      .slice(0, 14);

    if (rankedHeadings.length) {
      lines.push('\nSections pertinentes :');
      rankedHeadings.forEach(function (r) {
        const h = r.item;
        lines.push('- CH' + h.chapterNum + ' | #goto:topic=' + h.topicId + '&heading=' + h.slug + ' | ' + h.heading.slice(0, 76));
      });
    }

    const rankedSnaps = idx.snapshots
      .map(function (s) {
        return { item: s, score: scoreText(s.caption + ' ' + s.sourceTitle + ' ' + s.topicTitle + ' ' + s.src, s.chapterId === curChId) };
      })
      .sort(function (a, b) { return b.score - a.score; })
      .slice(0, 16);

    if (rankedSnaps.length) {
      lines.push('\nExtraits / Captures PDF officiels (cliquer ouvre la capture) :');
      rankedSnaps.forEach(function (r) {
        const s = r.item;
        lines.push('- CH' + s.chapterNum + ' | #goto:topic=' + s.topicId + '&snapshot=' + s.src + ' | ' + (s.caption || s.sourceTitle).slice(0, 84));
      });
    }

    lines.push('\nAutres modules de la plateforme : java.html (Java Avancé), coo-uml.html (COO en UML), base-de-donnees.html (Bases de Données), recherche-operationnelle.html (Recherche Opérationnelle).');
    return lines.join('\n').slice(0, 4200);
  }

  function flashJumpEl(el) {
    if (!el) return;
    el.classList.remove('is-jump-highlight');
    void el.offsetWidth;
    el.classList.add('is-jump-highlight');
    setTimeout(function () { el.classList.remove('is-jump-highlight'); }, 2200);
  }

  function scrollIntoCoursePane(el) {
    if (!el) return;
    const scroller = JA.$('#course-scroll');
    if (scroller && scroller.contains(el)) {
      const top = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 88;
      scroller.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    } else if (typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function parseGotoHash(rawHref) {
    const str = String(rawHref || '').trim();
    const idx = str.indexOf('#goto:');
    if (idx === -1) return null;
    const pagePart = str.slice(0, idx).trim();
    const queryStr = str.slice(idx + 6).replace(/&amp;/g, '&');
    const params = {};
    queryStr.split('&').forEach(function (pair) {
      const eq = pair.indexOf('=');
      if (eq === -1) return;
      const k = pair.slice(0, eq).trim().toLowerCase();
      let v = pair.slice(eq + 1).trim();
      try { v = decodeURIComponent(v); } catch (_e) { /* keep raw */ }
      if (k && v) params[k] = v;
    });
    return { page: pagePart, params: params };
  }

  function navigateJump(rawHref) {
    const parsed = parseGotoHash(rawHref);
    if (!parsed) return false;
    const curPage = (window.location.pathname.split('/').pop() || '').toLowerCase();
    if (parsed.page && parsed.page.toLowerCase() !== curPage) {
      if (JA.track) JA.track('ai.jump', 'cross-module', { meta: parsed.page + ':' + (parsed.params.topic || '') });
      window.location.href = parsed.page + '#goto:' + Object.keys(parsed.params).map(function (k) {
        return k + '=' + encodeURIComponent(parsed.params[k]);
      }).join('&');
      return true;
    }

    const p = parsed.params;
    const course = Array.isArray(JA.COURSE) ? JA.COURSE : [];
    let targetCh = null;
    let targetTopic = null;

    if (p.topic) {
      for (let i = 0; i < course.length; i++) {
        const found = (course[i].topics || []).find(function (t) { return t.id === p.topic; });
        if (found) {
          targetCh = course[i];
          targetTopic = found;
          break;
        }
      }
    }
    if (!targetTopic && p.snapshot) {
      const snapBase = p.snapshot.split('/').pop();
      for (let i = 0; i < course.length; i++) {
        const found = (course[i].topics || []).find(function (t) {
          return String(t.content || '').indexOf(p.snapshot) !== -1 || (snapBase && String(t.content || '').indexOf(snapBase) !== -1);
        });
        if (found) {
          targetCh = course[i];
          targetTopic = found;
          break;
        }
      }
    }
    if (!targetCh && p.chapter) {
      targetCh = course.find(function (c) { return c.id === p.chapter || String(c.number) === p.chapter; }) || null;
      if (targetCh && targetCh.topics && targetCh.topics.length) targetTopic = targetCh.topics[0];
    }

    if (!targetCh || !targetTopic) {
      if (JA.toast) JA.toast('Section introuvable dans ce module.');
      return false;
    }

    const kind = p.snapshot ? 'snapshot' : (p.heading ? 'heading' : 'topic');
    if (JA.track) {
      JA.track('ai.jump', kind, {
        meta: targetTopic.id + (p.snapshot ? ('|' + p.snapshot.split('/').pop()) : (p.heading ? ('#' + p.heading) : ''))
      });
    }

    if (typeof JA.navigateTo === 'function') {
      JA.navigateTo(targetCh.id, targetTopic.id, { instant: true });
    }
    if (JA.state && JA.state.revisionMode && (p.heading || p.snapshot) && typeof JA.setRevisionMode === 'function') {
      JA.setRevisionMode(false);
    }
    if ((p.heading || p.snapshot) && typeof JA.setTopicDeepExpanded === 'function') {
      JA.setTopicDeepExpanded(targetTopic.id, true);
    }

    // Clear floating zoom or mobile overlay so the student immediately sees the target
    if (isZoomed) {
      isZoomed = false;
      syncPlacement();
    }
    if (isMobile() && isOpen) {
      closePanel();
    }
    hideQuickPopup();

    setTimeout(function () {
      const sec = document.getElementById('topic-' + targetTopic.id) || document;
      if (p.snapshot) {
        const snapBase = p.snapshot.split('/').pop();
        const triggers = Array.from(sec.querySelectorAll('[data-ro-zoom-img]'));
        const matchBtn = triggers.find(function (b) {
          const v = b.getAttribute('data-ro-zoom-img') || '';
          return v === p.snapshot || (snapBase && v.endsWith('/' + snapBase));
        });
        if (matchBtn) {
          const det = matchBtn.closest('details.ro-source-block');
          if (det) det.open = true;
          const card = matchBtn.closest('.ro-slide-card') || matchBtn;
          scrollIntoCoursePane(card);
          flashJumpEl(card);
          setTimeout(function () { matchBtn.click(); }, 220);
          return;
        }
      }

      if (p.heading) {
        const want = slugifyHeading(p.heading);
        const hs = Array.from(sec.querySelectorAll('h2, h3, h4'));
        let matchH = hs.find(function (h) { return (h.getAttribute('data-heading-slug') || '') === want; });
        if (!matchH) {
          matchH = hs.find(function (h) {
            const sl = h.getAttribute('data-heading-slug') || slugifyHeading(h.textContent);
            return sl.indexOf(want) !== -1 || want.indexOf(sl) !== -1;
          });
        }
        if (matchH) {
          const det = matchH.closest('details');
          if (det) det.open = true;
          scrollIntoCoursePane(matchH);
          flashJumpEl(matchH);
          return;
        }
      }

      if (sec && sec !== document) {
        scrollIntoCoursePane(sec);
        flashJumpEl(sec);
      }
    }, 120);

    return true;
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
    if (!isBusy) saveChatHistory();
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
      return '<div class="ai-msg is-assistant ai-prose">' + renderMarkdown(msg.text, { streaming: Boolean(msg.streaming) }) + '</div>';
    }).join('');

    if (JA.RO && JA.RO.hydrateKatex) JA.RO.hydrateKatex(els.messages);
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
      const dockLabel = floatingNow ? 'Ancrer en barre latérale' : 'Détacher en fenêtre';
      els.btnDock.hidden = isMobile();
      els.btnDock.innerHTML = JA.icon(floatingNow ? 'dock' : 'popout', 14) + '<span>' + dockLabel + '</span>';
      els.btnDock.title = dockLabel;
      els.btnDock.setAttribute('aria-label', dockLabel);
    }

    if (els.btnZoom) {
      const zoomLabel = isZoomed ? 'Réduire' : 'Agrandir';
      els.btnZoom.hidden = !shouldFloat || isMobile();
      els.btnZoom.innerHTML = JA.icon(isZoomed ? 'minimize' : 'maximize', 14) + '<span>' + zoomLabel + '</span>';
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
    abortActiveRequest('close');
    closeDiagramZoom();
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
  function isStaticFallbackStatus(status) {
    return status === 404 || status === 405 || status === 501;
  }

  async function fetchDirectGroqModels(apiKey) {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: 'Bearer ' + apiKey }
    });
    const data = await res.json().catch(function () { return {}; });
    if (!res.ok) {
      throw new Error((data && data.error && data.error.message) || ('Erreur Groq (' + res.status + ')'));
    }
    const list = Array.isArray(data.data) ? data.data : [];
    return list
      .map(function (m) { return m && m.id ? String(m.id) : ''; })
      .filter(function (id) { return id && !/whisper|guard|tts|playai|orpheus/i.test(id); })
      .sort();
  }

  async function requestDirectGroq(payload, apiKey, signal) {
    const chosenModel = (els && els.modelSelect && els.modelSelect.value) || getSavedModel() || DEFAULT_MODEL;
    const subjectLabel = aiConfig.defaultTitle || 'Java Academy';
    const isRo = aiConfig.subject === 'recherche-operationnelle';
    const lesson = currentLessonLabel();
    const navContract = payload.courseMap
      ? ('\n\nLIENS DIRECTS VERS LE COURS & CAPTURES PDF :\n' +
        'Lorsque l’étudiant demande où se trouve une notion, un chapitre, un TD/examen ou une capture/extrait PDF (ou lorsqu’un renvoi direct aide), insère des liens Markdown courts en reprenant EXACTEMENT les cibles `#goto:...` listées ci-dessous :\n' +
        '- Section : `[CHx · Titre court](#goto:topic=...)`\n' +
        '- Capture PDF : `[Extrait · Diapo/Page](#goto:topic=...&snapshot=assets/...)`\n' +
        'N’invente jamais d’identifiant ni de chemin absent de la carte.\n\n[CARTE DU COURS]\n' + payload.courseMap)
      : '';
    const systemPrompt = (isRo
      ? ('Tu es un professeur rigoureux de Recherche Opérationnelle (SMI-S5, FS Tétouan)' +
        (lesson ? ' (leçon active : ' + lesson + ')' : '') +
        '. Tu maîtrises la Programmation Linéaire, la méthode graphique, la forme standard, le Simplexe en tableau (convention -Z + c^T x = 0), le Grand M, la Dualité, les écarts complémentaires, la PLNE (Branch & Bound) et la Théorie des Graphes (Dijkstra, Bellman-Ford, Kruskal). ' +
        'Vérifie systématiquement chaque calcul arithmétique, fraction, signe, ratio et contrainte étape par étape avant de conclure. ' +
        'Écris toutes les formules mathématiques en LaTeX propre avec $...$ (en ligne) et $$...$$ (centré). N’utilise jamais de tirets cadratins ni de double tiret "--", ni de dessins ASCII.')
      : ('Tu es un tuteur pédagogique concis et précis pour ' + subjectLabel +
        (lesson ? ' (leçon active : ' + lesson + ')' : '') +
        '. Réponds en français, utilise Markdown clair et des exemples courts et exacts. N’utilise pas de tirets cadratins.')) + navContract;
    const messages = [{ role: 'system', content: systemPrompt }];
    (payload.history || []).slice(-12).forEach(function (m) {
      if (m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string') {
        messages.push({ role: m.role, content: compactDiagramHistory(m.text) });
      }
    });
    const userParts = [];
    if (payload.selectedText) userParts.push('Extrait sélectionné :\n```\n' + payload.selectedText + '\n```');
    userParts.push(payload.question || 'Explique cet extrait.');
    messages.push({ role: 'user', content: userParts.join('\n\n') });

    const useStream = Boolean(payload.onDelta);
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + apiKey
      },
      signal: signal,
      body: JSON.stringify({
        model: chosenModel,
        messages: messages,
        temperature: isRo ? 0.15 : 0.3,
        max_tokens: isRo ? 2200 : 1800,
        stream: useStream
      })
    });

    if (!res.ok) {
      const errData = await res.json().catch(function () { return {}; });
      throw new Error((errData && errData.error && errData.error.message) || ('Erreur Groq (' + res.status + ')'));
    }

    lastRoutedModel = chosenModel;
    syncModelModeUI();

    if (useStream && res.body && typeof res.body.getReader === 'function') {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      let fullText = '';
      try {
        while (true) {
          const step = await reader.read();
          if (step.done) break;
          buf += decoder.decode(step.value, { stream: true });
          const lines = buf.split('\n');
          buf = lines.pop() || '';
          for (let i = 0; i < lines.length; i++) {
            const ln = lines[i].trim();
            if (!ln.startsWith('data:')) continue;
            const raw = ln.slice(5).trim();
            if (!raw || raw === '[DONE]') continue;
            try {
              const evt = JSON.parse(raw);
              const delta = evt && evt.choices && evt.choices[0] && evt.choices[0].delta && evt.choices[0].delta.content;
              if (typeof delta === 'string' && delta) {
                fullText += delta;
                payload.onDelta(fullText);
              }
            } catch (_e) { /* ignore */ }
          }
        }
      } finally {
        try { reader.cancel().catch(function () {}); } catch (_e) { /* ignored */ }
      }
      return fullText.trim() || 'Aucune réponse retournée.';
    }

    const data = await res.json().catch(function () { return {}; });
    return (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || 'Aucune réponse retournée.';
  }

  async function loadModels() {
    if (!els || !hasKey()) return;
    updateKeyStatus('Chargement des modèles Groq…');
    try {
      const apiKey = els.keyInput ? els.keyInput.value.trim() : getSavedKey();
      let models = null;
      const canTryProxy = !(JA.env && JA.env.state && JA.env.state.probed && !JA.env.state.aiProxyApi);
      if (canTryProxy) {
        const modelsUrl = JA.env && JA.env.apiUrl ? JA.env.apiUrl('/api/groq-models') : '/api/groq-models';
        const res = await fetch(modelsUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ apiKey: apiKey })
        });
        const data = await res.json().catch(function () { return {}; });
        if (res.ok && Array.isArray(data.models) && data.models.length) {
          models = data.models;
        } else if (!isStaticFallbackStatus(res.status)) {
          updateKeyStatus(data.error || 'Impossible de charger la liste des modèles.', true);
          return;
        }
      }
      if (!models) {
        if (!apiKey) {
          updateKeyStatus('Entrez votre clé API Groq gratuite pour utiliser le tuteur IA en mode public.', true);
          return;
        }
        models = await fetchDirectGroqModels(apiKey);
      }
      if (!Array.isArray(models) || !models.length) {
        updateKeyStatus('Aucun modèle Groq disponible.', true);
        return;
      }

      availableModels = models.slice();
      const preferred = getSavedModel();
      els.modelSelect.innerHTML = '';
      models.forEach(function (id) {
        const opt = document.createElement('option');
        opt.value = id;
        opt.textContent = id;
        els.modelSelect.appendChild(opt);
      });

      if (models.indexOf(preferred) !== -1) {
        els.modelSelect.value = preferred;
      } else {
        const strongDefault = pickStrongDefaultModel(models);
        els.modelSelect.value = strongDefault;
        saveModel(strongDefault);
      }
      lastRoutedModel = pickStrongDefaultModel(models);
      syncModelModeUI();
      updateKeyStatus(models.length + ' modèles disponibles.');
    } catch (err) {
      updateKeyStatus('Erreur réseau : ' + (err && err.message ? err.message : String(err)), true);
    }
  }

  async function requestAsk(payload) {
    const controller = new AbortController();
    const reqState = {
      controller: controller,
      abortReason: null,
      timer: setTimeout(function () {
        reqState.abortReason = 'timeout';
        try { controller.abort(); } catch (_e) { /* ignored */ }
      }, payload.timeoutMs || CLIENT_ASK_TIMEOUT_MS)
    };
    if (payload.trackActive) activeRequest = reqState;

    try {
      const modelMode = getSavedModelMode();
      const apiKey = els && els.keyInput ? els.keyInput.value.trim() : getSavedKey();
      const courseMap = buildCourseMapForPrompt(payload.question || '', payload.selectedText || '');
      const enrichedPayload = Object.assign({}, payload, { courseMap: courseMap });
      const canTryProxy = !(JA.env && JA.env.state && JA.env.state.probed && !JA.env.state.aiProxyApi);
      if (!canTryProxy) {
        if (!apiKey) {
          throw new Error('Mode hébergé : ajoutez votre clé API Groq gratuite (console.groq.com) dans les réglages du tuteur IA.');
        }
        return await requestDirectGroq(enrichedPayload, apiKey, controller.signal);
      }

      const askUrl = JA.env && JA.env.apiUrl ? JA.env.apiUrl('/api/ask') : '/api/ask';
      const res = await fetch(askUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          selectedText: payload.selectedText || '',
          question: payload.question || '',
          lessonTitle: currentLessonLabel(),
          subject: aiConfig.subject || 'java-academy',
          courseMap: courseMap,
          history: payload.history || [],
          stream: Boolean(payload.onDelta),
          apiKey: apiKey,
          modelMode: modelMode,
          model: els && els.modelSelect ? els.modelSelect.value : getSavedModel(),
          availableModels: availableModels
        })
      });

      if (isStaticFallbackStatus(res.status)) {
        if (!apiKey) {
          throw new Error('Mode hébergé : ajoutez votre clé API Groq gratuite (console.groq.com) dans les réglages du tuteur IA.');
        }
        return await requestDirectGroq(enrichedPayload, apiKey, controller.signal);
      }

      const contentType = String(res.headers.get('content-type') || '').toLowerCase();
      if (!res.ok) {
        const errData = await res.json().catch(function () { return {}; });
        const err = new Error(errData.error || ('Erreur (' + res.status + ')'));
        err.status = res.status;
        throw err;
      }

      if (payload.onDelta && contentType.indexOf('text/event-stream') !== -1 && res.body && typeof res.body.getReader === 'function') {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = '';
        let fullText = '';

        try {
          while (true) {
            const step = await reader.read();
            if (step.done) break;
            buf += decoder.decode(step.value, { stream: true });
            const lines = buf.split('\n');
            buf = lines.pop() || '';
            for (let i = 0; i < lines.length; i++) {
              const ln = lines[i].trim();
              if (!ln.startsWith('data:')) continue;
              const raw = ln.slice(5).trim();
              if (!raw) continue;
              let evt;
              try {
                evt = JSON.parse(raw);
              } catch (_e) {
                continue;
              }
              if (evt && evt.meta && typeof evt.meta.model === 'string') {
                lastRoutedModel = evt.meta.model;
                lastRoutedIntent = typeof evt.meta.intent === 'string' ? evt.meta.intent : '';
                syncModelModeUI();
              }
              if (evt && evt.done && typeof evt.model === 'string') {
                lastRoutedModel = evt.model;
                if (typeof evt.intent === 'string') lastRoutedIntent = evt.intent;
                syncModelModeUI();
              }
              if (evt && evt.error) {
                throw new Error(String(evt.error));
              }
              if (evt && typeof evt.replace === 'string') {
                fullText = evt.replace;
                payload.onDelta(fullText);
              } else if (evt && typeof evt.delta === 'string' && evt.delta) {
                fullText += evt.delta;
                payload.onDelta(fullText);
              }
            }
          }
        } finally {
          try { reader.cancel().catch(function () {}); } catch (_e) { /* ignored */ }
        }
        return fullText.trim() || 'Aucune réponse retournée.';
      }

      const data = await res.json().catch(function () { return {}; });
      if (data && typeof data.model === 'string' && data.model) {
        lastRoutedModel = data.model;
        if (typeof data.intent === 'string') lastRoutedIntent = data.intent;
        syncModelModeUI();
      }
      return data.answer || 'Aucune réponse retournée.';
    } catch (err) {
      if (err && err.name === 'AbortError') {
        const abortErr = new Error(
          reqState.abortReason === 'timeout'
            ? 'Délai d’attente dépassé. Réessayez.'
            : 'Réponse interrompue.'
        );
        abortErr.aborted = true;
        abortErr.abortReason = reqState.abortReason || 'user';
        throw abortErr;
      }
      throw err;
    } finally {
      clearTimeout(reqState.timer);
      if (activeRequest === reqState) activeRequest = null;
    }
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
      els.quickAnswer.innerHTML = renderMarkdown(answer, { streaming: false });
      if (JA.RO && JA.RO.hydrateKatex) JA.RO.hydrateKatex(els.quickAnswer);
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
    const extraCtx = typeof aiConfig.getExtraContext === 'function' ? String(aiConfig.getExtraContext() || '').trim() : '';
    const baseCtx = overrideContext !== undefined ? String(overrideContext || '').trim() : activeContext;
    const apiCtx = [baseCtx, extraCtx].filter(Boolean).join('\n\n---\n\n');
    const ctx = baseCtx;

    if (!isOpen) openPanel({ focusInput: false });
    if (!hasKey()) {
      if (els.keyDrawer) els.keyDrawer.hidden = false;
      if (els.keyInput) els.keyInput.focus();
      updateKeyStatus('Ajoutez votre clé Groq pour interroger le tuteur.', true);
      return;
    }

    const historyForApi = chatHistory
      .filter(function (m) { return !m.error; })
      .slice(-6)
      .map(function (m) {
        return {
          role: m.role,
          text: m.role === 'assistant' ? compactDiagramHistory(m.text) : m.text
        };
      });
    chatHistory.push({ role: 'user', text: q, quote: ctx });
    renderHistory();

    const streamingEl = document.createElement('div');
    streamingEl.className = 'ai-msg is-assistant ai-prose';
    streamingEl.innerHTML = '<p class="ai-thinking">Réflexion en cours…</p>';
    els.messages.appendChild(streamingEl);
    els.messages.scrollTop = els.messages.scrollHeight;

    setBusyState(true);

    let rafPending = false;
    let latestPartial = '';
    function flushStreamPreview() {
      rafPending = false;
      if (!latestPartial) return;
      streamingEl.innerHTML = renderMarkdown(latestPartial, { streaming: true });
      if (JA.RO && JA.RO.hydrateKatex) JA.RO.hydrateKatex(streamingEl);
      els.messages.scrollTop = els.messages.scrollHeight;
    }

    try {
      const answer = await requestAsk({
        selectedText: apiCtx,
        question: q,
        history: historyForApi,
        trackActive: true,
        onDelta: function (partial) {
          latestPartial = partial;
          if (!rafPending) {
            rafPending = true;
            if (typeof requestAnimationFrame === 'function') {
              requestAnimationFrame(flushStreamPreview);
            } else {
              flushStreamPreview();
            }
          }
        }
      });
      chatHistory.push({ role: 'assistant', text: answer, streaming: false });
      renderHistory();
    } catch (err) {
      if (err && err.aborted && err.abortReason !== 'timeout') {
        if (err.abortReason === 'user' && latestPartial.trim()) {
          chatHistory.push({ role: 'assistant', text: latestPartial.trim(), streaming: false });
        }
        renderHistory();
      } else {
        const msg = err && err.message ? err.message : String(err);
        chatHistory.push({ role: 'assistant', text: msg, error: true });
        renderHistory();
        if (err && err.status === 401 && els.keyDrawer) {
          els.keyDrawer.hidden = false;
        }
      }
    } finally {
      setBusyState(false);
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

  /* ------------------------- Zoom modal de schéma -------------------------- */
  function closeDiagramZoom() {
    if (!diagramModalEl) return;
    diagramModalEl.hidden = true;
    const body = diagramModalEl.querySelector('.diagram-modal-canvas');
    if (body) body.innerHTML = '';
  }

  function openDiagramZoom(svgHtml, titleText) {
    if (!svgHtml) return;
    if (!diagramModalEl) {
      diagramModalEl = document.createElement('div');
      diagramModalEl.className = 'diagram-modal';
      diagramModalEl.setAttribute('role', 'dialog');
      diagramModalEl.setAttribute('aria-modal', 'true');
      diagramModalEl.setAttribute('aria-label', 'Aperçu du schéma');
      diagramModalEl.innerHTML =
        '<div class="diagram-modal-card">' +
          '<div class="diagram-modal-head">' +
            '<span class="diagram-modal-title"></span>' +
            '<button class="icon-btn xs" type="button" data-diagram-modal-close aria-label="Fermer" title="Fermer (Échap)">' +
              '<svg class="icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>' +
            '</button>' +
          '</div>' +
          '<div class="diagram-modal-canvas"></div>' +
        '</div>';
      diagramModalEl.addEventListener('click', function (ev) {
        if (ev.target === diagramModalEl || ev.target.closest('[data-diagram-modal-close]')) {
          closeDiagramZoom();
        }
      });
      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape' && diagramModalEl && !diagramModalEl.hidden) {
          closeDiagramZoom();
        }
      });
      document.body.appendChild(diagramModalEl);
    }
    const titleEl = diagramModalEl.querySelector('.diagram-modal-title');
    const canvasEl = diagramModalEl.querySelector('.diagram-modal-canvas');
    if (titleEl) titleEl.textContent = titleText || 'Schéma';
    if (canvasEl) canvasEl.innerHTML = svgHtml;
    diagramModalEl.hidden = false;
  }

  /* ------------------------- Copie de code & Zoom -------------------------- */
  function handleCopyClick(event) {
    const jumpLink = event.target.closest('a[data-ai-jump]');
    if (jumpLink) {
      const href = jumpLink.getAttribute('data-ai-jump') || jumpLink.getAttribute('href') || '';
      if (href && navigateJump(href)) {
        event.preventDefault();
        return;
      }
    }

    const zoomBtn = event.target.closest('[data-diagram-zoom]');
    if (zoomBtn) {
      const dBlock = zoomBtn.closest('.diagram-block');
      const svg = dBlock ? dBlock.querySelector('svg.diagram-svg, svg.ro-svg') : null;
      const titleEl = dBlock ? dBlock.querySelector('.diagram-title') : null;
      if (svg) openDiagramZoom(svg.outerHTML, titleEl ? titleEl.textContent : 'Schéma');
      return;
    }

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
  function init(opts) {
    if (opts && typeof opts === 'object') {
      if (opts.subject) aiConfig.subject = String(opts.subject);
      if (opts.defaultTitle) aiConfig.defaultTitle = String(opts.defaultTitle);
      if (typeof opts.getLessonLabel === 'function') aiConfig.getLessonLabel = opts.getLessonLabel;
      if (typeof opts.getTopicMeta === 'function') aiConfig.getTopicMeta = opts.getTopicMeta;
      if (opts.courseSelector) aiConfig.courseSelector = String(opts.courseSelector);
      if (opts.outputSelector) aiConfig.outputSelector = String(opts.outputSelector);
      if (opts.chatStorageKey) {
        storageChatKey = String(opts.chatStorageKey);
        chatHistory = loadChatHistory();
      }
    }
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
      modelModeToggle: $('#ai-model-mode-toggle'),
      modelModeText: $('#ai-model-mode-text'),
      autoModelBadge: $('#ai-auto-model-badge'),
      manualModelField: $('#ai-manual-model-field'),
      modelSelect: $('#ai-model-select'),
      keySave: $('#ai-key-save'),
      keyStatus: $('#ai-key-status'),
      contextWrap: $('#ai-context-wrap'),
      contextText: $('#ai-context-text'),
      contextClear: $('#ai-context-clear'),
      messages: $('#ai-messages'),
      slashMenu: $('#ai-slash-menu'),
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
    syncModelModeUI();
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
    }

    // Unified click-outside (pointerdown) dismissal for AI popovers, key drawer, and slash menu
    document.addEventListener('pointerdown', function (event) {
      const target = event.target;
      if (els.menuPopover && !els.menuPopover.hidden && !els.menuPopover.contains(target) && !(els.btnMenu && els.btnMenu.contains(target))) {
        els.menuPopover.hidden = true;
        if (els.btnMenu) els.btnMenu.setAttribute('aria-expanded', 'false');
      }
      if (els.keyDrawer && !els.keyDrawer.hidden && !els.keyDrawer.contains(target) && !(els.btnKey && els.btnKey.contains(target)) && !(els.btnMenu && els.btnMenu.contains(target))) {
        els.keyDrawer.hidden = true;
      }
      if (els.slashMenu && !els.slashMenu.hidden && !els.slashMenu.contains(target) && target !== els.input) {
        hideSlashMenu();
      }
    });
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
        if (isFloating && isCourseOnlyMode() && typeof JA.setWorkspaceMode === 'function') {
          JA.setWorkspaceMode('split');
        }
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
        abortActiveRequest('clear');
        chatHistory = [];
        saveChatHistory();
        renderHistory();
      });
    }

    if (els.sendBtn) {
      els.sendBtn.addEventListener('click', function (event) {
        if (isBusy) {
          event.preventDefault();
          abortActiveRequest('user');
        }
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

    if (els.modelModeToggle) {
      els.modelModeToggle.addEventListener('change', function () {
        saveModelMode(els.modelModeToggle.checked ? 'auto' : 'manual');
        syncModelModeUI();
      });
    }

    if (els.keySave) {
      els.keySave.addEventListener('click', async function () {
        const val = els.keyInput ? els.keyInput.value.trim() : '';
        saveKey(val);
        if (els.modelModeToggle) {
          saveModelMode(els.modelModeToggle.checked ? 'auto' : 'manual');
        }
        if (els.modelSelect) saveModel(els.modelSelect.value);
        syncModelModeUI();
        updateKeyStatus();
        // Immediately collapse the key drawer and confirm visually
        if (els.keyDrawer) els.keyDrawer.hidden = true;
        if (hasKey()) {
          if (JA.toast) JA.toast('Paramètres IA enregistrés.');
          await loadModels();
        } else {
          if (JA.toast) JA.toast('Clé Groq supprimée.');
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

    if (els.slashMenu) {
      els.slashMenu.addEventListener('pointerdown', function (event) {
        const item = event.target.closest('[data-slash-idx]');
        if (!item) return;
        event.preventDefault();
        acceptSlashCommand(Number(item.getAttribute('data-slash-idx')));
      });
    }

    if (els.input) {
      els.input.addEventListener('input', updateSlashAutocomplete);
      els.input.addEventListener('keydown', function (event) {
        if (!els.slashMenu || els.slashMenu.hidden || !slashMatches.length) return;
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          slashSelected = (slashSelected + 1) % slashMatches.length;
          renderSlashMenu();
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          slashSelected = (slashSelected - 1 + slashMatches.length) % slashMatches.length;
          renderSlashMenu();
        } else if (event.key === 'Tab' || event.key === 'Enter') {
          event.preventDefault();
          acceptSlashCommand(slashSelected);
        } else if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          hideSlashMenu();
        }
      });
    }

    if (els.form) {
      els.form.addEventListener('submit', function (event) {
        event.preventDefault();
        hideSlashMenu();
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

    // Extraction propre du texte sélectionné (convertit KaTeX en LaTeX lisible au lieu du doublon MathML)
    function extractSelectionText(sel, range) {
      try {
        const frag = range.cloneContents();
        const katexNodes = frag.querySelectorAll('.katex, .ro-math[data-tex]');
        if (katexNodes.length) {
          katexNodes.forEach(function (node) {
            const ann = node.querySelector('annotation[encoding="application/x-tex"]');
            const tex = (ann && ann.textContent) || node.getAttribute('data-tex') || '';
            if (tex) {
              const isDisp = node.classList.contains('is-display') || Boolean(node.closest('.katex-display'));
              const repl = document.createTextNode(isDisp ? (' $$' + tex.trim() + '$$ ') : (' $' + tex.trim() + '$ '));
              node.replaceWith(repl);
            }
          });
          const cleaned = (frag.textContent || '').replace(/[ \t]{2,}/g, ' ').trim();
          if (cleaned) return cleaned;
        }
      } catch (_e) { /* fallback */ }
      return sel ? sel.toString().trim() : '';
    }

    // Sélection de texte dans le cours ou la console
    document.addEventListener('mouseup', function (event) {
      if (quickPopup.contains(event.target) || panel.contains(event.target)) return;

      setTimeout(function () {
        const sel = window.getSelection();
        if (!sel || sel.rangeCount === 0) return;
        const range = sel.getRangeAt(0);
        const text = extractSelectionText(sel, range);
        if (!text || text.length < 2) return;
        const container = range.commonAncestorContainer;
        const coursePane = $(aiConfig.courseSelector || '#course-pane');
        const outputArea = $(aiConfig.outputSelector || '#output-area');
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

    // Si la page est ouverte via un lien direct #goto:... (ex. renvoi inter-module de l'IA)
    if (window.location.hash && window.location.hash.indexOf('#goto:') === 0) {
      setTimeout(function () { navigateJump(window.location.hash); }, 180);
    }
    window.addEventListener('hashchange', function () {
      if (window.location.hash && window.location.hash.indexOf('#goto:') === 0) {
        navigateJump(window.location.hash);
      }
    });
  }

  JA.AI = {
    init: init,
    open: openPanel,
    close: closePanel,
    toggle: togglePanel,
    ask: askFromPanel,
    navigateJump: navigateJump,
    isOpen: function () { return isOpen; },
    isBusy: function () { return isBusy; },
    abortActive: abortActiveRequest,
    compactHistory: compactDiagramHistory,
    dismissPopovers: dismissPopovers,
    getModelMode: getSavedModelMode,
    hasQuickPopupOpen: function () { return !!(els && els.quickPopup && !els.quickPopup.hidden); },
    hideQuickPopup: hideQuickPopup,
    updateKeyStatus: updateKeyStatus,
    updateTopicMeta: updateTopicMeta,
    syncPlacement: syncPlacement,
    explainConsole: explainConsoleOutput,
    renderMessage: renderMarkdown
  };
})(window.JA = window.JA || {});
