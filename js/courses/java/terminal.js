/* ==========================================================================
   Terminal Java Interactif — Shell projet connecté au vrai JDK (javac/java),
   au système de fichiers virtuel de l'IDE, aux arguments CLI et à Monaco.
   ========================================================================== */
(function (JA) {
  'use strict';

  const esc = JA.escapeHtml;
  const HISTORY_KEY = 'java-academy:term-history:v1';
  const MAX_HISTORY = 120;
  const MAX_ENTRIES = 180;

  const COMMANDS = [
    'javac', 'java', 'run', 'ls', 'll', 'tree', 'pwd', 'cat', 'open', 'edit',
    'touch', 'mkdir', 'mv', 'rm', 'grep', 'wc', 'stdin', 'args', 'classes',
    'reset', 'clear', 'help'
  ];

  function loadHistory() {
    try {
      const raw = JA.auth && JA.auth.readScoped
        ? JA.auth.readScoped(localStorage, HISTORY_KEY)
        : localStorage.getItem(HISTORY_KEY);
      const parsed = JSON.parse(raw || '[]');
      return Array.isArray(parsed) ? parsed.slice(-MAX_HISTORY) : [];
    } catch (_e) { return []; }
  }

  function saveHistory(list) {
    try {
      const payload = JSON.stringify(list.slice(-MAX_HISTORY));
      if (JA.auth && JA.auth.writeScoped) JA.auth.writeScoped(localStorage, HISTORY_KEY, payload);
      else localStorage.setItem(HISTORY_KEY, payload);
    } catch (_e) { /* quota */ }
  }

  /** Transforme les références `File.java:42` ou `(File.java:42)` en liens cliquables vers Monaco. */
  function linkifyJavaRefs(text) {
    const safe = esc(String(text || ''));
    return safe.replace(/\b([A-Za-z0-9_./-]+\.java):(\d+)(?::(\d+))?/g, function (match, file, line, col) {
      return '<button type="button" class="jterm-link" data-jump-file="' + file + '" data-jump-line="' + line + '" data-jump-col="' + (col || '1') + '" title="Aller à ' + file + ':' + line + '">' + match + '</button>';
    });
  }
  JA.linkifyJavaRefs = linkifyJavaRefs;

  function resolveProjectFile(rawPath) {
    const order = JA.state.filesOrder || [];
    const clean = JA.cleanPath(rawPath);
    if (!clean) return null;
    if (order.indexOf(clean) !== -1) return clean;
    const withSrc = 'src/' + clean;
    if (order.indexOf(withSrc) !== -1) return withSrc;
    const lower = clean.toLowerCase();
    return order.find(function (p) {
      return p.toLowerCase() === lower || p.toLowerCase().endsWith('/' + lower);
    }) || null;
  }

  function buildAsciiTree() {
    const folders = new Set(JA.state.folders || []);
    const files = (JA.state.filesOrder || []).slice().sort();
    const root = { dirs: new Map(), files: [] };

    function ensureDir(dirPath) {
      if (!dirPath) return root;
      const parts = dirPath.split('/');
      let cur = root;
      for (let i = 0; i < parts.length; i++) {
        if (!cur.dirs.has(parts[i])) cur.dirs.set(parts[i], { dirs: new Map(), files: [] });
        cur = cur.dirs.get(parts[i]);
      }
      return cur;
    }

    Array.from(folders).sort().forEach(ensureDir);
    files.forEach(function (f) {
      const dir = JA.dirName(f);
      ensureDir(dir).files.push(JA.baseName(f));
    });

    const lines = [(JA.state.projectName || 'projet-java') + '/'];
    function walk(node, prefix) {
      const dirs = Array.from(node.dirs.entries()).sort(function (a, b) { return a[0].localeCompare(b[0]); });
      const entries = dirs.map(function (d) { return { kind: 'dir', name: d[0], node: d[1] }; })
        .concat(node.files.map(function (f) { return { kind: 'file', name: f }; }));
      entries.forEach(function (ent, idx) {
        const last = idx === entries.length - 1;
        const branch = last ? '└── ' : '├── ';
        lines.push(prefix + branch + ent.name + (ent.kind === 'dir' ? '/' : ''));
        if (ent.kind === 'dir') walk(ent.node, prefix + (last ? '    ' : '│   '));
      });
    }
    walk(root, '');
    return lines.join('\n');
  }

  JA.createJavaTerminal = function (api) {
    const outEl = JA.$('#jterm-output');
    const inputEl = JA.$('#jterm-input');
    const promptEl = JA.$('#jterm-prompt');
    const suggestEl = JA.$('#jterm-suggest');
    const panelEl = JA.$('#java-terminal');

    let history = loadHistory();
    let histCursor = history.length;
    let histDraft = '';
    let busy = false;

    function promptText() {
      return (JA.state.projectName || 'java-demo') + ' $';
    }

    function updatePrompt() {
      if (promptEl) promptEl.textContent = promptText();
    }

    function scrollBottom() {
      if (outEl) outEl.scrollTop = outEl.scrollHeight;
    }

    function prune() {
      if (!outEl) return;
      while (outEl.children.length > MAX_ENTRIES) outEl.removeChild(outEl.firstChild);
    }

    function appendHtml(html) {
      if (!outEl) return;
      const div = document.createElement('div');
      div.className = 'jterm-entry';
      div.innerHTML = html;
      outEl.appendChild(div);
      prune();
      scrollBottom();
    }

    function echo(cmd) {
      return '<div class="jterm-cmd-line"><span class="jterm-cmd-prompt">' + esc(promptText()) + '</span><span class="jterm-cmd-text">' + esc(cmd) + '</span></div>';
    }

    function printBanner() {
      const ver = JA.runtime.localJavaVersion || (JA.state.settings && JA.state.settings.provider === 'judge0' ? 'Judge0 CE · JDK 17' : 'Java Studio');
      appendHtml(
        '<div class="jterm-banner">' +
          esc(ver) + ' · <code>help</code> pour les commandes' +
        '</div>'
      );
      updatePrompt();
    }

    function clearOutput() {
      if (outEl) outEl.innerHTML = '';
      hideSuggestions();
    }

    function hideSuggestions() {
      if (!suggestEl) return;
      suggestEl.hidden = true;
      suggestEl.innerHTML = '';
    }

    function showSuggestions(items) {
      if (!suggestEl) return;
      if (!items.length) { hideSuggestions(); return; }
      suggestEl.hidden = false;
      suggestEl.innerHTML = items.slice(0, 14).map(function (it) {
        return '<button type="button" class="jterm-suggest-chip" data-jterm-pick="' + esc(it) + '">' + esc(it) + '</button>';
      }).join('');
    }

    function renderRunOutput(res, isCompileOnly) {
      const parts = [];
      if (!res || !res.ok || !res.result) {
        const msg = (res && res.error && res.error.message) ? res.error.message : 'Exécution impossible.';
        parts.push('<div class="jterm-error">' + esc(msg) + '</div>');
        return parts.join('');
      }
      const r = res.result;
      const t = r.timeMs != null ? (' (' + JA.formatTime(r.timeMs) + ')') : '';
      if (r.compileOutput) {
        const cls = r.exitCode !== 0 ? 'jterm-error' : 'jterm-meta is-warn';
        parts.push('<pre class="jterm-pre ' + cls + '">' + linkifyJavaRefs(r.compileOutput) + '</pre>');
      }
      if (isCompileOnly) {
        if (r.exitCode === 0) {
          const list = Array.isArray(r.compiledClasses) && r.compiledClasses.length
            ? (' → ' + r.compiledClasses.join(', '))
            : '';
          parts.push('<div class="jterm-meta is-ok">Compilation réussie' + esc(list) + esc(t) + '</div>');
        } else {
          parts.push('<div class="jterm-error">Échec de compilation (code ' + esc(String(r.exitCode)) + ')' + esc(t) + '</div>');
        }
        return parts.join('');
      }
      if (r.stdout) {
        parts.push('<pre class="jterm-pre">' + linkifyJavaRefs(r.stdout) + '</pre>');
      }
      if (r.stderr) {
        parts.push('<pre class="jterm-pre jterm-error">' + linkifyJavaRefs(r.stderr) + '</pre>');
      }
      if (r.timedOut) {
        parts.push('<div class="jterm-error">Processus interrompu : délai dépassé' + esc(t) + '</div>');
      } else if (r.exitCode === 0) {
        parts.push('<div class="jterm-meta is-ok">Terminé avec le code 0' + (r.mainClass ? ' · ' + esc(r.mainClass) : '') + esc(t) + '</div>');
      } else {
        parts.push('<div class="jterm-error">Terminé avec le code ' + esc(String(r.exitCode)) + esc(t) + '</div>');
      }
      return parts.join('');
    }

    function printHelp() {
      const lines = [
        'Commandes du terminal Java :',
        '  javac                     Compiler tout le projet et afficher les diagnostics',
        '  java [Classe] [args...]   Compiler et exécuter avec arguments String[] args',
        '  java Main a b < f.txt     Rediriger un fichier du projet vers System.in',
        '  run [args...]             Exécuter la classe principale active avec args',
        '  java -version             Afficher la version du JDK et le statut LSP',
        '  ls [dossier] / ll         Lister les fichiers et dossiers du projet',
        '  tree                      Afficher l’arborescence du projet',
        '  cat <fichier>             Afficher le contenu numéroté d’un fichier',
        '  open <fichier>            Ouvrir un fichier dans l’éditeur Monaco',
        '  touch <fichier>           Créer un fichier (auto-scaffold si .java)',
        '  mkdir <dossier>           Créer un dossier / package',
        '  mv <source> <dest>        Renommer ou déplacer un fichier',
        '  rm <fichier>              Supprimer un fichier du projet',
        '  grep <motif> [fichier]    Rechercher dans le projet (liens cliquables)',
        '  wc [fichier]              Compter lignes, mots et octets',
        '  args [valeurs... | clear] Voir ou définir les arguments CLI par défaut',
        '  stdin [texte... | clear]  Voir ou définir l’entrée System.in',
        '  classes                   Lister classes, interfaces, records et méthodes',
        '  reset / clear / help      Restaurer le projet / effacer / aide',
        'Raccourcis : Tab (complétion) · ↑/↓ (historique) · Ctrl+C · Ctrl+L'
      ];
      return '<pre class="jterm-pre">' + esc(lines.join('\n')) + '</pre>';
    }

    async function runCommand(raw) {
      const line = String(raw || '').trim();
      hideSuggestions();
      if (!line) {
        appendHtml(echo(''));
        return;
      }
      if (JA.track) {
        const cmdTok = line.split(/\s+/)[0].toLowerCase().slice(0, 24);
        JA.track('java.terminal', 'cmd', { meta: cmdTok });
      }
      if (!history.length || history[history.length - 1] !== line) {
        history.push(line);
        if (history.length > MAX_HISTORY) history = history.slice(-MAX_HISTORY);
        saveHistory(history);
      }
      histCursor = history.length;
      histDraft = '';

      const tokens = JA.parseCliArgs ? JA.parseCliArgs(line) : line.split(/\s+/);
      const cmd = (tokens[0] || '').toLowerCase();
      const rest = tokens.slice(1);

      if (cmd === 'clear' || cmd === 'cls') { clearOutput(); return; }
      if (cmd === 'help' || cmd === '?') { appendHtml(echo(line) + printHelp()); return; }
      if (cmd === 'pwd') {
        appendHtml(echo(line) + '<pre class="jterm-pre">/workspace/' + esc(JA.state.projectName || 'java-demo') + '</pre>');
        return;
      }
      if (cmd === 'tree') {
        appendHtml(echo(line) + '<pre class="jterm-pre">' + esc(buildAsciiTree()) + '</pre>');
        return;
      }
      if (cmd === 'ls' || cmd === 'll') {
        const dirFilter = rest[0] ? JA.cleanPath(rest[0]) : '';
        const prefix = dirFilter ? (dirFilter + '/') : '';
        const files = (JA.state.filesOrder || []).filter(function (f) { return !dirFilter || f.startsWith(prefix) || f === dirFilter; });
        const mains = new Set((JA.listMainClasses ? JA.listMainClasses() : []).map(function (m) { return m.path; }));
        if (!files.length) {
          appendHtml(echo(line) + '<div class="jterm-meta">Aucun fichier' + (dirFilter ? ' dans « ' + esc(dirFilter) + ' »' : '') + '.</div>');
          return;
        }
        const rows = files.map(function (f) {
          const content = JA.state.codeByFile[f] || '';
          const linesCount = content ? content.split('\n').length : 0;
          const bytes = content.length;
          const tag = mains.has(f) ? ' [main]' : '';
          return cmd === 'll'
            ? (String(bytes).padStart(6) + ' o  ' + String(linesCount).padStart(4) + ' lig  ' + f + tag)
            : (f + tag);
        });
        appendHtml(echo(line) + '<pre class="jterm-pre">' + esc(rows.join('\n')) + '</pre>');
        return;
      }
      if (cmd === 'cat') {
        if (!rest[0]) { appendHtml(echo(line) + '<div class="jterm-error">Usage : cat &lt;fichier&gt;</div>'); return; }
        const fp = resolveProjectFile(rest[0]);
        if (!fp) { appendHtml(echo(line) + '<div class="jterm-error">Fichier introuvable : ' + esc(rest[0]) + '</div>'); return; }
        JA.syncEditorToState();
        const text = JA.state.codeByFile[fp] || '';
        const numbered = text.split('\n').map(function (l, i) { return String(i + 1).padStart(3) + ' │ ' + l; }).join('\n');
        appendHtml(echo(line) + '<div class="jterm-meta">' + esc(fp) + '</div><pre class="jterm-pre">' + esc(numbered) + '</pre>');
        return;
      }
      if (cmd === 'open' || cmd === 'edit') {
        if (!rest[0]) { appendHtml(echo(line) + '<div class="jterm-error">Usage : open &lt;fichier&gt;</div>'); return; }
        const fp = resolveProjectFile(rest[0]);
        if (!fp) { appendHtml(echo(line) + '<div class="jterm-error">Fichier introuvable : ' + esc(rest[0]) + '</div>'); return; }
        JA.openFile(fp);
        if (JA.runtime.editor) JA.runtime.editor.focus();
        appendHtml(echo(line) + '<div class="jterm-meta is-ok">Ouvert : ' + esc(fp) + '</div>');
        return;
      }
      if (cmd === 'touch') {
        if (!rest[0]) { appendHtml(echo(line) + '<div class="jterm-error">Usage : touch src/MaClasse.java</div>'); return; }
        const target = rest[0].indexOf('/') !== -1 ? rest[0] : ((JA.state.selectedFolder ? JA.state.selectedFolder + '/' : 'src/') + rest[0]);
        const clean = JA.cleanPath(target);
        if (!clean) { appendHtml(echo(line) + '<div class="jterm-error">Chemin invalide : ' + esc(rest[0]) + '</div>'); return; }
        if (JA.state.filesOrder.indexOf(clean) !== -1) {
          JA.openFile(clean);
          appendHtml(echo(line) + '<div class="jterm-meta">Le fichier existe déjà — ouvert : ' + esc(clean) + '</div>');
          return;
        }
        const content = api.scaffoldFile ? api.scaffoldFile(clean) : '';
        JA.createProjectFile(clean, content);
        appendHtml(echo(line) + '<div class="jterm-meta is-ok">Fichier créé : ' + esc(clean) + '</div>');
        return;
      }
      if (cmd === 'mkdir') {
        if (!rest[0]) { appendHtml(echo(line) + '<div class="jterm-error">Usage : mkdir src/models</div>'); return; }
        const clean = JA.cleanPath(rest[0]);
        if (!clean) { appendHtml(echo(line) + '<div class="jterm-error">Nom de dossier invalide.</div>'); return; }
        if (api.createFolder) api.createFolder(clean);
        appendHtml(echo(line) + '<div class="jterm-meta is-ok">Dossier créé : ' + esc(clean) + '</div>');
        return;
      }
      if (cmd === 'mv') {
        if (rest.length < 2) { appendHtml(echo(line) + '<div class="jterm-error">Usage : mv &lt;source&gt; &lt;destination&gt;</div>'); return; }
        const src = resolveProjectFile(rest[0]);
        const dst = JA.cleanPath(rest[1].indexOf('/') !== -1 ? rest[1] : ((JA.dirName(src || '') ? JA.dirName(src) + '/' : '') + rest[1]));
        if (!src) { appendHtml(echo(line) + '<div class="jterm-error">Fichier introuvable : ' + esc(rest[0]) + '</div>'); return; }
        if (!dst || JA.state.filesOrder.indexOf(dst) !== -1) { appendHtml(echo(line) + '<div class="jterm-error">Destination invalide ou déjà existante.</div>'); return; }
        if (api.renameFile) api.renameFile(src, dst);
        appendHtml(echo(line) + '<div class="jterm-meta is-ok">Renommé : ' + esc(src) + ' → ' + esc(dst) + '</div>');
        return;
      }
      if (cmd === 'rm') {
        if (!rest[0]) { appendHtml(echo(line) + '<div class="jterm-error">Usage : rm &lt;fichier&gt;</div>'); return; }
        const fp = resolveProjectFile(rest[0]);
        if (!fp) { appendHtml(echo(line) + '<div class="jterm-error">Fichier introuvable : ' + esc(rest[0]) + '</div>'); return; }
        if (JA.state.filesOrder.length <= 1) { appendHtml(echo(line) + '<div class="jterm-error">Impossible de supprimer le dernier fichier du projet.</div>'); return; }
        if (api.deleteFileDirect) api.deleteFileDirect(fp);
        appendHtml(echo(line) + '<div class="jterm-meta is-ok">Supprimé : ' + esc(fp) + '</div>');
        return;
      }
      if (cmd === 'grep') {
        if (!rest[0]) { appendHtml(echo(line) + '<div class="jterm-error">Usage : grep &lt;motif&gt; [fichier]</div>'); return; }
        JA.syncEditorToState();
        const needle = rest[0].toLowerCase();
        const scope = rest[1] ? [resolveProjectFile(rest[1])].filter(Boolean) : (JA.state.filesOrder || []);
        const hits = [];
        scope.forEach(function (fp) {
          const lines = String(JA.state.codeByFile[fp] || '').split('\n');
          lines.forEach(function (txt, idx) {
            if (txt.toLowerCase().indexOf(needle) !== -1) {
              hits.push(fp + ':' + (idx + 1) + ': ' + txt.trim());
            }
          });
        });
        if (!hits.length) {
          appendHtml(echo(line) + '<div class="jterm-meta">Aucune occurrence pour « ' + esc(rest[0]) + ' ».</div>');
        } else {
          appendHtml(echo(line) + '<pre class="jterm-pre">' + linkifyJavaRefs(hits.slice(0, 60).join('\n')) + '</pre><div class="jterm-meta is-ok">' + hits.length + ' correspondance' + (hits.length > 1 ? 's' : '') + '</div>');
        }
        return;
      }
      if (cmd === 'wc') {
        JA.syncEditorToState();
        const scope = rest[0] ? [resolveProjectFile(rest[0])].filter(Boolean) : (JA.state.filesOrder || []);
        let totL = 0, totW = 0, totB = 0;
        const rows = scope.map(function (fp) {
          const t = String(JA.state.codeByFile[fp] || '');
          const l = t ? t.split('\n').length : 0;
          const w = t.trim() ? t.trim().split(/\s+/).length : 0;
          const b = t.length;
          totL += l; totW += w; totB += b;
          return String(l).padStart(5) + ' ' + String(w).padStart(6) + ' ' + String(b).padStart(7) + '  ' + fp;
        });
        if (scope.length > 1) rows.push(String(totL).padStart(5) + ' ' + String(totW).padStart(6) + ' ' + String(totB).padStart(7) + '  total');
        appendHtml(echo(line) + '<pre class="jterm-pre">  lig   mots  octets  fichier\n' + esc(rows.join('\n')) + '</pre>');
        return;
      }
      if (cmd === 'args') {
        if (!rest.length) {
          appendHtml(echo(line) + '<div class="jterm-meta">Arguments CLI actuels : ' + (JA.state.cliArgs ? '<code>' + esc(JA.state.cliArgs) + '</code>' : '(aucun)') + '</div>');
          return;
        }
        const nextArgs = (rest.length === 1 && rest[0].toLowerCase() === 'clear') ? '' : line.replace(/^args\s+/i, '');
        if (api.setCliArgs) api.setCliArgs(nextArgs);
        appendHtml(echo(line) + '<div class="jterm-meta is-ok">' + (nextArgs ? 'Arguments CLI définis : ' + esc(nextArgs) : 'Arguments CLI effacés.') + '</div>');
        return;
      }
      if (cmd === 'stdin') {
        if (!rest.length) {
          appendHtml(echo(line) + '<pre class="jterm-pre">' + esc(JA.state.stdin || '(stdin vide)') + '</pre>');
          return;
        }
        const nextIn = (rest.length === 1 && rest[0].toLowerCase() === 'clear') ? '' : line.replace(/^stdin\s+/i, '').replace(/\\n/g, '\n');
        if (api.setStdin) api.setStdin(nextIn);
        appendHtml(echo(line) + '<div class="jterm-meta is-ok">' + (nextIn ? 'System.in mis à jour.' : 'System.in vidé.') + '</div>');
        return;
      }
      if (cmd === 'classes' || cmd === 'outline') {
        JA.syncEditorToState();
        const model = JA.parseJavaWorkspaceModel ? JA.parseJavaWorkspaceModel() : { types: [] };
        if (!model.types.length) {
          appendHtml(echo(line) + '<div class="jterm-meta">Aucune classe/interface Java détectée.</div>');
          return;
        }
        const rows = model.types.map(function (t) {
          const heritage = (t.extendsName ? ' extends ' + t.extendsName : '') + (t.implementsList.length ? ' implements ' + t.implementsList.join(', ') : '');
          return t.filePath + ':' + t.line + '  ' + t.kind + ' ' + t.fqcn + heritage + '  (' + t.fields.length + ' champs, ' + t.methods.length + ' méthodes)';
        });
        appendHtml(echo(line) + '<pre class="jterm-pre">' + linkifyJavaRefs(rows.join('\n')) + '</pre>');
        return;
      }
      if (cmd === 'reset') {
        JA.resetCode();
        appendHtml(echo(line) + '<div class="jterm-meta is-ok">Projet restauré à son état initial.</div>');
        updatePrompt();
        return;
      }
      if ((cmd === 'java' || cmd === 'javac') && rest.length === 1 && (rest[0] === '-version' || rest[0] === '--version')) {
        const ver = JA.runtime.localJavaVersion || (JA.state.settings.provider === 'judge0' ? 'Judge0 CE (JDK 17)' : 'JDK distant / non détecté');
        const lsp = JA.LSP ? JA.LSP.state : 'inactif';
        appendHtml(echo(line) + '<pre class="jterm-pre">Moteur : ' + esc(ver) + '\nLSP    : ' + esc(lsp) + '</pre>');
        return;
      }

      // Compilation réelle : javac
      if (cmd === 'javac') {
        if (busy) return;
        busy = true;
        try {
          const res = await JA.runJavaProject({ compileOnly: true, fromTerminal: true });
          appendHtml(echo(line) + renderRunOutput(res, true));
        } finally { busy = false; }
        return;
      }

      // Exécution réelle : java [MainClass] [args...] [< fichier] OU run [args...]
      if (cmd === 'java' || cmd === 'run') {
        if (busy) return;
        let mainClass = JA.state.mainClass || '';
        let argsList = rest.slice();
        let stdinOverride = null;

        // Gérer la redirection `< fichier` depuis un fichier du projet
        const redirIdx = argsList.indexOf('<');
        if (redirIdx !== -1 && argsList[redirIdx + 1]) {
          const inFile = resolveProjectFile(argsList[redirIdx + 1]);
          if (!inFile) {
            appendHtml(echo(line) + '<div class="jterm-error">Fichier de redirection introuvable : ' + esc(argsList[redirIdx + 1]) + '</div>');
            return;
          }
          JA.syncEditorToState();
          stdinOverride = JA.state.codeByFile[inFile] || '';
          argsList.splice(redirIdx, 2);
        }

        if (cmd === 'java' && argsList.length) {
          // Ignorer options classiques -cp <dir>
          while (argsList.length >= 2 && (argsList[0] === '-cp' || argsList[0] === '-classpath')) {
            argsList.splice(0, 2);
          }
          if (argsList.length) {
            const candidate = argsList[0].replace(/\.java$/i, '');
            const mains = JA.listMainClasses ? JA.listMainClasses() : [];
            const matched = mains.find(function (m) {
              return m.fqcn === candidate || m.className === candidate || m.path === argsList[0];
            });
            if (matched) {
              mainClass = matched.fqcn;
              argsList = argsList.slice(1);
            } else if (/^[A-Z][\w.]*$/.test(candidate)) {
              mainClass = candidate;
              argsList = argsList.slice(1);
            }
          }
        }

        busy = true;
        try {
          const res = await JA.runJavaProject({
            compileOnly: false,
            fromTerminal: true,
            mainClass: mainClass,
            args: argsList,
            stdin: stdinOverride
          });
          appendHtml(echo(line) + renderRunOutput(res, false));
        } finally { busy = false; }
        return;
      }

      appendHtml(echo(line) + '<div class="jterm-error">Commande inconnue : « ' + esc(cmd) + ' ». Tapez <code>help</code> pour la liste des commandes.</div>');
    }

    function getCompletions(val) {
      const parts = val.split(/\s+/);
      const last = parts[parts.length - 1] || '';
      const lower = last.toLowerCase();
      if (parts.length <= 1) {
        return {
          token: last,
          items: COMMANDS.filter(function (c) { return c.startsWith(lower); })
        };
      }
      const cmd = parts[0].toLowerCase();
      const pool = new Set();
      if (cmd === 'java') {
        (JA.listMainClasses ? JA.listMainClasses() : []).forEach(function (m) {
          pool.add(m.fqcn);
          pool.add(m.className);
        });
      }
      (JA.state.filesOrder || []).forEach(function (f) { pool.add(f); });
      (JA.state.folders || []).forEach(function (d) { pool.add(d); });
      return {
        token: last,
        items: Array.from(pool).filter(function (it) { return !lower || it.toLowerCase().startsWith(lower); }).sort()
      };
    }

    function applyTab() {
      if (!inputEl) return;
      const val = inputEl.value;
      const res = getCompletions(val);
      if (!res.items.length) { hideSuggestions(); return; }
      if (res.items.length === 1) {
        inputEl.value = val.slice(0, val.length - res.token.length) + res.items[0];
        hideSuggestions();
        return;
      }
      let lcp = res.items[0];
      for (let i = 1; i < res.items.length; i++) {
        let j = 0;
        while (j < lcp.length && j < res.items[i].length && lcp[j].toLowerCase() === res.items[i][j].toLowerCase()) j++;
        lcp = lcp.slice(0, j);
      }
      if (lcp.length > res.token.length) {
        inputEl.value = val.slice(0, val.length - res.token.length) + lcp;
      }
      showSuggestions(res.items);
    }

    if (inputEl) {
      inputEl.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (busy) return;
          const v = inputEl.value;
          inputEl.value = '';
          runCommand(v);
          return;
        }
        if (e.key === 'Tab') {
          e.preventDefault();
          applyTab();
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (!history.length) return;
          if (histCursor === history.length) histDraft = inputEl.value;
          if (histCursor > 0) histCursor--;
          inputEl.value = history[histCursor] || '';
          hideSuggestions();
          return;
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (histCursor < history.length) histCursor++;
          inputEl.value = histCursor === history.length ? histDraft : (history[histCursor] || '');
          hideSuggestions();
          return;
        }
        if (e.ctrlKey && e.key.toLowerCase() === 'c') {
          const sel = window.getSelection ? String(window.getSelection()) : '';
          if (sel) return;
          e.preventDefault();
          if (inputEl.value) {
            appendHtml(echo(inputEl.value + '^C'));
            inputEl.value = '';
            hideSuggestions();
          }
          return;
        }
        if (e.ctrlKey && e.key.toLowerCase() === 'l') {
          e.preventDefault();
          clearOutput();
          return;
        }
        if (e.key === 'Escape') hideSuggestions();
      });
      inputEl.addEventListener('input', function () {
        if (suggestEl && !suggestEl.hidden) hideSuggestions();
      });
    }

    if (suggestEl) {
      suggestEl.addEventListener('click', function (e) {
        const chip = e.target.closest('[data-jterm-pick]');
        if (!chip || !inputEl) return;
        const val = inputEl.value;
        const res = getCompletions(val);
        inputEl.value = val.slice(0, val.length - res.token.length) + chip.dataset.jtermPick + ' ';
        hideSuggestions();
        inputEl.focus();
      });
    }

    if (outEl) {
      outEl.addEventListener('click', function (e) {
        const link = e.target.closest('[data-jump-file]');
        if (link && JA.jumpToFileLocation) {
          e.stopPropagation();
          JA.jumpToFileLocation(link.dataset.jumpFile, Number(link.dataset.jumpLine), Number(link.dataset.jumpCol));
        }
      });
    }

    if (panelEl) {
      panelEl.addEventListener('click', function (e) {
        if (e.target.closest('button') || e.target.closest('input')) return;
        const sel = window.getSelection ? String(window.getSelection()) : '';
        if (!sel && inputEl) inputEl.focus();
      });
    }

    const btnHelp = JA.$('#btn-jterm-help');
    if (btnHelp) btnHelp.addEventListener('click', function () { runCommand('help'); if (inputEl) inputEl.focus(); });
    const btnJavac = JA.$('#btn-jterm-javac');
    if (btnJavac) btnJavac.addEventListener('click', function () { runCommand('javac'); if (inputEl) inputEl.focus(); });
    const btnClear = JA.$('#btn-jterm-clear');
    if (btnClear) btnClear.addEventListener('click', function () { clearOutput(); if (inputEl) inputEl.focus(); });

    return {
      printBanner: printBanner,
      updatePrompt: updatePrompt,
      clear: clearOutput,
      runCommand: runCommand,
      focus: function () { if (inputEl) inputEl.focus(); }
    };
  };
})(window.JA = window.JA || {});
