/* ==========================================================================
   Recherche Opérationnelle — Hydratation KaTeX & Curseurs PL 2D
   (La lightbox PDF est fournie par js/core/source-lightbox.js)
   ========================================================================== */
(function (JA) {
  'use strict';

  function hydrateKatex(root) {
    if (!window.katex || typeof window.katex.renderToString !== 'function') return;
    const container = root || document;
    const nodes = container.querySelectorAll('.ro-math-fallback[data-tex]');
    nodes.forEach(function (el) {
      const tex = el.getAttribute('data-tex');
      const displayMode = el.getAttribute('data-display') === '1';
      if (!tex) return;
      try {
        el.innerHTML = window.katex.renderToString(tex, {
          displayMode: displayMode,
          throwOnError: false,
          strict: false
        });
        el.classList.remove('ro-math-fallback');
        el.classList.add('is-katex');
      } catch (_e) { /* keep fallback */ }
    });
  }

  function enhanceLesson() {
    const lesson = JA.$('#lesson');
    if (!lesson) return;
    hydrateKatex(lesson);
    if (window.ROVisuals && typeof window.ROVisuals.bindInteractive === 'function') {
      window.ROVisuals.bindInteractive(lesson);
    }
  }

  // Enveloppe JA.renderCourse pour ré-hydrater KaTeX & les graphes interactifs
  if (typeof JA.renderCourse === 'function') {
    const origRenderCourse = JA.renderCourse;
    JA.renderCourse = function () {
      const res = origRenderCourse.apply(this, arguments);
      enhanceLesson();
      return res;
    };
  }

  // Hydrate également si KaTeX arrive après le premier rendu (script defer)
  window.addEventListener('load', function () {
    hydrateKatex(document);
  });

  JA.RO = {
    hydrateKatex: hydrateKatex,
    enhanceLesson: enhanceLesson
  };
})(window.JA = window.JA || {});
