/* ==========================================================================
   COO en UML (M353) — État spécifique au cours, TD/TP & persistance scoped
   Dépend de js/core/runtime.js (utilitaires, palettes, polices, progression).
   ========================================================================== */
(function (JA) {
  'use strict';

  const STORAGE_KEY = 'uml-academy:state:v1';
  const MODELS_KEY = 'uml-academy:models:v1';
  const ONBOARDING_KEY = 'uml-academy:onboarding-dismissed:v1';

  JA.STORAGE_KEY = STORAGE_KEY;
  JA.MODELS_KEY = MODELS_KEY;
  JA.ONBOARDING_KEY = ONBOARDING_KEY;
  JA.SAVE_DEBOUNCE_MS = 350;
  JA.DEFAULT_SETTINGS = { provider: 'local' };

  JA.AI_OPTIONS = {
    subject: 'coo-uml',
    defaultTitle: 'COO en UML (M353)',
    chatStorageKey: 'uml-academy:ai-chat:v1',
    getExtraContext: function () {
      if (JA.UmlWorkbench && typeof JA.UmlWorkbench.getAiContext === 'function') {
        return JA.UmlWorkbench.getAiContext();
      }
      return '';
    }
  };

  /* ------------------------- Normalisation du cours ------------------------ */
  JA.pillarFor = function (number) {
    if (number <= 2) return { id: 'fondamentaux', label: 'Pilier 1 · Fondamentaux & Besoins' };
    if (number <= 3) return { id: 'statique', label: 'Pilier 2 · Modélisation Statique' };
    return { id: 'dynamique', label: 'Pilier 3 · Modélisation Dynamique' };
  };

  function getExerciseStarter(modelId) {
    const map = (window.UML_MODELS && window.UML_MODELS.exercises) || {};
    return map[modelId] || null;
  }

  function tdToTopic(td) {
    const badge = td.official
      ? 'Corrigé officiel issu des PDF du module M353.'
      : 'Série officielle sans corrigé PDF dans l’archive : les corrections proposées sont **non officielles** et à vérifier selon les conventions vues en séance.';
    const parts = ['## L’essentiel\n\n' + td.summary + '\n\n' + badge];
    const examples = [];
    (td.exercises || []).forEach(function (ex, idx) {
      const corrLabel = td.official ? 'Correction officielle (PDF)' : 'Proposition de corrigé (non officielle)';
      parts.push(
        '## ' + ex.title + '\n\n' +
        ':::enonce Énoncé\n' + ex.statement + '\n:::\n\n' +
        ':::correction ' + corrLabel + '\n' + ex.correction + '\n:::'
      );
      const model = ex.modelId ? getExerciseStarter(ex.modelId) : null;
      if (model) {
        examples.push({
          id: ex.id || (td.id + '-ex-' + (idx + 1)),
          title: 'Atelier UML : ' + ex.title,
          file: (ex.modelId || td.id) + '.uml',
          lang: 'uml',
          code: model.starter,
          modelId: ex.modelId,
          exercise: true,
          official: Boolean(td.official),
          statement: ex.statement,
          note: 'Charge le modèle de départ dans l’Atelier UML avec vérification automatique des règles structurelles.'
        });
      }
    });
    return {
      id: td.id + '-td-examen',
      title: td.title,
      content: parts.join('\n\n'),
      examples: examples
    };
  }

  function tpToTopic(tp) {
    const badge = tp.official
      ? 'Éléments de réponse issus du corrigé PDF officiel (TP1 & TP2).'
      : 'Compte rendu à rendre sans corrigé PDF officiel dans l’archive : la solution proposée est **non officielle** et à vérifier selon les consignes du Pr. El Mhouti.';
    const parts = ['## L’essentiel\n\n' + tp.summary + '\n\n' + badge];
    const examples = [];
    (tp.tasks || []).forEach(function (task, idx) {
      const corrLabel = tp.official ? 'Correction officielle (PDF)' : 'Proposition de corrigé (non officielle)';
      parts.push(
        '## ' + task.title + '\n\n' +
        ':::enonce Énoncé\n' + task.statement + '\n:::\n\n' +
        ':::correction ' + corrLabel + '\n' + task.correction + '\n:::'
      );
      const model = task.modelId ? getExerciseStarter(task.modelId) : null;
      if (model) {
        examples.push({
          id: task.id || (tp.id + '-ex-' + (idx + 1)),
          title: 'Atelier UML : ' + task.title,
          file: (task.modelId || tp.id) + '.uml',
          lang: 'uml',
          code: model.starter,
          modelId: task.modelId,
          exercise: true,
          official: Boolean(tp.official),
          statement: task.statement,
          note: 'Modélisez dans l’Atelier UML puis cliquez sur Vérifier pour tester vos relations, cardinalités et fragments.'
        });
      }
    });
    return {
      id: tp.id + '-td-examen',
      title: tp.title,
      content: parts.join('\n\n'),
      examples: examples
    };
  }

  function buildCourse() {
    const rawChapters = Array.isArray(window.UML_CHAPTERS) ? window.UML_CHAPTERS.slice() : [];
    const tds = Array.isArray(window.UML_TDS) ? window.UML_TDS : [];
    const tps = Array.isArray(window.UML_TPS) ? window.UML_TPS : [];

    return rawChapters.sort(function (a, b) { return (a.number || 0) - (b.number || 0); }).map(function (ch) {
      const topics = (ch.topics || []).map(function (t) {
        const examples = [];
        if (t.sampleUml) {
          examples.push({
            id: t.id + '-uml',
            title: 'Atelier UML : ' + t.title,
            file: t.id + '.uml',
            lang: 'uml',
            code: t.sampleUml,
            modelId: t.modelId || t.id,
            note: 'Ouvre ce modèle dans l’Atelier UML pour le modifier et l’exporter en SVG/PNG (ou Squelette Java pour les classes).'
          });
        }
        return {
          id: t.id,
          title: t.title,
          content: t.content || '',
          examples: examples
        };
      });

      tds.filter(function (td) { return td.chapterId === ch.id; }).forEach(function (td) {
        topics.push(tdToTopic(td));
      });
      tps.filter(function (tp) { return tp.chapterId === ch.id; }).forEach(function (tp) {
        topics.push(tpToTopic(tp));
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
    workspaceMode: 'split',
    explorerOpen: false,
    explorerWidth: 205,
    consoleHeight: 380,
    consoleCollapsed: false,
    stdinOpen: false,
    openChapters: {},
    courseWidth: null,
    focusMode: true,
    revisionMode: false,
    expandedTopics: {},
    umlTab: 'canvas', // 'canvas' | 'preview' | 'check' | 'java' | 'guide'
    activeModelId: 'td1-ex1-borne',
    umlCode: '',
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
    consoleDrag: null,
    editor: null,
    openPillars: { fondamentaux: true, statique: true, dynamique: true }
  };

  JA.loadState = function () {
    let sharedPref = null;
    try {
      sharedPref = JSON.parse(localStorage.getItem('academy:appearance:v1') || localStorage.getItem('academy:theme:v1') || 'null');
      if (!sharedPref) {
        const jaSaved = JSON.parse(localStorage.getItem('java-academy:state:v1') || localStorage.getItem('bdd-academy:state:v1') || 'null');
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

    st.workspaceMode = (s.workspaceMode === 'course' || s.workspaceMode === 'split' || s.workspaceMode === 'studio') ? s.workspaceMode : 'split';
    st.explorerOpen = typeof s.explorerOpen === 'boolean' ? s.explorerOpen : false;
    st.explorerWidth = Number.isFinite(s.explorerWidth) ? JA.clamp(s.explorerWidth, 165, 340) : 205;
    st.consoleHeight = Number.isFinite(s.consoleHeight) ? JA.clamp(s.consoleHeight, 140, 620) : 380;
    st.consoleCollapsed = Boolean(s.consoleCollapsed);
    const rawCw = Number(s.courseWidth);
    st.courseWidth = (Number.isFinite(rawCw) && rawCw >= 0.25 && rawCw <= 0.75) ? rawCw : null;
    st.focusMode = typeof s.focusMode === 'boolean' ? s.focusMode : true;
    st.revisionMode = Boolean(s.revisionMode);
    st.openChapters = s.openChapters && typeof s.openChapters === 'object' ? s.openChapters : {};
    st.expandedTopics = s.expandedTopics && typeof s.expandedTopics === 'object' ? s.expandedTopics : {};
    st.umlTab = (s.umlTab === 'canvas' || s.umlTab === 'preview' || s.umlTab === 'check' || s.umlTab === 'java' || s.umlTab === 'guide') ? s.umlTab : 'canvas';
    st.activeModelId = typeof s.activeModelId === 'string' && s.activeModelId ? s.activeModelId : 'td1-ex1-borne';
    st.umlCode = typeof s.umlCode === 'string' ? s.umlCode : '';

    // Synchroniser depuis le hash URL (#ch2-cas-utilisation ou #td1-td-examen)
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
      workspaceMode: st.workspaceMode,
      explorerOpen: st.explorerOpen,
      explorerWidth: st.explorerWidth,
      consoleHeight: st.consoleHeight,
      consoleCollapsed: st.consoleCollapsed,
      courseWidth: st.courseWidth,
      focusMode: st.focusMode,
      revisionMode: st.revisionMode,
      openChapters: st.openChapters,
      expandedTopics: st.expandedTopics,
      umlTab: st.umlTab,
      activeModelId: st.activeModelId,
      umlCode: st.umlCode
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
})(window.JA);
