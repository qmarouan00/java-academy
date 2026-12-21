/* ==========================================================================
   Java Academy — État, constantes, données du cours et utilitaires partagés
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
    } catch (_e) { /* fallback ci-dessous */ }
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

  /* --------------------------- Playground par défaut ----------------------- */
  JA.DEFAULT_MAIN = `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);

        System.out.print("Entrez votre prénom : ");
        String prenom = sc.nextLine();

        System.out.println(DatabaseUtils.repeter("=", 42));
        System.out.println("Bonjour, " + prenom + " !");
        System.out.println("Bienvenue dans le playground Java Academy.");
        System.out.println(DatabaseUtils.repeter("=", 42));
    }
}
`;

  JA.DEFAULT_EXTRA = `/**
 * Fichier utilitaire : il est fusionné avec Main.java lors de l'exécution.
 * Une seule classe public par programme : DatabaseUtils reste package-private.
 */
class DatabaseUtils {

    /** Répète un texte un certain nombre de fois. */
    static String repeter(String texte, int fois) {
        return texte.repeat(Math.max(0, fois));
    }
}
`;

  JA.DEFAULT_STDIN = 'Yassine';
  JA.DEFAULT_EXPECTED =
    'Entrez votre prénom : ' + '='.repeat(42) + '\n' +
    'Bonjour, Yassine !\n' +
    'Bienvenue dans le playground Java Academy.\n' +
    '='.repeat(42) + '\n';

  JA.makeDefaultBaseline = function () {
    const files = {
      'Main.java': JA.DEFAULT_MAIN,
      'DatabaseUtils.java': JA.DEFAULT_EXTRA
    };
    return {
      exampleId: 'demo',
      title: 'Démo · Scanner & DatabaseUtils.java',
      files: Object.assign({}, files),
      order: ['Main.java', 'DatabaseUtils.java'],
      stdin: JA.DEFAULT_STDIN,
      expected: JA.DEFAULT_EXPECTED
    };
  };

  JA.DEFAULT_SETTINGS = {
    provider: 'auto',
    pistonUrl: 'https://emkc.org/api/v2/piston',
    pistonVersion: '15.0.2'
  };

  JA.TINY_PROGRAM = 'public class Main {\n    public static void main(String[] args) {\n        System.out.print("ok");\n    }\n}\n';

  const STORAGE_KEY = 'java-academy:state:v1';
  JA.STORAGE_KEY = STORAGE_KEY;

  /* ------------------------- Normalisation du cours ------------------------ */
  JA.pillarFor = function (number) {
    if (number <= 3) return { id: 'core', label: 'Pillar 1 · Core Java & POO' };
    if (number <= 6) return { id: 'advanced', label: 'Pillar 2 · Java avancé & données' };
    return { id: 'enterprise', label: 'Pillar 3 · Java entreprise & applications' };
  };

  JA.COURSE = (Array.isArray(window.JAVA_ACADEMY_CHAPTERS) ? window.JAVA_ACADEMY_CHAPTERS.slice() : [])
    .sort(function (a, b) { return (a.number || 0) - (b.number || 0); });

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
        if (JA.exampleMap.has(ex.id)) {
          console.warn('[Java Academy] Identifiant d’exemple dupliqué : ' + ex.id);
        }
        JA.exampleMap.set(ex.id, { example: ex, chapter: ch, topic: topic, index: ei });
      });
    });
  });

  JA.currentChapter = function () {
    return JA.COURSE[JA.state.chapterIndex] || null;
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
    theme: 'dark',
    settings: Object.assign({}, JA.DEFAULT_SETTINGS),
    sidebarCollapsed: false,
    openChapters: {},
    courseWidth: null,
    codeByFile: {},
    filesOrder: ['Main.java'],
    activeTab: 'Main.java',
    stdin: '',
    baseline: null,
    mobileView: 'course',
    running: false
  };

  JA.runtime = {
    localAvailable: false,
    localJavaVersion: null,
    localHealthError: null,
    lastOutputText: '',
    searchResults: [],
    searchSelected: -1,
    editorPos: {},
    saveTimer: null,
    spySuppressUntil: 0,
    toastTimer: null,
    dragState: null
  };

  JA.loadState = function () {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    } catch (_e) {
      saved = null;
    }
    const s = saved && typeof saved === 'object' ? saved : {};
    const st = JA.state;

    st.chapterIndex = (Number.isInteger(s.chapterIndex) && s.chapterIndex >= 0 && s.chapterIndex < JA.COURSE.length) ? s.chapterIndex : 0;

    const validTopicIds = new Set();
    JA.COURSE.forEach(function (ch) { ch.topics.forEach(function (t) { validTopicIds.add(t.id); }); });
    st.completed = Array.isArray(s.completed)
      ? Array.from(new Set(s.completed.filter(function (x) { return typeof x === 'string' && validTopicIds.has(x); })))
      : [];

    st.theme = s.theme === 'light' ? 'light' : 'dark';

    st.settings = Object.assign({}, JA.DEFAULT_SETTINGS, (s.settings && typeof s.settings === 'object') ? s.settings : {});
    if (['auto', 'local', 'judge0', 'piston', 'offline'].indexOf(st.settings.provider) === -1) st.settings.provider = 'auto';
    if (typeof st.settings.pistonUrl !== 'string') st.settings.pistonUrl = JA.DEFAULT_SETTINGS.pistonUrl;
    if (typeof st.settings.pistonVersion !== 'string') st.settings.pistonVersion = JA.DEFAULT_SETTINGS.pistonVersion;

    st.sidebarCollapsed = !!s.sidebarCollapsed;
    st.openChapters = (s.openChapters && typeof s.openChapters === 'object') ? s.openChapters : {};
    st.courseWidth = (typeof s.courseWidth === 'number' && s.courseWidth >= 0.25 && s.courseWidth <= 0.75) ? s.courseWidth : null;

    // --- Exemple de référence (pour Réinitialiser et la sortie attendue) ---
    let baseline = null;
    if (s.baseline && s.baseline.files && typeof s.baseline.files['Main.java'] === 'string' && Array.isArray(s.baseline.order) && s.baseline.order.indexOf('Main.java') !== -1) {
      baseline = {
        exampleId: s.baseline.exampleId || null,
        title: typeof s.baseline.title === 'string' ? s.baseline.title : 'Exemple',
        files: {},
        order: s.baseline.order.filter(function (n) { return typeof n === 'string' && typeof s.baseline.files[n] === 'string'; }),
        stdin: typeof s.baseline.stdin === 'string' ? s.baseline.stdin : '',
        expected: typeof s.baseline.expected === 'string' ? s.baseline.expected : ''
      };
      baseline.order.forEach(function (n) { baseline.files[n] = s.baseline.files[n]; });
      if (baseline.order.indexOf('Main.java') === -1) baseline = null;
    }
    if (!baseline) baseline = JA.makeDefaultBaseline();
    st.baseline = baseline;

    // --- Fichiers courants du playground ---
    const code = {};
    const order = [];
    if (s.codeByFile && typeof s.codeByFile === 'object' && Array.isArray(s.filesOrder) && s.filesOrder.indexOf('Main.java') !== -1) {
      const seen = new Set();
      s.filesOrder.forEach(function (n) {
        if (typeof n === 'string' && !seen.has(n) && typeof s.codeByFile[n] === 'string') {
          seen.add(n);
          code[n] = s.codeByFile[n];
          order.push(n);
        }
      });
    }
    if (!order.length) {
      baseline.order.forEach(function (n) { order.push(n); code[n] = baseline.files[n]; });
    }
    st.filesOrder = order;
    st.codeByFile = code;
    st.stdin = typeof s.stdin === 'string' ? s.stdin : baseline.stdin;
    st.activeTab = (s.activeTab === 'console' || order.indexOf(s.activeTab) !== -1) ? s.activeTab : 'Main.java';

    // --- Chapitre et sujet actifs ---
    const ch = JA.COURSE[st.chapterIndex];
    if (ch) {
      st.openChapters[ch.id] = true;
      const valid = ch.topics.some(function (t) { return t.id === s.activeTopicId; });
      st.activeTopicId = valid ? s.activeTopicId : ((ch.topics[0] && ch.topics[0].id) || null);
    }
    st.mobileView = 'course';
    st.running = false;
    return st;
  };

  JA.saveState = function () {
    const st = JA.state;
    const data = {
      chapterIndex: st.chapterIndex,
      activeTopicId: st.activeTopicId,
      completed: st.completed,
      theme: st.theme,
      settings: st.settings,
      sidebarCollapsed: st.sidebarCollapsed,
      openChapters: st.openChapters,
      courseWidth: st.courseWidth,
      codeByFile: st.codeByFile,
      filesOrder: st.filesOrder,
      activeTab: st.activeTab,
      stdin: st.stdin,
      baseline: st.baseline
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_e) { /* stockage indisponible (navigation privée, etc.) */ }
  };

  JA.saveSoon = function () {
    clearTimeout(JA.runtime.saveTimer);
    JA.runtime.saveTimer = setTimeout(JA.saveState, 220);
  };

  /* ------------------------------- Progression ----------------------------- */
  JA.getProgress = function () {
    const set = new Set(JA.state.completed);
    let total = 0;
    let done = 0;
    JA.COURSE.forEach(function (ch) {
      ch.topics.forEach(function (t) {
        total++;
        if (set.has(t.id)) done++;
      });
    });
    return { total: total, done: done, percent: total ? Math.round((done / total) * 100) : 0, set: set };
  };

  JA.countChapterDone = function (ch, set) {
    const s = set || new Set(JA.state.completed);
    let n = 0;
    ch.topics.forEach(function (t) { if (s.has(t.id)) n++; });
    return n;
  };

  JA.isChapterComplete = function (ch, set) {
    const s = set || new Set(JA.state.completed);
    return ch.topics.length > 0 && ch.topics.every(function (t) { return s.has(t.id); });
  };
})(window.JA = window.JA || {});
