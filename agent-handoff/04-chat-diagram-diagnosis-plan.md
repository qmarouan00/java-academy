# Chat Interactive Diagrams — Diagnosis & Stabilization Plan

> **Branch:** `feat/ai-chat-diagrams`
> **Scope:** AI Tutor (`POST /api/ask`, `js/ai-tutor.js`, `js/markdown.js`, `js/diagram.js`, `css/styles.css`, `index.html`)
> **Purpose:** Complete post-mortem of every error, bug, real LLM failure response, and root cause observed while upgrading the Java Academy AI Tutor to render dynamic SVG diagrams — plus a concrete P0–P2 fix plan.

---

## 1. Timeline & Observed Symptoms

| Stage | What the user saw | Root cause | Status |
|---|---|---|---|
| **Pass 1** | "Nothing is showed up, and sometimes it prints JSON" | Weak/contradictory system prompt; parser only accepted strict ```` ```diagram ```` + strict `JSON.parse`; `pos: { x, y }` crashed `layoutFlow`; `display: flex` + conflicting `min-width`/`max-width` broke `<svg>` sizing in narrow chat. | Mostly fixed in Pass 2 |
| **Pass 2** | Chatbot returned `"Impossible d’afficher ce schéma (JSON invalide)."` and printed raw JSON | Real LLM output contained Markdown-escaped underscores (`"id":"instance\_creation"`), which is illegal in RFC 8259 JSON (`SyntaxError: Bad escaped character in JSON`). | Fixed in Pass 3 |
| **Pass 3** | Visualized **once**, then **stopped responding** on subsequent messages | Streaming/lifecycle bugs in `server.js` + `js/ai-tutor.js`: `ERR_STREAM_WRITE_AFTER_END` risk on stream error, no client-side `AbortController` timeout (leaving `isBusy = true` forever), `server.requestTimeout` (30s) < SSE timeout (45s), and full diagram JSON resent in `history` triggering Groq rate limits / hangs. | **OPEN (P0)** |

---

## 2. Real LLM Responses & Console Errors Captured

### 2.1 Actual LLM Response That Failed JSON Parsing (Polymorphism Test)

```text
Bonjour, je suis heureux de vous aider à comprendre la fonctionnalité de polymorphisme dans Java.

Pour visualiser comment le polymorphisme fonctionne, voici un exemple simple de bloc diagramme JSON strictement valide :

```diagram
{"direction":"TB","title":"Polymorphisme en Java","nodes":[{"id":"polymorphisme","label":"Polymorphisme","tone":"default"},{"id":"abstraction","label":"Abstraction","tone":"default"},{"id":"implementations","label":"Implementations","tone":"default"},{"id":"instance\_creation","label":"Création d'instance","tone":"default"}],"edges":[{"from":"polymorphisme","to":"abstraction","label":"Polymorphisme est une abstraction de classes","tone":"default"},{"from":"abstraction","to":"implementations","label":"Les classes abstraites peuvent être implémentées par différentes classes","tone":"default"},{"from":"implementations","to":"instance\_creation","label":"Les instances d'une classe abstraite peuvent être créées par différentes classes implémentantes","tone":"default"}]}
```
```

**Issues visible in this single real-world response:**
1. **Illegal JSON escape `\_`** in `"instance\_creation"` (caused `JSON.parse` to throw `Bad escaped character in JSON`).
2. **Verbose edge labels** (`"Les classes abstraites peuvent être implémentées par différentes classes"` — 70+ chars) which produce overly wide edge pills inside a 360–440px chat column.
3. **Extra/ignored keys on edges** (`"tone": "default"` on edge objects — harmless, but wastes output tokens).
4. **Chatty meta-commentary** ("voici un exemple simple de bloc diagramme JSON strictement valide") leaking prompt terminology into the user-facing response.

### 2.2 Other Common LLM Output Variants Observed / Reproduced

| Variant | Example | Failure mode before fix |
|---|---|---|
| Wrong fence tag | ```` ```json\n{"direction":"LR","nodes":[...]}\n``` ```` | Printed as raw JSON code block instead of SVG. |
| Leading language word | ```` ```diagram\njson\n{...}\n``` ```` | `trimmed.charAt(0) === '{'` failed → printed raw JSON. |
| Same-line / trailing fence | ```` ```diagram {"nodes":[...]}``` ```` or ```` }``` ```` | Fence parser missed closing tag → `"Schéma incomplet (bloc non fermé)"`. |
| Bare JSON (no backticks) | Paragraph starting directly with `{"direction":"TB", ...}` | Rendered as raw `<p>{...}</p>` text. |
| Trailing commas / comments | `{"nodes":[{"id":"a",},] // comment}` | `JSON.parse()` threw → printed raw JSON. |
| Pixel coordinates `pos` | `"pos": { "x": 100, "y": 50 }` | `n.pos.col` was `undefined` → `layers[undefined].push()` crashed `layoutFlow`. |
| Graph schema aliases | `source`/`target`, `links`, `connections`, `name`/`title`, `direction: "TD"` | Edges silently dropped or wrong orientation. |
| Reasoning model `<think>` tags | `<think>...</think>` from `qwen/qwen3-32b` | Consumed token budget and polluted chat output. |

