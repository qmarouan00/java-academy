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
    authRequired: false
  };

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
          envState.mode = data.service === 'java-academy-local' ? 'local' : 'edge';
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
    isPublicHost: function () {
      return envState.mode !== 'local';
    }
  };

  // Compteur de visite léger et anonyme (1 beacon silencieux au chargement)
  if (typeof location !== 'undefined' && /^https?:$/.test(location.protocol)) {
    const file = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    const pageKey =
      file.indexOf('java') === 0 ? 'java' :
      file.indexOf('base-de-donnees') === 0 ? 'bdd' :
      file.indexOf('reviews') === 0 ? 'reviews' : 'index';
    try {
      fetch(apiUrl('/api/pageview'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ page: pageKey }),
        keepalive: true
      }).catch(function () {});
    } catch (_e) { /* ignore */ }
  }
})(window.JA = window.JA || {});
