/* ==========================================================================
   SQL Engine — découpage d'instructions, exécution et comparaison de résultats.
   Aucune dépendance DOM : utilisable dans le navigateur (window.SqlEngine) et
   dans Node (module.exports) pour les tests.

   Moteurs d'exécution, par ordre de préférence :
     1. « sqljs »  : SQLite compilé en WebAssembly (vendor/sqljs/sql-wasm.js),
                     100 % hors ligne, fonctionne aussi dans Tauri (desktop/dist).
     2. « server » : endpoint local POST /api/sql (node:sqlite) de server.js.
   Les deux exposent la même interface : init / run / reset.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.SqlEngine = factory(root);
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  const MAX_ROWS = 500;

  /* ------------------------------ Découpage SQL ------------------------------ */
  /** Découpe un script en instructions (guillemets, commentaires, CREATE TRIGGER … BEGIN … END, DELIMITER). */
  function splitStatements(sql, opts) {
    const mysql = Boolean(opts && opts.mysql); // commentaires # et échappements \
    const src = String(sql || '');
    const out = [];
    let buf = '';
    let i = 0;
    let beginDepth = 0;
    let delimiter = ';'; // modifié par la directive client MySQL « DELIMITER xx »

    function flush() {
      const text = buf.trim();
      buf = '';
      if (!text) return;
      if (!stripComments(text).trim()) return; // uniquement des commentaires
      out.push(text);
    }

    while (i < src.length) {
      const ch = src[i];
      const next = src[i + 1];

      if (delimiter !== ';' && src.startsWith(delimiter, i)) {
        flush();
        beginDepth = 0;
        i += delimiter.length;
        continue;
      }
      if (ch === '-' && next === '-') {
        const end = src.indexOf('\n', i);
        const stop = end === -1 ? src.length : end;
        buf += src.slice(i, stop);
        i = stop;
        continue;
      }
      if (mysql && ch === '#') {
        const end = src.indexOf('\n', i);
        i = end === -1 ? src.length : end;
        continue;
      }
      if (ch === '/' && next === '*') {
        const end = src.indexOf('*/', i + 2);
        const stop = end === -1 ? src.length : end + 2;
        buf += src.slice(i, stop);
        i = stop;
        continue;
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        let j = i + 1;
        while (j < src.length) {
          if (mysql && ch !== '`' && src[j] === '\\') { j += 2; continue; }
          if (src[j] === ch) {
            if (src[j + 1] === ch) { j += 2; continue; }
            break;
          }
          j++;
        }
        buf += src.slice(i, j + 1);
        i = j + 1;
        continue;
      }
      if (ch === '[' && !mysql) {
        const end = src.indexOf(']', i);
        const stop = end === -1 ? src.length : end + 1;
        buf += src.slice(i, stop);
        i = stop;
        continue;
      }
      if (/[A-Za-z_]/.test(ch) && (i === 0 || !/[A-Za-z0-9_]/.test(src[i - 1]))) {
        let j = i;
        while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
        const word = src.slice(i, j).toUpperCase();
        if (word === 'DELIMITER' && !stripComments(buf).trim()) {
          const end = src.indexOf('\n', j);
          const stop = end === -1 ? src.length : end;
          const value = src.slice(j, stop).trim();
          if (value) {
            delimiter = value.split(/\s+/)[0];
            buf = '';
            i = stop;
            continue;
          }
        }
        if (word === 'BEGIN' && /\bTRIGGER\b/i.test(stripComments(buf))) beginDepth++;
        else if (word === 'CASE' && beginDepth > 0) beginDepth++;
        else if (word === 'END' && beginDepth > 0) beginDepth--;
        buf += src.slice(i, j);
        i = j;
        continue;
      }
      if (ch === ';' && delimiter === ';' && beginDepth === 0) {
        buf += ch;
        flush();
        i++;
        continue;
      }
      buf += ch;
      i++;
    }
    flush();
    return out;
  }

  function stripComments(sql) {
    return String(sql || '').replace(/--[^\n]*/g, ' ').replace(/\/\*[\s\S]*?\*\//g, ' ');
  }

  /** Extrait les instructions avec leurs offsets exacts [start, end] dans le texte source. */
  function splitStatementsWithRanges(sql, opts) {
    const mysql = Boolean(opts && opts.mysql);
    const src = String(sql || '');
    const out = [];
    let buf = '';
    let startIdx = 0;
    let i = 0;
    let beginDepth = 0;
    let delimiter = ';';

    function flush(endIdx) {
      const text = buf.trim();
      const rawStart = startIdx;
      buf = '';
      startIdx = endIdx;
      if (!text) return;
      if (!stripComments(text).trim()) return;
      out.push({ text: text, start: rawStart, end: endIdx });
    }

    while (i < src.length) {
      const ch = src[i];
      const next = src[i + 1];

      if (delimiter !== ';' && src.startsWith(delimiter, i)) {
        flush(i + delimiter.length);
        beginDepth = 0;
        i += delimiter.length;
        continue;
      }
      if (ch === '-' && next === '-') {
        const end = src.indexOf('\n', i);
        const stop = end === -1 ? src.length : end;
        buf += src.slice(i, stop);
        i = stop;
        continue;
      }
      if (mysql && ch === '#') {
        const end = src.indexOf('\n', i);
        const stop = end === -1 ? src.length : end;
        buf += src.slice(i, stop);
        i = stop;
        continue;
      }
      if (ch === '/' && next === '*') {
        const end = src.indexOf('*/', i + 2);
        const stop = end === -1 ? src.length : end + 2;
        buf += src.slice(i, stop);
        i = stop;
        continue;
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        let j = i + 1;
        while (j < src.length) {
          if (mysql && ch !== '`' && src[j] === '\\') { j += 2; continue; }
          if (src[j] === ch) {
            if (src[j + 1] === ch) { j += 2; continue; }
            break;
          }
          j++;
        }
        buf += src.slice(i, j + 1);
        i = j + 1;
        continue;
      }
      if (ch === '[' && !mysql) {
        const end = src.indexOf(']', i);
        const stop = end === -1 ? src.length : end + 1;
        buf += src.slice(i, stop);
        i = stop;
        continue;
      }
      if (/[A-Za-z_]/.test(ch) && (i === 0 || !/[A-Za-z0-9_]/.test(src[i - 1]))) {
        let j = i;
        while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
        const word = src.slice(i, j).toUpperCase();
        if (word === 'DELIMITER' && !stripComments(buf).trim()) {
          const end = src.indexOf('\n', j);
          const stop = end === -1 ? src.length : end;
          const value = src.slice(j, stop).trim();
          if (value) {
            delimiter = value.split(/\s+/)[0];
            buf = '';
            startIdx = stop;
            i = stop;
            continue;
          }
        }
        if (word === 'BEGIN' && /\bTRIGGER\b/i.test(stripComments(buf))) beginDepth++;
        else if (word === 'CASE' && beginDepth > 0) beginDepth++;
        else if (word === 'END' && beginDepth > 0) beginDepth--;
        buf += src.slice(i, j);
        i = j;
        continue;
      }
      if (ch === ';' && delimiter === ';' && beginDepth === 0) {
        buf += ch;
        flush(i + 1);
        i++;
        continue;
      }
      buf += ch;
      i++;
    }
    flush(src.length);
    return out;
  }

  /** Retourne l'instruction SQL sous un offset curseur donné. */
  function statementAtOffset(sql, offset, opts) {
    const list = splitStatementsWithRanges(sql, opts);
    if (!list.length) return '';
    const pos = Math.max(0, Number(offset) || 0);
    for (let i = 0; i < list.length; i++) {
      if (pos >= list[i].start && pos <= list[i].end) return list[i].text;
    }
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].start <= pos) return list[i].text;
    }
    return list[0].text;
  }

  /** Formate proprement un script SQL (clauses structurées, CREATE TABLE indenté, mots-clés majuscules, triggers préservés). */
  function formatSql(sql) {
    const raw = String(sql || '').replace(/\r\n?/g, '\n').trim();
    if (!raw) return '';

    const KW_RE = /\b(select|distinct|from|where|and|or|not|in|is|null|like|ilike|between|exists|as|on|using|join|inner|left|right|full|outer|cross|group|by|having|order|asc|desc|nulls|first|last|limit|offset|union|intersect|except|all|insert|into|values|update|set|delete|returning|with|recursive|create|replace|temporary|temp|table|if|database|schema|view|index|trigger|procedure|function|drop|alter|add|modify|change|rename|to|column|primary|key|foreign|references|unique|default|check|constraint|cascade|restrict|auto_increment|autoincrement|unsigned|engine|charset|collate|begin|commit|rollback|transaction|case|when|then|else|end|use|show|tables|databases|schemas|describe|explain|delimiter|after|before|for|each|row|declare|call)\b/gi;

    function stashLiterals(text, stash) {
      return text.replace(/(--[^\n]*|\/\*[\s\S]*?\*\/|'(?:''|\\.|[^'])*'|"(?:""|\\.|[^"])*"|`(?:``|[^`])*`)/g, function (m) {
        const idx = stash.length;
        stash.push(m);
        return '\u0000' + idx + '\u0000';
      });
    }

    function restoreLiterals(text, stash) {
      return text.replace(/\u0000(\d+)\u0000/g, function (_m, idx) {
        return stash[Number(idx)] || '';
      });
    }

    function splitTopLevel(body, sepChar) {
      const parts = [];
      let cur = '';
      let depth = 0;
      for (let i = 0; i < body.length; i++) {
        const ch = body[i];
        if (ch === '(') depth++;
        else if (ch === ')' && depth > 0) depth--;
        else if (ch === sepChar && depth === 0) {
          parts.push(cur.trim());
          cur = '';
          continue;
        }
        cur += ch;
      }
      if (cur.trim()) parts.push(cur.trim());
      return parts;
    }

    function normalizeSpacing(s) {
      return s
        .replace(/[ \t\n]+/g, ' ')
        .replace(/\s*,\s*/g, ', ')
        .replace(/\(\s+/g, '(')
        .replace(/\s+\)/g, ')')
        .replace(/\s*(<>|!=|<=|>=|=)\s*/g, ' $1 ')
        .replace(/([A-Za-z0-9_)\u0000])\s*([<>])\s*(?=[A-Za-z0-9_(\u0000])/g, '$1 $2 ')
        .replace(KW_RE, function (m) { return m.toUpperCase(); })
        .replace(/[ \t]{2,}/g, ' ')
        .trim();
    }

    function formatCreateTable(maskedStmt) {
      const openIdx = maskedStmt.indexOf('(');
      const closeIdx = maskedStmt.lastIndexOf(')');
      if (openIdx === -1 || closeIdx <= openIdx) return normalizeSpacing(maskedStmt);
      const head = normalizeSpacing(maskedStmt.slice(0, openIdx));
      const inner = maskedStmt.slice(openIdx + 1, closeIdx);
      const tail = normalizeSpacing(maskedStmt.slice(closeIdx + 1));
      const defs = splitTopLevel(inner, ',').map(function (d) { return '  ' + normalizeSpacing(d); });
      return head + ' (\n' + defs.join(',\n') + '\n)' + (tail ? ' ' + tail : '');
    }

    function formatSingleStmt(stmtText) {
      const trimmed = String(stmtText || '').trim();
      if (!trimmed) return '';
      const hasSemi = trimmed.endsWith(';');
      const body = hasSemi ? trimmed.slice(0, -1).trim() : trimmed;
      const stash = [];
      const masked = stashLiterals(body, stash);

      // Commentaires en tête d'instruction préservés sur leurs propres lignes
      const leadingComments = [];
      let work = masked;
      while (/^\s*(\u0000\d+\u0000)\s*/.test(work)) {
        const m = work.match(/^\s*(\u0000(\d+)\u0000)\s*/);
        const tok = stash[Number(m[2])] || '';
        if (!tok.startsWith('--') && !tok.startsWith('/*')) break;
        leadingComments.push(m[1]);
        work = work.slice(m[0].length);
      }
      const prefix = leadingComments.length ? (leadingComments.join('\n') + '\n') : '';

      // Préserver les blocs procéduraux / triggers / DELIMITER sans casser BEGIN..END
      if (/\b(TRIGGER|PROCEDURE|FUNCTION|BEGIN)\b/i.test(work) || /^\s*DELIMITER\b/i.test(work)) {
        const proc = work
          .replace(KW_RE, function (m) { return m.toUpperCase(); })
          .replace(/[ \t]+$/gm, '');
        return restoreLiterals(prefix + proc, stash) + (hasSemi ? ';' : '');
      }

      // CREATE TABLE (...) -> indentation propre des colonnes et contraintes
      if (/^CREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\b/i.test(work)) {
        return restoreLiterals(prefix + formatCreateTable(work), stash) + (hasSemi ? ';' : '');
      }

      let s = normalizeSpacing(work);

      // Clauses majeures au niveau 0 de parenthèses
      const majorClauses = [
        'LEFT OUTER JOIN', 'RIGHT OUTER JOIN', 'FULL OUTER JOIN',
        'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'FULL JOIN', 'CROSS JOIN', 'JOIN',
        'UNION ALL', 'UNION', 'INTERSECT', 'EXCEPT',
        'GROUP BY', 'ORDER BY',
        'FROM', 'WHERE', 'HAVING', 'LIMIT', 'OFFSET', 'VALUES', 'SET', 'RETURNING'
      ];
      const majorRe = new RegExp(
        '\\b(' + majorClauses.map(function (c) { return c.replace(/ /g, '\\s+'); }).join('|') + ')\\b',
        'g'
      );

      // Ne couper les clauses qu'au niveau 0 de parenthèses
      let out = '';
      let pDepth = 0;
      let i = 0;
      while (i < s.length) {
        if (s[i] === '(') { pDepth++; out += '('; i++; continue; }
        if (s[i] === ')') { if (pDepth > 0) pDepth--; out += ')'; i++; continue; }
        if (pDepth === 0) {
          majorRe.lastIndex = i;
          const m = majorRe.exec(s);
          if (m && m.index === i && out.trim().length > 0) {
            const kw = m[1].replace(/\s+/g, ' ');
            // Ne pas couper "SET" dans "ON DELETE SET NULL"
            if (kw === 'SET' && /\bON\s+(?:DELETE|UPDATE)\s*$/i.test(out)) {
              out += kw;
            } else {
              out = out.replace(/[ \t]+$/, '') + '\n' + kw;
            }
            i += m[0].length;
            continue;
          }
        }
        out += s[i];
        i++;
      }

      // Indenter proprement AND/OR dans WHERE/HAVING (hors BETWEEN ... AND ...)
      const lines = out.split('\n').map(function (ln) {
        const t = ln.trim();
        if (/^(WHERE|HAVING)\b/.test(t) && !/\bBETWEEN\b/.test(t)) {
          return t.replace(/\s+\b(AND|OR)\b\s+/g, '\n  $1 ');
        }
        return t;
      });

      return restoreLiterals(prefix + lines.join('\n'), stash) + (hasSemi ? ';' : '');
    }

    // Découper par instructions (conserve DELIMITER et triggers)
    const stmts = splitStatements(raw, { mysql: true });
    if (!stmts.length) return raw;
    return stmts.map(formatSingleStmt).filter(Boolean).join('\n\n') + '\n';
  }

  /** Formate un jeu de résultats en tableau ASCII style client mysql / sqlite3. */
  function formatAsciiTable(columns, rows, opts) {
    opts = opts || {};
    const maxColW = opts.maxColWidth || 42;
    const cols = (columns || []).map(String);
    if (!cols.length) return '';
    const strRows = (rows || []).map(function (r) {
      return cols.map(function (_c, ci) {
        const v = r[ci];
        if (v === null || v === undefined) return 'NULL';
        const s = String(v).replace(/\r?\n/g, ' ');
        return s.length > maxColW ? s.slice(0, maxColW - 1) + '…' : s;
      });
    });
    const isNum = cols.map(function (_c, ci) {
      let seen = false;
      for (let i = 0; i < (rows || []).length; i++) {
        const v = rows[i][ci];
        if (v === null || v === undefined) continue;
        if (typeof v !== 'number') return false;
        seen = true;
      }
      return seen;
    });
    const widths = cols.map(function (c, ci) {
      let w = c.length;
      strRows.forEach(function (r) { if (r[ci].length > w) w = r[ci].length; });
      return Math.min(w, maxColW);
    });
    const sep = '+' + widths.map(function (w) { return '-'.repeat(w + 2); }).join('+') + '+';
    function pad(text, w, right) {
      const gap = Math.max(0, w - text.length);
      return right ? (' '.repeat(gap) + text) : (text + ' '.repeat(gap));
    }
    const header = '| ' + cols.map(function (c, ci) { return pad(c, widths[ci], false); }).join(' | ') + ' |';
    const body = strRows.map(function (r) {
      return '| ' + r.map(function (val, ci) { return pad(val, widths[ci], isNum[ci]); }).join(' | ') + ' |';
    });
    return [sep, header, sep].concat(body, [sep]).join('\n');
  }

  /** Formate un jeu de résultats en vue verticale MySQL (\G). */
  function formatVerticalRecords(columns, rows) {
    const cols = (columns || []).map(String);
    if (!cols.length || !rows || !rows.length) return '';
    const maxLen = cols.reduce(function (m, c) { return Math.max(m, c.length); }, 0);
    return rows.map(function (r, ri) {
      const head = '*************************** ' + (ri + 1) + '. row ***************************';
      const lines = cols.map(function (c, ci) {
        const v = r[ci];
        const pad = ' '.repeat(Math.max(0, maxLen - c.length));
        return pad + c + ': ' + (v === null || v === undefined ? 'NULL' : String(v));
      });
      return head + '\n' + lines.join('\n');
    }).join('\n');
  }

  /** Mot-clé initial de l'instruction (SELECT, INSERT, CREATE…). */
  function statementKind(sql) {
    const m = stripComments(sql).trim().match(/^[A-Za-z]+/);
    return m ? m[0].toUpperCase() : '';
  }

  function isReadOnlyKind(kind) {
    return kind === 'SELECT' || kind === 'EXPLAIN' || kind === 'VALUES' || kind === 'SHOW' || kind === 'DESCRIBE' || kind === 'DESC' || kind === 'PRAGMA';
  }

  const RESERVED_DB_NAMES = new Set(['mysql', 'information_schema', 'performance_schema', 'sys', 'sqlite_master', 'sqlite_temp_master']);

  function unquoteDbIdent(raw) {
    const s = String(raw || '').trim();
    if ((s.startsWith('`') && s.endsWith('`')) || (s.startsWith('"') && s.endsWith('"'))) {
      return s.slice(1, -1).trim();
    }
    return s;
  }

  function isValidDbName(name) {
    return /^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(String(name || ''));
  }

  /** Détecte les commandes de gestion de bases (CREATE/DROP DATABASE, USE, SHOW DATABASES, SELECT DATABASE()). */
  function parseDbCommand(stmt) {
    const clean = stripComments(stmt).trim().replace(/;+\s*$/, '').trim();
    if (!clean) return null;

    let m = clean.match(/^CREATE\s+(DATABASE|SCHEMA)\s+(IF\s+NOT\s+EXISTS\s+)?(`[^`]+`|"[^"]+"|[A-Za-z0-9_$-]+)(?:\s+.*)?$/i);
    if (m) {
      return {
        type: 'create',
        keyword: m[1].toUpperCase(),
        ifNotExists: Boolean(m[2]),
        name: unquoteDbIdent(m[3])
      };
    }

    m = clean.match(/^DROP\s+(DATABASE|SCHEMA)\s+(IF\s+EXISTS\s+)?(`[^`]+`|"[^"]+"|[A-Za-z0-9_$-]+)$/i);
    if (m) {
      return {
        type: 'drop',
        keyword: m[1].toUpperCase(),
        ifExists: Boolean(m[2]),
        name: unquoteDbIdent(m[3])
      };
    }

    m = clean.match(/^USE\s+(`[^`]+`|"[^"]+"|[A-Za-z0-9_$-]+)$/i);
    if (m) {
      return { type: 'use', name: unquoteDbIdent(m[1]) };
    }

    if (/^SHOW\s+(?:DATABASES|SCHEMAS)$/i.test(clean)) {
      return { type: 'show_databases' };
    }

    if (/^SELECT\s+DATABASE\s*\(\s*\)$/i.test(clean)) {
      return { type: 'select_database' };
    }

    return null;
  }

  /* --------------------------- Comparaison de résultats --------------------------- */
  function normCell(v) {
    if (v === null || v === undefined) return 'null:';
    if (typeof v === 'number') return 'n:' + (Math.round(v * 1e6) / 1e6);
    const s = String(v);
    if (s.trim() !== '' && !isNaN(Number(s))) return 'n:' + (Math.round(Number(s) * 1e6) / 1e6);
    return 's:' + s;
  }

  function rowKey(row, indexes) {
    return indexes.map(function (idx) { return normCell(row[idx]); }).join('\u0001');
  }

  /**
   * Compare deux jeux de résultats { columns, rows (tableaux de valeurs) }.
   * Les colonnes sont appariées par nom (insensible à la casse), l'ordre des colonnes est ignoré.
   * ordered=true impose aussi l'ordre des lignes.
   */
  function compareResults(expected, actual, opts) {
    const ordered = Boolean(opts && opts.ordered);
    const eCols = (expected.columns || []).map(function (c) { return String(c).toLowerCase(); });
    const aCols = (actual.columns || []).map(function (c) { return String(c).toLowerCase(); });
    const missingCols = (expected.columns || []).filter(function (_c, i) { return aCols.indexOf(eCols[i]) === -1; });
    const extraCols = (actual.columns || []).filter(function (_c, i) { return eCols.indexOf(aCols[i]) === -1; });

    const diff = {
      ok: false,
      columns: { missing: missingCols, extra: extraCols },
      rowCount: { expected: (expected.rows || []).length, actual: (actual.rows || []).length },
      missingRows: [],
      extraRows: [],
      orderMismatch: false,
      expectedColumns: expected.columns || []
    };

    if (missingCols.length || extraCols.length) return diff;

    // Réaligne les colonnes de « actual » sur l'ordre de « expected ».
    const mapIdx = eCols.map(function (c) { return aCols.indexOf(c); });
    const eIdx = eCols.map(function (_c, i) { return i; });
    const aRows = (actual.rows || []).map(function (r) { return mapIdx.map(function (k) { return r[k]; }); });
    const eRows = expected.rows || [];

    const pool = new Map();
    aRows.forEach(function (r, i) {
      const k = rowKey(r, eIdx);
      if (!pool.has(k)) pool.set(k, []);
      pool.get(k).push(i);
    });
    const used = new Set();
    eRows.forEach(function (r) {
      const k = rowKey(r, eIdx);
      const list = pool.get(k);
      if (list && list.length) used.add(list.shift());
      else diff.missingRows.push(r);
    });
    aRows.forEach(function (r, i) { if (!used.has(i)) diff.extraRows.push(r); });

    if (!diff.missingRows.length && !diff.extraRows.length && ordered) {
      for (let i = 0; i < eRows.length; i++) {
        if (rowKey(eRows[i], eIdx) !== rowKey(aRows[i], eIdx)) { diff.orderMismatch = true; break; }
      }
    }
    diff.ok = !diff.missingRows.length && !diff.extraRows.length && !diff.orderMismatch;
    return diff;
  }

  /** Jeu de résultats « significatif » : dernier résultat qui retourne des lignes. */
  function lastRowset(results) {
    for (let i = (results || []).length - 1; i >= 0; i--) {
      if (results[i].type === 'rows') return results[i];
    }
    return null;
  }

  /* ----------- Compatibilité PostgreSQL / MySQL -> SQLite (DDL) ------------ */
  function normalizeForSqlite(statements) {
    const schemas = new Set();
    const out = [];

    // 1. Collecter uniquement les vrais schémas déclarés (CREATE SCHEMA ...) ou préfixes DDL (CREATE TABLE/VIEW / REFERENCES)
    statements.forEach(function (stmt) {
      const clean = stripComments(stmt).trim();
      const m = clean.match(/^CREATE\s+SCHEMA\s+(?:IF\s+NOT\s+EXISTS\s+)?([A-Za-z_]\w*)/i);
      if (m) schemas.add(m[1].toLowerCase());
      const ddlMatches = clean.matchAll(/\b(?:CREATE\s+(?:TABLE|VIEW)|REFERENCES)\s+(?:IF\s+NOT\s+EXISTS\s+)?([A-Za-z_]\w*)\.([A-Za-z_]\w*)/gi);
      for (const tm of ddlMatches) {
        schemas.add(tm[1].toLowerCase());
      }
    });

    const schemaRe = schemas.size
      ? new RegExp('\\b(' + Array.from(schemas).join('|') + ')\\.([A-Za-z_]\\w*)', 'gi')
      : null;

    statements.forEach(function (raw) {
      const clean = stripComments(raw).trim();
      if (!clean) return;
      // Ignorer proprement les directives spécifiques PostgreSQL / MySQL sans équivalent SQLite
      if (/^CREATE\s+EXTENSION\b/i.test(clean)) return;
      if (/^CREATE\s+SCHEMA\b/i.test(clean)) return;
      if (/^SET\s+(?:SQL_SAFE_UPDATES|GLOBAL|NAMES)\b/i.test(clean)) return;
      if (/^USE\s+[A-Za-z_]\w*\s*;?$/i.test(clean)) return;
      if (/^SHOW\s+TABLES\s*;?$/i.test(clean)) {
        out.push("SELECT name AS Tables FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name;");
        return;
      }
      if (/^SHOW\s+FULL\s+TABLES\s*;?$/i.test(clean)) {
        out.push("SELECT name AS Tables, CASE type WHEN 'view' THEN 'VIEW' ELSE 'BASE TABLE' END AS Table_type FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' ORDER BY name;");
        return;
      }
      if (/^SHOW\s+VIEWS\s*;?$/i.test(clean)) {
        out.push("SELECT name AS Views FROM sqlite_master WHERE type = 'view' ORDER BY name;");
        return;
      }
      if (/^SHOW\s+TRIGGERS\s*;?$/i.test(clean)) {
        out.push("SELECT name AS Trigger, tbl_name AS `Table`, sql AS Statement FROM sqlite_master WHERE type = 'trigger' ORDER BY name;");
        return;
      }
      const descMatch = clean.match(/^(?:DESCRIBE|DESC)\s+(`[^`]+`|"[^"]+"|[A-Za-z_][A-Za-z0-9_]*)\s*;?$/i);
      if (descMatch) {
        const tbl = unquoteDbIdent(descMatch[1]).replace(/"/g, '""');
        out.push('PRAGMA table_info("' + tbl + '");');
        return;
      }
      const showCreateMatch = clean.match(/^SHOW\s+CREATE\s+TABLE\s+(`[^`]+`|"[^"]+"|[A-Za-z_][A-Za-z0-9_]*)\s*;?$/i);
      if (showCreateMatch) {
        const tbl = unquoteDbIdent(showCreateMatch[1]).replace(/'/g, "''");
        out.push("SELECT name AS `Table`, sql AS `Create Table` FROM sqlite_master WHERE type = 'table' AND lower(name) = lower('" + tbl + "');");
        return;
      }
      const showIdxMatch = clean.match(/^SHOW\s+(?:INDEX|INDEXES|KEYS)\s+FROM\s+(`[^`]+`|"[^"]+"|[A-Za-z_][A-Za-z0-9_]*)\s*;?$/i);
      if (showIdxMatch) {
        const tbl = unquoteDbIdent(showIdxMatch[1]).replace(/"/g, '""');
        out.push('PRAGMA index_list("' + tbl + '");');
        return;
      }

      let s = raw;
      if (schemaRe) {
        s = s.replace(schemaRe, function (_m, sc, tbl) { return sc + '__' + tbl; });
      }
      // PostgreSQL / MySQL DDL -> SQLite
      s = s.replace(/\bDEFAULT\s+gen_random_uuid\s*\(\s*\)/gi, "DEFAULT (lower(hex(randomblob(16))))");
      s = s.replace(/\bDEFAULT\s+NOW\s*\(\s*\)/gi, 'DEFAULT CURRENT_TIMESTAMP');
      s = s.replace(/\b(?:BIGINT|INTEGER|INT)\s+GENERATED\s+(?:ALWAYS|BY\s+DEFAULT)\s+AS\s+IDENTITY\s+PRIMARY\s+KEY\b/gi, 'INTEGER PRIMARY KEY AUTOINCREMENT');
      s = s.replace(/\b(?:BIGSERIAL|SERIAL)\s+PRIMARY\s+KEY\b/gi, 'INTEGER PRIMARY KEY AUTOINCREMENT');
      s = s.replace(/\bINT(?:EGER)?\s+AUTO_INCREMENT\s+PRIMARY\s+KEY\b/gi, 'INTEGER PRIMARY KEY AUTOINCREMENT');
      s = s.replace(/\bINT(?:EGER)?\s+PRIMARY\s+KEY\s+AUTO_INCREMENT\b/gi, 'INTEGER PRIMARY KEY AUTOINCREMENT');
      s = s.replace(/\bAUTO_INCREMENT\b/gi, 'AUTOINCREMENT');
      s = s.replace(/\b([A-Za-z_]\w*)\[\]/g, 'TEXT');
      s = s.replace(/\bUSING\s+(?:GIN|GIST|BTREE|HASH|BRIN)\s*\(/gi, '(');
      s = s.replace(/\bENGINE\s*=\s*\w+/gi, '');
      s = s.replace(/\bDEFAULT\s+CHAR(?:ACTER\s+)?SET\s*=?\s*\w+/gi, '');
      s = s.replace(/\bCOLLATE\s*=?\s*[\w-]+/gi, '');
      out.push(s);
    });
    return out;
  }

  /* ------------------------------- Moteur sql.js ------------------------------- */
  function createSqlJsBackend(SQL, getSetup) {
    const dbs = new Map();

    function open(setupSql, patchStatements) {
      const db = new SQL.Database();
      db.run('PRAGMA foreign_keys = ON;');
      if (setupSql) db.run(setupSql);
      if (Array.isArray(patchStatements) && patchStatements.length) {
        const normalized = normalizeForSqlite(patchStatements);
        for (let i = 0; i < normalized.length; i++) {
          try { db.run(normalized[i]); } catch (_e) { /* ignorer les instructions incompatibles (ex. MySQL uniquement) */ }
        }
      }
      return db;
    }

    function execStatements(db, statements, withSnapshot) {
      const results = [];
      const started = performance.now();
      let error = null;
      for (let i = 0; i < statements.length; i++) {
        const text = statements[i];
        const kind = statementKind(text);
        try {
          const res = db.exec(text);
          if (res.length) {
            const last = res[res.length - 1];
            results.push({
              type: 'rows', kind: kind, columns: last.columns,
              rows: last.values.slice(0, MAX_ROWS), total: last.values.length,
              truncated: last.values.length > MAX_ROWS
            });
          } else {
            results.push({ type: 'status', kind: kind, changes: db.getRowsModified() });
          }
        } catch (err) {
          error = { message: String(err && err.message ? err.message : err), index: i, count: statements.length, statement: text };
          break;
        }
      }
      const out = { ok: !error, results: results, error: error, durationMs: Math.max(1, Math.round(performance.now() - started)) };
      if (withSnapshot && !error) out.snapshots = snapshot(db, withSnapshot);
      return out;
    }

    function snapshot(db, tables) {
      const snaps = {};
      tables.forEach(function (t) {
        try {
          const res = db.exec('SELECT * FROM "' + String(t).replace(/"/g, '""') + '"');
          snaps[t] = res.length ? { columns: res[0].columns, rows: res[0].values } : { columns: [], rows: [] };
        } catch (_e) { snaps[t] = { columns: [], rows: [] }; }
      });
      return snaps;
    }

    return {
      name: 'sqljs',
      label: 'SQLite (WebAssembly)',
      run: function (req) {
        const key = req.dataset;
        let db;
        if (req.isolated) {
          db = open(req.setupSql);
        } else {
          if (!dbs.has(key)) dbs.set(key, open(req.setupSql, req.patchStatements));
          db = dbs.get(key);
        }
        const stmts = normalizeForSqlite(req.statements || []);
        const result = stmts.length
          ? execStatements(db, stmts, req.snapshot)
          : { ok: true, results: [{ type: 'status', kind: 'SQL', changes: 0 }], error: null, durationMs: 1 };
        if (req.isolated) db.close();
        return Promise.resolve(result);
      },
      reset: function (req) {
        if (dbs.has(req.dataset)) { try { dbs.get(req.dataset).close(); } catch (_e) { /* ignoré */ } }
        dbs.set(req.dataset, open(req.setupSql));
        return Promise.resolve({ ok: true });
      },
      dropDatabase: function (name) {
        if (dbs.has(name)) {
          try { dbs.get(name).close(); } catch (_e) { /* ignoré */ }
          dbs.delete(name);
        }
        return Promise.resolve({ ok: true });
      }
    };
  }

  /* ----------------------------- Moteur serveur local ----------------------------- */
  function createServerBackend(sessionId) {
    function apiUrl(p) {
      return root.JA && root.JA.env && typeof root.JA.env.apiUrl === 'function' ? root.JA.env.apiUrl(p) : p;
    }
    function post(body) {
      return fetch(apiUrl('/api/sql'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({ session: sessionId }, body))
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!data || (data.ok === undefined && data.error)) {
            return { ok: false, results: [], error: { message: typeof data.error === 'string' ? data.error : 'Erreur serveur SQL.', index: 0, count: 1 } };
          }
          return data;
        });
      });
    }
    return {
      name: 'server',
      label: 'SQLite (serveur local)',
      run: function (req) {
        const stmts = normalizeForSqlite(req.statements || []);
        if (!stmts.length) return Promise.resolve({ ok: true, results: [{ type: 'status', kind: 'SQL', changes: 0 }], error: null, durationMs: 1 });
        return post({ action: 'run', dataset: req.dataset, setupSql: req.setupSql, statements: stmts, isolated: Boolean(req.isolated), snapshot: req.snapshot || null });
      },
      reset: function (req) { return post({ action: 'reset', dataset: req.dataset, setupSql: req.setupSql }); },
      dropDatabase: function (name) { return post({ action: 'reset', dataset: name, setupSql: '' }); }
    };
  }

  /* ---------------------------------- Façade ---------------------------------- */
  function createEngine() {
    let backend = null;
    let pending = null;
    const sessionId = 's' + Math.random().toString(36).slice(2, 10);

    // Une seule initialisation, même si plusieurs appels arrivent en parallèle.
    function init() {
      if (!pending) pending = pickBackend();
      return pending;
    }

    async function pickBackend() {
      // 1) SQLite WebAssembly local (vendor/) — hors ligne, compatible Tauri.
      try {
        const SQL = await root.initSqlJs({ locateFile: function (f) { return 'vendor/sqljs/' + f; } });
        backend = createSqlJsBackend(SQL);
        return backend;
      } catch (_e) { /* repli serveur */ }
      // 2) Serveur Node (node:sqlite).
      try {
        const healthUrl = root.JA && root.JA.env && typeof root.JA.env.apiUrl === 'function' ? root.JA.env.apiUrl('/api/health') : '/api/health';
        const res = await fetch(healthUrl);
        const health = await res.json();
        if (health && health.sql && health.sql.engine) {
          backend = createServerBackend(sessionId);
          backend.label = 'SQLite (' + health.sql.engine + ')';
          return backend;
        }
      } catch (_e) { /* indisponible */ }
      backend = { name: 'none', label: 'Moteur SQL indisponible', run: unavailable, reset: unavailable };
      return backend;
    }

    function unavailable() {
      return Promise.resolve({
        ok: false, results: [], durationMs: 0,
        error: { message: 'Aucun moteur SQL disponible : lancez « node server.js » ou placez sql-wasm.js / sql-wasm.wasm dans vendor/sqljs/.', index: 0, count: 1 }
      });
    }

    return {
      init: init,
      get backend() { return backend; },
      run: async function (req) { await init(); return backend.run(req); },
      reset: async function (req) { await init(); return backend.reset(req); },
      dropDatabase: async function (name) { await init(); return backend.dropDatabase ? backend.dropDatabase(name) : { ok: true }; }
    };
  }

  return {
    MAX_ROWS: MAX_ROWS,
    splitStatements: splitStatements,
    splitStatementsWithRanges: splitStatementsWithRanges,
    statementAtOffset: statementAtOffset,
    formatSql: formatSql,
    formatAsciiTable: formatAsciiTable,
    formatVerticalRecords: formatVerticalRecords,
    statementKind: statementKind,
    isReadOnlyKind: isReadOnlyKind,
    RESERVED_DB_NAMES: RESERVED_DB_NAMES,
    isValidDbName: isValidDbName,
    parseDbCommand: parseDbCommand,
    stripComments: stripComments,
    normalizeForSqlite: normalizeForSqlite,
    compareResults: compareResults,
    lastRowset: lastRowset,
    createEngine: createEngine,
    createSqlJsBackend: createSqlJsBackend
  };
});
