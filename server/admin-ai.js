/* ==========================================================================
   Learn Academy — Tool-Augmented Admin AI Copilot (server/admin-ai.js)
   - Multi-step read-only diagnostic tool loop (max 3 rounds)
   - 10-minute cached Groq /models discovery + 3-model fallback chain
   - 35s AbortController timeout per call + <think> tag stripping
   - Transparent SSE events: { meta }, { tool }, { delta }, { done }
   - Graceful fallback if an upstream model does not support tool calling
   - Records every call into ai_usage (source: 'admin')
   ========================================================================== */
'use strict';

const { sendJson, readBody } = require('./http');

const GROQ_BASE = String(process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/+$/, '');
const MODEL_CACHE_TTL_MS = 10 * 60 * 1000;
const FETCH_TIMEOUT_MS = 35000;
const MAX_TOOL_ROUNDS = 3;

const PREFERRED_MODELS = [
  'openai/gpt-oss-120b',
  'llama-3.3-70b-versatile',
  'qwen/qwen3-32b',
  'openai/gpt-oss-20b',
  'llama-3.1-8b-instant'
];

const EXCLUDE_MODEL_RE = /whisper|tts|playai|guard|safeguard|orpheus|embed|vision-preview/i;

let modelsCache = { ts: 0, ids: [] };

const TOOL_LABELS = {
  get_health_and_alerts: 'Vérification santé services & alertes actives',
  query_analytics: 'Analyse trafic, visiteurs & géolocalisation',
  query_features: 'Analyse adoption & erreurs fonctionnalités Java/SQL',
  query_ai_usage: 'Inspection consommation IA, modèles & quotas',
  inspect_errors: 'Lecture des logs crash & erreurs 5xx',
  inspect_security: 'Audit sécurité (OTP, 429, IP suspectes)',
  inspect_user: 'Inspection timeline & profil utilisateur',
  inspect_audit_log: 'Lecture du journal d’audit administrateur'
};

