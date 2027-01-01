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
const { resolveGeoFast, scheduleGeoLookup, buildVisitorHash } = require('./geoip');
const { createAnalyticsDb } = require('./analytics-db');
const platformConfig = require('./platform-config');
const { handleAdminAsk } = require('./admin-ai');

const DATA_DIR = path.join(__dirname, '..', '.data');
const analyticsDb = createAnalyticsDb({ dataDir: DATA_DIR });
const BLOCKED_PATH = path.join(DATA_DIR, 'blocked.json');
const IP_LABELS_PATH = path.join(DATA_DIR, 'ip-labels.json');
const USERS_PATH = path.join(DATA_DIR, 'users.json');
const TRAFFIC_PATH = path.join(DATA_DIR, 'traffic.json');
const ERRORS_PATH = path.join(DATA_DIR, 'errors.json');
const POWER_PATH = path.join(DATA_DIR, 'power.json');
const SERVICES_PATH = path.join(DATA_DIR, 'services.json');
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

/* ----------------------------- Admin Auth & RBAC (Admin / Moderator) ----- */
const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const ADMIN_ONLY_ROUTES = new Set([
  'POST /api/admin/services',
  'POST /api/admin/flags',
  'POST /api/admin/limits',
  'POST /api/admin/platform',
  'POST /api/admin/alerts-config',
  'POST /api/admin/alerts-test',
  'GET /api/admin/backup',
  'POST /api/admin/maintenance',
  'POST /api/admin/power',
  'POST /api/admin/restart',
  'GET /api/admin/audit'
]);

const ROLE_PERMISSIONS = {
  admin: [
    'overview', 'features', 'monitoring', 'users', 'reviews', 'controls', 'audit', 'ai',
    'moderate_reviews', 'moderate_users', 'manage_services', 'manage_flags',
    'manage_limits', 'manage_platform', 'manage_alerts', 'backup', 'maintenance', 'power', 'restart'
  ],
  moderator: [
    'overview', 'features', 'monitoring', 'users', 'reviews', 'ai',
    'moderate_reviews', 'moderate_users'
  ]
};

function getSessionSecret() {
  return String(
    process.env.ADMIN_SESSION_SECRET ||
    process.env.ADMIN_REVIEW_TOKEN ||
    process.env.JWT_SECRET ||
    (IP_SALT + ':admin-session-v1')
  );
}

function getTempAdminAccounts() {
  return [
    {
      username: String(process.env.ADMIN_USER || 'admin').trim().toLowerCase(),
      password: String(process.env.ADMIN_PASSWORD || process.env.ADMIN_PASS || 'admin2026'),
      role: 'admin'
    },
    {
      username: String(process.env.MODERATOR_USER || 'moderator').trim().toLowerCase(),
      password: String(process.env.MODERATOR_PASSWORD || process.env.MODERATOR_PASS || 'mod2026'),
      role: 'moderator'
    }
  ];
}

function signAdminSession(username, role) {
  const now = Date.now();
  const payload = {
    u: String(username || 'admin').slice(0, 64),
    r: role === 'moderator' ? 'moderator' : 'admin',
    iat: now,
    exp: now + ADMIN_SESSION_TTL_MS
  };
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(b64).digest('base64url');
  return { token: 'adm1.' + b64 + '.' + sig, expiresAt: new Date(payload.exp).toISOString() };
}

