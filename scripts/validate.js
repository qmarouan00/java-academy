#!/usr/bin/env node
/* Valide tous les exemples des chapitres : compilation + exécution + sortie attendue. */
'use strict';
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const vm = require('vm');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
globalThis.window = globalThis;

const JAVA_DATA_DIR = path.join(ROOT, 'data', 'java');
const files = process.argv.slice(2).length
  ? process.argv.slice(2)
  : fs.readdirSync(JAVA_DATA_DIR).filter(f => /^chapter\d+\.js$/.test(f)).sort((a, b) => parseInt(a.slice(7)) - parseInt(b.slice(7)));

for (const f of files) {
  const code = fs.readFileSync(path.join(JAVA_DATA_DIR, f), 'utf8');
  vm.runInThisContext(code, { filename: f });
}

function stripJavaHeader(code) {
  const imports = [];
  const body = [];
  String(code).replace(/\r\n?/g, '\n').split('\n').forEach(line => {
    if (/^\s*package\s+[\w.]+\s*;\s*$/.test(line)) return;
    if (/^\s*import\s+(?:static\s+)?[\w.*]+\s*;\s*$/.test(line)) { imports.push(line.trim()); return; }
    body.push(line);
  });
  return { imports, body: body.join('\n') };
}
function stripTopLevelPublic(code) {
  return code.replace(/^public(\s+(?:(?:abstract|final|sealed|non-sealed)\s+)*(?:class|interface|enum|record)\b)/gm, '$1');
}
function mergeSources(list) {
  let mainIdx = list.findIndex(f => f.name === 'Main.java');
  if (mainIdx === -1) mainIdx = 0;
  const ordered = [list[mainIdx]].concat(list.filter((_f, i) => i !== mainIdx));
  const imports = [];
  const bodies = [];
  ordered.forEach((file, index) => {
    const h = stripJavaHeader(file.content);
    h.imports.forEach(imp => { if (!imports.includes(imp)) imports.push(imp); });
    let body = h.body.trim();
    if (index > 0) body = stripTopLevelPublic(body);
    bodies.push('// ===== ' + file.name + ' =====\n' + body);
  });
  return (imports.length ? imports.join('\n') + '\n\n' : '') + bodies.join('\n\n') + '\n';
}

