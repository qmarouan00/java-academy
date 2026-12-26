/* ==========================================================================
   Page Avis & Retours — soumission multi-backend (Cloudflare D1 / serveur
   local / Supabase REST / Formspree) + archive locale exportable JSON/CSV.
   ========================================================================== */
(function () {
  'use strict';

  const LOCAL_STORAGE_KEY = 'academy:reviews-archive:v1';
  const APPEARANCE_KEY = 'academy:appearance:v1';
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
  const historyTrigger = document.getElementById('rv-history-trigger');
  const historyCount = document.getElementById('rv-history-count');
  const historyModal = document.getElementById('rv-history-modal');
  const historyClose = document.getElementById('rv-history-close');
  const historyList = document.getElementById('rv-history-list');
  const btnExportJson = document.getElementById('rv-export-json');
  const btnExportCsv = document.getElementById('rv-export-csv');
  const btnTheme = document.getElementById('rv-theme-toggle');
  const yearEl = document.getElementById('rv-year');
  const sealEl = document.getElementById('rv-seal');

  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  function replaySeal() {
    if (!sealEl) return;
    sealEl.classList.remove('is-drawing');
    void sealEl.offsetWidth;
    sealEl.classList.add('is-drawing');
  }
  if (sealEl) sealEl.addEventListener('click', replaySeal);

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
    const buttons = Array.from(group.querySelectorAll('.rv-chip'));
    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setChipGroupValue(targetId, btn.dataset.value);
      });
    });
  });

  let selectedRating = 0;
  let activeTransport = 'local-archive'; // 'api' | 'supabase' | 'formspree' | 'local-archive'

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
    if (courseParam) {
      setChipGroupValue('rv-course', courseParam);
    }
    const refParam = params.get('ref') || params.get('module');
    if (refParam && moduleEl) {
      moduleEl.value = refParam.slice(0, 120);
    }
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
    btn.addEventListener('click', function () {
      setRating(btn.dataset.value);
    });
    btn.addEventListener('mouseenter', function () {
      renderStars(Number(btn.dataset.value));
    });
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
    starsWrap.addEventListener('mouseleave', function () {
      renderStars(0);
    });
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

  /* ----------------------------- Statut UI -------------------------------- */
  function showStatus(text, isError) {
    if (!statusEl) return;
    statusEl.hidden = false;
    statusEl.className = 'rv-status ' + (isError ? 'is-error' : 'is-success');
    statusEl.textContent = text;
  }

  function clearStatus() {
    if (!statusEl) return;
    statusEl.hidden = true;
    statusEl.textContent = '';
  }

  /* --------------------------- Archive locale ----------------------------- */
  function loadLocalReviews() {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      const parsed = JSON.parse(raw || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (_e) {
      return [];
    }
  }

  function saveLocalReview(entry) {
    const list = loadLocalReviews();
    list.unshift(entry);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(list.slice(0, 50)));
    } catch (_e) { /* quota */ }
    renderHistory();
  }

  function renderHistory() {
    if (!historyList) return;
    const list = loadLocalReviews();
    if (historyCount) historyCount.textContent = String(list.length);
    if (historyTrigger) historyTrigger.hidden = list.length === 0;
    if (!list.length) return;
    historyList.innerHTML = '';
    list.forEach(function (item) {
      const li = document.createElement('li');
      li.className = 'rv-history-item';

      const stars = document.createElement('span');
      stars.className = 'rv-history-stars';
      stars.textContent = item.rating + '/5';
      li.appendChild(stars);

      const contentWrap = document.createElement('div');
      const meta = document.createElement('div');
      meta.className = 'rv-history-meta';

      const course = document.createElement('span');
      course.textContent = item.course + ' · ' + item.category;
      meta.appendChild(course);

      if (item.module) {
        const mod = document.createElement('span');
        mod.textContent = '· ' + item.module;
        meta.appendChild(mod);
      }

      const when = document.createElement('span');
      try {
        when.textContent = '· ' + new Date(item.createdAt).toLocaleDateString('fr-FR');
      } catch (_e) {
        when.textContent = '';
      }
      meta.appendChild(when);

      const p = document.createElement('p');
      p.className = 'rv-history-msg';
      p.textContent = item.message;

      contentWrap.appendChild(meta);
      contentWrap.appendChild(p);
      li.appendChild(contentWrap);
      historyList.appendChild(li);
    });
  }

  function downloadBlob(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  if (btnExportJson) {
    btnExportJson.addEventListener('click', function () {
      const list = loadLocalReviews();
      downloadBlob('academy-reviews.json', JSON.stringify(list, null, 2), 'application/json');
    });
  }

  if (btnExportCsv) {
    btnExportCsv.addEventListener('click', function () {
      const list = loadLocalReviews();
      const headers = ['createdAt', 'rating', 'course', 'category', 'module', 'author', 'message', 'transport'];
      const escCsv = function (v) {
        const s = String(v == null ? '' : v).replace(/"/g, '""');
        return '"' + s + '"';
      };
      const rows = [headers.join(',')].concat(list.map(function (r) {
        return headers.map(function (h) { return escCsv(r[h]); }).join(',');
      }));
      downloadBlob('academy-reviews.csv', rows.join('\n'), 'text/csv;charset=utf-8');
    });
  }

  if (historyTrigger && historyModal) {
    historyTrigger.addEventListener('click', function () {
      renderHistory();
      historyModal.hidden = false;
    });
  }
  if (historyClose && historyModal) {
    historyClose.addEventListener('click', function () {
      historyModal.hidden = true;
    });
  }
  if (historyModal) {
    historyModal.addEventListener('click', function (e) {
      if (e.target === historyModal) historyModal.hidden = true;
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !historyModal.hidden) historyModal.hidden = true;
    });
  }

  /* ----------------------- Détection du backend --------------------------- */
  function detectBackend() {
    const cfg = (window.JA && window.JA.env && window.JA.env.config) || {};
    const probe = window.JA && window.JA.env ? window.JA.env.probe() : Promise.resolve({ reviewsApi: false });

    probe.then(function (info) {
      if (info && info.reviewsApi) {
        activeTransport = 'api';
        return;
      }
      if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
        activeTransport = 'supabase';
        return;
      }
      if (cfg.formspreeEndpoint) {
        activeTransport = 'formspree';
        return;
      }
      activeTransport = 'local-archive';
    });
  }

  /* --------------------------- Soumission --------------------------------- */
  async function sendPayload(payload) {
    const cfg = (window.JA && window.JA.env && window.JA.env.config) || {};

    if (activeTransport === 'api') {
      const rawEndpoint = cfg.reviewsEndpoint || '/api/reviews';
      const endpoint = window.JA && window.JA.env && window.JA.env.apiUrl ? window.JA.env.apiUrl(rawEndpoint) : rawEndpoint;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(function () { return {}; });
      if (!res.ok) throw new Error(data.error || ('Erreur serveur (' + res.status + ')'));
      return { transport: 'api', id: data.id || null };
    }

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
      return { transport: 'supabase', id: null };
    }

    if (activeTransport === 'formspree') {
      const res = await fetch(cfg.formspreeEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Erreur Formspree (' + res.status + ')');
      return { transport: 'formspree', id: null };
    }

    return { transport: 'local-archive', id: null };
  }

  if (form) {
    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      clearStatus();

      if (honeypotEl && honeypotEl.value.trim()) {
        // Silencieusement ignoré pour les bots
        showStatus('Merci pour votre retour.', false);
        form.reset();
        selectedRating = 0;
        renderStars(0);
        return;
      }

      if (!selectedRating) {
        showStatus('Veuillez choisir une note entre 1 et 5 étoiles.', true);
        if (starButtons[0]) starButtons[0].focus();
        return;
      }

      const message = messageEl ? messageEl.value.trim() : '';
      if (message.length < 5) {
        showStatus('Merci d’écrire un message d’au moins 5 caractères.', true);
        if (messageEl) messageEl.focus();
        return;
      }

      const payload = {
        rating: selectedRating,
        course: courseEl ? courseEl.value : 'general',
        category: categoryEl ? categoryEl.value : 'content',
        module: moduleEl ? moduleEl.value.trim().slice(0, 120) : '',
        author: authorEl ? authorEl.value.trim().slice(0, 80) : '',
        message: message.slice(0, 1500),
        website: honeypotEl ? honeypotEl.value : '',
        pageUrl: document.referrer || location.href,
        createdAt: new Date().toISOString()
      };

      const submitLabel = submitBtn ? submitBtn.querySelector('span') : null;
      if (submitBtn) {
        submitBtn.disabled = true;
        if (submitLabel) submitLabel.textContent = 'Envoi en cours…';
        else submitBtn.textContent = 'Envoi en cours…';
      }

      try {
        const result = await sendPayload(payload);
        saveLocalReview(Object.assign({}, payload, { transport: result.transport }));
        try {
          const nudge = JSON.parse(localStorage.getItem('academy:review-nudge:v1') || '{}') || {};
          nudge.submittedAt = Date.now();
          localStorage.setItem('academy:review-nudge:v1', JSON.stringify(nudge));
        } catch (_e) { /* ignore */ }
        form.reset();
        setChipGroupValue('rv-course', 'java-academy');
        setChipGroupValue('rv-category', 'content');
        selectedRating = 0;
        renderStars(0);
        updateCounter();
        replaySeal();
        showStatus(
          result.transport === 'local-archive'
            ? 'Avis enregistré dans l’archive locale de cet appareil (exportable en JSON ou CSV ci-dessous).'
            : 'Merci ! Votre avis a bien été enregistré pour améliorer les prochains cours.',
          false
        );
      } catch (err) {
        showStatus('Envoi impossible : ' + (err && err.message ? err.message : String(err)) + '. Vous pouvez réessayer.', true);
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          if (submitLabel) submitLabel.textContent = 'Envoyer mon avis';
          else submitBtn.textContent = 'Envoyer mon avis';
        }
      }
    });
  }

  renderHistory();
  detectBackend();
})();
