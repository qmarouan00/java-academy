/* ==========================================================================
   Academy Core — Utilitaires partagés, palettes, polices, indexation & progrès
   Chargé avant js/courses/<cours>/state.js sur toutes les pages de cours.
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
    },
    'intel-one-mono': {
      label: 'Intel One Mono',
      note: 'Lisible & précis',
      stack: "'Intel One Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
      ligatures: false
    }
  };

  JA.getMonoFontSpec = function () {
    const id = JA.state && JA.MONO_FONTS[JA.state.monoFont] ? JA.state.monoFont : 'ibm-plex';
    return JA.MONO_FONTS[id];
  };

  /* ------------------------------- Onboarding ------------------------------ */
  JA.isOnboardingDismissed = function () {
    try {
      return localStorage.getItem(JA.ONBOARDING_KEY) === '1';
    } catch (_e) {
      return true;
    }
  };

  JA.dismissOnboarding = function () {
    try {
      localStorage.setItem(JA.ONBOARDING_KEY, '1');
    } catch (_e) { /* stockage indisponible */ }
  };

  /* ------------------------- Indexation & navigation ----------------------- */
  JA.indexCourse = function (chapters, opts) {
    const warnDup = opts && opts.warnDuplicateExamples;
    JA.COURSE = Array.isArray(chapters) ? chapters : [];
    JA.exampleMap = new Map();
    JA.topicMap = new Map();

    JA.COURSE.forEach(function (ch, ci) {
      ch._index = ci;
      ch.number = Number(ch.number) || ci + 1;
      ch.id = ch.id || ('ch' + ch.number);
      ch.pillarMeta = typeof JA.pillarFor === 'function' ? JA.pillarFor(ch.number) : null;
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
          if (warnDup && JA.exampleMap.has(ex.id)) {
            console.warn('[Academy] Identifiant d’exemple dupliqué : ' + ex.id);
          }
          JA.exampleMap.set(ex.id, { example: ex, chapter: ch, topic: topic, index: ei });
        });
      });
    });
  };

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

  /* ------------------------------ Sauvegarde ------------------------------- */
  JA.saveSoon = function () {
    clearTimeout(JA.runtime.saveTimer);
    JA.runtime.saveTimer = setTimeout(JA.saveState, JA.SAVE_DEBOUNCE_MS || 220);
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
