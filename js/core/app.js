/* ==========================================================================
   Java Academy — Démarrage, palettes, typographie, sidebar, palette Ctrl+K
   ========================================================================== */
(function (JA) {
  'use strict';

  const $ = JA.$;
  const esc = JA.escapeHtml;

  function isMobile() {
    return window.matchMedia('(max-width: 1024px)').matches;
  }

  /* --------------------------- Thème, Palettes & Police -------------------- */
  function applyTheme() {
    try {
      if (sessionStorage.getItem('ja:from-landing') === '1') {
        sessionStorage.removeItem('ja:from-landing');
        sessionStorage.removeItem('ja:from-landing-title');
        document.documentElement.classList.add('from-landing');
        const fadeOut = function () {
          /* Laisse le dessin du monogramme (880ms) se terminer et le thread principal se stabiliser avant le fondu */
          setTimeout(function () {
            requestAnimationFrame(function () {
              requestAnimationFrame(function () {
                document.documentElement.classList.add('from-landing-done');
                setTimeout(function () {
                  document.documentElement.classList.remove('from-landing', 'from-landing-done');
                  delete document.documentElement.dataset.landingTitle;
                }, 460);
              });
            });
          }, 920);
        };
        if (document.fonts && document.fonts.ready) {
          Promise.race([
            document.fonts.ready,
            new Promise(function (r) { setTimeout(r, 150); })
          ]).then(fadeOut);
        } else {
          setTimeout(fadeOut, 80);
        }
      }
    } catch (_e) { /* ignore */ }
    const paletteId = JA.PALETTES[JA.state.palette] ? JA.state.palette : (JA.state.theme === 'dark' ? 'obsidian' : 'daylight');
    JA.state.palette = paletteId;
    JA.state.theme = JA.PALETTES[paletteId].theme;

    document.documentElement.dataset.theme = JA.state.theme;
    document.documentElement.dataset.palette = JA.state.palette;
    document.documentElement.dataset.codeColor = JA.state.codeColor === false ? 'off' : 'on';

    JA.$$('[data-code-color]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.codeColor === document.documentElement.dataset.codeColor);
    });

    const btn = $('#btn-theme');
    if (btn) {
      const nextLabel = JA.state.theme === 'dark' ? 'Passer en thème clair' : 'Passer en thème sombre';
      btn.title = nextLabel;
      btn.setAttribute('aria-label', nextLabel);
    }

    JA.$$('[data-palette-id]').forEach(function (opt) {
      const active = opt.dataset.paletteId === JA.state.palette;
      opt.setAttribute('aria-checked', String(active));
      if (active) {
        const curName = $('#theme-current-name');
        const curSwatches = $('#theme-current-swatches');
        const optName = opt.querySelector('.theme-name');
        const optSwatches = opt.querySelector('.theme-swatches');
        if (curName && optName) curName.textContent = optName.textContent;
        if (curSwatches && optSwatches) curSwatches.innerHTML = optSwatches.innerHTML;
      }
    });

    if (JA.runtime.editor && JA.runtime.editor.setTheme) {
      JA.runtime.editor.setTheme();
    }
  }

  function applyTypography() {
    const monoId = JA.MONO_FONTS[JA.state.monoFont] ? JA.state.monoFont : 'ibm-plex';
    JA.state.monoFont = monoId;
    const spec = JA.MONO_FONTS[monoId];
    const size = JA.clamp(Math.round(JA.state.editorFontSize || 13), 12, 16);
    JA.state.editorFontSize = size;

    document.documentElement.dataset.mono = monoId;
    document.documentElement.style.setProperty('--font-mono', spec.stack);
    document.documentElement.style.setProperty('--code-size', size + 'px');

    JA.$$('[data-mono-id]').forEach(function (opt) {
      opt.setAttribute('aria-checked', String(opt.dataset.monoId === monoId));
    });
    const curFontName = $('#font-current-name');
    if (curFontName) {
      curFontName.textContent = spec.label;
      curFontName.style.fontFamily = spec.stack;
    }
    JA.$$('[data-code-size]').forEach(function (btn) {
      btn.classList.toggle('is-active', Number(btn.dataset.codeSize) === size);
    });

    const indicator = $('#pg-font-indicator');
    if (indicator) {
      indicator.textContent = spec.label + ' · ' + size + 'px';
    }

    if (JA.runtime.editor) {
      if (JA.runtime.editor.setTypography) JA.runtime.editor.setTypography();
      else if (JA.runtime.editor.setFont) JA.runtime.editor.setFont();
    }
  }

  function markUserAppearanceCustom() {
    try {
      localStorage.setItem('academy:appearance:user-custom', '1');
      let srvVer = JA.env && JA.env.state && JA.env.state.appearance && JA.env.state.appearance.updatedAt;
      if (!srvVer) {
        const cached = JSON.parse(localStorage.getItem('academy:platform-appearance:v1') || 'null');
        if (cached && cached.updatedAt) srvVer = cached.updatedAt;
      }
      if (srvVer) localStorage.setItem('academy:appearance:applied-server-version', String(srvVer));
    } catch (_e) {}
  }

  function setPalette(paletteId) {
    if (!JA.PALETTES[paletteId]) return;
    JA.state.palette = paletteId;
    JA.state.theme = JA.PALETTES[paletteId].theme;
    markUserAppearanceCustom();
    applyTheme();
    JA.saveState();
  }
  JA.setPalette = setPalette;
  JA.applyTheme = applyTheme;

  function setMonoFont(monoId) {
    if (!JA.MONO_FONTS[monoId]) return;
    JA.state.monoFont = monoId;
    markUserAppearanceCustom();
    applyTypography();
    JA.saveState();
    JA.toast('Police code : ' + JA.MONO_FONTS[monoId].label, 1800);
  }
  JA.setMonoFont = setMonoFont;
  JA.applyTypography = applyTypography;

  function setCodeSize(size) {
    const n = Number(size);
    if (!Number.isFinite(n)) return;
    JA.state.editorFontSize = JA.clamp(Math.round(n), 12, 16);
    applyTypography();
    JA.saveState();
  }
  JA.setCodeSize = setCodeSize;

  function setCodeColor(enabled) {
    JA.state.codeColor = Boolean(enabled);
    applyTheme();
    JA.saveState();
    JA.toast(JA.state.codeColor ? 'Coloration du code : thème actif' : 'Coloration du code : neutre', 1800);
  }
  JA.setCodeColor = setCodeColor;

  function toggleTheme() {
    const nextPalette = JA.state.theme === 'dark' ? 'daylight' : 'obsidian';
    setPalette(nextPalette);
  }

  /* ------------------------- Sidebar drawer (overlay) ---------------------- */
  function syncSidebarScrim() {
    const scrim = $('#sidebar-scrim');
    if (!scrim) return;
    const open = !JA.state.sidebarCollapsed;
    scrim.hidden = !open;
  }

  function setSidebarOpen(open) {
    JA.state.sidebarCollapsed = !open;
    const app = $('#app');
    if (app) {
      app.classList.toggle('sidebar-collapsed', !open);
      app.classList.toggle('sidebar-open', open);
    }
    syncSidebarScrim();
    const btn = $('#btn-sidebar');
    if (btn) btn.classList.toggle('active', open);
    JA.saveSoon();
  }

  function closeSidebarOverlay() {
    if (!JA.state.sidebarCollapsed) setSidebarOpen(false);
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

  /* ------------------------- Palette de commandes (Ctrl+K) ----------------- */
  let cmdItems = [];
  let cmdSelected = 0;

  function buildCommandItems() {
    const items = [];

    // 1. Actions principales
    items.push({
      group: 'Actions',
      label: 'Exécuter le programme Java',
      meta: '⌃↵',
      keywords: 'run compiler javac executer',
      run: function () { if (JA.runCode) JA.runCode(); }
    });
    items.push({
      group: 'Actions',
      label: JA.AI && JA.AI.isOpen() ? 'Masquer le tuteur IA' : 'Ouvrir le tuteur IA',
      meta: '⌃J',
      keywords: 'ia ai tuteur groq question aide',
      run: function () { if (JA.AI) JA.AI.toggle(); }
    });
    items.push({
      group: 'Actions',
      label: 'Expliquer la sortie / erreur console avec l’IA',
      meta: 'IA',
      keywords: 'ia erreur console compiler javac expliquer',
      run: function () { if (JA.AI) JA.AI.explainConsole(); }
    });
    items.push({
      group: 'Actions',
      label: JA.state.revisionMode ? 'Quitter le mode révision (Essentiel seul)' : 'Activer le mode révision (Essentiel seul)',
      meta: 'Révision',
      keywords: 'revision essentiel seul mode examen',
      run: function () { if (JA.setRevisionMode) JA.setRevisionMode(!JA.state.revisionMode); }
    });
    items.push({
      group: 'Actions',
      label: JA.state.sidebarCollapsed ? 'Afficher le programme du cours' : 'Masquer le programme du cours',
      meta: '⌃B',
      keywords: 'sidebar programme menu chapitres',
      run: toggleSidebar
    });
    items.push({
      group: 'Actions',
      label: JA.state.explorerOpen ? 'Masquer l’explorateur de projet' : 'Afficher l’explorateur de projet',
      meta: '⌃E',
      keywords: 'explorateur fichiers arbre projet',
      run: function () { if (JA.toggleExplorer) JA.toggleExplorer(); }
    });
    items.push({
      group: 'Actions',
      label: 'Agrandir / réduire le studio Java',
      meta: 'Studio',
      keywords: 'fullscreen zen agrandir studio editeur',
      run: toggleEditorMax
    });
    items.push({
      group: 'Actions',
      label: 'Restaurer l’exemple initial',
      meta: 'Reset',
      keywords: 'reset restaurer code exemple',
      run: function () { if (JA.resetCode) JA.resetCode(); }
    });

    // 2. Fichiers du projet
    (JA.state.filesOrder || []).forEach(function (filePath) {
      items.push({
        group: 'Fichiers du projet',
        label: filePath,
        meta: filePath === JA.state.activeTab ? 'Ouvert' : 'Ouvrir',
        keywords: 'fichier file ' + filePath,
        run: function () {
          if (JA.openFile) JA.openFile(filePath);
          if (isMobile()) switchMobileView('playground');
        }
      });
    });

    // 3. Polices & Palettes
    Object.keys(JA.MONO_FONTS).forEach(function (id) {
      const spec = JA.MONO_FONTS[id];
      items.push({
        group: 'Typographie & Apparence',
        label: 'Police code · ' + spec.label,
        meta: id === JA.state.monoFont ? 'Active' : spec.note,
        keywords: 'police font mono code ' + spec.label + ' ' + spec.note,
        run: function () { setMonoFont(id); }
      });
    });
    Object.keys(JA.PALETTES).forEach(function (id) {
      const p = JA.PALETTES[id];
      items.push({
        group: 'Typographie & Apparence',
        label: 'Palette · ' + p.label,
        meta: id === JA.state.palette ? 'Active' : (p.theme === 'dark' ? 'Sombre' : 'Clair'),
        keywords: 'theme palette couleur ' + p.label + ' ' + p.theme,
        run: function () { setPalette(id); }
      });
    });

    // 4. Chapitres et TD / Examen
    JA.COURSE.forEach(function (ch) {
      items.push({
        group: 'Chapitres',
        label: 'CH' + ch.number + ' · ' + ch.title,
        meta: ch.pillarMeta.label,
        keywords: 'chapitre module ch' + ch.number + ' ' + ch.title + ' ' + ch.pillarMeta.label,
        run: function () { JA.navigateTo(ch.id, null, { mobileCourse: true }); }
      });
      ch.topics.forEach(function (t, ti) {
        const isTd = /-td-examen$/i.test(t.id);
        items.push({
          group: isTd ? 'TD & Examens' : 'Sujets',
          label: ch.number + '.' + (ti + 1) + ' · ' + t.title,
          meta: isTd ? 'TD / Examen' : ('CH' + ch.number),
          keywords: 'sujet topic ch' + ch.number + ' ' + t.title + ' ' + ch.title + (isTd ? ' td examen bilan' : ''),
          run: function () { JA.navigateTo(ch.id, t.id, { flash: true, mobileCourse: true }); }
        });
      });
    });

    return items;
  }

  function renderCmdList(query) {
    const list = $('#cmd-list');
    if (!list) return;
    const q = JA.normalize(String(query || '').trim());
    const terms = q.split(/\s+/).filter(Boolean);

    const all = buildCommandItems();
    if (!terms.length) {
      // Vue par défaut : Actions + Fichiers + TD & Examens + Chapitres
      cmdItems = all.filter(function (it) {
        return it.group === 'Actions' || it.group === 'Fichiers du projet' || it.group === 'Chapitres' || it.group === 'TD & Examens';
      }).slice(0, 26);
    } else {
      cmdItems = all.filter(function (it) {
        const hay = JA.normalize(it.label + ' ' + it.meta + ' ' + it.group + ' ' + (it.keywords || ''));
        return terms.every(function (t) { return hay.indexOf(t) !== -1; });
      }).slice(0, 24);
    }

    if (cmdSelected >= cmdItems.length) cmdSelected = 0;

    if (!cmdItems.length) {
      list.innerHTML = '<div class="cmd-empty">Aucune commande ou sujet trouvé pour « ' + esc(query) + ' »</div>';
      return;
    }

    let html = '';
    let lastGroup = null;
    cmdItems.forEach(function (item, idx) {
      if (item.group !== lastGroup) {
        html += '<div class="cmd-group">' + esc(item.group) + '</div>';
        lastGroup = item.group;
      }
      html += '<button type="button" class="cmd-item' + (idx === cmdSelected ? ' is-selected' : '') + '" role="option" data-cmd-idx="' + idx + '">';
      html += '<span class="cmd-item-label">' + esc(item.label) + '</span>';
      if (item.meta) html += '<span class="cmd-item-meta">' + esc(item.meta) + '</span>';
      html += '</button>';
    });
    list.innerHTML = html;
  }

  function isCmdOpen() {
    const modal = $('#cmd-modal');
    return !!modal && !modal.hidden;
  }

  function openCmdPalette() {
    const modal = $('#cmd-modal');
    const input = $('#cmd-input');
    if (!modal || !input) return;
    modal.hidden = false;
    cmdSelected = 0;
    input.value = '';
    renderCmdList('');
    input.focus();
  }

  function closeCmdPalette() {
    const modal = $('#cmd-modal');
    if (modal) modal.hidden = true;
  }

  function runSelectedCmd(index) {
    const item = cmdItems[index];
    if (!item) return;
    closeCmdPalette();
    item.run();
  }

  function initCommandPalette() {
    const modal = $('#cmd-modal');
    const input = $('#cmd-input');
    const list = $('#cmd-list');
    const trigger = $('#btn-cmd-palette');
    if (!modal || !input || !list) return;

    if (trigger) {
      trigger.addEventListener('click', openCmdPalette);
    }

    modal.addEventListener('click', function (event) {
      if (event.target === modal) closeCmdPalette();
    });

    input.addEventListener('input', function () {
      cmdSelected = 0;
      renderCmdList(input.value);
    });

    input.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeCmdPalette();
        return;
      }
      if (!cmdItems.length) return;
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        cmdSelected = (cmdSelected + 1) % cmdItems.length;
        renderCmdList(input.value);
        const active = list.querySelector('.cmd-item.is-selected');
        if (active) active.scrollIntoView({ block: 'nearest' });
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        cmdSelected = (cmdSelected - 1 + cmdItems.length) % cmdItems.length;
        renderCmdList(input.value);
        const active = list.querySelector('.cmd-item.is-selected');
        if (active) active.scrollIntoView({ block: 'nearest' });
      } else if (event.key === 'Enter') {
        event.preventDefault();
        runSelectedCmd(cmdSelected);
      }
    });

    list.addEventListener('click', function (event) {
      const btn = event.target.closest('[data-cmd-idx]');
      if (!btn) return;
      runSelectedCmd(Number(btn.dataset.cmdIdx));
    });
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
    const btnSettings = $('#btn-settings');
    const btnPalette = $('#btn-palette');
    const palettePopover = $('#palette-popover');
    const searchWrap = $('#search-wrap');
    const btnSearchToggle = $('#btn-search-toggle');
    const searchInput = $('#search-input');

    function setPalettePopoverOpen(open) {
      if (!palettePopover || !btnPalette) return;
      palettePopover.hidden = !open;
      btnPalette.setAttribute('aria-expanded', String(open));
    }

    function setSearchOpen(open) {
      if (!searchWrap || !btnSearchToggle) return;
      searchWrap.classList.toggle('is-open', open);
      btnSearchToggle.setAttribute('aria-expanded', String(open));
      if (open && searchInput) {
        setPalettePopoverOpen(false);
        setTimeout(function () { searchInput.focus(); searchInput.select(); }, 20);
      }
    }

    if (btnSearchToggle && searchWrap) {
      btnSearchToggle.addEventListener('click', function (event) {
        event.stopPropagation();
        setSearchOpen(!searchWrap.classList.contains('is-open'));
      });
      document.addEventListener('click', function (event) {
        if (searchWrap.classList.contains('is-open') && !searchWrap.contains(event.target)) {
          setSearchOpen(false);
        }
      });
    }

    if (btnSettings) {
      btnSettings.addEventListener('click', function () {
        setPalettePopoverOpen(false);
      });
    }

    if (btnTheme) {
      btnTheme.addEventListener('click', function () {
        setPalettePopoverOpen(false);
        toggleTheme();
      });
    }

    if (btnPalette && palettePopover) {
      btnPalette.addEventListener('click', function (event) {
        event.stopPropagation();
        setPalettePopoverOpen(palettePopover.hidden);
      });
      palettePopover.addEventListener('click', function (event) {
        const palOpt = event.target.closest('[data-palette-id]');
        if (palOpt) {
          setPalette(palOpt.dataset.paletteId);
          return;
        }
        const fontOpt = event.target.closest('[data-mono-id]');
        if (fontOpt) {
          setMonoFont(fontOpt.dataset.monoId);
          return;
        }
        const sizeBtn = event.target.closest('[data-code-size]');
        if (sizeBtn) {
          setCodeSize(sizeBtn.dataset.codeSize);
          return;
        }
        const colorBtn = event.target.closest('[data-code-color]');
        if (colorBtn) {
          setCodeColor(colorBtn.dataset.codeColor !== 'off');
        }
      });
    }

    if (palettePopover) {
      document.addEventListener('pointerdown', function (event) {
        if (!palettePopover.hidden && !palettePopover.contains(event.target) && !(btnPalette && btnPalette.contains(event.target))) {
          setPalettePopoverOpen(false);
        }
      });
    }

    const projectPopover = $('#project-popover');
    const btnProjectMenu = $('#btn-project-menu');
    if (projectPopover) {
      document.addEventListener('pointerdown', function (event) {
        if (!projectPopover.hidden && !projectPopover.contains(event.target) && !(btnProjectMenu && btnProjectMenu.contains(event.target))) {
          projectPopover.hidden = true;
          if (btnProjectMenu) btnProjectMenu.setAttribute('aria-expanded', 'false');
        }
      });
    }

    const fontIndicator = $('#pg-font-indicator');
    if (fontIndicator && btnPalette && palettePopover) {
      fontIndicator.style.cursor = 'pointer';
      fontIndicator.addEventListener('click', function (event) {
        event.stopPropagation();
        setPalettePopoverOpen(palettePopover.hidden);
      });
    }

    const btnSidebar = $('#btn-sidebar');
    if (btnSidebar) btnSidebar.addEventListener('click', toggleSidebar);

    const btnSidebarClose = $('#btn-sidebar-close');
    if (btnSidebarClose) btnSidebarClose.addEventListener('click', function () { setSidebarOpen(false); });

    const scrim = $('#sidebar-scrim');
    if (scrim) scrim.addEventListener('click', function () { setSidebarOpen(false); });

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
      syncSidebarScrim();
      if (JA.runtime.editor) JA.runtime.editor.layout();
    });

    document.addEventListener('keydown', function (event) {
      const target = event.target;
      const tag = target && target.tagName ? target.tagName.toLowerCase() : '';
      const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || (target && target.isContentEditable);

      // Ctrl/Cmd + K : palette de commandes
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (isCmdOpen()) closeCmdPalette();
        else openCmdPalette();
        return;
      }

      if (isCmdOpen()) return;

      // Ctrl/Cmd + B : programme
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        toggleSidebar();
        return;
      }

      // Ctrl/Cmd + J : tuteur IA
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'j') {
        event.preventDefault();
        if (JA.AI) JA.AI.toggle();
        return;
      }

      // Ctrl + ~ / Ctrl + ` (et Ctrl + ² sur AZERTY) : ouvrir/fermer le terminal (comme VS Code)
      if (
        (event.ctrlKey || event.metaKey) && !event.altKey &&
        (event.code === 'Backquote' || event.key === '`' || event.key === '~' || event.key === '²')
      ) {
        if (JA.isSettingsOpen && JA.isSettingsOpen()) return;
        if (typeof JA.toggleTerminal === 'function') {
          event.preventDefault();
          JA.toggleTerminal();
          return;
        }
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
        setSearchOpen(true);
        if (JA.focusSearch) JA.focusSearch();
        return;
      }

      if (event.key === 'Escape') {
        if (searchWrap && searchWrap.classList.contains('is-open')) {
          setSearchOpen(false);
          return;
        }
        if (palettePopover && !palettePopover.hidden) {
          setPalettePopoverOpen(false);
          return;
        }
        if (projectPopover && !projectPopover.hidden) {
          projectPopover.hidden = true;
          if (btnProjectMenu) btnProjectMenu.setAttribute('aria-expanded', 'false');
          return;
        }
        if (JA.AI && JA.AI.dismissPopovers && JA.AI.dismissPopovers()) {
          return;
        }
        if (JA.AI && JA.AI.hasQuickPopupOpen()) {
          JA.AI.hideQuickPopup();
          return;
        }
        if (JA.isSettingsOpen && JA.isSettingsOpen()) {
          JA.closeSettings();
          return;
        }
        if (JA.isShortcutsOpen && JA.isShortcutsOpen()) {
          JA.closeShortcuts();
          return;
        }
        if (JA.AI && JA.AI.isOpen()) {
          JA.AI.close();
          return;
        }
        const pane = $('#playground-pane');
        if (pane && pane.classList.contains('is-maximized')) {
          toggleEditorMax();
          return;
        }
        if (!JA.state.sidebarCollapsed) {
          setSidebarOpen(false);
        }
      }
    });
  }

  JA.setWorkspaceMode = function (mode, opts) {
    opts = opts || {};
    const valid = ['course', 'split', 'studio'].indexOf(mode) !== -1 ? mode : 'split';
    JA.state.workspaceMode = valid;
    const app = $('#app');
    if (app) app.dataset.workspaceMode = valid;
    if (valid !== 'studio') {
      const pane = $('#playground-pane');
      if (pane && pane.classList.contains('is-maximized')) {
        pane.classList.remove('is-maximized');
      }
    }
    JA.$$('[data-workspace-mode]').forEach(function (btn) {
      const on = btn.dataset.workspaceMode === valid;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    if (valid !== 'course' && JA.runtime.editor) {
      requestAnimationFrame(function () { JA.runtime.editor.layout(); });
    }
    if (JA.AI && JA.AI.isOpen()) JA.AI.syncPlacement();
    if (!opts.silent) JA.saveSoon();
  };

  /* ---------------------- Guide rapide & raccourcis ------------------------ */
  const SHORTCUTS_KEY = 'java-academy:shortcuts-guide-dismissed:v1';

  function isShortcutsOpen() {
    const modal = $('#shortcuts-modal');
    return !!(modal && !modal.hidden);
  }
  JA.isShortcutsOpen = isShortcutsOpen;

  function openShortcuts() {
    const modal = $('#shortcuts-modal');
    if (!modal) return;
    const cb = $('#shortcuts-dont-show');
    if (cb) {
      try { cb.checked = localStorage.getItem(SHORTCUTS_KEY) === '1'; } catch (_e) { cb.checked = false; }
    }
    modal.hidden = false;
    const ok = $('#btn-shortcuts-ok');
    if (ok) ok.focus();
  }
  JA.openShortcuts = openShortcuts;

  function closeShortcuts() {
    const modal = $('#shortcuts-modal');
    if (!modal || modal.hidden) return;
    const cb = $('#shortcuts-dont-show');
    if (cb) {
      try {
        if (cb.checked) localStorage.setItem(SHORTCUTS_KEY, '1');
        else localStorage.removeItem(SHORTCUTS_KEY);
      } catch (_e) { /* ignore */ }
    }
    modal.hidden = true;
  }
  JA.closeShortcuts = closeShortcuts;

  function initShortcutsGuide() {
    const modal = $('#shortcuts-modal');
    if (!modal) return;
    const closeBtn = $('#btn-shortcuts-close');
    const okBtn = $('#btn-shortcuts-ok');
    if (closeBtn) closeBtn.addEventListener('click', closeShortcuts);
    if (okBtn) okBtn.addEventListener('click', closeShortcuts);
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeShortcuts();
    });

    let dismissed = false;
    try { dismissed = localStorage.getItem(SHORTCUTS_KEY) === '1'; } catch (_e) { /* ignore */ }
    if (!dismissed) {
      const delay = document.documentElement.classList.contains('from-landing') ? 540 : 180;
      setTimeout(openShortcuts, delay);
    }
  }

  /* ---------------------------------- Init --------------------------------- */
  function init() {
    JA.loadState();
    applyTheme();
    applyTypography();

    setSidebarOpen(!JA.state.sidebarCollapsed);
    JA.setWorkspaceMode(JA.state.workspaceMode || 'split', { silent: true });

    const wsSwitch = $('#workspace-switch');
    if (wsSwitch) {
      wsSwitch.addEventListener('click', function (event) {
        const btn = event.target.closest('[data-workspace-mode]');
        if (btn) JA.setWorkspaceMode(btn.dataset.workspaceMode);
      });
    }

    const main = $('#main');
    if (main && JA.state.courseWidth) {
      main.style.setProperty('--course-width', (JA.state.courseWidth * 100).toFixed(2) + '%');
    }

    const hashInfo = applyHash();

    JA.renderSidebar();
    JA.renderCourse();
    initShortcutsGuide();
    JA.initSearch();
    JA.initPlayground();
    JA.initCourse();
    JA.initExecution();
    if (JA.AI && JA.AI.init) JA.AI.init(JA.AI_OPTIONS);
    initCommandPalette();
    bindGlobalUI();
    initResizer();
    switchMobileView('course');
    JA.updateHash();

    window.addEventListener('storage', function (ev) {
      if (ev.key !== 'academy:appearance:v1' && ev.key !== 'academy:theme:v1') return;
      try {
        const g = JSON.parse(ev.newValue || 'null');
        if (!g || typeof g !== 'object') return;
        if (g.palette && JA.PALETTES[g.palette]) {
          JA.state.palette = g.palette;
          JA.state.theme = JA.PALETTES[g.palette].theme;
        }
        if (g.monoFont && JA.MONO_FONTS[g.monoFont]) JA.state.monoFont = g.monoFont;
        if (typeof g.editorFontSize === 'number') JA.state.editorFontSize = JA.clamp(Math.round(g.editorFontSize), 12, 16);
        if (typeof g.codeColor === 'boolean') JA.state.codeColor = g.codeColor;
        applyTheme();
        applyTypography();
      } catch (_e) { /* ignore */ }
    });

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
