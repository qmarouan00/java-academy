/* ==========================================================================
   Learn Academy — Runtime Platform Configuration, Feature Flags, Limits,
   Announcement Banner, Catalog Overrides & Alerting Engine
   Zero external dependencies. Atomically persisted in .data/*.json.
   ========================================================================== */
'use strict';

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', '.data');
const FLAGS_PATH = path.join(DATA_DIR, 'flags.json');
const LIMITS_PATH = path.join(DATA_DIR, 'limits.json');
const PLATFORM_PATH = path.join(DATA_DIR, 'platform.json');
const ALERTS_PATH = path.join(DATA_DIR, 'alerts.json');

const FLAG_DEFS = [
  { id: 'mysqlWasm',    name: 'MySQL 9.7 WebAssembly',  page: 'bdd',    desc: 'Permet de basculer du moteur SQLite vers MySQL 9.7 dans le navigateur' },
  { id: 'sqlTerminal',  name: 'Terminal SQL (REPL)',    page: 'bdd',    desc: 'Onglet Terminal interactif mysql>/sqlite> dans le Lab SQL' },
  { id: 'sqlEr',        name: 'Schéma ER interactif',   page: 'bdd',    desc: 'Canevas Entité-Relation pan/zoom dans le Lab SQL' },
  { id: 'javaTerminal', name: 'Terminal Java (JDK)',    page: 'java',   desc: 'Onglet Terminal interactif javac/java dans Java Studio' },
  { id: 'javaUml',      name: 'Diagramme UML en direct',page: 'java',   desc: 'Onglet UML interactif généré depuis les classes Java' },
  { id: 'umlJavaExport',name: 'Squelette Java (UML)',   page: 'uml',    desc: 'Onglet Squelette Java dans l’Atelier UML (cours COO en UML)' },
  { id: 'aiTutor',      name: 'Tuteur IA étudiant',     page: 'shared', desc: 'Bouton et panneau Tuteur IA dans les pages de cours' },
  { id: 'aiDeepLinks',  name: 'Liens directs IA (#goto)', page: 'shared', desc: 'Permet au Tuteur IA de renvoyer directement vers un chapitre, une section ou un extrait PDF' },
  { id: 'sourceSnapshots', name: 'Extraits PDF officiels', page: 'shared', desc: 'Affiche les captures PDF officielles et la visionneuse plein écran (Java, BDD, UML, RO)' },
  { id: 'reviewNudge',  name: 'Rappel avis discret',    page: 'shared', desc: 'Invitation discrète à laisser un avis après lecture' },
  { id: 'winterDecor',  name: 'Habillage d’hiver',      page: 'shared', seasonal: true, windowLabel: 'Déc.–Jan.', desc: 'Décoration hivernale optionnelle et temporaire (auto-active en déc.–jan., surchargeable ici)' }
];
const FLAG_IDS = new Set(FLAG_DEFS.map(function (f) { return f.id; }));

function isWinterSeason(now) {
  const d = now instanceof Date ? now : new Date();
  const m = d.getMonth(); // 0 = Jan, 11 = Dec
  return m === 11 || m === 0;
}

const DEFAULT_LIMITS = {
  runRateLimit: Math.max(1, Number(process.env.RUN_RATE_LIMIT) || 20),
  runWindowMin: Math.max(1, Math.round((Number(process.env.RUN_RATE_WINDOW_MS) || 600000) / 60000)),
  aiRateLimit: Math.max(1, Number(process.env.AI_RATE_LIMIT) || 30),
  aiWindowMin: Math.max(1, Math.round((Number(process.env.AI_RATE_WINDOW_MS) || 600000) / 60000)),
  sqlRateLimit: Math.max(5, Number(process.env.SQL_RATE_LIMIT) || 60),
  aiDailyServerCap: Math.max(0, Number(process.env.AI_DAILY_SERVER_CAP) || 0) // 0 = illimité
};

const VALID_PALETTES = new Set([
  'daylight', 'cahier', 'sage', 'mist', 'blush', 'chalk', 'honey', 'lilac', 'coral', 'orchid', 'latte', 'mint', 'cyberlight', 'sunset',
  'obsidian', 'carbon', 'roast', 'forest', 'midnight', 'dusk', 'solar', 'wine', 'lagoon', 'ember', 'synthwave', 'matcha', 'cyber', 'nordic'
]);
const VALID_MONO_FONTS = new Set(['ibm-plex', 'source-code', 'fira-code', 'jetbrains', 'basically-a-mono', 'intel-one-mono']);
const VALID_RADII = new Set(['sharp', 'compact', 'soft', 'round', 'xl']);

