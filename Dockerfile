# ============================================================================
# Java Academy — Full Docker Image for Railway (Node 22 + JDK 21 + Eclipse jdtls)
# ============================================================================
FROM node:22-bookworm-slim AS node-bin

FROM eclipse-temurin:21-jdk-noble

ENV DEBIAN_FRONTEND=noninteractive \
    PORT=8080 \
    HOST=0.0.0.0 \
    JDTLS_BIN=/opt/jdtls/bin/jdtls \
    CORS_ORIGINS=https://soufianeech.github.io

# Copier le binaire Node.js 22 (serveur zéro dépendance)
COPY --from=node-bin /usr/local/bin/node /usr/local/bin/node

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    python3 \
    tar \
  && rm -rf /var/lib/apt/lists/*

# Installer Eclipse JDT Language Server (jdtls)
# Version figée : 1.61.0 est la dernière release testée qui démarre sur JDK 21
# (1.62+ et les snapshots exigent un JDK plus récent).
RUN mkdir -p /opt/jdtls && \
    curl -fsSL "https://download.eclipse.org/jdtls/milestones/1.61.0/jdt-language-server-1.61.0-202609031315.tar.gz" \
    | tar -xz -C /opt/jdtls && \
    chmod +x /opt/jdtls/bin/jdtls

# Générer une archive AppCDS (Shared Class Data) + un dossier -data modèle pré-initialisé
RUN node -e ' \
  const fs = require("fs"); \
  const path = require("path"); \
  const { spawn } = require("child_process"); \
  const { pathToFileURL } = require("url"); \
  const jar = fs.readdirSync("/opt/jdtls/plugins").find(f => /^org\.eclipse\.equinox\.launcher_.*\.jar$/.test(f)); \
  fs.mkdirSync("/tmp/cds-ws", { recursive: true }); \
  fs.mkdirSync("/tmp/cds-cfg", { recursive: true }); \
  fs.mkdirSync("/opt/jdtls/template-data", { recursive: true }); \
  const p = spawn("java", [ \
    "-Declipse.application=org.eclipse.jdt.ls.core.id1", \
    "-Dosgi.bundles.defaultStartLevel=4", \
    "-Declipse.product=org.eclipse.jdt.ls.core.product", \
    "-Dosgi.sharedConfiguration.area=/opt/jdtls/config_linux", \
    "-Dosgi.sharedConfiguration.area.readOnly=true", \
    "-Dosgi.configuration.area=/tmp/cds-cfg", \
    "-Dlog.protocol=true", \
    "-Dlog.level=ERROR", \
    "-Xms128m", \
    "-Xmx512m", \
    "-XX:ArchiveClassesAtExit=/opt/jdtls/jdtls.jsa", \
    "--add-modules=ALL-SYSTEM", \
    "--add-opens", "java.base/java.util=ALL-UNNAMED", \
    "--add-opens", "java.base/java.lang=ALL-UNNAMED", \
    "-jar", "/opt/jdtls/plugins/" + jar, \
    "-configuration", "/tmp/cds-cfg", \
    "-data", "/opt/jdtls/template-data" \
  ], { stdio: ["pipe", "pipe", "inherit"] }); \
  function send(msg) { const b = Buffer.from(JSON.stringify(msg)); p.stdin.write("Content-Length: " + b.length + "\r\n\r\n"); p.stdin.write(b); } \
  let buf = Buffer.alloc(0); let stage = 0; \
  p.stdout.on("data", (c) => { \
    buf = Buffer.concat([buf, c]); \
    while (true) { \
      const e = buf.indexOf("\r\n\r\n"); if (e === -1) break; \
      const m = /Content-Length:\s*(\d+)/i.exec(buf.subarray(0, e).toString()); if (!m) { buf = buf.subarray(e + 4); continue; } \
      const len = Number(m[1]); if (buf.length < e + 4 + len) break; \
      const obj = JSON.parse(buf.subarray(e + 4, e + 4 + len).toString()); buf = buf.subarray(e + 4 + len); \
      if (obj.id === 1 && stage === 0) { stage = 1; send({ jsonrpc: "2.0", method: "initialized", params: {} }); setTimeout(() => send({ jsonrpc: "2.0", id: 2, method: "shutdown", params: null }), 1500); } \
      else if (obj.id === 2 && stage === 1) { stage = 2; send({ jsonrpc: "2.0", method: "exit", params: null }); } \
    } \
  }); \
  send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { processId: null, rootUri: pathToFileURL("/tmp/cds-ws").href, capabilities: {} } }); \
  setTimeout(() => { p.kill("SIGKILL"); process.exit(1); }, 45000).unref(); \
  p.on("exit", (code) => { fs.rmSync("/tmp/cds-ws", { recursive: true, force: true }); fs.rmSync("/tmp/cds-cfg", { recursive: true, force: true }); fs.rmSync("/opt/jdtls/template-data/.metadata/.lock", { force: true }); process.exit(code || 0); }); \
' && ls -lh /opt/jdtls/jdtls.jsa && du -sh /opt/jdtls/template-data

RUN useradd -m appuser
WORKDIR /app

COPY --chown=appuser:appuser package.json server.js projects.json index.html java.html base-de-donnees.html reviews.html gui-sandbox.html favicon.ico manifest.webmanifest coi-sw.js ./
COPY --chown=appuser:appuser server ./server
COPY --chown=appuser:appuser css ./css
COPY --chown=appuser:appuser js ./js
COPY --chown=appuser:appuser data ./data
COPY --chown=appuser:appuser assets ./assets
COPY --chown=appuser:appuser vendor ./vendor

# Moteur MySQL WebAssembly (exécuté dans le navigateur, non versionné)
RUN node server/fetch-mysql-wasm.js

RUN mkdir -p /app/.data /home/appuser/.cache && \
    chown -R appuser:appuser /app/.data /home/appuser/.cache /opt/jdtls

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${PORT}/api/health" || exit 1

# Fix mounted Railway Volume (/app/.data) ownership at boot, then drop privileges while preserving PATH, JAVA_HOME & JDTLS_BIN
CMD ["sh", "-c", "mkdir -p /app/.data && chown -R appuser:appuser /app/.data && exec setpriv --reuid=appuser --regid=appuser --clear-groups -- node server.js"]
