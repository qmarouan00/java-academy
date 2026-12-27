/* ==========================================================================
   Learn Academy — Admin Store, Blocklist & Bounded Traffic Telemetry
   Stockage léger dans .data/ (zéro dépendance, mémoire bornée, écriture atomique) :
   - .data/blocked.json : emails et hash IP bloqués (vérification O(1) en RAM)
   - .data/users.json   : annuaire des utilisateurs (vérifiés + invités avis)
   - .data/traffic.json : compteurs agrégés + buffer circulaire des 200 requêtes
   Routes admin (/api/admin/*) protégées par Bearer ADMIN_REVIEW_TOKEN en prod
   (ou strictement 127.0.0.1 en local sans token).
   ========================================================================== */
'use strict';

const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { sendJson, readBody } = require('./http');
const { getClientIp } = require('./rate-limit');

const DATA_DIR = path.join(__dirname, '..', '.data');
const BLOCKED_PATH = path.join(DATA_DIR, 'blocked.json');
const USERS_PATH = path.join(DATA_DIR, 'users.json');
const TRAFFIC_PATH = path.join(DATA_DIR, 'traffic.json');
const ERRORS_PATH = path.join(DATA_DIR, 'errors.json');
const POWER_PATH = path.join(DATA_DIR, 'power.json');
const REVOKED_PATH = path.join(DATA_DIR, 'revoked.json');
const REVIEWS_PATH = path.join(DATA_DIR, 'reviews.jsonl');

const MAX_RECENT_EVENTS = 250;
const MAX_ERROR_LOGS = 100;
const MAX_USERS = 5000;
const MAX_BODY = 16 * 1024;
const IP_SALT = String(process.env.REVIEW_IP_SALT || 'learn-academy-ip-salt');

function hashIp(ip) {
  return crypto
    .createHash('sha256')
    .update(IP_SALT + ':' + String(ip || 'unknown'))
    .digest('hex')
    .slice(0, 16);
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase().slice(0, 254);
}

function isValidEmail(email) {
  const clean = normalizeEmail(email);
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean) && clean.length <= 254;
}

