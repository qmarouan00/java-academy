/* ==========================================================================
   Learn Academy — Silent Server-Side IP Geolocation (Zero-Dependency)
   - Never uses browser geolocation or triggers permission popups.
   - Extracts real client IP behind Cloudflare / Railway / reverse proxies.
   - Resolves via CDN geo headers first, private/localhost detection second,
     and cached server-side IP lookup (keyed by salted ipHash, never raw IP)
     with graceful fallback to Unknown.
   ========================================================================== */
'use strict';

const crypto = require('crypto');

const GEO_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_MEM_CACHE = 4000;
const LOOKUP_TIMEOUT_MS = 2000;
const MAX_CONCURRENT_LOOKUPS = 4;

const UNKNOWN_GEO = Object.freeze({
  countryCode: 'XX',
  country: 'Unknown',
  region: '',
  city: ''
});

const LOCAL_GEO = Object.freeze({
  countryCode: 'LOCAL',
  country: 'Local',
  region: '',
  city: 'Localhost'
});

const COUNTRY_NAMES = {
  MA: 'Morocco', FR: 'France', US: 'United States', GB: 'United Kingdom', DE: 'Germany',
  ES: 'Spain', IT: 'Italy', CA: 'Canada', BE: 'Belgium', CH: 'Switzerland', NL: 'Netherlands',
  DZ: 'Algeria', TN: 'Tunisia', EG: 'Egypt', SA: 'Saudi Arabia', AE: 'United Arab Emirates',
  TR: 'Turkey', PT: 'Portugal', BR: 'Brazil', IN: 'India', CN: 'China', JP: 'Japan',
  KR: 'South Korea', AU: 'Australia', SE: 'Sweden', NO: 'Norway', PL: 'Poland',
  SN: 'Senegal', CI: 'Ivory Coast', CM: 'Cameroon', NG: 'Nigeria', ZA: 'South Africa',
  LOCAL: 'Local', XX: 'Unknown'
};

const memCache = new Map(); // ipHash -> { countryCode, country, region, city, updatedAt }
const inFlight = new Map(); // ipHash -> Promise
let activeLookups = 0;

function normalizeIp(raw) {
  let ip = String(raw || '').trim();
  if (!ip) return '';
  // Strip brackets around IPv6 like [::1]:1234
  if (ip.startsWith('[')) {
    const end = ip.indexOf(']');
    if (end !== -1) ip = ip.slice(1, end);
  }
  // Strip IPv4-mapped IPv6 prefix
  ip = ip.replace(/^::ffff:/i, '');
  // Strip IPv4 port if present (e.g., 1.2.3.4:5678)
  if (/^\d+\.\d+\.\d+\.\d+:\d+$/.test(ip)) {
    ip = ip.split(':')[0];
  }
  return ip;
}

function isPrivateOrLocalIp(ip) {
  const clean = normalizeIp(ip).toLowerCase();
  if (!clean || clean === 'unknown') return true;
  if (clean === '127.0.0.1' || clean === '::1' || clean === 'localhost' || clean === '0.0.0.0' || clean === '::') return true;
  // IPv4 private / link-local / CGNAT
  if (/^10\./.test(clean)) return true;
  if (/^127\./.test(clean)) return true;
  if (/^169\.254\./.test(clean)) return true;
  if (/^192\.168\./.test(clean)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(clean)) return true;
  if (/^100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\./.test(clean)) return true;
  // IPv6 unique local / link-local
  if (/^(fc|fd|fe80:)/i.test(clean)) return true;
  return false;
}

/**
 * Safely extract the client IP behind Cloudflare, Railway, or standard proxies.
 */
function extractClientIp(req) {
  const headers = (req && req.headers) || {};
  const cfIp = normalizeIp(headers['cf-connecting-ip']);
  if (cfIp) return cfIp;

  const trueClient = normalizeIp(headers['true-client-ip']);
  if (trueClient) return trueClient;

  const xff = String(headers['x-forwarded-for'] || '');
  if (xff) {
    const parts = xff.split(',').map(normalizeIp).filter(Boolean);
    // Prefer first public IP in X-Forwarded-For chain; fall back to first entry
    const pub = parts.find(function (p) { return !isPrivateOrLocalIp(p); });
    if (pub) return pub;
    if (parts[0]) return parts[0];
  }

  const realIp = normalizeIp(headers['x-real-ip']);
  if (realIp) return realIp;

  return normalizeIp((req && req.socket && req.socket.remoteAddress) || '') || 'unknown';
}

function geoFromProxyHeaders(req) {
  const headers = (req && req.headers) || {};
  const rawCode = String(
    headers['cf-ipcountry'] ||
    headers['x-vercel-ip-country'] ||
    headers['x-geo-country'] ||
    headers['x-country-code'] ||
    ''
  ).trim().toUpperCase();

  if (!rawCode || rawCode === 'XX' || rawCode === 'T1' || !/^[A-Z]{2}$/.test(rawCode)) {
    return null;
  }

  const city = String(
    headers['cf-ipcity'] ||
    headers['x-vercel-ip-city'] ||
    headers['x-geo-city'] ||
    ''
  ).trim().slice(0, 80);

  const region = String(
    headers['cf-region'] ||
    headers['x-vercel-ip-country-region'] ||
    headers['x-geo-region'] ||
    ''
  ).trim().slice(0, 80);

  return {
    countryCode: rawCode,
    country: COUNTRY_NAMES[rawCode] || rawCode,
    region: region,
    city: city
  };
}

