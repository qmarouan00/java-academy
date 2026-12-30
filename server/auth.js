/* ==========================================================================
   Java Academy — Authentification Email OTP via Supabase Auth (zéro dépendance)
   - Routes publiques :
       POST /api/auth/request-otp  { email }
       POST /api/auth/verify-otp   { email, token }
       POST /api/auth/refresh      { refresh_token }
       GET  /api/auth/me           (Authorization: Bearer <access_token>)
   - Protection serveur :
       Activée uniquement si REQUIRE_AUTH=1 et SUPABASE_URL + SUPABASE_KEY
       sont configurés (ex. sur Railway). En local, tout reste ouvert.
   ========================================================================== */
'use strict';

const { sendJson, readBody } = require('./http');
const { getClientIp, isRateLimitEnforced, consume } = require('./rate-limit');
const { isBlocked, isTokenRevoked, trackUser, recordAuthEvent } = require('./admin-store');

const MAX_BODY = 16 * 1024;
const TOKEN_CACHE_TTL_MS = 5 * 60 * 1000;
const tokenCache = new Map(); // access_token -> { user, expiresAt }

function getSupabaseBase() {
  const raw = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  return raw.replace(/\/rest\/v1$/i, '');
}

function getSupabaseKey() {
  return String(
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();
}

function isAuthConfigured() {
  return Boolean(getSupabaseBase() && getSupabaseKey());
}

function isAuthRequired() {
  return process.env.REQUIRE_AUTH === '1' && isAuthConfigured();
}

function extractToken(req) {
  const auth = String((req && req.headers && req.headers.authorization) || '').trim();
  if (/^Bearer\s+/i.test(auth)) return auth.replace(/^Bearer\s+/i, '').trim();
  try {
    const url = new URL((req && req.url) || '/', 'http://localhost');
    const q = url.searchParams.get('token');
    if (q) return q.trim();
  } catch (_e) { /* ignore */ }
  return '';
}

function getJwtIssuedAtMs(token) {
  try {
    const parts = String(token || '').split('.');
    if (parts.length < 2) return 0;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return payload && payload.iat ? Number(payload.iat) * 1000 : 0;
  } catch (_e) {
    return 0;
  }
}

function purgeUserTokens(email) {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return;
  for (const entry of tokenCache.entries()) {
    if (entry[1] && entry[1].user && String(entry[1].user.email || '').toLowerCase() === clean) {
      tokenCache.delete(entry[0]);
    }
  }
}

async function verifyAccessToken(token) {
  if (!token || !isAuthConfigured()) return null;
  const iatMs = getJwtIssuedAtMs(token);
  const cached = tokenCache.get(token);
  const now = Date.now();
  if (cached && cached.expiresAt > now) {
    if (isTokenRevoked(cached.user.email, iatMs)) {
      tokenCache.delete(token);
      return null;
    }
    return cached.user;
  }

  try {
    const res = await fetch(getSupabaseBase() + '/auth/v1/user', {
      method: 'GET',
      headers: {
        apikey: getSupabaseKey(),
        Authorization: 'Bearer ' + token
      }
    });
    if (!res.ok) {
      tokenCache.delete(token);
      return null;
    }
    const data = await res.json().catch(function () { return null; });
    if (!data || !data.id) return null;
    const user = { id: String(data.id), email: String(data.email || '') };
    if (isTokenRevoked(user.email, iatMs)) {
      tokenCache.delete(token);
      return null;
    }
    tokenCache.set(token, { user: user, expiresAt: now + TOKEN_CACHE_TTL_MS });
    if (tokenCache.size > 2000) {
      for (const entry of tokenCache.entries()) {
        if (entry[1].expiresAt <= now) tokenCache.delete(entry[0]);
      }
    }
    return user;
  } catch (_e) {
    return null;
  }
}

async function verifyRequestAuth(req) {
  const token = extractToken(req);
  if (!token) return null;
  return verifyAccessToken(token);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 254;
}

async function supabaseAuthPost(endpoint, payload) {
  const res = await fetch(getSupabaseBase() + '/auth/v1/' + endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: getSupabaseKey()
    },
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(function () { return {}; });
  return { ok: res.ok, status: res.status, data: data };
}

async function handleRequestOtp(req, res) {
  if (!isAuthConfigured()) {
    return sendJson(res, 503, { error: 'Authentification non configurée sur ce serveur.' });
  }
  if (isRateLimitEnforced(req)) {
    const v = consume('auth-otp', getClientIp(req), 6, 15 * 60 * 1000);
    if (!v.ok) {
      res.setHeader('Retry-After', String(v.retryAfterSec));
      return sendJson(res, 429, {
        error: 'Trop de demandes de code. Réessayez dans ' + v.retryAfterSec + ' s.',
        retryAfterSec: v.retryAfterSec
      });
    }
  }

  let body;
  try {
    body = JSON.parse((await readBody(req, MAX_BODY)) || '{}');
  } catch (_e) {
    return sendJson(res, 400, { error: 'JSON invalide.' });
  }

  const email = String(body.email || '').trim().toLowerCase();
  if (!isValidEmail(email)) {
    return sendJson(res, 400, { error: 'Adresse email invalide.' });
  }
  const blockCheck = isBlocked({ email: email, ip: getClientIp(req) });
  if (blockCheck.blocked) {
    return sendJson(res, 403, { error: 'Cette adresse email est bloquée.' });
  }

  const result = await supabaseAuthPost('otp', {
    email: email,
    create_user: true
  });

  if (!result.ok) {
    const msg = (result.data && (result.data.msg || result.data.error_description || result.data.error)) || 'Impossible d’envoyer le code.';
    const st = result.status >= 400 && result.status < 500 ? result.status : 502;
    recordAuthEvent({ event: 'otp_request', email: email, ok: false, status: st, reason: String(msg) }, req);
    return sendJson(res, st, { error: String(msg) });
  }

  recordAuthEvent({ event: 'otp_request', email: email, ok: true, status: 200 }, req);
  return sendJson(res, 200, { ok: true, email: email });
}

async function handleVerifyOtp(req, res) {
  if (!isAuthConfigured()) {
    return sendJson(res, 503, { error: 'Authentification non configurée sur ce serveur.' });
  }
  if (isRateLimitEnforced(req)) {
    const v = consume('auth-verify', getClientIp(req), 12, 15 * 60 * 1000);
    if (!v.ok) {
      res.setHeader('Retry-After', String(v.retryAfterSec));
      return sendJson(res, 429, {
        error: 'Trop de tentatives. Réessayez dans ' + v.retryAfterSec + ' s.',
        retryAfterSec: v.retryAfterSec
      });
    }
  }

  let body;
  try {
    body = JSON.parse((await readBody(req, MAX_BODY)) || '{}');
  } catch (_e) {
    return sendJson(res, 400, { error: 'JSON invalide.' });
  }

  const email = String(body.email || '').trim().toLowerCase();
  const token = String(body.token || '').trim().replace(/\s+/g, '');
  if (!isValidEmail(email)) {
    return sendJson(res, 400, { error: 'Adresse email invalide.' });
  }
  if (!/^[0-9]{6,8}$/.test(token)) {
    return sendJson(res, 400, { error: 'Code de vérification invalide (6 chiffres attendus).' });
  }

  // Supabase accepte type 'email' (ou 'signup' pour les nouveaux comptes selon la config)
  let result = await supabaseAuthPost('verify', { email: email, token: token, type: 'email' });
  if (!result.ok) {
    const retry = await supabaseAuthPost('verify', { email: email, token: token, type: 'signup' });
    if (retry.ok) result = retry;
  }

  if (!result.ok || !result.data || !result.data.access_token) {
    const msg = (result.data && (result.data.msg || result.data.error_description || result.data.error)) || 'Code incorrect ou expiré.';
    recordAuthEvent({ event: 'otp_verify', email: email, ok: false, status: 401, reason: String(msg) }, req);
    return sendJson(res, 401, { error: String(msg) });
  }

  const user = {
    id: String((result.data.user && result.data.user.id) || ''),
    email: String((result.data.user && result.data.user.email) || email)
  };
  tokenCache.set(result.data.access_token, { user: user, expiresAt: Date.now() + TOKEN_CACHE_TTL_MS });
  req._userEmail = user.email;
  trackUser({ email: user.email, type: 'verified', ip: getClientIp(req), incRequest: true });
  recordAuthEvent({ event: 'otp_verify', email: user.email, ok: true, status: 200 }, req);

  return sendJson(res, 200, {
    ok: true,
    access_token: result.data.access_token,
    refresh_token: result.data.refresh_token || '',
    expires_in: Number(result.data.expires_in) || 3600,
    user: user
  });
}

async function handleRefresh(req, res) {
  if (!isAuthConfigured()) {
    return sendJson(res, 503, { error: 'Authentification non configurée sur ce serveur.' });
  }
  let body;
  try {
    body = JSON.parse((await readBody(req, MAX_BODY)) || '{}');
  } catch (_e) {
    return sendJson(res, 400, { error: 'JSON invalide.' });
  }
  const refreshToken = String(body.refresh_token || '').trim();
  if (!refreshToken) return sendJson(res, 400, { error: 'refresh_token manquant.' });

  const result = await supabaseAuthPost('token?grant_type=refresh_token', {
    refresh_token: refreshToken
  });
  if (!result.ok || !result.data || !result.data.access_token) {
    return sendJson(res, 401, { error: 'Session expirée. Veuillez vous reconnecter.' });
  }

  const user = {
    id: String((result.data.user && result.data.user.id) || ''),
    email: String((result.data.user && result.data.user.email) || '')
  };
  if (isTokenRevoked(user.email, getJwtIssuedAtMs(result.data.access_token))) {
    recordAuthEvent({ event: 'otp_refresh', email: user.email, ok: false, status: 401, reason: 'revoked' }, req);
    return sendJson(res, 401, { error: 'Session révoquée par l’administrateur. Veuillez vous reconnecter.' });
  }
  tokenCache.set(result.data.access_token, { user: user, expiresAt: Date.now() + TOKEN_CACHE_TTL_MS });
  recordAuthEvent({ event: 'otp_refresh', email: user.email, ok: true, status: 200 }, req);

  return sendJson(res, 200, {
    ok: true,
    access_token: result.data.access_token,
    refresh_token: result.data.refresh_token || refreshToken,
    expires_in: Number(result.data.expires_in) || 3600,
    user: user
  });
}

async function handleMe(req, res) {
  if (!isAuthConfigured()) {
    return sendJson(res, 200, { ok: true, authRequired: false, user: null });
  }
  const user = await verifyRequestAuth(req);
  if (!user) {
    return sendJson(res, 401, { error: 'Non connecté.', authRequired: isAuthRequired() });
  }
  return sendJson(res, 200, { ok: true, authRequired: isAuthRequired(), user: user });
}

module.exports = {
  isAuthConfigured,
  isAuthRequired,
  extractToken,
  purgeUserTokens,
  verifyAccessToken,
  verifyRequestAuth,
  handleRequestOtp,
  handleVerifyOtp,
  handleRefresh,
  handleMe
};