const DEFAULT_PLATFORM = {
  banner: {
    enabled: false,
    level: 'info', // 'info' | 'warn' | 'danger'
    text: '',
    linkUrl: '',
    linkLabel: '',
    updatedAt: null
  },
  appearance: {
    defaultPalette: 'daylight',
    defaultMonoFont: 'ibm-plex',
    defaultRadius: 'compact',
    enforceGlobal: false,
    updatedAt: null
  },
  catalog: {} // { [projectId]: 'active' | 'soon' | 'hidden' }
};

const DEFAULT_ALERTS = {
  enabled: false,
  webhookUrl: '',
  cooldownMin: 30,
  thresholds: {
    errorRate5xxPct: 5,
    ramPct: 85,
    mysqlFailPct: 25,
    failedOtp24h: 15,
    storageMb: 400
  }
};

function readJsonSync(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (_e) {
    return fallback;
  }
}

async function atomicWriteJson(filePath, obj) {
  await fsp.mkdir(path.dirname(filePath), { recursive: true });
  const tmp = filePath + '.' + process.pid + '.' + Date.now() + '.tmp';
  await fsp.writeFile(tmp, JSON.stringify(obj, null, 2), 'utf8');
  await fsp.rename(tmp, filePath);
}

/* ----------------------------- Feature Flags ----------------------------- */
const flagsState = readJsonSync(FLAGS_PATH, {});
FLAG_DEFS.forEach(function (def) {
  if (def.seasonal) {
    if (typeof flagsState[def.id] !== 'boolean') flagsState[def.id] = null;
  } else if (typeof flagsState[def.id] !== 'boolean') {
    flagsState[def.id] = true;
  }
});

function resolveFlagEnabled(def) {
  if (def.seasonal) {
    if (typeof flagsState[def.id] === 'boolean') return flagsState[def.id];
    return isWinterSeason();
  }
  return flagsState[def.id] !== false;
}

function getFlagsMap() {
  const out = {};
  FLAG_DEFS.forEach(function (def) { out[def.id] = resolveFlagEnabled(def); });
  return out;
}

function getFlagsDetailed() {
  return FLAG_DEFS.map(function (def) {
    const enabled = resolveFlagEnabled(def);
    if (def.seasonal) {
      return Object.assign({}, def, {
        enabled: enabled,
        inWindow: isWinterSeason(),
        override: typeof flagsState[def.id] === 'boolean' ? flagsState[def.id] : null
      });
    }
    return Object.assign({}, def, { enabled: enabled });
  });
}

async function setFlag(id, enabled) {
  if (id === 'all') {
    const v = Boolean(enabled);
    FLAG_DEFS.forEach(function (def) {
      if (!def.seasonal) flagsState[def.id] = v;
    });
    await atomicWriteJson(FLAGS_PATH, flagsState);
    return getFlagsDetailed();
  }
  if (!FLAG_IDS.has(id)) throw new Error('Feature flag inconnu : ' + id);
  const def = FLAG_DEFS.find(function (f) { return f.id === id; });
  if (def && def.seasonal && (enabled === null || enabled === 'auto')) {
    flagsState[id] = null;
  } else {
    flagsState[id] = Boolean(enabled);
  }
  await atomicWriteJson(FLAGS_PATH, flagsState);
  return getFlagsDetailed();
}

/* ----------------------------- Runtime Limits ---------------------------- */
const limitsState = Object.assign({}, DEFAULT_LIMITS, readJsonSync(LIMITS_PATH, {}));