function setMemCache(ipHash, geo) {
  if (!ipHash) return;
  if (memCache.size >= MAX_MEM_CACHE) {
    const firstKey = memCache.keys().next().value;
    if (firstKey !== undefined) memCache.delete(firstKey);
  }
  memCache.set(ipHash, {
    countryCode: geo.countryCode || 'XX',
    country: geo.country || 'Unknown',
    region: geo.region || '',
    city: geo.city || '',
    updatedAt: Date.now()
  });
}

function getMemCache(ipHash) {
  const hit = memCache.get(ipHash);
  if (!hit) return null;
  if (Date.now() - hit.updatedAt > GEO_TTL_MS) {
    memCache.delete(ipHash);
    return null;
  }
  return hit;
}

/**
 * Synchronous fast-path geo resolution (headers -> localhost -> cache).
 * Returns { geo, needsLookup }.
 */
function resolveGeoFast(req, ip, ipHash, dbGetCache) {
  const fromHeaders = geoFromProxyHeaders(req);
  if (fromHeaders) {
    setMemCache(ipHash, fromHeaders);
    return { geo: fromHeaders, needsLookup: false };
  }

  if (isPrivateOrLocalIp(ip)) {
    return { geo: LOCAL_GEO, needsLookup: false };
  }

  const mem = getMemCache(ipHash);
  if (mem) {
    return { geo: mem, needsLookup: false };
  }

  if (typeof dbGetCache === 'function') {
    const dbHit = dbGetCache(ipHash, GEO_TTL_MS);
    if (dbHit) {
      setMemCache(ipHash, dbHit);
      return { geo: dbHit, needsLookup: false };
    }
  }

  return { geo: UNKNOWN_GEO, needsLookup: true };
}

/**
 * Non-blocking server-side IP lookup with timeout, concurrency cap, and cache backfill.
 * Raw IP is used only in-flight for the HTTPS request and never persisted.
 */
function scheduleGeoLookup(ip, ipHash, onResolved) {
  if (!ip || !ipHash || isPrivateOrLocalIp(ip)) return;
  if (process.env.DISABLE_GEOIP_LOOKUP === '1') return;
  if (inFlight.has(ipHash) || activeLookups >= MAX_CONCURRENT_LOOKUPS) return;

  activeLookups++;
  const promise = (async function () {
    const ctrl = new AbortController();
    const timer = setTimeout(function () { ctrl.abort(); }, LOOKUP_TIMEOUT_MS);
    if (timer.unref) timer.unref();
    try {
      const url = 'https://ipwho.is/' + encodeURIComponent(ip) + '?fields=success,country,country_code,region,city';
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: { Accept: 'application/json' }
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (!data || data.success === false || !data.country_code) {
        setMemCache(ipHash, UNKNOWN_GEO);
        return UNKNOWN_GEO;
      }
      const resolved = {
        countryCode: String(data.country_code).toUpperCase().slice(0, 8),
        country: String(data.country || COUNTRY_NAMES[data.country_code] || data.country_code).slice(0, 80),
        region: String(data.region || '').slice(0, 80),
        city: String(data.city || '').slice(0, 80)
      };
      setMemCache(ipHash, resolved);
      if (typeof onResolved === 'function') onResolved(ipHash, resolved);
      return resolved;
    } catch (_e) {
      // Cache negative result briefly in memory to avoid hammering upstream on failures
      memCache.set(ipHash, {
        countryCode: UNKNOWN_GEO.countryCode,
        country: UNKNOWN_GEO.country,
        region: '',
        city: '',
        updatedAt: Date.now() - GEO_TTL_MS + 10 * 60 * 1000 // retry after 10 min
      });
      return UNKNOWN_GEO;
    } finally {
      clearTimeout(timer);
      activeLookups = Math.max(0, activeLookups - 1);
      inFlight.delete(ipHash);
    }
  })();

  inFlight.set(ipHash, promise);
}

/**
 * Privacy-preserving daily salted visitor hash for unique visitor deduplication.
 */
function buildVisitorHash(salt, dayKey, ip, userAgent) {
  const ua = String(userAgent || '').slice(0, 120);
  return crypto
    .createHash('sha256')
    .update(String(salt) + ':' + String(dayKey) + ':' + String(ip || 'unknown') + ':' + ua)
    .digest('hex')
    .slice(0, 16);
}

module.exports = {
  UNKNOWN_GEO,
  LOCAL_GEO,
  normalizeIp,
  isPrivateOrLocalIp,
  extractClientIp,
  geoFromProxyHeaders,
  resolveGeoFast,
  scheduleGeoLookup,
  buildVisitorHash
};
