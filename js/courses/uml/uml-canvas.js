/* ==========================================================================
   COO en UML — Éditeur Visuel Interactif UML (style Draw.io, zéro dépendance)
   - Palette de formes UML par catégorie (clic ou glisser-déposer sur le canevas)
   - Sélection, déplacement avec magnétisme (grille 10px), redimensionnement
     par poignées, ports de connexion (N/E/S/O) avec ligne d'aperçu en direct
   - Inspecteur contextuel (nom, stéréotype, attributs, méthodes, cardinalités,
     type de relation, tonalité) + double-clic d'édition rapide
   - Annuler / Rétablir (Ctrl+Z / Ctrl+Y), Dupliquer (Ctrl+D), Supprimer (Suppr)
   - Pont bidirectionnel : Importer depuis le DSL <-> Synchroniser vers le DSL
     (permet d'utiliser le Validateur déterministe et Squelette Java sur vos schémas)
   - Export SVG / PNG fidèle aux 28 palettes de Learn Academy
   ========================================================================== */
(function (JA) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const esc = JA.escapeHtml;

  const STENCILS = [
    {
      group: 'Cas d’utilisation',
      items: [
        { shape: 'actor', label: 'Acteur', defTitle: 'Client', w: 68, h: 92, icon: '옷' },
        { shape: 'usecase', label: 'Cas d’utilisation', defTitle: 'Action', w: 156, h: 54, icon: '⬭' },
        { shape: 'system', label: 'Système', defTitle: 'Système', w: 320, h: 240, icon: '▢' }
      ]
    },
    {
      group: 'Classes & Objets',
      items: [
        { shape: 'class', label: 'Classe', defTitle: 'Classe', w: 184, h: 112, fields: ['- id : int', '- nom : String'], methods: ['+ afficher() : void'], icon: '⊞' },
        { shape: 'abstract', label: 'Abstraite', defTitle: 'Personne', stereo: 'abstract', w: 184, h: 108, fields: ['- nom : String'], methods: ['+ info() : void {abstract}'], icon: 'A' },
        { shape: 'interface', label: 'Interface', defTitle: 'Payable', stereo: 'interface', w: 180, h: 96, fields: [], methods: ['+ payer() : void'], icon: 'I' },
        { shape: 'object', label: 'Objet', defTitle: 'obj : Classe', w: 170, h: 86, fields: ['nom = "valeur"'], methods: [], icon: '▭' },
        { shape: 'note', label: 'Note / OCL', defTitle: 'Contrainte', w: 168, h: 78, fields: ['{0 <= note <= 20}'], icon: '◰' }
      ]
    },
    {
      group: 'Packages',
      items: [
        { shape: 'package', label: 'Package', defTitle: 'Module', w: 180, h: 106, fields: ['+ ClasseA', '- Util'], icon: '▤' }
      ]
    },
    {
      group: 'Séquence',
      items: [
        { shape: 'lifeline', label: 'Ligne de vie', defTitle: 'obj : Classe', w: 136, h: 230, icon: '⊤' },
        { shape: 'fragment', label: 'Fragment', defTitle: '[condition]', stereo: 'alt', w: 260, h: 140, icon: '◫' }
      ]
    },
    {
      group: 'États & Activités',
      items: [
        { shape: 'state', label: 'État', defTitle: 'Actif', w: 148, h: 64, fields: ['do / traiter()'], icon: '▢' },
        { shape: 'initial', label: 'Initial', defTitle: '', w: 26, h: 26, icon: '●' },
        { shape: 'final', label: 'Final', defTitle: '', w: 28, h: 28, icon: '◎' },
        { shape: 'history', label: 'Historique (H)', defTitle: 'H', w: 32, h: 32, icon: 'H' },
        { shape: 'action', label: 'Action', defTitle: 'Traiter', w: 150, h: 46, icon: '▭' },
        { shape: 'decision', label: 'Décision', defTitle: 'OK ?', w: 96, h: 56, icon: '◇' },
        { shape: 'fork', label: 'Fork / Join', defTitle: '', w: 120, h: 10, icon: '▬' },
        { shape: 'lane', label: 'Partition', defTitle: 'Acteur', w: 210, h: 290, icon: '║' }
      ]
    }
  ];

  const EDGE_KINDS = [
    { id: 'association', label: 'Association (—)' },
    { id: 'navigable', label: 'Navigable / Transition (→)' },
    { id: 'extends', label: 'Héritage / Généralisation (──▷)' },
    { id: 'implements', label: 'Réalisation «realize» (┄▷)' },
    { id: 'composition', label: 'Composition (◆──)' },
    { id: 'aggregation', label: 'Agrégation (◇──)' },
    { id: 'include', label: 'Inclusion «include» (┄→)' },
    { id: 'extend', label: 'Extension «extend» (┄→)' },
    { id: 'uses', label: 'Dépendance «use» / «import» (┄→)' },
    { id: 'assoc', label: 'Lien classe-assoc / Note (┄)' }
  ];

  const TONES = ['default', 'accent', 'green', 'amber', 'red', 'muted'];

  function createCanvasController(opts) {
    const root = opts.root;
    const onSyncDsl = opts.onSyncDsl || function () {};
    const onRequestDsl = opts.onRequestDsl || function () { return ''; };
    const onChange = opts.onChange || function () {};

    let nodes = [];
    let edges = [];
    let selectedType = null; // 'node' | 'edge' | null
    let selectedId = null;
    let defaultEdgeKind = 'association';
    let snapEnabled = true;
    let paletteOpen = false;
    let popoverOpen = false;
    let popoverAnchor = null; // { x, y } in stageWrap local px
    let zoom = 1;
    let panX = 24;
    let panY = 24;
    let idSeq = 1;
    let history = [];
    let historyIndex = -1;

    // Interaction state
    let dragMode = null; // 'pan' | 'move' | 'resize' | 'connect'
    let dragInfo = null;
    let tempLine = null;
    let stencilDragShape = null;

    function nextId(prefix) {
      return prefix + '_' + (++idSeq) + '_' + Math.random().toString(36).slice(2, 5);
    }

    function snap(val) {
      return snapEnabled ? Math.round(val / 10) * 10 : Math.round(val);
    }

    function pushHistory() {
      const snapState = JSON.stringify({ nodes: nodes, edges: edges });
      if (historyIndex >= 0 && history[historyIndex] === snapState) return;
      history = history.slice(0, historyIndex + 1);
      history.push(snapState);
      if (history.length > 40) history.shift();
      historyIndex = history.length - 1;
      syncHistoryButtons();
      onChange();
    }

    function restoreHistory(idx) {
      if (idx < 0 || idx >= history.length) return;
      historyIndex = idx;
      const parsed = JSON.parse(history[idx]);
      nodes = parsed.nodes || [];
      edges = parsed.edges || [];
      if (selectedType === 'node' && !nodes.some(function (n) { return n.id === selectedId; })) {
        selectedType = null; selectedId = null;
      }
      if (selectedType === 'edge' && !edges.some(function (e) { return e.id === selectedId; })) {
        selectedType = null; selectedId = null;
      }
      render();
      renderInspector();
      syncHistoryButtons();
    }

    function syncHistoryButtons() {
      const u = root.querySelector('[data-uc-action="undo"]');
      const r = root.querySelector('[data-uc-action="redo"]');
      if (u) u.disabled = historyIndex <= 0;
      if (r) r.disabled = historyIndex >= history.length - 1;
    }

    /* ---------------------- Build Shell DOM ---------------------- */
    root.innerHTML =
      '<div class="uc-shell">' +
        '<div class="uc-toolbar" role="toolbar" aria-label="Outils de l’éditeur visuel UML">' +
          '<div class="uc-tb-group">' +
            '<button type="button" class="sqlwb-btn" data-uc-action="toggle-palette" title="Afficher / masquer la palette de formes UML" aria-label="Formes UML" aria-pressed="false">' +
              '<svg class="icon" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>' +
              '<span>Formes</span>' +
            '</button>' +
            '<select class="uc-edge-select" data-uc-edge-kind title="Type de relation par défaut lors d’une connexion" aria-label="Type de relation">' +
              EDGE_KINDS.map(function (k) { return '<option value="' + k.id + '">' + esc(k.label) + '</option>'; }).join('') +
            '</select>' +
          '</div>' +
          '<div class="uc-tb-group">' +
            '<button type="button" class="icon-btn xs" data-uc-action="undo" title="Annuler (Ctrl+Z)" aria-label="Annuler" disabled>' +
              '<svg class="icon" viewBox="0 0 24 24" width="13.5" height="13.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>' +
            '</button>' +
            '<button type="button" class="icon-btn xs" data-uc-action="redo" title="Rétablir (Ctrl+Y)" aria-label="Rétablir" disabled>' +
              '<svg class="icon" viewBox="0 0 24 24" width="13.5" height="13.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>' +
            '</button>' +
            '<button type="button" class="sqlwb-btn is-accent" data-uc-action="sync-dsl" title="Générer le code DSL depuis ce canevas et lancer la vérification">Synchro → DSL</button>' +
          '</div>' +
          '<div class="uc-tb-group uc-tb-right">' +
            '<button type="button" class="icon-btn xs" data-uc-action="zoom-out" title="Dézoomer" aria-label="Dézoomer"><svg class="icon" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"/></svg></button>' +
            '<span class="uml-zoom-pct" data-uc-zoom-pct>100%</span>' +
            '<button type="button" class="icon-btn xs" data-uc-action="zoom-in" title="Zoomer" aria-label="Zoomer"><svg class="icon" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></button>' +
            '<button type="button" class="icon-btn xs" data-uc-action="zoom-fit" title="Centrer / Ajuster" aria-label="Ajuster"><svg class="icon" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/><circle cx="12" cy="12" r="2"/></svg></button>' +
            '<details class="uc-more-menu" data-uc-more>' +
              '<summary class="icon-btn xs" title="Plus d’actions (Importer, Exporter, Grille, Plein écran)" aria-label="Plus d’actions">' +
                '<svg class="icon ri-svg" viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M12 3c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 14c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0-7c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></svg>' +
              '</summary>' +
              '<div class="uc-more-panel" role="menu">' +
                '<button type="button" class="uc-more-item" data-uc-action="import-dsl" role="menuitem">← Importer depuis DSL</button>' +
                '<button type="button" class="uc-more-item is-on" data-uc-action="snap" role="menuitem" aria-pressed="true">Grille magnétique : Activée</button>' +
                '<button type="button" class="uc-more-item" data-uc-action="export-svg" role="menuitem">Exporter en SVG</button>' +
                '<button type="button" class="uc-more-item" data-uc-action="export-png" role="menuitem">Exporter en PNG</button>' +
                '<button type="button" class="uc-more-item" data-uc-action="fullscreen" role="menuitem" aria-pressed="false">Plein écran</button>' +
                '<button type="button" class="uc-more-item is-danger" data-uc-action="clear" role="menuitem">Effacer le canevas</button>' +
              '</div>' +
            '</details>' +
          '</div>' +
        '</div>' +
        '<div class="uc-body">' +
          '<aside class="uc-palette" data-uc-palette hidden aria-label="Bibliothèque de formes UML">' +
            '<div class="uc-pal-topbar"><span>Formes UML</span><button type="button" class="icon-btn xs" data-uc-action="toggle-palette" aria-label="Fermer la palette">×</button></div>' +
            STENCILS.map(function (grp) {
              return '<div class="uc-pal-group">' +
                '<div class="uc-pal-head">' + esc(grp.group) + '</div>' +
                '<div class="uc-pal-grid">' +
                  grp.items.map(function (it) {
                    return '<button type="button" class="uc-stencil" draggable="true" data-uc-stencil="' + it.shape + '" title="Cliquer ou glisser : ' + esc(it.label) + '">' +
                      '<span class="uc-stencil-ico" aria-hidden="true">' + it.icon + '</span>' +
                      '<span class="uc-stencil-lbl">' + esc(it.label) + '</span>' +
                    '</button>';
                  }).join('') +
                '</div>' +
              '</div>';
            }).join('') +
          '</aside>' +
          '<div class="uc-stage-wrap" data-uc-stage-wrap>' +
            '<svg class="uc-svg diagram-svg" data-uc-svg>' +
              '<defs>' +
                '<marker id="uc-arrow" viewBox="0 0 10 8" refX="8.5" refY="4" markerWidth="7.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M 0.5 0.8 L 8.8 4 L 0.5 7.2 z" class="dg-arrow-head"/></marker>' +
                '<marker id="uc-arrow-open" viewBox="0 0 10 8" refX="8.2" refY="4" markerWidth="8" markerHeight="7" orient="auto-start-reverse"><path d="M 1 1 L 8.4 4 L 1 7" class="dg-arrow-open"/></marker>' +
                '<marker id="uc-tri-hollow" viewBox="0 0 12 10" refX="10.5" refY="5" markerWidth="10" markerHeight="8.5" orient="auto-start-reverse"><path d="M 1 1.2 L 10.5 5 L 1 8.8 z" class="dg-marker-hollow"/></marker>' +
                '<marker id="uc-dia-filled" viewBox="0 0 14 10" refX="1" refY="5" markerWidth="11" markerHeight="8" orient="auto"><path d="M 1 5 L 7 1.2 L 13 5 L 7 8.8 z" class="dg-arrow-head"/></marker>' +
                '<marker id="uc-dia-hollow" viewBox="0 0 14 10" refX="1" refY="5" markerWidth="11" markerHeight="8" orient="auto"><path d="M 1 5 L 7 1.2 L 13 5 L 7 8.8 z" class="dg-marker-hollow"/></marker>' +
              '</defs>' +
              '<g data-uc-viewport>' +
                '<g data-uc-containers></g>' +
                '<g data-uc-edges></g>' +
                '<g data-uc-nodes></g>' +
                '<g data-uc-overlay></g>' +
              '</g>' +
            '</svg>' +
            '<div class="uc-popover" data-uc-popover hidden role="dialog" aria-label="Modifier l’élément UML"></div>' +
            '<div class="uc-hint" data-uc-hint>Cliquez « + Formes » pour ajouter · Double-clic ou clic droit sur un élément pour modifier ses propriétés</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    const svgEl = root.querySelector('[data-uc-svg]');
    const stageWrap = root.querySelector('[data-uc-stage-wrap]');
    const viewportG = root.querySelector('[data-uc-viewport]');
    const containersG = root.querySelector('[data-uc-containers]');
    const edgesG = root.querySelector('[data-uc-edges]');
    const nodesG = root.querySelector('[data-uc-nodes]');
    const overlayG = root.querySelector('[data-uc-overlay]');
    const popoverEl = root.querySelector('[data-uc-popover]');
    const paletteEl = root.querySelector('[data-uc-palette]');
    const hintEl = root.querySelector('[data-uc-hint]');

    function findStencil(shape) {
      for (let i = 0; i < STENCILS.length; i++) {
        for (let j = 0; j < STENCILS[i].items.length; j++) {
          if (STENCILS[i].items[j].shape === shape) return STENCILS[i].items[j];
        }
      }
      return STENCILS[1].items[0];
    }

    function clientToWorld(cx, cy) {
      const rect = svgEl.getBoundingClientRect();
      return {
        x: (cx - rect.left - panX) / zoom,
        y: (cy - rect.top - panY) / zoom
      };
    }

    function isContainerShape(shape) {
      return shape === 'system' || shape === 'lane' || shape === 'fragment';
    }

    function addShape(shape, wx, wy) {
      const tpl = findStencil(shape);
      const x = snap(wx != null ? wx - tpl.w / 2 : (120 + (nodes.length % 5) * 44));
      const y = snap(wy != null ? wy - tpl.h / 2 : (60 + (nodes.length % 4) * 44));
      const n = {
        id: nextId(shape),
        shape: shape,
        x: x,
        y: y,
        w: tpl.w,
        h: tpl.h,
        title: tpl.defTitle,
        stereo: tpl.stereo || '',
        tone: shape === 'note' ? 'amber' : (shape === 'interface' ? 'green' : (shape === 'abstract' || shape === 'actor' ? 'accent' : 'default')),
        fields: Array.isArray(tpl.fields) ? tpl.fields.slice() : [],
        methods: Array.isArray(tpl.methods) ? tpl.methods.slice() : []
      };
      nodes.push(n);
      selectedType = 'node';
      selectedId = n.id;
      pushHistory();
      render();
      renderInspector();
      return n;
    }

    function getNode(id) {
      return nodes.find(function (n) { return n.id === id; }) || null;
    }

    function getEdge(id) {
      return edges.find(function (e) { return e.id === id; }) || null;
    }

    function portCoords(n, port) {
      if (port === 'n') return { x: n.x + n.w / 2, y: n.y };
      if (port === 's') return { x: n.x + n.w / 2, y: n.y + n.h };
      if (port === 'w') return { x: n.x, y: n.y + n.h / 2 };
      if (port === 'e') return { x: n.x + n.w, y: n.y + n.h / 2 };
      return { x: n.x + n.w / 2, y: n.y + n.h / 2 };
    }

    function bestEndpoints(a, b) {
      const acx = a.x + a.w / 2;
      const acy = a.y + a.h / 2;
      const bcx = b.x + b.w / 2;
      const bcy = b.y + b.h / 2;
      const dx = bcx - acx;
      const dy = bcy - acy;
      if (Math.abs(dx) >= Math.abs(dy)) {
        return dx >= 0
          ? { p1: portCoords(a, 'e'), p2: portCoords(b, 'w') }
          : { p1: portCoords(a, 'w'), p2: portCoords(b, 'e') };
      }
      return dy >= 0
        ? { p1: portCoords(a, 's'), p2: portCoords(b, 'n') }
        : { p1: portCoords(a, 'n'), p2: portCoords(b, 's') };
    }

    /* ---------------------- Render SVG Shapes & Edges ---------------------- */
    function renderShapeMarkup(n) {
      const x = n.x, y = n.y, w = n.w, h = n.h;
      const cx = Math.round(x + w / 2);
      const cy = Math.round(y + h / 2);
      const selCls = (selectedType === 'node' && selectedId === n.id) ? ' is-selected' : '';
      let out = '<g class="uc-node dg-node dg-tone-' + n.tone + selCls + '" data-uc-node="' + esc(n.id) + '">';

      if (n.shape === 'actor') {
        const headR = Math.min(11, Math.max(7, w * 0.16));
        const headY = y + headR + 4;
        const bodyTop = headY + headR;
        const bodyBot = y + h - 30;
        const armY = bodyTop + (bodyBot - bodyTop) * 0.35;
        out += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="transparent"/>';
        out += '<circle cx="' + cx + '" cy="' + headY + '" r="' + headR + '" class="dg-box"/>';
        out += '<line x1="' + cx + '" y1="' + bodyTop + '" x2="' + cx + '" y2="' + bodyBot + '" class="dg-edge"/>';
        out += '<line x1="' + (cx - 16) + '" y1="' + armY + '" x2="' + (cx + 16) + '" y2="' + armY + '" class="dg-edge"/>';
        out += '<line x1="' + cx + '" y1="' + bodyBot + '" x2="' + (cx - 13) + '" y2="' + (y + h - 16) + '" class="dg-edge"/>';
        out += '<line x1="' + cx + '" y1="' + bodyBot + '" x2="' + (cx + 13) + '" y2="' + (y + h - 16) + '" class="dg-edge"/>';
        out += '<text x="' + cx + '" y="' + (y + h - 2) + '" text-anchor="middle" class="dg-title">' + esc(n.title) + '</text>';
      } else if (n.shape === 'usecase') {
        out += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + (w / 2) + '" ry="' + (h / 2) + '" class="dg-box"/>';
        out += '<text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" class="dg-title">' + esc(n.title) + '</text>';
      } else if (n.shape === 'system') {
        out += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="6" class="dg-group-box"/>';
        out += '<text x="' + cx + '" y="' + (y + 20) + '" text-anchor="middle" class="dg-title">' + esc(n.title) + '</text>';
      } else if (n.shape === 'package') {
        const tabW = Math.min(w - 16, Math.max(76, (n.title || '').length * 8 + 20));
        const tabH = 22;
        out += '<path d="M ' + x + ' ' + (y + tabH) + ' L ' + x + ' ' + (y + 3) + ' L ' + (x + tabW) + ' ' + (y + 3) + ' L ' + (x + tabW) + ' ' + (y + tabH) + ' Z" class="dg-uml-head dg-box"/>';
        out += '<rect x="' + x + '" y="' + (y + tabH) + '" width="' + w + '" height="' + Math.max(24, h - tabH) + '" rx="3" class="dg-box"/>';
        out += '<text x="' + (x + 10) + '" y="' + (y + 17) + '" text-anchor="start" class="dg-title">' + esc(n.title) + '</text>';
        let iy = y + tabH + 20;
        (n.fields || []).forEach(function (f) {
          if (iy < y + h - 4) out += '<text x="' + (x + 12) + '" y="' + iy + '" text-anchor="start" class="dg-item">' + esc(f) + '</text>';
          iy += 17;
        });
      } else if (n.shape === 'note') {
        const fold = 13;
        out += '<path d="M ' + x + ' ' + y + ' L ' + (x + w - fold) + ' ' + y + ' L ' + (x + w) + ' ' + (y + fold) + ' L ' + (x + w) + ' ' + (y + h) + ' L ' + x + ' ' + (y + h) + ' Z" class="dg-seq-note-box"/>';
        out += '<path d="M ' + (x + w - fold) + ' ' + y + ' L ' + (x + w - fold) + ' ' + (y + fold) + ' L ' + (x + w) + ' ' + (y + fold) + '" class="dg-divider" fill="none"/>';
        out += '<text x="' + (x + 10) + '" y="' + (y + 18) + '" text-anchor="start" class="dg-seq-note-text" font-weight="600">' + esc(n.title) + '</text>';
        let ny = y + 36;
        (n.fields || []).forEach(function (f) {
          if (ny < y + h - 4) out += '<text x="' + (x + 10) + '" y="' + ny + '" text-anchor="start" class="dg-seq-note-text">' + esc(f) + '</text>';
          ny += 16;
        });
      } else if (n.shape === 'lifeline') {
        const headH = 38;
        out += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="transparent"/>';
        out += '<line x1="' + cx + '" y1="' + (y + headH) + '" x2="' + cx + '" y2="' + (y + h) + '" class="dg-seq-lifeline"/>';
        out += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + headH + '" rx="5" class="dg-box"/>';
        out += '<text x="' + cx + '" y="' + (y + 23) + '" text-anchor="middle" class="dg-title">' + esc(n.title) + '</text>';
      } else if (n.shape === 'fragment') {
        const op = n.stereo || 'alt';
        const tw = Math.max(44, op.length * 8 + 18);
        out += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="4" class="dg-seq-frag-box"/>';
        out += '<path d="M ' + x + ' ' + y + ' H ' + (x + tw) + ' V ' + (y + 14) + ' L ' + (x + tw - 6) + ' ' + (y + 20) + ' H ' + x + ' Z" class="dg-seq-frag-tab"/>';
        out += '<text x="' + (x + 8) + '" y="' + (y + 14) + '" text-anchor="start" class="dg-seq-frag-op">' + esc(op) + '</text>';
        if (n.title) out += '<text x="' + (x + tw + 8) + '" y="' + (y + 14) + '" text-anchor="start" class="dg-seq-frag-guard">' + esc(n.title) + '</text>';
      } else if (n.shape === 'initial') {
        out += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (Math.min(w, h) / 2 - 2) + '" class="dg-state-init"/>';
      } else if (n.shape === 'final') {
        const r = Math.min(w, h) / 2 - 2;
        out += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" class="dg-box"/>';
        out += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r * 0.56) + '" class="dg-state-init"/>';
      } else if (n.shape === 'history') {
        const r = Math.min(w, h) / 2 - 1;
        out += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" class="dg-box"/>';
        out += '<text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" class="dg-title">' + esc(n.title || 'H') + '</text>';
      } else if (n.shape === 'fork') {
        out += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="2" class="dg-act-bar"/>';
      } else if (n.shape === 'decision') {
        const pts = cx + ',' + y + ' ' + (x + w) + ',' + cy + ' ' + cx + ',' + (y + h) + ' ' + x + ',' + cy;
        out += '<polygon points="' + pts + '" class="dg-box"/>';
        if (n.title) out += '<text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" class="dg-sub">' + esc(n.title) + '</text>';
      } else if (n.shape === 'lane') {
        out += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" class="dg-act-lane"/>';
        out += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="30" class="dg-uml-head dg-act-lane-head"/>';
        out += '<text x="' + cx + '" y="' + (y + 19) + '" text-anchor="middle" class="dg-title">' + esc(n.title) + '</text>';
      } else if (n.shape === 'action') {
        out += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="14" class="dg-box"/>';
        out += '<text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" class="dg-title">' + esc(n.title) + '</text>';
      } else if (n.shape === 'state') {
        const hasFields = (n.fields || []).length > 0;
        out += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="12" class="dg-box"/>';
        if (hasFields) {
          out += '<text x="' + cx + '" y="' + (y + 20) + '" text-anchor="middle" class="dg-title">' + esc(n.title) + '</text>';
          out += '<line x1="' + x + '" y1="' + (y + 28) + '" x2="' + (x + w) + '" y2="' + (y + 28) + '" class="dg-divider"/>';
          let sy = y + 45;
          n.fields.forEach(function (f) {
            if (sy < y + h - 4) out += '<text x="' + (x + 12) + '" y="' + sy + '" text-anchor="start" class="dg-item">' + esc(f) + '</text>';
            sy += 16;
          });
        } else {
          out += '<text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" class="dg-title">' + esc(n.title) + '</text>';
        }
      } else {
        // class / abstract / interface / object
        const isObj = n.shape === 'object';
        const isAbs = n.shape === 'abstract';
        const stereo = n.stereo || (n.shape === 'interface' ? 'interface' : (isAbs ? 'abstract' : ''));
        const headH = stereo ? 42 : 30;
        out += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="5" class="dg-box"/>';
        out += '<path d="M ' + x + ' ' + (y + 5) + ' Q ' + x + ' ' + y + ' ' + (x + 5) + ' ' + y + ' L ' + (x + w - 5) + ' ' + y + ' Q ' + (x + w) + ' ' + y + ' ' + (x + w) + ' ' + (y + 5) + ' L ' + (x + w) + ' ' + (y + headH) + ' L ' + x + ' ' + (y + headH) + ' Z" class="dg-uml-head"/>';
        if (stereo) {
          out += '<text x="' + cx + '" y="' + (y + 16) + '" text-anchor="middle" class="dg-uml-stereo">«' + esc(stereo) + '»</text>';
          out += '<text x="' + cx + '" y="' + (y + 34) + '" text-anchor="middle" class="dg-title"' + (isAbs ? ' font-style="italic"' : '') + '>' + esc(n.title) + '</text>';
        } else {
          out += '<text x="' + cx + '" y="' + (y + 20) + '" text-anchor="middle" class="dg-title"' + (isObj ? ' text-decoration="underline"' : '') + '>' + esc(n.title) + '</text>';
        }
        let curY = y + headH;
        if ((n.fields || []).length) {
          out += '<line x1="' + x + '" y1="' + curY + '" x2="' + (x + w) + '" y2="' + curY + '" class="dg-divider"/>';
          let fy = curY + 17;
          n.fields.forEach(function (f) {
            if (fy < y + h - 4) out += '<text x="' + (x + 10) + '" y="' + fy + '" text-anchor="start" class="dg-item">' + esc(f) + '</text>';
            fy += 17;
          });
          curY = fy - 4;
        }
        if (!isObj && (n.methods || []).length) {
          out += '<line x1="' + x + '" y1="' + curY + '" x2="' + (x + w) + '" y2="' + curY + '" class="dg-divider"/>';
          let my = curY + 17;
          n.methods.forEach(function (m) {
            if (my < y + h - 4) out += '<text x="' + (x + 10) + '" y="' + my + '" text-anchor="start" class="dg-item">' + esc(m) + '</text>';
            my += 17;
          });
        }
      }

      // 4 connection ports (visible on hover / select)
      if (!isContainerShape(n.shape)) {
        ['n', 'e', 's', 'w'].forEach(function (p) {
          const pt = portCoords(n, p);
          out += '<circle cx="' + pt.x + '" cy="' + pt.y + '" r="4.5" class="uc-port" data-uc-port="' + p + '" data-uc-node-id="' + esc(n.id) + '"/>';
        });
      }

      out += '</g>';
      return out;
    }

    function renderEdgeMarkup(e) {
      const a = getNode(e.from);
      const b = getNode(e.to);
      if (!a || !b) return '';
      const ep = bestEndpoints(a, b);
      const x1 = Math.round(ep.p1.x), y1 = Math.round(ep.p1.y);
      const x2 = Math.round(ep.p2.x), y2 = Math.round(ep.p2.y);
      const mx = Math.round((x1 + x2) / 2);
      const my = Math.round((y1 + y2) / 2);
      const selCls = (selectedType === 'edge' && selectedId === e.id) ? ' is-selected' : '';

      const isDashed = e.kind === 'implements' || e.kind === 'include' || e.kind === 'extend' || e.kind === 'uses' || e.kind === 'assoc';
      const dash = isDashed ? ' stroke-dasharray="5 4"' : '';
      let markers = '';
      if (e.kind === 'extends' || e.kind === 'implements') markers = ' marker-end="url(#uc-tri-hollow)"';
      else if (e.kind === 'composition') markers = ' marker-start="url(#uc-dia-filled)"';
      else if (e.kind === 'aggregation') markers = ' marker-start="url(#uc-dia-hollow)"';
      else if (e.kind === 'navigable' || e.kind === 'include' || e.kind === 'extend' || e.kind === 'uses') markers = ' marker-end="url(#uc-arrow-open)"';

      let lbl = e.label || '';
      if (!lbl && (e.kind === 'include' || e.kind === 'extend')) lbl = '«' + e.kind + '»';
      const cardStr = [e.fromCard, e.toCard].filter(Boolean).join(' · ');
      const fullLbl = [lbl, cardStr].filter(Boolean).join(' ');

      let out = '<g class="uc-edge' + selCls + '" data-uc-edge="' + esc(e.id) + '">';
      out += '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" class="uc-edge-hit"/>';
      out += '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" class="dg-edge uc-edge-line"' + dash + markers + '/>';
      if (fullLbl) {
        const pw = Math.max(32, fullLbl.length * 6.8 + 14);
        out += '<rect x="' + (mx - pw / 2) + '" y="' + (my - 10) + '" width="' + pw + '" height="20" rx="3" class="dg-pill-bg"/>';
        out += '<text x="' + mx + '" y="' + (my + 4) + '" text-anchor="middle" class="dg-pill-text">' + esc(fullLbl) + '</text>';
      }
      out += '</g>';
      return out;
    }

    function renderOverlay() {
      let out = '';
      if (selectedType === 'node' && selectedId) {
        const n = getNode(selectedId);
        if (n) {
          out += '<rect x="' + (n.x - 4) + '" y="' + (n.y - 4) + '" width="' + (n.w + 8) + '" height="' + (n.h + 8) + '" rx="4" class="uc-sel-box"/>';
          if (n.shape !== 'initial' && n.shape !== 'final' && n.shape !== 'history') {
            const handles = [
              { k: 'nw', hx: n.x - 4, hy: n.y - 4 },
              { k: 'ne', hx: n.x + n.w + 4, hy: n.y - 4 },
              { k: 'sw', hx: n.x - 4, hy: n.y + n.h + 4 },
              { k: 'se', hx: n.x + n.w + 4, hy: n.y + n.h + 4 }
            ];
            handles.forEach(function (h) {
              out += '<rect x="' + (h.hx - 4) + '" y="' + (h.hy - 4) + '" width="8" height="8" rx="1.5" class="uc-handle" data-uc-handle="' + h.k + '"/>';
            });
          }
        }
      }
      if (tempLine) {
        out += '<line x1="' + tempLine.x1 + '" y1="' + tempLine.y1 + '" x2="' + tempLine.x2 + '" y2="' + tempLine.y2 + '" class="uc-temp-line" marker-end="url(#uc-arrow-open)"/>';
      }
      overlayG.innerHTML = out;
    }

    function render() {
      viewportG.setAttribute('transform', 'translate(' + Math.round(panX) + ',' + Math.round(panY) + ') scale(' + zoom.toFixed(3) + ')');
      const zPct = root.querySelector('[data-uc-zoom-pct]');
      if (zPct) zPct.textContent = Math.round(zoom * 100) + '%';

      const bgNodes = nodes.filter(function (n) { return isContainerShape(n.shape); });
      const fgNodes = nodes.filter(function (n) { return !isContainerShape(n.shape); });
      containersG.innerHTML = bgNodes.map(renderShapeMarkup).join('');
      edgesG.innerHTML = edges.map(renderEdgeMarkup).join('');
      nodesG.innerHTML = fgNodes.map(renderShapeMarkup).join('');
      renderOverlay();
      if (hintEl) hintEl.hidden = nodes.length > 0;
    }

    /* ---------------------- Floating Contextual Popover ---------------------- */
    function closePopover() {
      popoverOpen = false;
      popoverAnchor = null;
      if (popoverEl) {
        popoverEl.hidden = true;
        popoverEl.innerHTML = '';
      }
    }

    function positionPopover() {
      if (!popoverEl || popoverEl.hidden) return;
      const stageRect = stageWrap.getBoundingClientRect();
      const sw = stageRect.width || 400;
      const sh = stageRect.height || 300;
      let ax = sw / 2;
      let ay = 60;

      if (popoverAnchor) {
        ax = popoverAnchor.x;
        ay = popoverAnchor.y;
      } else if (selectedType === 'node') {
        const n = getNode(selectedId);
        if (n) {
          ax = (n.x + n.w / 2) * zoom + panX;
          ay = n.y * zoom + panY;
        }
      } else if (selectedType === 'edge') {
        const e = getEdge(selectedId);
        const a = e && getNode(e.from);
        const b = e && getNode(e.to);
        if (a && b) {
          ax = ((a.x + a.w / 2 + b.x + b.w / 2) / 2) * zoom + panX;
          ay = ((a.y + a.h / 2 + b.y + b.h / 2) / 2) * zoom + panY;
        }
      }

      const pw = popoverEl.offsetWidth || 248;
      const ph = popoverEl.offsetHeight || 150;
      const pad = 10;
      let left = ax - pw / 2;
      let top = ay - ph - 12;
      if (top < pad) top = Math.min(sh - ph - pad, ay + 16);
      left = Math.max(pad, Math.min(sw - pw - pad, left));
      top = Math.max(pad, Math.min(sh - ph - pad, top));

      popoverEl.style.left = Math.round(left) + 'px';
      popoverEl.style.top = Math.round(top) + 'px';
    }

    function openPopoverFor(type, id, clientX, clientY, focusMain) {
      selectedType = type;
      selectedId = id;
      popoverOpen = true;
      if (clientX != null && clientY != null) {
        const sr = stageWrap.getBoundingClientRect();
        popoverAnchor = { x: clientX - sr.left, y: clientY - sr.top };
      } else {
        popoverAnchor = null;
      }
      render();
      renderInspector(focusMain);
    }

    function renderInspector(focusMain) {
      if (!popoverOpen || !selectedType || !selectedId) {
        closePopover();
        return;
      }

      if (selectedType === 'node') {
        const n = getNode(selectedId);
        if (!n) { closePopover(); return; }
        const showFields = n.shape === 'class' || n.shape === 'abstract' || n.shape === 'object' || n.shape === 'package' || n.shape === 'state' || n.shape === 'note';
        const showMethods = n.shape === 'class' || n.shape === 'abstract' || n.shape === 'interface';
        const showStereo = n.shape === 'class' || n.shape === 'abstract' || n.shape === 'interface' || n.shape === 'fragment';
        const hasMore = showFields || showMethods || showStereo;
        const openMore = (n.fields && n.fields.length) || (n.methods && n.methods.length) || Boolean(n.stereo);

        popoverEl.hidden = false;
        popoverEl.innerHTML =
          '<div class="uc-pop-head">' +
            '<span class="uc-pop-title">Modifier l’élément</span>' +
            '<div class="uc-pop-head-actions">' +
              '<button type="button" class="icon-btn xs" data-uc-insp="dup" title="Dupliquer (Ctrl+D)" aria-label="Dupliquer"><svg class="icon" viewBox="0 0 24 24" width="12.5" height="12.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></button>' +
              '<button type="button" class="icon-btn xs uc-ico-danger" data-uc-insp="del" title="Supprimer (Suppr)" aria-label="Supprimer"><svg class="icon" viewBox="0 0 24 24" width="12.5" height="12.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg></button>' +
              '<button type="button" class="icon-btn xs" data-uc-insp="close" title="Fermer (Échap)" aria-label="Fermer">×</button>' +
            '</div>' +
          '</div>' +
          '<div class="uc-pop-body">' +
            '<input class="uc-pop-main-input" type="text" data-uc-prop="title" value="' + esc(n.title || '') + '" placeholder="Nom / libellé…" aria-label="Nom ou libellé">' +
            '<div class="uc-tones" role="group" aria-label="Couleur">' +
              TONES.map(function (t) {
                return '<button type="button" class="uc-tone-btn is-' + t + (n.tone === t ? ' is-active' : '') + '" data-uc-tone="' + t + '" title="' + t + '"></button>';
              }).join('') +
            '</div>' +
            (hasMore
              ? ('<details class="uc-pop-more"' + (openMore ? ' open' : '') + '>' +
                  '<summary>Détails (attributs, méthodes…)</summary>' +
                  '<div class="uc-pop-more-body">' +
                    (showStereo ? ('<label class="uc-field"><span>' + (n.shape === 'fragment' ? 'Opérateur (alt/opt/loop/ref)' : 'Stéréotype') + '</span><input type="text" data-uc-prop="stereo" value="' + esc(n.stereo || '') + '"></label>') : '') +
                    (showFields ? ('<label class="uc-field"><span>' + (n.shape === 'state' ? 'Transitions (entry/do/exit)' : (n.shape === 'note' ? 'Lignes de note' : 'Attributs / Éléments')) + '</span><textarea rows="3" data-uc-prop="fields">' + esc((n.fields || []).join('\n')) + '</textarea></label>') : '') +
                    (showMethods ? ('<label class="uc-field"><span>Méthodes</span><textarea rows="2" data-uc-prop="methods">' + esc((n.methods || []).join('\n')) + '</textarea></label>') : '') +
                  '</div>' +
                '</details>')
              : '') +
          '</div>';

        popoverEl.querySelectorAll('[data-uc-prop]').forEach(function (inp) {
          inp.addEventListener('input', function () {
            const p = inp.getAttribute('data-uc-prop');
            if (p === 'fields' || p === 'methods') {
              n[p] = inp.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
            } else {
              n[p] = inp.value;
            }
            render();
          });
          inp.addEventListener('change', function () { pushHistory(); });
          if (inp.tagName === 'INPUT') {
            inp.addEventListener('keydown', function (ev) {
              if (ev.key === 'Enter') { ev.preventDefault(); pushHistory(); closePopover(); }
              else if (ev.key === 'Escape') { ev.preventDefault(); closePopover(); }
            });
          }
        });
        popoverEl.querySelectorAll('[data-uc-tone]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            n.tone = btn.getAttribute('data-uc-tone');
            pushHistory();
            render();
            renderInspector(false);
          });
        });
        const moreDetails = popoverEl.querySelector('.uc-pop-more');
        if (moreDetails) moreDetails.addEventListener('toggle', positionPopover);
      } else if (selectedType === 'edge') {
        const e = getEdge(selectedId);
        if (!e) { closePopover(); return; }
        popoverEl.hidden = false;
        popoverEl.innerHTML =
          '<div class="uc-pop-head">' +
            '<span class="uc-pop-title">Relation UML</span>' +
            '<div class="uc-pop-head-actions">' +
              '<button type="button" class="icon-btn xs" data-uc-insp="reverse" title="Inverser le sens" aria-label="Inverser le sens">⇄</button>' +
              '<button type="button" class="icon-btn xs uc-ico-danger" data-uc-insp="del" title="Supprimer (Suppr)" aria-label="Supprimer"><svg class="icon" viewBox="0 0 24 24" width="12.5" height="12.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg></button>' +
              '<button type="button" class="icon-btn xs" data-uc-insp="close" title="Fermer (Échap)" aria-label="Fermer">×</button>' +
            '</div>' +
          '</div>' +
          '<div class="uc-pop-body">' +
            '<select class="uc-pop-select" data-uc-eprop="kind" aria-label="Type de relation">' +
              EDGE_KINDS.map(function (k) { return '<option value="' + k.id + '"' + (e.kind === k.id ? ' selected' : '') + '>' + esc(k.label) + '</option>'; }).join('') +
            '</select>' +
            '<input class="uc-pop-main-input" type="text" data-uc-eprop="label" value="' + esc(e.label || '') + '" placeholder="Libellé / garde (ex. «include»)" aria-label="Libellé ou garde">' +
            '<div class="uc-field-row">' +
              '<input type="text" data-uc-eprop="fromCard" value="' + esc(e.fromCard || '') + '" placeholder="Card. source (1)" aria-label="Cardinalité source">' +
              '<input type="text" data-uc-eprop="toCard" value="' + esc(e.toCard || '') + '" placeholder="Card. cible (0..*)" aria-label="Cardinalité cible">' +
            '</div>' +
          '</div>';

        popoverEl.querySelectorAll('[data-uc-eprop]').forEach(function (inp) {
          const handler = function () {
            e[inp.getAttribute('data-uc-eprop')] = inp.value;
            render();
          };
          inp.addEventListener('input', handler);
          inp.addEventListener('change', function () { handler(); pushHistory(); });
          if (inp.tagName === 'INPUT') {
            inp.addEventListener('keydown', function (ev) {
              if (ev.key === 'Enter') { ev.preventDefault(); pushHistory(); closePopover(); }
              else if (ev.key === 'Escape') { ev.preventDefault(); closePopover(); }
            });
          }
        });
      }

      const closeBtn = popoverEl.querySelector('[data-uc-insp="close"]');
      if (closeBtn) closeBtn.addEventListener('click', closePopover);
      const delBtn = popoverEl.querySelector('[data-uc-insp="del"]');
      if (delBtn) delBtn.addEventListener('click', deleteSelected);
      const dupBtn = popoverEl.querySelector('[data-uc-insp="dup"]');
      if (dupBtn) dupBtn.addEventListener('click', duplicateSelected);
      const revBtn = popoverEl.querySelector('[data-uc-insp="reverse"]');
      if (revBtn) revBtn.addEventListener('click', function () {
        const e = getEdge(selectedId);
        if (!e) return;
        const tmp = e.from; e.from = e.to; e.to = tmp;
        const tc = e.fromCard; e.fromCard = e.toCard; e.toCard = tc;
        pushHistory();
        render();
        renderInspector(false);
      });

      requestAnimationFrame(function () {
        positionPopover();
        if (focusMain) {
          const mainInp = popoverEl.querySelector('.uc-pop-main-input');
          if (mainInp) { mainInp.focus(); mainInp.select(); }
        }
      });
    }

    function deleteSelected() {
      if (!selectedType || !selectedId) return;
      if (selectedType === 'node') {
        nodes = nodes.filter(function (n) { return n.id !== selectedId; });
        edges = edges.filter(function (e) { return e.from !== selectedId && e.to !== selectedId; });
      } else if (selectedType === 'edge') {
        edges = edges.filter(function (e) { return e.id !== selectedId; });
      }
      selectedType = null;
      selectedId = null;
      pushHistory();
      render();
      renderInspector();
    }

    function duplicateSelected() {
      if (selectedType !== 'node' || !selectedId) return;
      const src = getNode(selectedId);
      if (!src) return;
      const copy = JSON.parse(JSON.stringify(src));
      copy.id = nextId(src.shape);
      copy.x += 24;
      copy.y += 24;
      nodes.push(copy);
      selectedId = copy.id;
      pushHistory();
      render();
      renderInspector();
    }

    /* ---------------------- Import from UML DSL ---------------------- */
    function importFromDsl(source) {
      const dg = window.JavaAcademyDiagram;
      const spec = dg && dg.parse ? dg.parse(source) : null;
      if (!spec) return false;

      const nextNodes = [];
      const nextEdges = [];
      const idMap = Object.create(null);

      if (spec.type === 'usecase') {
        const left = (spec.actors || []).filter(function (a) { return a.role !== 'secondary'; });
        const right = (spec.actors || []).filter(function (a) { return a.role === 'secondary'; });
        const ucs = spec.usecases || [];
        const sysH = Math.max(220, ucs.length * 64 + 60);
        nextNodes.push({ id: 'sys_box', shape: 'system', x: 150, y: 20, w: 320, h: sysH, title: spec.system || 'Système', stereo: '', tone: 'default', fields: [], methods: [] });
        left.forEach(function (a, i) {
          idMap[a.id] = a.id;
          nextNodes.push({ id: a.id, shape: 'actor', x: 30, y: 50 + i * 110, w: 68, h: 92, title: a.label, stereo: '', tone: a.tone || 'accent', fields: [], methods: [] });
        });
        ucs.forEach(function (u, i) {
          idMap[u.id] = u.id;
          nextNodes.push({ id: u.id, shape: 'usecase', x: 220 + (i % 2) * 30, y: 60 + i * 62, w: 170, h: 48, title: u.label, stereo: '', tone: u.tone || 'default', fields: [], methods: [] });
        });
        right.forEach(function (a, i) {
          idMap[a.id] = a.id;
          nextNodes.push({ id: a.id, shape: 'actor', x: 510, y: 50 + i * 110, w: 68, h: 92, title: a.label, stereo: '', tone: a.tone || 'muted', fields: [], methods: [] });
        });
        (spec.relations || []).forEach(function (r) {
          if (idMap[r.from] && idMap[r.to]) {
            const k = r.kind === 'generalization' ? 'extends' : r.kind;
            nextEdges.push({ id: nextId('e'), from: r.from, to: r.to, kind: k, label: r.label || '', fromCard: '', toCard: '' });
          }
        });
      } else if (spec.type === 'class') {
        const list = spec.classes || [];
        const cols = Math.min(3, Math.max(1, Math.ceil(Math.sqrt(list.length))));
        list.forEach(function (c, i) {
          idMap[c.id] = c.id;
          const col = i % cols;
          const row = Math.floor(i / cols);
          const shape = c.isNote ? 'note' : (c.instance ? 'object' : (String(c.stereotype || '').toLowerCase() === 'interface' ? 'interface' : (c.abstract ? 'abstract' : 'class')));
          const h = Math.max(76, 48 + (c.fields || []).length * 18 + (c.methods || []).length * 18);
          nextNodes.push({
            id: c.id, shape: shape, x: 40 + col * 240, y: 30 + row * 170, w: 190, h: h,
            title: c.name, stereo: c.stereotype || '', tone: c.tone || 'default',
            fields: (c.fields || []).slice(), methods: (c.methods || []).slice()
          });
        });
        (spec.relations || []).forEach(function (r) {
          if (idMap[r.from] && idMap[r.to]) {
            nextEdges.push({ id: nextId('e'), from: r.from, to: r.to, kind: r.kind || 'association', label: r.label || '', fromCard: r.fromCard || '', toCard: r.toCard || '' });
          }
        });
      } else if (spec.type === 'package') {
        (spec.packages || []).forEach(function (p, i) {
          idMap[p.id] = p.id;
          nextNodes.push({ id: p.id, shape: 'package', x: 40 + (i % 3) * 230, y: 40 + Math.floor(i / 3) * 150, w: 185, h: Math.max(92, 46 + (p.items || []).length * 18), title: p.label, stereo: '', tone: p.tone || 'default', fields: (p.items || []).slice(), methods: [] });
        });
        (spec.dependencies || []).forEach(function (d) {
          if (idMap[d.from] && idMap[d.to]) {
            nextEdges.push({ id: nextId('e'), from: d.from, to: d.to, kind: 'uses', label: d.label || '', fromCard: '', toCard: '' });
          }
        });
      } else if (spec.type === 'sequence') {
        (spec.participants || []).forEach(function (p, i) {
          idMap[p.id] = p.id;
          nextNodes.push({ id: p.id, shape: 'lifeline', x: 40 + i * 190, y: 30, w: 136, h: 260, title: p.label, stereo: '', tone: p.tone || 'default', fields: [], methods: [] });
        });
        (spec.messages || []).forEach(function (m) {
          if (m.kind !== 'ref' && idMap[m.from] && idMap[m.to]) {
            nextEdges.push({ id: nextId('e'), from: m.from, to: m.to, kind: m.kind === 'return' ? 'uses' : 'navigable', label: m.label || '', fromCard: '', toCard: '' });
          }
        });
      } else if (spec.type === 'state') {
        (spec.states || []).forEach(function (s, i) {
          idMap[s.id] = s.id;
          const shape = s.kind === 'decision' ? 'decision' : (s.kind === 'history' ? 'history' : 'state');
          nextNodes.push({
            id: s.id, shape: shape, x: 50 + (i % 3) * 210, y: 50 + Math.floor(i / 3) * 120,
            w: shape === 'history' ? 34 : (shape === 'decision' ? 88 : 152),
            h: shape === 'history' ? 34 : (shape === 'decision' ? 52 : Math.max(54, 36 + (s.internals || []).length * 16)),
            title: s.label, stereo: '', tone: s.tone || 'default', fields: (s.internals || []).slice(), methods: []
          });
        });
        (spec.transitions || []).forEach(function (t) {
          if (idMap[t.from] && idMap[t.to]) {
            nextEdges.push({ id: nextId('e'), from: t.from, to: t.to, kind: 'navigable', label: t.label || '', fromCard: '', toCard: '' });
          }
        });
      } else if (spec.type === 'activity') {
        const lanes = spec.lanes || [];
        const laneX = Object.create(null);
        lanes.forEach(function (l, i) {
          laneX[l.id] = 30 + i * 220;
          nextNodes.push({ id: 'lane_' + l.id, shape: 'lane', x: laneX[l.id], y: 20, w: 220, h: 360, title: l.label, stereo: '', tone: 'default', fields: [], methods: [] });
        });
        const laneY = Object.create(null);
        (spec.nodes || []).forEach(function (n, i) {
          idMap[n.id] = n.id;
          const shape = (n.kind === 'start' ? 'initial' : (n.kind === 'end' || n.kind === 'flowend' ? 'final' : (n.kind === 'fork' || n.kind === 'join' ? 'fork' : (n.kind === 'decision' || n.kind === 'merge' ? 'decision' : 'action'))));
          const lx = n.lane && laneX[n.lane] != null ? laneX[n.lane] + 35 : (50 + (i % 3) * 200);
          const lyKey = n.lane || '_';
          const ly = 65 + (laneY[lyKey] || 0) * 76;
          laneY[lyKey] = (laneY[lyKey] || 0) + 1;
          nextNodes.push({
            id: n.id, shape: shape, x: lx, y: ly,
            w: shape === 'initial' || shape === 'final' ? 26 : (shape === 'fork' ? 120 : (shape === 'decision' ? 96 : 150)),
            h: shape === 'initial' || shape === 'final' ? 26 : (shape === 'fork' ? 10 : (shape === 'decision' ? 52 : 44)),
            title: n.label || '', stereo: '', tone: n.tone || 'default', fields: [], methods: []
          });
        });
        (spec.edges || []).forEach(function (e) {
          if (idMap[e.from] && idMap[e.to]) {
            nextEdges.push({ id: nextId('e'), from: e.from, to: e.to, kind: 'navigable', label: e.label || '', fromCard: '', toCard: '' });
          }
        });
      } else {
        return false;
      }

      nodes = nextNodes;
      edges = nextEdges;
      selectedType = null;
      selectedId = null;
      zoom = 1;
      panX = 24;
      panY = 24;
      pushHistory();
      render();
      renderInspector();
      return true;
    }

    /* ---------------------- Export Canvas -> UML DSL ---------------------- */
    function safeDslId(raw, idx) {
      const s = String(raw || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9_]/g, '');
      return s || ('n' + idx);
    }

    function exportToDsl() {
      if (!nodes.length) return '';
      const hasUc = nodes.some(function (n) { return n.shape === 'usecase' || n.shape === 'actor'; });
      const hasPkg = nodes.some(function (n) { return n.shape === 'package'; });
      const hasSeq = nodes.some(function (n) { return n.shape === 'lifeline'; });
      const hasAct = nodes.some(function (n) { return n.shape === 'action' || n.shape === 'lane' || n.shape === 'fork'; });
      const hasState = nodes.some(function (n) { return n.shape === 'state' || n.shape === 'history'; });
      const allObj = nodes.every(function (n) { return n.shape === 'object' || n.shape === 'note'; });

      const idFor = Object.create(null);
      nodes.forEach(function (n, i) { idFor[n.id] = safeDslId(n.title || n.shape, i + 1) + (i > 0 ? '' : ''); });
      // Ensure unique IDs
      const used = Object.create(null);
      nodes.forEach(function (n, i) {
        let base = safeDslId(n.title || n.shape, i + 1);
        let cand = base;
        let k = 2;
        while (used[cand]) { cand = base + (k++); }
        used[cand] = true;
        idFor[n.id] = cand;
      });

      const lines = [];
      if (hasUc) {
        lines.push('type: usecase');
        const sys = nodes.find(function (n) { return n.shape === 'system'; });
        lines.push('system "' + (sys ? sys.title : 'Système') + '"');
        nodes.filter(function (n) { return n.shape === 'actor'; }).forEach(function (n) {
          lines.push('actor ' + idFor[n.id] + ' "' + n.title + '" [' + (n.tone === 'muted' ? 'secondary' : 'primary') + ']');
        });
        nodes.filter(function (n) { return n.shape === 'usecase'; }).forEach(function (n) {
          lines.push('uc ' + idFor[n.id] + ' "' + n.title + '"' + (n.tone !== 'default' ? (' [' + n.tone + ']') : ''));
        });
        edges.forEach(function (e) {
          const a = idFor[e.from], b = idFor[e.to];
          if (!a || !b) return;
          if (e.kind === 'extends') lines.push(a + ' --|> ' + b);
          else if (e.kind === 'include') lines.push(a + ' ..> ' + b + ' : ' + (e.label || '«include»'));
          else if (e.kind === 'extend') lines.push(a + ' ..> ' + b + ' : ' + (e.label || '«extend»'));
          else lines.push(a + ' -- ' + b + (e.label ? (' : ' + e.label) : ''));
        });
      } else if (hasPkg) {
        lines.push('type: package');
        nodes.filter(function (n) { return n.shape === 'package'; }).forEach(function (n) {
          lines.push('pkg ' + idFor[n.id] + ' "' + n.title + '"' + (n.tone !== 'default' ? (' [' + n.tone + ']') : ''));
          (n.fields || []).forEach(function (f) { lines.push('  ' + f); });
        });
        edges.forEach(function (e) {
          const a = idFor[e.from], b = idFor[e.to];
          if (a && b) lines.push(a + ' ..> ' + b + (e.label ? (' : ' + e.label) : ' : «access»'));
        });
      } else if (hasSeq) {
        lines.push('type: sequence');
        nodes.filter(function (n) { return n.shape === 'lifeline'; }).forEach(function (n) {
          lines.push('participant ' + idFor[n.id] + ' "' + n.title + '"');
        });
        edges.forEach(function (e) {
          const a = idFor[e.from], b = idFor[e.to];
          if (a && b) lines.push(a + (e.kind === 'uses' ? ' --> ' : ' -> ') + b + ' : ' + (e.label || 'message()'));
        });
      } else if (hasAct) {
        lines.push('type: activity');
        nodes.forEach(function (n) {
          if (n.shape === 'lane') return;
          if (n.shape === 'initial') lines.push('start ' + idFor[n.id]);
          else if (n.shape === 'final') lines.push('end ' + idFor[n.id]);
          else if (n.shape === 'fork') lines.push('fork ' + idFor[n.id]);
          else if (n.shape === 'decision') lines.push('decision ' + idFor[n.id] + ' "' + n.title + '"');
          else lines.push('action ' + idFor[n.id] + ' "' + n.title + '"');
        });
        edges.forEach(function (e) {
          const a = idFor[e.from], b = idFor[e.to];
          if (a && b) lines.push(a + ' -> ' + b + (e.label ? (' : ' + e.label) : ''));
        });
      } else if (hasState) {
        lines.push('type: state');
        lines.push('dir: LR');
        nodes.forEach(function (n) {
          if (n.shape === 'initial' || n.shape === 'final') return;
          const kw = n.shape === 'history' ? 'history' : (n.shape === 'decision' ? 'decision' : 'state');
          lines.push(kw + ' ' + idFor[n.id] + ' "' + n.title + '"');
          (n.fields || []).forEach(function (f) { lines.push('  ' + f); });
        });
        edges.forEach(function (e) {
          const a = idFor[e.from], b = idFor[e.to];
          if (a && b) lines.push(a + ' -> ' + b + (e.label ? (' : ' + e.label) : ''));
        });
      } else {
        lines.push(allObj ? 'type: object' : 'type: class');
        nodes.forEach(function (n) {
          const kw = n.shape === 'object' ? 'object' : (n.shape === 'interface' ? 'interface' : (n.shape === 'abstract' ? 'abstract' : (n.shape === 'note' ? 'note' : 'class')));
          lines.push(kw + ' ' + idFor[n.id] + ' "' + n.title + '"' + (n.tone !== 'default' ? (' [' + n.tone + ']') : ''));
          (n.fields || []).forEach(function (f) { lines.push('  ' + f); });
          (n.methods || []).forEach(function (m) { lines.push('  ' + m); });
        });
        edges.forEach(function (e) {
          const a = idFor[e.from], b = idFor[e.to];
          if (!a || !b) return;
          const opMap = { extends: '--|>', implements: '..|>', composition: '*--', aggregation: 'o--', uses: '..>', assoc: '..', navigable: '-->', association: '--' };
          const op = opMap[e.kind] || '--';
          const fc = e.fromCard ? (' "' + e.fromCard + '"') : '';
          const tc = e.toCard ? (' "' + e.toCard + '"') : '';
          lines.push(a + fc + ' ' + op + tc + ' ' + b + (e.label ? (' : ' + e.label) : ''));
        });
      }
      return lines.join('\n');
    }

    /* ---------------------- Export Standalone SVG/PNG ---------------------- */
    function exportCanvasImage(fmt) {
      if (!nodes.length) {
        if (JA.toast) JA.toast('Ajoutez au moins une forme avant d’exporter', 1600);
        return;
      }
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      nodes.forEach(function (n) {
        minX = Math.min(minX, n.x); minY = Math.min(minY, n.y);
        maxX = Math.max(maxX, n.x + n.w); maxY = Math.max(maxY, n.y + n.h);
      });
      const pad = 28;
      const vx = Math.floor(minX - pad), vy = Math.floor(minY - pad);
      const vw = Math.ceil((maxX - minX) + pad * 2), vh = Math.ceil((maxY - minY) + pad * 2);

      const clone = svgEl.cloneNode(true);
      clone.setAttribute('xmlns', SVG_NS);
      clone.setAttribute('viewBox', vx + ' ' + vy + ' ' + vw + ' ' + vh);
      clone.setAttribute('width', String(vw));
      clone.setAttribute('height', String(vh));
      const vp = clone.querySelector('[data-uc-viewport]');
      if (vp) vp.removeAttribute('transform');
      const ov = clone.querySelector('[data-uc-overlay]');
      if (ov) ov.remove();
      clone.querySelectorAll('.uc-port, .uc-edge-hit').forEach(function (el) { el.remove(); });

      const props = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-decoration', 'text-anchor'];
      const origEls = svgEl.querySelectorAll('g, rect, circle, ellipse, line, path, polygon, text');
      const cloneEls = clone.querySelectorAll('g, rect, circle, ellipse, line, path, polygon, text');
      for (let i = 0; i < origEls.length && i < cloneEls.length; i++) {
        const cs = window.getComputedStyle(origEls[i]);
        let s = '';
        for (let p = 0; p < props.length; p++) {
          const v = cs.getPropertyValue(props[p]);
          if (v) s += props[p] + ':' + v + ';';
        }
        if (s) cloneEls[i].setAttribute('style', s);
      }
      const bg = window.getComputedStyle(stageWrap).backgroundColor || '#ffffff';
      const bgRect = document.createElementNS(SVG_NS, 'rect');
      bgRect.setAttribute('x', String(vx));
      bgRect.setAttribute('y', String(vy));
      bgRect.setAttribute('width', String(vw));
      bgRect.setAttribute('height', String(vh));
      bgRect.setAttribute('fill', bg);
      clone.insertBefore(bgRect, clone.firstChild);

      const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(clone);
      function dl(url, ext) {
        const a = document.createElement('a');
        a.href = url;
        a.download = 'diagramme-uml.' + ext;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      if (fmt === 'svg') {
        const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));
        dl(url, 'svg');
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        if (JA.toast) JA.toast('Diagramme SVG exporté', 1500);
        return;
      }
      const img = new Image();
      img.onload = function () {
        const c = document.createElement('canvas');
        c.width = vw * 2; c.height = vh * 2;
        const ctx = c.getContext('2d');
        ctx.scale(2, 2);
        ctx.drawImage(img, 0, 0, vw, vh);
        dl(c.toDataURL('image/png'), 'png');
        if (JA.toast) JA.toast('Diagramme PNG exporté', 1500);
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    }

    /* ---------------------- Event Wiring ---------------------- */
    root.querySelectorAll('[data-uc-stencil]').forEach(function (btn) {
      const sh = btn.getAttribute('data-uc-stencil');
      btn.addEventListener('click', function () {
        const rect = svgEl.getBoundingClientRect();
        const c = clientToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2);
        addShape(sh, c.x + (nodes.length % 5) * 18, c.y + (nodes.length % 4) * 18);
        if (paletteOpen && stageWrap.offsetWidth < 680) {
          paletteOpen = false;
          paletteEl.hidden = true;
          const tbBtn = root.querySelector('.uc-toolbar [data-uc-action="toggle-palette"]');
          if (tbBtn) {
            tbBtn.classList.remove('is-accent');
            tbBtn.setAttribute('aria-pressed', 'false');
          }
        }
      });
      btn.addEventListener('dragstart', function (ev) {
        stencilDragShape = sh;
        if (ev.dataTransfer) ev.dataTransfer.setData('text/plain', sh);
      });
    });

    stageWrap.addEventListener('dragover', function (ev) { ev.preventDefault(); });
    stageWrap.addEventListener('drop', function (ev) {
      ev.preventDefault();
      const sh = stencilDragShape || (ev.dataTransfer && ev.dataTransfer.getData('text/plain'));
      stencilDragShape = null;
      if (!sh) return;
      const w = clientToWorld(ev.clientX, ev.clientY);
      addShape(sh, w.x, w.y);
    });

    svgEl.addEventListener('mousedown', function (ev) {
      if (ev.button !== 0) return;
      const target = ev.target;

      const portEl = target.closest && target.closest('[data-uc-port]');
      if (portEl) {
        ev.stopPropagation();
        const nid = portEl.getAttribute('data-uc-node-id');
        const p = portEl.getAttribute('data-uc-port');
        const n = getNode(nid);
        if (!n) return;
        const start = portCoords(n, p);
        dragMode = 'connect';
        dragInfo = { fromId: nid, x1: start.x, y1: start.y };
        tempLine = { x1: start.x, y1: start.y, x2: start.x, y2: start.y };
        renderOverlay();
        return;
      }

      const handleEl = target.closest && target.closest('[data-uc-handle]');
      if (handleEl && selectedType === 'node' && selectedId) {
        ev.stopPropagation();
        const n = getNode(selectedId);
        if (!n) return;
        const w = clientToWorld(ev.clientX, ev.clientY);
        dragMode = 'resize';
        dragInfo = { node: n, handle: handleEl.getAttribute('data-uc-handle'), sx: w.x, sy: w.y, ox: n.x, oy: n.y, ow: n.w, oh: n.h };
        return;
      }

      const nodeEl = target.closest && target.closest('[data-uc-node]');
      if (nodeEl) {
        ev.stopPropagation();
        closePopover();
        const nid = nodeEl.getAttribute('data-uc-node');
        const n = getNode(nid);
        if (!n) return;
        selectedType = 'node';
        selectedId = nid;
        const w = clientToWorld(ev.clientX, ev.clientY);
        dragMode = 'move';
        dragInfo = { node: n, sx: w.x, sy: w.y, ox: n.x, oy: n.y, moved: false };
        render();
        return;
      }

      const edgeEl = target.closest && target.closest('[data-uc-edge]');
      if (edgeEl) {
        ev.stopPropagation();
        closePopover();
        selectedType = 'edge';
        selectedId = edgeEl.getAttribute('data-uc-edge');
        render();
        return;
      }

      // Click empty canvas -> deselect + close popover + pan
      closePopover();
      selectedType = null;
      selectedId = null;
      dragMode = 'pan';
      dragInfo = { sx: ev.clientX, sy: ev.clientY, px: panX, py: panY };
      stageWrap.classList.add('is-dragging');
      render();
    });

    // Double-clic ou clic droit sur une forme / relation -> ouvre le petit menu flottant sur place
    svgEl.addEventListener('dblclick', function (ev) {
      const nodeEl = ev.target.closest && ev.target.closest('[data-uc-node]');
      if (nodeEl) {
        ev.preventDefault();
        ev.stopPropagation();
        openPopoverFor('node', nodeEl.getAttribute('data-uc-node'), ev.clientX, ev.clientY, true);
        return;
      }
      const edgeEl = ev.target.closest && ev.target.closest('[data-uc-edge]');
      if (edgeEl) {
        ev.preventDefault();
        ev.stopPropagation();
        openPopoverFor('edge', edgeEl.getAttribute('data-uc-edge'), ev.clientX, ev.clientY, true);
      }
    });

    svgEl.addEventListener('contextmenu', function (ev) {
      const nodeEl = ev.target.closest && ev.target.closest('[data-uc-node]');
      if (nodeEl) {
        ev.preventDefault();
        ev.stopPropagation();
        openPopoverFor('node', nodeEl.getAttribute('data-uc-node'), ev.clientX, ev.clientY, true);
        return;
      }
      const edgeEl = ev.target.closest && ev.target.closest('[data-uc-edge]');
      if (edgeEl) {
        ev.preventDefault();
        ev.stopPropagation();
        openPopoverFor('edge', edgeEl.getAttribute('data-uc-edge'), ev.clientX, ev.clientY, true);
      }
    });

    window.addEventListener('mousemove', function (ev) {
      if (!dragMode || !dragInfo) return;
      if (dragMode === 'pan') {
        panX = dragInfo.px + (ev.clientX - dragInfo.sx);
        panY = dragInfo.py + (ev.clientY - dragInfo.sy);
        render();
      } else if (dragMode === 'move') {
        const w = clientToWorld(ev.clientX, ev.clientY);
        const nx = snap(dragInfo.ox + (w.x - dragInfo.sx));
        const ny = snap(dragInfo.oy + (w.y - dragInfo.sy));
        if (nx !== dragInfo.node.x || ny !== dragInfo.node.y) {
          dragInfo.node.x = nx;
          dragInfo.node.y = ny;
          dragInfo.moved = true;
          render();
        }
      } else if (dragMode === 'resize') {
        const w = clientToWorld(ev.clientX, ev.clientY);
        const dx = w.x - dragInfo.sx;
        const dy = w.y - dragInfo.sy;
        const n = dragInfo.node;
        const minW = 56, minH = 36;
        if (dragInfo.handle.indexOf('e') !== -1) n.w = Math.max(minW, snap(dragInfo.ow + dx));
        if (dragInfo.handle.indexOf('s') !== -1) n.h = Math.max(minH, snap(dragInfo.oh + dy));
        if (dragInfo.handle.indexOf('w') !== -1) {
          const nw = Math.max(minW, snap(dragInfo.ow - dx));
          n.x = dragInfo.ox + (dragInfo.ow - nw);
          n.w = nw;
        }
        if (dragInfo.handle.indexOf('n') !== -1) {
          const nh = Math.max(minH, snap(dragInfo.oh - dy));
          n.y = dragInfo.oy + (dragInfo.oh - nh);
          n.h = nh;
        }
        render();
      } else if (dragMode === 'connect') {
        const w = clientToWorld(ev.clientX, ev.clientY);
        tempLine = { x1: dragInfo.x1, y1: dragInfo.y1, x2: w.x, y2: w.y };
        renderOverlay();
      }
    });

    window.addEventListener('mouseup', function (ev) {
      if (!dragMode) return;
      if (dragMode === 'pan') {
        stageWrap.classList.remove('is-dragging');
      } else if (dragMode === 'move' && dragInfo && dragInfo.moved) {
        pushHistory();
      } else if (dragMode === 'resize') {
        pushHistory();
      } else if (dragMode === 'connect' && dragInfo) {
        const w = clientToWorld(ev.clientX, ev.clientY);
        const target = nodes.slice().reverse().find(function (n) {
          return n.id !== dragInfo.fromId && !isContainerShape(n.shape) &&
            w.x >= n.x - 10 && w.x <= n.x + n.w + 10 && w.y >= n.y - 10 && w.y <= n.y + n.h + 10;
        });
        tempLine = null;
        if (target) {
          const e = { id: nextId('e'), from: dragInfo.fromId, to: target.id, kind: defaultEdgeKind, label: '', fromCard: '', toCard: '' };
          edges.push(e);
          selectedType = 'edge';
          selectedId = e.id;
          pushHistory();
          render();
          renderInspector();
        } else {
          renderOverlay();
        }
      }
      dragMode = null;
      dragInfo = null;
    });

    stageWrap.addEventListener('wheel', function (ev) {
      if (!ev.ctrlKey && !ev.metaKey) return;
      ev.preventDefault();
      zoom = Math.max(0.35, Math.min(2.4, zoom * (ev.deltaY < 0 ? 1.12 : 1 / 1.12)));
      render();
    }, { passive: false });

    // Toolbar actions
    const edgeSel = root.querySelector('[data-uc-edge-kind]');
    if (edgeSel) edgeSel.addEventListener('change', function () { defaultEdgeKind = edgeSel.value; });

    root.addEventListener('click', function (ev) {
      const btn = ev.target.closest && ev.target.closest('[data-uc-action]');
      if (!btn) return;
      const act = btn.getAttribute('data-uc-action');
      const moreMenu = root.querySelector('[data-uc-more]');
      if (moreMenu && btn.closest('[data-uc-more]')) moreMenu.removeAttribute('open');

      if (act === 'toggle-palette') {
        paletteOpen = !paletteOpen;
        paletteEl.hidden = !paletteOpen;
        const tbBtn = root.querySelector('.uc-toolbar [data-uc-action="toggle-palette"]');
        if (tbBtn) {
          tbBtn.classList.toggle('is-accent', paletteOpen);
          tbBtn.setAttribute('aria-pressed', String(paletteOpen));
        }
      } else if (act === 'undo') {
        restoreHistory(historyIndex - 1);
      } else if (act === 'redo') {
        restoreHistory(historyIndex + 1);
      } else if (act === 'snap') {
        snapEnabled = !snapEnabled;
        btn.classList.toggle('is-on', snapEnabled);
        btn.setAttribute('aria-pressed', String(snapEnabled));
        btn.textContent = snapEnabled ? 'Grille magnétique : Activée' : 'Grille magnétique : Désactivée';
      } else if (act === 'import-dsl') {
        closePopover();
        const ok = importFromDsl(onRequestDsl());
        if (JA.toast) JA.toast(ok ? 'Diagramme importé sur le canevas interactif' : 'Impossible de convertir ce DSL en formes', 1700);
      } else if (act === 'sync-dsl') {
        const dsl = exportToDsl();
        if (dsl) {
          onSyncDsl(dsl);
          if (JA.toast) JA.toast('Canevas synchronisé vers l’éditeur DSL & validé', 1700);
        }
      } else if (act === 'clear') {
        closePopover();
        nodes = []; edges = []; selectedType = null; selectedId = null;
        pushHistory(); render();
      } else if (act === 'zoom-in') {
        zoom = Math.min(2.4, zoom * 1.18); render(); positionPopover();
      } else if (act === 'zoom-out') {
        zoom = Math.max(0.35, zoom / 1.18); render(); positionPopover();
      } else if (act === 'zoom-fit') {
        zoom = 1; panX = 24; panY = 24; render(); positionPopover();
      } else if (act === 'export-svg') {
        exportCanvasImage('svg');
      } else if (act === 'export-png') {
        exportCanvasImage('png');
      } else if (act === 'fullscreen') {
        const fs = root.classList.toggle('is-fullscreen');
        btn.setAttribute('aria-pressed', String(fs));
        btn.textContent = fs ? 'Quitter plein écran' : 'Plein écran';
      }
    });

    // Keyboard shortcuts when canvas is visible and focus is not inside an input
    document.addEventListener('keydown', function (ev) {
      if (root.hidden) return;
      if (ev.key === 'Escape' && popoverOpen) {
        ev.preventDefault();
        closePopover();
        return;
      }
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (ev.key === 'Escape' && root.classList.contains('is-fullscreen')) {
        root.classList.remove('is-fullscreen');
        const fsBtn = root.querySelector('[data-uc-action="fullscreen"]');
        if (fsBtn) {
          fsBtn.setAttribute('aria-pressed', 'false');
          fsBtn.textContent = 'Plein écran';
        }
      } else if ((ev.key === 'Delete' || ev.key === 'Backspace') && selectedId) {
        ev.preventDefault();
        deleteSelected();
      } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z' && !ev.shiftKey) {
        ev.preventDefault();
        restoreHistory(historyIndex - 1);
      } else if ((ev.ctrlKey || ev.metaKey) && (ev.key.toLowerCase() === 'y' || (ev.shiftKey && ev.key.toLowerCase() === 'z'))) {
        ev.preventDefault();
        restoreHistory(historyIndex + 1);
      } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'd' && selectedType === 'node') {
        ev.preventDefault();
        duplicateSelected();
      }
    });

    window.addEventListener('resize', function () {
      if (popoverOpen) positionPopover();
    });

    document.addEventListener('pointerdown', function (ev) {
      const moreMenu = root.querySelector('[data-uc-more]');
      if (moreMenu && moreMenu.hasAttribute('open') && !moreMenu.contains(ev.target)) {
        moreMenu.removeAttribute('open');
      }
    });

    pushHistory();
    render();

    return {
      importFromDsl: importFromDsl,
      exportToDsl: exportToDsl,
      getState: function () { return { nodes: nodes, edges: edges }; },
      setState: function (st) {
        if (!st || !Array.isArray(st.nodes)) return;
        nodes = st.nodes; edges = Array.isArray(st.edges) ? st.edges : [];
        selectedType = null; selectedId = null;
        pushHistory(); render(); renderInspector();
      }
    };
  }

  JA.UmlCanvas = { create: createCanvasController };
})(window.JA = window.JA || {});