function clampInt(val, min, max, fallback) {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function getLimits() {
  return {
    runRateLimit: clampInt(limitsState.runRateLimit, 1, 500, DEFAULT_LIMITS.runRateLimit),
    runWindowMin: clampInt(limitsState.runWindowMin, 1, 1440, DEFAULT_LIMITS.runWindowMin),
    aiRateLimit: clampInt(limitsState.aiRateLimit, 1, 500, DEFAULT_LIMITS.aiRateLimit),
    aiWindowMin: clampInt(limitsState.aiWindowMin, 1, 1440, DEFAULT_LIMITS.aiWindowMin),
    sqlRateLimit: clampInt(limitsState.sqlRateLimit, 5, 1000, DEFAULT_LIMITS.sqlRateLimit),
    aiDailyServerCap: clampInt(limitsState.aiDailyServerCap, 0, 50000, DEFAULT_LIMITS.aiDailyServerCap)
  };
}

async function updateLimits(patch) {
  const cur = getLimits();
  const next = {
    runRateLimit: patch.runRateLimit !== undefined ? clampInt(patch.runRateLimit, 1, 500, cur.runRateLimit) : cur.runRateLimit,
    runWindowMin: patch.runWindowMin !== undefined ? clampInt(patch.runWindowMin, 1, 1440, cur.runWindowMin) : cur.runWindowMin,
    aiRateLimit: patch.aiRateLimit !== undefined ? clampInt(patch.aiRateLimit, 1, 500, cur.aiRateLimit) : cur.aiRateLimit,
    aiWindowMin: patch.aiWindowMin !== undefined ? clampInt(patch.aiWindowMin, 1, 1440, cur.aiWindowMin) : cur.aiWindowMin,
    sqlRateLimit: patch.sqlRateLimit !== undefined ? clampInt(patch.sqlRateLimit, 5, 1000, cur.sqlRateLimit) : cur.sqlRateLimit,
    aiDailyServerCap: patch.aiDailyServerCap !== undefined ? clampInt(patch.aiDailyServerCap, 0, 50000, cur.aiDailyServerCap) : cur.aiDailyServerCap
  };
  Object.assign(limitsState, next);
  await atomicWriteJson(LIMITS_PATH, limitsState);
  return getLimits();
}

/* --------------------- Announcement Banner, Appearance & Catalog --------- */
const rawPlatform = readJsonSync(PLATFORM_PATH, {});
const platformState = {
  banner: Object.assign({}, DEFAULT_PLATFORM.banner, (rawPlatform && rawPlatform.banner) || {}),
  appearance: Object.assign({}, DEFAULT_PLATFORM.appearance, (rawPlatform && rawPlatform.appearance) || {}),
  catalog: Object.assign({}, (rawPlatform && rawPlatform.catalog) || {})
};

function getPlatformConfig() {
  return {
    banner: Object.assign({}, platformState.banner),
    appearance: Object.assign({}, platformState.appearance),
    catalog: Object.assign({}, platformState.catalog)
  };
}

function getPublicAppearance() {
  const a = platformState.appearance || DEFAULT_PLATFORM.appearance;
  return {
    defaultPalette: VALID_PALETTES.has(a.defaultPalette) ? a.defaultPalette : 'daylight',
    defaultMonoFont: VALID_MONO_FONTS.has(a.defaultMonoFont) ? a.defaultMonoFont : 'ibm-plex',
    defaultRadius: VALID_RADII.has(a.defaultRadius) ? a.defaultRadius : 'compact',
    enforceGlobal: Boolean(a.enforceGlobal),
    updatedAt: a.updatedAt || null
  };
}

function getPublicBanner() {
  const b = platformState.banner;
  if (!b.enabled || !String(b.text || '').trim()) return null;
  return {
    enabled: true,
    level: b.level || 'info',
    text: String(b.text).trim(),
    linkUrl: String(b.linkUrl || '').trim(),
    linkLabel: String(b.linkLabel || '').trim(),
    updatedAt: b.updatedAt || null
  };
}

async function updatePlatformConfig(patch) {
  if (patch && patch.banner && typeof patch.banner === 'object') {
    const b = patch.banner;
    const lvl = ['info', 'warn', 'danger'].indexOf(b.level) !== -1 ? b.level : platformState.banner.level;
    const linkUrl = typeof b.linkUrl === 'string' ? b.linkUrl.trim().slice(0, 240) : platformState.banner.linkUrl;
    const safeLink = (!linkUrl || /^https?:\/\/|^[a-z0-9_./#-]+$/i.test(linkUrl)) ? linkUrl : '';
    platformState.banner = {
      enabled: b.enabled !== undefined ? Boolean(b.enabled) : platformState.banner.enabled,
      level: lvl,
      text: typeof b.text === 'string' ? b.text.trim().slice(0, 260) : platformState.banner.text,
      linkUrl: safeLink,
      linkLabel: typeof b.linkLabel === 'string' ? b.linkLabel.trim().slice(0, 48) : platformState.banner.linkLabel,
      updatedAt: new Date().toISOString()
    };
  }
  if (patch && patch.appearance && typeof patch.appearance === 'object') {
    const a = patch.appearance;
    platformState.appearance = {
      defaultPalette: VALID_PALETTES.has(a.defaultPalette) ? a.defaultPalette : platformState.appearance.defaultPalette,
      defaultMonoFont: VALID_MONO_FONTS.has(a.defaultMonoFont) ? a.defaultMonoFont : platformState.appearance.defaultMonoFont,
      defaultRadius: VALID_RADII.has(a.defaultRadius) ? a.defaultRadius : platformState.appearance.defaultRadius,
      enforceGlobal: a.enforceGlobal !== undefined ? Boolean(a.enforceGlobal) : Boolean(platformState.appearance.enforceGlobal),
      updatedAt: new Date().toISOString()
    };
  }
  if (patch && patch.catalog && typeof patch.catalog === 'object') {
    Object.keys(patch.catalog).forEach(function (projId) {
      const cleanId = String(projId || '').trim().slice(0, 64);
      const st = String(patch.catalog[projId] || '').trim().toLowerCase();
      if (!cleanId) return;
      if (st === '' || st === 'default') delete platformState.catalog[cleanId];
      else if (['active', 'soon', 'hidden'].indexOf(st) !== -1) platformState.catalog[cleanId] = st;
    });
  }
  await atomicWriteJson(PLATFORM_PATH, platformState);
  return getPlatformConfig();
}

function readCatalogSummary() {
  const rootDir = path.join(__dirname, '..');
  let projects = [];
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(rootDir, 'projects.json'), 'utf8'));
    projects = Array.isArray(raw && raw.projects) ? raw.projects : [];
  } catch (_e) { projects = []; }

  const overrides = platformState.catalog || {};
  return projects.map(function (p) {
    return Object.assign({}, p, {
      defaultStatus: p.status || 'soon',
      effectiveStatus: overrides[p.id] || p.status || 'soon',
      overridden: Boolean(overrides[p.id] && overrides[p.id] !== p.status)
    });
  });
}

