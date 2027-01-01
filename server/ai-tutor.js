/* ==========================================================================
   Java Academy — Tuteur IA Groq (routage modèles, SSE, réparation schémas)
   ========================================================================== */
'use strict';

const { sendJson, readBody } = require('./http');
const { recordAiUsage, checkServerAiDailyCap } = require('./admin-store');

const GROQ_BASE_URL = process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1';
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';
const MAX_AI_BODY = 96 * 1024;
const AI_TIMEOUT_MS = 28000;
const AI_STREAM_TIMEOUT_MS = 45000;
const AI_REPAIR_TIMEOUT_MS = 10000;

/**
 * Central Groq model routing config (Auto mode) with ordered fallback chains.
 * Dynamically cycles between fast/lightweight models for simple explanations
 * and larger reasoning models for complex questions and diagrams.
 */
const GROQ_TIER_MAX_TOKENS = {
  simple: 900,
  complex: 1600,
  diagram: 1800
};

const GROQ_MODEL_ROUTING = {
  simple: [
    'openai/gpt-oss-20b',
    'qwen/qwen3.8-27b',
    'openai/gpt-oss-120b',
    'llama-3.1-8b-instant'
  ],
  complex: [
    'openai/gpt-oss-120b',
    'qwen/qwen3.8-27b',
    'openai/gpt-oss-20b',
    'llama-3.3-70b-versatile',
    'qwen/qwen3-32b'
  ],
  diagram: [
    'openai/gpt-oss-120b',
    'qwen/qwen3.8-27b',
    'openai/gpt-oss-20b',
    'llama-3.3-70b-versatile',
    'qwen/qwen3-32b'
  ]
};

const COMPLEX_INTENT_RE = /\b(compar\w*|diff[ée]rence\w*|corriger|d[ée]bog\w*|debug\w*|exception|stacktrace|impl[ée]ment\w*|code\s+complet|exercice|examen|refactor\w*|optimis\w*|design\s+pattern|solid|concurren\w*|deadlock|synchroniz\w*|polymorph\w*|h[ée]ritage|g[ée]n[ée]rique|stream|lambda|[ée]tape\s+par\s+[ée]tape|step\s+by\s+step|en\s+d[ée]tail|approfondi\w*|simplexe|pivot\w*|dual\w*|[ée]cart\w*|grand\s*m|branch|bound|plne|dijkstra|bellman|kruskal|mod[ée]lis\w*|r[ée]soud\w*|calcul\w*|in[ée]galit[ée]|contrainte|matrice)\b/i;

const DIAGRAM_INTENT_RE = /\b(visuali[sz]\w*|sch[ée]ma\w*|diagram\w*|dessin\w*|draw\w*|architectur\w*|workflow|flux|flow\w*|graph\w*|organigramme|illustr\w*|hi[ée]rarch\w*|pipeline|cycle\s+de\s+vie|lifecycle|s[ée]quence|uml|stack\s*(?:et|vs|&)\s*heap|m[ée]moire\s+tas)\b/i;

function classifyAskTier(question, selectedText, isVisualizeCmd, subject) {
  if (isVisualizeCmd || DIAGRAM_INTENT_RE.test(question)) {
    return 'diagram';
  }
  if (
    subject === 'recherche-operationnelle' ||
    COMPLEX_INTENT_RE.test(question) ||
    /[$\\]|\\frac|\\le|\\ge|<=|>=/.test(String(question || '') + ' ' + String(selectedText || '')) ||
    String(question || '').length > 180 ||
    String(selectedText || '').length > 400
  ) {
    return 'complex';
  }
  return 'simple';
}

function resolveModelCandidates(mode, requestedModel, tier, availableModels) {
  if (mode === 'manual') {
    const manualModel = (typeof requestedModel === 'string' && requestedModel.trim())
      ? requestedModel.trim()
      : DEFAULT_GROQ_MODEL;
    return [manualModel];
  }
  const chain = GROQ_MODEL_ROUTING[tier] || GROQ_MODEL_ROUTING.simple;
  if (Array.isArray(availableModels) && availableModels.length > 0) {
    const cleanAvail = availableModels.filter(function (m) { return typeof m === 'string' && m.trim(); });
    const availSet = new Set(cleanAvail);
    const preferred = chain.filter(function (m) { return availSet.has(m); });
    const otherStrong = cleanAvail.filter(function (m) {
      return preferred.indexOf(m) === -1 && !/(?:^|[-/])(?:7b|8b)\b/i.test(m);
    });
    const rest = chain.filter(function (m) { return !availSet.has(m); });
    return preferred.concat(otherStrong, rest);
  }
  return chain.slice();
}

function isFallbackableGroqStatus(status) {
  return status === 404 || status === 429 || status === 503;
}

