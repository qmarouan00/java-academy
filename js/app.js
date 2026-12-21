/* ==========================================================================
   Java Academy — Démarrage, thème, raccourcis et interactions globales
   ========================================================================== */
(function (JA) {
  'use strict';

  const $ = JA.$;

  function isMobile() {
    return window.matchMedia('(max-width: 1024px)').matches;
  }

  /* --------------------------------- Thème --------------------------------- */
  function applyTheme() {
    document.documentElement.dataset.theme = JA.state.theme;
    const btn = $('#btn-theme');
    if (btn) {
      const title = JA.state.theme === 'dark' ? 'Passer en thème clair' : 'Passer en thème sombre';
      btn.title = title;
      btn.setAttribute('aria-label', title);
    }
  }

  function toggleTheme() {
    JA.state.theme = JA.state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    JA.saveState();
  }

  /* -------------------------------- Sidebar -------------------------------- */
  function setSidebarOpen(open) {
    const app = $('#app');
    const scrim = $('#sidebar-scrim');
    if (app) app.classList.toggle('sidebar-open', open);
    if (scrim) scrim.hidden = !open;
  }

  function closeSidebarOverlay() {
    const app = $('#app');
    if (app && app.classList.contains('sidebar-open')) setSidebarOpen(false);
  }
  JA.closeSidebarOverlay = closeSidebarOverlay;

  function toggleSidebar() {
    if (isMobile()) {
      const app = $('#app');
      setSidebarOpen(!(app && app.classList.contains('sidebar-open')));
      return;
    }
    JA.state.sidebarCollapsed = !JA.state.sidebarCollapsed;
    const app = $('#app');
    if (app) app.classList.toggle('sidebar-collapsed', JA.state.sidebarCollapsed);
    JA.saveState();
  }

  /* ------------------------------ Vue mobile ------------------------------- */
  function switchMobileView(view) {
    JA.state.mobileView = view === 'playground' ? 'playground' : 'course';
    const main = $('#main');
    if (!main) return;
    main.classList.toggle('mobile-playground', JA.state.mobileView === 'playground');
    const tc = $('#mobile-tab-course');
    const tp = $('#mobile-tab-playground');
    if (tc) tc.classList.toggle('is-active', JA.state.mobileView === 'course');
    if (tp) tp.classList.toggle('is-active', JA.state.mobileView === 'playground');
    closeSidebarOverlay();
  }
  JA.switchMobileView = switchMobileView;

  /* ------------------------------- Redimensionnement ----------------------- */
  function initResizer() {
    const resizer = $('#resizer');
    const main = $('#main');
    if (!resizer || !main) return;

    resizer.addEventListener('pointerdown', function (event) {
      if (isMobile()) return;
      if (event.button !== undefined && event.button !== 0) return;
      event.preventDefault();
      const mainRect = main.getBoundingClientRect();
      const coursePane = $('#course-pane');
      const courseRect = coursePane.getBoundingClientRect();
      JA.runtime.dragState = {
        startX: event.clientX,
        startCourseWidth: courseRect.width,
        mainWidth: mainRect.width
      };
      try { resizer.setPointerCapture(event.pointerId); } catch (_e) { /* ignoré */ }
      resizer.classList.add('is-dragging');
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'col-resize';
    });

    window.addEventListener('pointermove', function (event) {
      const d = JA.runtime.dragState;
      if (!d) return;
      const minW = 330;
      const maxW = Math.max(minW, d.mainWidth - 350);
      let w = d.startCourseWidth + (event.clientX - d.startX);
      w = Math.max(minW, Math.min(maxW, w));
      const frac = w / d.mainWidth;
      JA.state.courseWidth = frac;
      main.style.setProperty('--course-width', (frac * 100).toFixed(2) + '%');
    });

    function endDrag() {
      if (!JA.runtime.dragState) return;
      JA.runtime.dragState = null;
      resizer.classList.remove('is-dragging');
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      JA.saveState();
    }

    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
  }

  /* --------------------------- Agrandir l'éditeur -------------------------- */
  function toggleEditorMax() {
    const pane = $('#playground-pane');
    const btn = $('#btn-editor-fullscreen');
    if (!pane) return;
    const max = pane.classList.toggle('is-maximized');
    if (btn) {
      const title = max ? 'Réduire l’éditeur' : 'Agrandir l’éditeur';
      btn.title = title;
      btn.setAttribute('aria-label', title);
    }
    if (max && isMobile()) switchMobileView('playground');
    setTimeout(function () { if (JA.updateGutter) JA.updateGutter(); }, 30);
  }

  /* ------------------------- Réinitialiser la progression ----------------- */
  function resetProgress() {
    if (!JA.state.completed.length) {
      JA.toast('Aucune progression à réinitialiser.');
      return;
    }
    if (!window.confirm('Réinitialiser toute la progression (sujets terminés) ? Le code du playground et les paramètres sont conservés.')) return;
    JA.state.completed = [];
    JA.saveState();
    JA.refreshCompletionUI();
    JA.toast('Progression réinitialisée.');
  }

  /* ----------------------- Hash d'URL (#/ch1/ch1-2) ------------------------ */
  function applyHash() {
    const m = String(location.hash || '').match(/^#\/([^/]+)(?:\/([^/]+))?/);
    if (!m) return null;
    let chapterId;
    let topicId = null;
    try {
      chapterId = decodeURIComponent(m[1]);
      topicId = m[2] ? decodeURIComponent(m[2]) : null;
    } catch (_e) {
      return null;
    }
    const idx = JA.findChapterIndex(chapterId);
    if (idx === -1) return null;
    const ch = JA.COURSE[idx];
    JA.state.chapterIndex = idx;
    JA.state.openChapters[ch.id] = true;
    const valid = !!topicId && ch.topics.some(function (t) { return t.id === topicId; });
    JA.state.activeTopicId = valid ? topicId : ((ch.topics[0] && ch.topics[0].id) || null);
    return { topicId: valid ? topicId : null };
  }

  /* --------------------------- Événements globaux -------------------------- */
  function bindGlobalUI() {
    const btnTheme = $('#btn-theme');
    if (btnTheme) btnTheme.addEventListener('click', toggleTheme);

    const btnSidebar = $('#btn-sidebar');
    if (btnSidebar) btnSidebar.addEventListener('click', toggleSidebar);

    const btnSidebarClose = $('#btn-sidebar-close');
    if (btnSidebarClose) btnSidebarClose.addEventListener('click', closeSidebarOverlay);

    const scrim = $('#sidebar-scrim');
    if (scrim) scrim.addEventListener('click', closeSidebarOverlay);

    const btnResetProgress = $('#btn-reset-progress');
    if (btnResetProgress) btnResetProgress.addEventListener('click', resetProgress);

    const brand = $('#brand-link');
    if (brand) {
      brand.addEventListener('click', function (event) {
        event.preventDefault();
        if (JA.COURSE.length) JA.navigateTo(JA.COURSE[0].id, null, { mobileCourse: true });
      });
    }

    const btnFull = $('#btn-editor-fullscreen');
    if (btnFull) btnFull.addEventListener('click', toggleEditorMax);

    const tabCourse = $('#mobile-tab-course');
    if (tabCourse) tabCourse.addEventListener('click', function () { switchMobileView('course'); });
    const tabPlayground = $('#mobile-tab-playground');
    if (tabPlayground) tabPlayground.addEventListener('click', function () { switchMobileView('playground'); });

    window.addEventListener('resize', function () {
      if (!isMobile()) closeSidebarOverlay();
    });

    document.addEventListener('keydown', function (event) {
      const target = event.target;
      const tag = target && target.tagName ? target.tagName.toLowerCase() : '';
      const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || (target && target.isContentEditable);

      // Ctrl / Cmd + Entrée : exécuter le code
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        if (target && target.id === 'search-input') return;
        if (JA.isSettingsOpen && JA.isSettingsOpen()) return;
        event.preventDefault();
        if (JA.runCode) JA.runCode();
        return;
      }

      // « / » : focus sur la recherche
      if (event.key === '/' && !typing && !event.ctrlKey && !event.metaKey && !event.altKey) {
        if (JA.isSettingsOpen && JA.isSettingsOpen()) return;
        event.preventDefault();
        if (JA.focusSearch) JA.focusSearch();
        return;
      }

      if (event.key === 'Escape') {
        if (JA.isSettingsOpen && JA.isSettingsOpen()) {
          JA.closeSettings();
          return;
        }
        const pane = $('#playground-pane');
        if (pane && pane.classList.contains('is-maximized')) {
          toggleEditorMax();
          return;
        }
        if ($('#app').classList.contains('sidebar-open')) {
          closeSidebarOverlay();
        }
      }
    });
  }

  /* ---------------------------------- Init --------------------------------- */
  function init() {
    JA.loadState();
    applyTheme();

    const app = $('#app');
    if (app) app.classList.toggle('sidebar-collapsed', JA.state.sidebarCollapsed);

    const main = $('#main');
    if (main && JA.state.courseWidth) {
      main.style.setProperty('--course-width', (JA.state.courseWidth * 100).toFixed(2) + '%');
    }

    const hashInfo = applyHash();

    JA.renderSidebar();
    JA.renderCourse();
    JA.initSearch();
    JA.initPlayground();
    JA.initCourse();
    JA.initExecution();
    bindGlobalUI();
    initResizer();
    switchMobileView('course');
    JA.updateHash();

    if (hashInfo && hashInfo.topicId) {
      JA.runtime.spySuppressUntil = performance.now() + 1200;
      requestAnimationFrame(function () {
        JA.scrollToTopic(hashInfo.topicId, { instant: true });
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window.JA = window.JA || {});