/* ----------------------- Alerting Engine & Webhooks ---------------------- */
const rawAlerts = readJsonSync(ALERTS_PATH, {});
const alertsConfig = {
  enabled: Boolean(rawAlerts && rawAlerts.enabled),
  webhookUrl: String((rawAlerts && rawAlerts.webhookUrl) || '').trim(),
  cooldownMin: clampInt(rawAlerts && rawAlerts.cooldownMin, 5, 1440, DEFAULT_ALERTS.cooldownMin),
  thresholds: Object.assign({}, DEFAULT_ALERTS.thresholds, (rawAlerts && rawAlerts.thresholds) || {})
};
const lastSentByAlertId = new Map();

function getAlertsConfig() {
  return {
    enabled: alertsConfig.enabled,
    webhookUrl: alertsConfig.webhookUrl,
    hasWebhook: Boolean(alertsConfig.webhookUrl),
    cooldownMin: alertsConfig.cooldownMin,
    thresholds: Object.assign({}, alertsConfig.thresholds)
  };
}

async function updateAlertsConfig(patch) {
  if (patch.enabled !== undefined) alertsConfig.enabled = Boolean(patch.enabled);
  if (typeof patch.webhookUrl === 'string') {
    const u = patch.webhookUrl.trim().slice(0, 400);
    if (u && !/^https?:\/\//i.test(u)) throw new Error('URL webhook invalide (http:// ou https:// requis).');
    alertsConfig.webhookUrl = u;
  }
  if (patch.cooldownMin !== undefined) {
    alertsConfig.cooldownMin = clampInt(patch.cooldownMin, 5, 1440, alertsConfig.cooldownMin);
  }
  if (patch.thresholds && typeof patch.thresholds === 'object') {
    const t = patch.thresholds;
    const cur = alertsConfig.thresholds;
    alertsConfig.thresholds = {
      errorRate5xxPct: t.errorRate5xxPct !== undefined ? clampInt(t.errorRate5xxPct, 1, 100, cur.errorRate5xxPct) : cur.errorRate5xxPct,
      ramPct: t.ramPct !== undefined ? clampInt(t.ramPct, 40, 99, cur.ramPct) : cur.ramPct,
      mysqlFailPct: t.mysqlFailPct !== undefined ? clampInt(t.mysqlFailPct, 5, 100, cur.mysqlFailPct) : cur.mysqlFailPct,
      failedOtp24h: t.failedOtp24h !== undefined ? clampInt(t.failedOtp24h, 3, 500, cur.failedOtp24h) : cur.failedOtp24h,
      storageMb: t.storageMb !== undefined ? clampInt(t.storageMb, 50, 5000, cur.storageMb) : cur.storageMb
    };
  }
  await atomicWriteJson(ALERTS_PATH, alertsConfig);
  return getAlertsConfig();
}

function evaluateAlerts(ctx) {
  const alerts = [];
  const th = alertsConfig.thresholds;
  const now = Date.now();

  if (ctx.power && ctx.power.online === false) {
    alerts.push({
      id: 'power-offline',
      severity: 'critical',
      title: 'Plateforme en mode maintenance (Hors ligne)',
      detail: ctx.power.message || 'Kill-switch actif : le trafic public reçoit 503.',
      targetTab: 'controls',
      metric: '503'
    });
  }

  if (Array.isArray(ctx.services)) {
    const disabled = ctx.services.filter(function (s) { return !s.enabled; });
    if (disabled.length) {
      alerts.push({
        id: 'services-disabled',
        severity: 'warn',
        title: disabled.length + ' service(s) désactivé(s)',
        detail: disabled.map(function (s) { return s.name; }).join(', '),
        targetTab: 'controls',
        metric: disabled.length + '/' + ctx.services.length
      });
    }
  }

  if (Array.isArray(ctx.routes)) {
    ctx.routes.forEach(function (r) {
      if (r.requests >= 10 && r.errorRate5xx >= th.errorRate5xxPct) {
        alerts.push({
          id: '5xx-spike-' + r.route,
          severity: 'critical',
          title: 'Pic d’erreurs 5xx sur ' + r.route,
          detail: r.err5xx + ' erreurs 5xx sur ' + r.requests + ' requêtes (24h, p95 ' + r.p95Ms + ' ms).',
          targetTab: 'monitoring',
          metric: r.errorRate5xx + '%'
        });
      }
    });
  }

  if (Array.isArray(ctx.errors)) {
    const recentCrashes = ctx.errors.filter(function (e) {
      return e && e.level === 'crash' && (now - Date.parse(e.ts || 0)) < 24 * 3600 * 1000;
    });
    if (recentCrashes.length) {
      alerts.push({
        id: 'recent-crashes',
        severity: 'critical',
        title: recentCrashes.length + ' crash(s) Node détecté(s) sur 24h',
        detail: recentCrashes[0].message || recentCrashes[0].source,
        targetTab: 'monitoring',
        metric: String(recentCrashes.length)
      });
    }
  }

  if (ctx.features && Array.isArray(ctx.features.features)) {
    const mysqlBoot = ctx.features.features.find(function (f) { return f.feature === 'sql.mysql_boot'; });
    if (mysqlBoot && mysqlBoot.count >= 3 && mysqlBoot.failureRate >= th.mysqlFailPct) {
      alerts.push({
        id: 'mysql-wasm-fail',
        severity: 'warn',
        title: 'Échecs de démarrage MySQL WASM élevés',
        detail: mysqlBoot.failures + '/' + mysqlBoot.count + ' échecs (' + mysqlBoot.failureRate + '%, moy. ' + mysqlBoot.avgMs + ' ms).',
        targetTab: 'features',
        metric: mysqlBoot.failureRate + '%'
      });
    }
  }

  if (ctx.security && ctx.security.failedOtp >= th.failedOtp24h) {
    alerts.push({
      id: 'otp-burst',
      severity: 'warn',
      title: 'Pic d’échecs OTP (' + ctx.security.failedOtp + ' en 24h)',
      detail: (ctx.security.suspiciousIps ? ctx.security.suspiciousIps.length : 0) + ' IP(s) suspecte(s) détectée(s).',
      targetTab: 'users',
      metric: String(ctx.security.failedOtp)
    });
  }

  const lim = getLimits();
  if (lim.aiDailyServerCap > 0 && Number.isFinite(ctx.todayServerAiCalls)) {
    const pct = Math.round((ctx.todayServerAiCalls / lim.aiDailyServerCap) * 100);
    if (pct >= 85) {
      alerts.push({
        id: 'ai-budget-cap',
        severity: pct >= 100 ? 'critical' : 'warn',
        title: pct >= 100 ? 'Plafond quotidien IA serveur atteint' : 'Budget IA serveur proche du plafond (' + pct + '%)',
        detail: ctx.todayServerAiCalls + ' / ' + lim.aiDailyServerCap + ' appels aujourd’hui (clé serveur).',
        targetTab: 'controls',
        metric: pct + '%'
      });
    }
  }

  if (ctx.storageKb && typeof ctx.storageKb === 'object') {
    const totalKb = Object.values(ctx.storageKb).reduce(function (a, b) { return a + (Number(b) || 0); }, 0);
    const totalMb = Number((totalKb / 1024).toFixed(1));
    if (totalMb >= th.storageMb) {
      alerts.push({
        id: 'storage-high',
        severity: 'warn',
        title: 'Volume .data élevé (' + totalMb + ' Mo)',
        detail: 'Seuil configuré : ' + th.storageMb + ' Mo. Envisagez un backup et un checkpoint WAL.',
        targetTab: 'audit',
        metric: totalMb + ' Mo'
      });
    }
  }

  if (ctx.host && Number(ctx.host.usedMemPct) >= th.ramPct) {
    alerts.push({
      id: 'ram-high',
      severity: 'warn',
      title: 'Mémoire système élevée (' + ctx.host.usedMemPct + '%)',
      detail: 'RAM libre : ' + ctx.host.freeMemMb + ' Mo / ' + ctx.host.totalMemMb + ' Mo.',
      targetTab: 'monitoring',
      metric: ctx.host.usedMemPct + '%'
    });
  }

  return alerts;
}

async function sendWebhookNotification(alerts, isTest) {
  if (!alertsConfig.webhookUrl) throw new Error('Aucune URL webhook configurée.');
  const list = Array.isArray(alerts) ? alerts : [];
  const headline = isTest
    ? '[TEST] Learn Academy — Webhook d’alertes opérationnel'
    : ('[Learn Academy] ' + list.length + ' alerte(s) active(s)');
  const lines = list.map(function (a) {
    return '[' + String(a.severity || 'info').toUpperCase() + '] ' + a.title + (a.detail ? ' — ' + a.detail : '');
  });
  const payload = {
    content: headline + (lines.length ? '\n' + lines.join('\n') : ''),
    text: headline + (lines.length ? '\n' + lines.join('\n') : ''),
    service: 'learn-academy',
    test: Boolean(isTest),
    ts: new Date().toISOString(),
    alerts: list
  };

  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, 5000);
  if (timer.unref) timer.unref();
  try {
    const res = await fetch(alertsConfig.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    if (!res.ok) throw new Error('Webhook HTTP ' + res.status);
    return { ok: true, status: res.status };
  } finally {
    clearTimeout(timer);
  }
}

function maybeDispatchCriticalAlerts(alerts) {
  if (!alertsConfig.enabled || !alertsConfig.webhookUrl || !Array.isArray(alerts)) return;
  const now = Date.now();
  const cooldownMs = alertsConfig.cooldownMin * 60 * 1000;
  const toSend = alerts.filter(function (a) {
    if (a.severity !== 'critical') return false;
    const prev = lastSentByAlertId.get(a.id) || 0;
    return (now - prev) >= cooldownMs;
  });
  if (!toSend.length) return;
  toSend.forEach(function (a) { lastSentByAlertId.set(a.id, now); });
  sendWebhookNotification(toSend, false).catch(function () {});
}

module.exports = {
  FLAG_DEFS,
  isWinterSeason,
  getFlagsMap,
  getFlagsDetailed,
  setFlag,
  getLimits,
  updateLimits,
  getPlatformConfig,
  getPublicBanner,
  getPublicAppearance,
  updatePlatformConfig,
  readCatalogSummary,
  getAlertsConfig,
  updateAlertsConfig,
  evaluateAlerts,
  sendWebhookNotification,
  maybeDispatchCriticalAlerts
};
