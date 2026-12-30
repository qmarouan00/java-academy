/* ==========================================================================
   Java Academy — Interface du cours : barre latérale calme, leçons à
   divulgation progressive (L'essentiel d'abord), mode révision, progression
   et navigation entre chapitres / sujets.
   ========================================================================== */
(function (JA) {
  'use strict';

  const esc = JA.escapeHtml;
  const md = JA.md;

  function isCheckpointTopic(topic) {
    return !!topic && /-td-examen$/i.test(topic.id || '');
  }

  /* ------------------------------ Progression ------------------------------ */
  JA.updateProgressUI = function () {
    const p = JA.getProgress();
    const ratio = p.total ? (p.done / p.total) : 0;

    const fill = JA.$('#progress-bar-fill');
    if (fill) fill.style.setProperty('--progress', String(ratio));

    const brandProgress = JA.$('#brand-mark-progress');
    if (brandProgress) {
      brandProgress.style.strokeDashoffset = String(101 - (ratio * 101));
    }

    const brandMark = JA.$('#brand-mark');
    const brandLink = JA.$('#brand-link');
    if (brandMark && brandLink && !brandLink.dataset.markBound) {
      brandLink.dataset.markBound = '1';
      let drawTimer = setTimeout(function () { brandMark.classList.remove('is-drawing'); }, 1250);
      brandLink.addEventListener('mouseenter', function () {
        clearTimeout(drawTimer);
        brandMark.classList.remove('is-drawing');
        void brandMark.offsetWidth;
        brandMark.classList.add('is-drawing');
        drawTimer = setTimeout(function () { brandMark.classList.remove('is-drawing'); }, 1250);
      });
    }

    const percent = JA.$('#progress-percent');
    if (percent) percent.textContent = p.percent + '%';

    const fraction = JA.$('#progress-fraction');
    if (fraction) fraction.textContent = p.done + '/' + p.total;

    const sidebarText = JA.$('#sidebar-progress-text');
    if (sidebarText) sidebarText.textContent = p.percent + ' %';

    const stats = JA.$('#sidebar-stats');
    if (stats) stats.textContent = p.total + ' sujets · ' + JA.COURSE.length + ' modules';
  };

  function pulseProgressPill() {
    const pill = JA.$('#progress-pill');
    if (!pill) return;
    pill.classList.remove('is-pulsing');
    void pill.offsetWidth;
    pill.classList.add('is-pulsing');
    clearTimeout(JA.runtime.progressPulseTimer);
    JA.runtime.progressPulseTimer = setTimeout(function () {
      pill.classList.remove('is-pulsing');
    }, 520);
  }

  /* ------------------------------- Sidebar --------------------------------- */
  function syncSidebarFilterTabs() {
    const active = JA.state.sidebarFilter || 'all';
    JA.$$('[data-sidebar-filter]').forEach(function (btn) {
      const on = btn.dataset.sidebarFilter === active;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
    });
  }

  JA.setSidebarFilter = function (filter) {
    const valid = ['all', 'todo', 'checkpoint'].indexOf(filter) !== -1 ? filter : 'all';
    JA.state.sidebarFilter = valid;
    JA.renderSidebar();
    JA.saveSoon();
  };

  JA.renderSidebar = function () {
    const list = JA.$('#sidebar-list');
    if (!list) return;
    const st = JA.state;
    const set = new Set(st.completed);
    const filter = st.sidebarFilter || 'all';
    syncSidebarFilterTabs();

    // Calcul de progression par Élément
    const pillarTotals = {};
    JA.COURSE.forEach(function (ch) {
      const pid = ch.pillarMeta.id;
      if (!pillarTotals[pid]) pillarTotals[pid] = { done: 0, total: 0 };
      pillarTotals[pid].total += ch.topics.length;
      pillarTotals[pid].done += JA.countChapterDone(ch, set);
    });

    const openPillars = JA.runtime.openPillars || (JA.runtime.openPillars = {});
    const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
    let html = '';
    let lastPillar = null;
    let pillarIdx = 0;
    let visibleCount = 0;

    JA.COURSE.forEach(function (ch, idx) {
      const matchingTopics = ch.topics.map(function (t, ti) {
        return { topic: t, index: ti };
      }).filter(function (entry) {
        if (filter === 'todo') return !set.has(entry.topic.id);
        if (filter === 'checkpoint') return isCheckpointTopic(entry.topic);
        return true;
      });

      if (filter !== 'all' && matchingTopics.length === 0) return;

      const pillar = ch.pillarMeta;
      const pillarOpen = filter !== 'all' || !!openPillars[pillar.id];
      if (pillar.id !== lastPillar) {
        if (lastPillar !== null) html += '</div></div>';
        const pt = pillarTotals[pillar.id] || { done: 0, total: 1 };
        const roman = ROMAN[pillarIdx] || String(pillarIdx + 1);
        pillarIdx++;
        html += '<div class="pillar-group' + (pillarOpen ? ' is-open' : '') + '" data-pillar="' + esc(pillar.id) + '">';
        html += '<button type="button" class="pillar-group-head" data-toggle-pillar="' + esc(pillar.id) + '" aria-expanded="' + String(pillarOpen) + '">';
        html += '<span class="pillar-roman">' + roman + '</span>';
        html += '<span class="pillar-label">' + esc(pillar.label) + '</span>';
        html += '<span class="pillar-count' + (pt.done === pt.total && pt.total > 0 ? ' is-complete' : '') + '">' + pt.done + '/' + pt.total + '</span>';
        html += '</button>';
        html += '<div class="pillar-modules">';
        lastPillar = pillar.id;
      }

      const isActive = idx === st.chapterIndex;
      const isOpen = filter !== 'all' || (st.openChapters[ch.id] !== undefined ? !!st.openChapters[ch.id] : isActive);
      const doneCount = JA.countChapterDone(ch, set);
      const complete = JA.isChapterComplete(ch, set);

      html += '<div class="module' + (isActive ? ' is-active' : '') + (complete ? ' is-complete' : '') + (isOpen ? ' is-open' : '') + '" data-module="' + esc(ch.id) + '">';
      html += '<button type="button" class="module-row" data-open-chapter="' + esc(ch.id) + '" title="' + esc(ch.title) + '">';
      html += '<span class="module-caret">' + JA.icon(isOpen ? 'chevronDown' : 'chevronRight', 13) + '</span>';
      html += '<span class="module-num">' + JA.pad2(ch.number) + '</span>';
      html += '<span class="module-title">' + esc(ch.title) + '</span>';
      html += '<span class="module-meta">' + doneCount + '/' + ch.topics.length + '</span>';
      html += '</button>';

      html += '<div class="module-topics">';
      matchingTopics.forEach(function (entry) {
        visibleCount++;
        const t = entry.topic;
        const ti = entry.index;
        const done = set.has(t.id);
        const active = isActive && st.activeTopicId === t.id;
        const checkpoint = isCheckpointTopic(t);
        const stateInner = done
          ? JA.icon('check', 13)
          : (checkpoint ? JA.icon('target', 13) : '<span class="topic-index">' + ch.number + '.' + (ti + 1) + '</span>');

        html += '<button type="button" class="topic-link' + (active ? ' is-active' : '') + (done ? ' is-done' : '') + (checkpoint ? ' is-checkpoint' : '') + '" data-topic-link="' + esc(t.id) + '" data-topic-chapter="' + esc(ch.id) + '">';
        html += '<span class="topic-state">' + stateInner + '</span>';
        html += '<span class="topic-link-title">' + esc(t.title) + '</span>';
        html += '</button>';
      });
      html += '</div></div>';
    });

    if (lastPillar !== null) html += '</div></div>';

    if (filter !== 'all' && visibleCount === 0) {
      html = '<div class="sidebar-empty">' +
        (filter === 'todo' ? 'Tous les sujets sont terminés.' : 'Aucun bilan TD / Examen trouvé.') +
        '</div>';
    }

    list.innerHTML = html;
    JA.updateProgressUI();
  };

  /* --------------------------- Rendu d'un chapitre ------------------------- */
  function exampleCardHtml(ex) {
    const extras = Array.isArray(ex.extraFiles) ? ex.extraFiles.filter(function (f) { return f && f.name; }) : [];
    const stdinPreview = ex.stdin != null && String(ex.stdin).length ? String(ex.stdin).replace(/\n/g, ' ⏎ ') : '';
    const mainFile = ex.file || 'Main.java';
    const panelId = 'ex-code-' + ex.id;

    let html = '<div class="example-card" data-example-card="' + esc(ex.id) + '">';
    html += '<div class="example-head">';
    html += '<div class="example-title">' + JA.icon('fileCode', 14) + '<span>' + esc(ex.title || 'Exemple exécutable') + '</span></div>';
    html += '<div class="example-actions">';
    html += '<button type="button" class="example-btn example-code-toggle" data-toggle-example-code="' + esc(ex.id) + '" aria-expanded="false" aria-controls="' + esc(panelId) + '" title="Afficher ou masquer le code dans la leçon">' + JA.icon('code', 12) + '<span>Code</span></button>';
    html += '<button type="button" class="example-btn" data-load-example="' + esc(ex.id) + '" title="Charger dans le studio">Charger</button>';
    html += '<button type="button" class="example-btn example-run" data-run-example="' + esc(ex.id) + '" title="Charger et exécuter">' + JA.icon('play', 12) + '<span>Exécuter</span></button>';
    html += '</div></div>';

    if (ex.note) {
      html += '<div class="example-note">' + md.renderInline(ex.note) + '</div>';
    }

    html += '<div class="example-code-wrap" data-example-code-panel="' + esc(ex.id) + '" data-expanded="false">';
    html += '<div class="example-code-inner" id="' + esc(panelId) + '" aria-hidden="true" inert>';
    html += '<div class="example-code-body">';

    const highlightEx = function (code, filename) {
      const fn = String(filename || '').toLowerCase();
      if ((ex.lang === 'sql' || fn.endsWith('.sql')) && md.highlightSql) return md.highlightSql(code);
      if ((ex.lang === 'mongodb' || fn.endsWith('.js') || fn.endsWith('.mongodb')) && md.highlightMongo) return md.highlightMongo(code);
      if ((ex.lang === 'uml' || fn.endsWith('.uml')) && md.highlightUml) return md.highlightUml(code);
      return md.highlightJava(code);
    };

    html += '<div class="code-block"><div class="code-head"><span class="code-lang">' + esc(mainFile) + '</span>' +
      '<button type="button" class="code-copy" data-copy-code>Copier</button></div>' +
      '<pre><code>' + highlightEx(ex.code || '', mainFile) + '</code></pre></div>';

    extras.forEach(function (extra) {
      html += '<details class="inline-details"><summary>Fichier associé : ' + esc(extra.name) + '</summary><div class="details-body">' +
        '<div class="code-block"><div class="code-head"><span class="code-lang">' + esc(extra.name) + '</span>' +
        '<button type="button" class="code-copy" data-copy-code>Copier</button></div>' +
        '<pre><code>' + md.highlightJava(extra.code || '') + '</code></pre></div></div></details>';
    });

    if (stdinPreview) {
      html += '<div class="example-meta-row"><span>Entrée stdin :</span><code>' + esc(stdinPreview) + '</code></div>';
    }
    if (ex.expected != null && String(ex.expected).length) {
      html += '<details class="inline-details"><summary>Sortie attendue</summary><div class="details-body">' +
        '<pre>' + esc(ex.expected) + '</pre></div></details>';
    }

    html += '</div></div></div>';
    html += '</div>';
    return html;
  }

  function topicSectionHtml(topic, ti, ch, doneSet) {
    const done = doneSet.has(topic.id);
    const checkpoint = isCheckpointTopic(topic);
    const parts = md.splitEssential(topic.content || '');
    const isExpanded = parts.hasDeep && !JA.state.revisionMode && !!JA.state.expandedTopics[topic.id];
    const deepPanelId = 'deep-' + topic.id;

    const isActiveTopic = topic.id === JA.state.activeTopicId;
    let html = '<section class="topic-section' + (checkpoint ? ' is-checkpoint' : '') + (done ? ' is-done' : '') + (isActiveTopic ? ' is-active-topic' : '') + '" id="topic-' + esc(topic.id) + '" data-topic-id="' + esc(topic.id) + '"' + (checkpoint ? ' data-topic-kind="checkpoint"' : '') + '>';
    html += '<div class="topic-head">';
    html += '<div class="topic-head-main">';
    if (checkpoint) {
      html += '<div class="topic-checkpoint-label">' + JA.icon('target', 13) + '<span>Bilan · TD &amp; Examen</span></div>';
    }
    html += '<h2 class="topic-title"><span class="topic-num">' + ch.number + '.' + (ti + 1) + '</span><span>' + esc(topic.title) + '</span></h2>';
    html += '</div>';
    html += '<button type="button" class="topic-done-btn' + (done ? ' is-done' : '') + '" data-toggle-topic="' + esc(topic.id) + '" title="Marquer ce sujet comme terminé">' +
      (done ? (JA.icon('check', 13) + '<span>Terminé</span>') : '<span>Marquer terminé</span>') + '</button>';
    html += '</div>';

    html += '<div class="topic-body">';
    if (parts.hasDeep) {
      html += '<div class="topic-essential' + (parts.isEssentialTitled ? ' has-essential-heading' : '') + '">' + md.render(parts.essentialMd) + '</div>';

      const deepCount = parts.deepHeadings.length;
      const metaText = deepCount === 1 ? parts.deepHeadings[0] : (deepCount + ' sections');

      html += '<button type="button" class="topic-deep-toggle' + (isExpanded ? ' is-expanded' : '') + '" data-toggle-deep="' + esc(topic.id) + '" aria-expanded="' + (isExpanded ? 'true' : 'false') + '" aria-controls="' + esc(deepPanelId) + '">';
      html += '<span class="topic-deep-toggle-main">';
      html += '<span class="topic-deep-chevron">' + JA.icon('chevronDown', 14) + '</span>';
      html += '<span class="topic-deep-toggle-label">' + (isExpanded ? 'Réduire le détail' : 'Approfondir le sujet') + '</span>';
      html += '</span>';
      html += '<span class="topic-deep-toggle-meta">' + esc(metaText) + '</span>';
      html += '</button>';

      html += '<div class="topic-deep-wrap" data-deep-panel="' + esc(topic.id) + '" data-expanded="' + (isExpanded ? 'true' : 'false') + '">';
      html += '<div class="topic-deep-inner" id="' + esc(deepPanelId) + '" aria-hidden="' + (isExpanded ? 'false' : 'true') + '"' + (isExpanded ? '' : ' inert') + '>';
      html += '<div class="topic-deep-content">' + md.render(parts.deepMd) + '</div>';
      html += '</div></div>';
    } else {
      html += '<div class="topic-essential">' + md.render(topic.content || '') + '</div>';
    }
    html += '</div>';

    topic.examples.forEach(function (ex) {
      html += exampleCardHtml(ex);
    });

    // Navigation entre sujets (affichée en mode Focus : 1 sujet à la fois)
    const prevTopic = ch.topics[ti - 1];
    const nextTopic = ch.topics[ti + 1];
    html += '<nav class="topic-step-nav" aria-label="Navigation entre sujets">';
    if (prevTopic) {
      html += '<button type="button" class="topic-step-btn" data-topic-pill="' + esc(prevTopic.id) + '">' + JA.icon('arrowLeft', 14) + '<span class="topic-step-copy"><small>Sujet précédent</small><span>' + ch.number + '.' + ti + ' ' + esc(prevTopic.title) + '</span></span></button>';
    } else {
      html += '<span></span>';
    }
    if (nextTopic) {
      html += '<button type="button" class="topic-step-btn primary" data-topic-pill="' + esc(nextTopic.id) + '"><span class="topic-step-copy"><small>Sujet suivant</small><span>' + ch.number + '.' + (ti + 2) + ' ' + esc(nextTopic.title) + '</span></span>' + JA.icon('arrowRight', 14) + '</button>';
    } else {
      const nextCh = JA.COURSE[ch._index + 1];
      if (nextCh) {
        html += '<button type="button" class="topic-step-btn primary" data-goto-chapter="' + esc(nextCh.id) + '"><span class="topic-step-copy"><small>Chapitre suivant</small><span>' + esc(nextCh.title) + '</span></span>' + JA.icon('arrowRight', 14) + '</button>';
      }
    }
    html += '</nav>';

    html += '</section>';
    return html;
  }

  function focusToggleHtml() {
    const active = JA.state.focusMode !== false;
    return '<button id="btn-focus-mode" class="revision-toggle-btn' + (active ? ' is-active' : '') + '" type="button" data-focus-toggle aria-pressed="' + (active ? 'true' : 'false') + '" title="Mode focus : affiche un sujet à la fois pour réduire la surcharge visuelle">' +
      '<span class="revision-dot" aria-hidden="true"></span>' +
      '<span>' + (active ? '1 sujet à la fois' : 'Tout le chapitre') + '</span>' +
      '</button>';
  }

  function revisionToggleHtml() {
    const active = !!JA.state.revisionMode;
    return '<button id="btn-revision-mode" class="revision-toggle-btn' + (active ? ' is-active' : '') + '" type="button" data-revision-toggle aria-pressed="' + (active ? 'true' : 'false') + '" title="Mode révision : affiche uniquement L’essentiel de chaque sujet">' +
      '<span class="revision-dot" aria-hidden="true"></span>' +
      '<span>Essentiel seul</span>' +
      '</button>';
  }

  function chapterToggleHtml(allDone) {
    if (allDone) {
      return '<button id="btn-chapter-toggle" class="text-btn chapter-toggle-btn is-done" type="button" data-chapter-toggle>' + JA.icon('checkCircle', 14) + '<span>Chapitre terminé</span></button>';
    }
    return '<button id="btn-chapter-toggle" class="text-btn chapter-toggle-btn" type="button" data-chapter-toggle>' + JA.icon('circle', 14) + '<span>Marquer le chapitre</span></button>';
  }

  function onboardingStripHtml() {
    if (JA.isOnboardingDismissed() || JA.state.completed.length > 0) return '';
    return '' +
      '<aside id="onboarding-strip" class="onboarding-strip" aria-label="Comment apprendre">' +
        '<div class="onboarding-head">' +
          '<span class="onboarding-title">Comment apprendre</span>' +
          '<button id="btn-dismiss-onboarding" class="icon-btn xs" type="button" data-dismiss-onboarding aria-label="Masquer ce guide" title="Masquer">' + JA.icon('x', 13) + '</button>' +
        '</div>' +
        '<ol class="onboarding-steps">' +
          '<li class="onboarding-step"><span class="onboarding-num">1</span><span class="onboarding-copy"><strong>Lire l’essentiel</strong><span>Dépliez Approfondir pour les détails</span></span></li>' +
          '<li class="onboarding-step"><span class="onboarding-num">2</span><span class="onboarding-copy"><strong>Tester l’exemple</strong><span>Cliquez Exécuter pour lancer le code</span></span></li>' +
          '<li class="onboarding-step"><span class="onboarding-num">3</span><span class="onboarding-copy"><strong>Faire le TD / examen</strong><span>Validez vos acquis en fin de chapitre</span></span></li>' +
        '</ol>' +
      '</aside>';
  }

  function updateBreadcrumb(ch) {
    const crumb = JA.$('#breadcrumb-chapter');
    if (crumb && ch) {
      crumb.textContent = ch.number + '. ' + ch.title;
    }
    if (JA.AI && JA.AI.updateTopicMeta) {
      JA.AI.updateTopicMeta();
    }
  }

  JA.renderCourse = function () {
    const lesson = JA.$('#lesson');
    const ch = JA.currentChapter();
    if (!lesson) return;
    if (!ch) {
      lesson.innerHTML = '<header class="lesson-header"><h1 class="lesson-title">Aucun cours chargé</h1><p class="lesson-summary">Les fichiers de contenu n’ont pas été trouvés.</p></header>';
      return;
    }

    updateBreadcrumb(ch);
    lesson.classList.toggle('is-revision-mode', !!JA.state.revisionMode);
    lesson.classList.toggle('is-focus-mode', JA.state.focusMode !== false);

    const prog = JA.getProgress();
    const doneSet = prog.set;
    const doneCount = JA.countChapterDone(ch, doneSet);
    const allDone = JA.isChapterComplete(ch, doneSet);
    const pillar = ch.pillarMeta;

    if (!ch.topics.some(function (t) { return t.id === JA.state.activeTopicId; })) {
      JA.state.activeTopicId = (ch.topics[0] && ch.topics[0].id) || null;
    }

    let html = '';
    html += '<header class="lesson-header">';
    html += '<div class="lesson-header-top">';
    html += '<div class="lesson-eyebrow">';
    html += '<span>' + esc(pillar.label) + '</span>';
    html += '<span class="eyebrow-dot">·</span>';
    html += '<span>' + esc(ch.duration) + '</span>';
    html += '<span class="eyebrow-dot">·</span>';
    html += '<span id="hero-done-count" class="tabular">' + doneCount + '/' + ch.topics.length + ' terminés</span>';
    html += '</div>';
    html += '<details class="lesson-options-menu">';
    html += '<summary class="lesson-options-trigger">' + JA.icon('sliders', 13) + '<span>Affichage</span></summary>';
    html += '<div class="lesson-options-panel">';
    html += focusToggleHtml();
    html += revisionToggleHtml();
    html += chapterToggleHtml(allDone);
    html += '</div></details>';
    html += '</div>';
    html += '<h1 class="lesson-title">Chapitre ' + ch.number + ' · ' + esc(ch.title) + '</h1>';
    html += '<p class="lesson-summary">' + md.renderInline(ch.description || '') + '</p>';
    html += '</header>';

    ch.topics.forEach(function (topic, ti) {
      html += topicSectionHtml(topic, ti, ch, doneSet);
    });

    const prev = JA.COURSE[ch._index - 1];
    const next = JA.COURSE[ch._index + 1];
    html += '<nav class="chapter-footer" aria-label="Navigation entre chapitres">';
    if (prev) {
      html += '<button type="button" class="nav-btn" data-goto-chapter="' + esc(prev.id) + '">' + JA.icon('arrowLeft', 14) + '<span class="nav-btn-copy"><small>Précédent</small><span>' + esc(prev.title) + '</span></span></button>';
    } else {
      html += '<span></span>';
    }
    if (next) {
      html += '<button type="button" class="nav-btn primary' + (allDone ? ' is-ready' : '') + '" data-goto-chapter="' + esc(next.id) + '"><span class="nav-btn-copy"><small>Chapitre suivant</small><span>' + esc(next.title) + '</span></span>' + JA.icon('arrowRight', 14) + '</button>';
    } else if (JA.COURSE.length > 1) {
      html += '<button type="button" class="nav-btn primary' + (allDone ? ' is-ready' : '') + '" data-goto-chapter="' + esc(JA.COURSE[0].id) + '"><span class="nav-btn-copy"><small>Revoir depuis le début</small><span>' + esc(JA.COURSE[0].title) + '</span></span>' + JA.icon('arrowRight', 14) + '</button>';
    }
    html += '</nav>';

    lesson.innerHTML = html;
    JA.updateProgressUI();
    if (JA.updateReadProgress) JA.updateReadProgress();
  };

  /* -------------------- Divulgation progressive & Révision ----------------- */
  JA.setTopicDeepExpanded = function (topicId, expanded, opts) {
    opts = opts || {};
    const lesson = JA.$('#lesson');
    if (!lesson) return;
    const panel = lesson.querySelector('[data-deep-panel="' + topicId + '"]');
    const btn = lesson.querySelector('[data-toggle-deep="' + topicId + '"]');
    if (!panel || !btn) return;

    const open = !!expanded;
    panel.dataset.expanded = open ? 'true' : 'false';
    const inner = panel.querySelector('.topic-deep-inner');
    if (inner) {
      inner.setAttribute('aria-hidden', open ? 'false' : 'true');
      if (open) inner.removeAttribute('inert');
      else inner.setAttribute('inert', '');
    }

    btn.classList.toggle('is-expanded', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    const label = btn.querySelector('.topic-deep-toggle-label');
    if (label) label.textContent = open ? 'Réduire le détail' : 'Approfondir le sujet';

    if (opts.persist !== false && !JA.state.revisionMode) {
      if (open) JA.state.expandedTopics[topicId] = true;
      else delete JA.state.expandedTopics[topicId];
      JA.saveSoon();
    }
  };

  JA.setExampleCodeExpanded = function (exampleId, expanded) {
    const lesson = JA.$('#lesson');
    if (!lesson) return;
    const panel = lesson.querySelector('[data-example-code-panel="' + exampleId + '"]');
    const btn = lesson.querySelector('[data-toggle-example-code="' + exampleId + '"]');
    if (!panel || !btn) return;

    const open = !!expanded;
    panel.dataset.expanded = open ? 'true' : 'false';
    const inner = panel.querySelector('.example-code-inner');
    if (inner) {
      inner.setAttribute('aria-hidden', open ? 'false' : 'true');
      if (open) inner.removeAttribute('inert');
      else inner.setAttribute('inert', '');
    }
    btn.classList.toggle('is-active', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    const label = btn.querySelector('span');
    if (label) label.textContent = open ? 'Masquer' : 'Code';
  };

  JA.setRevisionMode = function (enabled, opts) {
    opts = opts || {};
    const next = !!enabled;
    JA.state.revisionMode = next;
    JA.saveState();

    const lesson = JA.$('#lesson');
    if (lesson) {
      lesson.classList.toggle('is-revision-mode', next);
      const btn = JA.$('#btn-revision-mode', lesson);
      if (btn) {
        btn.classList.toggle('is-active', next);
        btn.setAttribute('aria-pressed', next ? 'true' : 'false');
      }

      JA.$$('[data-deep-panel]', lesson).forEach(function (panel) {
        const tid = panel.dataset.deepPanel;
        const shouldOpen = !next && !!JA.state.expandedTopics[tid];
        JA.setTopicDeepExpanded(tid, shouldOpen, { persist: false });
      });

      if (next) {
        JA.$$('[data-example-code-panel]', lesson).forEach(function (panel) {
          JA.setExampleCodeExpanded(panel.dataset.exampleCodePanel, false);
        });
      }
    }

    if (!opts.silent) {
      JA.toast(next ? 'Mode révision · Essentiel seul' : 'Mode étude complet', 1900);
    }
  };

  function maybeExpandDeepForSearch(topicId, query) {
    if (!query || !topicId) return;
    const entry = JA.topicMap.get(topicId);
    if (!entry || !entry.topic) return;
    const parts = md.splitEssential(entry.topic.content || '');
    if (!parts.hasDeep) return;

    const terms = JA.normalize(query).split(/\s+/).filter(Boolean);
    if (!terms.length) return;
    const essentialHaystack = JA.normalize(entry.topic.title + ' ' + md.plain(parts.essentialMd));
    const inEssential = terms.every(function (t) { return essentialHaystack.indexOf(t) !== -1; });
    if (!inEssential) {
      JA.setTopicDeepExpanded(topicId, true, { persist: !JA.state.revisionMode });
    }
  }

  /* ----------------------------- Progression UI ---------------------------- */
  JA.refreshCompletionUI = function (justDoneTopicId) {
    const ch = JA.currentChapter();
    if (!ch) return;
    const set = new Set(JA.state.completed);
    JA.renderSidebar();

    const lesson = JA.$('#lesson');
    JA.$$('[data-toggle-topic]', lesson).forEach(function (btn) {
      const tid = btn.dataset.toggleTopic;
      const done = set.has(tid);
      btn.classList.toggle('is-done', done);
      btn.innerHTML = done ? (JA.icon('check', 13) + '<span>Terminé</span>') : '<span>Marquer terminé</span>';
      const sec = document.getElementById('topic-' + tid);
      if (sec) sec.classList.toggle('is-done', done);
      if (justDoneTopicId && tid === justDoneTopicId && done) {
        btn.classList.remove('just-completed');
        void btn.offsetWidth;
        btn.classList.add('just-completed');
        setTimeout(function () { btn.classList.remove('just-completed'); }, 480);
      }
    });
    JA.$$('[data-topic-pill]', lesson).forEach(function (item) {
      const done = set.has(item.dataset.topicPill);
      item.classList.toggle('is-done', done);
      let check = item.querySelector('.toc-check');
      if (done && !check) {
        check = document.createElement('span');
        check.className = 'toc-check';
        check.innerHTML = JA.icon('check', 13);
        item.appendChild(check);
      } else if (!done && check) {
        check.remove();
      }
    });

    const allDone = JA.isChapterComplete(ch, set);
    const oldBtn = JA.$('#btn-chapter-toggle');
    if (oldBtn) {
      const tmp = document.createElement('div');
      tmp.innerHTML = chapterToggleHtml(allDone);
      oldBtn.replaceWith(tmp.firstElementChild);
    }
    const count = JA.$('#hero-done-count');
    if (count) count.textContent = JA.countChapterDone(ch, set) + '/' + ch.topics.length + ' terminés';

    const nextBtn = lesson ? lesson.querySelector('.chapter-footer .nav-btn.primary') : null;
    if (nextBtn) nextBtn.classList.toggle('is-ready', allDone);
  };

  JA.toggleTopic = function (topicId) {
    const set = new Set(JA.state.completed);
    let nowDone;
    if (set.has(topicId)) {
      set.delete(topicId);
      nowDone = false;
    } else {
      set.add(topicId);
      nowDone = true;
      if (JA.track) JA.track('course.topic', 'complete', { meta: topicId });
    }
    JA.state.completed = Array.from(set);
    JA.saveState();
    JA.refreshCompletionUI(nowDone ? topicId : null);
    if (nowDone) pulseProgressPill();

    const ch = JA.currentChapter();
    if (nowDone && ch && JA.isChapterComplete(ch, set)) {
      JA.toast('Chapitre ' + ch.number + ' terminé');
    } else {
      JA.toast(nowDone ? 'Sujet marqué comme terminé' : 'Sujet marqué à revoir');
    }
  };

  JA.toggleChapter = function (chapterId) {
    const ch = JA.COURSE.find(function (c) { return c.id === chapterId; });
    if (!ch) return;
    const set = new Set(JA.state.completed);
    const allDone = JA.isChapterComplete(ch, set);
    ch.topics.forEach(function (t) {
      if (allDone) set.delete(t.id);
      else set.add(t.id);
    });
    JA.state.completed = Array.from(set);
    JA.saveState();
    JA.refreshCompletionUI();
    if (!allDone) pulseProgressPill();
    JA.toast(allDone ? 'Chapitre démarqué' : 'Chapitre ' + ch.number + ' terminé');
  };

  /* ------------------------- Navigation & sujets actifs -------------------- */
  JA.updateHash = function () {
    const ch = JA.currentChapter();
    if (!ch) return;
    const hash = '#/' + ch.id + (JA.state.activeTopicId ? '/' + JA.state.activeTopicId : '');
    try {
      if (location.hash !== hash) history.replaceState(null, '', hash);
    } catch (_e) { /* file:// */ }
  };

  JA.setActiveTopic = function (topicId, opts) {
    opts = opts || {};
    const ch = JA.currentChapter();
    if (!ch) return;
    if (!ch.topics.some(function (t) { return t.id === topicId; })) return;
    const changed = JA.state.activeTopicId !== topicId;
    if (changed && JA.track) JA.track('course.topic', 'view', { meta: topicId });
    JA.state.activeTopicId = topicId;

    JA.$$('[data-topic-pill]', JA.$('#lesson')).forEach(function (el) {
      el.classList.toggle('is-active', el.dataset.topicPill === topicId);
    });
    JA.$$('.topic-section', JA.$('#lesson')).forEach(function (sec) {
      sec.classList.toggle('is-active-topic', sec.dataset.topicId === topicId);
    });
    JA.$$('.topic-link', JA.$('#sidebar-list')).forEach(function (el) {
      const active = el.dataset.topicLink === topicId && el.dataset.topicChapter === ch.id;
      el.classList.toggle('is-active', active);
      if (active && opts.scrollSidebar) {
        const list = JA.$('#sidebar-list');
        if (!list) return;
        const r = el.getBoundingClientRect();
        const lr = list.getBoundingClientRect();
        if (r.top < lr.top + 8 || r.bottom > lr.bottom - 8) el.scrollIntoView({ block: 'nearest' });
      }
    });
    if (changed) {
      JA.updateHash();
      JA.saveSoon();
    }
  };

  JA.setFocusMode = function (enabled) {
    JA.state.focusMode = !!enabled;
    JA.saveState();
    const lesson = JA.$('#lesson');
    if (lesson) lesson.classList.toggle('is-focus-mode', JA.state.focusMode);
    const btn = JA.$('#btn-focus-mode');
    if (btn) {
      btn.classList.toggle('is-active', JA.state.focusMode);
      btn.setAttribute('aria-pressed', String(JA.state.focusMode));
      const sp = btn.querySelector('span:last-child');
      if (sp) sp.textContent = JA.state.focusMode ? '1 sujet à la fois' : 'Tout le chapitre';
    }
    if (JA.updateReadProgress) JA.updateReadProgress();
    JA.toast(JA.state.focusMode ? 'Mode focus : 1 sujet à la fois' : 'Affichage complet du chapitre');
  };

  JA.scrollToTopic = function (topicId, opts) {
    opts = opts || {};
    JA.setActiveTopic(topicId, { scrollSidebar: false });
    const el = document.getElementById('topic-' + topicId);
    if (!el) return;
    const scroller = JA.$('#course-scroll');
    if (!scroller) return;
    const top = JA.state.focusMode !== false
      ? Math.max(0, el.offsetTop - 20)
      : Math.max(0, el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 24);
    JA.runtime.spySuppressUntil = performance.now() + 800;
    scroller.scrollTo({ top: top, behavior: opts.instant ? 'auto' : 'smooth' });
    if (opts.flash) {
      el.classList.remove('flash');
      void el.offsetWidth;
      el.classList.add('flash');
      setTimeout(function () { el.classList.remove('flash'); }, 1100);
    }
    if (JA.updateReadProgress) JA.updateReadProgress();
  };

  JA.navigateTo = function (chapterId, topicId, opts) {
    opts = opts || {};
    const idx = JA.findChapterIndex(chapterId);
    if (idx === -1) return;
    const ch = JA.COURSE[idx];
    const chapterChanged = idx !== JA.state.chapterIndex;

    if (chapterChanged) {
      JA.state.chapterIndex = idx;
      JA.state.openChapters[ch.id] = true;
      const valid = !!topicId && ch.topics.some(function (t) { return t.id === topicId; });
      JA.state.activeTopicId = valid ? topicId : ((ch.topics[0] && ch.topics[0].id) || null);
      JA.saveState();
      JA.renderSidebar();
      JA.renderCourse();
      const scroller = JA.$('#course-scroll');
      if (scroller) scroller.scrollTop = 0;
      JA.updateHash();
      if (valid) {
        if (opts.searchQuery) maybeExpandDeepForSearch(topicId, opts.searchQuery);
        JA.runtime.spySuppressUntil = performance.now() + 900;
        requestAnimationFrame(function () {
          JA.scrollToTopic(topicId, { instant: true, flash: opts.flash });
        });
      }
    } else {
      const valid = !!topicId && ch.topics.some(function (t) { return t.id === topicId; });
      if (valid) {
        if (opts.searchQuery) maybeExpandDeepForSearch(topicId, opts.searchQuery);
        JA.scrollToTopic(topicId, { flash: opts.flash, instant: !!opts.instant });
        JA.setActiveTopic(topicId, { scrollSidebar: true });
      } else {
        const scroller = JA.$('#course-scroll');
        if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
    if (opts.mobileCourse && JA.switchMobileView) JA.switchMobileView('course');
  };

  JA.openChapterFromSidebar = function (chapterId) {
    const idx = JA.findChapterIndex(chapterId);
    if (idx === -1) return;
    const ch = JA.COURSE[idx];
    if (idx === JA.state.chapterIndex) {
      const currentlyOpen = JA.state.openChapters[ch.id] !== undefined ? !!JA.state.openChapters[ch.id] : true;
      JA.state.openChapters[ch.id] = !currentlyOpen;
      JA.renderSidebar();
      JA.saveSoon();
      return;
    }
    JA.state.openChapters[ch.id] = true;
    JA.navigateTo(ch.id, null, { mobileCourse: true });
    if (JA.closeSidebarOverlay) JA.closeSidebarOverlay();
  };

  /* ---------------------------- Événements du cours ------------------------ */
  JA.initCourse = function () {
    const lesson = JA.$('#lesson');
    if (!lesson) return;

    lesson.addEventListener('click', function (event) {
      const copyBtn = event.target.closest('[data-copy-code]');
      if (copyBtn) {
        const block = copyBtn.closest('.code-block');
        const codeEl = block ? block.querySelector('pre code, pre') : null;
        if (!codeEl) return;
        JA.copyText(codeEl.textContent).then(function (ok) {
          if (!ok) {
            JA.toast('Copie impossible.');
            return;
          }
          const original = copyBtn.textContent;
          copyBtn.textContent = 'Copié';
          setTimeout(function () { copyBtn.textContent = original; }, 1300);
        });
        return;
      }

      const dismissBtn = event.target.closest('[data-dismiss-onboarding]');
      if (dismissBtn) {
        JA.dismissOnboarding();
        const strip = JA.$('#onboarding-strip', lesson);
        if (strip) {
          strip.classList.add('is-dismissing');
          setTimeout(function () { strip.remove(); }, 220);
        }
        return;
      }

      const revisionBtn = event.target.closest('[data-revision-toggle]');
      if (revisionBtn) {
        JA.setRevisionMode(!JA.state.revisionMode);
        return;
      }

      const deepBtn = event.target.closest('[data-toggle-deep]');
      if (deepBtn) {
        const tid = deepBtn.dataset.toggleDeep;
        const currentlyOpen = deepBtn.getAttribute('aria-expanded') === 'true';
        JA.setTopicDeepExpanded(tid, !currentlyOpen);
        return;
      }

      const exCodeBtn = event.target.closest('[data-toggle-example-code]');
      if (exCodeBtn) {
        const exId = exCodeBtn.dataset.toggleExampleCode;
        const currentlyOpen = exCodeBtn.getAttribute('aria-expanded') === 'true';
        JA.setExampleCodeExpanded(exId, !currentlyOpen);
        return;
      }

      const toggleBtn = event.target.closest('[data-toggle-topic]');
      if (toggleBtn) {
        JA.toggleTopic(toggleBtn.dataset.toggleTopic);
        return;
      }

      const chapterToggle = event.target.closest('[data-chapter-toggle]');
      if (chapterToggle) {
        const ch = JA.currentChapter();
        if (ch) JA.toggleChapter(ch.id);
        return;
      }

      const focusBtn = event.target.closest('[data-focus-toggle]');
      if (focusBtn) {
        JA.setFocusMode(!(JA.state.focusMode !== false));
        return;
      }

      const pill = event.target.closest('[data-topic-pill]');
      if (pill) {
        JA.scrollToTopic(pill.dataset.topicPill, { flash: false });
        JA.setActiveTopic(pill.dataset.topicPill, { scrollSidebar: true });
        return;
      }

      const goto = event.target.closest('[data-goto-chapter]');
      if (goto) {
        JA.navigateTo(goto.dataset.gotoChapter, null, { mobileCourse: true });
        return;
      }

      const runEx = event.target.closest('[data-run-example]');
      if (runEx) {
        if (JA.loadExample) JA.loadExample(runEx.dataset.runExample, { run: true });
        return;
      }

      const loadEx = event.target.closest('[data-load-example]');
      if (loadEx) {
        if (JA.loadExample) JA.loadExample(loadEx.dataset.loadExample, { run: false });
      }
    });

    const sidebarFilters = JA.$('.sidebar-filters');
    if (sidebarFilters) {
      sidebarFilters.addEventListener('click', function (event) {
        const btn = event.target.closest('[data-sidebar-filter]');
        if (btn) JA.setSidebarFilter(btn.dataset.sidebarFilter);
      });
    }

    const sidebarList = JA.$('#sidebar-list');
    if (sidebarList) {
      sidebarList.addEventListener('click', function (event) {
        const pillarBtn = event.target.closest('[data-toggle-pillar]');
        if (pillarBtn) {
          const pid = pillarBtn.dataset.togglePillar;
          JA.runtime.openPillars = JA.runtime.openPillars || {};
          JA.runtime.openPillars[pid] = !JA.runtime.openPillars[pid];
          JA.renderSidebar();
          return;
        }
        const moduleBtn = event.target.closest('[data-open-chapter]');
        if (moduleBtn) {
          const chId = moduleBtn.dataset.openChapter;
          if (event.target.closest('.module-caret')) {
            const modEl = moduleBtn.closest('.module');
            const currentlyOpen = modEl ? modEl.classList.contains('is-open') : !!JA.state.openChapters[chId];
            JA.state.openChapters[chId] = !currentlyOpen;
            JA.saveSoon();
            JA.renderSidebar();
            return;
          }
          JA.openChapterFromSidebar(chId);
          return;
        }
        const topicBtn = event.target.closest('[data-topic-link]');
        if (topicBtn) {
          JA.navigateTo(topicBtn.dataset.topicChapter, topicBtn.dataset.topicLink, { flash: true, instant: false });
          if (JA.switchMobileView) JA.switchMobileView('course');
          if (JA.closeSidebarOverlay) JA.closeSidebarOverlay();
        }
      });
    }

    const scroller = JA.$('#course-scroll');
    const readFill = JA.$('#course-read-fill');
    JA.updateReadProgress = function () {
      if (!scroller || !readFill) return;
      const max = scroller.scrollHeight - scroller.clientHeight;
      const ratio = max > 4 ? JA.clamp(scroller.scrollTop / max, 0, 1) : 0;
      readFill.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    };

    if (scroller) {
      let ticking = false;
      scroller.addEventListener('scroll', function () {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(function () {
          ticking = false;
          JA.updateReadProgress();
          if (JA.state.focusMode !== false) return;
          if (performance.now() < JA.runtime.spySuppressUntil) return;
          const sections = JA.$$('.topic-section', lesson);
          if (!sections.length) return;
          const limit = scroller.getBoundingClientRect().top + 110;
          let current = sections[0];
          for (let i = 0; i < sections.length; i++) {
            if (sections[i].getBoundingClientRect().top <= limit) current = sections[i];
            else break;
          }
          const id = current.dataset.topicId;
          if (id && id !== JA.state.activeTopicId) JA.setActiveTopic(id, { scrollSidebar: false });
        });
      }, { passive: true });
      JA.updateReadProgress();
    }
  };
})(window.JA = window.JA || {});
