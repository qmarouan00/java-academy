/* ==========================================================================
   Java Academy — Stockage local des avis (.data/reviews.jsonl)
   Utilisé uniquement en développement local via server.js.
   En production (Cloudflare Pages), functions/api/reviews.js utilise D1.
   ========================================================================== */
'use strict';

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');
const { sendJson, readBody } = require('./http');

const MAX_BODY = 32 * 1024;
const ALLOWED_COURSES = new Set(['java-academy', 'base-de-donnees', 'general']);
const ALLOWED_CATEGORIES = new Set(['content', 'studio', 'bug', 'suggestion', 'ux']);

function getStorePath() {
  return path.join(__dirname, '..', '.data', 'reviews.jsonl');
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
    return sendJson(res, 200, { ok: true, count: reviews.length, reviews: reviews });
  }

  return sendJson(res, 405, { error: 'Méthode non autorisée.' });
}

module.exports = { handleReviews };