const TOOL_SCHEMAS = [
  {
    type: 'function',
    function: {
      name: 'get_health_and_alerts',
      description: 'Retourne les alertes actives, l’état power/services/flags/limits, les latences p50/p95/p99 et taux 5xx par route sur 24h, l’état JDK/LSP/SQL, la RAM et la taille disque .data.',
      parameters: { type: 'object', properties: { hours: { type: 'number', description: 'Fenêtre en heures (1 à 168, défaut 24)' } } }
    }
  },
  {
    type: 'function',
    function: {
      name: 'query_analytics',
      description: 'Interroge les statistiques historiques (requêtes, pages vues, visiteurs uniques, séries, top pays/villes, présence live) pour une période ou un filtre donné.',
      parameters: {
        type: 'object',
        properties: {
          from: { type: 'string', description: 'Date début YYYY-MM-DD (UTC)' },
          to: { type: 'string', description: 'Date fin YYYY-MM-DD (UTC)' },
          page: { type: 'string', description: 'all | index | java | bdd | uml | reviews' },
          country: { type: 'string', description: 'Code pays ISO-2 ou all' },
          userType: { type: 'string', description: 'all | verified | guest' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'query_features',
      description: 'Retourne l’adoption, les échecs et latences de chaque fonctionnalité des pages Java et SQL (MySQL WASM boot, terminaux, UML, ER, TD verify, formatter, diagrammes), le funnel des sujets et les recherches sans résultat.',
      parameters: {
        type: 'object',
        properties: {
          from: { type: 'string', description: 'Date début YYYY-MM-DD' },
          to: { type: 'string', description: 'Date fin YYYY-MM-DD' },
          page: { type: 'string', description: 'all | java | bdd | uml' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'query_ai_usage',
      description: 'Retourne les métriques du Tuteur IA et de l’IA Admin : appels par tier, modèle, clé serveur vs BYOK, retries, réparations JSON, tokens et taux d’échec.',
      parameters: {
        type: 'object',
        properties: {
          from: { type: 'string', description: 'Date début YYYY-MM-DD' },
          to: { type: 'string', description: 'Date fin YYYY-MM-DD' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'inspect_errors',
      description: 'Retourne les dernières erreurs 5xx et crashs Node avec messages et extraits de stack traces.',
      parameters: {
        type: 'object',
        properties: {
          level: { type: 'string', description: 'all | crash | 5xx | error | warn' },
          limit: { type: 'number', description: 'Nombre max (défaut 15)' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'inspect_security',
      description: 'Retourne les échecs OTP, hits rate-limit 429, blocages 403 et les IP hashes suspectes (>=3 échecs).',
      parameters: {
        type: 'object',
        properties: {
          from: { type: 'string', description: 'Date début YYYY-MM-DD' },
          to: { type: 'string', description: 'Date fin YYYY-MM-DD' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'inspect_user',
      description: 'Inspecte le profil, les avis, le statut bloqué/révoqué et l’historique récent de requêtes et auth d’un utilisateur par email ou ipHash.',
      parameters: {
        type: 'object',
        properties: {
          email: { type: 'string', description: 'Adresse email' },
          ipHash: { type: 'string', description: 'Hash IP (16 hex)' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'inspect_audit_log',
      description: 'Retourne les dernières actions administratives enregistrées (changements de services, flags, blocages, power, backups).',
      parameters: {
        type: 'object',
        properties: {
          action: { type: 'string', description: 'Filtre action ou all' },
          limit: { type: 'number', description: 'Nombre max (défaut 20)' }
        }
      }
    }
  }
];

async function fetchWithTimeout(url, opts, parentSignal) {
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, FETCH_TIMEOUT_MS);
  if (timer.unref) timer.unref();
  const onParentAbort = function () { controller.abort(); };
  if (parentSignal) {
    if (parentSignal.aborted) controller.abort();
    else parentSignal.addEventListener('abort', onParentAbort, { once: true });
  }
  try {
    return await fetch(url, Object.assign({}, opts, { signal: controller.signal }));
  } finally {
    clearTimeout(timer);
    if (parentSignal) parentSignal.removeEventListener('abort', onParentAbort);
  }
}

async function resolveCandidateModels(apiKey, mode, requestedModel, parentSignal) {
  if (mode === 'manual' && requestedModel) return [requestedModel];
  const now = Date.now();
  let available = modelsCache.ids;
  if (!available.length || (now - modelsCache.ts) > MODEL_CACHE_TTL_MS) {
    try {
      const mRes = await fetchWithTimeout(GROQ_BASE + '/models', {
        headers: { Authorization: 'Bearer ' + apiKey }
      }, parentSignal);
      if (mRes.ok) {
        const j = await mRes.json().catch(function () { return {}; });
        available = ((j && j.data) || [])
          .map(function (m) { return String(m && m.id || '').trim(); })
          .filter(function (id) { return id && !EXCLUDE_MODEL_RE.test(id); });
        modelsCache = { ts: now, ids: available };
      }
    } catch (_e) { /* use fallback list */ }
  }
  if (!available.length) return PREFERRED_MODELS.slice(0, 3);
  const picked = [];
  PREFERRED_MODELS.forEach(function (p) {
    if (available.indexOf(p) !== -1 && picked.indexOf(p) === -1) picked.push(p);
  });
  if (!picked.length) picked.push(available[0]);
  return picked.slice(0, 3);
}

function createThinkStripper() {
  let inThink = false;
  let buf = '';
  return {
    push: function (chunk) {
      buf += chunk;
      let out = '';
      while (buf.length) {
        if (inThink) {
          const end = buf.indexOf('</think>');
          if (end === -1) {
            if (buf.length > 16) buf = buf.slice(-16);
            break;
          }
          buf = buf.slice(end + 8);
          inThink = false;
        } else {
          const start = buf.indexOf('<think>');
          if (start === -1) {
            const safeLen = Math.max(0, buf.length - 8);
            if (safeLen > 0) {
              out += buf.slice(0, safeLen);
              buf = buf.slice(safeLen);
            }
            break;
          }
          out += buf.slice(0, start);
          buf = buf.slice(start + 7);
          inThink = true;
        }
      }
      return out;
    },
    flush: function () {
      if (inThink) { buf = ''; return ''; }
      const rem = buf;
      buf = '';
      return rem;
    }
  };
}

function buildAdminSystemPrompt(snapshot) {
  return [
    "Tu es l’ingénieur SRE / copilote produit senior de la console d’administration Learn Academy (cours Java Avancé + Bases de Données / SQL).",
    "Tu réponds en français clair, direct, structuré et factuel. N’utilise JAMAIS d’émojis.",
    "",
    "RÈGLES D’INVESTIGATION :",
    "- Tu disposes d’outils en lecture seule pour interroger en direct les alertes, latences p50/p95/p99, télémétrie des fonctionnalités Java/SQL, usage IA/Groq, erreurs/stack traces, sécurité OTP/429, profils utilisateurs et journal d’audit.",
    "- Appelle les outils pertinents AVANT de répondre dès que la question porte sur des chiffres, pannes, tendances, fonctionnalités ou un utilisateur précis. Ne devine jamais une métrique.",
    "- Croise les signaux pour expliquer la CAUSE RACINE (ex: corréler un pic 5xx avec un changement dans audit_log, ou des échecs MySQL WASM avec la télémétrie client).",
    "",
    "VISUELS PROACTIFS (BLOCS ```diagram) :",
    "- Quand une architecture, un flux de panne, une comparaison ou une répartition est plus claire visuellement, génère un bloc ```diagram contenant UNIQUEMENT du JSON RFC 8259 strict (types: flow, sequence, class, state, tree, nested; tons: default, accent, green, amber, red, muted; flèches de 1 à 4 mots max).",
    "- Ne commente jamais la syntaxe JSON du bloc.",
    "",
    "ACTIONS EXÉCUTABLES EN 1 CLIC (uniquement si pertinentes, sur leur propre ligne en fin de réponse) :",
    "[ACTION:block_email:user@exemple.com]",
    "[ACTION:block_ip:hash16hex]",
    "[ACTION:unblock_email:user@exemple.com]",
    "[ACTION:unblock_ip:hash16hex]",
    "[ACTION:disconnect_user:user@exemple.com]",
    "[ACTION:toggle_service:java|lsp|sql|ai|reviews|auth|analytics:on|off]",
    "[ACTION:toggle_flag:mysqlWasm|sqlTerminal|sqlEr|javaTerminal|javaUml|aiTutor|reviewNudge:on|off]",
    "[ACTION:set_banner:info|warn|danger:Texte de l'annonce]",
    "[ACTION:checkpoint_wal]",
    "[ACTION:export_backup]",
    "[ACTION:power_off] ou [ACTION:power_on]",
    "[ACTION:restart]",
    "",
    "RÉSUMÉ RAPIDE DE DÉPART :",
    snapshot || '{}'
  ].join('\n');
}

async function handleAdminAsk(req, res, ctx) {
  let body;
  try {
    body = JSON.parse((await readBody(req, 64 * 1024)) || '{}');
  } catch (_e) {
    return sendJson(res, 400, { error: 'JSON invalide.' });
  }

  const apiKey = String(body.apiKey || process.env.GROQ_API_KEY || '').trim();
  if (!apiKey) {
    return sendJson(res, 401, { error: 'Clé GROQ_API_KEY manquante dans .env ou sur Railway.' });
  }
  const question = String(body.question || '').trim();
  if (!question) return sendJson(res, 400, { error: 'Question vide.' });

  const snapshot = typeof body.snapshot === 'string' ? body.snapshot.slice(0, 14000) : '';
  const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
  const modelMode = body.modelMode === 'manual' ? 'manual' : 'auto';
  const requestedModel = String(body.model || '').trim();
  const actorRole = ctx && ctx.role === 'moderator' ? 'moderator' : 'admin';
  const activeToolSchemas = actorRole === 'moderator'
    ? TOOL_SCHEMAS.filter(function (t) { return t.function && t.function.name !== 'inspect_audit_log'; })
    : TOOL_SCHEMAS;
  const roleGuardNote = actorRole === 'moderator'
    ? '\n\nRÔLE UTILISATEUR ACTUEL : MODÉRATEUR (lecture + modération avis/utilisateurs uniquement). NE PROPOSE JAMAIS d’actions réservées à l’administrateur (toggle_service, toggle_flag, set_banner, checkpoint_wal, export_backup, power_off, power_on, restart).'
    : '';
  const startedMs = Date.now();

  const clientAbort = new AbortController();
  const onClose = function () { if (!res.writableEnded) clientAbort.abort(); };
  req.on('close', onClose);

  let chosenModel = requestedModel || PREFERRED_MODELS[0];
  let retriesUsed = 0;
  let promptTokens = 0;
  let completionTokens = 0;

  try {
    const candidates = await resolveCandidateModels(apiKey, modelMode, requestedModel, clientAbort.signal);
    chosenModel = candidates[0] || PREFERRED_MODELS[0];

    const messages = [{ role: 'system', content: buildAdminSystemPrompt(snapshot) + roleGuardNote }];
    history.forEach(function (m) {
      if (m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string') {
        messages.push({ role: m.role, content: m.content.slice(0, 2600) });
      }
    });
    messages.push({ role: 'user', content: question });

    // Start SSE stream immediately so live diagnostic tool steps render in real time
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-store',
      Connection: 'keep-alive'
    });
    const writeSse = function (obj) {
      if (!res.writableEnded) res.write('data: ' + JSON.stringify(obj) + '\n\n');
    };
    writeSse({ meta: { model: chosenModel, mode: modelMode } });

    // Phase A: Multi-step diagnostic tool-calling loop (non-streaming JSON rounds)
    let toolUseSupported = true;
    let directFinalText = '';

    for (let round = 0; round < MAX_TOOL_ROUNDS && toolUseSupported; round++) {
      if (clientAbort.signal.aborted) break;
      let roundData = null;
      for (let ci = 0; ci < candidates.length; ci++) {
        const mId = candidates[ci];
        chosenModel = mId;
        const r = await fetchWithTimeout(GROQ_BASE + '/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
          body: JSON.stringify({
            model: mId,
            messages: messages,
            tools: activeToolSchemas,
            tool_choice: 'auto',
            temperature: 0.25,
            max_tokens: 2200,
            stream: false
          })
        }, clientAbort.signal);

        if (r.ok) {
          roundData = await r.json().catch(function () { return null; });
          break;
        }
        const errJson = await r.json().catch(function () { return {}; });
        const errMsg = String((errJson && errJson.error && errJson.error.message) || '');
        if (r.status === 400 && /tool|function/i.test(errMsg)) {
          toolUseSupported = false;
          break;
        }
        if ((r.status === 404 || r.status === 429 || r.status === 503) && ci + 1 < candidates.length) {
          retriesUsed++;
          continue;
        }
        throw new Error(errMsg || ('Erreur Groq HTTP ' + r.status));
      }

      if (!toolUseSupported || !roundData) break;
      if (roundData.usage) {
        promptTokens += Number(roundData.usage.prompt_tokens) || 0;
        completionTokens += Number(roundData.usage.completion_tokens) || 0;
      }

      const choice = roundData.choices && roundData.choices[0];
      const msg = choice && choice.message;
      const calls = msg && Array.isArray(msg.tool_calls) ? msg.tool_calls : [];

      if (!calls.length) {
        directFinalText = String((msg && msg.content) || '');
        break;
      }

      messages.push({
        role: 'assistant',
        content: msg.content || '',
        tool_calls: calls
      });

      for (let ti = 0; ti < calls.length; ti++) {
        const tc = calls[ti];
        const fnName = tc && tc.function && tc.function.name;
        let args = {};
        try { args = JSON.parse((tc.function && tc.function.arguments) || '{}'); } catch (_e) { args = {}; }
        writeSse({ tool: { name: fnName, label: TOOL_LABELS[fnName] || ('Outil ' + fnName), args: args } });
        let toolResult;
        try {
          toolResult = await ctx.executeTool(fnName, args);
        } catch (tErr) {
          toolResult = { error: tErr && tErr.message ? tErr.message : String(tErr) };
        }
        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          name: fnName,
          content: JSON.stringify(toolResult).slice(0, 7000)
        });
      }
    }

    // If tool loop already produced the final answer directly, emit it cleanly (stripped of <think>)
    if (directFinalText) {
      const stripper = createThinkStripper();
      const clean = (stripper.push(directFinalText) + stripper.flush()).trim();
      writeSse({ meta: { model: chosenModel, mode: modelMode } });
      // Emit in smooth small chunks so UI renders consistently
      const step = 120;
      for (let i = 0; i < clean.length; i += step) {
        writeSse({ delta: clean.slice(i, i + step) });
      }
      writeSse({ done: true, model: chosenModel });
      ctx.recordAiUsage({
        source: 'admin', subject: 'admin', tier: 'agent', model: chosenModel,
        byok: Boolean(body.apiKey), ok: true, status: 200, retries: retriesUsed,
        promptTokens: promptTokens, completionTokens: completionTokens,
        ms: Date.now() - startedMs
      }, req);
      res.end();
      return;
    }

    // Phase B: Final streaming completion (after tool rounds exhausted OR when model doesn't support tools)
    let streamRes = null;
    for (let ci = 0; ci < candidates.length; ci++) {
      chosenModel = candidates[ci];
      const r = await fetchWithTimeout(GROQ_BASE + '/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
        body: JSON.stringify({
          model: chosenModel,
          messages: messages,
          temperature: 0.3,
          max_tokens: 2400,
          stream: true
        })
      }, clientAbort.signal);
      if (r.ok) { streamRes = r; break; }
      if ((r.status === 404 || r.status === 429 || r.status === 503) && ci + 1 < candidates.length) {
        retriesUsed++;
        continue;
      }
      const errJson = await r.json().catch(function () { return {}; });
      throw new Error((errJson && errJson.error && errJson.error.message) || ('Erreur Groq HTTP ' + r.status));
    }

    writeSse({ meta: { model: chosenModel, mode: modelMode } });
    const reader = streamRes.body.getReader();
    const decoder = new TextDecoder();
    const stripper = createThinkStripper();
    let buf = '';
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      buf += decoder.decode(chunk.value, { stream: true });
      const lines = buf.split('\n');
      buf = lines.pop() || '';
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload);
          const delta = parsed.choices && parsed.choices[0] && parsed.choices[0].delta && parsed.choices[0].delta.content;
          if (delta) {
            const clean = stripper.push(delta);
            if (clean) writeSse({ delta: clean });
          }
        } catch (_e) { /* skip */ }
      }
    }
    const tail = stripper.flush();
    if (tail) writeSse({ delta: tail });
    writeSse({ done: true, model: chosenModel });
    ctx.recordAiUsage({
      source: 'admin', subject: 'admin', tier: 'agent', model: chosenModel,
      byok: Boolean(body.apiKey), ok: true, status: 200, retries: retriesUsed,
      promptTokens: promptTokens, completionTokens: completionTokens,
      ms: Date.now() - startedMs
    }, req);
    res.end();
  } catch (err) {
    ctx.recordAiUsage({
      source: 'admin', subject: 'admin', tier: 'agent', model: chosenModel,
      byok: Boolean(body.apiKey), ok: false, status: 502, retries: retriesUsed,
      ms: Date.now() - startedMs
    }, req);
    if (!res.headersSent) {
      sendJson(res, 502, { error: 'Erreur IA Admin : ' + (err && err.message ? err.message : err) });
    } else if (!res.writableEnded) {
      res.write('data: ' + JSON.stringify({ error: 'Erreur IA Admin : ' + (err && err.message ? err.message : err) }) + '\n\n');
      res.end();
    }
  } finally {
    req.off('close', onClose);
  }
}

module.exports = { handleAdminAsk };