### 2.3 Browser Console Error Captured

```text
Security Error: Content at http://127.0.0.1:3333/ may not load or link to file:///.
```

- **Origin:** `js/lsp-client.js:8` (`const VIRTUAL_ROOT = 'file:///workspace';`) used by Monaco/LSP virtual document URIs in Firefox.
- **Impact on chat diagrams:** None (unrelated noise, though worth noting so it isn't mistaken for a diagram error).

---

## 3. Deep-Dive Bug Inventory (Open & Fixed)

### P0 — Critical Bugs Causing Chat to Stop Responding

#### BUG-01: `isBusy` permanent lockup (no client timeout or cancel)
- **File:** `js/ai-tutor.js` (`requestAsk` L335–389, `askFromPanel` L425–492)
- **Cause:** `askFromPanel` sets `isBusy = true; els.sendBtn.disabled = true;` and guards future calls with `if (isBusy) return;`. `requestAsk` calls `fetch('/api/ask')` and `while (true) { await reader.read(); }` with **no `AbortController` timeout** and **no Cancel button**. If the SSE connection stalls, hangs, or drops silently, `isBusy` stays `true` forever and the chat appears completely dead.
- **Secondary bug:** Clicking **Effacer** (`#ai-btn-clear`, L572) clears `chatHistory = []` but does **not** abort any in-flight request or reset `isBusy = false`.

#### BUG-02: `ERR_STREAM_WRITE_AFTER_END` on mid-stream server error
- **File:** `server.js` (`handleAskAI` L630–705)
- **Cause:** Inside the SSE branch:
  ```js
  try {
    while (true) { const step = await reader.read(); ... }
  } finally {
    clearTimeout(timer);
    res.end();
  }
  ```
  There is no `catch` inside the SSE block. If `reader.read()` throws (e.g. Groq aborts or network resets), `finally` calls `res.end()`, then the exception propagates to the outer `catch (err)` (L701) which calls `sendJson(res, 502, ...)` on an already-ended response!
- **Secondary bug:** No `req.on('close', () => controller.abort())` listener, so aborted browser tabs leave upstream Groq fetches dangling.

#### BUG-03: Server `requestTimeout` (30s) conflicts with SSE timeout (45s)
- **File:** `server.js` (L604 vs L820)
- **Cause:** `server.requestTimeout = 30000` kills the HTTP connection at 30s, whereas `handleAskAI` sets the SSE `AbortController` timer to `45000ms`. Slow Groq responses get abruptly cut off by Node without an error frame.

#### BUG-04: Diagram JSON bloat in multi-turn `history`
- **File:** `js/ai-tutor.js` (L437), `server.js` (L594–599)
- **Cause:** After turn 1 renders a diagram, the full raw JSON block is stored in `chatHistory` and sent back in `history` on turn 2 (`msg.text.trim().slice(0, 1200)`). Combined with the longer `AI_SYSTEM_PROMPT` and `max_tokens: 1500`:
  - Inflates prompt tokens on every follow-up turn.
  - Can trip Groq free-tier TPM/RPM rate limits (HTTP 429) on turn 2.
  - Biases smaller models into repeating broken JSON on follow-up turns even when the user asks a normal text question.

#### BUG-05: SSE `emitCleanDelta()` index drift when `<think>` closes
- **File:** `server.js` (L644–656)
- **Cause:** `emitCleanDelta` strips `<think>...</think>` and compares `visible.length > emittedLen`. If any whitespace or prefix existed *before* `<think>` or if a partial `<thi` tag arrives split across two chunks (`<thi` then `nk>`), `emittedLen` can drift and duplicate or swallow characters.

---

### P1 — UX & Rendering Polish Bugs

#### BUG-06: Long edge labels stretch SVG width excessively
- **File:** `js/diagram.js` (`renderPill`, `layoutFlow`)
- **Cause:** When an LLM ignores brevity and outputs a 65-character edge label (like the polymorphism example above), `renderPill` renders a single huge unwrapped line, pushing the SVG width past 900px even in `TB` mode.
- **Fix idea:** Wrap or truncate edge pill text cleanly (e.g. max ~28 chars with tooltip `<title>` for full text) AND reinforce 1–4 word edge labels in the prompt.

#### BUG-07: Model leaks prompt wording ("bloc diagramme JSON strictement valide")
- **File:** `server.js` (`AI_DIAGRAM_CONTRACT`, `userParts`)
- **Cause:** The dynamic user-turn hint `(Instruction : inclus obligatoirement un bloc \`\`\`diagram avec du JSON strictement valide...)` causes smaller models to echo "voici un bloc diagramme JSON strictement valide" in their reply.
- **Fix idea:** Instruct the model never to mention JSON or the diagram format in its explanation; just present the visual naturally ("Voici un schéma du polymorphisme :").

#### BUG-08: No diagram inspect/expand action in compact chat
- **File:** `js/markdown.js`, `js/ai-tutor.js`, `css/styles.css`
- **Cause:** In the docked/floating chat panel (~360–440px wide), multi-branch diagrams can still feel cramped. Adding a lightweight click-to-expand / zoom modal (or "Agrandir" button in `.diagram-head`) lets students inspect any generated diagram at full resolution.

#### BUG-09: `desktop/dist/` out of sync
- **File:** `desktop/dist/`
- **Cause:** `desktop/scripts/sync-web.mjs` has not been run yet on this branch (`desktop/dist/js/diagram.js` does not exist yet). Anyone testing the Tauri desktop build won't see any of the diagram changes.

---

### Already Fixed on `feat/ai-chat-diagrams` (Verified by 13 Unit Tests)

- `js/markdown.js`: Intercepts ```` ```diagram ````, ```` ```diagram-json ````, ```` ```schema ````, ```` ```json ```` (schema-matched only), untagged fences, same-line/trailing fences, and bare `{ ... }` diagram JSON.
- `js/markdown.js`: `sanitizeRelaxedJson()` strips invalid Markdown escapes (`\_`, `\'`, `\-`, `\*`), smart quotes, `//` and `/* */` comments, trailing commas, and literal newlines inside strings.
- `js/markdown.js`: Streaming placeholder (`.diagram-pending` → `"Génération du schéma…"`) for unclosed fences while `streaming: true`, and clean `.diagram-fallback` + copyable code block on unrecoverable malformed JSON.
- `js/diagram.js`: Supports `sublabel`/`subtitle`/`description`, `source`/`target`, `links`/`connections`, `direction: "TD"` → `"TB"`, label-based edge lookup, auto-registered missing edge endpoints, safe `pos` (`col`/`row` integers only), and `aspect-ratio` + `--dg-w`/`--dg-min-w` CSS custom properties.
- `css/styles.css`: `.diagram-canvas` switched to `display: block; overflow-x: auto;` and `flex-shrink: 0` added to `.ai-msg` and `.diagram-svg`.

---

## 4. Recommended Stabilization Plan (Execution Order)

### Step 1 — Eliminate Chat Hangs & Stream Errors (P0)
1. **In `server.js` (`/api/ask`):**
   - Wrap the SSE reader loop in its own `try / catch / finally`: on error, if `!res.writableEnded`, write `data: {"error":"..."}\n\n` before `res.end()`, and `return` so the outer `catch` never calls `sendJson()` after headers are sent.
   - Wire `req.on('close', () => controller.abort())` to clean up aborted client requests.
   - Align timeouts: set `server.requestTimeout = 60000` (or `0` for SSE routes) and keep `AI_TIMEOUT_MS = 30000`.
   - Consider defaulting `stream: false` (reliable single JSON response with `"Réflexion en cours…"`) OR keeping SSE only after Step 1's error handling + client timeout are verified. *(Note: non-streaming JSON is dramatically simpler and immune to half-closed SSE streams if Groq hiccups.)*
2. **In `js/ai-tutor.js`:**
   - Add a client-side `AbortController` with a 35s timeout on `requestAsk` (and store `activeAbortController` so **Stop** / **Effacer** / **Close** can cancel cleanly and always reset `isBusy = false`).
   - Handle `evt.error` frames in the SSE parser by throwing `new Error(evt.error)` so the error renders inside `.ai-msg.is-error` instead of silently hanging.
   - Add a `finally` safeguard guaranteeing `isBusy = false` and `els.sendBtn.disabled = false` under every exit path.

### Step 2 — Compact History & Tighten System Prompt (P1)
1. **Compact past diagrams in `history`** (in `js/ai-tutor.js` and/or `server.js`):
   - Before sending `history` to Groq, replace any ```` ```diagram ... ``` ```` (or diagram JSON) block in past assistant messages with a 1-line summary: `[Schéma affiché : <title>]`.
   - Keeps follow-up turns tiny, fast, and within Groq free-tier rate limits.
2. **Tighten `AI_DIAGRAM_CONTRACT` in `server.js`:**
   - Explicitly forbid mentioning JSON / schema / syntax in the prose explanation.
   - Enforce short edge labels (1–4 words) and simple alphanumeric node IDs (`app`, `dm`, `db`).
   - Lower `max_tokens` back to `1000` (plenty for a 4–6 node diagram + concise explanation, faster and less likely to hit rate limits).

### Step 3 — Diagram Readability & Desktop Sync (P2)
1. **Edge pill max-width / wrapping** in `js/diagram.js` so accidentally long edge labels never blow out the SVG width.
2. **Sync Tauri assets:** run `node desktop/scripts/sync-web.mjs` if desktop builds are used.

---

## 5. Verification Protocol

1. **Automated checks:**
   ```bash
   node --check server.js js/diagram.js js/markdown.js js/ai-tutor.js
   npm run test:diagram
   npm run test:api
   ```
2. **Live multi-turn manual test (after restarting `node server.js` + `Ctrl+Shift+R`):**
   - **Turn 1 (diagram):** `"Visualise comment un client Java JDBC se connecte à MySQL"` → SVG renders cleanly with no raw JSON and no prompt-leak wording.
   - **Turn 2 (normal follow-up):** `"Quel est le rôle de PreparedStatement ?"` → responds within a few seconds with concise text/Java code (does **not** hang, does **not** dump JSON).
   - **Turn 3 (second diagram):** `"Dessine le cycle de vie d'un Thread en Java"` → second SVG renders cleanly.
   - **Turn 4 (error recovery):** Temporarily enter an invalid API key or disconnect network → clear error message appears and the Send button immediately re-enables.

---

## 6. Modified Files Map (`feat/ai-chat-diagrams`)

| File | Role |
|---|---|
| `server.js` | System prompt (`AI_DIAGRAM_CONTRACT`), diagram-intent boost, `<think>` stripping, `/api/ask` SSE + JSON handler |
| `js/markdown.js` | Fenced & bare diagram JSON interception, `sanitizeRelaxedJson()`, streaming placeholder, `try/catch` fallback |
| `js/diagram.js` | Hardened JSON normalization (`sublabel`, aliases, safe `pos`), `aspect-ratio` + CSS var SVG sizing |
| `js/ai-tutor.js` | Streaming chat request/render loop, `JA.AI.renderMessage` |
| `css/styles.css` | `.diagram-block`, `.diagram-head`, `.diagram-pending`, `.diagram-fallback`, `.diagram-canvas` (`display: block`), `.ai-prose .diagram-svg` |
| `index.html` | Added `"Schéma"` quick-prompt chip in `#ai-panel` |
| `scripts/chat-diagram-test.js` | 13 automated unit/integration tests (`npm run test:diagram`) |
| `package.json` | Added `"test:diagram"` script |
