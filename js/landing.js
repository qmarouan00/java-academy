/* Page d'accueil optionnelle : lit projects.json.
   Aucune dépendance. Le thème stocké par l'application est réutilisé (palette). */
(function () {
  'use strict';

  var FALLBACK = [{ id: 'java-academy', title: 'Java Avancé', subtitle: 'POO, API Java, JDBC, Swing & JavaFX', meta: '', entry: 'java.html', status: 'active' }];
  try {
    if (/^https?:$/.test(location.protocol)) {
      var h = String(location.hostname || '').toLowerCase();
      var base = (h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === 'java-academy-production.up.railway.app')
        ? '' : 'https://java-academy-production.up.railway.app';
      var sendPing = function (ep) {
        var hdrs = { 'Content-Type': 'application/json' };
        try {
          var rawAuth = JSON.parse(localStorage.getItem('academy:auth:v1') || 'null');
          if (rawAuth && rawAuth.access_token) hdrs.Authorization = 'Bearer ' + String(rawAuth.access_token);
        } catch (_e) {}
        fetch(base + ep, {
          method: 'POST',
          headers: hdrs,
          body: JSON.stringify({ page: 'index' }),
          keepalive: true
        }).catch(function () {});
      };
      sendPing('/api/pageview');
      var hb = setInterval(function () {
        if (document.visibilityState === 'visible') sendPing('/api/heartbeat');
      }, 60000);
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') sendPing('/api/heartbeat');
      });
      window.addEventListener('pagehide', function () { clearInterval(hb); }, { once: true });
    }
  } catch (_e) {}
  var PALETTE_THEME = { daylight: 'light', cahier: 'light', sage: 'light', mist: 'light', blush: 'light', chalk: 'light', honey: 'light', lilac: 'light', coral: 'light', orchid: 'light', latte: 'light', mint: 'light', cyberlight: 'light', sunset: 'light' };

  var MONO_STACKS = {
    'ibm-plex': "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
    'source-code': "'Source Code Pro', ui-monospace, SFMono-Regular, Menlo, monospace",
    'fira-code': "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace",
    'jetbrains': "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
    'basically-a-mono': "'Basically A Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
    'intel-one-mono': "'Intel One Mono', ui-monospace, SFMono-Regular, Menlo, monospace"
  };

  function setPalette(pal) {
    if (!/^[a-z]+$/.test(pal || '')) return;
    document.documentElement.dataset.palette = pal;
    document.documentElement.dataset.theme = PALETTE_THEME[pal] ? 'light' : 'dark';
  }

  function applyMonoFont(mono) {
    if (!mono || !MONO_STACKS[mono]) return;
    document.documentElement.dataset.mono = mono;
    document.documentElement.style.setProperty('--font-mono', MONO_STACKS[mono]);
  }

  function applySavedPalette() {
    try {
      var keys = ['academy:appearance:v1', 'academy:theme:v1', 'java-academy:state:v1', 'bdd-academy:state:v1'];
      var foundPal = false;
      var foundMono = false;
      for (var i = 0; i < keys.length; i++) {
        var saved = JSON.parse(localStorage.getItem(keys[i]) || 'null');
        if (!saved) continue;
        if (!foundPal && /^[a-z]+$/.test(saved.palette || '')) {
          setPalette(saved.palette);
          foundPal = true;
        }
        if (!foundMono && saved.monoFont && MONO_STACKS[saved.monoFont]) {
          applyMonoFont(saved.monoFont);
          foundMono = true;
        }
        if (foundPal && foundMono) return;
      }
      if (foundPal) return;
    } catch (_e) { /* palette par défaut */ }
    setPalette('daylight');
  }

  function applyRadius(rad) {
    var map = { sharp: ['0px', '0px', '0px', '0px'], compact: ['2px', '3px', '5px', '8px'], soft: ['4px', '6px', '10px', '16px'], round: ['8px', '12px', '20px', '32px'], xl: ['12px', '18px', '30px', '48px'] };
    var v = map[rad] || map.compact;
    document.documentElement.dataset.radius = map[rad] ? rad : 'compact';
    document.documentElement.style.setProperty('--radius-xs', v[0]);
    document.documentElement.style.setProperty('--radius-sm', v[1]);
    document.documentElement.style.setProperty('--radius-md', v[2]);
    document.documentElement.style.setProperty('--radius-lg', v[3]);
  }

  function syncPlatformAppearance() {
    if (!/^https?:$/.test(location.protocol)) return;
    var host = String(location.hostname || '').toLowerCase();
    var sameHost = host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.endsWith('.local') || host === 'java-academy-production.up.railway.app';
    var healthUrl = sameHost ? '/api/health' : 'https://java-academy-production.up.railway.app/api/health';
    fetch(healthUrl, { headers: { Accept: 'application/json' }, cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.flags && typeof CustomEvent === 'function') {
          window.dispatchEvent(new CustomEvent('academy:config-ready', { detail: { flags: d.flags, banner: d.banner || null, catalog: d.catalog || {} } }));
        }
        var a = d && d.appearance;
        if (!a) return;
        applyRadius(a.defaultRadius);
        var userCustom = false;
        var appliedServerVer = '';
        var serverVer = a.updatedAt ? String(a.updatedAt) : '';
        try {
          userCustom = localStorage.getItem('academy:appearance:user-custom') === '1';
          appliedServerVer = localStorage.getItem('academy:appearance:applied-server-version') || '';
          localStorage.setItem('academy:platform-appearance:v1', JSON.stringify(a));
        } catch (_e) {}
        var isNewAdminPush = Boolean(serverVer && serverVer !== appliedServerVer);
        if (!userCustom || a.enforceGlobal || isNewAdminPush) {
          if (a.defaultPalette) setPalette(a.defaultPalette);
          if (a.defaultMonoFont) applyMonoFont(a.defaultMonoFont);
          try {
            var prevPref = {};
            try { prevPref = JSON.parse(localStorage.getItem('academy:appearance:v1') || '{}') || {}; } catch (_e) { prevPref = {}; }
            if (a.defaultPalette) {
              prevPref.palette = a.defaultPalette;
              prevPref.theme = PALETTE_THEME[a.defaultPalette] ? 'light' : 'dark';
            }
            if (a.defaultMonoFont && MONO_STACKS[a.defaultMonoFont]) {
              prevPref.monoFont = a.defaultMonoFont;
            }
            localStorage.setItem('academy:appearance:v1', JSON.stringify(prevPref));
            if (serverVer) localStorage.setItem('academy:appearance:applied-server-version', serverVer);
            if (isNewAdminPush) localStorage.setItem('academy:appearance:user-custom', '0');
          } catch (_e) {}
        }
      })
      .catch(function () {});
  }
  syncPlatformAppearance();
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') syncPlatformAppearance();
  });

  window.addEventListener('storage', function (e) {
    if (e.key === 'academy:appearance:v1' || e.key === 'academy:theme:v1') applySavedPalette();
  });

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

  var isTransitioning = false;

  function resetTransition() {
    isTransitioning = false;
    var lp = document.getElementById('lp');
    if (lp) lp.classList.remove('is-leaving');
    var srcMark = document.getElementById('lp-mark');
    if (srcMark) {
      srcMark.style.visibility = '';
      srcMark.classList.remove('is-accent');
    }
    document.querySelectorAll('.lp-row.is-selected').forEach(function (n) { n.classList.remove('is-selected'); });
    document.querySelectorAll('.lp-portal, .lp-portal-stage').forEach(function (n) { n.remove(); });
  }

  function transitionTo(href, rowEl, titleText) {
    if (!href || href === '#' || isTransitioning) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.location.href = href;
      return;
    }
    isTransitioning = true;
    var lp = document.getElementById('lp');
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var rect = rowEl ? rowEl.getBoundingClientRect() : { top: vh * 0.2, left: 0, right: vw, bottom: vh * 0.4, width: vw, height: vh * 0.2 };
    var nameEl = rowEl ? rowEl.querySelector('.lp-name') : null;
    var name = titleText || (nameEl ? nameEl.textContent : 'Java Avancé');
    var srcMark = document.getElementById('lp-mark');
    var srcMarkRect = srcMark ? srcMark.getBoundingClientRect() : null;

    var portal = el('div', 'lp-portal');
    var stage = el('div', 'lp-portal-stage');
    var hero = el('div', 'lp-portal-hero');

    var portalMark = el('div', 'lp-portal-mark');
    if (srcMark) {
      var svgClone = srcMark.querySelector('svg');
      if (svgClone) {
        var cloned = svgClone.cloneNode(true);
        var ghostPaths = cloned.querySelectorAll('path');
        for (var gp = ghostPaths.length - 1; gp >= 0; gp--) {
          var ghost = ghostPaths[gp].cloneNode(false);
          ghost.setAttribute('class', 'splash-L-ghost');
          ghost.removeAttribute('pathLength');
          cloned.insertBefore(ghost, cloned.firstChild);
        }
        portalMark.appendChild(cloned);
      }
    }

    var title = el('span', 'lp-portal-title', name);
    hero.appendChild(portalMark);
    hero.appendChild(title);
    stage.appendChild(hero);

    document.body.appendChild(portal);
    document.body.appendChild(stage);

    /* Mesure FLIP exacte avant activation des transitions */
    var dstMarkRect = portalMark.getBoundingClientRect();
    var dstTitleRect = title.getBoundingClientRect();
    var srcTitleRect = nameEl ? nameEl.getBoundingClientRect() : rect;

    portalMark.style.transition = 'none';
    title.style.transition = 'none';

    if (srcMarkRect && dstMarkRect.width > 0) {
      var mdx = (srcMarkRect.left + srcMarkRect.width / 2) - (dstMarkRect.left + dstMarkRect.width / 2);
      var mdy = (srcMarkRect.top + srcMarkRect.height / 2) - (dstMarkRect.top + dstMarkRect.height / 2);
      var mScale = srcMarkRect.width / dstMarkRect.width;
      portalMark.style.transform = 'translate3d(' + mdx.toFixed(1) + 'px, ' + mdy.toFixed(1) + 'px, 0) scale(' + mScale.toFixed(3) + ')';
      srcMark.style.visibility = 'hidden';
    }

    var tdx = (srcTitleRect.left + srcTitleRect.width / 2) - (dstTitleRect.left + dstTitleRect.width / 2);
    var tdy = (srcTitleRect.top + srcTitleRect.height / 2) - (dstTitleRect.top + dstTitleRect.height / 2);
    title.style.transform = 'translate3d(' + tdx.toFixed(1) + 'px, ' + tdy.toFixed(1) + 'px, 0)';

    /* Force un seul layout synchrone avant de lancer la transition GPU */
    void stage.offsetWidth;
    portalMark.style.transition = '';
    title.style.transition = '';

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

    requestAnimationFrame(function () {
      if (lp) lp.classList.add('is-leaving');
      portal.classList.add('is-expanded');
      stage.classList.add('is-expanded');
    });

    /* Laisse le glissement (540ms) et le redessin du monogramme (900ms) se terminer proprement */
    setTimeout(go, 920);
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
          if (isTransitioning) return;
          var mark = document.getElementById('lp-mark');
          if (!mark) return;
          mark.classList.add('is-accent');
          replayMark(mark);
        });
        a.addEventListener('mouseleave', function () {
          if (isTransitioning) return;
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
    var reviewsLink = document.getElementById('lp-reviews');
    if (reviewsLink) {
      wireTransition(reviewsLink, function () { return reviewsLink; }, function () {
        return 'Avis & Retours';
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