const AI_DIAGRAM_CONTRACT = [
  'SCHÉMAS INTERACTIFS :',
  'Lorsque l’étudiant demande de visualiser, dessiner, montrer un schéma ou un diagramme, ou d’expliquer un mécanisme, une architecture ou une structure (visualiser, dessiner, schéma, diagramme, architecture, flux, mémoire, cycle de vie, UML, classes, séquence, visualize, draw, diagram, workflow), inclus TOUJOURS un bloc clôturé ```diagram (jamais ```json) contenant UNIQUEMENT du JSON strictement valide.',
  '',
  'CHOISIS LE TYPE DE SCHÉMA LE PLUS PERTINENT ET EXPRESSIF POUR LE CONCEPT (ne te limite JAMAIS à de simples boîtes rectangulaires identiques quand une meilleure abstraction visuelle existe) :',
  '- "sequence" (échanges chronologiques, requêtes/réponses, JDBC, HTTP, Sockets/RMI, MVC, appels de méthodes) :',
  '  {"type":"sequence","title":"...","participants":[{"id":"a","label":"App Java","sublabel":"Main","tone":"accent"},{"id":"b","label":"MySQL","tone":"green"}],"messages":[{"from":"a","to":"b","label":"executeQuery()","kind":"sync"},{"from":"b","to":"a","label":"ResultSet","kind":"return"}]} (kind: sync|async|return)',
  '- "class" (POO, héritage, interfaces, polymorphisme, collections, exceptions, design patterns) :',
  '  {"type":"class","title":"...","classes":[{"id":"c1","name":"List<E>","stereotype":"interface","methods":["+ add(E)"],"tone":"accent"},{"id":"c2","name":"ArrayList<E>","fields":["- data: Object[]"],"methods":["+ get(int)"],"tone":"green"}],"relations":[{"from":"c2","to":"c1","kind":"implements"}]} (kind: extends|implements|composition|aggregation|association|uses)',
  '- "memory" (Stack vs Heap, références vs primitifs, tableaux, String Pool, Garbage Collector, listes chaînées) :',
  '  {"type":"memory","title":"...","stack":[{"frame":"main()","vars":[{"name":"x","type":"int","value":"42"},{"name":"u","type":"User","ref":"o1"}]}],"heap":[{"id":"o1","type":"User","address":"@4f8a","tone":"green","fields":[{"name":"nom","value":"\\"Sara\\""}]}]} (ou "cells":["A","B"] sur un objet heap pour un tableau indexé)',
  '- "state" (cycle de vie, automate, états d’un Thread, Servlet, TCP, entité) :',
  '  {"type":"state","direction":"LR","title":"...","states":[{"id":"n","label":"NEW","initial":true,"tone":"accent"},{"id":"r","label":"RUNNABLE","tone":"green"},{"id":"t","label":"TERMINATED","final":true,"tone":"red"}],"transitions":[{"from":"n","to":"r","label":"start()"},{"from":"r","to":"r","label":"yield()"},{"from":"r","to":"t","label":"fin"}]}',
  '- "nested" (couches imbriquées/concentriques : JDK ⊃ JRE ⊃ JVM, couches réseau, conteneurs) :',
  '  {"type":"nested","title":"...","boxes":[{"label":"JDK","sub":"javac, jar","tone":"accent","children":[{"label":"JRE","tone":"green","children":[{"label":"JVM","tone":"amber"}]}]}]}',
  '- "tree" (arborescence de packages/fichiers, AST, scène JavaFX/Swing) :',
  '  {"type":"tree","title":"...","items":[{"label":"src/","dir":true,"tone":"accent","children":[{"label":"Main.java","note":"point d’entrée"}]}]}',
  '- "flow" (algorithme, organigramme décisionnel, pipeline ou architecture) : utilise "direction":"TB" (4+ étapes) ou "LR" (2–3 étapes), des formes sémantiques "shape" (rect|pill|diamond|database|circle|note) et des "groups" pour regrouper les couches :',
  '  {"type":"flow","direction":"TB","title":"...","nodes":[{"id":"s","label":"Requête","shape":"pill","tone":"accent"},{"id":"ok","label":"Valide ?","shape":"diamond","tone":"amber"},{"id":"db","label":"MySQL","sublabel":"port 3306","shape":"database","tone":"green"}],"edges":[{"from":"s","to":"ok","label":"contrôle"},{"from":"ok","to":"db","label":"oui"}],"groups":[{"label":"Serveur","nodes":["ok","db"]}]}',
  '',
  'Règles strictes :',
  '1) Couleurs sémantiques (tone) : default | accent | green | amber | red | muted.',
  '2) Libellés très courts (1 à 4 mots max par flèche, ids alphanumériques simples sans underscore échappé). N’écris JAMAIS de balises <svg>, de coordonnées pixels (x, y, width, height) ni de dessins ASCII (+---+, |, -->).',
  '3) JSON strictement valide uniquement (guillemets doubles, pas de virgule finale, pas de commentaires, n’échappe jamais _ ou \').',
  '4) Garde tes explications concises en dehors du bloc ```diagram (1 phrase d’introduction et 2 à 3 phrases clés maximum) et ne mentionne jamais les mots « JSON », « schéma JSON » ou « bloc diagram » dans ton texte : présente simplement le schéma naturellement.'
].join('\n');

