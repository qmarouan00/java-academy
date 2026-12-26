/* ==========================================================================
   Java Academy — État, constantes, modèles de projet, données du cours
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
      for (let i = 1; i < parts.length; i++) {
        set.add(parts.slice(0, i).join('/'));
      }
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

  /* --------------------------- Palettes de thèmes -------------------------- */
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

  /* --------------------------- Polices monospace --------------------------- */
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

  /* --------------------------- Playground par défaut ----------------------- */
  JA.DEFAULT_MAIN = `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);

        System.out.print("Entrez votre prénom : ");
        String prenom = sc.nextLine();

        System.out.println(DatabaseUtils.repeter("=", 42));
        System.out.println("Bonjour, " + prenom + " !");
        System.out.println("Bienvenue dans le studio Java Academy.");
        System.out.println(DatabaseUtils.repeter("=", 42));
    }
}
`;

  JA.DEFAULT_EXTRA = `/**
 * Classe utilitaire du projet (dans le même dossier src/).
 */
public class DatabaseUtils {

    /** Répète un texte un certain nombre de fois. */
    public static String repeter(String texte, int fois) {
        return texte.repeat(Math.max(0, fois));
    }
}
`;

  JA.DEFAULT_STDIN = 'Yassine';
  JA.DEFAULT_EXPECTED =
    'Entrez votre prénom : ' + '='.repeat(42) + '\n' +
    'Bonjour, Yassine !\n' +
    'Bienvenue dans le studio Java Academy.\n' +
    '='.repeat(42) + '\n';

  JA.makeDefaultBaseline = function () {
    const files = {
      'src/Main.java': JA.DEFAULT_MAIN,
      'src/DatabaseUtils.java': JA.DEFAULT_EXTRA
    };
    return {
      exampleId: 'demo',
      projectName: 'java-demo',
      title: 'Démo · Scanner & DatabaseUtils',
      files: Object.assign({}, files),
      order: ['src/Main.java', 'src/DatabaseUtils.java'],
      folders: ['src'],
      stdin: JA.DEFAULT_STDIN,
      expected: JA.DEFAULT_EXPECTED
    };
  };

  /* --------------------------- Modèles de projet --------------------------- */
  JA.PROJECT_TEMPLATES = {
    blank: {
      projectName: 'mon-projet-java',
      title: 'Projet minimal',
      folders: ['src'],
      order: ['src/Main.java'],
      files: {
        'src/Main.java':
`public class Main {
    public static void main(String[] args) {
        System.out.println("Bonjour depuis mon projet Java.");
    }
}
`
      },
      stdin: '',
      expected: ''
    },
    poo: {
      projectName: 'gestion-etudiants',
      title: 'Projet POO · models & services',
      folders: ['src', 'src/models', 'src/services'],
      order: ['src/Main.java', 'src/models/Etudiant.java', 'src/services/ClasseService.java'],
      files: {
        'src/Main.java':
`import models.Etudiant;
import services.ClasseService;

public class Main {
    public static void main(String[] args) {
        ClasseService service = new ClasseService();
        service.ajouter(new Etudiant("Amina", 16.5));
        service.ajouter(new Etudiant("Yassine", 14.0));
        service.ajouter(new Etudiant("Lina", 18.0));

        service.afficherTous();
        System.out.printf("Moyenne de la classe : %.2f / 20%n", service.moyenne());
    }
}
`,
        'src/models/Etudiant.java':
`package models;

public class Etudiant {
    private final String nom;
    private final double note;

    public Etudiant(String nom, double note) {
        this.nom = nom;
        this.note = note;
    }

    public String getNom() {
        return nom;
    }

    public double getNote() {
        return note;
    }

    @Override
    public String toString() {
        return nom + " (" + note + "/20)";
    }
}
`,
        'src/services/ClasseService.java':
`package services;

import java.util.ArrayList;
import java.util.List;
import models.Etudiant;

public class ClasseService {
    private final List<Etudiant> etudiants = new ArrayList<>();

    public void ajouter(Etudiant e) {
        etudiants.add(e);
    }

    public double moyenne() {
        if (etudiants.isEmpty()) return 0.0;
        double somme = 0.0;
        for (Etudiant e : etudiants) {
            somme += e.getNote();
        }
        return somme / etudiants.size();
    }

    public void afficherTous() {
        for (Etudiant e : etudiants) {
            System.out.println("- " + e);
        }
    }
}
`
      },
      stdin: '',
      expected: ''
    },
    io: {
      projectName: 'lecture-fichiers',
      title: 'Projet Fichiers · NIO.2',
      folders: ['src', 'data'],
      order: ['src/Main.java', 'data/notes.txt'],
      files: {
        'src/Main.java':
`import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

public class Main {
    public static void main(String[] args) throws IOException {
        List<String> lignes = Files.readAllLines(Path.of("data/notes.txt"));
        System.out.println("Lignes lues : " + lignes.size());
        for (String ligne : lignes) {
            System.out.println("  > " + ligne);
        }
    }
}
`,
        'data/notes.txt':
`Java 17 LTS
Collections et Streams
Programmation Orientee Objet
`
      },
      stdin: '',
      expected: ''
    }
  };

  JA.DEFAULT_SETTINGS = {
    provider: 'auto',
    pistonUrl: 'https://emkc.org/api/v2/piston',
    pistonVersion: '15.0.2'
  };

  JA.TINY_PROGRAM = 'public class Main {\n    public static void main(String[] args) {\n        System.out.print("ok");\n    }\n}\n';

  const STORAGE_KEY = 'java-academy:state:v1';
  const ONBOARDING_KEY = 'java-academy:onboarding-dismissed:v1';
  JA.STORAGE_KEY = STORAGE_KEY;
  JA.ONBOARDING_KEY = ONBOARDING_KEY;

  JA.isOnboardingDismissed = function () {
    try {
      return localStorage.getItem(ONBOARDING_KEY) === '1';
    } catch (_e) {
      return true;
    }
  };

  JA.dismissOnboarding = function () {
    try {
      localStorage.setItem(ONBOARDING_KEY, '1');
    } catch (_e) { /* stockage indisponible */ }
  };

  /* ------------------------- Normalisation du cours ------------------------ */
  JA.pillarFor = function (number) {
    if (number <= 3) return { id: 'core', label: 'Pilier 1 · Core Java et POO' };
    if (number <= 6) return { id: 'advanced', label: 'Pilier 2 · Java avancé et données' };
    return { id: 'enterprise', label: 'Pilier 3 · Java entreprise et applications' };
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
    explorerWidth: null,
    consoleHeight: 200,
    consoleCollapsed: true,
    stdinOpen: false,
    openChapters: {},
    courseWidth: null,
    revisionMode: false,
    expandedTopics: {},
    projectName: 'java-demo',
    codeByFile: {},
    filesOrder: ['src/Main.java'],
    openTabs: ['src/Main.java'],
    folders: ['src'],
    expandedFolders: { src: true },
    selectedFolder: 'src',
    activeTab: 'src/Main.java',
    mainClass: '',
    stdin: '',
    baseline: null,
    mobileView: 'course',
    running: false
  };

  JA.runtime = {
    localAvailable: false,
    localMultiFile: false,
    localJavaVersion: null,
    localHealthError: null,
    lastOutputText: '',
    searchResults: [],
    searchSelected: -1,
    editorPos: {},
    saveTimer: null,
    spySuppressUntil: 0,
    toastTimer: null,
    dragState: null,
    consoleDrag: null,
    editor: null,
    inlineFormMode: null
  };

  JA.loadState = function () {
    let saved = null;
    let shared = null;
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      shared = JSON.parse(localStorage.getItem('academy:appearance:v1') || localStorage.getItem('academy:theme:v1') || 'null');
    } catch (_e) {
      saved = null;
    }
    const s = saved && typeof saved === 'object' ? saved : {};
    const g = shared && typeof shared === 'object' ? shared : {};
    const st = JA.state;

    st.chapterIndex = (Number.isInteger(s.chapterIndex) && s.chapterIndex >= 0 && s.chapterIndex < JA.COURSE.length) ? s.chapterIndex : 0;

    const validTopicIds = new Set();
    JA.COURSE.forEach(function (ch) { ch.topics.forEach(function (t) { validTopicIds.add(t.id); }); });
    st.completed = Array.isArray(s.completed)
      ? Array.from(new Set(s.completed.filter(function (x) { return typeof x === 'string' && validTopicIds.has(x); })))
      : [];

    const pal = (g.palette && JA.PALETTES[g.palette]) ? g.palette : (s.palette && JA.PALETTES[s.palette] ? s.palette : null);
    if (pal) {
      st.palette = pal;
      st.theme = JA.PALETTES[pal].theme;
    } else {
      st.theme = s.theme === 'light' ? 'light' : 'dark';
      st.palette = st.theme === 'light' ? 'daylight' : 'obsidian';
    }

    st.settings = Object.assign({}, JA.DEFAULT_SETTINGS, (s.settings && typeof s.settings === 'object') ? s.settings : {});
    if (['auto', 'local', 'judge0', 'piston', 'offline'].indexOf(st.settings.provider) === -1) st.settings.provider = 'auto';
    if (typeof st.settings.pistonUrl !== 'string') st.settings.pistonUrl = JA.DEFAULT_SETTINGS.pistonUrl;
    if (typeof st.settings.pistonVersion !== 'string') st.settings.pistonVersion = JA.DEFAULT_SETTINGS.pistonVersion;

    st.sidebarCollapsed = typeof s.sidebarCollapsed === 'boolean' ? s.sidebarCollapsed : true;
    st.sidebarFilter = ['all', 'todo', 'checkpoint'].indexOf(s.sidebarFilter) !== -1 ? s.sidebarFilter : 'all';
    st.workspaceMode = ['course', 'split', 'studio'].indexOf(s.workspaceMode) !== -1 ? s.workspaceMode : 'split';
    const mono = (g.monoFont && JA.MONO_FONTS[g.monoFont]) ? g.monoFont : (s.monoFont && JA.MONO_FONTS[s.monoFont] ? s.monoFont : 'ibm-plex');
    st.monoFont = mono;
    const fSize = typeof g.editorFontSize === 'number' ? g.editorFontSize : s.editorFontSize;
    st.editorFontSize = (typeof fSize === 'number' && fSize >= 12 && fSize <= 16) ? Math.round(fSize) : 13;
    if (typeof g.codeColor === 'boolean') st.codeColor = g.codeColor;
    else if (typeof s.codeColor === 'boolean') st.codeColor = s.codeColor;
    st.codeColor = typeof s.codeColor === 'boolean' ? s.codeColor : true;
    st.explorerOpen = typeof s.explorerOpen === 'boolean' ? s.explorerOpen : false;
    st.explorerWidth = (typeof s.explorerWidth === 'number' && s.explorerWidth >= 176 && s.explorerWidth <= 340) ? Math.round(s.explorerWidth) : null;
    st.consoleHeight = (typeof s.consoleHeight === 'number' && s.consoleHeight >= 110 && s.consoleHeight <= 520) ? s.consoleHeight : 200;
    st.consoleCollapsed = typeof s.consoleCollapsed === 'boolean' ? s.consoleCollapsed : true;
    st.stdinOpen = !!s.stdinOpen;
    st.openChapters = (s.openChapters && typeof s.openChapters === 'object') ? s.openChapters : {};
    st.courseWidth = (typeof s.courseWidth === 'number' && s.courseWidth >= 0.25 && s.courseWidth <= 0.75) ? s.courseWidth : null;
    st.revisionMode = !!s.revisionMode;
    st.expandedTopics = {};
    if (s.expandedTopics && typeof s.expandedTopics === 'object') {
      Object.keys(s.expandedTopics).forEach(function (k) {
        if (s.expandedTopics[k] === true && validTopicIds.has(k)) st.expandedTopics[k] = true;
      });
    }

    // --- Baseline ---
    let baseline = null;
    if (s.baseline && s.baseline.files && Array.isArray(s.baseline.order) && s.baseline.order.length) {
      const validOrder = s.baseline.order.filter(function (n) { return typeof n === 'string' && typeof s.baseline.files[n] === 'string'; });
      if (validOrder.length) {
        baseline = {
          exampleId: s.baseline.exampleId || null,
          projectName: typeof s.baseline.projectName === 'string' ? s.baseline.projectName : 'java-demo',
          title: typeof s.baseline.title === 'string' ? s.baseline.title : 'Exemple',
          files: {},
          order: validOrder,
          folders: Array.isArray(s.baseline.folders) ? s.baseline.folders.slice() : JA.collectParentFolders(validOrder),
          stdin: typeof s.baseline.stdin === 'string' ? s.baseline.stdin : '',
          expected: typeof s.baseline.expected === 'string' ? s.baseline.expected : ''
        };
        validOrder.forEach(function (n) { baseline.files[n] = s.baseline.files[n]; });
      }
    }
    if (!baseline) baseline = JA.makeDefaultBaseline();
    st.baseline = baseline;

    // --- Fichiers et dossiers du projet ---
    const code = {};
    const order = [];
    if (s.codeByFile && typeof s.codeByFile === 'object' && Array.isArray(s.filesOrder) && s.filesOrder.length) {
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
    st.projectName = typeof s.projectName === 'string' && s.projectName.trim() ? s.projectName.trim() : (baseline.projectName || 'java-demo');

    const folderSet = new Set(JA.collectParentFolders(order));
    if (Array.isArray(s.folders)) {
      s.folders.forEach(function (f) {
        const clean = JA.cleanPath(f);
        if (clean) {
          folderSet.add(clean);
          JA.collectParentFolders([clean]).forEach(function (p) { folderSet.add(p); });
        }
      });
    }
    st.folders = Array.from(folderSet).sort();

    st.expandedFolders = (s.expandedFolders && typeof s.expandedFolders === 'object') ? Object.assign({}, s.expandedFolders) : {};
    st.folders.forEach(function (f) {
      if (typeof st.expandedFolders[f] !== 'boolean') st.expandedFolders[f] = true;
    });

    st.selectedFolder = (typeof s.selectedFolder === 'string' && (s.selectedFolder === '' || folderSet.has(s.selectedFolder)))
      ? s.selectedFolder
      : (folderSet.has('src') ? 'src' : '');

    // Onglets ouverts
    let openTabs = Array.isArray(s.openTabs)
      ? s.openTabs.filter(function (t) { return order.indexOf(t) !== -1; })
      : order.slice(0, 6);
    if (!openTabs.length && order.length) openTabs = [order[0]];
    st.openTabs = openTabs;

    st.activeTab = (typeof s.activeTab === 'string' && order.indexOf(s.activeTab) !== -1) ? s.activeTab : openTabs[0];
    if (st.openTabs.indexOf(st.activeTab) === -1 && st.activeTab) st.openTabs.unshift(st.activeTab);

    st.mainClass = typeof s.mainClass === 'string' ? s.mainClass : '';
    st.stdin = typeof s.stdin === 'string' ? s.stdin : baseline.stdin;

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
      palette: st.palette,
      monoFont: st.monoFont,
      editorFontSize: st.editorFontSize,
      settings: st.settings,
      sidebarCollapsed: st.sidebarCollapsed,
      sidebarFilter: st.sidebarFilter,
      workspaceMode: st.workspaceMode,
      explorerOpen: st.explorerOpen,
      explorerWidth: st.explorerWidth,
      consoleHeight: st.consoleHeight,
      consoleCollapsed: st.consoleCollapsed,
      stdinOpen: st.stdinOpen,
      openChapters: st.openChapters,
      courseWidth: st.courseWidth,
      revisionMode: st.revisionMode,
      expandedTopics: st.expandedTopics,
      projectName: st.projectName,
      codeByFile: st.codeByFile,
      filesOrder: st.filesOrder,
      openTabs: st.openTabs,
      folders: st.folders,
      expandedFolders: st.expandedFolders,
      selectedFolder: st.selectedFolder,
      activeTab: st.activeTab,
      mainClass: st.mainClass,
      stdin: st.stdin,
      baseline: st.baseline
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      const sharedAppearance = JSON.stringify({
        palette: st.palette,
        theme: st.theme,
        monoFont: st.monoFont,
        editorFontSize: st.editorFontSize,
        codeColor: st.codeColor
      });
      localStorage.setItem('academy:appearance:v1', sharedAppearance);
      localStorage.setItem('academy:theme:v1', sharedAppearance);
    } catch (_e) { /* stockage indisponible */ }
    if (JA.LSP && JA.LSP.scheduleSync) JA.LSP.scheduleSync();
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
