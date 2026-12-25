/* Page d'accueil optionnelle : lit projects.json.
   Aucune dépendance. Le thème stocké par l'application est réutilisé (palette). */
(function () {
  'use strict';

  var FALLBACK = [{ id: 'java-academy', title: 'Java Academy', subtitle: 'Cours interactif de Java', meta: '', entry: 'index.html', status: 'active' }];
  var PALETTE_THEME = { daylight: 'light', cahier: 'light', sage: 'light', mist: 'light', blush: 'light', chalk: 'light', honey: 'light', lilac: 'light', coral: 'light', orchid: 'light', latte: 'light', mint: 'light', cyberlight: 'light', sunset: 'light' };

  function setPalette(pal) {
    if (!/^[a-z]+$/.test(pal || '')) return;
    document.documentElement.dataset.palette = pal;
    document.documentElement.dataset.theme = PALETTE_THEME[pal] ? 'light' : 'dark';
  }

  function applySavedPalette() {
    try {
      var saved = JSON.parse(localStorage.getItem('java-academy:state:v1') || 'null');
      if (saved && /^[a-z]+$/.test(saved.palette || '')) {
        setPalette(saved.palette);
        return;
      }
    } catch (_e) { /* palette par défaut */ }
    setPalette('obsidian');
  }

  function safeEntry(entry) {
    var e = String(entry || '');
    return /^(https?:\/\/|\.{0,2}\/|[\w-][\w./-]*$)/i.test(e) ? e : '#';
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function resetTransition() {
    var lp = document.getElementById('lp');
    if (lp) lp.classList.remove('is-leaving');
    document.querySelectorAll('.lp-row.is-selected').forEach(function (n) { n.classList.remove('is-selected'); });
    document.querySelectorAll('.lp-portal').forEach(function (n) { n.remove(); });
  }

  function transitionTo(href, rowEl, titleText) {
    if (!href || href === '#') return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.location.href = href;
      return;
    }
    var lp = document.getElementById('lp');
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var rect = rowEl ? rowEl.getBoundingClientRect() : { top: vh * 0.2, left: 0, right: vw, bottom: vh * 0.4, width: vw, height: vh * 0.2 };
    var nameEl = rowEl ? rowEl.querySelector('.lp-name') : null;
    var name = titleText || (nameEl ? nameEl.textContent : 'Java Academy');

    var top = Math.max(0, Math.round(rect.top));
    var right = Math.max(0, Math.round(vw - rect.right));
    var bottom = Math.max(0, Math.round(vh - rect.bottom));
    var left = Math.max(0, Math.round(rect.left));

    var portal = el('div', 'lp-portal');
    portal.style.clipPath = 'inset(' + top + 'px ' + right + 'px ' + bottom + 'px ' + left + 'px)';

    var title = el('span', 'lp-portal-title', name);
    var srcRect = nameEl ? nameEl.getBoundingClientRect() : rect;
    var dx = Math.round((srcRect.left + srcRect.width / 2) - (vw / 2));
    var dy = Math.round((srcRect.top + srcRect.height / 2) - (vh / 2));
    title.style.transform = 'translate3d(' + dx + 'px, ' + dy + 'px, 0)';
    portal.appendChild(title);
    document.body.appendChild(portal);

    try {
      sessionStorage.setItem('ja:from-landing', '1');
      sessionStorage.setItem('ja:from-landing-title', name);
    } catch (_e) { /* ignore */ }

    var navigated = false;
    function go() {
      if (navigated) return;
      navigated = true;
      window.location.href = href;
    }

    portal.addEventListener('transitionend', function (ev) {
      if (ev.target === portal && ev.propertyName === 'clip-path') go();
    });

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (lp) lp.classList.add('is-leaving');
        portal.classList.add('is-expanded');
      });
    });

    setTimeout(go, 480);
  }

  function wireTransition(anchor, getRow, getTitle) {
    anchor.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var href = anchor.getAttribute('href');
      if (!href || href === '#') return;
      e.preventDefault();
      transitionTo(href, getRow(), getTitle ? getTitle() : '');
    });
  }

  function render(projects) {
    var list = document.getElementById('lp-index');
    list.style.setProperty('--n', String(Math.max(projects.length, 1)));
    list.textContent = '';
    if (!projects.length) {
      list.appendChild(el('li', 'lp-empty', 'Aucun projet enregistré.'));
      return;
    }
    projects.forEach(function (p, i) {
      var li = el('li', 'lp-row');
      li.dataset.status = p.status || 'active';
      var a = el('a', 'lp-link');
      a.href = safeEntry(p.entry);
      a.appendChild(el('span', 'lp-num', String(i + 1).padStart(2, '0')));
      a.appendChild(el('span', 'lp-name', p.title || p.id));
      var aside = el('span', 'lp-aside', p.subtitle || '');
      if (p.meta) aside.appendChild(el('b', null, p.meta));
      a.appendChild(aside);
      if (li.dataset.status === 'active') {
        wireTransition(a, function () { return li; }, function () { return p.title || p.id; });
        a.addEventListener('mouseenter', function () {
          var mark = document.getElementById('lp-mark');
          if (!mark) return;
          mark.classList.add('is-accent');
          replayMark(mark);
        });
        a.addEventListener('mouseleave', function () {
          var mark = document.getElementById('lp-mark');
          if (mark) mark.classList.remove('is-accent');
        });
      }
      li.appendChild(a);
      list.appendChild(li);
    });
    document.getElementById('lp-count').textContent = projects.length + (projects.length > 1 ? ' projets' : ' projet');
    var firstRow = list.querySelector('.lp-row[data-status="active"]');
    var first = firstRow && firstRow.querySelector('a');
    var cont = document.getElementById('lp-continue');
    if (first && cont) {
      cont.href = first.getAttribute('href');
      wireTransition(cont, function () { return firstRow; }, function () {
        var name = firstRow.querySelector('.lp-name');
        return name ? name.textContent : '';
      });
    }
  }

  function replayMark(mark) {
    if (!mark) return;
    mark.classList.remove('is-drawing');
    void mark.offsetWidth;
    mark.classList.add('is-drawing');
  }

  var lpMark = document.getElementById('lp-mark');
  if (lpMark) {
    lpMark.addEventListener('click', function () { replayMark(lpMark); });
  }

  window.addEventListener('pageshow', resetTransition);
  applySavedPalette();
  document.getElementById('lp-year').textContent = String(new Date().getFullYear());

  fetch('projects.json', { headers: { Accept: 'application/json' } })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (data) { render(Array.isArray(data.projects) ? data.projects : FALLBACK); })
    .catch(function () { render(FALLBACK); });
})();
