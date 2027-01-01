/* ==========================================================================
   Bases de Données Avancées — État spécifique au cours BDD, TD/TP & persistance
   Dépend de js/core/runtime.js (utilitaires, palettes, polices, progression).
   ========================================================================== */
(function (JA) {
  'use strict';

  /* --------------------------- Configuration BDD --------------------------- */
  const STORAGE_KEY = 'bdd-academy:state:v1';
  const USER_DBS_KEY = 'bdd-academy:user-dbs:v1';
  const ONBOARDING_KEY = 'bdd-academy:onboarding-dismissed:v1';
  JA.STORAGE_KEY = STORAGE_KEY;
  JA.USER_DBS_KEY = USER_DBS_KEY;
  JA.ONBOARDING_KEY = ONBOARDING_KEY;
  JA.SAVE_DEBOUNCE_MS = 350;
  JA.DEFAULT_SETTINGS = { provider: 'local' };

  JA.AI_OPTIONS = {
    subject: 'base-de-donnees',
    defaultTitle: 'Bases de Données Avancées',
    chatStorageKey: 'bdd-academy:ai-chat:v1'
  };

  /* ------------------------- Normalisation du cours ------------------------ */
  JA.pillarFor = function (number) {
    if (number <= 2) return { id: 'fondamentaux', label: 'Pilier 1 · SI & Modélisation' };
    if (number <= 5) return { id: 'sql', label: 'Pilier 2 · SQL & Programmation' };
    return { id: 'nosql', label: 'Pilier 3 · NoSQL & Examen' };
  };

  function tdToTopic(td) {
    const parts = ['## L’essentiel\n\n' + td.summary];
    (td.exercises || []).forEach(function (ex) {
      parts.push(
        '## ' + ex.title + '\n\n' +
        ':::enonce Énoncé\n' + ex.statement + '\n:::\n\n' +
        ':::correction Correction\n' + ex.correction + '\n:::'
      );
    });
    return {
      id: td.id + '-td-examen',
      title: td.title,
      content: parts.join('\n\n'),
      examples: []
    };
  }

  function tpToTopic(tp) {
    const parts = ['## L’essentiel\n\n' + tp.summary];
    const examples = [];
    const lang = tp.id === 'tp7' ? 'mongodb' : 'sql';
    (tp.tasks || []).forEach(function (task, i) {
      parts.push('## ' + task.title + '\n\n:::enonce Énoncé\n' + task.statement + '\n:::');
      const isRunnable = task.runnable !== undefined ? task.runnable : tp.runnable;
      examples.push({
        id: tp.id + '-ex-' + (i + 1),
        title: task.title,
        file: tp.id + '_' + (i + 1) + (lang === 'mongodb' ? '.mongodb' : '.sql'),
        lang: lang,
        code: task.query || '',
        dataset: tp.dataset || 'entreprise',
        runnable: isRunnable,
        exercise: Boolean(isRunnable && task.query),
        statement: task.statement,
        note: isRunnable
          ? 'Cliquez sur Exécuter pour visualiser le résultat dans le Lab SQL (base « ' + (tp.dataset || 'entreprise') + ' »).'
          : 'Script MySQL procédural / MongoDB à étudier ou copier vers Workbench / mongosh.'
      });
    });
    return {
      id: tp.id + '-td-examen',
      title: tp.title,
      dataset: tp.dataset || 'entreprise',
      content: parts.join('\n\n'),
      examples: examples
    };
  }

  function buildCourse() {
    const rawChapters = Array.isArray(window.BDD_CHAPTERS) ? window.BDD_CHAPTERS.slice() : [];
    const tds = Array.isArray(window.BDD_TDS) ? window.BDD_TDS : [];
    const tps = Array.isArray(window.BDD_TPS) ? window.BDD_TPS : [];
    const exams = Array.isArray(window.BDD_EXAMS) ? window.BDD_EXAMS : [];

    const tdMap = { ch1: [tds[0]].filter(Boolean), ch2: [tds[1], tds[2]].filter(Boolean) };
    const tpMap = {
      ch3: [tps[0], tps[1]].filter(Boolean),
      ch5: [tps[2], tps[3], tps[4], tps[5]].filter(Boolean),
      ch6: [tps[6]].filter(Boolean)
    };

    const chapters = rawChapters.sort(function (a, b) { return (a.number || 0) - (b.number || 0); }).map(function (ch) {
      const topics = (ch.topics || []).map(function (t) {
        const examples = [];
        if (t.sampleQuery) {
          examples.push({
            id: t.id + '-sql',
            title: 'Atelier SQL : ' + t.title,
            file: t.id + '.sql',
            lang: 'sql',
            code: t.sampleQuery,
            dataset: t.dataset || 'entreprise',
            runnable: true,
            note: 'Exécutable en direct dans le Lab SQL (base « ' + (t.dataset || 'entreprise') + ' »).'
          });
        }
        return {
          id: t.id,
          title: t.title,
          content: t.content || '',
          dataset: t.dataset || 'entreprise',
          examples: examples
        };
      });

      (tdMap[ch.id] || []).forEach(function (td) { topics.push(tdToTopic(td)); });
      (tpMap[ch.id] || []).forEach(function (tp) { topics.push(tpToTopic(tp)); });

      return {
        id: ch.id,
        number: ch.number,
        title: ch.title,
        duration: ch.duration || '2 h 00',
        description: ch.description || '',
        topics: topics
      };
    });

    if (exams.length) {
      const ex = exams[0];
      const examTopics = (ex.exercises || []).map(function (item, idx) {
        const examples = item.sampleQuery ? [{
          id: 'exam2026-ex-' + (idx + 1),
          title: 'Exécuter sur la base Caserne (Examen 2026)',
          file: 'caserne_examen.sql',
          lang: 'sql',
          code: item.sampleQuery,
          dataset: 'caserne',
          runnable: true,
          exercise: true,
          statement: item.statement,
          note: 'Teste les requêtes UPDATE, DELETE et JOIN de l’exercice 3 sur la base Caserne.'
        }] : [];
        const examSourceBlock = idx === 0
          ? '\n\n:::source Sujets officiels PDF · Examens BDA 2025-2026\n' +
            '- assets/bdd/tds/exam-normale-2026-p1.webp | Examen Normale BDA 2025-2026 (Page 1 : Cours & Merise)\n' +
            '- assets/bdd/tds/exam-normale-2026-p2.webp | Examen Normale BDA 2025-2026 (Page 2 : SQL Caserne)\n' +
            '- assets/bdd/tds/exam-normale-2026-p3.webp | Examen Normale BDA 2025-2026 (Page 3 : Requêtes SQL)\n' +
            '- assets/bdd/tds/exam-ratt-2026-p1.webp | Examen Rattrapage BD 2025-2026 (Page 1)\n:::'
          : '';
        return {
          id: 'exam2026-q' + (idx + 1) + '-td-examen',
          title: item.title,
          dataset: 'caserne',
          content: '## L’essentiel\n\n:::enonce Énoncé officiel (Session Principale 2025-2026)\n' + item.statement + '\n:::\n\n## Corrigé détaillé\n\n:::correction Correction\n' + item.correction + '\n:::' + examSourceBlock,
          examples: examples
        };
      });

      chapters.push({
        id: 'ch7',
        number: 7,
        title: 'Examen Normale BDA 2025-2026',
        duration: '2 h 00',
        description: ex.session + ' : sujet complet corrigé (Questions de cours, Merise Cabinet Médical, SQL Caserne).',
        topics: examTopics
      });
    }

    return chapters;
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
    explorerOpen: true, // explorateur BDD & scripts SQL (Ctrl+E)
    explorerWidth: 215,
    consoleHeight: 280,
    consoleCollapsed: false,
    stdinOpen: false,
    openChapters: {},
    courseWidth: null,
    focusMode: true,
    revisionMode: false,
    expandedTopics: {},
    projectName: 'entreprise',
    dataset: 'entreprise',
    sqlEngine: 'sqlite',
    labTab: 'terminal', // 'terminal' | 'results' | 'schema' | 'history' | 'check'
    sqlQuery: '',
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
    openPillars: { fondamentaux: true, sql: true, nosql: true }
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

    st.sidebarCollapsed = typeof s.sidebarCollapsed === 'boolean' ? s.sidebarCollapsed : true;
    st.sidebarFilter = ['all', 'todo', 'checkpoint'].indexOf(s.sidebarFilter) !== -1 ? s.sidebarFilter : 'all';
    st.workspaceMode = ['course', 'split', 'studio'].indexOf(s.workspaceMode) !== -1 ? s.workspaceMode : 'split';
    st.explorerOpen = typeof s.explorerOpen === 'boolean' ? s.explorerOpen : true;
    st.explorerWidth = Number.isFinite(Number(s.explorerWidth)) ? JA.clamp(Math.round(Number(s.explorerWidth)), 176, 360) : 215;
    st.consoleHeight = Number.isFinite(Number(s.consoleHeight)) ? JA.clamp(Math.round(Number(s.consoleHeight)), 140, 520) : 260;
    st.consoleCollapsed = typeof s.consoleCollapsed === 'boolean' ? s.consoleCollapsed : false;
    st.courseWidth = Number.isFinite(Number(s.courseWidth)) ? JA.clamp(Number(s.courseWidth), 0.28, 0.72) : null;
    st.focusMode = s.focusMode !== false;
    st.revisionMode = Boolean(s.revisionMode);
    st.openChapters = (s.openChapters && typeof s.openChapters === 'object') ? Object.assign({}, s.openChapters) : {};
    st.expandedTopics = (s.expandedTopics && typeof s.expandedTopics === 'object') ? Object.assign({}, s.expandedTopics) : {};

    let customDbs = null;
    try {
      const rawDbs = JA.auth && JA.auth.readScoped ? JA.auth.readScoped(localStorage, USER_DBS_KEY) : localStorage.getItem(USER_DBS_KEY);
      const parsedDbs = JSON.parse(rawDbs || 'null');
      if (parsedDbs && parsedDbs.customDbs && typeof parsedDbs.customDbs === 'object') {
        customDbs = parsedDbs.customDbs;
      }
    } catch (_e) { /* ignore */ }

    const hasDataset = Boolean(
      s.dataset && (
        (window.BDD_DATASETS && window.BDD_DATASETS[s.dataset]) ||
        (customDbs && customDbs[s.dataset])
      )
    );
    st.dataset = hasDataset ? s.dataset : 'entreprise';
    st.projectName = st.dataset;
    st.sqlEngine = s.sqlEngine === 'mysql' ? 'mysql' : 'sqlite';
    st.labTab = ['terminal', 'results', 'schema', 'history'].indexOf(s.labTab) !== -1 ? s.labTab : 'terminal';
    st.sqlQuery = typeof s.sqlQuery === 'string' ? s.sqlQuery : '';

    const ch = JA.COURSE[st.chapterIndex];
    if (ch) {
      st.openChapters[ch.id] = true;
      const valid = ch.topics.some(function (t) { return t.id === s.activeTopicId; });
      st.activeTopicId = valid ? s.activeTopicId : ((ch.topics[0] && ch.topics[0].id) || null);
    }
    st.mobileView = 'course';
    st.running = false;
  };

  JA.saveState = function () {
    try {
      const st = JA.state;
      const serialized = JSON.stringify({
        chapterIndex: st.chapterIndex,
        activeTopicId: st.activeTopicId,
        completed: st.completed,
        theme: st.theme,
        palette: st.palette,
        monoFont: st.monoFont,
        editorFontSize: st.editorFontSize,
        codeColor: st.codeColor,
        sidebarCollapsed: st.sidebarCollapsed,
        sidebarFilter: st.sidebarFilter,
        workspaceMode: st.workspaceMode,
        explorerOpen: st.explorerOpen,
        explorerWidth: st.explorerWidth,
        consoleHeight: st.consoleHeight,
        consoleCollapsed: st.consoleCollapsed,
        openChapters: st.openChapters,
        courseWidth: st.courseWidth,
        focusMode: st.focusMode,
        revisionMode: st.revisionMode,
        expandedTopics: st.expandedTopics,
        dataset: st.dataset,
        sqlEngine: st.sqlEngine || 'sqlite',
        labTab: st.labTab,
        sqlQuery: st.sqlQuery
      });
      if (JA.auth && JA.auth.writeScoped) JA.auth.writeScoped(localStorage, STORAGE_KEY, serialized);
      else localStorage.setItem(STORAGE_KEY, serialized);
      const sharedAppearance = JSON.stringify({
        palette: st.palette,
        theme: st.theme,
        monoFont: st.monoFont,
        editorFontSize: st.editorFontSize,
        codeColor: st.codeColor
      });
      localStorage.setItem('academy:appearance:v1', sharedAppearance);
      localStorage.setItem('academy:theme:v1', sharedAppearance);
    } catch (_e) { /* quota */ }
  };
})(window.JA = window.JA || {});
