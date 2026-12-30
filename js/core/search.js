/* ==========================================================================
   Java Academy — Recherche globale (insensible à la casse et aux accents)
   Indexe les chapitres, sujets, exemples, notes et codes du cours.
   ========================================================================== */
(function (JA) {
  'use strict';

  const esc = JA.escapeHtml;

  let searchIndex = [];
  let wrap = null;
  let input = null;
  let resultsEl = null;

  function buildIndex() {
    searchIndex = [];
    JA.COURSE.forEach(function (ch) {
      const chPlain = JA.md.plain(ch.description || '');
      const topicTitles = ch.topics.map(function (t) { return t.title; }).join(' · ');
      searchIndex.push({
        kind: 'chapter',
        chapterId: ch.id,
        topicId: (ch.topics[0] && ch.topics[0].id) || null,
        chapterNumber: ch.number,
        title: ch.title,
        path: ch.pillarMeta.label + ' · Vue d’ensemble',
        plain: (chPlain + ' ' + topicTitles).trim(),
        haystack: JA.normalize(ch.title + ' ' + (ch.description || '') + ' ' + topicTitles),
        titleNorm: JA.normalize(ch.title)
      });

      ch.topics.forEach(function (t) {
        const parts = [t.title, JA.md.plain(t.content || '')];
        (t.examples || []).forEach(function (ex) {
          parts.push(ex.title || '', ex.note ? JA.md.plain(ex.note) : '', ex.expected || '', ex.code || '');
          (ex.extraFiles || []).forEach(function (f) {
            parts.push(f.name || '', f.code || '');
          });
        });
        const plain = parts.join(' ');
        searchIndex.push({
          kind: 'topic',
          chapterId: ch.id,
          topicId: t.id,
          chapterNumber: ch.number,
          title: t.title,
          path: 'Module ' + ch.number + ' · ' + ch.title,
          plain: plain,
          haystack: JA.normalize(plain + ' ' + ch.title),
          titleNorm: JA.normalize(t.title)
        });
      });
    });
  }

  function runSearch(rawQuery) {
    const q = JA.normalize(String(rawQuery || '').trim());
    const terms = q.split(/\s+/).filter(Boolean);
    if (!terms.length) return [];

    const matches = [];
    searchIndex.forEach(function (item) {
      for (let i = 0; i < terms.length; i++) {
        if (item.haystack.indexOf(terms[i]) === -1) return;
      }
      let score = 0;
      if (item.titleNorm === q) score += 120;
      else if (item.titleNorm.indexOf(q) !== -1) score += 55;
      else if (q.indexOf(item.titleNorm) !== -1 && item.titleNorm.length > 2) score += 25;

      terms.forEach(function (t) {
        if (item.titleNorm.indexOf(t) !== -1) score += 16;
        const first = item.haystack.indexOf(t);
        if (first !== -1) score += Math.max(0, 7 - first / 300);
        let idx = first;
        let count = 0;
        while (idx !== -1 && count < 8) {
          count++;
          idx = item.haystack.indexOf(t, idx + t.length);
        }
        score += count * 0.8;
      });
      if (item.kind === 'chapter') score -= 8;
      matches.push({ item: item, score: score });
    });

    matches.sort(function (a, b) {
      return b.score - a.score || a.item.plain.length - b.item.plain.length || a.item.title.localeCompare(b.item.title);
    });
    return matches.slice(0, 16).map(function (m) { return m.item; });
  }

  function escapeRegex(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function highlightTerms(text, query) {
    const escaped = esc(text);
    const terms = String(query || '').trim().split(/\s+/).filter(Boolean).sort(function (a, b) { return b.length - a.length; }).map(escapeRegex);
    if (!terms.length) return escaped;
    try {
      return escaped.replace(new RegExp('(' + terms.join('|') + ')', 'gi'), '<mark>$1</mark>');
    } catch (_e) {
      return escaped;
    }
  }

  function makeSnippet(plain, query) {
    const clean = String(plain || '').replace(/\s+/g, ' ').trim();
    if (!clean) return '';
    const terms = JA.normalize(query).split(/\s+/).filter(Boolean);
    const lower = JA.normalize(clean);
    let first = -1;
    terms.forEach(function (t) {
      const i = lower.indexOf(t);
      if (i !== -1 && (first === -1 || i < first)) first = i;
    });
    if (first < 0) first = 0;
    const start = Math.max(0, first - 70);
    const end = Math.min(clean.length, first + 160);
    return (start > 0 ? '… ' : '') + clean.slice(start, end) + (end < clean.length ? ' …' : '');
  }

  function renderResults(query) {
    if (!resultsEl) return;
    if (!String(query || '').trim()) {
      resultsEl.hidden = true;
      resultsEl.innerHTML = '';
      return;
    }
    const results = JA.runtime.searchResults;
    resultsEl.hidden = false;
    if (!results.length) {
      resultsEl.innerHTML = '<div class="search-empty">Aucun résultat pour « ' + esc(query) + ' ».<br><small>Essayez : « polymorphisme », « ArrayList », « PreparedStatement », « exception », « thread »…</small></div>';
      return;
    }

    let html = '<div class="search-results-head">' + results.length + ' résultat' + (results.length > 1 ? 's' : '') + ' pour « ' + esc(query) + ' »</div>';
    results.forEach(function (item, i) {
      const snippet = makeSnippet(item.plain, query);
      html += '<button type="button" class="search-result' + (i === JA.runtime.searchSelected ? ' is-selected' : '') + '" role="option" data-result-index="' + i + '">';
      html += '<span class="search-result-badge">' + item.chapterNumber + '</span>';
      html += '<span class="search-result-main">';
      html += '<span class="search-result-title">' + highlightTerms(item.title, query) + '</span>';
      html += '<span class="search-result-path">' + esc(item.path) + ' · ' + (item.kind === 'chapter' ? 'Vue d’ensemble' : 'Sujet') + '</span>';
      if (snippet) html += '<span class="search-result-snippet">' + highlightTerms(snippet, query) + '</span>';
      html += '</span></button>';
    });
    resultsEl.innerHTML = html;
  }

  let searchTrackTimer = null;
  function onInput() {
    const q = input.value;
    JA.runtime.searchSelected = -1;
    JA.runtime.searchResults = runSearch(q);
    renderResults(q);
    if (searchTrackTimer) clearTimeout(searchTrackTimer);
    const trimmed = String(q || '').trim();
    if (trimmed.length >= 2 && JA.track) {
      const hits = JA.runtime.searchResults.length;
      searchTrackTimer = setTimeout(function () {
        JA.track('course.search', hits ? 'hit' : 'zero_hits', {
          ok: hits > 0,
          meta: trimmed.toLowerCase().slice(0, 60)
        });
      }, 900);
    }
  }

  function close(clearInput) {
    if (!resultsEl) return;
    resultsEl.hidden = true;
    if (clearInput) {
      input.value = '';
      JA.runtime.searchResults = [];
      JA.runtime.searchSelected = -1;
    }
  }

  function updateSelection() {
    if (!resultsEl) return;
    JA.$$('.search-result', resultsEl).forEach(function (el, i) {
      el.classList.toggle('is-selected', i === JA.runtime.searchSelected);
    });
    const selected = resultsEl.querySelector('.search-result.is-selected');
    if (selected && selected.scrollIntoView) selected.scrollIntoView({ block: 'nearest' });
  }

  function selectResult(index) {
    const item = JA.runtime.searchResults[index];
    if (!item) return;
    const query = input ? input.value : '';
    close(true);
    JA.navigateTo(item.chapterId, item.kind === 'chapter' ? null : item.topicId, {
      flash: item.kind !== 'chapter',
      mobileCourse: true,
      searchQuery: query
    });
    JA.toast('Résultat ouvert : ' + item.title, 1700);
  }

  JA.focusSearch = function () {
    if (!input) return;
    input.focus();
    input.select();
    if (input.value.trim()) onInput();
  };

  JA.initSearch = function () {
    wrap = JA.$('#search-wrap');
    input = JA.$('#search-input');
    resultsEl = JA.$('#search-results');
    if (!wrap || !input || !resultsEl) return;

    buildIndex();

    input.addEventListener('input', onInput);
    input.addEventListener('focus', function () {
      if (input.value.trim()) onInput();
    });
    input.addEventListener('keydown', function (event) {
      const results = JA.runtime.searchResults;
      if (event.key === 'ArrowDown') {
        if (!results.length) return;
        event.preventDefault();
        JA.runtime.searchSelected = (JA.runtime.searchSelected + 1) % results.length;
        updateSelection();
      } else if (event.key === 'ArrowUp') {
        if (!results.length) return;
        event.preventDefault();
        JA.runtime.searchSelected = JA.runtime.searchSelected <= 0 ? results.length - 1 : JA.runtime.searchSelected - 1;
        updateSelection();
      } else if (event.key === 'Enter') {
        const idx = JA.runtime.searchSelected >= 0 ? JA.runtime.searchSelected : 0;
        if (results[idx]) {
          event.preventDefault();
          selectResult(idx);
        }
      } else if (event.key === 'Escape') {
        event.preventDefault();
        close(true);
        input.blur();
      }
    });

    resultsEl.addEventListener('click', function (event) {
      const btn = event.target.closest('[data-result-index]');
      if (!btn) return;
      selectResult(Number(btn.dataset.resultIndex));
    });

    document.addEventListener('click', function (event) {
      if (!wrap.contains(event.target)) close(false);
    });
  };
})(window.JA = window.JA || {});