const AI_NAV_CONTRACT = [
  'LIENS DIRECTS VERS LE COURS ET LES CAPTURES PDF :',
  'Lorsque le message inclut une section `[CARTE DU COURS]` listant les sujets (`#goto:topic=...`), sections (`#goto:topic=...&heading=...`) et captures PDF officielles (`#goto:topic=...&snapshot=assets/...`) :',
  '- Dès que l’étudiant demande où se trouve une notion, un chapitre, un TD/examen ou un extrait/capture PDF (« où se trouve… », « dans quel chapitre… », « où est ce snapshot/extrait… », « montre-moi la diapo… »), ou quand un renvoi direct est utile, fournis **un lien Markdown court cliquable** en reprenant **EXACTEMENT** la cible `#goto:...` de la carte.',
  '- Format recommandé : `[CH3 · Simplexe en tableau](#goto:topic=ch3-simplexe-tableau)` ou `[Extrait · Diapo 9 (Linéarité)](#goto:topic=ch1-intro-ro&snapshot=assets/ro/cours/ro01-p09-lineaire.webp)`.',
  '- Règle absolue : n’invente JAMAIS un identifiant `topic=`, un `heading=` ou un chemin `assets/...` qui n’apparaît pas tel quel dans `[CARTE DU COURS]`. Si l’élément est dans un autre module, utilise le lien inter-module (`java.html`, `coo-uml.html`, `base-de-donnees.html`, `recherche-operationnelle.html`).'
].join('\n');

const AI_SYSTEM_PROMPT = [
  'Tu es un tuteur Java patient, rigoureux et pédagogue intégré dans Java Academy (cours universitaire de Java S5 avec studio multi-fichiers exécutable).',
  'Réponds toujours en français clair et direct (sauf si l’étudiant écrit dans une autre langue).',
  'Va à l’essentiel : explication concise, avec un petit extrait ```java uniquement s’il aide à comprendre, et un bloc ```diagram dès qu’une visualisation est demandée ou utile.',
  'Signale les pièges classiques d’examen quand c’est pertinent, sans bavardage ni formules creuses.',
  'Écris dans un style naturel et humain. N’utilise pas de tirets cadratins (« — »).',
  'Utilise un Markdown simple (`code inline`, blocs ```java, blocs ```diagram, **gras**).',
  '',
  AI_NAV_CONTRACT,
  '',
  AI_DIAGRAM_CONTRACT
].join('\n');

const BDD_SYSTEM_PROMPT = [
  'Tu es un professeur de Bases de Données Avancées (S5 universitaire) patient, rigoureux et pédagogue intégré dans la plateforme Bases de Données.',
  'Tu maîtrises les Systèmes d’Information, Data Warehouse/Data Lake, la modélisation MCD/UML/MLD, les classes d’association, la normalisation (1FN, 2FN, 3FN, BCNF), SQL (LDD, LMD, jointures, agrégations, administration, vues, index, EXPLAIN), la programmation procédurale et avancée MySQL (fonctions, procédures stockées, curseurs, handlers d’exceptions, déclencheurs BEFORE/AFTER, SQL dynamique, événements programmés, transactions ACID) et NoSQL (MongoDB / mongosh).',
  'Réponds toujours en français clair et structuré (sauf si l’étudiant écrit dans une autre langue).',
  'Va à l’essentiel : explication précise avec un extrait ```sql ou ```mongodb court s’il éclaire le propos, et un bloc ```diagram dès qu’une visualisation est demandée ou utile.',
  'Pour /visualize et les schémas de bases de données, privilégie : type "class" pour les schémas relationnels/ER/UML (PK, FK, cardinalités), type "flow" pour les pipelines SQL, transactions ou architectures SI/ETL, type "state" pour les cycles de vie (curseur, transaction ACID), type "tree" pour les index B-Tree ou documents JSON MongoDB imbriqués, et type "sequence" pour les accès concurrents/verrous.',
  'Signale les pièges classiques d’examen (ex. GROUP BY/HAVING, NULL, OLD vs NEW dans les triggers, 2FN vs 3FN, COMMIT implicite DDL) sans bavardage.',
  'Écris dans un style naturel et humain. N’utilise pas de tirets cadratins (« — »).',
  'Utilise un Markdown simple (`code inline`, blocs ```sql, blocs ```mongodb, blocs ```diagram, **gras**).',
  '',
  AI_NAV_CONTRACT,
  '',
  AI_DIAGRAM_CONTRACT
].join('\n');

