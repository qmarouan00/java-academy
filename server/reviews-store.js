/* ==========================================================================
   Java Academy — Stockage des avis (.data/reviews.jsonl)
   - POST /api/reviews : validation, honeypot, anti-spam (10/h par IP)
   - GET  /api/reviews : export JSON ou CSV (?format=csv), protégé par
     ADMIN_REVIEW_TOKEN en production (Railway / serveur public).
   ========================================================================== */
'use strict';

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');
const { sendJson, readBody } = require('./http');

const MAX_BODY = 32 * 1024;
const MAX_PER_HOUR = 10;
const ALLOWED_COURSES = new Set(['java-academy', 'base-de-donnees', 'general']);
const ALLOWED_CATEGORIES = new Set(['content', 'studio', 'bug', 'suggestion', 'ux']);

const recentByIp = new Map();

function getStorePath() {
  return path.join(__dirname, '..', '.data', 'reviews.jsonl');
}

function getClientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || (req.socket && req.socket.remoteAddress) || 'unknown';
}

function isRateLimited(ip) {
  const now = Date.now();
  const cutoff = now - 3600 * 1000;
  const list = (recentByIp.get(ip) || []).filter(function (ts) { return ts >= cutoff; });
  if (list.length >= MAX_PER_HOUR) {
    recentByIp.set(ip, list);
    return true;
  }
  list.push(now);
  recentByIp.set(ip, list);
  if (recentByIp.size > 2000) recentByIp.clear();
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

    if (body && typeof body.website === 'string' && body.website.trim().length > 0) {
      return sendJson(res, 200, { ok: true, id: null });
    }

    const rating = Number(body && body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return sendJson(res, 400, { error: 'La note doit être un entier entre 1 et 5.' });
    }

    const message = String(body.message || '').trim().slice(0, 1500);
    if (message.length < 5) {
      return sendJson(res, 400, { error: 'Le message doit contenir au moins 5 caractères.' });
    }

    if (isRateLimited(getClientIp(req))) {
      return sendJson(res, 429, { error: 'Trop d’avis envoyés récemment. Réessayez plus tard.' });
    }

    const entry = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      created_at: new Date().toISOString(),
      rating: rating,
      course: ALLOWED_COURSES.has(body.course) ? body.course : 'general',
      category: ALLOWED_CATEGORIES.has(body.category) ? body.category : 'content',
      module: String(body.module || '').trim().slice(0, 120),
      author: String(body.author || '').trim().slice(0, 80),
      message: message,
      page_url: String(body.pageUrl || '').trim().slice(0, 300)
    };

    const filePath = getStorePath();
    await fsp.mkdir(path.dirname(filePath), { recursive: true });
    await fsp.appendFile(filePath, JSON.stringify(entry) + '\n', 'utf8');
    return sendJson(res, 201, { ok: true, id: entry.id });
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
      const cols = ['id', 'created_at', 'rating', 'course', 'category', 'module', 'author', 'message', 'page_url'];
      const esc = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
      const csv = [cols.join(',')]
        .concat(reviews.map(function (r) { return cols.map(function (c) { return esc(r[c]); }).join(','); }))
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
