/* ==========================================================================
   Bases de Données Avancées : État & cours (contrat 100 % identique à state.js)
   Permet de réutiliser directement js/course.js, js/search.js, js/ai-tutor.js
   et js/app.js sans aucune duplication ni divergence de design.
   ========================================================================== */
(function (JA) {
  'use strict';

  const md = window.JavaMarkdown;

  /* ------------------------------ Utilitaires ------------------------------ */
  JA.md = md;
  JA.escapeHtml = md.escapeHtml;
  JA.$ = function (selector, root) { return (root || document).querySelector(selector); };
  JA.$$ = function (selector, root) { return Array.from((root || document).querySelectorAll(selector)); };
  JA.pad2 = function (n) { return String(n).padStart(2, '0'); };
  JA.clamp = function (value, min, max) { return Math.max(min, Math.min(max, value)); };

  JA.normalize = function (str) {
    return String(str == null ? '' : str)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  };

  JA.normalizeNewlines = function (text) {
    return String(text == null ? '' : text).replace(/\r\n?/g, '\n');
  };

  JA.baseName = function (filePath) {
    const parts = String(filePath || '').split('/');
    return parts[parts.length - 1] || '';
  };

  JA.dirName = function (filePath) {
    const parts = String(filePath || '').split('/');
    if (parts.length <= 1) return '';
    return parts.slice(0, -1).join('/');
  };

  JA.cleanPath = function (raw) {
    if (typeof raw !== 'string') return '';
    const parts = raw.replace(/\\/g, '/').trim().replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
    for (let i = 0; i < parts.length; i++) {
      if (parts[i] === '.' || parts[i] === '..' || !/^[A-Za-z0-9._-]+$/.test(parts[i])) return '';
    }
    return parts.join('/');
  };

  JA.collectParentFolders = function (paths) {
    const set = new Set();
    (paths || []).forEach(function (p) {
      const parts = String(p || '').split('/');
      for (let i = 1; i < parts.length; i++) set.add(parts.slice(0, i).join('/'));
    });
    return Array.from(set).sort();
  };

  JA.debounce = function (fn, wait) {
    let timer = null;
    return function () {
      const args = arguments;
      const ctx = this;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(ctx, args); }, wait);
    };
  };

  JA.copyText = async function (text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_e) { /* fallback */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (_e) {
      return false;
    }
  };

  JA.toast = function (message, duration) {
    const el = JA.$('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('is-visible');
    clearTimeout(JA.runtime.toastTimer);
    JA.runtime.toastTimer = setTimeout(function () {
      el.classList.remove('is-visible');
    }, duration || 2400);
  };

  /* --------------------------- Palettes (exactes) -------------------------- */
  JA.PALETTES = {
    obsidian: { theme: 'dark', label: 'Obsidian' },
    roast: { theme: 'dark', label: 'Roast' },
    forest: { theme: 'dark', label: 'Forest' },
    midnight: { theme: 'dark', label: 'Midnight' },
    dusk: { theme: 'dark', label: 'Dusk' },
    carbon: { theme: 'dark', label: 'Carbon' },
    solar: { theme: 'dark', label: 'Solar' },
    wine: { theme: 'dark', label: 'Wine' },
    lagoon: { theme: 'dark', label: 'Lagoon' },
    ember: { theme: 'dark', label: 'Ember' },
    synthwave: { theme: 'dark', label: 'Synthwave' },
    matcha: { theme: 'dark', label: 'Matcha' },
    cyber: { theme: 'dark', label: 'Cyber' },
    nordic: { theme: 'dark', label: 'Nordic' },
    daylight: { theme: 'light', label: 'Daylight' },
    cahier: { theme: 'light', label: 'Cahier' },
    sage: { theme: 'light', label: 'Sage' },
    mist: { theme: 'light', label: 'Mist' },
    blush: { theme: 'light', label: 'Blush' },
    chalk: { theme: 'light', label: 'Chalk' },
    honey: { theme: 'light', label: 'Honey' },
    lilac: { theme: 'light', label: 'Lilac' },
    coral: { theme: 'light', label: 'Coral' },
    orchid: { theme: 'light', label: 'Orchid' },
    latte: { theme: 'light', label: 'Latte' },
    mint: { theme: 'light', label: 'Mint' },
    cyberlight: { theme: 'light', label: 'Cyber Light' },
    sunset: { theme: 'light', label: 'Sunset' }
  };

  JA.MONO_FONTS = {
    'ibm-plex': {
      label: 'IBM Plex Mono',
      note: 'Précis & éditorial',
      stack: "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
      ligatures: false
    },
    'source-code': {
      label: 'Source Code Pro',
      note: 'Aéré & équilibré',
      stack: "'Source Code Pro', ui-monospace, SFMono-Regular, Menlo, monospace",
      ligatures: false
    },
    'fira-code': {
      label: 'Fira Code',
      note: 'Avec ligatures -> !=',
      stack: "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace",
      ligatures: true
    },
    'jetbrains': {
      label: 'JetBrains Mono',
      note: 'Compact & dense',
      stack: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
      ligatures: false
    },
    'basically-a-mono': {
      label: 'Basically A Mono',
      note: 'Géométrique & net',
      stack: "'Basically A Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
      ligatures: false
    }
  };

  JA.getMonoFontSpec = function () {
    const id = JA.state && JA.MONO_FONTS[JA.state.monoFont] ? JA.state.monoFont : 'ibm-plex';
    return JA.MONO_FONTS[id];
  };

  /* --------------------------- Configuration BDD --------------------------- */
  const STORAGE_KEY = 'bdd-academy:state:v1';
  const ONBOARDING_KEY = 'bdd-academy:onboarding-dismissed:v1';
  JA.STORAGE_KEY = STORAGE_KEY;
  JA.ONBOARDING_KEY = ONBOARDING_KEY;
  JA.DEFAULT_SETTINGS = { provider: 'local' };

  JA.AI_OPTIONS = {
    subject: 'base-de-donnees',
    defaultTitle: 'Bases de Données Avancées',
    chatStorageKey: 'bdd-academy:ai-chat:v1'
  };

  JA.isOnboardingDismissed = function () {
    try { return localStorage.getItem(ONBOARDING_KEY) === '1'; } catch (_e) { return true; }
  };

  JA.dismissOnboarding = function () {
    try { localStorage.setItem(ONBOARDING_KEY, '1'); } catch (_e) { /* ignore */ }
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
        return {
          id: 'exam2026-q' + (idx + 1) + '-td-examen',
          title: item.title,
          dataset: 'caserne',
          content: '## L’essentiel\n\n:::enonce Énoncé officiel (Session Principale 2025-2026)\n' + item.statement + '\n:::\n\n## Corrigé détaillé\n\n:::correction Correction\n' + item.correction + '\n:::',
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

  JA.COURSE = buildCourse();
  JA.exampleMap = new Map();
  JA.topicMap = new Map();

  JA.COURSE.forEach(function (ch, ci) {
    ch._index = ci;
    ch.number = Number(ch.number) || ci + 1;
    ch.id = ch.id || ('ch' + ch.number);
    ch.pillarMeta = JA.pillarFor(ch.number);
    ch.duration = ch.duration || '2 h';
    ch.description = ch.description || '';
    ch.topics = Array.isArray(ch.topics) ? ch.topics : [];
    ch.topics.forEach(function (topic, ti) {
      topic.id = topic.id || (ch.id + '-t' + (ti + 1));
      topic.chapterId = ch.id;
      topic._index = ti;
      topic.examples = Array.isArray(topic.examples) ? topic.examples : [];
      JA.topicMap.set(topic.id, { topic: topic, chapter: ch });
      topic.examples.forEach(function (ex, ei) {
        if (!ex.id) ex.id = topic.id + '-ex' + (ei + 1);
        JA.exampleMap.set(ex.id, { example: ex, chapter: ch, topic: topic, index: ei });
      });
    });
  });

  JA.currentChapter = function () {
    return JA.COURSE[JA.state.chapterIndex] || JA.COURSE[0] || null;
  };

  JA.currentTopic = function () {
    const ch = JA.currentChapter();
    if (!ch) return null;
    return ch.topics.find(function (t) { return t.id === JA.state.activeTopicId; }) || ch.topics[0] || null;
  };

  JA.findChapterIndex = function (chapterId) {
    return JA.COURSE.findIndex(function (ch) { return ch.id === chapterId; });
  };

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
    explorerOpen: false, // aperçu rapide du schéma (bouton « Schéma »)
    explorerWidth: null,
    consoleHeight: 260,
    consoleCollapsed: false,
    stdinOpen: false,
    openChapters: {},
    courseWidth: null,
    focusMode: true,
    revisionMode: false,
    expandedTopics: {},
    projectName: 'entreprise',
    dataset: 'entreprise',
    labTab: 'schema', // 'schema' | 'results' | 'check'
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
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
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
    st.explorerOpen = typeof s.explorerOpen === 'boolean' ? s.explorerOpen : false;
    st.explorerWidth = Number.isFinite(Number(s.explorerWidth)) ? JA.clamp(Math.round(Number(s.explorerWidth)), 176, 340) : null;
    st.consoleHeight = Number.isFinite(Number(s.consoleHeight)) ? JA.clamp(Math.round(Number(s.consoleHeight)), 140, 520) : 260;
    st.consoleCollapsed = typeof s.consoleCollapsed === 'boolean' ? s.consoleCollapsed : false;
    st.courseWidth = Number.isFinite(Number(s.courseWidth)) ? JA.clamp(Number(s.courseWidth), 0.28, 0.72) : null;
    st.focusMode = s.focusMode !== false;
    st.revisionMode = Boolean(s.revisionMode);
    st.openChapters = (s.openChapters && typeof s.openChapters === 'object') ? Object.assign({}, s.openChapters) : {};
    st.expandedTopics = (s.expandedTopics && typeof s.expandedTopics === 'object') ? Object.assign({}, s.expandedTopics) : {};

    st.dataset = (s.dataset && window.BDD_DATASETS && window.BDD_DATASETS[s.dataset]) ? s.dataset : 'entreprise';
    st.projectName = st.dataset;
    st.labTab = ['schema', 'results'].indexOf(s.labTab) !== -1 ? s.labTab : 'schema';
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
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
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
        labTab: st.labTab,
        sqlQuery: st.sqlQuery
      }));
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

  JA.saveSoon = function () {
    clearTimeout(JA.runtime.saveTimer);
    JA.runtime.saveTimer = setTimeout(JA.saveState, 350);
  };

  JA.getProgress = function () {
    const doneSet = new Set(JA.state.completed);
    let total = 0;
    let done = 0;
    JA.COURSE.forEach(function (ch) {
      total += ch.topics.length;
      ch.topics.forEach(function (t) {
        if (doneSet.has(t.id)) done++;
      });
    });
    return { done: done, total: total, percent: total ? Math.round((done / total) * 100) : 0, set: doneSet };
  };

  JA.countChapterDone = function (ch, set) {
    const s = set || new Set(JA.state.completed);
    let n = 0;
    ch.topics.forEach(function (t) { if (s.has(t.id)) n++; });
    return n;
  };

  JA.isChapterComplete = function (ch, set) {
    return ch.topics.length > 0 && JA.countChapterDone(ch, set) === ch.topics.length;
  };
})(window.JA = window.JA || {});
