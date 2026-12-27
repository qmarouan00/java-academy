/* ==========================================================================
   Java Academy — Rate limiter mémoire (fenêtre glissante, zéro dépendance)
   Protège le backend Railway contre les abus et les pics de charge.
   ========================================================================== */
'use strict';

const buckets = new Map();

function getClientIp(req) {
  const fwd = String((req && req.headers && req.headers['x-forwarded-for']) || '').split(',')[0].trim();
  const raw = fwd || (req && req.socket && req.socket.remoteAddress) || 'unknown';
  return raw.replace(/^::ffff:/, '');
}

function isLocalhostIp(ip) {
  return ip === '127.0.0.1' || ip === '::1' || ip === 'localhost';
}

function isRateLimitEnforced(req) {
  if (process.env.FORCE_RATE_LIMIT === '1') return true;
  if (process.env.RAILWAY_ENVIRONMENT || process.env.CORS_ORIGINS) {
    return !isLocalhostIp(getClientIp(req));
  }
  return false;
}

/**
 * Vérifie et consomme un jeton dans une fenêtre glissante.
 * @returns {{ ok: boolean, remaining: number, retryAfterSec: number }}
 */
function consume(bucketName, key, limit, windowMs) {
  const now = Date.now();
  const cutoff = now - windowMs;
  let store = buckets.get(bucketName);
  if (!store) {
    store = new Map();
    buckets.set(bucketName, store);
  }

  const list = (store.get(key) || []).filter(function (ts) { return ts > cutoff; });
  if (list.length >= limit) {
    store.set(key, list);
    const oldest = list[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return { ok: false, remaining: 0, retryAfterSec: retryAfterSec };
  }

  list.push(now);
  store.set(key, list);

  // Nettoyage léger pour borner la mémoire
  if (store.size > 4000) {
    for (const entry of store.entries()) {
      const kept = entry[1].filter(function (ts) { return ts > cutoff; });
      if (kept.length) store.set(entry[0], kept);
      else store.delete(entry[0]);
    }
  }

  return { ok: true, remaining: Math.max(0, limit - list.length), retryAfterSec: 0 };
}

module.exports = {
  getClientIp,
  isLocalhostIp,
  isRateLimitEnforced,
  consume
};