function isLoopbackReq(req) {
  const addr = String((req && req.socket && req.socket.remoteAddress) || '');
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  if (ba.length !== bb.length || ba.length === 0) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function isAdminAuthorized(req) {
  const token = String(process.env.ADMIN_REVIEW_TOKEN || '').trim();
  const isProd = Boolean(process.env.RAILWAY_ENVIRONMENT || token);
  if (!isProd) return isLoopbackReq(req);
  if (!token) return false;
  const auth = String((req.headers && req.headers.authorization) || '').trim();
  if (!/^Bearer\s+/i.test(auth)) return false;
  return safeEqual(auth.replace(/^Bearer\s+/i, '').trim(), token);
}

async function atomicWriteJson(filePath, obj) {
  await fsp.mkdir(path.dirname(filePath), { recursive: true });
  const tmp = filePath + '.' + process.pid + '.' + Date.now() + '.tmp';
  await fsp.writeFile(tmp, JSON.stringify(obj, null, 2), 'utf8');
  await fsp.rename(tmp, filePath);
}

function readJsonSyncSafe(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (_e) {
    return fallback;
  }
}

/* ----------------------------- Server Power / Kill-Switch ---------------- */
const powerState = readJsonSyncSafe(POWER_PATH, {
  online: true,
  message: 'La plateforme est temporairement hors ligne pour maintenance.',
  updatedAt: null
});
if (typeof powerState.online !== 'boolean') powerState.online = true;

function isServerOnline() {
  return powerState.online !== false;
}

function getPowerState() {
  return Object.assign({}, powerState);
}

async function setPowerState(online, message) {
  powerState.online = Boolean(online);
  if (typeof message === 'string' && message.trim()) {
    powerState.message = message.trim().slice(0, 240);
  }
  powerState.updatedAt = new Date().toISOString();
  await atomicWriteJson(POWER_PATH, powerState);
  return getPowerState();
}

/* ----------------------------- Session Revocation (Force Disconnect) ----- */
const revokedState = readJsonSyncSafe(REVOKED_PATH, {});

function isTokenRevoked(email, issuedAtMs) {
  const clean = normalizeEmail(email);
  if (!clean) return false;
  const cutoff = Number(revokedState[clean]) || 0;
  if (!cutoff) return false;
  // Si iat est connu et postérieur à la révocation, la nouvelle session est valide
  if (issuedAtMs && issuedAtMs >= cutoff) return false;
  return true;
}

async function revokeUserSessions(email) {
  const clean = normalizeEmail(email);
  if (!isValidEmail(clean)) throw new Error('Adresse email invalide.');
  revokedState[clean] = Date.now();
  await atomicWriteJson(REVOKED_PATH, revokedState);
  return revokedState[clean];
}

/* ----------------------------- Blocklist (RAM + JSON) -------------------- */
const blockedState = readJsonSyncSafe(BLOCKED_PATH, { emails: {}, ips: {} });
if (!blockedState.emails || typeof blockedState.emails !== 'object') blockedState.emails = {};
if (!blockedState.ips || typeof blockedState.ips !== 'object') blockedState.ips = {};

function isBlocked(opts) {
  const email = opts && opts.email ? normalizeEmail(opts.email) : '';
  const ipHash = opts && opts.ipHash ? String(opts.ipHash) : (opts && opts.ip ? hashIp(opts.ip) : '');
  if (email && blockedState.emails[email]) {
    return { blocked: true, by: 'email', reason: blockedState.emails[email].reason || 'Email bloqué.' };
  }
  if (ipHash && blockedState.ips[ipHash]) {
    return { blocked: true, by: 'ip', reason: blockedState.ips[ipHash].reason || 'Adresse IP bloquée.' };
  }
  return { blocked: false };
}

async function blockTarget(type, value, reason) {
  const cleanReason = String(reason || '').trim().slice(0, 200) || 'Bloqué par l’administrateur';
  const now = new Date().toISOString();
  if (type === 'email') {
    const email = normalizeEmail(value);
    if (!isValidEmail(email)) throw new Error('Adresse email invalide.');
    blockedState.emails[email] = { value: email, type: 'email', reason: cleanReason, blockedAt: now };
  } else if (type === 'ip') {
    const ipHash = String(value || '').trim().toLowerCase().slice(0, 64);
    if (!ipHash) throw new Error('Hash IP manquant.');
    blockedState.ips[ipHash] = { value: ipHash, type: 'ip', reason: cleanReason, blockedAt: now };
  } else {
    throw new Error('Type invalide (email ou ip attendu).');
  }
  await atomicWriteJson(BLOCKED_PATH, blockedState);
}

async function unblockTarget(type, value) {
  if (type === 'email') {
    delete blockedState.emails[normalizeEmail(value)];
  } else if (type === 'ip') {
    delete blockedState.ips[String(value || '').trim().toLowerCase()];
  } else {
    throw new Error('Type invalide (email ou ip attendu).');
  }
  await atomicWriteJson(BLOCKED_PATH, blockedState);
}

/* ----------------------------- Users Directory --------------------------- */
const usersState = readJsonSyncSafe(USERS_PATH, {});
let usersDirty = false;
let usersSaveTimer = null;

function scheduleUsersSave() {
  usersDirty = true;
  if (usersSaveTimer) return;
  usersSaveTimer = setTimeout(function () {
    usersSaveTimer = null;
    if (!usersDirty) return;
    usersDirty = false;
    atomicWriteJson(USERS_PATH, usersState).catch(function () {});
  }, 5000);
  if (usersSaveTimer.unref) usersSaveTimer.unref();
}

function trackUser(opts) {
  const email = normalizeEmail(opts && opts.email);
  if (!isValidEmail(email)) return;
  const now = new Date().toISOString();
  let u = usersState[email];
  if (!u) {
    const keys = Object.keys(usersState);
    if (keys.length >= MAX_USERS) {
      // Éviction du plus ancien invité inactif pour borner la mémoire
      keys.sort(function (a, b) {
        return String((usersState[a] && usersState[a].lastSeen) || '').localeCompare(
          String((usersState[b] && usersState[b].lastSeen) || '')
        );
      });
      delete usersState[keys[0]];
    }
    u = {
      email: email,
      type: opts.type === 'verified' ? 'verified' : 'guest',
      firstSeen: now,
      lastSeen: now,
      reviewCount: 0,
      requestCount: 0,
      lastIpHash: ''
    };
    usersState[email] = u;
  }
  if (opts.type === 'verified') u.type = 'verified';
  u.lastSeen = now;
  if (opts.ipHash) u.lastIpHash = String(opts.ipHash);
  else if (opts.ip) u.lastIpHash = hashIp(opts.ip);
  if (opts.incReview) u.reviewCount = (u.reviewCount || 0) + 1;
  if (opts.incRequest) u.requestCount = (u.requestCount || 0) + 1;
  scheduleUsersSave();
}

/* ----------------------------- Error & Crash Log Ring Buffer ------------- */
const errorLogs = readJsonSyncSafe(ERRORS_PATH, []);
const safeErrorLogs = Array.isArray(errorLogs) ? errorLogs.slice(0, MAX_ERROR_LOGS) : [];
let errorsSaveTimer = null;

function scheduleErrorsSave() {
  if (errorsSaveTimer) return;
  errorsSaveTimer = setTimeout(function () {
    errorsSaveTimer = null;
    atomicWriteJson(ERRORS_PATH, safeErrorLogs).catch(function () {});
  }, 5000);
  if (errorsSaveTimer.unref) errorsSaveTimer.unref();
}

function recordError(level, source, message, stack) {
  safeErrorLogs.unshift({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    ts: new Date().toISOString(),
    level: level || 'error', // 'crash' | '5xx' | 'error' | 'warn'
    source: String(source || 'server').slice(0, 80),
    message: String(message || '').slice(0, 400),
    stack: String(stack || '').slice(0, 1200)
  });
  if (safeErrorLogs.length > MAX_ERROR_LOGS) safeErrorLogs.length = MAX_ERROR_LOGS;
  scheduleErrorsSave();
}

// Capture non-destructive des crashes / rejections sans empêcher Node de gérer le cycle normal
process.on('uncaughtExceptionMonitor', function (err) {
  recordError('crash', 'uncaughtException', err && err.message ? err.message : String(err), err && err.stack ? err.stack : '');
});
process.on('unhandledRejection', function (reason) {
  const msg = reason && reason.message ? reason.message : String(reason);
  const st = reason && reason.stack ? reason.stack : '';
  recordError('crash', 'unhandledRejection', msg, st);
});

/* ----------------------------- Traffic Telemetry ------------------------- */
const trafficState = readJsonSyncSafe(TRAFFIC_PATH, {
  startedAt: new Date().toISOString(),
  totalRequests: 0,
  byRoute: {},
  byPage: { index: 0, java: 0, bdd: 0, reviews: 0 },
  byStatus: { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0 },
  hourly: {},
  daily: {},
  monthly: {},
  recent: []
});
if (!trafficState.byRoute) trafficState.byRoute = {};
if (!trafficState.byPage) trafficState.byPage = { index: 0, java: 0, bdd: 0, reviews: 0 };
if (!trafficState.byStatus) trafficState.byStatus = { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0 };
if (!trafficState.hourly) trafficState.hourly = {};
if (!trafficState.daily) trafficState.daily = {};
if (!trafficState.monthly) trafficState.monthly = {};

const recentEvents = Array.isArray(trafficState.recent) ? trafficState.recent.slice(0, MAX_RECENT_EVENTS) : [];
trafficState.recent = recentEvents;
let trafficDirty = false;
let trafficSaveTimer = null;

function flushStateSync() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (trafficDirty) {
      trafficState.recent = recentEvents;
      fs.writeFileSync(TRAFFIC_PATH, JSON.stringify(trafficState, null, 2), 'utf8');
      trafficDirty = false;
    }
    if (usersDirty) {
      fs.writeFileSync(USERS_PATH, JSON.stringify(usersState, null, 2), 'utf8');
      usersDirty = false;
    }
  } catch (_e) { /* ignore on exit */ }
}
process.on('beforeExit', flushStateSync);