function verifyAdminSession(token) {
  const raw = String(token || '').trim();
  if (!raw.startsWith('adm1.')) return null;
  const parts = raw.split('.');
  if (parts.length !== 3) return null;
  const expected = crypto.createHmac('sha256', getSessionSecret()).update(parts[1]).digest('base64url');
  if (!safeEqual(parts[2], expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    if (!payload || !payload.exp || Date.now() > Number(payload.exp)) return null;
    if (payload.r !== 'admin' && payload.r !== 'moderator') return null;
    return { username: String(payload.u || payload.r), role: payload.r, via: 'session' };
  } catch (_e) {
    return null;
  }
}

function resolveAdminSession(req, allowLoopbackFallback) {
  const auth = String((req.headers && req.headers.authorization) || '').trim();
  if (/^Bearer\s+/i.test(auth)) {
    const bearer = auth.replace(/^Bearer\s+/i, '').trim();
    const sess = verifyAdminSession(bearer);
    if (sess) return sess;

    const adminTok = String(process.env.ADMIN_REVIEW_TOKEN || '').trim();
    if (adminTok && safeEqual(bearer, adminTok)) {
      return { username: 'admin', role: 'admin', via: 'token' };
    }
    const modTok = String(process.env.MODERATOR_TOKEN || '').trim();
    if (modTok && safeEqual(bearer, modTok)) {
      return { username: 'moderator', role: 'moderator', via: 'token' };
    }
    return null;
  }
  const hasProdToken = Boolean(process.env.RAILWAY_ENVIRONMENT || String(process.env.ADMIN_REVIEW_TOKEN || '').trim());
  if (allowLoopbackFallback && !hasProdToken && isLoopbackReq(req)) {
    return { username: 'local-admin', role: 'admin', via: 'loopback' };
  }
  return null;
}

function isAdminAuthorized(req) {
  return Boolean(resolveAdminSession(req, true));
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

/* ----------------------------- Per-Service Toggle Switches --------------- */
const SERVICE_DEFS = [
  { id: 'java',      name: 'Exécution Java',        route: '/api/run',         desc: 'Compilation et exécution JDK' },
  { id: 'guiWasm',   name: 'GUI Swing (WASM)',      route: '/api/compile-jar', desc: 'Compilation JAR & bac à sable Swing CheerpJ' },
  { id: 'lsp',       name: 'Java LSP (jdtls)',      route: '/lsp/java',        desc: 'Autocomplétion et diagnostics' },
  { id: 'sql',       name: 'Moteur SQL',            route: '/api/sql',      desc: 'Requêtes SQL côté serveur' },
  { id: 'ai',        name: 'Tuteur IA (Groq)',      route: '/api/ask',      desc: 'Proxy IA et modèles Groq' },
  { id: 'reviews',   name: 'Avis étudiants',        route: '/api/reviews',  desc: 'Lecture et soumission d’avis' },
  { id: 'auth',      name: 'Authentification OTP',  route: '/api/auth/*',   desc: 'Connexion par code email' },
  { id: 'analytics', name: 'Télémétrie & Présence', route: '/api/pageview', desc: 'Visites et présence en direct' }
];
const SERVICE_IDS = new Set(SERVICE_DEFS.map(function (s) { return s.id; }));
const servicesState = readJsonSyncSafe(SERVICES_PATH, {});
SERVICE_DEFS.forEach(function (def) {
  if (typeof servicesState[def.id] !== 'boolean') servicesState[def.id] = true;
});

function isServiceEnabled(id) {
  if (!SERVICE_IDS.has(id)) return true;
  return servicesState[id] !== false;
}

function getServicesState() {
  return SERVICE_DEFS.map(function (def) {
    return {
      id: def.id,
      name: def.name,
      route: def.route,
      desc: def.desc,
      enabled: servicesState[def.id] !== false
    };
  });
}

async function setServiceState(id, enabled) {
  if (id === 'all') {
    const val = Boolean(enabled);
    SERVICE_DEFS.forEach(function (def) { servicesState[def.id] = val; });
    await atomicWriteJson(SERVICES_PATH, servicesState);
    return getServicesState();
  }
  if (!SERVICE_IDS.has(id)) throw new Error('Service inconnu : ' + id);
  servicesState[id] = Boolean(enabled);
  await atomicWriteJson(SERVICES_PATH, servicesState);
  return getServicesState();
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

/* ----------------------------- IP Name Labels ---------------------------- */
// Permet à l'admin de nommer une IP hash (ex. « Domicile Ahmed », « Cyber café »).
const ipLabelsState = readJsonSyncSafe(IP_LABELS_PATH, {});
if (!ipLabelsState || typeof ipLabelsState !== 'object' || Array.isArray(ipLabelsState)) {
  // readJsonSyncSafe retourne {} par défaut ; sécurité si le fichier contient autre chose.
}
const ipLabels = (ipLabelsState && typeof ipLabelsState === 'object' && !Array.isArray(ipLabelsState)) ? ipLabelsState : {};

function cleanIpHash(raw) {
  return String(raw || '').trim().toLowerCase().slice(0, 64);
}

function getIpLabel(raw) {
  const iph = cleanIpHash(raw);
  if (!iph) return '';
  const rec = ipLabels[iph];
  return (rec && typeof rec === 'object' ? String(rec.label || '') : String(rec || '')).trim();
}

async function setIpLabel(raw, rawLabel) {
  const iph = cleanIpHash(raw);
  if (!iph) throw new Error('Hash IP manquant.');
  const label = String(rawLabel || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!label) {
    delete ipLabels[iph];
    await atomicWriteJson(IP_LABELS_PATH, ipLabels);
    return null;
  }
  const rec = { ipHash: iph, label: label, updatedAt: new Date().toISOString() };
  ipLabels[iph] = rec;
  await atomicWriteJson(IP_LABELS_PATH, ipLabels);
  return rec;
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

const USER_VISIT_GAP_MS = 30 * 60 * 1000; // une nouvelle entrée = retour après 30 min d'inactivité

function trackUser(opts) {
  const email = normalizeEmail(opts && opts.email);
  if (!isValidEmail(email)) return;
  const now = new Date().toISOString();
  const nowMs = Date.now();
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
      visitCount: 1,
      reviewCount: 0,
      requestCount: 0,
      lastIpHash: ''
    };
    usersState[email] = u;
  } else {
    if (!Number(u.visitCount)) u.visitCount = 1;
    const prevMs = Date.parse(u.lastSeen || '') || 0;
    if (!prevMs || (nowMs - prevMs) > USER_VISIT_GAP_MS) {
      u.visitCount = Number(u.visitCount) + 1;
    }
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
let errorsDirty = false;
let errorsSaveTimer = null;

function scheduleErrorsSave() {
  errorsDirty = true;
  if (errorsSaveTimer) return;
  errorsSaveTimer = setTimeout(function () {
    errorsSaveTimer = null;
    if (!errorsDirty) return;
    errorsDirty = false;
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
  byPage: { index: 0, java: 0, bdd: 0, uml: 0, ro: 0, reviews: 0 },
  byStatus: { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0 },
  hourly: {},
  daily: {},
  monthly: {},
  recent: []
});
if (!trafficState.byRoute) trafficState.byRoute = {};
if (!trafficState.byPage) trafficState.byPage = { index: 0, java: 0, bdd: 0, uml: 0, ro: 0, reviews: 0 };
if (trafficState.byPage.uml == null) trafficState.byPage.uml = 0;
if (trafficState.byPage.ro == null) trafficState.byPage.ro = 0;
if (!trafficState.byStatus) trafficState.byStatus = { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0 };
if (!trafficState.hourly) trafficState.hourly = {};
if (!trafficState.daily) trafficState.daily = {};
if (!trafficState.monthly) trafficState.monthly = {};

const recentEvents = Array.isArray(trafficState.recent) ? trafficState.recent.slice(0, MAX_RECENT_EVENTS) : [];
trafficState.recent = recentEvents;
let trafficDirty = false;
let trafficSaveTimer = null;

function atomicWriteSync(filePath, obj) {
  const tmp = filePath + '.' + process.pid + '.sync.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

function flushStateSync() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (trafficDirty) {
      trafficState.recent = recentEvents;
      atomicWriteSync(TRAFFIC_PATH, trafficState);
      trafficDirty = false;
    }
    if (usersDirty) {
      atomicWriteSync(USERS_PATH, usersState);
      usersDirty = false;
    }
    if (errorsDirty) {
      atomicWriteSync(ERRORS_PATH, safeErrorLogs);
      errorsDirty = false;
    }
  } catch (_e) { /* ignore on exit */ }
}

function getPublicRuntimeConfig() {
  const plat = platformConfig.getPlatformConfig();
  return {
    flags: platformConfig.getFlagsMap(),
    banner: platformConfig.getPublicBanner(),
    appearance: platformConfig.getPublicAppearance(),
    catalog: plat.catalog || {}
  };
}

function getRuntimeLimits() {
  return platformConfig.getLimits();
}

function checkServerAiDailyCap() {
  const lim = platformConfig.getLimits();
  if (!lim.aiDailyServerCap || lim.aiDailyServerCap <= 0) {
    return { allowed: true, used: 0, cap: 0 };
  }
  const used = analyticsDb.countTodayServerAiCalls();
  return { allowed: used < lim.aiDailyServerCap, used: used, cap: lim.aiDailyServerCap };
}

function buildLiveAlerts(meta) {
  const totalMemMb = Math.round(os.totalmem() / (1024 * 1024));
  const freeMemMb = Math.round(os.freemem() / (1024 * 1024));
  const usedMemPct = totalMemMb ? Math.round(((totalMemMb - freeMemMb) / totalMemMb) * 100) : 0;
  const fileSizeKb = function (p) {
    try { return Number((fs.statSync(p).size / 1024).toFixed(1)); } catch (_e) { return 0; }
  };
  const todayIso = new Date().toISOString().slice(0, 10);
  const yestIso = new Date(Date.now() - 86400 * 1000).toISOString().slice(0, 10);
  const alerts = platformConfig.evaluateAlerts({
    power: getPowerState(),
    services: getServicesState(),
    routes: analyticsDb.queryServiceHealth(24),
    errors: safeErrorLogs,
    features: analyticsDb.queryFeatureTelemetry({ from: yestIso, to: todayIso }),
    security: analyticsDb.queryAuthSecurity({ from: yestIso, to: todayIso }),
    todayServerAiCalls: analyticsDb.countTodayServerAiCalls(),
    storageKb: {
      reviews: fileSizeKb(REVIEWS_PATH),
      users: fileSizeKb(USERS_PATH),
      traffic: fileSizeKb(TRAFFIC_PATH),
      analytics: analyticsDb.getDbSizeKb(),
      blocked: fileSizeKb(BLOCKED_PATH),
      errors: fileSizeKb(ERRORS_PATH)
    },
    host: { totalMemMb: totalMemMb, freeMemMb: freeMemMb, usedMemPct: usedMemPct }
  });
  platformConfig.maybeDispatchCriticalAlerts(alerts);
  return alerts;
}
function closeAnalyticsDb() {
  try { analyticsDb.close(); } catch (_e) { /* ignore */ }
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

const ALLOWED_PAGES = new Set(['index', 'java', 'bdd', 'uml', 'ro', 'reviews']);

function resolveRequestMeta(req, pageOverride) {
  const ip = getClientIp(req);
  const ipHash = hashIp(ip);
  const now = new Date();
  const tsMs = now.getTime();
  const iso = now.toISOString();
  const day = iso.slice(0, 10);
  const hour = iso.slice(0, 13) + ':00';
  const ua = (req && req.headers && req.headers['user-agent']) || '';
  const visitorHash = buildVisitorHash(IP_SALT, day, ip, ua);
  const userType = (req && req._userEmail) ? 'verified' : 'guest';
  const geoRes = resolveGeoFast(req, ip, ipHash, analyticsDb.getGeoCache);
  if (geoRes.needsLookup) {
    scheduleGeoLookup(ip, ipHash, analyticsDb.saveGeoCacheAndBackfill);
  }
  const geo = geoRes.geo;
  return {
    ipHash: ipHash,
    visitorHash: visitorHash,
    tsMs: tsMs,
    iso: iso,
    day: day,
    hour: hour,
    userType: userType,
    page: pageOverride || '',
    countryCode: geo.countryCode || 'XX',
    country: geo.country || 'Unknown',
    region: geo.region || '',
    city: geo.city || ''
  };
}

function pageFromPathname(pathname) {
  const p = String(pathname || '').toLowerCase();
  if (p === '/' || p === '/index.html') return 'index';
  if (p === '/java.html') return 'java';
  if (p === '/base-de-donnees.html') return 'bdd';
  if (p === '/coo-uml.html') return 'uml';
  if (p === '/recherche-operationnelle.html') return 'ro';
  if (p === '/reviews.html') return 'reviews';
  return '';
}

function recordPageview(pageKey, req) {
  const clean = String(pageKey || '').trim().toLowerCase();
  if (!ALLOWED_PAGES.has(clean)) return false;
  trafficState.byPage[clean] = (trafficState.byPage[clean] || 0) + 1;
  scheduleTrafficSave();
  if (req) {
    const meta = resolveRequestMeta(req, clean);
    const email = (req._userEmail ? normalizeEmail(req._userEmail) : '');
    analyticsDb.insertPageView({
      tsMs: meta.tsMs,
      day: meta.day,
      hour: meta.hour,
      page: clean,
      visitorHash: meta.visitorHash,
      ipHash: meta.ipHash,
      email: email,
      userType: meta.userType,
      countryCode: meta.countryCode,
      country: meta.country,
      region: meta.region,
      city: meta.city
    });
    analyticsDb.touchPresence({
      visitorHash: meta.visitorHash,
      ipHash: meta.ipHash,
      email: email,
      page: clean,
      userType: meta.userType,
      countryCode: meta.countryCode,
      country: meta.country,
      city: meta.city
    });
  }
  return true;
}

function recordHeartbeat(pageKey, req) {
  const clean = String(pageKey || '').trim().toLowerCase();
  const page = ALLOWED_PAGES.has(clean) ? clean : '';
  const meta = resolveRequestMeta(req, page);
  const email = (req && req._userEmail) ? normalizeEmail(req._userEmail) : '';
  analyticsDb.touchPresence({
    visitorHash: meta.visitorHash,
    ipHash: meta.ipHash,
    email: email,
    page: page,
    userType: meta.userType,
    countryCode: meta.countryCode,
    country: meta.country,
    city: meta.city
  });
  return true;
}

const FEATURE_NAME_RE = /^[a-z][a-z0-9._-]{1,62}$/;

function recordFeatureTelemetry(events, req) {
  if (!Array.isArray(events) || !events.length) return 0;
  const meta = resolveRequestMeta(req, '');
  const rows = [];
  const cap = Math.min(events.length, 25);
  for (let i = 0; i < cap; i++) {
    const ev = events[i];
    if (!ev || typeof ev !== 'object') continue;
    const feature = String(ev.feature || '').trim().toLowerCase();
    if (!FEATURE_NAME_RE.test(feature)) continue;
    const action = String(ev.action || 'use').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 64) || 'use';
    const rawPage = String(ev.page || '').trim().toLowerCase();
    const page = ALLOWED_PAGES.has(rawPage) ? rawPage : (meta.page || '');
    rows.push({
      tsMs: meta.tsMs,
      day: meta.day,
      page: page,
      feature: feature,
      action: action,
      ok: ev.ok !== false,
      ms: Number(ev.ms) || 0,
      meta: typeof ev.meta === 'string' ? ev.meta.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 180) : '',
      visitorHash: meta.visitorHash,
      ipHash: meta.ipHash,
      userType: meta.userType,
      countryCode: meta.countryCode
    });
  }
  return analyticsDb.insertFeatureEvents(rows);
}

function recordAiUsage(info, req) {
  if (!info) return;
  const meta = req ? resolveRequestMeta(req, '') : null;
  analyticsDb.insertAiUsage({
    tsMs: (meta && meta.tsMs) || Date.now(),
    day: (meta && meta.day) || new Date().toISOString().slice(0, 10),
    source: info.source || 'student',
    subject: info.subject || 'java',
    tier: info.tier || 'simple',
    model: info.model || '',
    byok: Boolean(info.byok),
    ok: info.ok !== false,
    status: Number(info.status) || 200,
    retries: Number(info.retries) || 0,
    repaired: Boolean(info.repaired),
    promptTokens: Number(info.promptTokens) || 0,
    completionTokens: Number(info.completionTokens) || 0,
    ms: Number(info.ms) || 0,
    visitorHash: (meta && meta.visitorHash) || '',
    ipHash: (meta && meta.ipHash) || ''
  });
}

function recordAuthEvent(info, req) {
  if (!info || !info.event) return;
  const meta = req ? resolveRequestMeta(req, '') : null;
  analyticsDb.insertAuthEvent({
    tsMs: (meta && meta.tsMs) || Date.now(),
    day: (meta && meta.day) || new Date().toISOString().slice(0, 10),
    event: info.event,
    email: info.email ? normalizeEmail(info.email) : '',
    ok: info.ok !== false,
    status: Number(info.status) || 200,
    reason: info.reason || '',
    ipHash: (meta && meta.ipHash) || '',
    countryCode: (meta && meta.countryCode) || 'XX'
  });
}

function recordAuditAction(action, target, opts, req) {
  const o = opts || {};
  const srcHeader = req && req.headers ? String(req.headers['x-admin-source'] || '').toLowerCase() : '';
  const sess = req && req._adminSession ? req._adminSession : null;
  const roleSource = sess && sess.role === 'moderator' ? 'moderator' : 'ui';
  const source = o.source || (srcHeader === 'ai' ? 'ai' : roleSource);
  const actorTag = sess && sess.username ? ('[' + sess.role + ':' + sess.username + '] ') : '';
  const ipHash = req ? hashIp(getClientIp(req)) : '';
  return analyticsDb.insertAuditLog({
    action: action,
    target: target || '',
    source: source,
    reason: (actorTag + String(o.reason || '')).trim(),
    before: o.before,
    after: o.after,
    ipHash: ipHash
  });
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
  // Ne pas polluer le trafic utilisateur avec les appels du dashboard admin ou les heartbeats
  if (pathname.startsWith('/api/admin') || pathname === '/api/heartbeat' || pathname === '/api/pageview') return;
  const bucket = classifyRoute(pathname);
  const status = Number(res.statusCode) || 200;
  const ms = Math.max(0, Date.now() - startMs);
  const page = pageFromPathname(pathname);
  const meta = resolveRequestMeta(req, page);
  const ipHash = meta.ipHash;
  const hourKey = meta.hour;
  const dayKey = meta.day;
  const monthKey = meta.iso.slice(0, 7);

  trafficState.totalRequests = (trafficState.totalRequests || 0) + 1;
  trafficState.byRoute[bucket] = (trafficState.byRoute[bucket] || 0) + 1;
  const sGroup = status >= 500 ? '5xx' : (status >= 400 ? '4xx' : (status >= 300 ? '3xx' : '2xx'));
  trafficState.byStatus[sGroup] = (trafficState.byStatus[sGroup] || 0) + 1;
  trafficState.hourly[hourKey] = (trafficState.hourly[hourKey] || 0) + 1;
  trafficState.daily[dayKey] = (trafficState.daily[dayKey] || 0) + 1;
  trafficState.monthly[monthKey] = (trafficState.monthly[monthKey] || 0) + 1;
  pruneOldBuckets();

  if (req && req._userEmail) {
    analyticsDb.touchPresence({
      visitorHash: meta.visitorHash,
      ipHash: ipHash,
      email: normalizeEmail(req._userEmail),
      page: page,
      userType: 'verified',
      countryCode: meta.countryCode,
      country: meta.country,
      city: meta.city
    });
  }

  analyticsDb.insertTrafficEvent({
    tsMs: meta.tsMs,
    day: dayKey,
    hour: hourKey,
    method: req.method || 'GET',
    path: pathname,
    routeBucket: bucket,
    page: page,
    status: status,
    statusGroup: sGroup,
    ms: ms,
    visitorHash: meta.visitorHash,
    ipHash: ipHash,
    userType: meta.userType,
    email: (req._userEmail || ''),
    countryCode: meta.countryCode,
    country: meta.country,
    region: meta.region,
    city: meta.city
  });

  if (pathname.startsWith('/api/') || bucket === 'pages') {
    recentEvents.unshift({
      ts: meta.iso,
      method: req.method || 'GET',
      path: pathname,
      routeBucket: bucket,
      page: page,
      status: status,
      ms: ms,
      ipHash: ipHash,
      userType: meta.userType,
      email: (req._userEmail || ''),
      countryCode: meta.countryCode,
      country: meta.country,
      city: meta.city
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
/* ----------------------------- User Tag Enrichment ---------------------- */
function buildTaggedUser(u, tagStats) {
  if (!u) return u;
  const base = Object.assign({}, u);
  const email = normalizeEmail(u.email);
  const stats = (tagStats && tagStats.emails && tagStats.emails[email]) || {};
  const ipHash = String(u.lastIpHash || u.ipHash || '').trim().toLowerCase();
  const ipInfo = (tagStats && tagStats.ips && tagStats.ips[ipHash]) || {};
  const storedUser = email ? usersState[email] : null;
  const storedVisits = Math.max(1, Number(u.visitCount) || Number(storedUser && storedUser.visitCount) || 1);
  const visitCount = Math.max(storedVisits, Number(stats.logins) || 0, Number(stats.days) || 0);
  const ipCount = Math.max(Number(stats.ipCount) || 0, Array.isArray(stats.ips) ? stats.ips.length : 0);
  const sharedAccounts = Number(ipInfo.accounts) || 0;
  const ipDays = Number(ipInfo.days) || 0;
  const ipPassages = Number(ipInfo.passages) || 0;
  return Object.assign(base, {
    visitCount: visitCount,
    returning: visitCount >= 2,
    ipCount: ipCount,
    ipChanged: Boolean(email && ipCount >= 2),
    emailIps: Array.isArray(stats.ips) ? stats.ips : [],
    ipLabel: getIpLabel(ipHash),
    ipDays: ipDays,
    ipPassages: ipPassages,
    ipRequests: Number(ipInfo.requests) || 0,
    sharedIp: sharedAccounts >= 2,
    sharedIpAccounts: sharedAccounts,
    sharedIpEmails: Array.isArray(ipInfo.emails) ? ipInfo.emails : []
  });
}

async function handleAdmin(req, res, meta) {
  const urlObj = new URL(req.url || '/api/admin', 'http://localhost');
  const pathname = urlObj.pathname;

  /* --- Auth routes (Temporary Login + Role Session) --- */
  if (pathname === '/api/admin/auth/login' && req.method === 'POST') {
    let body;
    try { body = JSON.parse((await readBody(req, MAX_BODY)) || '{}'); } catch (_e) {
      return sendJson(res, 400, { error: 'JSON invalide.' });
    }
    const rawTok = String(body.token || '').trim();
    if (rawTok) {
      const adminTok = String(process.env.ADMIN_REVIEW_TOKEN || '').trim();
      const modTok = String(process.env.MODERATOR_TOKEN || '').trim();
      if (adminTok && safeEqual(rawTok, adminTok)) {
        const signed = signAdminSession('admin', 'admin');
        recordAuthEvent({ event: 'admin_login', email: 'admin', ok: true, status: 200, reason: 'token' }, req);
        return sendJson(res, 200, {
          ok: true,
          token: signed.token,
          expiresAt: signed.expiresAt,
          user: { username: 'admin', role: 'admin', permissions: ROLE_PERMISSIONS.admin }
        });
      }
      if (modTok && safeEqual(rawTok, modTok)) {
        const signed = signAdminSession('moderator', 'moderator');
        recordAuthEvent({ event: 'admin_login', email: 'moderator', ok: true, status: 200, reason: 'token' }, req);
        return sendJson(res, 200, {
          ok: true,
          token: signed.token,
          expiresAt: signed.expiresAt,
          user: { username: 'moderator', role: 'moderator', permissions: ROLE_PERMISSIONS.moderator }
        });
      }
      recordAuthEvent({ event: 'admin_login_failed', email: 'token', ok: false, status: 401, reason: 'invalid_token' }, req);
      return sendJson(res, 401, { error: 'Token invalide.' });
    }

    const uname = String(body.username || '').trim().toLowerCase();
    const pass = String(body.password || '');
    const accounts = getTempAdminAccounts();
    const matched = accounts.find(function (a) {
      return a.username === uname && safeEqual(pass, a.password);
    });
    if (!matched) {
      recordAuthEvent({ event: 'admin_login_failed', email: uname || 'unknown', ok: false, status: 401, reason: 'bad_credentials' }, req);
      return sendJson(res, 401, { error: 'Identifiant ou mot de passe incorrect.' });
    }
    const signed = signAdminSession(matched.username, matched.role);
    recordAuthEvent({ event: 'admin_login', email: matched.username, ok: true, status: 200, reason: matched.role }, req);
    return sendJson(res, 200, {
      ok: true,
      token: signed.token,
      expiresAt: signed.expiresAt,
      user: {
        username: matched.username,
        role: matched.role,
        permissions: ROLE_PERMISSIONS[matched.role] || ROLE_PERMISSIONS.moderator
      }
    });
  }

  if (pathname === '/api/admin/auth/me' && req.method === 'GET') {
    const sess = resolveAdminSession(req, false);
    if (!sess) return sendJson(res, 401, { error: 'Session expirée ou non connectée.' });
    return sendJson(res, 200, {
      ok: true,
      user: {
        username: sess.username,
        role: sess.role,
        via: sess.via,
        permissions: ROLE_PERMISSIONS[sess.role] || ROLE_PERMISSIONS.moderator
      }
    });
  }

  if (pathname === '/api/admin/auth/logout' && req.method === 'POST') {
    const sess = resolveAdminSession(req, false);
    if (sess) {
      recordAuthEvent({ event: 'admin_logout', email: sess.username, ok: true, status: 200, reason: sess.role }, req);
    }
    return sendJson(res, 200, { ok: true });
  }

  const session = resolveAdminSession(req, true);
  if (!session) {
    return sendJson(res, 401, { error: 'Accès administrateur non autorisé.' });
  }
  req._adminSession = session;

  const routeKey = req.method + ' ' + pathname;
  if (ADMIN_ONLY_ROUTES.has(routeKey) && session.role !== 'admin') {
    return sendJson(res, 403, {
      error: 'Action réservée au rôle Administrateur (votre rôle actuel : Modérateur).',
      requiredRole: 'admin',
      currentRole: session.role
    });
  }

  if (pathname === '/api/admin/analytics' && req.method === 'GET') {
    const filters = {
      from: urlObj.searchParams.get('from') || '',
      to: urlObj.searchParams.get('to') || '',
      country: urlObj.searchParams.get('country') || 'all',
      page: urlObj.searchParams.get('page') || 'all',
      route: urlObj.searchParams.get('route') || 'all',
      userType: urlObj.searchParams.get('userType') || 'all'
    };
    const result = analyticsDb.queryAnalytics(filters);
    if (result && result.live && Array.isArray(result.live.users)) {
      const tagStats = analyticsDb.queryUserTagStats();
      result.live.users = result.live.users.map(function (u) { return buildTaggedUser(u, tagStats); });
    }
    // Fallback to legacy trafficState totals on all-time unfiltered view if SQLite was just initialized
    const unfiltered = !filters.from && !filters.to && filters.country === 'all' && filters.page === 'all' && filters.route === 'all' && filters.userType === 'all';
    if (unfiltered) {
      if ((trafficState.totalRequests || 0) > result.traffic.totalRequests) {
        result.traffic.totalRequests = trafficState.totalRequests;
      }
      Object.keys(trafficState.byPage || {}).forEach(function (k) {
        result.traffic.byPage[k] = Math.max(result.traffic.byPage[k] || 0, trafficState.byPage[k] || 0);
      });
      const legacyPvSum = Object.values(result.traffic.byPage).reduce(function (a, b) { return a + (Number(b) || 0); }, 0);
      result.visitors.pageviews = Math.max(result.visitors.pageviews, legacyPvSum);
      result.visitors.allTimePageviews = Math.max(result.visitors.allTimePageviews, legacyPvSum);
    }
    return sendJson(res, 200, result);
  }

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
    const live = analyticsDb.getLivePresence();
    if (live && Array.isArray(live.users)) {
      const tagStats = analyticsDb.queryUserTagStats();
      live.users = live.users.map(function (u) { return buildTaggedUser(u, tagStats); });
    }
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
      live: live,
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
    recordAuditAction('delete_review', id, { after: { deleted: true } }, req);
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
          visitCount: 1,
          reviewCount: 1,
          requestCount: 0,
          lastIpHash: r.ip_hash || ''
        };
      }
    }
    const tagStats = analyticsDb.queryUserTagStats();
    const list = Object.values(usersState)
      .map(function (u) {
        const tagged = buildTaggedUser(u, tagStats);
        tagged.blocked = Boolean(blockedState.emails[u.email] || (u.lastIpHash && blockedState.ips[u.lastIpHash]));
        return tagged;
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

  if (pathname === '/api/admin/ip-labels' && req.method === 'GET') {
    const labels = Object.keys(ipLabels).sort().map(function (iph) {
      const rec = ipLabels[iph];
      return {
        ipHash: iph,
        label: (rec && typeof rec === 'object' ? rec.label : rec) || '',
        updatedAt: (rec && typeof rec === 'object' && rec.updatedAt) || null
      };
    }).filter(function (x) { return x.label; });
    return sendJson(res, 200, { ok: true, count: labels.length, labels: labels });
  }

  if (pathname === '/api/admin/ip-label' && req.method === 'POST') {
    let body;
    try { body = JSON.parse((await readBody(req, MAX_BODY)) || '{}'); } catch (_e) {
      return sendJson(res, 400, { error: 'JSON invalide.' });
    }
    try {
      const iph = cleanIpHash(body.ipHash || body.ip);
      const rec = await setIpLabel(iph, body.label);
      recordAuditAction(rec ? 'set_ip_label' : 'clear_ip_label', iph, { after: { label: rec ? rec.label : '' } }, req);
      return sendJson(res, 200, { ok: true, ipHash: iph, label: rec ? rec.label : '', updatedAt: rec ? rec.updatedAt : null });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (pathname === '/api/admin/block' && req.method === 'POST') {
    let body;
    try { body = JSON.parse((await readBody(req, MAX_BODY)) || '{}'); } catch (_e) {
      return sendJson(res, 400, { error: 'JSON invalide.' });
    }
    try {
      await blockTarget(body.type, body.value, body.reason);
      recordAuditAction('block_' + body.type, String(body.value || ''), { reason: body.reason || '', after: { blocked: true } }, req);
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
      recordAuditAction('unblock_' + body.type, String(body.value || ''), { after: { blocked: false } }, req);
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
      recordAuditAction('disconnect_user', normalizeEmail(body.email), { after: { revokedAt: revokedAt } }, req);
      return sendJson(res, 200, { ok: true, email: normalizeEmail(body.email), revokedAt: revokedAt });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (pathname === '/api/admin/traffic' && req.method === 'GET') {
    const filters = {
      from: urlObj.searchParams.get('from') || '',
      to: urlObj.searchParams.get('to') || '',
      country: urlObj.searchParams.get('country') || 'all',
      page: urlObj.searchParams.get('page') || 'all',
      route: urlObj.searchParams.get('route') || 'all',
      userType: urlObj.searchParams.get('userType') || 'all'
    };
    const dbEvents = analyticsDb.available ? analyticsDb.queryTrafficEvents(filters, 300) : [];
    const memFiltered = recentEvents.filter(function (e) {
      const day = String(e.ts || '').slice(0, 10);
      if (filters.from && day && day < filters.from) return false;
      if (filters.to && day && day > filters.to) return false;
      if (filters.country !== 'all' && (e.countryCode || 'XX') !== filters.country) return false;
      if (filters.page !== 'all' && (e.page || '') !== filters.page) return false;
      if (filters.route !== 'all' && (e.routeBucket || '') !== filters.route) return false;
      if (filters.userType !== 'all') {
        const ut = e.userType || (e.email ? 'verified' : 'guest');
        if (ut !== filters.userType) return false;
      }
      return true;
    });

    // Merge SQLite events + in-memory recentEvents (deduplicated) so no legacy or recent IP rows are lost
    const seen = new Set();
    const events = [];
    dbEvents.concat(memFiltered).forEach(function (e) {
      const key = String(e.ts || '') + '|' + String(e.ipHash || '') + '|' + String(e.path || '');
      if (seen.has(key)) return;
      seen.add(key);
      events.push(e);
    });
    events.sort(function (a, b) { return String(b.ts || '').localeCompare(String(a.ts || '')); });
    if (events.length > 300) events.length = 300;

    const tagStats = analyticsDb.queryUserTagStats();
    const ipTags = {};
    const ipSeen = new Set();
    events.forEach(function (e) {
      const iph = String(e.ipHash || '').trim().toLowerCase();
      if (!iph || ipSeen.has(iph)) return;
      ipSeen.add(iph);
      const info = tagStats.ips[iph];
      if (!info) return;
      if ((Number(info.accounts) || 0) >= 2 || (Number(info.days) || 0) >= 2 || (Number(info.passages) || 0) >= 2) {
        ipTags[iph] = {
          accounts: Number(info.accounts) || 0,
          emails: Array.isArray(info.emails) ? info.emails : [],
          days: Number(info.days) || 0,
          passages: Number(info.passages) || 0,
          requests: Number(info.requests) || 0
        };
      }
    });
    return sendJson(res, 200, {
      ok: true,
      filters: filters,
      totalRequests: trafficState.totalRequests || 0,
      byRoute: trafficState.byRoute,
      byPage: trafficState.byPage,
      byStatus: trafficState.byStatus,
      last24h: buildLast24hSeries(),
      series: buildAllSeries(),
      recent: events,
      ipTags: ipTags,
      ipLabels: (function () {
        const labels = {};
        ipSeen.forEach(function (iph) {
          const label = getIpLabel(iph);
          if (label) labels[iph] = label;
        });
        return labels;
      })()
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
      services: getServicesState(),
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
        analytics: analyticsDb.getDbSizeKb(),
        blocked: fileSizeKb(BLOCKED_PATH),
        errors: fileSizeKb(ERRORS_PATH)
      },
      errors: safeErrorLogs
    });
  }

  if (pathname === '/api/admin/services' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, services: getServicesState() });
  }

  if (pathname === '/api/admin/services' && req.method === 'POST') {
    let body;
    try { body = JSON.parse((await readBody(req, MAX_BODY)) || '{}'); } catch (_e) {
      return sendJson(res, 400, { error: 'JSON invalide.' });
    }
    try {
      const target = body.all !== undefined ? 'all' : String(body.service || '').trim();
      const enabled = body.all !== undefined ? Boolean(body.all) : Boolean(body.enabled);
      const before = target === 'all' ? Object.assign({}, servicesState) : { enabled: isServiceEnabled(target) };
      const updated = await setServiceState(target, enabled);
      if ((target === 'lsp' || target === 'all') && !enabled && meta && typeof meta.onPowerOff === 'function') {
        try { meta.onPowerOff(); } catch (_e) { /* ignore */ }
      }
      recordAuditAction('toggle_service', target, { before: before, after: { enabled: enabled } }, req);
      return sendJson(res, 200, { ok: true, services: updated });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (pathname === '/api/admin/health-matrix' && req.method === 'GET') {
    const hours = Number(urlObj.searchParams.get('hours')) || 24;
    const routes = analyticsDb.queryServiceHealth(hours);
    const fileSizeKb = function (p) {
      try { return Number((fs.statSync(p).size / 1024).toFixed(1)); } catch (_e) { return 0; }
    };
    return sendJson(res, 200, {
      ok: true,
      windowHours: Math.min(168, Math.max(1, hours)),
      power: getPowerState(),
      services: getServicesState(),
      routes: routes,
      subsystems: {
        java: meta && meta.java ? meta.java : null,
        javaRunner: meta && meta.javaRunner ? meta.javaRunner : null,
        guiSandboxOrigin: meta && meta.guiSandboxOrigin ? meta.guiSandboxOrigin : null,
        lsp: meta && meta.lsp ? meta.lsp : null,
        sql: meta && meta.sql ? meta.sql : null
      },
      storageKb: {
        reviews: fileSizeKb(REVIEWS_PATH),
        users: fileSizeKb(USERS_PATH),
        traffic: fileSizeKb(TRAFFIC_PATH),
        analytics: analyticsDb.getDbSizeKb(),
        blocked: fileSizeKb(BLOCKED_PATH),
        errors: fileSizeKb(ERRORS_PATH)
      }
    });
  }

  if (pathname === '/api/admin/features' && req.method === 'GET') {
    const data = analyticsDb.queryFeatureTelemetry({
      from: urlObj.searchParams.get('from') || '',
      to: urlObj.searchParams.get('to') || '',
      page: urlObj.searchParams.get('page') || 'all',
      feature: urlObj.searchParams.get('feature') || 'all'
    });
    const assetsRoot = path.join(__dirname, '..', 'assets');
    const countWebp = function (dir) {
      let n = 0;
      try {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (let i = 0; i < entries.length; i++) {
          const e = entries[i];
          if (e.isDirectory()) n += countWebp(path.join(dir, e.name));
          else if (e.name.toLowerCase().endsWith('.webp')) n++;
        }
      } catch (_e) { /* missing dir */ }
      return n;
    };
    const snapshotCoverage = [
      { id: 'java', label: 'Java Avancé', count: countWebp(path.join(assetsRoot, 'java')) },
      { id: 'bdd',  label: 'Bases de Données', count: countWebp(path.join(assetsRoot, 'bdd')) },
      { id: 'uml',  label: 'COO en UML', count: countWebp(path.join(assetsRoot, 'uml')) },
      { id: 'ro',   label: 'Recherche Opérationnelle', count: countWebp(path.join(assetsRoot, 'ro')) }
    ];
    return sendJson(res, 200, Object.assign({ ok: true, snapshotCoverage: snapshotCoverage }, data));
  }

  if (pathname === '/api/admin/ai-usage' && req.method === 'GET') {
    const data = analyticsDb.queryAiUsage({
      from: urlObj.searchParams.get('from') || '',
      to: urlObj.searchParams.get('to') || ''
    });
    return sendJson(res, 200, Object.assign({ ok: true }, data));
  }

  if (pathname === '/api/admin/security' && req.method === 'GET') {
    const data = analyticsDb.queryAuthSecurity({
      from: urlObj.searchParams.get('from') || '',
      to: urlObj.searchParams.get('to') || ''
    });
    return sendJson(res, 200, Object.assign({ ok: true }, data));
  }

  if (pathname === '/api/admin/audit' && req.method === 'GET') {
    const entries = analyticsDb.queryAuditLog({
      action: urlObj.searchParams.get('action') || 'all',
      source: urlObj.searchParams.get('source') || 'all',
      q: urlObj.searchParams.get('q') || '',
      limit: Number(urlObj.searchParams.get('limit')) || 100
    });
    return sendJson(res, 200, { ok: true, count: entries.length, entries: entries });
  }

  if (pathname === '/api/admin/user-activity' && req.method === 'GET') {
    const email = normalizeEmail(urlObj.searchParams.get('email') || '');
    const ipHash = String(urlObj.searchParams.get('ipHash') || '').trim().toLowerCase();
    const limit = Number(urlObj.searchParams.get('limit')) || 60;
    const userObj = email ? (usersState[email] || null) : null;
    const effectiveIp = ipHash || (userObj && userObj.lastIpHash) || '';
    const act = analyticsDb.queryUserActivity(email, effectiveIp, limit);
    const tagStats = analyticsDb.queryUserTagStats();
    let taggedUser = userObj ? buildTaggedUser(userObj, tagStats) : null;
    if (!taggedUser && effectiveIp) {
      taggedUser = buildTaggedUser({ email: email || '', type: 'guest', lastIpHash: effectiveIp }, tagStats);
    }
    const allReviews = await readAllReviews();
    const userReviews = email
      ? allReviews.filter(function (r) { return normalizeEmail(r.email || r.author || '') === email; })
      : [];
    return sendJson(res, 200, {
      ok: true,
      email: email,
      ipHash: effectiveIp,
      user: taggedUser,
      blocked: Boolean((email && blockedState.emails[email]) || (effectiveIp && blockedState.ips[effectiveIp])),
      revokedAt: (email && revokedState[email]) || null,
      reviews: userReviews,
      traffic: act.traffic,
      auth: act.auth
    });
  }

  if (pathname === '/api/admin/config' && req.method === 'GET') {
    return sendJson(res, 200, {
      ok: true,
      flags: platformConfig.getFlagsDetailed(),
      limits: platformConfig.getLimits(),
      todayServerAiCalls: analyticsDb.countTodayServerAiCalls(),
      platform: platformConfig.getPlatformConfig(),
      catalog: platformConfig.readCatalogSummary(),
      alertsConfig: platformConfig.getAlertsConfig()
    });
  }

  if (pathname === '/api/admin/flags' && req.method === 'POST') {
    let body;
    try { body = JSON.parse((await readBody(req, MAX_BODY)) || '{}'); } catch (_e) {
      return sendJson(res, 400, { error: 'JSON invalide.' });
    }
    try {
      const target = body.all !== undefined ? 'all' : String(body.flag || '').trim();
      const isResetAuto = body.all === undefined && (body.enabled === null || body.mode === 'auto');
      const enabled = body.all !== undefined ? Boolean(body.all) : (isResetAuto ? null : Boolean(body.enabled));
      const before = platformConfig.getFlagsMap();
      const updated = await platformConfig.setFlag(target, enabled);
      recordAuditAction('toggle_flag', target, { before: before[target], after: { enabled: enabled } }, req);
      return sendJson(res, 200, { ok: true, flags: updated });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (pathname === '/api/admin/limits' && req.method === 'POST') {
    let body;
    try { body = JSON.parse((await readBody(req, MAX_BODY)) || '{}'); } catch (_e) {
      return sendJson(res, 400, { error: 'JSON invalide.' });
    }
    const before = platformConfig.getLimits();
    const updated = await platformConfig.updateLimits(body || {});
    recordAuditAction('update_limits', 'rate-limits', { before: before, after: updated }, req);
    return sendJson(res, 200, { ok: true, limits: updated });
  }

  if (pathname === '/api/admin/platform' && req.method === 'POST') {
    let body;
    try { body = JSON.parse((await readBody(req, MAX_BODY)) || '{}'); } catch (_e) {
      return sendJson(res, 400, { error: 'JSON invalide.' });
    }
    const before = platformConfig.getPlatformConfig();
    const updated = await platformConfig.updatePlatformConfig(body || {});
    recordAuditAction('update_platform', 'banner-catalog', { before: before, after: updated }, req);
    return sendJson(res, 200, { ok: true, platform: updated, catalog: platformConfig.readCatalogSummary() });
  }

  if (pathname === '/api/admin/alerts' && req.method === 'GET') {
    const alerts = buildLiveAlerts(meta);
    return sendJson(res, 200, { ok: true, count: alerts.length, alerts: alerts, config: platformConfig.getAlertsConfig() });
  }

  if (pathname === '/api/admin/alerts-config' && req.method === 'POST') {
    let body;
    try { body = JSON.parse((await readBody(req, MAX_BODY)) || '{}'); } catch (_e) {
      return sendJson(res, 400, { error: 'JSON invalide.' });
    }
    try {
      const before = platformConfig.getAlertsConfig();
      const updated = await platformConfig.updateAlertsConfig(body || {});
      recordAuditAction('update_alerts_config', 'alerts', { before: { enabled: before.enabled, cooldownMin: before.cooldownMin }, after: { enabled: updated.enabled, cooldownMin: updated.cooldownMin } }, req);
      return sendJson(res, 200, { ok: true, config: updated });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (pathname === '/api/admin/alerts-test' && req.method === 'POST') {
    try {
      const resTest = await platformConfig.sendWebhookNotification([{
        id: 'test-alert',
        severity: 'info',
        title: 'Test webhook Learn Academy',
        detail: 'Notification déclenchée manuellement depuis la console Admin.'
      }], true);
      recordAuditAction('test_webhook', 'alerts', { after: resTest }, req);
      return sendJson(res, 200, { ok: true, status: resTest.status });
    } catch (err) {
      return sendJson(res, 502, { error: err && err.message ? err.message : String(err) });
    }
  }

  if (pathname === '/api/admin/backup' && req.method === 'GET') {
    const reviews = await readAllReviews();
    const stamp = new Date().toISOString().slice(0, 10);
    const snapshot = {
      schema: 'learn-academy-backup-v1',
      exportedAt: new Date().toISOString(),
      power: getPowerState(),
      services: getServicesState(),
      flags: platformConfig.getFlagsMap(),
      limits: platformConfig.getLimits(),
      platform: platformConfig.getPlatformConfig(),
      blocked: blockedState,
      users: usersState,
      revoked: revokedState,
      reviews: reviews,
      dailyStats: analyticsDb.exportDailyStats(),
      recentAuditLog: analyticsDb.queryAuditLog({ limit: 300 })
    };
    recordAuditAction('export_backup', 'full-snapshot', { after: { reviews: reviews.length, users: Object.keys(usersState).length } }, req);
    const raw = JSON.stringify(snapshot, null, 2);
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="learn-academy-backup-' + stamp + '.json"',
      'Content-Length': Buffer.byteLength(raw),
      'Cache-Control': 'no-store'
    });
    res.end(raw);
    return;
  }

  if (pathname === '/api/admin/maintenance' && req.method === 'POST') {
    let body;
    try { body = JSON.parse((await readBody(req, MAX_BODY)) || '{}'); } catch (_e) {
      return sendJson(res, 400, { error: 'JSON invalide.' });
    }
    const action = String(body.action || '').trim();
    if (action === 'clear_errors') {
      const prevCount = safeErrorLogs.length;
      safeErrorLogs.length = 0;
      errorsDirty = false;
      await atomicWriteJson(ERRORS_PATH, safeErrorLogs);
      recordAuditAction('maintenance_clear_errors', 'errors.json', { before: { count: prevCount }, after: { count: 0 } }, req);
      return sendJson(res, 200, { ok: true, action: action, cleared: prevCount });
    }
    if (action === 'clear_gui_cache') {
      const resClear = (meta && typeof meta.onClearGuiCache === 'function')
        ? meta.onClearGuiCache()
        : { clearedCount: 0, clearedBytes: 0 };
      recordAuditAction('maintenance_clear_gui_cache', 'guiJarCache', { after: resClear }, req);
      return sendJson(res, 200, Object.assign({ ok: true, action: action }, resClear));
    }
    if (action === 'checkpoint_wal' || action === 'prune_raw') {
      const result = analyticsDb.runMaintenance(action);
      recordAuditAction('maintenance_' + action, 'analytics.db', { after: result }, req);
      return sendJson(res, result.ok ? 200 : 500, result);
    }
    return sendJson(res, 400, { error: 'Action de maintenance inconnue.' });
  }

  if (pathname === '/api/admin/power' && req.method === 'POST') {
    let body;
    try { body = JSON.parse((await readBody(req, MAX_BODY)) || '{}'); } catch (_e) {
      return sendJson(res, 400, { error: 'JSON invalide.' });
    }
    const beforePower = getPowerState();
    const nextOnline = Boolean(body.online);
    const updated = await setPowerState(nextOnline, body.message);
    if (!nextOnline && meta && typeof meta.onPowerOff === 'function') {
      try { meta.onPowerOff(); } catch (_e) { /* ignore */ }
    }
    recordAuditAction(nextOnline ? 'power_on' : 'power_off', 'server', { before: beforePower, after: updated, reason: body.message || '' }, req);
    return sendJson(res, 200, { ok: true, power: updated });
  }

  if (pathname === '/api/admin/restart' && req.method === 'POST') {
    recordAuditAction('restart_server', 'node-process', {}, req);
    flushStateSync();
    sendJson(res, 200, { ok: true, restarting: true });
    if (meta && typeof meta.onRestart === 'function') {
      setTimeout(function () { meta.onRestart(); }, 300);
    }
    return;
  }

  /* Dedicated Tool-Augmented Admin AI Copilot */
  if (pathname === '/api/admin/ask' && req.method === 'POST') {
    async function executeTool(name, args) {
      const a = args || {};
      if (name === 'get_health_and_alerts') {
        const mem = process.memoryUsage();
        const totalMemMb = Math.round(os.totalmem() / (1024 * 1024));
        const freeMemMb = Math.round(os.freemem() / (1024 * 1024));
        const fileSizeKb = function (p) {
          try { return Number((fs.statSync(p).size / 1024).toFixed(1)); } catch (_e) { return 0; }
        };
        return {
          alerts: buildLiveAlerts(meta),
          power: getPowerState(),
          services: getServicesState(),
          flags: platformConfig.getFlagsMap(),
          limits: platformConfig.getLimits(),
          todayServerAiCalls: analyticsDb.countTodayServerAiCalls(),
          routes: analyticsDb.queryServiceHealth(Number(a.hours) || 24),
          subsystems: {
            java: meta && meta.java ? meta.java : null,
            javaRunner: meta && meta.javaRunner ? meta.javaRunner : null,
            lsp: meta && meta.lsp ? meta.lsp : null,
            sql: meta && meta.sql ? meta.sql : null
          },
          process: { rssMb: Math.round(mem.rss / 1048576), heapUsedMb: Math.round(mem.heapUsed / 1048576), uptimeSec: Math.floor(process.uptime()) },
          host: { totalMemMb: totalMemMb, freeMemMb: freeMemMb, usedMemPct: totalMemMb ? Math.round(((totalMemMb - freeMemMb) / totalMemMb) * 100) : 0 },
          storageKb: {
            reviews: fileSizeKb(REVIEWS_PATH), users: fileSizeKb(USERS_PATH), traffic: fileSizeKb(TRAFFIC_PATH),
            analytics: analyticsDb.getDbSizeKb(), blocked: fileSizeKb(BLOCKED_PATH), errors: fileSizeKb(ERRORS_PATH)
          }
        };
      }
      if (name === 'query_analytics') {
        return analyticsDb.queryAnalytics({
          from: a.from || '', to: a.to || '',
          page: a.page || 'all', country: a.country || 'all',
          route: a.route || 'all', userType: a.userType || 'all'
        });
      }
      if (name === 'query_features') {
        return analyticsDb.queryFeatureTelemetry({
          from: a.from || '', to: a.to || '', page: a.page || 'all'
        });
      }
      if (name === 'query_ai_usage') {
        return analyticsDb.queryAiUsage({ from: a.from || '', to: a.to || '' });
      }
      if (name === 'inspect_errors') {
        const lvl = String(a.level || 'all').toLowerCase();
        const lim = Math.min(30, Math.max(1, Number(a.limit) || 15));
        const list = lvl === 'all' ? safeErrorLogs : safeErrorLogs.filter(function (e) { return e && e.level === lvl; });
        return { total: list.length, errors: list.slice(0, lim) };
      }
      if (name === 'inspect_security') {
        return analyticsDb.queryAuthSecurity({ from: a.from || '', to: a.to || '' });
      }
      if (name === 'inspect_user') {
        const em = normalizeEmail(a.email || '');
        const iph = String(a.ipHash || '').trim().toLowerCase();
        const u = em ? (usersState[em] || null) : null;
        const effectiveIp = iph || (u && u.lastIpHash) || '';
        const act = analyticsDb.queryUserActivity(em, effectiveIp, 30);
        const allRev = await readAllReviews();
        const userRev = em ? allRev.filter(function (r) { return normalizeEmail(r.email || r.author || '') === em; }) : [];
        return {
          email: em, ipHash: effectiveIp, user: u,
          blocked: Boolean((em && blockedState.emails[em]) || (effectiveIp && blockedState.ips[effectiveIp])),
          revokedAt: (em && revokedState[em]) || null,
          reviews: userRev.slice(0, 10),
          traffic: act.traffic.slice(0, 20),
          auth: act.auth.slice(0, 15)
        };
      }
      if (name === 'inspect_audit_log') {
        return { entries: analyticsDb.queryAuditLog({ action: a.action || 'all', limit: Number(a.limit) || 20 }) };
      }
      return { error: 'Outil inconnu : ' + name };
    }
    return handleAdminAsk(req, res, { executeTool: executeTool, recordAiUsage: recordAiUsage, role: session.role });
  }

  return sendJson(res, 404, { error: 'Route admin introuvable.' });
}

module.exports = {
  hashIp,
  normalizeEmail,
  isValidEmail,
  isServerOnline,
  getPowerState,
  getPublicRuntimeConfig,
  getRuntimeLimits,
  checkServerAiDailyCap,
  isServiceEnabled,
  getServicesState,
  isTokenRevoked,
  revokeUserSessions,
  isBlocked,
  trackUser,
  recordTraffic,
  recordPageview,
  recordHeartbeat,
  recordFeatureTelemetry,
  recordAiUsage,
  recordAuthEvent,
  recordAuditAction,
  recordError,
  flushStateSync,
  closeAnalyticsDb,
  handleAdmin
};
