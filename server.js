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
const { sendJson, readBody, createStaticHandler } = require('./server/http');
const { LIMITS, detectJava, getJavaInfo, handleRun } = require('./server/java-runner');
const { hasEnvGroqKey, handleGroqModels, handleAskAI } = require('./server/ai-tutor');
const { getSqlEngine, handleSql } = require('./server/sql-runner');
const { handleReviews } = require('./server/reviews-store');
const { isServerOnline, getPowerState, isBlocked, trackUser, recordTraffic, recordPageview, recordError, flushStateSync, handleAdmin } = require('./server/admin-store');
const { attachLspBridge, lspStatus, shutdownLspSessions } = require('./server/lsp/bridge');
const { getClientIp, isRateLimitEnforced, consume } = require('./server/rate-limit');
const {
  isAuthConfigured,
  isAuthRequired,
  purgeUserTokens,
  verifyRequestAuth,
  handleRequestOtp,
  handleVerifyOtp,
  handleRefresh,
  handleMe
} = require('./server/auth');

const RUN_LIMIT = Math.max(1, Number(process.env.RUN_RATE_LIMIT) || 20);
const RUN_WINDOW_MS = Math.max(10000, Number(process.env.RUN_RATE_WINDOW_MS) || 10 * 60 * 1000);
const AI_LIMIT = Math.max(1, Number(process.env.AI_RATE_LIMIT) || 30);
const AI_WINDOW_MS = Math.max(10000, Number(process.env.AI_RATE_WINDOW_MS) || 10 * 60 * 1000);

function enforceRateLimit(req, res, bucket, limit, windowMs, label, keyOverride) {
  if (!isRateLimitEnforced(req)) return true;
  const key = keyOverride || getClientIp(req);
  const verdict = consume(bucket, key, limit, windowMs);
  res.setHeader('X-RateLimit-Limit', String(limit));
  res.setHeader('X-RateLimit-Remaining', String(verdict.remaining));
  if (!verdict.ok) {
    res.setHeader('Retry-After', String(verdict.retryAfterSec));
    sendJson(res, 429, {
      error: 'Trop de requêtes (' + label + '). Réessayez dans ' + verdict.retryAfterSec + ' s.',
      retryAfterSec: verdict.retryAfterSec
    });
    return false;
  }
  return true;
}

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
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept');
  res.setHeader('Access-Control-Max-Age', '86400');
  return true;
}

function dispatchAsync(handler, req, res, errorPrefix) {
  handler(req, res).catch(function (err) {
    const msg = errorPrefix + (err && err.message ? err.message : String(err));
    recordError('error', (req.method || 'GET') + ' ' + ((req.url || '/').split('?')[0]), msg, err && err.stack ? err.stack : '');
    if (!res.headersSent) sendJson(res, 500, { error: msg });
    else res.end();
  });
}

