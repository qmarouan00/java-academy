/* ==========================================================================
   Learn Academy — Stockage des avis (.data/reviews.jsonl)
   - POST /api/reviews : email valide obligatoire, vérification blocklist
     (email & IP), rate-limit par IP (5/h) et par email (3/h), honeypot.
   - GET  /api/reviews : export JSON ou CSV (?format=csv), protégé par
     ADMIN_REVIEW_TOKEN en production.
   ========================================================================== */
'use strict';

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');
const { sendJson, readBody } = require('./http');
const { getClientIp } = require('./rate-limit');
const { verifyRequestAuth } = require('./auth');
const { hashIp, normalizeEmail, isValidEmail, isBlocked, trackUser } = require('./admin-store');

const MAX_BODY = 32 * 1024;
const MAX_PER_HOUR_IP = 5;
const MAX_PER_HOUR_EMAIL = 3;
const ALLOWED_COURSES = new Set(['java-avance', 'java-academy', 'base-de-donnees', 'coo-uml', 'recherche-operationnelle', 'general']);
const ALLOWED_CATEGORIES = new Set(['content', 'studio', 'bug', 'suggestion', 'ux']);

const recentByIp = new Map();
const recentByEmail = new Map();

function getStorePath() {
  return path.join(__dirname, '..', '.data', 'reviews.jsonl');
}

function hitLimit(map, key, maxPerHour) {
  const now = Date.now();
  const cutoff = now - 3600 * 1000;
  const list = (map.get(key) || []).filter(function (ts) { return ts >= cutoff; });
  if (list.length >= maxPerHour) {
    map.set(key, list);
    return true;
  }
  list.push(now);
  map.set(key, list);
  if (map.size > 2000) map.clear();
  return false;
}

function isPublicProd() {
  return Boolean(process.env.RAILWAY_ENVIRONMENT || process.env.ADMIN_REVIEW_TOKEN);
}

async function handleReviews(req, res) {
  if (req.method === 'POST') {
    let raw;
    try {
      raw = await readBody(req, MAX_BODY);
    } catch (err) {
      return sendJson(res, err.statusCode || 400, { error: err.message });
    }

    let body;
    try {
      body = JSON.parse(raw || '{}');
    } catch (_e) {
      return sendJson(res, 400, { error: 'JSON invalide.' });
    }

    // Honeypot anti-spam silencieux
    if (body && typeof body.website === 'string' && body.website.trim().length > 0) {
      return sendJson(res, 200, { ok: true, id: null });
    }

    const clientIp = getClientIp(req);
    const ipHash = hashIp(clientIp);

    // Vérifier si l'utilisateur est authentifié via Supabase Auth
    let verifiedUser = null;
    try {
      verifiedUser = await verifyRequestAuth(req);
    } catch (_e) {
      verifiedUser = null;
    }

    const email = normalizeEmail((verifiedUser && verifiedUser.email) || body.email || body.author || '');
    if (!isValidEmail(email)) {
      return sendJson(res, 400, { error: 'Une adresse email valide est requise pour envoyer un avis.' });
    }

    // Blocklist globale (email ou IP)
    const blockCheck = isBlocked({ email: email, ipHash: ipHash });
    if (blockCheck.blocked) {
      return sendJson(res, 403, { error: 'Envoi bloqué par l’administrateur.' });
    }

    const rating = Number(body && body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return sendJson(res, 400, { error: 'La note doit être un entier entre 1 et 5.' });
    }

    const message = String(body.message || '').trim().slice(0, 1500);
    if (message.length < 5) {
      return sendJson(res, 400, { error: 'Le message doit contenir au moins 5 caractères.' });
    }

    if (hitLimit(recentByIp, ipHash, MAX_PER_HOUR_IP) || hitLimit(recentByEmail, email, MAX_PER_HOUR_EMAIL)) {
      return sendJson(res, 429, { error: 'Trop d’avis envoyés récemment. Réessayez plus tard.' });
    }

    const userType = verifiedUser ? 'verified' : 'guest';
    const entry = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      created_at: new Date().toISOString(),
      rating: rating,
      course: ALLOWED_COURSES.has(body.course) ? body.course : 'general',
      category: ALLOWED_CATEGORIES.has(body.category) ? body.category : 'content',
      module: String(body.module || '').trim().slice(0, 120),
      email: email,
      author: email,
      user_type: userType,
      ip_hash: ipHash,
      message: message,
      page_url: String(body.pageUrl || '').trim().slice(0, 300)
    };

    const filePath = getStorePath();
    await fsp.mkdir(path.dirname(filePath), { recursive: true });
    await fsp.appendFile(filePath, JSON.stringify(entry) + '\n', 'utf8');

    req._userEmail = email;
    trackUser({ email: email, type: userType, ipHash: ipHash, incReview: true, incRequest: true });

    return sendJson(res, 201, { ok: true, id: entry.id, userType: userType });
  }

  if (req.method === 'GET') {
    if (isPublicProd()) {
      const token = process.env.ADMIN_REVIEW_TOKEN || '';
      if (!token) {
        return sendJson(res, 503, { error: 'Définissez ADMIN_REVIEW_TOKEN sur Railway pour exporter les avis.' });
      }
      if (String(req.headers.authorization || '') !== 'Bearer ' + token) {
        return sendJson(res, 401, { error: 'Non autorisé.' });
      }
    }

    const filePath = getStorePath();
    let lines = [];
    try {
      const content = await fsp.readFile(filePath, 'utf8');
      lines = content.split('\n').filter(Boolean);
    } catch (_e) {
      lines = [];
    }
    const reviews = [];
    for (let i = lines.length - 1; i >= 0; i--) {
      try { reviews.push(JSON.parse(lines[i])); } catch (_e) { /* skip */ }
    }

    const urlObj = new URL(req.url || '/api/reviews', 'http://localhost');
    if (urlObj.searchParams.get('format') === 'csv') {
      const cols = ['id', 'created_at', 'rating', 'course', 'category', 'module', 'email', 'user_type', 'message', 'page_url'];
      const esc = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
      const csv = [cols.join(',')]
        .concat(reviews.map(function (r) { return cols.map(function (c) { return esc(c === 'email' ? (r.email || r.author || '') : r[c]); }).join(','); }))
        .join('\n');
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="academy-reviews.csv"',
        'Cache-Control': 'no-store'
      });
      res.end(csv);
      return;
    }

    return sendJson(res, 200, { ok: true, count: reviews.length, reviews: reviews });
  }

  return sendJson(res, 405, { error: 'Méthode non autorisée.' });
}

module.exports = { handleReviews };
