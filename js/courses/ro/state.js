/* ==========================================================================
   Recherche Opérationnelle (SMI-S5) : État du cours (mode cours seul)
   Dépend de js/core/runtime.js.
   ========================================================================== */
(function (JA) {
  'use strict';

  const STORAGE_KEY = 'ro-academy:state:v1';
  const ONBOARDING_KEY = 'ro-academy:onboarding-dismissed:v1';

  JA.STORAGE_KEY = STORAGE_KEY;
  JA.ONBOARDING_KEY = ONBOARDING_KEY;
  JA.SAVE_DEBOUNCE_MS = 350;
  JA.DEFAULT_SETTINGS = { provider: 'local' };

  JA.AI_OPTIONS = {
    subject: 'recherche-operationnelle',
    defaultTitle: 'Recherche Opérationnelle (SMI-S5)',
    chatStorageKey: 'ro-academy:ai-chat:v1',
    getExtraContext: function () {
      const ch = JA.currentChapter && JA.currentChapter();
      const topic = ch && (ch.topics || []).find(function (t) { return t.id === JA.state.activeTopicId; });
      if (!ch || !topic) return '';
      return 'Module : Recherche Opérationnelle (SMI-S5, FS Tétouan) · Cours mathématique sans labo de code.\n' +
        'Chapitre actif : ' + ch.number + '. ' + ch.title + '\n' +
        'Sujet actif : ' + topic.title;
    }
  };

  JA.pillarFor = function (number) {
    if (number <= 3) return { id: 'pl-simplexe', label: 'Pilier 1 · PL, Graphique & Simplexe' };
    if (number <= 5) return { id: 'dualite-plne', label: 'Pilier 2 · Dualité & Nombres Entiers' };
    return { id: 'graphes-exam', label: 'Pilier 3 · Graphes, Arbres & Examen' };
  };

  function buildCourse() {
    const rawChapters = Array.isArray(window.RO_CHAPTERS) ? window.RO_CHAPTERS.slice() : [];
    const tds = Array.isArray(window.RO_TDS) ? window.RO_TDS : [];

    return rawChapters
      .sort(function (a, b) { return (a.number || 0) - (b.number || 0); })
      .map(function (ch) {
        const topics = (ch.topics || []).map(function (t) {
          return {
            id: t.id,
            title: t.title,
            content: t.content || '',
            examples: []
          };
        });

        tds.filter(function (td) { return td.chapterId === ch.id; }).forEach(function (td) {
          topics.push({
            id: td.id + '-td-examen',
            title: td.title,
            content: td.content || '',
            examples: []
          });
        });

        return {
          id: ch.id,
          number: ch.number,
          title: ch.title,
          duration: ch.duration || '2 h 00',
          description: ch.description || '',
          topics: topics
        };
      });
  }

  JA.indexCourse(buildCourse());

  /* --------------------------------- État ---------------------------------- */
  JA.state = {
    chapterIndex: 0,
    activeTopicId: null,
    completed: [],
    theme: 'light',
    palette: 'daylight',
    monoFont: 'ibm-plex',
    editorFontSize: 13,
    codeColor: true,
    settings: Object.assign({}, JA.DEFAULT_SETTINGS),
    sidebarCollapsed: true,
    sidebarFilter: 'all',
    workspaceMode: 'course',
    openChapters: {},
    courseWidth: null,
    focusMode: true,
    revisionMode: false,
    expandedTopics: {},
    filesOrder: [],
    openTabs: [],
    activeTab: '',
    mobileView: 'course',
    running: false
  };

  JA.runtime = {
    localAvailable: true,
    hasEnvGroqKey: false,
    lastOutputText: '',
    searchResults: [],
    searchSelected: -1,
    saveTimer: null,
    spySuppressUntil: 0,
    toastTimer: null,
    dragState: null,
    editor: null,
    openPillars: { 'pl-simplexe': true, 'dualite-plne': true, 'graphes-exam': true }
  };

  JA.loadState = function () {
    let sharedPref = null;
    try {
      sharedPref = JSON.parse(localStorage.getItem('academy:appearance:v1') || localStorage.getItem('academy:theme:v1') || 'null');
      if (!sharedPref) {
        const jaSaved = JSON.parse(localStorage.getItem('java-academy:state:v1') || 'null');
        if (jaSaved) sharedPref = jaSaved;
      }
    } catch (_e) { /* ignore */ }

    let saved = null;
    try {
      const rawSaved = JA.auth && JA.auth.readScoped ? JA.auth.readScoped(localStorage, STORAGE_KEY) : localStorage.getItem(STORAGE_KEY);
      saved = JSON.parse(rawSaved || 'null');
    } catch (_e) {
      saved = null;
    }
    const s = saved && typeof saved === 'object' ? saved : {};
    const g = sharedPref && typeof sharedPref === 'object' ? sharedPref : {};
    const st = JA.state;

    st.chapterIndex = (Number.isInteger(s.chapterIndex) && s.chapterIndex >= 0 && s.chapterIndex < JA.COURSE.length) ? s.chapterIndex : 0;
    st.completed = Array.isArray(s.completed) ? s.completed.filter(function (id) { return JA.topicMap.has(id); }) : [];

    const pal = JA.PALETTES[g.palette] ? g.palette : (JA.PALETTES[s.palette] ? s.palette : 'daylight');
    st.palette = pal;
    st.theme = JA.PALETTES[pal].theme;

    st.monoFont = JA.MONO_FONTS[g.monoFont] ? g.monoFont : (JA.MONO_FONTS[s.monoFont] ? s.monoFont : 'ibm-plex');
    const fSize = Number.isFinite(Number(g.editorFontSize)) ? Number(g.editorFontSize) : Number(s.editorFontSize);
    st.editorFontSize = Number.isFinite(fSize) && fSize >= 12 ? JA.clamp(Math.round(fSize), 12, 16) : 13;
    st.codeColor = typeof g.codeColor === 'boolean' ? g.codeColor : (s.codeColor !== false);

    st.workspaceMode = 'course';
    st.focusMode = typeof s.focusMode === 'boolean' ? s.focusMode : true;
    st.revisionMode = Boolean(s.revisionMode);
    st.openChapters = s.openChapters && typeof s.openChapters === 'object' ? s.openChapters : {};
    st.expandedTopics = s.expandedTopics && typeof s.expandedTopics === 'object' ? s.expandedTopics : {};

    const hash = (location.hash || '').replace(/^#/, '');
    if (hash) {
      if (JA.topicMap.has(hash)) {
        const entry = JA.topicMap.get(hash);
        st.chapterIndex = entry.chapter._index;
        st.activeTopicId = hash;
      } else {
        const byCh = JA.COURSE.findIndex(function (c) { return c.id === hash; });
        if (byCh !== -1) st.chapterIndex = byCh;
      }
    }
    const ch = JA.COURSE[st.chapterIndex];
    if (ch && (!st.activeTopicId || !ch.topics.some(function (t) { return t.id === st.activeTopicId; }))) {
      st.activeTopicId = (ch.topics[0] && ch.topics[0].id) || null;
    }
  };

  JA.saveStateNow = function () {
    const st = JA.state;
    const payload = {
      chapterIndex: st.chapterIndex,
      activeTopicId: st.activeTopicId,
      completed: st.completed,
      theme: st.theme,
      palette: st.palette,
      monoFont: st.monoFont,
      editorFontSize: st.editorFontSize,
      codeColor: st.codeColor,
      focusMode: st.focusMode,
      revisionMode: st.revisionMode,
      openChapters: st.openChapters,
      expandedTopics: st.expandedTopics
    };
    try {
      const json = JSON.stringify(payload);
      if (JA.auth && JA.auth.writeScoped) JA.auth.writeScoped(localStorage, STORAGE_KEY, json);
      else localStorage.setItem(STORAGE_KEY, json);
      const appJson = JSON.stringify({
        palette: st.palette,
        theme: st.theme,
        monoFont: st.monoFont,
        editorFontSize: st.editorFontSize,
        codeColor: st.codeColor
      });
      localStorage.setItem('academy:appearance:v1', appJson);
      localStorage.setItem('academy:theme:v1', appJson);
    } catch (_e) { /* quota */ }
  };

  JA.saveState = function () {
    if (JA.runtime.saveTimer) clearTimeout(JA.runtime.saveTimer);
    JA.runtime.saveTimer = setTimeout(JA.saveStateNow, JA.SAVE_DEBOUNCE_MS);
  };

  JA.isOnboardingDismissed = function () {
    try { return localStorage.getItem(ONBOARDING_KEY) === '1'; } catch (_e) { return true; }
  };
  JA.dismissOnboarding = function () {
    try { localStorage.setItem(ONBOARDING_KEY, '1'); } catch (_e) { /* ignore */ }
  };

  // Pas de studio / labo de code dans le module mathématique RO
  JA.initPlayground = function () {};
  JA.initExecution = function () {};
})(window.JA);
