/* ==========================================================================
   Java Academy — Utilitaires HTTP & serveur de fichiers statiques
   ========================================================================== */
'use strict';

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const zlib = require('zlib');
const { pipeline } = require('stream');

// Ressources texte compressées à la volée (cache mémoire par fichier + mtime).
const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.mjs', '.json', '.svg', '.webmanifest', '.wasm', '.txt', '.xml']);
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif', '.ico']);
const MAX_COMPRESS_BYTES = 2 * 1024 * 1024;
const compressCache = new Map();

function pickEncoding(header) {
  const h = String(header || '');
  if (/\bbr\b/.test(h)) return 'br';
  if (/\bgzip\b/.test(h)) return 'gzip';
  return null;
}

async function compressed(file, stat, enc) {
  const key = enc + ':' + file + ':' + stat.mtimeMs + ':' + stat.size;
  let buf = compressCache.get(key);
  if (!buf) {
    const raw = await fsp.readFile(file);
    buf = enc === 'br'
      ? zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } })
      : zlib.gzipSync(raw, { level: 6 });
    if (compressCache.size > 300) compressCache.delete(compressCache.keys().next().value);
    compressCache.set(key, buf);
  }
  return buf;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

const BLOCKED_ROOT_FILES = new Set([
  'server.js', 'package.json', 'package-lock.json', 'export-reviews.sh',
  'Dockerfile', '.dockerignore', 'docker-compose.yml', 'railway.json', 'render.yaml', 'wrangler.toml', 'DEPLOY.md'
]);
const BLOCKED_TOP_DIRS = new Set(['server', 'scripts', 'desktop', 'resources', 'node_modules', '.git', '.data', 'db', 'functions', 'admin', 'reviews-exports', 'dist']);

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(body);
}

function readBody(req, limit) {
  return new Promise(function (resolve, reject) {
    const chunks = [];
    let size = 0;
    let done = false;
    req.on('data', function (chunk) {
      if (done) return;
      size += chunk.length;
      if (size > limit) {
        done = true;
        const err = new Error('Corps de requête trop volumineux.');
        err.statusCode = 413;
        reject(err);
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', function () {
      if (!done) resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', function (err) {
      if (!done) reject(err);
    });
  });
}

function createStaticHandler(rootDir) {
  const ROOT = path.resolve(rootDir);

  return async function handleStatic(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendJson(res, 405, { error: 'Méthode non autorisée.' });
      return;
    }

    let pathname;
    try {
      pathname = decodeURIComponent((req.url || '/').split('?')[0]);
    } catch (_e) {
      sendJson(res, 400, { error: 'URL invalide.' });
      return;
    }

    if (pathname === '/') pathname = '/index.html';
    const target = path.normalize(path.join(ROOT, pathname));

    // Empêche toute sortie du dossier de l'application
    if (target !== ROOT && !target.startsWith(ROOT + path.sep)) {
      sendJson(res, 403, { error: 'Accès interdit.' });
      return;
    }

    // Ne pas exposer les fichiers sensibles ni les répertoires internes
    const rel = path.relative(ROOT, target);
    const segments = rel ? rel.split(path.sep) : [];
    const base = path.basename(target);
    if (
      (segments.length === 1 && BLOCKED_ROOT_FILES.has(base)) ||
      (segments.length > 0 && BLOCKED_TOP_DIRS.has(segments[0])) ||
      segments.some(function (seg) { return seg.startsWith('.'); })
    ) {
      sendJson(res, 404, { error: 'Introuvable.' });
      return;
    }

    try {
      const stat = await fsp.stat(target);
      if (stat.isDirectory()) {
        const index = path.join(target, 'index.html');
        const content = await fsp.readFile(index);
        res.writeHead(200, { 'Content-Type': MIME['.html'], 'Content-Length': content.length });
        res.end(req.method === 'HEAD' ? undefined : content);
        return;
      }
      const ext = path.extname(target).toLowerCase();
      const type = MIME[ext] || 'application/octet-stream';
      const isFont = ext === '.woff2' || ext === '.woff';
      // Moteur MySQL WebAssembly : gros fichiers, dossier versionné.
      const isEngine = segments[0] === 'vendor' && segments[1] === 'mysql-wasm';
      const headers = {
        'Content-Type': type,
        'Content-Length': stat.size,
        'Cache-Control': isFont || isEngine ? 'public, max-age=31536000, immutable'
          : IMAGE_EXT.has(ext) || (ext === '.svg' && segments[0] === 'assets') ? 'public, max-age=86400'
          : 'no-cache',
        'X-Content-Type-Options': 'nosniff',
        ETag: 'W/"' + stat.size.toString(16) + '-' + Math.round(stat.mtimeMs).toString(16) + '"'
      };
      if (req.headers['if-none-match'] === headers.ETag) {
        res.writeHead(304, { ETag: headers.ETag, 'Cache-Control': headers['Cache-Control'] });
        res.end();
        return;
      }
      // Isolation inter-origine, exigée par MySQL WebAssembly (SharedArrayBuffer).
      if (rel === 'base-de-donnees.html') headers['Cross-Origin-Opener-Policy'] = 'same-origin';
      if (rel === 'base-de-donnees.html' || ext === '.js' || ext === '.mjs') {
        headers['Cross-Origin-Embedder-Policy'] = 'require-corp';
      }
      let file = target;
      if (isEngine) {
        headers['Access-Control-Allow-Origin'] = '*';
        headers['Cross-Origin-Resource-Policy'] = 'cross-origin';
        headers.Vary = 'Accept-Encoding';
        if (/\bbr\b/.test(req.headers['accept-encoding'] || '')) {
          const compressed = await fsp.stat(target + '.br').catch(function () { return null; });
          if (compressed) {
            file = target + '.br';
            headers['Content-Encoding'] = 'br';
            headers['Content-Length'] = compressed.size;
          }
        }
      }
      const enc = !isEngine && COMPRESSIBLE.has(ext) && stat.size > 1024 && stat.size <= MAX_COMPRESS_BYTES
        ? pickEncoding(req.headers['accept-encoding']) : null;
      if (enc) {
        const body = await compressed(target, stat, enc);
        headers['Content-Encoding'] = enc;
        headers['Content-Length'] = body.length;
        headers.Vary = 'Accept-Encoding';
        res.writeHead(200, headers);
        res.end(req.method === 'HEAD' ? undefined : body);
        return;
      }
      res.writeHead(200, headers);
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      // pipeline ferme le fichier si le client abandonne le téléchargement.
      pipeline(fs.createReadStream(file), res, function () {});
    } catch (_e) {
      sendJson(res, 404, { error: 'Ressource introuvable.' });
    }
  };
}

module.exports = {
  MIME,
  sendJson,
  readBody,
  createStaticHandler
};
