/* ==========================================================================
   IDE SQL Interactif, Terminal REPL & Schéma ER Live (Bases de Données)
   - Explorateur SQL pliable/redimensionnable (Bases, Tables, Colonnes, Vues,
     Triggers, Routines + gestionnaire de scripts .sql multi-onglets)
   - Éditeur Monaco SQL + SQL LSP + exécution complète (Ctrl+Entrée) ou
     instruction courante (Shift+Entrée) + formatage (Alt+Shift+F)
   - Terminal SQL interactif (mysql> / sqlite>) partageant le même moteur live
   - Résultats triables/filtrables + export CSV/TSV + Historique + Vérif TD
   - Schéma ER interactif (Pan/Zoom, SVG multi-quadrants, PK/FK InnoDB MySQL
     & SQLite, zéro chevauchement, ResizeObserver).
   ========================================================================== */
(function (JA) {
  'use strict';

  const esc = JA.escapeHtml;
  const SQL = window.SqlEngine;
  const engine = SQL.createEngine();
  const mysql = window.SqlMysql ? window.SqlMysql.createEngine(SQL) : null;
  let engineMode = 'sqlite';
  let engineLabel = 'SQLite (WebAssembly)';
  let schemaLoading = false;

  const tableCounts = {};    // { datasetId: { table: number } }
  const prevCounts = {};     // { datasetId: { table: number } }
  const liveSchemas = {};    // { datasetId: [ { name, columns, extra? } ] }
  const liveMeta = {};       // { datasetId: { views, triggers, routines } }
  const cardPositions = {};  // { datasetId: { tableName: { x, y } } }
  const erFitted = {};       // { datasetId: boolean }
  const expandedDbNodes = {}; // { dbId: boolean }
  const expandedTblNodes = {}; // { 'dbId::table': boolean }
  const erView = { x: 16, y: 16, zoom: 1 };

  let activeSchemaFilter = 'all';
  let erExpanded = false;
  let exercise = null;
  let lastRun = null;
  let activeRowset = 0;
  let resultsFilter = '';
  let resultsSort = { col: -1, dir: 0 }; // 0 = none, 1 = asc, -1 = desc
  let running = false;
  let sqlEditor = null;
  let sqlTerminal = null;
  let diagTimer = null;
  let erResizeObserver = null;
  let inlineFormState = null;

  /* ---------------- Persistance localStorage (bases, scripts, historique) --- */
  const USER_DBS_KEY = JA.USER_DBS_KEY || 'bdd-academy:user-dbs:v1';
  const MAX_STATEMENTS_PER_DB = 400;
  const MAX_QUERY_HISTORY = 60;

  function loadUserStore() {
    const empty = {
      customDbs: {},
      patches: {},
      queries: {},
      cardPositions: {},
      scripts: {},
      scriptOrder: [],
      openTabs: [],
      activeScript: '',
      history: []
    };
    try {
      const raw = JA.auth && JA.auth.readScoped ? JA.auth.readScoped(localStorage, USER_DBS_KEY) : localStorage.getItem(USER_DBS_KEY);
      const parsed = JSON.parse(raw || 'null');
      if (!parsed || typeof parsed !== 'object') return empty;
      return {
        customDbs: (parsed.customDbs && typeof parsed.customDbs === 'object') ? parsed.customDbs : {},
        patches: (parsed.patches && typeof parsed.patches === 'object') ? parsed.patches : {},
        queries: (parsed.queries && typeof parsed.queries === 'object') ? parsed.queries : {},
        cardPositions: (parsed.cardPositions && typeof parsed.cardPositions === 'object') ? parsed.cardPositions : {},
        scripts: (parsed.scripts && typeof parsed.scripts === 'object') ? parsed.scripts : {},
        scriptOrder: Array.isArray(parsed.scriptOrder) ? parsed.scriptOrder : [],
        openTabs: Array.isArray(parsed.openTabs) ? parsed.openTabs : [],
        activeScript: typeof parsed.activeScript === 'string' ? parsed.activeScript : '',
        history: Array.isArray(parsed.history) ? parsed.history.slice(-MAX_QUERY_HISTORY) : []
      };
    } catch (_e) {
      return empty;
    }
  }

  let userStore = loadUserStore();
  let querySaveTimer = null;
  Object.keys(userStore.cardPositions || {}).forEach(function (k) {
    cardPositions[k] = Object.assign({}, userStore.cardPositions[k]);
  });

  function saveUserStore() {
    userStore.cardPositions = cardPositions;
    const payload = JSON.stringify(userStore);
    try {
      if (JA.auth && JA.auth.writeScoped) JA.auth.writeScoped(localStorage, USER_DBS_KEY, payload);
      else localStorage.setItem(USER_DBS_KEY, payload);
    } catch (_e) {
      Object.keys(userStore.customDbs).forEach(function (k) {
        const list = userStore.customDbs[k] && userStore.customDbs[k].statements;
        if (Array.isArray(list) && list.length > 100) userStore.customDbs[k].statements = list.slice(-100);
      });
      Object.keys(userStore.patches).forEach(function (k) {
        const list = userStore.patches[k];
        if (Array.isArray(list) && list.length > 100) userStore.patches[k] = list.slice(-100);
      });
      if (Array.isArray(userStore.history) && userStore.history.length > 20) {
        userStore.history = userStore.history.slice(-20);
      }
      try {
        const smaller = JSON.stringify(userStore);
        if (JA.auth && JA.auth.writeScoped) JA.auth.writeScoped(localStorage, USER_DBS_KEY, smaller);
        else localStorage.setItem(USER_DBS_KEY, smaller);
      } catch (_e2) {
        JA.toast('Espace de stockage local saturé : certaines modifications ne seront pas sauvegardées.');
      }
    }
  }

  /* ------------------------------ Icônes SVG ------------------------------- */
  const ICON_KEY =
    '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>' +
    '</svg>';
  const ICON_INSPECT =
    '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<polygon points="6 4 19 12 6 20 6 4"/>' +
    '</svg>';
  const ICON_TABLE =
    '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="9" y1="10" x2="9" y2="20"/>' +
    '</svg>';
  const ICON_DB =
    '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3"/>' +
    '</svg>';
  const ICON_FILE =
    '<svg viewBox="0 0 24 24" width="12.5" height="12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>' +
    '</svg>';
  const ICON_CHEV_R =
    '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 6 15 12 9 18"/></svg>';
  const ICON_CHEV_D =
    '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
  const ICON_COL =
    '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/></svg>';
  const ICON_EYE =
    '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>';
  const ICON_TERM =
    '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>';
  const ICON_PENCIL =
    '<svg viewBox="0 0 24 24" width="11.5" height="11.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  const ICON_TRASH =
    '<svg viewBox="0 0 24 24" width="11.5" height="11.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>';

  /* ------------------------------ Datasets --------------------------------- */
  function isBuiltInDataset(id) {
    return Boolean(window.BDD_DATASETS && window.BDD_DATASETS[id]);
  }

  function getDatasetById(id) {
    const map = window.BDD_DATASETS || {};
    if (map[id]) return map[id];
    const custom = userStore.customDbs && userStore.customDbs[id];
    if (custom) {
      return {
        id: custom.id,
        name: custom.name || custom.id,
        description: 'Base personnelle créée via SQL (sauvegardée dans votre navigateur).',
        defaultQuery: '',
        tables: [],
        setupSql: '',
        isCustom: true
      };
    }
    return null;
  }

  function listAllDatabaseIds() {
    return Object.keys(window.BDD_DATASETS || {}).concat(Object.keys(userStore.customDbs || {}));
  }

  function resolveDbId(rawName) {
    const needle = String(rawName || '').trim().toLowerCase();
    if (!needle) return null;
    const builtIn = window.BDD_DATASETS || {};
    const builtKeys = Object.keys(builtIn);
    for (let i = 0; i < builtKeys.length; i++) {
      if (builtKeys[i].toLowerCase() === needle) return builtKeys[i];
    }
    const customKeys = Object.keys(userStore.customDbs || {});
    for (let i = 0; i < customKeys.length; i++) {
      const k = customKeys[i];
      const c = userStore.customDbs[k];
      if (k.toLowerCase() === needle || (c && String(c.name || '').toLowerCase() === needle)) return k;
    }
    return null;
  }

  function getPatchStatements(dsId) {
    if (userStore.customDbs && userStore.customDbs[dsId]) {
      return Array.isArray(userStore.customDbs[dsId].statements) ? userStore.customDbs[dsId].statements : [];
    }
    return Array.isArray(userStore.patches[dsId]) ? userStore.patches[dsId] : [];
  }

  function recordMutatingStatements(dsId, stmts) {
    const mutating = (stmts || []).filter(function (s) {
      const k = SQL.statementKind(s);
      return k && !SQL.isReadOnlyKind(k);
    });
    if (!mutating.length) return;
    if (userStore.customDbs && userStore.customDbs[dsId]) {
      const list = Array.isArray(userStore.customDbs[dsId].statements) ? userStore.customDbs[dsId].statements : [];
      userStore.customDbs[dsId].statements = list.concat(mutating).slice(-MAX_STATEMENTS_PER_DB);
    } else {
      const list = Array.isArray(userStore.patches[dsId]) ? userStore.patches[dsId] : [];
      userStore.patches[dsId] = list.concat(mutating).slice(-MAX_STATEMENTS_PER_DB);
    }
    saveUserStore();
  }

  function populateDatasetSelect() {
    const sel = JA.$('#main-class-select');
    if (!sel) return;
    const builtIn = window.BDD_DATASETS || {};
    const builtOpts = Object.keys(builtIn).map(function (id) {
      return '<option value="' + esc(id) + '">' + esc(builtIn[id].name) + '</option>';
    }).join('');
    const customIds = Object.keys(userStore.customDbs || {});
    if (customIds.length) {
      const customOpts = customIds.map(function (id) {
        const c = userStore.customDbs[id];
        return '<option value="' + esc(id) + '">' + esc(c.name || id) + '</option>';
      }).join('');
      sel.innerHTML =
        '<optgroup label="Bases du cours">' + builtOpts + '</optgroup>' +
        '<optgroup label="Mes bases">' + customOpts + '</optgroup>';
    } else {
      sel.innerHTML = builtOpts;
    }
    if (getDatasetById(JA.state.dataset)) sel.value = JA.state.dataset;
  }

  /* ------------------------------ Utilitaires ------------------------------- */
  function getDataset() {
    return getDatasetById(JA.state.dataset) || (window.BDD_DATASETS && window.BDD_DATASETS.entreprise) || null;
  }

  function currentTables(ds) {
    if (!ds) return [];
    return liveSchemas[ds.id] || ds.tables || [];
  }

  function currentMeta(ds) {
    if (!ds) return { views: [], triggers: [], routines: [] };
    return liveMeta[ds.id] || { views: [], triggers: [], routines: [] };
  }

  function plural(n, one, many) { return n + ' ' + (n > 1 ? many : one); }
  function editorEl() { return JA.$('#code-editor'); }
  function isMysql() { return engineMode === 'mysql'; }
  function activeEngine() { return isMysql() ? mysql : engine; }
  function splitForEngine(sql) { return SQL.splitStatements(sql, { mysql: isMysql() }); }
  function isBlankSql(sql) { return !SQL.stripComments(sql).trim(); }
  function datasetReq(ds, extra) {
    const base = { dataset: ds.id, setupSql: ds.setupSql };
    if (!extra || (!extra.isolated && extra.patchStatements === undefined)) {
      base.patchStatements = getPatchStatements(ds.id);
    }
    return Object.assign(base, extra);
  }

  function shortType(raw) {
    const t = String(raw || '').trim().toUpperCase();
    if (!t) return 'TEXT';
    return t.replace(/\([^)]*\)/g, '').replace(/^INTEGER$/, 'INT').replace(/^CHARACTER VARYING$/, 'VARCHAR').replace(/\s+UNSIGNED$/, ' U');
  }

  function extractRelations(tables) {
    const rels = [];
    const byLower = new Map();
    tables.forEach(function (t) { byLower.set(t.name.toLowerCase(), t); });
    const seen = new Set();

    tables.forEach(function (tbl) {
      (tbl.columns || []).forEach(function (col) {
        const refList = Array.isArray(col.refs) && col.refs.length
          ? col.refs
          : (col.ref ? [col.ref] : []);
        refList.forEach(function (refStr) {
          const m = String(refStr || '').match(/^(.+?)\((.+?)\)$/);
          if (!m) return;
          const rawTarget = m[1].trim().replace(/^`|`$/g, '').replace(/^"|"$/g, '');
          const rawCol = m[2].trim().replace(/^`|`$/g, '').replace(/^"|"$/g, '');
          const targetTbl = byLower.get(rawTarget.toLowerCase());
          if (!targetTbl) return;
          // Résoudre la casse exacte de la colonne cible
          const matchedCol = (targetTbl.columns || []).find(function (c) {
            return c.name.toLowerCase() === rawCol.toLowerCase();
          });
          const toCol = matchedCol ? matchedCol.name : rawCol;
          const sig = tbl.name.toLowerCase() + '.' + col.name.toLowerCase() + '->' + targetTbl.name.toLowerCase() + '.' + toCol.toLowerCase();
          if (seen.has(sig)) return;
          seen.add(sig);
          rels.push({
            fromTable: tbl.name,
            fromCol: col.name,
            toTable: targetTbl.name,
            toCol: toCol
          });
        });
      });
    });
    return rels;
  }

  /* ----------------------- Gestionnaire de scripts .sql -------------------- */
  function sanitizeScriptName(raw) {
    let s = String(raw || '').trim().replace(/[\\/:"*?<>|]/g, '_');
    if (!s) return '';
    if (!/\.(sql|txt)$/i.test(s)) s += '.sql';
    return s;
  }

  function ensureScriptsInitialized(ds0) {
    if (!userStore.scriptOrder || !userStore.scriptOrder.length) {
      const initialSql = JA.state.sqlQuery && JA.state.sqlQuery.trim()
        ? JA.state.sqlQuery
        : ((userStore.queries && userStore.queries[ds0.id]) || ((ds0.id === 'scratch' || ds0.isCustom) ? '' : ds0.defaultQuery));
      userStore.scripts = {
        'requete.sql': String(initialSql || '')
      };
      userStore.scriptOrder = ['requete.sql'];
      userStore.openTabs = ['requete.sql'];
      userStore.activeScript = 'requete.sql';
      saveUserStore();
    }
    userStore.scriptOrder = userStore.scriptOrder.filter(function (n) { return typeof userStore.scripts[n] === 'string'; });
    if (!userStore.scriptOrder.length) {
      userStore.scripts['requete.sql'] = ds0 ? (ds0.defaultQuery || '') : '';
      userStore.scriptOrder = ['requete.sql'];
    }
    userStore.openTabs = (userStore.openTabs || []).filter(function (n) { return userStore.scriptOrder.indexOf(n) !== -1; });
    if (!userStore.openTabs.length) userStore.openTabs = [userStore.scriptOrder[0]];
    if (userStore.scriptOrder.indexOf(userStore.activeScript) === -1) {
      userStore.activeScript = userStore.openTabs[0];
    }
  }

  function syncActiveScriptToStore() {
    if (userStore.activeScript) {
      userStore.scripts[userStore.activeScript] = getEditorValue();
    }
  }

  function openScript(name) {
    if (typeof userStore.scripts[name] !== 'string') return;
    syncActiveScriptToStore();
    userStore.activeScript = name;
    if (userStore.openTabs.indexOf(name) === -1) userStore.openTabs.push(name);
    setEditorValue(userStore.scripts[name], { skipStoreSync: true });
    renderEditorTabs();
    renderScriptTree();
    saveUserStore();
    if (sqlEditor) sqlEditor.focus();
  }

  function createNewScript(nameRaw, content) {
    let name = sanitizeScriptName(nameRaw);
    if (!name) {
      let idx = userStore.scriptOrder.length + 1;
      while (userStore.scripts['script_' + idx + '.sql'] !== undefined) idx++;
      name = 'script_' + idx + '.sql';
    }
    if (userStore.scripts[name] !== undefined) {
      openScript(name);
      JA.toast('Le script « ' + name + ' » existe déjà.');
      return name;
    }
    syncActiveScriptToStore();
    userStore.scripts[name] = content != null ? String(content) : '-- ' + name + '\n';
    userStore.scriptOrder.push(name);
    userStore.openTabs.push(name);
    userStore.activeScript = name;
    setEditorValue(userStore.scripts[name], { skipStoreSync: true });
    renderEditorTabs();
    renderScriptTree();
    saveUserStore();
    if (sqlEditor) sqlEditor.focus();
    JA.toast('Script créé : ' + name, 1500);
    return name;
  }

  function renameScript(oldName, newRaw) {
    const newName = sanitizeScriptName(newRaw);
    if (!newName || newName === oldName) return;
    if (userStore.scripts[newName] !== undefined) {
      JA.toast('Un script porte déjà le nom « ' + newName + ' ».');
      return;
    }
    syncActiveScriptToStore();
    userStore.scripts[newName] = userStore.scripts[oldName];
    delete userStore.scripts[oldName];
    userStore.scriptOrder = userStore.scriptOrder.map(function (n) { return n === oldName ? newName : n; });
    userStore.openTabs = userStore.openTabs.map(function (n) { return n === oldName ? newName : n; });
    if (userStore.activeScript === oldName) userStore.activeScript = newName;
    renderEditorTabs();
    renderScriptTree();
    saveUserStore();
    JA.toast('Script renommé en ' + newName, 1400);
  }

  function closeScriptTab(name) {
    if (userStore.openTabs.length <= 1) return;
    syncActiveScriptToStore();
    const idx = userStore.openTabs.indexOf(name);
    userStore.openTabs = userStore.openTabs.filter(function (n) { return n !== name; });
    if (userStore.activeScript === name) {
      const next = userStore.openTabs[Math.max(0, idx - 1)] || userStore.openTabs[0];
      userStore.activeScript = next;
      setEditorValue(userStore.scripts[next] || '', { skipStoreSync: true });
    }
    renderEditorTabs();
    renderScriptTree();
    saveUserStore();
  }

  function deleteScript(name) {
    if (userStore.scriptOrder.length <= 1) {
      JA.toast('Le studio doit conserver au moins un script SQL.');
      return;
    }
    if (!window.confirm('Supprimer le script « ' + name + ' » ?')) return;
    syncActiveScriptToStore();
    delete userStore.scripts[name];
    userStore.scriptOrder = userStore.scriptOrder.filter(function (n) { return n !== name; });
    userStore.openTabs = userStore.openTabs.filter(function (n) { return n !== name; });
    if (!userStore.openTabs.length) userStore.openTabs = [userStore.scriptOrder[0]];
    if (userStore.activeScript === name) {
      userStore.activeScript = userStore.openTabs[0];
      setEditorValue(userStore.scripts[userStore.activeScript] || '', { skipStoreSync: true });
    }
    renderEditorTabs();
    renderScriptTree();
    saveUserStore();
    JA.toast('Script supprimé : ' + name, 1400);
  }

  function renderEditorTabs() {
    const host = JA.$('#sql-editor-tabs');
    if (!host) return;
    const canClose = userStore.openTabs.length > 1;
    host.innerHTML = userStore.openTabs.map(function (name) {
      const active = name === userStore.activeScript;
      return '<button type="button" class="file-tab' + (active ? ' is-active' : '') + '" role="tab" aria-selected="' + active + '" data-script-tab="' + esc(name) + '" title="' + esc(name) + ' (double-clic pour renommer)">' +
        '<span class="tab-icon">' + ICON_FILE + '</span>' +
        '<span>' + esc(name) + '</span>' +
        (canClose ? '<span class="tab-close" data-close-tab="' + esc(name) + '" title="Fermer l’onglet" aria-label="Fermer ' + esc(name) + '">×</span>' : '') +
      '</button>';
    }).join('');
  }

  function renderScriptTree() {
    const host = JA.$('#script-tree');
    if (!host) return;
    host.innerHTML = userStore.scriptOrder.map(function (name) {
      const active = name === userStore.activeScript;
      return '<div class="sql-tree-row' + (active ? ' is-active' : '') + '" role="treeitem" aria-selected="' + active + '" data-open-script="' + esc(name) + '">' +
        '<span class="sql-tree-ico">' + ICON_FILE + '</span>' +
        '<span class="sql-tree-name" title="' + esc(name) + '">' + esc(name) + '</span>' +
        '<span class="sql-tree-actions">' +
          '<button type="button" class="sql-tree-act" data-run-script="' + esc(name) + '" title="Exécuter ce script">' + ICON_INSPECT + '</button>' +
          '<button type="button" class="sql-tree-act" data-rename-script="' + esc(name) + '" title="Renommer">' + ICON_PENCIL + '</button>' +
          (userStore.scriptOrder.length > 1 ? '<button type="button" class="sql-tree-act is-danger" data-delete-script="' + esc(name) + '" title="Supprimer">' + ICON_TRASH + '</button>' : '') +
        '</span>' +
      '</div>';
    }).join('');
  }

  /* ----------------------- Explorateur de bases de données ----------------- */
  function renderDatabaseTree() {
    const host = JA.$('#db-tree');
    const pill = JA.$('#sql-exp-engine-pill');
    if (pill) {
      pill.textContent = isMysql() ? 'MySQL' : 'SQLite';
      pill.classList.toggle('is-mysql', isMysql());
    }
    if (!host) return;

    const activeId = JA.state.dataset;
    const allIds = listAllDatabaseIds();
    const counts = tableCounts[activeId] || {};
    const activeTables = currentTables(getDataset());
    const meta = currentMeta(getDataset());

    const html = allIds.map(function (id) {
      const ds = getDatasetById(id);
      if (!ds) return '';
      const isAct = id === activeId;
      const open = isAct ? (expandedDbNodes[id] !== false) : Boolean(expandedDbNodes[id]);
      let nodeHtml =
        '<div class="sql-tree-row' + (isAct ? ' is-active' : '') + '" role="treeitem" aria-expanded="' + open + '" data-db-id="' + esc(id) + '">' +
          '<span class="sql-tree-caret" data-toggle-db="' + esc(id) + '">' + (open ? ICON_CHEV_D : ICON_CHEV_R) + '</span>' +
          '<span class="sql-tree-ico">' + ICON_DB + '</span>' +
          '<span class="sql-tree-name" title="' + esc(ds.name) + '">' + esc(id) + '</span>' +
          (isAct ? '<span class="sql-tree-badge is-active-db">active</span>' : '') +
          (ds.isCustom
            ? '<span class="sql-tree-actions"><button type="button" class="sql-tree-act is-danger" data-drop-db="' + esc(id) + '" title="Supprimer la base ' + esc(id) + '">' + ICON_TRASH + '</button></span>'
            : '') +
        '</div>';

      if (open && isAct) {
        let inner = '';
        if (schemaLoading) {
          inner = '<div class="sql-tree-empty">Introspection en cours…</div>';
        } else if (!activeTables.length && !(meta.views && meta.views.length)) {
          inner = '<div class="sql-tree-empty">Base vide (CREATE TABLE…)</div>';
        } else {
          if (activeTables.length) {
            inner += '<div class="sql-tree-group-label">Tables (' + activeTables.length + ')</div>';
            activeTables.forEach(function (t) {
              const tKey = id + '::' + t.name;
              const tOpen = Boolean(expandedTblNodes[tKey]);
              const n = counts[t.name];
              inner +=
                '<div class="sql-tree-row" role="treeitem" aria-expanded="' + tOpen + '" data-tree-table="' + esc(t.name) + '">' +
                  '<span class="sql-tree-caret" data-toggle-table="' + esc(tKey) + '">' + (tOpen ? ICON_CHEV_D : ICON_CHEV_R) + '</span>' +
                  '<span class="sql-tree-ico">' + ICON_TABLE + '</span>' +
                  '<span class="sql-tree-name" title="' + esc(t.name) + ' (double-clic pour insérer)">' + esc(t.name) + '</span>' +
                  (n != null ? '<span class="sql-tree-meta is-hide-on-hover">' + n + '</span>' : '') +
                  '<span class="sql-tree-actions">' +
                    '<button type="button" class="sql-tree-act" data-tree-preview="' + esc(t.name) + '" title="Aperçu des données">' + ICON_EYE + '</button>' +
                    '<button type="button" class="sql-tree-act" data-tree-desc="' + esc(t.name) + '" title="Décrire dans le terminal (\\d)">' + ICON_TERM + '</button>' +
                  '</span>' +
                '</div>';
              if (tOpen) {
                inner += '<div class="sql-tree-children">' + (t.columns || []).map(function (c) {
                  let ico = '<span class="sql-tree-ico">' + ICON_COL + '</span>';
                  if (c.key === 'PK' || c.key === 'PK/FK') ico = '<span class="sql-tree-ico is-pk" title="' + esc(c.key) + '">' + ICON_KEY + '</span>';
                  else if (c.key === 'FK') ico = '<span class="sql-tree-ico is-fk" title="FK → ' + esc(c.ref || '') + '">' + ICON_KEY + '</span>';
                  const tip = c.name + ' : ' + (c.type || 'TEXT') + (c.notNull ? ' NOT NULL' : '') + (c.ref ? ' → ' + c.ref : '');
                  return '<div class="sql-tree-row" data-insert-ident="' + esc(c.name) + '" title="' + esc(tip) + '">' +
                    ico +
                    '<span class="sql-tree-name">' + esc(c.name) + '</span>' +
                    '<span class="sql-tree-meta">' + esc(shortType(c.type)) + '</span>' +
                  '</div>';
                }).join('') + '</div>';
              }
            });
          }

          if (meta.views && meta.views.length) {
            inner += '<div class="sql-tree-group-label">Vues (' + meta.views.length + ')</div>';
            meta.views.forEach(function (v) {
              inner +=
                '<div class="sql-tree-row" data-tree-preview="' + esc(v.name) + '" title="Cliquer pour interroger la vue ' + esc(v.name) + '">' +
                  '<span class="sql-tree-ico is-view">' + ICON_EYE + '</span>' +
                  '<span class="sql-tree-name">' + esc(v.name) + '</span>' +
                  '<span class="sql-tree-meta">VIEW</span>' +
                '</div>';
            });
          }

          if (meta.triggers && meta.triggers.length) {
            inner += '<div class="sql-tree-group-label">Triggers (' + meta.triggers.length + ')</div>';
            meta.triggers.forEach(function (tr) {
              inner +=
                '<div class="sql-tree-row" data-insert-ident="' + esc(tr.name) + '" title="' + esc((tr.timing ? tr.timing + ' ' : '') + (tr.event || '') + ' ON ' + (tr.table || '')) + '">' +
                  '<span class="sql-tree-ico">' + ICON_COL + '</span>' +
                  '<span class="sql-tree-name">' + esc(tr.name) + '</span>' +
                  '<span class="sql-tree-meta">' + esc(tr.table || 'TRG') + '</span>' +
                '</div>';
            });
          }

          if (meta.routines && meta.routines.length) {
            inner += '<div class="sql-tree-group-label">Routines (' + meta.routines.length + ')</div>';
            meta.routines.forEach(function (rt) {
              inner +=
                '<div class="sql-tree-row" data-insert-ident="' + esc(rt.name) + '">' +
                  '<span class="sql-tree-ico">' + ICON_COL + '</span>' +
                  '<span class="sql-tree-name">' + esc(rt.name) + '</span>' +
                  '<span class="sql-tree-meta">' + esc(rt.type === 'PROCEDURE' ? 'PROC' : 'FUNC') + '</span>' +
                '</div>';
            });
          }
        }
        nodeHtml += '<div class="sql-tree-children" role="group">' + inner + '</div>';
      } else if (open && !isAct) {
        nodeHtml += '<div class="sql-tree-children"><div class="sql-tree-empty">Cliquez sur « ' + esc(id) + ' » pour activer (USE)</div></div>';
      }
      return nodeHtml;
    }).join('');

    host.innerHTML = html;
  }

  /* ----------------------- Formulaire inline Explorer ---------------------- */
  function openInlineForm(mode, target, initialValue, placeholder, prefixText) {
    const form = JA.$('#tree-inline-form');
    const prefix = JA.$('#tree-inline-prefix');
    const input = JA.$('#tree-inline-input');
    if (!form || !input) return;
    if (!JA.state.explorerOpen) setExplorerOpen(true);
    inlineFormState = { mode: mode, target: target || '' };
    if (prefix) {
      prefix.textContent = prefixText || '';
      prefix.hidden = !prefixText;
    }
    input.placeholder = placeholder || 'Nom…';
    input.value = initialValue || '';
    form.hidden = false;
    input.focus();
    const dot = input.value.lastIndexOf('.');
    if (dot > 0 && mode === 'rename-script') input.setSelectionRange(0, dot);
    else input.select();
  }

  function closeInlineForm() {
    const form = JA.$('#tree-inline-form');
    const input = JA.$('#tree-inline-input');
    if (form) form.hidden = true;
    if (input) input.value = '';
    inlineFormState = null;
  }

  async function submitInlineForm(e) {
    e.preventDefault();
    const input = JA.$('#tree-inline-input');
    if (!inlineFormState || !input) return;
    const val = input.value.trim();
    const state = inlineFormState;
    closeInlineForm();
    if (!val) return;

    if (state.mode === 'new-db') {
      const res = await execSql('CREATE DATABASE ' + val + ';\nUSE ' + val + ';', { source: 'explorer', keepTab: true });
      if (res && !res.ok && res.error) JA.toast(res.error.message, 3500);
      else JA.toast('Base « ' + val + ' » créée et activée.', 2000);
    } else if (state.mode === 'new-script') {
      createNewScript(val, '-- ' + sanitizeScriptName(val) + '\n');
    } else if (state.mode === 'rename-script') {
      renameScript(state.target, val);
    }
  }

  /* ------------------------------ Explorer Toggle & Resize ----------------- */
  function applyExplorerLayout() {
    const exp = JA.$('#project-explorer');
    const res = JA.$('#explorer-resizer');
    const btn = JA.$('#btn-explorer-toggle');
    const open = Boolean(JA.state.explorerOpen);
    if (exp) {
      exp.classList.toggle('is-collapsed', !open);
      if (open && JA.state.explorerWidth) exp.style.width = JA.state.explorerWidth + 'px';
    }
    if (res) res.hidden = !open;
    if (btn) {
      btn.setAttribute('aria-pressed', String(open));
      btn.classList.toggle('active', open);
    }
    setTimeout(function () {
      if (sqlEditor && sqlEditor.layout) sqlEditor.layout();
      if (JA.state.labTab === 'schema') drawErConnectors();
    }, 30);
  }

  function setExplorerOpen(open) {
    JA.state.explorerOpen = Boolean(open);
    applyExplorerLayout();
    JA.saveSoon();
  }

  JA.toggleExplorer = function () {
    setExplorerOpen(!JA.state.explorerOpen);
  };

  function initExplorerResizer() {
    const resizer = JA.$('#explorer-resizer');
    const exp = JA.$('#project-explorer');
    if (!resizer || !exp) return;
    let drag = null;
    resizer.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      drag = { startX: e.clientX, startW: exp.getBoundingClientRect().width };
      try { resizer.setPointerCapture(e.pointerId); } catch (_e) { /* ignore */ }
      resizer.classList.add('is-dragging');
      document.body.classList.add('is-resizing');
    });
    resizer.addEventListener('dblclick', function () {
      JA.state.explorerWidth = 215;
      exp.style.width = '215px';
      JA.saveState();
      if (sqlEditor) sqlEditor.layout();
    });
    window.addEventListener('pointermove', function (e) {
      if (!drag) return;
      const w = Math.round(JA.clamp(drag.startW + (e.clientX - drag.startX), 176, 360));
      JA.state.explorerWidth = w;
      exp.style.width = w + 'px';
      if (sqlEditor) sqlEditor.layout();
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

  /* ------------------------------ Éditeur SQL (Monaco) --------------------- */
  function getEditorValue() {
    return sqlEditor ? sqlEditor.getValue() : (editorEl() ? editorEl().value : '');
  }

  function setEditorValue(sql, opts) {
    opts = opts || {};
    const val = String(sql || '');
    JA.state.sqlQuery = val;
    if (!opts.skipStoreSync && userStore.activeScript) {
      userStore.scripts[userStore.activeScript] = val;
    }
    if (sqlEditor) sqlEditor.setValue(val);
    else if (editorEl()) editorEl().value = val;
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

  JA.formatSqlEditor = function () {
    const raw = getEditorValue();
    if (!raw.trim()) return;
    if (JA.track) JA.track('sql.formatter', 'format');
    const formatted = SQL.formatSql(raw);
    setEditorValue(formatted);
    saveUserStore();
    JA.toast('SQL formaté.', 1200);
  };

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
    if (isMysql()) { sqlEditor.setDiagnostics([]); return; }
    const ds = getDataset();
    if (!ds) return;
    const fullSql = getEditorValue();
    const stmts = SQL.splitStatements(fullSql);
    if (!stmts.length) { sqlEditor.setDiagnostics([]); return; }

    const hasDdl = stmts.some(function (s) {
      return /^(CREATE|ALTER|DROP|USE)$/i.test(SQL.statementKind(s)) || Boolean(SQL.parseDbCommand && SQL.parseDbCommand(s));
    });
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
    const sortable = Boolean(opts.sortable);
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
    columns.forEach(function (c, ci) {
      const cls = [];
      if (numeric[ci]) cls.push('is-num');
      if (sortable) cls.push('is-sortable');
      let ind = '';
      if (sortable && resultsSort.col === ci && resultsSort.dir !== 0) {
        ind = '<span class="sqlwb-sort-ind">' + (resultsSort.dir > 0 ? '▲' : '▼') + '</span>';
      }
      html += '<th' + (cls.length ? ' class="' + cls.join(' ') + '"' : '') + (sortable ? ' data-sort-col="' + ci + '"' : '') + '>' + esc(c) + ind + '</th>';
    });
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

  function toCsv(set) {
    function cell(v) {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
    return [set.columns.map(cell).join(',')].concat(set.rows.map(function (r) {
      return r.map(cell).join(',');
    })).join('\n');
  }

  /* ------------------------------ Messages d'erreur ----------------------------- */
  function hintFor(message, ds) {
    const msg = String(message || '');
    let m;
    if (isMysql()) {
      if (/no database selected|unknown database/i.test(msg)) {
        return 'Aucune base sélectionnée ou base supprimée : exécutez USE entreprise; ou cliquez sur Réinitialiser.';
      }
      if (/cannot add foreign key constraint|failed to open the referenced table/i.test(msg)) {
        return 'Clé étrangère MySQL : vérifiez que la table parente existe déjà et que les types/index des colonnes correspondent exactement.';
      }
      return '';
    }
    if (/no such function: version\b/i.test(msg)) return 'VERSION() est propre à MySQL / MariaDB. Choisissez le moteur MySQL dans la barre, ou essayez SELECT sqlite_version();';
    if (/near "(FUNCTION|PROCEDURE|CALL|DECLARE)": syntax error/i.test(msg)) {
      return 'Les fonctions et procédures stockées (MySQL / MariaDB) ne sont pas exécutables avec SQLite : choisissez le moteur MySQL dans la barre.';
    }
    if ((m = msg.match(/no such table: (\S+)/i))) {
      const names = currentTables(ds).map(function (t) { return t.name; }).join(', ');
      return 'La table « ' + m[1] + ' » n’existe pas dans la base « ' + (ds ? ds.id : '') + ' ».' + (names ? ' Tables disponibles : ' + names + '.' : ' Créez-la avec CREATE TABLE.');
    }
    if ((m = msg.match(/no such column: (\S+)/i))) return 'Colonne « ' + m[1] + ' » introuvable. Utilisez Ctrl+Espace ou consultez l’Explorateur / Schéma ER.';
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
  function setConsoleCollapsed(collapsed) {
    JA.state.consoleCollapsed = Boolean(collapsed);
    const view = JA.$('#console-view');
    const resizer = JA.$('#console-resizer');
    if (view) {
      view.classList.toggle('is-collapsed', JA.state.consoleCollapsed);
      view.style.height = JA.state.consoleCollapsed ? '' : ((JA.state.consoleHeight || 280) + 'px');
    }
    if (resizer) resizer.hidden = JA.state.consoleCollapsed;
    setTimeout(function () { if (sqlEditor) sqlEditor.layout(); }, 30);
    JA.saveSoon();
  }

  function switchLabTab(tabId) {
    const hasCheck = Boolean(exercise);
    if (tabId === 'check' && !hasCheck) tabId = 'terminal';
    if (JA.state.consoleCollapsed) setConsoleCollapsed(false);
    JA.state.labTab = tabId;
    JA.$$('[data-lab-tab]').forEach(function (btn) {
      const on = btn.dataset.labTab === tabId;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    const panels = {
      terminal: '#sqlwb-terminal',
      results: '#output-area',
      schema: '#sqlwb-schema',
      history: '#sqlwb-history',
      check: '#sqlwb-check'
    };
    Object.keys(panels).forEach(function (k) {
      const el = JA.$(panels[k]);
      if (el) el.hidden = k !== tabId;
    });

    const termTools = JA.$('#term-tools');
    if (termTools) termTools.hidden = tabId !== 'terminal';
    const resTools = JA.$('#results-tools');
    if (resTools) resTools.hidden = tabId !== 'results';
    const erTools = JA.$('#er-tools');
    if (erTools) erTools.hidden = tabId !== 'schema';
    const histTools = JA.$('#history-tools');
    if (histTools) histTools.hidden = tabId !== 'history';
    const timing = JA.$('#console-timing');
    if (timing) timing.hidden = tabId !== 'results';

    if (tabId !== 'schema' && erExpanded) setErExpanded(false);
    if (tabId === 'schema') {
      const dot = JA.$('#schema-change-dot');
      if (dot) dot.hidden = true;
      const ds = getDataset();
      const needsFit = ds ? !erFitted[ds.id] : true;
      renderErCanvas(needsFit);
      if (JA.track) JA.track('sql.er_canvas', 'open', { meta: isMysql() ? 'mysql' : 'sqlite' });
    }
    if (tabId === 'history') renderHistoryPanel();
    if (tabId === 'check') renderCheckPanel();
    if (tabId === 'terminal' && sqlTerminal) {
      sqlTerminal.updatePrompt();
    }
    JA.saveSoon();
  }

  function toggleTerminal() {
    if (JA.state.workspaceMode === 'course' && JA.setWorkspaceMode) {
      JA.setWorkspaceMode('split');
    }
    const isTerminalOpen = !JA.state.consoleCollapsed && JA.state.labTab === 'terminal';
    if (isTerminalOpen) {
      setConsoleCollapsed(true);
      if (sqlEditor && sqlEditor.focus) sqlEditor.focus();
    } else {
      switchLabTab('terminal');
      if (sqlTerminal && sqlTerminal.focus) sqlTerminal.focus();
      else {
        const inp = JA.$('#term-input');
        if (inp) inp.focus();
      }
    }
  }
  JA.toggleTerminal = toggleTerminal;

  /* ---------------------- Schéma ER Interactif (Corrigé & Live) ------------- */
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
    if (canvas.clientWidth < 40 || canvas.clientHeight < 40) return;
    const cards = JA.$$('.er-card', stage);
    if (!cards.length) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    cards.forEach(function (c) {
      const x = parseFloat(c.style.left) || 0;
      const y = parseFloat(c.style.top) || 0;
      const w = c.offsetWidth || 236;
      const h = c.offsetHeight || 120;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x + w > maxX) maxX = x + w;
      if (y + h > maxY) maxY = y + h;
    });
    const pad = 36;
    const contentW = Math.max(200, (maxX - minX) + pad * 2);
    const contentH = Math.max(160, (maxY - minY) + pad * 2);
    const viewW = canvas.clientWidth;
    const viewH = canvas.clientHeight;
    const z = JA.clamp(Math.min(viewW / contentW, viewH / contentH, 1), 0.32, 1.15);
    erView.zoom = z;
    erView.x = (viewW - contentW * z) / 2 - (minX - pad) * z;
    erView.y = (viewH - contentH * z) / 2 - (minY - pad) * z;
    const ds = getDataset();
    if (ds) erFitted[ds.id] = true;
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

  function estCardHeight(t) {
    return 44 + ((t.columns || []).length * 24) + 16;
  }

  function defaultLayout(tables) {
    const pos = {};
    if (!tables.length) return pos;

    const groups = new Map();
    tables.forEach(function (t) {
      const sc = splitSchemaName(t.name).schema || '_default';
      if (!groups.has(sc)) groups.set(sc, []);
      groups.get(sc).push(t);
    });

    if (groups.size > 1) {
      const colW = 268;
      const clusterPad = 24;
      const clusterGap = 36;
      const clusterCols = groups.size >= 4 ? 2 : groups.size;
      const colBottom = [];
      for (let c = 0; c < clusterCols; c++) colBottom.push(24);

      Array.from(groups.entries()).forEach(function (entry) {
        const list = entry[1];
        const innerCols = list.length >= 4 ? 2 : 1;
        let bestCol = 0;
        for (let c = 1; c < clusterCols; c++) {
          if (colBottom[c] < colBottom[bestCol]) bestCol = c;
        }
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
          innerY[bi] += estCardHeight(t) + 12;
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
        ly += estCardHeight(t) + 14;
      });
      let ry = 24;
      rightTables.forEach(function (t) {
        pos[t.name] = { x: 318, y: ry };
        ry += estCardHeight(t) + 14;
      });
      return pos;
    }

    const numCols = tables.length >= 13 ? 4 : 3;
    const colY = [];
    for (let c = 0; c < numCols; c++) colY.push(24);
    const colW = 284;
    tables.forEach(function (t) {
      let best = 0;
      for (let c = 1; c < numCols; c++) {
        if (colY[c] < colY[best]) best = c;
      }
      pos[t.name] = { x: 24 + best * colW, y: colY[best] };
      colY[best] += estCardHeight(t) + 16;
    });
    return pos;
  }

  function boxesOverlap(a, b) {
    return !(a.x + a.w + 18 <= b.x || b.x + b.w + 18 <= a.x || a.y + a.h + 14 <= b.y || b.y + b.h + 14 <= a.y);
  }

  /** Placement sans chevauchement pour les tables nouvellement créées. */
  function ensurePositions(ds, tables) {
    const existing = cardPositions[ds.id];
    const hasSaved = existing && Object.keys(existing).length > 0;
    if (!hasSaved) {
      cardPositions[ds.id] = defaultLayout(tables);
      return cardPositions[ds.id];
    }
    const map = cardPositions[ds.id];
    const fallback = defaultLayout(tables);
    const placed = [];
    tables.forEach(function (t) {
      if (map[t.name]) {
        placed.push({ x: map[t.name].x, y: map[t.name].y, w: 236, h: estCardHeight(t) });
      }
    });

    tables.forEach(function (t) {
      if (map[t.name]) return;
      const h = estCardHeight(t);
      let cand = fallback[t.name] ? { x: fallback[t.name].x, y: fallback[t.name].y, w: 236, h: h } : { x: 24, y: 24, w: 236, h: h };
      let tries = 0;
      while (placed.some(function (b) { return boxesOverlap(cand, b); }) && tries < 40) {
        tries++;
        const col = tries % 4;
        const row = Math.floor(tries / 4);
        cand = { x: 24 + col * 284, y: 24 + row * 190, w: 236, h: h };
      }
      map[t.name] = { x: cand.x, y: cand.y };
      placed.push(cand);
    });
    return map;
  }

  function findColRow(cardEl, colName) {
    const target = String(colName || '').toLowerCase();
    const rows = cardEl.querySelectorAll('[data-col]');
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i].dataset.col || '').toLowerCase() === target) return rows[i];
    }
    return null;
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
    let minX = 0, minY = 0, maxX = 640, maxY = 320;

    JA.$$('.er-card', stage).forEach(function (card) {
      const name = card.dataset.table;
      const x = parseFloat(card.style.left) || 0;
      const y = parseFloat(card.style.top) || 0;
      const w = card.offsetWidth || 236;
      const h = card.offsetHeight || 120;
      cards[name] = { el: card, x: x, y: y, w: w, h: h };
      if (x - 80 < minX) minX = x - 80;
      if (y - 80 < minY) minY = y - 80;
      if (x + w + 100 > maxX) maxX = x + w + 100;
      if (y + h + 100 > maxY) maxY = y + h + 100;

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

    const svgW = Math.max(300, Math.round(maxX - minX));
    const svgH = Math.max(200, Math.round(maxY - minY));
    stage.style.width = Math.round(Math.max(640, maxX)) + 'px';
    stage.style.height = Math.round(Math.max(320, maxY)) + 'px';
    svg.style.left = Math.round(minX) + 'px';
    svg.style.top = Math.round(minY) + 'px';
    svg.setAttribute('width', String(svgW));
    svg.setAttribute('height', String(svgH));
    svg.setAttribute('viewBox', Math.round(minX) + ' ' + Math.round(minY) + ' ' + svgW + ' ' + svgH);

    function rowCenterY(cardInfo, colName) {
      const row = findColRow(cardInfo.el, colName);
      if (row && row.offsetHeight > 0) return cardInfo.y + row.offsetTop + row.offsetHeight / 2;
      return cardInfo.y + 44;
    }

    // Compter les relations multiples entre une même paire pour décaler proprement les couloirs
    const pairCounts = new Map();
    let pathsHtml = '';
    rels.forEach(function (r, idx) {
      const parent = cards[r.toTable];
      const child = cards[r.fromTable];
      if (!parent || !child) return;

      const pairKey = [r.fromTable, r.toTable].sort().join('::');
      const pairIdx = pairCounts.get(pairKey) || 0;
      pairCounts.set(pairKey, pairIdx + 1);

      const py = rowCenterY(parent, r.toCol);
      const cy = rowCenterY(child, r.fromCol);
      const isSelf = r.fromTable === r.toTable;
      const parentCenter = parent.x + parent.w / 2;
      const childCenter = child.x + child.w / 2;
      let x1, x2, dir1, dir2, d;

      if (isSelf) {
        const outX = parent.x + parent.w + 26 + pairIdx * 14;
        x1 = parent.x + parent.w;
        x2 = child.x + child.w;
        dir1 = 1;
        dir2 = 1;
        const rCorner = 7;
        const sy = cy >= py ? 1 : -1;
        if (Math.abs(cy - py) < 14) {
          d = 'M ' + x1 + ' ' + py + ' L ' + outX + ' ' + py + ' L ' + outX + ' ' + (cy + 14) + ' L ' + x2 + ' ' + (cy + 14);
        } else {
          d = 'M ' + x1 + ' ' + py +
            ' L ' + (outX - rCorner) + ' ' + py +
            ' Q ' + outX + ' ' + py + ' ' + outX + ' ' + (py + sy * rCorner) +
            ' L ' + outX + ' ' + (cy - sy * rCorner) +
            ' Q ' + outX + ' ' + cy + ' ' + (outX - rCorner) + ' ' + cy +
            ' L ' + x2 + ' ' + cy;
        }
      } else {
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

        const laneOffset = ((pairIdx % 5) - Math.floor(Math.min(pairIdx, 4) / 2)) * 12 + ((idx % 3) - 1) * 5;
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
          const outX = Math.max(parent.x + parent.w, child.x + child.w) + 22 + (idx % 6) * 10;
          x1 = parent.x + parent.w;
          x2 = child.x + child.w;
          dir1 = 1;
          dir2 = 1;
          d = 'M ' + x1 + ' ' + py + ' L ' + outX + ' ' + py + ' L ' + outX + ' ' + cy + ' L ' + x2 + ' ' + cy;
        }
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

    if (schemaLoading) {
      panel.innerHTML =
        '<div class="er-canvas is-empty">' +
          '<div class="er-empty-card">' +
            '<div class="er-empty-ico">' + ICON_DB + '</div>' +
            '<strong>Introspection ' + (isMysql() ? 'MySQL' : 'SQLite') + ' en cours…</strong>' +
            '<p>Lecture des tables, colonnes et contraintes de clés étrangères de « ' + esc(ds.id) + ' ».</p>' +
          '</div>' +
        '</div>';
      return;
    }

    const all = currentTables(ds);
    if (!all.length) {
      activeSchemaFilter = 'all';
      panel.innerHTML =
        '<div class="er-canvas is-empty">' +
          '<div class="er-empty-card">' +
            '<div class="er-empty-ico">' + ICON_TABLE + '</div>' +
            '<strong>' + (ds.isCustom ? ('Base « ' + esc(ds.name) + ' » vide') : 'Base vierge prête') + '</strong>' +
            '<p>Exécutez <code>CREATE TABLE</code> dans l’éditeur ou le Terminal SQL pour voir le schéma ER se dessiner en direct.</p>' +
            (ds.defaultQuery ? '<button type="button" class="sqlwb-btn sqlwb-btn-sm" data-load-scratch-demo>Insérer un exemple CREATE TABLE</button>' : '') +
          '</div>' +
        '</div>';
      return;
    }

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
    const relsCount = extractRelations(tables).length;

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
        let fkTag = '';
        if (c.key === 'PK') {
          iconHtml = '<span class="er-col-ico is-pk" title="Clé primaire (PK)">' + ICON_KEY + '</span>';
        } else if (c.key === 'PK/FK') {
          iconHtml = '<span class="er-col-ico is-pkfk" title="Clé primaire & étrangère → ' + esc(c.ref || '') + '">' + ICON_KEY + '</span>';
          fkTag = '<span class="er-col-tag is-fk">FK</span>';
        } else if (c.key === 'FK') {
          iconHtml = '<span class="er-col-ico is-fk" title="' + esc(c.ref ? 'Clé étrangère → ' + c.ref : 'Clé étrangère (FK)') + '">' + ICON_KEY + '</span>';
        }
        const tipParts = [c.name + ' : ' + (c.type || 'TEXT')];
        if (c.notNull) tipParts.push('NOT NULL');
        if (c.unique) tipParts.push('UNIQUE');
        if (c.autoIncrement) tipParts.push('AUTO_INCREMENT');
        if (c.ref) tipParts.push('→ ' + c.ref);
        return '<div class="er-row" data-col="' + esc(c.name) + '" data-insert-col="' + esc(c.name) + '" title="' + esc(tipParts.join(' · ') + ' (cliquer pour insérer)') + '">' +
          iconHtml +
          '<span class="er-col-name">' + esc(c.name) + '</span>' +
          fkTag +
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
        '<div class="er-hud-bar">' +
          '<span class="er-zoom-hud" id="er-zoom-hud">100%</span>' +
          '<span class="er-zoom-hud">' + esc(plural(tables.length, 'table', 'tables') + ' · ' + plural(relsCount, 'relation FK', 'relations FK')) + '</span>' +
        '</div>' +
      '</div>';

    requestAnimationFrame(function () {
      drawErConnectors();
      if (shouldFit) fitErView();
      else applyErTransform();
    });
  }

  /* --------------------------- Onglet Résultats ----------------------------- */
  function renderEmpty() {
    const out = JA.$('#output-area');
    if (out) out.innerHTML = '<div class="output-empty">Écrivez une requête puis exécutez-la (<kbd>Ctrl</kbd>+<kbd>Entrée</kbd> ou <kbd>Shift</kbd>+<kbd>Entrée</kbd>), ou utilisez directement le <strong>Terminal</strong>.</div>';
    const timing = JA.$('#console-timing');
    if (timing) timing.textContent = '';
    JA.runtime.lastOutputText = '';
    lastRun = null;
    resultsFilter = '';
    resultsSort = { col: -1, dir: 0 };
    const filterEl = JA.$('#results-filter');
    if (filterEl) filterEl.value = '';
  }
  JA.renderOutputPlaceholder = renderEmpty;

  function activeResultSet() {
    if (!lastRun || !lastRun.ok) return null;
    const rowsets = (lastRun.results || []).filter(function (r) { return r.type === 'rows'; });
    if (!rowsets.length) return null;
    const idx = activeRowset >= 0 && activeRowset < rowsets.length ? activeRowset : rowsets.length - 1;
    return rowsets[idx];
  }

  function renderRun(res, ds) {
    const out = JA.$('#output-area');
    const timing = JA.$('#console-timing');
    if (!out) return;
    lastRun = res;
    const ms = (res.durationMs || 1) + ' ms';

    if (!res.ok) {
      out.innerHTML = errorHtml(res.error, ds);
      if (timing) timing.textContent = 'Erreur · ' + ms;
      JA.runtime.lastOutputText = 'Erreur SQL : ' + res.error.message;
      return;
    }

    const results = res.results || [];
    const rowsets = results.filter(function (r) { return r.type === 'rows'; });
    const last = results[results.length - 1];
    let html = '';

    const statuses = results.filter(function (r) { return r.type === 'status'; });
    if (results.length > 1 && statuses.length) {
      html += '<ul class="sqlwb-log">' + results.map(function (r, i) {
        const text = r.message
          ? r.message
          : (r.type === 'rows'
            ? plural(r.total, 'ligne', 'lignes')
            : (/^(INSERT|UPDATE|DELETE|REPLACE)$/.test(r.kind) ? plural(r.changes, 'ligne affectée', 'lignes affectées') : 'OK'));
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

      let displayRows = set.rows.slice();
      const needle = resultsFilter.trim().toLowerCase();
      if (needle) {
        displayRows = displayRows.filter(function (row) {
          return row.some(function (v) { return v != null && String(v).toLowerCase().indexOf(needle) !== -1; });
        });
      }
      if (resultsSort.col >= 0 && resultsSort.col < set.columns.length && resultsSort.dir !== 0) {
        const ci = resultsSort.col;
        const dir = resultsSort.dir;
        displayRows.sort(function (a, b) {
          const va = a[ci], vb = b[ci];
          if (va == null && vb == null) return 0;
          if (va == null) return 1;
          if (vb == null) return -1;
          if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
          return String(va).localeCompare(String(vb), undefined, { numeric: true }) * dir;
        });
      }

      if (displayRows.length) {
        html += '<div class="sqlwb-tablewrap">' + rowsTable(set.columns, displayRows, { sortable: true }) + '</div>';
      } else if (set.rows.length && needle) {
        html += '<div class="sqlwb-status">Aucune ligne ne correspond au filtre « ' + esc(resultsFilter) + ' ».</div>';
      } else {
        html += '<div class="sqlwb-status">Aucune ligne ne correspond à la requête.</div>';
      }
      if (set.truncated) html += '<p class="sqlwb-note">Affichage limité aux ' + SQL.MAX_ROWS + ' premières lignes sur ' + set.total + '.</p>';
      tsv = toTsv({ columns: set.columns, rows: displayRows });
      const countTxt = needle ? (displayRows.length + '/' + set.total + ' lig.') : plural(set.total, 'ligne', 'lignes');
      if (timing) timing.textContent = countTxt + ' · ' + ms;
    } else if (last) {
      const dml = /^(INSERT|UPDATE|DELETE|REPLACE)$/.test(last.kind);
      const label = last.message || (dml ? plural(last.changes, 'ligne affectée', 'lignes affectées') : 'Schéma mis à jour');
      const suffix = last.message ? '' : '. Consultez le Schéma ER ou l’Explorateur.';
      html += '<div class="sqlwb-status is-ok"><strong>' + esc(last.kind || 'SQL') + '</strong><span>' + esc(label + suffix) + '</span></div>';
      tsv = (last.kind || 'SQL') + ' : ' + label;
      if (timing) timing.textContent = (dml ? plural(last.changes, 'ligne', 'lignes') : plural(results.length, 'instruction', 'instructions')) + ' · ' + ms;
    }
    out.innerHTML = html;
    JA.runtime.lastOutputText = tsv;
  }

  /* --------------------------- Onglet Historique ---------------------------- */
  function recordHistoryEntry(sql, dsId, res, source) {
    const clean = String(sql || '').trim();
    if (!clean) return;
    const rowset = res && res.ok ? SQL.lastRowset(res.results) : null;
    const entry = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      at: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      engine: engineMode,
      db: dsId || 'entreprise',
      source: source || 'editor',
      sql: clean.slice(0, 1200),
      ok: Boolean(res && res.ok),
      durationMs: (res && res.durationMs) || 1,
      summary: res && res.ok
        ? (rowset ? plural(rowset.total, 'ligne', 'lignes') : 'OK')
        : (res && res.error ? res.error.message.slice(0, 120) : 'Erreur')
    };
    userStore.history = (userStore.history || []).concat([entry]).slice(-MAX_QUERY_HISTORY);
    saveUserStore();
    if (JA.state.labTab === 'history') renderHistoryPanel();
  }

  function renderHistoryPanel() {
    const panel = JA.$('#sqlwb-history');
    if (!panel) return;
    const list = (userStore.history || []).slice().reverse();
    if (!list.length) {
      panel.innerHTML = '<div class="output-empty">Aucune requête exécutée pour le moment. Les requêtes de l’éditeur et du Terminal apparaissent ici.</div>';
      return;
    }
    panel.innerHTML = list.map(function (h, i) {
      const origIdx = userStore.history.length - 1 - i;
      return '<div class="history-item' + (h.ok ? '' : ' is-err') + '">' +
        '<div class="history-main">' +
          '<pre class="history-sql">' + esc(h.sql) + '</pre>' +
          '<div class="history-meta">' +
            '<span class="history-pill ' + (h.ok ? 'is-ok' : 'is-err') + '">' + esc(h.ok ? h.summary : 'Erreur') + '</span>' +
            '<span class="history-pill">' + esc(h.engine) + ' · ' + esc(h.db) + '</span>' +
            '<span>' + esc(h.source === 'terminal' ? 'Terminal' : 'Éditeur') + '</span>' +
            '<span>' + esc(h.durationMs + ' ms') + '</span>' +
            '<span>' + esc(h.at) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="history-actions">' +
          '<button type="button" class="sqlwb-btn sqlwb-btn-sm" data-hist-load="' + origIdx + '" title="Charger dans l’éditeur">Charger</button>' +
          '<button type="button" class="sqlwb-btn sqlwb-btn-sm is-primary" data-hist-run="' + origIdx + '" title="Réexécuter">Exécuter</button>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  /* ------------------ Introspection live DDL / DML (SQLite & MySQL) --------- */
  async function refreshSchemaState(markChanged, opts) {
    opts = opts || {};
    const ds = getDataset();
    if (!ds) return;
    if (isMysql()) return refreshMysqlSchema(ds, markChanged, opts);

    const hadTables = (liveSchemas[ds.id] || []).length > 0;
    if (markChanged && tableCounts[ds.id]) {
      prevCounts[ds.id] = Object.assign({}, tableCounts[ds.id]);
    }

    const list = await engine.run(datasetReq(ds, {
      statements: [
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid",
        "SELECT name FROM sqlite_master WHERE type = 'view' ORDER BY name",
        "SELECT name, tbl_name FROM sqlite_master WHERE type = 'trigger' ORDER BY name"
      ]
    }));
    const counts = {};
    const built = [];
    const presetByName = {};
    (ds.tables || []).forEach(function (t) { presetByName[t.name.toLowerCase()] = t; });

    const views = [];
    const triggers = [];

    if (list.ok && Array.isArray(list.results)) {
      if (list.results[1] && Array.isArray(list.results[1].rows)) {
        list.results[1].rows.forEach(function (r) { views.push({ name: String(r[0]) }); });
      }
      if (list.results[2] && Array.isArray(list.results[2].rows)) {
        list.results[2].rows.forEach(function (r) { triggers.push({ name: String(r[0]), table: String(r[1] || '') }); });
      }
      if (list.results[0] && Array.isArray(list.results[0].rows)) {
        const names = list.results[0].rows.map(function (r) { return String(r[0]); });
        for (let i = 0; i < names.length; i++) {
          const name = names[i];
          const qName = name.replace(/"/g, '""');
          const info = await engine.run(datasetReq(ds, {
            statements: [
              'PRAGMA table_info("' + qName + '")',
              'PRAGMA foreign_key_list("' + qName + '")',
              'SELECT COUNT(*) FROM "' + qName + '"'
            ]
          }));
          if (!info.ok || !Array.isArray(info.results) || info.results.length < 3) continue;
          const colRows = Array.isArray(info.results[0].rows) ? info.results[0].rows : [];
          const fkRows = Array.isArray(info.results[1].rows) ? info.results[1].rows : [];
          const cntRows = Array.isArray(info.results[2].rows) ? info.results[2].rows : [];
          const fkMap = {};
          const fkAll = {};
          fkRows.forEach(function (fk) {
            const fromCol = String(fk[3]);
            const target = String(fk[2]) + '(' + String(fk[4] || fk[3]) + ')';
            if (!fkMap[fromCol]) fkMap[fromCol] = target;
            if (!fkAll[fromCol]) fkAll[fromCol] = [];
            if (fkAll[fromCol].indexOf(target) === -1) fkAll[fromCol].push(target);
          });
          counts[name] = (cntRows[0] && cntRows[0][0] != null) ? Number(cntRows[0][0]) : 0;
          const preset = presetByName[name.toLowerCase()];
          built.push({
            name: name,
            extra: !preset,
            columns: colRows.map(function (c) {
              const colName = String(c[1]);
              const isPk = Number(c[5]) > 0;
              const fkRef = fkMap[colName] || '';
              const key = isPk && fkRef ? 'PK/FK' : (isPk ? 'PK' : (fkRef ? 'FK' : ''));
              return {
                name: colName,
                type: String(c[2] || 'TEXT'),
                notNull: Boolean(c[3]),
                defaultValue: c[4] != null ? String(c[4]) : null,
                key: key,
                ref: fkRef,
                refs: fkAll[colName] || []
              };
            })
          });
        }
      }
    }

    const curNow = getDataset();
    if (isMysql() || !curNow || curNow.id !== ds.id) return;
    liveMeta[ds.id] = { views: views, triggers: triggers, routines: [] };
    const shouldFit = Boolean(opts.fit || (!hadTables && built.length > 0) || !erFitted[ds.id]);
    showSchema(ds, built, counts, markChanged, shouldFit);
  }

  async function refreshMysqlSchema(ds, markChanged, opts) {
    opts = opts || {};
    const hadTables = (liveSchemas[ds.id] || []).length > 0;
    const previous = tableCounts[ds.id];
    let intro;
    try {
      intro = await mysql.schema(datasetReq(ds));
    } catch (err) {
      schemaLoading = false;
      renderDatabaseTree();
      if (JA.state.labTab === 'schema') renderErCanvas(false);
      renderRun({ ok: false, results: [], durationMs: 0, error: { message: err.message, index: 0, count: 1 } }, ds);
      return;
    }
    // BUG FIX: comparer par .id (les bases personnalisées créent un nouvel objet à chaque appel)
    const curNow = getDataset();
    if (!isMysql() || !curNow || curNow.id !== ds.id) return;
    schemaLoading = false;

    const tables = Array.isArray(intro) ? intro : (intro && Array.isArray(intro.tables) ? intro.tables : []);
    if (markChanged && previous) prevCounts[ds.id] = Object.assign({}, previous);
    const preset = new Set((ds.tables || []).map(function (t) { return t.name.toLowerCase(); }));
    const counts = {};
    tables.forEach(function (t) {
      counts[t.name] = t.count;
      t.extra = !preset.has(t.name.toLowerCase());
    });
    liveMeta[ds.id] = {
      views: (intro && intro.views) || [],
      triggers: (intro && intro.triggers) || [],
      routines: (intro && intro.routines) || []
    };
    const shouldFit = Boolean(opts.fit || (!hadTables && tables.length > 0) || !erFitted[ds.id]);
    showSchema(ds, tables, counts, markChanged, shouldFit);
  }

  function showSchema(ds, built, counts, markChanged, shouldFit) {
    tableCounts[ds.id] = counts;
    liveSchemas[ds.id] = built;

    const countEl = JA.$('#pg-file-count');
    if (countEl) countEl.textContent = plural(built.length, 'table', 'tables');

    if (markChanged && JA.state.labTab !== 'schema') {
      const dot = JA.$('#schema-change-dot');
      if (dot) { dot.hidden = false; dot.className = 'sqlwb-dot is-pass'; }
    }
    renderDatabaseTree();
    if (JA.state.labTab === 'schema') renderErCanvas(Boolean(shouldFit));
    if (sqlTerminal) sqlTerminal.updatePrompt();
  }

  /* ----------------------- Commandes gestion de bases ---------------------- */
  function isPgSchemaPrefix(cmd, fullSql) {
    if (!cmd || cmd.keyword !== 'SCHEMA' || isMysql()) return false;
    const escaped = String(cmd.name || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return Boolean(escaped && new RegExp('\\b' + escaped + '\\.[A-Za-z_]\\w*', 'i').test(fullSql));
  }

  async function execDbCommand(cmd) {
    if (cmd.type === 'create') {
      const rawName = String(cmd.name || '').trim();
      const id = rawName.toLowerCase();
      if (!SQL.isValidDbName(rawName)) {
        return { error: 'Nom de base invalide : « ' + rawName + ' ». Utilisez uniquement lettres, chiffres et _ (commençant par une lettre ou _).' };
      }
      if (SQL.RESERVED_DB_NAMES && SQL.RESERVED_DB_NAMES.has(id)) {
        return { error: 'Le nom « ' + rawName + ' » est réservé par le SGBD.' };
      }
      const existing = resolveDbId(rawName);
      if (existing) {
        if (cmd.ifNotExists) {
          return { result: { type: 'status', kind: 'CREATE DATABASE', changes: 0, message: 'Base « ' + existing + ' » existe déjà' } };
        }
        return { error: 'La base de données « ' + rawName + ' » existe déjà. Utilisez CREATE DATABASE IF NOT EXISTS ' + rawName + '; ou USE ' + existing + ';' };
      }
      userStore.customDbs[id] = {
        id: id,
        name: rawName,
        createdAt: new Date().toISOString(),
        statements: []
      };
      populateDatasetSelect();
      renderDatabaseTree();
      saveUserStore();
      return {
        result: { type: 'status', kind: 'CREATE DATABASE', changes: 0, message: 'Base « ' + rawName + ' » créée (exécutez USE ' + rawName + '; pour l’activer)' }
      };
    }

    if (cmd.type === 'use') {
      const targetId = resolveDbId(cmd.name);
      if (!targetId) {
        return { error: 'Base de données inconnue : « ' + cmd.name + ' ». Créez-la d’abord avec CREATE DATABASE ' + cmd.name + ';' };
      }
      JA.state.dataset = targetId;
      JA.state.projectName = targetId;
      expandedDbNodes[targetId] = true;
      delete erFitted[targetId];
      const sel = JA.$('#main-class-select');
      if (sel) sel.value = targetId;
      setExercise(null);
      JA.saveSoon();
      return {
        switched: true,
        result: { type: 'status', kind: 'USE', changes: 0, message: 'Base active : ' + targetId }
      };
    }

    if (cmd.type === 'drop') {
      const targetId = resolveDbId(cmd.name);
      if (!targetId) {
        if (cmd.ifExists) {
          return { result: { type: 'status', kind: 'DROP DATABASE', changes: 0, message: 'Base « ' + cmd.name + ' » inexistante (ignoré)' } };
        }
        return { error: 'Impossible de supprimer : la base de données « ' + cmd.name + ' » n’existe pas.' };
      }
      if (isBuiltInDataset(targetId)) {
        return { error: 'La base intégrée « ' + targetId + ' » est protégée (utilisez Réinitialiser pour la remettre à zéro).' };
      }
      if (activeEngine() && typeof activeEngine().dropDatabase === 'function') {
        await activeEngine().dropDatabase(targetId);
      }
      delete userStore.customDbs[targetId];
      delete userStore.queries[targetId];
      delete userStore.cardPositions[targetId];
      delete tableCounts[targetId];
      delete prevCounts[targetId];
      delete liveSchemas[targetId];
      delete liveMeta[targetId];
      delete cardPositions[targetId];
      delete erFitted[targetId];
      let switched = false;
      if (JA.state.dataset === targetId) {
        JA.state.dataset = 'entreprise';
        JA.state.projectName = 'entreprise';
        setExercise(null);
        switched = true;
      }
      populateDatasetSelect();
      renderDatabaseTree();
      saveUserStore();
      JA.saveSoon();
      return {
        switched: switched,
        result: { type: 'status', kind: 'DROP DATABASE', changes: 0, message: 'Base « ' + targetId + ' » supprimée' }
      };
    }

    if (cmd.type === 'show_databases') {
      const rows = [];
      Object.keys(window.BDD_DATASETS || {}).forEach(function (id) {
        rows.push([id, 'intégrée', id === JA.state.dataset ? 'oui' : '']);
      });
      Object.keys(userStore.customDbs || {}).forEach(function (id) {
        const c = userStore.customDbs[id];
        rows.push([c.name || id, 'personnalisée', id === JA.state.dataset ? 'oui' : '']);
      });
      return {
        result: {
          type: 'rows',
          kind: 'SHOW',
          columns: ['Database', 'Type', 'Active'],
          rows: rows,
          total: rows.length,
          truncated: false
        }
      };
    }

    if (cmd.type === 'select_database') {
      const cur = JA.state.dataset || 'entreprise';
      return {
        result: {
          type: 'rows',
          kind: 'SELECT',
          columns: ['DATABASE()'],
          rows: [[cur]],
          total: 1,
          truncated: false
        }
      };
    }

    return null;
  }

  /* ----------------------- Exécution unifiée (Éditeur & Terminal) ---------- */
  async function execSql(sql, opts) {
    opts = opts || {};
    if (running) return { ok: false, results: [], error: { message: 'Une exécution est déjà en cours.' }, durationMs: 0 };
    const initialDs = getDataset();
    if (!initialDs) return { ok: false, results: [], error: { message: 'Aucune base active.' }, durationMs: 0 };

    const statements = splitForEngine(sql);
    if (!statements.length) {
      if (opts.source !== 'terminal') JA.toast('Écrivez une requête SQL à exécuter.');
      return { ok: true, results: [], error: null, durationMs: 0 };
    }

    running = true;
    const btn = JA.$('#btn-run');
    const btnStmt = JA.$('#btn-run-stmt');
    if (btn) btn.disabled = true;
    if (btnStmt) btnStmt.disabled = true;
    activeRowset = 0;
    resultsFilter = '';
    resultsSort = { col: -1, dir: 0 };
    const filterEl = JA.$('#results-filter');
    if (filterEl) filterEl.value = '';

    if (isMysql() && !opts.keepTab) {
      const out = JA.$('#output-area');
      if (out) out.innerHTML = '<p class="sqlwb-note">Exécution MySQL…</p>';
      switchLabTab('results');
    }

    const started = performance.now();
    const allResults = [];
    let finalError = null;
    let tablesMutated = false;
    let switchedDb = false;

    async function flushBatch(batch, batchStartIdx) {
      if (!batch.length) return true;
      const curDs = getDataset();
      const res = await activeEngine().run(datasetReq(curDs, { statements: batch }));
      if (Array.isArray(res.results)) {
        res.results.forEach(function (r) { allResults.push(r); });
      }
      if (!res.ok) {
        if (isMysql()) tablesMutated = true;
        const err = res.error || { message: 'Erreur SQL', index: 0, count: batch.length };
        finalError = {
          message: err.message,
          index: batchStartIdx + (err.index || 0),
          count: statements.length,
          statement: err.statement || batch[err.index || 0]
        };
        if (err.index > 0) {
          const succeeded = batch.slice(0, err.index);
          recordMutatingStatements(curDs.id, succeeded);
          if (succeeded.some(function (s) { return !SQL.isReadOnlyKind(SQL.statementKind(s)); })) tablesMutated = true;
        }
        return false;
      }
      const mutatedInBatch = batch.some(function (s) { return !SQL.isReadOnlyKind(SQL.statementKind(s)); });
      if (mutatedInBatch) {
        tablesMutated = true;
        recordMutatingStatements(curDs.id, batch);
      }
      return true;
    }

    let combined;
    try {
      let batch = [];
      let batchStartIdx = 0;

      for (let i = 0; i < statements.length; i++) {
        const stmt = statements[i];
        const cmd = SQL.parseDbCommand ? SQL.parseDbCommand(stmt) : null;
        const intercept = Boolean(
          cmd &&
          !isPgSchemaPrefix(cmd, sql) &&
          !(cmd.type === 'select_database' && isMysql())
        );

        if (intercept) {
          if (batch.length) {
            const ok = await flushBatch(batch, batchStartIdx);
            batch = [];
            if (!ok) break;
          }
          const out = await execDbCommand(cmd);
          if (JA.track) JA.track('sql.custom_db', cmd.type || 'cmd', { ok: !(out && out.error) });
          if (out && out.error) {
            finalError = { message: out.error, index: i, count: statements.length, statement: stmt };
            break;
          }
          if (out && out.switched) switchedDb = true;
          if (out && out.result) allResults.push(out.result);
        } else {
          if (!batch.length) batchStartIdx = i;
          batch.push(stmt);
        }
      }

      if (!finalError && batch.length) {
        await flushBatch(batch, batchStartIdx);
      }

      const activeDs = getDataset();
      combined = {
        ok: !finalError,
        results: allResults,
        error: finalError,
        durationMs: Math.max(1, Math.round(performance.now() - started))
      };
      const hasRows = combined.ok && allResults.some(function (r) { return r.type === 'rows'; });
      renderRun(combined, activeDs);
      recordHistoryEntry(sql, activeDs ? activeDs.id : initialDs.id, combined, opts.source || 'editor');
      if (JA.track) {
        JA.track(isMysql() ? 'sql.mysql_run' : 'sql.sqlite_run', opts.source || 'editor', {
          ok: combined.ok,
          ms: combined.durationMs,
          meta: activeDs ? activeDs.id : ''
        });
      }

      if (tablesMutated || switchedDb) {
        await refreshSchemaState(tablesMutated, { fit: switchedDb });
        if (!opts.keepTab) {
          if (combined.ok && !hasRows && tablesMutated) switchLabTab('schema');
          else switchLabTab('results');
        }
      } else if (!opts.keepTab) {
        switchLabTab('results');
      }
      scheduleDiagnostics();
      return combined;
    } catch (err) {
      combined = {
        ok: false,
        results: [],
        durationMs: Math.max(1, Math.round(performance.now() - started)),
        error: { message: String(err && err.message ? err.message : err), index: 0, count: 1 }
      };
      renderRun(combined, getDataset());
      recordHistoryEntry(sql, initialDs.id, combined, opts.source || 'editor');
      if (!opts.keepTab) switchLabTab('results');
      return combined;
    } finally {
      running = false;
      if (btn) btn.disabled = false;
      if (btnStmt) btnStmt.disabled = false;
    }
  }

  JA.runCode = async function () {
    const selected = sqlEditor ? sqlEditor.getSelectedText() : '';
    const sql = selected || getEditorValue();
    return execSql(sql, { source: 'editor', keepTab: false });
  };

  JA.runCurrentStatement = async function () {
    const selected = sqlEditor ? sqlEditor.getSelectedText() : '';
    if (selected && selected.trim()) {
      return execSql(selected, { source: 'editor', keepTab: false });
    }
    const full = getEditorValue();
    const offset = sqlEditor && sqlEditor.getCursorOffset ? sqlEditor.getCursorOffset() : 0;
    const stmt = SQL.statementAtOffset ? SQL.statementAtOffset(full, offset, { mysql: isMysql() }) : full;
    if (!stmt || !stmt.trim()) {
      JA.toast('Aucune instruction SQL sous le curseur.');
      return;
    }
    return execSql(stmt, { source: 'editor', keepTab: false });
  };

  async function wipeActiveDatabase(clearCode) {
    const ds = getDataset();
    if (!ds) return;
    if (userStore.customDbs && userStore.customDbs[ds.id]) {
      userStore.customDbs[ds.id].statements = [];
    } else {
      delete userStore.patches[ds.id];
    }
    delete cardPositions[ds.id];
    delete userStore.cardPositions[ds.id];
    delete erFitted[ds.id];
    if (clearCode) delete userStore.queries[ds.id];
    saveUserStore();

    try {
      await activeEngine().reset(datasetReq(ds, { patchStatements: [] }));
    } catch (err) {
      JA.toast(err.message);
      return;
    }
    tableCounts[ds.id] = {};
    prevCounts[ds.id] = {};
    liveSchemas[ds.id] = (ds.id === 'scratch' || ds.isCustom) ? [] : (ds.tables || []).slice();
    liveMeta[ds.id] = { views: [], triggers: [], routines: [] };
    if (clearCode) setEditorValue('');
    await refreshSchemaState(false, { fit: true });
    renderEmpty();
    if (sqlEditor && sqlEditor.setDiagnostics) sqlEditor.setDiagnostics([]);
  }

  JA.resetCode = async function () {
    const ds = getDataset();
    if (!ds) return;
    await wipeActiveDatabase(false);
    JA.toast((ds.id === 'scratch' || ds.isCustom) ? ('Base « ' + ds.name + ' » vidée.') : ('Base « ' + ds.name + ' » réinitialisée.'));
  };

  /* ------------------------------ Choix du moteur ------------------------------ */
  function setEngineStatus(label, ok) {
    engineLabel = label;
    const status = JA.$('#pg-provider-status');
    const text = JA.$('#pg-provider-text');
    if (status) status.classList.toggle('is-local', ok);
    if (text) text.textContent = label;
  }

  function showSqliteStatus() {
    engine.init().then(function (backend) {
      if (isMysql()) return;
      const lbl = backend.label + (backend.name === 'none' ? '' : ' · SQL LSP');
      setEngineStatus(lbl, backend.name !== 'none');
      if (backend.name === 'none') JA.toast('Moteur SQL indisponible : lancez « node server.js ».');
    });
  }

  async function setEngineMode(mode) {
    const select = JA.$('#sql-engine-select');
    engineMode = mode === 'mysql' && mysql ? 'mysql' : 'sqlite';
    JA.state.sqlEngine = engineMode;
    JA.saveSoon();
    if (select) select.value = engineMode;
    [tableCounts, prevCounts, liveSchemas, liveMeta, erFitted].forEach(function (cache) {
      Object.keys(cache).forEach(function (k) { delete cache[k]; });
    });
    renderEmpty();
    if (sqlEditor && sqlEditor.setDiagnostics) sqlEditor.setDiagnostics([]);

    if (!isMysql()) {
      schemaLoading = false;
      mysql && mysql.stop();
      showSqliteStatus();
      renderDatabaseTree();
      await refreshSchemaState(false, { fit: true });
      if (sqlTerminal) sqlTerminal.printBanner('basculé sur SQLite');
      scheduleDiagnostics();
      return;
    }

    schemaLoading = true;
    setEngineStatus('Chargement de MySQL (environ 8 Mo la première fois)…', false);
    renderDatabaseTree();
    if (JA.state.labTab === 'schema') renderErCanvas(false);
    if (sqlTerminal) sqlTerminal.logNotice('Démarrage du serveur MySQL WebAssembly…');
    const mysqlBootStart = performance.now();
    try {
      const label = await mysql.init();
      if (!isMysql()) return;
      if (JA.track) JA.track('sql.mysql_boot', 'ready', { ok: true, ms: Math.round(performance.now() - mysqlBootStart) });
      setEngineStatus(label, true);
      await refreshSchemaState(false, { fit: true });
      if (sqlTerminal) sqlTerminal.printBanner('serveur MySQL prêt');
    } catch (err) {
      if (!isMysql()) return;
      if (JA.track) JA.track('sql.mysql_boot', 'failed', { ok: false, ms: Math.round(performance.now() - mysqlBootStart), meta: String(err && err.message ? err.message : err).slice(0, 100) });
      schemaLoading = false;
      await setEngineMode('sqlite');
      if (sqlTerminal) sqlTerminal.logNotice('MySQL indisponible : ' + err.message, 'warn');
      JA.toast(err.message, 6000);
    }
  }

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
      (bodyHtml || '<p class="sqlwb-note">Écrivez votre requête, testez-la avec Exécuter, puis cliquez sur Vérifier : le résultat est comparé à celui de la solution du TP, sur une base SQLite neuve.</p>');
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
      if (JA.track) JA.track('sql.td_verify', 'pass', { ok: true, meta: exercise.id || '' });
    } else {
      renderCheckPanel('<div class="sqlwb-status is-fail"><strong>Différent de la solution</strong></div>' + problems);
      setCheckDot('fail');
      if (JA.track) JA.track('sql.td_verify', 'fail', { ok: false, meta: exercise.id || '' });
    }
  }

  function setExercise(ex, dsId) {
    exercise = ex ? { id: ex.id, title: ex.title || 'Exercice', dataset: dsId, reference: ex.code || '' } : null;
    const tab = JA.$('#tab-check');
    if (tab) tab.hidden = !exercise;
    setCheckDot('');
    if (!exercise && JA.state.labTab === 'check') switchLabTab('terminal');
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
    const target = getDatasetById(dsId);
    if (!target) return;
    const prevId = JA.state.dataset;
    if (prevId && prevId !== dsId) {
      userStore.queries[prevId] = getEditorValue();
      saveUserStore();
    }
    JA.state.dataset = dsId;
    JA.state.projectName = dsId;
    expandedDbNodes[dsId] = true;
    delete erFitted[dsId];
    const sel = JA.$('#main-class-select');
    if (sel) sel.value = dsId;
    const ds = getDataset();
    if (resetQuery || isBlankSql(getEditorValue())) {
      const savedQ = userStore.queries && userStore.queries[dsId];
      setEditorValue(savedQ !== undefined ? savedQ : ((ds.id === 'scratch' || ds.isCustom) ? '' : ds.defaultQuery));
    }
    setExercise(null);
    renderEmpty();
    renderDatabaseTree();
    refreshSchemaState(false, { fit: true });
    if (sqlTerminal) sqlTerminal.updatePrompt();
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
    saveUserStore();
    const label = JA.$('#editor-example-label');
    if (label) {
      label.textContent = ex.title || '';
      label.hidden = !ex.title;
    }
    if (JA.state.workspaceMode === 'course') JA.setWorkspaceMode('split');
    if (window.matchMedia('(max-width: 1024px)').matches && JA.switchMobileView) JA.switchMobileView('playground');

    if (opts.run) {
      if (ex.runnable === false && !(isMysql() && !/\bdb\.\w+/.test(ex.code || ''))) {
        JA.toast('Script chargé (lecture / copie). Les scripts MySQL s’exécutent avec le moteur MySQL.');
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
    if (view && !JA.state.consoleCollapsed) view.style.height = JA.state.consoleHeight + 'px';
  }

  function initResizer() {
    const resizer = JA.$('#console-resizer');
    const body = JA.$('#pg-body');
    if (!resizer || !body) return;
    if (!JA.state.consoleHeight || JA.state.consoleHeight < 200) JA.state.consoleHeight = 290;
    applyLowerHeight();
    let drag = null;
    resizer.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      if (JA.state.consoleCollapsed) setConsoleCollapsed(false);
      drag = { startY: e.clientY, startH: JA.$('#console-view').getBoundingClientRect().height };
      try { resizer.setPointerCapture(e.pointerId); } catch (_e) { /* ignoré */ }
      resizer.classList.add('is-dragging');
      document.body.classList.add('is-resizing');
    });
    resizer.addEventListener('dblclick', function () {
      JA.state.consoleHeight = 290;
      setConsoleCollapsed(false);
      applyLowerHeight();
      JA.saveState();
    });
    window.addEventListener('pointermove', function (e) {
      if (!drag) return;
      const max = Math.max(180, body.getBoundingClientRect().height - 150);
      JA.state.consoleHeight = Math.round(JA.clamp(drag.startH + (drag.startY - e.clientY), 140, max));
      applyLowerHeight();
    });
    function end() {
      if (!drag) return;
      drag = null;
      resizer.classList.remove('is-dragging');
      document.body.classList.remove('is-resizing');
      JA.saveState();
      if (sqlEditor) sqlEditor.layout();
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

    if (typeof ResizeObserver === 'function') {
      erResizeObserver = new ResizeObserver(function () {
        if (JA.state.labTab === 'schema' && JA.$('#er-stage')) {
          drawErConnectors();
        }
      });
      erResizeObserver.observe(panel);
    }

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
        saveUserStore();
      }
      if (panDrag) {
        if (panDrag.canvas) panDrag.canvas.classList.remove('is-panning');
        panDrag = null;
      }
    }
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    panel.addEventListener('wheel', function (e) {
      if (!e.target.closest('#er-canvas')) return;
      e.preventDefault();
      const raw = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      const step = JA.clamp(raw, -80, 80);
      const factor = Math.exp(-step * 0.0011);
      zoomErBy(factor, e.clientX, e.clientY);
    }, { passive: false });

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
        execSql('SELECT *\nFROM ' + prevBtn.dataset.preview + '\nLIMIT 50;', { source: 'explorer', keepTab: false });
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
          const joinSql =
            'SELECT *\nFROM ' + r.fromTable + ' a\nINNER JOIN ' + r.toTable + ' b\n  ON a.' + r.fromCol + ' = b.' + r.toCol + '\nLIMIT 20;';
          setEditorValue(joinSql);
          execSql(joinSql, { source: 'editor', keepTab: false });
        }
        return;
      }

      const colRow = e.target.closest('[data-insert-col]');
      if (colRow) {
        insertAtCursor(colRow.dataset.insertCol);
        JA.toast('Colonne insérée : ' + colRow.dataset.insertCol, 1200);
      }
    });

    // Focus-first au survol d'une carte OU d'un connecteur de relation
    panel.addEventListener('pointerover', function (e) {
      const stage = JA.$('#er-stage');
      if (!stage) return;
      const card = e.target.closest('.er-card');
      const rel = !card ? e.target.closest('.er-rel-group') : null;

      if (card) {
        const tbl = card.dataset.table;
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
        return;
      }

      if (rel) {
        const pair = new Set([rel.dataset.from, rel.dataset.to]);
        stage.classList.add('has-focus');
        JA.$$('.er-rel-group', stage).forEach(function (g) { g.classList.toggle('is-hl', g === rel); });
        JA.$$('.er-card', stage).forEach(function (c) { c.classList.toggle('is-focus', pair.has(c.dataset.table)); });
        return;
      }

      stage.classList.remove('has-focus');
      JA.$$('.er-card.is-focus', stage).forEach(function (c) { c.classList.remove('is-focus'); });
      JA.$$('.er-rel-group.is-hl', stage).forEach(function (g) { g.classList.remove('is-hl'); });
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
    userStore = loadUserStore();
    Object.keys(userStore.cardPositions || {}).forEach(function (k) {
      cardPositions[k] = Object.assign({}, userStore.cardPositions[k]);
    });

    const ds0 = getDataset();
    if (!ds0) return;
    expandedDbNodes[ds0.id] = true;
    ensureScriptsInitialized(ds0);

    const sel = JA.$('#main-class-select');
    if (sel) {
      populateDatasetSelect();
      sel.value = JA.state.dataset;
      sel.addEventListener('change', function () { setDataset(sel.value, false); });
    }

    const initial = userStore.scripts[userStore.activeScript] != null
      ? userStore.scripts[userStore.activeScript]
      : ((ds0.id === 'scratch' || ds0.isCustom) ? '' : ds0.defaultQuery);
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
          if (userStore.activeScript) userStore.scripts[userStore.activeScript] = val;
          const cur = getDataset();
          if (cur) userStore.queries[cur.id] = val;
          clearTimeout(querySaveTimer);
          querySaveTimer = setTimeout(saveUserStore, 400);
          scheduleDiagnostics();
          JA.saveSoon();
        },
        onReady: function () {
          scheduleDiagnostics();
        }
      });
    }

    // Initialiser le Terminal SQL interactif (partageant le moteur live)
    if (typeof JA.createSqlTerminal === 'function') {
      sqlTerminal = JA.createSqlTerminal({
        isMysql: isMysql,
        getDataset: getDataset,
        getTables: function () { return currentTables(getDataset()); },
        getCounts: function () { const ds = getDataset(); return (ds && tableCounts[ds.id]) || {}; },
        getSchemaMeta: function () {
          const ds = getDataset();
          const m = currentMeta(ds);
          return { tables: currentTables(ds), views: m.views, triggers: m.triggers, routines: m.routines };
        },
        getEngineLabel: function () { return engineLabel; },
        listDatabases: listAllDatabaseIds,
        listScripts: function () { return userStore.scriptOrder.slice(); },
        getScriptContent: function (name) {
          syncActiveScriptToStore();
          const match = userStore.scriptOrder.find(function (s) { return s.toLowerCase() === String(name || '').toLowerCase(); });
          return match ? userStore.scripts[match] : null;
        },
        hintFor: hintFor,
        execSql: execSql,
        resetActiveDb: function () { return wipeActiveDatabase(false); }
      });
    }

    // Explorer bindings
    const btnExpToggle = JA.$('#btn-explorer-toggle');
    if (btnExpToggle) btnExpToggle.addEventListener('click', JA.toggleExplorer);
    const btnNewDb = JA.$('#btn-new-db');
    if (btnNewDb) {
      btnNewDb.addEventListener('click', function () {
        openInlineForm('new-db', '', '', 'nom_base', 'DB');
      });
    }
    const btnNewScript = JA.$('#btn-new-script');
    if (btnNewScript) {
      btnNewScript.addEventListener('click', function () {
        openInlineForm('new-script', '', '', 'requete.sql', '.sql');
      });
    }
    const btnNewScriptInline = JA.$('#btn-new-script-inline');
    if (btnNewScriptInline) {
      btnNewScriptInline.addEventListener('click', function () {
        openInlineForm('new-script', '', '', 'requete.sql', '.sql');
      });
    }
    const btnAddTab = JA.$('#btn-add-tab');
    if (btnAddTab) btnAddTab.addEventListener('click', function () { createNewScript(''); });

    const btnImportSql = JA.$('#btn-import-sql');
    const importInput = JA.$('#import-sql-input');
    if (btnImportSql && importInput) {
      btnImportSql.addEventListener('click', function () { importInput.value = ''; importInput.click(); });
      importInput.addEventListener('change', function () {
        const f = importInput.files && importInput.files[0];
        if (!f) return;
        f.text().then(function (txt) { createNewScript(f.name, txt); }).catch(function () { JA.toast('Lecture du fichier impossible.'); });
      });
    }
    const btnExportSql = JA.$('#btn-export-sql');
    if (btnExportSql) {
      btnExportSql.addEventListener('click', function () {
        syncActiveScriptToStore();
        const name = userStore.activeScript || 'requete.sql';
        const blob = new Blob([getEditorValue()], { type: 'text/sql;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      });
    }
    const btnRefresh = JA.$('#btn-refresh-schema');
    if (btnRefresh) {
      btnRefresh.addEventListener('click', function () {
        refreshSchemaState(false, { fit: false });
        JA.toast('Introspection actualisée.', 1200);
      });
    }

    const inlineForm = JA.$('#tree-inline-form');
    if (inlineForm) inlineForm.addEventListener('submit', submitInlineForm);
    const inlineCancel = JA.$('#tree-inline-cancel');
    if (inlineCancel) inlineCancel.addEventListener('click', closeInlineForm);
    const inlineInput = JA.$('#tree-inline-input');
    if (inlineInput) {
      inlineInput.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); closeInlineForm(); }
      });
    }

    // Délégation clics sur l'arborescence BDD
    const dbTree = JA.$('#db-tree');
    if (dbTree) {
      dbTree.addEventListener('click', async function (e) {
        const dropBtn = e.target.closest('[data-drop-db]');
        if (dropBtn) {
          e.stopPropagation();
          const targetDb = dropBtn.dataset.dropDb;
          if (!window.confirm('Supprimer définitivement la base « ' + targetDb + ' » ?')) return;
          await execSql('DROP DATABASE ' + targetDb + ';', { source: 'explorer', keepTab: true });
          JA.toast('Base « ' + targetDb + ' » supprimée.', 1600);
          return;
        }
        const prevBtn = e.target.closest('[data-tree-preview]');
        if (prevBtn) {
          e.stopPropagation();
          execSql('SELECT *\nFROM ' + prevBtn.dataset.treePreview + '\nLIMIT 50;', { source: 'explorer', keepTab: false });
          return;
        }
        const descBtn = e.target.closest('[data-tree-desc]');
        if (descBtn) {
          e.stopPropagation();
          switchLabTab('terminal');
          if (sqlTerminal) sqlTerminal.runCommand('\\d ' + descBtn.dataset.treeDesc);
          return;
        }
        const toggleTbl = e.target.closest('[data-toggle-table]');
        if (toggleTbl) {
          e.stopPropagation();
          const k = toggleTbl.dataset.toggleTable;
          expandedTblNodes[k] = !expandedTblNodes[k];
          renderDatabaseTree();
          return;
        }
        const tblRow = e.target.closest('[data-tree-table]');
        if (tblRow) {
          const k = JA.state.dataset + '::' + tblRow.dataset.treeTable;
          expandedTblNodes[k] = !expandedTblNodes[k];
          renderDatabaseTree();
          return;
        }
        const identRow = e.target.closest('[data-insert-ident]');
        if (identRow) {
          insertAtCursor(identRow.dataset.insertIdent);
          JA.toast('Inséré : ' + identRow.dataset.insertIdent, 1100);
          return;
        }
        const toggleDb = e.target.closest('[data-toggle-db]');
        if (toggleDb) {
          e.stopPropagation();
          const id = toggleDb.dataset.toggleDb;
          expandedDbNodes[id] = expandedDbNodes[id] === false ? true : false;
          renderDatabaseTree();
          return;
        }
        const dbRow = e.target.closest('[data-db-id]');
        if (dbRow) {
          const id = dbRow.dataset.dbId;
          if (id !== JA.state.dataset) {
            setDataset(id, false);
            JA.toast('Base active : ' + id, 1400);
          } else {
            expandedDbNodes[id] = expandedDbNodes[id] === false ? true : false;
            renderDatabaseTree();
          }
        }
      });
      dbTree.addEventListener('dblclick', function (e) {
        const tblRow = e.target.closest('[data-tree-table]');
        if (tblRow) {
          insertAtCursor(tblRow.dataset.treeTable);
          JA.toast('Table insérée : ' + tblRow.dataset.treeTable, 1100);
        }
      });
    }

    // Délégation clics sur la liste des scripts & onglets
    const scriptTree = JA.$('#script-tree');
    if (scriptTree) {
      scriptTree.addEventListener('click', function (e) {
        const runBtn = e.target.closest('[data-run-script]');
        if (runBtn) {
          e.stopPropagation();
          openScript(runBtn.dataset.runScript);
          JA.runCode();
          return;
        }
        const renBtn = e.target.closest('[data-rename-script]');
        if (renBtn) {
          e.stopPropagation();
          openInlineForm('rename-script', renBtn.dataset.renameScript, renBtn.dataset.renameScript, 'nouveau_nom.sql', 'Renommer');
          return;
        }
        const delBtn = e.target.closest('[data-delete-script]');
        if (delBtn) {
          e.stopPropagation();
          deleteScript(delBtn.dataset.deleteScript);
          return;
        }
        const row = e.target.closest('[data-open-script]');
        if (row) openScript(row.dataset.openScript);
      });
    }

    const editorTabs = JA.$('#sql-editor-tabs');
    if (editorTabs) {
      editorTabs.addEventListener('click', function (e) {
        const closeBtn = e.target.closest('[data-close-tab]');
        if (closeBtn) {
          e.stopPropagation();
          closeScriptTab(closeBtn.dataset.closeTab);
          return;
        }
        const tab = e.target.closest('[data-script-tab]');
        if (tab) openScript(tab.dataset.scriptTab);
      });
      editorTabs.addEventListener('dblclick', function (e) {
        const tab = e.target.closest('[data-script-tab]');
        if (tab) {
          openInlineForm('rename-script', tab.dataset.scriptTab, tab.dataset.scriptTab, 'nouveau_nom.sql', 'Renommer');
        }
      });
    }

    // Toolbar actions
    const btnRun = JA.$('#btn-run');
    if (btnRun) btnRun.addEventListener('click', function () { JA.runCode(); });
    const btnRunStmt = JA.$('#btn-run-stmt');
    if (btnRunStmt) btnRunStmt.addEventListener('click', function () { JA.runCurrentStatement(); });
    const btnFormat = JA.$('#btn-format-sql');
    if (btnFormat) btnFormat.addEventListener('click', function () { JA.formatSqlEditor(); });
    const btnClearEditor = JA.$('#btn-clear-editor');
    if (btnClearEditor) {
      btnClearEditor.addEventListener('click', function () {
        setEditorValue('');
        saveUserStore();
        if (sqlEditor) sqlEditor.focus();
        JA.toast('Script vidé.', 1300);
      });
    }
    const btnReset = JA.$('#btn-reset');
    if (btnReset) btnReset.addEventListener('click', function () { JA.resetCode(); });

    const engineSelect = JA.$('#sql-engine-select');
    if (engineSelect) {
      engineSelect.value = JA.state.sqlEngine === 'mysql' && mysql ? 'mysql' : 'sqlite';
      engineSelect.addEventListener('change', function () { setEngineMode(engineSelect.value); });
    }

    const btnConsoleCollapse = JA.$('#btn-console-collapse');
    if (btnConsoleCollapse) {
      btnConsoleCollapse.addEventListener('click', function () { setConsoleCollapsed(!JA.state.consoleCollapsed); });
    }

    // ER controls
    const btnErZoomOut = JA.$('#btn-er-zoom-out');
    if (btnErZoomOut) btnErZoomOut.addEventListener('click', function () { zoomErBy(1 / 1.15); });
    const btnErZoomIn = JA.$('#btn-er-zoom-in');
    if (btnErZoomIn) btnErZoomIn.addEventListener('click', function () { zoomErBy(1.15); });
    const btnErReset = JA.$('#btn-er-reset');
    if (btnErReset) {
      btnErReset.addEventListener('click', function () {
        const ds = getDataset();
        if (ds) {
          delete cardPositions[ds.id];
          delete userStore.cardPositions[ds.id];
          delete erFitted[ds.id];
          saveUserStore();
        }
        activeSchemaFilter = 'all';
        renderErCanvas(true);
      });
    }
    const btnErExpand = JA.$('#btn-er-expand');
    if (btnErExpand) btnErExpand.addEventListener('click', function () { setErExpanded(!erExpanded); });

    // Results filter, sort, copy, CSV export
    const filterInput = JA.$('#results-filter');
    if (filterInput) {
      filterInput.addEventListener('input', function () {
        resultsFilter = filterInput.value;
        if (lastRun) renderRun(lastRun, getDataset());
      });
    }
    const btnCopy = JA.$('#btn-copy-output');
    if (btnCopy) {
      btnCopy.addEventListener('click', function () {
        const text = JA.runtime.lastOutputText || '';
        if (!text) return JA.toast('Aucun résultat à copier.');
        JA.copyText(text).then(function (ok) { JA.toast(ok ? 'Résultat copié (TSV).' : 'Copie impossible.'); });
      });
    }
    const btnExportCsv = JA.$('#btn-export-csv');
    if (btnExportCsv) {
      btnExportCsv.addEventListener('click', function () {
        const set = activeResultSet();
        if (!set || !set.rows.length) return JA.toast('Aucun résultat à exporter.');
        if (JA.track) JA.track('sql.csv_export', 'download');
        const blob = new Blob([toCsv(set)], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = (JA.state.dataset || 'resultats') + '.csv';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        JA.toast('Export CSV téléchargé.', 1400);
      });
    }

    // History actions
    const btnClearHist = JA.$('#btn-clear-history');
    if (btnClearHist) {
      btnClearHist.addEventListener('click', function () {
        userStore.history = [];
        saveUserStore();
        renderHistoryPanel();
        JA.toast('Historique effacé.', 1300);
      });
    }
    const histPanel = JA.$('#sqlwb-history');
    if (histPanel) {
      histPanel.addEventListener('click', function (e) {
        const loadBtn = e.target.closest('[data-hist-load]');
        if (loadBtn) {
          const item = userStore.history[Number(loadBtn.dataset.histLoad)];
          if (item) {
            setEditorValue(item.sql);
            if (sqlEditor) sqlEditor.focus();
            JA.toast('Requête chargée dans l’éditeur.', 1200);
          }
          return;
        }
        const runBtn = e.target.closest('[data-hist-run]');
        if (runBtn) {
          const item = userStore.history[Number(runBtn.dataset.histRun)];
          if (item) execSql(item.sql, { source: 'editor', keepTab: false });
        }
      });
    }

    // Tabs lower workbench
    JA.$('#file-tabs').addEventListener('click', function (e) {
      const tab = e.target.closest('[data-lab-tab]');
      if (tab) switchLabTab(tab.dataset.labTab);
    });

    JA.$('#output-area').addEventListener('click', function (e) {
      const seg = e.target.closest('[data-rowset]');
      if (seg && lastRun) {
        activeRowset = Number(seg.dataset.rowset);
        resultsSort = { col: -1, dir: 0 };
        renderRun(lastRun, getDataset());
        return;
      }
      const sortTh = e.target.closest('[data-sort-col]');
      if (sortTh && lastRun) {
        const ci = Number(sortTh.dataset.sortCol);
        if (resultsSort.col !== ci) resultsSort = { col: ci, dir: 1 };
        else if (resultsSort.dir === 1) resultsSort.dir = -1;
        else resultsSort = { col: -1, dir: 0 };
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

    applyExplorerLayout();
    initExplorerResizer();
    initResizer();
    initErInteractions();
    renderEditorTabs();
    renderScriptTree();
    renderDatabaseTree();
    renderEmpty();
    setConsoleCollapsed(Boolean(JA.state.consoleCollapsed));

    const startTab = ['terminal', 'results', 'schema', 'history'].indexOf(JA.state.labTab) !== -1 ? JA.state.labTab : 'terminal';
    switchLabTab(startTab);

    if (JA.state.sqlEngine === 'mysql' && mysql) {
      setEngineMode('mysql');
    } else {
      refreshSchemaState(false, { fit: true }).then(function () {
        if (sqlTerminal) sqlTerminal.printBanner();
      });
    }
  };

  JA.initExecution = function () {
    if (JA.state.sqlEngine !== 'mysql') showSqliteStatus();
    const healthPromise = JA.env && typeof JA.env.probe === 'function'
      ? JA.env.probe()
      : fetch('/api/health').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    healthPromise.then(function (h) {
      JA.runtime.hasEnvGroqKey = Boolean(h && h.hasEnvGroqKey);
      if (JA.AI && JA.AI.updateKeyStatus) JA.AI.updateKeyStatus();
    }).catch(function () {});
  };
})(window.JA = window.JA || {});
