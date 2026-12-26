/* ==========================================================================
   Cloudflare Pages Function — POST /api/ask
   Proxy léger vers Groq (BYOK prioritaire, streaming SSE compatible frontend).
   ========================================================================== */

const DEFAULT_MODEL = 'openai/gpt-oss-120b';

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

  const apiKey = String(body.apiKey || (env && env.GROQ_API_KEY) || '').trim();
  if (!apiKey) {
    return json(400, { error: 'Ajoutez votre clé API Groq gratuite (console.groq.com) dans les réglages du tuteur IA.' });
  }

  const model = String(body.model || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
  const lessonTitle = String(body.lessonTitle || '').slice(0, 180);
  const subject = String(body.subject || 'java-academy').slice(0, 60);
  const selectedText = String(body.selectedText || '').slice(0, 4000);
  const question = String(body.question || '').trim().slice(0, 2000);

  if (!question && !selectedText) {
    return json(400, { error: 'Question vide.' });
  }

  const systemPrompt =
    'Tu es un tuteur pédagogique concis et rigoureux pour ' + subject +
    (lessonTitle ? ' (leçon active : ' + lessonTitle + ')' : '') +
    '. Réponds en français avec du Markdown clair et des exemples exacts.';

  const messages = [{ role: 'system', content: systemPrompt }];
  if (Array.isArray(body.history)) {
    body.history.slice(-12).forEach((m) => {
      if (m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string') {
        messages.push({ role: m.role, content: m.text.slice(0, 3000) });
      }
    });
  }
  const userParts = [];
  if (selectedText) userParts.push('Extrait sélectionné :\n```\n' + selectedText + '\n```');
  userParts.push(question || 'Explique cet extrait.');
  messages.push({ role: 'user', content: userParts.join('\n\n') });

  const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + apiKey
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.3,
      max_tokens: 1800,
      stream: false
    })
  });

  const data = await groqRes.json().catch(() => ({}));
  if (!groqRes.ok) {
    return json(groqRes.status, { error: (data && data.error && data.error.message) || 'Erreur Groq.' });
  }

  const answer =
    (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) ||
    'Aucune réponse retournée.';

  return json(200, { ok: true, model, answer });
}