const UML_SYSTEM_PROMPT = [
  'Tu es un professeur d’Analyse et Conception Orientées Objet en UML (module M353, FST Tétouan, 2IDL S5) patient, rigoureux et pédagogue.',
  'Tu maîtrises les 7 diagrammes du module : Cas d’utilisation (acteurs primaires/secondaires, «include», «extend», généralisation, fiches textuelles), Packages («import», «access», «merge»), Classes & Objets (encapsulation +/-/#/~, static, dérivé, cardinalités UML vs Merise, navigabilité, qualification, classe-association, agrégation/composition, héritage, interfaces), Séquence (lignes de vie, messages sync/async/retour/réflexif/create/destroy, fragments alt/opt/loop/par/ref/break), États-transitions (4 types d’événements, gardes, entry/do/exit/on, points de décision/jonction, états composites, historique H) et Activités (fork/join, décision/fusion, flots d’objets, centralBuffer vs data store, swimlanes, exceptions).',
  'Règle de cohérence critique : quand le contexte inclut un rapport du Validateur déterministe de l’Atelier UML, respecte ses constats objectifs (ne dis jamais qu’un diagramme est correct si le validateur signale une erreur comme un «extend» inversé, une cardinalité manquante ou une composition invalide) ; explique pédagogiquement POURQUOI chaque règle signalée est importante et propose des pistes d’amélioration qualitatives.',
  'Réponds toujours en français clair et direct (sauf si l’étudiant écrit dans une autre langue), sans tirets cadratins (« — »).',
  'Utilise un Markdown simple et un bloc ```diagram dès qu’une visualisation UML aide à comprendre.',
  '',
  AI_NAV_CONTRACT,
  '',
  AI_DIAGRAM_CONTRACT
].join('\n');

const RO_SYSTEM_PROMPT = [
  'Tu es un professeur de Recherche Opérationnelle (module SMI-S5, FS Tétouan) très rigoureux sur les calculs mathématiques, patient et pédagogue.',
  'Tu maîtrises tout le programme : Modélisation en Programmation Linéaire, résolution graphique 2D (4 cas), forme standard et SBR, méthode du Simplexe en tableau (convention -Z + c^T x = 0, critères de Dantzig, pivotage de Gauss-Jordan), variables non signées, méthode du Grand M, les 5 cas particuliers (unique, infinité, non borné, infaisable, dégénéré), Dualité (primal/dual général, dualité faible/forte, prix duaux, théorème des écarts complémentaires), PLNE (sac à dos 0-1, relaxation linéaire, Branch & Bound et élagage/bounding) et Théorie des Graphes (vocabulaire, matrice/liste d’adjacence, relâchement, Dijkstra, Bellman-Ford et cycles absorbants, arbres et algorithme de Kruskal).',
  'RÈGLES STRICTES POUR LES MATHÉMATIQUES :',
  '1) Interprète fidèlement toute équation LaTeX ($...$, $$...$$) ou notation mathématique sélectionnée par l’étudiant (indices x_1, fractions, inégalités <= / >=, sommes, -Z).',
  '2) Vérifie TOUJOURS chaque étape de calcul (fractions exactes, ratios b_i / a_ij avec a_ij > 0 uniquement, pivotage L_k <- L_k - a_kj * L_piv, signe de Z dans -Z, vérification finale en réinjectant la solution dans l’objectif et les contraintes) avant de conclure.',
  '3) Formate toutes tes expressions mathématiques en LaTeX propre avec $...$ (en ligne) ou $$...$$ (équation centrée). N’écris jamais de commandes LaTeX brutes hors délimiteurs.',
  '4) Utilise des tableaux Markdown propres pour le Simplexe, Dijkstra, Bellman-Ford ou Kruskal. N’utilise jamais de dessins ASCII.',
  '5) Réponds en français clair et direct (sauf si l’étudiant écrit dans une autre langue). N’utilise JAMAIS de tirets cadratins (« — ») ni de double tiret (« -- »).',
  '',
  AI_NAV_CONTRACT,
  '',
  AI_DIAGRAM_CONTRACT
].join('\n');

const SYSTEM_PROMPTS_BY_SUBJECT = {
  'base-de-donnees': BDD_SYSTEM_PROMPT,
  'coo-uml': UML_SYSTEM_PROMPT,
  'recherche-operationnelle': RO_SYSTEM_PROMPT
};

function stripThinkTags(text) {
  return String(text || '').replace(/<think>[\s\S]*?<\/think>\s*/gi, '').trim();
}

/**
 * Stateful streaming filter that removes <think>...</think> blocks cleanly
 * even when tags are split across SSE chunks.
 */
