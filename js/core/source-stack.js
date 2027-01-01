/* ==========================================================================
   Learn Academy Core — Galerie empilée des extraits officiels PDF
   Une instance indépendante par bloc .ro-source-block (aucun ID partagé).
   ========================================================================== */
(function (JA) {
  'use strict';

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function flightDuration() {
    return prefersReducedMotion() ? 0 : 450;
  }

  function captionFadeDuration() {
    return prefersReducedMotion() ? 0 : 170;
  }

  function initStack(root) {
    if (!root || root.dataset.roStackReady === '1') return;
    const cards = Array.from(root.querySelectorAll('.ro-stack-card'));
    const deck = root.querySelector('[data-ro-stack-open]');
    const stage = root.querySelector('[data-ro-stack-stage]');
    const prevBtn = root.querySelector('[data-ro-stack-prev]');
    const nextBtn = root.querySelector('[data-ro-stack-next]');
    const caption = root.querySelector('[data-ro-stack-caption]');
    const counter = root.querySelector('[data-ro-stack-counter]');
    if (cards.length < 2 || !deck) return;

    const block = root.closest('details.ro-source-block') || root;
    root.dataset.roStackReady = '1';

    let queue = cards.slice();
    const flights = new Map();
    let suppressClick = false;
    let suppressTimer = null;
    let swipe = null;

    // Un seul ratio de scène par bloc : la médiane des formats d'images.
    function updateStageRatio() {
      if (!stage) return;
      const ratios = [];
      cards.forEach(function (card) {
        if (card.naturalWidth > 0 && card.naturalHeight > 0) {
          ratios.push(card.naturalWidth / card.naturalHeight);
        }
      });
      if (!ratios.length) return;
      ratios.sort(function (a, b) { return a - b; });
      const mid = ratios.length % 2
        ? ratios[(ratios.length - 1) / 2]
        : (ratios[ratios.length / 2 - 1] + ratios[ratios.length / 2]) / 2;
      const ratio = Math.max(0.4, Math.min(3, mid));
      stage.style.setProperty('--stack-ratio', ratio.toFixed(4));
      stage.style.aspectRatio = ratio.toFixed(4);
    }

    cards.forEach(function (card) {
      card.addEventListener('load', updateStageRatio);
    });
    block.addEventListener('toggle', function () {
      if (block.open) updateStageRatio();
    });
    updateStageRatio();

    function depth(i) {
      return Math.min(i, 3);
    }

    function layout() {
      queue.forEach(function (card, i) {
        const flight = flights.get(card);
        card.style.setProperty('--d', String(depth(i)));
        card.style.zIndex = String(flight && flight.z != null ? flight.z : queue.length - i);
      });
    }

    function pose(x, y, r, s, b) {
      return {
        transform: 'translate(' + x + '%, ' + y + 'px) rotate(' + r + 'deg) scale(' + s + ')',
        filter: 'brightness(' + b + ')'
      };
    }

    function rest(d) {
      return pose(0, -16 * d, 0, 1 - 0.055 * d, 1 - 0.12 * d);
    }

    function updateMeta(animate) {
      const front = queue[0];
      if (!front) return;
      const orderIndex = cards.indexOf(front);

      if (caption) {
        caption.innerHTML = front.getAttribute('data-ro-caption-html') || '';
        const fade = captionFadeDuration();
        if (animate && fade > 0 && typeof caption.animate === 'function') {
          caption.animate([{ opacity: 0 }, { opacity: 1 }], { duration: fade, easing: 'ease-out' });
        }
      }

      const label = front.getAttribute('data-ro-zoom-caption') || front.alt || ('Extrait ' + (orderIndex + 1));
      deck.setAttribute('aria-label', 'Agrandir l’image : ' + label);

      if (counter) {
        counter.textContent = (orderIndex + 1) + ' / ' + cards.length;
      }
    }

    function move(step) {
      if (queue.length < 2) return;
      const next = step === 1;
      const card = next ? queue[0] : queue[queue.length - 1];

      // Repartir de la position visuelle exacte, même en plein mouvement.
      const computed = getComputedStyle(card);
      const startTransform = computed.transform;
      const startFilter = computed.filter;
      const old = flights.get(card);
      if (old) {
        if (old.anim) old.anim.cancel();
        clearTimeout(old.timer);
        flights.delete(card);
      }

      card.style.transition = 'none';
      if (next) queue.push(queue.shift());
      else queue.unshift(queue.pop());

      const frames = [
        { transform: startTransform, filter: startFilter, easing: 'cubic-bezier(.4, 0, .6, 1)' },
        Object.assign(pose(-108, -12, -8, 0.92, 1), { offset: 0.45, easing: 'cubic-bezier(.25, .8, .3, 1)' }),
        rest(depth(queue.indexOf(card)))
      ];
      const flight = { frames: frames, z: next ? queue.length + 1 : 0, anim: null, timer: null };
      flights.set(card, flight);
      layout();
      updateMeta(true);

      // Les cartes déjà en vol visent leur nouvelle position d'atterrissage.
      flights.forEach(function (f, c) {
        if (c === card) return;
        f.frames[2] = rest(depth(queue.indexOf(c)));
        if (f.anim && f.anim.effect && f.anim.effect.setKeyframes) {
          f.anim.effect.setKeyframes(f.frames);
        }
      });

      const duration = flightDuration();
      flight.anim = card.animate(frames, { duration: duration });
      flight.timer = setTimeout(function () {
        if (flights.get(card) !== flight) return;
        delete flight.z;
        layout();
      }, duration * 0.45);
      flight.anim.onfinish = function () {
        if (flights.get(card) !== flight) return;
        flights.delete(card);
        card.style.transition = '';
        layout();
      };
    }

    function cancelAllFlights() {
      flights.forEach(function (flight, card) {
        if (flight.anim) flight.anim.cancel();
        clearTimeout(flight.timer);
        card.style.transition = '';
      });
      flights.clear();
    }

    function setFrontByCard(target, animate) {
      const index = queue.indexOf(target);
      if (index < 0) return;
      cancelAllFlights();
      if (!animate) {
        cards.forEach(function (card) { card.style.transition = 'none'; });
      }
      if (index !== 0) {
        queue = queue.slice(index).concat(queue.slice(0, index));
      }
      layout();
      if (!animate) {
        void deck.offsetWidth;
        cards.forEach(function (card) { card.style.transition = ''; });
      }
      updateMeta(animate);
    }

    function lightboxItems() {
      return cards.map(function (card) {
        return {
          src: card.getAttribute('data-ro-zoom-img') || card.getAttribute('src') || '',
          caption: card.getAttribute('data-ro-zoom-caption') || card.alt || '',
          source: card.getAttribute('data-ro-zoom-source') || ''
        };
      });
    }

    function openViewer(card) {
      const api = JA.SourceLightbox;
      if (!api || typeof api.open !== 'function') return;
      const start = Math.max(0, cards.indexOf(card));
      api.open(lightboxItems(), start, {
        onClose: function (lastIndex) {
          const target = cards[Math.max(0, Math.min(cards.length - 1, lastIndex))];
          if (target && target !== queue[0]) setFrontByCard(target, true);
        }
      });
    }

    function suppressClickBriefly() {
      suppressClick = true;
      clearTimeout(suppressTimer);
      suppressTimer = setTimeout(function () { suppressClick = false; }, 400);
    }

    if (prevBtn) prevBtn.addEventListener('click', function () { move(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { move(1); });

    // Flèches clavier : uniquement quand le focus est dans CE bloc.
    block.addEventListener('keydown', function (ev) {
      if (ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey) return;
      const t = ev.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        move(1);
      } else if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        move(-1);
      }
    });

    deck.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      if (suppressClick) {
        suppressClick = false;
        clearTimeout(suppressTimer);
        return;
      }
      const hit = ev.target && ev.target.closest ? ev.target.closest('.ro-stack-card') : null;
      let frontCard = queue[0];
      if (hit && hit !== frontCard) {
        setFrontByCard(hit, false);
        frontCard = hit;
      }
      openViewer(frontCard);
    });

    // Balayage tactile horizontal, sans bloquer le scroll vertical.
    deck.addEventListener('pointerdown', function (ev) {
      if (ev.pointerType === 'mouse' || ev.isPrimary === false) return;
      if (ev.button != null && ev.button !== 0) return;
      swipe = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, axis: null };
    });

    deck.addEventListener('pointermove', function (ev) {
      if (!swipe || ev.pointerId !== swipe.id) return;
      const dx = ev.clientX - swipe.x;
      const dy = ev.clientY - swipe.y;
      if (!swipe.axis) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        swipe.axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
      }
      if (swipe.axis === 'x' && ev.cancelable) ev.preventDefault();
    }, { passive: false });

    function endSwipe(ev, cancelled) {
      if (!swipe || ev.pointerId !== swipe.id) return;
      const dx = ev.clientX - swipe.x;
      const dy = ev.clientY - swipe.y;
      const axis = swipe.axis;
      swipe = null;
      if (cancelled) return;
      if (axis === 'y') {
        if (Math.abs(dy) > 10) suppressClickBriefly();
        return;
      }
      if (axis === 'x') {
        suppressClickBriefly();
        if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy)) {
          move(dx < 0 ? 1 : -1);
        }
      }
    }

    deck.addEventListener('pointerup', function (ev) { endSwipe(ev, false); });
    deck.addEventListener('pointercancel', function (ev) { endSwipe(ev, true); });

    layout();
    updateMeta(false);
  }

  function hydrate(scope) {
    const root = scope || document;
    if (!root.querySelectorAll) return;
    Array.from(root.querySelectorAll('[data-ro-stack]')).forEach(initStack);
  }

  function hydrateNode(node) {
    if (!node || node.nodeType !== 1) return;
    if (node.matches && node.matches('[data-ro-stack]')) initStack(node);
    if (node.querySelectorAll) hydrate(node);
  }

  function start() {
    hydrate(document);
    if (typeof MutationObserver !== 'undefined' && document.body) {
      new MutationObserver(function (mutations) {
        mutations.forEach(function (m) {
          if (m.type !== 'childList') return;
          m.addedNodes.forEach(hydrateNode);
        });
      }).observe(document.body, { childList: true, subtree: true });
    }
  }

  JA.SourceStack = { hydrate: hydrate, initStack: initStack };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})(window.JA = window.JA || {});
