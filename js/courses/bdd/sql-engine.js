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
  /** Découpe un script en instructions (guillemets, commentaires, CREATE TRIGGER … BEGIN … END). */
  function splitStatements(sql) {
    const src = String(sql || '');
    const out = [];
    let buf = '';
    let i = 0;
    let beginDepth = 0;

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

      if (ch === '-' && next === '-') {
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
      if (ch === '[') {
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
        if (word === 'BEGIN' && /\bTRIGGER\b/i.test(stripComments(buf))) beginDepth++;
        else if (word === 'CASE' && beginDepth > 0) beginDepth++;
        else if (word === 'END' && beginDepth > 0) beginDepth--;
        buf += src.slice(i, j);
        i = j;
        continue;
      }
      if (ch === ';' && beginDepth === 0) {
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

  /** Mot-clé initial de l'instruction (SELECT, INSERT, CREATE…). */
  function statementKind(sql) {
    const m = stripComments(sql).trim().match(/^[A-Za-z]+/);
    return m ? m[0].toUpperCase() : '';
  }

  function isReadOnlyKind(kind) {
    return kind === 'SELECT' || kind === 'EXPLAIN' || kind === 'VALUES';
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

    // 1. Collecter les schémas déclarés (CREATE SCHEMA ...) ou préfixes connus
    statements.forEach(function (stmt) {
      const m = stripComments(stmt).trim().match(/^CREATE\s+SCHEMA\s+(?:IF\s+NOT\s+EXISTS\s+)?([A-Za-z_]\w*)/i);
      if (m) schemas.add(m[1].toLowerCase());
      const tMatches = stripComments(stmt).matchAll(/\b(?:CREATE\s+(?:TABLE|VIEW)|REFERENCES|FROM|JOIN|ON)\s+(?:IF\s+NOT\s+EXISTS\s+)?([A-Za-z_]\w*)\.([A-Za-z_]\w*)/gi);
      for (const tm of tMatches) {
        const prefix = tm[1].toLowerCase();
        // Ignorer les alias courts (1-2 lettres) dans FROM/JOIN/ON sauf si déclaré CREATE SCHEMA
        if (prefix.length > 2 || schemas.has(prefix)) schemas.add(prefix);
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

    function open(setupSql) {
      const db = new SQL.Database();
      db.run('PRAGMA foreign_keys = ON;');
      if (setupSql) db.run(setupSql);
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
          if (!dbs.has(key)) dbs.set(key, open(req.setupSql));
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
      reset: function (req) { return post({ action: 'reset', dataset: req.dataset, setupSql: req.setupSql }); }
    };
  }

  /* ---------------------------------- Façade ---------------------------------- */
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      // Évite le conflit UMD/AMD entre Monaco loader.js (window.define.amd) et Emscripten sql-wasm.js
      const prevDefine = root.define;
      let restored = false;
      function restore() {
        if (restored) return;
        restored = true;
        if (prevDefine !== undefined) root.define = prevDefine;
      }
      if (prevDefine && prevDefine.amd) {
        root.define = undefined;
      }
      const s = document.createElement('script');
      s.src = src;
      s.onload = function () { restore(); resolve(); };
      s.onerror = function () { restore(); reject(new Error('introuvable : ' + src)); };
      document.head.appendChild(s);
    });
  }

  function createEngine() {
    let backend = null;
    const sessionId = 's' + Math.random().toString(36).slice(2, 10);

    async function init() {
      if (backend) return backend;
      // 1) SQLite WebAssembly local (vendor/) — hors ligne, compatible Tauri.
      try {
        if (typeof root.initSqlJs !== 'function') await loadScript('vendor/sqljs/sql-wasm.js');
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
      reset: async function (req) { await init(); return backend.reset(req); }
    };
  }

  return {
    MAX_ROWS: MAX_ROWS,
    splitStatements: splitStatements,
    statementKind: statementKind,
    isReadOnlyKind: isReadOnlyKind,
    stripComments: stripComments,
    normalizeForSqlite: normalizeForSqlite,
    compareResults: compareResults,
    lastRowset: lastRowset,
    createEngine: createEngine,
    createSqlJsBackend: createSqlJsBackend
  };
});