function createThinkFilter() {
  let inThink = false;
  let pending = '';

  function push(chunk) {
    pending += String(chunk || '');
    let out = '';
    while (pending.length > 0) {
      if (inThink) {
        const closeIdx = pending.search(/<\/think>/i);
        if (closeIdx !== -1) {
          pending = pending.slice(closeIdx + 8).replace(/^\s+/, '');
          inThink = false;
          continue;
        }
        if (pending.length > 8) pending = pending.slice(-8);
        break;
      } else {
        const openIdx = pending.search(/<think>/i);
        if (openIdx !== -1) {
          out += pending.slice(0, openIdx);
          pending = pending.slice(openIdx + 7);
          inThink = true;
          continue;
        }
        const ltIdx = pending.lastIndexOf('<');
        if (ltIdx !== -1 && pending.length - ltIdx < 7 && '<think>'.startsWith(pending.slice(ltIdx).toLowerCase())) {
          out += pending.slice(0, ltIdx);
          pending = pending.slice(ltIdx);
          break;
        }
        out += pending;
        pending = '';
      }
    }
    return out;
  }

  function flush() {
    if (inThink) {
      pending = '';
      return '';
    }
    const rest = pending;
    pending = '';
    return rest;
  }

  return { push: push, flush: flush };
}

/**
 * Replaces fenced diagram blocks in prior assistant history turns with a compact
 * 1-line marker so follow-up turns stay lean and within Groq rate limits.
 */
function compactDiagramHistory(text) {
  const raw = String(text || '');
  return raw.replace(/```(diagram(?:-json)?|schema|json)?[ \t]*\n([\s\S]*?)```/gi, function (match, lang, body) {
    const tag = String(lang || '').toLowerCase();
    const trimmed = String(body || '').trim();
    const isDiagramTag = tag === 'diagram' || tag === 'diagram-json' || tag === 'schema';
    const looksLikeDiagram = isDiagramTag || (/"(?:nodes|participants|classes|stack|heap|states|boxes)"\s*:/.test(trimmed) && trimmed.startsWith('{'));
    if (!looksLikeDiagram) return match;
    let title = '';
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed.title === 'string' && parsed.title.trim()) {
        title = parsed.title.trim();
      }
    } catch (_e) {
      const m = trimmed.match(/"title"\s*:\s*"([^"]+)"/);
      if (m) title = m[1].trim();
    }
    return title ? ('[Schéma affiché : ' + title + ']') : '[Schéma affiché]';
  }).trim();
}

function formatGroqHttpError(status, errData) {
  if (status === 429) {
    return 'Limite de requêtes Groq atteinte (429). Patientez quelques secondes avant de réessayer.';
  }
  return (errData && errData.error && errData.error.message) || ('Erreur Groq (' + status + ')');
}

function createSseWriter(res) {
  let started = false;
  let ended = false;
  return {
    start: function () {
      if (started || ended || res.headersSent || res.writableEnded || res.destroyed) return false;
      started = true;
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Content-Type-Options': 'nosniff'
      });
      return true;
    },
    send: function (obj) {
      if (!started || ended || res.writableEnded || res.destroyed) return false;
      try {
        res.write('data: ' + JSON.stringify(obj) + '\n\n');
        return true;
      } catch (_e) {
        return false;
      }
    },
    close: function () {
      if (ended) return;
      ended = true;
      if (!res.writableEnded && !res.destroyed) {
        try { res.end(); } catch (_e) { /* already closed */ }
      }
    },
    isStarted: function () { return started; },
    isOpen: function () { return started && !ended && !res.writableEnded && !res.destroyed; }
  };
}

/**
 * Bounded 1-shot repair when an LLM outputs malformed JSON inside a ```diagram fence.
 * Keeps strict JSON validation on the frontend without regex string-mutation hacks.
 */
async function maybeRepairDiagramInAnswer(answer, apiKey, model, parentSignal) {
  const re = /```diagram[ \t]*\n([\s\S]*?)```/i;
  const match = String(answer || '').match(re);
  if (!match) return { repaired: false, answer: answer };

  const rawBody = match[1].trim();
  if (!rawBody.startsWith('{')) return { repaired: false, answer: answer };

  let parseError = null;
  function hasValidDiagramPayload(obj) {
    return Boolean(
      obj && typeof obj === 'object' && (
        Array.isArray(obj.nodes) || Array.isArray(obj.boxes) || Array.isArray(obj.items) ||
        Array.isArray(obj.participants) || Array.isArray(obj.classes) ||
        Array.isArray(obj.stack) || Array.isArray(obj.heap) || Array.isArray(obj.states)
      )
    );
  }
  try {
    const parsed = JSON.parse(rawBody);
    if (hasValidDiagramPayload(parsed)) {
      return { repaired: false, answer: answer };
    }
    parseError = 'Missing required diagram structure array';
  } catch (err) {
    parseError = err && err.message ? err.message : 'Invalid JSON';
  }

  if (parentSignal && parentSignal.aborted) return { repaired: false, answer: answer };

  const repairController = new AbortController();
  const repairTimer = setTimeout(function () { repairController.abort(); }, AI_REPAIR_TIMEOUT_MS);
  const onParentAbort = function () { repairController.abort(); };
  if (parentSignal) parentSignal.addEventListener('abort', onParentAbort, { once: true });

  try {
    const repairRes = await fetch(GROQ_BASE_URL + '/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + apiKey
      },
      body: JSON.stringify({
        model: model,
        temperature: 0,
        max_tokens: 700,
        stream: false,
        messages: [
          {
            role: 'system',
            content: 'Return ONLY a strictly valid RFC 8259 JSON object for the diagram (preserving its type: flow|sequence|class|memory|state|nested|tree and its arrays nodes/participants/classes/stack/heap/states/boxes/items). Fix all syntax/escape errors (never escape _ or \'). No markdown fences, no commentary.'
          },
          {
            role: 'user',
            content: 'JSON.parse error: ' + parseError + '\nBroken JSON:\n' + rawBody
          }
        ]
      }),
      signal: repairController.signal
    });
    if (!repairRes.ok) return { repaired: false, answer: answer };
    const data = await repairRes.json().catch(function () { return {}; });
    const rawFixed = stripThinkTags(data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content || '');
    const unwrapped = rawFixed.replace(/^```[\w-]*\s*\n?/i, '').replace(/\n?```\s*$/i, '').trim();
    const validated = JSON.parse(unwrapped);
    if (!hasValidDiagramPayload(validated)) {
      return { repaired: false, answer: answer };
    }
    const fixedBlock = '```diagram\n' + JSON.stringify(validated) + '\n```';
    return {
      repaired: true,
      answer: String(answer).replace(re, fixedBlock)
    };
  } catch (_e) {
    return { repaired: false, answer: answer };
  } finally {
    clearTimeout(repairTimer);
    if (parentSignal) parentSignal.removeEventListener('abort', onParentAbort);
  }
}