function run(cmd, args, opts = {}) {
  return new Promise(resolve => {
    const child = spawn(cmd, args, { stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '', stderr = '', timedOut = false;
    child.stdout.on('data', d => { stdout += d; });
    child.stderr.on('data', d => { stderr += d; });
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, opts.timeout || 10000);
    child.on('error', err => { clearTimeout(timer); resolve({ code: null, stdout, stderr: stderr + String(err), timedOut }); });
    child.on('close', code => { clearTimeout(timer); resolve({ code, stdout, stderr, timedOut }); });
    if (opts.input) child.stdin.write(opts.input);
    child.stdin.end();
  });
}

function norm(s) { return String(s == null ? '' : s).replace(/\r\n/g, '\n').replace(/\s+$/, ''); }

function isSwingGuiSource(src) {
  const clean = String(src || '')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ')
    .replace(/"(?:\\.|[^"\\])*"/g, '""');
  return /^\s*import\s+(?:static\s+)?javax\.swing\b/m.test(clean) ||
    /\b(?:javax\.swing\.J(?:Frame|Dialog|Panel|OptionPane|Window)|new\s+(?:JFrame|JDialog|Frame)\s*\(|JOptionPane\.show|SwingUtilities\.invokeLater\s*\(|extends\s+(?:JFrame|JDialog|JPanel|Frame)\b)/.test(clean);
}

async function validateExample(ex, ch) {
  const id = ex.id || '?';
  if (ex.strict === false || ex.skip) return { id, ch, status: 'skip' };
  const list = [{ name: 'Main.java', content: ex.code || '' }]
    .concat(Array.isArray(ex.extraFiles) ? ex.extraFiles.map(f => ({ name: f.name, content: f.code || '' })) : []);
  const source = mergeSources(list);
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'ja-val-'));
  try {
    await fsp.writeFile(path.join(dir, 'Main.java'), source, 'utf8');
    const isGui = Boolean(ex.gui) || isSwingGuiSource(source);
    const javacArgs = isGui
      ? ['-proc:none', '--release', '17', '-encoding', 'UTF-8', '-d', dir, path.join(dir, 'Main.java')]
      : ['-proc:none', '-encoding', 'UTF-8', '-d', dir, path.join(dir, 'Main.java')];
    const comp = await run('javac', javacArgs, { timeout: 20000 });
    if (comp.code !== 0) {
      return { id, ch, status: 'COMPILE_ERROR', detail: (comp.stdout + comp.stderr).slice(0, 1500), source };
    }
    if (isGui) {
      // Les exemples Swing/AWT s'exécutent en WebAssembly (CheerpJ) côté navigateur :
      // on vérifie la compilation Java 17 et l'empaquetage JAR exécutable.
      const jarPath = path.join(dir, 'app.jar');
      const jarRes = await run('jar', ['cfe', jarPath, 'Main', '-C', dir, '.'], { timeout: 15000 });
      if (jarRes.code !== 0) {
        return { id, ch, status: 'JAR_ERROR', detail: (jarRes.stdout + jarRes.stderr).slice(0, 1200), source };
      }
      return { id, ch, status: 'OK' };
    }
    const exec = await run('java', ['-Xmx256m', '-Dfile.encoding=UTF-8', '-Dstdout.encoding=UTF-8', '-Dstderr.encoding=UTF-8', '-cp', dir, 'Main'], { timeout: 9000, input: ex.stdin || '' });
    if (exec.code !== 0 || exec.timedOut) {
      return { id, ch, status: 'RUNTIME_ERROR', detail: ('exit ' + exec.code + (exec.timedOut ? ' TIMEOUT' : '') + '\n' + exec.stderr).slice(0, 1200), stdout: exec.stdout, source };
    }
    if (ex.expected != null) {
      if (norm(exec.stdout) !== norm(ex.expected)) {
        return { id, ch, status: 'MISMATCH', detail: 'ACTUEL:\n' + exec.stdout + '\nATTENDU:\n' + ex.expected, source };
      }
      return { id, ch, status: 'OK' };
    }
    return { id, ch, status: 'OK_NO_EXPECTED', detail: exec.stdout.slice(0, 400), source };
  } finally {
    fsp.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

(async () => {
  const chapters = globalThis.JAVA_ACADEMY_CHAPTERS || [];
  const tasks = [];
  for (const ch of chapters) {
    for (const t of ch.topics || []) {
      for (const ex of t.examples || []) tasks.push({ ex, ch: ch.id });
    }
  }
  console.log('Chapitres chargés :', chapters.map(c => c.id + ' (' + c.topics.length + ' sujets)').join(', '));
  console.log('Exemples à valider :', tasks.length);

  const results = [];
  let cursor = 0;
  async function worker() {
    while (cursor < tasks.length) {
      const i = cursor++;
      const { ex, ch } = tasks[i];
      const r = await validateExample(ex, ch);
      results[i] = r;
      const mark = r.status === 'OK' ? 'OK  ' : r.status === 'OK_NO_EXPECTED' ? 'OK? ' : 'FAIL';
      console.log(mark + ' ' + ch + ' / ' + r.id + (r.status === 'OK_NO_EXPECTED' ? ' (pas de expected)' : '') + (r.status.startsWith('OK') ? '' : ' → ' + r.status));
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);

  const failures = results.filter(r => !r.status.startsWith('OK') && r.status !== 'skip');
  const noExpected = results.filter(r => r.status === 'OK_NO_EXPECTED');
  console.log('\n===== RÉSUMÉ =====');
  console.log('OK :', results.filter(r => r.status === 'OK').length, '| OK sans expected :', noExpected.length, '| Échecs :', failures.length);
  if (noExpected.length) {
    noExpected.forEach(r => console.log('  (sans expected) ' + r.id + '\n' + r.detail));
  }
  if (failures.length) {
    console.log('\n===== ÉCHECS DÉTAILLÉS =====');
    failures.forEach(r => console.log('\n### ' + r.ch + ' / ' + r.id + ' [' + r.status + ']\n' + r.detail));
    process.exitCode = 1;
  }
})();
