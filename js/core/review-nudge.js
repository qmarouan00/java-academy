/* ==========================================================================
   Academy Core — Rappel discret et périodique pour donner un avis
   S'affiche uniquement après un vrai temps d'étude (3 sujets consultés ou
   3 minutes de lecture), avec délai de 7 jours après « Plus tard »,
   30 jours après envoi, et option « Ne plus afficher ».
   ========================================================================== */
(function (JA) {
  'use strict';

  const STORAGE_KEY = 'academy:review-nudge:v1';
  const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;   // 7 jours
  const SUBMITTED_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000; // 30 jours
  const MIN_TOPIC_VISITS = 3;
  const TIME_TRIGGER_MS = 180 * 1000; // 3 minutes d'étude active

  function readState() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_e) {
      return {};
    }
  }

  function writeState(patch) {
    try {
      const next = Object.assign(readState(), patch || {});
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    } catch (_e) {
      return patch || {};
    }
  }

  function detectCourseId() {
    const p = String(location.pathname || '').toLowerCase();
    if (p.indexOf('base-de-donnees') !== -1) return 'base-de-donnees';
    if (p.indexOf('coo-uml') !== -1) return 'coo-uml';
    return 'java-academy';
  }

  function currentRefLabel() {
    try {
      if (JA && typeof JA.currentTopic === 'function') {
        const t = JA.currentTopic();
        if (t && t.title) return t.title.slice(0, 100);
      }
      const bc = document.getElementById('breadcrumb-chapter');
      if (bc && bc.textContent) return bc.textContent.trim().slice(0, 100);
    } catch (_e) { /* ignore */ }
    return '';
  }

  function buildReviewUrl() {
    const course = detectCourseId();
    const ref = currentRefLabel();
    const qs = new URLSearchParams();
    qs.set('course', course);
    if (ref) qs.set('ref', ref);
    return 'reviews.html?' + qs.toString();
  }

  function isEligible() {
    const st = readState();
    const now = Date.now();
    if (st.never) return false;
    if (st.submittedAt && (now - Number(st.submittedAt)) < SUBMITTED_COOLDOWN_MS) return false;
    if (st.dismissedAt && (now - Number(st.dismissedAt)) < DISMISS_COOLDOWN_MS) return false;
    return true;
  }

  function hasBlockingOverlay() {
    const settings = document.getElementById('settings-modal');
    if (settings && !settings.hidden) return true;
    const cmd = document.getElementById('cmd-modal') || document.getElementById('cmd-palette-backdrop');
    if (cmd && !cmd.hidden) return true;
    return false;
  }

  let shown = false;
  let cardEl = null;

  function closeCard() {
    if (!cardEl) return;
    cardEl.classList.remove('is-visible');
    const target = cardEl;
    cardEl = null;
    setTimeout(function () { target.remove(); }, 220);
  }

  function showNudge() {
    if (JA.env && JA.env.isFlagEnabled && !JA.env.isFlagEnabled('reviewNudge')) return;
    if (shown || !isEligible() || hasBlockingOverlay()) return;
    shown = true;

    const wrap = document.createElement('aside');
    wrap.className = 'review-nudge';
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', 'Votre avis sur le cours');

    wrap.innerHTML =
      '<div class="review-nudge-head">' +
        '<span class="review-nudge-title">Ce cours vous aide ?</span>' +
        '<button type="button" class="review-nudge-close" aria-label="Fermer le rappel" title="Plus tard">' +
          '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>' +
        '</button>' +
      '</div>' +
      '<p class="review-nudge-body">Partagez une remarque, un bug ou une suggestion en 30 secondes pour améliorer la plateforme.</p>' +
      '<div class="review-nudge-actions">' +
        '<a class="review-nudge-cta" href="' + buildReviewUrl() + '">Donner mon avis</a>' +
        '<button type="button" class="review-nudge-later">Plus tard</button>' +
        '<button type="button" class="review-nudge-never">Ne plus afficher</button>' +
      '</div>';

    document.body.appendChild(wrap);
    cardEl = wrap;

    requestAnimationFrame(function () {
      wrap.classList.add('is-visible');
    });

    const closeBtn = wrap.querySelector('.review-nudge-close');
    const laterBtn = wrap.querySelector('.review-nudge-later');
    const neverBtn = wrap.querySelector('.review-nudge-never');
    const ctaLink = wrap.querySelector('.review-nudge-cta');

    function dismissLater() {
      writeState({ dismissedAt: Date.now() });
      closeCard();
    }

    if (closeBtn) closeBtn.addEventListener('click', dismissLater);
    if (laterBtn) laterBtn.addEventListener('click', dismissLater);
    if (neverBtn) {
      neverBtn.addEventListener('click', function () {
        writeState({ never: true, dismissedAt: Date.now() });
        closeCard();
      });
    }
    if (ctaLink) {
      ctaLink.addEventListener('click', function () {
        ctaLink.href = buildReviewUrl();
        writeState({ dismissedAt: Date.now() });
      });
    }

    document.addEventListener('keydown', function onEsc(e) {
      if (e.key === 'Escape' && cardEl) {
        dismissLater();
        document.removeEventListener('keydown', onEsc);
      }
    });
  }

  function initReviewNudge() {
    // Met à jour dynamiquement le bouton topbar #btn-review avec le chapitre actif
    const topbarBtn = document.getElementById('btn-review');
    if (topbarBtn) {
      topbarBtn.addEventListener('click', function () {
        topbarBtn.setAttribute('href', buildReviewUrl());
      });
    }

    if (!isEligible()) return;

    let sessionTopics = 0;
    window.addEventListener('hashchange', function () {
      sessionTopics++;
      const st = readState();
      const totalVisits = (Number(st.visits) || 0) + 1;
      writeState({ visits: totalVisits });
      if (sessionTopics >= MIN_TOPIC_VISITS || totalVisits >= MIN_TOPIC_VISITS * 2) {
        setTimeout(showNudge, 2500);
      }
    });

    setTimeout(function () {
      if (!document.hidden) showNudge();
    }, TIME_TRIGGER_MS);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initReviewNudge);
  } else {
    initReviewNudge();
  }

  JA.reviewNudge = {
    markSubmitted: function () {
      writeState({ submittedAt: Date.now() });
    }
  };
})(window.JA = window.JA || {});
