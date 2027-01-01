/* ==========================================================================
   Academy Core — Détection d'environnement (local, edge Cloudflare, statique)
   Permet à l'application de fonctionner en toute sécurité en hébergement
   public statique (GitHub Pages / Cloudflare Pages) comme en mode local.
   ========================================================================== */
(function (JA) {
  'use strict';

  const REMOTE_API_BASE = 'https://java-academy-production.up.railway.app';

  function isLocalOrSameBackendHost() {
    if (typeof location === 'undefined') return true;
    const h = String(location.hostname || '').toLowerCase();
    return (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '::1' ||
      h === '' ||
      h.endsWith('.local') ||
      h === 'java-academy-production.up.railway.app'
    );
  }

  const DEFAULT_CONFIG = {
    // URL du backend distant (auto-activée sur GitHub Pages, vide en local ou sur Railway)
    apiBase: isLocalOrSameBackendHost() ? '' : REMOTE_API_BASE,
    // Endpoint des avis : '/api/reviews' (Cloudflare Pages Function + D1 ou serveur Railway/local)
    reviewsEndpoint: '/api/reviews',
    // Optionnel : stockage Supabase REST direct (si hébergement 100 % statique)
    supabaseUrl: '',
    supabaseAnonKey: '',
    supabaseTable: 'reviews',
    // Optionnel : Formspree endpoint (ex. 'https://formspree.io/f/xxxx')
    formspreeEndpoint: '',
    // Optionnel : clé publique Cloudflare Turnstile anti-bot
    turnstileSiteKey: ''
  };

  const config = Object.assign({}, DEFAULT_CONFIG, window.ACADEMY_CONFIG || {});
  try {
    const overrideBase = localStorage.getItem('academy:api-base');
    if (overrideBase && /^https?:\/\//i.test(overrideBase.trim())) {
      config.apiBase = overrideBase.trim();
    }
  } catch (_e) { /* ignore */ }
  let probePromise = null;

  function normalizedBase() {
    return String(config.apiBase || '').trim().replace(/\/+$/, '');
  }

  function apiUrl(pathname) {
    const p = String(pathname || '');
    if (/^https?:\/\//i.test(p)) return p;
    const base = normalizedBase();
    return base ? (base + (p.startsWith('/') ? p : '/' + p)) : p;
  }

  function wsUrl(pathname) {
    const p = String(pathname || '');
    const base = normalizedBase();
    if (base) {
      return base.replace(/^http/i, 'ws') + (p.startsWith('/') ? p : '/' + p);
    }
    if (!/^https?:$/.test(location.protocol)) return null;
    return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + (p.startsWith('/') ? p : '/' + p);
  }

  const envState = {
    probed: false,
    mode: 'static', // 'local' | 'edge' | 'static'
    service: null,
    localJava: false,
    lspAvailable: false,
    hasEnvGroqKey: false,
    reviewsApi: false,
    aiProxyApi: false,
    authRequired: false,
    guiSandboxOrigin: null,
    flags: {},
    banner: null,
    appearance: null,
    catalog: {}
  };

  function applyRuntimeConfigToUi() {
    if (typeof document === 'undefined') return;
    const flags = envState.flags || {};

    // Feature flags côté client (appliqués dynamiquement sans redéploiement)
    document.documentElement.dataset.flagSourceSnapshots = flags.sourceSnapshots === false ? 'off' : 'on';
    if (flags.aiTutor === false) {
      const btnAi = document.getElementById('btn-ai-toggle');
      if (btnAi) btnAi.hidden = true;
      if (JA.AI && JA.AI.isOpen && JA.AI.isOpen()) JA.AI.close();
    }
    if (flags.mysqlWasm === false) {
      const sel = document.getElementById('sql-engine-select');
      if (sel) {
        const opt = sel.querySelector('option[value="mysql"]');
        if (opt) opt.disabled = true;
        if (sel.value === 'mysql') {
          sel.value = 'sqlite';
          sel.dispatchEvent(new Event('change'));
        }
      }
    }
    if (detectedPageKey === 'bdd') {
      if (flags.sqlTerminal === false) {
        const t = document.getElementById('tab-terminal');
        if (t) t.hidden = true;
      }
      if (flags.sqlEr === false) {
        const t = document.getElementById('tab-schema');
        if (t) t.hidden = true;
      }
    }
    if (detectedPageKey === 'uml') {
      if (flags.umlJavaExport === false) {
        const t = document.getElementById('tab-java');
        if (t) t.hidden = true;
      }
    }
    if (detectedPageKey === 'java') {
      if (flags.javaTerminal === false) {
        const t = document.getElementById('tab-terminal');
        if (t) t.hidden = true;
      }
      if (flags.javaUml === false) {
        const t = document.getElementById('tab-uml');
        if (t) t.hidden = true;
      }
    }

    // Apparence par défaut de la plateforme (contrôlée depuis la console Admin)
    const appCfg = envState.appearance;
    if (appCfg && typeof appCfg === 'object') {
      const RADIUS_MAP = {
        sharp:   ['0px', '0px', '0px', '0px'],
        compact: ['2px', '3px', '5px', '8px'],
        soft:    ['4px', '6px', '10px', '16px'],
        round:   ['8px', '12px', '20px', '32px'],
        xl:      ['12px', '18px', '30px', '48px']
      };
      const LIGHT_PALS = { daylight: 1, cahier: 1, sage: 1, mist: 1, blush: 1, chalk: 1, honey: 1, lilac: 1, coral: 1, orchid: 1, latte: 1, mint: 1, cyberlight: 1, sunset: 1 };
      const MONO_MAP = {
        'ibm-plex': "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
        'source-code': "'Source Code Pro', ui-monospace, SFMono-Regular, Menlo, monospace",
        'fira-code': "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace",
        'jetbrains': "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
        'basically-a-mono': "'Basically A Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
        'intel-one-mono': "'Intel One Mono', ui-monospace, SFMono-Regular, Menlo, monospace"
      };
      const radKey = RADIUS_MAP[appCfg.defaultRadius] ? appCfg.defaultRadius : 'compact';
      const rad = RADIUS_MAP[radKey];
      document.documentElement.dataset.radius = radKey;
      document.documentElement.style.setProperty('--radius-xs', rad[0]);
      document.documentElement.style.setProperty('--radius-sm', rad[1]);
      document.documentElement.style.setProperty('--radius-md', rad[2]);
      document.documentElement.style.setProperty('--radius-lg', rad[3]);

      let userCustomized = false;
      let appliedServerVer = '';
      const serverVer = appCfg.updatedAt ? String(appCfg.updatedAt) : '';
      try {
        userCustomized = localStorage.getItem('academy:appearance:user-custom') === '1';
        appliedServerVer = localStorage.getItem('academy:appearance:applied-server-version') || '';
        localStorage.setItem('academy:platform-appearance:v1', JSON.stringify(appCfg));
      } catch (_e) {}

      const isNewAdminPush = Boolean(serverVer && serverVer !== appliedServerVer);
      if (!userCustomized || appCfg.enforceGlobal || isNewAdminPush) {
        const nextPal = appCfg.defaultPalette || '';
        const nextTheme = nextPal ? (LIGHT_PALS[nextPal] ? 'light' : 'dark') : '';
        const nextMono = (appCfg.defaultMonoFont && MONO_MAP[appCfg.defaultMonoFont]) ? appCfg.defaultMonoFont : '';

        if (nextPal) {
          document.documentElement.dataset.palette = nextPal;
          document.documentElement.dataset.theme = nextTheme;
          if (JA.state) {
            JA.state.palette = nextPal;
            JA.state.theme = nextTheme;
          }
          if (typeof JA.applyTheme === 'function') JA.applyTheme();
          else if (JA.runtime && JA.runtime.editor && JA.runtime.editor.setTheme) JA.runtime.editor.setTheme();
        }
        if (nextMono) {
          document.documentElement.dataset.mono = nextMono;
          document.documentElement.style.setProperty('--font-mono', MONO_MAP[nextMono]);
          if (JA.state) JA.state.monoFont = nextMono;
          if (typeof JA.applyTypography === 'function') JA.applyTypography();
          else if (JA.runtime && JA.runtime.editor && JA.runtime.editor.setTypography) JA.runtime.editor.setTypography();
        }

        // Persist so synchronous <head> boot matches on reload (zero flash) and mark this admin version as applied
        try {
          let prevPref = {};
          try { prevPref = JSON.parse(localStorage.getItem('academy:appearance:v1') || '{}') || {}; } catch (_e) { prevPref = {}; }
          if (nextPal) {
            prevPref.palette = nextPal;
            prevPref.theme = nextTheme;
          }
          if (nextMono) {
            prevPref.monoFont = nextMono;
          }
          localStorage.setItem('academy:appearance:v1', JSON.stringify(prevPref));
          if (serverVer) localStorage.setItem('academy:appearance:applied-server-version', serverVer);
          if (isNewAdminPush) localStorage.setItem('academy:appearance:user-custom', '0');
        } catch (_e) {}
        if (typeof JA.saveState === 'function') {
          try { JA.saveState(); } catch (_e) {}
        }
      }
    }

    // Bannière d'annonce globale (discrète, fermable pour la session)
    const b = envState.banner;
    const existing = document.getElementById('academy-banner');
    if (!b || !b.enabled || !b.text) {
      if (existing) existing.remove();
      return;
    }
    const dismissKey = 'academy:banner-dismissed:' + String(b.updatedAt || b.text).slice(0, 64);
    try {
      if (sessionStorage.getItem(dismissKey) === '1') return;
    } catch (_e) { /* ignore */ }
    if (existing) existing.remove();

    const bar = document.createElement('div');
    bar.id = 'academy-banner';
    bar.className = 'academy-banner is-' + (b.level || 'info');
    bar.setAttribute('role', 'status');

    const dot = document.createElement('span');
    dot.className = 'academy-banner-dot';
    dot.setAttribute('aria-hidden', 'true');
    bar.appendChild(dot);

    const msg = document.createElement('span');
    msg.className = 'academy-banner-text';
    msg.textContent = b.text;
    bar.appendChild(msg);

    if (b.linkUrl && /^https?:\/\/|^[a-z0-9_./#-]+$/i.test(b.linkUrl)) {
      const a = document.createElement('a');
      a.className = 'academy-banner-link';
      a.href = b.linkUrl;
      if (/^https?:\/\//i.test(b.linkUrl)) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      a.textContent = b.linkLabel || 'En savoir plus';
      bar.appendChild(a);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'academy-banner-close';
    closeBtn.setAttribute('aria-label', 'Fermer l’annonce');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', function () {
      bar.remove();
      try { sessionStorage.setItem(dismissKey, '1'); } catch (_e) { /* ignore */ }
    });
    bar.appendChild(closeBtn);
    document.body.appendChild(bar);
  }

  function probe(force) {
    if (probePromise && !force) return probePromise;
    if (!/^https?:$/.test(location.protocol)) {
      envState.probed = true;
      envState.mode = 'static';
      probePromise = Promise.resolve(envState);
      return probePromise;
    }

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(function () { controller.abort(); }, normalizedBase() ? 6000 : 2000) : null;

    probePromise = fetch(apiUrl('/api/health'), {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller ? controller.signal : undefined
    })
      .then(function (res) {
        if (!res.ok) return null;
        const ct = String(res.headers.get('content-type') || '').toLowerCase();
        if (ct.indexOf('application/json') === -1) return null;
        return res.json().catch(function () { return null; });
      })
      .then(function (data) {
        envState.probed = true;
        if (data && data.ok) {
          envState.service = data.service || null;
          envState.localJava = Boolean(data.local === true && data.service === 'java-academy-local');
          envState.lspAvailable = Boolean(data.lsp && data.lsp.available);
          envState.hasEnvGroqKey = Boolean(data.hasEnvGroqKey);
          envState.reviewsApi = data.reviews !== false;
          envState.aiProxyApi = data.aiProxy !== false;
          envState.authRequired = Boolean(data.authRequired);
          envState.guiSandboxOrigin = typeof data.guiSandboxOrigin === 'string' && /^https?:\/\//i.test(data.guiSandboxOrigin) ? data.guiSandboxOrigin : null;
          envState.flags = (data.flags && typeof data.flags === 'object') ? data.flags : {};
          envState.banner = data.banner || null;
          envState.appearance = data.appearance || null;
          envState.catalog = (data.catalog && typeof data.catalog === 'object') ? data.catalog : {};
          envState.mode = data.service === 'java-academy-local' ? 'local' : 'edge';
          applyRuntimeConfigToUi();
          if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
            window.dispatchEvent(new CustomEvent('academy:config-ready', { detail: { flags: envState.flags, banner: envState.banner, catalog: envState.catalog } }));
          }
        } else {
          envState.mode = 'static';
          envState.localJava = false;
          envState.lspAvailable = false;
          envState.hasEnvGroqKey = false;
          envState.reviewsApi = false;
          envState.aiProxyApi = false;
        }
        return envState;
      })
      .catch(function () {
        envState.probed = true;
        envState.mode = 'static';
        return envState;
      })
      .finally(function () {
        if (timer) clearTimeout(timer);
      });

    return probePromise;
  }

  JA.env = {
    config: config,
    state: envState,
    probe: probe,
    apiUrl: apiUrl,
    wsUrl: wsUrl,
    isFlagEnabled: function (id) {
      return !envState.flags || envState.flags[id] !== false;
    },
    isPublicHost: function () {
      return envState.mode !== 'local';
    }
  };

  // Compteur de visite léger et anonyme (1 beacon silencieux au chargement + présence active 60s + télémétrie groupée)
  const detectedPageKey = (function () {
    if (typeof location === 'undefined') return 'index';
    const file = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    return file.indexOf('java') === 0 ? 'java' :
      file.indexOf('base-de-donnees') === 0 ? 'bdd' :
      file.indexOf('coo-uml') === 0 ? 'uml' :
      file.indexOf('recherche-operationnelle') === 0 ? 'ro' :
      file.indexOf('reviews') === 0 ? 'reviews' : 'index';
  })();

  const trackQueue = [];
  let trackTimer = null;

  function flushTelemetry() {
    if (trackTimer) { clearTimeout(trackTimer); trackTimer = null; }
    if (!trackQueue.length) return;
    if (typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) {
      trackQueue.length = 0;
      return;
    }
    const batch = trackQueue.splice(0, 25);
    try {
      fetch(apiUrl('/api/telemetry'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events: batch }),
        keepalive: true
      }).catch(function () {});
    } catch (_e) { /* ignore */ }
  }

  JA.track = function (feature, action, opts) {
    if (!feature) return;
    const o = opts || {};
    trackQueue.push({
      page: o.page || detectedPageKey,
      feature: String(feature),
      action: String(action || 'use'),
      ok: o.ok !== false,
      ms: Number(o.ms) || 0,
      meta: o.meta != null ? String(o.meta).slice(0, 140) : ''
    });
    if (trackQueue.length >= 10) {
      flushTelemetry();
    } else if (!trackTimer) {
      trackTimer = setTimeout(flushTelemetry, 6000);
    }
  };

  if (typeof location !== 'undefined' && /^https?:$/.test(location.protocol)) {
    const pageKey = detectedPageKey;
    const sendBeaconPing = function (endpoint) {
      try {
        const headers = { 'Content-Type': 'application/json' };
        let tok = (JA.auth && typeof JA.auth.getAccessToken === 'function') ? JA.auth.getAccessToken() : '';
        if (!tok) {
          try {
            const rawAuth = JSON.parse(localStorage.getItem('academy:auth:v1') || 'null');
            if (rawAuth && rawAuth.access_token) tok = String(rawAuth.access_token);
          } catch (_e) { /* ignore */ }
        }
        if (tok) headers.Authorization = 'Bearer ' + tok;
        fetch(apiUrl(endpoint), {
          method: 'POST',
          headers: headers,
          body: JSON.stringify({ page: pageKey }),
          keepalive: true
        }).catch(function () {});
      } catch (_e) { /* ignore */ }
    };
    sendBeaconPing('/api/pageview');
    if (typeof document !== 'undefined') {
      const onReady = function () {
        probe();
        // Second quick heartbeat once auth module has hydrated local session token
        setTimeout(function () { sendBeaconPing('/api/heartbeat'); }, 1200);
      };
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', onReady, { once: true });
      } else {
        onReady();
      }
      window.addEventListener('academy:auth-change', function () {
        sendBeaconPing('/api/heartbeat');
      });
      const hbTimer = setInterval(function () {
        if (document.visibilityState === 'visible') sendBeaconPing('/api/heartbeat');
      }, 60000);
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') {
          sendBeaconPing('/api/heartbeat');
          probe(true);
        } else {
          flushTelemetry();
        }
      });
      window.addEventListener('pagehide', function () {
        flushTelemetry();
        clearInterval(hbTimer);
      }, { once: true });
    }
  }
})(window.JA = window.JA || {});
