/* ==========================================================================
   Java Academy — Démarrage, palettes, tiroir latéral, raccourcis globaux
   ========================================================================== */
(function (JA) {
  'use strict';

  const $ = JA.$;

  function isMobile() {
    return window.matchMedia('(max-width: 1024px)').matches;
  }

  /* --------------------------------- Thème & Palettes ---------------------- */
  function applyTheme() {
    const paletteId = JA.PALETTES[JA.state.palette] ? JA.state.palette : (JA.state.theme === 'light' ? 'daylight' : 'obsidian');
    JA.state.palette = paletteId;
    JA.state.theme = JA.PALETTES[paletteId].theme;

    document.documentElement.dataset.theme = JA.state.theme;
    document.documentElement.dataset.palette = JA.state.palette;

    const btn = $('#btn-theme');
    if (btn) {
      const title = JA.state.theme === 'dark' ? 'Passer en thème clair' : 'Passer en thème sombre';
      btn.title = title;
      btn.setAttribute('aria-label', title);
    }

    JA.$$('[data-palette-id]').forEach(function (opt) {
      opt.setAttribute('aria-checked', String(opt.dataset.paletteId === JA.state.palette));
    });

    if (JA.runtime.editor && JA.runtime.editor.setTheme) {
      JA.runtime.editor.setTheme();
    }
  }

  function setPalette(paletteId) {
    if (!JA.PALETTES[paletteId]) return;
    JA.state.palette = paletteId;
    JA.state.theme = JA.PALETTES[paletteId].theme;
    applyTheme();
    JA.saveState();
  }

  function toggleTheme() {
    const nextPalette = JA.state.theme === 'dark' ? 'daylight' : 'obsidian';
    setPalette(nextPalette);
  }

  /* -------------------------------- Sidebar (tiroir calme) ----------------- */
  function setSidebarOpen(open) {
    JA.state.sidebarCollapsed = !open;
    const app = $('#app');
    const scrim = $('#sidebar-scrim');
    if (app) {
      app.classList.toggle('sidebar-collapsed', !open);
      app.classList.toggle('sidebar-open', open);
    }
    if (scrim) scrim.hidden = !open;
    const btn = $('#btn-sidebar');
    if (btn) btn.classList.toggle('active', open);
    JA.saveSoon();
  }

  function closeSidebarOverlay() {
    setSidebarOpen(false);
  }
  JA.closeSidebarOverlay = closeSidebarOverlay;

  function toggleSidebar() {
    setSidebarOpen(JA.state.sidebarCollapsed);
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
    if (JA.state.mobileView === 'playground' && JA.runtime.editor) {
      setTimeout(function () { JA.runtime.editor.layout(); }, 40);
    }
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
      document.body.classList.add('is-resizing');
    });

    resizer.addEventListener('dblclick', function () {
      JA.state.courseWidth = null;
      main.style.removeProperty('--course-width');
      JA.saveState();
      if (JA.runtime.editor) JA.runtime.editor.layout();
    });

    window.addEventListener('pointermove', function (event) {
      const d = JA.runtime.dragState;
      if (!d) return;
      const minW = 320;
      const maxW = Math.max(minW, d.mainWidth - 380);
      let w = d.startCourseWidth + (event.clientX - d.startX);
      w = Math.max(minW, Math.min(maxW, w));
      const frac = w / d.mainWidth;
      JA.state.courseWidth = frac;
      main.style.setProperty('--course-width', (frac * 100).toFixed(2) + '%');
      if (JA.runtime.editor) JA.runtime.editor.layout();
    });

    function endDrag() {
      if (!JA.runtime.dragState) return;
      JA.runtime.dragState = null;
      resizer.classList.remove('is-dragging');
      document.body.classList.remove('is-resizing');
      JA.saveState();
    }

    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
  }

  /* --------------------------- Agrandir le studio -------------------------- */
  function toggleEditorMax() {
    const pane = $('#playground-pane');
    const btn = $('#btn-editor-fullscreen');
    if (!pane) return;
    const max = pane.classList.toggle('is-maximized');
    if (btn) {
      const title = max ? 'Réduire le studio' : 'Agrandir le studio';
      btn.title = title;
      btn.setAttribute('aria-label', title);
      btn.classList.toggle('active', max);
    }
    if (max && isMobile()) switchMobileView('playground');
    setTimeout(function () { if (JA.runtime.editor) JA.runtime.editor.layout(); }, 40);
  }

  /* ------------------------- Réinitialiser la progression ----------------- */
  function resetProgress() {
    if (!JA.state.completed.length) {
      JA.toast('Aucune progression à réinitialiser.');
      return;
    }
    if (!window.confirm('Réinitialiser toute la progression (sujets terminés) ? Le projet et les paramètres sont conservés.')) return;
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

    const btnPalette = $('#btn-palette');
    const palettePopover = $('#palette-popover');
    if (btnPalette && palettePopover) {
      btnPalette.addEventListener('click', function (event) {
        event.stopPropagation();
        const open = palettePopover.hidden;
        palettePopover.hidden = !open;
        btnPalette.setAttribute('aria-expanded', String(open));
      });
      palettePopover.addEventListener('click', function (event) {
        const opt = event.target.closest('[data-palette-id]');
        if (!opt) return;
        setPalette(opt.dataset.paletteId);
        palettePopover.hidden = true;
        btnPalette.setAttribute('aria-expanded', 'false');
      });
      document.addEventListener('click', function (event) {
        if (!palettePopover.hidden && !palettePopover.contains(event.target) && !btnPalette.contains(event.target)) {
          palettePopover.hidden = true;
          btnPalette.setAttribute('aria-expanded', 'false');
        }
      });
    }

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
      if (JA.runtime.editor) JA.runtime.editor.layout();
    });

    document.addEventListener('keydown', function (event) {
      const target = event.target;
      const tag = target && target.tagName ? target.tagName.toLowerCase() : '';
      const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || (target && target.isContentEditable);

      // Ctrl/Cmd + B : programme
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        toggleSidebar();
        return;
      }

      // Ctrl/Cmd + E : explorateur de projet
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'e' && !typing) {
        event.preventDefault();
        if (JA.toggleExplorer) JA.toggleExplorer();
        return;
      }

      // Ctrl/Cmd + Entrée : exécuter
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        if (target && target.id === 'search-input') return;
        if (JA.isSettingsOpen && JA.isSettingsOpen()) return;
        event.preventDefault();
        if (JA.runCode) JA.runCode();
        return;
      }

      // « / » : recherche
      if (event.key === '/' && !typing && !event.ctrlKey && !event.metaKey && !event.altKey) {
        if (JA.isSettingsOpen && JA.isSettingsOpen()) return;
        event.preventDefault();
        if (JA.focusSearch) JA.focusSearch();
        return;
      }

      if (event.key === 'Escape') {
        if (palettePopover && !palettePopover.hidden) {
          palettePopover.hidden = true;
          if (btnPalette) btnPalette.setAttribute('aria-expanded', 'false');
          return;
        }
        if (JA.isSettingsOpen && JA.isSettingsOpen()) {
          JA.closeSettings();
          return;
        }
        const pane = $('#playground-pane');
        if (pane && pane.classList.contains('is-maximized')) {
          toggleEditorMax();
          return;
        }
        if (!JA.state.sidebarCollapsed) {
          closeSidebarOverlay();
        }
      }
    });
  }

  /* ---------------------------------- Init --------------------------------- */
  function init() {
    JA.loadState();
    applyTheme();

    // Toujours démarrer avec le tiroir fermé pour un espace de travail serein
    setSidebarOpen(!JA.state.sidebarCollapsed);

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
