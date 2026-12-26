/* ==========================================================================
   Java Academy — Exécution SQL locale (node:sqlite worker + repli sqlite3)
   ========================================================================== */
'use strict';

const { spawn } = require('child_process');
const { sendJson, readBody } = require('./http');
const { MAX_OUTPUT } = require('./java-runner');

const SQL_TIMEOUT_MS = 3000;
const SQL_MAX_BYTES = 48 * 1024;
const SQL_MAX_SESSIONS = 100;

let nodeSqlite = null;
try { nodeSqlite = require('node:sqlite'); } catch (_e) { /* Node < 22.5 : repli sur la CLI sqlite3 */ }

function getSqlEngine() {
  return nodeSqlite ? 'node:sqlite' : null;
}

function hasForbiddenSql(sql) {
  const s = String(sql || '');
  if (/^\s*\./m.test(s)) return 'Les commandes point (.shell, .open, etc.) sont désactivées dans le laboratoire.';
  if (/\b(attach(\s+database)?|detach|load_extension|vacuum\s+into|sqlite_master\s*set)\b/i.test(s)) {
    return 'Instruction non autorisée dans le bac à sable SQL.';
  }
  return '';
}

function runSqliteScript(script) {
  return new Promise(function (resolve) {
    const started = Date.now();
    const proc = spawn('sqlite3', ['-bail', '-json', ':memory:'], {
      stdio: ['pipe', 'pipe', 'pipe']
    });
    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const timer = setTimeout(function () {
      timedOut = true;
      try { proc.kill('SIGKILL'); } catch (_e) { /* ignored */ }
    }, SQL_TIMEOUT_MS);

    proc.stdout.on('data', function (chunk) {
      if (stdout.length < MAX_OUTPUT) stdout += chunk.toString('utf8');
    });
    proc.stderr.on('data', function (chunk) {
      if (stderr.length < MAX_OUTPUT) stderr += chunk.toString('utf8');
    });
    proc.on('error', function (err) {
      clearTimeout(timer);
      resolve({ ok: false, error: 'sqlite3 indisponible sur cette machine : ' + err.message, durationMs: Date.now() - started });
    });
    proc.on('close', function (code) {
      clearTimeout(timer);
      const durationMs = Date.now() - started;
      if (timedOut) {
        return resolve({ ok: false, error: 'Délai d’exécution SQL dépassé (3 s).', durationMs: durationMs });
      }
      if (code !== 0) {
        return resolve({ ok: false, error: (stderr || stdout || 'Erreur SQL (code ' + code + ')').trim(), durationMs: durationMs });
      }
      const trimmed = stdout.trim();
      if (!trimmed) {
        return resolve({ ok: true, columns: [], rows: [], message: 'Requête exécutée avec succès (aucune ligne retournée).', durationMs: durationMs });
      }
      try {
        const parsed = JSON.parse(trimmed);
        const rows = Array.isArray(parsed) ? parsed : [];
        const columns = rows.length ? Object.keys(rows[0]) : [];
        return resolve({ ok: true, columns: columns, rows: rows.slice(0, 200), truncated: rows.length > 200, durationMs: durationMs });
      } catch (_e) {
        const chunks = trimmed.split(/\]\s*\n\s*\[/).map(function (c, i, arr) {
          let s = c;
          if (i > 0) s = '[' + s;
          if (i < arr.length - 1) s = s + ']';
          return s;
        });
        for (let i = chunks.length - 1; i >= 0; i--) {
          try {
            const arr = JSON.parse(chunks[i]);
            if (Array.isArray(arr)) {
              const columns = arr.length ? Object.keys(arr[0]) : [];
              return resolve({ ok: true, columns: columns, rows: arr.slice(0, 200), truncated: arr.length > 200, durationMs: durationMs });
            }
          } catch (_e2) { /* continue */ }
        }
        return resolve({ ok: true, columns: [], rows: [], stdout: trimmed, durationMs: durationMs });
      }
    });

    try {
      proc.stdin.end(script, 'utf8');
    } catch (_e) { /* ignored */ }
  });
}