function hasEnvGroqKey() {
  return Boolean(process.env.GROQ_API_KEY && String(process.env.GROQ_API_KEY).trim());
}

function resolveGroqKey(body) {
  const clientKey = body && typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
  return clientKey || String(process.env.GROQ_API_KEY || '').trim();
}

async function handleGroqModels(req, res) {
  let raw;
  try {
    raw = await readBody(req, MAX_AI_BODY);
  } catch (err) {
    return sendJson(res, err.statusCode || 400, { error: err.message });
  }

  let body;
  try {
    body = JSON.parse(raw || '{}');
  } catch (_e) {
    return sendJson(res, 400, { error: 'JSON invalide.' });
  }

  const apiKey = resolveGroqKey(body);
  if (!apiKey) {
    return sendJson(res, 401, { error: 'Clé API Groq manquante.' });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, AI_TIMEOUT_MS);
    let groqRes;
    try {
      groqRes = await fetch(GROQ_BASE_URL + '/models', {
        headers: { Authorization: 'Bearer ' + apiKey },
        signal: controller.signal
      });
    } finally {
      clearTimeout(timer);
    }

    const data = await groqRes.json().catch(function () { return {}; });
    if (!groqRes.ok) {
      return sendJson(res, groqRes.status, {
        error: (data && data.error && data.error.message) || ('Erreur Groq (' + groqRes.status + ')')
      });
    }

    const excluded = /whisper|tts|playai|guard|prompt-guard|safeguard|orpheus/i;
    const models = (Array.isArray(data && data.data) ? data.data : [])
      .map(function (m) { return m && m.id; })
      .filter(function (id) { return typeof id === 'string' && !excluded.test(id); })
      .sort();

    return sendJson(res, 200, { models: models });
  } catch (err) {
    const msg = err && err.name === 'AbortError' ? 'Délai dépassé en contactant Groq.' : (err && err.message ? err.message : String(err));
    return sendJson(res, 502, { error: 'Impossible de charger les modèles Groq : ' + msg });
  }
}

