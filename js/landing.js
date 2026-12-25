/* Page d'accueil optionnelle : lit projects.json et construit l'index.
   Aucune dépendance. Le thème stocké par l'application est réutilisé (palette). */
(function () {
  'use strict';

  var FALLBACK = [{ id: 'java-academy', title: 'Java Academy', subtitle: 'Cours interactif de Java', meta: '', entry: 'index.html', status: 'active' }];
  var PALETTE_THEME = { daylight: 'light', cahier: 'light', sage: 'light', mist: 'light', blush: 'light', chalk: 'light', honey: 'light', lilac: 'light', coral: 'light', orchid: 'light' };

  function applySavedPalette() {
    try {
      var saved = JSON.parse(localStorage.getItem('java-academy:state:v1') || 'null');
      if (saved && /^[a-z]+$/.test(saved.palette || '')) {
        document.documentElement.dataset.palette = saved.palette;
        document.documentElement.dataset.theme = PALETTE_THEME[saved.palette] ? 'light' : 'dark';
      }
    } catch (_e) { /* palette par défaut */ }
  }

  function safeEntry(entry) {
    // Autorise chemins relatifs et http(s) ; refuse javascript:, data:, etc.
    var e = String(entry || '');
    return /^(https?:\/\/|\.{0,2}\/|[\w-][\w./-]*$)/i.test(e) ? e : '#';
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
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
      li.appendChild(a);
      list.appendChild(li);
    });
    document.getElementById('lp-count').textContent = projects.length + (projects.length > 1 ? ' projets' : ' projet');
    var first = list.querySelector('a');
    if (first) document.getElementById('lp-continue').href = first.getAttribute('href');
  }

  applySavedPalette();
  document.getElementById('lp-year').textContent = String(new Date().getFullYear());

  fetch('projects.json', { headers: { Accept: 'application/json' } })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (data) { render(Array.isArray(data.projects) ? data.projects : FALLBACK); })
    .catch(function () { render(FALLBACK); }); // état d'erreur : on garde au moins le projet courant
})();
