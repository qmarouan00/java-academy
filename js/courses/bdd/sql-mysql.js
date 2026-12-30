/* ==========================================================================
   Moteur MySQL du lab : MySQL compilé en WebAssembly, dans un Web Worker.
   Chaque étudiant a son propre serveur MySQL dans son onglet : aucune charge
   ni donnée côté serveur, et un script fou ne peut bloquer que son auteur.
   Même interface que le moteur SQLite : run / reset, plus schema() et stop().
   Export UMD pour les tests unitaires Node + utilisation navigateur.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.SqlMysql = factory(root);
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  const BASE = 'vendor/mysql-wasm/0.4.0/';
  const START_TIMEOUT_MS = 180000; // premier téléchargement sur connexion lente
  const QUERY_TIMEOUT_MS = 20000;  // boucle infinie dans une procédure, etc.
  const MAX_FETCH_ROWS = 10000;

  /** Découpe une liste séparée par des virgules au niveau 0 de parenthèses (en respectant chaînes et commentaires). */
  function splitTopLevelCommas(body) {
    const parts = [];
    let buf = '';
    let depth = 0;
    let i = 0;
    while (i < body.length) {
      const ch = body[i];
      const next = body[i + 1];
      if (ch === '-' && next === '-') {
        const end = body.indexOf('\n', i);
        const stop = end === -1 ? body.length : end;
        buf += body.slice(i, stop);
        i = stop;
        continue;
      }
      if (ch === '/' && next === '*') {
        const end = body.indexOf('*/', i + 2);
        const stop = end === -1 ? body.length : end + 2;
        buf += body.slice(i, stop);
        i = stop;
        continue;
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        let j = i + 1;
        while (j < body.length) {
          if (ch !== '`' && body[j] === '\\') { j += 2; continue; }
          if (body[j] === ch) {
            if (body[j + 1] === ch) { j += 2; continue; }
            break;
          }
          j++;
        }
        buf += body.slice(i, j + 1);
        i = j + 1;
        continue;
      }
      if (ch === '(') depth++;
      else if (ch === ')' && depth > 0) depth--;
      else if (ch === ',' && depth === 0) {
        parts.push(buf);
        buf = '';
        i++;
        continue;
      }
      buf += ch;
      i++;
    }
    if (buf.trim()) parts.push(buf);
    return parts;
  }

  /** Trouve l'index de la parenthèse fermante correspondant à openIdx. */
  function findMatchingParen(sql, openIdx) {
    let depth = 0;
    let i = openIdx;
    while (i < sql.length) {
      const ch = sql[i];
      const next = sql[i + 1];
      if (ch === '-' && next === '-') {
        const end = sql.indexOf('\n', i);
        i = end === -1 ? sql.length : end;
        continue;
      }
      if (ch === '/' && next === '*') {
        const end = sql.indexOf('*/', i + 2);
        i = end === -1 ? sql.length : end + 2;
        continue;
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        let j = i + 1;
        while (j < sql.length) {
          if (ch !== '`' && sql[j] === '\\') { j += 2; continue; }
          if (sql[j] === ch) {
            if (sql[j + 1] === ch) { j += 2; continue; }
            break;
          }
          j++;
        }
        i = j + 1;
        continue;
      }
      if (ch === '(') depth++;
      else if (ch === ')') {
        depth--;
        if (depth === 0) return i;
      }
      i++;
    }
    return -1;
  }

  function unquoteIdent(raw) {
    const s = String(raw || '').trim();
    if ((s.startsWith('`') && s.endsWith('`')) || (s.startsWith('"') && s.endsWith('"'))) {
      return s.slice(1, -1);
    }
    return s;
  }

  /**
   * Convertit les clauses REFERENCES inline (syntaxe SQLite / SQL standard) en
   * contraintes de table `FOREIGN KEY (col) REFERENCES ...` reconnues par MySQL InnoDB.
   * Sans cela, MySQL 8/9 parse mais ignore silencieusement les REFERENCES inline
   * et aucune clé étrangère n'apparaît dans information_schema ni sur le Schéma ER.
   */
  function rewriteInlineReferencesInCreateTable(stmt) {
    const src = String(stmt || '');
    const createRe = /^(\s*(?:--[^\n]*\n|\s|\/\*[\s\S]*?\*\/)*CREATE\s+(?:TEMPORARY\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:`[^`]+`|"[^"]+"|[A-Za-z_][A-Za-z0-9_$.]*)\s*)\(/i;
    const m = src.match(createRe);
    if (!m) return src;
    const openIdx = m[0].length - 1;
    const closeIdx = findMatchingParen(src, openIdx);
    if (closeIdx === -1) return src;

    const head = src.slice(0, openIdx + 1);
    const inner = src.slice(openIdx + 1, closeIdx);
    const tail = src.slice(closeIdx);

    const items = splitTopLevelCommas(inner);
    const existingFkCols = new Set();
    items.forEach(function (item) {
      const fkMatch = item.match(/\bFOREIGN\s+KEY\s*\(\s*(`[^`]+`|"[^"]+"|[A-Za-z_][A-Za-z0-9_]*)\s*\)/i);
      if (fkMatch) existingFkCols.add(unquoteIdent(fkMatch[1]).toLowerCase());
    });

    const tableConstraintStart = /^\s*(?:--[^\n]*\n|\s|\/\*[\s\S]*?\*\/)*(?:CONSTRAINT|PRIMARY\s+KEY|FOREIGN\s+KEY|UNIQUE|CHECK|INDEX|KEY|FULLTEXT|SPATIAL)\b/i;
    const inlineRefRe = /\s+REFERENCES\s+((?:`[^`]+`|"[^"]+"|[A-Za-z_][A-Za-z0-9_$.]*))\s*\(\s*((?:`[^`]+`|"[^"]+"|[A-Za-z_][A-Za-z0-9_]*))\s*\)((?:\s+(?:ON\s+(?:DELETE|UPDATE)\s+(?:RESTRICT|CASCADE|SET\s+NULL|NO\s+ACTION|SET\s+DEFAULT)|MATCH\s+(?:FULL|PARTIAL|SIMPLE)))*)/i;

    const extraFks = [];
    const rewrittenItems = items.map(function (item) {
      if (tableConstraintStart.test(item)) return item;
      const refMatch = item.match(inlineRefRe);
      if (!refMatch) return item;
      const colMatch = item.match(/^\s*(?:--[^\n]*\n|\s|\/\*[\s\S]*?\*\/)*(`[^`]+`|"[^"]+"|[A-Za-z_][A-Za-z0-9_]*)\b/);
      if (!colMatch) return item;
      const colRaw = colMatch[1];
      const colClean = unquoteIdent(colRaw).toLowerCase();
      const targetTable = refMatch[1];
      const targetCol = refMatch[2];
      const actions = refMatch[3] || '';
      if (!existingFkCols.has(colClean)) {
        existingFkCols.add(colClean);
        extraFks.push('FOREIGN KEY (' + colRaw + ') REFERENCES ' + targetTable + '(' + targetCol + ')' + actions);
      }
      return item.replace(inlineRefRe, '');
    });

    if (!extraFks.length) return src;
    const joined = rewrittenItems.concat(extraFks.map(function (fk) { return '\n  ' + fk; })).join(',');
    return head + joined + tail;
  }

  /** Adapte le DDL SQLite des jeux de données à MySQL (types + clés étrangères InnoDB). */
  function toMysqlSetup(sql) {
    const typed = String(sql || '')
      .replace(/\bTEXT\s+DEFAULT\s+CURRENT_TIMESTAMP\b/gi, 'DATETIME DEFAULT CURRENT_TIMESTAMP')
      .replace(/\b(date\w*)\s+TEXT\b/gi, '$1 DATE')
      .replace(/\bTEXT\b/gi, 'VARCHAR(255)')
      .replace(/\bREAL\b/gi, 'DECIMAL(10,2)')
      .replace(/\bAUTOINCREMENT\b/gi, 'AUTO_INCREMENT');

    // Scanner tous les blocs CREATE TABLE (...) sans casser les chaînes contenant ';'
    let out = '';
    let pos = 0;
    const createScan = /\bCREATE\s+(?:TEMPORARY\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:`[^`]+`|"[^"]+"|[A-Za-z_][A-Za-z0-9_$.]*)\s*\(/gi;
    createScan.lastIndex = 0;
    let m;
    while ((m = createScan.exec(typed)) !== null) {
      const start = m.index;
      if (start < pos) continue;
      const openIdx = start + m[0].length - 1;
      const closeIdx = findMatchingParen(typed, openIdx);
      if (closeIdx === -1) break;
      out += typed.slice(pos, start);
      const chunk = typed.slice(start, closeIdx + 1);
      out += /\bREFERENCES\b/i.test(chunk) ? rewriteInlineReferencesInCreateTable(chunk) : chunk;
      pos = closeIdx + 1;
      createScan.lastIndex = pos;
    }
    out += typed.slice(pos);
    return out;
  }

  function toText(value) {
    if (value instanceof Uint8Array) {
      try { return new TextDecoder('utf-8', { fatal: true }).decode(value); }
      catch (_e) { return '0x' + Array.from(value, function (b) { return b.toString(16).padStart(2, '0'); }).join(''); }
    }
    if (typeof value === 'bigint') return String(value);
    if (value !== null && typeof value === 'object') return JSON.stringify(value);
    return value;
  }

  function quoteName(name) { return '`' + String(name).replace(/`/g, '``') + '`'; }

  function createEngine(SQL) {
    let session = null;   // { worker, protocol, pending, built, current, label }
    let starting = null;
    let generation = 0;
    let queue = Promise.resolve();

    /** Une seule opération à la fois sur le moteur. */
    function serial(task) {
      const run = queue.then(task, task);
      queue = run.catch(function () {});
      return run;
    }

    function stop(reason) {
      generation++;
      starting = null;
      if (!session) return;
      const dead = session;
      session = null;
      dead.worker.terminate();
      dead.pending.forEach(function (p) { p.reject(reason || new Error('Moteur MySQL arrêté.')); });
      dead.pending.clear();
    }

    function call(s, op, value, timeout) {
      return new Promise(function (resolve, reject) {
        if (session !== s) return reject(new Error('Moteur MySQL arrêté.'));
        const id = ++s.lastId;
        const timer = setTimeout(function () {
          const err = new Error('Exécution interrompue après ' + Math.round(timeout / 1000) + ' s (boucle infinie ?). MySQL redémarre : les bases reviennent à leur état initial.');
          err.fatal = true;
          s.pending.delete(id);
          reject(err);
        }, timeout);
        s.pending.set(id, {
          resolve: function (v) { clearTimeout(timer); resolve(v); },
          reject: function (e) { clearTimeout(timer); reject(e); }
        });
        s.worker.postMessage({ id: id, op: op, value: value });
      });
    }

    /** Envoie une instruction ; retourne ses jeux de résultats (plusieurs pour CALL). */
    async function query(s, sql) {
      const raw = await call(s, 'query', s.protocol.encodeRequest('e', sql), QUERY_TIMEOUT_MS);
      return s.protocol.decodeResults(raw, 'array').map(function (r) {
        return Object.assign(r, { rows: r.rows.map(function (row) { return row.map(toText); }) });
      });
    }

    async function rows(s, sql) {
      const res = await query(s, sql);
      return (res && res[0] && res[0].rows) ? res[0].rows : [];
    }

    async function boot() {
      if (!root.crossOriginIsolated || typeof root.SharedArrayBuffer !== 'function') {
        throw new Error('MySQL nécessite l’isolation inter-origine : rechargez la page une fois (Ctrl+R) ou utilisez un navigateur récent.');
      }
      const mine = generation;
      const base = new URL(BASE, root.document.baseURI);
      let protocol;
      try {
        protocol = await import(new URL('src/protocol.mjs', base).href);
      } catch (_e) {
        throw new Error('Les fichiers du moteur MySQL sont introuvables sur ce serveur.');
      }
      if (mine !== generation) throw new Error('Moteur MySQL arrêté.');
      const worker = new Worker(new URL('src/browser-worker.mjs', base), { type: 'module' });
      const s = { worker: worker, protocol: protocol, pending: new Map(), lastId: 0, built: new Set(), current: null };
      session = s;
      worker.onmessage = function (e) {
        const p = s.pending.get(e.data.id);
        if (!p) return;
        s.pending.delete(e.data.id);
        if (e.data.error === undefined) return p.resolve(e.data.results);
        const err = new Error(e.data.error);
        if (e.data.sqlstate) err.message = 'ERROR ' + e.data.errno + ' (' + e.data.sqlstate + '): ' + e.data.error;
        // Le serveur MySQL s'est arrêté (SHUTDOWN, mémoire saturée…).
        err.fatal = /^MySQL (exited|aborted)/.test(e.data.error);
        p.reject(err);
      };
      worker.onerror = function () {
        stop(new Error('Le moteur MySQL s’est arrêté (mémoire insuffisante sur cet appareil ?).'));
      };
      try {
        await call(s, 'create', { dataDir: 'memory://' }, START_TIMEOUT_MS);
        await query(s, 'SET SESSION max_execution_time = 15000, sql_select_limit = ' + MAX_FETCH_ROWS);
        s.version = String((await rows(s, 'SELECT VERSION()'))[0][0]);
        s.label = 'MySQL ' + s.version + ' · dans votre navigateur';
      } catch (err) {
        if (session === s) stop();
        throw new Error('Impossible de démarrer MySQL sur cet appareil : ' + err.message);
      }
      return s;
    }

    function start() {
      if (!starting) {
        const attempt = boot();
        starting = attempt;
        attempt.catch(function () { if (starting === attempt) starting = null; });
      }
      return starting;
    }

    /** Une base par jeu de données ; on ne change de base que si l'étudiant change de jeu. */
    async function useDataset(s, req) {
      if (s.current === req.dataset) return;
      const name = quoteName(req.dataset);
      if (s.built.has(req.dataset)) {
        await query(s, 'USE ' + name);
      } else {
        await query(s, 'DROP DATABASE IF EXISTS ' + name);
        await query(s, 'CREATE DATABASE ' + name);
        await query(s, 'USE ' + name);
        const setup = SQL.splitStatements(toMysqlSetup(req.setupSql), { mysql: true });
        for (const stmt of setup) await query(s, stmt);
        if (Array.isArray(req.patchStatements) && req.patchStatements.length) {
          for (let i = 0; i < req.patchStatements.length; i++) {
            const pStmts = SQL.splitStatements(toMysqlSetup(req.patchStatements[i]), { mysql: true });
            for (const ps of pStmts) {
              try { await query(s, ps); } catch (_e) { /* ignorer les instructions incompatibles (ex. SQLite uniquement) */ }
            }
          }
        }
        s.built.add(req.dataset);
      }
      s.current = req.dataset;
    }

    async function withSession(req, task) {
      const s = await start();
      try {
        await useDataset(s, req);
        return await task(s);
      } catch (err) {
        if (err.fatal && session === s) stop();
        throw err;
      }
    }

    async function execute(s, statements) {
      const results = [];
      const started = performance.now();
      let error = null;
      for (let i = 0; i < statements.length; i++) {
        const rawText = statements[i];
        // Convertir les REFERENCES inline en FOREIGN KEY InnoDB si l'étudiant utilise la syntaxe SQL standard
        const text = /\bCREATE\s+(?:TEMPORARY\s+)?TABLE\b/i.test(rawText) && /\bREFERENCES\b/i.test(rawText)
          ? rewriteInlineReferencesInCreateTable(rawText)
          : rawText;
        const kind = SQL.statementKind(text);
        try {
          const sets = await query(s, text);
          const withRows = sets.filter(function (r) { return r.fields.length; });
          withRows.forEach(function (r) {
            results.push({
              type: 'rows', kind: kind,
              columns: r.fields.map(function (f) { return f.name; }),
              rows: r.rows.slice(0, SQL.MAX_ROWS), total: r.rows.length,
              truncated: r.rows.length > SQL.MAX_ROWS
            });
          });
          if (!withRows.length) {
            results.push({ type: 'status', kind: kind, changes: Number(sets.length ? sets[sets.length - 1].affectedRows : 0) });
          }
        } catch (err) {
          error = { message: err.message, index: i, count: statements.length, statement: rawText };
          if (err.fatal) stop();
          break;
        }
      }
      return { ok: !error, results: results, error: error, durationMs: Math.max(1, Math.round(performance.now() - started)) };
    }

    async function introspect(s) {
      const curDbRows = await rows(s, 'SELECT DATABASE()');
      const curDb = curDbRows && curDbRows[0] && curDbRows[0][0] ? String(curDbRows[0][0]) : '';
      if (!curDb) return { database: '', tables: [], views: [], triggers: [], routines: [] };

      const here = 'table_schema = DATABASE()';
      const names = await rows(s,
        'SELECT table_name FROM information_schema.tables WHERE ' + here + " AND table_type = 'BASE TABLE' ORDER BY table_name"
      );
      const columns = await rows(s,
        'SELECT table_name, column_name, column_type, is_nullable, column_key, extra, column_default FROM information_schema.columns WHERE ' + here + ' ORDER BY table_name, ordinal_position'
      );
      const links = await rows(s,
        'SELECT table_name, column_name, referenced_table_name, referenced_column_name FROM information_schema.key_column_usage WHERE ' + here + ' AND referenced_table_name IS NOT NULL ORDER BY ordinal_position'
      );

      // Lookup insensible à la casse (évite les écarts Officier vs officier)
      const refs = new Map();
      const allRefs = new Map();
      links.forEach(function (r) {
        const k = String(r[0]).toLowerCase() + '.' + String(r[1]).toLowerCase();
        const target = String(r[2]) + '(' + String(r[3]) + ')';
        if (!refs.has(k)) refs.set(k, target);
        if (!allRefs.has(k)) allRefs.set(k, []);
        if (allRefs.get(k).indexOf(target) === -1) allRefs.get(k).push(target);
      });

      const tables = [];
      for (const row of names) {
        const name = String(row[0]);
        const nameLower = name.toLowerCase();
        let count = 0;
        try {
          count = Number((await rows(s, 'SELECT COUNT(*) FROM ' + quoteName(name)))[0][0]);
        } catch (_e) { count = 0; }
        tables.push({
          name: name,
          count: count,
          columns: columns.filter(function (c) { return String(c[0]).toLowerCase() === nameLower; }).map(function (c) {
            const colName = String(c[1]);
            const colKey = nameLower + '.' + colName.toLowerCase();
            const ref = refs.get(colKey) || '';
            const pk = String(c[4] || '').toUpperCase() === 'PRI';
            const uni = String(c[4] || '').toUpperCase() === 'UNI';
            const extra = String(c[5] || '').toLowerCase();
            return {
              name: colName,
              type: String(c[2] || '').toUpperCase(),
              notNull: String(c[3] || '').toUpperCase() === 'NO',
              unique: uni,
              autoIncrement: extra.indexOf('auto_increment') !== -1,
              defaultValue: c[6] != null ? String(c[6]) : null,
              key: pk && ref ? 'PK/FK' : (pk ? 'PK' : (ref ? 'FK' : '')),
              ref: ref,
              refs: allRefs.get(colKey) || []
            };
          })
        });
      }

      let views = [];
      try {
        const vRows = await rows(s, 'SELECT table_name FROM information_schema.views WHERE ' + here + ' ORDER BY table_name');
        views = vRows.map(function (r) { return { name: String(r[0]) }; });
      } catch (_e) { views = []; }

      let triggers = [];
      try {
        const tRows = await rows(s, 'SELECT trigger_name, event_object_table, action_timing, event_manipulation FROM information_schema.triggers WHERE trigger_schema = DATABASE() ORDER BY trigger_name');
        triggers = tRows.map(function (r) {
          return { name: String(r[0]), table: String(r[1]), timing: String(r[2]), event: String(r[3]) };
        });
      } catch (_e) { triggers = []; }

      let routines = [];
      try {
        const rRows = await rows(s, 'SELECT routine_name, routine_type FROM information_schema.routines WHERE routine_schema = DATABASE() ORDER BY routine_type, routine_name');
        routines = rRows.map(function (r) { return { name: String(r[0]), type: String(r[1]) }; });
      } catch (_e) { routines = []; }

      return { database: curDb, tables: tables, views: views, triggers: triggers, routines: routines };
    }

    return {
      name: 'mysql',
      init: function () { return start().then(function (s) { return s.label; }); },
      version: function () { return session ? (session.version || '') : ''; },
      stop: function () { stop(); },
      run: function (req) {
        return serial(function () {
          return withSession(req, function (s) { return execute(s, req.statements || []); });
        });
      },
      schema: function (req) {
        return serial(function () { return withSession(req, introspect); });
      },
      reset: function (req) {
        return serial(async function () {
          const s = await start();
          s.built.delete(req.dataset);
          s.current = null;
          await withSession(Object.assign({}, req, { patchStatements: [] }), function () {});
          return { ok: true };
        });
      },
      dropDatabase: function (name) {
        return serial(async function () {
          if (!session) return { ok: true };
          const s = await start();
          try { await query(s, 'DROP DATABASE IF EXISTS ' + quoteName(name)); } catch (_e) { /* ignoré */ }
          s.built.delete(name);
          if (s.current === name) s.current = null;
          return { ok: true };
        });
      }
    };
  }

  return {
    createEngine: createEngine,
    toMysqlSetup: toMysqlSetup,
    rewriteInlineReferencesInCreateTable: rewriteInlineReferencesInCreateTable
  };
});