function scheduleTrafficSave() {
  trafficDirty = true;
  if (trafficSaveTimer) return;
  trafficSaveTimer = setTimeout(function () {
    trafficSaveTimer = null;
    if (!trafficDirty) return;
    trafficDirty = false;
    trafficState.recent = recentEvents;
    atomicWriteJson(TRAFFIC_PATH, trafficState).catch(function (err) {
      console.error('[admin-store] failed to save traffic.json:', err && err.message ? err.message : err);
    });
  }, 2000);
  if (trafficSaveTimer.unref) trafficSaveTimer.unref();
}

const ALLOWED_PAGES = new Set(['index', 'java', 'bdd', 'reviews']);

function recordPageview(pageKey) {
  const clean = String(pageKey || '').trim().toLowerCase();
  if (!ALLOWED_PAGES.has(clean)) return false;
  trafficState.byPage[clean] = (trafficState.byPage[clean] || 0) + 1;
  scheduleTrafficSave();
  return true;
}

function classifyRoute(pathname) {
  if (pathname.startsWith('/api/run')) return '/api/run';
  if (pathname.startsWith('/api/ask') || pathname.startsWith('/api/groq-models')) return '/api/ask';
  if (pathname.startsWith('/api/sql')) return '/api/sql';
  if (pathname.startsWith('/api/reviews')) return '/api/reviews';
  if (pathname.startsWith('/api/auth')) return '/api/auth';
  if (pathname.startsWith('/api/health')) return '/api/health';
  if (pathname.startsWith('/api/admin')) return '/api/admin';
  if (pathname === '/' || pathname.endsWith('.html')) return 'pages';
  return 'assets';
}

