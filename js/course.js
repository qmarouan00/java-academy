/* ==========================================================================
   Java Academy — Interface du cours : barre latérale, leçons, exemples,
   progression et navigation entre chapitres / sujets.
   ========================================================================== */
(function (JA) {
  'use strict';

  const esc = JA.escapeHtml;
  const md = JA.md;

  const CHECK_SVG = '<svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ------------------------------ Progression ------------------------------ */
  JA.updateProgressUI = function () {
    const p = JA.getProgress();
    const C = 2 * Math.PI * 15; // rayon 15
    const ring = JA.$('#progress-ring');
    if (ring) ring.setAttribute('stroke-dashoffset', String(C * (1 - p.percent / 100)));
    const percent = JA.$('#progress-percent');
    if (percent) percent.textContent = p.percent + '%';
    const fraction = JA.$('#progress-fraction');
    if (fraction) fraction.textContent = p.done + '/' + p.total;
    const sidebarText = JA.$('#sidebar-progress-text');
    if (sidebarText) sidebarText.textContent = p.percent + ' %';
    const sidebarBar = JA.$('#sidebar-progress-bar');
    if (sidebarBar) sidebarBar.style.width = p.percent + '%';
    const stats = JA.$('#sidebar-stats');
    if (stats) stats.textContent = p.total + ' sujets · ' + JA.COURSE.length + ' modules';
  };

  /* ------------------------------- Sidebar --------------------------------- */
  JA.renderSidebar = function () {
    const list = JA.$('#sidebar-list');
    if (!list) return;
    const st = JA.state;
    const set = new Set(st.completed);
    let html = '';
    let lastPillar = null;

    JA.COURSE.forEach(function (ch, idx) {
      const pillar = ch.pillarMeta;
      if (pillar.id !== lastPillar) {
        html += '<div class="pillar-label">' + esc(pillar.label) + '</div>';
        lastPillar = pillar.id;
      }
      const isActive = idx === st.chapterIndex;
      const isOpen = !!st.openChapters[ch.id] || isActive;
      const doneCount = JA.countChapterDone(ch, set);
      const complete = JA.isChapterComplete(ch, set);

      html += '<div class="module' + (isActive ? ' is-active' : '') + (complete ? ' is-complete' : '') + (isOpen ? ' is-open' : '') + '" data-module="' + esc(ch.id) + '">';
      html += '<button type="button" class="module-row" data-open-chapter="' + esc(ch.id) + '" title="Ouvrir le chapitre ' + ch.number + ' : ' + esc(ch.title) + '">';
      html += '<span class="module-num">' + JA.pad2(ch.number) + '</span>';
      html += '<span class="module-title">' + esc(ch.title) + '</span>';
      html += '<span class="module-meta">' + doneCount + '/' + ch.topics.length + '</span>';
      html += '<span class="module-check" aria-label="' + (complete ? 'Module terminé' : 'Module non terminé') + '">' + (complete ? CHECK_SVG : '') + '</span>';
      html += '</button>';
      html += '<div class="module-topics">';
      ch.topics.forEach(function (t, ti) {
        const done = set.has(t.id);
        const active = isActive && st.activeTopicId === t.id;
        html += '<button type="button" class="topic-link' + (active ? ' is-active' : '') + (done ? ' is-done' : '') + '" data-topic-link="' + esc(t.id) + '" data-topic-chapter="' + esc(ch.id) + '">';
        html += '<span class="topic-dot">✓</span><span>' + ch.number + '.' + (ti + 1) + ' ' + esc(t.title) + '</span>';
        html += '</button>';
      });
      html += '</div></div>';
    });

    list.innerHTML = html;
    JA.updateProgressUI();
  };

  /* --------------------------- Rendu d'un chapitre ------------------------- */
  function exampleCardHtml(ex) {
    const extras = Array.isArray(ex.extraFiles) ? ex.extraFiles.filter(function (f) { return f && f.name; }) : [];
    const stdinPreview = ex.stdin != null && String(ex.stdin).length ? String(ex.stdin).replace(/\n/g, ' ⏎ ') : '';
    const mainFile = ex.file || 'Main.java';

    let html = '<div class="example-card" data-example-card="' + esc(ex.id) + '">';
    html += '<div class="example-head">';
    html += '<div class="example-title"><span class="example-play" aria-hidden="true">▶</span><span>' + esc(ex.title || 'Exemple exécutable') + '</span></div>';
    html += '<div class="example-actions">';
    html += '<button type="button" class="example-btn" data-load-example="' + esc(ex.id) + '" title="Charger ce code dans le playground">Ouvrir dans le playground</button>';
    html += '<button type="button" class="example-btn example-run" data-run-example="' + esc(ex.id) + '" title="Charger et exécuter ce code">▶ Exécuter</button>';
    html += '</div></div>';

    html += '<div class="code-block"><div class="code-head"><span class="code-lang">' + esc(mainFile) + '</span>' +
      '<button type="button" class="code-copy" data-copy-code>Copier</button></div>' +
      '<pre><code>' + md.highlightJava(ex.code || '') + '</code></pre></div>';

    extras.forEach(function (extra) {
      html += '<details class="inline-details"><summary>Fichier associé : ' + esc(extra.name) + '</summary><div class="details-body">' +
        '<div class="code-block"><div class="code-head"><span class="code-lang">' + esc(extra.name) + '</span>' +
        '<button type="button" class="code-copy" data-copy-code>Copier</button></div>' +
        '<pre><code>' + md.highlightJava(extra.code || '') + '</code></pre></div></div></details>';
    });

    if (stdinPreview) {
      html += '<div class="example-meta-row"><span>Entrée standard (stdin) :</span><code>' + esc(stdinPreview) + '</code></div>';
    }
    if (ex.expected != null && String(ex.expected).length) {
      html += '<details class="inline-details"><summary>Sortie attendue dans la console</summary><div class="details-body">' +
        '<pre>' + esc(ex.expected) + '</pre></div></details>';
    }
    if (ex.note) {
      html += '<div class="example-note">' + md.renderInline(ex.note) + '</div>';
    }
    html += '</div>';
    return html;
  }

  function topicSectionHtml(topic, ti, ch, doneSet) {
    const done = doneSet.has(topic.id);
    let html = '<section class="topic-section" id="topic-' + esc(topic.id) + '" data-topic-id="' + esc(topic.id) + '">';
    html += '<div class="topic-head">';
    html += '<h2 class="topic-title"><span class="topic-num">' + ch.number + '.' + (ti + 1) + '</span><span>' + esc(topic.title) + '</span></h2>';
    html += '<button type="button" class="topic-done-btn' + (done ? ' is-done' : '') + '" data-toggle-topic="' + esc(topic.id) + '" title="Marquer ce sujet comme terminé ou à revoir">' + (done ? '✓ Terminé' : '○ Marquer terminé') + '</button>';
    html += '</div>';
    html += '<div class="topic-body">' + md.render(topic.content || '') + '</div>';
    topic.examples.forEach(function (ex) {
      html += exampleCardHtml(ex);
    });
    html += '</section>';
    return html;
  }

  function heroToggleHtml(allDone) {
    if (allDone) {
      return '<button id="btn-chapter-toggle" class="btn btn-done" type="button" data-chapter-toggle title="Cliquer pour démarquer tous les sujets de ce chapitre">✓ Chapitre terminé</button>';
    }
    return '<button id="btn-chapter-toggle" class="btn btn-primary" type="button" data-chapter-toggle title="Marquer tous les sujets de ce chapitre comme terminés">Marquer comme terminé</button>';
  }

  JA.renderCourse = function () {
    const lesson = JA.$('#lesson');
    const ch = JA.currentChapter();
    if (!lesson) return;
    if (!ch) {
      lesson.innerHTML = '<div class="lesson-hero"><h1>Aucun cours chargé</h1><p class="hero-desc">Les fichiers de contenu n’ont pas été trouvés.</p></div>';
      return;
    }

    const prog = JA.getProgress();
    const doneSet = prog.set;
    const doneCount = JA.countChapterDone(ch, doneSet);
    const allDone = JA.isChapterComplete(ch, doneSet);
    const pillar = ch.pillarMeta;

    if (!ch.topics.some(function (t) { return t.id === JA.state.activeTopicId; })) {
      JA.state.activeTopicId = (ch.topics[0] && ch.topics[0].id) || null;
    }

    let html = '';
    html += '<div class="lesson-hero">';
    html += '<div class="hero-watermark" aria-hidden="true">' + JA.pad2(ch.number) + '</div>';
    html += '<span class="pillar-tag">' + esc(pillar.label) + '</span>';
    html += '<h1><span class="chapter-label">Chapitre ' + ch.number + ' ·</span> ' + esc(ch.title) + '</h1>';
    html += '<p class="hero-desc">' + md.renderInline(ch.description || '') + '</p>';
    html += '<div class="hero-meta">';
    html += '<span class="meta-chip">⏱ ' + esc(ch.duration) + '</span>';
    html += '<span class="meta-chip">📚 ' + ch.topics.length + ' sujets</span>';
    html += '<span class="meta-chip">✅ <span id="hero-done-count">' + doneCount + '/' + ch.topics.length + ' terminés</span></span>';
    html += '<span class="spacer"></span>';
    html += heroToggleHtml(allDone);
    html += '</div></div>';

    html += '<nav class="topic-nav" aria-label="Sujets du chapitre">';
    ch.topics.forEach(function (t, i) {
      const active = t.id === JA.state.activeTopicId;
      const done = doneSet.has(t.id);
      html += '<button type="button" class="topic-pill' + (active ? ' is-active' : '') + (done ? ' is-done' : '') + '" data-topic-pill="' + esc(t.id) + '">' + (i + 1) + '. ' + esc(t.title) + '</button>';
    });
    html += '</nav>';

    ch.topics.forEach(function (topic, ti) {
      html += topicSectionHtml(topic, ti, ch, doneSet);
    });

    const prev = JA.COURSE[ch._index - 1];
    const next = JA.COURSE[ch._index + 1];
    html += '<div class="chapter-footer">';
    if (prev) {
      html += '<button type="button" class="chapter-nav-btn prev" data-goto-chapter="' + esc(prev.id) + '"><span aria-hidden="true">←</span><span><small>Chapitre précédent</small><strong>' + esc(prev.title) + '</strong></span></button>';
    }
    if (next) {
      html += '<button type="button" class="chapter-nav-btn next" data-goto-chapter="' + esc(next.id) + '"><span><small>Chapitre suivant</small><strong>' + esc(next.title) + '</strong></span><span aria-hidden="true">→</span></button>';
    }
    html += '</div>';

    lesson.innerHTML = html;
    JA.updateProgressUI();
  };

  /* ----------------------------- Progression UI ---------------------------- */
  JA.refreshCompletionUI = function () {
    const ch = JA.currentChapter();
    if (!ch) return;
    const set = new Set(JA.state.completed);
    JA.renderSidebar();

    JA.$$('[data-toggle-topic]', JA.$('#lesson')).forEach(function (btn) {
      const done = set.has(btn.dataset.toggleTopic);
      btn.classList.toggle('is-done', done);
      btn.textContent = done ? '✓ Terminé' : '○ Marquer terminé';
    });
    JA.$$('[data-topic-pill]', JA.$('#lesson')).forEach(function (pill) {
      pill.classList.toggle('is-done', set.has(pill.dataset.topicPill));
    });

    const allDone = JA.isChapterComplete(ch, set);
    const oldBtn = JA.$('#btn-chapter-toggle');
    if (oldBtn) {
      const tmp = document.createElement('div');
      tmp.innerHTML = heroToggleHtml(allDone);
      oldBtn.replaceWith(tmp.firstElementChild);
    }
    const count = JA.$('#hero-done-count');
    if (count) count.textContent = JA.countChapterDone(ch, set) + '/' + ch.topics.length + ' terminés';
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
    }
    JA.state.completed = Array.from(set);
    JA.saveState();
    JA.refreshCompletionUI();
    JA.toast(nowDone ? 'Sujet marqué comme terminé ✓' : 'Sujet marqué à revoir');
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
    JA.toast(allDone ? 'Chapitre démarqué' : 'Chapitre terminé ! 🎉');
  };

  /* ------------------------- Navigation & sujets actifs -------------------- */
  JA.updateHash = function () {
    const ch = JA.currentChapter();
    if (!ch) return;
    const hash = '#/' + ch.id + (JA.state.activeTopicId ? '/' + JA.state.activeTopicId : '');
    try {
      if (location.hash !== hash) history.replaceState(null, '', hash);
    } catch (_e) { /* file:// ou environnement restreint */ }
  };

  JA.setActiveTopic = function (topicId, opts) {
    opts = opts || {};
    const ch = JA.currentChapter();
    if (!ch) return;
    if (!ch.topics.some(function (t) { return t.id === topicId; })) return;
    const changed = JA.state.activeTopicId !== topicId;
    JA.state.activeTopicId = topicId;

    JA.$$('.topic-pill', JA.$('#lesson')).forEach(function (el) {
      el.classList.toggle('is-active', el.dataset.topicPill === topicId);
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

  JA.scrollToTopic = function (topicId, opts) {
    opts = opts || {};
    const el = document.getElementById('topic-' + topicId);
    if (!el) return;
    const scroller = JA.$('#course-scroll');
    if (!scroller) return;
    const top = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 58;
    JA.runtime.spySuppressUntil = performance.now() + 800;
    scroller.scrollTo({ top: Math.max(0, top), behavior: opts.instant ? 'auto' : 'smooth' });
    JA.setActiveTopic(topicId, { scrollSidebar: false });
    if (opts.flash) {
      el.classList.remove('flash');
      void el.offsetWidth;
      el.classList.add('flash');
      setTimeout(function () { el.classList.remove('flash'); }, 1300);
    }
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
        JA.runtime.spySuppressUntil = performance.now() + 900;
        requestAnimationFrame(function () {
          JA.scrollToTopic(topicId, { instant: true, flash: opts.flash });
        });
      }
    } else {
      const valid = !!topicId && ch.topics.some(function (t) { return t.id === topicId; });
      if (valid) {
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
      const scroller = JA.$('#course-scroll');
      if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      JA.state.openChapters[ch.id] = true;
      JA.navigateTo(ch.id, null, { mobileCourse: true });
    }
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
            JA.toast('Copie impossible dans ce navigateur.');
            return;
          }
          const original = copyBtn.textContent;
          copyBtn.textContent = 'Copié ✓';
          setTimeout(function () { copyBtn.textContent = original; }, 1300);
        });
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

    const sidebarList = JA.$('#sidebar-list');
    if (sidebarList) {
      sidebarList.addEventListener('click', function (event) {
        const moduleBtn = event.target.closest('[data-open-chapter]');
        if (moduleBtn) {
          JA.openChapterFromSidebar(moduleBtn.dataset.openChapter);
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

    // Scroll-spy : met à jour le sujet actif pendant la lecture
    const scroller = JA.$('#course-scroll');
    if (scroller) {
      let ticking = false;
      scroller.addEventListener('scroll', function () {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(function () {
          ticking = false;
          if (performance.now() < JA.runtime.spySuppressUntil) return;
          const sections = JA.$$('.topic-section', lesson);
          if (!sections.length) return;
          const limit = scroller.getBoundingClientRect().top + 130;
          let current = sections[0];
          for (let i = 0; i < sections.length; i++) {
            if (sections[i].getBoundingClientRect().top <= limit) current = sections[i];
            else break;
          }
          const id = current.dataset.topicId;
          if (id && id !== JA.state.activeTopicId) JA.setActiveTopic(id, { scrollSidebar: false });
        });
      }, { passive: true });
    }
  };
})(window.JA = window.JA || {});
