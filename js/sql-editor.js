/* ==========================================================================
   Bases de Données — Éditeur SQL Monaco + SQL LSP (Completions, Snippets,
   Hover Schéma, Diagnostics SQLite en direct) + fallback textarea synchro.
   Même qualité et intégration thème/police que js/editor.js (Java Academy).
   ========================================================================== */
(function (JA) {
  'use strict';

  function cssHex(styles, name, fallback) {
    const value = (styles.getPropertyValue(name) || '').trim().replace(/^#/, '');
    return /^[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : fallback;
  }

  function isLightHex(hex) {
    const n = parseInt(hex, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.6;
  }

  function applySiteTheme(monaco) {
    const styles = getComputedStyle(document.documentElement);
    const hex = function (name, fallback) { return cssHex(styles, name, fallback); };

    const surface = hex('--surface', '11141b');
    const elevated = hex('--surface-elevated', '181c26');
    const text = hex('--text', 'eceff4');
    const secondary = hex('--text-secondary', '9ea8b8');
    const muted = hex('--text-muted', '7d8799');
    const accent = hex('--accent', '4f8ef7');
    const colorEnabled = document.documentElement.dataset.codeColor !== 'off';
    const kw = colorEnabled ? hex('--tok-kw', accent) : text;
    const type = colorEnabled ? hex('--tok-type', secondary) : text;
    const str = colorEnabled ? hex('--tok-str', text) : text;
    const num = colorEnabled ? hex('--tok-num', text) : text;
    const comment = hex('--tok-comment', muted);

    monaco.editor.defineTheme('bdd-academy-site', {
      base: isLightHex(surface) ? 'vs' : 'vs-dark',
      inherit: true,
      rules: [
        { token: '', foreground: text, background: surface },
        { token: 'comment', foreground: comment, fontStyle: 'italic' },
        { token: 'keyword', foreground: kw, fontStyle: colorEnabled ? 'bold' : '' },
        { token: 'predefined', foreground: type },
        { token: 'type', foreground: type },
        { token: 'string', foreground: str },
        { token: 'number', foreground: num },
        { token: 'operator', foreground: colorEnabled ? kw : secondary },
        { token: 'delimiter', foreground: muted },
        { token: 'identifier', foreground: text }
      ],
      colors: {
        'editor.background': '#' + surface,
        'editor.foreground': '#' + text,
        'editor.lineHighlightBackground': '#' + elevated,
        'editor.lineHighlightBorder': '#00000000',
        'editorLineNumber.foreground': '#' + muted + '80',
        'editorLineNumber.activeForeground': '#' + secondary,
        'editorCursor.foreground': '#' + accent,
        'editor.selectionBackground': '#' + accent + '33',
        'editor.inactiveSelectionBackground': '#' + text + '12',
        'editorIndentGuide.background1': '#' + text + '0c',
        'editorIndentGuide.activeBackground1': '#' + text + '1e',
        'editorSuggestWidget.background': '#' + elevated,
        'editorSuggestWidget.border': '#' + text + '1c',
        'editorSuggestWidget.selectedBackground': '#' + accent + '29',
        'editorSuggestWidget.foreground': '#' + text,
        'editorSuggestWidget.highlightForeground': '#' + accent,
        'editorHoverWidget.background': '#' + elevated,
        'editorHoverWidget.border': '#' + text + '1c',
        'editorWidget.background': '#' + elevated,
        'editorWidget.border': '#' + text + '1c',
        'scrollbarSlider.background': '#' + text + '14',
        'scrollbarSlider.hoverBackground': '#' + text + '24'
      }
    });
    monaco.editor.setTheme('bdd-academy-site');
  }

  /* --------------------------- SQL Snippets & LSP -------------------------- */
  const SQL_SNIPPETS = [
    { label: 'sel', detail: 'SELECT … FROM … WHERE', body: 'SELECT ${1:*}\nFROM ${2:table}\nWHERE ${3:condition}\nORDER BY ${4:colonne};' },
    { label: 'selj', detail: 'SELECT avec INNER JOIN', body: 'SELECT ${1:a.*, b.*}\nFROM ${2:table_a} ${3:a}\nINNER JOIN ${4:table_b} ${5:b} ON ${3:a}.${6:id} = ${5:b}.${6:id};' },
    { label: 'sellj', detail: 'SELECT avec LEFT JOIN (orphelins)', body: 'SELECT ${1:a.*}\nFROM ${2:table_a} ${3:a}\nLEFT JOIN ${4:table_b} ${5:b} ON ${3:a}.${6:id} = ${5:b}.${6:id}\nWHERE ${5:b}.${6:id} IS NULL;' },
    { label: 'selg', detail: 'SELECT avec GROUP BY + HAVING', body: 'SELECT ${1:colonne}, COUNT(*) AS ${2:total}\nFROM ${3:table}\nGROUP BY ${1:colonne}\nHAVING COUNT(*) > ${4:1}\nORDER BY ${2:total} DESC;' },
    { label: 'subq', detail: 'Sous-requête WHERE IN', body: 'SELECT ${1:*}\nFROM ${2:table}\nWHERE ${3:colonne} IN (\n  SELECT ${4:colonne}\n  FROM ${5:autre_table}\n  WHERE ${6:condition}\n);' },
    { label: 'cte', detail: 'Expression de table commune (WITH)', body: 'WITH ${1:vue_temp} AS (\n  SELECT ${2:*}\n  FROM ${3:table}\n)\nSELECT *\nFROM ${1:vue_temp};' },
    { label: 'crt', detail: 'CREATE TABLE (clé primaire)', body: 'CREATE TABLE ${1:nom_table} (\n  id_${1:nom_table} INTEGER PRIMARY KEY,\n  ${2:nom} VARCHAR(60) NOT NULL,\n  ${3:valeur} DECIMAL(10,2) DEFAULT 0\n);' },
    { label: 'crtfk', detail: 'CREATE TABLE avec clé étrangère (FK)', body: 'CREATE TABLE ${1:enfant} (\n  id_${1:enfant} INTEGER PRIMARY KEY,\n  id_${2:parent} INTEGER NOT NULL REFERENCES ${2:parent}(id_${2:parent}),\n  ${3:libelle} VARCHAR(80) NOT NULL\n);' },
    { label: 'ins', detail: 'INSERT INTO … VALUES', body: "INSERT INTO ${1:table} (${2:col1, col2})\nVALUES (${3:'val1', 'val2'});" },
    { label: 'upd', detail: 'UPDATE … SET … WHERE', body: 'UPDATE ${1:table}\nSET ${2:colonne} = ${3:valeur}\nWHERE ${4:condition};' },
    { label: 'del', detail: 'DELETE FROM … WHERE', body: 'DELETE FROM ${1:table}\nWHERE ${2:condition};' },
    { label: 'alt', detail: 'ALTER TABLE ADD COLUMN', body: 'ALTER TABLE ${1:table}\nADD COLUMN ${2:colonne} ${3:VARCHAR(50)};' },
    { label: 'idx', detail: 'CREATE INDEX', body: 'CREATE INDEX idx_${1:table}_${2:colonne}\nON ${1:table}(${2:colonne});' },
    { label: 'view', detail: 'CREATE VIEW', body: 'CREATE VIEW v_${1:nom} AS\nSELECT ${2:*}\nFROM ${3:table};' },
    { label: 'exp', detail: 'EXPLAIN QUERY PLAN', body: 'EXPLAIN QUERY PLAN\n${1:SELECT * FROM table};' },
    { label: 'case', detail: 'Expression CASE WHEN', body: "CASE\n  WHEN ${1:condition} THEN ${2:'A'}\n  ELSE ${3:'B'}\nEND" },
    { label: 'trg', detail: 'CREATE TRIGGER AFTER INSERT', body: 'CREATE TRIGGER trg_${1:table}_ai\nAFTER INSERT ON ${1:table}\nBEGIN\n  ${2:-- action}\nEND;' }
  ];

  const SQL_FUNCTIONS = [
    { name: 'COUNT', sig: 'COUNT(${1:*})', doc: 'Compte le nombre de lignes ou de valeurs non NULL.' },
    { name: 'SUM', sig: 'SUM(${1:colonne})', doc: 'Calcule la somme des valeurs numériques.' },
    { name: 'AVG', sig: 'AVG(${1:colonne})', doc: 'Calcule la moyenne arithmétique.' },
    { name: 'MIN', sig: 'MIN(${1:colonne})', doc: 'Retourne la valeur minimale.' },
    { name: 'MAX', sig: 'MAX(${1:colonne})', doc: 'Retourne la valeur maximale.' },
    { name: 'ROUND', sig: 'ROUND(${1:expr}, ${2:2})', doc: 'Arrondit un nombre à N décimales.' },
    { name: 'COALESCE', sig: 'COALESCE(${1:col}, ${2:defaut})', doc: 'Retourne le premier argument non NULL.' },
    { name: 'UPPER', sig: 'UPPER(${1:texte})', doc: 'Convertit une chaîne en majuscules.' },
    { name: 'LOWER', sig: 'LOWER(${1:texte})', doc: 'Convertit une chaîne en minuscules.' },
    { name: 'LENGTH', sig: 'LENGTH(${1:texte})', doc: 'Longueur d’une chaîne de caractères.' },
    { name: 'SUBSTR', sig: 'SUBSTR(${1:texte}, ${2:1}, ${3:5})', doc: 'Extrait une sous-chaîne.' }
  ];

  const SQL_KEYWORDS = [
    'SELECT', 'FROM', 'WHERE', 'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'CROSS JOIN', 'ON',
    'GROUP BY', 'HAVING', 'ORDER BY', 'ASC', 'DESC', 'LIMIT', 'OFFSET', 'DISTINCT', 'AS',
    'AND', 'OR', 'NOT', 'IN', 'BETWEEN', 'LIKE', 'IS NULL', 'IS NOT NULL', 'EXISTS', 'UNION', 'UNION ALL',
    'CREATE TABLE', 'PRIMARY KEY', 'FOREIGN KEY', 'REFERENCES', 'NOT NULL', 'UNIQUE', 'DEFAULT', 'CHECK',
    'ON UPDATE CASCADE', 'ON DELETE RESTRICT', 'ON DELETE CASCADE',
    'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM', 'DROP TABLE', 'ALTER TABLE',
    'CREATE INDEX', 'CREATE VIEW', 'EXPLAIN QUERY PLAN', 'BEGIN TRANSACTION', 'COMMIT', 'ROLLBACK'
  ];

  let sqlProvidersRegistered = false;
  let schemaProvider = function () { return { tables: [], relations: [], counts: {} }; };

  function parseAliases(sql, tables) {
    const map = {};
    const byLower = {};
    tables.forEach(function (t) { byLower[t.name.toLowerCase()] = t; map[t.name.toLowerCase()] = t; });
    const re = /\b(?:from|join|update|into)\s+([A-Za-z_]\w*)(?:\s+(?:as\s+)?([A-Za-z_]\w*))?/gi;
    let m;
    while ((m = re.exec(sql)) !== null) {
      const tbl = byLower[m[1].toLowerCase()];
      if (tbl && m[2]) {
        const alias = m[2].toLowerCase();
        if (!/^(where|on|join|inner|left|right|group|order|having|set|values|limit|union)$/i.test(alias)) {
          map[alias] = tbl;
        }
      }
    }
    return map;
  }

  function tableDocMarkdown(tbl, count) {
    const header = '**Table `' + tbl.name + '`**' + (count != null ? ' (' + count + ' ligne' + (count > 1 ? 's' : '') + ')' : '');
    const rows = (tbl.columns || []).map(function (c) {
      const tag = c.key ? ' `' + c.key + '`' : '';
      const ref = c.ref ? ' → `' + c.ref + '`' : '';
      return '- `' + c.name + '` : ' + (c.type || 'TEXT') + tag + ref;
    });
    return header + '\n\n' + rows.join('\n');
  }

  function registerSqlLspProviders(monaco) {
    if (sqlProvidersRegistered) return;
    sqlProvidersRegistered = true;

    monaco.languages.registerCompletionItemProvider('sql', {
      triggerCharacters: ['.', ' '],
      provideCompletionItems: function (model, position) {
        const info = schemaProvider();
        const tables = info.tables || [];
        const rels = info.relations || [];
        const counts = info.counts || {};
        const fullSql = model.getValue();
        const lineUntil = model.getLineContent(position.lineNumber).slice(0, position.column - 1);
        const word = model.getWordUntilPosition(position);
        const range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn
        };

        const aliases = parseAliases(fullSql, tables);
        const suggestions = [];

        // 1. Dot-completion : alias.col ou table.col
        const dotMatch = lineUntil.match(/([A-Za-z_]\w*)\.([A-Za-z_0-9]*)$/);
        if (dotMatch) {
          const tbl = aliases[dotMatch[1].toLowerCase()];
          if (tbl) {
            (tbl.columns || []).forEach(function (c, idx) {
              suggestions.push({
                label: c.name,
                kind: monaco.languages.CompletionItemKind.Field,
                detail: (c.key ? '[' + c.key + '] ' : '') + (c.type || 'TEXT') + (c.ref ? ' → ' + c.ref : ''),
                documentation: { value: '**`' + tbl.name + '.' + c.name + '`** (' + (c.type || 'TEXT') + ')' + (c.ref ? '\n\nClé étrangère vers `' + c.ref + '`' : '') },
                insertText: c.name,
                sortText: '0' + String(idx).padStart(2, '0'),
                range: range
              });
            });
            return { suggestions: suggestions };
          }
        }

        // 2. Auto-suggestion condition JOIN après "JOIN table [alias] ON "
        const onMatch = lineUntil.match(/\bjoin\s+([A-Za-z_]\w*)(?:\s+(?:as\s+)?([A-Za-z_]\w*))?\s+on\s+([A-Za-z_0-9.]*)$/i);
        if (onMatch) {
          const joinTbl = onMatch[1].toLowerCase();
          const joinAlias = onMatch[2] || onMatch[1];
          rels.forEach(function (r) {
            const fromL = r.fromTable.toLowerCase();
            const toL = r.toTable.toLowerCase();
            if (fromL === joinTbl || toL === joinTbl) {
              const otherL = fromL === joinTbl ? toL : fromL;
              const otherCol = fromL === joinTbl ? r.toCol : r.fromCol;
              const thisCol = fromL === joinTbl ? r.fromCol : r.toCol;
              let otherAlias = fromL === joinTbl ? r.toTable : r.fromTable;
              Object.keys(aliases).forEach(function (a) {
                if (aliases[a].name.toLowerCase() === otherL && a !== otherL) otherAlias = a;
              });
              const expr = otherAlias + '.' + otherCol + ' = ' + joinAlias + '.' + thisCol;
              suggestions.push({
                label: expr,
                kind: monaco.languages.CompletionItemKind.Reference,
                detail: 'Jointure FK automatique',
                insertText: expr,
                sortText: '00',
                range: range
              });
            }
          });
          if (suggestions.length) return { suggestions: suggestions };
        }

        const beforeWord = lineUntil.slice(0, Math.max(0, lineUntil.length - (word.word ? word.word.length : 0))).trim().toUpperCase();
        const expectsTable = /\b(FROM|JOIN|INTO|UPDATE|TABLE)$/.test(beforeWord);

        // 3. Tables de la base active
        tables.forEach(function (tbl) {
          const n = counts[tbl.name];
          suggestions.push({
            label: tbl.name,
            kind: monaco.languages.CompletionItemKind.Struct,
            detail: 'Table' + (n != null ? ' · ' + n + ' lig.' : ''),
            documentation: { value: tableDocMarkdown(tbl, n) },
            insertText: tbl.name,
            sortText: expectsTable ? '00_' + tbl.name : '20_' + tbl.name,
            range: range
          });
        });

        if (!expectsTable) {
          // 4. Colonnes des tables actives
          const seenCols = new Set();
          tables.forEach(function (tbl) {
            (tbl.columns || []).forEach(function (c) {
              if (seenCols.has(c.name)) return;
              seenCols.add(c.name);
              suggestions.push({
                label: c.name,
                kind: monaco.languages.CompletionItemKind.Field,
                detail: tbl.name + ' · ' + (c.key ? '[' + c.key + '] ' : '') + (c.type || 'TEXT'),
                insertText: c.name,
                sortText: '15_' + c.name,
                range: range
              });
            });
          });

          // 5. Snippets SQL (tabstops Monaco natifs)
          SQL_SNIPPETS.forEach(function (sn) {
            suggestions.push({
              label: sn.label,
              kind: monaco.languages.CompletionItemKind.Snippet,
              detail: sn.detail,
              documentation: { value: '```sql\n' + sn.body.replace(/\$\{\d+:([^}]+)\}/g, '$1') + '\n```' },
              insertText: sn.body,
              insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
              sortText: '10_' + sn.label,
              range: range
            });
          });

          // 6. Fonctions SQL
          SQL_FUNCTIONS.forEach(function (fn) {
            suggestions.push({
              label: fn.name,
              kind: monaco.languages.CompletionItemKind.Function,
              detail: 'Fonction SQL',
              documentation: { value: fn.doc },
              insertText: fn.sig,
              insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
              sortText: '25_' + fn.name,
              range: range
            });
          });

          // 7. Mots-clés SQL
          SQL_KEYWORDS.forEach(function (kw) {
            suggestions.push({
              label: kw,
              kind: monaco.languages.CompletionItemKind.Keyword,
              detail: 'Mot-clé SQL',
              insertText: kw,
              sortText: '30_' + kw,
              range: range
            });
          });
        }

        return { suggestions: suggestions };
      }
    });

    monaco.languages.registerHoverProvider('sql', {
      provideHover: function (model, position) {
        const word = model.getWordAtPosition(position);
        if (!word || !word.word) return null;
        const token = word.word.toLowerCase();
        const info = schemaProvider();
        const tables = info.tables || [];
        const counts = info.counts || {};

        const tbl = tables.find(function (t) { return t.name.toLowerCase() === token; });
        if (tbl) {
          return {
            range: new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn),
            contents: [{ value: tableDocMarkdown(tbl, counts[tbl.name]) }]
          };
        }

        const matches = [];
        tables.forEach(function (t) {
          (t.columns || []).forEach(function (c) {
            if (c.name.toLowerCase() === token) {
              matches.push('**`' + t.name + '.' + c.name + '`** : `' + (c.type || 'TEXT') + '`' + (c.key ? ' · `' + c.key + '`' : '') + (c.ref ? ' → `' + c.ref + '`' : ''));
            }
          });
        });
        if (matches.length) {
          return {
            range: new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn),
            contents: [{ value: matches.join('\n\n') }]
          };
        }
        return null;
      }
    });
  }

  /* --------------------------- Création de l'éditeur ----------------------- */
  JA.createSqlEditor = function (opts) {
    opts = opts || {};
    if (typeof opts.getSchema === 'function') schemaProvider = opts.getSchema;

    const monacoContainer = JA.$('#monaco-container');
    const fallbackWrap = JA.$('#fallback-editor-wrap');
    const textarea = JA.$('#code-editor');
    const gutter = JA.$('#editor-gutter');

    let monacoApi = null;
    let monacoEditor = null;
    let currentValue = opts.initialValue || '';
    let suppressChange = false;

    function syncFallbackGutter() {
      if (!gutter || !textarea) return;
      const n = textarea.value.split('\n').length;
      if (gutter.dataset.lines !== String(n)) {
        gutter.dataset.lines = String(n);
        let nums = '';
        for (let i = 1; i <= n; i++) nums += i + '\n';
        gutter.textContent = nums;
      }
      gutter.scrollTop = textarea.scrollTop;
    }

    function notifyCursor(ln, col) {
      const curEl = JA.$('#pg-cursor');
      if (curEl) curEl.textContent = 'Ln ' + ln + ', Col ' + col;
    }

    function updateFallbackCursor() {
      if (!textarea) return;
      const before = textarea.value.slice(0, textarea.selectionStart || 0).split('\n');
      notifyCursor(before.length, before[before.length - 1].length + 1);
    }

    // Fallback textarea bindings
    if (textarea) {
      textarea.value = currentValue;
      syncFallbackGutter();
      textarea.addEventListener('input', function () {
        currentValue = textarea.value;
        syncFallbackGutter();
        updateFallbackCursor();
        if (opts.onChange) opts.onChange(currentValue);
      });
      textarea.addEventListener('scroll', syncFallbackGutter);
      ['keyup', 'click', 'select'].forEach(function (ev) { textarea.addEventListener(ev, updateFallbackCursor); });
      textarea.addEventListener('keydown', function (e) {
        if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          const s = textarea.selectionStart;
          const end = textarea.selectionEnd;
          textarea.setRangeText('  ', s, end, 'end');
          currentValue = textarea.value;
          if (opts.onChange) opts.onChange(currentValue);
        }
      });
    }

    const wrapper = {
      getValue: function () {
        return monacoEditor ? monacoEditor.getValue() : (textarea ? textarea.value : currentValue);
      },
      setValue: function (val) {
        currentValue = String(val || '');
        if (monacoEditor) {
          suppressChange = true;
          monacoEditor.setValue(currentValue);
          suppressChange = false;
        }
        if (textarea) {
          textarea.value = currentValue;
          syncFallbackGutter();
        }
      },
      getSelectedText: function () {
        if (monacoEditor) {
          const sel = monacoEditor.getSelection();
          if (sel && !sel.isEmpty()) return monacoEditor.getModel().getValueInRange(sel);
          return '';
        }
        if (textarea && textarea.selectionStart !== textarea.selectionEnd) {
          return textarea.value.slice(textarea.selectionStart, textarea.selectionEnd);
        }
        return '';
      },
      insertText: function (text) {
        if (monacoEditor && monacoApi) {
          const sel = monacoEditor.getSelection();
          monacoEditor.executeEdits('bdd-insert', [{ range: sel, text: text, forceMoveMarkers: true }]);
          monacoEditor.focus();
          return;
        }
        if (textarea) {
          const s = textarea.selectionStart;
          const e = textarea.selectionEnd;
          textarea.setRangeText(text, s, e, 'end');
          textarea.focus();
          currentValue = textarea.value;
          syncFallbackGutter();
          if (opts.onChange) opts.onChange(currentValue);
        }
      },
      focus: function () {
        if (monacoEditor) monacoEditor.focus();
        else if (textarea) textarea.focus();
      },
      layout: function () {
        if (monacoEditor) monacoEditor.layout();
      },
      setTheme: function () {
        if (monacoApi) applySiteTheme(monacoApi);
      },
      setFont: function () {
        if (!monacoEditor) return;
        const spec = JA.getMonoFontSpec ? JA.getMonoFontSpec() : { stack: "'IBM Plex Mono', monospace", ligatures: false };
        monacoEditor.updateOptions({
          fontFamily: spec.stack,
          fontLigatures: Boolean(spec.ligatures),
          fontSize: JA.state.editorFontSize || 13
        });
      },
      setDiagnostics: function (markers) {
        if (!monacoApi || !monacoEditor) return;
        const model = monacoEditor.getModel();
        if (!model) return;
        const mapped = (markers || []).map(function (m) {
          return {
            severity: monacoApi.MarkerSeverity.Error,
            message: m.message,
            startLineNumber: Math.max(1, m.line || 1),
            endLineNumber: Math.max(1, m.line || 1),
            startColumn: 1,
            endColumn: Math.max(2, model.getLineMaxColumn(Math.min(model.getLineCount(), Math.max(1, m.line || 1))))
          };
        });
        monacoApi.editor.setModelMarkers(model, 'sql-lsp', mapped);
      }
    };

    // Initialisation asynchrone de Monaco Editor (exactement comme Java Academy)
    if (monacoContainer && typeof window.require === 'function' && window.require.config) {
      try {
        window.require.config({ paths: { vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs' } });
        window.require(['vs/editor/editor.main'], function (monaco) {
          monacoApi = monaco;
          applySiteTheme(monaco);
          registerSqlLspProviders(monaco);

          const spec = JA.getMonoFontSpec ? JA.getMonoFontSpec() : { stack: "'IBM Plex Mono', monospace", ligatures: false };
          monacoEditor = monaco.editor.create(monacoContainer, {
            value: currentValue,
            language: 'sql',
            theme: 'bdd-academy-site',
            fontFamily: spec.stack,
            fontLigatures: Boolean(spec.ligatures),
            fontSize: JA.state.editorFontSize || 13,
            lineHeight: 22,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 2,
            insertSpaces: true,
            quickSuggestions: { other: true, comments: false, strings: false },
            suggestOnTriggerCharacters: true,
            snippetSuggestions: 'top',
            wordBasedSuggestions: 'off',
            padding: { top: 12, bottom: 16 },
            renderLineHighlight: 'line',
            overviewRulerBorder: false,
            scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 }
          });

          if (fallbackWrap) fallbackWrap.classList.add('hidden');
          monacoContainer.classList.remove('hidden');

          monacoEditor.onDidChangeModelContent(function () {
            if (suppressChange) return;
            currentValue = monacoEditor.getValue();
            if (opts.onChange) opts.onChange(currentValue);
          });

          monacoEditor.onDidChangeCursorPosition(function (ev) {
            notifyCursor(ev.position.lineNumber, ev.position.column);
          });

          monacoEditor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, function () {
            if (JA.runCode) JA.runCode();
          });

          if (opts.onReady) opts.onReady(wrapper);
        }, function () {
          if (fallbackWrap) fallbackWrap.classList.remove('hidden');
        });
      } catch (_e) {
        if (fallbackWrap) fallbackWrap.classList.remove('hidden');
      }
    } else if (fallbackWrap) {
      fallbackWrap.classList.remove('hidden');
    }

    JA.runtime.editor = wrapper;
    return wrapper;
  };
})(window.JA = window.JA || {});