const server = http.createServer(function (req, res) {
  const pathname = (req.url || '/').split('?')[0];
  const reqStartMs = Date.now();
  res.on('finish', function () {
    recordTraffic(req, res, pathname, reqStartMs);
  });

  if (pathname.startsWith('/api/')) {
    applyCors(req, res);
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
  }

  if (pathname.startsWith('/api/admin')) {
    return dispatchAsync(function (request, response) {
      return handleAdmin(request, response, {
        java: getJavaInfo(),
        lsp: lspStatus(),
        sql: { engine: getSqlEngine() },
        onPowerOff: function () { shutdownLspSessions(); },
        onRestart: function () { shutdown(); },
        onDisconnectUser: function (email) { purgeUserTokens(email); }
      });
    }, req, res, 'Erreur admin : ');
  }

  // Mode Hors ligne (Kill-Switch administrateur)
  if (!isServerOnline() && pathname !== '/api/health') {
    const pwr = getPowerState();
    if (pathname.startsWith('/api/')) {
      return sendJson(res, 503, { error: pwr.message, maintenance: true });
    }
    res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end('<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Maintenance · Learn Academy</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#fafafa;color:#111318;font-family:system-ui,sans-serif;padding:24px;text-align:center}main{max-width:440px}h1{font-size:22px;font-weight:600;margin:0 0 8px}p{color:#6b7280;margin:0;line-height:1.5}</style></head><body><main><h1>Learn Academy — Hors ligne</h1><p>' + String(pwr.message || '').replace(/</g, '&lt;') + '</p></main></body></html>');
    return;
  }

  // Blocage IP global sur les routes publiques d'exécution/IA/auth/avis
  if (
    pathname === '/api/run' ||
    pathname === '/api/ask' ||
    pathname === '/api/sql' ||
    pathname === '/api/auth/request-otp'
  ) {
    const ipBlock = isBlocked({ ip: getClientIp(req) });
    if (ipBlock.blocked) {
      return sendJson(res, 403, { error: 'Accès bloqué par l’administrateur.' });
    }
  }

  if (pathname === '/api/health') {
    if (req.method !== 'GET') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    const javaInfo = getJavaInfo();
    if (!javaInfo.ok) detectJava();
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
      authConfigured: isAuthConfigured(),
      authRequired: isAuthRequired(),
      lsp: lspStatus(),
      limits: LIMITS
    });
  }

  if (pathname === '/api/auth/request-otp') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    return dispatchAsync(handleRequestOtp, req, res, 'Erreur auth : ');
  }

  if (pathname === '/api/auth/verify-otp') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    return dispatchAsync(handleVerifyOtp, req, res, 'Erreur auth : ');
  }

  if (pathname === '/api/auth/refresh') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    return dispatchAsync(handleRefresh, req, res, 'Erreur auth : ');
  }

  if (pathname === '/api/auth/me') {
    if (req.method !== 'GET') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    return dispatchAsync(handleMe, req, res, 'Erreur auth : ');
  }

  if (pathname === '/api/run') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    return dispatchAsync(async function (request, response) {
      let rateKey = null;
      if (isAuthRequired()) {
        const user = await verifyRequestAuth(request);
        if (!user) {
          return sendJson(response, 401, {
            error: 'Connexion par email requise pour exécuter du code Java.',
            authRequired: true
          });
        }
        const userBlock = isBlocked({ email: user.email, ip: getClientIp(request) });
        if (userBlock.blocked) {
          return sendJson(response, 403, { error: 'Compte bloqué par l’administrateur.' });
        }
        request._userEmail = user.email;
        trackUser({ email: user.email, type: 'verified', ip: getClientIp(request), incRequest: true });
        rateKey = 'user:' + user.id;
      }
      if (!enforceRateLimit(request, response, 'run', RUN_LIMIT, RUN_WINDOW_MS, 'exécutions Java', rateKey)) return;
      return handleRun(request, response);
    }, req, res, 'Erreur interne : ');
  }

  if (pathname === '/api/groq-models') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    if (!enforceRateLimit(req, res, 'ai', AI_LIMIT, AI_WINDOW_MS, 'requêtes IA')) return;
    return dispatchAsync(handleGroqModels, req, res, 'Erreur interne : ');
  }

  if (pathname === '/api/ask') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    if (!enforceRateLimit(req, res, 'ai', AI_LIMIT, AI_WINDOW_MS, 'requêtes IA')) return;
    return dispatchAsync(handleAskAI, req, res, 'Erreur interne : ');
  }

  if (pathname === '/api/sql') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    return dispatchAsync(handleSql, req, res, 'Erreur SQL interne : ');
  }

  if (pathname === '/api/pageview') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée.' });
    return dispatchAsync(async function (request, response) {
      let body = {};
      try { body = JSON.parse((await readBody(request, 1024)) || '{}'); } catch (_e) {}
      recordPageview(body && body.page);
      response.writeHead(204, { 'Cache-Control': 'no-store' });
      response.end();
    }, req, res, 'Erreur pageview : ');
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
      console.error('     Learn Academy est peut-être déjà lancé : ouvrez http://' + DISPLAY_HOST + ':' + PORT);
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
    console.log('  🎓  Learn Academy est lancé !');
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
  flushStateSync();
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
