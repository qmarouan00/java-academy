/* ==========================================================================
   Learn Academy Core — Visionneuse Lightbox universelle pour extraits PDF
   Fonctionne automatiquement sur toute page contenant des blocs :::source
   ========================================================================== */
(function (JA) {
  'use strict';

  let lbItems = [];
  let lbIndex = 0;
  let lbOnChange = null;
  let lbOnClose = null;

  function ensureModal() {
    let modal = document.getElementById('ro-lightbox');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'ro-lightbox';
    modal.className = 'ro-lightbox';
    modal.hidden = true;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'Aperçu de l’extrait officiel PDF');
    modal.innerHTML =
      '<div class="ro-lightbox-bar">' +
        '<div class="ro-lightbox-meta">' +
          '<span id="ro-lightbox-source" class="ro-lightbox-source">Support officiel PDF</span>' +
          '<span id="ro-lightbox-caption" class="ro-lightbox-caption"></span>' +
        '</div>' +
        '<div class="ro-lightbox-actions">' +
          '<span id="ro-lb-counter" class="ro-lightbox-source"></span>' +
          '<button id="ro-lb-prev" class="ro-lb-btn" type="button" aria-label="Extrait précédent">← Préc.</button>' +
          '<button id="ro-lb-next" class="ro-lb-btn" type="button" aria-label="Extrait suivant">Suiv. →</button>' +
          '<button id="ro-lb-close" class="ro-lb-btn" type="button" aria-label="Fermer" title="Fermer (Échap)">Fermer</button>' +
        '</div>' +
      '</div>' +
      '<div id="ro-lightbox-stage" class="ro-lightbox-stage"></div>';
    document.body.appendChild(modal);
    return modal;
  }

  function getLightboxImg(modal) {
    const stage = modal.querySelector('#ro-lightbox-stage');
    if (!stage) return null;
    let img = stage.querySelector('#ro-lightbox-img');
    if (!img) {
      img = document.createElement('img');
      img.id = 'ro-lightbox-img';
      img.alt = 'Extrait officiel PDF';
      img.addEventListener('click', function () { img.classList.toggle('is-zoomed'); });
      stage.appendChild(img);
    }
    return img;
  }

  function renderLightbox(notify) {
    const modal = ensureModal();
    const item = lbItems[lbIndex];
    if (!item) return;
    const img = getLightboxImg(modal);
    const srcEl = modal.querySelector('#ro-lightbox-source');
    const capEl = modal.querySelector('#ro-lightbox-caption');
    const prevBtn = modal.querySelector('#ro-lb-prev');
    const nextBtn = modal.querySelector('#ro-lb-next');
    const counter = modal.querySelector('#ro-lb-counter');

    if (img) {
      img.src = item.src;
      img.alt = item.caption || 'Extrait officiel PDF';
      img.classList.remove('is-zoomed');
    }
    if (JA.track) {
      JA.track('source.lightbox', 'open', { meta: String(item.src || '').split('/').pop() });
    }
    if (srcEl) srcEl.textContent = item.source || 'Support officiel PDF';
    if (capEl) capEl.textContent = item.caption || '';
    if (prevBtn) prevBtn.disabled = lbIndex <= 0;
    if (nextBtn) nextBtn.disabled = lbIndex >= lbItems.length - 1;
    if (counter) counter.textContent = lbItems.length > 1 ? ((lbIndex + 1) + ' / ' + lbItems.length) : '';
    if (notify && typeof lbOnChange === 'function') lbOnChange(lbIndex);
  }

  function closeLightbox() {
    const modal = document.getElementById('ro-lightbox');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    const onClose = lbOnClose;
    const index = lbIndex;
    lbOnChange = null;
    lbOnClose = null;
    if (typeof onClose === 'function') onClose(index);
  }

  function openLightbox(items, startIdx, opts) {
    if (!items || !items.length) return;
    const modal = ensureModal();
    lbItems = items;
    lbIndex = Math.max(0, Math.min(items.length - 1, startIdx || 0));
    lbOnChange = opts && typeof opts.onChange === 'function' ? opts.onChange : null;
    lbOnClose = opts && typeof opts.onClose === 'function' ? opts.onClose : null;
    renderLightbox(false);
    modal.hidden = false;
  }

  function init() {
    if (document.documentElement.dataset.sourceLightboxBound === '1') return;
    document.documentElement.dataset.sourceLightboxBound = '1';

    document.addEventListener('click', function (ev) {
      const trigger = ev.target.closest('[data-ro-zoom-img]');
      if (trigger) {
        const scope = trigger.closest('.topic-section') || document;
        const allTriggers = Array.from(scope.querySelectorAll('[data-ro-zoom-img]'));
        const items = allTriggers.map(function (btn) {
          return {
            src: btn.getAttribute('data-ro-zoom-img') || '',
            caption: btn.getAttribute('data-ro-zoom-caption') || '',
            source: btn.getAttribute('data-ro-zoom-source') || ''
          };
        });
        openLightbox(items, Math.max(0, allTriggers.indexOf(trigger)));
        return;
      }

      const modal = document.getElementById('ro-lightbox');
      if (!modal || modal.hidden) return;
      if (ev.target.id === 'ro-lb-close' || ev.target === modal || ev.target.id === 'ro-lightbox-stage') {
        closeLightbox();
      } else if (ev.target.id === 'ro-lb-prev' && lbIndex > 0) {
        lbIndex--;
        renderLightbox(true);
      } else if (ev.target.id === 'ro-lb-next' && lbIndex < lbItems.length - 1) {
        lbIndex++;
        renderLightbox(true);
      }
    });

    document.addEventListener('keydown', function (ev) {
      const modal = document.getElementById('ro-lightbox');
      if (!modal || modal.hidden) return;
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closeLightbox(); }
      else if (ev.key === 'ArrowLeft' && lbIndex > 0) { ev.preventDefault(); ev.stopPropagation(); lbIndex--; renderLightbox(true); }
      else if (ev.key === 'ArrowRight' && lbIndex < lbItems.length - 1) { ev.preventDefault(); ev.stopPropagation(); lbIndex++; renderLightbox(true); }
    }, true);
  }

  JA.SourceLightbox = { open: openLightbox, close: closeLightbox };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window.JA = window.JA || {});
