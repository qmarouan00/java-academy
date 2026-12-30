/* ==========================================================================
   Télécharge le moteur MySQL WebAssembly (paquet npm « mysql-wasm », GPL-2.0)
   dans vendor/mysql-wasm/<version>/ et prépare des copies Brotli.
   Les binaires ne sont pas versionnés : lancé au build Docker, ou à la main
   avec « node server/fetch-mysql-wasm.js ».
   ========================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const VERSION = '0.4.0';
const URL_TGZ = 'https://registry.npmjs.org/mysql-wasm/-/mysql-wasm-' + VERSION + '.tgz';
const SHA512 = 's2Jse8HtUa9W5iV63AzrUtdHEZHKOlCX6fvbb/bcPfmI7b0WGxAfljgtY8ZzYEYvAoKI9xohv8pGuKR1hcfXVQ==';
const DEST = path.join(__dirname, '..', 'vendor', 'mysql-wasm', VERSION);
const WANTED = /^(package\.json|LICENSE.*|src\/.*\.mjs|dist\/browser\/mysqld\.js|dist\/(mysqld\.wasm|assets\.data|datadir\.data)|dist\/licenses\/.*)$/;

async function download() {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(URL_TGZ);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      if (attempt >= 3) throw err;
      await new Promise(function (r) { setTimeout(r, attempt * 2000); });
    }
  }
}

/** Lecture minimale d'une archive tar (format ustar produit par npm). */
function untar(tar, onFile) {
  for (let offset = 0; offset + 512 <= tar.length;) {
    const header = tar.subarray(offset, offset + 512);
    const field = function (start, length) {
      return header.subarray(start, start + length).toString('utf8').replace(/\0.*$/s, '');
    };
    if (!field(0, 100)) break;
    const prefix = field(345, 155);
    const name = (prefix ? prefix + '/' : '') + field(0, 100);
    const size = parseInt(field(124, 12).trim() || '0', 8);
    const type = field(156, 1);
    if (type === '' || type === '0') onFile(name, tar.subarray(offset + 512, offset + 512 + size));
    offset += 512 + Math.ceil(size / 512) * 512;
  }
}

async function main() {
  const marker = path.join(DEST, '.complete');
  if (fs.existsSync(marker)) return;
  const tgz = await download();
  if (crypto.createHash('sha512').update(tgz).digest('base64') !== SHA512) {
    throw new Error('Empreinte SHA-512 inattendue pour ' + URL_TGZ);
  }
  untar(zlib.gunzipSync(tgz), function (name, data) {
    const rel = name.replace(/^package\//, '');
    if (!WANTED.test(rel) || rel.includes('..')) return;
    const file = path.join(DEST, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, data);
    if (/\.(wasm|data|js|mjs)$/.test(rel)) {
      fs.writeFileSync(file + '.br', zlib.brotliCompressSync(data, {
        params: {
          [zlib.constants.BROTLI_PARAM_QUALITY]: 9,
          [zlib.constants.BROTLI_PARAM_SIZE_HINT]: data.length
        }
      }));
    }
  });
  fs.writeFileSync(marker, VERSION + '\n');
  console.log('MySQL WebAssembly ' + VERSION + ' prêt dans ' + DEST);
}

main().catch(function (err) {
  console.error('Téléchargement de MySQL WebAssembly impossible :', err.message);
  process.exit(1);
});
