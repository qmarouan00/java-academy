/* ==========================================================================
   Cloudflare Pages Function — GET /api/health
   Signale au frontend qu'il tourne en mode public sécurisé (sans JDK hôte).
   ========================================================================== */

export async function onRequestGet(context) {
  const env = context.env || {};
  return new Response(
    JSON.stringify({
      ok: true,
      local: false,
      multiFile: false,
      java: null,
      service: 'java-academy-edge',
      sql: { engine: 'sqljs' },
      hasEnvGroqKey: Boolean(env.GROQ_API_KEY),
      reviews: Boolean(env.REVIEWS_DB),
      aiProxy: true,
      lsp: { available: false }
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      }
    }
  );
}