function pruneOldBuckets() {
  const hKeys = Object.keys(trafficState.hourly).sort();
  while (hKeys.length > 48) delete trafficState.hourly[hKeys.shift()];
  const dKeys = Object.keys(trafficState.daily).sort();
  while (dKeys.length > 400) delete trafficState.daily[dKeys.shift()];
  const mKeys = Object.keys(trafficState.monthly).sort();
  while (mKeys.length > 36) delete trafficState.monthly[mKeys.shift()];
}

function recordTraffic(req, res, pathname, startMs) {
  // Ne pas polluer le trafic utilisateur avec les appels du dashboard admin
  if (pathname.startsWith('/api/admin')) return;
  const bucket = classifyRoute(pathname);
  const status = Number(res.statusCode) || 200;
  const ms = Math.max(0, Date.now() - startMs);
  const ipHash = hashIp(getClientIp(req));
  const now = new Date();
  const iso = now.toISOString();
  const hourKey = iso.slice(0, 13) + ':00';
  const dayKey = iso.slice(0, 10);
  const monthKey = iso.slice(0, 7);

  trafficState.totalRequests = (trafficState.totalRequests || 0) + 1;
  trafficState.byRoute[bucket] = (trafficState.byRoute[bucket] || 0) + 1;
  const sGroup = status >= 500 ? '5xx' : (status >= 400 ? '4xx' : (status >= 300 ? '3xx' : '2xx'));
  trafficState.byStatus[sGroup] = (trafficState.byStatus[sGroup] || 0) + 1;
  trafficState.hourly[hourKey] = (trafficState.hourly[hourKey] || 0) + 1;
  trafficState.daily[dayKey] = (trafficState.daily[dayKey] || 0) + 1;
  trafficState.monthly[monthKey] = (trafficState.monthly[monthKey] || 0) + 1;
  pruneOldBuckets();

  if (pathname.startsWith('/api/') || bucket === 'pages') {
    recentEvents.unshift({
      ts: now.toISOString(),
      method: req.method || 'GET',
      path: pathname,
      status: status,
      ms: ms,
      ipHash: ipHash,
      email: (req._userEmail || '')
    });
    if (recentEvents.length > MAX_RECENT_EVENTS) recentEvents.length = MAX_RECENT_EVENTS;
  }
  if (status >= 500) {
    recordError('5xx', req.method + ' ' + pathname, 'HTTP ' + status + ' (' + ms + ' ms)', 'ipHash=' + ipHash + (req._userEmail ? ' email=' + req._userEmail : ''));
  }

  scheduleTrafficSave();
}

/* ----------------------------- Reviews Helper ---------------------------- */
async function readAllReviews() {
  let lines = [];
  try {
    const content = await fsp.readFile(REVIEWS_PATH, 'utf8');
    lines = content.split('\n').filter(Boolean);
  } catch (_e) {
    return [];
  }
  const reviews = [];
  for (let i = lines.length - 1; i >= 0; i--) {
    try { reviews.push(JSON.parse(lines[i])); } catch (_e) { /* skip */ }
  }
  return reviews;
}

async function deleteReviewById(id) {
  const targetId = String(id || '').trim();
  if (!targetId) return false;
  let lines = [];
  try {
    const content = await fsp.readFile(REVIEWS_PATH, 'utf8');
    lines = content.split('\n').filter(Boolean);
  } catch (_e) {
    return false;
  }
  const kept = [];
  let removed = false;
  for (let i = 0; i < lines.length; i++) {
    try {
      const obj = JSON.parse(lines[i]);
      if (String(obj.id) === targetId) {
        removed = true;
        continue;
      }
    } catch (_e) { /* keep */ }
    kept.push(lines[i]);
  }
  if (!removed) return false;
  await fsp.mkdir(path.dirname(REVIEWS_PATH), { recursive: true });
  const tmp = REVIEWS_PATH + '.' + process.pid + '.' + Date.now() + '.tmp';
  await fsp.writeFile(tmp, kept.length ? kept.join('\n') + '\n' : '', 'utf8');
  await fsp.rename(tmp, REVIEWS_PATH);
  return true;
}

