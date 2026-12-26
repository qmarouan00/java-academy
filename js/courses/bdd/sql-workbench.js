/* ==========================================================================
   Atelier SQL Visuel : panneau de droite du module Bases de Données.
   - Schéma ER interactif (cartes déplaçables, grille à points, clés PK or /
     FK bleu, connecteurs orthogonaux crow's-foot cliquables pour JOIN,
     introspection DDL/DML en direct)
   - Auto-complétion SQL contextuelle (tables, colonnes, alias, jointures ON,
     mots-clés : Ctrl+Espace ou frappe directe)
   - Exécution sql.js / serveur + onglet Résultats + Vérification TD.
   ========================================================================== */
(function (JA) {
  'use strict';

  const esc = JA.escapeHtml;
  const SQL = window.SqlEngine;
  const engine = SQL.createEngine();

  const tableCounts = {};    // { datasetId: { table: number } }
  const prevCounts = {};     // { datasetId: { table: number } } pour badges +N / -N
  const liveSchemas = {};    // { datasetId: [ { name, columns: [{name,type,key,ref}], extra? } ] }
  const cardPositions = {};  // { datasetId: { tableName: { x, y } } }
  const erView = { x: 16, y: 16, zoom: 1 };
  let activeSchemaFilter = 'all';
  let erExpanded = false;
  let exercise = null;
  let lastRun = null;
  let activeRowset = 0;
  let running = false;
  let sqlEditor = null;
  let diagTimer = null;

  /* ------------------------------ Icônes SVG ------------------------------- */
  const ICON_KEY =
    '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>' +
    '</svg>';
  const ICON_INSPECT =
    '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 0 1 4.9.8c0 1.6-2.4 2-2.4 3.4"/><line x1="12" y1="17" x2="12.01" y2="17"/>' +
    '</svg>';
  const ICON_TABLE =
    '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="9" y1="10" x2="9" y2="20"/>' +
    '</svg>';

  /* ------------------------------ Utilitaires ------------------------------- */
  function getDataset() {
    const map = window.BDD_DATASETS || {};
    return map[JA.state.dataset] || map.entreprise || null;
  }

  function currentTables(ds) {
    if (!ds) return [];
    return liveSchemas[ds.id] || ds.tables || [];
  }

  function plural(n, one, many) { return n + ' ' + (n > 1 ? many : one); }
  function editorEl() { return JA.$('#code-editor'); }
  function isBlankSql(sql) { return !SQL.stripComments(sql).trim(); }
  function datasetReq(ds, extra) { return Object.assign({ dataset: ds.id, setupSql: ds.setupSql }, extra); }

  function shortType(raw) {
    const t = String(raw || '').trim().toUpperCase();
    if (!t) return 'TEXT';
    return t.replace(/\([^)]*\)/g, '').replace(/^INTEGER$/, 'INT').replace(/^CHARACTER VARYING$/, 'VARCHAR');
  }

  function extractRelations(tables) {
    const rels = [];
    const tableSet = new Set(tables.map(function (t) { return t.name.toLowerCase(); }));
    tables.forEach(function (tbl) {
      (tbl.columns || []).forEach(function (col) {
        if (!col.ref) return;
        const m = String(col.ref).match(/^([A-Za-z0-9_]+)\(([A-Za-z0-9_]+)\)$/);
        if (m && tableSet.has(m[1].toLowerCase())) {
          const targetTbl = tables.find(function (x) { return x.name.toLowerCase() === m[1].toLowerCase(); });
          rels.push({
            fromTable: tbl.name,
            fromCol: col.name,
            toTable: targetTbl ? targetTbl.name : m[1],
            toCol: m[2]
          });
        }
      });
    });
    return rels;
  }

  /* ------------------------------ Éditeur SQL (Monaco) --------------------- */
  function getEditorValue() {
    return sqlEditor ? sqlEditor.getValue() : (editorEl() ? editorEl().value : '');
  }

  function setEditorValue(sql) {
    JA.state.sqlQuery = String(sql || '');
    if (sqlEditor) sqlEditor.setValue(JA.state.sqlQuery);
    else if (editorEl()) editorEl().value = JA.state.sqlQuery;
    scheduleDiagnostics();
    JA.saveSoon();
  }

  function insertAtCursor(text) {
    if (sqlEditor) sqlEditor.insertText(text);
    else if (editorEl()) {
      const ed = editorEl();
      ed.setRangeText(text, ed.selectionStart, ed.selectionEnd, 'end');
      ed.focus();
    }
  }

  /* ------------- Diagnostics SQL en direct (EXPLAIN SQLite) ---------------- */
  function lineOfStatement(fullSql, stmt) {
    const idx = fullSql.indexOf(stmt);
    if (idx <= 0) return 1;
    return fullSql.slice(0, idx).split('\n').length;
  }

  function scheduleDiagnostics() {
    clearTimeout(diagTimer);
    diagTimer = setTimeout(runDiagnostics, 450);
  }

  async function runDiagnostics() {
    if (!sqlEditor || !sqlEditor.setDiagnostics) return;
    const ds = getDataset();
    if (!ds) return;
    const fullSql = getEditorValue();
    const stmts = SQL.splitStatements(fullSql);
    if (!stmts.length) { sqlEditor.setDiagnostics([]); return; }

    // Ne valide via EXPLAIN que les requêtes qui ne dépendent pas d'un CREATE TABLE dans le même script
    const hasDdl = stmts.some(function (s) { return /^(CREATE|ALTER|DROP)$/i.test(SQL.statementKind(s)); });
    if (hasDdl) { sqlEditor.setDiagnostics([]); return; }

    const markers = [];
    for (let i = 0; i < stmts.length; i++) {
      const stmt = stmts[i];
      const kind = SQL.statementKind(stmt);
      if (!/^(SELECT|INSERT|UPDATE|DELETE)$/.test(kind)) continue;
      const res = await engine.run(datasetReq(ds, { statements: ['EXPLAIN ' + stmt] }));
      if (!res.ok && res.error && res.error.message) {
        markers.push({
          line: lineOfStatement(fullSql, stmt),
          message: res.error.message
        });
      }
    }
    sqlEditor.setDiagnostics(markers);
  }

  /* --------------------------- Tableau de résultats --------------------------- */
  function rowsTable(columns, rows, opts) {
    opts = opts || {};
    const numeric = columns.map(function (_c, ci) {
      let seen = false;
      for (let r = 0; r < rows.length; r++) {
        const v = rows[r][ci];
        if (v === null || v === undefined) continue;
        if (typeof v !== 'number') return false;
        seen = true;
      }
      return seen;
    });
    let html = '<table class="sqlwb-table"><thead><tr>';
    if (!opts.noIndex) html += '<th class="sqlwb-idx" aria-label="Numéro de ligne">#</th>';
    columns.forEach(function (c, ci) { html += '<th' + (numeric[ci] ? ' class="is-num"' : '') + '>' + esc(c) + '</th>'; });
    html += '</tr></thead><tbody>';
    rows.forEach(function (row, ri) {
      html += '<tr>';
      if (!opts.noIndex) html += '<td class="sqlwb-idx">' + (ri + 1) + '</td>';
      columns.forEach(function (_c, ci) {
        const v = row[ci];
        if (v === null || v === undefined) html += '<td class="is-null">NULL</td>';
        else html += '<td class="' + (numeric[ci] ? 'is-num' : '') + '" title="' + esc(String(v)) + '">' + esc(String(v)) + '</td>';
      });
      html += '</tr>';
    });
    return html + '</tbody></table>';
  }

  function toTsv(set) {
    return [set.columns.join('\t')].concat(set.rows.map(function (r) {
      return r.map(function (v) { return v === null || v === undefined ? 'NULL' : String(v); }).join('\t');
    })).join('\n');
  }

  /* ------------------------------ Messages d'erreur ----------------------------- */
  function hintFor(message, ds) {
    const msg = String(message || '');
    let m;
    if ((m = msg.match(/no such table: (\S+)/i))) {
      const names = currentTables(ds).map(function (t) { return t.name; }).join(', ');
      return 'La table « ' + m[1] + ' » n’existe pas dans la base « ' + ds.id + ' ».' + (names ? ' Tables disponibles : ' + names + '.' : ' Créez-la avec CREATE TABLE.');
    }
    if ((m = msg.match(/no such column: (\S+)/i))) return 'Colonne « ' + m[1] + ' » introuvable. Utilisez Ctrl+Espace ou consultez le Schéma ER.';
    if (/ambiguous column name/i.test(msg)) return 'Colonne ambiguë : préfixez-la par l’alias de sa table (ex. e.nom).';
    if (/UNIQUE constraint failed|PRIMARY KEY/i.test(msg)) return 'Doublon sur une clé primaire ou une colonne UNIQUE.';
    if (/FOREIGN KEY constraint failed/i.test(msg)) return 'Clé étrangère invalide : la ligne référencée n’existe pas, ou elle est encore référencée ailleurs.';
    if (/NOT NULL constraint failed/i.test(msg)) return 'Une colonne obligatoire (NOT NULL) n’a pas reçu de valeur.';
    if (/CHECK constraint failed/i.test(msg)) return 'Une contrainte CHECK de la table n’est pas respectée.';
    if ((m = msg.match(/near "([^"]*)": syntax error/i)) || (m = msg.match(/syntax error/i))) {
      return 'Erreur de syntaxe' + (m[1] ? ' près de « ' + m[1] + ' »' : '') + '. Vérifiez virgules, parenthèses et mots-clés.';
    }
    return '';
  }

  function errorHtml(err, ds, title) {
    const where = err.count > 1 ? ' · instruction ' + (err.index + 1) + ' sur ' + err.count : '';
    const hint = hintFor(err.message, ds);
    return '<div class="sqlwb-error" role="alert">' +
      '<div class="sqlwb-error-title">' + esc(title || 'Erreur SQL') + '<span>' + esc(where) + '</span></div>' +
      '<pre class="sqlwb-error-msg">' + esc(err.message) + '</pre>' +
      (hint ? '<p class="sqlwb-error-hint">' + esc(hint) + '</p>' : '') +
      '</div>';
  }

  /* ------------------------------- Onglets ---------------------------------- */
  function switchLabTab(tabId) {
    const hasCheck = Boolean(exercise);
    if (tabId === 'check' && !hasCheck) tabId = 'schema';
    JA.state.labTab = tabId;
    JA.$$('[data-lab-tab]').forEach(function (btn) {
      const on = btn.dataset.labTab === tabId;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    const panels = { schema: '#sqlwb-schema', results: '#output-area', check: '#sqlwb-check' };
    Object.keys(panels).forEach(function (k) {
      const el = JA.$(panels[k]);
      if (el) el.hidden = k !== tabId;
    });
    const copyBtn = JA.$('#btn-copy-output');
    if (copyBtn) copyBtn.hidden = tabId !== 'results';
    const erTools = JA.$('#er-tools');
    if (erTools) erTools.hidden = tabId !== 'schema';
    const timing = JA.$('#console-timing');
    if (timing) timing.hidden = tabId !== 'results';

    if (tabId !== 'schema' && erExpanded) setErExpanded(false);
    if (tabId === 'schema') {
      const dot = JA.$('#schema-change-dot');
      if (dot) dot.hidden = true;
      renderErCanvas();
    }
    if (tabId === 'check') renderCheckPanel();
    JA.saveSoon();
  }

  /* ---------------------- Schéma ER Interactif (Pan/Zoom + Clusters) -------- */
  function splitSchemaName(fullName) {
    const idx = String(fullName || '').indexOf('__');
    if (idx > 0) return { schema: fullName.slice(0, idx), shortName: fullName.slice(idx + 2) };
    return { schema: '', shortName: String(fullName || '') };
  }

  function applyErTransform() {
    const vp = JA.$('#er-viewport');
    const canvas = JA.$('#er-canvas');
    const hud = JA.$('#er-zoom-hud');
    if (vp) {
      vp.style.transform = 'translate3d(' + erView.x.toFixed(1) + 'px,' + erView.y.toFixed(1) + 'px,0) scale(' + erView.zoom.toFixed(3) + ')';
    }
    if (canvas) {
      const step = Math.max(8, 18 * erView.zoom);
      canvas.style.backgroundSize = step.toFixed(1) + 'px ' + step.toFixed(1) + 'px';
      canvas.style.backgroundPosition = erView.x.toFixed(1) + 'px ' + erView.y.toFixed(1) + 'px';
    }
    if (hud) hud.textContent = Math.round(erView.zoom * 100) + '%';
  }

  function fitErView() {
    const canvas = JA.$('#er-canvas');
    const stage = JA.$('#er-stage');
    if (!canvas || !stage) return;
    const cards = JA.$$('.er-card', stage);
    if (!cards.length) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    cards.forEach(function (c) {
      const x = parseFloat(c.style.left) || 0;
      const y = parseFloat(c.style.top) || 0;
      const w = c.offsetWidth || 232;
      const h = c.offsetHeight || 120;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x + w > maxX) maxX = x + w;
      if (y + h > maxY) maxY = y + h;
    });
    const pad = 36;
    const contentW = Math.max(200, (maxX - minX) + pad * 2);
    const contentH = Math.max(160, (maxY - minY) + pad * 2);
    const viewW = canvas.clientWidth || 640;
    const viewH = canvas.clientHeight || 300;
    const z = JA.clamp(Math.min(viewW / contentW, viewH / contentH, 1), 0.32, 1.15);
    erView.zoom = z;
    erView.x = (viewW - contentW * z) / 2 - (minX - pad) * z;
    erView.y = (viewH - contentH * z) / 2 - (minY - pad) * z;
    applyErTransform();
  }

  function zoomErBy(factor, cx, cy) {
    const canvas = JA.$('#er-canvas');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = cx !== undefined ? (cx - rect.left) : rect.width / 2;
    const py = cy !== undefined ? (cy - rect.top) : rect.height / 2;
    const nextZ = JA.clamp(erView.zoom * factor, 0.28, 2.0);
    const scale = nextZ / erView.zoom;
    erView.x = px - (px - erView.x) * scale;
    erView.y = py - (py - erView.y) * scale;
    erView.zoom = nextZ;
    applyErTransform();
  }

  function setErExpanded(expanded) {
    erExpanded = Boolean(expanded);
    const lower = JA.$('#console-view');
    const btn = JA.$('#btn-er-expand');
    if (lower) lower.classList.toggle('is-er-expanded', erExpanded);
    if (btn) {
      btn.setAttribute('aria-pressed', String(erExpanded));
      btn.classList.toggle('active', erExpanded);
      btn.title = erExpanded ? 'Réduire le schéma ER (Échap)' : 'Agrandir le schéma ER (plein écran)';
    }
    requestAnimationFrame(function () {
      drawErConnectors();
      fitErView();
    });
  }

  function defaultLayout(tables) {
    const pos = {};
    if (!tables.length) return pos;

    // Regroupement par domaine / schéma (ex: identity__, billing__, ai__...)
    const groups = new Map();
    tables.forEach(function (t) {
      const sc = splitSchemaName(t.name).schema || '_default';
      if (!groups.has(sc)) groups.set(sc, []);
      groups.get(sc).push(t);
    });

    if (groups.size > 1) {
      const colW = 264;
      const clusterPad = 24;
      const clusterGap = 36;
      const clusterCols = groups.size >= 4 ? 2 : groups.size;
      const colBottom = [];
      for (let c = 0; c < clusterCols; c++) colBottom.push(24);

      Array.from(groups.entries()).forEach(function (entry) {
        const list = entry[1];
        const innerCols = list.length >= 4 ? 2 : 1;
        // Choisir la colonne de cluster la moins haute
        let bestCol = 0;
        for (let c = 1; c < clusterCols; c++) {
          if (colBottom[c] < colBottom[bestCol]) bestCol = c;
        }
        const clusterWidth = innerCols * colW + clusterPad;
        const baseX = 24 + bestCol * (2 * colW + clusterPad + clusterGap);
        const baseY = colBottom[bestCol];
        const innerY = [];
        for (let ic = 0; ic < innerCols; ic++) innerY.push(baseY + 34);

        list.forEach(function (t) {
          let bi = 0;
          for (let ic = 1; ic < innerCols; ic++) {
            if (innerY[ic] < innerY[bi]) bi = ic;
          }
          pos[t.name] = { x: baseX + 16 + bi * colW, y: innerY[bi] };
          innerY[bi] += 44 + (t.columns.length * 24) + 20;
        });
        colBottom[bestCol] = Math.max.apply(null, innerY) + clusterGap;
      });
      return pos;
    }

    if (tables.length <= 4) {
      const rels = extractRelations(tables);
      const childSet = new Set(rels.map(function (r) { return r.fromTable; }));
      const leftTables = [];
      const rightTables = [];
      tables.forEach(function (t) {
        if (childSet.has(t.name) && rels.some(function (r) { return r.fromTable === t.name && r.toTable !== t.name; })) {
          rightTables.push(t);
        } else {
          leftTables.push(t);
        }
      });
      if (!leftTables.length && rightTables.length) leftTables.push(rightTables.shift());
      let ly = 24;
      leftTables.forEach(function (t) {
        pos[t.name] = { x: 24, y: ly };
        ly += 44 + (t.columns.length * 24) + 22;
      });
      let ry = 24;
      rightTables.forEach(function (t) {
        pos[t.name] = { x: 310, y: ry };
        ry += 44 + (t.columns.length * 24) + 22;
      });
      return pos;
    }

    const numCols = tables.length >= 13 ? 4 : 3;
    const colY = [];
    for (let c = 0; c < numCols; c++) colY.push(24);
    const colW = 276;
    tables.forEach(function (t) {
      let best = 0;
      for (let c = 1; c < numCols; c++) {
        if (colY[c] < colY[best]) best = c;
      }
      pos[t.name] = { x: 24 + best * colW, y: colY[best] };
      colY[best] += 44 + (t.columns.length * 24) + 24;
    });
    return pos;
  }

  function ensurePositions(ds, tables) {
    if (!cardPositions[ds.id]) cardPositions[ds.id] = defaultLayout(tables);
    const map = cardPositions[ds.id];
    const fallback = defaultLayout(tables);
    tables.forEach(function (t, i) {
      if (!map[t.name]) {
        map[t.name] = fallback[t.name] || { x: 24 + (i % 2) * 276, y: 20 + Math.floor(i / 2) * 180 };
      }
    });
    return map;
  }

  function drawErConnectors() {
    const stage = JA.$('#er-stage');
    const svg = JA.$('#er-svg');
    const clustersHost = JA.$('#er-clusters');
    const ds = getDataset();
    if (!stage || !svg || !ds) return;

    const all = currentTables(ds);
    const tables = activeSchemaFilter === 'all'
      ? all
      : all.filter(function (t) { return splitSchemaName(t.name).schema === activeSchemaFilter; });
    const rels = extractRelations(tables);
    stage.classList.toggle('is-dense', rels.length > 8);

    const cards = {};
    const clusterBounds = {};
    let maxW = 640;
    let maxH = 320;

    JA.$$('.er-card', stage).forEach(function (card) {
      const name = card.dataset.table;
      const x = parseFloat(card.style.left) || 0;
      const y = parseFloat(card.style.top) || 0;
      const w = card.offsetWidth || 232;
      const h = card.offsetHeight || 120;
      cards[name] = { el: card, x: x, y: y, w: w, h: h };
      if (x + w + 80 > maxW) maxW = x + w + 80;
      if (y + h + 80 > maxH) maxH = y + h + 80;

      const sc = splitSchemaName(name).schema;
      if (sc) {
        if (!clusterBounds[sc]) clusterBounds[sc] = { minX: x, minY: y, maxX: x + w, maxY: y + h };
        else {
          clusterBounds[sc].minX = Math.min(clusterBounds[sc].minX, x);
          clusterBounds[sc].minY = Math.min(clusterBounds[sc].minY, y);
          clusterBounds[sc].maxX = Math.max(clusterBounds[sc].maxX, x + w);
          clusterBounds[sc].maxY = Math.max(clusterBounds[sc].maxY, y + h);
        }
      }
    });

    if (clustersHost) {
      const keys = Object.keys(clusterBounds);
      clustersHost.innerHTML = keys.length > 1 ? keys.map(function (sc) {
        const b = clusterBounds[sc];
        return '<div class="er-cluster" style="left:' + Math.round(b.minX - 14) + 'px;top:' + Math.round(b.minY - 30) + 'px;width:' + Math.round(b.maxX - b.minX + 28) + 'px;height:' + Math.round(b.maxY - b.minY + 44) + 'px">' +
          '<span class="er-cluster-label">' + esc(sc) + '</span>' +
        '</div>';
      }).join('') : '';
    }

    stage.style.width = Math.round(maxW) + 'px';
    stage.style.height = Math.round(maxH) + 'px';
    svg.setAttribute('width', String(Math.round(maxW)));
    svg.setAttribute('height', String(Math.round(maxH)));
    svg.setAttribute('viewBox', '0 0 ' + Math.round(maxW) + ' ' + Math.round(maxH));

    function rowCenterY(cardInfo, colName) {
      const row = cardInfo.el.querySelector('[data-col="' + colName + '"]');
      if (row) return cardInfo.y + row.offsetTop + row.offsetHeight / 2;
      return cardInfo.y + 44;
    }

    let pathsHtml = '';
    rels.forEach(function (r, idx) {
      const parent = cards[r.toTable];
      const child = cards[r.fromTable];
      if (!parent || !child) return;

      const py = rowCenterY(parent, r.toCol);
      const cy = rowCenterY(child, r.fromCol);
      const parentCenter = parent.x + parent.w / 2;
      const childCenter = child.x + child.w / 2;
      let x1, x2, dir1, dir2;
      if (parentCenter <= childCenter) {
        x1 = parent.x + parent.w;
        x2 = child.x;
        dir1 = 1;
        dir2 = -1;
      } else {
        x1 = parent.x;
        x2 = child.x + child.w;
        dir1 = -1;
        dir2 = 1;
      }

      const laneOffset = ((idx % 5) - 2) * 8;
      let d;
      if ((dir1 === 1 && x2 - x1 >= 34) || (dir1 === -1 && x1 - x2 >= 34)) {
        const rawMid = (x1 + x2) / 2 + laneOffset;
        const minM = Math.min(x1, x2) + 14;
        const maxM = Math.max(x1, x2) - 14;
        const midX = JA.clamp(rawMid, minM, maxM);
        const rad = Math.min(8, Math.abs(cy - py) / 2, Math.abs(midX - x1) / 2, Math.abs(x2 - midX) / 2);
        const sy = cy >= py ? 1 : -1;
        if (rad < 1) {
          d = 'M ' + x1 + ' ' + py + ' L ' + x2 + ' ' + cy;
        } else {
          d = 'M ' + x1 + ' ' + py +
            ' L ' + (midX - dir1 * rad) + ' ' + py +
            ' Q ' + midX + ' ' + py + ' ' + midX + ' ' + (py + sy * rad) +
            ' L ' + midX + ' ' + (cy - sy * rad) +
            ' Q ' + midX + ' ' + cy + ' ' + (midX + dir1 * rad) + ' ' + cy +
            ' L ' + x2 + ' ' + cy;
        }
      } else {
        const outX = Math.max(parent.x + parent.w, child.x + child.w) + 18 + (idx % 6) * 8;
        x1 = parent.x + parent.w;
        x2 = child.x + child.w;
        dir1 = 1;
        dir2 = 1;
        d = 'M ' + x1 + ' ' + py + ' L ' + outX + ' ' + py + ' L ' + outX + ' ' + cy + ' L ' + x2 + ' ' + cy;
      }

      const cfX = x2 + dir2 * 10;
      const crowsFoot =
        'M ' + x2 + ' ' + (cy - 5) + ' L ' + cfX + ' ' + cy +
        ' M ' + x2 + ' ' + (cy + 5) + ' L ' + cfX + ' ' + cy;
      const oneX = x1 + dir1 * 7;
      const oneTick = 'M ' + oneX + ' ' + (py - 5) + ' L ' + oneX + ' ' + (py + 5);

      pathsHtml +=
        '<g class="er-rel-group" data-rel-idx="' + idx + '" data-from="' + esc(r.fromTable) + '" data-to="' + esc(r.toTable) + '">' +
          '<path class="er-rel-hit" d="' + d + '"><title>Cliquer pour exécuter JOIN : ' + esc(r.fromTable + '.' + r.fromCol + ' → ' + r.toTable + '.' + r.toCol) + '</title></path>' +
          '<path class="er-rel-line" d="' + d + '"/>' +
          '<path class="er-rel-mark" d="' + crowsFoot + ' ' + oneTick + '"/>' +
        '</g>';
    });

    svg.innerHTML = pathsHtml;
  }

  function renderErCanvas(shouldFit) {
    const panel = JA.$('#sqlwb-schema');
    const ds = getDataset();
    if (!panel || !ds) return;
    const all = currentTables(ds);

    if (!all.length) {
      activeSchemaFilter = 'all';
      panel.innerHTML =
        '<div class="er-canvas is-empty">' +
          '<div class="er-empty-card">' +
            '<div class="er-empty-ico">' + ICON_TABLE + '</div>' +
            '<strong>Base vierge prête</strong>' +
            '<p>Exécutez <code>CREATE TABLE</code> dans l’éditeur (<kbd>Ctrl</kbd> + <kbd>Entrée</kbd>) pour voir vos tables, clés et relations apparaître en direct ici.</p>' +
            (ds.defaultQuery ? '<button type="button" class="sqlwb-btn sqlwb-btn-sm" data-load-scratch-demo>Insérer un exemple CREATE TABLE</button>' : '') +
          '</div>' +
        '</div>';
      return;
    }

    // Domaines / schémas détectés
    const schemaCounts = new Map();
    all.forEach(function (t) {
      const sc = splitSchemaName(t.name).schema;
      if (sc) schemaCounts.set(sc, (schemaCounts.get(sc) || 0) + 1);
    });
    if (activeSchemaFilter !== 'all' && !schemaCounts.has(activeSchemaFilter)) {
      activeSchemaFilter = 'all';
    }
    const tables = activeSchemaFilter === 'all'
      ? all
      : all.filter(function (t) { return splitSchemaName(t.name).schema === activeSchemaFilter; });

    const filterHtml = schemaCounts.size > 1
      ? '<div class="er-filter-bar" role="tablist" aria-label="Filtrer par schéma">' +
          '<button type="button" class="er-filter-pill' + (activeSchemaFilter === 'all' ? ' is-active' : '') + '" data-er-filter="all">Tous<span>' + all.length + '</span></button>' +
          Array.from(schemaCounts.entries()).map(function (e) {
            return '<button type="button" class="er-filter-pill' + (activeSchemaFilter === e[0] ? ' is-active' : '') + '" data-er-filter="' + esc(e[0]) + '">' + esc(e[0]) + '<span>' + e[1] + '</span></button>';
          }).join('') +
        '</div>'
      : '';

    const posMap = ensurePositions(ds, all);
    const counts = tableCounts[ds.id] || {};
    const prev = prevCounts[ds.id] || {};
    const useShortNames = schemaCounts.size > 1;

    const cardsHtml = tables.map(function (t) {
      const p = posMap[t.name] || { x: 24, y: 24 };
      const n = counts[t.name];
      const oldN = prev[t.name];
      let deltaHtml = '';
      if (t.extra && oldN === undefined) {
        deltaHtml = '<span class="er-delta is-new">nouveau</span>';
      } else if (n != null && oldN != null && n !== oldN) {
        const diff = n - oldN;
        deltaHtml = '<span class="er-delta">' + (diff > 0 ? '+' + diff : String(diff)) + '</span>';
      }

      const displayName = useShortNames ? splitSchemaName(t.name).shortName : t.name;
      const rowsHtml = (t.columns || []).map(function (c) {
        let iconHtml = '<span class="er-col-ico" aria-hidden="true"></span>';
        if (c.key === 'PK') {
          iconHtml = '<span class="er-col-ico is-pk" title="Clé primaire (PK)">' + ICON_KEY + '</span>';
        } else if (c.key === 'FK' || c.key === 'PK/FK') {
          iconHtml = '<span class="er-col-ico is-fk" title="' + esc(c.ref ? 'Clé étrangère → ' + c.ref : 'Clé étrangère (FK)') + '">' + ICON_KEY + '</span>';
        }
        return '<div class="er-row" data-col="' + esc(c.name) + '" data-insert-col="' + esc(c.name) + '" title="Cliquer pour insérer « ' + esc(c.name) + ' »">' +
          iconHtml +
          '<span class="er-col-name">' + esc(c.name) + '</span>' +
          '<span class="er-col-type">' + esc(shortType(c.type)) + '</span>' +
        '</div>';
      }).join('');

      return '<article class="er-card' + (t.extra ? ' is-user-table' : '') + '" data-table="' + esc(t.name) + '" style="left:' + Math.round(p.x) + 'px;top:' + Math.round(p.y) + 'px">' +
        '<header class="er-card-head" data-drag-table="' + esc(t.name) + '" title="' + esc(t.name) + '">' +
          '<span class="er-card-name">' + esc(displayName) + '</span>' +
          '<span class="er-card-right">' +
            (n != null ? '<span class="er-card-count" title="' + esc(plural(n, 'ligne', 'lignes')) + '">' + n + '</span>' : '') +
            deltaHtml +
            '<button type="button" class="er-card-inspect" data-preview="' + esc(t.name) + '" title="Aperçu des lignes (SELECT * FROM ' + esc(t.name) + ')" aria-label="Aperçu de ' + esc(t.name) + '">' + ICON_INSPECT + '</button>' +
          '</span>' +
        '</header>' +
        '<div class="er-card-body">' + rowsHtml + '</div>' +
      '</article>';
    }).join('');

    panel.innerHTML =
      filterHtml +
      '<div class="er-canvas" id="er-canvas">' +
        '<div class="er-viewport" id="er-viewport">' +
          '<div class="er-stage" id="er-stage">' +
            '<div id="er-clusters"></div>' +
            '<svg class="er-svg" id="er-svg" aria-hidden="true"></svg>' +
            cardsHtml +
          '</div>' +
        '</div>' +
        '<span class="er-zoom-hud" id="er-zoom-hud">100%</span>' +
      '</div>';

    requestAnimationFrame(function () {
      drawErConnectors();
      if (shouldFit !== false) fitErView();
      else applyErTransform();
    });
  }

  /* --------------------------- Onglet Résultats ----------------------------- */
  function renderEmpty() {
    const out = JA.$('#output-area');
    if (out) out.innerHTML = '<div class="output-empty">Écrivez une requête, puis exécutez-la avec <kbd>Ctrl</kbd> + <kbd>Entrée</kbd>. Cliquez sur <strong>?</strong> dans le Schéma ER pour inspecter une table.</div>';
    const timing = JA.$('#console-timing');
    if (timing) timing.textContent = '';
    JA.runtime.lastOutputText = '';
    lastRun = null;
  }
  JA.renderOutputPlaceholder = renderEmpty;

  function renderRun(res, ds) {
    const out = JA.$('#output-area');
    const timing = JA.$('#console-timing');
    if (!out) return;
    lastRun = res;
    const ms = res.durationMs + ' ms';

    if (!res.ok) {
      out.innerHTML = errorHtml(res.error, ds);
      if (timing) timing.textContent = 'Erreur · ' + ms;
      JA.runtime.lastOutputText = 'Erreur SQL : ' + res.error.message;
      return;
    }

    const results = res.results;
    const rowsets = results.filter(function (r) { return r.type === 'rows'; });
    const last = results[results.length - 1];
    let html = '';

    const statuses = results.filter(function (r) { return r.type === 'status'; });
    if (results.length > 1 && statuses.length) {
      html += '<ul class="sqlwb-log">' + results.map(function (r, i) {
        const text = r.type === 'rows'
          ? plural(r.total, 'ligne', 'lignes')
          : (/^(INSERT|UPDATE|DELETE|REPLACE)$/.test(r.kind) ? plural(r.changes, 'ligne affectée', 'lignes affectées') : 'OK');
        return '<li><span class="sqlwb-log-n">' + (i + 1) + '</span><span class="sqlwb-log-k">' + esc(r.kind || 'SQL') + '</span><span>' + esc(text) + '</span></li>';
      }).join('') + '</ul>';
    }

    let tsv = '';
    if (rowsets.length) {
      if (activeRowset >= rowsets.length || activeRowset < 0) activeRowset = rowsets.length - 1;
      const set = rowsets[activeRowset];
      if (rowsets.length > 1) {
        html += '<div class="sqlwb-seg" role="group" aria-label="Jeux de résultats">' + rowsets.map(function (r, i) {
          return '<button type="button" class="sqlwb-seg-btn' + (i === activeRowset ? ' is-active' : '') + '" data-rowset="' + i + '">Résultat ' + (i + 1) + '<span>' + plural(r.total, 'ligne', 'lignes') + '</span></button>';
        }).join('') + '</div>';
      }
      if (set.rows.length) {
        html += '<div class="sqlwb-tablewrap">' + rowsTable(set.columns, set.rows) + '</div>';
      } else {
        html += '<div class="sqlwb-status">Aucune ligne ne correspond à la requête.</div>';
      }
      if (set.truncated) html += '<p class="sqlwb-note">Affichage limité aux ' + SQL.MAX_ROWS + ' premières lignes sur ' + set.total + '.</p>';
      tsv = toTsv(set);
      if (timing) timing.textContent = plural(set.total, 'ligne', 'lignes') + ' · ' + ms;
    } else if (last) {
      const dml = /^(INSERT|UPDATE|DELETE|REPLACE)$/.test(last.kind);
      const label = dml ? plural(last.changes, 'ligne affectée', 'lignes affectées') : 'Schéma mis à jour';
      html += '<div class="sqlwb-status is-ok"><strong>' + esc(last.kind || 'SQL') + '</strong><span>' + esc(label) + '. Consultez le Schéma ER mis à jour.</span></div>';
      tsv = (last.kind || 'SQL') + ' : ' + label;
      if (timing) timing.textContent = (dml ? plural(last.changes, 'ligne', 'lignes') : plural(results.length, 'instruction', 'instructions')) + ' · ' + ms;
    }
    out.innerHTML = html;
    JA.runtime.lastOutputText = tsv;
  }

  /* ------------------ Introspection live DDL / DML (PRAGMA) ----------------- */
  async function refreshSchemaState(markChanged) {
    const ds = getDataset();
    if (!ds) return;
    if (markChanged && tableCounts[ds.id]) {
      prevCounts[ds.id] = Object.assign({}, tableCounts[ds.id]);
    }

    const list = await engine.run(datasetReq(ds, {
      statements: ["SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid"]
    }));
    const counts = {};
    const built = [];
    const presetByName = {};
    (ds.tables || []).forEach(function (t) { presetByName[t.name.toLowerCase()] = t; });

    if (list.ok && list.results && list.results[0] && Array.isArray(list.results[0].rows)) {
      const names = list.results[0].rows.map(function (r) { return String(r[0]); });
      for (let i = 0; i < names.length; i++) {
        const name = names[i];
        const info = await engine.run(datasetReq(ds, {
          statements: [
            'PRAGMA table_info("' + name + '")',
            'PRAGMA foreign_key_list("' + name + '")',
            'SELECT COUNT(*) FROM "' + name + '"'
          ]
        }));
        if (!info.ok || !Array.isArray(info.results) || info.results.length < 3) continue;
        const colRows = Array.isArray(info.results[0].rows) ? info.results[0].rows : [];
        const fkRows = Array.isArray(info.results[1].rows) ? info.results[1].rows : [];
        const cntRows = Array.isArray(info.results[2].rows) ? info.results[2].rows : [];
        const fkMap = {};
        fkRows.forEach(function (fk) {
          fkMap[String(fk[3])] = String(fk[2]) + '(' + String(fk[4] || fk[3]) + ')';
        });
        counts[name] = (cntRows[0] && cntRows[0][0] != null) ? cntRows[0][0] : 0;
        const preset = presetByName[name.toLowerCase()];
        built.push({
          name: name,
          extra: !preset,
          columns: colRows.map(function (c) {
            const colName = String(c[1]);
            const isPk = Number(c[5]) > 0;
            const fkRef = fkMap[colName] || '';
            const key = isPk && fkRef ? 'PK/FK' : (isPk ? 'PK' : (fkRef ? 'FK' : ''));
            return { name: colName, type: String(c[2] || 'TEXT'), notNull: Boolean(c[3]), key: key, ref: fkRef };
          })
        });
      }
    }

    tableCounts[ds.id] = counts;
    liveSchemas[ds.id] = built;

    const countEl = JA.$('#pg-file-count');
    if (countEl) countEl.textContent = plural(built.length, 'table', 'tables');

    if (markChanged && JA.state.labTab !== 'schema') {
      const dot = JA.$('#schema-change-dot');
      if (dot) { dot.hidden = false; dot.className = 'sqlwb-dot is-pass'; }
    }
    if (JA.state.labTab === 'schema') renderErCanvas();
  }

  JA.runCode = async function () {
    if (running) return;
    const ds = getDataset();
    if (!ds) return;

    const selected = sqlEditor ? sqlEditor.getSelectedText() : '';
    const sql = selected || getEditorValue();
    const statements = SQL.splitStatements(sql);
    if (!statements.length) {
      JA.toast('Écrivez une requête SQL à exécuter.');
      return;
    }

    running = true;
    const btn = JA.$('#btn-run');
    if (btn) btn.disabled = true;
    activeRowset = 0;

    try {
      const res = await engine.run(datasetReq(ds, { statements: statements }));
      const mutated = res.ok && res.results.some(function (r) { return !SQL.isReadOnlyKind(r.kind); });
      const hasRows = res.ok && res.results.some(function (r) { return r.type === 'rows'; });
      renderRun(res, ds);
      if (mutated) {
        await refreshSchemaState(true);
        if (!hasRows) switchLabTab('schema');
        else switchLabTab('results');
      } else {
        switchLabTab('results');
      }
      scheduleDiagnostics();
    } catch (err) {
      renderRun({ ok: false, results: [], durationMs: 0, error: { message: String(err && err.message ? err.message : err), index: 0, count: 1 } }, ds);
      switchLabTab('results');
    } finally {
      running = false;
      if (btn) btn.disabled = false;
    }
  };

  async function wipeActiveDatabase(clearCode) {
    const ds = getDataset();
    if (!ds) return;
    await engine.reset(datasetReq(ds));
    tableCounts[ds.id] = {};
    prevCounts[ds.id] = {};
    liveSchemas[ds.id] = ds.id === 'scratch' ? [] : (ds.tables || []).slice();
    delete cardPositions[ds.id];
    if (clearCode) setEditorValue('');
    await refreshSchemaState(false);
    renderEmpty();
    renderErCanvas();
    if (sqlEditor && sqlEditor.setDiagnostics) sqlEditor.setDiagnostics([]);
  }

  JA.resetCode = async function () {
    const ds = getDataset();
    if (!ds) return;
    await wipeActiveDatabase(ds.id === 'scratch');
    JA.toast(ds.id === 'scratch' ? 'Nouvelle base, tables ER et éditeur vidés.' : ('Base « ' + ds.name + ' » réinitialisée.'));
  };

  JA.toggleExplorer = function () {
    switchLabTab(JA.state.labTab === 'schema' ? 'results' : 'schema');
  };

  /* -------------------------- Onglet Vérification TD -------------------------- */
  function setCheckDot(state) {
    const dot = JA.$('#check-dot');
    if (!dot) return;
    dot.hidden = !state;
    dot.className = 'sqlwb-dot' + (state ? ' is-' + state : '');
  }

  function renderCheckPanel(bodyHtml) {
    const panel = JA.$('#sqlwb-check');
    if (!panel) return;
    if (!exercise) { panel.innerHTML = ''; return; }
    panel.innerHTML =
      '<div class="sqlwb-check-head"><div class="sqlwb-check-title">' + esc(exercise.title) + '</div>' +
      '<div class="sqlwb-check-actions"><button type="button" class="sqlwb-btn sqlwb-btn-sm" data-load-solution>Solution</button>' +
      '<button type="button" class="sqlwb-btn sqlwb-btn-sm is-primary" data-verify>Vérifier</button></div></div>' +
      (bodyHtml || '<p class="sqlwb-note">Écrivez votre requête, testez-la avec Exécuter, puis cliquez sur Vérifier : le résultat est comparé à celui de la solution du TP, sur une base neuve.</p>');
  }

  function diffBlock(label, d, expectedColumns) {
    let html = '';
    if (d.columns.missing.length || d.columns.extra.length) {
      html += '<div class="sqlwb-diff-line"><strong>' + esc(label) + 'Colonnes.</strong> ' +
        (d.columns.missing.length ? 'Manquantes : <code>' + d.columns.missing.map(esc).join('</code>, <code>') + '</code>. ' : '') +
        (d.columns.extra.length ? 'En trop : <code>' + d.columns.extra.map(esc).join('</code>, <code>') + '</code>. ' : '') +
        'Attendues : <code>' + expectedColumns.map(esc).join('</code>, <code>') + '</code>.</div>';
      return html;
    }
    if (d.rowCount.expected !== d.rowCount.actual) {
      html += '<div class="sqlwb-diff-line"><strong>' + esc(label) + 'Nombre de lignes.</strong> Attendu : ' + d.rowCount.expected + ' · obtenu : ' + d.rowCount.actual + '.</div>';
    }
    if (d.missingRows.length) {
      html += '<div class="sqlwb-diff-title">Lignes attendues, absentes de votre résultat</div>' +
        '<div class="sqlwb-tablewrap is-diff-missing">' + rowsTable(expectedColumns, d.missingRows.slice(0, 5), { noIndex: true }) + '</div>';
    }
    if (d.extraRows.length) {
      html += '<div class="sqlwb-diff-title">Lignes en trop dans votre résultat</div>' +
        '<div class="sqlwb-tablewrap is-diff-extra">' + rowsTable(expectedColumns, d.extraRows.slice(0, 5), { noIndex: true }) + '</div>';
    }
    if (d.orderMismatch) {
      html += '<div class="sqlwb-diff-line"><strong>' + esc(label) + 'Ordre.</strong> Les lignes sont correctes mais l’ordre diffère (vérifiez ORDER BY).</div>';
    }
    return html;
  }

  async function verify() {
    if (!exercise) return;
    const ds = window.BDD_DATASETS[exercise.dataset] || getDataset();
    const studentSql = getEditorValue();
    if (isBlankSql(studentSql)) {
      renderCheckPanel('<div class="sqlwb-status is-warn">Votre requête est vide : écrivez-la sous les commentaires de l’éditeur.</div>');
      setCheckDot('');
      return;
    }
    const refStatements = SQL.splitStatements(exercise.reference);
    const stuStatements = SQL.splitStatements(studentSql);
    const snapshot = ds.tables.map(function (t) { return t.name; });

    renderCheckPanel('<p class="sqlwb-note">Vérification en cours…</p>');
    const both = await Promise.all([
      engine.run({ dataset: ds.id, setupSql: ds.setupSql, statements: refStatements, isolated: true, snapshot: snapshot }),
      engine.run({ dataset: ds.id, setupSql: ds.setupSql, statements: stuStatements, isolated: true, snapshot: snapshot })
    ]);
    const exp = both[0];
    const act = both[1];

    if (!exp.ok) { renderCheckPanel(errorHtml(exp.error, ds, 'Solution de référence non exécutable')); setCheckDot(''); return; }
    if (!act.ok) { renderCheckPanel(errorHtml(act.error, ds, 'Votre requête contient une erreur')); setCheckDot('fail'); return; }

    const refMutates = refStatements.some(function (s) { return !SQL.isReadOnlyKind(SQL.statementKind(s)); });
    const eSet = SQL.lastRowset(exp.results);
    const aSet = SQL.lastRowset(act.results);
    const lastRef = refStatements[refStatements.length - 1] || '';
    const ordered = /\border\s+by\b/i.test(SQL.stripComments(lastRef));
    let problems = '';
    let ok = true;

    if (eSet) {
      if (!aSet) { ok = false; problems += '<div class="sqlwb-diff-line"><strong>Résultat.</strong> Votre script ne retourne aucune ligne : terminez par un SELECT.</div>'; }
      else {
        const d = SQL.compareResults(eSet, aSet, { ordered: ordered });
        if (!d.ok) { ok = false; problems += diffBlock('', d, eSet.columns); }
      }
    }
    if (refMutates || !eSet) {
      snapshot.forEach(function (t) {
        const es = exp.snapshots && exp.snapshots[t];
        const as = act.snapshots && act.snapshots[t];
        if (!es || !as) return;
        const d = SQL.compareResults(es, as, { ordered: false });
        if (!d.ok) { ok = false; problems += diffBlock('Table ' + t + ' · ', d, es.columns); }
      });
    }

    if (ok) {
      const summary = eSet ? plural(eSet.total, 'ligne', 'lignes') + ' · ' + plural(eSet.columns.length, 'colonne', 'colonnes') : 'tables dans l’état attendu';
      renderCheckPanel('<div class="sqlwb-status is-ok"><strong>Conforme</strong><span>Même résultat que la solution (' + esc(summary) + ').</span></div>');
      setCheckDot('pass');
    } else {
      renderCheckPanel('<div class="sqlwb-status is-fail"><strong>Différent de la solution</strong></div>' + problems);
      setCheckDot('fail');
    }
  }

  function setExercise(ex, dsId) {
    exercise = ex ? { id: ex.id, title: ex.title || 'Exercice', dataset: dsId, reference: ex.code || '' } : null;
    const tab = JA.$('#tab-check');
    if (tab) tab.hidden = !exercise;
    setCheckDot('');
    if (!exercise && JA.state.labTab === 'check') switchLabTab('schema');
    if (exercise) renderCheckPanel();
  }

  function starterFor(ex) {
    const lines = ['-- ' + (ex.title || 'Exercice')];
    String(ex.statement || '').replace(/\*\*|`|:::\w*/g, '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean).slice(0, 8).forEach(function (l) {
      lines.push('-- ' + (l.length > 110 ? l.slice(0, 107) + '…' : l));
    });
    return lines.join('\n') + '\n\n';
  }

  /* ------------------------ Base active & chargement ------------------------ */
  function setDataset(dsId, resetQuery) {
    if (!window.BDD_DATASETS || !window.BDD_DATASETS[dsId]) return;
    JA.state.dataset = dsId;
    JA.state.projectName = dsId;
    const sel = JA.$('#main-class-select');
    if (sel) sel.value = dsId;
    const ds = getDataset();
    if (resetQuery || isBlankSql(getEditorValue())) setEditorValue(ds.id === 'scratch' ? '' : ds.defaultQuery);
    setExercise(null);
    renderEmpty();
    refreshSchemaState(false);
    switchLabTab('schema');
    JA.saveSoon();
  }

  JA.loadExample = function (exampleId, opts) {
    opts = opts || {};
    const entry = JA.exampleMap && JA.exampleMap.get(exampleId);
    const ex = entry ? entry.example : null;
    if (!ex) return;

    const dsId = (ex.dataset && window.BDD_DATASETS[ex.dataset]) ? ex.dataset : JA.state.dataset;
    if (dsId !== JA.state.dataset) setDataset(dsId, false);
    const isExercise = Boolean(ex.exercise && ex.runnable !== false);
    setExercise(isExercise ? ex : null, dsId);

    setEditorValue(isExercise && !opts.run ? starterFor(ex) : (ex.code || ''));
    const label = JA.$('#editor-example-label');
    if (label) {
      label.textContent = ex.title || '';
      label.hidden = !ex.title;
    }
    if (JA.state.workspaceMode === 'course') JA.setWorkspaceMode('split');
    if (window.matchMedia('(max-width: 1024px)').matches && JA.switchMobileView) JA.switchMobileView('playground');

    if (opts.run) {
      if (ex.runnable === false) {
        JA.toast('Script MySQL / MongoDB chargé dans l’éditeur (lecture / copie).');
        switchLabTab('results');
      } else {
        JA.runCode();
      }
    } else {
      if (isExercise) switchLabTab('check');
      if (sqlEditor) sqlEditor.focus();
      JA.toast('Chargé : ' + (ex.title || ex.file));
    }
  };

  /* ------------------------------ Redimensionnement ------------------------------ */
  function applyLowerHeight() {
    const view = JA.$('#console-view');
    if (view) view.style.height = JA.state.consoleHeight + 'px';
  }

  function initResizer() {
    const resizer = JA.$('#console-resizer');
    const body = JA.$('#pg-body');
    if (!resizer || !body) return;
    if (!JA.state.consoleHeight || JA.state.consoleHeight < 220) JA.state.consoleHeight = 290;
    applyLowerHeight();
    let drag = null;
    resizer.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      drag = { startY: e.clientY, startH: JA.$('#console-view').getBoundingClientRect().height };
      try { resizer.setPointerCapture(e.pointerId); } catch (_e) { /* ignoré */ }
      resizer.classList.add('is-dragging');
      document.body.classList.add('is-resizing');
    });
    resizer.addEventListener('dblclick', function () {
      JA.state.consoleHeight = 290;
      applyLowerHeight();
      JA.saveState();
    });
    window.addEventListener('pointermove', function (e) {
      if (!drag) return;
      const max = Math.max(180, body.getBoundingClientRect().height - 160);
      JA.state.consoleHeight = Math.round(JA.clamp(drag.startH + (drag.startY - e.clientY), 140, max));
      applyLowerHeight();
    });
    function end() {
      if (!drag) return;
      drag = null;
      resizer.classList.remove('is-dragging');
      document.body.classList.remove('is-resizing');
      JA.saveState();
      if (JA.state.labTab === 'schema') drawErConnectors();
    }
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  /* ---------------- Pan/Zoom 2D + Drag cartes + Focus ER -------------------- */
  function initErInteractions() {
    const panel = JA.$('#sqlwb-schema');
    if (!panel) return;
    let dragCard = null;
    let panDrag = null;

    panel.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      if (e.target.closest('button') || e.target.closest('.er-filter-bar')) return;

      const head = e.target.closest('[data-drag-table]');
      if (head) {
        const card = head.closest('.er-card');
        if (!card) return;
        e.preventDefault();
        dragCard = {
          name: head.dataset.dragTable,
          el: card,
          startX: e.clientX,
          startY: e.clientY,
          origX: parseFloat(card.style.left) || 0,
          origY: parseFloat(card.style.top) || 0
        };
        card.classList.add('is-dragging');
        try { head.setPointerCapture(e.pointerId); } catch (_e) { /* ignore */ }
        return;
      }

      // Pan sur le fond de l'espace 2D
      const canvas = e.target.closest('#er-canvas');
      if (canvas && !e.target.closest('.er-card')) {
        e.preventDefault();
        panDrag = { startX: e.clientX, startY: e.clientY, origX: erView.x, origY: erView.y, canvas: canvas };
        canvas.classList.add('is-panning');
        try { canvas.setPointerCapture(e.pointerId); } catch (_e) { /* ignore */ }
      }
    });

    window.addEventListener('pointermove', function (e) {
      if (dragCard) {
        const ds = getDataset();
        const nx = Math.round(dragCard.origX + (e.clientX - dragCard.startX) / erView.zoom);
        const ny = Math.round(dragCard.origY + (e.clientY - dragCard.startY) / erView.zoom);
        dragCard.el.style.left = nx + 'px';
        dragCard.el.style.top = ny + 'px';
        if (ds) {
          cardPositions[ds.id] = cardPositions[ds.id] || {};
          cardPositions[ds.id][dragCard.name] = { x: nx, y: ny };
        }
        drawErConnectors();
        return;
      }
      if (panDrag) {
        const panSpeed = 0.88;
        erView.x = panDrag.origX + (e.clientX - panDrag.startX) * panSpeed;
        erView.y = panDrag.origY + (e.clientY - panDrag.startY) * panSpeed;
        applyErTransform();
      }
    });

    function endDrag() {
      if (dragCard) {
        dragCard.el.classList.remove('is-dragging');
        dragCard = null;
      }
      if (panDrag) {
        if (panDrag.canvas) panDrag.canvas.classList.remove('is-panning');
        panDrag = null;
      }
    }
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    // Zoom molette doux et progressif centré sur le curseur
    panel.addEventListener('wheel', function (e) {
      if (!e.target.closest('#er-canvas')) return;
      e.preventDefault();
      const raw = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      const step = JA.clamp(raw, -80, 80);
      const factor = Math.exp(-step * 0.0011);
      zoomErBy(factor, e.clientX, e.clientY);
    }, { passive: false });

    // Clics : filtre domaine, exemple base vierge, ? (preview), colonne (insert), connecteur (JOIN)
    panel.addEventListener('click', function (e) {
      const filterBtn = e.target.closest('[data-er-filter]');
      if (filterBtn) {
        activeSchemaFilter = filterBtn.dataset.erFilter;
        renderErCanvas(true);
        return;
      }

      if (e.target.closest('[data-load-scratch-demo]')) {
        const ds = getDataset();
        if (ds && ds.defaultQuery) {
          setEditorValue(ds.defaultQuery);
          if (sqlEditor) sqlEditor.focus();
        }
        return;
      }

      const prevBtn = e.target.closest('[data-preview]');
      if (prevBtn) {
        if (erExpanded) setErExpanded(false);
        setEditorValue('SELECT *\nFROM ' + prevBtn.dataset.preview + ';');
        JA.runCode();
        return;
      }

      const relGroup = e.target.closest('[data-rel-idx]');
      if (relGroup) {
        const ds = getDataset();
        const all = currentTables(ds);
        const vis = activeSchemaFilter === 'all' ? all : all.filter(function (t) { return splitSchemaName(t.name).schema === activeSchemaFilter; });
        const rels = extractRelations(vis);
        const r = rels[Number(relGroup.dataset.relIdx)];
        if (r) {
          if (erExpanded) setErExpanded(false);
          setEditorValue(
            'SELECT *\nFROM ' + r.fromTable + ' a\nINNER JOIN ' + r.toTable + ' b\n  ON a.' + r.fromCol + ' = b.' + r.toCol + '\nLIMIT 20;'
          );
          JA.runCode();
        }
        return;
      }

      const colRow = e.target.closest('[data-insert-col]');
      if (colRow) {
        insertAtCursor(colRow.dataset.insertCol);
        JA.toast('Colonne insérée : ' + colRow.dataset.insertCol, 1200);
      }
    });

    // Focus-first au survol d'une carte : illumine uniquement ses voisins & relations directes
    panel.addEventListener('pointerover', function (e) {
      const stage = JA.$('#er-stage');
      if (!stage) return;
      const card = e.target.closest('.er-card');
      const tbl = card ? card.dataset.table : '';
      if (!tbl) {
        stage.classList.remove('has-focus');
        JA.$$('.er-card.is-focus', stage).forEach(function (c) { c.classList.remove('is-focus'); });
        JA.$$('.er-rel-group.is-hl', stage).forEach(function (g) { g.classList.remove('is-hl'); });
        return;
      }
      const neighbors = new Set([tbl]);
      JA.$$('.er-rel-group', stage).forEach(function (g) {
        const linked = g.dataset.from === tbl || g.dataset.to === tbl;
        g.classList.toggle('is-hl', linked);
        if (linked) { neighbors.add(g.dataset.from); neighbors.add(g.dataset.to); }
      });
      stage.classList.add('has-focus');
      JA.$$('.er-card', stage).forEach(function (c) {
        c.classList.toggle('is-focus', neighbors.has(c.dataset.table));
      });
    });
    panel.addEventListener('pointerleave', function () {
      const stage = JA.$('#er-stage');
      if (!stage) return;
      stage.classList.remove('has-focus');
      JA.$$('.er-card.is-focus', stage).forEach(function (c) { c.classList.remove('is-focus'); });
      JA.$$('.er-rel-group.is-hl', stage).forEach(function (g) { g.classList.remove('is-hl'); });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && erExpanded) {
        e.preventDefault();
        setErExpanded(false);
      }
    });
  }

  /* --------------------------------- Init --------------------------------- */
  JA.initPlayground = function () {
    const ds0 = getDataset();
    if (!ds0) return;
    const sel = JA.$('#main-class-select');
    if (sel) {
      sel.innerHTML = Object.keys(window.BDD_DATASETS).map(function (id) {
        return '<option value="' + esc(id) + '">' + esc(window.BDD_DATASETS[id].name) + '</option>';
      }).join('');
      sel.value = JA.state.dataset;
      sel.addEventListener('change', function () { setDataset(sel.value, true); });
    }

    const initial = JA.state.sqlQuery && JA.state.sqlQuery.trim() ? JA.state.sqlQuery : (ds0.id === 'scratch' ? '' : ds0.defaultQuery);
    JA.state.sqlQuery = initial;

    if (typeof JA.createSqlEditor === 'function') {
      sqlEditor = JA.createSqlEditor({
        initialValue: initial,
        getSchema: function () {
          const ds = getDataset();
          const tables = currentTables(ds);
          return {
            tables: tables,
            relations: extractRelations(tables),
            counts: (ds && tableCounts[ds.id]) || {}
          };
        },
        onChange: function (val) {
          JA.state.sqlQuery = val;
          scheduleDiagnostics();
          JA.saveSoon();
        },
        onReady: function () {
          scheduleDiagnostics();
        }
      });
    }

    const btnRun = JA.$('#btn-run');
    if (btnRun) btnRun.addEventListener('click', function () { JA.runCode(); });
    const btnClearEditor = JA.$('#btn-clear-editor');
    if (btnClearEditor) {
      btnClearEditor.addEventListener('click', async function () {
        const ds = getDataset();
        if (ds && ds.id === 'scratch') {
          await wipeActiveDatabase(true);
          if (sqlEditor) sqlEditor.focus();
          JA.toast('Nouvelle base, schéma ER et éditeur nettoyés.', 1600);
        } else {
          setEditorValue('');
          if (sqlEditor) sqlEditor.focus();
          JA.toast('Éditeur SQL vidé.', 1400);
        }
      });
    }
    const btnReset = JA.$('#btn-reset');
    if (btnReset) btnReset.addEventListener('click', function () { JA.resetCode(); });
    const btnNewDb = JA.$('#btn-new-db');
    if (btnNewDb) {
      btnNewDb.addEventListener('click', async function () {
        JA.state.dataset = 'scratch';
        JA.state.projectName = 'scratch';
        if (sel) sel.value = 'scratch';
        setExercise(null);
        await wipeActiveDatabase(true);
        switchLabTab('schema');
        if (sqlEditor) sqlEditor.focus();
        JA.saveSoon();
        JA.toast('Nouvelle base vierge prête.');
      });
    }
    const btnErZoomOut = JA.$('#btn-er-zoom-out');
    if (btnErZoomOut) btnErZoomOut.addEventListener('click', function () { zoomErBy(1 / 1.15); });
    const btnErZoomIn = JA.$('#btn-er-zoom-in');
    if (btnErZoomIn) btnErZoomIn.addEventListener('click', function () { zoomErBy(1.15); });
    const btnErReset = JA.$('#btn-er-reset');
    if (btnErReset) {
      btnErReset.addEventListener('click', function () {
        const ds = getDataset();
        if (ds) delete cardPositions[ds.id];
        activeSchemaFilter = 'all';
        renderErCanvas(true);
      });
    }
    const btnErExpand = JA.$('#btn-er-expand');
    if (btnErExpand) {
      btnErExpand.addEventListener('click', function () { setErExpanded(!erExpanded); });
    }
    const btnCopy = JA.$('#btn-copy-output');
    if (btnCopy) {
      btnCopy.addEventListener('click', function () {
        const text = JA.runtime.lastOutputText || '';
        if (!text) return JA.toast('Aucun résultat à copier.');
        JA.copyText(text).then(function (ok) { JA.toast(ok ? 'Résultat copié.' : 'Copie impossible.'); });
      });
    }

    JA.$('#file-tabs').addEventListener('click', function (e) {
      const tab = e.target.closest('[data-lab-tab]');
      if (tab) switchLabTab(tab.dataset.labTab);
    });

    JA.$('#output-area').addEventListener('click', function (e) {
      const seg = e.target.closest('[data-rowset]');
      if (seg && lastRun) {
        activeRowset = Number(seg.dataset.rowset);
        renderRun(lastRun, getDataset());
      }
    });

    JA.$('#sqlwb-check').addEventListener('click', function (e) {
      if (e.target.closest('[data-verify]')) verify();
      if (e.target.closest('[data-load-solution]') && exercise) {
        setEditorValue(exercise.reference);
        JA.toast('Solution chargée dans l’éditeur.');
      }
    });

    initResizer();
    initErInteractions();
    renderEmpty();
    switchLabTab(JA.state.labTab === 'results' ? 'results' : 'schema');
    refreshSchemaState(false);
  };

  JA.initExecution = function () {
    const status = JA.$('#pg-provider-status');
    const text = JA.$('#pg-provider-text');
    engine.init().then(function (backend) {
      if (status) status.classList.toggle('is-local', backend.name !== 'none');
      if (text) text.textContent = backend.label + (backend.name === 'none' ? '' : ' · SQL LSP');
      if (backend.name === 'none') JA.toast('Moteur SQL indisponible : lancez « node server.js ».');
    });
    const healthPromise = JA.env && typeof JA.env.probe === 'function'
      ? JA.env.probe()
      : fetch('/api/health').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    healthPromise.then(function (h) {
      JA.runtime.hasEnvGroqKey = Boolean(h && h.hasEnvGroqKey);
      if (JA.AI && JA.AI.updateKeyStatus) JA.AI.updateKeyStatus();
    }).catch(function () {});
  };
})(window.JA = window.JA || {});
