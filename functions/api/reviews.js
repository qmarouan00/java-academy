/* ==========================================================================
   Cloudflare Pages Function — /api/reviews
   - POST : enregistre un avis validé dans Cloudflare D1 (binding REVIEWS_DB)
            avec honeypot, Turnstile optionnel et anti-spam par hash IP.
   - GET  : export JSON ou CSV réservé à l'administrateur (ADMIN_REVIEW_TOKEN).
   ========================================================================== */

const ALLOWED_COURSES = new Set(['java-avance', 'java-academy', 'base-de-donnees', 'coo-uml', 'recherche-operationnelle', 'general']);
const ALLOWED_CATEGORIES = new Set(['content', 'studio', 'bug', 'suggestion', 'ux']);
const MAX_PER_HOUR = 5;

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

async function hashIp(ip, salt) {
  const data = new TextEncoder().encode((salt || 'academy') + ':' + (ip || 'unknown'));
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .slice(0, 16)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function verifyTurnstile(secret, token, ip) {
  if (!secret) return true;
  if (!token) return false;
  const form = new URLSearchParams();
  form.set('secret', secret);
  form.set('response', token);
  if (ip) form.set('remoteip', ip);
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: form
  });
  const data = await res.json().catch(() => ({}));
  return Boolean(data && data.success);
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env || !env.REVIEWS_DB) {
    return json(503, { error: 'Base de données D1 (REVIEWS_DB) non configurée.' });
  }

  let body;
  try {
    body = await request.json();
  } catch (_e) {
    return json(400, { error: 'JSON invalide.' });
  }

  // Honeypot anti-spam : répondre 200 silencieusement sans enregistrer
  if (body && typeof body.website === 'string' && body.website.trim().length > 0) {
    return json(200, { ok: true, id: null });
  }

  const rating = Number(body && body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return json(400, { error: 'La note doit être un entier entre 1 et 5.' });
  }

  const course = ALLOWED_COURSES.has(body.course) ? body.course : 'general';
  const category = ALLOWED_CATEGORIES.has(body.category) ? body.category : 'content';
  const moduleName = String(body.module || '').trim().slice(0, 120);
  const author = String(body.email || body.author || '').trim().toLowerCase().slice(0, 254);
  const message = String(body.message || '').trim().slice(0, 1500);
  const pageUrl = String(body.pageUrl || '').trim().slice(0, 300);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(author)) {
    return json(400, { error: 'Une adresse email valide est requise pour envoyer un avis.' });
  }

  if (message.length < 5) {
    return json(400, { error: 'Le message doit contenir au moins 5 caractères.' });
  }

  const ip = request.headers.get('CF-Connecting-IP') || '';
  const turnstileOk = await verifyTurnstile(env.TURNSTILE_SECRET_KEY, body.turnstileToken, ip);
  if (!turnstileOk) {
    return json(403, { error: 'Vérification anti-bot échouée.' });
  }

  const ipHash = await hashIp(ip, env.REVIEW_IP_SALT || '');
  const oneHourAgo = new Date(Date.now() - 3600 * 1000).toISOString();

  const recent = await env.REVIEWS_DB.prepare(
    'SELECT COUNT(*) AS cnt FROM reviews WHERE ip_hash = ? AND created_at >= ?'
  ).bind(ipHash, oneHourAgo).first();

  if (recent && Number(recent.cnt) >= MAX_PER_HOUR) {
    return json(429, { error: 'Trop d’avis envoyés récemment. Réessayez plus tard.' });
  }

  const ua = String(request.headers.get('User-Agent') || '').slice(0, 200);
  const result = await env.REVIEWS_DB.prepare(
    'INSERT INTO reviews (rating, course, category, module, author, message, page_url, ip_hash, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(rating, course, category, moduleName, author, message, pageUrl, ipHash, ua).run();

  return json(201, {
    ok: true,
    id: result && result.meta ? result.meta.last_row_id : null
  });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!env || !env.REVIEWS_DB) {
    return json(503, { error: 'Base de données D1 (REVIEWS_DB) non configurée.' });
  }
  if (!env.ADMIN_REVIEW_TOKEN) {
    return json(503, { error: 'Export non activé (ADMIN_REVIEW_TOKEN manquant).' });
  }

  const auth = request.headers.get('Authorization') || '';
  if (auth !== 'Bearer ' + env.ADMIN_REVIEW_TOKEN) {
    return json(401, { error: 'Non autorisé.' });
  }

  const url = new URL(request.url);
  const course = url.searchParams.get('course');
  const format = url.searchParams.get('format') || 'json';
  const limit = Math.max(1, Math.min(1000, Number(url.searchParams.get('limit')) || 200));

  let stmt;
  if (course && ALLOWED_COURSES.has(course)) {
    stmt = env.REVIEWS_DB.prepare(
      'SELECT id, created_at, rating, course, category, module, author, message, page_url FROM reviews WHERE course = ? ORDER BY created_at DESC LIMIT ?'
    ).bind(course, limit);
  } else {
    stmt = env.REVIEWS_DB.prepare(
      'SELECT id, created_at, rating, course, category, module, author, message, page_url FROM reviews ORDER BY created_at DESC LIMIT ?'
    ).bind(limit);
  }

  const { results } = await stmt.all();
  const rows = Array.isArray(results) ? results : [];

  if (format === 'csv') {
    const cols = ['id', 'created_at', 'rating', 'course', 'category', 'module', 'author', 'message', 'page_url'];
    const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const csv = [cols.join(',')]
      .concat(rows.map((r) => cols.map((c) => esc(r[c])).join(',')))
      .join('\n');
    return new Response(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="academy-reviews.csv"',
        'Cache-Control': 'no-store'
      }
    });
  }

  return json(200, { ok: true, count: rows.length, reviews: rows });
}
