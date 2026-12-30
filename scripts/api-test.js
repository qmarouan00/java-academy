#!/usr/bin/env node
/* Teste l'API locale /api/run (mono-fichier, multi-fichiers, chemins, limites). */
'use strict';
const { spawn } = require('child_process');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PORT = 3400 + Math.floor(Math.random() * 400);
const BASE = 'http://127.0.0.1:' + PORT;

let passed = 0;
let failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('OK   ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail ? ' :: ' + detail : '')); }
}

async function post(body, urlPath) {
  const res = await fetch(BASE + (urlPath || '/api/run'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return { status: res.status, json: await res.json() };
}

async function waitForHealth(child) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error('Le serveur s’est arrêté avant d’être prêt.');
    try {
      const res = await fetch(BASE + '/api/health');
      if (res.ok) return await res.json();
    } catch (_e) { /* pas encore prêt */ }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Délai dépassé en attendant /api/health.');
}

(async () => {
  const child = spawn(process.execPath, [path.join(ROOT, 'server.js')], {
    cwd: ROOT,
    env: Object.assign({}, process.env, { PORT: String(PORT), HOST: '127.0.0.1', TEST_SECRET_ENV_LEAK: 'SECRET_SHOULD_NOT_LEAK' }),
    stdio: ['ignore', 'ignore', 'pipe']
  });
  let stderr = '';
  child.stderr.on('data', (d) => { stderr += d; });

  try {
    const health = await waitForHealth(child);
    check('GET /api/health expose multiFile', health.ok === true && health.multiFile === true, JSON.stringify(health));
    if (!health.local) {
      console.log('\nJDK indisponible — tests d’exécution ignorés.');
      return;
    }

    // Ancien format mono-fichier
    let r = await post({ source: 'public class Main { public static void main(String[] a){ System.out.println("hi"); } }' });
    check('mono-fichier historique', r.status === 200 && r.json.stdout.trim() === 'hi' && r.json.mainClass === 'Main', JSON.stringify(r));

    // Multi-fichiers avec packages : détection automatique de la classe principale
    r = await post({ files: [
      { path: 'src/app/Main.java', content: 'package app;\nimport util.Msg;\npublic class Main { public static void main(String[] a){ System.out.println(Msg.hello()); } }' },
      { path: 'src/util/Msg.java', content: 'package util;\npublic class Msg { public static String hello(){ return "from util"; } }' }
    ] });
    check('multi-fichiers + packages (main auto)', r.status === 200 && r.json.stdout.trim() === 'from util' && r.json.mainClass === 'app.Main', JSON.stringify(r));

    // mainClass explicite
    const twoMains = [
      { path: 'Main.java', content: 'public class Main { public static void main(String[] a){ System.out.println("main"); } }' },
      { path: 'tools/Tool.java', content: 'package tools;\npublic class Tool { public static void main(String[] a){ System.out.println("tool"); } }' }
    ];
    r = await post({ mainClass: 'tools.Tool', files: twoMains });
    check('mainClass explicite', r.status === 200 && r.json.stdout.trim() === 'tool' && r.json.mainClass === 'tools.Tool', JSON.stringify(r));

    // activeFile
    r = await post({ activeFile: 'tools/Tool.java', files: twoMains });
    check('activeFile comme classe principale', r.status === 200 && r.json.stdout.trim() === 'tool' && r.json.mainClass === 'tools.Tool', JSON.stringify(r));

    // Entrée standard
    r = await post({ files: [{ path: 'Main.java', content: 'import java.util.*;\npublic class Main { public static void main(String[] a){ Scanner s=new Scanner(System.in); System.out.println("Hello "+s.nextLine()); } }' }], stdin: 'Amina' });
    check('stdin transmis', r.status === 200 && r.json.stdout.trim() === 'Hello Amina', JSON.stringify(r));

    // Erreur de compilation : chemins temporaires nettoyés
    r = await post({ files: [{ path: 'src/foo/Bad.java', content: 'package foo;\npublic class Bad { int x = ; }' }] });
    check('erreur de compilation nettoyée', r.status === 200 && r.json.compileOutput.includes('Bad.java') && !r.json.compileOutput.includes('/tmp/java-academy-'), JSON.stringify(r));

    // Erreur d’exécution : pas de chemin temporaire dans stderr
    r = await post({ files: [{ path: 'Main.java', content: 'public class Main { public static void main(String[] a){ throw new RuntimeException("boom"); } }' }] });
    const st = r.json.stderr || '';
    check('stderr d’exécution nettoyé', r.status === 200 && r.json.exitCode !== 0 && !st.includes('java-academy-'), JSON.stringify(r));

    // Répertoire de travail = racine du projet (accès aux ressources)
    r = await post({ files: [
      { path: 'ma/fst/Main.java', content: 'package ma.fst;\npublic class Main { public static void main(String[] a) throws Exception { System.out.println(new String(java.nio.file.Files.readAllBytes(java.nio.file.Paths.get("data.txt"))).trim()); } }' },
      { path: 'data.txt', content: 'hello-cwd' }
    ] });
    check('cwd = racine du projet', r.status === 200 && r.json.stdout.trim() === 'hello-cwd', JSON.stringify(r));

    // Sécurité des chemins
    r = await post({ files: [{ path: '../evil.java', content: 'x' }] });
    check('chemin ../ rejeté', r.status === 400, JSON.stringify(r));

    r = await post({ files: [{ path: 'a/../b/Main.java', content: 'public class Main{}' }] });
    check('segment .. rejeté', r.status === 400, JSON.stringify(r));

    r = await post({ files: [{ path: 'README.md', content: 'hello' }] });
    check('projet sans fichier .java rejeté', r.status === 400, JSON.stringify(r));

    r = await post({ files: Array.from({ length: 61 }, (_, i) => ({ path: 'F' + i + '.java', content: 'class F' + i + '{}' })) });
    check('plus de 60 fichiers rejeté', r.status === 400, JSON.stringify(r));

    r = await post({ source: '   ' });
    check('source vide rejetée', r.status === 400, JSON.stringify(r));

    // Doublons de chemins : le premier gagne
    r = await post({ files: [
      { path: 'Main.java', content: 'public class Main { public static void main(String[] a){ System.out.println("1"); } }' },
      { path: 'Main.java', content: 'broken' }
    ] });
    check('chemin dupliqué ignoré', r.status === 200 && r.json.stdout.trim() === '1', JSON.stringify(r));

    // Isolation environnement (SEC-06) : aucun secret serveur visible via System.getenv()
    r = await post({ source: 'public class Main { public static void main(String[] a){ System.out.println(String.valueOf(System.getenv("TEST_SECRET_ENV_LEAK"))); } }' });
    check('variables d’environnement serveur isolées (SEC-06)', r.status === 200 && r.json.stdout.trim() === 'null', JSON.stringify(r));

    // /api/compile-jar : limite MAX_SOURCE sur source mono-fichier
    const hugeSrc = 'public class Main { public static void main(String[] a){} /* ' + 'x'.repeat(330 * 1024) + ' */ }';
    r = await post({ source: hugeSrc }, '/api/compile-jar');
    check('compile-jar source > 320 Ko rejetée (413)', r.status === 413, JSON.stringify(r));

    // /api/compile-jar + /api/gui-jar : compilation JAR + plages HTTP RFC 9110
    r = await post({ source: 'public class Main { public static void main(String[] a){ System.out.println("gui"); } }' }, '/api/compile-jar');
    check('compile-jar produit un JAR valide', r.status === 200 && r.json.ok === true && typeof r.json.jarUrl === 'string' && r.json.jarSize > 100, JSON.stringify(r));
    if (r.json && r.json.jarUrl) {
      const jarSize = r.json.jarSize;
      const g200 = await fetch(BASE + r.json.jarUrl);
      check('gui-jar GET 200 taille exacte', g200.status === 200 && (await g200.arrayBuffer()).byteLength === jarSize);

      const rPrefix = await fetch(BASE + r.json.jarUrl, { headers: { Range: 'bytes=0-15' } });
      check('gui-jar Range bytes=0-15 → 206', rPrefix.status === 206 && rPrefix.headers.get('content-range') === 'bytes 0-15/' + jarSize);

      const rSuffix = await fetch(BASE + r.json.jarUrl, { headers: { Range: 'bytes=-16' } });
      const expSuffix = 'bytes ' + (jarSize - 16) + '-' + (jarSize - 1) + '/' + jarSize;
      check('gui-jar RFC 9110 suffix Range bytes=-16 → 206', rSuffix.status === 206 && rSuffix.headers.get('content-range') === expSuffix, rSuffix.headers.get('content-range'));

      const rEmpty = await fetch(BASE + r.json.jarUrl, { headers: { Range: 'bytes=-' } });
      check('gui-jar Range bytes=- → 416', rEmpty.status === 416, String(rEmpty.status));

      const rOob = await fetch(BASE + r.json.jarUrl, { headers: { Range: 'bytes=999999-' } });
      check('gui-jar Range hors bornes → 416', rOob.status === 416, String(rOob.status));
    }

    const rBadId = await fetch(BASE + '/api/gui-jar/..%2Fserver.js');
    check('gui-jar ID invalide rejeté (400)', rBadId.status === 400, String(rBadId.status));

    const rMissing = await fetch(BASE + '/api/gui-jar/' + '0'.repeat(32) + '.jar');
    check('gui-jar ID expiré/inconnu → 404', rMissing.status === 404, String(rMissing.status));
  } catch (err) {
    failed++;
    console.log('FAIL ' + (err && err.message ? err.message : err));
    if (stderr) console.log(stderr);
  } finally {
    child.kill('SIGKILL');
  }

  console.log('\nRésumé API : ' + passed + ' OK, ' + failed + ' échec(s)');
  process.exit(failed ? 1 : 0);
})();
