/* ==========================================================================
   Terminal SQL Interactif (REPL) — style client mysql> / sqlite>
   Partage exactement le même moteur et les mêmes bases que l'éditeur Monaco,
   l'explorateur de bases et le Schéma ER.
   ========================================================================== */
(function (JA) {
  'use strict';

  const esc = JA.escapeHtml;
  const SQL = window.SqlEngine;
  const HISTORY_KEY = 'bdd-academy:term-history:v1';
  const MAX_HISTORY = 120;
  const MAX_ENTRIES = 200;

  const META_CMDS = [
    '\\h', '\\c', '\\s', '\\l', '\\dt', '\\dv', '\\d', '\\i', '\\timing',
    '.help', '.tables', '.databases', '.schema', '.clear',
    'help', 'clear', 'status', 'source', 'reset'
  ];

  const KW_COMPLETIONS = [
    'SELECT', 'FROM', 'WHERE', 'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'ON',
    'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT', 'INSERT INTO', 'VALUES',
    'UPDATE', 'SET', 'DELETE FROM', 'CREATE TABLE', 'CREATE DATABASE',
    'DROP TABLE', 'DROP DATABASE', 'ALTER TABLE', 'USE', 'SHOW TABLES',
    'SHOW DATABASES', 'DESCRIBE', 'DESC', 'EXPLAIN', 'CREATE VIEW',
    'CREATE INDEX', 'CREATE TRIGGER', 'DELIMITER'
  ];

  function loadHistory() {
    try {
      const raw = JA.auth && JA.auth.readScoped
        ? JA.auth.readScoped(localStorage, HISTORY_KEY)
        : localStorage.getItem(HISTORY_KEY);
      const parsed = JSON.parse(raw || '[]');
      return Array.isArray(parsed) ? parsed.slice(-MAX_HISTORY) : [];
    } catch (_e) {
      return [];
    }
  }

  function saveHistory(list) {
    try {
      const payload = JSON.stringify(list.slice(-MAX_HISTORY));
      if (JA.auth && JA.auth.writeScoped) JA.auth.writeScoped(localStorage, HISTORY_KEY, payload);
      else localStorage.setItem(HISTORY_KEY, payload);
    } catch (_e) { /* quota */ }
  }

  /** Détecte si un buffer SQL multi-ligne est encore incomplet (guillemet/commentaire ouvert ou pas de délimiteur). */
  function inspectBufferState(buf, delimiter) {
    let inSingle = false;
    let inDouble = false;
    let inBacktick = false;
    let inBlockComment = false;
    let beginDepth = 0;
    const src = String(buf || '');
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      const next = src[i + 1];
      if (inBlockComment) {
        if (ch === '*' && next === '/') { inBlockComment = false; i++; }
        continue;
      }
      if (inSingle) {
        if (ch === '\\') { i++; continue; }
        if (ch === "'") {
          if (next === "'") { i++; continue; }
          inSingle = false;
        }
        continue;
      }
      if (inDouble) {
        if (ch === '\\') { i++; continue; }
        if (ch === '"') {
          if (next === '"') { i++; continue; }
          inDouble = false;
        }
        continue;
      }
      if (inBacktick) {
        if (ch === '`') {
          if (next === '`') { i++; continue; }
          inBacktick = false;
        }
        continue;
      }
      if (ch === '-' && next === '-') {
        const nl = src.indexOf('\n', i);
        if (nl === -1) break;
        i = nl;
        continue;
      }
      if (ch === '/' && next === '*') { inBlockComment = true; i++; continue; }
      if (ch === "'") { inSingle = true; continue; }
      if (ch === '"') { inDouble = true; continue; }
      if (ch === '`') { inBacktick = true; continue; }
      if (/[A-Za-z_]/.test(ch) && (i === 0 || !/[A-Za-z0-9_]/.test(src[i - 1]))) {
        let j = i;
        while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
        const word = src.slice(i, j).toUpperCase();
        if (word === 'BEGIN' && /\bTRIGGER\b/i.test(src.slice(0, i))) beginDepth++;
        else if (word === 'CASE' && beginDepth > 0) beginDepth++;
        else if (word === 'END' && beginDepth > 0) beginDepth--;
        i = j - 1;
      }
    }
    if (inBlockComment) return { complete: false, promptType: '/*' };
    if (inSingle) return { complete: false, promptType: "'" };
    if (inDouble) return { complete: false, promptType: '"' };
    if (inBacktick) return { complete: false, promptType: '`' };

    const trimmed = src.trim();
    if (!trimmed) return { complete: true, promptType: '' };
    if (/\\G\s*$/.test(trimmed)) return { complete: true, vertical: true, promptType: '' };
    if (delimiter !== ';' && trimmed.endsWith(delimiter)) return { complete: true, promptType: '' };
    if (delimiter === ';' && trimmed.endsWith(';') && beginDepth === 0) return { complete: true, promptType: '' };
    return { complete: false, promptType: '->' };
  }

  JA.createSqlTerminal = function (api) {
    const outEl = JA.$('#term-output');
    const inputEl = JA.$('#term-input');
    const promptEl = JA.$('#term-prompt');
    const suggestEl = JA.$('#term-suggest');
    const panelEl = JA.$('#sqlwb-terminal');

    let history = loadHistory();
    let histCursor = history.length;
    let histDraft = '';
    let bufferLines = [];
    let delimiter = ';';
    let showTiming = true;
    let busy = false;

    function engineName() {
      return api.isMysql() ? 'mysql' : 'sqlite';
    }

    function activeDbName() {
      const ds = api.getDataset();
      return ds ? ds.id : 'entreprise';
    }

    function formatPrompt(contType) {
      if (contType) {
        const pad = contType === '/*' ? '   /*>' : ('    ' + contType + '>');
        return pad;
      }
      return engineName() + ' [' + activeDbName() + ']>';
    }

    function updatePrompt(contType) {
      if (!promptEl) return;
      const isCont = Boolean(contType);
      promptEl.textContent = formatPrompt(contType);
      promptEl.classList.toggle('is-mysql', !isCont && api.isMysql());
      promptEl.classList.toggle('is-cont', isCont);
    }

    function scrollBottom() {
      if (outEl) outEl.scrollTop = outEl.scrollHeight;
    }

    function pruneEntries() {
      if (!outEl) return;
      while (outEl.children.length > MAX_ENTRIES) {
        outEl.removeChild(outEl.firstChild);
      }
    }

    function appendHtml(html) {
      if (!outEl) return;
      const wrap = document.createElement('div');
      wrap.className = 'term-entry';
      wrap.innerHTML = html;
      outEl.appendChild(wrap);
      pruneEntries();
      scrollBottom();
    }

    function printBanner(reason) {
      const mode = api.isMysql() ? 'MySQL' : 'SQLite';
      const ver = api.getEngineLabel ? api.getEngineLabel() : mode;
      const extra = reason ? (' · ' + esc(reason)) : '';
      appendHtml(
        '<div class="term-banner">' +
          esc(ver) + ' · <code>' + esc(activeDbName()) + '</code>' + extra + ' · <code>\\h</code> aide' +
        '</div>'
      );
      updatePrompt();
    }

    function clearOutput() {
      if (outEl) outEl.innerHTML = '';
      bufferLines = [];
      updatePrompt();
      hideSuggestions();
    }

    function hideSuggestions() {
      if (!suggestEl) return;
      suggestEl.hidden = true;
      suggestEl.innerHTML = '';
    }

    function showSuggestions(items) {
      if (!suggestEl) return;
      if (!items.length) { hideSuggestions(); return; }
      suggestEl.hidden = false;
      suggestEl.innerHTML = items.slice(0, 14).map(function (it) {
        return '<button type="button" class="term-suggest-chip" data-term-pick="' + esc(it) + '">' + esc(it) + '</button>';
      }).join('');
    }

    function echoCommand(promptText, cmdText, isMysqlPrompt) {
      return '<div class="term-cmd-line">' +
        '<span class="term-cmd-prompt' + (isMysqlPrompt ? ' is-mysql' : '') + '">' + esc(promptText) + '</span>' +
        '<span class="term-cmd-text">' + esc(cmdText) + '</span>' +
      '</div>';
    }

    function secText(ms) {
      return showTiming ? ' (' + ((ms || 1) / 1000).toFixed(3) + ' sec)' : '';
    }

    function renderExecResult(combined, opts) {
      opts = opts || {};
      const parts = [];
      if (!combined.ok && combined.error) {
        const hint = api.hintFor ? api.hintFor(combined.error.message, api.getDataset()) : '';
        parts.push('<div class="term-error">ERROR: ' + esc(combined.error.message) + '</div>');
        if (hint) parts.push('<div class="term-hint">Astuce : ' + esc(hint) + '</div>');
        return parts.join('');
      }

      const results = combined.results || [];
      const ms = combined.durationMs || 1;
      if (!results.length) {
        parts.push('<div class="term-meta is-ok">Query OK' + secText(ms) + '</div>');
        return parts.join('');
      }

      results.forEach(function (r) {
        if (r.type === 'rows') {
          if (!r.rows || !r.rows.length) {
            parts.push('<div class="term-meta">Empty set' + secText(ms) + '</div>');
          } else {
            const text = opts.vertical
              ? SQL.formatVerticalRecords(r.columns, r.rows)
              : SQL.formatAsciiTable(r.columns, r.rows, { maxColWidth: 44 });
            parts.push('<pre class="term-pre">' + esc(text) + '</pre>');
            const n = r.total != null ? r.total : r.rows.length;
            const trunc = r.truncated ? ' (affiché : ' + r.rows.length + ')' : '';
            parts.push('<div class="term-meta is-ok">' + n + ' row' + (n > 1 ? 's' : '') + ' in set' + trunc + secText(ms) + '</div>');
          }
        } else {
          if (r.kind === 'USE') {
            parts.push('<div class="term-meta is-ok">Database changed' + (r.message ? ' (' + esc(r.message) + ')' : '') + '</div>');
          } else if (r.message) {
            parts.push('<div class="term-meta is-ok">' + esc(r.message) + secText(ms) + '</div>');
          } else {
            const c = Number(r.changes) || 0;
            parts.push('<div class="term-meta is-ok">Query OK, ' + c + ' row' + (c > 1 ? 's' : '') + ' affected' + secText(ms) + '</div>');
          }
        }
      });
      return parts.join('');
    }

    function printHelp() {
      const lines = [
        'Commandes du terminal SQL :',
        '  \\h, help, .help        Afficher cette aide',
        '  \\c, clear, Ctrl+L      Effacer le terminal (ou annuler la saisie multi-ligne)',
        '  \\s, status             Statut du moteur, base active, objets et délimiteur',
        '  \\l, .databases         Lister toutes les bases de données (SHOW DATABASES)',
        '  \\dt, .tables           Lister les tables de la base active + nombre de lignes',
        '  \\dv                    Lister les vues de la base active',
        '  \\d <table>             Décrire les colonnes, clés (PK/FK) et contraintes',
        '  \\i <script.sql>        Exécuter un script de l’éditeur (ou source <script.sql>)',
        '  \\timing                Activer/désactiver la durée d’exécution',
        '  USE <base>             Changer de base active (synchronise Explorateur & Schéma ER)',
        '  DELIMITER //           Changer le délimiteur (procédures / fonctions MySQL)',
        '  <requête>\\G            Afficher les résultats en format vertical (MySQL)',
        '  reset                  Réinitialiser la base active',
        'Raccourcis : Tab (complétion) · ↑/↓ (historique) · Ctrl+C (annuler) · Ctrl+L (effacer)'
      ];
      return '<pre class="term-pre">' + esc(lines.join('\n')) + '</pre>';
    }

    function printStatus() {
      const ds = api.getDataset();
      const meta = api.getSchemaMeta ? api.getSchemaMeta() : { tables: api.getTables(), views: [], triggers: [], routines: [] };
      const lines = [
        'Moteur        : ' + (api.getEngineLabel ? api.getEngineLabel() : engineName()),
        'Base active   : ' + (ds ? ds.id : 'aucune') + (ds && ds.isCustom ? ' (personnalisée)' : ' (intégrée)'),
        'Tables        : ' + (meta.tables ? meta.tables.length : 0),
        'Vues          : ' + (meta.views ? meta.views.length : 0),
        'Triggers      : ' + (meta.triggers ? meta.triggers.length : 0),
        'Routines      : ' + (meta.routines ? meta.routines.length : 0),
        'Délimiteur    : ' + delimiter,
        'Chrono        : ' + (showTiming ? 'ON' : 'OFF')
      ];
      return '<pre class="term-pre">' + esc(lines.join('\n')) + '</pre>';
    }

    function printTablesList() {
      const tables = api.getTables();
      const counts = api.getCounts ? api.getCounts() : {};
      if (!tables.length) {
        return '<div class="term-meta">Aucune table dans la base « ' + esc(activeDbName()) + ' ». Créez-en une avec CREATE TABLE.</div>';
      }
      const rows = tables.map(function (t) {
        const pks = (t.columns || []).filter(function (c) { return c.key === 'PK' || c.key === 'PK/FK'; }).map(function (c) { return c.name; }).join(', ');
        const fks = (t.columns || []).filter(function (c) { return Boolean(c.ref); }).length;
        return [t.name, counts[t.name] != null ? counts[t.name] : 0, (t.columns || []).length, pks || '—', fks];
      });
      return '<pre class="term-pre">' + esc(SQL.formatAsciiTable(['Table', 'Rows', 'Cols', 'Primary Key', 'FKs'], rows)) + '</pre>' +
        '<div class="term-meta is-ok">' + rows.length + ' table' + (rows.length > 1 ? 's' : '') + ' in « ' + esc(activeDbName()) + ' »</div>';
    }

    function printDescribeTable(tableArg) {
      const needle = String(tableArg || '').trim().replace(/^`|`$/g, '').replace(/^"|"$/g, '').replace(/;+$/, '');
      if (!needle) return '<div class="term-error">Usage : \\d nom_table (ou DESCRIBE nom_table;)</div>';
      const tables = api.getTables();
      const tbl = tables.find(function (t) { return t.name.toLowerCase() === needle.toLowerCase(); });
      if (!tbl) {
        const names = tables.map(function (t) { return t.name; }).join(', ');
        return '<div class="term-error">Table introuvable : « ' + esc(needle) + ' ».' + (names ? ' Disponibles : ' + esc(names) : '') + '</div>';
      }
      const rows = (tbl.columns || []).map(function (c) {
        return [
          c.name,
          c.type || 'TEXT',
          c.notNull ? 'NO' : 'YES',
          c.key || '',
          c.ref || (c.unique ? 'UNIQUE' : ''),
          c.defaultValue != null ? c.defaultValue : ''
        ];
      });
      return '<div class="term-meta">Table « ' + esc(tbl.name) + ' »</div>' +
        '<pre class="term-pre">' + esc(SQL.formatAsciiTable(['Field', 'Type', 'Null', 'Key', 'References', 'Default'], rows)) + '</pre>';
    }

    function printViewsList() {
      const meta = api.getSchemaMeta ? api.getSchemaMeta() : { views: [] };
      const views = meta.views || [];
      if (!views.length) return '<div class="term-meta">Aucune vue dans la base « ' + esc(activeDbName()) + ' ».</div>';
      const rows = views.map(function (v) { return [v.name, 'VIEW']; });
      return '<pre class="term-pre">' + esc(SQL.formatAsciiTable(['View', 'Type'], rows)) + '</pre>';
    }

    async function handleLine(rawLine) {
      const line = String(rawLine || '');
      const trimmed = line.trim();
      hideSuggestions();
      if (trimmed && !bufferLines.length && JA.track) {
        const firstTok = trimmed.split(/\s+/)[0].toLowerCase().slice(0, 24);
        const isMeta = firstTok.startsWith('\\') || firstTok.startsWith('.') || ['help', 'clear', 'status', 'reset', 'source'].indexOf(firstTok) !== -1;
        JA.track('sql.terminal', isMeta ? 'meta_cmd' : 'sql', { meta: firstTok });
      }

      // Début d'une nouvelle commande (buffer vide)
      if (!bufferLines.length) {
        if (!trimmed) {
          appendHtml(echoCommand(formatPrompt(), '', api.isMysql()));
          return;
        }
        // Enregistrer dans l'historique (sans doublon consécutif)
        if (!history.length || history[history.length - 1] !== trimmed) {
          history.push(trimmed);
          if (history.length > MAX_HISTORY) history = history.slice(-MAX_HISTORY);
          saveHistory(history);
        }
        histCursor = history.length;
        histDraft = '';

        const pText = formatPrompt();
        const isMy = api.isMysql();

        // Directive DELIMITER xx
        const delimMatch = trimmed.match(/^DELIMITER\s+(\S+)$/i);
        if (delimMatch) {
          delimiter = delimMatch[1];
          appendHtml(echoCommand(pText, trimmed, isMy) + '<div class="term-meta is-ok">Délimiteur défini sur « ' + esc(delimiter) + ' »</div>');
          return;
        }

        // Méta-commandes CLI immédiates (sans besoin de « ; »)
        const low = trimmed.toLowerCase();
        if (low === '\\h' || low === 'help' || low === '.help' || low === '?') {
          appendHtml(echoCommand(pText, trimmed, isMy) + printHelp());
          return;
        }
        if (low === '\\c' || low === 'clear' || low === '.clear' || low === 'cls') {
          clearOutput();
          return;
        }
        if (low === '\\s' || low === 'status' || low === '.status') {
          appendHtml(echoCommand(pText, trimmed, isMy) + printStatus());
          return;
        }
        if (low === '\\timing') {
          showTiming = !showTiming;
          appendHtml(echoCommand(pText, trimmed, isMy) + '<div class="term-meta">Timing : ' + (showTiming ? 'ON' : 'OFF') + '</div>');
          return;
        }
        if (low === '\\dt' || low === '.tables') {
          appendHtml(echoCommand(pText, trimmed, isMy) + printTablesList());
          return;
        }
        if (low === '\\dv') {
          appendHtml(echoCommand(pText, trimmed, isMy) + printViewsList());
          return;
        }
        if (/^(\\d|\.schema)\b/i.test(trimmed)) {
          const arg = trimmed.replace(/^(\\d|\.schema)\s*/i, '');
          appendHtml(echoCommand(pText, trimmed, isMy) + printDescribeTable(arg));
          return;
        }
        if (low === '\\l' || low === '.databases') {
          busy = true;
          try {
            const res = await api.execSql('SHOW DATABASES;', { source: 'terminal', keepTab: true });
            appendHtml(echoCommand(pText, trimmed, isMy) + renderExecResult(res));
          } finally { busy = false; updatePrompt(); }
          return;
        }
        if (low === 'reset') {
          busy = true;
          try {
            await api.resetActiveDb();
            appendHtml(echoCommand(pText, trimmed, isMy) + '<div class="term-meta is-ok">Base « ' + esc(activeDbName()) + ' » réinitialisée.</div>');
          } finally { busy = false; updatePrompt(); }
          return;
        }
        if (/^(\\i|source)\s+/i.test(trimmed)) {
          const scriptName = trimmed.replace(/^(\\i|source)\s+/i, '').trim().replace(/;+$/, '');
          const code = api.getScriptContent ? api.getScriptContent(scriptName) : null;
          if (code == null) {
            const avail = api.listScripts ? api.listScripts().join(', ') : '';
            appendHtml(echoCommand(pText, trimmed, isMy) + '<div class="term-error">Script introuvable : « ' + esc(scriptName) + ' ».' + (avail ? ' Disponibles : ' + esc(avail) : '') + '</div>');
            return;
          }
          busy = true;
          try {
            const res = await api.execSql(code, { source: 'terminal', keepTab: true });
            appendHtml(echoCommand(pText, trimmed, isMy) + '<div class="term-meta">Exécution de ' + esc(scriptName) + '…</div>' + renderExecResult(res));
          } finally { busy = false; updatePrompt(); }
          return;
        }

        // Commandes mono-ligne classiques acceptées sans point-virgule (comme mysql CLI)
        const autoSemi = /^(use\s+\S+|show\s+(databases|schemas|tables|full\s+tables|views|triggers)|(?:describe|desc)\s+\S+)$/i;
        if (autoSemi.test(trimmed)) {
          busy = true;
          try {
            const res = await api.execSql(trimmed + ';', { source: 'terminal', keepTab: true });
            appendHtml(echoCommand(pText, trimmed, isMy) + renderExecResult(res));
          } finally { busy = false; updatePrompt(); }
          return;
        }
      } else {
        // En cours de saisie multi-ligne : \c annule le buffer comme dans mysql>
        if (trimmed === '\\c') {
          appendHtml(echoCommand(formatPrompt('->'), '\\c', false) + '<div class="term-meta is-warn">Buffer annulé.</div>');
          bufferLines = [];
          updatePrompt();
          return;
        }
      }

      // Accumuler dans le buffer SQL
      const isFirst = bufferLines.length === 0;
      const linePrompt = isFirst ? formatPrompt() : formatPrompt('->');
      const isMyPrompt = isFirst && api.isMysql();
      bufferLines.push(line);

      const fullRaw = bufferLines.join('\n');
      const state = inspectBufferState(fullRaw, delimiter);
      if (!state.complete) {
        appendHtml(echoCommand(linePrompt, line, isMyPrompt));
        updatePrompt(state.promptType || '->');
        return;
      }

      // Instruction complète prête à exécuter !
      bufferLines = [];
      let sqlToRun = fullRaw.trim();
      const vertical = Boolean(state.vertical);
      if (vertical) sqlToRun = sqlToRun.replace(/\\G\s*$/, ';');
      else if (delimiter !== ';') {
        sqlToRun = 'DELIMITER ' + delimiter + '\n' + sqlToRun + '\nDELIMITER ;';
      }

      // Sauvegarder la commande multi-ligne complète dans l'historique
      const compactHist = fullRaw.replace(/\s+/g, ' ').trim();
      if (compactHist && (!history.length || history[history.length - 1] !== compactHist)) {
        history.push(compactHist);
        if (history.length > MAX_HISTORY) history = history.slice(-MAX_HISTORY);
        saveHistory(history);
      }
      histCursor = history.length;

      busy = true;
      try {
        const res = await api.execSql(sqlToRun, { source: 'terminal', keepTab: true });
        appendHtml(echoCommand(linePrompt, line, isMyPrompt) + renderExecResult(res, { vertical: vertical }));
      } finally {
        busy = false;
        updatePrompt();
      }
    }

    function getCompletionCandidates(val) {
      const m = val.match(/(?:^|[\s,(;])([\\.\w]+(?:\.[\w]*)?)$/);
      const token = m ? m[1] : '';
      const lower = token.toLowerCase();

      // Complétion script après \i ou source
      if (/^(\\i|source)\s+\S*$/i.test(val) && api.listScripts) {
        const arg = val.replace(/^(\\i|source)\s+/i, '').toLowerCase();
        return {
          token: val.replace(/^(\\i|source)\s+/i, ''),
          items: api.listScripts().filter(function (s) { return s.toLowerCase().startsWith(arg); })
        };
      }

      // Complétion base après USE
      if (/^use\s+\S*$/i.test(val) && api.listDatabases) {
        const arg = val.replace(/^use\s+/i, '').toLowerCase();
        return {
          token: val.replace(/^use\s+/i, ''),
          items: api.listDatabases().filter(function (d) { return d.toLowerCase().startsWith(arg); })
        };
      }

      // Complétion table.colonne
      const dotIdx = token.indexOf('.');
      const tables = api.getTables();
      if (dotIdx > 0) {
        const tblName = token.slice(0, dotIdx).toLowerCase();
        const colPrefix = token.slice(dotIdx + 1).toLowerCase();
        const tbl = tables.find(function (t) { return t.name.toLowerCase() === tblName; });
        if (tbl) {
          return {
            token: token.slice(dotIdx + 1),
            items: (tbl.columns || []).map(function (c) { return c.name; }).filter(function (c) {
              return c.toLowerCase().startsWith(colPrefix);
            })
          };
        }
      }

      const pool = new Set();
      if (!val.trim() || token.startsWith('\\') || token.startsWith('.')) {
        META_CMDS.forEach(function (c) { pool.add(c); });
      }
      tables.forEach(function (t) {
        pool.add(t.name);
        (t.columns || []).forEach(function (c) { pool.add(c.name); });
      });
      if (api.listDatabases) api.listDatabases().forEach(function (d) { pool.add(d); });
      KW_COMPLETIONS.forEach(function (k) { pool.add(k); });

      const items = Array.from(pool).filter(function (it) {
        return !lower || it.toLowerCase().startsWith(lower);
      }).sort(function (a, b) { return a.length - b.length || a.localeCompare(b); });

      return { token: token, items: items };
    }

    function applyTabCompletion() {
      if (!inputEl) return;
      const val = inputEl.value;
      const res = getCompletionCandidates(val);
      if (!res.items.length) { hideSuggestions(); return; }
      if (res.items.length === 1) {
        const pick = res.items[0];
        inputEl.value = val.slice(0, val.length - res.token.length) + pick;
        hideSuggestions();
        return;
      }
      // Calcul du plus long préfixe commun
      let lcp = res.items[0];
      for (let i = 1; i < res.items.length; i++) {
        let j = 0;
        while (j < lcp.length && j < res.items[i].length && lcp[j].toLowerCase() === res.items[i][j].toLowerCase()) j++;
        lcp = lcp.slice(0, j);
      }
      if (lcp.length > res.token.length) {
        inputEl.value = val.slice(0, val.length - res.token.length) + lcp;
      }
      showSuggestions(res.items);
    }

    // Bindings DOM
    if (inputEl) {
      inputEl.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (busy) return;
          const v = inputEl.value;
          inputEl.value = '';
          handleLine(v);
          return;
        }
        if (e.key === 'Tab') {
          e.preventDefault();
          applyTabCompletion();
          return;
        }
        if (e.key === 'ArrowUp' && !bufferLines.length) {
          e.preventDefault();
          if (!history.length) return;
          if (histCursor === history.length) histDraft = inputEl.value;
          if (histCursor > 0) histCursor--;
          inputEl.value = history[histCursor] || '';
          hideSuggestions();
          return;
        }
        if (e.key === 'ArrowDown' && !bufferLines.length) {
          e.preventDefault();
          if (histCursor < history.length) histCursor++;
          inputEl.value = histCursor === history.length ? histDraft : (history[histCursor] || '');
          hideSuggestions();
          return;
        }
        if (e.ctrlKey && e.key.toLowerCase() === 'c') {
          const sel = window.getSelection ? String(window.getSelection()) : '';
          if (sel) return; // laisser copier le texte sélectionné
          e.preventDefault();
          const cur = inputEl.value;
          if (cur || bufferLines.length) {
            appendHtml(echoCommand(bufferLines.length ? formatPrompt('->') : formatPrompt(), cur + '^C', !bufferLines.length && api.isMysql()));
            inputEl.value = '';
            bufferLines = [];
            updatePrompt();
            hideSuggestions();
          }
          return;
        }
        if (e.ctrlKey && e.key.toLowerCase() === 'l') {
          e.preventDefault();
          clearOutput();
          return;
        }
        if (e.key === 'Escape') {
          hideSuggestions();
        }
      });
      inputEl.addEventListener('input', function () {
        if (suggestEl && !suggestEl.hidden) hideSuggestions();
      });
    }

    if (suggestEl) {
      suggestEl.addEventListener('click', function (e) {
        const chip = e.target.closest('[data-term-pick]');
        if (!chip || !inputEl) return;
        const val = inputEl.value;
        const res = getCompletionCandidates(val);
        inputEl.value = val.slice(0, val.length - res.token.length) + chip.dataset.termPick + ' ';
        hideSuggestions();
        inputEl.focus();
      });
    }

    if (panelEl) {
      panelEl.addEventListener('click', function (e) {
        if (e.target.closest('button') || e.target.closest('input')) return;
        const sel = window.getSelection ? String(window.getSelection()) : '';
        if (!sel && inputEl) inputEl.focus();
      });
    }

    const btnHelp = JA.$('#btn-term-help');
    if (btnHelp) btnHelp.addEventListener('click', function () { handleLine('\\h'); if (inputEl) inputEl.focus(); });
    const btnTables = JA.$('#btn-term-tables');
    if (btnTables) btnTables.addEventListener('click', function () { handleLine('\\dt'); if (inputEl) inputEl.focus(); });
    const btnClear = JA.$('#btn-term-clear');
    if (btnClear) btnClear.addEventListener('click', function () { clearOutput(); if (inputEl) inputEl.focus(); });

    return {
      printBanner: printBanner,
      updatePrompt: function () { updatePrompt(bufferLines.length ? '->' : ''); },
      clear: clearOutput,
      runCommand: function (cmd) { return handleLine(cmd); },
      focus: function () { if (inputEl) inputEl.focus(); },
      logNotice: function (msg, kind) {
        appendHtml('<div class="term-meta' + (kind ? ' is-' + kind : '') + '">' + esc(msg) + '</div>');
      }
    };
  };
})(window.JA = window.JA || {});
