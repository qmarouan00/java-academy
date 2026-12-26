/* ==========================================================================
   Cloudflare Pages Function — POST /api/groq-models
   Proxy léger pour lister les modèles Groq (BYOK ou GROQ_API_KEY serveur).
   ========================================================================== */

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  let body = {};
  try {
    body = await request.json();
  } catch (_e) {
    return json(400, { error: 'JSON invalide.' });
  }

  const apiKey = String((body && body.apiKey) || (env && env.GROQ_API_KEY) || '').trim();
  if (!apiKey) {
    return json(400, { error: 'Clé API Groq requise (ajoutez votre clé gratuite dans les réglages IA).' });
  }

  const res = await fetch('https://api.groq.com/openai/v1/models', {
    headers: { Authorization: 'Bearer ' + apiKey }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return json(res.status, { error: (data && data.error && data.error.message) || 'Erreur Groq.' });
  }

  const models = (Array.isArray(data.data) ? data.data : [])
    .map((m) => (m && m.id ? String(m.id) : ''))
    .filter((id) => id && !/whisper|guard|tts|playai|orpheus/i.test(id))
    .sort();

  return json(200, { ok: true, models });
}