function buildLast24hSeries() {
  const out = [];
  const now = new Date();
  for (let i = 23; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 3600 * 1000);
    const key = d.toISOString().slice(0, 13) + ':00';
    out.push({
      label: key.slice(11, 16),
      hour: key.slice(11, 16),
      key: key,
      count: trafficState.hourly[key] || 0
    });
  }
  return out;
}

function buildDailySeries(days) {
  const out = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400 * 1000);
    const key = d.toISOString().slice(0, 10);
    const ddmm = key.slice(8, 10) + '/' + key.slice(5, 7);
    out.push({ label: ddmm, key: key, count: trafficState.daily[key] || 0 });
  }
  return out;
}

function buildYearlySeries() {
  const out = [];
  const now = new Date();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    const mmyy = key.slice(5, 7) + '/' + key.slice(2, 4);
    out.push({ label: mmyy, key: key, count: trafficState.monthly[key] || 0 });
  }
  return out;
}

function buildAllSeries() {
  return {
    '24h': buildLast24hSeries(),
    '7d': buildDailySeries(7),
    '30d': buildDailySeries(30),
    '1y': buildYearlySeries()
  };
}

/* ----------------------------- Admin HTTP Router ------------------------- */
async function handleAdmin(req, res, meta) {
  if (!isAdminAuthorized(req)) {
    return sendJson(res, 401, { error: 'Accès administrateur non autorisé.' });
  }

  const urlObj = new URL(req.url || '/api/admin', 'http://localhost');
  const pathname = urlObj.pathname;

  if (pathname === '/api/admin/overview' && req.method === 'GET') {
    const reviews = await readAllReviews();
    const ratings = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;
    for (let i = 0; i < reviews.length; i++) {
      const r = Number(reviews[i].rating) || 0;
      if (ratings[r] != null) { ratings[r]++; sum += r; }
    }
    const avgRating = reviews.length ? Number((sum / reviews.length).toFixed(2)) : 0;
    const mem = process.memoryUsage();
    return sendJson(res, 200, {
      ok: true,
      server: {
        online: isServerOnline(),
        power: getPowerState(),
        uptimeSec: Math.floor(process.uptime()),
        memoryMb: Math.round(mem.rss / (1024 * 1024)),
        java: meta && meta.java ? meta.java : null,
        lsp: meta && meta.lsp ? meta.lsp : null,
        sql: meta && meta.sql ? meta.sql : null
      },
      traffic: {
        totalRequests: trafficState.totalRequests || 0,
        byRoute: trafficState.byRoute,
        byPage: trafficState.byPage,
        byStatus: trafficState.byStatus,
        last24h: buildLast24hSeries(),
        series: buildAllSeries()
      },
      reviews: {
        total: reviews.length,
        avgRating: avgRating,
        distribution: ratings
      },
      users: {
        total: Object.keys(usersState).length,
        verified: Object.values(usersState).filter(function (u) { return u.type === 'verified'; }).length,
        guests: Object.values(usersState).filter(function (u) { return u.type !== 'verified'; }).length
      },
      blocked: {
        emails: Object.keys(blockedState.emails).length,
        ips: Object.keys(blockedState.ips).length
      }
    });
  }

  if (pathname === '/api/admin/reviews' && req.method === 'GET') {
    let reviews = await readAllReviews();
    const course = urlObj.searchParams.get('course');
    const q = String(urlObj.searchParams.get('q') || '').trim().toLowerCase();
    if (course && course !== 'all') {
      reviews = reviews.filter(function (r) { return r.course === course; });
    }
    if (q) {
      reviews = reviews.filter(function (r) {
        return (
          String(r.email || r.author || '').toLowerCase().includes(q) ||
          String(r.message || '').toLowerCase().includes(q) ||
          String(r.module || '').toLowerCase().includes(q)
        );
      });
    }
    const format = urlObj.searchParams.get('format') || 'json';
    if (format === 'csv') {
      const cols = ['id', 'created_at', 'rating', 'course', 'category', 'module', 'email', 'user_type', 'ip_hash', 'message', 'page_url'];
      const esc = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
      const csv = [cols.join(',')]
        .concat(reviews.map(function (r) { return cols.map(function (c) { return esc(c === 'email' ? (r.email || r.author || '') : r[c]); }).join(','); }))
        .join('\n');
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="learn-academy-reviews.csv"',
        'Cache-Control': 'no-store'
      });
      res.end(csv);
      return;
    }
    const enriched = reviews.map(function (r) {
      const em = normalizeEmail(r.email || r.author || '');
      return Object.assign({}, r, {
        email: em || r.author || '',
        blockedEmail: Boolean(em && blockedState.emails[em]),
        blockedIp: Boolean(r.ip_hash && blockedState.ips[r.ip_hash])
      });
    });
    return sendJson(res, 200, { ok: true, count: enriched.length, reviews: enriched });
  }

  if (pathname.startsWith('/api/admin/reviews/') && req.method === 'DELETE') {
    const id = decodeURIComponent(pathname.slice('/api/admin/reviews/'.length));
    const ok = await deleteReviewById(id);
    if (!ok) return sendJson(res, 404, { error: 'Avis introuvable.' });
    return sendJson(res, 200, { ok: true, deletedId: id });
  }

  if (pathname === '/api/admin/users' && req.method === 'GET') {
    // Fusionner les anciens avis qui contiennent un email mais pas encore dans usersState
    const reviews = await readAllReviews();
    for (let i = 0; i < reviews.length; i++) {
      const r = reviews[i];
      const em = normalizeEmail(r.email || r.author || '');
      if (isValidEmail(em) && !usersState[em]) {
        usersState[em] = {
          email: em,
          type: r.user_type === 'verified' ? 'verified' : 'guest',
          firstSeen: r.created_at || new Date().toISOString(),
          lastSeen: r.created_at || new Date().toISOString(),
          reviewCount: 1,
          requestCount: 0,
          lastIpHash: r.ip_hash || ''
        };
      }
    }
    const list = Object.values(usersState)
      .map(function (u) {
        return Object.assign({}, u, {
          blocked: Boolean(blockedState.emails[u.email] || (u.lastIpHash && blockedState.ips[u.lastIpHash]))
        });
      })
      .sort(function (a, b) {
        return String(b.lastSeen || '').localeCompare(String(a.lastSeen || ''));
      });
    return sendJson(res, 200, { ok: true, count: list.length, users: list });
  }

  if (pathname === '/api/admin/blocked' && req.method === 'GET') {
    return sendJson(res, 200, {
      ok: true,
      emails: Object.values(blockedState.emails),
      ips: Object.values(blockedState.ips)
    });
  }

  if (pathname === '/api/admin/block' && req.method === 'POST') {
    let body;
    try { body = JSON.parse((await readBody(req, MAX_BODY)) || '{}'); } catch (_e) {
      return sendJson(res, 400, { error: 'JSON invalide.' });
    }
    try {
      await blockTarget(body.type, body.value, body.reason);
      return sendJson(res, 200, { ok: true });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (pathname === '/api/admin/unblock' && req.method === 'POST') {
    let body;
    try { body = JSON.parse((await readBody(req, MAX_BODY)) || '{}'); } catch (_e) {
      return sendJson(res, 400, { error: 'JSON invalide.' });
    }
    try {
      await unblockTarget(body.type, body.value);
      return sendJson(res, 200, { ok: true });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (pathname === '/api/admin/disconnect' && req.method === 'POST') {
    let body;
    try { body = JSON.parse((await readBody(req, MAX_BODY)) || '{}'); } catch (_e) {
      return sendJson(res, 400, { error: 'JSON invalide.' });
    }
    try {
      const revokedAt = await revokeUserSessions(body.email);
      if (meta && typeof meta.onDisconnectUser === 'function') {
        try { meta.onDisconnectUser(normalizeEmail(body.email)); } catch (_e) { /* ignore */ }
      }
      return sendJson(res, 200, { ok: true, email: normalizeEmail(body.email), revokedAt: revokedAt });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (pathname === '/api/admin/traffic' && req.method === 'GET') {
    return sendJson(res, 200, {
      ok: true,
      totalRequests: trafficState.totalRequests || 0,
      byRoute: trafficState.byRoute,
      byPage: trafficState.byPage,
      byStatus: trafficState.byStatus,
      last24h: buildLast24hSeries(),
      series: buildAllSeries(),
      recent: recentEvents
    });
  }

  if (pathname === '/api/admin/server-report' && req.method === 'GET') {
    const mem = process.memoryUsage();
    const totalMemMb = Math.round(os.totalmem() / (1024 * 1024));
    const freeMemMb = Math.round(os.freemem() / (1024 * 1024));
    const fileSizeKb = function (p) {
      try { return Number((fs.statSync(p).size / 1024).toFixed(1)); } catch (_e) { return 0; }
    };
    return sendJson(res, 200, {
      ok: true,
      power: getPowerState(),
      process: {
        pid: process.pid,
        nodeVersion: process.version,
        platform: process.platform + ' ' + process.arch,
        uptimeSec: Math.floor(process.uptime()),
        rssMb: Math.round(mem.rss / (1024 * 1024)),
        heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
        heapTotalMb: Math.round(mem.heapTotal / (1024 * 1024)),
        externalMb: Math.round((mem.external || 0) / (1024 * 1024))
      },
      host: {
        cpus: os.cpus().length,
        loadAvg: os.loadavg().map(function (v) { return Number(v.toFixed(2)); }),
        totalMemMb: totalMemMb,
        freeMemMb: freeMemMb,
        usedMemPct: totalMemMb ? Math.round(((totalMemMb - freeMemMb) / totalMemMb) * 100) : 0
      },
      subsystems: {
        java: meta && meta.java ? meta.java : null,
        lsp: meta && meta.lsp ? meta.lsp : null,
        sql: meta && meta.sql ? meta.sql : null
      },
      storageKb: {
        reviews: fileSizeKb(REVIEWS_PATH),
        users: fileSizeKb(USERS_PATH),
        traffic: fileSizeKb(TRAFFIC_PATH),
        blocked: fileSizeKb(BLOCKED_PATH),
        errors: fileSizeKb(ERRORS_PATH)
      },
      errors: safeErrorLogs
    });
  }

  if (pathname === '/api/admin/power' && req.method === 'POST') {
    let body;
    try { body = JSON.parse((await readBody(req, MAX_BODY)) || '{}'); } catch (_e) {
      return sendJson(res, 400, { error: 'JSON invalide.' });
    }
    const nextOnline = Boolean(body.online);
    const updated = await setPowerState(nextOnline, body.message);
    if (!nextOnline && meta && typeof meta.onPowerOff === 'function') {
      try { meta.onPowerOff(); } catch (_e) { /* ignore */ }
    }
    return sendJson(res, 200, { ok: true, power: updated });
  }

  if (pathname === '/api/admin/restart' && req.method === 'POST') {
    flushStateSync();
    sendJson(res, 200, { ok: true, restarting: true });
    if (meta && typeof meta.onRestart === 'function') {
      setTimeout(function () { meta.onRestart(); }, 300);
    }
    return;
  }

  /* Dedicated Admin AI Assistant (completely separate from student Java Tutor) */
  if (pathname === '/api/admin/ask' && req.method === 'POST') {
    let body;
    try { body = JSON.parse((await readBody(req, 64 * 1024)) || '{}'); } catch (_e) {
      return sendJson(res, 400, { error: 'JSON invalide.' });
    }
    const apiKey = String(body.apiKey || process.env.GROQ_API_KEY || '').trim();
    if (!apiKey) {
      return sendJson(res, 401, { error: 'Clé GROQ_API_KEY manquante dans .env ou sur Railway.' });
    }
    const question = String(body.question || '').trim();
    if (!question) return sendJson(res, 400, { error: 'Question vide.' });

    const snapshot = typeof body.snapshot === 'string' ? body.snapshot.slice(0, 12000) : '';
    const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
    const modelMode = body.modelMode === 'manual' ? 'manual' : 'auto';
    let model = String(body.model || '').trim();

    // Ne JAMAIS deviner un modèle : interroger dynamiquement /openai/v1/models pour cette clé
    if (modelMode === 'auto' || !model) {
      try {
        const mRes = await fetch('https://api.groq.com/openai/v1/models', {
          headers: { Authorization: 'Bearer ' + apiKey }
        });
        if (mRes.ok) {
          const mJson = await mRes.json().catch(function () { return {}; });
          const ids = (Array.isArray(mJson.data) ? mJson.data : [])
            .map(function (m) { return String(m && m.id || ''); })
            .filter(function (id) {
              return id && !/whisper|tts|guard|safeguard|prompt-guard|orpheus|playai/i.test(id);
            });
          if (ids.length) {
            const preferred = [
              /gpt-oss-120b/i,
              /qwen.*32b|qwen.*27b|qwen/i,
              /llama-3\.3-70b/i,
              /gpt-oss-20b/i,
              /llama-3\.1-8b/i
            ];
            let picked = '';
            for (let p = 0; p < preferred.length; p++) {
              const hit = ids.find(function (id) { return preferred[p].test(id); });
              if (hit) { picked = hit; break; }
            }
            model = picked || ids[0];
          }
        }
      } catch (_e) { /* keep requested model if any */ }
    }
    if (!model) {
      return sendJson(res, 400, { error: 'Aucun modèle Groq disponible pour cette clé API. Vérifiez vos paramètres IA.' });
    }

    const isVisualize = /^\/visualize(?:\s+|$)/i.test(question);
    const adminSystem = [
      "Tu es l'assistant administrateur privé de la plateforme Learn Academy (FST Tétouan · Licence IIDL).",
      "L'utilisateur qui te parle EST l'administrateur authentifié. Ne refuse jamais ses demandes d'administration et ne te présente jamais comme un tuteur Java.",
      "Réponds en français de manière claire, structurée et professionnelle (titres ##, tableaux Markdown, listes courtes, chiffres précis).",
      "RÈGLE STRICTE : N'utilise JAMAIS d'emojis Unicode (pas de ✅, ❌, ⚠️, 🚫, 📊, 🚀, 🔥, etc.) ni de balises HTML brutes (<br>, <b>) nulle part, et aucune icône dans les blocs de code.",
      "SCHÉMAS SVG : Quand l'administrateur demande un schéma, un graphe, un flux ou utilise /visualize, produis un bloc :::diagram valide avec cette syntaxe exacte :",
      ":::diagram Titre du schéma",
      "dir: LR",
      "node a \"Client / Pages\" [accent]",
      "  sub: 120 visites",
      "node b \"API Railway\" [green]",
      "  sub: 70 Mo RAM",
      "a -> b : /api/run",
      ":::",
      "Tones autorisés : [accent], [green], [amber], [red], [muted]. Directions : LR ou TB.",
      isVisualize ? "L'administrateur a demandé /visualize : génère un schéma :::diagram clair et pertinent basé sur les données en direct, suivi d'un bref commentaire." : "",
      "Si tu recommandes une action concrète, ajoute à la fin de ta réponse (une par ligne) :",
      "[ACTION:block_email:adresse@exemple.com] ou [ACTION:block_ip:hash_ip] ou [ACTION:export_csv] ou [ACTION:power_off] ou [ACTION:power_on]",
      "",
      "ÉTAT EN DIRECT DE LA PLATEFORME :",
      snapshot || '{}'
    ].filter(Boolean).join('\n');

    const messages = [{ role: 'system', content: adminSystem }];
    history.forEach(function (m) {
      if (m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string') {
        messages.push({ role: m.role, content: m.content.slice(0, 3000) });
      }
    });
    messages.push({ role: 'user', content: question });

    try {
      const upstream = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + apiKey
        },
        body: JSON.stringify({
          model: model,
          messages: messages,
          temperature: 0.3,
          max_tokens: 1400,
          stream: true
        })
      });

      if (!upstream.ok) {
        const errJson = await upstream.json().catch(function () { return {}; });
        const msg = (errJson && errJson.error && errJson.error.message) || ('Erreur Groq HTTP ' + upstream.status);
        return sendJson(res, upstream.status, { error: msg });
      }

      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-store',
        Connection: 'keep-alive'
      });

      const reader = upstream.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buf += decoder.decode(chunk.value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop() || '';
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i].trim();
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (payload === '[DONE]') {
            res.write('data: {"done":true}\n\n');
            continue;
          }
          try {
            const parsed = JSON.parse(payload);
            const delta = parsed.choices && parsed.choices[0] && parsed.choices[0].delta && parsed.choices[0].delta.content;
            if (delta) res.write('data: ' + JSON.stringify({ delta: delta }) + '\n\n');
          } catch (_e) { /* skip */ }
        }
      }
      res.end();
      return;
    } catch (err) {
      if (!res.headersSent) return sendJson(res, 502, { error: 'Erreur Groq : ' + (err && err.message ? err.message : err) });
      res.end();
      return;
    }
  }

  return sendJson(res, 404, { error: 'Route admin introuvable.' });
}

module.exports = {
  hashIp,
  normalizeEmail,
  isValidEmail,
  isServerOnline,
  getPowerState,
  isTokenRevoked,
  revokeUserSessions,
  isBlocked,
  trackUser,
  recordTraffic,
  recordPageview,
  recordError,
  flushStateSync,
  handleAdmin
};
