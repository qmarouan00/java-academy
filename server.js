#!/usr/bin/env node
/* ==========================================================================
   Bases de Données Avancées — Serveur local (zéro dépendance)
   Point d'entrée HTTP qui orchestre :
   - server/http.js       : fichiers statiques et utilitaires JSON/HTTP
   - server/ai-tutor.js   : proxy Groq, SSE et réparation de schémas (/api/ask)
   - server/sql-runner.js : moteur SQL local node:sqlite / sqlite3 (/api/sql)
   Usage : node server.js   (PORT=3333 par défaut, HOST=127.0.0.1)
   ========================================================================== */
'use strict';

const http = require('http');
const { sendJson, createStaticHandler } = require('./server/http');
const { hasEnvGroqKey, handleGroqModels, handleAskAI } = require('./server/ai-tutor');
const { getSqlEngine, handleSql } = require('./server/sql-runner');

const PORT = Number(process.env.PORT) || 3333;
const HOST = process.env.HOST || '127.0.0.1';
const handleStatic = createStaticHandler(__dirname);

function dispatchAsync(handler, req, res, errorPrefix) {
  handler(req, res).catch(function (err) {
    const msg = errorPrefix + (err && err.message ? err.message : String(err));
    if (!res.headersSent) sendJson(res, 500, { error: msg });
    else res.end();
  });
}

const server = http.createServer(function (req, res) {
  let pathname;
  try {
    pathname = decodeURIComponent((req.url || '/').split('?')[0]);
  } catch (_e) {
    return sendJson(res, 400, { error: 'URL invalide.' });
  }

  if (pathname === '/api/health') {
    if (req.method !== 'GET') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    return sendJson(res, 200, {
      ok: true,
      service: 'base-de-donnees-local',
      sql: { engine: getSqlEngine() },
      hasEnvGroqKey: hasEnvGroqKey()
    });
  }

  if (pathname === '/api/groq-models') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    return dispatchAsync(handleGroqModels, req, res, 'Erreur interne : ');
  }

  if (pathname === '/api/ask') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    return dispatchAsync(handleAskAI, req, res, 'Erreur interne : ');
  }

  if (pathname === '/api/sql') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    return dispatchAsync(handleSql, req, res, 'Erreur SQL interne : ');
  }

  handleStatic(req, res).catch(function () {
    if (!res.headersSent) sendJson(res, 500, { error: 'Erreur interne.' });
    else res.end();
  });
});

server.requestTimeout = 60000;
server.headersTimeout = 15000;
server.keepAliveTimeout = 5000;

const DISPLAY_HOST = HOST === '0.0.0.0' ? 'localhost' : HOST;

server.on('error', function (err) {
  if (err && err.code === 'EADDRINUSE') {
    console.error('');
    console.error('  ⚠  Le port ' + PORT + ' est déjà utilisé sur ' + HOST + '.');
    console.error('     Ouvrez http://' + DISPLAY_HOST + ':' + PORT + ' ou lancez PORT=3001 node server.js');
    console.error('');
    process.exit(1);
  }
  console.error('Erreur du serveur :', err && err.message ? err.message : err);
  process.exit(1);
});

server.listen(PORT, HOST, function () {
  console.log('');
  console.log('  Bases de Données Avancées est lancé !');
  console.log('  URL    : http://' + DISPLAY_HOST + ':' + PORT);
  console.log('  SQL    : sql.js WASM (navigateur) + ' + (getSqlEngine() ? 'node:sqlite (serveur)' : 'sqlite3 CLI'));
  console.log('  Arrêt  : Ctrl + C');
  console.log('');
});

function shutdown() {
  server.close(function () { process.exit(0); });
  setTimeout(function () { process.exit(0); }, 300).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
