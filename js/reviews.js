/* ==========================================================================
   Page Avis — Soumission multi-backend (Railway / Cloudflare D1 / Supabase /
   Formspree), pré-remplissage par email connecté et toast micro-interaction.
   ========================================================================== */
(function () {
  'use strict';

  const APPEARANCE_KEY = 'academy:appearance:v1';
  const AUTH_STORAGE_KEY = 'academy:auth:v1';
  const RATING_LABELS = {
    1: '1/5 · À améliorer',
    2: '2/5 · Perfectible',
    3: '3/5 · Utile',
    4: '4/5 · Très clair',
    5: '5/5 · Excellent'
  };

  const form = document.getElementById('rv-form');
  const starsWrap = document.getElementById('rv-stars');
  const starButtons = Array.from(document.querySelectorAll('.rv-star'));
  const ratingInput = document.getElementById('rv-rating');
  const ratingText = document.getElementById('rv-rating-text');
  const courseEl = document.getElementById('rv-course');
  const categoryEl = document.getElementById('rv-category');
  const moduleEl = document.getElementById('rv-module');
  const authorEl = document.getElementById('rv-author');
  const messageEl = document.getElementById('rv-message');
  const honeypotEl = document.getElementById('rv-website');
  const charCountEl = document.getElementById('rv-char-count');
  const statusEl = document.getElementById('rv-status');
  const submitBtn = document.getElementById('rv-submit');
  const btnTheme = document.getElementById('rv-theme-toggle');
  const yearEl = document.getElementById('rv-year');
  const sealEl = document.getElementById('rv-seal');

  let selectedRating = 0;
  let activeTransport = 'api';
  let statusTimer = null;

  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // Unify landing splash fade-out with course pages (same timing as js/core/app.js)
  try {
    if (sessionStorage.getItem('ja:from-landing') === '1') {
      sessionStorage.removeItem('ja:from-landing');
      sessionStorage.removeItem('ja:from-landing-title');
      document.documentElement.classList.add('from-landing');
      const fadeOut = function () {
        setTimeout(function () {
          requestAnimationFrame(function () {
            requestAnimationFrame(function () {
              document.documentElement.classList.add('from-landing-done');
              setTimeout(function () {
                document.documentElement.classList.remove('from-landing', 'from-landing-done');
                delete document.documentElement.dataset.landingTitle;
              }, 460);
            });
          });
        }, 920);
      };
      if (document.fonts && document.fonts.ready) {
        Promise.race([
          document.fonts.ready,
          new Promise(function (r) { setTimeout(r, 150); })
        ]).then(fadeOut);
      } else {
        setTimeout(fadeOut, 80);
      }
    }
  } catch (_e) { /* ignore */ }

  function replaySeal() {
    if (!sealEl) return;
    sealEl.classList.remove('is-drawing');
    void sealEl.offsetWidth;
    sealEl.classList.add('is-drawing');
  }
  if (sealEl) sealEl.addEventListener('click', replaySeal);

  /* ----------------------- Email utilisateur connecté / invité ------------ */
  const GUEST_EMAIL_KEY = 'academy:guest-email:v1';

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim()) && String(email || '').length <= 254;
  }

  function getAuthSession() {
    try {
      const parsed = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || 'null');
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (_e) {
      return null;
    }
  }

  function getSignedInEmail() {
    const parsed = getAuthSession();
    return (parsed && parsed.user && parsed.user.email) ? String(parsed.user.email).trim() : '';
  }

  function prefillLoggedInEmail() {
    const email = getSignedInEmail();
    if (email && authorEl) {
      authorEl.value = email;
      return;
    }
    try {
      const guestEmail = localStorage.getItem(GUEST_EMAIL_KEY) || '';
      if (guestEmail && authorEl && !authorEl.value.trim()) authorEl.value = guestEmail;
    } catch (_e) { /* ignore */ }
  }
  prefillLoggedInEmail();

  /* ----------------------- Puces de sélection directe --------------------- */
  function setChipGroupValue(targetId, value) {
    const input = document.getElementById(targetId);
    const group = document.querySelector('[data-chip-target="' + targetId + '"]');
    if (!group || !input) return;
    const buttons = Array.from(group.querySelectorAll('.rv-chip'));
    if (!buttons.some(function (b) { return b.dataset.value === value; })) return;
    input.value = value;
    buttons.forEach(function (b) {
      const active = b.dataset.value === value;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-checked', String(active));
    });
  }

  document.querySelectorAll('[data-chip-target]').forEach(function (group) {
    const targetId = group.getAttribute('data-chip-target');
    Array.from(group.querySelectorAll('.rv-chip')).forEach(function (btn) {
      btn.addEventListener('click', function () {
        setChipGroupValue(targetId, btn.dataset.value);
      });
    });
  });

  /* ----------------------------- Thème rapide ----------------------------- */
  if (btnTheme) {
    btnTheme.addEventListener('click', function () {
      const root = document.documentElement;
      const isDark = root.dataset.theme === 'dark';
      const nextTheme = isDark ? 'light' : 'dark';
      const nextPalette = isDark ? 'daylight' : 'obsidian';
      root.dataset.theme = nextTheme;
      root.dataset.palette = nextPalette;
      try {
        const cur = JSON.parse(localStorage.getItem(APPEARANCE_KEY) || '{}') || {};
        cur.theme = nextTheme;
        cur.palette = nextPalette;
        localStorage.setItem(APPEARANCE_KEY, JSON.stringify(cur));
      } catch (_e) { /* ignore */ }
    });
  }

  /* --------------------------- Pré-remplissage URL ------------------------ */
  try {
    const params = new URLSearchParams(location.search);
    const courseParam = params.get('course');
    if (courseParam) setChipGroupValue('rv-course', courseParam);
    const refParam = params.get('ref') || params.get('module');
    if (refParam && moduleEl) moduleEl.value = refParam.slice(0, 120);
  } catch (_e) { /* ignore */ }

  /* ----------------------------- Étoiles 1-5 ------------------------------ */
  function renderStars(hoverVal) {
    const active = hoverVal || selectedRating;
    starButtons.forEach(function (btn) {
      const val = Number(btn.dataset.value);
      btn.classList.toggle('is-selected', val <= selectedRating);
      btn.classList.toggle('is-hover', Boolean(hoverVal && val <= hoverVal));
      btn.setAttribute('aria-checked', String(val === selectedRating));
    });
    if (ratingText) {
      ratingText.textContent = active ? RATING_LABELS[active] : 'Choisissez une note';
    }
  }

  function setRating(val) {
    selectedRating = Math.max(1, Math.min(5, Number(val) || 0));
    if (ratingInput) ratingInput.value = String(selectedRating);
    renderStars(0);
  }

  starButtons.forEach(function (btn) {
    btn.addEventListener('click', function () { setRating(btn.dataset.value); });
    btn.addEventListener('mouseenter', function () { renderStars(Number(btn.dataset.value)); });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        const next = Math.min(5, (selectedRating || Number(btn.dataset.value)) + 1);
        setRating(next);
        starButtons[next - 1].focus();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        const prev = Math.max(1, (selectedRating || Number(btn.dataset.value)) - 1);
        setRating(prev);
        starButtons[prev - 1].focus();
      }
    });
  });

  if (starsWrap) {
    starsWrap.addEventListener('mouseleave', function () { renderStars(0); });
  }

  /* --------------------------- Compteur de texte -------------------------- */
  function updateCounter() {
    if (!messageEl || !charCountEl) return;
    charCountEl.textContent = messageEl.value.length + ' / 1500';
  }
  if (messageEl) {
    messageEl.addEventListener('input', updateCounter);
    updateCounter();
  }

  /* ------------------------- Toast micro-interaction ---------------------- */
  function showStatus(text, isError) {
    if (!statusEl) return;
    clearTimeout(statusTimer);
    statusEl.hidden = false;
    statusEl.className = 'rv-status ' + (isError ? 'is-error' : 'is-success');
    statusEl.textContent = text;
    requestAnimationFrame(function () {
      statusEl.classList.add('is-visible');
    });
    statusTimer = setTimeout(function () {
      statusEl.classList.remove('is-visible');
      setTimeout(function () {
        if (!statusEl.classList.contains('is-visible')) statusEl.hidden = true;
      }, 220);
    }, isError ? 4200 : 3000);
  }

  /* ----------------------- Détection du backend --------------------------- */
  function detectBackend() {
    const cfg = (window.JA && window.JA.env && window.JA.env.config) || {};
    const probe = window.JA && window.JA.env ? window.JA.env.probe() : Promise.resolve({ reviewsApi: false });

    probe.then(function (info) {
      if (info && info.reviewsApi) { activeTransport = 'api'; return; }
      if (cfg.supabaseUrl && cfg.supabaseAnonKey) { activeTransport = 'supabase'; return; }
      if (cfg.formspreeEndpoint) { activeTransport = 'formspree'; return; }
      activeTransport = 'api';
    });
  }

  /* --------------------------- Soumission --------------------------------- */
  async function sendPayload(payload) {
    const cfg = (window.JA && window.JA.env && window.JA.env.config) || {};

    if (activeTransport === 'supabase') {
      const url = cfg.supabaseUrl.replace(/\/+$/, '') + '/rest/v1/' + (cfg.supabaseTable || 'reviews');
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: cfg.supabaseAnonKey,
          Authorization: 'Bearer ' + cfg.supabaseAnonKey,
          Prefer: 'return=minimal'
        },
        body: JSON.stringify({
          rating: payload.rating,
          course: payload.course,
          category: payload.category,
          module: payload.module || null,
          author: payload.author || null,
          message: payload.message,
          page_url: payload.pageUrl
        })
      });
      if (!res.ok) throw new Error('Erreur Supabase (' + res.status + ')');
      return { transport: 'supabase' };
    }

    if (activeTransport === 'formspree') {
      const res = await fetch(cfg.formspreeEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Erreur Formspree (' + res.status + ')');
      return { transport: 'formspree' };
    }

    const rawEndpoint = cfg.reviewsEndpoint || '/api/reviews';
    const endpoint = window.JA && window.JA.env && window.JA.env.apiUrl ? window.JA.env.apiUrl(rawEndpoint) : rawEndpoint;
    const headers = { 'Content-Type': 'application/json' };
    const session = getAuthSession();
    if (session && session.access_token) {
      headers.Authorization = 'Bearer ' + session.access_token;
    }
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(function () { return {}; });
    if (!res.ok) throw new Error(data.error || ('Erreur serveur (' + res.status + ')'));
    return { transport: 'api', id: data.id || null };
  }

  if (form) {
    form.addEventListener('submit', async function (event) {
      event.preventDefault();

      if (honeypotEl && honeypotEl.value.trim()) {
        showStatus('Merci pour votre avis.', false);
        form.reset();
        prefillLoggedInEmail();
        selectedRating = 0;
        renderStars(0);
        return;
      }

      if (!selectedRating) {
        showStatus('Choisissez une note entre 1 et 5 étoiles.', true);
        if (starButtons[0]) starButtons[0].focus();
        return;
      }

      const message = messageEl ? messageEl.value.trim() : '';
      if (message.length < 5) {
        showStatus('Écrivez au moins 5 caractères.', true);
        if (messageEl) messageEl.focus();
        return;
      }

      const signedInEmail = getSignedInEmail();
      const emailVal = ((authorEl && authorEl.value.trim()) || signedInEmail || '').toLowerCase();
      if (!isValidEmail(emailVal)) {
        showStatus('Veuillez saisir une adresse email valide pour envoyer un avis.', true);
        if (authorEl) authorEl.focus();
        return;
      }

      try {
        if (!signedInEmail) localStorage.setItem(GUEST_EMAIL_KEY, emailVal);
      } catch (_e) { /* ignore */ }

      const payload = {
        rating: selectedRating,
        course: courseEl ? courseEl.value : 'general',
        category: categoryEl ? categoryEl.value : 'content',
        module: moduleEl ? moduleEl.value.trim().slice(0, 120) : '',
        email: emailVal.slice(0, 254),
        author: emailVal.slice(0, 254),
        message: message.slice(0, 1500),
        website: honeypotEl ? honeypotEl.value : '',
        pageUrl: document.referrer || location.href,
        createdAt: new Date().toISOString()
      };

      const submitLabel = submitBtn ? submitBtn.querySelector('span') : null;
      if (submitBtn) {
        submitBtn.disabled = true;
        if (submitLabel) submitLabel.textContent = 'Envoi…';
      }

      try {
        await sendPayload(payload);
        try {
          const nudge = JSON.parse(localStorage.getItem('academy:review-nudge:v1') || '{}') || {};
          nudge.submittedAt = Date.now();
          localStorage.setItem('academy:review-nudge:v1', JSON.stringify(nudge));
        } catch (_e) { /* ignore */ }
        form.reset();
        setChipGroupValue('rv-course', 'java-avance');
        setChipGroupValue('rv-category', 'content');
        prefillLoggedInEmail();
        selectedRating = 0;
        renderStars(0);
        updateCounter();
        replaySeal();
        showStatus('Merci ! Avis envoyé.', false);
      } catch (err) {
        showStatus('Envoi impossible : ' + (err && err.message ? err.message : String(err)), true);
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          if (submitLabel) submitLabel.textContent = 'Envoyer';
        }
      }
    });
  }

  detectBackend();
})();
