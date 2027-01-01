/* ==========================================================================
   Learn Academy — SQLite Historical Analytics & Real-Time Presence Store
   Uses Node's built-in node:sqlite (zero external dependencies) stored in
   .data/analytics.db on the persistent Railway volume.
   - Indexed tables: traffic_events, page_views, daily_stats, geo_cache
   - In-memory rolling 3-minute presence map for real-time active users
   - One-time migration of legacy .data/traffic.json daily/page counters
   - Automatic retention pruning (90 days raw events) to stay compact
   ========================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');

let DatabaseSync = null;
try {
  DatabaseSync = require('node:sqlite').DatabaseSync;
} catch (_e) {
  DatabaseSync = null;
}

const PRESENCE_WINDOW_MS = 3 * 60 * 1000; // 3-minute rolling active window
const RAW_RETENTION_DAYS = 90;

function createAnalyticsDb(opts) {
  const dataDir = (opts && opts.dataDir) || path.join(__dirname, '..', '.data');
  const dbPath = (opts && opts.dbPath) || path.join(dataDir, 'analytics.db');
  const legacyTrafficPath = (opts && opts.legacyTrafficPath) || path.join(dataDir, 'traffic.json');

  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const presence = new Map(); // visitorKey -> { lastSeenMs, page, userType, countryCode, country, city }
  let db = null;
  let lastPruneMs = 0;

  if (DatabaseSync) {
    db = new DatabaseSync(dbPath);
    db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA temp_store = MEMORY;

      CREATE TABLE IF NOT EXISTS traffic_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ts_ms INTEGER NOT NULL,
        day TEXT NOT NULL,
        hour TEXT NOT NULL,
        method TEXT NOT NULL,
        path TEXT NOT NULL,
        route_bucket TEXT NOT NULL,
        page TEXT NOT NULL DEFAULT '',
        status INTEGER NOT NULL,
        status_group TEXT NOT NULL,
        ms INTEGER NOT NULL DEFAULT 0,
        visitor_hash TEXT NOT NULL,
        ip_hash TEXT NOT NULL,
        user_type TEXT NOT NULL DEFAULT 'guest',
        email TEXT NOT NULL DEFAULT '',
        country_code TEXT NOT NULL DEFAULT 'XX',
        country TEXT NOT NULL DEFAULT 'Unknown',
        region TEXT NOT NULL DEFAULT '',
        city TEXT NOT NULL DEFAULT ''
      );

      CREATE INDEX IF NOT EXISTS idx_te_ts ON traffic_events(ts_ms);
      CREATE INDEX IF NOT EXISTS idx_te_day_hour ON traffic_events(day, hour);
      CREATE INDEX IF NOT EXISTS idx_te_country_day ON traffic_events(country_code, day);
      CREATE INDEX IF NOT EXISTS idx_te_page_day ON traffic_events(page, day);
      CREATE INDEX IF NOT EXISTS idx_te_visitor_day ON traffic_events(visitor_hash, day);
      CREATE INDEX IF NOT EXISTS idx_te_iphash ON traffic_events(ip_hash);
      CREATE INDEX IF NOT EXISTS idx_te_email ON traffic_events(email);

      CREATE TABLE IF NOT EXISTS page_views (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ts_ms INTEGER NOT NULL,
        day TEXT NOT NULL,
        hour TEXT NOT NULL,
        page TEXT NOT NULL,
        visitor_hash TEXT NOT NULL,
        ip_hash TEXT NOT NULL,
        user_type TEXT NOT NULL DEFAULT 'guest',
        country_code TEXT NOT NULL DEFAULT 'XX',
        country TEXT NOT NULL DEFAULT 'Unknown',
        region TEXT NOT NULL DEFAULT '',
        city TEXT NOT NULL DEFAULT ''
      );

      CREATE INDEX IF NOT EXISTS idx_pv_ts ON page_views(ts_ms);
      CREATE INDEX IF NOT EXISTS idx_pv_day_page ON page_views(day, page);
      CREATE INDEX IF NOT EXISTS idx_pv_visitor_day ON page_views(visitor_hash, day);
      CREATE INDEX IF NOT EXISTS idx_pv_country_day ON page_views(country_code, day);
      CREATE INDEX IF NOT EXISTS idx_pv_iphash ON page_views(ip_hash);

      CREATE TABLE IF NOT EXISTS daily_stats (
        day TEXT PRIMARY KEY,
        requests INTEGER NOT NULL DEFAULT 0,
        pageviews INTEGER NOT NULL DEFAULT 0,
        unique_visitors INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS legacy_hourly (
        hour TEXT PRIMARY KEY,
        day TEXT NOT NULL,
        requests INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_lh_day ON legacy_hourly(day);

      CREATE TABLE IF NOT EXISTS geo_cache (
        ip_hash TEXT PRIMARY KEY,
        country_code TEXT NOT NULL,
        country TEXT NOT NULL,
        region TEXT NOT NULL DEFAULT '',
        city TEXT NOT NULL DEFAULT '',
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS meta_kv (
        k TEXT PRIMARY KEY,
        v TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS feature_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ts_ms INTEGER NOT NULL,
        day TEXT NOT NULL,
        page TEXT NOT NULL DEFAULT '',
        feature TEXT NOT NULL,
        action TEXT NOT NULL DEFAULT 'use',
        ok INTEGER NOT NULL DEFAULT 1,
        ms INTEGER NOT NULL DEFAULT 0,
        meta TEXT NOT NULL DEFAULT '',
        visitor_hash TEXT NOT NULL DEFAULT '',
        ip_hash TEXT NOT NULL DEFAULT '',
        user_type TEXT NOT NULL DEFAULT 'guest',
        country_code TEXT NOT NULL DEFAULT 'XX'
      );

      CREATE INDEX IF NOT EXISTS idx_fe_ts ON feature_events(ts_ms);
      CREATE INDEX IF NOT EXISTS idx_fe_day_feat ON feature_events(day, feature);
      CREATE INDEX IF NOT EXISTS idx_fe_page_feat ON feature_events(page, feature, day);

      CREATE TABLE IF NOT EXISTS ai_usage (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ts_ms INTEGER NOT NULL,
        day TEXT NOT NULL,
        source TEXT NOT NULL DEFAULT 'student',
        subject TEXT NOT NULL DEFAULT 'java',
        tier TEXT NOT NULL DEFAULT 'simple',
        model TEXT NOT NULL DEFAULT '',
        byok INTEGER NOT NULL DEFAULT 0,
        ok INTEGER NOT NULL DEFAULT 1,
        status INTEGER NOT NULL DEFAULT 200,
        retries INTEGER NOT NULL DEFAULT 0,
        repaired INTEGER NOT NULL DEFAULT 0,
        prompt_tokens INTEGER NOT NULL DEFAULT 0,
        completion_tokens INTEGER NOT NULL DEFAULT 0,
        ms INTEGER NOT NULL DEFAULT 0,
        visitor_hash TEXT NOT NULL DEFAULT '',
        ip_hash TEXT NOT NULL DEFAULT ''
      );

      CREATE INDEX IF NOT EXISTS idx_ai_ts ON ai_usage(ts_ms);
      CREATE INDEX IF NOT EXISTS idx_ai_day_src ON ai_usage(day, source);
      CREATE INDEX IF NOT EXISTS idx_ai_model_day ON ai_usage(model, day);

      CREATE TABLE IF NOT EXISTS auth_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ts_ms INTEGER NOT NULL,
        day TEXT NOT NULL,
        event TEXT NOT NULL,
        email TEXT NOT NULL DEFAULT '',
        ok INTEGER NOT NULL DEFAULT 1,
        status INTEGER NOT NULL DEFAULT 200,
        reason TEXT NOT NULL DEFAULT '',
        ip_hash TEXT NOT NULL DEFAULT '',
        country_code TEXT NOT NULL DEFAULT 'XX'
      );

      CREATE INDEX IF NOT EXISTS idx_ae_ts ON auth_events(ts_ms);
      CREATE INDEX IF NOT EXISTS idx_ae_day_evt ON auth_events(day, event);
      CREATE INDEX IF NOT EXISTS idx_ae_ip_ts ON auth_events(ip_hash, ts_ms);
      CREATE INDEX IF NOT EXISTS idx_ae_email ON auth_events(email);

      CREATE TABLE IF NOT EXISTS admin_audit_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ts_ms INTEGER NOT NULL,
        ts TEXT NOT NULL,
        action TEXT NOT NULL,
        target TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL DEFAULT 'ui',
        reason TEXT NOT NULL DEFAULT '',
        before_json TEXT NOT NULL DEFAULT '',
        after_json TEXT NOT NULL DEFAULT '',
        ip_hash TEXT NOT NULL DEFAULT ''
      );

      CREATE INDEX IF NOT EXISTS idx_aal_ts ON admin_audit_log(ts_ms);
      CREATE INDEX IF NOT EXISTS idx_aal_action ON admin_audit_log(action, ts_ms);
    `);

    migrateLegacyTrafficOnce();
  }

  function migrateLegacyTrafficOnce() {
    if (!db) return;
    try {
      if (fs.existsSync(legacyTrafficPath)) {
        const legacy = JSON.parse(fs.readFileSync(legacyTrafficPath, 'utf8'));
        const upsertDay = db.prepare(`
          INSERT INTO daily_stats(day, requests, pageviews, unique_visitors)
          VALUES (?, ?, 0, 0)
          ON CONFLICT(day) DO UPDATE SET requests = MAX(requests, excluded.requests)
        `);
        const daily = (legacy && legacy.daily) || {};
        Object.keys(daily).forEach(function (dayKey) {
          if (/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) {
            upsertDay.run(dayKey, Number(daily[dayKey]) || 0);
          }
        });
        const upsertHour = db.prepare(`
          INSERT INTO legacy_hourly(hour, day, requests)
          VALUES (?, ?, ?)
          ON CONFLICT(hour) DO UPDATE SET requests = MAX(requests, excluded.requests)
        `);
        const hourly = (legacy && legacy.hourly) || {};
        Object.keys(hourly).forEach(function (hourKey) {
          if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(hourKey)) {
            upsertHour.run(hourKey, hourKey.slice(0, 10), Number(hourly[hourKey]) || 0);
          }
        });

        // One-time import of legacy traffic.json recent events so "Trafic par IP" keeps historical rows
        const recentDone = db.prepare("SELECT v FROM meta_kv WHERE k = 'legacy_recent_migrated'").get();
        if (!recentDone && Array.isArray(legacy && legacy.recent) && legacy.recent.length) {
          const ins = db.prepare(`
            INSERT INTO traffic_events(
              ts_ms, day, hour, method, path, route_bucket, page, status, status_group,
              ms, visitor_hash, ip_hash, user_type, email, country_code, country, region, city
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `);
          legacy.recent.forEach(function (ev) {
            if (!ev || !ev.ts) return;
            const tsMs = Date.parse(ev.ts);
            if (!Number.isFinite(tsMs)) return;
            const iso = new Date(tsMs).toISOString();
            const day = iso.slice(0, 10);
            const hour = iso.slice(0, 13) + ':00';
            const status = Number(ev.status) || 200;
            const sGroup = status >= 500 ? '5xx' : (status >= 400 ? '4xx' : (status >= 300 ? '3xx' : '2xx'));
            const p = String(ev.path || '/');
            const routeBucket = ev.routeBucket || (p.startsWith('/api/') ? p.split('/').slice(0, 3).join('/') : 'pages');
            ins.run(
              tsMs, day, hour, String(ev.method || 'GET'), p, routeBucket, String(ev.page || ''),
              status, sGroup, Number(ev.ms) || 0,
              String(ev.ipHash || 'legacy'), String(ev.ipHash || 'unknown'),
              ev.email ? 'verified' : (ev.userType || 'guest'), String(ev.email || ''),
              String(ev.countryCode || 'XX'), String(ev.country || 'Unknown'), '', String(ev.city || '')
            );
          });
          db.prepare("INSERT OR REPLACE INTO meta_kv(k, v) VALUES ('legacy_recent_migrated', ?)").run(new Date().toISOString());
        }
      }
    } catch (_e) { /* ignore malformed legacy file */ }
  }

  /* ------------------------------ Geo Cache ------------------------------ */
  function getGeoCache(ipHash, ttlMs) {
    if (!db || !ipHash) return null;
    try {
      const row = db.prepare('SELECT country_code, country, region, city, updated_at FROM geo_cache WHERE ip_hash = ?').get(ipHash);
      if (!row) return null;
      if (Date.now() - Number(row.updated_at || 0) > ttlMs) return null;
      return {
        countryCode: row.country_code,
        country: row.country,
        region: row.region || '',
        city: row.city || ''
      };
    } catch (_e) {
      return null;
    }
  }

  function saveGeoCacheAndBackfill(ipHash, geo) {
    if (!db || !ipHash || !geo) return;
    try {
      const now = Date.now();
      db.prepare(`
        INSERT OR REPLACE INTO geo_cache(ip_hash, country_code, country, region, city, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(ipHash, geo.countryCode || 'XX', geo.country || 'Unknown', geo.region || '', geo.city || '', now);

      // Backfill recent Unknown rows for this ip_hash (last 24h)
      const since = now - 24 * 3600 * 1000;
      db.prepare(`
        UPDATE traffic_events
        SET country_code = ?, country = ?, region = ?, city = ?
        WHERE ip_hash = ? AND country_code = 'XX' AND ts_ms >= ?
      `).run(geo.countryCode || 'XX', geo.country || 'Unknown', geo.region || '', geo.city || '', ipHash, since);

      db.prepare(`
        UPDATE page_views
        SET country_code = ?, country = ?, region = ?, city = ?
        WHERE ip_hash = ? AND country_code = 'XX' AND ts_ms >= ?
      `).run(geo.countryCode || 'XX', geo.country || 'Unknown', geo.region || '', geo.city || '', ipHash, since);

      // Also update active presence entry if present
      for (const entry of presence.values()) {
        if (entry.ipHash === ipHash && entry.countryCode === 'XX') {
          entry.countryCode = geo.countryCode || 'XX';
          entry.country = geo.country || 'Unknown';
          entry.city = geo.city || '';
        }
      }
    } catch (_e) { /* ignore */ }
  }

  /* ------------------------------ Presence ------------------------------- */
  function touchPresence(info) {
    const now = Date.now();
    prunePresence(now);
    const ipHash = String((info && info.ipHash) || '').trim().toLowerCase();
    const visitorHash = String((info && info.visitorHash) || '').trim();
    const incomingEmail = String((info && info.email) || '').trim().toLowerCase();

    let key = '';
    let prev = null;

    if (incomingEmail) {
      key = 'email:' + incomingEmail;
      prev = presence.get(key) || null;
      // Merge & remove any guest entry sharing this ipHash so the same IP never shows up as 2 users
      if (ipHash && ipHash !== 'unknown') {
        const guestKey = 'ip:' + ipHash;
        const guestPrev = presence.get(guestKey);
        if (guestPrev) {
          presence.delete(guestKey);
          if (!prev) {
            prev = guestPrev;
          } else {
            prev.firstSeenMs = Math.min(prev.firstSeenMs || now, guestPrev.firstSeenMs || now);
            if (!prev.city && guestPrev.city) prev.city = guestPrev.city;
            if ((!prev.countryCode || prev.countryCode === 'XX') && guestPrev.countryCode && guestPrev.countryCode !== 'XX') {
              prev.countryCode = guestPrev.countryCode;
              prev.country = guestPrev.country;
            }
          }
        }
      }
    } else if (ipHash && ipHash !== 'unknown') {
      // If a verified user is already active on this exact ipHash, update them instead of creating a duplicate guest entry
      let matchedKey = '';
      for (const [k, v] of presence.entries()) {
        if (k.startsWith('email:') && v && v.ipHash === ipHash) {
          matchedKey = k;
          prev = v;
          break;
        }
      }
      key = matchedKey || ('ip:' + ipHash);
      if (!prev) prev = presence.get(key) || null;
    } else if (visitorHash) {
      key = 'vis:' + visitorHash;
      prev = presence.get(key) || null;
    }
    if (!key) return;

    const nextEmail = incomingEmail || (prev && prev.email) || '';
    const isVerified = Boolean(nextEmail) || (info && info.userType === 'verified') || (prev && prev.userType === 'verified');
    const nextGeoCode = (info && info.countryCode && info.countryCode !== 'XX')
      ? String(info.countryCode)
      : String((prev && prev.countryCode) || (info && info.countryCode) || 'XX');
    const nextCountry = (info && info.country && info.country !== 'Unknown')
      ? String(info.country)
      : String((prev && prev.country) || (info && info.country) || 'Unknown');
    const nextCity = String((info && info.city) || (prev && prev.city) || '');

    presence.set(key, {
      visitorHash: visitorHash || (prev && prev.visitorHash) || key,
      firstSeenMs: (prev && prev.firstSeenMs) ? prev.firstSeenMs : now,
      lastSeenMs: now,
      ipHash: ipHash || (prev && prev.ipHash) || '',
      email: nextEmail,
      page: String((info && info.page) || (prev && prev.page) || ''),
      userType: isVerified ? 'verified' : 'guest',
      countryCode: nextGeoCode,
      country: nextCountry,
      city: nextCity
    });
    if (presence.size > 5000) prunePresence(now);
  }

  function prunePresence(nowMs) {
    const cutoff = (nowMs || Date.now()) - PRESENCE_WINDOW_MS;
    for (const [k, v] of presence.entries()) {
      if (!v || v.lastSeenMs < cutoff) presence.delete(k);
    }
  }

  function getLivePresence(filters) {
    const now = Date.now();
    prunePresence(now);
    const f = filters || {};

    // Deduplicate by canonical identity (email or ipHash) as a safety net so one IP never double-counts
    const deduped = new Map();
    for (const v of presence.values()) {
      if (!v) continue;
      const ipKey = (v.ipHash && v.ipHash !== 'unknown') ? String(v.ipHash).toLowerCase() : '';
      const emailKey = v.email ? ('email:' + String(v.email).toLowerCase()) : '';
      const dKey = emailKey || (ipKey ? ('ip:' + ipKey) : ('vis:' + (v.visitorHash || '')));
      const prev = deduped.get(dKey);
      if (!prev || v.lastSeenMs > prev.lastSeenMs) {
        deduped.set(dKey, prev ? Object.assign({}, prev, v, {
          firstSeenMs: Math.min(prev.firstSeenMs || now, v.firstSeenMs || now),
          lastSeenMs: Math.max(prev.lastSeenMs || 0, v.lastSeenMs || 0)
        }) : v);
      }
    }
    // If both a verified email entry and a guest ip entry share the same ipHash, drop the redundant guest entry
    const verifiedIps = new Set();
    for (const v of deduped.values()) {
      if (v.email && v.ipHash && v.ipHash !== 'unknown') verifiedIps.add(String(v.ipHash).toLowerCase());
    }
    for (const [k, v] of deduped.entries()) {
      if (k.startsWith('ip:') && v.ipHash && verifiedIps.has(String(v.ipHash).toLowerCase())) {
        deduped.delete(k);
      }
    }

    const byPage = {};
    const byCountry = {};
    const users = [];
    let activeTotal = 0;
    let activeFiltered = 0;

    for (const v of deduped.values()) {
      activeTotal++;
      if (f.country && f.country !== 'all' && v.countryCode !== f.country) continue;
      if (f.page && f.page !== 'all' && v.page !== f.page) continue;
      if (f.userType && f.userType !== 'all' && v.userType !== f.userType) continue;
      activeFiltered++;
      if (v.page) byPage[v.page] = (byPage[v.page] || 0) + 1;
      const cKey = v.countryCode || 'XX';
      if (!byCountry[cKey]) byCountry[cKey] = { countryCode: cKey, country: v.country || 'Unknown', count: 0 };
      byCountry[cKey].count++;
      users.push({
        visitorHash: v.visitorHash || '',
        ipHash: v.ipHash || '',
        email: v.email || '',
        userType: v.userType || 'guest',
        page: v.page || '',
        countryCode: v.countryCode || 'XX',
        country: v.country || 'Unknown',
        city: v.city || '',
        lastSeenAt: new Date(v.lastSeenMs).toISOString(),
        idleSec: Math.max(0, Math.round((now - v.lastSeenMs) / 1000)),
        sessionSec: Math.max(0, Math.round((now - (v.firstSeenMs || v.lastSeenMs)) / 1000))
      });
    }

    users.sort(function (a, b) {
      if (a.idleSec !== b.idleSec) return a.idleSec - b.idleSec;
      if (a.userType !== b.userType) return a.userType === 'verified' ? -1 : 1;
      return b.sessionSec - a.sessionSec;
    });

    return {
      windowSec: Math.round(PRESENCE_WINDOW_MS / 1000),
      activeUsers: activeFiltered,
      activeUsersTotal: activeTotal,
      byPage: byPage,
      byCountry: Object.values(byCountry).sort(function (a, b) { return b.count - a.count; }).slice(0, 8),
      users: users.slice(0, 100)
    };
  }

  /* ------------------------------ Ingestion ------------------------------ */
  function maybePruneRaw() {
    if (!db) return;
    const now = Date.now();
    if (now - lastPruneMs < 6 * 3600 * 1000) return; // at most every 6h
    lastPruneMs = now;
    try {
      const cutoffMs = now - RAW_RETENTION_DAYS * 86400 * 1000;
      db.prepare('DELETE FROM traffic_events WHERE ts_ms < ?').run(cutoffMs);
      db.prepare('DELETE FROM page_views WHERE ts_ms < ?').run(cutoffMs);
      db.prepare('DELETE FROM feature_events WHERE ts_ms < ?').run(cutoffMs);
      db.prepare('DELETE FROM ai_usage WHERE ts_ms < ?').run(cutoffMs);
      db.prepare('DELETE FROM auth_events WHERE ts_ms < ?').run(cutoffMs);
    } catch (_e) { /* ignore */ }
  }

  function insertTrafficEvent(ev) {
    touchPresence({
      visitorHash: ev.visitorHash,
      ipHash: ev.ipHash,
      email: ev.email || '',
      page: ev.page || '',
      userType: ev.userType,
      countryCode: ev.countryCode,
      country: ev.country,
      city: ev.city
    });
    if (!db) return;
    try {
      db.prepare(`
        INSERT INTO traffic_events(
          ts_ms, day, hour, method, path, route_bucket, page, status, status_group,
          ms, visitor_hash, ip_hash, user_type, email, country_code, country, region, city
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        ev.tsMs, ev.day, ev.hour, ev.method, ev.path, ev.routeBucket, ev.page || '',
        ev.status, ev.statusGroup, ev.ms, ev.visitorHash, ev.ipHash,
        ev.userType || 'guest', ev.email || '',
        ev.countryCode || 'XX', ev.country || 'Unknown', ev.region || '', ev.city || ''
      );

      db.prepare(`
        INSERT INTO daily_stats(day, requests, pageviews, unique_visitors)
        VALUES (?, 1, 0, 0)
        ON CONFLICT(day) DO UPDATE SET requests = requests + 1
      `).run(ev.day);

      maybePruneRaw();
    } catch (_e) { /* ignore write errors */ }
  }

  function insertPageView(pv) {
    touchPresence({
      visitorHash: pv.visitorHash,
      ipHash: pv.ipHash,
      email: pv.email || '',
      page: pv.page,
      userType: pv.userType,
      countryCode: pv.countryCode,
      country: pv.country,
      city: pv.city
    });
    if (!db) return;
    try {
      db.prepare(`
        INSERT INTO page_views(
          ts_ms, day, hour, page, visitor_hash, ip_hash, user_type,
          country_code, country, region, city
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        pv.tsMs, pv.day, pv.hour, pv.page, pv.visitorHash, pv.ipHash,
        pv.userType || 'guest',
        pv.countryCode || 'XX', pv.country || 'Unknown', pv.region || '', pv.city || ''
      );

      db.prepare(`
        INSERT INTO daily_stats(day, requests, pageviews, unique_visitors)
        VALUES (?, 0, 1, 0)
        ON CONFLICT(day) DO UPDATE SET pageviews = pageviews + 1
      `).run(pv.day);
    } catch (_e) { /* ignore */ }
  }

  /* ------------------------------ Date Helpers --------------------------- */
  function isValidDay(s) {
    return /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
  }

  function parseDayUtc(dayStr) {
    const p = dayStr.split('-').map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  }

  function formatDayUtc(d) {
    return d.toISOString().slice(0, 10);
  }

  function diffDaysInclusive(fromDay, toDay) {
    const a = parseDayUtc(fromDay).getTime();
    const b = parseDayUtc(toDay).getTime();
    return Math.max(1, Math.round((b - a) / 86400000) + 1);
  }

  function buildWhere(filters, tableAlias) {
    const clauses = [];
    const params = [];
    const pfx = tableAlias ? (tableAlias + '.') : '';

    if (filters.from && isValidDay(filters.from)) {
      clauses.push(pfx + 'day >= ?');
      params.push(filters.from);
    }
    if (filters.to && isValidDay(filters.to)) {
      clauses.push(pfx + 'day <= ?');
      params.push(filters.to);
    }
    if (filters.country && filters.country !== 'all') {
      clauses.push(pfx + 'country_code = ?');
      params.push(filters.country);
    }
    if (filters.userType && filters.userType !== 'all') {
      clauses.push(pfx + 'user_type = ?');
      params.push(filters.userType);
    }
    if (filters.page && filters.page !== 'all') {
      clauses.push(pfx + 'page = ?');
      params.push(filters.page);
    }
    if (filters.route && filters.route !== 'all' && !filters.isPageViews) {
      clauses.push(pfx + 'route_bucket = ?');
      params.push(filters.route);
    }
    return {
      sql: clauses.length ? ('WHERE ' + clauses.join(' AND ')) : '',
      params: params
    };
  }

  /* ------------------------------ Queries -------------------------------- */
  function queryAnalytics(rawFilters) {
    const today = formatDayUtc(new Date());
    const f = {
      from: isValidDay(rawFilters && rawFilters.from) ? rawFilters.from : '',
      to: isValidDay(rawFilters && rawFilters.to) ? rawFilters.to : '',
      country: String((rawFilters && rawFilters.country) || 'all').trim(),
      page: String((rawFilters && rawFilters.page) || 'all').trim(),
      route: String((rawFilters && rawFilters.route) || 'all').trim(),
      userType: String((rawFilters && rawFilters.userType) || 'all').trim()
    };
    if (f.from && !f.to) f.to = f.from;
    if (f.to && !f.from) f.from = f.to;
    if (f.from && f.to && f.from > f.to) {
      const tmp = f.from; f.from = f.to; f.to = tmp;
    }

    const live = getLivePresence(f);
    if (!db) {
      return {
        ok: true,
        filters: f,
        granularity: 'day',
        series: [],
        visitors: { liveActive: live.activeUsers, liveActiveTotal: live.activeUsersTotal, pageviews: 0, uniqueVisitors: 0, allTimeUniqueVisitors: 0, allTimePageviews: 0 },
        traffic: { totalRequests: 0, byStatus: { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0 }, byRoute: {}, byPage: {} },
        geo: { countries: [], cities: [] },
        facets: { countries: [], routes: [], pages: ['index', 'java', 'bdd', 'uml', 'ro', 'reviews'] },
        live: live
      };
    }

    const teWhere = buildWhere(f, '');
    const pvWhere = buildWhere(Object.assign({}, f, { isPageViews: true }), '');

    // Determine granularity: 1 day -> hour, 2..62 days -> day, >62 or all-time -> day/month
    let spanDays = 0;
    if (f.from && f.to) {
      spanDays = diffDaysInclusive(f.from, f.to);
    } else {
      const bounds = db.prepare('SELECT MIN(day) AS minD, MAX(day) AS maxD FROM traffic_events').get();
      if (bounds && bounds.minD && bounds.maxD) {
        spanDays = diffDaysInclusive(bounds.minD, bounds.maxD);
      } else {
        spanDays = 7;
      }
    }
    const granularity = (f.from && f.to && spanDays === 1) ? 'hour' : (spanDays > 62 ? 'month' : 'day');

    const hasDimFilter = (f.country !== 'all') || (f.page !== 'all') || (f.route !== 'all') || (f.userType !== 'all');
    let legacyDayTotal = 0;
    let legacyOnlyDay = false;

    // Time-series buckets
    let series = [];
    if (granularity === 'hour') {
      const rows = db.prepare(`
        SELECT hour, COUNT(*) AS requests, COUNT(DISTINCT visitor_hash) AS visitors
        FROM traffic_events ${teWhere.sql}
        GROUP BY hour ORDER BY hour
      `).all(...teWhere.params);
      const map = new Map(rows.map(function (r) { return [r.hour, r]; }));

      const legacyHourMap = new Map();
      if (!hasDimFilter) {
        db.prepare('SELECT hour, requests FROM legacy_hourly WHERE day = ?').all(f.from).forEach(function (r) {
          legacyHourMap.set(r.hour, Number(r.requests) || 0);
        });
        const dsRow = db.prepare('SELECT requests FROM daily_stats WHERE day = ?').get(f.from);
        legacyDayTotal = dsRow ? (Number(dsRow.requests) || 0) : 0;
      }

      let hourSum = 0;
      for (let h = 0; h < 24; h++) {
        const hh = String(h).padStart(2, '0');
        const key = f.from + 'T' + hh + ':00';
        const hit = map.get(key);
        const rawReq = hit ? Number(hit.requests) : 0;
        const count = hasDimFilter ? rawReq : Math.max(rawReq, legacyHourMap.get(key) || 0);
        hourSum += count;
        series.push({
          key: key,
          label: hh + ':00',
          count: count,
          visitors: hit ? Number(hit.visitors) : 0
        });
      }

      // If we have a legacy daily total for this past day but no hourly breakdown (pruned >48h),
      // surface the daily total clearly instead of an empty flat zero chart.
      if (!hasDimFilter && hourSum === 0 && legacyDayTotal > 0) {
        legacyOnlyDay = true;
        series = [{
          key: f.from,
          label: f.from.slice(8, 10) + '/' + f.from.slice(5, 7) + ' (total jour)',
          count: legacyDayTotal,
          visitors: 0
        }];
      }
    } else if (granularity === 'day') {
      const rows = db.prepare(`
        SELECT day, COUNT(*) AS requests, COUNT(DISTINCT visitor_hash) AS visitors
        FROM traffic_events ${teWhere.sql}
        GROUP BY day ORDER BY day
      `).all(...teWhere.params);
      const map = new Map(rows.map(function (r) { return [r.day, r]; }));

      const legacyMap = new Map();
      if (!hasDimFilter) {
        const dClauses = [];
        const dParams = [];
        if (f.from) { dClauses.push('day >= ?'); dParams.push(f.from); }
        if (f.to) { dClauses.push('day <= ?'); dParams.push(f.to); }
        const dSql = dClauses.length ? ('WHERE ' + dClauses.join(' AND ')) : '';
        db.prepare(`SELECT day, requests FROM daily_stats ${dSql} ORDER BY day`).all(...dParams).forEach(function (r) {
          legacyMap.set(r.day, Number(r.requests) || 0);
        });
      }

      const startDay = f.from || (rows[0] && rows[0].day) || formatDayUtc(new Date(Date.now() - 6 * 86400000));
      const endDay = f.to || today;
      const daysCount = Math.min(62, diffDaysInclusive(startDay, endDay));
      const startDate = parseDayUtc(startDay);
      for (let i = 0; i < daysCount; i++) {
        const d = new Date(startDate.getTime() + i * 86400000);
        const key = formatDayUtc(d);
        const hit = map.get(key);
        const rawReq = hit ? Number(hit.requests) : 0;
        const count = hasDimFilter ? rawReq : Math.max(rawReq, legacyMap.get(key) || 0);
        series.push({
          key: key,
          label: key.slice(8, 10) + '/' + key.slice(5, 7),
          count: count,
          visitors: hit ? Number(hit.visitors) : 0
        });
      }
    } else {
      const rows = db.prepare(`
        SELECT substr(day, 1, 7) AS ym, COUNT(*) AS requests, COUNT(DISTINCT visitor_hash) AS visitors
        FROM traffic_events ${teWhere.sql}
        GROUP BY ym ORDER BY ym
      `).all(...teWhere.params);
      const map = new Map(rows.map(function (r) { return [r.ym, r]; }));

      const legacyMonthMap = new Map();
      if (!hasDimFilter) {
        db.prepare('SELECT substr(day, 1, 7) AS ym, SUM(requests) AS c FROM daily_stats GROUP BY ym').all().forEach(function (r) {
          legacyMonthMap.set(r.ym, Number(r.c) || 0);
        });
      }

      const now = new Date();
      for (let i = 11; i >= 0; i--) {
        const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
        const ym = d.toISOString().slice(0, 7);
        const hit = map.get(ym);
        const rawReq = hit ? Number(hit.requests) : 0;
        series.push({
          key: ym,
          label: ym.slice(5, 7) + '/' + ym.slice(2, 4),
          count: hasDimFilter ? rawReq : Math.max(rawReq, legacyMonthMap.get(ym) || 0),
          visitors: hit ? Number(hit.visitors) : 0
        });
      }
    }

    const seriesSum = series.reduce(function (acc, pt) { return acc + (Number(pt.count) || 0); }, 0);

    // Aggregates
    const totals = db.prepare(`
      SELECT
        COUNT(*) AS totalRequests,
        COUNT(DISTINCT visitor_hash) AS uniqueVisitors
      FROM traffic_events ${teWhere.sql}
    `).get(...teWhere.params) || { totalRequests: 0, uniqueVisitors: 0 };

    const effectiveTotalRequests = hasDimFilter
      ? (Number(totals.totalRequests) || 0)
      : Math.max(Number(totals.totalRequests) || 0, seriesSum, legacyDayTotal);

    const pvTotals = db.prepare(`
      SELECT
        COUNT(*) AS pageviews,
        COUNT(DISTINCT visitor_hash) AS pvVisitors
      FROM page_views ${pvWhere.sql}
    `).get(...pvWhere.params) || { pageviews: 0, pvVisitors: 0 };

    const allTimeTe = db.prepare('SELECT COUNT(DISTINCT visitor_hash) AS u FROM traffic_events').get() || { u: 0 };
    const allTimePv = db.prepare('SELECT COUNT(*) AS p, COUNT(DISTINCT visitor_hash) AS u FROM page_views').get() || { p: 0, u: 0 };

    // Status split
    const byStatus = { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0 };
    db.prepare(`SELECT status_group, COUNT(*) AS c FROM traffic_events ${teWhere.sql} GROUP BY status_group`).all(...teWhere.params).forEach(function (r) {
      if (byStatus[r.status_group] !== undefined) byStatus[r.status_group] = Number(r.c) || 0;
    });

    // Routes
    const byRoute = {};
    db.prepare(`SELECT route_bucket, COUNT(*) AS c FROM traffic_events ${teWhere.sql} GROUP BY route_bucket ORDER BY c DESC LIMIT 12`).all(...teWhere.params).forEach(function (r) {
      byRoute[r.route_bucket] = Number(r.c) || 0;
    });

    // Pages
    const byPage = { index: 0, java: 0, bdd: 0, uml: 0, ro: 0, reviews: 0 };
    db.prepare(`SELECT page, COUNT(*) AS c FROM page_views ${pvWhere.sql} GROUP BY page`).all(...pvWhere.params).forEach(function (r) {
      if (r.page) byPage[r.page] = Number(r.c) || 0;
    });

    // Geo breakdown (countries & cities)
    const countries = db.prepare(`
      SELECT
        country_code AS countryCode,
        MAX(country) AS country,
        COUNT(*) AS requests,
        COUNT(DISTINCT visitor_hash) AS visitors
      FROM traffic_events ${teWhere.sql}
      GROUP BY country_code
      ORDER BY visitors DESC, requests DESC
      LIMIT 15
    `).all(...teWhere.params).map(function (r) {
      return {
        countryCode: r.countryCode || 'XX',
        country: r.country || 'Unknown',
        requests: Number(r.requests) || 0,
        visitors: Number(r.visitors) || 0
      };
    });

    const cities = db.prepare(`
      SELECT
        country_code AS countryCode,
        MAX(country) AS country,
        CASE WHEN city != '' THEN city ELSE 'Unknown' END AS city,
        MAX(region) AS region,
        COUNT(*) AS requests,
        COUNT(DISTINCT visitor_hash) AS visitors
      FROM traffic_events ${teWhere.sql}
      GROUP BY country_code, city
      ORDER BY visitors DESC, requests DESC
      LIMIT 15
    `).all(...teWhere.params).map(function (r) {
      return {
        countryCode: r.countryCode || 'XX',
        country: r.country || 'Unknown',
        region: r.region || '',
        city: r.city || 'Unknown',
        requests: Number(r.requests) || 0,
        visitors: Number(r.visitors) || 0
      };
    });

    // Facets (available countries & routes across dataset for filter dropdowns)
    const facetCountries = db.prepare(`
      SELECT country_code AS countryCode, MAX(country) AS country, COUNT(*) AS c
      FROM traffic_events
      GROUP BY country_code
      ORDER BY c DESC
      LIMIT 40
    `).all().map(function (r) {
      return { countryCode: r.countryCode, country: r.country || r.countryCode };
    });

    const facetRoutes = db.prepare(`
      SELECT DISTINCT route_bucket FROM traffic_events ORDER BY route_bucket
    `).all().map(function (r) { return r.route_bucket; });

    return {
      ok: true,
      filters: f,
      granularity: legacyOnlyDay ? 'day' : granularity,
      legacyOnlyDay: legacyOnlyDay,
      series: series,
      visitors: {
        liveActive: live.activeUsers,
        liveActiveTotal: live.activeUsersTotal,
        pageviews: Number(pvTotals.pageviews) || 0,
        uniqueVisitors: Math.max(Number(totals.uniqueVisitors) || 0, Number(pvTotals.pvVisitors) || 0),
        allTimeUniqueVisitors: Math.max(Number(allTimeTe.u) || 0, Number(allTimePv.u) || 0),
        allTimePageviews: Number(allTimePv.p) || 0
      },
      traffic: {
        totalRequests: effectiveTotalRequests,
        byStatus: byStatus,
        byRoute: byRoute,
        byPage: byPage
      },
      geo: {
        countries: countries,
        cities: cities
      },
      facets: {
        countries: facetCountries,
        routes: facetRoutes,
        pages: ['index', 'java', 'bdd', 'uml', 'ro', 'reviews']
      },
      live: live
    };
  }

  function queryTrafficEvents(rawFilters, limit) {
    if (!db) return [];
    const maxRows = Math.min(500, Math.max(10, Number(limit) || 250));
    const f = {
      from: isValidDay(rawFilters && rawFilters.from) ? rawFilters.from : '',
      to: isValidDay(rawFilters && rawFilters.to) ? rawFilters.to : '',
      country: String((rawFilters && rawFilters.country) || 'all').trim(),
      page: String((rawFilters && rawFilters.page) || 'all').trim(),
      route: String((rawFilters && rawFilters.route) || 'all').trim(),
      userType: String((rawFilters && rawFilters.userType) || 'all').trim()
    };
    const w = buildWhere(f, '');
    const whereAndApi = w.sql
      ? (w.sql + " AND (path LIKE '/api/%' OR route_bucket = 'pages')")
      : "WHERE (path LIKE '/api/%' OR route_bucket = 'pages')";

    return db.prepare(`
      SELECT ts_ms, method, path, route_bucket, page, status, ms, ip_hash, user_type, email, country_code, country, city
      FROM traffic_events
      ${whereAndApi}
      ORDER BY ts_ms DESC
      LIMIT ?
    `).all(...w.params, maxRows).map(function (r) {
      return {
        ts: new Date(Number(r.ts_ms)).toISOString(),
        method: r.method,
        path: r.path,
        routeBucket: r.route_bucket,
        page: r.page,
        status: Number(r.status),
        ms: Number(r.ms),
        ipHash: r.ip_hash,
        userType: r.user_type,
        email: r.email || '',
        countryCode: r.country_code || 'XX',
        country: r.country || 'Unknown',
        city: r.city || ''
      };
    });
  }

  /* -------------------- Feature, AI, Security & Audit -------------------- */
  function insertFeatureEvents(rows) {
    if (!db || !Array.isArray(rows) || !rows.length) return 0;
    let inserted = 0;
    try {
      const stmt = db.prepare(`
        INSERT INTO feature_events(
          ts_ms, day, page, feature, action, ok, ms, meta,
          visitor_hash, ip_hash, user_type, country_code
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      db.exec('BEGIN');
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        if (!r || !r.feature) continue;
        stmt.run(
          Number(r.tsMs) || Date.now(),
          String(r.day || new Date().toISOString().slice(0, 10)),
          String(r.page || '').slice(0, 24),
          String(r.feature).slice(0, 64),
          String(r.action || 'use').slice(0, 64),
          r.ok === false ? 0 : 1,
          Math.max(0, Math.min(600000, Math.round(Number(r.ms) || 0))),
          String(r.meta || '').slice(0, 180),
          String(r.visitorHash || '').slice(0, 32),
          String(r.ipHash || '').slice(0, 32),
          String(r.userType || 'guest').slice(0, 16),
          String(r.countryCode || 'XX').slice(0, 8)
        );
        inserted++;
      }
      db.exec('COMMIT');
    } catch (_e) {
      try { db.exec('ROLLBACK'); } catch (_e2) { /* ignore */ }
    }
    return inserted;
  }

  function insertAiUsage(r) {
    if (!db || !r) return;
    try {
      const tsMs = Number(r.tsMs) || Date.now();
      const day = String(r.day || new Date(tsMs).toISOString().slice(0, 10));
      db.prepare(`
        INSERT INTO ai_usage(
          ts_ms, day, source, subject, tier, model, byok, ok, status,
          retries, repaired, prompt_tokens, completion_tokens, ms, visitor_hash, ip_hash
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        tsMs, day,
        String(r.source || 'student').slice(0, 16),
        String(r.subject || 'java').slice(0, 32),
        String(r.tier || 'simple').slice(0, 24),
        String(r.model || '').slice(0, 96),
        r.byok ? 1 : 0,
        r.ok === false ? 0 : 1,
        Number(r.status) || 200,
        Math.max(0, Math.round(Number(r.retries) || 0)),
        r.repaired ? 1 : 0,
        Math.max(0, Math.round(Number(r.promptTokens) || 0)),
        Math.max(0, Math.round(Number(r.completionTokens) || 0)),
        Math.max(0, Math.round(Number(r.ms) || 0)),
        String(r.visitorHash || '').slice(0, 32),
        String(r.ipHash || '').slice(0, 32)
      );
    } catch (_e) { /* ignore */ }
  }

  function insertAuthEvent(r) {
    if (!db || !r || !r.event) return;
    try {
      const tsMs = Number(r.tsMs) || Date.now();
      const day = String(r.day || new Date(tsMs).toISOString().slice(0, 10));
      db.prepare(`
        INSERT INTO auth_events(ts_ms, day, event, email, ok, status, reason, ip_hash, country_code)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        tsMs, day,
        String(r.event).slice(0, 32),
        String(r.email || '').slice(0, 120),
        r.ok === false ? 0 : 1,
        Number(r.status) || 200,
        String(r.reason || '').slice(0, 180),
        String(r.ipHash || '').slice(0, 32),
        String(r.countryCode || 'XX').slice(0, 8)
      );
    } catch (_e) { /* ignore */ }
  }

  function insertAuditLog(entry) {
    if (!db || !entry || !entry.action) return null;
    try {
      const tsMs = Number(entry.tsMs) || Date.now();
      const ts = new Date(tsMs).toISOString();
      const info = db.prepare(`
        INSERT INTO admin_audit_log(ts_ms, ts, action, target, source, reason, before_json, after_json, ip_hash)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        tsMs, ts,
        String(entry.action).slice(0, 64),
        String(entry.target || '').slice(0, 160),
        String(entry.source || 'ui').slice(0, 16),
        String(entry.reason || '').slice(0, 240),
        entry.before !== undefined ? JSON.stringify(entry.before).slice(0, 1000) : '',
        entry.after !== undefined ? JSON.stringify(entry.after).slice(0, 1000) : '',
        String(entry.ipHash || '').slice(0, 32)
      );
      return Number(info && info.lastInsertRowid) || null;
    } catch (_e) { return null; }
  }

  function buildDayRangeClause(rawFilters) {
    const conds = [];
    const params = [];
    const from = isValidDay(rawFilters && rawFilters.from) ? rawFilters.from : '';
    const to = isValidDay(rawFilters && rawFilters.to) ? rawFilters.to : '';
    if (from) { conds.push('day >= ?'); params.push(from); }
    if (to) { conds.push('day <= ?'); params.push(to); }
    return { conds: conds, params: params, from: from, to: to };
  }

  function queryFeatureTelemetry(rawFilters) {
    if (!db) return { totalEvents: 0, failures: 0, features: [], byPage: [], topics: [], zeroHitSearches: [], daily: [] };
    const r = buildDayRangeClause(rawFilters);
    const page = String((rawFilters && rawFilters.page) || 'all').trim();
    const featureFilter = String((rawFilters && rawFilters.feature) || 'all').trim();
    if (page && page !== 'all') { r.conds.push('page = ?'); r.params.push(page); }
    if (featureFilter && featureFilter !== 'all') { r.conds.push('feature = ?'); r.params.push(featureFilter); }
    const where = r.conds.length ? ('WHERE ' + r.conds.join(' AND ')) : '';

    const totals = db.prepare(`
      SELECT COUNT(*) AS total,
             SUM(CASE WHEN ok = 0 THEN 1 ELSE 0 END) AS failures,
             COUNT(DISTINCT CASE WHEN visitor_hash != '' THEN visitor_hash ELSE ip_hash END) AS unique_users
      FROM feature_events ${where}
    `).get(...r.params) || { total: 0, failures: 0, unique_users: 0 };

    const features = db.prepare(`
      SELECT feature, page,
             COUNT(*) AS count,
             COUNT(DISTINCT CASE WHEN visitor_hash != '' THEN visitor_hash ELSE ip_hash END) AS users,
             SUM(CASE WHEN ok = 0 THEN 1 ELSE 0 END) AS failures,
             ROUND(AVG(CASE WHEN ms > 0 THEN ms END)) AS avg_ms,
             MAX(ts_ms) AS last_ts
      FROM feature_events ${where}
      GROUP BY feature, page
      ORDER BY count DESC
      LIMIT 60
    `).all(...r.params).map(function (row) {
      const cnt = Number(row.count) || 0;
      const fail = Number(row.failures) || 0;
      return {
        feature: row.feature,
        page: row.page || 'other',
        count: cnt,
        users: Number(row.users) || 0,
        failures: fail,
        failureRate: cnt ? Number(((fail / cnt) * 100).toFixed(1)) : 0,
        avgMs: Number(row.avg_ms) || 0,
        lastSeen: row.last_ts ? new Date(Number(row.last_ts)).toISOString() : null
      };
    });

    const byPage = db.prepare(`
      SELECT page, COUNT(*) AS count, SUM(CASE WHEN ok = 0 THEN 1 ELSE 0 END) AS failures
      FROM feature_events ${where}
      GROUP BY page
      ORDER BY count DESC
    `).all(...r.params).map(function (row) {
      return { page: row.page || 'other', count: Number(row.count) || 0, failures: Number(row.failures) || 0 };
    });

    const topics = db.prepare(`
      SELECT meta AS topic, page,
             SUM(CASE WHEN action = 'view' THEN 1 ELSE 0 END) AS views,
             SUM(CASE WHEN action = 'complete' THEN 1 ELSE 0 END) AS completions
      FROM feature_events
      ${where ? (where + " AND feature = 'course.topic'") : "WHERE feature = 'course.topic'"}
      GROUP BY meta, page
      ORDER BY views DESC, completions DESC
      LIMIT 25
    `).all(...r.params).map(function (row) {
      const views = Number(row.views) || 0;
      const comp = Number(row.completions) || 0;
      return {
        topic: row.topic || '(unknown)',
        page: row.page || '',
        views: views,
        completions: comp,
        completionRate: views ? Math.min(100, Math.round((comp / views) * 100)) : 0
      };
    });

    const zeroHitSearches = db.prepare(`
      SELECT meta AS query, page, COUNT(*) AS count
      FROM feature_events
      ${where ? (where + " AND feature = 'course.search' AND action = 'zero_hits'") : "WHERE feature = 'course.search' AND action = 'zero_hits'"}
      GROUP BY meta, page
      ORDER BY count DESC
      LIMIT 15
    `).all(...r.params).map(function (row) {
      return { query: row.query || '', page: row.page || '', count: Number(row.count) || 0 };
    });

    const daily = db.prepare(`
      SELECT day, COUNT(*) AS count, SUM(CASE WHEN ok = 0 THEN 1 ELSE 0 END) AS failures
      FROM feature_events ${where}
      GROUP BY day
      ORDER BY day ASC
      LIMIT 90
    `).all(...r.params).map(function (row) {
      return { day: row.day, count: Number(row.count) || 0, failures: Number(row.failures) || 0 };
    });

    return {
      totalEvents: Number(totals.total) || 0,
      failures: Number(totals.failures) || 0,
      uniqueUsers: Number(totals.unique_users) || 0,
      features: features,
      byPage: byPage,
      topics: topics,
      zeroHitSearches: zeroHitSearches,
      daily: daily
    };
  }

  function queryAiUsage(rawFilters) {
    if (!db) return { total: 0, failures: 0, byok: 0, serverKey: 0, retries: 0, repairs: 0, promptTokens: 0, completionTokens: 0, avgMs: 0, byTier: [], byModel: [], bySource: [], daily: [] };
    const r = buildDayRangeClause(rawFilters);
    const where = r.conds.length ? ('WHERE ' + r.conds.join(' AND ')) : '';

    const t = db.prepare(`
      SELECT COUNT(*) AS total,
             SUM(CASE WHEN ok = 0 THEN 1 ELSE 0 END) AS failures,
             SUM(CASE WHEN byok = 1 THEN 1 ELSE 0 END) AS byok,
             SUM(CASE WHEN byok = 0 THEN 1 ELSE 0 END) AS server_key,
             SUM(retries) AS retries,
             SUM(repaired) AS repairs,
             SUM(prompt_tokens) AS prompt_tokens,
             SUM(completion_tokens) AS completion_tokens,
             ROUND(AVG(CASE WHEN ms > 0 THEN ms END)) AS avg_ms
      FROM ai_usage ${where}
    `).get(...r.params) || {};

    const byTier = db.prepare(`
      SELECT tier, COUNT(*) AS count, SUM(CASE WHEN ok = 0 THEN 1 ELSE 0 END) AS failures, ROUND(AVG(ms)) AS avg_ms
      FROM ai_usage ${where}
      GROUP BY tier ORDER BY count DESC
    `).all(...r.params).map(function (row) {
      return { tier: row.tier || 'simple', count: Number(row.count) || 0, failures: Number(row.failures) || 0, avgMs: Number(row.avg_ms) || 0 };
    });

    const byModel = db.prepare(`
      SELECT model, COUNT(*) AS count, SUM(CASE WHEN ok = 0 THEN 1 ELSE 0 END) AS failures,
             SUM(prompt_tokens + completion_tokens) AS tokens, ROUND(AVG(ms)) AS avg_ms
      FROM ai_usage ${where}
      GROUP BY model ORDER BY count DESC LIMIT 12
    `).all(...r.params).map(function (row) {
      return { model: row.model || 'unknown', count: Number(row.count) || 0, failures: Number(row.failures) || 0, tokens: Number(row.tokens) || 0, avgMs: Number(row.avg_ms) || 0 };
    });

    const bySource = db.prepare(`
      SELECT source, subject, COUNT(*) AS count, SUM(CASE WHEN ok = 0 THEN 1 ELSE 0 END) AS failures
      FROM ai_usage ${where}
      GROUP BY source, subject ORDER BY count DESC
    `).all(...r.params).map(function (row) {
      return { source: row.source || 'student', subject: row.subject || 'java', count: Number(row.count) || 0, failures: Number(row.failures) || 0 };
    });

    const daily = db.prepare(`
      SELECT day, COUNT(*) AS count, SUM(CASE WHEN ok = 0 THEN 1 ELSE 0 END) AS failures,
             SUM(CASE WHEN byok = 0 THEN 1 ELSE 0 END) AS server_key,
             SUM(prompt_tokens + completion_tokens) AS tokens
      FROM ai_usage ${where}
      GROUP BY day ORDER BY day ASC LIMIT 90
    `).all(...r.params).map(function (row) {
      return { day: row.day, count: Number(row.count) || 0, failures: Number(row.failures) || 0, serverKey: Number(row.server_key) || 0, tokens: Number(row.tokens) || 0 };
    });

    const total = Number(t.total) || 0;
    const failures = Number(t.failures) || 0;
    return {
      total: total,
      failures: failures,
      failureRate: total ? Number(((failures / total) * 100).toFixed(1)) : 0,
      byok: Number(t.byok) || 0,
      serverKey: Number(t.server_key) || 0,
      retries: Number(t.retries) || 0,
      repairs: Number(t.repairs) || 0,
      promptTokens: Number(t.prompt_tokens) || 0,
      completionTokens: Number(t.completion_tokens) || 0,
      avgMs: Number(t.avg_ms) || 0,
      byTier: byTier,
      byModel: byModel,
      bySource: bySource,
      daily: daily
    };
  }

  function queryAuthSecurity(rawFilters) {
    if (!db) return { counts: {}, failedOtp: 0, rateLimited: 0, blockedHits: 0, suspiciousIps: [], recent: [] };
    const r = buildDayRangeClause(rawFilters);
    const where = r.conds.length ? ('WHERE ' + r.conds.join(' AND ')) : '';

    const byEvent = db.prepare(`
      SELECT event, COUNT(*) AS total, SUM(CASE WHEN ok = 0 THEN 1 ELSE 0 END) AS failed
      FROM auth_events ${where}
      GROUP BY event
    `).all(...r.params);

    const counts = {};
    let failedOtp = 0;
    let rateLimited = 0;
    let blockedHits = 0;
    byEvent.forEach(function (row) {
      counts[row.event] = { total: Number(row.total) || 0, failed: Number(row.failed) || 0 };
      if (row.event === 'otp_verify') failedOtp += Number(row.failed) || 0;
      if (row.event === 'rate_limit') rateLimited += Number(row.total) || 0;
      if (row.event === 'blocked') blockedHits += Number(row.total) || 0;
    });

    const suspiciousIps = db.prepare(`
      SELECT ip_hash, country_code, COUNT(*) AS hits, MAX(ts_ms) AS last_ts,
             GROUP_CONCAT(DISTINCT event) AS events
      FROM auth_events
      ${where ? (where + ' AND ok = 0') : 'WHERE ok = 0'}
      GROUP BY ip_hash
      HAVING hits >= 3
      ORDER BY hits DESC
      LIMIT 20
    `).all(...r.params).map(function (row) {
      return {
        ipHash: row.ip_hash,
        countryCode: row.country_code || 'XX',
        hits: Number(row.hits) || 0,
        events: String(row.events || '').split(',').filter(Boolean),
        lastSeen: row.last_ts ? new Date(Number(row.last_ts)).toISOString() : null
      };
    });

    const recent = db.prepare(`
      SELECT ts_ms, event, email, ok, status, reason, ip_hash, country_code
      FROM auth_events ${where}
      ORDER BY ts_ms DESC
      LIMIT 80
    `).all(...r.params).map(function (row) {
      return {
        ts: new Date(Number(row.ts_ms)).toISOString(),
        event: row.event,
        email: row.email || '',
        ok: Number(row.ok) === 1,
        status: Number(row.status) || 200,
        reason: row.reason || '',
        ipHash: row.ip_hash || '',
        countryCode: row.country_code || 'XX'
      };
    });

    return {
      counts: counts,
      failedOtp: failedOtp,
      rateLimited: rateLimited,
      blockedHits: blockedHits,
      suspiciousIps: suspiciousIps,
      recent: recent
    };
  }

  function queryAuditLog(opts) {
    if (!db) return [];
    const o = opts || {};
    const conds = [];
    const params = [];
    if (o.action && o.action !== 'all') { conds.push('action = ?'); params.push(String(o.action)); }
    if (o.source && o.source !== 'all') { conds.push('source = ?'); params.push(String(o.source)); }
    if (o.q) {
      const like = '%' + String(o.q).trim().toLowerCase() + '%';
      conds.push('(LOWER(action) LIKE ? OR LOWER(target) LIKE ? OR LOWER(reason) LIKE ?)');
      params.push(like, like, like);
    }
    const where = conds.length ? ('WHERE ' + conds.join(' AND ')) : '';
    const limit = Math.min(300, Math.max(10, Number(o.limit) || 100));
    return db.prepare(`
      SELECT id, ts, action, target, source, reason, before_json, after_json, ip_hash
      FROM admin_audit_log ${where}
      ORDER BY ts_ms DESC
      LIMIT ?
    `).all(...params, limit).map(function (row) {
      let before = null;
      let after = null;
      try { if (row.before_json) before = JSON.parse(row.before_json); } catch (_e) { before = row.before_json; }
      try { if (row.after_json) after = JSON.parse(row.after_json); } catch (_e) { after = row.after_json; }
      return {
        id: Number(row.id),
        ts: row.ts,
        action: row.action,
        target: row.target,
        source: row.source || 'ui',
        reason: row.reason || '',
        before: before,
        after: after,
        ipHash: row.ip_hash || ''
      };
    });
  }

  function percentile(sorted, p) {
    if (!sorted.length) return 0;
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
    return sorted[idx];
  }

  function queryServiceHealth(windowHours) {
    if (!db) return [];
    const hours = Math.min(168, Math.max(1, Number(windowHours) || 24));
    const cutoff = Date.now() - hours * 3600 * 1000;
    const rows = db.prepare(`
      SELECT route_bucket, status_group, ms
      FROM traffic_events
      WHERE ts_ms >= ? AND route_bucket NOT IN ('assets', 'static', '/api/admin')
      ORDER BY route_bucket ASC, ms ASC
    `).all(cutoff);

    const groups = new Map();
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      let g = groups.get(r.route_bucket);
      if (!g) {
        g = { route: r.route_bucket, total: 0, ok2xx: 0, err4xx: 0, err5xx: 0, latencies: [] };
        groups.set(r.route_bucket, g);
      }
      g.total++;
      if (r.status_group === '2xx' || r.status_group === '3xx') g.ok2xx++;
      else if (r.status_group === '4xx') g.err4xx++;
      else if (r.status_group === '5xx') g.err5xx++;
      g.latencies.push(Number(r.ms) || 0);
    }

    return Array.from(groups.values()).map(function (g) {
      const sum = g.latencies.reduce(function (a, b) { return a + b; }, 0);
      return {
        route: g.route,
        requests: g.total,
        ok2xx: g.ok2xx,
        err4xx: g.err4xx,
        err5xx: g.err5xx,
        errorRate5xx: g.total ? Number(((g.err5xx / g.total) * 100).toFixed(2)) : 0,
        errorRateAll: g.total ? Number((((g.err4xx + g.err5xx) / g.total) * 100).toFixed(2)) : 0,
        avgMs: g.total ? Math.round(sum / g.total) : 0,
        p50Ms: percentile(g.latencies, 50),
        p95Ms: percentile(g.latencies, 95),
        p99Ms: percentile(g.latencies, 99)
      };
    }).sort(function (a, b) { return b.requests - a.requests; });
  }

  function queryUserActivity(email, ipHash, limit) {
    if (!db) return { traffic: [], auth: [] };
    const maxRows = Math.min(200, Math.max(10, Number(limit) || 60));
    const em = String(email || '').trim().toLowerCase();
    const iph = String(ipHash || '').trim().toLowerCase();
    if (!em && !iph) return { traffic: [], auth: [] };

    const conds = [];
    const params = [];
    if (em) { conds.push('LOWER(email) = ?'); params.push(em); }
    if (iph) { conds.push('ip_hash = ?'); params.push(iph); }
    const where = 'WHERE ' + conds.join(' OR ');

    const traffic = db.prepare(`
      SELECT ts_ms, method, path, route_bucket, page, status, ms, ip_hash, country_code, city
      FROM traffic_events ${where}
      ORDER BY ts_ms DESC
      LIMIT ?
    `).all(...params, maxRows).map(function (r) {
      return {
        ts: new Date(Number(r.ts_ms)).toISOString(),
        method: r.method,
        path: r.path,
        routeBucket: r.route_bucket,
        page: r.page,
        status: Number(r.status),
        ms: Number(r.ms),
        ipHash: r.ip_hash,
        countryCode: r.country_code || 'XX',
        city: r.city || ''
      };
    });

    const auth = db.prepare(`
      SELECT ts_ms, event, email, ok, status, reason, ip_hash, country_code
      FROM auth_events ${where}
      ORDER BY ts_ms DESC
      LIMIT 40
    `).all(...params).map(function (r) {
      return {
        ts: new Date(Number(r.ts_ms)).toISOString(),
        event: r.event,
        email: r.email || '',
        ok: Number(r.ok) === 1,
        status: Number(r.status) || 200,
        reason: r.reason || '',
        ipHash: r.ip_hash || '',
        countryCode: r.country_code || 'XX'
      };
    });

    return { traffic: traffic, auth: auth };
  }

  /* ------------------------------ User / IP Tags ------------------------- */
  // Agrège les passages par email et les relations entre comptes partageant une IP.
  // Utilisé par la console admin pour afficher les tags « revenu » / « IP partagée ».
  let tagStatsCache = { at: 0, data: null };
  function queryUserTagStats() {
    const now = Date.now();
    if (tagStatsCache.data && (now - tagStatsCache.at) < 15000) return tagStatsCache.data;
    const out = { emails: {}, ips: {} };
    if (db) {
      try {
        const emails = new Map();
        const getEmail = function (raw) {
          const em = String(raw || '').trim().toLowerCase();
          if (!em || em.indexOf('@') === -1) return null;
          let e = emails.get(em);
          if (!e) {
            e = { email: em, logins: 0, days: 0, ipCount: 0, requests: 0, lastTs: 0, ips: [] };
            emails.set(em, e);
          }
          return e;
        };

        db.prepare(`
          SELECT LOWER(email) AS email,
                 COUNT(DISTINCT day) AS days,
                 COUNT(DISTINCT ip_hash) AS ip_count,
                 COUNT(*) AS requests,
                 MAX(ts_ms) AS last_ts
          FROM traffic_events
          WHERE email LIKE '%@%'
          GROUP BY LOWER(email)
        `).all().forEach(function (row) {
          const e = getEmail(row.email);
          if (!e) return;
          e.days = Math.max(e.days, Number(row.days) || 0);
          e.ipCount = Math.max(e.ipCount, Number(row.ip_count) || 0);
          e.requests += Number(row.requests) || 0;
          e.lastTs = Math.max(e.lastTs, Number(row.last_ts) || 0);
        });

        db.prepare(`
          SELECT LOWER(email) AS email,
                 SUM(CASE WHEN event = 'otp_verify' AND ok = 1 THEN 1 ELSE 0 END) AS logins,
                 COUNT(DISTINCT day) AS days,
                 COUNT(DISTINCT ip_hash) AS ip_count,
                 MAX(ts_ms) AS last_ts
          FROM auth_events
          WHERE email LIKE '%@%'
          GROUP BY LOWER(email)
        `).all().forEach(function (row) {
          const e = getEmail(row.email);
          if (!e) return;
          e.logins = Math.max(e.logins, Number(row.logins) || 0);
          e.days = Math.max(e.days, Number(row.days) || 0);
          e.ipCount = Math.max(e.ipCount, Number(row.ip_count) || 0);
          e.lastTs = Math.max(e.lastTs, Number(row.last_ts) || 0);
        });

        // Adresses IP distinctes par email (union trafic authentifié + événements OTP).
        const emailIps = new Map();
        db.prepare(`
          SELECT DISTINCT LOWER(email) AS email, ip_hash
          FROM traffic_events
          WHERE email LIKE '%@%' AND ip_hash != ''
          UNION
          SELECT DISTINCT LOWER(email) AS email, ip_hash
          FROM auth_events
          WHERE email LIKE '%@%' AND ip_hash != ''
        `).all().forEach(function (row) {
          const em = String(row.email || '').trim().toLowerCase();
          const iph = String(row.ip_hash || '').trim().toLowerCase();
          if (!em || !iph) return;
          let set = emailIps.get(em);
          if (!set) {
            set = new Set();
            emailIps.set(em, set);
          }
          set.add(iph);
        });
        const ensureEmail = function (em) {
          let e = emails.get(em);
          if (!e) {
            e = { email: em, logins: 0, days: 0, ipCount: 0, requests: 0, lastTs: 0, ips: [] };
            emails.set(em, e);
          }
          return e;
        };
        emailIps.forEach(function (set, em) {
          const e = ensureEmail(em);
          e.ipCount = Math.max(e.ipCount, set.size);
          e.ips = Array.from(set).slice(0, 12);
        });

        // Comptes distincts associés à une même IP (trafic authentifié + événements OTP).
        const ipAccounts = new Map();
        const addIpAccount = function (ip, email) {
          const iph = String(ip || '').trim().toLowerCase();
          const em = String(email || '').trim().toLowerCase();
          if (!iph || em.indexOf('@') === -1) return;
          let set = ipAccounts.get(iph);
          if (!set) {
            set = new Set();
            ipAccounts.set(iph, set);
          }
          set.add(em);
        };
        db.prepare(`
          SELECT DISTINCT ip_hash, LOWER(email) AS email
          FROM traffic_events
          WHERE ip_hash != '' AND email LIKE '%@%'
          UNION
          SELECT DISTINCT ip_hash, LOWER(email) AS email
          FROM auth_events
          WHERE ip_hash != '' AND email LIKE '%@%'
        `).all().forEach(function (row) {
          addIpAccount(row.ip_hash, row.email);
        });

        const ips = new Map();
        const getIp = function (raw) {
          const iph = String(raw || '').trim().toLowerCase();
          if (!iph) return null;
          let info = ips.get(iph);
          if (!info) {
            info = { ipHash: iph, accounts: 0, emails: [], days: 0, passages: 0, requests: 0, logins: 0, lastTs: 0 };
            ips.set(iph, info);
          }
          return info;
        };

        db.prepare(`
          SELECT ip_hash,
                 COUNT(*) AS requests,
                 COUNT(DISTINCT day) AS days,
                 COUNT(DISTINCT day || '|' || visitor_hash) AS passages,
                 MAX(ts_ms) AS last_ts
          FROM traffic_events
          WHERE ip_hash != ''
          GROUP BY ip_hash
        `).all().forEach(function (row) {
          const info = getIp(row.ip_hash);
          if (!info) return;
          info.requests += Number(row.requests) || 0;
          info.days = Math.max(info.days, Number(row.days) || 0);
          info.passages = Math.max(info.passages, Number(row.passages) || 0);
          info.lastTs = Math.max(info.lastTs, Number(row.last_ts) || 0);
        });

        db.prepare(`
          SELECT ip_hash,
                 COUNT(*) AS logins,
                 COUNT(DISTINCT day) AS days,
                 MAX(ts_ms) AS last_ts
          FROM auth_events
          WHERE ip_hash != ''
          GROUP BY ip_hash
        `).all().forEach(function (row) {
          const info = getIp(row.ip_hash);
          if (!info) return;
          info.logins += Number(row.logins) || 0;
          info.days = Math.max(info.days, Number(row.days) || 0);
          info.lastTs = Math.max(info.lastTs, Number(row.last_ts) || 0);
        });

        ipAccounts.forEach(function (set, iph) {
          const info = getIp(iph);
          if (!info) return;
          info.accounts = set.size;
          info.emails = Array.from(set).slice(0, 8);
        });

        emails.forEach(function (e, key) { out.emails[key] = e; });
        ips.forEach(function (info, key) { out.ips[key] = info; });
      } catch (_e) { /* base indisponible ou schéma incomplet */ }
    }
    tagStatsCache = { at: now, data: out };
    return out;
  }

  function countTodayServerAiCalls() {
    if (!db) return 0;
    try {
      const today = new Date().toISOString().slice(0, 10);
      const row = db.prepare("SELECT COUNT(*) AS c FROM ai_usage WHERE day = ? AND source = 'student' AND byok = 0").get(today);
      return Number(row && row.c) || 0;
    } catch (_e) { return 0; }
  }

  function exportDailyStats() {
    if (!db) return [];
    try {
      return db.prepare('SELECT day, requests, pageviews FROM daily_stats ORDER BY day DESC LIMIT 400').all();
    } catch (_e) { return []; }
  }

  function runMaintenance(action) {
    if (!db) return { ok: false, error: 'SQLite indisponible' };
    try {
      if (action === 'checkpoint_wal') {
        db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
        return { ok: true, action: action, dbSizeKb: getDbSizeKb() };
      }
      if (action === 'prune_raw') {
        lastPruneMs = 0;
        maybePruneRaw();
        db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
        return { ok: true, action: action, dbSizeKb: getDbSizeKb() };
      }
      return { ok: false, error: 'Action maintenance SQLite inconnue.' };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : String(err) };
    }
  }

  function getDbSizeKb() {
    try { return Number((fs.statSync(dbPath).size / 1024).toFixed(1)); } catch (_e) { return 0; }
  }

  function close() {
    try { if (db) db.close(); } catch (_e) { /* ignore */ }
  }

  return {
    available: Boolean(db),
    getGeoCache: getGeoCache,
    saveGeoCacheAndBackfill: saveGeoCacheAndBackfill,
    touchPresence: touchPresence,
    getLivePresence: getLivePresence,
    insertTrafficEvent: insertTrafficEvent,
    insertPageView: insertPageView,
    insertFeatureEvents: insertFeatureEvents,
    insertAiUsage: insertAiUsage,
    insertAuthEvent: insertAuthEvent,
    insertAuditLog: insertAuditLog,
    queryAnalytics: queryAnalytics,
    queryTrafficEvents: queryTrafficEvents,
    queryFeatureTelemetry: queryFeatureTelemetry,
    queryAiUsage: queryAiUsage,
    queryAuthSecurity: queryAuthSecurity,
    queryAuditLog: queryAuditLog,
    queryServiceHealth: queryServiceHealth,
    queryUserActivity: queryUserActivity,
    queryUserTagStats: queryUserTagStats,
    countTodayServerAiCalls: countTodayServerAiCalls,
    exportDailyStats: exportDailyStats,
    runMaintenance: runMaintenance,
    getDbSizeKb: getDbSizeKb,
    close: close
  };
}

module.exports = {
  createAnalyticsDb,
  PRESENCE_WINDOW_MS
};