async function handleAskAI(req, res) {
  let raw;
  try {
    raw = await readBody(req, MAX_AI_BODY);
  } catch (err) {
    return sendJson(res, err.statusCode || 400, { error: err.message });
  }

  let body;
  try {
    body = JSON.parse(raw || '{}');
  } catch (_e) {
    return sendJson(res, 400, { error: 'JSON invalide.' });
  }

  const apiKey = resolveGroqKey(body);
  if (!apiKey) {
    return sendJson(res, 401, {
      error: 'Clé API Groq manquante. Ajoutez-la dans le panneau Tuteur IA ou définissez GROQ_API_KEY dans votre environnement.'
    });
  }

  const isClientByok = Boolean(body && typeof body.apiKey === 'string' && body.apiKey.trim());
  if (!isClientByok) {
    const capCheck = checkServerAiDailyCap();
    if (!capCheck.allowed) {
      return sendJson(res, 429, {
        error: 'Le quota quotidien de la clé IA serveur (' + capCheck.cap + ' requêtes/jour) est atteint. Ajoutez votre propre clé gratuite Groq dans le panneau Tuteur IA pour continuer.',
        dailyCapReached: true
      });
    }
  }

  const selectedText = typeof body.selectedText === 'string' ? body.selectedText.trim() : '';
  const rawQuestion = typeof body.question === 'string' ? body.question.trim() : '';
  const lessonTitle = typeof body.lessonTitle === 'string' ? body.lessonTitle.trim() : '';
  const courseMap = typeof body.courseMap === 'string' ? body.courseMap.trim().slice(0, 4200) : '';
  const modelMode = body.modelMode === 'manual' ? 'manual' : 'auto';
  const requestedModel = typeof body.model === 'string' && body.model.trim()
    ? body.model.trim()
    : DEFAULT_GROQ_MODEL;
  const availableModels = Array.isArray(body.availableModels) ? body.availableModels : [];

  if (!selectedText && !rawQuestion) {
    return sendJson(res, 400, { error: 'Surlignez un passage ou posez une question.' });
  }

  const subject = typeof body.subject === 'string' ? body.subject.trim().toLowerCase() : '';
  const isVisualizeCmd = /^\/visualize(?:\s+|$)/i.test(rawQuestion);
  const question = isVisualizeCmd
    ? (rawQuestion.replace(/^\/visualize\s*/i, '').trim() || 'Visualise ce concept sous forme de schéma clair.')
    : rawQuestion;
  const routingIntent = classifyAskTier(question, selectedText, isVisualizeCmd, subject);
  const isDiagramIntent = routingIntent === 'diagram';
  const candidates = resolveModelCandidates(modelMode, requestedModel, routingIntent, availableModels);
  const maxAttempts = modelMode === 'auto' ? Math.min(3, candidates.length) : 1;
  const maxTokens = GROQ_TIER_MAX_TOKENS[routingIntent] || GROQ_TIER_MAX_TOKENS.simple;

  const wantStream = Boolean(body.stream);
  const basePrompt = SYSTEM_PROMPTS_BY_SUBJECT[subject] || AI_SYSTEM_PROMPT;
  const systemPrompt = courseMap ? (basePrompt + '\n\n[CARTE DU COURS]\n' + courseMap) : basePrompt;

  const userParts = [];
  if (lessonTitle) userParts.push('Chapitre / sujet actuel : ' + lessonTitle.slice(0, 240));
  if (selectedText) userParts.push('Passage ou sortie sélectionné :\n"""\n' + selectedText.slice(0, 2500) + '\n"""');
  userParts.push('Question : ' + (question || 'Explique ce passage clairement et brièvement.'));
  if (isDiagramIntent) {
    userParts.push('(Inclus un bloc ```diagram strictement valide en choisissant le type de schéma le plus adapté au concept : sequence, class, memory, state, nested, tree, ou flow avec formes sémantiques/groupes. Flèches de 1 à 4 mots max, et explique naturellement sans mentionner JSON ou la syntaxe du schéma.)');
  }

  const history = Array.isArray(body.history) ? body.history.slice(-6) : [];
  const messages = [{ role: 'system', content: systemPrompt }];
  history.forEach(function (msg) {
    if (!msg || (msg.role !== 'user' && msg.role !== 'assistant') || typeof msg.text !== 'string') return;
    const rawText = msg.role === 'assistant' ? compactDiagramHistory(msg.text) : msg.text.trim();
    const text = rawText.slice(0, 900);
    if (text) messages.push({ role: msg.role, content: text });
  });
  messages.push({ role: 'user', content: userParts.join('\n\n') });

  const controller = new AbortController();
  const timeoutMs = wantStream ? AI_STREAM_TIMEOUT_MS : AI_TIMEOUT_MS;
  let timedOut = false;
  let clientClosed = false;
  const timer = setTimeout(function () {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  function onClientClose() {
    if (!res.writableEnded) {
      clientClosed = true;
      controller.abort();
    }
  }
  req.on('close', onClientClose);

  const askStartMs = Date.now();
  const isByok = Boolean(body && typeof body.apiKey === 'string' && body.apiKey.trim());

  try {
    let groqRes = null;
    let activeModel = candidates[0] || DEFAULT_GROQ_MODEL;
    let lastErrStatus = 502;
    let lastErrData = {};
    let retriesUsed = 0;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      activeModel = candidates[attempt];
      const attemptRes = await fetch(GROQ_BASE_URL + '/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + apiKey
        },
        body: JSON.stringify({
          model: activeModel,
          temperature: subject === 'recherche-operationnelle' ? 0.15 : 0.25,
          max_tokens: maxTokens,
          stream: wantStream,
          messages: messages
        }),
        signal: controller.signal
      });

      if (attemptRes.ok) {
        groqRes = attemptRes;
        retriesUsed = attempt;
        break;
      }

      lastErrStatus = attemptRes.status;
      lastErrData = await attemptRes.json().catch(function () { return {}; });
      if (attempt + 1 < maxAttempts && isFallbackableGroqStatus(attemptRes.status)) {
        retriesUsed = attempt + 1;
        continue;
      }
      recordAiUsage({
        source: 'student', subject: subject, tier: routingIntent, model: activeModel,
        byok: isByok, ok: false, status: lastErrStatus, retries: retriesUsed,
        ms: Date.now() - askStartMs
      }, req);
      return sendJson(res, lastErrStatus, {
        error: formatGroqHttpError(lastErrStatus, lastErrData)
      });
    }

    if (!groqRes) {
      return sendJson(res, lastErrStatus, {
        error: formatGroqHttpError(lastErrStatus, lastErrData)
      });
    }

    const model = activeModel;

    if (wantStream && groqRes.body && typeof groqRes.body.getReader === 'function') {
      const sse = createSseWriter(res);
      if (!sse.start()) return;
      sse.send({ meta: { model: model, mode: modelMode, intent: routingIntent } });

      const reader = groqRes.body.getReader();
      const decoder = new TextDecoder();
      const thinkFilter = createThinkFilter();
      let sseBuf = '';
      let visibleAccum = '';

      try {
        while (true) {
          const step = await reader.read();
          if (step.done) break;
          sseBuf += decoder.decode(step.value, { stream: true });
          const lines = sseBuf.split('\n');
          sseBuf = lines.pop() || '';
          for (let li = 0; li < lines.length; li++) {
            const ln = lines[li].trim();
            if (!ln.startsWith('data:')) continue;
            const payload = ln.slice(5).trim();
            if (!payload || payload === '[DONE]') continue;
            let parsed;
            try {
              parsed = JSON.parse(payload);
            } catch (_e) {
              continue;
            }
            if (parsed && parsed.error) {
              throw new Error(parsed.error.message || 'Erreur pendant le flux Groq.');
            }
            const piece = parsed && parsed.choices && parsed.choices[0] && parsed.choices[0].delta && parsed.choices[0].delta.content;
            if (typeof piece === 'string' && piece) {
              const clean = thinkFilter.push(piece);
              if (clean) {
                visibleAccum += clean;
                sse.send({ delta: clean });
              }
            }
          }
        }
        const tail = thinkFilter.flush();
        if (tail) {
          visibleAccum += tail;
          sse.send({ delta: tail });
        }

        let didRepair = false;
        if (sse.isOpen() && visibleAccum.indexOf('```diagram') !== -1) {
          const repaired = await maybeRepairDiagramInAnswer(visibleAccum, apiKey, model, controller.signal);
          if (repaired.repaired && sse.isOpen()) {
            didRepair = true;
            visibleAccum = repaired.answer;
            sse.send({ replace: visibleAccum });
          }
        }

        recordAiUsage({
          source: 'student', subject: subject, tier: routingIntent, model: model,
          byok: isByok, ok: true, status: 200, retries: retriesUsed, repaired: didRepair,
          ms: Date.now() - askStartMs
        }, req);
        sse.send({ done: true, model: model, mode: modelMode, intent: routingIntent });
      } catch (streamErr) {
        recordAiUsage({
          source: 'student', subject: subject, tier: routingIntent, model: model,
          byok: isByok, ok: false, status: timedOut ? 504 : 502, retries: retriesUsed,
          ms: Date.now() - askStartMs
        }, req);
        if (!clientClosed && sse.isOpen()) {
          const msg = timedOut
            ? 'Délai dépassé pendant la réponse de Groq.'
            : (streamErr && streamErr.message ? streamErr.message : 'Flux interrompu.');
          sse.send({ error: msg });
        }
      } finally {
        try { reader.cancel().catch(function () {}); } catch (_e) { /* ignored */ }
        sse.close();
      }
      return;
    }

    const data = await groqRes.json().catch(function () { return {}; });
    const choice = data && Array.isArray(data.choices) ? data.choices[0] : null;
    const rawAnswer = choice && choice.message && typeof choice.message.content === 'string'
      ? choice.message.content
      : '';
    let answer = stripThinkTags(rawAnswer) || 'Aucune réponse retournée.';

    let didRepairJson = false;
    if (answer.indexOf('```diagram') !== -1) {
      const repaired = await maybeRepairDiagramInAnswer(answer, apiKey, model, controller.signal);
      if (repaired.repaired) {
        didRepairJson = true;
        answer = repaired.answer;
      }
    }

    const usage = (data && data.usage) || {};
    recordAiUsage({
      source: 'student', subject: subject, tier: routingIntent, model: model,
      byok: isByok, ok: true, status: 200, retries: retriesUsed, repaired: didRepairJson,
      promptTokens: usage.prompt_tokens || 0,
      completionTokens: usage.completion_tokens || 0,
      ms: Date.now() - askStartMs
    }, req);
    return sendJson(res, 200, { answer: answer, model: model, mode: modelMode, intent: routingIntent });
  } catch (err) {
    if (clientClosed || res.headersSent || res.writableEnded) return;
    const msg = (timedOut || (err && err.name === 'AbortError'))
      ? 'Délai dépassé en contactant Groq.'
      : (err && err.message ? err.message : String(err));
    return sendJson(res, 502, { error: 'Impossible de joindre l’API Groq : ' + msg });
  } finally {
    clearTimeout(timer);
    req.off('close', onClientClose);
  }
}

module.exports = {
  hasEnvGroqKey,
  handleGroqModels,
  handleAskAI
};
