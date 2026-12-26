#!/usr/bin/env node
/* ==========================================================================
   Java Academy — Serveur local (zéro dépendance)
   Point d'entrée HTTP qui orchestre :
   - server/http.js        : fichiers statiques et utilitaires JSON/HTTP
   - server/java-runner.js : compilation et exécution JDK locale (/api/run)
   - server/ai-tutor.js    : proxy Groq, SSE et réparation de schémas (/api/ask)
   - server/sql-runner.js  : moteur SQL local node:sqlite / sqlite3 (/api/sql)
   - server/lsp/bridge.js  : pont WebSocket JDT Language Server (/lsp/java)
   Usage : node server.js   (PORT=3333 par défaut, HOST=127.0.0.1)
   ========================================================================== */
'use strict';

const http = require('http');
const os = require('os');
const { sendJson, createStaticHandler } = require('./server/http');
const { LIMITS, detectJava, getJavaInfo, handleRun } = require('./server/java-runner');
const { hasEnvGroqKey, handleGroqModels, handleAskAI } = require('./server/ai-tutor');
const { getSqlEngine, handleSql } = require('./server/sql-runner');
const { handleReviews } = require('./server/reviews-store');
const { attachLspBridge, lspStatus, shutdownLspSessions } = require('./server/lsp/bridge');

const PORT = Number(process.env.PORT) || 3333;
const HOST = process.env.HOST || '127.0.0.1';
const CORS_ORIGINS = String(process.env.CORS_ORIGINS || '')
  .split(',')
  .map(function (s) { return s.trim(); })
  .filter(Boolean);
const handleStatic = createStaticHandler(__dirname);

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (!origin || !CORS_ORIGINS.length) return false;
  const allowed = CORS_ORIGINS.indexOf('*') !== -1 || CORS_ORIGINS.indexOf(origin) !== -1;
  if (!allowed) return false;
  res.setHeader('Access-Control-Allow-Origin', CORS_ORIGINS.indexOf('*') !== -1 ? '*' : origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept');
  res.setHeader('Access-Control-Max-Age', '86400');
  return true;
}

function dispatchAsync(handler, req, res, errorPrefix) {
  handler(req, res).catch(function (err) {
    const msg = errorPrefix + (err && err.message ? err.message : String(err));
    if (!res.headersSent) sendJson(res, 500, { error: msg });
    else res.end();
  });
}

const server = http.createServer(function (req, res) {
  const pathname = (req.url || '/').split('?')[0];

  if (pathname.startsWith('/api/')) {
    applyCors(req, res);
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
  }

  if (pathname === '/api/health') {
    if (req.method !== 'GET') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    const javaInfo = getJavaInfo();
    return sendJson(res, 200, {
      ok: true,
      local: javaInfo.ok,
      multiFile: true,
      java: javaInfo.version,
      error: javaInfo.error,
      service: 'java-academy-local',
      sql: { engine: getSqlEngine() },
      hasEnvGroqKey: hasEnvGroqKey(),
      reviews: true,
      aiProxy: true,
      lsp: lspStatus(),
      limits: LIMITS
    });
  }

  if (pathname === '/api/run') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    return dispatchAsync(handleRun, req, res, 'Erreur interne : ');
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

  if (pathname === '/api/reviews') {
    if (req.method !== 'POST' && req.method !== 'GET') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    return dispatchAsync(handleReviews, req, res, 'Erreur avis interne : ');
  }

  handleStatic(req, res).catch(function () {
    if (!res.headersSent) sendJson(res, 500, { error: 'Erreur interne.' });
    else res.end();
  });
});

server.requestTimeout = 60000;
server.headersTimeout = 15000;
server.keepAliveTimeout = 5000;
attachLspBridge(server);

const DISPLAY_HOST = HOST === '0.0.0.0' ? 'localhost' : HOST;

detectJava().then(function () {
  const javaInfo = getJavaInfo();
  server.on('error', function (err) {
    if (err && err.code === 'EADDRINUSE') {
      console.error('');
      console.error('  ⚠  Le port ' + PORT + ' est déjà utilisé sur ' + HOST + '.');
      console.error('     Java Academy est peut-être déjà lancé : ouvrez http://' + DISPLAY_HOST + ':' + PORT);
      console.error('     Pour lancer une seconde instance : PORT=3001 node server.js');
      console.error('');
      process.exit(1);
    }
    if (err && err.code === 'EACCES') {
      console.error('');
      console.error('  ⚠  Permission refusée pour écouter sur ' + HOST + ':' + PORT + '.');
      console.error('     Essayez un port supérieur à 1024 : PORT=3001 node server.js');
      console.error('');
      process.exit(1);
    }
    console.error('Erreur du serveur :', err && err.message ? err.message : err);
    process.exit(1);
  });

  server.listen(PORT, HOST, function () {
    console.log('');
    console.log('  ☕  Java Academy est lancé !');
    console.log('      URL    : http://' + DISPLAY_HOST + ':' + PORT);
    if (HOST === '0.0.0.0' || HOST === '::') {
      const lan = [];
      const ifaces = os.networkInterfaces();
      Object.keys(ifaces).forEach(function (name) {
        (ifaces[name] || []).forEach(function (addr) {
          if (addr && addr.family === 'IPv4' && !addr.internal) lan.push(addr.address);
        });
      });
      console.log('      Écoute : toutes les interfaces (' + HOST + ') · réseau local : ' + (lan.length ? lan.map(function (ip) { return 'http://' + ip + ':' + PORT; }).join(', ') : 'aucune interface IPv4 externe'));
    }
    console.log('      JDK    : ' + (javaInfo.ok ? javaInfo.version : 'indisponible — ' + javaInfo.error));
    const lsp = lspStatus();
    console.log('      LSP    : ' + (lsp.available ? 'jdtls · ' + lsp.endpoint : 'indisponible — ' + lsp.hint));
    console.log('      Arrêt  : Ctrl + C');
    console.log('');
  });
});

function shutdown() {
  const active = shutdownLspSessions();
  let exited = false;
  function finish() {
    if (exited) return;
    exited = true;
    process.exit(0);
  }
  server.close(finish);
  if (active > 0) setTimeout(finish, 1900);
  else setTimeout(finish, 200).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