const SQL_WORKER_SOURCE = `
const { parentPort, workerData } = require('node:worker_threads');
const { DatabaseSync } = require('node:sqlite');
const MAX_ROWS = 500;
function kindOf(sql) {
  const m = String(sql).replace(/--[^\\n]*/g, ' ').replace(/\\/\\*[\\s\\S]*?\\*\\//g, ' ').trim().match(/^[A-Za-z]+/);
  return m ? m[0].toUpperCase() : '';
}
function cell(v) { return v instanceof Uint8Array ? '[BLOB ' + v.length + ' o]' : (typeof v === 'bigint' ? Number(v) : v); }
function runOne(db, text) {
  const stmt = db.prepare(text);
  const cols = stmt.columns();
  if (cols.length) {
    if (typeof stmt.setReturnArrays === 'function') stmt.setReturnArrays(true);
    const all = stmt.all();
    const rows = all.map(function (r) { return (Array.isArray(r) ? r : Object.values(r)).map(cell); });
    return { type: 'rows', kind: kindOf(text), columns: cols.map(function (c) { return c.name; }), rows: rows.slice(0, MAX_ROWS), total: rows.length, truncated: rows.length > MAX_ROWS };
  }
  const info = stmt.run();
  return { type: 'status', kind: kindOf(text), changes: Number(info.changes) };
}
try {
  const { setupSql, journal, statements, snapshot } = workerData;
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  if (setupSql) db.exec(setupSql);
  journal.forEach(function (s) { db.exec(s); });
  const results = [];
  const done = [];
  let error = null;
  const started = process.hrtime.bigint();
  for (let i = 0; i < statements.length; i++) {
    try { results.push(runOne(db, statements[i])); done.push(statements[i]); }
    catch (err) { error = { message: String(err && err.message ? err.message : err), index: i, count: statements.length, statement: statements[i] }; break; }
  }
  const ms = Math.max(1, Math.round(Number(process.hrtime.bigint() - started) / 1e6));
  const out = { ok: !error, results: results, error: error, durationMs: ms, executed: done };
  if (snapshot && !error) {
    out.snapshots = {};
    snapshot.forEach(function (t) {
      try { out.snapshots[t] = runOne(db, 'SELECT * FROM "' + String(t).replace(/"/g, '""') + '"'); }
      catch (_e) { out.snapshots[t] = { columns: [], rows: [] }; }
    });
  }
  parentPort.postMessage(out);
} catch (err) {
  parentPort.postMessage({ ok: false, results: [], error: { message: String(err && err.message ? err.message : err), index: 0, count: 1 }, durationMs: 0, executed: [] });
}
`;

const sqlJournals = new Map();

function runSqlWorker(payload) {
  const { Worker } = require('worker_threads');
  return new Promise(function (resolve) {
    let settled = false;
    const worker = new Worker(SQL_WORKER_SOURCE, { eval: true, workerData: payload });
    const timer = setTimeout(function () {
      if (settled) return;
      settled = true;
      worker.terminate();
      resolve({
        ok: false,
        results: [],
        executed: [],
        timedOut: true,
        durationMs: SQL_TIMEOUT_MS,
        error: { message: 'Délai d’exécution dépassé (' + (SQL_TIMEOUT_MS / 1000) + ' s). Vérifiez les récursions ou jointures sans condition.', index: 0, count: payload.statements.length }
      });
    }, SQL_TIMEOUT_MS);
    worker.once('message', function (msg) { if (settled) return; settled = true; clearTimeout(timer); resolve(msg); });
    worker.once('error', function (err) { if (settled) return; settled = true; clearTimeout(timer); resolve({ ok: false, results: [], executed: [], error: { message: String(err && err.message ? err.message : err), index: 0, count: 1 }, durationMs: 0 }); });
  });
}

