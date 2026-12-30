/* ==========================================================================
   COO en UML — Atelier UML interactif (Explorateur, Éditeur DSL, Aperçu SVG
   pan/zoom, Validateur déterministe, Squelette Java & Guide DSL).
   ========================================================================== */
(function (JA) {
  'use strict';

  const $ = JA.$;
  const esc = JA.escapeHtml;

  let userModels = {};
  let activeExerciseId = 'td1-ex1-borne';
  let activeUserModelId = '';
  let lastValidation = null;
  let umlCanvas = null;
  let previewZoom = 1;
  let previewPanX = 0;
  let previewPanY = 0;
  let previewDragging = false;
  let previewDragStart = { x: 0, y: 0, px: 0, py: 0 };
  let renderTimer = null;
  let inlineMode = null;

  /* -------------------- Persistance per-user (scoped) -------------------- */
  function loadUserModels() {
    try {
      const raw = JA.auth && JA.auth.readScoped
        ? JA.auth.readScoped(localStorage, JA.MODELS_KEY)
        : localStorage.getItem(JA.MODELS_KEY);
      const parsed = JSON.parse(raw || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_e) {
      return {};
    }
  }

  function saveUserModels() {
    try {
      const json = JSON.stringify(userModels);
      if (JA.auth && JA.auth.writeScoped) JA.auth.writeScoped(localStorage, JA.MODELS_KEY, json);
      else localStorage.setItem(JA.MODELS_KEY, json);
    } catch (_e) { /* quota */ }
  }

  function getExercisesMap() {
    return (window.UML_MODELS && window.UML_MODELS.exercises) || {};
  }

  function getTemplates() {
    return (window.UML_MODELS && window.UML_MODELS.templates) || [];
  }

  function getActiveExercise() {
    return activeExerciseId ? (getExercisesMap()[activeExerciseId] || null) : null;
  }

  /* ------------------------- Explorer Rendering ------------------------- */
  function renderExplorer() {
    const myTree = $('#uml-my-tree');
    const tplTree = $('#uml-tpl-tree');
    const exTree = $('#uml-ex-tree');

    if (myTree) {
      const ids = Object.keys(userModels);
      if (!ids.length) {
        myTree.innerHTML = '<div class="uml-tree-empty">Aucun modèle enregistré. Cliquez sur + pour créer un fichier <code>.uml</code>.</div>';
      } else {
        myTree.innerHTML = ids.map(function (id) {
          const m = userModels[id];
          const active = activeUserModelId === id;
          return '<div class="uml-tree-row' + (active ? ' is-active' : '') + '" data-user-model="' + esc(id) + '" role="treeitem" tabindex="0">' +
            '<span class="uml-tree-ico">◇</span>' +
            '<span class="uml-tree-name">' + esc(m.name || id) + '</span>' +
            '<button type="button" class="uml-tree-del" data-del-model="' + esc(id) + '" title="Supprimer" aria-label="Supprimer">×</button>' +
            '</div>';
        }).join('');
      }
    }

    if (tplTree) {
      tplTree.innerHTML = getTemplates().map(function (tpl) {
        const active = !activeUserModelId && !activeExerciseId && JA.state.activeModelId === tpl.id;
        return '<div class="uml-tree-row' + (active ? ' is-active' : '') + '" data-tpl-id="' + esc(tpl.id) + '" role="treeitem" tabindex="0">' +
          '<span class="uml-tree-ico">◈</span>' +
          '<span class="uml-tree-name">' + esc(tpl.name) + '</span>' +
          '<span class="uml-tree-tag">' + esc(tpl.diagramType) + '</span>' +
          '</div>';
      }).join('');
    }

    if (exTree) {
      const exMap = getExercisesMap();
      exTree.innerHTML = Object.keys(exMap).map(function (id) {
        const ex = exMap[id];
        const active = !activeUserModelId && activeExerciseId === id;
        const badge = ex.official
          ? '<span class="uml-tree-tag is-official" title="Corrigé officiel PDF">PDF</span>'
          : '<span class="uml-tree-tag is-nonofficial" title="Corrigé proposé non officiel">Prop.</span>';
        return '<div class="uml-tree-row' + (active ? ' is-active' : '') + '" data-ex-id="' + esc(id) + '" role="treeitem" tabindex="0">' +
          '<span class="uml-tree-ico">▸</span>' +
          '<span class="uml-tree-name">' + esc(ex.title) + '</span>' +
          badge +
          '</div>';
      }).join('');
    }
  }

  function updateToolbarHeader() {
    const labelEl = $('#editor-example-label');
    const tabTitle = $('#uml-active-tab-name');
    const ex = getActiveExercise();
    let title = 'modele.uml';
    if (activeUserModelId && userModels[activeUserModelId]) {
      title = userModels[activeUserModelId].name || 'modele.uml';
    } else if (ex) {
      title = ex.id + '.uml';
    } else if (JA.state.activeModelId) {
      title = JA.state.activeModelId + '.uml';
    }
    if (tabTitle) tabTitle.textContent = title;
    if (labelEl) {
      if (ex) {
        labelEl.textContent = ex.title;
        labelEl.hidden = false;
      } else {
        labelEl.hidden = true;
      }
    }
    const sel = $('#main-class-select');
    if (sel) {
      const val = activeExerciseId || JA.state.activeModelId || '';
      if (sel.querySelector('option[value="' + val + '"]')) sel.value = val;
    }
  }

  function populateModelSelect() {
    const sel = $('#main-class-select');
    if (!sel) return;
    const exMap = getExercisesMap();
    const opts = ['<optgroup label="Exercices TD & TP">'];
    Object.keys(exMap).forEach(function (id) {
      opts.push('<option value="' + esc(id) + '">' + esc(exMap[id].title) + '</option>');
    });
    opts.push('</optgroup><optgroup label="Gabarits UML (7)">');
    getTemplates().forEach(function (t) {
      opts.push('<option value="' + esc(t.id) + '">' + esc(t.name) + ' (' + esc(t.diagramType) + ')</option>');
    });
    opts.push('</optgroup>');
    sel.innerHTML = opts.join('');
  }

  /* ----------------------- Live Preview (Pan / Zoom) --------------------- */
  function applyPreviewTransform() {
    const stage = $('#uml-preview-stage');
    if (!stage) return;
    stage.style.transform = 'translate(' + Math.round(previewPanX) + 'px, ' + Math.round(previewPanY) + 'px) scale(' + previewZoom.toFixed(3) + ')';
    const zBadge = $('#uml-zoom-pct');
    if (zBadge) zBadge.textContent = Math.round(previewZoom * 100) + '%';
  }

  function resetPreviewView() {
    previewZoom = 1;
    previewPanX = 0;
    previewPanY = 0;
    applyPreviewTransform();
  }

  function renderPreview(code) {
    const stage = $('#uml-preview-stage');
    const errEl = $('#uml-preview-error');
    const statusText = $('#pg-provider-text');
    const fileCount = $('#pg-file-count');
    if (!stage) return;

    const dg = window.JavaAcademyDiagram;
    const spec = dg && dg.parse ? dg.parse(code) : null;
    const svg = dg && dg.render ? dg.render(code) : '';

    if (!spec || !svg) {
      stage.innerHTML = '';
      if (errEl) {
        errEl.hidden = false;
        errEl.textContent = 'Impossible de générer le schéma : vérifiez la ligne d’en-tête (`type: usecase | package | class | object | sequence | state | activity`) et vos déclarations.';
      }
      if (statusText) statusText.textContent = 'Erreur de syntaxe DSL';
      return;
    }

    if (errEl) errEl.hidden = true;
    stage.innerHTML = svg;
    const svgEl = stage.querySelector('svg');
    if (svgEl) {
      svgEl.style.maxWidth = 'none';
      svgEl.style.minWidth = '0';
    }
    applyPreviewTransform();

    const typeLabels = {
      usecase: 'Cas d’utilisation',
      package: 'Packages',
      class: (spec.classes && spec.classes.every(function (c) { return c.instance || c.isNote; })) ? 'Objets' : 'Classes',
      sequence: 'Séquence',
      state: 'États-transitions',
      activity: 'Activités',
      flow: 'Flux',
      tree: 'Arbre',
      nested: 'Imbriqué'
    };
    if (statusText) statusText.textContent = 'Atelier UML · ' + (typeLabels[spec.type] || spec.type);

    const elemCount = (spec.usecases && spec.usecases.length) ||
      (spec.classes && spec.classes.length) ||
      (spec.packages && spec.packages.length) ||
      (spec.participants && spec.participants.length) ||
      (spec.states && spec.states.length) ||
      (spec.nodes && spec.nodes.length) || 0;
    if (fileCount) fileCount.textContent = elemCount + ' élément' + (elemCount > 1 ? 's' : '');
  }

  /* ----------------------- Deterministic Validation ---------------------- */
  function renderValidation(code) {
    const panel = $('#uml-check-panel');
    const dot = $('#check-dot');
    const timing = $('#console-timing');
    if (!panel || !window.UmlValidator) return null;

    const ex = getActiveExercise();
    const t0 = performance.now();
    const report = window.UmlValidator.validate(code, ex);
    const ms = Math.max(1, Math.round(performance.now() - t0));
    lastValidation = report;

    if (timing) timing.textContent = report.passed + '/' + report.total + ' · ' + ms + ' ms';
    if (dot) {
      dot.hidden = false;
      dot.classList.toggle('is-ok', report.ok);
      dot.classList.toggle('is-err', !report.ok);
    }

    let html = '<div class="uml-check-wrap">';
    html += '<div class="uml-check-head">';
    html += '<div class="uml-check-summary ' + (report.ok ? 'is-ok' : (report.hasErrors ? 'is-err' : 'is-warn')) + '">';
    html += '<strong>' + (report.ok ? 'Conforme' : (report.hasErrors ? 'À corriger' : 'Points d’attention')) + '</strong>';
    html += '<span class="tabular">' + report.passed + ' / ' + report.total + ' critères</span>';
    html += '</div>';
    html += '<div class="uml-check-actions">';
    if (ex) {
      html += '<button type="button" class="sqlwb-btn" id="btn-uml-load-solution" title="Charger la solution de référence dans l’éditeur">Voir solution</button>';
    }
    html += '<button type="button" class="sqlwb-btn is-accent" id="btn-uml-ask-ai" title="Demander une explication pédagogique au Tuteur IA avec ce rapport">Expliquer avec le Tuteur IA</button>';
    html += '</div></div>';

    if (ex && !ex.official) {
      html += '<div class="uml-nonofficial-note"><strong>Note :</strong> Cet exercice (' + esc(ex.title) + ') ne dispose pas de corrigé PDF officiel dans l’archive M353. Les critères ci-dessous vérifient les règles clés du cours — confirmez les nuances en séance.</div>';
    }

    html += '<div class="uml-check-scope">Validateur déterministe : contrôle objectif des éléments, relations, sens <code>«include»</code>/<code>«extend»</code>, cardinalités et règles UML. Pour les choix qualitatifs de modélisation, utilisez le Tuteur IA.</div>';

    html += '<ul class="uml-check-list">';
    report.items.forEach(function (it) {
      const icon = it.ok ? '✓' : (it.level === 'warn' ? '!' : '✗');
      const cls = it.ok ? 'is-ok' : (it.level === 'warn' ? 'is-warn' : 'is-err');
      html += '<li class="uml-check-item ' + cls + '">';
      html += '<span class="uml-check-ico" aria-hidden="true">' + icon + '</span>';
      html += '<div class="uml-check-copy"><div class="uml-check-label">' + esc(it.label) + '</div>';
      if (it.detail) html += '<div class="uml-check-detail">' + esc(it.detail) + '</div>';
      html += '</div></li>';
    });
    html += '</ul></div>';
    panel.innerHTML = html;

    const btnSol = $('#btn-uml-load-solution');
    if (btnSol && ex) {
      btnSol.addEventListener('click', function () {
        JA.UmlEditor.setValue(ex.solution);
        refreshAll(ex.solution);
        syncCanvasFromCode(ex.solution);
        JA.toast('Solution chargée dans l’Atelier UML', 1800);
      });
    }
    const btnAi = $('#btn-uml-ask-ai');
    if (btnAi) {
      btnAi.addEventListener('click', function () {
        if (!JA.AI) return;
        if (typeof JA.AI.open === 'function') JA.AI.open();
        const prompt = report.ok
          ? 'Mon diagramme passe tous les contrôles structurels. Peux-tu faire une revue pédagogique (lisibilité, nommage, cas limites d’examen) ?'
          : 'Explique-moi les points signalés par le validateur déterministe sur mon diagramme UML et comment les corriger proprement.';
        if (typeof JA.AI.ask === 'function') {
          JA.AI.ask(prompt);
        } else {
          const inp = $('#ai-input');
          if (inp) { inp.value = prompt; inp.focus(); }
        }
      });
    }

    return report;
  }

  /* ----------------------- Java Skeleton Tab ----------------------------- */
  function renderJavaExport(code) {
    const panel = $('#uml-java-panel');
    if (!panel || !window.UmlJavaExport) return;
    const res = window.UmlJavaExport.generate(code);
    if (!res.supported) {
      panel.innerHTML =
        '<div class="uml-java-empty">' +
          '<p>' + esc(res.reason) + '</p>' +
          '<p class="uml-java-links">Passerelles Java Avancé : ' +
            '<a href="java.html#ch2-classes-objets">Classes &amp; Objets</a> · ' +
            '<a href="java.html#ch2-heritage">Héritage</a> · ' +
            '<a href="java.html#ch2-abstrait-interfaces">Abstrait &amp; Interfaces</a>' +
          '</p>' +
        '</div>';
      return;
    }
    const highlighted = (window.JavaMarkdown && window.JavaMarkdown.highlightJava)
      ? window.JavaMarkdown.highlightJava(res.code)
      : esc(res.code);
    panel.innerHTML =
      '<div class="uml-java-wrap">' +
        '<div class="uml-java-bar">' +
          '<span>' + res.classCount + ' classe(s)/interface(s) traduites en Java</span>' +
          '<div class="uml-java-actions">' +
            '<a class="sqlwb-btn" href="java.html#ch2-abstrait-interfaces">Ouvrir cours Java →</a>' +
            '<button type="button" class="sqlwb-btn is-accent" id="btn-copy-java-skel">Copier le code Java</button>' +
          '</div>' +
        '</div>' +
        '<pre class="uml-java-pre"><code>' + highlighted + '</code></pre>' +
      '</div>';

    const copyBtn = $('#btn-copy-java-skel');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(res.code).then(function () {
            JA.toast('Squelette Java copié dans le presse-papiers', 1800);
          });
        }
      });
    }
  }

  /* --------------------------- DSL Guide Tab ----------------------------- */
  function renderGuide() {
    const panel = $('#uml-guide-panel');
    if (!panel) return;
    const cards = [
      {
        title: 'Cas d’utilisation (`type: usecase`)',
        snippet: 'actor Client [primary]\nuc cmd "Commander"\nuc auth "Authentifier"\nClient -- cmd\ncmd ..> auth : «include»\nopt ..> cmd : «extend»'
      },
      {
        title: 'Packages (`type: package`)',
        snippet: 'pkg ui "Interface"\n  + Vue\npkg api "Services"\n  + Auth\nui ..> api : «import»'
      },
      {
        title: 'Classes & Relations (`type: class`)',
        snippet: 'abstract Personne\n  - nom : String\nclass Etudiant\nPersonne <|-- Etudiant\nProjet "1" *-- "2..*" Livrable\nGroupe "0..*" o-- "4..5" Etudiant'
      },
      {
        title: 'Objets (`type: object`)',
        snippet: 'object s "salah : Auteur"\n  nom = "Salah"\nobject d "doc1 : Document"\n  pages = 12\ns -- d : redige'
      },
      {
        title: 'Séquence & Fragments (`type: sequence`)',
        snippet: 'actor Client\nparticipant Sys ": Systeme"\nClient -> Sys : requete()\nalt [valide]\n  Sys --> Client : ok\nelse [invalide]\n  Sys --> Client : erreur\nend'
      },
      {
        title: 'États-transitions (`type: state`)',
        snippet: 'state Dispo "Disponible"\n  initial: true\n  entry / init()\nstate Emprunte "Emprunté"\nDispo -> Emprunte : emprunter() [nb < 5]'
      },
      {
        title: 'Activités & Swimlanes (`type: activity`)',
        snippet: 'lane chef "Chef"\n  start\n  action a1 "Ouvrir"\n  decision ok "OK ?"\n  end\nstart -> a1\na1 -> ok\nok -> end : [oui]'
      }
    ];
    panel.innerHTML = '<div class="uml-guide-grid">' + cards.map(function (c, i) {
      return '<div class="uml-guide-card">' +
        '<div class="uml-guide-head"><span>' + esc(c.title) + '</span>' +
        '<button type="button" class="sqlwb-btn" data-insert-guide="' + i + '">Insérer</button></div>' +
        '<pre><code>' + esc(c.snippet) + '</code></pre>' +
        '</div>';
    }).join('') + '</div>';

    panel.querySelectorAll('[data-insert-guide]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const idx = Number(btn.getAttribute('data-insert-guide'));
        if (cards[idx]) {
          JA.UmlEditor.insertText('\n' + cards[idx].snippet + '\n');
          JA.toast('Extrait UML inséré', 1500);
        }
      });
    });
  }

  /* ----------------------- Export SVG / PNG ------------------------------ */
  function exportActivePreview(format) {
    const svgEl = $('#uml-preview-stage svg');
    if (!svgEl) {
      JA.toast('Aucun schéma valide à exporter', 1800);
      return;
    }
    const vb = (svgEl.getAttribute('viewBox') || '').trim().split(/\s+/).map(Number);
    const w = (vb.length === 4 && vb[2] > 0) ? vb[2] : 800;
    const h = (vb.length === 4 && vb[3] > 0) ? vb[3] : 450;
    const clone = svgEl.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(w));
    clone.setAttribute('height', String(h));
    clone.removeAttribute('style');

    const props = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-decoration', 'text-anchor'];
    const origNodes = svgEl.querySelectorAll('*');
    const cloneNodes = clone.querySelectorAll('*');
    for (let i = 0; i < origNodes.length && i < cloneNodes.length; i++) {
      const cs = window.getComputedStyle(origNodes[i]);
      let s = '';
      for (let p = 0; p < props.length; p++) {
        const v = cs.getPropertyValue(props[p]);
        if (v) s += props[p] + ':' + v + ';';
      }
      if (s) cloneNodes[i].setAttribute('style', s);
    }
    const bgColor = window.getComputedStyle($('#uml-preview-canvas') || document.body).backgroundColor || '#ffffff';
    const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bgRect.setAttribute('x', String(vb.length === 4 ? vb[0] : 0));
    bgRect.setAttribute('y', String(vb.length === 4 ? vb[1] : 0));
    bgRect.setAttribute('width', String(w));
    bgRect.setAttribute('height', String(h));
    bgRect.setAttribute('fill', bgColor);
    clone.insertBefore(bgRect, clone.firstChild);

    const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(clone);
    const filename = (activeExerciseId || activeUserModelId || 'schema-uml').replace(/[^a-z0-9_-]+/gi, '-');

    function download(url, ext) {
      const a = document.createElement('a');
      a.href = url;
      a.download = filename + '.' + ext;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }

    if (format === 'svg') {
      const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      download(url, 'svg');
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      JA.toast('Export SVG téléchargé', 1600);
      return;
    }

    const img = new Image();
    img.onload = function () {
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(w * 2);
      canvas.height = Math.round(h * 2);
      const ctx = canvas.getContext('2d');
      ctx.scale(2, 2);
      ctx.drawImage(img, 0, 0, w, h);
      download(canvas.toDataURL('image/png'), 'png');
      JA.toast('Export PNG téléchargé', 1600);
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
  }

  /* ----------------------- Tabs & Lower Console -------------------------- */
  function syncCanvasFromCode(code) {
    if (umlCanvas && typeof umlCanvas.importFromDsl === 'function') {
      umlCanvas.importFromDsl(code);
    }
  }

  function setActiveTab(tab) {
    const allowed = { canvas: 1, preview: 1, check: 1, java: 1, guide: 1 };
    const next = allowed[tab] ? tab : 'canvas';
    JA.state.umlTab = next;
    JA.saveState();

    JA.$$('[data-uml-tab]').forEach(function (btn) {
      const active = btn.dataset.umlTab === next;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    const map = {
      canvas: $('#uml-canvas-panel'),
      preview: $('#uml-preview-panel'),
      check: $('#uml-check-panel'),
      java: $('#uml-java-panel'),
      guide: $('#uml-guide-panel')
    };
    Object.keys(map).forEach(function (k) {
      if (map[k]) map[k].hidden = k !== next;
    });

    const prevTools = $('#uml-preview-tools');
    if (prevTools) prevTools.hidden = next !== 'preview';

    if (JA.state.consoleCollapsed) toggleConsoleCollapse(false);
    if (next === 'check') renderValidation(JA.UmlEditor.getValue());
    if (next === 'java') renderJavaExport(JA.UmlEditor.getValue());
  }

  function applyExplorerState() {
    const exp = $('#project-explorer');
    const res = $('#explorer-resizer');
    const btn = $('#btn-explorer-toggle');
    const open = Boolean(JA.state.explorerOpen);
    if (exp) {
      exp.hidden = !open;
      exp.style.width = (JA.state.explorerWidth || 215) + 'px';
    }
    if (res) res.hidden = !open;
    if (btn) btn.setAttribute('aria-pressed', String(open));
    if (JA.runtime.editor && JA.runtime.editor.layout) JA.runtime.editor.layout();
  }

  function toggleConsoleCollapse(force) {
    const view = $('#console-view');
    const res = $('#console-resizer');
    const next = typeof force === 'boolean' ? force : !JA.state.consoleCollapsed;
    JA.state.consoleCollapsed = next;
    if (view) {
      view.classList.toggle('is-collapsed', next);
      view.style.height = next ? '36px' : (JA.state.consoleHeight || 320) + 'px';
    }
    if (res) res.hidden = next;
    JA.saveState();
    if (JA.runtime.editor && JA.runtime.editor.layout) JA.runtime.editor.layout();
  }

  function refreshAll(code) {
    JA.state.umlCode = code;
    if (activeUserModelId && userModels[activeUserModelId]) {
      userModels[activeUserModelId].code = code;
      saveUserModels();
    }
    renderPreview(code);
    renderValidation(code);
    renderJavaExport(code);
    JA.saveState();
  }

  function loadExercise(exId, opts) {
    const ex = getExercisesMap()[exId];
    if (!ex) return;
    activeUserModelId = '';
    activeExerciseId = exId;
    JA.state.activeModelId = exId;
    JA.UmlEditor.setValue(ex.starter);
    resetPreviewView();
    updateToolbarHeader();
    renderExplorer();
    refreshAll(ex.starter);
    syncCanvasFromCode(ex.starter);
    if (opts && opts.showCheck) setActiveTab('check');
    else setActiveTab(JA.state.umlTab === 'preview' ? 'preview' : 'canvas');
    if (JA.track) JA.track('uml-workbench', 'load-exercise', { meta: exId });
  }

  function loadTemplate(tplId) {
    const tpl = getTemplates().find(function (t) { return t.id === tplId; });
    if (!tpl) return;
    activeUserModelId = '';
    activeExerciseId = '';
    JA.state.activeModelId = tpl.id;
    JA.UmlEditor.setValue(tpl.code);
    resetPreviewView();
    updateToolbarHeader();
    renderExplorer();
    refreshAll(tpl.code);
    syncCanvasFromCode(tpl.code);
    setActiveTab(JA.state.umlTab === 'preview' ? 'preview' : 'canvas');
    if (JA.track) JA.track('uml-workbench', 'load-template', { meta: tpl.diagramType });
  }

  function loadUserModel(id) {
    const m = userModels[id];
    if (!m) return;
    activeUserModelId = id;
    activeExerciseId = '';
    JA.state.activeModelId = id;
    JA.UmlEditor.setValue(m.code || '');
    resetPreviewView();
    updateToolbarHeader();
    renderExplorer();
    refreshAll(m.code || '');
    syncCanvasFromCode(m.code || '');
    setActiveTab(JA.state.umlTab === 'preview' ? 'preview' : 'canvas');
  }

  /* ----------------------- Core Shell Hooks ------------------------------ */
  JA.loadExampleIntoPlayground = function (ex, opts) {
    if (!ex) return;
    if (ex.modelId && getExercisesMap()[ex.modelId]) {
      loadExercise(ex.modelId, opts);
    } else {
      activeUserModelId = '';
      activeExerciseId = '';
      JA.state.activeModelId = ex.id || 'exemple';
      JA.UmlEditor.setValue(ex.code || '');
      resetPreviewView();
      updateToolbarHeader();
      renderExplorer();
      refreshAll(ex.code || '');
      syncCanvasFromCode(ex.code || '');
      setActiveTab(JA.state.umlTab === 'preview' ? 'preview' : 'canvas');
    }
    if (JA.state.workspaceMode === 'course' && typeof JA.setWorkspaceMode === 'function') {
      JA.setWorkspaceMode('split');
    }
    JA.toast('Modèle chargé dans l’Atelier UML', 1600);
  };

  JA.runExample = function (ex) {
    JA.loadExampleIntoPlayground(ex, { showCheck: Boolean(ex && ex.exercise) });
    if (JA.track) JA.track('uml-workbench', 'run-example', { meta: (ex && ex.id) || '' });
  };

  JA.initExecution = function () {
    // 100% côté client : aucun moteur serveur à initialiser
  };

  JA.UmlWorkbench = {
    getAiContext: function () {
      const code = JA.UmlEditor ? JA.UmlEditor.getValue() : '';
      const ex = getActiveExercise();
      const parts = [];
      if (ex) {
        parts.push('Exercice actif : ' + ex.title + (ex.official ? ' (PDF officiel)' : ' (proposition non officielle)'));
      }
      if (code && code.trim()) {
        parts.push('Modèle UML courant dans l’Atelier :\n```uml\n' + code.trim().slice(0, 1800) + '\n```');
      }
      if (lastValidation && lastValidation.summaryText) {
        parts.push(lastValidation.summaryText);
      }
      return parts.join('\n\n');
    },
    validateNow: function () {
      const code = JA.UmlEditor.getValue();
      const r = renderValidation(code);
      setActiveTab('check');
      return r;
    }
  };

  JA.initPlayground = function () {
    userModels = loadUserModels();
    populateModelSelect();

    const exMap = getExercisesMap();
    let initialCode = JA.state.umlCode;
    if (!initialCode) {
      const initEx = exMap[JA.state.activeModelId] || exMap['td1-ex1-borne'];
      if (initEx) {
        activeExerciseId = initEx.id;
        initialCode = initEx.starter;
      } else {
        activeExerciseId = '';
        initialCode = (getTemplates()[0] && getTemplates()[0].code) || '';
      }
    } else if (exMap[JA.state.activeModelId]) {
      activeExerciseId = JA.state.activeModelId;
    } else if (userModels[JA.state.activeModelId]) {
      activeUserModelId = JA.state.activeModelId;
      activeExerciseId = '';
    } else {
      activeExerciseId = '';
    }

    JA.UmlEditor.init(initialCode);
    JA.UmlEditor.onChange(function (val) {
      if (renderTimer) clearTimeout(renderTimer);
      renderTimer = setTimeout(function () { refreshAll(val); }, 200);
    });
    JA.UmlEditor.onCursor(function (ln, col) {
      const el = $('#pg-cursor');
      if (el) el.textContent = 'Ln ' + ln + ', Col ' + col;
    });
    JA.UmlEditor.onRun(function () {
      const code = JA.UmlEditor.getValue();
      refreshAll(code);
      setActiveTab('check');
      if (JA.track) JA.track('uml-workbench', 'verify', { meta: activeExerciseId || 'free' });
    });

    renderGuide();
    renderExplorer();
    updateToolbarHeader();
    applyExplorerState();

    const consoleView = $('#console-view');
    if (consoleView) {
      consoleView.style.height = JA.state.consoleCollapsed ? '36px' : (JA.state.consoleHeight || 320) + 'px';
      consoleView.classList.toggle('is-collapsed', Boolean(JA.state.consoleCollapsed));
    }

    const canvasRoot = $('#uml-canvas-panel');
    if (canvasRoot && JA.UmlCanvas && typeof JA.UmlCanvas.create === 'function') {
      umlCanvas = JA.UmlCanvas.create({
        root: canvasRoot,
        onRequestDsl: function () { return JA.UmlEditor ? JA.UmlEditor.getValue() : ''; },
        onSyncDsl: function (dsl) {
          if (!dsl) return;
          JA.UmlEditor.setValue(dsl);
          refreshAll(dsl);
          if (JA.track) JA.track('uml-workbench', 'canvas-sync', { meta: activeExerciseId || 'free' });
        }
      });
    }

    refreshAll(initialCode);
    syncCanvasFromCode(initialCode);
    setActiveTab(JA.state.umlTab || 'canvas');

    // Bindings Toolbar & Explorer
    const btnRun = $('#btn-run');
    if (btnRun) btnRun.addEventListener('click', function () {
      const code = JA.UmlEditor.getValue();
      refreshAll(code);
      setActiveTab('check');
      if (JA.track) JA.track('uml-workbench', 'verify', { meta: activeExerciseId || 'free' });
    });

    const btnReset = $('#btn-reset');
    if (btnReset) btnReset.addEventListener('click', function () {
      const ex = getActiveExercise();
      if (ex) {
        JA.UmlEditor.setValue(ex.starter);
        refreshAll(ex.starter);
        syncCanvasFromCode(ex.starter);
        JA.toast('Modèle de départ restauré', 1600);
      } else {
        const tpl = getTemplates().find(function (t) { return t.id === JA.state.activeModelId; }) || getTemplates()[0];
        if (tpl) {
          JA.UmlEditor.setValue(tpl.code);
          refreshAll(tpl.code);
          syncCanvasFromCode(tpl.code);
          JA.toast('Gabarit restauré', 1600);
        }
      }
    });

    const btnClear = $('#btn-clear-editor');
    if (btnClear) btnClear.addEventListener('click', function () {
      const blank = 'type: class\ntitle: Nouveau schéma\n';
      JA.UmlEditor.setValue(blank);
      refreshAll(blank);
      syncCanvasFromCode(blank);
    });

    const btnExp = $('#btn-explorer-toggle');
    if (btnExp) btnExp.addEventListener('click', function () {
      JA.state.explorerOpen = !JA.state.explorerOpen;
      applyExplorerState();
      JA.saveState();
    });

    const btnCollapse = $('#btn-console-collapse');
    if (btnCollapse) btnCollapse.addEventListener('click', function () { toggleConsoleCollapse(); });

    const sel = $('#main-class-select');
    if (sel) sel.addEventListener('change', function () {
      const v = sel.value;
      if (getExercisesMap()[v]) loadExercise(v);
      else loadTemplate(v);
    });

    JA.$$('[data-uml-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () { setActiveTab(btn.dataset.umlTab); });
    });

    // Explorer clicks
    const expEl = $('#project-explorer');
    if (expEl) {
      expEl.addEventListener('click', function (ev) {
        const del = ev.target.closest('[data-del-model]');
        if (del) {
          ev.stopPropagation();
          const id = del.getAttribute('data-del-model');
          delete userModels[id];
          saveUserModels();
          if (activeUserModelId === id) {
            activeUserModelId = '';
            loadExercise('td1-ex1-borne');
          } else {
            renderExplorer();
          }
          JA.toast('Modèle supprimé', 1400);
          return;
        }
        const um = ev.target.closest('[data-user-model]');
        if (um) { loadUserModel(um.getAttribute('data-user-model')); return; }
        const tpl = ev.target.closest('[data-tpl-id]');
        if (tpl) { loadTemplate(tpl.getAttribute('data-tpl-id')); return; }
        const ex = ev.target.closest('[data-ex-id]');
        if (ex) { loadExercise(ex.getAttribute('data-ex-id')); return; }
      });
    }

    // Create / Import / Export user .uml model
    const inlineForm = $('#tree-inline-form');
    const inlineInput = $('#tree-inline-input');
    const btnNew = $('#btn-new-model');
    if (btnNew && inlineForm && inlineInput) {
      btnNew.addEventListener('click', function () {
        inlineMode = 'new';
        inlineForm.hidden = false;
        inlineInput.value = '';
        inlineInput.focus();
      });
    }
    const btnCancel = $('#tree-inline-cancel');
    if (btnCancel && inlineForm) {
      btnCancel.addEventListener('click', function () { inlineForm.hidden = true; inlineMode = null; });
    }
    if (inlineForm && inlineInput) {
      inlineForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        const rawName = inlineInput.value.trim();
        if (!rawName) return;
        const name = rawName.endsWith('.uml') ? rawName : (rawName + '.uml');
        const id = 'usr-' + Date.now().toString(36);
        userModels[id] = { id: id, name: name, code: JA.UmlEditor.getValue() || (getTemplates()[2].code) };
        saveUserModels();
        inlineForm.hidden = true;
        inlineMode = null;
        loadUserModel(id);
        JA.toast('Modèle « ' + name + ' » créé', 1600);
      });
    }

    const btnImport = $('#btn-import-uml');
    const fileInput = $('#import-uml-input');
    if (btnImport && fileInput) {
      btnImport.addEventListener('click', function () { fileInput.click(); });
      fileInput.addEventListener('change', function () {
        const f = fileInput.files && fileInput.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = function () {
          const id = 'usr-' + Date.now().toString(36);
          userModels[id] = { id: id, name: f.name, code: String(reader.result || '') };
          saveUserModels();
          loadUserModel(id);
          JA.toast('Modèle importé : ' + f.name, 1600);
        };
        reader.readAsText(f);
        fileInput.value = '';
      });
    }

    const btnExportUml = $('#btn-export-uml');
    if (btnExportUml) {
      btnExportUml.addEventListener('click', function () {
        const code = JA.UmlEditor.getValue();
        const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = (activeExerciseId || activeUserModelId || 'modele') + '.uml';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      });
    }

    // Preview Pan/Zoom + Export buttons
    const btnZIn = $('#btn-uml-zoom-in');
    const btnZOut = $('#btn-uml-zoom-out');
    const btnZFit = $('#btn-uml-zoom-fit');
    const btnExpSvg = $('#btn-uml-export-svg');
    const btnExpPng = $('#btn-uml-export-png');
    const btnExpand = $('#btn-uml-expand');
    if (btnZIn) btnZIn.addEventListener('click', function () { previewZoom = Math.min(2.6, previewZoom * 1.18); applyPreviewTransform(); });
    if (btnZOut) btnZOut.addEventListener('click', function () { previewZoom = Math.max(0.35, previewZoom / 1.18); applyPreviewTransform(); });
    if (btnZFit) btnZFit.addEventListener('click', resetPreviewView);
    if (btnExpSvg) btnExpSvg.addEventListener('click', function () { exportActivePreview('svg'); });
    if (btnExpPng) btnExpPng.addEventListener('click', function () { exportActivePreview('png'); });
    if (btnExpand) btnExpand.addEventListener('click', function () {
      const panel = $('#uml-preview-panel');
      if (!panel) return;
      const fs = panel.classList.toggle('is-fullscreen');
      btnExpand.setAttribute('aria-pressed', String(fs));
    });

    const canvas = $('#uml-preview-canvas');
    if (canvas) {
      canvas.addEventListener('wheel', function (ev) {
        if (!ev.ctrlKey && !ev.metaKey) return;
        ev.preventDefault();
        const factor = ev.deltaY < 0 ? 1.12 : 1 / 1.12;
        previewZoom = Math.max(0.35, Math.min(2.6, previewZoom * factor));
        applyPreviewTransform();
      }, { passive: false });

      canvas.addEventListener('mousedown', function (ev) {
        if (ev.button !== 0) return;
        previewDragging = true;
        previewDragStart = { x: ev.clientX, y: ev.clientY, px: previewPanX, py: previewPanY };
        canvas.classList.add('is-dragging');
      });
      window.addEventListener('mousemove', function (ev) {
        if (!previewDragging) return;
        previewPanX = previewDragStart.px + (ev.clientX - previewDragStart.x);
        previewPanY = previewDragStart.py + (ev.clientY - previewDragStart.y);
        applyPreviewTransform();
      });
      window.addEventListener('mouseup', function () {
        if (!previewDragging) return;
        previewDragging = false;
        canvas.classList.remove('is-dragging');
      });
    }

    // Resizers (Explorer vertical & Console horizontal)
    const expRes = $('#explorer-resizer');
    if (expRes) {
      expRes.addEventListener('mousedown', function (ev) {
        ev.preventDefault();
        const startX = ev.clientX;
        const startW = JA.state.explorerWidth || 215;
        const onMove = function (e) {
          JA.state.explorerWidth = JA.clamp(startW + (e.clientX - startX), 165, 340);
          applyExplorerState();
        };
        const onUp = function () {
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
          JA.saveState();
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      });
    }

    const conRes = $('#console-resizer');
    if (conRes && consoleView) {
      conRes.addEventListener('mousedown', function (ev) {
        ev.preventDefault();
        const startY = ev.clientY;
        const startH = consoleView.getBoundingClientRect().height;
        const onMove = function (e) {
          const nextH = JA.clamp(startH - (e.clientY - startY), 140, 560);
          JA.state.consoleHeight = Math.round(nextH);
          consoleView.style.height = JA.state.consoleHeight + 'px';
          if (JA.runtime.editor && JA.runtime.editor.layout) JA.runtime.editor.layout();
        };
        const onUp = function () {
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
          JA.saveState();
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      });
    }

    // Esc exits fullscreen preview
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        const panel = $('#uml-preview-panel');
        if (panel && panel.classList.contains('is-fullscreen')) {
          panel.classList.remove('is-fullscreen');
          if (btnExpand) btnExpand.setAttribute('aria-pressed', 'false');
        }
      } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'e') {
        ev.preventDefault();
        JA.state.explorerOpen = !JA.state.explorerOpen;
        applyExplorerState();
        JA.saveState();
      }
    });

    // Reload user models when auth user changes
    window.addEventListener('academy:auth-change', function () {
      userModels = loadUserModels();
      renderExplorer();
    });
  };
})(window.JA);
