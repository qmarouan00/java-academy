/* ==========================================================================
   Academy Core — Détection d'environnement (local, edge Cloudflare, statique)
   Permet à l'application de fonctionner en toute sécurité en hébergement
   public statique (GitHub Pages / Cloudflare Pages) comme en mode local.
   ========================================================================== */
(function (JA) {
  'use strict';

  const DEFAULT_CONFIG = {
    // Endpoint des avis : '/api/reviews' (Cloudflare Pages Function + D1 ou serveur local)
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
  let probePromise = null;

  const envState = {
    probed: false,
    mode: 'static', // 'local' | 'edge' | 'static'
    service: null,
    localJava: false,
    lspAvailable: false,
    hasEnvGroqKey: false,
    reviewsApi: false,
    aiProxyApi: false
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
    const timer = controller ? setTimeout(function () { controller.abort(); }, 2000) : null;

    probePromise = fetch('/api/health', {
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
    isPublicHost: function () {
      return envState.mode !== 'local';
    }
  };
})(window.JA = window.JA || {});