async function handleSqlStatements(body, res) {
  if (!nodeSqlite) {
    return sendJson(res, 501, { ok: false, error: 'node:sqlite indisponible (Node 22.5+ requis). Placez sql-wasm.js dans vendor/sqljs/ ou mettez Node à jour.' });
  }
  const statements = Array.isArray(body.statements) ? body.statements.filter(function (s) { return typeof s === 'string' && s.trim(); }) : [];
  const setupSql = typeof body.setupSql === 'string' ? body.setupSql : '';
  const dataset = typeof body.dataset === 'string' ? body.dataset.slice(0, 40) : 'default';
  const key = String(body.session || 'anon').slice(0, 40) + ':' + dataset;
  const action = body.action === 'reset' ? 'reset' : 'run';

  if (action === 'reset') {
    sqlJournals.delete(key);
    return sendJson(res, 200, { ok: true });
  }
  if (!statements.length) return sendJson(res, 400, { ok: false, error: 'Écrivez une requête SQL à exécuter.' });
  if (Buffer.byteLength(setupSql + statements.join('\n'), 'utf8') > SQL_MAX_BYTES) {
    return sendJson(res, 413, { ok: false, error: 'Script SQL trop volumineux (max 48 Ko).' });
  }
  const forbidden = hasForbiddenSql(setupSql) || statements.map(hasForbiddenSql).find(Boolean);
  if (forbidden) return sendJson(res, 400, { ok: false, error: forbidden });

  const isolated = Boolean(body.isolated);
  const snapshot = Array.isArray(body.snapshot) ? body.snapshot.filter(function (t) { return typeof t === 'string'; }).slice(0, 20) : null;
  const journal = isolated ? [] : (sqlJournals.get(key) || []);
  const result = await runSqlWorker({ setupSql: setupSql, journal: journal, statements: statements, snapshot: snapshot });

  if (!isolated && !result.timedOut && Array.isArray(result.executed)) {
    const mutating = result.executed.filter(function (s) {
      const m = s.replace(/--[^\n]*/g, ' ').trim().match(/^[A-Za-z]+/);
      const k = m ? m[0].toUpperCase() : '';
      return k !== 'SELECT' && k !== 'EXPLAIN' && k !== 'VALUES';
    });
    if (mutating.length) {
      sqlJournals.set(key, journal.concat(mutating));
      if (sqlJournals.size > SQL_MAX_SESSIONS) sqlJournals.delete(sqlJournals.keys().next().value);
    }
  }
  delete result.executed;
  return sendJson(res, 200, result);
}

async function handleSql(req, res) {
  let body;
  try {
    const raw = await readBody(req, SQL_MAX_BYTES * 2);
    body = JSON.parse(raw || '{}');
  } catch (err) {
    return sendJson(res, 400, { error: err.message || 'Requête JSON invalide.' });
  }
  if (Array.isArray(body.statements) || body.action === 'reset') return handleSqlStatements(body, res);
  const setupSql = typeof body.setupSql === 'string' ? body.setupSql : '';
  const querySql = typeof body.query === 'string' ? body.query.trim() : '';
  if (!querySql) {
    return sendJson(res, 400, { error: 'Écrivez une requête SQL à exécuter.' });
  }
  if (Buffer.byteLength(setupSql + '\n' + querySql, 'utf8') > SQL_MAX_BYTES) {
    return sendJson(res, 413, { error: 'Script SQL trop volumineux (max 48 Ko).' });
  }
  const forbidden = hasForbiddenSql(setupSql) || hasForbiddenSql(querySql);
  if (forbidden) {
    return sendJson(res, 400, { error: forbidden });
  }
  const fullScript = 'PRAGMA foreign_keys = ON;\n' + (setupSql ? setupSql + '\n' : '') + querySql + '\n';
  const result = await runSqliteScript(fullScript);
  return sendJson(res, result.ok ? 200 : 400, result);
}

module.exports = {
  getSqlEngine,
  handleSql
};
